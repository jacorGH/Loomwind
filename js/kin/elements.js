// ELEMENTS — one table runs the whole game.
// The same pair that REACTS in battle is the pair that MERGES at the Loom:
// hit an Ember-marked foe with Tide and it bursts into Steam; weave an Ember kin
// with a Tide kin and you get a Steam hybrid. Learn one, you know the other.

export const BASE_ELEMENTS = ['ember', 'tide', 'gale', 'stone'];

export const ELEMENTS = {
  //          name     ui color       skin dye         glow             wings/bits       what it does to whoever it hits
  ember: { name: 'Ember', color: 0xF0683A, dye: 0xD9502F, glow: 0xFFB02E, bit: 0xFFD9A0, blurb: 'Burns over time' },
  tide:  { name: 'Tide',  color: 0x3FA7D6, dye: 0x2F8FA8, glow: 0x6FF2E6, bit: 0xBFF3EA, blurb: 'Soaks and slows' },
  gale:  { name: 'Gale',  color: 0x86D9B4, dye: 0xBFE3CF, glow: 0xC9FFE2, bit: 0xEAFFF4, blurb: 'Knocks foes away' },
  stone: { name: 'Stone', color: 0xC39A56, dye: 0x9A8F5B, glow: 0xFFD98A, bit: 0xE9D5A8, blurb: 'Breaks their guard' },
  steam: { name: 'Steam', color: 0xEBA9B4, dye: 0xD9909E, glow: 0xFFE3DC, bit: 0xFFF1EC, blurb: 'Scalds everything nearby', pair: ['ember', 'tide'] },
  storm: { name: 'Storm', color: 0xF2D13C, dye: 0x5A4B9A, glow: 0xFFF07A, bit: 0xFFF9C9, blurb: 'Leaps between foes', pair: ['ember', 'gale'] },
  magma: { name: 'Magma', color: 0xE2432B, dye: 0x3A2430, glow: 0xFF6A1F, bit: 0xFFB05A, blurb: 'Leaves burning ground', pair: ['ember', 'stone'] },
  frost: { name: 'Frost', color: 0xA9DCF7, dye: 0x8FB9DE, glow: 0xDDF6FF, bit: 0xF2FBFF, blurb: 'Freezes solid', pair: ['tide', 'gale'] },
  bloom: { name: 'Bloom', color: 0x7CC653, dye: 0x5E9E4C, glow: 0xFFC2DE, bit: 0xF48FB8, blurb: 'Roots foes, heals friends', pair: ['tide', 'stone'] },
  dune:  { name: 'Dune',  color: 0xE8B878, dye: 0xD9A86A, glow: 0x8FF0E0, bit: 0xF7E3BE, blurb: 'Shreds their guard', pair: ['gale', 'stone'] },
  prism: { name: 'Prism', color: 0xF4F1FF, dye: 0xE9E4F7, glow: 0xFFFFFF, bit: 0xFFFFFF, blurb: 'All four threads at once' },
};
export const HYBRIDS = ['steam', 'storm', 'magma', 'frost', 'bloom', 'dune'];

const PAIR = {};
for (const id of HYBRIDS) {
  const [a, b] = ELEMENTS[id].pair;
  PAIR[a + b] = PAIR[b + a] = id;
}

/* Two base elements -> the hybrid they make (or null if they are the same). */
export const pairElement = (a, b) => PAIR[a + b] || null;

/* The base threads inside any element. */
export const threadsOf = id => (id === 'prism' ? BASE_ELEMENTS : ELEMENTS[id].pair || [id]);

/* A thread mix {ember:.5, tide:.5,...} -> the element that kin shows. */
export function elementOfMix(mix) {
  const s = BASE_ELEMENTS.map(e => [mix[e] || 0, e]).sort((a, b) => b[0] - a[0]);
  if (s[3][0] >= 0.12) return 'prism';
  if (s[1][0] >= 0.22) return pairElement(s[0][1], s[1][1]);
  return s[0][1];
}

/* Who beats whom: Tide > Ember > Gale > Stone > Tide. */
const BEATS = { tide: 'ember', ember: 'gale', gale: 'stone', stone: 'tide' };
export const beats = BEATS;

/* Damage multiplier for an attack element against a defender's element. Hybrids average their threads. */
export function matchup(atk, def, STRONG = 1.5, WEAK = 0.7) {
  const A = threadsOf(atk),
    D = threadsOf(def);
  let m = 0;
  for (const a of A) for (const d of D) m += BEATS[a] === d ? STRONG : BEATS[d] === a ? WEAK : 1;
  return m / (A.length * D.length);
}

export const cssColor = n => '#' + n.toString(16).padStart(6, '0');
