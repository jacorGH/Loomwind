// ARMY — the director of Giants mode. game.js still runs the world, the hero and the wild kin; this
// adds the squads, what they are up to, the cocoons, the giants, and the path through it all.
// What you can tell them to do is in orders.js.
import * as THREE from '../three.js';
import { Crowd } from './crowd.js';
import { Kinling, elbowRoom } from './kinlings.js';
import { Squad } from './squad.js';
import { Orders } from './orders.js';
import { Cocoon, Notion, Thorns, yarnBalls, knotShapes, beckon } from './things.js';
import { NOTIONS } from '../world/notions.js';
import { Giant, LIST } from './giants.js';
import { STEPS, INTRO, AFTER, TALK, FOLK } from './tale.js';
import { speciesGene, makeKin, mergeGenes, xpNeed, GROWTH } from '../kin/genome.js';
import { ELEMENTS, cssColor } from '../kin/elements.js';
import { SPECIES } from '../kin/species.js';
import { ELDER, WEAVERS, STARTERS } from '../game/story.js';
import { SPOTS } from '../world/layout.js';
import { groundHeight } from '../world/ground.js';
import { ARMY } from '../config.js';
import { settings } from '../core/save.js';
import { clamp, rand, TAU, dist2, angleTo } from '../core/util.js';

/* Cocoons that are part of the map: id, kind (0 to 2 = the starters you did not pick), x, z,
   how many kinlings are inside, how many it takes to carry, their level. */
const FOUND = [
  ['path', 0, 4.2, 45, 4, 2, 1],
  ['east', 1, 11, 27.5, 4, 3, 1],
  ['west', 2, -10.5, 21, 4, 4, 1],
  ['ember1', 'scorab', 30, 24.5, 4, 5, 2],
  ['tide1', 'wendeel', -30, 24.5, 4, 5, 2],
  ['tide2', 'rillet', -53, 4, 5, 6, 3],
  ['ember2', 'brandle', 50, 5, 5, 6, 3],
  ['north', 'mothrel', -4.6, -6, 4, 5, 2],
  ['gale1', 'mothrel', 45, -39, 6, 8, 5],
  ['gale2', 'zephare', 34, -50, 5, 7, 5],
  ['stone1', 'crumbear', -45, -39, 6, 9, 5],
  ['stone2', 'cobblet', -35, -51, 5, 7, 5],
];

/* ============================== the army ============================== */
export class Army extends Orders {
  constructor(G, save) {
    super();
    this.G = G;
    this.save = save;
    this.list = []; // every kinling that is out with you
    this.cocoons = [];
    this.crowd = new Crowd(G.scene, 64);
    this.yarn = yarnBalls(G.scene, 48);
    this.shapes = knotShapes(G.scene, 24);
    this.squads = save.squads.map(k => new Squad(this, k));
    this.pick = this.squads[0] || null; // whose turn it is to be thrown
    this.anchor = { x: G.player.pos.x, z: G.player.pos.z };
    this.spot = { x: 0, z: 0 };
    this.aim = { tg: null, x: 0, z: 0 };
    this.holding = false;
    this.throwT = 0;
    this.hornT = -1;
    this.chargeT = 0;
    this.stay = null;
    this.giant = null; // the one that is awake
    this.waiting = []; // hatchlings on their way out of the Loom
    this.arriving = new Set(); // cocoons flying into it
    this.growing = []; // squads about to get a bigger body
    this.stepT = 0;
    this.giants = LIST.map(d => new Giant(this, d, save.giants[d.id]));
    if (!save.flags.gate && this.ripe) this.gate = new Thorns(this);
    if (save.squads.length) this.layAll();
    for (const [id, level, give, need, x, z] of save.loose || [])
      this.cocoons.push(new Cocoon(this, { gene: speciesGene(id), level, give, need, x, z }));
  }
  /* everything that belongs to the map and has not been carried home yet */
  layAll() {
    for (const f of FOUND) if (!this.save.taken.includes(f[0])) this.lay(f);
    for (const d of NOTIONS)
      if (!this.save.taken.includes(d.id)) this.cocoons.push(new Notion(this, d));
  }
  get notionsLeft() {
    return this.cocoons.filter(c => c.isNotion).length;
  }
  /* what freed giants and notions have left you with, for perks.js */
  gifts() {
    return [
      ...LIST.filter(d => d.perk && this.isFree(d.id)).map(d => d.perk),
      ...NOTIONS.filter(d => this.save.taken.includes(d.id)).map(d => d.give),
    ];
  }
  dispose() {
    for (const c of this.cocoons) c.dispose();
    for (const g of this.giants) g.dispose();
    this.crowd.dispose();
    this.yarn.dispose();
    this.shapes.dispose();
    this.G.fx.marks.end(this.ring);
    this.G.fx.marks.end(this.reticle);
  }

  /* ---------- numbers ---------- */
  get out() {
    return this.list.length + this.waiting.length;
  }
  get resting() {
    return this.squads.reduce((n, s) => n + s.kin.rest, 0);
  }
  get freed() {
    return this.giants.filter(g => g.won).length;
  }
  get cap() {
    return ARMY.cap[Math.min(this.freed, ARMY.cap.length - 1)] + this.G.perk('cap');
  }
  get ripe() {
    return this.isFree('treadle') && this.isFree('mordant');
  }
  isFree(id) {
    return !!this.giants?.find(g => g.def.id === id)?.won;
  }
  get averageLevel() {
    const L = this.squads.filter(s => s.out);
    return L.length ? L.reduce((n, s) => n + s.level, 0) / L.length : 1;
  }

  /* ---------- coming and going ---------- */
  /* bring everyone out, as they were when you left */
  muster() {
    for (const s of this.squads) {
      for (let i = 0; i < s.kin.walk; i++) this.enlist(s);
    }
    this.gather();
    if (!this.pick) this.pick = this.squads[0] || null;
    this.objective();
  }
  enlist(squad, x, z) {
    const P = this.G.player.pos,
      a = rand(0, TAU);
    const k = new Kinling(this, squad, x ?? P.x + Math.sin(a) * 2, z ?? P.z + Math.cos(a) * 2);
    this.list.push(k);
    return k;
  }
  /* after a jump across the map, everyone who was with you is with you again */
  gather() {
    const P = this.G.player.pos,
      yaw = this.G.player.yaw;
    this.anchor.x = P.x - Math.sin(yaw) * 2;
    this.anchor.z = P.z - Math.cos(yaw) * 2;
    this.stay = null;
    for (const k of [...this.list]) {
      if (k.state === 'ball') {
        this.drift(k);
        continue;
      }
      k.letGo(true);
      k.become('follow');
      this.beside(k);
    }
    this.arrange();
  }
  beside(k) {
    const P = this.G.player,
      a = P.yaw + Math.PI + rand(-0.9, 0.9),
      r = rand(2, 4),
      p = { x: P.pos.x + Math.sin(a) * r, z: P.pos.z + Math.cos(a) * r };
    this.G.world.confine(p, 0.3);
    k.pos.set(p.x, groundHeight(p.x, p.z), p.z);
    k.vx = k.vz = 0;
    k.gone = 1;
    if (this.G.time > 1) this.G.fx.silk(k.pos, 3, 1, 0.2);
  }
  /* an unraveled one that nobody picked up finds its own way back to the Loom */
  drift(k) {
    this.list = this.list.filter(q => q !== k);
    k.left = true;
    k.squad.kin.rest++;
    this.G.fx.silk(k.pos, 6, 1.6, 0.2);
    this.driftN = (this.driftN || 0) + 1;
    this.driftT = 1.2;
  }
  leave(k) {
    k.letGo(true);
    k.left = true;
    this.list = this.list.filter(q => q !== k);
  }
  /* change how many of a squad walk with you */
  setOut(squad, n) {
    const now = squad.out;
    n = clamp(n, 0, now + Math.min(squad.kin.rest, this.cap - this.out));
    for (let i = now; i < n; i++) {
      squad.kin.rest--;
      this.beside(this.enlist(squad));
    }
    for (let i = now; i > n; i--) {
      const k = this.list.filter(q => q.squad === squad).pop();
      this.leave(k);
      squad.kin.rest++;
    }
    this.G.hud.army?.squads(true);
  }
  /* at a lantern or the Loom: anyone resting comes out again, while there is room */
  refill(quiet) {
    let n = 0;
    while (this.out < this.cap && this.resting) {
      const s = this.squads.filter(q => q.kin.rest > 0).sort((a, b) => a.out - b.out)[0];
      s.kin.rest--;
      this.beside(this.enlist(s));
      n++;
    }
    for (const k of this.list) if (k.state !== 'ball') k.hearts = k.squad.hearts;
    for (const k of [...this.list]) if (k.state === 'ball') k.rewind();
    if (n && !quiet)
      this.G.hud.toast(`${n} rested ${n > 1 ? 'kinlings join' : 'kinling joins'} you again`);
    this.G.hud.army?.squads(true);
  }

  /* ---------- newcomers ---------- */
  static key(gene) {
    return gene.woven || gene.species[0];
  }
  /* returns the squad they belong to, or null when there is no room for another kind */
  squadFor(gene, level) {
    const key = Army.key(gene);
    let s = this.squads.find(q => q.kin.key === key);
    if (s) return s;
    if (this.squads.length >= ARMY.kinds) return null;
    const kin = makeKin(gene, level, { key, rest: 0, walk: 0 });
    this.save.squads.push(kin);
    s = new Squad(this, kin);
    this.squads.push(s);
    s.fresh = true;
    return s;
  }
  /* n more of a kind. from = where they pop out, after = in how many seconds */
  join(gene, level, n, from, after = 0.25) {
    const lv = Math.max(1, level, Math.floor(this.averageLevel * ARMY.joinLevel)),
      s = this.squadFor(gene, lv);
    if (!s) {
      this.G.hud.toast('The Loom cannot keep track of more kinds. Weave some together first');
      return null;
    }
    for (let i = 0; i < n; i++) this.waiting.push({ s, from, t: after + i * ARMY.hatch });
    if (s.fresh) {
      s.fresh = false;
      if (after < 1) this.newKind(s, n);
      else this.G.fight.later(after, () => this.newKind(s, n));
    }
    this.pick ||= s;
    return s;
  }
  newKind(s, n) {
    const E = ELEMENTS[s.el];
    this.G.hud.card(`<img src="${this.G.hud.P.of(s.kin)}" alt="">
      <div>
        <h3>${n} ${s.name}s join you</h3>
        <p class="sub" style="--c:${s.color}">${this.G.hud.icon(s.el)} ${E.name}, level ${s.level}</p>
        <p>${s.gift}</p>
      </div>`);
    if (this.squads.length === 2) this.tip('squads');
  }
  hatch(dt) {
    for (const w of [...this.waiting]) {
      if ((w.t -= dt) > 0) continue;
      this.waiting.splice(this.waiting.indexOf(w), 1);
      if (this.list.length >= this.cap) {
        w.s.kin.rest++;
        this.tip('full');
        continue;
      }
      const f = w.from || [SPOTS.loom[0] + 1.5, SPOTS.loom[1] - 3.4],
        a = rand(0, TAU),
        k = this.enlist(w.s, f[0] + Math.sin(a) * 1.2, f[1] + Math.cos(a) * 1.2);
      k.tumble(a, rand(2.5, 4.5));
      k.vy = rand(4, 6);
      k.joy = 1.4;
      this.G.audio.play('hatch', { at: k.pos });
      this.G.fx.silk(k.pos, 5, 1.6, 0.4);
      this.G.hud.army?.squads();
    }
  }

  /* ---------- cocoons ---------- */
  lay([id, kind, x, z, give, need, level]) {
    const others = STARTERS.filter(s => s !== this.save.first),
      species = typeof kind === 'number' ? others[kind] : kind;
    this.cocoons.push(
      new Cocoon(this, { id, gene: speciesGene(species), level, give, need, x, z }),
    );
  }
  /* a cocoon has reached the Loom, or a lit lantern */
  hatched(c) {
    const s = this.save;
    s.stats.carried = (s.stats.carried || 0) + 1;
    if (c.id) s.taken.push(c.id);
    this.join(c.gene, c.level, c.give, c.from);
    this.gain(ARMY.xpCocoon + c.need, null);
    this.G.tell('carried', c);
    this.store();
  }
  /* a notion has come home */
  treasure(c) {
    const G = this.G,
      d = c.def,
      P = G.player.pos;
    this.save.taken.push(d.id);
    this.save.stats.carried = (this.save.stats.carried || 0) + 1;
    G.perks.refresh();
    this.gain(ARMY.xpCocoon * 2 + d.need, null);
    for (const k of this.list) if (k.state !== 'ball') k.cheer(2);
    G.loot.drop('tuft', { x: P.x, y: P.y + 1.5, z: P.z }, d.tufts * G.loot.greed, { wide: 1.3 });
    G.audio.play('build');
    G.hud.prize(d.icon, d.name, d.text);
    G.tell('notion', d.id);
    G.tell('carried', c);
    this.store();
  }
  /* a wild kin has been calmed: it sleeps in a cocoon until someone takes it home */
  calmed(t, at) {
    const extra = t.kin.level >= 5 ? 1 : 0,
      give = Math.round(rand(...ARMY.wildGive)) + extra;
    if (this.cocoons.length < 24)
      this.cocoons.push(
        new Cocoon(this, {
          gene: t.kin.gene,
          level: Math.max(1, t.kin.level - 1),
          give,
          need: give + extra,
          x: t.pos.x,
          z: t.pos.z,
        }),
      );
    this.G.loot.fromKin(t, at);
    this.gain(ARMY.xpWild + ARMY.xpPerLevel * t.kin.level, at);
    for (let i = 0; i < 3; i++)
      if (Math.random() < 0.6 && this.G.player.hp < this.G.player.maxHp)
        this.G.dropMote('heal', at);
    this.tip('carry');
  }

  /* ---------- learning ---------- */
  gain(n, at) {
    if (at) this.G.hud.xp(Math.round(n), at);
    for (const s of this.squads) {
      const k = s.kin;
      if (!s.out && !k.walk) continue;
      k.xp += n;
      let up = 0;
      while (k.level < GROWTH.maxLevel && k.xp >= xpNeed(k.level)) {
        k.xp -= xpNeed(k.level);
        k.level++;
        up++;
      }
      if (!up) continue;
      if (s.refresh()) {
        if (!this.growing.includes(s)) this.growing.push(s);
      } else this.levelUp(s);
    }
  }
  /* one squad at a time steps into its new body */
  grow(dt) {
    if (!this.growing.length || (this.growT = (this.growT || 0) - dt) > 0) return;
    this.growT = 0.45;
    const s = this.growing.shift();
    s.refresh(true);
    this.levelUp(s, true);
    this.crowd.keepOnly(this.squads.map(q => [q.gene, q.stage]));
  }
  levelUp(s, grew) {
    const G = this.G,
      mine = this.list.filter(k => k.squad === s && k.state !== 'ball');
    G.audio.play(grew ? 'grow' : 'level');
    mine.forEach((k, i) =>
      G.fight.later(i * 0.03, () => {
        k.flash = 1;
        k.squash = grew ? 1.7 : 1.35;
        k.hearts = s.hearts;
        if (i % 2 === 0) G.fx.heal(k.pos, 3);
        k.cheer(1);
      }),
    );
    const first = mine[0];
    if (first)
      G.hud.shout(
        grew ? `${s.name}s have grown` : `${s.name}s level ${s.level}`,
        first.center().clone(),
        '#CFF7B0',
        grew,
      );
    const F = this.save.flags,
      news = grew && !F['grew' + s.stage]; // a card the first time, a word over their heads after that
    if (grew) F['grew' + s.stage] = 1;
    if (news)
      G.hud.card(`<img src="${G.hud.P.of(s.kin)}" alt="">
        <div><h3>Your ${s.name}s have grown</h3>
        <p>${
          s.stage === 2
            ? 'Bigger, stronger, and able to shrug off a blow.'
            : 'Elders now. They carry double and take three blows.'
        }</p></div>`);
    else if (!grew) this.tip('level');
    G.hud.army?.squads(true);
  }

  /* ---------- weaving two squads ---------- */
  /* what a pair would become. The same two kinds always make the same child */
  preview(a, b) {
    const ka = Army.key(a.gene),
      kb = Army.key(b.gene);
    let h = 2166136261;
    for (const ch of ka + '>' + kb) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    const gene = mergeGenes(a.gene, b.gene, (h >>> 0) % 100000);
    gene.woven = `(${ka}+${kb})`;
    gene.breed = this.nameFor(gene, a.gene, b.gene);
    const old = this.squads.find(s => s.kin.key === gene.woven),
      level = old
        ? old.level
        : Math.max(1, Math.round(((a.level + b.level) / 2) * ARMY.weaveLevel));
    return old ? old.kin : makeKin(gene, level);
  }
  /* two squads never share a name, even when the usual mix of their parents' names would */
  nameFor(gene, a, b) {
    const taken = n => this.squads.some(s => s.name === n && s.kin.key !== gene.woven),
      cap = n => n[0].toUpperCase() + n.slice(1).toLowerCase(),
      tries = [gene.breed, b.pre + a.suf, a.pre + b.pre + b.suf, b.pre + a.pre + a.suf].map(cap);
    return tries.find(n => !taken(n)) || tries[0];
  }
  pairs(a, b) {
    const have = s => s.out + s.kin.rest;
    return a === b ? 0 : Math.min(have(a), have(b));
  }
  weave(a, b, n) {
    const child = this.preview(a, b);
    n = Math.min(n, this.pairs(a, b));
    if (!n) return null;
    for (const s of [a, b])
      for (let i = 0; i < n; i++) {
        // the ones resting at the Loom go first
        if (s.kin.rest > 0) s.kin.rest--;
        else this.leave(this.list.filter(k => k.squad === s).pop());
      }
    const s = this.squadFor(child.gene, child.level);
    if (s) {
      s.fresh = false;
      for (let i = 0; i < n; i++) this.waiting.push({ s, t: 0.3 + i * ARMY.hatch });
      this.pick = s;
    }
    this.save.stats.woven = (this.save.stats.woven || 0) + n;
    this.save.blends[s.el] = (this.save.blends[s.el] || 0) + n;
    this.G.tell('squadWoven', s);
    this.tidy();
    this.store();
    return s;
  }
  /* forget squads with nobody left in them */
  tidy() {
    const empty = s => !s.out && !s.kin.rest && !this.waiting.some(w => w.s === s);
    for (const s of this.squads.filter(empty)) {
      this.squads.splice(this.squads.indexOf(s), 1);
      this.save.squads = this.save.squads.filter(k => k !== s.kin);
      if (this.pick === s) this.pick = this.squads[0] || null;
    }
    this.crowd.keepOnly(this.squads.map(s => [s.gene, s.stage]));
    this.G.hud.army?.squads(true);
  }

  /* ============================== what others ask ============================== */
  knots() {
    if (!this.giant) return [];
    const L = this.giant.knots.filter(k => k.alive);
    if (this.giant.crown.alive) L.push(this.giant.crown);
    return L;
  }
  /* the knots whose bars are worth showing */
  busyKnots() {
    return this.knots().filter(
      k => k.hands.size || k.crown || k === this.aim.tg || k === this.G.lock,
    );
  }
  foes() {
    return this.gate?.alive && this.list.some(k => k.tg === this.gate)
      ? [...this.knots(), this.gate]
      : this.knots();
  }
  friends() {
    return this.list.filter(k => k.alive);
  }
  /* no wild kin right on top of a giant, or in the glade where one is fighting */
  crowded(x, z) {
    return this.giants.some(g => Math.hypot(g.pos.x - x, g.pos.z - z) < 6.5);
  }
  nearCocoon() {
    const P = this.G.player.pos,
      L = this.cocoons.filter(c => !c.home && c.strength < c.need);
    L.sort((a, b) => dist2(a.pos, P) - dist2(b.pos, P));
    return L[0] && dist2(L[0].pos, P) < 45 ? [L[0].pos.x, L[0].pos.z] : null;
  }
  nearWild() {
    return this.G.nearWild();
  }
  marks(put) {
    for (const c of this.cocoons)
      if (c.isNotion) put('star', c.pos.x, c.pos.z);
      else if (!c.home) put('cocoon', c.pos.x, c.pos.z, cssColor(ELEMENTS[c.el].glow));
    for (const g of this.giants)
      put('giant', g.pos.x, g.pos.z, g.free ? '#8fe0b8' : g.awake ? '#ff5a3c' : '#d9a7f2');
    for (const k of this.list)
      put('dot', k.pos.x, k.pos.z, k.state === 'ball' ? '#ffffff' : k.squad.color, 1.7);
  }

  /* ============================== the giants ============================== */
  wake(g) {
    const G = this.G,
      first = !this.save.flags['met_' + g.def.id];
    this.save.flags['met_' + g.def.id] = 1;
    g.wake();
    if (!first) return;
    // the first time, stop and look up
    G.frozen = true;
    const p = g.pos,
      a = angleTo(p, G.player.pos) + 0.5,
      d = g.height * 1.55 + 3;
    G.hud.cinema(true);
    G.cam.shot = {
      t: 0,
      in: 0.9,
      from: new THREE.Vector3(p.x + Math.sin(a) * d, p.y + 1.4, p.z + Math.cos(a) * d),
      at: new THREE.Vector3(p.x, p.y + g.height * 0.5, p.z),
    };
    G.wait(2.6).then(() => {
      G.hud.cinema(false);
      G.cam.shot = null;
      G.frozen = false;
      this.tip('knots');
    });
  }
  onWake(g) {
    const G = this.G;
    this.giant = g;
    G.bossFight = true;
    G.nestsOff = true;
    G.audio.mode = 'boss';
    G.hud.army?.giantBar(g);
    // small ones know better than to stay
    for (const w of [...G.wilds])
      if (w.home === g.def.zone) {
        G.fx.silk(w.pos, 12, 2);
        w.dispose();
      }
    G.wilds = G.wilds.filter(w => !w.gone);
  }
  overWith(g) {
    const G = this.G;
    if (this.giant !== g) return;
    this.giant = null;
    G.bossFight = false;
    G.nestsOff = false;
    G.audio.mode = 'calm';
    G.lockOn(null);
    G.hud.army?.giantBar(null);
  }
  onSparred(g) {
    this.overWith(g);
    this.gain(ARMY.xpGiant * 0.6, g.pos.clone().setY(g.pos.y + 2));
    for (const k of this.list) if (k.state !== 'ball') k.cheer(3);
    this.G.hud.toast(`${g.def.name} enjoyed that`);
    this.G.loot.drop('tuft', g.pos.clone().setY(g.pos.y + 2), 30 * this.G.loot.greed, { wide: 2 });
    this.G.tell('sparred', g.def.id);
    this.store();
  }
  onSettle(g) {
    this.overWith(g);
    this.G.hud.toast(
      g.won
        ? `${g.def.name} is happy to leave it there`
        : `${g.def.name} settles down again. The knots you undid stay undone`,
    );
    this.store();
  }
  onTopple() {
    for (const k of this.list) if (k.state !== 'ball') k.cheer(1);
    this.tip('charge');
  }
  onShakeWarning() {
    this.tip('shake');
  }
  onUnravel() {
    this.tip('ball');
  }
  onFreed(g) {
    const G = this.G,
      before = this.cap;
    this.overWith(g);
    this.gain(ARMY.xpGiant, g.pos.clone().setY(g.pos.y + 2));
    for (const k of this.list) if (k.state !== 'ball') k.cheer(4);
    G.player.setLevel(1 + this.freed * 3);
    G.healPlayer(1);
    this.save.level = G.player.level;
    G.perks.refresh();
    G.loot.drop('tuft', g.pos.clone().setY(g.pos.y + 2), 60 * G.loot.greed, { wide: 2.4 });
    G.tell('giant', g.def.id);
    const [species, n] = g.def.gift,
      gene = species ? speciesGene(species) : { ...g.kin.gene, woven: 'thrumling' };
    const s = this.join(
      gene,
      Math.max(1, Math.round(this.averageLevel) - 1),
      n,
      [g.pos.x, g.pos.z + g.radius + 1],
      4.2,
    );
    if (s && !species) s.kin.name = 'Thrumling';
    G.fight.later(3, () =>
      G.hud.card(`<img src="${G.hud.P.of(g.kin)}" alt="">
        <div><h3>${g.def.name} is free</h3>
        <p>${
          g.def.thanks ||
          (this.cap > before
            ? `Now ${this.cap} kinlings can walk with you.`
            : 'It hums, and the whole Hem hums with it.')
        }</p>
        <p class="note">Keep a long chain, and it will answer when you call.</p></div>`),
    );
    if (this.ripe && !this.save.flags.gate && !this.gate) this.gate = new Thorns(this);
    if (g.def.id === 'thrum') {
      this.save.flags.freed = 1;
      G.fight.later(1.6, () => {
        G.world.releaseColor();
        G.audio.play('gate');
      });
      G.fight.later(9.5, () => this.ending());
    }
    this.store();
  }
  ending() {
    const F = this.save.flags;
    if (F.ended) return;
    if (this.G.paused || this.G.frozen || this.G.hud.cardE)
      return this.G.fight.later(1, () => this.ending());
    F.ended = 1;
    this.store();
    this.G.hud.armyEnding();
  }
  /* a target of the fight rules has run out: a knot, or the thorns */
  felled(t) {
    if (t.isKnot) {
      this.gain(t.crown ? 0 : ARMY.xpKnot, t.pos.clone());
      this.G.chain.add(8, 'knot');
      this.G.loot.drop('tuft', t.pos, ARMY.knotTufts * this.G.loot.greed);
      this.G.tell('knot', t);
      t.giant.undone(t);
      if (this.G.lock === t) this.G.lockOn(null);
    } else if (t.isGate) {
      const G = this.G;
      this.gate = null;
      this.save.flags.gate = 1;
      G.world.openGate();
      G.audio.play('gate');
      G.shake(0.35);
      G.haptic([20, 40, 20]);
      G.hud.toast('The Thorn Gate is open');
      for (const k of this.list) if (k.state !== 'ball') k.cheer(2);
      this.store();
    }
  }
  onFall() {
    for (const c of [...this.arriving]) {
      this.hatched(c);
      c.dispose();
    }
    this.arriving.clear();
    this.holding = this.hornHeld = false;
    this.hornT = -1;
    if (this.giant) this.giant.settle();
    this.refill(true); // you wake at a lantern, and so does everyone else
  }

  /* ============================== people and places ============================== */
  findNear() {
    const G = this.G,
      P = G.player.pos,
      L = [];
    if (G.fighting || G.frozen || G.bossFight || G.player.down) return null;
    const add = (d, reach, icon, text, run) => d < reach && L.push([d, { icon, text, do: run }]);
    add(dist2(P, G.elder.group.position), 2.6, 'talk', 'Talk', () => this.talkElder());
    [G.tamsin, G.corrow].forEach((n, i) =>
      add(dist2(P, n.group.position), 2.4, 'talk', 'Talk', () => this.talkFolk(n, i)),
    );
    if (this.squads.length) {
      add(
        Math.hypot(P.x - SPOTS.loom[0], (P.z - SPOTS.loom[1] - 1.6) * 0.8) + 0.5,
        3.9,
        'loom',
        'Weave squads',
        () => G.hud.openLoom(),
      );
      add(Math.hypot(P.x - SPOTS.spring[0], P.z - SPOTS.spring[1]), 3.2, 'rest', 'Rest', () =>
        G.rest(-1),
      );
      G.world.shrines.forEach((s, i) =>
        add(
          Math.hypot(P.x - s.x, P.z - s.z),
          2.6,
          s.lit ? 'rest' : 'light',
          s.lit ? 'Rest' : 'Light the lantern',
          () => G.rest(i),
        ),
      );
    }
    for (const g of this.giants)
      if (g.mode === 'help') continue;
      else if (g.free && g.mode === 'free')
        add(dist2(P, g.pos) - g.radius, 3.4, 'giant', `Spar with ${g.def.name}`, () => g.spar());
      else if (!g.awake && !g.won)
        add(dist2(P, g.pos) - g.radius, 4.2, 'giant', `Wake ${g.def.name}`, () => this.askWake(g));
    if (!this.save.flags.gate && !this.gate)
      add(
        Math.hypot(P.x - SPOTS.gate[0], P.z - SPOTS.gate[1] - 1.4),
        3.4,
        'gate',
        'Look at the thorns',
        () => G.hud.hint('Still green, and far too tough to chew. Free Treadle and Mordant first'),
      );
    const found = G.finds.near(P);
    if (found) L.push(found);
    L.sort((a, b) => a[0] - b[0]);
    return L[0]?.[1] || null;
  }
  async askWake(g) {
    if (this.out < g.def.want * 0.6) {
      this.G.hud.hint(`${g.def.name} is huge. Come back with about ${g.def.want} kinlings`);
      this.G.audio.play('no');
      if ((this.asked = (this.asked || 0) + 1) < 2) return; // ask twice and it is your choice
    }
    this.asked = 0;
    this.wake(g);
  }
  async talkElder() {
    const G = this.G;
    if (G.busyTalk) return;
    G.busyTalk = G.frozen = true;
    G.faceNpc(G.elder);
    try {
      if (!this.squads.length) {
        await G.hud.say(ELDER, INTRO(settings.name), G.elder);
        const id = await G.hud.chooseStarter(STARTERS);
        this.setOutWith(id);
        await G.hud.say(ELDER, AFTER(`${SPECIES[id].name}s`), G.elder);
        this.tip('move');
        this.tip('throw');
      } else await G.hud.say(ELDER, TALK[this.step.id] || TALK.free, G.elder);
    } finally {
      G.frozen = G.busyTalk = false;
    }
  }
  /* the first squad */
  setOutWith(id) {
    const G = this.G,
      s = this.squadFor(speciesGene(id), 1),
      show = G.starters?.find(q => q.id === id);
    s.fresh = false;
    this.save.first = id;
    this.pick = s;
    for (let i = 0; i < ARMY.start; i++)
      this.waiting.push({ s, from: show ? [show.x, show.z] : null, t: 0.1 + i * 0.09 });
    G.starterShow(false);
    this.layAll();
    G.audio.play('bound');
    this.store();
  }
  async talkFolk(n, i) {
    const G = this.G;
    if (G.busyTalk) return;
    G.busyTalk = G.frozen = true;
    G.faceNpc(n);
    try {
      await G.hud.say(WEAVERS[i].name, this.save.flags.freed ? WEAVERS[i].late : FOLK[i], n);
    } finally {
      G.frozen = G.busyTalk = false;
    }
  }

  /* ---------- the path ---------- */
  get step() {
    return STEPS[Math.min(this.save.step, STEPS.length - 1)];
  }
  goalText() {
    return this.step.goal(this);
  }
  goalAt() {
    return this.step.at(this);
  }
  objective() {
    let moved = false;
    while (this.step.done(this)) {
      this.save.step++;
      moved = true;
    }
    const t = this.goalText();
    if (t !== this.lastGoal || moved) {
      this.lastGoal = t;
      this.G.hud.objective(moved && this.G.time > 2);
    }
  }
  tip(id) {
    this.G.tip(id);
  }
  teach() {
    const G = this.G,
      P = G.player.pos;
    if (G.frozen || !this.squads.length) return;
    if (this.aim.tg?.isCocoon) this.tip(this.aim.tg.isNotion ? 'notion' : 'throw');
    const w = G.nearestFoe(P, 9);
    if (w && !w.isKnot) this.tip('wild');
    if (this.cocoons.some(c => c.hands.size && dist2(c.pos, P) < 9)) this.tip('carry');
    if (
      this.save.stats.calmed &&
      this.list.filter(k => ['fight', 'cling', 'carry'].includes(k.state)).length > 2
    )
      this.tip('horn');
    if (!this.out && this.resting) this.tip('empty');
    if (this.save.stats.carried > 1) this.tip('ring');
  }

  /* ---------- saving ---------- */
  pack() {
    const s = this.save;
    for (const q of this.squads) q.kin.walk = q.out + this.waiting.filter(w => w.s === q).length;
    s.giants = Object.fromEntries(this.giants.map(g => [g.def.id, g.state()]));
    s.loose = this.cocoons
      .filter(c => !c.id && !c.home && !c.gene.gen && !c.isNotion)
      .slice(0, 10)
      .map(c => [
        c.gene.species[0],
        c.level,
        c.give,
        c.need,
        Math.round(c.pos.x * 10) / 10,
        Math.round(c.pos.z * 10) / 10,
      ]);
  }
  store() {
    this.G.store();
  }

  /* ============================== the ring menu ============================== */
  rings() {
    return this.G.hud.army.rings();
  }

  /* ============================== each step ============================== */
  /* a round crowd that trails behind you like a cloak */
  arrange() {
    const P = this.G.player.pos,
      L = this.list.filter(k => k.state === 'follow'),
      A = this.anchor,
      room =
        ARMY.crowd * (0.72 + 0.4 * (L.reduce((n, k) => n + k.squad.scale, 0) / (L.length || 1))),
      R = room * Math.sqrt(L.length),
      dx = P.x - A.x,
      dz = P.z - A.z,
      d = Math.hypot(dx, dz),
      want = ARMY.leash + R * 0.85;
    if (d > want) {
      A.x += (dx / d) * (d - want);
      A.z += (dz / d) * (d - want);
    }
    this.G.world.confine(A, 0.6);
    L.forEach((k, i) => {
      const r = room * Math.sqrt(i + 0.35),
        a = i * 2.4;
      k.sx = A.x + Math.cos(a) * r;
      k.sz = A.z + Math.sin(a) * r;
    });
  }
  update(dt) {
    const G = this.G,
      P = G.player;
    this.chargeT -= dt;
    this.hatch(dt);
    this.grow(dt);
    this.blow(dt);
    this.findAim();
    if (this.holding && (this.throwT -= dt) <= 0) {
      this.throwOne();
      this.throwT = ARMY.throwEvery / (1 + G.perk('throwRate'));
    }
    this.arrange();
    this.wits();
    for (const k of [...this.list]) {
      k.update(dt);
      if (k.state === 'ball') {
        if (k.t > 0.6 && dist2(k.pos, P.pos) < 1.3 && !P.down) k.rewind();
        else if (k.t > ARMY.ball) this.drift(k);
      }
    }
    elbowRoom(this.list, P.pos, dt);
    for (const c of [...this.cocoons]) {
      c.update(dt);
      if (c.strength < c.need && dist2(c.pos, P.pos) < 20)
        beckon(G, c.mesh.position, c.isNotion ? 0xffd98a : ELEMENTS[c.el].glow, dt);
    }
    for (const g of this.giants) g.update(dt);
    if (this.gate) this.gate.reactT -= dt;
    // you mend slowly when nothing is hunting you
    if (!G.fighting && !P.down && P.hp < P.maxHp)
      P.hp = Math.min(P.maxHp, P.hp + P.maxHp * ARMY.regen * dt);
    if (this.driftT > 0 && (this.driftT -= dt) <= 0) {
      G.hud.toast(`${this.driftN} drifted home to the Loom`);
      this.driftN = 0;
    }
    this.drawAim();
    if ((this.stepT -= dt) <= 0) {
      this.stepT = 0.5;
      this.objective();
    }
  }
  /* once a frame, after everyone has moved */
  draw() {
    this.crowd.begin();
    this.yarn.begin();
    this.shapes.begin();
    const G = this.G,
      eye = G.camera.position,
      P = G.player.pos;
    let real = G.trueShadows && !G.thrifty ? ARMY.shadows : 0;
    const soft = [];
    for (const k of this.list) {
      if (real > 0 && k.pos.y < P.y + 1 && k.state !== 'fly' && dist2(k.pos, P) < 6) {
        k.draw(eye, false);
        real--;
      } else soft.push(k);
    }
    this.crowd.rest();
    for (const k of soft) k.draw(eye, true);
    for (const k of this.list) {
      if (k.state !== 'ball') continue;
      const p = k.pos,
        low = k.t > ARMY.ball - 6 && Math.sin(k.t * 14) > 0.2;
      this.yarn.put(
        p.x,
        p.y + 0.22,
        p.z,
        k.t * k.vx,
        k.yaw,
        k.t * k.vz,
        Math.min(1, k.gone * 1.3) * (low ? 0.8 : 1),
        ELEMENTS[k.squad.el].color,
        low ? 1.5 : 1.05,
      );
    }
    for (const g of this.giants) g.draw(this.shapes);
    this.crowd.end();
    this.yarn.end();
    this.shapes.end();
  }
}
