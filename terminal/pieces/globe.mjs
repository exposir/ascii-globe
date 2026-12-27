// AsciiUI · Network globe · https://asciiui.site/animations/globe (MIT)
// Terminal port: the same sphere, 15° graticule, great-circle arcs and places.
// Defaults match the web hero in index.html (spin 12, focus 0.5, #A8A399 / #F6C21C).

const D = Math.PI / 180;
const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const smoothstep = (e0, e1, v) => { const k = clamp((v - e0) / (e1 - e0)); return k * k * (3 - 2 * k); };
const hash = (a, b = 0, c = 0) => {
  let h = Math.imul((a * 73856093) ^ (b * 19349663) ^ (c * 83492791), 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
};
const hexToRgb = (hex) => { const h = /^#?([0-9a-f]{6})$/i.exec(hex)?.[1] ?? "ffffff"; return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)); };

const PLACES = [
  { lat: 37.77, lon: -122.42, label: "San Francisco" }, { lat: 40.71, lon: -74.01, label: "New York" }, { lat: 51.51, lon: -0.13, label: "London" },
  { lat: 6.52, lon: 3.38, label: "Lagos" }, { lat: 19.08, lon: 72.88, label: "Mumbai" }, { lat: 35.68, lon: 139.69, label: "Tokyo" },
  { lat: -33.87, lon: 151.21, label: "Sydney" }, { lat: -23.55, lon: -46.63, label: "São Paulo" },
];
const ARCS = [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5], [5, 6], [0, 5], [1, 7], [7, 3]];

/** The globe's pose (spin from time plus drags, with inertia) and how it maps to cells. */
function createGlobe() {
  const pose = { spin: 0, tilt: 0, cx: 0, cy: 0, R: 1, aspect: 0.5 };
  let user = 0, vel = 0, lastX = -1, lastT = -1, lean = 0;
  return {
    pose,
    update(c, o) {
      const { cols, rows, aspect, t, pointer } = c, dt = lastT < 0 || t < lastT ? 0 : Math.min(0.05, t - lastT);
      lastT = t;
      const W = cols * aspect, R = Math.min(rows * 0.43, W * 0.36), wide = W > rows * 1.5;
      pose.R = R; pose.aspect = aspect; pose.cy = rows / 2;
      pose.cx = wide ? clamp(o.focus * W, R * 1.15, W - R * 1.15) / aspect : cols / 2;
      if (pointer.down && pointer.inside) {
        if (lastX >= 0 && dt > 0) { const d = ((pointer.x - lastX) * aspect) / R; user += d; vel = d / dt; }
        lastX = pointer.x;
      } else { lastX = -1; user += vel * dt; vel *= Math.exp(-2.2 * dt); }
      lean += ((pointer.inside ? ((pointer.y - rows / 2) / rows) * 14 : 0) - lean) * (1 - Math.exp(-3 * dt));
      pose.spin = (o.spin * t) * D + user; pose.tilt = (o.tilt + lean) * D;
    },
    /** World point (unit sphere, scaled by h) to cell x, y and view depth z (positive faces you). */
    project(lat, lon, h = 1) {
      const cl = Math.cos(lat), x0 = cl * Math.sin(lon) * h, y0 = Math.sin(lat) * h, z0 = cl * Math.cos(lon) * h;
      const cs = Math.cos(pose.spin), ss = Math.sin(pose.spin), x1 = x0 * cs + z0 * ss, z1 = -x0 * ss + z0 * cs;
      const ct = Math.cos(pose.tilt), st = Math.sin(pose.tilt), y2 = y0 * ct - z1 * st, z2 = y0 * st + z1 * ct;
      return { x: pose.cx + (x1 * pose.R) / pose.aspect - 0.5, y: pose.cy - y2 * pose.R - 0.5, z: z2 };
    },
  };
}

/** Brightness of the 15° graticule at a world point, with lines about one cell wide whatever the size. */
function graticule(wx, wy, wz, w) {
  const lat = Math.asin(Math.max(-1, Math.min(1, wy))) / D, lon = Math.atan2(wx, wz) / D;
  const dl = Math.abs(lat - Math.round(lat / 15) * 15), dn = Math.abs(lon - Math.round(lon / 15) * 15) * Math.cos(lat * D);
  const a = Math.max(0, 1 - dl / w), b = Math.abs(lat) > 76 ? 0 : Math.max(0, 1 - dn / w);
  return Math.max(a, b) ** 1.5;
}

export default {
  slug: "globe",
  name: "Network globe",
  description: "A glass globe of latitude and longitude lines with eight cities on it, joined by arcs that carry pulses. Drag to spin it.",
  preset: "signal",
  posterT: 2.4,
  props: { places: PLACES, arcs: ARCS, spin: 12, tilt: 20, focus: 0.5, lines: "#A8A399", arcColor: "#F6C21C", placeColor: "#FFFFFF" },
  create() {
    const globe = createGlobe(), hash = (a, b = 0, c = 0) => {
      let h = Math.imul((a * 73856093) ^ (b * 19349663) ^ (c * 83492791), 0x9e3779b1);
      h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13;
      return (h >>> 0) / 4294967296;
    };
    return (c, o) => {
      const { cols, rows, aspect, t, lum, r, g, b, layer, depth } = c;
      globe.update(c, o);
      const { spin, tilt, cx, cy, R } = globe.pose, cs = Math.cos(spin), ss = Math.sin(spin), ct = Math.cos(tilt), st = Math.sin(tilt);
      const L = hexToRgb(o.lines), A = hexToRgb(o.arcColor), P = hexToRgb(o.placeColor), w = (0.8 * 57.3) / R;
      // Light from the upper left; the world point for a view point is Ry(-spin)·Rx(-tilt)·p.
      const world = (vx, vy, vz, out) => {
        const y1 = vy * ct + vz * st, z1 = -vy * st + vz * ct;
        out[0] = vx * cs - z1 * ss; out[1] = y1; out[2] = vx * ss + z1 * cs;
      };
      const q = [0, 0, 0];
      for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
        const vx = ((x + 0.5 - cx) * aspect) / R, vy = (cy - y - 0.5) / R, rr = vx * vx + vy * vy;
        if (rr >= 1) {
          // Outside: a faint halo at the rim, then a few slow stars.
          const d = Math.sqrt(rr) - 1, halo = d < 0.08 ? 0.22 * (1 - d / 0.08) ** 2 : 0;
          const star = hash(x, y, 3) > 0.994 ? 0.12 + 0.18 * (0.5 + 0.5 * Math.sin(t * (0.6 + hash(x, y)) * 2 + hash(y, x) * 6)) : 0;
          lum[i] = Math.max(halo, star); r[i] = L[0]; g[i] = L[1]; b[i] = L[2]; depth[i] = 1;
          continue;
        }
        const vz = Math.sqrt(1 - rr), lam = Math.max(0, -0.45 * vx + 0.55 * vy + 0.7 * vz);
        world(vx, vy, vz, q);
        const front = graticule(q[0], q[1], q[2], w / Math.max(0.22, vz)) * (0.25 + 0.55 * lam);
        world(vx, vy, -vz, q);
        const back = graticule(q[0], q[1], q[2], w / Math.max(0.22, vz)) * 0.1;
        const rim = 0.16 * smoothstep(0.86, 1, Math.sqrt(rr)), fill = hash(x, y) > 0.82 ? 0.04 + 0.08 * lam : 0;
        lum[i] = Math.max(front, back, rim, fill);
        r[i] = L[0]; g[i] = L[1]; b[i] = L[2]; layer[i] = 0; depth[i] = 0.4 + 0.5 * (1 - vz);
      }
      // Arcs: great circles lifted off the surface, hidden behind the globe, each carrying a pulse.
      const pl = o.places, plot = (px, py, l, lay, col) => {
        const X = Math.round(px), Y = Math.round(py);
        if (X < 0 || Y < 0 || X >= cols || Y >= rows) return;
        const i = Y * cols + X;
        if (layer[i] === 0 || l > lum[i]) { lum[i] = l; r[i] = col[0]; g[i] = col[1]; b[i] = col[2]; layer[i] = lay; depth[i] = 0.2; }
      };
      o.arcs.forEach(([ia, ib], k) => {
        const a = pl[ia], bb = pl[ib];
        if (!a || !bb) return;
        const ax = Math.cos(a.lat * D) * Math.sin(a.lon * D), ay = Math.sin(a.lat * D), az = Math.cos(a.lat * D) * Math.cos(a.lon * D);
        const bx = Math.cos(bb.lat * D) * Math.sin(bb.lon * D), by = Math.sin(bb.lat * D), bz = Math.cos(bb.lat * D) * Math.cos(bb.lon * D);
        const om = Math.acos(Math.max(-1, Math.min(1, ax * bx + ay * by + az * bz))), so = Math.sin(om) || 1;
        const n = Math.max(24, Math.ceil(om * R * 2.2)), head = ((t * 0.32 + hash(k, 11)) % 1.6) - 0.3;
        for (let s = 0; s <= n; s++) {
          const u = s / n, ka = Math.sin((1 - u) * om) / so, kb = Math.sin(u * om) / so, h = 1 + Math.min(0.42, 0.22 * om) * Math.sin(Math.PI * u);
          const px = ka * ax + kb * bx, py = ka * ay + kb * by, pz = ka * az + kb * bz;
          const p = globe.project(Math.asin(Math.max(-1, Math.min(1, py))), Math.atan2(px, pz), h);
          const dx = ((p.x - cx + 0.5) * aspect) / R, dy = (cy - p.y - 0.5) / R;
          if (p.z < 0 && dx * dx + dy * dy < 1) continue;
          const pulse = Math.exp(-(((u - head) / 0.07) ** 2));
          plot(p.x, p.y, 0.28 + 0.72 * pulse, 1, A);
        }
      });
      // Places: a bright point and a ring that keeps opening, on the side facing you.
      pl.forEach((m, k) => {
        const p = globe.project(m.lat * D, m.lon * D);
        if (p.z < 0.05) return;
        plot(p.x, p.y, 1, 2, P);
        const rad = ((t * 0.7 + hash(k, 5)) % 1) * 3.2, fade = (1 - rad / 3.2) * p.z;
        for (let a = 0; a < 20; a++) plot(p.x + (Math.cos((a / 20) * 2 * Math.PI) * rad) / aspect / 2, p.y + Math.sin((a / 20) * 2 * Math.PI) * rad * 0.5, 0.6 * fade, 2, P);
      });
    };
  },
};