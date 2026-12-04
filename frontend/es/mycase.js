/* Built by tools/make_es_js.py from frontend/mycase.js. Do not edit: change the English file or tools/es_js_text.py. */
/* My case: one place to build a case about a benefits letter. What it is about, the dates from the rules,
   a timeline of letters, calls and what was sent, evidence files, a "why I disagree" statement, and one
   packet PDF made from all of it. Everything is kept in this browser (IndexedDB) and never sent to the site:
   only the issue and the letter dates go to the server, to work out the dates. */
(function () {
  "use strict";
  if (typeof window === "undefined" || !window.UI || !window.Modules) return;
  var U = window.UI, h = U.h;
  var MB = 1024 * 1024, MAX_FILE = 20 * MB, MAX_FILES = 30;

  var ISSUES = [
    ["ssa-overpayment", "El Seguro Social dice que me pagaron de más"],
    ["ssa-denied", "El Seguro Social negó mi solicitud"],
    ["ssa-disability-ended", "El Seguro Social dice que mi incapacidad terminó"],
    ["fl-snap", "SNAP de Florida (asistencia de alimentos)"],
    ["fl-medicaid", "Medicaid de Florida"],
    ["other", "Otra cosa"]
  ];
  var ACTIONS = [["denied", "Me niega"], ["reduced", "Reduce mis beneficios"], ["stopped", "Suspende mis beneficios"]];
  var KINDS = [["letter", "Carta que recibí"], ["call", "Llamada"], ["sent", "Algo que envié"], ["visit", "Visita o reunión"], ["other", "Otro"]];
  var REASONS = [
    ["facts", "Los hechos de la carta están equivocados."],
    ["amount", "La cantidad de la carta está equivocada."],
    ["reported", "Informé el cambio a tiempo."],
    ["papers", "Envié los papeles que me pidieron."],
    ["fault", "El sobrepago no fue culpa mía."],
    ["health", "Mi salud no ha mejorado."],
    ["late", "No recibí la carta a tiempo."]
  ];
  var ASKS = [
    ["change", "Pido que se cambie la decisión."],
    ["hearing", "Pido una audiencia."],
    ["keep", "Pido que mis beneficios sigan igual mientras se decide esto."],
    ["waiver", "Pido que se me perdone el sobrepago."]
  ];

  function label(list, key) { var x = list.filter(function (p) { return p[0] === key; })[0]; return x ? x[1] : ""; }
  function isDay(v) { return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v); }
  function hasNumber(text) { return /\d{3}[-\s]?\d{2}[-\s]?\d{4}/.test(text) || /\d{9,}/.test(String(text).replace(/[\s-]/g, "")); }
  function size(n) { return n >= MB ? (n / MB).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB"; }
  function v(id) { var el = document.getElementById(id); return el ? String(el.value || "").trim() : ""; }
  function str(x, n) { return typeof x === "string" ? x.slice(0, n) : ""; }
  function isPdf(f) { return f && (f.type === "application/pdf" || /\.pdf$/i.test(f.name || "")); }
  function isImage(f) { return f && (/^image\//.test(f.type) || /\.(jpe?g|png|gif|webp|bmp)$/i.test(f.name || "")); }
  function saveBlob(name, blob) {
    var a = document.createElement("a"), url = URL.createObjectURL(blob);
    a.href = url; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 2000);
  }
  function status(text, bad) { var el = document.getElementById("case-status"); if (el) { el.textContent = text; el.className = "status" + (bad ? " err" : ""); } }

  function clean(c) {
    c = c && typeof c === "object" ? c : {};
    var keys = function (list) { return list.map(function (p) { return p[0]; }); };
    return {
      issue: keys(ISSUES).indexOf(c.issue) >= 0 ? c.issue : "",
      action: keys(ACTIONS).indexOf(c.action) >= 0 ? c.action : "",
      letter_date: isDay(c.letter_date) ? c.letter_date : "",
      arrived: isDay(c.arrived) ? c.arrived : "",
      says: str(c.says, 300),
      events: (Array.isArray(c.events) ? c.events : []).filter(function (e) { return e && isDay(e.date) && typeof e.what === "string"; })
        .map(function (e) { return { date: e.date, kind: keys(KINDS).indexOf(e.kind) >= 0 ? e.kind : "other", what: str(e.what, 300) }; }).slice(0, 200),
      evidence: (Array.isArray(c.evidence) ? c.evidence : []).filter(function (e) { return e && typeof e.id === "string"; })
        .map(function (e) { return { id: e.id, label: str(e.label, 160), name: str(e.name, 200), type: str(e.type, 80), size: +e.size || 0, date: isDay(e.date) ? e.date : "" }; }).slice(0, MAX_FILES),
      reasons: (Array.isArray(c.reasons) ? c.reasons : []).filter(function (r) { return keys(REASONS).indexOf(r) >= 0; }),
      words: str(c.words, 4000),
      asks: (Array.isArray(c.asks) ? c.asks : []).filter(function (r) { return keys(ASKS).indexOf(r) >= 0; })
    };
  }

  /* ---------------------------------------------------------------- storage on this device */
  var memory = { record: null, files: {} }, dbPromise = null, kept = true;
  function db() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (ok, bad) {
      try {
        if (!window.indexedDB) { bad(new Error("none")); return; }
        var r = indexedDB.open("dd-case", 1);
        r.onupgradeneeded = function () { var d = r.result; if (!d.objectStoreNames.contains("case")) d.createObjectStore("case"); if (!d.objectStoreNames.contains("files")) d.createObjectStore("files"); };
        r.onsuccess = function () { ok(r.result); };
        r.onerror = function () { bad(r.error); };
      } catch (e) { bad(e); }
    }).catch(function () { kept = false; return null; });
    return dbPromise;
  }
  function op(store, mode, fn) {
    return db().then(function (d) {
      if (!d) return fn(null);
      return new Promise(function (ok, bad) {
        try {
          var t = d.transaction(store, mode), s = t.objectStore(store), req = fn(s);
          t.oncomplete = function () { ok(req && "result" in req ? req.result : undefined); };
          t.onerror = t.onabort = function () { bad(t.error); };
        } catch (e) { bad(e); }
      });
    });
  }
  function loadCase() { return op("case", "readonly", function (s) { return s ? s.get("current") : null; }).then(function (r) { return clean(r || memory.record); }, function () { return clean(memory.record); }); }
  function saveCase(c) { memory.record = c; return op("case", "readwrite", function (s) { return s ? s.put(c, "current") : null; }).catch(function () { kept = false; }); }
  function putFile(id, blob) { if (!kept) { memory.files[id] = blob; return Promise.resolve(); } return op("files", "readwrite", function (s) { if (!s) { memory.files[id] = blob; return null; } return s.put(blob, id); }); }
  function getFile(id) { return memory.files[id] ? Promise.resolve(memory.files[id]) : op("files", "readonly", function (s) { return s ? s.get(id) : null; }); }
  function dropFile(id) { delete memory.files[id]; return op("files", "readwrite", function (s) { return s ? s.delete(id) : null; }).catch(function () { /* already gone */ }); }
  function wipe() {
    memory = { record: null, files: {} };
    return Promise.all([op("case", "readwrite", function (s) { return s ? s.clear() : null; }), op("files", "readwrite", function (s) { return s ? s.clear() : null; })]).catch(function () { /* nothing kept */ });
  }

  /* ---------------------------------------------------------------- the statement */
  function statement(c) {
    var out = [];
    if (c.letter_date) out.push("No estoy de acuerdo con la decisión de la carta con fecha del " + U.niceDate(c.letter_date) + ".");
    else out.push("No estoy de acuerdo con la decisión de la carta que recibí.");
    c.reasons.forEach(function (r) { out.push(label(REASONS, r)); });
    if (c.words) out.push(c.words);
    c.asks.forEach(function (r) { out.push(label(ASKS, r)); });
    if (c.evidence.length) out.push("Mis pruebas están en el índice de pruebas.");
    return out;
  }

  /* ---------------------------------------------------------------- the page */
  var dates = null;
  function fetchDates(c) {
    dates = null;
    if (!c.issue || c.issue === "other" || !c.letter_date) return Promise.resolve();
    var body = { issue: c.issue, letter_date: c.letter_date };
    if (c.arrived) body.arrived = c.arrived;
    if (/^fl-/.test(c.issue)) body.action = c.action || "denied";
    return U.api("/api/case-dates", body).then(function (res) { var d = res.data || {}; dates = res.ok ? d : (d.problems ? { problems: d.problems } : { failed: true }); }, function () { dates = { failed: true }; });
  }

  function start() {
    U.count("my-case", "start"); U.setDatebar(null);
    U.show(h("p", { class: "status", role: "status", text: "Cargando…" }));
    loadCase().then(function (c) { return fetchDates(c).then(function () { render(c, {}); }); });
  }

  function render(c, problems) {
    problems = problems || {};
    function keep(again) { return saveCase(c).then(function () { if (again) return fetchDates(c); }).then(function () { render(c, {}); }); }
    var events = c.events.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    var said = statement(c);

    U.show(
      h("h1", { class: "long", text: "Mi caso" }),
      h("p", { class: "lead", text: "Tenga todo lo de una carta en un solo lugar: las fechas, lo que pasó, lo que envió y sus pruebas. Luego haga un solo paquete para enviar con una apelación o llevar a una audiencia." }),
      h("p", { class: "small", text: kept
        ? "Su caso se queda en este navegador, en este dispositivo. Nada de lo que agregue aquí se envía a este sitio, salvo el tipo de carta y sus fechas, para calcular sus fechas."
        : "Este navegador no puede guardar su caso, así que se perderá al cerrar esta página. Haga su paquete antes de salir." }),
      h("p", { id: "case-status", class: "status", role: "status", "aria-live": "polite" }),

      h("h2", { text: "1. De qué se trata su caso" }),
      h("form", { novalidate: "novalidate", on: { submit: function (ev) {
        ev.preventDefault();
        var x = { issue: U.picked("c-issue"), action: U.picked("c-action"), letter_date: v("c-letter"), arrived: v("c-arrived"), says: v("c-says") }, bad = {};
        if (!x.issue) bad["c-issue"] = "Elija de qué se trata su caso.";
        if (x.letter_date && !isDay(x.letter_date)) bad["c-letter"] = "Escriba la fecha impresa en la carta.";
        if (x.issue && x.issue !== "other" && !x.letter_date) bad["c-letter"] = "Escriba la fecha impresa en la carta.";
        if (/^fl-/.test(x.issue) && !x.action) bad["c-action"] = "Elija lo que hace la carta.";
        if (x.arrived && x.letter_date && x.arrived < x.letter_date) bad["c-arrived"] = "Esta fecha es anterior a la fecha de la carta.";
        if (hasNumber(x.says)) bad["c-says"] = "No escriba números de caso, de tarjeta ni de Seguro Social.";
        if (Object.keys(bad).length) { Object.assign(c, x); render(c, bad); U.firstProblem(); return; }
        Object.assign(c, x); U.count("my-case", "dates"); keep(true);
      } } },
        U.choice("c-issue", "¿De qué se trata la carta?", ISSUES, c.issue, problems),
        U.choice("c-action", "Solo SNAP o Medicaid de Florida: ¿qué hace la carta?", ACTIONS, c.action, problems),
        h("div", { class: "pair" },
          h("div", { class: "cell" }, U.field("c-letter", "Fecha impresa en la carta", null, h("input", { type: "date", value: c.letter_date }), problems)),
          h("div", { class: "cell" }, U.field("c-arrived", "Día en que le llegó", "Opcional. Solo cartas del Seguro Social.", h("input", { type: "date", value: c.arrived }), problems))),
        U.field("c-says", "Lo que dice la carta, en pocas palabras", "Opcional. Por ejemplo: dice que debo $1,200.", h("input", { type: "text", maxlength: "300", autocomplete: "off", value: c.says }), problems),
        U.row(U.go("Guardar y ver mis fechas", null, "submit"))),

      datesPart(c),

      h("h2", { text: "2. Cronología" }),
      h("p", { class: "small", text: "Cada carta, llamada, visita y cosa que envió, con la fecha. Anote con quién habló y qué le dijeron." }),
      events.length ? h("ol", { class: "case-timeline" }, events.map(function (e) {
        return h("li", {}, h("b", { text: U.niceDate(e.date) }), " ", h("span", { class: "small", text: label(KINDS, e.kind) + ": " }), h("span", { text: e.what }), " ",
          h("button", { class: "copy", type: "button", text: "Quitar", on: { click: function () { c.events.splice(c.events.indexOf(e), 1); keep(false); } } }));
      })) : h("p", { class: "small", text: "Todavía no ha agregado nada." }),
      h("form", { novalidate: "novalidate", on: { submit: function (ev) {
        ev.preventDefault();
        var x = { date: v("c-edate"), kind: v("c-ekind") || "other", what: v("c-ewhat") }, bad = {};
        if (!isDay(x.date)) bad["c-edate"] = "Escriba la fecha.";
        if (!x.what) bad["c-ewhat"] = "Diga lo que pasó.";
        else if (hasNumber(x.what)) bad["c-ewhat"] = "No escriba números de caso, de tarjeta ni de Seguro Social.";
        if (Object.keys(bad).length) { render(c, bad); U.firstProblem(); return; }
        c.events.push(x); U.count("my-case", "kit"); keep(false);
      } } },
        h("div", { class: "pair" },
          h("div", { class: "cell" }, U.field("c-edate", "Fecha", null, h("input", { type: "date" }), problems)),
          h("div", { class: "cell" }, U.field("c-ekind", "Tipo", null, h("select", {}, KINDS.map(function (k) { return h("option", { value: k[0], text: k[1] }); })), problems))),
        U.field("c-ewhat", "Lo que pasó", "Por ejemplo: llamé, hablé con la Sra. Lee, dijo que recibieron la apelación.", h("input", { type: "text", maxlength: "300", autocomplete: "off" }), problems),
        U.row(U.go("Agregar a la cronología", null, "submit"))),

      h("h2", { text: "3. Pruebas" }),
      h("p", { class: "small" }, "Fotos o PDF que respaldan lo que dice: talones de pago, cartas, recibos, expedientes médicos. Primero tache su número de Seguro Social. ", h("a", { href: "#black-out", text: "Tapar datos privados" })),
      c.evidence.length ? h("ol", { class: "case-evidence" }, c.evidence.map(function (e, i) {
        return h("li", {}, h("b", { text: "Prueba " + (i + 1) + ": " }), h("span", { text: e.label || e.name }), " ", h("span", { class: "small", text: "(" + e.name + ", " + size(e.size) + ")" }), " ",
          h("button", { class: "copy", type: "button", text: "Quitar", on: { click: function () { c.evidence.splice(i, 1); dropFile(e.id); keep(false); } } }));
      })) : h("p", { class: "small", text: "Todavía no ha agregado nada." }),
      h("form", { novalidate: "novalidate", on: { submit: function (ev) {
        ev.preventDefault();
        var input = document.querySelector("#c-file"), files = Array.prototype.slice.call((input && input.files) || []), what = v("c-flabel"), bad = {};
        if (!files.length) bad["c-file"] = "Elija una foto o un PDF.";
        else if (c.evidence.length + files.length > MAX_FILES) bad["c-file"] = "Un caso puede tener hasta 30 archivos.";
        else files.forEach(function (f) {
          if (!isPdf(f) && !isImage(f)) bad["c-file"] = "“" + f.name + "” no es un PDF ni una imagen.";
          else if (f.size > MAX_FILE) bad["c-file"] = "“" + f.name + "” pesa más de 20 MB.";
        });
        if (hasNumber(what)) bad["c-flabel"] = "No escriba números de caso, de tarjeta ni de Seguro Social.";
        if (Object.keys(bad).length) { render(c, bad); U.firstProblem(); return; }
        status("Agregando…");
        var chain = Promise.resolve();
        files.forEach(function (f) {
          chain = chain.then(function () {
            var id = "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
            return putFile(id, f).then(function () { c.evidence.push({ id: id, label: what || f.name, name: f.name, type: f.type || (isPdf(f) ? "application/pdf" : "image/jpeg"), size: f.size, date: "" }); });
          });
        });
        chain.then(function () { U.count("my-case", "kit"); return keep(false); }, function () { status("Este navegador no pudo guardar el archivo. Puede que no tenga espacio.", true); });
      } } },
        U.field("c-file", "Elegir archivos", "PDF, JPEG o PNG, hasta 20 MB cada uno. Puede elegir varios.", h("input", { type: "file", accept: "application/pdf,image/*", multiple: "multiple" }), problems),
        U.field("c-flabel", "Lo que muestra", "Opcional. Por ejemplo: talones de pago de marzo. Si lo deja en blanco, se usa el nombre del archivo.", h("input", { type: "text", maxlength: "160", autocomplete: "off" }), problems),
        U.row(U.go("Agregar las pruebas", null, "submit"))),

      h("h2", { text: "4. Por qué no estoy de acuerdo" }),
      h("p", { class: "small", text: "Responda con sus propias palabras. Esto será la declaración al principio de su paquete. Diga solo lo que es cierto." }),
      h("form", { novalidate: "novalidate", on: { submit: function (ev) {
        ev.preventDefault();
        var x = { reasons: U.ticked("c-reasons"), words: v("c-words"), asks: U.ticked("c-asks") }, bad = {};
        if (hasNumber(x.words)) bad["c-words"] = "No escriba números de caso, de tarjeta ni de Seguro Social.";
        if (Object.keys(bad).length) { Object.assign(c, x); render(c, bad); U.firstProblem(); return; }
        Object.assign(c, x); U.count("my-case", "kit"); keep(false).then(function () { status("Declaración guardada."); });
      } } },
        U.ticks("c-reasons", "¿Qué está mal en la decisión? Marque lo que es cierto.", REASONS, c.reasons, problems),
        U.field("c-words", "Explique con sus propias palabras", "Lo que pasó y por qué la decisión debería ser distinta. Mencione sus pruebas, por ejemplo: vea la Prueba 2.", h("textarea", { rows: "6", maxlength: "4000", text: c.words }), problems),
        U.ticks("c-asks", "¿Qué está pidiendo?", ASKS, c.asks, problems),
        U.row(U.go("Guardar mi declaración", null, "submit"))),
      said.length > 1 ? U.draftBox("Su declaración", said.join("\n\n"), "my-statement.txt") : null,

      h("h2", { text: "5. Hacer el paquete de mi caso" }),
      h("p", { class: "small", text: "Un solo PDF: una portada, un resumen con sus fechas, su declaración, su cronología, un índice de pruebas y cada página de prueba marcada con su número. Se hace en este dispositivo." }),
      U.field("c-name", "Su nombre para la portada", "Opcional. Escriba a mano su número de reclamo o de caso en la portada si la oficina lo pide.", h("input", { type: "text", maxlength: "80", autocomplete: "name" }), problems),
      U.row(U.go("Hacer el paquete de mi caso", function () { packet(c); })),

      h("h2", { text: "También útil" }),
      h("ul", { class: "ways" },
        U.way("Prepararme para mi audiencia", "Un esquema de una página: lo que dice la agencia, sus pruebas y sus preguntas.", function () { location.hash = "hearing-prep"; }),
        U.way("Llevar un registro de lo que envié", "Un archivo con lo que envió y preguntas para su próxima llamada.", function () { location.hash = "filed"; }),
        U.way("Entender su situación", "Explicaciones cortas de las reglas, cada una con su fuente.", function () { location.hash = "learn"; })),
      U.row(U.quiet("Borrar mi caso de este navegador", function () {
        wipe().then(function () { dates = null; render(clean({}), {}); status("Su caso se borró de este navegador."); });
      })),
      h("p", { class: "small", text: "Esta herramienta es independiente. No es una agencia del gobierno y no da consejos legales." }));
  }

  function datesPart(c) {
    if (!c.issue) return null;
    if (c.issue === "other") return h("p", { class: "small", text: "Para este tipo de carta, el plazo está en la carta. Agréguelo a su cronología." });
    if (!dates) return null;
    if (dates.failed) return h("p", { class: "status err", text: "No se pudieron calcular sus fechas en este momento. Revise su conexión e intente otra vez." });
    if (dates.problems) return h("p", { class: "status err", text: Object.keys(dates.problems).map(function (k) { return dates.problems[k]; }).join(" ") });
    return h("div", { class: "case-dates" },
      h("h3", { text: dates.headline }),
      h("ul", {}, dates.items.map(function (it) {
        return h("li", { class: it.passed ? "passed" : (it.days_left <= 14 ? "soon" : null) },
          h("b", { text: it.date_long }), " ", h("span", { text: it.label }),
          h("span", { class: "small", text: it.passed ? " (ya pasó)" : it.days_left === 0 ? " (hoy)" : " (" + it.days_left + (it.days_left === 1 ? " día restante)" : " días restantes)") }),
          it.note ? h("p", { class: "small", text: it.note }) : null,
          it.source ? h("p", { class: "small" }, h("span", { text: (it.rule || "") + " " }), U.link(it.source, "Fuente")) : null);
      })),
      (dates.notes || []).map(function (n) { return h("p", { class: "small", text: n }); }),
      h("p", { class: "small", text: dates.disclaimer }));
  }

  /* ---------------------------------------------------------------- the packet */
  function measure() {
    var g = document.createElement("canvas").getContext("2d");
    return function (s, size, bold) { g.font = (bold ? "bold " : "") + size + "px Helvetica, Arial, sans-serif"; return g.measureText(s).width * 1.04; };
  }
  function loadImage(blob) {
    return new Promise(function (ok, bad) {
      var url = URL.createObjectURL(blob), img = new Image();
      img.onload = function () { ok(img); setTimeout(function () { URL.revokeObjectURL(url); }, 1000); };
      img.onerror = function () { URL.revokeObjectURL(url); bad(new Error("not_image")); };
      img.src = url;
    });
  }
  function stamp(src, text) {
    var w = src.naturalWidth || src.width, hh = src.naturalHeight || src.height, k = Math.min(1, 1700 / Math.max(w, hh));
    w = Math.round(w * k); hh = Math.round(hh * k);
    var band = Math.max(28, Math.round(w * 0.045)), c = document.createElement("canvas");
    c.width = w; c.height = hh + band;
    var g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(src, 0, band, w, hh);
    g.fillStyle = "#000"; g.font = "bold " + Math.round(band * 0.5) + "px Helvetica, Arial, sans-serif"; g.textBaseline = "middle";
    g.fillText(text, Math.round(band * 0.4), Math.round(band / 2), w - band);
    g.fillRect(0, band - 2, w, 2);
    return c;
  }

  async function packet(c) {
    var name = v("c-name");
    if (hasNumber(name)) { status("No escriba números de caso, de tarjeta ni de Seguro Social.", true); return; }
    if (!c.issue && !c.events.length && !c.evidence.length) { status("Primero agregue de qué se trata su caso.", true); return; }
    if (!window.PdfWrite || !window.PdfWrite.build) { status("No se pudo hacer el paquete en este navegador.", true); return; }
    status("Haciendo su paquete…");
    var exhibits = [];
    try {
      for (var i = 0; i < c.evidence.length; i++) {
        var e = c.evidence[i], blob = await getFile(e.id), pics = [];
        if (!blob) { status("Prueba " + (i + 1) + " falta en este navegador. Quítela y agréguela otra vez.", true); return; }
        try {
          if (isPdf({ type: e.type, name: e.name })) pics = await window.PdfText.pictures(blob, 1700);
          else pics = [await loadImage(blob)];
        } catch (err) { status("Prueba " + (i + 1) + " (“" + e.name + "”) no se pudo abrir. Quítela o guárdela otra vez como PDF o JPEG.", true); return; }
        var pages = [];
        for (var p = 0; p < pics.length; p++) {
          var head = "Prueba " + (i + 1) + ", página " + (p + 1) + " de " + pics.length + ": " + (e.label || e.name);
          pages.push(await window.PdfWrite.jpeg(stamp(pics[p], head), 1800, 0.82));
        }
        exhibits.push({ e: e, pages: pages });
      }
    } catch (err) { status("No se pudo hacer el paquete. Intente con menos archivos o archivos más pequeños.", true); return; }

    var m = measure(), front = 0, text = null;
    for (var round = 0; round < 3; round++) {
      text = window.PdfWrite.typeset(blocks(c, name, exhibits, front), m);
      if (text.length === front) break;
      front = text.length;
    }
    var total = text.length + exhibits.reduce(function (n, x) { return n + x.pages.length; }, 0);
    text.forEach(function (pg, k) { pg.text.push({ x: 72, y: 792 - 36, size: 9, str: "Página " + (k + 1) + " de " + total }); });
    var all = text.slice();
    exhibits.forEach(function (x) { x.pages.forEach(function (pg) { all.push({ bytes: pg.bytes, width: pg.width, height: pg.height }); }); });
    try {
      saveBlob("my-case-packet.pdf", window.PdfWrite.build(all));
      U.count("my-case", "kit");
      status("Se guardó my-case-packet.pdf (" + total + (total === 1 ? " página" : " páginas") + "). Ábralo y revise cada página antes de enviarlo. Guarde una copia.");
    } catch (err) { status("No se pudo guardar el paquete.", true); }
  }

  function blocks(c, name, exhibits, front) {
    var b = [], today = new Date(), iso = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" + String(today.getDate()).padStart(2, "0");
    function head(s) { b.push({ str: s, size: 14, bold: true, gap: 14 }); }
    function line(s) { b.push({ str: s }); }
    function bullet(s) { b.push({ str: s, bullet: true, indent: 12 }); }
    b.push({ str: "Paquete del caso", size: 24, bold: true, gap: 120 });
    if (c.issue) b.push({ str: label(ISSUES, c.issue), size: 14, gap: 10 });
    if (name) b.push({ str: "Preparado por " + name, gap: 24 });
    b.push({ str: "Hecho el " + U.niceDate(iso), gap: name ? 0 : 24 });
    if (c.letter_date) line("Sobre la carta con fecha del " + U.niceDate(c.letter_date));
    b.push({ str: "Número de reclamo o de caso: ______________________", gap: 24 });
    b.push({ str: "Contenido: resumen, declaración, cronología, índice de pruebas y pruebas.", gap: 24 });
    b.push({ pageBreak: true });

    head("Resumen");
    if (c.issue) line("De qué se trata: " + label(ISSUES, c.issue));
    if (c.action && /^fl-/.test(c.issue)) line("Lo que hace la carta: " + label(ACTIONS, c.action));
    if (c.letter_date) line("Fecha impresa en la carta: " + U.niceDate(c.letter_date));
    if (c.arrived) line("Día en que me llegó: " + U.niceDate(c.arrived));
    if (c.says) line("Lo que dice la carta: " + c.says);
    if (dates && dates.items && dates.items.length) {
      b.push({ str: "Fechas según las reglas", bold: true, gap: 8 });
      dates.items.forEach(function (it) { bullet(it.date_long + ": " + it.label); });
    }

    head("Por qué no estoy de acuerdo");
    statement(c).forEach(function (s) { b.push({ str: s, gap: 4 }); });

    head("Cronología");
    var ev = c.events.slice().sort(function (a, z) { return a.date < z.date ? -1 : a.date > z.date ? 1 : 0; });
    if (ev.length) ev.forEach(function (e) { bullet(U.niceDate(e.date) + ". " + label(KINDS, e.kind) + ": " + e.what); });
    else line("No se agregó nada.");

    head("Índice de pruebas");
    var at = front + 1;
    if (exhibits.length) exhibits.forEach(function (x, i) {
      var n = x.pages.length;
      bullet("Prueba " + (i + 1) + ": " + (x.e.label || x.e.name) + " (" + (n === 1 ? "página " + at : "páginas " + at + " al " + (at + n - 1)) + ")");
      at += n;
    });
    else line("No se agregaron pruebas.");
    return b;
  }

  window.Modules.mycase = { start: start, _statement: statement, _clean: clean, _blocks: blocks };
})();
