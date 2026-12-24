// TIPS — first-time tips, one at a time and at the right moment. What they say is in story.js and
// army/tale.js.
//
// Most tips wait until it is quiet, with some air between them. The ones listed in NOW only make sense
// this very moment: they go first, and if their moment passes before there was room for them, they are
// kept for the next time.
import { TIPS as STORY } from './story.js';
import { TIPS as ARMY } from '../army/tale.js';

const NOW = new Set(
  'move throw attack dodge kin bind dazed snap pull rally carry wild horn ball charge knots shake empty flare'.split(
    ' ',
  ),
);
/* ...and these are about a fight: they leave soon after it is over */
const FIGHT = new Set(
  'attack dodge kin bind dazed snap pull rally wild charge knots shake flare'.split(' '),
);
const PATIENCE = 6; // seconds an urgent tip waits for its turn
const AIR = 5; // seconds of quiet between two of the others
const ENOUGH = 2.6; // a quiet tip that has been up this long makes way for an urgent one

/* nobody needs to be told what they are already doing */
const KNOWN = {
  attack: G => G.player.did.swing > 7,
  dodge: G => G.player.did.dodge > 2,
  bind: G => G.save.stats.bound > 1,
  dazed: G => G.save.stats.bound > 3,
  throw: G => G.save.stats.thrown > 12,
  carry: G => G.save.stats.carried > 1,
  ring: G => G.ringUsed,
};

export class Tips {
  constructor(G) {
    this.G = G;
    this.clear();
  }
  clear() {
    this.list = []; // { id, t } in the order they came up
    this.air = 0;
    this.shown = null;
    this.since = 0;
  }
  get words() {
    return this.G.army ? ARMY : STORY;
  }
  /* something to tell, if it has not been told yet */
  want(id) {
    const G = this.G;
    if (G.save.flags['tip_' + id] || !this.words[id]) return;
    const q = this.list.find(q => q.id === id);
    if (q) q.t = G.time;
    else this.list.push({ id, t: G.time });
  }
  update(dt) {
    const G = this.G,
      H = G.hud,
      F = G.save.flags;
    this.list = this.list.filter(({ id, t }) => {
      if (F['tip_' + id]) return false;
      if (KNOWN[id]?.(G)) {
        F['tip_' + id] = 1;
        return false;
      }
      return !NOW.has(id) || G.time - t < PATIENCE;
    });
    if (G.frozen || H.cardE) return;
    const urgent = this.list.find(q => NOW.has(q.id));
    if (H.tipping) {
      this.since += dt;
      this.air = AIR;
      if (urgent && !NOW.has(this.shown) && this.since > ENOUGH) H.tipT = 0;
      if (!G.fighting && !G.bossFight && FIGHT.has(this.shown) && this.since > ENOUGH + 1)
        H.tipT = 0;
      return;
    }
    this.air -= dt;
    const quiet = !G.fighting && !G.bossFight && this.air <= 0,
      q = urgent || (quiet && this.list[0]);
    if (!q) return;
    this.list.splice(this.list.indexOf(q), 1);
    F['tip_' + q.id] = 1;
    this.shown = q.id;
    this.since = 0;
    const text = this.words[q.id];
    H.tip(typeof text === 'function' ? text() : text);
  }
}
