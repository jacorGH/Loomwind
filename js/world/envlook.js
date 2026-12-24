// ENVLOOK — one painterly material for ground, trees, rocks and huts, plus the shared
// uniforms that let color drain out of the forest and flood back in.
import * as THREE from '../three.js';
import { ramp } from '../kin/look.js';
import { NOISE, uNoise } from '../core/noise.js';
import { HUSH } from './layout.js';

export const env = {
  uTime: { value: 0 },
  uHushC: { value: new THREE.Vector4(HUSH.x, HUSH.z, HUSH.full, HUSH.edge) },
  uWave: { value: -100 },
  uNight: { value: 0 }, // how dark it is, see hours.js
  uSee: { value: new THREE.Vector3() },
  uBig: { value: new THREE.Vector4() }, // middle and size of an awake giant. Size 0 means there is none
  uSeeOn: { value: 1 },
  uWind: { value: 1 },
  uFocus: { value: new THREE.Vector3() },
  uNoise,
};
export const NOISE2 = NOISE;
export const HUSHFN = /* glsl */ `
uniform vec4 uHushC; uniform float uWave;
float hushAt(vec2 p){ float d=distance(p,uHushC.xy); return (1.-smoothstep(uHushC.z,uHushC.w,d))*smoothstep(uWave-7.,uWave+1.,d); }
float waveEdge(vec2 p){ float d=distance(p,uHushC.xy); return smoothstep(5.,0.,abs(d-uWave+3.))*step(0.,uWave); }
vec3 hushPaint(vec3 c, float h){ float l=dot(c,vec3(.32,.52,.16)); return mix(c,mix(vec3(.25,.25,.36),vec3(.83,.82,.93),smoothstep(.01,.52,l)),h); }
`;
/* Trees between the camera and you turn to a fine screen of dots instead of blocking the view.
   So do the ones in front of a giant that is awake. */
export const SEEFN = /* glsl */ `
uniform vec3 uSee; uniform vec4 uBig; uniform float uSeeOn;
void seeThrough(vec3 w){ if(uSeeOn<.5) return; vec3 c=cameraPosition, ab=uSee-c; float L=length(ab); float t=dot(w-c,ab)/(L*L); float hole=0.;
  if(t>.0&&t<.93){ float d=distance(w,c+ab*t); hole=1.-smoothstep(1.2+t*.7,2.5+t*1.1,d); }
  hole=max(hole,1.-smoothstep(2.,4.5,distance(w,c)));
  if(uBig.w>0.){ vec3 g=uBig.xyz-c; float s=dot(w-c,g)/dot(g,g); if(s>0.&&s<1.) hole=max(hole,.9-.9*smoothstep(uBig.w*.8,uBig.w*1.25,distance(w,c+g*s))); }
  if(hole>.02){ float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(g<hole*1.02) discard; } }
`;

/* opts: leafy (sways + leaf paint), see (fades out of the way), rock (moss), tint (per-instance leaf color) */
export function envMaterial(o = {}) {
  const m = new THREE.MeshToonMaterial({ gradientMap: ramp, vertexColors: true });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, env);
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aLeaf; ${o.tint ? 'attribute vec3 aTint; varying vec3 vTint;' : ''} varying float vLeaf; varying vec3 vW; varying vec3 vO; varying float vUpN; uniform float uTime,uWind;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vLeaf=aLeaf; vO=position; ${o.tint ? 'vTint=aTint;' : ''}
#ifdef USE_INSTANCING
 vec3 iw=(instanceMatrix*vec4(position,1.)).xyz; vUpN=normalize(mat3(instanceMatrix)*normal).y;
#else
 vec3 iw=position; vUpN=normal.y;
#endif
iw=(modelMatrix*vec4(iw,1.)).xyz;
float sw=aLeaf*uWind*(.05+.012*position.y); transformed.x+=sin(uTime*1.3+iw.x*.35+iw.z*.2+position.y*.4)*sw; transformed.z+=cos(uTime*1.1+iw.z*.4+position.y*.3)*sw*.8; vW=iw;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying float vLeaf; varying vec3 vW; varying vec3 vO; varying float vUpN; uniform float uTime; ${o.tint ? 'varying vec3 vTint;' : ''} ${NOISE2}${HUSHFN}${o.see ? SEEFN : ''}`,
      )
      .replace(
        '#include <color_fragment>',
        `
${o.see ? 'seeThrough(vW);' : ''}
vec3 c=vColor.rgb; float glowy=0.;
if(vLeaf>.5&&vLeaf<1.5){ ${o.tint ? 'c*=vTint;' : ''} float a=kN(vO*vec3(1.1,1.3,1.1)); c*=.86+.26*a; }
else if(vLeaf>1.5){ glowy=1.; }
else { float g=kN(vO*vec3(5.,1.3,5.)); c*=.84+.3*g; ${o.moss === false ? '' : `c=mix(c,vec3(.30,.40,.20)*(.8+.5*kN(vO*9.)),smoothstep(.62,.8,vUpN+(kN(vO*3.)-.5)*.6)*${o.rock ? '.85' : '.6'});`} }
float hz=hushAt(vW.xz); c=hushPaint(c,hz); diffuseColor.rgb=c;`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
if(vLeaf>.5&&vLeaf<1.5){ vec3 q=vO*vec3(3.1,7.2,3.1)+vec3(0.,sin(vO.x*3.+vO.z*2.3)*.8,0.); float n0=kN(q); vec3 bump=vec3(kN(q+vec3(.4,0.,0.)),kN(q+vec3(0.,.4,0.)),kN(q+vec3(0.,0.,.4)))-n0; normal=normalize(normal-(viewMatrix*vec4(bump,0.)).xyz*1.55); diffuseColor.rgb*=.86+.26*smoothstep(.2,.8,n0); }`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
totalEmissiveRadiance+=vec3(1.,.95,.8)*waveEdge(vW.xz)*.7; if(glowy>.5) totalEmissiveRadiance+=vColor.rgb*(1.15+.2*sin(uTime*2.+vW.x))*(1.-hz*.9);`,
      );
  };
  m.customProgramCacheKey = () =>
    'env' +
    (o.tint ? 't' : '') +
    (o.see ? 's' : '') +
    (o.rock ? 'r' : '') +
    (o.moss === false ? 'n' : '');
  return m;
}
