// AsciiUI · terminal stage
// The AsciiUI engine (https://asciiui.site, MIT) reduced to what a terminal cell can show:
// glyph ramps (classic / detailed / blocks), braille dot cells (2 × 4 samples per cell),
// the sparse cut used by "digital rain", Sobel edge strokes, vignette, palettes and presets.
//
// A piece is a `field(ctx, props)` function — the same contract the web pieces use: it fills
// one value per cell: lum (0-1), r / g / b (0-255), alpha, layer, depth. Nothing else to learn.

// ── helpers: same maths as AsciiUI core.ts ──────────────────────────────────

export const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
export const mix = (a, b, k) => a + (b - a) * k;
export const smoothstep = (e0, e1, v) => { const k = clamp((v - e0) / (e1 - e0)); return k * k * (3 - 2 * k); };
export const hash = (a, b = 0, c = 0) => {
  let h = Math.imul((a * 73856093) ^ (b * 19349663) ^ (c * 83492791), 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
};
export const mulberry32 = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
export const hexToRgb = (hex) => { const h = /^#?([0-9a-f]{6})$/i.exec(hex)?.[1] ?? "ffffff"; return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)); };

export const v3 = {
  add: (a, b, o = [0, 0, 0]) => ((o[0] = a[0] + b[0]), (o[1] = a[1] + b[1]), (o[2] = a[2] + b[2]), o),
  sub: (a, b, o = [0, 0, 0]) => ((o[0] = a[0] - b[0]), (o[1] = a[1] - b[1]), (o[2] = a[2] - b[2]), o),
  scale: (a, s, o = [0, 0, 0]) => ((o[0] = a[0] * s), (o[1] = a[1] * s), (o[2] = a[2] * s), o),
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  len: (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]),
  norm: (a, o = [0, 0, 0]) => v3.scale(a, 1 / (v3.len(a) || 1), o),
  cross: (a, b, o = [0, 0, 0]) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; return ((o[0] = x), (o[1] = y), (o[2] = z), o); },
};
export const sdSphere = (x, y, z, r) => Math.sqrt(x * x + y * y + z * z) - r;
export const sdBox = (x, y, z, bx, by, bz) => {
  const qx = Math.abs(x) - bx, qy = Math.abs(y) - by, qz = Math.abs(z) - bz;
  const mx = Math.max(qx, 0), my = Math.max(qy, 0), mz = Math.max(qz, 0);
  return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0);
};
export const sdTorus = (x, y, z, major, minor) => { const q = Math.sqrt(x * x + z * z) - major; return Math.sqrt(q * q + y * y) - minor; };
export const sdCapsule = (x, y, z, a, b, r) => {
  const px = x - a[0], py = y - a[1], pz = z - a[2], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  const dx = px - bx * h, dy = py - by * h, dz = pz - bz * h;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
};
export const opSmoothUnion = (d1, d2, k) => { const h = clamp(0.5 + (0.5 * (d2 - d1)) / k); return mix(d2, d1, h) - k * h * (1 - h); };
/** Distance along rd to the surface, or -1 on a miss. At most 48 steps. */
export const raymarch = (ro, rd, sdf, maxDist = 20) => {
  let t = 0;
  for (let i = 0; i < 48; i++) {
    const d = sdf(ro[0] + rd[0] * t, ro[1] + rd[1] * t, ro[2] + rd[2] * t);
    if (d < 0.001 * (1 + t)) return t;
    t += d;
    if (t > maxDist) break;
  }
  return -1;
};
/** Surface normal at a point, written into o. */
export const normal = (sdf, x, y, z, o = [0, 0, 0]) => {
  const e = 0.001, a = sdf(x + e, y - e, z - e), b = sdf(x - e, y - e, z + e), c = sdf(x - e, y + e, z - e), d = sdf(x + e, y + e, z + e);
  o[0] = a - b - c + d; o[1] = -a - b + c + d; o[2] = -a + b - c + d;
  return v3.norm(o, o);
};
/** h in degrees, s and l 0-1; writes [r, g, b] 0-255 into o. */
export const hsl = (h, s, l, o = [0, 0, 0]) => {
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => 255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)));
  return ((o[0] = f(0)), (o[1] = f(8)), (o[2] = f(4)), o);
};

/** Simplex noise (after Stefan Gustavson), seeded. Both return roughly -1 to 1. */
export function makeNoise(seed) {
  const rand = mulberry32(seed), p = new Uint8Array(512), base = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [base[i], base[j]] = [base[j], base[i]]; }
  for (let i = 0; i < 512; i++) p[i] = base[i & 255];
  const G = [1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1];
  const corner = (x, y, z, gi, r) => {
    let t = r - x * x - y * y - z * z;
    if (t < 0) return 0;
    const g = (gi % 12) * 3; t *= t;
    return t * t * (G[g] * x + G[g + 1] * y + G[g + 2] * z);
  };
  const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
  const noise2 = (x, y) => {
    const s = (x + y) * F2, i = Math.floor(x + s), j = Math.floor(y + s), t = (i + j) * G2;
    const x0 = x - i + t, y0 = y - j + t, i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1, ii = i & 255, jj = j & 255;
    return 70 * (corner(x0, y0, 0, p[ii + p[jj]], 0.5) + corner(x0 - i1 + G2, y0 - j1 + G2, 0, p[ii + i1 + p[jj + j1]], 0.5) + corner(x0 - 1 + 2 * G2, y0 - 1 + 2 * G2, 0, p[ii + 1 + p[jj + 1]], 0.5));
  };
  const noise3 = (x, y, z) => {
    const s = (x + y + z) / 3, i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s), t = (i + j + k) / 6;
    const x0 = x - i + t, y0 = y - j + t, z0 = z - k + t;
    const [i1, j1, k1, i2, j2, k2] =
      x0 >= y0 ? (y0 >= z0 ? [1, 0, 0, 1, 1, 0] : x0 >= z0 ? [1, 0, 0, 1, 0, 1] : [0, 0, 1, 1, 0, 1]) : y0 < z0 ? [0, 0, 1, 0, 1, 1] : x0 < z0 ? [0, 1, 0, 0, 1, 1] : [0, 1, 0, 1, 1, 0];
    const ii = i & 255, jj = j & 255, kk = k & 255;
    return 32 * (corner(x0, y0, z0, p[ii + p[jj + p[kk]]], 0.6) +
      corner(x0 - i1 + 1 / 6, y0 - j1 + 1 / 6, z0 - k1 + 1 / 6, p[ii + i1 + p[jj + j1 + p[kk + k1]]], 0.6) +
      corner(x0 - i2 + 1 / 3, y0 - j2 + 1 / 3, z0 - k2 + 1 / 3, p[ii + i2 + p[jj + j2 + p[kk + k2]]], 0.6) +
      corner(x0 - 0.5, y0 - 0.5, z0 - 0.5, p[ii + 1 + p[jj + 1 + p[kk + 1]]], 0.6));
  };
  const fbm = (x, y, z = 0, octaves = 4) => {
    let sum = 0, amp = 0.5, norm = 0;
    for (let o = 0; o < octaves; o++) { sum += amp * noise3(x, y, z); norm += amp; x *= 2; y *= 2; z *= 2; amp *= 0.5; }
    return sum / norm;
  };
  return { noise2, noise3, fbm };
}

export const helpers = { clamp, mix, smoothstep, hash, ease, hexToRgb, hsl, v3, sdSphere, sdBox, sdTorus, sdCapsule, opSmoothUnion, raymarch, normal };

// ── styles, palettes, presets ────────────────────────────────────────────────

const CLASSIC = " .:-=+*#%@";
// 70 characters in mixed case, low ink to high ink.
const DETAILED = " .'-,_:~!i|l1I/\\rt+=?*fjcvxznuoeaskhdbpqgyLJTCYFZUXOQ0mwAEPHVRB8NM#W%&@";

/**
 * Styles this terminal stage draws. `ramp` and `sparse` are glyph ramps; `braille` samples the
 * field at 2 × 4 per cell and lights sub-cell dots. AsciiUI's pixel-shape styles (dots, dither,
 * tiles, bricks) have no terminal equivalent, so they fall back to the nearest ramp.
 */
export const STYLES = {
  classic: { kind: "ramp", chars: CLASSIC },
  detailed: { kind: "ramp", chars: DETAILED },
  blocks: { kind: "ramp", chars: " ░▒▓█" },
  phosphor: { kind: "ramp", chars: CLASSIC },
  sparse: { kind: "sparse", chars: CLASSIC },
  braille: { kind: "braille" },
  dots: { kind: "ramp", chars: " ·•●" },
  dither: { kind: "ramp", chars: " ░▒▓█" },
  tiles: { kind: "ramp", chars: " ░▒▓█" },
  bricks: { kind: "ramp", chars: " ░▒▓█" },
};

/** Stops run from lum 0 to lum 1. "source" keeps the field's own colours. */
export const PALETTES = {
  source: [],
  mono: ["#6f6c66", "#F4F1EA"],
  amber: ["#FFB547"],
  phosphor: ["#33FF66"],
  ice: ["#3B6CFF", "#9EE7FF"],
  bloom: ["#7A5CFF", "#FF7AC8"],
};

/** Signals, translated: glow / chroma / scanlines / curve / grain are canvas finishing passes a terminal has no pixel for. */
export const PRESETS = {
  signal: { style: "classic", palette: "source", outlines: 0.45, vignette: 0.3 },
  mono: { style: "classic", palette: "mono" },
  oldMonitor: { style: "phosphor", palette: "phosphor", vignette: 0.45 },
  amber: { style: "classic", palette: "amber", vignette: 0.3 },
  digitalRain: { style: { style: "sparse", chars: " .:+01" }, palette: "phosphor" },
  halftone: { style: "dots", palette: "source", vignette: 0.25 },
  trueColour: { style: "detailed", palette: "source" },
  brickMosaic: { style: "bricks", palette: "source" },
  specimen: { style: "detailed", palette: { stops: ["#FFFFFF", "#9EE7FF", "#FF7AC8", "#7A5CFF"], by: "depth" } },
};

export const STYLE_NAMES = Object.keys(STYLES);
export const PRESET_NAMES = Object.keys(PRESETS);
export const PALETTE_NAMES = Object.keys(PALETTES);

export function toStyleSpec(s) {
  if (s && typeof s === "object") return { style: s.style || "classic", chars: s.chars ?? STYLES[s.style]?.chars };
  if (typeof s === "string" && STYLES[s]) return { style: s, chars: STYLES[s].chars };
  return { style: "classic", chars: String(s) || CLASSIC }; // a custom ramp, e.g. --style " .oO@"
}

function parsePalette(p) {
  if (p == null) return "source";
  if (typeof p === "object") return p;
  if (PALETTES[p]) return p;
  const stops = p.split(",").map((s) => s.trim()).filter((s) => /^#?[0-9a-f]{6}$/i.test(s));
  return stops.length ? stops : "source";
}

/**
 * Fold a piece's defaults with CLI overrides into one look.
 * Same rules as the web piece: the preset sets style / palette / outlines / vignette; a piece's own
 * `style` only applies while its default preset is in use; explicit flags win over everything.
 */
export function resolveLook(piece, opt = {}) {
  const defaultPreset = piece.preset || "signal";
  const presetName = opt.preset || defaultPreset;
  const preset = PRESETS[presetName] || PRESETS.signal;
  const style =
    opt.style !== undefined ? toStyleSpec(opt.style)
      : presetName === defaultPreset && piece.style ? toStyleSpec(piece.style)
        : toStyleSpec(preset.style);
  const spec = STYLES[style.style] || STYLES.classic;
  return {
    preset: presetName,
    style: { name: style.style, kind: spec.kind, chars: style.chars ?? spec.chars },
    palette: parsePalette(opt.palette !== undefined ? opt.palette : preset.palette),
    colour: opt.colour !== undefined ? opt.colour : preset.colour,
    outlines: opt.outlines !== undefined ? opt.outlines : (preset.outlines ?? 0),
    vignette: opt.vignette !== undefined ? opt.vignette : (preset.vignette ?? 0),
  };
}

function buildLut(stops) {
  const lut = new Uint8Array(768), rgb = stops.map(hexToRgb);
  for (let i = 0; i < 256; i++) {
    const p = (i / 255) * (rgb.length - 1), a = rgb[Math.floor(p)], b = rgb[Math.min(rgb.length - 1, Math.floor(p) + 1)];
    for (let c = 0; c < 3; c++) lut[i * 3 + c] = mix(a[c], b[c], p - Math.floor(p));
  }
  return lut;
}

// ── the stage: field → cells → glyphs and colours ────────────────────────────

const SPARSE_CUT = 0.32;
const BRAILLE_ORDER = [0, 2, 4, 6, 3, 1, 7, 5];
const BRAILLE_DOTS = [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [0, 3], [1, 3]];

/**
 * A terminal stage of `cols` × `rows` cells.
 * - `stage.ctx` is the field context: pass it to any piece field, `render()` resets it per frame.
 * - `stage.render(field, props, t, frame, dt)` runs the field and rasterises `stage.st`.
 * - move `stage.ctx.pointer` like the web stage's pointer (cell units, `inside` / `down`).
 */
export function createStage(cols, rows, aspect, look) {
  const kind = look.style.kind;
  const braille = kind === "braille";
  const sx = braille ? 2 : 1, sy = braille ? 4 : 1;
  const n = cols * rows, fn = n * sx * sy;
  const noise = makeNoise(1);

  const ctx = {
    cols: cols * sx, rows: rows * sy, aspect: (aspect * sy) / sx,
    t: 0, dt: 0, frame: 0, seed: 1, scrollProgress: 0, paper: false, trueColour: false, pending: false,
    pointer: { x: -1, y: -1, down: false, inside: false },
    lum: new Float32Array(fn), r: new Uint8ClampedArray(fn), g: new Uint8ClampedArray(fn), b: new Uint8ClampedArray(fn),
    alpha: new Float32Array(fn), layer: new Uint8Array(fn), depth: new Float32Array(fn),
    ...helpers, ...noise,
    rand: mulberry32(1),
  };

  // the 1-value-per-cell view (braille averages 8 samples into one cell)
  const cell = braille
    ? { lum: new Float32Array(n), r: new Uint8ClampedArray(n), g: new Uint8ClampedArray(n), b: new Uint8ClampedArray(n), alpha: new Float32Array(n), layer: new Uint8Array(n), depth: new Float32Array(n) }
    : ctx;
  const bits = braille ? new Uint8Array(n) : null;

  // palette / colour resolution, once
  const pal = look.palette;
  const stops = Array.isArray(pal) ? pal : typeof pal === "object" && pal ? pal.stops || [] : PALETTES[pal] || [];
  const byDepth = typeof pal === "object" && !Array.isArray(pal) && pal && pal.by === "depth";
  const source = !look.colour && !stops.length;
  const flat = look.colour ? hexToRgb(look.colour) : null;
  const lut = stops.length ? buildLut(stops) : null;

  const chars = look.style.chars ? Array.from(look.style.chars) : null;
  const top = chars ? chars.length - 1 : 0;
  const thr = mix(0.6, 0.1, clamp(look.outlines || 0));
  const outline = (look.outlines || 0) > 0 && (kind === "ramp" || kind === "sparse");
  const vignette = clamp(look.vignette || 0);
  const W = cols * aspect, H = rows;
  const r0 = Math.min(W, H) * 0.3, r1 = Math.hypot(W, H) / 2;

  const st = { cols, rows, aspect, ch: new Array(n).fill(" "), lit: new Uint8Array(n), cr: new Uint8Array(n), cg: new Uint8Array(n), cb: new Uint8Array(n) };

  function resolveBraille() {
    const f = ctx, fc = cols * 2;
    for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
      let l = 0, a = 0, r = 0, g = 0, b = 0, dep = -1, dots = 0;
      for (let k = 0; k < 8; k++) {
        const [c, rr] = BRAILLE_DOTS[k], j = (y * 4 + rr) * fc + x * 2 + c, v = clamp(f.lum[j]) * f.alpha[j];
        l += f.lum[j]; a += f.alpha[j]; r += f.r[j]; g += f.g[j]; b += f.b[j];
        if (f.depth[j] >= 0 && (dep < 0 || f.depth[j] < dep)) dep = f.depth[j];
        if (v > (BRAILLE_ORDER[rr * 2 + c] + 0.5) / 8) dots |= 1 << k;
      }
      cell.lum[i] = l / 8; cell.alpha[i] = a / 8; cell.r[i] = r / 8; cell.g[i] = g / 8; cell.b[i] = b / 8;
      cell.depth[i] = dep; cell.layer[i] = f.layer[(y * 4) * fc + x * 2]; bits[i] = dots;
    }
  }

  function render(field, props, t, frame = 0, dt = 0) {
    ctx.lum.fill(0); ctx.alpha.fill(1); ctx.r.fill(255); ctx.g.fill(255); ctx.b.fill(255); ctx.layer.fill(0); ctx.depth.fill(-1);
    ctx.t = t; ctx.dt = dt; ctx.frame = frame; ctx.seed = 1;
    ctx.rand = mulberry32((ctx.seed * 7919) ^ (frame * 104729));
    field(ctx, props);
    if (braille) resolveBraille();

    const { lum, r, g, b, alpha, depth } = cell, epoch = Math.floor(t * 0.5) + ctx.seed;
    for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
      let a = alpha[i], l = clamp(lum[i]), ch = "";
      if (a > 0.004) {
        if (kind === "braille") {
          if (bits[i]) ch = String.fromCharCode(0x2800 + bits[i]);
        } else {
          if (outline && x > 0 && y > 0 && x < cols - 1 && y < rows - 1 && l > 0.05) {
            // Sobel on lum; the edge runs across the gradient: (-gy, gx), y pointing down.
            const u = i - cols, d = i + cols;
            const gx = lum[u + 1] + 2 * lum[i + 1] + lum[d + 1] - lum[u - 1] - 2 * lum[i - 1] - lum[d - 1];
            const gy = lum[d - 1] + 2 * lum[d] + lum[d + 1] - lum[u - 1] - 2 * lum[u] - lum[u + 1];
            if (gx * gx + gy * gy > thr * thr * 16) { const deg = ((Math.atan2(gx, -gy) * 180) / Math.PI + 180) % 180; ch = ["-", "\\", "|", "/"][Math.floor(((deg + 22.5) % 180) / 45)]; }
          }
          if (!ch) {
            if (kind === "ramp") {
              const k = (l * top + 0.5) | 0, c = chars[k];
              if (c && c !== " ") ch = c;
            } else { // sparse: below the cut the column is empty but for a little dust
              if (l >= SPARSE_CUT) { const k = 1 + ((((l - SPARSE_CUT) / (1 - SPARSE_CUT)) * (top - 1) + 0.5) | 0), c = chars[k]; if (c && c !== " ") ch = c; }
              else if (hash(x, y, epoch) < 0.02) { const k = 1 + ((hash(y, x, epoch) * 3) | 0), c = chars[k]; if (c && c !== " ") { ch = c; a *= 0.28; l = SPARSE_CUT; } }
            }
          }
        }
      }
      if (!ch) { st.ch[i] = " "; st.lit[i] = 0; continue; }

      let cr, cg, cb;
      if (flat) { cr = flat[0]; cg = flat[1]; cb = flat[2]; }
      else if (source) { cr = r[i]; cg = g[i]; cb = b[i]; }
      else if (byDepth && depth[i] >= 0) { const k = ((depth[i] * 255) | 0) * 3, v = 0.35 + 0.65 * l; cr = lut[k] * v; cg = lut[k + 1] * v; cb = lut[k + 2] * v; }
      else { const k = ((l * 255) | 0) * 3; cr = lut[k]; cg = lut[k + 1]; cb = lut[k + 2]; }

      // colour alpha: dims sparse dust and anything the field fades; vignette darkens the corners.
      let k = a;
      if (vignette) { const dx = (x + 0.5) * aspect - W / 2, dy = y + 0.5 - H / 2; k *= 1 - vignette * clamp((Math.hypot(dx, dy) - r0) / (r1 - r0)); }
      st.ch[i] = ch; st.lit[i] = 1;
      st.cr[i] = Math.round(cr * k); st.cg[i] = Math.round(cg * k); st.cb[i] = Math.round(cb * k);
    }
  }

  return { cols, rows, aspect, ctx, st, render, look };
}

export function newPrev(st) {
  const n = st.cols * st.rows;
  return { ch: new Array(n).fill("\0"), lit: new Uint8Array(n).fill(1), cr: new Uint8Array(n), cg: new Uint8Array(n), cb: new Uint8Array(n) };
}

const changed = (st, prev, i) =>
  st.lit[i] !== prev.lit[i] || st.ch[i] !== prev.ch[i] ||
  (st.lit[i] === 1 && (st.cr[i] !== prev.cr[i] || st.cg[i] !== prev.cg[i] || st.cb[i] !== prev.cb[i]));

/** Emit only the rows/cells that changed since the last frame. */
export function diffFrame(st, prev) {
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

/** One plain ANSI frame (for `frame`, pipes, screenshots). */
export function plainFrame(st) {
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