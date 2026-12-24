// LAYOUT — where everything in the Loomwild is. Move a zone here and the terrain,
// trees, paths and spawns all follow. x = east, z = south, one unit is about a meter.

export const ZONES = {
  //        center x, z     radius  raise   name on screen          ground, grass and leaf dyes                       fog        what lives here
  hub:   { x: 0,   z: 62,  r: 15.5, h: 0.4, name: 'Lanternroot',    ground: 0x5C7A4A, grass: 0x86A84F, leaf: 0x7FA552, fog: 0x6E88A0, safe: true },
  first: { x: 0,   z: 24,  r: 15.5, h: 0,   name: 'Threadfall Glade', ground: 0x4F7350, grass: 0x74A258, leaf: 0x5F9A68, fog: 0x5F839A, wild: ['zephare', 'rillet', 'cobblet', 'brandle'], count: 4, level: [1, 2] },
  ember: { x: 57,  z: 12,  r: 17.5, h: 0.6, name: 'Cinder Hollow',  ground: 0x7A4A3E, grass: 0xC4753F, leaf: 0xD0703A, fog: 0x9A6A62, wild: ['brandle', 'scorab'], count: 5, level: [3, 5] },
  tide:  { x: -57, z: 12,  r: 17.5, h: -0.3, name: 'Mirror Pools',  ground: 0x3F6F72, grass: 0x4FA091, leaf: 0x3F8F92, fog: 0x4F8CA0, wild: ['rillet', 'wendeel'], count: 5, level: [3, 5] },
  gale:  { x: 41,  z: -45, r: 16.5, h: 5.2, name: 'Whistling Rise', ground: 0x7E9468, grass: 0xB9CC86, leaf: 0xB7CF8A, fog: 0x93AAB4, wild: ['mothrel', 'zephare'], count: 5, level: [5, 7] },
  stone: { x: -41, z: -45, r: 16.5, h: 1.8, name: 'The Old Cairns', ground: 0x6E7250, grass: 0x9A9A50, leaf: 0x93A447, fog: 0x7F8894, wild: ['cobblet', 'crumbear'], count: 5, level: [5, 7] },
  gate:  { x: 0,   z: -33, r: 10.5, h: 1.2, name: 'The Thorn Gate', ground: 0x5E7A58, grass: 0x8DAE72, leaf: 0xB9A07E, fog: 0x8C8FB0 },
  hem:   { x: 0,   z: -84, r: 21,   h: 1.6, name: 'The Hem',        ground: 0x6B8A52, grass: 0xA5C468, leaf: 0xF09DB6, fog: 0xB497C4 }, // blossom, once the color is back
};

/* trodden ways between them: list of points, half-width */
export const PATHS = [
  [[0, 62], [4, 44], [0, 24]],
  [[0, 24], [27, 25], [57, 12]],
  [[0, 24], [-27, 25], [-57, 12]],
  [[57, 12], [62, -18], [41, -45]],
  [[-57, 12], [-62, -18], [-41, -45]],
  [[41, -45], [20, -40], [0, -33]],
  [[-41, -45], [-20, -40], [0, -33]],
  [[0, 24], [-5, -4], [0, -33]],
  [[0, -33], [0, -56], [0, -84]],
];
export const PATH_HALF = 4.1;

export const SPOTS = {
  start: [0, 71.5], loom: [0, 60], spring: [9.2, 66.5], gate: [0, -45.5], boss: [0, -88],
  elder: [-4.4, 65.2], weaverA: [7.4, 57.4], weaverB: [-9.4, 61.5],
  huts: [[-12, 56.6, 0.9], [12.2, 57.2, -0.9], [-11.6, 68.6, 1.7], [11.2, 74, -2.4]],
  posts: [[3.4, 49.5, 0], [-2.2, 45, 2.6], [6.8, 40.5, 0.4], [-5.6, 71.4, 0.5], [5.4, 71, 2.8], [-7.2, 53.2, 0.3], [7.4, 52.6, 2.9]],
  shrines: [[3.8, 33.6], [44, 21.5], [-44, 21.5], [47.6, -33], [-47.6, -33], [5.8, -28.5]],
  shrineNames: ['Threadfall', 'Cinder Hollow', 'Mirror Pools', 'Whistling Rise', 'The Old Cairns', 'The Thorn Gate'],
  pools: [[-62, 7, 6.2], [-50, 17, 5], [-60, 20.5, 3.6]],
  fissures: [[62, 7], [51, 16], [60, 19]],
};
export const DAIS = { x: SPOTS.loom[0], z: SPOTS.loom[1], r: 3.25, h: 0.3 };
/* the Hush spreads from here: color is gone inside `full`, and fades back by `edge` */
export const HUSH = { x: 0, z: -84, full: 27, edge: 53 };

/* ---------- shape of the walkable land ---------- */
const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const hsh = (x, y) => {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
};
export function noise2(x, y) {
  const X = Math.floor(x),
    Y = Math.floor(y),
    fx = x - X,
    fy = y - Y,
    u = fx * fx * (3 - 2 * fx),
    v = fy * fy * (3 - 2 * fy);
  const a = hsh(X, Y),
    b = hsh(X + 1, Y),
    c = hsh(X, Y + 1),
    d = hsh(X + 1, Y + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const segs = [];
for (const p of PATHS)
  for (let i = 0; i < p.length - 1; i++) segs.push([p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]]);
export function pathDist(x, z) {
  let m = 1e9;
  for (const [ax, az, bx, bz] of segs) {
    const dx = bx - ax,
      dz = bz - az,
      t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))),
      d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < m) m = d;
  }
  return m;
}
/* negative inside the walkable land, positive in the thicket */
export function landSDF(x, z) {
  let d = pathDist(x, z) - PATH_HALF;
  for (const k in ZONES) {
    const q = ZONES[k];
    d = smin(d, Math.hypot(x - q.x, z - q.z) - q.r, 5);
  }
  return d + (noise2(x * 0.16 + 7, z * 0.16) - 0.5) * 3.2;
}
/* how strongly each zone colors this place (adds up to 1) */
export function zoneWeights(x, z, out = {}) {
  let sum = 0;
  for (const k in ZONES) {
    const q = ZONES[k],
      d = Math.max(0, Math.hypot(x - q.x, z - q.z) - q.r * 0.55),
      w = 1 / (1 + (d / 9) ** 4);
    out[k] = w;
    sum += w;
  }
  for (const k in ZONES) out[k] /= sum;
  return out;
}
export function zoneAt(x, z) {
  let best = null,
    bd = 0.0;
  for (const k in ZONES) {
    const q = ZONES[k],
      d = Math.hypot(x - q.x, z - q.z) - q.r - 2;
    if (d < bd) {
      bd = d;
      best = k;
    }
  }
  return best;
}

const _w = {};
export function rawHeight(x, z) {
  const sd = landSDF(x, z),
    w = zoneWeights(x, z, _w);
  let h = (noise2(x * 0.07, z * 0.07) - 0.5) * 1.5 + (noise2(x * 0.21 + 5, z * 0.21) - 0.5) * 0.45;
  h *= 1 - 0.75 * (w.hub + w.hem);
  for (const k in ZONES) h += ZONES[k].h * w[k];
  for (const [px, pz, r] of SPOTS.pools) {
    const d = Math.hypot(x - px, z - pz) / r;
    if (d < 1.35) {
      const t = Math.min(1, Math.max(0, (1.35 - d) / 0.7));
      h = h * (1 - t) + -0.95 * t;
    }
  }
  const out = Math.min(1, Math.max(0, (sd + 0.5) / 9));
  h += out * out * (3 - 2 * out) * (4.2 + 2.4 * noise2(x * 0.11, z * 0.11));
  return h;
}
export const POOL_LEVEL = -0.52;
export const hushAmount = (x, z) => {
  const d = Math.hypot(x - HUSH.x, z - HUSH.z),
    t = Math.min(1, Math.max(0, (d - HUSH.full) / (HUSH.edge - HUSH.full)));
  return 1 - t * t * (3 - 2 * t);
};

/* world edges for the terrain sheet */
export const BOUNDS = { x0: -92, x1: 92, z0: -118, z1: 92 };
