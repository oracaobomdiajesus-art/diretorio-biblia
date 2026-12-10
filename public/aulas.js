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

  // ---------- ligações: [Dt 30.19; Dt 30.15-20; título: A vida ou a morte; evento: Voltar ao Senhor] ----------
  /** Tira do fim do texto os colchetes de ligação. Devolve { texto, liga } (liga = null se não tiver). */
  function separarLiga(t) {
    var liga = null, ponto = false;
    for (;;) {
      var m = t.match(/\s*\[([^\[\]]+)\]\s*(\.?)\s*$/);
      if (!m) break;
      var l = { refs: [], intervalos: [], titulos: [], eventos: [] }, ok = true;
      m[1].split(/\s*;\s*/).forEach(function (p) {
        if (!p) return;
        var mt = p.match(/^t[ií]tulo\s*:\s*(.+)$/i), me = p.match(/^evento\s*:\s*(.+)$/i);
        if (mt) l.titulos.push(mt[1].trim());
        else if (me) l.eventos.push(me[1].trim());
        else {
          var r = B() && B().lerRef(p.replace(/\bcap[ií]tulo\b/gi, " ").trim());
          if (!r) { ok = false; return; }
          l.refs.push(B().chave(r));
          l.intervalos.push(r.vs ? [r.livro, r.cap, r.vs[0], r.cap, r.vs[r.vs.length - 1]] : [r.livro, r.cap, null, r.cap, null]);
        }
      });
      if (!ok) break;
      if (m[2]) ponto = true;
      t = t.slice(0, m.index);
      if (liga) ["refs", "intervalos", "titulos", "eventos"].forEach(function (k) { l[k] = l[k].concat(liga[k]); });
      liga = l;
    }
    t = t.trim();
    if (ponto && !/[.!?;:)"”]$/.test(t)) t += ".";
    return { texto: t, liga: liga };
  }
  function ligaTexto(l) {
    if (!l) return "";
    var b = B();
    var partes = l.refs.map(function (r) { return b ? b.abreviado(r) : r; })
      .concat(l.titulos.map(function (x) { return "título: " + x; }), l.eventos.map(function (x) { return "evento: " + x; }));
    return partes.length ? " [" + partes.join("; ") + "]" : "";
  }
  function comLiga(o, liga) { if (liga) o.liga = liga; return o; }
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
      if (t) {
        var sl = atual.tipo === "legendas" ? { texto: t, liga: null } : separarLiga(t);
        atual.destino.push(comLiga(converter(atual.tipo, sl.texto), sl.liga));
      }
      atual = null;
    }
    function fecharSecao() {
      fecharItem();
      if (secao === "rascunho" && a) a.rascunho = (a.rascunho ? a.rascunho + "\n" : "") + buf.join("\n").trim();
      if (secao === "sermao" && a) paragrafos(buf).forEach(function (p) { var sl = separarLiga(p); a.sermao.push(comLiga(item(sl.texto), sl.liga)); });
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
    // regra: toda nota leva a referência bíblica (conferida no texto), além do minuto
    var semRef = 0;
    function exigir(it) { if (!it.liga || !it.liga.refs.length) { semRef++; o.push("Sem referência bíblica: " + resumo(it.texto || it.pergunta || it.definicao || "")); } }
    x.topicos.concat(x.linhaDoTempo, x.palavras, x.duvidas, x.sermao).forEach(exigir);
    x.secoes.forEach(function (s) { s.itens.forEach(exigir); });
    x.conexoes.forEach(function (c) { if (!c.refs.length && !(c.liga && c.liga.refs.length)) { semRef++; o.push("Sem referência bíblica: " + resumo(c.nota)); } });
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
        var t = ((f ? f(it) : it.texto) + ligaTexto(it.liga)).split("\n");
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
      return d.resposta ? ["• Pergunta: " + d.pergunta, "Resposta: " + d.resposta + ligaTexto(d.liga)] : ["• Pergunta: " + d.pergunta + ligaTexto(d.liga)];
    })));
    x.secoes.forEach(function (s) { bloco("SEÇÃO: " + s.titulo, lista(s.itens, s.numerada)); });
    bloco("SERMÃO PASTORAL", x.sermao.map(function (s, i) { return (i ? "\n" : "") + s.texto + ligaTexto(s.liga); }));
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

  /** Todas as ligações de uma aula: [{ secao, texto, liga }] */
  function ligacoes(x) {
    var out = [];
    function ver(secao, it, texto) { if (it.liga) out.push({ secao: secao, texto: texto, liga: it.liga }); }
    x.topicos.forEach(function (i) { ver("Tópicos gerais", i, i.texto); });
    x.linhaDoTempo.forEach(function (i) { ver("Linha do tempo", i, i.texto); });
    x.palavras.forEach(function (i) { ver("Palavras", i, (i.termo ? i.termo + ": " : "") + i.definicao); });
    x.conexoes.forEach(function (i) {
      // os versículos da própria conexão (Dt 32.35 → Rm 12.19) também são ligações
      var l = i.liga ? JSON.parse(JSON.stringify(i.liga)) : { refs: [], intervalos: [], titulos: [], eventos: [] };
      i.refs.forEach(function (c) {
        if (l.refs.indexOf(c) >= 0) return;
        var r = B() && B().lerRef(c);
        if (!r) return;
        l.refs.push(c);
        l.intervalos.push(r.vs ? [r.livro, r.cap, r.vs[0], r.cap, r.vs[r.vs.length - 1]] : [r.livro, r.cap, null, r.cap, null]);
      });
      if (l.refs.length || l.titulos.length || l.eventos.length) out.push({ secao: "Conexões", texto: i.nota, liga: l });
    });
    x.duvidas.forEach(function (i) { ver("Dúvidas", i, i.pergunta); });
    x.secoes.forEach(function (s) { s.itens.forEach(function (i) { ver(s.titulo, i, i.texto); }); });
    x.sermao.forEach(function (i) { ver("Sermão pastoral", i, i.texto); });
    return out;
  }

  // ---------- biblioteca de legendas e tags ----------
  // Junta as tags de todas as aulas (e as etiquetas do Glossário) numa lista que cresce sozinha.
  // Grafias diferentes da mesma tag (#Alianca, #alianca, #aliança) ficam juntas pela chave.
  function chaveTag(t) {
    return String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/^#/, "").replace(/[\s_\-.]+/g, "");
  }
  // todas as tags de uma aula: legendas (com o significado), TAGS e as # dos títulos das seções
  function tagsDe(x) {
    var out = [];
    (x.legendas || []).forEach(function (l) { out.push({ tag: l.tag, onde: "legenda", significado: l.significado || "" }); });
    (x.tags || []).forEach(function (t) { out.push({ tag: t, onde: "tags" }); });
    (x.secoes || []).forEach(function (s) { (s.tags || []).forEach(function (t) { out.push({ tag: t, onde: "seção" }); }); });
    return out.filter(function (o) { return chaveTag(o.tag); });
  }
  // base: { "#Tag": { significado, tipo: "genérica"|"específica", inclui: ["#OutraGrafia"] } }
  // fontes: [{ id, ref, tags: [{tag, onde, significado}] , origem }]
  function biblioteca(base, fontes) {
    var por = {}, apelido = {};
    function entrada(tag) {
      var c = chaveTag(tag);
      c = apelido[c] || c;
      if (!por[c]) por[c] = { tag: tag, chave: c, significado: "", outrosSignificados: [], tipo: "", variantes: [], usos: 0, aulas: [], origens: [], _f: {} , _base: false };
      return por[c];
    }
    Object.keys(base || {}).forEach(function (t) {
      var b = base[t] || {}, e = entrada(t);
      e.tag = t; e._base = true; e.significado = b.significado || ""; e.tipo = b.tipo || "";
      if (e.origens.indexOf("base") < 0) e.origens.push("base");
      (b.inclui || []).forEach(function (o) { apelido[chaveTag(o)] = e.chave; });
    });
    (fontes || []).forEach(function (f) {
      var vistas = {};
      f.tags.forEach(function (o) {
        var e = entrada(o.tag);
        if (e.variantes.indexOf(o.tag) < 0 && o.tag !== e.tag) e.variantes.push(o.tag);
        e._f[o.tag] = (e._f[o.tag] || 0) + (o.onde === "legenda" ? 100 : 1) + (/[A-ZÀ-Ú]/.test(o.tag) ? 10 : 0) - (/\s/.test(o.tag) ? 5 : 0);
        var sig = (o.significado || "").trim();
        if (sig) {
          if (!e.significado) e.significado = sig;
          else if (sig !== e.significado && e.outrosSignificados.indexOf(sig) < 0) e.outrosSignificados.push(sig);
        }
        if (!vistas[e.chave]) {
          vistas[e.chave] = 1; e.usos++;
          if (f.id && e.aulas.every(function (a) { return a.id !== f.id; })) e.aulas.push({ id: f.id, chave: f.chave || "", ref: f.ref || "" });
        }
        if (e.origens.indexOf(f.origem || "aulas") < 0) e.origens.push(f.origem || "aulas");
      });
    });
    return Object.keys(por).map(function (c) {
      var e = por[c];
      if (!e._base) {
        // a grafia preferida: a da legenda, depois a com maiúsculas e sem espaço, depois a mais usada
        var melhor = Object.keys(e._f).sort(function (a, b) { return e._f[b] - e._f[a]; })[0];
        if (melhor && melhor !== e.tag) { e.variantes = e.variantes.filter(function (v) { return v !== melhor; }); e.variantes.push(e.tag); e.tag = melhor; }
      }
      e.variantes = e.variantes.filter(function (v, i, l) { return v !== e.tag && l.indexOf(v) === i; }).sort();
      // genérica: marcada na base ou usada em 2 aulas ou mais (as etiquetas do Glossário contam só como uso)
      if (!e.tipo) e.tipo = e.aulas.length >= 2 ? "genérica" : "específica";
      e.semSignificado = !e.significado;
      delete e._f; delete e._base;
      return e;
    }).sort(function (a, b) { return (a.tipo === b.tipo ? 0 : a.tipo === "genérica" ? -1 : 1) || b.usos - a.usos || a.chave.localeCompare(b.chave); });
  }
  // confere as tags de uma aula com a biblioteca: grafia diferente e tags novas
  function conferirTags(x, bib) {
    var por = {}, out = { grafias: [], novas: [] }, vistas = {};
    (bib || []).forEach(function (e) {
      por[e.chave] = e;
      e.variantes.forEach(function (v) { por[chaveTag(v)] = e; });
    });
    tagsDe(x).forEach(function (o) {
      if (vistas[o.tag]) return;
      vistas[o.tag] = 1;
      var e = por[chaveTag(o.tag)];
      if (!e) out.novas.push(o);
      else if (e.tag !== o.tag) out.grafias.push({ tag: o.tag, biblioteca: e.tag });
    });
    return out;
  }
  // a lista que vai no fim dos prompts
  function bibliotecaTexto(bib, todas) {
    return (bib || []).filter(function (e) { return todas || e.tipo === "genérica"; }).map(function (e) {
      return "• " + e.tag + (e.significado ? ": " + e.significado : "");
    }).join("\n");
  }

  function mesclar(lista, aula) {
    var l = (lista || []).filter(function (x) { return x.id !== aula.id; });
    l.push(aula);
    return l;
  }
  function caminho(x) { return "enriquecimento/aulas/" + x.livro + "/" + x.cap + ".json"; }

  raiz.Aulas = {
    formato: FORMATO,
    ler: ler, escrever: escrever, ligacoes: ligacoes, separarLiga: separarLiga, verificar: verificar, citacoes: citacoes, mesclar: mesclar, caminho: caminho,
    tempos: tempos, segundos: segundos, idVideo: idVideo, linkTempo: linkTempo,
    chaveTag: chaveTag, tagsDe: tagsDe, biblioteca: biblioteca, conferirTags: conferirTags, bibliotecaTexto: bibliotecaTexto,
  };
  if (typeof module === "object" && module.exports) module.exports = raiz.Aulas;
})(typeof window !== "undefined" ? window : globalThis);
