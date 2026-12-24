// PROPS — trees, rocks, huts and ruins, sculpted from the same clay as the kin.
import * as THREE from '../three.js';
import { Sculpt, v3, KIND } from '../kin/sculpt.js';
import { cells, rng } from '../kin/body.js';
const { sin, cos, PI, max, min, abs, pow, hypot } = Math;

/* Bake a sculpt into a plain geometry. leaf: 0 solid, 1 foliage, 2 glows. */
export function bake(S, cell, o = {}) {
  const b = S.build(cell),
    g = new THREE.BufferGeometry(),
    col = new Float32Array(b.nv * 3),
    leaf = new Float32Array(b.nv);
  for (let i = 0; i < b.nv; i++) {
    const k = b.info[i * 4],
      ao = b.info[i * 4 + 3],
      a = 0.42 + 0.58 * ao,
      L = k === KIND.WING ? 1 : k === KIND.GLOW ? 2 : 0;
    leaf[i] = L;
    const up = L === 1 ? 0.72 + 0.34 * (b.nor[i * 3 + 1] * 0.5 + 0.5) : 1,
      foot = o.ground ? min(1, 0.55 + b.pos[i * 3 + 1] * o.ground) : 1;
    for (let c = 0; c < 3; c++)
      col[i * 3 + c] =
        b.col[i * 3 + c] * (L === 2 ? 1 : (a + (1 - a) * (c === 2 ? 0.25 : 0)) * up * foot);
  }
  g.setAttribute('position', new THREE.BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(b.nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aLeaf', new THREE.BufferAttribute(leaf, 1));
  g.setIndex(new THREE.BufferAttribute(b.nv > 65535 ? b.idx : new Uint16Array(b.idx), 1));
  g.computeBoundingSphere();
  return g;
}
const start = (wood, leaf) => {
  const S = new Sculpt();
  S.bone('b', null, [0, 0, 0]);
  S.layerStyle[0] = { kind: KIND.FLAT, color: wood };
  S.layerStyle[1] = { kind: KIND.WING, color: leaf ?? 0xffffff };
  S.layerStyle[2] = { kind: KIND.GLOW, color: 0xffd27a };
  return S;
};
const B = { bone: 'b' };
const lump = (f, d) => (x, y, z) =>
  d *
  (sin(x * f + 1.3) * sin(y * f * 1.1 + 0.4) * sin(z * f * 0.93 + 2.1) +
    0.5 * sin(x * f * 2.1) * sin(z * f * 2.3 + 1) * sin(y * f * 1.9));

export const PROTO = {
  /* old crooked tree with root toes and cloud-like crowns */
  crook(q) {
    const S = start(0x6a5248),
      R = rng(3);
    S.layerStyle[1].bump = lump(2.4, 0.16);
    const p = [
      [0, 0.1, 0],
      [0.25, 1.9, 0.1],
      [-0.18, 3.7, -0.1],
      [0.3, 5.4, 0.1],
    ];
    for (let i = 0; i < 3; i++)
      S.limb(p[i], p[i + 1], 0.62 - i * 0.13, 0.5 - i * 0.12, { ...B, k: 0.4 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2 + 0.4;
      S.limb([cos(a) * 0.2, 0.55, sin(a) * 0.2], [cos(a) * 1.15, -0.1, sin(a) * 1.15], 0.34, 0.13, {
        ...B,
        k: 0.35,
      });
    }
    const crowns = [
      [0.4, 6.2, 0.1, 2.0],
      [-1.5, 5.4, 0.6, 1.4],
      [1.9, 5.3, -0.5, 1.35],
      [0.1, 5.5, -1.5, 1.35],
      [0.5, 5.2, 1.5, 1.2],
      [-0.3, 7.3, 0, 1.3],
    ];
    for (const [x, y, z, r] of crowns) {
      S.limb([0, 3.9, 0], [x * 0.8, y - 0.3, z * 0.8], 0.24, 0.1, { ...B, k: 0.3 });
      S.ball([x, y, z], [r, r * 0.74, r], { ...B, layer: 1, k: 0.5 });
    }
    void R;
    return bake(S, q ? 0.24 : 0.44, { ground: 0.3 });
  },
  /* tall spindle: stacked skirts */
  spindle(q) {
    const S = start(0x5b4a4a);
    S.layerStyle[1].bump = lump(2.8, 0.13);
    S.limb([0, 0, 0], [0.1, 8.6, 0], 0.36, 0.1, { ...B, k: 0.2 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2;
      S.limb([0, 0.4, 0], [cos(a) * 0.8, -0.1, sin(a) * 0.8], 0.22, 0.09, { ...B, k: 0.25 });
    }
    for (let i = 0; i < 5; i++) {
      const y = 3 + i * 1.35,
        r = 1.75 - i * 0.29;
      S.limb([0.05 * i, y - 0.25, 0], [0.05 * i, y + 1.25, 0], r, r * 0.2, {
        ...B,
        layer: 1,
        k: 0.2,
      });
    }
    return bake(S, q ? 0.25 : 0.46, { ground: 0.3 });
  },
  /* flat-topped parasol for the windy rise */
  parasol(q) {
    const S = start(0x7a6450);
    S.layerStyle[1].bump = lump(2.2, 0.13);
    S.limb([0, 0, 0], [0.5, 2.4, 0.1], 0.34, 0.24, { ...B, k: 0.3 });
    S.limb([0.5, 2.4, 0.1], [-0.1, 5.1, 0], 0.24, 0.17, { ...B, k: 0.3 });
    for (const [x, z] of [
      [1.6, 0.4],
      [-1.5, 0.7],
      [0.2, -1.6],
      [-0.3, 1.5],
    ])
      S.limb([0.05, 4.2, 0], [x, 5.6, z], 0.15, 0.07, { ...B, k: 0.2 });
    for (const [x, y, z, r] of [
      [0, 6, 0, 2.3],
      [1.7, 5.7, 0.5, 1.4],
      [-1.6, 5.8, 0.6, 1.4],
      [0.2, 5.7, -1.7, 1.3],
    ])
      S.ball([x, y, z], [r, r * 0.34, r], { ...B, layer: 1, k: 0.5 });
    return bake(S, q ? 0.24 : 0.44, { ground: 0.3 });
  },
  /* weeping tree for the pools */
  weeper(q) {
    const S = start(0x4f5a5c),
      R = rng(8);
    S.layerStyle[1].bump = lump(3, 0.1);
    S.limb([0, 0, 0], [-0.3, 2.6, 0], 0.5, 0.36, { ...B, k: 0.3 });
    S.limb([-0.3, 2.6, 0], [0.3, 4.6, 0], 0.36, 0.22, { ...B, k: 0.3 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2;
      S.limb([0, 0.5, 0], [cos(a) * 1.0, -0.1, sin(a) * 1.0], 0.28, 0.1, { ...B, k: 0.3 });
    }
    S.ball([0.2, 5.1, 0], [1.9, 1.1, 1.9], { ...B, layer: 1, k: 0.5 });
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * PI * 2,
        r = 1.75 + 0.25 * R(),
        L = 1.4 + 1.5 * R();
      S.limb(
        [0.2 + cos(a) * r * 0.85, 4.95, sin(a) * r * 0.85],
        [0.2 + cos(a) * r * 1.12, 4.7 - L, sin(a) * r * 1.12],
        0.46,
        0.14,
        { ...B, layer: 1, k: 0.25 },
      );
    }
    return bake(S, q ? 0.22 : 0.42, { ground: 0.3 });
  },
  /* burnt snag with ember veins */
  snag(q) {
    const S = start(0x352a30);
    S.layerStyle[0].bump = (x, y, z) => {
      const e = cells(x * 1.5, y * 0.8, z * 1.5);
      return e < 0.12 ? 0.05 : 0;
    };
    S.limb([0, 0, 0], [0.3, 2.2, 0.1], 0.5, 0.36, { ...B, k: 0.3 });
    S.limb([0.3, 2.2, 0.1], [-0.2, 4.6, -0.1], 0.36, 0.14, { ...B, k: 0.3 });
    S.limb([0.3, 2.4, 0.1], [1.5, 4.2, 0.4], 0.22, 0.07, { ...B, k: 0.2 });
    S.limb([0.05, 3.4, 0], [-1.2, 4.7, 0.3], 0.18, 0.05, { ...B, k: 0.2 });
    S.limb([1.1, 3.6, 0.3], [1.3, 4.9, -0.4], 0.09, 0.03, { ...B, k: 0.1 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2 + 1;
      S.limb([0, 0.45, 0], [cos(a) * 1.0, -0.1, sin(a) * 1.0], 0.28, 0.09, { ...B, k: 0.3 });
    }
    S.layerStyle[2].color = 0xff7a2e;
    S.limb([0.1, 0.6, 0.1], [0.32, 2.6, 0.12], 0.44, 0.3, { ...B, layer: 2, k: 0.02 });
    return bake(S, q ? 0.17 : 0.34);
  },
  rock(q) {
    const S = start(0x85807e),
      Rr = rng(5);
    S.layerStyle[0].bump = (x, y, z) => {
      const e = cells(x * 1.1, y * 1.3, z * 1.1);
      return e < 0.14 ? 0.07 * (1 - e / 0.14) : 0;
    };
    for (const [x, y, z, r] of [
      [0, 0.35, 0, 0.95],
      [0.75, 0.2, 0.3, 0.62],
      [-0.6, 0.25, 0.4, 0.55],
    ])
      S.ball([x, y, z], [r, r * 0.78, r * 0.9], { ...B, k: 0.12, rz: Rr() - 0.5 });
    return bake(S, q ? 0.13 : 0.3, { ground: 0.6 });
  },
  /* standing stone with a carved, glowing spiral */
  menhir(q) {
    const S = start(0x8c857c);
    S.layerStyle[0].bump = (x, y, z) => {
      const e = cells(x * 0.9 + 4, y * 0.8, z * 0.9);
      return e < 0.1 ? 0.05 : 0;
    };
    S.limb([0, -0.2, 0], [0.12, 2.9, 0.02], 0.62, 0.42, { ...B, k: 0.2, wide: 1.05 });
    S.ball([0.35, 0.1, 0.4], [0.5, 0.35, 0.5], { ...B, k: 0.15 });
    S.ball([-0.5, 0.05, -0.2], [0.55, 0.35, 0.5], { ...B, k: 0.15 });
    const pts = [];
    for (let i = 0; i <= 22; i++) {
      const t = i / 22,
        a = t * PI * 4.4,
        r = 0.27 * (1 - t * 0.85);
      const o = S.surface([0.07, 1.9 + sin(a) * r, 0], [cos(a) * r * 1.0, 0, 1]);
      pts.push({
        p: v3.mad([0.07 + cos(a) * r, 1.9 + sin(a) * r, o.p[2]], [0, 0, 1], 0.005),
        r: 0.034,
      });
    }
    S.tube(pts, { bone: 'b', color: 0xffc25a, seg: 5, kind: KIND.GLOW });
    return bake(S, q ? 0.13 : 0.3, { ground: 0.5 });
  },
  bush() {
    const S = start(0x5b4a40);
    S.layerStyle[1].bump = lump(4.5, 0.09);
    for (const [x, y, z, r] of [
      [0, 0.4, 0, 0.7],
      [0.62, 0.3, 0.15, 0.5],
      [-0.55, 0.32, 0.25, 0.52],
      [0.05, 0.28, -0.55, 0.5],
    ])
      S.ball([x, y, z], [r, r * 0.82, r], { ...B, layer: 1, k: 0.18 });
    return bake(S, 0.21, { ground: 0.9 });
  },
  fern() {
    const S = start(0x5b4a40);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2 + 0.3 * (i % 2);
      S.blade({
        base: [0, 0.02, 0],
        dir: [cos(a), 1.15 - 0.3 * (i % 2), sin(a)],
        side: [-sin(a), 0, cos(a)],
        len: 1.05 - 0.2 * (i % 2),
        w: 0.17,
        shape: v => pow(sin(PI * min(1, v * 0.93 + 0.05)), 0.8) * (1 + 0.2 * sin(v * 40)),
        bend: -0.62,
        cup: 0.35,
        thick: 0.01,
        color: 0x8a8a8a,
        tip: 0xffffff,
        bone: 'b',
        rows: 9,
        cols: 2,
        kind: KIND.WING,
      });
    }
    return bake(S, 0.2, { ground: 1.4 });
  },
  shroom() {
    const S = start(0xefe4d0);
    for (const [x, z, h, r] of [
      [0, 0, 0.62, 0.32],
      [0.38, 0.12, 0.38, 0.2],
      [-0.26, 0.26, 0.28, 0.16],
    ]) {
      S.tube(
        [
          { p: [x, 0, z], r: r * 0.24 },
          { p: [x + 0.03, h, z], r: r * 0.18 },
        ],
        { bone: 'b', color: 0xefe4d0, seg: 6 },
      );
      S.bead([x + 0.03, h, z], [r, r * 0.55, r], {
        bone: 'b',
        color: 0x7ff0e0,
        tip: 0x4fc4d6,
        kind: KIND.GLOW,
        rows: 6,
        seg: 10,
      });
    }
    return bake(S, 0.2);
  },
  /* ribs of the great living loom: two trunks bowing together */
  loom() {
    const S = start(0x7a5a48),
      n = 9;
    S.layerStyle[1].bump = lump(2.4, 0.15);
    S.layerStyle[1].color = 0xa9c76a;
    for (const s of [-1, 1]) {
      const P = t => [
        s * (3.1 * cos(t * 1.52) + 0.35 * sin(t * 7) * (1 - t)),
        7.4 * sin(t * 1.52) + 0.05,
        0.5 * sin(t * 3),
      ];
      for (let i = 0; i < n; i++)
        S.limb(P(i / n), P((i + 1) / n), 0.78 - i * 0.052, 0.73 - i * 0.052, { ...B, k: 0.35 });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * PI * 2;
        S.limb([s * 3.1, 0.6, 0], [s * 3.1 + cos(a) * 1.7, -0.15, sin(a) * 1.7], 0.44, 0.14, {
          ...B,
          k: 0.4,
        });
      }
      S.limb([s * 2.6, 4.3, 0.2], [s * 4.4, 6.4, -0.3], 0.3, 0.12, { ...B, k: 0.3 });
      S.ball([s * 4.6, 6.9, -0.3], [1.6, 1.05, 1.5], { ...B, layer: 1, k: 0.4 });
    }
    S.ball([0, 8.3, 0], [2.4, 1.25, 1.7], { ...B, layer: 1, k: 0.5 });
    S.ball([-1.9, 7.9, 0.3], [1.5, 0.95, 1.4], { ...B, layer: 1, k: 0.5 });
    S.ball([1.9, 7.9, -0.2], [1.5, 0.95, 1.4], { ...B, layer: 1, k: 0.5 });
    S.limb([-2.95, 1.5, 0.15], [2.95, 1.5, 0.15], 0.15, 0.15, { ...B, k: 0.15 }); // the breast beam the threads tie to
    return bake(S, 0.19, { ground: 0.35 });
  },
  dais() {
    const S = start(0x9a9186);
    S.layerStyle[0].bump = (x, y, z) => {
      const a = Math.atan2(z, x) * 2.2,
        r = hypot(x, z) * 0.9;
      const e = abs(((((a * 1.9 + Math.floor(r) * 0.5) % 1) + 1) % 1) - 0.5);
      return e > 0.465 || abs((r % 1) - 0.5) > 0.47 ? 0.05 : 0;
    };
    S.ball([0, -0.12, 0], [4.6, 0.42, 4.6], { ...B, k: 0.05 });
    S.ball([0, 0.02, 0], [3.2, 0.45, 3.2], { ...B, k: 0.03 });
    return bake(S, 0.2);
  },
  /* round hut with a thatched cap and a warm window */
  hut() {
    const S = start(0xd9c49a);
    S.layerStyle[1] = {
      kind: KIND.FLAT,
      color: 0x9a6b3e,
      bump: (x, y, z) => 0.05 * sin(Math.atan2(z, x) * 22) + (abs((y * 1.6) % 1) < 0.14 ? 0.06 : 0),
    };
    S.limb([0, -0.2, 0], [0, 1.5, 0], 1.65, 1.5, { ...B, k: 0.1 });
    S.limb([0, 2.15, 0], [0.12, 4.1, 0], 2.25, 0.2, { ...B, layer: 1, k: 0.2 });
    S.ball([0, 0.9, 0], [3, 1.05, 3], { ...B, layer: 1, k: 0.12, cut: 1 });
    S.layerStyle[2].color = 0xffcb6a;
    for (const a of [0.75, -0.75])
      S.ball([sin(a) * 1.62, 1.35, cos(a) * 1.62], [0.32, 0.36, 0.32], { ...B, layer: 2, k: 0.01 });
    S.ball([0, 0.75, 1.62], [0.5, 0.95, 0.14], { ...B, k: 0.02 });
    S.tube(
      [
        [-0.42, 0],
        [-0.44, 0.8],
        [-0.26, 1.42],
        [0, 1.6],
        [0.26, 1.42],
        [0.44, 0.8],
        [0.42, 0],
      ].map(([x, y]) => ({ p: [x, y, 1.72], r: 0.08 })),
      { bone: 'b', color: 0x6a4632, seg: 6 },
    );
    S.blade({
      base: [0, 0, 1.74],
      dir: [0, 1, 0],
      side: [1, 0, 0],
      len: 1.5,
      w: 0.4,
      shape: v => (v < 0.55 ? 1 : Math.sqrt(max(0, 1 - ((v - 0.55) / 0.45) ** 2))),
      color: 0x8a3e34,
      thick: 0.05,
      bone: 'b',
    });
    return bake(S, 0.16, { ground: 0.7 });
  },
  /* lantern shrine: rest, heal, travel */
  shrine() {
    const S = start(0x8f877e, 0x7e3f38);
    S.layerStyle[1] = {
      kind: KIND.FLAT,
      color: 0x8a4438,
      bump: (x, y, z) => 0.012 * sin(Math.atan2(z, x) * 16),
      fine: 0.8,
    };
    S.ball([0, 0.02, 0], [0.92, 0.2, 0.92], { ...B, k: 0.05 });
    S.ball([0, 0.14, 0], [0.55, 0.2, 0.55], { ...B, k: 0.04 });
    S.limb([0, 0.1, 0], [0, 1.2, 0], 0.24, 0.17, { ...B, k: 0.1 });
    S.ball([0, 1.34, 0], [0.46, 0.1, 0.46], { ...B, k: 0.04 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + PI / 4;
      S.tube(
        [
          { p: [cos(a) * 0.36, 1.36, sin(a) * 0.36], r: 0.045 },
          { p: [cos(a) * 0.34, 2.02, sin(a) * 0.34], r: 0.04 },
        ],
        { bone: 'b', color: 0x5f463a, seg: 5 },
      );
    }
    S.bead([0, 1.68, 0], [0.17, 0.23, 0.17], {
      bone: 'b',
      color: 0xd8d2c4,
      tip: 0xffffff,
      rows: 6,
      seg: 10,
    });
    S.limb([0, 2.14, 0], [0, 2.62, 0], 0.62, 0.05, { ...B, layer: 1, k: 0.05 });
    S.ball([0, 1.86, 0], [0.8, 0.2, 0.8], { ...B, layer: 1, k: 0.03, cut: 1 });
    S.bead([0, 2.72, 0], 0.075, { bone: 'b', color: 0xe8a838 });
    return bake(S, 0.075, { ground: 1.2 });
  },
  lanternpost() {
    const S = start(0x5f463a);
    S.tube(
      [
        [0, 0, 0.09],
        [0.02, 1.2, 0.07],
        [0, 2.3, 0.06],
        [0.2, 2.75, 0.05],
        [0.55, 2.8, 0.04],
      ].map(([x, y, r]) => ({ p: [x, y, 0], r })),
      { bone: 'b', color: 0x5f463a, seg: 6, up: [0, 0, 1] },
    );
    S.tube(
      [
        { p: [0.55, 2.8, 0], r: 0.012 },
        { p: [0.55, 2.6, 0], r: 0.012 },
      ],
      { bone: 'b', color: 0x2f2622, seg: 4 },
    );
    S.bead([0.55, 2.38, 0], [0.17, 0.22, 0.17], {
      bone: 'b',
      color: 0xffc968,
      tip: 0xffe7a8,
      kind: KIND.GLOW,
      rows: 7,
      seg: 9,
    });
    S.bead([0.55, 2.6, 0], [0.13, 0.04, 0.13], { bone: 'b', color: 0x5f463a });
    S.bead([0.55, 2.17, 0], [0.09, 0.03, 0.09], { bone: 'b', color: 0x5f463a });
    return bake(S, 0.1);
  },
  /* thorn arch at the edge of the drained forest */
  thorngate() {
    const S = start(0x57505e),
      n = 12;
    const P = (t, k) => [
      cos(t * PI) * (3.7 + 0.3 * sin(t * 9 + k * 2)),
      5.4 * sin(t * PI) + 0.1 + 0.25 * sin(t * 13 + k),
      0.45 * sin(t * 8 + k * 2.1),
    ];
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < n; i++)
        S.limb(P(i / n, k), P((i + 1) / n, k), 0.33 - k * 0.05, 0.33 - k * 0.05, { ...B, k: 0.12 });
    for (let i = 0; i < 34; i++) {
      const t = (i + 0.5) / 34,
        p = P(t, i % 3),
        d = v3.norm([cos(t * PI) + sin(i * 2.4), sin(t * PI) + cos(i * 1.7), sin(i * 3.1)]);
      S.tube(
        [
          [0.2, 0.09],
          [0.45, 0.05],
          [0.72, 0.003],
        ].map(([u, r]) => ({ p: v3.mad(p, d, u), r })),
        { bone: 'b', color: 0x57505e, tip: 0xd8d0e8, seg: 5 },
      );
    }
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * PI * 2;
        S.limb([s * 3.7, 0.4, 0], [s * 3.7 + cos(a) * 1.4, -0.1, sin(a) * 1.4], 0.32, 0.1, {
          ...B,
          k: 0.25,
        });
      }
    return bake(S, 0.15, { ground: 0.4 });
  },
  arch() {
    const S = start(0x8c857c);
    S.layerStyle[0].bump = (x, y, z) => {
      const e = cells(x * 0.9, y * 0.9, z * 0.9 + 3);
      return e < 0.1 ? 0.06 : 0;
    };
    S.limb([-1.7, -0.2, 0], [-1.6, 2.9, 0], 0.62, 0.5, { ...B, k: 0.1 });
    S.limb([1.7, -0.2, 0.1], [1.5, 2.7, 0], 0.66, 0.5, { ...B, k: 0.1 });
    S.limb([-2.3, 3.2, 0], [2.2, 3.0, 0], 0.5, 0.46, { ...B, k: 0.1 });
    return bake(S, 0.17, { ground: 0.5 });
  },
  spring() {
    const S = start(0x9a9186);
    S.layerStyle[0].bump = (x, y, z) => {
      const e = cells(x * 1.6, y * 1.6, z * 1.6);
      return e < 0.13 ? 0.04 : 0;
    };
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * PI * 2;
      S.ball([cos(a) * 1.55, 0.2, sin(a) * 1.55], [0.46, 0.36 + 0.06 * sin(i * 3), 0.4], {
        ...B,
        k: 0.08,
      });
    }
    S.limb([0, -0.2, -1.6], [0, 1.4, -1.75], 0.5, 0.26, { ...B, k: 0.15 });
    return bake(S, 0.13, { ground: 1 });
  },
};
