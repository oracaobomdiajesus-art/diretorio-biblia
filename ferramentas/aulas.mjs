// Anotações de aulas em vídeo.
//
//   node ferramentas/aulas.mjs importar fontes/aulas/arquivo.txt [--curso "..."] [--video URL] [--professor "..."] [--fonte gemini|claude|manual]
//       Lê o texto no formato aula e grava public/enriquecimento/aulas/<livro>/<cap>.json
//       (se o capítulo já tem uma aula com o mesmo id, ela é trocada; as outras ficam).
//   node ferramentas/aulas.mjs indice
//       Refaz public/enriquecimento/aulas/index.json (lista de todas as aulas) e ancoras.json (notas ligadas a
//       versículos, trechos, títulos e eventos) e biblioteca.json (legendas e tags). O construir.mjs e o build do Cloudflare (wrangler.jsonc) já chamam isto.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUB = path.join(RAIZ, "public");
const PASTA = path.join(PUB, "enriquecimento/aulas");
const req = createRequire(import.meta.url);
req(path.join(PUB, "biblia.js"));
const Aulas = req(path.join(PUB, "aulas.js"));

export function indice() {
  const lista = [];
  if (fs.existsSync(PASTA)) {
    for (const livro of fs.readdirSync(PASTA).sort()) {
      const dir = path.join(PASTA, livro);
      if (!fs.statSync(dir).isDirectory()) continue;
      for (const f of fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f))) {
        for (const a of JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))) {
          lista.push({ id: a.id, chave: a.chave, livro: a.livro, cap: a.cap, ref: a.ref, titulo: a.titulo, curso: a.curso, video: a.video, tags: a.tags });
        }
      }
    }
  }
  const ordem = Object.fromEntries(globalThis.Biblia.livros().map((l) => [l.slug, l.ordem]));
  lista.sort((a, b) => ordem[a.livro] - ordem[b.livro] || a.cap - b.cap || a.id.localeCompare(b.id));
  fs.mkdirSync(PASTA, { recursive: true });
  fs.writeFileSync(path.join(PASTA, "index.json"), JSON.stringify(lista, null, 1) + "\n");
  ancoras();
  biblioteca();
  return lista;
}

// Biblioteca de legendas e tags: a base (fontes/aulas/biblioteca-tags.json) + as tags de todas as aulas
// + as etiquetas das anotações do Glossário. Cresce sozinha: tag nova numa aula salva entra no próximo build.
// Também atualiza a lista no fim dos prompts, para o Gemini e o Claude usarem as mesmas grafias.
const MARCA = "=== BIBLIOTECA DE TAGS ===", FIM = "=== FIM DA BIBLIOTECA ===";
export function biblioteca() {
  const bf = path.join(RAIZ, "fontes/aulas/biblioteca-tags.json");
  const base = fs.existsSync(bf) ? JSON.parse(fs.readFileSync(bf, "utf8")).tags : {};
  const fontes = [];
  if (fs.existsSync(PASTA)) {
    for (const livro of fs.readdirSync(PASTA).sort()) {
      const dir = path.join(PASTA, livro);
      if (!fs.statSync(dir).isDirectory()) continue;
      for (const f of fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b))) {
        for (const a of JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))) fontes.push({ id: a.id, chave: a.chave, ref: a.ref, origem: "aulas", tags: Aulas.tagsDe(a) });
      }
    }
  }
  for (const n of lerGlossario("anotacoes")) {
    fontes.push({ id: "", ref: (n.ref || []).join("; "), origem: "glossário", tags: (n.etiquetas || []).map((t) => ({ tag: t, onde: "tags" })) });
  }
  const bib = Aulas.biblioteca(base, fontes);
  fs.mkdirSync(PASTA, { recursive: true });
  fs.writeFileSync(path.join(PASTA, "biblioteca.json"), JSON.stringify(bib, null, 1) + "\n");
  const lista = Aulas.bibliotecaTexto(bib);
  const bloco = `${MARCA}\n(Tags genéricas já usadas. Use estas grafias. Se precisar de outra, crie em LEGENDAS com o significado: ela entra na biblioteca quando a aula for salva.)\n${lista}\n${FIM}`;
  const pp = path.join(PUB, "prompts");
  for (const f of fs.existsSync(pp) ? fs.readdirSync(pp).filter((f) => f.endsWith(".txt")) : []) {
    const arq = path.join(pp, f), txt = fs.readFileSync(arq, "utf8");
    const i = txt.indexOf(MARCA), j = txt.indexOf(FIM, i);
    if (i < 0 || j < 0) continue;
    const novo = txt.slice(0, i) + bloco + txt.slice(j + FIM.length);
    if (novo !== txt) fs.writeFileSync(arq, novo);
  }
  return bib;
}

// Cada nota ligada a um versículo, trecho, título ou evento vira uma âncora em ancoras.json.
// Assim Biblia.enriquecimento("Rm 12.19") acha a nota da aula de Dt 32 que cita Rm 12.19.
// Título e evento são achados pelo nome nas listas do Glossário e ganham os versículos deles.
const semAc = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
function lerGlossario(nome) {
  const f = path.join(PUB, "enriquecimento/glossario", nome + ".json");
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : [];
}
export function ancoras() {
  const TIT = lerGlossario("titulos"), EVE = lerGlossario("eventos");
  const achar = (lista, nome, livro) => {
    const n = semAc(nome);
    const todos = lista.filter((x) => semAc(x.titulo) === n);
    return todos.find((x) => x.intervalos.some((i) => i[0] === livro)) || todos[0] || null;
  };
  const out = [], faltam = [];
  if (fs.existsSync(PASTA)) {
    for (const livro of fs.readdirSync(PASTA)) {
      const dir = path.join(PASTA, livro);
      if (!fs.statSync(dir).isDirectory()) continue;
      for (const f of fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f))) {
        for (const a of JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))) {
          for (const l of Aulas.ligacoes(a)) {
            const base = { aula: a.id, aulaChave: a.chave, aulaRef: a.ref, curso: a.curso, secao: l.secao, texto: l.texto };
            l.liga.refs.forEach((chave, i) => out.push({ ...base, tipo: "versiculo", chave, intervalos: [l.liga.intervalos[i]] }));
            for (const [tipo, lista, nomes] of [["titulo", TIT, l.liga.titulos], ["evento", EVE, l.liga.eventos]]) {
              for (const nome of nomes) {
                const alvo = achar(lista, nome, a.livro);
                if (!alvo) { faltam.push(`${a.ref}: ${tipo} "${nome}" não existe no Glossário`); continue; }
                out.push({ ...base, tipo, alvo: alvo.titulo, chave: alvo.chave, intervalos: alvo.intervalos });
              }
            }
          }
        }
      }
    }
  }
  out.sort((x, y) => x.aula.localeCompare(y.aula) || x.chave.localeCompare(y.chave));
  fs.writeFileSync(path.join(PASTA, "ancoras.json"), JSON.stringify(out, null, 1) + "\n");
  if (faltam.length) console.log("Ligações sem destino:\n  " + faltam.join("\n  "));
  return out;
}

function importar(arquivo, extras) {
  const { aulas, avisos } = Aulas.ler(fs.readFileSync(arquivo, "utf8"), extras);
  for (const a of aulas) {
    if (!a.livro) { console.log(`Pulei uma aula sem capítulo: ${a.titulo}`); continue; }
    const f = path.join(PUB, Aulas.caminho(a));
    const antes = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : [];
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify(Aulas.mesclar(antes, a), null, 1) + "\n");
    console.log(`${a.ref}: ${a.id}`);
  }
  if (avisos.length) console.log(`\n${avisos.length} aviso(s):\n  ` + avisos.join("\n  "));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...resto] = process.argv.slice(2);
  if (cmd === "importar") {
    const extras = {}, arquivos = [];
    for (let i = 0; i < resto.length; i++) {
      if (resto[i].startsWith("--")) extras[resto[i].slice(2)] = resto[++i];
      else arquivos.push(resto[i]);
    }
    arquivos.forEach((a) => importar(a, extras));
    console.log(`Índice: ${indice().length} aula(s).`);
  } else if (cmd === "indice") {
    console.log(`Índice: ${indice().length} aula(s).`);
  } else {
    console.log("Uso: node ferramentas/aulas.mjs importar <arquivo.txt> [--curso ...] [--video URL]  |  indice");
  }
}
