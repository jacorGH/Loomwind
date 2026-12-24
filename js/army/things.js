// THINGS — what the kinlings carry, unpick, chew on and turn into: cocoons, the pale knots on a
// giant, the Thorn Gate, and balls of yarn.
import * as THREE from '../three.js';
import { cocoonMesh, SHAPE } from '../game/fx.js';
import { groundHeight } from '../world/ground.js';
import { ramp } from '../kin/look.js';
import { ELEMENTS } from '../kin/elements.js';
import { elementOf, speciesGene } from '../kin/genome.js';
import { ARMY } from '../config.js';
import { clamp, damp, rand, TAU, dist2 } from '../core/util.js';
import { wayHome } from './roads.js';
import { envMaterial } from '../world/envlook.js';
import { SPOTS } from '../world/layout.js';

const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _c = new THREE.Color();

/* ============================== yarn balls and knots ============================== */
/* Many copies of one small wound-thread shape. Each frame: begin(), put(), end(). */
class Many {
  constructor(scene, geometry, room, material) {
    this.m = new THREE.InstancedMesh(geometry, material, room);
    this.m.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(room * 3).fill(1),
      3,
    );
    this.m.frustumCulled = false;
    this.m.castShadow = true;
    this.m.count = 0;
    this.room = room;
    this.n = 0;
    scene.add(this.m);
  }
  begin() {
    this.n = 0;
  }
  put(x, y, z, rx, ry, rz, s, color, bright = 1) {
    if (this.n >= this.room) return;
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.setScalar(s));
    _m.toArray(this.m.instanceMatrix.array, this.n * 16);
    _c.set(color).multiplyScalar(bright);
    _c.toArray(this.m.instanceColor.array, this.n * 3);
    this.n++;
  }
  end() {
    this.m.count = this.n;
    this.m.visible = this.n > 0;
    if (!this.n) return;
    this.m.instanceMatrix.needsUpdate = true;
    this.m.instanceColor.needsUpdate = true;
  }
  dispose() {
    this.m.removeFromParent();
    this.m.geometry.dispose();
    this.m.material.dispose();
    this.m.dispose();
  }
}
/* thread wound round and round in three directions */
const woundMaterial = glow => {
  const m = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: ramp });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vP;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 w=normalize(vP); float a=dot(w,vec3(.6,.64,.48)), b=dot(w,vec3(-.7,.2,.68)), c=dot(w,vec3(.1,-.8,.6));
        float k=abs(a)<.55?a*9.:abs(b)<.6?b*9.:c*9.; diffuseColor.rgb*=.74+.34*smoothstep(.12,.3,abs(fract(k)-.5));`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>\ntotalEmissiveRadiance+=diffuseColor.rgb*${glow.toFixed(2)};`,
      );
  };
  m.customProgramCacheKey = () => 'wound-' + glow;
  return m;
};
export const yarnBalls = (scene, room) =>
  new Many(scene, new THREE.IcosahedronGeometry(0.25, 3), room, woundMaterial(0.12));
export const knotShapes = (scene, room) =>
  new Many(scene, new THREE.TorusKnotGeometry(0.34, 0.135, 60, 7, 2, 3), room, woundMaterial(0.6));

/* ============================== cocoons ============================== */
/* A sleeping kin wrapped in silk. Enough carriers pick it up and take it to the Loom,
   or to a lit lantern when that is closer. */
export class Cocoon {
  constructor(A, o) {
    // o: id (only for the ones that belong to the map), gene, level, give, need, x, z
    this.A = A;
    this.G = A.G;
    Object.assign(this, o);
    this.isCocoon = true;
    this.pos = new THREE.Vector3(o.x, groundHeight(o.x, o.z), o.z);
    this.el = elementOf({ gene: o.gene });
    this.size = 0.34 + 0.055 * o.need;
    this.radius = this.size;
    this.hands = new Set(); // the kinlings carrying it
    this.lift = 0;
    this.way = null;
    this.stuck = 0;
    this.speed = 0;
    this.yaw = rand(0, TAU);
    this.t = rand(0, 5);
    this.shape();
    this.G.scene.add(this.mesh);
    this.pop = 0;
  }
  shape() {
    this.mesh = cocoonMesh();
    const u = this.mesh.material.uniforms;
    u.uWrap.value = 1;
    u.uSolid.value = 1;
    u.uCol.value.set(ELEMENTS[this.el].color).lerp(_c.set(0xfff0cc), 0.35);
    u.uTint.value = 0.8;
    this.mesh.material.transparent = false;
    this.mesh.material.depthWrite = true;
    this.mesh.castShadow = true;
    this.mesh.visible = true;
  }
  get alive() {
    return !this.gone;
  }
  get strength() {
    let n = 0;
    for (const k of this.hands) if (k.holding) n += k.strength;
    return n;
  }
  get coming() {
    let n = 0;
    for (const k of this.hands) n += k.strength;
    return n;
  }
  get room() {
    return Math.max(0, this.need * 2 - this.coming);
  }
  center(o = new THREE.Vector3()) {
    return o.set(this.pos.x, this.pos.y + this.size + this.lift, this.pos.z);
  }
  /* where the i-th carrier stands */
  grip(k, out) {
    const all = [...this.hands],
      a = (all.indexOf(k) / all.length) * TAU + this.yaw,
      r = this.radius + 0.3;
    out.x = this.pos.x + Math.sin(a) * r;
    out.z = this.pos.z + Math.cos(a) * r;
    return out;
  }
  update(dt) {
    this.t += dt;
    this.pop = Math.min(1, this.pop + dt * 3);
    const p = this.pos,
      n = this.strength,
      going = n >= this.need && !this.home;
    // too few hands for too long: they give it a rest, and do not try again right away
    this.tired = Math.max(0, (this.tired || 0) - dt);
    this.short = n > 0 && n < this.need && !this.home ? (this.short || 0) + dt : 0;
    if (this.short > ARMY.giveUp) {
      this.tired = 12;
      this.short = 0;
      for (const k of [...this.hands]) k.letGo(true);
    }
    this.lift = damp(this.lift, going ? 0.3 : 0, 7, dt);
    const top = going
      ? ARMY.carrySlow +
        (ARMY.carryFast - ARMY.carrySlow) * clamp((n - this.need) / Math.max(1, this.need))
      : 0;
    this.speed = damp(this.speed, top * (1 + this.G.perk('carry')), 4, dt);
    const lit = this.G.save.lit;
    if (going && (!this.way || this.known !== lit.length)) {
      if (!this.way) this.G.audio.play('lift', { at: p });
      Object.assign(this, wayHome(p.x, p.z, lit)); // sets way and to
      this.known = lit.length;
    }
    if (!going && this.speed < 0.1) this.way = null;
    if (going && this.way) {
      while (this.way.length > 1 && dist2(p, this.way[0]) < 1.6) this.way.shift();
      const to = this.way[0],
        dx = to.x - p.x,
        dz = to.z - p.z,
        d = Math.hypot(dx, dz) || 1,
        ox = p.x,
        oz = p.z;
      p.x += (dx / d) * this.speed * dt;
      p.z += (dz / d) * this.speed * dt;
      // over the odd rock if it has to, but never off the land
      if (this.over > 0) this.over -= dt;
      else this.G.world.confine(p, this.radius * 0.7);
      const moved = Math.hypot(p.x - ox, p.z - oz);
      this.stuck = moved < this.speed * dt * 0.35 ? this.stuck + dt : 0;
      if (this.stuck > 0.5) {
        this.over = 1.6;
        this.stuck = 0;
      }
      this.yaw += dt * 0.25;
      const [hx, hz] = this.to < 0 ? SPOTS.loom : SPOTS.shrines[this.to];
      if (Math.hypot(p.x - hx, p.z - hz) < (this.to < 0 ? 5 : 1.7 + this.radius)) this.arrive();
    }
    p.y = damp(p.y, groundHeight(p.x, p.z), 14, dt);
    const m = this.mesh,
      sway = this.speed > 0.4 ? Math.sin(this.t * 13) * 0.07 : Math.sin(this.t * 1.7) * 0.02,
      s = this.size * (0.3 + 0.7 * this.pop);
    m.visible = dist2(p, this.G.player.pos) < 60;
    this.sit(m, p, s, sway);
  }
  sit(m, p, s, sway) {
    m.position.set(p.x, p.y + this.size * 0.86 + this.lift + Math.abs(sway) * 0.5, p.z);
    m.scale.set(s * 0.86, s * 1.12, s * 0.86);
    m.rotation.set(0.5 + sway, this.yaw * 0.6, sway * 1.5);
    m.material.uniforms.uGlow.value = 0.12 + 0.1 * Math.sin(this.t * 2.2);
  }
  /* the Loom takes it in, or the lantern does, and out come the newcomers */
  arrive() {
    if (this.home) return;
    this.home = true;
    const G = this.G,
      from = this.mesh.position.clone(),
      far = this.to >= 0 && G.world.shrines[this.to],
      to = far
        ? new THREE.Vector3(far.x, far.y + 1.7, far.z)
        : G.world.loomPos.clone().setY(G.world.loomPos.y + 2.5);
    if (far) {
      far.pulse = 1; // the lantern flares up
      this.from = [far.x, far.z];
    }
    for (const k of [...this.hands]) k.letGo(true);
    this.A.cocoons = this.A.cocoons.filter(c => c !== this);
    this.A.arriving.add(this);
    G.audio.play('threadOut', { at: from });
    G.fight.add((dt, t) => {
      const q = clamp(t / 0.6),
        m = this.mesh;
      m.position.lerpVectors(from, to, q);
      m.position.y += Math.sin(q * Math.PI) * 1.6;
      m.rotation.y += dt * 12;
      m.scale.setScalar(this.size * (1 - 0.75 * q));
      G.fx.mote(m.position, 0xfff0c4, 0.6, 0.3);
      if (q < 1) return true;
      G.fx.silk(to, 34, 4.4, 0);
      G.audio.play('weave1', { at: to });
      this.A.arriving.delete(this);
      this.deliver();
      this.dispose();
      return false;
    });
  }
  deliver() {
    this.A.hatched(this);
  }
  dispose() {
    this.gone = true;
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/* A lost piece of a sewing box, from world/notions.js. Heavier than a cocoon, and it always goes to
   the Loom's keeper: what is inside is not somebody, but something you get to keep. */
const shapes = {};
export class Notion extends Cocoon {
  constructor(A, def) {
    super(A, {
      id: def.id,
      def,
      gene: speciesGene('brandle'),
      level: 1,
      give: 0,
      need: def.need,
      x: def.at[0],
      z: def.at[1],
    });
    this.isNotion = true;
    this.radius = def.size * 0.72;
    this.yaw = def.need; // each lies its own way
  }
  shape() {
    const d = this.def;
    shapes.mat ||= envMaterial({ moss: false });
    shapes[d.id] ||= d.make();
    this.mesh = new THREE.Mesh(shapes[d.id], shapes.mat);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  sit(m, p, s, sway) {
    m.position.set(p.x, p.y + this.lift + Math.abs(sway) * 0.4 - 0.02, p.z);
    m.scale.setScalar(this.def.size * (0.3 + 0.7 * this.pop));
    m.rotation.set(sway * 0.6, this.yaw, sway);
  }
  deliver() {
    this.A.treasure(this);
  }
  dispose() {
    this.gone = true;
    this.mesh.removeFromParent(); // its shape is kept for the next game
  }
}

/* ============================== the Thorn Gate ============================== */
const THORNS = 1500; // how much chewing it takes
/* The Thorn Gate, once it can be chewed through. Fight treats it like a very patient foe. */
export class Thorns {
  constructor(A) {
    this.A = A;
    this.isGate = true;
    this.isBoss = true;
    this.team = 'wild';
    this.pos = new THREE.Vector3().copy(A.G.world.gatePos);
    this.pos.z += 0.6;
    this.radius = 1.5;
    this.height = 3;
    this.element = 'prism';
    this.kin = { level: '', gene: speciesGene('cobblet') };
    this.hp = this.maxHp = THORNS;
    this.guard = 0;
    this.will = this.willMax = this.steel = 1;
    this.st = {};
    this.dazed = this.safe = this.reactT = 0;
    this.mark = null;
    this.angry = true;
    this.appear = 1;
    this.rig = { hit() {} };
    this.km = { u: { uFlash: { value: 0 } } };
  }
  get alive() {
    return this.hp > 0;
  }
  has() {
    return false;
  }
  push() {}
  center(o = new THREE.Vector3()) {
    return o.set(this.pos.x, this.pos.y + 1.6, this.pos.z);
  }
  head(o) {
    return this.center(o);
  }
}

/* sparkles that say "over here" on something waiting to be picked up */
export function beckon(G, p, color, dt) {
  if (Math.random() < dt * 3)
    G.fx.add.add(
      p.x + rand(-0.4, 0.4),
      p.y + rand(0.1, 0.5),
      p.z + rand(-0.4, 0.4),
      0,
      rand(0.4, 1),
      0,
      rand(0.6, 1.1),
      rand(0.14, 0.3),
      color,
      { drag: 0.4, shape: SHAPE.spark, spin: 3 },
    );
}
