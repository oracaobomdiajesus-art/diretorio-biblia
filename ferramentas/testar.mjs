// Testes rápidos do biblia.js e dos arquivos gerados. Uso: node ferramentas/testar.mjs
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const B = createRequire(import.meta.url)(path.join(RAIZ, "public/biblia.js"));

// fetch local: lê os arquivos de public/
B.config({ base: "local:/" });
globalThis.fetch = async (url) => {
  const f = path.join(RAIZ, "public", url.replace(/^local:\//, ""));
  if (!fs.existsSync(f)) return { ok: false, status: 404 };
  return { ok: true, json: async () => JSON.parse(fs.readFileSync(f, "utf8")) };
};

let falhas = 0;
const igual = (nome, obtido, esperado) => {
  const a = JSON.stringify(obtido), b = JSON.stringify(esperado);
  if (a !== b) { falhas++; console.log(`FALHOU ${nome}\n  obtido:   ${a}\n  esperado: ${b}`); }
};

// nomes de livro nos três formatos dos projetos
for (const n of ["rm", "Rm", "Romanos", "ROM", "romanos", "Romans", "Rom."]) igual(`livro ${n}`, B.livro(n)?.slug, "rm");
igual("Jó", B.livro("Jó")?.slug, "job");
igual("Jo", B.livro("Jo")?.slug, "jo");
igual("JOB", B.livro("JOB")?.slug, "job");
igual("JHN", B.livro("JHN")?.slug, "jo");
igual("Joao", B.livro("Joao")?.slug, "jo");
igual("1 Samuel", B.livro("1 Samuel")?.slug, "1sm");
igual("I Samuel", B.livro("I Samuel")?.slug, "1sm");
igual("1ª Coríntios", B.livro("1ª Coríntios")?.slug, "1co");
igual("1SA", B.livro("1SA")?.slug, "1sm");
igual("Is", B.livro("Is")?.slug, "is");
igual("Gênesis", B.livro("Gênesis")?.slug, "gn");
igual("Genesis", B.livro("Genesis")?.slug, "gn");
igual("Cântico dos Cânticos", B.livro("Cântico dos Cânticos")?.slug, "ct");
igual("inexistente", B.livro("Xyz"), null);
// todo nome da planilha (nome por extenso) e todo código USFM
for (const l of B.livros()) {
  igual(`nome ${l.nome}`, B.livro(l.nome)?.slug, l.slug);
  igual(`usfm ${l.usfm}`, B.livro(l.usfm)?.slug, l.slug);
  igual(`abr ${l.abr}`, B.livro(l.abr)?.slug, l.slug);
}

// referências
igual("Rm 8.28", B.lerRef("Rm 8.28"), { livro: "rm", cap: 8, vs: [28] });
igual("Rm 8:28", B.lerRef("Rm 8:28"), { livro: "rm", cap: 8, vs: [28] });
igual("sl91:1-3", B.lerRef("sl91:1-3"), { livro: "sl", cap: 91, vs: [1, 2, 3] });
igual("2 Co 1.8,9", B.lerRef("2 Co 1.8,9"), { livro: "2co", cap: 1, vs: [8, 9] });
igual("Fp 4.6-7", B.lerRef("Fp 4.6-7"), { livro: "fp", cap: 4, vs: [6, 7] });
igual("Romanos 8", B.lerRef("Romanos 8"), { livro: "rm", cap: 8, vs: null });
igual("ROM 8.28", B.lerRef("ROM 8.28"), { livro: "rm", cap: 8, vs: [28] });
igual("Jó 1.1", B.lerRef("Jó 1.1"), { livro: "job", cap: 1, vs: [1] });
igual("Jo 3.16", B.lerRef("Jo 3.16"), { livro: "jo", cap: 3, vs: [16] });
igual("capítulo inexistente", B.lerRef("Rm 17.1"), null);
igual("versículo inexistente", B.lerRef("Rm 8.99"), null);
igual("rótulo", B.rotulo("rm 8.28-30"), "Romanos 8.28-30");
igual("abreviado", B.abreviado("Romanos 8.28,30"), "Rm 8.28,30");
igual("chave", B.chave("Romanos 8.28"), "rm 8.28");
igual("chaves", B.chaves("Rm 8.28-30"), ["rm 8.28", "rm 8.29", "rm 8.30"]);

// texto
const r = await B.versiculo("Rm 8.28");
igual("texto Rm 8.28", r.texto, "E sabemos que todas as coisas concorrem para o bem daqueles que amam a Deus, daqueles que são chamados segundo o seu propósito.");
const s = await B.versiculo("Sl 23.1-3");
igual("Sl 23.1-3 qtd", s.versiculos.length, 3);
const c = await B.capitulo("Ap", 22);
igual("Ap 22 qtd", c.versiculos.length, 21);
let erro = null; try { await B.versiculo("Xyz 1.1"); } catch (e) { erro = e.message; }
igual("erro", erro, "Referência não encontrada: Xyz 1.1");

// enriquecimento
const e = await B.enriquecimento("Rm 8.28");
igual("títulos Rm 8.28", e.titulos.length > 0, true);
const e2 = await B.enriquecimento("2 Co 1.9");
igual("anotação 2 Co 1.8,9 aparece em 2 Co 1.9", e2.anotacoes.some((a) => a.id === "sofrimento-1"), true);
const e3 = await B.enriquecimento("2 Co 1.10");
igual("anotação não aparece em 2 Co 1.10", e3.anotacoes.some((a) => a.id === "sofrimento-1"), false);
const e4 = await B.enriquecimento("Gn 1.1", ["tags"]);
igual("tags Gn 1.1", e4.tags.some((t) => t.chave === "gn 1.1"), true);
const e5 = await B.enriquecimento("Gn 7", ["filmes"]);
igual("filmes Gn 7", e5.filmes.length > 0, true);

// aulas em vídeo
const A = createRequire(import.meta.url)(path.join(RAIZ, "public/aulas.js"));
const e6 = await B.enriquecimento("Dt 30.19", ["aulas"]);
igual("aula de Dt 30 aparece em Dt 30.19", e6.aulas.map((a) => a.id), ["dt-30-curso-biblico-padre-juarez"]);
const e7 = await B.enriquecimento("Gn 1.1", ["aulas"]);
igual("capítulo sem aulas volta vazio", e7.aulas, []);
igual("tempos", A.tempos('"x" (0:41-1:00; 12:06) e (“y”) (1:02:03)'), ["0:41-1:00", "12:06", "1:02:03"]);
igual("segundos", A.segundos("12:06-12:57"), 726);
igual("link no minuto", A.linkTempo("https://youtu.be/abcdefghijk?si=x", "1:05"), "https://www.youtube.com/watch?v=abcdefghijk&t=65s");
const fonte = fs.readFileSync(path.join(RAIZ, "fontes/aulas/deuteronomio-26-33.txt"), "utf8");
const lidas = A.ler(fonte, { fonte: "manual" }).aulas;
igual("8 capítulos de Deuteronômio", lidas.map((a) => a.cap), [33, 32, 31, 30, 29, 28, 27, 26]);
igual("ida e volta (ler -> escrever -> ler)", lidas.map((a) => JSON.stringify(A.ler(A.escrever(a)).aulas[0]) === JSON.stringify(a)), lidas.map(() => true));
for (const a of lidas) {
  const f = path.join(RAIZ, "public", A.caminho(a));
  const gravada = fs.existsSync(f) && JSON.parse(fs.readFileSync(f, "utf8")).find((x) => x.id === a.id);
  igual(`aula gravada igual à fonte ${a.ref}`, JSON.stringify(gravada), JSON.stringify(a));
}
const d32 = lidas.find((a) => a.cap === 32);
igual("conexão Dt 32.35 -> Rm 12.19", d32.conexoes[0].refs, ["dt 32.35", "rm 12.19"]);
igual("dúvida com resposta", !!d32.duvidas[0].resposta, true);
igual("seção numerada", d32.secoes.map((s) => [s.numerada, s.itens.length]), [[true, 4], [true, 8]]);
const g = A.ler(`## **TÓPICOS GERAIS**\n\n### CABEÇALHO DO TÓPICO\nDeuteronômio Capítulo 30\n* #Biblia\n\nTÓPICOS GERAIS\n- Escolha: "Escolhe pois a vida" (19:15).`).aulas[0];
igual("formato do protótipo (sem CAPÍTULO:)", [g.chave, g.tags, g.topicos.length], ["dt 30", ["#Biblia"], 1]);
const v = A.ler('CAPÍTULO: Dt 30\nTÓPICOS GERAIS\n• "Escolhe pois a vida" (19:15).\n• "Frase inventada pela IA" (1:00).').aulas[0];
igual("verificar contra a transcrição", A.verificar(v, "19:14\nentão escolhe, pois, a vida\n19:20\noutra coisa"), ["Frase inventada pela IA"]);
const lg = A.ler('CAPÍTULO: Dt 30\nTÓPICOS GERAIS\n• "Escolhe pois a vida" (19:15). [Dt 30.19; título: A vida ou a morte; evento: Lembre-se!]\n• Texto com [sic] (1:00)').aulas[0];
igual("ligação no fim do item", lg.topicos[0].liga, { refs: ["dt 30.19"], intervalos: [["dt", 30, 19, 30, 19]], titulos: ["A vida ou a morte"], eventos: ["Lembre-se!"] });
igual("colchete que não é ligação fica no texto", [lg.topicos[1].texto, lg.topicos[1].liga], ["Texto com [sic] (1:00)", undefined]);
igual("ligação: ida e volta", JSON.stringify(A.ler(A.escrever(lg)).aulas[0]), JSON.stringify(lg));
const e8 = await B.enriquecimento("Rm 12.19", ["aulasLigadas"]);
igual("Rm 12.19 acha a nota da aula de Dt 32", e8.aulasLigadas.map((x) => x.aula), ["dt-32-curso-biblico-padre-juarez"]);
igual("toda nota de Dt 26-33 tem referência bíblica", lidas.flatMap((a) => a.avisos.filter((m) => m.startsWith("Sem referência"))), []);
igual("aviso quando falta referência", A.ler('CAPÍTULO: Dt 30\nTÓPICOS GERAIS\n• "Escolhe pois a vida" (19:15).').aulas[0].avisos.some((m) => m.startsWith("Sem referência")), true);
const idx = JSON.parse(fs.readFileSync(path.join(RAIZ, "public/enriquecimento/aulas/index.json"), "utf8"));
igual("índice das aulas", idx.map((x) => x.cap), [26, 27, 28, 29, 30, 31, 32, 33]);

// biblioteca de legendas e tags
const bib = JSON.parse(fs.readFileSync(path.join(RAIZ, "public/enriquecimento/aulas/biblioteca.json"), "utf8"));
const naBib = (t) => bib.find((e) => e.tag === t);
igual("biblioteca junta grafias (#Alianca/#alianca)", naBib("#Alianca").variantes, ["#alianca"]);
igual("biblioteca junta #Cantico com #CanticoDeMoises", naBib("#CanticoDeMoises").variantes.includes("#Cantico"), true);
igual("#Biblia é genérica e aparece nas 4 aulas", [naBib("#Biblia").tipo, naBib("#Biblia").aulas.length], ["genérica", 4]);
igual("#LinhaDoTempo tem o significado da legenda", naBib("#LinhaDoTempo").significado, "Sequência cronológica de eventos.");
igual("etiqueta do Glossário entra na biblioteca", naBib("#Biblia").variantes.includes("#BIBLIA") && naBib("#SOFRIMENTO").tipo, "específica");
const nova = A.ler("CAPÍTULO: Dt 30\nLEGENDAS\n• #Promessa: Promessa de Deus ao povo.\nTAGS\n• #alianca\n• #Biblia").aulas[0];
igual("conferir tags: grafia e tag nova", A.conferirTags(nova, bib), { grafias: [{ tag: "#alianca", biblioteca: "#Alianca" }], novas: [{ tag: "#Promessa", onde: "legenda", significado: "Promessa de Deus ao povo." }] });
const cresce = A.biblioteca({}, [{ id: "a", tags: A.tagsDe(nova) }, { id: "b", tags: [{ tag: "#promessa", onde: "tags" }] }]);
igual("tag nova usada em 2 aulas vira genérica", cresce.find((e) => e.chave === "promessa"), { tag: "#Promessa", chave: "promessa", significado: "Promessa de Deus ao povo.", outrosSignificados: [], tipo: "genérica", variantes: ["#promessa"], usos: 2, aulas: [{ id: "a", chave: "", ref: "" }, { id: "b", chave: "", ref: "" }], origens: ["aulas"], semSignificado: false });
igual("prompts trazem a biblioteca", ["aula-gemini", "aula-claude"].map((n) => fs.readFileSync(path.join(RAIZ, "public/prompts", n + ".txt"), "utf8").includes("• #LinhaDoTempo: Sequência cronológica de eventos.")), [true, true]);

// todos os capítulos existem e batem com a tabela
for (const l of B.livros()) l.versiculos.forEach((n, i) => {
  const f = path.join(RAIZ, "public/almeida", l.slug, `${i + 1}.json`);
  const d = JSON.parse(fs.readFileSync(f, "utf8"));
  if (d.versiculos.length !== n) { falhas++; console.log(`FALHOU ${l.slug} ${i + 1}`); }
});

console.log(falhas ? `${falhas} falha(s)` : "Todos os testes passaram.");
process.exit(falhas ? 1 : 0);
