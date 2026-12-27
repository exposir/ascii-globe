// AsciiUI · Terrain wave · https://asciiui.site/animations/terrain-wave (MIT)
// Terminal port of the field: a 3D perspective landscape of elevation ridges and contour lines
// sculpted from layered noise, in braille dots. Move the pointer across it to raise a local swell.

const hexToRgb = (hex) => { const h = /^#?([0-9a-f]{6})$/i.exec(hex)?.[1] ?? "ffffff"; return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)); };

export default {
  slug: "terrain-wave",
  name: "Terrain wave",
  description: "A 3D perspective landscape of elevation ridges and contour lines sculpted from layered noise. Move your pointer across the horizon to raise a local swell, or let it drift as a calm hero backdrop.",
  preset: "trueColour",
  style: "braille",
  posterT: 2,
  props: { elevation: 1.15, contours: 9, horizon: 0.38, ridgeColor: "#4E6E8E", contourColor: "#E8E5DE" },
  create() {
    let px = 0.5, py = 0.5, press = 0, lastT = -1;
    return (c, o) => {
      const { cols, rows, aspect, t, pointer, lum, r, g, b, layer, depth } = c;
      const dt = lastT < 0 || t < lastT ? 0 : Math.min(0.05, t - lastT);
      lastT = t;
      const target = pointer.inside ? (pointer.down ? 1.5 : 1) : 0;
      press += (target - press) * (1 - Math.exp(-5 * dt));
      if (pointer.inside) {
        px += (pointer.x / cols - px) * (1 - Math.exp(-10 * dt));
        py += (pointer.y / rows - py) * (1 - Math.exp(-10 * dt));
      }
      const ridge = hexToRgb(o.ridgeColor), contour = hexToRgb(o.contourColor);
      const S = t * 0.18, C = t * 0.28, w = c.clamp(o.horizon, 0.1, 0.7);
      for (let y = 0, i = 0; y < rows; y++) {
        const d = (y + 0.5) / rows;
        if (d < w * 0.55) {
          // sky: a faint gradient and a few slow stars
          const s = c.smoothstep(0, w * 0.55, d) * 0.08;
          for (let x = 0; x < cols; x++, i++) {
            const star = c.hash(x, y, 7) > 0.996 ? 0.25 + 0.2 * Math.sin(t * 1.4 + c.hash(y, x) * 6) : 0;
            lum[i] = Math.max(s, star); r[i] = ridge[0]; g[i] = ridge[1]; b[i] = ridge[2]; layer[i] = 0; depth[i] = 1;
          }
          continue;
        }
        const v = Math.max(0.04, (d - w * 0.5) / (1 - w * 0.5)), yy = 1 / v, T = c.smoothstep(14, 1.3, yy);
        for (let x = 0; x < cols; x++, i++) {
          const wx = ((x + 0.5) / cols - 0.5) * aspect * 2.2 * yy * 0.55 + S, wz = yy * 0.55 - C;
          const E = c.fbm(wx * 0.45, wz * 0.45, 3), D = 1 - Math.abs(E * 2 - 1), O = D * D * o.elevation;
          if (press > 0.01) {
            const dx = ((x + 0.5) / cols - px) * aspect, dy = (y + 0.5) / rows - py;
            O += press * 0.55 * Math.exp(-(dx * dx + dy * dy) * 26);
          }
          const k = v - O * 0.26 * v, A = Math.abs(k - v * 0.72), J = c.smoothstep(0.24, 0, A);
          const M = O * o.contours, N = Math.abs(M - Math.round(M)), P = c.smoothstep(0.16, 0.02, N);
          const F = (0.14 + 0.52 * c.clamp(O / Math.max(0.4, o.elevation))) * T;
          const I = c.clamp(Math.max(F, P * 0.85 * T) * (0.55 + 0.45 * J));
          if (I < 0.02) continue;
          const L = P > 0.45, R = L ? 0.8 : 0.15 * c.clamp(O);
          lum[i] = I;
          r[i] = Math.round(ridge[0] + (contour[0] - ridge[0]) * R); g[i] = Math.round(ridge[1] + (contour[1] - ridge[1]) * R); b[i] = Math.round(ridge[2] + (contour[2] - ridge[2]) * R);
          layer[i] = +!!L; depth[i] = c.clamp((yy - 1) / 10);
        }
      }
    };
  },
};