// PLAYER — you, the weaver.
import * as THREE from '../three.js';
import { Human, DYES } from '../kin/human.js';
import { ELEMENTS } from '../kin/elements.js';
import { PLAYER, BIND } from '../config.js';
import { MARK, SHAPE, cocoonMesh } from './fx.js';
import { groundHeight } from '../world/ground.js';
import { POOL_LEVEL } from '../world/layout.js';
import { input } from '../core/input.js';
import { settings } from '../core/save.js';
import { clamp, damp, wrap, turnTo, angleTo, dist2, rand, TAU } from '../core/util.js';

const v = new THREE.Vector3(),
  w = new THREE.Vector3();
export class Player {
  constructor(G) {
    this.G = G;
    this.isPlayer = true;
    this.team = 'ally';
    this.element = null;
    this.st = { burn: 0, slow: 0, weaken: 0, guardDown: 0, shield: 0, root: 0, stun: 0 };
    this.guard = 8;
    this.radius = PLAYER.radius;
    this.height = 1.5;
    this.dress();
    this.vx = this.vz = this.kx = this.kz = 0;
    this.yaw = Math.PI;
    this.mercy = 0;
    this.dodgeSafe = 0;
    this.dodgeT = 0;
    this.charges = PLAYER.dodge.charges;
    this.did = { swing: 0, dodge: 0 }; // nobody needs a tip about what they are already doing
    this.chargeT = 0;
    this.swing = null;
    this.combo = 0;
    this.comboT = 0;
    this.buffer = 0;
    this.held = false;
    this.infuse = null;
    this.bonus = 0;
    this.down = false;
    this.stepT = 0;
    this.level = 1;
    this.maxHp = PLAYER.hp;
    this.hp = this.maxHp;
  }
  dress() {
    const old = this.h;
    this.h = new Human({ ...(DYES[settings.cloak] || DYES.weld), ghost: true });
    this.G.scene.add(this.h.group);
    if (old) {
      this.h.group.position.copy(old.group.position);
      old.dispose();
    }
    this.pos = this.h.group.position;
    this.rig = this.h.rig;
    this.setGlow();
  }
  setLevel(n, full) {
    const k = this.hp / this.maxHp;
    this.level = n;
    this.maxHp = PLAYER.hp + PLAYER.hpPerLevel * (n - 1) + this.G.perk('hp');
    this.power = PLAYER.power + PLAYER.powerPerLevel * (n - 1);
    this.guard = 8 + n * 0.8;
    this.hp = full ? this.maxHp : Math.max(1, this.maxHp * k);
  }
  get alive() {
    return !this.down;
  }
  center(o = v) {
    return o.set(this.pos.x, this.pos.y + 0.8, this.pos.z);
  }
  push(x, z) {
    this.kx += x * 0.6;
    this.kz += z * 0.6;
  }
  setGlow() {
    this.h.setGlow(this.infuse ? ELEMENTS[this.infuse.el].glow : 0xffe0a0);
  }
  imbue(el) {
    this.infuse = { el, t: PLAYER.infuse };
    this.setGlow();
    this.G.fx.burst(this.h.staffPoint(0.8, w), el, 12, 0.8);
  }
  get maxCharges() {
    return PLAYER.dodge.charges + this.G.perk('pips');
  }
  get free() {
    return !this.down && !this.dodgeT && !this.G.paused;
  }

  /* ---------- swinging ---------- */
  attack() {
    if (!this.free || this.G.bind.on) return;
    if (this.swing) {
      this.buffer = 0.3;
      return;
    }
    this.startSwing();
  }
  startSwing() {
    if (this.comboT <= 0) this.combo = 0;
    const combo = this.G.perk('spin') ? [...PLAYER.combo, PLAYER.spin] : PLAYER.combo,
      S = combo[this.combo % combo.length],
      tg = this.G.aim(PLAYER.lunge + 1.2);
    this.buffer = 0;
    if (tg) this.yaw = angleTo(this.pos, tg.pos);
    else if (Math.hypot(input.x, input.y) > 0.2) this.yaw = this.G.cam.dirOf(input.x, input.y);
    this.swing = { S, t: 0, hit: false, tg };
    this.rig.play(S.act, S.dur);
    this.G.audio.play(S.heavy ? 'swingBig' : 'swing', { at: this.pos });
    this.did.swing++;
    this.combo = (this.combo + 1) % combo.length;
    this.comboT = S.dur + PLAYER.comboWindow;
  }
  land(S) {
    const G = this.G,
      el = G.perks.dye(this.infuse?.el || null),
      reach = S.reach + G.perk('reach'),
      bonus = this.bonus > 0 ? PLAYER.perfect.bonus : 1;
    let n = 0;
    G.finds.smash(this.pos.x, this.pos.z, reach, this.yaw, S.arc);
    for (const f of G.foesOf('ally')) {
      if (!f.alive || (f.isKnot && f.pos.y > this.pos.y + 2.4)) continue; // too high for a staff
      const d = dist2(this.pos, f.pos);
      if (
        d > reach + f.radius ||
        Math.abs(wrap(angleTo(this.pos, f.pos) - this.yaw)) > S.arc / 2 + 0.25
      )
        continue;
      G.fight.strike(this, f, {
        power: this.power * S.dmg * bonus,
        base: this.power * 1.1,
        el,
        will: S.will * (bonus > 1 ? 1.5 : 1),
        push: S.heavy ? 5.5 : 2,
        heavy: S.heavy,
        kind: S.spin ? 'spin' : null,
        mark: S.heavy || !f.mark || f.reactT <= 0,
      });
      n++;
    }
    if (n) {
      this.bonus = 0;
      G.haptic(S.heavy ? 22 : 9);
    }
    if (S.heavy) {
      const x = this.pos.x + Math.sin(this.yaw) * 1.3,
        z = this.pos.z + Math.cos(this.yaw) * 1.3;
      G.fx.marks.add(MARK.wave, x, z, 1.7, el ? ELEMENTS[el].color : 0xffe0a0, 0.3);
      G.fx.dust(w.set(x, groundHeight(x, z), z), 6, 2.2);
      if (!n) G.audio.play('thud', { at: this.pos });
      G.perks.heavy(x, z, this.yaw, n);
    }
  }

  /* ---------- dodging ---------- */
  dodge() {
    if (this.down || this.dodgeT > 0 || this.charges < 1 || this.G.paused) return;
    const D = PLAYER.dodge;
    if (this.G.bind.on) this.G.bind.drop('slip');
    this.swing = null;
    this.buffer = 0;
    this.did.dodge++;
    this.charges--;
    this.dodgeT = D.time;
    this.dodgeSafe = D.safe + this.G.perk('late') + this.G.perks.ease.late;
    const m = Math.hypot(input.x, input.y);
    this.dodgeYaw =
      m > 0.2 ? this.G.cam.dirOf(input.x, input.y) : this.yaw + (this.G.lock ? Math.PI : 0);
    this.dodgeBack = m <= 0.2 && !!this.G.lock;
    this.yaw = this.dodgeBack ? this.dodgeYaw + Math.PI : this.dodgeYaw;
    this.rig.play('dodge', D.time);
    this.G.army?.leap(this.dodgeYaw);
    this.G.audio.play('dodge', { at: this.pos });
    this.G.fx.dust(this.pos, 5, 1.8);
    this.G.haptic(6);
  }

  hurt(d, from, src) {
    const G = this.G;
    G.chain.cut();
    if (G.bout) G.bout.hurt++;
    G.perks.hurt(src);
    this.mercy = PLAYER.mercy;
    this.rig.hit();
    this.h.flash(0.9);
    this.swing = null;
    this.buffer = 0;
    this.kx += Math.sin(from) * 4;
    this.kz += Math.cos(from) * 4;
    G.shake(0.25, this.pos);
    G.hud.hurt();
    G.audio.play('hurt');
    G.haptic(35);
    G.bind.jolt();
    if (this.hp <= 0) this.fall();
  }
  fall() {
    if (this.down) return;
    this.hp = 0;
    this.down = true;
    this.rig.pose = 'down';
    this.G.onFall();
  }
  rise() {
    this.down = false;
    this.rig.pose = null;
    this.hp = this.maxHp;
    this.mercy = 2;
    this.h.u.uBlink.value = 0;
    for (const k in this.st) this.st[k] = 0;
  }

  update(dt) {
    const G = this.G,
      P = this.pos,
      r = this.rig;
    for (const k in this.st) if (this.st[k] > 0) this.st[k] -= dt;
    this.mercy -= dt;
    this.dodgeSafe -= dt;
    this.bonus -= dt;
    this.comboT -= dt;
    this.buffer -= dt;
    this.mark = null;
    if (this.st.burn > 0 && (this.burnTick = (this.burnTick || 0) - dt) <= 0) {
      this.burnTick = 0.7;
      G.fight.chip(this, 2, 'ember');
    }
    if (this.infuse && (this.infuse.t -= dt) <= 0) {
      this.infuse = null;
      this.setGlow();
    }
    if (
      this.charges < this.maxCharges &&
      (this.chargeT += dt * (G.skeinHas('tailwind') ? 1.45 : 1) * (1 + G.perk('roll'))) >=
        PLAYER.dodge.recharge
    ) {
      this.chargeT = 0;
      this.charges++;
    }
    if (!this.down && !G.fighting && !G.night && G.calmT > 4 && this.hp < this.maxHp)
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * PLAYER.outOfFightRegen * dt);
    let m = this.down || G.frozen ? 0 : Math.min(1, Math.hypot(input.x, input.y)),
      top =
        PLAYER.speed *
        (G.skeinHas('swift') ? 1.1 : 1) *
        (1 + G.perk('speed')) *
        (this.st.slow > 0 ? 0.65 : 1) *
        (groundHeight(P.x, P.z) < POOL_LEVEL - 0.1 ? 0.78 : 1);
    if (G.guide && !this.down) {
      const d = dist2(P, G.guide);
      if (d > 0.3) {
        m = 0.6;
        this.yaw = turnTo(this.yaw, angleTo(P, G.guide), 8 * dt);
      }
    } // cutscene walking
    let turned = 0;
    if (this.dodgeT > 0) {
      this.dodgeT -= dt;
      G.finds.smash(P.x, P.z, 0.5);
      const s = PLAYER.dodge.speed * clamp(this.dodgeT / PLAYER.dodge.time + 0.35, 0, 1);
      this.vx = Math.sin(this.dodgeYaw) * s;
      this.vz = Math.cos(this.dodgeYaw) * s;
      if (this.dodgeT <= 0) {
        this.dodgeT = 0;
        this.h.flash(0);
      }
    } else if (this.swing) {
      const q = this.swing,
        S = q.S;
      q.t += dt;
      const f = q.t / S.dur;
      if (q.tg?.alive) this.yaw = turnTo(this.yaw, angleTo(P, q.tg.pos), 9 * dt);
      const gap = q.tg?.alive ? dist2(P, q.tg.pos) - q.tg.radius - 1.05 : 0,
        go =
          q.t < S.at ? (q.tg ? clamp(gap / Math.max(0.03, S.at - q.t), 0, 11) : S.step / S.at) : 0;
      this.vx = Math.sin(this.yaw) * go;
      this.vz = Math.cos(this.yaw) * go;
      if (!q.hit && q.t >= S.at) {
        q.hit = true;
        this.land(S);
      }
      if (q.t > 0.03 && f < 0.75)
        G.fx.trail.push(this.h.staffPoint(1, v).clone(), this.h.staffPoint(0.35, w));
      G.fx.trail.u.uCol.value.set(this.infuse ? ELEMENTS[this.infuse.el].glow : 0xffe3a6);
      if ((this.buffer > 0 || this.held) && f > 0.74) {
        this.swing = null;
        this.startSwing();
      } else if (f >= 1 || (f > 0.72 && m > 0.35)) this.swing = null;
    } else {
      const b = G.bind.on;
      if (b) {
        m *= BIND.moveSpeed;
        const t = G.bind.tg;
        if (t) this.yaw = turnTo(this.yaw, angleTo(P, t.pos), 10 * dt);
      }
      let dir = G.guide ? this.yaw : m > 0.02 ? G.cam.dirOf(input.x, input.y) : this.yaw;
      if (m > 0.02 && !b && !G.guide) {
        const o = this.yaw;
        this.yaw = turnTo(this.yaw, dir, 13 * dt);
        turned = wrap(this.yaw - o) / dt;
      }
      this.vx = damp(this.vx, Math.sin(dir) * top * m, 14, dt);
      this.vz = damp(this.vz, Math.cos(dir) * top * m, 14, dt);
      if (this.buffer > 0 && !this.down) this.startSwing();
      else if (this.held && this.free && !b && G.fighting) this.startSwing();
    }
    const f = Math.exp(-8 * dt);
    this.kx *= f;
    this.kz *= f;
    P.x += (this.vx + this.kx) * dt;
    P.z += (this.vz + this.kz) * dt;
    G.world.confine(P, this.radius);
    const h = groundHeight(P.x, P.z);
    P.y = Math.abs(P.y - h) > 1.2 ? h : damp(P.y, h, 20, dt);
    for (const q of G.foesOf('ally'))
      if (q.alive && !q.ghost && this.dodgeT <= 0) {
        const d = dist2(P, q.pos),
          mi = q.radius * 0.8 + this.radius;
        if (d < mi && d > 0.01) {
          P.x += ((P.x - q.pos.x) / d) * (mi - d);
          P.z += ((P.z - q.pos.z) / d) * (mi - d);
        }
      }
    // footsteps, splashes and animation
    const sp = Math.hypot(this.vx, this.vz);
    if (!this.dodgeT && sp > 1) {
      this.stepT -= dt * sp;
      if (this.stepT <= 0) {
        this.stepT = 2.1;
        const wet = h < POOL_LEVEL;
        G.audio.play(wet ? 'splash' : 'step', { v: 0.5 });
        if (wet)
          for (let i = 0; i < 4; i++)
            G.fx.add.add(
              P.x,
              POOL_LEVEL,
              P.z,
              rand(-1, 1),
              rand(1, 2.4),
              rand(-1, 1),
              0.4,
              0.16,
              0xcff6ff,
              { grav: 9 },
            );
        else if (sp > 3.5 && Math.random() < 0.6) G.fx.dust(P, 1, 0.5);
      }
    }
    r.speed = this.dodgeT > 0 || this.swing ? 0 : sp / PLAYER.speed;
    r.turn = damp(r.turn, turned, 8, dt);
    r.ready = damp(r.ready, G.fighting && !this.down ? 1 : 0, 5, dt);
    r.pose = this.down ? 'down' : G.bind.on ? 'bind' : null;
    r.tension = G.bind.tension;
    const lk = G.lock || (G.fighting && G.aim(7));
    r.look[0] = damp(
      r.look[0],
      lk && !this.swing ? clamp(wrap(angleTo(P, lk.pos) - this.yaw), -0.9, 0.9) : 0,
      6,
      dt,
    );
    this.h.group.rotation.y =
      this.yaw + (this.swing?.S.spin ? clamp(this.swing.t / this.swing.S.dur / 0.72) * TAU : 0);
    if (this.charged && Math.random() < dt * 26)
      G.fx.mote(this.h.staffPoint(rand(0.7, 1), v), 0xffc060, 0.36, 0.4);
    this.h.group.visible =
      !(
        this.mercy > 0 &&
        this.mercy < PLAYER.mercy - 0.12 &&
        !this.down &&
        Math.floor(this.mercy * 16) % 2 === 0 &&
        this.mercy < 3
      ) || this.dodgeT > 0;
    r.update(dt);
    if (this.dodgeT > 0 && Math.random() < 0.8) {
      this.center(v);
      G.fx.add.add(v.x, v.y, v.z, 0, 0, 0, 0.22, 0.8, 0xbfd0ff, { a: 0.35, grow: -0.4 });
    }
  }
}

/* ============================== BINDING: wind when it is calm, ease off when it thrashes ============================== */
export class Bind {
  constructor(G) {
    this.G = G;
    this.on = false;
    this.g = 0;
    this.tension = 0;
    this.tg = null;
    this.cool = 0;
    this.cocoon = cocoonMesh();
    G.scene.add(this.cocoon);
    this.holding = false;
    this.slack = 0;
    this.spin = 0;
  }
  candidate() {
    const G = this.G;
    let best = null,
      bd = BIND.reach + G.perk('bindReach');
    for (const f of G.foesOf('ally')) {
      if (!f.alive || f.sack || (f.isBoss && !f.pullable)) continue;
      const d =
        dist2(G.player.pos, f.pos) -
        f.radius * 0.5 -
        (f === G.lock ? 3 : 0) -
        (f.dazed > 0 ? 2.5 : 0);
      if (d < bd) {
        bd = d;
        best = f;
      }
    }
    return best;
  }
  press() {
    this.holding = true;
    const G = this.G;
    if (this.on || !G.player.free || this.cool > 0 || G.frozen) return;
    const t = this.candidate();
    if (!t) {
      G.hud.hint('No wild kin close enough to bind');
      G.audio.play('no');
      return;
    }
    if (!t.isBoss) {
      if (G.save.spools <= 0) {
        G.hud.hint('Out of thread. Rest at a lantern shrine or calm wild kin to find more');
        G.audio.play('no');
        return;
      }
      if (G.save.kin.length >= G.C.COMPANION.keep) {
        G.hud.hint('Your loom is full. Release or weave some kin first');
        G.audio.play('no');
        return;
      }
      G.save.spools--;
    }
    this.on = true;
    this.tg = t;
    this.g = 0.04;
    this.tension = 0;
    this.slack = 0;
    this.thrash = 0;
    this.phase = 'calm';
    this.phaseT = rand(...BIND.calm) * 0.8;
    G.player.swing = null;
    t.bound = true;
    t.busy = 0;
    if (!(t.dazed > 0)) t.rig.pose = 'bound';
    if (G.perk('snare') && !t.isBoss)
      G.fight.within('ally', G.player.pos.x, G.player.pos.z, 7, f => {
        if (f === t || f.isBoss) return;
        f.st.root = Math.max(f.st.root || 0, 0.8 + 0.9 * G.perk('snare'));
        G.fx.marks.add(
          MARK.roots,
          f.pos.x,
          f.pos.z,
          f.radius + 0.7,
          0xffe2a0,
          0.8 + 0.9 * G.perk('snare'),
        );
      });
    G.audio.play('threadOut', { at: G.player.pos });
    G.audio.loop('wind', true);
    G.tell('bindStart', t);
    G.lockOn(t);
    this.cocoon.visible = true;
    this.cocoon.material.uniforms.uSolid.value = 0;
    this.cocoon.material.uniforms.uGlow.value = 0;
  }
  release() {
    this.holding = false;
  }
  jolt() {
    if (this.on) {
      this.tension = Math.min(0.96, this.tension + 0.25);
      this.g = Math.max(0.02, this.g - 0.06);
    }
  }
  drop(why) {
    if (!this.on) return;
    const G = this.G,
      t = this.tg;
    this.on = false;
    this.cool = 0.7;
    this.cocoon.visible = false;
    G.fx.strands.hide();
    G.audio.loop('wind', false);
    G.audio.loop('strain', false);
    if (t && !t.gone) {
      t.bound = false;
      if (t.rig.pose === 'bound') t.rig.pose = t.dazed > 0 ? 'dazed' : null;
      t.rig.thrash = 0;
      if (why === 'snap') t.enrage?.();
    }
    if (why === 'snap') {
      G.hud.shout('Snapped!', t.center().clone(), '#FF8A70');
      G.audio.play('snap');
      G.haptic([30, 40, 30]);
      G.shake(0.2, G.player.pos);
      G.fx.silk(t.pos, 14, 3);
      G.tell('snap', t);
    } else if (why === 'slip') G.hud.hint('The thread slipped');
    t?.onDrop?.(why);
    this.tg = null;
    this.tension = 0;
  }
  update(dt) {
    this.cool -= dt;
    if (!this.on) return;
    const G = this.G,
      t = this.tg,
      pl = G.player;
    if (!t || !t.alive || pl.down) return this.drop('gone');
    if (dist2(pl.pos, t.pos) > BIND.breakAt + G.perk('bindReach')) return this.drop('slip');
    const calm = t.dazed > 0,
      tired = 1 - t.hp / t.maxHp;
    let near = 0;
    for (const c of G.skein) if (c.alive && dist2(c.pos, t.pos) < 5) near++;
    let rate =
      (t.isBoss
        ? G.C.BOSS.pullRate
        : BIND.rate *
          (1 + BIND.hurtBonus * tired) *
          clamp(1.15 - 0.06 * (t.kin.level - pl.level), 0.5, 1.3)) *
      (calm && !t.isBoss ? BIND.dazedBonus : 1) *
      (1 + near * BIND.helper) *
      (1 + G.perk('wind'));
    // the kin alternates between tiring and thrashing (with a short warning)
    this.phaseT -= dt;
    if (calm && !t.isBoss) {
      this.phase = 'calm';
      this.thrash = 0;
    } else if (this.phaseT <= 0) {
      if (this.phase === 'calm') {
        this.phase = 'warn';
        this.phaseT = BIND.warn;
        t.km.u.uFlashCol.value.set(0xff8a60);
        t.km.u.uFlash.value = 0.8;
        G.audio.play('warn', { at: t.pos });
        G.haptic(12);
      } else if (this.phase === 'warn') {
        this.phase = 'thrash';
        this.phaseT = rand(...BIND.thrash);
        G.audio.cry(t, 1.1);
      } else {
        this.phase = 'calm';
        this.phaseT = rand(...BIND.calm);
        t.km.u.uFlashCol.value.set(0xffffff);
      }
    }
    this.thrash = damp(this.thrash, this.phase === 'thrash' ? 1 : 0, 14, dt);
    t.rig.thrash = calm ? 0.1 : 0.25 + this.thrash * 0.75;
    if (!(t.dazed > 0) && t.rig.pose !== 'bound') t.rig.pose = 'bound';
    if (this.holding) {
      this.slack = 0;
      if (this.phase === 'thrash') {
        this.tension += dt * BIND.strain * (1 - Math.min(0.6, G.perk('strain')));
        this.g += rate * dt * 0.35;
      } else {
        this.g += rate * dt;
        this.tension = Math.max(0, this.tension - dt * BIND.settle);
      }
    } else {
      this.slack += dt;
      this.tension = Math.max(0, this.tension - dt * BIND.ease);
      this.g = Math.max(0, this.g - dt * BIND.slip);
      if (this.slack > BIND.letGo) return this.drop('slip');
    }
    G.audio.loop('strain', this.tension > 0.45, this.tension);
    G.audio.loop('wind', this.holding, 0.6 + this.g);
    if (this.phase === 'thrash' && this.holding && Math.random() < dt * 14) G.haptic(8);
    // threads and silk
    const a = pl.h.staffPoint(0.92, w).clone(),
      b = t.center(new THREE.Vector3());
    this.spin += dt * (this.holding ? 7 : 2);
    G.fx.strands.set(
      a,
      b,
      t.radius * 1.15,
      this.holding ? 0.45 + this.tension * 0.55 : 0.1,
      this.spin > 0 ? 1.3 : 0,
      0xffe2a0,
      dt,
    );
    const c = this.cocoon,
      R = Math.max(t.radius * 1.35, t.height * 0.55);
    c.position.copy(b);
    c.position.y = t.pos.y + t.height * 0.42;
    c.scale.set(R, t.height * 0.62, R);
    c.rotation.y += dt * (1 + this.g * 5) * (this.holding ? 1 : -0.3);
    c.material.uniforms.uWrap.value = this.g;
    if (Math.random() < dt * 20 && this.holding)
      G.fx.add.add(
        b.x + rand(-0.5, 0.5),
        b.y + rand(-0.5, 0.5),
        b.z + rand(-0.5, 0.5),
        rand(-1, 1),
        rand(0, 1),
        rand(-1, 1),
        0.5,
        0.34,
        0xffe9b8,
        { shape: SHAPE.streak, spin: 4 },
      );
    if (this.tension >= 1) return this.drop('snap');
    if (this.g >= 1) this.finish();
  }
  finish() {
    const G = this.G,
      t = this.tg;
    this.on = false;
    this.cool = 0.8;
    G.fx.strands.hide();
    G.audio.loop('wind', false);
    G.audio.loop('strain', false);
    this.tg = null;
    this.tension = 0;
    t.bound = false;
    if (t.isBoss) {
      this.cocoon.visible = false;
      t.onPulled();
    } else G.captured(t, this.cocoon);
  }
}

/* ============================== CAMERA ============================== */
export class Cam {
  constructor(G, camera) {
    this.G = G;
    this.c = camera;
    this.yaw = Math.PI;
    this.pitch = G.C.CAMERA.pitch;
    this.focus = new THREE.Vector3();
    this.idle = 9;
    this.shakeV = 0;
    this.dist = 10;
    this.zoom = 1;
    this.shot = null;
    this.off = new THREE.Vector3();
    this.t = 0;
  }
  dirOf(x, y) {
    return this.yaw + Math.atan2(-x, -y);
  }
  snap() {
    this.home = null;
    this.at = null;
    this.focus.copy(this.G.player.pos);
    this.update(0.5);
    this.focus.copy(this.G.player.pos);
  }
  /* the lens jumps in (or out, below zero) by this many degrees and eases back */
  punch(v) {
    if (settings.shake) this.lens = clamp((this.lens || 0) + v, -9, 11);
  }
  kick(v) {
    if (settings.shake) this.shakeV = Math.min(0.7, this.shakeV + v);
  }
  update(dt) {
    const G = this.G,
      K = G.C.CAMERA,
      P = G.player,
      wide = this.c.aspect > 1;
    this.t += dt;
    this.idle += dt;
    if (input.lookX || input.lookY) {
      this.yaw -= input.lookX * K.yawSpeed * settings.lookSpeed;
      this.pitch = clamp(
        this.pitch +
          input.lookY * K.pitchSpeed * settings.lookSpeed * (settings.invertLook ? -1 : 1),
        K.minPitch,
        K.maxPitch,
      );
      input.lookX = input.lookY = 0;
      this.idle = 0;
    }
    const lock = G.lock || (G.boss?.alive && G.boss.awake ? G.boss : null) || G.army?.giant,
      sp = Math.hypot(P.vx, P.vz);
    if (lock && this.idle > 0.8 && !this.shot) {
      const a = angleTo(P.pos, lock.pos),
        d = wrap(a - this.yaw);
      if (Math.abs(d) > 0.35) this.yaw += (d - Math.sign(d) * 0.35) * (1 - Math.exp(-2.4 * dt));
    } else if (this.idle > 1.1 && sp > 1.5 && !P.swing) {
      const d = wrap(Math.atan2(P.vx, P.vz) - this.yaw);
      if (Math.abs(d) < 2.5) this.yaw += Math.sin(d) * K.autoTurn * dt * Math.min(1, sp / 5);
    }
    this.focus.x = damp(this.focus.x, P.pos.x, K.follow, dt);
    this.focus.z = damp(this.focus.z, P.pos.z, K.follow, dt);
    this.focus.y = damp(this.focus.y, P.pos.y, 5, dt);
    let want =
      (wide ? K.landscapeDist : K.dist) *
      settings.cameraDistance *
      (G.army ? (G.bossFight ? K.giantDist : K.armyDist) : G.bossFight ? 1.32 : 1);
    if (lock && !G.bossFight) want *= 1 + clamp((dist2(P.pos, lock.pos) - 4) / 16, 0, 0.35);
    if (G.bind.on) want *= 0.86;
    this.dist = damp(this.dist, want, 3, dt);
    // with a giant awake, look up a little: its head matters more than the ground behind you
    this.up = damp(this.up || 0, G.army?.giant ? 1 : 0, 2, dt);
    const pit = this.pitch + (G.bossFight && !G.army ? 0.06 : 0) - this.up * 0.17,
      cp = Math.cos(pit),
      sy = Math.sin(this.yaw),
      cy = Math.cos(this.yaw);
    w.set(
      this.focus.x - sy * cp * this.dist,
      this.focus.y + K.height + Math.sin(pit) * this.dist,
      this.focus.z - cy * cp * this.dist,
    );
    w.y = Math.max(w.y, groundHeight(w.x, w.z) + 0.5);
    // with an army behind you, the picture sits a little lower so you can see them all
    const ahead = G.army ? 0.2 : 1.2,
      up = G.army ? (wide ? 0.95 : 0.9) : wide ? 1.35 : 1.75;
    v.set(this.focus.x + sy * ahead, this.focus.y + up, this.focus.z + cy * ahead);
    if (lock) {
      const k = G.bossFight ? 0.28 : 0.2;
      v.x += (lock.pos.x - this.focus.x) * k;
      v.z += (lock.pos.z - this.focus.z) * k;
      if (G.bossFight && !G.army) v.y += 0.8;
    }
    v.y += this.up * (wide ? 0.9 : 1.7);
    // scene shots glide from wherever the camera is, and glide back again afterwards
    if (this.shot) {
      const s = this.shot;
      if (!s.p0) {
        s.p0 = this.c.position.clone();
        s.a0 = (this.at || v).clone();
      }
      s.t += dt;
      const k = s.in ? clamp(s.t / s.in) : 1,
        e = k * k * (3 - 2 * k);
      w.lerpVectors(s.p0, s.from, e);
      v.lerpVectors(s.a0, s.at, e);
      this.home = { t: 0, p: w.clone(), a: v.clone() };
    } else if (this.home) {
      const b = this.home;
      b.t += dt;
      const k = clamp(b.t / 0.75),
        e = k * k * (3 - 2 * k);
      w.lerpVectors(b.p, w.clone(), e);
      v.lerpVectors(b.a, v.clone(), e);
      if (k >= 1) this.home = null;
    }
    this.at = (this.at || new THREE.Vector3()).copy(v);
    if (this.shakeV > 0.001) {
      const s = this.shakeV * this.shakeV * 1.6,
        t = this.t * 38;
      w.x += Math.sin(t * 1.1) * s;
      w.y += Math.sin(t * 1.7 + 1) * s;
      w.z += Math.cos(t * 1.3) * s;
      this.shakeV = Math.max(0, this.shakeV - dt * 1.5);
    }
    this.c.position.copy(w);
    this.c.lookAt(v);
    this.lens = damp(this.lens || 0, 0, 5.5, dt);
    if (Math.abs(this.lens) < 0.02) this.lens = 0;
    const fov = (wide ? K.landscapeFov : K.fov) - this.lens;
    if (Math.abs(this.c.fov - fov) > 0.01) {
      this.c.fov = fov;
      this.c.updateProjectionMatrix();
    }
    this.c.updateMatrixWorld();
  }
}
