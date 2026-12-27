// AsciiUI · Solar eclipse · https://asciiui.site/animations/solar-eclipse (MIT)
// Terminal port of the field: a total solar eclipse with turbulent radial corona filaments, a
// diamond-ring flare and deep-space starlight, in braille dots. Move the pointer to shift the flare.

const hexToRgb = (hex) => { const h = /^#?([0-9a-f]{6})$/i.exec(hex)?.[1] ?? "ffffff"; return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)); };

export default {
  slug: "solar-eclipse",
  name: "Solar eclipse",
  description: "A total solar eclipse with turbulent radial corona filaments, a subtle diamond-ring flare, and deep-space starlight. Move your pointer to shift the flare around the rim.",
  preset: "trueColour",
  style: "braille",
  posterT: 1.9,
  props: { corona: 1.05, flares: 1.1, coreColor: "#FFF2D6", coronaColor: "#FF6A3D" },
  create() {
    let flare = 0.65, lastT = -1;
    return (c, o) => {
      const { cols, rows, aspect, t, pointer, lum, r, g, b, layer, depth } = c;
      const dt = lastT < 0 || t < lastT ? 0 : Math.min(0.05, t - lastT);
      lastT = t;
      const v = Math.min(rows * 0.28, cols * aspect * 0.22), cx = cols / 2, cy = rows / 2;
      const want = pointer.inside ? Math.atan2(cy - pointer.y, (pointer.x - cx) * aspect) : 0.65 + t * 0.14;
      flare += Math.atan2(Math.sin(want - flare), Math.cos(want - flare)) * (1 - Math.exp(-5 * dt));
      const core = hexToRgb(o.coreColor), corona = hexToRgb(o.coronaColor);
      for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
        const ax = ((x + 0.5 - cx) * aspect) / v, ay = (cy - y - 0.5) / v, rad = Math.hypot(ax, ay);
        if (rad < 0.98) {
          // the dark disc's rim catches a thin line of light
          const e = c.smoothstep(0.88, 0.98, rad) * 0.12;
          if (e > 0.02) { lum[i] = e; r[i] = corona[0]; g[i] = corona[1]; b[i] = corona[2]; depth[i] = 0.9; }
          continue;
        }
        const th = Math.atan2(ay, ax), n1 = c.fbm(Math.cos(th) * 2.4 + t * 0.18, Math.sin(th) * 2.4 - t * 0.15, 3), w = c.fbm(ax * 1.4 - t * 0.25, ay * 1.4 + t * 0.2, 2);
        const T = 0.55 + 0.75 * n1 ** 1.4 * o.flares + 0.35 * w;
        const E = rad - 0.98, D = Math.exp(-E * 14) * 1.1, O = Math.exp(-E / (0.52 * o.corona)) * T;
        const k = Math.abs(Math.atan2(Math.sin(th - flare), Math.cos(th - flare)));
        const A = Math.exp(-E * 5.5) * Math.exp(-k * k * 7.5) * 1.15;
        const star = E > 0.6 && c.hash(x, y, 11) > 0.995 ? 0.22 + 0.22 * Math.sin(t * 1.6 + c.hash(y, x) * 6) : 0;
        const M = c.clamp(Math.max(star, D * 0.95 + O * 0.78 + A));
        if (!(M >= 0.025)) continue;
        const N = c.clamp(D * 0.85 + A * 0.95);
        lum[i] = M;
        r[i] = Math.round(corona[0] + (core[0] - corona[0]) * N); g[i] = Math.round(corona[1] + (core[1] - corona[1]) * N); b[i] = Math.round(corona[2] + (core[2] - corona[2]) * N);
        layer[i] = +(N > 0.45); depth[i] = c.clamp(E / 2.2);
      }
    };
  },
};