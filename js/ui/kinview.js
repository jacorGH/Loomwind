// KINVIEW — portraits for the hoops, and the little stage where kin turn round in menus.
import * as THREE from '../three.js';
import { KinMesh, bodyKey } from '../kin/kinmesh.js';
import { Rig } from '../kin/rig.js';
import { elementOf, stageOf } from '../kin/genome.js';
import { ELEMENTS } from '../kin/elements.js';
import { shared, ramp } from '../kin/look.js';
import { env } from '../world/envlook.js';
import { cocoonMesh } from '../game/fx.js';
import { clamp, damp, lerp, rand, smooth, TAU } from '../core/util.js';

const lights = s => {
  const k = new THREE.DirectionalLight(0xffebcb, 2.7);
  k.position.set(-2.4, 3.6, 3.2);
  const h = new THREE.HemisphereLight(0xb9c8ff, 0x7a5e78, 1.8);
  s.add(k, h);
  return k;
};

/* ---------- portraits ---------- */
/* two kin with the same key look exactly the same: body, pattern, colors and gold */
const lookKey = (gene, stage) =>
  [bodyKey(gene, stage), gene.colors.base, gene.colors.belly, gene.gilt ? 'g' : '']
    .concat(JSON.stringify([gene.shape.pattern, gene.pattern2, gene.mix]))
    .join();

export class Portraits {
  constructor(renderer) {
    this.r = renderer;
    this.px = 168;
    this.rt = new THREE.WebGLRenderTarget(this.px, this.px, {
      samples: 4,
      colorSpace: THREE.SRGBColorSpace,
    });
    this.s = new THREE.Scene();
    lights(this.s);
    this.c = new THREE.PerspectiveCamera(24, 1, 0.1, 40);
    this.map = new Map();
    this.buf = new Uint8Array(this.px * this.px * 4);
    this.cv = document.createElement('canvas');
    this.cv.width = this.cv.height = this.px;
  }
  key(gene, stage, dim) {
    return lookKey(gene, stage) + (dim ? 'd' : '');
  }
  get(gene, stage, dim = false) {
    const k = this.key(gene, stage, dim),
      hit = this.map.get(k);
    if (hit) return hit;
    const r = this.r,
      m = new KinMesh(gene, stage),
      g = m.group,
      M = m.meta;
    m.hush = dim ? 0.95 : 0;
    const rig = new Rig(m);
    rig.stiff = 60;
    for (let i = 0; i < 4; i++) rig.update(0.05);
    m.u.uBlink.value = 0;
    this.s.add(g);
    g.rotation.y = 0.55;
    const look = new THREE.Vector3(M.headC[0], M.headC[1], M.headC[2])
        .lerp(new THREE.Vector3(0, M.top * 0.5, 0), 0.3)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.55),
      R = Math.max(0.5, gene.shape.head.r * 2.15),
      d = R / Math.tan((12 * Math.PI) / 180);
    this.c.position.set(look.x, look.y + d * 0.16, look.z + d);
    this.c.lookAt(look);
    this.c.updateMatrixWorld();
    const old = r.getRenderTarget(),
      cc = new THREE.Color();
    r.getClearColor(cc);
    const ca = r.getClearAlpha(),
      sh = r.shadowMap.enabled;
    r.shadowMap.enabled = false;
    r.setRenderTarget(this.rt);
    r.setClearColor(0, 0);
    r.clear();
    r.render(this.s, this.c);
    r.readRenderTargetPixels(this.rt, 0, 0, this.px, this.px, this.buf);
    r.setRenderTarget(old);
    r.setClearColor(cc, ca);
    r.shadowMap.enabled = sh;
    m.dispose();
    const x = this.cv.getContext('2d'),
      im = x.createImageData(this.px, this.px),
      n = this.px;
    for (let y = 0; y < n; y++)
      for (let i = 0; i < n * 4; i += 4) {
        const a = (n - 1 - y) * n * 4 + i,
          b = y * n * 4 + i,
          al = this.buf[a + 3] || 1;
        im.data[b] = Math.min(255, (this.buf[a] * 255) / al);
        im.data[b + 1] = Math.min(255, (this.buf[a + 1] * 255) / al);
        im.data[b + 2] = Math.min(255, (this.buf[a + 2] * 255) / al);
        im.data[b + 3] = this.buf[a + 3];
      }
    x.putImageData(im, 0, 0);
    const url = this.cv.toDataURL('image/png');
    if (this.map.size > 190) this.map.delete(this.map.keys().next().value);
    this.map.set(k, url);
    return url;
  }
  of(kin) {
    return this.get(kin.gene, stageOf(kin.level));
  }
}

/* ---------- the stage ---------- */
export class Stage {
  constructor() {
    this.on = false;
    const s = (this.s = new THREE.Scene());
    this.c = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
    this.key = lights(s);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    const k = this.key.shadow.camera;
    k.left = k.bottom = -3.2;
    k.right = k.top = 3.2;
    k.far = 14;
    this.key.shadow.normalBias = 0.03;
    this.key.shadow.bias = -0.0015;
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.9, 0.16, 48),
      new THREE.MeshToonMaterial({ color: 0x4a4488, gradientMap: ramp }),
    );
    floor.position.y = -0.08;
    floor.receiveShadow = true;
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(1.77, 0.035, 8, 60),
      new THREE.MeshBasicMaterial({ color: 0xf0b43c }),
    );
    rim.rotation.x = Math.PI / 2;
    s.add(floor, rim);
    this.floor = floor;
    this.rim = rim;
    const bg = new THREE.Mesh(
      new THREE.SphereGeometry(30, 20, 12),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { uTime: env.uTime, uC: { value: new THREE.Color(0xf0b43c) } },
        vertexShader:
          'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader:
          'varying vec3 vD; uniform float uTime; uniform vec3 uC; void main(){ vec3 d=normalize(vD); float y=d.y; vec3 c=mix(vec3(.035,.045,.17),vec3(.085,.10,.33),smoothstep(-.4,.35,y)); float a=atan(d.x,d.z)*26.; float w=smoothstep(.16,.0,abs(fract(a+.03*sin(y*12.+uTime))-.5)); c+=mix(vec3(.12,.14,.4),uC*.32,.5)*w*smoothstep(-.35,.25,y)*.55; gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}',
      }),
    );
    this.bg = bg;
    s.add(bg);
    this.yaw = 0.6;
    this.spin = 0;
    this.vy = 0;
    this.actors = {};
    this.t = 0;
    this.cocoon = cocoonMesh();
    s.add(this.cocoon);
    this.sp = [];
    this.pts = this.makePoints();
    s.add(this.pts);
    this.frame = { y: 0.5, w: 1, h: 1 };
    this.scene = null;
  }
  makePoints() {
    const n = 420,
      g = new THREE.BufferGeometry();
    this.pp = new Float32Array(n * 3);
    this.pc = new Float32Array(n * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.pp, 3));
    g.setAttribute('aC', new THREE.BufferAttribute(this.pc, 4));
    const o = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uPx: { value: 1000 } },
        vertexShader:
          'attribute vec4 aC; varying vec4 vC; uniform float uPx; void main(){ vC=aC; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=uPx*.055/max(.5,-mv.z); }',
        fragmentShader:
          'varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,0.,d); gl_FragColor=vec4(vC.rgb,a*a*vC.a);\n#include <colorspace_fragment>\n}',
      }),
    );
    o.frustumCulled = false;
    return o;
  }
  spray(x, y, z, vx, vy, vz, life, col, pull = 0) {
    if (this.sp.length < 420)
      this.sp.push({ x, y, z, vx, vy, vz, l: life, m: life, c: new THREE.Color(col), pull });
  }
  /* put kin on stage. slots: child, body, spirit, solo */
  put(slot, kin, o = {}) {
    const a = this.actors[slot];
    if (!kin) {
      if (a) {
        a.km.dispose();
        delete this.actors[slot];
      }
      return;
    }
    const st = o.stage || stageOf(kin.level),
      k = lookKey(kin.gene, st);
    if (a && a.k === k) {
      a.kin = kin;
      return;
    }
    if (a) a.km.dispose();
    const km = new KinMesh(kin.gene, st),
      rig = new Rig(km);
    this.s.add(km.group);
    const sc = (kin.gene.shape.size || 1) * [0.86, 1, 1.12][st - 1];
    km.group.scale.setScalar(sc);
    this.actors[slot] = { km, rig, kin, k, sc, a: 0, x: 0, z: 0, y: 0, s: 1, yaw: 0, st };
    return this.actors[slot];
  }
  /* a person on the stage instead of a kin */
  guest(h) {
    this.put('solo', null);
    this.s.add(h.group);
    const km = { group: h.group, meta: { top: 1.62, radius: 0.5 }, dispose: () => h.dispose() };
    this.actors.solo = { km, rig: h.rig, sc: 0.78, a: 0, k: '' };
  }
  clear() {
    for (const s in this.actors) this.actors[s].km.dispose();
    this.actors = {};
    this.cocoon.visible = false;
    this.sp.length = 0;
    this.seq = null;
  }
  show(mode) {
    this.on = true;
    this.mode = mode;
    this.t = 0;
  }
  hide() {
    this.on = false;
    this.clear();
  }
  drag(dx) {
    this.yaw += dx * 0.011;
    this.vy = dx * 0.6;
  }
  tint(el) {
    this.bg.material.uniforms.uC.value.set(ELEMENTS[el]?.color ?? 0xf0b43c);
  }

  /* two kin unravel into one: resolves when the child stands there */
  ceremony(onReveal) {
    return new Promise(res => {
      const { body, spirit } = this.actors,
        child = this.actors.child;
      if (child) child.km.group.visible = false;
      this.seq = { t: 0, body, spirit, child, res, onReveal, done: false, skip: false };
      this.spin = 0;
    });
  }
  runSeq(dt) {
    const q = this.seq;
    if (!q) return;
    q.t += dt * (q.skip ? 6 : 1);
    const t = q.t,
      C = this.cocoon,
      u = C.material.uniforms;
    [
      [q.body, -1],
      [q.spirit, 1],
    ].forEach(([a, s]) => {
      if (!a) return;
      const k = smooth(0, 1.5, t),
        ang = (s * Math.PI) / 2 + k * 2.4 + t * t * 0.55,
        r = lerp(1.45, 0.25, smooth(0.9, 2.9, t));
      a.px = Math.sin(ang) * r;
      a.pz = Math.cos(ang) * r * 0.75;
      a.py = 0.25 * smooth(0.4, 2, t) + 0.35 * smooth(1.8, 3, t);
      a.ps = lerp(0.62, 0.42, smooth(1.2, 3, t));
      a.pyaw = ang + (Math.PI / 2) * -s;
      a.km.u.uGone.value = smooth(1.5, 2.9, t);
      a.km.u.uFlash.value = 0.25 * smooth(1, 2.6, t);
      if (t > 0.9 && t < 3)
        for (let i = 0; i < 4; i++) {
          const b = rand(0, TAU);
          this.spray(
            a.px + Math.cos(b) * 0.25,
            a.py + rand(0.05, 0.6),
            a.pz + Math.sin(b) * 0.25,
            Math.cos(ang) * 1.6 * s,
            rand(0.2, 1),
            -Math.sin(ang) * 1.6 * s,
            rand(0.5, 1.1),
            i % 2 ? ELEMENTS[elementOf(a.kin)].glow : 0xfff0cc,
            3.4,
          );
        }
    });
    C.visible = t > 1.4 && t < 3.75;
    if (C.visible) {
      const h = q.child ? q.child.km.meta.top * q.child.sc * 0.5 : 0.5;
      C.position.set(0, 0.62, 0);
      const p = 1 + 0.06 * Math.sin(t * 22) * smooth(2.9, 3.6, t);
      C.scale.set(0.62 * p, Math.max(0.62, h) * p, 0.62 * p);
      C.rotation.y += dt * (5 + t * 4);
      u.uWrap.value = smooth(1.4, 2.9, t);
      u.uSolid.value = smooth(2.2, 3.2, t);
      u.uGlow.value = smooth(3, 3.7, t);
    }
    if (!q.done && t > 3.7) {
      q.done = true;
      if (q.body) q.body.km.group.visible = false;
      if (q.spirit) q.spirit.km.group.visible = false;
      if (q.child) {
        q.child.km.group.visible = true;
        q.child.km.u.uFlash.value = 1;
        q.child.rig.play('roar', 1.3);
        q.pop = 1;
        const g = ELEMENTS[elementOf(q.child.kin)];
        for (let i = 0; i < 150; i++) {
          const b = rand(0, TAU),
            v = rand(1.2, 5);
          this.spray(
            0,
            0.6,
            0,
            Math.cos(b) * v,
            rand(-0.5, 3.4),
            Math.sin(b) * v,
            rand(0.5, 1.4),
            i % 3 ? g.glow : 0xfff3d6,
          );
        }
      }
      q.onReveal?.();
    }
    if (q.child && q.pop > 0) {
      q.pop = Math.max(0, q.pop - dt * 2.2);
      q.child.boost = 1 + 0.22 * q.pop * Math.sin(q.pop * 9);
      q.child.km.u.uFlash.value = Math.max(0, q.pop);
    }
    if (t > 5) {
      this.seq = null;
      if (q.child) {
        q.child.boost = 1;
        q.child.km.u.uFlash.value = 0;
      }
      q.res();
    }
  }
  update(dt, aspect, px) {
    this.t += dt;
    env.uTime.value += dt;
    shared.uTime.value = env.uTime.value;
    this.vy *= Math.exp(-3 * dt);
    this.yaw += (this.vy * 0.05 + (Math.abs(this.vy) < 0.3 && !this.seq ? 0.32 : 0)) * dt;
    this.runSeq(dt);
    const A = this.actors,
      m = this.mode;
    for (const s in A) {
      const a = A[s];
      a.a = Math.min(1, a.a + dt * 4);
      const pop = 1 - (1 - a.a) ** 3;
      let x = 0,
        z = 0,
        y = 0,
        k = 1,
        yaw = this.yaw;
      if ((s === 'body' || s === 'spirit') && m === 'loom') {
        if (this.seq) {
          x = a.px;
          y = a.py;
          z = a.pz;
          k = a.ps;
          yaw = a.pyaw;
        } else {
          x = s === 'body' ? -1.34 : 1.34;
          z = 0.3;
          y = -0.08;
          k = 0.52;
          yaw = s === 'body' ? 0.75 : -0.75;
        }
      }
      const g = a.km.group;
      g.position.set(x, y, z);
      g.rotation.y = yaw;
      g.scale.setScalar(a.sc * k * (0.4 + 0.6 * pop) * (a.boost || 1));
      a.rig.update(dt);
      if (!this.seq && Math.random() < dt * 0.12) a.rig.play('cheer', 1);
    }
    // particles
    let n = 0;
    for (let i = this.sp.length - 1; i >= 0; i--) {
      const p = this.sp[i];
      p.l -= dt;
      if (p.l <= 0) {
        this.sp.splice(i, 1);
        continue;
      }
      if (p.pull) {
        p.vx += (0 - p.x) * p.pull * dt * 3;
        p.vz += (0 - p.z) * p.pull * dt * 3;
        p.vy += (0.7 - p.y) * p.pull * dt * 2;
      }
      const f = Math.exp(-1.6 * dt);
      p.vx *= f;
      p.vy *= f;
      p.vz *= f;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }
    for (const p of this.sp) {
      this.pp.set([p.x, p.y, p.z], n * 3);
      this.pc.set([p.c.r, p.c.g, p.c.b, clamp((p.l / p.m) * 1.6)], n * 4);
      n++;
    }
    this.pts.geometry.setDrawRange(0, n);
    this.pts.geometry.attributes.position.needsUpdate =
      this.pts.geometry.attributes.aC.needsUpdate = true;
    this.pts.material.uniforms.uPx.value = px;
    // frame the subject in the free part of the screen
    const main = A.child || A.solo,
      top = main ? main.km.meta.top * main.sc : 1,
      pair = m === 'loom',
      F = this.frame,
      wide = main ? main.km.meta.radius * main.sc : 0.8;
    // half the width and half the height that must be visible, from just under the feet to the ear tips
    const high = Math.max(1.05, top),
      low = pair ? -0.34 : -0.24;
    F.w = damp(F.w, pair ? 1.72 : Math.max(0.85, wide * 0.95), 5, dt);
    F.h = damp(F.h, ((high - low) / 2) * 1.06, 5, dt);
    F.y = damp(F.y, (high + low) / 2, 5, dt);
    const v = this.view || { y0: 0, y1: 0.55, w: 1 },
      fov = (this.c.fov * Math.PI) / 180,
      dist = Math.max(F.w / (aspect * (v.w || 1)), F.h / (v.y1 - v.y0)) / Math.tan(fov / 2);
    this.c.aspect = aspect;
    const mid = (v.y0 + v.y1) / 2,
      off = (mid - 0.5) * 2 * Math.tan(fov / 2) * dist,
      ox = ((v.x ?? 0.5) - 0.5) * 2 * Math.tan(fov / 2) * dist * aspect;
    this.c.position.set(-ox, F.y - off + dist * 0.2, dist);
    this.c.lookAt(-ox, F.y - off, 0);
    this.c.updateProjectionMatrix();
    this.c.updateMatrixWorld();
  }
}
