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
    ["ssa-overpayment", "Social Security says I was paid too much"],
    ["ssa-denied", "Social Security turned down my claim"],
    ["ssa-disability-ended", "Social Security says my disability ended"],
    ["fl-snap", "Florida SNAP (food assistance)"],
    ["fl-medicaid", "Florida Medicaid"],
    ["other", "Something else"]
  ];
  var ACTIONS = [["denied", "Turns me down"], ["reduced", "Cuts my benefits"], ["stopped", "Stops my benefits"]];
  var KINDS = [["letter", "Letter I got"], ["call", "Call"], ["sent", "Something I sent"], ["visit", "Visit or meeting"], ["other", "Other"]];
  var REASONS = [
    ["facts", "The facts in the letter are wrong."],
    ["amount", "The amount in the letter is wrong."],
    ["reported", "I reported the change on time."],
    ["papers", "I sent the papers they asked for."],
    ["fault", "I was not at fault for the overpayment."],
    ["health", "My health has not improved."],
    ["late", "I did not get the letter in time."]
  ];
  var ASKS = [
    ["change", "I ask that the decision be changed."],
    ["hearing", "I ask for a hearing."],
    ["keep", "I ask that my benefits stay the same while this is decided."],
    ["waiver", "I ask that the overpayment be waived."]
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
    if (c.letter_date) out.push("I disagree with the decision in the letter dated " + U.niceDate(c.letter_date) + ".");
    else out.push("I disagree with the decision in the letter I got.");
    c.reasons.forEach(function (r) { out.push(label(REASONS, r)); });
    if (c.words) out.push(c.words);
    c.asks.forEach(function (r) { out.push(label(ASKS, r)); });
    if (c.evidence.length) out.push("My evidence is listed in the evidence index.");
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
    U.show(h("p", { class: "status", role: "status", text: "Loading…" }));
    loadCase().then(function (c) { return fetchDates(c).then(function () { render(c, {}); }); });
  }

  function render(c, problems) {
    problems = problems || {};
    function keep(again) { return saveCase(c).then(function () { if (again) return fetchDates(c); }).then(function () { render(c, {}); }); }
    var events = c.events.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    var said = statement(c);

    U.show(
      h("h1", { class: "long", text: "My case" }),
      h("p", { class: "lead", text: "Keep everything about one letter in one place: the dates, what happened, what you sent and your evidence. Then make one packet to send with an appeal or bring to a hearing." }),
      h("p", { class: "small", text: kept
        ? "Your case stays in this browser on this device. Nothing you add here is sent to this site, except the kind of letter and its dates, to work out your dates."
        : "This browser cannot keep your case, so it will be gone when you close this page. Make your packet before you leave." }),
      h("p", { id: "case-status", class: "status", role: "status", "aria-live": "polite" }),

      h("h2", { text: "1. What your case is about" }),
      h("form", { novalidate: "novalidate", on: { submit: function (ev) {
        ev.preventDefault();
        var x = { issue: U.picked("c-issue"), action: U.picked("c-action"), letter_date: v("c-letter"), arrived: v("c-arrived"), says: v("c-says") }, bad = {};
        if (!x.issue) bad["c-issue"] = "Choose what your case is about.";
        if (x.letter_date && !isDay(x.letter_date)) bad["c-letter"] = "Enter the date printed on the letter.";
        if (x.issue && x.issue !== "other" && !x.letter_date) bad["c-letter"] = "Enter the date printed on the letter.";
        if (/^fl-/.test(x.issue) && !x.action) bad["c-action"] = "Choose what the letter does.";
        if (x.arrived && x.letter_date && x.arrived < x.letter_date) bad["c-arrived"] = "This is before the date on the letter.";
        if (hasNumber(x.says)) bad["c-says"] = "Leave out case, card and Social Security numbers.";
        if (Object.keys(bad).length) { Object.assign(c, x); render(c, bad); U.firstProblem(); return; }
        Object.assign(c, x); U.count("my-case", "dates"); keep(true);
      } } },
        U.choice("c-issue", "What is the letter about?", ISSUES, c.issue, problems),
        U.choice("c-action", "Florida SNAP or Medicaid only: what does the letter do?", ACTIONS, c.action, problems),
        h("div", { class: "pair" },
          h("div", { class: "cell" }, U.field("c-letter", "Date printed on the letter", null, h("input", { type: "date", value: c.letter_date }), problems)),
          h("div", { class: "cell" }, U.field("c-arrived", "Day it reached you", "Optional. Social Security letters only.", h("input", { type: "date", value: c.arrived }), problems))),
        U.field("c-says", "What the letter says, in a few words", "Optional. For example: says I owe $1,200.", h("input", { type: "text", maxlength: "300", autocomplete: "off", value: c.says }), problems),
        U.row(U.go("Save and show my dates", null, "submit"))),

      datesPart(c),

      h("h2", { text: "2. Timeline" }),
      h("p", { class: "small", text: "Every letter, call, visit and thing you sent, with the date. Write down who you spoke to and what they said." }),
      events.length ? h("ol", { class: "case-timeline" }, events.map(function (e) {
        return h("li", {}, h("b", { text: U.niceDate(e.date) }), " ", h("span", { class: "small", text: label(KINDS, e.kind) + ": " }), h("span", { text: e.what }), " ",
          h("button", { class: "copy", type: "button", text: "Remove", on: { click: function () { c.events.splice(c.events.indexOf(e), 1); keep(false); } } }));
      })) : h("p", { class: "small", text: "Nothing added yet." }),
      h("form", { novalidate: "novalidate", on: { submit: function (ev) {
        ev.preventDefault();
        var x = { date: v("c-edate"), kind: v("c-ekind") || "other", what: v("c-ewhat") }, bad = {};
        if (!isDay(x.date)) bad["c-edate"] = "Enter the date.";
        if (!x.what) bad["c-ewhat"] = "Say what happened.";
        else if (hasNumber(x.what)) bad["c-ewhat"] = "Leave out case, card and Social Security numbers.";
        if (Object.keys(bad).length) { render(c, bad); U.firstProblem(); return; }
        c.events.push(x); U.count("my-case", "kit"); keep(false);
      } } },
        h("div", { class: "pair" },
          h("div", { class: "cell" }, U.field("c-edate", "Date", null, h("input", { type: "date" }), problems)),
          h("div", { class: "cell" }, U.field("c-ekind", "What kind", null, h("select", {}, KINDS.map(function (k) { return h("option", { value: k[0], text: k[1] }); })), problems))),
        U.field("c-ewhat", "What happened", "For example: called, spoke to Ms. Lee, she said the appeal was received.", h("input", { type: "text", maxlength: "300", autocomplete: "off" }), problems),
        U.row(U.go("Add to the timeline", null, "submit"))),

      h("h2", { text: "3. Evidence" }),
      h("p", { class: "small" }, "Photos or PDFs that back up what you say: pay stubs, letters, receipts, medical records. Black out your Social Security number first. ", h("a", { href: "#black-out", text: "Black out private details" })),
      c.evidence.length ? h("ol", { class: "case-evidence" }, c.evidence.map(function (e, i) {
        return h("li", {}, h("b", { text: "Exhibit " + (i + 1) + ": " }), h("span", { text: e.label || e.name }), " ", h("span", { class: "small", text: "(" + e.name + ", " + size(e.size) + ")" }), " ",
          h("button", { class: "copy", type: "button", text: "Remove", on: { click: function () { c.evidence.splice(i, 1); dropFile(e.id); keep(false); } } }));
      })) : h("p", { class: "small", text: "Nothing added yet." }),
      h("form", { novalidate: "novalidate", on: { submit: function (ev) {
        ev.preventDefault();
        var input = document.querySelector("#c-file"), files = Array.prototype.slice.call((input && input.files) || []), what = v("c-flabel"), bad = {};
        if (!files.length) bad["c-file"] = "Choose a photo or a PDF.";
        else if (c.evidence.length + files.length > MAX_FILES) bad["c-file"] = "A case can hold up to 30 files.";
        else files.forEach(function (f) {
          if (!isPdf(f) && !isImage(f)) bad["c-file"] = "“" + f.name + "” is not a PDF or a picture.";
          else if (f.size > MAX_FILE) bad["c-file"] = "“" + f.name + "” is larger than 20 MB.";
        });
        if (hasNumber(what)) bad["c-flabel"] = "Leave out case, card and Social Security numbers.";
        if (Object.keys(bad).length) { render(c, bad); U.firstProblem(); return; }
        status("Adding…");
        var chain = Promise.resolve();
        files.forEach(function (f) {
          chain = chain.then(function () {
            var id = "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
            return putFile(id, f).then(function () { c.evidence.push({ id: id, label: what || f.name, name: f.name, type: f.type || (isPdf(f) ? "application/pdf" : "image/jpeg"), size: f.size, date: "" }); });
          });
        });
        chain.then(function () { U.count("my-case", "kit"); return keep(false); }, function () { status("This browser could not keep the file. It may be out of space.", true); });
      } } },
        U.field("c-file", "Choose files", "PDF, JPEG or PNG, up to 20 MB each. You can choose several.", h("input", { type: "file", accept: "application/pdf,image/*", multiple: "multiple" }), problems),
        U.field("c-flabel", "What it shows", "Optional. For example: pay stubs for March. If you leave it blank, the file name is used.", h("input", { type: "text", maxlength: "160", autocomplete: "off" }), problems),
        U.row(U.go("Add the evidence", null, "submit"))),

      h("h2", { text: "4. Why I disagree" }),
      h("p", { class: "small", text: "Answer in your own words. This becomes the statement at the front of your packet. Only say what is true." }),
      h("form", { novalidate: "novalidate", on: { submit: function (ev) {
        ev.preventDefault();
        var x = { reasons: U.ticked("c-reasons"), words: v("c-words"), asks: U.ticked("c-asks") }, bad = {};
        if (hasNumber(x.words)) bad["c-words"] = "Leave out case, card and Social Security numbers.";
        if (Object.keys(bad).length) { Object.assign(c, x); render(c, bad); U.firstProblem(); return; }
        Object.assign(c, x); U.count("my-case", "kit"); keep(false).then(function () { status("Statement saved."); });
      } } },
        U.ticks("c-reasons", "What is wrong with the decision? Tick what is true.", REASONS, c.reasons, problems),
        U.field("c-words", "Explain in your own words", "What happened, and why the decision should be different. Point to your evidence, like: see Exhibit 2.", h("textarea", { rows: "6", maxlength: "4000", text: c.words }), problems),
        U.ticks("c-asks", "What are you asking for?", ASKS, c.asks, problems),
        U.row(U.go("Save my statement", null, "submit"))),
      said.length > 1 ? U.draftBox("Your statement", said.join("\n\n"), "my-statement.txt") : null,

      h("h2", { text: "5. Make my case packet" }),
      h("p", { class: "small", text: "One PDF: a cover page, a summary with your dates, your statement, your timeline, an evidence index, and every evidence page marked with its exhibit number. It is made on this device." }),
      U.field("c-name", "Your name for the cover page", "Optional. Write your claim or case number on the cover by hand if the office asks for it.", h("input", { type: "text", maxlength: "80", autocomplete: "name" }), problems),
      U.row(U.go("Make my case packet", function () { packet(c); })),

      h("h2", { text: "Also useful" }),
      h("ul", { class: "ways" },
        U.way("Get ready for my hearing", "A one-page outline: what the agency says, your evidence and your questions.", function () { location.hash = "hearing-prep"; }),
        U.way("Keep a record of what I sent", "A record file of what you sent, with questions for your next call.", function () { location.hash = "filed"; }),
        U.way("Understand your situation", "Short explanations of the rules, each with its source.", function () { location.hash = "learn"; })),
      U.row(U.quiet("Delete my case from this browser", function () {
        wipe().then(function () { dates = null; render(clean({}), {}); status("Your case was deleted from this browser."); });
      })),
      h("p", { class: "small", text: "This is an independent tool, not a government agency, and not legal advice." }));
  }

  function datesPart(c) {
    if (!c.issue) return null;
    if (c.issue === "other") return h("p", { class: "small", text: "For this kind of letter, the deadline is on the letter. Add it to your timeline." });
    if (!dates) return null;
    if (dates.failed) return h("p", { class: "status err", text: "Your dates could not be worked out right now. Check your connection and try again." });
    if (dates.problems) return h("p", { class: "status err", text: Object.keys(dates.problems).map(function (k) { return dates.problems[k]; }).join(" ") });
    return h("div", { class: "case-dates" },
      h("h3", { text: dates.headline }),
      h("ul", {}, dates.items.map(function (it) {
        return h("li", { class: it.passed ? "passed" : (it.days_left <= 14 ? "soon" : null) },
          h("b", { text: it.date_long }), " ", h("span", { text: it.label }),
          h("span", { class: "small", text: it.passed ? " (passed)" : it.days_left === 0 ? " (today)" : " (" + it.days_left + (it.days_left === 1 ? " day left)" : " days left)") }),
          it.note ? h("p", { class: "small", text: it.note }) : null,
          it.source ? h("p", { class: "small" }, h("span", { text: (it.rule || "") + " " }), U.link(it.source, "Source")) : null);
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
    if (hasNumber(name)) { status("Leave out case, card and Social Security numbers.", true); return; }
    if (!c.issue && !c.events.length && !c.evidence.length) { status("Add what your case is about first.", true); return; }
    if (!window.PdfWrite || !window.PdfWrite.build) { status("The packet could not be made in this browser.", true); return; }
    status("Making your packet…");
    var exhibits = [];
    try {
      for (var i = 0; i < c.evidence.length; i++) {
        var e = c.evidence[i], blob = await getFile(e.id), pics = [];
        if (!blob) { status("Exhibit " + (i + 1) + " is missing from this browser. Remove it and add it again.", true); return; }
        try {
          if (isPdf({ type: e.type, name: e.name })) pics = await window.PdfText.pictures(blob, 1700);
          else pics = [await loadImage(blob)];
        } catch (err) { status("Exhibit " + (i + 1) + " (“" + e.name + "”) could not be opened. Remove it, or save it again as a PDF or JPEG.", true); return; }
        var pages = [];
        for (var p = 0; p < pics.length; p++) {
          var head = "Exhibit " + (i + 1) + ", page " + (p + 1) + " of " + pics.length + ": " + (e.label || e.name);
          pages.push(await window.PdfWrite.jpeg(stamp(pics[p], head), 1800, 0.82));
        }
        exhibits.push({ e: e, pages: pages });
      }
    } catch (err) { status("The packet could not be made. Try with fewer or smaller files.", true); return; }

    var m = measure(), front = 0, text = null;
    for (var round = 0; round < 3; round++) {
      text = window.PdfWrite.typeset(blocks(c, name, exhibits, front), m);
      if (text.length === front) break;
      front = text.length;
    }
    var total = text.length + exhibits.reduce(function (n, x) { return n + x.pages.length; }, 0);
    text.forEach(function (pg, k) { pg.text.push({ x: 72, y: 792 - 36, size: 9, str: "Page " + (k + 1) + " of " + total }); });
    var all = text.slice();
    exhibits.forEach(function (x) { x.pages.forEach(function (pg) { all.push({ bytes: pg.bytes, width: pg.width, height: pg.height }); }); });
    try {
      saveBlob("my-case-packet.pdf", window.PdfWrite.build(all));
      U.count("my-case", "kit");
      status("Saved my-case-packet.pdf (" + total + (total === 1 ? " page" : " pages") + "). Open it and check every page before you send it. Keep a copy.");
    } catch (err) { status("The packet could not be saved.", true); }
  }

  function blocks(c, name, exhibits, front) {
    var b = [], today = new Date(), iso = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" + String(today.getDate()).padStart(2, "0");
    function head(s) { b.push({ str: s, size: 14, bold: true, gap: 14 }); }
    function line(s) { b.push({ str: s }); }
    function bullet(s) { b.push({ str: s, bullet: true, indent: 12 }); }
    b.push({ str: "Case packet", size: 24, bold: true, gap: 120 });
    if (c.issue) b.push({ str: label(ISSUES, c.issue), size: 14, gap: 10 });
    if (name) b.push({ str: "Prepared by " + name, gap: 24 });
    b.push({ str: "Made on " + U.niceDate(iso), gap: name ? 0 : 24 });
    if (c.letter_date) line("About the letter dated " + U.niceDate(c.letter_date));
    b.push({ str: "Claim or case number: ______________________", gap: 24 });
    b.push({ str: "Contents: summary, statement, timeline, evidence index and evidence.", gap: 24 });
    b.push({ pageBreak: true });

    head("Summary");
    if (c.issue) line("What this is about: " + label(ISSUES, c.issue));
    if (c.action && /^fl-/.test(c.issue)) line("What the letter does: " + label(ACTIONS, c.action));
    if (c.letter_date) line("Date printed on the letter: " + U.niceDate(c.letter_date));
    if (c.arrived) line("Day it reached me: " + U.niceDate(c.arrived));
    if (c.says) line("What the letter says: " + c.says);
    if (dates && dates.items && dates.items.length) {
      b.push({ str: "Dates from the rules", bold: true, gap: 8 });
      dates.items.forEach(function (it) { bullet(it.date_long + ": " + it.label); });
    }

    head("Why I disagree");
    statement(c).forEach(function (s) { b.push({ str: s, gap: 4 }); });

    head("Timeline");
    var ev = c.events.slice().sort(function (a, z) { return a.date < z.date ? -1 : a.date > z.date ? 1 : 0; });
    if (ev.length) ev.forEach(function (e) { bullet(U.niceDate(e.date) + ". " + label(KINDS, e.kind) + ": " + e.what); });
    else line("Nothing added.");

    head("Evidence index");
    var at = front + 1;
    if (exhibits.length) exhibits.forEach(function (x, i) {
      var n = x.pages.length;
      bullet("Exhibit " + (i + 1) + ": " + (x.e.label || x.e.name) + " (" + (n === 1 ? "page " + at : "pages " + at + " to " + (at + n - 1)) + ")");
      at += n;
    });
    else line("No evidence added.");
    return b;
  }

  window.Modules.mycase = { start: start, _statement: statement, _clean: clean, _blocks: blocks };
})();
