// Recolha automática: vai às fontes ativas (Google Notícias, RSS, YouTube, Wikimedia Commons),
// arruma por tema e casa real e grava na base de dados, sem repetir o que já lá está.
// Das notícias só se guarda o título, um resumo curto e o link para o original.
//
// Uso direto: node recolha.js            (recolhe tudo agora)
//             node recolha.js gn-espanha (só uma fonte)
import { createHash } from "node:crypto";
import { XMLParser } from "fast-xml-parser";
import { q, one, all, pool, preparar } from "./db.js";
import { CASAS } from "./seed/temas.js";

const UA = "Mozilla/5.0 (compatible; Regalis-recolha/1.0)";
const RESUMO_MAX = 280;

// ---------- texto ----------
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", ndash: "–", mdash: "—", laquo: "«", raquo: "»", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“" };
export function limparHtml(s = "") {
  let t = String(s);
  for (let i = 0; i < 2; i++)
    t = t.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
      if (e[0] === "#") { const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
      return ENT[e.toLowerCase()] ?? m;
    });
  return t.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
export const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
export function cortar(s, max = RESUMO_MAX) {
  if (!s || s.length <= max) return s || "";
  const c = s.slice(0, max);
  return c.slice(0, Math.max(c.lastIndexOf(" "), max * 0.6)).replace(/[,;:.\s]+$/, "") + "…";
}
const hash = (s) => createHash("sha1").update(s).digest("hex").slice(0, 20);
function contem(textoNorm, termo) {
  const pre = termo.endsWith("*");
  const base = norm(pre ? termo.slice(0, -1) : termo).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${base}${pre ? "" : "([^a-z0-9]|$)"}`).test(textoNorm);
}

// Escolhe o tema com mais palavras encontradas (empate: o de menor "ordem").
export function classificarTema(texto, temas) {
  const t = norm(texto);
  let melhor = null, max = 0;
  for (const tema of temas) {
    const n = (tema.palavras || []).filter((p) => contem(t, p)).length;
    if (n > max) { max = n; melhor = tema.slug; }
  }
  return melhor;
}
export function classificarCasa(texto) {
  const t = norm(texto);
  let melhor = "", max = 0;
  for (const [casa, termos] of CASAS) {
    const n = termos.filter((p) => contem(t, p)).length;
    if (n > max) { max = n; melhor = casa; }
  }
  return melhor;
}

// ---------- rede ----------
async function obter(url, tipo = "texto") {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 25000);
  try {
    const r = await fetch(url, { headers: { "User-Agent": UA, Accept: tipo === "json" ? "application/json" : "application/rss+xml, application/atom+xml, application/xml, text/xml, */*" }, signal: ctrl.signal, redirect: "follow" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return tipo === "json" ? await r.json() : await r.text();
  } finally { clearTimeout(t); }
}

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", textNodeName: "#t", processEntities: false, htmlEntities: false });
const txt = (v) => (v == null ? "" : typeof v === "object" ? (v["#t"] ?? v["@href"] ?? "") : String(v));
const lista = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);

export function lerFeed(xml) {
  const doc = parser.parse(xml);
  if (doc.rss?.channel) {
    return lista(doc.rss.channel.item).map((i) => ({
      titulo: limparHtml(txt(i.title)), link: txt(i.link), data: txt(i.pubDate) || txt(i["dc:date"]),
      resumo: limparHtml(txt(i.description) || txt(i["content:encoded"])),
      fonteNome: limparHtml(txt(i.source)), fonteSite: i.source?.["@url"] || "",
      imagem: i["media:content"]?.["@url"] || i["media:thumbnail"]?.["@url"] || i.enclosure?.["@url"] || "",
    }));
  }
  if (doc.feed) {
    return lista(doc.feed.entry).map((e) => {
      const links = lista(e.link);
      const alt = links.find((l) => !l["@rel"] || l["@rel"] === "alternate") || links[0] || {};
      const mg = e["media:group"] || {};
      return {
        titulo: limparHtml(txt(e.title)), link: alt["@href"] || "", data: txt(e.published) || txt(e.updated),
        resumo: limparHtml(txt(mg["media:description"]) || txt(e.summary) || txt(e.content)),
        fonteNome: limparHtml(txt(e.author?.name)), fonteSite: "",
        imagem: mg["media:thumbnail"]?.["@url"] || "",
        videoId: txt(e["yt:videoId"]),
      };
    });
  }
  throw new Error("formato de feed desconhecido");
}

const dataValida = (d) => { const x = d ? new Date(d) : null; return x && !isNaN(x) ? x : new Date(); };

// "há 3 meses" / "3 months ago" -> data aproximada
export function dataRelativa(txt = "") {
  const t = norm(txt); const m = t.match(/(\d+)\s*(segundo|minuto|hora|dia|semana|mes|ano|second|minute|hour|day|week|month|year)/);
  if (!m) return new Date();
  const n = Number(m[1]); const u = { segundo: 1, second: 1, minuto: 60, minute: 60, hora: 3600, hour: 3600, dia: 86400, day: 86400, semana: 604800, week: 604800, mes: 2592000, month: 2592000, ano: 31536000, year: 31536000 }[m[2]];
  return new Date(Date.now() - n * u * 1000);
}
export const segundos = (d = "") => String(d).split(":").reduce((a, x) => a * 60 + (Number(x) || 0), 0);
export function extrairPesquisaYoutube(html) {
  const m = html.match(/var ytInitialData = (\{.*?\});<\/script>/s) || html.match(/ytInitialData"?\]?\s*=\s*(\{.*?\});\s*(?:var |<\/script>)/s);
  if (!m) return [];
  let d; try { d = JSON.parse(m[1]); } catch { return []; }
  const out = [];
  (function andar(o) {
    if (!o || typeof o !== "object") return;
    if (o.videoRenderer) {
      const v = o.videoRenderer;
      if (v.videoId && v.lengthText) // sem duração = direto ou estreia
        out.push({ id: v.videoId, titulo: v.title?.runs?.map((r) => r.text).join("") || "", canal: v.ownerText?.runs?.[0]?.text || "", canalId: v.ownerText?.runs?.[0]?.navigationEndpoint?.browseEndpoint?.browseId || "",
          duracao: segundos(v.lengthText?.simpleText), data: dataRelativa(v.publishedTimeText?.simpleText), resumo: (v.detailedMetadataSnippets?.[0]?.snippetText?.runs || []).map((r) => r.text).join("") });
      return;
    }
    for (const k in o) andar(o[k]);
  })(d);
  return out;
}

// Palavras que mostram que um vídeo de uma pesquisa fala mesmo de monarquia.
const PALAVRAS_MONARQUIA = ["rei", "reis", "rainha", "rainhas", "monarquia", "monarquic*", "monarca*", "dinastia*", "principe*", "princesa*", "infante", "infanta", "duque*", "duquesa*", "coroa*", "realeza", "real familia", "familia real", "casa real", "regicidio", "imperador*", "imperatriz", "palacio*", "paco", "braganca", "afonso henriques", "aljubarrota", "restauracao", "royal*", "king*", "queen*", "prince*", "princess*", "monarch*", "dynasty", "palace", "crown", "coronation", "aclamacao", "d. carlos", "d. sebastiao", "d. manuel", "d. joao", "d. maria", "d. pedro", "d. duarte", "d. dinis", "d. afonso", "d. amelia", "d. luis"];
// Ruído que nunca entra (desporto com nomes de reis, etc.). Mais palavras em config.excluir de cada fonte.
const EXCLUIR = ["futebol", "golo*", "benfica", "sporting", "fc porto", "vitoria sc", "vitoria de guimaraes", "treinador", "liga portugal", "i liga", "champions"];
export const ehRuido = (texto, extra = []) => { const t = norm(texto); return [...EXCLUIR, ...extra].some((p) => contem(t, p)); };
export const falaDeMonarquia = (texto) => { const t = norm(texto); return PALAVRAS_MONARQUIA.some((p) => contem(t, p)); };

// ---------- um leitor por tipo de fonte ----------
const LEITORES = {
  async gnews(f) {
    const pt = (f.config.idioma || "pt") === "pt";
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(f.config.consulta)}` + (pt ? "&hl=pt-PT&gl=PT&ceid=PT:pt-150" : "&hl=en-GB&gl=GB&ceid=GB:en");
    const itens = lerFeed(await obter(url));
    return itens.slice(0, f.config.max || 30).map((i) => {
      let titulo = i.titulo;
      const fonte = i.fonteNome || "";
      if (fonte && titulo.endsWith(" - " + fonte)) titulo = titulo.slice(0, -(fonte.length + 3));
      let resumo = i.resumo;
      if (norm(resumo).startsWith(norm(titulo).slice(0, 40))) resumo = ""; // o Google repete o título no resumo
      return { formato: "noticia", titulo, resumo: cortar(resumo), url: i.link, data: dataValida(i.data), fonte_nome: fonte, fonte_url: i.fonteSite, chave: "t:" + hash(norm(titulo).replace(/[^a-z0-9]/g, "")) };
    });
  },
  async rss(f) {
    const itens = lerFeed(await obter(f.config.url));
    return itens.slice(0, f.config.max || 20).map((i) => ({
      formato: f.formato || "noticia", titulo: i.titulo, resumo: cortar(i.resumo), url: i.link, data: dataValida(i.data),
      fonte_nome: f.config.nomeFonte || f.nome, fonte_url: f.config.site || "", imagem: f.formato === "noticia" ? "" : i.imagem,
      chave: "t:" + hash(norm(i.titulo).replace(/[^a-z0-9]/g, "")),
    }));
  },
  async youtube(f) {
    const itens = lerFeed(await obter(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(f.config.canalId)}`));
    return itens.filter((i) => i.videoId && !/#shorts/i.test(i.titulo)).slice(0, f.config.maxVideos || 6).map((i) => ({
      formato: f.formato || "video", titulo: i.titulo, resumo: cortar(i.resumo, 400), url: `https://www.youtube.com/watch?v=${i.videoId}`, video_id: i.videoId,
      imagem: `https://i.ytimg.com/vi/${i.videoId}/hqdefault.jpg`, data: dataValida(i.data), fonte_nome: i.fonteNome || f.nome, fonte_url: `https://www.youtube.com/channel/${f.config.canalId}`,
      chave: "yt:" + i.videoId,
    }));
  },
  async ytpesquisa(f) {
    const chave = process.env.YOUTUBE_API_KEY;
    if (!chave) return LEITORES.ytbusca(f); // sem chave: usa a página de pesquisa do YouTube
    const p = new URLSearchParams({ part: "snippet", type: "video", q: f.config.consulta, maxResults: String(f.config.maxVideos || 8), key: chave, safeSearch: "strict", videoEmbeddable: "true", relevanceLanguage: f.config.idioma || "pt" });
    if (f.config.duracao && f.config.duracao !== "any") p.set("videoDuration", f.config.duracao);
    if (f.config.regiao) p.set("regionCode", f.config.regiao);
    const r = await obter("https://www.googleapis.com/youtube/v3/search?" + p, "json");
    return (r.items || []).filter((i) => i.id?.videoId).map((i) => ({
      formato: f.formato || "video", titulo: limparHtml(i.snippet.title), resumo: cortar(limparHtml(i.snippet.description), 400),
      url: `https://www.youtube.com/watch?v=${i.id.videoId}`, video_id: i.id.videoId, imagem: i.snippet.thumbnails?.high?.url || `https://i.ytimg.com/vi/${i.id.videoId}/hqdefault.jpg`,
      data: dataValida(i.snippet.publishedAt), fonte_nome: limparHtml(i.snippet.channelTitle), fonte_url: `https://www.youtube.com/channel/${i.snippet.channelId}`,
      chave: "yt:" + i.id.videoId,
    }));
  },
  // Pesquisa no YouTube sem chave: lê os resultados da página de pesquisa.
  async ytbusca(f) {
    const sp = { long: "EgQQARgC", medium: "EgQQARgD", short: "EgQQARgB" }[f.config.duracao] || "EgIQAQ%3D%3D";
    const pt = (f.config.idioma || "pt") === "pt";
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(f.config.consulta)}&sp=${sp}` + (pt ? "&hl=pt-PT&gl=PT" : "&hl=en-GB&gl=GB");
    // O YouTube corta ligações quando recebe muitos pedidos seguidos: espaça-os e tenta de novo.
    const espera = (ms) => new Promise((r) => setTimeout(r, ms));
    let html, ultimoErro;
    for (let tentativa = 0; tentativa < 3 && !html; tentativa++) {
      await espera(tentativa === 0 ? 1500 : 5000 * tentativa);
      const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 25000);
      try {
        const r = await fetch(url, { signal: ctrl.signal, headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36", "Accept-Language": pt ? "pt-PT,pt;q=0.9" : "en-GB,en;q=0.9", Cookie: "CONSENT=YES+cb; SOCS=CAI" } });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        html = await r.text();
      } catch (e) { ultimoErro = e; } finally { clearTimeout(t); }
    }
    if (!html) throw new Error("pesquisa no YouTube falhou: " + (ultimoErro?.cause?.code || ultimoErro?.message || "sem resposta"));
    const videos = extrairPesquisaYoutube(html);
    if (!videos.length) throw new Error("a pesquisa do YouTube não devolveu vídeos");
    return videos.slice(0, f.config.maxVideos || 8).map((v) => ({
      formato: f.formato === "documentario" || v.duracao >= 20 * 60 ? "documentario" : (f.formato || "video"),
      titulo: v.titulo, resumo: cortar(v.resumo, 400), url: `https://www.youtube.com/watch?v=${v.id}`, video_id: v.id,
      imagem: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`, data: v.data, duracao_seg: v.duracao || null,
      fonte_nome: v.canal, fonte_url: v.canalId ? `https://www.youtube.com/channel/${v.canalId}` : "", chave: "yt:" + v.id,
    }));
  },
  async commons(f) {
    // Avança na lista de resultados a cada recolha, para trazer imagens novas todos os dias.
    const ja = (await one("select count(*)::int n from conteudos where fonte_id=$1", [f.id])).n;
    const max = f.config.max || 5;
    const offset = ja % 300;
    const p = new URLSearchParams({ action: "query", format: "json", generator: "search", gsrnamespace: "6", gsrsearch: f.config.consulta, gsrlimit: String(max), gsroffset: String(offset), prop: "imageinfo", iiprop: "url|extmetadata|mime|size", iiurlwidth: "1280" });
    const r = await obter("https://commons.wikimedia.org/w/api.php?" + p, "json");
    const paginas = Object.values(r.query?.pages || {});
    return paginas.map((pg) => {
      const ii = pg.imageinfo?.[0] || {}; const m = ii.extmetadata || {};
      const nome = pg.title.replace(/^File:/, "").replace(/\.[a-z0-9]+$/i, "").replace(/_/g, " ");
      const descricao = cortar(limparHtml(m.ImageDescription?.value || ""), 400);
      const titulo = limparHtml(m.ObjectName?.value || "") || nome;
      const doc = f.formato === "documento";
      return {
        formato: doc ? "documento" : "foto", titulo: cortar(titulo, 200), resumo: descricao, url: ii.descriptionurl || "",
        imagem: ii.thumburl || "", ficheiro: doc ? ii.url : "", data: new Date(),
        autor: cortar(limparHtml(m.Artist?.value || ""), 160), licenca: limparHtml(m.LicenseShortName?.value || ""),
        epoca: cortar(limparHtml(m.DateTimeOriginal?.value || ""), 40),
        fonte_nome: "Wikimedia Commons", fonte_url: ii.descriptionurl || "", chave: "wc:" + pg.pageid,
      };
    });
  },
};

// ---------- recolha ----------
let aCorrer = null;
export const recolhaEmCurso = () => !!aCorrer;

export async function recolher({ motivo = "agendada", apenas = null } = {}) {
  if (aCorrer) return aCorrer;
  aCorrer = (async () => {
    const reg = await one("insert into recolhas (motivo) values ($1) returning id", [motivo]);
    const temas = await all("select slug, palavras, ordem from temas where ativo order by ordem");
    const fontes = await all("select * from fontes where ativa" + (apenas ? " and id = $1" : "") + " order by id", apenas ? [apenas] : []);
    const erros = []; let novos = 0;
    for (const f of fontes) {
      const leitor = LEITORES[f.tipo];
      if (!leitor) { erros.push({ fonte: f.id, erro: "tipo desconhecido" }); continue; }
      try {
        const res = await leitor(f);
        let n = 0;
        for (const it of res) {
          if (!it.titulo) continue;
          const texto = `${it.titulo} ${it.resumo || ""}`;
          let tema = f.tema || classificarTema(texto, temas);
          if (ehRuido(texto, f.config?.excluir || [])) continue;
          if (f.config?.filtrar && !falaDeMonarquia(texto)) continue; // pesquisas: só o que fala de monarquia
          if (!tema && f.config?.soComPalavras) continue; // canais gerais: só o que fala de monarquia
          if (f.config?.soComPalavras && !classificarTema(texto, temas)) continue;
          if (!tema) tema = it.formato === "documentario" ? "documentarios" : "monarquia-e-sociedade";
          if (it.formato === "noticia" && !f.tema) { /* já classificado */ }
          const casa = f.casa || classificarCasa(texto);
          const r = await q(
            `insert into conteudos (formato,titulo,resumo,url,video_id,ficheiro,imagem,data,fonte_nome,fonte_url,autor,licenca,epoca,tema,casa,origem,fonte_id,estado,chave,duracao_seg)
             values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'auto',$16,$17,$18,$19) on conflict (chave) do nothing`,
            [it.formato, it.titulo, it.resumo || "", it.url || "", it.video_id || "", it.ficheiro || "", it.imagem || "", it.data, it.fonte_nome || "", it.fonte_url || "", it.autor || "", it.licenca || "", it.epoca || "", tema, casa, f.id, f.publicar_auto ? "publicado" : "pendente", it.chave, it.duracao_seg || null]);
          n += r.rowCount;
        }
        novos += n;
        await q("update fontes set ultima_recolha=now(), ultimo_total=$2, ultimo_erro=null where id=$1", [f.id, n]);
      } catch (e) {
        erros.push({ fonte: f.id, erro: String(e.message || e) });
        await q("update fontes set ultima_recolha=now(), ultimo_erro=$2 where id=$1", [f.id, String(e.message || e)]);
      }
    }
    await q("update recolhas set fim=now(), novos=$2, erros=$3 where id=$1", [reg.id, novos, JSON.stringify(erros)]);
    console.log(`[recolha] ${novos} conteúdos novos, ${erros.length} fontes com erro`);
    for (const e of erros) console.log(`[recolha] erro em ${e.fonte}: ${e.erro}`);
    return { novos, erros };
  })();
  try { return await aCorrer; } finally { aCorrer = null; }
}

// Corrida direta pela linha de comandos
if (import.meta.url === `file://${process.argv[1]}`) {
  await preparar();
  const r = await recolher({ motivo: "manual (linha de comandos)", apenas: process.argv[2] || null });
  console.log(JSON.stringify(r, null, 2));
  await pool.end();
}
