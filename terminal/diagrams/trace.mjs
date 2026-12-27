// Trace — a distributed trace as a waterfall. Spans grow as the playhead sweeps
// through 128 ms; the critical path sits in amber, everything else by service.

const TR_COL = {
  dim: "#5b574e", text: "#b9b3a4", bright: "#fff1b8", faint: "#4a473f",
  id: "#f6c21c", crit: "#f6c21c", play: "#f6c21c",
  legend: "#6b6659",
};

const TR_SVC = {
  gateway: "#d9d3c2", auth: "#8fa8e8", orders: "#f2efe7", redis: "#ff8577",
  inventory: "#8fd1b0", postgres: "#7fb6e8", payments: "#f6c21c", kafka: "#c29bff",
};

// service, span, start ms, duration ms, depth, on the critical path?
const TR_SPANS = [
  { svc: "gateway",   name: "POST /v1/orders",    start: 0,   dur: 128, d: 0, crit: true },
  { svc: "auth",      name: "verify jwt",         start: 2,   dur: 6,   d: 1 },
  { svc: "orders",    name: "handler",            start: 8,   dur: 112, d: 1, crit: true },
  { svc: "redis",     name: "GET cart",           start: 10,  dur: 5,   d: 2 },
  { svc: "inventory", name: "reserve",            start: 16,  dur: 18,  d: 2 },
  { svc: "postgres",  name: "SELECT stock",       start: 17,  dur: 12,  d: 3 },
  { svc: "payments",  name: "charge",             start: 36,  dur: 46,  d: 2, crit: true },
  { svc: "kafka",     name: "emit order.created", start: 84,  dur: 3,   d: 2 },
  { svc: "postgres",  name: "INSERT orders",      start: 88,  dur: 24,  d: 2 },
  { svc: "orders",    name: "format response",    start: 116, dur: 4,   d: 2 },
];

const TR_MS = 128, TR_SWEEP = 5.5, TR_HOLD = 2.2, TR_TOTAL = TR_SWEEP + TR_HOLD;
const TR_TITLE = "trace 4b91c2e7 · POST /v1/orders · 128 ms · 10 spans";
const TR_CRIT = "critical: gateway → orders → payments";

function traceLayout(cols, rows) {
  const nameW = Math.max(...TR_SPANS.map((s) => s.d * 2 + s.svc.length + 2 + s.name.length));
  const barX = 2 + nameW + 2;
  const barW = Math.max(10, cols - barX - 9);
  const top = Math.max(0, Math.floor((rows - 18) / 2));
  return { nameW, barX, barW, top };
}

export default {
  slug: "trace",
  name: "Request trace",
  description: "A slow request as a distributed trace waterfall: ten spans, indented by call depth, bars scaled to 128 ms. The playhead sweeps the trace and every span grows as it starts; the critical path is in amber.",
  minCols: 82, minRows: 20,
  duration: TR_TOTAL, posterT: TR_TOTAL - 1.0,

  draw(c, t) {
    c.clear();
    const L = traceLayout(c.cols, c.rows);
    const x = ((t % TR_TOTAL) + TR_TOTAL) % TR_TOTAL;
    const T = Math.min(TR_MS, (x / TR_SWEEP) * TR_MS);
    const done = x >= TR_SWEEP;
    const msX = c.cols - 8;
    const y0 = L.top + 2;

    // header
    let hx = 1;
    hx = c.text(hx, L.top, "trace ", TR_COL.dim);
    hx = c.text(hx, L.top, "4b91c2e7", TR_COL.id);
    hx = c.text(hx, L.top, " · POST /v1/orders · 128 ms · 10 spans", TR_COL.text);
    if (hx + 2 + TR_CRIT.length <= c.cols) c.text(c.cols - TR_CRIT.length - 1, L.top, TR_CRIT, TR_COL.dim);

    // spans
    for (let i = 0; i < TR_SPANS.length; i++) {
      const s = TR_SPANS[i], y = y0 + i;
      const started = T > s.start, running = started && T < s.start + s.dur;
      const svcCol = TR_SVC[s.svc] || TR_COL.text;
      const nameCol = !started ? TR_COL.faint : running ? TR_COL.bright : TR_COL.text;
      const nx = 2 + s.d * 2;
      c.text(nx, y, s.svc, started ? svcCol : TR_COL.faint);
      c.text(nx + s.svc.length + 2, y, s.name, nameCol);

      const bx = L.barX + Math.round((s.start / TR_MS) * L.barW);
      const be = L.barX + Math.round(((s.start + s.dur) / TR_MS) * L.barW);
      const w = Math.max(1, be - bx);
      const visEnd = Math.min(s.start + s.dur, T);
      if (visEnd > s.start) {
        const vw = Math.max(1, Math.round(((visEnd - s.start) / TR_MS) * L.barW));
        const col = s.crit ? TR_COL.crit : svcCol;
        c.fill(bx, y, Math.min(w, vw), 1, "█", col);
      }
      const durCol = !started ? TR_COL.faint : running ? TR_COL.bright : s.crit ? TR_COL.crit : TR_COL.text;
      c.text(msX, y, `${String(s.dur).padStart(3)} ms`, durCol);
    }

    // axis
    const ay = y0 + TR_SPANS.length;
    c.hline(L.barX, ay, L.barW + 1, TR_COL.faint, "─");
    for (const v of [0, 32, 64, 96, 128]) {
      const tx = L.barX + Math.round((v / TR_MS) * L.barW);
      c.put(tx, ay, "┬", TR_COL.dim);
      const lab = v === 128 ? "128 ms" : String(v);
      c.text(Math.min(c.cols - lab.length, Math.max(0, tx - (v === 0 ? 0 : Math.floor(lab.length / 2)))), ay + 1, lab, TR_COL.dim);
    }

    // playhead
    const px = L.barX + Math.min(L.barW, Math.round((T / TR_MS) * L.barW));
    if (!done) c.vline(px, y0, TR_SPANS.length, TR_COL.play, "┊");

    // legend
    const ly = ay + 3;
    if (ly < c.rows) {
      let lx = 1;
      lx = c.text(lx, ly, "┊", TR_COL.play) + 1;
      lx = c.text(lx, ly, "playhead", TR_COL.legend) + 3;
      lx = c.text(lx, ly, "█", TR_COL.crit) + 1;
      lx = c.text(lx, ly, "critical path", TR_COL.legend) + 3;
      lx = c.text(lx, ly, "█", TR_SVC.auth) + 1;
      lx = c.text(lx, ly, "span · colour = service · width = duration", TR_COL.legend);
    }
  },

  status(t) {
    const x = ((t % TR_TOTAL) + TR_TOTAL) % TR_TOTAL;
    const T = Math.min(TR_MS, (x / TR_SWEEP) * TR_MS);
    if (x >= TR_SWEEP) return "trace done · 128 ms · 10 spans · critical path gateway → orders → payments (46 ms)";
    let active = TR_SPANS[0];
    for (const s of TR_SPANS) if (s.start <= T && T <= s.start + s.dur && s.d >= active.d) active = s;
    return `t ${T.toFixed(0).padStart(3)} ms · ${active.svc} ${active.name} · ${active.dur} ms${active.crit ? " · critical" : ""}`;
  },
};