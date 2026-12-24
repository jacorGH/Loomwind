// CROWD — draws a whole army cheaply. Every squad shares one low-detail body, and instead of a
// skeleton each, the kinlings are posed from a flip book: a texture that holds the body in every
// pose it will ever need. Sixty of them cost about as much to draw as three full kin.
import * as THREE from '../three.js';
import { KinMesh, bodyKey } from '../kin/kinmesh.js';
import { Rig } from '../kin/rig.js';
import {
  paintMaterial,
  inkMaterial,
  kinUniforms,
  crowdPaint,
  crowdInk,
  crowdDepth,
} from '../kin/look.js';

const CELL = 0.117, // how coarse the bodies are, in meters. Smaller is prettier and slower
  CELL_THIN = 0.095, // finer for insects, whose thin legs would vanish otherwise
  WIDEST = 4096; // points of skin a body may have: the widest texture every phone can hold
const TAU = Math.PI * 2;

/* The flip book. n = pictures in the clip, and whether it runs round and round. */
export const CLIPS = {
  idle: { n: 8, loop: true },
  run: { n: 10, loop: true },
  bite: { n: 8, loop: true },
  cheer: { n: 10, loop: true },
  tug: { n: 8, loop: true }, // hauling on a knot
  sleep: { n: 2, loop: true },
};
{
  let row = 0;
  for (const k in CLIPS) {
    CLIPS[k].row = row;
    row += CLIPS[k].n;
  }
}
const ROWS = Object.values(CLIPS).reduce((s, c) => s + c.n, 0);

/* Pose the full rig, picture by picture, and write down where every point of the skin ends up. */
function bake(gene, stage) {
  let cell = gene.shape.legs.kind === 'insect' ? CELL_THIN : CELL,
    km = new KinMesh(gene, stage, { cell });
  while (km.body.geometry.attributes.position.count > WIDEST) {
    km.dispose();
    km = new KinMesh(gene, stage, { cell: (cell *= 1.15) });
  }
  const rig = new Rig(km),
    g = km.body.geometry,
    P = g.attributes.position.array,
    N = g.attributes.normal.array,
    SI = g.attributes.skinIndex.array,
    SW = g.attributes.skinWeight.array,
    count = P.length / 3,
    half = THREE.DataUtils.toHalfFloat,
    data = new Uint16Array(count * ROWS * 2 * 4),
    B = km.skeleton.bones,
    inv = km.skeleton.boneInverses,
    mats = B.map(() => new THREE.Matrix4()),
    M = km.meta,
    fly = M.hover > 0.25;
  const shoot = row => {
    km.group.updateMatrixWorld(true);
    B.forEach((b, i) => mats[i].multiplyMatrices(b.matrixWorld, inv[i]));
    for (let i = 0; i < count; i++) {
      let x = 0,
        y = 0,
        z = 0,
        a = 0,
        b = 0,
        c = 0;
      const px = P[i * 3],
        py = P[i * 3 + 1],
        pz = P[i * 3 + 2],
        nx = N[i * 3],
        ny = N[i * 3 + 1],
        nz = N[i * 3 + 2];
      for (let k = 0; k < 4; k++) {
        const w = SW[i * 4 + k];
        if (w <= 0) continue;
        const e = mats[SI[i * 4 + k]].elements;
        x += w * (e[0] * px + e[4] * py + e[8] * pz + e[12]);
        y += w * (e[1] * px + e[5] * py + e[9] * pz + e[13]);
        z += w * (e[2] * px + e[6] * py + e[10] * pz + e[14]);
        a += w * (e[0] * nx + e[4] * ny + e[8] * nz);
        b += w * (e[1] * nx + e[5] * ny + e[9] * nz);
        c += w * (e[2] * nx + e[6] * ny + e[10] * nz);
      }
      const o = (row * count + i) * 4,
        q = ((row + ROWS) * count + i) * 4;
      data[o] = half(x);
      data[o + 1] = half(y);
      data[o + 2] = half(z);
      data[q] = half(a);
      data[q + 1] = half(b);
      data[q + 2] = half(c);
    }
  };
  /* Run a clip twice round to settle, then photograph the third time. Because the clock jumps back
     by a whole number of wing beats each lap, the last picture leads smoothly into the first. */
  const film = (name, seconds, beat, each) => {
    const C = CLIPS[name],
      dt = seconds / C.n,
      span = M.wingPairs ? Math.max(1, Math.round((seconds * beat) / TAU)) * (TAU / beat) : seconds,
      t0 = 3,
      turn = rig.phase;
    for (let lap = 0; lap < 3; lap++)
      for (let i = 0; i < C.n; i++) {
        rig.t = t0 + (span * i) / C.n - dt;
        each?.(i / C.n, turn);
        rig.update(dt);
        if (lap === 2) shoot(C.row + i);
      }
  };
  rig.speed = 0;
  film('idle', fly ? TAU / 6 : 2.4, 12);
  rig.speed = 1;
  film('run', 0.5, fly ? 17 : 13, (k, turn) => {
    // one full stride per lap: the rig adds its own share, so take that away first
    rig.phase = turn + k * TAU;
  });
  rig.speed = 0;
  film('bite', 0.5, 12, k => k === 0 && rig.play('bite', 0.5));
  rig.act = null;
  film('cheer', 0.9, 12, k => k === 0 && rig.play('cheer', 0.9));
  rig.act = null;
  rig.pose = 'bound';
  rig.poseW = 1;
  rig.thrash = 0.35;
  film('tug', 0.6, 12);
  rig.pose = 'rest';
  film('sleep', 2, 12);
  const tex = new THREE.DataTexture(data, count, ROWS * 2, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  const geometry = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'aCol', 'aMask', 'aInfo'])
    geometry.setAttribute(k, g.attributes[k]);
  const id = new Float32Array(count);
  for (let i = 0; i < count; i++) id[i] = i;
  geometry.setAttribute('aId', new THREE.BufferAttribute(id, 1));
  geometry.setIndex(g.index);
  km.dispose();
  return { geometry, tex, meta: M, tris: g.index.count / 3 };
}

/* finished flip books are kept, so a squad that comes back does not have to be filmed again */
const books = new Map(),
  KEEP = 14;
export function bookFor(gene, stage) {
  const key = bodyKey(gene, stage);
  let b = books.get(key);
  if (!b) {
    b = bake(gene, stage);
    b.key = key;
    b.users = 0;
    books.set(key, b);
    if (books.size > KEEP)
      for (const [k, o] of books)
        if (o.users <= 0 && k !== key) {
          o.tex.dispose();
          books.delete(k);
          break;
        }
  }
  return b;
}

const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(0, 0, 0, 'YXZ'),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3();

/* everyone of one kind and one age */
class Flock {
  constructor(scene, gene, stage, room) {
    this.book = bookFor(gene, stage);
    this.book.users++;
    this.meta = this.book.meta;
    this.room = room;
    this.n = 0;
    const u = (this.u = {
      ...kinUniforms(gene, this.meta),
      uBook: { value: this.book.tex },
      uRows: { value: ROWS },
    });
    const g = (this.g = this.book.geometry.clone()),
      at = (name, k) => {
        const a = new THREE.InstancedBufferAttribute(new Float32Array(room * k), k);
        a.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(name, a);
        return a;
      };
    this.aPose = at('aPose', 4); // picture A, picture B, blend, see-through
    this.aState = at('aState', 4); // flash, gone, blink, mood
    const paint = crowdPaint(paintMaterial(u)),
      ink = crowdInk(inkMaterial(u, new THREE.Color(gene.colors.dark).multiplyScalar(0.5)), u),
      depth = crowdDepth(u);
    this.paint = new THREE.InstancedMesh(g, paint, room);
    this.line = new THREE.InstancedMesh(g, ink, room);
    this.line.instanceMatrix = this.paint.instanceMatrix; // both are always in the same place
    this.paint.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.paint.customDepthMaterial = depth;
    this.paint.castShadow = true;
    // only the first `cast` of them are drawn into the shadow map
    this.cast = 0;
    this.paint.onBeforeShadow = () => (this.paint.count = this.cast);
    this.paint.onAfterShadow = () => (this.paint.count = this.n);
    this.paint.receiveShadow = true;
    for (const m of [this.paint, this.line]) {
      m.frustumCulled = false;
      m.count = 0;
      scene.add(m);
    }
  }
  put(x, y, z, yaw, tiltX, tiltZ, s, squash, rowA, rowB, mix, fade, flash, gone, blink, mood) {
    const i = this.n;
    if (i >= this.room) return;
    this.n++;
    _e.set(tiltX, yaw, tiltZ);
    _m.compose(
      _p.set(x, y, z),
      _q.setFromEuler(_e),
      _s.set(s * (2 - squash), s * squash, s * (2 - squash)),
    );
    _m.toArray(this.paint.instanceMatrix.array, i * 16);
    const a = this.aPose.array,
      b = this.aState.array,
      k = i * 4;
    a[k] = rowA;
    a[k + 1] = rowB;
    a[k + 2] = mix;
    a[k + 3] = fade;
    b[k] = flash;
    b[k + 1] = gone;
    b[k + 2] = blink;
    b[k + 3] = mood;
  }
  end() {
    this.paint.count = this.line.count = this.n;
    this.paint.visible = this.line.visible = this.n > 0;
    if (!this.n) return;
    this.paint.instanceMatrix.needsUpdate = true;
    this.aPose.needsUpdate = this.aState.needsUpdate = true;
  }
  dispose() {
    this.book.users--;
    for (const m of [this.paint, this.line]) {
      m.removeFromParent();
      m.material.dispose();
    }
    this.paint.customDepthMaterial.dispose();
    this.paint.dispose();
    this.g.dispose();
  }
}

/* The whole army. Each frame: begin(), put() everyone, end(). */
export class Crowd {
  constructor(scene, room) {
    this.scene = scene;
    this.room = room;
    this.flocks = new Map();
  }
  flock(gene, stage) {
    const key = bodyKey(gene, stage);
    let f = this.flocks.get(key);
    if (!f) this.flocks.set(key, (f = new Flock(this.scene, gene, stage, this.room)));
    return f;
  }
  /* put the ones with true shadows first, then call rest(), then put the others */
  begin() {
    for (const f of this.flocks.values()) f.n = f.cast = 0;
  }
  rest() {
    for (const f of this.flocks.values()) f.cast = f.n;
  }
  end() {
    for (const f of this.flocks.values()) f.end();
  }
  /* let go of bodies nobody uses any more: [gene, stage] pairs that are still wanted */
  keepOnly(wanted) {
    const keys = new Set(wanted.map(([g, s]) => bodyKey(g, s)));
    for (const [k, f] of this.flocks)
      if (!keys.has(k)) {
        f.dispose();
        this.flocks.delete(k);
      }
  }
  dispose() {
    for (const f of this.flocks.values()) f.dispose();
    this.flocks.clear();
  }
}
