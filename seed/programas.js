// Grelha de programação por omissão (hora de Lisboa). Edita-se no backoffice (Programação).
// O foco é a monarquia portuguesa; as casas reais europeias têm programas próprios.
// temas: slugs dos temas cujos vídeos passam neste programa ([] = todos).
// casas: casas reais / países cujos vídeos passam ([] = todas).
// formatos: que vídeos entram (video, documentario).
// dias: todos | semana (seg-sex) | fimdesemana (sáb-dom)
export const PROGRAMAS = [
  { hora: "07:00", titulo: "Jornal da Realeza", descricao: "As notícias das casas reais, a começar por Portugal", temas: [], casas: [], formatos: ["video"] },
  { hora: "08:00", titulo: "Casa Real Portuguesa", descricao: "O Duque de Bragança, a família real e as Reais Associações", temas: ["casa-real-portuguesa"], casas: [], formatos: ["video", "documentario"] },
  { hora: "09:00", titulo: "Reis de Portugal", descricao: "Quatro dinastias, quase oito séculos de história", temas: ["reis-de-portugal"], casas: [], formatos: ["video", "documentario"] },
  { hora: "10:00", titulo: "Palácios de Portugal", descricao: "Ajuda, Queluz, Pena, Mafra, Vila Viçosa e os tesouros da coroa", temas: ["palacios-e-patrimonio"], casas: ["Portugal"], formatos: ["video", "documentario"] },
  { hora: "11:00", titulo: "Casa Real Britânica", descricao: "O rei Carlos III, os príncipes de Gales e a família Windsor", temas: [], casas: ["Reino Unido"], formatos: ["video", "documentario"] },
  { hora: "12:00", titulo: "Jornal da Realeza", descricao: "Edição do meio-dia", temas: [], casas: [], formatos: ["video"] },
  { hora: "13:00", titulo: "Grande Documentário", descricao: "Documentários longos sobre reis, dinastias e palácios", temas: [], casas: [], formatos: ["documentario"] },
  { hora: "15:00", titulo: "Casa Real Espanhola", descricao: "O rei Felipe VI, a rainha Letizia e a princesa Leonor", temas: [], casas: ["Espanha"], formatos: ["video", "documentario"] },
  { hora: "16:00", titulo: "Arquivo Real", descricao: "Imagens de arquivo e documentos da monarquia portuguesa", temas: ["arquivo-real", "reis-de-portugal"], casas: [], formatos: ["video", "documentario"] },
  { hora: "17:00", titulo: "Casas Reais do Norte", descricao: "Países Baixos, Bélgica, Noruega, Suécia e Dinamarca", temas: [], casas: ["Países Baixos", "Bélgica", "Países Nórdicos"], formatos: ["video", "documentario"] },
  { hora: "18:00", titulo: "Casa Real Portuguesa", descricao: "Segunda edição", temas: ["casa-real-portuguesa"], casas: [], formatos: ["video", "documentario"] },
  { hora: "19:00", titulo: "Cerimónias e Tradições", descricao: "Aclamações, casamentos reais, ordens honoríficas e heráldica", temas: ["cerimonias-e-tradicoes"], casas: [], formatos: ["video", "documentario"] },
  { hora: "20:00", titulo: "Jornal da Noite", descricao: "O resumo do dia nas casas reais", temas: [], casas: [], formatos: ["video"] },
  { hora: "21:00", titulo: "Grande Documentário", descricao: "O documentário da noite", temas: [], casas: [], formatos: ["documentario"] },
  { hora: "22:30", titulo: "Principados da Europa", descricao: "Mónaco, Luxemburgo e Liechtenstein", temas: [], casas: ["Mónaco, Luxemburgo e Liechtenstein"], formatos: ["video", "documentario"] },
  { hora: "23:00", titulo: "Monarquia e Sociedade", descricao: "Debate, opinião e o papel da monarquia hoje", temas: ["monarquia-e-sociedade", "casa-real-portuguesa"], casas: [], formatos: ["video", "documentario"] },
  { hora: "00:00", titulo: "Emissão da Noite", descricao: "Uma seleção de vídeos de todos os temas", temas: [], casas: [], formatos: ["video", "documentario"] },
].map((p) => ({ dias: "todos", ...p }));
