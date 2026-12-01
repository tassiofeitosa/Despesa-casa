// Lista de presentes (experiências no Rio).
// Campos:
//   id        identificador único (não mude depois de publicar)
//   nome      título do presente
//   descricao texto curto
//   valor     em reais (número)
//   emoji     usado na ilustração provisória
//   cor       cor de fundo da ilustração provisória
//   imagem    caminho da foto (ex.: "img/aquario.jpg"); vazio = ilustração
//   limite    quantas vezes pode ser dado (null = sem limite)
//   categoria "aniversario" | "passeios" | "praia" | "natal"
// Se o Apps Script estiver ligado, a aba "Presentes" da planilha substitui esta lista.
window.PRESENTES = [
  { id: "decoracao-quarto", nome: "Decoração do quarto do hotel", descricao: "Deixar o quarto todo lindo decorado no dia do aniversário dela: balões e tudo bem lindo!", valor: 320, emoji: "🎈", cor: "#FFD6E0", imagem: "", limite: 1, categoria: "aniversario" },
  { id: "bolo-dia-22", nome: "Bolo e comemoração dia 22!", descricao: "Vai ter bolo sim! E balão e tudo bem lindo para cantar parabéns com a mamãe e o papai!", valor: 200, emoji: "🎂", cor: "#FFE5B4", imagem: "", limite: 1, categoria: "aniversario" },
  { id: "cafe-copacabana-palace", nome: "Café da manhã no Copacabana Palace", descricao: "No dia do aniversário, com grande estilo: um cafezão da manhã no hotel mais icônico do Brasil.", valor: 260, emoji: "🥐", cor: "#F3E3C3", imagem: "", limite: 1, categoria: "aniversario" },
  { id: "dia-buzios", nome: "Dia em Búzios", descricao: "Um dia em Búzios com a mamãe e o papai: transfer + almoço + passeio de barco.", valor: 360, emoji: "⛵", cor: "#CDEBF7", imagem: "", limite: 1, categoria: "passeios" },
  { id: "bondinho", nome: "Passeio no Bondinho", descricao: "Passear no Bondinho do Pão de Açúcar depois de curtir o mar tranquilo da Praia Vermelha, logo ao pé dele.", valor: 205, emoji: "🚡", cor: "#D7F0E5", imagem: "", limite: 1, categoria: "passeios" },
  { id: "cristo-redentor", nome: "Visita ao Cristo Redentor", descricao: "Papai e mamãe levando a Evinha para visitar o ícone do Rio, claro!", valor: 135, emoji: "⛰️", cor: "#E2E8F7", imagem: "", limite: 1, categoria: "passeios" },
  { id: "aquario", nome: "AquaRio", descricao: "Muuuito animados para levar a Evinha no aquário do Rio! Acreditamos que ela vai AMAR.", valor: 120, emoji: "🐠", cor: "#C9F1F4", imagem: "", limite: 1, categoria: "passeios" },
  { id: "roda-gigante", nome: "Roda-gigante", descricao: "Passear e ver o Rio lá de cima com a mamãe e o papai.", valor: 70, emoji: "🎡", cor: "#FBE0F0", imagem: "", limite: 1, categoria: "passeios" },
  { id: "museu-do-amanha", nome: "Museu do Amanhã", descricao: "Uma tarde inteira nesse lugar TÃO legal! A Eva vai amar.", valor: 40, emoji: "🏛️", cor: "#E6E1F7", imagem: "", limite: 1, categoria: "passeios" },
  { id: "dia-relax-praia", nome: "Dia relax na praia 🏖️", descricao: "Snacks, bebidinhas, boia, piscina de plástico e tudo que se tem direito na beira da praia.", valor: 150, emoji: "🏖️", cor: "#FFF0C2", imagem: "", limite: 1, categoria: "praia" },
  { id: "lanchinho-praia", nome: "Lanchinho na beira da praia", descricao: "Praia dá fome, né? E é sempre bom ir comendo tudo que passam vendendo.", valor: 20, emoji: "🌽", cor: "#FFF4D6", imagem: "", limite: null, categoria: "praia" },

  // Novas ideias no mesmo espírito
  { id: "agua-de-coco", nome: "Água de coco e picolé", descricao: "Refresco obrigatório no calorão carioca, pra Eva e pros pais.", valor: 25, emoji: "🥥", cor: "#E3F5D8", imagem: "", limite: null, categoria: "praia" },
  { id: "primeiro-banho-de-mar", nome: "Kit primeiro banho de mar", descricao: "Maiô, chapéu e protetor solar infantil para o primeiro mergulho no mar de Copacabana.", valor: 120, emoji: "👙", cor: "#FFDCCF", imagem: "", limite: 1, categoria: "praia" },
  { id: "jardim-botanico", nome: "Passeio no Jardim Botânico", descricao: "Uma manhã fresquinha entre palmeiras imperiais, lagos e passarinhos.", valor: 90, emoji: "🌴", cor: "#D6EFD8", imagem: "", limite: 1, categoria: "passeios" },
  { id: "bioparque", nome: "BioParque do Rio", descricao: "Ver girafas, macacos e muitos bichinhos de pertinho!", valor: 140, emoji: "🦒", cor: "#FBEBC8", imagem: "", limite: 1, categoria: "passeios" },
  { id: "ensaio-fotos-praia", nome: "Ensaio de fotos na praia", descricao: "Um fotógrafo para registrar o primeiro aniversário da Eva com o mar de fundo.", valor: 400, emoji: "📸", cor: "#E9E4F5", imagem: "", limite: 1, categoria: "aniversario" },
  { id: "ceia-natal", nome: "Ceia de Natal no Rio", descricao: "O 2º Natal da Evinha com um jantar especial em família.", valor: 300, emoji: "🎄", cor: "#DDF0DF", imagem: "", limite: 1, categoria: "natal" },
  { id: "presente-noel", nome: "Presentinho do Papai Noel", descricao: "Um brinquedo para a Eva abrir na manhã de Natal, de frente pro mar.", valor: 80, emoji: "🎁", cor: "#F9D9D9", imagem: "", limite: null, categoria: "natal" }
];

window.CATEGORIAS = [
  { id: "todos", nome: "Todos os presentes" },
  { id: "aniversario", nome: "Aniversário" },
  { id: "passeios", nome: "Passeios" },
  { id: "praia", nome: "Praia" },
  { id: "natal", nome: "Natal" }
];
