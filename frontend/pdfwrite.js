/* Builds a PDF from pictures, entirely on the person's device.

   PdfWrite.fromJpegs([{ bytes, width, height }]) returns a Blob: one Letter-size page per picture, the picture
   fitted inside a small margin and turned to landscape when it is wider than tall. Pictures stay JPEG
   (the PDF "DCTDecode" filter), so nothing is re-encoded here.

   PdfWrite.jpeg(source, maxSide, quality) draws an <img>, <canvas> or ImageBitmap onto a white canvas no longer
   than maxSide on its longest edge and returns { bytes, width, height }. Redrawing leaves out the hidden details a
   camera stores in a photo, such as where it was taken. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PdfWrite = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var LETTER = [612, 792], MARGIN = 18;

  function ascii(s) {
    var out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
    return out;
  }

  /* Where a picture of w x h pixels sits on the page: the page size and the drawn box, in points. */
  function place(w, h) {
    var page = w > h ? [LETTER[1], LETTER[0]] : LETTER.slice();
    var room = [page[0] - 2 * MARGIN, page[1] - 2 * MARGIN];
    var k = Math.min(room[0] / w, room[1] / h);
    var dw = w * k, dh = h * k;
    return { page: page, w: dw, h: dh, x: (page[0] - dw) / 2, y: (page[1] - dh) / 2 };
  }

  function fromJpegs(pictures) {
    if (!pictures || !pictures.length) throw new Error("no pictures");
    var parts = [], length = 0, offsets = [];
    function push(x) { var b = typeof x === "string" ? ascii(x) : x; parts.push(b); length += b.length; }
    function n2(x) { return (Math.round(x * 100) / 100).toString(); }
    push("%PDF-1.4\n");
    push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
    var count = pictures.length, kids = [];
    for (var i = 0; i < count; i++) kids.push((3 + 3 * i) + " 0 R");
    offsets[1] = length; push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
    offsets[2] = length; push("2 0 obj\n<< /Type /Pages /Kids [" + kids.join(" ") + "] /Count " + count + " >>\nendobj\n");
    pictures.forEach(function (p, i) {
      var pageNo = 3 + 3 * i, contentNo = pageNo + 1, imageNo = pageNo + 2, at = place(p.width, p.height);
      var content = "q " + n2(at.w) + " 0 0 " + n2(at.h) + " " + n2(at.x) + " " + n2(at.y) + " cm /Im0 Do Q";
      offsets[pageNo] = length;
      push(pageNo + " 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + at.page[0] + " " + at.page[1] + "] /Resources << /XObject << /Im0 " + imageNo + " 0 R >> >> /Contents " + contentNo + " 0 R >>\nendobj\n");
      offsets[contentNo] = length;
      push(contentNo + " 0 obj\n<< /Length " + content.length + " >>\nstream\n" + content + "\nendstream\nendobj\n");
      offsets[imageNo] = length;
      push(imageNo + " 0 obj\n<< /Type /XObject /Subtype /Image /Width " + p.width + " /Height " + p.height +
        " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + p.bytes.length + " >>\nstream\n");
      push(p.bytes);
      push("\nendstream\nendobj\n");
    });
    var size = 3 + 3 * count, xref = length;
    var table = "xref\n0 " + size + "\n0000000000 65535 f \n";
    for (var k = 1; k < size; k++) table += String(offsets[k]).padStart(10, "0") + " 00000 n \n";
    push(table + "trailer\n<< /Size " + size + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n");
    return new Blob(parts, { type: "application/pdf" });
  }

  /* A PDF with text pages and picture pages, in order. A text page is { text: [{ x, y, size, bold, str }] } in
     points from the top left of a Letter page; a picture page is { bytes, width, height } as for fromJpegs.
     Text uses the standard Helvetica fonts with WinAnsi encoding: characters outside it print as "?". */
  function winAnsi(str) {
    var map = { "\u2018": 0x91, "\u2019": 0x92, "\u201c": 0x93, "\u201d": 0x94, "\u2022": 0x95, "\u2013": 0x96, "\u2014": 0x97, "\u2026": 0x85, "\u20ac": 0x80 };
    var out = "";
    for (var i = 0; i < str.length; i++) {
      var ch = str[i], c = str.charCodeAt(i);
      if (map[ch]) c = map[ch]; else if (c > 255 || (c < 32 && c !== 9)) c = 63;
      var o = String.fromCharCode(c);
      out += (o === "(" || o === ")" || o === "\\") ? "\\" + o : o;
    }
    return out;
  }
  function build(pages) {
    if (!pages || !pages.length) throw new Error("no pages");
    var parts = [], length = 0, offsets = [];
    function push(x) { var b = typeof x === "string" ? ascii(x) : x; parts.push(b); length += b.length; }
    function n2(x) { return (Math.round(x * 100) / 100).toString(); }
    function obj(n, body) { offsets[n] = length; push(n + " 0 obj\n" + body + "\nendobj\n"); }
    push("%PDF-1.4\n"); push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
    var next = 5, kids = [], plan = pages.map(function (p) { var n = { page: next, content: next + 1, image: p.bytes ? next + 2 : null }; next += p.bytes ? 3 : 2; kids.push(n.page + " 0 R"); return n; });
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    obj(2, "<< /Type /Pages /Kids [" + kids.join(" ") + "] /Count " + pages.length + " >>");
    obj(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    obj(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    pages.forEach(function (p, i) {
      var n = plan[i], content, box, res;
      if (p.bytes) {
        var at = place(p.width, p.height); box = at.page;
        content = "q " + n2(at.w) + " 0 0 " + n2(at.h) + " " + n2(at.x) + " " + n2(at.y) + " cm /Im0 Do Q";
        res = "<< /XObject << /Im0 " + n.image + " 0 R >> >>";
      } else {
        box = LETTER;
        content = (p.text || []).map(function (t) {
          return "BT /" + (t.bold ? "F2" : "F1") + " " + n2(t.size || 11) + " Tf " + n2(t.x) + " " + n2(LETTER[1] - t.y) + " Td (" + winAnsi(String(t.str)) + ") Tj ET";
        }).join("\n");
        res = "<< /Font << /F1 3 0 R /F2 4 0 R >> >>";
      }
      obj(n.page, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + box[0] + " " + box[1] + "] /Resources " + res + " /Contents " + n.content + " 0 R >>");
      var bytes = ascii(content);
      offsets[n.content] = length; push(n.content + " 0 obj\n<< /Length " + bytes.length + " >>\nstream\n"); push(bytes); push("\nendstream\nendobj\n");
      if (p.bytes) {
        offsets[n.image] = length;
        push(n.image + " 0 obj\n<< /Type /XObject /Subtype /Image /Width " + p.width + " /Height " + p.height + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + p.bytes.length + " >>\nstream\n");
        push(p.bytes); push("\nendstream\nendobj\n");
      }
    });
    var xref = length, table = "xref\n0 " + next + "\n0000000000 65535 f \n";
    for (var k = 1; k < next; k++) table += String(offsets[k]).padStart(10, "0") + " 00000 n \n";
    push(table + "trailer\n<< /Size " + next + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n");
    return new Blob(parts, { type: "application/pdf" });
  }

  /* Lays out paragraphs on Letter pages: wraps lines to fit, with a heading style, using `measure(str, size, bold)`
     for widths in points. Returns text pages for build(). */
  function typeset(blocks, measure) {
    var pages = [], cur = [], y = 72, left = 72, width = 612 - 144, bottom = 792 - 72;
    function newPage() { if (cur.length) pages.push({ text: cur }); cur = []; y = 72; }
    blocks.forEach(function (b) {
      var size = b.size || 11, bold = !!b.bold, lead = size * 1.35;
      if (b.pageBreak) { newPage(); return; }
      if (b.gap) y += b.gap;
      var words = String(b.str || "").split(/\s+/).filter(Boolean), line = "";
      var indent = b.indent || 0, prefix = b.bullet ? "\u2022 " : "";
      function flush(text, first) {
        if (y + lead > bottom) newPage();
        y += lead;
        cur.push({ x: left + indent + (first || !b.bullet ? 0 : measure(prefix, size, bold)), y: y, size: size, bold: bold, str: (first ? prefix : "") + text });
      }
      var first = true;
      if (!words.length) { y += lead; return; }
      words.forEach(function (w) {
        var trial = line ? line + " " + w : w;
        if (measure((first ? prefix : "") + trial, size, bold) > width - indent && line) { flush(line, first); first = false; line = w; }
        else line = trial;
      });
      if (line) flush(line, first);
    });
    newPage();
    return pages;
  }

  function jpeg(source, maxSide, quality) {
    var w = source.naturalWidth || source.width, h = source.naturalHeight || source.height;
    var k = Math.min(1, maxSide / Math.max(w, h));
    var cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
    var c = document.createElement("canvas");
    c.width = cw; c.height = ch;
    var g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, cw, ch);
    g.drawImage(source, 0, 0, cw, ch);
    return new Promise(function (ok, bad) {
      c.toBlob(function (b) {
        if (!b) { bad(new Error("could not make a picture")); return; }
        b.arrayBuffer().then(function (buf) { ok({ bytes: new Uint8Array(buf), width: cw, height: ch, blob: b }); }, bad);
      }, "image/jpeg", quality);
    });
  }

  return { fromJpegs: fromJpegs, build: build, typeset: typeset, jpeg: jpeg, place: place };
});
