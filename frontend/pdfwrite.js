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

  return { fromJpegs: fromJpegs, jpeg: jpeg, place: place };
});
