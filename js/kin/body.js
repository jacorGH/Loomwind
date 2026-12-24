// BODY — reads a kin's shape numbers and lays out bones, flesh and features.
import { Sculpt, v3, KIND } from './sculpt.js';

const { sin, cos, PI, max, min, abs, sqrt, pow } = Math;
const lerp = (a, b, t) => a + (b - a) * t;

/* small repeatable random for tilts and offsets */
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* cheap cell noise used to chisel rock */
const cellHash = (x, y, z) => {
  const h = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h);
};
export function cells(x, y, z) {
  const X = Math.floor(x),
    Y = Math.floor(y),
    Z = Math.floor(z);
  let a = 9,
    b = 9;
  for (let i = -1; i < 2; i++)
    for (let j = -1; j < 2; j++)
      for (let k = -1; k < 2; k++) {
        const u = X + i,
          v = Y + j,
          w = Z + k;
        const d =
          (u + cellHash(u, v, w) - x) ** 2 +
          (v + cellHash(v, w, u) - y) ** 2 +
          (w + cellHash(w, u, v) - z) ** 2;
        if (d < a) {
          b = a;
          a = d;
        } else if (d < b) b = d;
      }
  return sqrt(b) - sqrt(a);
}
const rockBump = (scale, depth) => (x, y, z) => {
  const e = cells(abs(x) * scale + 3.1, y * scale, z * scale);
  return e < 0.22 ? depth * (1 - e / 0.22) : 0;
};

/* ============================== FEATURES ============================== */
/* Each one gets (S, c, f): the sculpt, the body's landmarks, and the feature's own settings. */

const both = fn => {
  fn(-1);
  fn(1);
};
const FEATURES = {
  /* ----- ears ----- */
  fox(S, c, f) {
    both(s => {
      const q = c.onHead([s * 0.52, 0.86, -0.08]),
        b = c.ear(s, q.p);
      S.blade({
        base: v3.mad(q.p, q.n, -0.05),
        dir: [s * 0.34, 1, -0.06],
        side: [1, 0, s * -0.42],
        len: 0.31 * f.size,
        w: 0.098 * f.size,
        shape: v => pow(1 - v, 0.72) * (0.82 + 0.35 * v),
        cup: -0.55,
        bend: 0.06,
        thick: 0.045,
        color: f.color,
        tip: f.tip,
        inner: f.inner,
        bone: b,
        rows: 6,
      });
    });
  },
  round(S, c, f) {
    both(s => {
      const q = c.onHead([s * 0.72, 0.72, -0.05]),
        b = c.ear(s, q.p);
      S.blade({
        base: v3.mad(q.p, q.n, -0.045),
        dir: [s * 0.62, 1, 0],
        side: [1, s * -0.6, s * -0.35],
        len: 0.17 * f.size,
        w: 0.088 * f.size,
        shape: v => sqrt(max(0, 1 - (v * 1.5 - 0.5) ** 2)),
        cup: -0.5,
        thick: 0.055,
        color: f.color,
        tip: f.tip,
        inner: f.inner,
        bone: b,
      });
    });
  },
  long(S, c, f) {
    both(s => {
      const q = c.onHead([s * 0.34, 0.95, -0.12]),
        b = c.ear(s, q.p),
        b2 = S.bone('ear2' + (s < 0 ? 'L' : 'R'), b, v3.add(q.p, [s * 0.07, 0.24 * f.size, -0.05]));
      S.blade({
        base: v3.mad(q.p, q.n, -0.05),
        dir: [s * 0.26, 1, -0.22],
        side: [1, 0, s * -0.3],
        len: 0.66 * f.size,
        w: 0.09 * f.size,
        shape: v => pow(sin(PI * pow(min(1, v * 0.94 + 0.09), 0.85)), 0.75),
        cup: -0.6,
        bend: -0.26,
        thick: 0.04,
        color: f.color,
        tip: f.tip,
        inner: f.inner,
        bone: b,
        bone2: 'ear2' + (s < 0 ? 'L' : 'R'),
        rows: 9,
      });
      void b2;
    });
  },
  leaf(S, c, f) {
    both(s => {
      const q = c.onHead([s * 0.86, 0.5, -0.2]),
        b = c.ear(s, q.p);
      S.blade({
        base: v3.mad(q.p, q.n, -0.04),
        dir: [s, 0.34, -0.2],
        side: [0.1, 1, 0.3],
        len: 0.24 * f.size,
        w: 0.065 * f.size,
        shape: v => pow(sin(PI * min(1, v * 0.92 + 0.1)), 0.7),
        cup: -0.5,
        thick: 0.035,
        color: f.color,
        tip: f.tip,
        inner: f.inner,
        bone: b,
      });
    });
  },
  gills(S, c, f) {
    both(s => {
      for (let i = 0; i < 3; i++) {
        const a = 0.62 - i * 0.58,
          q = c.onHead([s, a * 0.8, -0.42]),
          b = i ? c.earId[s] : c.ear(s, q.p);
        S.blade({
          base: v3.mad(q.p, q.n, -0.03),
          dir: [s * 0.9, a, -0.38],
          side: [0, 1, 0.15],
          len: (0.32 - abs(i - 1) * 0.04) * f.size,
          w: 0.058 * f.size,
          shape: v =>
            (0.34 + 0.66 * pow(sin(PI * min(1, v * 0.86 + 0.1)), 0.8)) * (1 + 0.13 * sin(v * 21)),
          bend: 0.32,
          thick: 0.03,
          color: f.color,
          tip: f.tip,
          bone: b,
          rows: 14,
          cols: 4,
        });
      }
    });
  },

  /* ----- horns and antennae ----- */
  spike(S, c, f) {
    const n = f.n || 1;
    for (let i = 0; i < n; i++) {
      const q = c.onHead([0, 0.75 + i * 0.4, 0.75 - i * 0.7]),
        L = (0.27 - i * 0.05) * f.size,
        d = v3.norm([0, 0.95, 0.45 - i * 0.35]);
      S.tube(
        [0, 0.35, 0.7, 1].map(t => ({
          p: v3.add(v3.mad(q.p, d, t * L - 0.03), [0, 0, -t * t * 0.05]),
          r: 0.045 * f.size * (1 - t * 0.94),
        })),
        { bone: 'head', color: f.color, tip: f.tip, seg: 7 },
      );
    }
  },
  beetle(S, c, f) {
    const q = c.onHead([0, 0.5, 0.9]),
      k = f.size,
      P = t => [
        0,
        q.p[1] - 0.03 + 0.42 * k * t * (0.35 + 0.65 * t),
        q.p[2] - 0.05 + 0.34 * k * sin(t * 1.75),
      ];
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      pts.push({ p: P(t), r: lerp(0.072, 0.036, t) * k });
    }
    S.tube(pts, { bone: 'head', color: f.color, tip: f.tip, seg: 8 });
    both(s =>
      S.tube(
        [0, 0.5, 1].map(t => ({
          p: v3.add(P(0.97), [s * 0.16 * k * pow(t, 0.8), 0.12 * k * t * t, 0.03 * t]),
          r: 0.036 * k * (1 - t * 0.9),
        })),
        { bone: 'head', color: f.tip, tip: f.tip, seg: 6 },
      ),
    );
  },
  ram(S, c, f) {
    both(s => {
      const q = c.onHead([s * 0.62, 0.72, -0.1]),
        k = f.size,
        pts = [];
      for (let i = 0; i <= 11; i++) {
        const t = i / 11,
          a = 0.5 + t * 4.7,
          r = 0.15 * k * (1 - t * 0.55);
        pts.push({
          p: v3.add(q.p, [
            s * (0.03 + t * 0.13 * k),
            cos(a - 1.1) * r - 0.03,
            -sin(a - 1.1) * r - 0.06,
          ]),
          r: 0.058 * k * (1 - t * 0.82),
        });
      }
      S.tube(pts, { bone: 'head', color: f.color, tip: f.tip, seg: 7, up: [1, 0, 0] });
    });
  },
  antler(S, c, f) {
    both(s => {
      const q = c.onHead([s * 0.42, 0.85, -0.1]),
        k = f.size;
      const beam = t =>
        v3.add(q.p, [
          s * k * (0.05 + 0.34 * sin(t * 1.7)),
          k * (0.5 * t + 0.06 * sin(t * 5)) - 0.03,
          k * (-0.2 * sin(t * PI) + 0.1 * t),
        ]);
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        pts.push({ p: beam(t), r: 0.034 * k * (1 - t * 0.78) });
      }
      S.tube(pts, { bone: 'head', color: f.color, tip: f.tip, seg: 6 });
      for (const [t, d, L] of [
        [0.22, [s * -0.1, 0.55, 0.95], 0.2],
        [0.48, [s * 0.95, 0.5, 0.4], 0.2],
        [0.68, [s * -0.35, 1, 0.3], 0.21],
        [0.86, [s * 0.9, 0.75, -0.3], 0.15],
      ]) {
        const b = beam(t),
          n = v3.norm(d);
        S.tube(
          [0, 0.5, 1].map(u => ({
            p: v3.add(v3.mad(b, n, u * L * k), [0, u * u * 0.05 * k, 0]),
            r: 0.022 * k * (1 - u * 0.86),
          })),
          { bone: 'head', color: f.color, tip: f.tip, seg: 5 },
        );
      }
    });
  },
  feelers(S, c, f) {
    both(s => {
      const q = c.onHead([s * 0.3, 0.88, 0.25]),
        b = c.feeler(s, q.p),
        k = f.size;
      S.blade({
        base: v3.mad(q.p, q.n, -0.02),
        dir: [s * 0.62, 0.9, 0.42],
        side: [0.6, 0, s * -1],
        len: 0.44 * k,
        w: 0.066 * k,
        shape: v => (0.1 + sin(PI * pow(v, 0.75))) * (1 + 0.35 * sin(v * 42)),
        bend: 0.28 * 1,
        thick: 0.028,
        color: f.color,
        tip: f.tip,
        bone: b,
        rows: 16,
        cols: 2,
      });
    });
  },
  lure(S, c, f) {
    const q = c.onHead([0, 0.95, 0.35]),
      k = f.size,
      b = c.feeler(0, q.p),
      P = t => v3.add(q.p, [0, 0.3 * k * sin(t * 2.2), 0.42 * k * t * t + 0.02]);
    const pts = [];
    for (let i = 0; i <= 7; i++) pts.push({ p: P(i / 7), r: 0.02 * k * (1 - (i / 7) * 0.5) });
    S.tube(pts, { bone: b, color: f.color, tip: f.color, seg: 5, up: [1, 0, 0] });
    S.bead(v3.add(P(1), [0, -0.02, 0.02]), 0.058 * k, {
      bone: b,
      color: f.tip,
      kind: KIND.GLOW,
      glow: 1,
    });
  },
  crown(S, c, f) {
    for (const [x, y, z, L] of [
      [0, 1, 0.15, 0.27],
      [0.45, 0.85, 0, 0.2],
      [-0.45, 0.85, 0, 0.2],
      [0.75, 0.6, -0.2, 0.13],
      [-0.75, 0.6, -0.2, 0.13],
    ]) {
      const q = c.onHead([x, y, z]),
        d = v3.norm([x * 0.7, 1, z - 0.15]),
        k = f.size;
      S.tube(
        [
          [-0.03, 0.03],
          [L * 0.62 * k, 0.04 * k],
          [L * k, 0.002],
        ].map(([t, r]) => ({ p: v3.mad(q.p, d, t), r })),
        { bone: 'head', color: f.color, tip: f.tip, seg: 5, facet: true, glow: 0.35 },
      );
    }
  },
  bolt(S, c, f) {
    both(s => {
      const q = c.onHead([s * 0.5, 0.85, -0.05]),
        k = f.size,
        z = [
          [0, 0, 0.05],
          [0.07, 0.13, 0.046],
          [0.02, 0.19, 0.036],
          [0.13, 0.36, 0.03],
          [0.08, 0.41, 0.022],
          [0.17, 0.58, 0.002],
        ];
      S.tube(
        z.map(([x, y, r]) => ({
          p: v3.add(q.p, [s * x * k, y * k - 0.03, -y * 0.25 * k]),
          r: r * k,
        })),
        { bone: 'head', color: f.color, tip: f.tip, seg: 4, facet: true, glow: 0.5 },
      );
    });
  },

  /* ----- along the back ----- */
  spikes(S, c, f) {
    const n = f.n || 5;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        q = c.spine(t),
        L = 0.17 * f.size * (0.7 + 0.6 * sin(PI * t));
      S.tube(
        [0, 0.5, 1].map(u => ({
          p: v3.add(v3.mad(q.p, q.n, u * L - 0.03), [0, 0, -u * u * L * 0.35]),
          r: 0.042 * f.size * (1 - u * 0.95),
        })),
        { bone: q.bone, color: f.color, tip: f.tip, seg: 6 },
      );
    }
  },
  crystals(S, c, f) {
    const n = f.n || 5,
      R = rng(c.seed + 11);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        off = n > 3 ? (i % 2 ? 1 : -1) * 0.36 * (0.5 + R()) : 0,
        q = c.spine(t, off, 1),
        L = (0.16 + 0.14 * R()) * f.size,
        d = v3.norm(v3.add(q.n, [off * 0.35, 0.35, (R() - 0.6) * 0.5]));
      const w = (0.035 + 0.02 * R()) * f.size;
      S.tube(
        [
          { p: v3.mad(q.p, d, -0.05), r: w * 0.8 },
          { p: v3.mad(q.p, d, L * 0.66), r: w },
          { p: v3.mad(q.p, d, L), r: 0.002 },
        ],
        { bone: q.bone, color: f.color, tip: f.tip, seg: 6, facet: true, glow: 0.3 },
      );
    }
  },
  flames(S, c, f) {
    const n = f.n || 5;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.3) / n,
        q = c.spine(t),
        L = 0.3 * f.size * (0.65 + 0.5 * sin(PI * (0.25 + t * 0.6)));
      for (const a of [0, 1])
        S.blade({
          base: v3.mad(q.p, q.n, -0.04),
          dir: v3.add(q.n, [0, 0.1, -0.55]),
          side: a ? [1, 0, 0] : [0, 0, 1],
          len: L,
          w: 0.075 * f.size,
          shape: v => pow(sin(PI * pow(min(1, v * 0.97 + 0.03), 0.55)), 0.9),
          color: f.color,
          tip: f.tip,
          kind: KIND.FLAME,
          glow: 1,
          thick: 0.02,
          bone: q.bone,
          rows: 7,
          cols: 2,
        });
    }
  },
  leaves(S, c, f) {
    const n = f.n || 6;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.4) / n,
        s = i % 2 ? 1 : -1,
        q = c.spine(t, s * 0.3);
      S.blade({
        base: v3.mad(q.p, q.n, -0.03),
        dir: v3.add(q.n, [s * 0.75, 0.1, -0.45]),
        side: [0.2, 0, 1],
        len: 0.26 * f.size,
        w: 0.075 * f.size,
        shape: v => pow(sin(PI * min(1, v * 0.95 + 0.05)), 0.8),
        bend: -0.25,
        cup: 0.35,
        thick: 0.02,
        color: f.color,
        tip: f.tip,
        bone: q.bone,
      });
    }
  },
  flowers(S, c, f) {
    const n = f.n || 3,
      R = rng(c.seed + 5);
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.4 : 0.12 + (0.76 * i) / (n - 1),
        off = (i % 2 ? 1 : -1) * 0.32 * R(),
        q = c.spine(t, off, 1),
        k = f.size * (i === 1 || n === 1 ? 1.25 : 0.9),
        h = 0.09 * k,
        C = v3.mad(q.p, q.n, h);
      S.tube(
        [
          { p: v3.mad(q.p, q.n, -0.03), r: 0.02 },
          { p: C, r: 0.018 },
        ],
        { bone: q.bone, color: 0x4e7f3c, seg: 5 },
      );
      const a0 = v3.norm(v3.cross(q.n, [0.2, 0.1, 1])),
        b0 = v3.cross(q.n, a0);
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * PI * 2,
          d = v3.add(v3.add(v3.mul(a0, cos(a)), v3.mul(b0, sin(a))), v3.mul(q.n, 0.55));
        S.blade({
          base: C,
          dir: d,
          side: v3.cross(q.n, d),
          len: 0.14 * k,
          w: 0.05 * k,
          shape: v => pow(sin(PI * min(1, v * 0.8 + 0.14)), 0.7),
          bend: -0.2,
          cup: 0.4,
          thick: 0.014,
          color: f.color,
          tip: f.tip,
          bone: q.bone,
          rows: 4,
          cols: 2,
        });
      }
      S.bead(v3.mad(C, q.n, 0.02), 0.036 * k, {
        bone: q.bone,
        color: 0xffe28a,
        kind: KIND.GLOW,
        glow: 0.7,
        rows: 4,
        seg: 7,
      });
    }
  },
  mushrooms(S, c, f) {
    const n = f.n || 4,
      R = rng(c.seed + 9);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        q = c.spine(t, (i % 2 ? 1 : -1) * 0.35, 1),
        k = f.size * (0.75 + 0.6 * R()),
        T = v3.mad(q.p, q.n, 0.1 * k);
      S.tube(
        [
          { p: v3.mad(q.p, q.n, -0.03), r: 0.024 * k },
          { p: T, r: 0.018 * k },
        ],
        { bone: q.bone, color: 0xf2e8d2, seg: 6 },
      );
      S.bead(T, [0.068 * k, 0.042 * k, 0.068 * k], {
        bone: q.bone,
        color: f.color,
        tip: f.tip,
        glow: 0.2,
      });
    }
  },
  vents(S, c, f) {
    const n = f.n || 4;
    for (let i = 0; i < n; i++) {
      const t = 0.12 + 0.76 * (n > 1 ? i / (n - 1) : 0.5),
        s = i % 2 ? 1 : -1,
        q = c.spine(t, n > 2 ? s * 0.4 : 0, 1),
        k = f.size,
        d = v3.norm(v3.add(q.n, [s * 0.15, 0.4, -0.25])),
        L = 0.15 * k;
      S.tube(
        [
          [-0.04, 0.062],
          [L * 0.6, 0.046],
          [L, 0.056],
        ].map(([u, r]) => ({ p: v3.mad(q.p, d, u), r: r * k })),
        { bone: q.bone, color: f.color, seg: 8 },
      );
      S.bead(v3.mad(q.p, d, L + 0.004), [0.044 * k, 0.018, 0.044 * k], {
        bone: q.bone,
        color: f.tip,
        kind: KIND.GLOW,
        glow: 1,
        rows: 3,
        seg: 8,
      });
      c.vents.push({ p: v3.mad(q.p, d, L), bone: q.bone });
    }
  },
  plates(S, c, f) {
    const n = f.n || 6;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        q = c.spine(t, (i % 2 ? 1 : -1) * 0.12),
        k = f.size * (0.6 + 0.7 * sin(PI * t));
      S.blade({
        base: v3.mad(q.p, q.n, -0.04),
        dir: v3.add(q.n, [(i % 2 ? 1 : -1) * 0.18, 0, -0.25]),
        side: [0, 0, 1],
        len: 0.25 * k,
        w: 0.105 * k,
        shape: v => (v < 0.45 ? 0.62 + v * 0.85 : (1 - v) / 0.55),
        thick: 0.045,
        color: f.color,
        tip: f.tip,
        bone: q.bone,
      });
    }
  },
  fin(S, c, f) {
    const a = c.spine(0.02),
      H = 0.24 * f.size,
      pts = [];
    for (let i = 0; i <= 20; i++) pts.push(c.spineAll(i / 20));
    void a;
    S.sheet({
      nu: 20,
      nv: 3,
      face: 0,
      outline: u => {
        const q = pts[Math.round(u * 20)],
          h = H * pow(sin(PI * min(1, u * 0.93 + 0.07)), 0.7) * (1 + 0.09 * cos(u * PI * 10));
        return {
          lead: v3.mad(q.p, q.n, -0.03),
          trail: v3.add(v3.mad(q.p, q.n, h), [0, 0, -h * 0.45]),
        };
      },
      color: f.color,
      tip: f.color,
      edge: f.tip,
      bones: pts.map(q => q.bone),
      spine: true,
    });
  },
  shell(S, c, f) {
    const m = v3.lerp(c.hips, c.chest, 0.5),
      k = lerp(0.9, 1, min(1, f.size)),
      T = c.ph.torso;
    S.layerStyle[1] = { kind: KIND.ROCK, color: f.color, bump: rockBump(4.2, 0.05), fine: 0.85 };
    S.ball(
      v3.add(m, v3.add(v3.mul(c.dorsal, T.waist * 0.42), [0, 0, 0])),
      [T.waist * T.wide * 1.22 * k, T.waist * 1.12 * f.size, (T.len * 0.5 + T.hip * 0.95) * k],
      { bone: 'hips', bone2: 'chest', layer: 1, k: 0.05, rx: -c.pitch },
    );
    c.rockTip = f.tip;
  },
  case(S, c, f) {
    const m = v3.lerp(c.hips, c.chest, 0.36),
      T = c.ph.torso,
      k = lerp(0.92, 1.04, min(1.2, f.size));
    S.layerStyle[1] = {
      kind: KIND.FLAT,
      color: f.color,
      bump: (x, y, z) =>
        (abs(x) < 0.035 ? 0.04 * (1 - abs(x) / 0.035) : 0) + 0.006 * sin(abs(x) * 58),
      fine: 0.8,
    };
    S.ball(
      v3.add(m, v3.mul(c.dorsal, T.waist * 0.32)),
      [T.waist * T.wide * 1.2 * k, T.waist * 1.02 * k, (T.len * 0.5 + T.hip) * k],
      { bone: 'hips', layer: 1, k: 0.05, rx: -c.pitch },
    );
  },
  crust(S, c, f) {
    S.layerStyle[1] = { kind: KIND.ROCK, color: f.color, bump: rockBump(6.5, 0.045), fine: 0.85 };
    c.rockTip = f.color;
    c.rockGlow = f.tip;
    const n = 4;
    for (let i = 0; i < n; i++) {
      const q = c.spine((i + 0.4) / n),
        r = 0.13 * f.size * (0.75 + 0.45 * sin((PI * (i + 0.5)) / n));
      S.ball(v3.mad(q.p, q.n, -r * 0.25), [r * 1.35, r, r * 1.1], {
        bone: q.bone,
        layer: 1,
        k: 0.06,
      });
    }
  },
  rocks(S, c, f) {
    if (S.layerStyle[1].bump == null)
      S.layerStyle[1] = { kind: KIND.ROCK, color: f.color, bump: rockBump(6, 0.03), fine: 0.85 };
    c.rockTip = c.rockTip ?? f.tip;
    both(s => {
      const j = c.joint.f ? c.joint.f[s] : v3.add(c.chest, [s * c.ph.torso.chest, 0.05, 0]);
      S.ball(v3.add(j, [s * 0.05, 0.075, -0.01]), [0.115 * f.size, 0.1 * f.size, 0.125 * f.size], {
        bone: c.joint.f ? 'fU' + (s < 0 ? 'L' : 'R') : 'chest',
        layer: 1,
        k: 0.04,
      });
    });
  },

  /* ----- tail tips ----- */
  flame(S, c, f) {
    const e = c.tailEnd,
      k = f.size;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * PI,
        up = [0, 1, 0];
      S.blade({
        base: v3.mad(e.p, e.d, -0.07),
        dir: v3.add(e.d, v3.mul(up, 0.55)),
        side: v3.add(v3.mul([1, 0, 0], cos(a)), v3.mul(v3.cross(e.d, [1, 0, 0]), sin(a))),
        len: 0.42 * k,
        w: 0.12 * k,
        shape: v => pow(sin(PI * pow(min(1, v * 0.96 + 0.04), 0.52)), 0.85),
        color: f.color,
        tip: f.tip,
        kind: KIND.FLAME,
        glow: 1,
        thick: 0.02,
        bone: e.bone,
        rows: 9,
        cols: 2,
      });
    }
    c.flames.push({ p: v3.mad(e.p, e.d, 0.12 * k), bone: e.bone, size: k });
  },
  fintail(S, c, f) {
    const e = c.tailEnd,
      k = f.size;
    both(s =>
      S.blade({
        base: v3.mad(e.p, e.d, -0.09),
        dir: v3.add(e.d, [0, s * 0.75, 0]),
        side: v3.cross([1, 0, 0], v3.add(e.d, [0, s * 0.75, 0])),
        len: 0.34 * k,
        w: 0.1 * k,
        shape: v =>
          (0.35 + 0.75 * pow(sin(PI * min(1, v * 0.88 + 0.05)), 0.8)) * (1 + 0.05 * sin(v * 22)),
        thick: 0.022,
        color: f.color,
        tip: f.tip,
        kind: KIND.WING,
        bone: e.bone,
        rows: 12,
      }),
    );
  },
  club(S, c, f) {
    const e = c.tailEnd,
      k = f.size;
    if (S.layerStyle[1].bump == null)
      S.layerStyle[1] = { kind: KIND.ROCK, color: f.color, bump: rockBump(6, 0.03), fine: 0.85 };
    S.ball(v3.mad(e.p, e.d, 0.05), [0.13 * k, 0.115 * k, 0.14 * k], {
      bone: e.bone,
      layer: 1,
      k: 0.04,
    });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2,
        d = v3.norm(v3.add([cos(a), sin(a), 0], v3.mul(e.d, 0.5)));
      S.tube(
        [0.06, 0.13, 0.19].map((t, j) => ({
          p: v3.mad(v3.mad(e.p, e.d, 0.05), d, t * k),
          r: [0.035, 0.028, 0.002][j] * k,
        })),
        { bone: e.bone, color: f.tip, seg: 5, facet: true, glow: 0.2 },
      );
    }
  },
  tuft(S, c, f) {
    const e = c.tailEnd,
      k = f.size;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2,
        s = v3.add(v3.mul([1, 0, 0], cos(a)), v3.mul(v3.cross(e.d, [1, 0, 0]), sin(a)));
      S.blade({
        base: v3.mad(e.p, e.d, -0.05),
        dir: v3.add(e.d, v3.mul(s, 0.45)),
        side: v3.cross(e.d, s),
        len: 0.24 * k,
        w: 0.06 * k,
        bend: -0.2,
        thick: 0.03,
        color: f.color,
        tip: f.tip,
        bone: e.bone,
      });
    }
  },
  leaftip(S, c, f) {
    const e = c.tailEnd,
      k = f.size;
    for (const [x, L] of [
      [0, 0.34],
      [0.8, 0.25],
      [-0.8, 0.25],
    ])
      S.blade({
        base: v3.mad(e.p, e.d, -0.06),
        dir: v3.add(e.d, [x, 0.25, 0]),
        side: [1, 0, x],
        len: L * k,
        w: 0.08 * k,
        cup: 0.3,
        thick: 0.02,
        color: f.color,
        tip: f.tip,
        bone: e.bone,
      });
  },
  bolttip(S, c, f) {
    const e = c.tailEnd,
      k = f.size,
      u = v3.norm(v3.add(e.d, [0, 0.8, 0])),
      s = v3.norm(v3.cross(u, [1, 0, 0]));
    S.tube(
      [
        [0, 0, 0.05],
        [0.13, 0.08, 0.05],
        [0.16, -0.03, 0.045],
        [0.34, 0.09, 0.034],
        [0.36, 0, 0.03],
        [0.54, 0.07, 0.002],
      ].map(([a, b, r]) => ({
        p: v3.add(v3.mad(e.p, u, a * k - 0.03), v3.mul(s, b * k)),
        r: r * k,
      })),
      { bone: e.bone, color: f.color, tip: f.tip, seg: 4, facet: true, glow: 0.6 },
    );
  },
  streamers(S, c, f) {
    const e = c.tailEnd,
      k = f.size;
    both(s =>
      S.blade({
        base: v3.mad(e.p, e.d, -0.05),
        dir: v3.add(e.d, [s * 0.32, 0.05, 0]),
        side: [1, 0, s * 0.3],
        len: 0.75 * k,
        w: 0.07 * k,
        shape: v => 0.28 + 0.72 * pow(max(0, sin(PI * min(1, pow(v, 3)))), 0.8) * 1 - v * 0.05,
        bend: 0.12,
        thick: 0.018,
        color: f.color,
        tip: f.tip,
        kind: KIND.WING,
        bone: e.bone,
        bone2: e.bone,
        rows: 12,
        cols: 2,
      }),
    );
  },
  crystaltip(S, c, f) {
    const e = c.tailEnd,
      k = f.size;
    for (const [x, y, L] of [
      [0, 0.2, 0.3],
      [0.6, 0, 0.2],
      [-0.6, 0, 0.2],
      [0, 0.9, 0.18],
    ]) {
      const d = v3.norm(v3.add(e.d, [x, y, 0]));
      S.tube(
        [
          { p: v3.mad(e.p, d, -0.05), r: 0.035 * k },
          { p: v3.mad(e.p, d, L * 0.6 * k), r: 0.044 * k },
          { p: v3.mad(e.p, d, L * k), r: 0.002 },
        ],
        { bone: e.bone, color: f.color, tip: f.tip, seg: 5, facet: true, glow: 0.35 },
      );
    }
  },

  /* ----- collars ----- */
  fur(S, c, f) {
    for (const [row, n, L] of [
      [0, 11, 0.2],
      [1, 9, 0.165],
    ])
      for (let i = 0; i < n; i++) {
        const a = ((i + row * 0.5) / n) * PI * 2,
          q = c.neckRing(a, row * 0.3),
          out = q.n,
          k = f.size * (0.8 + 0.35 * max(0, -out[1])) * c.fit;
        S.blade({
          base: v3.mad(q.p, out, -0.045),
          dir: v3.add(v3.mul(out, 0.62), v3.add(v3.mul(q.back, 0.75), [0, -0.12, 0])),
          side: v3.cross(q.back, out),
          len: L * 1.25 * k,
          w: 0.085 * k,
          shape: v => pow(1 - v, 0.62) * (0.7 + 0.8 * v),
          bend: 0.3,
          cup: -0.35,
          thick: 0.035,
          color: f.color,
          tip: f.tip,
          bone: 'chest',
          rows: 5,
          cols: 2,
        });
      }
  },
  petals(S, c, f) {
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2,
        q = c.neckRing(a, 0.1),
        k = f.size * c.fit;
      S.blade({
        base: v3.mad(q.p, q.n, -0.03),
        dir: v3.add(v3.mul(q.n, 1), v3.mul(q.back, 0.35)),
        side: v3.cross(q.back, q.n),
        len: 0.24 * k,
        w: 0.09 * k,
        shape: v => pow(sin(PI * min(1, v * 0.82 + 0.14)), 0.6),
        bend: 0.3,
        cup: -0.3,
        thick: 0.02,
        color: f.color,
        tip: f.tip,
        bone: 'chest',
      });
    }
  },
  flamemane(S, c, f) {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = lerp(-1.9, 1.9, i / (n - 1)) + PI / 2,
        q = c.neckRing(a, 0),
        k = f.size * c.fit;
      S.blade({
        base: v3.mad(q.p, q.n, -0.03),
        dir: v3.add(v3.mul(q.n, 0.8), v3.add(v3.mul(q.back, 0.9), [0, 0.35, 0])),
        side: v3.cross(q.back, q.n),
        len: 0.32 * k,
        w: 0.075 * k,
        shape: v => pow(sin(PI * pow(min(1, v * 0.97 + 0.03), 0.55)), 0.9),
        color: f.color,
        tip: f.tip,
        kind: KIND.FLAME,
        glow: 1,
        thick: 0.02,
        bone: 'chest',
        rows: 7,
        cols: 2,
      });
    }
  },

  /* ----- wings ----- */
  moth(S, c, f) {
    both(s => {
      const w = c.wing(s, 0.42 * f.size),
        k = f.size,
        z = w.z;
      c.spot = f.spot;
      const leaf = (span, chord, up, back, name) =>
        S.sheet({
          nu: 16,
          nv: 6,
          bone: w.a,
          bone2: w.b,
          color: f.color,
          tip: f.tip,
          spot: f.spot,
          name,
          outline: u => {
            const x = s * (0.05 + span * k * sin((u * PI) / 2)),
              y = w.y + up * k * u + 0.05 * sin(u * PI);
            const lead = [x, y, z + (0.12 - back * u * 1.1 + 0.16 * sin(u * PI)) * k];
            const d =
              chord *
              k *
              pow(sin(PI * min(1, 0.16 + u * 0.8)), 0.62) *
              (1 + 0.035 * cos(u * PI * 7));
            return { lead, trail: [x * (1 - 0.05 * u), y - 0.04 * k, lead[2] - d] };
          },
        });
      leaf(1.0, 0.7, 0.62, 0.0, 'upper');
      leaf(0.66, 0.62, 0.02, 0.5, 'lower');
    });
  },
  feather(S, c, f) {
    both(s => {
      const w = c.wing(s, 0.34 * f.size),
        k = f.size;
      for (const [row, n, L, W] of [
        [0, 7, 0.62, 0.062],
        [1, 5, 0.36, 0.06],
      ])
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1),
            a = lerp(0.15, 1.25, t),
            b = [
              s * lerp(0.42, 0.06, t) * k,
              w.y + lerp(0.2, 0.0, t) * k + row * 0.02,
              w.z - row * 0.0,
            ];
          S.blade({
            base: b,
            dir: [s * cos(a), 0.5 - t * 0.35, -sin(a)],
            side: [s * sin(a), 0, cos(a)],
            len: L * k * lerp(1, 0.7, t),
            w: W * k,
            shape: v => pow(sin(PI * min(1, v * 0.86 + 0.12)), 0.5),
            bend: -0.1,
            thick: 0.02,
            color: f.color,
            tip: row ? f.color : f.tip,
            bone: t < 0.5 ? w.b : w.a,
            rows: 5,
            cols: 2,
          });
        }
      S.tube(
        [
          { p: [s * 0.04, w.y, w.z], r: 0.045 * k },
          { p: [s * 0.24 * k, w.y + 0.1 * k, w.z + 0.03], r: 0.038 * k },
          { p: [s * 0.44 * k, w.y + 0.2 * k, w.z], r: 0.02 * k },
        ],
        { bone: w.a, bone2: w.b, color: f.color, seg: 6 },
      );
    });
  },
  finwing(S, c, f) {
    both(s => {
      const w = c.wing(s, 0.3 * f.size),
        k = f.size;
      S.sheet({
        nu: 9,
        nv: 6,
        bone: w.a,
        bone2: w.b,
        color: f.color,
        tip: f.tip,
        outline: u => {
          const a = lerp(0.1, 1.45, 0) + u * 0.0,
            x = s * (0.05 + 0.72 * k * u),
            d = 0.42 * k * pow(sin(PI * min(1, 0.2 + u * 0.78)), 0.7) * (1 + 0.12 * cos(u * 28));
          void a;
          return {
            lead: [x, w.y + 0.2 * k * u, w.z - 0.16 * k * u * u],
            trail: [x * 0.92, w.y + 0.06 * k * u, w.z - 0.16 * k * u * u - d],
          };
        },
      });
    });
  },
  leafwing(S, c, f) {
    both(s => {
      const w = c.wing(s, 0.3 * f.size),
        k = f.size;
      for (const [a, L] of [
        [0.15, 0.74],
        [0.85, 0.52],
      ])
        S.blade({
          base: [s * 0.05, w.y, w.z],
          dir: [s * cos(a), 0.45 - a * 0.4, -sin(a)],
          side: [s * sin(a), 0, cos(a)],
          len: L * k,
          w: 0.17 * k,
          cup: 0.3,
          bend: -0.15,
          thick: 0.022,
          color: f.color,
          tip: f.tip,
          bone: w.a,
          bone2: w.b,
          rows: 8,
          kind: KIND.WING,
        });
    });
  },

  /* ----- face ----- */
  whisker(S, c, f) {
    both(s => {
      const p = c.onSnout([s * 0.8, 0.12, 0.45]),
        k = f.size,
        b = c.feeler(s * 2, p),
        pts = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        pts.push({
          p: v3.add(p, [
            s * k * (0.07 * t + 0.15 * sin(t * 2.3)),
            k * (0.1 * sin(t * 4.2) - 0.2 * t * t),
            k * (0.05 * sin(t * 3) - 0.34 * pow(t, 1.3)),
          ]),
          r: 0.0125 * k * (1 - t * 0.72),
        });
      }
      S.tube(pts, { bone: b, color: f.color, tip: f.tip, seg: 5 });
    });
  },
  tusk(S, c, f) {
    both(s => {
      const p = c.onSnout([s * 0.75, -0.55, 0.35]),
        k = f.size;
      S.tube(
        [0, 0.5, 1].map(t => ({
          p: v3.add(p, [s * 0.05 * t * k, 0.17 * t * t * k - 0.02, 0.1 * t * k]),
          r: 0.03 * k * (1 - t * 0.9),
        })),
        { bone: 'jaw', color: f.color, tip: f.tip, seg: 6 },
      );
    });
  },
  mandible(S, c, f) {
    both(s => {
      const p = c.onSnout([s * 0.8, -0.3, 0.6]),
        k = f.size,
        pts = [];
      for (let i = 0; i <= 5; i++) {
        const t = i / 5;
        pts.push({
          p: v3.add(p, [s * k * 0.12 * sin(t * PI) - s * 0.03 * t, -0.02, 0.2 * k * t]),
          r: 0.032 * k * (1 - t * 0.85),
        });
      }
      S.tube(pts, { bone: 'jaw', color: f.color, tip: f.tip, seg: 6 });
    });
  },
  tufts(S, c, f) {
    both(s => {
      for (let i = 0; i < 3; i++) {
        const q = c.onHead([s, -0.15 - i * 0.22, 0.05]);
        S.blade({
          base: v3.mad(q.p, q.n, -0.035),
          dir: [s, -0.05 - i * 0.35, -0.55],
          side: [0, 1, 0],
          len: (0.2 - i * 0.03) * f.size,
          w: 0.055 * f.size,
          shape: v => pow(1 - v, 0.7),
          thick: 0.03,
          bend: 0.1,
          color: f.color,
          tip: f.tip,
          bone: 'head',
        });
      }
    });
  },
};
// friendlier slot-specific names map to the functions above
const ALIAS = {
  'tailtip:fin': 'fintail',
  'tailtip:leaf': 'leaftip',
  'tailtip:bolt': 'bolttip',
  'tailtip:crystal': 'crystaltip',
  'wings:fin': 'finwing',
  'wings:leaf': 'leafwing',
  'ruff:flame': 'flamemane',
};
export const featureFn = f => FEATURES[ALIAS[f.slot + ':' + f.type] || f.type];

/* ============================== BODY PLAN ============================== */

export function buildBody(ph, features, seed = 1, cell = 0.04) {
  const S = new Sculpt(),
    T = ph.torso,
    N = ph.neck,
    H = ph.head,
    L = ph.legs,
    Q = ph.snout,
    TL = ph.tail;
  const on = l => l && l.on > 0.5;
  const insect = L.kind === 'insect',
    reach = l => l.len * (insect ? 0.8 : 1 - 0.35 * l.splay) + l.foot * 0.55;
  const hover = ph.hover || 0;
  const hipY =
    max(on(L.h) ? reach(L.h) + (insect ? T.hip * 0.25 : 0) : 0, T.hip * (on(L.h) ? 0.9 : 0.98)) +
    hover;
  const upright = T.rise > 0.3;
  const hips = [0, hipY, -T.len * 0.5 * cos(T.rise)];
  let chest = v3.add(hips, [0, sin(T.rise) * T.len, cos(T.rise) * T.len]);
  if (!upright && on(L.f) && !hover)
    chest[1] =
      max(reach(L.f) + (insect ? T.chest * 0.3 : 0), T.chest * 0.9) + sin(T.rise) * T.len * 0.5;
  const axis = v3.norm(v3.sub(chest, hips)),
    pitch = Math.atan2(axis[1], axis[2]);
  const dorsal = [0, cos(pitch), -sin(pitch)],
    ventral = v3.mul(dorsal, -1);
  const mid = v3.lerp(hips, chest, 0.5);

  S.bone('root', null, [0, 0, 0]);
  S.bone('hips', 'root', hips);
  S.bone('chest', 'hips', mid);

  // torso
  S.limb(hips, mid, T.hip, T.waist, {
    bone: 'hips',
    bone2: 'chest',
    k: 0.16,
    belly: ventral,
    wide: T.wide,
  });
  S.limb(mid, chest, T.waist, T.chest, { bone: 'chest', k: 0.16, belly: ventral, wide: T.wide });

  // neck and head
  const nd = [0, sin(N.lift), cos(N.lift)];
  const nb = v3.add(chest, v3.add(v3.mul(dorsal, T.chest * 0.28), v3.mul(axis, T.chest * 0.34)));
  const headC = v3.mad(nb, nd, N.len + H.r * 0.72);
  S.bone('neck', 'chest', nb);
  S.bone('head', 'neck', v3.mad(nb, nd, N.len + H.r * 0.12));
  S.limb(nb, headC, N.r * 1.08, N.r * 0.95, {
    bone: 'neck',
    bone2: 'head',
    k: 0.12,
    belly: v3.norm([0, -nd[2], nd[1]]),
  });
  const hr = [H.r * H.wide, H.r * H.tall, H.r * H.long];
  S.ball(headC, hr, { bone: 'head', k: 0.09, belly: [0, -0.9, 0.12] });
  const s0 = v3.add(headC, [0, -Q.drop * 0.55, hr[2] * 0.42]),
    s1 = v3.add(headC, [0, -Q.drop, hr[2] * 0.78 + Q.len]);
  S.limb(s0, s1, Q.r * 1.3, Q.r * 0.82, {
    bone: 'head',
    k: 0.07,
    belly: [0, -0.95, 0.42],
    wide: Q.wide,
  });
  if (ph.cheek > 0.02)
    both(s =>
      S.ball(v3.add(headC, [s * hr[0] * 0.6, -hr[1] * 0.34, hr[2] * 0.36]), ph.cheek, {
        bone: 'head',
        k: 0.08,
        belly: [0, -0.75, 0.5],
      }),
    );

  // lower jaw: its own layer, so the mouth is a real seam that can open
  const J = ph.jaw,
    jp = v3.add(headC, [0, -hr[1] * 0.42, hr[2] * 0.12]);
  S.bone('jaw', 'head', jp);
  const j0 = v3.add(jp, [0, -0.012, 0]),
    j1 = v3.add(s1, [0, -Q.r * 0.62, -Q.r * 0.3]);
  S.limb(j0, j1, J.r * 1.12, J.r * 0.72, {
    bone: 'jaw',
    layer: 2,
    k: 0.03,
    belly: [0, -1, 0.3],
    wide: Q.wide * 1.02,
  });
  S.limb(
    v3.lerp(j0, j1, 0.2),
    v3.add(v3.lerp(j0, j1, 0.86), [0, J.r * 0.2, 0]),
    J.r * 0.72,
    J.r * 0.5,
    { bone: 'head', layer: 2, k: 0.01, belly: [0, 0, 0], tag: { dark: 1 }, wide: Q.wide * 0.94 },
  );

  // legs
  const feet = [],
    joint = {};
  const placeLeg = (key, l, base, r, parent, bendDir) => {
    joint[key] = {};
    both(s => {
      const sd = s < 0 ? 'L' : 'R',
        ground = hover && !upright ? hover : hover ? base[1] - reach(l) : 0;
      const arm = key === 'f' && upright;
      const jx = s * r * T.wide * (insect ? 0.62 : 0.6 + 0.25 * l.splay),
        J0 = [
          jx,
          base[1] - (insect ? 0.02 : arm ? -r * 0.12 : r * 0.3),
          base[2] + (arm ? r * 0.3 : 0),
        ];
      let foot, knee;
      const zoff = insect ? (key === 'f' ? 0.2 : key === 'h' ? -0.22 : 0) : 0;
      if (arm) {
        const hang = min(l.len, J0[1] - ground - l.foot * 0.6);
        foot = [jx + s * l.len * (0.12 + 0.35 * l.splay), J0[1] - hang * 0.9, J0[2] + l.len * 0.28];
        knee = v3.add(v3.lerp(J0, foot, 0.5), [s * 0.05 * (1 + l.splay), 0, -0.07]);
      } else {
        foot = [
          jx + s * l.len * (insect ? 0.85 : 0.75 * l.splay),
          ground + l.foot * 0.55,
          J0[2] + zoff + (insect ? 0 : 0.02),
        ];
        knee = insect
          ? v3.add(v3.lerp(J0, foot, 0.5), [s * 0.02, l.len * 0.42, zoff * 0.2])
          : v3.add(v3.lerp(J0, foot, 0.5), [
              s * 0.04 * l.splay,
              0.02 + 0.12 * l.splay * l.len,
              bendDir * l.len * 0.13,
            ]);
      }
      joint[key][s] = J0;
      const u = S.bone(key + 'U' + sd, parent, J0),
        lo = S.bone(key + 'L' + sd, key + 'U' + sd, knee),
        ft = S.bone(key + 'F' + sd, key + 'L' + sd, foot);
      void u;
      void lo;
      void ft;
      // a coarse sculpt (the crowds of Giants mode) would lose the thinnest legs, so it gets thicker ones
      const least = insect && cell > 0.06 ? cell * 0.74 : 0;
      const thin = insect ? 0.62 : L.kind === 'hoof' ? 0.5 : 0.72,
        kk = insect ? 0.035 : 0.06,
        sock = { accent: L.sock > 0.5 ? 1 : 0, dark: insect ? 1 : 0 };
      S.limb(
        J0,
        knee,
        max(least, l.r * (insect ? 1 : 1.12)),
        max(least, l.r * (insect ? 0.8 : 0.82)),
        {
          bone: key + 'U' + sd,
          bone2: key + 'L' + sd,
          k: kk,
          w0: 0.75,
          w1: 1.1,
          belly: insect ? null : v3.mul([-s, 0, 0], 0.6),
          tag: insect ? { dark: 0.8 } : null,
        },
      );
      if (L.kind === 'hoof') {
        S.limb(knee, foot, l.r * 0.78, l.r * thin, {
          bone: key + 'L' + sd,
          bone2: key + 'F' + sd,
          k: 0.04,
          w0: 0.8,
          w1: 1.1,
          tag: sock,
        });
        S.limb(
          v3.add(foot, [0, 0.01, 0]),
          v3.add(foot, [0, -l.foot * 0.36, l.foot * 0.22]),
          l.r * 0.55,
          l.foot * 0.95,
          { bone: key + 'F' + sd, k: 0.02, tag: { dark: 1 } },
        );
      } else if (insect) {
        S.limb(knee, foot, max(least, l.r * 0.8), max(least, l.r * 0.42), {
          bone: key + 'L' + sd,
          k: 0.03,
          tag: { dark: 1 },
        });
        S.tube(
          [
            { p: v3.add(foot, [0, 0.02, 0]), r: 0.022 },
            { p: v3.add(foot, [s * 0.04, -l.foot * 0.5, 0.03]), r: 0.004 },
          ],
          { bone: key + 'L' + sd, color: ph.colors.accent, seg: 5 },
        );
      } else {
        S.limb(knee, foot, l.r * 0.84, l.r * thin, {
          bone: key + 'L' + sd,
          bone2: key + 'F' + sd,
          k: 0.045,
          w0: 0.8,
          w1: 1.15,
          tag: sock,
        });
        if (L.kind !== 'nub') {
          const f0 = l.foot,
            fc = v3.add(foot, [0, arm ? -f0 * 0.25 : f0 * 0.05, f0 * 0.32]);
          S.ball(fc, [f0 * 0.95, f0 * (arm ? 0.95 : 0.66), f0 * 1.12], {
            bone: key + 'F' + sd,
            k: 0.045,
            tag: sock,
          });
          for (const t of [-1, 0, 1])
            S.ball(
              v3.add(fc, [
                t * f0 * 0.56,
                arm ? -f0 * 0.62 : -f0 * 0.18,
                f0 * (arm ? 0.5 : 0.92 - abs(t) * 0.16),
              ]),
              f0 * (L.kind === 'column' ? 0.36 : 0.4),
              { bone: key + 'F' + sd, k: 0.022, tag: L.kind === 'column' ? { accent: 1 } : sock },
            );
        }
      }
      feet.push({ key, s, arm, len: l.len, bone: key + 'U' + sd });
    });
  };
  if (on(L.h)) placeLeg('h', L.h, hips, T.hip, 'hips', upright ? 1 : 0.6);
  if (on(L.m)) placeLeg('m', L.m, mid, T.waist, 'chest', 0);
  if (on(L.f)) placeLeg('f', L.f, chest, T.chest, 'chest', -0.5);

  // tail
  const tailPts = [],
    tailR = [];
  let tailEnd;
  const tb = v3.add(hips, v3.add(v3.mul(axis, -T.hip * 0.62), v3.mul(dorsal, T.hip * 0.16)));
  if (TL.on > 0.5) {
    const n = 4;
    let a = TL.lift - pitch * (upright ? 0.55 : 0.2),
      p = tb,
      parent = 'hips';
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      tailPts.push(p);
      tailR.push(
        max(
          0.018,
          TL.r * lerp(1, TL.end, t) + TL.bush * pow(sin(PI * min(1, t * 0.86 + 0.06)), 1.2),
        ),
      );
      if (i < n) {
        S.bone('tail' + (i + 1), parent, p);
        parent = 'tail' + (i + 1);
      }
      const st = TL.len / n;
      p = v3.add(p, [0, sin(a) * st, -cos(a) * st]);
      const floor = (tailR[i] || 0.05) * 0.9;
      if (p[1] < floor) p[1] = floor;
      a += TL.curl;
    }
    for (let i = 0; i < n; i++)
      S.limb(tailPts[i], tailPts[i + 1], tailR[i], tailR[i + 1], {
        bone: 'tail' + (i + 1),
        bone2: 'tail' + min(n, i + 2),
        k: 0.07,
        w0: 0.5,
        w1: 1.1,
        belly: v3.mul(dorsal, -0.8),
      });
    tailEnd = { p: tailPts[n], d: v3.norm(v3.sub(tailPts[n], tailPts[n - 1])), bone: 'tail4' };
  } else tailEnd = { p: tb, d: v3.norm([0, 0.15, -1]), bone: 'hips' };

  // landmarks the features hang on
  const c = {
    S,
    ph,
    seed,
    hips,
    mid,
    chest,
    headC,
    axis,
    dorsal,
    pitch,
    joint,
    tailEnd,
    vents: [],
    flames: [],
    earId: {},
    wings: 0,
    rockTip: null,
    rockGlow: null,
    fit: (T.chest + N.r) / 0.36,
    onHead: d => S.surface(headC, d),
    onSnout: d => S.surface(v3.lerp(s0, s1, 0.7), d).p,
    ear: (s, p) => {
      const b = 'ear' + (s < 0 ? 'L' : 'R');
      if (S.boneId[b] == null) S.bone(b, 'head', p);
      return (c.earId[s] = b);
    },
    feeler: (s, p) => {
      const b = 'feel' + s;
      if (S.boneId[b] == null) S.bone(b, 'head', p);
      return b;
    },
    wing: (s, x) => {
      const y = v3.lerp(hips, chest, upright ? 0.72 : 0.78),
        at = v3.mad(y, dorsal, T.chest * 0.62),
        n = c.wings++ >> 1,
        a = 'wA' + (s < 0 ? 'L' : 'R') + (n || ''),
        b = 'wB' + (s < 0 ? 'L' : 'R') + (n || '');
      S.bone(a, 'chest', [s * 0.05, at[1], at[2]]);
      S.bone(b, a, [s * (0.05 + x), at[1] + x * 0.35, at[2]]);
      return { a, b, y: at[1], z: at[2] };
    },
    /* a point on the back: t 0 = shoulders, 1 = rump; off = sideways lean */
    spine: (t, off = 0, rock = 0) => {
      const p = v3.lerp(v3.mad(chest, axis, -T.chest * 0.15), v3.mad(hips, axis, T.hip * 0.1), t),
        d = v3.norm(v3.add(dorsal, [off, 0, 0]));
      let q = S.surface(p, d);
      if (rock && S.layers[1].length) {
        const r = S.surface(p, d, 1);
        if (v3.dot(v3.sub(r.p, q.p), d) > 0) q = r;
      }
      return { ...q, bone: t < 0.5 ? 'chest' : 'hips' };
    },
    /* the back line continued along the tail */
    spineAll: t => {
      const cut = TL.on > 0.5 && TL.len > 0.4 ? 0.5 : 1;
      if (t <= cut) return c.spine(t / cut);
      const u = ((t - cut) / (1 - cut)) * 3.4,
        i = min(3, Math.floor(u)),
        k = u - i,
        p = v3.lerp(tailPts[i], tailPts[i + 1], k),
        dd = v3.norm(v3.sub(tailPts[i + 1], tailPts[i])),
        n = v3.norm([0, -dd[2], dd[1]]);
      return { p: v3.mad(p, n, lerp(tailR[i], tailR[i + 1], k)), n, bone: 'tail' + (i + 1) };
    },
    /* a ring around the base of the neck; a = angle, 90deg = top */
    neckRing: (a, back) => {
      const d = v3.norm(v3.lerp(axis, nd, 0.5)),
        u = v3.norm(v3.sub([0, 1, 0], v3.mul(d, d[1]))),
        o = v3.mad(v3.lerp(nb, headC, 0.12), d, -back * 0.3);
      const q = S.surface(o, v3.add(v3.mul([1, 0, 0], cos(a)), v3.mul(u, sin(a))));
      return { ...q, back: v3.mul(d, -1) };
    },
  };

  // rock layers first: crystals and spikes sit on top of them
  const order = f => (['shell', 'case', 'crust', 'rocks', 'club'].includes(f.type) ? 0 : 1);
  for (const f of [...features].sort((a, b) => order(a) - order(b))) {
    const fn = featureFn(f);
    if (fn) fn(S, c, f);
  }

  // eyes sit on the finished head
  const E = ph.eye,
    eyeAt = [];
  for (let i = 0; i < max(1, Math.round(E.pairs)); i++)
    both(s => {
      const side = E.side + i * 0.34,
        up = E.up + i * 0.42,
        r = E.r * (i ? 0.55 : 1);
      const q = S.surface(v3.add(headC, [0, 0, hr[2] * 0.1]), [s * sin(side), up, cos(side)]);
      const n = v3.norm(v3.add(q.n, [0, 0.02, 0.22]));
      S.eye(q.p, n, r, { bone: 'head', side: s, tall: E.tall });
      if (!i) eyeAt.push(q.p);
    });
  if (Q.nose > 0.5) {
    const p = S.surface(v3.lerp(s0, s1, 0.8), [0, 0.42, 1]);
    S.bead(p.p, [Q.r * 0.36, Q.r * 0.26, Q.r * 0.24], {
      bone: 'head',
      color: ph.colors.dark,
      rows: 4,
      seg: 8,
    });
  }

  const mesh = S.build(cell);
  let top = 0,
    rad = 0;
  for (let i = 0; i < mesh.nv; i++) {
    top = max(top, mesh.pos[i * 3 + 1]);
    rad = max(rad, Math.hypot(mesh.pos[i * 3], mesh.pos[i * 3 + 2]));
  }
  return {
    ...mesh,
    boneId: S.boneId,
    meta: {
      hover,
      upright,
      insect,
      pitch,
      hipY,
      legLen: on(L.h) ? L.h.len : 0.3,
      feet,
      tailN: TL.on > 0.5 ? 4 : 0,
      wingPairs: c.wings >> 1,
      headC,
      mouth: s1,
      top,
      radius: min(rad, 1.2),
      bodyR: max(T.hip, T.chest) * T.wide,
      center: v3.lerp(mid, headC, 0.3),
      vents: c.vents,
      flames: c.flames,
      tailEnd: tailEnd.p,
      rockTip: c.rockTip,
      rockGlow: c.rockGlow,
      spot: c.spot,
      serpent: !on(L.h) && !on(L.f),
    },
  };
}
