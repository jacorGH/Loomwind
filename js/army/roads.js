// ROADS — the quickest way home along the trodden paths, for whoever is carrying something.
// Home is the Loom, or any lantern you have lit: its thread pulls a cocoon the rest of the way.
import { PATHS, SPOTS, landSDF } from '../world/layout.js';

const LOOM = -1;
const DOOR = [SPOTS.loom[0] + 1.5, SPOTS.loom[1] - 4.2]; // just north of the Loom
const STRAIGHT = 17; // with home this close and nothing in between, forget the path

const nodes = [],
  links = [],
  gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const node = ([x, z]) => {
  const i = nodes.findIndex(n => n.x === x && n.z === z);
  return i < 0 ? nodes.push({ x, z, cost: Infinity, next: null }) - 1 : i;
};
/* the point of a link nearest to a place */
function nearestOn([a, b], x, z) {
  const A = nodes[a],
    B = nodes[b],
    dx = B.x - A.x,
    dz = B.z - A.z,
    t = Math.min(1, Math.max(0, ((x - A.x) * dx + (z - A.z) * dz) / (dx * dx + dz * dz)));
  return { x: A.x + dx * t, z: A.z + dz * t };
}

/* The path through the village runs right into the Loom, so here it ends just before it. */
for (const path of PATHS) {
  const pts = path.map(p => (p[0] === 0 && p[1] === 62 ? DOOR : p));
  pts.slice(1).forEach((p, i) => links.push([node(pts[i]), node(p)]));
}
/* Every lantern gets a corner of its own, where you leave the path to reach it. */
const turnings = SPOTS.shrines.map(([x, z]) => {
  let best = null;
  links.forEach((link, l) => {
    const p = nearestOn(link, x, z),
      d = Math.hypot(p.x - x, p.z - z);
    if (!best || d < best.d) best = { d, p, l };
  });
  const i = node([best.p.x, best.p.z]),
    [a, b] = links[best.l];
  if (i !== a && i !== b) links.splice(best.l, 1, [a, i], [i, b]);
  return i;
});

/* how far every corner is from home, worked out again whenever another lantern is lit */
let known = null;
function measure(lit) {
  const key = lit.join();
  if (key === known) return;
  known = key;
  for (const n of nodes) Object.assign(n, { cost: Infinity, next: null, to: LOOM });
  const todo = [],
    start = (i, cost, to) => {
      const n = nodes[i];
      if (cost >= n.cost) return;
      Object.assign(n, { cost, to });
      todo.push(n);
    };
  start(node(DOOR), 0, LOOM);
  for (const s of lit) {
    const [x, z] = SPOTS.shrines[s];
    start(turnings[s], gap(nodes[turnings[s]], { x, z }), s);
  }
  while (todo.length) {
    todo.sort((a, b) => a.cost - b.cost);
    const n = todo.shift(),
      i = nodes.indexOf(n);
    for (const [a, b] of links) {
      const m = a === i ? nodes[b] : b === i ? nodes[a] : null;
      if (!m || n.cost + gap(n, m) >= m.cost) continue;
      Object.assign(m, { cost: n.cost + gap(n, m), next: n, to: n.to });
      todo.push(m);
    }
  }
}
const place = to => {
  const [x, z] = to === LOOM ? DOOR : SPOTS.shrines[to];
  return { x, z };
};
/* can you walk there in a straight line without leaving the clearing? */
function clear(a, b) {
  const d = gap(a, b);
  for (let t = 0; t < d; t++)
    if (landSDF(a.x + ((b.x - a.x) * t) / d, a.z + ((b.z - a.z) * t) / d) > -1) return false;
  return true;
}

/* The way home from any place. Gives the points to walk to, one after the other,
   and where it ends: -1 is the Loom, 0 and up is that lantern. */
export function wayHome(x, z, lit = []) {
  measure(lit);
  const here = { x, z },
    close = [LOOM, ...lit]
      .map(to => ({ to, d: gap(here, place(to)) }))
      .filter(o => o.d < STRAIGHT)
      .sort((a, b) => a.d - b.d)
      .find(o => clear(here, place(o.to)));
  if (close) return { way: [place(close.to)], to: close.to };
  let best = null;
  for (const link of links) {
    const p = nearestOn(link, x, z),
      off = gap(here, p) * 5; // head for a path nearby, never across the thicket
    for (const i of link) {
      const cost = off + gap(p, nodes[i]) + nodes[i].cost;
      if (!best || cost < best.cost) best = { cost, p, n: nodes[i] };
    }
  }
  const way = [best.p];
  for (let n = best.n; n; n = n.next) way.push({ x: n.x, z: n.z });
  way.push(place(best.n.to));
  return { way, to: best.n.to };
}
