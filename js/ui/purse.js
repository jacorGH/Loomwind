// PURSE — little pieces that several pages share: what you own, what something costs, and the
// medal that sits in front of a row.
import { icon } from './icons.js';
import { LOOT_NAMES, FIBERS, lootColor } from '../game/loot.js';
import { cssColor } from '../kin/elements.js';
import { el } from '../core/util.js';

const KIND = { tufts: 'tuft' }; // costs say "tufts", the icon is called "tuft"
const amount = (s, k) => (k === 'tufts' || k === 'moon' ? s[k] : s.fibers[k]);

/* one thing and how many: a colored icon with a number */
export const some = (kind, n, cls = '') =>
  `<span class="some ${cls}" style="--c:${cssColor(lootColor(KIND[kind] || kind))}" aria-label="${n} ${LOOT_NAMES[KIND[kind] || kind]}">${icon(KIND[kind] || kind)}${n}</span>`;

/* what something costs. Parts you cannot pay yet are red */
export const price = (cost, s) =>
  `<span class="price">${Object.entries(cost)
    .map(([k, n]) => some(k, n, amount(s, k) >= n ? '' : 'short'))
    .join('')}</span>`;

/* the strip that shows what you own. all = with the four fibers */
export function purse(s, all) {
  const e = el('div', 'purse' + (all ? ' wide' : ''));
  e.fill = () => {
    e.innerHTML =
      some('tufts', s.tufts) +
      (s.moon || all ? some('moon', s.moon) : '') +
      (all ? FIBERS.map(k => some(k, s.fibers[k])).join('') : '');
  };
  e.fill();
  return e;
}
/* how much of a cost you already have, 0..1 */
export const share = (cost, s) => {
  const L = Object.entries(cost).map(([k, n]) => Math.min(1, amount(s, k) / n));
  return L.reduce((a, b) => a + b, 0) / L.length;
};
