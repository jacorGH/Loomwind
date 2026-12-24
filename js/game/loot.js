// LOOT — what drops, how it hops and flies to you, and the purse it ends up in.
//   tuft                      what everything costs: stitches, buildings, charms
//   ember tide gale stone     fibers, from wild kin and plants of that element
//   moon                      moonthread, from golden kin, falling stars and the Long Night
import * as THREE from '../three.js';
import { ramp } from '../kin/look.js';
import { ELEMENTS, BASE_ELEMENTS } from '../kin/elements.js';
import { LOOT, NIGHT } from '../config.js';
import { groundHeight } from '../world/ground.js';
import { clamp, rand, TAU } from '../core/util.js';

const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _c = new THREE.Color();
const ROOM = 130;
const WOOL = [0xfff3d6, 0xffe2b8, 0xf6d3dd, 0xdfeedd, 0xd9e4f7];

export const LOOT_NAMES = {
  tuft: 'Tufts',
  ember: 'Ember fiber',
  tide: 'Tide fiber',
  gale: 'Gale fiber',
  stone: 'Stone fiber',
  moon: 'Moonthread',
};
export const lootColor = k =>
  k === 'tuft' ? 0xf6e3bd : k === 'moon' ? 0xcdbbff : ELEMENTS[k].color;

export class Loot {
  constructor(G) {
    this.G = G;
    this.items = [];
    this.streak = 0;
    this.streakT = 0;
    const puff = new THREE.IcosahedronGeometry(0.15, 1),
      P = puff.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const k = 1 + 0.22 * Math.sin(P.getX(i) * 40) * Math.cos(P.getY(i) * 37 + P.getZ(i) * 31);
      P.setXYZ(i, P.getX(i) * k, P.getY(i) * k * 0.86, P.getZ(i) * k);
    }
    puff.computeVertexNormals();
    const hank = new THREE.TorusKnotGeometry(0.1, 0.042, 26, 5, 2, 3);
    this.sets = [puff, hank].map(geo => {
      const mat = new THREE.MeshToonMaterial({
          gradientMap: ramp,
          emissive: 0xffffff,
          emissiveIntensity: 0.16,
        }),
        m = new THREE.InstancedMesh(geo, mat, ROOM);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, _c.set(0xffffff));
      m.count = 0;
      m.frustumCulled = false;
      G.scene.add(m);
      return m;
    });
  }
  /* into the purse with everything that still lies about: nothing is ever lost */
  gather() {
    const sum = {};
    for (const m of this.items) sum[m.kind] = (sum[m.kind] || 0) + m.n;
    this.clear();
    for (const k in sum) this.give(k, sum[k]);
  }
  clear() {
    this.items.length = 0;
    for (const m of this.sets) m.count = 0;
  }

  /* let something hop out of a place. n = how much it is worth in total */
  drop(kind, p, n = 1, o = {}) {
    if (n <= 0) return;
    const pieces = Math.min(kind === 'tuft' ? 9 : 5, Math.max(1, Math.round(n)));
    for (let i = 0; i < pieces; i++) {
      if (this.items.length >= ROOM) return this.give(kind, n);
      const a = rand(0, TAU),
        s = rand(1.4, 3.4) * (o.wide || 1),
        worth = Math.floor(n / pieces) + (i < Math.round(n) % pieces ? 1 : 0);
      this.items.push({
        kind,
        n: worth,
        x: p.x,
        y: (p.y ?? groundHeight(p.x, p.z)) + (o.up || 0),
        z: p.z,
        vx: Math.sin(a) * s,
        vz: Math.cos(a) * s,
        vy: rand(4.2, 6.8),
        t: -i * 0.018,
        spin: rand(-6, 6),
        a: rand(0, TAU),
        size: rand(0.85, 1.2) * (kind === 'moon' ? 1.25 : 1),
        color: kind === 'tuft' ? WOOL[(Math.random() * WOOL.length) | 0] : lootColor(kind),
        fly: 0,
      });
    }
  }
  /* several kinds at once: { tuft: 12, ember: 2 } */
  burst(p, table, o) {
    for (const k in table) this.drop(k, p, table[k], o);
  }
  /* what a calmed wild kin leaves behind */
  fromKin(w, c) {
    const lv = w.kin.level,
      rich =
        (w.king ? 6 : w.elite ? 3.5 : w.kin.gene.gilt ? 6 : 1) * (this.G.night ? NIGHT.loot : 1);
    this.drop('tuft', c, Math.round((LOOT.kin + LOOT.perLevel * lv) * rich * this.greed));
    if (this.G.army) return; // nobody needs fibers there
    for (const el of new Set([...Object.keys(w.kin.gene.mix)]))
      if (Math.random() < LOOT.fiber * rich) this.drop(el, c, rich > 1 ? 3 : 1);
    if (w.kin.gene.gilt) this.drop('moon', c, 1);
  }
  get greed() {
    return (1 + this.G.perk('tufts')) * this.G.perks.ease.tufts;
  }

  /* straight into the purse */
  give(kind, n) {
    n = Math.round(n);
    if (n <= 0) return;
    const s = this.G.save;
    if (kind === 'tuft') s.tufts += n;
    else if (kind === 'moon') s.moon += n;
    else s.fibers[kind] += n;
    if (kind === 'tuft') s.stats.tufts = (s.stats.tufts || 0) + n;
    const haul = this.G.night?.won; // what the morning after tells you about
    if (haul && kind === 'tuft') haul.tufts += n;
    if (haul && kind === 'moon') haul.moon += n;
    this.G.flow?.got(kind, n);
    this.G.tell(kind === 'tuft' ? 'tufts' : kind === 'moon' ? 'moonthread' : 'fiber', { kind, n });
  }
  /* can you pay for this? cost: { tufts, moon, ember, ... } */
  has(cost) {
    const s = this.G.save;
    return Object.entries(cost).every(([k, n]) =>
      k === 'tufts' || k === 'moon' ? s[k] >= n : s.fibers[k] >= n,
    );
  }
  pay(cost) {
    if (!this.has(cost)) return false;
    const s = this.G.save;
    for (const [k, n] of Object.entries(cost))
      if (k === 'tufts' || k === 'moon') s[k] -= n;
      else s.fibers[k] -= n;
    this.G.flow?.purse();
    return true;
  }

  update(dt) {
    const G = this.G,
      P = G.player,
      reach = LOOT.magnet + G.perk('magnet'),
      calm = !G.fighting; // once it is quiet, everything comes to you by itself
    if ((this.streakT -= dt) <= 0) this.streak = 0;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const m = this.items[i];
      m.t += dt;
      if (m.t < 0) continue;
      m.a += m.spin * dt;
      const d = Math.hypot(m.x - P.pos.x, m.z - P.pos.z);
      if (!m.fly && m.t > 0.55 && !P.down && (d < reach || (calm && m.t > 0.8 && d < 16)))
        m.fly = 0.001;
      if (m.fly) {
        m.fly += dt;
        const s = Math.min(1, dt * (3 + m.fly * 22)),
          up = Math.max(0, 1 - m.fly * 2.4);
        m.x += (P.pos.x - m.x) * s;
        m.z += (P.pos.z - m.z) * s;
        m.y += (P.pos.y + 0.8 + up - m.y) * s;
        if (Math.random() < dt * 24) G.fx.mote(_p.set(m.x, m.y, m.z), m.color, 0.22, 0.25);
        if (d < 0.55 || m.fly > 1.4) {
          this.items.splice(i, 1);
          this.pick(m);
        }
        continue;
      }
      m.vy -= 17 * dt;
      m.x += m.vx * dt;
      m.z += m.vz * dt;
      m.y += m.vy * dt;
      const g = groundHeight(m.x, m.z) + 0.13;
      if (m.y < g) {
        m.y = g;
        m.vy = Math.abs(m.vy) > 1.4 ? -m.vy * 0.42 : 0;
        m.vx *= 0.55;
        m.vz *= 0.55;
        m.spin *= 0.6;
      }
      if (m.t > 45) this.items.splice(i, 1);
    }
  }
  pick(m) {
    const G = this.G;
    // each one in a row plays the next note
    G.audio.play('pick', { n: this.streak, el: m.kind === 'tuft' ? null : m.kind });
    this.streak = Math.min(14, this.streak + 1);
    this.streakT = 0.7;
    this.give(m.kind, m.n);
    if (G.perk('tuftHeal') && m.kind === 'tuft')
      G.player.hp = Math.min(G.player.maxHp, G.player.hp + G.perk('tuftHeal') * m.n);
  }

  /* once a frame */
  draw() {
    const eye = this.G.camera.position,
      n = [0, 0];
    for (const m of this.items) {
      if (m.t < 0 || Math.hypot(m.x - eye.x, m.z - eye.z) > 40) continue;
      const k = m.kind === 'tuft' ? 0 : 1,
        M = this.sets[k],
        bob = m.fly ? 0 : 0.05 * Math.sin(m.t * 5 + m.a),
        s = m.size * clamp(m.t * 6, 0.2, 1);
      _m.compose(
        _p.set(m.x, m.y + bob, m.z),
        _q.setFromEuler(_e.set(m.a * 0.6, m.a, m.a * 0.3)),
        _s.setScalar(s),
      );
      M.setMatrixAt(n[k], _m);
      M.setColorAt(n[k]++, _c.set(m.color));
    }
    this.sets.forEach((M, k) => {
      M.count = n[k];
      M.visible = n[k] > 0;
      if (!n[k]) return;
      M.instanceMatrix.needsUpdate = true;
      M.instanceColor.needsUpdate = true;
    });
  }
}
export const FIBERS = BASE_ELEMENTS;
