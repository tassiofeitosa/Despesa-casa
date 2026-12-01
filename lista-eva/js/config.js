// Configurações do site. Edite aqui.
window.CONFIG = {
  // Pix (recebedor)
  pix: {
    chave: "585c88da-7453-49f2-b977-edf1f400bfd3", // chave aleatória (Banrisul)
    nome: "TASSIO FEITOSA", // até 25 caracteres, sem acento; o app do banco mostra o nome cadastrado na chave
    cidade: "BRASIL",       // até 15 caracteres, sem acento (o banco não valida)
    descricao: "Presente Eva" // aparece no comprovante de alguns bancos
  },

  // URL do Web App do Google Apps Script (ver apps-script/COMO_PUBLICAR.md).
  // Vazio = modo demonstração (salva só no navegador de quem está testando).
  apiUrl: "",

  evento: {
    titulo: "1º Aniversário da Eva!",
    nome: "Eva",
    data: "2026-12-22T00:01:00-03:00",
    dataTexto: "terça-feira, 22 de dezembro de 2026",
    local: "Rio de Janeiro",
    texto: [
      "Evinha fará seu primeiro aniversário e, bem pertinho, terá o 2º Natal da vidinha dela!!",
      "Ao invés de festa nesse primeiro ano, vamos VIAJAR! Evinha vai passar uma semana no Rio de Janeiro para celebrar seu aniversário e Natal com a mamãe e o papai!",
      "Já garantiu sua estadia em hotel 5 estrelas de frente pro mar 🌊 e quem quiser presentear a nossa mini-diva, vamos proporcionar experiências:"
    ],
    // Foto da Eva para o topo (ex.: "img/eva.jpg"). Vazio = ilustração.
    foto: ""
  }
};
