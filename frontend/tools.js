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
    return c === "locked" ? "This PDF has a password. Open it, save a copy without the password, and try again."
      : c === "too_big" ? "This PDF is larger than 20 MB." : c === "too_long" ? "This PDF has more than 30 pages. Split it first."
      : c === "no_reader" ? "The PDF reader could not load. Check your connection and try again." : "This file could not be opened as a PDF.";
  }
  function pictureProblem(f) {
    return /\.(heic|heif)$/i.test(f.name) ? "This browser cannot open HEIC photos. On an iPhone, choose Most Compatible in Settings, Camera, Formats, or share the photo as a JPEG." : "“" + f.name + "” could not be opened as a picture.";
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
      c.setAttribute("role", "img"); c.setAttribute("aria-label", "Page " + (current + 1) + " of " + pages.length + ". Drag across anything to black it out.");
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
        if (b.w > 4 && b.h > 4) { boxes.push(b); status(boxes.length + (boxes.length === 1 ? " area" : " areas") + " blacked out."); }
        paint();
      });
      holder.appendChild(c);
      var nav = document.getElementById("bo-pages");
      if (nav) nav.textContent = pages.length > 1 ? "Page " + (current + 1) + " of " + pages.length : "";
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
      pages = []; boxes = []; current = 0; status("Opening…");
      try {
        for (var i = 0; i < files.length; i++) {
          var f = files[i];
          if (isPdf(f)) { try { pages = pages.concat(await window.PdfText.pictures(f, 1700)); } catch (e) { status(pdfProblem(e), true); return; } }
          else if (isImage(f)) { try { var img = await loadImage(f), k = Math.min(1, 2200 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
              c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
              var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); pages.push(c);
            } catch (e) { status(pictureProblem(f), true); return; } }
          else { status("“" + f.name + "” is not a PDF or a picture.", true); return; }
        }
      } catch (e) { status("The file could not be opened.", true); return; }
      status(pages.length + (pages.length === 1 ? " page" : " pages") + " open. Drag across each number or name you want to hide.");
      document.getElementById("bo-tools").hidden = false;
      drawPage();
    }
    async function save(asPdf) {
      if (!pages.length) return;
      status("Saving…");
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
        status("Saved. Open the saved file and check every page before you share it.");
      } catch (e) { status("The file could not be saved.", true); }
    }
    function cleanText() {
      var box = document.getElementById("bo-text"), out = document.getElementById("bo-out");
      var r = window.NoticeReader.redact(box.value);
      var more = r.text.replace(/\b(\d{4}[ -]?){3}\d{4}\b/g, "[hidden]").replace(/\b\d{9,17}\b/g, "[hidden]");
      out.value = more; out.hidden = false;
      document.getElementById("bo-copy").hidden = false;
      U.count("black-out", "dates");
      status("Social Security, claim, card and long account numbers are replaced with [hidden]. Read it through for anything else, such as names or addresses.");
    }
    U.show(
      h("h1", { class: "long", text: "Black out private details" }),
      h("p", { class: "lead", text: "Before you share a letter or a photo of one with a helper, an office or a group, hide your Social Security number, claim number, card and account numbers. Everything happens on this device: nothing is uploaded." }),
      h("h2", { text: "A photo, a scan or a PDF" }),
      U.field("bo-file", "Choose the file", "PDF, JPEG or PNG. You can choose several photos at once.", h("input", { type: "file", accept: "application/pdf,image/*", multiple: "multiple", on: { change: open } })),
      statusBox(),
      h("div", { id: "bo-tools", hidden: "hidden" },
        h("p", { class: "small", text: "Drag across each part to hide it: a black box covers it. The saved file is made from the blacked-out picture, so the hidden part cannot be uncovered. The saved file also leaves out hidden photo details, such as where a photo was taken." }),
        h("p", { id: "bo-pages", class: "small" }),
        U.row(U.quiet("Previous page", function () { if (current > 0) { current -= 1; drawPage(); } }),
          U.quiet("Next page", function () { if (current < pages.length - 1) { current += 1; drawPage(); } }),
          U.quiet("Undo last box", function () { for (var i = boxes.length - 1; i >= 0; i--) if (boxes[i].page === current) { boxes.splice(i, 1); break; } drawPage(); })),
        h("div", { id: "bo-canvas", class: "bo-wrap" }),
        U.row(U.go("Save as a PDF", function () { save(true); }), U.quiet("Save this page as a picture", function () { save(false); }))),
      h("h2", { text: "Text you copied" }),
      U.field("bo-text", "Paste the text", "From an email, a message or a letter you copied.", h("textarea", { rows: "6" })),
      U.row(U.go("Hide the numbers", cleanText)),
      h("textarea", { id: "bo-out", rows: "6", readonly: "readonly", hidden: "hidden", "aria-label": "Text with numbers hidden" }),
      h("p", {}, h("button", { id: "bo-copy", class: "copy", type: "button", hidden: "hidden", text: "Copy", on: { click: function (ev) {
        var t = document.getElementById("bo-out").value, b = ev.currentTarget;
        try { navigator.clipboard.writeText(t).then(function () { b.textContent = "Copied"; }); } catch (e) { b.textContent = "Select the text and copy it"; }
      } } })),
      note("This finds numbers by their pattern. It can miss a number written in an unusual way, and it does not hide names or addresses. Always read the result before you share it."));
  }

  /* ================================================================ photos to one PDF */
  function photosToPdf() {
    U.count("photos-to-pdf", "start"); U.setDatebar(null);
    var list = [];
    function render() {
      var ul = document.getElementById("pp-list"); if (!ul) return;
      ul.innerHTML = "";
      list.forEach(function (it, i) {
        ul.appendChild(h("li", { class: "pp-item" }, h("img", { src: it.url, alt: "Page " + (i + 1), class: "pp-thumb" }),
          h("span", { text: "Page " + (i + 1) + ": " + it.file.name }),
          h("span", { class: "pp-move" },
            h("button", { class: "copy", type: "button", text: "Move up", "aria-label": "Move page " + (i + 1) + " up", disabled: i === 0 ? "disabled" : null, on: { click: function () { var x = list.splice(i, 1)[0]; list.splice(i - 1, 0, x); render(); } } }), " ",
            h("button", { class: "copy", type: "button", text: "Move down", "aria-label": "Move page " + (i + 1) + " down", disabled: i === list.length - 1 ? "disabled" : null, on: { click: function () { var x = list.splice(i, 1)[0]; list.splice(i + 1, 0, x); render(); } } }), " ",
            h("button", { class: "copy", type: "button", text: "Remove", "aria-label": "Remove page " + (i + 1), on: { click: function () { URL.revokeObjectURL(list[i].url); list.splice(i, 1); render(); } } }))));
      });
      document.getElementById("pp-make").hidden = !list.length;
    }
    function add(ev) {
      Array.prototype.slice.call(ev.target.files || []).forEach(function (f) {
        if (!isImage(f)) { status("“" + f.name + "” is not a picture.", true); return; }
        if (list.length >= 60) { status("60 pages is the most one PDF can have here.", true); return; }
        list.push({ file: f, url: URL.createObjectURL(f) });
      });
      ev.target.value = "";
      render();
      if (list.length) status(list.length + (list.length === 1 ? " page." : " pages.") + " Put them in order, then make the PDF.");
    }
    async function make() {
      var q = document.getElementById("pp-quality").value === "small" ? [1400, 0.7] : [2000, 0.85];
      status("Making the PDF…");
      var pics = [];
      for (var i = 0; i < list.length; i++) {
        try { pics.push(await window.PdfWrite.jpeg(await loadImage(list[i].file), q[0], q[1])); }
        catch (e) { status(pictureProblem(list[i].file), true); return; }
      }
      var pdf = window.PdfWrite.fromJpegs(pics);
      saveBlob("documents.pdf", pdf);
      U.count("photos-to-pdf", "kit");
      status("Saved documents.pdf: " + pics.length + (pics.length === 1 ? " page, " : " pages, ") + size(pdf.size) + ". Open it and check every page is clear before you send it.");
    }
    U.show(
      h("h1", { class: "long", text: "Make one PDF from my photos" }),
      h("p", { class: "lead", text: "Turn photos of pay stubs, bills, letters or an ID into one PDF to upload, email or fax. Each photo becomes a Letter-size page. Nothing is uploaded: the PDF is made on this device." }),
      U.field("pp-files", "Add photos", "JPEG or PNG. You can add more than once.", h("input", { type: "file", accept: "image/*", multiple: "multiple", on: { change: add } })),
      statusBox(),
      h("ol", { id: "pp-list", class: "pp-list" }),
      h("div", { id: "pp-make", hidden: "hidden" },
        U.field("pp-quality", "Size", null, h("select", {}, h("option", { value: "clear", text: "Clear: for most uploads" }), h("option", { value: "small", text: "Smaller: for strict upload limits or fax" }))),
        U.row(U.go("Make the PDF", make))),
      note("For a clear page: flat surface, good light, the whole page in the photo. The PDF leaves out hidden photo details, such as where a photo was taken."));
  }

  /* ================================================================ shrink a file */
  function shrink() {
    U.count("shrink-file", "start"); U.setDatebar(null);
    var file = null;
    async function go() {
      var limit = Number(document.getElementById("sh-limit").value) * MB;
      if (!file) { status("Choose a file first.", true); return; }
      if (file.size <= limit) { status("This file is already " + size(file.size) + ", under the limit. You can upload it as it is."); return; }
      status("Shrinking…");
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
        } else status("Choose a PDF or a picture.", true);
      } catch (e) { status("The file could not be shrunk.", true); }
    }
    function done(blob, name, fits, wasPdf) {
      saveBlob(name, blob); U.count("shrink-file", "kit");
      status((fits ? "Saved " + name + ": " + size(file.size) + " down to " + size(blob.size) + "." : "The smallest this could get while staying readable is " + size(blob.size) + ". Split the file into parts, or send fewer pages at a time.") +
        (wasPdf ? " The pages are now pictures, so the words cannot be selected or searched. Check that every page is still easy to read." : " Check that it is still easy to read."), !fits);
    }
    U.show(
      h("h1", { class: "long", text: "Shrink a file to the upload limit" }),
      h("p", { class: "lead", text: "A state portal or an email may refuse a large file. Make a PDF or photo smaller, on this device, so it fits the limit the site gives." }),
      U.field("sh-file", "Choose the file", "PDF, JPEG or PNG.", h("input", { type: "file", accept: "application/pdf,image/*", on: { change: function (ev) { file = ev.target.files[0] || null; if (file) status("“" + file.name + "” is " + size(file.size) + "."); } } })),
      U.field("sh-limit", "The upload limit", "The site that asks for the file usually says its limit.", h("select", {}, [1, 2, 3, 4, 5, 10, 20].map(function (n) { return h("option", { value: String(n), selected: n === 5 ? "selected" : null, text: n + " MB" }); }))),
      U.row(U.go("Make it smaller", go)),
      statusBox(),
      note("Nothing is uploaded. A shrunk PDF is rebuilt from pictures of its pages, which is why its words can no longer be selected."));
  }

  /* ================================================================ payee spending log */
  var LOG_KEY = "dd.payeeLog", LOG_KIND = "benefits-letter-helper-payee-log";
  var KINDS = [["received", "Benefits received"], ["housing", "Spent: housing and utilities"], ["food", "Spent: food"], ["medical", "Spent: medical and dental"],
    ["clothing", "Spent: clothing"], ["personal", "Spent: personal items, recreation and other"], ["saved", "Saved for the person"]];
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
      h("h1", { class: "long", text: "Payee spending log" }),
      h("p", { class: "lead", text: "For a representative payee: write down each benefit payment received, each thing you buy for the person, and what you save. The totals help with Social Security's yearly Representative Payee Report. The log is kept only in this browser; save a copy as a file too." }),
      h("h2", { text: "Add an entry" }),
      h("form", { novalidate: "novalidate", on: { submit: function (ev) {
        ev.preventDefault();
        var r = { date: document.getElementById("pl-date").value, kind: U.picked("pl-kind"), amount: String(document.getElementById("pl-amount").value).replace(/[$,\s]/g, ""), what: document.getElementById("pl-what").value.trim() };
        var bad = {};
        if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date)) bad["pl-date"] = "Enter the date.";
        if (!r.kind) bad["pl-kind"] = "Choose what it was.";
        if (!(Number(r.amount) > 0) || Number(r.amount) > 1e7) bad["pl-amount"] = "Enter the amount, like 125.40.";
        if (/\d{3}[-\s]?\d{2}[-\s]?\d{4}/.test(r.what)) bad["pl-what"] = "Leave out Social Security, claim and account numbers.";
        if (Object.keys(bad).length) { payeeLog(bad); return; }
        var all = loadLog(); all.push(cleanEntry(r));
        if (!keepLog(all)) { status("This browser would not keep the log. Save it as a file instead.", true); }
        U.count("payee-log", "dates"); payeeLog();
      } } },
        h("div", { class: "pair" }, h("div", { class: "cell" }, U.field("pl-date", "Date", null, h("input", { type: "date" }), problems)),
          h("div", { class: "cell" }, U.field("pl-amount", "Amount", null, h("input", { type: "text", inputmode: "decimal", autocomplete: "off" }), problems))),
        U.choice("pl-kind", "What was it?", KINDS, "", problems),
        U.field("pl-what", "Note", "Optional. For example: rent for March, or groceries at the market.", h("input", { type: "text", maxlength: "120", autocomplete: "off" }), problems),
        U.row(U.go("Add to the log", null, "submit"))),
      statusBox(),
      h("h2", { text: "Totals" }),
      h("div", { class: "pair" }, h("div", { class: "cell" }, U.field("pl-from", "Start date", null, h("input", { type: "date", value: from }))),
        h("div", { class: "cell" }, U.field("pl-to", "End date", null, h("input", { type: "date", value: to })))),
      U.row(U.quiet("Show totals for these dates", function () { payeeLog(); })),
      h("table", { class: "plain" },
        h("tr", {}, h("th", { scope: "col", text: "" }), h("th", { scope: "col", text: "Total" })),
        KINDS.map(function (k) { return h("tr", {}, h("td", { text: k[1] }), h("td", { class: "num", text: money(totals[k[0]]) })); }),
        h("tr", {}, h("td", {}, h("b", { text: "All spending" })), h("td", { class: "num" }, h("b", { text: money(spent) })))),
      note("Keep receipts and bank statements as well: Social Security may ask to see them. Benefits must be used for the person's needs, and money not needed is saved for them."),
      h("h2", { text: "Entries" + (inRange.length ? " (" + inRange.length + ")" : "") }),
      inRange.length ? h("div", { class: "table-wrap" }, h("table", { class: "plain" },
        h("tr", {}, ["Date", "What", "Amount", "Note", ""].map(function (t) { return h("th", { scope: "col", text: t }); })),
        inRange.map(function (r) {
          return h("tr", {}, h("td", { text: U.niceDate(r.date) }), h("td", { text: kindName(r.kind) }), h("td", { class: "num", text: money(r.amount) }), h("td", { text: r.what }),
            h("td", {}, h("button", { class: "copy", type: "button", text: "Remove", on: { click: function () {
              var all = loadLog(), i = all.findIndex(function (x) { return x.date === r.date && x.kind === r.kind && x.amount === r.amount && x.what === r.what; });
              if (i >= 0) { all.splice(i, 1); keepLog(all); } payeeLog();
            } } })));
        }))) : h("p", { text: "No entries for these dates yet." }),
      h("h2", { text: "Save or open the log" }),
      U.row(U.quiet("Save the log as a file", function () { U.count("payee-log", "kit"); U.download("payee-log.json", "application/json", JSON.stringify({ kind: LOG_KIND, version: 1, rows: loadLog() }, null, 1)); }),
        U.quiet("Save the totals as text", function () {
          U.download("payee-totals.txt", "text/plain", "Payee spending log totals" + (from || to ? " from " + (from || "the start") + " to " + (to || "the latest entry") : "") + "\n\n" +
            KINDS.map(function (k) { return k[1] + ": " + money(totals[k[0]]); }).join("\n") + "\nAll spending: " + money(spent) + "\n");
        }),
        U.quiet("Print", function () { window.print(); })),
      U.field("pl-open", "Open a saved log", "This replaces the log in this browser.", h("input", { type: "file", accept: ".json,application/json", on: { change: function (ev) {
        var f = ev.target.files[0]; if (!f) return;
        var fr = new FileReader();
        fr.onload = function () { var d; try { d = JSON.parse(String(fr.result)); } catch (e) { d = null; }
          if (!d || d.kind !== LOG_KIND || !Array.isArray(d.rows)) { status("This is not a payee log saved from this site.", true); return; }
          keepLog(d.rows.map(cleanEntry).filter(Boolean).slice(0, 5000)); payeeLog(); };
        fr.readAsText(f);
      } } })),
      U.row(U.quiet("Clear the log from this browser", function () { try { localStorage.removeItem(LOG_KEY); } catch (e) { /* nothing kept */ } payeeLog(); })),
      note("Only this browser keeps the log. Clearing your browser data or using another device starts an empty log, so save a copy as a file."));
  }

  /* ================================================================ cover sheet */
  function cover(problems) {
    U.count("cover-sheet", "start"); U.setDatebar(null);
    problems = problems || {};
    function v(id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; }
    U.show(
      h("h1", { class: "long", text: "Fax or mail cover sheet" }),
      h("p", { class: "lead", text: "A first page to put on top of papers you fax, mail or hand in, so they reach your file. Print it and write your claim or case number on it by hand: this site never asks for it." }),
      h("form", { novalidate: "novalidate", on: { submit: function (ev) {
        ev.preventDefault();
        var d = { name: v("cv-name"), phone: v("cv-phone"), to: v("cv-to"), fax: v("cv-fax"), pages: v("cv-pages"), about: v("cv-about"), items: v("cv-items"), note: v("cv-note") };
        var bad = {};
        if (!d.name) bad["cv-name"] = "Enter your name.";
        if (!d.to) bad["cv-to"] = "Enter the office or agency it is going to.";
        if (d.pages && !/^\d{1,3}$/.test(d.pages)) bad["cv-pages"] = "Enter the number of pages, like 6.";
        if (/\d{3}[-\s]?\d{2}[-\s]?\d{4}/.test([d.name, d.phone, d.to, d.about, d.items, d.note].join(" "))) bad["cv-items"] = "Leave out your Social Security, claim and case numbers. Write them on the printed page by hand.";
        if (Object.keys(bad).length) { cover(bad); return; }
        U.count("cover-sheet", "kit"); sheet(d);
      } } },
        U.field("cv-name", "Your name", null, h("input", { type: "text", maxlength: "80", autocomplete: "name" }), problems),
        U.field("cv-phone", "Your phone number", "Optional, so the office can call you.", h("input", { type: "tel", maxlength: "30", autocomplete: "tel" }), problems),
        U.field("cv-to", "Going to", "For example: Social Security, Orlando office; or Florida DCF ACCESS.", h("input", { type: "text", maxlength: "120" }), problems),
        U.field("cv-fax", "Their fax number", "Optional.", h("input", { type: "tel", maxlength: "30" }), problems),
        U.field("cv-about", "What it is about", "For example: SNAP renewal, request for reconsideration, or proof of income the letter asked for.", h("input", { type: "text", maxlength: "160" }), problems),
        U.field("cv-items", "What is enclosed", "One item per line.", h("textarea", { rows: "5", maxlength: "1500" }), problems),
        U.field("cv-pages", "Total pages, including this one", "Optional.", h("input", { type: "text", inputmode: "numeric", maxlength: "3" }), problems),
        U.field("cv-note", "A short message", "Optional.", h("textarea", { rows: "3", maxlength: "600" }), problems),
        U.row(U.go("Make the cover sheet", null, "submit"))));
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
          [["Date", today], ["To", d.to + (d.fax ? " (fax " + d.fax + ")" : "")], ["From", d.name + (d.phone ? ", " + d.phone : "")], ["Claim or case number", " "]]
            .concat(d.about ? [["About", d.about]] : []).concat(d.pages ? [["Pages, including this one", d.pages]] : [])
            .map(function (r) { return h("tr", {}, h("th", { scope: "row", text: r[0] }), h("td", { class: r[0] === "Claim or case number" ? "write-in" : null, text: r[1] })); })),
        items.length ? [h("h2", { text: "Enclosed" }), h("ul", {}, items.map(function (s) { return h("li", { text: s }); }))] : null,
        d.note ? h("p", { text: d.note }) : null,
        h("p", { text: "Please add these papers to my file. Contact me if any page is missing or hard to read." })),
      h("div", { class: "no-print" },
        note("Write your claim or case number in the box after you print. Keep a copy of everything you send and the fax confirmation page or mailing receipt."),
        U.row(U.go("Print", function () { window.print(); }), U.quiet("Download as text", function () { U.download("cover-sheet.txt", "text/plain", text); }),
          U.quiet("Change it", function () { cover(); }))));
  }

  window.Modules.tools = {
    "black-out": { start: blackout }, "photos-to-pdf": { start: photosToPdf }, "shrink-file": { start: shrink },
    "payee-log": { start: function () { payeeLog(); } }, "cover-sheet": { start: function () { cover(); } }
  };
})();
