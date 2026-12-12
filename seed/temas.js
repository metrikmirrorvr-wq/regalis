// Temas (quadros) do canal. São gravados na base de dados no primeiro arranque
// e a partir daí editam-se no backoffice (Temas).
// "palavras": termos que fazem uma notícia recolhida cair neste tema.
// Termos terminados em * apanham o resto da palavra (ex.: "coroa*" -> coroação, coroas).
export const TEMAS = [
  {
    slug: "casa-real-portuguesa", nome: "Casa Real Portuguesa", ordem: 1, cor: "#1f4e8c",
    descricao: "A família real portuguesa hoje: o Duque de Bragança, os herdeiros, as Reais Associações e a vida da Casa Real.",
    palavras: ["duque de braganca", "duarte pio", "d. duarte", "dom duarte", "afonso de santa maria", "principe da beira", "isabel de herédia", "isabel de heredia", "casa real portuguesa", "real associacao", "causa real", "infanta", "infante d"],
  },
  {
    slug: "reis-de-portugal", nome: "Reis de Portugal", ordem: 2, cor: "#7a1f2b",
    descricao: "Quase oito séculos de monarquia: as quatro dinastias, os reis e rainhas, as batalhas, os tratados e o regicídio.",
    palavras: ["afonso henriques", "d. dinis", "d. manuel", "d. joao", "d. sebastiao", "d. carlos", "d. maria", "d. pedro", "d. luis", "d. manuel ii", "regicidio", "dinastia", "afonsina", "dinastia de avis", "filipina", "restauracao", "1640", "1910", "republica", "aljubarrota", "rei de portugal", "rainha de portugal", "monarquia constitucional", "carta constitucional", "liberais", "miguelistas", "fundacao de portugal"],
  },
  {
    slug: "casas-reais-da-europa", nome: "Casas Reais da Europa", ordem: 3, cor: "#2d5a3d",
    descricao: "Reino Unido, Espanha, Países Baixos, Bélgica, países nórdicos, Mónaco, Luxemburgo e Liechtenstein.",
    palavras: ["carlos iii", "rei carlos", "king charles", "rainha camilla", "queen camilla", "principe william", "prince william", "princesa de gales", "princess of wales", "kate middleton", "principe harry", "prince harry", "meghan", "buckingham", "windsor", "familia real britanica", "royal family", "felipe vi", "rei felipe", "letizia", "princesa leonor", "infanta sofia", "zarzuela", "casa real espanhola", "willem-alexander", "maxima", "amalia", "rei philippe", "princesa elisabeth", "frederik", "rainha mary", "harald", "haakon", "mette-marit", "carl xvi gustaf", "victoria da suecia", "principe alberto", "charlene", "monaco", "gra-duque", "luxemburgo", "liechtenstein"],
  },
  {
    slug: "monarquias-do-mundo", nome: "Monarquias do Mundo", ordem: 4, cor: "#8a5a12",
    descricao: "Do Japão à Tailândia, de Marrocos à Jordânia: as monarquias fora da Europa.",
    palavras: ["imperador naruhito", "familia imperial", "japao imperador", "rei da tailandia", "vajiralongkorn", "rei mohammed", "rei de marrocos", "rei abdullah", "jordania", "sultao", "emir", "rei do butao", "eswatini", "rei salman", "arabia saudita principe herdeiro", "tonga", "camboja rei"],
  },
  {
    slug: "palacios-e-patrimonio", nome: "Palácios e Património", ordem: 5, cor: "#5b3f7a",
    descricao: "Palácios, castelos, coches, joias da coroa e coleções reais, em Portugal e lá fora.",
    palavras: ["palacio*", "paco ducal", "paco real", "vila vicosa", "palacio de queluz", "palacio nacional", "palacio da pena", "palacio da ajuda", "palacio de mafra", "convento de mafra", "palacio de sintra", "museu dos coches", "joias da coroa", "tesouro real", "coroa*", "coleccao real", "colecao real", "real fabrica", "patrimonio real", "versalhes", "escorial"],
  },
  {
    slug: "cerimonias-e-tradicoes", nome: "Cerimónias e Tradições", ordem: 6, cor: "#8c1f5e",
    descricao: "Coroações, casamentos e batizados reais, ordens honoríficas, protocolo e heráldica.",
    palavras: ["coroacao", "casamento real", "batizado", "funeral", "jubileu", "aniversario do rei", "protocolo", "heraldica", "brasao", "ordem de cristo", "ordem da torre", "ordem honorifica", "condecora*", "titulos nobiliarquicos", "nobreza", "cerimonia"],
  },
  {
    slug: "monarquia-e-sociedade", nome: "Monarquia e Sociedade", ordem: 7, cor: "#3b5560",
    descricao: "O debate sobre a monarquia hoje: opinião, sondagens, movimentos monárquicos e o papel do rei.",
    palavras: ["monarquia", "monarquico*", "monarquicos", "ppm", "partido popular monarquico", "referendo", "chefe de estado", "republicano*", "restauracao da monarquia", "sondagem"],
  },
  {
    slug: "documentarios", nome: "Grandes Documentários", ordem: 8, cor: "#1d1d1d",
    descricao: "Documentários longos sobre reis, dinastias, palácios e a história das monarquias.",
    palavras: ["documentario", "documentary"],
  },
  {
    slug: "arquivo-real", nome: "Arquivo Real", ordem: 9, cor: "#6b5a3a",
    descricao: "Documentos históricos, cartas, gravuras e fotografias antigas, quase sempre de domínio público.",
    palavras: ["arquivo", "manuscrito", "torre do tombo", "documento historico", "gravura", "fotografia antiga"],
  },
];

// Países / casas reais reconhecidos automaticamente (filtro "Casa real" no site).
export const CASAS = [
  ["Portugal", ["portugal", "portugues", "portuguesa", "braganca", "lisboa", "d. duarte", "duarte pio", "afonso de santa maria", "real associacao", "ppm"]],
  ["Reino Unido", ["carlos iii", "king charles", "camilla", "william", "harry", "kate", "meghan", "buckingham", "windsor", "britanic*", "reino unido", "inglaterra", "royal family", "isabel ii", "elizabeth ii"]],
  ["Espanha", ["espanha", "espanhol*", "felipe vi", "letizia", "leonor", "zarzuela", "juan carlos", "borbon", "bourbon"]],
  ["Países Baixos", ["holanda", "paises baixos", "willem-alexander", "maxima", "amalia"]],
  ["Bélgica", ["belgica", "philippe", "mathilde", "elisabeth da belgica"]],
  ["Países Nórdicos", ["noruega", "suecia", "dinamarca", "harald", "haakon", "carl xvi gustaf", "frederik", "mary da dinamarca", "victoria da suecia"]],
  ["Mónaco, Luxemburgo e Liechtenstein", ["monaco", "grimaldi", "alberto ii", "charlene", "luxemburgo", "gra-duque", "gra-duquesa", "guillaume", "liechtenstein"]],
  ["Japão", ["japao", "naruhito", "imperial japon*"]],
  ["Médio Oriente e África", ["marrocos", "jordania", "arabia saudita", "qatar", "emirados", "kuwait", "omã", "oma", "bahrein", "eswatini", "lesoto"]],
  ["Ásia", ["tailandia", "camboja", "butao", "brunei", "malasia"]],
];
