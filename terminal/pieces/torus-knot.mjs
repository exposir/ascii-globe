// AsciiUI · Torus knot · https://asciiui.site/animations/torus-knot (MIT)
// Terminal port of the field: a twisted 3D torus knot raymarched per braille sub-sample, with a
// diffuse term, a glowing rim and a specular glint. Drag to spin it with inertia.

const DEG = Math.PI / 180;
const hexToRgb = (hex) => { const h = /^#?([0-9a-f]{6})$/i.exec(hex)?.[1] ?? "ffffff"; return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)); };

export default {
  slug: "torus-knot",
  name: "Torus knot",
  description: "A twisted 3D torus knot raymarched in real time with specular highlights and a glowing rim. Drag to spin it with inertia.",
  preset: "trueColour",
  style: "braille",
  posterT: 1.8,
  props: { twists: 3, thickness: 0.24, spin: 22, shine: 0.9, ink: "#6384FF", rimColor: "#F4F1EA" },
  create() {
    let yaw = 0, pitch = 0.35, vy = 0, vp = 0, lastX = -1, lastY = -1, lastT = -1;
    const ro = [0, 0, -3.2], rd = [0, 0, 1], nrm = [0, 0, 0];
    return (c, o) => {
      const { cols, rows, aspect, t, pointer, lum, r, g, b, layer, depth } = c;
      const dt = lastT < 0 || t < lastT ? 0 : Math.min(0.05, t - lastT);
      lastT = t;
      if (pointer.down && pointer.inside) {
        if (lastX >= 0 && dt > 0) {
          const dx = (pointer.x - lastX) / cols, dy = (pointer.y - lastY) / rows;
          yaw += dx * 4.5; pitch = c.clamp(pitch + dy * 3.5, -1.2, 1.2);
          vy = (dx * 4.5) / dt; vp = (dy * 3.5) / dt;
        }
        lastX = pointer.x; lastY = pointer.y;
      } else {
        lastX = -1; lastY = -1;
        yaw += vy * dt; pitch = c.clamp(pitch + vp * dt, -1.2, 1.2);
        vy *= Math.exp(-3 * dt); vp *= Math.exp(-3 * dt);
      }
      const spin = t * o.spin * DEG + yaw, tilt = pitch + 0.18 * Math.sin(t * 0.6);
      const cs = Math.cos(spin), ss = Math.sin(spin), ct = Math.cos(tilt), st = Math.sin(tilt);
      const twists = Math.round(o.twists), thick = o.thickness;
      const sdf = (x, y, z) => {
        const rx = x * cs + z * ss, rz = -x * ss + z * cs;
        const ry = y * ct - rz * st, rz2 = y * st + rz * ct;
        const a = Math.hypot(rx, rz2) - 0.92, b = Math.atan2(rz2, rx) * twists * 0.5;
        const cb = Math.cos(b), sb = Math.sin(b);
        const d = a * cb - ry * sb, f = a * sb + ry * cb;
        return (Math.hypot(Math.abs(d) - 0.18, f) - thick * 0.72) * 0.75;
      };
      const ink = hexToRgb(o.ink), rim = hexToRgb(o.rimColor);
      const P = Math.min(rows * 0.44, cols * aspect * 0.38), cx = cols / 2, cy = rows / 2;
      for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
        const vx = ((x + 0.5 - cx) * aspect) / P, vy2 = (cy - y - 0.5) / P;
        if (vx * vx + vy2 * vy2 > 2.2) continue;
        ro[0] = vx; ro[1] = vy2;
        const hit = c.raymarch(ro, rd, sdf, 6.2);
        if (hit < 0) continue;
        const z = -3.2 + hit;
        c.normal(sdf, vx, vy2, z, nrm);
        const diff = Math.max(0, -0.45 * nrm[0] + 0.6 * nrm[1] - 0.66 * nrm[2]);
        const rimV = (1 - Math.max(0, -nrm[2])) ** 2.4;
        const spec = Math.max(0, nrm[0] * -0.32 + nrm[1] * 0.42 + nrm[2] * -0.85) ** 16 * o.shine;
        const l = c.clamp(0.12 + 0.62 * diff + 0.45 * rimV + spec), k = c.clamp(rimV * 0.75 + spec * 0.85);
        lum[i] = l;
        r[i] = Math.round(ink[0] + (rim[0] - ink[0]) * k); g[i] = Math.round(ink[1] + (rim[1] - ink[1]) * k); b[i] = Math.round(ink[2] + (rim[2] - ink[2]) * k);
        layer[i] = +(k > 0.45); depth[i] = c.clamp((z + 1.5) / 3);
      }
    };
  },
};