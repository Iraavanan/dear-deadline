/* The visits and use page: reads /api/traffic and /api/stats and lays them out. */
(function () {
  "use strict";
  var out = document.getElementById("stats-out");
  if (!out) return;

  var SOURCE_NAMES = { direct: "Typed in, a bookmark, or a link on this site", internal: "A link on this site", google: "Google", bing: "Bing",
    duckduckgo: "DuckDuckGo", yahoo: "Yahoo", facebook: "Facebook", instagram: "Instagram", x: "X (Twitter)", reddit: "Reddit",
    linkedin: "LinkedIn", youtube: "YouTube", tiktok: "TikTok", whatsapp: "WhatsApp", nextdoor: "Nextdoor", email: "An email",
    "other-site": "Another website" };
  var PAGE_NAMES = { home: "Home page and helpers", spanish: "Spanish page", "spanish-tool": "Spanish helpers", about: "About",
    open: "Open data", helpers: "Helping someone else", research: "Research", "help-page": "Help pages (from search)",
    stats: "This page", embed: "Calculator on other sites", other: "Other" };
  var ANSWERS = ["yes", "partly", "no", "waiting"];
  var ANSWER_NAMES = { yes: "Yes", partly: "Partly", no: "No", waiting: "Still waiting" };

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === "text") n.textContent = attrs[k]; else n.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function num(n) { return Number(n || 0).toLocaleString("en-US"); }
  /* Finished out of opened, capped at 100% (a helper can be finished after being opened from another one). */
  function pct(done, opened) { return opened ? Math.min(100, Math.round(100 * (done || 0) / opened)) + "%" : "–"; }

  function table(caption, head, rows) {
    if (!rows.length) return el("p", { class: "small", text: caption + ": none yet." });
    return el("table", { class: "plain" }, [
      el("caption", { text: caption }),
      el("thead", {}, [el("tr", {}, head.map(function (h) { return el("th", { scope: "col", text: h }); }))]),
      el("tbody", {}, rows.map(function (r) {
        return el("tr", {}, r.map(function (c, i) { return el("td", i ? { class: "num", text: c } : { text: c }); }));
      }))
    ]);
  }

  /* One bar per day for the last 60 days. Bars are drawn as SVG; the numbers are also in the table under it. */
  function chart(perDay) {
    var days = [], byDay = {}, i, max = 0, today = new Date();
    perDay.forEach(function (d) { byDay[d.day] = d.visits; });
    for (i = 59; i >= 0; i--) {
      var d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i)).toISOString().slice(0, 10);
      days.push({ day: d, visits: byDay[d] || 0 });
      max = Math.max(max, byDay[d] || 0);
    }
    var ns = "http://www.w3.org/2000/svg", W = 600, H = 160, bw = W / days.length;
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 " + W + " " + (H + 18));
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Visits per day for the last 60 days");
    svg.setAttribute("class", "visit-chart");
    days.forEach(function (d, k) {
      var h = max ? Math.max(d.visits ? 2 : 0, Math.round(d.visits / max * H)) : 0;
      var r = document.createElementNS(ns, "rect");
      r.setAttribute("x", (k * bw + 1).toFixed(1)); r.setAttribute("y", String(H - h));
      r.setAttribute("width", (bw - 2).toFixed(1)); r.setAttribute("height", String(h));
      var t = document.createElementNS(ns, "title"); t.textContent = d.day + ": " + num(d.visits) + " visits";
      r.appendChild(t); svg.appendChild(r);
    });
    [0, days.length - 1].forEach(function (k) {
      var t = document.createElementNS(ns, "text");
      t.setAttribute("x", k ? String(W) : "0"); t.setAttribute("y", String(H + 15));
      t.setAttribute("text-anchor", k ? "end" : "start"); t.textContent = days[k].day;
      svg.appendChild(t);
    });
    return el("figure", { class: "visit-figure" }, [svg, el("figcaption", { class: "small", text: "Visits per day, last 60 days. Busiest day: " + num(max) + "." })]);
  }

  function render(t, s) {
    out.textContent = "";
    if (!t.counting) { out.appendChild(el("p", { text: "Counting is switched off on this copy of the site." })); return; }
    var v = t.visits;
    out.appendChild(el("dl", { class: "visit-totals" }, [
      el("div", {}, [el("dt", { text: "Today" }), el("dd", { text: num(v.today) })]),
      el("div", {}, [el("dt", { text: "Last 7 days" }), el("dd", { text: num(v.last_7_days) })]),
      el("div", {}, [el("dt", { text: "Last 30 days" }), el("dd", { text: num(v.last_30_days) })]),
      el("div", {}, [el("dt", { text: "All time" }), el("dd", { text: num(v.all_time) })])
    ]));
    if (t.since) out.appendChild(el("p", { class: "small", text: "Counted since " + t.since + ". Days follow the server's calendar (UTC)." }));
    out.appendChild(chart(t.per_day || []));
    out.appendChild(el("h2", { text: "Where visits came from" }));
    out.appendChild(table("Visits by source", ["Source", "Visits"], Object.keys(t.sources).map(function (k) { return [SOURCE_NAMES[k] || k, num(t.sources[k])]; })));
    out.appendChild(table("Ad and campaign links (utm_source, utm_campaign)", ["Link tag", "Visits"], Object.keys(t.campaigns).map(function (k) { return [k, num(t.campaigns[k])]; })));
    out.appendChild(table("Other websites that sent visits", ["Website", "Visits"], Object.keys(t.sites).map(function (k) { return [k, num(t.sites[k])]; })));
    out.appendChild(el("h2", { text: "Pages opened" }));
    out.appendChild(table("Visits by kind of page", ["Page", "Visits"], Object.keys(t.pages).map(function (k) { return [PAGE_NAMES[k] || k, num(t.pages[k])]; })));
    if (s && s.by_part) {
      var parts = Object.keys(s.by_part).filter(function (k) { return s.by_part[k].start || s.by_part[k].kit; })
        .sort(function (a, b) { return s.by_part[b].start - s.by_part[a].start; });
      var a = s.all || {};
      out.appendChild(el("h2", { text: "Helpers used and finished" }));
      out.appendChild(el("dl", { class: "visit-totals" }, [
        el("div", {}, [el("dt", { text: "Helpers opened" }), el("dd", { text: num(a.start) })]),
        el("div", {}, [el("dt", { text: "Finished with a kit" }), el("dd", { text: num(a.kit) })]),
        el("div", {}, [el("dt", { text: "Kit printed or downloaded" }), el("dd", { text: num(a.saved) })]),
        el("div", {}, [el("dt", { text: "Finish rate" }), el("dd", { text: pct(a.kit, a.start) })])
      ]));
      out.appendChild(el("p", { class: "small", text: "A helper is finished when it produces its kit: the dates, the checks and the papers to send. Some helpers are opened from another helper, so a finish can be counted where no opening was." }));
      out.appendChild(table("Each helper: opened, finished, and kept", ["Helper", "Opened", "Reached the dates", "Finished (kit)", "Printed or downloaded", "Finish rate"],
        parts.map(function (k) { var p = s.by_part[k]; return [k, num(p.start), num(p.dates), num(p.kit), num(p.saved), pct(p.kit, p.start)]; })));
    }
    var helped = t.helped || {};
    out.appendChild(el("h2", { text: "Did this help?" }));
    out.appendChild(table("Answers people gave after using a helper", ["Helper"].concat(ANSWERS.map(function (a) { return ANSWER_NAMES[a]; })),
      Object.keys(helped).sort(function (a, b) { return a === "all" ? -1 : b === "all" ? 1 : a < b ? -1 : 1; }).map(function (k) {
        return [k === "all" ? "All helpers" : k].concat(ANSWERS.map(function (a) { return num(helped[k][a]); }));
      })));
  }

  Promise.all([
    fetch("/api/traffic").then(function (r) { return r.json(); }),
    fetch("/api/stats").then(function (r) { return r.json(); }).catch(function () { return null; })
  ]).then(function (res) { render(res[0], res[1]); })
    .catch(function () { out.textContent = ""; out.appendChild(el("p", { text: "The counts could not be loaded. Try again in a minute." })); });
})();
