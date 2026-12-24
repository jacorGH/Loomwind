// SCULPT — turns a list of soft shapes into one smooth skin.
//
// A kin's body is described as blobs and tapered limbs. They are blended with a
// "smooth union", so where two shapes meet the surface flows between them like
// clay. That is what lets two kin merge into one believable body: we blend the
// numbers, then sculpt again.
//
// No Three.js in here on purpose: plain arrays in, plain arrays out.

/* ---------- tiny vector helpers ---------- */
export const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = t => t * t * (3 - 2 * t);
const lin = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export const hexLin = h => [
  lin(((h >> 16) & 255) / 255),
  lin(((h >> 8) & 255) / 255),
  lin((h & 255) / 255),
];

/* What each piece of geometry is, so the shader knows how to paint it. */
export const KIND = { SKIN: 0, FLAT: 1, WING: 2, GLOW: 3, EYE: 4, FLAME: 5, ROCK: 6 };

export class Sculpt {
  constructor() {
    this.bones = []; // {name, parent, pos}
    this.boneId = {};
    this.layers = [[], [], []]; // 0 skin, 1 shell/armor, 2 jaw. Layers meet with a crisp line.
    this.layerStyle = [
      { kind: KIND.SKIN },
      { kind: KIND.ROCK, color: 0x888888 },
      { kind: KIND.SKIN },
    ];
    this.parts = []; // finished hard pieces
  }

  bone(name, parent, pos) {
    const i = this.bones.length;
    this.bones.push({ name, parent: parent == null ? -1 : this.boneId[parent], pos: pos.slice() });
    this.boneId[name] = i;
    return i;
  }

  /* Tapered limb from a to b. opts: bone, bone2, k (softness), belly (direction painted as belly),
     tag {accent, dark, glow}, wide (side-to-side stretch), layer */
  limb(a, b, ra, rb, o = {}) {
    const wide = o.wide || 1;
    const p = {
      t: 1,
      a,
      b,
      ra,
      rb,
      k: o.k ?? 0.08,
      wide,
      belly: o.belly || null,
      tag: o.tag || null,
      b1: this.boneId[o.bone],
      b2: this.boneId[o.bone2 ?? o.bone],
      w0: o.w0 ?? 0,
      w1: o.w1 ?? 1,
    };
    const R = Math.max(ra, rb),
      W = Math.max(1, wide);
    p.lo = [Math.min(a[0], b[0]) - R * W, Math.min(a[1], b[1]) - R, Math.min(a[2], b[2]) - R];
    p.hi = [Math.max(a[0], b[0]) + R * W, Math.max(a[1], b[1]) + R, Math.max(a[2], b[2]) + R];
    const ba = v3.sub(b, a);
    if (wide !== 1) ba[0] /= wide;
    p.ba = ba;
    p.l2 = Math.max(1e-6, v3.dot(ba, ba));
    p.rr = ra - rb;
    p.a2 = p.l2 - p.rr * p.rr;
    this.layers[o.layer || 0].push(p);
    return p;
  }

  /* Egg shape at c with radii r, optionally tipped forward/back by rx. */
  ball(c, r, o = {}) {
    if (typeof r === 'number') r = [r, r, r];
    const p = {
      t: 0,
      c,
      r,
      k: o.k ?? 0.08,
      belly: o.belly || null,
      tag: o.tag || null,
      rx: o.rx || 0,
      rz: o.rz || 0,
      b1: this.boneId[o.bone],
      b2: this.boneId[o.bone2 ?? o.bone],
      cut: o.cut || 0,
    };
    const R = Math.max(r[0], r[1], r[2]);
    const e = p.rx || p.rz ? [R, R, R] : r;
    p.lo = v3.sub(c, e);
    p.hi = v3.add(c, e);
    p.cx = Math.cos(p.rx);
    p.sx = Math.sin(p.rx);
    p.cz = Math.cos(p.rz);
    p.sz = Math.sin(p.rz);
    this.layers[o.layer || 0].push(p);
    return p;
  }

  _dist(p, x, y, z) {
    if (p.t === 0) {
      x -= p.c[0];
      y -= p.c[1];
      z -= p.c[2];
      if (p.rz) {
        const x1 = p.cz * x + p.sz * y;
        y = -p.sz * x + p.cz * y;
        x = x1;
      }
      if (p.rx) {
        const y1 = p.cx * y + p.sx * z;
        z = -p.sx * y + p.cx * z;
        y = y1;
      }
      const ax = x / p.r[0],
        ay = y / p.r[1],
        az = z / p.r[2];
      const k0 = Math.sqrt(ax * ax + ay * ay + az * az);
      const bx = ax / p.r[0],
        by = ay / p.r[1],
        bz = az / p.r[2];
      const k1 = Math.sqrt(bx * bx + by * by + bz * bz);
      return k1 < 1e-9 ? -Math.min(p.r[0], p.r[1], p.r[2]) : (k0 * (k0 - 1)) / k1;
    }
    const w = p.wide,
      ba = p.ba;
    const px = (x - p.a[0]) / w,
      py = y - p.a[1],
      pz = z - p.a[2];
    const l2 = p.l2,
      rr = p.rr,
      a2 = p.a2,
      il2 = 1 / l2;
    const yy = px * ba[0] + py * ba[1] + pz * ba[2],
      zz = yy - l2;
    const qx = px * l2 - ba[0] * yy,
      qy = py * l2 - ba[1] * yy,
      qz = pz * l2 - ba[2] * yy;
    const x2 = qx * qx + qy * qy + qz * qz,
      y2 = yy * yy * l2,
      z2 = zz * zz * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    let d;
    if (Math.sign(zz) * a2 * z2 > k) d = Math.sqrt(x2 + z2) * il2 - p.rb;
    else if (Math.sign(yy) * a2 * y2 < k) d = Math.sqrt(x2 + y2) * il2 - p.ra;
    else d = (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - p.ra;
    return w < 1 ? d * w : d;
  }

  /* Distance to a whole layer at one point. */
  at(layer, x, y, z) {
    const L = this.layers[layer];
    let f = 1e3;
    for (let i = 0; i < L.length; i++) {
      const p = L[i],
        m = p.k + 0.01;
      // far outside this shape's box? it cannot change the answer
      const dx = Math.max(p.lo[0] - x, 0, x - p.hi[0]),
        dy = Math.max(p.lo[1] - y, 0, y - p.hi[1]),
        dz = Math.max(p.lo[2] - z, 0, z - p.hi[2]);
      if (f < 900 && dx * dx + dy * dy + dz * dz > (f + m) * (f + m) && f + m > 0) continue;
      const d = this._dist(p, x, y, z);
      if (p.cut) {
        const h = Math.max(p.k - Math.abs(f + d), 0) / p.k;
        f = Math.max(f, -d) + h * h * p.k * 0.25;
      } else {
        const h = Math.max(p.k - Math.abs(f - d), 0) / p.k;
        f = Math.min(f, d) - h * h * p.k * 0.25;
      }
    }
    const st = this.layerStyle[layer];
    if (st.bump) f += st.bump(x, y, z);
    return f;
  }

  normalAt(layer, x, y, z, e = 0.012) {
    const a = this.at(layer, x + e, y - e, z - e),
      b = this.at(layer, x - e, y - e, z + e);
    const c = this.at(layer, x - e, y + e, z - e),
      d = this.at(layer, x + e, y + e, z + e);
    return v3.norm([a - b - c + d, -a - b + c + d, -a + b - c + d]);
  }

  /* March from a point inside the body outwards; returns the surface point and its normal. */
  surface(origin, dir, layer = 0) {
    const d = v3.norm(dir);
    let t = 0,
      p = origin;
    for (let i = 0; i < 48; i++) {
      const f = this.at(layer, p[0], p[1], p[2]);
      if (f > -0.002 && i > 0 && f < 0.004) break;
      t += f < 0 ? Math.max(-f * 0.9, 0.004) : -f * 0.9;
      p = v3.mad(origin, d, t);
    }
    return { p, n: this.normalAt(layer, p[0], p[1], p[2]) };
  }

  /* ---------- hard pieces ---------- */

  _part(nv, ni) {
    const g = {
      pos: new Float32Array(nv * 3),
      nor: new Float32Array(nv * 3),
      col: new Float32Array(nv * 3),
      mask: new Float32Array(nv * 4),
      info: new Float32Array(nv * 4),
      si: new Uint8Array(nv * 4),
      sw: new Float32Array(nv * 4),
      idx: new Uint32Array(ni),
      nv,
      ni,
    };
    this.parts.push(g);
    return g;
  }

  /* A tapered tube along points. pts: [{p, r, w}] where w is 0..1 blend from bone to bone2.
     Used for horns, spikes, claws, antennae, crystals. */
  tube(pts, o = {}) {
    const seg = o.seg || 7,
      n = pts.length,
      facet = !!o.facet;
    const color = hexLin(o.color ?? 0xffffff),
      tip = hexLin(o.tip ?? o.color ?? 0xffffff);
    const b1 = this.boneId[o.bone],
      b2 = this.boneId[o.bone2 ?? o.bone];
    const rings = [];
    let up = o.up || [0, 0, 1];
    for (let i = 0; i < n; i++) {
      const d = v3.norm(v3.sub(pts[Math.min(n - 1, i + 1)].p, pts[Math.max(0, i - 1)].p));
      let s = v3.cross(up, d);
      if (v3.len(s) < 1e-3) s = v3.cross([1, 0, 0], d);
      s = v3.norm(s);
      up = v3.norm(v3.cross(d, s));
      const ring = [];
      for (let j = 0; j < seg; j++) {
        const a = (j / seg) * Math.PI * 2 + (o.twist || 0) * i;
        const c = Math.cos(a),
          q = Math.sin(a) * (o.flat || 1);
        const nn = v3.norm(v3.add(v3.mul(s, c), v3.mul(up, q / (o.flat || 1) ** 2)));
        ring.push({
          p: v3.add(pts[i].p, v3.add(v3.mul(s, c * pts[i].r), v3.mul(up, q * pts[i].r))),
          n: nn,
          v: i / (n - 1),
          w: pts[i].w ?? 0,
        });
      }
      rings.push(ring);
    }
    const kind = o.kind ?? KIND.FLAT,
      glow = o.glow || 0;
    if (!facet) {
      const g = this._part(n * seg, (n - 1) * seg * 6 + (seg - 2) * 3);
      let q = 0;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < seg; j++)
          this._put(g, q++, rings[i][j], color, tip, kind, b1, b2, j / seg, glow);
      let t = 0;
      for (let i = 0; i < n - 1; i++)
        for (let j = 0; j < seg; j++) {
          const a = i * seg + j,
            b = i * seg + ((j + 1) % seg),
            c = a + seg,
            d = b + seg;
          g.idx.set([a, b, c, b, d, c], t);
          t += 6;
        }
      for (let j = 1; j < seg - 1; j++) {
        g.idx.set([(n - 1) * seg, (n - 1) * seg + j, (n - 1) * seg + j + 1], t);
        t += 3;
      }
      return g;
    }
    const g = this._part((n - 1) * seg * 6, (n - 1) * seg * 6);
    let q = 0;
    for (let i = 0; i < n - 1; i++)
      for (let j = 0; j < seg; j++) {
        const A = rings[i][j],
          B = rings[i][(j + 1) % seg],
          C = rings[i + 1][j],
          D = rings[i + 1][(j + 1) % seg];
        const fn = v3.norm(v3.cross(v3.sub(B.p, A.p), v3.sub(C.p, A.p)));
        const nn = v3.len(fn) < 0.5 ? v3.norm(v3.cross(v3.sub(D.p, B.p), v3.sub(C.p, B.p))) : fn;
        for (const V of [A, B, C, B, D, C]) {
          this._put(
            g,
            q,
            { p: V.p, n: nn, v: V.v, w: V.w },
            color,
            tip,
            kind,
            b1,
            b2,
            j / seg,
            glow,
          );
          g.idx[q] = q;
          q++;
        }
      }
    return g;
  }

  _put(g, i, V, c0, c1, kind, b1, b2, u, glow = 0, ao = 1) {
    g.pos.set(V.p, i * 3);
    g.nor.set(V.n, i * 3);
    g.col.set(v3.lerp(c0, c1, V.v), i * 3);
    g.info.set([kind, u, V.v, ao], i * 4);
    g.mask[i * 4 + 3] = glow;
    g.si[i * 4] = b1;
    g.si[i * 4 + 1] = b2;
    g.sw[i * 4] = 1 - V.w;
    g.sw[i * 4 + 1] = V.w;
  }

  /* A thin leaf-like blade: ears, feathers, fins, petals, ruff tufts.
     base, dir (along), side (across), len, w (half width), shape(v)->0..1, bend, cup, thick */
  blade(o) {
    const rows = o.rows || 6,
      cols = o.cols || 4;
    const d = v3.norm(o.dir),
      s0 = v3.norm(v3.sub(o.side, v3.mul(d, v3.dot(o.side, d)))),
      nrm = v3.norm(v3.cross(s0, d));
    const c0 = hexLin(o.color ?? 0xffffff),
      c1 = hexLin(o.tip ?? o.color ?? 0xffffff),
      ci = o.inner != null ? hexLin(o.inner) : null;
    const b1 = this.boneId[o.bone],
      b2 = this.boneId[o.bone2 ?? o.bone];
    const shape = o.shape || (v => Math.sin(Math.PI * Math.pow(v, 0.7)));
    const th = o.thick ?? 0.02,
      W = cols + 1,
      H = rows + 1;
    const g = this._part(W * H * 2, rows * cols * 12);
    const P = (v, x, side) => {
      const w = o.w * Math.max(0.0, shape(v));
      const e = (1 - x * x) * (1 - v * v * 0.6) * th * 0.5;
      let p = v3.mad(o.base, d, v * o.len);
      p = v3.mad(
        p,
        nrm,
        (o.bend || 0) * v * v * o.len + (o.cup || 0) * x * x * w + side * (e + 0.0015),
      );
      return v3.mad(p, s0, x * w);
    };
    let q = 0;
    for (const side of [1, -1])
      for (let i = 0; i <= rows; i++)
        for (let j = 0; j <= cols; j++) {
          const v = i / rows,
            x = (j / cols) * 2 - 1,
            p = P(v, x, side),
            h = 0.02;
          const a = v3.sub(P(Math.min(1, v + h), x, side), P(Math.max(0, v - h), x, side));
          const wv = Math.max(0.02, shape(v));
          const b = v3.add(
            v3.mul(s0, 1),
            v3.mul(nrm, 2 * x * (o.cup || 0) * wv - (side * x * th * 0.5) / Math.max(0.03, o.w)),
          );
          let n = v3.norm(v3.cross(b, a));
          if (side < 0) n = v3.mul(n, -1);
          const front = side > 0;
          const col0 = front && ci && Math.abs(x) < 0.62 && v > 0.06 && v < 0.86 ? ci : c0,
            col1 = col0 === ci ? ci : c1;
          this._put(
            g,
            q++,
            { p, n, v, w: o.bone2 ? smooth(v) : 0 },
            col0,
            col1,
            o.kind ?? KIND.FLAT,
            b1,
            b2,
            j / cols,
            o.glow || 0,
          );
        }
    let t = 0;
    for (let sd = 0; sd < 2; sd++)
      for (let i = 0; i < rows; i++)
        for (let j = 0; j < cols; j++) {
          const a = sd * W * H + i * W + j,
            b = a + 1,
            c = a + W,
            e = c + 1;
          g.idx.set(sd ? [a, c, b, b, c, e] : [a, b, c, b, e, c], t);
          t += 6;
        }
    return g;
  }

  /* A broad wing or fin surface. outline(u) -> {lead:[x,y,z], trail:[x,y,z]} in model space.
     face 1 = lies flat like a wing, face 0 = stands up like a dorsal fin.
     edge = color along the trailing edge, spot = give it an eyespot, bones = one bone per row. */
  sheet(o) {
    const nu = o.nu || 10,
      nv = o.nv || 5,
      W = nv + 1,
      H = nu + 1,
      face = o.face ?? 1;
    const c0 = hexLin(o.color),
      c1 = hexLin(o.tip ?? o.color),
      ce = o.edge != null ? hexLin(o.edge) : null;
    const b1 = this.boneId[o.bone],
      b2 = this.boneId[o.bone2 ?? o.bone],
      th = o.thick ?? 0.018;
    const grid = [];
    for (let i = 0; i <= nu; i++) {
      const u = i / nu,
        e = o.outline(u);
      for (let j = 0; j <= nv; j++) {
        const v = j / nv,
          p = v3.lerp(e.lead, e.trail, v);
        p[1] += (o.camber || 0) * Math.sin(Math.PI * v) * (1 - u * 0.5);
        grid.push(p);
      }
    }
    const g = this._part(W * H * 2, nu * nv * 12);
    let q = 0;
    for (const side of [1, -1])
      for (let i = 0; i <= nu; i++)
        for (let j = 0; j <= nv; j++) {
          const at = (a, b) => grid[clamp(a, 0, nu) * W + clamp(b, 0, nv)];
          const du = v3.sub(at(i + 1, j), at(i - 1, j)),
            dv = v3.sub(at(i, j + 1), at(i, j - 1));
          let n = v3.norm(v3.cross(du, dv));
          if (n[face] < 0) n = v3.mul(n, -1);
          const edge = j === 0 || j === nv || i === nu ? 0.002 : th * 0.5;
          const u = i / nu,
            v = j / nv,
            p = v3.mad(at(i, j), n, side * edge);
          const col = ce ? v3.lerp(v3.lerp(c0, c1, u), ce, v * v) : c0,
            colT = ce ? col : c1;
          const row = o.bones ? this.boneId[o.bones[Math.min(o.bones.length - 1, i)]] : null;
          this._put(
            g,
            q,
            {
              p,
              n: v3.mul(n, side),
              v: u,
              w: row == null && o.bone2 ? smooth(clamp((u - 0.3) / 0.35, 0, 1)) : 0,
            },
            col,
            colT,
            o.kind ?? KIND.WING,
            row ?? b1,
            row ?? b2,
            v,
            o.glow || 0,
          );
          if (o.spot != null) g.mask[q * 4] = 1;
          q++;
        }
    // work out which way the quads face so both sides are visible
    const a0 = grid[W * 2 + 1],
      a1 = grid[W * 2 + 2],
      a2 = grid[3 * W + 1];
    const flip = v3.cross(v3.sub(a1, a0), v3.sub(a2, a0))[face] < 0;
    let t = 0;
    for (let sd = 0; sd < 2; sd++)
      for (let i = 0; i < nu; i++)
        for (let j = 0; j < nv; j++) {
          const a = sd * W * H + i * W + j,
            b = a + 1,
            c = a + W,
            e = c + 1;
          g.idx.set((sd === 1) !== flip ? [a, c, b, b, c, e] : [a, b, c, b, e, c], t);
          t += 6;
        }
    return g;
  }

  /* An eye: a glossy dome lying on the skin. The shader paints iris, pupil and lids. */
  eye(p, n, r, o = {}) {
    const rings = 4,
      seg = 14;
    let up = o.up || [0, 1, 0];
    up = v3.norm(v3.sub(up, v3.mul(n, v3.dot(up, n))));
    const s = v3.norm(v3.cross(up, n));
    const g = this._part(1 + rings * seg, seg * 3 + (rings - 1) * seg * 6);
    const b = this.boneId[o.bone],
      c = [1, 1, 1],
      bulge = o.bulge ?? 0.5,
      tall = o.tall ?? 1.12;
    const put = (i, x, y) => {
      const rr = Math.min(1, x * x + y * y),
        h = Math.sqrt(1 - rr);
      const P = v3.add(
        v3.add(v3.mad(p, n, (h * bulge - 0.12) * r), v3.mul(s, x * r)),
        v3.mul(up, y * r * tall),
      );
      const N = v3.norm(v3.add(v3.add(v3.mul(n, h + 0.25), v3.mul(s, x)), v3.mul(up, y)));
      g.pos.set(P, i * 3);
      g.nor.set(N, i * 3);
      g.col.set(c, i * 3);
      g.info.set([KIND.EYE, x * (o.side || 1), y, 1], i * 4);
      g.si[i * 4] = b;
      g.sw[i * 4] = 1;
    };
    put(0, 0, 0);
    for (let i = 0; i < rings; i++)
      for (let j = 0; j < seg; j++) {
        const a = (j / seg) * Math.PI * 2,
          rr = (i + 1) / rings;
        put(1 + i * seg + j, Math.cos(a) * rr, Math.sin(a) * rr);
      }
    let t = 0;
    for (let j = 0; j < seg; j++) {
      g.idx.set([0, 1 + j, 1 + ((j + 1) % seg)], t);
      t += 3;
    }
    for (let i = 0; i < rings - 1; i++)
      for (let j = 0; j < seg; j++) {
        const a = 1 + i * seg + j,
          b2 = 1 + i * seg + ((j + 1) % seg),
          c2 = a + seg,
          d = b2 + seg;
        g.idx.set([a, c2, b2, b2, c2, d], t);
        t += 6;
      }
    return g;
  }

  /* Round bead: noses, gems, berries. */
  bead(p, r, o = {}) {
    if (typeof r === 'number') r = [r, r, r];
    const rows = o.rows || 5,
      seg = o.seg || 8,
      g = this._part((rows + 1) * seg, rows * seg * 6);
    const c0 = hexLin(o.color ?? 0xffffff),
      c1 = hexLin(o.tip ?? o.color ?? 0xffffff),
      b = this.boneId[o.bone];
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j < seg; j++) {
        const a = Math.PI * (i / rows - 0.5),
          q = (j / seg) * Math.PI * 2;
        const n = [Math.cos(a) * Math.cos(q), Math.sin(a), Math.cos(a) * Math.sin(q)];
        this._put(
          g,
          i * seg + j,
          {
            p: [p[0] + n[0] * r[0], p[1] + n[1] * r[1], p[2] + n[2] * r[2]],
            n: v3.norm([n[0] / r[0], n[1] / r[1], n[2] / r[2]]),
            v: i / rows,
            w: 0,
          },
          c0,
          c1,
          o.kind ?? KIND.FLAT,
          b,
          b,
          j / seg,
          o.glow || 0,
        );
      }
    let t = 0;
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < seg; j++) {
        const a = i * seg + j,
          b2 = i * seg + ((j + 1) % seg),
          c = a + seg,
          d = b2 + seg;
        g.idx.set([a, c, b2, b2, c, d], t);
        t += 6;
      }
    return g;
  }

  /* ---------- skinning a layer (surface nets) ---------- */

  _mesh(layer, cell) {
    const L = this.layers[layer];
    if (!L.length) return null;
    const lo = [1e9, 1e9, 1e9],
      hi = [-1e9, -1e9, -1e9];
    for (const p of L)
      for (let a = 0; a < 3; a++) {
        lo[a] = Math.min(lo[a], p.lo[a]);
        hi[a] = Math.max(hi[a], p.hi[a]);
      }
    const m = cell * 2.5;
    const nx = Math.ceil((hi[0] - lo[0] + m * 2) / cell) + 1,
      ny = Math.ceil((hi[1] - lo[1] + m * 2) / cell) + 1,
      nz = Math.ceil((hi[2] - lo[2] + m * 2) / cell) + 1;
    const ox = lo[0] - m,
      oy = lo[1] - m,
      oz = lo[2] - m;
    const F = new Float32Array(nx * ny * nz).fill(1e3);
    for (const p of L) {
      const e = p.k + cell * 2;
      const x0 = Math.max(0, Math.floor((p.lo[0] - e - ox) / cell)),
        x1 = Math.min(nx - 1, Math.ceil((p.hi[0] + e - ox) / cell));
      const y0 = Math.max(0, Math.floor((p.lo[1] - e - oy) / cell)),
        y1 = Math.min(ny - 1, Math.ceil((p.hi[1] + e - oy) / cell));
      const z0 = Math.max(0, Math.floor((p.lo[2] - e - oz) / cell)),
        z1 = Math.min(nz - 1, Math.ceil((p.hi[2] + e - oz) / cell));
      for (let z = z0; z <= z1; z++)
        for (let y = y0; y <= y1; y++) {
          let i = x0 + nx * (y + ny * z);
          for (let x = x0; x <= x1; x++, i++) {
            const d = this._dist(p, ox + x * cell, oy + y * cell, oz + z * cell),
              f = F[i];
            if (p.cut) {
              const h = Math.max(p.k - Math.abs(f + d), 0) / p.k;
              F[i] = Math.max(f, -d) + h * h * p.k * 0.25;
            } else {
              const h = Math.max(p.k - Math.abs(f - d), 0) / p.k;
              F[i] = Math.min(f, d) - h * h * p.k * 0.25;
            }
          }
        }
    }
    const bump = this.layerStyle[layer].bump;
    if (bump)
      for (let z = 0, i = 0; z < nz; z++)
        for (let y = 0; y < ny; y++)
          for (let x = 0; x < nx; x++, i++)
            if (F[i] < 0.3) F[i] += bump(ox + x * cell, oy + y * cell, oz + z * cell);

    const vid = new Int32Array(nx * ny * nz).fill(-1),
      pos = [],
      idx = [];
    const sx = 1,
      sy = nx,
      sz = nx * ny;
    const corner = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz];
    const edges = [0, 1, 0, 2, 0, 4, 1, 3, 1, 5, 2, 3, 2, 6, 3, 7, 4, 5, 4, 6, 5, 7, 6, 7];
    for (let z = 0; z < nz - 1; z++)
      for (let y = 0; y < ny - 1; y++)
        for (let x = 0; x < nx - 1; x++) {
          const i = x + sy * y + sz * z;
          let mask = 0;
          for (let c = 0; c < 8; c++) if (F[i + corner[c]] < 0) mask |= 1 << c;
          if (mask === 0 || mask === 255) continue;
          let px = 0,
            py = 0,
            pz = 0,
            n = 0;
          for (let e = 0; e < 24; e += 2) {
            const a = edges[e],
              b = edges[e + 1];
            if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
            const fa = F[i + corner[a]],
              fb = F[i + corner[b]],
              t = fa / (fa - fb);
            px += (a & 1) + ((b & 1) - (a & 1)) * t;
            py += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
            pz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
            n++;
          }
          vid[i] = pos.length / 3;
          pos.push(ox + (x + px / n) * cell, oy + (y + py / n) * cell, oz + (z + pz / n) * cell);
        }
    for (let z = 1; z < nz - 1; z++)
      for (let y = 1; y < ny - 1; y++)
        for (let x = 1; x < nx - 1; x++) {
          const i = x + sy * y + sz * z,
            f0 = F[i] < 0;
          const quad = (a, b, c, d, flip) => {
            if (a < 0 || b < 0 || c < 0 || d < 0) return;
            flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c);
          };
          if (f0 !== F[i + sx] < 0) quad(vid[i - sy - sz], vid[i - sz], vid[i - sy], vid[i], !f0);
          if (f0 !== F[i + sy] < 0) quad(vid[i - sx - sz], vid[i - sx], vid[i - sz], vid[i], !f0);
          if (f0 !== F[i + sz] < 0) quad(vid[i - sx - sy], vid[i - sy], vid[i - sx], vid[i], !f0);
        }
    return { pos, idx };
  }

  /* Build everything into one set of vertex arrays. */
  build(cell = 0.045) {
    const chunks = [];
    for (let layer = 0; layer < this.layers.length; layer++) {
      const L = this.layers[layer],
        M = this._mesh(layer, cell * (this.layerStyle[layer].fine || 1));
      if (!M) continue;
      const st = this.layerStyle[layer],
        nv = M.pos.length / 3,
        g = {
          pos: new Float32Array(M.pos),
          nor: new Float32Array(nv * 3),
          col: new Float32Array(nv * 3).fill(1),
          mask: new Float32Array(nv * 4),
          info: new Float32Array(nv * 4),
          si: new Uint8Array(nv * 4),
          sw: new Float32Array(nv * 4),
          idx: new Uint32Array(M.idx),
          nv,
          ni: M.idx.length,
        };
      const stc = st.color != null ? hexLin(st.color) : [1, 1, 1];
      const acc = new Float64Array(this.bones.length);
      for (let i = 0; i < nv; i++) {
        let x = g.pos[i * 3],
          y = g.pos[i * 3 + 1],
          z = g.pos[i * 3 + 2];
        let n = this.normalAt(layer, x, y, z);
        for (let s = 0; s < 2; s++) {
          const f = this.at(layer, x, y, z);
          if (Math.abs(f) < 0.0008 || Math.abs(f) > cell) break;
          x -= n[0] * f;
          y -= n[1] * f;
          z -= n[2] * f;
        }
        n = this.normalAt(layer, x, y, z);
        g.pos[i * 3] = x;
        g.pos[i * 3 + 1] = y;
        g.pos[i * 3 + 2] = z;
        g.nor.set(n, i * 3);
        g.col.set(stc, i * 3);
        // ambient occlusion: how quickly does open space open up along the normal?
        let occ = 0;
        for (let q = 1; q <= 4; q++) {
          const h = q * 0.05;
          occ +=
            Math.max(0, h - Math.min(this.at(0, x + n[0] * h, y + n[1] * h, z + n[2] * h), h)) / q;
        }
        if (layer !== 1 && this.layers[1].length)
          for (let q = 1; q <= 3; q++) {
            const h = q * 0.06;
            occ +=
              (Math.max(
                0,
                h - Math.max(0, Math.min(this.at(1, x + n[0] * h, y + n[1] * h, z + n[2] * h), h)),
              ) /
                q) *
              0.7;
          }
        const ao = clamp(1 - occ * 4.2, 0.25, 1);
        // who owns this vertex: nearby shapes share it by closeness
        acc.fill(0);
        let dm = 1e9;
        for (const p of L) {
          p._d = this._dist(p, x, y, z);
          if (!p.cut && p._d < dm) dm = p._d;
        }
        let sum = 0,
          belly = 0,
          m1 = 0,
          m2 = 0,
          m3 = 0;
        for (const p of L) {
          if (p.cut) continue;
          const soft = 0.05 + p.k * 0.6,
            w0 = 1 - (p._d - dm) / soft;
          if (w0 <= 0) continue;
          const w = w0 * w0;
          sum += w;
          let t = 0;
          if (p.b2 !== p.b1) {
            if (p.t === 1) {
              const q = [(x - p.a[0]) / p.wide, y - p.a[1], z - p.a[2]];
              t = smooth(clamp((v3.dot(q, p.ba) / p.l2 - p.w0) / (p.w1 - p.w0), 0, 1));
            } else t = 0.5;
          }
          acc[p.b1] += w * (1 - t);
          acc[p.b2] += w * t;
          if (p.tag && p.tag.belly) belly += w * p.tag.belly;
          else if (p.belly) belly += w * v3.dot(n, p.belly);
          else belly -= w * 0.4;
          if (p.tag) {
            m1 += w * (p.tag.accent || 0);
            m2 += w * (p.tag.dark || 0);
            m3 += w * (p.tag.glow || 0);
          }
        }
        g.mask.set([belly / sum, m1 / sum, m2 / sum, m3 / sum], i * 4);
        g.info.set([st.kind, 0, 0, ao], i * 4);
        for (let s = 0; s < 4; s++) {
          let best = -1,
            bw = 1e-4;
          for (let b = 0; b < acc.length; b++)
            if (acc[b] > bw) {
              bw = acc[b];
              best = b;
            }
          if (best < 0) break;
          g.si[i * 4 + s] = best;
          g.sw[i * 4 + s] = bw;
          acc[best] = 0;
        }
        const tw = g.sw[i * 4] + g.sw[i * 4 + 1] + g.sw[i * 4 + 2] + g.sw[i * 4 + 3] || 1;
        for (let s = 0; s < 4; s++) g.sw[i * 4 + s] /= tw;
      }
      chunks.push(g);
    }
    chunks.push(...this.parts);
    let nv = 0,
      ni = 0;
    for (const c of chunks) {
      nv += c.nv;
      ni += c.ni;
    }
    const out = {
      pos: new Float32Array(nv * 3),
      nor: new Float32Array(nv * 3),
      col: new Float32Array(nv * 3),
      mask: new Float32Array(nv * 4),
      info: new Float32Array(nv * 4),
      si: new Uint8Array(nv * 4),
      sw: new Float32Array(nv * 4),
      idx: new Uint32Array(ni),
      nv,
      ni,
      bones: this.bones,
    };
    let vo = 0,
      io = 0;
    for (const c of chunks) {
      out.pos.set(c.pos, vo * 3);
      out.nor.set(c.nor, vo * 3);
      out.col.set(c.col, vo * 3);
      out.mask.set(c.mask, vo * 4);
      out.info.set(c.info, vo * 4);
      out.si.set(c.si, vo * 4);
      out.sw.set(c.sw, vo * 4);
      for (let i = 0; i < c.ni; i++) out.idx[io + i] = c.idx[i] + vo;
      vo += c.nv;
      io += c.ni;
    }
    return out;
  }
}
