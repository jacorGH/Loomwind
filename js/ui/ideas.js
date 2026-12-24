// IDEAS — what else is worth doing right now, for the "What now" page. Best first.
import { ZONES } from '../world/layout.js';
import { ELEMENTS, HYBRIDS } from '../kin/elements.js';
import { Q } from '../game/story.js';
import { BUILDINGS } from '../game/village.js';
import { today } from '../game/night.js';
import { openVillage } from './villagepage.js';
import { openNight } from './nightpages.js';
import { share } from './purse.js';
import { dist2 } from '../core/util.js';

/* each idea: icon, text, note, run (what a tap opens), hot (you can do it right now) */
export function ideas(ui) {
  const G = ui.G,
    s = G.save,
    L = [];
  if (G.army) return armyIdeas(ui);
  const N = s.night,
    V = G.village;
  // something that is waiting out there right now
  const T = G.wonders.tangle;
  if (T && !T.gone)
    L.push({
      icon: 'knot',
      text: `A tangle in ${ZONES[T.zone].name}`,
      note: 'Pull it, and hold out against three waves. There is a bundle in it.',
      hot: true,
    });
  // the village
  const can = V.affordable()[0],
    near = Object.keys(BUILDINGS)
      .filter(id => V.shows(id) && V.next(id))
      .sort((a, b) => share(V.next(b).cost, s) - share(V.next(a).cost, s))[0];
  if (can === 'moon')
    L.push({
      icon: 'door',
      text: 'The stone ring has started to glow',
      note: 'It stands at the south end of the village. Go and open it.',
      hot: true,
      run: () => openVillage(ui, can),
    });
  else if (can)
    L.push({
      icon: BUILDINGS[can].icon,
      text: `You can ${V.level(can) ? 'improve' : 'build'} ${BUILDINGS[can].name.replace('The', 'the')}`,
      note: V.next(can).text,
      hot: true,
      run: () => openVillage(ui, can),
    });
  else if (near)
    L.push({
      icon: BUILDINGS[near].icon,
      text: `${BUILDINGS[near].name} is ${Math.round(share(V.next(near).cost, s) * 100)}% there`,
      note: V.next(near).text,
      run: () => openVillage(ui, near),
    });
  if (Math.floor(s.ripe || 0) > 0)
    L.push({
      icon: 'berry',
      text: `${Math.floor(s.ripe)} ripe in the garden`,
      note: 'Pick them, and spoil somebody.',
    });
  // the Long Night
  if (s.flags.night)
    L.push(
      N.run
        ? {
            icon: 'moon',
            text: 'A Long Night waits for you',
            note: `You stopped in room ${N.run.depth}.`,
            hot: true,
            run: () => openNight(ui),
          }
        : N.day === today() && N.dayGift
          ? {
              icon: 'moon',
              text: 'Walk a Long Night',
              note: N.best ? `Your best is ${N.best} rooms.` : 'It is different every time.',
              run: () => openNight(ui),
            }
          : {
              icon: 'moon',
              text: 'Tonight\u2019s pattern',
              note: 'New today. Clear five rooms for moonthread.',
              run: () => openNight(ui),
            },
    );
  // lost buttons, closest place first
  if (s.quest > Q.bind) {
    const P = G.player.pos,
      place = Object.keys(ZONES)
        .filter(z => G.finds.left(z) && (z !== 'hem' || s.flags.gate))
        .sort((a, b) => far(a, P) - far(b, P))[0];
    if (place) {
      const n = G.finds.left(place);
      L.push({
        icon: 'button',
        text: `${n === 1 ? 'A lost button' : `${n} lost buttons`} in ${ZONES[place].name}`,
        note: 'They hide along the edge, and ring softly when you are close.',
      });
    }
  }
  // a hybrid you have never woven
  if (s.quest > Q.weave) {
    const id = HYBRIDS.find(h => !s.blends[h]);
    if (id) {
      const [a, b] = ELEMENTS[id].pair;
      L.push({
        icon: s.blends['~' + id] ? id : 'loom',
        text: `Weave ${ELEMENTS[a].name} with ${ELEMENTS[b].name}`,
        note: 'You have not seen that kin yet.',
      });
    }
  }
  return L;
}
/* the place a point is in, or the one it is closest to */
const placeOf = p =>
  Object.values(ZONES).sort(
    (a, b) => Math.hypot(a.x - p.x, a.z - p.z) - a.r - (Math.hypot(b.x - p.x, b.z - p.z) - b.r),
  )[0].name;

/* the same for Giants mode */
function armyIdeas(ui) {
  const G = ui.G,
    A = G.army,
    P = G.player.pos,
    L = [],
    near = list => [...list].sort((a, b) => dist2(a.pos, P) - dist2(b.pos, P))[0];
  // the giant you are closest to being ready for
  const next = A.giants.filter(g => !g.won).sort((a, b) => a.def.want - b.def.want)[0];
  if (next && A.squads.length) {
    const ready = A.out >= next.def.want;
    L.push({
      icon: 'giant',
      text: ready
        ? `You are enough for ${next.def.name}`
        : `${next.def.name} takes about ${next.def.want} kinlings`,
      note: `It sleeps in ${placeOf(next.pos)}. ${A.out} walk with you.`,
      hot: ready,
    });
  }
  // something big from the sewing box
  const notion =
    near(A.cocoons.filter(c => c.isNotion && c.need <= A.out)) ||
    near(A.cocoons.filter(c => c.isNotion));
  if (notion)
    L.push({
      icon: notion.def.icon,
      text: `A lost notion in ${placeOf(notion.pos)}`,
      note: `It takes ${notion.need} to carry it home, and it helps you from then on.`,
      hot: A.out >= notion.need,
    });
  // cocoons that only need a throw or two
  const lying = A.cocoons.filter(c => !c.isNotion && !c.home && !c.coming);
  if (lying.length && A.out + A.resting < A.cap) {
    const c = near(lying);
    L.push({
      icon: 'carry',
      text: `${lying.length === 1 ? 'A cocoon is' : `${lying.length} cocoons are`} waiting to be carried home`,
      note: `The closest one is in ${placeOf(c.pos)}. It takes ${c.need}.`,
    });
  }
  if (A.resting && A.out < A.cap)
    L.push({
      icon: 'rest',
      text: `${A.resting} ${A.resting === 1 ? 'kinling is' : 'kinlings are'} resting at the Loom`,
      note: 'Rest at any lantern, and they come out again.',
      hot: true,
      run: () => ui.skein(),
    });
  if (A.squads.length > 1 && A.out + A.resting >= A.cap * 0.8)
    L.push({
      icon: 'loom',
      text: 'It is getting crowded',
      note: 'Weave two squads together at the Loom. One woven kinling is worth more than the pair.',
    });
  const friend = near(A.giants.filter(g => g.free));
  if (friend)
    L.push({
      icon: 'charge',
      text: `Spar with ${friend.def.name}`,
      note: `It is in ${placeOf(friend.pos)}, and it does not hold back.`,
    });
  return L;
}
const far = (z, P) => Math.hypot(ZONES[z].x - P.x, ZONES[z].z - P.z);
