// Testes do back-end (apps-script/Code.gs) e do cliente (js/api.js) em modo demo.
// Rodar: node lista-eva/tests/apps-script.test.js
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const RAIZ = path.join(__dirname, '..');
const CODE_GS = fs.readFileSync(path.join(RAIZ, 'apps-script', 'Code.gs'), 'utf8');
const API_JS = fs.readFileSync(path.join(RAIZ, 'js', 'api.js'), 'utf8');
const PRESENTES_JS = fs.readFileSync(path.join(RAIZ, 'js', 'presentes.js'), 'utf8');

/* ------------------------------------------------------------------ */
/* Mocks mínimos do Apps Script (planilha em memória)                  */
/* ------------------------------------------------------------------ */

function criarSheet(nome) {
  const sh = {
    nome,
    dados: [], // matriz de linhas
    frozen: 0,
    validacoes: [],
    formatos: [],
    getName: () => nome,
    getLastRow() {
      for (let i = sh.dados.length - 1; i >= 0; i--) {
        if (sh.dados[i].some((v) => v !== '' && v !== null && v !== undefined)) return i + 1;
      }
      return 0;
    },
    getLastColumn() { return sh.dados.reduce((m, l) => Math.max(m, l.length), 0); },
    getMaxRows() { return Math.max(1000, sh.dados.length); },
    setFrozenRows(n) { sh.frozen = n; return sh; },
    appendRow(linha) { sh.dados.splice(sh.getLastRow(), 0, linha.slice()); return sh; },
    getDataRange() { return sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), Math.max(sh.getLastColumn(), 1)); },
    getRange(r, c, nr = 1, nc = 1) {
      const range = {
        setValues(vals) {
          assert.strictEqual(vals.length, nr, 'setValues: número de linhas');
          vals.forEach((linha, i) => {
            assert.strictEqual(linha.length, nc, 'setValues: número de colunas');
            const idx = r - 1 + i;
            while (sh.dados.length <= idx) sh.dados.push([]);
            linha.forEach((v, j) => { sh.dados[idx][c - 1 + j] = v; });
          });
          return range;
        },
        getValues() {
          const out = [];
          for (let i = 0; i < nr; i++) {
            const linha = sh.dados[r - 1 + i] || [];
            const o = [];
            for (let j = 0; j < nc; j++) { const v = linha[c - 1 + j]; o.push(v === undefined ? '' : v); }
            out.push(o);
          }
          return out;
        },
        setFontWeight() { return range; },
        setBackground() { return range; },
        setNumberFormat(f) { sh.formatos.push({ r, c, nr, nc, f }); return range; },
        setDataValidation(v) { sh.validacoes.push({ r, c, nr, nc, v }); return range; }
      };
      return range;
    }
  };
  return sh;
}

function criarAmbienteGs() {
  const abas = {};
  const emails = [];
  const travas = { pegou: 0, soltou: 0 };
  const cache = {}; // chave -> { valor, ttl }
  const ss = {
    getSheetByName: (n) => abas[n] || null,
    insertSheet: (n) => { assert(!abas[n], 'insertSheet duplicado: ' + n); abas[n] = criarSheet(n); return abas[n]; },
    getUrl: () => 'https://docs.google.com/spreadsheets/d/teste'
  };
  function builder() {
    const regra = {};
    const b = {
      requireValueInList(l, d) { regra.lista = l; regra.dropdown = d; return b; },
      requireCheckbox() { regra.checkbox = true; return b; },
      setAllowInvalid(x) { regra.allowInvalid = x; return b; },
      build() { return regra; }
    };
    return b;
  }
  const ctx = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, newDataValidation: builder, flush() {} },
    LockService: {
      getScriptLock: () => ({
        waitLock() { travas.pegou++; },
        releaseLock() { travas.soltou++; }
      })
    },
    ContentService: {
      MimeType: { JSON: 'application/json', JAVASCRIPT: 'application/javascript' },
      createTextOutput(texto) {
        const out = { texto, mime: null, setMimeType(m) { out.mime = m; return out; }, getContent: () => texto };
        return out;
      }
    },
    MailApp: { sendEmail(o) { emails.push(o); } },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => (k in cache ? cache[k].valor : null),
        put: (k, v, ttl) => { assert(typeof v === 'string'); assert(ttl > 0 && ttl <= 21600); cache[k] = { valor: v, ttl }; }
      })
    },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'dono@example.com' }) },
    console
  };
  vm.createContext(ctx);
  vm.runInContext(CODE_GS, ctx, { filename: 'Code.gs' });
  return { ctx, abas, emails, travas, cache };
}

const json = (out) => JSON.parse(out.getContent());
const post = (ctx, corpo) => json(ctx.doPost({ postData: { contents: typeof corpo === 'string' ? corpo : JSON.stringify(corpo), type: 'text/plain' } }));
const get = (ctx, parameter = {}) => ctx.doGet({ parameter });

/* ------------------------------------------------------------------ */
/* Mini executor de testes                                             */
/* ------------------------------------------------------------------ */

const testes = [];
const teste = (nome, fn) => testes.push({ nome, fn });

/* ---------------- Code.gs ---------------- */

teste('configurar() cria abas, cabeçalhos, validações e 17 presentes', () => {
  const { ctx, abas } = criarAmbienteGs();
  ctx.configurar();
  assert.deepStrictEqual(Object.keys(abas).sort(), ['Mural', 'Pedidos', 'Presentes']);
  assert.deepStrictEqual(abas.Presentes.dados[0], ['id', 'nome', 'descricao', 'valor', 'emoji', 'cor', 'imagem', 'limite', 'categoria', 'ativo']);
  assert.deepStrictEqual(abas.Pedidos.dados[0], ['data', 'nome', 'mensagem', 'itens', 'itens_json', 'total', 'status']);
  assert.deepStrictEqual(abas.Mural.dados[0], ['data', 'nome', 'mensagem', 'visivel']);
  assert.strictEqual(abas.Presentes.getLastRow(), 18);
  for (const n of ['Presentes', 'Pedidos', 'Mural']) assert.strictEqual(abas[n].frozen, 1);
  const vStatus = abas.Pedidos.validacoes.find((v) => v.c === 7);
  assert.deepStrictEqual(Array.from(vStatus.v.lista), ['a conferir', 'recebido', 'não recebido']);
  assert(abas.Mural.validacoes.find((v) => v.c === 4 && v.v.checkbox));
  // todos ativos
  assert(abas.Presentes.dados.slice(1).every((l) => l[9] === true));
});

teste('configurar() é idempotente e a lista bate com presentes.js', () => {
  const { ctx, abas } = criarAmbienteGs();
  ctx.configurar();
  ctx.configurar();
  assert.strictEqual(abas.Presentes.getLastRow(), 18);
  assert.strictEqual(abas.Pedidos.getLastRow(), 1);
  assert.strictEqual(abas.Pedidos.dados.filter((l) => l[0] === 'data').length, 1);
  const w = { window: {} };
  vm.createContext(w);
  vm.runInContext(PRESENTES_JS, w);
  const local = JSON.parse(JSON.stringify(w.window.PRESENTES));
  const servidor = json(get(ctx)).presentes;
  assert.deepStrictEqual(servidor, local);
});

teste('doGet: tipos corretos, só ativos, presenteados e mural', () => {
  const { ctx, abas } = criarAmbienteGs();
  ctx.configurar();
  // desativa o bondinho; põe valor como texto e limite vazio em outro
  const linhaBond = abas.Presentes.dados.find((l) => l[0] === 'bondinho');
  linhaBond[9] = false;
  const linhaAqua = abas.Presentes.dados.find((l) => l[0] === 'aquario');
  linhaAqua[3] = '120,50';
  abas.Pedidos.appendRow([new Date('2026-12-01T10:00:00Z'), 'Ana', '', '2x Lanchinho', JSON.stringify([{ id: 'lanchinho-praia', qtd: 2 }]), 40, 'a conferir']);
  abas.Pedidos.appendRow([new Date('2026-12-01T11:00:00Z'), 'Bia', '', '1x Lanchinho', JSON.stringify([{ id: 'lanchinho-praia', qtd: 1 }]), 20, 'recebido']);
  abas.Pedidos.appendRow([new Date('2026-12-01T12:00:00Z'), 'Caio', '', '1x AquaRio', JSON.stringify([{ id: 'aquario', qtd: 1 }]), 120, 'não recebido']);
  abas.Mural.appendRow([new Date('2026-12-01T10:00:00Z'), 'Ana', 'Primeiro', true]);
  abas.Mural.appendRow([new Date('2026-12-01T12:00:00Z'), 'Bia', 'Escondido', false]);
  abas.Mural.appendRow([new Date('2026-12-01T13:00:00Z'), 'Caio', 'Mais novo', 'TRUE']);

  const out = get(ctx);
  assert.strictEqual(out.mime, 'application/json');
  const r = JSON.parse(out.getContent());
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.presentes.length, 16);
  assert(!r.presentes.some((p) => p.id === 'bondinho'));
  const aqua = r.presentes.find((p) => p.id === 'aquario');
  assert.strictEqual(aqua.valor, 120.5);
  assert.strictEqual(aqua.limite, 1);
  assert.strictEqual(r.presentes.find((p) => p.id === 'lanchinho-praia').limite, null);
  assert(r.presentes.every((p) => typeof p.valor === 'number'));
  assert.deepStrictEqual(r.presenteados, { 'lanchinho-praia': 3 });
  assert.deepStrictEqual(r.mural.map((m) => m.mensagem), ['Mais novo', 'Primeiro']);
  assert.strictEqual(r.mural[0].data, '2026-12-01T13:00:00.000Z');
  assert.deepStrictEqual(Object.keys(r.mural[0]).sort(), ['data', 'mensagem', 'nome']);
});

teste('doGet: JSONP com callback válido; callback malicioso é ignorado', () => {
  const { ctx } = criarAmbienteGs();
  ctx.configurar();
  const out = get(ctx, { callback: 'minhaFn' });
  assert.strictEqual(out.mime, 'application/javascript');
  assert(/^minhaFn\(\{"ok":true/.test(out.getContent()));
  const ruim = get(ctx, { callback: 'alert(1);x' });
  assert.strictEqual(ruim.mime, 'application/json');
});

teste('doGet sem configurar() retorna ok:false com explicação', () => {
  const { ctx } = criarAmbienteGs();
  const r = json(get(ctx));
  assert.strictEqual(r.ok, false);
  assert(/configurar/.test(r.erro));
});

teste('doPost: pedido válido grava Pedidos + Mural, usa trava e manda e-mail', () => {
  const { ctx, abas, emails, travas } = criarAmbienteGs();
  ctx.configurar();
  const r = post(ctx, { tipo: 'pedido', nome: '  Tia   Carla ', mensagem: 'Parabéns Eva!', itens: [{ id: 'bondinho', qtd: 1 }, { id: 'lanchinho-praia', qtd: 3 }] });
  assert.deepStrictEqual(r, { ok: true, total: 265 });
  const ped = abas.Pedidos.dados[1];
  assert.strictEqual(Object.prototype.toString.call(ped[0]), '[object Date]');
  assert.strictEqual(ped[1], 'Tia Carla');
  assert.strictEqual(ped[3], '1x Passeio no Bondinho; 3x Lanchinho na beira da praia');
  assert.deepStrictEqual(JSON.parse(ped[4]), [{ id: 'bondinho', qtd: 1 }, { id: 'lanchinho-praia', qtd: 3 }]);
  assert.strictEqual(ped[5], 265);
  assert.strictEqual(ped[6], 'a conferir');
  assert.strictEqual(abas.Mural.getLastRow(), 2);
  assert.deepStrictEqual(Array.from(abas.Mural.dados[1].slice(1)), ['Tia Carla', 'Parabéns Eva!', true]);
  assert.strictEqual(travas.pegou, 1);
  assert.strictEqual(travas.soltou, 1);
  assert.strictEqual(emails.length, 1);
  assert.strictEqual(emails[0].to, 'dono@example.com');
  assert(/Tia Carla/.test(emails[0].subject));
  const g = json(get(ctx));
  assert.deepStrictEqual(g.presenteados, { bondinho: 1, 'lanchinho-praia': 3 });
});

teste('doPost: pedido sem mensagem não vai para o Mural; ids repetidos são somados', () => {
  const { ctx, abas } = criarAmbienteGs();
  ctx.configurar();
  const r = post(ctx, { tipo: 'pedido', nome: 'Léo', mensagem: '   ', itens: [{ id: 'agua-de-coco', qtd: 1 }, { id: 'agua-de-coco', qtd: 2 }] });
  assert.deepStrictEqual(r, { ok: true, total: 75 });
  assert.strictEqual(abas.Mural.getLastRow(), 1);
  assert.deepStrictEqual(JSON.parse(abas.Pedidos.dados[1][4]), [{ id: 'agua-de-coco', qtd: 3 }]);
});

teste('doPost: total recalculado no servidor (ignora total/valor do cliente)', () => {
  const { ctx, abas } = criarAmbienteGs();
  ctx.configurar();
  const r = post(ctx, { tipo: 'pedido', nome: 'Esperto', total: 1, itens: [{ id: 'ceia-natal', qtd: 1, valor: 0.01 }] });
  assert.deepStrictEqual(r, { ok: true, total: 300 });
  assert.strictEqual(abas.Pedidos.dados[1][5], 300);
});

teste('doPost: id inexistente ou inativo é recusado', () => {
  const { ctx, abas } = criarAmbienteGs();
  ctx.configurar();
  let r = post(ctx, { tipo: 'pedido', nome: 'X', itens: [{ id: 'nao-existe', qtd: 1 }, { id: 'aquario', qtd: 1 }] });
  assert.strictEqual(r.ok, false);
  assert.deepStrictEqual(r.invalidos, ['nao-existe']);
  abas.Presentes.dados.find((l) => l[0] === 'aquario')[9] = false;
  r = post(ctx, { tipo: 'pedido', nome: 'X', itens: [{ id: 'aquario', qtd: 1 }] });
  assert.strictEqual(r.ok, false);
  assert.deepStrictEqual(r.invalidos, ['aquario']);
  assert.strictEqual(abas.Pedidos.getLastRow(), 1);
});

teste('doPost: limite esgotado retorna ids; "não recebido" libera de novo', () => {
  const { ctx, abas } = criarAmbienteGs();
  ctx.configurar();
  assert.strictEqual(post(ctx, { tipo: 'pedido', nome: 'A', itens: [{ id: 'dia-buzios', qtd: 1 }] }).ok, true);
  let r = post(ctx, { tipo: 'pedido', nome: 'B', itens: [{ id: 'dia-buzios', qtd: 1 }, { id: 'roda-gigante', qtd: 2 }, { id: 'presente-noel', qtd: 5 }] });
  assert.strictEqual(r.ok, false);
  assert.deepStrictEqual(r.esgotados, ['dia-buzios', 'roda-gigante']);
  assert(/Esgotado/.test(r.erro));
  assert.strictEqual(abas.Pedidos.getLastRow(), 2);
  abas.Pedidos.dados[1][6] = 'não recebido';
  r = post(ctx, { tipo: 'pedido', nome: 'B', itens: [{ id: 'dia-buzios', qtd: 1 }] });
  assert.deepStrictEqual(r, { ok: true, total: 360 });
});

teste('doPost: proteção contra injeção de fórmula', () => {
  const { ctx, abas } = criarAmbienteGs();
  ctx.configurar();
  const r = post(ctx, { tipo: 'pedido', nome: '=HYPERLINK("http://x")', mensagem: '+cmd|calc', itens: [{ id: 'aquario', qtd: 1 }] });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(abas.Pedidos.dados[1][1], '\'=HYPERLINK("http://x")');
  assert.strictEqual(abas.Pedidos.dados[1][2], "'+cmd|calc");
  assert.strictEqual(abas.Mural.dados[1][1], '\'=HYPERLINK("http://x")');
  post(ctx, { tipo: 'recado', nome: '@Fulano', mensagem: '-1+1' });
  assert.strictEqual(abas.Mural.dados[2][1], "'@Fulano");
  assert.strictEqual(abas.Mural.dados[2][2], "'-1+1");
  // na leitura o apóstrofo some
  const g = json(get(ctx));
  assert(g.mural.some((m) => m.nome === '@Fulano' && m.mensagem === '-1+1'));
});

teste('doPost: recado sem mensagem é recusado; com mensagem só vai para o Mural', () => {
  const { ctx, abas, emails } = criarAmbienteGs();
  ctx.configurar();
  let r = post(ctx, { tipo: 'recado', nome: 'Ana', mensagem: '  ' });
  assert.strictEqual(r.ok, false);
  assert(/mensagem/i.test(r.erro));
  r = post(ctx, { tipo: 'recado', nome: 'Ana', mensagem: 'Feliz 1 ano!', itens: [{ id: 'aquario', qtd: 1 }] });
  assert.deepStrictEqual(r, { ok: true });
  assert.strictEqual(abas.Pedidos.getLastRow(), 1);
  assert.strictEqual(abas.Mural.getLastRow(), 2);
  assert.strictEqual(emails.length, 0);
});

teste('doPost: validações de nome, mensagem, quantidade, JSON e tipo', () => {
  const { ctx, abas } = criarAmbienteGs();
  ctx.configurar();
  const casos = [
    { tipo: 'pedido', nome: '', itens: [{ id: 'aquario', qtd: 1 }] },
    { tipo: 'pedido', nome: 'x'.repeat(61), itens: [{ id: 'aquario', qtd: 1 }] },
    { tipo: 'pedido', nome: 'Ok', mensagem: 'm'.repeat(501), itens: [{ id: 'aquario', qtd: 1 }] },
    { tipo: 'pedido', nome: 'Ok', itens: [] },
    { tipo: 'pedido', nome: 'Ok', itens: [{ id: 'lanchinho-praia', qtd: 0 }] },
    { tipo: 'pedido', nome: 'Ok', itens: [{ id: 'lanchinho-praia', qtd: 21 }] },
    { tipo: 'pedido', nome: 'Ok', itens: [{ id: 'lanchinho-praia', qtd: 1.5 }] },
    { tipo: 'pedido', nome: 'Ok', itens: [{ id: 'lanchinho-praia', qtd: 15 }, { id: 'lanchinho-praia', qtd: 6 }] },
    { tipo: 'hack', nome: 'Ok', mensagem: 'oi' },
    '{nao é json',
    '[]'
  ];
  for (const c of casos) {
    const r = post(ctx, c);
    assert.strictEqual(r.ok, false, 'deveria recusar: ' + JSON.stringify(c).slice(0, 80));
    assert.strictEqual(typeof r.erro, 'string');
  }
  assert.strictEqual(post(ctx, { tipo: 'pedido', nome: 'x'.repeat(60), mensagem: 'm'.repeat(500), itens: [{ id: 'lanchinho-praia', qtd: 20 }] }).ok, true);
  assert.strictEqual(abas.Pedidos.getLastRow(), 2);
});

teste('doPost: AVISAR_POR_EMAIL=false não manda e-mail; falha no e-mail não quebra pedido', () => {
  const amb = criarAmbienteGs();
  amb.ctx.configurar();
  vm.runInContext('AVISAR_POR_EMAIL = false', amb.ctx);
  assert.strictEqual(post(amb.ctx, { tipo: 'pedido', nome: 'A', itens: [{ id: 'aquario', qtd: 1 }] }).ok, true);
  assert.strictEqual(amb.emails.length, 0);
  const amb2 = criarAmbienteGs();
  amb2.ctx.configurar();
  amb2.ctx.MailApp.sendEmail = () => { throw new Error('cota'); };
  assert.strictEqual(post(amb2.ctx, { tipo: 'pedido', nome: 'A', itens: [{ id: 'aquario', qtd: 1 }] }).ok, true);
});

teste('doPost: valor livre aceito, somado ao total, fora de presenteados', () => {
  const { ctx, abas } = criarAmbienteGs();
  ctx.configurar();
  const r = post(ctx, { tipo: 'pedido', nome: 'Dindo', itens: [{ id: 'aquario', qtd: 1 }, { id: 'valor-livre', qtd: 7, valor: 150.456 }] });
  assert.deepStrictEqual(r, { ok: true, total: 270.46 });
  const ped = abas.Pedidos.dados[1];
  assert.strictEqual(ped[3], '1x AquaRio; Valor livre R$ 150,46');
  assert.deepStrictEqual(JSON.parse(ped[4]), [{ id: 'aquario', qtd: 1 }, { id: 'valor-livre', qtd: 1, valor: 150.46 }]);
  assert.strictEqual(ped[5], 270.46);
  // só valor livre também vale
  assert.deepStrictEqual(post(ctx, { tipo: 'pedido', nome: 'Madrinha', itens: [{ id: 'valor-livre', qtd: 1, valor: 10 }] }), { ok: true, total: 10 });
  assert.deepStrictEqual(json(get(ctx)).presenteados, { aquario: 1 });
});

teste('doPost: valor livre fora de 10–5000, inválido ou repetido é recusado', () => {
  const { ctx, abas } = criarAmbienteGs();
  ctx.configurar();
  for (const valor of [9.99, 5000.01, 'abc', null, -50]) {
    const r = post(ctx, { tipo: 'pedido', nome: 'X', itens: [{ id: 'valor-livre', qtd: 1, valor }] });
    assert.strictEqual(r.ok, false, 'valor ' + valor);
  }
  const r = post(ctx, { tipo: 'pedido', nome: 'X', itens: [{ id: 'valor-livre', qtd: 1, valor: 50 }, { id: 'valor-livre', qtd: 1, valor: 50 }] });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(post(ctx, { tipo: 'pedido', nome: 'X', itens: [{ id: 'valor-livre', qtd: 1, valor: 5000 }] }).ok, true);
  assert.strictEqual(abas.Pedidos.getLastRow(), 2);
});

teste('doPost: honeypot "site" preenchido responde ok sem gravar', () => {
  const { ctx, abas, emails } = criarAmbienteGs();
  ctx.configurar();
  assert.deepStrictEqual(post(ctx, { tipo: 'pedido', nome: 'Bot', site: 'http://spam', itens: [{ id: 'aquario', qtd: 1 }] }), { ok: true });
  assert.deepStrictEqual(post(ctx, { tipo: 'recado', nome: 'Bot', site: 'x', mensagem: 'compre já' }), { ok: true });
  assert.strictEqual(abas.Pedidos.getLastRow(), 1);
  assert.strictEqual(abas.Mural.getLastRow(), 1);
  assert.strictEqual(emails.length, 0);
  // site vazio é ignorado
  assert.strictEqual(post(ctx, { tipo: 'recado', nome: 'Ana', site: '  ', mensagem: 'oi' }).ok, true);
  assert.strictEqual(abas.Mural.getLastRow(), 2);
});

teste('doPost: mais de 5 envios do mesmo nome em 10 min são recusados (CacheService)', () => {
  const { ctx, abas, cache } = criarAmbienteGs();
  ctx.configurar();
  for (let i = 0; i < 5; i++) {
    const tipo = i % 2 ? 'recado' : 'pedido';
    const r = post(ctx, { tipo, nome: 'Robô', mensagem: 'oi ' + i, itens: [{ id: 'lanchinho-praia', qtd: 1 }] });
    assert.strictEqual(r.ok, true, 'envio ' + (i + 1));
  }
  // mesmo nome com outra caixa/acento/espaços conta junto
  let r = post(ctx, { tipo: 'recado', nome: '  robo ', mensagem: 'sexto' });
  assert.strictEqual(r.ok, false);
  assert(/Muitos envios/.test(r.erro));
  r = post(ctx, { tipo: 'pedido', nome: 'Robô', itens: [{ id: 'lanchinho-praia', qtd: 1 }] });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(abas.Pedidos.getLastRow(), 4);
  // outro nome continua livre
  assert.strictEqual(post(ctx, { tipo: 'recado', nome: 'Ana', mensagem: 'oi' }).ok, true);
  // erros de validação não contam
  const chave = Object.keys(cache).find((k) => k.indexOf('ana') >= 0);
  assert.strictEqual(JSON.parse(cache[chave].valor).length, 1);
  assert.strictEqual(cache[chave].ttl, 600);
  // simula passagem de 10 minutos: envios antigos saem da janela
  const k = Object.keys(cache).find((x) => x.indexOf('robo') >= 0);
  cache[k].valor = JSON.stringify(JSON.parse(cache[k].valor).map((ts) => ts - 601 * 1000));
  assert.strictEqual(post(ctx, { tipo: 'recado', nome: 'Robô', mensagem: 'voltei' }).ok, true);
});

teste('Code.gs não contém e-mail fixo', () => {
  assert(!/[\w.+-]+@[\w-]+\.[\w.]+/.test(CODE_GS));
});

/* ---------------- api.js (modo demo) ---------------- */

function criarAmbienteApi({ apiUrl = '', storageQuebrado = false, fetchImpl } = {}) {
  const dados = {};
  const localStorage = storageQuebrado
    ? { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('SecurityError'); }, removeItem() { throw new Error('SecurityError'); } }
    : {
      getItem: (k) => (k in dados ? dados[k] : null),
      setItem: (k, v) => { dados[k] = String(v); },
      removeItem: (k) => { delete dados[k]; }
    };
  const ctx = { console: { warn() {}, log() {} }, setTimeout, clearTimeout, Promise, JSON, Object };
  ctx.window = ctx;
  ctx.localStorage = localStorage;
  if (fetchImpl) ctx.fetch = fetchImpl;
  vm.createContext(ctx);
  vm.runInContext(PRESENTES_JS, ctx);
  ctx.window.CONFIG = { apiUrl };
  vm.runInContext(API_JS, ctx, { filename: 'api.js' });
  return { API: ctx.window.API, dados, ctx };
}

teste('api.js demo: carregar traz presentes locais, 2 recados de exemplo, demo:true', async () => {
  const { API } = criarAmbienteApi();
  const r = await API.carregar();
  assert.strictEqual(r.demo, true);
  assert.strictEqual(r.presentes.length, 17);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r.presenteados)), {});
  assert.strictEqual(r.mural.length, 2);
  assert(r.mural.every((m) => m.exemplo === true));
});

teste('api.js demo: pedido salva no localStorage, soma presenteados e respeita limite', async () => {
  const { API, dados } = criarAmbienteApi();
  let r = await API.registrarPedido({ nome: 'Ana', mensagem: 'Oi Eva', itens: [{ id: 'bondinho', qtd: 1 }, { id: 'lanchinho-praia', qtd: 2 }] });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r)), { ok: true, total: 245 });
  assert(dados['lista-eva-demo']);
  const c = await API.carregar();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.presenteados)), { bondinho: 1, 'lanchinho-praia': 2 });
  assert.strictEqual(c.mural.length, 3);
  assert.strictEqual(c.mural[0].mensagem, 'Oi Eva');
  assert(!c.mural[0].exemplo);
  r = await API.registrarPedido({ nome: 'Bia', itens: [{ id: 'bondinho', qtd: 1 }] });
  assert.strictEqual(r.ok, false);
  assert.deepStrictEqual(Array.from(r.esgotados), ['bondinho']);
  r = await API.registrarPedido({ nome: 'Bia', itens: [{ id: 'nao-existe', qtd: 1 }] });
  assert.strictEqual(r.ok, false);
  r = await API.registrarPedido({ nome: '', itens: [{ id: 'aquario', qtd: 1 }] });
  assert.strictEqual(r.ok, false);
});

teste('api.js demo: valor livre e honeypot', async () => {
  const { API, dados } = criarAmbienteApi();
  let r = await API.registrarPedido({ nome: 'Dindo', itens: [{ id: 'aquario', qtd: 1 }, { id: 'valor-livre', qtd: 3, valor: 99.999 }] });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r)), { ok: true, total: 220 });
  r = await API.registrarPedido({ nome: 'Dindo', itens: [{ id: 'valor-livre', qtd: 1, valor: 5 }] });
  assert.strictEqual(r.ok, false);
  const c = await API.carregar();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.presenteados)), { aquario: 1 });
  const antes = dados['lista-eva-demo'];
  assert.strictEqual((await API.registrarPedido({ nome: 'Bot', site: 'x', itens: [{ id: 'bioparque', qtd: 1 }] })).ok, true);
  assert.strictEqual((await API.enviarRecado({ nome: 'Bot', site: 'x', mensagem: 'spam' })).ok, true);
  assert.strictEqual(dados['lista-eva-demo'], antes);
});

teste('api.js demo: recado exige mensagem e aparece no mural', async () => {
  const { API } = criarAmbienteApi();
  assert.strictEqual((await API.enviarRecado({ nome: 'Ana', mensagem: '' })).ok, false);
  assert.strictEqual((await API.enviarRecado({ nome: 'Ana', mensagem: 'Feliz aniversário!' })).ok, true);
  const c = await API.carregar();
  assert.strictEqual(c.mural[0].mensagem, 'Feliz aniversário!');
});

teste('api.js demo: localStorage quebrado não derruba (usa memória)', async () => {
  const { API } = criarAmbienteApi({ storageQuebrado: true });
  assert.strictEqual((await API.registrarPedido({ nome: 'Ana', itens: [{ id: 'aquario', qtd: 1 }] })).ok, true);
  const c = await API.carregar();
  assert.strictEqual(c.demo, true);
  assert.strictEqual(c.presenteados.aquario, 1);
});

teste('api.js demo: localStorage com lixo é ignorado', async () => {
  const { API, dados } = criarAmbienteApi();
  dados['lista-eva-demo'] = '{lixo';
  const c = await API.carregar();
  assert.strictEqual(c.presentes.length, 17);
  assert.strictEqual(c.mural.length, 2);
});

teste('api.js com apiUrl: falha de rede cai para lista local com erro:true', async () => {
  const { API } = criarAmbienteApi({ apiUrl: 'https://script.google.com/x/exec', fetchImpl: () => Promise.reject(new Error('offline')) });
  const c = await API.carregar();
  assert.strictEqual(c.erro, true);
  assert.strictEqual(c.demo, false);
  assert.strictEqual(c.presentes.length, 17);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.mural)), []);
  const p = await API.registrarPedido({ nome: 'Ana', itens: [{ id: 'aquario', qtd: 1 }] });
  assert.strictEqual(p.ok, false);
  assert.strictEqual(typeof p.erro, 'string');
});

teste('api.js com apiUrl: POST text/plain, redirect follow, conversa com Code.gs', async () => {
  const gs = criarAmbienteGs();
  gs.ctx.configurar();
  const chamadas = [];
  const fetchImpl = (url, opts) => {
    chamadas.push({ url, opts });
    const out = opts.method === 'POST'
      ? gs.ctx.doPost({ postData: { contents: opts.body } })
      : gs.ctx.doGet({ parameter: {} });
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(JSON.parse(out.getContent())) });
  };
  const { API } = criarAmbienteApi({ apiUrl: 'https://script.google.com/x/exec', fetchImpl });
  const p = await API.registrarPedido({ nome: 'Ana', mensagem: 'Beijo', itens: [{ id: 'aquario', qtd: 1 }, { id: 'valor-livre', qtd: 1, valor: 30 }] });
  assert.strictEqual(p.ok, true);
  assert.strictEqual(p.total, 150);
  const post1 = chamadas[0];
  assert.strictEqual(post1.opts.method, 'POST');
  assert.strictEqual(post1.opts.headers['Content-Type'], 'text/plain;charset=utf-8');
  assert.strictEqual(post1.opts.redirect, 'follow');
  assert.strictEqual(JSON.parse(post1.opts.body).tipo, 'pedido');
  assert.deepStrictEqual(JSON.parse(post1.opts.body).itens[1], { id: 'valor-livre', qtd: 1, valor: 30 });
  assert.strictEqual(JSON.parse(post1.opts.body).site, undefined);
  const hp = await API.registrarPedido({ nome: 'Bot', site: 'spam', itens: [{ id: 'bioparque', qtd: 1 }] });
  assert.strictEqual(hp.ok, true);
  assert.strictEqual(JSON.parse(chamadas[1].opts.body).site, 'spam');
  chamadas.splice(1, 1);
  const r = await API.enviarRecado({ nome: 'Bia', mensagem: 'Oi' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(JSON.parse(chamadas[1].opts.body).tipo, 'recado');
  const esg = await API.registrarPedido({ nome: 'Caio', itens: [{ id: 'aquario', qtd: 1 }] });
  assert.strictEqual(esg.ok, false);
  assert.deepStrictEqual(Array.from(esg.esgotados), ['aquario']);
  const c = await API.carregar();
  assert.strictEqual(c.demo, false);
  assert.strictEqual(c.erro, undefined);
  assert.strictEqual(c.presenteados.aquario, 1);
  assert.deepStrictEqual(c.mural.map((m) => m.nome).sort(), ['Ana', 'Bia']);
});

/* ------------------------------------------------------------------ */

(async () => {
  let falhas = 0;
  for (const t of testes) {
    try {
      await t.fn();
      console.log('  ok   ' + t.nome);
    } catch (e) {
      falhas++;
      console.log('  FALHOU ' + t.nome + '\n        ' + (e && e.stack || e).toString().split('\n').slice(0, 4).join('\n        '));
    }
  }
  console.log('\n' + (testes.length - falhas) + '/' + testes.length + ' testes passaram.');
  process.exit(falhas ? 1 : 0);
})();
