// GAME — the director. Holds the skein, the wild kin and the quest, and runs one step of time.
import * as THREE from '../three.js';
import * as C from '../config.js';
import { World } from '../world/world.js';
import { ZONES, SPOTS } from '../world/layout.js';
import { groundHeight } from '../world/ground.js';
import { Shade } from './shade.js';
import { FX, MARK } from './fx.js';
import { Fight } from './fight.js';
import { Player, Bind, Cam } from './player.js';
import { Companion, Wild, Nests, Warden } from './minds.js';
import { Human } from '../kin/human.js';
import { bodyFor, isReady } from '../kin/kinmesh.js';
import {
  wildKin,
  makeKin,
  weave,
  pairSeed,
  elementOf,
  stageOf,
  xpNeed,
  scaleOf,
  GROWTH,
  newId,
} from '../kin/genome.js';
import { beats, threadsOf } from '../kin/elements.js';
import { SPECIES } from '../kin/species.js';
import {
  QUESTS,
  Q,
  INTRO,
  AFTER_CHOICE,
  ELDER,
  ELDER_TALK,
  WEAVERS,
  GATE_NO,
  GATE_YOUNG,
  TIPS,
  STARTERS,
} from './story.js';
import { settings, newSave, storeGame, storeArmy } from '../core/save.js';
import { Army } from '../army/army.js';
import { input } from '../core/input.js';
import { clamp, damp, rand, pick, TAU, dist2, angleTo } from '../core/util.js';

export class Game {
  constructor(scene, camera, audio) {
    this.C = C;
    this.scene = scene;
    this.camera = camera;
    this.audio = audio;
    this.hud = null;
    this.save = newSave();
    this.skein = [];
    this.wilds = [];
    this.boss = null;
    this.army = null; // only in Giants mode, see army/army.js
    this.npcs = [];
    this.lock = null;
    this.paused = true;
    this.frozen = false;
    this.guide = null;
    this.time = 0;
    this.slow = 0;
    this.slowK = 1;
    this.stopT = 0;
    this.stopK = 0;
    this.fighting = false;
    this.calmT = 9;
    this.zoneName = null;
    this.bossFight = false;
    this.rallyT = 0;
    this.saveT = 0;
    this.near = null;
    this.tipQ = [];
    this.nestsOff = false;
    this.motes = [];
    this.dying = [];
    this.thrifty = false; // set when the phone is struggling: fewer true shadows
  }
  get trueShadows() {
    return this.world.sun.castShadow;
  }
  async build(quality, progress) {
    this.world = new World(this.scene, quality);
    await this.world.build(progress);
    this.fx = new FX(this.scene);
    this.shade = new Shade(this.scene, 128);
    this.fight = new Fight(this);
    this.player = new Player(this);
    this.bind = new Bind(this);
    this.cam = new Cam(this, this.camera);
    this.nests = new Nests(this);
    const V = (o, [x, z], yaw) => {
      const h = new Human(o);
      h.group.position.set(x, groundHeight(x, z), z);
      h.group.rotation.y = yaw;
      h.yaw = yaw;
      this.scene.add(h.group);
      this.world.blockers.add(x, z, 0.4);
      return h;
    };
    this.elder = V(
      {
        elder: true,
        cane: true,
        hood: false,
        hair: 0xe4ded2,
        skin: 0xc98f6b,
        cloak: 0x7a4a8c,
        hem: 0xf2c14e,
        scarf: 0xf2c14e,
        tunic: 0x9fb08a,
        trousers: 0x6b5a4a,
        capeLen: 0.5,
      },
      SPOTS.elder,
      0.6,
    );
    this.tamsin = V(
      {
        hood: false,
        noStaff: true,
        hair: 0xb4552e,
        skin: 0xf0c3a0,
        cloak: 0x6f9a63,
        hem: 0xf4e6c2,
        scarf: 0x6f9a63,
        tunic: 0xf2d9a0,
        trousers: 0x7a4038,
        capeLen: 0,
      },
      SPOTS.weaverA,
      -1.0,
    );
    this.corrow = V(
      {
        hood: false,
        noStaff: true,
        beard: true,
        hair: 0x2e2630,
        skin: 0x9a6648,
        cloak: 0x37509a,
        hem: 0xe8e0cf,
        scarf: 0xc8452f,
        tunic: 0x7e8fb8,
        trousers: 0x3e3a4e,
        capeLen: 0.45,
      },
      SPOTS.weaverB,
      1.2,
    );
    this.npcs = [this.elder, this.tamsin, this.corrow];
  }

  /* ============================== starting and saving ============================== */
  start(save) {
    this.clearField();
    this.save = save;
    this.time = 0;
    const s = save,
      W = this.world;
    this.quest = s.quest;
    for (const i of s.lit) W.lightShrine(i, true);
    if (s.flags.gate) W.openGate(true);
    if (s.flags.freed) W.releaseColor(true);
    this.player.setLevel(s.level, true);
    if (s.hp) this.player.hp = Math.min(this.player.maxHp, Math.max(20, s.hp));
    this.player.down = false;
    this.player.rig.pose = null;
    const p = s.pos || SPOTS.start;
    this.place(p[0], p[1], s.yaw ?? Math.PI);
    this.syncSkein();
    this.boss = null;
    this.paused = false;
    this.frozen = false;
    this.audio.mode = 'calm';
    if (s.giantsMode) {
      this.army = new Army(this, s);
      this.hud.enterArmy(this.army);
      this.army.muster();
    } else if (s.quest >= Q.gate || s.flags.freed) this.makeBoss();
    this.hud.refresh();
    this.hud.objective();
    this.starterShow(this.army ? !s.squads.length : s.quest === Q.choose);
  }
  place(x, z, yaw) {
    const P = this.player;
    P.pos.set(x, groundHeight(x, z), z);
    P.yaw = yaw;
    P.vx = P.vz = P.kx = P.kz = 0;
    this.cam.yaw = yaw;
    this.cam.pitch = this.save.giantsMode ? C.CAMERA.armyPitch : C.CAMERA.pitch;
    this.cam.snap();
    this.world.update(0.001, this.camera, P.pos);
    this.world.settle(this.camera, P.pos);
    for (const c of this.skein) c.jump();
    this.army?.gather();
    this.lock = null;
  }
  clearField() {
    this.fight?.clear();
    this.fx?.clear();
    this.bind?.drop('gone');
    for (const w of this.wilds) w.dispose();
    this.wilds = [];
    for (const c of this.skein) c.dispose();
    this.skein = [];
    for (const d of this.dying) d.km.dispose();
    this.dying = [];
    if (this.boss) {
      this.boss.dispose();
      this.boss = null;
    }
    if (this.army) {
      this.hud.leaveArmy();
      this.army.dispose();
      this.army = null;
    }
    this.motes = [];
    this.tipQ = [];
    this.hud?.wipe();
    this.bossFight = false;
    this.nestsOff = false;
    for (const k in this.nests?.z || {}) {
      this.nests.z[k].out = [];
      this.nests.z[k].first = true;
    }
  }
  store() {
    const s = this.save,
      P = this.player;
    if (this.army ? !s.squads.length : !s.kin.length) return; // nothing worth keeping yet
    this.army?.pack();
    s.hp = Math.round(P.hp);
    if (!this.bossFight && !P.down && !this.frozen && P.pos.z > -60) {
      s.pos = [Math.round(P.pos.x * 10) / 10, Math.round(P.pos.z * 10) / 10];
      s.yaw = Math.round(P.yaw * 100) / 100;
    }
    s.quest = this.quest;
    for (const c of this.skein)
      c.kin.hurt = c.away ? 0.5 : Math.round((c.hp / c.maxHp) * 100) / 100;
    if (!(this.army ? storeArmy(s) : storeGame(s)) && !this.cannotSave) {
      this.cannotSave = true; // say it once
      this.hud.toast('Could not save. Is this phone out of space?');
    }
  }
  get slots() {
    return this.save.flags.freed ? C.COMPANION.slotsAfterWarden : C.COMPANION.slots;
  }
  /* make the kin at your heels match the saved list */
  syncSkein() {
    const want = this.save.skein
      .map(id => this.save.kin.find(k => k.id === id))
      .filter(Boolean)
      .slice(0, this.slots);
    this.save.skein = want.map(k => k.id);
    for (const c of this.skein) if (!want.includes(c.kin)) c.dispose();
    this.skein = want.map((k, i) => {
      let c = this.skein.find(q => q.kin === k && !q.gone);
      if (!c) {
        const a = this.player.yaw + Math.PI + (i - 1) * 0.9;
        c = new Companion(
          this,
          k,
          i,
          this.player.pos.x + Math.sin(a) * 2,
          this.player.pos.z + Math.cos(a) * 2,
        );
        c.hp = c.maxHp * (k.hurt ?? 1);
      }
      c.slot = i;
      return c;
    });
    this.hud.skein();
  }

  /* ============================== finding things ============================== */
  foesOf(team) {
    if (this.army)
      return team === 'ally'
        ? this._f1 || (this._f1 = [...this.wilds, ...this.army.foes()])
        : this._f2 || (this._f2 = [this.player, ...this.army.friends()]);
    if (team === 'ally')
      return this.boss && this.boss.awake
        ? this._f1 || (this._f1 = [...this.wilds, this.boss])
        : this.wilds;
    return this._f2 || (this._f2 = [this.player, ...this.skein.filter(c => !c.away)]);
  }
  nearestFoe(p, r) {
    let b = null,
      bd = r;
    for (const f of this.foesOf('ally')) {
      if (!f.alive || f.safe > 0) continue;
      const d = dist2(p, f.pos) - (f.angry ? 2 : 0);
      if (d < bd) {
        bd = d;
        b = f;
      }
    }
    return b;
  }
  nearWild() {
    let b = null,
      bd = 60;
    for (const w of this.wilds) {
      const d = dist2(w.pos, this.player.pos);
      if (w.alive && d < bd) {
        bd = d;
        b = w;
      }
    }
    return b && [b.pos.x, b.pos.z];
  }
  /* who a swing should go for: locked foe first, then whoever is closest to where you are pointing */
  aim(r) {
    const P = this.player,
      want = Math.hypot(input.x, input.y) > 0.3 ? this.cam.dirOf(input.x, input.y) : P.yaw;
    if (this.lock?.alive && dist2(P.pos, this.lock.pos) < r + 1.5) return this.lock;
    let b = null,
      bs = 1e9;
    for (const f of this.foesOf('ally')) {
      if (!f.alive || f.safe > 0) continue;
      const d = dist2(P.pos, f.pos) - f.radius;
      if (d > r) continue;
      const s =
        d +
        Math.abs(
          Math.atan2(
            Math.sin(angleTo(P.pos, f.pos) - want),
            Math.cos(angleTo(P.pos, f.pos) - want),
          ),
        ) *
          1.3 -
        (f.angry ? 0.5 : 0);
      if (s < bs) {
        bs = s;
        b = f;
      }
    }
    return b;
  }
  skeinHas(t) {
    return this.skein.some(c => !c.away && c.kin.gene.traits.includes(t));
  }

  /* ============================== feel ============================== */
  hitStop(t, shake = 0) {
    this.stopT = Math.max(this.stopT, t);
    if (shake) this.cam.kick(shake * 0.55);
  }
  slowMo(k, t) {
    this.slowK = k;
    this.slow = t;
  }
  shake(v, at) {
    this.cam.kick(v * (at ? clamp(1.3 - dist2(at, this.player.pos) / 18, 0, 1) : 1));
  }
  haptic(p) {
    if (settings.haptics && navigator.vibrate)
      try {
        navigator.vibrate(p);
      } catch {
        /* not supported */
      }
  }
  perfectDodge(src) {
    const P = this.player;
    if (P.bonus > 0) return;
    P.bonus = 2.6;
    this.slowMo(C.PLAYER.perfect.slow, C.PLAYER.perfect.time);
    for (const c of this.skein) c.cd = Math.max(0, c.cd - C.PLAYER.perfect.cooldownBack);
    this.hud.shout('Perfect', P.center().clone(), '#CFE6FF');
    this.audio.play('perfect');
    this.haptic([10, 20, 10]);
    this.fx.marks.add(MARK.heal, P.pos.x, P.pos.z, 1.8, 0xbfd8ff, 0.6);
    this.tell('perfect');
    void src;
  }
  healPlayer(f) {
    const P = this.player;
    if (P.down) return;
    P.hp = Math.min(P.maxHp, P.hp + P.maxHp * f);
    this.fx.heal(P.pos, 7);
    this.audio.play('mote');
  }
  healAll(f) {
    this.healPlayer(f);
    for (const c of this.skein)
      if (!c.away) {
        c.hp = Math.min(c.maxHp, c.hp + c.maxHp * f);
        this.fx.heal(c.pos, 4);
      }
  }

  /* ============================== wild kin ============================== */
  addWild(id, level, home, x, z, o) {
    const w = new Wild(this, wildKin(id, Math.max(1, level)), home, x, z, o);
    this.wilds.push(w);
    this._f1 = null;
    this.save.met[id] ||= 1;
    return w;
  }
  wildBonus() {
    return this.save.flags.freed ? 4 : 0;
  }
  /* early on, the first glade sends something your first kin is not weak to */
  starterFoe() {
    const el = this.skein[0] ? threadsOf(this.skein[0].element)[0] : 'ember',
      bad = Object.keys(beats).find(k => beats[k] === el);
    return pick(
      ['zephare', 'rillet', 'cobblet', 'brandle'].filter(s => {
        const m = Object.keys(SPECIES[s].mix)[0];
        return m !== bad && m !== el;
      }),
    );
  }
  lockOn(t) {
    this.lock = t;
    if (t) {
      if (!this.ring || !this.ring.on)
        this.ring = this.fx.marks.add(MARK.target, t.pos.x, t.pos.z, t.radius + 0.62, 0xffe3a0, 1, {
          follow: t.pos,
          hold: true,
          a: 0.95,
        });
      else {
        Object.assign(this.ring, { follow: t.pos, r: t.radius + 0.62 });
        this.ring.m.uniforms.uShape.value.w = this.ring.r;
        this.ring.x = 1e9;
      }
    } else if (this.ring) {
      this.fx.marks.end(this.ring);
      this.ring = null;
    }
  }
  /* a wild kin whose strength runs out unravels into light and slips away unharmed */
  felled(t, src) {
    if (t.isPlayer) return; // Player.hurt has already seen to it
    if (t.isKnot || t.isGate) {
      this._f1 = null;
      return this.army.felled(t);
    }
    if (t.team === 'ally') {
      t.fallAsleep();
      return;
    }
    if (t.isBoss) {
      t.hp = 1;
      t.onHurt();
      return;
    }
    if (t.dead) return;
    t.dead = true;
    if (this.bind.tg === t) this.bind.drop('gone');
    t.unwarn();
    t.safe = 9;
    if (this.lock === t) this.lockOn(null);
    this.wilds = this.wilds.filter(w => w !== t);
    this._f1 = null;
    t.gone = true;
    this.dying.push({ km: t.km, rig: t.rig, t: 0 });
    const c = t.center().clone();
    this.fx.silk(c, 24, 3, 0);
    this.fx.burst(c, t.element, 10, 0.9);
    this.audio.play('thump', { at: c });
    this.audio.cry(t, 0.6);
    this.hitStop(0.05, 0.14);
    this.save.stats.calmed++;
    if (this.army) return this.army.calmed(t, c);
    this.gainXp(C.WILD.xp + C.WILD.xpPerLevel * t.kin.level, c);
    if (Math.random() < C.WILD.silkChance && this.save.spools < C.PLAYER.spools)
      this.dropMote('silk', c);
    for (let i = 0; i < 3; i++)
      if (Math.random() < C.WILD.moteChance && this.player.hp < this.player.maxHp)
        this.dropMote('heal', c);
    if (this.quest === Q.calm) this.advance(Q.bind);
    this.hud.refresh();
    void src;
  }
  dropMote(kind, c) {
    const a = rand(0, TAU);
    this.motes.push({
      kind,
      p: c.clone(),
      vx: Math.cos(a) * 2.6,
      vz: Math.sin(a) * 2.6,
      vy: 4.4,
      t: 0,
    });
  }
  updateMotes(dt) {
    const P = this.player.center();
    for (let i = this.motes.length - 1; i >= 0; i--) {
      const m = this.motes[i];
      m.t += dt;
      if (m.t < 0.7) {
        m.vy -= 13 * dt;
        m.p.x += m.vx * dt;
        m.p.z += m.vz * dt;
        m.p.y = Math.max(groundHeight(m.p.x, m.p.z) + 0.2, m.p.y + m.vy * dt);
      } else {
        const d = m.p.distanceTo(P);
        if (d < 0.6) {
          this.motes.splice(i, 1);
          if (m.kind === 'silk') {
            this.save.spools = Math.min(C.PLAYER.spools, this.save.spools + 1);
            this.audio.play('mote');
            this.hud.refresh();
          } else {
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * 0.06);
            this.fx.heal(this.player.pos, 3);
            this.audio.play('mote');
          }
          continue;
        }
        if (d < 7 || m.t > 5) m.p.lerp(P, Math.min(1, dt * (3 + m.t)));
        if (m.t > 14) {
          this.motes.splice(i, 1);
          continue;
        }
      }
      const col = m.kind === 'silk' ? 0xffe09a : 0x9ff7b0;
      this.fx.mote(m.p, col, 0.5, 0.08);
      if (Math.random() < dt * 20) this.fx.mote(m.p, 0xffffff, 0.2, 0.4);
    }
  }

  /* ---------- a kin remembers itself ---------- */
  captured(t, cocoon) {
    this.wilds = this.wilds.filter(w => w !== t);
    this._f1 = null;
    t.unwarn();
    t.safe = 99;
    if (this.lock === t) this.lockOn(null);
    const s = this.save,
      P = this.player,
      kin = makeKin(t.kin.gene, t.kin.level);
    s.met[t.kin.gene.species[0] + '!'] = 1;
    s.kin.push(kin);
    s.stats.bound++;
    const joins = s.skein.length < this.slots;
    if (joins) s.skein.push(kin.id);
    this.audio.play('bound', { at: t.pos });
    this.haptic([15, 30, 15, 30, 40]);
    this.slowMo(0.45, 0.6);
    this.fx.silk(t.center(), 40, 4, 0);
    const from = t.center().clone(),
      base = cocoon.scale.clone(),
      u = cocoon.material.uniforms;
    u.uWrap.value = 1;
    let spun = 0;
    this.fight.add((dt, a) => {
      u.uSolid.value = clamp(a / 0.35);
      t.km.group.visible = a < 0.3;
      spun += dt * (6 + a * 22);
      cocoon.rotation.y = spun;
      const k = clamp((a - 0.45) / 0.35),
        g = clamp((a - 0.75) / 0.55);
      u.uGlow.value = k;
      cocoon.scale.copy(base).multiplyScalar(1 - k * 0.78);
      const hand = P.h.staffPoint(0.92);
      cocoon.position.lerpVectors(from, hand, g * g);
      cocoon.position.y += Math.sin(g * Math.PI) * 1.4;
      if (Math.random() < 0.7) this.fx.mote(cocoon.position, 0xfff0c4, 0.7, 0.3);
      if (a < 1.3) return true;
      cocoon.visible = false;
      t.dispose();
      this.fx.silk(hand, 18, 2.4, 0);
      this.audio.play('heal');
      if (joins) this.syncSkein();
      const c = this.skein.find(q => q.kin === kin);
      if (c) {
        c.jump();
        this.fight.later(0.7, () => {
          if (!c.gone) {
            c.rig.play('cheer', 1.2);
            this.audio.cry(c, 1);
          }
        });
      }
      this.hud.caught(kin, joins);
      this.gainXp((C.WILD.xp + C.WILD.xpPerLevel * kin.level) * C.BIND.xp, hand);
      if (this.quest === Q.bind || this.quest === Q.calm) this.advance(Q.gather);
      if (this.quest === Q.gather) {
        if (['ember', 'tide'].includes(t.home)) this.advance(Q.weave);
        else this.hud.objective();
      }
      this.hud.refresh();
      this.store();
      return false;
    });
    P.rig.play('cheer', 1.3);
    this.tell('captured');
  }

  /* ============================== growing ============================== */
  gainXp(n, at) {
    n = Math.round(n);
    const s = this.save;
    this.hud.xp(n, at);
    s.xp += n;
    while (s.level < GROWTH.maxLevel && s.xp >= xpNeed(s.level) * 1.5) {
      s.xp -= Math.round(xpNeed(s.level) * 1.5);
      s.level++;
      this.player.setLevel(s.level);
      this.player.hp = this.player.maxHp;
      this.fx.heal(this.player.pos, 16);
      this.audio.play('level');
      this.hud.toast(`You reached level ${s.level}`);
    }
    for (const k of s.kin) this.kinXp(k, s.skein.includes(k.id) ? n : n * C.WILD.benchXp);
    this.hud.skein();
    this.checkHybrid();
  }
  kinXp(k, n) {
    k.xp = Math.round(k.xp + n);
    const c = this.skein.find(q => q.kin === k);
    let up = false;
    const st = stageOf(k.level);
    while (k.level < GROWTH.maxLevel && k.xp >= xpNeed(k.level)) {
      k.xp -= xpNeed(k.level);
      k.level++;
      up = true;
    }
    if (!up) return;
    if (c) {
      c.refresh();
      c.hp = Math.min(c.maxHp, c.hp + c.maxHp * 0.35);
      c.scale = scaleOf(k);
      c.km.group.scale.setScalar(c.scale);
      if (!c.away) {
        this.fx.heal(c.pos, 8);
        this.hud.shout(`Level ${k.level}`, c.head().clone(), '#CFF7B0');
      }
      this.audio.play('level');
    }
    if (stageOf(k.level) !== st) {
      if (c) this.evolve(c);
      else k.grewQuietly = true;
    }
  }
  /* a new growth stage: flash, re-sculpt, show off */
  evolve(c) {
    const st = stageOf(c.kin.level);
    c.busy = 1.6;
    this.audio.play('grow', { at: c.pos });
    let done = false;
    this.fight.add((dt, t) => {
      if (c.gone) return false;
      const u = c.km.u;
      u.uFlashCol.value.set(0xfff6da);
      u.uFlash.value = t < 0.7 ? t / 0.7 : Math.max(0, 1 - (t - 0.8) / 0.5);
      if (Math.random() < 0.6) this.fx.silk(c.pos, 2, 1.4, 0.4);
      if (!done && t > 0.7) {
        done = true;
        c.stage = st;
        c.setBody();
        c.km.u.uFlashCol.value.set(0xfff6da);
        c.km.u.uFlash.value = 1;
        this.fx.marks.add(MARK.wave, c.pos.x, c.pos.z, 3, 0xffe0a0, 0.5);
        this.fx.silk(c.pos, 34, 4, 0.5);
        c.rig.play('cheer', 1.2);
        this.hud.grew(c.kin, st);
      }
      if (t > 1.35) {
        c.km.u.uFlash.value = 0;
        c.km.u.uFlashCol.value.set(0xffffff);
        return false;
      }
      return true;
    });
  }

  /* ============================== the Loom ============================== */
  /* both parents are used up; the child takes their place in the skein if either was in it */
  weaveKin(body, spirit) {
    const s = this.save,
      child = weave(body, spirit, pairSeed(body, spirit));
    child.id = newId();
    const slots = [body.id, spirit.id]
      .map(id => s.skein.indexOf(id))
      .filter(i => i >= 0)
      .sort((a, b) => a - b);
    s.kin = s.kin.filter(k => k !== body && k !== spirit);
    s.skein = s.skein.filter(id => id !== body.id && id !== spirit.id);
    s.kin.push(child);
    if (slots.length || s.skein.length < this.slots)
      s.skein.splice(
        slots.length ? Math.min(slots[0], s.skein.length) : s.skein.length,
        0,
        child.id,
      );
    s.stats.woven++;
    const el = elementOf(child),
      isNew = !s.blends[el];
    s.blends[el] = (s.blends[el] || 0) + 1;
    this.syncSkein();
    this.checkHybrid();
    this.store();
    return { child, isNew };
  }

  /* the two-natured kin walking with you (the most grown one) */
  hybrid() {
    return (
      this.save.skein
        .map(id => this.save.kin.find(k => k.id === id))
        .filter(k => k && threadsOf(elementOf(k)).length > 1)
        .sort((a, b) => b.level - a.level)[0] || null
    );
  }
  checkHybrid() {
    const h = this.hybrid(),
      any = this.save.kin.some(k => threadsOf(elementOf(k)).length > 1);
    if (any && this.quest >= Q.bind && this.quest <= Q.weave) this.advance(Q.raise);
    if (h && this.quest === Q.raise) {
      if (stageOf(h.level) >= 2) this.advance(Q.gate);
      else this.hud.objective();
    }
  }

  /* bring a kin from the Loom to your side. place = whose spot it takes, if there is no free one */
  walkWith(id, place) {
    const s = this.save.skein;
    if (s.includes(id)) return;
    if (place != null) s[place] = id;
    else if (s.length < this.slots) s.push(id);
    else return;
    this.syncSkein();
    this.store();
    const c = this.skein.find(q => q.kin.id === id);
    c.jump();
    this.audio.play('threadOut', { at: c.pos });
    this.audio.cry(c, 0.9);
    c.rig.play('cheer', 1);
  }
  /* how your skein behaves on its own: 'free', 'close' or 'hold' */
  setStance(id) {
    this.save.stance = id;
    this.audio.play('open');
    this.hud.hint(
      {
        free: 'Your kin fight freely',
        close: 'Your kin stay close to you',
        hold: 'Your kin hold back until you call',
      }[id],
    );
    this.store();
  }

  /* ============================== quest and tips ============================== */
  /* what to do next, in words and as a place on the map */
  goalText() {
    if (this.army) return this.army.goalText();
    const g = QUESTS[this.quest].goal;
    return typeof g === 'function' ? g(this) : g;
  }
  goalAt() {
    if (this.army) return this.army.goalAt();
    return QUESTS[this.quest].at?.(this) || null;
  }
  advance(n) {
    if (n <= this.quest) return;
    this.quest = n;
    this.hud.objective(true);
    if (n >= Q.gate && !this.boss) this.makeBoss();
    this.starterShow(false);
    this.store();
  }
  tell(ev, data) {
    const F = this.save.flags,
      tip = {
        bindStart: 'bind',
        dazed: 'dazed',
        reaction: 'reaction',
        perfect: 'perfect',
        snap: 'snap',
        pull: 'pull',
      }[ev];
    if (ev === 'reaction') this.save.blends['~' + data] = 1;
    if (tip) this.tip(tip);
    void F;
  }
  tip(id) {
    if (this.army) return this.army.tip(id);
    const F = this.save.flags,
      k = 'tip_' + id;
    if (F[k] || !TIPS[id]) return;
    F[k] = 1;
    this.tipQ.push(typeof TIPS[id] === 'function' ? TIPS[id]() : TIPS[id]);
  }

  /* ============================== places and people ============================== */
  findNear() {
    if (this.army) return this.army.findNear();
    const P = this.player.pos,
      W = this.world;
    if (this.fighting || this.frozen || this.bossFight || this.player.down) return null;
    const L = [];
    const e = dist2(P, this.elder.group.position);
    if (e < 2.6) L.push([e, { icon: 'talk', text: 'Talk', do: () => this.talkElder() }]);
    [
      [this.tamsin, 0],
      [this.corrow, 1],
    ].forEach(([n, i]) => {
      const d = dist2(P, n.group.position);
      if (d < 2.4) L.push([d, { icon: 'talk', text: 'Talk', do: () => this.talkWeaver(n, i) }]);
    });
    const l = Math.hypot(P.x - SPOTS.loom[0], (P.z - SPOTS.loom[1] - 1.6) * 0.8);
    if (l < 3.4 && this.quest > Q.bind)
      L.push([l + 0.5, { icon: 'loom', text: 'Weave', do: () => this.hud.openLoom() }]);
    const sp = Math.hypot(P.x - SPOTS.spring[0], P.z - SPOTS.spring[1]);
    if (sp < 3.2) L.push([sp, { icon: 'rest', text: 'Rest', do: () => this.rest(-1) }]);
    W.shrines.forEach((s, i) => {
      const d = Math.hypot(P.x - s.x, P.z - s.z);
      if (d < 2.6)
        L.push([
          d,
          {
            icon: s.lit ? 'rest' : 'light',
            text: s.lit ? 'Rest' : 'Light the lantern',
            do: () => this.rest(i),
          },
        ]);
    });
    if (!this.save.flags.gate) {
      const d = Math.hypot(P.x - SPOTS.gate[0], P.z - SPOTS.gate[1] - 1.4);
      if (d < 3.6)
        L.push([d, { icon: 'gate', text: 'Touch the thorns', do: () => this.tryGate() }]);
    }
    if (this.boss?.freedNow && dist2(P, this.boss.pos) < 5)
      L.push([2, { icon: 'talk', text: 'Bow', do: () => this.bowWarden() }]);
    L.sort((a, b) => a[0] - b[0]);
    return L[0]?.[1] || null;
  }
  faceNpc(n) {
    const P = this.player;
    n.yaw = angleTo(n.group.position, P.pos);
    P.yaw = angleTo(P.pos, n.group.position);
  }
  async talkElder() {
    if (this.busyTalk) return;
    this.busyTalk = true;
    this.faceNpc(this.elder);
    this.frozen = true;
    try {
      if (this.quest === Q.choose) {
        await this.hud.say(ELDER, INTRO(settings.name), this.elder);
        const id = await this.hud.chooseStarter(STARTERS);
        this.pickStarter(id);
        await this.hud.say(ELDER, AFTER_CHOICE(settings.name, SPECIES[id].name), this.elder);
        this.advance(Q.walk);
        this.tip('move');
      } else
        await this.hud.say(ELDER, ELDER_TALK[QUESTS[this.quest].id] || ELDER_TALK.free, this.elder);
    } finally {
      this.frozen = false;
      this.busyTalk = false;
    }
  }
  pickStarter(id) {
    const k = wildKin(id, 2);
    this.save.kin.push(k);
    this.save.skein.push(k.id);
    this.save.met[id + '!'] = 1;
    const show = this.starters?.find(s => s.id === id);
    if (show) {
      this.player.yaw = angleTo(this.player.pos, show.km.group.position);
    }
    this.starterShow(false);
    this.syncSkein();
    const c = this.skein[0];
    if (show) c.jump(show.x, show.z);
    this.fight.later(0.6, () => {
      c.rig.play('cheer', 1.2);
      this.audio.cry(c, 1);
    });
    this.audio.play('bound');
    this.store();
  }
  /* the four hopefuls sitting by the Loom at the very beginning */
  starterShow(on) {
    if (!on) {
      for (const s of this.starters || []) {
        this.fx.silk(s.km.group.position, 14, 2);
        s.km.dispose();
      }
      this.starters = null;
      return;
    }
    if (this.starters) return;
    this.starters = STARTERS.map((id, i) => {
      const a = -0.62 + i * 0.41,
        x = SPOTS.loom[0] + Math.sin(a) * 6.4,
        z = SPOTS.loom[1] + Math.cos(a) * 5.4,
        k = wildKin(id, 2),
        c = new Companion(this, k, 1, x, z);
      c.pos.set(x, groundHeight(x, z), z);
      c.yaw = a * 0.5;
      c.appear = 1;
      c.km.u.uGone.value = 0;
      return { id, x, z, km: c.km, rig: c.rig, c };
    });
  }
  async talkWeaver(n, i) {
    if (this.busyTalk) return;
    this.busyTalk = true;
    this.faceNpc(n);
    this.frozen = true;
    try {
      const w = WEAVERS[i];
      await this.hud.say(w.name, this.save.flags.freed ? w.late : w.lines, n);
    } finally {
      this.frozen = false;
      this.busyTalk = false;
    }
  }
  rest(i) {
    const s = this.save,
      W = this.world,
      P = this.player;
    const fresh = i >= 0 && !s.lit.includes(i);
    if (fresh) {
      s.lit.push(i);
      W.lightShrine(i);
    }
    s.shrine = i;
    P.hp = P.maxHp;
    for (const c of this.skein) {
      if (c.away) c.wake();
      c.hp = c.maxHp;
    }
    s.spools = C.PLAYER.spools;
    this.audio.play('shrine');
    this.fx.marks.add(MARK.heal, P.pos.x, P.pos.z, 4, 0xffd68a, 1.1);
    this.healAll(0);
    this.army?.refill();
    this.fx.silk(P.pos, 20, 2.6);
    this.hud.refresh();
    this.store();
    if (fresh) {
      this.hud.toast(`${W.shrines[i].name} lantern lit`);
      this.tip(this.army ? 'lantern' : 'ring');
    } else this.hud.openLanterns(i);
  }
  travel(i) {
    const [x, z] =
      i < 0
        ? [SPOTS.spring[0] - 2.8, SPOTS.spring[1] + 0.6]
        : [SPOTS.shrines[i][0] + (i === 5 ? -2 : 0), SPOTS.shrines[i][1] + 2];
    return this.hud.curtain(() => {
      const p = { x, z };
      this.world.confine(p, 0.4);
      for (const w of this.wilds) w.dispose();
      this.wilds = [];
      this._f1 = null;
      for (const k in this.nests.z) {
        this.nests.z[k].out = [];
        this.nests.z[k].first = true;
      }
      this.place(p.x, p.z, i < 0 ? Math.PI : angleTo(p, { x: 0, z: -10 }));
      this.save.shrine = i;
      this.store();
    });
  }

  /* ---------- the Thorn Gate ---------- */
  async tryGate() {
    if (this.busyTalk) return;
    const hy = this.skein.find(c => !c.away && threadsOf(c.element).length > 1 && c.stage >= 2),
      young = this.hybrid();
    this.busyTalk = true;
    this.frozen = true;
    const P = this.player;
    P.yaw = Math.PI;
    try {
      if (!hy) {
        await this.hud.say('The Thorn Gate', young ? GATE_YOUNG(young.name) : GATE_NO);
        return;
      }
      this.nestsOff = true;
      const [gx, gz] = SPOTS.gate,
        y = groundHeight(gx, gz);
      this.cam.shot = {
        t: 0,
        in: 1.1,
        from: new THREE.Vector3(gx + 3.6, y + 2.3, gz + 9.4),
        at: new THREE.Vector3(gx, y + 2, gz),
      };
      this.hud.cinema(true);
      hy.busy = 6;
      hy.goal = 1;
      await this.walk(hy, gx, gz + 2.5, 2.2);
      hy.yaw = Math.PI;
      await this.wait(0.35);
      hy.rig.play('roar', 1.5);
      this.audio.cry(hy, 1.4);
      this.fx.burst(hy.center().clone(), hy.element, 40, 1.8);
      await this.wait(0.6);
      this.world.openGate();
      this.audio.play('gate');
      this.shake(0.35);
      this.haptic([20, 40, 20]);
      this.save.flags.gate = 1;
      await this.wait(2.8);
      this.hud.cinema(false);
      this.cam.shot = null;
      hy.busy = 0;
      this.advance(Q.warden);
      this.hud.toast('The Thorn Gate is open');
      this.store();
    } finally {
      this.frozen = false;
      this.busyTalk = false;
      this.nestsOff = false;
      this.cam.shot = null;
    }
  }
  wait(t) {
    return new Promise(r => this.fight.later(t, r));
  }
  walk(a, x, z, max) {
    return new Promise(r =>
      this.fight.add((dt, t) => {
        const d = Math.hypot(x - a.pos.x, z - a.pos.z);
        if (d < 0.35 || t > max || a.gone) {
          r();
          return false;
        }
        a.go(Math.atan2(x - a.pos.x, z - a.pos.z), 0.8, dt, 12);
        return true;
      }),
    );
  }

  /* ---------- Selvedge ---------- */
  makeBoss() {
    if (this.boss) return;
    this.boss = new Warden(this);
    this._f1 = null;
    if (this.save.flags.freed) {
      this.boss.freedNow = true;
      this.boss.km.hush = 0;
      this.boss.km.u.uMood.value = -0.7;
      this.boss.km.resetInk();
      this.boss.rig.pose = null;
    }
  }
  async meetWarden() {
    this.busyTalk = true;
    this.frozen = true;
    const B = this.boss,
      y = B.pos.y;
    this.hud.cinema(true);
    this.cam.shot = {
      t: 0,
      in: 1.3,
      from: new THREE.Vector3(B.pos.x + 4.5, y + 2.2, B.pos.z + 11),
      at: new THREE.Vector3(B.pos.x, y + 3.1, B.pos.z),
    };
    try {
      await this.wait(1.2);
      B.wakeUp();
      this._f1 = null;
      await this.wait(2.7);
      this.bossFight = true;
      this.audio.mode = 'boss';
      this.hud.bossBar(true);
    } finally {
      this.hud.cinema(false);
      this.cam.shot = null;
      this.frozen = false;
      this.busyTalk = false;
    }
    this.tip('rally');
  }
  resetBoss() {
    if (!this.boss || this.save.flags.freed) return;
    this.fight.clear();
    this.fx.clear();
    this.lockOn(null);
    this.boss.dispose();
    this.boss = null;
    this.bossFight = false;
    this.hud.bossBar(false);
    for (const w of this.wilds) if (w.minion) w.dispose();
    this.wilds = this.wilds.filter(w => !w.gone);
    this.makeBoss();
    this._f1 = null;
  }
  async wardenFreed(B) {
    this.bossFight = false;
    this._f1 = null;
    this.busyTalk = true;
    this.frozen = true;
    this.lockOn(null);
    this.hud.bossBar(false);
    this.audio.mode = 'calm';
    for (const w of [...this.wilds]) if (w.minion) this.felled(w, null);
    this.hud.cinema(true);
    const y = B.pos.y;
    this.cam.shot = {
      t: 0,
      in: 1.5,
      from: new THREE.Vector3(B.pos.x - 5, y + 2.6, B.pos.z + 12),
      at: new THREE.Vector3(B.pos.x, y + 3, B.pos.z),
    };
    await this.wait(1.7);
    this.world.releaseColor();
    this.audio.play('freed');
    this.haptic([30, 50, 30, 50, 90]);
    await this.wait(2.2);
    this.cam.shot = {
      t: 0,
      in: 2.4,
      from: new THREE.Vector3(B.pos.x - 9, y + 9, B.pos.z + 21),
      at: new THREE.Vector3(B.pos.x + 2, y + 1.5, B.pos.z - 6),
    };
    await this.wait(3.4);
    B.rig.pose = 'bow';
    await this.wait(1.8);
    B.rig.pose = null;
    B.freedNow = true;
    B.busy = 0;
    this.save.flags.freed = 1;
    this.quest = Q.warden;
    this.advance(Q.free);
    this.gainXp(260, B.pos);
    this.cam.shot = null;
    this.hud.cinema(false);
    this.frozen = false;
    this.busyTalk = false;
    this.store();
    this.hud.ending();
  }
  bowWarden() {
    const B = this.boss;
    this.faceNpc({ group: { position: B.pos }, yaw: 0 });
    B.rig.pose = 'bow';
    this.player.rig.play('cast', 0.9);
    this.audio.cry(B, 0.8);
    this.fx.silk(B.pos, 26, 4, 2);
    this.healAll(1);
    this.fight.later(1.8, () => {
      if (B.rig.pose === 'bow') B.rig.pose = null;
    });
  }

  /* ---------- losing ---------- */
  async onFall() {
    this.save.stats.falls++;
    this.lockOn(null);
    this.bind.drop('gone');
    this.audio.play('faint');
    this.haptic([60, 60, 120]);
    this.slowMo(0.4, 1);
    await new Promise(r => setTimeout(r, 1500));
    await this.hud.curtain(() => {
      this.fight.clear();
      this.fx.clear();
      if (this.army) this.army.onFall();
      else if (this.bossFight || this.boss?.awake) this.resetBoss();
      for (const w of this.wilds) w.dispose();
      this.wilds = [];
      this._f1 = null;
      for (const k in this.nests.z) {
        this.nests.z[k].out = [];
        this.nests.z[k].first = true;
      }
      const i = this.save.shrine,
        [x, z] =
          i < 0
            ? [SPOTS.spring[0] - 2.8, SPOTS.spring[1] + 0.6]
            : [SPOTS.shrines[i][0], SPOTS.shrines[i][1] + 2];
      const p = { x, z };
      this.world.confine(p, 0.4);
      this.player.rise();
      for (const c of this.skein) {
        c.away = 0;
        c.fade = 0;
        c.rig.pose = null;
        c.hp = c.maxHp;
        c.appear = 0;
      }
      this.save.spools = Math.max(this.save.spools, 3);
      this.place(p.x, p.z, Math.PI);
      this.audio.mode = 'calm';
      this.hud.refresh();
    }, 'The thread led you back to the lantern');
  }

  /* ============================== buttons ============================== */
  callKin(i) {
    if (this.army) return this.paused ? null : this.army.choose(i);
    const c = this.skein[i],
      P = this.player;
    if (!c || this.frozen || P.down || this.paused) return;
    const r = c.command();
    if (r === 'none') {
      this.hud.hint('No foe near enough');
      this.audio.play('no');
    } else if (r) {
      this.haptic(10);
      if (!P.swing && !P.dodgeT && !this.bind.on) P.rig.play('cast', 0.45);
      this.save.flags.tip_kin = 1;
    } else if (c.away) this.hud.hint(`${c.kin.name} is resting`);
  }
  rally() {
    if (this.army) return this.army.charge();
    if (this.rallyT > 0 || this.frozen || this.player.down) return;
    this.rallyT = C.COMPANION.rally.cooldown;
    const L = this.skein.filter(c => !c.away);
    L.forEach((c, i) => c.rally(i, L.length));
    this.audio.play('perfect');
    this.fx.marks.add(MARK.heal, this.player.pos.x, this.player.pos.z, 3.2, 0xffe0a0, 0.7);
    this.haptic(14);
  }
  tapAt(x, y) {
    let b = null,
      bd = 64;
    const v = new THREE.Vector3();
    for (const f of this.foesOf('ally')) {
      if (!f.alive || f.safe > 0) continue;
      f.center(v);
      v.project(this.camera);
      if (v.z > 1) continue;
      const d = Math.hypot(
        (v.x * 0.5 + 0.5) * innerWidth - x,
        (-v.y * 0.5 + 0.5) * innerHeight - y,
      );
      if (d < bd) {
        bd = d;
        b = f;
      }
    }
    if (b) {
      this.lockOn(this.lock === b ? null : b);
      this.audio.play('tap');
    }
  }
  nextFoe() {
    const L = this.foesOf('ally')
      .filter(f => f.alive && !(f.safe > 0) && dist2(f.pos, this.player.pos) < 16)
      .sort((a, b) => dist2(a.pos, this.player.pos) - dist2(b.pos, this.player.pos));
    if (!L.length) return this.lockOn(null);
    this.lockOn(L[(L.indexOf(this.lock) + 1) % L.length]);
  }

  /* Is a body worth drawing? Not once it is lost in the haze, and not behind your back either,
     unless it is close enough for its shadow to show */
  inSight(p, tall, far) {
    const c = this.camera,
      e = c.matrixWorld.elements,
      x = p.x - e[12],
      y = p.y + tall / 2 - e[13],
      z = p.z - e[14],
      d = Math.hypot(x, y, z);
    if (d < 25) return true;
    if (d > far) return false;
    const ahead = -(x * e[8] + y * e[9] + z * e[10]),
      aside = Math.sqrt(Math.max(0, d * d - ahead * ahead)),
      wide = Math.tan((c.fov * Math.PI) / 360) * Math.hypot(1, c.aspect);
    return aside < ahead * wide + tall * Math.hypot(1, wide);
  }
  /* once a frame, after everyone has moved */
  draw() {
    const S = this.shade;
    this.camera.updateMatrixWorld();
    for (const n of this.npcs) n.group.visible = this.inSight(n.group.position, 2, 48);
    for (const w of this.wilds) w.km.group.visible = this.inSight(w.pos, w.height, 52);
    if (this.boss) this.boss.km.group.visible = this.inSight(this.boss.pos, this.boss.height, 80);
    for (const g of this.army?.giants || []) g.km.group.visible = this.inSight(g.pos, g.height, 76);
    S.begin();
    if (!this.trueShadows) {
      const put = (body, wide) => body.visible && S.put(body.position.x, body.position.z, wide);
      put(this.player.h.group, 0.95);
      for (const n of this.npcs) put(n.group, 0.95);
      for (const c of this.skein) if (!c.away) put(c.km.group, c.radius * 2.3 * c.appear);
      for (const w of this.wilds) put(w.km.group, w.radius * 2.3 * w.appear);
      if (this.boss) put(this.boss.km.group, 4);
      for (const g of this.army?.giants || []) put(g.km.group, g.radius * 2.4);
    }
    this.army?.draw();
    S.end();
  }

  /* ============================== one step of time ============================== */
  update(real) {
    if (this.paused) return;
    let k = 1;
    if (this.stopT > 0) {
      this.stopT -= real;
      k = 0.04;
    } else if (this.slow > 0) {
      this.slow -= real;
      k = this.slowK + (1 - this.slowK) * clamp(1 - this.slow / 0.25);
    }
    this.save.played += real;
    let left = Math.min(real, 0.1);
    while (left > 1e-5) {
      const d = Math.min(left, 1 / 30);
      left -= d;
      this.step(d * k, d);
    }
  }
  step(dt, real) {
    this.time += dt;
    this._f1 = this._f2 = null;
    const P = this.player,
      W = this.world;
    this.rallyT -= dt;
    this.nests.update(dt);
    P.update(dt);
    for (const c of this.skein) c.update(dt);
    for (const w of [...this.wilds]) if (!w.gone) w.update(dt);
    if (this.boss) this.boss.update(dt);
    this.bind.update(dt);
    this.fight.update(dt);
    this.fx.update(dt);
    this.updateMotes(dt);
    this.army?.update(dt);
    this.cam.update(real);
    for (let i = this.dying.length - 1; i >= 0; i--) {
      const d = this.dying[i];
      d.t += dt;
      d.rig.pose = 'rest';
      d.rig.update(dt);
      d.km.u.uGone.value = clamp(d.t / 0.9);
      d.km.group.position.y += dt * 0.35;
      if (d.t > 0.95) {
        d.km.dispose();
        this.dying.splice(i, 1);
      }
    }
    for (const n of this.npcs) {
      const d = dist2(n.group.position, P.pos);
      n.rig.look[0] = damp(
        n.rig.look[0],
        d < 6
          ? clamp(
              Math.atan2(
                Math.sin(angleTo(n.group.position, P.pos) - n.yaw),
                Math.cos(angleTo(n.group.position, P.pos) - n.yaw),
              ),
              -0.9,
              0.9,
            )
          : 0,
        5,
        dt,
      );
      n.group.rotation.y +=
        Math.atan2(Math.sin(n.yaw - n.group.rotation.y), Math.cos(n.yaw - n.group.rotation.y)) *
        Math.min(1, dt * 6);
      if (d < 40) n.rig.update(dt);
    }
    for (const s of this.starters || []) {
      s.c.face(angleTo(s.km.group.position, P.pos), dt, 2);
      s.c.lookAt = { x: P.pos.x, y: P.pos.y, z: P.pos.z, h: 1.1 };
      s.c.tick(dt);
      s.km.group.position.set(s.x, groundHeight(s.x, s.z), s.z);
    }
    // is there a fight on?
    const foe =
      this.wilds.some(w => w.alive && w.angry && dist2(w.pos, P.pos) < 22) || this.bossFight;
    if (foe) this.calmT = 0;
    else this.calmT += dt;
    const was = this.fighting;
    this.fighting = foe || this.calmT < 1.2;
    if (this.fighting && !was) this.audio.mode = this.bossFight ? 'boss' : 'fight';
    if (!this.fighting && was) {
      this.audio.mode = 'calm';
      this.store();
    }
    if (this.lock && (!this.lock.alive || dist2(this.lock.pos, P.pos) > 24)) this.lockOn(null);
    // places
    const z = W.zone(P.pos.x, P.pos.z);
    if (z) this.audio.zone = z;
    if (z && z !== this.zoneName) {
      this.zoneName = z;
      if (!this.frozen) this.hud.place(ZONES[z].name);
      if (this.quest === Q.walk && z === 'first') this.advance(Q.calm);
    }
    if (
      this.boss &&
      !this.boss.awake &&
      !this.boss.freedNow &&
      !this.busyTalk &&
      !P.down &&
      dist2(this.boss.pos, P.pos) < 15 &&
      this.save.flags.gate
    )
      this.meetWarden();
    if (this.bossFight && this.boss) {
      const q = ZONES.hem,
        d = Math.hypot(P.pos.x - q.x, P.pos.z - q.z);
      if (d > q.r - 0.5) {
        P.pos.x = q.x + ((P.pos.x - q.x) / d) * (q.r - 0.5);
        P.pos.z = q.z + ((P.pos.z - q.z) / d) * (q.r - 0.5);
      }
    }
    this.near = this.findNear();
    this.teach(dt);
    if ((this.saveT += dt) > 20 && !this.fighting) {
      this.saveT = 0;
      this.store();
    }
    this.audio.ear.x = P.pos.x;
    this.audio.ear.z = P.pos.z;
    this.audio.ear.yaw = this.cam.yaw;
    W.update(dt, this.camera, P.pos);
  }
  /* tips appear at the moment they are useful, one at a time */
  teach(dt) {
    const w = this.army ? null : this.nearestFoe(this.player.pos, 8);
    this.army?.teach();
    if (w && this.quest >= Q.calm) {
      this.tip('attack');
      if (w.winding) this.tip('dodge');
      if (
        this.fighting &&
        this.save.flags.tip_attack &&
        this.calmTips(dt) > 4 &&
        this.skein[0]?.ready
      )
        this.tip('kin');
      if (this.wilds.filter(q => q.angry).length > 1) this.tip('lock');
    }
    if (this.save.spools <= 2 && this.save.stats.bound > 0 && !this.army) this.tip('spools');
    if (this.tipQ.length && !this.hud.tipping && !this.hud.cardE && !this.frozen)
      this.hud.tip(this.tipQ.shift());
  }
  calmTips(dt) {
    return (this._ct = (this._ct || 0) + dt);
  }
  /* sculpt a body ahead of time so it does not hitch when it first appears */
  prepare(gene, stage) {
    if (!isReady(gene, stage)) bodyFor(gene, stage);
  }
}
