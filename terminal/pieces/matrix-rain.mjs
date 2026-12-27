// AsciiUI · Matrix rain · https://asciiui.site/animations/matrix-rain (MIT)
// Terminal port of the field: columns of glyphs fall at two depths, each with a bright head and a
// trail that fades to dots, over a faint dot mesh. The piece's default preset is "digitalRain"
// (sparse style, phosphor palette) — exactly what the web version uses.

const hexToRgb = (hex) => { const h = /^#?([0-9a-f]{6})$/i.exec(hex)?.[1] ?? "ffffff"; return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)); };

export default {
  slug: "matrix-rain",
  name: "Matrix rain",
  description: "Columns of glyphs fall at two depths, each with a bright head and a trail that fades to dots, over a faint dot mesh.",
  preset: "digitalRain",
  posterT: 3.2,
  props: { density: 0.85, length: 1, mesh: true, ink: "#7CFFB2" },
  create() {
    return (c, o) => {
      const { cols, rows, t, lum, r, g, b, layer, depth } = c;
      const ink = hexToRgb(o.ink), p = Math.floor(t * 10);
      if (o.mesh) for (let y = 0; y < rows; y += 2) for (let x = 0; x < cols; x += 2) {
        const i = y * cols + x;
        lum[i] = 0.07; layer[i] = 1;
      }
      for (let x = 0; x < cols; x++) {
        if (c.hash(x, 7) > c.clamp(o.density, 0.05, 1)) continue;
        const big = c.hash(x, 5) > 0.38;
        const speed = (big ? 0.34 + c.hash(x, 1) * 0.37 : 0.13 + c.hash(x, 1) * 0.15) * rows;
        const len = Math.max(3, Math.floor(rows * ((big ? 0.45 : 0.3) + c.hash(x, 2) * 0.5) * o.length));
        const cycle = rows + len + Math.floor(c.hash(x, 3) * rows * 0.8);
        const head = Math.floor((t * speed + c.hash(x, 4) * cycle) % cycle);
        for (let k = 0; k < len; k++) {
          const y = head - k;
          if (y < 0 || y >= rows) continue;
          const h = 1 - k / len, i = y * cols + x;
          const v = (big ? 1 : 0.5) * (k === 0 ? 1 : 0.22 + 0.62 * h * h) * (k === 0 ? 1 : 0.85 + 0.15 * c.hash(i, p));
          if (v <= lum[i]) continue;
          lum[i] = v; layer[i] = 0; depth[i] = big ? 0.2 : 0.8;
          const w = k === 0 ? 0.75 : 0;
          r[i] = ink[0] + (255 - ink[0]) * w; g[i] = ink[1] + (255 - ink[1]) * w; b[i] = ink[2] + (255 - ink[2]) * w;
        }
      }
      // the mesh keeps the ink colour; the rain keeps the brightened head colour it wrote
      for (let i = 0; i < lum.length; i++) if (layer[i] === 1) { r[i] = ink[0]; g[i] = ink[1]; b[i] = ink[2]; }
    };
  },
};