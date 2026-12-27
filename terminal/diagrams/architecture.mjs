// Architecture — four tiers (clients, edge, services, data) and one checkout request
// travelling through them. Hop arrows stay behind as a trail, each tier's title carries
// its running latency, and the hop notes explain what each component is doing.

const A_COL = {
  bandLine: "#3a3832", bandTitle: "#8a8574", caption: "#625e54",
  boxLine: "#514e46", boxText: "#a8a294",
  visitedLine: "#8a7638", visitedText: "#ded7c6",
  activeLine: "#f6c21c", activeText: "#ffd955",
  arrowDim: "#3a3833", arrowDone: "#8a7638", arrowNow: "#f6c21c", token: "#fff1b8",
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
  description: "A layered stack — clients, edge, services, data — with one checkout request walking through it. Each hop lights its component, leaves its arrow behind, and adds its latency to the tier it ran in.",
  minCols: 94, minRows: 27,
  duration: A_TOTAL, posterT: A_TOTAL - 1.0,

  draw(c, t) {
    c.clear();
    const L = archLayout(c.cols, c.rows);
    const st = archState(t);
    const done = st.done;
    const itemOf = (step) => L.bands[step.band].items.find((it) => it.name === step.item);

    // outer tiers + running latency in the title
    for (let bi = 0; bi < L.bands.length; bi++) {
      const band = L.bands[bi];
      let sub = 0, any = false;
      for (let k = 0; k <= st.i; k++) if (A_STEPS[k].band === bi) { sub += A_STEPS[k].ms; any = true; }
      c.box(L.bx, band.y, L.bw, L.BH, {
        col: A_COL.bandLine, title: any ? `${band.key} · ${sub} ms` : band.key, titleCol: A_COL.bandTitle,
      });
    }
    if (L.top >= 1) c.text(L.bx + 2, 0, "POST /v1/orders — one request through the stack", A_COL.caption);

    // components
    for (let bi = 0; bi < L.bands.length; bi++) {
      for (const it of L.bands[bi].items) {
        const idx = A_STEPS.findIndex((s) => s.band === bi && s.item === it.name);
        let line = A_COL.boxLine, text = A_COL.boxText;
        if (idx >= 0) {
          if (idx === st.i) { line = A_COL.activeLine; text = A_COL.activeText; }
          else if (idx < st.i || done) { line = A_COL.visitedLine; text = A_COL.visitedText; }
        }
        c.box(it.x, it.y, it.w, it.h, { col: line });
        c.text(it.x + Math.floor((it.w - it.name.length) / 2), it.y + 1, it.name, text);
      }
    }

    // the hop in progress (if it crosses tiers or stays inside one)
    const hopIdx = !done && st.i >= 1 ? st.i : -1;
    const hopA = hopIdx >= 0 ? A_STEPS[st.i - 1] : null, hopB = hopIdx >= 0 ? A_STEPS[st.i] : null;
    const cross = hopIdx >= 0 && hopA.band !== hopB.band
      ? { boundary: Math.min(hopA.band, hopB.band), dir: hopB.band > hopA.band ? 1 : -1 }
      : null;

    // arrows left behind between components of the same tier
    for (let j = 1; j < A_STEPS.length; j++) {
      const a = A_STEPS[j - 1], b = A_STEPS[j];
      if (a.band !== b.band) continue;
      const col = j === hopIdx ? A_COL.arrowNow : (j < st.i || done) ? A_COL.arrowDone : null;
      if (!col) continue;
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

    // static risers between tiers; the active crossing turns amber and points the way
    for (let bi = 0; bi < 3; bi++) {
      const yb = L.bands[bi].y + L.BH;
      const on = cross && cross.boundary === bi;
      const col = on ? A_COL.arrowNow : A_COL.arrowDim;
      if (on && cross.dir < 0) { c.put(L.cx, yb, "▲", col); c.put(L.cx, yb + 1, "│", col); }
      else { c.put(L.cx, yb, "│", col); c.put(L.cx, yb + 1, "▼", col); }
    }

    // token
    if (hopIdx >= 0 && st.p < 0.5) {
      if (cross) {
        const yb = L.bands[cross.boundary].y + L.BH;
        const k = Math.floor(st.p / 0.25) & 1;
        c.put(L.cx, cross.dir > 0 ? yb + k : yb + 1 - k, "●", A_COL.token);
      } else {
        const ia = itemOf(hopA), ib = itemOf(hopB), y = ia.y + 1;
        const k = st.p / 0.5;
        if (ib.x > ia.x) c.put(Math.round(ia.x + ia.w + (ib.x - 1 - ia.x - ia.w) * k * 0.65), y, "●", A_COL.token);
        else c.put(Math.round(ia.x - 1 - (ia.x - 1 - (ib.x + ib.w)) * k * 0.65), y, "●", A_COL.token);
      }
    }
  },

  status(t) {
    const st = archState(t);
    if (st.done) return "journey done · 128 ms total · slowest payments 46 ms";
    const s = A_STEPS[st.i];
    let cum = 0;
    for (let k = 0; k <= st.i; k++) cum += A_STEPS[k].ms;
    return `hop ${st.i + 1}/${A_STEPS.length} · ${A_BANDS[s.band].key}/${s.item} · ${s.note} · ${s.ms} ms · total ${cum} ms`;
  },
};