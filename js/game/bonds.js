// BONDS — the hearts between you and each of your kin. Fighting side by side, petting and treats
// fill them. Every heart makes a kin a little stronger, and at three it will jump in front of a blow
// for you. Now and then a kin that likes you digs something up.
//
// kin.love = points so far, kin.bond = full hearts (0 to 5).
import { MARK, SHAPE } from './fx.js';
import { MOVES } from './moves.js';
import { xpNeed } from '../kin/genome.js';
import { dist2, listOf, pick, rand } from '../core/util.js';

export const HEARTS = [6, 18, 40, 75, 120]; // points for the first, second... heart
export const COVER_AT = 3; // hearts at which a kin takes a blow for you
const PET = { love: 3, wait: 100 };
const FIGHT = 1; // points for every fight you win together
const TREAT = { love: 9, xp: 0.35 }; // xp = share of a level

/* what kind of soul it is. It never changes, and it shows in how it behaves at home */
export const NATURES = {
  brave: ['Brave', 'First in, last out.'],
  sleepy: ['Sleepy', 'Could nap on a falling star.'],
  curious: ['Curious', 'Has its nose in everything.'],
  greedy: ['Greedy', 'Knows exactly how many treats you carry.'],
  gentle: ['Gentle', 'Never steps on a snail.'],
  proud: ['Proud', 'Likes to be looked at.'],
  silly: ['Silly', 'Chases its own shadow, and loses.'],
  shy: ['Shy', 'Watches from behind the others first.'],
};
export function natureOf(kin) {
  let h = 7;
  for (const ch of kin.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const L = Object.keys(NATURES);
  return L[(h >>> 3) % L.length];
}
/* how far the next heart is filled, 0..1 */
export function nextHeart(kin) {
  const n = kin.bond || 0;
  if (n >= HEARTS.length) return 0;
  const from = n ? HEARTS[n - 1] : 0;
  return ((kin.love || 0) - from) / (HEARTS[n] - from);
}

export class Bonds {
  constructor(G) {
    this.G = G;
    this.reset();
  }
  reset() {
    this.petted = new Map(); // kin -> when you may pet it again
    this.covered = false;
    this.digT = rand(60, 110);
    this.stillT = 0;
    this.againT = 0; // nobody wants to be asked all the time
  }
  bout() {
    this.covered = false;
  }
  /* c = its body, if it is around. Gives back true if that filled a heart */
  add(kin, n, c = this.G.skein.find(q => q.kin === kin), quiet) {
    const G = this.G,
      was = kin.bond || 0;
    kin.love = (kin.love || 0) + n;
    kin.bond = HEARTS.filter(h => kin.love >= h).length;
    if (kin.bond <= was) return false;
    G.tell('heart', kin);
    G.audio.play('wish');
    if (c && !c.gone) this.hearts(c, 9);
    if (quiet) return true;
    G.hud.toast(
      kin.bond === COVER_AT
        ? `${kin.name} would take a blow for you now`
        : `${kin.name} likes you more (${kin.bond} of ${HEARTS.length} hearts)`,
      'heart',
    );
    return true;
  }
  hearts(c, n) {
    const p = c.head();
    for (let i = 0; i < n; i++)
      this.G.fight.later(i * 0.06, () =>
        this.G.fx.add.add(
          p.x + rand(-0.35, 0.35),
          p.y + rand(0, 0.3),
          p.z + rand(-0.35, 0.35),
          rand(-0.3, 0.3),
          rand(0.8, 1.5),
          rand(-0.3, 0.3),
          rand(0.8, 1.2),
          rand(0.25, 0.42),
          i % 2 ? 0xff7a9a : 0xffc0d0,
          { shape: SHAPE.leaf, drag: 0.6, rot: rand(0, 6), spin: rand(-2, 2) },
        ),
      );
  }
  afterFight(foes) {
    if (foes < 1) return;
    const n = FIGHT * Math.min(3, foes),
      happy = this.G.skein.filter(c => this.add(c.kin, n, c, true)).map(c => c.kin);
    if (!happy.length) return;
    // several at once share one line
    const guard = happy.filter(k => k.bond === COVER_AT);
    this.G.hud.toast(
      guard.length
        ? `${listOf(guard.map(k => k.name))} would take a blow for you now`
        : happy.length > 1
          ? `${listOf(happy.map(k => k.name))} like you more`
          : `${happy[0].name} likes you more (${happy[0].bond} of ${HEARTS.length} hearts)`,
      'heart',
    );
  }

  /* ---------- petting ---------- */
  mayPet(kin) {
    return !(this.petted.get(kin) > this.G.time);
  }
  /* the kin you are standing next to, for the button beside your thumb */
  near(P) {
    const G = this.G;
    if (this.stillT < 1 || G.calmT < 2 || G.time < this.againT) return null;
    if (G.zoneName !== 'hub' && G.calmT > 14) return null; // out there, only right after a fight
    let best = null,
      bd = 1.7;
    for (const c of [...G.skein, ...G.village.folk]) {
      if (c.gone || c.away || !this.mayPet(c.kin)) continue;
      const d = dist2(c.pos, P) - c.radius;
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best && [bd + 1.5, { icon: 'pet', text: 'Pet', do: () => this.pet(best) }];
  }
  pet(c) {
    const G = this.G,
      P = G.player;
    if (!this.mayPet(c.kin)) return;
    this.petted.set(c.kin, G.time + PET.wait);
    this.againT = G.time + (G.zoneName === 'hub' ? 3 : 30);
    P.yaw = Math.atan2(c.pos.x - P.pos.x, c.pos.z - P.pos.z);
    c.yaw = P.yaw + Math.PI;
    c.busy = 1.4;
    P.rig.play('cast', 0.9);
    c.rig.play('cheer', 1.4);
    G.audio.play('purr', { at: c.pos });
    G.haptic([6, 40, 6, 40, 6, 40, 6]);
    G.fight.later(0.25, () => {
      if (c.gone) return;
      G.audio.cry(c, 0.7);
      this.hearts(c, 5);
    });
    if (c.maxHp) c.hp = Math.min(c.maxHp, c.hp + c.maxHp * 0.2);
    this.add(c.kin, PET.love, c);
    G.tell('pet', c.kin);
  }

  /* ---------- treats from the garden ---------- */
  treat(kin) {
    const G = this.G,
      s = G.save;
    if (s.treats < 1) return false;
    s.treats--;
    const c = G.skein.find(q => q.kin === kin);
    G.audio.play('eat');
    G.haptic(12);
    G.kinXp(kin, Math.round(xpNeed(kin.level) * TREAT.xp));
    this.add(kin, TREAT.love, c);
    if (c) c.hp = c.maxHp;
    G.tell('treat', kin);
    G.store();
    return true;
  }

  /* ---------- a kin throws itself in front of a blow ---------- */
  cover(src) {
    const G = this.G,
      P = G.player;
    if (this.covered) return false;
    const c = G.skein
      .filter(q => q.alive && !q.away && (q.kin.bond || 0) >= COVER_AT && dist2(q.pos, P.pos) < 9)
      .sort((a, b) => b.kin.bond - a.kin.bond)[0];
    if (!c) return false;
    this.covered = true;
    const a = src ? Math.atan2(src.pos.x - P.pos.x, src.pos.z - P.pos.z) : P.yaw;
    G.fx.silk(c.pos, 14, 2);
    c.pos.x = P.pos.x + Math.sin(a) * 1.1;
    c.pos.z = P.pos.z + Math.cos(a) * 1.1;
    c.yaw = a;
    c.rig.play('roar', 0.9);
    c.busy = 0.7;
    c.hp = Math.max(1, c.hp - c.maxHp * 0.35);
    P.mercy = 1.4;
    P.hp = Math.max(P.hp, Math.round(P.maxHp * 0.12));
    G.slowMo(0.2, 0.9);
    G.shake(0.3);
    G.audio.play('guard', { at: c.pos });
    G.audio.cry(c, 1.3);
    G.haptic([30, 40, 30]);
    G.hud.shout(`${c.kin.name} covers you!`, c.head().clone(), '#FFC0D0', true);
    G.fx.marks.add(MARK.wave, c.pos.x, c.pos.z, 3.4, 0xffc0d0, 0.5);
    this.hearts(c, 7);
    G.tell('cover', c.kin);
    return true;
  }

  /* ---------- all the time ---------- */
  update(dt) {
    const G = this.G,
      P = G.player;
    this.stillT = Math.hypot(P.vx, P.vz) < 0.4 ? this.stillT + dt : 0;
    if (G.army || G.night || G.fighting || G.frozen || G.calmT < 6 || P.down) return;
    if (Math.hypot(P.vx, P.vz) > 2 && (this.digT -= dt) < 0) {
      this.digT = rand(80, 150);
      this.dig();
    }
  }
  /* somebody's nose was right */
  dig() {
    const G = this.G,
      c = pick(G.skein.filter(q => q.alive && !q.away && (q.kin.bond || 0) >= 1));
    if (!c) return;
    c.busy = 1.5;
    c.rig.play(MOVES.quake?.act || 'slam', 1.1);
    G.audio.cry(c, 0.8);
    G.fight.later(0.7, () => {
      if (c.gone) return;
      G.fx.dust(c.pos, 8, 2);
      G.audio.play('thud', { at: c.pos, v: 0.6 });
      const p = c.pos.clone();
      p.y += 0.3;
      G.loot.drop('tuft', p, 3 + 2 * (c.kin.bond || 1));
      if (Math.random() < 0.5) G.loot.drop(pick(['ember', 'tide', 'gale', 'stone']), p, 1);
      G.hud.shout('Look what I found!', c.head().clone(), '#FFE9A8');
      G.tell('dig', c.kin);
    });
  }
}
