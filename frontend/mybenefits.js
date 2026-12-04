/* "My benefits": a person's programs, dates and papers in one list, kept only in this browser (and in a file they
   save). And the program guides: who a program is for, where to apply, what to bring. Nothing is sent to this site
   except the name of the guide being opened. */
(function () {
  "use strict";
  if (typeof window === "undefined" || !window.UI || !window.Modules) return;
  var U = window.UI, h = U.h;
  var KEY = "dd.mine", KIND = "benefits-letter-helper-my-benefits";
  var PAPERS = ["Photo ID", "Social Security card", "Birth certificates", "Proof of where I live (a lease or a utility bill)", "Pay stubs for the last 30 days",
    "Bank statements", "Award or benefit letters", "Medicare or Medicaid card", "Rent and utility bills", "Medical records and doctors' names"];

  function today() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function left(iso) { return Math.round((Date.parse(iso + "T00:00:00Z") - Date.parse(today() + "T00:00:00Z")) / 864e5); }
  function str(v, n) { return typeof v === "string" ? v.slice(0, n) : ""; }
  function isDay(v) { return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v); }
  function clean(d) {
    d = d && typeof d === "object" ? d : {};
    var arr = function (v) { return Array.isArray(v) ? v : []; };
    return {
      programs: arr(d.programs).map(function (p) { return p && typeof p === "object" ? { id: str(p.id, 40), name: str(p.name, 80), renewal: isDay(p.renewal) ? p.renewal : "", note: str(p.note, 200) } : null; }).filter(function (p) { return p && p.name; }).slice(0, 40),
      dates: arr(d.dates).map(function (x) { return x && isDay(x.date) ? { date: x.date, what: str(x.what, 160), done: x.done === true } : null; }).filter(Boolean).slice(0, 300),
      papers: arr(d.papers).map(function (x) { return x && typeof x === "object" && str(x.what, 120) ? { what: str(x.what, 120), where: str(x.where, 120), have: x.have === true } : null; }).filter(Boolean).slice(0, 100)
    };
  }
  function load() { try { return clean(JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { return clean({}); } }
  function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { return false; } }
  function hasNumber(text) { return /\d{3}[-\s]?\d{2}[-\s]?\d{4}/.test(text) || /\d{9,}/.test(text.replace(/[\s-]/g, "")); }
  function guideName(id) { var g = (U.guides() || []).filter(function (x) { return x.id === id; })[0]; return g ? g.name : ""; }

  /* Everything with a date, soonest first: program renewals and the person's own dates. */
  function upcoming(d) {
    var list = d.programs.filter(function (p) { return p.renewal; }).map(function (p) { return { date: p.renewal, what: "Renewal: " + p.name }; })
      .concat(d.dates.filter(function (x) { return !x.done; }));
    return list.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  }
  function ics(d) {
    var stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    var esc = function (s) { return String(s).replace(/[\\;,]/g, function (c) { return "\\" + c; }).replace(/\n/g, "\\n"); };
    var ev = upcoming(d).map(function (x, i) {
      var day = x.date.replace(/-/g, ""), next = new Date(Date.parse(x.date + "T00:00:00Z") + 864e5).toISOString().slice(0, 10).replace(/-/g, "");
      return ["BEGIN:VEVENT", "UID:my-benefits-" + day + "-" + i + "@deardeadline.org", "DTSTAMP:" + stamp, "DTSTART;VALUE=DATE:" + day, "DTEND;VALUE=DATE:" + next, "SUMMARY:" + esc(x.what || "Benefits date"),
        "BEGIN:VALARM", "TRIGGER:-P3D", "ACTION:DISPLAY", "DESCRIPTION:" + esc(x.what || "Benefits date"), "END:VALARM", "END:VEVENT"].join("\r\n");
    });
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Dear Deadline//My benefits//EN"].concat(ev).concat(["END:VCALENDAR"]).join("\r\n") + "\r\n";
  }

  function start(problems) {
    U.count("my-benefits", "start"); U.setDatebar(null);
    problems = problems || {};
    var d = load(), soon = upcoming(d), names = U.names();
    var status = h("p", { id: "mine-status", class: "status", role: "status" });
    function store(next) { if (!save(next)) { status.textContent = "This browser would not keep the list. Save it as a file instead."; status.className = "status err"; } start(); }
    function v(id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; }
    var guides = (U.guides() || []).map(function (g) { return [g.id, g.name]; }).concat([["other", "Another program"]]);
    U.show(
      h("h1", { class: "long", text: "My benefits" }),
      h("p", { class: "lead", text: "Your programs, renewal dates, deadlines and papers in one list. It is kept only in this browser, never on this site. Save a copy as a file, because clearing your browser data erases it. Leave out case and Social Security numbers." }),
      h("h2", { text: "Coming up" }),
      soon.length ? h("ul", { class: "dates mine-dates" }, soon.slice(0, 12).map(function (x) {
        var n = left(x.date);
        return h("li", { class: n < 0 ? "passed" : (n <= 14 ? "soon" : null) }, h("b", { text: U.niceDate(x.date) }), " ", h("span", { text: x.what }), " ",
          h("span", { class: "small", text: n < 0 ? " (passed)" : n === 0 ? " (today)" : " (" + n + (n === 1 ? " day left)" : " days left)") }));
      })) : h("p", { text: "No dates yet. Add a program with its renewal date, or a deadline from a letter." }),
      soon.length ? U.row(U.quiet("Add these dates to my calendar", function () { U.count("my-benefits", "kit"); U.download("my-benefits-dates.ics", "text/calendar", ics(d)); })) : null,

      h("h2", { text: "My programs" }),
      d.programs.length ? h("ul", { class: "mine-programs" }, d.programs.map(function (p, i) {
        return h("li", {}, h("b", { text: p.name }), p.renewal ? h("span", { text: " Renewal: " + U.niceDate(p.renewal) + "." }) : null, p.note ? h("span", { class: "small", text: " " + p.note }) : null, " ",
          p.id && p.id !== "other" && names["program/" + p.id] ? h("a", { href: "#program/" + p.id, text: "Guide" }) : null, " ",
          h("button", { class: "copy", type: "button", text: "Remove", on: { click: function () { d.programs.splice(i, 1); store(d); } } }));
      })) : null,
      h("form", { novalidate: "novalidate", on: { submit: function (ev) {
        ev.preventDefault();
        var id = v("m-prog"), name = id === "other" ? v("m-other") : guideName(id), bad = {};
        if (!id) bad["m-prog"] = "Choose a program.";
        else if (!name) bad["m-other"] = "Enter the program's name.";
        if (hasNumber(v("m-note") + " " + v("m-other"))) bad["m-note"] = "Leave out case, card and Social Security numbers.";
        if (Object.keys(bad).length) { start(bad); return; }
        d.programs.push({ id: id, name: name, renewal: v("m-renew"), note: v("m-note") }); U.count("my-benefits", "dates"); store(clean(d));
      } } },
        U.field("m-prog", "Program", null, h("select", {}, h("option", { value: "", text: "Choose one" }), guides.map(function (g) { return h("option", { value: g[0], text: g[1] }); })), problems),
        U.field("m-other", "Name of the program", "Only if you chose Another program.", h("input", { type: "text", maxlength: "80", autocomplete: "off" }), problems),
        U.field("m-renew", "Next renewal or review date", "Optional. It is on your approval or renewal letter.", h("input", { type: "date" }), problems),
        U.field("m-note", "Note", "Optional. For example: caseworker's first name, or the office I use.", h("input", { type: "text", maxlength: "200", autocomplete: "off" }), problems),
        U.row(U.go("Add the program", null, "submit"))),

      h("h2", { text: "Other dates" }),
      d.dates.length ? h("ul", { class: "mine-programs" }, d.dates.map(function (x, i) {
        return h("li", { class: x.done ? "done" : null }, h("b", { text: U.niceDate(x.date) }), " ", h("span", { text: x.what + (x.done ? " (done)" : "") }), " ",
          x.done ? null : h("button", { class: "copy", type: "button", text: "Done", on: { click: function () { x.done = true; store(d); } } }), " ",
          h("button", { class: "copy", type: "button", text: "Remove", on: { click: function () { d.dates.splice(i, 1); store(d); } } }));
      })) : null,
      h("form", { novalidate: "novalidate", on: { submit: function (ev) {
        ev.preventDefault();
        var x = { date: v("m-date"), what: v("m-what") }, bad = {};
        if (!isDay(x.date)) bad["m-date"] = "Enter the date.";
        if (!x.what) bad["m-what"] = "Say what is due.";
        else if (hasNumber(x.what)) bad["m-what"] = "Leave out case, card and Social Security numbers.";
        if (Object.keys(bad).length) { start(bad); return; }
        d.dates.push(x); U.count("my-benefits", "dates"); store(clean(d));
      } } },
        h("div", { class: "pair" }, h("div", { class: "cell" }, U.field("m-date", "Date", null, h("input", { type: "date" }), problems)),
          h("div", { class: "cell" }, U.field("m-what", "What is due", "For example: SNAP interview, or send pay stubs.", h("input", { type: "text", maxlength: "160", autocomplete: "off" }), problems))),
        U.row(U.go("Add the date", null, "submit"))),
      h("p", { class: "small" }, "A helper on this site worked out a date for you? Add it here so it stays in one list. ", h("a", { href: "#day-counter", text: "Day counter" })),

      h("h2", { text: "My papers" }),
      h("p", { class: "small", text: "Programs often ask for the same papers. Tick what you have and note where you keep it, so you can find it fast." }),
      h("ul", { class: "mine-papers" }, d.papers.map(function (x, i) {
        var id = "paper-" + i;
        return h("li", {}, h("input", { type: "checkbox", id: id, checked: x.have ? "checked" : null, on: { change: function (ev) { x.have = ev.target.checked; save(d); } } }),
          h("label", { for: id, text: " " + x.what + (x.where ? ": " + x.where : "") }), " ",
          h("button", { class: "copy", type: "button", text: "Remove", "aria-label": "Remove " + x.what, on: { click: function () { d.papers.splice(i, 1); store(d); } } }));
      })),
      d.papers.length ? null : U.row(U.quiet("Start with a common list", function () { d.papers = PAPERS.map(function (w) { return { what: w, where: "", have: false }; }); store(d); })),
      h("form", { novalidate: "novalidate", on: { submit: function (ev) {
        ev.preventDefault();
        var x = { what: v("m-paper"), where: v("m-where"), have: true }, bad = {};
        if (!x.what) bad["m-paper"] = "Name the paper.";
        if (hasNumber(x.what + " " + x.where)) bad["m-where"] = "Leave out numbers from the paper itself.";
        if (Object.keys(bad).length) { start(bad); return; }
        d.papers.push(x); store(clean(d));
      } } },
        h("div", { class: "pair" }, h("div", { class: "cell" }, U.field("m-paper", "Paper", null, h("input", { type: "text", maxlength: "120", autocomplete: "off" }), problems)),
          h("div", { class: "cell" }, U.field("m-where", "Where I keep it", "Optional. For example: blue folder.", h("input", { type: "text", maxlength: "120", autocomplete: "off" }), problems))),
        U.row(U.go("Add the paper", null, "submit"))),

      h("h2", { text: "Save, open or print" }),
      status,
      U.row(U.quiet("Save as a file", function () { U.count("my-benefits", "kit"); U.download("my-benefits.json", "application/json", JSON.stringify({ kind: KIND, version: 1, data: d }, null, 1)); }),
        U.quiet("Print", function () { window.print(); }),
        U.quiet("Clear from this browser", function () { try { localStorage.removeItem(KEY); } catch (e) { /* nothing kept */ } start(); })),
      U.field("m-open", "Open a saved file", "This replaces the list in this browser.", h("input", { type: "file", accept: ".json,application/json", on: { change: function (ev) {
        var f = ev.target.files[0]; if (!f) return;
        var fr = new FileReader();
        fr.onload = function () { var x; try { x = JSON.parse(String(fr.result)); } catch (e) { x = null; }
          if (!x || x.kind !== KIND) { status.textContent = "This is not a My benefits file saved from this site."; status.className = "status err"; return; }
          store(clean(x.data)); };
        fr.readAsText(f);
      } } })));
  }

  /* A program guide, from rules/programs.json through the server. */
  function guide(id) {
    U.count("program-guide", "start"); U.setDatebar(null);
    var names = U.names();
    U.show(h("p", { class: "status", role: "status", text: "Loading…" }));
    U.api("/api/program-guide", { id: id }).then(function (res) {
      if (!res.ok) { U.show(h("h1", { text: "Program guide" }), h("p", { text: "This guide could not be found." }), U.row(U.quiet("Back to all helpers", function () { location.hash = ""; }))); return; }
      var r = res.data, d = load();
      var already = d.programs.some(function (p) { return p.id === r.id; });
      U.show(
        h("h1", { class: "long", text: r.name }),
        h("p", { class: "lead", text: r.who }),
        r.note ? h("p", { text: r.note }) : null,
        h("h2", { text: "Where to apply" }),
        h("ul", {}, r.apply.map(function (a) { return h("li", {}, U.link(a.url, a.label)); })),
        r.bring ? [h("h2", { text: "What to have ready" }), h("p", { text: r.bring })] : null,
        r.related.length ? [h("h2", { text: "Helpers on this site" }), h("ul", { class: "ways" }, r.related.filter(function (k) { return names[k]; }).map(function (k) {
          return U.way(names[k], "Open this helper.", function () { location.hash = k; });
        }))] : null,
        h("h2", { text: "Keep track" }),
        U.row(already ? h("p", { text: "This program is in My benefits." }) : U.go("Add to My benefits", function () {
          d.programs.push({ id: r.id, name: r.name, renewal: "", note: "" }); save(d); U.count("program-guide", "kit"); location.hash = "my-benefits";
        })),
        h("h2", { text: "Sources" }), U.sources(r.rules),
        r.more_sources.length ? h("ul", { class: "small sources" }, r.more_sources.map(function (u) { return h("li", {}, U.link(u, u)); })) : null,
        h("p", { class: "small", text: "Checked against these official pages on " + U.niceDate(r.checked_on) + ". " + r.disclaimer }));
    }, function () { U.failed(); });
  }

  window.Modules.mine = { start: function () { start(); }, guide: guide };
})();
