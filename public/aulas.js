/*!
 * aulas.js — anotações de aulas em vídeo (Diretório-Biblia)
 *
 * Lê o texto no "formato aula" (o que o Gemini do YouTube ou o agente do Claude devolvem)
 * e transforma em JSON para a camada public/enriquecimento/aulas/<livro>/<cap>.json.
 * Precisa do biblia.js carregado antes (usa Biblia.lerRef para entender "Deuteronômio 30").
 *
 *   Aulas.ler(texto, { video, curso, professor, data, fonte }) -> { aulas: [...], avisos: [...] }
 *   Aulas.escrever(aula)            -> texto no formato aula (o caminho de volta, para editar)
 *   Aulas.verificar(aula, transcr.) -> citações entre aspas que não aparecem na transcrição
 *   Aulas.linkTempo(url, "12:06")   -> link do YouTube já no minuto
 *   Aulas.mesclar(lista, aula)      -> lista do capítulo com a aula nova (troca a de mesmo id)
 *
 * Este arquivo NÃO é gerado: edite aqui mesmo.
 */
(function (raiz) {
  "use strict";

  var FORMATO = "aula-1";

  function semAcento(s) { return String(s).normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function norm(s) { return semAcento(s).toLowerCase().replace(/\s+/g, " ").trim(); }
  function slug(s) { return norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40); }
  function B() { return raiz.Biblia; }

  // ---------- minutos ----------
  var T = "\\d{1,2}:\\d{2}(?::\\d{2})?";
  var RE_GRUPO = new RegExp("\\(\\s*(" + T + "(?:\\s*[-–]\\s*" + T + ")?(?:\\s*[,;]\\s*(?:e\\s+)?" + T + "(?:\\s*[-–]\\s*" + T + ")?)*)\\s*\\)", "g");
  var RE_TEMPO = new RegExp("(" + T + ")(?:\\s*[-–]\\s*(" + T + "))?", "g");

  /** "(0:41-1:00; 12:06)" dentro do texto -> ["0:41-1:00", "12:06"] */
  function tempos(texto) {
    var out = [];
    String(texto).replace(RE_GRUPO, function (m, dentro) {
      dentro.replace(RE_TEMPO, function (mm, a, b) { out.push(b ? a + "-" + b : a); });
    });
    return out;
  }
  function segundos(t) {
    var p = String(t).split(/[-–]/)[0].trim().split(":").map(Number);
    return p.reduce(function (acc, n) { return acc * 60 + n; }, 0);
  }

  // ---------- vídeo ----------
  function idVideo(url) {
    var m = String(url || "").match(/(?:youtu\.be\/|[?&]v=|\/(?:live|shorts|embed)\/)([\w-]{11})/);
    return m ? m[1] : "";
  }
  function linkTempo(url, t) {
    var id = idVideo(url);
    if (!id) return url || "";
    return "https://www.youtube.com/watch?v=" + id + (t ? "&t=" + segundos(t) + "s" : "");
  }

  // ---------- títulos de seção ----------
  var SECOES = {
    "legendas": "legendas", "legenda": "legendas",
    "tags": "tags", "cabecalho do topico": "tags", "cabecalho": "tags",
    "topicos gerais": "topicos", "topicos": "topicos", "topico": "topicos",
    "linha do tempo": "linhaDoTempo", "linhadotempo": "linhaDoTempo",
    "palavras": "palavras", "palavra": "palavras", "definicoes": "palavras", "definicao": "palavras",
    "conexoes": "conexoes", "conexao": "conexoes", "referencias": "conexoes", "ref": "conexoes",
    "duvidas": "duvidas", "duvida": "duvidas", "perguntas": "duvidas",
    "sermao pastoral": "sermao", "sermao": "sermao",
    "rascunho": "rascunho", "observacoes": "rascunho",
  };
  var CAMPOS = { "capitulo": "ref", "titulo": "titulo", "video": "video", "curso": "curso", "professor": "professor", "data": "data", "fonte": "fonte" };

  function chaveTitulo(linha) {
    return norm(linha).replace(/^#+\s*/, "").replace(/\s*:$/, "").replace(/[*_]/g, "").trim();
  }
  /** "Deuteronômio Capítulo 30", "Dt 30", "Deuteronômio 30" -> ref do capítulo */
  function refCapitulo(s) {
    var b = B();
    if (!b) return null;
    var t = String(s).replace(/\bcap[ií]tulo\b/gi, " ").replace(/\s+/g, " ").trim();
    var r = b.lerRef(t);
    return r ? { livro: r.livro, cap: r.cap } : null;
  }

  var RE_ITEM = /^\s*(?:[•●▪◦*–-]|\d{1,2}\s*[).])\s+/;
  var RE_NUM = /^\s*\d{1,2}\s*[).]\s+/;
  var RE_DIVISA = /^\s*[-_=*]{3,}\s*$/;

  function novaAula() {
    return {
      formato: FORMATO, id: "", chave: "", livro: "", cap: 0, ref: "", intervalos: [],
      titulo: "", video: "", curso: "", professor: "", data: "", fonte: "",
      legendas: [], tags: [], topicos: [], linhaDoTempo: [], palavras: [], conexoes: [],
      duvidas: [], secoes: [], sermao: [], rascunho: "",
    };
  }
  function item(texto) { texto = texto.trim(); return { texto: texto, tempos: tempos(texto) }; }
  function antesDosDoisPontos(t) {
    var m = t.match(/^(.+?):\s+([\s\S]+)$/);
    return m ? [m[1].trim(), m[2].trim()] : null;
  }

  /**
   * Lê um ou mais capítulos no formato aula.
   * extras (opcional) preenche o que faltar: { video, curso, professor, data, fonte }.
   */
  function ler(texto, extras) {
    extras = extras || {};
    var aulas = [], a = null, secao = null, cab = null, atual = null, buf = [];

    function fecharItem() {
      if (!atual) return;
      var t = atual.linhas.join("\n").trim();
      atual.linhas = null;
      if (t) atual.destino.push(converter(atual.tipo, t, atual.destino));
      atual = null;
    }
    function fecharSecao() {
      fecharItem();
      if (secao === "rascunho" && a) a.rascunho = (a.rascunho ? a.rascunho + "\n" : "") + buf.join("\n").trim();
      if (secao === "sermao" && a) paragrafos(buf).forEach(function (p) { a.sermao.push(item(p)); });
      buf = [];
    }
    function garantirAula() {
      if (!a) { a = novaAula(); aulas.push(a); }
      return a;
    }
    function converter(tipo, t) {
      if (tipo === "legendas") {
        var p = antesDosDoisPontos(t);
        return p ? { tag: tagDe(p[0]), significado: p[1] } : { tag: tagDe(t), significado: "" };
      }
      if (tipo === "palavras") {
        var q = antesDosDoisPontos(t.replace(/^#?palavra\s*:?\s*/i, ""));
        var o = q ? { termo: q[0].replace(/^#/, ""), definicao: q[1].replace(/^#?defini[cç][aã]o\s*:?\s*/i, "") } : { termo: "", definicao: t };
        o.tempos = tempos(t);
        return o;
      }
      if (tipo === "conexoes") {
        var c = antesDosDoisPontos(t.replace(/^#?ref\s*:?\s*/i, ""));
        var refs = [];
        (c ? c[0] : "").split(/\s*(?:→|->|↔|\/|;|\be\b)\s*/).forEach(function (r) {
          var x = B() && B().lerRef(r.replace(/#\?/g, "").trim());
          if (x) refs.push(B().chave(x));
        });
        return { refs: refs, nota: c && refs.length ? c[1] : t, tempos: tempos(t) };
      }
      if (tipo === "duvidas") {
        var d = t.split(/\n?\s*#?resposta\s*:\s*/i);
        return { pergunta: d[0].replace(/^#?(?:d[uú]vida|pergunta)\s*:\s*/i, "").trim(), resposta: (d[1] || "").trim(), tempos: tempos(t) };
      }
      return item(t);
    }
    function tagDe(s) { s = s.trim(); return s.charAt(0) === "#" ? s : "#" + s; }

    String(texto).replace(/\r/g, "").split("\n").forEach(function (linha) {
      // tira negrito/itálico de markdown que o Gemini às vezes coloca (**TÓPICOS**, __x__)
      var bruta = linha.replace(/\*\*|__/g, "").replace(/^(\s*)#{1,6}\s+(?=[A-Za-zÀ-ú])(?=[^#]*$)/, "$1").replace(/\s+$/, "");
      if (RE_DIVISA.test(bruta)) return;
      var limpa = bruta.trim();
      var k = chaveTitulo(limpa);

      // CAMPO: valor (CAPÍTULO, TÍTULO, VÍDEO...) — só fora de seção ou no começo de uma aula
      var campo = limpa.match(/^#*\s*([A-Za-zÀ-ú]+)\s*:\s*(.+)$/);
      if (campo && CAMPOS[norm(campo[1])] && (secao == null || CAMPOS[norm(campo[1])] === "ref")) {
        var nome = CAMPOS[norm(campo[1])], valor = campo[2].trim();
        if (nome === "ref") {
          fecharSecao(); secao = null;
          a = novaAula(); aulas.push(a);
          var rc = refCapitulo(valor);
          if (rc) { a.livro = rc.livro; a.cap = rc.cap; } else a.ref = valor;
        } else garantirAula()[nome] = valor;
        return;
      }
      // título de seção (LEGENDAS, TÓPICOS GERAIS, #sermao pastoral: ..., SEÇÃO: ...)
      var secaoLivre = limpa.match(/^#*\s*se[cç][aã]o\s*:\s*(.+)$/i);
      var mesmaLinha = limpa.match(/^#+\s*([^:#]+?)\s*:\s*(.+)$/);
      var nomeSec = SECOES[k] || (mesmaLinha && SECOES[chaveTitulo(mesmaLinha[1])]);
      if (secaoLivre || nomeSec || (/^#/.test(limpa) && !RE_ITEM.test(limpa) && ["legendas", "tags", "rascunho"].indexOf(secao) < 0)) {
        fecharSecao();
        garantirAula();
        if (secaoLivre || !nomeSec) {
          var tit = secaoLivre ? secaoLivre[1].trim() : limpa;
          cab = { titulo: tit, tags: (tit.match(/#[^\s#]+(?:\s+[^\s#]+)*/g) || []).map(function (x) { return x.trim(); }), numerada: false, itens: [] };
          a.secoes.push(cab);
          secao = "secao";
        } else {
          secao = nomeSec; cab = null;
          if (mesmaLinha && !SECOES[k]) {
            // "#sermao pastoral: texto" ou "#definicao: termo: def"
            var resto = mesmaLinha[2];
            if (secao === "sermao" || secao === "rascunho") buf.push(resto);
            else atual = { tipo: secao, destino: destinoDe(secao), linhas: [resto] };
          }
        }
        return;
      }
      if (!a) {
        if (limpa) { garantirAula(); secao = "rascunho"; buf.push(limpa); }
        return;
      }
      if (secao === "rascunho" || secao === "sermao") {
        if (secao === "sermao" && RE_ITEM.test(bruta)) { buf.push(""); buf.push(bruta.replace(RE_ITEM, "")); buf.push(""); }
        else buf.push(bruta);
        return;
      }
      if (secao === "tags") {
        if (!limpa) return;
        if (RE_ITEM.test(bruta) || /^#/.test(limpa)) {
          (limpa.replace(RE_ITEM, "").match(/#[^\s#,;]+/g) || [tagDe(limpa.replace(RE_ITEM, ""))]).forEach(function (t) {
            if (a.tags.indexOf(t) < 0) a.tags.push(t);
          });
        } else {
          var r = refCapitulo(limpa);
          if (r && !a.livro) { a.livro = r.livro; a.cap = r.cap; }
          else if (!r && !a.titulo) a.titulo = limpa;
        }
        return;
      }
      if (secao == null) { secao = "rascunho"; buf.push(bruta); return; }

      // seções de lista
      var destino = destinoDe(secao);
      var ehDuvida = secao === "duvidas" && /^#?(?:d[uú]vida|pergunta)\s*:/i.test(limpa);
      if (RE_ITEM.test(bruta) || ehDuvida || (!atual && limpa)) {
        fecharItem();
        if (cab && RE_NUM.test(bruta)) cab.numerada = true;
        atual = { tipo: secao === "secao" ? "item" : secao, destino: destino, linhas: [bruta.replace(RE_ITEM, "")] };
      } else if (atual) {
        atual.linhas.push(limpa);
      }
    });
    fecharSecao();

    function destinoDe(s) { return s === "secao" ? cab.itens : a[s]; }

    var avisos = [];
    aulas = aulas.filter(function (x) {
      return x.livro || x.ref || x.topicos.length || x.sermao.length || x.secoes.length;
    });
    aulas.forEach(function (x) {
      ["video", "curso", "professor", "data", "fonte"].forEach(function (c) { if (!x[c] && extras[c]) x[c] = extras[c]; });
      completar(x);
      x.avisos = avisosDe(x);
      x.avisos.forEach(function (m) { avisos.push((x.ref || "?") + ": " + m); });
    });
    if (!aulas.length) avisos.push("Não encontrei nenhuma aula no texto. Confira se começa com CAPÍTULO: Livro N.");
    return { aulas: aulas, avisos: avisos };
  }

  function paragrafos(linhas) {
    return linhas.join("\n").split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(Boolean);
  }

  function completar(x) {
    var b = B();
    if (x.livro && b) {
      var L = b.livro(x.livro);
      x.chave = x.livro + " " + x.cap;
      x.ref = L.nome + " " + x.cap;
      x.intervalos = [[x.livro, x.cap, null, x.cap, null]];
    }
    if (!x.titulo) x.titulo = x.ref;
    x.id = [x.livro || "sem-livro", x.cap || 0, slug(x.curso) || idVideo(x.video) || "aula"].join("-");
    x.tags = x.tags.filter(function (t, i, l) { return l.indexOf(t) === i; });
    return x;
  }

  function avisosDe(x) {
    var o = [];
    if (!x.livro) o.push("falta o capítulo (linha CAPÍTULO: Livro N)");
    if (!x.video) o.push("falta o link do vídeo (sem ele os minutos não viram link)");
    [["topicos", "Tópico"], ["linhaDoTempo", "Linha do tempo"], ["sermao", "Sermão"]].forEach(function (p) {
      x[p[0]].forEach(function (it) {
        if (!it.tempos.length) o.push(p[1] + " sem minuto: " + resumo(it.texto));
        else if (!/["“”]/.test(it.texto)) o.push(p[1] + " sem aspas (só pode trecho dito no vídeo): " + resumo(it.texto));
      });
    });
    return o;
  }
  function resumo(t) { t = String(t).replace(/\s+/g, " "); return t.length > 70 ? t.slice(0, 67) + "…" : t; }

  // ---------- caminho de volta: JSON -> texto ----------
  function escrever(x) {
    var L = [];
    L.push("CAPÍTULO: " + (x.ref || ""));
    if (x.titulo && x.titulo !== x.ref) L.push("TÍTULO: " + x.titulo);
    ["video", "curso", "professor", "data", "fonte"].forEach(function (c) {
      if (x[c]) L.push({ video: "VÍDEO", curso: "CURSO", professor: "PROFESSOR", data: "DATA", fonte: "FONTE" }[c] + ": " + x[c]);
    });
    function bloco(titulo, linhas) { if (linhas.length) { L.push("", titulo); linhas.forEach(function (l) { L.push(l); }); } }
    function lista(itens, num, f) {
      return itens.map(function (it, i) {
        var t = (f ? f(it) : it.texto).split("\n");
        return (num ? (i + 1) + ") " : "• ") + t[0] + (t.length > 1 ? "\n" + t.slice(1).join("\n") : "");
      });
    }
    bloco("LEGENDAS", lista(x.legendas, false, function (l) { return l.tag + (l.significado ? ": " + l.significado : ""); }));
    bloco("TAGS", lista(x.tags.map(function (t) { return { texto: t }; })));
    bloco("TÓPICOS GERAIS", lista(x.topicos));
    bloco("LINHA DO TEMPO", lista(x.linhaDoTempo, true));
    bloco("PALAVRAS", lista(x.palavras, false, function (p) { return (p.termo ? p.termo + ": " : "") + p.definicao; }));
    bloco("CONEXÕES", lista(x.conexoes, false, function (c) {
      var b = B();
      var refs = c.refs.map(function (r) { return b ? b.abreviado(r) : r; }).join(" → ");
      return (refs ? refs + ": " : "") + c.nota;
    }));
    bloco("DÚVIDAS", [].concat.apply([], x.duvidas.map(function (d) {
      return ["• Pergunta: " + d.pergunta].concat(d.resposta ? ["Resposta: " + d.resposta] : []);
    })));
    x.secoes.forEach(function (s) { bloco("SEÇÃO: " + s.titulo, lista(s.itens, s.numerada)); });
    bloco("SERMÃO PASTORAL", x.sermao.map(function (s, i) { return (i ? "\n" : "") + s.texto; }));
    if (x.rascunho) bloco("RASCUNHO", [x.rascunho]);
    return L.join("\n") + "\n";
  }

  // ---------- regra 1: só trechos ditos no vídeo ----------
  function citacoes(x) {
    var textos = [];
    function add(t) { if (t) textos.push(t); }
    x.topicos.concat(x.linhaDoTempo, x.sermao).forEach(function (i) { add(i.texto); });
    x.palavras.forEach(function (p) { add(p.definicao); });
    x.conexoes.forEach(function (c) { add(c.nota); });
    x.secoes.forEach(function (s) { s.itens.forEach(function (i) { add(i.texto); }); });
    var out = [];
    textos.join("\n").replace(/["“]([^"“”]{6,}?)["”]/g, function (m, c) { out.push(c.trim()); });
    return out;
  }
  function soPalavras(s) { return " " + norm(s).replace(/[^a-z0-9]+/g, " ").trim() + " "; }
  /** Devolve as citações (entre aspas) que não estão na transcrição colada. */
  function verificar(x, transcricao) {
    var t = String(transcricao || "").split("\n").filter(function (l) { return !new RegExp("^\\s*" + T + "\\s*$").test(l); }).join(" ");
    var alvo = soPalavras(t);
    return citacoes(x).filter(function (c) {
      var p = soPalavras(c).replace(/\s(?:\.\.\.|…)\s/g, " ").trim();
      return p && alvo.indexOf(" " + p + " ") < 0;
    });
  }

  function mesclar(lista, aula) {
    var l = (lista || []).filter(function (x) { return x.id !== aula.id; });
    l.push(aula);
    return l;
  }
  function caminho(x) { return "enriquecimento/aulas/" + x.livro + "/" + x.cap + ".json"; }

  raiz.Aulas = {
    formato: FORMATO,
    ler: ler, escrever: escrever, verificar: verificar, citacoes: citacoes, mesclar: mesclar, caminho: caminho,
    tempos: tempos, segundos: segundos, idVideo: idVideo, linkTempo: linkTempo,
  };
  if (typeof module === "object" && module.exports) module.exports = raiz.Aulas;
})(typeof window !== "undefined" ? window : globalThis);
