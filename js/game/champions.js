// CHAMPIONS — wild kin that are more than they look. Each wears a gold outline and one or two
// tricks from the list below. A king is the big one at the end of a Long Night's stretch.
//
// hp, power, speed, haste (how fast it is ready again) multiply what the kin has anyway.
import { rand, pick } from '../core/util.js';
import { MARK } from './fx.js';

// prettier-ignore
export const TRICKS = {
  stout: { name: 'Stout', text: 'takes a lot more wearing down', color: 0xffd98a, hp: 1.6 },
  swift: { name: 'Swift', text: 'hardly ever rests', color: 0xb8ffd8, speed: 1.35, haste: 1.6 },
  fierce: { name: 'Fierce', text: 'hits much harder', color: 0xff8a6a, power: 1.35 },
  warded: { name: 'Warded', text: 'wears a shell until you break its guard', color: 0x9fd8ff },
  split: { name: 'Splitting', text: 'comes apart into two', color: 0xe6b0ff, hp: 0.85 },
  smoulder: { name: 'Smoldering', text: 'leaves fire wherever it walks', color: 0xffa050 },
};
const PLAIN = { hp: 2.4, power: 1.12, scale: 1.26, will: 1.7 };
const KING = { hp: 7.5, power: 1.2, scale: 1.72, will: 3.4 };

/* a few different tricks. R = a random source */
export function tricks(n, R = Math.random) {
  const all = Object.keys(TRICKS),
    out = [];
  while (out.length < n) {
    const t = all[Math.floor(R() * all.length)];
    if (!out.includes(t)) out.push(t);
  }
  return out;
}

/* make a champion (or a king) of a wild kin that is already standing there */
export function crown(w, names, king) {
  const K = king ? KING : PLAIN;
  let { hp, power } = K,
    speed = 1,
    haste = king ? 1.25 : 1;
  for (const n of names) {
    const T = TRICKS[n];
    hp *= T.hp || 1;
    power *= T.power || 1;
    speed *= T.speed || 1;
    haste *= T.haste || 1;
  }
  w.elite = names;
  w.king = !!king;
  w.haste = haste;
  w.maxHp = Math.round(w.maxHp * hp);
  w.hp = w.maxHp;
  w.power *= power;
  w.speed *= speed;
  w.willMax *= K.will;
  w.will = w.willMax;
  w.scale *= K.scale;
  w.km.group.scale.setScalar(w.scale);
  w.radius *= K.scale * 0.92;
  w.height *= K.scale;
  w.ward = names.includes('warded') ? 1 : 0;
  w.km.inkColor(0xc98a1e, king ? 1.7 : 1.45);
  w.glint = TRICKS[names[0]]?.color || 0xffd98a;
  w.slamT = 3;
  w.title = names.map(n => TRICKS[n].name).join(', ');
  return w;
}

/* called for every champion, every step */
export function champion(w, dt) {
  const G = w.G;
  if (Math.random() < dt * (w.king ? 26 : 13)) {
    const a = rand(0, 6.28),
      r = w.radius * 1.25;
    G.fx.mote(
      {
        x: w.pos.x + Math.cos(a) * r,
        y: w.pos.y + rand(0.1, w.height * 0.9),
        z: w.pos.z + Math.sin(a) * r,
      },
      w.ward > 0 ? 0x9fd8ff : w.glint,
      w.ward > 0 ? 0.42 : 0.3,
      0.7,
    );
  }
  if (w.angry && w.elite.includes('smoulder') && (w.trailT = (w.trailT || 0) - dt) < 0) {
    w.trailT = 0.55;
    G.fight.pool(w, 'wild', w.pos.x, w.pos.z, 1.05, w.power * 0.2, 2.6);
  }
}
/* its guard is broken */
export function wardBroken(w) {
  if (!(w.ward > 0)) return;
  w.ward = 0;
  const G = w.G,
    c = w.center().clone();
  G.fx.burst(c, 'frost', 26, 1.6);
  G.fx.marks.add(MARK.wave, w.pos.x, w.pos.z, 3.4, 0x9fd8ff, 0.5);
  G.audio.play('freeze', { at: c });
  G.hud.shout('Shell broken', w.head().clone(), '#9FD8FF', true);
}
/* it has just been calmed: some do not go quietly */
export function lastTrick(w) {
  const G = w.G;
  if (!w.elite?.includes('split') || w.half) return;
  for (const s of [-1, 1]) {
    const q = G.addKin(
      { ...w.kin.gene },
      Math.max(1, w.kin.level - 1),
      w.home,
      w.pos.x + s * 1.1,
      w.pos.z + rand(-0.4, 0.4),
      { minion: true, hp: 0.8 },
    );
    q.half = true;
    q.kx = s * 6;
    q.rouse();
  }
}
/* who a champion in the wild could be */
export const anyTrick = () => [pick(Object.keys(TRICKS))];
