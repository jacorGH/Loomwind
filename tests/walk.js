// WALK — what both robots share: a repeatable kind of luck, legs that follow the paths, and eyes
// for red marks on the ground.
import { input } from '../js/core/input.js';
import { PATHS, ZONES } from '../js/world/layout.js';

export const FRAME = 1 / 30;
export const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/* the same seed gives much the same game (a few scenes run on real time, so not exactly) */
export function luck(seed) {
  let s = seed * 7919;
  Math.random = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeLegs(G) {
  const nodes = [],
    links = [];
  const node = ([x, z]) => {
    let i = nodes.findIndex(n => n[0] === x && n[1] === z);
    if (i < 0) i = nodes.push([x, z]) - 1;
    return i;
  };
  const link = pts => pts.slice(1).forEach((p, i) => links.push([node(pts[i]), node(p)]));
  const besideLoom = [
    [4, 44],
    [6.8, 56],
    [6.6, 63.5],
    [2, 65],
  ];
  link(besideLoom);
  for (const path of PATHS) link(path.filter(([x, z]) => !(x === 0 && z === ZONES.hub.z)));
  const nearest = p => nodes.reduce((b, n, i) => (gap(n, p) < gap(nodes[b], p) ? i : b), 0);

  const legs = {
    route: [],
    aim: null, // where the route leads
    get here() {
      return [G.player.pos.x, G.player.pos.z];
    },
    /* follow the trodden paths, and step around the Loom */
    walkTo(x, z) {
      const from = nearest(legs.here),
        to = nearest([x, z]),
        cost = nodes.map(() => Infinity),
        prev = [],
        open = new Set(nodes.keys());
      cost[from] = 0;
      while (open.size) {
        const i = [...open].reduce((a, b) => (cost[b] < cost[a] ? b : a));
        open.delete(i);
        for (const [a, b] of links) {
          const j = a === i ? b : b === i ? a : -1;
          if (j < 0) continue;
          const c = cost[i] + gap(nodes[i], nodes[j]);
          if (c < cost[j]) [cost[j], prev[j]] = [c, i];
        }
      }
      legs.route = [[x, z]];
      for (let i = to; i !== undefined; i = prev[i]) legs.route.unshift(nodes[i]);
      legs.aim = [x, z];
    },
    push(x, z) {
      const a = Math.atan2(x - G.player.pos.x, z - G.player.pos.z) - G.cam.yaw;
      input.x = -Math.sin(a);
      input.y = -Math.cos(a);
    },
    dodgeAlong(angle) {
      const a = angle - G.cam.yaw,
        P = G.player;
      input.x = -Math.sin(a);
      input.y = -Math.cos(a);
      if (P.charges >= 1 && !P.dodgeT) P.dodge();
    },
    stop() {
      input.x = input.y = 0;
    },
  };
  return legs;
}

/* is this place inside a red mark? */
export function inMark(m, [x, z]) {
  const dx = x - m.x,
    dz = z - m.z,
    u = m.m.uniforms.uShape.value,
    side = dx * Math.cos(m.yaw) - dz * Math.sin(m.yaw),
    ahead = dx * Math.sin(m.yaw) + dz * Math.cos(m.yaw),
    far = Math.hypot(dx, dz) - 0.3;
  if (u.x < 0.5) return far < m.r; // circle
  if (u.x < 1.5) return far < m.r && Math.abs(Math.atan2(side, ahead)) < u.y + 0.12; // cone
  return Math.abs(side) < u.y + 0.3 && ahead > -0.4 && ahead < m.r; // line
}
