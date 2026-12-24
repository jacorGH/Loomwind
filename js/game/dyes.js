// DYES — the pots at the Dye house. Each has the three colors it gives a kin and what it costs.
// The colors of your own cloak are in kin/human.js.
// prettier-ignore
export const KIN_DYES = [
  { id: 'weld', name: 'Weld yellow', base: 0xeab53c, belly: 0xfff0c8, accent: 0x7a4a24, cost: { tufts: 20, gale: 2 } },
  { id: 'madder', name: 'Madder red', base: 0xc23f2e, belly: 0xf6d6b8, accent: 0x4a1f2c, cost: { tufts: 20, ember: 2 } },
  { id: 'woad', name: 'Woad blue', base: 0x3a63b4, belly: 0xdfe8f4, accent: 0x1f2a5c, cost: { tufts: 20, tide: 2 } },
  { id: 'moss', name: 'Moss green', base: 0x5f8a45, belly: 0xe6ecc4, accent: 0x2f4428, cost: { tufts: 20, gale: 1, tide: 1 } },
  { id: 'walnut', name: 'Walnut brown', base: 0x7a5236, belly: 0xead7b8, accent: 0x33221c, cost: { tufts: 20, stone: 2 } },
  { id: 'lichen', name: 'Lichen purple', base: 0x8a5aa8, belly: 0xf0dcf0, accent: 0x3a2350, cost: { tufts: 25, tide: 1, ember: 1 } },
  { id: 'rose', name: 'Rose hip pink', base: 0xe58a9a, belly: 0xfff0ea, accent: 0x9a3a54, cost: { tufts: 25, ember: 1, gale: 1 } },
  { id: 'teal', name: 'Deep teal', base: 0x2f9a94, belly: 0xdff6ea, accent: 0x1c4a54, cost: { tufts: 25, tide: 2, stone: 1 } },
  { id: 'chalk', name: 'Chalk white', base: 0xf0ece2, belly: 0xffffff, accent: 0x8a8fb0, cost: { tufts: 30, stone: 2, gale: 1 } },
  { id: 'soot', name: 'Soot black', base: 0x34313f, belly: 0x837e98, accent: 0xe0a040, cost: { tufts: 30, ember: 2, stone: 1 } },
  { id: 'moon', name: 'Moonlight', base: 0xb9b4f2, belly: 0xffffff, accent: 0x5a4a9a, cost: { moon: 1 } },
];
const PARTS = ['base', 'belly', 'accent'];

/* the colors a kin would have with this dye. No dye gives it its own colors back */
export function dyed(gene, dye) {
  const from = dye || gene.natural || gene.colors,
    colors = { ...gene.colors };
  for (const p of PARTS) colors[p] = from[p];
  return colors;
}
/* dip a kin in a pot, for good (or until the next time) */
export function dip(kin, dye) {
  const g = kin.gene;
  if (!g.natural) g.natural = Object.fromEntries(PARTS.map(p => [p, g.colors[p]]));
  g.colors = dyed(g, dye);
  g.dye = dye ? dye.id : '';
}
