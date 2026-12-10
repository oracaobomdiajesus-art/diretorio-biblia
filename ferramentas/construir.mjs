// Gera tudo o que fica em public/ a partir das fontes:
//   fontes/biblia-almeida.js      -> public/almeida/<livro>/<cap>.json + public/almeida/index.json
//   ferramentas/livros.mjs        -> public/dados/livros.json
//   ferramentas/biblia-cliente.js -> public/biblia.js (com a tabela de livros embutida)
//   public/enriquecimento/aulas/*/ -> public/enriquecimento/aulas/index.json
//
// Uso: node ferramentas/construir.mjs
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { LIVROS } from "./livros.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUB = path.join(RAIZ, "public");
const sai = (rel, dados) => {
  const f = path.join(PUB, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, typeof dados === "string" ? dados : JSON.stringify(dados) + "\n");
};

// ---------- 1. texto da Almeida ----------
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(RAIZ, "fontes/biblia-almeida.js"), "utf8"), ctx);
const ALMEIDA = ctx.window.BIBLIA_ALMEIDA;
const slugs = LIVROS.map((l) => l.slug);
const faltam = slugs.filter((s) => !ALMEIDA[s]);
const sobram = Object.keys(ALMEIDA).filter((s) => !slugs.includes(s));
if (faltam.length || sobram.length) throw new Error(`Livros não batem. Faltam: ${faltam} Sobram: ${sobram}`);

fs.rmSync(path.join(PUB, "almeida"), { recursive: true, force: true });
let totalVers = 0, totalCaps = 0;
for (const L of LIVROS) {
  ALMEIDA[L.slug].forEach((vers, i) => {
    vers.forEach((t, j) => { if (typeof t !== "string" || !t.trim()) throw new Error(`Vazio: ${L.slug} ${i + 1}.${j + 1}`); });
    sai(`almeida/${L.slug}/${i + 1}.json`, { traducao: "almeida", livro: L.slug, nome: L.nome, cap: i + 1, versiculos: vers });
    totalVers += vers.length; totalCaps++;
  });
}
sai("almeida/index.json", {
  traducao: "almeida",
  nome: "Almeida (João Ferreira de Almeida)",
  idioma: "pt-BR",
  licenca: "Domínio público",
  fonte: "seven1m/open-bibles, arquivo por-almeida.usfx.xml (via Glossário Bíblico, biblioteca/biblia-almeida.js)",
  url: "https://github.com/seven1m/open-bibles",
  caminho: "almeida/<livro>/<capitulo>.json",
  livros: LIVROS.length, capitulos: totalCaps, versiculos: totalVers,
});

// ---------- 2. tabela de livros ----------
const semAcento = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
// mesma normalização do cliente (minusculo)
const minusculo = (s) => String(s).toLowerCase().replace(/[ªº°]/g, "")
  .replace(/^(iii|ii|i)[\s.]+(?=[a-zà-ú])/, (m, r) => ({ i: "1", ii: "2", iii: "3" })[r])
  .replace(/[\s.]+/g, "");

const exato = {}, semAc = {}, origem = {};
const conflitos = [];
for (const L of LIVROS) {
  const formas = [L.slug, L.nome, L.abr, L.usfm, L.en, ...L.outros];
  for (const f of formas) {
    const k = minusculo(f);
    if (exato[k] && exato[k] !== L.slug) conflitos.push(`"${f}" é ${L.slug} e ${exato[k]}`);
    exato[k] = L.slug;
  }
}
// Sem acento: se duas formas colidirem (ex.: "Jó" e "Jo"), vence a que já era escrita sem acento.
for (const [k, slug] of Object.entries(exato)) {
  const s = semAcento(k), jaSemAcento = s === k;
  if (!semAc[s]) { semAc[s] = slug; origem[s] = jaSemAcento; continue; }
  if (semAc[s] === slug) continue;
  if (jaSemAcento && !origem[s]) { semAc[s] = slug; origem[s] = true; }
  else if (jaSemAcento === origem[s]) conflitos.push(`"${s}" sem acento é ${slug} e ${semAc[s]}`);
}
if (conflitos.length) throw new Error("Nomes repetidos:\n" + conflitos.join("\n"));
// só guarda no "semAcento" o que muda alguma coisa
for (const s of Object.keys(semAc)) if (exato[s] === semAc[s]) delete semAc[s];

const tabela = LIVROS.map((L) => ({
  ordem: L.ordem, slug: L.slug, nome: L.nome, abr: L.abr, usfm: L.usfm, en: L.en,
  grupo: L.grupo, testamento: L.testamento,
  capitulos: ALMEIDA[L.slug].length,
  versiculos: ALMEIDA[L.slug].map((c) => c.length),
  outros: L.outros,
}));
sai("dados/livros.json", JSON.stringify({
  descricao: "Os 66 livros. 'versiculos' = quantidade de versículos por capítulo na Almeida.",
  livros: tabela,
  nomes: { exato, semAcento: semAc },
}, null, 1) + "\n");

// ---------- 3. biblia.js ----------
const compacto = tabela.map((l) => [l.ordem, l.slug, l.nome, l.abr, l.usfm, l.en, l.grupo, l.testamento, l.versiculos]);
const versao = new Date().toISOString().slice(0, 10);
const cliente = fs.readFileSync(path.join(RAIZ, "ferramentas/biblia-cliente.js"), "utf8")
  .replace("/*@@LIVROS@@*/[]", JSON.stringify(compacto))
  .replace("/*@@NOMES@@*/{ exato: {}, semAcento: {} }", JSON.stringify({ exato, semAcento: semAc }))
  .replace("/*@@VERSAO@@*/", versao);
sai("biblia.js", cliente);

// ---------- 4. índice das aulas em vídeo ----------
const { indice } = await import("./aulas.mjs");
const nAulas = indice().length;

console.log(`OK: ${LIVROS.length} livros, ${totalCaps} capítulos, ${totalVers} versículos, ${Object.keys(exato).length} nomes aceitos, ${nAulas} aula(s) em vídeo.`);
