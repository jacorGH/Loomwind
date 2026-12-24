// VILLAGE — what Lanternroot grows into. You pay with tufts and fibers, and every building gives you
// something new to do. The buildings are sculpted in world/buildings.js.
//
// at = where it stands, yaw = which way its door faces, r = the room it takes.
// levels = what each step costs and what it brings. when = it only shows up once this is true.
import * as THREE from '../three.js';
import { SPOTS } from '../world/layout.js';
import { groundHeight } from '../world/ground.js';
import { envMaterial } from '../world/envlook.js';
import { den, garden, dyehouse, bench, moondoor, moonlight, plot } from '../world/buildings.js';
import { Actor } from './actor.js';
import { natureOf } from './bonds.js';
import { MARK } from './fx.js';
import { Q, RING_SHUT } from './story.js';
import { threadsOf } from '../kin/elements.js';
import { elementOf } from '../kin/genome.js';
import { clamp, dist2, rand, TAU } from '../core/util.js';

// prettier-ignore
export const BUILDINGS = {
  den: {
    name: 'The Den',
    icon: 'den',
    at: [-7.6, 74.1],
    yaw: 2.6,
    r: 2.0,
    make: den,
    when: G => G.quest >= Q.gather,
    levels: [
      { cost: { tufts: 40 }, text: 'Kin that stay at home come out to play. Pet them, and win their hearts.' },
      { cost: { tufts: 140, ember: 5, stone: 5 }, text: 'Kin at home learn as much as the ones who walk with you.' },
    ],
  },
  garden: {
    name: 'The Garden',
    icon: 'garden',
    at: [5.0, 75.3],
    yaw: Math.PI,
    r: 2.1,
    make: garden,
    when: G => G.save.built.den,
    levels: [
      { cost: { tufts: 55, tide: 4, stone: 3 }, text: 'Grows treats. A treat warms a kin\u2019s heart and helps it grow.' },
      { cost: { tufts: 130, tide: 7, gale: 7 }, text: 'Treats ripen twice as fast, and more of them.' },
    ],
  },
  dye: {
    name: 'The Dye house',
    icon: 'dye',
    at: [13.2, 63.4],
    yaw: -1.62,
    r: 2.1,
    make: dyehouse,
    when: G => G.quest > Q.weave,
    levels: [
      { cost: { tufts: 70, ember: 4, tide: 4, gale: 3 }, text: 'New colors for your cloak, and for any of your kin.' },
    ],
  },
  bench: {
    name: 'The Charm bench',
    icon: 'bench',
    at: [-13.2, 62.6],
    yaw: 1.5,
    r: 1.35,
    make: bench,
    when: G => G.quest > Q.weave,
    levels: [
      { cost: { tufts: 90, stone: 6, gale: 5 }, text: 'Corrow makes charms for your cloak, if you bring him what he needs.' },
    ],
  },
  loom: {
    name: 'The Loom',
    icon: 'loom',
    at: SPOTS.loom,
    yaw: 0,
    r: 3,
    when: G => G.quest > Q.weave,
    levels: [
      { cost: { tufts: 120, ember: 5, tide: 5, gale: 5, stone: 5 }, text: 'New kin start at three quarters of their parents\u2019 level, and you can ask for another look before you weave.' },
      { cost: { tufts: 260, moon: 2, ember: 8, tide: 8, gale: 8, stone: 8 }, text: 'New kin start at nine tenths of their parents\u2019 level.' },
    ],
  },
  moon: {
    name: 'The Moon door',
    icon: 'door',
    at: [-1.5, 77.2],
    yaw: Math.PI,
    r: 2.2,
    make: moondoor,
    when: G => G.save.kin.some(k => threadsOf(elementOf(k)).length > 1) || G.save.built.moon,
    levels: [{ cost: {}, text: 'It opens on the Long Night: a walk that is different every time.' }],
  },
};
export const TREATS = [
  { most: 4, every: 170 },
  { most: 8, every: 85 },
];
const KEPT = [undefined, 0.75, 0.9]; // share of the parents' level that the Loom keeps
const FOLK = 4; // kin that wander about outside the Den
const YARD = { x: -4.4, z: 70.6, r: 3.6 };

export class Village {
  constructor(G) {
    this.G = G;
    this.homes = {}; // id -> { mesh, block, glow, pop }
    this.plots = {};
    this.folk = [];
    this.built = {};
    this.lit = 0; // how brightly the Moon door glows
    this.mat = null;
  }
  level(id) {
    return this.G.save.built[id] || 0;
  }
  /* the next step of a building, or null when it is finished */
  next(id) {
    return BUILDINGS[id].levels[this.level(id)] || null;
  }
  shows(id) {
    return !this.G.army && (this.level(id) > 0 || !!BUILDINGS[id].when(this.G));
  }
  get kept() {
    return KEPT[this.level('loom')];
  }
  /* something you could pay for right now? */
  affordable() {
    return Object.keys(BUILDINGS).filter(id => {
      const n = this.next(id);
      return n && this.shows(id) && this.G.loot.has(n.cost);
    });
  }

  /* ---------- putting things up ---------- */
  start() {
    for (const id in this.homes) this.show(id, false);
    for (const id in this.plots) this.stake(id, false);
    this.leave();
    if (this.G.army) return;
    for (const id in BUILDINGS) if (this.level(id)) this.show(id, true);
    this.show('moon', true); // that ring has always stood there. Whether it is lit is another matter
    this.lit = this.moonGoal;
    this.G.world.loomRich = this.level('loom');
    this.look();
  }
  /* pegs and a ribbon wherever something could be built */
  look() {
    if (this.G.army) return;
    for (const id in BUILDINGS)
      if (BUILDINGS[id].make && id !== 'moon') this.stake(id, this.shows(id) && !this.level(id));
  }
  /* the light in the Moon door: none at first, a glimmer once it could open, and then all of it */
  get moonGoal() {
    if (this.level('moon')) return 1;
    return this.shows('moon') ? 0.3 + 0.12 * Math.sin(this.G.time * 2.2) : 0;
  }
  stake(id, on) {
    const B = BUILDINGS[id],
      G = this.G;
    if (!this.plots[id]) {
      if (!on) return;
      this.plotGeo ||= plot();
      this.plotMat ||= envMaterial({ moss: false });
      const m = new THREE.Mesh(this.plotGeo, this.plotMat);
      m.position.set(B.at[0], groundHeight(...B.at), B.at[1]);
      m.rotation.y = B.yaw;
      m.scale.set(B.r * 0.72, 1, B.r * 0.72);
      G.scene.add(m);
      this.plots[id] = m;
    }
    this.plots[id].visible = on;
  }
  show(id, on) {
    const B = BUILDINGS[id],
      G = this.G,
      W = G.world;
    if (!B.make) return;
    let h = this.homes[id];
    if (!h) {
      if (!on) return;
      this.mat ||= envMaterial({ see: true, moss: false });
      const [x, z] = B.at,
        y = groundHeight(x, z),
        g = new THREE.Group(),
        m = new THREE.Mesh(B.make(), this.mat);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      if (id === 'moon') {
        const light = moonlight();
        light.position.set(0, 2.0, 0);
        g.add(light);
        this.moonU = light.material.uniforms.uOn;
      }
      g.position.set(x, y - 0.06, z);
      g.rotation.y = B.yaw;
      G.scene.add(g);
      h = this.homes[id] = {
        g,
        y,
        block: id === 'moon' ? this.archBlocks(B) : [W.blockers.add(x, z, B.r)],
        glow: W.glows.add(
          x,
          y + 1.6,
          z,
          id === 'moon' ? 5.4 : 3.2,
          id === 'moon' ? 0x9c86ff : 0xffb86a,
          0,
        ),
      };
    }
    h.g.visible = on;
    h.g.scale.setScalar(1);
    for (const b of h.block) b.off = !on;
    W.glows.set(h.glow, on && id !== 'moon' ? 0.22 : 0); // the Moon door sees to its own
  }
  /* you can walk up to the Moon door, but not through its sides */
  archBlocks(B) {
    const c = Math.cos(B.yaw),
      s = -Math.sin(B.yaw),
      add = (o, r) => this.G.world.blockers.add(B.at[0] + c * o, B.at[1] + s * o, r);
    return [add(-1.9, 0.5), add(1.9, 0.5), add(-0.7, 0.5), add(0.7, 0.5), add(0, 0.5)];
  }

  /* ---------- building ---------- */
  async raise(id) {
    const G = this.G,
      s = G.save,
      B = BUILDINGS[id],
      L = this.next(id);
    if (!L || G.busyTalk || !G.loot.pay(L.cost)) return;
    s.built[id] = this.level(id) + 1;
    G.store();
    G.busyTalk = true;
    try {
      if (Math.hypot(G.player.pos.x - B.at[0], G.player.pos.z - B.at[1]) > 22) await G.travel(-1);
      G.frozen = true;
      G.hud.cinema(true);
      const [x, z] = B.at,
        y = groundHeight(x, z),
        a = B.yaw + 0.42,
        tall = innerHeight > innerWidth,
        d = (B.r + 2.6) * (tall ? 2.1 : 1.5);
      G.cam.shot = {
        t: 0,
        in: 0.9,
        from: new THREE.Vector3(x + Math.sin(a) * d, y + 2.9, z + Math.cos(a) * d),
        at: new THREE.Vector3(x, y + (id === 'moon' ? 1.9 : 1.2), z),
      };
      await G.wait(0.7);
      G.audio.play('build');
      G.haptic([14, 116, 14, 116, 14, 116, 14, 116, 30]);
      const at = new THREE.Vector3(x, y, z);
      for (let i = 0; i < 6; i++) {
        G.fx.dust(at, 6, 2.6);
        G.fx.silk(at, 10, 3, rand(0.2, 1.6));
        await G.wait(0.12);
      }
      if (B.make) {
        this.stake(id, false);
        this.show(id, true);
        if (id !== 'moon') this.pop = { id, t: 0 };
      }
      G.world.loomRich = this.level('loom');
      G.fx.marks.add(MARK.wave, x, z, B.r + 3, 0xffe0a0, 0.8);
      G.fx.silk(at, 60, 6, 1.4);
      G.cam.punch(-3);
      for (const n of G.npcs) n.rig.play('cheer', 1.4);
      G.player.rig.play('cheer', 1.4);
      for (const c of G.skein) if (!c.away) c.rig.play('cheer', 1.3);
      await G.wait(1.9);
    } finally {
      G.hud.cinema(false);
      G.cam.shot = null;
      G.frozen = false;
      G.busyTalk = false;
    }
    if (id === 'moon') s.flags.night = 1;
    this.settle();
    this.look();
    G.hud.prize(B.icon, this.level(id) > 1 ? `${B.name} is better now` : B.name, L.text);
    G.tell('built', id);
    if (id === 'den') G.tip('pet');
    G.store();
  }

  /* ---------- the kin that stay at home ---------- */
  leave() {
    for (const f of this.folk) f.dispose();
    this.folk = [];
  }
  /* call this whenever the skein or the list of kin changes */
  settle() {
    const G = this.G,
      s = G.save;
    if (G.army || !this.level('den') || !this.close) return this.leave();
    const want = s.kin
      .filter(k => !s.skein.includes(k.id))
      .sort((a, b) => (b.bond || 0) - (a.bond || 0) || b.level - a.level)
      .slice(0, G.thrifty || !G.trueShadows ? 2 : FOLK);
    for (const f of this.folk) if (!want.includes(f.kin)) f.dispose();
    this.folk = want.map(k => this.folk.find(f => f.kin === k && !f.gone) || new Homebody(G, k));
  }

  /* ---------- all the time ---------- */
  update(dt) {
    const G = this.G,
      s = G.save;
    if (G.army) return;
    // treats ripen wherever you are
    const T = TREATS[this.level('garden') - 1];
    if (T && (s.ripe || 0) < T.most) s.ripe = Math.min(T.most, (s.ripe || 0) + dt / T.every);
    this.lit += (this.moonGoal - this.lit) * Math.min(1, dt * 1.6);
    if (this.homes.moon) G.world.glows.set(this.homes.moon.glow, 0.12 * this.lit);
    const near = !G.night && dist2(G.player.pos, YARD) < 34;
    if (near !== this.close) {
      this.close = near;
      this.settle();
    }
    for (const f of this.folk) f.update(dt);
    // the night behind the Moon door thins out when the camera gets close: you always see yourself
    if (this.moonU && this.homes.moon.g.visible) {
      const c = G.camera.position,
        p = this.homes.moon.g.position;
      this.moonU.value = this.lit * clamp((Math.hypot(c.x - p.x, c.z - p.z) - 2.6) / 2.6, 0.06, 1);
    }
    if (this.pop) {
      const p = this.pop,
        h = this.homes[p.id];
      p.t += dt;
      const t = clamp(p.t / 0.75),
        k = t >= 1 ? 1 : 1 + Math.sin(t * 9) * Math.exp(-t * 4) * 0.55 - Math.exp(-t * 12);
      h.g.scale.set(2 - k > 0.2 ? k * 0.5 + 0.5 * t : 1, Math.max(0.02, k), k * 0.5 + 0.5 * t);
      if (t >= 1) {
        h.g.scale.setScalar(1);
        this.pop = null;
      }
    }
    if (near && this.level('garden') && Math.floor(s.ripe || 0) > 0 && Math.random() < dt * 4) {
      const [x, z] = BUILDINGS.garden.at;
      G.fx.mote(
        { x: x + rand(-1.3, 1.3), y: groundHeight(x, z) + rand(0.6, 1.2), z: z + rand(-1.3, 1.3) },
        0xff9a8a,
        0.3,
        0.9,
      );
    }
  }
  /* what the button beside your thumb does here */
  near(P) {
    const G = this.G,
      L = [];
    for (const id in BUILDINGS) {
      const B = BUILDINGS[id];
      if (!B.make || (!this.shows(id) && id !== 'moon')) continue;
      const d = Math.hypot(P.x - B.at[0], P.z - B.at[1]) - B.r;
      if (d > 1.7) continue;
      if (id === 'moon' && !this.level(id))
        L.push([
          d,
          this.shows(id)
            ? { icon: 'door', text: 'Open it', do: () => this.raise(id) }
            : { icon: 'eye', text: 'Look', do: () => this.lookAtRing() },
        ]);
      else if (!this.level(id))
        L.push([d + 0.6, { icon: 'village', text: 'Build', do: () => G.hud.openVillage(id) }]);
      else if (id === 'garden') {
        const n = Math.floor(G.save.ripe || 0);
        if (n) L.push([d, { icon: 'berry', text: 'Pick treats', do: () => this.harvest(n) }]);
      } else if (id === 'moon')
        L.push([d, { icon: 'door', text: 'Enter the night', do: () => G.hud.openNight() }]);
      else
        L.push([
          d,
          {
            den: { icon: 'den', text: 'Look in', do: () => G.hud.openSkein() },
            dye: { icon: 'dye', text: 'Dye', do: () => G.hud.openDyes() },
            bench: { icon: 'bench', text: 'Make charms', do: () => G.hud.openCharms() },
          }[id],
        ]);
    }
    return L.sort((a, b) => a[0] - b[0])[0] || null;
  }
  /* before you have woven anybody, the Moon door is just an old ring of stone */
  async lookAtRing() {
    const G = this.G;
    if (G.busyTalk) return;
    G.busyTalk = G.frozen = true;
    try {
      await G.hud.say('The stone ring', RING_SHUT);
    } finally {
      G.busyTalk = G.frozen = false;
    }
  }
  harvest(n) {
    const G = this.G,
      s = G.save;
    s.ripe -= n;
    s.treats += n;
    G.player.rig.play('cast', 0.6);
    G.audio.play('pluck');
    G.haptic([8, 30, 8]);
    const [x, z] = BUILDINGS.garden.at;
    G.fx.burst(new THREE.Vector3(x, groundHeight(x, z) + 0.9, z), 'bloom', 16, 1);
    G.flow.note(
      'treat',
      () =>
        `<i class="ic">${G.flow.pic('berry')}</i><b>${s.treats}</b><small>+${n}</small><span>treats</span>`,
      { color: '#FF8A7A' },
    );
    G.tip('treat');
    G.tell('picked treats', n);
    G.store();
  }
}

/* ---------- a kin with the day off ---------- */
class Homebody extends Actor {
  constructor(G, kin) {
    const a = rand(0, TAU),
      r = rand(0.5, YARD.r);
    super(G, kin, 'home', YARD.x + Math.cos(a) * r, YARD.z + Math.sin(a) * r);
    this.nature = natureOf(kin);
    this.t = rand(1, 6);
    this.to = null;
    this.appear = 0;
    this.km.u.uGone.value = 1;
    this.away = 0;
  }
  update(dt) {
    const G = this.G,
      P = G.player.pos,
      d = dist2(this.pos, P),
      n = this.nature;
    if (this.appear < 1) {
      this.appear = Math.min(1, this.appear + dt * 1.4);
      this.km.u.uGone.value = 1 - this.appear;
    }
    if (!this.km.group.visible) return;
    this.t -= dt;
    if (this.busy <= 0) {
      if (this.to) {
        const q = Math.hypot(this.to.x - this.pos.x, this.to.z - this.pos.z);
        if (q < 0.4 || this.t < -7) this.to = null;
        else
          this.go(
            Math.atan2(this.to.x - this.pos.x, this.to.z - this.pos.z),
            n === 'silly' ? 0.75 : 0.3,
            dt,
            4,
          );
      } else if (this.t < 0) {
        this.t = rand(3, 8);
        this.rig.pose = null;
        const u = Math.random();
        if (u < (n === 'sleepy' ? 0.55 : 0.12)) {
          this.rig.pose = 'rest';
          this.t = rand(7, 15);
        } else if (u < (n === 'proud' || n === 'silly' ? 0.5 : 0.3)) {
          this.rig.play('cheer', 1.2);
          if (d < 14) G.audio.cry(this, 0.35);
        } else {
          const a = rand(0, TAU),
            r = Math.sqrt(Math.random()) * YARD.r,
            shy = n === 'shy' && d < 5,
            come =
              !shy &&
              d < 9 &&
              d > 2.4 &&
              Math.random() < (n === 'curious' || n === 'greedy' ? 0.8 : 0.4);
          this.to = come
            ? { x: P.x + (this.pos.x - P.x) * (1.7 / d), z: P.z + (this.pos.z - P.z) * (1.7 / d) }
            : { x: YARD.x + Math.cos(a) * r, z: YARD.z + Math.sin(a) * r };
        }
      } else if (d < 3 && this.rig.pose !== 'rest')
        this.face(Math.atan2(P.x - this.pos.x, P.z - this.pos.z), dt, 2);
    }
    for (const o of [...G.village.folk, G.player]) {
      if (o === this) continue;
      const q = dist2(o.pos, this.pos),
        m = this.radius + (o.radius || 0.34) + 0.12;
      if (q < m && q > 0.01) {
        this.pos.x += ((this.pos.x - o.pos.x) / q) * (m - q) * Math.min(1, dt * 7);
        this.pos.z += ((this.pos.z - o.pos.z) / q) * (m - q) * Math.min(1, dt * 7);
      }
    }
    this.lookAt = d < 7 && this.rig.pose !== 'rest' ? { x: P.x, y: P.y, z: P.z, h: 1.2 } : null;
    this.tick(dt);
  }
}
