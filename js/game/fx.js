// FX — sparks, ground marks, whirlwinds, threads and cocoons. Everything is pooled:
// nothing is created mid-fight, so phones never stutter to clean up.
import * as THREE from '../three.js';
import { ELEMENTS } from '../kin/elements.js';
import { groundHeight } from '../world/ground.js';
import { ribbonMaterial } from '../world/bits.js';
import { env } from '../world/envlook.js';
import { NOISE, uNoise } from '../core/noise.js';
import { rand, TAU, clamp } from '../core/util.js';

const C = new THREE.Color(),
  rgb = new Map();
export const colorOf = h => {
  let c = rgb.get(h);
  if (!c) {
    C.set(h);
    c = [C.r, C.g, C.b];
    rgb.set(h, c);
  }
  return c;
};
export const SHAPE = { glow: 0, spark: 1, ring: 2, leaf: 3, puff: 4, shard: 5, streak: 6 };

/* ---------- particles ---------- */
class Particles {
  constructor(scene, cap, additive) {
    this.cap = cap;
    this.n = 0;
    this.d = new Float32Array(cap * 16); // x y z vx vy vz life max size grow grav drag rot spin shape alpha
    this.col = new Float32Array(cap * 3);
    const g = (this.g = new THREE.BufferGeometry()),
      dyn = (n, k) => {
        const a = new THREE.BufferAttribute(new Float32Array(cap * k), k);
        a.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(n, a);
        return a;
      };
    this.aP = dyn('position', 3);
    this.aC = dyn('aC', 4);
    this.aS = dyn('aS', 3);
    g.setDrawRange(0, 0);
    this.m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uPx: { value: 1 } },
      vertexShader:
        'attribute vec4 aC; attribute vec3 aS; varying vec4 vC; varying vec2 vR; varying float vS; uniform float uPx; void main(){ vC=aC; vS=aS.y; vR=vec2(cos(aS.z),sin(aS.z)); vec4 mv=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(aS.x*uPx/max(.6,-mv.z),1.,480.); }',
      fragmentShader: `varying vec4 vC; varying vec2 vR; varying float vS; void main(){ vec2 p=(gl_PointCoord-.5)*2.; p=vec2(p.x*vR.x-p.y*vR.y,p.x*vR.y+p.y*vR.x); float d=length(p),a=0.; vec3 c=vC.rgb;
        if(vS<.5){ a=smoothstep(1.,0.,d); a=a*a*.75+smoothstep(.36,.14,d)*.8; }
        else if(vS<1.5){ vec2 q=abs(p); a=smoothstep(.16,.0,min(q.x,q.y)*(.6+d))*smoothstep(1.,.2,d); }
        else if(vS<2.5){ a=smoothstep(.17,.06,abs(d-.78)); }
        else if(vS<3.5){ vec2 q=p*vec2(1.,2.3); float l=1.-dot(q,q); a=step(0.,l); c*=.72+.4*step(0.,p.y)+.2*l; }
        else if(vS<4.5){ a=step(d,.92); c*=.74+.36*smoothstep(-.1,.0,-(p.x*.5+p.y)*.8+.1); }
        else if(vS<5.5){ float q=abs(p.x)*1.7+abs(p.y); a=step(q,.95); c*=.75+.5*step(0.,p.x); }
        else { a=smoothstep(.2,.0,abs(p.y)*1.6)*smoothstep(1.,.3,abs(p.x)); }
        if(a*vC.a<.01) discard; gl_FragColor=vec4(c,a*vC.a);\n#include <colorspace_fragment>\n}`,
    });
    this.o = new THREE.Points(g, this.m);
    this.o.frustumCulled = false;
    this.o.renderOrder = additive ? 7 : 6;
    scene.add(this.o);
  }
  add(x, y, z, vx, vy, vz, life, size, color, o) {
    let i = this.n;
    if (i >= this.cap) {
      i = Math.floor(Math.random() * this.cap);
    } else this.n++;
    const D = this.d,
      k = i * 16,
      c = colorOf(color);
    D[k] = x;
    D[k + 1] = y;
    D[k + 2] = z;
    D[k + 3] = vx;
    D[k + 4] = vy;
    D[k + 5] = vz;
    D[k + 6] = life;
    D[k + 7] = life;
    D[k + 8] = size;
    D[k + 9] = o?.grow ?? 0;
    D[k + 10] = o?.grav ?? 0;
    D[k + 11] = o?.drag ?? 1.5;
    D[k + 12] = o?.rot ?? Math.random() * TAU;
    D[k + 13] = o?.spin ?? 0;
    D[k + 14] = o?.shape ?? 0;
    D[k + 15] = o?.a ?? 1;
    this.col.set(c, i * 3);
  }
  update(dt) {
    const D = this.d,
      P = this.aP.array,
      A = this.aC.array,
      S = this.aS.array,
      Q = this.col;
    let n = this.n;
    for (let i = 0; i < n; i++) {
      let k = i * 16;
      D[k + 6] -= dt;
      if (D[k + 6] <= 0) {
        n--;
        if (i < n) {
          D.copyWithin(k, n * 16, n * 16 + 16);
          Q.copyWithin(i * 3, n * 3, n * 3 + 3);
        }
        i--;
        continue;
      }
      const f = Math.max(0, 1 - D[k + 11] * dt);
      D[k + 3] *= f;
      D[k + 4] = D[k + 4] * f - D[k + 10] * dt;
      D[k + 5] *= f;
      D[k] += D[k + 3] * dt;
      D[k + 1] += D[k + 4] * dt;
      D[k + 2] += D[k + 5] * dt;
      D[k + 12] += D[k + 13] * dt;
      if (D[k + 10] > 0) {
        const h = groundHeight(D[k], D[k + 2]) + 0.04;
        if (D[k + 1] < h) {
          D[k + 1] = h;
          D[k + 4] *= -0.35;
          D[k + 3] *= 0.6;
          D[k + 5] *= 0.6;
        }
      }
      const t = 1 - D[k + 6] / D[k + 7],
        a = (t < 0.12 ? t / 0.12 : 1) * (t > 0.55 ? (1 - t) / 0.45 : 1);
      P[i * 3] = D[k];
      P[i * 3 + 1] = D[k + 1];
      P[i * 3 + 2] = D[k + 2];
      A[i * 4] = Q[i * 3];
      A[i * 4 + 1] = Q[i * 3 + 1];
      A[i * 4 + 2] = Q[i * 3 + 2];
      A[i * 4 + 3] = a * D[k + 15];
      S[i * 3] = Math.max(0, D[k + 8] * (1 + D[k + 9] * t));
      S[i * 3 + 1] = D[k + 14];
      S[i * 3 + 2] = D[k + 12];
    }
    this.n = n;
    this.g.setDrawRange(0, n);
    this.o.visible = n > 0;
    if (n) this.aP.needsUpdate = this.aC.needsUpdate = this.aS.needsUpdate = true;
  }
}

/* ---------- ground marks: warnings, shockwaves, lava, roots, the target ring ---------- */
const SEG = 28,
  RINGS = 6;
export const MARK = { warn: 0, wave: 1, magma: 2, roots: 3, ice: 4, target: 5, heal: 6, shadow: 7 };
class Marks {
  constructor(scene, cap) {
    this.list = [];
    const idx = [];
    for (let a = 0; a < SEG; a++) idx.push(0, 1 + ((a + 1) % SEG), 1 + a);
    for (let r = 0; r < RINGS - 1; r++)
      for (let a = 0; a < SEG; a++) {
        const p = 1 + r * SEG + a,
          q = 1 + r * SEG + ((a + 1) % SEG);
        idx.push(p, q, p + SEG, q, q + SEG, p + SEG);
      }
    for (let i = 0; i < cap; i++) {
      const g = new THREE.BufferGeometry();
      g.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array((1 + SEG * RINGS) * 3), 3),
      );
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((1 + SEG * RINGS) * 2), 2));
      g.setIndex(idx);
      const m = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: env.uTime,
          uNoise,
          uMode: { value: 0 },
          uP: { value: 0 },
          uA: { value: 1 },
          uCol: { value: new THREE.Color() },
          uShape: { value: new THREE.Vector4() },
        },
        polygonOffset: true,
        polygonOffsetFactor: -8,
        polygonOffsetUnits: -8,
        vertexShader:
          'varying vec2 vP; void main(){ vP=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec2 vP; uniform float uTime,uMode,uP,uA; uniform vec3 uCol; uniform vec4 uShape; ${NOISE}
/* distance inside (negative) / outside the warned shape; y = 0..1 fill order */
vec2 area(vec2 p){ float R=uShape.w,l=length(p); if(uShape.x<.5) return vec2(l-R,l/R); if(uShape.x<1.5){ float a=abs(atan(p.x,p.y)); return vec2(max(l-R,(a-uShape.y)*l*step(.2,l)),l/R); } if(uShape.x<2.5) return vec2(max(abs(p.x)-uShape.y,abs(p.y-R*.5)-R*.5),p.y/R); return vec2(max(l-R,uShape.y-l),(l-uShape.y)/(R-uShape.y)); }
void main(){ vec2 p=vP; float l=length(p),R=uShape.w; vec3 c=uCol; float a=0.;
 if(uMode<.5){ vec2 d=area(p); if(d.x>0.) discard; float edge=smoothstep(-.17,-.09,d.x); float weave=smoothstep(.3,.18,abs(fract((p.x+p.y)*1.6)-.5))*.5+smoothstep(.3,.18,abs(fract((p.x-p.y)*1.6)-.5))*.5; float fill=step(d.y,uP); a=edge*.95+fill*(.3+.16*weave)+.1; c=mix(c,vec3(1.,.96,.85),edge*.25+smoothstep(.07,.0,abs(d.y-uP))*.8); a+=smoothstep(.07,.0,abs(d.y-uP))*.5; }
 else if(uMode<1.5){ float r=uP*R, b=l-r; a=smoothstep(-1.1,-.0,b)*step(b,0.); a=a*a*(1.-uP*uP*.65); c=mix(c,vec3(1.),smoothstep(-.18,0.,b)*.8); }
 else if(uMode<2.5){ vec3 q=gCell(p*1.7+uTime*vec2(.1,.05)); float e=eN(p*3.)*.35; a=smoothstep(R,R-.3,l+e); c=mix(vec3(.16,.04,.05),mix(vec3(1.,.32,.05),vec3(1.,.86,.4),smoothstep(.16,.0,q.y-q.x)),smoothstep(.36,.05,q.y-q.x)); c+=vec3(.5,.12,0.)*smoothstep(.3,.0,abs(l+e-R+.2)); a*=.95; }
 else if(uMode<3.5){ float an=atan(p.y,p.x); float v=abs(sin(an*4.+l*3.2+eN(p*2.)*2.)); a=smoothstep(.24,.12,v*l*.5)*smoothstep(R*uP,R*uP-.3,l); float fl=length(fract(p*1.1)-.5); a=max(a,smoothstep(.13,.1,fl)*step(.55,eH(floor(p*1.1)+7.))*step(l,R*uP)); c=mix(c,vec3(1.,.72,.85),smoothstep(.14,.1,fl)*step(.55,eH(floor(p*1.1)+7.))); }
 else if(uMode<4.5){ vec3 q=gCell(p*1.5); a=smoothstep(R*uP,R*uP-.25,l+eN(p*4.)*.3); c=mix(vec3(.62,.85,1.),vec3(1.),smoothstep(.1,.03,q.y-q.x)); a*=.42+.5*smoothstep(.12,.03,q.y-q.x); }
 else if(uMode<5.5){ float an=atan(p.y,p.x)+uTime*.9; float dash=smoothstep(.5,.4,abs(fract(an*1.9099)-.5)*1.35); a=smoothstep(.075,.035,abs(l-R+.12))*dash; a+=smoothstep(.09,.0,abs(l-R+.3))*.18; }
 else if(uMode<6.5){ a=smoothstep(R,R*.3,l)*.4+smoothstep(.12,.04,abs(l-R*uP)); }
 else { a=smoothstep(R,R*.25,l)*.42; c=vec3(.06,.05,.13); }
 gl_FragColor=vec4(c,clamp(a,0.,1.)*uA);\n#include <colorspace_fragment>\n}`,
      });
      const o = new THREE.Mesh(g, m);
      o.visible = false;
      o.frustumCulled = false;
      o.renderOrder = 2;
      scene.add(o);
      this.list.push({ o, g, m, on: false, t: 0 });
    }
  }
  /* shape: ['circle'] | ['cone', halfAngle] | ['line', halfWidth] | ['ring', innerRadius] */
  add(mode, x, z, r, color, life, o = {}) {
    const k =
      this.list.find(q => !q.on) ||
      this.list.reduce((a, b) => (b.life - b.t < a.life - a.t ? b : a));
    const u = k.m.uniforms,
      sh = o.shape || ['circle'];
    Object.assign(k, {
      on: true,
      t: 0,
      life,
      mode,
      x,
      z,
      r,
      yaw: o.yaw || 0,
      follow: o.follow || null,
      grow: o.grow ?? 0,
      a: o.a ?? 1,
      hold: !!o.hold,
      prog: o.prog || null,
      noticed: null,
    });
    u.uMode.value = mode;
    u.uCol.value.set(color);
    u.uShape.value.set({ circle: 0, cone: 1, line: 2, ring: 3 }[sh[0]], sh[1] || 0, 0, r);
    k.o.visible = true;
    u.uP.value = mode === 5 ? 1 : 0;
    u.uA.value = 0;
    k.add = mode === 1 || mode === 6;
    k.m.blending = k.add ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.lay(k);
    return k;
  }
  lay(k) {
    // drape the disc over the ground
    const P = k.g.attributes.position.array,
      U = k.g.attributes.uv.array,
      s = Math.sin(k.yaw),
      c = Math.cos(k.yaw),
      sh = k.m.uniforms.uShape.value,
      line = sh.x === 2,
      R = k.r * 1.04;
    let n = 0;
    const y0 = line ? k.r * 0.5 : 0,
      ex = line ? sh.y * 1.5 : R,
      ez = line ? k.r * 0.56 : R;
    const put = (lx, lz) => {
      lz += y0;
      const x = k.x + lx * c + lz * s,
        z = k.z - lx * s + lz * c;
      P[n * 3] = x;
      P[n * 3 + 1] = groundHeight(x, z) + 0.1;
      P[n * 3 + 2] = z;
      U[n * 2] = lx;
      U[n * 2 + 1] = lz;
      n++;
    };
    put(0, 0);
    for (let r = 1; r <= RINGS; r++)
      for (let a = 0; a < SEG; a++) {
        const q = (a / SEG) * TAU,
          d = r / RINGS;
        let lx = Math.cos(q) * d,
          lz = Math.sin(q) * d;
        if (line) {
          const m = Math.max(Math.abs(Math.cos(q)), Math.abs(Math.sin(q)));
          lx /= m;
          lz /= m;
        }
        put(lx * ex, lz * ez);
      }
    k.g.attributes.position.needsUpdate = k.g.attributes.uv.needsUpdate = true;
  }
  /* is this place inside a warned shape? */
  holds(k, x, z, room = 0) {
    const s = k.m.uniforms.uShape.value,
      dx = x - k.x,
      dz = z - k.z,
      far = Math.hypot(dx, dz) - room;
    if (s.x < 0.5) return far < k.r; // circle
    const side = dx * Math.cos(k.yaw) - dz * Math.sin(k.yaw),
      ahead = dx * Math.sin(k.yaw) + dz * Math.cos(k.yaw);
    if (s.x < 1.5) return far < k.r && Math.abs(Math.atan2(side, ahead)) < s.y; // cone
    if (s.x < 2.5) return Math.abs(side) < s.y + room && ahead > -room && ahead < k.r + room; // line
    return far < k.r;
  }
  end(k) {
    if (k && k.on) {
      k.life = Math.min(k.life, k.t + 0.18);
      k.hold = false;
    }
  }
  update(dt) {
    for (const k of this.list) {
      if (!k.on) continue;
      k.t += dt;
      if (k.t >= k.life && !k.hold) {
        k.on = false;
        k.o.visible = false;
        continue;
      }
      if (k.follow) {
        const p = k.follow;
        if (Math.abs(p.x - k.x) + Math.abs(p.z - k.z) > 0.01) {
          k.x = p.x;
          k.z = p.z;
          this.lay(k);
        }
      }
      const u = k.m.uniforms,
        t = k.t / k.life,
        fade =
          clamp(k.t / 0.1) * (k.hold ? 1 : clamp((k.life - k.t) / (k.mode === 0 ? 0.08 : 0.35)));
      u.uA.value = k.a * fade;
      u.uP.value =
        k.prog != null
          ? k.prog()
          : k.mode === 0
            ? clamp(k.t / (k.life - 0.06))
            : k.mode === 1
              ? 1 - (1 - t) ** 1.6
              : k.mode === 3 || k.mode === 4
                ? clamp(k.t * 5)
                : k.mode === 6
                  ? t
                  : 1;
    }
  }
  clear() {
    for (const k of this.list) {
      k.on = false;
      k.o.visible = false;
    }
  }
}

/* ---------- the glowing arc your staff leaves behind ---------- */
class Trail {
  constructor(scene) {
    const n = (this.n = 16);
    this.p = [];
    const g = (this.g = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    g.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(n * 4), 2));
    const idx = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setIndex(idx);
    this.u = { uCol: { value: new THREE.Color(0xffe9b0) } };
    this.o = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: this.u,
        vertexShader:
          'attribute vec2 aA; varying vec2 vA; void main(){ vA=aA; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
        fragmentShader:
          'varying vec2 vA; uniform vec3 uCol; void main(){ float e=vA.x*vA.x*(.18+vA.y*vA.y*1.0); vec3 c=mix(uCol,vec3(1.),smoothstep(.82,1.,vA.y)*.8); gl_FragColor=vec4(c*e,e);\n#include <colorspace_fragment>\n}',
      }),
    );
    this.o.frustumCulled = false;
    this.o.visible = false;
    this.o.renderOrder = 7;
    scene.add(this.o);
  }
  push(tip, mid) {
    this.p.unshift({ t: tip.clone(), m: mid.clone(), age: 0 });
    if (this.p.length > this.n) this.p.pop();
  }
  update(dt) {
    const P = this.g.attributes.position.array,
      A = this.g.attributes.aA.array;
    for (const q of this.p) q.age += dt;
    while (this.p.length && this.p[this.p.length - 1].age > 0.17) this.p.pop();
    const L = this.p.length;
    this.o.visible = L > 1;
    if (L < 2) return;
    for (let i = 0; i < this.n; i++) {
      const q = this.p[Math.min(i, L - 1)],
        a = i < L ? 1 - q.age / 0.17 : 0;
      P.set([q.t.x, q.t.y, q.t.z, q.m.x, q.m.y, q.m.z], i * 6);
      A.set([a, 1, a, 0], i * 4);
    }
    this.g.attributes.position.needsUpdate = this.g.attributes.aA.needsUpdate = true;
  }
}

/* ---------- threads that run from your staff to the kin you are binding ---------- */
class Strands {
  constructor(scene) {
    const S = (this.S = 5),
      N = (this.N = 18),
      g = (this.g = new THREE.BufferGeometry()),
      m = S * N * 2;
    for (const [n, k] of [
      ['position', 3],
      ['aT', 3],
      ['aS', 3],
      ['aCol', 3],
    ])
      g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(m * k), k));
    const idx = [];
    for (let s = 0; s < S; s++)
      for (let i = 0; i < N - 1; i++) {
        const a = (s * N + i) * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    g.setIndex(idx);
    const aS = g.attributes.aS.array;
    for (let s = 0; s < S; s++)
      for (let i = 0; i < N; i++)
        for (const e of [0, 1])
          aS.set([e * 2 - 1, i / (N - 1), s * 0.23], ((s * N + i) * 2 + e) * 3);
    this.mat = ribbonMaterial({ wide: 2.1, amt: 2 });
    this.mat.uniforms.uHushC = { value: new THREE.Vector4(0, 0, -2, -1) };
    this.o = new THREE.Mesh(g, this.mat);
    this.o.frustumCulled = false;
    this.o.visible = false;
    this.o.renderOrder = 7;
    scene.add(this.o);
    this.t = 0;
  }
  set(a, b, r, tension, wind, color, dt) {
    this.o.visible = true;
    this.t += dt;
    const P = this.g.attributes.position.array,
      T = this.g.attributes.aT.array,
      K = this.g.attributes.aCol.array,
      c = colorOf(color),
      dx = b.x - a.x,
      dy = b.y - a.y,
      dz = b.z - a.z,
      L = Math.hypot(dx, dz) || 1,
      nx = -dz / L,
      nz = dx / L,
      red = clamp(tension * 1.4 - 0.5);
    for (let s = 0; s < this.S; s++)
      for (let i = 0; i < this.N; i++) {
        const t = i / (this.N - 1),
          ph = s * 1.256 + this.t * 5,
          loose = (1 - tension) * Math.sin(t * Math.PI),
          wob = Math.sin(t * 9 + ph * 1.6) * (0.05 + 0.24 * loose) * Math.sin(t * Math.PI),
          ang = ph + t * 5 * wind,
          end = Math.max(0, (t - 0.8) / 0.2),
          ox = Math.cos(ang) * r * end,
          oy = Math.sin(ang * 1.3) * r * 0.8 * end;
        const x = a.x + dx * t + nx * (wob + ox),
          y =
            a.y +
            dy * t -
            loose * 0.5 * (0.4 + 0.12 * s) +
            oy +
            Math.cos(t * 7 + ph) * 0.05 * loose,
          z = a.z + dz * t + nz * (wob + ox);
        for (const e of [0, 1]) {
          const k = ((s * this.N + i) * 2 + e) * 3;
          P[k] = x;
          P[k + 1] = y;
          P[k + 2] = z;
          T[k] = dx;
          T[k + 1] = dy;
          T[k + 2] = dz;
          K[k] = c[0] + (1 - c[0]) * red;
          K[k + 1] = c[1] * (1 - red * 0.75);
          K[k + 2] = c[2] * (1 - red * 0.8);
        }
      }
    this.g.attributes.position.needsUpdate =
      this.g.attributes.aT.needsUpdate =
      this.g.attributes.aCol.needsUpdate =
        true;
  }
  hide() {
    this.o.visible = false;
  }
}

/* ---------- silk wrapping round a bound kin ---------- */
export function cocoonMesh() {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: env.uTime,
      uWrap: { value: 0 },
      uCol: { value: new THREE.Color(0xffe9b8) },
      uSolid: { value: 0 },
      uGlow: { value: 0 },
      uTint: { value: 0 }, // how strongly the silk itself is dyed, for cocoons that lie about
    },
    vertexShader:
      'varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP=position; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: `varying vec3 vP,vN,vV; uniform float uTime,uWrap,uSolid,uGlow,uTint; uniform vec3 uCol; void main(){ float an=atan(vP.z,vP.x), y=vP.y; float a=abs(fract(y*6.5+an*.95+sin(an*3.)*.12)-.5), b=abs(fract(y*5.-an*1.3+cos(an*2.)*.2)-.5); float th=mix(.07,.34,uSolid); float l=max(smoothstep(th,th*.4,a),smoothstep(th,th*.4,b)); float up=smoothstep(uWrap*2.3-1.05,uWrap*2.3-1.35,y+.12*sin(an*5.+uTime*3.)); float rim=1.-abs(dot(normalize(vN),vV)); float e=(l*.9+uSolid*.55)*up; float lead=smoothstep(.1,.0,abs(y-(uWrap*2.3-1.2)))*step(.02,uWrap)*step(uWrap,.99); vec3 c=mix(uCol*.72,vec3(1.,.98,.92),l*.6+rim*.3); c=mix(c,uCol*(.62+.55*l+.35*rim),uTint); c=mix(c,vec3(1.),clamp(uGlow+lead,0.,1.)); gl_FragColor=vec4(c,clamp(e+lead*.8,0.,1.)); \n#include <colorspace_fragment>\n}`,
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 16), m);
  o.renderOrder = 5;
  o.visible = false;
  return o;
}

/* ---------- whirlwinds, beams, stone spikes ---------- */
function twisterMesh() {
  const g = new THREE.CylinderGeometry(1, 0.28, 2.4, 20, 8, true);
  g.translate(0, 1.2, 0);
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: env.uTime, uCol: { value: new THREE.Color() }, uA: { value: 0 } },
    vertexShader:
      'varying vec2 vU; uniform float uTime; void main(){ vU=uv; vec3 p=position; p.x+=sin(uTime*5.+p.y*2.4)*.16*p.y; p.z+=cos(uTime*4.3+p.y*2.)*.16*p.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
    fragmentShader:
      'varying vec2 vU; uniform float uTime,uA; uniform vec3 uCol; void main(){ float s=fract(vU.x*3.+vU.y*1.8-uTime*2.4); float l=smoothstep(.0,.45,s)*smoothstep(1.,.62,s); float a=l*smoothstep(0.,.15,vU.y)*smoothstep(1.,.7,vU.y); gl_FragColor=vec4(mix(uCol,vec3(1.),l*l*.55),a*uA*.8);\n#include <colorspace_fragment>\n}',
  });
  const o = new THREE.Mesh(g, m);
  o.visible = false;
  o.frustumCulled = false;
  o.renderOrder = 6;
  return o;
}
function beamMesh() {
  const g = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, 0.5);
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: env.uTime,
      uCol: { value: new THREE.Color() },
      uA: { value: 0 },
      uL: { value: 1 },
    },
    vertexShader:
      'varying vec2 vU; varying vec3 vN,vV; void main(){ vU=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader:
      'varying vec2 vU; varying vec3 vN,vV; uniform float uTime,uA,uL; uniform vec3 uCol; void main(){ float f=abs(dot(normalize(vN),vV)); float w=.5+.5*sin(vU.y*uL*5.-uTime*34.+vU.x*12.); float e=pow(f,1.2)*(.55+.45*w)*smoothstep(0.,.05,vU.y)*smoothstep(1.,.86,vU.y); gl_FragColor=vec4(mix(uCol,vec3(1.),pow(f,4.)*.75)*e*uA*1.6,1.);\n#include <colorspace_fragment>\n}',
  });
  const o = new THREE.Mesh(g, m);
  o.visible = false;
  o.frustumCulled = false;
  o.renderOrder = 7;
  return o;
}

class Spikes {
  constructor(scene, cap) {
    const g = new THREE.ConeGeometry(0.3, 1.5, 5, 1).toNonIndexed();
    g.translate(0, 0.55, 0);
    g.computeVertexNormals();
    this.m = new THREE.InstancedMesh(g, new THREE.MeshToonMaterial({ color: 0xffffff }), cap);
    this.m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    this.m.frustumCulled = false;
    this.m.castShadow = true;
    this.m.count = 0;
    scene.add(this.m);
    this.l = [];
    this.cap = cap;
    this.M = new THREE.Matrix4();
    this.Q = new THREE.Quaternion();
    this.E = new THREE.Euler();
    this.P = new THREE.Vector3();
    this.S = new THREE.Vector3();
  }
  add(x, z, s, color, delay = 0, hold = 0.45) {
    if (this.l.length < this.cap)
      this.l.push({
        x,
        z,
        y: groundHeight(x, z),
        s,
        c: colorOf(color),
        t: -delay,
        hold,
        rx: rand(-0.35, 0.35),
        rz: rand(-0.35, 0.35),
        ry: rand(0, 6),
      });
  }
  update(dt) {
    let n = 0;
    for (let i = this.l.length - 1; i >= 0; i--) {
      const k = this.l[i];
      k.t += dt;
      if (k.t > 0.12 + k.hold + 0.25) this.l.splice(i, 1);
    }
    for (const k of this.l) {
      if (k.t < 0) continue;
      const up =
        k.t < 0.12
          ? 1 - (1 - k.t / 0.12) ** 3
          : k.t > 0.12 + k.hold
            ? 1 - (k.t - 0.12 - k.hold) / 0.25
            : 1;
      this.E.set(k.rx, k.ry, k.rz);
      this.M.compose(
        this.P.set(k.x, k.y - 0.5 * (1 - up) * k.s, k.z),
        this.Q.setFromEuler(this.E),
        this.S.set(k.s, k.s * Math.max(0.02, up), k.s),
      );
      this.m.setMatrixAt(n, this.M);
      this.m.instanceColor.array.set(k.c, n * 3);
      n++;
    }
    this.m.count = n;
    if (n) {
      this.m.instanceMatrix.needsUpdate = true;
      this.m.instanceColor.needsUpdate = true;
    }
  }
}

/* ============================== the kit everything else calls ============================== */
export class FX {
  constructor(scene) {
    this.add = new Particles(scene, 800, true);
    this.mat = new Particles(scene, 320, false);
    this.marks = new Marks(scene, 26);
    this.trail = new Trail(scene);
    this.strands = new Strands(scene);
    this.spikes = new Spikes(scene, 48);
    this.twisters = [0, 1, 2, 3].map(() => {
      const o = twisterMesh();
      scene.add(o);
      return { o, on: false };
    });
    this.beams = [0, 1, 2].map(() => {
      const o = beamMesh();
      scene.add(o);
      return { o, on: false, t: 0 };
    });
    this.scene = scene;
  }
  setPixels(h, dpr, fov) {
    const px = ((h * dpr) / (2 * Math.tan((fov * Math.PI) / 360))) * 1;
    this.add.m.uniforms.uPx.value = this.mat.m.uniforms.uPx.value = px;
  }
  update(dt) {
    this.add.update(dt);
    this.mat.update(dt);
    this.marks.update(dt);
    this.trail.update(dt);
    this.spikes.update(dt);
    for (const b of this.beams)
      if (b.on) {
        b.t += dt;
        const u = b.o.material.uniforms;
        u.uA.value = clamp(b.t / 0.05) * clamp((b.life - b.t) / 0.16);
        const w = b.w * (0.7 + 0.3 * Math.sin(b.t * 50)) * clamp(b.t / 0.06);
        b.o.scale.set(w, w, b.len);
        if (b.t > b.life) {
          b.on = false;
          b.o.visible = false;
        }
      }
  }

  /* a spray of the right stuff for each element */
  burst(p, el, n = 14, pow = 1, y = 0) {
    const E = ELEMENTS[el] || ELEMENTS.prism,
      g = E.glow,
      c = E.color,
      X = p.x,
      Y = p.y + y,
      Z = p.z;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU,
        u = rand(0.2, 1),
        s = rand(1.5, 4.8) * pow,
        vx = Math.cos(a) * s * u,
        vz = Math.sin(a) * s * u,
        vy = rand(0.6, 3.6) * pow;
      if (el === 'ember' || el === 'magma')
        this.add.add(X, Y, Z, vx, vy + 1.2, vz, rand(0.3, 0.7), rand(0.16, 0.42), i % 3 ? c : g, {
          grav: el === 'magma' ? 9 : -1.5,
          drag: 2.2,
          shape: el === 'magma' && i % 2 ? SHAPE.shard : SHAPE.glow,
          grow: -0.6,
        });
      else if (el === 'tide')
        this.add.add(X, Y, Z, vx, vy + 1, vz, rand(0.35, 0.7), rand(0.12, 0.3), i % 3 ? c : g, {
          grav: 10,
          drag: 0.8,
          shape: i % 4 ? SHAPE.glow : SHAPE.ring,
        });
      else if (el === 'gale')
        this.add.add(
          X,
          Y + rand(0, 0.8),
          Z,
          -vz * 1.4,
          vy * 0.35,
          vx * 1.4,
          rand(0.3, 0.6),
          rand(0.3, 0.7),
          i % 2 ? c : g,
          { drag: 2.5, shape: SHAPE.streak, rot: a, spin: 6 },
        );
      else if (el === 'stone' || el === 'dune')
        this.mat.add(
          X,
          Y,
          Z,
          vx,
          vy + 1.4,
          vz,
          rand(0.4, 0.8),
          rand(0.12, 0.3),
          i % 3 ? E.dye : c,
          { grav: 13, drag: 0.6, shape: i % 2 ? SHAPE.shard : SHAPE.puff, spin: rand(-8, 8) },
        );
      else if (el === 'steam')
        this.mat.add(
          X,
          Y,
          Z,
          vx * 0.7,
          vy * 0.8,
          vz * 0.7,
          rand(0.5, 1),
          rand(0.35, 0.75),
          i % 2 ? 0xfff1ec : 0xf3c6c6,
          { drag: 3, shape: SHAPE.puff, grow: 0.8, a: 0.75, grav: -1 },
        );
      else if (el === 'storm')
        this.add.add(
          X,
          Y,
          Z,
          vx * 1.6,
          vy,
          vz * 1.6,
          rand(0.15, 0.4),
          rand(0.3, 0.8),
          i % 2 ? c : 0xffffff,
          { drag: 4, shape: i % 2 ? SHAPE.spark : SHAPE.streak, spin: rand(-14, 14) },
        );
      else if (el === 'frost')
        this.add.add(X, Y, Z, vx, vy, vz, rand(0.4, 0.8), rand(0.16, 0.36), i % 3 ? c : 0xffffff, {
          grav: 5,
          drag: 1.6,
          shape: i % 2 ? SHAPE.shard : SHAPE.spark,
          spin: rand(-6, 6),
        });
      else if (el === 'bloom')
        this.mat.add(
          X,
          Y,
          Z,
          vx * 0.8,
          vy + 0.6,
          vz * 0.8,
          rand(0.6, 1.2),
          rand(0.16, 0.3),
          i % 3 ? 0xf48fb8 : 0x8fd05a,
          { grav: 3, drag: 2.4, shape: SHAPE.leaf, spin: rand(-7, 7) },
        );
      else
        this.add.add(
          X,
          Y,
          Z,
          vx,
          vy,
          vz,
          rand(0.4, 0.8),
          rand(0.2, 0.4),
          [0xff9a7a, 0x8fe8ff, 0xc9ffb0, 0xffe08a, 0xd9b8ff][i % 5],
          { drag: 2, shape: SHAPE.spark, spin: 5 },
        );
    }
  }
  spark(p, color, n = 6, s = 3, y = 0) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      this.add.add(
        p.x,
        p.y + y,
        p.z,
        Math.cos(a) * s * rand(0.3, 1),
        rand(0.3, 1) * s * 0.8,
        Math.sin(a) * s * rand(0.3, 1),
        rand(0.18, 0.42),
        rand(0.12, 0.3),
        color,
        { drag: 3, grav: 4, shape: SHAPE.spark, spin: rand(-9, 9) },
      );
    }
  }
  slash(p, color, yaw, big) {
    this.add.add(p.x, p.y, p.z, 0, 0, 0, big ? 0.2 : 0.14, big ? 2.4 : 1.6, 0xffffff, {
      shape: SHAPE.streak,
      rot: rand(-0.7, 0.7),
      grow: 0.5,
    });
    this.add.add(p.x, p.y, p.z, 0, 0, 0, 0.16, big ? 1.9 : 1.2, color, {
      shape: SHAPE.spark,
      rot: rand(0, 3),
      grow: 0.4,
    });
    void yaw;
  }
  dust(p, n = 5, s = 1.4, color = 0xcdbfa8) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      this.mat.add(
        p.x + Math.cos(a) * 0.15,
        p.y + 0.08,
        p.z + Math.sin(a) * 0.15,
        Math.cos(a) * s,
        rand(0.2, 0.9),
        Math.sin(a) * s,
        rand(0.3, 0.6),
        rand(0.16, 0.34),
        color,
        { drag: 3.4, shape: SHAPE.puff, grow: 0.7, a: 0.6 },
      );
    }
  }
  silk(p, n = 16, s = 2.4, y = 0.5) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      this.add.add(
        p.x,
        p.y + y,
        p.z,
        Math.cos(a) * s * rand(0.2, 1),
        rand(0.4, 2.4),
        Math.sin(a) * s * rand(0.2, 1),
        rand(0.6, 1.3),
        rand(0.3, 0.8),
        i % 3 ? 0xfff0cc : 0xffd27a,
        { drag: 2.2, grav: -0.4, shape: SHAPE.streak, spin: rand(-4, 4) },
      );
    }
  }
  heal(p, n = 8) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU,
        r = rand(0.1, 0.6);
      this.add.add(
        p.x + Math.cos(a) * r,
        p.y + rand(0, 0.6),
        p.z + Math.sin(a) * r,
        0,
        rand(0.8, 1.7),
        0,
        rand(0.5, 1),
        rand(0.12, 0.26),
        i % 2 ? 0x9ff7b0 : 0xe6ffd0,
        { drag: 0.6, shape: i % 3 ? SHAPE.glow : SHAPE.spark },
      );
    }
  }
  mote(p, color, size = 0.2, life = 0.35) {
    this.add.add(p.x, p.y, p.z, 0, 0, 0, life, size, color, { drag: 0, grow: -0.7 });
  }
  twister(color) {
    const t = this.twisters.find(q => !q.on);
    if (!t) return null;
    t.on = true;
    t.o.visible = true;
    t.o.material.uniforms.uCol.value.set(color);
    t.o.material.uniforms.uA.value = 0;
    return t;
  }
  beam(from, yaw, pitch, len, w, color, life = 0.55) {
    const b = this.beams.find(q => !q.on) || this.beams[0];
    b.on = true;
    b.t = 0;
    b.life = life;
    b.len = len;
    b.w = w;
    b.o.visible = true;
    b.o.position.copy(from);
    b.o.rotation.set(pitch, yaw, 0, 'YXZ');
    b.o.material.uniforms.uCol.value.set(color);
    b.o.material.uniforms.uL.value = len;
  }
  clear() {
    this.add.n = this.mat.n = 0;
    this.marks.clear();
    this.strands.hide();
    for (const t of this.twisters) {
      t.on = false;
      t.o.visible = false;
    }
    for (const b of this.beams) {
      b.on = false;
      b.o.visible = false;
    }
    this.spikes.l.length = 0;
  }
}
