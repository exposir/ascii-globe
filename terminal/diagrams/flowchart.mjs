// Flowchart — one API request walking a decision flow. Four runs, four outcomes.
// Every box, arrow and label is drawn on every frame; the run in progress is the only
// thing that moves. Its route lights up ahead of the token, the token hops along it,
// and the outcome it reaches turns green or red. One frame is the whole chart.

const FLOW_COL = {
  caption: "#625e54", runLabel: "#8a8574",
  boxLine: "#514e46", boxText: "#a8a294",
  planLine: "#6a5d2e", planText: "#c0b9a8",
  visitedLine: "#8a7638", visitedText: "#ded7c6",
  activeLine: "#f6c21c", activeText: "#ffd955",
  okLine: "#5c8a67", okText: "#a6d0ad",
  errLine: "#93564e", errText: "#deb1a9",
  ok: "#7ce38b", err: "#ff7a6b",
  edgeDim: "#55524a", edgeLabel: "#918b7a",
  edgePlan: "#6a5d2e", edgePlanLabel: "#a8954f",
  edgeDone: "#8a7638", edgeDoneLabel: "#b39c4f",
  edgeNow: "#f6c21c", edgeNowLabel: "#ffd955",
  token: "#fff1b8",
};

const FLOW_NODES = [
  { id: "start",  r: 0, c: 0, label: "POST /v1/orders" },
  { id: "key",    r: 1, c: 0, label: "api key valid?",  down: "yes",  side: "no" },
  { id: "quota",  r: 2, c: 0, label: "quota left?",     down: "yes",  side: "no" },
  { id: "cache",  r: 3, c: 0, label: "cache hit?",      down: "miss", side: "hit" },
  { id: "stock",  r: 4, c: 0, label: "reserve stock",   down: "ok",   side: "fail" },
  { id: "charge", r: 5, c: 0, label: "charge + write" },
  { id: "done",   r: 6, c: 0, label: "201 Created", kind: "ok" },
  { id: "e401",   r: 1, c: 1, label: "401 unauthorized", kind: "err" },
  { id: "e429",   r: 2, c: 1, label: "429 rate limited", kind: "err" },
  { id: "cached", r: 3, c: 1, label: "200 · cached 12 ms", kind: "ok" },
  { id: "e409",   r: 4, c: 1, label: "409 out of stock", kind: "err" },
];

const FLOW_RUNS = [
  { title: "new order",    path: ["start", "key", "quota", "cache", "stock", "charge", "done"], result: "ok",  note: "201 Created · 142 ms" },
  { title: "rate limited", path: ["start", "key", "quota", "e429"], result: "err", note: "429 Rate limited · 0 ms" },
  { title: "cache hit",    path: ["start", "key", "quota", "cache", "cached"], result: "ok", note: "200 OK · served from cache" },
  { title: "out of stock", path: ["start", "key", "quota", "cache", "stock", "e409"], result: "err", note: "409 Out of stock" },
];

const F_PRE = 0.55, F_HOP = 0.62, F_END = 2.1;
const flowRunLen = (run) => F_PRE + (run.path.length - 1) * F_HOP + F_END;
const F_TOTAL = FLOW_RUNS.reduce((s, r) => s + flowRunLen(r), 0);

function flowState(t) {
  let x = ((t % F_TOTAL) + F_TOTAL) % F_TOTAL;
  for (let ri = 0; ri < FLOW_RUNS.length; ri++) {
    const run = FLOW_RUNS[ri], len = flowRunLen(run);
    if (x >= len) { x -= len; continue; }
    const last = run.path.length - 1;
    if (x < F_PRE) return { ri, run, phase: "pre", active: run.path[0], visited: [], hop: -1, p: 0 };
    x -= F_PRE;
    const k = Math.floor(x / F_HOP);
    if (k < last) return {
      ri, run, phase: "hop", hop: k, p: (x - k * F_HOP) / F_HOP,
      from: run.path[k], to: run.path[k + 1], active: run.path[k + 1], visited: run.path.slice(0, k + 1),
    };
    return { ri, run, phase: "end", hop: last, p: 1, active: run.path[last], visited: run.path.slice(0, last) };
  }
  return { ri: 0, run: FLOW_RUNS[0], phase: "fade", active: null, visited: [], hop: -1, p: 0 };
}

/** null = not on this run's route (drawn plain); plan → done/now as the token moves. */
function flowEdgeState(a, b, st) {
  const { run, phase, hop } = st;
  let idx = -1;
  for (let k = 0; k < run.path.length - 1; k++) if (run.path[k] === a && run.path[k + 1] === b) idx = k;
  if (idx < 0) return null;
  if (phase === "end") return "done";
  if (phase === "pre") return "plan";
  return idx < hop ? "done" : idx === hop ? "now" : "plan";
}

function flowEdgeCol(es) {
  if (es === "now") return [FLOW_COL.edgeNow, FLOW_COL.edgeNowLabel];
  if (es === "done") return [FLOW_COL.edgeDone, FLOW_COL.edgeDoneLabel];
  if (es === "plan") return [FLOW_COL.edgePlan, FLOW_COL.edgePlanLabel];
  return [FLOW_COL.edgeDim, FLOW_COL.edgeLabel];
}

function flowNodeCol(nd, st) {
  if (st.run.path.includes(nd.id)) {
    if (nd.id === st.active) {
      if (st.phase === "end") return st.run.result === "ok" ? [FLOW_COL.ok, FLOW_COL.ok] : [FLOW_COL.err, FLOW_COL.err];
      return [FLOW_COL.activeLine, FLOW_COL.activeText];
    }
    if (st.visited.includes(nd.id)) return [FLOW_COL.visitedLine, FLOW_COL.visitedText];
    return [FLOW_COL.planLine, FLOW_COL.planText];
  }
  if (nd.kind === "ok") return [FLOW_COL.okLine, FLOW_COL.okText];
  if (nd.kind === "err") return [FLOW_COL.errLine, FLOW_COL.errText];
  return [FLOW_COL.boxLine, FLOW_COL.boxText];
}

const flowNode = (id) => FLOW_NODES.find((n) => n.id === id);

export default {
  slug: "flowchart",
  name: "Request flowchart",
  description: "One API request walking a decision flow — auth, quota, cache, stock. The whole chart is drawn on every frame; the run in progress lights its own route and the token takes the branch it really takes. Four runs, four outcomes.",
  minCols: 62, minRows: 28,
  duration: F_TOTAL, posterT: 4.9,

  draw(c, t) {
    c.clear();
    const W = 24, W2 = 24, GAP = 10, ROW = 4, H = 3, ROWS = 7;
    const totalW = W + GAP + W2, totalH = ROW * ROWS - 1;
    const left = Math.max(0, Math.floor((c.cols - totalW) / 2));
    const cap = c.rows - totalH >= 1;
    const top = cap ? 1 + Math.floor((c.rows - 1 - totalH) / 2) : Math.max(0, Math.floor((c.rows - totalH) / 2));
    const st = flowState(t);
    const cx = left + Math.floor(W / 2);
    if (cap) {
      const title = "POST /v1/orders — one request, four outcomes";
      c.text(left, 0, title, FLOW_COL.caption);
      const runLab = `run ${st.ri + 1}/${FLOW_RUNS.length} · ${st.run.title}`;
      if (c.cols - 1 - runLab.length >= left + title.length + 3) c.text(c.cols - 1 - runLab.length, 0, runLab, FLOW_COL.runLabel);
    }

    // every box, every frame
    for (const nd of FLOW_NODES) {
      const x = left + nd.c * (W + GAP), y = top + nd.r * ROW, w = nd.c ? W2 : W;
      const [line, text] = flowNodeCol(nd, st);
      c.box(x, y, w, H, { col: line, style: "round" });
      c.text(x + Math.floor((w - nd.label.length) / 2), y + 1, nd.label, text);
    }

    // vertical edges: main column, row r → r + 1
    const main = FLOW_NODES.filter((n) => n.c === 0);
    for (let r = 0; r < ROWS - 1; r++) {
      const a = main[r], b = main[r + 1];
      const [line, lab] = flowEdgeCol(flowEdgeState(a.id, b.id, st));
      const yb = top + r * ROW + 2, yg = yb + 1;
      c.put(cx, yb, "┬", line);
      c.put(cx, yg, "▼", line);
      if (a.down) c.text(cx + 2, yg, a.down, lab);
    }

    // branch edges: decision → right-hand outcome
    for (const nd of FLOW_NODES) {
      if (!nd.side) continue;
      const side = FLOW_NODES.find((n) => n.c === 1 && n.r === nd.r);
      const [line, lab] = flowEdgeCol(flowEdgeState(nd.id, side.id, st));
      const y = top + nd.r * ROW + 1;
      const x0 = left + W - 1, x1 = left + W + GAP;
      c.put(x0, y, "├", line);
      for (let x = x0 + 1; x < x1 - 1; x++) c.put(x, y, "─", line);
      c.put(x1 - 1, y, "▶", line);
      c.text(x0 + 2, y, ` ${nd.side} `, lab);
    }

    // the token, sliding out of the node it just left
    if (st.phase === "hop" && st.p < 0.62) {
      const a = flowNode(st.from), b = flowNode(st.to);
      if (a.c === 0 && b.c === 0) c.put(cx, top + a.r * ROW + 3, "●", FLOW_COL.token);
      else {
        const y = top + a.r * ROW + 1;
        const xa = left + W, xb = left + W + GAP - 1;
        c.put(Math.round(xa + (xb - xa) * (st.p / 0.62) * 0.6), y, "●", FLOW_COL.token);
      }
    }
  },

  status(t) {
    const st = flowState(t);
    const cap = `run ${st.ri + 1}/${FLOW_RUNS.length} · ${st.run.title}`;
    if (st.phase === "fade") return cap;
    if (st.phase === "pre") return `${cap} · ${flowNode(st.run.path[0]).label}`;
    if (st.phase === "end") return `${cap} · ${st.run.note}`;
    const a = flowNode(st.from), b = flowNode(st.to);
    const via = b.c === 1 ? a.side : a.down;
    return via ? `${cap} · ${a.label} —${via}→ ${b.label}` : `${cap} · ${a.label} → ${b.label}`;
  },
};