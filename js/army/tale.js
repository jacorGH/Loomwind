// TALE — the path through Giants mode, and everything anyone says along the way.
import { SPOTS, ZONES } from '../world/layout.js';
import { settings } from '../core/save.js';
import { LIST } from './giants.js';

const at = id => LIST.find(g => g.id === id).at;

/* The steps, in order. `goal` is the line at the top of the screen, `at` is where the marker points,
   and `done` is what moves you on to the next one. A is the army (army.js). */
export const STEPS = [
  {
    id: 'choose',
    goal: () => 'Talk to Nan Weld by the Loom',
    at: () => SPOTS.elder,
    done: A => A.squads.length > 0,
  },
  {
    id: 'fetch',
    goal: () => 'Throw kinlings at a cocoon, and they carry it home',
    at: A => A.nearCocoon(),
    done: A => A.save.stats.carried > 0,
  },
  {
    id: 'grow',
    goal: A => `Grow your army to ${LIST[0].want} (${A.out} with you)`,
    at: A => A.nearCocoon() || A.nearWild() || [ZONES.first.x + 9, ZONES.first.z + 6],
    done: A => A.out >= LIST[0].want || A.isFree('treadle'),
  },
  {
    id: 'treadle',
    goal: () => 'Wake Treadle and unpick its knots',
    at: () => at('treadle'),
    done: A => A.isFree('treadle'),
  },
  {
    id: 'weave',
    goal: () => 'Weave two squads together at the Loom',
    at: () => SPOTS.loom,
    done: A => A.save.stats.woven > 0 || A.isFree('mordant'),
  },
  {
    id: 'mordant',
    goal: A =>
      A.out < LIST[1].want
        ? `Find Mordant in Cinder Hollow (${LIST[1].want} kinlings would help)`
        : 'Free Mordant in Cinder Hollow',
    at: () => at('mordant'),
    done: A => A.isFree('mordant'),
  },
  {
    id: 'gate',
    goal: () => 'Have your army chew through the Thorn Gate',
    at: () => [SPOTS.gate[0], SPOTS.gate[1] + 3],
    done: A => !!A.save.flags.gate,
  },
  {
    id: 'thrum',
    goal: () => 'Free Thrum, out on the Hem',
    at: () => at('thrum'),
    done: A => A.isFree('thrum'),
  },
  {
    id: 'free',
    goal: () => 'Every giant is free. Any of them will spar with you',
    at: () => null,
    done: () => false,
  },
];

/* What each element is good for in an army. A woven squad has the gifts of both its threads */
export const GIFTS = {
  ember: 'fire cannot hurt them',
  tide: 'cold and water cannot hurt them',
  gale: 'wind and shaking cannot hurt them',
  stone: 'they can take one more blow',
};
export const giftLine = threads => {
  const L = threads.map(t => GIFTS[t]),
    text = L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}` : L[0];
  return text[0].toUpperCase() + text.slice(1) + '.';
};

export const INTRO = n => [
  `You feel that, ${n}? The ground. Something has gone to sleep in Threadfall Glade, and it is enormous.`,
  'The Hush does not only drain things. It ties them down, knot after knot, until they swell up and forget themselves.',
  'One weaver cannot unpick a knot that size. But the little ones can, if there are enough of them.',
  'Pick who sets out with you. The Loom will find you more.',
];
export const AFTER = k => [
  `${k} it is. Eight of them, and they will do anything you throw them at. I mean that. Throw them.`,
  'There is a cocoon just up the path. Have them carry it home, and see what hatches.',
];
export const TALK = {
  fetch: [
    'Throw a couple at that cocoon on the path. They know the way home, even when you do not.',
  ],
  grow: [
    'More is better, when it comes to giants. Calm the wild ones and carry them home too.',
    'If one unravels, do not fret. Wind it up again, or it will find its own way back to me.',
  ],
  treadle: [
    'Treadle used to walk these glades so softly. Unpick every knot, and it will come down.',
    'Call them back before it shakes. You will see it coming.',
  ],
  weave: [
    'You have two kinds now. Weave some of them together, two by two.',
    'Fewer feet to feed, and each one worth more than the pair. Only so many can walk with you, after all.',
  ],
  mordant: [
    'Mordant kept the coals lit in Cinder Hollow. It runs hot, so mind what the ground is telling you.',
    'Its last knot is on its belly. You will have to roll it over first.',
  ],
  gate: ['The thorns have gone brittle, with two of them awake. Let your army have a good chew.'],
  thrum: [
    'Thrum sang the whole forest to sleep once, long ago. Now it cannot stop.',
    'It will blow your army all over the Hem. Horn at the ready.',
  ],
  free: ['Three of them, awake and in full color. I had forgotten how big the forest was.'],
};
/* what the weavers in the village have to say in this mode */
export const FOLK = [
  [
    'Mix your elements! When two kinds haul on the same knot, it bursts, the same as anywhere.',
    'Brandles and rillets make steam. It tickles the giants something awful.',
  ],
  [
    'A squad levels up together. Take them all out, and they all learn.',
    'The old ones shrug off a stomp that would unravel a little one.',
  ],
];

/* First-time tips. Each shows once, at the moment it matters. */
export const TIPS = {
  move: () =>
    settings.leftHanded
      ? 'Drag on the right to walk. Your kinlings keep up by themselves.'
      : 'Drag on the left to walk. Your kinlings keep up by themselves.',
  throw: 'Tap the big button to throw a kinling. Hold it to keep throwing.',
  carry: 'The number shows how many are carrying, and how many it takes.',
  wild: 'Throw kinlings at wild kin too. A calmed one leaves a cocoon to carry home.',
  horn: 'Blow the horn to call everyone back.',
  ball: 'One came undone! Touch the ball of yarn, or blow the horn over it, to wind it up again.',
  charge: 'The arrows send everyone at once. Good for when a giant is down.',
  squads: 'You have two squads. Tap a hoop to choose who you throw.',
  shake: 'It is about to shake them off. Blow the horn to call them back in time.',
  knots: 'Throw your army at the pale knots. Tap a knot to aim for that one.',
  ring: 'Swipe two thumbs the same way for the ring: squads, orders, lanterns and pages.',
  level: 'A whole squad levels up together. At level 4, and again at 8, they grow.',
  lantern: 'A lit lantern takes cocoons in too. Nobody has to walk all the way back to the Loom.',
  empty: 'Everyone is resting at the Loom. Rest at any lantern, and they come out again.',
  full: 'That is as many as can walk with you. The rest wait at the Loom.',
};
