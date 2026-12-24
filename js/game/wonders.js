// WONDERS — things that happen out there while you were going somewhere else: a Snatchling with
// somebody's sack, a star that falls at night, a tangle of the Hush in one of the glades.
// (Golden kin and champions simply turn up among the others, see Nests in minds.js.)
import * as THREE from '../three.js';
import { WONDER } from '../config.js';
import { ZONES, pathDist } from '../world/layout.js';
import { groundHeight, edgeDist } from '../world/ground.js';
import { envMaterial } from '../world/envlook.js';
import { bundle, tangle } from '../world/oddments.js';
import { darkness } from '../world/hours.js';
import { Wild } from './minds.js';
import { Fence } from './night.js';
import { MARK, SHAPE } from './fx.js';
import { Q } from './story.js';
import { speciesGene, makeKin } from '../kin/genome.js';
import { clamp, dist2, pick, rand, TAU } from '../core/util.js';

const DEEP = -0.75; // ground below this is under water

/* ============================== the Snatchling ============================== */
const COAT = {
  base: 0x5a4b78,
  belly: 0xf0e2c4,
  accent: 0x2f2742,
  dark: 0x241c34,
  glow: 0xffd27a,
  eye: 0xffd23e,
};
let sackGeo = null,
  sackMat = null;

class Snatchling extends Wild {
  constructor(G, x, z) {
    const gene = speciesGene('zephare');
    gene.colors = { ...COAT };
    gene.shape.size *= 0.78;
    const kin = makeKin(gene, Math.max(2, G.save.level));
    kin.name = 'Snatchling';
    super(G, kin, 'sack', x, z, { hp: WONDER.thief.hp, minion: true });
    this.sack = true;
    this.angry = true; // so that your kin join the chase
    this.speed = WONDER.thief.speed;
    this.left = WONDER.thief.time;
    this.breath = 1.2;
    this.km.hush = 0;
    this.km.u.uMood.value = -0.2;
    this.km.resetInk();
    sackGeo ||= bundle();
    sackMat ||= envMaterial({ moss: false });
    const s = new THREE.Mesh(sackGeo, sackMat);
    s.scale.setScalar(0.62);
    s.position.set(0, this.km.meta.top * 0.5, -0.12);
    s.castShadow = true;
    this.km.group.add(s);
    this.dropT = 0;
  }
  alert() {}
  onHurt() {
    const G = this.G;
    if (this.dropT > 0) return;
    this.dropT = 0.12;
    G.loot.drop('tuft', this.center(), WONDER.thief.perHit * G.loot.greed, { up: 0.3 });
    this.breath = Math.max(this.breath, 0.25);
  }
  update(dt) {
    const G = this.G,
      P = G.player.pos;
    this.dropT -= dt;
    if (this.appear < 1) {
      this.appear = Math.min(1, this.appear + dt * 2);
      this.km.u.uGone.value = 1 - this.appear;
    }
    if (this.stuck) return this.tick(dt);
    const d = dist2(this.pos, P);
    if (d < 20) this.left -= dt;
    if (this.left <= 0 || d > 34) return this.slip();
    this.breath -= dt;
    // runs in bursts, and stops to look back in between
    if (this.breath < 0) {
      this.resting = !this.resting;
      this.breath = this.resting ? rand(0.55, 0.95) : rand(1.3, 2.1);
      if (this.resting && d < 12) {
        this.rig.play('cheer', 0.7);
        G.audio.cry(this, 0.7);
      }
    }
    const close = d < 2.6;
    if (d < 13 && (!this.resting || close)) this.go(this.wayOut(P), close ? 1 : 0.92, dt, 11);
    else {
      this.face(Math.atan2(P.x - this.pos.x, P.z - this.pos.z), dt, 6);
      this.lookAt = { x: P.x, y: P.y, z: P.z, h: 1.1 };
    }
    if (Math.random() < dt * 5) G.fx.mote(this.center().clone(), 0xffe2a0, 0.3, 0.7);
    this.tick(dt);
  }
  /* the way that leads furthest from you without running into the thicket */
  wayOut(P) {
    let best = this.yaw,
      bs = -1e9;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU,
        x = this.pos.x + Math.sin(a) * 3.4,
        z = this.pos.z + Math.cos(a) * 3.4,
        e = edgeDist(x, z),
        s = Math.hypot(x - P.x, z - P.z) - (e > -1 ? 6 + e * 2 : 0) + 0.7 * Math.cos(a - this.yaw);
      if (s > bs) {
        bs = s;
        best = a;
      }
    }
    return best;
  }
  /* gone, with most of it */
  slip() {
    const G = this.G;
    G.fx.silk(this.pos, 20, 3);
    G.audio.cry(this, 1.2);
    G.hud.toast('The Snatchling got away');
    G.wilds = G.wilds.filter(w => w !== this);
    G._f1 = null;
    if (G.lock === this) G.lockOn(null);
    this.dispose();
  }
  /* caught: everything in the sack is yours */
  spill() {
    const G = this.G,
      c = this.center().clone(),
      T = WONDER.thief;
    G.loot.burst(
      c,
      { tuft: Math.round((T.sack + G.save.level * T.perLevel) * G.loot.greed) },
      { wide: 1.4 },
    );
    G.loot.drop(pick(['ember', 'tide', 'gale', 'stone']), c, 3);
    if (Math.random() < T.moon) G.loot.drop('moon', c, 1);
    G.hud.shout('Caught!', c, '#FFE9A8', true);
    G.audio.play('bundleOpen', { at: c });
    G.save.stats.thieves = (G.save.stats.thieves || 0) + 1;
    G.tell('thief');
  }
}

/* ============================== all of them ============================== */
export class Wonders {
  constructor(G) {
    this.G = G;
    this.reset();
  }
  reset() {
    this.t = WONDER.first;
    this.star = null;
    this.clearTangle();
    this.tangleT = WONDER.tangle.first;
    if (this.light != null) this.G.world.glows.set(this.light, 0);
  }
  get open() {
    const G = this.G;
    return !G.army && !G.night && G.quest > Q.gather && !G.bossFight;
  }
  update(dt) {
    const G = this.G;
    if (!this.open) return;
    this.updateStar(dt);
    this.updateTangle(dt);
    if (G.fighting || G.frozen || G.player.down || G.zoneName === 'hub') return;
    if ((this.t -= dt) > 0) return;
    this.t = rand(...WONDER.every);
    if (darkness(G.save.clock) > 0.6 && !this.star && Math.random() < WONDER.starChance)
      this.fall();
    else this.thief();
  }
  /* a place to be: from..to meters away from you, on open ground, and in view if possible */
  spot(from, to) {
    const P = this.G.player.pos;
    for (let i = 0; i < 60; i++) {
      // where you are looking, if there is room
      const a = i < 40 ? this.G.cam.yaw + rand(-0.75, 0.75) : rand(0, TAU),
        d = rand(from, to),
        p = { x: P.x + Math.sin(a) * d, z: P.z + Math.cos(a) * d };
      if (edgeDist(p.x, p.z) > -1.6 || groundHeight(p.x, p.z) < DEEP) continue;
      this.G.world.confine(p, 0.7);
      return p;
    }
    return null;
  }
  thief() {
    const G = this.G,
      p = this.spot(9, 14);
    if (!p) return (this.t = 6);
    const w = new Snatchling(G, p.x, p.z);
    G.wilds.push(w);
    G._f1 = null;
    G.save.flags.met_thief = 1;
    G.audio.play('alert', { at: w.pos });
    G.hud.toast('A Snatchling! Catch it before it gets away', 'bundle');
  }

  /* ---------- a falling star ---------- */
  fall() {
    const G = this.G,
      p = this.spot(9, 17);
    if (!p) return (this.t = 6);
    this.star = { ...p, y: groundHeight(p.x, p.z), t: -1.7 };
    G.audio.play('glint', { n: 0 });
    G.hud.toast('A star is falling', 'star');
  }
  updateStar(dt) {
    const S = this.star,
      G = this.G;
    if (!S) return;
    S.t += dt;
    if (S.t < 0) {
      // on its way down, from the north
      const k = -S.t / 1.7,
        x = S.x + k * 16,
        y = S.y + 0.6 + k * 26,
        z = S.z - k * 22;
      for (let i = 0; i < 4; i++)
        G.fx.add.add(
          x + rand(-0.2, 0.2),
          y + rand(-0.2, 0.2),
          z,
          rand(-0.4, 0.4),
          0.4,
          rand(-0.4, 0.4),
          rand(0.4, 0.9),
          rand(0.8, 1.5),
          i % 2 ? 0xfff6d8 : 0xb8a8ff,
          { shape: SHAPE.glow, drag: 1, grow: -0.6 },
        );
      return;
    }
    if (!S.down) {
      S.down = true;
      const c = new THREE.Vector3(S.x, S.y + 0.5, S.z);
      G.fx.marks.add(MARK.wave, S.x, S.z, 5, 0xd8ccff, 0.8);
      G.fx.silk(c, 40, 5, 0.2);
      G.fx.dust(c, 10, 3);
      G.audio.play('bell', { at: c });
      G.shake(0.3, c);
      this.light ??= G.world.glows.add(S.x, S.y + 1, S.z, 4, 0xc8b8ff, 0);
      G.world.glows.move(this.light, S.x, S.y + 0.9, S.z);
      G.world.glows.set(this.light, 0.9);
    }
    // it stands there and shines, with a thin beam to find it by
    for (let i = 0; i < 2; i++)
      G.fx.mote(
        {
          x: S.x + rand(-0.1, 0.1),
          y: S.y + 0.5 + Math.random() ** 2 * 5,
          z: S.z + rand(-0.1, 0.1),
        },
        i ? 0xffffff : 0xc8b8ff,
        rand(0.2, 0.5),
        0.5,
      );
    const near = dist2(S, G.player.pos) < 1.3 && !G.player.down;
    if (!near && S.t < WONDER.starTime) return;
    G.world.glows.set(this.light, 0);
    this.star = null;
    if (!near) return;
    const c = new THREE.Vector3(S.x, S.y + 0.6, S.z);
    G.audio.play('bundleOpen', { at: c });
    G.fx.silk(c, 30, 4, 0);
    G.haptic([12, 30, 20]);
    G.loot.drop('moon', c, 1);
    G.loot.drop('tuft', c, 10 * G.loot.greed);
    G.save.stats.stars = (G.save.stats.stars || 0) + 1;
    G.tell('star');
  }

  /* ---------- a tangle of the Hush ---------- */
  updateTangle(dt) {
    const G = this.G,
      T = this.tangle;
    if (!T) {
      if (G.quest > Q.weave && (this.tangleT -= dt) < 0) this.knotUp();
      return;
    }
    T.mesh.rotation.y += dt * (T.on ? 2.4 : 0.25);
    const s = 1 + 0.05 * Math.sin(G.time * (T.on ? 9 : 2));
    T.mesh.scale.set(s * T.size, (2 - s) * T.size, s * T.size);
    T.size = clamp(T.size + dt * (T.gone ? -2.4 : 1.4), 0.001, 1);
    const near = dist2(T, G.player.pos);
    if (near < 30 && Math.random() < dt * 9)
      G.fx.mote(
        { x: T.x + rand(-1, 1), y: T.y + rand(0.2, 1.8), z: T.z + rand(-1, 1) },
        0xe6e0ff,
        0.34,
        1,
      );
    if (T.gone && T.size <= 0.01) return this.clearTangle();
    if (!T.on) return;
    // once you have pulled at it, it is you or the knot
    const P = G.player.pos,
      d = Math.hypot(P.x - T.x, P.z - T.z),
      R = WONDER.tangle.r - 0.6;
    if (d > R) {
      P.x = T.x + ((P.x - T.x) / d) * R;
      P.z = T.z + ((P.z - T.z) / d) * R;
    }
    if (G.player.down) return this.letGo();
    if (T.coming || G.wilds.some(w => w.alive && w.knotted)) return;
    if (T.waves < WONDER.tangle.waves.length) this.send(WONDER.tangle.waves[T.waves++]);
    else this.undone();
  }
  knotUp() {
    const G = this.G,
      zone = pick(['first', 'ember', 'tide', 'gale', 'stone'].filter(z => z !== G.zoneName)),
      Z = ZONES[zone];
    for (let i = 0; i < 60; i++) {
      const a = rand(0, TAU),
        r = rand(0, Z.r * 0.45),
        p = { x: Z.x + Math.cos(a) * r, z: Z.z + Math.sin(a) * r };
      G.world.confine(p, 1.2);
      if (groundHeight(p.x, p.z) < DEEP || pathDist(p.x, p.z) < 1) continue;
      this.geo ||= tangle();
      this.mat ||= envMaterial({ moss: false });
      const mesh = new THREE.Mesh(this.geo, this.mat),
        y = groundHeight(p.x, p.z);
      mesh.castShadow = true;
      mesh.position.set(p.x, y, p.z);
      G.scene.add(mesh);
      this.tangle = {
        ...p,
        y,
        zone,
        mesh,
        size: 0.01,
        waves: 0,
        on: false,
        block: G.world.blockers.add(p.x, p.z, 0.8),
      };
      G.save.flags.met_tangle = 1;
      G.tip('tangle');
      return;
    }
    this.tangleT = 20;
  }
  near(P) {
    const T = this.tangle;
    if (!T || T.on || T.gone) return null;
    const d = dist2(T, P);
    return d < 2.7 && [d - 1, { icon: 'knot', text: 'Pull the tangle', do: () => this.pull() }];
  }
  pull() {
    const G = this.G,
      T = this.tangle;
    T.on = true;
    T.waves = 0;
    G.fence ||= new Fence(G.scene);
    G.fence.around(T.x, T.z, WONDER.tangle.r);
    G.fence.goal = 1;
    G.player.rig.play('cast', 0.7);
    G.audio.play('wave0');
    G.shake(0.35);
    G.haptic([20, 40, 30]);
    G.fx.silk(T, 30, 4, 1);
    G.hud.place('The Hush pulls back');
    // whoever was here already runs off
    for (const w of G.wilds) if (!w.sack) w.dispose();
    G.wilds = G.wilds.filter(w => !w.gone);
    G._f1 = null;
    G.nestsOff = true;
  }
  send(n) {
    const G = this.G,
      T = this.tangle,
      Z = ZONES[T.zone];
    T.coming = n;
    G.audio.play('wave0');
    G.hud.toast(`Wave ${T.waves} of ${WONDER.tangle.waves.length}`);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(0, 1),
        p = { x: T.x + Math.sin(a) * 5.5, z: T.z + Math.cos(a) * 5.5 };
      G.world.confine(p, 0.7);
      G.fight.later(0.4 + i * 0.2, () => G.fx.marks.add(MARK.wave, p.x, p.z, 1.8, 0xe6e0ff, 0.7));
      G.fight.later(1 + i * 0.2, () => {
        T.coming--;
        if (this.tangle !== T || !T.on) return;
        const w = G.addWild(
          pick(Z.wild),
          Math.round(rand(...Z.level)) + G.wildBonus(),
          T.zone,
          p.x,
          p.z,
          {
            minion: true,
            hp: 1.05,
          },
        );
        w.knotted = true;
        w.rouse();
      });
    }
  }
  undone() {
    const G = this.G,
      T = this.tangle,
      far = ZONES[T.zone].level[1];
    T.on = false;
    T.gone = true;
    T.block.off = true;
    G.fence.goal = 0;
    G.nestsOff = false;
    G.fx.silk(T, 70, 7, 1);
    G.fx.marks.add(MARK.wave, T.x, T.z, 9, 0xffe6b0, 0.9);
    G.audio.play('freed', { at: T });
    G.hud.place('The knot comes undone');
    const loot = { tuft: Math.round((22 + far * 5) * G.loot.greed) };
    for (const el of ['ember', 'tide', 'gale', 'stone']) loot[el] = el === T.zone ? 4 : 1;
    G.finds.leave(T.x, T.z, {
      big: true,
      loot,
      charm: Math.random() < WONDER.tangle.charm ? 'any' : null,
    });
    G.save.stats.tangles = (G.save.stats.tangles || 0) + 1;
    this.tangleT = rand(...WONDER.tangle.every);
    G.tell('tangle');
    G.store();
  }
  /* you fell, or left: it goes back to sleep */
  letGo() {
    const T = this.tangle;
    if (!T?.on) return;
    T.on = false;
    T.waves = 0;
    T.coming = 0;
    this.G.nestsOff = false;
    if (this.G.fence) this.G.fence.goal = 0;
  }
  clearTangle() {
    const T = this.tangle;
    this.tangle = null;
    if (!T) return;
    T.mesh.removeFromParent();
    T.block.off = true;
    if (T.on) {
      this.G.nestsOff = false;
      if (this.G.fence) this.G.fence.goal = 0;
    }
  }
  /* marks on the map */
  marks(put) {
    if (this.tangle && !this.tangle.gone) put('tangle', this.tangle.x, this.tangle.z);
    if (this.star?.down) put('star', this.star.x, this.star.z);
  }
}
