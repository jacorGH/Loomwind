// NOISE — every painted texture in the game comes from this one small random image.
// Reading it once is much cheaper on a phone than working the randomness out per pixel.
import * as THREE from '../three.js';

const N = 256;
export const noiseTex = (() => {
  let s = 1337;
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const r = new Uint8Array(N * N),
    d = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) r[i] = rnd() * 256;
  // green is red shifted by (37,17): that turns one 2D read into a blend of two 3D slices
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      d[i * 4] = r[i];
      d[i * 4 + 1] = r[((y + 17) & 255) * N + ((x + 37) & 255)];
      d[i * 4 + 2] = rnd() * 256;
      d[i * 4 + 3] = rnd() * 256;
    }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
})();
export const uNoise = { value: noiseTex };

export const NOISE = /* glsl */ `
#ifndef LW_NOISE
#define LW_NOISE
uniform sampler2D uNoise;
vec4 nCell(vec2 p){ return texelFetch(uNoise,ivec2(p)&255,0); }
float eH(vec2 p){ return nCell(p).r; }
float eN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return textureLod(uNoise,(i+f+.5)/256.,0.).r; }
float kN(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 q=textureLod(uNoise,(i.xy+vec2(37.,17.)*i.z+f.xy+.5)/256.,0.).rg; return mix(q.r,q.g,f.z); }
float kH(vec3 p){ return nCell(p.xy+vec2(37.,17.)*p.z).b; }
/* distance to nearest and second nearest scattered point */
vec2 kCell(vec3 p){ vec3 i=floor(p),f=fract(p); float a=9.,b=9.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z),q=i+g,o=nCell(q.xy+vec2(37.,17.)*q.z).rba,r=g+o-f; float d=dot(r,r); if(d<a){b=a;a=d;}else if(d<b)b=d; }
  return sqrt(vec2(a,b)); }
/* flat version; z is a random number for the cell you are standing in */
vec3 gCell(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.,h=0.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ vec2 g=vec2(x,y); vec4 o=nCell(i+g); vec2 r=g+o.rb-f; float d=dot(r,r); if(d<a){b=a;a=d;h=o.a;}else if(d<b)b=d; }
  return vec3(sqrt(vec2(a,b)),h); }
#endif
`;
