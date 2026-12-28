// Service cards — one service as a full node card, next to the four dependencies it calls.
// A node in this canvas does not have to be a label in a box: orders-api carries a header
// with its health, two gauges, a handler chain drawn as boxes inside the box, a pod table
// and an owner line. The four cards on the right are the same thing at card size — title
// border, status, three rows of facts. The step in flight lights its box, the arrow out of
// it, the connector on the right edge and the dependency card it reaches; everything else
// stays on screen in plan or done colour.

const C_COL = {
  caption: "#625e54", runLabel: "#8a8574", legend: "#5e5a50",
  megaLine: "#5a564d", megaTitle: "#d6d0c0", megaText: "#b3ada0",
  quiet: "#8a8574", ok: "#7ce38b", okDim: "#86b594",
  divider: "#3f3d36", barOff: "#3b3832",
  planLine: "#6a5d2e", planText: "#c0b9a8", planQuiet: "#948a6c",
  doneLine: "#8a7638", doneText: "#ded7c6",
  onLine: "#f6c21c", onText: "#ffd955",
  token: "#fff1b8",
};

const C_TONES = {
  plan: { line: C_COL.planLine, text: C_COL.planText, quiet: C_COL.planQuiet },
  done: { line: C_COL.doneLine, text: C_COL.doneText, quiet: C_COL.planQuiet },
  on:   { line: C_COL.onLine,   text: C_COL.onText,   quiet: C_COL.onText },
};

// The handler chain inside orders-api. One entry per step: the small box, the note for the
// status line, the label on the connector and the dependency card on the right it calls.
const C_STEPS = [
  { box: "verify",  note: "verify jwt",         ms: 4,  call: "GET",  dep: 0 },
  { box: "reserve", note: "reserve sku_104",    ms: 28, call: "SQL",  dep: 1 },
  { box: "charge",  note: "charge 42.00",       ms: 96, call: "POST", dep: 2 },
  { box: "emit",    note: "emit order.created", ms: 14, call: "EMIT", dep: 3 },
];
const C_TOTAL_MS = C_STEPS.reduce((n, s) => n + s.ms, 0);

const C_DEPS = [
  { name: "redis", lines: [
      "cluster 3 · role cache-primary",
      "hit 94.2% · mem 62% · evict 0",
      "GET 0.4 ms · SET 1.1 ms · 9.4k",
  ] },
  { name: "postgres", lines: [
      "primary · rw · pool 12/40",
      "p50 6 ms · p99 28 ms · wal 220m",
      "48 gb · 3 replicas · lag 0.3 s",
  ] },
  { name: "payments", lines: [
      "POST /charge · stripe-adapter",
      "p50 31 ms · p99 96 ms · err .04%",
      "rps 180 · timeout 2 s · retry 2",
  ] },
  { name: "kafka", lines: [
      "topic orders.created · 12 parts",
      "produce 14 ms · lag 0 · 2.4k/s",
      "3 brokers · rf 3 · min.isr 2",
  ] },
];

const C_PODS = [
  ["orders-api-7f9c2xk", "3d", "zone-a"],
  ["orders-api-7f9c4mzp", "3d", "zone-b"],
  ["orders-api-7f9c9qtn", "2d", "zone-a"],
];

const C_EVENTS = [
  ["14:02", "deploy v2.14.0 · 6/6 pods ready"],
  ["14:05", "charge p99 96 ms · within slo"],
  ["14:11", "kafka lag 0 · 12 partitions · 2.4k/s"],
];

const C_STEP = 1.8, C_HOLD = 2.4;
const C_TOTAL = C_STEPS.length * C_STEP + C_HOLD;

function cardsState(t) {
  let x = ((t % C_TOTAL) + C_TOTAL) % C_TOTAL;
  const i = Math.floor(x / C_STEP);
  if (i >= C_STEPS.length) return { i: C_STEPS.length - 1, p: 1, done: true };
  return { i, p: (x - i * C_STEP) / C_STEP, done: false };
}

/** plan → done/on: the step index is what a piece of the drawing belongs to. */
function cardTone(idx, st) {
  if (st.done || idx < st.i) return C_TONES.done;
  if (idx === st.i) return C_TONES.on;
  return C_TONES.plan;
}

const C_W = 49, C_RW = 36, C_GAP = 9;
// vertical offsets inside the 49-wide mega card
const M_ID = 1, M_DIV1 = 2, M_BARS = 3, M_METRICS = 4, M_DIV2 = 5, M_CHAIN = 6,
  M_BOX = 7, M_DIV3 = 11, M_PODS = 12, M_POD0 = 13, M_DIV4 = 16, M_OWNER = 17,
  M_RUNBOOK = 18, M_H = 20;
// right-hand cards: four cards of height 5, two rows apart
const D_Y = [1, 8, 15, 21], D_H = 5;
// the mega card's own content area: 45 cells between one cell of padding each side
const M_PAD = 2, M_IN = 45;

function cardsLayout(cols, rows) {
  const totalW = C_W + C_GAP + C_RW;
  const left = Math.max(1, Math.floor((cols - totalW) / 2));
  const top = Math.max(0, Math.floor((rows - 28) / 2));
  const mx = left, my = top + 1;
  const ex = left, ey = top + 22;
  const rx = left + C_W + C_GAP;
  return { left, top, mx, my, ex, ey, rx, totalW };
}

/** A 12-cell bar: `pct` percent filled, blocks then light shade. */
function drawBar(c, x, y, w, pct, on) {
  const fill = Math.round((w * pct) / 100);
  for (let k = 0; k < w; k++) c.put(x + k, y, k < fill ? "█" : "░", k < fill ? (on ? C_COL.onLine : "#8a7638") : C_COL.barOff);
  return x + w;
}

function drawMega(c, L, st) {
  const { mx, my } = L;
  const x = mx + M_PAD, w = C_W;
  const put = (dy, s) => c.text(x, my + dy, s, C_COL.megaText);
  const div = (dy) => c.hline(x, my + dy, M_IN, C_COL.divider);

  c.box(mx, my, w, M_H, {
    col: C_COL.megaLine, title: "orders-api", titleCol: C_COL.megaTitle,
    titleRight: "● healthy", titleRightCol: C_COL.ok,
  });
  put(M_ID, "v2.14.0 · ns/orders · 6/6 pods · 3d 04h");
  div(M_DIV1);

  // gauges: label, percentage, 12-cell bar — two of them per row
  let bx = c.text(x, my + M_BARS, "cpu  62% ", C_COL.quiet);
  bx = drawBar(c, bx, my + M_BARS, 12, 62, false) + 3;
  bx = c.text(bx, my + M_BARS, "mem  71% ", C_COL.quiet);
  drawBar(c, bx, my + M_BARS, 12, 71, false);
  put(M_METRICS, "rps 2.4k · p50 18 ms · p99 142 ms · err .02%");
  div(M_DIV2);

  c.text(x, my + M_CHAIN, "handler chain", C_COL.megaTitle);
  c.text(x + 14, my + M_CHAIN, "· POST /v1/orders · 142 ms", C_COL.quiet);

  // the handler chain: four boxes drawn inside the card, one per step
  const bx0 = mx + M_PAD;
  for (let i = 0; i < C_STEPS.length; i++) {
    const bx = bx0 + i * 12, by = my + M_BOX, tone = cardTone(i, st), s = C_STEPS[i];
    c.box(bx, by, 9, 4, { col: tone.line });
    c.text(bx + Math.floor((9 - s.box.length) / 2), by + 1, s.box, tone.text);
    const ms = `${s.ms} ms`;
    c.text(bx + Math.floor((9 - ms.length) / 2), by + 2, ms, tone.text);
    if (i < C_STEPS.length - 1) {
      const ax = bx + 9, ay = by + 1, ar = cardTone(i, st);
      c.put(ax, ay, "─", ar.line); c.put(ax + 1, ay, "─", ar.line); c.put(ax + 2, ay, "▶", ar.line);
    }
  }
  div(M_DIV3);

  c.text(x, my + M_PODS, "pods", C_COL.megaTitle);
  c.text(x + 6, my + M_PODS, "6/6 ready · 3 zones · restarts 1", C_COL.quiet);
  for (let i = 0; i < C_PODS.length; i++) {
    const [name, age, zone] = C_PODS[i], y = my + M_POD0 + i;
    c.put(x, y, "●", C_COL.ok);
    c.text(x + 2, y, name.padEnd(18), C_COL.megaText);
    c.text(x + 23, y, "Running", C_COL.okDim);
    c.text(x + 33, y, age, C_COL.quiet);
    c.text(x + 38, y, zone, C_COL.quiet);
  }
  div(M_DIV4);

  c.text(x, my + M_OWNER, "owner  team-orders · oncall  @lin · 24×7", C_COL.megaText);
  c.text(x, my + M_RUNBOOK, "runbook  /docs/runbooks/orders · slo 99.95%", C_COL.megaText);
}

function drawEvents(c, L) {
  const { ex, ey } = L;
  c.box(ex, ey, C_W, 5, {
    col: C_COL.megaLine, title: "recent events", titleCol: C_COL.megaTitle,
    titleRight: "14:11", titleRightCol: C_COL.quiet,
  });
  for (let i = 0; i < C_EVENTS.length; i++) {
    const [ts, what] = C_EVENTS[i], y = ey + 1 + i;
    c.text(ex + 2, y, ts, C_COL.quiet);
    c.text(ex + 9, y, what, C_COL.megaText);
  }
}

function drawDeps(c, L, st) {
  for (let i = 0; i < C_DEPS.length; i++) {
    const d = C_DEPS[i], tone = cardTone(i, st), y = L.top + 1 + D_Y[i];
    c.box(L.rx, y, C_RW, D_H, {
      col: tone.line, title: d.name, titleCol: tone.text,
      titleRight: "● healthy", titleRightCol: C_COL.ok,
    });
    for (let k = 0; k < d.lines.length; k++) c.text(L.rx + 2, y + 1 + k, d.lines[k], tone.text);
  }
}

/** The connector out of orders-api's right edge: its border, a label, dashes, an arrowhead. */
function drawLink(c, L, i, st) {
  const s = C_STEPS[i], tone = cardTone(i, st), d = C_DEPS[s.dep];
  const y = L.top + 1 + D_Y[s.dep] + 2;
  const x0 = L.mx + C_W - 1, x1 = L.rx;
  c.put(x0, y, "├", tone.line);
  c.text(x0 + 2, y, s.call, tone.quiet);
  const d0 = x0 + 3 + s.call.length;
  for (let x = d0; x < x1 - 1; x++) c.put(x, y, "─", tone.line);
  c.put(x1 - 1, y, "▶", tone.line);
}

function drawLegend(c, L) {
  const y = L.top + 27;
  let x = L.left;
  x = c.text(x, y, "──▶", C_COL.onLine) + 1;
  x = c.text(x, y, "in flight", C_COL.legend) + 4;
  x = c.text(x, y, "──▶", C_COL.doneLine) + 1;
  x = c.text(x, y, "done", C_COL.legend) + 4;
  x = c.text(x, y, "──▶", C_COL.planLine) + 1;
  x = c.text(x, y, "next", C_COL.legend) + 4;
  x = c.text(x, y, "●", C_COL.ok) + 1;
  c.text(x, y, "healthy", C_COL.legend);
}

export default {
  slug: "cards",
  name: "Service cards",
  description: "orders-api as a full node card — header, gauges, a four-step handler chain drawn inside the card, a pod table, an owner line — with its four dependencies as smaller cards. The step in flight lights its box, its arrow, its connector and the card it calls; the whole drawing is there from the first frame.",
  minCols: 96, minRows: 28,
  duration: C_TOTAL, posterT: 2 * C_STEP + 0.75,

  draw(c, t) {
    c.clear();
    const L = cardsLayout(c.cols, c.rows);
    const st = cardsState(t);

    // caption
    const cap = "orders-api — one service, four dependencies";
    c.text(L.left, L.top, cap, C_COL.caption);
    const runLab = st.done ? `done · ${C_TOTAL_MS} ms · 4 steps` : `step ${st.i + 1}/${C_STEPS.length} · ${C_STEPS[st.i].note}`;
    const lx = L.left + L.totalW - runLab.length;
    if (lx >= L.left + cap.length + 3) c.text(lx, L.top, runLab, C_COL.runLabel);

    drawMega(c, L, st);
    drawEvents(c, L);
    drawDeps(c, L, st);
    for (let i = 0; i < C_STEPS.length; i++) drawLink(c, L, i, st);
    drawLegend(c, L);

    // the token, sliding out of the box it is leaving into the next one
    if (!st.done && st.p < 0.62 && st.i < C_STEPS.length - 1) {
      const ax = L.mx + M_PAD + st.i * 12 + 9;
      const k = Math.min(2, Math.floor((st.p / 0.62) * 3));
      c.put(ax + k, L.my + M_BOX + 1, "●", C_COL.token);
    }
  },

  status(t) {
    const st = cardsState(t);
    if (st.done) return `request done · ${C_TOTAL_MS} ms · ${C_STEPS.length} steps · ${C_DEPS.length} dependencies`;
    const s = C_STEPS[st.i], d = C_DEPS[s.dep];
    return `step ${st.i + 1}/${C_STEPS.length} · ${s.note} · ${d.name} · ${s.ms} ms`;
  },
};