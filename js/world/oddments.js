// ODDMENTS — small things that lie about the forest: gourds to break, cotton to pick, bundles to
// untie and lost buttons to find. Sculpted from the same clay as everything else.
import * as THREE from '../three.js';
import { Sculpt, KIND } from '../kin/sculpt.js';
import { bake } from './props.js';
const { sin, cos, PI } = Math;

export const clay = (a, b = 0xffffff, glow = 0xffd27a) => {
  const S = new Sculpt();
  S.bone('b', null, [0, 0, 0]);
  S.layerStyle[0] = { kind: KIND.FLAT, color: a };
  S.layerStyle[1] = { kind: KIND.FLAT, color: b };
  S.layerStyle[2] = { kind: KIND.GLOW, color: glow };
  return S;
};
export const B = { bone: 'b' };
const ringOf = (S, y, r, thick, color, n = 9) =>
  S.tube(
    Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * PI * 2;
      return { p: [cos(a) * r, y + 0.015 * sin(a * 3), sin(a) * r], r: thick };
    }),
    { bone: 'b', color, seg: 5 },
  );

/* a knot of pale thread that the Hush has left behind */
export function tangle() {
  const S = clay(0xd9d4ea, 0xb8b0d4);
  S.ball([0, 0.72, 0], [0.62, 0.6, 0.62], { ...B, k: 0.1 });
  for (let k = 0; k < 7; k++) {
    const tilt = k * 0.9,
      lean = k * 0.53;
    S.tube(
      Array.from({ length: 21 }, (_, i) => {
        const a = (i / 20) * PI * 2,
          r = 0.72 + 0.1 * sin(a * 3 + k * 2),
          x = cos(a) * r,
          y = sin(a) * r,
          Y = y * cos(tilt),
          Z = y * sin(tilt);
        return {
          p: [x * cos(lean) - Y * sin(lean), 0.76 + x * sin(lean) + Y * cos(lean), Z],
          r: 0.075,
        };
      }),
      { bone: 'b', color: k % 3 ? 0xf2eeff : 0xa79bd0, seg: 5 },
    );
  }
  // loose ends that have crept into the ground
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * PI * 2 + 0.3;
    S.tube(
      [0.45, 0.85, 1.15, 1.5].map((r, i) => ({
        p: [cos(a + i * 0.16) * r, [0.4, 0.2, 0.1, -0.06][i], sin(a + i * 0.16) * r],
        r: 0.075 - i * 0.014,
      })),
      { bone: 'b', color: 0xe6e0f8, seg: 5 },
    );
  }
  return bake(S, 0.1, { ground: 1.6 });
}
/* a gourd bound with cord. It pops when you hit it */
export function gourd() {
  const S = clay(0xd9a25c, 0xb8763a);
  S.ball([0, 0.3, 0], [0.37, 0.33, 0.37], { ...B, k: 0.08 });
  S.ball([0, 0.68, 0], [0.2, 0.19, 0.2], { ...B, k: 0.14 });
  S.limb([0, 0.82, 0], [0.05, 1.0, 0.02], 0.055, 0.035, { ...B, layer: 1, k: 0.05 });
  ringOf(S, 0.53, 0.235, 0.032, 0xf1e3c0);
  ringOf(S, 0.27, 0.385, 0.028, 0xf1e3c0, 11);
  return bake(S, 0.095, { ground: 1.6 });
}
/* cotton of the glades: the puffs take the color of the element they grow from */
export function cotton() {
  const S = clay(0x5b4a38);
  const stems = [
    [0.02, 0.95, 0.0, 0.19],
    [0.26, 0.68, 0.1, 0.15],
    [-0.24, 0.74, -0.08, 0.16],
    [0.02, 0.5, -0.24, 0.13],
  ];
  for (const [x, y, z, r] of stems) {
    S.tube(
      [
        { p: [0, -0.05, 0], r: 0.04 },
        { p: [x * 0.45, y * 0.55, z * 0.45], r: 0.03 },
        { p: [x, y, z], r: 0.02 },
      ],
      { bone: 'b', color: 0x6d6a44, seg: 5 },
    );
    S.bead([x, y + r * 0.6, z], [r, r * 0.9, r], {
      bone: 'b',
      color: 0xffffff,
      tip: 0xffffff,
      kind: KIND.WING,
      rows: 5,
      seg: 7,
    });
  }
  return bake(S, 0.1);
}
/* somebody's lost bundle, tied with a ribbon */
export function bundle() {
  const S = clay(0x4a5fae, 0xf2c14e);
  S.ball([0, 0.36, 0], [0.5, 0.4, 0.46], { ...B, k: 0.12 });
  S.limb([0, 0.68, 0], [0, 0.86, 0], 0.17, 0.12, { ...B, k: 0.14 });
  S.limb([0, 0.9, 0], [0, 1.12, 0], 0.11, 0.26, { ...B, k: 0.06 });
  ringOf(S, 0.84, 0.165, 0.05, 0xf2c14e);
  for (const s of [-1, 1])
    S.tube(
      [
        { p: [0, 0.84, 0.17], r: 0.045 },
        { p: [s * 0.2, 0.96, 0.24], r: 0.05 },
        { p: [s * 0.3, 0.8, 0.28], r: 0.045 },
        { p: [0, 0.83, 0.2], r: 0.035 },
      ],
      { bone: 'b', color: 0xf2c14e, seg: 5 },
    );
  return bake(S, 0.1, { ground: 1.4 });
}
/* a big coat button */
export function button() {
  const s = new THREE.Shape();
  s.absarc(0, 0, 0.3, 0, PI * 2);
  for (const [x, y] of [
    [0.085, 0.085],
    [-0.085, 0.085],
    [0.085, -0.085],
    [-0.085, -0.085],
  ]) {
    const h = new THREE.Path();
    h.absarc(x, y, 0.045, 0, PI * 2, true);
    s.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.05,
      bevelThickness: 0.03,
      bevelSize: 0.035,
      bevelSegments: 2,
      curveSegments: 18,
    }),
    n = g.attributes.position.count,
    col = new Float32Array(n * 3),
    leaf = new Float32Array(n).fill(1);
  g.translate(0, 0, -0.025);
  for (let i = 0; i < n; i++) {
    const r = Math.hypot(g.attributes.position.getX(i), g.attributes.position.getY(i)),
      k = r > 0.24 ? 1 : 0.82;
    col.set([k, k, k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aLeaf', new THREE.BufferAttribute(leaf, 1));
  g.deleteAttribute('uv');
  g.computeBoundingSphere();
  return g;
}
