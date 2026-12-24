// AUDIO — every sound is made on the phone, nothing is downloaded. Effects, music that
// leans in when there is danger, and a cry for each kin worked out from its genome.
import { settings } from './save.js';
import { clamp, rand } from './util.js';

const N = m => 440 * Math.pow(2, (m - 69) / 12);
/* the root note and five-note scale of every place */
const SCALES = {
  hub: [50, [0, 2, 4, 7, 9]],
  first: [50, [0, 2, 3, 7, 9]],
  ember: [48, [0, 1, 5, 7, 8]],
  tide: [53, [0, 2, 4, 7, 11]],
  gale: [55, [0, 2, 5, 7, 9]],
  stone: [46, [0, 3, 5, 7, 10]],
  gate: [48, [0, 3, 5, 7, 10]],
  hem: [45, [0, 2, 3, 7, 8]],
};
export class Audio {
  constructor() {
    // a sound that goes wrong must never stop the game
    for (const name of ['play', 'cry', 'loop', 'tick']) {
      const run = this[name].bind(this);
      this[name] = (...a) => {
        try {
          run(...a);
        } catch (e) {
          console.warn('sound:', name, name === 'tick' ? '' : a[0], e.message);
        }
      };
    }
    this.ctx = null;
    this.ear = { x: 0, z: 0, yaw: 0 };
    this.loops = {};
    this.last = {};
    this.mode = 'calm';
    this.zone = 'hub';
    this.heat = 0;
    this.next = 0;
    this.step = 0;
    this.bar = 0;
    this.musicOn = false;
    this.chain = 0; // set by the game: which step your chain is on
  }
  /* must be called from a tap: phones keep sound locked until then */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC({ latencyHint: 'interactive' }));
    const out = (this.out = c.createDynamicsCompressor());
    out.threshold.value = -14;
    out.ratio.value = 5;
    out.attack.value = 0.004;
    out.release.value = 0.16;
    const master = (this.master = c.createGain());
    master.connect(out);
    out.connect(c.destination);
    this.sfx = c.createGain();
    this.mus = c.createGain();
    this.sfx.connect(master);
    this.mus.connect(master);
    this.volumes();
    const n = c.sampleRate,
      nb = (this.noiseB = c.createBuffer(1, n * 2, n)),
      d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ib = c.createBuffer(2, n * 1.7, n);
    for (let ch = 0; ch < 2; ch++) {
      const q = ib.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < q.length; i++) {
        const t = i / q.length;
        lp += (Math.random() * 2 - 1 - lp) * (0.55 - 0.42 * t);
        q[i] = lp * Math.pow(1 - t, 2.6) * (i < n * 0.012 ? i / (n * 0.012) : 1);
      }
    }
    const rev = (this.rev = c.createConvolver());
    rev.buffer = ib;
    const rg = c.createGain();
    rg.gain.value = 0.75;
    rev.connect(rg);
    rg.connect(master);
    this.wetS = c.createGain();
    this.wetS.gain.value = 0.16;
    this.sfx.connect(this.wetS);
    this.wetS.connect(rev);
    this.wetM = c.createGain();
    this.wetM.gain.value = 0.34;
    this.mus.connect(this.wetM);
    this.wetM.connect(rev);
    this.pluckB = this.string(220, 2.2, 0.996, 0.5);
    this.kalB = this.kalimba(440, 1.3);
    this.next = c.currentTime + 0.2;
    this.musicOn = true;
    c.resume().catch(() => {});
  }
  volumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfx.gain.setTargetAtTime(settings.sound * 1.4, t, 0.03);
    this.mus.gain.setTargetAtTime(settings.music * 1.0, t, 0.08);
  }
  hush() {
    this.ctx?.suspend().catch(() => {});
  }
  wake() {
    if (this.ctx) {
      this.ctx.resume().catch(() => {});
      this.next = Math.max(this.next, this.ctx.currentTime + 0.1);
    }
  }
  string(f, len, damp, bright) {
    const c = this.ctx,
      n = c.sampleRate,
      b = c.createBuffer(1, n * len, n),
      d = b.getChannelData(0),
      P = Math.round(n / f),
      ring = new Float32Array(P);
    let lp = 0;
    for (let i = 0; i < P; i++) {
      lp += (Math.random() * 2 - 1 - lp) * bright;
      ring[i] = lp;
    }
    let k = 0;
    for (let i = 0; i < d.length; i++) {
      const a = ring[k],
        j = (k + 1) % P;
      ring[k] = (a * 0.5 + ring[j] * 0.5) * damp;
      d[i] = a * 1.6;
      k = j;
    }
    return b;
  }
  kalimba(f, len) {
    const c = this.ctx,
      n = c.sampleRate,
      b = c.createBuffer(1, n * len, n),
      d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      const t = i / n;
      d[i] =
        Math.sin(6.2832 * f * t) * Math.exp(-t * 4.2) * 0.7 +
        Math.sin(6.2832 * f * 2.76 * t) * Math.exp(-t * 13) * 0.22 +
        Math.sin(6.2832 * f * 5.4 * t) * Math.exp(-t * 32) * 0.12;
    }
    return b;
  }

  /* where a sound sits: quieter and to the side when it is far away */
  spot(at, v) {
    const c = this.ctx,
      g = c.createGain();
    let vol = v,
      pan = 0;
    if (at) {
      const dx = at.x - this.ear.x,
        dz = at.z - this.ear.z,
        d = Math.hypot(dx, dz);
      vol *= 1 / (1 + Math.max(0, d - 4) * 0.13);
      if (d > 34) vol = 0;
      pan = clamp((dx * -Math.cos(this.ear.yaw) + dz * Math.sin(this.ear.yaw)) / 12, -0.75, 0.75);
    }
    g.gain.value = vol;
    if (c.createStereoPanner && pan) {
      const p = c.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      p.connect(this.sfx);
    } else g.connect(this.sfx);
    return vol > 0.01 ? g : null;
  }
  tone(o, dest) {
    const c = this.ctx,
      t = c.currentTime + (o.at || 0),
      s = c.createOscillator(),
      g = c.createGain();
    s.type = o.type || 'sine';
    s.frequency.setValueAtTime(o.f, t);
    if (o.f2) s.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + o.t * (o.bend || 1));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.v, t + (o.a || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.t);
    let n = s;
    if (o.lp) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lp;
      n.connect(f);
      n = f;
    }
    n.connect(g);
    g.connect(dest);
    s.start(t);
    s.stop(t + o.t + 0.03);
  }
  noise(o, dest) {
    const c = this.ctx,
      t = c.currentTime + (o.at || 0),
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.noiseB;
    s.loop = true;
    f.type = o.type || 'bandpass';
    f.frequency.setValueAtTime(o.f, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.t);
    f.Q.value = o.q ?? 1;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.v, t + (o.a || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.t);
    s.connect(f);
    f.connect(g);
    g.connect(dest);
    s.start(t, Math.random());
    s.stop(t + o.t + 0.03);
  }

  /* note i of the scale of the place you are in, so that rewards always fit the music */
  note(i, up = 0) {
    const [root, sc] = SCALES[this.zone] || SCALES.first;
    i = Math.round(i);
    return N(root + 24 + 12 * (up + Math.floor(i / 5)) + sc[((i % 5) + 5) % 5]);
  }

  play(name, o = {}) {
    if (!this.ctx || this.ctx.state !== 'running' || settings.sound <= 0) return;
    const now = this.ctx.currentTime,
      gap = name === 'step' ? 0.1 : 0.035;
    if (now - (this.last[name] || 0) < gap) return;
    this.last[name] = now;
    const d = this.spot(o.at, o.v ?? 1);
    if (!d) return;
    const T = x => this.tone(x, d),
      Z = x => this.noise(x, d),
      r = rand(0.94, 1.06);
    switch (name) {
      // ---------- the chain and what it earns you
      case 'pick': {
        const f = this.note(o.n || 0, 1);
        T({ f, t: 0.16, v: 0.075, type: 'triangle' });
        T({ f: f * 2.01, t: 0.1, v: 0.03 });
        break;
      }
      case 'chain':
        for (let i = 0; i < 2 + o.n; i++)
          T({ f: this.note(o.n + i * 2, 1), t: 0.32, v: 0.1, type: 'triangle', at: i * 0.055 });
        Z({ f: 1800, f2: 5200, t: 0.26, v: 0.1, q: 0.7 });
        break;
      case 'bank':
        for (let i = 0; i < (o.n || 4); i++)
          T({ f: this.note(i, 1), t: 0.2, v: 0.085, type: 'triangle', at: i * 0.045 });
        T({ f: this.note(o.n || 4, 1), t: 0.7, v: 0.1, at: (o.n || 4) * 0.045 });
        break;
      case 'flare':
        for (const [i, t] of [0, 2, 4, 5].entries())
          T({ f: this.note(t, 1), t: 0.9, v: 0.1, type: 'triangle', at: i * 0.07 });
        Z({ f: 600, f2: 6000, t: 0.9, v: 0.12, q: 0.5, a: 0.4 });
        break;
      case 'great':
        for (const i of [0, 2, 4, 5, 7])
          T({ f: this.note(i), t: 1.9, v: 0.13, type: 'sawtooth', lp: 1800, a: 0.12 });
        T({ f: 60, f2: 34, t: 1.2, v: 0.6 });
        Z({ f: 300, f2: 5200, t: 1.1, v: 0.3, q: 0.5, a: 0.5 });
        break;
      case 'lastHit':
        T({ f: 92, f2: 38, t: 0.7, v: 0.6 });
        Z({ f: 2600, f2: 300, t: 0.5, v: 0.24, q: 0.6 });
        for (const [i, t] of [4, 7, 9].entries())
          T({ f: this.note(t, 1), t: 1.1, v: 0.1, type: 'triangle', at: 0.05 + i * 0.05 });
        break;
      case 'zap':
        Z({ f: 5200 * r, f2: 900, t: 0.2, v: 0.36, q: 0.8 });
        T({ f: 1500 * r, f2: 120, t: 0.16, v: 0.2, type: 'sawtooth' });
        break;
      case 'guard':
        T({ f: 330, f2: 300, t: 0.4, v: 0.2, type: 'triangle' });
        T({ f: 497, t: 0.5, v: 0.13 });
        Z({ f: 1900, t: 0.09, v: 0.2, q: 2 });
        break;
      case 'bell':
        for (const [k, w] of [
          [1, 0.16],
          [2.76, 0.07],
          [5.4, 0.03],
        ])
          T({ f: 660 * k, t: 1.1 / k, v: w });
        break;
      // ---------- finding things
      case 'pot':
        Z({ f: 2400 * r, f2: 700, t: 0.1, v: 0.3, q: 1.2 });
        T({ f: 420 * r, f2: 170, t: 0.12, v: 0.26, type: 'triangle' });
        Z({ f: 5200, t: 0.18, v: 0.07, q: 1.5, at: 0.05 });
        break;
      case 'pluck':
        T({ f: this.note(2, 1) * r, t: 0.24, v: 0.1, type: 'triangle' });
        Z({ f: 3000, f2: 5200, t: 0.12, v: 0.1, q: 0.8 });
        break;
      case 'glint':
        T({ f: this.note(9 - Math.min(8, Math.round(o.n || 0)), 2), t: 0.5, v: 0.05 });
        break;
      case 'button':
        for (const [i, t] of [0, 2, 4, 7].entries())
          T({ f: this.note(t, 1), t: 0.4, v: 0.12, type: 'triangle', at: i * 0.075 });
        break;
      case 'bundle':
        Z({ f: 500, f2: 1500, t: 0.2, v: 0.2, q: 0.7 });
        T({ f: this.note(4, 1), t: 0.5, v: 0.1, type: 'triangle', at: 0.06 });
        break;
      case 'untie':
        Z({ f: 900, f2: 3800, t: 0.3, v: 0.2, q: 0.9 });
        T({ f: 260, f2: 520, t: 0.26, v: 0.1, type: 'triangle' });
        break;
      case 'bundleOpen':
        for (const [i, t] of [0, 4, 5, 7, 9].entries())
          T({ f: this.note(t, 1), t: 0.6, v: 0.11, type: 'triangle', at: i * 0.05 });
        Z({ f: 1200, f2: 6000, t: 0.4, v: 0.16, q: 0.5 });
        break;
      // ---------- at home
      case 'stitch':
        for (let i = 0; i < 3; i++) Z({ f: 2600 + i * 500, t: 0.05, v: 0.2, q: 2, at: i * 0.07 });
        for (const [i, t] of [0, 2, 4, 5].entries())
          T({ f: this.note(t), t: 0.7, v: 0.11, type: 'triangle', at: 0.2 + i * 0.06 });
        break;
      case 'build':
        for (let i = 0; i < 5; i++) {
          T({ f: 190 + i * 22, f2: 120, t: 0.1, v: 0.3, type: 'triangle', at: i * 0.13 });
          Z({ f: 1500, t: 0.05, v: 0.2, q: 1.5, at: i * 0.13 });
        }
        for (const [i, t] of [0, 2, 4, 7].entries())
          T({ f: this.note(t), t: 1.2, v: 0.12, type: 'triangle', at: 0.72 + i * 0.07 });
        break;
      case 'shutter':
        Z({ f: 3400, t: 0.04, v: 0.3, q: 2.2 });
        Z({ f: 2100, t: 0.06, v: 0.3, q: 1.8, at: 0.09 });
        T({ f: this.note(4, 1), t: 0.4, v: 0.06, type: 'triangle', at: 0.12 });
        break;
      case 'wish':
        for (const [i, t] of [4, 2, 5, 7].entries())
          T({ f: this.note(t, 1), t: 0.5, v: 0.12, type: 'triangle', at: i * 0.09 });
        T({ f: this.note(0), t: 1, v: 0.1, at: 0.27 });
        break;
      case 'purr':
        for (let i = 0; i < 9; i++)
          T({
            f: 74 + 8 * Math.sin(i),
            t: 0.07,
            v: 0.26,
            type: 'triangle',
            at: i * 0.062,
            lp: 420,
          });
        break;
      case 'eat':
        for (let i = 0; i < 3; i++)
          Z({ f: 900 + 300 * i, f2: 500, t: 0.07, v: 0.24, q: 1.4, at: i * 0.13 });
        break;
      case 'boon':
        for (const [i, t] of [0, 4, 7, 9].entries())
          T({ f: this.note(t), t: 1.3, v: 0.11, type: 'triangle', at: i * 0.09 });
        Z({ f: 800, f2: 4200, t: 0.8, v: 0.1, q: 0.5, a: 0.3 });
        break;
      case 'door':
        T({ f: 70, f2: 46, t: 1, v: 0.4 });
        Z({ f: 240, f2: 900, t: 1, v: 0.26, q: 0.6, a: 0.3 });
        for (const [i, t] of [0, 2].entries())
          T({ f: this.note(t), t: 1.4, v: 0.08, at: 0.4 + i * 0.2 });
        break;
      case 'wave0':
        T({ f: 146, f2: 110, t: 0.6, v: 0.24, type: 'sawtooth', lp: 700 });
        T({ f: 110, t: 0.9, v: 0.3, at: 0.18 });
        break;
      case 'tap':
        T({ f: 660 * r, f2: 880, t: 0.07, v: 0.16, type: 'triangle' });
        break;
      case 'open':
        Z({ f: 900, f2: 2600, t: 0.2, v: 0.12, q: 0.8 });
        T({ f: 392, t: 0.22, v: 0.1, type: 'triangle' });
        T({ f: 587, t: 0.26, v: 0.1, type: 'triangle', at: 0.06 });
        break;
      case 'close':
        Z({ f: 2200, f2: 700, t: 0.18, v: 0.1, q: 0.8 });
        T({ f: 440, f2: 330, t: 0.18, v: 0.09, type: 'triangle' });
        break;
      case 'no':
        T({ f: 196, t: 0.12, v: 0.16, type: 'triangle' });
        T({ f: 174, t: 0.18, v: 0.16, type: 'triangle', at: 0.1 });
        break;
      case 'step':
        Z({ f: 520 * r, t: 0.07, v: 0.09, q: 0.9 });
        break;
      case 'splash':
        Z({ f: 1200 * r, f2: 500, t: 0.18, v: 0.14, q: 0.7 });
        break;
      case 'swing':
        Z({ f: 700 * r, f2: 2400, t: 0.15, v: 0.22, q: 1.4 });
        break;
      case 'swingBig':
        Z({ f: 380 * r, f2: 1900, t: 0.3, v: 0.34, q: 1.2 });
        T({ f: 150, f2: 70, t: 0.26, v: 0.16 });
        break;
      case 'swish':
        Z({ f: 900 * r, f2: 3600, t: 0.13, v: 0.26, q: 1.6 });
        break;
      case 'hit':
        Z({ f: 1700 * r, f2: 600, t: 0.09, v: 0.4, q: 0.8 });
        T({ f: 240 * r, f2: 90, t: 0.12, v: 0.36, type: 'triangle' });
        this.zing(o.el, d, 0.7);
        break;
      case 'thump':
        Z({ f: 900 * r, f2: 240, t: 0.17, v: 0.55, q: 0.6 });
        T({ f: 170 * r, f2: 48, t: 0.24, v: 0.6 });
        this.zing(o.el, d, 1);
        break;
      case 'thud':
        T({ f: 120 * r, f2: 46, t: 0.2, v: 0.42 });
        Z({ f: 300, t: 0.12, v: 0.2, q: 0.6 });
        break;
      case 'bite':
        Z({ f: 1500, f2: 500, t: 0.1, v: 0.24, q: 1 });
        break;
      case 'tick':
        T({ f: 520, f2: 760, t: 0.12, v: 0.12, type: 'square', lp: 1800 });
        break;
      case 'charge':
        T({ f: 180, f2: 720, t: 0.6, v: 0.13, type: 'sawtooth', lp: 1500, a: 0.15 });
        break;
      case 'warn':
        T({ f: 880, t: 0.1, v: 0.2, type: 'square', lp: 2400 });
        T({ f: 1175, t: 0.12, v: 0.2, type: 'square', lp: 2600, at: 0.09 });
        break;
      case 'dodge':
        Z({ f: 1400, f2: 420, t: 0.24, v: 0.24, q: 0.8 });
        break;
      case 'hurt':
        T({ f: 300, f2: 110, t: 0.24, v: 0.42, type: 'sawtooth', lp: 900 });
        Z({ f: 600, t: 0.12, v: 0.4, q: 0.6 });
        break;
      case 'perfect':
        T({ f: 1320, t: 0.5, v: 0.17 });
        T({ f: 1980, t: 0.6, v: 0.12, at: 0.05 });
        Z({ f: 5000, f2: 900, t: 0.5, v: 0.14, q: 1.2 });
        break;
      case 'alert':
        T({ f: 660, t: 0.09, v: 0.2, type: 'triangle' });
        T({ f: 990, t: 0.16, v: 0.22, type: 'triangle', at: 0.08 });
        break;
      case 'cast':
        this.zing(o.el, d, 1.1);
        T({ f: 300, f2: 620, t: 0.3, v: 0.14, type: 'triangle', a: 0.06 });
        break;
      case 'orb':
        T({ f: 520 * r, f2: 980, t: 0.16, v: 0.15, type: 'triangle' });
        this.zing(o.el, d, 0.4);
        break;
      case 'breath':
        Z({ f: 700, f2: 1500, t: 0.85, v: 0.4, q: 0.5, a: 0.06 });
        this.zing(o.el, d, 0.8);
        break;
      case 'lance':
        T({ f: 1300, f2: 300, t: 0.5, v: 0.2, type: 'sawtooth', lp: 2600 });
        Z({ f: 2600, f2: 900, t: 0.5, v: 0.34, q: 0.7 });
        break;
      case 'wind':
        Z({ f: 500, f2: 1200, t: 1.6, v: 0.32, q: 2.2, a: 0.3 });
        break;
      case 'boom':
        T({ f: 130, f2: 34, t: 0.5, v: 0.85 });
        Z({ f: 420, f2: 90, t: 0.45, v: 0.7, q: 0.4 });
        this.zing(o.el, d, 1);
        break;
      case 'rumble':
        Z({ f: 160, f2: 90, t: 0.6, v: 0.6, q: 0.6 });
        T({ f: 70, f2: 40, t: 0.5, v: 0.4 });
        break;
      case 'react':
        T({ f: 440, f2: 1320, t: 0.28, v: 0.2, type: 'triangle' });
        T({ f: 660, f2: 1760, t: 0.4, v: 0.16, type: 'sine', at: 0.05 });
        T({ f: 110, f2: 45, t: 0.4, v: 0.5 });
        this.zing(o.el, d, 1.4);
        break;
      case 'freeze':
        for (let i = 0; i < 5; i++)
          T({ f: 1800 + i * 420, t: 0.4 - i * 0.04, v: 0.06, at: i * 0.03 });
        break;
      case 'daze':
        for (let i = 0; i < 4; i++)
          T({ f: [784, 659, 784, 988][i], t: 0.22, v: 0.15, type: 'triangle', at: i * 0.08 });
        break;
      case 'threadOut':
        Z({ f: 1200, f2: 4200, t: 0.3, v: 0.18, q: 2 });
        T({ f: 330, f2: 990, t: 0.3, v: 0.12, type: 'triangle' });
        break;
      case 'snap':
        Z({ f: 3600, f2: 600, t: 0.14, v: 0.5, q: 0.8 });
        T({ f: 900, f2: 160, t: 0.3, v: 0.3, type: 'sawtooth', lp: 2400 });
        break;
      case 'bound':
        [523, 659, 784, 1047, 1319].forEach((f, i) => {
          T({ f, t: 0.7, v: 0.15, at: i * 0.075, type: 'triangle' });
          T({ f: f * 2, t: 0.5, v: 0.05, at: i * 0.075 });
        });
        Z({ f: 5200, f2: 1600, t: 0.7, v: 0.07, q: 1.5 });
        break;
      case 'level':
        [587, 740, 880].forEach((f, i) =>
          T({ f, t: 0.36, v: 0.14, at: i * 0.07, type: 'triangle' }),
        );
        break;
      case 'grow':
        [294, 370, 440, 587, 740, 880, 1175].forEach((f, i) => {
          T({ f, t: 0.8, v: 0.13, at: i * 0.09, type: 'triangle' });
        });
        Z({ f: 800, f2: 6000, t: 1, v: 0.1, q: 1, a: 0.5 });
        break;
      case 'heal':
        [523, 784, 1047].forEach((f, i) => T({ f, t: 0.6, v: 0.11, at: i * 0.1 }));
        break;
      case 'mote':
        T({ f: 1175 * r, f2: 1568, t: 0.14, v: 0.12, type: 'triangle' });
        break;
      case 'faint':
        [440, 392, 330, 262].forEach((f, i) =>
          T({ f, t: 0.36, v: 0.14, at: i * 0.12, type: 'triangle' }),
        );
        break;
      case 'roar': {
        const c = this.ctx;
        for (const [f, v] of [
          [92, 0.7],
          [138, 0.5],
          [61, 0.7],
        ])
          T({ f: f * 1.4, f2: f * 0.7, t: 1.7, v: v * 0.5, type: 'sawtooth', lp: 700, a: 0.12 });
        Z({ f: 520, f2: 180, t: 1.6, v: 0.6, q: 0.7, a: 0.12 });
        T({ f: 880, f2: 520, t: 1.4, v: 0.07, a: 0.2 });
        void c;
        break;
      }
      case 'freed':
        [294, 440, 587, 740, 880, 1175, 1480].forEach((f, i) => {
          T({ f, t: 1.6, v: 0.13, at: i * 0.11 });
          T({ f: f / 2, t: 1.2, v: 0.1, at: i * 0.11, type: 'triangle' });
        });
        break;
      case 'shrine':
        [392, 587, 784, 988].forEach((f, i) =>
          T({ f, t: 1.1, v: 0.13, at: i * 0.12, type: 'triangle' }),
        );
        break;
      case 'weave':
        for (let i = 0; i < 26; i++)
          T({
            f: N(62 + [0, 3, 5, 7, 10, 12, 15][i % 7] + Math.floor(i / 7) * 5),
            t: 0.32,
            v: 0.05 + i * 0.003,
            at: i * 0.115,
            type: 'triangle',
          });
        Z({ f: 400, f2: 5200, t: 3.1, v: 0.16, q: 1.2, a: 2.4 });
        break;
      case 'reveal':
        T({ f: 65, f2: 40, t: 0.9, v: 0.7 });
        Z({ f: 6000, f2: 500, t: 0.9, v: 0.32, q: 0.5 });
        [587, 740, 880, 1175, 1480].forEach((f, i) => {
          T({ f, t: 1.5, v: 0.14, at: 0.05 + i * 0.05, type: 'triangle' });
        });
        break;
      case 'talk':
        T({ f: rand(240, 330), f2: rand(220, 360), t: 0.07, v: 0.09, type: 'triangle' });
        break;
      /* ---------- Giants mode ---------- */
      case 'throw':
        Z({ f: 900 * r, f2: 3000, t: 0.12, v: 0.16, q: 1.5 });
        T({ f: 620 * r, f2: 1180 * r, t: 0.13, v: 0.13, type: 'triangle' });
        break;
      case 'hop':
        T({ f: 520 * r, f2: 940 * r, t: 0.1, v: 0.1, type: 'triangle' });
        break;
      case 'plop':
        T({ f: 420 * r, f2: 190, t: 0.1, v: 0.18, type: 'triangle' });
        Z({ f: 700, t: 0.05, v: 0.1, q: 0.8 });
        break;
      case 'grab':
        T({ f: 760 * r, f2: 520, t: 0.08, v: 0.16, type: 'triangle' });
        Z({ f: 2400, f2: 1200, t: 0.07, v: 0.12, q: 1.6 });
        break;
      case 'unravel':
        T({ f: 740 * r, f2: 260, t: 0.32, v: 0.16, type: 'triangle' });
        Z({ f: 2600, f2: 700, t: 0.26, v: 0.12, q: 2 });
        break;
      case 'rewind':
        T({ f: 440 * r, f2: 1050 * r, t: 0.2, v: 0.15, type: 'triangle' });
        break;
      case 'hatch':
        T({ f: 330 * r, f2: 660 * r, t: 0.1, v: 0.16, type: 'triangle' });
        T({ f: 880 * r, t: 0.16, v: 0.1, type: 'triangle', at: 0.07 });
        break;
      case 'lift':
        [330, 440].forEach((f, i) => T({ f, t: 0.16, v: 0.13, type: 'triangle', at: i * 0.09 }));
        break;
      case 'weave1':
        [587, 740, 880, 1175].forEach((f, i) =>
          T({ f, t: 0.5, v: 0.12, at: i * 0.07, type: 'triangle' }),
        );
        Z({ f: 900, f2: 4200, t: 0.6, v: 0.1, q: 1.2, a: 0.2 });
        break;
      case 'knot':
        Z({ f: 3200, f2: 500, t: 0.16, v: 0.4, q: 0.9 });
        [392, 587, 784, 1175].forEach((f, i) =>
          T({ f, t: 0.7, v: 0.15, at: 0.05 + i * 0.06, type: 'triangle' }),
        );
        break;
      case 'timber':
        T({ f: 210, f2: 55, t: 1.5, v: 0.4, type: 'sawtooth', lp: 500, a: 0.2 });
        Z({ f: 240, f2: 90, t: 1.5, v: 0.4, q: 0.7, a: 0.5 });
        break;
      case 'horn':
        for (const [f, at, t] of [
          [294, 0, 0.34],
          [440, 0.16, 0.62],
        ]) {
          T({
            f: f * 0.985,
            f2: f,
            t,
            v: 0.16,
            type: 'sawtooth',
            lp: 1500,
            a: 0.04,
            at,
            bend: 0.2,
          });
          T({ f, t, v: 0.13, type: 'triangle', a: 0.04, at });
        }
        break;
      case 'chargeAll':
        [440, 440, 587, 880].forEach((f, i) => {
          const at = [0, 0.09, 0.18, 0.27][i];
          T({ f, t: i === 3 ? 0.4 : 0.1, v: 0.14, type: 'sawtooth', lp: 1900, at, a: 0.01 });
          T({ f, t: i === 3 ? 0.4 : 0.1, v: 0.1, type: 'triangle', at });
        });
        break;
      case 'gate':
        Z({ f: 300, f2: 3600, t: 2.2, v: 0.3, q: 0.8, a: 0.8 });
        [220, 330, 440, 660].forEach((f, i) => T({ f, t: 1.8, v: 0.12, at: i * 0.25 }));
        break;
    }
  }
  /* the color each element adds to a sound */
  zing(el, d, v) {
    if (!el) return;
    const T = x => this.tone(x, d),
      Z = x => this.noise(x, d);
    const k = v * 0.16;
    if (el === 'ember' || el === 'magma') Z({ f: 380, f2: 1300, t: 0.36, v: k * 2, q: 0.5 });
    else if (el === 'tide') {
      T({ f: 420, f2: 1150, t: 0.12, v: k });
      T({ f: 560, f2: 1500, t: 0.12, v: k * 0.8, at: 0.07 });
    } else if (el === 'gale') Z({ f: 1800, f2: 3800, t: 0.34, v: k * 1.5, q: 3 });
    else if (el === 'stone' || el === 'dune') Z({ f: 230, f2: 110, t: 0.26, v: k * 3, q: 0.8 });
    else if (el === 'steam') Z({ f: 4200, f2: 2600, t: 0.5, v: k * 1.1, q: 0.5 });
    else if (el === 'storm') {
      Z({ f: 3400, t: 0.05, v: k * 2.6, q: 0.4 });
      Z({ f: 2600, t: 0.07, v: k * 2.2, q: 0.4, at: 0.08 });
      T({ f: 1900, f2: 180, t: 0.2, v: k, type: 'square', lp: 3000 });
    } else if (el === 'frost') {
      T({ f: 2400, t: 0.4, v: k * 0.55 });
      T({ f: 3150, t: 0.34, v: k * 0.45, at: 0.04 });
    } else if (el === 'bloom') {
      T({ f: 660, t: 0.3, v: k * 0.8, type: 'triangle' });
      T({ f: 988, t: 0.34, v: k * 0.7, type: 'triangle', at: 0.06 });
    } else
      for (let i = 0; i < 4; i++)
        T({ f: 700 * Math.pow(1.26, i), t: 0.4, v: k * 0.5, at: i * 0.03 });
  }

  /* a kin's own voice: size sets the pitch, elements set the texture, the seed sets the tune */
  cry(a, v = 1) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const g = a.kin.gene,
      now = this.ctx.currentTime;
    if (now - (this.last.cry || 0) < 0.12) return;
    this.last.cry = now;
    const d = this.spot(a.pos, v * 0.75);
    if (!d) return;
    let h = 0;
    for (const s of g.species) for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const R = i => ((h >>> (i * 3)) & 7) / 7,
      S = (g.shape.size || 1) * (0.7 + g.shape.torso.chest * 1.6) * (a.scale || 1),
      base = clamp(430 / Math.pow(S, 1.25), 70, 900) * (0.8 + R(0) * 0.5),
      n = 1 + Math.round(R(1) * 2),
      m = g.mix,
      c = this.ctx;
    for (let i = 0; i < n; i++) {
      const t = now + i * (0.12 + R(2) * 0.07),
        L = 0.14 + R(3) * 0.16 + (i === n - 1 ? 0.1 : 0),
        f0 = base * (1 + (R(4) - 0.4) * 0.5 * i),
        o = c.createOscillator(),
        o2 = c.createOscillator(),
        f = c.createBiquadFilter(),
        e = c.createGain();
      o.type = m.stone ? 'sawtooth' : m.tide ? 'sine' : 'triangle';
      o2.type = m.ember ? 'sawtooth' : 'square';
      for (const [q, k] of [
        [o, 1],
        [o2, 1.005 + R(5) * 0.5],
      ]) {
        q.frequency.setValueAtTime(f0 * k * 0.8, t);
        q.frequency.exponentialRampToValueAtTime(f0 * k * (1.25 + R(6) * 0.7), t + L * 0.35);
        q.frequency.exponentialRampToValueAtTime(f0 * k * (0.7 + R(7) * 0.3), t + L);
      }
      f.type = 'bandpass';
      f.Q.value = 2.2;
      f.frequency.setValueAtTime(f0 * 2.2, t);
      f.frequency.exponentialRampToValueAtTime(f0 * 4.4, t + L * 0.4);
      f.frequency.exponentialRampToValueAtTime(f0 * 1.8, t + L);
      e.gain.setValueAtTime(0.0001, t);
      e.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
      e.gain.exponentialRampToValueAtTime(0.0001, t + L);
      const g2 = c.createGain();
      g2.gain.value = 0.35;
      o.connect(f);
      o2.connect(g2);
      g2.connect(f);
      f.connect(e);
      e.connect(d);
      o.start(t);
      o2.start(t);
      o.stop(t + L + 0.03);
      o2.stop(t + L + 0.03);
      if (m.tide) {
        const l = c.createOscillator(),
          lg = c.createGain();
        l.frequency.value = 26;
        lg.gain.value = f0 * 0.22;
        l.connect(lg);
        lg.connect(o.frequency);
        l.start(t);
        l.stop(t + L);
      }
      if (m.gale) this.noise({ f: f0 * 5, f2: f0 * 7, t: L, v: 0.14, q: 4, at: t - now }, d);
      if (m.ember) this.noise({ f: 900, t: L, v: 0.1, q: 0.6, at: t - now }, d);
    }
  }

  /* held sounds: winding thread, straining thread */
  loop(name, on, amt = 0.5) {
    if (!this.ctx) return;
    let L = this.loops[name];
    if (!on) {
      if (L) L.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      return;
    }
    const c = this.ctx;
    if (!L) {
      const g = c.createGain();
      g.gain.value = 0;
      g.connect(this.sfx);
      if (name === 'wind') {
        const o = c.createOscillator(),
          l = c.createOscillator(),
          lg = c.createGain(),
          f = c.createBiquadFilter();
        o.type = 'triangle';
        o.frequency.value = 196;
        l.type = 'square';
        l.frequency.value = 13;
        lg.gain.value = 0.5;
        const a = c.createGain();
        a.gain.value = 0.5;
        l.connect(lg);
        lg.connect(a.gain);
        f.type = 'bandpass';
        f.frequency.value = 900;
        f.Q.value = 1.2;
        o.connect(a);
        a.connect(f);
        f.connect(g);
        o.start();
        l.start();
        L = { g, o, l, v: 0.42 };
      } else {
        const o = c.createOscillator(),
          f = c.createBiquadFilter();
        o.type = 'sawtooth';
        o.frequency.value = 220;
        f.type = 'bandpass';
        f.frequency.value = 1500;
        f.Q.value = 5;
        o.connect(f);
        f.connect(g);
        o.start();
        L = { g, o, f, v: 0.34 };
      }
      this.loops[name] = L;
    }
    const t = c.currentTime;
    L.g.gain.setTargetAtTime(L.v * (name === 'strain' ? clamp(amt * 1.2) : 0.6), t, 0.05);
    if (name === 'wind') {
      L.o.frequency.setTargetAtTime(150 + amt * 190, t, 0.05);
      L.l.frequency.setTargetAtTime(9 + amt * 12, t, 0.05);
    } else {
      L.o.frequency.setTargetAtTime(200 + amt * 420, t, 0.05);
      L.f.frequency.setTargetAtTime(1000 + amt * 2400, t, 0.05);
    }
  }

  /* ============================== music ============================== */
  /* Each place has its own scale and lead. Danger brings in the drums and the bass. */
  tick(dt) {
    if (!this.ctx || !this.musicOn || this.ctx.state !== 'running') return;
    const goal = this.mode === 'boss' ? 1.4 : this.mode === 'fight' ? 1 : 0;
    this.heat += clamp(goal - this.heat, -dt * 0.35, dt * 1.4);
    const c = this.ctx;
    if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.16) {
      this.sixteenth(this.next);
      this.next += 60 / (this.mode === 'boss' ? 118 : 92) / 4;
      this.step = (this.step + 1) % 16;
      if (!this.step) this.bar++;
    }
  }
  sample(buf, base, midi, t, v, lp) {
    const c = this.ctx,
      s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = buf;
    s.playbackRate.value = N(midi) / base;
    g.gain.value = v;
    if (lp) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lp;
      s.connect(f);
      f.connect(g);
    } else s.connect(g);
    g.connect(this.mus);
    s.start(t);
  }
  pad(notes, t, len, v) {
    const c = this.ctx,
      g = c.createGain(),
      f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(380, t);
    f.frequency.linearRampToValueAtTime(900 + this.heat * 600, t + len * 0.5);
    f.frequency.linearRampToValueAtTime(380, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + len * 0.35);
    g.gain.linearRampToValueAtTime(0.0001, t + len * 1.08);
    f.connect(g);
    g.connect(this.mus);
    for (const n of notes)
      for (const d of [-0.07, 0.07]) {
        const o = c.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = N(n + d);
        o.connect(f);
        o.start(t);
        o.stop(t + len * 1.1);
      }
  }
  drum(kind, t, v) {
    const c = this.ctx,
      g = c.createGain();
    g.connect(this.mus);
    if (kind === 'low') {
      const o = c.createOscillator();
      o.frequency.setValueAtTime(128, t);
      o.frequency.exponentialRampToValueAtTime(48, t + 0.16);
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      o.connect(g);
      o.start(t);
      o.stop(t + 0.36);
    } else {
      const s = c.createBufferSource(),
        f = c.createBiquadFilter();
      s.buffer = this.noiseB;
      f.type = kind === 'rim' ? 'bandpass' : 'highpass';
      f.frequency.value = kind === 'rim' ? 1500 : 6200;
      f.Q.value = 1.4;
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (kind === 'rim' ? 0.09 : 0.045));
      s.connect(f);
      f.connect(g);
      s.start(t, Math.random());
      s.stop(t + 0.12);
    }
  }
  sixteenth(t) {
    const S = this.step,
      B = this.bar,
      h = this.heat,
      Z = SCALES[this.zone] || SCALES.first,
      hot = this.chain, // 0..4: a long chain adds its own voices
      root = Z[0],
      sc = Z[1],
      nt = (i, o = 0) => root + 12 * (1 + o) + sc[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5),
      chord = [0, 3, 1, 4][B % 4];
    if (!S && B % 2 === 0)
      this.pad(
        [root + sc[chord % 5], root + 7 + sc[chord % 5], root + 12 + sc[(chord + 2) % 5]],
        t,
        (60 / 92) * 8,
        0.024 + h * 0.012,
      );
    const fresh = !S && B % 4 === 0;
    if (fresh || !this.tune) {
      this.tune = Array.from({ length: 16 }, (_, i) =>
        (i % 4 === 0 ? Math.random() < 0.72 : Math.random() < (i % 2 ? 0.1 : 0.32))
          ? Math.round(rand(0, 7))
          : null,
      );
    }
    const q = this.tune[S];
    if (q != null && (B % 4 < 3 || S < 8))
      this.sample(
        this.zone === 'tide' || this.zone === 'gale' || this.zone === 'hem'
          ? this.kalB
          : this.pluckB,
        this.zone === 'tide' || this.zone === 'gale' || this.zone === 'hem' ? 440 : 220,
        nt(q + chord, 0),
        t,
        rand(0.2, 0.3) * (1 - h * 0.25),
        3600,
      );
    if (Math.random() < 0.05 * (1 - h) && S % 2 === 0)
      this.sample(this.kalB, 440, nt(Math.round(rand(4, 9)), 1), t, 0.1);
    if (h > 0.05) {
      const v = Math.min(1, h);
      if ([0, 6, 10].includes(S) || (h > 1.05 && S === 13)) this.drum('low', t, 0.62 * v);
      if (S === 4 || S === 12 || (h > 1.05 && S === 15)) this.drum('rim', t, 0.24 * v);
      this.drum('hat', t, (S % 4 === 2 ? 0.075 : 0.035) * v);
      if (S % 2 === 0) {
        const b = root - 12 + [0, 0, 7, 0, 0, 12, 7, 0][S / 2] + sc[chord % 5];
        this.tone(
          { f: N(b), t: 0.2, v: 0.2 * v, type: 'sawtooth', lp: 420, at: t - this.ctx.currentTime },
          this.mus,
        );
      }
      if (hot > 0 && (S % 4 === 2 || (hot > 1 && S % 2 === 0)))
        this.sample(
          this.kalB,
          440,
          nt(chord + [0, 2, 4, 5, 7, 5, 4, 2][(S >> 1) % 8], 1),
          t,
          0.07 + hot * 0.018,
        );
      if (hot > 2 && S % 4 === 0) this.drum('rim', t, 0.1 + hot * 0.02);
      if (h > 1.05 && S % 2)
        this.sample(this.pluckB, 220, nt(chord + [0, 2, 4, 2][(S >> 1) % 4], 1), t, 0.13, 4200);
    } else if (this.zone !== 'hem' && B % 8 > 3 && (S === 0 || S === 10)) this.drum('low', t, 0.13);
  }
}
