// Regalis · servidor: site público, API, backoffice e agendamento da recolha diária.
import express from "express";
import multer from "multer";
import { createHmac, timingSafeEqual, randomBytes } from "node:crypto";
import { mkdirSync, existsSync, unlinkSync } from "node:fs";
import { join, dirname, extname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { q, one, all, preparar, definicoes, FORMATOS } from "./db.js";
import { recolher, recolhaEmCurso } from "./recolha.js";
import { CASAS } from "./seed/temas.js";

const AQUI = dirname(fileURLToPath(import.meta.url));
const PORTA = process.env.PORT || 3000;
const UPLOADS = process.env.UPLOAD_DIR || join(AQUI, "uploads");
mkdirSync(UPLOADS, { recursive: true });

const SENHA = process.env.ADMIN_PASSWORD || "";
const SEGREDO = process.env.SESSION_SECRET || createHmac("sha256", "regalis").update(SENHA || randomBytes(16)).digest("hex");

const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(express.json({ limit: "2mb" }));

// ---------- utilidades ----------
const horaLisboa = (d = new Date()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false }).formatToParts(d).map((x) => [x.type, x.value]));
  return { dia: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour === "24" ? "00" : p.hour}:${p.minute}`, semana: p.weekday };
};
export function idYoutube(url = "") {
  const m = String(url).match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : "";
}
const erro = (res, cod, msg) => res.status(cod).json({ erro: msg });
const assincrono = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch((e) => { console.error(e); erro(res, 500, e.message); });

// ---------- sessão do backoffice ----------
const assinar = (v) => createHmac("sha256", SEGREDO).update(v).digest("hex");
function lerCookie(req, nome) {
  const c = req.headers.cookie || "";
  const m = c.split(/;\s*/).find((x) => x.startsWith(nome + "="));
  return m ? decodeURIComponent(m.slice(nome.length + 1)) : "";
}
function sessaoValida(req) {
  const v = lerCookie(req, "regalis_sessao");
  const [exp, sig] = v.split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const a = Buffer.from(sig), b = Buffer.from(assinar(exp));
  return a.length === b.length && timingSafeEqual(a, b);
}
const exigirSessao = (req, res, next) => (sessaoValida(req) ? next() : erro(res, 401, "Sessão terminada. Entre de novo."));
const tentativas = new Map();

// ---------- acesso reservado (fase de testes) ----------
// Com a variável SITE_PASSWORD definida, o site inteiro pede uma palavra-passe.
// O backoffice (/admin) continua com a sua própria palavra-passe.
const SENHA_SITE = process.env.SITE_PASSWORD || "";
const marcaAcesso = () => assinar("acesso:" + SENHA_SITE);
const PAGINA_ACESSO = (erroMsg = "") => `<!DOCTYPE html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Acesso reservado</title>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=EB+Garamond&display=swap" rel="stylesheet">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#14234b;font:17px "EB Garamond",Georgia,serif;color:#221c15}
form{background:#f6f1e6;border:1px solid #b08d3c;padding:38px 40px;width:340px;text-align:center;display:grid;gap:14px}
svg{width:52px;height:52px;color:#b08d3c;margin:0 auto}h1{font:600 30px "Cormorant Garamond",serif;color:#14234b;margin:0;letter-spacing:.18em;text-transform:uppercase}
p{margin:0;color:#6b6258;font-style:italic}input{font:inherit;padding:10px 12px;border:1px solid #e2d8c3;border-radius:4px}
button{font:600 16px "Cormorant Garamond",serif;letter-spacing:.12em;text-transform:uppercase;background:#14234b;color:#fff;border:0;padding:11px;border-radius:4px;cursor:pointer}.e{color:#a02020;font-style:normal;min-height:1em}</style></head>
<body><form method="post" action="/acesso"><svg viewBox="0 0 64 64"><use href="/marca/coroa.svg#coroa"/></svg><h1>Acesso reservado</h1><p>O canal está em fase de testes.</p>
<input type="password" name="senha" placeholder="Palavra-passe" autofocus required><button>Entrar</button><p class="e">${erroMsg}</p></form></body></html>`;
if (SENHA_SITE) {
  app.post("/acesso", express.urlencoded({ extended: false }), (req, res) => {
    const dada = String(req.body?.senha || "");
    const ok = dada.length === SENHA_SITE.length && timingSafeEqual(Buffer.from(dada), Buffer.from(SENHA_SITE));
    if (!ok) return res.status(401).type("html").send(PAGINA_ACESSO("Palavra-passe errada."));
    res.setHeader("Set-Cookie", `regalis_acesso=${marcaAcesso()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}${req.secure ? "; Secure" : ""}`);
    res.redirect(303, "/");
  });
  app.use((req, res, next) => {
    const livre = req.path === "/saude" || req.path === "/marca/coroa.svg" || req.path.startsWith("/admin") || req.path.startsWith("/api/admin");
    if (livre || lerCookie(req, "regalis_acesso") === marcaAcesso() || sessaoValida(req)) return next();
    if (req.path.startsWith("/api/") || req.path.startsWith("/media/")) return erro(res, 401, "Acesso reservado");
    res.status(401).type("html").send(PAGINA_ACESSO());
  });
}

// ---------- uploads ----------
const TIPOS_OK = /^(image\/(jpeg|png|webp|gif|svg\+xml)|video\/(mp4|webm|quicktime)|audio\/(mpeg|mp4|ogg|wav)|application\/pdf)$/;
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS,
    filename: (req, f, cb) => {
      const base = basename(f.originalname, extname(f.originalname)).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60).toLowerCase() || "ficheiro";
      cb(null, `${Date.now().toString(36)}-${base}${extname(f.originalname).toLowerCase()}`);
    },
  }),
  limits: { fileSize: Number(process.env.UPLOAD_MAX_MB || 1024) * 1024 * 1024 },
  fileFilter: (req, f, cb) => cb(TIPOS_OK.test(f.mimetype) ? null : new Error("Tipo de ficheiro não aceite: " + f.mimetype), TIPOS_OK.test(f.mimetype)),
});
const urlMedia = (f) => (f ? "/media/" + f.filename : undefined);
function apagarMedia(caminho) {
  if (!caminho || !caminho.startsWith("/media/")) return;
  const p = join(UPLOADS, basename(caminho));
  if (existsSync(p)) try { unlinkSync(p); } catch {}
}
app.use("/media", express.static(UPLOADS, { maxAge: "7d" }));

// ================= API pública =================
const CAMPOS_PUBLICOS = "id, formato, titulo, resumo, tema, casa, epoca, data, url, video_id, ficheiro, imagem, fonte_nome, fonte_url, autor, licenca, duracao_seg, origem, destaque";

app.get("/api/site", assincrono(async (req, res) => {
  const d = await definicoes();
  const [temas, programas, anuncios, contagens] = await Promise.all([
    all("select slug, nome, descricao, cor, ordem, imagem from temas where ativo order by ordem, nome"),
    all("select id, hora, titulo, descricao, temas, casas, formatos, dias from programas where ativo order by hora"),
    all("select id, titulo, texto, link, rotulo, imagem, fundo, estilo from anuncios where ativo order by ordem, id"),
    all("select formato, count(*)::int n from conteudos where estado='publicado' group by formato"),
  ]);
  const ultima = await one("select fim from recolhas where fim is not null order by id desc limit 1");
  res.set("Cache-Control", "public, max-age=60");
  res.json({ definicoes: d, temas, casas: CASAS.map((c) => c[0]), programas, anuncios, formatos: FORMATOS, contagens: Object.fromEntries(contagens.map((c) => [c.formato, c.n])), ultimaRecolha: ultima?.fim || null, agora: horaLisboa() });
}));

function filtrosPublicos(qs, params) {
  const w = ["estado = 'publicado'"];
  const add = (sql, v) => { params.push(v); w.push(sql.replaceAll("?", "$" + params.length)); };
  if (qs.formato) add("formato = any(?)", String(qs.formato).split(","));
  if (qs.tema) add("tema = any(?)", String(qs.tema).split(","));
  if (qs.casa) add("casa = ?", qs.casa);
  if (qs.destaque) w.push("destaque");
  if (qs.origem) add("origem = ?", qs.origem);
  if (qs.video) w.push("(video_id <> '' or ficheiro ~* '\\.(mp4|webm|mov)$')");
  if (qs.dias) add("data > now() - (? || ' days')::interval", String(Number(qs.dias) || 7));
  if (qs.q) add("(titulo ilike ? or resumo ilike ? or texto ilike ?)", "%" + String(qs.q).slice(0, 80) + "%");
  return w.join(" and ");
}
app.get("/api/conteudos", assincrono(async (req, res) => {
  const params = [];
  const where = filtrosPublicos(req.query, params);
  const limite = Math.min(Number(req.query.limite) || 24, 100);
  const pagina = Math.max(Number(req.query.pagina) || 1, 1);
  const ordemFinal = { aleatorio: "random()", recentes: "data desc, id desc" }[req.query.ordem] || "destaque desc, data desc, id desc";
  const [itens, total] = await Promise.all([
    all(`select ${CAMPOS_PUBLICOS} from conteudos where ${where} order by ${ordemFinal} limit ${limite} offset ${(pagina - 1) * limite}`, params),
    one(`select count(*)::int n from conteudos where ${where}`, params),
  ]);
  res.set("Cache-Control", "public, max-age=60");
  res.json({ itens, total: total.n, pagina, limite });
}));
app.get("/api/conteudos/:id", assincrono(async (req, res) => {
  const c = await one(`select ${CAMPOS_PUBLICOS}, texto from conteudos where id=$1 and estado='publicado'`, [Number(req.params.id) || 0]);
  if (!c) return erro(res, 404, "Conteúdo não encontrado");
  res.json(c);
}));

// Lista de reprodução do programa: vídeos dos temas e formatos do programa, os mais recentes e os destaques primeiro,
// com rotação diária para não passar sempre o mesmo.
app.get("/api/emissao/:programa", assincrono(async (req, res) => {
  const p = await one("select * from programas where id=$1", [Number(req.params.programa) || 0]);
  if (!p) return erro(res, 404, "Programa não encontrado");
  const params = [p.formatos?.length ? p.formatos : ["video", "documentario"]];
  let w = "estado='publicado' and formato = any($1) and (video_id <> '' or ficheiro ~* '\\.(mp4|webm|mov)$')";
  if (p.temas?.length) { params.push(p.temas); w += ` and tema = any($${params.length})`; }
  if (p.casas?.length) { params.push(p.casas); w += ` and casa = any($${params.length})`; }
  const semente = horaLisboa().dia + p.id;
  let itens = await all(`select ${CAMPOS_PUBLICOS} from conteudos where ${w} order by destaque desc, (data > now() - interval '3 days') desc, md5(id::text || $${params.length + 1}) limit 20`, [...params, semente]);
  if (itens.length < 3) // poucos vídeos neste tema: completa com vídeos de outros temas
    itens = itens.concat(await all(`select ${CAMPOS_PUBLICOS} from conteudos where estado='publicado' and formato = any($1) and (video_id <> '' or ficheiro ~* '\\.(mp4|webm|mov)$') and not (id = any($2)) order by data desc limit 12`, [["video", "documentario"], itens.map((i) => i.id)]));
  res.set("Cache-Control", "public, max-age=120");
  res.json({ programa: p, itens });
}));

// ================= Backoffice =================
const admin = express.Router();

admin.post("/login", (req, res) => {
  if (!SENHA) return erro(res, 503, "O backoffice ainda não tem palavra-passe. Defina a variável ADMIN_PASSWORD no Railway.");
  const ip = req.ip; const t = tentativas.get(ip) || { n: 0, ate: 0 };
  if (t.ate > Date.now()) return erro(res, 429, "Demasiadas tentativas. Espere alguns minutos.");
  const dada = String(req.body?.senha || "");
  const ok = dada.length === SENHA.length && timingSafeEqual(Buffer.from(dada), Buffer.from(SENHA));
  if (!ok) {
    t.n++; if (t.n >= 5) { t.ate = Date.now() + 10 * 60 * 1000; t.n = 0; } tentativas.set(ip, t);
    return erro(res, 401, "Palavra-passe errada.");
  }
  tentativas.delete(ip);
  const exp = String(Date.now() + 1000 * 60 * 60 * 12);
  res.setHeader("Set-Cookie", `regalis_sessao=${exp}.${assinar(exp)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${60 * 60 * 12}${req.secure ? "; Secure" : ""}`);
  res.json({ ok: true });
});
admin.post("/logout", (req, res) => { res.setHeader("Set-Cookie", "regalis_sessao=; Path=/; HttpOnly; Max-Age=0"); res.json({ ok: true }); });
admin.get("/eu", (req, res) => res.json({ sessao: sessaoValida(req), configurado: !!SENHA }));

admin.use(exigirSessao);

admin.get("/resumo", assincrono(async (req, res) => {
  const [porFormato, porEstado, recolhas, fontesErro, pendentes] = await Promise.all([
    all("select formato, count(*)::int n from conteudos group by formato"),
    all("select estado, count(*)::int n from conteudos group by estado"),
    all("select * from recolhas order by id desc limit 10"),
    all("select id, nome, ultimo_erro from fontes where ativa and ultimo_erro is not null"),
    one("select count(*)::int n from conteudos where estado='pendente'"),
  ]);
  res.json({ porFormato, porEstado, recolhas, fontesErro, pendentes: pendentes.n, emCurso: recolhaEmCurso(), temChaveYoutube: !!process.env.YOUTUBE_API_KEY, agora: horaLisboa() });
}));

// ---- conteúdos ----
const CAMPOS_CONTEUDO = ["formato", "titulo", "resumo", "texto", "tema", "casa", "epoca", "data", "url", "video_id", "ficheiro", "imagem", "fonte_nome", "fonte_url", "autor", "licenca", "duracao_seg", "estado", "destaque"];
function limparConteudo(b) {
  const o = {};
  for (const k of CAMPOS_CONTEUDO) if (b[k] !== undefined) o[k] = b[k];
  if (o.destaque !== undefined) o.destaque = o.destaque === true || o.destaque === "true" || o.destaque === "on" || o.destaque === "1";
  if (o.duracao_seg !== undefined) o.duracao_seg = Number(o.duracao_seg) || null;
  if (o.tema === "") o.tema = null;
  if (o.data === "") delete o.data;
  if (o.url && !o.video_id) { const v = idYoutube(o.url); if (v) o.video_id = v; }
  if (o.video_id && o.video_id.length > 11) o.video_id = idYoutube(o.video_id) || o.video_id;
  if (o.video_id && !o.imagem && !b._manterImagem) o.imagem = `https://i.ytimg.com/vi/${o.video_id}/hqdefault.jpg`;
  return o;
}
const camposUpload = upload.fields([{ name: "ficheiro_up", maxCount: 1 }, { name: "imagem_up", maxCount: 1 }]);

admin.get("/conteudos", assincrono(async (req, res) => {
  const params = []; const w = ["true"];
  const add = (sql, v) => { params.push(v); w.push(sql.replaceAll("?", "$" + params.length)); };
  if (req.query.formato) add("formato = ?", req.query.formato);
  if (req.query.tema) add(req.query.tema === "_sem" ? "tema is null and ? = ?" : "tema = ?", req.query.tema);
  if (req.query.estado) add("estado = ?", req.query.estado);
  if (req.query.origem) add("origem = ?", req.query.origem);
  if (req.query.fonte) add("fonte_id = ?", req.query.fonte);
  if (req.query.q) add("(titulo ilike ? or resumo ilike ? or fonte_nome ilike ?)", "%" + req.query.q + "%");
  const limite = Math.min(Number(req.query.limite) || 50, 200);
  const pagina = Math.max(Number(req.query.pagina) || 1, 1);
  const where = w.join(" and ");
  const [itens, total] = await Promise.all([
    all(`select id, formato, titulo, tema, casa, estado, origem, fonte_nome, destaque, data, imagem, video_id, ficheiro from conteudos where ${where} order by criado_em desc, id desc limit ${limite} offset ${(pagina - 1) * limite}`, params),
    one(`select count(*)::int n from conteudos where ${where}`, params),
  ]);
  res.json({ itens, total: total.n, pagina, limite });
}));
admin.get("/conteudos/:id", assincrono(async (req, res) => {
  const c = await one("select * from conteudos where id=$1", [Number(req.params.id) || 0]);
  c ? res.json(c) : erro(res, 404, "Não encontrado");
}));
admin.post("/conteudos", camposUpload, assincrono(async (req, res) => {
  const o = limparConteudo(req.body);
  const f = req.files?.ficheiro_up?.[0], im = req.files?.imagem_up?.[0];
  if (f) { o.ficheiro = urlMedia(f); if (!o.imagem && /^image\//.test(f.mimetype)) o.imagem = o.ficheiro; }
  if (im) o.imagem = urlMedia(im);
  if (!o.titulo || !o.formato) return erro(res, 400, "Indique pelo menos o formato e o título.");
  const ks = Object.keys(o);
  const r = await one(`insert into conteudos (${ks.join(",")}, origem) values (${ks.map((_, i) => "$" + (i + 1)).join(",")}, 'manual') returning id`, ks.map((k) => o[k]));
  res.json({ id: r.id });
}));
admin.put("/conteudos/:id", camposUpload, assincrono(async (req, res) => {
  const id = Number(req.params.id) || 0;
  const antes = await one("select ficheiro, imagem from conteudos where id=$1", [id]);
  if (!antes) return erro(res, 404, "Não encontrado");
  const o = limparConteudo({ ...req.body, _manterImagem: true });
  const f = req.files?.ficheiro_up?.[0], im = req.files?.imagem_up?.[0];
  if (f) { apagarMedia(antes.ficheiro); o.ficheiro = urlMedia(f); if (/^image\//.test(f.mimetype) && !im && (!antes.imagem || antes.imagem === antes.ficheiro)) o.imagem = o.ficheiro; }
  if (im) { if (antes.imagem !== antes.ficheiro) apagarMedia(antes.imagem); o.imagem = urlMedia(im); }
  const ks = Object.keys(o);
  if (ks.length) await q(`update conteudos set ${ks.map((k, i) => `${k}=$${i + 2}`).join(",")}, atualizado_em=now() where id=$1`, [id, ...ks.map((k) => o[k])]);
  res.json({ ok: true });
}));
admin.delete("/conteudos/:id", assincrono(async (req, res) => {
  const c = await one("delete from conteudos where id=$1 returning ficheiro, imagem", [Number(req.params.id) || 0]);
  if (c) { apagarMedia(c.ficheiro); apagarMedia(c.imagem); }
  res.json({ ok: true });
}));
admin.post("/conteudos/acoes", assincrono(async (req, res) => {
  const ids = (req.body.ids || []).map(Number).filter(Boolean);
  const { acao, valor } = req.body;
  if (!ids.length) return erro(res, 400, "Nada selecionado");
  if (acao === "estado") await q("update conteudos set estado=$2, atualizado_em=now() where id = any($1)", [ids, valor]);
  else if (acao === "tema") await q("update conteudos set tema=$2, atualizado_em=now() where id = any($1)", [ids, valor || null]);
  else if (acao === "destaque") await q("update conteudos set destaque=$2 where id = any($1)", [ids, !!valor]);
  else if (acao === "apagar") {
    const r = await all("delete from conteudos where id = any($1) returning ficheiro, imagem", [ids]);
    r.forEach((c) => { apagarMedia(c.ficheiro); apagarMedia(c.imagem); });
  } else return erro(res, 400, "Ação desconhecida");
  res.json({ ok: true, n: ids.length });
}));

// ---- tabelas simples: temas, fontes, programas, anúncios ----
function crud(tabela, chave, campos, { ordem = chave, comImagem = false, depoisLer = (x) => x } = {}) {
  const r = express.Router();
  const ler = (b) => {
    const o = {};
    for (const [k, tipo] of Object.entries(campos)) {
      if (b[k] === undefined) continue;
      let v = b[k];
      if (tipo === "bool") v = v === true || v === "true" || v === "on" || v === "1";
      else if (tipo === "int") v = Number(v) || 0;
      else if (tipo === "lista") v = Array.isArray(v) ? v : String(v).split(",").map((s) => s.trim()).filter(Boolean);
      else if (tipo === "json") v = typeof v === "string" ? JSON.parse(v || "{}") : v;
      o[k] = v;
    }
    return o;
  };
  const mw = comImagem ? upload.single("imagem_up") : (req, res, next) => next();
  r.get("/", assincrono(async (req, res) => res.json((await all(`select * from ${tabela} order by ${ordem}`)).map(depoisLer))));
  r.post("/", mw, assincrono(async (req, res) => {
    const o = ler(req.body); if (req.file) o.imagem = urlMedia(req.file);
    const ks = Object.keys(o);
    const x = await one(`insert into ${tabela} (${ks.join(",")}) values (${ks.map((_, i) => "$" + (i + 1)).join(",")}) returning ${chave}`, ks.map((k) => o[k]));
    res.json(x);
  }));
  r.put("/:id", mw, assincrono(async (req, res) => {
    const o = ler(req.body); if (req.file) o.imagem = urlMedia(req.file);
    const ks = Object.keys(o);
    if (ks.length) await q(`update ${tabela} set ${ks.map((k, i) => `${k}=$${i + 2}`).join(",")} where ${chave}=$1`, [req.params.id, ...ks.map((k) => o[k])]);
    res.json({ ok: true });
  }));
  r.delete("/:id", assincrono(async (req, res) => { await q(`delete from ${tabela} where ${chave}=$1`, [req.params.id]); res.json({ ok: true }); }));
  return r;
}
admin.use("/temas", crud("temas", "slug", { slug: "texto", nome: "texto", descricao: "texto", cor: "texto", ordem: "int", ativo: "bool", palavras: "lista" }, { ordem: "ordem, nome", comImagem: true }));
admin.use("/fontes", crud("fontes", "id", { id: "texto", nome: "texto", tipo: "texto", formato: "texto", tema: "texto", casa: "texto", config: "json", ativa: "bool", publicar_auto: "bool" }, { ordem: "tipo, id" }));
admin.use("/programas", crud("programas", "id", { hora: "texto", titulo: "texto", descricao: "texto", temas: "lista", casas: "lista", formatos: "lista", dias: "texto", ativo: "bool" }, { ordem: "hora" }));
admin.use("/anuncios", crud("anuncios", "id", { titulo: "texto", texto: "texto", link: "texto", rotulo: "texto", fundo: "texto", estilo: "texto", ativo: "bool", ordem: "int" }, { ordem: "ordem, id", comImagem: true }));

admin.get("/definicoes", assincrono(async (req, res) => res.json(await definicoes())));
admin.put("/definicoes", assincrono(async (req, res) => {
  for (const [k, v] of Object.entries(req.body || {})) {
    if (k.startsWith("_")) continue;
    await q("insert into definicoes (chave,valor) values ($1,$2) on conflict (chave) do update set valor=excluded.valor", [k, JSON.stringify(v)]);
  }
  res.json({ ok: true });
}));
admin.post("/upload", upload.single("ficheiro"), (req, res) => (req.file ? res.json({ url: urlMedia(req.file) }) : erro(res, 400, "Sem ficheiro")));

admin.post("/recolher", assincrono(async (req, res) => {
  if (recolhaEmCurso()) return res.json({ emCurso: true });
  const apenas = req.body?.fonte || null;
  if (req.body?.esperar) return res.json(await recolher({ motivo: "backoffice", apenas }));
  recolher({ motivo: "backoffice", apenas }).catch((e) => console.error(e));
  res.json({ iniciada: true });
}));
admin.get("/recolhas", assincrono(async (req, res) => res.json(await all("select * from recolhas order by id desc limit 50"))));

app.use("/api/admin", admin);
app.use("/api", (req, res) => erro(res, 404, "Endereço da API desconhecido"));
app.use((err, req, res, next) => { console.error(err.message); erro(res, 400, err.message); });

// ---------- páginas ----------
app.use(express.static(join(AQUI, "public"), { maxAge: "10m", extensions: ["html"] }));
app.get(["/admin", "/admin/*"], (req, res) => res.sendFile(join(AQUI, "public", "admin", "index.html")));
app.get("/c/:id", (req, res) => res.sendFile(join(AQUI, "public", "index.html")));
app.get("/saude", (req, res) => res.json({ ok: true }));

// ---------- agendamento da recolha ----------
let ultimoDisparo = "";
async function verificarAgenda() {
  try {
    const d = await definicoes();
    const { dia, hm } = horaLisboa();
    const horas = Array.isArray(d.horas_recolha) && d.horas_recolha.length ? d.horas_recolha : ["06:00"];
    if (horas.includes(hm) && ultimoDisparo !== dia + hm) {
      ultimoDisparo = dia + hm;
      await recolher({ motivo: `agendada ${hm}` });
    }
  } catch (e) { console.error("[agenda]", e.message); }
}

const prep = await preparar();
app.listen(PORTA, () => console.log(`Regalis a correr na porta ${PORTA}`));
setInterval(verificarAgenda, 30 * 1000);
// Primeira recolha logo ao arrancar se a última tiver mais de 20 horas (ou nunca tiver havido)
setTimeout(async () => {
  const u = await one("select inicio, novos, erros from recolhas order by id desc limit 1").catch(() => null);
  if (u) console.log(`[arranque] última recolha ${u.inicio?.toISOString?.()}: ${u.novos} novos; erros: ${(u.erros || []).map((e) => e.fonte + " (" + e.erro + ")").join(", ") || "nenhum"}`);
  if (!u || prep.migracoes > 0 || Date.now() - new Date(u.inicio).getTime() > 20 * 3600 * 1000) recolher({ motivo: "arranque" }).catch((e) => console.error(e));
}, 5000);
