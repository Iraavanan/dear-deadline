/* Built by tools/make_es_js.py from frontend/tools.js. Do not edit: change the English file or tools/es_js_text.py. */
/* Paperwork tools that run on the person's device: black out private details, make one PDF from photos,
   shrink a file for an upload limit, a payee spending log and a cover sheet. Files never leave the device.
   (Monthly income and the day counter are in extras.js: the server does their arithmetic.) */
(function () {
  "use strict";
  if (typeof window === "undefined" || !window.UI || !window.Modules) return;
  var U = window.UI, h = U.h;
  var MB = 1024 * 1024;

  function size(n) { return n >= MB ? (n / MB).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB"; }
  function status(text, bad) { var el = document.getElementById("tool-status"); if (el) { el.textContent = text; el.className = "status" + (bad ? " err" : ""); } }
  function statusBox() { return h("p", { id: "tool-status", class: "status", role: "status", "aria-live": "polite" }); }
  function note(text) { return h("p", { class: "small", text: text }); }
  function saveBlob(name, blob) {
    var a = document.createElement("a"), url = URL.createObjectURL(blob);
    a.href = url; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 2000);
  }
  function loadImage(file) {
    return new Promise(function (ok, bad) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () { ok(img); setTimeout(function () { URL.revokeObjectURL(url); }, 1000); };
      img.onerror = function () { URL.revokeObjectURL(url); bad(new Error("not_image")); };
      img.src = url;
    });
  }
  function isPdf(f) { return f && (f.type === "application/pdf" || /\.pdf$/i.test(f.name)); }
  function isImage(f) { return f && (/^image\//.test(f.type) || /\.(jpe?g|png|gif|webp|heic|heif|bmp)$/i.test(f.name)); }
  function pdfProblem(e) {
    var c = e && e.code;
    return c === "locked" ? "Este PDF tiene contraseña. Ábralo, guarde una copia sin contraseña y vuelva a intentarlo."
      : c === "too_big" ? "Este PDF pesa más de 20 MB." : c === "too_long" ? "Este PDF tiene más de 30 páginas. Divídalo primero."
      : c === "no_reader" ? "El lector de PDF no pudo cargarse. Revise su conexión y vuelva a intentarlo." : "Este archivo no se pudo abrir como PDF.";
  }
  function pictureProblem(f) {
    return /\.(heic|heif)$/i.test(f.name) ? "Este navegador no puede abrir fotos HEIC. En un iPhone, elija Más compatible en Configuración, Cámara, Formatos, o comparta la foto como JPEG." : "“" + f.name + "” no se pudo abrir como imagen.";
  }

  /* ================================================================ black out private details */
  function blackout() {
    U.count("black-out", "start"); U.setDatebar(null);
    var pages = [], boxes = [], current = 0;
    function drawPage() {
      var holder = document.getElementById("bo-canvas"); if (!holder) return;
      holder.innerHTML = "";
      if (!pages.length) return;
      var src = pages[current], c = document.createElement("canvas");
      c.width = src.width; c.height = src.height; c.className = "bo-canvas";
      c.setAttribute("role", "img"); c.setAttribute("aria-label", "Página " + (current + 1) + " de " + pages.length + ". Arrastre sobre lo que quiera tapar con negro.");
      var g = c.getContext("2d");
      function paint(extra) {
        g.drawImage(src, 0, 0);
        g.fillStyle = "#000";
        boxes.filter(function (b) { return b.page === current; }).concat(extra ? [extra] : []).forEach(function (b) { g.fillRect(b.x, b.y, b.w, b.h); });
      }
      paint();
      var start = null;
      function at(ev) { var r = c.getBoundingClientRect(); return { x: (ev.clientX - r.left) * c.width / r.width, y: (ev.clientY - r.top) * c.height / r.height }; }
      function box(a, b) { return { page: current, x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) }; }
      c.addEventListener("pointerdown", function (ev) { start = at(ev); c.setPointerCapture(ev.pointerId); ev.preventDefault(); });
      c.addEventListener("pointermove", function (ev) { if (start) paint(box(start, at(ev))); });
      c.addEventListener("pointerup", function (ev) {
        if (!start) return;
        var b = box(start, at(ev)); start = null;
        if (b.w > 4 && b.h > 4) { boxes.push(b); status(boxes.length + (boxes.length === 1 ? " zona" : " zonas") + " tapada(s) con negro."); }
        paint();
      });
      holder.appendChild(c);
      var nav = document.getElementById("bo-pages");
      if (nav) nav.textContent = pages.length > 1 ? "Página " + (current + 1) + " de " + pages.length : "";
    }
    function flat(i) {
      var src = pages[i], c = document.createElement("canvas");
      c.width = src.width; c.height = src.height;
      var g = c.getContext("2d"); g.drawImage(src, 0, 0); g.fillStyle = "#000";
      boxes.filter(function (b) { return b.page === i; }).forEach(function (b) { g.fillRect(b.x, b.y, b.w, b.h); });
      return c;
    }
    async function open(ev) {
      var files = Array.prototype.slice.call(ev.target.files || []); if (!files.length) return;
      pages = []; boxes = []; current = 0; status("Abriendo…");
      try {
        for (var i = 0; i < files.length; i++) {
          var f = files[i];
          if (isPdf(f)) { try { pages = pages.concat(await window.PdfText.pictures(f, 1700)); } catch (e) { status(pdfProblem(e), true); return; } }
          else if (isImage(f)) { try { var img = await loadImage(f), k = Math.min(1, 2200 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
              c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
              var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); pages.push(c);
            } catch (e) { status(pictureProblem(f), true); return; } }
          else { status("“" + f.name + "” no es un PDF ni una imagen.", true); return; }
        }
      } catch (e) { status("El archivo no se pudo abrir.", true); return; }
      status(pages.length + (pages.length === 1 ? " página" : " páginas") + " abierta(s). Arrastre sobre cada número o nombre que quiera ocultar.");
      document.getElementById("bo-tools").hidden = false;
      drawPage();
    }
    async function save(asPdf) {
      if (!pages.length) return;
      status("Guardando…");
      try {
        if (asPdf) {
          var pics = [];
          for (var i = 0; i < pages.length; i++) pics.push(await window.PdfWrite.jpeg(flat(i), 2200, 0.85));
          saveBlob("blacked-out.pdf", window.PdfWrite.fromJpegs(pics));
        } else {
          var one = await window.PdfWrite.jpeg(flat(current), 2200, 0.88);
          saveBlob("blacked-out-page-" + (current + 1) + ".jpg", one.blob);
        }
        U.count("black-out", "kit");
        status("Guardado. Abra el archivo guardado y revise cada página antes de compartirlo.");
      } catch (e) { status("El archivo no se pudo guardar.", true); }
    }
    function cleanText() {
      var box = document.getElementById("bo-text"), out = document.getElementById("bo-out");
      var r = window.NoticeReader.redact(box.value);
      var more = r.text.replace(/\b(\d{4}[ -]?){3}\d{4}\b/g, "[hidden]").replace(/\b\d{9,17}\b/g, "[hidden]");
      out.value = more; out.hidden = false;
      document.getElementById("bo-copy").hidden = false;
      U.count("black-out", "dates");
      status("Los números de Seguro Social, de reclamo, de tarjeta y de cuentas largas se cambian por [hidden]. Léalo completo por si queda algo más, como nombres o direcciones.");
    }
    U.show(
      h("h1", { class: "long", text: "Tapar datos privados" }),
      h("p", { class: "lead", text: "Antes de compartir una carta o una foto de ella con alguien que le ayuda, una oficina o un grupo, oculte su número de Seguro Social, su número de reclamo y sus números de tarjeta y de cuenta. Todo pasa en este dispositivo: no se sube nada." }),
      h("h2", { text: "Una foto, un escaneo o un PDF" }),
      U.field("bo-file", "Elija el archivo", "PDF, JPEG o PNG. Puede elegir varias fotos a la vez.", h("input", { type: "file", accept: "application/pdf,image/*", multiple: "multiple", on: { change: open } })),
      statusBox(),
      h("div", { id: "bo-tools", hidden: "hidden" },
        h("p", { class: "small", text: "Arrastre sobre cada parte para ocultarla: un cuadro negro la tapa. El archivo guardado se hace con la imagen ya tapada, así que la parte oculta no se puede descubrir. El archivo guardado también deja fuera los datos ocultos de la foto, como dónde se tomó." }),
        h("p", { id: "bo-pages", class: "small" }),
        U.row(U.quiet("Página anterior", function () { if (current > 0) { current -= 1; drawPage(); } }),
          U.quiet("Página siguiente", function () { if (current < pages.length - 1) { current += 1; drawPage(); } }),
          U.quiet("Deshacer el último cuadro", function () { for (var i = boxes.length - 1; i >= 0; i--) if (boxes[i].page === current) { boxes.splice(i, 1); break; } drawPage(); })),
        h("div", { id: "bo-canvas", class: "bo-wrap" }),
        U.row(U.go("Guardar como PDF", function () { save(true); }), U.quiet("Guardar esta página como imagen", function () { save(false); }))),
      h("h2", { text: "Texto que copió" }),
      U.field("bo-text", "Pegue el texto", "De un correo, un mensaje o una carta que copió.", h("textarea", { rows: "6" })),
      U.row(U.go("Ocultar los números", cleanText)),
      h("textarea", { id: "bo-out", rows: "6", readonly: "readonly", hidden: "hidden", "aria-label": "Texto con los números ocultos" }),
      h("p", {}, h("button", { id: "bo-copy", class: "copy", type: "button", hidden: "hidden", text: "Copiar", on: { click: function (ev) {
        var t = document.getElementById("bo-out").value, b = ev.currentTarget;
        try { navigator.clipboard.writeText(t).then(function () { b.textContent = "Copiado"; }); } catch (e) { b.textContent = "Seleccione el texto y cópielo"; }
      } } })),
      note("Esto encuentra los números por su forma. Puede pasar por alto un número escrito de manera poco común, y no oculta nombres ni direcciones. Lea siempre el resultado antes de compartirlo."));
  }

  /* ================================================================ photos to one PDF */
  function photosToPdf() {
    U.count("photos-to-pdf", "start"); U.setDatebar(null);
    var list = [];
    function render() {
      var ul = document.getElementById("pp-list"); if (!ul) return;
      ul.innerHTML = "";
      list.forEach(function (it, i) {
        ul.appendChild(h("li", { class: "pp-item" }, h("img", { src: it.url, alt: "Página " + (i + 1), class: "pp-thumb" }),
          h("span", { text: "Página " + (i + 1) + ": " + it.file.name }),
          h("span", { class: "pp-move" },
            h("button", { class: "copy", type: "button", text: "Subir", "aria-label": "Mover la página " + (i + 1) + " hacia arriba", disabled: i === 0 ? "disabled" : null, on: { click: function () { var x = list.splice(i, 1)[0]; list.splice(i - 1, 0, x); render(); } } }), " ",
            h("button", { class: "copy", type: "button", text: "Bajar", "aria-label": "Mover la página " + (i + 1) + " hacia abajo", disabled: i === list.length - 1 ? "disabled" : null, on: { click: function () { var x = list.splice(i, 1)[0]; list.splice(i + 1, 0, x); render(); } } }), " ",
            h("button", { class: "copy", type: "button", text: "Quitar", "aria-label": "Quitar la página " + (i + 1), on: { click: function () { URL.revokeObjectURL(list[i].url); list.splice(i, 1); render(); } } }))));
      });
      document.getElementById("pp-make").hidden = !list.length;
    }
    function add(ev) {
      Array.prototype.slice.call(ev.target.files || []).forEach(function (f) {
        if (!isImage(f)) { status("“" + f.name + "” no es una imagen.", true); return; }
        if (list.length >= 60) { status("Aquí un PDF puede tener como máximo 60 páginas.", true); return; }
        list.push({ file: f, url: URL.createObjectURL(f) });
      });
      ev.target.value = "";
      render();
      if (list.length) status(list.length + (list.length === 1 ? " página." : " páginas.") + " Póngalas en orden y después haga el PDF.");
    }
    async function make() {
      var q = document.getElementById("pp-quality").value === "small" ? [1400, 0.7] : [2000, 0.85];
      status("Haciendo el PDF…");
      var pics = [];
      for (var i = 0; i < list.length; i++) {
        try { pics.push(await window.PdfWrite.jpeg(await loadImage(list[i].file), q[0], q[1])); }
        catch (e) { status(pictureProblem(list[i].file), true); return; }
      }
      var pdf = window.PdfWrite.fromJpegs(pics);
      saveBlob("documents.pdf", pdf);
      U.count("photos-to-pdf", "kit");
      status("Se guardó documents.pdf: " + pics.length + (pics.length === 1 ? " página, " : " páginas, ") + size(pdf.size) + ". Ábralo y revise que cada página se lea bien antes de enviarlo.");
    }
    U.show(
      h("h1", { class: "long", text: "Hacer un solo PDF con mis fotos" }),
      h("p", { class: "lead", text: "Convierta fotos de talones de pago, facturas, cartas o una identificación en un solo PDF para subir, enviar por correo o por fax. Cada foto se vuelve una página tamaño carta. No se sube nada: el PDF se hace en este dispositivo." }),
      U.field("pp-files", "Agregar fotos", "JPEG o PNG. Puede agregar más de una vez.", h("input", { type: "file", accept: "image/*", multiple: "multiple", on: { change: add } })),
      statusBox(),
      h("ol", { id: "pp-list", class: "pp-list" }),
      h("div", { id: "pp-make", hidden: "hidden" },
        U.field("pp-quality", "Tamaño", null, h("select", {}, h("option", { value: "clear", text: "Nítido: para la mayoría de los sitios" }), h("option", { value: "small", text: "Más pequeño: para límites estrictos o fax" }))),
        U.row(U.go("Hacer el PDF", make))),
      note("Para una página nítida: superficie plana, buena luz y la página completa en la foto. El PDF deja fuera los datos ocultos de la foto, como dónde se tomó."));
  }

  /* ================================================================ shrink a file */
  function shrink() {
    U.count("shrink-file", "start"); U.setDatebar(null);
    var file = null;
    async function go() {
      var limit = Number(document.getElementById("sh-limit").value) * MB;
      if (!file) { status("Primero elija un archivo.", true); return; }
      if (file.size <= limit) { status("Este archivo ya pesa " + size(file.size) + ", menos que el límite. Puede subirlo tal como está."); return; }
      status("Achicando…");
      var steps = [[1800, 0.8], [1500, 0.7], [1300, 0.6], [1100, 0.55], [950, 0.5], [800, 0.45]];
      try {
        if (isPdf(file)) {
          var pages;
          try { pages = await window.PdfText.pictures(file, 1800); } catch (e) { status(pdfProblem(e), true); return; }
          for (var s = 0; s < steps.length; s++) {
            var pics = [];
            for (var i = 0; i < pages.length; i++) pics.push(await window.PdfWrite.jpeg(pages[i], steps[s][0], steps[s][1]));
            var pdf = window.PdfWrite.fromJpegs(pics);
            if (pdf.size <= limit || s === steps.length - 1) { done(pdf, "smaller.pdf", pdf.size <= limit, true); return; }
          }
        } else if (isImage(file)) {
          var img;
          try { img = await loadImage(file); } catch (e) { status(pictureProblem(file), true); return; }
          for (var t = 0; t < steps.length; t++) {
            var pic = await window.PdfWrite.jpeg(img, steps[t][0] + 400, steps[t][1]);
            if (pic.blob.size <= limit || t === steps.length - 1) { done(pic.blob, "smaller.jpg", pic.blob.size <= limit, false); return; }
          }
        } else status("Elija un PDF o una imagen.", true);
      } catch (e) { status("No se pudo achicar el archivo.", true); }
    }
    function done(blob, name, fits, wasPdf) {
      saveBlob(name, blob); U.count("shrink-file", "kit");
      status((fits ? "Se guardó " + name + ": " + size(file.size) + " y ahora pesa " + size(blob.size) + "." : "Lo más pequeño que puede quedar sin dejar de leerse bien es " + size(blob.size) + ". Divida el archivo en partes, o envíe menos páginas a la vez.") +
        (wasPdf ? " Ahora las páginas son imágenes, así que las palabras no se pueden seleccionar ni buscar. Revise que cada página se siga leyendo bien." : " Revise que se siga leyendo bien."), !fits);
    }
    U.show(
      h("h1", { class: "long", text: "Achicar un archivo al límite para subirlo" }),
      h("p", { class: "lead", text: "Un portal del estado o un correo puede rechazar un archivo grande. Haga más pequeño un PDF o una foto, en este dispositivo, para que quepa en el límite que da el sitio." }),
      U.field("sh-file", "Elija el archivo", "PDF, JPEG o PNG.", h("input", { type: "file", accept: "application/pdf,image/*", on: { change: function (ev) { file = ev.target.files[0] || null; if (file) status("“" + file.name + "” pesa " + size(file.size) + "."); } } })),
      U.field("sh-limit", "El límite para subir", "El sitio que pide el archivo suele decir su límite.", h("select", {}, [1, 2, 3, 4, 5, 10, 20].map(function (n) { return h("option", { value: String(n), selected: n === 5 ? "selected" : null, text: n + " MB" }); }))),
      U.row(U.go("Hacerlo más pequeño", go)),
      statusBox(),
      note("No se sube nada. Un PDF achicado se rehace con imágenes de sus páginas; por eso sus palabras ya no se pueden seleccionar."));
  }

  /* ================================================================ payee spending log */
  var LOG_KEY = "dd.payeeLog", LOG_KIND = "benefits-letter-helper-payee-log";
  var KINDS = [["received", "Beneficios recibidos"], ["housing", "Gastado: vivienda y servicios"], ["food", "Gastado: comida"], ["medical", "Gastado: médico y dental"],
    ["clothing", "Gastado: ropa"], ["personal", "Gastado: artículos personales, recreación y otros"], ["saved", "Ahorrado para la persona"]];
  function kindName(k) { for (var i = 0; i < KINDS.length; i++) if (KINDS[i][0] === k) return KINDS[i][1]; return k; }
  function loadLog() { try { var d = JSON.parse(localStorage.getItem(LOG_KEY) || "[]"); return Array.isArray(d) ? d.map(cleanEntry).filter(Boolean) : []; } catch (e) { return []; } }
  function keepLog(rows) { try { localStorage.setItem(LOG_KEY, JSON.stringify(rows)); return true; } catch (e) { return false; } }
  function cleanEntry(r) {
    if (!r || typeof r !== "object" || !/^\d{4}-\d{2}-\d{2}$/.test(r.date || "") || !KINDS.some(function (k) { return k[0] === r.kind; })) return null;
    var amt = Number(r.amount); if (!isFinite(amt) || amt <= 0 || amt > 1e7) return null;
    return { date: r.date, kind: r.kind, amount: Math.round(amt * 100) / 100, what: typeof r.what === "string" ? r.what.slice(0, 120) : "" };
  }
  function payeeLog(problems) {
    U.count("payee-log", "start"); U.setDatebar(null);
    var rows = loadLog().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var from = (document.getElementById("pl-from") || {}).value || "", to = (document.getElementById("pl-to") || {}).value || "";
    var inRange = rows.filter(function (r) { return (!from || r.date >= from) && (!to || r.date <= to); });
    var totals = {}; KINDS.forEach(function (k) { totals[k[0]] = 0; });
    inRange.forEach(function (r) { totals[r.kind] += r.amount; });
    var spent = ["housing", "food", "medical", "clothing", "personal"].reduce(function (s, k) { return s + totals[k]; }, 0);
    problems = problems || {};
    function money(n) { return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    U.show(
      h("h1", { class: "long", text: "Registro de gastos del representante de beneficiario" }),
      h("p", { class: "lead", text: "Para un representante de beneficiario: anote cada pago de beneficios recibido, cada cosa que compra para la persona y lo que ahorra. Los totales ayudan con el informe anual del Seguro Social (Representative Payee Report). El registro se guarda solo en este navegador; guarde también una copia como archivo." }),
      h("h2", { text: "Agregar una anotación" }),
      h("form", { novalidate: "novalidate", on: { submit: function (ev) {
        ev.preventDefault();
        var r = { date: document.getElementById("pl-date").value, kind: U.picked("pl-kind"), amount: String(document.getElementById("pl-amount").value).replace(/[$,\s]/g, ""), what: document.getElementById("pl-what").value.trim() };
        var bad = {};
        if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date)) bad["pl-date"] = "Escriba la fecha.";
        if (!r.kind) bad["pl-kind"] = "Elija qué fue.";
        if (!(Number(r.amount) > 0) || Number(r.amount) > 1e7) bad["pl-amount"] = "Escriba la cantidad, como 125.40.";
        if (/\d{3}[-\s]?\d{2}[-\s]?\d{4}/.test(r.what)) bad["pl-what"] = "No escriba números de Seguro Social, de reclamo ni de cuenta.";
        if (Object.keys(bad).length) { payeeLog(bad); return; }
        var all = loadLog(); all.push(cleanEntry(r));
        if (!keepLog(all)) { status("Este navegador no quiso guardar el registro. Guárdelo como archivo.", true); }
        U.count("payee-log", "dates"); payeeLog();
      } } },
        h("div", { class: "pair" }, h("div", { class: "cell" }, U.field("pl-date", "Fecha", null, h("input", { type: "date" }), problems)),
          h("div", { class: "cell" }, U.field("pl-amount", "Cantidad", null, h("input", { type: "text", inputmode: "decimal", autocomplete: "off" }), problems))),
        U.choice("pl-kind", "¿Qué fue?", KINDS, "", problems),
        U.field("pl-what", "Nota", "Opcional. Por ejemplo: alquiler de marzo, o compras en el mercado.", h("input", { type: "text", maxlength: "120", autocomplete: "off" }), problems),
        U.row(U.go("Agregar al registro", null, "submit"))),
      statusBox(),
      h("h2", { text: "Totales" }),
      h("div", { class: "pair" }, h("div", { class: "cell" }, U.field("pl-from", "Fecha de inicio", null, h("input", { type: "date", value: from }))),
        h("div", { class: "cell" }, U.field("pl-to", "Fecha final", null, h("input", { type: "date", value: to })))),
      U.row(U.quiet("Mostrar los totales de estas fechas", function () { payeeLog(); })),
      h("table", { class: "plain" },
        h("tr", {}, h("th", { scope: "col", text: "" }), h("th", { scope: "col", text: "Total" })),
        KINDS.map(function (k) { return h("tr", {}, h("td", { text: k[1] }), h("td", { class: "num", text: money(totals[k[0]]) })); }),
        h("tr", {}, h("td", {}, h("b", { text: "Todos los gastos" })), h("td", { class: "num" }, h("b", { text: money(spent) })))),
      note("Guarde también los recibos y los estados de cuenta del banco: el Seguro Social puede pedir verlos. Los beneficios se deben usar en las necesidades de la persona, y el dinero que no se necesita se ahorra para ella."),
      h("h2", { text: "Anotaciones" + (inRange.length ? " (" + inRange.length + ")" : "") }),
      inRange.length ? h("div", { class: "table-wrap" }, h("table", { class: "plain" },
        h("tr", {}, ["Fecha", "Qué", "Cantidad", "Nota", ""].map(function (t) { return h("th", { scope: "col", text: t }); })),
        inRange.map(function (r) {
          return h("tr", {}, h("td", { text: U.niceDate(r.date) }), h("td", { text: kindName(r.kind) }), h("td", { class: "num", text: money(r.amount) }), h("td", { text: r.what }),
            h("td", {}, h("button", { class: "copy", type: "button", text: "Quitar", on: { click: function () {
              var all = loadLog(), i = all.findIndex(function (x) { return x.date === r.date && x.kind === r.kind && x.amount === r.amount && x.what === r.what; });
              if (i >= 0) { all.splice(i, 1); keepLog(all); } payeeLog();
            } } })));
        }))) : h("p", { text: "Todavía no hay anotaciones para estas fechas." }),
      h("h2", { text: "Guardar o abrir el registro" }),
      U.row(U.quiet("Guardar el registro como archivo", function () { U.count("payee-log", "kit"); U.download("payee-log.json", "application/json", JSON.stringify({ kind: LOG_KIND, version: 1, rows: loadLog() }, null, 1)); }),
        U.quiet("Guardar los totales como texto", function () {
          U.download("payee-totals.txt", "text/plain", "Totales del registro de gastos del representante" + (from || to ? " del " + (from || "el comienzo") + " al " + (to || "la última anotación") : "") + "\n\n" +
            KINDS.map(function (k) { return k[1] + ": " + money(totals[k[0]]); }).join("\n") + "\nTodos los gastos: " + money(spent) + "\n");
        }),
        U.quiet("Imprimir", function () { window.print(); })),
      U.field("pl-open", "Abrir un registro guardado", "Esto reemplaza el registro de este navegador.", h("input", { type: "file", accept: ".json,application/json", on: { change: function (ev) {
        var f = ev.target.files[0]; if (!f) return;
        var fr = new FileReader();
        fr.onload = function () { var d; try { d = JSON.parse(String(fr.result)); } catch (e) { d = null; }
          if (!d || d.kind !== LOG_KIND || !Array.isArray(d.rows)) { status("Este no es un registro de representante guardado en este sitio.", true); return; }
          keepLog(d.rows.map(cleanEntry).filter(Boolean).slice(0, 5000)); payeeLog(); };
        fr.readAsText(f);
      } } })),
      U.row(U.quiet("Borrar el registro de este navegador", function () { try { localStorage.removeItem(LOG_KEY); } catch (e) { /* nothing kept */ } payeeLog(); })),
      note("Solo este navegador guarda el registro. Si borra los datos del navegador o usa otro dispositivo, empieza un registro vacío; por eso guarde una copia como archivo."));
  }

  /* ================================================================ cover sheet */
  function cover(problems) {
    U.count("cover-sheet", "start"); U.setDatebar(null);
    problems = problems || {};
    function v(id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; }
    U.show(
      h("h1", { class: "long", text: "Hoja de presentación para fax o correo" }),
      h("p", { class: "lead", text: "Una primera página para poner encima de los papeles que envía por fax, por correo o en persona, para que lleguen a su expediente. Imprímala y escriba a mano su número de reclamo o de caso: este sitio nunca lo pide. La hoja sale en inglés, para la oficina." }),
      h("form", { novalidate: "novalidate", on: { submit: function (ev) {
        ev.preventDefault();
        var d = { name: v("cv-name"), phone: v("cv-phone"), to: v("cv-to"), fax: v("cv-fax"), pages: v("cv-pages"), about: v("cv-about"), items: v("cv-items"), note: v("cv-note") };
        var bad = {};
        if (!d.name) bad["cv-name"] = "Escriba su nombre.";
        if (!d.to) bad["cv-to"] = "Escriba la oficina o agencia a la que va.";
        if (d.pages && !/^\d{1,3}$/.test(d.pages)) bad["cv-pages"] = "Escriba el número de páginas, como 6.";
        if (/\d{3}[-\s]?\d{2}[-\s]?\d{4}/.test([d.name, d.phone, d.to, d.about, d.items, d.note].join(" "))) bad["cv-items"] = "No escriba sus números de Seguro Social, de reclamo ni de caso. Escríbalos a mano en la página impresa.";
        if (Object.keys(bad).length) { cover(bad); return; }
        U.count("cover-sheet", "kit"); sheet(d);
      } } },
        U.field("cv-name", "Su nombre", null, h("input", { type: "text", maxlength: "80", autocomplete: "name" }), problems),
        U.field("cv-phone", "Su número de teléfono", "Opcional, para que la oficina pueda llamarle.", h("input", { type: "tel", maxlength: "30", autocomplete: "tel" }), problems),
        U.field("cv-to", "Para", "Por ejemplo: Social Security, oficina de Orlando; o Florida DCF ACCESS.", h("input", { type: "text", maxlength: "120" }), problems),
        U.field("cv-fax", "Su número de fax (de la oficina)", "Opcional.", h("input", { type: "tel", maxlength: "30" }), problems),
        U.field("cv-about", "De qué se trata", "Por ejemplo: SNAP renewal, request for reconsideration. Escríbalo en inglés si puede, porque la hoja es para la oficina.", h("input", { type: "text", maxlength: "160" }), problems),
        U.field("cv-items", "Qué incluye", "Una cosa por línea. En inglés si puede.", h("textarea", { rows: "5", maxlength: "1500" }), problems),
        U.field("cv-pages", "Total de páginas, contando esta", "Opcional.", h("input", { type: "text", inputmode: "numeric", maxlength: "3" }), problems),
        U.field("cv-note", "Un mensaje corto", "Opcional.", h("textarea", { rows: "3", maxlength: "600" }), problems),
        U.row(U.go("Hacer la hoja de presentación", null, "submit"))));
  }
  function sheet(d) {
    var today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    var items = d.items ? d.items.split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean) : [];
    var text = "COVER SHEET\n\nDate: " + today + "\nTo: " + d.to + (d.fax ? " (fax " + d.fax + ")" : "") + "\nFrom: " + d.name + (d.phone ? ", " + d.phone : "") +
      "\nClaim or case number: ____________________\n" + (d.about ? "About: " + d.about + "\n" : "") + (d.pages ? "Pages, including this one: " + d.pages + "\n" : "") +
      (items.length ? "\nEnclosed:\n" + items.map(function (s) { return "- " + s; }).join("\n") + "\n" : "") + (d.note ? "\n" + d.note + "\n" : "") +
      "\nPlease add these papers to my file. Contact me if any page is missing or hard to read.\n";
    U.show(
      h("div", { class: "cover-sheet" },
        h("h1", { text: "Cover sheet" }),
        h("table", { class: "plain" },
          [["Fecha", today], ["To", d.to + (d.fax ? " (fax " + d.fax + ")" : "")], ["From", d.name + (d.phone ? ", " + d.phone : "")], ["Claim or case number", " "]]
            .concat(d.about ? [["About", d.about]] : []).concat(d.pages ? [["Pages, including this one", d.pages]] : [])
            .map(function (r) { return h("tr", {}, h("th", { scope: "row", text: r[0] }), h("td", { class: r[0] === "Claim or case number" ? "write-in" : null, text: r[1] })); })),
        items.length ? [h("h2", { text: "Enclosed" }), h("ul", {}, items.map(function (s) { return h("li", { text: s }); }))] : null,
        d.note ? h("p", { text: d.note }) : null,
        h("p", { text: "Please add these papers to my file. Contact me if any page is missing or hard to read." })),
      h("div", { class: "no-print" },
        note("Escriba su número de reclamo o de caso en el cuadro después de imprimir. Guarde una copia de todo lo que envía y la página de confirmación del fax o el recibo del correo."),
        U.row(U.go("Imprimir", function () { window.print(); }), U.quiet("Descargar como texto", function () { U.download("cover-sheet.txt", "text/plain", text); }),
          U.quiet("Cambiarla", function () { cover(); }))));
  }

  window.Modules.tools = {
    "black-out": { start: blackout }, "photos-to-pdf": { start: photosToPdf }, "shrink-file": { start: shrink },
    "payee-log": { start: function () { payeeLog(); } }, "cover-sheet": { start: function () { cover(); } }
  };
})();
