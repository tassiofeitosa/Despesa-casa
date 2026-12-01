// Tela da lista de presentes da Eva: topo, catálogo, carrinho, checkout Pix e mural.
// Tudo que vem da API (nomes, mensagens) entra na página com textContent.
(function () {
  'use strict';

  var CONFIG = window.CONFIG || {};
  var EVENTO = CONFIG.evento || {};
  var PIX = CONFIG.pix || {};

  var VL = 'valor-livre';
  var VL_MIN = 10;
  var VL_MAX = 5000;
  var MAX_NOME = 60;
  var MAX_MSG = 500;
  var CHAVE_CARRINHO = 'lista-eva-carrinho-v1';
  var CHAVE_NOME = 'lista-eva-nome';
  var RECADOS_POR_VEZ = 12;

  var EMOJI_CATEGORIA = { todos: '✨', aniversario: '🎂', passeios: '🚡', praia: '🏖️', natal: '🎄' };
  var TONS = ['#F7B7C8', '#8FD3C9', '#FFD98A', '#B9DDF0', '#D9CCF2', '#FFCBB0'];

  var moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  var semMovimento = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var estado = {
    presentes: [],
    porId: {},
    presenteados: {},
    mural: [],
    demo: false,
    carregado: false,
    categoria: 'todos',
    ordem: 'sugestao',
    carrinho: [],
    recadosVisiveis: RECADOS_POR_VEZ
  };

  /* ---------------- utilidades ---------------- */

  function $(sel, raiz) { return (raiz || document).querySelector(sel); }
  function $all(sel, raiz) { return Array.prototype.slice.call((raiz || document).querySelectorAll(sel)); }

  function el(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined && texto !== null) e.textContent = String(texto);
    return e;
  }

  function svgOnda(classe) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 400 40');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('class', classe);
    var p = document.createElementNS(ns, 'path');
    p.setAttribute('d', 'M0 20 C 60 0 120 36 200 18 S 340 4 400 18 V40 H0Z');
    p.setAttribute('fill', 'currentColor');
    svg.appendChild(p);
    return svg;
  }

  function reais(v) { return moeda.format(Number(v) || 0); }

  function lerStorage(chave) {
    try { return window.localStorage.getItem(chave); } catch (e) { return null; }
  }
  function gravarStorage(chave, valor) {
    try {
      if (valor === null) window.localStorage.removeItem(chave);
      else window.localStorage.setItem(chave, valor);
    } catch (e) { /* navegador sem storage: segue sem persistir */ }
  }

  function parseValor(txt) {
    var s = String(txt || '').replace(/[^\d,.]/g, '');
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    var n = Number(s);
    return isFinite(n) ? Math.round(n * 100) / 100 : NaN;
  }

  function tomDoNome(nome) {
    var h = 0;
    for (var i = 0; i < nome.length; i++) h = (h * 31 + nome.charCodeAt(i)) >>> 0;
    return TONS[h % TONS.length];
  }

  var relativo = (typeof Intl.RelativeTimeFormat === 'function') ? new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' }) : null;
  function dataRelativa(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    var seg = Math.round((d.getTime() - Date.now()) / 1000);
    var abs = Math.abs(seg);
    if (abs < 60) return 'agora mesmo';
    if (!relativo) return d.toLocaleDateString('pt-BR');
    if (abs < 3600) return relativo.format(Math.round(seg / 60), 'minute');
    if (abs < 86400) return relativo.format(Math.round(seg / 3600), 'hour');
    if (abs < 86400 * 7) return relativo.format(Math.round(seg / 86400), 'day');
    return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  }

  var toastTimer;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('visivel');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('visivel'); }, 2600);
  }

  /* ---------------- topo ---------------- */

  function montarTopo() {
    if (EVENTO.titulo) $('#hero-titulo').textContent = EVENTO.titulo;
    if (EVENTO.local) $('#hero-local').textContent = EVENTO.local;
    var dataTxt = EVENTO.dataTexto;
    if (!dataTxt && EVENTO.data) {
      var d = new Date(EVENTO.data);
      if (!isNaN(d)) dataTxt = d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' });
    }
    $('#hero-data').textContent = dataTxt || '';

    var texto = EVENTO.texto;
    if (typeof texto === 'string') texto = [texto];
    var caixa = $('#hero-texto');
    caixa.textContent = '';
    (texto || []).forEach(function (par) { caixa.appendChild(el('p', '', par)); });
    if (!caixa.children.length) caixa.hidden = true;

    montarArte();
    iniciarContagem();
  }

  function montarArte() {
    var fotos = Array.isArray(EVENTO.fotos) ? EVENTO.fotos.filter(function (f) { return f && f.src; }) : [];
    if (!fotos.length && EVENTO.foto) fotos = [{ src: EVENTO.foto, legenda: '' }];
    if (!fotos.length) return; // mantém a ilustração do HTML

    // Foto principal no meio (a de CONFIG.evento.foto, se estiver na lista)
    var iPrincipal = 0;
    fotos.forEach(function (f, i) { if (EVENTO.foto && f.src === EVENTO.foto) iPrincipal = i; });
    var principal = fotos[iPrincipal];
    var outras = fotos.filter(function (_, i) { return i !== iPrincipal; }).slice(0, 2);

    var fig = $('#hero-arte');
    fig.textContent = '';
    fig.className = 'hero__arte hero__arte--fotos hero__arte--' + (outras.length + 1);
    var cenario = el('img', 'hero__cenario');
    cenario.src = 'img/cenario.svg';
    cenario.alt = '';
    cenario.width = 400; cenario.height = 300;
    fig.appendChild(cenario);

    var nome = EVENTO.nome || 'Eva';
    function polaroid(f, pos, prioridade) {
      var p = el('div', 'polaroid polaroid--' + pos);
      var img = el('img');
      img.src = f.src;
      img.width = 800; img.height = 1000;
      img.alt = f.legenda ? (nome + ': ' + f.legenda.replace(/[\u{1F300}-\u{1FAFF}☀-➿]/gu, '').trim()) : ('Foto da ' + nome);
      img.decoding = 'async';
      img.loading = prioridade ? 'eager' : 'lazy';
      if (prioridade) img.setAttribute('fetchpriority', 'high');
      p.appendChild(img);
      if (f.legenda) p.appendChild(el('span', 'polaroid__legenda', f.legenda));
      return p;
    }
    if (outras[0]) fig.appendChild(polaroid(outras[0], 'esq', false));
    if (outras[1]) fig.appendChild(polaroid(outras[1], 'dir', false));
    fig.appendChild(polaroid(principal, 'centro', true));
    var vela = el('span', 'hero__vela', '🎂');
    vela.setAttribute('aria-hidden', 'true');
    fig.appendChild(vela);
  }

  function iniciarContagem() {
    var alvo = new Date(EVENTO.data).getTime();
    var caixa = $('#contagem');
    if (!isFinite(alvo)) { caixa.hidden = true; return; }
    var nums = {};
    $all('.contagem__num', caixa).forEach(function (n) { nums[n.getAttribute('data-un')] = n; });
    var rotulo = $('#contagem-rotulo');
    var timer;
    function dois(n) { return n < 10 ? '0' + n : String(n); }
    function tique() {
      var falta = alvo - Date.now();
      if (falta <= 0) {
        caixa.classList.add('contagem--hoje');
        var fim = alvo + 24 * 3600 * 1000;
        rotulo.textContent = Date.now() < fim ? 'É hoje! Parabéns, ' + (EVENTO.nome || 'Eva') + '! 🎉' : (EVENTO.nome || 'Eva') + ' já fez 1 aninho! 💗';
        clearInterval(timer);
        return;
      }
      var s = Math.floor(falta / 1000);
      nums.d.textContent = Math.floor(s / 86400);
      nums.h.textContent = dois(Math.floor(s % 86400 / 3600));
      nums.m.textContent = dois(Math.floor(s % 3600 / 60));
      nums.s.textContent = dois(s % 60);
    }
    tique();
    timer = setInterval(tique, 1000);
  }

  /* ---------------- catálogo ---------------- */

  function restante(p) {
    if (p.limite === null || p.limite === undefined || p.limite === '') return Infinity;
    return Math.max(0, Number(p.limite) - (estado.presenteados[p.id] || 0));
  }
  function esgotado(p) { return restante(p) <= 0; }
  function noCarrinho(id) {
    for (var i = 0; i < estado.carrinho.length; i++) if (estado.carrinho[i].id === id) return estado.carrinho[i];
    return null;
  }
  function nomeCategoria(id) {
    var cats = window.CATEGORIAS || [];
    for (var i = 0; i < cats.length; i++) if (cats[i].id === id) return cats[i].nome;
    return '';
  }

  function montarChips() {
    var caixa = $('#chips');
    caixa.textContent = '';
    var usadas = {};
    estado.presentes.forEach(function (p) { usadas[p.categoria] = true; });
    var cats = (window.CATEGORIAS || [{ id: 'todos', nome: 'Todos' }]).filter(function (c) { return c.id === 'todos' || usadas[c.id]; });
    if (!cats.some(function (c) { return c.id === estado.categoria; })) estado.categoria = 'todos';
    cats.forEach(function (c) {
      var b = el('button', 'chip');
      b.type = 'button';
      b.setAttribute('data-cat', c.id);
      b.setAttribute('aria-pressed', String(c.id === estado.categoria));
      if (EMOJI_CATEGORIA[c.id]) {
        var em = el('span', 'chip__emoji', EMOJI_CATEGORIA[c.id]);
        em.setAttribute('aria-hidden', 'true');
        b.appendChild(em);
      }
      b.appendChild(document.createTextNode(c.id === 'todos' ? 'Todos' : c.nome));
      caixa.appendChild(b);
    });
  }

  function listaOrdenada() {
    var lista = estado.presentes.filter(function (p) {
      return estado.categoria === 'todos' || p.categoria === estado.categoria;
    }).map(function (p, i) { return { p: p, i: i }; });
    lista.sort(function (a, b) {
      var ea = esgotado(a.p) ? 1 : 0, eb = esgotado(b.p) ? 1 : 0;
      if (ea !== eb) return ea - eb;
      if (estado.ordem === 'menor') return a.p.valor - b.p.valor || a.i - b.i;
      if (estado.ordem === 'maior') return b.p.valor - a.p.valor || a.i - b.i;
      return a.i - b.i;
    });
    return lista.map(function (x) { return x.p; });
  }

  function arteDoPresente(p, classe) {
    var arte = el('div', classe);
    arte.style.setProperty('--cor', p.cor || '#F5E8D4');
    if (p.imagem) {
      arte.classList.add(classe + '--foto');
      var img = el('img');
      img.src = p.imagem;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      arte.appendChild(img);
    } else {
      var em = el('span', classe === 'card__arte' ? 'card__emoji' : '', p.emoji || '🎁');
      em.setAttribute('aria-hidden', 'true');
      arte.appendChild(em);
    }
    return arte;
  }

  function cardPresente(p) {
    var esg = esgotado(p);
    var li = el('li', 'card' + (esg ? ' card--esgotado' : ''));
    var art = el('article');
    art.style.display = 'contents';
    var arte = arteDoPresente(p, 'card__arte');
    if (!p.imagem) {
      var b1 = el('span', 'card__brilho card__brilho--1', '✦');
      var b2 = el('span', 'card__brilho card__brilho--2', '✦');
      b1.setAttribute('aria-hidden', 'true'); b2.setAttribute('aria-hidden', 'true');
      arte.appendChild(b1); arte.appendChild(b2);
      arte.appendChild(svgOnda('card__onda'));
    }
    var cat = nomeCategoria(p.categoria);
    if (cat) arte.appendChild(el('span', 'card__selo', cat));
    art.appendChild(arte);

    var corpo = el('div', 'card__corpo');
    var tituloId = 'p-' + p.id;
    var h = el('h3', 'card__nome', p.nome);
    h.id = tituloId;
    corpo.appendChild(h);
    if (p.descricao) corpo.appendChild(el('p', 'card__desc', p.descricao));

    var n = estado.presenteados[p.id] || 0;
    var info = '';
    var item = noCarrinho(p.id);
    if (!esg) {
      if (restante(p) === Infinity) {
        if (n > 0) info = 'Já presenteado ' + n + (n === 1 ? ' vez' : ' vezes') + ' 💗';
      } else if (Number(p.limite) > 1) {
        info = 'Restam ' + restante(p) + ' de ' + p.limite;
      }
      if (item) info = (info ? info + ' · ' : '') + 'Na sua lista: ' + item.qtd;
    }
    if (info) corpo.appendChild(el('p', 'card__info', info));

    var base = el('div', 'card__base');
    base.appendChild(el('p', 'card__valor', reais(p.valor)));
    var btn = el('button', 'botao botao--primario');
    btn.type = 'button';
    btn.setAttribute('data-add', p.id);
    if (esg) {
      btn.disabled = true;
      btn.textContent = 'Presenteado 💝';
      btn.setAttribute('aria-label', p.nome + ': já foi presenteado');
    } else if (item && item.qtd >= restante(p)) {
      btn.className = 'botao botao--no-carrinho';
      btn.textContent = 'Na sua lista ✓';
      btn.setAttribute('data-abrir-carrinho', '');
      btn.setAttribute('aria-label', p.nome + ' já está na sua lista. Abrir meus presentes');
    } else {
      btn.textContent = item ? 'Mais um' : 'Presentear';
      btn.setAttribute('aria-label', (item ? 'Adicionar mais um: ' : 'Presentear: ') + p.nome + ', ' + reais(p.valor));
    }
    base.appendChild(btn);
    corpo.appendChild(base);
    art.appendChild(corpo);
    li.appendChild(art);
    return li;
  }

  function cardValorLivre() {
    var li = el('li', 'card card--livre');
    var arte = el('div', 'card__arte');
    var em = el('span', 'card__emoji', '💝');
    em.setAttribute('aria-hidden', 'true');
    arte.appendChild(em);
    arte.appendChild(svgOnda('card__onda'));
    arte.appendChild(el('span', 'card__selo', 'Do seu jeito'));
    li.appendChild(arte);

    var corpo = el('div', 'card__corpo');
    corpo.appendChild(el('h3', 'card__nome', 'Valor livre'));
    corpo.appendChild(el('p', 'card__desc', 'Prefere escolher o valor? Qualquer quantia (a partir de ' + reais(VL_MIN) + ') vira mais um momento especial da Eva no Rio.'));
    var item = noCarrinho(VL);
    if (item) corpo.appendChild(el('p', 'card__info', 'Na sua lista: ' + reais(item.valor)));

    var form = el('form', 'livre-form');
    form.id = 'form-livre';
    form.noValidate = true;
    var lab = el('label', '', 'Quanto você quer dar?');
    lab.htmlFor = 'livre-valor';
    var wrap = el('div', 'campo-reais');
    var pre = el('span', '', 'R$');
    pre.setAttribute('aria-hidden', 'true');
    var inp = el('input');
    inp.type = 'text';
    inp.id = 'livre-valor';
    inp.inputMode = 'decimal';
    inp.autocomplete = 'off';
    inp.placeholder = '50,00';
    inp.setAttribute('aria-describedby', 'livre-erro');
    if (item) inp.value = Number(item.valor).toFixed(2).replace('.', ',');
    wrap.appendChild(pre); wrap.appendChild(inp);
    var erro = el('p', 'form-erro');
    erro.id = 'livre-erro';
    erro.setAttribute('role', 'alert');
    var btn = el('button', 'botao botao--primario botao--largo', item ? 'Atualizar valor' : 'Presentear');
    btn.type = 'submit';
    form.appendChild(lab); form.appendChild(wrap); form.appendChild(erro); form.appendChild(btn);
    corpo.appendChild(form);
    li.appendChild(corpo);
    return li;
  }

  function renderGrade() {
    var grade = $('#grade');
    var focoId = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-add');
    grade.textContent = '';
    var lista = listaOrdenada();
    lista.forEach(function (p) { grade.appendChild(cardPresente(p)); });
    grade.appendChild(cardValorLivre());
    grade.setAttribute('aria-busy', String(!estado.carregado));
    $('#contagem-resultados').textContent = lista.length + (lista.length === 1 ? ' presente' : ' presentes') + (estado.categoria !== 'todos' ? ' em ' + nomeCategoria(estado.categoria) : '');
    if (focoId) {
      var b = grade.querySelector('[data-add="' + focoId + '"]');
      if (b && !b.disabled) b.focus({ preventScroll: true });
    }
  }

  /* ---------------- carrinho ---------------- */

  function salvarCarrinho() {
    gravarStorage(CHAVE_CARRINHO, estado.carrinho.length ? JSON.stringify(estado.carrinho) : null);
  }

  function carregarCarrinho() {
    var bruto = lerStorage(CHAVE_CARRINHO);
    var lista = [];
    try { lista = JSON.parse(bruto) || []; } catch (e) { lista = []; }
    if (!Array.isArray(lista)) lista = [];
    estado.carrinho = lista.filter(function (it) {
      return it && typeof it.id === 'string' && Number(it.qtd) >= 1;
    }).map(function (it) {
      var o = { id: it.id, qtd: Math.floor(Number(it.qtd)) };
      if (it.id === VL) { o.qtd = 1; o.valor = Number(it.valor) || 0; }
      return o;
    }).filter(function (it) { return it.id !== VL || it.valor >= VL_MIN; });
  }

  // Ajusta o carrinho ao estoque atual. Retorna nomes removidos/reduzidos.
  function conferirCarrinho() {
    var mudou = [];
    estado.carrinho = estado.carrinho.filter(function (it) {
      if (it.id === VL) return true;
      var p = estado.porId[it.id];
      if (!p) { mudou.push(it.id); return false; }
      var r = restante(p);
      if (r <= 0) { mudou.push(p.nome); return false; }
      if (it.qtd > r) { it.qtd = r; mudou.push(p.nome); }
      return true;
    });
    salvarCarrinho();
    return mudou;
  }

  function totalCarrinho() {
    var t = 0;
    estado.carrinho.forEach(function (it) {
      if (it.id === VL) t += it.valor;
      else if (estado.porId[it.id]) t += estado.porId[it.id].valor * it.qtd;
    });
    return Math.round(t * 100) / 100;
  }

  function qtdCarrinho() {
    return estado.carrinho.reduce(function (s, it) { return s + it.qtd; }, 0);
  }

  function adicionar(id) {
    var p = estado.porId[id];
    if (!p || esgotado(p)) return;
    var it = noCarrinho(id);
    if (it) {
      if (it.qtd >= restante(p)) { abrirCarrinho(); return; }
      it.qtd += 1;
    } else {
      estado.carrinho.push({ id: id, qtd: 1 });
    }
    salvarCarrinho();
    atualizarTudo();
    pularFab();
    toast((p.emoji ? p.emoji + ' ' : '') + p.nome + ' foi para a sua lista!');
  }

  function alterarQtd(id, delta) {
    var it = noCarrinho(id);
    var p = estado.porId[id];
    if (!it || !p) return;
    var nova = it.qtd + delta;
    if (nova < 1 || nova > restante(p)) return;
    it.qtd = nova;
    salvarCarrinho();
    atualizarTudo();
  }

  function remover(id) {
    estado.carrinho = estado.carrinho.filter(function (it) { return it.id !== id; });
    salvarCarrinho();
    atualizarTudo();
    var foco = $('#carrinho-itens button') || $('#carrinho .botao-icone');
    if (foco) foco.focus();
  }

  function pularFab() {
    var fab = $('#fab');
    if (semMovimento) return;
    fab.classList.remove('fab--pulo');
    void fab.offsetWidth;
    fab.classList.add('fab--pulo');
  }

  function renderCarrinho() {
    var ul = $('#carrinho-itens');
    var focoAttr = null;
    var ativo = document.activeElement;
    if (ativo && ul.contains(ativo)) focoAttr = ativo.getAttribute('data-foco');
    ul.textContent = '';
    estado.carrinho.forEach(function (it) {
      var livre = it.id === VL;
      var p = livre ? { id: VL, nome: 'Valor livre', emoji: '💝', cor: '#FFE3EA', valor: it.valor } : estado.porId[it.id];
      if (!p) return;
      var li = el('li', 'item');
      li.appendChild(arteDoPresente(p, 'item__arte'));
      li.appendChild(el('p', 'item__nome', p.nome));

      var linha = el('div', 'item__linha');
      linha.appendChild(el('span', 'item__valor', it.qtd > 1 ? it.qtd + ' × ' + reais(p.valor) : reais(p.valor)));
      var ctrl = el('div', 'item__ctrl');
      if (!livre) {
        var r = restante(p);
        var menos = el('button', 'botao-icone', '−');
        menos.type = 'button';
        menos.setAttribute('data-qtd', '-1');
        menos.setAttribute('data-id', p.id);
        menos.setAttribute('data-foco', 'menos-' + p.id);
        menos.setAttribute('aria-label', 'Diminuir quantidade de ' + p.nome);
        menos.disabled = it.qtd <= 1;
        var qtd = el('span', 'item__qtd', it.qtd);
        qtd.setAttribute('aria-label', 'Quantidade: ' + it.qtd);
        var mais = el('button', 'botao-icone', '+');
        mais.type = 'button';
        mais.setAttribute('data-qtd', '1');
        mais.setAttribute('data-id', p.id);
        mais.setAttribute('data-foco', 'mais-' + p.id);
        mais.setAttribute('aria-label', 'Aumentar quantidade de ' + p.nome);
        mais.disabled = it.qtd >= r;
        ctrl.appendChild(menos); ctrl.appendChild(qtd); ctrl.appendChild(mais);
      }
      var rem = el('button', 'botao-icone item__remover', '🗑');
      rem.type = 'button';
      rem.setAttribute('data-remover', p.id);
      rem.setAttribute('aria-label', 'Remover ' + p.nome);
      ctrl.appendChild(rem);
      linha.appendChild(ctrl);
      li.appendChild(linha);
      if (!livre && restante(p) !== Infinity && restante(p) <= 3) {
        li.appendChild(el('p', 'item__limite', restante(p) === 1 ? 'Presente único' : 'Máximo ' + restante(p)));
      }
      ul.appendChild(li);
    });
    var vazio = !estado.carrinho.length;
    $('#carrinho-vazio').hidden = !vazio;
    $('#carrinho-rodape').hidden = vazio;
    $('#carrinho-total').textContent = reais(totalCarrinho());
    if (focoAttr) {
      var b = ul.querySelector('[data-foco="' + focoAttr + '"]');
      if (b && !b.disabled) b.focus();
      else if (b) { var irmao = b.parentNode.querySelector('button:not([disabled])'); if (irmao) irmao.focus(); }
    }
  }

  function renderFab() {
    var n = qtdCarrinho();
    var fab = $('#fab');
    $('#fab-contador').textContent = n;
    fab.classList.toggle('fab--vazio', n === 0);
    fab.setAttribute('aria-label', 'Meus presentes: ' + (n === 0 ? 'nenhum item' : n + (n === 1 ? ' item' : ' itens') + ', total ' + reais(totalCarrinho())));
  }

  function atualizarTudo() {
    renderGrade();
    renderCarrinho();
    renderFab();
  }

  /* ---------------- camadas (gaveta e modal) ---------------- */

  var camadaAberta = null;
  var focoAnterior = null;

  function focaveis(raiz) {
    return $all('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])', raiz)
      .filter(function (e) { return e.getAttribute('tabindex') !== '-1' && !e.closest('.mel') && (e.offsetParent !== null || e === document.activeElement); });
  }

  function abrirCamada(camada, alvoFoco, voltarPara) {
    if (camadaAberta && camadaAberta !== camada) fecharCamada(true);
    focoAnterior = voltarPara || document.activeElement;
    camada.hidden = false;
    camadaAberta = camada;
    clearTimeout(toastTimer);
    $('#toast').classList.remove('visivel');
    var raiz = $('#raiz');
    raiz.setAttribute('inert', '');
    raiz.setAttribute('aria-hidden', 'true');
    document.body.classList.add('travado');
    setTimeout(function () { (alvoFoco || camada.querySelector('[role="dialog"]')).focus(); }, 30);
  }

  function fecharCamada(semDevolverFoco) {
    if (!camadaAberta) return;
    var c = camadaAberta;
    camadaAberta = null;
    c.hidden = true;
    var raiz = $('#raiz');
    raiz.removeAttribute('inert');
    raiz.removeAttribute('aria-hidden');
    document.body.classList.remove('travado');
    if (c.id === 'camada-checkout') aoFecharCheckout();
    if (!semDevolverFoco && focoAnterior && document.contains(focoAnterior)) focoAnterior.focus();
  }

  document.addEventListener('keydown', function (e) {
    if (!camadaAberta) return;
    if (e.key === 'Escape') {
      if (enviando) return;
      e.preventDefault();
      fecharCamada();
      return;
    }
    if (e.key === 'Tab') {
      var dialogo = camadaAberta.querySelector('[role="dialog"]');
      var lista = focaveis(dialogo);
      if (!lista.length) { e.preventDefault(); dialogo.focus(); return; }
      var primeiro = lista[0], ultimo = lista[lista.length - 1];
      if (e.shiftKey && (document.activeElement === primeiro || document.activeElement === dialogo)) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
    }
  });

  function abrirCarrinho() {
    renderCarrinho();
    abrirCamada($('#camada-carrinho'), $('#carrinho .gaveta__topo .botao-icone'), $('#fab'));
  }

  /* ---------------- checkout ---------------- */

  var pedido = null; // { nome, mensagem, itens, total, payload }
  var enviando = false;

  function irPasso(n) {
    [1, 2, 3].forEach(function (i) { $('#passo-' + i).hidden = i !== n; });
    $all('.passos li').forEach(function (li) {
      var i = Number(li.getAttribute('data-passo'));
      li.classList.toggle('ativo', i === n);
      li.classList.toggle('feito', i < n);
      if (i === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    $('#checkout').classList.toggle('modal--obrigado', n === 3);
    $('#checkout').scrollTop = 0;
  }

  function linhasResumo() {
    return estado.carrinho.map(function (it) {
      if (it.id === VL) return { nome: 'Valor livre', valor: it.valor };
      var p = estado.porId[it.id];
      return p ? { nome: (it.qtd > 1 ? it.qtd + '× ' : '') + p.nome, valor: p.valor * it.qtd } : null;
    }).filter(Boolean);
  }

  function abrirCheckout() {
    if (!estado.carrinho.length) return;
    var mud = conferirCarrinho();
    if (mud.length) { atualizarTudo(); toast('Sua lista foi ajustada: alguém já deu parte desses presentes.'); if (!estado.carrinho.length) return; }
    fecharCamada(true);
    irPasso(1);
    var resumo = $('#ck-resumo');
    resumo.textContent = '';
    linhasResumo().forEach(function (l) {
      var d = el('div', 'resumo-mini__linha');
      d.appendChild(el('span', '', l.nome));
      d.appendChild(el('span', '', reais(l.valor)));
      resumo.appendChild(d);
    });
    var t = el('div', 'resumo-mini__linha resumo-mini__total');
    t.appendChild(el('span', '', 'Total'));
    t.appendChild(el('span', '', reais(totalCarrinho())));
    resumo.appendChild(t);
    var nome = $('#ck-nome');
    if (!nome.value) nome.value = lerStorage(CHAVE_NOME) || '';
    $('#ck-erro').textContent = '';
    nome.removeAttribute('aria-invalid');
    abrirCamada($('#camada-checkout'), nome, $('#fab'));
  }

  function aoFecharCheckout() {
    if ($('#passo-3').hidden === false) {
      // terminou: limpa campos para um próximo presente
      $('#ck-msg').value = '';
      atualizarContador($('#ck-msg'), $('#ck-contador'));
    }
    $('#confete').textContent = '';
  }

  function irParaPix(e) {
    e.preventDefault();
    var nomeEl = $('#ck-nome');
    var nome = nomeEl.value.trim();
    var msg = $('#ck-msg').value.trim();
    if (!nome) {
      $('#ck-erro').textContent = 'Escreva seu nome para a Eva saber quem deu o presente.';
      nomeEl.setAttribute('aria-invalid', 'true');
      nomeEl.focus();
      return;
    }
    nomeEl.removeAttribute('aria-invalid');
    $('#ck-erro').textContent = '';
    gravarStorage(CHAVE_NOME, nome);

    var total = totalCarrinho();
    pedido = {
      nome: nome.slice(0, MAX_NOME),
      mensagem: msg.slice(0, MAX_MSG),
      itens: estado.carrinho.map(function (it) {
        return it.id === VL ? { id: VL, qtd: 1, valor: it.valor } : { id: it.id, qtd: it.qtd };
      }),
      total: total,
      payload: ''
    };

    $('#pix-total').textContent = reais(total);
    $('#pix-erro').textContent = '';
    var qr = $('#pix-qr');
    qr.textContent = '';
    try {
      pedido.payload = window.Pix.gerarPayload({
        chave: PIX.chave, nome: PIX.nome, cidade: PIX.cidade,
        valor: total, descricao: PIX.descricao
      });
      window.Pix.renderizarQR(qr, pedido.payload, 216);
      qr.setAttribute('aria-label', 'QR Code do Pix no valor de ' + reais(total));
    } catch (err) {
      if (window.console) console.error(err);
      qr.appendChild(el('p', 'pix-qr__erro', pedido.payload ? 'Não deu para desenhar o QR Code. Use o código copia e cola abaixo.' : 'Não foi possível gerar o Pix. Recarregue a página e tente de novo.'));
    }
    $('#pix-codigo').value = pedido.payload;
    $('#btn-copiar').disabled = !pedido.payload;
    $('#btn-copiar-txt').textContent = 'Copiar código Pix';
    $('#btn-copiar').classList.remove('copiado');
    irPasso(2);
    var tituloPix = $('#passo-2 .modal__titulo');
    tituloPix.setAttribute('tabindex', '-1');
    tituloPix.focus();
  }

  var copiadoTimer;
  function copiarPix() {
    if (!pedido || !pedido.payload) return;
    var btn = $('#btn-copiar');
    var promessa = (window.Pix && window.Pix.copiar) ? window.Pix.copiar(pedido.payload) : Promise.resolve(false);
    promessa.then(function (ok) {
      if (ok) {
        $('#btn-copiar-txt').textContent = 'Copiado!';
        btn.classList.add('copiado');
        clearTimeout(copiadoTimer);
        copiadoTimer = setTimeout(function () {
          $('#btn-copiar-txt').textContent = 'Copiar código Pix';
          btn.classList.remove('copiado');
        }, 2500);
      } else {
        var det = $('.pix-codigo');
        det.open = true;
        var ta = $('#pix-codigo');
        ta.focus();
        ta.select();
        toast('Selecione o código e copie manualmente.');
      }
    });
  }

  function registrar() {
    if (!pedido || enviando) return;
    if (!window.API) { $('#pix-erro').textContent = 'Não foi possível registrar agora. Tente de novo em instantes.'; return; }
    enviando = true;
    var btn = $('#btn-feito');
    btn.disabled = true;
    $('#btn-voltar').disabled = true;
    btn.textContent = 'Registrando…';
    $('#pix-erro').textContent = '';

    var corpo = { nome: pedido.nome, mensagem: pedido.mensagem, itens: pedido.itens, site: $('#ck-site').value };

    Promise.resolve(window.API.registrarPedido(corpo)).then(function (r) {
      if (r && r.ok) return concluir();
      var texto = (r && r.erro) || 'Não foi possível registrar. Tente de novo.';
      $('#pix-erro').textContent = texto;
      if (r && Array.isArray(r.esgotados) && r.esgotados.length) {
        var nomes = [];
        estado.carrinho = estado.carrinho.filter(function (it) {
          if (r.esgotados.indexOf(it.id) < 0) return true;
          nomes.push(estado.porId[it.id] ? estado.porId[it.id].nome : it.id);
          return false;
        });
        salvarCarrinho();
        toast('Tiramos da sua lista: ' + nomes.join(', ') + '.');
        return recarregar().then(function () {
          if (!estado.carrinho.length) {
            $('#pix-erro').textContent = texto + ' Sua lista ficou vazia. Se você já fez o Pix, escolha outro presente ou fale com o papai.';
          } else {
            $('#pix-erro').textContent = texto + ' Tiramos esses itens da sua lista. Volte e confira o novo total antes de pagar.';
          }
        });
      }
    }, function () {
      $('#pix-erro').textContent = 'Não conseguimos falar com o servidor. Verifique a internet e tente de novo.';
    }).then(function () {
      enviando = false;
      btn.disabled = false;
      $('#btn-voltar').disabled = false;
      btn.textContent = 'Já fiz o Pix';
    });
  }

  function concluir() {
    var nome = pedido.nome.length <= 22 ? pedido.nome : pedido.nome.split(/\s+/)[0];
    $('#obrigado-titulo').textContent = 'Muito obrigado, ' + nome + '!';
    $('#obrigado-texto').textContent = pedido.mensagem
      ? 'A ' + (EVENTO.nome || 'Eva') + ' vai amar! Seu recadinho já está no mural e o presente vai virar uma memória linda no Rio. 💗'
      : 'A ' + (EVENTO.nome || 'Eva') + ' vai amar! Seu presente vai virar uma memória linda no Rio. 💗';
    estado.carrinho = [];
    salvarCarrinho();
    pedido = null;
    irPasso(3);
    $('#obrigado-titulo').focus();
    confete();
    return recarregar();
  }

  function confete() {
    if (semMovimento) return;
    var caixa = $('#confete');
    caixa.textContent = '';
    var cores = ['#F7B7C8', '#C2346B', '#8FD3C9', '#1F6F8B', '#FFD36E', '#C9A227', '#B9DDF0'];
    var n = window.innerWidth < 600 ? 60 : 100;
    for (var i = 0; i < n; i++) {
      var c = document.createElement('i');
      if (Math.random() < 0.35) c.className = 'redondo';
      c.style.left = (Math.random() * 100) + 'vw';
      c.style.background = cores[i % cores.length];
      c.style.setProperty('--dx', Math.round((Math.random() - 0.5) * 160) + 'px');
      c.style.setProperty('--rot', Math.round(360 + Math.random() * 540) + 'deg');
      c.style.setProperty('--dur', (2.2 + Math.random() * 1.6).toFixed(2) + 's');
      c.style.setProperty('--atraso', (Math.random() * 0.6).toFixed(2) + 's');
      c.style.transform = 'rotate(' + Math.round(Math.random() * 360) + 'deg)';
      caixa.appendChild(c);
    }
    setTimeout(function () { caixa.textContent = ''; }, 4600);
  }

  /* ---------------- mural ---------------- */

  function renderMural() {
    var ul = $('#recados');
    ul.textContent = '';
    $('#demo-badge').hidden = !estado.demo;
    var lista = estado.mural.slice().sort(function (a, b) {
      return (new Date(b.data).getTime() || 0) - (new Date(a.data).getTime() || 0);
    });
    if (!lista.length) {
      ul.appendChild(el('li', 'recados__vazio', estado.carregado ? 'Ainda não há recados. Que tal ser o primeiro? 💌' : 'Carregando recados…'));
      return;
    }
    lista.slice(0, estado.recadosVisiveis).forEach(function (r) {
      var nome = String(r.nome || 'Alguém especial');
      var li = el('li', 'recado');
      li.style.setProperty('--tom', tomDoNome(nome));
      var topo = el('div', 'recado__topo');
      var av = el('span', 'recado__avatar', nome.trim().charAt(0).toUpperCase() || '♥');
      av.setAttribute('aria-hidden', 'true');
      topo.appendChild(av);
      var quem = el('div');
      quem.appendChild(el('p', 'recado__nome', nome));
      var quando = dataRelativa(r.data);
      if (quando) {
        var t = el('time', 'recado__data', quando);
        try { t.dateTime = new Date(r.data).toISOString(); } catch (e) { /* ignora */ }
        quem.appendChild(t);
      }
      topo.appendChild(quem);
      li.appendChild(topo);
      li.appendChild(el('p', 'recado__msg', r.mensagem || ''));
      ul.appendChild(li);
    });
    if (lista.length > estado.recadosVisiveis) {
      var maisLi = el('li', 'recados__mais');
      var b = el('button', 'botao botao--leve', 'Ver mais recados (' + (lista.length - estado.recadosVisiveis) + ')');
      b.type = 'button';
      b.id = 'btn-mais-recados';
      maisLi.appendChild(b);
      ul.appendChild(maisLi);
    }
  }

  function enviarRecado(e) {
    e.preventDefault();
    var form = e.currentTarget;
    var nomeEl = $('#recado-nome');
    var msgEl = $('#recado-msg');
    var erro = $('#recado-erro');
    var nome = nomeEl.value.trim();
    var msg = msgEl.value.trim();
    nomeEl.removeAttribute('aria-invalid');
    msgEl.removeAttribute('aria-invalid');
    if (!nome) { erro.textContent = 'Escreva seu nome.'; nomeEl.setAttribute('aria-invalid', 'true'); nomeEl.focus(); return; }
    if (!msg) { erro.textContent = 'Escreva uma mensagem para a Eva.'; msgEl.setAttribute('aria-invalid', 'true'); msgEl.focus(); return; }
    erro.textContent = '';
    if (!window.API) { erro.textContent = 'Não foi possível enviar agora. Tente de novo em instantes.'; return; }
    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Enviando…';
    Promise.resolve(window.API.enviarRecado({ nome: nome.slice(0, MAX_NOME), mensagem: msg.slice(0, MAX_MSG), site: $('#recado-site').value })).then(function (r) {
      if (r && r.ok) {
        msgEl.value = '';
        atualizarContador(msgEl, $('#recado-contador'));
        gravarStorage(CHAVE_NOME, nome);
        toast('Recado enviado! 💌 Obrigado pelo carinho.');
        return recarregar();
      }
      erro.textContent = (r && r.erro) || 'Não foi possível enviar. Tente de novo.';
    }, function () {
      erro.textContent = 'Não conseguimos falar com o servidor. Verifique a internet e tente de novo.';
    }).then(function () {
      btn.disabled = false;
      btn.textContent = 'Enviar recado';
    });
  }

  function atualizarContador(campo, saida) {
    var n = campo.value.length;
    saida.textContent = n + '/' + MAX_MSG;
    saida.classList.toggle('contador--alerta', n >= MAX_MSG - 20);
  }

  /* ---------------- dados ---------------- */

  function aplicarDados(d) {
    d = d || {};
    var lista = Array.isArray(d.presentes) && d.presentes.length ? d.presentes : (window.PRESENTES || []);
    estado.presentes = lista.filter(function (p) { return p && p.id && p.id !== VL; }).map(function (p) {
      var o = {};
      for (var k in p) if (Object.prototype.hasOwnProperty.call(p, k)) o[k] = p[k];
      o.valor = Number(p.valor) || 0;
      return o;
    });
    estado.porId = {};
    estado.presentes.forEach(function (p) { estado.porId[p.id] = p; });
    estado.presenteados = d.presenteados && typeof d.presenteados === 'object' ? d.presenteados : {};
    estado.mural = Array.isArray(d.mural) ? d.mural : [];
    estado.demo = !!d.demo;
    estado.carregado = true;

    var aviso = $('#aviso-erro');
    if (d.erro) {
      aviso.textContent = 'Não conseguimos atualizar a lista agora. Alguns presentes podem já ter sido escolhidos; tente recarregar a página daqui a pouco.';
      aviso.hidden = false;
    } else {
      aviso.hidden = true;
    }

    var mud = conferirCarrinho();
    montarChips();
    atualizarTudo();
    renderMural();
    return mud;
  }

  function recarregar() {
    var p;
    try {
      p = window.API && window.API.carregar ? window.API.carregar() : Promise.reject(new Error('API ausente'));
    } catch (e) { p = Promise.reject(e); }
    return Promise.resolve(p).then(aplicarDados, function (err) {
      if (window.console) console.warn('Falha ao carregar dados:', err);
      return aplicarDados({ presentes: window.PRESENTES, presenteados: estado.presenteados, mural: estado.mural, erro: true });
    });
  }

  /* ---------------- eventos ---------------- */

  function ligarEventos() {
    $('#chips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cat]');
      if (!b) return;
      estado.categoria = b.getAttribute('data-cat');
      $all('.chip', this).forEach(function (c) { c.setAttribute('aria-pressed', String(c === b)); });
      renderGrade();
    });

    $('#ordenar').addEventListener('change', function () {
      estado.ordem = this.value;
      renderGrade();
    });

    var grade = $('#grade');
    grade.addEventListener('click', function (e) {
      var b = e.target.closest('[data-add]');
      if (!b || b.disabled) return;
      if (b.hasAttribute('data-abrir-carrinho')) { abrirCarrinho(); return; }
      adicionar(b.getAttribute('data-add'));
    });
    grade.addEventListener('submit', function (e) {
      if (e.target.id !== 'form-livre') return;
      e.preventDefault();
      var inp = $('#livre-valor');
      var erro = $('#livre-erro');
      var v = parseValor(inp.value);
      if (!(v >= VL_MIN)) {
        erro.textContent = 'O valor mínimo é ' + reais(VL_MIN) + '.';
        inp.setAttribute('aria-invalid', 'true');
        inp.focus();
        return;
      }
      if (v > VL_MAX) {
        erro.textContent = 'Para valores acima de ' + reais(VL_MAX) + ', fale direto com o papai. 😉';
        inp.setAttribute('aria-invalid', 'true');
        inp.focus();
        return;
      }
      var it = noCarrinho(VL);
      if (it) it.valor = v; else estado.carrinho.push({ id: VL, qtd: 1, valor: v });
      salvarCarrinho();
      atualizarTudo();
      pularFab();
      toast('💝 ' + reais(v) + (it ? ' atualizado na sua lista!' : ' foi para a sua lista!'));
      var novo = $('#livre-valor');
      if (novo) novo.focus({ preventScroll: true });
    });

    $('#fab').addEventListener('click', abrirCarrinho);

    $all('.camada').forEach(function (c) {
      c.addEventListener('click', function (e) {
        if (e.target.closest('[data-fechar]') && !enviando) fecharCamada();
      });
    });

    $('#carrinho-itens').addEventListener('click', function (e) {
      var q = e.target.closest('[data-qtd]');
      if (q) { alterarQtd(q.getAttribute('data-id'), Number(q.getAttribute('data-qtd'))); return; }
      var r = e.target.closest('[data-remover]');
      if (r) remover(r.getAttribute('data-remover'));
    });
    $('#carrinho-vazio').addEventListener('click', function (e) {
      if (e.target.closest('[data-fechar]')) {
        setTimeout(function () { var s = $('#presentes'); if (s) s.scrollIntoView({ behavior: semMovimento ? 'auto' : 'smooth' }); }, 10);
      }
    });

    $('#btn-finalizar').addEventListener('click', abrirCheckout);
    $('#passo-1').addEventListener('submit', irParaPix);
    $('#btn-voltar').addEventListener('click', function () { irPasso(1); $('#ck-nome').focus(); });
    $('#btn-copiar').addEventListener('click', copiarPix);
    $('#btn-feito').addEventListener('click', registrar);

    var ckMsg = $('#ck-msg');
    ckMsg.addEventListener('input', function () { atualizarContador(ckMsg, $('#ck-contador')); });
    var rcMsg = $('#recado-msg');
    rcMsg.addEventListener('input', function () { atualizarContador(rcMsg, $('#recado-contador')); });
    $('#ck-nome').maxLength = MAX_NOME;
    $('#recado-nome').maxLength = MAX_NOME;

    $('#form-recado').addEventListener('submit', enviarRecado);
    $('#recados').addEventListener('click', function (e) {
      if (e.target.id !== 'btn-mais-recados') return;
      estado.recadosVisiveis += RECADOS_POR_VEZ;
      renderMural();
      var novo = $('#btn-mais-recados');
      if (novo) novo.focus();
    });

    var nomeSalvo = lerStorage(CHAVE_NOME);
    if (nomeSalvo) $('#recado-nome').value = nomeSalvo;
  }

  /* ---------------- início ---------------- */

  function iniciar() {
    montarTopo();
    carregarCarrinho();
    ligarEventos();
    // Mostra a lista local na hora e atualiza quando a API responder.
    estado.carregado = false;
    var lista = window.PRESENTES || [];
    estado.presentes = lista.slice();
    estado.porId = {};
    lista.forEach(function (p) { estado.porId[p.id] = p; });
    montarChips();
    atualizarTudo();
    renderMural();
    recarregar().then(function (mud) {
      if (mud && mud.length) toast('Sua lista foi ajustada: alguns presentes já foram dados.');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
