// CONFIG — the numbers that decide how Loomwild feels. Change them freely.
//
// Other places worth tweaking:
//   kin/species.js    the shape, colors, moves and stats of each kin
//   kin/genome.js     growth (GROWTH) and what merging keeps (MERGE)
//   kin/elements.js   the element table: which pair makes which hybrid
//   world/layout.js   the map: move a zone and the land, trees and paths follow
//   game/story.js     quests, tips and everything anyone says
//   army/tale.js      the same for Giants mode, and army/giants.js for the giants themselves
//
// Times are in seconds, distances in meters, angles in radians (3.14 is half a turn).

export const VERSION = '0.3.0'; // change it in sw.js too, or phones will not fetch the update
export const TITLE = 'Loomwild';

export const PLAYER = {
  hp: 120,
  hpPerLevel: 13,
  power: 13,
  powerPerLevel: 1.25,
  speed: 5.5,
  radius: 0.34, // how much room you take up
  spools: 6, // thread for binding, refilled at lanterns
  mercy: 0.75, // nothing can hurt you again this soon after a hit
  infuse: 9, // how long your staff keeps the element of the last kin you called on
  outOfFightRegen: 0.03, // share of your health that comes back each second when it is quiet

  // The three staff swings. at = the moment it lands, will = harm to a foe's guard,
  // reach and arc = how far and how wide it hits, step = how far it carries you forward.
  combo: [
    { act: 'atk1', dur: 0.36, at: 0.13, dmg: 1.0, will: 10, reach: 2.25, arc: 2.5, step: 0.5 },
    { act: 'atk2', dur: 0.36, at: 0.13, dmg: 1.05, will: 10, reach: 2.25, arc: 2.5, step: 0.5 },
    { act: 'atk3', dur: 0.58, at: 0.3, dmg: 1.9, will: 26, reach: 2.6, arc: 2.2, step: 0.95, heavy: true },
  ],
  // the fourth, once you have woven it into the Tapestry: a full turn that hits all around you
  spin: { act: 'atk1', dur: 0.5, at: 0.2, dmg: 1.7, will: 22, reach: 2.7, arc: 6.4, step: 0.2, heavy: true, spin: true },
  comboWindow: 0.5, // how long you have to continue the combo
  lunge: 3.4, // swings glide you towards a foe this close

  // safe = how much of the roll cannot be hit
  dodge: { time: 0.44, speed: 9.6, safe: 0.33, charges: 2, recharge: 1.1 },
  // Rolling through a blow at the last moment: time slows to `slow` for `time`,
  // your kin get `cooldownBack` seconds back, and your next swing is `bonus` times stronger.
  perfect: { slow: 0.3, time: 0.75, cooldownBack: 2.5, bonus: 1.6 },
};

export const COMPANION = {
  slots: 3, // kin that can walk with you
  slotsAfterWarden: 4,
  keep: 40, // the most you can own

  cooldown: 7.5, // wait between called moves when young, grown and elder
  cooldownGrown: 6.6,
  cooldownElder: 5.8,
  movePower: 2.0, // strength of a called move, times the kin's power

  swipeEvery: 1.7, // the small attacks they make on their own
  swipePower: 0.55,
  nearFight: 12, // they join a fight this close to you
  closeFight: 4.5, // ...or this close, when you have told them to stay close

  followDist: 2.3,
  lostAt: 24, // further away than this and they reappear beside you
  tough: 0.62, // share of the damage they take
  reviveAfter: 18, // how long a worn-out kin rests during a fight, and after one
  reviveOutOfFight: 4,

  // heal = share of health, take = share of damage they take while shielded
  rally: { cooldown: 11, shield: 2.2, heal: 0.12, take: 0.3 },
};

export const FIGHT = {
  strong: 1.5, // damage when your element beats theirs
  weak: 0.7, // ...and when it is the other way round
  crit: 0.08, // chance of a lucky hit
  critMul: 1.6,
  vary: 0.08, // every hit is up to this much stronger or weaker

  markTime: 7, // how long an element clings to a foe
  reactGap: 0.8, // shortest time between two reactions on one foe

  // A wild kin's guard. Break it and the kin is dazed.
  will: 96,
  willPerGuard: 2.6,
  willPerLevel: 5,
  willBack: 11, // guard it gets back per second when left alone
  dazeTime: 5,
  dazeTake: 1.35, // dazed foes take this much more damage

  // What happens when two elements meet on one foe. power = damage, will = harm to its guard.
  reactions: {
    steam: { name: 'Steam burst', power: 1.5, will: 14, radius: 3.4, weaken: 5 },
    storm: { name: 'Chain storm', power: 1.25, will: 16, jumps: 4, stun: 0.6 },
    magma: { name: 'Magma pool', power: 0.42, will: 8, radius: 2.4, time: 4 },
    frost: { name: 'Deep freeze', power: 0.8, will: 14, freeze: 2.4 },
    bloom: { name: 'Overgrowth', power: 0.7, will: 10, root: 2.6, heal: 0.1 },
    dune: { name: 'Sandblast', power: 0.9, will: 46, guardDown: 6 },
  },
};

/* The chain: every hit in a row makes the next one better. */
export const CHAIN = {
  hold: 4, // seconds until it runs out. Every hit starts them over...
  faster: 0.22, // ...and each step makes them this much shorter
  steps: [10, 25, 50, 100], // links it takes to reach each step
  names: ['', 'Twined', 'Braided', 'Woven', 'Golden'],
  colors: [0xf4e6c2, 0xffd98a, 0xffa94d, 0xff7a5c, 0xfff3b0],
  might: [0, 0.06, 0.12, 0.2, 0.3], // everything your side does hits this much harder
  haste: [0, 0.1, 0.2, 0.32, 0.45], // your kin are ready again this much sooner
  keep: 0.45, // share of the chain that survives a blow
  pay: 0.25, // tufts for each link when it ends. Long chains pay a little more per link
  flare: 0.0125, // how much of the Great Weave one link fills
  great: 1.35, // strength of the moves in a Great Weave, next to a normal call
  army: { hold: 7, faster: 0.6, flare: 0.0055, pay: 0.13 }, // Giants mode is less hurried, but its chains are huge
};

/* What drops, and how it reaches you. */
export const LOOT = {
  kin: 3, // tufts from a calmed wild kin...
  perLevel: 0.5, // ...and this many more for each of its levels
  fiber: 0.5, // chance of a fiber of its element
  magnet: 3.6, // tufts this close fly to you. When a fight is over they all do
  regrow: 150, // seconds until a gourd or a cotton plant is back
  potHeal: 0.16, // chance that a gourd holds a healing mote, and a spool of thread
  potSilk: 0.07,
  bundleCharm: 0.5, // chance that a hidden bundle holds a charm
};

/* Things that turn up in the forest now and then. */
export const WONDER = {
  first: 70, // seconds of roaming before the first one...
  every: [110, 190], // ...and between two of them
  thief: { hp: 0.9, speed: 6.4, time: 24, perHit: 2, sack: 22, perLevel: 2, moon: 0.12 },
  starChance: 0.6, // at night, a wonder is this likely to be a falling star
  starTime: 80, // how long it lies there
  tangle: { first: 45, every: [240, 380], r: 9.5, waves: [3, 3, 4], charm: 0.55 },
  gold: 1 / 46, // chance that a wild kin is a golden one, twice that at night
  champion: 0.08, // chance that a wild kin is a champion, once you have a hybrid
};

/* The Long Night: a run through the dark, one room after the other. */
export const NIGHT = {
  steep: 7, // from this room on it gets rougher faster: each room counts...
  steeper: 0.9, // ...for this much more

  levelPerRoom: 0.55, // foes are this many levels stronger in every room
  hp: 1, // their health, next to a wild kin in the forest...
  hpPerRoom: 0.145, // ...and how much of it comes on top per room
  power: 1, // they hit this much harder than in the forest...
  powerPerRoom: 0.09, // ...and harder still in every room...
  hastePerRoom: 0.04, // ...and rest this much less between two attacks
  pack: 3, // how many come at once in the first room...
  packPerRoom: 0.34, // ...how many more per room...
  most: 7, // ...and never more than this
  thirdWave: 6, // from this room on there are three waves instead of two
  hybridFrom: 2, // two-natured kin turn up from this room on
  hybridChance: 0.12,
  hybridMore: 0.05, // ...and get this much likelier in every room
  twoTricks: 8, // from here on champions know two tricks
  bold: 4, // every this many rooms, one more of them dares to attack at the same time
  loot: 0.4, // foes leave this much of what they leave in the forest
  xp: 0.3, // experience is worth this much here: the night is for boons, the forest for growing
  heal: 0.35, // your kin's healing does this much of what it does in the forest
  motes: 0.22, // healing motes are this much rarer than in the forest
  healPerRoom: 0.05, // share of your health you get back after a room
  kingEvery: 5,
  shadowEvery: 10,
  shadowHp: 0.42, // health and strength of the Warden's shadow, next to the real one
  shadowHpPerLevel: 0.06,
  shadowPower: 0.52,
  shadowPowerPerLevel: 0.043,

  tufts: 7, // for every room...
  tuftsPerRoom: 1.6, // ...and more the deeper you are
  moon: { king: 1, shadow: 2 }, // moonthread
  charm: 0.35, // chance that a champion's room holds a charm
  rest: 0.45, // share of your health a quiet lantern heals
  cellar: { time: 20, pots: 26, all: 25 }, // seconds, gourds, and tufts for getting every one
  jar: 40,
  shop: { 1: 28, 2: 45, 3: 90, soup: 25 }, // prices by how rare a boon is
  dayGift: { room: 5, moon: 1, tufts: 40 }, // once a day, for getting this far in tonight's pattern
};

/* How rough the forest is with you: Settings, Difficulty. */
export const DIFFICULTY = {
  gentle: { name: 'Gentle', harm: 0.6, hp: 0.85, late: 0.06, tufts: 1, text: 'Blows hurt less, foes tire sooner, and a perfect dodge is easier.' },
  normal: { name: 'Normal', harm: 1, hp: 1, late: 0, tufts: 1, text: 'The forest as it was woven.' },
  fierce: { name: 'Fierce', harm: 1.45, hp: 1.2, late: -0.02, tufts: 1.3, text: 'Foes last longer and hit much harder. You find 30% more tufts.' },
};

export const BIND = {
  reach: 8, // you can start this close
  breakAt: 12.5, // the thread slips if you get this far away
  moveSpeed: 0.42, // how fast you walk while winding

  rate: 0.165, // winding speed on a kin at full health (1 = bound)
  hurtBonus: 2.3, // how much faster a tired kin winds
  dazedBonus: 1.75, // ...and a dazed one winds this much faster still, without thrashing
  helper: 0.07, // each kin beside you helps a little

  calm: [0.9, 1.7], // it holds still this long...
  thrash: [0.7, 1.15], // ...then thrashes this long
  warn: 0.28, // warning before a thrash
  strain: 1.15, // tension gained per second while pulling against a thrash (1 = snaps)
  ease: 1.5, // tension lost per second when you let go
  settle: 0.4, // tension lost per second while winding calmly
  slip: 0.09, // progress lost per second while you ease off
  letGo: 2.6, // ease off for longer than this and it wriggles free

  xp: 1.4, // binding is worth this many times the experience of a win
};

export const WILD = {
  hp: 1.32, // wild kin have this much more health than the same kin beside you
  power: 1.5, // ...and hit this much harder
  see: 8.5, // how close before they notice you
  giveUp: 19, // how far they will chase
  maxAttackers: 2, // the rest circle and wait their turn
  respawn: 26,

  // warn = how long the red mark shows before it lands, gap = rest between attacks
  swipe: { warn: 0.5, gap: [1.2, 2.2], reach: 1.75 },
  move: { warn: 0.85, gap: [5, 8.5], power: 1.5 },
  slam: { warn: 1.1, gap: [6, 9], power: 1.5, radius: 5 }, // only kings do this

  xp: 9,
  xpPerLevel: 5,
  benchXp: 0.4, // share of experience for kin waiting at the Loom
  silkChance: 0.5, // chance of dropping a spool of thread
  moteChance: 0.55, // chance of dropping a healing mote
};

export const BOSS = {
  hp: 4600,
  power: 50,
  will: 440,
  gap: [0.85, 0.6, 0.4], // rest between attacks in its three phases
  stagger: 2.2, // breaking its guard stops it this long...
  steel: 15, // ...and then it cannot be stopped again for this long
  dazeTime: 9, // how long you have to pull the pale thread at the end of a phase
  pullRate: 0.27,

  // half = half the angle of the sweep, wide = half the width of the charge
  sweep: { warn: 0.85, radius: 6, half: 1.15, dmg: 1.3 },
  stomp: { warn: 0.95, radius: 11, speed: 9.5, dmg: 1.15 },
  charge: { warn: 0.95, len: 15, wide: 1.7, dmg: 1.6 },
  rain: { warn: 1.15, radius: 1.9, count: 7, dmg: 1.05 },
};

/* ---------- Giants mode: an army of kinlings ---------- */
export const ARMY = {
  start: 8, // kinlings you set out with
  cap: [20, 28, 36, 44], // the most that can walk with you, by how many giants are free
  kinds: 12, // the most different squads you can have

  size: 0.62, // how big a kinling is, next to a full kin of the same age
  speed: 8.4, // how fast they run to keep up
  crowd: 0.47, // room each one takes when they gather behind you
  shadows: 16, // this many near you cast true shadows, the rest get a soft round one
  leash: 1.5, // how far behind you the crowd trails
  lostAt: 27, // further away than this and they reappear beside you

  throwEvery: 0.15, // hold the button and one flies off this often
  throwReach: 11.5,
  throwSpeed: 14,
  handReach: 8, // only kinlings this close can be thrown

  bite: 0.33, // strength of one bite, times the squad's power
  biteEvery: 0.75,
  tug: 0.38, // the same for hauling on a giant's knot
  tugEvery: 0.6,
  hearts: [2, 3, 4], // blows a young, grown and elder kinling can take. A heavy one counts double
  leap: 4.4, // how far they jump when you roll: the whole crowd dodges with you
  wits: [0.3, 0.45, 0.6], // chance that a young, grown or elder one jumps clear of a red mark by itself
  mercy: 0.7,
  ball: 20, // an unraveled kinling waits this long to be picked up before it drifts home
  idle: 1.6, // with nothing to do, they come back to you after this long
  seek: 6.5, // they look this far around for the next job

  hornReach: 12.5, // how wide the horn's circle grows...
  hornTime: 0.7, // ...and how quickly
  chargeReach: 17,
  chargeWait: 1.2,

  // carrying cocoons home
  carrySlow: 1.7, // speed with just enough carriers, and with twice as many
  carryFast: 3.7,
  giveUp: 9, // too few carriers let go again after this long
  hatch: 0.12, // pause between hatchlings

  wildHp: 0.8, // wild kin here have this share of the health they have in the story...
  wildPower: 0.7, // ...and hit you this much as hard
  wildGive: [2, 3], // kinlings inside a beaten wild kin's cocoon, at least and at most
  respawn: 3, // glades fill up again this many times slower than in the story

  // experience for every squad that is out with you
  xpWild: 6,
  xpPerLevel: 3,
  xpCocoon: 8,
  xpKnot: 15,
  xpGiant: 90,

  weaveLevel: 0.85, // woven squads start at this share of the two squads' average level
  joinLevel: 0.6, // a new kind joins at no less than this share of your squads' average level
  regen: 0.012, // share of your health that comes back each second when nothing is hunting you
  knotTufts: 6, // what falls out of a knot
  nibbles: 5, // every this many bites add a link to your chain. The others only keep it alive

  bloomHeal: 0.2, // Overgrowth heals you this much of what it does in the story
};

export const GIANTS = {
  leaveAt: 13, // walk this far out of its glade and it settles down again
  regrow: 0.45, // knots it still has heal by this much when it does

  // It topples when its last knot comes undone, and this is how long the crown lies open.
  down: 11,
  perLevel: 0.12, // how much tougher a giant gets for every level your squads have outgrown it
  sparHp: 1.5, // knots of a freed giant that spars with you for fun, next to the first time
  retie: 0.55, // back on its feet, half its knots tie themselves again with this much strength

  gap: [2.3, 1.8, 1.4, 1.1, 0.9], // rest between attacks, as its knots come undone
  shakeWarn: 1.25, // how long you have to call them back before it shakes
  shakeEvery: 8,
  shakeAfter: 3.4, // it puts up with them for at least this long
  shakeAt: 4, // it only bothers when this many are hanging on

  stomp: { warn: 1.15, radius: 3.1, dmg: 28, reach: 8.5 },
  sweep: { warn: 1.1, radius: 7, half: 0.95, dmg: 22 },
  slam: { warn: 1.4, radius: 5.6, dmg: 34 },
  charge: { warn: 1.25, len: 17, wide: 2.3, dmg: 32 },
  vents: { warn: 1.3, radius: 2.1, count: 8, dmg: 20 },
  gust: { warn: 1.1, radius: 10, half: 0.6, push: 15, dmg: 10 },
  hail: { warn: 1.25, radius: 2, count: 13, dmg: 21 },
  spout: { warn: 1.3, radius: 2.1, count: 9, dmg: 20 },
  boulders: { warn: 1.35, radius: 2.2, count: 9, dmg: 24 },
  splash: { warn: 1.1, radius: 12, speed: 8.5, dmg: 22 },
  leap: { warn: 0.75, air: 0.75, high: 5, radius: 4.6, dmg: 32 },

  // A free giant that answers your call: when its blows land, how long it stays, how far they
  // reach, and what share of a knot's or a wild kin's health each one takes.
  help: { at: [1.1, 2.7, 4.3], stay: 5.8, radius: 9, knot: 0.12, wild: 0.6, hold: 2.2 },
};

export const CAMERA = {
  dist: 10.2, // how far back it sits, held upright and sideways
  landscapeDist: 8.4,
  fov: 62, // how wide it sees, in degrees
  landscapeFov: 50,
  height: 1.55, // the height on your body it looks at
  pitch: 0.42, // starting tilt, and the limits when you drag
  minPitch: 0.1,
  maxPitch: 1.05,
  yawSpeed: 0.0062, // how far a drag turns it
  pitchSpeed: 0.0042,
  follow: 7, // higher = sticks to you more tightly
  autoTurn: 0.9, // how eagerly it swings behind you as you run
  armyPitch: 0.6, // Giants mode looks down from a little higher, to show the whole army
  armyDist: 1.16, // ...from this many times further back, and more when a giant is awake
  giantDist: 1.62,
};
