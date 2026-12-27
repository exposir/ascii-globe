// AsciiUI · Starfield · https://asciiui.site/animations/starfield (MIT)
// Terminal port of the field: stars stream out of a vanishing point that leans toward the pointer;
// the nearest draw streaks, over a still layer of dust.

const hexToRgb = (hex) => { const h = /^#?([0-9a-f]{6})$/i.exec(hex)?.[1] ?? "ffffff"; return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)); };

export default {
  slug: "starfield",
  name: "Starfield",
  description: "Stars stream out of a vanishing point, growing from specks to bright glyphs, the nearest drawing streaks, over a still layer of dust. The vanishing point leans toward the pointer.",
  preset: "signal",
  posterT: 2.4,
  props: { density: 1, streaks: true, steer: 0.35, ink: "#E8F0FF" },
  create() {
    let vx = -1, vy = -1, lastT = -1;
    return (c, o) => {
      const { cols, rows, aspect, t, lum, r, g, b, layer, depth, pointer } = c;
      const ink = hexToRgb(o.ink);
      const dt = lastT < 0 || t < lastT ? 1 : Math.min(0.1, t - lastT);
      lastT = t;
      const tx = (cols - 1) / 2 + (pointer.inside ? (pointer.x - cols / 2) * o.steer : 0);
      const ty = (rows - 1) / 2 + (pointer.inside ? (pointer.y - rows / 2) * o.steer : 0);
      const k = dt >= 1 ? 1 : 1 - Math.exp(-2.5 * dt);
      vx = vx < 0 ? tx : vx + (tx - vx) * k;
      vy = vy < 0 ? ty : vy + (ty - vy) * k;
      const S = cols * 0.11, C = S * aspect;
      for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
        const dust = c.hash(x * 7 + 3, y * 13 + 1) < 0.03;
        lum[i] = dust ? 0.1 : 0; layer[i] = 2; depth[i] = 1;
        r[i] = ink[0]; g[i] = ink[1]; b[i] = ink[2];
      }
      const put = (px, py, l, lay, dep) => {
        const X = Math.round(px), Y = Math.round(py);
        if (X < 0 || Y < 0 || X >= cols || Y >= rows) return;
        const i = Y * cols + X;
        if (l > lum[i]) { lum[i] = l; layer[i] = lay; depth[i] = dep; }
      };
      const count = Math.round((cols * rows) / 82 * c.clamp(o.density, 0.1, 3));
      for (let n = 0; n < count; n++) {
        const a = c.hash(n, 9) + t * (0.09 + c.hash(n, 8) * 0.09), o2 = Math.floor(a), s = 1.02 - (a - o2);
        const l = c.hash(n, o2 * 2 + 1) * 2 - 1, u = c.hash(n, o2 * 2 + 2) * 2 - 1;
        const px = vx + (l / s) * S, py = vy + (u / s) * C, p = 1 - s;
        if (o.streaks && p > 0.6) {
          const ns = s + 0.1, rx = vx + (l / ns) * S, ry = vy + (u / ns) * C;
          const steps = Math.min(24, Math.ceil(Math.hypot(px - rx, py - ry)));
          for (let e = 1; e < steps; e++) put(rx + ((px - rx) * e) / steps, ry + ((py - ry) * e) / steps, 0.2 + (e / steps) * 0.35 * p, 1, s);
        }
        put(px, py, 0.25 + 0.75 * p * p + (p > 0.85 ? 0.2 : 0), 0, s);
      }
    };
  },
};