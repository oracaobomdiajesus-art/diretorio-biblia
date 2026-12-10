# Diretório-Biblia · Bíblia central

A Bíblia que os outros projetos consultam (Glossário Bíblico, Bíblia Poliglota, Leitor Multilíngue, Narração de Vídeos).
É um site estático no Cloudflare, igual à Bíblia Poliglota: tudo o que está em `public/` é publicado como está.

## O que tem aqui

| Caminho | O que é |
|---|---|
| `public/almeida/<livro>/<cap>.json` | Texto da Almeida, um arquivo por capítulo. Ex.: `/almeida/rm/8.json` |
| `public/almeida/index.json` | Dados da tradução (fonte, licença, totais) |
| `public/dados/livros.json` | Os 66 livros: chave, nome, abreviação, código USFM, nome em inglês, grupo, versículos por capítulo |
| `public/biblia.js` | Script que os outros sites incluem para pedir versículos |
| `public/index.html` | Página de teste |
| `public/_headers` | Libera a leitura por outros sites (CORS) |
| `fontes/biblia-almeida.js` | Fonte original do texto (a mesma do Glossário) |
| `ferramentas/` | Tabela de livros, código do `biblia.js`, gerador e testes |

### Formato de um capítulo

```json
{ "traducao": "almeida", "livro": "rm", "nome": "Romanos", "cap": 8,
  "versiculos": ["Portanto, agora nenhuma condenação há...", "..."] }
```

O versículo 1 é a posição 0 da lista.

### Nomes de livro aceitos

A mesma referência pode vir em qualquer formato dos projetos:
`rm` (Glossário), `Romanos` (planilha Biblioteca de Match), `ROM` (JSON do Leitor), `Rm`, `Romans`, `Rom.`, `I Samuel`, `1ª Coríntios`…
`Jó` é o livro de Jó e `Jo` é João.

### Chave dos versículos

Tudo o que for ligado a um versículo (anotações, tags, títulos, links de Notion/Drive/YouTube/Pinterest, mídias)
usa a chave `livro cap.vers`, em minúsculas: `rm 8.28`. `Biblia.chave("Romanos 8.28")` devolve essa chave.

## Usar em outro site

```html
<script src="https://ENDERECO-DA-BIBLIA-CENTRAL/biblia.js"></script>
<script>
  Biblia.versiculo("Rm 8.28").then(function (r) {
    r.rotulo;      // "Romanos 8.28"
    r.texto;       // "E sabemos que todas as coisas..."
    r.versiculos;  // [{ v: 28, texto: "...", chave: "rm 8.28" }]
  });
  Biblia.versiculo("Sl 23.1-3");   // vários versículos
  Biblia.versiculo("Romanos 8");   // capítulo inteiro
  Biblia.capitulo("rm", 8);        // o JSON do capítulo
  Biblia.lerRef("sl91:1-3");       // { livro: "sl", cap: 91, vs: [1, 2, 3] }, sem internet
  Biblia.livro("ROM");             // { slug: "rm", nome: "Romanos", abr: "Rm", usfm: "ROM", ... }
  Biblia.rotulo("rm 8.28-30");     // "Romanos 8.28-30"
  Biblia.abreviado("Romanos 8.28");// "Rm 8.28"
  Biblia.chaves("Rm 8.28-30");     // ["rm 8.28", "rm 8.29", "rm 8.30"]
</script>
```

O script descobre sozinho o endereço da Bíblia central a partir do próprio `src`.
Para apontar para outro lugar: `Biblia.config({ base: "https://.../" })`.

## Mudar algo

Os arquivos de `public/almeida`, `public/dados/livros.json` e `public/biblia.js` são gerados. Para mudar:

1. Edite `ferramentas/livros.mjs` (nomes), `ferramentas/biblia-cliente.js` (script) ou `fontes/biblia-almeida.js` (texto).
2. Rode `node ferramentas/construir.mjs`.
3. Rode `node ferramentas/testar.mjs`.

Para ver a página de teste no computador: `npx wrangler dev` (ou qualquer servidor estático apontando para `public/`).

## Publicar no Cloudflare

No painel do Cloudflare: **Workers & Pages → Create → Import a repository → diretorio-biblia**.
Não precisa de comando de build; o `wrangler.jsonc` já diz que a pasta publicada é `public/`.

## Próximos passos

- Camada de enriquecimento por versículo (anotações, tags e títulos/eventos do Glossário; links de Notion, Drive, YouTube, Pinterest).
- Mídias e tags de IA da planilha Biblioteca de Match (guardando o `id_midia` do Pixabay, não a URL).
- PR no Glossário para ler o texto daqui.
- Painel de trabalho com os atalhos.
