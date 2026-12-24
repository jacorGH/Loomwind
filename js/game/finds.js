// FINDS — gourds that pop, cotton that grows back, bundles to untie and lost buttons to look for.
// Where they lie is worked out once from the shape of the land, always the same way.
import * as THREE from '../three.js';
import { ZONES, SPOTS, pathDist } from '../world/layout.js';
import { groundHeight, edgeDist } from '../world/ground.js';
import { envMaterial } from '../world/envlook.js';
import { gourd, cotton, bundle, button } from '../world/oddments.js';
import { ELEMENTS } from '../kin/elements.js';
import { rng } from '../kin/body.js';
import { LOOT } from '../config.js';
import { SHAPE } from './fx.js';
import { CHARMS } from './charms.js';
import { BUILDINGS } from './village.js';
import { clamp, dist2, pick, rand } from '../core/util.js';

const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(0, 0, 0, 'YXZ'),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _c = new THREE.Color();
const FAR = 44; // they are not drawn further away than this

/* how many of each lie in every place */
const PLACES = {
  //        gourds, cotton, bundles, buttons
  hub: [5, 0, 0, 3],
  first: [8, 3, 1, 3],
  ember: [8, 7, 2, 3],
  tide: [8, 7, 2, 3],
  gale: [8, 7, 2, 3],
  stone: [8, 7, 2, 3],
  gate: [3, 0, 1, 0],
  hem: [4, 0, 1, 2],
};
const DYES = [0xe8a838, 0xd8512d, 0x3fa7d6, 0x7cc653, 0xb4508a, 0x86d9b4, 0xf1e3c0, 0x7a6fd0];

/* many copies of one small thing, drawn in one go */
class Lot {
  constructor(scene, geo, cap, shadow) {
    this.items = [];
    this.cap = cap;
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    this.tint.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aTint', this.tint);
    const m = (this.m = new THREE.InstancedMesh(
      geo,
      envMaterial({ tint: true, moss: false }),
      cap,
    ));
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.count = 0;
    m.frustumCulled = false;
    m.castShadow = !!shadow;
    m.receiveShadow = true;
    scene.add(m);
  }
  draw(eye) {
    let n = 0;
    for (const o of this.items) {
      if (o.off || n >= this.cap || Math.hypot(o.x - eye.x, o.z - eye.z) > FAR) continue;
      const pop = o.pop ?? 1;
      _m.compose(
        _p.set(o.x, o.y + (o.lift || 0), o.z),
        _q.setFromEuler(_e.set(o.tilt || 0, o.yaw, o.lean || 0)),
        _s.set(o.s * pop * (o.fat || 1), o.s * pop * (2 - (o.fat || 1)), o.s * pop * (o.fat || 1)),
      );
      this.m.setMatrixAt(n, _m);
      this.tint.setXYZ(n, o.tint[0], o.tint[1], o.tint[2]);
      n++;
    }
    this.m.count = n;
    this.m.visible = n > 0;
    if (n) this.m.instanceMatrix.needsUpdate = this.tint.needsUpdate = true;
  }
}

export class Finds {
  constructor(G) {
    this.G = G;
    const s = G.scene;
    this.gourds = new Lot(s, gourd(), 60, true);
    this.cotton = new Lot(s, cotton(), 30, false);
    this.bundles = new Lot(s, bundle(), 8, true);
    this.buttons = new Lot(s, button(), 12, false);
    this.scatter();
    this.pingT = 0;
  }
  /* find a home for everything: on the land, not in anyone's way */
  scatter() {
    const R = rng(4711),
      B = this.G.world.blockers,
      used = [...SPOTS.shrines, SPOTS.elder, SPOTS.weaverA, SPOTS.weaverB, SPOTS.spring, SPOTS.gate]
        .map(([x, z]) => ({ x, z, r: 2.6 }))
        .concat({ x: SPOTS.loom[0], z: SPOTS.loom[1], r: 7.5 })
        .concat(Object.values(BUILDINGS).map(b => ({ x: b.at[0], z: b.at[1], r: b.r + 0.6 })));
    const free = (x, z, room) => {
      const p = { x, z };
      B.push(p, 0.45);
      return (
        Math.hypot(p.x - x, p.z - z) < 0.01 &&
        groundHeight(x, z) > -0.4 &&
        used.every(o => Math.hypot(o.x - x, o.z - z) > o.r + room)
      );
    };
    /* o: edge = how close to the thicket [from, to], off = at least this far from the path */
    const spot = (zone, o) => {
      const Z = ZONES[zone];
      for (let i = 0; i < 900; i++) {
        const loose = i / 900,
          a = R() * 6.283,
          d = Math.sqrt(R()) * (Z.r + 1),
          x = Z.x + Math.cos(a) * d,
          z = Z.z + Math.sin(a) * d,
          e = -edgeDist(x, z);
        if (e < o.edge[0] || e > o.edge[1] + loose * 5) continue;
        if (o.off && pathDist(x, z) < o.off * (1 - loose)) continue;
        if (!free(x, z, o.room ?? 0.6)) continue;
        return [x, z];
      }
      return null;
    };
    const place = (lot, x, z, o = {}) => {
      const it = {
        x,
        z,
        y: groundHeight(x, z) + (o.y || 0),
        yaw: R() * 6.283,
        s: (o.s || 1) * (0.85 + 0.3 * R()),
        tint: [1, 1, 1],
        i: lot.items.length,
        ...o.more,
      };
      lot.items.push(it);
      used.push({ x, z, r: o.r ?? 0.6 });
      return it;
    };
    const tint = hex => {
      _c.set(hex);
      return [_c.r, _c.g, _c.b];
    };
    for (const zone in PLACES) {
      const [g, c, b, u] = PLACES[zone];
      // gourds stand together in twos and threes
      for (let left = g; left > 0;) {
        const at = spot(zone, { edge: [1.1, 3.4], room: 1.4 });
        if (!at) break;
        const n = Math.min(left, 2 + Math.round(R()));
        for (let i = 0; i < n; i++) {
          const a = R() * 6.283,
            x = at[0] + Math.cos(a) * i * 0.62,
            z = at[1] + Math.sin(a) * i * 0.62;
          place(this.gourds, x, z, { y: -0.03, r: 0.2 });
        }
        left -= n;
      }
      for (let i = 0; i < c; i++) {
        const at = spot(zone, { edge: [1.3, 8], room: 1.5 }),
          el = zone === 'first' ? ['ember', 'tide', 'gale', 'stone'][i % 4] : zone;
        if (at)
          place(this.cotton, ...at, { s: 1.05, more: { el, tint: tint(ELEMENTS[el].color) } });
      }
      for (let i = 0; i < b; i++) {
        const at = spot(zone, { edge: [0.9, 1.9], off: 9, room: 3 });
        if (at)
          place(this.bundles, ...at, {
            r: 1,
            more: { id: `${zone}${i}`, kept: true, zone, tint: [1, 1, 1] },
          });
      }
      for (let i = 0; i < u; i++) {
        const at = spot(zone, { edge: [0.75, 1.7], off: 6.5, room: 3.5 });
        if (at)
          place(this.buttons, ...at, {
            y: 0.62,
            r: 0.6,
            more: {
              id: `${zone}${i}`,
              zone,
              s: 1,
              tint: tint(DYES[this.buttons.items.length % DYES.length]),
            },
          });
      }
    }
    this.count = this.buttons.items.length;
  }

  /* a game begins: hide what it has already found */
  start(s) {
    this.bundles.items = this.bundles.items.filter(b => b.kept);
    for (const lot of [this.gourds, this.cotton])
      for (const o of lot.items) Object.assign(o, { off: false, pop: 1, wait: 0, fat: 1 });
    this.sweep();
    for (const b of this.bundles.items)
      Object.assign(b, { off: s.bundles.includes(b.id), pop: 1, fat: 1, open: false });
    for (const b of this.buttons.items)
      Object.assign(b, { off: !!s.giantsMode || s.buttons.includes(b.id), pop: 1 });
  }
  /* what is still hidden in a place, for the map */
  left(zone) {
    return this.buttons.items.filter(b => b.zone === zone && !b.off).length;
  }
  total(zone) {
    return this.buttons.items.filter(b => b.zone === zone).length;
  }

  /* ---------- breaking and picking ---------- */
  /* everything breakable within r of a place. yaw and arc keep it to what is in front of you */
  smash(x, z, r, yaw, arc) {
    let n = 0;
    for (const lot of [this.gourds, this.cotton])
      for (const o of lot.items) {
        if (o.off || o.wait > 0) continue;
        const dx = o.x - x,
          dz = o.z - z,
          d = Math.hypot(dx, dz);
        if (d > r + 0.35) continue;
        if (arc && d > 0.7) {
          const a = Math.atan2(dx, dz) - yaw;
          if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > arc / 2 + 0.3) continue;
        }
        if (lot === this.gourds) this.pop(o);
        else this.harvest(o);
        n++;
      }
    return n;
  }
  pop(o) {
    const G = this.G;
    o.off = true;
    o.wait = LOOT.regrow * rand(0.8, 1.3);
    const c = _p.set(o.x, o.y + 0.4, o.z).clone();
    for (let i = 0; i < 9; i++)
      G.fx.mat.add(
        c.x,
        c.y + rand(-0.2, 0.2),
        c.z,
        rand(-3, 3),
        rand(2, 5),
        rand(-3, 3),
        rand(0.4, 0.7),
        rand(0.16, 0.3),
        i % 3 ? 0xd9a25c : 0xf1e3c0,
        { shape: SHAPE.shard, grav: 13, spin: rand(-9, 9) },
      );
    G.fx.dust(c, 4, 1.4, 0xe2c79a);
    G.audio.play('pot', { at: c });
    G.haptic(7);
    G.loot.drop('tuft', c, Math.round(rand(1, 3.4) * G.loot.greed));
    if (Math.random() < LOOT.potHeal && G.player.hp < G.player.maxHp) G.dropMote('heal', c);
    if (!G.army && Math.random() < LOOT.potSilk && G.save.spools < G.maxSpools)
      G.dropMote('silk', c);
    G.chain.keep(2);
    if (G.chain.n) G.chain.add(1, 'pot');
    G.tell('pot');
  }
  harvest(o) {
    const G = this.G,
      c = _p.set(o.x, o.y + 0.7, o.z).clone();
    o.wait = LOOT.regrow * rand(1, 1.6);
    o.pop = 0.35;
    G.fx.burst(c, o.el, 8, 0.7);
    G.audio.play('pluck', { at: c });
    G.haptic(6);
    G.loot.drop(o.el, c, 1 + (Math.random() < 0.35 ? 1 : 0));
    G.tell('picked', o.el);
  }

  /* ---------- a cellar full of gourds, in a Long Night ---------- */
  strew(n, x, z, r) {
    for (let i = 0; i < n; i++) {
      const p = { x, z };
      for (let k = 0; k < 20; k++) {
        const a = rand(0, 6.283),
          d = Math.sqrt(Math.random()) * r;
        p.x = x + Math.cos(a) * d;
        p.z = z + Math.sin(a) * d;
        this.G.world.confine(p, 0.6);
        if (this.gourds.items.every(o => o.off || dist2(o, p) > 1.1)) break;
      }
      this.gourds.items.push({
        ...p,
        y: groundHeight(p.x, p.z) - 0.03,
        yaw: rand(0, 6.28),
        s: rand(0.95, 1.3),
        tint: [1, 1, 1],
        pop: 0.02,
        strewn: true,
      });
    }
  }
  /* how many of them still stand */
  get strewn() {
    return this.gourds.items.filter(o => o.strewn && !o.off).length;
  }
  sweep() {
    this.gourds.items = this.gourds.items.filter(o => !o.strewn);
  }

  /* ---------- bundles ---------- */
  /* leave one somewhere: the prize for something you did. o.loot = what is inside */
  leave(x, z, o = {}) {
    const p = { x, z };
    this.G.world.confine(p, 0.6);
    const b = {
      x: p.x,
      z: p.z,
      y: groundHeight(p.x, p.z),
      yaw: rand(0, 6.28),
      s: o.big ? 1.35 : 1.05,
      tint: [1, 1, 1],
      pop: 0.01,
      born: 0,
      ...o,
    };
    this.bundles.items.push(b);
    this.G.fx.silk(b, 26, 3, 0.4);
    this.G.audio.play('bundle', { at: b });
    return b;
  }
  near(P) {
    let best = null,
      bd = 1.9;
    for (const b of this.bundles.items) {
      const d = dist2(b, P);
      if (!b.off && !b.open && d < bd) {
        bd = d;
        best = b;
      }
    }
    return best && [bd, { icon: 'bundle', text: 'Untie', do: () => this.untie(best) }];
  }
  untie(b) {
    const G = this.G,
      s = G.save;
    b.open = true;
    b.openT = 0;
    const c = new THREE.Vector3(b.x, b.y + 0.8, b.z);
    if (b.kept) s.bundles.push(b.id);
    G.player.rig.play('cast', 0.5);
    G.audio.play('untie', { at: c });
    G.fight.later(0.28, () => {
      G.fx.silk(c, 34, 4, 0.2);
      G.audio.play('bundleOpen', { at: c });
      G.haptic([12, 30, 20]);
      G.loot.burst(c, b.loot || this.inside(b), { wide: 1.15 });
      if (b.charm !== null) this.charm(b, c);
      b.done?.();
    });
    G.tell('bundle');
    G.store();
  }
  /* what a hidden bundle holds: more the further out it lies */
  inside(b) {
    const Z = ZONES[b.zone] || {},
      far = Z.level ? Z.level[1] : 2,
      out = { tuft: Math.round((18 + far * 4) * this.G.loot.greed) };
    if (['ember', 'tide', 'gale', 'stone'].includes(b.zone)) out[b.zone] = 3;
    return out;
  }
  /* some hold a charm you do not have yet */
  charm(b, c) {
    const G = this.G,
      s = G.save;
    if (G.army) return;
    if (b.charm === undefined && Math.random() > LOOT.bundleCharm) return;
    const L = CHARMS.filter(q => !s.charms.includes(q.id));
    if (!L.length) return G.loot.drop('moon', c, 1);
    G.gainCharm(pick(L).id);
  }

  /* ---------- all the time ---------- */
  update(dt) {
    const G = this.G,
      P = G.player.pos;
    for (const o of this.gourds.items)
      if (o.wait > 0) {
        o.wait -= dt;
        if (o.wait <= 0 && dist2(o, P) < 14) o.wait = 4; // not while you are looking
        if (o.wait <= 0 && !o.strewn) Object.assign(o, { off: false, pop: 0.05 });
      } else if (o.pop < 1) o.pop = Math.min(1, o.pop + dt * 1.5);
    for (const o of this.cotton.items) {
      if (o.wait > 0) {
        o.wait -= dt;
        continue;
      }
      if (o.pop < 1) o.pop = Math.min(1, o.pop + dt * 0.8);
      else if (dist2(o, P) < 0.75 && !G.player.down) this.harvest(o); // brush past to pick it
    }
    for (let i = this.bundles.items.length - 1; i >= 0; i--) {
      const b = this.bundles.items[i];
      if (b.pop < 1 && !b.open) b.pop = Math.min(1, b.pop + dt * 2.6);
      if (b.open && !b.off) {
        b.openT += dt;
        b.fat = b.openT < 0.28 ? 1 - Math.sin((b.openT / 0.28) * 3.14) * 0.25 : 1.2;
        b.pop = clamp(1 - (b.openT - 0.34) / 0.25, 0.001, 1);
        if (b.openT > 0.6) {
          b.off = true;
          if (!b.kept) this.bundles.items.splice(i, 1);
        }
      }
      if (!b.off && !b.open && dist2(b, P) < 7) G.tip('bundle');
      if (!b.off && !b.open && dist2(b, P) < 18 && Math.random() < dt * 5)
        G.fx.mote(
          _p.set(b.x + rand(-0.6, 0.6), b.y + rand(0.3, 1.5), b.z + rand(-0.6, 0.6)),
          0xffe2a0,
          0.3,
          0.8,
        );
    }
    // lost buttons turn and glint, and ring softly when you are getting warm
    let warm = 99;
    for (const b of this.buttons.items) {
      if (b.off) continue;
      const d = dist2(b, P);
      if (d > 22) continue;
      b.yaw += dt * 1.6;
      b.lift = 0.09 * Math.sin(b.yaw * 1.7);
      warm = Math.min(warm, d);
      if (Math.random() < dt * 3)
        G.fx.mote(
          _p.set(b.x + rand(-0.3, 0.3), b.y + rand(-0.3, 0.4), b.z + rand(-0.3, 0.3)),
          0xfff3c4,
          0.26,
          0.6,
        );
      if (d < 1.1 && !G.player.down) this.pocket(b);
    }
    if (warm < 9 && (G.army || G.quest > G.Q.calm)) G.tip('button'); // not before your first fight
    if (warm < 9 && (this.pingT -= dt) <= 0) {
      this.pingT = 0.7 + warm * 0.16;
      G.audio.play('glint', { v: clamp(1.1 - warm / 10, 0.15, 1), n: warm });
    }
  }
  pocket(b) {
    const G = this.G,
      s = G.save;
    b.off = true;
    s.buttons.push(b.id);
    const c = _p.set(b.x, b.y, b.z).clone();
    G.fx.silk(c, 22, 3, 0);
    G.audio.play('button');
    G.haptic([10, 30, 14]);
    G.loot.drop('tuft', c, Math.round(12 * G.loot.greed));
    G.foundButton(b);
  }
  draw() {
    const eye = this.G.camera.position;
    for (const lot of [this.gourds, this.cotton, this.bundles, this.buttons]) lot.draw(eye);
  }
}
