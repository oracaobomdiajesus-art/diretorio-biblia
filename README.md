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
| `public/aulas.html`, `public/aulas.js` | Aulas em vídeo: prompts, colar, conferir, salvar e ver |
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

## Enriquecimento

Tudo o que se liga a um versículo fica em `public/enriquecimento/`:

| Arquivo | O que é | Onde se edita |
|---|---|---|
| `glossario/titulos.json` | Títulos das seções (2.858) | Glossário (`contexto-biblia.js`) |
| `glossario/eventos.json` | Eventos e personagens (514) | Glossário (`contexto-biblia.js`) |
| `glossario/anotacoes.json` | Anotações das aulas (sem as linhas de exemplo) | Glossário (`anotacoes.js`) |
| `glossario/tags.json` | Tags dos versículos (708) | Glossário (`tags-versiculos.js`) |
| `glossario/filmes.json` | Filmes por capítulo | Glossário (`filmes-biblicos.js`) |
| `glossario/imagens.json` | Imagens (Pinterest) | Glossário (`imagens-biblicas.js`) |
| `links.json` | Atalhos para Notion, Drive, YouTube, Pinterest… | Aqui |

Para atualizar a pasta `glossario/` depois de mudar algo no Glossário:
`node ferramentas/importar-glossario.mjs caminho/do/glossario-estudo-biblico`.

Cada item tem `chave` (`"rm 8.28"`) e `intervalos`: `[livro, capInicial, versInicial, capFinal, versFinal]`
(versículo `null` = capítulo inteiro).

Formato de `links.json`:

```json
[
  { "chave": "rm 8.28", "tipo": "youtube", "titulo": "Pregação sobre Rm 8.28", "url": "https://www.youtube.com/..." },
  { "chave": "sl 23",   "tipo": "notion",  "titulo": "Estudo do Salmo 23",      "url": "https://app.notion.com/..." }
]
```

`Biblia.enriquecimento("Rm 8.28")` devolve tudo o que toca esse versículo, camada por camada.

## Aulas em vídeo

Anotações de aulas de Bíblia do YouTube, uma lista por capítulo em `public/enriquecimento/aulas/<livro>/<cap>.json`
(ex.: `/enriquecimento/aulas/dt/30.json`). A página `aulas.html` faz o fluxo todo:

1. **Pegar as anotações.** Copie o prompt e cole no *Perguntar* (Gemini) do vídeo no YouTube, ou no Claude junto com a transcrição.
   Os prompts ficam em `public/prompts/` (`aula-gemini.txt`, `aula-gemini-parte2.txt`, `aula-transcricao.txt`, `aula-claude.txt`).
2. **Colar e conferir.** Cole o texto, o link do vídeo e o curso, e clique em *Converter*. A página avisa o que fura a regra 1
   (trecho sem aspas ou sem minuto) e, se você colar a transcrição, mostra as citações que não estão nela.
3. **Salvar.** *Salvar no GitHub* copia o JSON e abre o arquivo certo no GitHub; é só clicar em *Commit changes*.
   Se o capítulo já tinha aulas, o JSON copiado já traz as antigas junto.

O texto que o Gemini e o Claude devolvem segue o **formato aula** (`aulas.js` lê e escreve esse formato):

```
CAPÍTULO: Deuteronômio 30
TÍTULO: Bênçãos e maldições, a vida e a morte
VÍDEO: https://www.youtube.com/watch?v=...
CURSO: ...

LEGENDAS            • #Tag: significado
TAGS                • #Biblia
TÓPICOS GERAIS      • Rótulo curto: "trecho dito no vídeo" (0:41-1:00).
LINHA DO TEMPO      1) "trecho" (0:20-0:27);
PALAVRAS            • Termo: "definição dita no vídeo" (16:15-16:22).
CONEXÕES            • Dt 32.35 → Rm 12.19: "trecho" (9:36-9:42).
DÚVIDAS             • Pergunta: ...   (linha de baixo) Resposta: ...
SEÇÃO: #tema #descricao literal   1) Parte (3:55-4:51) + linhas com os trechos
SERMÃO PASTORAL     "exortação final" (10:14-10:22).
RASCUNHO            texto livre
```

Cada aula vira um JSON com `id`, `chave` (`"dt 30"`), `intervalos`, `titulo`, `video`, `curso`, `professor`, `data`, `fonte`,
`legendas`, `tags`, `topicos`, `linhaDoTempo`, `palavras`, `conexoes`, `duvidas`, `secoes`, `sermao`, `rascunho` e `avisos`.
Os itens guardam o texto como foi escrito e os minutos em `tempos` (`["0:41-1:00"]`).

**Referência bíblica em toda nota.** Regra da Alana: além do minuto, toda nota leva a referência do versículo ou trecho,
conferida no texto da Bíblia (a página avisa "Sem referência bíblica"). A aula inteira fica ligada ao capítulo; cada nota, ao versículo
ou trecho mais preciso (na dúvida, o trecho); só a nota que explica o episódio inteiro ganha também título ou evento.
Uma nota pode ter várias ligações ao mesmo tempo. Sermão pastoral: frase específica → o versículo dela; episódio todo → trecho + título
ou evento; resumo da aula toda → o capítulo (e o título ou evento do capítulo).
Atenção: as referências seguem a numeração da Almeida. Em Bíblias católicas, Dt 28.69 é o Dt 29.1 da Almeida, e Dt 29.1-28 é o Dt 29.2-29.

**Ligações.** No fim de qualquer item, colchetes ligam a nota a uma parte da Bíblia:
`[Dt 30.19]` (versículo), `[Dt 30.15-20]` (trecho), `[Dt 30]` (capítulo), `[título: A vida ou a morte]`, `[evento: Voltar ao Senhor]`,
ou vários juntos: `[Dt 30.19; título: A vida ou a morte]`. Títulos e eventos usam o nome exato do Glossário.
O item guarda isso em `liga` (`refs`, `intervalos`, `titulos`, `eventos`). `ferramentas/aulas.mjs indice` junta todas as ligações
em `enriquecimento/aulas/ancoras.json` (títulos e eventos ganham os versículos deles), e
`Biblia.enriquecimento("Rm 12.19", ["aulasLigadas"])` acha as notas de qualquer aula ligadas àquele versículo.
O índice e as ligações são refeitos sozinhos a cada publicação no Cloudflare (`build.command` no `wrangler.jsonc`).

**Biblioteca de legendas e tags.** `enriquecimento/aulas/biblioteca.json` junta as tags de todas as aulas (legendas, TAGS e as # das
seções) e as etiquetas das anotações do Glossário, com significado, grafias diferentes (`#Alianca`, `#alianca`), aulas onde aparece e
tipo: **genérica** (serve para qualquer aula: marcada na base ou usada em 2 aulas ou mais) ou **específica**. Ela cresce sozinha: tag nova
numa aula salva entra no próximo build. A base editável é `fontes/aulas/biblioteca-tags.json` (significado oficial, tipo e `inclui`
para juntar grafias). O build também reescreve a lista das genéricas nos prompts, entre `=== BIBLIOTECA DE TAGS ===` e
`=== FIM DA BIBLIOTECA ===`, para o Gemini e o Claude usarem as mesmas grafias e criarem tags novas só em LEGENDAS, com o significado.
A página de aulas mostra a biblioteca (com busca) e, ao converter, avisa tag com outra grafia e tag nova.

Transcrição com minutos: notebook do Colab `ferramentas/colab/transcricao-aula.ipynb` (cópia no Drive, pasta Diretório-Biblia).
Ele pega a legenda do YouTube (ou usa o Whisper), recorta o trecho do capítulo e monta o pacote para o agente do Claude,
já com o texto do capítulo e os títulos e eventos dele, para o agente fazer as ligações.

`Biblia.enriquecimento("Dt 30.19", ["aulas"])` devolve as aulas do capítulo. Pelo terminal:
`node ferramentas/aulas.mjs importar fontes/aulas/arquivo.txt --curso "..." --video URL`.
As primeiras aulas (Deuteronômio 26 a 33) vieram de `fontes/aulas/deuteronomio-26-33.txt`.

## Usar em outro site

```html
<script src="https://diretorio-biblia.oracaobomdiajesus.workers.dev/biblia.js"></script>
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
  Biblia.enriquecimento("Rm 8.28").then(function (e) {
    e.titulos; e.eventos; e.anotacoes; e.tags; e.filmes; e.imagens; e.links; e.aulas; e.aulasLigadas;
  });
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

## Endereço

https://diretorio-biblia.oracaobomdiajesus.workers.dev

## Publicar no Cloudflare

No painel do Cloudflare: **Workers & Pages → Create → Import a repository → diretorio-biblia**.
Não precisa de comando de build; o `wrangler.jsonc` já diz que a pasta publicada é `public/`.
O branch de produção (Settings → Build → Branch control) tem que ser `main`. Os outros branches viram só versões de teste (`npx wrangler preview`, que precisa do bloco `"previews": {}` no `wrangler.jsonc`).
Depois de trocar o branch de produção, é preciso um build novo (um commit no `main` ou *Retry build*) para o site atualizar.

## Próximos passos

- Mídias e tags de IA da planilha Biblioteca de Match (guardando o `id_midia` do Pixabay, não a URL).
- PR no Glossário para ler o texto daqui.
- Painel de trabalho com os atalhos.
