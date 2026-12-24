// CHARMS — little things you wear on your cloak, three at a time. Found in bundles, brought back
// from a Long Night, or made at the charm bench.
//
// make = what the bench asks for. give = what it does, see perks.js. Charms without `make` can only
// be found.

export const CHARM_SLOTS = 3;
// prettier-ignore
export const CHARMS = [
  { id: 'emberButton', name: 'Ember button', icon: 'ember', text: 'Every 8th link of your chain bursts into flame.', give: { emberHit: 1 }, make: { tufts: 60, ember: 6 } },
  { id: 'tideDrop', name: 'Tide drop', icon: 'tide', text: 'A perfect dodge heals you.', give: { tideHeal: 0.08 }, make: { tufts: 60, tide: 6 } },
  { id: 'galePin', name: 'Gale pin', icon: 'gale', text: 'A perfect dodge throws back everything around you.', give: { galeRing: 1 }, make: { tufts: 60, gale: 6 } },
  { id: 'stoneBead', name: 'Stone bead', icon: 'stone', text: 'A stone shell takes one blow for you. It grows back after 14 seconds.', give: { stoneGuard: 1 }, make: { tufts: 80, stone: 8 } },
  { id: 'thimble', name: 'Old thimble', icon: 'thimble', text: 'You take 12% less harm.', give: { tough: 0.12 }, make: { tufts: 90, stone: 5, ember: 3 } },
  { id: 'twinNeedle', name: 'Twin needles', icon: 'needles', text: 'Heavy swings land twice a third of the time.', give: { twin: 0.34 }, make: { tufts: 110, ember: 5, gale: 5 } },
  { id: 'brassBell', name: 'Brass bell', icon: 'bell', text: 'One in four kin moves rings out twice.', give: { echoMove: 0.25 }, make: { tufts: 110, tide: 5, stone: 5 } },
  { id: 'redRibbon', name: 'Red ribbon', icon: 'ribbon', text: 'The first blow of every fight leaves your chain alone.', give: { ribbon: 1 }, make: { tufts: 70, ember: 4, tide: 4 } },
  { id: 'bobbin', name: 'Lucky bobbin', icon: 'spool', text: 'Binding a kin often gives you your spool back.', give: { freeSpool: 0.5 }, make: { tufts: 70, tide: 4, gale: 4 } },
  { id: 'snail', name: 'Snail shell', icon: 'snail', text: 'Whatever hits you is stung in return.', give: { thorns: 0.8 }, make: { tufts: 80, stone: 5, tide: 3 } },
  { id: 'acorn', name: 'Fat acorn', icon: 'acorn', text: 'You and your kin learn 20% faster.', give: { xp: 0.2 } },
  { id: 'moonDrop', name: 'Moon drop', icon: 'moon', text: 'The Great Weave fills by itself, slowly.', give: { flareDrip: 0.012 } },
  { id: 'mothWing', name: 'Moth wing', icon: 'wing', text: 'Your chain never drops more than one step at once.', give: { softFall: 1 } },
  { id: 'starSeed', name: 'Star seed', icon: 'star', text: 'Two small lights circle you and sting whatever comes close.', give: { orbit: 2 } },
  { id: 'wolfTooth', name: 'Worn tooth', icon: 'bite', text: 'Below a third of your health, everything you do hits 35% harder.', give: { lastStand: 0.35 } },
  { id: 'loomChip', name: 'Chip of the Loom', icon: 'loom', text: 'Two elements meeting on a foe hit 30% harder.', give: { react: 0.3 } },
];
export const charmById = id => CHARMS.find(c => c.id === id);
