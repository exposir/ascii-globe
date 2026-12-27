// AsciiUI · Pulse wave · https://asciiui.site/animations/pulse-wave (MIT)
// Terminal port of the field: multi-band harmonic waves, spectrum bars or a single ribbon, in
// braille dots (the piece's own style). Hovering leans the wave toward the pointer; a click sends
// a pulse through it.

const hexToRgb = (hex) => { const h = /^#?([0-9a-f]{6})$/i.exec(hex)?.[1] ?? "ffffff"; return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)); };

export default {
  slug: "pulse-wave",
  name: "Pulse wave",
  description: "Multi-band harmonic waves and spectrum bars that breathe on their own and resonate when you hover or tap. Built for AI voice states, audio players and live processing indicators.",
  preset: "signal",
  style: "braille",
  posterT: 1.6,
  props: { mode: "harmonic", bands: 12, amplitude: 0.85, baseColor: "#4870FF", peakColor: "#F4F1EA" },
  create() {
    let hover = 0, mx = 0.5, pulse = 0, wasDown = false, lastT = -1;
    return (c, o) => {
      const { cols, rows, t, pointer, lum, r, g, b, layer, depth } = c;
      const dt = lastT < 0 || t < lastT ? 0 : Math.min(0.05, t - lastT);
      lastT = t;
      hover += (+!!pointer.inside - hover) * (1 - Math.exp(-6 * dt));
      if (pointer.inside) mx += (pointer.x / cols - mx) * (1 - Math.exp(-12 * dt));
      if (pointer.down && !wasDown && pointer.inside) pulse = 1;
      wasDown = pointer.down;
      pulse *= Math.exp(-3.2 * dt);
      const base = hexToRgb(o.baseColor), peak = hexToRgb(o.peakColor), S = rows / 2, C = o.amplitude * (rows * 0.36);

      if (o.mode === "spectrum") {
        const n = Math.max(4, Math.min(36, Math.round(o.bands * 1.5))), w = cols / n;
        for (let k = 0; k < n; k++) {
          const l = k / Math.max(1, n - 1), env = Math.sin(l * Math.PI), v = c.fbm(l * 3.5 + t * 0.9, t * 0.7, 2);
          const bump = hover * Math.exp(-(((l - mx) * 4.5) ** 2)) * (0.45 + 0.55 * pulse);
          const h = Math.max(1, (0.18 + 0.75 * v * env + bump * 0.85) * C);
          const x0 = Math.floor(k * w + 0.25), x1 = Math.max(x0 + 1, Math.floor((k + 1) * w - 0.25));
          for (let x = Math.max(0, x0); x < Math.min(cols, x1); x++) for (let y = 0; y < rows; y++) {
            const d = Math.abs(y + 0.5 - S);
            if (d > h) continue;
            const i = y * cols + x, q = d / Math.max(1, h), hi = q > 0.75;
            lum[i] = c.clamp(0.28 + 0.72 * q);
            r[i] = Math.round(base[0] + (peak[0] - base[0]) * q); g[i] = Math.round(base[1] + (peak[1] - base[1]) * q); b[i] = Math.round(base[2] + (peak[2] - base[2]) * q);
            layer[i] = +!!hi; depth[i] = 1 - q * 0.5;
          }
        }
        return;
      }

      const bands = o.mode === "ribbon" ? 1 : Math.max(2, Math.min(16, Math.round(o.bands * 0.6)));
      for (let x = 0; x < cols; x++) {
        const pos = (x + 0.5) / cols, env = Math.sin(pos * Math.PI) ** 0.7;
        const bump = hover * Math.exp(-(((pos - mx) * 5) ** 2)) * (0.4 + 0.8 * pulse);
        for (let e = 0; e < bands; e++) {
          const t0 = e * 0.65, n = 2.2 + e * 0.45, v = 2.2 + e * 0.35;
          const y = S + ((Math.sin(pos * Math.PI * n - t * v + t0) * 0.55 + Math.sin(pos * Math.PI * (n * 1.9) + v * 0.7 * t - t0) * 0.28 + (c.fbm(pos * 4 + t * 0.6, e * 1.7, 2) - 0.5) * 0.45) * C * env * (0.65 + 0.45 * bump)) / (1 + e * 0.06);
          const T = o.mode === "ribbon" ? 2.4 : 1.35, y0 = Math.max(0, Math.floor(y - T * 2)), y1 = Math.min(rows - 1, Math.ceil(y + T * 2));
          for (let yy = y0; yy <= y1; yy++) {
            const d = Math.abs(yy + 0.5 - y), k = c.smoothstep(T * 1.6, 0, d) * (1 - e / (bands + 2));
            if (k <= 0.02) continue;
            const i = yy * cols + x, cc = c.clamp(k * 0.9 + bump * 0.35);
            if (k > lum[i]) {
              lum[i] = c.clamp(k + bump * 0.25);
              r[i] = Math.round(base[0] + (peak[0] - base[0]) * cc); g[i] = Math.round(base[1] + (peak[1] - base[1]) * cc); b[i] = Math.round(base[2] + (peak[2] - base[2]) * cc);
              layer[i] = +(cc > 0.65); depth[i] = e / Math.max(1, bands);
            }
          }
        }
      }
    };
  },
};