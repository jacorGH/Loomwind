// TALENTS — the Tapestry. Tufts buy stitches, and every stitch makes you a little better for good.
//
// Each stitch: name, text (what one rank does), icon, cost for each rank, give (what it adds per
// rank, see perks.js), needs (the stitch above it). `moon` stitches cost moonthread instead.
// Rows run from top to bottom. Add a line and it appears on the Tapestry by itself.

// prettier-ignore
export const BRANCHES = {
  staff: { name: 'Staff', color: '#F0803A' },
  step: { name: 'Step', color: '#7FD9B4' },
  thread: { name: 'Thread', color: '#5BB8E6' },
  kin: { name: 'Kin', color: '#9BCB5E' },
  heart: { name: 'Heart', color: '#F2C14E' },
};

// prettier-ignore
export const TALENTS = [
  // ---------- staff
  { id: 'arm', in: 'staff', name: 'Strong arm', icon: 'staff', text: 'Your staff hits 8% harder.', cost: [15, 40, 85], give: { power: 0.08 } },
  { id: 'reach', in: 'staff', name: 'Long swing', icon: 'sweep', text: 'Your swings reach further.', cost: [30, 70], give: { reach: 0.3 } },
  { id: 'spin', in: 'staff', name: 'Fourth swing', icon: 'spin', text: 'A fourth swing that spins and hits everything around you.', cost: [90], give: { spin: 1 } },
  { id: 'eye', in: 'staff', name: 'Keen eye', icon: 'eye', text: '6% more lucky hits.', cost: [60, 120], give: { crit: 0.06 } },
  { id: 'wave', in: 'staff', name: 'Loose thread', icon: 'wave', text: 'Heavy swings send a cutting thread ahead of you.', cost: [110, 190], give: { wave: 1 } },
  { id: 'finish', in: 'staff', name: 'Bright finish', icon: 'burst', text: 'Each new step of your chain charges your next swing. It bursts when it lands.', moon: [2], give: { finish: 1 } },
  // ---------- step
  { id: 'feet', in: 'step', name: 'Quick feet', icon: 'walk', text: 'You walk 5% faster.', cost: [15, 45], give: { speed: 0.05 } },
  { id: 'roll', in: 'step', name: 'Light landing', icon: 'dodge', text: 'Rolls come back 18% sooner.', cost: [30, 70], give: { roll: 0.18 } },
  { id: 'late', in: 'step', name: 'Good timing', icon: 'clock', text: 'A little more time for a perfect dodge.', cost: [50, 100], give: { late: 0.045 } },
  { id: 'cut', in: 'step', name: 'Thread step', icon: 'cut', text: 'Rolling through a foe cuts it.', cost: [80, 150], give: { cut: 1 } },
  { id: 'pip', in: 'step', name: 'Third roll', icon: 'pips', text: 'One more roll before you need a breath.', cost: [160], give: { pips: 1 } },
  { id: 'wind', in: 'step', name: 'Second wind', icon: 'gale', text: 'Once in every fight, a blow that would fell you leaves you standing.', moon: [2], give: { secondWind: 1 } },
  // ---------- thread
  { id: 'hands', in: 'thread', name: 'Quick hands', icon: 'thread', text: 'You wind thread 12% faster.', cost: [15, 40, 85], give: { wind: 0.12 } },
  { id: 'strong', in: 'thread', name: 'Strong thread', icon: 'knot', text: 'Thread strains 18% slower while a kin thrashes.', cost: [30, 70], give: { strain: 0.18 } },
  { id: 'spool', in: 'thread', name: 'Deep pockets', icon: 'spool', text: 'You can carry 2 more spools.', cost: [45, 95], give: { spools: 2 } },
  { id: 'long', in: 'thread', name: 'Long thread', icon: 'lasso', text: 'You can bind from further away.', cost: [70], give: { bindReach: 2.5 } },
  { id: 'snare', in: 'thread', name: 'Snare', icon: 'snare', text: 'Starting to wind roots every other foe close to you.', cost: [100, 170], give: { snare: 1 } },
  { id: 'gilt', in: 'thread', name: 'Golden needle', icon: 'gilt', text: 'Golden kin show themselves twice as often.', moon: [3], give: { gilt: 1 } },
  // ---------- kin
  { id: 'bond', in: 'kin', name: 'Close bond', icon: 'heart', text: 'Your kin hit 7% harder.', cost: [20, 50, 100], give: { kinPower: 0.07 } },
  { id: 'call', in: 'kin', name: 'Quick call', icon: 'hoop', text: 'Their moves are ready 9% sooner.', cost: [40, 85], give: { cool: 0.09 } },
  { id: 'hide', in: 'kin', name: 'Thick hide', icon: 'shield', text: 'Your kin take 12% less harm.', cost: [40, 85], give: { kinTough: 0.12 } },
  { id: 'horn', in: 'kin', name: 'Bright horn', icon: 'horn', text: 'Rallying heals more and shields for longer.', cost: [60, 120], give: { rally: 1 } },
  { id: 'flare', in: 'kin', name: 'Quick to flare', icon: 'flare', text: 'The Great Weave is ready 20% sooner.', cost: [90, 160], give: { flare: 0.2 } },
  { id: 'four', in: 'kin', name: 'One more hoop', icon: 'plus', text: 'One more kin can walk with you.', moon: [3], give: { slot: 1 } },
  // ---------- heart
  { id: 'stout', in: 'heart', name: 'Stout heart', icon: 'heart', text: '12 more health.', cost: [15, 35, 65, 110], give: { hp: 12 } },
  { id: 'pull', in: 'heart', name: 'Magpie', icon: 'magnet', text: 'Tufts fly to you from further away.', cost: [25, 60], give: { magnet: 2 } },
  { id: 'luck', in: 'heart', name: 'Full pockets', icon: 'tuft', text: 'You find 12% more tufts.', cost: [40, 80, 140], give: { tufts: 0.12 } },
  { id: 'time', in: 'heart', name: 'Long breath', icon: 'clock', text: 'Your chain waits half a second longer.', cost: [35, 75, 130], give: { chainTime: 0.5 } },
  { id: 'grip', in: 'heart', name: 'Firm grip', icon: 'chain', text: 'A blow costs you less of your chain.', cost: [60, 120], give: { grip: 0.2 } },
  { id: 'glow', in: 'heart', name: 'Golden chain', icon: 'burst', text: 'At the top step of your chain, everything hits 15% harder.', moon: [2], give: { goldChain: 0.15 } },
];

/* ---------- the same for Giants mode, on a war banner ---------- */
// prettier-ignore
export const BANNER_BRANCHES = {
  hand: { name: 'Hand', color: '#F0803A' },
  crowd: { name: 'Crowd', color: '#9BCB5E' },
  horn: { name: 'Horn', color: '#F2C14E' },
};
// prettier-ignore
export const BANNER = [
  { id: 'aThrow', in: 'hand', name: 'Quick throws', icon: 'throw', text: 'You throw 15% faster.', cost: [15, 40, 80], give: { throwRate: 0.15 } },
  { id: 'aFar', in: 'hand', name: 'Long throws', icon: 'lasso', text: 'You throw further.', cost: [30, 70], give: { throwReach: 2 } },
  { id: 'aLand', in: 'hand', name: 'Hard landing', icon: 'burst', text: 'A thrown kinling hits with a thump.', cost: [60, 120], give: { landing: 1 } },
  { id: 'aStout', in: 'hand', name: 'Stout heart', icon: 'heart', text: '20 more health for you.', cost: [25, 55, 110], give: { hp: 20 } },
  { id: 'aBite', in: 'crowd', name: 'Sharp teeth', icon: 'bite', text: 'Kinlings bite 8% harder.', cost: [20, 45, 90], give: { kinPower: 0.08 } },
  { id: 'aHeart', in: 'crowd', name: 'Tight weave', icon: 'shield', text: 'Every kinling can take one more blow.', cost: [90, 200], give: { kinHearts: 1 } },
  { id: 'aCarry', in: 'crowd', name: 'Strong backs', icon: 'carry', text: 'They carry 20% faster.', cost: [25, 60], give: { carry: 0.2 } },
  { id: 'aMore', in: 'crowd', name: 'More the merrier', icon: 'flock', text: '3 more can walk with you.', cost: [70, 140], give: { cap: 3 } },
  { id: 'aHorn', in: 'horn', name: 'Loud horn', icon: 'horn', text: 'Your horn carries further.', cost: [20, 50], give: { hornReach: 3 } },
  { id: 'aWits', in: 'horn', name: 'Quick wits', icon: 'eye', text: 'Kinlings jump clear of red marks more often.', cost: [40, 90], give: { wits: 0.12 } },
  { id: 'aTime', in: 'horn', name: 'Long breath', icon: 'clock', text: 'Your chain waits a second longer.', cost: [35, 80], give: { chainTime: 1 } },
  { id: 'aFlare', in: 'horn', name: 'Quick to flare', icon: 'flare', text: 'A freed giant answers your call 20% sooner.', cost: [80, 150], give: { flare: 0.2 } },
];
