// AsciiUI · Aurora ribbon · https://asciiui.site/animations/aurora-ribbon (MIT)
// Terminal port of the field: domain-warped aurora curtains that fold and shimmer in three-stop
// iridescent colour, in braille dots. Move the pointer to send a breeze through the ribbons.

const hexToRgb = (hex) => { const h = /^#?([0-9a-f]{6})$/i.exec(hex)?.[1] ?? "ffffff"; return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)); };

export default {
  slug: "aurora-ribbon",
  name: "Aurora ribbon",
  description: "Domain-warped aurora curtains that fold and shimmer across the stage in three-stop iridescent colour. Move your pointer to send a gentle breeze through the ribbons.",
  preset: "trueColour",
  style: "braille",
  posterT: 2.2,
  props: { curtains: 4, folds: 1.1, colorA: "#3A5BFF", colorB: "#E85D9A", colorC: "#FFE2A8" },
  create() {
    let px = 0.5, py = 0.5, press = 0, lastT = -1;
    return (c, o) => {
      const { cols, rows, aspect, t, pointer, lum, r, g, b, layer, depth } = c;
      const dt = lastT < 0 || t < lastT ? 0 : Math.min(0.05, t - lastT);
      lastT = t;
      press += (+!!pointer.inside - press) * (1 - Math.exp(-5 * dt));
      if (pointer.inside) {
        px += (pointer.x / cols - px) * (1 - Math.exp(-9 * dt));
        py += (pointer.y / rows - py) * (1 - Math.exp(-9 * dt));
      }
      const A = hexToRgb(o.colorA), B = hexToRgb(o.colorB), C = hexToRgb(o.colorC);
      const n = Math.max(2, Math.min(6, Math.round(o.curtains)));
      for (let y = 0, i = 0; y < rows; y++) {
        const d = (y + 0.5) / rows;
        for (let x = 0; x < cols; x++, i++) {
          const s = (x + 0.5) / cols, v = (s - 0.5) * aspect * 1.4, cc = d - 0.5;
          let breeze = 0;
          if (press > 0.01) {
            const dx = (s - px) * aspect, dy = d - py;
            breeze = press * 0.24 * Math.exp(-(dx * dx + dy * dy) * 14);
          }
          let top = 0, tone = 0, dep = 1;
          for (let e = 0; e < n; e++) {
            const k = e / Math.max(1, n - 1), phase = e * 1.35 + t * (0.22 + e * 0.04);
            const warp = c.fbm(v * 1.3 + phase * 0.4, cc * 1.2 - t * 0.16 + e * 2.1, 3) - 0.5;
            const centre = 0.28 + k * 0.44 + warp * 0.42 * o.folds + 0.1 * Math.sin(v * 2.6 + phase) - breeze * (e % 2 === 0 ? 1 : -1);
            const dist = Math.abs(d - centre), width = 0.14 + 0.06 * Math.sin(v * 3.1 - t * 0.5 + e);
            const line = Math.exp(-(dist * dist) / (width * width * 0.45));
            const f = line * (0.65 + 0.35 * Math.sin(v * 7 + warp * 8 - t * 1.3 + e)) * (0.72 + 0.28 * (1 - k));
            if (f > top) { top = f; tone = c.clamp(k * 0.65 + line * 0.45); dep = k; }
          }
          if (top < 0.03) continue;
          lum[i] = c.clamp(top);
          const m = tone * 2, from = m < 1 ? A : B, to = m < 1 ? B : C, u = m < 1 ? m : m - 1;
          r[i] = Math.round(from[0] + (to[0] - from[0]) * u); g[i] = Math.round(from[1] + (to[1] - from[1]) * u); b[i] = Math.round(from[2] + (to[2] - from[2]) * u);
          layer[i] = +(top > 0.65); depth[i] = dep;
        }
      }
    };
  },
};