// Regalis · site público
const $ = (s, el = document) => el.querySelector(s);
const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const api = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== "" && v != null)).toString();

let SITE = null;
const temaNome = (slug) => SITE?.temas.find((t) => t.slug === slug)?.nome || "";
const temaCor = (slug) => SITE?.temas.find((t) => t.slug === slug)?.cor || "var(--bordeaux)";

function haQuanto(d) {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 3600) return `há ${Math.max(1, Math.round(s / 60))} min`;
  if (s < 86400) return `há ${Math.round(s / 3600)} h`;
  const dias = Math.round(s / 86400);
  if (dias === 1) return "ontem";
  if (dias < 7) return `há ${dias} dias`;
  if (dias < 60) return `há ${Math.round(dias / 7)} semanas`;
  if (dias < 730) return `há ${Math.round(dias / 30)} meses`;
  return `há ${Math.round(dias / 365)} anos`;
}
const duracao = (s) => { if (!s) return ""; const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
const ehVideoFicheiro = (f) => /\.(mp4|webm|mov)$/i.test(f || "");
const miniatura = (c) => c.imagem || (c.video_id ? `https://i.ytimg.com/vi/${c.video_id}/hqdefault.jpg` : "");

// ---------- arranque ----------
async function iniciar() {
  SITE = await api("/api/site");
  const d = SITE.definicoes;
  document.title = `${d.nome} · ${d.slogan}`;
  document.querySelectorAll("[data-nome]").forEach((el) => (el.innerHTML = esc(d.nome) + (el.classList.contains("marca-nome") && d.sufixo ? `<small>${esc(d.sufixo)}</small>` : "")));
  document.querySelectorAll("[data-slogan]").forEach((el) => (el.textContent = d.slogan));
  document.querySelectorAll("[data-descricao]").forEach((el) => (el.textContent = d.descricao_curta));
  if (d.cor_principal) document.documentElement.style.setProperty("--azul", d.cor_principal);
  if (d.cor_destaque) document.documentElement.style.setProperty("--ouro", d.cor_destaque);
  $("#data-hoje").textContent = new Date().toLocaleDateString("pt-PT", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Lisbon" });
  $("#ano").textContent = new Date().getFullYear();
  $("#projeto-texto").innerHTML = String(d.projeto || "").split(/\n\s*\n/).map((p) => `<p>${esc(p)}</p>`).join("");
  $("#lista-temas").innerHTML = SITE.temas.map((t) => `<span>${esc(t.nome)}</span>`).join("");
  $("#contacto-anunciar").innerHTML = d.email ? `<a class="botao escuro" href="mailto:${esc(d.email)}">Fale connosco · ${esc(d.email)}</a>` : "";
  const redes = Object.entries(d.redes || {}).filter(([, v]) => v);
  $("#redes").innerHTML = redes.map(([k, v]) => `<a href="${esc(v)}" target="_blank" rel="noopener">${esc(k[0].toUpperCase() + k.slice(1))}</a>`).join("");
  if (SITE.ultimaRecolha) $("#atualizado").textContent = "Atualizado " + haQuanto(SITE.ultimaRecolha);
  montarPublicidade(SITE.anuncios);

  montarGrelha();
  carregarDestaques();
  montarNoticias();
  montarTemas();
  montarLista({ id: "documentarios", formato: "documentario", limite: 6, render: cartaoVideo });
  montarLista({ id: "videos", formato: "video", limite: 12, render: cartaoVideo, filtros: "filtros-videos" });
  montarLista({ id: "fotos", formato: "foto", limite: 16, render: cartaoFoto, filtros: "filtros-fotos" });
  montarLista({ id: "documentos", formato: "documento", limite: 9, render: cartaoDocumento });
  ultimas();
  const m = location.pathname.match(/^\/c\/(\d+)/);
  if (m) abrir(Number(m[1]));
}

// ---------- publicidade (carrossel) ----------
function montarPublicidade(lista) {
  if (!lista.length) return;
  const externo = (l) => /^https?:/.test(l || "");
  $("#pub-faixa").innerHTML = lista.map((a, i) => {
    const claro = /#f|#e|#fff|white/i.test(a.fundo || "") && !/#0|#1|#2|#3|#5|#6|#7/i.test((a.fundo || "").slice(0, 30));
    const tag = a.link ? "a" : "div";
    const attrs = a.link ? `href="${esc(a.link)}" ${externo(a.link) ? 'target="_blank" rel="noopener sponsored"' : ""}` : "";
    return `<${tag} ${attrs} class="pub-slide estilo-${esc(a.estilo || "imagem")} ${claro ? "claro" : "escuro"}" style="background:${esc(a.fundo || "var(--azul)")}" aria-label="Anúncio ${i + 1} de ${lista.length}: ${esc(a.titulo)}">
      ${a.imagem && a.estilo === "logo" ? `<img class="pub-logo" src="${esc(a.imagem)}" alt="">` : ""}
      <div class="pub-texto"><b>${esc(a.titulo)}</b>${a.texto ? `<span>${esc(a.texto)}</span>` : ""}${a.rotulo ? `<i>${esc(a.rotulo)}</i>` : ""}</div>
      ${a.imagem && a.estilo !== "logo" ? `<img class="pub-imagem" src="${esc(a.imagem)}" alt="" loading="lazy">` : ""}
    </${tag}>`;
  }).join("");
  $("#pub-pontos").innerHTML = lista.length > 1 ? lista.map((_, i) => `<button aria-label="Anúncio ${i + 1}" data-pub="${i}"></button>`).join("") : "";
  $("#pub").classList.remove("esconder");
  let atual = 0, parado = false;
  const ir = (i) => {
    atual = (i + lista.length) % lista.length;
    $("#pub-faixa").style.transform = `translateX(-${atual * 100}%)`;
    document.querySelectorAll("#pub-pontos button").forEach((b, j) => b.classList.toggle("ativo", j === atual));
  };
  ir(0);
  $("#pub-pontos").onclick = (e) => { const b = e.target.closest("button"); if (b) ir(Number(b.dataset.pub)); };
  $("#pub").onmouseenter = () => (parado = true);
  $("#pub").onmouseleave = () => (parado = false);
  if (lista.length > 1) setInterval(() => { if (!parado && !document.hidden) ir(atual + 1); }, 7000);
}

// ---------- grelha e emissão ----------
const minutos = (hm) => { const [h, m] = hm.split(":").map(Number); return h * 60 + m; };
// o dia de emissão vai das 07:00 às 07:00
const ordemDia = (hm) => (minutos(hm) - 7 * 60 + 1440) % 1440;
function programasDeHoje() {
  const agora = SITE.agora;
  const sem = ["Sat", "Sun"].includes(agora.semana) ? "fimdesemana" : "semana";
  return SITE.programas.filter((p) => p.dias === "todos" || p.dias === sem).sort((a, b) => ordemDia(a.hora) - ordemDia(b.hora));
}
function horaAgora() { return new Date().toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Europe/Lisbon" }); }
function programaAtual(lista) {
  const a = ordemDia(horaAgora());
  let atual = lista[0];
  for (const p of lista) if (ordemDia(p.hora) <= a) atual = p;
  return atual;
}

let emissao = { programa: null, itens: [], i: 0, som: false, yt: null };
async function montarGrelha() {
  const lista = programasDeHoje();
  $("#grelha-dia").textContent = new Date().toLocaleDateString("pt-PT", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Lisbon" });
  if (!lista.length) { $("#grelha").innerHTML = `<li><span></span><small>Sem programação definida.</small></li>`; return; }
  const atual = programaAtual(lista);
  const a = ordemDia(horaAgora());
  $("#grelha").innerHTML = lista.map((p) => `<li class="${p === atual ? "agora" : ordemDia(p.hora) < a ? "passou" : ""}" data-p="${p.id}"><span class="h">${esc(p.hora)}</span><div><b>${esc(p.titulo)}</b><small>${esc(p.descricao || "")}</small>${p === atual ? '<div class="lista-prog" id="lista-prog"></div>' : ""}</div></li>`).join("");
  const li = $("#grelha li.agora"), ol = $("#grelha");
  if (li) ol.scrollTop = li.offsetTop - ol.offsetTop - 40;
  await carregarPrograma(atual);
  // muda de programa sozinho quando chega a hora
  setInterval(() => { const n = programaAtual(programasDeHoje()); if (n?.id !== emissao.programa?.id) montarGrelha(); }, 60 * 1000);
}
async function carregarPrograma(p) {
  const r = await api("/api/emissao/" + p.id).catch(() => ({ itens: [] }));
  emissao.programa = p; emissao.itens = r.itens; emissao.i = 0;
  $("#ecra-prog").textContent = `No ar · ${p.titulo}`;
  const lp = $("#lista-prog");
  if (lp) lp.innerHTML = r.itens.slice(0, 6).map((c, i) => `<button data-i="${i}"><img src="${esc(miniatura(c))}" alt="" loading="lazy"><span>${esc(c.titulo)}</span></button>`).join("");
  if (!r.itens.length) { $("#ecra-titulo").textContent = "A emissão começa assim que houver vídeos recolhidos."; return; }
  tocar(0);
}
function tocar(i) {
  if (!emissao.itens.length) return;
  emissao.i = (i + emissao.itens.length) % emissao.itens.length;
  const c = emissao.itens[emissao.i];
  $("#ecra-titulo").textContent = c.titulo;
  $("#ecra-prog").textContent = `No ar · ${emissao.programa.titulo} · ${c.fonte_nome || ""} · vídeo ${emissao.i + 1} de ${emissao.itens.length}`;
  document.querySelectorAll("#lista-prog button").forEach((b) => b.classList.toggle("atual", Number(b.dataset.i) === emissao.i));
  const leitor = $("#leitor");
  if (ehVideoFicheiro(c.ficheiro) && !c.video_id) {
    emissao.yt = null;
    leitor.outerHTML = `<video id="leitor" src="${esc(c.ficheiro)}" autoplay ${emissao.som ? "" : "muted"} playsinline controls></video>`;
    $("#leitor").addEventListener("ended", () => tocar(emissao.i + 1));
    return;
  }
  if (emissao.yt && window.YT?.Player) { emissao.yt.loadVideoById(c.video_id); return; }
  leitor.outerHTML = `<div id="leitor"></div>`;
  carregarYT().then(() => {
    emissao.yt = new YT.Player("leitor", {
      videoId: c.video_id,
      playerVars: { autoplay: 1, mute: emissao.som ? 0 : 1, rel: 0, modestbranding: 1, playsinline: 1 },
      events: {
        onStateChange: (e) => { if (e.data === 0) tocar(emissao.i + 1); },
        onError: () => setTimeout(() => tocar(emissao.i + 1), 1500),
      },
    });
  });
}
let ytPromessa;
function carregarYT() {
  if (window.YT?.Player) return Promise.resolve();
  return (ytPromessa ||= new Promise((ok) => { window.onYouTubeIframeAPIReady = ok; const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api"; document.head.appendChild(s); }));
}
$("#b-proximo").onclick = () => tocar(emissao.i + 1);
$("#b-som").onclick = () => {
  emissao.som = !emissao.som;
  $("#b-som").textContent = emissao.som ? "Tirar som" : "Ativar som";
  if (emissao.yt) emissao.som ? emissao.yt.unMute() : emissao.yt.mute();
  const v = $("video#leitor"); if (v) v.muted = !emissao.som;
};
$("#b-link").onclick = async () => {
  const c = emissao.itens[emissao.i]; if (!c) return;
  await navigator.clipboard?.writeText(location.origin + "/c/" + c.id).catch(() => {});
  $("#b-link").textContent = "Link copiado"; setTimeout(() => ($("#b-link").textContent = "Copiar link"), 1800);
};
document.addEventListener("click", (e) => { const b = e.target.closest("#lista-prog button"); if (b) tocar(Number(b.dataset.i)); });

// ---------- últimas ----------
async function ultimas() {
  const r = await api("/api/conteudos?" + qs({ formato: "noticia", ordem: "recentes", limite: 12 })).catch(() => ({ itens: [] }));
  if (!r.itens.length) return;
  const html = r.itens.map((c) => `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.titulo)}</a>`).join("");
  $("#fita").innerHTML = html + html;
  $("#ultimas").classList.remove("esconder");
}

// ---------- destaques editoriais ----------
async function carregarDestaques() {
  const r = await api("/api/conteudos?" + qs({ formato: "artigo", limite: 3 })).catch(() => ({ itens: [] }));
  if (!r.itens.length) return;
  $("#destaques-sec").classList.remove("esconder");
  $("#destaques").innerHTML = r.itens.map((c) => `<article class="artigo-cartao" data-abrir="${c.id}"><div class="epoca">${esc(c.epoca || temaNome(c.tema))}</div><h3>${esc(c.titulo)}</h3><p>${esc(c.resumo)}</p></article>`).join("");
}

// ---------- notícias ----------
const filtroNot = { tema: "", casa: "", pagina: 1 };
function montarNoticias() {
  const f = $("#filtros-noticias");
  f.innerHTML = `<button class="ativo" data-tema="">Tudo</button>` + SITE.temas.filter((t) => !["documentarios", "arquivo-real"].includes(t.slug)).map((t) => `<button data-tema="${t.slug}">${esc(t.nome)}</button>`).join("") +
    `<select id="filtro-casa"><option value="">Todas as casas reais</option>${SITE.casas.map((c) => `<option>${esc(c)}</option>`).join("")}</select>`;
  f.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; f.querySelectorAll("button").forEach((x) => x.classList.toggle("ativo", x === b)); filtroNot.tema = b.dataset.tema; filtroNot.pagina = 1; carregarNoticias(); });
  $("#filtro-casa").onchange = (e) => { filtroNot.casa = e.target.value; filtroNot.pagina = 1; carregarNoticias(); };
  $("#mais-noticias").onclick = () => { filtroNot.pagina++; carregarNoticias(true); };
  carregarNoticias();
}
async function carregarNoticias(acrescentar = false) {
  const dias = SITE.definicoes.noticias_dias || 10;
  const r = await api("/api/conteudos?" + qs({ formato: "noticia", tema: filtroNot.tema, casa: filtroNot.casa, ordem: "recentes", limite: 15, pagina: filtroNot.pagina, dias: filtroNot.tema || filtroNot.casa ? "" : dias })).catch(() => ({ itens: [], total: 0 }));
  const html = r.itens.map((c) => `<a class="noticia" href="${esc(c.url)}" target="_blank" rel="noopener"><div class="meta-top" style="color:${temaCor(c.tema)}">${esc(temaNome(c.tema))}${c.casa ? " · " + esc(c.casa) : ""}</div><h4>${esc(c.titulo)}</h4>${c.resumo ? `<p>${esc(c.resumo)}</p>` : ""}<div class="meta">${esc(c.fonte_nome)} · ${haQuanto(c.data)}</div></a>`).join("");
  const el = $("#lista-noticias");
  if (acrescentar) el.insertAdjacentHTML("beforeend", html); else el.innerHTML = html || `<p class="estado" style="grid-column:1/-1">Ainda não há notícias neste tema.</p>`;
  $("#mais-noticias").classList.toggle("esconder", r.pagina * r.limite >= r.total);
  if (!acrescentar && !filtroNot.tema && !filtroNot.casa) $("#noticias-info").textContent = SITE.ultimaRecolha ? `Atualizado ${haQuanto(SITE.ultimaRecolha)} · ${r.total} notícias dos últimos ${dias} dias` : "";
}

// ---------- programas (temas) ----------
async function montarTemas() {
  const el = $("#temas");
  el.innerHTML = SITE.temas.map((t) => `<div class="tema" id="tema-${t.slug}"><div class="rotulo" style="color:${esc(t.cor)}">${esc(t.nome.split(" ")[0])}</div><h3>${esc(t.nome)}</h3><p>${esc(t.descricao)}</p><ul></ul><button class="ver" data-ver-tema="${t.slug}">Ver tudo →</button></div>`).join("");
  for (const t of SITE.temas) {
    api("/api/conteudos?" + qs({ tema: t.slug, limite: 3, ordem: "recentes" })).then((r) => {
      $(`#tema-${t.slug} ul`).innerHTML = r.itens.map((c) => `<li><a href="#" data-abrir="${c.id}">${esc(c.titulo)}</a> <span class="meta">· ${esc(formatoNome(c.formato))}</span></li>`).join("") || `<li class="meta">Em breve.</li>`;
    }).catch(() => {});
  }
}
const formatoNome = (f) => Object.fromEntries(SITE.formatos)[f] || f;

// ---------- listas genéricas (vídeos, documentários, fotos, documentos) ----------
const estadoListas = {};
function montarLista({ id, formato, limite, render, filtros }) {
  const st = (estadoListas[id] = { formato, limite, render, pagina: 1, tema: "" });
  if (filtros) {
    const f = $("#" + filtros);
    f.innerHTML = `<button class="ativo" data-tema="">Tudo</button>` + SITE.temas.map((t) => `<button data-tema="${t.slug}">${esc(t.nome)}</button>`).join("");
    f.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; f.querySelectorAll("button").forEach((x) => x.classList.toggle("ativo", x === b)); st.tema = b.dataset.tema; st.pagina = 1; carregarLista(id); });
  }
  $("#mais-" + id).onclick = () => { st.pagina++; carregarLista(id, true); };
  carregarLista(id);
}
async function carregarLista(id, acrescentar = false) {
  const st = estadoListas[id];
  const r = await api("/api/conteudos?" + qs({ formato: st.formato, tema: st.tema, limite: st.limite, pagina: st.pagina })).catch(() => ({ itens: [], total: 0 }));
  const el = $("#lista-" + id);
  const html = r.itens.map(st.render).join("");
  if (acrescentar) el.insertAdjacentHTML("beforeend", html); else el.innerHTML = html || `<p class="estado" style="grid-column:1/-1">Ainda não há conteúdos aqui.</p>`;
  $("#mais-" + id).classList.toggle("esconder", r.pagina * r.limite >= r.total);
}
const cartaoVideo = (c) => `<article class="video-cartao" data-abrir="${c.id}"><div class="miniatura"><img src="${esc(miniatura(c))}" alt="" loading="lazy">${c.duracao_seg ? `<span class="duracao">${duracao(c.duracao_seg)}</span>` : ""}<span class="play">▶</span></div><div class="meta-top" style="color:${temaCor(c.tema)}">${esc(temaNome(c.tema))}</div><h4>${esc(c.titulo)}</h4><div class="meta">${esc(c.fonte_nome || c.autor || "")}${c.data ? " · " + haQuanto(c.data) : ""}</div></article>`;
const cartaoFoto = (c) => `<figure class="foto" data-abrir="${c.id}"><img src="${esc(c.imagem || c.ficheiro)}" alt="${esc(c.titulo)}" loading="lazy"><figcaption>${esc(c.titulo)}</figcaption></figure>`;
const cartaoDocumento = (c) => `<article class="documento" data-abrir="${c.id}"><div class="capa">${c.imagem ? `<img src="${esc(c.imagem)}" alt="" loading="lazy">` : "PDF"}</div><div><div class="meta-top" style="font:600 12px var(--ui);letter-spacing:.14em;text-transform:uppercase;color:var(--bordeaux)">${esc(c.epoca || temaNome(c.tema))}</div><h4>${esc(c.titulo)}</h4><div class="meta">${esc(c.autor || c.fonte_nome || "")}</div></div></article>`;

// ---------- janela de detalhe ----------
function textoParaHtml(t = "") {
  return t.split(/\n\s*\n/).map((b) => b.split("\n").reduce((html, linha, i, ls) => {
    if (linha.startsWith("## ")) return html + `<h3>${esc(linha.slice(3))}</h3>`;
    const anteriorTexto = i > 0 && !ls[i - 1].startsWith("## ");
    return html + (anteriorTexto ? "<br>" : "<p>") + esc(linha) + (i === ls.length - 1 || ls[i + 1].startsWith("## ") ? "</p>" : "");
  }, "")).join("");
}
async function abrir(id) {
  const c = await api("/api/conteudos/" + id).catch(() => null);
  if (!c) return;
  if (c.formato === "noticia") { window.open(c.url, "_blank", "noopener"); return; }
  let media = "";
  if (c.video_id) media = `<div class="media"><iframe src="https://www.youtube-nocookie.com/embed/${esc(c.video_id)}?autoplay=1&rel=0" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe></div>`;
  else if (ehVideoFicheiro(c.ficheiro)) media = `<div class="media"><video src="${esc(c.ficheiro)}" controls autoplay playsinline></video></div>`;
  else if (c.formato === "documento" && /\.pdf$/i.test(c.ficheiro)) media = `<div class="media pdf"><iframe src="${esc(c.ficheiro)}"></iframe></div>`;
  else if (c.formato === "foto" || (c.imagem && c.formato !== "documento")) media = `<div class="media"><img src="${esc(c.imagem || c.ficheiro)}" alt="${esc(c.titulo)}"></div>`;
  const credito = [c.autor && `Autor: ${c.autor}`, c.licenca && `Licença: ${c.licenca}`, c.fonte_nome && (c.fonte_url || c.url ? `Fonte: <a href="${esc(c.fonte_url || c.url)}" target="_blank" rel="noopener" style="text-decoration:underline">${esc(c.fonte_nome)}</a>` : `Fonte: ${esc(c.fonte_nome)}`)].filter(Boolean);
  $("#janela-conteudo").innerHTML = `${media}<div class="corpo"><div class="meta-top" style="font:600 13px var(--ui);letter-spacing:.16em;text-transform:uppercase;color:${temaCor(c.tema)}">${esc(formatoNome(c.formato))} · ${esc(temaNome(c.tema))}${c.epoca ? " · " + esc(c.epoca) : ""}</div><h2>${esc(c.titulo)}</h2>${c.resumo ? `<p><i>${esc(c.resumo)}</i></p>` : ""}<div class="texto">${textoParaHtml(c.texto)}</div>${c.ficheiro && c.formato === "documento" ? `<p><a class="botao escuro" href="${esc(c.ficheiro)}" target="_blank" rel="noopener">Abrir documento</a></p>` : ""}${credito.length ? `<div class="credito">${credito.map((x) => (x.startsWith("Fonte: <a") ? x : esc(x))).join(" · ")}</div>` : ""}</div>`;
  $("#janela").classList.remove("esconder");
  document.body.style.overflow = "hidden";
  if (emissao.yt?.pauseVideo) emissao.yt.pauseVideo();
  history.replaceState(null, "", "/c/" + c.id);
}
function fechar() {
  $("#janela").classList.add("esconder");
  $("#janela-conteudo").innerHTML = "";
  document.body.style.overflow = "";
  history.replaceState(null, "", "/");
}
$("#janela").addEventListener("click", (e) => { if (e.target.id === "janela" || e.target.closest(".fechar")) fechar(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") fechar(); });
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-abrir]"); if (a) { e.preventDefault(); abrir(Number(a.dataset.abrir)); return; }
  const v = e.target.closest("[data-ver-tema]");
  if (v) { const b = $(`#filtros-videos [data-tema="${v.dataset.verTema}"]`); b?.click(); $("#videoteca").scrollIntoView(); }
});

iniciar().catch((e) => { console.error(e); $("#ecra-prog").textContent = "Não foi possível carregar o canal."; });
