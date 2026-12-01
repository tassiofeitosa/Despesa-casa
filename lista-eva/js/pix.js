/*
 * Pix "copia e cola" (BR Code estático, padrão EMV-MPM / BACEN) + QR code + copiar.
 *
 * API (window.Pix, e module.exports no Node):
 *   Pix.gerarPayload({ chave, nome, cidade, valor, txid = "***", descricao }) -> string
 *   Pix.crc16(str) -> string hex maiúscula com 4 dígitos (CRC16-CCITT-FALSE)
 *   Pix.gerarSVG(payload, tamanho = 240, qrLib?) -> string <svg> (usa o global `qrcode`)
 *   Pix.renderizarQR(elemento, payload, tamanho = 240) -> SVGElement inserido no elemento
 *   Pix.copiar(texto) -> Promise<boolean>
 *
 * O QR usa a biblioteca qrcode-generator (global `qrcode`), carregada pelo index.html.
 */
(function (root) {
  "use strict";

  // ---------- utilitários de texto ----------

  // Remove acentos e qualquer caractere fora do ASCII imprimível (0x20-0x7E),
  // garantindo que tamanho em caracteres == tamanho em bytes.
  function limparTexto(s) {
    return String(s == null ? "" : s)
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^\x20-\x7E]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function campo(id, valor) {
    var v = String(valor);
    if (v.length > 99) throw new Error("Campo " + id + " excede 99 caracteres");
    var len = v.length < 10 ? "0" + v.length : String(v.length);
    return id + len + v;
  }

  // ---------- CRC16-CCITT-FALSE (poly 0x1021, init 0xFFFF, sem reflexão, xorout 0) ----------

  function crc16(str) {
    var crc = 0xffff;
    for (var i = 0; i < str.length; i++) {
      crc ^= (str.charCodeAt(i) & 0xff) << 8;
      for (var b = 0; b < 8; b++) {
        crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
      }
    }
    return ("0000" + crc.toString(16).toUpperCase()).slice(-4);
  }

  function formatarValor(valor) {
    if (valor == null || valor === "") return null;
    var n = typeof valor === "number" ? valor : Number(String(valor).replace(",", "."));
    if (!isFinite(n) || n <= 0) return null;
    return n.toFixed(2);
  }

  // ---------- payload ----------

  function gerarPayload(opts) {
    opts = opts || {};
    var chave = String(opts.chave == null ? "" : opts.chave).trim();
    if (!chave) throw new Error("Chave Pix obrigatória");

    var nome = limparTexto(opts.nome).toUpperCase().slice(0, 25).trim();
    var cidade = limparTexto(opts.cidade).toUpperCase().slice(0, 15).trim();
    if (!nome) throw new Error("Nome do recebedor obrigatório");
    if (!cidade) throw new Error("Cidade do recebedor obrigatória");

    var txid = opts.txid == null ? "***" : String(opts.txid);
    if (txid !== "***") txid = txid.replace(/[^A-Za-z0-9]/g, "").slice(0, 25);
    if (!txid) txid = "***";

    // Campo 26: Merchant Account Information (Pix)
    var mai = campo("00", "br.gov.bcb.pix") + campo("01", chave);
    var descricao = limparTexto(opts.descricao);
    if (descricao) {
      var comDescricao = mai + campo("02", descricao);
      if (comDescricao.length <= 99) mai = comDescricao; // só inclui se couber
    }
    if (mai.length > 99) throw new Error("Chave Pix longa demais para o campo 26");

    var valor = formatarValor(opts.valor);

    var payload =
      campo("00", "01") +
      campo("26", mai) +
      campo("52", "0000") +
      campo("53", "986") +
      (valor ? campo("54", valor) : "") +
      campo("58", "BR") +
      campo("59", nome) +
      campo("60", cidade) +
      campo("62", campo("05", txid)) +
      "6304";

    return payload + crc16(payload);
  }

  // ---------- QR code (SVG) ----------

  function obterLibQR(qrLib) {
    var lib = qrLib || (typeof qrcode !== "undefined" ? qrcode : null) || root.qrcode;
    if (typeof lib !== "function") {
      throw new Error("Biblioteca qrcode-generator não carregada");
    }
    return lib;
  }

  function gerarSVG(payload, tamanho, qrLib) {
    tamanho = tamanho || 240;
    var qr = obterLibQR(qrLib)(0, "M"); // typeNumber 0 = automático
    qr.addData(payload, "Byte");
    qr.make();

    var n = qr.getModuleCount();
    var margem = 4; // quiet zone
    var total = n + margem * 2;
    var d = "";
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        if (qr.isDark(y, x)) d += "M" + (x + margem) + " " + (y + margem) + "h1v1h-1z";
      }
    }
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + " " + total +
      '" width="' + tamanho + '" height="' + tamanho +
      '" shape-rendering="crispEdges" role="img" aria-label="QR code Pix">' +
      '<rect width="' + total + '" height="' + total + '" fill="#ffffff"/>' +
      '<path d="' + d + '" fill="#000000"/></svg>'
    );
  }

  function renderizarQR(elemento, payload, tamanho) {
    if (!elemento) throw new Error("Elemento para o QR não encontrado");
    var svg = gerarSVG(payload, tamanho || 240);
    elemento.innerHTML = svg;
    var el = elemento.querySelector("svg");
    if (el) {
      el.style.display = "block";
      el.style.background = "#ffffff";
      el.style.maxWidth = "100%";
      el.style.height = "auto";
    }
    return el;
  }

  // ---------- copiar ----------

  function copiarFallback(texto) {
    try {
      var doc = root.document;
      var ta = doc.createElement("textarea");
      ta.value = texto;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "0";
      ta.style.left = "0";
      ta.style.opacity = "0";
      ta.style.fontSize = "16px"; // evita zoom no iOS
      doc.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, ta.value.length); // iOS
      var ok = doc.execCommand("copy");
      doc.body.removeChild(ta);
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  function copiar(texto) {
    texto = String(texto == null ? "" : texto);
    var nav = root.navigator;
    if (nav && nav.clipboard && typeof nav.clipboard.writeText === "function" && root.isSecureContext !== false) {
      return nav.clipboard.writeText(texto).then(
        function () { return true; },
        function () { return copiarFallback(texto); }
      );
    }
    return Promise.resolve(copiarFallback(texto));
  }

  var Pix = {
    gerarPayload: gerarPayload,
    crc16: crc16,
    gerarSVG: gerarSVG,
    renderizarQR: renderizarQR,
    copiar: copiar,
    _limparTexto: limparTexto
  };

  root.Pix = Pix;
  if (typeof module !== "undefined" && module.exports) module.exports = Pix;
})(typeof window !== "undefined" ? window : globalThis);
