// RIG — all kin movement is made up on the spot from the skeleton, so any hybrid
// the Loom can produce already knows how to walk, bite, cast, thrash and cheer.
const { sin, cos, PI, max, min, abs, exp } = Math;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x),
  mix = (a, b, t) => a + (b - a) * t,
  ss = (a, b, x) => {
    x = clamp((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
/* 0 -> 1 -> 0 bump with a chosen peak */
const bump = (t, a, b, c) => ss(a, b, t) * (1 - ss(b, c, t));

export class Rig {
  constructor(km) {
    this.km = km;
    this.m = km.meta;
    this.t = Math.random() * 20;
    this.phase = Math.random() * 6;
    this.names = Object.keys(km.bone);
    this.cur = {};
    for (const n of this.names) this.cur[n] = [0, 0, 0];
    this.rootP = [0, 0, 0];
    this.hipP = [0, 0, 0];
    // everything the game can ask for:
    this.speed = 0; // ground speed / own top speed
    this.look = [0, 0]; // yaw, pitch towards whatever it is watching
    this.turn = 0; // turning rate, for leaning and tail lag
    this.act = null;
    this.actT = 0;
    this.actD = 1; // one-shot action
    this.pose = null; // lasting pose: dazed, bound, rest, asleep
    this.poseW = 0;
    this.lag = 0;
    this.lagV = 0;
    this.blinkT = 2 + Math.random() * 3;
    this.kick = 0;
    this.kickDir = 1;
    this.charge = 0;
    this.stiff = 16;
  }
  play(name, dur = 0.5) {
    this.act = name;
    this.actT = 0;
    this.actD = dur;
  }
  hit(dir = 1) {
    this.kick = 1;
    this.kickDir = dir;
  }

  update(dt) {
    const { km, m, cur } = this,
      B = km.bone,
      T = {},
      shape = km.gene.shape;
    const add = (n, x, y = 0, z = 0) => {
      if (!cur[n]) return;
      const a = T[n] || (T[n] = [0, 0, 0]);
      a[0] += x;
      a[1] += y;
      a[2] += z;
    };
    this.t += dt;
    const t = this.t,
      sp = clamp(this.speed, 0, 1.6),
      mv = ss(0.03, 0.35, sp),
      run = ss(0.55, 1.1, sp);
    const stride = m.insect
      ? 13
      : shape.gait === 'hop'
        ? 7.5
        : 9.5 / Math.sqrt(clamp(m.legLen * 2.2, 0.5, 2.2));
    this.phase += dt * stride * (0.45 + sp * 0.75) * (mv > 0.01 ? 1 : 0);
    const ph = this.phase,
      ease = 1 - exp(-dt * this.stiff),
      big = shape.size > 2;
    let rx = 0,
      ry = 0,
      rz = 0,
      oy = 0,
      oz = 0,
      hy = 0,
      jaw = 0,
      blink = 0,
      wingFold = 0,
      flap = 0,
      flapSpeed = 6,
      legFold = 0;

    /* ---- breathing and idling ---- */
    const br = sin(t * (big ? 1.3 : 2.4));
    add('chest', -0.018 * br);
    add('neck', 0.022 * br);
    hy += 0.006 * br;
    add('head', 0, sin(t * 0.7) * 0.1 * (1 - mv), sin(t * 0.53) * 0.05 * (1 - mv));

    /* ---- walking, trotting, scuttling, hopping, slithering ---- */
    const fly = m.hover > 0.25,
      hop = shape.gait === 'hop' && !fly;
    for (const f of m.feet) {
      const sd = f.s < 0 ? 'L' : 'R',
        U = f.key + 'U' + sd,
        L = f.key + 'L' + sd,
        F = f.key + 'F' + sd;
      if (fly) {
        add(U, 0.35 + 0.35 * mv + 0.12 * sin(t * 3 + f.s), 0, f.s * 0.05);
        add(L, 0.5 + 0.15 * sin(t * 2.4));
        continue;
      }
      if (m.insect) {
        const p = ph + (f.key === 'm' ? PI : 0) + (f.s > 0 ? PI : 0);
        add(U, 0, -f.s * 0.42 * sin(p) * mv, f.s * 0.34 * max(0, cos(p)) * mv);
        add(L, 0, 0, -f.s * 0.2 * max(0, cos(p)) * mv);
        continue;
      }
      if (f.arm) {
        if (hop) {
          add(U, -0.5 * mv + 0.25 * sin(ph * 2) * mv);
          add(L, -0.9 * mv);
        } else {
          add(U, 0.55 * sin(ph + (f.s > 0 ? PI : 0)) * mv - 0.05, 0, f.s * 0.05 * (1 + br));
          add(L, -0.35 * mv - 0.1);
        }
        continue;
      }
      let p;
      if (hop) p = ph + f.s * 0.12;
      else if (m.upright) p = ph + (f.s > 0 ? PI : 0);
      else
        p =
          ph +
          mix(
            (f.s > 0 ? PI : 0) + (f.key === 'h' ? PI : 0),
            (f.key === 'h' ? 0.5 : PI + 0.4) + f.s * 0.28,
            run,
          );
      const A = (0.42 + 0.3 * run) * mv;
      add(U, -A * sin(p));
      add(L, max(0, cos(p)) * (0.75 + 0.35 * run) * mv * (f.key === 'f' ? 0.9 : 1.05));
      add(F, -max(0, cos(p)) * 0.35 * mv);
    }
    if (fly) {
      oy += 0.05 * sin(t * 2.6) * (1 + mv * 0.4);
      rx += 0.2 * mv;
      flap = 0.5 + 0.16 * mv;
      flapSpeed = big ? 5 : 12 + 5 * mv;
    } else if (hop) {
      const h = abs(sin(ph));
      oy += h * (0.16 + 0.12 * run) * mv;
      rx += -0.16 * cos(ph) * Math.sign(sin(ph)) * mv;
      add('hips', 0.12 * (1 - h) * mv);
    } else if (m.serpent) {
      ry += 0.09 * sin(ph * 0.7) * mv;
      oy += 0.03 * sin(t * 2.2);
      add('neck', 0, 0.16 * sin(ph * 0.7 + 1) * mv);
    } else if (m.upright) {
      oy += abs(sin(ph)) * 0.035 * mv;
      rz += 0.09 * sin(ph) * mv;
      add('chest', 0.08 * mv, 0.1 * sin(ph) * mv);
    } else if (!m.insect) {
      oy += (0.02 + abs(sin(ph)) * mix(0.02, 0.09, run)) * mv;
      rx += 0.09 * sin(ph + 0.6) * run * mv;
      add('chest', -0.12 * sin(ph + 0.9) * run * mv);
      add('hips', 0.07 * sin(ph) * run * mv);
      rz += 0.03 * sin(ph) * mv * (1 - run);
    } else oy += 0.012 * sin(ph * 2) * mv;
    if (!fly && !m.serpent) add('neck', 0.1 * run);

    /* ---- wings ---- */
    if (m.wingPairs) {
      if (!fly) {
        wingFold = 0.75 * (1 - run * 0.55);
        flap = 0.05 + 0.34 * run;
        flapSpeed = 4 + 9 * run;
      }
    }

    /* ---- one-shot actions ---- */
    if (this.act) {
      this.actT += dt / this.actD;
      const a = this.actT;
      const up = m.upright && !fly;
      switch (this.act) {
        case 'bite': {
          const w = bump(a, 0, 0.32, 0.5),
            s = bump(a, 0.34, 0.5, 0.9);
          oz += -0.16 * w + 0.5 * s;
          rx += -0.2 * w + 0.22 * s;
          add('head', -0.35 * w + 0.35 * s);
          add('neck', -0.25 * w + 0.3 * s);
          jaw += 0.75 * bump(a, 0.15, 0.42, 0.56);
          hy -= 0.05 * w;
          if (up)
            for (const s2 of ['L', 'R']) {
              add('fU' + s2, -2.0 * w - 0.9 * s);
              add('fL' + s2, -0.6 * w);
            }
          break;
        }
        case 'cast': {
          const w = bump(a, 0, 0.45, 0.62),
            s = bump(a, 0.5, 0.62, 1);
          rx += -0.34 * w + 0.16 * s;
          add('head', -0.32 * w + 0.12 * s);
          add('neck', -0.12 * w);
          jaw += 0.25 * w + 0.7 * s;
          oz += -0.1 * w + 0.12 * s;
          hy += 0.02 * w;
          flap += 0.25 * w;
          this.charge = max(this.charge, w);
          for (const s2 of ['L', 'R']) {
            add('fU' + s2, up ? -1.5 * w - 1.2 * s : -0.55 * w);
            add('fL' + s2, up ? -0.4 * w : 0.7 * w);
          }
          break;
        }
        case 'slam': {
          const w = bump(a, 0, 0.42, 0.52),
            s = bump(a, 0.46, 0.56, 1);
          rx += -0.62 * w + 0.2 * s;
          oy += 0.34 * bump(a, 0.12, 0.38, 0.54);
          add('head', -0.3 * w + 0.3 * s);
          hy -= 0.1 * s;
          this.charge = max(this.charge, w);
          jaw += 0.4 * w;
          for (const s2 of ['L', 'R']) {
            add('fU' + s2, up ? -2.7 * w + 0.4 * s : -0.8 * w);
            add('fL' + s2, up ? 0 : 1.1 * w);
          }
          break;
        }
        case 'dash': {
          const s = bump(a, 0, 0.25, 1);
          rx += 0.12 * s;
          oz += 0.1 * s;
          add('neck', 0.25 * s);
          add('head', -0.2 * s);
          wingFold += 0.5 * s;
          add('tail1', -0.4 * s);
          jaw += 0.2 * s;
          break;
        }
        case 'spin': {
          const w = ss(0, 1, a);
          ry += w * PI * 4;
          oy += 0.12 * sin(PI * clamp(a, 0, 1));
          flap += 0.5;
          break;
        }
        case 'cheer': {
          const h = abs(sin(a * PI * 3)) * (1 - a);
          oy += 0.32 * h;
          rx += -0.2 * h;
          add('head', -0.25 * h);
          jaw += 0.4 * h;
          blink = max(blink, 0.0);
          km.u.uMood.value = -1;
          for (let i = 1; i <= 4; i++) add('tail' + i, 0, 0.35 * sin(t * 18 - i));
          break;
        }
        case 'roar': {
          const w = bump(a, 0, 0.3, 1);
          rx += -0.4 * w;
          add('neck', -0.25 * w);
          add('head', -0.35 * w + 0.03 * sin(t * 60) * w);
          jaw += 1.0 * w;
          flap += 0.4 * w;
          wingFold -= 0.7 * w;
          for (const s2 of ['L', 'R']) {
            add('fU' + s2, -0.6 * w);
            add('fL' + s2, 0.8 * w);
          }
          break;
        }
        case 'sweep': {
          const w = bump(a, 0, 0.38, 0.5),
            s = bump(a, 0.42, 0.58, 1);
          ry += 0.7 * w - 0.9 * s;
          add('neck', 0.25 * w + 0.45 * s, 0.6 * w - 0.8 * s);
          add('head', 0.2 * s, 0.3 * w - 0.3 * s, 0.35 * w - 0.5 * s);
          hy -= 0.04 * w;
          break;
        }
      }
      if (this.actT >= 1) {
        if (this.act === 'cheer') km.u.uMood.value = 0;
        this.act = null;
      }
    }

    /* ---- lasting poses ---- */
    this.poseW += ((this.pose ? 1 : 0) - this.poseW) * (1 - exp(-dt * 7));
    const pw = this.poseW;
    if (this.pose) this.lastPose = this.pose;
    if (pw > 0.01)
      switch (this.lastPose) {
        case 'dazed':
          rz += 0.12 * sin(t * 3.1) * pw;
          rx += 0.07 * cos(t * 2.3) * pw;
          hy -= m.legLen * 0.16 * pw;
          add(
            'head',
            0.3 * pw + 0.15 * sin(t * 3.1) * pw,
            0.3 * cos(t * 3.1) * pw,
            0.25 * sin(t * 2.7) * pw,
          );
          add('neck', 0.18 * pw);
          blink = max(blink, 0.52 * pw);
          legFold = 0.35 * pw;
          wingFold += 0.5 * pw;
          flap *= 1 - pw * 0.6;
          break;
        case 'bound': {
          const j = this.thrash || 0.4;
          rz += (0.08 + 0.2 * j) * sin(t * 17) * pw;
          ry += (0.1 + 0.3 * j) * sin(t * 11.3) * pw;
          rx += 0.18 * j * sin(t * 14.1) * pw;
          oy += 0.05 * j * abs(sin(t * 13));
          add('head', -0.2 * pw + 0.2 * sin(t * 15) * j, 0.35 * sin(t * 12.7) * j);
          jaw += (0.15 + 0.35 * j) * pw;
          hy -= m.legLen * 0.12 * pw;
          legFold = 0.25 * pw;
          wingFold += 0.7 * pw;
          break;
        }
        case 'rest':
          hy -= (m.hipY - m.hover) * 0.5 * pw;
          oy -= m.hover * 0.8 * pw;
          legFold = pw;
          add('neck', 0.35 * pw);
          add('head', 0.12 * pw);
          blink = 1;
          wingFold += 0.9 * pw;
          flap *= 1 - pw;
          add('chest', 0.03 * br * pw);
          for (let i = 1; i <= 4; i++) add('tail' + i, 0, 0.35 * pw);
          break;
        case 'bow':
          rx += 0.12 * pw;
          add('neck', 0.75 * pw);
          add('head', 0.35 * pw);
          hy -= m.legLen * 0.2 * pw;
          for (const s2 of ['L', 'R']) {
            add('fU' + s2, -0.5 * pw);
            add('fL' + s2, 1.0 * pw);
          }
          blink = max(blink, 0.8 * pw);
          break;
      }
    if (legFold > 0)
      for (const f of m.feet)
        if (!f.arm) {
          const sd = f.s < 0 ? 'L' : 'R';
          if (m.insect) {
            add(f.key + 'U' + sd, 0, 0, f.s * 0.3 * legFold);
            continue;
          }
          add(f.key + 'U' + sd, (f.key === 'f' ? -0.9 : -1.0) * legFold, 0, f.s * 0.25 * legFold);
          add(f.key + 'L' + sd, 1.7 * legFold);
          add(f.key + 'F' + sd, -0.7 * legFold);
        }

    /* ---- being hit ---- */
    if (this.kick > 0) {
      const k = this.kick;
      rx += -0.3 * k * this.kickDir;
      rz += 0.16 * k * sin(t * 40);
      add('head', -0.35 * k);
      this.kick = max(0, k - dt * 4.2);
      blink = max(blink, k * 0.9);
    }

    /* ---- watching, leaning, trailing bits ---- */
    const [ly, lp] = this.look;
    add('neck', lp * 0.4, ly * 0.45, 0);
    add('head', lp * 0.6, ly * 0.5, 0);
    rz += clamp(-this.turn * 0.05, -0.22, 0.22) * mv;
    this.lagV += (-this.lag * 60 - this.lagV * 9 + this.turn * 7) * dt;
    this.lag = clamp(this.lag + this.lagV * dt, -1.1, 1.1);
    for (let i = 1; i <= m.tailN; i++) {
      const s = m.serpent ? 0.24 : 0.12;
      add(
        'tail' + i,
        (m.serpent ? 0.03 : 0.05) * sin(t * 1.7 - i * 0.8) + (m.serpent ? 0 : -0.06 * run),
        s * sin((mv > 0.1 ? ph * 0.8 : t * 1.9) - i * 0.85) + this.lag * 0.3,
      );
    }
    for (const s of [-1, 1]) {
      const e = 'ear' + (s < 0 ? 'L' : 'R'),
        tw = max(0, sin(t * 0.9 + s * 1.7) - 0.94) * 9;
      add(
        e,
        -0.42 * run -
          0.1 * mv +
          0.07 * sin(ph * 2) * mv -
          0.4 * pw * (this.lastPose === 'dazed' ? 1 : 0.3) +
          0.2 * tw * sin(t * 40),
        0,
        -s * (0.05 * sin(t * 1.3) + 0.12 * run),
      );
      add('ear2' + (s < 0 ? 'L' : 'R'), -0.5 * run + 0.12 * sin(t * 1.6 + s) - 0.3 * pw);
      for (const k of [s, s * 2])
        add('feel' + k, 0.1 * sin(t * 2.1 + s) - 0.3 * run, 0, 0.09 * sin(t * 1.7 + s * 2));
      if (m.wingPairs)
        for (let i = 0; i < m.wingPairs; i++) {
          const S = s < 0 ? 'L' : 'R',
            q = i || '',
            w = sin(t * flapSpeed + i);
          add('wA' + S + q, 0, s * wingFold, s * (flap * w + 0.12));
          add(
            'wB' + S + q,
            0,
            s * wingFold * 0.35,
            s * (flap * 0.8 * sin(t * flapSpeed - 0.9 + i)),
          );
        }
    }
    add('feel0', 0.1 * sin(t * 2.3) - 0.2 * run, 0, 0.1 * sin(t * 1.9));

    /* ---- write it all to the skeleton, eased so nothing ever pops ---- */
    add('root', rx, ry, rz);
    add('jaw', jaw);
    for (const n of this.names) {
      const c = cur[n],
        g = T[n],
        b = B[n].rotation;
      const e = n[0] === 'w' ? 1 : n === 'root' && this.act === 'spin' ? 1 : ease;
      for (let i = 0; i < 3; i++) c[i] += ((g ? g[i] : 0) - c[i]) * e;
      b.set(c[0], c[1], c[2]);
    }
    if (this.act !== 'spin' && abs(cur.root[1]) > PI) cur.root[1] %= PI * 2;
    const R = this.rootP,
      H = this.hipP;
    R[1] += (oy - R[1]) * min(1, ease * 1.6);
    R[2] += (oz - R[2]) * min(1, ease * 1.6);
    H[1] += (hy - H[1]) * ease;
    B.root.position.set(0, R[1], R[2]);
    const hr = B.hips.userData.rest;
    B.hips.position.set(hr.x, hr.y + H[1], hr.z);

    /* ---- eyes ---- */
    this.blinkT -= dt;
    if (this.blinkT < 0) this.blinkT = 2.2 + Math.random() * 3.5;
    const bk = this.blinkT < 0.13 ? 1 : 0;
    const u = km.u;
    u.uBlink.value += (max(blink, bk) - u.uBlink.value) * min(1, dt * 26);
    u.uLook.value.set(clamp(ly * 0.16, -0.12, 0.12), clamp(-lp * 0.12, -0.1, 0.1));
    this.charge = max(0, this.charge - dt * 3.5);
    u.uCharge.value = this.charge * (0.7 + 0.3 * sin(t * 30));
    if (u.uFlash.value > 0) u.uFlash.value = max(0, u.uFlash.value - dt * 7);
  }
}
