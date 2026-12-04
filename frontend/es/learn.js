/* Built by tools/make_es_js.py from frontend/learn.js. Do not edit: change the English file or tools/es_js_text.py. */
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
      status.textContent = box.value.trim() ? n + (n === 1 ? " artículo coincide." : " artículos coinciden.") : "";
    } } });
    U.show(
      h("h1", { class: "long", text: "Entender su situación" }),
      h("p", { class: "lead", text: "Explicaciones cortas de cómo funcionan las reglas de los beneficios: plazos, apelaciones, audiencias, informes, sobrepagos y más. Cada oración enlaza a la regla oficial de la que viene." }),
      U.field("learn-q", "Buscar en los artículos", "Una o dos palabras, como audiencia, exención o Parte B.", box),
      status,
      h("p", {}, h("a", { href: "#glossary", text: "Glosario: lo que significan las palabras de su carta" })),
      list);
  }

  function article(id) {
    U.count("library", "start"); U.setDatebar(null);
    var names = U.names();
    U.show(h("p", { class: "status", role: "status", text: "Cargando…" }));
    U.api("/api/article", { id: id }).then(function (res) {
      if (!res.ok) { U.show(h("h1", { text: "No se encontró el artículo" }), h("p", {}, h("a", { href: "#learn", text: "Todos los artículos" }))); return; }
      var r = res.data;
      U.show(
        h("p", { class: "small" }, h("a", { href: "#learn", text: "Todos los artículos" })),
        h("h1", { class: "long", text: r.title }),
        h("p", { class: "lead", text: r.lead }),
        r.sections.map(function (s) {
          return [h("h2", { text: s.heading }), h("ul", { class: "learn-items" }, s.items.map(function (it) {
            return h("li", {}, h("span", { text: it.plain + " " }),
              it.list ? h("ul", {}, it.list.map(function (x) { return h("li", { text: x }); })) : null,
              h("span", { class: "small learn-src" }, U.link(it.source, "Fuente"), it.law && it.law.length ? [" · ", U.lawLinks(it.law, "")] : null));
          }))];
        }),
        r.related.filter(function (k) { return names[k]; }).length ? [h("h2", { text: "Ayudas para actuar sobre esto" }), h("ul", { class: "ways" }, r.related.filter(function (k) { return names[k]; }).map(function (k) {
          return U.way(names[k], "Abrir esta herramienta.", function () { location.hash = k; });
        }))] : null,
        h("h2", { text: "Prepare su caso" }),
        h("p", {}, "Tenga juntas sus cartas, fechas y pruebas, y haga un solo paquete para enviar o llevar a una audiencia. ", h("a", { href: "#my-case", text: "Abrir Mi caso" })),
        h("p", { class: "small", text: r.disclaimer }),
        U.helped ? U.helped("library") : null);
    }, function () { U.failed(); });
  }

  function glossary() {
    U.count("glossary", "start"); U.setDatebar(null);
    U.show(h("p", { class: "status", role: "status", text: "Cargando…" }));
    U.api("/api/glossary", {}).then(function (res) {
      if (!res.ok) { U.failed(); return; }
      var terms = res.data.terms, status = h("p", { class: "finder-status small", role: "status" });
      var list = h("dl", { class: "glossary" }, terms.map(function (t) {
        return h("div", { class: "term", id: "term-" + t.id, "data-keys": (t.term + " " + t.plain).toLowerCase() },
          h("dt", { text: t.term }),
          h("dd", {}, h("span", { text: t.plain + " " }), h("span", { class: "small" }, U.link(t.source, "Fuente"))));
      }));
      var box = h("input", { id: "gl-q", type: "search", autocomplete: "off", on: { input: function () {
        var words = box.value.trim().toLowerCase().split(/\s+/).filter(Boolean), n = 0;
        list.querySelectorAll(".term").forEach(function (d) { var hit = words.every(function (w) { return d.getAttribute("data-keys").indexOf(w) >= 0; }); d.hidden = !hit; if (hit) n += 1; });
        status.textContent = words.length ? n + (n === 1 ? " palabra coincide." : " palabras coinciden.") : "";
      } } });
      U.show(
        h("p", { class: "small" }, h("a", { href: "#learn", text: "Todos los artículos" })),
        h("h1", { class: "long", text: "Glosario" }),
        h("p", { class: "lead", text: "Lo que significan las palabras de las cartas de beneficios, en lenguaje sencillo, cada una con la página oficial de la que viene." }),
        U.field("gl-q", "Buscar una palabra", null, box), status, list,
        h("p", { class: "small", text: res.data.disclaimer }));
      var want = (location.hash.split("/")[1] || "");
      var el = want && document.getElementById("term-" + want);
      if (el) { el.classList.add("hit"); el.scrollIntoView(); }
    }, function () { U.failed(); });
  }

  window.Modules.learn = { index: index, article: article, glossary: glossary };
})();
