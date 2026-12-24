// KINMESH — a sculpted body turned into something Three.js can draw and pose.
import * as THREE from '../three.js';
import { buildBody } from './body.js';
import { express } from './genome.js';
import { paintMaterial, inkMaterial, kinUniforms } from './look.js';

/* Sculpting takes a few dozen milliseconds, so finished bodies are kept and shared. */
const cache = new Map();
const MAX_KEPT = 40;
const hash = s => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
};
export const bodyKey = (gene, stage) =>
  hash(
    JSON.stringify([gene.shape, gene.features, gene.colors.accent, gene.colors.dark, gene.seed]),
  ) +
  ':' +
  stage;

export function geometryFrom(b) {
  const g = new THREE.BufferGeometry(),
    A = (n, a, k, norm) => g.setAttribute(n, new THREE.BufferAttribute(a, k, norm));
  A('position', b.pos, 3);
  A('normal', b.nor, 3);
  A('aCol', b.col, 3);
  A('aMask', b.mask, 4);
  A('aInfo', b.info, 4);
  A('skinIndex', b.si, 4);
  A('skinWeight', b.sw, 4);
  g.setIndex(new THREE.BufferAttribute(b.nv > 65535 ? b.idx : new Uint16Array(b.idx), 1));
  g.boundingSphere = new THREE.Sphere(
    new THREE.Vector3(0, b.meta.top / 2, 0),
    Math.max(b.meta.top, 2),
  );
  return g;
}

/* cell = how fine the sculpt is, in meters. Leave it out for a normal kin; giants use a smaller
   number, and the crowd in Giants mode a larger one. */
export function bodyFor(gene, stage, cell) {
  const key = bodyKey(gene, stage) + (cell ? '@' + cell : '');
  let e = cache.get(key);
  if (e) {
    cache.delete(key);
    cache.set(key, e);
    return e;
  }
  const { shape, features } = express(gene, stage);
  const b = buildBody(shape, features, gene.seed, cell || (gene.shape.size > 2 ? 0.038 : 0.048));
  e = { key, geometry: geometryFrom(b), bones: b.bones, boneId: b.boneId, meta: b.meta, users: 0 };
  cache.set(key, e);
  if (cache.size > MAX_KEPT)
    for (const [k, v] of cache) {
      if (v.users <= 0 && k !== key) {
        v.geometry.dispose();
        cache.delete(k);
        if (cache.size <= MAX_KEPT) break;
      }
    }
  return e;
}
export const isReady = (gene, stage) => cache.has(bodyKey(gene, stage));

/* Build a posable skeleton + painted mesh + ink outline from finished vertex data. */
export function dress(body, uniforms, ink) {
  const group = new THREE.Group(),
    bones = body.bones.map(b => {
      const B = new THREE.Bone();
      B.name = b.name;
      return B;
    });
  body.bones.forEach((b, i) => {
    const p = b.parent < 0 ? [0, 0, 0] : body.bones[b.parent].pos;
    bones[i].position.set(b.pos[0] - p[0], b.pos[1] - p[1], b.pos[2] - p[2]);
    if (b.parent >= 0) bones[b.parent].add(bones[i]);
  });
  const inv = body.bones.map(b =>
    new THREE.Matrix4().makeTranslation(-b.pos[0], -b.pos[1], -b.pos[2]),
  );
  const skeleton = new THREE.Skeleton(bones, inv);
  group.add(bones[0]);
  const mesh = new THREE.SkinnedMesh(body.geometry, paintMaterial(uniforms)),
    line = new THREE.SkinnedMesh(body.geometry, inkMaterial(uniforms, ink));
  for (const m of [mesh, line]) {
    m.bind(skeleton, new THREE.Matrix4());
    m.frustumCulled = false;
    group.add(m);
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const bone = {};
  body.bones.forEach((b, i) => {
    bone[b.name] = bones[i];
    bones[i].userData.rest = bones[i].position.clone();
  });
  return { group, mesh, line, skeleton, bone, bones };
}

export class KinMesh {
  constructor(gene, stage, opts = {}) {
    this.gene = gene;
    this.stage = stage;
    this.body = bodyFor(gene, stage, opts.cell);
    this.body.users++;
    this.meta = this.body.meta;
    this.u = kinUniforms(gene, this.meta);
    const ink = new THREE.Color(gene.colors.dark).multiplyScalar(0.5);
    Object.assign(this, dress(this.body, this.u, ink));
  }
  set hush(v) {
    this.u.uHush.value = v;
  }
  get hush() {
    return this.u.uHush.value;
  }
  inkColor(hex, amt = 1) {
    this.line.material.userData.u.uInk.value.set(hex);
    this.line.material.userData.u.uInkAmt.value = amt;
  }
  resetInk() {
    this.line.material.userData.u.uInk.value.set(this.gene.colors.dark).multiplyScalar(0.5);
    this.line.material.userData.u.uInkAmt.value = 1;
  }
  dispose() {
    this.body.users--;
    this.group.removeFromParent();
    this.mesh.material.dispose();
    this.line.material.dispose();
    this.skeleton.dispose();
  }
}
