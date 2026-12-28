// A character grid for diagrams: boxes, lines, labels, arrowheads, colours.
// Not luminance — every cell is placed by hand, so a diagram reads like the drawing
// it is. Frames come out in the same shape as stage.st ({ cols, rows, ch, lit,
// cr, cg, cb }), so plainFrame() / diffFrame() write them as 24-bit ANSI unchanged.
//
// The whole thing lives inside createCanvas so the file adds exactly one name to
// the module scope — the demo build inlines it next to terminal/stage.mjs.

export function createCanvas(cols, rows) {
  const n = cols * rows;
  const st = {
    cols, rows, aspect: 0.5,
    ch: new Array(n).fill(" "),
    lit: new Uint8Array(n),
    cr: new Uint8Array(n), cg: new Uint8Array(n), cb: new Uint8Array(n),
  };
  const cache = new Map();
  const rgb = (col) => {
    if (typeof col !== "string") return col;
    let c = cache.get(col);
    if (!c) {
      const h = col.replace("#", "");
      c = [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
      cache.set(col, c);
    }
    return c;
  };
  const api = {
    cols, rows, st,
    clear() { st.ch.fill(" "); st.lit.fill(0); return api; },
    put(x, y, ch, col) {
      x |= 0; y |= 0;
      if (x < 0 || y < 0 || x >= cols || y >= rows) return api;
      const i = y * cols + x, c = rgb(col);
      st.ch[i] = ch; st.lit[i] = 1; st.cr[i] = c[0]; st.cg[i] = c[1]; st.cb[i] = c[2];
      return api;
    },
    text(x, y, s, col) {
      for (let k = 0; k < s.length; k++) api.put(x + k, y, s[k], col);
      return x + s.length;
    },
    hline(x, y, len, col, ch = "─") { for (let k = 0; k < len; k++) api.put(x + k, y, ch, col); return api; },
    vline(x, y, len, col, ch = "│") { for (let k = 0; k < len; k++) api.put(x, y + k, ch, col); return api; },
    fill(x, y, w, h, ch, col) { for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) api.put(x + k, y + j, ch, col); return api; },
    // box: border + optional title set into the top edge ( "─ title ─" ),
    // and an optional right-aligned title on the same edge ( "● healthy" ) — the two
    // only draw when a dash of border stays visible between them.
    box(x, y, w, h, o = {}) {
      const S = {
        round:  ["╭", "╮", "╰", "╯", "─", "│"],
        single: ["┌", "┐", "└", "┘", "─", "│"],
        double: ["╔", "╗", "╚", "╝", "═", "║"],
        heavy:  ["┏", "┓", "┗", "┛", "━", "┃"],
      }[o.style || "round"] || ["╭", "╮", "╰", "╯", "─", "│"];
      const col = o.col || "#888888", tc = o.titleCol || col, rc = o.titleRightCol || tc;
      if (w < 2 || h < 2) return api;
      api.put(x, y, S[0], col); api.put(x + w - 1, y, S[1], col);
      api.put(x, y + h - 1, S[2], col); api.put(x + w - 1, y + h - 1, S[3], col);
      api.hline(x + 1, y, w - 2, col, S[4]);
      api.hline(x + 1, y + h - 1, w - 2, col, S[4]);
      api.vline(x, y + 1, h - 2, col, S[5]);
      api.vline(x + w - 1, y + 1, h - 2, col, S[5]);
      if (o.title && o.title.length + 6 <= w) api.text(x + 2, y, ` ${o.title} `, tc);
      if (o.titleRight) {
        const s = ` ${o.titleRight} `, tx = x + w - 1 - s.length;
        const leftEnd = o.title ? x + 2 + o.title.length + 2 : x + 1;
        if (tx >= leftEnd + 1) api.text(tx, y, s, rc);
      }
      return api;
    },
  };
  return api;
}