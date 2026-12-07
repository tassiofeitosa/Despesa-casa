/**
 * Lista de presentes da Eva — back-end em Google Apps Script.
 *
 * Como usar: veja COMO_PUBLICAR.md (mesma pasta).
 *  1. Cole este arquivo em Extensões > Apps Script da planilha.
 *  2. Rode a função configurar() uma vez (cria as abas e a lista inicial).
 *  3. Implante como App da Web (Executar como: Eu / Acesso: Qualquer pessoa).
 *
 * Abas:
 *  - Presentes: id, nome, descricao, valor, emoji, cor, imagem, limite, categoria, ativo
 *  - Pedidos:   data, nome, mensagem, itens, itens_json, total, status
 *  - Mural:     data, nome, mensagem, visivel
 */

// Mande um e-mail para o dono da planilha a cada novo pedido? (true / false)
var AVISAR_POR_EMAIL = true;

var ABA_PRESENTES = 'Presentes';
var ABA_PEDIDOS = 'Pedidos';
var ABA_MURAL = 'Mural';

var CAB_PRESENTES = ['id', 'nome', 'descricao', 'valor', 'emoji', 'cor', 'imagem', 'limite', 'categoria', 'ativo'];
var CAB_PEDIDOS = ['data', 'nome', 'mensagem', 'itens', 'itens_json', 'total', 'status'];
var CAB_MURAL = ['data', 'nome', 'mensagem', 'visivel'];

var STATUS_PADRAO = 'a conferir';
var STATUS_OPCOES = ['a conferir', 'recebido', 'não recebido'];

var MAX_NOME = 60;
var MAX_MENSAGEM = 500;
var MAX_QTD = 20;
var MAX_ITENS = 50;
var MAX_MURAL = 200;

// Item especial: o convidado escolhe quanto quer dar (não fica na aba Presentes).
var ID_VALOR_LIVRE = 'valor-livre';
var VALOR_LIVRE_MIN = 10;
var VALOR_LIVRE_MAX = 5000;

// Anti-robô: no máximo X envios do mesmo nome a cada N segundos.
var MAX_ENVIOS_POR_NOME = 5;
var JANELA_ENVIOS_SEG = 600;

// Lista inicial (cópia de js/presentes.js). Só é usada por configurar()
// quando a aba "Presentes" ainda está vazia. Depois disso, edite pela planilha.
var PRESENTES_INICIAIS = [
  {"id":"decoracao-quarto","nome":"Decoração do quarto do hotel","descricao":"Deixar o quarto todo lindo decorado no dia do aniversário dela: balões e tudo bem lindo!","valor":320,"emoji":"🎈","cor":"#FFD6E0","imagem":"img/presentes/decoracao-quarto.jpg","limite":1,"categoria":"aniversario"},
  {"id":"bolo-dia-22","nome":"Bolo e comemoração dia 22!","descricao":"Vai ter bolo sim! E balão e tudo bem lindo para cantar parabéns com a mamãe e o papai!","valor":200,"emoji":"🎂","cor":"#FFE5B4","imagem":"img/presentes/bolo-dia-22.jpg","limite":1,"categoria":"aniversario"},
  {"id":"cafe-copacabana-palace","nome":"Drinks no Copacabana Palace","descricao":"Com grande estilo: um brinde ao fim de tarde no hotel mais icônico do Brasil, a poucos passos do nosso.","valor":260,"emoji":"🍹","cor":"#F3E3C3","imagem":"img/presentes/cafe-copacabana-palace.jpg","limite":1,"categoria":"aniversario"},
  {"id":"bondinho","nome":"Passeio no Bondinho","descricao":"Passear no Bondinho do Pão de Açúcar depois de curtir o mar tranquilo da Praia Vermelha, logo ao pé dele.","valor":205,"emoji":"🚡","cor":"#D7F0E5","imagem":"img/presentes/bondinho.jpg","limite":1,"categoria":"passeios"},
  {"id":"cristo-redentor","nome":"Visita ao Cristo Redentor","descricao":"Papai e mamãe levando a Evinha para visitar o ícone do Rio, claro!","valor":135,"emoji":"⛰️","cor":"#E2E8F7","imagem":"img/presentes/cristo-redentor.jpg","limite":1,"categoria":"passeios"},
  {"id":"aquario","nome":"AquaRio","descricao":"Muuuito animados para levar a Evinha no aquário do Rio! Acreditamos que ela vai AMAR.","valor":120,"emoji":"🐠","cor":"#C9F1F4","imagem":"img/presentes/aquario.jpg","limite":1,"categoria":"passeios"},
  {"id":"roda-gigante","nome":"Roda-gigante","descricao":"Passear e ver o Rio lá de cima com a mamãe e o papai.","valor":70,"emoji":"🎡","cor":"#FBE0F0","imagem":"img/presentes/roda-gigante.jpg","limite":1,"categoria":"passeios"},
  {"id":"museu-do-amanha","nome":"Museu do Amanhã","descricao":"Uma tarde inteira nesse lugar TÃO legal! A Eva vai amar.","valor":40,"emoji":"🏛️","cor":"#E6E1F7","imagem":"img/presentes/museu-do-amanha.jpg","limite":1,"categoria":"passeios"},
  {"id":"dia-relax-praia","nome":"Dia relax na praia 🏖️","descricao":"Snacks, bebidinhas, boia, piscina de plástico e tudo que se tem direito na beira da praia.","valor":150,"emoji":"🏖️","cor":"#FFF0C2","imagem":"img/presentes/dia-relax-praia.jpg","limite":1,"categoria":"praia"},
  {"id":"lanchinho-praia","nome":"Lanchinho na beira da praia","descricao":"Praia dá fome, né? E é sempre bom ir comendo tudo que passam vendendo.","valor":20,"emoji":"🌽","cor":"#FFF4D6","imagem":"img/presentes/lanchinho-praia.jpg","limite":null,"categoria":"praia"},
  {"id":"agua-de-coco","nome":"Água de coco e picolé","descricao":"Refresco obrigatório no calorão carioca, pra Eva e pros pais.","valor":25,"emoji":"🥥","cor":"#E3F5D8","imagem":"img/presentes/agua-de-coco.jpg","limite":null,"categoria":"praia"},
  {"id":"primeiro-banho-de-mar","nome":"Kit primeiro banho de mar","descricao":"Maiô, chapéu e protetor solar infantil para o primeiro mergulho no mar de Copacabana.","valor":120,"emoji":"👙","cor":"#FFDCCF","imagem":"img/presentes/primeiro-banho-de-mar.jpg","limite":1,"categoria":"praia"},
  {"id":"jardim-botanico","nome":"Passeio no Jardim Botânico","descricao":"Uma manhã fresquinha entre palmeiras imperiais, lagos e passarinhos.","valor":90,"emoji":"🌴","cor":"#D6EFD8","imagem":"img/presentes/jardim-botanico.jpg","limite":1,"categoria":"passeios"},
  {"id":"bioparque","nome":"BioParque do Rio","descricao":"Ver girafas, macacos e muitos bichinhos de pertinho!","valor":140,"emoji":"🦒","cor":"#FBEBC8","imagem":"img/presentes/bioparque.jpg","limite":1,"categoria":"passeios"},
  {"id":"ceia-natal","nome":"Ceia de Natal no Rio","descricao":"O 2º Natal da Evinha com um jantar especial em família.","valor":300,"emoji":"🎄","cor":"#DDF0DF","imagem":"img/presentes/ceia-natal.jpg","limite":1,"categoria":"natal"},
  {"id":"presente-noel","nome":"Presentinho do Papai Noel","descricao":"Um brinquedo para a Eva abrir na manhã de Natal, de frente pro mar.","valor":80,"emoji":"🎁","cor":"#F9D9D9","imagem":"img/presentes/presente-noel.jpg","limite":null,"categoria":"natal"}
];

/* ------------------------------------------------------------------ */
/* Configuração                                                        */
/* ------------------------------------------------------------------ */

/** Cria/arruma as abas. Pode ser rodada mais de uma vez sem duplicar nada. */
function configurar() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  var shPres = prepararAba_(ss, ABA_PRESENTES, CAB_PRESENTES);
  var shPed = prepararAba_(ss, ABA_PEDIDOS, CAB_PEDIDOS);
  var shMur = prepararAba_(ss, ABA_MURAL, CAB_MURAL);

  // Lista inicial: só se a aba ainda não tem nenhum presente.
  if (shPres.getLastRow() < 2) {
    var linhas = PRESENTES_INICIAIS.map(function (p) {
      return [p.id, p.nome, p.descricao, p.valor, p.emoji, p.cor, p.imagem || '',
        p.limite === null || p.limite === undefined ? '' : p.limite, p.categoria, true];
    });
    if (linhas.length) {
      shPres.getRange(2, 1, linhas.length, CAB_PRESENTES.length).setValues(linhas);
    }
  }

  var linhasValidacao = function (sh) { return Math.max(sh.getMaxRows() - 1, 1); };

  // Validações de dados
  var regraStatus = SpreadsheetApp.newDataValidation()
    .requireValueInList(STATUS_OPCOES, true)
    .setAllowInvalid(false)
    .build();
  shPed.getRange(2, CAB_PEDIDOS.indexOf('status') + 1, linhasValidacao(shPed), 1).setDataValidation(regraStatus);

  var regraCheck = SpreadsheetApp.newDataValidation().requireCheckbox().build();
  shMur.getRange(2, CAB_MURAL.indexOf('visivel') + 1, linhasValidacao(shMur), 1).setDataValidation(regraCheck);
  shPres.getRange(2, CAB_PRESENTES.indexOf('ativo') + 1, linhasValidacao(shPres), 1).setDataValidation(regraCheck);

  // Colunas de texto livre como "texto simples" (evita virar data/número/fórmula).
  shPed.getRange(2, 2, linhasValidacao(shPed), 4).setNumberFormat('@'); // nome, mensagem, itens, itens_json
  shMur.getRange(2, 2, linhasValidacao(shMur), 2).setNumberFormat('@'); // nome, mensagem
  shPed.getRange(2, 1, linhasValidacao(shPed), 1).setNumberFormat('dd/mm/yyyy hh:mm');
  shMur.getRange(2, 1, linhasValidacao(shMur), 1).setNumberFormat('dd/mm/yyyy hh:mm');
  shPed.getRange(2, CAB_PEDIDOS.indexOf('total') + 1, linhasValidacao(shPed), 1).setNumberFormat('"R$" #,##0.00');
  shPres.getRange(2, CAB_PRESENTES.indexOf('valor') + 1, linhasValidacao(shPres), 1).setNumberFormat('"R$" #,##0.00');

  return 'Pronto! Abas configuradas.';
}

function prepararAba_(ss, nome, cabecalho) {
  var sh = ss.getSheetByName(nome) || ss.insertSheet(nome);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, cabecalho.length).setValues([cabecalho]);
  }
  sh.getRange(1, 1, 1, cabecalho.length)
    .setFontWeight('bold')
    .setBackground('#FCE4EC');
  sh.setFrozenRows(1);
  return sh;
}

/* ------------------------------------------------------------------ */
/* Leitura                                                             */
/* ------------------------------------------------------------------ */

function aba_(nome) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nome);
  if (!sh) throw new Error('Aba "' + nome + '" não encontrada. Rode a função configurar() no Apps Script.');
  return sh;
}

/** Lê uma aba como lista de objetos usando os nomes do cabeçalho. */
function lerObjetos_(sh) {
  var valores = sh.getDataRange().getValues();
  if (valores.length < 2) return [];
  var cab = valores[0].map(function (c) { return String(c).trim().toLowerCase(); });
  var out = [];
  for (var i = 1; i < valores.length; i++) {
    var linha = valores[i];
    var vazio = linha.every(function (v) { return v === '' || v === null; });
    if (vazio) continue;
    var o = {};
    for (var j = 0; j < cab.length; j++) if (cab[j]) o[cab[j]] = linha[j];
    out.push(o);
  }
  return out;
}

function texto_(v) {
  if (v === null || v === undefined) return '';
  var s = String(v);
  // Se algum valor ficou gravado com o apóstrofo de proteção, tira na leitura.
  if (/^'[=+\-@]/.test(s)) s = s.slice(1);
  return s.trim();
}

function numero_(v) {
  if (typeof v === 'number') return isFinite(v) ? v : NaN;
  var s = String(v === null || v === undefined ? '' : v).trim();
  if (s === '') return NaN;
  s = s.replace(/[R$\s]/g, '');
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  var n = Number(s);
  return isFinite(n) ? n : NaN;
}

function falso_(v) {
  if (v === false) return true;
  var s = String(v === null || v === undefined ? '' : v).trim().toLowerCase();
  return s === 'false' || s === 'falso' || s === 'não' || s === 'nao' || s === 'n' || s === '0';
}

function semAcento_(s) {
  return String(s || '').toLowerCase().trim()
    .replace(/[áàâã]/g, 'a').replace(/[éê]/g, 'e').replace(/[í]/g, 'i')
    .replace(/[óôõ]/g, 'o').replace(/[ú]/g, 'u').replace(/[ç]/g, 'c');
}

function dataIso_(v) {
  if (v instanceof Date && !isNaN(v.getTime())) return v.toISOString();
  if (v) {
    var d = new Date(v);
    if (!isNaN(d.getTime())) return d.toISOString();
  }
  return '';
}

/** Presentes ativos, com tipos corretos. */
function lerPresentes_() {
  return lerObjetos_(aba_(ABA_PRESENTES))
    .filter(function (p) { return texto_(p.id) !== '' && !falso_(p.ativo); })
    .map(function (p) {
      var valor = numero_(p.valor);
      var limite = numero_(p.limite);
      return {
        id: texto_(p.id),
        nome: texto_(p.nome),
        descricao: texto_(p.descricao),
        valor: isNaN(valor) ? 0 : valor,
        emoji: texto_(p.emoji),
        cor: texto_(p.cor),
        imagem: texto_(p.imagem),
        limite: isNaN(limite) ? null : Math.floor(limite),
        categoria: texto_(p.categoria)
      };
    });
}

/** { id: quantidade } somando pedidos que não estão como "não recebido". */
function lerPresenteados_() {
  var soma = {};
  lerObjetos_(aba_(ABA_PEDIDOS)).forEach(function (ped) {
    if (semAcento_(ped.status) === 'nao recebido') return;
    var itens;
    try { itens = JSON.parse(texto_(ped.itens_json) || '[]'); } catch (err) { return; }
    if (!Array.isArray(itens)) return;
    itens.forEach(function (it) {
      if (!it || typeof it.id !== 'string' || it.id === ID_VALOR_LIVRE) return;
      var q = Math.floor(Number(it.qtd));
      if (!(q > 0)) return;
      soma[it.id] = (soma[it.id] || 0) + q;
    });
  });
  return soma;
}

/** Recados visíveis, mais recentes primeiro (até MAX_MURAL). */
function lerMural_() {
  return lerObjetos_(aba_(ABA_MURAL))
    .filter(function (m) { return !falso_(m.visivel) && texto_(m.mensagem) !== ''; })
    .map(function (m) { return { nome: texto_(m.nome), mensagem: texto_(m.mensagem), data: dataIso_(m.data) }; })
    .sort(function (a, b) { return a.data < b.data ? 1 : a.data > b.data ? -1 : 0; })
    .slice(0, MAX_MURAL);
}

/* ------------------------------------------------------------------ */
/* Web App                                                             */
/* ------------------------------------------------------------------ */

function doGet(e) {
  var params = (e && e.parameter) || {};
  var resposta;
  try {
    resposta = {
      ok: true,
      presentes: lerPresentes_(),
      presenteados: lerPresenteados_(),
      mural: lerMural_()
    };
  } catch (err) {
    resposta = { ok: false, erro: String(err && err.message || err) };
  }
  return responder_(resposta, params.callback);
}

function doPost(e) {
  var dados;
  try {
    var corpo = e && e.postData && e.postData.contents;
    if (!corpo && e && e.parameter && e.parameter.payload) corpo = e.parameter.payload;
    dados = JSON.parse(corpo || '');
  } catch (err) {
    return responder_({ ok: false, erro: 'Pedido inválido (JSON mal formado).' });
  }
  var resultado;
  try {
    resultado = processar_(dados);
  } catch (err) {
    resultado = { ok: false, erro: 'Erro no servidor: ' + String(err && err.message || err) };
  }
  return responder_(resultado);
}

function responder_(obj, callback) {
  var json = JSON.stringify(obj);
  if (callback && /^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)*$/.test(callback) && callback.length <= 64) {
    return ContentService.createTextOutput(callback + '(' + json + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

/* ------------------------------------------------------------------ */
/* Validação e gravação                                                */
/* ------------------------------------------------------------------ */

function limparTexto_(v, multilinha) {
  if (v === null || v === undefined) return '';
  var s = String(v).normalize ? String(v).normalize('NFC') : String(v);
  if (multilinha) {
    s = s.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').replace(/\n{3,}/g, '\n\n');
  } else {
    s = s.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ');
  }
  return s.trim();
}

/** Impede que o texto vire fórmula na planilha. */
function seguro_(s) {
  s = String(s);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function reais_(v) {
  return 'R$ ' + v.toFixed(2).replace('.', ',');
}

/**
 * Limite de envios por nome (anti-robô leve), guardado no CacheService.
 * Devolve true se ainda pode enviar; registra o envio quando registrar=true.
 */
function dentroDoLimite_(nome, registrar) {
  var cache = CacheService.getScriptCache();
  var chave = 'envios:' + semAcento_(nome).replace(/\s+/g, ' ');
  var agora = Date.now();
  var lista = [];
  try { lista = JSON.parse(cache.get(chave) || '[]'); } catch (err) { lista = []; }
  if (!Array.isArray(lista)) lista = [];
  lista = lista.filter(function (t) { return typeof t === 'number' && agora - t < JANELA_ENVIOS_SEG * 1000; });
  if (lista.length >= MAX_ENVIOS_POR_NOME) return false;
  if (registrar) {
    lista.push(agora);
    cache.put(chave, JSON.stringify(lista), JANELA_ENVIOS_SEG);
  }
  return true;
}

var ERRO_MUITOS_ENVIOS = 'Muitos envios seguidos com esse nome. Espere uns minutinhos e tente de novo.';

function processar_(dados) {
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
    return { ok: false, erro: 'Pedido inválido.' };
  }
  // Honeypot: campo escondido que só robô preenche. Finge sucesso e não grava.
  if (dados.site !== undefined && dados.site !== null && String(dados.site).trim() !== '') {
    return { ok: true };
  }
  var tipo = dados.tipo === 'recado' ? 'recado' : (dados.tipo === 'pedido' || dados.tipo === undefined ? 'pedido' : null);
  if (!tipo) return { ok: false, erro: 'Tipo inválido.' };

  var nome = limparTexto_(dados.nome, false);
  var mensagem = limparTexto_(dados.mensagem, true);
  if (!nome) return { ok: false, erro: 'Escreva seu nome.' };
  if (nome.length > MAX_NOME) return { ok: false, erro: 'O nome pode ter no máximo ' + MAX_NOME + ' caracteres.' };
  if (mensagem.length > MAX_MENSAGEM) return { ok: false, erro: 'A mensagem pode ter no máximo ' + MAX_MENSAGEM + ' caracteres.' };

  if (tipo === 'recado') {
    if (!mensagem) return { ok: false, erro: 'Escreva uma mensagem para o mural.' };
    return comTrava_(function () {
      if (!dentroDoLimite_(nome, false)) return { ok: false, erro: ERRO_MUITOS_ENVIOS };
      gravarMural_(new Date(), nome, mensagem);
      dentroDoLimite_(nome, true);
      return { ok: true };
    });
  }

  // tipo === 'pedido'
  if (!Array.isArray(dados.itens) || dados.itens.length === 0) {
    return { ok: false, erro: 'Escolha pelo menos um presente.' };
  }
  if (dados.itens.length > MAX_ITENS) return { ok: false, erro: 'Itens demais no pedido.' };

  // Junta ids repetidos e valida quantidades. "valor-livre" é tratado à parte.
  var qtdPorId = {};
  var ordem = [];
  var valorLivre = null;
  for (var i = 0; i < dados.itens.length; i++) {
    var it = dados.itens[i];
    var id = it && typeof it.id === 'string' ? it.id.trim() : '';
    if (!id) return { ok: false, erro: 'Item sem id.' };
    if (id === ID_VALOR_LIVRE) {
      if (valorLivre !== null) return { ok: false, erro: 'Só pode haver um valor livre por pedido.' };
      var v = Math.round(Number(it.valor) * 100) / 100;
      if (!(v >= VALOR_LIVRE_MIN && v <= VALOR_LIVRE_MAX)) {
        return { ok: false, erro: 'O valor livre deve ser entre ' + reais_(VALOR_LIVRE_MIN) + ' e ' + reais_(VALOR_LIVRE_MAX) + '.' };
      }
      valorLivre = v;
      continue;
    }
    var qtd = Number(it.qtd);
    if (!(qtd >= 1 && qtd <= MAX_QTD && Math.floor(qtd) === qtd)) {
      return { ok: false, erro: 'Quantidade inválida (de 1 a ' + MAX_QTD + ').' };
    }
    if (!qtdPorId[id]) { qtdPorId[id] = 0; ordem.push(id); }
    qtdPorId[id] += qtd;
    if (qtdPorId[id] > MAX_QTD) return { ok: false, erro: 'Quantidade inválida (de 1 a ' + MAX_QTD + ').' };
  }

  var resultado = comTrava_(function () {
    if (!dentroDoLimite_(nome, false)) return { ok: false, erro: ERRO_MUITOS_ENVIOS };

    var presentes = {};
    lerPresentes_().forEach(function (p) { presentes[p.id] = p; });

    var invalidos = ordem.filter(function (id) { return !presentes[id]; });
    if (invalidos.length) {
      return { ok: false, erro: 'Presente não encontrado ou indisponível.', invalidos: invalidos };
    }

    var ja = lerPresenteados_();
    var esgotados = ordem.filter(function (id) {
      var lim = presentes[id].limite;
      return lim !== null && (ja[id] || 0) + qtdPorId[id] > lim;
    });
    if (esgotados.length) {
      var nomes = esgotados.map(function (id) { return presentes[id].nome; }).join(', ');
      return { ok: false, erro: 'Esgotado: ' + nomes + '. Alguém já deu esse presente.', esgotados: esgotados };
    }

    var itens = ordem.map(function (id) { return { id: id, qtd: qtdPorId[id] }; });
    var total = 0;
    itens.forEach(function (it) { total += presentes[it.id].valor * it.qtd; });
    var partes = itens.map(function (it) { return it.qtd + 'x ' + presentes[it.id].nome; });
    if (valorLivre !== null) {
      itens.push({ id: ID_VALOR_LIVRE, qtd: 1, valor: valorLivre });
      total += valorLivre;
      partes.push('Valor livre ' + reais_(valorLivre));
    }
    total = Math.round(total * 100) / 100;
    var legivel = partes.join('; ');
    var agora = new Date();

    aba_(ABA_PEDIDOS).appendRow([
      agora, seguro_(nome), seguro_(mensagem), seguro_(legivel), JSON.stringify(itens), total, STATUS_PADRAO
    ]);
    if (mensagem) gravarMural_(agora, nome, mensagem);
    dentroDoLimite_(nome, true);

    return { ok: true, total: total, _legivel: legivel };
  });

  if (resultado.ok) {
    var legivelEmail = resultado._legivel;
    delete resultado._legivel;
    if (AVISAR_POR_EMAIL) avisarPorEmail_(nome, mensagem, legivelEmail, resultado.total);
  }
  return resultado;
}

function gravarMural_(data, nome, mensagem) {
  aba_(ABA_MURAL).appendRow([data, seguro_(nome), seguro_(mensagem), true]);
}

function comTrava_(fn) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return { ok: false, erro: 'Muita gente ao mesmo tempo! Tente de novo em alguns segundos.' };
  }
  try {
    var r = fn();
    SpreadsheetApp.flush();
    return r;
  } finally {
    lock.releaseLock();
  }
}

function avisarPorEmail_(nome, mensagem, itens, total) {
  try {
    var email = Session.getEffectiveUser().getEmail();
    if (!email) return;
    var corpo = 'Novo presente para a Eva!\n\n' +
      'De: ' + nome + '\n' +
      'Presentes: ' + itens + '\n' +
      'Total: R$ ' + total.toFixed(2).replace('.', ',') + '\n' +
      (mensagem ? '\nMensagem:\n' + mensagem + '\n' : '') +
      '\nConfira o Pix no banco e mude o status na aba "Pedidos" para "recebido" ou "não recebido".\n' +
      SpreadsheetApp.getActiveSpreadsheet().getUrl();
    MailApp.sendEmail({ to: email, subject: 'Lista da Eva: novo presente de ' + nome, body: corpo });
  } catch (err) {
    // O e-mail é só um aviso; nunca deve impedir o pedido.
  }
}
