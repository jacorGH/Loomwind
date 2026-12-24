// MOVES — the traits and the moves kin can have.
//
// To add a move: copy one below, give it a new id, and put that id on a species in kin/species.js.
//   act    the animation it plays (see kin/rig.js)
//   dur    how long the kin is busy, wind = how long before it lands
//   range  how close it wants to be, warn = the red mark wild kin show first
//   run    what happens. F = the fight, c = the kin, tg = its target,
//          k = { el, E, power, rank, big }: element, its colors, strength, growth stage, size
import { ELEMENTS } from '../kin/elements.js';
import { MARK, SHAPE } from './fx.js';
import { groundHeight } from '../world/ground.js';
import { clamp, rand, TAU, wrap, dist2, angleTo } from '../core/util.js';
import * as THREE from '../three.js';

const V = () => new THREE.Vector3(),
  a1 = V();

/* ============================== traits: what makes a kin more than its numbers ============================== */

export const TRAITS = {
  kindle: { name: 'Kindle', text: 'Burns it starts last twice as long.' },
  thorns: { name: 'Thorns', text: 'Whoever strikes it is hurt in return.' },
  soothe: { name: 'Soothe', text: 'Its move also heals you a little.' },
  undertow: { name: 'Undertow', text: 'Hits harder on foes that carry an element.' },
  tailwind: { name: 'Tailwind', text: 'Your dodge comes back faster.' },
  swift: { name: 'Swift', text: 'You and your skein run faster.' },
  bulwark: { name: 'Bulwark', text: 'You take less harm while it stands.' },
  heavy: { name: 'Heavy', text: 'Breaks a foe\u2019s guard much faster.' },
};

/* ============================== moves ============================== */
export const MOVES = {
  breath: {
    name: 'breath',
    act: 'cast',
    dur: 1.0,
    wind: 0.42,
    range: 3.6,
    text: 'A roaring fan that sweeps everything ahead.',
    warn: { shape: ['cone', 0.52], r: 4.8, at: 'self' },
    run(F, c, tg, k, aim) {
      const R = 4.6 * k.big,
        G = F.G;
      let tick = 0;
      G.audio.play('breath', { at: c.pos, el: k.el });
      F.add((dt, t) => {
        if (c.gone || c.hp <= 0) return false;
        if (tg?.alive && c.team === 'ally') aim.yaw = c.yaw = angleTo(c.pos, tg.pos);
        const m = c.mouth(a1);
        for (let i = 0; i < 3; i++) {
          const a = aim.yaw + rand(-0.44, 0.44),
            s = rand(6, 10) * k.big;
          spray(G.fx, k.el, m.x, m.y, m.z, Math.sin(a) * s, rand(-0.8, 0.9), Math.cos(a) * s, 0.45);
        }
        tick -= dt;
        if (tick <= 0) {
          tick = 0.13;
          F.within(k.team, c.pos.x, c.pos.z, R, f => {
            if (Math.abs(wrap(angleTo(c.pos, f.pos) - aim.yaw)) < 0.58 || dist2(c.pos, f.pos) < 0.9)
              F.hitWith(c, f, k, 0.24, 3.4, {
                quiet: t > 0.2,
                push: 0.5,
                mark: t < 0.15 || t > 0.55,
              });
          });
        }
        return t < 0.78;
      });
    },
  },
  burst: {
    name: 'burst',
    act: 'slam',
    dur: 0.8,
    wind: 0.36,
    range: 6,
    text: 'Leaps in and goes off like a cracked kiln.',
    warn: { shape: ['circle'], r: 2.9, at: 'target' },
    run(F, c, tg, k, aim) {
      const G = F.G,
        x0 = c.pos.x,
        z0 = c.pos.z,
        L = Math.hypot(aim.x - x0, aim.z - z0),
        go = Math.max(0, L - 0.9) / (L || 1),
        R = 2.8 * k.big;
      F.add((dt, t) => {
        if (c.gone || c.hp <= 0) return false;
        const q = clamp(t / 0.2);
        c.pos.x = x0 + (aim.x - x0) * go * q;
        c.pos.z = z0 + (aim.z - z0) * go * q;
        G.fx.mote(c.center(a1), k.E.glow, 0.7, 0.25);
        if (q < 1) return true;
        const p = c.pos;
        G.fx.marks.add(MARK.wave, p.x, p.z, R * 1.1, k.E.color, 0.42);
        G.fx.burst(c.center(a1), k.el, 34, 1.5);
        G.fx.dust(p, 9, 3);
        G.shake(0.22, p);
        G.audio.play('boom', { at: p, el: k.el });
        F.within(k.team, p.x, p.z, R, f => F.hitWith(c, f, k, 1.3, 20, { heavy: true, push: 5 }));
        return false;
      });
    },
  },
  orbs: {
    name: 'orbs',
    act: 'cast',
    dur: 0.8,
    wind: 0.36,
    range: 8.5,
    text: 'Homing drops that never quite miss.',
    warn: null,
    run(F, c, tg, k, aim) {
      const n = 2 + k.rank,
        G = F.G;
      for (let i = 0; i < n; i++)
        F.later(i * 0.1, () => {
          if (c.gone) return;
          const p = c.head(),
            a0 = aim.yaw + (i - (n - 1) / 2) * 0.7,
            v = V().set(Math.sin(a0) * 6, 3.2, Math.cos(a0) * 6);
          G.audio.play('orb', { at: p, el: k.el });
          let trail = 0;
          F.add((dt, t) => {
            let g = tg?.alive ? tg : null;
            if (!g && c.team === 'ally') {
              let bd = 9;
              for (const f of F.foes(k.team)) {
                const d = Math.hypot(f.pos.x - p.x, f.pos.z - p.z);
                if (f.alive && d < bd) {
                  bd = d;
                  g = f;
                }
              }
            }
            if (g) {
              const q = g.center(a1),
                dx = q.x - p.x,
                dy = q.y - p.y,
                dz = q.z - p.z,
                L = Math.hypot(dx, dy, dz) || 1,
                s = 8.5 + t * 6,
                h = Math.min(1, dt * (c.team === 'wild' ? 1.7 : 5.5 + t * 6));
              v.x += ((dx / L) * s - v.x) * h;
              v.y += ((dy / L) * s - v.y) * h;
              v.z += ((dz / L) * s - v.z) * h;
            }
            p.addScaledVector(v, dt);
            G.fx.mote(p, k.E.glow, 0.62, 0.09);
            G.fx.mote(p, k.E.color, 0.34, 0.3);
            if ((trail -= dt) < 0) {
              trail = 0.05;
              spray(G.fx, k.el, p.x, p.y, p.z, 0, 0, 0, 0.3);
            }
            let done = p.y < groundHeight(p.x, p.z);
            for (const f of F.foes(k.team))
              if (f.alive && f.center(a1).distanceTo(p) < f.radius + 0.4) {
                F.hitWith(c, f, k, 0.5, 7, { push: 1.2 });
                done = true;
                break;
              }
            if (done || t > 2.4) {
              G.fx.burst(p, k.el, 9, 0.8);
              return false;
            }
            return true;
          });
        });
    },
  },
  lance: {
    name: 'lance',
    act: 'cast',
    dur: 0.8,
    wind: 0.4,
    range: 7.5,
    text: 'A straight, piercing jet.',
    warn: { shape: ['line', 0.75], r: 9.5, at: 'self' },
    run(F, c, tg, k, aim) {
      const G = F.G,
        L = 9 * k.big,
        m = c.mouth(),
        y = aim.yaw;
      G.fx.beam(
        m,
        y,
        tg
          ? clamp(Math.atan2(m.y - (tg.pos.y + 0.6), Math.max(1, dist2(m, tg.pos))), -0.3, 0.5)
          : 0.1,
        L,
        0.3 * k.big,
        k.E.color,
        0.55,
      );
      G.audio.play('lance', { at: m, el: k.el });
      let n = 0;
      F.add((dt, t) => {
        if (c.gone) return false;
        if (t < 0.03 + n * 0.17) return n < 3;
        n++;
        for (let i = 0; i < 8; i++) {
          const d = rand(0.5, L);
          spray(
            G.fx,
            k.el,
            m.x + Math.sin(y) * d,
            m.y - 0.1,
            m.z + Math.cos(y) * d,
            rand(-1, 1),
            rand(0.3, 1.5),
            rand(-1, 1),
            0.35,
          );
        }
        for (const f of F.foes(k.team)) {
          if (!f.alive) continue;
          const dx = f.pos.x - m.x,
            dz = f.pos.z - m.z,
            al = dx * Math.sin(y) + dz * Math.cos(y),
            ac = Math.abs(dx * Math.cos(y) - dz * Math.sin(y));
          if (al > -0.6 && al < L && ac < 0.62 + f.radius)
            F.hitWith(c, f, k, 0.52, 7, { push: 1.8, quiet: n > 1, mark: n !== 2 });
        }
        return n < 3;
      });
    },
  },
  cyclone: {
    name: 'cyclone',
    act: 'cast',
    dur: 0.85,
    wind: 0.4,
    range: 7.5,
    text: 'A wandering whirl that drags foes together.',
    warn: { shape: ['circle'], r: 1.9, at: 'target' },
    run(F, c, tg, k, aim) {
      const G = F.G,
        tw = G.fx.twister(k.E.color),
        p = c.pos.clone(),
        R = 1.55 * k.big;
      let tick = 0,
        spr = 0;
      G.audio.play('wind', { at: p, el: k.el });
      F.add((dt, t) => {
        const life = 2.5 + 0.3 * k.rank,
          g = tg?.alive ? tg.pos : aim,
          dx = g.x - p.x,
          dz = g.z - p.z,
          L = Math.hypot(dx, dz),
          s = Math.min(L * 4, c.team === 'wild' ? 3.4 : 6.5);
        if (L > 0.1) {
          p.x += (dx / L) * s * dt;
          p.z += (dz / L) * s * dt;
        }
        p.y = groundHeight(p.x, p.z);
        if (tw) {
          tw.o.position.copy(p);
          tw.o.scale.set(R * 0.95, 1.05 * k.big, R * 0.95);
          tw.o.material.uniforms.uA.value = clamp(t * 5) * clamp((life - t) * 3);
        }
        if ((spr -= dt) < 0) {
          spr = 0.04;
          const a = Math.random() * TAU;
          spray(
            G.fx,
            k.el,
            p.x + Math.cos(a) * R * 0.7,
            p.y + rand(0.1, 1.8),
            p.z + Math.sin(a) * R * 0.7,
            -Math.sin(a) * 5,
            1,
            Math.cos(a) * 5,
            0.4,
          );
        }
        F.within(k.team, p.x, p.z, R * 1.9, f => {
          if (!f.isPlayer) f.push?.((p.x - f.pos.x) * dt * 26, (p.z - f.pos.z) * dt * 26);
        });
        if ((tick -= dt) < 0) {
          tick = 0.32;
          let q = 0;
          F.within(k.team, p.x, p.z, R, f =>
            F.hitWith(c, f, k, 0.24, 4, { quiet: q++ > 0, mark: t < 0.9 || t > 1.8 }),
          );
        }
        if (t < life) return true;
        if (tw) {
          tw.on = false;
          tw.o.visible = false;
        }
        return false;
      });
    },
  },
  dash: {
    name: 'dash',
    act: 'dash',
    dur: 0.75,
    wind: 0.2,
    range: 6.5,
    text: 'Three strikes before the grass has bent.',
    warn: { shape: ['line', 0.85], r: 7, at: 'self' },
    run(F, c, tg, k, aim) {
      const G = F.G;
      let leg = 0,
        t0 = 0,
        sx = c.pos.x,
        sz = c.pos.z,
        ex = sx,
        ez = sz;
      const legs = c.team === 'wild' ? 1 : 2 + (k.rank > 1 ? 1 : 0),
        seen = new Set();
      const plan = () => {
        sx = c.pos.x;
        sz = c.pos.z;
        seen.clear();
        const a = tg?.alive && c.team === 'ally' ? angleTo(c.pos, tg.pos) : aim.yaw,
          d = tg?.alive && c.team === 'ally' ? dist2(c.pos, tg.pos) + 1.8 : 6.2;
        ex = sx + Math.sin(a) * d;
        ez = sz + Math.cos(a) * d;
        c.yaw = a;
        G.audio.play('swish', { at: c.pos, el: k.el });
      };
      plan();
      c.ghost = true;
      F.add((dt, t) => {
        if (c.gone || c.hp <= 0) {
          c.ghost = false;
          return false;
        }
        const q = clamp((t - t0) / 0.17);
        c.pos.x = sx + (ex - sx) * q;
        c.pos.z = sz + (ez - sz) * q;
        const m = c.center(a1);
        G.fx.mote(m, k.E.glow, 0.95, 0.22);
        spray(G.fx, k.el, m.x, m.y, m.z, rand(-1, 1), rand(0, 1), rand(-1, 1), 0.35);
        F.within(k.team, c.pos.x, c.pos.z, 0.75, f => {
          if (!seen.has(f)) {
            seen.add(f);
            F.hitWith(c, f, k, 0.62, 9, { push: 2 });
          }
        });
        if (q < 1) return true;
        G.world.confine(c.pos, c.radius);
        if (++leg < legs) {
          t0 = t + 0.05;
          plan();
          return true;
        }
        c.ghost = false;
        return false;
      });
    },
  },
  spikes: {
    name: 'spikes',
    act: 'slam',
    dur: 0.8,
    wind: 0.4,
    range: 6.5,
    text: 'The ground rises in a jagged line.',
    warn: { shape: ['line', 0.9], r: 8, at: 'self' },
    run(F, c, tg, k, aim) {
      const G = F.G,
        n = Math.round(8 * k.big),
        y = aim.yaw,
        x0 = c.pos.x,
        z0 = c.pos.z,
        seen = new Set(),
        col = k.el === 'stone' ? 0xa8977c : k.E.color;
      G.shake(0.14, c.pos);
      G.audio.play('rumble', { at: c.pos });
      for (let i = 1; i <= n; i++) {
        const d = 0.5 + i * 0.92,
          X = x0 + Math.sin(y) * d,
          Z = z0 + Math.cos(y) * d;
        F.later(i * 0.05, () => {
          for (let j = 0; j < 2; j++)
            G.fx.spikes.add(
              X + rand(-0.42, 0.42),
              Z + rand(-0.42, 0.42),
              rand(0.75, 1.2) * (0.8 + (i / n) * 0.5),
              col,
              0,
              0.5,
            );
          const p = a1.set(X, groundHeight(X, Z), Z);
          G.fx.burst(p, k.el, 4, 0.8, 0.2);
          F.within(k.team, X, Z, 0.85, f => {
            if (!seen.has(f)) {
              seen.add(f);
              F.hitWith(c, f, k, 1.35, 20, { heavy: true, push: 2 });
            }
          });
        });
      }
    },
  },
  quake: {
    name: 'quake',
    act: 'slam',
    dur: 0.9,
    wind: 0.46,
    range: 2.6,
    text: 'One blow that shakes everyone nearby.',
    warn: { shape: ['circle'], r: 3.7, at: 'self' },
    run(F, c, tg, k) {
      const G = F.G,
        p = c.pos,
        R = 3.6 * k.big,
        col = k.el === 'stone' ? 0xa8977c : k.E.color;
      G.fx.marks.add(MARK.wave, p.x, p.z, R * 1.1, k.E.color, 0.5);
      G.fx.dust(p, 14, 4.5);
      G.fx.burst(p, k.el, 22, 1.4, 0.3);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU,
          d = R * rand(0.5, 0.85);
        G.fx.spikes.add(
          p.x + Math.cos(a) * d,
          p.z + Math.sin(a) * d,
          rand(0.55, 0.95),
          col,
          rand(0, 0.1),
          0.4,
        );
      }
      G.shake(0.34, p);
      G.audio.play('boom', { at: p, el: k.el });
      F.within(k.team, p.x, p.z, R, f => {
        F.hitWith(c, f, k, 1.2, 26, { heavy: true, push: 4 });
        if (f.st && !f.isBoss && !f.isPlayer) f.st.stun = 0.6;
      });
    },
  },
};
export const moveName = (el, id) => ELEMENTS[el].name + ' ' + MOVES[id].name;

/* a puff of the right stuff */
function spray(fx, el, x, y, z, vx, vy, vz, life) {
  const E = ELEMENTS[el] || ELEMENTS.prism,
    big = rand(0.2, 0.5);
  if (el === 'ember' || el === 'magma')
    fx.add.add(
      x,
      y,
      z,
      vx,
      vy + 0.6,
      vz,
      life * rand(0.7, 1.2),
      big * 1.2,
      Math.random() < 0.6 ? E.color : E.glow,
      { drag: 1.4, grav: -1.5, grow: 0.7 },
    );
  else if (el === 'tide')
    fx.add.add(
      x,
      y,
      z,
      vx,
      vy,
      vz,
      life * rand(0.8, 1.3),
      big * 0.8,
      Math.random() < 0.6 ? E.color : E.glow,
      { drag: 0.8, grav: 5, shape: Math.random() < 0.3 ? SHAPE.ring : SHAPE.glow },
    );
  else if (el === 'stone' || el === 'dune')
    fx.mat.add(
      x,
      y,
      z,
      vx,
      vy + 0.4,
      vz,
      life * rand(0.8, 1.4),
      big * 0.75,
      Math.random() < 0.6 ? E.dye : E.color,
      { drag: 1, grav: 6, shape: Math.random() < 0.6 ? SHAPE.puff : SHAPE.shard, spin: 5 },
    );
  else if (el === 'steam')
    fx.mat.add(
      x,
      y,
      z,
      vx * 0.7,
      vy + 0.3,
      vz * 0.7,
      life * 1.6,
      big * 1.3,
      Math.random() < 0.6 ? 0xfff1ec : 0xf3c6c6,
      { drag: 1.6, grow: 1.1, shape: SHAPE.puff, a: 0.6 },
    );
  else if (el === 'storm')
    fx.add.add(
      x,
      y,
      z,
      vx * 1.2,
      vy,
      vz * 1.2,
      life * 0.6,
      big * 1.5,
      Math.random() < 0.6 ? E.color : 0xffffff,
      { drag: 2, shape: SHAPE.spark, spin: 12 },
    );
  else if (el === 'bloom')
    fx.mat.add(
      x,
      y,
      z,
      vx * 0.8,
      vy + 0.3,
      vz * 0.8,
      life * 1.6,
      big * 0.65,
      Math.random() < 0.5 ? 0xf48fb8 : 0x8fd05a,
      { drag: 1.6, grav: 1.5, shape: SHAPE.leaf, spin: 8 },
    );
  else if (el === 'frost')
    fx.add.add(
      x,
      y,
      z,
      vx,
      vy,
      vz,
      life * 1.1,
      big * 0.7,
      Math.random() < 0.5 ? E.color : 0xffffff,
      { drag: 1.3, grav: 2, shape: Math.random() < 0.5 ? SHAPE.shard : SHAPE.spark, spin: 7 },
    );
  else if (el === 'gale')
    fx.add.add(
      x,
      y,
      z,
      vx,
      vy,
      vz,
      life * 0.9,
      big * 1.6,
      Math.random() < 0.5 ? E.color : 0xeffff6,
      { drag: 1.2, shape: SHAPE.streak, rot: Math.atan2(vz, vx), spin: 3 },
    );
  else
    fx.add.add(
      x,
      y,
      z,
      vx,
      vy,
      vz,
      life,
      big,
      [0xff9a7a, 0x8fe8ff, 0xc9ffb0, 0xffe08a, 0xd9b8ff][Math.floor(Math.random() * 5)],
      { drag: 1.5, shape: SHAPE.spark, spin: 6 },
    );
}
