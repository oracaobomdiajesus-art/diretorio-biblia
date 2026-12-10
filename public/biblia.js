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
  var LIVROS = [[1,"gn","Gênesis","Gn","GEN","Genesis","Pentateuco","AT",[31,25,24,26,32,22,24,22,29,32,32,20,18,24,21,16,27,33,38,18,34,24,20,67,34,35,46,22,35,43,55,32,20,31,29,42,36,30,23,23,57,38,33,34,28,34,31,22,33,26]],[2,"ex","Êxodo","Êx","EXO","Exodus","Pentateuco","AT",[22,25,22,31,23,30,25,32,35,29,10,51,22,31,27,36,16,27,25,26,36,31,33,18,40,37,21,43,46,38,18,35,23,35,35,38,29,31,43,38]],[3,"lv","Levítico","Lv","LEV","Leviticus","Pentateuco","AT",[17,16,17,35,19,30,38,36,24,20,47,8,59,57,33,34,16,30,37,27,24,33,44,23,55,46,34]],[4,"nm","Números","Nm","NUM","Numbers","Pentateuco","AT",[54,34,51,49,30,27,89,26,23,36,35,16,33,45,41,50,13,32,22,29,35,41,30,25,17,65,23,31,40,16,54,42,56,29,34,13]],[5,"dt","Deuteronômio","Dt","DEU","Deuteronomy","Pentateuco","AT",[46,37,29,49,33,25,26,20,29,22,32,32,18,29,23,22,20,22,21,20,23,30,25,22,19,19,26,68,29,20,30,52,29,12]],[6,"js","Josué","Js","JOS","Joshua","Históricos","AT",[18,24,17,24,15,27,26,35,27,43,23,24,33,15,63,10,18,28,51,9,45,34,16,33]],[7,"jz","Juízes","Jz","JDG","Judges","Históricos","AT",[36,23,31,24,32,40,25,35,57,18,40,15,25,20,20,31,13,31,30,48,25]],[8,"rt","Rute","Rt","RUT","Ruth","Históricos","AT",[22,23,18,22]],[9,"1sm","1 Samuel","1 Sm","1SA","1 Samuel","Históricos","AT",[28,36,21,22,12,21,17,22,27,27,15,25,23,52,35,23,58,30,24,43,15,23,29,22,44,25,12,25,11,31,13]],[10,"2sm","2 Samuel","2 Sm","2SA","2 Samuel","Históricos","AT",[27,32,39,12,25,23,29,18,13,19,27,31,39,33,37,23,29,33,43,26,22,51,39,25]],[11,"1rs","1 Reis","1 Rs","1KI","1 Kings","Históricos","AT",[53,46,28,34,18,38,51,66,28,29,43,33,34,31,34,34,24,46,21,43,29,53]],[12,"2rs","2 Reis","2 Rs","2KI","2 Kings","Históricos","AT",[18,25,27,44,27,33,20,29,37,36,21,21,25,29,38,20,41,37,37,21,26,20,37,20,30]],[13,"1cr","1 Crônicas","1 Cr","1CH","1 Chronicles","Históricos","AT",[54,55,24,43,26,81,40,40,44,14,47,40,14,17,29,43,27,17,19,8,30,19,32,31,31,32,34,21,30]],[14,"2cr","2 Crônicas","2 Cr","2CH","2 Chronicles","Históricos","AT",[17,18,17,22,14,42,22,18,31,19,23,16,22,15,19,14,19,34,11,37,20,12,21,27,28,23,9,27,36,27,21,33,25,33,27,23]],[15,"ed","Esdras","Ed","EZR","Ezra","Históricos","AT",[11,70,13,24,17,22,28,36,15,44]],[16,"ne","Neemias","Ne","NEH","Nehemiah","Históricos","AT",[11,20,32,23,18,19,73,18,38,39,36,47,31]],[17,"et","Ester","Et","EST","Esther","Históricos","AT",[22,23,15,17,14,14,10,17,32,3]],[18,"job","Jó","Jó","JOB","Job","Poéticos","AT",[22,13,26,21,27,30,21,22,35,22,20,25,28,22,35,22,16,21,29,29,34,30,17,25,6,14,23,28,25,31,40,22,33,37,16,33,24,41,30,24,34,17]],[19,"sl","Salmos","Sl","PSA","Psalms","Poéticos","AT",[6,12,8,8,12,10,17,9,20,18,7,8,6,7,5,11,15,50,14,9,13,31,6,10,22,12,14,9,11,12,24,11,22,22,28,12,40,22,13,17,13,11,5,26,17,11,9,14,20,23,19,9,6,7,23,13,11,11,17,12,8,12,11,10,13,20,7,35,36,5,24,20,28,23,10,12,20,72,13,19,16,8,18,12,13,17,7,18,52,17,16,15,5,23,11,13,12,9,9,5,8,28,22,35,45,48,43,13,31,7,10,10,9,8,18,19,2,29,176,7,8,9,4,8,5,6,5,6,8,8,3,18,3,3,21,26,9,8,24,13,10,7,12,15,21,10,20,14,9,6]],[20,"pv","Provérbios","Pv","PRO","Proverbs","Poéticos","AT",[33,22,35,27,23,35,27,36,18,32,31,28,25,35,33,33,28,24,29,30,31,29,35,34,28,28,27,28,27,33,31]],[21,"ec","Eclesiastes","Ec","ECC","Ecclesiastes","Poéticos","AT",[18,26,22,16,20,12,29,17,18,20,10,14]],[22,"ct","Cantares","Ct","SNG","Song of Solomon","Poéticos","AT",[17,17,11,16,16,13,13,14]],[23,"is","Isaías","Is","ISA","Isaiah","Profetas Maiores","AT",[31,22,26,6,30,13,25,22,21,34,16,6,22,32,9,14,14,7,25,6,17,25,18,23,12,21,13,29,24,33,9,20,24,17,10,22,38,22,8,31,29,25,28,28,25,13,15,22,26,11,23,15,12,17,13,12,21,14,21,22,11,12,19,12,25,24]],[24,"jr","Jeremias","Jr","JER","Jeremiah","Profetas Maiores","AT",[19,37,25,31,31,30,34,22,26,25,23,17,27,22,21,21,27,23,15,18,14,30,40,10,38,24,22,17,32,24,40,44,26,22,19,32,21,28,18,16,18,22,13,30,5,28,7,47,39,46,64,34]],[25,"lm","Lamentações","Lm","LAM","Lamentations","Profetas Maiores","AT",[22,22,66,22,22]],[26,"ez","Ezequiel","Ez","EZK","Ezekiel","Profetas Maiores","AT",[28,10,27,17,17,14,27,18,11,22,25,28,23,23,8,63,24,32,14,48,32,31,49,27,17,21,36,26,21,26,18,32,33,31,15,38,28,23,29,49,26,20,27,31,25,24,23,35]],[27,"dn","Daniel","Dn","DAN","Daniel","Profetas Maiores","AT",[21,49,30,37,31,28,28,27,27,21,45,13]],[28,"os","Oséias","Os","HOS","Hosea","Profetas Menores","AT",[11,23,5,19,15,11,16,14,17,15,12,14,16,9]],[29,"jl","Joel","Jl","JOL","Joel","Profetas Menores","AT",[20,32,21]],[30,"am","Amós","Am","AMO","Amos","Profetas Menores","AT",[15,16,15,13,27,14,17,14,15]],[31,"ob","Obadias","Ob","OBA","Obadiah","Profetas Menores","AT",[21]],[32,"jn","Jonas","Jn","JON","Jonah","Profetas Menores","AT",[17,10,10,11]],[33,"mq","Miquéias","Mq","MIC","Micah","Profetas Menores","AT",[16,13,12,13,15,16,20]],[34,"na","Naum","Na","NAM","Nahum","Profetas Menores","AT",[15,13,19]],[35,"hc","Habacuque","Hc","HAB","Habakkuk","Profetas Menores","AT",[17,20,19]],[36,"sf","Sofonias","Sf","ZEP","Zephaniah","Profetas Menores","AT",[18,15,20]],[37,"ag","Ageu","Ag","HAG","Haggai","Profetas Menores","AT",[15,23]],[38,"zc","Zacarias","Zc","ZEC","Zechariah","Profetas Menores","AT",[21,13,10,14,11,15,14,23,17,12,17,14,9,21]],[39,"ml","Malaquias","Ml","MAL","Malachi","Profetas Menores","AT",[14,17,18,6]],[40,"mt","Mateus","Mt","MAT","Matthew","Evangelhos","NT",[25,23,17,25,48,34,29,34,38,42,30,50,58,36,39,28,27,35,30,34,46,46,39,51,46,75,66,20]],[41,"mc","Marcos","Mc","MRK","Mark","Evangelhos","NT",[45,28,35,41,43,56,37,38,50,52,33,44,37,72,47,20]],[42,"lc","Lucas","Lc","LUK","Luke","Evangelhos","NT",[80,52,38,44,39,49,50,56,61,42,54,59,35,35,32,31,37,43,48,47,38,71,56,53]],[43,"jo","João","Jo","JHN","John","Evangelhos","NT",[51,25,36,54,47,71,53,59,41,42,57,50,38,31,27,33,26,40,42,31,25]],[44,"at","Atos","At","ACT","Acts","Histórico (NT)","NT",[26,47,26,37,42,15,60,40,43,48,30,25,52,28,41,40,34,28,41,38,40,30,35,27,27,32,44,31]],[45,"rm","Romanos","Rm","ROM","Romans","Cartas Paulinas","NT",[32,29,31,25,21,23,25,39,33,21,36,21,14,23,33,27]],[46,"1co","1 Coríntios","1 Co","1CO","1 Corinthians","Cartas Paulinas","NT",[31,16,23,21,13,20,40,13,27,33,34,31,13,40,58,24]],[47,"2co","2 Coríntios","2 Co","2CO","2 Corinthians","Cartas Paulinas","NT",[24,17,18,18,21,18,16,24,15,18,33,21,13]],[48,"gl","Gálatas","Gl","GAL","Galatians","Cartas Paulinas","NT",[24,21,29,31,26,18]],[49,"ef","Efésios","Ef","EPH","Ephesians","Cartas Paulinas","NT",[23,22,21,32,33,24]],[50,"fp","Filipenses","Fp","PHP","Philippians","Cartas Paulinas","NT",[30,30,21,23]],[51,"cl","Colossenses","Cl","COL","Colossians","Cartas Paulinas","NT",[29,23,25,18]],[52,"1ts","1 Tessalonicenses","1 Ts","1TH","1 Thessalonians","Cartas Paulinas","NT",[10,20,13,18,28]],[53,"2ts","2 Tessalonicenses","2 Ts","2TH","2 Thessalonians","Cartas Paulinas","NT",[12,17,18]],[54,"1tm","1 Timóteo","1 Tm","1TI","1 Timothy","Cartas Paulinas","NT",[20,15,16,16,25,21]],[55,"2tm","2 Timóteo","2 Tm","2TI","2 Timothy","Cartas Paulinas","NT",[18,26,17,22]],[56,"tt","Tito","Tt","TIT","Titus","Cartas Paulinas","NT",[16,15,15]],[57,"fm","Filemom","Fm","PHM","Philemon","Cartas Paulinas","NT",[25]],[58,"hb","Hebreus","Hb","HEB","Hebrews","Cartas Gerais","NT",[14,18,19,16,14,20,28,13,28,39,40,29,25]],[59,"tg","Tiago","Tg","JAS","James","Cartas Gerais","NT",[27,26,18,17,20]],[60,"1pe","1 Pedro","1 Pe","1PE","1 Peter","Cartas Gerais","NT",[25,25,22,19,14]],[61,"2pe","2 Pedro","2 Pe","2PE","2 Peter","Cartas Gerais","NT",[21,22,18]],[62,"1jo","1 João","1 Jo","1JN","1 John","Cartas Gerais","NT",[10,29,24,21,21]],[63,"2jo","2 João","2 Jo","2JN","2 John","Cartas Gerais","NT",[13]],[64,"3jo","3 João","3 Jo","3JN","3 John","Cartas Gerais","NT",[15]],[65,"jd","Judas","Jd","JUD","Jude","Cartas Gerais","NT",[25]],[66,"ap","Apocalipse","Ap","REV","Revelation","Profético (NT)","NT",[20,29,22,11,14,17,17,13,21,11,19,18,18,20,8,21,18,24,21,15,27,21]]];
  // nome normalizado -> slug (com acento e sem acento)
  var NOMES = {"exato":{"gn":"gn","gênesis":"gn","gen":"gn","genesis":"gn","gên":"gn","ex":"ex","êxodo":"ex","êx":"ex","exo":"ex","exodus":"ex","lv":"lv","levítico":"lv","lev":"lv","leviticus":"lv","nm":"nm","números":"nm","num":"nm","numbers":"nm","núm":"nm","dt":"dt","deuteronômio":"dt","deu":"dt","deuteronomy":"dt","deut":"dt","deuteronómio":"dt","js":"js","josué":"js","jos":"js","joshua":"js","jz":"jz","juízes":"jz","jdg":"jz","judges":"jz","jui":"jz","rt":"rt","rute":"rt","rut":"rt","ruth":"rt","1sm":"1sm","1samuel":"1sm","1sa":"1sm","1sam":"1sm","2sm":"2sm","2samuel":"2sm","2sa":"2sm","2sam":"2sm","1rs":"1rs","1reis":"1rs","1ki":"1rs","1kings":"1rs","2rs":"2rs","2reis":"2rs","2ki":"2rs","2kings":"2rs","1cr":"1cr","1crônicas":"1cr","1ch":"1cr","1chronicles":"1cr","1crónicas":"1cr","2cr":"2cr","2crônicas":"2cr","2ch":"2cr","2chronicles":"2cr","2crónicas":"2cr","ed":"ed","esdras":"ed","ezr":"ed","ezra":"ed","esd":"ed","ne":"ne","neemias":"ne","neh":"ne","nehemiah":"ne","et":"et","ester":"et","est":"et","esther":"et","job":"job","jó":"job","sl":"sl","salmos":"sl","psa":"sl","psalms":"sl","salmo":"sl","sal":"sl","psalm":"sl","pv":"pv","provérbios":"pv","pro":"pv","proverbs":"pv","prov":"pv","ec":"ec","eclesiastes":"ec","ecc":"ec","ecclesiastes":"ec","ecl":"ec","ct":"ct","cantares":"ct","sng":"ct","songofsolomon":"ct","cânticos":"ct","cânticodoscânticos":"ct","cantaresdesalomão":"ct","cant":"ct","songofsongs":"ct","is":"is","isaías":"is","isa":"is","isaiah":"is","jr":"jr","jeremias":"jr","jer":"jr","jeremiah":"jr","lm":"lm","lamentações":"lm","lam":"lm","lamentations":"lm","lamentaçõesdejeremias":"lm","ez":"ez","ezequiel":"ez","ezk":"ez","ezekiel":"ez","eze":"ez","dn":"dn","daniel":"dn","dan":"dn","os":"os","oséias":"os","hos":"os","hosea":"os","oseias":"os","jl":"jl","joel":"jl","jol":"jl","am":"am","amós":"am","amo":"am","amos":"am","ob":"ob","obadias":"ob","oba":"ob","obadiah":"ob","abd":"ob","abdias":"ob","jn":"jn","jonas":"jn","jon":"jn","jonah":"jn","mq":"mq","miquéias":"mq","mic":"mq","micah":"mq","miqueias":"mq","na":"na","naum":"na","nam":"na","nahum":"na","hc":"hc","habacuque":"hc","hab":"hc","habakkuk":"hc","sf":"sf","sofonias":"sf","zep":"sf","zephaniah":"sf","sof":"sf","ag":"ag","ageu":"ag","hag":"ag","haggai":"ag","zc":"zc","zacarias":"zc","zec":"zc","zechariah":"zc","zac":"zc","ml":"ml","malaquias":"ml","mal":"ml","malachi":"ml","mt":"mt","mateus":"mt","mat":"mt","matthew":"mt","mc":"mc","marcos":"mc","mrk":"mc","mark":"mc","mar":"mc","mr":"mc","lc":"lc","lucas":"lc","luk":"lc","luke":"lc","luc":"lc","jo":"jo","joão":"jo","jhn":"jo","john":"jo","at":"at","atos":"at","act":"at","acts":"at","atosdosapóstolos":"at","rm":"rm","romanos":"rm","rom":"rm","romans":"rm","1co":"1co","1coríntios":"1co","1corinthians":"1co","1cor":"1co","2co":"2co","2coríntios":"2co","2corinthians":"2co","2cor":"2co","gl":"gl","gálatas":"gl","gal":"gl","galatians":"gl","gál":"gl","ef":"ef","efésios":"ef","eph":"ef","ephesians":"ef","efe":"ef","fp":"fp","filipenses":"fp","php":"fp","philippians":"fp","fil":"fp","cl":"cl","colossenses":"cl","col":"cl","colossians":"cl","1ts":"1ts","1tessalonicenses":"1ts","1th":"1ts","1thessalonians":"1ts","1tes":"1ts","2ts":"2ts","2tessalonicenses":"2ts","2th":"2ts","2thessalonians":"2ts","2tes":"2ts","1tm":"1tm","1timóteo":"1tm","1ti":"1tm","1timothy":"1tm","1tim":"1tm","2tm":"2tm","2timóteo":"2tm","2ti":"2tm","2timothy":"2tm","2tim":"2tm","tt":"tt","tito":"tt","tit":"tt","titus":"tt","fm":"fm","filemom":"fm","phm":"fm","philemon":"fm","filemon":"fm","flm":"fm","hb":"hb","hebreus":"hb","heb":"hb","hebrews":"hb","tg":"tg","tiago":"tg","jas":"tg","james":"tg","1pe":"1pe","1pedro":"1pe","1peter":"1pe","1ped":"1pe","2pe":"2pe","2pedro":"2pe","2peter":"2pe","2ped":"2pe","1jo":"1jo","1joão":"1jo","1jn":"1jo","1john":"1jo","2jo":"2jo","2joão":"2jo","2jn":"2jo","2john":"2jo","3jo":"3jo","3joão":"3jo","3jn":"3jo","3john":"3jo","jd":"jd","judas":"jd","jud":"jd","jude":"jd","ap":"ap","apocalipse":"ap","rev":"ap","revelation":"ap","apoc":"ap","revelação":"ap"},"semAcento":{"exodo":"ex","levitico":"lv","numeros":"nm","deuteronomio":"dt","josue":"js","juizes":"jz","1cronicas":"1cr","2cronicas":"2cr","proverbios":"pv","canticos":"ct","canticodoscanticos":"ct","cantaresdesalomao":"ct","isaias":"is","lamentacoes":"lm","lamentacoesdejeremias":"lm","joao":"jo","atosdosapostolos":"at","1corintios":"1co","2corintios":"2co","galatas":"gl","efesios":"ef","1timoteo":"1tm","2timoteo":"2tm","1joao":"1jo","2joao":"2jo","3joao":"3jo","revelacao":"ap"}};
  var VERSAO = "2026-12-10";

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
