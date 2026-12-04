/* The library ("Understand"): plain-language articles and the glossary.
   Every sentence of an article is a rule row from rules/*.json, shown with that row's own source, so the
   library says nothing the helpers don't. The glossary comes from rules/glossary.json. Nothing is stored. */
(function () {
  "use strict";
  if (typeof window === "undefined" || !window.UI || !window.Modules) return;
  var U = window.UI, h = U.h;

  function filterList(input, list) {
    var q = input.value.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean), n = 0;
    list.querySelectorAll("li[data-keys]").forEach(function (li) {
      var hit = words.every(function (w) { return li.getAttribute("data-keys").indexOf(w) >= 0; });
      li.hidden = !hit; if (hit) n += 1;
    });
    return n;
  }

  function index() {
    U.count("library", "start"); U.setDatebar(null);
    var arts = U.articles(), status = h("p", { class: "finder-status small", role: "status" });
    var list = h("ul", { class: "ways learn-list" }, arts.map(function (a) {
      return h("li", { "data-keys": (a.keys + " " + a.name + " " + a.line).toLowerCase() },
        h("a", { class: "way", href: "#learn/" + a.id }, h("b", { text: a.name }), h("span", { text: a.line }), h("i", { "aria-hidden": "true", text: "›" })));
    }));
    var box = h("input", { id: "learn-q", type: "search", autocomplete: "off", on: { input: function () {
      var n = filterList(box, list);
      status.textContent = box.value.trim() ? n + (n === 1 ? " article matches." : " articles match.") : "";
    } } });
    U.show(
      h("h1", { class: "long", text: "Understand your situation" }),
      h("p", { class: "lead", text: "Short explanations of how benefit rules work: deadlines, appeals, hearings, reporting, overpayments and more. Every sentence links to the official rule it comes from." }),
      U.field("learn-q", "Search the articles", "A word or two, like hearing, waiver or Part B.", box),
      status,
      h("p", {}, h("a", { href: "#glossary", text: "Glossary: what the words on your letter mean" })),
      list);
  }

  function article(id) {
    U.count("library", "start"); U.setDatebar(null);
    var names = U.names();
    U.show(h("p", { class: "status", role: "status", text: "Loading…" }));
    U.api("/api/article", { id: id }).then(function (res) {
      if (!res.ok) { U.show(h("h1", { text: "Article not found" }), h("p", {}, h("a", { href: "#learn", text: "All articles" }))); return; }
      var r = res.data;
      U.show(
        h("p", { class: "small" }, h("a", { href: "#learn", text: "All articles" })),
        h("h1", { class: "long", text: r.title }),
        h("p", { class: "lead", text: r.lead }),
        r.sections.map(function (s) {
          return [h("h2", { text: s.heading }), h("ul", { class: "learn-items" }, s.items.map(function (it) {
            return h("li", {}, h("span", { text: it.plain + " " }),
              it.list ? h("ul", {}, it.list.map(function (x) { return h("li", { text: x }); })) : null,
              h("span", { class: "small learn-src" }, U.link(it.source, "Source"), it.law && it.law.length ? [" · ", U.lawLinks(it.law, "")] : null));
          }))];
        }),
        r.related.filter(function (k) { return names[k]; }).length ? [h("h2", { text: "Helpers that act on this" }), h("ul", { class: "ways" }, r.related.filter(function (k) { return names[k]; }).map(function (k) {
          return U.way(names[k], "Open this helper.", function () { location.hash = k; });
        }))] : null,
        h("h2", { text: "Build your case" }),
        h("p", {}, "Keep your letters, dates and evidence together, and make one packet to send or bring to a hearing. ", h("a", { href: "#my-case", text: "Open My case" })),
        h("p", { class: "small", text: r.disclaimer }),
        U.helped ? U.helped("library") : null);
    }, function () { U.failed(); });
  }

  function glossary() {
    U.count("glossary", "start"); U.setDatebar(null);
    U.show(h("p", { class: "status", role: "status", text: "Loading…" }));
    U.api("/api/glossary", {}).then(function (res) {
      if (!res.ok) { U.failed(); return; }
      var terms = res.data.terms, status = h("p", { class: "finder-status small", role: "status" });
      var list = h("dl", { class: "glossary" }, terms.map(function (t) {
        return h("div", { class: "term", id: "term-" + t.id, "data-keys": (t.term + " " + t.plain).toLowerCase() },
          h("dt", { text: t.term }),
          h("dd", {}, h("span", { text: t.plain + " " }), h("span", { class: "small" }, U.link(t.source, "Source"))));
      }));
      var box = h("input", { id: "gl-q", type: "search", autocomplete: "off", on: { input: function () {
        var words = box.value.trim().toLowerCase().split(/\s+/).filter(Boolean), n = 0;
        list.querySelectorAll(".term").forEach(function (d) { var hit = words.every(function (w) { return d.getAttribute("data-keys").indexOf(w) >= 0; }); d.hidden = !hit; if (hit) n += 1; });
        status.textContent = words.length ? n + (n === 1 ? " word matches." : " words match.") : "";
      } } });
      U.show(
        h("p", { class: "small" }, h("a", { href: "#learn", text: "All articles" })),
        h("h1", { class: "long", text: "Glossary" }),
        h("p", { class: "lead", text: "What the words on benefit letters mean, in plain language, each with the official page it comes from." }),
        U.field("gl-q", "Find a word", null, box), status, list,
        h("p", { class: "small", text: res.data.disclaimer }));
      var want = (location.hash.split("/")[1] || "");
      var el = want && document.getElementById("term-" + want);
      if (el) { el.classList.add("hit"); el.scrollIntoView(); }
    }, function () { U.failed(); });
  }

  window.Modules.learn = { index: index, article: article, glossary: glossary };
})();
