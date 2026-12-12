// Base de dados (PostgreSQL): ligação, estrutura das tabelas e dados iniciais.
import pg from "pg";
import { TEMAS } from "./seed/temas.js";
import { FONTES } from "./seed/fontes.js";
import { PROGRAMAS } from "./seed/programas.js";
import { ARTIGOS } from "./seed/artigos.js";

const url = process.env.DATABASE_URL || "postgres://regalis:regalis@localhost:5432/regalis";
const ssl = /sslmode=require/.test(url) ? { rejectUnauthorized: false } : undefined;
export const pool = new pg.Pool({ connectionString: url, ssl, max: 8 });

export const q = (sql, params) => pool.query(sql, params);
export const one = async (sql, params) => (await pool.query(sql, params)).rows[0] || null;
export const all = async (sql, params) => (await pool.query(sql, params)).rows;

export const FORMATOS = [
  ["noticia", "Notícia"],
  ["artigo", "Artigo"],
  ["video", "Vídeo"],
  ["documentario", "Documentário"],
  ["foto", "Fotografia"],
  ["documento", "Documento"],
];

const ESTRUTURA = `
create table if not exists temas (
  slug text primary key,
  nome text not null,
  descricao text default '',
  cor text default '#7a1f2b',
  ordem int default 0,
  ativo boolean default true,
  palavras text[] default '{}',
  imagem text default ''
);
create table if not exists conteudos (
  id serial primary key,
  formato text not null,
  titulo text not null,
  resumo text default '',
  texto text default '',
  tema text references temas(slug) on update cascade on delete set null,
  casa text default '',
  epoca text default '',
  data timestamptz default now(),
  url text default '',
  video_id text default '',
  ficheiro text default '',
  imagem text default '',
  fonte_nome text default '',
  fonte_url text default '',
  autor text default '',
  licenca text default '',
  duracao_seg int,
  origem text default 'manual',
  fonte_id text,
  estado text default 'publicado',
  destaque boolean default false,
  chave text unique,
  criado_em timestamptz default now(),
  atualizado_em timestamptz default now()
);
create index if not exists conteudos_pub on conteudos (estado, formato, data desc);
create index if not exists conteudos_tema on conteudos (tema);
create table if not exists fontes (
  id text primary key,
  nome text not null,
  tipo text not null,
  formato text not null default 'noticia',
  tema text default '',
  config jsonb default '{}',
  ativa boolean default true,
  publicar_auto boolean default true,
  ultima_recolha timestamptz,
  ultimo_total int,
  ultimo_erro text
);
create table if not exists programas (
  id serial primary key,
  hora text not null,
  titulo text not null,
  descricao text default '',
  temas text[] default '{}',
  formatos text[] default '{video}',
  dias text default 'todos',
  ativo boolean default true
);
alter table programas add column if not exists casas text[] default '{}';
alter table fontes add column if not exists casa text default '';
create table if not exists anuncios (
  id serial primary key,
  titulo text not null,
  texto text default '',
  link text default '',
  rotulo text default '',
  imagem text default '',
  ativo boolean default true,
  ordem int default 0
);
create table if not exists recolhas (
  id serial primary key,
  inicio timestamptz default now(),
  fim timestamptz,
  novos int default 0,
  erros jsonb default '[]',
  motivo text default ''
);
create table if not exists definicoes (
  chave text primary key,
  valor jsonb
);
`;

export const DEFINICOES_INICIAIS = {
  nome: "Regalis",
  sufixo: ".tv",
  slogan: "O canal da monarquia",
  descricao_curta: "Documentários, vídeos, fotografias e documentos sobre as monarquias, de Portugal e do mundo.",
  projeto: "A Regalis é um canal digital dedicado à monarquia: à história dos reis e rainhas de Portugal, à Casa Real Portuguesa e às casas reais da Europa e do mundo.\n\nA programação junta documentários, reportagens, fotografias e documentos históricos, a par das notícias do dia recolhidas automaticamente de jornais e canais de referência. O arquivo próprio do canal cresce todos os dias.",
  email: "",
  redes: { youtube: "", instagram: "", facebook: "" },
  horas_recolha: ["06:00", "18:00"],
  noticias_dias: 10,
  cor_principal: "#14234b",
  cor_destaque: "#b08d3c",
};

export async function preparar() {
  await q(ESTRUTURA);
  const n = await one("select count(*)::int n from temas");
  if (n.n === 0) {
    for (const t of TEMAS)
      await q("insert into temas (slug,nome,descricao,cor,ordem,palavras) values ($1,$2,$3,$4,$5,$6)", [t.slug, t.nome, t.descricao, t.cor, t.ordem, t.palavras]);
  }
  for (const f of FONTES)
    await q("insert into fontes (id,nome,tipo,formato,tema,casa,config,ativa) values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict (id) do nothing",
      [f.id, f.nome, f.tipo, f.formato, f.tema || "", f.casa || "", f.config, f.ativa !== false]);
  if ((await one("select count(*)::int n from programas")).n === 0)
    for (const p of PROGRAMAS)
      await q("insert into programas (hora,titulo,descricao,temas,casas,formatos,dias) values ($1,$2,$3,$4,$5,$6,$7)", [p.hora, p.titulo, p.descricao, p.temas, p.casas || [], p.formatos, p.dias]);
  for (const [k, v] of Object.entries(DEFINICOES_INICIAIS))
    await q("insert into definicoes (chave,valor) values ($1,$2) on conflict (chave) do nothing", [k, JSON.stringify(v)]);
  if ((await one("select count(*)::int n from conteudos where origem='manual'")).n === 0 && !(await one("select 1 from definicoes where chave='_artigos_semeados'"))) {
    for (const a of ARTIGOS)
      await q("insert into conteudos (formato,titulo,resumo,texto,tema,casa,epoca,destaque,autor,origem) values ('artigo',$1,$2,$3,$4,$5,$6,$7,'Redação','manual')",
        [a.titulo, a.resumo, a.texto, a.tema, a.casa, a.epoca, !!a.destaque]);
    await q("insert into definicoes (chave,valor) values ('_artigos_semeados','true') on conflict do nothing");
  }
  if ((await one("select count(*)::int n from anuncios")).n === 0) {
    await q("insert into anuncios (titulo,texto,link,rotulo,ordem) values ($1,$2,$3,$4,1),($5,$6,$7,$8,2)", [
      "Anuncie connosco", "Chegue a um público interessado em história, património e tradição.", "#anunciar", "Anunciar",
      "Patrocine um programa", "Associe a sua marca a um programa da grelha, como patrocinador exclusivo ou partilhado.", "#anunciar", "Saber mais",
    ]);
  }
}

export async function definicoes() {
  const linhas = await all("select chave, valor from definicoes where chave not like '\\_%'");
  const d = { ...DEFINICOES_INICIAIS };
  for (const l of linhas) d[l.chave] = l.valor;
  return d;
}
