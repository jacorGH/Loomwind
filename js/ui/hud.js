// HUD — what you see while playing: thread-wound health, hoops for your kin, the binding
// ring, floating numbers, speech and first-time tips.
import * as THREE from '../three.js';
import { ICON, icon } from './icons.js';
import { ELEMENTS, cssColor } from '../kin/elements.js';
import { elementOf, stageOf, GROWTH } from '../kin/genome.js';
import { MOVES, moveName } from '../game/moves.js';
import { COMPANION, BOSS, FIGHT } from '../config.js';
import { MiniMap, mapNode } from './map.js';
import { ArmyHud } from './armyhud.js';
import { Flow } from './flow.js';
import { input, pressable } from '../core/input.js';
import { settings } from '../core/save.js';
import { $, clamp, el, esc, dist2, wrap } from '../core/util.js';

const v = new THREE.Vector3();
const ADD_UP = 0.3; // hits this close together (in seconds) share one number
export class Hud {
  constructor(root, G, portraits) {
    this.G = G;
    this.root = root;
    this.P = portraits;
    G.hud = this;
    this.tipping = false;
    this.cards = [];
    this.floats = [];
    this.plates = [];
    root.innerHTML = `
<div class="hud" id="hud">
  <div class="vitals"><div class="spindle hp"><b></b><i></i><u></u></div><div class="row"><span class="lv"></span><span class="spools"></span></div></div>
  <button class="round menu-btn" aria-label="Menu">${ICON.menu}</button>
  <button class="round act ring-btn" aria-label="Ring menu">${ICON.ring}</button>
  <div class="goal"><span class="needle">${ICON.needle}</span><span class="txt"></span></div>
  <div class="boss" hidden><span>Selvedge, Warden of the Hem</span><div class="spindle foe"><b></b><i></i><u></u></div><em></em></div>
  <div class="stick"><i></i></div>
  <div class="pad">
    <button class="round act atk" aria-label="Attack">${ICON.staff}</button>
    <button class="round act dodge" aria-label="Dodge">${ICON.dodge}<span class="pips"></span></button>
    <button class="round act bind" aria-label="Bind">${ICON.thread}<span class="count"></span></button>
    <div class="hoops"></div>
  </div>
  <button class="round act rally" aria-label="Rally your skein">${ICON.horn}<i class="flare-ring"></i></button>
  <button class="use" hidden></button>
  <div class="ring" hidden><svg viewBox="0 0 120 120"><circle class="bk" cx="60" cy="60" r="50"/><circle class="g" cx="60" cy="60" r="50"/><circle class="t" cx="60" cy="60" r="40"/></svg><span></span></div>
</div>
<div class="world" id="world"></div>
<div class="place"></div><div class="hint"></div><div class="tip" hidden></div><div class="toasts"></div>
<div class="bars"><i></i><i></i></div>
<div class="speech" hidden><div class="cloth"><h3></h3><p></p><span class="more">${ICON.needle}</span></div></div>
<div class="curtain"><span></span></div><div class="pain"></div>`;
    const h = (this.h = $(root, '#hud'));
    const corner = mapNode();
    corner.setAttribute('aria-label', 'Open the map');
    corner.onclick = () => this.onMap?.();
    h.append(corner);
    this.map = new MiniMap(corner, G);
    this.w = $(root, '#world');
    this.q = {
      hp: $(h, '.hp i'),
      hpG: $(h, '.hp b'),
      lv: $(h, '.lv'),
      sp: $(h, '.spools'),
      goal: $(h, '.goal'),
      txt: $(h, '.goal .txt'),
      needle: $(h, '.needle'),
      hoops: $(h, '.hoops'),
      use: $(h, '.use'),
      ring: $(h, '.ring'),
      stick: $(h, '.stick'),
      nub: $(h, '.stick i'),
      pips: $(h, '.pips'),
      count: $(h, '.count'),
      bind: $(h, '.bind'),
      rally: $(h, '.rally'),
      atk: $(h, '.atk'),
      dodge: $(h, '.dodge'),
      boss: $(h, '.boss'),
      bi: $(h, '.boss i'),
      bb: $(h, '.boss b'),
      bw: $(h, '.boss em'),
      g: $(h, '.ring .g'),
      t: $(h, '.ring .t'),
      rt: $(h, '.ring span'),
    };
    this.speech = $(root, '.speech');
    this.placeE = $(root, '.place');
    this.hintE = $(root, '.hint');
    this.tipE = $(root, '.tip');
    this.toastE = $(root, '.toasts');
    this.barsE = $(root, '.bars');
    this.curtainE = $(root, '.curtain');
    this.painE = $(root, '.pain');
    pressable(
      this.q.atk,
      () => {
        if (G.army) return G.army.press();
        G.player.held = true;
        G.player.attack();
      },
      () => {
        G.army?.release();
        G.player.held = false;
      },
    );
    pressable(this.q.dodge, () => G.player.dodge());
    pressable(
      this.q.bind,
      () => {
        if (G.army) return G.army.horn(true);
        input.bind = true;
        G.bind.press();
      },
      () => {
        G.army?.horn(false);
        input.bind = false;
        G.bind.release();
      },
    );
    pressable(this.q.rally, () => G.rally());
    // These two open panels, so they wait for a full click. Acting on touch-down would let the
    // end of the same tap press whatever just appeared under the finger.
    this.q.use.onclick = () => {
      const n = G.near;
      if (n && !G.frozen) {
        G.audio.play('tap');
        n.do();
      }
    };
    this.menuE = $(h, '.menu-btn');
    this.menuE.onclick = () => this.onMenu?.();
    $(h, '.ring-btn').onclick = () => this.onRing?.();
    input.on('ring', way => this.onRing?.(way));
    input.on('attack', () => (G.army ? G.army.throwOne() : G.player.attack()));
    input.on('dodge', () => G.player.dodge());
    input.on('bind', d => (G.army ? G.army.horn(d) : d ? G.bind.press() : G.bind.release()));
    input.on('rally', () => (G.army && G.chain.flare < 1 ? G.army.charge() : G.rally()));
    input.on('next', () => G.nextFoe());
    input.on('interact', () => {
      if (G.near && !G.frozen) G.near.do();
    });
    input.on('menu', () => this.onMenu?.());
    for (let i = 0; i < 4; i++) input.on('kin' + i, () => G.callKin(i));
    input.on('tap', (x, y) => {
      if (!G.frozen) G.tapAt(x, y);
    });
    for (let i = 0; i < 7; i++) {
      const p = el(
        'div',
        'plate',
        `<span class="n"></span><div class="spindle foe"><b></b><i></i></div><em></em><u></u>`,
      );
      p.hidden = true;
      this.w.append(p);
      this.plates.push({
        p,
        n: $(p, '.n'),
        i: $(p, 'i:not(.ic)'),
        b: $(p, 'b'),
        e: $(p, 'em'),
        m: $(p, 'u'),
        ghost: 1,
        f: null,
        key: '',
      });
    }
    this.pool = Array.from({ length: 34 }, () => {
      const e = el('div', 'num');
      this.w.append(e);
      return { e, t: 9, life: 0 };
    });
    this.flow = new Flow(this, G);
    this.fi = 0;
    this.ghost = 1;
    this.bg = 1;
    this.applySettings();
  }
  applySettings() {
    const s = document.documentElement.style;
    s.setProperty('--bs', settings.buttonSize);
    s.setProperty('--bo', settings.buttonOpacity);
    document.body.classList.toggle('left', settings.leftHanded);
    this.map.node.hidden = !settings.miniMap;
    this.root.classList.toggle('mapless', !settings.miniMap);
    this.map.t = 0;
  }
  show(on) {
    this.h.classList.toggle('off', !on);
    this.w.hidden = !on;
    this.root.classList.toggle('quiet', !on);
    if (!on) this.peek(null);
  }

  /* ---------- Giants mode borrows the buttons ---------- */
  enterArmy(A) {
    this.army = new ArmyHud(this, A, this.app);
    this.icon = icon;
  }
  leaveArmy() {
    this.army?.leave();
    this.army = null;
  }

  /* ---------- steady state ---------- */
  refresh() {
    const G = this.G;
    if (this.army) return;
    this.q.lv.textContent = `Level ${G.save.level}`;
    let s = '';
    for (let i = 0; i < G.maxSpools; i++) s += `<i class="${i < G.save.spools ? '' : 'no'}"></i>`;
    this.q.sp.innerHTML = s;
    this.q.count.textContent = G.save.spools;
    this.q.bind.classList.toggle('empty', G.save.spools <= 0);
  }
  objective(flash) {
    this.q.txt.textContent = this.G.goalText();
    if (flash) {
      this.q.goal.classList.remove('new');
      void this.q.goal.offsetWidth;
      this.q.goal.classList.add('new');
    }
  }
  skein() {
    if (this.army) return this.army.squads();
    // one hoop per following kin
    const G = this.G,
      H = this.q.hoops;
    const key = G.skein.map(c => c.kin.id + c.stage + G.slots).join();
    if (key === this.hk) {
      this.hoopLv();
      return;
    }
    this.hk = key;
    H.innerHTML = '';
    this.hoops = [];
    for (let i = 0; i < G.skein.length; i++) {
      const c = G.skein[i],
        E = ELEMENTS[c.element],
        b = el(
          'button',
          'hoop',
          `<img alt="" draggable="false" src="${this.P.of(c.kin)}"><span class="cool"></span><span class="el" style="--c:${cssColor(E.color)}">${ICON[c.element]}</span><span class="secs"></span>`,
        );
      b.setAttribute('aria-label', `${c.kin.name}: ${moveName(c.element, c.kin.gene.move)}`);
      b.style.setProperty('--c', cssColor(E.color));
      H.append(b);
      let hold = null;
      pressable(
        b,
        () => {
          hold = setTimeout(() => {
            hold = null;
            this.peek(c.kin);
          }, 480);
        },
        e => {
          if (hold) {
            clearTimeout(hold);
            hold = null;
            if (e.type === 'pointerup') G.callKin(i);
          } else this.peek(null);
        },
      );
      this.hoops.push({ b, c, cool: $(b, '.cool'), secs: $(b, '.secs'), last: '' });
    }
    H.className = 'hoops n' + G.skein.length;
    this.hoopLv();
  }
  hoopLv() {}
  /* press and hold a hoop for a closer look */
  peek(kin) {
    if (!kin) {
      this.peekE?.remove();
      this.peekE = null;
      return;
    }
    this.peek(null);
    const E = ELEMENTS[elementOf(kin)],
      g = kin.gene;
    this.peekE = el(
      'div',
      'peek cloth',
      `<img src="${this.P.of(kin)}" alt=""><h3>${esc(kin.name)}</h3><p class="sub" style="--c:${cssColor(E.color)}">${icon(elementOf(kin))} ${E.name}, level ${kin.level} ${GROWTH.stageNames[stageOf(kin.level) - 1].toLowerCase()}</p><p><b>${moveName(elementOf(kin), g.move)}</b>${g.echo ? ` then <b>${MOVES[g.echo].name}</b>` : ''}<br>${MOVES[g.move].text}</p>`,
    );
    this.root.append(this.peekE);
  }

  update(dt) {
    const G = this.G,
      P = G.player,
      Q = this.q,
      hp = clamp(P.hp / P.maxHp);
    if (hp !== this.lh) {
      this.lh = hp;
      Q.hp.style.transform = `scaleX(${hp})`;
      Q.hp.parentNode.classList.toggle('low', hp < 0.3);
    }
    this.ghost += (hp - this.ghost) * Math.min(1, dt * (this.ghost > hp ? 3 : 20));
    Q.hpG.style.transform = `scaleX(${this.ghost})`;
    if (G.save.spools !== this.lsp || G.save.level !== this.llv || G.maxSpools !== this.lmx) {
      this.lsp = G.save.spools;
      this.lmx = G.maxSpools;
      this.llv = G.save.level;
      this.refresh();
    }
    const rolls = P.maxCharges * 10 + P.charges;
    if (rolls !== this.rolls) {
      this.rolls = rolls;
      let s = '';
      for (let i = 0; i < P.maxCharges; i++) s += `<i class="${P.charges > i ? 'on' : ''}"></i>`;
      Q.pips.innerHTML = s;
    }
    // which way to go
    const at = G.goalAt();
    if (at) {
      const dx = at[0] - P.pos.x,
        dz = at[1] - P.pos.z;
      Q.needle.style.transform = `rotate(${-wrap(Math.atan2(dx, dz) - G.cam.yaw)}rad)`;
      Q.needle.hidden = Math.hypot(dx, dz) < 3;
    } else Q.needle.hidden = true;
    Q.goal.classList.toggle('dim', G.fighting);
    // hoops
    for (const h of (!this.army && this.hoops) || []) {
      const c = h.c,
        cd = clamp(c.cd / c.cooldown),
        life = c.away ? 0 : clamp(c.hp / c.maxHp),
        s = `${Math.round(cd * 90)}|${Math.round(life * 60)}|${c.away > 0 ? Math.ceil(c.away) : 0}`;
      if (s === h.last) continue;
      h.last = s;
      h.b.style.setProperty('--life', life);
      h.cool.style.setProperty('--cd', c.away ? 1 : cd);
      h.b.classList.toggle('ready', c.ready);
      h.b.classList.toggle('away', !!c.away);
      h.secs.textContent = c.away ? '' : cd > 0 ? Math.ceil(c.cd) : '';
    }
    const r = clamp(G.rallyT / COMPANION.rally.cooldown);
    const full = G.chain.flare >= 1;
    Q.rally.style.setProperty('--cd', r);
    if (G.chain.flare !== this.lfl) {
      this.lfl = G.chain.flare;
      Q.rally.style.setProperty('--fl', this.lfl);
    }
    Q.rally.hidden = G.army ? !G.army.freed : !G.skein.length || G.quest < 3;
    Q.rally.classList.toggle('flared', full);
    Q.rally.classList.toggle('cooling', r > 0 && !full && !G.army);
    this.flow.update(dt);
    if ((this.newsT = (this.newsT || 0) - dt) < 0) {
      this.newsT = 1.5;
      this.menuE.classList.toggle('news', this.news?.() || false);
    }
    const cand = !this.army && (G.fighting || G.bind.on) ? G.bind.candidate() : null;
    if (!this.army)
      Q.bind.classList.toggle('glow', !!cand && (cand.dazed > 0 || cand.hp / cand.maxHp < 0.4));
    Q.bind.hidden = !this.army && G.quest < 3 && !G.save.stats.bound;
    if (this.army) this.army.update(dt);
    else Q.hoops.hidden = !G.skein.length;
    // context button
    const n = G.near;
    if (n !== this.ln) {
      if (n?.text !== this.ln?.text || !n) {
        Q.use.hidden = !n;
        if (n) Q.use.innerHTML = ICON[n.icon] + `<span>${n.text}</span>`;
      }
      this.ln = n;
    }
    // stick
    const st = input.stick;
    if (st.on) {
      Q.stick.classList.add('on');
      Q.stick.style.transform = `translate(${st.x}px,${st.y}px)`;
      Q.nub.style.transform = `translate(${st.dx}px,${st.dy}px)`;
    } else if (this.wasStick) {
      Q.stick.classList.remove('on');
      Q.stick.style.transform = '';
      Q.nub.style.transform = '';
    }
    this.wasStick = st.on;
    this.map.update(dt);
    this.updateRing();
    this.updatePlates(dt);
    this.updateFloats(dt);
    const B = G.king || (G.bossFight && G.boss);
    if (B && !this.army) {
      const b = clamp(B.hp / B.maxHp);
      Q.bi.style.transform = `scaleX(${b})`;
      this.bg += (b - this.bg) * Math.min(1, dt * 3);
      Q.bb.style.transform = `scaleX(${this.bg})`;
      Q.bw.style.transform = `scaleX(${B.dazed > 0 ? B.dazed / (B.isBoss ? BOSS.dazeTime : FIGHT.dazeTime) : clamp(B.will / B.willMax)})`;
      Q.bw.classList.toggle('dazed', B.dazed > 0);
    }
    if (this.cards.length && !this.cardE && !this.busyFight) this.nextCard();
    if (this.hintT > 0 && (this.hintT -= dt) <= 0) this.hintE.classList.remove('on');
    if (this.placeT > 0 && (this.placeT -= dt) <= 0) this.placeE.classList.remove('on');
    if (this.tipping && !this.cardE) {
      this.tipT -= dt;
      if (G.frozen) this.tipT = Math.min(this.tipT, 0);
      if (this.tipT <= 0) {
        this.tipping = false;
        this.tipE.classList.remove('on');
        this.toastE.style.marginTop = '';
        this.flow.room();
      }
    }
  }
  project(p, o) {
    v.copy(p).project(this.G.camera);
    o.x = (v.x * 0.5 + 0.5) * innerWidth;
    o.y = (-v.y * 0.5 + 0.5) * innerHeight;
    return v.z < 1 && v.z > -1;
  }
  updateRing() {
    const B = this.G.bind,
      R = this.q.ring;
    if (R.hidden === B.on) R.hidden = !B.on;
    if (!B.on || !B.tg) return;
    const o = {},
      c = B.tg.center(v).clone();
    this.project(c, o);
    R.style.transform = `translate(${o.x}px,${o.y}px) translate(-50%,-50%)`;
    this.q.g.style.strokeDashoffset = 314.2 * (1 - B.g);
    this.q.t.style.strokeDashoffset = 251.3 * (1 - B.tension);
    const ease = B.phase !== 'calm' && !(B.tg.dazed > 0);
    R.classList.toggle('ease', ease);
    R.classList.toggle('tight', B.tension > 0.55);
    const s =
      B.tg.dazed > 0 && !B.tg.isBoss ? 'Wind!' : ease ? 'Ease off' : B.holding ? 'Winding' : 'Hold';
    if (s !== this.rs) {
      this.rs = s;
      this.q.rt.textContent = s;
    }
  }
  updatePlates(dt) {
    const G = this.G,
      L = [];
    for (const w of G.army ? [...G.wilds, ...G.army.busyKnots()] : G.wilds)
      if (w.alive && !w.king && (w.angry || w === G.lock || w.hp < w.maxHp) && w.appear > 0.4)
        L.push([dist2(w.pos, G.player.pos) - (w === G.lock ? 50 : 0), w]);
    L.sort((a, b) => a[0] - b[0]);
    const want = L.slice(0, this.plates.length).map(x => x[1]);
    for (const p of this.plates)
      if (p.f && !want.includes(p.f)) {
        p.f = null;
        p.p.hidden = true;
      }
    for (const f of want)
      if (!this.plates.some(p => p.f === f)) {
        const p = this.plates.find(q => !q.f);
        if (p) {
          p.f = f;
          p.ghost = f.hp / f.maxHp;
          p.key = '';
          p.p.hidden = false;
          const E = ELEMENTS[f.element];
          p.p.classList.toggle('small', !!f.isKnot); // a giant's knots only need their bar
          p.n.innerHTML = `<i class="ic" style="color:${cssColor(E.color)}">${ICON[f.element]}</i>${f.elite ? `${f.title} ` : ''}${f.kin.level}`;
          p.p.classList.toggle('crowned', !!f.elite);
        }
      }
    const o = {};
    for (const p of this.plates) {
      const f = p.f;
      if (!f) continue;
      v.set(f.pos.x, f.pos.y + f.height + 0.42, f.pos.z);
      const on = this.project(v.clone(), o);
      p.p.style.opacity = on ? 1 : 0;
      p.p.style.transform = `translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px) translate(-50%,-100%)`;
      const k = f.hp / f.maxHp;
      p.i.style.transform = `scaleX(${clamp(k)})`;
      p.ghost += (k - p.ghost) * Math.min(1, dt * 3);
      p.b.style.transform = `scaleX(${clamp(p.ghost)})`;
      p.e.style.transform = `scaleX(${f.dazed > 0 ? f.dazed / 5 : clamp(f.will / f.willMax)})`;
      const key = (f.dazed > 0 ? 'd' : '') + (f === G.lock ? 'l' : '') + (f.mark?.el || '');
      if (key !== p.key) {
        p.key = key;
        p.p.classList.toggle('dazed', f.dazed > 0);
        p.p.classList.toggle('locked', f === G.lock);
        p.m.innerHTML = f.mark ? ICON[f.mark.el] : '';
        if (f.mark) p.m.style.color = cssColor(ELEMENTS[f.mark.el].color);
      }
    }
  }

  /* ---------- floating words and numbers ---------- */
  float(html, p, cls, life, rise, color) {
    const f = this.pool[(this.fi = (this.fi + 1) % this.pool.length)];
    f.e.className = 'num ' + cls;
    f.e.innerHTML = html;
    f.e.style.color = color || '';
    Object.assign(f, {
      say: false,
      who: null,
      lift: 0,
      p: p.clone ? p.clone() : new THREE.Vector3(p.x, p.y, p.z),
      t: 0,
      life,
      rise,
      dx: (Math.random() - 0.5) * 34,
      cls,
    });
    f.e.style.opacity = 1;
  }
  /* quick hits on the same body add up in one growing number, so a busy fight stays readable */
  number(n, p, kind, color, who) {
    const tint = kind === 'ours' ? '' : cssColor(color === 0xffffff ? 0xfff6e2 : color),
      last = this.pool.find(f => f.who === who && f.t < Math.min(f.life, ADD_UP));
    if (who && last && kind !== 'crit') {
      last.sum += n;
      last.t = 0.05; // a small bounce for every hit
      last.p.copy(p);
      last.e.textContent = last.sum;
      last.e.style.color = tint;
      return;
    }
    this.float(n, p, 'dmg ' + kind, kind === 'chip' ? 0.55 : 0.8, 46, tint);
    Object.assign(this.pool[this.fi], { who, sum: n });
  }
  /* words that arrive together stack upwards instead of covering each other */
  shout(text, p, color, big) {
    // the same word again within a moment only counts up
    const twin = this.pool.find(f => f.say === text && f.t < Math.min(f.life, 0.4));
    if (twin && text !== '!') {
      twin.times = (twin.times || 1) + 1;
      twin.t = 0.04;
      twin.e.textContent = `${text} \u00d7${twin.times}`;
      twin.wide = twin.e.offsetWidth / 2 + 10;
      return;
    }
    const at = {},
      other = {};
    this.project(p, at);
    let lift = 0;
    for (let i = 0, again = true; again && i < 8; i++) {
      again = false;
      for (const f of this.pool) {
        if (!f.say || f.t >= Math.min(f.life, 0.9)) continue;
        this.project(f.p, other);
        const y = other.y + f.lift - at.y,
          room = big || f.big ? 37 : 29;
        if (Math.abs(other.x - at.x) > 150 || Math.abs(y - lift) >= room) continue;
        lift = y - room;
        again = true;
      }
    }
    this.float(text, p, 'shout' + (big ? ' big' : ''), big ? 1.35 : 1.05, 26, color);
    const f = this.pool[this.fi];
    Object.assign(f, { dx: 0, say: text, times: 1, big, lift, wide: f.e.offsetWidth / 2 + 10 });
  }
  xp(n, p) {
    if (p) this.float(`+${n}`, p, 'xpn', 1.1, 60);
  }
  updateFloats(dt) {
    const o = {};
    for (const f of this.pool) {
      if (f.t >= f.life) {
        if (f.e.style.opacity !== '0') f.e.style.opacity = 0;
        continue;
      }
      f.t += dt;
      const k = f.t / f.life,
        on = this.project(f.p, o),
        pop = k < 0.12 ? 0.6 + (k / 0.12) * 0.65 : 1.25 - Math.min(1, (k - 0.12) / 0.12) * 0.25,
        e = 1 - (1 - k) ** 2;
      if (f.say) o.x = clamp(o.x, f.wide, innerWidth - f.wide); // words never run off the screen
      f.e.style.opacity = on ? clamp((1 - k) * 3) : 0;
      f.e.style.transform = `translate(${(o.x + f.dx * e).toFixed(1)}px,${(o.y + f.lift - f.rise * e).toFixed(1)}px) translate(-50%,-50%) scale(${pop.toFixed(3)})`;
    }
  }

  /* ---------- messages ---------- */
  toast(t, ic) {
    const e = el('div', 'toast', (ic ? icon(ic) : '') + `<span>${esc(t)}</span>`);
    this.toastE.append(e);
    while (this.toastE.children.length > 3) this.toastE.firstChild.remove();
    this.flow.room();
    setTimeout(() => e.classList.add('go'), 2800);
    setTimeout(() => {
      e.remove();
      this.flow.room();
    }, 3200);
  }
  hint(t) {
    this.hintE.textContent = t;
    this.hintE.classList.add('on');
    this.hintT = 2.2;
  }
  tip(t) {
    this.tipE.hidden = false;
    this.tipE.textContent = t;
    void this.tipE.offsetWidth;
    this.tipE.classList.add('on');
    // other notices move down, out of the way of a tall one
    const E = this.toastE;
    E.style.marginTop = '';
    const over = this.tipE.offsetTop + this.tipE.offsetHeight + 8 - E.offsetTop;
    if (over > 0) E.style.marginTop = over + 'px';
    this.tipping = true;
    this.tipT = 3.2 + t.length * 0.05;
    this.flow.room();
    this.G.audio.play('open', { v: 0.5 });
  }
  /* wipe every message, for a change of scene */
  wipe() {
    this.tipping = false;
    this.tipE.classList.remove('on');
    this.toastE.style.marginTop = '';
    this.hintE.classList.remove('on');
    this.placeE.classList.remove('on');
    this.toastE.innerHTML = '';
    this.clearCards();
  }
  place(n) {
    this.placeE.textContent = n;
    this.placeE.classList.remove('on');
    void this.placeE.offsetWidth;
    this.placeE.classList.add('on');
    this.placeT = 2.6;
  }
  hurt() {
    this.painE.classList.remove('on');
    void this.painE.offsetWidth;
    this.painE.classList.add('on');
  }
  bossBar(on, name = 'Selvedge, Warden of the Hem') {
    this.q.boss.hidden = !on;
    if (on && !this.army) $(this.q.boss, 'span').textContent = name;
    this.bg = 1;
    this.h.classList.toggle('bossy', on);
  }
  /* the same bar as a burning fuse: how much time is left */
  fuse(k) {
    this.q.bi.style.transform = this.q.bb.style.transform = `scaleX(${k})`;
    this.q.bw.style.transform = 'scaleX(0)';
  }
  cinema(on) {
    this.barsE.classList.toggle('on', on);
    this.h.classList.toggle('cine', on);
  }
  async curtain(mid, text = '') {
    const c = this.curtainE;
    $(c, 'span').textContent = text;
    c.classList.add('on');
    await new Promise(r => setTimeout(r, 480));
    await mid?.();
    await new Promise(r => setTimeout(r, text ? 1300 : 280));
    c.classList.remove('on');
  }

  /* ---------- cards ----------
     A new kin, or one that has grown. Shown one at a time, and tips wait until they are gone. */
  caught(kin, joined) {
    const id = elementOf(kin),
      E = ELEMENTS[id];
    this.card(`<img src="${this.P.of(kin)}" alt="">
      <div>
        <h3>${esc(kin.name)} remembers itself</h3>
        <p class="sub" style="--c:${cssColor(E.color)}">${icon(id)} ${E.name}, level ${kin.level}</p>
        <p>${joined ? 'It joins your skein.' : 'Your skein is full, so it waits at the Loom.'}</p>
      </div>`);
  }
  grew(kin, stage) {
    const text =
      stage === 2
        ? 'Grown now: bigger, stronger, with new features of its own.'
        : 'An elder: its full shape at last, and its move at its strongest.';
    this.card(`<img src="${this.P.get(kin.gene, stage)}" alt="">
      <div><h3>${esc(kin.name)} has grown</h3><p>${text}</p></div>`);
    this.skein();
  }
  /* something to keep: a charm, a building, a gift. name and text are plain words */
  prize(ic, name, text, note = '') {
    this.card(`<span class="medal">${icon(ic)}</span>
      <div><h3>${esc(name)}</h3><p>${esc(text)}</p>${note ? `<p class="sub">${esc(note)}</p>` : ''}</div>`);
  }
  card(html) {
    this.cards.push(html);
    if (!this.cardE && !this.busyFight) this.nextCard();
  }
  /* a card would cover the health of whatever you are up against, so it waits until that is over */
  get busyFight() {
    return this.G.bossFight || !!this.G.king;
  }
  nextCard() {
    const html = this.cards.shift();
    this.root.classList.toggle('carded', !!html);
    this.cardE = html ? el('div', 'caught cloth', html) : null;
    if (!html) return;
    const e = this.cardE;
    let going = false;
    const off = () => {
      if (going || this.cardE !== e) return;
      going = true;
      e.classList.add('go');
      setTimeout(() => {
        e.remove();
        if (this.cardE === e) this.nextCard();
      }, 300);
    };
    e.addEventListener('pointerdown', off);
    setTimeout(off, this.cards.length ? 2600 : 4200); // quicker when more are waiting
    this.root.append(e);
  }
  clearCards() {
    this.cards = [];
    this.cardE?.remove();
    this.cardE = null;
    this.root.classList.remove('carded');
  }

  /* ---------- speech ---------- */
  async say(name, lines, npc) {
    const S = this.speech,
      p = $(S, 'p'),
      G = this.G;
    $(S, 'h3').textContent = name;
    S.hidden = false;
    this.h.classList.add('cine');
    if (npc?.group) {
      const a = npc.group.position,
        b = G.player.pos,
        dx = b.x - a.x,
        dz = b.z - a.z,
        L = Math.hypot(dx, dz) || 1,
        ux = dx / L,
        uz = dz / L;
      let nx = -uz,
        nz = ux;
      if (nx * (G.camera.position.x - a.x) + nz * (G.camera.position.z - a.z) < 0) {
        nx = -nx;
        nz = -nz;
      }
      const tall = innerHeight > innerWidth,
        D = Math.max(L, 1.6) + 1.7;
      G.cam.shot = {
        t: 0,
        in: 0.8,
        from: new THREE.Vector3(a.x + ux * D + nx * 1.5, a.y + 1.75, a.z + uz * D + nz * 1.5),
        at: new THREE.Vector3(
          a.x + ux * 0.25 + nx * (tall ? 0.05 : 0.5),
          a.y + (tall ? 0.62 : 0.85),
          a.z + uz * 0.25 + nz * (tall ? 0.05 : 0.5),
        ),
      };
    }
    for (const line of lines) {
      npc?.rig?.play?.('talk', 0.4 + line.length * 0.028);
      p.textContent = '';
      S.classList.remove('done');
      await new Promise(res => {
        let i = 0,
          done = false;
        const fin = () => {
          done = true;
          p.textContent = line;
          S.classList.add('done');
          clearInterval(iv);
        };
        const iv = setInterval(() => {
          i += 2;
          p.textContent = line.slice(0, i);
          if (i % 6 === 0) G.audio.play('talk', { v: 0.6 });
          if (i >= line.length) fin();
        }, 26);
        this.skipLine = () => {
          if (!done) fin();
          else {
            this.skipLine = null;
            G.audio.play('tap');
            res();
          }
        };
      });
    }
    S.hidden = true;
    if (npc?.group) G.cam.shot = null;
    if (!this.barsE.classList.contains('on')) this.h.classList.remove('cine');
  }
}
