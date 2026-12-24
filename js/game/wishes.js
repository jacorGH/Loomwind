// WISHES — small things the village would love to see done. Three at a time, all of them things you
// would do anyway. Each pays right away, and every fifth one comes with a bundle.
//
// A wish that can come up: id, icon, text(n, x), on = the moment it listens for (see G.tell),
// ok(data, x) = does this one count, many = [fewest, most], pay = tufts for the whole wish,
// x = who or what it is about (a function picks one), when = only offered when this is true.
import { SPECIES } from '../kin/species.js';
import { ELEMENTS, BASE_ELEMENTS, HYBRIDS, threadsOf } from '../kin/elements.js';
import { elementOf } from '../kin/genome.js';
import { ZONES } from '../world/layout.js';
import { FIGHT, CHAIN } from '../config.js';
import { Q } from './story.js';
import { pick, rand } from '../core/util.js';

const many = (n, one, more) => (n === 1 ? one : `${n} ${more}`);
/* kinds you can meet by now */
const around = G => {
  const L = [...ZONES.first.wild];
  if (G.army || G.quest >= Q.gather) L.push(...ZONES.ember.wild, ...ZONES.tide.wild);
  if (G.army ? G.army.freed > 0 : G.quest >= Q.raise)
    L.push(...ZONES.gale.wild, ...ZONES.stone.wild);
  return [...new Set(L)];
};
const an = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;

// prettier-ignore
const STORY = [
  { id: 'calm', icon: 'heart', on: 'calm', many: [6, 10], pay: 22, text: n => `Calm ${n} wild kin` },
  { id: 'calmKind', icon: 'heart', on: 'calm', many: [3, 5], pay: 26, x: G => pick(around(G)), ok: (w, x) => w.kin.gene.species[0] === x, text: (n, x) => `Calm ${many(n, `a ${SPECIES[x].name}`, SPECIES[x].name + 's')}` },
  { id: 'calmEl', x: () => pick(BASE_ELEMENTS), icon: x => x, on: 'calm', many: [4, 6], pay: 26, when: G => G.quest >= Q.weave, ok: (w, x) => threadsOf(w.element).includes(x), text: (n, x) => `Calm ${n} ${ELEMENTS[x].name} kin` },
  { id: 'bind', icon: 'thread', on: 'bound', many: [1, 2], pay: 24, text: n => `Bind ${many(n, 'a wild kin', 'wild kin')}` },
  { id: 'bindKind', icon: 'thread', on: 'bound', many: [1, 1], pay: 28, x: G => pick(around(G)), ok: (k, x) => k.gene.species[0] === x, text: (n, x) => `Bind ${an(SPECIES[x].name)}` },
  { id: 'react', icon: x => x, on: 'reaction', many: [3, 6], pay: 24, x: G => pick(HYBRIDS.filter(h => G.save.blends['~' + h] || G.save.blends[h])), when: G => HYBRIDS.some(h => G.save.blends['~' + h]), ok: (id, x) => id === x, text: (n, x) => `Set off ${n} ${FIGHT.reactions[x].name.toLowerCase()}${/s$/.test(FIGHT.reactions[x].name) ? '' : 's'}` },
  { id: 'mix', icon: 'steam', on: 'reaction', many: [5, 9], pay: 24, when: G => G.save.kin.length > 1, text: n => `Make two elements meet ${n} times` },
  { id: 'perfect', icon: 'dodge', on: 'perfect', many: [3, 6], pay: 26, text: n => `Dodge at the last moment ${n} times` },
  { id: 'chain', icon: 'chain', on: 'chain', many: [1, 1], pay: 26, x: G => Math.min(4, 2 + ((G.save.stats.chain || 0) >= 50) + ((G.save.stats.chain || 0) >= 100)), ok: (t, x) => t >= x, text: (n, x) => `Keep a chain of ${CHAIN.steps[x - 1]}` },
  { id: 'clean', icon: 'star', on: 'bout', many: [1, 3], pay: 30, ok: b => !b.hurt, text: n => `Win ${many(n, 'a fight', 'fights')} untouched` },
  { id: 'pot', icon: 'burst', on: 'pot', many: [8, 14], pay: 16, text: n => `Break ${n} gourds` },
  { id: 'pick', icon: x => x, on: 'picked', many: [3, 5], pay: 18, x: () => pick(BASE_ELEMENTS), when: G => G.quest >= Q.gather, ok: (el, x) => el === x, text: (n, x) => `Pick ${n} ${ELEMENTS[x].name} cotton` },
  { id: 'great', icon: 'flare', on: 'great', many: [1, 3], pay: 24, when: G => G.save.flags.tip_flare, text: n => `Call down the Great Weave${n > 1 ? ` ${n} times` : ''}` },
  { id: 'weave', icon: 'loom', on: 'woven', many: [1, 1], pay: 30, when: G => G.save.kin.length > 2 && G.quest >= Q.weave, text: () => 'Weave two kin into one' },
  { id: 'weaveEl', icon: x => x, on: 'woven', many: [1, 1], pay: 40, x: () => pick(HYBRIDS), when: G => G.save.stats.woven > 1, ok: (d, x) => elementOf(d.child) === x, text: (n, x) => `Weave ${an(ELEMENTS[x].name)} kin` },
  { id: 'grow', icon: 'hoop', on: 'grew', many: [1, 1], pay: 28, when: G => G.save.kin.some(k => k.level < 8), text: () => 'Help a kin grow up' },
  { id: 'button', icon: 'button', on: 'button', many: [1, 1], pay: 26, when: G => G.save.buttons.length < G.finds.count, text: () => 'Find a lost button' },
  { id: 'pet', icon: 'pet', on: 'pet', many: [3, 4], pay: 14, text: n => `Pet your kin ${n} times` },
  { id: 'treat', icon: 'berry', on: 'treat', many: [1, 2], pay: 18, when: G => G.save.built.garden, text: n => `Give ${many(n, 'a kin a treat', 'treats to your kin')}` },
  { id: 'room', icon: 'door', on: 'room', many: [1, 1], pay: 34, x: G => Math.max(3, (G.save.night.best || 0) + 1), when: G => G.save.flags.night, ok: (d, x) => d >= x, text: (n, x) => `Reach room ${x} of a Long Night` },
  { id: 'thief', icon: 'bundle', on: 'thief', many: [1, 1], pay: 26, when: G => G.save.flags.met_thief, text: () => 'Catch a Snatchling' },
  { id: 'tangle', icon: 'knot', on: 'tangle', many: [1, 1], pay: 30, when: G => G.save.flags.met_tangle, text: () => 'Undo a Hush tangle' },
];
// prettier-ignore
const GIANTS = [
  { id: 'aCalm', icon: 'heart', on: 'calm', many: [4, 8], pay: 22, text: n => `Calm ${n} wild kin` },
  { id: 'aCarry', icon: 'carry', on: 'carried', many: [2, 4], pay: 26, text: n => `Carry ${n} cocoons home` },
  { id: 'aThrow', icon: 'throw', on: 'thrown', many: [40, 70], pay: 18, text: n => `Throw ${n} kinlings` },
  { id: 'aKnot', icon: 'knot', on: 'knot', many: [2, 5], pay: 30, text: n => `Undo ${n} knots on a giant` },
  { id: 'aPot', icon: 'burst', on: 'pot', many: [8, 14], pay: 16, text: n => `Break ${n} gourds` },
  { id: 'aChain', icon: 'chain', on: 'chain', many: [1, 1], pay: 24, x: () => 2 + (Math.random() < 0.4), ok: (t, x) => t >= x, text: (n, x) => `Keep a chain of ${CHAIN.steps[x - 1]}` },
  { id: 'aMix', icon: 'steam', on: 'reaction', many: [5, 9], pay: 24, when: G => G.army?.squads.length > 1, text: n => `Make two elements meet ${n} times` },
  { id: 'aSave', icon: 'heart', on: 'rewound', many: [3, 6], pay: 18, text: n => `Wind up ${n} balls of yarn` },
  { id: 'aWeave', icon: 'loom', on: 'squadWoven', many: [1, 1], pay: 34, when: G => G.army?.squads.length > 1, text: () => 'Weave two squads together' },
  { id: 'aPick', icon: x => x, on: 'picked', many: [3, 5], pay: 16, x: () => pick(BASE_ELEMENTS), ok: (el, x) => el === x, text: (n, x) => `Pick ${n} ${ELEMENTS[x].name} cotton` },
  { id: 'aNotion', icon: 'thimble', on: 'notion', many: [1, 1], pay: 34, when: G => G.army && G.army.notionsLeft > 0, text: () => 'Carry a lost notion home' },
  { id: 'aSpar', icon: 'giant', on: 'sparred', many: [1, 1], pay: 40, when: G => G.army?.freed > 0, text: () => 'Win a round with a freed giant' },
];
const GIFT_EVERY = 5;

export class Wishes {
  constructor(G) {
    this.G = G;
  }
  get kinds() {
    return this.G.army ? GIANTS : STORY;
  }
  get list() {
    return this.G.save.wishes;
  }
  kind(w) {
    return this.kinds.find(k => k.id === w.id);
  }
  text(w) {
    return this.kind(w)?.text(w.n, w.x) || '';
  }
  icon(w) {
    const i = this.kind(w)?.icon;
    return typeof i === 'function' ? i(w.x) : i;
  }
  /* wishes begin once you have bound your first kin */
  get open() {
    const G = this.G;
    return G.army ? G.army.squads.length > 0 : G.quest > Q.bind || !!G.save.flags.freed;
  }
  fill() {
    if (!this.open) return;
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) if (!this.kind(L[i])) L.splice(i, 1); // from an older version
    while (L.length < 3) {
      const w = this.think();
      if (!w) return;
      L.push(w);
    }
  }
  /* think up a wish that is not on the list yet */
  think(not) {
    const G = this.G,
      taken = [...this.list.map(w => w.id), not],
      L = this.kinds.filter(k => !taken.includes(k.id) && (!k.when || k.when(G)));
    if (!L.length) return null;
    const k = pick(L),
      n = Math.round(rand(...k.many)),
      x = k.x?.(G),
      lots = k.many[1] > k.many[0] ? (n - k.many[0]) / (k.many[1] - k.many[0]) : 0.5;
    return {
      id: k.id,
      n,
      x,
      have: 0,
      pay: Math.round(k.pay * (0.85 + 0.4 * lots) * (1 + (G.save.level - 1) * 0.04)),
    };
  }
  /* something happened: does anyone wish for it? */
  note(ev, data) {
    if (!this.list?.length) return;
    for (const w of [...this.list]) {
      const k = this.kind(w);
      if (!k || k.on !== ev || (k.ok && !k.ok(data, w.x))) continue;
      w.have += 1;
      if (w.have >= w.n) this.grant(w);
      else if (w.n < 6 || w.n - w.have < 3 || w.have % (w.n < 20 ? 3 : 10) === 0)
        this.G.flow.note(
          'wish' + w.id,
          () =>
            `<i class="ic">${this.G.flow.pic(this.icon(w))}</i><span>${this.text(w)}</span><b>${w.have}/${w.n}</b>`,
        );
    }
  }
  grant(w) {
    const G = this.G,
      s = G.save;
    this.list.splice(this.list.indexOf(w), 1);
    s.stats.wishes = (s.stats.wishes || 0) + 1;
    const got = Math.round(w.pay * G.perks.ease.tufts);
    G.flow.note(
      'wish' + w.id,
      () => `<i class="ic">${G.flow.pic('wish')}</i><b>${this.text(w)}</b><small>+${got}</small>`,
      { good: true, time: 4.2 },
    );
    G.audio.play('wish');
    G.haptic([12, 30, 12, 30, 24]);
    G.fx.silk(G.player.pos, 20, 3, 0.4);
    G.loot.give('tuft', got);
    if (s.stats.wishes % GIFT_EVERY === 0)
      G.fight.later(1.2, () => {
        const P = G.player;
        G.finds.leave(P.pos.x + Math.sin(P.yaw) * 2.2, P.pos.z + Math.cos(P.yaw) * 2.2, {
          big: true,
          loot: { tuft: 30, ember: 2, tide: 2, gale: 2, stone: 2 },
          charm: G.army ? null : 'any',
        });
        G.hud.toast('The village left you a bundle');
      });
    const next = this.think(w.id);
    if (next) this.list.push(next);
    G.tell('wished', w.id);
    G.store();
  }
  /* wish for something else */
  swap(w) {
    const i = this.list.indexOf(w),
      next = this.think(w.id);
    if (i < 0 || !next) return null;
    this.list[i] = next;
    this.G.store();
    return next;
  }
  /* wishes granted since the last bundle */
  get toGift() {
    return [(this.G.save.stats.wishes || 0) % GIFT_EVERY, GIFT_EVERY];
  }
}
