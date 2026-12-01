// Cliente do back-end (Google Apps Script). Define window.API.
//
//   API.carregar()                         -> Promise<{presentes, presenteados, mural, demo, erro?}>
//   API.registrarPedido({nome, mensagem, itens:[{id,qtd}]}) -> Promise<{ok, total?, erro?}>
//   API.enviarRecado({nome, mensagem})     -> Promise<{ok, erro?}>
//
// Sem CONFIG.apiUrl o site roda em "modo demonstração": tudo fica só no
// navegador de quem está testando (localStorage "lista-eva-demo").
(function () {
  'use strict';

  var CHAVE_DEMO = 'lista-eva-demo';
  var TEMPO_LIMITE_MS = 20000;
  var MAX_NOME = 60;
  var MAX_MENSAGEM = 500;
  var MAX_QTD = 20;
  var ID_VALOR_LIVRE = 'valor-livre';
  var VALOR_LIVRE_MIN = 10;
  var VALOR_LIVRE_MAX = 5000;

  // Recados de exemplo do modo demonstração (não são gravados).
  var EXEMPLOS_MURAL = [
    { nome: 'Vovó Maria', mensagem: 'Parabéns, minha princesa! Aproveite muito o mar do Rio com o papai e a mamãe. Te amo!', data: '2026-11-28T15:20:00.000Z', exemplo: true },
    { nome: 'Tia Ju', mensagem: 'Um ano de muita alegria! Manda foto do bondinho! 🚡', data: '2026-11-27T22:05:00.000Z', exemplo: true }
  ];

  var memoria = null; // usado se o localStorage não estiver disponível

  function config() { return window.CONFIG || {}; }
  function apiUrl() { return String(config().apiUrl || '').trim(); }
  function listaLocal() { return Array.isArray(window.PRESENTES) ? window.PRESENTES : []; }
  function copia(o) { return JSON.parse(JSON.stringify(o)); }

  /* ---------------- armazenamento demo ---------------- */

  function lerDemo() {
    try {
      var bruto = window.localStorage.getItem(CHAVE_DEMO);
      if (bruto) {
        var d = JSON.parse(bruto);
        if (d && Array.isArray(d.pedidos) && Array.isArray(d.mural)) return d;
      }
    } catch (e) { /* sem localStorage ou JSON inválido */ }
    return memoria ? copia(memoria) : { pedidos: [], mural: [] };
  }

  function salvarDemo(d) {
    memoria = copia(d);
    try { window.localStorage.setItem(CHAVE_DEMO, JSON.stringify(d)); } catch (e) { /* fica só na memória */ }
  }

  /* ---------------- utilidades ---------------- */

  function limpar(v, multilinha) {
    var s = v === null || v === undefined ? '' : String(v);
    s = multilinha ? s.replace(/\r\n?/g, '\n') : s.replace(/\s+/g, ' ');
    return s.trim();
  }

  function normalizarPresente(p, local) {
    local = local || {};
    var valor = Number(p.valor);
    var limite = p.limite === null || p.limite === undefined || p.limite === '' ? null : Number(p.limite);
    return {
      id: String(p.id),
      nome: p.nome || local.nome || '',
      descricao: p.descricao || local.descricao || '',
      valor: isFinite(valor) ? valor : 0,
      emoji: p.emoji || local.emoji || '🎁',
      cor: p.cor || local.cor || '#F3E3C3',
      imagem: p.imagem || local.imagem || '',
      limite: limite === null || !isFinite(limite) ? null : limite,
      categoria: p.categoria || local.categoria || ''
    };
  }

  function validar(dados, exigeItens) {
    var nome = limpar(dados && dados.nome, false);
    var mensagem = limpar(dados && dados.mensagem, true);
    if (!nome) return { erro: 'Escreva seu nome.' };
    if (nome.length > MAX_NOME) return { erro: 'O nome pode ter no máximo ' + MAX_NOME + ' caracteres.' };
    if (mensagem.length > MAX_MENSAGEM) return { erro: 'A mensagem pode ter no máximo ' + MAX_MENSAGEM + ' caracteres.' };
    var itens = [];
    var site = dados && dados.site;
    if (exigeItens) {
      var porId = {};
      var valorLivre = null;
      var erroLivre = null;
      (Array.isArray(dados.itens) ? dados.itens : []).forEach(function (it) {
        if (!it || !it.id) return;
        if (it.id === ID_VALOR_LIVRE) {
          var v = Math.round(Number(it.valor) * 100) / 100;
          if (valorLivre !== null) erroLivre = 'Só pode haver um valor livre por pedido.';
          else if (!(v >= VALOR_LIVRE_MIN && v <= VALOR_LIVRE_MAX)) erroLivre = 'O valor livre deve ser entre R$ 10,00 e R$ 5.000,00.';
          else valorLivre = v;
          return;
        }
        var q = Math.floor(Number(it.qtd));
        if (!(q > 0)) return;
        if (!porId[it.id]) { porId[it.id] = 0; itens.push(String(it.id)); }
        porId[it.id] += q;
      });
      if (erroLivre) return { erro: erroLivre };
      if (!itens.length && valorLivre === null) return { erro: 'Escolha pelo menos um presente.' };
      itens = itens.map(function (id) { return { id: id, qtd: porId[id] }; });
      for (var i = 0; i < itens.length; i++) {
        if (itens[i].qtd > MAX_QTD) return { erro: 'Quantidade inválida (de 1 a ' + MAX_QTD + ').' };
      }
      if (valorLivre !== null) itens.push({ id: ID_VALOR_LIVRE, qtd: 1, valor: valorLivre });
    } else if (!mensagem) {
      return { erro: 'Escreva uma mensagem para o mural.' };
    }
    return { nome: nome, mensagem: mensagem, itens: itens, site: site };
  }

  function comTempoLimite(promessa, ms) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error('tempo esgotado')); }, ms);
      promessa.then(function (v) { clearTimeout(t); resolve(v); },
        function (e) { clearTimeout(t); reject(e); });
    });
  }

  /* ---------------- modo demonstração ---------------- */

  // Campo escondido "site": só robô preenche. Finge sucesso e não grava.
  function temHoneypot(dados) {
    return !!(dados && dados.site !== undefined && dados.site !== null && String(dados.site).trim() !== '');
  }

  function somarPresenteados(pedidos) {
    var soma = {};
    pedidos.forEach(function (p) {
      (p.itens || []).forEach(function (it) {
        if (it.id === ID_VALOR_LIVRE) return;
        soma[it.id] = (soma[it.id] || 0) + it.qtd;
      });
    });
    return soma;
  }

  function carregarDemo() {
    var d = lerDemo();
    var mural = d.mural.slice().sort(function (a, b) { return a.data < b.data ? 1 : a.data > b.data ? -1 : 0; });
    return {
      presentes: listaLocal().map(function (p) { return normalizarPresente(p); }),
      presenteados: somarPresenteados(d.pedidos),
      mural: mural.concat(copia(EXEMPLOS_MURAL)).slice(0, 200),
      demo: true
    };
  }

  function pedidoDemo(dados) {
    if (temHoneypot(dados)) return { ok: true };
    var v = validar(dados, true);
    if (v.erro) return { ok: false, erro: v.erro };
    var porId = {};
    listaLocal().forEach(function (p) { porId[p.id] = p; });
    var normais = v.itens.filter(function (it) { return it.id !== ID_VALOR_LIVRE; });
    var invalidos = normais.filter(function (it) { return !porId[it.id]; }).map(function (it) { return it.id; });
    if (invalidos.length) return { ok: false, erro: 'Presente não encontrado ou indisponível.', invalidos: invalidos };

    var d = lerDemo();
    var ja = somarPresenteados(d.pedidos);
    var esgotados = normais.filter(function (it) {
      var lim = porId[it.id].limite;
      return lim !== null && lim !== undefined && (ja[it.id] || 0) + it.qtd > lim;
    }).map(function (it) { return it.id; });
    if (esgotados.length) {
      var nomes = esgotados.map(function (id) { return porId[id].nome; }).join(', ');
      return { ok: false, erro: 'Esgotado: ' + nomes + '. Alguém já deu esse presente.', esgotados: esgotados };
    }

    var total = 0;
    v.itens.forEach(function (it) {
      total += it.id === ID_VALOR_LIVRE ? it.valor : Number(porId[it.id].valor) * it.qtd;
    });
    total = Math.round(total * 100) / 100;
    var agora = new Date().toISOString();
    d.pedidos.push({ data: agora, nome: v.nome, mensagem: v.mensagem, itens: v.itens, total: total });
    if (v.mensagem) d.mural.push({ nome: v.nome, mensagem: v.mensagem, data: agora });
    salvarDemo(d);
    return { ok: true, total: total };
  }

  function recadoDemo(dados) {
    if (temHoneypot(dados)) return { ok: true };
    var v = validar(dados, false);
    if (v.erro) return { ok: false, erro: v.erro };
    var d = lerDemo();
    d.mural.push({ nome: v.nome, mensagem: v.mensagem, data: new Date().toISOString() });
    salvarDemo(d);
    return { ok: true };
  }

  /* ---------------- servidor ---------------- */

  function carregarServidor(url) {
    return comTempoLimite(fetch(url, { method: 'GET', cache: 'no-store', redirect: 'follow' }), TEMPO_LIMITE_MS)
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (j) {
        if (!j || j.ok !== true || !Array.isArray(j.presentes)) throw new Error((j && j.erro) || 'resposta inválida');
        var locais = {};
        listaLocal().forEach(function (p) { locais[p.id] = p; });
        return {
          presentes: j.presentes.map(function (p) { return normalizarPresente(p, locais[p.id]); }),
          presenteados: j.presenteados && typeof j.presenteados === 'object' ? j.presenteados : {},
          mural: Array.isArray(j.mural) ? j.mural : [],
          demo: false
        };
      })
      .catch(function (e) {
        if (window.console) console.warn('[API] Falha ao carregar do servidor; usando lista local.', e);
        return {
          presentes: listaLocal().map(function (p) { return normalizarPresente(p); }),
          presenteados: {},
          mural: [],
          demo: false,
          erro: true
        };
      });
  }

  function enviarServidor(url, corpo) {
    return comTempoLimite(fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(corpo),
      redirect: 'follow'
    }), TEMPO_LIMITE_MS)
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.ok === true) return j;
        return Object.assign({}, j || {}, { ok: false, erro: (j && j.erro) || 'Não foi possível registrar. Tente de novo.' });
      })
      .catch(function () {
        return { ok: false, erro: 'Não conseguimos falar com o servidor. Verifique a internet e tente de novo.' };
      });
  }

  /* ---------------- API pública ---------------- */

  window.API = {
    carregar: function () {
      var url = apiUrl();
      if (!url) return Promise.resolve(carregarDemo());
      return carregarServidor(url);
    },

    registrarPedido: function (dados) {
      var url = apiUrl();
      if (!url) return Promise.resolve(pedidoDemo(dados || {}));
      var v = validar(dados || {}, true);
      if (v.erro) return Promise.resolve({ ok: false, erro: v.erro });
      var corpo = { tipo: 'pedido', nome: v.nome, mensagem: v.mensagem, itens: v.itens };
      if (v.site) corpo.site = String(v.site);
      return enviarServidor(url, corpo);
    },

    enviarRecado: function (dados) {
      var url = apiUrl();
      if (!url) return Promise.resolve(recadoDemo(dados || {}));
      var v = validar(dados || {}, false);
      if (v.erro) return Promise.resolve({ ok: false, erro: v.erro });
      var corpo = { tipo: 'recado', nome: v.nome, mensagem: v.mensagem };
      if (v.site) corpo.site = String(v.site);
      return enviarServidor(url, corpo);
    },

    // Só para testes no modo demonstração: apaga pedidos/recados locais.
    limparDemo: function () {
      memoria = null;
      try { window.localStorage.removeItem(CHAVE_DEMO); } catch (e) { /* ignora */ }
    }
  };
})();
