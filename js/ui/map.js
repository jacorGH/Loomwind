// MAP — the little round map in the corner, and the full map page.
// The land itself is stitched once from world/layout.js, so if you move a zone the map follows.
import { ICON } from './icons.js';
import { ZONES, PATHS, SPOTS, HUSH, BOUNDS, zoneWeights } from '../world/layout.js';
import { edgeDist } from '../world/ground.js';
import { cssColor } from '../kin/elements.js';
import { settings } from '../core/save.js';
import { $, el, clamp, TAU } from '../core/util.js';

const PX = 5; // pixels per meter in the stitched picture
const RANGE = 36; // how far the little map sees, in meters
const EVERY = 1 / 15; // the little map redraws this often, in seconds
const VIEW = { x0: -82, x1: 82, z0: -110, z1: 84 }; // the part of the world the full page shows
const THREAD = '#f3e7cb',
  GOLD = '#f2b63e',
  DARK = '#141a4a';

/* ============================== the stitched land ============================== */
/* where the walkable land ends, as short line pieces joined into closed loops */
function outline(step) {
  const { x0, x1, z0, z1 } = BOUNDS,
    ends = new Map(),
    key = p => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
  const cut = (ax, az, a, bx, bz, b) => {
    const t = a / (a - b);
    return [ax + (bx - ax) * t, az + (bz - az) * t];
  };
  const join = (p, q) => {
    ends.set(key(p), { p, next: q });
  };
  for (let z = z0; z < z1; z += step)
    for (let x = x0; x < x1; x += step) {
      const a = edgeDist(x, z),
        b = edgeDist(x + step, z),
        c = edgeDist(x + step, z + step),
        d = edgeDist(x, z + step),
        id = (a < 0 ? 8 : 0) | (b < 0 ? 4 : 0) | (c < 0 ? 2 : 0) | (d < 0 ? 1 : 0);
      if (!id || id === 15) continue;
      const T = () => cut(x, z, a, x + step, z, b),
        R = () => cut(x + step, z, b, x + step, z + step, c),
        B = () => cut(x, z + step, d, x + step, z + step, c),
        L = () => cut(x, z, a, x, z + step, d);
      // always with the land on the same side, so the pieces chain up
      if (id === 1) join(L(), B());
      else if (id === 2) join(B(), R());
      else if (id === 3) join(L(), R());
      else if (id === 4) join(R(), T());
      else if (id === 5) (join(R(), T()), join(L(), B()));
      else if (id === 6) join(B(), T());
      else if (id === 7) join(L(), T());
      else if (id === 8) join(T(), L());
      else if (id === 9) join(T(), B());
      else if (id === 10) (join(T(), L()), join(B(), R()));
      else if (id === 11) join(T(), R());
      else if (id === 12) join(R(), L());
      else if (id === 13) join(R(), B());
      else if (id === 14) join(B(), L());
    }
  const loops = [];
  while (ends.size) {
    const [first] = ends.keys(),
      loop = [];
    let k = first;
    while (ends.has(k)) {
      const e = ends.get(k);
      ends.delete(k);
      loop.push(e.p);
      k = key(e.next);
    }
    if (loop.length > 8) loops.push(loop);
  }
  return loops;
}

let art = null;
/* the picture of the land, made the first time anyone looks at a map */
export function landPicture() {
  if (art) return art;
  const { x0, x1, z0, z1 } = BOUNDS,
    W = (x1 - x0) * PX,
    H = (z1 - z0) * PX,
    c = document.createElement('canvas'),
    g = c.getContext('2d');
  c.width = W;
  c.height = H;
  const X = x => (x - x0) * PX,
    Z = z => (z - z0) * PX;
  // the cloth it is stitched on
  g.fillStyle = DARK;
  g.fillRect(0, 0, W, H);
  // dyes of each place, worked out small and blown up soft
  const n = 2.5,
    tw = Math.ceil((x1 - x0) / n),
    th = Math.ceil((z1 - z0) / n),
    dye = document.createElement('canvas');
  dye.width = tw;
  dye.height = th;
  const dg = dye.getContext('2d'),
    im = dg.createImageData(tw, th),
    w = {},
    part = (hex, s) => (hex >> s) & 255;
  for (let j = 0; j < th; j++)
    for (let i = 0; i < tw; i++) {
      zoneWeights(x0 + (i + 0.5) * n, z0 + (j + 0.5) * n, w);
      const o = (j * tw + i) * 4;
      let r = 0,
        gr = 0,
        b = 0;
      for (const k in w) {
        const a = ZONES[k].grass,
          e = ZONES[k].leaf;
        r += w[k] * (part(a, 16) * 0.6 + part(e, 16) * 0.4);
        gr += w[k] * (part(a, 8) * 0.6 + part(e, 8) * 0.4);
        b += w[k] * (part(a, 0) * 0.6 + part(e, 0) * 0.4);
      }
      im.data[o] = r;
      im.data[o + 1] = gr;
      im.data[o + 2] = b;
      im.data[o + 3] = 255;
    }
  dg.putImageData(im, 0, 0);
  // little stitched trees in the thicket
  let s = 5;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.lineCap = 'round';
  g.lineWidth = 2.2;
  for (let i = 0; i < 1500; i++) {
    const x = x0 + R() * (x1 - x0),
      z = z0 + R() * (z1 - z0),
      d = edgeDist(x, z);
    if (d < 2.4 || d > 17) continue;
    const px = X(x),
      pz = Z(z),
      t = 5 + R() * 4;
    g.strokeStyle = `rgba(150,160,232,${0.5 - d * 0.024})`;
    g.beginPath();
    g.moveTo(px, pz + t);
    g.lineTo(px, pz - t);
    g.moveTo(px - t * 0.7, pz + t * 0.2);
    g.lineTo(px, pz - t * 0.6);
    g.lineTo(px + t * 0.7, pz + t * 0.2);
    g.stroke();
  }
  // the land: dyed, then hatched like satin stitch
  const land = new Path2D();
  for (const loop of outline(1.5)) {
    loop.forEach(([x, z], i) => (i ? land.lineTo(X(x), Z(z)) : land.moveTo(X(x), Z(z))));
    land.closePath();
  }
  g.save();
  g.shadowColor = 'rgba(4,6,30,.8)';
  g.shadowBlur = 14;
  g.shadowOffsetY = 5;
  g.fillStyle = '#5c7a4a';
  g.fill(land);
  g.restore();
  g.save();
  g.clip(land);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(dye, 0, 0, tw * n * PX, th * n * PX);
  g.lineWidth = 1.6;
  for (let i = -H; i < W; i += 6) {
    g.strokeStyle = (i / 6) % 2 ? 'rgba(255,250,225,.13)' : 'rgba(20,24,70,.14)';
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + H * 0.8, H);
    g.stroke();
  }
  // trodden ways
  g.lineJoin = 'round';
  for (const [width, color, dash] of [
    [19, 'rgba(70,46,40,.34)', []],
    [4.6, 'rgba(255,240,208,.85)', [9, 10]],
  ]) {
    g.lineWidth = width;
    g.strokeStyle = color;
    g.setLineDash(dash);
    for (const p of PATHS) {
      g.beginPath();
      p.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
      g.stroke();
    }
  }
  g.setLineDash([]);
  for (const [x, z, r] of SPOTS.pools) {
    g.fillStyle = '#2f7f9e';
    g.strokeStyle = '#a8ecf0';
    g.lineWidth = 2.4;
    g.beginPath();
    g.ellipse(X(x), Z(z), r * PX * 0.82, r * PX * 0.72, 0, 0, TAU);
    g.fill();
    g.stroke();
    for (let k = -1; k < 2; k++) {
      g.beginPath();
      g.moveTo(X(x) - r * 1.8, Z(z) + k * 7);
      g.lineTo(X(x) + r * 1.8, Z(z) + k * 7);
      g.stroke();
    }
  }
  g.strokeStyle = '#ff7a2e';
  g.lineWidth = 3.4;
  for (const [x, z] of SPOTS.fissures)
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + x;
      g.beginPath();
      g.moveTo(X(x), Z(z));
      g.lineTo(X(x) + Math.cos(a) * 11, Z(z) + Math.sin(a) * 11);
      g.stroke();
    }
  g.restore();
  // a running stitch all the way round
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(20,20,64,.55)';
  g.stroke(land);
  g.lineWidth = 3.2;
  g.strokeStyle = THREAD;
  g.setLineDash([10, 6]);
  g.stroke(land);
  return (art = { c, land });
}

/* ============================== marks ============================== */
/* each one is drawn around 0,0 and is about 10 pixels across */
const SHAPES = {
  dot(g, color, r = 3) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fill();
  },
  lantern(g, lit) {
    g.fillStyle = lit ? '#ffc65a' : '#7c86c4';
    if (lit) {
      g.shadowColor = '#ffb84a';
      g.shadowBlur = 6;
    }
    g.beginPath();
    g.moveTo(-2.6, -3.4);
    g.lineTo(2.6, -3.4);
    g.lineTo(3.8, 3.6);
    g.lineTo(-3.8, 3.6);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = DARK;
    g.lineWidth = 1.2;
    g.stroke();
    g.beginPath();
    g.moveTo(-3, -5);
    g.lineTo(3, -5);
    g.moveTo(-4, 5.2);
    g.lineTo(4, 5.2);
    g.strokeStyle = lit ? THREAD : '#a8b0e0';
    g.stroke();
  },
  loom(g) {
    g.lineWidth = 4.4;
    for (const s of [DARK, THREAD]) {
      g.strokeStyle = s;
      g.beginPath();
      g.moveTo(-4.6, 5);
      g.quadraticCurveTo(-5, -5, 0, -5.4);
      g.quadraticCurveTo(5, -5, 4.6, 5);
      g.moveTo(-1.5, 4);
      g.lineTo(-1.5, -3);
      g.moveTo(1.7, 4);
      g.lineTo(1.7, -3);
      g.stroke();
      g.lineWidth = 1.7;
    }
  },
  gate(g, open) {
    g.lineWidth = 4.6;
    for (const s of [DARK, open ? THREAD : '#c9a7ff']) {
      g.strokeStyle = s;
      g.beginPath();
      g.moveTo(-5, 4);
      g.quadraticCurveTo(0, -9, 5, 4);
      if (!open) {
        g.moveTo(-4, -3);
        g.lineTo(4, 4);
        g.moveTo(4, -3);
        g.lineTo(-4, 4);
      }
      g.stroke();
      g.lineWidth = 1.7;
    }
  },
  /* a tangle of the Hush: a small pale knot */
  tangle(g) {
    g.lineWidth = 4;
    for (const s of [DARK, '#f2eeff']) {
      g.strokeStyle = s;
      g.beginPath();
      g.arc(0, 0, 4, 0, TAU);
      g.moveTo(-5, -3);
      g.quadraticCurveTo(0, 6, 5, -3);
      g.moveTo(-5, 3);
      g.quadraticCurveTo(0, -6, 5, 3);
      g.stroke();
      g.lineWidth = 1.5;
    }
  },
  star(g) {
    g.fillStyle = '#e6dcff';
    g.strokeStyle = DARK;
    g.lineWidth = 1.4;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU,
        r = i % 2 ? 2.8 : 6.4;
      g.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
    }
    g.closePath();
    g.fill();
    g.stroke();
  },
  cocoon(g, color) {
    g.fillStyle = color || THREAD;
    g.strokeStyle = DARK;
    g.lineWidth = 1.3;
    g.beginPath();
    g.ellipse(0, 0, 2.9, 4, 0.5, 0, TAU);
    g.fill();
    g.stroke();
  },
  giant(g, color) {
    g.strokeStyle = DARK;
    g.fillStyle = color;
    g.lineWidth = 1.8;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU,
        r = i % 2 ? 5.4 : 7.6;
      g.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
    }
    g.closePath();
    g.fill();
    g.stroke();
  },
  goal(g) {
    g.fillStyle = GOLD;
    g.strokeStyle = '#3a2208';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(0, -6);
    g.lineTo(5, 0);
    g.lineTo(0, 6);
    g.lineTo(-5, 0);
    g.closePath();
    g.fill();
    g.stroke();
  },
  you(g) {
    g.fillStyle = '#fffdf2';
    g.strokeStyle = '#1a1240';
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(0, -7.4);
    g.lineTo(5.6, 5.8);
    g.lineTo(0, 2.8);
    g.lineTo(-5.6, 5.8);
    g.closePath();
    g.stroke();
    g.fill();
  },
};

/* everything worth a mark right now: put(shape, x, z, detail, size) */
function marks(G, put) {
  const f = G.save.flags;
  put('loom', SPOTS.loom[0], SPOTS.loom[1]);
  put('gate', SPOTS.gate[0], SPOTS.gate[1], !!f.gate);
  G.world.shrines.forEach(s => put('lantern', s.x, s.z, s.lit));
  for (const n of G.npcs) put('dot', n.group.position.x, n.group.position.z, '#9fe8c0', 2.4);
  if (G.army) G.army.marks(put);
  G.wonders.marks(put);
  for (const c of G.skein)
    if (!c.away) put('dot', c.pos.x, c.pos.z, cssColor(c.kin.gene.colors.base), 2.9);
  for (const w of G.wilds)
    if (w.alive) {
      const special = w.sack || w.elite || w.kin.gene.gilt;
      put(
        'dot',
        w.pos.x,
        w.pos.z,
        special ? '#ffd24a' : w.angry ? '#ff5a3c' : '#d9a7f2',
        special ? 4.2 : w.angry ? 3.6 : 2.8,
      );
    }
  if (G.boss?.alive && !G.army)
    put('giant', G.boss.pos.x, G.boss.pos.z, G.boss.freedNow ? '#9fe8c0' : '#d9a7f2');
}
function fog(g, G) {
  // color has gone from the far north until its giant is free
  if (G.save.flags.freed) return;
  const h = g.createRadialGradient(HUSH.x, HUSH.z, HUSH.full * 0.8, HUSH.x, HUSH.z, HUSH.edge);
  h.addColorStop(0, 'rgba(188,188,214,.72)');
  h.addColorStop(1, 'rgba(188,188,214,0)');
  g.save();
  g.scale(1 / PX, 1 / PX);
  g.translate(BOUNDS.x0 * PX, BOUNDS.z0 * PX);
  g.clip(landPicture().land);
  g.translate(-BOUNDS.x0 * PX, -BOUNDS.z0 * PX);
  g.scale(PX, PX);
  g.fillStyle = h;
  g.fillRect(HUSH.x - HUSH.edge, HUSH.z - HUSH.edge, HUSH.edge * 2, HUSH.edge * 2);
  g.restore();
}

/* ============================== the little map ============================== */
export class MiniMap {
  constructor(node, G) {
    this.G = G;
    this.node = node;
    this.c = $(node, 'canvas');
    this.g = this.c.getContext('2d');
    this.t = 0;
  }
  update(dt) {
    if (this.node.hidden || (this.t -= dt) > 0) return;
    this.t = EVERY;
    this.draw();
  }
  draw() {
    const G = this.G,
      g = this.g,
      size = this.node.clientWidth || 92,
      dpr = Math.min(3, devicePixelRatio || 1),
      px = Math.round(size * dpr);
    if (this.c.width !== px) this.c.width = this.c.height = px;
    const P = G.player,
      half = size / 2,
      k = half / RANGE,
      turn = settings.mapTurns ? G.cam.yaw + Math.PI : 0,
      sin = Math.sin(turn),
      cos = Math.cos(turn),
      { c } = landPicture();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, size, size);
    g.save();
    g.beginPath();
    g.arc(half, half, half, 0, TAU);
    g.clip();
    g.fillStyle = DARK;
    g.fillRect(0, 0, size, size);
    g.translate(half, half);
    g.rotate(turn);
    g.scale(k, k);
    g.translate(-P.pos.x, -P.pos.z);
    g.save();
    g.scale(1 / PX, 1 / PX);
    g.drawImage(c, BOUNDS.x0 * PX, BOUNDS.z0 * PX);
    g.restore();
    fog(g, G);
    g.restore();
    // marks stay upright, whichever way the land is turned
    const place = (x, z, edge) => {
      const dx = (x - P.pos.x) * k,
        dz = (z - P.pos.z) * k;
      let u = dx * cos - dz * sin,
        v = dx * sin + dz * cos;
      const d = Math.hypot(u, v),
        lim = half - 7;
      if (d > lim) {
        if (!edge) return null;
        u *= lim / d;
        v *= lim / d;
      }
      return [half + u, half + v];
    };
    const put = (shape, x, z, detail, r) => {
      const at = place(x, z, shape === 'goal');
      if (!at) return;
      g.save();
      g.translate(at[0], at[1]);
      SHAPES[shape](g, detail, r);
      g.restore();
    };
    marks(G, put);
    const goal = G.goalAt();
    if (goal) put('goal', goal[0], goal[1]);
    g.save();
    g.translate(half, half);
    g.rotate(turn + Math.PI - P.yaw);
    g.scale(0.86, 0.86);
    SHAPES.you(g);
    g.restore();
    // a knot of thread on the rim shows which way is north
    if (settings.mapTurns) {
      g.save();
      g.translate(half + Math.sin(turn) * (half - 5), half - Math.cos(turn) * (half - 5));
      g.fillStyle = THREAD;
      g.strokeStyle = DARK;
      g.lineWidth = 2.5;
      g.font = '800 10px Alegreya, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.strokeText('N', 0, 0.5);
      g.fillText('N', 0, 0.5);
      g.restore();
    }
  }
}

/* ============================== the full page ============================== */
const NAMES = [
  ['hub', 0, 17.5],
  ['first', 0, -12.5],
  ['ember', -6, -14],
  ['tide', 5, -14],
  ['gale', 3, -13],
  ['stone', -3, -13],
  ['gate', 0, 14],
  ['hem', 0, 11],
];
export function openMap(ui) {
  const G = ui.G,
    places = [
      { i: -1, name: 'Lanternroot', x: SPOTS.spring[0], z: SPOTS.spring[1] },
      ...G.world.shrines.map((s, i) => ({ i, name: s.name, x: s.x, z: s.z })),
    ],
    lit = p => p.i < 0 || G.world.shrines[p.i].lit;
  let chosen = null;
  const page = ui.sheet('Map', '');
  page.classList.add('mapped');
  $(page, '.body').outerHTML =
    `<div class="mapbox"><canvas aria-label="Map of the Loomwild"></canvas></div>
    <div class="mapfoot"><p></p><button class="btn" disabled>${ICON.light}<span>Follow a lantern</span></button></div>`;
  const box = $(page, '.mapbox'),
    canvas = $(page, 'canvas'),
    g = canvas.getContext('2d'),
    text = $(page, '.mapfoot p'),
    go = $(page, '.mapfoot .btn');
  let k = 1;
  const draw = () => {
    const bw = box.clientWidth,
      bh = box.clientHeight,
      dpr = Math.min(3, devicePixelRatio || 1);
    k = Math.min(bw / (VIEW.x1 - VIEW.x0), bh / (VIEW.z1 - VIEW.z0));
    const W = (VIEW.x1 - VIEW.x0) * k,
      H = (VIEW.z1 - VIEW.z0) * k;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const land = landPicture();
    g.setTransform(dpr * k, 0, 0, dpr * k, -VIEW.x0 * k * dpr, -VIEW.z0 * k * dpr);
    g.save();
    g.scale(1 / PX, 1 / PX);
    g.imageSmoothingQuality = 'high';
    g.drawImage(land.c, BOUNDS.x0 * PX, BOUNDS.z0 * PX);
    g.restore();
    fog(g, G);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const at = (x, z) => [(x - VIEW.x0) * k, (z - VIEW.z0) * k];
    const put = (shape, x, z, detail, r, size = 1.35) => {
      g.save();
      g.translate(...at(x, z));
      g.scale(size, size);
      SHAPES[shape](g, detail, r);
      g.restore();
    };
    // names, stitched above everything but the marks
    g.textAlign = 'center';
    g.lineJoin = 'round';
    for (const [id, dx, dz] of NAMES) {
      const [x, y] = at(ZONES[id].x + dx, ZONES[id].z + dz);
      g.font = `400 ${clamp(k * 7.6, 12, 21)}px Milonga, serif`;
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(16,18,60,.82)';
      g.strokeText(ZONES[id].name, x, y);
      g.fillStyle = '#fff0ce';
      g.fillText(ZONES[id].name, x, y);
    }
    marks(G, (shape, x, z, detail, r) => put(shape, x, z, detail, r, shape === 'dot' ? 1 : 1.5));
    if (chosen) {
      g.save();
      g.translate(...at(chosen.x, chosen.z));
      g.strokeStyle = GOLD;
      g.lineWidth = 2.6;
      g.setLineDash([5, 3]);
      g.beginPath();
      g.arc(0, 0, 15, 0, TAU);
      g.stroke();
      g.restore();
    }
    const goal = G.goalAt();
    if (goal) put('goal', goal[0], goal[1], null, 0, 1.6);
    g.save();
    g.translate(...at(G.player.pos.x, G.player.pos.z));
    g.rotate(Math.PI - G.player.yaw);
    g.scale(1.35, 1.35);
    SHAPES.you(g);
    g.restore();
  };
  const describe = () => {
    const busy = G.pinned;
    go.disabled = !chosen || !lit(chosen) || busy;
    $(go, 'span').textContent = chosen ? `Go to ${chosen.name}` : 'Follow a lantern';
    text.textContent = busy
      ? 'You cannot follow a lantern while a fight is on.'
      : !chosen
        ? 'Tap a lantern you have lit to go there.'
        : lit(chosen)
          ? 'The thread remembers the way.'
          : 'This lantern is still dark. Walk there once to light it.';
  };
  canvas.onclick = e => {
    const r = canvas.getBoundingClientRect(),
      x = (e.clientX - r.left) / k + VIEW.x0,
      z = (e.clientY - r.top) / k + VIEW.z0,
      near = places.map(p => [Math.hypot(p.x - x, p.z - z) * k, p]).sort((a, b) => a[0] - b[0])[0];
    chosen = near[0] < 34 ? near[1] : null;
    if (chosen) ui.snd('tap');
    draw();
    describe();
  };
  go.onclick = () => {
    const to = chosen.i;
    ui.closeAll();
    ui.app.onScreensClosed();
    G.travel(to);
  };
  ui.open(page, { enter: () => (draw(), describe()) });
  const again = () => page.isConnected && draw();
  addEventListener('resize', again);
  page.exit = () => removeEventListener('resize', again);
}
export const mapNode = () => el('button', 'minimap', '<canvas></canvas><span class="rim"></span>');
