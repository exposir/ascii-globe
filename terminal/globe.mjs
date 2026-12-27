#!/usr/bin/env node
// AsciiUI · Network globe — terminal edition
// A port of https://asciiui.site/animations/globe (AsciiUI, MIT licence) for the terminal:
// the same sphere, graticule, arcs, places and 10-step character ramp, drawn with 24-bit ANSI colour.
// No dependencies. Node 18+.
//
//   ascii-globe                 drag to spin · space pause · q quit
//   ascii-globe frame           print one frame and exit
//   ascii-globe web [dir]       copy the web hero (index.html + favicon.svg) into dir
//   ascii-globe skill           print / install the bundled agent skill
//   ascii-globe --help

import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

let VERSION = "0.1.0";
try { VERSION = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version || VERSION; } catch {}

const D = Math.PI / 180;

const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const mix = (a, b, k) => a + (b - a) * k;
const smoothstep = (e0, e1, v) => { const k = clamp((v - e0) / (e1 - e0)); return k * k * (3 - 2 * k); };
const hash = (a, b = 0, c = 0) => {
  let h = Math.imul((a * 73856093) ^ (b * 19349663) ^ (c * 83492791), 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
};
const rgb = (hex) => { const h = /^#?([0-9a-f]{6})$/i.exec(hex)?.[1] ?? "ffffff"; return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)); };

// ── the piece: same maths as AsciiUI's pieces/globe.tsx ──────────────────────

const PLACES = [
  { lat: 37.77, lon: -122.42, label: "San Francisco" }, { lat: 40.71, lon: -74.01, label: "New York" }, { lat: 51.51, lon: -0.13, label: "London" },
  { lat: 6.52, lon: 3.38, label: "Lagos" }, { lat: 19.08, lon: 72.88, label: "Mumbai" }, { lat: 35.68, lon: 139.69, label: "Tokyo" },
  { lat: -33.87, lon: 151.21, label: "Sydney" }, { lat: -23.55, lon: -46.63, label: "São Paulo" },
];
const ARCS = [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5], [5, 6], [0, 5], [1, 7], [7, 3]];

/** The globe's pose (spin from time plus drags, with inertia) and how it maps to cells. */
function createGlobe() {
  const pose = { spin: 0, tilt: 0, cx: 0, cy: 0, R: 1, aspect: 0.5 };
  let user = 0, vel = 0, lastX = -1, lastT = -1, lean = 0;
  return {
    pose,
    update(c, o) {
      const { cols, rows, aspect, t, pointer } = c, dt = lastT < 0 || t < lastT ? 0 : Math.min(0.05, t - lastT);
      lastT = t;
      const W = cols * aspect, R = Math.min(rows * 0.43, W * 0.36), wide = W > rows * 1.5;
      pose.R = R; pose.aspect = aspect; pose.cy = rows / 2;
      pose.cx = wide ? clamp(o.focus * W, R * 1.15, W - R * 1.15) / aspect : cols / 2;
      if (pointer.down && pointer.inside) {
        if (lastX >= 0 && dt > 0) { const d = ((pointer.x - lastX) * aspect) / R; user += d; vel = d / dt; }
        lastX = pointer.x;
      } else { lastX = -1; user += vel * dt; vel *= Math.exp(-2.2 * dt); }
      lean += ((pointer.inside ? ((pointer.y - rows / 2) / rows) * 14 : 0) - lean) * (1 - Math.exp(-3 * dt));
      pose.spin = (o.spin * t) * D + user; pose.tilt = (o.tilt + lean) * D;
    },
    /** World point (unit sphere, scaled by h) to cell x, y and view depth z (positive faces you). */
    project(lat, lon, h = 1) {
      const cl = Math.cos(lat), x0 = cl * Math.sin(lon) * h, y0 = Math.sin(lat) * h, z0 = cl * Math.cos(lon) * h;
      const cs = Math.cos(pose.spin), ss = Math.sin(pose.spin), x1 = x0 * cs + z0 * ss, z1 = -x0 * ss + z0 * cs;
      const ct = Math.cos(pose.tilt), st = Math.sin(pose.tilt), y2 = y0 * ct - z1 * st, z2 = y0 * st + z1 * ct;
      return { x: pose.cx + (x1 * pose.R) / pose.aspect - 0.5, y: pose.cy - y2 * pose.R - 0.5, z: z2 };
    },
  };
}

/** Brightness of the 15° graticule at a world point, with lines about one cell wide whatever the size. */
function graticule(wx, wy, wz, w) {
  const lat = Math.asin(Math.max(-1, Math.min(1, wy))) / D, lon = Math.atan2(wx, wz) / D;
  const dl = Math.abs(lat - Math.round(lat / 15) * 15), dn = Math.abs(lon - Math.round(lon / 15) * 15) * Math.cos(lat * D);
  const a = Math.max(0, 1 - dl / w), b = Math.abs(lat) > 76 ? 0 : Math.max(0, 1 - dn / w);
  return Math.max(a, b) ** 1.5;
}

/** Fills one lum / r / g / b value per cell. Same routine as the web piece. */
function createField(globe) {
  return (c, o) => {
    const { cols, rows, aspect, t, lum, r, g, b, layer, depth } = c;
    globe.update(c, o);
    const { spin, tilt, cx, cy, R } = globe.pose, cs = Math.cos(spin), ss = Math.sin(spin), ct = Math.cos(tilt), st = Math.sin(tilt);
    const L = rgb(o.lines), A = rgb(o.arcColor), P = rgb(o.placeColor), w = (0.8 * 57.3) / R;
    // Light from the upper left; the world point for a view point is Ry(-spin)·Rx(-tilt)·p.
    const world = (vx, vy, vz, out) => {
      const y1 = vy * ct + vz * st, z1 = -vy * st + vz * ct;
      out[0] = vx * cs - z1 * ss; out[1] = y1; out[2] = vx * ss + z1 * cs;
    };
    const q = [0, 0, 0];
    for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
      const vx = ((x + 0.5 - cx) * aspect) / R, vy = (cy - y - 0.5) / R, rr = vx * vx + vy * vy;
      if (rr >= 1) {
        // Outside: a faint halo at the rim, then a few slow stars.
        const d = Math.sqrt(rr) - 1, halo = d < 0.08 ? 0.22 * (1 - d / 0.08) ** 2 : 0;
        const star = hash(x, y, 3) > 0.994 ? 0.12 + 0.18 * (0.5 + 0.5 * Math.sin(t * (0.6 + hash(x, y)) * 2 + hash(y, x) * 6)) : 0;
        lum[i] = Math.max(halo, star); r[i] = L[0]; g[i] = L[1]; b[i] = L[2]; depth[i] = 1;
        continue;
      }
      const vz = Math.sqrt(1 - rr), lam = Math.max(0, -0.45 * vx + 0.55 * vy + 0.7 * vz);
      world(vx, vy, vz, q);
      const front = graticule(q[0], q[1], q[2], w / Math.max(0.22, vz)) * (0.25 + 0.55 * lam);
      world(vx, vy, -vz, q);
      const back = graticule(q[0], q[1], q[2], w / Math.max(0.22, vz)) * 0.1;
      const rim = 0.16 * smoothstep(0.86, 1, Math.sqrt(rr)), fill = hash(x, y) > 0.82 ? 0.04 + 0.08 * lam : 0;
      lum[i] = Math.max(front, back, rim, fill);
      r[i] = L[0]; g[i] = L[1]; b[i] = L[2]; layer[i] = 0; depth[i] = 0.4 + 0.5 * (1 - vz);
    }
    // Arcs: great circles lifted off the surface, hidden behind the globe, each carrying a pulse.
    const pl = o.places, plot = (px, py, l, lay, col) => {
      const X = Math.round(px), Y = Math.round(py);
      if (X < 0 || Y < 0 || X >= cols || Y >= rows) return;
      const i = Y * cols + X;
      if (layer[i] === 0 || l > lum[i]) { lum[i] = l; r[i] = col[0]; g[i] = col[1]; b[i] = col[2]; layer[i] = lay; depth[i] = 0.2; }
    };
    o.arcs.forEach(([ia, ib], k) => {
      const a = pl[ia], bb = pl[ib];
      if (!a || !bb) return;
      const ax = Math.cos(a.lat * D) * Math.sin(a.lon * D), ay = Math.sin(a.lat * D), az = Math.cos(a.lat * D) * Math.cos(a.lon * D);
      const bx = Math.cos(bb.lat * D) * Math.sin(bb.lon * D), by = Math.sin(bb.lat * D), bz = Math.cos(bb.lat * D) * Math.cos(bb.lon * D);
      const om = Math.acos(Math.max(-1, Math.min(1, ax * bx + ay * by + az * bz))), so = Math.sin(om) || 1;
      const n = Math.max(24, Math.ceil(om * R * 2.2)), head = ((t * 0.32 + hash(k, 11)) % 1.6) - 0.3;
      for (let s = 0; s <= n; s++) {
        const u = s / n, ka = Math.sin((1 - u) * om) / so, kb = Math.sin(u * om) / so, h = 1 + Math.min(0.42, 0.22 * om) * Math.sin(Math.PI * u);
        const px = ka * ax + kb * bx, py = ka * ay + kb * by, pz = ka * az + kb * bz;
        const p = globe.project(Math.asin(Math.max(-1, Math.min(1, py))), Math.atan2(px, pz), h);
        const dx = ((p.x - cx + 0.5) * aspect) / R, dy = (cy - p.y - 0.5) / R;
        if (p.z < 0 && dx * dx + dy * dy < 1) continue;
        const pulse = Math.exp(-(((u - head) / 0.07) ** 2));
        plot(p.x, p.y, 0.28 + 0.72 * pulse, 1, A);
      }
    });
    // Places: a bright point and a ring that keeps opening, on the side facing you.
    pl.forEach((m, k) => {
      const p = globe.project(m.lat * D, m.lon * D);
      if (p.z < 0.05) return;
      plot(p.x, p.y, 1, 2, P);
      const rad = ((t * 0.7 + hash(k, 5)) % 1) * 3.2, fade = (1 - rad / 3.2) * p.z;
      for (let a = 0; a < 20; a++) plot(p.x + (Math.cos((a / 20) * 2 * Math.PI) * rad) / aspect / 2, p.y + Math.sin((a / 20) * 2 * Math.PI) * rad * 0.5, 0.6 * fade, 2, P);
    });
  };
}

// ── the stage: glyph ramp, edge strokes (Sobel) and vignette, as in core.ts ──

const RAMP = " .:-=+*#%@";
const EDGE = ["-", "\\", "|", "/"];

function makeSurface(cols, rows, aspect) {
  const n = cols * rows;
  return {
    cols, rows, aspect, t: 0,
    lum: new Float32Array(n), r: new Uint8ClampedArray(n), g: new Uint8ClampedArray(n), b: new Uint8ClampedArray(n),
    alpha: new Float32Array(n).fill(1), layer: new Uint8Array(n), depth: new Float32Array(n),
    pointer: { x: -1, y: -1, down: false, inside: false },
    hash, clamp, smoothstep,
    // the rasterised cells (what actually gets printed)
    ch: new Array(n).fill(" "), lit: new Uint8Array(n), cr: new Uint8Array(n), cg: new Uint8Array(n), cb: new Uint8Array(n),
  };
}

/** Run the field at time t, then turn lum/r/g/b into glyphs and colours (ramp + Sobel edges + vignette). */
function compose(st, field, piece, t) {
  const { cols, rows, aspect, lum, r, g, b, alpha, layer, depth } = st;
  st.t = t;
  lum.fill(0); alpha.fill(1); r.fill(255); g.fill(255); b.fill(255); layer.fill(0); depth.fill(-1);
  field(st, piece);

  const thr = mix(0.6, 0.1, clamp(piece.outlines));
  const outline = piece.outlines > 0;
  const W = cols * aspect, H = rows;
  const r0 = Math.min(W, H) * 0.3, r1 = Math.hypot(W, H) / 2;

  for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
    const l = clamp(lum[i]);
    let c = "";
    if (outline && x > 0 && y > 0 && x < cols - 1 && y < rows - 1 && l > 0.05) {
      // Sobel on lum; the edge runs across the gradient: (-gy, gx), y pointing down.
      const u = i - cols, d = i + cols;
      const gx = lum[u + 1] + 2 * lum[i + 1] + lum[d + 1] - lum[u - 1] - 2 * lum[i - 1] - lum[d - 1];
      const gy = lum[d - 1] + 2 * lum[d] + lum[d + 1] - lum[u - 1] - 2 * lum[u] - lum[u + 1];
      if (gx * gx + gy * gy > thr * thr * 16) { const deg = ((Math.atan2(gx, -gy) * 180) / Math.PI + 180) % 180; c = EDGE[Math.floor(((deg + 22.5) % 180) / 45)]; }
    }
    if (!c) { const k = (l * 9 + 0.5) | 0; c = k > 0 ? RAMP[k] : " "; }

    const dx = (x + 0.5) * aspect - W / 2, dy = y + 0.5 - H / 2;
    const vg = 1 - piece.vignette * clamp((Math.hypot(dx, dy) - r0) / (r1 - r0));

    if (c === " ") { st.ch[i] = " "; st.lit[i] = 0; continue; }
    st.ch[i] = c; st.lit[i] = 1;
    st.cr[i] = Math.round(r[i] * vg); st.cg[i] = Math.round(g[i] * vg); st.cb[i] = Math.round(b[i] * vg);
  }
}

function newPrev(st) {
  const n = st.cols * st.rows;
  const prev = { ch: new Array(n).fill("\0"), lit: new Uint8Array(n).fill(1), cr: new Uint8Array(n), cg: new Uint8Array(n), cb: new Uint8Array(n) };
  return prev;
}

const changed = (st, prev, i) =>
  st.lit[i] !== prev.lit[i] || st.ch[i] !== prev.ch[i] ||
  (st.lit[i] === 1 && (st.cr[i] !== prev.cr[i] || st.cg[i] !== prev.cg[i] || st.cb[i] !== prev.cb[i]));

/** Emit only the rows/cells that changed since the last frame. */
function diffFrame(st, prev) {
  let buf = "\x1b[?2026h"; // synchronized update (ignored by terminals that don't know it)
  for (let y = 0; y < st.rows; y++) {
    let first = -1, last = -1;
    for (let x = 0; x < st.cols; x++) if (changed(st, prev, y * st.cols + x)) { if (first < 0) first = x; last = x; }
    if (first < 0) continue;
    buf += `\x1b[${y + 1};${first + 1}H`;
    let colour = "";
    for (let x = first; x <= last; x++) {
      const i = y * st.cols + x;
      if (st.lit[i]) {
        const k = `${st.cr[i]};${st.cg[i]};${st.cb[i]}`;
        if (k !== colour) { buf += `\x1b[38;2;${k}m`; colour = k; }
        buf += st.ch[i];
      } else buf += " ";
      prev.ch[i] = st.ch[i]; prev.lit[i] = st.lit[i]; prev.cr[i] = st.cr[i]; prev.cg[i] = st.cg[i]; prev.cb[i] = st.cb[i];
    }
    buf += "\x1b[0m";
  }
  return buf + "\x1b[2026l";
}

/** One plain ANSI frame (for --frame, pipes, screenshots). */
function plainFrame(st) {
  let out = "";
  for (let y = 0; y < st.rows; y++) {
    let colour = "", line = "";
    for (let x = 0; x < st.cols; x++) {
      const i = y * st.cols + x;
      if (st.lit[i]) {
        const k = `${st.cr[i]};${st.cg[i]};${st.cb[i]}`;
        if (k !== colour) { line += `\x1b[38;2;${k}m`; colour = k; }
        line += st.ch[i];
      } else line += " ";
    }
    out += line + "\x1b[0m\n";
  }
  return out;
}

// ── options ──────────────────────────────────────────────────────────────────

const HELP = `ascii-globe ${VERSION} — AsciiUI "Network globe" in the terminal

Usage
  ascii-globe [options]              interactive globe (default)
  ascii-globe frame [options]        print one ANSI frame and exit
  ascii-globe web [dir]              copy the web hero (index.html + favicon.svg) into dir (default .)
  ascii-globe skill                  print the path of the bundled agent skill
  ascii-globe skill install [dir]    copy the skill into dir (default ~/.claude/skills)
  ascii-globe --version
  ascii-globe --help

Options
  --spin <deg/s>        degrees a second (default 12)
  --tilt <deg>          how far the north pole leans towards you (default 20)
  --focus <0..1>        where the globe sits on a wide stage (default 0.5 = centre)
  --lines <#hex>        graticule colour (default #A8A399)
  --arc-color <#hex>    arc colour (default #F6C21C)
  --place-color <#hex>  place colour (default #FFFFFF)
  --outlines <0..1>     edge strokes | / - \\ on strong edges, 0 = off (default 0.45)
  --vignette <0..1>     darkening towards the corners (default 0.3)
  --fps <n>             frame cap (default 30)
  --cols <n>            stage width in cells (default: terminal width)
  --aspect <n>          cell width / cell height (default 0.5)
  --still               poster frame only, like prefers-reduced-motion (space starts it)
  --frame               print one frame as ANSI and exit (same as the frame command)
  --t <sec>             time of the frame (default 2.4)
  --rows <n>            rows for a frame (default: 16:9 of the stage)

Keys
  drag with the mouse   spin, with inertia (hover leans the pole)
  space                 pause / play
  q or Ctrl+C           quit
`;

function parseArgs(argv) {
  const opt = {
    spin: 12, tilt: 20, focus: 0.5,
    lines: "#A8A399", arcColor: "#F6C21C", placeColor: "#FFFFFF",
    outlines: 0.45, vignette: 0.3,
    fps: 30, cols: 0, rows: 0, aspect: 0.5, t: 2.4,
    still: false, frame: false, help: false, version: false,
  };
  const num = (k, v) => { const n = Number(v); if (!Number.isFinite(n)) fail(`--${k} needs a number`); return n; };
  const fail = (msg) => { console.error(`globe: ${msg}`); process.exit(2); };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const eq = a.indexOf("=");
    const key = eq > 0 ? a.slice(0, eq) : a;
    const inline = eq > 0 ? a.slice(eq + 1) : undefined;
    const val = () => (inline !== undefined ? inline : argv[++i]);
    switch (key) {
      case "--spin": opt.spin = num("spin", val()); break;
      case "--tilt": opt.tilt = num("tilt", val()); break;
      case "--focus": opt.focus = num("focus", val()); break;
      case "--lines": opt.lines = val(); break;
      case "--arc-color": opt.arcColor = val(); break;
      case "--place-color": opt.placeColor = val(); break;
      case "--outlines": opt.outlines = num("outlines", val()); break;
      case "--vignette": opt.vignette = num("vignette", val()); break;
      case "--fps": opt.fps = num("fps", val()); break;
      case "--cols": opt.cols = num("cols", val()); break;
      case "--rows": opt.rows = num("rows", val()); break;
      case "--aspect": opt.aspect = num("aspect", val()); break;
      case "--t": opt.t = num("t", val()); break;
      case "--still": opt.still = true; break;
      case "--frame": opt.frame = true; break;
      case "-v": case "--version": opt.version = true; break;
      case "-h": case "--help": opt.help = true; break;
      default: fail(`unknown option ${a} (try --help)`);
    }
  }
  return opt;
}

// ── companion commands ───────────────────────────────────────────────────────

const pkgRoot = () => fileURLToPath(new URL("..", import.meta.url));

/** ascii-globe web [dir] — copy the script-tag hero into a project. */
function cmdWeb(args) {
  const dir = resolve(args.find((a) => !a.startsWith("-")) || ".");
  const root = pkgRoot();
  mkdirSync(dir, { recursive: true });
  for (const f of ["index.html", "favicon.svg"]) {
    const dest = join(dir, f);
    if (existsSync(dest)) { console.error(`ascii-globe: ${dest} exists, skipped`); continue; }
    copyFileSync(join(root, f), dest);
    console.log(`wrote ${dest}`);
  }
  console.log("serve: python3 -m http.server 8000   (or just open index.html)");
}

/** ascii-globe skill [install] [dir] — locate or install the bundled agent skill. */
function cmdSkill(args) {
  const src = join(pkgRoot(), "skills", "ascii-globe");
  if (args[0] !== "install") {
    console.log(join(src, "SKILL.md"));
    console.log("install it with:  ascii-globe skill install [dir]   (default ~/.claude/skills)");
    return;
  }
  const base = resolve(args[1] || join(homedir(), ".claude", "skills"));
  const dest = join(base, "ascii-globe");
  mkdirSync(base, { recursive: true });
  cpSync(src, dest, { recursive: true });
  console.log(`installed skill → ${dest}`);
}

// ── main ─────────────────────────────────────────────────────────────────────

function main() {
  const raw = process.argv.slice(2);
  if (raw[0] === "web") return cmdWeb(raw.slice(1));
  if (raw[0] === "skill") return cmdSkill(raw.slice(1));
  if (raw[0] === "version") { console.log(VERSION); return; }
  const isFrameCmd = raw[0] === "frame";
  if (raw[0] && !raw[0].startsWith("-") && !isFrameCmd) { console.error(`ascii-globe: unknown command ${raw[0]} (try --help)`); process.exit(2); }
  const opt = parseArgs(isFrameCmd ? raw.slice(1) : raw);
  if (isFrameCmd) opt.frame = true;
  if (opt.help) { process.stdout.write(HELP); return; }
  if (opt.version) { console.log(VERSION); return; }

  const piece = {
    places: PLACES, arcs: ARCS,
    spin: opt.spin, tilt: opt.tilt, focus: opt.focus,
    lines: opt.lines, arcColor: opt.arcColor, placeColor: opt.placeColor,
    outlines: opt.outlines, vignette: opt.vignette,
  };
  const globe = createGlobe(), field = createField(globe);

  const out = process.stdout, stdin = process.stdin;

  if (opt.frame || !out.isTTY) {
    const cols = opt.cols || Math.min(Number(process.env.COLUMNS) || 120, 200);
    const rows = opt.rows || Math.round((cols * opt.aspect) / (16 / 9));
    const st = makeSurface(cols, rows, opt.aspect);
    compose(st, field, piece, opt.t);
    out.write(plainFrame(st));
    return;
  }

  let st = null, prev = null, t = opt.still ? 2.4 : 0, paused = opt.still, last = performance.now(), lastStatus = "";

  function sizeUp() {
    const termCols = out.columns || 120, termRows = out.rows || 36;
    const cols = Math.max(20, Math.min(opt.cols || termCols - 1, termCols - 1));
    const rows = Math.max(10, termRows - 1); // last line = status
    if (st && st.cols === cols && st.rows === rows) return false;
    st = makeSurface(cols, rows, opt.aspect);
    prev = newPrev(st);
    lastStatus = "";
    out.write("\x1b[0m\x1b[2J\x1b[H");
    return true;
  }

  function status() {
    const row = out.rows || (st.rows + 1);
    const hint = paused ? " paused — space play · q quit " : " drag to spin · space pause · q quit ";
    const s = `\x1b[${row};1H\x1b[2K\x1b[38;2;120;116;108m${hint}\x1b[0m`;
    if (s !== lastStatus) { out.write(s); lastStatus = s; }
  }

  function paint() {
    compose(st, field, piece, t);
    out.write(diffFrame(st, prev));
    status();
  }

  function quit(code = 0) {
    clearInterval(timer);
    out.write("\x1b[0m\x1b[?1003l\x1b[?1006l\x1b[?25h\x1b[?1049l");
    if (stdin.isTTY) { try { stdin.setRawMode(false); } catch {} }
    process.exit(code);
  }

  // ── mouse (SGR 1006 + any-motion 1003): drag to spin, hover to lean ───────
  let insideTimer = 0;
  function mouse(b, x, y, up) {
    if (b & 64) return; // wheel
    st.pointer.x = x - 1; st.pointer.y = y - 1;
    st.pointer.inside = true;
    clearTimeout(insideTimer);
    insideTimer = setTimeout(() => { if (st) st.pointer.inside = false; }, 900);
    if (up || b === 3 || b === 35) st.pointer.down = false;
    else if (b === 0) st.pointer.down = true;
    // b === 32 is a drag (motion with the left button held): keep down as it is
  }

  let inbuf = "";
  function onData(chunk) {
    inbuf += chunk.toString("utf8");
    while (inbuf.length) {
      if (inbuf.startsWith("\x1b[<")) {
        const m = /^\x1b\[<(\d+);(\d+);(\d+)([Mm])/.exec(inbuf);
        if (!m) return; // incomplete
        mouse(+m[1], +m[2], +m[3], m[4] === "m");
        inbuf = inbuf.slice(m[0].length);
        continue;
      }
      if (inbuf[0] === "\x1b") {
        const m = /^\x1b\[[0-9;?]*[A-Za-z~]/.exec(inbuf) || /^\x1b[\s\S]/.exec(inbuf);
        if (!m) return;
        inbuf = inbuf.slice(m[0].length);
        continue;
      }
      const ch = inbuf[0]; inbuf = inbuf.slice(1);
      if (ch === "q" || ch === "Q" || ch === "\x03" || ch === "\x04") return quit(0);
      if (ch === " ") { paused = !paused; last = performance.now(); paint(); }
      // any other mouse sequence followed by more data is handled by the loop above
    }
  }

  out.write("\x1b[?1049h\x1b[?25l\x1b[?1003h\x1b[?1006h");
  sizeUp();
  paint();

  if (stdin.isTTY) { stdin.setRawMode(true); }
  stdin.resume();
  stdin.on("data", onData);
  out.on("resize", () => { sizeUp(); paint(); });
  process.on("SIGTERM", () => quit(0));
  process.on("SIGINT", () => quit(0));

  const interval = Math.max(8, Math.round(1000 / Math.max(1, opt.fps)));
  const timer = setInterval(() => {
    if (paused) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    t += dt;
    paint();
  }, interval);
}

main();