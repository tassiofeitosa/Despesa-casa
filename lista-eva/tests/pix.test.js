// Testes do módulo Pix. Rodar: node lista-eva/tests/pix.test.js (sem dependências)
"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const Pix = require("../js/pix.js");

// Carrega a config real (window.CONFIG) num sandbox.
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../js/config.js"), "utf8"), sandbox);
const CFG = sandbox.window.CONFIG.pix;

let falhas = 0;
function teste(nome, fn) {
  try {
    fn();
    console.log("ok   - " + nome);
  } catch (e) {
    falhas++;
    console.log("FALHA - " + nome + "\n       " + (e && e.message));
  }
}

// CRC16-CCITT-FALSE independente (tabela), para não depender da implementação testada.
const TABELA = (() => {
  const t = [];
  for (let i = 0; i < 256; i++) {
    let c = i << 8;
    for (let j = 0; j < 8; j++) c = c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1;
    t.push(c & 0xffff);
  }
  return t;
})();
function crcRef(str) {
  let crc = 0xffff;
  for (const b of Buffer.from(str, "utf8")) crc = ((crc << 8) ^ TABELA[((crc >> 8) ^ b) & 0xff]) & 0xffff;
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

// Parser TLV (ID 2 dígitos + tamanho 2 dígitos + valor).
function parseTLV(s) {
  const campos = [];
  let i = 0;
  while (i < s.length) {
    assert.ok(i + 4 <= s.length, "TLV truncado em " + i);
    const id = s.slice(i, i + 2);
    const len = Number(s.slice(i + 2, i + 4));
    assert.ok(/^\d{2}$/.test(s.slice(i + 2, i + 4)), "tamanho inválido em " + i);
    const valor = s.slice(i + 4, i + 4 + len);
    assert.strictEqual(valor.length, len, "valor do campo " + id + " truncado");
    campos.push({ id, len, valor });
    i += 4 + len;
  }
  return campos;
}
const mapa = (campos) => Object.fromEntries(campos.map((c) => [c.id, c.valor]));

function validarEstrutura(payload) {
  assert.ok(/^[\x20-\x7E]+$/.test(payload), "payload deve ser ASCII imprimível");
  assert.strictEqual(Buffer.byteLength(payload, "utf8"), payload.length, "bytes == caracteres");
  const campos = parseTLV(payload);
  const ids = campos.map((c) => c.id);
  // ordem crescente dos IDs e 63 por último
  assert.deepStrictEqual(ids, ids.slice().sort(), "IDs fora de ordem: " + ids.join(","));
  assert.strictEqual(ids[ids.length - 1], "63");
  const crc = campos[campos.length - 1];
  assert.strictEqual(crc.len, 4);
  assert.ok(/^[0-9A-F]{4}$/.test(crc.valor));
  assert.strictEqual(crc.valor, crcRef(payload.slice(0, -4)), "CRC não confere");
  return campos;
}

// 1. vetor conhecido do CRC
teste("crc16('123456789') === '29B1'", () => {
  assert.strictEqual(Pix.crc16("123456789"), "29B1");
  assert.strictEqual(crcRef("123456789"), "29B1");
  assert.strictEqual(Pix.crc16(""), "FFFF");
});

// 2. payload de referência do Manual BR Code (BACEN), exemplo estático
const REF_BACEN =
  "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-426655440000" +
  "5204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D";

teste("exemplo oficial do BACEN: CRC e estrutura", () => {
  assert.strictEqual(Pix.crc16(REF_BACEN.slice(0, -4)), "1D3D");
  validarEstrutura(REF_BACEN);
});

teste("gerarPayload reproduz o exemplo do BACEN (exceto caixa do nome)", () => {
  const p = Pix.gerarPayload({
    chave: "123e4567-e12b-12d1-a456-426655440000",
    nome: "Fulano de Tal",
    cidade: "Brasília"
  });
  // O gerador sempre usa maiúsculas no nome; com o nome em maiúsculas, a parte
  // anterior ao CRC é idêntica à referência.
  const esperado = REF_BACEN.slice(0, -4).replace("Fulano de Tal", "FULANO DE TAL");
  assert.strictEqual(p.slice(0, -4), esperado);
  assert.strictEqual(p.slice(-4), crcRef(esperado));
  validarEstrutura(p);
});

// 3. payload com a config real
function conferirConfigReal(valor, valorEsperado) {
  const p = Pix.gerarPayload({ ...CFG, valor });
  const campos = validarEstrutura(p);
  const m = mapa(campos);
  assert.strictEqual(m["00"], "01");
  const mai = mapa(parseTLV(m["26"]));
  assert.strictEqual(mai["00"], "br.gov.bcb.pix");
  assert.strictEqual(mai["01"], CFG.chave);
  assert.strictEqual(mai["02"], "Presente Eva");
  assert.ok(m["26"].length <= 99);
  assert.strictEqual(m["52"], "0000");
  assert.strictEqual(m["53"], "986");
  assert.strictEqual(m["54"], valorEsperado);
  assert.strictEqual(m["58"], "BR");
  assert.strictEqual(m["59"], "TASSIO FEITOSA");
  assert.strictEqual(m["60"], "BRASIL");
  assert.deepStrictEqual(mapa(parseTLV(m["62"])), { "05": "***" });
  return p;
}

teste("config real, valor 205.00", () => {
  const p = conferirConfigReal(205, "205.00");
  assert.ok(p.includes("5406205.00"));
  assert.strictEqual(Pix.gerarPayload({ ...CFG, valor: "205,00" }), p);
});

teste("config real, valor 1234.5 -> 1234.50", () => {
  const p = conferirConfigReal(1234.5, "1234.50");
  assert.ok(p.includes("54071234.50"));
});

teste("sem valor (ou 0) omite o campo 54", () => {
  for (const valor of [undefined, null, 0, "", "abc"]) {
    const m = mapa(validarEstrutura(Pix.gerarPayload({ ...CFG, valor })));
    assert.ok(!("54" in m), "campo 54 presente para valor=" + valor);
  }
});

// 4. acentos e truncamento
teste("nome/cidade com acentos e longos são normalizados e truncados", () => {
  const p = Pix.gerarPayload({
    chave: CFG.chave,
    nome: "Joãozinho Conceição de Araújo Júnior",
    cidade: "São José dos Campos do Açaí",
    descricao: "Presente pra Eva — viagem à praia",
    valor: 10
  });
  const m = mapa(validarEstrutura(p));
  assert.strictEqual(m["59"], "JOAOZINHO CONCEICAO DE AR");
  assert.strictEqual(m["59"].length, 25);
  assert.strictEqual(m["60"], "SAO JOSE DOS CA");
  assert.strictEqual(m["60"].length, 15);
  assert.strictEqual(mapa(parseTLV(m["26"]))["02"], "Presente pra Eva  viagem a praia".replace(/\s+/g, " "));
});

teste("truncamento não deixa espaço no final", () => {
  const m = mapa(validarEstrutura(Pix.gerarPayload({ chave: "a@b.com", nome: "Maria Aparecida da Silva Santos", cidade: "Rio de Janeiro X" })));
  assert.strictEqual(m["59"], "MARIA APARECIDA DA SILVA");
  assert.strictEqual(m["60"], "RIO DE JANEIRO");
});

teste("descrição que não cabe no campo 26 é omitida", () => {
  const p = Pix.gerarPayload({ ...CFG, descricao: "x".repeat(60) });
  const m = mapa(validarEstrutura(p));
  const mai = mapa(parseTLV(m["26"]));
  assert.ok(!("02" in mai));
  assert.strictEqual(mai["01"], CFG.chave);
});

teste("txid é sanitizado; vazio vira ***", () => {
  let m = mapa(validarEstrutura(Pix.gerarPayload({ ...CFG, txid: "Eva-Presente_01!" })));
  assert.strictEqual(mapa(parseTLV(m["62"]))["05"], "EvaPresente01");
  m = mapa(validarEstrutura(Pix.gerarPayload({ ...CFG, txid: "A".repeat(40) })));
  assert.strictEqual(mapa(parseTLV(m["62"]))["05"], "A".repeat(25));
  m = mapa(validarEstrutura(Pix.gerarPayload({ ...CFG, txid: "---" })));
  assert.strictEqual(mapa(parseTLV(m["62"]))["05"], "***");
});

teste("SVG do QR usa a lib injetada (quiet zone de 4 e fundo branco)", () => {
  // Lib falsa mínima com a mesma interface do qrcode-generator.
  const falsa = () => ({ addData() {}, make() {}, getModuleCount: () => 21, isDark: (r, c) => r === 0 && c === 0 });
  const svg = Pix.gerarSVG("x", 200, falsa);
  assert.ok(svg.includes('viewBox="0 0 29 29"'));
  assert.ok(svg.includes('width="200"'));
  assert.ok(svg.includes('fill="#ffffff"'));
  assert.ok(svg.includes("M4 4h1v1h-1z"));
});

console.log("\nPayload de exemplo (config real, R$ 205,00):\n" + Pix.gerarPayload({ ...CFG, valor: 205 }));
if (falhas) {
  console.log("\n" + falhas + " teste(s) falharam");
  process.exit(1);
}
console.log("\nTodos os testes passaram.");
