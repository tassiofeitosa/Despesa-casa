// Configurações do site. Edite aqui.
window.CONFIG = {
  // Pix (não é mais usado pelo site; fica guardado caso volte a lista de presentes)
  pix: {
    chave: "585c88da-7453-49f2-b977-edf1f400bfd3", // chave aleatória (Banrisul)
    nome: "TASSIO FEITOSA", // até 25 caracteres, sem acento; o app do banco mostra o nome cadastrado na chave
    cidade: "BRASIL",       // até 15 caracteres, sem acento (o banco não valida)
    descricao: "Presente Eva" // aparece no comprovante de alguns bancos
  },

  // URL do Web App do Google Apps Script (ver apps-script/COMO_PUBLICAR.md).
  // Vazio = modo demonstração (salva só no navegador de quem está testando).
  apiUrl: "https://script.google.com/macros/s/AKfycbzhxg5LcpNFiwTvPrVNt_KynuX77Jr_QTcj_uuEJtkvUocjvborZEAL3DW4neiW9kDKzQ/exec",

  evento: {
    titulo: "A Eva no Rio!",
    nome: "Eva",
    data: "2026-12-22T00:01:00-03:00",
    dataTexto: "21 a 25 de dezembro de 2026",
    local: "Rio de Janeiro",
    // Texto do topo até o fim da viagem...
    texto: [
      "Evinha vai fazer seu primeiro aniversário e, bem pertinho, ter o 2º Natal da vidinha dela!",
      "Ao invés de festa, a gente vai VIAJAR! São 5 dias no Rio de Janeiro com a mamãe e o papai, de frente pro mar 🌊",
      "Aqui embaixo vai ter um vídeo de cada passeio, para vocês acompanharem como a Eva está aproveitando:"
    ],
    // ...e depois que a viagem acabar (a partir de fimViagem).
    fimViagem: "2026-12-25T12:00:00-03:00",
    textoDepois: [
      "Evinha fez seu primeiro aniversário e, bem pertinho, teve o 2º Natal da vidinha dela!",
      "Ao invés de festa, a gente VIAJOU! Foram 5 dias no Rio de Janeiro com a mamãe e o papai, de frente pro mar 🌊",
      "Aqui embaixo tem um vídeo de cada passeio, para vocês verem como a Eva aproveitou:"
    ],
    // Foto principal da Eva para o topo. Vazio = ilustração.
    foto: "img/eva-argolas.jpg",
    // Fotos extras (polaroids no topo). Pode adicionar mais.
    fotos: [
      { src: "img/eva-argolas.jpg", legenda: "Mini-atleta 💪" },
      { src: "img/eva-bolinhas.jpg", legenda: "Mergulho nas bolinhas" },
      { src: "img/eva-lanchinho.jpg", legenda: "Hora do lanchinho" }
    ]
  }
};
