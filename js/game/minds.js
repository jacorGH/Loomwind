// MINDS — what companions, wild kin and the Warden decide to do.
import * as THREE from '../three.js';
import { Actor } from './actor.js';
import { MOVES } from './moves.js';
import { MARK } from './fx.js';
import { COMPANION, WILD, BOSS, ARMY, WONDER } from '../config.js';
import { ELEMENTS } from '../kin/elements.js';
import { speciesGene, makeKin, wildKin, gild } from '../kin/genome.js';
import { WARDEN, SPECIES } from '../kin/species.js';
import { champion, wardBroken, crown, anyTrick } from './champions.js';
import { ZONES, SPOTS } from '../world/layout.js';
import { groundHeight, edgeDist } from '../world/ground.js';
import { clamp, damp, rand, pick, TAU, wrap, dist2, angleTo } from '../core/util.js';

const V = () => new THREE.Vector3();

/* where each kin walks, by how many are with you: [angle from your front, distance]. Mostly at your sides, so you stay in view. */
const FORM = [
  [[2.2, 2]],
  [
    [2.05, 2],
    [-2.05, 2],
  ],
  [
    [1.75, 2.1],
    [-1.75, 2.1],
    [2.62, 3],
  ],
  [
    [1.6, 2.1],
    [-1.6, 2.1],
    [2.5, 3],
    [-2.5, 3],
  ],
];

/* ============================== COMPANION ============================== */
export class Companion extends Actor {
  constructor(G, kin, slot, x, z) {
    super(G, kin, 'ally', x, z);
    this.slot = slot;
    this.cd = 1.5;
    this.swipeT = rand(0.4, 1.4);
    this.away = 0;
    this.appear = 0;
    this.km.u.uGone.value = 1;
    this.km.u.uFlashCol.value.set(0xffffff);
    this.idleT = rand(4, 10);
  }
  /* turn see-through when standing between the camera and you */
  thin(dt) {
    const c = this.G.camera.position,
      P = this.G.player.pos,
      dx = P.x - c.x,
      dz = P.z - c.z,
      L2 = dx * dx + dz * dz || 1,
      t = ((this.pos.x - c.x) * dx + (this.pos.z - c.z) * dz) / L2,
      off = Math.hypot(this.pos.x - c.x - dx * t, this.pos.z - c.z - dz * t),
      near = Math.hypot(this.pos.x - c.x, this.pos.z - c.z),
      want = this.G.cam.shot
        ? 0
        : Math.max(
            t < 0.92 ? clamp((1.15 + this.radius - off) / 0.8) * 0.62 : 0,
            clamp((6 - near) / 2.5) * 0.7,
          );
    this.km.u.uFade.value = damp(this.km.u.uFade.value, want, 7, dt);
  }
  get cooldown() {
    return (
      [COMPANION.cooldown, COMPANION.cooldownGrown, COMPANION.cooldownElder][this.stage - 1] *
      (1 - Math.min(0.6, this.G.perk('cool')))
    );
  }
  get ready() {
    return this.alive && this.cd <= 0 && !this.away && this.busy <= 0 && !this.stuck;
  }
  /* you called on it */
  command() {
    if (!this.ready) return false;
    const G = this.G,
      M = MOVES[this.kin.gene.move],
      tg =
        (G.lock && dist2(this.pos, G.lock.pos) < 16 ? G.lock : null) ||
        G.nearestFoe(G.player.pos, 13);
    if (!tg) return 'none';
    this.cd = this.cooldown;
    G.fight.cast(this, tg, this.kin.gene.move);
    this.swipeT = M.dur + 0.5;
    G.player.imbue(this.element);
    if (this.kin.gene.echo)
      G.fight.later(M.dur * 0.85, () => {
        if (this.alive && !this.away) {
          const t2 = tg.alive ? tg : G.nearestFoe(this.pos, 10);
          if (t2) G.fight.cast(this, t2, this.kin.gene.echo, { power: COMPANION.movePower * 0.6 });
        }
      });
    if (Math.random() < G.perk('echoMove'))
      G.fight.later(M.dur * 0.7 + 0.25, () => {
        const t3 = tg.alive ? tg : G.nearestFoe(this.pos, 10);
        if (!this.alive || this.away || !t3) return;
        G.audio.play('bell', { at: this.pos });
        G.fight.cast(this, t3, this.kin.gene.move, { power: COMPANION.movePower * 0.8 });
      });
    if (this.has('soothe')) G.healPlayer(0.06);
    return true;
  }
  fallAsleep() {
    this.away = COMPANION.reviveAfter;
    this.hp = 0;
    this.fade = 0.001;
    this.rig.pose = 'rest';
    this.G.fx.silk(this.pos, 22, 2.4);
    this.G.audio.play('faint', { at: this.pos });
    this.G.hud.toast(`${this.kin.name} needs a moment to re-weave`);
  }
  wake() {
    this.away = 0;
    this.fade = 0;
    this.hp = this.maxHp * 0.5;
    this.rig.pose = null;
    for (const k in this.st) this.st[k] = 0;
    this.appear = 0;
    this.jump();
  }
  jump(x, z) {
    const P = this.G.player,
      a = P.yaw + [2.2, -2.2, Math.PI, 1.4][this.slot];
    this.pos.x = x ?? P.pos.x + Math.sin(a) * 2;
    this.pos.z = z ?? P.pos.z + Math.cos(a) * 2;
    this.G.world.confine(this.pos, this.radius);
    this.pos.y = groundHeight(this.pos.x, this.pos.z);
    this.G.fx.silk(this.pos, 10, 1.6);
  }
  update(dt) {
    const G = this.G,
      P = G.player,
      u = this.km.u;
    if (this.cd > 0) this.cd -= dt * (this.away ? 0 : G.chain.haste);
    if (this.appear < 1) {
      this.appear = Math.min(1, this.appear + dt * 1.6);
      u.uGone.value = 1 - this.appear;
    }
    if (this.fade > 0) {
      this.fade = Math.min(1, this.fade + dt * 1.4);
      u.uGone.value = this.fade;
    }
    this.km.group.visible = !(this.away && this.fade >= 1);
    if (this.away) {
      this.away -= dt * (G.fighting ? 1 : COMPANION.reviveAfter / COMPANION.reviveOutOfFight);
      if (this.away <= 0) this.wake();
      this.tick(dt);
      return;
    }
    this.thin(dt);
    const d = dist2(this.pos, P.pos);
    if (d > COMPANION.lostAt && !G.frozen) this.jump();
    if (this.rush) {
      const r = this.rush;
      r.t += dt;
      const q = clamp(r.t / 0.35);
      this.pos.x = r.x + (P.pos.x + r.ox - r.x) * q;
      this.pos.z = r.z + (P.pos.z + r.oz - r.z) * q;
      G.fx.mote(this.center(), 0xfff0cc, 0.6, 0.2);
      if (q >= 1) this.rush = null;
      this.tick(dt);
      return;
    }
    if (!this.stuck && this.busy <= 0) {
      let tg = null;
      const stance = G.save.stance,
        near = stance === 'close' ? COMPANION.closeFight : COMPANION.nearFight;
      if (G.fighting && !P.down && d < near + 4 && stance !== 'hold') {
        tg = G.lock?.alive && !G.lock.bound && dist2(G.lock.pos, P.pos) < near ? G.lock : null;
        if (!tg) {
          let bd = 99;
          for (const f of G.foesOf('ally')) {
            if (!f.alive || !f.angry || f.bound) continue;
            const q = dist2(f.pos, this.pos) + dist2(f.pos, P.pos) * 0.6;
            if (q < bd && dist2(f.pos, P.pos) < near) {
              bd = q;
              tg = f;
            }
          }
        }
      }
      this.tg = tg;
      if (tg) this.brawl(tg, dt);
      else this.follow(d, dt);
    }
    this.lookAt = this.tg
      ? { x: this.tg.pos.x, y: this.tg.pos.y, z: this.tg.pos.z, h: this.tg.height * 0.7 }
      : d < 5 && !this.G.fighting
        ? { x: P.pos.x, y: P.pos.y, z: P.pos.z, h: 1.2 }
        : null;
    this.tick(dt);
  }
  follow(d, dt) {
    const P = this.G.player,
      n = this.G.skein.length,
      F = FORM[Math.min(4, n) - 1][this.slot] || [Math.PI, 3],
      a = P.yaw + F[0],
      R = F[1] + this.radius * 0.8,
      x = P.pos.x + Math.sin(a) * R,
      z = P.pos.z + Math.cos(a) * R,
      q = Math.hypot(x - this.pos.x, z - this.pos.z),
      psp = Math.hypot(P.vx, P.vz);
    if (q > (psp > 1 ? 0.35 : 1.1) || this.trail) {
      this.trail = q > 0.4;
      this.go(
        Math.atan2(x - this.pos.x, z - this.pos.z),
        clamp(q * 0.55 + (psp / this.speed) * 0.55, 0.25, 1.65),
        dt,
        9,
      );
    } else {
      this.idleT -= dt;
      if (this.idleT < 0) {
        this.idleT = rand(7, 16);
        if (Math.random() < 0.4) {
          this.rig.play('cheer', 1);
          this.G.audio.cry(this, 0.4);
        }
      }
      if (psp < 0.5 && q < 1.1)
        this.face(angleTo(this.pos, P.pos) + (this.slot - 1) * 0.5, dt, 1.2);
    }
    this.apart(dt);
  }
  apart(dt) {
    for (const o of this.G.skein) {
      if (o === this || o.away) continue;
      const d = dist2(o.pos, this.pos),
        m = o.radius + this.radius + 0.15;
      if (d < m && d > 0.01) {
        this.pos.x += ((this.pos.x - o.pos.x) / d) * (m - d) * Math.min(1, dt * 6);
        this.pos.z += ((this.pos.z - o.pos.z) / d) * (m - d) * Math.min(1, dt * 6);
      }
    }
  }
  brawl(t, dt) {
    const G = this.G,
      role = this.kin.gene.role,
      d = dist2(this.pos, t.pos) - t.radius,
      yaw = angleTo(this.pos, t.pos),
      far = role === 'caster',
      want = far ? 4.6 : 0.75 + this.radius;
    this.swipeT -= dt;
    if (d > want + 0.25) this.go(yaw, 1.05, dt, 10);
    else if (far && d < 3) this.go(yaw + Math.PI, 0.6, dt, 10);
    else {
      this.face(yaw, dt, 8);
      if (!far) {
        this.orbit = this.orbit || (Math.random() < 0.5 ? 1 : -1);
        const o = yaw + this.orbit * 1.5;
        this.vx = damp(this.vx, Math.sin(o) * 0.8, 4, dt);
        this.vz = damp(this.vz, Math.cos(o) * 0.8, 4, dt);
        this.moving = true;
      }
    }
    if (this.swipeT <= 0 && d < want + 0.9) {
      this.swipeT = COMPANION.swipeEvery * rand(0.85, 1.25);
      const pow = this.power * COMPANION.swipePower;
      if (far) {
        this.rig.play('cast', 0.55);
        this.busy = 0.45;
        G.fight.later(0.3, () => this.spit(t, pow));
      } else {
        this.rig.play('bite', 0.5);
        this.busy = 0.42;
        G.fight.later(0.22, () => {
          if (
            this.alive &&
            !this.away &&
            t.alive &&
            dist2(this.pos, t.pos) < t.radius + this.radius + 1.7
          )
            G.fight.strike(this, t, {
              power: pow,
              el: this.element,
              will: 5,
              push: 1,
              mark: false,
            });
        });
      }
    }
    this.apart(dt);
  }
  spit(t, pow) {
    const G = this.G,
      p = this.mouth(),
      E = ELEMENTS[this.element];
    G.audio.play('orb', { at: p, el: this.element, v: 0.5 });
    G.fight.add((dt, a) => {
      if (!t.alive) return false;
      const q = t.center(),
        L = q.distanceTo(p),
        s = 13 * dt;
      if (L < s + 0.35) {
        G.fight.strike(this, t, { power: pow, el: this.element, will: 4, mark: false });
        return false;
      }
      p.lerp(q, s / L);
      G.fx.mote(p, E.glow, 0.42, 0.1);
      G.fx.mote(p, E.color, 0.24, 0.24);
      return a < 2;
    });
  }
  rally(i, n) {
    const a = (i / n) * TAU + 0.6;
    this.rush = {
      t: 0,
      x: this.pos.x,
      z: this.pos.z,
      ox: Math.sin(a) * 1.5,
      oz: Math.cos(a) * 1.5,
    };
    this.busy = 0.4;
    const more = this.G.perk('rally');
    this.st.shield = COMPANION.rally.shield + 0.7 * more;
    this.hp = Math.min(this.maxHp, this.hp + this.maxHp * (COMPANION.rally.heal + 0.07 * more));
  }
}

/* ============================== WILD KIN ============================== */
export class Wild extends Actor {
  constructor(G, kin, home, x, z, o = {}) {
    super(G, kin, 'wild', x, z);
    this.home = home;
    this.hx = x;
    this.hz = z;
    this.state = 'roam';
    this.stateT = rand(1, 4);
    this.angry = false;
    this.swipeT = rand(0.6, 1.4);
    this.moveT = rand(2.5, 5);
    this.km.hush = kin.gene.gilt ? 0.08 : 0.66; // nothing drains the color out of gold
    this.km.u.uMood.value = 0.55;
    if (kin.gene.gilt) this.km.inkColor(0x8a5210, 1.25);
    else this.km.inkColor(0x3b3558, 1.05);
    this.maxHp = Math.round(this.maxHp * (o.hp ?? 1.55) * WILD.hp * G.perks.ease.hp);
    this.hp = this.maxHp;
    this.power *= WILD.power * (G.army ? ARMY.wildPower : 1);
    this.appear = 0;
    this.km.u.uGone.value = 1;
    this.minion = o.minion;
    this.tame = o.gentle;
    this.side = Math.random() < 0.5 ? 1 : -1;
  }
  onHurt(src) {
    if (!this.angry) this.alert();
    if (src && Math.random() < 0.35) this.tg = src;
  }
  alert() {
    if (this.angry) return;
    this.angry = true;
    this.state = 'fight';
    const G = this.G;
    G.hud.shout('!', this.head().clone(), '#FFD27A');
    G.audio.play('alert', { at: this.pos });
    G.audio.cry(this, 0.9);
    this.tg = G.player;
    for (const o of G.wilds)
      if (o !== this && !o.angry && o.home === this.home && dist2(o.pos, this.pos) < 5.5)
        G.fight.later(0.4, () => o.alive && o.alert());
  }
  /* golden: you hear it before you see it */
  shine(dt) {
    const G = this.G,
      d = dist2(this.pos, G.player.pos);
    if (d < 30 && Math.random() < dt * 16)
      G.fx.mote(
        {
          x: this.pos.x + rand(-0.6, 0.6),
          y: this.pos.y + rand(0, this.height * 1.1),
          z: this.pos.z + rand(-0.6, 0.6),
        },
        0xffe08a,
        0.36,
        0.8,
      );
    if (d < 17 && !this.seen && !G.night) {
      this.seen = true;
      G.audio.play('bell', { at: this.pos });
      G.hud.toast(`A golden ${this.kin.name}! Bind it, if you can`, 'star');
      G.tell('gold');
    }
  }
  /* wide awake from the first moment, without making a fuss about it */
  rouse() {
    this.angry = true;
    this.state = 'fight';
    this.tg = this.G.player;
  }
  calmDown() {
    this.angry = false;
    this.state = 'home';
    this.tg = null;
    this.unwarn();
    this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.3);
  }
  enrage() {
    this.angry = true;
    this.state = 'fight';
    this.swipeT = 0.3;
    this.rig.play('roar', 0.8);
    this.busy = 0.6;
    this.G.audio.cry(this, 1.2);
    this.tg = this.G.player;
  }
  onDazed() {
    this.unwarn();
    wardBroken(this);
  }
  onDrop() {
    this.busy = Math.max(this.busy, 0.35);
    this.angry = true;
    this.state = 'fight';
  }
  unwarn() {
    if (this.warn) {
      this.G.fx.marks.end(this.warn);
      this.warn = null;
    }
    if (this.token) {
      this.token = false;
    }
    this.winding = null;
  }
  update(dt) {
    const G = this.G,
      P = G.player,
      u = this.km.u;
    if (this.appear < 1) {
      this.appear = Math.min(1, this.appear + dt * 1.2);
      u.uGone.value = 1 - this.appear;
    }
    if (this.elite) champion(this, dt);
    if (this.kin.gene.gilt) this.shine(dt);
    if (this.bound) {
      this.unwarn();
      this.face(angleTo(this.pos, P.pos), dt, 4);
      if (!this.stuck) {
        const s = Math.sin(this.rig.t * 5) * (this.rig.thrash || 0);
        this.vx = Math.cos(this.yaw) * s * 1.6;
        this.vz = -Math.sin(this.yaw) * s * 1.6;
        this.moving = true;
      }
      this.tick(dt);
      return;
    }
    if (this.stuck || this.st.freeze > 0) {
      this.unwarn();
      this.tick(dt);
      return;
    }
    const d = dist2(this.pos, P.pos);
    this.stateT -= dt;
    if (!this.angry) {
      if (
        d < WILD.see * (this.tame ? 0.6 : 1) &&
        this.state !== 'home' && // on its way back it wants no more trouble
        !P.down &&
        !G.frozen &&
        (this.notice = (this.notice || 0) + dt * (1.5 - d / WILD.see)) > 0.75
      )
        this.alert();
      else if (d > WILD.see) this.notice = 0;
      const back = Math.hypot(this.pos.x - this.hx, this.pos.z - this.hz);
      if (this.state === 'home') {
        if (back < 1) this.state = 'roam';
        else this.go(Math.atan2(this.hx - this.pos.x, this.hz - this.pos.z), 0.7, dt);
      } else if (this.stateT < 0) {
        this.stateT = rand(1.5, 4.5);
        this.roamYaw =
          Math.random() < 0.55
            ? back > 5
              ? Math.atan2(this.hx - this.pos.x, this.hz - this.pos.z)
              : rand(0, TAU)
            : null;
      } else if (this.roamYaw != null) this.go(this.roamYaw, 0.3, dt, 3);
      this.lookAt = d < WILD.see * 1.2 ? { x: P.pos.x, y: P.pos.y, z: P.pos.z, h: 1.1 } : null;
    } else {
      if (P.down) {
        this.calmDown();
        this.tick(dt);
        return;
      }
      const far = Math.hypot(this.pos.x - this.hx, this.pos.z - this.hz);
      if ((d > WILD.giveUp || far > WILD.giveUp + 8) && !this.minion) {
        this.calmDown();
        this.tick(dt);
        return;
      }
      if (!this.tg || !this.tg.alive || this.tg.away) this.tg = P;
      if (this.tg !== P && dist2(this.tg.pos, this.pos) > WILD.giveUp * 0.7) this.tg = P;
      if (Math.random() < dt * 0.12)
        this.tg = Math.random() < (G.army ? 0.3 : 0.6) ? P : pick(G.foesOf('wild'));
      this.lookAt = { x: this.tg.pos.x, y: this.tg.pos.y, z: this.tg.pos.z, h: 0.9 };
      if (this.winding) this.windup(dt);
      else if (this.busy <= 0) this.think(dt);
    }
    this.tick(dt);
    for (const o of G.wilds)
      if (o !== this && !o.gone) {
        const q = dist2(o.pos, this.pos),
          m = o.radius + this.radius + 0.3;
        if (q < m && q > 0.01) {
          this.pos.x += ((this.pos.x - o.pos.x) / q) * (m - q) * 0.12;
          this.pos.z += ((this.pos.z - o.pos.z) / q) * (m - q) * 0.12;
        }
      }
  }
  think(dt) {
    const G = this.G,
      t = this.tg,
      g = this.kin.gene,
      d = dist2(this.pos, t.pos) - (t.radius || 0.3),
      yaw = angleTo(this.pos, t.pos),
      caster = g.role === 'caster',
      M = MOVES[g.move];
    this.swipeT -= dt * (this.haste || 1);
    this.moveT -= dt * (this.haste || 1);
    const busyFoes = G.wilds.filter(w => w.winding).length,
      may = busyFoes < G.maxAttackers;
    if (this.king && (this.slamT -= dt) <= 0 && d < 6) return this.begin('slam', yaw);
    if (this.moveT <= 0 && may && d < M.range) return this.begin('move', yaw);
    if (this.swipeT <= 0 && may && d < WILD.swipe.reach) return this.begin('swipe', yaw);
    const want = caster ? 5.2 : this.swipeT < 0.5 && may ? 0.9 : 2.6;
    if (d > want + 0.4) this.go(yaw, caster ? 0.72 : 0.85, dt, 6);
    else if (d < want - 0.8 && (caster || this.swipeT > 0.5)) this.go(yaw + Math.PI, 0.45, dt, 7);
    else {
      this.face(yaw, dt, 5);
      const o = yaw + this.side * 1.57;
      this.vx = damp(this.vx, Math.sin(o) * this.speed * 0.3, 4, dt);
      this.vz = damp(this.vz, Math.cos(o) * this.speed * 0.3, 4, dt);
      this.moving = true;
      if (Math.random() < dt * 0.4) this.side *= -1;
    }
  }
  /* every attack is announced: color on the ground, a flash, a sound */
  begin(kind, yaw) {
    const G = this.G,
      t = this.tg,
      g = this.kin.gene;
    this.yaw = yaw;
    this.winding = { kind, t: 0, yaw, x: t.pos.x, z: t.pos.z };
    const E = ELEMENTS[this.element],
      hot = 0xff6a4a;
    if (kind === 'swipe') {
      this.winding.dur = WILD.swipe.warn;
      this.warn = G.fx.marks.add(
        MARK.warn,
        this.pos.x,
        this.pos.z,
        2.3 + this.radius * 0.5,
        hot,
        this.winding.dur + 0.05,
        { shape: ['cone', 0.62], yaw },
      );
      this.rig.play('bite', this.winding.dur * 2);
    } else if (kind === 'slam') {
      this.winding.dur = WILD.slam.warn;
      this.warn = G.fx.marks.add(
        MARK.warn,
        this.pos.x,
        this.pos.z,
        WILD.slam.radius,
        hot,
        this.winding.dur + 0.05,
      );
      this.rig.play('slam', this.winding.dur * 1.7);
    } else {
      const M = MOVES[g.move];
      this.winding.dur = WILD.move.warn;
      if (M.warn) {
        const s = M.warn,
          at = s.at === 'target' ? t.pos : this.pos;
        this.warn = G.fx.marks.add(MARK.warn, at.x, at.z, s.r, hot, this.winding.dur + 0.05, {
          shape: s.shape,
          yaw,
        });
      }
      this.rig.play(M.act, this.winding.dur * 1.9);
      this.km.u.uFlashCol.value.set(E.glow);
      this.km.u.uFlash.value = 0.7;
    }
    G.audio.play(kind === 'swipe' ? 'tick' : 'charge', { at: this.pos });
  }
  windup(dt) {
    const w = this.winding,
      G = this.G;
    w.t += dt;
    this.face(w.yaw, dt, 12);
    if (w.t < w.dur) return;
    this.winding = null;
    this.warn = null;
    const g = this.kin.gene;
    this.km.u.uFlashCol.value.set(0xffffff);
    if (w.kind === 'slam') {
      this.busy = 0.8;
      this.slamT = rand(...WILD.slam.gap);
      this.swipeT = Math.max(this.swipeT, 0.8);
      G.shake(0.45, this.pos);
      G.audio.play('boom', { at: this.pos });
      G.haptic(24);
      G.fx.dust(this.pos, 14, 4.5);
      G.fx.marks.add(
        MARK.wave,
        this.pos.x,
        this.pos.z,
        WILD.slam.radius * 1.15,
        ELEMENTS[this.element].color,
        0.45,
      );
      for (const f of G.foesOf('wild'))
        if (f.alive && dist2(this.pos, f.pos) < WILD.slam.radius + f.radius * 0.5)
          G.fight.strike(this, f, {
            power: this.power * WILD.slam.power,
            el: this.element,
            push: 9,
            heavy: true,
          });
    } else if (w.kind === 'swipe') {
      this.busy = 0.45;
      this.swipeT = rand(...WILD.swipe.gap);
      this.push(Math.sin(w.yaw) * 7, Math.cos(w.yaw) * 7);
      G.audio.play('bite', { at: this.pos });
      G.fight.later(0.07, () => {
        if (!this.alive || this.bound) return;
        for (const f of G.foesOf('wild'))
          if (
            f.alive &&
            dist2(this.pos, f.pos) < 2.1 + this.radius * 0.5 + f.radius &&
            Math.abs(wrap(angleTo(this.pos, f.pos) - w.yaw)) < 0.85
          )
            G.fight.strike(this, f, {
              power: this.power * 1.0,
              el: this.element,
              push: 5,
              mark: false,
            });
      });
    } else {
      this.moveT = rand(...WILD.move.gap);
      this.swipeT = Math.max(this.swipeT, 0.9);
      G.fight.cast(this, this.tg, g.move, {
        now: true,
        power: WILD.move.power * (['quake', 'burst', 'spikes'].includes(g.move) ? 1 : 0.92),
        aim: { yaw: w.yaw, x: w.x, z: w.z },
      });
      this.busy = 0.7;
    }
  }
  dispose() {
    this.unwarn();
    super.dispose();
  }
}

/* Keeps each glade stocked, and quiet while you are far away. */
export class Nests {
  constructor(G) {
    this.G = G;
    this.z = {};
    for (const k in ZONES) if (ZONES[k].wild) this.z[k] = { out: [], wait: 0, first: true };
  }
  update(dt) {
    const G = this.G,
      P = G.player.pos;
    for (const k in this.z) {
      const Z = ZONES[k],
        n = this.z[k],
        d = Math.hypot(P.x - Z.x, P.z - Z.z);
      n.out = n.out.filter(w => !w.gone);
      if (d > Z.r + 34) {
        for (const w of n.out) w.dispose();
        if (n.out.length) {
          G.wilds = G.wilds.filter(w => !w.gone);
          n.out = [];
        }
        n.first = true;
        continue;
      }
      if (d > Z.r + 24 || G.nestsOff) continue;
      n.wait -= dt;
      const cap = G.save.quest < 3 && k === 'first' && !G.army ? 2 : Z.count;
      if (n.out.length < cap && (n.first || n.wait < 0)) {
        const w = this.spawn(k, n.first);
        if (w) {
          n.out.push(w);
          if (n.out.length >= cap) n.first = false;
          n.wait = WILD.respawn * rand(0.8, 1.3) * (G.army ? ARMY.respawn : 1);
        }
      }
    }
  }
  spawn(k, any) {
    const G = this.G,
      Z = ZONES[k];
    for (let i = 0; i < 24; i++) {
      const a = rand(0, TAU),
        r = Math.sqrt(Math.random()) * (Z.r - 3),
        x = Z.x + Math.cos(a) * r,
        z = Z.z + Math.sin(a) * r;
      if (edgeDist(x, z) > -1.4 || groundHeight(x, z) < -0.9) continue;
      if (Math.hypot(x - G.player.pos.x, z - G.player.pos.z) < (any ? 9 : 14)) continue;
      if (G.army?.crowded(x, z)) continue;
      if (this.z[k].out.some(o => Math.hypot(o.pos.x - x, o.pos.z - z) < 4)) continue;
      if (G.world.shrines.some(s => Math.hypot(s.x - x, s.z - z) < 5)) continue;
      const p = { x, z },
        id = this.species(k),
        level = Math.round(rand(Z.level[0], Z.level[1] + 0.49)) + G.wildBonus();
      G.world.confine(p, 0.7);
      if (G.army) return G.addWild(id, level, k, p.x, p.z, { hp: 1.55 * ARMY.wildHp });
      if (
        G.quest > 3 &&
        Math.random() < WONDER.gold * (1 + G.perk('gilt')) * (1 + G.world.hours.night)
      ) {
        G.save.met[id] ||= 1;
        return G.addKin(gild(wildKin(id, level).gene), level, k, p.x, p.z, { hp: 2 });
      }
      const w = G.addWild(id, level, k, p.x, p.z);
      if (
        G.quest > 5 &&
        Math.random() < WONDER.champion &&
        !G.wilds.some(o => o.elite && o.home === k)
      )
        crown(w, anyTrick());
      return w;
    }
    return null;
  }
  species(k) {
    const G = this.G,
      L = ZONES[k].wild;
    if (k === 'first' && G.save.quest < 4 && !G.army) return G.starterFoe();
    if (G.save.flags.freed && Math.random() < 0.22) return pick(Object.keys(SPECIES));
    return pick(L);
  }
}

/* ============================== SELVEDGE, WARDEN OF THE HEM ============================== */
export class Warden extends Actor {
  constructor(G) {
    const gene = speciesGene('warden', WARDEN);
    gene.seed = 3;
    const kin = makeKin(gene, 4);
    kin.name = 'Selvedge';
    super(G, kin, 'wild', SPOTS.boss[0], SPOTS.boss[1]);
    this.isBoss = true;
    this.yaw = 0;
    this.phase = 0;
    this.awake = false;
    this.maxHp = BOSS.hp;
    this.hp = BOSS.hp;
    this.power = BOSS.power;
    this.guard = 12;
    this.speed = 5.2;
    this.willMax = BOSS.will;
    this.will = BOSS.will;
    this.km.hush = 0.92;
    this.km.u.uMood.value = 0.3;
    this.km.inkColor(0x4a4468, 1.4);
    this.atkT = 2;
    this.last = null;
    this.pullable = false;
    this.angry = false;
    this.rig.pose = 'rest';
    this.floor = [0.66, 0.33, 0];
    this.element = 'prism';
    this.scale = 2.5;
    this.km.group.scale.setScalar(this.scale);
    this.height = this.km.meta.top * this.scale * 0.72;
    this.radius = 0.95;
  }
  wakeUp() {
    this.maxHp = this.hp = Math.round(this.maxHp * this.G.perks.ease.hp);
    this.awake = true;
    this.angry = true;
    this.rig.pose = null;
    this.busy = 2.4;
    this.atkT = 0.7;
    this.steel = 8;
    this.G.fight.later(0.9, () => this.roar());
  }
  roar(d = 1.7) {
    const G = this.G;
    this.rig.play('roar', d);
    G.audio.play('roar', { at: this.pos });
    G.shake(0.5, this.pos);
    G.haptic([40, 60, 80]);
    G.fx.marks.add(MARK.wave, this.pos.x, this.pos.z, 11, 0xe8e4ff, 0.9);
    G.fx.silk(this.pos, 30, 6, 2);
  }
  onHurt() {
    const low = this.maxHp * this.floor[this.phase];
    if (this.hp <= Math.max(1, low) && !this.pullable) {
      this.hp = Math.max(1, low);
      this.stagger();
    }
  }
  stagger() {
    this.unwarn();
    this.pullable = true;
    this.dazed = BOSS.dazeTime;
    this.rig.pose = 'dazed';
    this.busy = 0;
    this.G.fight.clear();
    this.G.hud.shout('Pull the pale thread!', this.head().clone(), '#FFE9A8');
    this.G.audio.play('daze', { at: this.pos });
    this.G.tell('pull');
    this.G.hitStop(0.12, 0.4);
  }
  onDazed() {
    this.unwarn();
    if (!this.pullable) {
      this.dazed = BOSS.stagger;
      this.steel = BOSS.steel;
    }
  }
  onUndazed() {
    if (this.pullable && !this.bound) {
      this.pullable = false;
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.09);
      this.roar(1.2);
      this.busy = 1.3;
      this.G.hud.toast('Selvedge gathers itself. Wear it down again');
    }
  }
  onDrop() {
    if (this.dazed <= 0) this.onUndazed();
  }
  /* one of three pale threads comes free */
  onPulled() {
    const G = this.G;
    this.pullable = false;
    this.dazed = 0;
    this.rig.pose = null;
    this.will = this.willMax;
    this.phase++;
    this.km.hush = [0.92, 0.6, 0.3, 0][this.phase];
    G.fx.silk(this.pos, 60, 7, 2);
    G.fx.marks.add(MARK.wave, this.pos.x, this.pos.z, 12, 0xffe0a0, 0.9);
    G.audio.play('freed', { at: this.pos });
    G.haptic([20, 40, 20, 40, 60]);
    G.hitStop(0.15, 0.5);
    G.healAll(0.35);
    if (this.phase >= 3) return this.freed();
    this.busy = 2.2;
    this.atkT = 0.4;
    this.steel = 8;
    this.st.freeze = 0;
    G.fight.later(0.7, () => this.roar());
    G.hud.shout(
      this.phase === 1 ? 'One thread pulled' : 'Two threads pulled',
      this.head().clone(),
      '#FFE9A8',
    );
    for (let i = 0; i < 2; i++)
      G.fight.later(2 + i * 0.4, () => {
        if (this.phase < 3 && G.bossFight) {
          const a = rand(0, TAU),
            id = pick(Object.keys(SPECIES));
          G.addWild(
            id,
            4 + this.phase,
            'hem',
            this.pos.x + Math.cos(a) * 6,
            this.pos.z + Math.sin(a) * 6,
            { minion: true, hp: 0.8 },
          ).alert();
        }
      });
  }
  freed() {
    const G = this.G;
    this.angry = false;
    this.awake = false;
    this.safe = 1e9;
    this.busy = 1e9;
    this.unwarn();
    this.km.u.uMood.value = -0.7;
    this.km.resetInk();
    G.wardenFreed(this);
  }
  unwarn() {
    for (const k of this.warns || []) this.G.fx.marks.end(k);
    this.warns = [];
    this.plan = null;
    this.windT = 0;
  }
  update(dt) {
    const G = this.G,
      P = G.player;
    this.safe = this.awake ? 0 : 1e9;
    if (this.steel > 0) this.steel -= dt;
    if (!this.awake) {
      if (this.freedNow) {
        this.face(angleTo(this.pos, P.pos), dt, 1.5);
        this.lookAt = { x: P.pos.x, y: P.pos.y, z: P.pos.z, h: 1 };
      }
      this.tick(dt);
      return;
    }
    if (this.bound || this.dazed > 0 || this.st.stun > 0) {
      this.tick(dt);
      return;
    }
    this.lookAt = { x: P.pos.x, y: P.pos.y, z: P.pos.z, h: 1 };
    if (P.down) {
      this.unwarn();
      this.tick(dt);
      return;
    }
    if (this.plan) this.plan(dt);
    else if (this.busy <= 0) {
      const d = dist2(this.pos, P.pos),
        yaw = angleTo(this.pos, P.pos);
      this.atkT -= dt;
      if (d > 5.2) this.go(yaw, 0.55 + this.phase * 0.12, dt, 3);
      else {
        this.face(yaw, dt, 2.6);
        const o = yaw + 1.4;
        this.vx = damp(this.vx, Math.sin(o) * 0.9, 3, dt);
        this.vz = damp(this.vz, Math.cos(o) * 0.9, 3, dt);
        this.moving = true;
      }
      if (this.atkT <= 0) this.choose(d, yaw);
    }
    this.tick(dt);
  }
  choose(d, yaw) {
    const L = [];
    if (d < 6.5) L.push('sweep', 'sweep');
    if (d < 10) L.push('stomp');
    if (d > 5) L.push('charge', 'charge');
    if (this.phase > 0) L.push('rain');
    if (this.phase > 1 && this.last !== 'rain') L.push('rain', 'charge');
    const c = pick(L.filter(x => x !== this.last)) || L[0] || 'charge';
    this.last = c;
    this.atkT = BOSS.gap[this.phase] * rand(0.85, 1.2);
    this[c](yaw);
  }
  wind(dur, act, done, sound = 'charge') {
    this.rig.play(act, dur * 1.9);
    this.G.audio.play(sound, { at: this.pos });
    this.km.u.uFlashCol.value.set(0xffb08a);
    this.km.u.uFlash.value = 0.6;
    let t = 0;
    this.plan = dt => {
      t += dt;
      if (t >= dur) {
        this.plan = null;
        this.warns = [];
        this.km.u.uFlashCol.value.set(0xffffff);
        done();
      }
    };
  }
  hitAll(test, dmg, o = {}) {
    for (const f of this.G.foesOf('wild'))
      if (f.alive && test(f))
        this.G.fight.strike(this, f, {
          power: this.power * dmg,
          push: 9,
          heavy: true,
          el: null,
          ...o,
        });
  }
  sweep(yaw) {
    const B = BOSS.sweep,
      G = this.G;
    this.yaw = yaw;
    this.warns = [
      G.fx.marks.add(MARK.warn, this.pos.x, this.pos.z, B.radius, 0xff6a4a, B.warn + 0.05, {
        shape: ['cone', B.half],
        yaw,
      }),
    ];
    this.wind(B.warn, 'sweep', () => {
      this.busy = 0.55;
      G.audio.play('swingBig', { at: this.pos });
      G.shake(0.2, this.pos);
      for (let i = 0; i < 26; i++) {
        const a = yaw + rand(-B.half, B.half),
          r = rand(2, B.radius);
        G.fx.add.add(
          this.pos.x + Math.sin(a) * r,
          this.pos.y + rand(0.4, 1.6),
          this.pos.z + Math.cos(a) * r,
          Math.cos(a) * 6,
          0,
          -Math.sin(a) * 6,
          0.35,
          0.8,
          0xe6e0ff,
          { shape: 6, rot: a, spin: 2 },
        );
      }
      this.hitAll(
        f =>
          dist2(this.pos, f.pos) < B.radius + f.radius &&
          Math.abs(wrap(angleTo(this.pos, f.pos) - yaw)) < B.half + 0.08,
        B.dmg,
      );
    });
  }
  stomp() {
    const B = BOSS.stomp,
      G = this.G;
    this.warns = [G.fx.marks.add(MARK.warn, this.pos.x, this.pos.z, 3.2, 0xff6a4a, B.warn + 0.05)];
    this.wind(B.warn, 'slam', () => {
      this.busy = 0.8;
      const x = this.pos.x,
        z = this.pos.z,
        waves = this.phase > 1 ? 2 : 1;
      G.shake(0.5, this.pos);
      G.audio.play('boom', { at: this.pos });
      G.haptic(30);
      G.fx.dust(this.pos, 16, 5);
      this.hitAll(f => dist2(this.pos, f.pos) < 3.2 + f.radius, B.dmg * 1.2);
      for (let w = 0; w < waves; w++)
        G.fight.later(w * 0.65, () => {
          const T = B.radius / B.speed,
            hit = new Set();
          if (w) G.audio.play('thud', { at: this.pos });
          G.fx.marks.add(MARK.wave, x, z, B.radius, 0xff9a7a, T, { prog: null });
          let r = 0;
          G.fight.add((dt, t) => {
            const q = 1 - (1 - clamp(t / T)) ** 1.6;
            r = q * B.radius;
            for (const f of G.foesOf('wild')) {
              if (!f.alive || hit.has(f)) continue;
              const d = Math.hypot(f.pos.x - x, f.pos.z - z);
              if (Math.abs(d - r) < 0.55 + f.radius * 0.5 && r > 2.6) {
                if (f.isPlayer && f.dodgeSafe > 0) {
                  hit.add(f);
                  G.perfectDodge(this);
                  continue;
                }
                hit.add(f);
                G.fight.strike(this, f, { power: this.power * B.dmg, push: 6, heavy: true });
              }
            }
            return t < T;
          });
        });
    });
  }
  charge(yaw) {
    const B = BOSS.charge,
      G = this.G;
    this.yaw = yaw;
    this.warns = [
      G.fx.marks.add(MARK.warn, this.pos.x, this.pos.z, B.len, 0xff6a4a, B.warn + 0.05, {
        shape: ['line', B.wide],
        yaw,
      }),
    ];
    this.wind(B.warn, 'dash', () => {
      const x0 = this.pos.x,
        z0 = this.pos.z,
        T = 0.62,
        hit = new Set();
      this.busy = T + 0.6;
      this.rig.play('dash', T);
      this.rig.speed = 1.5;
      G.audio.play('swingBig', { at: this.pos });
      G.fight.add((dt, t) => {
        if (this.gone || this.pullable) return false;
        const q = clamp(t / T),
          e = q * q * (3 - 2 * q);
        this.pos.x = x0 + Math.sin(yaw) * B.len * e;
        this.pos.z = z0 + Math.cos(yaw) * B.len * e;
        G.world.confine(this.pos, 1.4);
        G.fx.dust(this.pos, 2, 2.4);
        for (const f of G.foesOf('wild'))
          if (f.alive && !hit.has(f) && dist2(this.pos, f.pos) < B.wide + f.radius * 0.6) {
            hit.add(f);
            G.fight.strike(this, f, { power: this.power * B.dmg, push: 11, heavy: true });
          }
        G.kick?.(0.04);
        return q < 1;
      });
    });
  }
  rain() {
    const B = BOSS.rain,
      G = this.G,
      P = G.player.pos,
      spots = [[P.x, P.z]];
    for (const c of G.skein) if (c.alive && !c.away) spots.push([c.pos.x, c.pos.z]);
    while (spots.length < B.count + this.phase * 2)
      spots.push([P.x + rand(-7, 7), P.z + rand(-7, 7)]);
    this.rig.play('roar', 1.2);
    this.busy = 1.1;
    G.audio.play('charge', { at: this.pos });
    spots.forEach(([x, z], i) =>
      G.fight.later(i * 0.12, () => {
        if (this.pullable || !this.awake) return;
        G.fx.marks.add(MARK.warn, x, z, B.radius, 0xff6a4a, B.warn);
        G.fight.later(B.warn, () => {
          const p = V().set(x, groundHeight(x, z), z);
          G.fx.beam(V().set(x, p.y + 9, z), 0, Math.PI / 2, 9, 0.5, 0xe6e0ff, 0.28);
          G.fx.silk(p, 16, 4, 0.3);
          G.fx.marks.add(MARK.wave, x, z, B.radius * 1.15, 0xe6e0ff, 0.35);
          G.audio.play('thud', { at: p });
          this.hitAll(
            f => Math.hypot(f.pos.x - x, f.pos.z - z) < B.radius + f.radius * 0.5,
            B.dmg,
            { push: 4 },
          );
        });
      }),
    );
  }
}
