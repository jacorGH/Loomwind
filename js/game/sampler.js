// SAMPLER — a quilt with a patch for everything worth doing. It belongs to you and not to one game:
// a new story or a new army adds to the same quilt. The page is in ui/samplerpage.js.
//
// A patch: id, icon, name, text, on = the moments it listens for (see G.tell), and either
//   n = how many times it takes, or ok(G, data) = is it done now?
import { SPECIES } from '../kin/species.js';
import { HYBRIDS } from '../kin/elements.js';
import { elementOf, stageOf } from '../kin/genome.js';
import { CHARMS } from './charms.js';
import { BUILDINGS } from './village.js';
import { NOTIONS } from '../world/notions.js';
import { settings, loadSampler, storeSampler } from '../core/save.js';
import { icon } from '../ui/icons.js';
import { localDay } from '../core/util.js';

export const TUFTS = 15; // for every patch, in whatever game you are playing

const S = G => G.save;
// prettier-ignore
export const PATCHES = [
  // ---------- fighting
  { id: 'calm50', icon: 'heart', name: 'Gently now', text: 'Calm 50 wild kin.', on: 'calm', n: 50 },
  { id: 'calm300', icon: 'crown', name: 'A quiet forest', text: 'Calm 300 wild kin.', on: 'calm', n: 300 },
  { id: 'chain50', icon: 'chain', name: 'Woven', text: 'Keep a chain of 50.', on: 'chain', ok: (G, t) => t >= 3 },
  { id: 'chain100', icon: 'chain', name: 'Pure gold', text: 'Keep a chain of 100.', on: 'chain', ok: (G, t) => t >= 4 },
  { id: 'chain250', icon: 'chain', name: 'No end in sight', text: 'Keep a chain of 250.', on: 'bank', ok: (G, n) => n >= 250 },
  { id: 'perfect30', icon: 'dodge', name: 'Just in time', text: 'Dodge at the last moment 30 times.', on: 'perfect', n: 30 },
  { id: 'great10', icon: 'flare', name: 'All together', text: 'Call down the Great Weave, or a giant, 10 times.', on: 'great', n: 10 },
  { id: 'clean', icon: 'star', name: 'Not a scratch', text: 'Calm 4 kin in one fight, untouched.', on: 'bout', ok: (G, b) => b.foes >= 4 && !b.hurt },
  // ---------- kin
  { id: 'bind1', icon: 'thread', name: 'First thread', text: 'Bind a wild kin.', on: 'bound', n: 1 },
  { id: 'bind25', icon: 'spool', name: 'Out of thread', text: 'Bind 25 wild kin.', on: 'bound', n: 25 },
  { id: 'species', icon: 'book', name: 'All eight', text: 'Bind every kind of kin there is.', on: 'bound', ok: G => Object.keys(SPECIES).every(s => S(G).met[s + '!']) },
  { id: 'gold', icon: 'gilt', name: 'Heart of gold', text: 'Bind a golden kin.', on: 'bound', ok: (G, k) => !!k.gene.gilt },
  { id: 'elder', icon: 'hoop', name: 'All grown up', text: 'Raise a kin to its last age.', on: 'grew', ok: (G, k) => stageOf(k.level) === 3 },
  { id: 'hearts', icon: 'pet', name: 'Best friends', text: 'Win all five hearts of a kin.', on: 'heart', ok: (G, k) => k.bond >= 5 },
  { id: 'cover', icon: 'shield', name: 'Behind me!', text: 'Have a kin take a blow for you.', on: 'cover', n: 1 },
  { id: 'dyed', icon: 'dye', name: 'New colors', text: 'Dye something.', on: 'dyed', n: 1 },
  // ---------- the Loom
  { id: 'hybrid', icon: 'loom', name: 'Two into one', text: 'Weave a kin with two natures.', on: 'woven squadWoven', ok: (G, d) => HYBRIDS.includes(elementOf(d.child || d.kin)) },
  { id: 'six', icon: 'steam', name: 'Every blend', text: 'Weave all six blends.', on: 'woven squadWoven', ok: G => HYBRIDS.every(h => S(G).blends[h]) },
  { id: 'prism', icon: 'prism', name: 'Everything at once', text: 'Weave all four elements into one kin.', on: 'woven squadWoven', ok: (G, d) => elementOf(d.child || d.kin) === 'prism' },
  { id: 'chart16', icon: 'chart', name: 'Pattern maker', text: 'Fill 16 squares of the weave chart.', on: 'woven', ok: G => Object.keys(S(G).chart).length >= 16 },
  { id: 'chart64', icon: 'chart', name: 'The whole cloth', text: 'Fill the weave chart.', on: 'woven', ok: G => Object.keys(S(G).chart).length >= 64 },
  // ---------- the forest
  { id: 'warden', icon: 'gate', name: 'Color, to the hem', text: 'Free the Warden.', on: 'warden', n: 1 },
  { id: 'fierce', icon: 'burst', name: 'The hard way', text: 'Free the Warden on Fierce.', on: 'warden', ok: () => settings.difficulty === 'fierce' },
  { id: 'thief3', icon: 'bundle', name: 'Stop, thief', text: 'Catch 3 Snatchlings.', on: 'thief', n: 3 },
  { id: 'star3', icon: 'star', name: 'Up late', text: 'Pick up 3 fallen stars.', on: 'star', n: 3 },
  { id: 'tangle3', icon: 'knot', name: 'Untangled', text: 'Undo 3 tangles of the Hush.', on: 'tangle', n: 3 },
  { id: 'buttons', icon: 'button', name: 'Every last button', text: 'Find all the lost buttons.', on: 'button', ok: G => S(G).buttons.length >= G.finds.count },
  { id: 'wishes', icon: 'wish', name: 'Good neighbor', text: 'Grant 25 wishes.', on: 'wished', n: 25 },
  { id: 'village', icon: 'village', name: 'Home', text: 'Finish every building in the village.', on: 'built', ok: G => Object.keys(BUILDINGS).every(id => !G.village.next(id)) },
  { id: 'charms', icon: 'bell', name: 'Fully charmed', text: 'Own every charm.', on: 'charm', ok: G => S(G).charms.length >= CHARMS.length },
  { id: 'tapestry', icon: 'tapestry', name: 'A fine piece of work', text: 'Sew 40 stitches into one Tapestry.', on: 'stitch', ok: G => !G.army && Object.values(S(G).talents).reduce((a, b) => a + b, 0) >= 40 },
  // ---------- the Long Night
  { id: 'night5', icon: 'moon', name: 'Night owl', text: 'Clear 5 rooms of a Long Night.', on: 'room', ok: (G, n) => n >= 5 },
  { id: 'night10', icon: 'moon', name: 'Until dawn', text: 'Clear 10 rooms of a Long Night.', on: 'room', ok: (G, n) => n >= 10 },
  { id: 'night18', icon: 'moon', name: 'Deeper than deep', text: 'Clear 18 rooms of a Long Night.', on: 'room', ok: (G, n) => n >= 18 },
  // ---------- Giants
  { id: 'treadle', icon: 'giant', name: 'Down it comes', text: 'Free a giant.', on: 'giant', n: 1 },
  { id: 'giants', icon: 'giant', name: 'Six big friends', text: 'Free all six giants in one game.', on: 'giant', ok: G => G.army.giants.every(g => g.won) },
  { id: 'army40', icon: 'flock', name: 'Quite a crowd', text: 'Walk with 40 kinlings.', on: 'thrown', ok: G => G.army.out >= 40 },
  { id: 'notions', icon: 'thimble', name: 'The sewing box', text: 'Carry every lost notion home.', on: 'notion', ok: G => NOTIONS.every(d => S(G).taken.includes(d.id)) },
  { id: 'spar', icon: 'charge', name: 'For fun', text: 'Win a round with a freed giant.', on: 'sparred', n: 1 },
  { id: 'photo', icon: 'camera', name: 'Say thread', text: 'Take a picture.', on: 'photo', n: 1 },
];

export class Sampler {
  constructor(G) {
    this.G = G;
    this.s = loadSampler();
    this.by = {}; // moment -> the patches that wait for it
    for (const p of PATCHES) for (const ev of p.on.split(' ')) (this.by[ev] ||= []).push(p);
  }
  reload() {
    this.s = loadSampler();
  }
  has(id) {
    return !!this.s.done[id];
  }
  /* A game that is older than the sampler has done some of this already: count it. Gives back how
     many patches that was worth */
  catchUp() {
    const s = this.G.save,
      st = s.stats,
      n = this.s.n,
      was = this.count;
    for (const [id, times] of [
      ['calm50', st.calmed],
      ['calm300', st.calmed],
      ['bind1', st.bound],
      ['bind25', st.bound],
      ['warden', s.giantsMode ? 0 : s.flags.freed],
      ['treadle', Object.values(s.giants || {}).filter(g => g.free).length],
    ])
      if (times && !this.has(id)) n[id] = Math.max(n[id] || 0, times);
    for (const p of PATCHES) {
      const now = p.n
        ? n[p.id] >= p.n
        : p.id === 'six'
          ? p.ok(this.G)
          : p.id === 'hybrid' && HYBRIDS.some(h => s.blends[h]);
      if (now && !this.has(p.id)) this.pin(p);
    }
    this.keep();
    return this.count - was;
  }
  get count() {
    return PATCHES.filter(p => this.has(p.id)).length;
  }
  note(ev, data) {
    const L = this.by[ev];
    if (!L) return;
    const { done, n } = this.s;
    for (const p of L) {
      if (done[p.id]) continue;
      if (p.n) {
        n[p.id] = (n[p.id] || 0) + 1;
        this.dirty = true;
        if (n[p.id] < p.n) continue;
      } else if (!p.ok(this.G, data)) continue;
      this.sew(p);
    }
  }
  /* counting happens all the time, so it is only written down when the game itself is saved */
  keep() {
    if (this.dirty) storeSampler(this.s);
    this.dirty = false;
  }
  pin(p) {
    this.s.done[p.id] = localDay();
    delete this.s.n[p.id];
    this.dirty = true;
  }
  sew(p) {
    const G = this.G;
    this.pin(p);
    this.keep();
    G.flow.note(
      'patch' + p.id,
      () => `<i class="patch-pic">${icon(p.icon)}</i><b>${p.name}</b><span>on your sampler</span>`,
      { good: true, time: 5 },
    );
    G.audio.play('wish');
    G.haptic([12, 30, 12, 30, 24]);
    G.loot.give('tuft', TUFTS);
  }
}
