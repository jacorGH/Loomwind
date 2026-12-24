// ORDERS — everything you can tell an army to do: choose who goes next, throw, call back, charge,
// wait and fetch. Army (army.js) builds on this.
import { MARK } from '../game/fx.js';
import { ARMY } from '../config.js';
import { clamp, rand, wrap, dist2, angleTo } from '../core/util.js';

export class Orders {
  choose(i) {
    const s = typeof i === 'number' ? this.shown()[i] : i;
    if (!s) return;
    this.pick = s;
    this.G.audio.play('tap');
    this.G.haptic(6);
    this.G.hud.army?.squads(true);
    for (const k of this.list) if (k.squad === s && k.state === 'follow') k.cheer(0.5);
  }
  /* the squads on the buttons: whoever has the most at hand, and always the chosen one */
  shown() {
    const L = this.squads.filter(s => s.out).sort((a, b) => b.out - a.out),
      four = L.slice(0, 4);
    if (this.pick && this.pick.out && !four.includes(this.pick)) four[3] = this.pick;
    return this.squads.filter(s => four.includes(s)); // in a steady order, so buttons do not jump about
  }

  /* ---------- throwing ---------- */
  press() {
    this.holding = true;
    this.throwOne();
    this.throwT = 0.26;
  }
  release() {
    this.holding = false;
  }
  /* the nearest one at hand, from the chosen squad if it has anyone left */
  nextUp() {
    const P = this.G.player.pos;
    let best = null,
      bd = 1e9;
    for (const k of this.list) {
      if (k.state !== 'follow' && k.state !== 'idle') continue;
      const d = dist2(k.pos, P);
      if (d > ARMY.handReach || k.gone > 0.5) continue;
      const q = d + (k.squad === this.pick ? 0 : 100);
      if (q < bd) {
        bd = q;
        best = k;
      }
    }
    return best;
  }
  throwOne() {
    const G = this.G,
      P = G.player;
    if (!P.free || G.frozen || P.swing) return;
    const k = this.nextUp();
    if (!k) return P.attack(); // nobody at hand: you still have your staff
    if (k.squad !== this.pick) {
      this.pick = k.squad;
      G.hud.army?.squads(true);
    }
    const { tg, x, z } = this.aim,
      to = tg?.isKnot ? tg : { x: x + rand(-0.35, 0.35), z: z + rand(-0.35, 0.35) },
      d = Math.hypot(x - P.pos.x, z - P.pos.z),
      up = tg?.isKnot ? Math.max(0, tg.pos.y - P.pos.y) : 0,
      yaw = Math.atan2(x - P.pos.x, z - P.pos.z);
    P.yaw = yaw;
    P.rig.play('atk1', 0.26);
    k.pos.set(P.pos.x + Math.sin(yaw) * 0.45, P.pos.y + 1.1, P.pos.z + Math.cos(yaw) * 0.45);
    k.gone = 0;
    k.fly(to, tg, clamp(d / ARMY.throwSpeed, 0.3, 0.85) + up * 0.03, 0.8 + d * 0.12 + up * 0.1);
    G.audio.play('throw', { at: P.pos });
    G.haptic(7);
    this.save.stats.thrown = (this.save.stats.thrown || 0) + 1;
    G.tell('thrown');
  }
  get reach() {
    return ARMY.throwReach + this.G.perk('throwReach');
  }
  /* what the next throw will go for: the foe you tapped, or the best thing ahead of you */
  findAim() {
    const G = this.G,
      P = G.player,
      A = this.aim,
      L = G.lock,
      look = G.cam.yaw;
    let best = null,
      bs = 1e9;
    if (L?.alive && dist2(P.pos, L.pos) < this.reach + 3) best = L;
    else {
      const weigh = (t, bias) => {
        const d = dist2(P.pos, t.pos);
        if (d > this.reach) return;
        // ahead of the camera, or ahead of you
        const at = angleTo(P.pos, t.pos),
          off = Math.min(Math.abs(wrap(at - look)), Math.abs(wrap(at - P.yaw)) + 0.35);
        if (off > 1.3 && d > 3) return;
        const s = d + off * 3.4 + bias - (t === A.tg ? 1.6 : 0);
        if (s < bs) {
          bs = s;
          best = t;
        }
      };
      for (const w of G.wilds) if (w.alive) weigh(w, w.angry ? -3 : 0);
      if (this.giant)
        for (const k of this.knots()) if (k.room > 0) weigh(k, k.hands.size * 0.32 - 1.5);
      for (const c of this.cocoons) if (!c.home && c.room > 0) weigh(c, c.coming >= c.need ? 6 : 1);
      if (this.gate?.alive) weigh(this.gate, 1);
    }
    A.tg = best;
    if (best) {
      A.x = best.pos.x;
      A.z = best.pos.z;
    } else {
      const p = {
        x: P.pos.x + Math.sin(P.yaw) * 6,
        z: P.pos.z + Math.cos(P.yaw) * 6,
      };
      G.world.confine(p, 0.3);
      A.x = p.x;
      A.z = p.z;
    }
  }
  /* a ring on the ground where it will land */
  drawAim() {
    const G = this.G,
      A = this.aim,
      on = !G.frozen && !G.player.down && this.nextUp() && !this.giant?.plan?.hide;
    if (!on) {
      if (this.reticle) {
        G.fx.marks.end(this.reticle);
        this.reticle = null;
      }
      return;
    }
    this.spot.x = A.x;
    this.spot.z = A.z;
    const r = A.tg ? (A.tg.isKnot ? 0.8 : A.tg.radius + 0.55) : 0.62;
    if (!this.reticle?.on || this.reticle.follow !== this.spot) {
      this.reticle = G.fx.marks.add(MARK.target, A.x, A.z, r, 0xffe3a0, 1, {
        follow: this.spot,
        hold: true,
        a: 0.95,
      });
    }
    if (Math.abs(this.reticle.r - r) > 0.02) {
      this.reticle.r = r;
      this.reticle.m.uniforms.uShape.value.w = r;
      this.reticle.x = 1e9;
    }
    this.reticle.m.uniforms.uCol.value.set(A.tg ? 0xffd27a : 0xf3e7cb);
  }

  /* the quicker ones notice a red mark in time, and jump clear of it by themselves */
  wits() {
    const M = this.G.fx.marks;
    for (const m of M.list) {
      if (!m.on || m.mode !== MARK.warn || m.life - m.t > 0.42) continue;
      m.noticed ||= new Set();
      for (const k of this.list) {
        if (!k.loose || m.noticed.has(k) || !M.holds(m, k.pos.x, k.pos.z, 0.2)) continue;
        m.noticed.add(k);
        if (Math.random() > ARMY.wits[k.squad.stage - 1] + this.G.perk('wits')) continue;
        const line = m.m.uniforms.uShape.value.x === 2,
          off = Math.hypot(k.pos.x - m.x, k.pos.z - m.z),
          side = (k.pos.x - m.x) * Math.cos(m.yaw) - (k.pos.z - m.z) * Math.sin(m.yaw) > 0 ? 1 : -1,
          a = line ? m.yaw + (side * Math.PI) / 2 : Math.atan2(k.pos.x - m.x, k.pos.z - m.z),
          d = line ? 3.4 : Math.min(5, m.r - off + 0.7);
        k.fly({ x: k.pos.x + Math.sin(a) * d, z: k.pos.z + Math.cos(a) * d }, null, 0.4, 0.8);
        k.after = 'follow';
      }
    }
  }
  /* you roll, and everyone at your heels jumps the same way */
  leap(yaw) {
    const x = Math.sin(yaw) * ARMY.leap,
      z = Math.cos(yaw) * ARMY.leap;
    for (const k of this.list)
      if (k.state === 'follow' && dist2(k.pos, this.G.player.pos) < 9) {
        k.fly({ x: k.pos.x + x, z: k.pos.z + z }, null, rand(0.36, 0.46), rand(0.5, 0.8));
        k.after = 'follow';
      }
    const p = { x: this.anchor.x + x, z: this.anchor.z + z };
    this.G.world.confine(p, 0.6);
    Object.assign(this.anchor, p);
  }

  /* ---------- the horn ---------- */
  horn(on) {
    const G = this.G;
    this.hornHeld = on;
    if (!on || G.frozen || G.player.down || this.hornT >= 0) return;
    this.hornT = 0;
    this.called = 0;
    this.stay = null;
    G.audio.play('horn', { at: G.player.pos });
    G.haptic(12);
    G.player.rig.play('cheer', 0.7);
    this.ring = G.fx.marks.add(
      MARK.heal,
      G.player.pos.x,
      G.player.pos.z,
      ARMY.hornReach + G.perk('hornReach'),
      0xffe0a0,
      1,
      {
        follow: G.player.pos,
        hold: true,
        prog: () => clamp(this.hornT / ARMY.hornTime),
      },
    );
  }
  blow(dt) {
    if (this.hornT < 0) return;
    const G = this.G,
      P = G.player.pos;
    this.hornT += dt;
    const r = (ARMY.hornReach + G.perk('hornReach')) * clamp(this.hornT / ARMY.hornTime);
    for (const k of this.list) {
      if (dist2(k.pos, P) > r) continue;
      if (k.state === 'ball') {
        if (k.t > 0.5) k.rewind();
      } else if (k.recall()) {
        this.called++;
        if (k.state === 'follow') k.squash = 1.3;
      }
    }
    if (this.hornT > ARMY.hornTime + 0.12 && !this.hornHeld) {
      this.hornT = -1;
      G.fx.marks.end(this.ring);
      this.ring = null;
      this.save.flags.tip_horn = 1;
    }
  }

  /* ---------- everyone at once ---------- */
  charge() {
    const G = this.G,
      P = G.player.pos;
    if (this.chargeT > 0 || G.frozen || G.player.down) return;
    const L = this.list.filter(
        k => ['follow', 'idle', 'stay'].includes(k.state) && dist2(k.pos, P) < ARMY.chargeReach,
      ),
      foes = [
        ...G.wilds.filter(w => w.alive),
        ...this.knots().filter(k => k.room > 0),
        ...(this.gate?.alive ? [this.gate] : []),
      ].filter(f => dist2(f.pos, P) < ARMY.chargeReach),
      jobs = this.cocoons.filter(
        c => !c.home && dist2(c.pos, P) < ARMY.chargeReach && c.coming < c.need,
      );
    if (!L.length || (!foes.length && !jobs.length)) {
      G.audio.play('no');
      G.hud.hint(L.length ? 'Nothing to charge at' : 'Nobody is close enough');
      return;
    }
    this.chargeT = ARMY.chargeWait;
    this.stay = null;
    this.save.flags.tip_charge = 1;
    G.audio.play('chargeAll');
    G.haptic([10, 30, 10]);
    G.fx.marks.add(MARK.wave, P.x, P.z, 7, 0xffd27a, 0.45);
    G.player.rig.play('cast', 0.6);
    const main = this.aim.tg && foes.includes(this.aim.tg) ? this.aim.tg : null,
      sent = new Map();
    L.forEach((k, i) => {
      let to = null,
        bs = 1e9;
      for (const f of foes) {
        const n = sent.get(f) || 0,
          room = f.isKnot ? f.room - n : 99;
        if (room <= 0) continue;
        const s = dist2(k.pos, f.pos) + n * 0.55 - (f === main ? 5 : 0);
        if (s < bs) {
          bs = s;
          to = f;
        }
      }
      if (!to) to = jobs.find(c => c.coming < c.need * 1.5);
      if (!to) return;
      sent.set(to, (sent.get(to) || 0) + 1);
      G.fight.later(i * 0.018, () => {
        if (!k.alive || !['follow', 'idle', 'stay'].includes(k.state) || !to.alive) return;
        k.take(to);
        k.squash = 1.35;
      });
    });
  }
  /* ---------- the flare: a giant you have freed comes to help ---------- */
  callGiant() {
    const G = this.G,
      P = G.player.pos;
    if (G.frozen || G.player.down) return;
    const L = this.giants.filter(g => g.mode === 'free' && g !== this.giant);
    if (G.chain.flare < 1 || !L.length) {
      G.hud.hint(L.length ? 'Keep a long chain, and a giant will answer' : 'Free a giant first');
      G.audio.play('no');
      return;
    }
    const foe = this.giant,
      wild = !foe && G.nearestFoe(P, 16);
    if (!foe && !wild) return G.hud.hint('A giant is listening. Save it for a fight');
    const g = L[Math.floor(Math.random() * L.length)];
    let x, z;
    if (foe) {
      // on the far side of the other one, so that you can see them both
      const a = angleTo(P, foe.pos),
        d = foe.radius + g.radius + 1.6;
      x = foe.pos.x + Math.sin(a) * d;
      z = foe.pos.z + Math.cos(a) * d;
    } else {
      x = wild.pos.x;
      z = wild.pos.z;
    }
    G.chain.flare = 0;
    G.chain.spent = 7;
    G.player.rig.play('cheer', 1.2);
    G.audio.play('horn', { at: P });
    G.audio.play('great');
    G.haptic([20, 40, 20, 40, 60]);
    G.slowMo(0.35, 0.7);
    G.hud.shout(`${g.def.name} answers!`, G.player.center().clone(), '#FFE9A8', true);
    g.help(x, z, foe);
    for (const k of this.list) if (k.state === 'ball') k.rewind();
    G.healPlayer(0.15);
    G.tell('great');
  }
  /* wait here until called */
  wait() {
    if (this.stay) {
      this.stay = null;
      for (const k of this.list) if (k.state === 'stay') k.become('follow');
      return this.G.hud.hint('Everyone follows you again');
    }
    this.stay = { x: this.anchor.x, z: this.anchor.z, n: 0 };
    for (const k of this.list) if (k.state === 'follow' || k.state === 'idle') this.settle(k);
    this.G.hud.hint('They wait here until you blow the horn');
  }
  settle(k) {
    const S = this.stay,
      i = S.n++,
      r = ARMY.crowd * Math.sqrt(i + 0.35),
      a = i * 2.4;
    k.become('stay');
    k.sx = S.x + Math.cos(a) * r;
    k.sz = S.z + Math.sin(a) * r;
  }
  /* send just enough to every cocoon in sight */
  fetch() {
    const P = this.G.player.pos,
      free = this.list.filter(k => ['follow', 'idle', 'stay'].includes(k.state)),
      L = this.cocoons
        .filter(c => !c.home && dist2(c.pos, P) < 26 && c.coming < c.need)
        .sort((a, b) => dist2(a.pos, P) - dist2(b.pos, P));
    let n = 0;
    for (const c of L) {
      let short = c.need - c.coming;
      if (free.reduce((s, k) => s + k.strength, 0) < short) continue;
      free.sort((a, b) => dist2(a.pos, c.pos) - dist2(b.pos, c.pos));
      while (short > 0) {
        const k = free.shift();
        k.take(c);
        short -= k.strength;
      }
      n++;
    }
    this.G.hud.hint(
      n
        ? `Fetching ${n} ${n > 1 ? 'cocoons' : 'cocoon'}`
        : L.length
          ? 'Not enough of them to carry it'
          : 'No cocoon in sight',
    );
    this.G.audio.play(n ? 'chargeAll' : 'no');
  }
  /* something useful for one that has nothing to do */
  jobNear(k) {
    let best = null,
      bd = 1e9;
    const look = (t, reach, bias) => {
      const d = dist2(k.pos, t.pos) - (t.radius || 0);
      if (d < reach && d + bias < bd) {
        bd = d + bias;
        best = t;
      }
    };
    for (const w of this.G.wilds) if (w.alive) look(w, ARMY.seek, 0);
    for (const n of this.knots()) if (n.room > 0) look(n, ARMY.seek + 1.5, 0);
    for (const c of this.cocoons)
      if (!c.home && !c.tired && c.coming < c.need) look(c, ARMY.seek, 1);
    if (this.gate?.alive) look(this.gate, ARMY.seek, 0);
    return best;
  }
}
