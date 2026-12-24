// NIGHT — the Long Night. Room after room in the dark, a gift after every one, and it is different
// each time you go. One Night object is one run. G.night is empty when no run is on.
//
// A room goes: enter -> waves (or something quieter) -> choose a boon -> choose a door -> enter.
// After every choice the run is saved, so closing the game costs you one room at most.
import * as THREE from '../three.js';
import { NIGHT } from '../config.js';
import { ZONES } from '../world/layout.js';
import { groundHeight } from '../world/ground.js';
import { env, NOISE2 } from '../world/envlook.js';
import { BOONS, RARE, boonById } from './boons.js';
import { CHARMS } from './charms.js';
import { crown, tricks } from './champions.js';
import { Warden } from './minds.js';
import { MARK } from './fx.js';
import { SPECIES } from '../kin/species.js';
import { speciesGene, mergeGenes, makeKin, stageOf, scaleOf } from '../kin/genome.js';
import { rng } from '../kin/body.js';
import { clamp, dist2, rand, TAU } from '../core/util.js';

export const ROOMS = {
  fight: { name: 'Wild kin', icon: 'staff', text: 'Calm them all. Then choose a boon.' },
  elite: { name: 'A champion', icon: 'crown', text: 'Harder. The boon is a fine one, or better.' },
  hoard: {
    name: 'Gourd cellar',
    icon: 'tuft',
    text: 'Break all you can before the light goes out.',
  },
  rest: { name: 'Quiet lantern', icon: 'rest', text: 'Catch your breath.' },
  shop: { name: 'Night peddler', icon: 'shop', text: 'Boons and charms, for tufts.' },
  mystery: { name: 'Who knows?', icon: 'help', text: 'Something is moving in there.' },
  king: {
    name: 'A king of the night',
    icon: 'giant',
    text: 'The biggest one yet. It leaves moonthread.',
  },
  shadow: { name: 'The Warden\u2019s shadow', icon: 'moon', text: 'The last thing before dawn.' },
};
/* where a room can be: the clearings of the forest, seen in a dream. r = how far the fence reaches */
const PLACES = { first: 12, ember: 13, tide: 13, gale: 12.5, stone: 12.5, hem: 15 };

const hash = s => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
};
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};
/* the three kin that tonight's pattern lends you: the same for everyone, new every day */
export function lentTonight(level) {
  const R = rng(hash('kin' + today())),
    ids = Object.keys(SPECIES),
    any = () => ids[Math.floor(R() * ids.length)];
  return [0, 1, 2].map(i => {
    const a = any();
    let b = any();
    while (b === a) b = any();
    const kin = makeKin(
      mergeGenes(speciesGene(a), speciesGene(b), 1 + Math.floor(R() * 999)),
      level,
    );
    kin.id = `lent${today()}${i}`;
    kin.lent = true;
    return kin;
  });
}

/* ---------- the fence of thread around a room ---------- */
export class Fence {
  constructor(scene) {
    const n = (this.n = 72),
      g = new THREE.BufferGeometry(),
      uv = [],
      idx = [];
    for (let i = 0; i <= n; i++) uv.push(i / n, 0, i / n, 1);
    for (let i = 0; i < n; i++) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uNoise: env.uNoise, uTime: env.uTime, uOn: { value: 0 } },
      vertexShader:
        'varying vec2 vU; varying float vZ; void main(){ vU=uv; vec4 p=modelViewMatrix*vec4(position,1.); vZ=-p.z; gl_Position=projectionMatrix*p; }',
      fragmentShader: `varying vec2 vU; varying float vZ; uniform float uTime,uOn; ${NOISE2}
void main(){ float y=vU.y; float w=vU.x*220.; float th=0.;
 for(int i=0;i<3;i++){ float f=float(i); float a=y*(6.+f*3.)+w*(.35+f*.08)+uTime*(.5-f*.45)+eN(vec2(w*.1,y*2.+f))*2.; th+=pow(.5+.5*sin(a),14.); }
 float fade=pow(1.-y,1.5)*uOn*(.12+.88*smoothstep(5.,12.,vZ)); vec3 c=mix(vec3(.42,.32,1.),vec3(1.,.72,.95),.5+.5*sin(w*.1+uTime));
 gl_FragColor=vec4(c*(th*.75+.16+smoothstep(.08,0.,y)*.9)*fade,1.);
 #include <colorspace_fragment>
}`,
    });
    // (it fades out close to the camera: never a curtain right before your eyes)
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 3;
    scene.add(this.mesh);
    this.on = 0;
    this.goal = 0;
  }
  around(x, z, r) {
    const P = this.mesh.geometry.attributes.position;
    for (let i = 0; i <= this.n; i++) {
      const a = (i / this.n) * TAU,
        X = x + Math.cos(a) * r,
        Z = z + Math.sin(a) * r,
        y = groundHeight(X, Z) - 0.1;
      P.setXYZ(i * 2, X, y, Z);
      P.setXYZ(i * 2 + 1, X, y + 3.2, Z);
    }
    P.needsUpdate = true;
  }
  update(dt) {
    this.on += (this.goal - this.on) * Math.min(1, dt * 3);
    this.mesh.visible = this.on > 0.01;
    this.mesh.material.uniforms.uOn.value = this.on;
  }
}

export class Night {
  /* o: { tonight } for a new run, or { run } to carry on with a saved one */
  constructor(G, o = {}) {
    this.G = G;
    this.tonight = !!o.tonight;
    this.day = today();
    this.seed = this.tonight ? hash(this.day) : (Math.random() * 1e9) | 0;
    this.depth = 0; // rooms entered so far
    this.done = 0; // rooms cleared
    this.kind = 'fight';
    this.boons = []; // { id, rank }
    this.won = { tufts: 0, moon: 0, calmed: 0, chain: 0 }; // loot.js adds to it
    this.t = 0;
    this.swaps = 1; // other boons, please: how often you may ask
    // how strong you were when you came in. Growing on the way really helps, then
    const kin = G.save.skein.map(id => G.save.kin.find(k => k.id === id)?.level || 1);
    this.own =
      (G.save.level + (this.tonight ? Math.max(5, G.save.level) : Math.max(1, ...kin))) / 2;
    if (o.run) Object.assign(this, o.run);
    this.phase = 'between';
    this.waves = [];
    this.lent = this.tonight ? lentTonight(Math.max(5, G.save.level)) : null;
    G.fence ||= new Fence(G.scene);
    this.fence = G.fence;
  }
  /* chances that come out the same when a run is carried on */
  dice(what) {
    return rng(this.seed + this.depth * 7919 + hash(what));
  }
  get place() {
    return ZONES[this.zone];
  }
  /* how rough this room is: its number, and more than that once you are deep */
  get dark() {
    return this.depth + Math.max(0, this.depth - NIGHT.steep) * NIGHT.steeper;
  }
  /* how strong the foes of this room are */
  get level() {
    return Math.max(1, Math.round(this.own - 2 + this.dark * NIGHT.levelPerRoom));
  }
  /* what is written where the goal normally is */
  goalText() {
    if (this.phase === 'fight' && this.kind === 'hoard') return 'Break them all!';
    if (this.phase === 'fight' && this.total > 1)
      return `Room ${this.depth}, wave ${this.total - this.waves.length} of ${this.total}`;
    return `The Long Night, room ${this.depth}`;
  }
  keep() {
    const { seed, depth, done, kind, boons, won, t, swaps, tonight, day, zone, own } = this;
    this.G.save.night.run = {
      seed,
      depth,
      done,
      kind,
      boons,
      won,
      t,
      swaps,
      tonight,
      day,
      zone,
      own,
      hp: this.G.player.hp / this.G.player.maxHp,
      waiting: this.phase === 'between',
    };
    this.G.store();
  }

  /* ============================== coming and going ============================== */
  async begin() {
    const G = this.G,
      s = G.save;
    G.night = this;
    G.nestsOff = true;
    if (!this.depth) s.night.runs++;
    if (G.boss) {
      G.boss.dispose();
      G.boss = null;
      G._f1 = null;
    }
    G.perks.reset();
    G.perks.refresh();
    if (this.lent) G.syncSkein();
    G.player.hp = Math.max(1, Math.round(G.player.maxHp * (this.hp || 1)));
    G.world.hours.goal = 1;
    G.audio.play('door');
    if (this.depth && this.waiting) return this.nextDoor(); // a run that was put down between two rooms
    if (this.depth) this.depth--; // or in the middle of one: that room starts over
    await this.enter(this.kind);
  }
  /* won = you walked out on your own feet */
  async over(won, word) {
    const G = this.G,
      s = G.save,
      N = s.night,
      n = this.done;
    if (this.phase === 'over') return;
    this.phase = 'over';
    const best = n > N.best;
    N.best = Math.max(N.best, n);
    N.run = null;
    let first = false;
    if (this.tonight) {
      if (N.day !== this.day) Object.assign(N, { day: this.day, dayBest: 0, dayGift: 0 });
      N.dayBest = Math.max(N.dayBest, n);
      first = n >= NIGHT.dayGift.room && !N.dayGift;
      if (first) N.dayGift = 1;
    }
    const lent = this.lent;
    await G.hud.curtain(
      () => {
        this.clearRoom();
        G.night = null;
        G.nestsOff = false;
        G.world.hours.goal = 0;
        this.fence.goal = 0;
        this.fence.on = 0;
        G.player.rise();
        G.perks.reset();
        G.perks.refresh();
        G.player.hp = G.player.maxHp;
        if (lent) G.syncSkein();
        for (const c of G.skein) {
          c.away = 0;
          c.fade = 0;
          c.rig.pose = null;
          c.hp = c.maxHp;
        }
        if (s.quest >= G.Q.gate || s.flags.freed) G.makeBoss();
        G.place(-0.8, 70, Math.PI);
        if (first) {
          G.loot.give('moon', NIGHT.dayGift.moon);
          G.loot.give('tuft', NIGHT.dayGift.tufts);
        }
        G.audio.mode = 'calm';
        G.hud.refresh();
        G.hud.objective();
        G.store();
      },
      word || (won ? 'The sun is coming up' : 'You wake at the Moon door'),
    );
    G.tell('nightOver', { rooms: n, won });
    G.hud.nightOver({
      rooms: n,
      best,
      won,
      first,
      gift: NIGHT.dayGift,
      tonight: this.tonight,
      boons: this.boons,
      time: this.t,
      ...this.won,
    });
  }
  /* sweep the floor before the next room */
  clearRoom() {
    const G = this.G;
    G.loot.gather();
    G.lockOn(null);
    G.bind.drop('gone');
    for (const w of G.wilds) w.dispose();
    G.wilds = [];
    G._f1 = null;
    G.king = null;
    if (G.boss) {
      G.boss.dispose();
      G.boss = null;
    }
    G.bossFight = false;
    G.hud.bossBar(false);
    G.fight.clear();
    G.fx.clear();
    G.motes = [];
    G.finds.sweep();
    G.bout = null;
    G.fighting = false;
    G.calmT = 9;
  }

  /* ============================== a room ============================== */
  async enter(kind) {
    const G = this.G;
    this.phase = 'dark';
    this.kind = kind;
    this.depth++;
    await G.hud.curtain(async () => {
      this.clearRoom();
      // another clearing than last time
      const R = this.dice('zone'),
        L = Object.keys(PLACES).filter(z => z !== this.zone && (z !== 'hem' || G.save.flags.freed));
      this.zone = kind === 'shadow' ? 'hem' : L[Math.floor(R() * L.length)];
      this.r = kind === 'shadow' ? 17 : PLACES[this.zone];
      const Z = this.place,
        a = R() * TAU,
        p = { x: Z.x + Math.sin(a) * this.r * 0.55, z: Z.z + Math.cos(a) * this.r * 0.55 };
      G.world.confine(p, 0.6);
      this.fence.around(Z.x, Z.z, this.r);
      this.fence.goal = 1;
      this.plan(kind);
      await this.sculpt();
      G.place(p.x, p.z, Math.atan2(Z.x - p.x, Z.z - p.z));
      G.world.hours.long = 1;
      for (const c of G.skein) if (c.away) c.wake();
    }, `Room ${this.depth}`);
    this.keep();
    this.phase = 'fight';
    this.pause = 0.8;
    G.hud.objective();
    if (kind === 'hoard') return this.cellar();
    if (kind === 'rest') return this.lantern();
    if (kind === 'shop') return this.peddler();
    if (kind === 'mystery') return this.mystery();
  }
  /* who is waiting in there: a list of waves, each a list of { gene, level, hp, elite, king } */
  plan(kind) {
    const R = this.dice('foes'),
      d = this.depth,
      ids = Object.keys(SPECIES),
      any = () => ids[Math.floor(R() * ids.length)],
      lv = this.level,
      mixed = d >= NIGHT.hybridFrom ? NIGHT.hybridChance + NIGHT.hybridMore * d : 0;
    // two or three kinds per room, so that they read as a pack
    const kinds = Array.from({ length: 2 + (R() < 0.4 ? 1 : 0) }, () => {
      const a = any();
      if (R() >= mixed) return speciesGene(a);
      let b = any();
      while (b === a) b = any();
      return mergeGenes(speciesGene(a), speciesGene(b), 1 + Math.floor(R() * 999));
    });
    const one = (o = {}) => ({
      gene: kinds[Math.floor(R() * kinds.length)],
      level: Math.max(1, lv + (R() < 0.3 ? 1 : 0)),
      hp: NIGHT.hp + NIGHT.hpPerRoom * this.dark,
      ...o,
    });
    const pack = n => Array.from({ length: n }, () => one()),
      size = Math.min(NIGHT.most, Math.round(NIGHT.pack + NIGHT.packPerRoom * d));
    this.waves = [];
    if (kind === 'fight') {
      const n = d >= NIGHT.thirdWave ? 3 : 2;
      for (let i = 0; i < n; i++) this.waves.push(pack(Math.max(2, size - (i ? 0 : 1))));
    }
    if (kind === 'elite')
      this.waves = [
        [
          one({ level: lv + 1, elite: tricks(d >= NIGHT.twoTricks ? 2 : 1, R) }),
          ...pack(Math.max(1, size - 3)),
        ],
      ];
    if (kind === 'king') {
      let b = any();
      const a = any();
      while (b === a) b = any();
      const gene = mergeGenes(speciesGene(a), speciesGene(b), 1 + Math.floor(R() * 999));
      this.waves = [
        [
          {
            gene,
            level: lv + 1,
            hp: NIGHT.hp + NIGHT.hpPerRoom * this.dark * 0.6,
            king: true,
            elite: tricks(d >= 10 ? 2 : 1, R),
          },
        ],
      ];
    }
    this.total = this.waves.length;
  }
  /* shape every body of this room while the curtain is down, so that nothing stutters later */
  async sculpt() {
    for (const w of this.waves)
      for (const f of w) {
        this.G.prepare(f.gene, stageOf(f.level));
        await new Promise(r => setTimeout(r, 0));
      }
  }
  spot(far = 5) {
    const G = this.G,
      Z = this.place;
    for (let i = 0; i < 40; i++) {
      const a = rand(0, TAU),
        r = Math.sqrt(Math.random()) * (this.r - 2),
        p = { x: Z.x + Math.cos(a) * r, z: Z.z + Math.sin(a) * r };
      G.world.confine(p, 0.7);
      if (groundHeight(p.x, p.z) < -0.9 || dist2(p, G.player.pos) < far) continue;
      if (Math.hypot(p.x - Z.x, p.z - Z.z) < this.r - 1) return p;
    }
    return { x: Z.x, z: Z.z };
  }
  /* a wave steps out of the dark */
  send() {
    const G = this.G,
      L = this.waves.shift();
    G.audio.play('wave0');
    if (this.total > 1) G.hud.objective(true);
    L.forEach((f, i) => {
      const p = this.spot(f.king ? 7 : 5);
      this.coming = (this.coming || 0) + 1;
      G.fight.later(0.15 + i * 0.22, () => {
        G.fx.marks.add(MARK.wave, p.x, p.z, f.king ? 4 : 1.8, 0xb8a0ff, 0.7);
        G.fx.silk({ x: p.x, y: groundHeight(p.x, p.z), z: p.z }, f.king ? 40 : 14, 3);
      });
      G.fight.later(0.75 + i * 0.22, () => {
        this.coming--;
        const w = G.addKin(f.gene, f.level, this.zone, p.x, p.z, { minion: true, hp: f.hp });
        w.power *= NIGHT.power + NIGHT.powerPerRoom * this.dark;
        if (f.elite) crown(w, f.elite, f.king);
        w.haste = (w.haste || 1) * (1 + NIGHT.hastePerRoom * this.dark);
        w.rouse();
        if (f.king) {
          G.king = w;
          G.audio.mode = 'boss';
          G.hud.bossBar(true, `${w.kin.name}, ${w.title}`);
          w.rig.play('roar', 1.5);
          G.audio.play('roar', { at: w.pos });
          G.shake(0.5, w.pos);
        } else if (f.elite) {
          G.hud.toast(`${w.title} ${w.kin.name}`, 'crown');
          w.rig.play('roar', 1.2);
        }
      });
    });
  }
  /* is something still on its way? */
  get more() {
    return this.phase === 'fight' && (this.waves.length > 0 || this.coming > 0);
  }

  update(dt) {
    const G = this.G,
      P = G.player;
    if (this.phase === 'dark' || this.phase === 'over' || P.down) return;
    this.t += dt;
    this.won.chain = Math.max(this.won.chain, G.chain.n);
    // nobody leaves before it is over
    const Z = this.place;
    for (const b of [P, ...G.wilds, ...(G.boss ? [G.boss] : [])]) {
      const x = b.pos.x - Z.x,
        z = b.pos.z - Z.z,
        d = Math.hypot(x, z),
        r = this.r - 0.5 - (b.radius || 0.3) * 0.5;
      if (d <= r) continue;
      b.pos.x = Z.x + (x / d) * r;
      b.pos.z = Z.z + (z / d) * r;
      if (b === P && Math.random() < dt * 20) G.fx.spark(P.center().clone(), 0xb8a0ff, 3, 2);
    }
    if (this.phase === 'clear') {
      if ((this.pause -= dt) < 0) {
        this.phase = 'between';
        this.reward();
      }
      return;
    }
    if (this.phase !== 'fight') return;
    if ((this.pause -= dt) > 0) return;
    if (this.kind === 'hoard') return this.count(dt);
    if (this.kind === 'shadow') return this.waves.length || this.risen ? null : this.shadow();
    if (
      ['fight', 'elite', 'king'].includes(this.kind) &&
      !this.coming &&
      !G.wilds.some(w => w.alive)
    ) {
      if (this.waves.length) {
        this.pause = 0.35;
        this.send();
      } else this.cleared();
    }
  }
  /* the last one is calm */
  cleared() {
    const G = this.G,
      king = this.kind === 'king' || this.kind === 'shadow',
      P = G.player.pos;
    this.done++;
    this.phase = 'clear';
    this.pause = king ? 3 : 1.9;
    this.fence.goal = 0.25;
    G.king = null;
    G.bossFight = false;
    G.hud.bossBar(false);
    G.audio.mode = 'calm';
    G.audio.play('freed');
    G.fx.marks.add(MARK.wave, P.x, P.z, 9, 0xffe6b0, 0.9);
    G.fx.silk(P, 30, 5, 0.6);
    G.hud.place(king ? 'The night draws back' : 'Quiet again');
    const tufts = Math.round(
      (NIGHT.tufts + NIGHT.tuftsPerRoom * this.depth) *
        (king ? 3 : this.kind === 'elite' ? 1.8 : 1) *
        G.loot.greed,
    );
    G.loot.drop('tuft', { x: P.x, y: P.y + 1.4, z: P.z }, tufts, { wide: 1.4 });
    if (king) {
      const n = this.kind === 'shadow' ? NIGHT.moon.shadow : NIGHT.moon.king;
      G.loot.drop('moon', { x: P.x, y: P.y + 1.4, z: P.z }, n);
    }
    this.mend(NIGHT.healPerRoom);
    G.tell('room', this.done);
  }
  /* healing that the dark does not water down */
  mend(share) {
    const P = this.G.player;
    if (P.down) return;
    P.hp = Math.min(P.maxHp, P.hp + P.maxHp * share);
    this.G.fx.heal(P.pos, 14);
  }
  /* something was calmed or bound */
  calmed() {
    this.won.calmed++;
  }

  /* ============================== after a room ============================== */
  async reward() {
    const G = this.G;
    if (this.kind === 'hoard') return this.nextDoor();
    if (this.kind === 'shadow') {
      const stay = await G.hud.choose({
        title: 'Dawn is close',
        text: 'You have walked the whole night. You can go home now, or see what lies behind it.',
        cards: [
          {
            icon: 'sun',
            name: 'Go home',
            text: 'With everything you found, and your head held high.',
            color: '#FFD98A',
          },
          {
            icon: 'moon',
            name: 'Walk on',
            text: 'The night goes deeper, and it does not get kinder.',
            color: '#B8A0FF',
          },
        ],
      });
      if (stay === 0) return this.over(true);
    }
    await this.boon(this.kind === 'fight' ? 1 : this.kind === 'elite' ? 2 : 3);
    if (this.kind === 'elite' && Math.random() < NIGHT.charm) this.charm();
    this.nextDoor();
  }
  charm() {
    const G = this.G,
      L = CHARMS.filter(c => !G.save.charms.includes(c.id));
    if (L.length) G.gainCharm(L[Math.floor(Math.random() * L.length)].id);
    else G.loot.give('moon', 1);
  }
  /* boons to choose from. least = how rare the best of them is at least */
  offer(least, R) {
    const G = this.G,
      rankOf = id => this.boons.find(b => b.id === id)?.rank || 0,
      out = [];
    const chance = this.depth * 0.012;
    for (let i = 0; i < 3; i++) {
      const u = R();
      let rare = u < 0.06 + chance ? 3 : u < 0.44 + chance * 2 ? 2 : 1;
      if (i === 0) rare = Math.max(rare, least);
      let L = [];
      for (; rare > 0 && !L.length; rare--)
        L = BOONS.filter(
          b =>
            b.rare === rare && rankOf(b.id) < b.max && !out.includes(b) && (!b.needs || b.needs(G)),
        );
      if (L.length) out.push(L[Math.floor(R() * L.length)]);
    }
    return out;
  }
  card(b) {
    const have = this.boons.find(q => q.id === b.id)?.rank || 0;
    return {
      icon: b.icon,
      name: b.name,
      text: b.text,
      note: `${RARE[b.rare]}${have ? `, you have ${have}` : ''}`,
      color: ['', '#BDC4F2', '#7FE0C4', '#FFD062'][b.rare],
      shine: b.rare === 3,
    };
  }
  async boon(least, title = 'Choose a boon') {
    const G = this.G;
    for (let round = 0; ; round++) {
      const L = this.offer(least, this.dice('boon' + round));
      const i = await G.hud.choose({
        title,
        cards: L.map(b => this.card(b)),
        more: this.swaps > 0 ? { icon: 'dice', text: 'Show me others' } : null,
      });
      if (i === 'more') {
        this.swaps--;
        continue;
      }
      return this.take(L[i]);
    }
  }
  take(b) {
    const G = this.G,
      have = this.boons.find(q => q.id === b.id);
    if (have) have.rank++;
    else this.boons.push({ id: b.id, rank: 1 });
    G.perks.refresh();
    if (b.heal) G.player.hp = Math.min(G.player.maxHp, G.player.hp + b.heal);
    if (b.give.kinSize)
      for (const c of G.skein) {
        c.scale = scaleOf(c.kin) * (1 + G.perk('kinSize'));
        c.km.group.scale.setScalar(c.scale);
      }
    G.tell('boon', b.id);
    this.keep();
  }

  /* ---------- which way? ---------- */
  async nextDoor() {
    const G = this.G,
      n = this.depth + 1,
      R = this.dice('doors');
    this.phase = 'between';
    this.keep();
    let L;
    if (n % NIGHT.shadowEvery === 0 && G.save.flags.gate) L = ['shadow'];
    else if (n % NIGHT.kingEvery === 0) L = ['king'];
    else {
      const quiet = ['hoard', 'rest', 'shop'],
        bag = ['elite', 'hoard', 'rest', 'shop', 'mystery', 'elite', 'mystery'].filter(
          k =>
            k !== this.kind &&
            (n > 2 || (k !== 'elite' && k !== 'rest')) &&
            !(quiet.includes(k) && quiet.includes(this.kind)), // never two quiet rooms in a row
        );
      L = ['fight'];
      while (L.length < (R() < 0.45 ? 3 : 2)) {
        const k = bag[Math.floor(R() * bag.length)];
        if (!L.includes(k)) L.push(k);
      }
      L.sort(() => R() - 0.5);
    }
    const i = await G.hud.choose({
      title: L.length > 1 ? 'Which way?' : 'Only one way on',
      text: `Room ${n} lies ahead.`,
      doors: true,
      cards: L.map(k => ({
        ...ROOMS[k],
        color: k === 'king' || k === 'shadow' ? '#FF9A86' : '#B8A0FF',
      })),
    });
    G.audio.play('door');
    this.enter(L[i]);
  }

  /* ============================== the quieter rooms ============================== */
  /* twenty seconds with a lot of gourds */
  cellar() {
    const G = this.G,
      Z = this.place;
    this.left = NIGHT.cellar.time;
    this.pots = NIGHT.cellar.pots;
    G.finds.strew(this.pots, Z.x, Z.z, this.r - 2.2);
    G.hud.bossBar(true, 'Break them all');
  }
  count(dt) {
    const G = this.G,
      n = G.finds.strewn;
    this.left -= dt;
    G.hud.fuse(clamp(this.left / NIGHT.cellar.time));
    if (this.left > 0 && n > 0) return;
    const all = !n;
    G.finds.sweep();
    if (all) {
      G.hud.shout('Every last one!', G.player.center().clone(), '#FFE9A8', true);
      G.loot.drop('tuft', G.player.pos, NIGHT.cellar.all * G.loot.greed);
    }
    this.cleared();
  }
  async lantern() {
    const G = this.G;
    await G.wait(0.9);
    const better = this.boons.filter(b => boonById(b.id).max > b.rank);
    const i = await G.hud.choose({
      title: 'A quiet lantern',
      text: 'You can stay for a moment. Only for one thing, though.',
      cards: [
        {
          icon: 'rest',
          name: 'Rest',
          text: `Heals ${Math.round(NIGHT.rest * 100)}% of your health, and your kin completely.`,
          color: '#9FF7B0',
        },
        {
          icon: 'spool',
          name: 'Wind thread',
          text: 'All your spools are full again, and the Great Weave is ready.',
          color: '#FFD98A',
        },
        better.length && {
          icon: 'needle',
          name: 'Sew it tighter',
          text: 'One of your boons grows a rank. The lantern picks which.',
          color: '#7FE0C4',
        },
      ].filter(Boolean),
    });
    if (i === 0) {
      this.mend(NIGHT.rest);
      for (const c of G.skein) {
        if (c.away) c.wake();
        c.hp = c.maxHp;
      }
      G.audio.play('shrine');
    } else if (i === 1) {
      G.save.spools = G.maxSpools;
      G.chain.flare = 1;
      G.audio.play('flare');
    } else {
      const b = better[Math.floor(Math.random() * better.length)];
      this.take(boonById(b.id));
      G.hud.prize(boonById(b.id).icon, boonById(b.id).name, 'It is stronger now.');
    }
    this.done++;
    G.tell('room', this.done);
    this.nextDoor();
  }
  async peddler() {
    const G = this.G,
      R = this.dice('shop'),
      stock = this.offer(2, R).map(b => ({
        b,
        cost: Math.round(NIGHT.shop[b.rare] * (1 + this.depth * 0.04)),
      }));
    let healed = false;
    await G.wait(0.9);
    for (;;) {
      const cards = stock.map(q => ({
        ...this.card(q.b),
        price: { tufts: q.cost },
        off: q.sold ? 'Sold' : '',
      }));
      cards.push({
        icon: 'berry',
        name: 'Warm soup',
        text: 'Heals half of your health.',
        price: { tufts: NIGHT.shop.soup },
        color: '#9FF7B0',
        off: healed ? 'All gone' : '',
      });
      const i = await G.hud.choose({
        title: 'The night peddler',
        text: '\u201cEverything must go before sunrise.\u201d',
        cards,
        more: { icon: 'door', text: 'Move on' },
      });
      if (i === 'more') break;
      if (!G.loot.pay(cards[i].price)) continue;
      G.audio.play('bank', { n: 5 });
      if (i === stock.length) {
        healed = true;
        this.mend(0.5);
      } else {
        stock[i].sold = true;
        this.take(stock[i].b);
      }
    }
    this.done++;
    G.tell('room', this.done);
    this.nextDoor();
  }
  /* no telling what is in here */
  async mystery() {
    const G = this.G,
      R = this.dice('mystery'),
      u = R();
    if (u < 0.2) {
      this.kind = 'hoard';
      return this.cellar();
    }
    if (u < 0.38) {
      G.hud.toast('It was a trap!', 'crown');
      this.kind = 'elite';
      this.plan('elite');
      return this.sculpt();
    }
    await G.wait(0.9);
    if (u < 0.7) {
      const i = await G.hud.choose({
        title: 'A loom in the dark',
        text: 'It is threaded with something that glows. It hums when you come closer.',
        cards: [
          {
            icon: 'needle',
            name: 'Prick your finger',
            text: 'You lose a third of your health, and get a golden boon.',
            color: '#FFD062',
            shine: true,
          },
          {
            icon: 'walk',
            name: 'Leave it alone',
            text: 'Some looms are better left alone.',
            color: '#BDC4F2',
          },
        ],
      });
      if (i === 0) {
        G.player.hp = Math.max(1, Math.round(G.player.hp - G.player.maxHp / 3));
        G.hud.hurt();
        G.audio.play('hurt');
        await this.boon(3, 'It gives you something back');
      }
    } else {
      const own = this.boons.length;
      const i = await G.hud.choose({
        title: 'A jar of odd buttons',
        text: 'Somebody left it on a stump. The lid is loose.',
        cards: [
          { icon: 'button', name: 'Reach in', text: 'One boon, whatever it is.', color: '#7FE0C4' },
          {
            icon: 'tuft',
            name: 'Take the wadding',
            text: `${NIGHT.jar} tufts. Soft, and safe.`,
            color: '#F6E3BD',
          },
          own > 1 && {
            icon: 'swap',
            name: 'Trade',
            text: 'Give up a boon at random, and choose two new ones.',
            color: '#B8A0FF',
          },
        ].filter(Boolean),
      });
      if (i === 0) {
        const b = this.offer(1, this.dice('jar'))[1];
        this.take(b);
        G.hud.prize(b.icon, b.name, b.text);
      } else if (i === 1) G.loot.give('tuft', NIGHT.jar * G.loot.greed);
      else {
        this.boons.splice(Math.floor(Math.random() * own), 1);
        await this.boon(1);
        await this.boon(2);
      }
    }
    this.done++;
    G.tell('room', this.done);
    this.nextDoor();
  }

  /* ---------- the Warden, as the dark remembers it ---------- */
  shadow() {
    const G = this.G,
      B = new Warden(G),
      k = NIGHT.shadowHp + NIGHT.shadowHpPerLevel * this.level;
    this.risen = true;
    B.maxHp = Math.round(B.maxHp * k);
    B.hp = B.maxHp;
    B.power *= NIGHT.shadowPower + NIGHT.shadowPowerPerLevel * this.level;
    B.km.inkColor(0x7a5cff, 1.7);
    B.shadow = true;
    G.boss = B;
    G._f1 = null;
    B.wakeUp();
    G.bossFight = true;
    G.audio.mode = 'boss';
    G.hud.bossBar(true, 'The Warden\u2019s shadow');
  }
  /* its last thread is pulled */
  async shadowGone(B) {
    const G = this.G;
    this.risen = false;
    G.lockOn(null);
    for (const w of [...G.wilds]) G.felled(w, null);
    G.fx.silk(B.pos, 90, 8, 2);
    G.fight.later(1.6, () => {
      if (G.boss !== B) return;
      G.fx.burst(B.center().clone(), 'prism', 60, 2.4);
      B.dispose();
      G.boss = null;
      G._f1 = null;
    });
    this.cleared();
  }
}
