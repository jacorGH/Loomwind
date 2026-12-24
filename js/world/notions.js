// NOTIONS — somebody's lost sewing box, spread all over the forest and far too big for one weaver.
// In Giants mode an army can carry them home, and each one leaves you something for good.
//
// at = where it lies, need = how many it takes to carry, give = what it adds, see game/perks.js.
import { clay, B } from './oddments.js';
import { bake } from './props.js';
const { sin, cos, PI } = Math;

// prettier-ignore
export const NOTIONS = [
  { id: 'nThimble', name: 'Silver thimble', icon: 'thimble', at: [-10.5, 30], need: 6, size: 0.95, tufts: 30, give: { hp: 30 }, text: 'You wear it as a hat. 30 more health.', make: () => thimble(0xc9d2e6, 0x8d97b8) },
  { id: 'nReel', name: 'Cotton reel', icon: 'spool', at: [-64, 18], need: 10, size: 1.0, tufts: 40, give: { chainTime: 1.5 }, text: 'Enough thread to keep a chain going. It waits longer.', make: reel },
  { id: 'nNeedle', name: 'Darning needle', icon: 'needle', at: [63, 20], need: 12, size: 0.95, tufts: 45, give: { kinPower: 0.1 }, text: 'Everyone gets something sharp. Kinlings bite 10% harder.', make: needle },
  { id: 'nTape', name: 'Tape measure', icon: 'lasso', at: [-49, -54], need: 14, size: 1.05, tufts: 50, give: { throwReach: 2, hornReach: 2 }, text: 'Now you know how far is far. Throws and horn reach further.', make: tape },
  { id: 'nScissors', name: 'Stork scissors', icon: 'scissors', at: [49, -54], need: 16, size: 1.1, tufts: 55, give: { throwRate: 0.18 }, text: 'Snip, snip. You throw faster.', make: scissors },
  { id: 'nCushion', name: 'Pincushion', icon: 'shield', at: [6.5, -34], need: 20, size: 1.15, tufts: 60, give: { kinHearts: 1 }, text: 'Soft to land on. Every kinling can take one more blow.', make: cushion },
  { id: 'nGold', name: 'Golden thimble', icon: 'crown', at: [-13, -80], need: 26, size: 1.35, tufts: 120, give: { hp: 40, flare: 0.3 }, text: 'Nan Weld\u2019s own. 40 more health, and giants answer your call sooner.', make: () => thimble(0xf6cf5a, 0xb8801c) },
];

const loop = (n, f) => Array.from({ length: n + 1 }, (_, i) => f((i / n) * PI * 2, i));
const tube = (S, pts, color, seg = 6) => S.tube(pts, { bone: 'b', color, seg });

function thimble(light, dark) {
  const S = clay(light, dark);
  // little dents all the way round, as a proper thimble has
  S.layerStyle[0].bump = (x, y, z) =>
    -0.03 *
    Math.max(0, sin(Math.atan2(z, x) * 14 + Math.floor(y * 9) * 1.57) * sin(y * 28)) *
    (y > 0.35 ? 1 : 0);
  S.limb([0, 0.08, 0], [0, 1.0, 0], 0.62, 0.47, { ...B, k: 0.05 });
  S.ball([0, 1.12, 0], [0.47, 0.34, 0.47], { ...B, k: 0.12 });
  tube(
    S,
    loop(20, a => ({ p: [cos(a) * 0.66, 0.1, sin(a) * 0.66], r: 0.09 })),
    dark,
  );
  tube(
    S,
    loop(20, a => ({ p: [cos(a) * 0.6, 0.3, sin(a) * 0.6], r: 0.045 })),
    dark,
  );
  return bake(S, 0.06);
}
function reel() {
  const S = clay(0xd9b06a, 0xe0533a);
  S.layerStyle[1].bump = (x, y) => 0.028 * sin(y * 62);
  for (const y of [0.1, 1.15]) {
    S.ball([0, y, 0], [0.68, 0.13, 0.68], { ...B, k: 0.03 });
    tube(
      S,
      loop(18, a => ({ p: [cos(a) * 0.66, y, sin(a) * 0.66], r: 0.055 })),
      0xb98343,
    );
  }
  S.limb([0, 0.24, 0], [0, 1.0, 0], 0.46, 0.46, { ...B, layer: 1, k: 0.05 });
  // a loose end trails behind
  tube(
    S,
    [0, 1, 2, 3, 4, 5].map(i => ({
      p: [0.44 + i * 0.2, 0.5 - i * 0.1, 0.1 * sin(i * 1.6)],
      r: 0.035,
    })),
    0xe0533a,
    5,
  );
  return bake(S, 0.06);
}
function needle() {
  const S = clay(0xdfe4f4, 0x9aa3c4);
  // stuck through a scrap of cloth, so that there is something to hold on to
  tube(
    S,
    [
      [-1.5, 0.2, 0.004],
      [-1.1, 0.3, 0.05],
      [0, 0.56, 0.085],
      [1.05, 0.8, 0.09],
    ].map(([x, y, r]) => ({ p: [x, y, 0], r })),
    0xdfe4f4,
    8,
  );
  tube(
    S,
    loop(12, a => ({
      p: [1.27 + cos(a) * 0.24, 0.85 + sin(a) * 0.12 + cos(a) * 0.05, 0],
      r: 0.055,
    })),
    0xdfe4f4,
  );
  S.ball([-0.1, 0.42, 0], [0.62, 0.12, 0.5], { ...B, k: 0.1 });
  S.ball([0.25, 0.3, 0.1], [0.42, 0.22, 0.4], { ...B, layer: 1, k: 0.1 });
  tube(
    S,
    [0, 1, 2, 3, 4, 5, 6].map(i => ({
      p: [1.27 - i * 0.12, 0.86 - i * 0.12, 0.05 + 0.16 * sin(i)],
      r: 0.03,
    })),
    0x3fa7d6,
    5,
  );
  return bake(S, 0.065);
}
function tape() {
  const S = clay(0xe8a838, 0xb8701c);
  S.ball([0, 0.58, 0], [0.62, 0.62, 0.2], { ...B, k: 0.06 });
  for (const s of [-1, 1]) {
    tube(
      S,
      loop(22, a => ({ p: [cos(a) * 0.55, 0.58 + sin(a) * 0.55, s * 0.13], r: 0.075 })),
      0xb8701c,
    );
    tube(
      S,
      loop(16, a => ({ p: [cos(a) * 0.3, 0.58 + sin(a) * 0.3, s * 0.18], r: 0.035 })),
      0xf6ead0,
    );
    S.bead([0, 0.58, s * 0.2], [0.13, 0.13, 0.06], {
      bone: 'b',
      color: 0x7a4a24,
      rows: 4,
      seg: 10,
    });
  }
  // the tape itself, with its tab
  S.blade({
    base: [0.45, 0.1, 0],
    dir: [1, 0.05, 0],
    side: [0, 0, 1],
    len: 1.0,
    w: 0.2,
    shape: () => 1,
    color: 0xf6ead0,
    thick: 0.05,
    bone: 'b',
  });
  for (let i = 0; i < 5; i++)
    S.bead([0.66 + i * 0.17, 0.14 + i * 0.01, 0.12], [0.018, 0.02, i % 2 ? 0.05 : 0.09], {
      bone: 'b',
      color: 0x3a2a24,
      rows: 3,
      seg: 5,
    });
  S.bead([1.48, 0.16, 0], [0.06, 0.07, 0.24], { bone: 'b', color: 0xc9d2e6, rows: 4, seg: 8 });
  return bake(S, 0.065);
}
function scissors() {
  const S = clay(0xf2c14e, 0xdfe4f4);
  for (const s of [-1, 1]) {
    // handles, then blades like a long beak
    tube(
      S,
      loop(14, a => ({ p: [-0.95 + cos(a) * 0.3, 0.42, s * (0.36 + sin(a) * 0.26)], r: 0.085 })),
      0xf2c14e,
    );
    S.limb([-0.68, 0.42, s * 0.3], [0, 0.42, 0], 0.1, 0.15, { ...B, k: 0.05 });
    tube(
      S,
      [
        [0, 0.03, 0.13],
        [0.6, 0.09, 0.12],
        [1.2, 0.05, 0.07],
        [1.6, 0.0, 0.01],
      ].map(([x, z, r]) => ({ p: [x, 0.42, s * z * -1], r })),
      0xdfe4f4,
    );
  }
  S.bead([0, 0.55, 0], [0.13, 0.07, 0.13], { bone: 'b', color: 0xb8801c, rows: 4, seg: 10 });
  // a folded scrap underneath
  S.ball([0.1, 0.16, 0], [0.75, 0.14, 0.42], { ...B, layer: 1, k: 0.1 });
  S.layerStyle[1].color = 0x63cdb4;
  return bake(S, 0.065);
}
function cushion() {
  const S = clay(0xd8403a, 0x4f8a45);
  // a tomato, as they have always been
  S.layerStyle[0].bump = (x, y, z) => -0.05 * Math.abs(cos(Math.atan2(z, x) * 3)) ** 8;
  S.ball([0, 0.52, 0], [0.76, 0.54, 0.76], { ...B, k: 0.1 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    S.blade({
      base: [cos(a) * 0.06, 1.03, sin(a) * 0.06],
      dir: [cos(a), 0.02, sin(a)],
      side: [-sin(a), 0, cos(a)],
      len: 0.5,
      w: 0.13,
      color: 0x4f8a45,
      thick: 0.05,
      bend: -0.24,
      bone: 'b',
    });
  }
  S.bead([0, 1.07, 0], [0.09, 0.07, 0.09], { bone: 'b', color: 0x3a6a34, rows: 4, seg: 8 });
  const heads = [0xf2c14e, 0x3fa7d6, 0xffffff, 0xb4508a, 0x63cdb4];
  heads.forEach((c, i) => {
    const a = i * 1.3 + 0.5,
      d = [cos(a) * 0.62, 0.72, sin(a) * 0.62];
    tube(
      S,
      [0.5, 1.18].map(t => ({ p: [d[0] * t, 0.62 + d[1] * t * 0.62, d[2] * t], r: 0.022 })),
      0xdfe4f4,
      5,
    );
    S.bead([d[0] * 1.22, 0.62 + d[1] * 0.76, d[2] * 1.22], 0.085, {
      bone: 'b',
      color: c,
      rows: 5,
      seg: 8,
    });
  });
  return bake(S, 0.065);
}
