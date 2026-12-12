// Fontes de recolha automática. Gravadas na base de dados no primeiro arranque;
// depois editam-se no backoffice (Fontes): ligar/desligar, mudar a pesquisa, acrescentar novas.
//
// Tipos:
//   gnews     -> Google Notícias (pesquisa). config: { consulta, idioma: "pt" | "en" }
//   rss       -> qualquer feed RSS/Atom. config: { url }
//   youtube   -> últimos vídeos de um canal (sem chave). config: { canalId, maxVideos }
//   ytpesquisa-> pesquisa no YouTube. Com a chave YOUTUBE_API_KEY usa a API oficial; sem chave lê a página de pesquisa.
//               config: { consulta, duracao: "long"|"medium"|"any", idioma, maxVideos, filtrar }
//   commons   -> fotografias ou documentos do Wikimedia Commons (licenças livres). config: { consulta, formato: "foto"|"documento", max }
//
// "tema": tema por omissão dos conteúdos desta fonte (slug). Se vazio, o tema é escolhido pelas palavras-chave.
// "formato": noticia | video | documentario | foto | documento
export const FONTES = [
  // ---------- Notícias (Google Notícias) ----------
  { id: "gn-casa-real", casa: "Portugal", nome: "Google Notícias · Casa Real Portuguesa", tipo: "gnews", formato: "noticia", tema: "casa-real-portuguesa",
    config: { consulta: "(\"Duque de Bragança\" OR \"Duarte Pio\" OR \"Casa Real Portuguesa\" OR \"Real Associação\" OR \"Afonso de Santa Maria\" OR \"Causa Real\") when:7d", idioma: "pt" } },
  { id: "gn-monarquia-pt", nome: "Google Notícias · Monarquia em Portugal", tipo: "gnews", formato: "noticia", tema: "",
    config: { consulta: "(monarquia OR monárquico OR monárquicos) when:3d", idioma: "pt" } },
  { id: "gn-historia", casa: "Portugal", nome: "Google Notícias · Reis e história de Portugal", tipo: "gnews", formato: "noticia", tema: "reis-de-portugal",
    config: { consulta: "(\"D. Afonso Henriques\" OR \"D. Dinis\" OR \"D. Manuel I\" OR \"D. Sebastião\" OR \"D. Carlos\" OR regicídio OR \"rei de Portugal\" OR \"rainha D. Maria\" OR \"dinastia de Bragança\") when:14d", idioma: "pt" } },
  { id: "gn-reino-unido", casa: "Reino Unido", nome: "Google Notícias · Família real britânica", tipo: "gnews", formato: "noticia", tema: "casas-reais-da-europa",
    config: { consulta: "(\"rei Carlos III\" OR \"família real britânica\" OR \"príncipe William\" OR \"princesa de Gales\" OR \"rainha Camilla\" OR \"príncipe Harry\") when:3d", idioma: "pt" } },
  { id: "gn-espanha", casa: "Espanha", nome: "Google Notícias · Casa Real espanhola", tipo: "gnews", formato: "noticia", tema: "casas-reais-da-europa",
    config: { consulta: "(\"rei Felipe VI\" OR \"rainha Letizia\" OR \"princesa Leonor\" OR \"Casa Real espanhola\") when:5d", idioma: "pt" } },
  { id: "gn-europa", nome: "Google Notícias · Outras casas reais europeias", tipo: "gnews", formato: "noticia", tema: "casas-reais-da-europa",
    config: { consulta: "((família real OR rei OR rainha OR princesa OR príncipe) AND (Noruega OR Suécia OR Dinamarca OR Holanda OR \"Países Baixos\" OR Bélgica OR Mónaco OR Luxemburgo)) when:5d", idioma: "pt" } },
  { id: "gn-mundo", nome: "Google Notícias · Monarquias do mundo", tipo: "gnews", formato: "noticia", tema: "monarquias-do-mundo",
    config: { consulta: "(\"imperador Naruhito\" OR \"família imperial japonesa\" OR \"rei de Marrocos\" OR \"rei da Tailândia\" OR \"rei da Jordânia\" OR \"rei Mohammed VI\") when:10d", idioma: "pt" } },
  { id: "gn-palacios", casa: "Portugal", nome: "Google Notícias · Palácios e património real", tipo: "gnews", formato: "noticia", tema: "palacios-e-patrimonio",
    config: { consulta: "(\"Palácio da Ajuda\" OR \"Palácio de Queluz\" OR \"Palácio da Pena\" OR \"Palácio de Mafra\" OR \"Paço Ducal de Vila Viçosa\" OR \"Museu dos Coches\" OR \"Joias da Coroa\") when:10d", idioma: "pt" } },
  { id: "gn-royals-en", nome: "Google News · Royal news (inglês)", tipo: "gnews", formato: "noticia", tema: "casas-reais-da-europa", ativa: false,
    config: { consulta: "(royal family OR monarchy OR \"King Charles\" OR \"Prince William\") when:2d", idioma: "en" } },

  // ---------- Vídeos (canais de YouTube, sem chave) ----------
  { id: "yt-royal-family", casa: "Reino Unido", nome: "The Royal Family (Reino Unido)", tipo: "youtube", formato: "video", tema: "casas-reais-da-europa", config: { canalId: "UCTkC3Jt91QkqNAE4FGWkEIQ", maxVideos: 8 } },
  { id: "yt-koninklijk-huis", casa: "Países Baixos", nome: "Koninklijk Huis (Países Baixos)", tipo: "youtube", formato: "video", tema: "casas-reais-da-europa", config: { canalId: "UCEbbxEQ0u5GKgeZOhUtUtYQ", maxVideos: 6 } },
  { id: "yt-kungahuset", casa: "Países Nórdicos", nome: "Kungahuset (Suécia)", tipo: "youtube", formato: "video", tema: "casas-reais-da-europa", config: { canalId: "UCZPxZX-eRWxvEt2n65UstOA", maxVideos: 6 } },
  { id: "yt-kongehuset", casa: "Países Nórdicos", nome: "Kongehuset (Dinamarca)", tipo: "youtube", formato: "video", tema: "casas-reais-da-europa", config: { canalId: "UCVMPf4iEbjYBwPieQmvP7hg", maxVideos: 6 } },
  { id: "yt-parques-sintra", casa: "Portugal", nome: "Parques de Sintra", tipo: "youtube", formato: "video", tema: "palacios-e-patrimonio", config: { canalId: "UC36ounhj0QFRA6JvZ-KtfBQ", maxVideos: 6 } },
  { id: "yt-hrp", casa: "Reino Unido", nome: "Historic Royal Palaces", tipo: "youtube", formato: "video", tema: "palacios-e-patrimonio", config: { canalId: "UCdlktQvYRPgMVyvf_u-uZxA", maxVideos: 6 } },
  { id: "yt-royal-collection", casa: "Reino Unido", nome: "Royal Collection Trust", tipo: "youtube", formato: "video", tema: "palacios-e-patrimonio", config: { canalId: "UCd_iga_1L2crl4itLohRCLg", maxVideos: 6 } },
  { id: "yt-euronews", nome: "Euronews em Português (só realeza)", tipo: "youtube", formato: "video", tema: "", config: { canalId: "UCUmEPYxmnyQDeRUcFkslmQw", maxVideos: 4, soComPalavras: true, filtrar: true } },

  // ---------- Pesquisas no YouTube (com YOUTUBE_API_KEY usa a API oficial; sem chave lê a página de pesquisa) ----------
  // "filtrar": só entram vídeos cujo título/descrição fale de monarquia.
  ...[
    ["ytp-duarte-pio", "Duque de Bragança D. Duarte Pio", "video", "casa-real-portuguesa", "Portugal", "any"],
    ["ytp-casa-real-pt", "Casa Real Portuguesa família real", "video", "casa-real-portuguesa", "Portugal", "any"],
    ["ytp-afonso-beira", "D. Afonso de Santa Maria Príncipe da Beira", "video", "casa-real-portuguesa", "Portugal", "any"],
    ["ytp-real-associacao", "Real Associação monarquia Portugal", "video", "monarquia-e-sociedade", "Portugal", "any"],
    ["ytp-monarquia-debate", "monarquia em Portugal debate entrevista", "video", "monarquia-e-sociedade", "Portugal", "any"],
    ["ytp-doc-reis", "documentário reis de Portugal", "documentario", "reis-de-portugal", "Portugal", "long"],
    ["ytp-doc-afonso-henriques", "D. Afonso Henriques documentário", "video", "reis-de-portugal", "Portugal", "any"],
    ["ytp-doc-aljubarrota", "Aljubarrota D. João I dinastia de Avis", "video", "reis-de-portugal", "Portugal", "any"],
    ["ytp-doc-sebastiao", "D. Sebastião Alcácer Quibir documentário", "video", "reis-de-portugal", "Portugal", "any"],
    ["ytp-doc-restauracao", "Restauração da Independência 1640 D. João IV", "video", "reis-de-portugal", "Portugal", "any"],
    ["ytp-doc-regicidio", "regicídio 1908 D. Carlos documentário", "video", "reis-de-portugal", "Portugal", "any"],
    ["ytp-doc-manuel-ii", "D. Manuel II último rei de Portugal", "video", "reis-de-portugal", "Portugal", "any"],
    ["ytp-doc-amelia", "Rainha D. Amélia de Orleães", "video", "reis-de-portugal", "Portugal", "any"],
    ["ytp-doc-maria-ii", "D. Maria II D. Pedro IV monarquia constitucional", "video", "reis-de-portugal", "Portugal", "any"],
    ["ytp-doc-arquivo", "família real portuguesa imagens de arquivo", "video", "arquivo-real", "Portugal", "any"],
    ["ytp-palacios-pt", "Palácio Nacional visita documentário Mafra Queluz Ajuda Pena", "video", "palacios-e-patrimonio", "Portugal", "any"],
    ["ytp-vila-vicosa", "Paço Ducal de Vila Viçosa Casa de Bragança", "video", "palacios-e-patrimonio", "Portugal", "any"],
    ["ytp-coroa-pt", "joias da coroa portuguesa tesouro real", "video", "palacios-e-patrimonio", "Portugal", "any"],
    ["ytp-ordens", "ordens honoríficas portuguesas heráldica", "video", "cerimonias-e-tradicoes", "Portugal", "any"],
    ["ytp-uk", "família real britânica rei Carlos III", "video", "casas-reais-da-europa", "Reino Unido", "any"],
    ["ytp-espanha", "rei Felipe VI rainha Letizia princesa Leonor", "video", "casas-reais-da-europa", "Espanha", "any"],
    ["ytp-norte", "família real Noruega Suécia Dinamarca Holanda", "video", "casas-reais-da-europa", "", "any"],
    ["ytp-doc-royal-en", "royal family documentary", "documentario", "documentarios", "", "long", "en"],
    ["ytp-doc-monarquia", "documentário monarquia realeza", "documentario", "documentarios", "", "long"],
  ].map(([id, consulta, formato, tema, casa, duracao, idioma = "pt"]) => ({
    id, nome: "YouTube · " + consulta, tipo: "ytpesquisa", formato, tema, casa,
    config: { consulta, duracao, idioma, maxVideos: 8, filtrar: true },
  })),
  { id: "yt-casa-real-es", casa: "Espanha", nome: "Casa Real (Espanha)", tipo: "youtube", formato: "video", tema: "casas-reais-da-europa", config: { canalId: "UCplwpw8ErsXrqX6SH1rABNQ", maxVideos: 6 } },
  { id: "yt-monaco", casa: "Mónaco, Luxemburgo e Liechtenstein", nome: "Palais Princier de Monaco", tipo: "youtube", formato: "video", tema: "casas-reais-da-europa", config: { canalId: "UCgKvFPtUsa6cSaDMDjP33kg", maxVideos: 4 } },
  { id: "yt-real-assoc-lisboa", casa: "Portugal", nome: "Real Associação de Lisboa", tipo: "youtube", formato: "video", tema: "casa-real-portuguesa", config: { canalId: "UCs78-A9ZNOGJQZPWLDgSH_A", maxVideos: 6 } },
  { id: "yt-museu-coches", casa: "Portugal", nome: "Museu Nacional dos Coches", tipo: "youtube", formato: "video", tema: "palacios-e-patrimonio", config: { canalId: "UCm_C3D-bLdtusBCn5rgJUVg", maxVideos: 4 } },

  // ---------- Fotografias e documentos (Wikimedia Commons, licenças livres) ----------
  { id: "wc-reis", casa: "Portugal", nome: "Commons · Retratos de reis de Portugal", tipo: "commons", formato: "foto", tema: "reis-de-portugal", config: { consulta: "Kings of Portugal portrait filetype:bitmap", max: 6 } },
  { id: "wc-rainhas", casa: "Portugal", nome: "Commons · Rainhas de Portugal", tipo: "commons", formato: "foto", tema: "reis-de-portugal", config: { consulta: "Queens of Portugal portrait filetype:bitmap", max: 4 } },
  { id: "wc-palacios", casa: "Portugal", nome: "Commons · Palácios reais portugueses", tipo: "commons", formato: "foto", tema: "palacios-e-patrimonio", config: { consulta: "(Palácio Nacional da Ajuda OR Palácio Nacional de Queluz OR Palácio Nacional da Pena OR Palácio Nacional de Mafra OR Paço Ducal de Vila Viçosa) filetype:bitmap", max: 6 } },
  { id: "wc-casa-real", casa: "Portugal", nome: "Commons · Casa de Bragança", tipo: "commons", formato: "foto", tema: "casa-real-portuguesa", config: { consulta: "House of Braganza filetype:bitmap", max: 4 } },
  { id: "wc-coches", casa: "Portugal", nome: "Commons · Museu dos Coches", tipo: "commons", formato: "foto", tema: "palacios-e-patrimonio", config: { consulta: "Museu Nacional dos Coches filetype:bitmap", max: 4 } },
  { id: "wc-docs-carta", casa: "Portugal", nome: "Commons · Documentos da monarquia constitucional", tipo: "commons", formato: "documento", tema: "arquivo-real", config: { consulta: "filemime:application/pdf (Carta Constitucional OR monarchia portugueza)", max: 4 } },
  { id: "wc-docs-reis", casa: "Portugal", nome: "Commons · Livros antigos sobre reis de Portugal", tipo: "commons", formato: "documento", tema: "arquivo-real", config: { consulta: "filemime:application/pdf (\"Chronica de el-rei\" OR \"Chronica del rei\" OR \"reis de Portugal\" OR \"rainha de Portugal\")", max: 4 } },
];
