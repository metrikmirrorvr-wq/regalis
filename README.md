# Regalis (nome provisório) · o canal da monarquia

Canal digital sobre a monarquia portuguesa, com programas dedicados às casas reais europeias.
Site público com emissão contínua e grelha, notícias, documentários, videoteca, fotografias e documentos;
base de dados PostgreSQL; backoffice para gerir tudo; e recolha automática diária de conteúdos da internet.

## O que tem
- **Site** (`public/`): emissão "No ar" com a grelha do dia (cada programa passa os vídeos dos seus temas e casas reais), notícias filtráveis por tema e casa real, programas (temas), documentários, videoteca, galeria de fotografias, biblioteca de documentos, anúncios, "O projeto". O link **Backoffice** está no rodapé.
- **Backoffice** (`/admin`): conteúdos por formato (notícia, artigo, vídeo, documentário, fotografia, documento) e por tema, com upload de ficheiros (MP4, imagens, PDF); aprovar/ocultar/destacar em massa; temas e palavras-chave; grelha de programação; fontes de recolha; anúncios; definições do canal (nome, slogan, textos, cores, contactos, horas da recolha); histórico de recolhas.
- **Recolha automática** (`recolha.js`): às horas definidas (por omissão 06:00 e 18:00 de Lisboa) e no botão "Recolher agora".
  - Google Notícias (pesquisas), feeds RSS
  - Canais de YouTube (Casa Real britânica, espanhola, holandesa, sueca, dinamarquesa, Mónaco, Real Associação de Lisboa, Parques de Sintra, Museu dos Coches…)
  - Pesquisas no YouTube (Casa Real Portuguesa, reis de Portugal, palácios, documentários…). Com a variável `YOUTUBE_API_KEY` usa a API oficial; sem ela lê a página de pesquisa. Só entram vídeos que falem de monarquia.
  - Wikimedia Commons: fotografias e PDFs históricos com licença livre (autor e licença ficam guardados e aparecem no site).
- Das notícias guarda-se só o título, um resumo curto e o link para o original.

## Variáveis de ambiente
| Variável | Para quê |
|---|---|
| `DATABASE_URL` | PostgreSQL (o Railway dá-a automaticamente) |
| `ADMIN_PASSWORD` | palavra-passe do backoffice |
| `UPLOAD_DIR` | pasta dos ficheiros carregados (no Railway: o volume, ex. `/data/uploads`) |
| `YOUTUBE_API_KEY` | opcional, pesquisa oficial no YouTube |
| `SESSION_SECRET` | opcional |

## Correr localmente
```
npm install
DATABASE_URL=postgres://… ADMIN_PASSWORD=… npm start
npm run recolher            # recolhe agora pela linha de comandos
```
