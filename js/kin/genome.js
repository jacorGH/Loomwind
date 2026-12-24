// GENOME — what a kin is, how it grows, and how two become one.
//
// A kin record is small, plain JSON (it is what gets saved):
//   { id, name, gene, level, xp, ... }   and gene = { shape, features, colors, mix, move, echo, traits, stats, gen, ... }
import { DEFAULT_SHAPE, SPECIES } from './species.js';
import { ELEMENTS, BASE_ELEMENTS, elementOfMix, threadsOf } from './elements.js';
import { rng } from './body.js';

/* ---------- tuning ---------- */
export const GROWTH = {
  maxLevel: 20,
  stageAt: [1, 4, 8], // level when a kin becomes Young / Grown / Elder
  stageNames: ['Young', 'Grown', 'Elder'],
  sizeByStage: [1.14, 1.32, 1.5], // how big each stage stands in the world
  sizePerLevel: 0.007, // a little bigger every single level
  xpBase: 16,
  xpPower: 1.32, // xp to next level = xpBase * level ^ xpPower
  statPerLevel: 0.085,
};
export const MERGE = {
  bodyShare: 0.68, // how much of the shape comes from the Body parent (spirit gives the rest)
  headShare: 0.5,
  statBonus: 1.12, // hybrids are sturdier than either parent...
  genBonus: 0.05, // ...and each further weave adds a little more
  levelKept: 0.6, // new kin starts at this share of the parents' average level
  maxTraits: 3,
  wobble: 0.05, // tiny random variation so no two weaves are twins
};

const clone = o => JSON.parse(JSON.stringify(o));
const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
function fill(base, over) {
  const out = clone(base);
  for (const k in over || {})
    out[k] = isObj(over[k]) && isObj(out[k]) ? fill(out[k], over[k]) : clone(over[k]);
  return out;
}

/* ---------- color helpers (OKLab keeps mixes from going muddy) ---------- */
const toLin = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)),
  toS = c => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
export function toLab(h) {
  const r = toLin(((h >> 16) & 255) / 255),
    g = toLin(((h >> 8) & 255) / 255),
    b = toLin((h & 255) / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
    m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
export function fromLab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const c = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return c.reduce(
    (h, v) => (h << 8) | Math.round(Math.min(1, Math.max(0, toS(Math.max(0, v)))) * 255),
    0,
  );
}
export function mixColor(a, b, t, keepVivid = 0.65) {
  const A = toLab(a),
    B = toLab(b),
    m = [0, 1, 2].map(i => A[i] + (B[i] - A[i]) * t);
  const ca = Math.hypot(A[1], A[2]),
    cb = Math.hypot(B[1], B[2]),
    want = ca + (cb - ca) * t,
    has = Math.hypot(m[1], m[2]);
  if (has > 0.004) {
    const k = 1 + (want / has - 1) * keepVivid;
    m[1] *= Math.min(k, 3);
    m[2] *= Math.min(k, 3);
  }
  return fromLab(m);
}

/* ---------- making kin ---------- */
export function speciesGene(id, src = SPECIES[id]) {
  return {
    species: [id],
    shape: fill(DEFAULT_SHAPE, src.shape),
    pattern2: null,
    features: clone(src.features),
    colors: { ...src.colors },
    mix: { ...src.mix },
    move: src.move,
    echo: null,
    traits: [src.trait],
    stats: { ...src.stats },
    role: src.role,
    gen: 0,
    pre: src.pre,
    suf: src.suf,
    breed: src.name,
    seed: 7,
  };
}
let uid = 0;
export const newId = () =>
  Date.now().toString(36) + (uid++).toString(36) + Math.floor(Math.random() * 1296).toString(36);
export function makeKin(gene, level = 1, extra = {}) {
  return { id: newId(), name: gene.breed, gene, level, xp: 0, ...extra };
}
export const wildKin = (speciesId, level) => makeKin(speciesGene(speciesId), level);

export const elementOf = kin => elementOfMix((kin.gene || kin).mix);
export const stageOf = level =>
  level >= GROWTH.stageAt[2] ? 3 : level >= GROWTH.stageAt[1] ? 2 : 1;
export const xpNeed = level => Math.round(GROWTH.xpBase * Math.pow(level, GROWTH.xpPower));

/* Battle numbers at a level. */
export function statsOf(kin) {
  const s = kin.gene.stats,
    k = 1 + (kin.level - 1) * GROWTH.statPerLevel;
  return {
    hp: Math.round(s.hp * k),
    power: s.power * k,
    guard: s.guard * (1 + (kin.level - 1) * GROWTH.statPerLevel * 0.6),
    speed: s.speed,
  };
}
export const scaleOf = kin =>
  (kin.gene.shape.size || 1) *
  GROWTH.sizeByStage[stageOf(kin.level) - 1] *
  (1 + (kin.level - 1) * GROWTH.sizePerLevel);

/* ---------- growing: young kin are big-headed and stubby, elders are long and fully dressed ---------- */
export function express(gene, stage) {
  const p = clone(gene.shape),
    g = (stage - 1) / 2,
    L = (a, b) => a + (b - a) * g;
  p.colors = gene.colors;
  p.head.r *= L(1.2, 0.93);
  p.eye.r *= L(1.24, 0.92);
  p.cheek *= L(1.15, 0.9);
  p.snout.len *= L(0.72, 1.12);
  p.jaw.len *= L(0.75, 1.1);
  p.neck.len *= L(0.5, 1.22);
  p.torso.len *= L(0.78, 1.1);
  p.torso.chest *= L(0.94, 1.07);
  for (const k of ['f', 'm', 'h'])
    if (p.legs[k]) {
      p.legs[k].len *= L(0.68, 1.12);
      p.legs[k].r *= L(1.06, 1.02);
    }
  p.tail.len *= L(0.7, 1.1);
  if (p.hover) p.hover *= L(0.85, 1.05);
  const features = gene.features
    .filter(f => f.at <= stage)
    .map(f => ({
      ...f,
      size: f.size * [0.74, 1, 1.24][Math.min(2, stage - f.at + (f.at > 1 ? 1 : 0))],
    }));
  return { shape: p, features };
}

/* ---------- weaving two kin into one ---------- */
/* What a brand-new element grows on a hybrid, on top of what the parents give. */
const HYBRID_PARTS = {
  steam: [
    { slot: 'back', type: 'vents', size: 1.05, n: 5, color: 0x7c4a58, tip: 0xffe9e2, at: 1 },
    { slot: 'horns', type: 'ram', size: 0.7, color: 0x7c4a58, tip: 0xffd8d0, at: 2 },
  ],
  storm: [
    { slot: 'horns', type: 'bolt', size: 0.95, color: 0xf2d13c, tip: 0xfff9c9, at: 1 },
    { slot: 'tailtip', type: 'bolt', size: 0.9, color: 0xf2d13c, tip: 0xfff9c9, at: 2 },
  ],
  magma: [
    { slot: 'back', type: 'crust', size: 1, color: 0x33242c, tip: 0xff6a1f, at: 1 },
    { slot: 'horns', type: 'spike', size: 1.1, n: 2, color: 0x33242c, tip: 0xff6a1f, at: 2 },
  ],
  frost: [
    { slot: 'horns', type: 'crown', size: 0.95, color: 0x9ccbee, tip: 0xf4fcff, at: 1 },
    { slot: 'back', type: 'crystals', size: 1, n: 6, color: 0x9ccbee, tip: 0xf4fcff, at: 2 },
  ],
  bloom: [
    { slot: 'back', type: 'flowers', size: 1, n: 3, color: 0xf48fb8, tip: 0xffe3ee, at: 1 },
    { slot: 'ruff', type: 'petals', size: 0.95, color: 0x6fae4e, tip: 0xb9de7a, at: 2 },
  ],
  dune: [
    { slot: 'back', type: 'plates', size: 1, n: 7, color: 0xd39a5c, tip: 0x8ff0e0, at: 1 },
    { slot: 'horns', type: 'ram', size: 0.95, color: 0xf1ddb6, tip: 0xd39a5c, at: 2 },
  ],
  prism: [
    { slot: 'tailtip', type: 'streamers', size: 1.1, color: 0xffffff, tip: 0xb9a2ff, at: 1 },
    { slot: 'horns', type: 'crown', size: 1.1, color: 0xe9deff, tip: 0xffffff, at: 2 },
  ],
};
/* How many features may share a body slot. Extra ones are dropped, spirit parent first in line. */
const SLOT_ROOM = {
  ears: 1,
  horns: 2,
  back: 2,
  tailtip: 1,
  ruff: 1,
  wings: 1,
  face: 1,
  cheeks: 1,
  shoulders: 1,
};
/* pattern, scale, amount, paint color, how much it shines */
const HYBRID_PATTERN = {
  steam: ['swirl', 2.9, 0.2, 0xffc9bc, 0.35],
  storm: ['bolts', 5.4, 0.42, 0xffe45c, 1],
  magma: ['cracks', 5.5, 0.26, 0xff6a1f, 1],
  frost: ['facets', 5, 0.4, 0xeaf8ff, 0.6],
  bloom: ['spots', 9, 0.36, 0xf7a8c8, 0.25],
  dune: ['waves', 11, 0.17, 0x8ff0e0, 0.7],
  prism: ['swirl', 2.6, 0.32, 0xc9b6ff, 1],
};

function blendNumbers(a, b, t, R) {
  if (typeof a === 'number' && typeof b === 'number')
    return (a + (b - a) * t) * (1 + (R() - 0.5) * 2 * MERGE.wobble);
  if (isObj(a) && isObj(b)) {
    const o = {};
    for (const k in a) o[k] = k in b ? blendNumbers(a[k], b[k], t, R) : clone(a[k]);
    return o;
  }
  return clone(a);
}

/* body: gives the frame and the move. spirit: gives colors, features and the echo move. */
export function mergeGenes(body, spirit, seed = 1) {
  const R = rng(seed * 7919 + 13),
    A = body.shape,
    B = spirit.shape,
    t = 1 - MERGE.bodyShare;
  const mix = {};
  for (const e of BASE_ELEMENTS) {
    const m = ((body.mix[e] || 0) + (spirit.mix[e] || 0)) / 2;
    if (m > 0) mix[e] = Math.round(m * 1000) / 1000;
  }
  const el = elementOfMix(mix),
    E = ELEMENTS[el],
    hybridNew = el !== elementOfMix(body.mix) || el !== elementOfMix(spirit.mix);

  // frame
  const s = blendNumbers(A, B, t, R);
  s.head = blendNumbers(A.head, B.head, 1 - MERGE.headShare, R);
  s.snout = blendNumbers(A.snout, B.snout, 0.5, R);
  s.jaw = blendNumbers(A.jaw, B.jaw, 0.5, R);
  s.eye = blendNumbers(A.eye, B.eye, 0.5, R);
  s.eye.style = R() < 0.5 ? A.eye.style : B.eye.style;
  s.eye.pairs = Math.max(A.eye.pairs, B.eye.pairs);
  s.snout.nose = A.snout.nose;
  s.size = Math.min(1.25, blendNumbers(A.size, B.size, t, R) + 0.02);
  // legs are kept or dropped whole: half a leg is not a leg
  s.legs = { kind: A.legs.kind, sock: Math.max(A.legs.sock, B.legs.sock) };
  for (const k of ['f', 'm', 'h']) {
    const a = A.legs[k],
      b = B.legs[k],
      ha = a && a.on > 0.5,
      hb = b && b.on > 0.5;
    if (ha && hb) s.legs[k] = { ...blendNumbers(a, b, t, R), on: 1 };
    else if (ha) s.legs[k] = { ...clone(a), on: 1 };
    else if (hb && k === 'm') {
      s.legs[k] = { ...clone(b), on: R() < 0.7 ? 1 : 0 };
    } else if (hb && k === 'f') {
      s.legs[k] = { ...clone(b), on: 1 };
      if (!s.legs.kind || !(A.legs.h && A.legs.h.on > 0.5)) s.legs.kind = B.legs.kind;
    } else s.legs[k] = { on: 0, len: 0.3, r: 0.08, foot: 0.08, splay: 0.1 };
  }
  const legless = !(s.legs.f.on > 0.5) && !(s.legs.h.on > 0.5);
  s.hover =
    A.hover && B.hover ? (A.hover + B.hover) / 2 : A.hover ? A.hover * 0.85 : legless ? 0.12 : 0;
  s.torso.rise = A.torso.rise + (B.torso.rise - A.torso.rise) * 0.22;
  if (A.gait) s.gait = A.gait;
  else delete s.gait;
  s.tail.on = A.tail.on > 0.5 || B.tail.on > 0.5 ? 1 : 0;
  if (!(A.tail.on > 0.5) && s.tail.on) s.tail = { ...blendNumbers(B.tail, A.tail, 0.25, R), on: 1 };

  // colors: body keeps the ground, the new element re-dyes it, spirit colors the details
  const ca = body.colors,
    cb = spirit.colors,
    dye = hybridNew ? 0.46 : 0.12;
  const colors = {
    base: mixColor(mixColor(ca.base, cb.base, 0.3), E.dye, dye),
    belly: mixColor(mixColor(ca.belly, cb.belly, 0.5), E.bit, 0.18),
    accent: mixColor(cb.accent, cb.base, 0.3),
    dark: mixColor(ca.dark, cb.dark, 0.5),
    glow: hybridNew ? E.glow : mixColor(ca.glow, cb.glow, 0.5),
    eye: R() < 0.5 ? mixColor(ca.eye, E.glow, 0.35) : mixColor(cb.eye, E.glow, 0.35),
  };

  // features: the new element's own growths first, then the spirit's, then the body's, until each slot is full
  const pool = [],
    used = {},
    seen = {};
  if (hybridNew) for (const f of HYBRID_PARTS[el] || []) pool.push({ ...f, from: 'weave' });
  const lists = [
    spirit.features.map(f => ({ ...f, from: 'spirit' })),
    body.features.map(f => ({ ...f, from: 'body' })),
  ];
  for (let i = 0; i < Math.max(lists[0].length, lists[1].length); i++)
    for (const l of lists) if (l[i]) pool.push(l[i]);
  const features = [];
  for (const f of pool) {
    const key = f.slot + f.type,
      room = SLOT_ROOM[f.slot] ?? 1;
    if (seen[key]) {
      seen[key].size = Math.min(1.5, Math.max(seen[key].size, f.size) * 1.08);
      continue;
    }
    if ((used[f.slot] || 0) >= room) continue;
    if (['shell', 'case', 'crust', 'rocks', 'club'].includes(f.type) && used.rock) continue; // one armor at a time
    if (['shell', 'case', 'crust', 'rocks', 'club'].includes(f.type)) used.rock = 1;
    const g = clone(f);
    delete g.from;
    if (f.from !== 'weave' && hybridNew) {
      g.color = mixColor(g.color, E.dye, 0.2);
      g.tip = mixColor(g.tip, f.slot === 'tailtip' || f.slot === 'back' ? E.glow : E.bit, 0.3);
    }
    used[f.slot] = (used[f.slot] || 0) + 1;
    seen[key] = g;
    features.push(g);
  }

  // stats, moves, traits
  const gen = Math.max(body.gen, spirit.gen) + 1,
    bonus = MERGE.statBonus + MERGE.genBonus * Math.min(5, gen - 1),
    stats = {};
  for (const k of ['hp', 'power', 'guard'])
    stats[k] = Math.round((body.stats[k] * 0.55 + spirit.stats[k] * 0.45) * bonus * 10) / 10;
  stats.speed = Math.round((body.stats.speed * 0.55 + spirit.stats.speed * 0.45 + 0.1) * 100) / 100;
  const traits = [...new Set([...body.traits, ...spirit.traits])].slice(0, MERGE.maxTraits);
  const pat = HYBRID_PATTERN[el];
  return {
    species: [...new Set([...body.species, ...spirit.species])],
    shape: s,
    pattern2:
      hybridNew && pat
        ? { type: pat[0], scale: pat[1], amount: pat[2], warp: 1, color: pat[3], glow: pat[4] }
        : clone(spirit.pattern2 || B.pattern),
    features,
    colors,
    mix,
    move: body.move,
    echo: spirit.move !== body.move ? spirit.move : spirit.echo || null,
    traits,
    stats,
    role: body.role,
    gen,
    pre: body.pre,
    suf: spirit.suf,
    breed: blendName(body, spirit),
    seed,
  };
}

/* Two names meet in the middle: Brandle + Cobblet = Branlet. */
export function blendName(a, b) {
  if (a.pre === b.pre && a.suf === b.suf) return a.breed;
  let n = a.pre + b.suf;
  n = n.replace(/(.)\1\1/g, '$1$1').replace(/thh/g, 'th');
  return n[0].toUpperCase() + n.slice(1);
}

/* Weave two kin records into a new one. */
/* The Loom knows a few ways to weave the same pair. They only change how the child looks:
   base = [what to mix into its main color, how much], belly the same, pattern and how big its parts are. */
const LOOKS = [
  {},
  { base: ['spirit', 0.62], pattern: ['stripes', 10, 0.36], parts: 1.14 },
  {
    base: ['belly', 0.42],
    belly: [0xffffff, 0.3],
    pattern: ['spots', 6, 0.46],
    parts: 0.9,
    eye: 1,
  },
  {
    base: ['dark', 0.46],
    belly: ['glow', 0.22],
    pattern: ['swirl', 4, 0.34],
    parts: 1.2,
    shine: 0.5,
  },
  { base: ['glow', 0.34], pattern: ['bands', 12, 0.4], parts: 1, eye: 1 },
  { base: [0xffffff, 0.46], belly: ['spirit', 0.3], pattern: ['patches', 5, 0.42], parts: 1.08 },
];
export const LOOK_COUNT = LOOKS.length;
function restyle(gene, look, spirit) {
  const L = LOOKS[look % LOOKS.length],
    c = { ...gene.colors },
    of = from => (from === 'spirit' ? spirit.colors.base : (c[from] ?? from));
  const base = L.base ? mixColor(c.base, of(L.base[0]), L.base[1]) : c.base,
    belly = L.belly ? mixColor(c.belly, of(L.belly[0]), L.belly[1]) : c.belly;
  gene.colors = { ...c, base, belly };
  if (L.pattern) {
    const [type, scale, amount] = L.pattern;
    gene.pattern2 = { type, scale, amount, warp: 1, color: c.accent, glow: L.shine || 0 };
  }
  if (L.eye) gene.shape.eye.style = gene.shape.eye.style ? 0 : 1;
  for (const f of gene.features) f.size = Math.min(1.5, f.size * (L.parts || 1));
}
/* o.kept = share of the parents' level it starts with, o.look = which of the looks above */
export function weave(bodyKin, spiritKin, seed = 1, o = {}) {
  const gene = mergeGenes(bodyKin.gene, spiritKin.gene, seed),
    kept = o.kept ?? MERGE.levelKept;
  if (o.look) restyle(gene, o.look, spiritKin.gene);
  if (bodyKin.gene.gilt || spiritKin.gene.gilt) gild(gene); // gold always comes through
  const level = Math.max(1, Math.round(((bodyKin.level + spiritKin.level) / 2) * kept));
  return makeKin(gene, level, { parents: [bodyKin.gene.breed, spiritKin.gene.breed] });
}
/* a golden kin: rare, a little stronger, and very pleased with itself */
export function gild(gene) {
  gene.gilt = 1;
  gene.colors = {
    ...gene.colors,
    base: mixColor(0xf2be45, gene.colors.base, 0.14),
    belly: 0xfff4cc,
    accent: mixColor(0xb8702a, gene.colors.accent, 0.25),
  };
  return gene;
}
/* Same two parents always preview the same child, so what you see is what you get. */
export function pairSeed(a, b) {
  let h = 2166136261;
  for (const ch of a.id + '>' + b.id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) % 100000;
}
export const threadList = kin => threadsOf(elementOf(kin));
