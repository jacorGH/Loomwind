// FIGHT — how strikes land, and how elements cling and react. The moves themselves are in moves.js.
import { ELEMENTS, matchup, pairElement, threadsOf } from '../kin/elements.js';
import { MOVES } from './moves.js';
import { FIGHT, COMPANION, ARMY } from '../config.js';
import { MARK, SHAPE } from './fx.js';
import { groundHeight } from '../world/ground.js';
import { rand, TAU, dist2, angleTo } from '../core/util.js';
import * as THREE from '../three.js';

const V = () => new THREE.Vector3(),
  a1 = V(),
  a2 = V();

export class Fight {
  constructor(G) {
    this.G = G;
    this.fxs = [];
  }
  /* things in flight: breaths, orbs, whirlwinds, burning ground */
  add(fn) {
    this.fxs.push({ t: 0, fn });
  }
  later(d, fn) {
    this.fxs.push({
      t: 0,
      fn: (dt, t) => {
        if (t < d) return true;
        fn();
        return false;
      },
    });
  }
  update(dt) {
    for (let i = 0; i < this.fxs.length; i++) {
      const e = this.fxs[i];
      e.t += dt;
      let going = false;
      try {
        going = e.fn(dt, e.t) !== false;
      } catch (err) {
        console.error(err); // drop the broken effect and let the fight go on
      }
      if (!going) this.fxs.splice(i--, 1);
    }
  }
  clear() {
    this.fxs.length = 0;
  }

  foes(team) {
    return this.G.foesOf(team);
  }
  within(team, x, z, r, fn) {
    if (team === 'ally') this.G.finds.smash(x, z, r);
    for (const f of this.foes(team))
      if (f.alive && Math.hypot(f.pos.x - x, f.pos.z - z) < r + f.radius) fn(f);
  }

  /* ---------- one strike ----------
     o: power, el (element or null), will, push, heavy, mark (does it leave its element?), crit */
  strike(src, tgt, o) {
    const G = this.G;
    if (!tgt || !tgt.alive || tgt.safe > 0) return 0;
    if (tgt.isKinling) return tgt.struck(src, o); // they count blows instead of health
    if (tgt.isPlayer) {
      if (tgt.dodgeSafe > 0) {
        G.perfectDodge(src);
        return 0;
      }
      if (tgt.mercy > 0) return 0;
    }
    const ally = tgt.team === 'wild'; // is this one of your side's hits?
    let d = o.power * (1 + rand(-FIGHT.vary, FIGHT.vary)),
      m = o.el ? matchup(o.el, tgt.element || 'prism', FIGHT.strong, FIGHT.weak) : 1;
    if (tgt.isPlayer) m = 1;
    d *= m;
    d *= 100 / (100 + tgt.guard * (tgt.st.guardDown > 0 ? 2.5 : 5.5));
    if (src?.st?.weaken > 0) d *= 0.62;
    if (tgt.dazed > 0) d *= FIGHT.dazeTake;
    if (tgt.ward > 0) d *= 0.35; // a warded champion, until its guard breaks
    if (tgt.st.shield > 0) d *= COMPANION.rally.take;
    if (src?.has?.('undertow') && tgt.mark) d *= 1.3;
    if (tgt.isPlayer && G.skeinHas('bulwark')) d *= 0.86;
    if (tgt.team === 'ally' && !tgt.isPlayer)
      d *= COMPANION.tough * (1 - Math.min(0.7, G.perk('kinTough'))) * G.perks.ease.harm;
    const crit = ally && (o.crit || Math.random() < FIGHT.crit + G.perk('crit'));
    if (crit) d *= FIGHT.critMul;
    if (ally) d *= G.perks.might(src, tgt);
    if (tgt.isPlayer) {
      d = G.perks.soak(d, src);
      if (!d) return 0;
    }
    d = Math.max(1, Math.round(d));
    tgt.hp = Math.max(0, tgt.hp - d);
    tgt.lastHit = 0;
    tgt.hitBy = src;
    const c = tgt.center(a1).clone(),
      from = src ? Math.atan2(tgt.pos.x - src.pos.x, tgt.pos.z - src.pos.z) : 0;
    // show it
    if (tgt.isPlayer) G.player.hurt(d, from, src);
    else {
      tgt.rig.hit(Math.cos(from - tgt.yaw) > 0 ? -1 : 1);
      if (!(tgt.st.freeze > 0)) tgt.km.u.uFlash.value = 0.85;
    }
    G.hud.number(
      d,
      c,
      ally ? (crit ? 'crit' : m > 1.15 ? 'strong' : m < 0.85 ? 'weak' : '') : 'ours',
      o.el ? ELEMENTS[o.el].color : 0xffffff,
      tgt,
    );
    if (o.quiet !== true) {
      G.fx.slash(c, o.el ? ELEMENTS[o.el].glow : 0xfff0cc, from, o.heavy);
      G.fx.spark(c, o.el ? ELEMENTS[o.el].glow : 0xffe2a8, o.heavy ? 9 : 4, o.heavy ? 4.5 : 3);
      G.audio.play(o.heavy ? 'thump' : 'hit', { at: c, el: o.el, v: ally ? 1 : 0.8 });
    }
    if (o.push) tgt.push?.(Math.sin(from) * o.push, Math.cos(from) * o.push);
    if (src?.isPlayer && o.quiet !== true)
      G.hitStop(o.heavy ? 0.075 : 0.035, o.heavy ? 0.16 : 0.05);
    if (
      tgt.has?.('thorns') &&
      src?.alive &&
      !src.isPlayer &&
      !o.quiet &&
      dist2(src.pos, tgt.pos) < 3
    )
      this.chip(src, o.power * 0.35, 'ember');
    // guard
    if (ally && !(tgt.dazed > 0) && !(tgt.steel > 0)) {
      tgt.will -=
        (o.will || 0) *
        (src?.has?.('heavy') ? 1.5 : 1) *
        (m > 1.15 ? 1.35 : 1) *
        (tgt.st.guardDown > 0 ? 1.5 : 1);
      if (tgt.will <= 0) this.daze(tgt);
    }
    if (o.el && o.mark !== false && tgt.hp > 0) this.cling(src, tgt, o.el, o.base || o.power);
    if (ally) G.perks.landed(src, tgt, o);
    if (tgt.hp <= 0) G.felled(tgt, src);
    else tgt.onHurt?.(src, d);
    return d;
  }
  /* small steady harm: burns, thorns */
  chip(tgt, power, el) {
    if (!tgt.alive || tgt.safe > 0 || tgt.isKinling) return;
    const d = Math.max(
      1,
      Math.round(power * (el ? matchup(el, tgt.element || 'prism', 1.3, 0.75) : 1)),
    );
    tgt.hp -= d;
    const c = tgt.center ? tgt.center(a1).clone() : tgt.pos.clone();
    this.G.hud.number(d, c, 'chip', ELEMENTS[el]?.color || 0xffffff, tgt);
    this.G.fx.burst(c, el, 3, 0.5);
    if (tgt.hp <= 0) {
      tgt.hp = tgt.isPlayer ? 1 : 0;
      if (!tgt.isPlayer) this.G.felled(tgt, null);
    }
  }
  daze(t) {
    const G = this.G;
    t.will = 0;
    t.dazed = FIGHT.dazeTime; // the Warden sets its own time in onDazed
    t.rig.pose = 'dazed';
    t.busy = 0;
    t.onDazed?.();
    const c = t.head().clone();
    G.fx.spark(c, 0xfff3b0, 16, 4.5);
    G.hud.shout('Dazed', c, '#FFE9A8');
    G.audio.play('daze', { at: c });
    G.hitStop(0.09, 0.22);
    G.tell('dazed', t);
  }

  /* ---------- elements cling, then react ---------- */
  cling(src, tgt, el, power) {
    const threads = threadsOf(el);
    if (tgt.mark && tgt.reactT <= 0)
      for (const th of threads) {
        const r = pairElement(tgt.mark.el, th);
        if (r) {
          tgt.mark =
            threads.length > 1
              ? { el: threads.find(x => x !== th) || th, t: FIGHT.markTime }
              : null;
          tgt.reactT = FIGHT.reactGap;
          this.react(r, src, tgt, power);
          this.touch(src, tgt, el, power);
          return;
        }
      }
    if (!tgt.mark || threads.length === 1) tgt.mark = { el: threads[0], t: FIGHT.markTime };
    else tgt.mark.t = FIGHT.markTime;
    this.touch(src, tgt, el, power);
  }
  /* the simple effect each element has on contact */
  touch(src, t, el, power) {
    const s = t.st,
      k = t.isBoss || t.king ? 0.4 : 1,
      long = src?.has?.('kindle') ? 2 : 1;
    if (!s) return;
    if (el === 'ember' || el === 'magma') {
      s.burn = 3 * long;
      t.burnPow = Math.max(1, power * 0.13);
    }
    if (el === 'tide') s.slow = 3 * k;
    if (el === 'gale')
      t.push?.(
        (t.pos.x - (src?.pos.x ?? t.pos.x)) * 1.6,
        (t.pos.z - (src?.pos.z ?? t.pos.z)) * 1.6,
      );
    if (el === 'stone' || el === 'dune') t.will -= power * 0.3;
    if (el === 'steam') s.weaken = 4;
    if (el === 'storm') s.stun = Math.max(s.stun, 0.3 * k);
    if (el === 'frost') s.slow = 3.5 * k;
    if (el === 'bloom') s.root = Math.max(s.root, 1.2 * k);
    if (el === 'dune') s.guardDown = 3;
    if (t.isPlayer) {
      s.burn = Math.min(s.burn, 2);
      s.root = 0;
      s.stun = 0;
    }
  }
  react(id, src, tgt, power) {
    const G = this.G,
      R = FIGHT.reactions[id],
      E = ELEMENTS[id],
      c = tgt.center(a2).clone(),
      team = src?.team || 'ally',
      k = tgt.isBoss || tgt.king ? 0.4 : 1,
      p = power * R.power * (team === 'ally' ? 1 + G.perk('react') : 1);
    if (team === 'ally') G.chain.add(3, 'react');
    G.hud.shout(R.name, c, '#' + E.color.toString(16).padStart(6, '0'), true);
    G.audio.play('react', { at: c, el: id });
    G.fx.burst(c, id, 26, 1.35);
    G.hitStop(0.06, 0.2);
    if (team === 'ally') G.tell('reaction', id);
    const hit = (t, q = 1) =>
      this.strike(src, t, { power: p * q, el: id, will: R.will, mark: false, quiet: true });
    if (id === 'steam') {
      G.fx.marks.add(MARK.wave, c.x, c.z, R.radius, E.color, 0.45);
      this.within(team, c.x, c.z, R.radius, t => {
        hit(t);
        t.st.weaken = R.weaken;
      });
    }
    if (id === 'storm') {
      let from = tgt;
      const seen = new Set([tgt]);
      hit(tgt);
      tgt.st.stun = R.stun * k;
      for (let j = 1; j <= R.jumps; j++) {
        let best = null,
          bd = 6.5;
        for (const f of this.foes(team)) {
          const d = dist2(f.pos, from.pos);
          if (f.alive && !seen.has(f) && d < bd) {
            bd = d;
            best = f;
          }
        }
        if (!best) break;
        seen.add(best);
        const a = from,
          b = best;
        this.later(j * 0.09, () => {
          this.bolt(a.center(V()), b.center(V()), E.glow);
          if (b.alive) {
            hit(b, 0.75);
            b.st.stun = R.stun;
          }
        });
        from = best;
      }
    }
    if (id === 'magma') {
      hit(tgt, 1.4);
      this.pool(src, team, c.x, c.z, R.radius, p, R.time);
    }
    if (id === 'frost') {
      hit(tgt);
      if (tgt.isBoss || tgt.king) tgt.st.slow = 3;
      else {
        tgt.st.freeze = R.freeze;
        tgt.busy = 0;
      }
      G.fx.marks.add(MARK.ice, c.x, c.z, 2, E.color, 2.2);
      G.audio.play('freeze', { at: c });
    }
    if (id === 'bloom') {
      hit(tgt);
      tgt.st.root = R.root * k;
      G.fx.marks.add(MARK.roots, c.x, c.z, 2.4, 0x6fc04a, R.root);
      if (team === 'ally') G.healAll(R.heal * (G.army ? ARMY.bloomHeal : 1)); // an army does this a lot
    }
    if (id === 'dune') {
      hit(tgt);
      tgt.st.guardDown = R.guardDown;
      G.fx.marks.add(MARK.wave, c.x, c.z, 2.6, E.color, 0.4);
    }
  }
  bolt(a, b, color) {
    const d = V().subVectors(b, a),
      L = d.length(),
      n = Math.max(4, Math.round(L * 5));
    let px = 0,
      py = 0;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      px = rand(-0.22, 0.22);
      py = rand(-0.22, 0.22);
      this.G.fx.add.add(
        a.x + d.x * t + px,
        a.y + d.y * t + py,
        a.z + d.z * t - px,
        0,
        0,
        0,
        rand(0.1, 0.24),
        rand(0.3, 0.7),
        i % 2 ? color : 0xffffff,
        { shape: SHAPE.spark, drag: 0, rot: rand(0, 3) },
      );
    }
  }
  pool(src, team, x, z, r, power, time) {
    const k = this.G.fx.marks.add(MARK.magma, x, z, r, 0xff6a1f, time);
    let tick = 0.2;
    void k;
    this.add((dt, t) => {
      tick -= dt;
      if (Math.random() < dt * 14) {
        const a = Math.random() * TAU,
          d = Math.sqrt(Math.random()) * r;
        this.G.fx.add.add(
          x + Math.cos(a) * d,
          groundHeight(x, z) + 0.1,
          z + Math.sin(a) * d,
          0,
          rand(0.8, 2),
          0,
          0.6,
          0.18,
          0xffb05a,
          { drag: 0.5, grow: -0.6 },
        );
      }
      if (tick <= 0) {
        tick = 0.55;
        this.within(team, x, z, r, f =>
          this.strike(src, f, { power, el: 'magma', will: 3, mark: false, quiet: true }),
        );
      }
      return t < time;
    });
  }

  /* ============================== using a move ============================== */
  /* aim: {yaw, x, z}. Wild kin commit to where they aimed; yours track their target. */
  cast(c, target, moveId, o = {}) {
    const M = MOVES[moveId],
      el = o.el || c.element,
      rank = c.stage || 1,
      k = {
        el,
        E: ELEMENTS[el],
        power: c.power * (o.power ?? COMPANION.movePower) * (1 + 0.14 * (rank - 1)),
        rank,
        team: c.team,
        big: 1 + 0.1 * (rank - 1),
      };
    if (target) c.yaw = angleTo(c.pos, target.pos);
    const aim = o.aim || {
      yaw: c.yaw,
      x: target ? target.pos.x : c.pos.x + Math.sin(c.yaw) * 4,
      z: target ? target.pos.z : c.pos.z + Math.cos(c.yaw) * 4,
    };
    c.rig.play(M.act, M.dur);
    c.busy = Math.max(c.busy, M.dur * 0.9);
    this.G.audio.play('cast', { at: c.pos, el });
    this.G.audio.cry(c, 0.7);
    this.later(o.now ? 0 : M.wind, () => {
      if (c.gone || c.hp <= 0) return;
      if (target && target.alive && !o.aim) {
        aim.x = target.pos.x;
        aim.z = target.pos.z;
        aim.yaw = c.yaw = angleTo(c.pos, target.pos);
      }
      M.run(this, c, target, k, aim);
    });
    return M.dur;
  }
  hitWith(c, t, k, mul, will, o = {}) {
    return this.strike(c, t, {
      power: k.power * mul,
      base: k.power,
      el: k.el,
      will,
      move: true,
      ...o,
    });
  }
}
