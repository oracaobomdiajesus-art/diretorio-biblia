/*!
 * biblia.js — cliente da Bíblia central (Diretório-Biblia)
 *
 * Inclua no seu site:
 *   <script src="https://diretorio-biblia.oracaobomdiajesus.workers.dev/biblia.js"></script>
 *
 * Uso:
 *   Biblia.versiculo("Rm 8.28").then(function (r) { console.log(r.texto); });
 *   Biblia.versiculo("Sl 23.1-3")   // vários versículos
 *   Biblia.versiculo("Romanos 8")   // o capítulo inteiro
 *   Biblia.capitulo("rm", 8)        // { versiculos: ["...", ...] }
 *   Biblia.lerRef("sl91:1-3")       // { livro: "sl", cap: 91, vs: [1,2,3] } (sem internet)
 *   Biblia.livro("ROM")             // { slug: "rm", nome: "Romanos", ... }
 *   Biblia.chave("Romanos 8.28")    // "rm 8.28" (chave do enriquecimento)
 *   Biblia.enriquecimento("Rm 8.28") // títulos, eventos, anotações, tags, filmes, imagens, links, aulas
 *
 * ATENÇÃO: o arquivo public/biblia.js é GERADO. Edite ferramentas/biblia-cliente.js
 * e rode `node ferramentas/construir.mjs`.
 */
(function (raiz) {
  "use strict";

  // [ordem, slug, nome, abr, usfm, en, grupo, testamento, [versículos por capítulo]]
  var LIVROS = /*@@LIVROS@@*/[];
  // nome normalizado -> slug (com acento e sem acento)
  var NOMES = /*@@NOMES@@*/{ exato: {}, semAcento: {} };
  var VERSAO = "/*@@VERSAO@@*/";

  var POR_SLUG = {};
  LIVROS = LIVROS.map(function (l) {
    var o = { ordem: l[0], slug: l[1], nome: l[2], abr: l[3], usfm: l[4], en: l[5], grupo: l[6], testamento: l[7], versiculos: l[8], capitulos: l[8].length };
    POR_SLUG[o.slug] = o;
    return o;
  });

  // ---------- endereço da Bíblia central ----------
  function baseDoScript() {
    try {
      var s = raiz.document && raiz.document.currentScript;
      if (s && s.src) return s.src.replace(/[^\/]*$/, "");
    } catch (e) {}
    return "";
  }
  var cfg = { base: baseDoScript(), traducao: "almeida" };

  function config(o) {
    if (o) {
      if (o.base != null) cfg.base = String(o.base).replace(/\/?$/, "/");
      if (o.traducao) cfg.traducao = o.traducao;
    }
    return { base: cfg.base, traducao: cfg.traducao };
  }

  // ---------- nomes dos livros ----------
  function minusculo(s) {
    return String(s).toLowerCase()
      .replace(/[ªº°]/g, "")
      .replace(/^(iii|ii|i)[\s.]+(?=[a-zà-ú])/, function (m, r) { return { i: "1", ii: "2", iii: "3" }[r]; })
      .replace(/[\s.]+/g, "");
  }
  function semAcento(s) { return s.normalize("NFD").replace(/[̀-ͯ]/g, ""); }

  /** Aceita "rm", "Rm", "Romanos", "ROM", "Romans", "1 Sm", "I Samuel", "1SA"... */
  function livro(nome) {
    if (nome == null) return null;
    if (typeof nome === "object" && nome.slug) return POR_SLUG[nome.slug] || null;
    var k = minusculo(nome);
    var slug = NOMES.exato[k] || NOMES.semAcento[semAcento(k)];
    return slug ? POR_SLUG[slug] : null;
  }

  // ---------- referências ----------
  /**
   * Lê "Rm 8.28", "Rm 8:28", "rm 8.28-30", "Sl 23.1,3,5-6", "sl91:1-3", "Romanos 8".
   * Devolve { livro, cap, vs } (vs = null quando é o capítulo inteiro) ou null.
   */
  function lerRef(t) {
    if (t && typeof t === "object" && t.livro) return t;
    var m = String(t == null ? "" : t).trim().match(/^(.*?[A-Za-zÀ-ú])\.?\s*(\d+)(?:\s*[.:]\s*([\d,\-\s]+))?$/);
    if (!m) return null;
    var L = livro(m[1]);
    if (!L) return null;
    var cap = +m[2], total = L.versiculos[cap - 1];
    if (!total) return null;
    if (!m[3]) return { livro: L.slug, cap: cap, vs: null };
    var vs = [], visto = {};
    m[3].replace(/\s+/g, "").split(",").forEach(function (p) {
      if (!p) return;
      var a = p.split("-").map(Number), ini = a[0], fim = a[a.length - 1] || ini;
      for (var v = ini; v <= fim && v <= total; v++) if (v >= 1 && !visto[v]) { visto[v] = 1; vs.push(v); }
    });
    vs.sort(function (a, b) { return a - b; });
    return vs.length ? { livro: L.slug, cap: cap, vs: vs } : null;
  }

  function resumo(vs) {
    var o = [], i = 0;
    while (i < vs.length) {
      var j = i;
      while (j + 1 < vs.length && vs[j + 1] === vs[j] + 1) j++;
      o.push(j > i ? vs[i] + "-" + vs[j] : String(vs[i]));
      i = j + 1;
    }
    return o.join(",");
  }
  function montar(r, nome) {
    r = lerRef(r);
    if (!r) return "";
    return nome + " " + r.cap + (r.vs ? "." + resumo(r.vs) : "");
  }
  /** "Romanos 8.28-30" */
  function rotulo(r) { r = lerRef(r); return r ? montar(r, POR_SLUG[r.livro].nome) : ""; }
  /** "Rm 8.28-30" */
  function abreviado(r) { r = lerRef(r); return r ? montar(r, POR_SLUG[r.livro].abr) : ""; }
  /** Chave do enriquecimento: "rm 8.28" (ou "rm 8.28-30", "rm 8" para o capítulo). */
  function chave(r) { r = lerRef(r); return r ? montar(r, r.livro) : ""; }
  /** Uma chave por versículo: ["rm 8.28", "rm 8.29", ...] */
  function chaves(r) {
    r = lerRef(r);
    if (!r) return [];
    var vs = r.vs || seq(POR_SLUG[r.livro].versiculos[r.cap - 1]);
    return vs.map(function (v) { return r.livro + " " + r.cap + "." + v; });
  }
  function seq(n) { for (var a = [], i = 1; i <= n; i++) a.push(i); return a; }

  // ---------- texto ----------
  var cache = {};
  function baixar(url) {
    if (!cache[url]) {
      cache[url] = fetch(url).then(function (res) {
        if (!res.ok) throw new Error("Não consegui baixar " + url + " (" + res.status + ")");
        return res.json();
      });
      cache[url].catch(function () { delete cache[url]; });
    }
    return cache[url];
  }

  /** capitulo("rm", 8) ou capitulo("Rm 8") -> { traducao, livro, nome, cap, versiculos: [...] } */
  function capitulo(l, cap, traducao) {
    var r;
    if (cap == null) { r = lerRef(l); } else { var L = livro(l); r = L && L.versiculos[cap - 1] ? { livro: L.slug, cap: +cap } : null; }
    if (!r) return Promise.reject(new Error("Capítulo não encontrado: " + l + (cap != null ? " " + cap : "")));
    return baixar(cfg.base + (traducao || cfg.traducao) + "/" + r.livro + "/" + r.cap + ".json");
  }

  /**
   * versiculo("Rm 8.28") -> {
   *   ref: "Rm 8.28", rotulo: "Romanos 8.28", chave: "rm 8.28", livro: "rm", cap: 8,
   *   versiculos: [{ v: 28, texto, chave: "rm 8.28" }], texto: "..."
   * }
   */
  function versiculo(ref, traducao) {
    var r = lerRef(ref);
    if (!r) return Promise.reject(new Error("Referência não encontrada: " + ref));
    return capitulo(r.livro, r.cap, traducao).then(function (c) {
      var vs = r.vs || seq(c.versiculos.length);
      var lista = vs.filter(function (v) { return c.versiculos[v - 1] != null; }).map(function (v) {
        return { v: v, texto: c.versiculos[v - 1], chave: r.livro + " " + r.cap + "." + v };
      });
      return {
        ref: abreviado(r), rotulo: rotulo(r), chave: chave(r),
        livro: r.livro, cap: r.cap, traducao: c.traducao,
        versiculos: lista,
        texto: lista.map(function (x) { return x.texto; }).join(" "),
      };
    });
  }


  // ---------- enriquecimento ----------
  // Cada camada é uma lista de itens com "intervalos" ([livro, capIni, vIni|null, capFim, vFim|null])
  // ou só com "chave" ("rm 8.28").
  var CAMADAS = {
    titulos: "enriquecimento/glossario/titulos.json",
    eventos: "enriquecimento/glossario/eventos.json",
    anotacoes: "enriquecimento/glossario/anotacoes.json",
    tags: "enriquecimento/glossario/tags.json",
    filmes: "enriquecimento/glossario/filmes.json",
    imagens: "enriquecimento/glossario/imagens.json",
    links: "enriquecimento/links.json",
    // aulas em vídeo: um arquivo por capítulo (enriquecimento/aulas/<livro>/<cap>.json)
    aulas: function (r) { return "enriquecimento/aulas/" + r.livro + "/" + r.cap + ".json"; },
    // notas de aulas ligadas a este versículo, trecho, título ou evento (de qualquer capítulo)
    aulasLigadas: "enriquecimento/aulas/ancoras.json",
  };
  function intervalosDe(item) {
    if (item.intervalos) return item.intervalos;
    var r = lerRef(item.chave);
    if (!r) return [];
    if (!r.vs) return [[r.livro, r.cap, null, r.cap, null]];
    return [[r.livro, r.cap, r.vs[0], r.cap, r.vs[r.vs.length - 1]]];
  }
  // posição comparável: capítulo * 1000 + versículo
  function toca(item, r) {
    var vs = r.vs || [0, 999];
    var ini = r.cap * 1000 + vs[0], fim = r.cap * 1000 + vs[vs.length - 1];
    return intervalosDe(item).some(function (x) {
      if (x[0] !== r.livro) return false;
      var a = x[1] * 1000 + (x[2] == null ? 0 : x[2]), b = x[3] * 1000 + (x[4] == null ? 999 : x[4]);
      if (b < ini || a > fim) return false;
      if (!r.vs) return true;
      return r.vs.some(function (v) { var p = r.cap * 1000 + v; return p >= a && p <= b; });
    });
  }
  /**
   * enriquecimento("Rm 8.28") -> { chave, titulos: [...], eventos: [...], anotacoes: [...], tags: [...],
   *   filmes: [...], imagens: [...], links: [...], aulas: [...] }
   * enriquecimento("Rm 8.28", ["tags", "links"]) baixa só essas camadas.
   */
  function enriquecimento(ref, camadas) {
    var r = lerRef(ref);
    if (!r) return Promise.reject(new Error("Referência não encontrada: " + ref));
    var nomes = camadas || Object.keys(CAMADAS);
    return Promise.all(nomes.map(function (n) {
      if (!CAMADAS[n]) return Promise.reject(new Error("Camada desconhecida: " + n));
      var porCapitulo = typeof CAMADAS[n] === "function";
      var url = cfg.base + (porCapitulo ? CAMADAS[n](r) : CAMADAS[n]);
      var pedido = porCapitulo ? baixar(url).catch(function () { return []; }) : baixar(url);
      return pedido.then(function (lista) {
        return lista.filter(function (it) { return toca(it, r); });
      });
    })).then(function (res) {
      var o = { ref: abreviado(r), chave: chave(r) };
      nomes.forEach(function (n, i) { o[n] = res[i]; });
      return o;
    });
  }

  raiz.Biblia = {
    versao: VERSAO,
    config: config,
    livros: function () { return LIVROS.slice(); },
    livro: livro,
    lerRef: lerRef,
    rotulo: rotulo,
    abreviado: abreviado,
    chave: chave,
    chaves: chaves,
    capitulo: capitulo,
    versiculo: versiculo,
    enriquecimento: enriquecimento,
    camadas: function () { return Object.keys(CAMADAS); },
  };
  if (typeof module === "object" && module.exports) module.exports = raiz.Biblia;
})(typeof window !== "undefined" ? window : globalThis);
