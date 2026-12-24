// BITS — the small moving things: grass, hanging threads, water, sky, drifting motes, soft glows.
import * as THREE from '../three.js';
import { env, NOISE2, HUSHFN } from './envlook.js';
import { groundHeight, edgeDist, dyeAt, pathAt } from './ground.js';
import { POOL_LEVEL, SPOTS, noise2 } from './layout.js';

/* ---------- grass: a patch that travels with you, blades re-planted as you walk ---------- */
export class Grass {
  constructor(scene, count) {
    const N = (this.N = count),
      S = (this.S = 40),
      blades = 4,
      v = [],
      idx = [];
    for (let b = 0; b < blades; b++) {
      const a = (b / blades) * 6.283 + 0.5,
        r = 0.1,
        cx = Math.cos(a) * r,
        cz = Math.sin(a) * r,
        sx = -Math.sin(a + 0.6) * 0.055,
        sz = Math.cos(a + 0.6) * 0.055,
        h = 0.42 + 0.16 * ((b * 7) % 3),
        lx = Math.cos(a) * 0.16,
        lz = Math.sin(a) * 0.16,
        o = v.length / 3;
      v.push(
        cx - sx,
        0,
        cz - sz,
        cx + sx,
        0,
        cz + sz,
        cx + lx * 0.45 - sx * 0.7,
        h * 0.55,
        cz + lz * 0.45 - sz * 0.7,
        cx + lx * 0.45 + sx * 0.7,
        h * 0.55,
        cz + lz * 0.45 + sz * 0.7,
        cx + lx,
        h,
        cz + lz,
      );
      idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setIndex(idx);
    g.instanceCount = N;
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
    this.c = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
    this.a.setUsage(THREE.DynamicDrawUsage);
    this.c.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aP', this.a);
    g.setAttribute('aC', this.c);
    this.m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
      vertexShader: `attribute vec4 aP,aC; uniform float uTime,uWind; uniform vec3 uFocus; uniform vec3 uSunCol,uSkyCol; varying vec3 vC;
#include <common>\n#include <fog_pars_vertex>\n${HUSHFN}
void main(){ vec3 q=position; float s=aP.w*smoothstep(1.4,3.6,distance(aP.xyz,cameraPosition)); float a=aC.w*6.283; q.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*q.xz; q*=s; vec3 w=aP.xyz+q; float h=position.y*s; float t=uTime*1.7+w.x*.35+w.z*.22; w.x+=(sin(t)+.5*sin(t*2.3+w.z))*.09*h*uWind; w.z+=cos(t*.8)*.06*h*uWind;
 vec2 d=w.xz-uFocus.xz; float k=smoothstep(1.1,.2,length(d))*h; w.xz+=normalize(d+1e-4)*k*.7; w.y-=k*.35; float e=distance(aP.xz,uFocus.xz); 
 float hz=hushAt(w.xz); vec3 c=hushPaint(aC.rgb,hz); vC=c*(.36+1.05*smoothstep(0.,.55,position.y))*(uSkyCol+uSunCol*.62)+vec3(1.,.95,.8)*waveEdge(w.xz)*.6*position.y;
 vec4 mvPosition=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*mvPosition; 
 #include <fog_vertex>
}`,
      fragmentShader: `varying vec3 vC;
#include <common>\n#include <fog_pars_fragment>\nvoid main(){ gl_FragColor=vec4(vC,1.); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n}`,
    });
    Object.assign(this.m.uniforms, {
      uTime: env.uTime,
      uWind: env.uWind,
      uFocus: env.uFocus,
      uHushC: env.uHushC,
      uWave: env.uWave,
      uSunCol: { value: new THREE.Color(1, 1, 1) },
      uSkyCol: { value: new THREE.Color(1, 1, 1) },
    });
    this.mesh = new THREE.Mesh(g, this.m);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.base = new Float32Array(N * 3);
    this.cell = new Int32Array(N * 2).fill(99999);
    for (let i = 0; i < N; i++) {
      this.base[i * 3] = Math.random() * S;
      this.base[i * 3 + 1] = Math.random() * S;
      this.base[i * 3 + 2] = Math.random();
    }
    this.col = new THREE.Color();
    this.next = 0;
  }
  update(px, pz, all) {
    const { S, N, base, cell } = this,
      A = this.a.array,
      C = this.c.array;
    let dirty = false;
    const from = all ? 0 : this.next,
      n = all ? N : Math.ceil(N / 6);
    for (let q = 0; q < n; q++) {
      const i = (from + q) % N,
        cx = Math.round((px - base[i * 3]) / S),
        cz = Math.round((pz - base[i * 3 + 1]) / S);
      if (cell[i * 2] === cx && cell[i * 2 + 1] === cz) continue;
      cell[i * 2] = cx;
      cell[i * 2 + 1] = cz;
      dirty = true;
      const x = base[i * 3] + cx * S,
        z = base[i * 3 + 1] + cz * S,
        r = base[i * 3 + 2],
        y = groundHeight(x, z),
        sd = edgeDist(x, z);
      let s = 0.62 + 0.75 * r;
      const p = pathAt(x, z),
        cl = noise2(x * 0.22, z * 0.22);
      if (p > 0.32 || y < POOL_LEVEL + 0.12 || sd > 5) s = 0;
      else s *= 0.45 + 1.0 * cl;
      if (Math.hypot(x - SPOTS.loom[0], z - SPOTS.loom[1] - 1) < 7.4) s = 0;
      for (const [fx, fz] of SPOTS.fissures) if (Math.hypot(x - fx, z - fz) < 4.6) s = 0;
      A.set([x, y - 0.02, z, s], i * 4);
      dyeAt(x, z, 'grass', this.col);
      const f = r > 0.965 && s > 0 ? 1 : 0,
        v = 0.82 + 0.36 * noise2(x * 0.6 + 9, z * 0.6);
      if (f) {
        const k = (i * 7) % 3;
        C.set(
          k === 0 ? [0.95, 0.62, 0.3, r] : k === 1 ? [0.9, 0.86, 0.95, r] : [0.85, 0.4, 0.5, r],
          i * 4,
        );
      } else C.set([this.col.r * v, this.col.g * v, this.col.b * v, r], i * 4);
    }
    this.next = (from + n) % N;
    if (dirty) {
      this.a.needsUpdate = true;
      this.c.needsUpdate = true;
    }
  }
}

/* ---------- threads: glowing ribbons that keep their width at any distance ---------- */
export function ribbonMaterial(o = {}) {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: o.add === false ? THREE.NormalBlending : THREE.AdditiveBlending,
    fog: false,
    uniforms: {},
    vertexShader: `attribute vec3 aT; attribute vec3 aS; attribute vec3 aCol; varying vec3 vC; varying float vU,vA,vS; uniform float uTime,uWide; ${HUSHFN}
void main(){ vec4 mv=modelViewMatrix*vec4(position+vec3(0.,sin(uTime*.9+aS.y*6.+aS.z*9.)*.05*sin(aS.y*3.14159),0.),1.); vec3 t=normalize((modelViewMatrix*vec4(aT,0.)).xyz+1e-5), n=normalize(cross(t,normalize(mv.xyz))); float z=-mv.z; mv.xyz+=n*aS.x*clamp(z*.0019,.012,.06)*uWide; gl_Position=projectionMatrix*mv; vec3 w=(modelMatrix*vec4(position,1.)).xyz; float h=hushAt(w.xz); vC=mix(aCol,vec3(.75,.74,.86),h); vU=aS.y; vS=aS.z; vA=smoothstep(75.,30.,z)*smoothstep(1.,3.,z)*(1.-h*.45); }`,
    fragmentShader: `varying vec3 vC; varying float vU,vA,vS; uniform float uTime,uAmt;
void main(){ float p=fract(vU*1.4-uTime*.13+vS*7.); float g=.34+1.1*smoothstep(.86,.98,p)*smoothstep(1.,.985,p); gl_FragColor=vec4(vC*g*uAmt,vA*g); \n#include <colorspace_fragment>\n}`,
  });
  m.uniforms = {
    uTime: env.uTime,
    uHushC: env.uHushC,
    uWave: env.uWave,
    uWide: { value: o.wide || 1 },
    uAmt: { value: o.amt || 1 },
  };
  return m;
}
/* lines: [{pts:[Vector3...], color}] */
export function ribbons(lines, mat) {
  const pos = [],
    tan = [],
    sid = [],
    col = [],
    idx = [],
    c = new THREE.Color();
  let sd = 0;
  for (const L of lines) {
    c.set(L.color);
    sd = (sd + 0.618) % 1;
    const o = pos.length / 3,
      n = L.pts.length;
    for (let i = 0; i < n; i++) {
      const p = L.pts[i],
        a = L.pts[Math.max(0, i - 1)],
        b = L.pts[Math.min(n - 1, i + 1)];
      for (const s of [-1, 1]) {
        pos.push(p.x, p.y, p.z);
        tan.push(b.x - a.x, b.y - a.y, b.z - a.z);
        sid.push(s, i / (n - 1), sd);
        col.push(c.r, c.g, c.b);
      }
      if (i) {
        const q = o + i * 2;
        idx.push(q - 2, q - 1, q, q - 1, q + 1, q);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(tan, 3));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(sid, 3));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  return m;
}
export function sagLine(a, b, sag, n = 14) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.push(
      new THREE.Vector3(
        a.x + (b.x - a.x) * t,
        a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t),
        a.z + (b.z - a.z) * t,
      ),
    );
  }
  return out;
}

/* ---------- pools ---------- */
export function buildWater(list) {
  const pos = [],
    dep = [],
    idx = [];
  for (const [x, z, r] of list) {
    const o = pos.length / 3,
      R = 9,
      A = 36;
    pos.push(x, POOL_LEVEL, z);
    dep.push(POOL_LEVEL - groundHeight(x, z));
    for (let i = 1; i <= R; i++)
      for (let a = 0; a < A; a++) {
        const q = (a / A) * 6.283,
          d = (r * 1.36 * i) / R,
          X = x + Math.cos(q) * d,
          Z = z + Math.sin(q) * d;
        pos.push(X, POOL_LEVEL, Z);
        dep.push(POOL_LEVEL - groundHeight(X, Z));
      }
    for (let a = 0; a < A; a++) idx.push(o, o + 1 + ((a + 1) % A), o + 1 + a);
    for (let i = 0; i < R - 1; i++)
      for (let a = 0; a < A; a++) {
        const p = o + 1 + i * A + a,
          q = o + 1 + i * A + ((a + 1) % A);
        idx.push(p, q, p + A, q, q + A, p + A);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aD', new THREE.Float32BufferAttribute(dep, 1));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    vertexShader: `attribute float aD; varying float vD; varying vec3 vW;
#include <common>\n#include <fog_pars_vertex>\nvoid main(){ vD=aD; vW=(modelMatrix*vec4(position,1.)).xyz; vec4 mvPosition=viewMatrix*vec4(vW,1.); gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `varying float vD; varying vec3 vW; uniform float uTime; uniform vec3 uFocus;
#include <common>\n#include <fog_pars_fragment>\n${NOISE2}
void main(){ vec2 p=vW.xz; float a=eN(p*.9+vec2(uTime*.25,uTime*.1)), b=eN(p*1.7-vec2(uTime*.2,-uTime*.16)+a); vec3 V=normalize(cameraPosition-vW); float fr=pow(1.-V.y,2.2); vec3 c=mix(vec3(.08,.42,.44),vec3(.02,.17,.28),smoothstep(.05,.5,vD)); c=mix(c,vec3(.30,.58,.68),fr*.62); float gl=a*.55+b*.5; c+=vec3(.75,.95,1.)*(smoothstep(.70,.72,gl)-smoothstep(.735,.76,gl))*.4;
 float r=length(p-uFocus.xz), rip=smoothstep(.1,.0,abs(fract(r*.9-uTime*.9)-.5)-.36)*smoothstep(2.6,.4,r)*step(uFocus.y,-.45); c+=rip*.22; float foam=smoothstep(.11,.03,vD+(a-.5)*.09)*smoothstep(-.03,.0,vD); c=mix(c,vec3(.86,.96,.95),foam*.8); gl_FragColor=vec4(c,smoothstep(-.02,.05,vD)*.86);
 #include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n}`.replace(
      /\\n/g,
      '\n',
    ),
  });
  m.uniforms.uTime = env.uTime;
  m.uniforms.uFocus = env.uFocus;
  m.uniforms.uNoise = env.uNoise;
  const mesh = new THREE.Mesh(g, m);
  mesh.renderOrder = 1;
  return mesh;
}

/* ---------- sky dome ---------- */
export function buildSky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    uniforms: {
      uNoise: env.uNoise,
      uTime: env.uTime,
      uHaze: { value: new THREE.Color(0x6e88a0) },
      uTop: { value: new THREE.Color(0x232a5c) },
      uMid: { value: new THREE.Color(0x6a5f9a) },
      uMoon: { value: new THREE.Vector3(-0.28, 0.42, -0.86).normalize() },
    },
    vertexShader:
      'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uHaze,uTop,uMid,uMoon; uniform float uTime; ${NOISE2}
void main(){ vec3 d=normalize(vD); float y=d.y; vec3 c=mix(uHaze,uMid,smoothstep(.02,.26,y)); c=mix(c,uTop,smoothstep(.2,.75,y)); vec2 q=d.xz/(abs(y)+.12); float cl=eN(q*1.1+uTime*.01)*.65+eN(q*2.7-uTime*.013)*.35; c=mix(c,mix(uHaze,vec3(1.,.86,.8),.45),smoothstep(.52,.75,cl)*smoothstep(.03,.2,y)*.42);
 float s=eH(floor(d.xz/(y+.35)*90.)+128.); c+=step(.992,s)*smoothstep(.3,.7,y)*(.5+.5*sin(uTime*2.+s*900.))*.8; float mo=dot(d,uMoon); c+=vec3(1.,.93,.8)*(smoothstep(.9983,.9987,mo)*.8+pow(max(mo,0.),240.)*.3+pow(max(mo,0.),14.)*.14); float cr=eN(d.xy*70.)*.6+eN(d.xy*150.)*.4; c=mix(c,vec3(.80,.76,.80),smoothstep(.5,.62,cr)*smoothstep(.9983,.9987,mo)*.5); gl_FragColor=vec4(c,1.); \n#include <colorspace_fragment>\n}`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 14), m);
  s.frustumCulled = false;
  s.renderOrder = -10;
  return s;
}

/* ---------- drifting motes: fireflies, embers, bubbles, wind-seed, lint ---------- */
export function buildMotes(n) {
  const p = new Float32Array(n * 3),
    r = new Float32Array(n * 2);
  for (let i = 0; i < n * 3; i++) p[i] = Math.random();
  for (let i = 0; i < n * 2; i++) r[i] = Math.random();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aR', new THREE.BufferAttribute(r, 2));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: env.uTime,
      uFocus: env.uFocus,
      uVel: { value: new THREE.Vector3(0.1, 0.1, 0) },
      uCol: { value: new THREE.Color(0xffe9a0) },
      uCol2: { value: new THREE.Color(0xbfffe0) },
      uSize: { value: 1 },
      uPx: { value: 1 },
      uOff: { value: new THREE.Vector3() },
    },
    vertexShader: `attribute vec2 aR; uniform float uTime,uSize,uPx; uniform vec3 uFocus,uOff; varying float vA,vM; void main(){ vec3 S=vec3(30.,9.,30.); vec3 q=position*S+uOff*(.6+aR.x*.8)+vec3(sin(uTime*.7+aR.x*40.),sin(uTime*.9+aR.y*40.)*.6,cos(uTime*.6+aR.y*30.))*.7; vec3 c=uFocus+vec3(0.,3.6,-3.); q=c+mod(q-c+S*.5,S)-S*.5; vec4 mv=viewMatrix*vec4(q,1.); gl_Position=projectionMatrix*mv; float tw=.55+.45*sin(uTime*(1.+aR.x*2.5)+aR.y*50.); vA=tw*smoothstep(26.,12.,-mv.z)*smoothstep(1.,3.,-mv.z); vM=aR.y; gl_PointSize=uPx*uSize*(.6+aR.x)*70./max(1.,-mv.z); }`,
    fragmentShader: `varying float vA,vM; uniform vec3 uCol,uCol2; void main(){ float d=length(gl_PointCoord-.5)*2.; float g=smoothstep(1.,.0,d); g=g*g*.7+smoothstep(.32,.12,d); gl_FragColor=vec4(mix(uCol,uCol2,step(.6,vM))*g*vA,g*vA); \n#include <colorspace_fragment>\n}`,
  });
  const o = new THREE.Points(g, m);
  o.frustumCulled = false;
  o.renderOrder = 5;
  return o;
}

/* ---------- soft halos round lanterns and fires, all in one draw ---------- */
export class Glows {
  constructor(scene, cap = 80) {
    const q = new THREE.InstancedBufferGeometry();
    q.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
    );
    q.setIndex([0, 1, 2, 0, 2, 3]);
    this.p = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.c = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    q.setAttribute('aP', this.p);
    q.setAttribute('aC', this.c);
    q.instanceCount = 0;
    this.g = q;
    this.n = 0;
    this.cap = cap;
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: env.uTime, uHushC: env.uHushC, uWave: env.uWave, uNight: env.uNight },
      vertexShader: `attribute vec4 aP,aC; varying vec2 vP; varying vec4 vC; uniform float uTime,uNight; ${HUSHFN} void main(){ vP=position.xy; vec4 mv=viewMatrix*vec4(aP.xyz,1.); float f=1.+.06*sin(uTime*3.+aP.x*3.)+.04*sin(uTime*7.3+aP.z*5.); mv.xy+=position.xy*aP.w*f; mv.z+=.35; gl_Position=projectionMatrix*mv; vC=aC; vC.a*=smoothstep(70.,20.,-mv.z)*(1.-hushAt(aP.xz)*.7)*(1.+uNight*.7); }`,
      fragmentShader: `varying vec2 vP; varying vec4 vC; void main(){ float d=1.-min(1.,length(vP)); gl_FragColor=vec4(vC.rgb*vC.a*(d*d*.8+pow(d,6.)*.9),1.); \n#include <colorspace_fragment>\n}`,
    });
    this.mesh = new THREE.Mesh(q, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    scene.add(this.mesh);
  }
  add(x, y, z, size, color, a = 1) {
    const i = this.n++;
    const c = new THREE.Color(color);
    this.p.array.set([x, y, z, size], i * 4);
    this.c.array.set([c.r, c.g, c.b, a], i * 4);
    this.g.instanceCount = this.n;
    this.p.needsUpdate = this.c.needsUpdate = true;
    return i;
  }
  set(i, a, color) {
    this.c.array[i * 4 + 3] = a;
    if (color != null) {
      const c = new THREE.Color(color);
      this.c.array.set([c.r, c.g, c.b], i * 4);
    }
    this.c.needsUpdate = true;
  }
  move(i, x, y, z) {
    this.p.array.set([x, y, z], i * 4);
    this.p.needsUpdate = true;
  }
}

/* ---------- the web that bars the Thorn Gate ---------- */
export function buildWeb() {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uNoise: env.uNoise, uTime: env.uTime, uOpen: { value: 0 } },
    vertexShader:
      'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vP; uniform float uTime,uOpen; ${NOISE2} void main(){ vec2 p=vP; p.x+=sin(p.y*2.+uTime)*.05; float a=abs(fract((p.x+p.y)*1.15)-.5), b=abs(fract((p.x-p.y)*1.15)-.5); float l=smoothstep(.075,.03,min(a,b)); float gl=.55+.45*sin(uTime*2.+p.y*3.+p.x*2.); float n=eN(vP*2.3+3.)*.7+length(vP-vec2(0.,2.2))*.12; float open=uOpen*1.6; float k=smoothstep(open-.02,open+.12,n+.001); float e=smoothstep(.14,.0,abs(n-open))*step(.001,uOpen)*step(uOpen,.99); vec3 c=mix(vec3(.55,.5,.85),vec3(1.,.95,1.),l)*(l*gl*.9+.12); gl_FragColor=vec4((c*k*.4+vec3(1.,.8,.5)*e*(l+.25)*1.6),1.); \n#include <colorspace_fragment>\n}`,
  });
  const sh = new THREE.Shape();
  sh.moveTo(-3.6, 0);
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI - (i / 20) * Math.PI;
    sh.lineTo(Math.cos(a) * 3.6, Math.sin(a) * 5.2);
  }
  sh.lineTo(3.6, 0);
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(sh, 4), m);
  mesh.renderOrder = 3;
  return mesh;
}

/* ---------- slanting light through the crowns ---------- */
export function buildShafts(spots) {
  const pos = [],
    uv = [],
    idx = [],
    sd = [];
  for (const [x, z, h, w] of spots) {
    const y = groundHeight(x, z),
      o = pos.length / 3;
    for (const [u, v] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
    ]) {
      pos.push(x + v * -4.6, y + v * h, z + v * 3.4);
      uv.push(u * w * (1 - v * 0.45), v);
      sd.push((x * 0.37 + z * 0.21) % 1);
    }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(sd, 1));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: env.uTime, uHushC: env.uHushC, uWave: env.uWave },
    vertexShader: `attribute float aS; varying vec2 vU; varying float vA; uniform float uTime; ${HUSHFN} void main(){ vU=uv; vec4 mv=viewMatrix*vec4(position,1.); mv.x+=uv.x; gl_Position=projectionMatrix*mv; vA=smoothstep(5.,12.,-mv.z)*smoothstep(60.,25.,-mv.z)*(.7+.3*sin(uTime*.4+aS*20.))*(1.-hushAt(position.xz)); vU.x=position.x*0.+sign(uv.x); }`,
    fragmentShader:
      'varying vec2 vU; varying float vA; void main(){ float e=1.-abs(vU.x); e=smoothstep(0.,.9,e); gl_FragColor=vec4(vec3(1.,.86,.6)*e*vA*smoothstep(0.,.12,vU.y)*smoothstep(1.,.35,vU.y)*.115,1.); \n#include <colorspace_fragment>\n}',
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}
