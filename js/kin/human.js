// HUMAN — the weaver (you) and the villagers. Same clay as the kin, but posed with
// "reach" maths: we say where hands, feet and staff should be, and the limbs follow.
import * as THREE from '../three.js';
import { Sculpt, v3, KIND, hexLin } from './sculpt.js';
import { geometryFrom, dress } from './kinmesh.js';
import { kinUniforms } from './look.js';

const { sin, cos, PI, max, min, abs, exp } = Math;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  mix = (a, b, t) => a + (b - a) * t,
  ss = (a, b, x) => {
    x = clamp((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
const out3 = x => 1 - (1 - x) ** 3;

export const DYES = {
  // cloak colors the player can pick
  weld: { name: 'Weld', cloak: 0xe8a838, hem: 0x2f3a78, scarf: 0xc8452f },
  madder: { name: 'Madder', cloak: 0xc8452f, hem: 0xf2d9a0, scarf: 0x2f4a86 },
  indigo: { name: 'Indigo', cloak: 0x37509a, hem: 0xf2c14e, scarf: 0xe8e0cf },
  sage: { name: 'Sage', cloak: 0x6f9a63, hem: 0xf4e6c2, scarf: 0xb4508a },
  plum: { name: 'Plum', cloak: 0x7a4a8c, hem: 0xf0b8a0, scarf: 0xe8a838 },
  linen: { name: 'Linen', cloak: 0xe9dfc8, hem: 0xc8452f, scarf: 0x3f7f8c },
  // these are for sale at the Dye house
  moss: {
    name: 'Moss',
    cloak: 0x3f5f3a,
    hem: 0xe8a838,
    scarf: 0xe9dfc8,
    cost: { tufts: 60, gale: 2 },
  },
  rose: {
    name: 'Rose hip',
    cloak: 0xe07f92,
    hem: 0xfff0ea,
    scarf: 0x7a4a8c,
    cost: { tufts: 60, ember: 2 },
  },
  river: {
    name: 'River',
    cloak: 0x2f8f94,
    hem: 0xf2e6c8,
    scarf: 0xe0533a,
    cost: { tufts: 60, tide: 2 },
  },
  ash: {
    name: 'Ash and ember',
    cloak: 0x35313e,
    hem: 0xff8a3a,
    scarf: 0xc8452f,
    cost: { tufts: 90, ember: 3, stone: 2 },
  },
  midnight: {
    name: 'Midnight',
    cloak: 0x1f2450,
    hem: 0xcdbbff,
    scarf: 0xf2c14e,
    cost: { tufts: 90, tide: 3, gale: 2 },
  },
  gold: {
    name: 'Cloth of gold',
    cloak: 0xf6cf5a,
    hem: 0xffffff,
    scarf: 0xc8862a,
    cost: { tufts: 160, moon: 1 },
  },
};

export function buildHuman(o = {}) {
  const S = new Sculpt(),
    old = o.elder,
    hood = o.hood !== false,
    H = [0, 1.24, 0.005],
    hr = 0.198;
  S.bone('root', null, [0, 0, 0]);
  S.bone('hips', 'root', [0, 0.6, 0]);
  S.bone('chest', 'hips', [0, 0.76, 0]);
  S.bone('neck', 'chest', [0, 1.03, 0]);
  S.bone('head', 'neck', [0, 1.09, 0]);
  const cloth = { accent: 1 },
    boot = { dark: 1 },
    leg = { belly: 1 };
  S.ball([0, 0.61, 0], [0.142, 0.115, 0.128], { bone: 'hips', k: 0.05, tag: cloth });
  S.limb([0, 0.62, 0], [0, 0.92, 0], 0.116, 0.118, {
    bone: 'hips',
    bone2: 'chest',
    k: 0.06,
    tag: cloth,
    wide: 1.12,
  });
  S.limb([0, 0.95, 0], [0, 1.1, 0.005], 0.06, 0.055, { bone: 'neck', k: 0.03 });
  S.ball(H, [hr, hr * 0.98, hr * 0.96], { bone: 'head', k: 0.04 });
  S.ball([0, 1.165, 0.045], [0.125, 0.095, 0.125], { bone: 'head', k: 0.07 });
  for (const s of [-1, 1]) {
    const d = s < 0 ? 'R' : 'L'; // the weaver's right hand is at -x
    S.bone('fU' + d, 'chest', [s * 0.155, 0.985, 0]);
    S.bone('fL' + d, 'fU' + d, [s * 0.215, 0.8, 0]);
    S.bone('fF' + d, 'fL' + d, [s * 0.245, 0.62, 0]);
    S.limb([s * 0.13, 0.985, 0], [s * 0.215, 0.8, 0], 0.062, 0.052, {
      bone: 'fU' + d,
      bone2: 'fL' + d,
      k: 0.035,
      w0: 0.7,
      w1: 1.1,
      tag: cloth,
    });
    S.limb([s * 0.215, 0.8, 0], [s * 0.242, 0.665, 0], 0.052, 0.056, {
      bone: 'fL' + d,
      k: 0.02,
      tag: cloth,
    });
    S.ball([s * 0.248, 0.605, 0.004], [0.047, 0.056, 0.05], { bone: 'fF' + d, k: 0.012 });
    S.bone('hU' + d, 'hips', [s * 0.078, 0.58, 0]);
    S.bone('hL' + d, 'hU' + d, [s * 0.082, 0.335, 0.012]);
    S.bone('hF' + d, 'hL' + d, [s * 0.086, 0.09, 0]);
    S.limb([s * 0.07, 0.57, 0], [s * 0.082, 0.335, 0.012], 0.088, 0.066, {
      bone: 'hU' + d,
      bone2: 'hL' + d,
      k: 0.03,
      w0: 0.7,
      w1: 1.1,
      tag: leg,
    });
    S.limb([s * 0.082, 0.31, 0.008], [s * 0.086, 0.12, 0], 0.07, 0.062, {
      bone: 'hL' + d,
      bone2: 'hF' + d,
      k: 0.02,
      w0: 0.8,
      w1: 1.1,
      tag: boot,
    });
    S.ball([s * 0.088, 0.058, 0.035], [0.062, 0.056, 0.1], { bone: 'hF' + d, k: 0.03, tag: boot });
  }
  // cloth layer: hood or hair bun
  S.layerStyle[1] = { kind: KIND.FLAT, color: hood ? o.cloak : o.hair, fine: 0.85 };
  if (hood) {
    S.ball([0, 1.25, -0.012], [0.236, 0.236, 0.232], { bone: 'head', layer: 1, k: 0.05 });
    S.limb([0, 1.36, -0.09], [0, 1.4, -0.27], 0.13, 0.03, { bone: 'head', layer: 1, k: 0.1 });
    S.limb([0, 1.05, -0.03], [0, 1.0, -0.01], 0.155, 0.19, {
      bone: 'neck',
      bone2: 'chest',
      layer: 1,
      k: 0.08,
      wide: 1.12,
    });
    S.ball([0, 1.205, 0.215], [0.168, 0.185, 0.2], { bone: 'head', layer: 1, k: 0.02, cut: 1 });
  } else {
    S.ball([0, 1.275, -0.03], [0.215, 0.205, 0.205], { bone: 'head', layer: 1, k: 0.04 });
    S.ball([0, old ? 1.47 : 1.42, old ? -0.06 : -0.14], old ? 0.095 : 0.08, {
      bone: 'head',
      layer: 1,
      k: 0.03,
    });
    S.ball([0, 1.19, 0.2], [0.19, 0.16, 0.2], { bone: 'head', layer: 1, k: 0.03, cut: 1 });
  }
  // scarf ring
  S.layerStyle[2] = { kind: KIND.FLAT, color: o.scarf, fine: 0.8 };
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2;
    S.ball([sin(a) * 0.115, 1.055 + 0.012 * sin(a * 3), cos(a) * 0.115], [0.056, 0.048, 0.056], {
      bone: 'neck',
      layer: 2,
      k: 0.05,
    });
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2;
    S.ball([sin(a) * 0.125, 0.695 + 0.008 * sin(a * 2), cos(a) * 0.112], [0.042, 0.034, 0.042], {
      bone: 'hips',
      bone2: 'chest',
      layer: 2,
      k: 0.05,
    });
  }
  S.limb([0.09, 0.69, 0.1], [0.13, 0.52, 0.13], 0.03, 0.036, { bone: 'hips', layer: 2, k: 0.03 });
  // fringe
  for (const [x, y, L, r] of [
    [-0.1, 0.1, 0.12, -0.85],
    [-0.02, 0.125, 0.1, -0.25],
    [0.085, 0.11, 0.13, 0.75],
  ])
    S.blade({
      base: [x * 0.7, H[1] + y, 0.155],
      dir: [r, -1, 0.28],
      side: [1, r, 0],
      len: L,
      w: 0.052,
      shape: v => Math.pow(1 - v, 0.6) * (0.8 + 0.4 * v),
      cup: -0.25,
      thick: 0.03,
      color: o.hair,
      bone: 'head',
      rows: 4,
      cols: 2,
    });
  if (o.beard)
    for (const x of [-0.05, 0, 0.05])
      S.blade({
        base: [x, 1.12, 0.15],
        dir: [x * 2, -1, 0.15],
        side: [1, 0, 0],
        len: 0.22 - abs(x) * 1.4,
        w: 0.06,
        thick: 0.04,
        color: o.hair,
        bone: 'head',
        rows: 4,
        cols: 2,
      });
  // cape: a half-tube of cloth on three hanging bones
  const back = o.capeLen ?? 0.66;
  S.bone('cape1', 'chest', [0, 1.0, -0.12]);
  S.bone('cape2', 'cape1', [0, 1.0 - back * 0.36, -0.17]);
  S.bone('cape3', 'cape2', [0, 1.0 - back * 0.68, -0.2]);
  if (back > 0) {
    const vs = [0, 0.12, 0.28, 0.44, 0.6, 0.74, 0.86, 0.905, 1],
      nu = 14,
      W = nu + 1,
      nR = vs.length,
      g = S._part(W * nR * 2, nu * (nR - 1) * 12),
      b = [S.boneId.chest, S.boneId.cape1, S.boneId.cape2, S.boneId.cape3];
    const c0 = hexLin(o.cloak),
      ch = hexLin(o.hem);
    const P = (u, v) => {
      const a = u * 1.95,
        r = mix(0.17, 0.33, Math.pow(v, 0.8)) * (1 + 0.05 * sin(u * 9) * v);
      return [
        sin(a) * r * 1.12,
        1.045 - v * back - 0.03 * (1 - u * u) * v,
        -cos(a) * r * 0.92 - 0.015,
      ];
    };
    let q = 0;
    for (const side of [1, -1])
      for (let i = 0; i < nR; i++)
        for (let j = 0; j <= nu; j++) {
          const v = vs[i],
            u = (j / nu) * 2 - 1,
            p = P(u, v),
            e = 0.02,
            du = v3.sub(P(u + e, v), P(u - e, v)),
            dv = v3.sub(P(u, min(1, v + e)), P(u, max(0, v - e)));
          let n = v3.norm(v3.cross(dv, du));
          if (n[2] * -cos(u * 1.95) + n[0] * sin(u * 1.95) < 0) n = v3.mul(n, -1);
          const c = i >= 7 ? ch : side < 0 ? v3.mul(c0, 0.55) : c0;
          S._put(
            g,
            q,
            { p: v3.mad(p, n, side * 0.007), n: v3.mul(n, side), v: 0, w: 0 },
            c,
            c,
            KIND.FLAT,
            b[0],
            b[1],
            0,
          );
          const f = v * 3.2,
            k = min(2, Math.floor(f)),
            t = clamp(f - k, 0, 1);
          g.si.set([b[k], b[k + 1], 0, 0], q * 4);
          g.sw.set([1 - t, t, 0, 0], q * 4);
          q++;
        }
    let t = 0;
    for (let sd = 0; sd < 2; sd++)
      for (let i = 0; i < nR - 1; i++)
        for (let j = 0; j < nu; j++) {
          const a = sd * W * nR + i * W + j,
            bb = a + 1,
            c = a + W,
            d = c + 1;
          g.idx.set(sd ? [a, c, bb, bb, c, d] : [a, bb, c, bb, d, c], t);
          t += 6;
        }
  }
  // belt spools
  for (const s of [-1, 1]) {
    S.tube(
      [
        [-0.045, 0.03],
        [-0.035, 0.03],
        [-0.034, 0.02],
        [0.034, 0.02],
        [0.035, 0.03],
        [0.045, 0.03],
      ].map(([y, r]) => ({ p: [s * 0.15, 0.62 + y, 0.07], r })),
      { bone: 'hips', color: s < 0 ? 0xe8a838 : 0x3fa7d6, seg: 8 },
    );
  }
  // face
  for (const s of [-1, 1]) {
    const q = S.surface(H, [s * 0.4, -0.12, 1]);
    S.eye(q.p, v3.norm(v3.add(q.n, [0, 0, 0.35])), 0.038, {
      bone: 'head',
      side: s,
      tall: 1.45,
      bulge: 0.28,
    });
  }
  S.bead([0, 1.172, 0.176], [0.02, 0.006, 0.01], {
    bone: 'head',
    color: 0x7a3b2e,
    rows: 3,
    seg: 8,
  }); // mouth
  const mesh = S.build(0.03);
  return { ...mesh, boneId: S.boneId, meta: { top: 1.5, radius: 0.35, hover: 0 } };
}

export function buildStaff(o = {}) {
  const S = new Sculpt();
  S.bone('root', null, [0, 0, 0]);
  const wood = o.wood ?? 0x6b4630,
    gold = 0xf2c14e,
    L = o.len ?? 1.5;
  S.tube(
    [0, 0.2, 0.4, 0.6, 0.8, 1].map(t => ({
      p: [0.012 * sin(t * 9), -L / 2 + t * (L - 0.2), 0.012 * cos(t * 7)],
      r: 0.024 - 0.004 * t,
    })),
    { bone: 'root', color: wood, tip: 0x8a5c3c, seg: 6 },
  );
  if (!o.cane) {
    const y = L / 2 - 0.2;
    S.tube(
      [
        [0, 0.02],
        [0.012, 0.085],
        [0.034, 0.09],
        [0.046, 0.02],
      ].map(([a, r]) => ({ p: [0, y + a, 0], r })),
      { bone: 'root', color: gold, seg: 12 },
    ); // whorl
    S.tube(
      [
        [0.05, 0.035],
        [0.09, 0.058],
        [0.16, 0.062],
        [0.22, 0.036],
      ].map(([a, r]) => ({ p: [0, y + a, 0], r })),
      { bone: 'root', color: 0xffffff, seg: 10, kind: KIND.GLOW, glow: 2 },
    ); // wound thread
    S.tube(
      [
        [0.21, 0.03],
        [0.24, 0.045],
        [0.32, 0.014],
        [0.38, 0.002],
      ].map(([a, r]) => ({ p: [0, y + a, 0], r })),
      { bone: 'root', color: gold, seg: 8 },
    ); // tip
    for (const s of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 7; i++) {
        const a = -0.4 + (i / 7) * 2.3;
        pts.push({
          p: [s * (0.02 + 0.135 * sin(a + 0.4)), y + 0.14 - 0.15 * cos(a + 0.2), 0],
          r: 0.018 * (1 - (i / 7) * 0.85) + 0.003,
        });
      }
      S.tube(pts, { bone: 'root', color: gold, seg: 5, up: [0, 0, 1] });
    }
  } else
    S.tube(
      [
        { p: [0, L / 2 - 0.22, 0], r: 0.022 },
        { p: [0, L / 2 - 0.12, 0], r: 0.03 },
        { p: [0.05, L / 2 - 0.04, 0], r: 0.03 },
        { p: [0.12, L / 2 - 0.06, 0], r: 0.022 },
      ],
      { bone: 'root', color: wood, seg: 6 },
    );
  return { ...S.build(0.05), boneId: S.boneId, meta: { top: 1, radius: 0.2, hover: 0 } };
}

const fakeGene = c => ({
  colors: {
    base: c.skin,
    belly: c.trousers ?? 0x4b5578,
    accent: c.tunic,
    dark: c.boots,
    glow: 0xffe0a0,
    eye: c.eye ?? 0x6b4226,
  },
  shape: { eye: { style: 3 } },
});

export class Human {
  constructor(look) {
    const c = {
      skin: 0xe9b48c,
      hair: 0x4a2c24,
      tunic: 0xebddbe,
      boots: 0x4a3228,
      cloak: 0xe8a838,
      hem: 0x2f3a78,
      scarf: 0xc8452f,
      ...look,
    };
    this.look = c;
    this.u = kinUniforms(fakeGene(c), {});
    const ink = new THREE.Color(0x1e1424);
    const b = buildHuman(c),
      body = { geometry: geometryFrom(b), bones: b.bones, meta: b.meta };
    Object.assign(this, dress(body, this.u, ink));
    this.meta = b.meta;
    const st = buildStaff({ cane: c.cane, len: c.cane ? 0.95 : 1.5 });
    this.su = kinUniforms(fakeGene(c), {});
    this.staff = dress(
      { geometry: geometryFrom(st), bones: st.bones, meta: st.meta },
      this.su,
      ink,
    );
    this.staffLen = c.cane ? 0.95 : 1.5;
    if (c.noStaff) this.staff.group.visible = false;
    this.group.add(this.staff.group);
    if (c.ghost) this.haunt(c.scarf);
    this.rig = new HumanRig(this);
  }
  /* When something stands in front of you, a soft silhouette shows through it. The hero is painted last
     and marks its visible pixels, so the silhouette only ever fills in the hidden part. */
  haunt(color) {
    for (const o of [this.mesh, this.line, this.staff.mesh, this.staff.line]) {
      o.renderOrder = 1;
      Object.assign(o.material, {
        stencilWrite: true,
        stencilRef: 1,
        stencilFunc: THREE.AlwaysStencilFunc,
        stencilZPass: THREE.ReplaceStencilOp,
      });
    }
    const m = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.5,
      depthFunc: THREE.GreaterDepth,
      depthWrite: false,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.NotEqualStencilFunc,
      stencilZPass: THREE.ReplaceStencilOp,
    });
    for (const d of [this, this.staff]) {
      const g = new THREE.SkinnedMesh(d.mesh.geometry, m);
      g.bind(d.skeleton, new THREE.Matrix4());
      g.frustumCulled = false;
      g.renderOrder = 8;
      d.group.add(g);
    }
  }
  setGlow(hex) {
    this.su.uGlow.value.set(hex);
  }
  flash(v = 1) {
    this.u.uFlash.value = v;
  }
  /* world position somewhere along the staff: 1 = glowing head, 0 = middle */
  staffPoint(t, out = new THREE.Vector3()) {
    out.set(0, t * (this.staffLen / 2 - 0.05), 0);
    return this.staff.group.localToWorld(out);
  }
  dispose() {
    this.group.removeFromParent();
    for (const d of [this, this.staff]) {
      d.mesh.geometry.dispose();
      d.mesh.material.dispose();
      d.line.material.dispose();
      d.skeleton.dispose();
    }
  }
}

/* ============================== posing ============================== */
const V = () => new THREE.Vector3(),
  A = V(),
  Bv = V(),
  C = V(),
  D = V(),
  E = V(),
  F = V(),
  Q = new THREE.Quaternion(),
  M = new THREE.Matrix4(),
  MI = new THREE.Matrix4(),
  UP = new THREE.Vector3(0, 1, 0);

export class HumanRig {
  constructor(h) {
    this.h = h;
    this.t = Math.random() * 9;
    this.phase = 0;
    this.speed = 0;
    this.turn = 0;
    this.look = [0, 0];
    this.act = null;
    this.actT = 0;
    this.actD = 1;
    this.pose = null;
    this.poseW = 0;
    this.kick = 0;
    this.ready = 0;
    this.aimY = 0;
    this.sp = new THREE.Vector3(-0.3, 0.76, 0.12);
    this.sd = new THREE.Vector3(0.05, 1, 0.05);
    this.lh = new THREE.Vector3(0.26, 0.64, 0.06);
    this.cur = {};
    for (const n of ['root', 'hips', 'chest', 'neck', 'head', 'cape1', 'cape2', 'cape3'])
      this.cur[n] = [0, 0, 0];
    this.hy = 0;
    this.ry = 0;
    this.f = { L: V(), R: V() };
    this.capeV = 0;
    this.cape = 0;
    this.capeSide = 0;
    this.blinkT = 2;
    this.tension = 0;
    this.grip = 0;
    this.rest = {};
    for (const d of ['L', 'R'])
      for (const k of ['f', 'h']) {
        const u = h.bone[k + 'U' + d],
          l = h.bone[k + 'L' + d],
          e = h.bone[k + 'F' + d];
        this.rest[k + d] = {
          u,
          l,
          e,
          a: l.position.clone().normalize(),
          b: e.position.clone().normalize(),
          la: l.position.length(),
          lb: e.position.length(),
        };
      }
  }
  play(name, dur) {
    this.act = name;
    this.actT = 0;
    this.actD = dur;
  }
  hit() {
    this.kick = 1;
  }

  /* bend a two-bone limb so its end reaches a point (given in the parent bone's space) */
  reach(R, target, pole) {
    const S = R.u.position,
      d = A.copy(target).sub(S),
      L = clamp(d.length(), abs(R.la - R.lb) + 0.01, R.la + R.lb - 0.004);
    d.normalize();
    const c = clamp((R.la * R.la + L * L - R.lb * R.lb) / (2 * R.la * L), -1, 1),
      s = Math.sqrt(1 - c * c);
    const p = Bv.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
    const elbow = C.copy(d)
      .multiplyScalar(R.la * c)
      .addScaledVector(p, R.la * s);
    R.u.quaternion.setFromUnitVectors(R.a, D.copy(elbow).normalize());
    const tip = E.copy(d)
      .multiplyScalar(L)
      .sub(elbow)
      .normalize()
      .applyQuaternion(Q.copy(R.u.quaternion).invert());
    R.l.quaternion.setFromUnitVectors(R.b, tip);
  }

  update(dt) {
    const h = this.h,
      B = h.bone,
      T = { root: [0, 0, 0], hips: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0] };
    this.t += dt;
    const t = this.t,
      s = clamp(this.speed, 0, 1.5),
      mv = ss(0.04, 0.3, s),
      elder = h.look.elder;
    this.phase += dt * (3 + 8.5 * s) * (mv > 0.01 ? 1 : 0);
    const ph = this.phase,
      br = sin(t * 2.1);
    let hy = -0.012 - 0.008 * br,
      ry = 0,
      stiff = 14,
      k = 16;
    // staff: center point, direction, and whether the left hand holds it too
    let p = [-0.27, 0.74, 0.12],
      d = [0.08, 1, 0.1],
      grip = 0,
      lh = [0.25, 0.62 + 0.01 * br, 0.05];
    const foot = { L: [0.095, 0, 0.02], R: [-0.095, 0, -0.03] };
    T.chest[0] = 0.02 * br + (elder ? 0.3 : 0);
    T.head[1] = sin(t * 0.6) * 0.12 * (1 - mv);
    T.head[0] = elder ? -0.22 : 0;

    if (elder || h.look.cane) {
      p = [-0.3, 0.5, 0.2];
      d = [0, 1, 0.05];
    }
    /* battle stance when something hostile is near */
    const rd = this.ready * (1 - mv);
    if (rd > 0.01) {
      p = [mix(p[0], -0.08, rd), mix(p[1], 0.8, rd), mix(p[2], 0.24, rd)];
      d = [mix(d[0], 0.45, rd), mix(d[1], 0.62, rd), mix(d[2], 0.66, rd)];
      grip = rd;
      foot.L[2] = mix(0.02, 0.15, rd);
      foot.R[2] = mix(-0.03, -0.14, rd);
      hy -= 0.045 * rd;
      T.chest[1] += -0.25 * rd;
      T.head[1] += 0.2 * rd;
    }
    /* running */
    if (mv > 0)
      for (const [n, o] of [
        ['L', 0],
        ['R', PI],
      ]) {
        const q = ph + o;
        foot[n][2] = mix(foot[n][2], 0.33 * min(1.1, s) * cos(q), mv);
        foot[n][1] = -min(0, sin(q)) * 0.24 * s * mv;
      }
    if (mv > 0) {
      hy += (0.03 * cos(ph * 2 + 0.6) * s - 0.035 * s) * mv;
      T.hips[0] += 0.12 * s;
      T.chest[0] += 0.17 * s;
      T.hips[1] += 0.16 * cos(ph) * mv;
      T.chest[1] += -0.34 * cos(ph) * mv;
      T.neck[0] -= 0.16 * s;
      T.head[1] += 0.16 * cos(ph) * mv;
      p = [
        mix(p[0], -0.27, mv),
        mix(p[1], 0.72 + 0.02 * cos(ph * 2), mv),
        mix(p[2], -0.02 + 0.07 * cos(ph), mv),
      ];
      d = [mix(d[0], -0.16, mv), mix(d[1], 0.42, mv), mix(d[2], -0.9, mv)];
      grip *= 1 - mv;
      lh = [mix(lh[0], 0.23, mv), mix(lh[1], 0.78, mv), mix(lh[2], 0.05 + 0.24 * cos(ph + PI), mv)];
      T.root[2] += clamp(-this.turn * 0.05, -0.2, 0.2) * mv;
    }

    /* actions */
    if (this.act) {
      this.actT += dt / this.actD;
      const a = min(1, this.actT);
      k = 34;
      stiff = 26;
      const plant = w => {
        foot.L[2] = mix(foot.L[2], 0.24, w);
        foot.R[2] = mix(foot.R[2], -0.2, w);
        foot.L[1] *= 1 - w;
        foot.R[1] *= 1 - w;
      };
      if (this.act === 'atk1' || this.act === 'atk2') {
        const dir = this.act === 'atk1' ? 1 : -1,
          wind = ss(0, 0.24, a),
          go = out3(clamp((a - 0.24) / 0.34, 0, 1)),
          ang = dir * mix(mix(-0.8, -2.2, wind), 1.75, go),
          w = 1 - ss(0.78, 1, a);
        const pd = [sin(ang), mix(0.35, dir > 0 ? 0.02 : 0.32, go), cos(ang)];
        plant(w);
        p = [
          mix(p[0], sin(ang) * 0.24, w),
          mix(p[1], 0.86, w),
          mix(p[2], cos(ang) * 0.22 + 0.1, w),
        ];
        d = [mix(d[0], pd[0], w), mix(d[1], pd[1], w), mix(d[2], pd[2], w)];
        grip = max(grip, w);
        T.chest[1] += ang * 0.36 * w;
        T.hips[1] += ang * 0.2 * w;
        T.chest[0] += 0.12 * w;
        T.head[1] -= ang * 0.3 * w;
        hy -= 0.07 * w;
        k = 60;
      } else if (this.act === 'atk3') {
        const wind = ss(0, 0.36, a),
          go = clamp((a - 0.36) / 0.2, 0, 1),
          g2 = go * go,
          w = 1 - ss(0.82, 1, a),
          ang = mix(mix(0.2, -1.1, wind), 1.82, g2);
        plant(w);
        p = [
          mix(p[0], 0, w),
          mix(p[1], mix(mix(0.95, 1.28, wind), 0.66, g2), w),
          mix(p[2], mix(mix(0.2, 0.0, wind), 0.42, g2), w),
        ];
        d = [mix(d[0], 0.02, w), mix(d[1], cos(ang), w), mix(d[2], sin(ang), w)];
        grip = max(grip, w);
        ry += 0.34 * sin(PI * clamp((a - 0.08) / 0.46, 0, 1));
        T.chest[0] += mix(-0.35 * wind, 0.55, g2) * w;
        hy -= 0.16 * g2 * w;
        k = 60;
      } else if (this.act === 'dodge') {
        const r = ss(0, 0.82, a),
          tuck = sin(PI * clamp(a / 0.86, 0, 1));
        T.root[0] = r * PI * 2;
        this.cur.root[0] = r * PI * 2;
        hy -= 0.18 * tuck;
        T.chest[0] += 0.9 * tuck;
        T.head[0] += 0.5 * tuck;
        ry += 0.1 * tuck;
        for (const n of ['L', 'R']) {
          foot[n][1] = mix(foot[n][1], 0.26, tuck);
          foot[n][2] = mix(foot[n][2], 0.12, tuck);
        }
        p = [-0.2, 0.7, 0.16];
        d = [0.9, 0.25, 0.1];
        grip = tuck;
        if (a >= 1) this.cur.root[0] = 0;
      } else if (this.act === 'cast') {
        const w = ss(0, 0.2, a) * (1 - ss(0.6, 1, a));
        p = [mix(p[0], -0.2, w), mix(p[1], 1.16, w), mix(p[2], 0.2, w)];
        d = [mix(d[0], 0, w), mix(d[1], 1, w), mix(d[2], 0.25, w)];
        T.chest[0] -= 0.14 * w;
        T.head[0] -= 0.1 * w;
        lh = [mix(lh[0], 0.36, w), mix(lh[1], 0.86, w), mix(lh[2], 0.2, w)];
        hy += 0.02 * w;
      } else if (this.act === 'cheer') {
        const w = ss(0, 0.15, a) * (1 - ss(0.8, 1, a)),
          j = abs(sin(a * PI * 3));
        ry += 0.16 * j * w;
        p = [-0.24, 1.2, 0.08];
        d = [0.1, 1, 0.1];
        lh = [0.3, 1.2 + 0.05 * j, 0.08];
        h.u.uMood.value = -w;
      } else if (this.act === 'talk') {
        const w = sin(PI * a);
        lh = [0.28, 0.78 + 0.05 * sin(t * 6), 0.24 * w + 0.05];
        T.head[0] += 0.06 * sin(t * 8) * w;
      }
      if (this.actT >= 1) {
        if (this.act === 'dodge') {
          this.cur.root[0] = 0;
          T.root[0] = 0;
        }
        this.act = null;
        h.u.uMood.value = 0;
      }
    }

    /* lasting poses */
    this.poseW += ((this.pose ? 1 : 0) - this.poseW) * (1 - exp(-dt * 12));
    if (this.pose) this.lastPose = this.pose;
    const pw = this.poseW;
    if (pw > 0.01) {
      if (this.lastPose === 'bind') {
        // leaning back against the thread like landing a big fish
        const j = this.tension,
          sh = sin(t * 47) * 0.02 * j;
        p = [mix(p[0], -0.06, pw), mix(p[1], 0.92 + sh, pw), mix(p[2], 0.26 - 0.1 * j, pw)];
        d = [
          mix(d[0], 0.05 + sh, pw),
          mix(d[1], 0.62 + 0.3 * j, pw),
          mix(d[2], 0.78 - 0.3 * j, pw),
        ];
        grip = max(grip, pw);
        foot.L[2] = mix(foot.L[2], 0.24 + 0.02 * sin(t * 9), pw * (1 - mv));
        foot.R[2] = mix(foot.R[2], -0.2, pw * (1 - mv));
        hy -= (0.08 + 0.05 * j) * pw;
        T.chest[0] -= (0.1 + 0.28 * j) * pw;
        T.head[0] += 0.15 * pw;
      } else if (this.lastPose === 'down') {
        T.root[0] -= 1.45 * pw;
        ry += 0.1 * pw;
        hy -= 0.02 * pw;
        p = [-0.45, 0.6, -0.1];
        d = [0.1, 1, -0.1];
        lh = [0.42, 0.8, 0];
        h.u.uBlink.value = pw;
      }
    }
    if (this.kick > 0) {
      const q = this.kick;
      T.chest[0] -= 0.4 * q;
      T.head[0] -= 0.3 * q;
      T.root[2] += 0.12 * q * sin(t * 38);
      this.kick = max(0, q - dt * 3.6);
    }
    T.neck[1] += this.look[0] * 0.4;
    T.head[1] += this.look[0] * 0.5;
    T.head[0] += this.look[1] * 0.6;

    /* ease the body */
    const e = 1 - exp(-dt * stiff),
      ek = 1 - exp(-dt * k);
    for (const n in T) {
      const c = this.cur[n],
        g = T[n];
      for (let i = 0; i < 3; i++)
        if (!(n === 'root' && i === 0 && this.act === 'dodge')) c[i] += (g[i] - c[i]) * e;
      B[n].rotation.set(c[0], c[1], c[2]);
    }
    this.hy += (hy - this.hy) * e;
    this.ry += (ry - this.ry) * e;
    B.hips.position.y = 0.6 + this.hy;
    const piv = 0.55,
      rx = this.cur.root[0],
      dodge = this.act === 'dodge' ? 1 : 0;
    B.root.position.set(
      0,
      this.ry + (dodge ? piv - piv * cos(rx) - 0.1 * sin(rx / 2) : 0),
      dodge ? -piv * sin(rx) : 0,
    );

    /* legs reach for their footprints */
    B.hips.updateMatrix();
    MI.copy(B.hips.matrix).invert();
    for (const n of ['L', 'R']) {
      const g = this.f[n];
      F.set(foot[n][0], foot[n][1] + 0.09, foot[n][2]);
      g.lerp(F, 1 - exp(-dt * 30));
      this.reach(
        this.rest['h' + n],
        F.copy(g).applyMatrix4(MI),
        A.set(n === 'L' ? 0.12 : -0.12, 0, 1).clone(),
      );
      const fb = B['hF' + n];
      fb.rotation.set(-min(0.9, foot[n][1] * 2.6) * -1 + (foot[n][1] > 0.02 ? 0 : 0), 0, 0);
    }

    /* staff, then the hands that hold it */
    this.sp.lerp(F.set(p[0], p[1], p[2]), ek);
    this.sd.lerp(F.set(d[0], d[1], d[2]), ek).normalize();
    this.lh.lerp(F.set(lh[0], lh[1], lh[2]), e);
    this.grip += (grip - this.grip) * e;
    B.root.updateMatrix();
    const G = h.staff.group;
    G.position.copy(this.sp).applyMatrix4(B.root.matrix);
    G.quaternion.setFromUnitVectors(UP, F.copy(this.sd).transformDirection(B.root.matrix));
    B.chest.updateMatrix();
    M.multiplyMatrices(B.hips.matrix, B.chest.matrix);
    MI.copy(M).invert();
    const gR = F.copy(this.sp)
      .addScaledVector(this.sd, h.look.cane ? 0.36 : -0.05)
      .applyMatrix4(MI)
      .clone();
    this.reach(this.rest.fR, gR, A.set(-0.6, -0.7, -0.5).clone());
    const gL = F.copy(this.sp)
      .addScaledVector(this.sd, 0.24)
      .lerp(this.lh, 1 - this.grip)
      .applyMatrix4(MI)
      .clone();
    this.reach(this.rest.fL, gL, A.set(0.6, -0.7, -0.5).clone());

    /* cape swings like a heavy curtain */
    const want =
      -0.1 +
      0.62 * s * (0.8 + 0.2 * sin(ph * 2)) +
      (this.act === 'atk3' ? 0.4 : 0) +
      (this.ry > 0.05 ? 0.3 : 0) -
      this.cur.chest[0] * 0.4;
    this.capeV += ((want - this.cape) * 70 - this.capeV * 9) * dt;
    this.cape += this.capeV * dt;
    this.capeSide += (clamp(this.turn * 0.12, -0.5, 0.5) - this.capeSide) * (1 - exp(-dt * 6));
    const wv = 0.05 * sin(t * 2.2) + 0.09 * s * sin(t * 11);
    B.cape1.rotation.set(clamp(this.cape, -0.1, 1.25) * 0.75, 0, this.capeSide * 0.5);
    B.cape2.rotation.set(clamp(this.cape * 0.35 + wv, -0.2, 0.8), 0, this.capeSide * 0.5);
    B.cape3.rotation.set(clamp(this.cape * 0.2 + wv * 1.4, -0.3, 0.7), 0, this.capeSide * 0.4);

    this.blinkT -= dt;
    if (this.blinkT < 0) this.blinkT = 2.5 + Math.random() * 3;
    const u = h.u;
    if (this.lastPose !== 'down' || pw < 0.1)
      u.uBlink.value += ((this.blinkT < 0.13 ? 1 : 0) - u.uBlink.value) * min(1, dt * 26);
    if (u.uFlash.value > 0) u.uFlash.value = max(0, u.uFlash.value - dt * 6);
  }
}
