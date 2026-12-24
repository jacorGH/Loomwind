// FLOW — what streams past while you play: the chain with its burning thread, and short notes about
// what just went into your purse or how a wish is coming along.
import { ICON, icon } from './icons.js';
import { CHAIN } from '../config.js';
import { LOOT_NAMES, lootColor } from '../game/loot.js';
import { cssColor } from '../kin/elements.js';
import { $, clamp, el } from '../core/util.js';

const SHOW = 2.6; // how long a note stays after it last changed

export class Flow {
  constructor(hud, G) {
    this.hud = hud;
    this.G = G;
    G.flow = this;
    this.lines = [];
    this.chainE = el('div', 'chain-n', '<b></b><span></span><i class="fuse"><u></u></i><em></em>');
    this.feedE = el('div', 'feed');
    hud.h.append(this.chainE, this.feedE);
    this.q = {
      n: $(this.chainE, 'b'),
      name: $(this.chainE, 'span'),
      fuse: $(this.chainE, 'u'),
      paid: $(this.chainE, 'em'),
    };
    this.seen = 0;
    this.endT = 0;
  }
  clear() {
    for (const l of this.lines) l.e.remove();
    this.lines = [];
    this.endT = 0;
    this.chainE.className = 'chain-n';
    this.seen = 0;
  }

  /* ---------- the chain ---------- */
  climbed(tier) {
    this.q.name.textContent = CHAIN.names[tier];
    this.q.name.animate(
      [
        { transform: 'scale(1.9)', opacity: 0 },
        { transform: 'scale(1)', opacity: 1 },
      ],
      { duration: 260, easing: 'cubic-bezier(.2,1.4,.4,1)' },
    );
    this.chainE.style.setProperty('--c', cssColor(CHAIN.colors[tier]));
  }
  slipped() {
    const t = this.G.chain.tier;
    this.q.name.textContent = CHAIN.names[t];
    this.chainE.style.setProperty('--c', cssColor(CHAIN.colors[t]));
    this.chainE.animate(
      [0, -9, 8, -5, 3, 0].map(x => ({ transform: `translateX(${x}px)` })),
      { duration: 320 },
    );
  }
  /* it ran out: n links, worth this many tufts */
  ended(n, got) {
    if (!n) return this.chainE.classList.remove('on');
    this.q.n.textContent = n;
    this.q.name.textContent = 'links';
    this.q.paid.innerHTML = `+${got} ${icon('tuft')}`;
    this.chainE.classList.add('over');
    this.endT = 1.7;
  }
  flared() {
    this.hud.q.rally.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.45)' }, { transform: 'scale(1)' }],
      { duration: 460, easing: 'ease-out' },
    );
  }

  /* make room for the messages in the middle of the screen: notes and chain move down under them */
  room() {
    const { toastE, tipE, tipping } = this.hud,
      foot = e => e.getBoundingClientRect().bottom + 8,
      low = Math.max(
        toastE.children.length ? foot(toastE.lastChild) : 0,
        tipping ? tipE.offsetTop + tipE.offsetHeight + 8 : 0,
      );
    this.feedE.style.marginTop = this.chainE.style.marginTop = '';
    const over = low - this.feedE.offsetTop;
    if (low && over > 0) this.feedE.style.marginTop = this.chainE.style.marginTop = over + 'px';
  }

  /* ---------- notes ---------- */
  pic(name) {
    return ICON[name] || '';
  }
  /* key = what it is about, so that a new one updates the old one */
  note(key, html, o = {}) {
    let l = this.lines.find(q => q.key === key);
    if (!l) {
      l = { key, e: el('div', 'line'), sum: 0 };
      this.lines.push(l);
      this.feedE.append(l.e);
      while (this.lines.length > 5) this.lines.shift().e.remove();
    } else
      l.e.animate([{ transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 160 });
    l.t = o.time || SHOW;
    l.e.innerHTML = html(l);
    l.e.style.setProperty('--c', o.color || '');
    l.e.classList.toggle('good', !!o.good);
    return l;
  }
  /* something went into the purse */
  got(kind, n) {
    const s = this.G.save,
      have = kind === 'tuft' ? s.tufts : kind === 'moon' ? s.moon : s.fibers[kind];
    this.note(
      kind,
      l => {
        l.sum += n;
        return `${icon(kind)}<b>${have}</b><small>+${l.sum}</small>${kind === 'tuft' ? '' : `<span>${LOOT_NAMES[kind]}</span>`}`;
      },
      { color: cssColor(lootColor(kind)) },
    );
  }
  purse() {
    const l = this.lines.find(q => q.key === 'tuft');
    if (l) $(l.e, 'b').textContent = this.G.save.tufts;
  }

  update(dt) {
    const C = this.G.chain,
      E = this.chainE;
    if (this.endT > 0) {
      this.endT -= dt;
      if (this.endT <= 0 || C.n > 2) {
        this.endT = 0;
        E.classList.remove('over', 'on');
        this.q.name.textContent = CHAIN.names[C.tier];
      }
    } else {
      const on = C.n >= 3;
      if (on !== this.on) {
        this.on = on;
        E.classList.toggle('on', on);
        if (on) {
          this.q.name.textContent = CHAIN.names[C.tier];
          E.style.setProperty('--c', cssColor(CHAIN.colors[C.tier]));
        }
      }
      if (on) {
        this.q.fuse.style.transform = `scaleX(${clamp(C.t / C.hold)})`;
        if (C.bumped !== this.seen) {
          this.seen = C.bumped;
          this.q.n.textContent = C.n;
          this.q.n.animate([{ transform: 'scale(1.34)' }, { transform: 'scale(1)' }], {
            duration: 150,
            easing: 'ease-out',
          });
        }
      }
    }
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i];
      l.t -= dt;
      if (l.t < 0.3 && !l.go) {
        l.go = true;
        l.e.classList.add('go');
      } else if (l.t > 0.3 && l.go) {
        l.go = false;
        l.e.classList.remove('go');
      }
      if (l.t > 0) continue;
      l.e.remove();
      this.lines.splice(i, 1);
    }
  }
}
