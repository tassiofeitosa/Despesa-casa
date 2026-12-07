// Diário da viagem da Eva: topo, vídeos por dia (YouTube) e mural de recados.
// Tudo que vem da API (nomes, mensagens) entra na página com textContent.
(function () {
  'use strict';

  var CONFIG = window.CONFIG || {};
  var EVENTO = CONFIG.evento || {};
  var DIARIO = Array.isArray(window.DIARIO) ? window.DIARIO : [];

  var MAX_NOME = 60;
  var MAX_MSG = 500;
  var CHAVE_NOME = 'lista-eva-nome';
  var RECADOS_POR_VEZ = 12;
  var TONS = ['#F7B7C8', '#8FD3C9', '#FFD98A', '#B9DDF0', '#D9CCF2', '#FFCBB0'];

  var estado = { mural: [], demo: false, carregado: false, recadosVisiveis: RECADOS_POR_VEZ };

  /* ---------------- utilidades ---------------- */

  function $(sel, raiz) { return (raiz || document).querySelector(sel); }
  function $all(sel, raiz) { return Array.prototype.slice.call((raiz || document).querySelectorAll(sel)); }

  function el(tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined && texto !== null) e.textContent = String(texto);
    return e;
  }

  function lerStorage(chave) {
    try { return window.localStorage.getItem(chave); } catch (e) { return null; }
  }
  function gravarStorage(chave, valor) {
    try { window.localStorage.setItem(chave, valor); } catch (e) { /* segue sem persistir */ }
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

  // Aceita link do YouTube (watch, youtu.be, shorts, embed) ou só o ID.
  function idYoutube(txt) {
    var s = String(txt || '').trim();
    if (/^[\w-]{11}$/.test(s)) return s;
    var m = s.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
    return m ? m[1] : '';
  }

  /* ---------------- topo ---------------- */

  function montarTopo() {
    if (EVENTO.titulo) $('#hero-titulo').textContent = EVENTO.titulo;
    if (EVENTO.local) $('#hero-local').textContent = EVENTO.local;
    $('#hero-data').textContent = EVENTO.dataTexto || '';

    var depois = EVENTO.fimViagem && Date.now() >= new Date(EVENTO.fimViagem).getTime();
    var texto = depois && EVENTO.textoDepois ? EVENTO.textoDepois : EVENTO.texto;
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
    if (!fotos.length) return;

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
    rotulo.textContent = 'Faltam para o 1º aninho';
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

  /* ---------------- diário ---------------- */

  var porId = {};

  function dataDoDia(dia) { return new Date(dia.data + 'T00:00:00-03:00'); }

  function cardMomento(m, dia) {
    var vid = idYoutube(m.video);
    var li = el('li', 'momento' + (vid ? ' momento--pronto' : ''));
    li.id = 'v-' + m.id;
    var midia = el(vid ? 'button' : 'div', 'momento__midia');
    if (vid) {
      midia.type = 'button';
      midia.setAttribute('data-video', m.id);
      midia.setAttribute('aria-label', 'Assistir: ' + m.titulo);
    }
    var img = el('img');
    img.src = m.capa || m.foto || (vid ? 'https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg' : '');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = 400; img.height = 500;
    midia.appendChild(img);

    var selo;
    if (vid) {
      var play = el('span', 'momento__play');
      play.setAttribute('aria-hidden', 'true');
      midia.appendChild(play);
      selo = el('span', 'momento__selo momento__selo--pronto', '▶ Assistir');
    } else if (Date.now() < dataDoDia(dia).getTime()) {
      var d = dataDoDia(dia);
      selo = el('span', 'momento__selo', '📅 ' + d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' }));
    } else {
      selo = el('span', 'momento__selo', '🎬 Vídeo em breve');
    }
    midia.appendChild(selo);
    li.appendChild(midia);

    var corpo = el('div', 'momento__corpo');
    corpo.appendChild(el('h4', 'momento__titulo', m.titulo));
    if (m.texto) corpo.appendChild(el('p', 'momento__texto', m.texto));
    li.appendChild(corpo);
    return li;
  }

  function renderDiario() {
    var caixa = $('#diario-dias');
    caixa.textContent = '';
    var total = 0, prontos = 0;
    DIARIO.forEach(function (dia) {
      var d = dataDoDia(dia);
      var sec = el('section', 'dia');
      sec.id = 'dia-' + dia.data.slice(8, 10);
      var cab = el('header', 'dia__cab');
      var badge = el('p', 'dia__data');
      badge.appendChild(el('span', '', dia.semana || ''));
      badge.appendChild(el('b', '', d.toLocaleDateString('pt-BR', { day: 'numeric', timeZone: 'America/Sao_Paulo' })));
      badge.appendChild(el('small', '', 'dez'));
      cab.appendChild(badge);
      cab.appendChild(el('h3', 'dia__titulo', dia.titulo));
      sec.appendChild(cab);
      var ul = el('ul', 'momentos');
      (dia.momentos || []).forEach(function (m) {
        porId[m.id] = m;
        total++;
        if (idYoutube(m.video)) prontos++;
        ul.appendChild(cardMomento(m, dia));
      });
      sec.appendChild(ul);
      caixa.appendChild(sec);
    });

    var prog = $('#diario-progresso');
    if (!prontos) {
      var inicio = DIARIO[0] ? dataDoDia(DIARIO[0]) : null;
      prog.textContent = inicio && Date.now() < inicio.getTime()
        ? 'Os vídeos começam a chegar no dia 21 de dezembro 🌴'
        : 'Os primeiros vídeos estão chegando 🎬';
    } else if (prontos < total) {
      prog.textContent = prontos + ' de ' + total + ' vídeos já estão aqui 🎬';
    } else {
      prog.textContent = 'Todos os ' + total + ' vídeos estão aqui! 💕';
    }
  }

  /* ---------------- player ---------------- */

  var voltarFoco = null;

  function abrirVideo(id) {
    var m = porId[id];
    var vid = m && idYoutube(m.video);
    if (!vid) return;
    var camada = $('#player');
    var quadro = $('#player-quadro');
    quadro.className = 'player__quadro player__quadro--' + (m.formato === 'horizontal' ? 'horizontal' : 'vertical');
    quadro.textContent = '';
    var f = el('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + vid + '?autoplay=1&playsinline=1&rel=0&modestbranding=1';
    f.title = m.titulo;
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    quadro.appendChild(f);
    $('#player-titulo').textContent = m.titulo;
    voltarFoco = document.activeElement;
    camada.hidden = false;
    document.body.classList.add('travado');
    setTimeout(function () { $('#player-fechar').focus(); }, 30);
    if (history.replaceState) history.replaceState(null, '', '#v-' + id);
  }

  function fecharVideo() {
    var camada = $('#player');
    if (camada.hidden) return;
    $('#player-quadro').textContent = ''; // para o vídeo
    camada.hidden = true;
    document.body.classList.remove('travado');
    if (voltarFoco && voltarFoco.focus) voltarFoco.focus();
  }

  // Link direto para um vídeo (#v-bondinho): rola até ele e destaca.
  function irParaHash() {
    var h = decodeURIComponent(location.hash || '');
    if (h.indexOf('#v-') !== 0) return;
    var card = document.getElementById(h.slice(1));
    if (!card) return;
    card.scrollIntoView({ block: 'center' });
    card.classList.add('momento--destaque');
    setTimeout(function () { card.classList.remove('momento--destaque'); }, 2600);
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

  function recarregar() {
    var p;
    try {
      p = window.API && window.API.carregar ? window.API.carregar() : Promise.reject(new Error('API ausente'));
    } catch (e) { p = Promise.reject(e); }
    return Promise.resolve(p).then(function (d) {
      d = d || {};
      estado.mural = Array.isArray(d.mural) ? d.mural : [];
      estado.demo = !!d.demo;
    }, function (err) {
      if (window.console) console.warn('Falha ao carregar recados:', err);
    }).then(function () {
      estado.carregado = true;
      renderMural();
    });
  }

  /* ---------------- início ---------------- */

  function ligarEventos() {
    $('#diario-dias').addEventListener('click', function (e) {
      var b = e.target.closest('[data-video]');
      if (b) abrirVideo(b.getAttribute('data-video'));
    });
    $('#player').addEventListener('click', function (e) {
      if (e.target.closest('[data-fechar]')) fecharVideo();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') fecharVideo();
      if (e.key === 'Tab' && !$('#player').hidden) { e.preventDefault(); $('#player-fechar').focus(); }
    });

    var rcMsg = $('#recado-msg');
    rcMsg.addEventListener('input', function () { atualizarContador(rcMsg, $('#recado-contador')); });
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

  function iniciar() {
    montarTopo();
    renderDiario();
    ligarEventos();
    renderMural();
    recarregar();
    irParaHash();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
