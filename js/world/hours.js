// HOURS — morning, day, dusk and night. The clock runs from 0 to 1: 0 is midnight, 0.5 is noon.
// world.js works out the light of the place you are in, and this lays the time of day over it.
import * as THREE from '../three.js';
import { env } from './envlook.js';
import { clamp } from '../core/util.js';

export const DAY = 840; // seconds from one midnight to the next
const C = h => new THREE.Color(h);
const NIGHT = {
  sun: C(0x7f98f0),
  sky: C(0x4a58b8),
  gnd: C(0x2a2c66),
  fog: C(0x20295c),
  top: C(0x0b0e33),
  mid: C(0x2a2d74),
};
/* the Long Night has its own dark: deeper, and more violet */
const LONG = {
  sun: C(0x9c8cff),
  sky: C(0x5a4ab8),
  gnd: C(0x33245e),
  fog: C(0x261d55),
  top: C(0x0a0826),
  mid: C(0x35246e),
};
const DUSK = { sun: C(0xff9a58), sky: C(0xd88a9a), fog: C(0xc9806e), mid: C(0xd0707a) };
const TOP = C(0x232a5c),
  MID = C(0x6a5f9a);

const ramp = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/* how dark it is at an hour, 0..1 */
export const darkness = c => (c < 0.5 ? 1 - ramp(0.2, 0.29, c) : ramp(0.74, 0.83, c));
/* the red in the sky when the sun is low, 0..1 */
export const glow = c => Math.max(0, 1 - Math.abs(c - (c < 0.5 ? 0.265 : 0.745)) / 0.055);
export const partOfDay = c =>
  darkness(c) > 0.6 ? 'Night' : glow(c) > 0.2 ? (c < 0.5 ? 'Dawn' : 'Dusk') : 'Day';

export class Hours {
  constructor() {
    this.clock = 0.4;
    this.night = 0; // how dark it is right now
    this.long = 0; // 1 during a Long Night
    this.goal = 0;
  }
  update(dt) {
    this.long += (this.goal - this.long) * Math.min(1, dt * 1.6);
    if (Math.abs(this.goal - this.long) < 0.002) this.long = this.goal;
    this.night = Math.max(darkness(this.clock), this.long);
    env.uNight.value = this.night;
  }
  /* sun, sky, ground, fog: the colors of this place, changed in place */
  paint(sun, sky, gnd, fog, dome) {
    const n = darkness(this.clock) * (1 - this.long),
      d = glow(this.clock) * (1 - this.long),
      U = dome.material.uniforms;
    U.uTop.value.copy(TOP);
    U.uMid.value.copy(MID);
    if (d > 0) {
      sun.lerp(DUSK.sun, d * 0.55);
      sky.lerp(DUSK.sky, d * 0.35);
      fog.lerp(DUSK.fog, d * 0.42);
      U.uMid.value.lerp(DUSK.mid, d * 0.6);
    }
    for (const [k, N] of [
      [n, NIGHT],
      [this.long, LONG],
    ]) {
      if (k <= 0) continue;
      sun.lerp(N.sun, k * 0.78).multiplyScalar(1 - 0.42 * k);
      sky.lerp(N.sky, k * 0.7).multiplyScalar(1 - 0.2 * k);
      gnd.lerp(N.gnd, k * 0.7);
      fog.lerp(N.fog, k * 0.82);
      U.uTop.value.lerp(N.top, k * 0.9);
      U.uMid.value.lerp(N.mid, k * 0.85);
    }
  }
}
