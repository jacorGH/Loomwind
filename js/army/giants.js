// GIANTS — kin that the Hush has swollen and tied down. Pale knots hold each one: when your
// kinlings have unpicked them all it topples, and the crown knot lies open for a while.
//
// To add a giant, add an entry to LIST. Any kin or hybrid works as a body: the knots find their own
// place on the skin, and the attacks do not care how many legs it has.
import * as THREE from '../three.js';
import { Actor } from '../game/actor.js';
import { MARK } from '../game/fx.js';
import { KinMesh } from '../kin/kinmesh.js';
import { Rig } from '../kin/rig.js';
import { speciesGene, mergeGenes, makeKin, GROWTH } from '../kin/genome.js';
import { ELEMENTS } from '../kin/elements.js';
import { ZONES } from '../world/layout.js';
import { groundHeight } from '../world/ground.js';
import { GIANTS as TUNE } from '../config.js';
import { clamp, damp, rand, pick, TAU, wrap, dist2, angleTo } from '../core/util.js';

/* knots: [bone, which side of it, size]. A bone is part of the skeleton in kin/body.js:
   fL is a foreleg below the knee, hU a hind leg above it, L and R are left and right. */
export const LIST = [
  {
    id: 'treadle',
    name: 'Treadle',
    title: 'Treadle, who shook the glades',
    gene: () => speciesGene('crumbear'),
    zone: 'first',
    at: [0, 19],
    tall: 6.3,
    want: 14, // how many kinlings to bring
    knotHp: 440,
    crownHp: 1300,
    power: 1.2, // how hard it hits you. Kinlings lose a heart per blow, whoever strikes it
    haste: 0.95, // how eager it is: more means shorter rests between attacks
    speed: 2.3,
    knots: [
      ['fLL', [-1, 0.1, 0.5], 1.1],
      ['fLR', [1, 0.1, 0.5], 1.1],
      ['hUL', [-1, 0.1, 0.35], 1.15],
      ['hUR', [1, 0.1, 0.35], 1.15],
    ],
    crown: ['head', [0, 1, 0.25], 1.35],
    moves: ['stomp', 'sweep', 'slam'],
    fall: { turn: 1.42, h: 0.55, sink: 0.17 },
    gift: ['crumbear', 5],
  },
  {
    id: 'mordant',
    name: 'Mordant',
    title: 'Mordant, the banked furnace',
    gene: () => speciesGene('scorab'),
    zone: 'ember',
    at: [57, 12],
    tall: 4.9,
    want: 22,
    base: 5, // with squads above this level it is that much tougher
    knotHp: 1350,
    crownHp: 4700,
    power: 1.75,
    haste: 1.15,
    speed: 2.9,
    knots: [
      ['fLL', [-1, 0.5, 0.2], 1.1],
      ['fLR', [1, 0.5, 0.2], 1.1],
      ['hLL', [-1, 0.5, -0.2], 1.1],
      ['hLR', [1, 0.5, -0.2], 1.1],
      ['hips', [0, 1, -0.7], 1.3],
    ],
    crown: ['chest', [0, -1, 0], 1.5], // on its belly, so it has to be rolled over first
    moves: ['charge', 'vents', 'stomp', 'charge'],
    fall: { turn: Math.PI, h: 0.42, sink: 0.13 },
    gift: ['scorab', 6],
  },
  {
    id: 'thrum',
    name: 'Thrum',
    title: 'Thrum, the cold song',
    gene: () => mergeGenes(speciesGene('wendeel'), speciesGene('mothrel'), 5),
    zone: 'hem',
    at: [0, -86],
    tall: 6.4,
    want: 30,
    base: 7,
    knotHp: 2100,
    crownHp: 8200,
    power: 2.35,
    haste: 1.5,
    speed: 3.6,
    knots: [
      ['chest', [-1, 0.5, 0.1], 1.15],
      ['chest', [1, 0.5, 0.1], 1.15],
      ['neck', [0, -0.2, 1], 1.15],
      ['tail2', [0, 1, 0], 1.15],
      ['tail4', [0, 1, -0.4], 1.1],
    ],
    crown: ['head', [0, 0.25, 1], 1.4],
    moves: ['gust', 'hail', 'sweep', 'charge', 'hail'],
    fall: { turn: 1.1, h: 0.6, sink: 0.36 },
    gift: [null, 6], // its own kind
  },
  // the next three can be freed in any order, and nobody has to. perk = what they leave you with
  {
    id: 'heddle',
    name: 'Heddle',
    title: 'Heddle, the drowned bell',
    gene: () => speciesGene('rillet'),
    zone: 'tide',
    at: [-57, 11],
    tall: 4.5,
    want: 30,
    base: 7,
    knotHp: 1900,
    crownHp: 7000,
    power: 2.1,
    haste: 1.25,
    speed: 3,
    knots: [
      ['fLL', [-1, 0.6, 0.2], 1.05],
      ['fLR', [1, 0.6, 0.2], 1.05],
      ['hLL', [-1, 0.6, -0.2], 1.05],
      ['hLR', [1, 0.6, -0.2], 1.05],
      ['tail3', [0, 1, 0], 1.15],
    ],
    crown: ['head', [0, 1, 0.1], 1.35],
    moves: ['splash', 'sweep', 'spout', 'splash'],
    fall: { turn: 2.6, h: 0.3, sink: 0.05 },
    gift: ['rillet', 6],
    perk: { carry: 0.3, chainTime: 0.5 },
    thanks: 'It taught your kinlings to carry like the tide: cocoons come home faster now.',
  },
  {
    id: 'swift',
    name: 'Swift',
    title: 'Swift, who outran the wind',
    gene: () => speciesGene('zephare'),
    zone: 'gale',
    at: [41, -45],
    tall: 7.4, // most of that is ears
    want: 34,
    base: 8,
    knotHp: 2500,
    crownHp: 10000,
    power: 2.3,
    haste: 1.3,
    speed: 4,
    knots: [
      ['hUL', [-1, 0.2, 0], 1.15],
      ['hUR', [1, 0.2, 0], 1.15],
      ['fUL', [-1, 0.3, 0.3], 1.05],
      ['fUR', [1, 0.3, 0.3], 1.05],
      ['hips', [0, 1, -0.6], 1.2],
    ],
    crown: ['head', [0, 0.5, 1], 1.3],
    moves: ['leap', 'gust', 'leap', 'sweep'],
    fall: { turn: 1.5, h: 0.45, sink: 0.12 },
    gift: ['zephare', 6],
    perk: { throwRate: 0.15, wits: 0.12 },
    thanks: 'You throw faster now, and your kinlings have learned to jump clear of trouble.',
  },
  {
    id: 'burl',
    name: 'Burl',
    title: 'Burl, the hill that moved',
    gene: () => speciesGene('cobblet'),
    zone: 'stone',
    at: [-41, -45],
    tall: 5.3,
    want: 38,
    base: 8,
    knotHp: 2900,
    crownHp: 13500,
    power: 2.5,
    haste: 1.1,
    speed: 2.2,
    knots: [
      ['fLL', [-1, 0.3, 0.3], 1.1],
      ['fLR', [1, 0.3, 0.3], 1.1],
      ['hLL', [-1, 0.3, -0.3], 1.1],
      ['hLR', [1, 0.3, -0.3], 1.1],
      ['neck', [0, 1, 0.2], 1.15],
      ['tail2', [0, 1, -0.4], 1.15],
    ],
    crown: ['chest', [0, -1, 0], 1.5],
    moves: ['boulders', 'stomp', 'slam', 'boulders'],
    fall: { turn: Math.PI, h: 0.44, sink: 0.1 },
    gift: ['cobblet', 6],
    perk: { kinHearts: 1 },
    thanks: 'Some of its stubbornness has rubbed off: every kinling can take one more blow.',
  },
];

/* the point of the skin that sticks out furthest from a bone, on the side you name */
function skinPoint(body, bone, dir) {
  const g = body.geometry,
    P = g.attributes.position.array,
    I = g.attributes.skinIndex.array,
    W = g.attributes.skinWeight.array,
    id = body.boneId[bone],
    [bx, by, bz] = body.bones[id].pos,
    l = Math.hypot(...dir),
    [nx, ny, nz] = dir.map(v => v / l);
  let best = -1e9,
    at = [0, 0, 0];
  for (let i = 0; i < P.length / 3; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (I[i * 4 + k] === id) w += W[i * 4 + k];
    if (w < 0.5) continue;
    const x = P[i * 3] - bx,
      y = P[i * 3 + 1] - by,
      z = P[i * 3 + 2] - bz,
      out = x * nx + y * ny + z * nz,
      off = Math.hypot(x - nx * out, y - ny * out, z - nz * out),
      score = out - off * 0.8;
    if (score > best) {
      best = score;
      at = [x, y, z];
    }
  }
  return at;
}

/* ============================== a knot ============================== */
/* The fight rules treat it like any other foe, so elements and reactions work on it too. */
export class Knot {
  constructor(giant, [bone, dir, size], hp, crown) {
    this.giant = giant;
    this.G = giant.G;
    this.isKnot = true;
    this.isBoss = true; // too big to freeze or root
    this.ghost = true; // you can walk under it
    this.crown = crown;
    this.team = 'wild';
    this.bone = giant.km.bone[bone];
    this.off = new THREE.Vector3(...skinPoint(giant.km.body, bone, dir));
    this.dir = new THREE.Vector3(...dir).normalize();
    this.out = new THREE.Vector3(0, 0, 1);
    this.pos = new THREE.Vector3();
    this.size = size * 0.62;
    this.radius = 0.6;
    this.height = 0.5;
    this.element = giant.element;
    this.kin = { level: '', gene: giant.kin.gene };
    this.maxHp = this.hp = this.full = hp;
    this.will = this.willMax = 1;
    this.steel = 1; // cannot be dazed
    this.guard = 6;
    this.dazed = 0;
    this.safe = 0;
    this.busy = 0;
    this.reactT = 0;
    this.st = { burn: 0, slow: 0, freeze: 0, root: 0, stun: 0, weaken: 0, guardDown: 0, shield: 0 };
    this.burnTick = 0;
    this.mark = null;
    this.angry = true;
    this.appear = 1;
    this.hands = new Set(); // kinlings hauling on it
    this.shut = !!crown;
    this.jolt = 0;
    this.spin = rand(0, 6);
    this.rig = { hit: () => (this.jolt = 1), pose: null };
    this.km = { u: { uFlash: { value: 0 }, uFlashCol: { value: { set() {} } } } };
  }
  get alive() {
    return this.hp > 0 && !this.shut && this.giant.awake;
  }
  get level() {
    return this.giant.level;
  }
  get room() {
    return (this.crown ? 26 : 13) - this.hands.size;
  }
  has() {
    return false;
  }
  push() {}
  center(o = new THREE.Vector3()) {
    return o.copy(this.pos);
  }
  head(o) {
    return this.center(o);
  }
  update(dt) {
    this.bone.updateWorldMatrix(true, false);
    this.pos.copy(this.off).applyMatrix4(this.bone.matrixWorld);
    this.out.copy(this.dir).transformDirection(this.bone.matrixWorld);
    this.pos.addScaledVector(this.out, 0.12);
    this.jolt = Math.max(0, this.jolt - dt * 5);
    this.spin += dt * (0.5 + this.hands.size * 0.12);
    this.reactT -= dt;
    for (const k in this.st) if (this.st[k] > 0) this.st[k] -= dt;
    if (this.mark && (this.mark.t -= dt) <= 0) this.mark = null;
    if (this.st.burn > 0 && this.alive && (this.burnTick -= dt) <= 0) {
      this.burnTick = 0.5;
      this.G.fight.chip(this, this.burnPow || 1, 'ember');
    }
  }
  draw(shapes) {
    if (this.hp <= 0) return;
    const k = this.hp / this.maxHp,
      closed = this.crown && this.shut, // it only opens when the giant is down
      s = this.size * (0.82 + 0.4 * k) * (1 + 0.16 * this.jolt) * (closed ? 0.72 : 1),
      pulse = !this.giant.awake || closed ? 0.42 : 0.9 + 0.22 * Math.sin(this.spin * 7);
    shapes.put(
      this.pos.x + this.jolt * rand(-0.05, 0.05),
      this.pos.y,
      this.pos.z,
      this.spin * 0.3,
      this.spin,
      0.4,
      s * 1.55,
      this.crown ? 0xffd27a : 0xf6ecff,
      pulse,
    );
    if (this.giant.awake && !closed && Math.random() < 0.3)
      this.G.fx.mote(this.pos, this.crown ? 0xffc65a : 0xd9c8ff, this.size * 3.1, 0.22);
  }
}

/* ============================== a giant ============================== */
export class Giant extends Actor {
  constructor(A, def, state) {
    const kin = makeKin(def.gene(), GROWTH.stageAt[2]);
    kin.name = def.name;
    kin.def = def;
    super(A.G, kin, 'wild', def.at[0], def.at[1]);
    this.A = A;
    this.def = def;
    this.isBoss = true;
    this.isGiant = true;
    this.ghost = true; // steps over trees and rocks
    this.level = GROWTH.stageAt[2];
    this.speed = def.speed;
    this.home = { x: def.at[0], z: def.at[1] };
    this.yaw = def.id === 'thrum' ? 0 : 0.35;
    this.awake = false;
    this.free = !!state?.free; // awake, and friends with everyone
    this.won = this.free; // stays true once you have freed it, even while it spars with you
    this.crown = new Knot(this, def.crown, def.crownHp, true);
    this.knots = def.knots.map(k => new Knot(this, k, def.knotHp, false));
    (state?.undone || []).forEach(i => (this.knots[i].hp = 0));
    if (state?.crown) this.crown.hp = Math.max(1, def.crownHp * state.crown);
    this.atkT = 2;
    this.shakeT = 4;
    this.roll = 0; // how far it has fallen over: 0 upright, 1 down
    this.rollV = 0;
    this.stepT = 0;
    this.warns = [];
    this.plan = null;
    this.mode = this.free ? 'free' : 'sleep';
    this.rig.pose = this.free ? null : 'rest';
    this.rig.stiff = 7; // big things move slowly
    this.rate = 0.8;
    this.paint();
    if (this.free) this.km.resetInk();
    else this.km.inkColor(0x4a4468, 1.5);
    this.rig.update(1);
  }
  /* a finely cut body, with a hinge under it so the whole giant can fall over */
  setBody() {
    const def = this.kin.def;
    this.km = new KinMesh(this.kin.gene, 3, { cell: 0.034 });
    this.rig = new Rig(this.km);
    this.G.scene.add(this.km.group);
    this.pos = this.km.group.position;
    this.scale = def.tall / this.km.meta.top;
    this.km.group.scale.setScalar(this.scale);
    this.radius = Math.max(1, this.km.meta.bodyR * this.scale * 1.05);
    this.height = def.tall;
    this.hinge = new THREE.Group();
    this.km.group.add(this.hinge);
    this.hinge.add(this.km.bone.root);
  }
  get left() {
    return this.knots.filter(k => k.hp > 0).length;
  }
  get hanging() {
    let n = this.crown.hands.size;
    for (const k of this.knots) n += k.hands.size;
    return n;
  }
  /* the Hush lets go of it a little with every knot */
  paint() {
    this.km.hush = this.won ? 0 : 0.28 + 0.6 * (this.left / this.knots.length);
    this.km.u.uMood.value = this.free ? -0.7 : this.won ? -0.2 : 0.35;
  }
  state() {
    return {
      free: this.won,
      undone: this.knots.map((k, i) => (k.hp <= 0 ? i : -1)).filter(i => i >= 0),
      crown: this.crown.hp / this.crown.maxHp,
    };
  }

  /* ---------- waking and settling ---------- */
  wake() {
    if (this.awake || this.free) return;
    this.awake = true;
    // an army that has outgrown it gets a tougher fight out of it
    const more =
      (1 + Math.max(0, this.A.averageLevel - (this.def.base ?? 99)) * TUNE.perLevel) *
      this.G.perks.ease.hp;
    for (const k of [...this.knots, this.crown]) {
      const share = k.hp / k.maxHp;
      k.maxHp = Math.round(k.full * more);
      k.hp = share * k.maxHp;
    }
    this.mode = 'hunt';
    this.rig.pose = null;
    this.busy = 2.2;
    this.atkT = 0.8;
    this.shakeT = 5;
    this.G.audio.play('rumble', { at: this.pos });
    this.G.fight.later(0.8, () => this.awake && this.roar());
    this.A.onWake(this);
  }
  roar(d = 1.6) {
    const G = this.G;
    this.rig.play('roar', d);
    G.audio.play('roar', { at: this.pos });
    G.audio.cry(this, 1.2);
    G.shake(0.5, this.pos);
    G.haptic([40, 60, 80]);
    G.fx.marks.add(MARK.wave, this.pos.x, this.pos.z, 11, 0xe8e4ff, 0.9);
  }
  /* a freed giant is always up for another round: tougher, just for fun */
  spar() {
    this.free = false;
    for (const k of [...this.knots, this.crown]) k.hp = k.maxHp = k.full;
    this.crown.shut = true;
    this.wake();
    for (const k of [...this.knots, this.crown]) k.hp = k.maxHp *= TUNE.sparHp;
    this.paint();
  }
  settle() {
    this.unwarn();
    this.awake = false;
    this.crown.shut = true;
    if (this.won) {
      this.free = true;
      this.mode = 'free';
      this.rig.pose = null;
      for (const k of this.knots) k.hp = 0;
      this.paint();
      return this.A.onSettle(this);
    }
    this.mode = 'sleep';
    this.rig.pose = 'rest';
    for (const k of this.knots)
      if (k.hp > 0) k.hp = Math.min(k.maxHp, k.hp + k.maxHp * TUNE.regrow);
    this.A.onSettle(this);
  }
  /* someone landed on it */
  touched() {
    if (this.hanging <= TUNE.shakeAt) this.shakeT = Math.max(this.shakeT, TUNE.shakeAfter);
  }

  /* ---------- knots coming undone ---------- */
  undone(k) {
    const G = this.G;
    k.hp = 0;
    G.fx.silk(k.pos, 46, 6, 0);
    G.fx.spark(k.pos, 0xfff0c4, 20, 6);
    G.audio.play('knot', { at: k.pos });
    G.hitStop(0.1, 0.4);
    G.haptic([15, 30, 30]);
    if (k.crown) return this.freed();
    this.paint();
    const left = this.left;
    G.hud.shout(left ? 'Knot undone' : 'The last knot!', k.pos.clone(), '#FFE9A8', true);
    this.unwarn();
    this.rig.hit(1);
    this.busy = 1.5;
    this.rig.pose = 'dazed';
    G.fight.later(1.4, () => {
      if (this.mode === 'hunt' && this.rig.pose === 'dazed') this.rig.pose = null;
    });
    G.audio.cry(this, 1.1);
    // a little healing, and more of it when you are in trouble
    const health = G.player.hp / G.player.maxHp;
    for (let i = health < 0.4 ? 3 : 1; i > 0 && health < 1; i--) G.dropMote('heal', k.pos);
    if (!left) this.topple();
  }
  topple() {
    const G = this.G;
    this.unwarn();
    this.mode = 'falling';
    this.busy = 99;
    this.rig.pose = 'dazed';
    this.t = 0;
    this.rollV = 0.15;
    this.side = this.side || (Math.random() < 0.5 ? 1 : -1);
    G.audio.play('daze', { at: this.pos });
    G.audio.play('timber', { at: this.pos });
  }
  thud() {
    const G = this.G;
    this.mode = 'down';
    this.downT = TUNE.down;
    this.rig.pose = 'rest';
    this.crown.shut = false;
    G.shake(0.7, this.pos);
    G.audio.play('boom', { at: this.pos });
    G.audio.play('rumble', { at: this.pos });
    G.haptic([60, 40, 30]);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU,
        r = this.radius + 1.2;
      G.fx.dust(
        { x: this.pos.x + Math.sin(a) * r, y: this.pos.y, z: this.pos.z + Math.cos(a) * r },
        2,
        4.5,
      );
    }
    G.fx.marks.add(MARK.wave, this.pos.x, this.pos.z, 8, 0xffe0a0, 0.6);
    G.hud.shout('Everyone on the crown!', this.crown.pos.clone(), '#FFE9A8', true);
    this.A.onTopple(this);
  }
  rise() {
    const G = this.G;
    this.mode = 'rising';
    this.t = 0;
    this.crown.shut = true;
    this.rig.pose = null;
    // half of its knots tie themselves up again
    const again = this.knots
      .map((k, i) => [Math.random(), i])
      .sort((a, b) => a[0] - b[0])
      .slice(0, Math.ceil(this.knots.length / 2));
    for (const [, i] of again) this.knots[i].hp = this.knots[i].maxHp * TUNE.retie;
    this.paint();
    G.hud.toast(`${this.def.name} gets up, and some of its knots tie themselves again`);
    G.audio.play('rumble', { at: this.pos });
  }
  freed() {
    const G = this.G,
      again = this.won;
    this.free = this.won = true;
    this.awake = false;
    this.mode = 'freed';
    this.t = 0;
    this.crown.shut = true;
    this.unwarn();
    this.km.resetInk();
    this.km.u.uMood.value = -0.8;
    for (const k of this.knots) k.hp = 0;
    G.slowMo(0.35, 1.1);
    G.fx.silk(this.pos, 80, 9, 2);
    G.fx.marks.add(MARK.wave, this.pos.x, this.pos.z, 15, 0xffe0a0, 1.2);
    G.audio.play('freed', { at: this.pos });
    G.haptic([20, 40, 20, 40, 60]);
    G.shake(0.3, this.pos);
    if (again) this.A.onSparred(this);
    else this.A.onFreed(this);
  }

  /* ---------- telling you what is coming ---------- */
  unwarn() {
    for (const w of this.warns) this.G.fx.marks.end(w);
    this.warns = [];
    this.plan = null;
    this.km?.u.uFlashCol.value.set(0xffffff);
  }
  warn(shape, x, z, r, time, yaw) {
    this.warns.push(this.G.fx.marks.add(MARK.warn, x, z, r, 0xff6a4a, time + 0.05, { shape, yaw }));
  }
  wind(time, act, then, sound = 'charge') {
    this.rig.play(act, time * 1.9);
    this.G.audio.play(sound, { at: this.pos });
    this.km.u.uFlashCol.value.set(0xffb08a);
    this.km.u.uFlash.value = 0.55;
    let t = 0;
    this.plan = dt => {
      t += dt;
      if (t < time) return;
      this.plan = null;
      this.warns = [];
      this.km.u.uFlashCol.value.set(0xffffff);
      then();
    };
  }
  hitAll(test, dmg, o = {}) {
    for (const f of [...this.G.foesOf('wild')])
      if (f.alive && test(f))
        this.G.fight.strike(this, f, {
          power: dmg * this.def.power,
          push: 8,
          heavy: true,
          el: null,
          ...o,
        });
  }

  /* a blow on the ground: worst in the middle, and a kinling at the edge only gets knocked over */
  hitRing(x, z, r, dmg, push) {
    const off = f => Math.hypot(f.pos.x - x, f.pos.z - z);
    this.hitAll(f => off(f) < r * 0.6, dmg, { push });
    this.hitAll(f => off(f) >= r * 0.6 && off(f) < r + f.radius * 0.5, dmg, { push, heavy: false });
  }

  /* ---------- its moves ---------- */
  /* where the most of you stand, near enough to reach */
  crowdSpot(reach) {
    const L = this.G.foesOf('wild').filter(
      f => f.alive && f.state !== 'cling' && f.state !== 'fly',
    );
    let best = this.G.player,
      top = -1;
    for (let i = 0; i < 9 && L.length; i++) {
      const c = i ? pick(L) : this.G.player;
      if (dist2(c.pos, this.pos) > reach) continue;
      let n = c.isPlayer ? 2.5 : 0;
      for (const f of L) if (dist2(f.pos, c.pos) < 3) n++;
      if (n > top) {
        top = n;
        best = c;
      }
    }
    return best.pos;
  }
  stomp() {
    const M = TUNE.stomp,
      G = this.G,
      at = this.crowdSpot(M.reach),
      x = at.x,
      z = at.z,
      far = Math.hypot(x - this.pos.x, z - this.pos.z),
      yaw = Math.atan2(x - this.pos.x, z - this.pos.z);
    this.warn(['circle'], x, z, M.radius, M.warn);
    this.wind(M.warn, 'slam', () => {
      this.busy = 0.7;
      // it leans its whole weight over there
      if (far > this.radius + 1)
        this.push(
          Math.sin(yaw) * (far - this.radius) * 60,
          Math.cos(yaw) * (far - this.radius) * 60,
        );
      G.shake(0.5, { x, z });
      G.audio.play('boom', { at: { x, z } });
      G.haptic(30);
      G.fx.dust({ x, y: groundHeight(x, z), z }, 22, 6);
      G.fx.marks.add(MARK.wave, x, z, M.radius * 1.4, 0xff9a7a, 0.4);
      this.hitRing(x, z, M.radius, M.dmg, 8);
    });
    this.faceTo = yaw;
  }
  sweep() {
    const M = TUNE.sweep,
      G = this.G,
      at = this.crowdSpot(M.radius + 2),
      yaw = angleTo(this.pos, at);
    this.faceTo = yaw;
    this.warn(['cone', M.half], this.pos.x, this.pos.z, M.radius, M.warn, yaw);
    this.wind(M.warn, 'sweep', () => {
      this.busy = 0.6;
      G.audio.play('swingBig', { at: this.pos });
      G.shake(0.25, this.pos);
      for (let i = 0; i < 30; i++) {
        const a = yaw + rand(-M.half, M.half),
          r = rand(2, M.radius);
        G.fx.add.add(
          this.pos.x + Math.sin(a) * r,
          this.pos.y + rand(0.3, 1.8),
          this.pos.z + Math.cos(a) * r,
          Math.cos(a) * 7,
          0,
          -Math.sin(a) * 7,
          0.35,
          0.9,
          0xfff0d8,
          { shape: 6, rot: a, spin: 2 },
        );
      }
      this.hitAll(
        f =>
          dist2(this.pos, f.pos) < M.radius + f.radius &&
          Math.abs(wrap(angleTo(this.pos, f.pos) - yaw)) < M.half + 0.06,
        M.dmg,
        { push: 10, heavy: false },
      );
    });
  }
  slam() {
    const M = TUNE.slam,
      G = this.G,
      r = M.radius;
    this.warn(['circle'], this.pos.x, this.pos.z, r, M.warn);
    this.wind(
      M.warn,
      'slam',
      () => {
        this.busy = 1;
        G.shake(0.7, this.pos);
        G.audio.play('boom', { at: this.pos });
        G.haptic([40, 30, 20]);
        G.fx.marks.add(MARK.wave, this.pos.x, this.pos.z, r * 1.5, 0xff9a7a, 0.5);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * TAU;
          G.fx.dust(
            {
              x: this.pos.x + Math.sin(a) * r * 0.7,
              y: this.pos.y,
              z: this.pos.z + Math.cos(a) * r * 0.7,
            },
            2,
            5,
          );
        }
        this.hitRing(this.pos.x, this.pos.z, r, M.dmg, 11);
      },
      'rumble',
    );
  }
  charge() {
    const M = TUNE.charge,
      G = this.G,
      at = this.crowdSpot(30),
      yaw = angleTo(this.pos, at);
    this.faceTo = yaw;
    this.warn(['line', M.wide], this.pos.x, this.pos.z, M.len, M.warn, yaw);
    this.wind(M.warn, 'dash', () => {
      const x0 = this.pos.x,
        z0 = this.pos.z,
        T = 0.95,
        hit = new Set();
      // it stops at the edge of its glade
      const len = this.roomAhead(yaw, M.len);
      this.busy = T + 0.7;
      this.rig.play('dash', T);
      this.charging = T;
      G.audio.play('swingBig', { at: this.pos });
      G.audio.play('rumble', { at: this.pos });
      G.fight.add((dt, t) => {
        if (this.gone || this.mode !== 'hunt') return false;
        const q = clamp(t / T),
          e = q * q * (3 - 2 * q);
        this.pos.x = x0 + Math.sin(yaw) * len * e;
        this.pos.z = z0 + Math.cos(yaw) * len * e;
        G.fx.dust(this.pos, 3, 3.4);
        G.cam.kick(0.03);
        for (const f of [...G.foesOf('wild')])
          if (f.alive && !hit.has(f) && dist2(this.pos, f.pos) < M.wide + f.radius) {
            hit.add(f);
            G.fight.strike(this, f, { power: M.dmg * this.def.power, push: 11, heavy: true });
          }
        return q < 1;
      });
    });
  }
  roomAhead(yaw, len) {
    const q = ZONES[this.def.zone];
    let r = len;
    while (
      r > 2 &&
      Math.hypot(this.pos.x + Math.sin(yaw) * r - q.x, this.pos.z + Math.cos(yaw) * r - q.z) >
        q.r - 3
    )
      r -= 0.5;
    return r;
  }
  /* things that fall from above on many places at once */
  rain(M, el, sound, burst) {
    const G = this.G,
      spots = [];
    for (let i = 0; i < M.count + (this.knots.length - this.left); i++) {
      const c = i % 3 ? this.crowdSpot(16) : G.player.pos,
        a = rand(0, TAU),
        r = i ? rand(1.5, 6) : 0;
      spots.push([c.x + Math.sin(a) * r, c.z + Math.cos(a) * r]);
    }
    this.rig.play('roar', 1.2);
    this.busy = 1.3;
    G.audio.play('charge', { at: this.pos });
    spots.forEach(([x, z], i) =>
      G.fight.later(0.25 + i * 0.13, () => {
        if (this.mode !== 'hunt') return;
        G.fx.marks.add(MARK.warn, x, z, M.radius, 0xff6a4a, M.warn);
        G.fight.later(M.warn, () => {
          if (this.free) return;
          const p = { x, y: groundHeight(x, z), z };
          burst(p);
          G.audio.play(sound, { at: p });
          this.hitAll(
            f => Math.hypot(f.pos.x - x, f.pos.z - z) < M.radius + f.radius * 0.4,
            M.dmg,
            { push: 5, heavy: false, el, mark: false },
          );
        });
      }),
    );
  }
  vents() {
    const G = this.G,
      E = ELEMENTS.ember;
    this.rain(TUNE.vents, 'ember', 'boom', p => {
      G.fx.burst(p, 'ember', 22, 1.5, 0.2);
      G.fx.marks.add(MARK.wave, p.x, p.z, TUNE.vents.radius * 1.2, E.color, 0.35);
      G.fx.beam(new THREE.Vector3(p.x, p.y, p.z), 0, -Math.PI / 2, 5, 0.55, E.glow, 0.35);
    });
  }
  hail() {
    const G = this.G,
      E = ELEMENTS.frost;
    this.rain(TUNE.hail, 'tide', 'freeze', p => {
      G.fx.burst(p, 'frost', 16, 1.3, 0.2);
      G.fx.marks.add(MARK.ice, p.x, p.z, TUNE.hail.radius, E.color, 1.6);
      for (let i = 0; i < 4; i++)
        G.fx.spikes.add(
          p.x + rand(-0.9, 0.9),
          p.z + rand(-0.9, 0.9),
          rand(0.7, 1.3),
          E.color,
          i * 0.02,
        );
    });
  }
  /* water that comes up out of the ground */
  spout() {
    const G = this.G,
      E = ELEMENTS.tide;
    this.rain(TUNE.spout, 'tide', 'boom', p => {
      G.fx.burst(p, 'tide', 24, 1.6, 0.2);
      G.fx.marks.add(MARK.wave, p.x, p.z, TUNE.spout.radius * 1.25, E.color, 0.4);
      G.fx.beam(new THREE.Vector3(p.x, p.y, p.z), 0, -Math.PI / 2, 4.5, 0.7, E.glow, 0.4);
    });
  }
  /* pieces of the hill */
  boulders() {
    const G = this.G,
      E = ELEMENTS.stone;
    this.rain(TUNE.boulders, 'stone', 'boom', p => {
      G.fx.burst(p, 'stone', 18, 1.5, 0.2);
      G.fx.dust(p, 6, 3.4, 0xc8b48a);
      G.shake(0.12, p);
      G.fx.marks.add(MARK.wave, p.x, p.z, TUNE.boulders.radius * 1.2, E.color, 0.35);
    });
  }
  /* rings of water that run outwards. Roll as one arrives, and everyone jumps it with you */
  splash() {
    const M = TUNE.splash,
      G = this.G,
      near = this.radius + 1.8;
    this.warn(['circle'], this.pos.x, this.pos.z, near, M.warn);
    this.wind(
      M.warn,
      'slam',
      () => {
        const rings = this.left < 3 ? 2 : 1,
          x = this.pos.x,
          z = this.pos.z;
        this.busy = 0.9 + rings * 0.5;
        G.shake(0.5, this.pos);
        G.audio.play('boom', { at: this.pos, el: 'tide' });
        G.haptic(30);
        this.hitRing(x, z, near, M.dmg * 1.2, 10);
        for (let i = 0; i < rings; i++) G.fight.later(i * 0.85, () => this.ring(x, z, near, M));
      },
      'rumble',
    );
  }
  ring(x, z, from, M) {
    if (this.free) return;
    const G = this.G,
      T = (M.radius - from) / M.speed,
      hit = new Set();
    G.fx.marks.add(MARK.wave, x, z, M.radius, 0x8ff2ea, T, { prog: null });
    G.fight.add((dt, t) => {
      const q = 1 - (1 - clamp(t / T)) ** 1.6,
        r = q * M.radius;
      for (let i = 0; i < 5; i++) {
        const a = rand(0, TAU);
        G.fx.burst(
          {
            x: x + Math.sin(a) * r,
            y: groundHeight(x + Math.sin(a) * r, z + Math.cos(a) * r) + 0.2,
            z: z + Math.cos(a) * r,
          },
          'tide',
          1,
          0.6,
        );
      }
      if (r > from)
        for (const f of [...G.foesOf('wild')]) {
          if (!f.alive || hit.has(f) || Math.abs(Math.hypot(f.pos.x - x, f.pos.z - z) - r) > 0.55)
            continue;
          hit.add(f);
          if (f.isPlayer && f.dodgeSafe > 0) G.perfectDodge(this);
          else
            G.fight.strike(this, f, {
              power: M.dmg * this.def.power,
              push: 6,
              heavy: false,
              el: 'tide',
              mark: false,
            });
        }
      return t < T;
    });
  }
  /* up, and down again right where most of you are standing */
  leap() {
    const M = TUNE.leap,
      G = this.G,
      at = { ...this.inGlade(this.crowdSpot(24)) },
      yaw = angleTo(this.pos, at);
    this.faceTo = yaw;
    this.warn(['circle'], at.x, at.z, M.radius, M.warn + M.air);
    const marks = [...this.warns];
    this.wind(
      M.warn,
      'cast',
      () => {
        const x0 = this.pos.x,
          z0 = this.pos.z;
        this.warns = marks;
        this.busy = M.air + 0.9;
        this.rig.play('dash', M.air);
        G.audio.play('swingBig', { at: this.pos });
        G.fx.dust(this.pos, 16, 5);
        G.fight.add((dt, t) => {
          if (this.gone || this.mode !== 'hunt') {
            this.hop = 0;
            return false;
          }
          const q = clamp(t / M.air);
          this.pos.x = x0 + (at.x - x0) * q;
          this.pos.z = z0 + (at.z - z0) * q;
          this.hop = Math.sin(q * Math.PI) * M.high;
          if (q < 1) return true;
          this.hop = 0;
          this.warns = [];
          this.rig.play('slam', 0.8);
          G.shake(0.7, this.pos);
          G.audio.play('boom', { at: this.pos });
          G.haptic([40, 30, 20]);
          G.fx.dust(this.pos, 26, 6);
          G.fx.marks.add(MARK.wave, this.pos.x, this.pos.z, M.radius * 1.4, 0xb8ffd8, 0.45);
          this.hitRing(this.pos.x, this.pos.z, M.radius, M.dmg, 11);
          return false;
        });
      },
      'wind',
    );
  }
  /* the nearest place to p that is still inside its glade */
  inGlade(p) {
    const q = ZONES[this.def.zone],
      x = p.x - q.x,
      z = p.z - q.z,
      d = Math.hypot(x, z),
      m = q.r - 4.5;
    return d > m ? { x: q.x + (x / d) * m, z: q.z + (z / d) * m } : { x: p.x, z: p.z };
  }

  /* ---------- a free giant answers your call ---------- */
  /* It steps out of the haze where you need it, brings its weight down a few times, and is gone
     again. foe = a giant that is awake: it gets held, so that everyone can haul in peace */
  help(x, z, foe) {
    const G = this.G;
    this.mode = 'help';
    this.t = 0;
    this.blows = 0;
    this.foe = foe;
    this.wasAt = [this.pos.x, this.pos.z, this.yaw];
    this.pos.set(x, groundHeight(x, z), z);
    this.yaw = foe ? angleTo(this.pos, foe.pos) : G.player.yaw;
    this.km.u.uGone.value = 1;
    G.fx.silk(this.pos, 70, 8, 2);
    G.fx.marks.add(MARK.wave, x, z, 9, 0xffe0a0, 0.9);
  }
  helping(dt) {
    const G = this.G,
      T = TUNE.help,
      u = this.km.u.uGone;
    if (this.t < T.at[0]) u.value = clamp(1 - this.t / 0.7);
    if (this.foe) this.face(angleTo(this.pos, this.foe.pos), dt, 3);
    if (this.blows < T.at.length && this.t > T.at[this.blows]) {
      const i = this.blows++;
      this.rig.play('slam', 1);
      G.audio.play('charge', { at: this.pos });
      G.fight.later(0.45, () => this.mode === 'help' && this.helpBlow(i));
    }
    if (this.t > T.stay) u.value = clamp((this.t - T.stay) / 0.8);
    if (this.t < T.stay + 0.85) return;
    const [x, z, yaw] = this.wasAt;
    this.pos.set(x, groundHeight(x, z), z);
    this.yaw = yaw;
    u.value = 0;
    this.mode = 'free';
    this.rig.pose = null;
  }
  helpBlow(i) {
    const G = this.G,
      T = TUNE.help,
      E = ELEMENTS[this.element];
    G.shake(0.6, this.pos);
    G.audio.play('boom', { at: this.pos });
    G.haptic([40, 30, 30]);
    G.fx.dust(this.pos, 24, 6);
    G.fx.burst(
      this.center()
        .clone()
        .setY(this.pos.y + 0.6),
      this.element,
      40,
      2.4,
      0.2,
    );
    G.fx.marks.add(MARK.wave, this.pos.x, this.pos.z, T.radius, E.color, 0.5);
    for (const f of [...G.foesOf('ally')]) {
      if (!f.alive || dist2(f.pos, this.pos) > T.radius + 4 * (f.isKnot ? 1 : 0)) continue;
      G.fight.strike(G.player, f, {
        power: f.maxHp * (f.isKnot ? T.knot : T.wild),
        el: this.element,
        will: 40,
        push: 7,
        quiet: true,
        echo: true,
      });
    }
    if (this.foe?.mode === 'hunt') this.foe.held(T.hold);
    G.chain.add(3, 'giant' + i);
    G.audio.cry(this, 1.1);
  }
  /* a friend of yours has got hold of it: no attacks, no shaking anyone off */
  held(time) {
    this.unwarn();
    this.busy = Math.max(this.busy, time);
    this.shakeT = Math.max(this.shakeT, time + 2);
    this.rig.pose = 'dazed';
    this.G.fight.later(time * 0.9, () => {
      if (this.mode === 'hunt' && this.rig.pose === 'dazed') this.rig.pose = null;
    });
  }
  /* a blast of wind: it hardly hurts, but it scatters everyone in front */
  gust() {
    const M = TUNE.gust,
      G = this.G,
      at = this.crowdSpot(M.radius + 2),
      yaw = angleTo(this.pos, at);
    this.faceTo = yaw;
    this.warn(['cone', M.half], this.pos.x, this.pos.z, M.radius, M.warn, yaw);
    this.wind(
      M.warn,
      'roar',
      () => {
        this.busy = 0.9;
        G.audio.play('wind', { at: this.pos });
        for (let i = 0; i < 46; i++) {
          const a = yaw + rand(-M.half, M.half),
            r = rand(1, 5);
          G.fx.add.add(
            this.pos.x + Math.sin(a) * r,
            this.pos.y + rand(0.3, 2.2),
            this.pos.z + Math.cos(a) * r,
            Math.sin(a) * 15,
            rand(-0.5, 1),
            Math.cos(a) * 15,
            rand(0.4, 0.8),
            rand(0.6, 1.3),
            i % 2 ? 0xe8fbff : 0xa8d8ff,
            { shape: 6, rot: a, drag: 1.2 },
          );
        }
        this.hitAll(
          f =>
            dist2(this.pos, f.pos) < M.radius + f.radius &&
            Math.abs(wrap(angleTo(this.pos, f.pos) - yaw)) < M.half + 0.05,
          M.dmg,
          { push: M.push, heavy: false, el: 'gale', mark: false },
        );
      },
      'wind',
    );
  }
  /* everyone hanging on gets thrown off, unless you call them back first */
  shake() {
    const G = this.G;
    this.shakeT = TUNE.shakeEvery;
    this.warnShake = TUNE.shakeWarn;
    G.hud.shout('It is going to shake!', this.head().clone(), '#FF9A7A', true);
    G.audio.play('warn', { at: this.pos });
    G.tell('shake');
    this.A.onShakeWarning(this);
    this.wind(
      TUNE.shakeWarn,
      'cast',
      () => {
        this.warnShake = 0;
        this.busy = 1.1;
        this.rig.pose = 'bound';
        this.rig.thrash = 1;
        this.rig.stiff = 16;
        G.audio.play('swingBig', { at: this.pos });
        G.audio.cry(this, 1.2);
        G.shake(0.35, this.pos);
        const L = [...this.knots, this.crown].flatMap(k => [...k.hands]);
        for (const c of L)
          if (c.state === 'cling') c.struck(this, { shake: true, push: rand(7, 11) });
        G.fight.later(0.95, () => {
          this.rig.stiff = 7;
          this.rig.thrash = 0;
          if (this.rig.pose === 'bound') this.rig.pose = null;
        });
      },
      'rumble',
    );
  }
  choose() {
    const near = this.G.foesOf('wild').filter(f => f.alive && dist2(f.pos, this.pos) < 5.4).length,
      d = dist2(this.G.player.pos, this.pos);
    let L = this.def.moves.filter(
      m =>
        (m !== 'slam' || near > 3) &&
        (m !== 'sweep' || d < TUNE.sweep.radius + 3 || near > 1) &&
        (m !== 'charge' || d > 4.5),
    );
    if (L.length > 1) L = L.filter(m => m !== this.last);
    const m = pick(L) || this.def.moves[0];
    this.last = m;
    this.atkT =
      (TUNE.gap[Math.min(TUNE.gap.length - 1, this.knots.length - this.left)] * rand(0.85, 1.2)) /
      this.def.haste;
    this[m]();
  }

  /* ============================== each step ============================== */
  update(dt) {
    const G = this.G,
      P = G.player,
      far = dist2(this.pos, P.pos);
    this.t = (this.t || 0) + dt;
    this.lookAt =
      this.mode === 'sleep' || this.mode === 'down' || far > 26
        ? null
        : { x: P.pos.x, y: P.pos.y, z: P.pos.z, h: 1 };
    if (this.mode === 'hunt') this.hunt(dt, far);
    if (this.mode === 'help') this.helping(dt);
    this.lean3(dt);
    if (this.free && this.mode === 'free' && far < 14) this.face(angleTo(this.pos, P.pos), dt, 0.6);
    if (far < 85) this.tick(dt);
    if (this.hop > 0) this.pos.y = groundHeight(this.pos.x, this.pos.z) + this.hop;
    this.km.u.uBlink.value = this.mode === 'sleep' ? 1 : this.km.u.uBlink.value;
    this.hinges();
    if (far < 60) {
      this.km.group.updateMatrixWorld(true);
      for (const k of this.knots) k.update(dt);
      this.crown.update(dt);
    }
    // nobody stands inside it
    if (this.roll < 0.3) {
      this.shove(P.pos, 0.35);
      for (const c of this.A.list) if (c.loose) this.shove(c.pos, 0.2);
    }
    // see-through when the camera gets caught up in it
    const c = G.camera.position,
      gap = Math.hypot(c.x - this.pos.x, c.y - this.pos.y - this.height * 0.4, c.z - this.pos.z);
    this.km.u.uFade.value = damp(
      this.km.u.uFade.value,
      G.cam.shot ? 0 : clamp((this.height * 0.75 + 1.6 - gap) / 2) * 0.72,
      6,
      dt,
    );
  }
  shove(p, r) {
    const dx = p.x - this.pos.x,
      dz = p.z - this.pos.z,
      d = Math.hypot(dx, dz),
      m = this.radius + r;
    if (d < m && d > 1e-3) {
      p.x = this.pos.x + (dx / d) * m;
      p.z = this.pos.z + (dz / d) * m;
    }
  }
  hunt(dt, far) {
    const G = this.G,
      P = G.player,
      q = ZONES[this.def.zone];
    this.shakeT -= dt;
    if (P.down || Math.hypot(P.pos.x - q.x, P.pos.z - q.z) > q.r + TUNE.leaveAt)
      return this.settle();
    if (this.plan) {
      if (this.faceTo != null) this.face(this.faceTo, dt, 3);
      return this.plan(dt);
    }
    this.faceTo = null;
    if (this.busy > 0) return;
    const to = far > 24 ? this.home : P.pos,
      yaw = angleTo(this.pos, to);
    this.atkT -= dt;
    if (far > this.radius + 3.4) {
      this.go(yaw, 1, dt, 1.6);
      this.stepT -= dt * this.speed;
      if (this.stepT < 0 && !(this.km.meta.hover > 0.1)) {
        this.stepT = 2.1;
        G.audio.play('thud', { at: this.pos, v: 1.3 });
        G.shake(0.13, this.pos);
        G.fx.dust(this.pos, 5, 2.6);
      }
    } else this.face(yaw, dt, 1.3);
    // stay in its own glade
    const hx = this.pos.x - q.x,
      hz = this.pos.z - q.z,
      h = Math.hypot(hx, hz),
      lim = q.r - 4.5;
    if (h > lim) {
      this.pos.x = q.x + (hx / h) * lim;
      this.pos.z = q.z + (hz / h) * lim;
    }
    if (this.shakeT <= 0 && this.hanging >= TUNE.shakeAt) this.shake();
    else if (this.atkT <= 0) this.choose();
  }
  /* falling over, lying there, getting up */
  lean3(dt) {
    const m = this.mode;
    if (m === 'falling') {
      this.rollV += dt * (1.2 + this.roll * 5.5);
      this.roll += this.rollV * dt;
      if (this.roll >= 1) {
        this.roll = 1;
        this.thud();
      }
    } else if (m === 'down') {
      this.busy = 1;
      this.downT -= dt;
      this.roll = 1 + Math.sin(this.t * 7) * 0.018 + this.crown.jolt * 0.02;
      if (this.downT <= 0) this.rise();
    } else if (m === 'rising' || m === 'freed') {
      this.busy = 1;
      const wait = m === 'freed' ? 1.4 : 0.2;
      if (this.t > wait) this.roll = damp(this.roll, 0, 2.6, dt);
      if (m === 'freed') this.km.hush = damp(this.km.hush, 0, 1.6, dt);
      if (this.t > wait + 1.7) {
        this.roll = 0;
        this.busy = 0;
        if (m === 'freed') {
          this.mode = 'free';
          this.rig.pose = null;
          this.rig.play('cheer', 2);
          this.G.audio.cry(this, 1.3);
        } else {
          this.mode = 'hunt';
          this.atkT = 0.6;
          this.shakeT = 6;
          this.roar(1.2);
          this.busy = 1.2;
        }
      }
    }
  }
  /* turn around the middle of the body instead of around its feet */
  hinges() {
    const f = this.def.fall,
      a = f.turn * this.roll * (this.side || 1),
      h = this.hinge;
    h.rotation.z = a;
    h.position.set(f.h * Math.sin(a), f.h * (1 - Math.cos(a)) - f.sink * Math.min(1, this.roll), 0);
  }
  draw(shapes) {
    if (this.free || !this.km.group.visible) return;
    for (const k of this.knots) k.draw(shapes);
    this.crown.draw(shapes);
  }
  onUndazed() {}
  dispose() {
    this.unwarn();
    super.dispose();
  }
}
