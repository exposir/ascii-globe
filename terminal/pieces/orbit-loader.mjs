// AsciiUI · Orbit loader · https://asciiui.site/animations/orbit-loader (MIT)
// Terminal port of the field: a tilted ring of glyphs that fills clockwise as progress rises.
// Pass --props '{"progress":0.4}' for a fixed value, or let it play over `duration` (loop on/off).
// The web overlay (percentage + label) has no terminal counterpart here — the status line carries it.

const hexToRgb = (hex) => { const h = /^#?([0-9a-f]{6})$/i.exec(hex)?.[1] ?? "ffffff"; return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)); };
const shape = (e) => Math.min(1, Math.max(0, e + 0.035 * Math.sin(e * Math.PI * 6)));

/** Progress 0-1 at time t for the looping / fixed modes (null when only the one-shot timer knows). */
export function progressAt(o, t) {
  if (o.progress !== undefined) return Math.min(1, Math.max(0, o.progress));
  if (o.loop !== false) { const e = t % (o.duration + 1.4); return e >= o.duration ? 1 : shape(e / o.duration); }
  return null;
}

export default {
  slug: "orbit-loader",
  name: "Orbit loader",
  description: "A tilted ring of glyphs that fills clockwise as your real progress rises. Give it progress from 0 to 1, or let it play over a duration. For boot screens, uploads and slow first loads.",
  preset: "signal",
  posterT: 2.1,
  props: { duration: 3.2, loop: true, label: "Loading", showValue: true, tilt: 62, ink: "#F2EEE6", track: "#4A4A52" },
  // the web piece prints its percentage in a DOM overlay; here the CLI shows this in the status line
  readout(o, t) {
    const k = progressAt(o, t);
    if (k == null) return "";
    const pct = Math.floor(k * 100);
    return [o.showValue === false ? "" : `${pct}%`, o.label || ""].filter(Boolean).join(" ");
  },
  create() {
    let startT = -1, done = false, doneAt = -1, lastT = -1;
    const N = [0, 0, 0], ro = [0, 0, -3], rd = [0, 0, 1], nrm = [0, 0, 0];
    return (c, o) => {
      const { cols, rows, aspect, t, lum, r, g, b, layer, depth } = c;
      if (startT < 0 || t < startT) { startT = t; done = false; doneAt = -1; }
      let x;
      if (o.progress !== undefined) x = c.clamp(o.progress);
      else if (c.reduced) x = 0.68;
      else if (o.loop) { const e = t % (o.duration + 1.4); x = e >= o.duration ? 1 : shape(e / o.duration); }
      else x = shape(c.clamp((t - startT) / o.duration));
      if (x >= 1 && doneAt < 0) doneAt = t;
      if (x < 1) doneAt = -1;
      if (x >= 1 && !done) done = true;
      if (x < 1 && o.loop) done = false;

      const C = Math.min(rows * 0.36, cols * aspect * 0.3), cx = cols / 2, cy = rows / 2;
      const E = ((o.tilt + 4 * Math.sin(t * 0.7)) * Math.PI) / 180, D = 0.08 * Math.sin(t * 0.45);
      const O = Math.cos(E), k = Math.sin(E), A = Math.cos(D), j = Math.sin(D);
      // spin the view point into the ring's own frame (the knob you would turn)
      const spin = (e, tt, n, out) => {
        const a = e * A + tt * j, b2 = -e * j + tt * A;
        out[0] = a; out[1] = b2 * O + n * k; out[2] = -b2 * k + n * O;
      };
      const sdf = (e, tt, n) => { spin(e, tt, n, N); return c.sdTorus(N[0], N[1], N[2], 1, 0.15); };
      const ink = hexToRgb(o.ink), track = hexToRgb(o.track), burst = doneAt >= 0 ? Math.exp(-(t - doneAt) * 2.5) : 0;
      for (let y = 0, i = 0; y < rows; y++) for (let xx = 0; xx < cols; xx++, i++) {
        const vx = ((xx + 0.5 - cx) * aspect) / C, vy = (cy - y - 0.5) / C;
        if (vx * vx + vy * vy > 1.4) continue;
        ro[0] = vx; ro[1] = vy;
        const hit = c.raymarch(ro, rd, sdf, 6);
        if (hit < 0) continue;
        const z = -3 + hit;
        c.normal(sdf, vx, vy, z, nrm);
        const lit = Math.max(0, -0.4 * nrm[0] + 0.6 * nrm[1] - 0.7 * nrm[2]);
        spin(vx, vy, z, N);
        const l = (Math.atan2(N[0], -N[2]) / (2 * Math.PI) + 1) % 1, u = x - l;
        if (u >= 0) {
          const e = u < 0.035 && x < 1 ? 1 - u / 0.035 : 0;
          lum[i] = Math.min(1, 0.3 + 0.7 * lit + 0.5 * e + 0.4 * burst);
          r[i] = ink[0]; g[i] = ink[1]; b[i] = ink[2]; layer[i] = +(e > 0.2);
        } else {
          const e = 0.5 + 0.5 * Math.sin(l * Math.PI * 48 - t * 3);
          lum[i] = (0.08 + 0.16 * lit) * (0.55 + 0.45 * e);
          r[i] = track[0]; g[i] = track[1]; b[i] = track[2]; layer[i] = 0;
        }
        depth[i] = c.clamp((z + 1.2) / 2.4);
      }
    };
  },
};