// Regalis · backoffice
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s = "") => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const P = $("#principal");

async function api(url, { metodo = "GET", corpo, form } = {}) {
  const op = { method: metodo, headers: {} };
  if (form) op.body = form;
  else if (corpo !== undefined) { op.body = JSON.stringify(corpo); op.headers["Content-Type"] = "application/json"; }
  const r = await fetch("/api/admin" + url, op);
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && !url.startsWith("/login")) { mostrarEntrar(); throw new Error(j.erro || "Sessão terminada"); }
  if (!r.ok) throw new Error(j.erro || "Erro " + r.status);
  return j;
}
// envio com barra de progresso (ficheiros grandes)
function enviar(url, metodo, form, barra) {
  return new Promise((ok, falha) => {
    const x = new XMLHttpRequest();
    x.open(metodo, "/api/admin" + url);
    x.upload.onprogress = (e) => { if (barra && e.lengthComputable) barra.style.width = Math.round((e.loaded / e.total) * 100) + "%"; };
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {} x.status < 300 ? ok(j) : falha(new Error(j.erro || "Erro " + x.status)); };
    x.onerror = () => falha(new Error("Falha de rede"));
    x.send(form);
  });
}
function aviso(msg, mau = false) {
  const a = $("#aviso"); a.textContent = msg; a.classList.toggle("mau", mau); a.classList.remove("esconder");
  clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.add("esconder"), mau ? 6000 : 3000);
}
const tentar = (fn) => async (...a) => { try { await fn(...a); } catch (e) { aviso(e.message, true); } };
const data = (d) => (d ? new Date(d).toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");

let SITE = null; // temas, casas, formatos
const FORMATOS = [["noticia", "Notícia"], ["artigo", "Artigo"], ["video", "Vídeo"], ["documentario", "Documentário"], ["foto", "Fotografia"], ["documento", "Documento"]];
const formatoNome = (f) => Object.fromEntries(FORMATOS)[f] || f;
const ESTADOS = [["publicado", "Publicado"], ["pendente", "Por aprovar"], ["rascunho", "Rascunho"], ["oculto", "Oculto"]];
const TIPOS_FONTE = {
  gnews: ["Google Notícias (pesquisa)", '{ "consulta": "\\"Casa Real\\" when:7d", "idioma": "pt" }'],
  rss: ["Feed RSS / Atom", '{ "url": "https://exemplo.pt/feed", "nomeFonte": "Exemplo" }'],
  youtube: ["Canal de YouTube", '{ "canalId": "UC...", "maxVideos": 6 }'],
  ytpesquisa: ["Pesquisa no YouTube", '{ "consulta": "documentário rei D. Carlos", "duracao": "any", "idioma": "pt", "maxVideos": 8, "filtrar": true }'],
  commons: ["Wikimedia Commons (fotos ou PDF)", '{ "consulta": "Palácio de Queluz filetype:bitmap", "max": 5 }'],
};
async function carregarSite() {
  const r = await fetch("/api/site").then((x) => x.json());
  SITE = r;
  $$("[data-nome]").forEach((e) => (e.textContent = r.definicoes.nome));
  document.title = "Backoffice · " + r.definicoes.nome;
  // temas inativos também aparecem no backoffice
  try { SITE.todosTemas = await api("/temas"); } catch { SITE.todosTemas = r.temas; }
}
const opcoesTemas = (sel, vazio = "— sem tema —") => `<option value="">${vazio}</option>` + (SITE.todosTemas || SITE.temas).map((t) => `<option value="${t.slug}" ${t.slug === sel ? "selected" : ""}>${esc(t.nome)}</option>`).join("");
const temaNome = (s) => (SITE.todosTemas || SITE.temas).find((t) => t.slug === s)?.nome || "—";

// ---------- sessão ----------
function mostrarEntrar() { $("#app").classList.add("esconder"); $("#entrar").classList.remove("esconder"); }
$("#form-entrar").onsubmit = async (e) => {
  e.preventDefault();
  $("#erro-entrar").textContent = "";
  try { await api("/login", { metodo: "POST", corpo: { senha: e.target.senha.value } }); e.target.reset(); arrancar(); }
  catch (err) { $("#erro-entrar").textContent = err.message; }
};
$("#sair").onclick = async () => { await api("/logout", { metodo: "POST" }).catch(() => {}); mostrarEntrar(); };

async function arrancar() {
  const eu = await fetch("/api/admin/eu").then((r) => r.json());
  await fetch("/api/site").then((r) => r.json()).then((r) => $$("[data-nome]").forEach((e) => (e.textContent = r.definicoes.nome))).catch(() => {});
  if (!eu.configurado) { mostrarEntrar(); $("#erro-entrar").textContent = "Falta definir a palavra-passe (variável ADMIN_PASSWORD no Railway)."; return; }
  if (!eu.sessao) return mostrarEntrar();
  $("#entrar").classList.add("esconder"); $("#app").classList.remove("esconder");
  await carregarSite();
  rota();
}

// ---------- rotas ----------
window.addEventListener("hashchange", () => rota());
function rota() {
  const [nome, qsStr] = (location.hash.slice(1) || "painel").split("?");
  const params = Object.fromEntries(new URLSearchParams(qsStr || ""));
  $$("#nav a").forEach((a) => a.classList.toggle("ativo", a.getAttribute("href") === location.hash || (!location.hash && a.getAttribute("href") === "#painel")));
  const [vista, id] = nome.split("/");
  const V = { painel, conteudos, novo: () => editar(null, params), editar: () => editar(id), temas, programacao, fontes, anuncios, definicoes, recolhas }[vista] || painel;
  P.innerHTML = `<p style="color:#999">A carregar…</p>`;
  tentar(V)(params);
  window.scrollTo(0, 0);
}

// ---------- painel ----------
async function painel() {
  const r = await api("/resumo");
  $("#n-pendentes").textContent = r.pendentes || "";
  const n = Object.fromEntries(r.porFormato.map((x) => [x.formato, x.n]));
  const ultima = r.recolhas[0];
  P.innerHTML = `
    <div class="cab"><div><h1>Painel</h1><p>Hoje, ${esc(r.agora.dia.split("-").reverse().join("/"))} · ${esc(r.agora.hm)} (Lisboa)</p></div>
      <div style="display:flex;gap:8px"><a class="b" href="/" target="_blank">Ver o site</a><a class="b principal" href="#novo">+ Novo conteúdo</a></div></div>
    <div class="cartoes">${FORMATOS.map(([f, nome]) => `<a class="cartao" href="#conteudos?formato=${f}" style="text-decoration:none"><b>${n[f] || 0}</b><span>${nome}s</span></a>`).join("")}
      <a class="cartao" href="#conteudos?estado=pendente" style="text-decoration:none"><b>${r.pendentes}</b><span>Por aprovar</span></a></div>
    <div class="painel-bloco">
      <div class="cab" style="margin:0"><div><h2 style="margin:0">Recolha automática</h2>
        <p>${ultima ? `Última: ${data(ultima.inicio)} · ${ultima.novos} conteúdos novos · ${(ultima.erros || []).length} fontes com erro` : "Ainda não houve recolhas."}${r.emCurso ? " · <b>a recolher agora…</b>" : ""}</p></div>
        <button class="b ouro" id="recolher">Recolher agora</button></div>
      ${r.fontesErro.length ? `<p style="margin-top:12px"><span class="etq erro">${r.fontesErro.length} fontes com erro</span> ${r.fontesErro.slice(0, 6).map((f) => esc(f.nome)).join(", ")}${r.fontesErro.length > 6 ? "…" : ""} · <a href="#fontes">ver fontes</a></p>` : ""}
      ${r.temChaveYoutube ? "" : `<p class="ajuda" style="margin-top:12px">As pesquisas de vídeos no YouTube estão a funcionar sem chave. Para resultados mais estáveis pode juntar uma chave gratuita da YouTube Data API na variável <code>YOUTUBE_API_KEY</code> do Railway.</p>`}
    </div>
    <div class="painel-bloco"><h2 style="margin-top:0">Atalhos</h2>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <a class="b" href="#novo?formato=video">Juntar vídeo</a><a class="b" href="#novo?formato=documentario">Juntar documentário</a><a class="b" href="#novo?formato=foto">Juntar fotografia</a>
        <a class="b" href="#novo?formato=documento">Juntar documento (PDF)</a><a class="b" href="#novo?formato=artigo">Escrever artigo</a><a class="b" href="#programacao">Mudar a grelha</a><a class="b" href="#definicoes">Nome e textos do canal</a>
      </div></div>`;
  $("#recolher").onclick = tentar(async (e) => {
    e.target.disabled = true; e.target.textContent = "A recolher… (1 a 3 minutos)";
    const x = await api("/recolher", { metodo: "POST", corpo: { esperar: true } });
    aviso(x.emCurso ? "Já está uma recolha a decorrer." : `Recolha terminada: ${x.novos} conteúdos novos.`);
    painel();
  });
}

// ---------- lista de conteúdos ----------
async function conteudos(params) {
  const f = { formato: "", tema: "", estado: "", origem: "", q: "", pagina: 1, ...params };
  const r = await api("/conteudos?" + new URLSearchParams(Object.entries(f).filter(([, v]) => v)));
  const titulo = f.formato ? formatoNome(f.formato) + "s" : f.estado === "pendente" ? "Por aprovar" : "Todos os conteúdos";
  P.innerHTML = `
    <div class="cab"><div><h1>${titulo}</h1><p>${r.total} conteúdos</p></div><a class="b principal" href="#novo${f.formato ? "?formato=" + f.formato : ""}">+ Novo</a></div>
    <form class="barra" id="filtros">
      <input type="search" name="q" placeholder="Procurar título ou fonte…" value="${esc(f.q)}">
      <select name="formato"><option value="">Todos os formatos</option>${FORMATOS.map(([k, v]) => `<option value="${k}" ${k === f.formato ? "selected" : ""}>${v}</option>`).join("")}</select>
      <select name="tema">${opcoesTemas(f.tema, "Todos os temas")}<option value="_sem" ${f.tema === "_sem" ? "selected" : ""}>Sem tema</option></select>
      <select name="estado"><option value="">Todos os estados</option>${ESTADOS.map(([k, v]) => `<option value="${k}" ${k === f.estado ? "selected" : ""}>${v}</option>`).join("")}</select>
      <select name="origem"><option value="">Manual e automático</option><option value="manual" ${f.origem === "manual" ? "selected" : ""}>Só os nossos (manual)</option><option value="auto" ${f.origem === "auto" ? "selected" : ""}>Só recolha automática</option></select>
      <button class="b">Filtrar</button>
    </form>
    <div class="acoes-massa esconder" id="massa"><b id="n-sel"></b>
      <button class="b pequeno" data-acao="estado" data-valor="publicado">Publicar</button>
      <button class="b pequeno" data-acao="estado" data-valor="oculto">Ocultar</button>
      <button class="b pequeno" data-acao="destaque" data-valor="1">Destacar</button>
      <button class="b pequeno" data-acao="destaque" data-valor="">Tirar destaque</button>
      <select id="massa-tema">${opcoesTemas("", "Mudar tema para…")}</select>
      <button class="b pequeno perigo" data-acao="apagar">Apagar</button>
    </div>
    <table class="tabela"><thead><tr><th><input type="checkbox" id="todos"></th><th></th><th>Título</th><th>Formato</th><th class="ocultar-movel">Tema</th><th>Estado</th><th class="ocultar-movel">Origem</th><th class="ocultar-movel">Data</th><th></th></tr></thead>
    <tbody>${r.itens.map((c) => `<tr data-id="${c.id}">
      <td><input type="checkbox" class="sel" value="${c.id}"></td>
      <td>${c.imagem ? `<img class="mini" src="${esc(c.imagem)}" loading="lazy" alt="">` : ""}</td>
      <td><a class="tit" href="#editar/${c.id}">${c.destaque ? "★ " : ""}${esc(c.titulo)}</a>${c.fonte_nome ? `<div style="color:#888;font-size:12px">${esc(c.fonte_nome)}</div>` : ""}</td>
      <td>${formatoNome(c.formato)}</td><td class="ocultar-movel">${esc(temaNome(c.tema))}${c.casa ? `<div style="color:#888;font-size:12px">${esc(c.casa)}</div>` : ""}</td>
      <td><span class="etq ${c.estado}">${esc(Object.fromEntries(ESTADOS)[c.estado] || c.estado)}</span></td>
      <td class="ocultar-movel"><span class="etq ${c.origem}">${c.origem === "auto" ? "Automático" : "Manual"}</span></td>
      <td class="ocultar-movel" style="white-space:nowrap">${data(c.data)}</td>
      <td style="white-space:nowrap"><button class="b pequeno" data-alternar="${c.id}" data-estado="${c.estado}">${c.estado === "publicado" ? "Ocultar" : "Publicar"}</button></td></tr>`).join("") || `<tr><td colspan="9" style="text-align:center;color:#999;padding:30px">Nada encontrado.</td></tr>`}</tbody></table>
    <div class="paginas">${f.pagina > 1 ? `<a class="b" href="${ligacao({ ...f, pagina: +f.pagina - 1 })}">← Anterior</a>` : ""}<span>Página ${f.pagina} de ${Math.max(1, Math.ceil(r.total / r.limite))}</span>${f.pagina * r.limite < r.total ? `<a class="b" href="${ligacao({ ...f, pagina: +f.pagina + 1 })}">Seguinte →</a>` : ""}</div>`;
  $("#filtros").onsubmit = (e) => { e.preventDefault(); location.hash = ligacao(Object.fromEntries(new FormData(e.target))); };
  $$("#filtros select").forEach((s) => (s.onchange = () => $("#filtros").requestSubmit()));
  const selecionados = () => $$(".sel:checked").map((x) => Number(x.value));
  const atualizarMassa = () => { const n = selecionados().length; $("#massa").classList.toggle("esconder", !n); $("#n-sel").textContent = `${n} selecionados`; };
  $("#todos").onchange = (e) => { $$(".sel").forEach((x) => (x.checked = e.target.checked)); atualizarMassa(); };
  $$(".sel").forEach((x) => (x.onchange = atualizarMassa));
  const massa = tentar(async (acao, valor) => {
    const ids = selecionados();
    if (acao === "apagar" && !confirm(`Apagar ${ids.length} conteúdos? Não dá para desfazer.`)) return;
    await api("/conteudos/acoes", { metodo: "POST", corpo: { ids, acao, valor } });
    aviso("Feito."); rota();
  });
  $$("#massa [data-acao]").forEach((b) => (b.onclick = () => massa(b.dataset.acao, b.dataset.valor)));
  $("#massa-tema").onchange = (e) => e.target.value && massa("tema", e.target.value);
  $$("[data-alternar]").forEach((b) => (b.onclick = tentar(async () => {
    await api("/conteudos/acoes", { metodo: "POST", corpo: { ids: [Number(b.dataset.alternar)], acao: "estado", valor: b.dataset.estado === "publicado" ? "oculto" : "publicado" } });
    rota();
  })));
}
function ligacao(f) {
  const { formato, tema, estado, origem, q, pagina } = f;
  const s = new URLSearchParams(Object.entries({ formato, tema, estado, origem, q, pagina: pagina > 1 ? pagina : "" }).filter(([, v]) => v));
  return "#conteudos" + (s.toString() ? "?" + s : "");
}

// ---------- criar / editar conteúdo ----------
const AJUDA_FORMATO = {
  video: "Cole o link do YouTube (o vídeo e a imagem aparecem sozinhos) ou carregue um ficheiro de vídeo MP4.",
  documentario: "Igual ao vídeo: link do YouTube ou ficheiro MP4. Os documentários passam no programa «Grande Documentário».",
  foto: "Carregue a fotografia (JPG, PNG ou WebP). Indique o autor e a licença quando não for vossa.",
  documento: "Carregue o PDF. Pode juntar uma imagem de capa.",
  artigo: "Texto próprio. Use uma linha em branco entre parágrafos e «## » no início de uma linha para um subtítulo.",
  noticia: "Uma notícia com link para o artigo original.",
};
async function editar(id, params = {}) {
  const c = id ? await api("/conteudos/" + id) : { formato: params.formato || "video", estado: "publicado", destaque: false };
  const casas = SITE.casas || [];
  P.innerHTML = `
    <div class="cab"><div><h1>${id ? "Editar conteúdo" : "Novo conteúdo"}</h1>${id ? `<p>${c.origem === "auto" ? "Recolhido automaticamente de " + esc(c.fonte_nome || c.fonte_id) : "Conteúdo próprio"} · criado ${data(c.criado_em)}</p>` : ""}</div>
      ${id && c.estado === "publicado" ? `<a class="b" href="/c/${id}" target="_blank">Ver no site</a>` : ""}</div>
    <form class="ficha" id="ficha">
      <div class="largo"><label>Formato</label><div class="formatos">${FORMATOS.map(([k, v]) => `<label><input type="radio" name="formato" value="${k}" ${k === c.formato ? "checked" : ""}> ${v}</label>`).join("")}</div></div>
      <p class="ajuda" id="ajuda-formato"></p>
      <label class="largo">Título<input name="titulo" required value="${esc(c.titulo)}"></label>
      <label class="largo">Resumo <small>uma ou duas frases, aparece nos cartões</small><textarea name="resumo">${esc(c.resumo)}</textarea></label>
      <label class="largo campo" data-para="artigo documentario video documento foto">Texto <small>opcional nos vídeos e fotos</small><textarea name="texto" class="longo">${esc(c.texto)}</textarea></label>
      <label>Tema<select name="tema">${opcoesTemas(c.tema)}</select></label>
      <label>Casa real / país<input name="casa" list="lista-casas" value="${esc(c.casa)}" placeholder="Portugal"><datalist id="lista-casas">${casas.map((x) => `<option value="${esc(x)}">`).join("")}</datalist></label>
      <label>Época <small>ex.: 1908, Séc. XVI, Atualidade</small><input name="epoca" value="${esc(c.epoca)}"></label>
      <label>Data<input type="datetime-local" name="data" value="${c.data ? new Date(new Date(c.data).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ""}"></label>
      <label class="largo campo" data-para="video documentario noticia artigo foto documento">Link <small>do YouTube ou da página original</small><input name="url" value="${esc(c.url)}" placeholder="https://www.youtube.com/watch?v=…"></label>
      <div class="largo" id="previa-video"></div>
      <label class="campo" data-para="video documentario foto documento">Ficheiro <small id="tipo-ficheiro"></small><input type="file" name="ficheiro_up"><div class="progresso"><div id="barra"></div></div>${c.ficheiro ? `<small>Atual: <a href="${esc(c.ficheiro)}" target="_blank">${esc(c.ficheiro.split("/").pop())}</a></small>` : ""}</label>
      <label>Imagem / capa <small>opcional nos vídeos do YouTube</small><input type="file" name="imagem_up" accept="image/*">${c.imagem ? `<img class="previa" src="${esc(c.imagem)}" alt="">` : ""}</label>
      <label class="campo" data-para="video documentario">Duração <small>em minutos</small><input type="number" step="1" min="0" name="duracao_min" value="${c.duracao_seg ? Math.round(c.duracao_seg / 60) : ""}"></label>
      <label>Autor<input name="autor" value="${esc(c.autor)}"></label>
      <label>Licença / direitos<input name="licenca" value="${esc(c.licenca)}" placeholder="© Regalis, CC BY-SA 4.0, Domínio público…"></label>
      <label>Fonte (nome)<input name="fonte_nome" value="${esc(c.fonte_nome)}"></label>
      <label>Fonte (link)<input name="fonte_url" value="${esc(c.fonte_url)}"></label>
      <label>Estado<select name="estado">${ESTADOS.map(([k, v]) => `<option value="${k}" ${k === c.estado ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      <label class="linha-check" style="align-self:end"><input type="checkbox" name="destaque" ${c.destaque ? "checked" : ""}> Em destaque (aparece primeiro e passa primeiro na emissão)</label>
      <div class="rodape-form">${id ? `<button type="button" class="b perigo" id="apagar">Apagar</button>` : "<span></span>"}<div style="display:flex;gap:8px"><a class="b" href="#conteudos">Cancelar</a><button class="b principal" id="gravar">${id ? "Gravar alterações" : "Criar conteúdo"}</button></div></div>
    </form>`;
  const ficha = $("#ficha");
  const ajustar = () => {
    const fm = ficha.formato.value;
    $("#ajuda-formato").textContent = AJUDA_FORMATO[fm] || "";
    $$(".campo", ficha).forEach((el) => el.classList.toggle("esconder", !el.dataset.para.split(" ").includes(fm)));
    const inp = ficha.ficheiro_up;
    inp.accept = { video: "video/*", documentario: "video/*", foto: "image/*", documento: "application/pdf" }[fm] || "";
    $("#tipo-ficheiro").textContent = { video: "MP4 ou WebM", documentario: "MP4 ou WebM", foto: "JPG, PNG, WebP", documento: "PDF" }[fm] || "";
  };
  const previa = () => {
    const m = ficha.url.value.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/);
    $("#previa-video").innerHTML = m ? `<iframe class="previa-video" src="https://www.youtube-nocookie.com/embed/${m[1]}" allowfullscreen></iframe>` : "";
  };
  ficha.addEventListener("change", (e) => e.target.name === "formato" && ajustar());
  ficha.url.addEventListener("input", previa);
  ajustar(); previa();
  ficha.onsubmit = tentar(async (e) => {
    e.preventDefault();
    const fd = new FormData(ficha);
    fd.set("destaque", ficha.destaque.checked ? "true" : "false");
    const min = fd.get("duracao_min"); fd.delete("duracao_min"); if (min) fd.set("duracao_seg", String(Math.round(min * 60)));
    if (fd.get("data")) fd.set("data", new Date(fd.get("data")).toISOString());
    if (!ficha.ficheiro_up.files.length) fd.delete("ficheiro_up");
    if (!ficha.imagem_up.files.length) fd.delete("imagem_up");
    if (!id && c.video_id === undefined) { /* novo */ }
    $("#gravar").disabled = true; $("#gravar").textContent = "A gravar…";
    try {
      const r = await enviar(id ? "/conteudos/" + id : "/conteudos", id ? "PUT" : "POST", fd, $("#barra"));
      aviso("Gravado.");
      location.hash = "#editar/" + (id || r.id);
      if (id) rota();
    } finally { $("#gravar").disabled = false; }
  });
  if (id) $("#apagar").onclick = tentar(async () => { if (!confirm("Apagar este conteúdo? Não dá para desfazer.")) return; await api("/conteudos/" + id, { metodo: "DELETE" }); aviso("Apagado."); location.hash = "#conteudos"; });
}

// ---------- temas ----------
async function temas() {
  const lista = await api("/temas");
  SITE.todosTemas = lista;
  P.innerHTML = `
    <div class="cab"><div><h1>Temas</h1><p>Os temas organizam os conteúdos e aparecem no site como programas. As palavras-chave servem para arrumar automaticamente o que é recolhido.</p></div><button class="b principal" id="novo-tema">+ Novo tema</button></div>
    <div id="ficha-tema"></div>
    <table class="tabela"><thead><tr><th>Ordem</th><th></th><th>Nome</th><th>Descrição</th><th>Ativo</th><th></th></tr></thead><tbody>
    ${lista.map((t) => `<tr><td>${t.ordem}</td><td><span class="cor" style="background:${esc(t.cor)}"></span></td><td><b>${esc(t.nome)}</b><div style="color:#888;font-size:12px">${esc(t.slug)}</div></td><td style="max-width:420px">${esc(t.descricao)}</td><td>${t.ativo ? "Sim" : "Não"}</td><td><button class="b pequeno" data-editar="${esc(t.slug)}">Editar</button> <a class="b pequeno" href="#conteudos?tema=${esc(t.slug)}">Conteúdos</a></td></tr>`).join("")}
    </tbody></table>`;
  const ficha = (t) => {
    const novo = !t; t = t || { ativo: true, cor: "#14234b", ordem: lista.length + 1, palavras: [] };
    $("#ficha-tema").innerHTML = `<form class="ficha" id="ft" style="margin-bottom:18px">
      <label>Nome<input name="nome" required value="${esc(t.nome)}"></label>
      <label>Identificador <small>sem espaços nem acentos</small><input name="slug" required pattern="[a-z0-9-]+" value="${esc(t.slug)}" ${novo ? "" : "readonly"}></label>
      <label class="largo">Descrição<textarea name="descricao">${esc(t.descricao)}</textarea></label>
      <label>Cor<input type="color" name="cor" value="${esc(t.cor)}"></label>
      <label>Ordem<input type="number" name="ordem" value="${t.ordem}"></label>
      <label class="largo">Palavras-chave <small>separadas por vírgulas; termine com * para apanhar o resto da palavra (ex.: coroa*)</small><textarea name="palavras" class="codigo">${esc((t.palavras || []).join(", "))}</textarea></label>
      <label class="linha-check"><input type="checkbox" name="ativo" ${t.ativo ? "checked" : ""}> Ativo (aparece no site)</label>
      <div class="rodape-form">${novo ? "<span></span>" : `<button type="button" class="b perigo" id="apagar-tema">Apagar tema</button>`}<div style="display:flex;gap:8px"><button type="button" class="b" id="cancelar">Cancelar</button><button class="b principal">Gravar</button></div></div></form>`;
    const f = $("#ft");
    if (novo) f.nome.oninput = () => (f.slug.value = f.nome.value.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
    $("#cancelar").onclick = () => ($("#ficha-tema").innerHTML = "");
    f.onsubmit = tentar(async (e) => {
      e.preventDefault();
      const corpo = { ...Object.fromEntries(new FormData(f)), ativo: f.ativo.checked, palavras: f.palavras.value.split(",").map((s) => s.trim()).filter(Boolean) };
      await api(novo ? "/temas" : "/temas/" + t.slug, { metodo: novo ? "POST" : "PUT", corpo });
      aviso("Tema gravado."); temas();
    });
    if (!novo) $("#apagar-tema").onclick = tentar(async () => { if (!confirm("Apagar o tema? Os conteúdos ficam sem tema.")) return; await api("/temas/" + t.slug, { metodo: "DELETE" }); temas(); });
    f.scrollIntoView({ behavior: "smooth" });
  };
  $("#novo-tema").onclick = () => ficha(null);
  $$("[data-editar]").forEach((b) => (b.onclick = () => ficha(lista.find((t) => t.slug === b.dataset.editar))));
}

// ---------- programação ----------
const DIAS = [["todos", "Todos os dias"], ["semana", "Segunda a sexta"], ["fimdesemana", "Sábado e domingo"]];
async function programacao() {
  const lista = await api("/programas");
  const ordem = (h) => ((+h.slice(0, 2) * 60 + +h.slice(3)) - 420 + 1440) % 1440;
  lista.sort((a, b) => ordem(a.hora) - ordem(b.hora));
  P.innerHTML = `
    <div class="cab"><div><h1>Programação</h1><p>A grelha «Hoje na ${esc(SITE.definicoes.nome)}». O dia de emissão começa às 07:00. Cada programa passa os vídeos dos temas e casas reais escolhidos.</p></div><button class="b principal" id="novo-prog">+ Novo programa</button></div>
    <div id="ficha-prog"></div>
    <table class="tabela"><thead><tr><th>Hora</th><th>Programa</th><th>Temas</th><th>Casas reais</th><th>Formatos</th><th>Dias</th><th></th></tr></thead><tbody>
    ${lista.map((p) => `<tr style="${p.ativo ? "" : "opacity:.5"}"><td><b>${esc(p.hora)}</b></td><td><b>${esc(p.titulo)}</b><div style="color:#888;font-size:12px">${esc(p.descricao)}</div></td><td>${p.temas?.length ? p.temas.map((t) => esc(temaNome(t))).join(", ") : "Todos"}</td><td>${p.casas?.length ? p.casas.map(esc).join(", ") : "Todas"}</td><td>${(p.formatos || []).map(formatoNome).join(", ")}</td><td>${esc(Object.fromEntries(DIAS)[p.dias] || p.dias)}</td><td><button class="b pequeno" data-editar="${p.id}">Editar</button></td></tr>`).join("")}
    </tbody></table>`;
  const ficha = (p) => {
    const novo = !p; p = p || { hora: "12:00", ativo: true, temas: [], casas: [], formatos: ["video"], dias: "todos" };
    const chips = (nome, opcoes, sel) => `<div class="chips">${opcoes.map(([v, t]) => `<label><input type="checkbox" name="${nome}" value="${esc(v)}" ${sel?.includes(v) ? "checked" : ""}> ${esc(t)}</label>`).join("")}</div>`;
    $("#ficha-prog").innerHTML = `<form class="ficha" id="fp" style="margin-bottom:18px">
      <label>Hora de início<input type="time" name="hora" required value="${esc(p.hora)}"></label>
      <label>Dias<select name="dias">${DIAS.map(([k, v]) => `<option value="${k}" ${k === p.dias ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      <label class="largo">Título<input name="titulo" required value="${esc(p.titulo)}"></label>
      <label class="largo">Descrição<input name="descricao" value="${esc(p.descricao)}"></label>
      <div class="largo"><label>Temas <small>nenhum marcado = todos</small></label>${chips("temas", (SITE.todosTemas || SITE.temas).map((t) => [t.slug, t.nome]), p.temas)}</div>
      <div class="largo"><label>Casas reais <small>nenhuma marcada = todas</small></label>${chips("casas", (SITE.casas || []).map((c) => [c, c]), p.casas)}</div>
      <div class="largo"><label>Formatos</label>${chips("formatos", [["video", "Vídeos"], ["documentario", "Documentários"]], p.formatos)}</div>
      <label class="linha-check"><input type="checkbox" name="ativo" ${p.ativo ? "checked" : ""}> Ativo</label>
      <div class="rodape-form">${novo ? "<span></span>" : `<button type="button" class="b perigo" id="apagar-prog">Apagar</button>`}<div style="display:flex;gap:8px"><button type="button" class="b" id="cancelar">Cancelar</button><button class="b principal">Gravar</button></div></div></form>`;
    const f = $("#fp");
    $("#cancelar").onclick = () => ($("#ficha-prog").innerHTML = "");
    f.onsubmit = tentar(async (e) => {
      e.preventDefault();
      const fd = new FormData(f);
      const corpo = { hora: fd.get("hora"), dias: fd.get("dias"), titulo: fd.get("titulo"), descricao: fd.get("descricao"), temas: fd.getAll("temas"), casas: fd.getAll("casas"), formatos: fd.getAll("formatos"), ativo: f.ativo.checked };
      if (!corpo.formatos.length) corpo.formatos = ["video"];
      await api(novo ? "/programas" : "/programas/" + p.id, { metodo: novo ? "POST" : "PUT", corpo });
      aviso("Programa gravado."); programacao();
    });
    if (!novo) $("#apagar-prog").onclick = tentar(async () => { if (!confirm("Apagar este programa da grelha?")) return; await api("/programas/" + p.id, { metodo: "DELETE" }); programacao(); });
    f.scrollIntoView({ behavior: "smooth" });
  };
  $("#novo-prog").onclick = () => ficha(null);
  $$("[data-editar]").forEach((b) => (b.onclick = () => ficha(lista.find((p) => p.id == b.dataset.editar))));
}

// ---------- fontes ----------
async function fontes() {
  const lista = await api("/fontes");
  P.innerHTML = `
    <div class="cab"><div><h1>Fontes de recolha</h1><p>De onde vem a informação recolhida automaticamente (às ${esc((SITE.definicoes.horas_recolha || []).join(" e "))}, hora de Lisboa).</p></div>
      <div style="display:flex;gap:8px"><button class="b ouro" id="recolher-tudo">Recolher tudo agora</button><button class="b principal" id="nova-fonte">+ Nova fonte</button></div></div>
    <div id="ficha-fonte"></div>
    <table class="tabela"><thead><tr><th>Ativa</th><th>Fonte</th><th>Tipo</th><th class="ocultar-movel">Formato · tema</th><th class="ocultar-movel">Última recolha</th><th>Novos</th><th></th></tr></thead><tbody>
    ${lista.map((f) => `<tr style="${f.ativa ? "" : "opacity:.55"}"><td><input type="checkbox" data-ativa="${esc(f.id)}" ${f.ativa ? "checked" : ""}></td>
      <td><b>${esc(f.nome)}</b>${f.ultimo_erro ? `<div><span class="etq erro" title="${esc(f.ultimo_erro)}">Erro: ${esc(f.ultimo_erro.slice(0, 70))}</span></div>` : ""}</td>
      <td>${esc(TIPOS_FONTE[f.tipo]?.[0] || f.tipo)}</td><td class="ocultar-movel">${formatoNome(f.formato)} · ${esc(f.tema ? temaNome(f.tema) : "automático")}${f.casa ? " · " + esc(f.casa) : ""}</td>
      <td class="ocultar-movel">${data(f.ultima_recolha)}</td><td>${f.ultimo_total ?? "—"}</td>
      <td style="white-space:nowrap"><button class="b pequeno" data-recolher="${esc(f.id)}">Recolher</button> <button class="b pequeno" data-editar="${esc(f.id)}">Editar</button> <a class="b pequeno" href="#conteudos?q=&origem=auto&fonte=${esc(f.id)}">Ver</a></td></tr>`).join("")}
    </tbody></table>`;
  $$("[data-ativa]").forEach((c) => (c.onchange = tentar(async () => { await api("/fontes/" + c.dataset.ativa, { metodo: "PUT", corpo: { ativa: c.checked } }); aviso(c.checked ? "Fonte ligada." : "Fonte desligada."); })));
  $$("[data-recolher]").forEach((b) => (b.onclick = tentar(async () => {
    b.disabled = true; b.textContent = "…";
    const r = await api("/recolher", { metodo: "POST", corpo: { fonte: b.dataset.recolher, esperar: true } });
    aviso(r.emCurso ? "Há uma recolha a decorrer, tente daqui a pouco." : r.erros?.length ? "Erro: " + r.erros[0].erro : `${r.novos} conteúdos novos.`, !!r.erros?.length);
    fontes();
  })));
  $("#recolher-tudo").onclick = tentar(async (e) => {
    e.target.disabled = true; e.target.textContent = "A recolher… (1 a 3 minutos)";
    const r = await api("/recolher", { metodo: "POST", corpo: { esperar: true } });
    aviso(r.emCurso ? "Já está uma recolha a decorrer." : `Recolha terminada: ${r.novos} conteúdos novos.`); fontes();
  });
  const ficha = (f) => {
    const nova = !f; f = f || { tipo: "gnews", formato: "noticia", ativa: true, publicar_auto: true, config: JSON.parse(TIPOS_FONTE.gnews[1]) };
    $("#ficha-fonte").innerHTML = `<form class="ficha" id="ff" style="margin-bottom:18px">
      <label>Nome<input name="nome" required value="${esc(f.nome)}"></label>
      <label>Identificador<input name="id" required pattern="[a-z0-9-]+" value="${esc(f.id)}" ${nova ? "" : "readonly"}></label>
      <label>Tipo<select name="tipo">${Object.entries(TIPOS_FONTE).map(([k, [n]]) => `<option value="${k}" ${k === f.tipo ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <label>Formato dos conteúdos<select name="formato">${FORMATOS.map(([k, v]) => `<option value="${k}" ${k === f.formato ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      <label>Tema<select name="tema">${opcoesTemas(f.tema, "Automático (pelas palavras-chave)")}</select></label>
      <label>Casa real<input name="casa" list="casas-f" value="${esc(f.casa)}" placeholder="Automático"><datalist id="casas-f">${(SITE.casas || []).map((c) => `<option value="${esc(c)}">`).join("")}</datalist></label>
      <label class="largo">Configuração <small id="exemplo-config"></small><textarea name="config" class="codigo">${esc(JSON.stringify(f.config, null, 2))}</textarea></label>
      <label class="linha-check"><input type="checkbox" name="ativa" ${f.ativa ? "checked" : ""}> Ativa</label>
      <label class="linha-check"><input type="checkbox" name="publicar_auto" ${f.publicar_auto ? "checked" : ""}> Publicar logo (se desligado, fica «Por aprovar»)</label>
      <div class="rodape-form">${nova ? "<span></span>" : `<button type="button" class="b perigo" id="apagar-fonte">Apagar fonte</button>`}<div style="display:flex;gap:8px"><button type="button" class="b" id="cancelar">Cancelar</button><button class="b principal">Gravar</button></div></div></form>`;
    const fm = $("#ff");
    const ex = () => ($("#exemplo-config").textContent = "Exemplo: " + TIPOS_FONTE[fm.tipo.value][1]);
    fm.tipo.onchange = () => { ex(); if (nova) fm.config.value = JSON.stringify(JSON.parse(TIPOS_FONTE[fm.tipo.value][1]), null, 2); };
    ex();
    $("#cancelar").onclick = () => ($("#ficha-fonte").innerHTML = "");
    fm.onsubmit = tentar(async (e) => {
      e.preventDefault();
      let config; try { config = JSON.parse(fm.config.value || "{}"); } catch { throw new Error("A configuração não é JSON válido."); }
      const corpo = { ...Object.fromEntries(new FormData(fm)), config, ativa: fm.ativa.checked, publicar_auto: fm.publicar_auto.checked };
      await api(nova ? "/fontes" : "/fontes/" + f.id, { metodo: nova ? "POST" : "PUT", corpo });
      aviso("Fonte gravada."); fontes();
    });
    if (!nova) $("#apagar-fonte").onclick = tentar(async () => { if (!confirm("Apagar esta fonte? Os conteúdos já recolhidos ficam.")) return; await api("/fontes/" + f.id, { metodo: "DELETE" }); fontes(); });
    fm.scrollIntoView({ behavior: "smooth" });
  };
  $("#nova-fonte").onclick = () => ficha(null);
  $$("[data-editar]").forEach((b) => (b.onclick = () => ficha(lista.find((f) => f.id === b.dataset.editar))));
}

// ---------- anúncios ----------
async function anuncios() {
  const lista = await api("/anuncios");
  P.innerHTML = `
    <div class="cab"><div><h1>Anúncios</h1><p>O carrossel de publicidade por baixo da emissão. Os anúncios passam por ordem, de 7 em 7 segundos.</p></div><button class="b principal" id="novo-an">+ Novo anúncio</button></div>
    <div id="ficha-an"></div>
    <table class="tabela"><thead><tr><th>Ordem</th><th></th><th>Anúncio</th><th>Link</th><th>Ativo</th><th></th></tr></thead><tbody>
    ${lista.map((a) => `<tr><td>${a.ordem}</td><td>${a.imagem ? `<img class="mini" src="${esc(a.imagem)}" alt="">` : ""}</td><td><b>${esc(a.titulo)}</b><div style="color:#888">${esc(a.texto)}</div></td><td>${esc(a.link)}</td><td>${a.ativo ? "Sim" : "Não"}</td><td><button class="b pequeno" data-editar="${a.id}">Editar</button></td></tr>`).join("")}
    </tbody></table>`;
  const ficha = (a) => {
    const novo = !a; a = a || { ativo: true, ordem: lista.length + 1 };
    $("#ficha-an").innerHTML = `<form class="ficha" id="fa" style="margin-bottom:18px">
      <label class="largo">Título<input name="titulo" required value="${esc(a.titulo)}"></label>
      <label class="largo">Texto<input name="texto" value="${esc(a.texto)}"></label>
      <label>Link<input name="link" value="${esc(a.link)}" placeholder="https://…"></label>
      <label>Texto do link<input name="rotulo" value="${esc(a.rotulo)}" placeholder="Saber mais"></label>
      <label>Imagem / logótipo<input type="file" name="imagem_up" accept="image/*"></label>
      <label>Ordem<input type="number" name="ordem" value="${a.ordem}"></label>
      <label>Estilo<select name="estilo">${[["imagem", "Imagem grande à direita"], ["logo", "Logótipo à esquerda"], ["texto", "Só texto"]].map(([k, v]) => `<option value="${k}" ${k === a.estilo ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      <label>Fundo <small>cor ou gradiente CSS, ex.: #080e21</small><input name="fundo" value="${esc(a.fundo)}" placeholder="#14234b"></label>
      ${a.imagem ? `<div class="largo"><img class="previa" src="${esc(a.imagem)}" alt=""></div>` : ""}
      <label class="linha-check"><input type="checkbox" name="ativo" ${a.ativo ? "checked" : ""}> Ativo</label>
      <div class="rodape-form">${novo ? "<span></span>" : `<button type="button" class="b perigo" id="apagar-an">Apagar</button>`}<div style="display:flex;gap:8px"><button type="button" class="b" id="cancelar">Cancelar</button><button class="b principal">Gravar</button></div></div></form>`;
    const f = $("#fa");
    $("#cancelar").onclick = () => ($("#ficha-an").innerHTML = "");
    f.onsubmit = tentar(async (e) => {
      e.preventDefault();
      const fd = new FormData(f); fd.set("ativo", f.ativo.checked ? "true" : "false");
      if (!f.imagem_up.files.length) fd.delete("imagem_up");
      await enviar(novo ? "/anuncios" : "/anuncios/" + a.id, novo ? "POST" : "PUT", fd);
      aviso("Anúncio gravado."); anuncios();
    });
    if (!novo) $("#apagar-an").onclick = tentar(async () => { if (!confirm("Apagar este anúncio?")) return; await api("/anuncios/" + a.id, { metodo: "DELETE" }); anuncios(); });
  };
  $("#novo-an").onclick = () => ficha(null);
  $$("[data-editar]").forEach((b) => (b.onclick = () => ficha(lista.find((a) => a.id == b.dataset.editar))));
}

// ---------- definições ----------
async function definicoes() {
  const d = await api("/definicoes");
  P.innerHTML = `
    <div class="cab"><div><h1>Definições do canal</h1><p>Nome, textos, contactos, cores e horas da recolha automática.</p></div></div>
    <form class="ficha" id="fd">
      <label>Nome do canal<input name="nome" required value="${esc(d.nome)}"></label>
      <label>Sufixo do logótipo <small>ex.: .tv (pode ficar vazio)</small><input name="sufixo" value="${esc(d.sufixo)}"></label>
      <label class="largo">Slogan<input name="slogan" value="${esc(d.slogan)}"></label>
      <label class="largo">Descrição curta <small>rodapé e motores de busca</small><input name="descricao_curta" value="${esc(d.descricao_curta)}"></label>
      <label class="largo">Texto «O projeto» <small>linha em branco entre parágrafos</small><textarea name="projeto" class="longo">${esc(d.projeto)}</textarea></label>
      <label>Email de contacto<input type="email" name="email" value="${esc(d.email)}"></label>
      <label>YouTube<input name="r_youtube" value="${esc(d.redes?.youtube)}" placeholder="https://youtube.com/@…"></label>
      <label>Instagram<input name="r_instagram" value="${esc(d.redes?.instagram)}"></label>
      <label>Facebook<input name="r_facebook" value="${esc(d.redes?.facebook)}"></label>
      <label>Horas da recolha automática <small>separadas por vírgulas, hora de Lisboa</small><input name="horas_recolha" value="${esc((d.horas_recolha || []).join(", "))}" placeholder="06:00, 18:00"></label>
      <label>Notícias na página inicial <small>dos últimos N dias</small><input type="number" name="noticias_dias" min="1" value="${esc(d.noticias_dias)}"></label>
      <label>Cor principal<input type="color" name="cor_principal" value="${esc(d.cor_principal)}"></label>
      <label>Cor de destaque (dourado)<input type="color" name="cor_destaque" value="${esc(d.cor_destaque)}"></label>
      <div class="rodape-form"><span></span><button class="b principal">Gravar definições</button></div>
    </form>`;
  $("#fd").onsubmit = tentar(async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const horas = f.horas_recolha.split(",").map((s) => s.trim()).filter((s) => /^\d{1,2}:\d{2}$/.test(s)).map((s) => s.padStart(5, "0"));
    const corpo = { nome: f.nome, sufixo: f.sufixo, slogan: f.slogan, descricao_curta: f.descricao_curta, projeto: f.projeto, email: f.email,
      redes: { youtube: f.r_youtube, instagram: f.r_instagram, facebook: f.r_facebook }, horas_recolha: horas.length ? horas : ["06:00"], noticias_dias: Number(f.noticias_dias) || 10, cor_principal: f.cor_principal, cor_destaque: f.cor_destaque };
    await api("/definicoes", { metodo: "PUT", corpo });
    await carregarSite(); aviso("Definições gravadas.");
  });
}

// ---------- recolhas ----------
async function recolhas() {
  const lista = await api("/recolhas");
  P.innerHTML = `<div class="cab"><div><h1>Histórico de recolhas</h1><p>As últimas 50 recolhas automáticas e manuais.</p></div></div>
    <table class="tabela"><thead><tr><th>Início</th><th>Duração</th><th>Motivo</th><th>Novos</th><th>Erros</th></tr></thead><tbody>
    ${lista.map((r) => `<tr><td>${data(r.inicio)}</td><td>${r.fim ? Math.round((new Date(r.fim) - new Date(r.inicio)) / 1000) + " s" : "a decorrer…"}</td><td>${esc(r.motivo)}</td><td><b>${r.novos}</b></td><td>${(r.erros || []).length ? `<details><summary>${r.erros.length} fontes</summary>${r.erros.map((e) => `<div><b>${esc(e.fonte)}</b>: ${esc(e.erro)}</div>`).join("")}</details>` : "—"}</td></tr>`).join("")}
    </tbody></table>`;
}

arrancar();
