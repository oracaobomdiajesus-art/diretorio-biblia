// Traz o enriquecimento do Glossário Bíblico para a Bíblia central.
// O Glossário continua sendo o lugar onde esses dados são editados; este script copia
// e converte tudo para o formato da central, com a chave do versículo ("rm 8.28").
//
// Uso: node ferramentas/importar-glossario.mjs [caminho/do/glossario-estudo-biblico]
//
// Gera public/enriquecimento/glossario/*.json. Não toca em public/enriquecimento/links.json,
// que é editado aqui mesmo.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GLOSS = path.resolve(process.argv[2] || path.join(RAIZ, "..", "glossario-estudo-biblico"));
const BIB = path.join(GLOSS, "biblioteca");
if (!fs.existsSync(BIB)) throw new Error("Não achei o Glossário em " + GLOSS);
const B = createRequire(import.meta.url)(path.join(RAIZ, "public/biblia.js"));
const SAI = path.join(RAIZ, "public/enriquecimento/glossario");
fs.mkdirSync(SAI, { recursive: true });
const grava = (nome, dados) => fs.writeFileSync(path.join(SAI, nome), JSON.stringify(dados) + "\n");

// Carrega um arquivo do Glossário e devolve as variáveis pedidas (window.X ou const X).
function carrega(arquivo, nomes) {
  const ctx = { window: {}, console: { log() {}, warn() {}, error: console.error } };
  const extra = nomes.map((n) => `try{window.${n}=window.${n}||${n};}catch(e){}`).join("");
  vm.runInNewContext(fs.readFileSync(path.join(BIB, arquivo), "utf8") + "\n;" + extra, ctx);
  return nomes.map((n) => ctx.window[n]);
}

const avisos = [];
// "Rm 8.28,30" -> [["rm",8,28,8,28],["rm",8,30,8,30]] ; "Rm 8" -> [["rm",8,null,8,null]]
function intervalos(ref) {
  const r = B.lerRef(ref);
  if (!r) { avisos.push("referência não entendida: " + ref); return []; }
  if (!r.vs) return [[r.livro, r.cap, null, r.cap, null]];
  const out = [];
  for (const v of r.vs) {
    const u = out[out.length - 1];
    if (u && u[4] === v - 1) u[4] = v; else out.push([r.livro, r.cap, v, r.cap, v]);
  }
  return out;
}
// "gn1", "1co12.8-10" (formato compacto dos filmes e imagens)
function compacto(ref) {
  const m = String(ref).match(/^(\d?[a-z]+)(\d+)(?:\.([\d,\-]+))?$/);
  return m ? `${m[1]} ${m[2]}${m[3] ? "." + m[3] : ""}` : ref;
}

// ---------- títulos e eventos ----------
const [ctx] = carrega("contexto-biblia.js", ["contextoBiblia"]);
const titulos = ctx.titulos.map(([livro, cap, vi, vf, titulo]) => ({
  chave: `${livro} ${cap}.${vi}-${vf}`, titulo, intervalos: [[livro, cap, vi, cap, vf]],
}));
const eventos = ctx.eventos.map(([livro, ci, vi, cf, vf, titulo, personagens, obs]) => {
  const chave = ci === cf
    ? `${livro} ${ci}${vi != null ? "." + vi + (vf != null && vf !== vi ? "-" + vf : "") : ""}`
    : `${livro} ${ci}${vi != null ? "." + vi : ""}-${cf}${vf != null ? "." + vf : ""}`;
  const o = { chave, titulo, personagens: personagens || [], intervalos: [[livro, ci, vi, cf, vf]] };
  if (obs) o.obs = obs;
  return o;
});

// ---------- anotações (sem as linhas de exemplo inventadas) ----------
const [anot] = carrega("anotacoes.js", ["anotacoes"]);
const anotacoes = anot.filter((a) => !a.exemplo).map((a) => {
  const refs = (a.ref || []).filter(Boolean);
  return { ...a, chaves: refs.map((r) => B.chave(r)).filter(Boolean), intervalos: refs.flatMap(intervalos) };
});

// ---------- tags dos versículos ----------
const [banco] = carrega("tags-versiculos.js", ["bancoTagsVersiculos"]);
const tags = Object.entries(banco).map(([ref, o]) => ({ chave: B.chave(ref), ref, ...o, intervalos: intervalos(ref) }))
  .filter((t) => t.chave);

// ---------- filmes e imagens ----------
const [filmesG] = carrega("filmes-biblicos.js", ["FILMES_BIBLICOS"]);
const filmes = (filmesG || []).map((f) => ({ ...f, chaves: (f.refs || []).map(compacto), intervalos: (f.refs || []).map(compacto).flatMap(intervalos) }));
const [imgsG] = carrega("imagens-biblicas.js", ["IMAGENS_BIBLICAS"]);
const imagens = Object.entries(imgsG || {}).map(([id, o]) => ({ id, ...o, chave: compacto(id), chaves: (o.refs || []).map(compacto), intervalos: [compacto(id), ...(o.refs || []).map(compacto)].flatMap(intervalos) }));

grava("titulos.json", titulos);
grava("eventos.json", eventos);
grava("anotacoes.json", anotacoes);
grava("tags.json", tags);
grava("filmes.json", filmes);
grava("imagens.json", imagens);

let commit = "";
try { commit = fs.readFileSync(path.join(GLOSS, ".git/HEAD"), "utf8").trim(); if (commit.startsWith("ref:")) commit = fs.readFileSync(path.join(GLOSS, ".git", commit.slice(5)), "utf8").trim(); } catch (e) {}
grava("origem.json", {
  fonte: "https://github.com/oracaobomdiajesus-art/glossario-estudo-biblico",
  commit,
  arquivos: ["contexto-biblia.js", "anotacoes.js", "tags-versiculos.js", "filmes-biblicos.js", "imagens-biblicas.js"],
  totais: { titulos: titulos.length, eventos: eventos.length, anotacoes: anotacoes.length, tags: tags.length, filmes: filmes.length, imagens: imagens.length },
});

if (avisos.length) console.log("Avisos:\n  " + [...new Set(avisos)].join("\n  "));
console.log(`OK: ${titulos.length} títulos, ${eventos.length} eventos, ${anotacoes.length} anotações, ${tags.length} tags, ${filmes.length} filmes, ${imagens.length} imagens.`);
