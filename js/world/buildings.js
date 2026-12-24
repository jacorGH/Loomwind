// BUILDINGS — what the village grows into, sculpted from the same clay as the huts. Each function
// gives back a plain geometry with its door towards +z. Where they stand and what they cost is in
// game/village.js.
import * as THREE from '../three.js';
import { KIND } from '../kin/sculpt.js';
import { bake } from './props.js';
import { clay, B } from './oddments.js';
import { env, NOISE2 } from './envlook.js';
const { sin, cos, PI, abs, atan2 } = Math;

const ring = (n, f) => Array.from({ length: n + 1 }, (_, i) => f((i / n) * PI * 2, i));
const line = (S, pts, r, color, seg = 5) =>
  S.tube(
    pts.map(p => ({ p, r })),
    { bone: 'b', color, seg },
  );
/* a sagging cord between two points */
const cord = (S, a, b, sag, color, r = 0.025, n = 6) =>
  line(
    S,
    Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      return [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t),
        a[2] + (b[2] - a[2]) * t,
      ];
    }),
    r,
    color,
    4,
  );
/* a square of cloth hanging from a cord */
const cloth = (S, p, w, h, color, dir = [1, 0, 0]) =>
  S.blade({
    base: p,
    dir: [0, -1, 0],
    side: dir,
    len: h,
    w,
    shape: v => (v < 0.96 ? 1 : 0.9),
    color,
    thick: 0.03,
    cup: 0.04,
    bone: 'b',
  });

/* The Den: a great overturned basket with a round door and soft ears */
export function den() {
  const S = clay(0xd9b06a, 0xb98343, 0xffc46a);
  S.layerStyle[0].bump = (x, y, z) => {
    const a = atan2(z, x) * 13,
      row = Math.floor(y * 3.4);
    return 0.055 * sin(a + (row % 2) * PI) * abs(sin(y * 3.4 * PI));
  };
  S.ball([0, 0.55, 0], [2.05, 1.75, 1.95], { ...B, k: 0.2 });
  S.limb([0, 1.9, -0.1], [0.05, 2.75, -0.15], 0.62, 0.14, { ...B, k: 0.4 });
  // coils of straw rope, wound round and round
  for (let i = 0; i < 6; i++) {
    const y = 0.42 + i * 0.31,
      k = Math.sqrt(Math.max(0.05, 1 - ((y - 0.55) / 1.78) ** 2)),
      open = y < 1.5 ? Math.asin(Math.min(0.99, 0.8 / (1.95 * k))) : 0;
    S.tube(
      Array.from({ length: 23 }, (_, j) => {
        const a = PI / 2 + open + (j / 22) * (PI * 2 - open * 2);
        return { p: [cos(a) * 2.05 * k, y, sin(a) * 1.95 * k], r: 0.085 };
      }),
      { bone: 'b', color: i % 2 ? 0xb0733a : 0xf0cf8e, seg: 5 },
    );
  }
  // the rim it stands on
  S.tube(
    ring(18, a => ({ p: [cos(a) * 2.05, 0.12 + 0.03 * sin(a * 9), sin(a) * 1.95], r: 0.19 })),
    { bone: 'b', color: 0xa9713a, seg: 6 },
  );
  // the way in: a dark hollow with a warm heart and a plaited frame
  S.bead([0, 0.72, 1.74], [0.74, 0.76, 0.3], { bone: 'b', color: 0x3a2136, rows: 8, seg: 14 });
  S.bead([0, 0.62, 1.99], [0.34, 0.3, 0.08], {
    bone: 'b',
    color: 0xffb45a,
    tip: 0xffd98a,
    kind: KIND.GLOW,
    rows: 6,
    seg: 10,
  });
  S.tube(
    ring(16, a => ({
      p: [cos(a) * 0.82, 0.74 + sin(a) * 0.82, 1.84 - 0.16 * abs(cos(a))],
      r: 0.11,
    })),
    { bone: 'b', color: 0xf1e3c0, seg: 6 },
  );
  // two ears, so that nobody has to ask who lives here
  for (const s of [-1, 1])
    S.blade({
      base: [s * 0.85, 1.95, 0.2],
      dir: [s * 0.45, 1, -0.1],
      side: [1, -s * 0.4, 0.2],
      len: 1.15,
      w: 0.42,
      color: 0xe0503a,
      inner: 0xf6d3b0,
      thick: 0.09,
      cup: 0.18,
      bone: 'b',
    });
  // cushions by the door
  for (const [x, z, c, r] of [
    [1.5, 1.95, 0x3fa7d6, 0.42],
    [2.15, 1.45, 0xf2c14e, 0.36],
    [-1.65, 1.95, 0x7cc653, 0.4],
  ])
    S.bead([x, r * 0.42, z], [r, r * 0.5, r], { bone: 'b', color: c, rows: 6, seg: 10 });
  return bake(S, 0.17, { ground: 0.8 });
}

/* The garden: berries inside a low woven fence, and a hat on a stick */
export function garden() {
  const S = clay(0x7a5638, 0x6f9a4a);
  S.layerStyle[1].kind = KIND.WING;
  S.layerStyle[1].bump = (x, y, z) => 0.05 * sin(x * 9) * sin(y * 8 + 1) * sin(z * 9 + 2);
  S.ball([0, -0.12, 0], [2.0, 0.34, 2.0], { ...B, k: 0.1 });
  const R = 2.05;
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * PI * 2 + PI / 2;
    if (i === 0 || i === 14) continue; // the way in
    line(
      S,
      [
        [cos(a) * R, -0.1, sin(a) * R],
        [cos(a) * R, 0.62 + 0.06 * sin(i * 7), sin(a) * R],
      ],
      0.055,
      0x8a6240,
    );
  }
  for (const [y, c] of [
    [0.22, 0xd9b06a],
    [0.42, 0xb98343],
  ])
    S.tube(
      Array.from({ length: 25 }, (_, i) => {
        const a = PI / 2 + 0.42 + (i / 24) * (PI * 2 - 0.84),
          r = R + 0.06 * (i % 2 ? 1 : -1);
        return { p: [cos(a) * r, y, sin(a) * r], r: 0.05 };
      }),
      { bone: 'b', color: c, seg: 5 },
    );
  for (const [x, z, r] of [
    [-0.95, 0.35, 0.52],
    [0.9, 0.3, 0.5],
    [-0.45, -0.95, 0.56],
    [0.75, -0.9, 0.48],
    [0.05, -0.1, 0.42],
  ]) {
    S.ball([x, 0.42, z], [r, r * 0.84, r], { ...B, layer: 1, k: 0.12 });
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        u = 0.25 + 0.7 * ((i * 0.37) % 1);
      S.bead(
        [
          x + cos(a) * r * 0.95 * Math.sqrt(1 - u * u * 0.7),
          0.42 + r * 0.75 * u,
          z + sin(a) * r * 0.95 * Math.sqrt(1 - u * u * 0.7),
        ],
        0.085,
        { bone: 'b', color: 0xe0403a, tip: 0xff9a7a, rows: 4, seg: 6 },
      );
    }
  }
  // somebody's old hat keeps watch
  line(
    S,
    [
      [-1.35, 0, -0.9],
      [-1.32, 1.5, -0.92],
    ],
    0.05,
    0x8a6240,
  );
  line(
    S,
    [
      [-1.75, 1.08, -0.92],
      [-0.9, 1.12, -0.92],
    ],
    0.045,
    0x8a6240,
  );
  S.bead([-1.32, 1.55, -0.92], [0.46, 0.05, 0.46], {
    bone: 'b',
    color: 0xe8c878,
    rows: 4,
    seg: 12,
  });
  S.bead([-1.32, 1.68, -0.92], [0.25, 0.2, 0.25], {
    bone: 'b',
    color: 0xe8c878,
    tip: 0xf6e3b0,
    rows: 5,
    seg: 10,
  });
  cloth(S, [-1.32, 1.42, -0.86], 0.3, 0.5, 0x3fa7d6);
  return bake(S, 0.13, { ground: 1.4 });
}

/* The dye house: three vats under a striped awning, and the washing next to it */
export function dyehouse() {
  const S = clay(0x9a6b44, 0x7a4f34);
  S.layerStyle[1].bump = (x, y, z) => 0.03 * sin(atan2(z, x) * 14);
  const posts = [
    [-1.75, 1.25],
    [1.75, 1.25],
    [-1.75, -1.25],
    [1.75, -1.25],
  ];
  for (const [x, z] of posts)
    S.limb([x, -0.2, z], [x * 0.96, z > 0 ? 2.35 : 2.85, z * 0.96], 0.12, 0.1, { ...B, k: 0.03 });
  // awning
  const stripes = [0xe0533a, 0xf6ead0, 0xe0533a, 0xf6ead0, 0xe0533a, 0xf6ead0, 0xe0533a];
  stripes.forEach((c, i) => {
    const x = (i - 3) * 0.58;
    S.blade({
      base: [x, 3.02, -1.55],
      dir: [0, -0.2, 1],
      side: [1, 0, 0],
      len: 3.35,
      w: 0.3,
      shape: v => (v < 0.93 ? 1 : 1 - ((v - 0.93) / 0.07) ** 2 * 0.8),
      color: c,
      thick: 0.05,
      cup: -0.05,
      rows: 8,
      bone: 'b',
    });
  });
  // vats
  for (const [x, z, r, c] of [
    [-1.02, 0.15, 0.55, 0x3f6fd8],
    [0.3, 0.4, 0.6, 0xe0403a],
    [1.25, -0.45, 0.45, 0xf2c14e],
  ]) {
    S.limb([x, -0.1, z], [x, 0.72, z], r * 0.86, r, { ...B, layer: 1, k: 0.02 });
    S.ball([x, 1.25, z], [r + 0.2, 0.44, r + 0.2], { ...B, layer: 1, k: 0.02, cut: 1 });
    S.tube(
      ring(12, a => ({ p: [x + cos(a) * r, 0.8, z + sin(a) * r], r: 0.07 })),
      { bone: 'b', color: 0xd9b06a, seg: 5 },
    );
    S.bead([x, 0.79, z], [r * 0.94, 0.06, r * 0.94], {
      bone: 'b',
      color: c,
      rows: 4,
      seg: 14,
    });
  }
  // washing
  line(
    S,
    [
      [-3.0, -0.1, 0.9],
      [-2.95, 2.1, 0.9],
    ],
    0.06,
    0x7a4f34,
  );
  cord(S, [-2.95, 2.05, 0.9], [-1.72, 2.2, -1.15], 0.12, 0xf1e3c0);
  for (const [t, c] of [
    [0.22, 0x63cdb4],
    [0.5, 0xb4508a],
    [0.78, 0xf2b63e],
  ])
    cloth(
      S,
      [-2.95 + 1.23 * t, 2.05 + 0.15 * t - 0.42 * t * (1 - t), 0.9 - 2.05 * t],
      0.24,
      0.85,
      c,
      [0.5, 0, -0.86],
    );
  return bake(S, 0.13, { ground: 0.9 });
}

/* The charm bench: a table of odds and ends under a small roof, with a lamp */
export function bench() {
  const S = clay(0x9a6b44, 0x4a5ba8, 0xffd27a);
  S.layerStyle[1].bump = (x, y, z) => 0.025 * sin(x * 15);
  // table
  S.limb([-1.05, 0.82, 0.25], [1.05, 0.82, 0.25], 0.13, 0.13, { ...B, k: 0.04 });
  S.limb([-1.05, 0.82, -0.15], [1.05, 0.82, -0.15], 0.13, 0.13, { ...B, k: 0.08 });
  for (const x of [-0.95, 0.95])
    for (const z of [-0.2, 0.3])
      S.limb([x, -0.15, z], [x * 0.98, 0.8, z], 0.09, 0.08, { ...B, k: 0.03 });
  // roof
  for (const x of [-1.2, 1.2])
    S.limb([x, -0.15, -0.5], [x, 2.15, -0.5], 0.09, 0.08, { ...B, k: 0.03 });
  S.limb([-1.45, 2.3, -0.45], [1.45, 2.3, -0.45], 0.2, 0.2, { ...B, layer: 1, k: 0.12 });
  S.limb([-1.4, 2.12, 0.02], [1.4, 2.12, 0.02], 0.14, 0.14, { ...B, layer: 1, k: 0.3 });
  S.limb([-1.35, 1.92, 0.45], [1.35, 1.92, 0.45], 0.09, 0.09, { ...B, layer: 1, k: 0.3 });
  // a giant button, a spool with its needle, and a string of beads
  S.tube(
    ring(12, a => ({ p: [-0.55 + cos(a) * 0.24, 1.24 + sin(a) * 0.24, 0.02], r: 0.06 })),
    { bone: 'b', color: 0xe0503a, seg: 6 },
  );
  S.bead([-0.55, 1.24, 0], [0.23, 0.23, 0.05], { bone: 'b', color: 0xe8735a, rows: 5, seg: 12 });
  for (const y of [0.99, 1.33])
    S.bead([0.15, y, 0.1], [0.17, 0.035, 0.17], { bone: 'b', color: 0xd9b06a, rows: 4, seg: 10 });
  S.bead([0.15, 1.16, 0.1], [0.13, 0.16, 0.13], { bone: 'b', color: 0x63cdb4, rows: 5, seg: 10 });
  line(
    S,
    [
      [0.34, 0.96, 0.26],
      [0.02, 1.5, 0.02],
    ],
    0.018,
    0xf4f0ff,
    4,
  );
  ring(9, a =>
    S.bead([0.72 + cos(a) * 0.19, 0.98, 0.2 + sin(a) * 0.15], 0.055, {
      bone: 'b',
      color: [0xf2c14e, 0x3fa7d6, 0xe0503a][Math.round(a * 1.43) % 3],
      rows: 4,
      seg: 6,
    }),
  );
  // lamp
  cord(S, [0.95, 1.9, 0.4], [0.95, 1.62, 0.42], 0, 0x2f2622, 0.015, 2);
  S.bead([0.95, 1.48, 0.42], [0.13, 0.16, 0.13], {
    bone: 'b',
    color: 0xffc968,
    tip: 0xffe7a8,
    kind: KIND.GLOW,
    rows: 6,
    seg: 9,
  });
  // stool
  S.ball([0.1, 0.42, 1.15], [0.32, 0.09, 0.32], { ...B, k: 0.03 });
  for (let i = 0; i < 3; i++) {
    const a = i * 2.09 + 0.5;
    S.limb(
      [0.1 + cos(a) * 0.14, 0.4, 1.15 + sin(a) * 0.14],
      [0.1 + cos(a) * 0.27, -0.1, 1.15 + sin(a) * 0.27],
      0.045,
      0.04,
      { ...B, k: 0.03 },
    );
  }
  return bake(S, 0.1, { ground: 1.2 });
}

/* The Moon door: a ring of old stone with a crescent on top. The night itself is a separate disc */
export const MOON_R = 1.62;
export function moondoor() {
  const S = clay(0x8f8ba8, 0x6a6488, 0xd9ccff);
  S.layerStyle[0].bump = (x, y, z) => 0.025 * sin(atan2(y - 2.0, x) * 24) + 0.012 * sin(z * 30);
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2,
      b = ((i + 1) / n) * PI * 2;
    S.limb(
      [cos(a) * 1.85, 2.0 + sin(a) * 1.85, 0],
      [cos(b) * 1.85, 2.0 + sin(b) * 1.85, 0],
      0.27,
      0.27,
      { ...B, k: 0.03 },
    );
  }
  // steps
  S.ball([0, -0.02, 0], [2.3, 0.24, 1.25], { ...B, k: 0.06 });
  S.ball([0, 0.14, 0.1], [1.55, 0.2, 0.85], { ...B, k: 0.04 });
  // the crescent
  S.tube(
    Array.from({ length: 11 }, (_, i) => {
      const t = i / 10,
        a = PI * 0.18 - t * PI * 1.36;
      return {
        p: [cos(a) * 0.46, 4.6 + sin(a) * 0.46, 0],
        r: 0.02 + 0.13 * sin(t * PI),
      };
    }),
    { bone: 'b', color: 0xe6dcff, tip: 0xffffff, seg: 6 },
  );
  for (const s of [-1, 1])
    S.bead([s * 1.31, 3.31, 0.26], 0.12, {
      bone: 'b',
      color: 0xcdbbff,
      tip: 0xffffff,
      kind: KIND.GLOW,
      rows: 5,
      seg: 8,
    });
  return bake(S, 0.13, { ground: 0.8 });
}
/* the night behind the door */
export function moonlight() {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uNoise: env.uNoise, uTime: env.uTime, uOn: { value: 1 } },
    vertexShader:
      'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vP; uniform float uTime,uOn; ${NOISE2}
void main(){ float r=length(vP)/${MOON_R.toFixed(2)}; float a=atan(vP.y,vP.x)+r*2.6-uTime*.35;
 float th=pow(.5+.5*sin(a*7.+eN(vP*2.+uTime*.2)*5.),6.);
 vec3 c=mix(vec3(.012,.01,.06),vec3(.07,.045,.24),eN(vP*1.6+uTime*.12)); c+=vec3(.30,.22,.72)*th*r*.8;
 c+=vec3(1.)*step(.985,eH(floor(vP*16.)+7.))*(.4+.6*sin(uTime*3.+vP.x*40.));
 gl_FragColor=vec4(c+vec3(.42,.34,.9)*pow(r,7.)*.7,uOn*smoothstep(1.02,.94,r)*.97);
 #include <colorspace_fragment>
}`,
  });
  return new THREE.Mesh(new THREE.CircleGeometry(MOON_R, 40), m);
}

/* a plot: four pegs, a cord around them and a ribbon on a stick */
export function plot() {
  const S = clay(0x9a7448);
  const c = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  c.forEach(([x, z], i) => {
    line(
      S,
      [
        [x, -0.1, z],
        [x, 0.5, z],
      ],
      0.05,
      0x9a7448,
    );
    const [u, v] = c[(i + 1) % 4];
    cord(S, [x, 0.42, z], [u, 0.42, v], 0.09, 0xf6ead0, 0.022);
  });
  line(
    S,
    [
      [0, -0.1, 1],
      [0, 1.25, 1],
    ],
    0.05,
    0x9a7448,
  );
  cloth(S, [0.24, 1.2, 1], 0.23, 0.42, 0xf2b63e);
  return bake(S, 0.2, { ground: 1.4 });
}
