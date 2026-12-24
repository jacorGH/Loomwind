// BOONS — gifts of the Long Night. After every room you choose one of three. They last until dawn.
//
// rare: 1 common, 2 fine, 3 golden. max = how often you can take it. give = what it adds each time,
// see perks.js. needs = only offered when the game says so (G => true).

export const RARE = ['', 'Common', 'Fine', 'Golden'];
// prettier-ignore
export const BOONS = [
  // ---------- common: plain strength
  { id: 'bArm', rare: 1, max: 5, name: 'Heavier staff', icon: 'staff', text: 'Your staff hits 15% harder.', give: { power: 0.15 } },
  { id: 'bKin', rare: 1, max: 5, name: 'Wilder kin', icon: 'bite', text: 'Your kin hit 15% harder.', give: { kinPower: 0.15 } },
  { id: 'bHeart', rare: 1, max: 5, name: 'Warm heart', icon: 'heart', text: '25 more health, and 25 healed right away.', give: { hp: 25 }, heal: 25 },
  { id: 'bCrit', rare: 1, max: 4, name: 'Lucky thread', icon: 'eye', text: '8% more lucky hits.', give: { crit: 0.08 } },
  { id: 'bRoll', rare: 1, max: 3, name: 'Light feet', icon: 'dodge', text: 'Rolls come back 25% sooner.', give: { roll: 0.25 } },
  { id: 'bCool', rare: 1, max: 4, name: 'Eager kin', icon: 'hoop', text: 'Their moves are ready 12% sooner.', give: { cool: 0.12 } },
  { id: 'bReact', rare: 1, max: 4, name: 'Loud colors', icon: 'steam', text: 'Two elements meeting on a foe hit 25% harder.', give: { react: 0.25 } },
  { id: 'bTime', rare: 1, max: 3, name: 'Patient chain', icon: 'clock', text: 'Your chain waits a second longer.', give: { chainTime: 1 } },
  { id: 'bFlare', rare: 1, max: 3, name: 'Rising flare', icon: 'flare', text: 'The Great Weave is ready 30% sooner.', give: { flare: 0.3 } },
  { id: 'bTough', rare: 1, max: 4, name: 'Double stitch', icon: 'shield', text: 'You take 10% less harm.', give: { tough: 0.1 } },
  { id: 'bTuft', rare: 1, max: 3, name: 'Greedy sleeves', icon: 'tuft', text: 'You find 30% more tufts tonight.', give: { tufts: 0.3 } },
  // ---------- fine: new tricks
  { id: 'fTrail', rare: 2, max: 3, name: 'Burning hem', icon: 'ember', text: 'Rolling leaves a trail of fire.', give: { emberTrail: 1 } },
  { id: 'fStorm', rare: 2, max: 3, name: 'Storm in the chain', icon: 'storm', text: 'Every 12th link of your chain calls down lightning.', give: { stormHit: 1 } },
  { id: 'fFrost', rare: 2, max: 3, name: 'Cold hands', icon: 'frost', text: 'Heavy swings may freeze what they hit.', give: { frostHeavy: 0.3 } },
  { id: 'fRing', rare: 2, max: 2, name: 'Whirling cloak', icon: 'gale', text: 'A perfect dodge throws back everything around you.', give: { galeRing: 1 } },
  { id: 'fTide', rare: 2, max: 3, name: 'Quiet water', icon: 'tide', text: 'A perfect dodge heals you.', give: { tideHeal: 0.07 } },
  { id: 'fShell', rare: 2, max: 1, name: 'Stone shell', icon: 'stone', text: 'A shell takes one blow for you, and grows back.', give: { stoneGuard: 1 } },
  { id: 'fOrbit', rare: 2, max: 3, name: 'Lantern flies', icon: 'star', text: 'A light circles you and stings whatever comes close.', give: { orbit: 1 } },
  { id: 'fEcho', rare: 2, max: 3, name: 'Ringing call', icon: 'bell', text: 'One in four kin moves rings out twice.', give: { echoMove: 0.25 } },
  { id: 'fTwin', rare: 2, max: 2, name: 'Double thread', icon: 'needles', text: 'Heavy swings land twice a third of the time.', give: { twin: 0.34 } },
  { id: 'fSting', rare: 2, max: 3, name: 'Nettle coat', icon: 'snail', text: 'Whatever hits you is stung in return.', give: { thorns: 1 } },
  { id: 'fPop', rare: 2, max: 3, name: 'Parting gift', icon: 'burst', text: 'A calmed foe bursts into light that hits the others.', give: { popCalm: 1 } },
  { id: 'fFirst', rare: 2, max: 2, name: 'First word', icon: 'needle', text: 'Your side hits untouched foes twice as hard.', give: { opener: 1 } },
  { id: 'fLong', rare: 2, max: 3, name: 'The long chain', icon: 'chain', text: 'Every 5 links of your chain add 2% to every hit, up to 40%.', give: { chainPower: 0.02 } },
  { id: 'fWave', rare: 2, max: 2, name: 'Loose thread', icon: 'wave', text: 'Heavy swings send a cutting thread ahead of you.', give: { wave: 1 } },
  { id: 'fCut', rare: 2, max: 2, name: 'Thread step', icon: 'cut', text: 'Rolling through a foe cuts it.', give: { cut: 1 } },
  { id: 'fSpin', rare: 2, max: 1, name: 'Fourth swing', icon: 'spin', text: 'A fourth swing that spins and hits everything around you.', give: { spin: 1 }, needs: G => !G.perk('spin') },
  // ---------- golden: the ones you hope for
  { id: 'gColors', rare: 3, max: 1, name: 'All the dyes', icon: 'prism', text: 'Every swing of your staff carries a different element.', give: { dyes: 1 } },
  { id: 'gLast', rare: 3, max: 1, name: 'Last stitch', icon: 'needle', text: 'Foes with a sliver of health left are calmed at once.', give: { execute: 0.14 } },
  { id: 'gPhoenix', rare: 3, max: 1, name: 'Unbroken thread', icon: 'heart', text: 'The first time you fall, you get back up with half your health.', give: { phoenix: 1 } },
  { id: 'gFlock', rare: 3, max: 1, name: 'Full lantern', icon: 'star', text: 'Three more lights circle you.', give: { orbit: 3 } },
  { id: 'gChoir', rare: 3, max: 1, name: 'The whole choir', icon: 'horn', text: 'Every 25 links of your chain, all your kin use their moves for free.', give: { choir: 1 } },
  { id: 'gGiant', rare: 3, max: 1, name: 'Giant blood', icon: 'giant', text: 'Your kin grow a size. They hit half again as hard and take half the harm.', give: { kinPower: 0.5, kinTough: 0.5, kinSize: 0.22 } },
];
export const boonById = id => BOONS.find(b => b.id === id);
