// GROUND — the terrain sheet, its paint, and quick height lookups for everything that walks.
import * as THREE from '../three.js';
import { ramp } from '../kin/look.js';
import { env, NOISE2, HUSHFN } from './envlook.js';
import {
  BOUNDS,
  ZONES,
  PATH_HALF,
  rawHeight,
  landSDF,
  pathDist,
  zoneWeights,
  noise2,
  SPOTS,
  DAIS,
} from './layout.js';

const STEP = 1.3;
const NX = Math.round((BOUNDS.x1 - BOUNDS.x0) / STEP) + 1,
  NZ = Math.round((BOUNDS.z1 - BOUNDS.z0) / STEP) + 1;
const H = new Float32Array(NX * NZ),
  SD = new Float32Array(NX * NZ);

/* triangle-exact height, so feet never float or sink */
export function groundHeight(x, z) {
  const fx = Math.min(NX - 1.001, Math.max(0, (x - BOUNDS.x0) / STEP)),
    fz = Math.min(NZ - 1.001, Math.max(0, (z - BOUNDS.z0) / STEP)),
    i = Math.floor(fx),
    j = Math.floor(fz),
    u = fx - i,
    v = fz - j,
    k = j * NX + i;
  const a = H[k],
    b = H[k + 1],
    c = H[k + NX],
    d = H[k + NX + 1];
  const y = u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  const q = Math.hypot(x - DAIS.x, z - DAIS.z); // the stone step under the Loom
  return q < DAIS.r + 0.7 ? y + DAIS.h * Math.min(1, (DAIS.r + 0.7 - q) / 0.7) : y;
}
/* quick (bilinear) distance to the edge of the walkable land */
export function edgeDist(x, z) {
  const fx = Math.min(NX - 1.001, Math.max(0, (x - BOUNDS.x0) / STEP)),
    fz = Math.min(NZ - 1.001, Math.max(0, (z - BOUNDS.z0) / STEP)),
    i = Math.floor(fx),
    j = Math.floor(fz),
    u = fx - i,
    v = fz - j,
    k = j * NX + i;
  return (
    (SD[k] * (1 - u) + SD[k + 1] * u) * (1 - v) + (SD[k + NX] * (1 - u) + SD[k + NX + 1] * u) * v
  );
}

const cols = {};
for (const k in ZONES)
  cols[k] = {
    ground: new THREE.Color(ZONES[k].ground),
    grass: new THREE.Color(ZONES[k].grass),
    leaf: new THREE.Color(ZONES[k].leaf),
    fog: new THREE.Color(ZONES[k].fog),
  };
const w = {};
/* blend a zone dye ('ground' | 'grass' | 'leaf' | 'fog') at a place */
export function dyeAt(x, z, what, out) {
  zoneWeights(x, z, w);
  out.setRGB(0, 0, 0);
  for (const k in w) {
    const c = cols[k][what],
      q = w[k];
    out.r += c.r * q;
    out.g += c.g * q;
    out.b += c.b * q;
  }
  return out;
}

export function pathAt(x, z) {
  return 1 - Math.min(1, Math.max(0, (pathDist(x, z) - PATH_HALF * 0.34) / 1.7));
}

export function buildGround() {
  const n = NX * NZ,
    pos = new Float32Array(n * 3),
    col = new Float32Array(n * 3),
    aG = new Float32Array(n * 4),
    c = new THREE.Color();
  for (let j = 0, i = 0; j < NZ; j++)
    for (let k = 0; k < NX; k++, i++) {
      const x = BOUNDS.x0 + k * STEP,
        z = BOUNDS.z0 + j * STEP,
        h = (H[i] = rawHeight(x, z)),
        sd = (SD[i] = landSDF(x, z));
      pos[i * 3] = x;
      pos[i * 3 + 1] = h;
      pos[i * 3 + 2] = z;
      dyeAt(x, z, 'ground', c);
      const shade = 0.93 + 0.14 * noise2(x * 0.09 + 3, z * 0.09),
        under = 1 - 0.42 * Math.min(1, Math.max(0, (sd + 1.5) / 5));
      c.multiplyScalar(shade * under);
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
      let p = pathAt(x, z);
      const dh = Math.hypot(x - DAIS.x, z - DAIS.z);
      p = Math.max(p, 1 - Math.min(1, Math.max(0, (dh - 5.8) / 2.2)));
      let fis = 0;
      for (const [fx, fz] of SPOTS.fissures)
        fis = Math.max(fis, 1 - Math.hypot(x - fx, z - fz) / 6.5);
      aG[i * 4] = p;
      aG[i * 4 + 1] = Math.min(1, Math.max(0, (sd + 0.5) / 4));
      aG[i * 4 + 2] = Math.max(0, fis);
      aG[i * 4 + 3] = w.stone + w.gate * 0.5;
    }
  const idx = new Uint32Array((NX - 1) * (NZ - 1) * 6);
  let t = 0;
  for (let j = 0; j < NZ - 1; j++)
    for (let k = 0; k < NX - 1; k++) {
      const a = j * NX + k,
        b = a + 1,
        d = a + NX,
        e = d + 1;
      idx.set([a, d, b, b, d, e], t);
      t += 6;
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aG', new THREE.BufferAttribute(aG, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  const m = new THREE.MeshToonMaterial({ gradientMap: ramp, vertexColors: true });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, env);
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 aG; varying vec4 vG; varying vec3 vW;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvG=aG; vW=(modelMatrix*vec4(position,1.)).xyz;',
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec4 vG; varying vec3 vW; uniform float uTime; ${NOISE2}${HUSHFN}`,
      )
      .replace(
        '#include <color_fragment>',
        `
vec2 P=vW.xz; float n1=eN(P*.33), n2=eN(P*1.6), n3=eN(P*5.5+n2*2.); vec3 c=vColor.rgb; float ember=0.;
c*=.9+.17*smoothstep(.4,.6,n1+.35*(n2-.5)); float bl=eN(vec2(P.x*3.1+P.y*1.2,P.y*8.-P.x*2.)); c*=.95+.13*smoothstep(.55,.72,bl)-.06*smoothstep(.6,.75,n3);
float p=vG.x+(n2-.5)*.5+(n3-.5)*.14, path=smoothstep(.47,.53,p);
vec3 dirt=mix(vec3(.50,.37,.23),vec3(.37,.26,.18),n1); dirt*=.93+.12*smoothstep(.4,.62,n3)+.05*step(.8,eN(P*13.));
vec3 st=gCell(P*.8); float slab=smoothstep(.05,.1,st.y-st.x); dirt=mix(dirt*mix(1.,.86,smoothstep(.62,.8,p)),vec3(.52,.46,.38)*(.86+.24*st.z),slab*(.35+.5*step(.35,st.z))*smoothstep(.62,.8,p));
c=mix(c,c*.7,smoothstep(.36,.47,p)*(1.-path)); c=mix(c,dirt,path);
if(vG.w>.3){ vec3 q=gCell(P*.55); c=mix(c,c*.72,smoothstep(.07,.03,q.y-q.x)*smoothstep(.3,.6,vG.w)*(1.-path)); }
if(vG.z>.02){ vec3 q=gCell(P*.62+n2*.25); float k=smoothstep(.0,.42,vG.z+(n1-.5)*.25), e=q.y-q.x; c=mix(c,vec3(.10,.07,.085),k*.92); float cr=smoothstep(.17,.04,e)*k; ember=cr*(.75+.3*sin(uTime*1.6+n1*9.)); c=mix(c,vec3(.5,.1,.02),cr); }
float wet=smoothstep(-.22,-.5,vW.y); c=mix(c,mix(vec3(.45,.43,.33),vec3(.16,.33,.35),smoothstep(-.45,-.85,vW.y)),wet*.85);
c*=1.-.5*vG.y; float hz=hushAt(P); c=hushPaint(c,hz); diffuseColor.rgb=c;`,
      )
      .replace(
        '#include <lights_fragment_end>',
        '#include <lights_fragment_end>\ntotalEmissiveRadiance+=vec3(1.5,.42,.08)*ember*(1.-hz)+vec3(1.,.95,.8)*waveEdge(P)*.8;',
      );
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}
