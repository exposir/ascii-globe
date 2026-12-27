#!/usr/bin/env node
// AsciiUI in the terminal — a tiny stage and nine pieces ported from https://asciiui.site (MIT).
// No dependencies. Node 18+.
//
//   ascii-globe [play] [piece]        interactive, drag / hover with the mouse
//   ascii-globe frame [piece]         print one ANSI frame and exit
//   ascii-globe list                  list the pieces
//   ascii-globe web [dir]             copy the web hero (index.html + favicon.svg) into dir
//   ascii-globe skill [install [dir]] print / install the bundled agent skill
//   ascii-globe --help

import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createStage, resolveLook, newPrev, diffFrame, plainFrame } from "./stage.mjs";
import { PIECES, PIECE_MAP } from "./pieces/index.mjs";

let VERSION = "0.2.0";
try { VERSION = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version || VERSION; } catch {}

// What the mouse does in each piece, for the status line.
const HINTS = {
  globe: "drag to spin",
  "torus-knot": "drag to spin",
  starfield: "move to steer",
  "pulse-wave": "move to lean · click for a pulse",
  "terrain-wave": "move to raise a swell",
  "aurora-ribbon": "move to send a breeze",
  "solar-eclipse": "move to shift the flare",
};

// ── options ──────────────────────────────────────────────────────────────────

const HELP = `ascii-globe ${VERSION} — AsciiUI animations in the terminal

Usage
  ascii-globe [play] [piece] [options]      interactive (piece defaults to globe)
  ascii-globe frame [piece] [options]       print one ANSI frame and exit
  ascii-globe list                          list the pieces
  ascii-globe web [dir]                     copy the web hero (index.html + favicon.svg) into dir (default .)
  ascii-globe skill                         print the path of the bundled agent skill
  ascii-globe skill install [dir]           copy the skill into dir (default ~/.claude/skills)
  ascii-globe --version | --help

Pieces
  globe  starfield  matrix-rain  pulse-wave  torus-knot
  terrain-wave  aurora-ribbon  solar-eclipse  orbit-loader

Look
  --preset <name>         signal | mono | oldMonitor | amber | digitalRain | halftone | trueColour | brickMosaic | specimen
  --style <name|ramp>     classic | detailed | blocks | braille | sparse | phosphor | dots | dither | tiles | bricks,
                          or a custom ramp such as " .oO@" (sparse: " .:+01")
  --palette <name|hexes>  source | mono | amber | phosphor | ice | bloom | "#3B6CFF,#9EE7FF"
  --colour <#hex>         one colour for every cell (alias --color)
  --outlines <0..1>       Sobel edge strokes on strong edges (ramp and sparse styles)
  --vignette <0..1>       darkening towards the corners

Piece props
  --props '<json>'        e.g. --props '{"density":2}'   orbit-loader: --props '{"progress":0.4}'
  --spin --tilt --focus --lines --arc-color --place-color   globe props (same as --props keys)

Frame
  --t <sec>               time of the frame (default: the piece's poster time)
  --warmup <sec>          rehearse the piece for this long before the frame (stateful pieces)
  --cols <n> --rows <n>   stage size (default: $COLUMNS or 120; rows 16:9 of the stage)
  --aspect <n>            cell width / cell height (default 0.5)
  --still                 poster frame at rest; space starts the animation

Playback
  --fps <n>               frame cap (default 30)

Keys (interactive)
  mouse drag / hover      drag to spin the globe and the knot, steer the stars, raise terrain, lean the wave
  n / p                   next / previous piece (look flags stay, piece props reset)
  space                   pause / play
  q or Ctrl+C             quit
`;

function parseArgs(argv) {
  const opt = {
    look: {}, props: {}, piece: null,
    fps: 30, cols: 0, rows: 0, aspect: 0.5, t: undefined, warmup: 0,
    still: false, frame: false, help: false, version: false,
  };
  const fail = (msg) => { console.error(`ascii-globe: ${msg}`); process.exit(2); };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h") { opt.help = true; continue; }
    if (a === "-v") { opt.version = true; continue; }
    if (!a.startsWith("--")) {
      if (a.startsWith("-")) fail(`unknown option ${a} (try --help)`);
      if (opt.piece) fail(`unexpected argument "${a}" (one piece per run)`);
      opt.piece = a;
      continue;
    }
    const eq = a.indexOf("=");
    const key = eq > 0 ? a.slice(2, eq) : a.slice(2);
    const inline = eq > 0 ? a.slice(eq + 1) : undefined;
    const val = () => {
      if (inline !== undefined) return inline;
      const v = argv[++i];
      if (v === undefined) fail(`--${key} needs a value`);
      return v;
    };
    const num = () => { const v = Number(val()); if (!Number.isFinite(v)) fail(`--${key} needs a number`); return v; };
    switch (key) {
      case "preset": opt.look.preset = val(); break;
      case "style": opt.look.style = val(); break;
      case "palette": opt.look.palette = val(); break;
      case "colour": case "color": opt.look.colour = val(); break;
      case "outlines": opt.look.outlines = num(); break;
      case "vignette": opt.look.vignette = num(); break;
      case "props": {
        let p;
        try { p = JSON.parse(val()); } catch { fail("--props needs a JSON object"); }
        if (!p || typeof p !== "object" || Array.isArray(p)) fail("--props needs a JSON object");
        Object.assign(opt.props, p);
        break;
      }
      case "spin": opt.props.spin = num(); break;
      case "tilt": opt.props.tilt = num(); break;
      case "focus": opt.props.focus = num(); break;
      case "lines": opt.props.lines = val(); break;
      case "arc-color": opt.props.arcColor = val(); break;
      case "place-color": opt.props.placeColor = val(); break;
      case "fps": opt.fps = num(); break;
      case "cols": opt.cols = num(); break;
      case "rows": opt.rows = num(); break;
      case "aspect": opt.aspect = num(); break;
      case "t": opt.t = num(); break;
      case "warmup": opt.warmup = num(); break;
      case "still": opt.still = true; break;
      case "frame": opt.frame = true; break;
      case "help": opt.help = true; break;
      case "version": opt.version = true; break;
      default: fail(`unknown option ${a} (try --help)`);
    }
  }
  return opt;
}

// ── companion commands ───────────────────────────────────────────────────────

const pkgRoot = () => fileURLToPath(new URL("..", import.meta.url));

/** ascii-globe list — the catalogue. */
function cmdList() {
  const rows = PIECES.map((p) => {
    const look = resolveLook(p, {});
    return { slug: p.slug, preset: look.preset, style: look.style.name, mouse: HINTS[p.slug] || "-", desc: p.description };
  });
  const w = (k) => Math.max(...rows.map((r) => r[k].length), k.length);
  const cs = w("slug"), cp = w("preset"), cst = w("style"), cm = w("mouse");
  console.log(`AsciiUI in the terminal — ${PIECES.length} pieces\n`);
  console.log(`  ${"slug".padEnd(cs)}  ${"preset".padEnd(cp)}  ${"style".padEnd(cst)}  ${"mouse".padEnd(cm)}  what it is`);
  for (const r of rows) console.log(`  ${r.slug.padEnd(cs)}  ${r.preset.padEnd(cp)}  ${r.style.padEnd(cst)}  ${r.mouse.padEnd(cm)}  ${r.desc}`);
  console.log(`\n  ascii-globe play <piece>        interactive\n  ascii-globe frame <piece> --cols 100   one ANSI frame\n  ascii-globe <piece> --preset amber --style detailed --palette ice --colour '#ffcc00'`);
}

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

// ── frame mode: one ANSI frame on stdout ────────────────────────────────────

function frameOutput(piece, look, props, opt) {
  const cols = opt.cols || Math.min(Number(process.env.COLUMNS) || 120, 200);
  const rows = opt.rows || Math.max(1, Math.round((cols * opt.aspect) / (16 / 9)));
  const stage = createStage(cols, rows, opt.aspect, look);
  stage.ctx.reduced = !!opt.still;
  const field = piece.create(), t = opt.t ?? piece.posterT ?? 2.4, step = 1 / 30;
  if (opt.warmup > 0) {
    for (let s = Math.max(0, t - opt.warmup); s < t - 1e-6; s += step) stage.render(field, props, s, 0, step);
    stage.render(field, props, t, 0, step);
  } else stage.render(field, props, t, 0, 0);
  return plainFrame(stage.st);
}

// ── interactive mode ─────────────────────────────────────────────────────────

function runInteractive(piece, look, props, opt) {
  const out = process.stdout, stdin = process.stdin;
  let cur = { piece, look, props, field: piece.create() };
  let stage = null, prev = null, frameNo = 0, t = 0, paused = opt.still, last = performance.now(), lastStatus = "";

  function sizeUp() {
    const termCols = out.columns || 120, termRows = out.rows || 36;
    const cols = Math.max(20, Math.min(opt.cols || termCols - 1, termCols - 1));
    const rows = Math.max(10, termRows - 1); // last line = status
    if (stage && stage.st.cols === cols && stage.st.rows === rows && stage.look === cur.look) return false;
    stage = createStage(cols, rows, opt.aspect, cur.look);
    stage.ctx.reduced = !!opt.still;
    prev = newPrev(stage.st);
    lastStatus = "";
    out.write("\x1b[0m\x1b[2J\x1b[H");
    return true;
  }

  function status() {
    const row = out.rows || (stage.st.rows + 1);
    let text;
    if (paused) text = " paused — space play · n/p piece · q quit ";
    else {
      const parts = [cur.piece.slug, `${cur.look.preset}/${cur.look.style.name}`];
      if (cur.piece.readout) { const r = cur.piece.readout(cur.props, t); if (r) parts.push(r); }
      const hint = HINTS[cur.piece.slug];
      text = ` ${parts.join(" · ")}${hint ? " · " + hint : ""} · n/p · space · q `;
    }
    const s = `\x1b[${row};1H\x1b[2K\x1b[38;2;120;116;108m${text}\x1b[0m`;
    if (s !== lastStatus) { out.write(s); lastStatus = s; }
  }

  function paint(dt = 0) {
    stage.render(cur.field, cur.props, t, frameNo++, dt);
    out.write(diffFrame(stage.st, prev));
    status();
  }

  function quit(code = 0) {
    clearInterval(timer);
    out.write("\x1b[0m\x1b[?1003l\x1b[0m\x1b[?1006l\x1b[?25h\x1b[?1049l");
    if (stdin.isTTY) { try { stdin.setRawMode(false); } catch {} }
    process.exit(code);
  }

  /** Load a piece into the running stage: fresh field state, fresh look, time 0. */
  function load(next, nextLook, nextProps) {
    cur = { piece: next, look: nextLook, props: nextProps, field: next.create() };
    t = opt.still ? (opt.t ?? next.posterT ?? 2.4) : 0;
    frameNo = 0; last = performance.now();
    stage = null;
    sizeUp();
    out.write(`\x1b]0;ascii-globe — ${next.name}\x07`);
    paint(0);
  }

  // ── mouse (SGR 1006 + any-motion 1003) ────────────────────────────────────
  let insideTimer = 0;
  function mouse(b, x, y, up) {
    if (b & 64) return; // wheel
    // pointer is in field units: braille fields sample 2 × 4 per cell, so x/y scale with ctx.cols / ctx.rows
    const p = stage.ctx.pointer, sx = stage.ctx.cols / stage.st.cols, sy = stage.ctx.rows / stage.st.rows;
    p.x = (x - 1) * sx; p.y = (y - 1) * sy; p.inside = true;
    clearTimeout(insideTimer);
    insideTimer = setTimeout(() => { if (stage) stage.ctx.pointer.inside = false; }, 900);
    if (up || b === 3 || b === 35) p.down = false;
    else if (b === 0) p.down = true;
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
      if (ch === " ") { paused = !paused; last = performance.now(); paint(0); }
      if (ch === "n" || ch === "N" || ch === "p" || ch === "P") {
        const i = PIECES.indexOf(cur.piece), dir = ch === "n" || ch === "N" ? 1 : -1;
        const next = PIECES[(i + dir + PIECES.length) % PIECES.length];
        load(next, resolveLook(next, opt.look), { ...next.props });
      }
    }
  }

  out.write("\x1b[?1049h\x1b[?25l\x1b[?1003h\x1b[?1006h");
  load(piece, look, props);

  if (stdin.isTTY) { stdin.setRawMode(true); }
  stdin.resume();
  stdin.on("data", onData);
  out.on("resize", () => { sizeUp(); paint(0); });
  process.on("SIGTERM", () => quit(0));
  process.on("SIGINT", () => quit(0));

  const interval = Math.max(8, Math.round(1000 / Math.max(1, opt.fps)));
  var timer = setInterval(() => {
    if (paused) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    t += dt;
    paint(dt);
  }, interval);
}

// ── main ─────────────────────────────────────────────────────────────────────

function main() {
  const raw = process.argv.slice(2);
  if (raw[0] === "web") return cmdWeb(raw.slice(1));
  if (raw[0] === "skill") return cmdSkill(raw.slice(1));
  if (raw[0] === "list") return cmdList();
  if (raw[0] === "version" || raw[0] === "--version" || raw[0] === "-v") { console.log(VERSION); return; }

  let cmd = "play", rest = raw;
  if (raw[0] === "play") rest = raw.slice(1);
  else if (raw[0] === "frame") { cmd = "frame"; rest = raw.slice(1); }
  else if (raw[0] && !raw[0].startsWith("-")) {
    if (PIECE_MAP[raw[0]]) cmd = "play"; // `ascii-globe starfield` is short for `play starfield`
    else { console.error(`ascii-globe: unknown command ${raw[0]} (try --help)`); process.exit(2); }
  }
  const opt = parseArgs(rest);
  if (opt.help) { process.stdout.write(HELP); return; }
  if (opt.version) { console.log(VERSION); return; }

  const pieceName = opt.piece || "globe";
  const piece = PIECE_MAP[pieceName];
  if (!piece) { console.error(`ascii-globe: unknown piece "${pieceName}". Try: ascii-globe list`); process.exit(2); }

  const look = resolveLook(piece, opt.look), props = { ...piece.props, ...opt.props };
  if (cmd === "frame" || opt.frame || !process.stdout.isTTY) {
    process.stdout.write(frameOutput(piece, look, props, opt));
    return;
  }
  runInteractive(piece, look, props, opt);
}

main();