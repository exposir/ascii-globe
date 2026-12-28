// Architecture — four tiers (clients, edge, services, data) and one checkout request
// moving through ten hops. Every tier, component and arrow is drawn on every frame:
// the tier titles carry their total latency, and the hop in flight is the only thing
// that lights up — the token walks it, the arrow under it turns amber.

const A_COL = {
  bandLine: "#3f3d36", bandTitle: "#8a8574", caption: "#625e54",
  boxLine: "#514e46", boxText: "#a8a294",
  planLine: "#6a5d2e", planText: "#c0b9a8",
  visitedLine: "#8a7638", visitedText: "#ded7c6",
  activeLine: "#f6c21c", activeText: "#ffd955",
  arrowDim: "#56524a", arrowPlan: "#6a5d2e", arrowDone: "#8a7638", arrowNow: "#f6c21c", token: "#fff1b8",
};

const A_BANDS = [
  { key: "clients",  items: ["web app", "mobile app", "partner api"] },
  { key: "edge",     items: ["cdn + waf", "load balancer", "api gateway"] },
  { key: "services", items: ["auth", "orders", "inventory", "payments"] },
  { key: "data",     items: ["redis", "postgres", "kafka"] },
];

const A_STEPS = [
  { band: 0, item: "web app",       ms: 1,  note: "submit checkout" },
  { band: 1, item: "cdn + waf",     ms: 4,  note: "tls, waf rules" },
  { band: 1, item: "load balancer", ms: 1,  note: "pick a node" },
  { band: 1, item: "api gateway",   ms: 3,  note: "route /orders" },
  { band: 2, item: "auth",          ms: 6,  note: "verify jwt" },
  { band: 2, item: "orders",        ms: 22, note: "create order" },
  { band: 2, item: "inventory",     ms: 18, note: "reserve sku_104" },
  { band: 3, item: "postgres",      ms: 24, note: "INSERT order + items" },
  { band: 3, item: "kafka",         ms: 3,  note: "emit order.created" },
  { band: 2, item: "payments",      ms: 46, note: "charge 42.00" },
];

const A_BAND_MS = A_BANDS.map((_, bi) => A_STEPS.filter((s) => s.band === bi).reduce((n, s) => n + s.ms, 0));
const A_TOTAL_MS = A_STEPS.reduce((n, s) => n + s.ms, 0);
const A_SLOWEST = A_STEPS.reduce((a, b) => (b.ms > a.ms ? b : a));

// Tier crossings, keyed by the step they enter (j). Boundary 2 is crossed both ways —
// down on the left of the centre column, back up on the right.
const A_CROSS = [
  { j: 1, boundary: 0, dir: 1, off: 0 },
  { j: 4, boundary: 1, dir: 1, off: 0 },
  { j: 7, boundary: 2, dir: 1, off: -1 },
  { j: 9, boundary: 2, dir: -1, off: 1 },
];

const A_DUR = A_STEPS.map((s) => Math.max(0.7, Math.min(1.35, 0.55 + s.ms / 110)));
const A_HOLD = 2.0;
const A_TOTAL = A_DUR.reduce((a, b) => a + b, 0) + A_HOLD;

function archState(t) {
  let x = ((t % A_TOTAL) + A_TOTAL) % A_TOTAL;
  for (let i = 0; i < A_STEPS.length; i++) {
    if (x < A_DUR[i]) return { i, p: x / A_DUR[i], done: false };
    x -= A_DUR[i];
  }
  return { i: A_STEPS.length - 1, p: 1, done: true };
}

/** Arrow of hop j: upcoming → in flight → walked. */
function archArrowCol(j, st) {
  if (st.done || j < st.i) return A_COL.arrowDone;
  if (j === st.i) return A_COL.arrowNow;
  return A_COL.arrowPlan;
}

function archItemCol(idx, st) {
  if (idx < 0) return [A_COL.boxLine, A_COL.boxText];
  if (idx === st.i) return [A_COL.activeLine, A_COL.activeText];
  if (idx < st.i || st.done) return [A_COL.visitedLine, A_COL.visitedText];
  return [A_COL.planLine, A_COL.planText];
}

function archLayout(cols, rows) {
  const bx = 2, bw = cols - 4, BH = 5, GAP = 2, ROW = BH + GAP;
  const totalH = 4 * BH + 3 * GAP;
  const top = Math.max(0, Math.floor((rows - totalH) / 2));
  const bands = A_BANDS.map((b, i) => {
    const y = top + i * ROW;
    const n = b.items.length, w = n === 4 ? 17 : 18, gap = 6;
    const total = n * w + (n - 1) * gap;
    const x0 = bx + Math.floor((bw - total) / 2);
    const items = b.items.map((name, k) => ({
      name, x: x0 + k * (w + gap), y: y + 1, w, h: 3,
    }));
    return { key: b.key, y, items };
  });
  return { bx, bw, BH, ROW, top, bands, cx: bx + Math.floor(bw / 2), totalH };
}

export default {
  slug: "architecture",
  name: "Request architecture",
  description: "A checkout request through four tiers — clients, edge, services, data — 128 ms over ten hops. Every tier, component and arrow is drawn at once; the hop in flight lights up as the token walks it, and each tier's title carries its total latency.",
  minCols: 94, minRows: 27,
  duration: A_TOTAL, posterT: A_TOTAL - 1.0,

  draw(c, t) {
    c.clear();
    const L = archLayout(c.cols, c.rows);
    const st = archState(t);
    const done = st.done;
    const itemOf = (step) => L.bands[step.band].items.find((it) => it.name === step.item);

    // tiers, with the latency each of them accounts for
    for (let bi = 0; bi < L.bands.length; bi++) {
      const band = L.bands[bi];
      c.box(L.bx, band.y, L.bw, L.BH, {
        col: A_COL.bandLine, title: `${band.key} · ${A_BAND_MS[bi]} ms`, titleCol: A_COL.bandTitle,
      });
    }
    if (L.top >= 1) c.text(L.bx + 2, 0, "POST /v1/orders — one request through the stack", A_COL.caption);
    const bottom = L.top + L.totalH;
    if (bottom < c.rows) c.text(L.bx + 2, bottom, `total ${A_TOTAL_MS} ms · slowest step ${A_SLOWEST.item} ${A_SLOWEST.ms} ms`, A_COL.caption);

    // components
    for (let bi = 0; bi < L.bands.length; bi++) {
      for (const it of L.bands[bi].items) {
        const idx = A_STEPS.findIndex((s) => s.band === bi && s.item === it.name);
        const [line, text] = archItemCol(idx, st);
        c.box(it.x, it.y, it.w, it.h, { col: line });
        c.text(it.x + Math.floor((it.w - it.name.length) / 2), it.y + 1, it.name, text);
      }
    }

    // arrows inside a tier — same row, box to box
    for (let j = 1; j < A_STEPS.length; j++) {
      const a = A_STEPS[j - 1], b = A_STEPS[j];
      if (a.band !== b.band) continue;
      const col = archArrowCol(j, st);
      const ia = itemOf(a), ib = itemOf(b), y = ia.y + 1;
      if (ib.x > ia.x) {
        c.put(ia.x + ia.w - 1, y, "├", col);
        for (let x = ia.x + ia.w; x < ib.x - 1; x++) c.put(x, y, "─", col);
        c.put(ib.x - 1, y, "▶", col);
      } else {
        c.put(ia.x, y, "┤", col);
        for (let x = ib.x + ib.w; x < ia.x; x++) c.put(x, y, "─", col);
        c.put(ib.x + ib.w, y, "◀", col);
      }
    }

    // arrows between tiers, always on screen
    let crossing = null;
    for (const cr of A_CROSS) {
      const x = L.cx + cr.off;
      const yb = L.bands[cr.boundary].y + L.BH;
      const col = archArrowCol(cr.j, st);
      if (!done && st.i === cr.j) crossing = { dir: cr.dir, x, yb };
      if (cr.dir > 0) { c.put(x, yb, "│", col); c.put(x, yb + 1, "▼", col); }
      else { c.put(x, yb, "▲", col); c.put(x, yb + 1, "│", col); }
    }

    // token on the hop in flight
    const hopIdx = !done && st.i >= 1 ? st.i : -1;
    if (hopIdx >= 0 && crossing) {
      const k = Math.floor(st.p / 0.25) & 1;
      c.put(crossing.x, crossing.dir > 0 ? crossing.yb + k : crossing.yb + 1 - k, "●", A_COL.token);
    } else if (hopIdx >= 0) {
      const hopA = A_STEPS[st.i - 1], hopB = A_STEPS[st.i];
      const ia = itemOf(hopA), ib = itemOf(hopB), y = ia.y + 1;
      const k = st.p / 0.5;
      if (ib.x > ia.x) c.put(Math.round(ia.x + ia.w + (ib.x - 1 - ia.x - ia.w) * k * 0.65), y, "●", A_COL.token);
      else c.put(Math.round(ia.x - 1 - (ia.x - 1 - (ib.x + ib.w)) * k * 0.65), y, "●", A_COL.token);
    }
  },

  status(t) {
    const st = archState(t);
    if (st.done) return `journey done · ${A_TOTAL_MS} ms total · slowest ${A_SLOWEST.item} ${A_SLOWEST.ms} ms`;
    const s = A_STEPS[st.i];
    let cum = 0;
    for (let k = 0; k <= st.i; k++) cum += A_STEPS[k].ms;
    return `hop ${st.i + 1}/${A_STEPS.length} · ${A_BANDS[s.band].key}/${s.item} · ${s.note} · ${s.ms} ms · total ${cum} ms`;
  },
};