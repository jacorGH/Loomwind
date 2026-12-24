// KINLINGS — the little ones who follow you in Giants mode. Each is in exactly one state:
//
//   follow  keeping up with the crowd behind you      fly     through the air, thrown or leaping
//   idle    looking for something to do               fight   nipping at a wild kin
//   stay    waiting where you told them to            cling   hauling on a giant's knot
//   go      running to a job                          carry   under a cocoon, on the way home
//   tumble  knocked over                              ball    unraveled, waiting to be wound up again
import * as THREE from '../three.js';
import { CLIPS } from './crowd.js';
import { groundHeight } from '../world/ground.js';
import { ELEMENTS, threadsOf } from '../kin/elements.js';
import { MARK } from '../game/fx.js';
import { ARMY } from '../config.js';
import { clamp, damp, rand, TAU, turnTo, angleTo, dist2 } from '../core/util.js';

const _v = new THREE.Vector3();
/* who may be pushed around by neighbors, and who the horn can reach */
const LOOSE = { follow: 1, idle: 1, stay: 1, go: 1, fight: 1 };

export class Kinling {
  constructor(A, squad, x, z) {
    this.A = A;
    this.G = A.G;
    this.squad = squad;
    this.isKinling = true; // Fight.strike hands blows over to struck() below
    this.team = 'ally';
    this.pos = new THREE.Vector3(x, groundHeight(x, z), z);
    this.vx = this.vz = this.vy = 0;
    this.wx = this.wz = 0;
    this.yaw = rand(0, TAU);
    this.st = { weaken: 0, shield: 0 };
    this.safe = 0;
    this.mercy = 0;
    this.hearts = squad.hearts;
    this.state = 'follow';
    this.t = 0;
    this.tg = null;
    this.jobT = rand(0, 0.4);
    this.biteT = rand(0.1, 0.6);
    this.nip = 0;
    this.sx = x;
    this.sz = z;
    this.tilt = 0;
    this.squash = 1;
    this.flash = 0;
    this.gone = 1; // arrives out of thread
    this.goneTo = 0;
    this.blinkT = rand(0, 4);
    this.clip = 'idle';
    this.ct = rand(0, 1);
    this.page = CLIPS.idle.row;
    this.from = this.page;
    this.blend = 1;
    this.lazy = rand(0.85, 1.15); // no two run at quite the same pace
    this.grump = Math.random();
  }
  /* what the fight rules want to know about anyone */
  get alive() {
    return this.state !== 'ball' && !this.left;
  }
  get element() {
    return this.squad.el;
  }
  get power() {
    return this.squad.power;
  }
  get radius() {
    return 0.27 * this.squad.scale;
  }
  get strength() {
    return this.squad.strength;
  }
  get loose() {
    return !!LOOSE[this.state];
  }
  has(trait) {
    return this.squad.gene.traits.includes(trait);
  }
  center(o = _v) {
    return o.set(this.pos.x, this.pos.y + 0.32 * this.squad.scale, this.pos.z);
  }
  push() {}
  become(state) {
    this.state = state;
    this.t = 0;
  }

  /* ---------- jobs ---------- */
  /* start on something: a knot, a wild kin, a cocoon or the thorns */
  take(tg) {
    this.letGo(true);
    this.tg = tg;
    if (tg.isCocoon) {
      tg.hands.add(this);
      this.holding = false;
      this.become('carry');
    } else this.become('go');
  }
  letGo(quiet) {
    if (this.tg?.isCocoon) this.tg.hands.delete(this);
    if (this.tg?.isKnot) this.tg.hands.delete(this);
    this.tg = null;
    this.holding = false;
    if (this.state !== 'follow') this.become('idle');
    this.jobT = quiet ? 0.35 : 0.05;
  }
  /* the horn: drop everything and come back */
  recall() {
    if (this.state === 'fly' || this.state === 'ball' || this.state === 'follow') return false;
    const up = this.state === 'cling' || this.pos.y > groundHeight(this.pos.x, this.pos.z) + 0.6;
    this.letGo(true);
    if (up) {
      // hop clear of the giant instead of dropping straight down its leg
      const P = this.G.player.pos,
        a = angleTo(this.pos, P) + rand(-0.4, 0.4);
      this.fly(
        { x: this.pos.x + Math.sin(a) * 4.5, z: this.pos.z + Math.cos(a) * 4.5 },
        null,
        0.55,
        1.2,
      );
      this.after = 'follow';
    } else this.become('follow');
    return true;
  }

  /* ---------- through the air ---------- */
  /* to = a place, or something with a pos that may still be moving */
  fly(to, tg, time, high) {
    this.letGo(true);
    this.become('fly');
    this.tg = tg;
    if (tg?.isKnot) tg.hands.add(this);
    this.to = to;
    this.time = time;
    this.high = high;
    this.fx = this.pos.x;
    this.fy = this.pos.y;
    this.fz = this.pos.z;
    this.after = null;
    this.turns = Math.random() < 0.8 ? 1 : 2;
  }
  flying(dt) {
    const q = clamp(this.t / this.time),
      p = this.pos,
      to = this.to.pos || this.to,
      ty = this.tg?.isKnot ? to.y : groundHeight(to.x, to.z),
      ox = p.x,
      oz = p.z;
    p.x = this.fx + (to.x - this.fx) * q;
    p.z = this.fz + (to.z - this.fz) * q;
    p.y = this.fy + (ty - this.fy) * q + Math.sin(q * Math.PI) * this.high;
    if (Math.hypot(p.x - ox, p.z - oz) > 1e-4) this.yaw = Math.atan2(p.x - ox, p.z - oz);
    this.tilt = q * TAU * this.turns;
    if (Math.random() < dt * 22)
      this.G.fx.mote(this.center(), ELEMENTS[this.squad.el].glow, 0.3, 0.25);
    if (q >= 1) this.land();
  }
  land() {
    const G = this.G,
      p = this.pos,
      tg = this.tg;
    this.tilt = 0;
    this.squash = 0.6;
    this.vx = this.vz = 0;
    if (tg?.isKnot && tg.alive) {
      this.become('cling');
      this.grab();
      G.audio.play('grab', { at: p });
      tg.giant.touched();
      return;
    }
    if (tg?.isKnot) tg.hands.delete(this);
    G.world.confine(p, 0.2);
    p.y = groundHeight(p.x, p.z);
    G.audio.play('plop', { at: p });
    if (this.after) {
      this.tg = null;
      this.become(this.after);
      return;
    }
    G.fx.dust(p, 3, 1.1);
    G.finds.smash(p.x, p.z, 0.75); // gourds and cotton do not mind what hits them
    const thump = G.perk('landing');
    if (thump && tg?.alive && !tg.isCocoon) {
      G.fx.marks.add(MARK.wave, p.x, p.z, 1.9, ELEMENTS[this.element].glow, 0.3);
      G.fight.within('ally', p.x, p.z, 1.9, f =>
        G.fight.strike(this, f, {
          power: this.power * ARMY.bite * 0.9 * thump,
          el: null,
          will: 6,
          push: 2,
          quiet: true,
          echo: true,
        }),
      );
    }
    if (tg?.alive && tg.isCocoon) return this.take(tg);
    if (tg?.alive) {
      // the first bite of a thrown kinling is a good one
      if (dist2(p, tg.pos) < tg.radius + 1.3)
        G.fight.strike(this, tg, {
          power: this.power * ARMY.bite * 2.2,
          el: this.element,
          will: 12,
          push: 2,
          kind: 'throw',
        });
      if (tg.alive) {
        this.tg = tg;
        return this.become('go');
      }
    }
    this.tg = null;
    this.become('idle');
    this.jobT = 0.05;
  }
  /* find a handhold: spread over the side of the knot that faces out */
  grab() {
    const k = this.tg,
      i = [...k.hands].indexOf(this),
      a = i * 2.4 + this.grump,
      b = 0.35 + ((i * 0.618) % 1) * 1.05;
    this.hold = { a, c: Math.cos(b), s: Math.sin(b), r: k.size * 0.62 + 0.16 };
    this.biteT = rand(0.1, 0.5);
  }

  /* ---------- being hit ---------- */
  struck(src, o = {}) {
    if (this.mercy > 0 || this.state === 'fly' || this.state === 'ball') return 0;
    if (this.state === 'cling' && !o.shake) return 0; // up there, only a shake can reach them
    const T = this.squad.threads;
    if (o.el && threadsOf(o.el).some(t => T.includes(t))) return 0; // its own element does nothing to it
    this.mercy = ARMY.mercy;
    this.flash = 1;
    // gale kinlings land on their feet
    if (!(o.shake && T.includes('gale'))) this.hearts -= o.heavy ? 2 : 1;
    const a = src ? angleTo(src.pos, this.pos) + rand(-0.3, 0.3) : rand(0, TAU);
    if (this.hearts <= 0) this.unravel(a);
    else this.tumble(a, o.push || 5);
    return 1;
  }
  tumble(a, push) {
    this.letGo(true);
    this.become('tumble');
    this.vx = Math.sin(a) * push;
    this.vz = Math.cos(a) * push;
    this.vy = 3.4;
  }
  /* nobody dies here. It comes apart into a ball of yarn that you can wind up again */
  unravel(a) {
    this.letGo(true);
    this.become('ball');
    this.vx = Math.sin(a) * 4;
    this.vz = Math.cos(a) * 4;
    this.vy = 4;
    this.gone = 0;
    this.goneTo = 1;
    this.G.fx.silk(this.pos, 9, 2, 0.3);
    this.G.audio.play('unravel', { at: this.pos });
    this.A.onUnravel(this);
  }
  rewind() {
    this.become('follow');
    this.hearts = 1;
    this.mercy = 1.4;
    this.gone = 1;
    this.goneTo = 0;
    this.G.fx.silk(this.pos, 8, 1.6, 0.2);
    this.G.audio.play('rewind', { at: this.pos });
    this.G.tell('rewound');
  }

  /* ============================== each step ============================== */
  run(x, z, share = 1, stop = 0.16) {
    const dx = x - this.pos.x,
      dz = z - this.pos.z,
      d = Math.hypot(dx, dz),
      v = Math.min(ARMY.speed * share * this.lazy * this.squad.pace, d * 6);
    if (d > stop) {
      this.wx = (dx / d) * v;
      this.wz = (dz / d) * v;
    }
    return d;
  }
  update(dt) {
    const p = this.pos,
      S = this.squad;
    this.t += dt;
    this.mercy -= dt;
    this.jobT -= dt;
    this.wx = this.wz = 0;
    this.watch = null;
    let clip = null,
      rate = 0;
    switch (this.state) {
      case 'follow':
        this.follow(dt);
        break;
      case 'idle':
        this.idle();
        break;
      case 'stay':
        this.run(this.sx, this.sz, 0.9);
        break;
      case 'go':
        this.going();
        break;
      case 'fight':
        clip = this.fight(dt);
        rate = 1 / 0.5;
        break;
      case 'cling':
        this.cling(dt);
        clip = 'tug';
        rate = 1.7;
        break;
      case 'carry':
        this.carry(dt);
        break;
      case 'fly':
        this.flying(dt);
        clip = 'cheer';
        rate = 0.4;
        break;
    }
    // moving over the ground
    if (this.state === 'tumble' || this.state === 'ball') this.roll(dt);
    else if (
      this.state !== 'fly' &&
      this.state !== 'cling' &&
      !(this.state === 'carry' && this.holding)
    ) {
      if (this.dodgeT > 0) {
        // something was in the way: go round it
        this.dodgeT -= dt;
        const c = Math.cos(this.dodgeWay),
          s = Math.sin(this.dodgeWay),
          x = this.wx;
        this.wx = x * c - this.wz * s;
        this.wz = x * s + this.wz * c;
      }
      this.vx = damp(this.vx, this.wx, 11, dt);
      this.vz = damp(this.vz, this.wz, 11, dt);
      const ox = p.x,
        oz = p.z;
      p.x += this.vx * dt;
      p.z += this.vz * dt;
      this.G.world.confine(p, 0.2);
      this.mind(Math.hypot(p.x - ox, p.z - oz), dt);
      const h = groundHeight(p.x, p.z);
      p.y = Math.abs(p.y - h) > 1.6 ? h : damp(p.y, h, 18, dt);
      const v = Math.hypot(this.vx, this.vz);
      if (v > 0.5) this.yaw = turnTo(this.yaw, Math.atan2(this.vx, this.vz), 13 * dt);
      else if (this.watch) this.yaw = turnTo(this.yaw, angleTo(p, this.watch), 6 * dt);
      if (!clip) {
        clip = v > 0.55 ? 'run' : 'idle';
        rate = v > 0.55 ? clamp(v / (1.5 * S.scale), 0.9, 4.2) : 0.42;
      }
      this.speedNow = v;
    }
    if (this.state === 'carry' && this.holding) {
      const v = this.tg?.speed || 0;
      clip = v > 0.3 ? 'run' : 'idle';
      rate = v > 0.3 ? clamp(v / (1.1 * S.scale), 1, 4) : 0.42;
    }
    if (this.joy > 0) {
      this.joy -= dt;
      if (clip === 'idle' || clip === 'run') {
        clip = 'cheer';
        rate = 1.1;
      }
    }
    if (this.hearts < S.hearts && this.state === 'follow' && this.t > 6) {
      this.hearts++;
      this.t = 0;
    }
    this.turnPage(clip || 'idle', rate || 0.5, dt);
    this.flash = Math.max(0, this.flash - dt * 6);
    this.squash = damp(this.squash, 1, 12, dt);
    this.gone = damp(this.gone, this.goneTo, 7, dt);
    if (this.gone < 0.02 && !this.goneTo) this.gone = 0;
    this.blinkT -= dt;
    if (this.blinkT < -0.12) this.blinkT = rand(1.6, 5);
  }
  /* running on the spot? Try going round, first one way and then the other. If nothing helps,
     and you are waiting for it, it turns up beside you */
  mind(moved, dt) {
    const want = Math.hypot(this.wx, this.wz) * dt;
    if (want < 0.02 || moved > want * 0.45) {
      this.stuckT = Math.max(0, (this.stuckT || 0) - dt * 0.4);
      return;
    }
    this.stuckT = (this.stuckT || 0) + dt;
    if (this.stuckT > 0.25 && !(this.dodgeT > 0)) {
      this.side = -(this.side || (this.grump < 0.5 ? 1 : -1));
      this.dodgeWay = this.side * rand(1.1, 1.7);
      this.dodgeT = rand(0.35, 0.8);
    }
    if (this.stuckT > 2.4 && this.state === 'follow') {
      this.stuckT = 0;
      this.A.beside(this);
    }
  }
  follow() {
    const A = this.A,
      P = this.G.player.pos,
      d = dist2(this.pos, P);
    if (d > ARMY.lostAt) return A.beside(this);
    const far = this.run(this.sx, this.sz, d > 9 ? 1.4 : 1);
    if (far < 0.5) this.watch = P;
  }
  idle() {
    const A = this.A;
    this.watch = this.G.player.pos;
    if (this.jobT <= 0) {
      this.jobT = 0.3;
      const job = A.jobNear(this);
      if (job) return this.take(job);
    }
    if (this.t > ARMY.idle) {
      if (A.stay) A.settle(this);
      else this.become('follow');
    }
  }
  going() {
    const tg = this.tg;
    if (!tg?.alive || tg.shut) return this.letGo();
    const d = dist2(this.pos, tg.pos) - (tg.isKnot ? 0 : tg.radius);
    this.run(tg.pos.x, tg.pos.z, 1.25);
    if (tg.isKnot) {
      if (tg.room <= 0) return this.letGo();
      const up = tg.pos.y - this.pos.y;
      if (d < 2.4 + up * 0.35) {
        this.fly(tg, tg, 0.34 + up * 0.05, 0.7 + up * 0.12);
        this.G.audio.play('hop', { at: this.pos });
      }
    } else if (d < 0.95) {
      this.ang = angleTo(tg.pos, this.pos) + rand(-0.5, 0.5);
      this.become('fight');
      this.biteT = rand(0, 0.35);
    }
    if (this.t > 5) this.letGo(); // cannot get there: look for something else
  }
  fight(dt) {
    const tg = this.tg,
      G = this.G;
    if (!tg?.alive || tg.shut) {
      this.letGo();
      return null;
    }
    const r = tg.radius + 0.3 * this.squad.scale;
    this.run(tg.pos.x + Math.sin(this.ang) * r, tg.pos.z + Math.cos(this.ang) * r, 1.15, 0.12);
    this.watch = tg.pos;
    const d = dist2(this.pos, tg.pos) - tg.radius;
    if (d > 4) {
      this.become('go');
      return null;
    }
    if (this.nip > 0 && (this.nip -= dt) <= 0 && d < 1.25)
      G.fight.strike(this, tg, {
        power: this.power * ARMY.bite,
        el: this.element,
        will: 2.4,
        push: 0,
        quiet: Math.random() < 0.62,
      });
    if ((this.biteT -= dt) <= 0 && d < 1.1) {
      this.biteT = ARMY.biteEvery * rand(0.85, 1.2);
      this.nip = 0.2;
    }
    return d < 1.2 && Math.hypot(this.vx, this.vz) < 1.6 ? 'bite' : null;
  }
  cling(dt) {
    const k = this.tg,
      h = this.hold;
    if (!k?.alive || k.shut) {
      // the knot is gone: drop off, pleased with itself
      const a = this.yaw + Math.PI + rand(-0.6, 0.6);
      this.letGo(true);
      this.fly(
        { x: this.pos.x + Math.sin(a) * 2.6, z: this.pos.z + Math.cos(a) * 2.6 },
        null,
        0.5,
        0.8,
      );
      this.joy = 1.2;
      return;
    }
    const n = k.out,
      pull = Math.sin(this.t * 10 + this.grump * 6) * 0.05,
      r = h.r + pull;
    // the knot's own little compass: n points out of the body, u and w lie along it
    const ux = -n.z,
      uz = n.x,
      ul = Math.hypot(ux, uz) || 1,
      wx = (n.y * uz) / ul,
      wy = (n.z * ux - n.x * uz) / ul,
      wz = (-n.y * ux) / ul,
      e = Math.cos(h.a) * h.s,
      f = Math.sin(h.a) * h.s;
    this.pos.set(
      k.pos.x + (n.x * h.c + (ux / ul) * e + wx * f) * r,
      k.pos.y + (n.y * h.c + wy * f) * r - 0.16 * this.squad.scale,
      k.pos.z + (n.z * h.c + (uz / ul) * e + wz * f) * r,
    );
    this.yaw = angleTo(this.pos, k.pos);
    this.tilt = -0.35 - 0.3 * Math.sin(this.t * 10 + this.grump * 6);
    if ((this.biteT -= dt) <= 0) {
      this.biteT = ARMY.tugEvery * rand(0.85, 1.2);
      this.G.fight.strike(this, k, {
        power: this.power * ARMY.tug,
        el: this.element,
        quiet: Math.random() < 0.8,
      });
    }
  }
  carry(dt) {
    const c = this.tg;
    if (!c?.alive || c.home) return this.letGo();
    const g = c.grip(this, _v),
      p = this.pos,
      d = Math.hypot(g.x - p.x, g.z - p.z);
    if (this.holding) {
      const k = 1 - Math.exp(-14 * dt);
      p.x += (g.x - p.x) * k;
      p.z += (g.z - p.z) * k;
      p.y = damp(p.y, groundHeight(p.x, p.z), 18, dt);
      this.yaw = turnTo(
        this.yaw,
        c.speed > 0.4 && c.way?.[0] ? angleTo(c.pos, c.way[0]) : angleTo(p, c.pos),
        8 * dt,
      );
      if (d > 1.6) this.holding = false;
      return;
    }
    this.run(g.x, g.z, 1.2, 0.05);
    if (d < 0.32) this.holding = true;
    if (this.t > 7) this.letGo();
  }
  roll(dt) {
    const p = this.pos,
      f = Math.exp(-(this.state === 'ball' ? 2.6 : 2) * dt);
    this.vx *= f;
    this.vz *= f;
    this.vy -= 15 * dt;
    p.x += this.vx * dt;
    p.z += this.vz * dt;
    p.y += this.vy * dt;
    this.G.world.confine(p, 0.2);
    const h = groundHeight(p.x, p.z);
    if (p.y < h) {
      p.y = h;
      this.vy = this.vy < -2.4 ? -this.vy * 0.42 : 0;
    }
    if (this.state === 'ball') return;
    this.tilt = Math.min(1, this.t / 0.6) * -TAU;
    if (this.t > 0.7 && p.y <= h + 0.05) {
      this.tilt = 0;
      this.become('idle');
      this.jobT = 0.6;
    }
  }

  /* ---------- being drawn ---------- */
  turnPage(clip, rate, dt) {
    if (clip !== this.clip) {
      this.from = this.page;
      this.blend = 0;
      this.clip = clip;
      this.ct = clip === 'idle' ? this.grump : 0;
    }
    this.ct += dt * rate;
    const C = CLIPS[clip],
      f = (this.ct % 1) * C.n,
      i = Math.floor(f);
    let a = C.row + i,
      b = C.row + ((i + 1) % C.n),
      m = f - i;
    this.page = m < 0.5 ? a : b;
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt * 9);
      a = this.from;
      b = this.page;
      m = this.blend;
    }
    this.pa = a;
    this.pb = b;
    this.pm = m;
  }
  /* soft = a round shadow on the ground instead of a true one */
  draw(eye, soft) {
    const S = this.squad,
      p = this.pos,
      s = S.scale,
      ball = this.state === 'ball';
    if (ball && this.gone > 0.9) return;
    const h = 0.33 * s,
      c = Math.cos(this.tilt),
      n = Math.sin(this.tilt),
      dx = p.x - eye.x,
      dy = p.y + 0.3 - eye.y,
      dz = p.z - eye.z,
      near = Math.sqrt(dx * dx + dy * dy + dz * dz);
    // turn about its middle, not its feet
    S.flock.put(
      p.x - Math.sin(this.yaw) * h * n,
      p.y + h * (1 - c),
      p.z - Math.cos(this.yaw) * h * n,
      this.yaw,
      this.tilt,
      0,
      s,
      this.squash,
      this.pa,
      this.pb,
      this.pm,
      clamp((4.2 - near) / 2.4) * 0.8,
      this.flash,
      this.gone,
      this.blinkT < 0 ? 1 : 0,
      this.joy > 0 ? -1 : this.state === 'fight' || this.state === 'cling' ? 0.5 : 0,
    );
    if (soft && this.state !== 'cling') this.G.shade.put(p.x, p.z, 0.66 * s);
  }
  /* a wave of the horn or a win: everyone hops */
  cheer(t = 1) {
    this.joy = t;
  }
}

/* keep them from standing inside each other, or on your toes */
export function elbowRoom(list, hero, dt) {
  const k = Math.min(1, dt * 12);
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (!a.loose) continue;
    const ra = a.radius;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (!b.loose) continue;
      const dx = a.pos.x - b.pos.x,
        dz = a.pos.z - b.pos.z,
        m = (ra + b.radius) * 0.92,
        q = dx * dx + dz * dz;
      if (q >= m * m || q < 1e-6) continue;
      const d = Math.sqrt(q),
        f = ((m - d) / d) * 0.5 * k;
      a.pos.x += dx * f;
      a.pos.z += dz * f;
      b.pos.x -= dx * f;
      b.pos.z -= dz * f;
    }
    const dx = a.pos.x - hero.x,
      dz = a.pos.z - hero.z,
      d = Math.hypot(dx, dz),
      m = 0.42 + ra;
    if (d < m && d > 1e-3) {
      a.pos.x += (dx / d) * (m - d) * k;
      a.pos.z += (dz / d) * (m - d) * k;
    }
  }
}
