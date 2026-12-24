// CHAIN — every hit in a row makes the next one better. A change of pace counts double, a blow sets
// you back, and when the chain runs out it pays for itself in tufts. It also feeds the flare: once
// that is full, the horn calls down the Great Weave.
import { CHAIN, COMPANION, NIGHT, ARMY } from '../config.js';
import { ELEMENTS } from '../kin/elements.js';
import { MARK } from './fx.js';
import { dist2 } from '../core/util.js';

export class Chain {
  constructor(G) {
    this.G = G;
    this.reset();
  }
  reset() {
    this.n = 0; // links so far
    this.t = 0; // time left before it runs out
    this.tier = 0;
    this.last = null;
    this.best = 0; // longest of this fight
    this.flare = 0; // 0..1
    this.spent = 0; // it does not fill again right after it was used
    this.bumped = 0; // tells the HUD that it grew
  }
  get hold() {
    const C = this.G.army ? CHAIN.army : CHAIN;
    return C.hold - this.tier * C.faster + this.G.perk('chainTime');
  }
  get might() {
    return 1 + CHAIN.might[this.tier];
  }
  /* how much faster your kin are ready again */
  get haste() {
    return 1 + CHAIN.haste[this.tier];
  }

  /* one of yours has hit something. Gives back how many links that was worth */
  hit(src, o) {
    if (src?.isKinling) {
      // a whole crowd nibbles all the time: that keeps a chain going, but it does not build one
      if (o.kind) return this.add(1, o.kind);
      this.nibble = (this.nibble || 0) + 1;
      return this.nibble % ARMY.nibbles ? this.keep(2.5) : this.add(1);
    }
    const kind =
      o.kind || (src?.isPlayer ? (o.heavy ? 'heavy' : 'swing') : o.move ? 'move' : 'swipe');
    if (o.quiet && !o.kind && !o.move) return this.keep(1.2);
    if (kind === 'swipe') return this.add(1); // what your kin do on their own is no change of pace
    return this.add(1, kind);
  }
  /* a small thing that only stops it from running out */
  keep(t) {
    if (this.n) this.t = Math.max(this.t, Math.min(this.hold, t));
    return 0;
  }
  add(n, kind) {
    const G = this.G;
    if (kind && kind !== this.last) {
      if (this.last) n += 1;
      this.last = kind;
    }
    this.n += n;
    this.t = this.hold;
    this.bumped++;
    this.best = Math.max(this.best, this.n);
    G.save.stats.chain = Math.max(G.save.stats.chain || 0, this.n);
    this.feed(n * (G.army ? CHAIN.army.flare : CHAIN.flare));
    const tier = CHAIN.steps.filter(s => this.n >= s).length;
    if (tier > this.tier) this.climb(tier);
    return n;
  }
  climb(tier) {
    const G = this.G,
      P = G.player;
    this.tier = tier;
    G.audio.play('chain', { n: tier });
    G.haptic(10 + tier * 6);
    G.cam.punch(1.2 + tier * 0.6);
    G.fx.marks.add(MARK.wave, P.pos.x, P.pos.z, 2.2 + tier * 0.5, CHAIN.colors[tier], 0.45);
    if (G.perk('finish')) P.charged = true;
    G.flow?.climbed(tier);
    G.tell('chain', tier);
  }
  /* a blow got through: part of it unravels */
  cut() {
    if (!this.n) return;
    const G = this.G;
    if (G.perk('ribbon') && G.perks.ribbon) {
      G.perks.ribbon = false;
      return;
    }
    let left = Math.floor(this.n * Math.min(0.95, CHAIN.keep + G.perk('grip')));
    if (G.perk('softFall') && this.tier) left = Math.max(left, CHAIN.steps[this.tier - 2] || 0);
    this.n = left;
    this.tier = CHAIN.steps.filter(s => left >= s).length;
    this.t = Math.min(this.t, this.hold);
    if (!left) this.last = null;
    G.flow?.slipped();
  }
  /* it ran out, or the fight is over: tufts for every link */
  bank() {
    const G = this.G,
      n = this.n;
    this.n = this.t = this.tier = 0;
    this.last = null;
    if (n < CHAIN.steps[0]) return G.flow?.ended(0);
    const got = Math.round(
      n *
        (G.army ? CHAIN.army.pay : CHAIN.pay) *
        (1 + Math.min(1, n / 400)) *
        G.loot.greed *
        (G.night ? NIGHT.loot : 1),
    );
    G.loot.give('tuft', got);
    G.audio.play('bank', { n: Math.min(10, 3 + n / 12) });
    G.flow?.ended(n, got);
    G.tell('bank', n);
  }

  /* ---------- the flare ---------- */
  feed(v) {
    if (this.flare >= 1 || !this.ready || this.spent > 0) return;
    this.flare = Math.min(1, this.flare + v * (1 + this.G.perk('flare')));
    if (this.flare < 1) return;
    const G = this.G;
    G.audio.play('flare');
    G.haptic([12, 40, 12]);
    G.flow?.flared();
  }
  /* there is nobody to weave with at the very start */
  get ready() {
    const G = this.G;
    return G.army ? G.army.freed > 0 : G.skein.length > 0;
  }
  /* Everyone rushes to your side, uses their move at once, and then the thread itself lashes out. */
  great() {
    const G = this.G,
      P = G.player,
      L = G.skein.filter(c => !c.away),
      el = P.infuse?.el || L[0]?.element || null;
    this.flare = 0;
    this.spent = 3; // its own hits do not fill it again
    P.mercy = 2.2;
    P.swing = null;
    P.buffer = 0;
    P.rig.play('cheer', 1.2);
    G.slowMo(0.22, 0.55);
    G.cam.punch(-5);
    G.audio.play('great');
    G.haptic([20, 30, 20, 30, 60]);
    G.hud.shout('Great Weave', P.center().clone(), '#FFE9A8', true);
    G.fx.marks.add(MARK.heal, P.pos.x, P.pos.z, 4.4, 0xffe0a0, 1);
    L.forEach((c, i) => {
      c.rally(i, L.length);
      G.fight.later(0.36, () => {
        if (!c.gone)
          G.fight.bolt(c.center().clone(), P.h.staffPoint(0.95).clone(), ELEMENTS[c.element].glow);
      });
      G.fight.later(0.46 + i * 0.2, () => {
        const t = c.alive && !c.away && G.nearestFoe(P.pos, 14);
        if (!t) return;
        this.add(2, 'great' + i);
        G.fight.cast(c, t, c.kin.gene.move, {
          now: true,
          power: COMPANION.movePower * CHAIN.great,
        });
      });
    });
    G.fight.later(0.7 + L.length * 0.2, () => {
      if (P.down) return;
      P.rig.play('atk3', 0.5);
      G.fx.silk(P.pos, 40, 7, 0.6);
      G.cam.punch(4);
      G.shake(0.5);
      G.perks.blast(P.pos.x, P.pos.z, 7.5, P.power * 2.6, el, { will: 70, push: 10, mark: true });
      this.add(4, 'great');
    });
    G.healPlayer(0.12);
    G.save.flags.tip_flare = 1;
    G.tell('great');
  }

  update(dt) {
    this.G.audio.chain = this.tier;
    this.spent -= dt;
    if (this.flare >= 1 && this.G.fighting) this.G.tip('flare');
    if (!this.n) return;
    // nothing left to hit: do not make anyone wait for the reward
    const foe = this.G.fighting || this.G.army?.busy;
    this.t -= dt * (foe ? 1 : 1.8);
    if (this.t <= 0) this.bank();
  }
  /* is there anything within reach worth calling the Great Weave for? */
  worthIt() {
    const P = this.G.player.pos;
    return this.G.foesOf('ally').some(f => f.alive && !(f.safe > 0) && dist2(f.pos, P) < 14);
  }
}
