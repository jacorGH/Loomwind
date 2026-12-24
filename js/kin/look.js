// LOOK — the cel-shaded paint for kin and people: patterns, eyes, glow, ink outline,
// plus the effects every fighter needs (hit flash, unravel, the colorless Hush).
import * as THREE from '../three.js';
import { NOISE, uNoise } from '../core/noise.js';

/* light ramp: soft-edged steps, like cel paint */
export const ramp = (() => {
  const n = 128,
    d = new Uint8Array(n * 4),
    ss = (a, b, x) => {
      x = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return x * x * (3 - 2 * x);
    };
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1),
      v = 0.2 + 0.46 * ss(0.44, 0.5, x) + 0.34 * ss(0.68, 0.74, x);
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.round(v * 255);
    d[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();

/* shared by every kin so one line of code moves them all */
export const shared = {
  uTime: { value: 0 },
  uRim: { value: new THREE.Color(0xbfd2ff) },
  uRimAmt: { value: 0.55 },
  uOutW: { value: 0.0028 },
  uNoise,
};

const PATTERNS = {
  none: 0,
  stripes: 1,
  spots: 2,
  bands: 3,
  swirl: 4,
  patches: 5,
  cracks: 6,
  facets: 7,
  waves: 8,
  bolts: 9,
};

const PAINT = /* glsl */ `
/* returns how much accent paint sits here, 0..1 */
float kPattern(vec4 s, vec3 p){
  if(s.x<.5) return 0.;
  float k=s.y, a=s.z, w=s.w;
  if(s.x<1.5){ float v=sin(p.z*k+p.y*k*.35+(kN(p*4.)-.5)*w*4.)*.5+.5; return smoothstep(a+.05,a-.05,v)*smoothstep(-.35,.0,kN(p*2.3)-.32); }
  if(s.x<2.5){ vec2 c=kCell(p*k*.72); return smoothstep(a+.03,a-.03,c.x); }
  if(s.x<3.5){ float v=sin(p.z*k-p.y*k*.4)*.5+.5; return smoothstep(a+.05,a-.05,v); }
  if(s.x<4.5){ float n=kN(p*k+w*1.7*vec3(kN(p*k*.8+3.1),kN(p*k*.8+7.7),kN(p*k*.8+5.2))); float v=abs(fract(n*3.)-.5)*2.; return smoothstep(a+.08,a-.04,v); }
  if(s.x<5.5){ return smoothstep(.5+a*.3-.02,.5+a*.3+.02,kN(p*k)*.7+kN(p*k*2.1)*.42); }
  if(s.x<6.5){ vec2 c=kCell(p*k); return smoothstep(a*.42,a*.12,c.y-c.x); }
  if(s.x<7.5){ vec2 c=kCell(p*k); return smoothstep(.04,.02,c.y-c.x)*.9+smoothstep(.42,.4,c.x)*step(.62,kH(floor(p*k+.5)))*.5; }
  if(s.x<8.5){ float v=sin(p.y*k*1.6+sin(p.z*k*.8)*1.3+p.x*2.)*.5+.5; return smoothstep(a+.05,a-.05,v); }
  float z=p.z*k*.8, v=abs(p.y*3.2-1.1-(abs(fract(z)-.5)*1.1)); return smoothstep(a*.5,a*.36,v)*step(.12,fract(z*.5+.3));
}
`;

function kinUniforms(gene, meta) {
  const prism = gene.mix && ['ember', 'tide', 'gale', 'stone'].every(e => gene.mix[e] >= 0.12);
  const c = gene.colors,
    col = h => ({ value: new THREE.Color(h) }),
    pat = p =>
      new THREE.Vector4(p ? PATTERNS[p.type] || 0 : 0, p?.scale || 1, p?.amount || 0, p?.warp || 0);
  return {
    ...shared,
    uBase: col(c.base),
    uBelly: col(c.belly),
    uAccent: col(c.accent),
    uDark: col(c.dark),
    uGlow: col(c.glow),
    uEye: col(c.eye),
    uPatA: { value: pat(gene.shape.pattern) },
    uPatB: { value: pat(gene.pattern2) },
    uPatGlow: { value: gene.pattern2?.glow || 0 },
    uPatCol: col(gene.pattern2?.color ?? c.accent),
    uSpot: col(meta.spot ?? c.glow),
    uRockTip: col(meta.rockTip ?? 0x888888),
    uRockGlow: {
      value: new THREE.Vector4(
        ...(meta.rockGlow != null ? new THREE.Color(meta.rockGlow).toArray() : [0, 0, 0]),
        meta.rockGlow != null ? 1 : 0,
      ),
    },
    uEyeStyle: { value: gene.shape.eye.style || 0 },
    uPrism: { value: prism ? 1 : 0 },
    uBlink: { value: 0 },
    uMood: { value: 0 },
    uLook: { value: new THREE.Vector2() },
    uHush: { value: 0 },
    uFlash: { value: 0 },
    uFlashCol: col(0xffffff),
    uGone: { value: 0 },
    uCharge: { value: 0 },
    uFade: { value: 0 },
  };
}

const vertHead = /* glsl */ `#include <common>
attribute vec4 aMask; attribute vec4 aInfo; attribute vec3 aCol;
varying vec4 vMask; varying vec4 vInfo; varying vec3 vCol; varying vec3 vBind; varying float vUp;
uniform float uTime;`;
const vertBody = /* glsl */ `#include <begin_vertex>
vMask=aMask; vInfo=aInfo; vCol=aCol; vBind=position; vUp=normal.y;
if(aInfo.x>4.5&&aInfo.x<5.5){ float h=aInfo.z*aInfo.z; float a=uTime*7.+position.x*9.+position.z*7.; transformed+=vec3(sin(a)*.05,sin(a*1.3+1.)*.035,cos(a*.9)*.05)*h; }`;

const fragHead = /* glsl */ `#include <common>
varying vec4 vMask; varying vec4 vInfo; varying vec3 vCol; varying vec3 vBind; varying float vUp;
uniform float uFade,uTime,uHush,uFlash,uGone,uBlink,uMood,uEyeStyle,uPatGlow,uRimAmt,uCharge,uPrism;
uniform vec3 uPatCol,uBase,uBelly,uAccent,uDark,uGlow,uEye,uSpot,uRockTip,uFlashCol,uRim; uniform vec4 uPatA,uPatB,uRockGlow; uniform vec2 uLook;
float kinGlow; ${NOISE}${PAINT}`;

const fragPaint = /* glsl */ `
float kind=floor(vInfo.x+.5); vec3 P=vec3(abs(vBind.x),vBind.yz); vec3 paint=vCol; vec3 lit=vec3(0.); kinGlow=0.; float isEye=0.;
float gone=1.;
if(uFade>.01&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<uFade) discard; 
if(uGone>0.){ gone=kN(vBind*vec3(6.,30.,6.))*.75+kN(vBind*3.)*.25-uGone*1.12; if(gone<0.) discard; }
if(kind<.5){
  float n=kN(P*9.); paint=uBase*(.93+.14*kN(P*3.));
  float belly=smoothstep(.26,.32,vMask.x+(n-.5)*.2);
  float pa=kPattern(uPatA,P), split=smoothstep(.02,-.04,P.z+(kN(P*4.)-.5)*.5);
  paint=mix(paint,uAccent,pa*(1.-belly)*.92);
  float pb=kPattern(uPatB,P);
  if(uPatGlow>.01){ pb*=1.-belly*.8; paint=mix(paint,uPatCol,pb); kinGlow=pb*uPatGlow*(.55+.45*sin(uTime*2.4+P.z*5.+P.y*3.)); }
  else paint=mix(paint,uAccent,pb*split*(1.-belly)*.85);
  if(uPrism>.5) paint=mix(paint,.58+.42*cos(6.283*(P.z*.55+P.y*.45+vec3(0.,.33,.67))+uTime*.5),.34);
  paint=mix(paint,uBelly*(.95+.1*n),belly);
  paint=mix(paint,uAccent,smoothstep(.42,.5,vMask.y+(n-.5)*.34));
  paint=mix(paint,uDark,smoothstep(.45,.55,vMask.z));
}else if(kind<1.5){ paint*=.94+.12*kN(P*14.); kinGlow=vMask.w; }
else if(kind<2.5){
  float ch=vInfo.y, sp=vInfo.z; vec3 c2=vCol;
  float vein=abs(fract(ch*3.+sp*1.2)-.5)*2.; paint*=mix(.84,1.,smoothstep(.0,.16,vein));
  paint=mix(paint,paint*.62,smoothstep(.86,.9,ch)); 
  if(vMask.x>.5){ vec2 d=(vec2(ch,sp)-vec2(.46,.62))*vec2(1.,1.35); float r=length(d)+(kN(P*10.)-.5)*.03; 
    paint=mix(paint,uDark,smoothstep(.255,.24,r)); paint=mix(paint,uSpot,smoothstep(.2,.185,r)); paint=mix(paint,uDark,smoothstep(.115,.1,r)); paint=mix(paint,vec3(1.),smoothstep(.04,.03,length(d-vec2(-.04,.04)))); }
  lit=paint*.22; kinGlow=0.;
}else if(kind<3.5){ if(vMask.w>1.5) paint=mix(uGlow,vec3(1.),.25*vCol.r); lit=paint*(1.05+.25*sin(uTime*3.+vBind.z*6.)); paint*=.15; }
else if(kind<4.5){
  isEye=1.; vec2 e=vInfo.yz; float side=sign(vBind.x+1e-5), r=length(e);
  vec2 c=e-vec2(-.1,-.02)-uLook*vec2(side,1.); float ir=length(c);
  vec3 iris=mix(uEye*1.25,uEye*.42,smoothstep(-.75,.55,c.y)); iris=mix(iris,uEye*.3,smoothstep(.62,.76,ir));
  float pupil=uEyeStyle>2.5?0.:uEyeStyle<.5?smoothstep(.44,.38,ir):uEyeStyle<1.5?smoothstep(.22,.16,length(c*vec2(1.5,.42))):smoothstep(.78,.5,ir)*.82;
  paint=mix(vec3(.96,.94,.9),iris,smoothstep(.84,.78,ir)); paint=mix(paint,vec3(.05,.03,.08),pupil);
  if(uEyeStyle>1.5&&uEyeStyle<2.5) paint=mix(paint,uEye*1.3,smoothstep(.2,.6,ir)*smoothstep(-.1,-.75,c.y)*.9);
  if(uEyeStyle>2.5){ paint=mix(vec3(.09,.05,.1),uEye*.9,smoothstep(.1,-.8,e.y)*.8); }
  float hx=e.x*side; float shine=smoothstep(.27,.21,length(vec2(hx+.26,e.y-.36)))+smoothstep(.13,.08,length(vec2(hx-.26,e.y+.3)))*.8;
  paint=mix(paint,vec3(1.),clamp(shine,0.,1.));
  paint=mix(paint,vec3(.09,.05,.11),smoothstep(.83,.93,r+max(0.,e.y)*.1));
  if(uHush>.05){ paint=mix(paint,vec3(.93,.9,1.)*(1.-.35*r),smoothstep(.15,.5,uHush)); }
  float lid=mix(1.05,-1.05,uBlink)-max(0.,uMood)*(.42-e.x*.5), low=-1.05+max(0.,-uMood)*(.62-e.x*e.x*.35);
  float shut=max(smoothstep(-.03,.03,e.y-lid),smoothstep(.03,-.03,e.y-low));
  float line=smoothstep(.13,.07,abs(e.y-lid))*step(lid,.96)+smoothstep(.12,.06,abs(e.y-low))*step(-.96,low);
  paint=mix(paint,uBase*.86,shut); paint=mix(paint,vec3(.1,.05,.12),clamp(line,0.,1.)*step(r,.97));
  lit=paint*mix(.34,.7,smoothstep(.15,.5,uHush))*(1.-shut);
}else if(kind<5.5){ float h=vInfo.z, x=abs(vInfo.y-.5)*2.; float core=h*1.05+x*.35; lit=mix(mix(vec3(1.,.97,.82),vCol,smoothstep(.12,.4,core)),uGlow*.9,smoothstep(1.,1.35,core))*1.12; lit=mix(lit,vCol,.35); paint=vec3(0.); }
else{
  vec2 c=kCell(P*5.2+vec3(3.1,0.,0.)); paint=vCol*(.86+.24*kN(P*8.)); 
  if(uRockGlow.w>.5){ float g=smoothstep(.17,.05,c.y-c.x); lit=uRockGlow.rgb*g*(.9+.35*sin(uTime*2.+P.z*5.)); paint=mix(paint,uRockGlow.rgb*.4,g*.5); }
  else paint=mix(paint,uRockTip*(.9+.25*kN(P*18.)),smoothstep(.86,.93,vUp+(kN(P*7.)-.5)*.55)*smoothstep(.55,.8,vInfo.w));
}
paint*=mix(vec3(.46,.38,.56),vec3(1.),vInfo.w);
if(uHush>0.){ float l=dot(paint,vec3(.3,.55,.15)); vec3 pale=mix(vec3(.34,.33,.47),vec3(.9,.88,.98),smoothstep(.02,.62,l)); paint=mix(paint,pale,uHush); lit=mix(lit,vec3(dot(lit,vec3(.35)))*vec3(.8,.78,1.),uHush*.75); }
diffuseColor.rgb=paint;
if(uGone>0.) lit+=mix(vec3(1.),uGlow,.6)*smoothstep(.12,.0,gone)*2.2;
lit+=uGlow*uCharge*.55;
`;

const fragLight = /* glsl */ `#include <lights_fragment_end>
{ float rim=1.-saturate(dot(normal,normalize(vViewPosition))); rim=smoothstep(.62,.86,rim)*(.35+.65*saturate(normal.y*.8+.4)); 
  lit+=uRim*rim*uRimAmt*(isEye>.5?.0:1.)*mix(.35,1.,vInfo.w)*(.25+diffuseColor.rgb);
  lit+=uGlow*kinGlow*(1.-uHush*.8)*.8; }
totalEmissiveRadiance+=lit;`;

export function paintMaterial(uniforms) {
  const m = new THREE.MeshToonMaterial({ gradientMap: ramp });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', vertHead)
      .replace('#include <begin_vertex>', vertBody);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', fragHead)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + fragPaint)
      .replace('#include <lights_fragment_end>', fragLight)
      .replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,uFlashCol,uFlash);',
      );
  };
  m.customProgramCacheKey = () => 'kin-paint-1';
  m.userData.u = uniforms;
  return m;
}

/* Ink outline: the same skin, swollen a hair and seen from the inside. Stays the same width on screen. */
export function inkMaterial(uniforms, color) {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide });
  m.userData.u = {
    uNoise,
    uFade: uniforms.uFade,
    uTime: uniforms.uTime,
    uGone: uniforms.uGone,
    uOutW: uniforms.uOutW,
    uInk: { value: new THREE.Color(color) },
    uInkAmt: { value: 1 },
    uFlash: uniforms.uFlash,
    uFlashCol: uniforms.uFlashCol,
  };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 aInfo; varying vec3 vBind; varying float vK; uniform float uTime,uOutW,uInkAmt;',
      )
      .replace(
        '#include <begin_vertex>',
        vertBody.replace(
          'vMask=aMask; vInfo=aInfo; vCol=aCol; vBind=position; vUp=normal.y;',
          'vBind=position; vK=aInfo.x;',
        ),
      )
      .replace(
        '#include <project_vertex>',
        `
        vec4 mv0=modelViewMatrix*vec4(transformed,1.); float w=uOutW*clamp(-mv0.z,3.,26.)*uInkAmt; if(aInfo.x>3.5&&aInfo.x<4.5) w*=.35; if(aInfo.x>4.5&&aInfo.x<5.5) w=0.;
        vec3 nV=normalize(normalMatrix*objectNormal); mv0.xyz+=nV*w; 
        vec4 mvPosition=mv0; gl_Position=projectionMatrix*mvPosition;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vBind; varying float vK; uniform float uFade,uGone,uFlash; uniform vec3 uInk,uFlashCol; ${NOISE}`,
      )
      .replace(
        '#include <color_fragment>',
        `if(vK>4.5&&vK<5.5) discard; if(uFade>.01&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<uFade) discard;  if(uGone>0.&&kN(vBind*vec3(6.,30.,6.))*.75+kN(vBind*3.)*.25-uGone*1.12<0.) discard; diffuseColor.rgb=mix(uInk,uFlashCol,uFlash);`,
      );
  };
  m.customProgramCacheKey = () => 'kin-ink-1';
  return m;
}
export { kinUniforms };

/* ---------- the same look for a crowd ----------
   Used by army/crowd.js. The pose comes from a texture (the flip book) instead of bones, and each
   kinling carries its own flash, blink and so on, where a single kin keeps them as uniforms. */
const crowdHead = /* glsl */ `#include <common>
attribute float aId; attribute vec4 aPose; attribute vec4 aState;
uniform sampler2D uBook; uniform float uRows;
varying vec4 vState; varying float vSee;
vec3 page(float row){ return texelFetch(uBook,ivec2(int(aId+.5),int(row+.5)),0).xyz; }
vec3 posed(float from){ return mix(page(aPose.x+from),page(aPose.y+from),aPose.z); }`;
const crowdPos = 'vec3 transformed=posed(0.); vState=aState; vSee=aPose.w;';
const crowdFrag = /* glsl */ `varying vec4 vState; varying float vSee;
#define uFade vSee
#define uFlash vState.x
#define uGone vState.y
#define uBlink vState.z
#define uMood vState.w
`;
const swap = (text, a, b) => {
  if (!text.includes(a)) throw new Error('crowd look: missing ' + a.slice(0, 40));
  return text.replace(a, b);
};
export function crowdPaint(m) {
  const single = m.onBeforeCompile;
  m.onBeforeCompile = sh => {
    single(sh);
    let v = swap(sh.vertexShader, '#include <common>', crowdHead);
    v = swap(v, '#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(posed(uRows));');
    sh.vertexShader = swap(v, '#include <begin_vertex>', crowdPos);
    sh.fragmentShader = swap(
      sh.fragmentShader,
      'uniform float uFade,uTime,uHush,uFlash,uGone,uBlink,uMood,uEyeStyle',
      crowdFrag + 'uniform float uTime,uHush,uEyeStyle',
    );
  };
  m.customProgramCacheKey = () => 'kin-crowd-paint-1';
  return m;
}
export function crowdInk(m, uniforms) {
  const single = m.onBeforeCompile;
  Object.assign(m.userData.u, { uBook: uniforms.uBook, uRows: uniforms.uRows });
  m.onBeforeCompile = sh => {
    single(sh);
    let v = swap(sh.vertexShader, '#include <common>', crowdHead);
    v = swap(v, '#include <begin_vertex>', crowdPos);
    v = swap(
      v,
      'modelViewMatrix*vec4(transformed,1.)',
      'modelViewMatrix*instanceMatrix*vec4(transformed,1.)',
    );
    v = swap(v, 'normalMatrix*objectNormal', 'normalMatrix*mat3(instanceMatrix)*posed(uRows)');
    sh.vertexShader = v;
    sh.fragmentShader = swap(
      sh.fragmentShader,
      'uniform float uFade,uGone,uFlash;',
      crowdFrag.replace('#define uBlink vState.z\n#define uMood vState.w\n', ''),
    );
  };
  m.customProgramCacheKey = () => 'kin-crowd-ink-1';
  return m;
}
/* and for their shadows */
export function crowdDepth(uniforms) {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uBook: uniforms.uBook, uRows: uniforms.uRows });
    const v = swap(sh.vertexShader, '#include <common>', crowdHead);
    sh.vertexShader = swap(v, '#include <begin_vertex>', crowdPos);
  };
  m.customProgramCacheKey = () => 'kin-crowd-depth-1';
  return m;
}
