// Sequence — a checkout call across six services, message by message. Arrows draw in
// as they are sent; replies come back dashed; the async emit is dashed the other way.

const SEQ_COL = {
  boxLine: "#514e46", boxText: "#b9b3a4",
  boxLineOn: "#f6c21c", boxTextOn: "#ffd955",
  live: "#35332e",
  lineDim: "#57534a", labelDim: "#8a8574",
  lineOn: "#f6c21c", labelOn: "#ffd955",
  reply: "#8f8a7c", labelReply: "#b9b3a4",
  async: "#8f8a7c", labelAsync: "#b9b3a4",
  legend: "#5e5a50",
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
  const x0 = Math.max(7, Math.floor((cols - span) / 2));
  const top = rows >= 24 ? 1 : 0;
  const lx = SEQ_P.map((_, i) => x0 + i * step);
  const yMsg = (i) => top + 4 + i * 2;
  const yEnd = yMsg(SEQ_M.length - 1) + 2;
  return { step, x0, top, lx, yMsg, yEnd, span };
}

export default {
  slug: "sequence",
  name: "Order sequence",
  description: "A checkout call across six services, message by message: the request arrows draw in, replies come back dashed, and the async event leaves the end of the row. Lifelines and crossings stay aligned as it runs.",
  minCols: 88, minRows: 24,
  duration: SEQ_TOTAL, posterT: SEQ_TOTAL - 1.0,

  draw(c, t) {
    c.clear();
    const L = seqLayout(c.cols, c.rows);
    const st = seqState(t);
    const cur = SEQ_M[st.i];
    const bw = 13, bh = 3;

    // lifelines
    for (const x of L.lx) c.vline(x, L.top + bh, L.yEnd - (L.top + bh), SEQ_COL.live);

    // messages: completed ones stay, the current one is being drawn
    const lastDrawn = st.done ? SEQ_M.length - 1 : st.i;
    for (let i = 0; i <= lastDrawn; i++) {
      const m = SEQ_M[i];
      const active = !st.done && i === st.i;
      const frac = active ? Math.min(1, st.p / 0.5) : 1;
      const sx = L.lx[m.from], tx = L.lx[m.to], y = L.yMsg(i);
      const dir = tx > sx ? 1 : -1, span = Math.abs(tx - sx);
      const col = active ? SEQ_COL.lineOn
        : m.reply ? SEQ_COL.reply : m.async ? SEQ_COL.async : SEQ_COL.lineDim;
      const filled = Math.floor(span * frac);
      if (filled >= 1) {
        c.put(sx, y, dir > 0 ? "├" : "┤", col);
        for (let k = 1; k <= filled; k++) {
          const x = sx + dir * k;
          if (k === span || k === filled) { c.put(x, y, dir > 0 ? "▶" : "◀", col); break; }
          c.put(x, y, L.lx.includes(x) ? "┼" : m.reply || m.async ? "╌" : "─", col);
        }
      }
      // label, set into the line once the arrow has landed
      if (frac >= 1) {
        const lx0 = Math.min(sx, tx);
        const labCol = active ? SEQ_COL.labelOn
          : m.reply ? SEQ_COL.labelReply : m.async ? SEQ_COL.labelAsync : SEQ_COL.labelDim;
        c.text(lx0 + 2, y, ` ${m.label} `, labCol);
      }
    }

    // participant boxes on top of the lifelines
    const hot = st.done ? [] : [cur.from, cur.to];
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