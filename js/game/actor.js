// ACTOR — a living kin in the world: body, movement, health, guard and afflictions.
// Wild kin, your companions and the Warden are all Actors with different minds.
import * as THREE from '../three.js';
import { KinMesh } from '../kin/kinmesh.js';
import { Rig } from '../kin/rig.js';
import { elementOf, statsOf, stageOf, scaleOf } from '../kin/genome.js';
import { groundHeight } from '../world/ground.js';
import { POOL_LEVEL } from '../world/layout.js';
import { wrap, turnTo, clamp, damp } from '../core/util.js';

const _v = new THREE.Vector3();
export class Actor {
  constructor(G, kin, team, x, z) {
    this.G = G;
    this.kin = kin;
    this.team = team;
    this.element = elementOf(kin);
    this.stage = stageOf(kin.level);
    this.vx = this.vz = this.kx = this.kz = 0;
    this.yaw = Math.random() * 6.28;
    this.st = { burn: 0, slow: 0, freeze: 0, root: 0, stun: 0, weaken: 0, guardDown: 0, shield: 0 };
    this.burnTick = 0;
    this.burnPow = 0;
    this.mark = null;
    this.reactT = 0;
    this.dazed = 0;
    this.lastHit = 9;
    this.gone = false;
    this.busy = 0;
    this.rate = 1;
    this.want = 0;
    this.lean = 0;
    this.lookAt = null;
    this.setBody();
    this.refresh();
    this.hp = this.maxHp;
    this.will = this.willMax;
    this.pos.set(x, groundHeight(x, z), z);
  }
  setBody() {
    const old = this.km,
      hush = old ? old.hush : 0;
    if (old) old.dispose();
    this.km = new KinMesh(this.kin.gene, this.stage);
    this.rig = new Rig(this.km);
    this.km.hush = hush;
    this.G.scene.add(this.km.group);
    if (this.pos) this.km.group.position.copy(this.pos);
    this.pos = this.km.group.position;
    this.scale = scaleOf(this.kin) * (this.team === 'ally' ? 1 + this.G.perk('kinSize') : 1);
    this.km.group.scale.setScalar(this.scale);
    this.radius = clamp(this.km.meta.bodyR * this.scale * 1.15, 0.28, 1.4);
    this.height = this.km.meta.top * this.scale;
  }
  /* numbers that change with level */
  refresh() {
    const s = statsOf(this.kin),
      k = this.maxHp ? this.hp / this.maxHp : 1;
    this.maxHp = s.hp;
    this.power = s.power;
    this.guard = s.guard;
    this.speed = s.speed;
    this.hp = this.maxHp * k;
    const F = this.G.C.FIGHT;
    this.willMax =
      this.willMax || F.will + this.guard * F.willPerGuard + this.kin.level * F.willPerLevel;
  }
  has(t) {
    return this.kin.gene.traits.includes(t);
  }
  get alive() {
    return this.hp > 0 && !this.gone;
  }
  get stuck() {
    return this.st.freeze > 0 || this.st.stun > 0 || this.dazed > 0;
  }
  center(out = _v) {
    return out.set(this.pos.x, this.pos.y + this.km.meta.center[1] * this.scale, this.pos.z);
  }
  head(out = new THREE.Vector3()) {
    const c = this.km.meta.headC,
      s = Math.sin(this.yaw),
      k = Math.cos(this.yaw),
      z = c[2] * this.scale;
    return out.set(this.pos.x + s * z, this.pos.y + c[1] * this.scale, this.pos.z + k * z);
  }
  mouth(out = new THREE.Vector3()) {
    const c = this.km.meta.mouth,
      z = c[2] * this.scale;
    return out.set(
      this.pos.x + Math.sin(this.yaw) * z,
      this.pos.y + c[1] * this.scale,
      this.pos.z + Math.cos(this.yaw) * z,
    );
  }
  face(yaw, dt, k = 9) {
    const o = this.yaw;
    this.yaw = turnTo(this.yaw, yaw, k * dt);
    this.lean = damp(this.lean, wrap(this.yaw - o) / Math.max(dt, 1e-3), 8, dt);
  }
  /* walk in a direction; speed is a share of its own top speed */
  go(yaw, share, dt, turn = 8) {
    this.face(yaw, dt, turn);
    const s = this.speed * share * (this.st.slow > 0 ? 0.55 : 1) * (this.st.root > 0 ? 0 : 1);
    this.vx = damp(this.vx, Math.sin(this.yaw) * s, 9, dt);
    this.vz = damp(this.vz, Math.cos(this.yaw) * s, 9, dt);
    this.moving = true;
  }
  push(x, z) {
    const w = this.isBoss ? 0.06 : this.king ? 0.2 : 9 / (9 + this.guard * 0.5);
    this.kx += x * w;
    this.kz += z * w;
  }
  tick(dt) {
    // shared physics, afflictions and animation
    const s = this.st;
    for (const k in s) if (s[k] > 0) s[k] = Math.max(0, s[k] - dt);
    this.reactT -= dt;
    this.lastHit += dt;
    this.busy = Math.max(0, this.busy - dt);
    if (this.mark && (this.mark.t -= dt) <= 0) this.mark = null;
    if (s.burn > 0 && (this.burnTick -= dt) <= 0) {
      this.burnTick = 0.5;
      this.G.fight.chip(this, this.burnPow, 'ember');
    }
    if (this.dazed > 0) {
      this.dazed -= dt;
      if (this.dazed <= 0) {
        this.dazed = 0;
        this.will = this.willMax;
        if (this.rig.pose === 'dazed') this.rig.pose = null;
        this.onUndazed?.();
      }
    } else if (this.lastHit > 3 && this.will < this.willMax)
      this.will = Math.min(this.willMax, this.will + this.G.C.FIGHT.willBack * dt);
    const f = Math.exp(-6.5 * dt);
    this.kx *= f;
    this.kz *= f;
    if (!this.moving || this.stuck) {
      this.vx = damp(this.vx, 0, 10, dt);
      this.vz = damp(this.vz, 0, 10, dt);
      if (!this.moving) this.lean = damp(this.lean, 0, 8, dt);
    }
    const p = this.pos;
    p.x += (this.vx + this.kx) * dt;
    p.z += (this.vz + this.kz) * dt;
    if (!this.ghost) this.G.world.confine(p, this.radius);
    const h = groundHeight(p.x, p.z);
    p.y = damp(p.y, h, 18, dt);
    if (Math.abs(p.y - h) > 1) p.y = h;
    this.wet = h < POOL_LEVEL - 0.05;
    this.moving = false;
    // animation
    const r = this.rig,
      sp = Math.hypot(this.vx, this.vz);
    r.speed = sp / this.speed;
    r.turn = this.lean;
    if (this.lookAt) {
      const a = clamp(
          wrap(Math.atan2(this.lookAt.x - p.x, this.lookAt.z - p.z) - this.yaw),
          -1.1,
          1.1,
        ),
        d = Math.hypot(this.lookAt.x - p.x, this.lookAt.z - p.z) || 1;
      r.look[0] = damp(r.look[0], a, 6, dt);
      r.look[1] = damp(
        r.look[1],
        clamp((p.y + this.height * 0.75 - (this.lookAt.y + (this.lookAt.h || 0.8))) / d, -0.5, 0.5),
        6,
        dt,
      );
    } else {
      r.look[0] = damp(r.look[0], 0, 4, dt);
      r.look[1] = damp(r.look[1], 0, 4, dt);
    }
    const g = this.km.group;
    g.rotation.y = this.yaw;
    const u = this.km.u;
    if (s.freeze > 0) {
      u.uFlashCol.value.set(0xbfe6ff);
      u.uFlash.value = 0.42;
      this.iced = true;
    } else {
      if (this.iced) {
        this.iced = false;
        u.uFlash.value = 0;
        u.uFlashCol.value.set(0xffffff);
        this.G.fx.burst(this.center(), 'frost', 16, 1);
      }
      r.update(dt * this.rate);
    }
  }
  dispose() {
    this.gone = true;
    this.km.dispose();
  }
}
