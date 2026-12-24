// CHART — which pairs of plain kin you have woven, and what filling the chart earns.
// prettier-ignore
export const CHART_GIFTS = [
  { at: 4, tufts: 40 },
  { at: 8, tufts: 60 },
  { at: 16, moon: 1, tufts: 80 },
  { at: 28, moon: 1, tufts: 100 },
  { at: 40, moon: 2, tufts: 150 },
  { at: 64, moon: 5, tufts: 400 },
];
export const pairKey = (a, b) => a + '>' + b;

/* two kin have been woven. Only pairs of plain kin count: a hybrid is more than one square */
export function fillIn(G, body, spirit) {
  const a = body.gene.species,
    b = spirit.gene.species;
  if (a.length > 1 || b.length > 1 || body.gene.gen || spirit.gene.gen) return;
  const C = G.save.chart,
    key = pairKey(a[0], b[0]);
  if (C[key]) return;
  C[key] = 1;
  const n = Object.keys(C).length,
    gift = CHART_GIFTS.find(g => g.at === n);
  if (!gift) return;
  G.fight.later(2.5, () => {
    G.hud.prize('chart', `${n} squares of the chart`, 'The Loom hums. It likes to be kept busy.');
    if (gift.tufts) G.loot.give('tuft', gift.tufts);
    if (gift.moon) G.loot.give('moon', gift.moon);
  });
}
