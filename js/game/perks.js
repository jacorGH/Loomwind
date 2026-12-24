// PERKS — everything that makes you better adds up here. Stitches of the Tapestry, charms on your
// cloak and boons of a Long Night are all just lists of [what, how much]. The rest of the game asks
// G.perk('what') for plain numbers, and calls the moments below (landed, heavy, perfect...) so that
// the tricks can happen.
//
// What can be given. Numbers like 0.1 mean 10% more, the others are pieces, seconds, meters or simply
// "you have it":
//   your blows    power crit reach spin wave finish twin react opener execute lastStand frostHeavy dyes
//   your body     hp tough speed secondWind phoenix stoneGuard thorns
//   your rolls    roll pips late cut tideHeal galeRing emberTrail
//   your thread   wind strain spools bindReach snare freeSpool gilt
//   your kin      kinPower kinTough kinSize cool rally slot echoMove choir orbit popCalm
//   your chain    chainTime chainPower grip softFall ribbon goldChain flare flareDrip emberHit stormHit
//   your pockets  tufts magnet xp tuftHeal
//   your army     throwRate throwReach hornReach landing carry cap wits kinHearts
import * as THREE from '../three.js';
import { TALENTS, BANNER } from './talents.js';
import { charmById } from './charms.js';
import { boonById } from './boons.js';
import { ELEMENTS, BASE_ELEMENTS } from '../kin/elements.js';
import { DIFFICULTY } from '../config.js';
import { MARK, SHAPE } from './fx.js';
import { settings } from '../core/save.js';
import { groundHeight } from '../world/ground.js';
import { clamp, dist2, pick, rand, TAU } from '../core/util.js';

const v = new THREE.Vector3();
const SHELL_BACK = 14; // seconds until the stone shell has grown back

export class Perks {
  constructor(G) {
    this.G = G;
    this.sum = {};
    this.reset();
  }
  reset() {
    this.links = 0;
    this.sparks = 0;
    this.choir = 0;
    this.shell = false;
    this.shellT = 1;
    this.orbitA = 0;
    this.stung = new Map();
    this.waves = [];
    this.trailT = 0;
    this.phoenixUsed = false;
    this.bout();
  }
  /* once per fight */
  bout() {
    this.windUsed = false;
    this.ribbon = true;
    this.cutBy = new Set();
  }
  of(id) {
    return this.sum[id] || 0;
  }
  /* add it all up again. Call this whenever something was bought, worn, won or lost */
  refresh() {
    const G = this.G,
      s = G.save,
      out = {};
    const add = (give, times = 1) => {
      for (const k in give) out[k] = (out[k] || 0) + give[k] * times;
    };
    for (const t of G.army ? BANNER : TALENTS) add(t.give, s.talents[t.id] || 0);
    for (const id of s.worn) add(charmById(id)?.give);
    for (const b of G.night?.boons || []) add(boonById(b.id).give, b.rank);
    for (const give of G.army?.gifts() || []) add(give);
    this.sum = out;
    for (const q of G.army?.squads || []) q.refresh();
    G.player.setLevel(s.level);
  }
  get ease() {
    return DIFFICULTY[settings.difficulty] || DIFFICULTY.normal;
  }

  /* ---------- how hard your side hits, and how much of a blow gets through ---------- */
  might(src, tgt) {
    const G = this.G,
      P = G.player,
      hero = src?.isPlayer;
    let m = G.chain.might * (1 + this.of(hero ? 'power' : 'kinPower'));
    m *= 1 + this.of('chainPower') * Math.min(20, Math.floor(G.chain.n / 5));
    if (this.of('opener') && tgt.hp >= tgt.maxHp) m *= 1 + this.of('opener');
    if (this.of('lastStand') && P.hp < P.maxHp / 3) m *= 1 + this.of('lastStand');
    if (G.chain.tier >= 4) m *= 1 + this.of('goldChain');
    if (src?.kin?.bond) m *= 1 + src.kin.bond * 0.02;
    if (src?.kin?.gene.gilt) m *= 1.1;
    return m;
  }
  /* a blow on its way to you -> what is left of it */
  soak(d, src) {
    const G = this.G,
      P = G.player;
    d *= this.ease.harm * (1 - Math.min(0.6, this.of('tough')));
    if (this.shell) {
      this.shell = false;
      this.shellT = SHELL_BACK;
      P.mercy = 0.5;
      G.hud.shout('Shell!', P.center().clone(), '#FFD98A');
      G.audio.play('guard', { at: P.pos });
      G.fx.burst(P.center().clone(), 'stone', 16, 1.2);
      return 0;
    }
    d = Math.max(1, Math.round(d));
    if (d < P.hp) return d;
    if (G.kinCover(src)) return 0;
    if (this.of('secondWind') && !this.windUsed) {
      this.windUsed = true;
      this.stand('Second wind', 0.25);
      return 0;
    }
    if (this.of('phoenix') && !this.phoenixUsed) {
      this.phoenixUsed = true;
      this.stand('Unbroken', 0.5);
      return 0;
    }
    return d;
  }
  /* on your feet again, with everything around you thrown back */
  stand(word, share) {
    const G = this.G,
      P = G.player;
    P.hp = Math.max(P.hp, Math.round(P.maxHp * share));
    P.mercy = 1.6;
    G.slowMo(0.25, 0.8);
    G.hud.shout(word, P.center().clone(), '#CFF7B0', true);
    G.audio.play('freed');
    G.fx.heal(P.pos, 16);
    this.blast(P.pos.x, P.pos.z, 5, P.power, null, { push: 11, will: 30 });
  }

  /* ---------- a burst around a point that hits your foes ---------- */
  blast(x, z, r, power, el, o = {}) {
    const G = this.G,
      E = ELEMENTS[el];
    G.fight.within('ally', x, z, r, f =>
      G.fight.strike(G.player, f, {
        power,
        el,
        will: o.will ?? 10,
        push: o.push ?? 3,
        mark: !!o.mark,
        quiet: true,
        echo: true,
      }),
    );
    if (o.show === false) return;
    G.fx.marks.add(MARK.wave, x, z, r, E ? E.color : 0xffe0a0, 0.42);
    v.set(x, groundHeight(x, z) + 0.6, z);
    G.fx.burst(v, el || 'prism', 14, 1.1);
    G.audio.play('boom', { at: v, v: 0.55, el });
  }

  /* ---------- the moments ---------- */
  /* one of yours has landed a hit */
  landed(src, tgt, o) {
    const G = this.G;
    if (o.echo) return;
    if (this.of('execute') && !tgt.isBoss && tgt.alive && tgt.hp < tgt.maxHp * this.of('execute')) {
      tgt.hp = 0;
      G.hud.shout('Last stitch', tgt.center(v).clone(), '#FFE9A8');
    }
    if (o.heavy && src.isPlayer && Math.random() < this.of('frostHeavy') && tgt.st && !tgt.isBoss) {
      tgt.st.freeze = 1.4;
      G.fx.burst(tgt.center(v).clone(), 'frost', 12, 1);
      G.audio.play('freeze', { at: tgt.pos, v: 0.6 });
    }
    const n = G.chain.hit(src, o);
    if (!n) return;
    this.links += n;
    const every = this.of('emberHit') ? Math.max(4, 9 - this.of('emberHit')) : 0;
    if (every && this.links >= every) {
      this.links = 0;
      this.blast(tgt.pos.x, tgt.pos.z, 2.4, G.player.power * 0.9, 'ember', { mark: true });
    }
    this.sparks += n;
    if (this.of('stormHit') && this.sparks >= 12) {
      this.sparks = 0;
      this.lightning(1 + this.of('stormHit'));
    }
    this.choir += n;
    if (this.of('choir') && this.choir >= 25) {
      this.choir = 0;
      G.hud.shout('The whole choir', G.player.center().clone(), '#FFE9A8', true);
      this.freeMoves(0.8);
    }
  }
  /* lightning on the nearest few */
  lightning(count, power = 1.1) {
    const G = this.G,
      P = G.player;
    G.foesOf('ally')
      .filter(f => f.alive && !(f.safe > 0) && dist2(f.pos, P.pos) < 12)
      .sort((a, b) => dist2(a.pos, P.pos) - dist2(b.pos, P.pos))
      .slice(0, count)
      .forEach((f, i) =>
        G.fight.later(i * 0.09, () => {
          if (!f.alive) return;
          const c = f.center(new THREE.Vector3());
          G.fight.bolt(c.clone().setY(c.y + 9), c, 0xfff07a);
          G.audio.play('zap', { at: c });
          G.fight.strike(P, f, {
            power: P.power * power,
            el: 'storm',
            will: 12,
            mark: false,
            quiet: true,
            echo: true,
          });
        }),
      );
  }
  /* every kin beside you uses its move, without having to rest after it */
  freeMoves(power = 1) {
    const G = this.G;
    G.skein
      .filter(c => c.alive && !c.away)
      .forEach((c, i) =>
        G.fight.later(i * 0.2, () => {
          const t = c.alive && !c.away && G.nearestFoe(c.pos, 13);
          if (t)
            G.fight.cast(c, t, c.kin.gene.move, {
              now: true,
              power: G.C.COMPANION.movePower * power,
            });
        }),
      );
  }

  /* your heavy swing. x, z is where it comes down, hits = how many it struck */
  heavy(x, z, yaw, hits) {
    const G = this.G,
      P = G.player,
      el = P.infuse?.el || null;
    if (this.of('wave')) this.throwWave(yaw, el);
    if (P.charged) {
      P.charged = false;
      this.blast(x, z, 3.6, P.power * 1.8, el || 'ember', { push: 7, will: 34, mark: true });
      G.shake(0.3);
    }
    if (hits && Math.random() < this.of('twin'))
      G.fight.later(0.16, () => {
        this.blast(x, z, 2.3, P.power * 1.4, el, { will: 20, show: false });
        G.fx.slash(v.set(x, P.pos.y + 0.8, z), el ? ELEMENTS[el].glow : 0xfff0cc, yaw + 0.8, true);
        G.audio.play('swingBig', { at: P.pos });
      });
  }
  throwWave(yaw, el) {
    const P = this.G.player;
    this.waves.push({
      x: P.pos.x + Math.sin(yaw),
      z: P.pos.z + Math.cos(yaw),
      yaw,
      el,
      t: 0,
      hit: new Set(),
    });
  }
  /* you rolled at the very last moment */
  perfect() {
    const G = this.G,
      P = G.player;
    if (this.of('tideHeal')) G.healPlayer(this.of('tideHeal'));
    if (this.of('galeRing'))
      this.blast(P.pos.x, P.pos.z, 4.2, P.power * (0.7 + 0.4 * this.of('galeRing')), 'gale', {
        push: 12,
        will: 24,
        mark: true,
      });
  }
  /* something hit you and got through */
  hurt(src) {
    const G = this.G;
    if (!this.of('thorns') || !src?.alive || dist2(src.pos, G.player.pos) > 5) return;
    G.fight.strike(G.player, src, {
      power: G.player.power * this.of('thorns'),
      el: null,
      will: 18,
      push: 4,
      quiet: true,
      echo: true,
    });
    G.fx.spark(src.center(v).clone(), 0xcff7b0, 8, 3.5);
  }
  /* a foe has just been calmed at this place */
  calmed(c) {
    if (!this.of('popCalm')) return;
    const { x, z } = c,
      power = this.G.player.power * (0.5 + 0.4 * this.of('popCalm'));
    this.G.fight.later(0.12, () => this.blast(x, z, 3.2, power, null, { will: 14, push: 4 }));
  }
  /* the element of a plain swing: with all the dyes, a new one each time */
  dye(el) {
    return this.of('dyes') ? pick(BASE_ELEMENTS) : el;
  }

  /* ---------- all the time ---------- */
  update(dt) {
    const G = this.G,
      P = G.player;
    if (this.of('stoneGuard') && !this.shell && (this.shellT -= dt) <= 0) {
      this.shell = true;
      G.fx.marks.add(MARK.heal, P.pos.x, P.pos.z, 1.3, 0xffd98a, 0.5);
      G.audio.play('guard', { v: 0.4 });
    }
    if (this.shell && Math.random() < dt * 9) {
      const a = rand(0, TAU);
      v.set(P.pos.x + Math.cos(a) * 0.6, P.pos.y + rand(0.2, 1.5), P.pos.z + Math.sin(a) * 0.6);
      G.fx.mote(v, 0xffd98a, 0.3, 0.5);
    }
    if (this.of('flareDrip') && G.fighting) G.chain.feed(this.of('flareDrip') * dt);
    if (P.dodgeT > 0 && !P.down) this.rolling(dt);
    this.fly(dt);
    if (this.of('orbit')) this.orbit(dt);
  }
  /* rolling through things */
  rolling(dt) {
    const G = this.G,
      P = G.player;
    if (this.of('cut'))
      for (const f of G.foesOf('ally')) {
        if (!f.alive || this.cutBy.has(f) || dist2(f.pos, P.pos) > f.radius + 0.95) continue;
        this.cutBy.add(f);
        G.fight.later(0.7, () => this.cutBy.delete(f));
        G.fight.strike(P, f, {
          power: P.power * (0.7 + 0.5 * this.of('cut')),
          el: P.infuse?.el || null,
          will: 16,
          push: 1,
          kind: 'cut',
        });
      }
    if (this.of('emberTrail') && (this.trailT -= dt) <= 0) {
      this.trailT = 0.13;
      G.fight.pool(P, 'ally', P.pos.x, P.pos.z, 1.15, P.power * 0.26 * this.of('emberTrail'), 2.2);
    }
  }
  /* cutting threads in flight */
  fly(dt) {
    const G = this.G;
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i],
        E = ELEMENTS[w.el],
        sx = Math.sin(w.yaw),
        sz = Math.cos(w.yaw);
      w.t += dt;
      w.x += sx * 17 * dt;
      w.z += sz * 17 * dt;
      const y = groundHeight(w.x, w.z) + 0.75;
      for (let k = -3; k <= 3; k++) {
        const side = k * 0.3,
          back = -Math.abs(k) * 0.16;
        G.fx.add.add(
          w.x + sz * side + sx * back,
          y,
          w.z - sx * side + sz * back,
          0,
          0,
          0,
          0.16,
          0.42 - Math.abs(k) * 0.05,
          k % 2 ? (E ? E.color : 0xffc86a) : E ? E.glow : 0xfff0cc,
          { shape: SHAPE.glow, drag: 0, grow: -0.8 },
        );
      }
      G.fight.within('ally', w.x, w.z, 1.05, f => {
        if (w.hit.has(f)) return;
        w.hit.add(f);
        G.fight.strike(G.player, f, {
          power: G.player.power * (0.75 + 0.35 * this.of('wave')),
          el: w.el,
          will: 12,
          push: 2,
          kind: 'wave',
          mark: this.of('wave') > 1,
        });
      });
      G.finds?.smash(w.x, w.z, 0.8);
      if (w.t > 0.32 + 0.14 * this.of('wave')) this.waves.splice(i, 1);
    }
  }
  /* small lights that circle you */
  orbit(dt) {
    const G = this.G,
      P = G.player,
      n = Math.min(7, this.of('orbit'));
    this.orbitA += dt * 2.6;
    for (const [f, t] of this.stung) {
      if (t - dt <= 0 || f.gone) this.stung.delete(f);
      else this.stung.set(f, t - dt);
    }
    for (let i = 0; i < n; i++) {
      const a = this.orbitA + (i / n) * TAU,
        r = 1.75 + 0.15 * Math.sin(this.orbitA * 2 + i);
      v.set(
        P.pos.x + Math.cos(a) * r,
        P.pos.y + 0.85 + 0.2 * Math.sin(a * 2),
        P.pos.z + Math.sin(a) * r,
      );
      G.fx.mote(v, 0xffe9a8, 0.42, 0.12);
      G.fx.mote(v, 0xffb84a, 0.24, 0.3);
      for (const f of G.foesOf('ally')) {
        if (
          !f.alive ||
          this.stung.has(f) ||
          Math.hypot(f.pos.x - v.x, f.pos.z - v.z) > f.radius + 0.45
        )
          continue;
        this.stung.set(f, 0.55);
        G.fight.strike(P, f, {
          power: P.power * 0.42,
          el: null,
          will: 4,
          quiet: true,
          echo: true,
          mark: false,
        });
        G.fx.spark(v, 0xffe9a8, 5, 2.4);
        G.audio.play('tick', { at: P.pos, v: 0.4 });
      }
    }
  }
  /* 0..1, how far the shell has grown back, for the HUD */
  get shellShare() {
    return this.of('stoneGuard') ? (this.shell ? 1 : clamp(1 - this.shellT / SHELL_BACK)) : 0;
  }
}
