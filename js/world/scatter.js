// SCATTER — draws hundreds of trees and rocks in a handful of calls. Only what the camera
// can see is sent to the screen, and far copies use a lighter model.
import * as THREE from '../three.js';

export class Scatter {
  constructor(scene) {
    this.scene = scene;
    this.sets = new Map();
    this.frustum = new THREE.Frustum();
    this.pm = new THREE.Matrix4();
    this.sph = new THREE.Sphere();
    this.maxDist = 78;
    this.tick = 0;
    this.nearScale = 1;
  }
  /* near/far geometries (far may be null), material, cap = most copies drawn at once */
  kind(name, near, far, mat, o = {}) {
    const cap = o.cap || 60,
      make = (g, shadow) => {
        const G = g;
        const t = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
        t.setUsage(THREE.DynamicDrawUsage);
        G.setAttribute('aTint', t);
        const m = new THREE.InstancedMesh(G, mat, cap);
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.count = 0;
        m.frustumCulled = false;
        m.castShadow = shadow;
        m.receiveShadow = o.receive ?? true;
        this.scene.add(m);
        return m;
      };
    const casts = o.shadow ?? true,
      N = make(near, casts && !far),
      F = far ? make(far, false) : null;
    // Close trees throw shadows using the light model. This copy is drawn only while shadows are made: during the real picture it empties itself.
    let K = null;
    if (F && casts) {
      K = new THREE.InstancedMesh(far, mat, 40);
      K.count = 0;
      K.userData.n = 0;
      K.frustumCulled = false;
      K.castShadow = true;
      K.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      K.onBeforeRender = () => {
        K.count = 0;
      };
      K.onAfterRender = () => {
        K.count = K.userData.n;
      };
      this.scene.add(K);
    }
    this.sets.set(name, {
      items: [],
      near: N,
      far: F,
      caster: K,
      cap,
      split: o.split || 30,
      r: near.boundingSphere.radius,
      cy: near.boundingSphere.center.y,
      max: o.max || 999,
    });
  }
  add(name, x, y, z, s = 1, ry = 0, tint = null, sy = s) {
    const it = {
      x,
      y,
      z,
      s,
      m: new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry),
        new THREE.Vector3(s, sy, s),
      ),
      tint: tint ? [tint.r, tint.g, tint.b] : [1, 1, 1],
      hide: false,
    };
    this.sets.get(name).items.push(it);
    return it;
  }
  update(camera, force, focus) {
    if (!force && this.tick++ % 5) return;
    this.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.pm);
    const c = camera.position;
    for (const S of this.sets.values()) {
      let a = 0,
        b = 0;
      const close = S.close || (S.close = []);
      close.length = 0;
      const N = S.near,
        F = S.far,
        nt = N.geometry.attributes.aTint.array,
        ft = F && F.geometry.attributes.aTint.array,
        lim = Math.min(this.maxDist, S.max);
      for (const it of S.items) {
        if (it.hide) continue;
        const dx = it.x - c.x,
          dz = it.z - c.z,
          d = Math.sqrt(dx * dx + dz * dz);
        if (d > lim) continue;
        this.sph.center.set(it.x, it.y + S.cy * it.s, it.z);
        this.sph.radius = S.r * it.s + 3; // +3 so shadows from just off screen still show
        if (!this.frustum.intersectsSphere(this.sph)) continue;
        if (
          S.caster &&
          focus &&
          close.length < 40 &&
          Math.hypot(it.x - focus.x, it.z - focus.z) < 23
        )
          close.push(it);
        if (F && d > S.split * this.nearScale) {
          if (b < S.cap) {
            it.m.toArray(F.instanceMatrix.array, b * 16);
            ft.set(it.tint, b * 3);
            b++;
          }
        } else if (a < S.cap) {
          it.m.toArray(N.instanceMatrix.array, a * 16);
          nt.set(it.tint, a * 3);
          a++;
        }
      }
      if (S.caster) {
        const K = S.caster;
        close.forEach((it, i) => it.m.toArray(K.instanceMatrix.array, i * 16));
        K.count = K.userData.n = close.length;
        K.visible = close.length > 0;
        K.instanceMatrix.needsUpdate = true;
      }
      for (const [M, n] of [
        [N, a],
        [F, b],
      ])
        if (M) {
          if (n || M.count) {
            M.instanceMatrix.needsUpdate = true;
            M.geometry.attributes.aTint.needsUpdate = true;
          }
          M.count = n;
          M.visible = n > 0;
        }
    }
  }
}

/* Circles you cannot walk through, kept in a grid so checks stay cheap. */
export class Blockers {
  constructor() {
    this.g = new Map();
    this.C = 7;
  }
  add(x, z, r) {
    const o = { x, z, r };
    const c = this.C;
    for (let i = Math.floor((x - r - 1) / c); i <= Math.floor((x + r + 1) / c); i++)
      for (let j = Math.floor((z - r - 1) / c); j <= Math.floor((z + r + 1) / c); j++) {
        const k = i * 1000 + j;
        if (!this.g.has(k)) this.g.set(k, []);
        this.g.get(k).push(o);
      }
    return o;
  }
  push(p, r) {
    const L = this.g.get(Math.floor(p.x / this.C) * 1000 + Math.floor(p.z / this.C));
    if (!L) return false;
    let hit = false;
    for (const o of L) {
      if (o.off) continue;
      const dx = p.x - o.x,
        dz = p.z - o.z,
        d = Math.hypot(dx, dz),
        m = r + o.r;
      if (d < m) {
        const k = d > 1e-4 ? m / d : 1;
        p.x = o.x + (d > 1e-4 ? dx * k : m);
        p.z = o.z + dz * k;
        hit = true;
      }
    }
    return hit;
  }
}
