// STORY — every line of dialogue, objective and first-time tip, in one place.
import { SPOTS, ZONES } from '../world/layout.js';
import { GROWTH } from '../kin/genome.js';
import { settings } from '../core/save.js';

export const ELDER = 'Nan Weld';
/* The path through this slice. `at` is where the marker points. */
export const QUESTS = [
  { id: 'choose', goal: 'Talk to Nan Weld by the Loom', at: () => SPOTS.elder },
  {
    id: 'walk',
    goal: 'Follow the stones north to Threadfall Glade',
    at: () => [ZONES.first.x, ZONES.first.z + 6],
  },
  { id: 'calm', goal: 'Calm a wild kin', at: G => G.nearWild() || [ZONES.first.x, ZONES.first.z] },
  {
    id: 'bind',
    goal: 'Bind a wild kin with thread',
    at: G => G.nearWild() || [ZONES.first.x, ZONES.first.z],
  },
  {
    id: 'gather',
    goal: 'Bind a kin in Cinder Hollow or the Mirror Pools',
    at: G =>
      ['ember', 'tide'].includes(G.zoneName)
        ? G.nearWild() || [ZONES[G.zoneName].x, ZONES[G.zoneName].z]
        : [G.player.pos.x < 0 ? ZONES.tide.x : ZONES.ember.x, ZONES.ember.z],
  },
  { id: 'weave', goal: 'Weave two kin into one at the Loom', at: () => SPOTS.loom },
  {
    id: 'raise',
    goal: G =>
      G.hybrid()
        ? `Help ${G.hybrid().name} grow in the high glades (level ${G.hybrid().level} of ${GROWTH.stageAt[1]})`
        : 'Walk with a two-natured kin',
    at: G => [G.player.pos.x < 0 ? ZONES.stone.x : ZONES.gale.x, ZONES.gale.z],
  },
  {
    id: 'gate',
    goal: 'Bring your grown hybrid to the Thorn Gate',
    at: () => [SPOTS.gate[0], SPOTS.gate[1] + 3],
  },
  { id: 'warden', goal: 'Cross the Hem and free the Warden', at: () => SPOTS.boss },
  { id: 'free', goal: 'The color is back. Roam, bind and weave', at: () => null },
];
export const Q = Object.fromEntries(QUESTS.map((q, i) => [q.id, i]));

export const INTRO = n => [
  `There you are, ${n}. You felt it too, then. The forest going quiet.`,
  'We call it the Hush. It drains the color out of things. Out of the kin, most of all.',
  'A drained kin forgets what it is. But a weaver can wind thread around it, and it remembers.',
  'These four came to the Loom last night, still bright. One of them should walk with you.',
];
export const AFTER_CHOICE = (n, k) => [
  `${k} suits you. It will fight beside you. Call on it, and your staff takes its element too.`,
  'Follow the stones north to Threadfall. Something is rustling about up there.',
];
export const ELDER_TALK = {
  walk: [
    'Threadfall is just up the stones, past the Loom. Mind the red marks on the ground. That is where trouble lands.',
  ],
  calm: ['Swing, step aside, swing again. And let your kin do its share.'],
  bind: [
    'Tire it out first. Then hold your thread and wind. When it thrashes, ease off, or the thread will snap.',
  ],
  gather: [
    'The small ones here are only the edge of it. Go further in.',
    'Embers nest east, in Cinder Hollow. The Mirror Pools lie west. Bring one back from either.',
  ],
  weave: [
    'Bring two kin to the Loom and it will weave them into one.',
    'The first gives the body. The second gives the spirit. Swap them, and you get someone else entirely.',
  ],
  raise: [
    'Would you look at that. Nothing in this forest has ever been that before.',
    'It is still small. Take it up to the high glades, Whistling Rise or the Old Cairns, and let it grow into itself.',
  ],
  gate: [
    'The Thorn Gate has been shut since the Hush came. It only opens for a grown kin with two natures.',
    'Yours will do nicely.',
  ],
  warden: [
    'Selvedge kept the edge of this forest for longer than I have been alive. Do not hurt it more than you must.',
    'Wear it down, then pull the pale thread out of it. Three times, if I counted right.',
  ],
  free: [
    'Look at that. Color, all the way to the hem.',
    'The far glades still have stories in them. Go on. I will keep the lanterns lit.',
  ],
};
export const WEAVERS = [
  {
    name: 'Tamsin',
    lines: [
      'When two elements meet on one kin, they burst. Ember and Tide make Steam. Ember and Gale make Storm.',
      'It is the same on the Loom. Whatever bursts together weaves together.',
    ],
    late: ['I dyed the washing yellow this morning. Actually yellow! It has been gray for a year.'],
    more: G => [
      G.save.buttons.length < G.finds.count && [
        G.save.buttons.length
          ? `That makes ${G.save.buttons.length} of my buttons. There are ${G.finds.count - G.save.buttons.length} more out there, if you can stand it.`
          : 'I had a whole jar of buttons. Had. If you hear something ringing in the bushes, that will be one of them.',
        'Bring me four and I will sew you something nice.',
      ],
      [
        'Stand still next to one of yours for a moment. Go on, scratch it behind the ears. Or the fins.',
        'They remember that sort of thing when it gets rough.',
      ],
      G.quest >= Q.gather && [
        'Pick the colored cotton whenever you walk past. You will want it when you build something.',
      ],
      G.village.level('garden') && ['The berries by the path? Those are for your kin. Mostly.'],
      G.village.level('dye') && [
        'Every pot on the boil, and not one of them gray. Bring me somebody who fancies a change.',
      ],
    ],
  },
  {
    name: 'Corrow',
    lines: [
      'Put a hybrid back on the Loom and it weaves again. My gran got all four elements into one kin once.',
      'It shone so hard we had to hang a blanket over it.',
    ],
    late: ['Did you see the color go by? It went right over the roof like a flock of birds.'],
    more: G => [
      [
        'Fighting is like weaving. Over, under, over. Never the same thing twice in a row, and it holds.',
        'Keep it going long enough and your horn starts to glow. You will know what to do.',
      ],
      G.save.flags.met_thief && [
        'Small one, big sack, always in a hurry? That is my lunch it has in there.',
      ],
      G.village.level('moon') && [
        'That ring. My gran went through it once. She came back at breakfast, starving, with a pocket full of moonlight.',
        'She never got past the tenth room. Something was waiting there, she said.',
      ],
      G.quest >= Q.raise && [
        'If you ever see one with gold in its coat, drop everything. You do not get many chances at those.',
      ],
      G.village.level('bench') && [
        'Bring me fibers and I will make you a charm. You can wear three. Four looks silly.',
      ],
      G.village.level('den') && ['Nobody told me there would be this much fur in the soup.'],
    ],
  },
];
/* What Nan Weld adds when there is something you could do right now */
export const ELDER_HINTS = [
  [
    G => !Object.keys(G.save.talents).length && G.save.tufts >= 15,
    'You have pockets full of tufts, I see. Sew something into your Tapestry. It is in your menu.',
  ],
  [
    G => !G.village.level('den') && G.village.affordable().includes('den'),
    'There is room for a den at the south end. The ones who stay at home would like somewhere to be.',
  ],
  [
    G => G.village.shows('moon') && !G.village.level('moon'),
    'That old stone ring at the south end has started to glow. I would leave it be. But I am not you.',
  ],
  [
    G => G.village.level('moon') && !G.save.night.runs,
    'If you do go through that door, know this: nothing you find in there can be taken from you.',
  ],
  [
    G => G.wonders.tangle && !G.wonders.tangle.gone,
    'The Hush has tied itself in a knot out there. Somebody ought to pull on it.',
  ],
];
export const RING_SHUT = [
  'A ring of old stone, taller than you. There is nothing behind it but grass.',
  'If you lean in close you can hear something, like wind in a very big room. It does not know you yet.',
];
export const GATE_NO = [
  'The thorns lean in and sniff at your skein, then settle again.',
  'They are waiting for a kin with two natures. The Loom can weave one.',
];
export const GATE_YOUNG = n => [
  `The thorns lean in close to ${n}. They tremble, but they do not part.`,
  'It is still too young. It needs to grow first.',
];

/* First-time tips. Each shows once, at the moment it matters. */
export const TIPS = {
  move: () =>
    settings.leftHanded
      ? 'Drag on the right to walk. Drag on the left to look around.'
      : 'Drag on the left to walk. Drag on the right to look around.',
  attack: 'Tap the staff to swing, or hold it to keep swinging.',
  dodge: 'Red on the ground means a blow is coming. Roll out of the way.',
  kin: 'Tap your kin\u2019s hoop to call on its move. Your staff takes on its element for a while.',
  bind: 'Hold the thread button to wind. Ease off when it thrashes.',
  dazed: 'A dazed kin cannot fight the thread. Bind it now.',
  reaction: 'Two elements on one foe burst together. The same pairs weave at the Loom.',
  perfect: 'You dodged at the last moment. Time slows, and your next swing hits harder.',
  purse:
    'Tufts are what everything costs. Break gourds, calm wild kin and keep long chains to find more.',
  stitch: 'You can afford a stitch. Open the menu, then the Tapestry.',
  gourd: 'Break gourds for tufts. Swing at them, or roll right through.',
  cotton: 'Brush past colored cotton to pick its fiber. The village can use it.',
  bundle: 'Somebody hid a bundle here. Stand close and untie it.',
  button: 'Something is ringing softly. A lost button must be close by.',
  charm: 'You own a charm now. Open the menu to see what you are wearing.',
  tangle:
    'The Hush has knotted itself up in one of the glades. The pale knot on your map shows where.',
  pet: 'Stand still next to a kin, and you can pet it. Hearts make it stronger.',
  treat: 'Give treats on a kin\u2019s own page: menu, Skein, then tap its hoop.',
  spools: 'Each binding uses a spool of thread. Rest at a lantern shrine to refill.',
  snap: 'Pulling against a thrash strains the thread. Let go until it settles.',
  rally: 'The horn calls your skein back to you and shields them for a moment.',
  lock: 'Tap a foe to keep your eyes on it. Tap it again to let go.',
  pull: 'Hold the thread button to pull the pale thread free.',
  chain:
    'Hits in a row make a chain. Mix swings, rolls and calls: a change of pace counts double. A long chain makes everyone stronger.',
  flare: 'The horn is glowing. Tap it in a fight, and everyone strikes at once.',
  ring: 'Swipe two thumbs the same way to open the ring. Orders, lanterns and pages are all on it.',
};
export const STARTERS = ['brandle', 'rillet', 'mothrel', 'cobblet'];
