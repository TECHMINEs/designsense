/* A small vector PDF writer: A4 pages, Helvetica / Helvetica-Bold, filled and stroked
   shapes, dashed lines and aligned text. Coordinates are millimetres from the top left.
   Enough to draw a floor plan and its schedule as crisp, selectable vector output. */

const MM = 72 / 25.4;

/* Standard Helvetica advance widths (per 1000 em) for ASCII 32-126. */
const W_REG = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const W_BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];

/* Characters outside ASCII that WinAnsiEncoding can show. */
const WIN = { "–": 0x96, "—": 0x97, "×": 0xd7, "’": 0x92, "‘": 0x91, "“": 0x93, "”": 0x94, "•": 0x95, "·": 0xb7, "°": 0xb0, "é": 0xe9 };

function hex(c) {
  const h = c.replace("#", "");
  return [0, 2, 4].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(" ");
}

function encode(str) {
  let out = "";
  for (const ch of String(str)) {
    const code = ch.charCodeAt(0);
    if (ch === "(" || ch === ")" || ch === "\\") out += "\\" + ch;
    else if (code >= 32 && code < 127) out += ch;
    else if (WIN[ch]) out += "\\" + WIN[ch].toString(8).padStart(3, "0");
    else out += "?";
  }
  return out;
}

export function textWidth(str, size, bold = false) {
  const table = bold ? W_BOLD : W_REG;
  let w = 0;
  for (const ch of String(str)) {
    const c = ch.charCodeAt(0);
    w += c >= 32 && c < 127 ? table[c - 32] : ch === "×" ? 584 : 556;
  }
  return (w / 1000) * size / MM;   // millimetres
}

export class PDF {
  constructor() {
    this.W = 210; this.H = 297;
    this.pages = [];
  }

  page() { this.ops = []; this.pages.push(this.ops); return this; }

  _y(y) { return ((this.H - y) * MM).toFixed(2); }
  _x(x) { return (x * MM).toFixed(2); }
  _style({ fill, stroke, lw = 0.25, dash } = {}) {
    if (fill) this.ops.push(`${hex(fill)} rg`);
    if (stroke) this.ops.push(`${hex(stroke)} RG ${(lw * MM).toFixed(2)} w`);
    this.ops.push(dash ? `[${dash.map((d) => (d * MM).toFixed(2)).join(" ")}] 0 d` : "[] 0 d");
    return fill && stroke ? "B" : fill ? "f" : "S";
  }

  rect(x, y, w, h, style = {}) {
    const paint = this._style(style);
    this.ops.push(`${this._x(x)} ${this._y(y + h)} ${(w * MM).toFixed(2)} ${(h * MM).toFixed(2)} re ${paint}`);
    return this;
  }

  line(x1, y1, x2, y2, style = {}) {
    this._style({ stroke: "#1c1a1b", ...style });
    this.ops.push(`${this._x(x1)} ${this._y(y1)} m ${this._x(x2)} ${this._y(y2)} l S`);
    return this;
  }

  poly(points, style = {}) {
    const paint = this._style(style);
    const [first, ...rest] = points;
    this.ops.push(`${this._x(first[0])} ${this._y(first[1])} m ${rest.map(([x, y]) => `${this._x(x)} ${this._y(y)} l`).join(" ")} h ${paint}`);
    return this;
  }

  text(str, x, y, { size = 9, bold = false, color = "#1c1a1b", align = "left", spacing = 0 } = {}) {
    const w = textWidth(str, size, bold) + (spacing * String(str).length) / MM;
    const dx = align === "right" ? -w : align === "center" ? -w / 2 : 0;
    this.ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${spacing ? `${spacing} Tc ` : ""}${hex(color)} rg ${this._x(x + dx)} ${this._y(y)} Td (${encode(str)}) Tj ET`);
    return this;
  }

  /* Wraps text to a width in mm; returns the y below the last line. */
  para(str, x, y, width, opts = {}) {
    const size = opts.size || 9, lh = opts.leading || size * 0.46;
    let line = "";
    for (const word of String(str).split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (textWidth(next, size, opts.bold) > width && line) { this.text(line, x, y, opts); y += lh; line = word; }
      else line = next;
    }
    if (line) { this.text(line, x, y, opts); y += lh; }
    return y;
  }

  blob() {
    const enc = new TextEncoder();
    const chunks = [], offsets = [];
    let size = 0;
    const push = (s) => { const b = enc.encode(s); chunks.push(b); size += b.length; };
    const obj = (n, body) => { offsets[n] = size; push(`${n} 0 obj\n${body}\nendobj\n`); };

    push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
    const nPages = this.pages.length;
    const pageIds = this.pages.map((_, i) => 5 + i * 2);
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    obj(2, `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${nPages} >>`);
    obj(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    obj(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    this.pages.forEach((ops, i) => {
      const content = ops.join("\n");
      const len = enc.encode(content).length;
      obj(pageIds[i], `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${(this.W * MM).toFixed(2)} ${(this.H * MM).toFixed(2)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageIds[i] + 1} 0 R >>`);
      obj(pageIds[i] + 1, `<< /Length ${len} >>\nstream\n${content}\nendstream`);
    });
    const count = 5 + nPages * 2;
    const xref = size;
    push(`xref\n0 ${count}\n0000000000 65535 f \n`);
    for (let n = 1; n < count; n++) push(`${String(offsets[n]).padStart(10, "0")} 00000 n \n`);
    push(`trailer\n<< /Size ${count} /Root 1 0 R /Info << /Producer (D.S. Design Sense LLP) >> >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(chunks, { type: "application/pdf" });
  }

  save(filename) {
    const url = URL.createObjectURL(this.blob());
    const a = Object.assign(document.createElement("a"), { href: url, download: filename });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
}
