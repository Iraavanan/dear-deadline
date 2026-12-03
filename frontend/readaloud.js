/* "Read aloud": reads the main part of the page with the voice built into the browser.
   Nothing is sent anywhere; the browser speaks the text itself. Pages in Spanish are read in Spanish. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ReadAloud = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* The text split into pieces of at most `max` characters, at sentence ends where possible:
     some browsers stop speaking one long piece after a few seconds. */
  function pieces(text, max) {
    max = max || 220;
    var out = [];
    (String(text || "").replace(/\s+/g, " ").trim().match(/[^.!?:;]+[.!?:;]*\s*/g) || []).forEach(function (sentence) {
      sentence = sentence.trim();
      while (sentence.length > max) {
        var cut = sentence.lastIndexOf(" ", max);
        if (cut < max / 2) cut = max;
        out.push(sentence.slice(0, cut).trim());
        sentence = sentence.slice(cut).trim();
      }
      if (sentence) out.push(sentence);
    });
    return out;
  }

  /* What to read: the visible main content, without buttons, form controls or hidden parts. */
  function readable(el) {
    if (!el) return "";
    var copy = el.cloneNode(true);
    Array.prototype.forEach.call(copy.querySelectorAll("button, input, select, textarea, script, style, [hidden], [aria-hidden=true], .readaloud"), function (n) { n.remove(); });
    return copy.textContent || "";
  }

  function setup(doc, win) {
    var speech = win.speechSynthesis;
    if (!speech || typeof win.SpeechSynthesisUtterance !== "function") return null;
    var mast = doc.querySelector(".mast");
    if (!mast || mast.querySelector(".readaloud")) return null;
    var lang = (doc.documentElement.getAttribute("lang") || "en").slice(0, 2) === "es" ? "es" : "en";
    var words = lang === "es" ? { read: "Leer en voz alta", stop: "Dejar de leer" } : { read: "Read aloud", stop: "Stop reading" };
    var btn = doc.createElement("button");
    btn.type = "button";
    btn.className = "readaloud";
    btn.setAttribute("aria-pressed", "false");
    btn.textContent = words.read;
    var reading = false;
    function stop() {
      reading = false;
      speech.cancel();
      btn.textContent = words.read;
      btn.setAttribute("aria-pressed", "false");
    }
    btn.addEventListener("click", function () {
      if (reading) { stop(); return; }
      var list = pieces(readable(doc.getElementById("main")));
      if (!list.length) return;
      speech.cancel();
      reading = true;
      btn.textContent = words.stop;
      btn.setAttribute("aria-pressed", "true");
      list.forEach(function (text, i) {
        var u = new win.SpeechSynthesisUtterance(text);
        u.lang = lang === "es" ? "es-US" : "en-US";
        u.rate = 0.95;
        if (i === list.length - 1) u.onend = function () { if (reading) stop(); };
        speech.speak(u);
      });
    });
    win.addEventListener("hashchange", function () { if (reading) stop(); });   // a new screen: stop reading the old one
    win.addEventListener("pagehide", function () { speech.cancel(); });
    mast.appendChild(btn);
    return btn;
  }

  if (typeof window !== "undefined" && typeof module === "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setup(document, window); });
    else setup(document, window);
  }
  return { pieces: pieces, readable: readable, setup: setup };
});
