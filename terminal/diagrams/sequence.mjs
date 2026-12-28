// Sequence — a checkout call across six services, message by message. All nine
// messages are on the diagram from the first frame: calls solid, replies and the async
// event dashed. The message in flight is the only thing that lights up — its line, its
// label, the two participants, and a pointer in the left margin.

const SEQ_COL = {
  boxLine: "#514e46", boxText: "#b9b3a4",
  boxLineOn: "#f6c21c", boxTextOn: "#ffd955",
  live: "#3b3832",
  lineDim: "#6b665a", labelDim: "#9d9787",
  lineOn: "#f6c21c", labelOn: "#ffd955",
  reply: "#8f8a7c", labelReply: "#c2bcac",
  async: "#8f8a7c", labelAsync: "#c2bcac",
  legend: "#5e5a50", pointer: "#f6c21c",
};

const SEQ_P = ["client", "gateway", "orders", "inventory", "payments", "kafka"];

const SEQ_M = [
  { from: 0, to: 1, label: "POST /orders" },
  { from: 1, to: 2, label: "forward" },
  { from: 2, to: 3, label: "reserve sku" },
  { from: 3, to: 2, label: "ok · 6 ms",    reply: true },
  { from: 2, to: 4, label: "charge 42.00" },
  { from: 4, to: 2, label: "ok · 42 ms",   reply: true },
  { from: 2, to: 5, label: "emit created", async: true },
  { from: 2, to: 1, label: "201 · 9 ms",   reply: true },
  { from: 1, to: 0, label: "201 Created",  reply: true },
];

const SEQ_SLOT = 0.95, SEQ_HOLD = 2.4;
const SEQ_TOTAL = SEQ_M.length * SEQ_SLOT + SEQ_HOLD;

function seqState(t) {
  let x = ((t % SEQ_TOTAL) + SEQ_TOTAL) % SEQ_TOTAL;
  const i = Math.floor(x / SEQ_SLOT);
  if (i >= SEQ_M.length) return { i: SEQ_M.length - 1, p: 1, done: true };
  return { i, p: (x - i * SEQ_SLOT) / SEQ_SLOT, done: false };
}

function seqLayout(cols, rows) {
  const n = SEQ_P.length;
  const step = Math.max(13, Math.min(16, Math.floor((cols - 12) / (n - 1))));
  const span = step * (n - 1);
  // centre the whole block — participant boxes included — so the last box fits at minCols
  const x0 = Math.max(6, Math.floor((cols - span - 12) / 2) + 6);
  const top = rows >= 24 ? 1 : 0;
  const lx = SEQ_P.map((_, i) => x0 + i * step);
  const yMsg = (i) => top + 4 + i * 2;
  const yEnd = yMsg(SEQ_M.length - 1) + 2;
  return { step, x0, top, lx, yMsg, yEnd, span };
}

export default {
  slug: "sequence",
  name: "Order sequence",
  description: "An order across six services, all nine messages on screen at once: calls solid, replies dashed, the async event leaving at the end. The message in flight is lit in amber, with its two participants.",
  minCols: 88, minRows: 24,
  duration: SEQ_TOTAL, posterT: SEQ_TOTAL - 1.0,

  draw(c, t) {
    c.clear();
    const L = seqLayout(c.cols, c.rows);
    const st = seqState(t);
    const active = st.done ? SEQ_M.length - 1 : st.i;
    const cur = SEQ_M[active];
    const bw = 13, bh = 3;

    // lifelines
    for (const x of L.lx) c.vline(x, L.top + bh, L.yEnd - (L.top + bh), SEQ_COL.live);

    // every message, every frame
    const msgCol = (m, on) => on ? SEQ_COL.lineOn : m.reply ? SEQ_COL.reply : m.async ? SEQ_COL.async : SEQ_COL.lineDim;
    for (let i = 0; i < SEQ_M.length; i++) {
      const m = SEQ_M[i], on = i === active;
      const sx = L.lx[m.from], tx = L.lx[m.to], y = L.yMsg(i);
      const dir = tx > sx ? 1 : -1, span = Math.abs(tx - sx), col = msgCol(m, on);
      c.put(sx, y, dir > 0 ? "├" : "┤", col);
      for (let k = 1; k <= span; k++) {
        const x = sx + dir * k;
        if (k === span) { c.put(x, y, dir > 0 ? "▶" : "◀", col); break; }
        c.put(x, y, L.lx.includes(x) ? "┼" : m.reply || m.async ? "╌" : "─", col);
      }
    }
    // labels on top of the lines, then the junctions back on top of the labels — a label
    // that reaches the far lifeline ends in a space, so it never eats a glyph
    for (let i = 0; i < SEQ_M.length; i++) {
      const m = SEQ_M[i], on = i === active;
      const sx = L.lx[m.from], tx = L.lx[m.to], y = L.yMsg(i);
      const labCol = on ? SEQ_COL.labelOn : m.reply ? SEQ_COL.labelReply : m.async ? SEQ_COL.labelAsync : SEQ_COL.labelDim;
      const s0 = Math.min(sx, tx), e0 = Math.max(sx, tx), w = m.label.length + 2;
      // a tight span: nudge the label one cell left rather than sit on the arrowhead or a crossing
      const end = s0 + 2 + w - 1;
      const lx = end === e0 || (end < e0 && L.lx.includes(end)) ? s0 + 1 : s0 + 2;
      c.text(lx, y, ` ${m.label} `, labCol);
    }
    for (let i = 0; i < SEQ_M.length; i++) {
      const m = SEQ_M[i], on = i === active;
      const sx = L.lx[m.from], tx = L.lx[m.to], y = L.yMsg(i);
      const dir = tx > sx ? 1 : -1, col = msgCol(m, on);
      c.put(sx, y, dir > 0 ? "├" : "┤", col);
      for (let x = Math.min(sx, tx) + 1; x < Math.max(sx, tx); x++) if (L.lx.includes(x)) c.put(x, y, "┼", col);
      c.put(tx, y, dir > 0 ? "▶" : "◀", col);
    }
    if (!st.done) c.put(0, L.yMsg(active), "▶", SEQ_COL.pointer);

    // participant boxes on top of the lifelines
    const hot = [cur.from, cur.to];
    for (let i = 0; i < SEQ_P.length; i++) {
      const x = L.lx[i] - (bw - 1) / 2 | 0, on = hot.includes(i);
      c.box(x, L.top, bw, bh, { col: on ? SEQ_COL.boxLineOn : SEQ_COL.boxLine });
      c.text(x + Math.floor((bw - SEQ_P[i].length) / 2), L.top + 1, SEQ_P[i], on ? SEQ_COL.boxTextOn : SEQ_COL.boxText);
    }

    // legend, when there is room under the last lifeline
    const ly = L.yEnd + 2;
    if (ly < c.rows) {
      let x = 1;
      x = c.text(x, ly, "──▶", SEQ_COL.labelDim) + 1;
      x = c.text(x, ly, "call", SEQ_COL.legend) + 3;
      x = c.text(x, ly, "╌◀", SEQ_COL.reply) + 1;
      x = c.text(x, ly, "reply", SEQ_COL.legend) + 3;
      x = c.text(x, ly, "╌▶", SEQ_COL.async) + 1;
      x = c.text(x, ly, "async", SEQ_COL.legend) + 3;
      c.text(x, ly, "┼", SEQ_COL.legend);
      c.text(x + 2, ly, "crossing", SEQ_COL.legend);
    }
  },

  status(t) {
    const st = seqState(t);
    if (st.done) return `done · ${SEQ_M.length} messages · 113 ms · 201 Created`;
    const m = SEQ_M[st.i];
    const kind = m.reply ? "reply" : m.async ? "async" : "call";
    return `message ${st.i + 1}/${SEQ_M.length} · ${SEQ_P[m.from]} → ${SEQ_P[m.to]} · ${m.label} · ${kind}`;
  },
};