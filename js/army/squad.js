// SQUAD — every kinling of one kind. It is saved as a kin (name, gene, level, xp) plus two numbers:
// how many are out with you, and how many rest at the Loom.
import { elementOf, statsOf, stageOf, GROWTH } from '../kin/genome.js';
import { ELEMENTS, cssColor, threadsOf } from '../kin/elements.js';
import { ARMY } from '../config.js';
import { clamp } from '../core/util.js';
import { giftLine } from './tale.js';

export class Squad {
  constructor(A, kin) {
    this.A = A;
    this.kin = kin;
    this.stage = 0;
    this.refresh();
  }
  get gene() {
    return this.kin.gene;
  }
  get name() {
    return this.kin.name;
  }
  get level() {
    return this.kin.level;
  }
  get color() {
    return cssColor(ELEMENTS[this.el].color);
  }
  /* numbers that change as they grow. Returns true when they are due for a new body: building one
     takes a moment, so the army lets squads grow one after the other instead of all at once */
  refresh(grow) {
    const k = this.kin,
      g = k.gene,
      s = statsOf(k),
      due = stageOf(k.level),
      stage = this.stage && !grow ? this.stage : due,
      woven = Math.min(3, g.gen || 0);
    this.el = elementOf(k);
    this.threads = threadsOf(this.el);
    this.power = s.power * (1 + 0.85 * woven); // one woven kinling is worth more than the two it took
    this.hearts =
      ARMY.hearts[stage - 1] +
      (woven ? 1 : 0) +
      (this.threads.includes('stone') ? 1 : 0) +
      this.A.G.perk('kinHearts');
    this.strength = 1 + woven + (stage > 2 ? 1 : 0);
    this.pace = clamp(s.speed / 5.7, 0.86, 1.14);
    this.scale =
      ARMY.size * GROWTH.sizeByStage[stage - 1] * (g.shape.size || 1) * (1 + 0.006 * (k.level - 1));
    if (this.stage !== stage) {
      this.stage = stage;
      this.flock = this.A.crowd.flock(g, stage);
    }
    return due !== stage;
  }
  get out() {
    let n = 0;
    for (const k of this.A.list) if (k.squad === this) n++;
    return n;
  }
  get gift() {
    return giftLine(this.threads);
  }
  /* close enough to throw */
  get ready() {
    let n = 0;
    for (const k of this.A.list)
      if (k.squad === this && (k.state === 'follow' || k.state === 'idle')) n++;
    return n;
  }
}
