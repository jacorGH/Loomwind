// WORLD — puts the Loomwild together and keeps it breathing.
import * as THREE from '../three.js';
import {
  ZONES,
  SPOTS,
  HUSH,
  BOUNDS,
  zoneWeights,
  zoneAt,
  landSDF,
  hushAmount,
} from './layout.js';
import { buildGround, groundHeight, edgeDist, dyeAt } from './ground.js';
import { env, envMaterial } from './envlook.js';
import { shared } from '../kin/look.js';
import { PROTO } from './props.js';
import { Scatter, Blockers } from './scatter.js';
import {
  Grass,
  ribbons,
  ribbonMaterial,
  sagLine,
  buildWater,
  buildSky,
  buildMotes,
  Glows,
  buildWeb,
  buildShafts,
} from './bits.js';
import { rng } from '../kin/body.js';
import { Hours } from './hours.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const DYE = [0xe8a838, 0xd8512d, 0x3fa7d6, 0x7cc653, 0xb4508a, 0x86d9b4, 0xf1e3c0];

/* mood of each zone: sun, sky light, motes */

const MOOD = {
  hub:   { sun: 0xFFDDA6, sky: 0xA9B8FF, gnd: 0x7A5E70, mote: [0xFFE08A, 0xFFF3C4], vel: [0.12, 0.14, 0], size: 1 },
  first: { sun: 0xFFE2B0, sky: 0x9FC0FF, gnd: 0x5A5E72, mote: [0xE6FFB0, 0xFFF0B0], vel: [0.2, 0.1, 0.1], size: 1 },
  ember: { sun: 0xFFB98A, sky: 0xC09AC8, gnd: 0x8A4A44, mote: [0xFF8A3A, 0xFFC860], vel: [0.25, 1.15, 0.1], size: 0.8 },
  tide:  { sun: 0xE6F0D8, sky: 0x86CFE8, gnd: 0x3F6478, mote: [0x9FFFF0, 0xCFF6FF], vel: [0.1, 0.5, 0.05], size: 1.25 },
  gale:  { sun: 0xFFF0C4, sky: 0xB4D8FF, gnd: 0x7A8070, mote: [0xFFFFFF, 0xE8FFD8], vel: [2.6, 0.1, 0.9], size: 0.85 },
  stone: { sun: 0xFFD79A, sky: 0xB0B4E0, gnd: 0x75665A, mote: [0xFFE7B0, 0xF2D08A], vel: [0.35, 0.05, 0.2], size: 0.75 },
  gate:  { sun: 0xEFE0D8, sky: 0xB4B8E6, gnd: 0x6A6478, mote: [0xE8E4FF, 0xFFFFFF], vel: [0.1, -0.35, 0.1], size: 0.9 },
  hem:   { sun: 0xFFE0C0, sky: 0xB6BCFF, gnd: 0x8A6A80, mote: [0xFFC2D6, 0xFFF0D0], vel: [0.35, -0.5, 0.15], size: 1.1 },
};
const PALE = {
  sun: new THREE.Color(0xe4e2f6),
  sky: new THREE.Color(0xbec0ea),
  gnd: new THREE.Color(0x8486a6),
  mote: new THREE.Color(0xf4f2ff),
}; // what the Hush does to the light
const mood = {};
for (const k in MOOD)
  mood[k] = {
    sun: new THREE.Color(MOOD[k].sun),
    sky: new THREE.Color(MOOD[k].sky),
    gnd: new THREE.Color(MOOD[k].gnd),
    a: new THREE.Color(MOOD[k].mote[0]),
    b: new THREE.Color(MOOD[k].mote[1]),
    vel: V(...MOOD[k].vel),
    size: MOOD[k].size,
  };

export class World {
  constructor(scene, q = {}) {
    this.scene = scene;
    this.q = { grass: 4200, motes: 220, shadows: true, shadowSize: 1024, far: 78, ...q };
    this.t = 0;
    this.wave = -100;
    this.waving = false;
    this.gateOpen = 0;
    this.gateGoal = 0;
    scene.fog = new THREE.FogExp2(0x6e88a0, 0.0175);
    this.sun = new THREE.DirectionalLight(0xffe2b0, 2.55);
    this.sunDir = V(-0.62, 0.82, 0.5).normalize();
    const s = this.sun;
    s.castShadow = this.q.shadows;
    s.shadow.mapSize.set(this.q.shadowSize, this.q.shadowSize);
    const c = s.shadow.camera;
    c.left = c.bottom = -17;
    c.right = c.top = 17;
    c.near = 1;
    c.far = 70;
    s.shadow.bias = -0.0012;
    s.shadow.normalBias = 0.05;
    s.shadow.radius = 2.2;
    scene.add(s, s.target);
    this.hemi = new THREE.HemisphereLight(0xa9b8ff, 0x6a5e70, 1.75);
    scene.add(this.hemi);
    this.blockers = new Blockers();
    this.w = {};
    this.hours = new Hours(); // the time of day
    this.fogC = new THREE.Color();
    this._c = new THREE.Color();
  }

  async build(progress = async () => {}) {
    const scene = this.scene,
      sc = (this.scatter = new Scatter(scene)),
      B = this.blockers,
      R = rng(20),
      T = new THREE.Color(),
      H = groundHeight;
    sc.maxDist = this.q.far;
    await progress(0.02, 'Laying the ground');
    scene.add((this.ground = buildGround()));
    await progress(0.12, 'Raising the trees');
    const tree = envMaterial({ tint: true, see: true }),
      rock = envMaterial({ tint: true, see: true, rock: true }),
      plain = envMaterial({ tint: true, see: true, moss: false }),
      low = envMaterial({ tint: true, moss: false });
    this.mats = [tree, rock, plain, low];
    const trees = ['crook', 'spindle', 'parasol', 'weeper', 'snag'];
    let i = 0;
    for (const k of trees) {
      sc.kind(k, PROTO[k](true), PROTO[k](false), k === 'snag' ? plain : tree, {
        cap: 110,
        split: 27,
      });
      await progress(0.12 + 0.05 * ++i, 'Raising the trees');
    }
    sc.kind('rock', PROTO.rock(true), PROTO.rock(false), rock, { cap: 60, split: 22 });
    sc.kind('menhir', PROTO.menhir(true), PROTO.menhir(false), rock, { cap: 16, split: 30 });
    sc.kind('arch', PROTO.arch(), null, rock, { cap: 4 });
    await progress(0.45, 'Planting the undergrowth');
    sc.kind('bush', PROTO.bush(), null, low, { cap: 60, max: 50, shadow: false });
    sc.kind('fern', PROTO.fern(), null, low, { cap: 60, max: 42, shadow: false });
    sc.kind('shroom', PROTO.shroom(), null, plain, { cap: 40, max: 48 });
    sc.kind('hut', PROTO.hut(), null, plain, { cap: 5 });
    await progress(0.55, 'Lighting the lanterns');
    sc.kind('shrine', PROTO.shrine(), null, plain, { cap: 7 });
    sc.kind('post', PROTO.lanternpost(), null, plain, { cap: 10 });
    sc.kind('spring', PROTO.spring(), null, rock, { cap: 1 });
    this.glows = new Glows(scene, 140);
    const G = this.glows;

    /* the thicket: trees wherever the walkable land ends */
    const pick = (w, r) => {
      const e = Object.entries(w).sort((a, b) => b[1] - a[1])[0][0];
      return e === 'ember'
        ? r < 0.5
          ? 'snag'
          : 'crook'
        : e === 'tide'
          ? r < 0.62
            ? 'weeper'
            : 'crook'
          : e === 'gale'
            ? r < 0.7
              ? 'parasol'
              : 'spindle'
            : e === 'stone'
              ? r < 0.5
                ? 'spindle'
                : 'crook'
              : e === 'hem'
                ? r < 0.4
                  ? 'snag'
                  : r < 0.75
                    ? 'spindle'
                    : 'crook'
                : r < 0.64
                  ? 'crook'
                  : 'spindle';
    };
    for (let x = BOUNDS.x0 + 4; x < BOUNDS.x1 - 4; x += 4.3)
      for (let z = BOUNDS.z0 + 4; z < BOUNDS.z1 - 4; z += 4.3) {
        const X = x + (R() - 0.5) * 3.4,
          Z = z + (R() - 0.5) * 3.4,
          sd = landSDF(X, Z);
        if (sd < 1.15 || sd > 15) continue;
        if (sd > 6 && R() < 0.35) continue;
        const w = zoneWeights(X, Z),
          k = pick(w, R()),
          s = (sd < 3 ? 0.82 : 1.02) * (0.85 + 0.4 * R());
        dyeAt(X, Z, 'leaf', T);
        const j = 0.86 + 0.28 * R();
        T.multiplyScalar(j * 1.25);
        sc.add(k, X, H(X, Z) - 0.25, Z, s, R() * 6.28, T);
        if (sd < 3.5) B.add(X, Z, 0.55 * s);
        if (sd < 4.5 && R() < 0.5) {
          const bx = X + (R() - 0.5) * 3,
            bz = Z + (R() - 0.5) * 3;
          if (landSDF(bx, bz) > 0.4)
            sc.add('bush', bx, H(bx, bz) - 0.08, bz, 0.8 + R() * 0.7, R() * 6, T);
        }
      }
    await progress(0.64, 'Planting the undergrowth');

    /* what grows inside each glade */
    const inside = (zone, n, kind, o = {}) => {
      const q = ZONES[zone];
      for (let t = 0, m = 0; m < n && t < n * 30; t++) {
        const a = R() * 6.283,
          d = Math.sqrt(R()) * (q.r - (o.in ?? 1.5));
        if (d < (o.min ?? 5)) continue;
        const X = q.x + Math.cos(a) * d,
          Z = q.z + Math.sin(a) * d;
        if (landSDF(X, Z) > -0.7) continue;
        if (this.taken.some(p => Math.hypot(p[0] - X, p[1] - Z) < p[2] + (o.room ?? 1.2))) continue;
        const y = H(X, Z);
        if (y < -0.35 && !o.wet) continue;
        const s = (o.s ?? 1) * (0.8 + 0.45 * R());
        dyeAt(X, Z, 'leaf', T).multiplyScalar(1.1 + 0.25 * R());
        if (o.white) T.setRGB(1, 1, 1);
        sc.add(kind, X, y - (o.sink ?? 0.1), Z, s, R() * 6.28, T);
        if (o.block) B.add(X, Z, o.block * s);
        this.taken.push([X, Z, (o.block || 0.3) * s]);
        m++;
      }
    };
    this.taken = SPOTS.shrines.map(p => [p[0], p[1], 2.6]);
    this.taken.push([ZONES.first.x, ZONES.first.z, 4], [0, -45, 6]);
    inside('first', 3, 'crook', { block: 0.6, min: 8, in: 2 });
    inside('first', 5, 'rock', { block: 0.95, white: 1, min: 6 });
    inside('first', 9, 'fern', { min: 6 });
    inside('first', 5, 'shroom', { min: 7, white: 1 });
    inside('ember', 6, 'snag', { block: 0.55, min: 6, white: 1 });
    inside('ember', 7, 'rock', { block: 0.95, white: 1 });
    inside('ember', 6, 'bush', { min: 8 });
    inside('tide', 5, 'weeper', { block: 0.6, min: 7 });
    inside('tide', 13, 'shroom', { white: 1, min: 4 });
    inside('tide', 10, 'fern', {});
    inside('tide', 3, 'rock', { block: 0.9, white: 1 });
    inside('gale', 5, 'parasol', { block: 0.45, min: 6 });
    inside('gale', 5, 'rock', { block: 0.95, white: 1 });
    inside('gale', 9, 'fern', { min: 4 });
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * 6.283 + 0.35,
        q = ZONES.stone,
        X = q.x + Math.cos(a) * 9.2,
        Z = q.z + Math.sin(a) * 9.2;
      T.setRGB(1, 1, 1);
      sc.add('menhir', X, H(X, Z) - 0.1, Z, 0.9 + 0.3 * R(), Math.atan2(q.x - X, q.z - Z), T);
      B.add(X, Z, 0.75);
      G.add(X + (q.x - X) * 0.06, H(X, Z) + 1.8, Z + (q.z - Z) * 0.06, 1.3, 0xffb84a, 0.4);
    }
    T.setRGB(1, 1, 1);
    {
      const q = ZONES.stone;
      for (const [X, Z, a] of [
        [q.x + 13, q.z - 5.5, 1.25],
        [q.x - 12.5, q.z + 5, 1.0],
      ]) {
        sc.add('arch', X, H(X, Z) - 0.15, Z, 1.1, a, T);
        for (const s of [-1, 1]) B.add(X + Math.cos(a) * 1.8 * s, Z - Math.sin(a) * 1.8 * s, 0.75);
      }
    }
    inside('stone', 6, 'rock', { block: 0.95, white: 1, min: 11 });
    inside('stone', 7, 'bush', { min: 11 });
    inside('gate', 4, 'rock', { block: 0.95, white: 1, min: 6 });
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * 6.283 + 0.35,
        q = ZONES.hem,
        X = q.x + Math.cos(a) * 18.2,
        Z = q.z + Math.sin(a) * 18.2;
      if (Z > q.z + 14) continue;
      sc.add(k % 3 ? 'snag' : 'menhir', X, H(X, Z) - 0.1, Z, 1.15, a, T);
      B.add(X, Z, 0.8);
    }

    /* the village */
    await progress(0.72, 'Waking the village');
    for (const [x, z, a] of SPOTS.huts) {
      sc.add('hut', x, H(x, z) - 0.05, z, 1, a, T);
      B.add(x, z, 2.1);
      for (const w of [0.75, -0.75])
        G.add(
          x + Math.sin(a + w) * 1.9,
          H(x, z) + 1.35,
          z + Math.cos(a + w) * 1.9,
          1.5,
          0xffb35a,
          0.5,
        );
    }
    for (const [x, z, a] of SPOTS.posts) {
      sc.add('post', x, H(x, z), z, 1, a, T);
      B.add(x, z, 0.22);
      G.add(x + Math.cos(a) * 0.55, H(x, z) + 2.38, z - Math.sin(a) * 0.55, 1.7, 0xffc05a, 0.75);
    }
    {
      const [x, z] = SPOTS.spring;
      sc.add('spring', x, H(x, z), z, 1, -0.9, T);
      B.add(x, z, 1.75);
      this.springGlow = G.add(x, H(x, z) + 0.7, z, 2.6, 0x7ff0e0, 0.55);
      const w = new THREE.Mesh(
        new THREE.CircleGeometry(1.5, 24),
        new THREE.MeshBasicMaterial({ color: 0x7fefe4, transparent: true, opacity: 0.75 }),
      );
      w.rotation.x = -Math.PI / 2;
      w.position.set(x, H(x, z) + 0.36, z);
      scene.add(w);
    }
    const loomM = envMaterial({ see: true, moss: false }),
      [lx, lz] = SPOTS.loom,
      ly = H(lx, lz);
    this.mats.push(loomM);
    const loom = new THREE.Mesh(PROTO.loom(), loomM),
      dais = new THREE.Mesh(PROTO.dais(), envMaterial({ moss: false }));
    loom.castShadow = true;
    loom.receiveShadow = dais.receiveShadow = true;
    loom.position.set(lx, ly - 0.25, lz);
    dais.position.set(lx, ly - 0.36, lz);
    scene.add(loom, dais);
    for (const s of [-1, 1]) B.add(lx + s * 3.05, lz, 1.0);
    for (let k = -4; k <= 4; k++) B.add(lx + k * 0.55, lz, 0.32);
    {
      const L = [];
      for (let k = 0; k < 17; k++) {
        const u = (k / 16) * 2 - 1,
          x = u * 2.35,
          top = 6.55 - Math.abs(u) ** 2.4 * 1.9;
        L.push({
          pts: sagLine(V(x, 1.45, 0.1), V(x * 0.94, top, 0.05), 0, 8),
          color: DYE[k % DYE.length],
        });
      }
      const m = ribbons(L, (this.loomMat = ribbonMaterial({ wide: 2.6, amt: 0.8 })));
      m.position.set(lx, ly - 0.25, lz);
      scene.add(m);
      this.loomGlow = G.add(lx, ly + 3.4, lz, 4.6, 0xffc87a, 0.1);
    }
    this.loomPos = V(lx, ly, lz);

    /* shrines */
    this.shrines = SPOTS.shrines.map(([x, z], n) => {
      const y = H(x, z);
      sc.add('shrine', x, y, z, 1, n * 1.3, T);
      B.add(x, z, 0.75);
      return {
        x,
        y,
        z,
        name: SPOTS.shrineNames[n],
        lit: false,
        glow: G.add(x, y + 1.72, z, 2.6, 0x8fb8e0, 0.035),
        core: G.add(x, y + 1.68, z, 0.6, 0xfff0c0, 0.0),
      };
    });

    /* the Thorn Gate */
    const [gx, gz] = SPOTS.gate,
      gy = H(gx, gz),
      gate = new THREE.Mesh(PROTO.thorngate(), envMaterial({ see: true, moss: false }));
    gate.position.set(gx, gy - 0.1, gz);
    gate.castShadow = true;
    scene.add(gate);
    this.web = buildWeb();
    this.web.position.set(gx, gy, gz);
    scene.add(this.web);
    this.gatePos = V(gx, gy, gz);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) B.add(gx + s * (3.8 + k * 0.9), gz, 0.75);
    this.gateBlocks = [];
    for (let k = -3; k <= 3; k++) this.gateBlocks.push(B.add(gx + k, gz, 0.6));
    this.gateGlow = G.add(gx, gy + 2.3, gz, 4.4, 0xb8a8ff, 0.05);
    await progress(0.8, 'Stringing the threads');

    /* the threads that give the forest its name, with dyed cloth drying on some of them */
    const L = [],
      flags = { p: [], n: [], c: [], l: [], i: [] },
      col = new THREE.Color();
    const flag = (p, dir, color, w, h) => {
      const o = flags.p.length / 3,
        d = dir.clone().setY(0).normalize(),
        n = V(-d.z, 0, d.x);
      col.set(color);
      for (let r = 0; r <= 3; r++)
        for (const s of [-1, 0, 1]) {
          const y = ((-h * r) / 3) * (s === 0 ? 1.12 : 1);
          flags.p.push(p.x + d.x * s * w, p.y + y, p.z + d.z * s * w);
          flags.n.push(n.x, 0.1, n.z);
          const k = r === 3 ? 0.62 : 0.94 + 0.06 * s;
          flags.c.push(col.r * k, col.g * k, col.b * k);
          flags.l.push(1);
        }
      for (let r = 0; r < 3; r++)
        for (let q = 0; q < 2; q++) {
          const a = o + r * 3 + q;
          flags.i.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
        }
    };
    for (const k in ZONES) {
      const q = ZONES[k],
        n = k === 'hem' ? 7 : k === 'gate' ? 4 : 7;
      for (let t = 0; t < n; t++) {
        const a = (t / n) * 6.283 + R() * 0.7,
          b = a + 0.8 + R() * 1.1,
          r = q.r + 1.2,
          y0 = 5 + R() * 2.2,
          y1 = 5 + R() * 2.2,
          A = V(q.x + Math.cos(a) * r, 0, q.z + Math.sin(a) * r),
          C = V(q.x + Math.cos(b) * r, 0, q.z + Math.sin(b) * r);
        A.y = H(A.x, A.z) + y0 - 0.2;
        C.y = H(C.x, C.z) + y1 - 0.2;
        const pts = sagLine(A, C, 0.9 + R() * 1.1),
          color =
            k === 'ember'
              ? 0xffa05a
              : k === 'tide'
                ? 0x8ff2ea
                : k === 'gale'
                  ? 0xdfffe6
                  : k === 'stone'
                    ? 0xffd98a
                    : DYE[(t * 3 + k.length) % DYE.length];
        L.push({ pts, color });
        if (k !== 'hem' && k !== 'gate' && t % 2 === 0)
          for (const f of [4, 7, 10])
            flag(pts[f], pts[f + 1].clone().sub(pts[f]), DYE[(t + f) % DYE.length], 0.17, 0.42);
      }
    }
    for (const [a, b, n] of [
      [SPOTS.huts[0], SPOTS.huts[2], 5],
      [SPOTS.huts[1], SPOTS.huts[3], 5],
      [SPOTS.huts[0], SPOTS.huts[1], 9],
    ]) {
      const A = V(a[0], H(a[0], a[1]) + 5.0, a[1]),
        C = V(b[0], H(b[0], b[1]) + 5.0, b[1]),
        pts = sagLine(A, C, 0.55, 18);
      L.push({ pts, color: 0xffe2a8 });
      for (let f = 0; f < n; f++) {
        const k = 3 + Math.round((f * 12) / (n - 1));
        flag(pts[k], pts[k + 1].clone().sub(pts[k]), DYE[(f + n) % DYE.length], 0.4, 0.95);
      }
    }
    for (let t = 0; t < 26; t++) {
      const x = (R() - 0.5) * 120,
        z = -95 + R() * 170,
        sd = landSDF(x, z);
      if (sd > 0 || sd < -5) continue;
      const a = R() * 6.28,
        A = V(x + Math.cos(a) * 7, 0, z + Math.sin(a) * 7),
        C = V(x - Math.cos(a) * 7, 0, z - Math.sin(a) * 7);
      A.y = H(A.x, A.z) + 5.8;
      C.y = H(C.x, C.z) + 5.8;
      if (Math.abs(A.y - C.y) < 4) L.push({ pts: sagLine(A, C, 1.1), color: DYE[t % 7] });
    }
    this.threadMat = ribbonMaterial({ wide: 1, amt: 0.9 });
    scene.add(ribbons(L, this.threadMat));
    {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(flags.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(flags.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(flags.c, 3));
      g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(flags.l, 1));
      g.setIndex(flags.i);
      const m = envMaterial({ see: true, moss: false });
      m.side = THREE.DoubleSide;
      const f = new THREE.Mesh(g, m);
      f.castShadow = true;
      scene.add(f);
    }

    scene.add((this.water = buildWater(SPOTS.pools)));
    scene.add((this.sky = buildSky()));
    scene.add((this.motes = buildMotes(this.q.motes)));
    this.grass = new Grass(scene, this.q.grass);
    scene.add(
      buildShafts([
        [-6, 58, 13, 1.5],
        [6, 63, 12, 1.2],
        [1, 68, 12, 0.9],
        [-5, 26, 13, 1.6],
        [6, 20, 13, 1.3],
        [-57, 10, 12, 1.4],
        [-49, 4, 12, 1.1],
        [40, -42, 14, 1.6],
        [47, -50, 13, 1.2],
        [-41, -45, 13, 1.7],
        [-34, -52, 12, 1.1],
        [54, 20, 12, 1.2],
      ]),
    );
    for (const [x, z] of SPOTS.fissures) G.add(x, H(x, z) + 0.3, z, 5, 0xff5a1e, 0.32);
    for (const s of sc.sets.get('shroom').items)
      G.add(s.x, s.y + 0.55 * s.s, s.z, 1.15, 0x5fe8e0, 0.3);
    await progress(0.9, 'Opening your eyes');
  }

  height(x, z) {
    return groundHeight(x, z);
  }
  zone(x, z) {
    return zoneAt(x, z);
  }
  hush(x, z) {
    const d = Math.hypot(x - HUSH.x, z - HUSH.z);
    return d < this.wave ? 0 : hushAmount(x, z);
  }

  /* keep a walker on the land and out of solid things */
  confine(p, r) {
    const hit = this.blockers.push(p, r);
    let d = edgeDist(p.x, p.z) + r * 0.5 + 0.15;
    if (d > 0) {
      const e = 0.5,
        gx = edgeDist(p.x + e, p.z) - edgeDist(p.x - e, p.z),
        gz = edgeDist(p.x, p.z + e) - edgeDist(p.x, p.z - e),
        l = Math.hypot(gx, gz) || 1;
      p.x -= (gx / l) * d;
      p.z -= (gz / l) * d;
      return true;
    }
    return hit;
  }

  lightShrine(i, quiet) {
    const s = this.shrines[i];
    s.lit = true;
    this.glows.set(s.glow, quiet ? 0.7 : 1.2, 0xffb85a);
    this.glows.set(s.core, 1);
    s.pulse = quiet ? 0 : 1;
  }
  openGate(now) {
    this.gateGoal = 1;
    if (now) this.gateOpen = 0.999;
    for (const b of this.gateBlocks) b.off = true;
  }
  /* after the Warden is freed: color rolls back out across the whole forest */
  releaseColor(now) {
    this.waving = true;
    this.wave = now ? 400 : 0;
  }

  update(dt, camera, focus) {
    this.t += dt;
    env.uTime.value = this.t;
    shared.uTime.value = this.t;
    env.uFocus.value.copy(focus);
    env.uSee.value.set(focus.x, focus.y + 1.0, focus.z);
    if (this.waving) this.wave = Math.min(400, this.wave + dt * (14 + this.wave * 0.16));
    env.uWave.value = this.waving ? this.wave : -100;
    if (this.gateGoal && this.gateOpen < 1) {
      this.gateOpen = Math.min(1, this.gateOpen + dt / 2.6);
      this.web.material.uniforms.uOpen.value = this.gateOpen;
      this.glows.set(this.gateGlow, 0.05 * (1 - this.gateOpen));
      if (this.gateOpen >= 1) this.web.visible = false;
    }
    for (const s of this.shrines)
      if (s.pulse > 0) {
        s.pulse = Math.max(0, s.pulse - dt * 0.8);
        this.glows.set(s.glow, 0.7 + s.pulse * 0.9);
      }
    // blend the mood of nearby zones
    const w = zoneWeights(focus.x, focus.z, this.w),
      hz = this.hush(focus.x, focus.z),
      F = this.fogC.setRGB(0, 0, 0),
      sun = this.sun.color.setRGB(0, 0, 0),
      sky = this.hemi.color.setRGB(0, 0, 0),
      gnd = this.hemi.groundColor.setRGB(0, 0, 0),
      mu = this.motes.material.uniforms;
    mu.uCol.value.setRGB(0, 0, 0);
    mu.uCol2.value.setRGB(0, 0, 0);
    mu.uVel.value.set(0, 0, 0);
    let sz = 0;
    for (const k in w) {
      const m = mood[k],
        q = w[k];
      if (q < 0.002) continue;
      sun.r += m.sun.r * q;
      sun.g += m.sun.g * q;
      sun.b += m.sun.b * q;
      sky.r += m.sky.r * q;
      sky.g += m.sky.g * q;
      sky.b += m.sky.b * q;
      gnd.r += m.gnd.r * q;
      gnd.g += m.gnd.g * q;
      gnd.b += m.gnd.b * q;
      for (const [u, c] of [
        [mu.uCol, m.a],
        [mu.uCol2, m.b],
      ]) {
        u.value.r += c.r * q;
        u.value.g += c.g * q;
        u.value.b += c.b * q;
      }
      mu.uVel.value.addScaledVector(m.vel, q);
      sz += m.size * q;
    }
    if (hz > 0) {
      const q = hz * 0.9;
      sun.lerp(PALE.sun, q);
      sky.lerp(PALE.sky, q);
      gnd.lerp(PALE.gnd, q);
      mu.uCol.value.lerp(PALE.mote, q);
      mu.uCol2.value.lerp(PALE.mote, q);
    }
    dyeAt(focus.x, focus.z, 'fog', F);
    if (this.waving) {
      const c = this._c.set(0x7f9fb8);
      F.lerp(c, 0.5 * Math.min(1, this.wave / 60));
    }
    if (hz > 0) {
      const l = F.r * 0.32 + F.g * 0.5 + F.b * 0.18;
      F.lerp(this._c.setRGB(l * 1.12, l * 1.12, l * 1.3), hz * 0.92);
    }
    mu.uSize.value = sz * (1 + 0.4 * this.hours.night);
    mu.uOff.value.addScaledVector(mu.uVel.value, dt);
    this.hours.update(dt);
    this.hours.paint(sun, sky, gnd, F, this.sky);
    if (this.loomGlow != null)
      this.glows.set(this.loomGlow, 0.1 + 0.16 * (this.loomRich || 0) + 0.12 * this.hours.night);
    this.scene.fog.color.copy(F);
    this.sky.material.uniforms.uHaze.value.copy(F);
    const I = this.sun.intensity / Math.PI,
      J = this.hemi.intensity / Math.PI,
      gu = this.grass.m.uniforms;
    gu.uSunCol.value.setRGB(sun.r * I, sun.g * I, sun.b * I);
    gu.uSkyCol.value.setRGB(
      (sky.r * 0.75 + gnd.r * 0.25) * J,
      (sky.g * 0.75 + gnd.g * 0.25) * J,
      (sky.b * 0.75 + gnd.b * 0.25) * J,
    );
    // sun follows you; snapped to whole shadow texels so edges do not crawl
    const step = (34 / this.q.shadowSize) * 2,
      sx = Math.round((focus.x + 0) / step) * step,
      szz = Math.round((focus.z - 4) / step) * step;
    this.sun.target.position.set(sx, focus.y, szz);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 34);
    this.sky.position.copy(camera.position);
    this.scatter.update(camera, false, focus);
    this.grass.update(focus.x, focus.z - 6);
  }
  settle(camera, focus) {
    this.grass.update(focus.x, focus.z - 6, true);
    this.scatter.update(camera, true, focus);
  }
}
