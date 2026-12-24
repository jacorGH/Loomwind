// PHOTO MODE — the game holds its breath and the camera comes loose. One finger walks it around you,
// two fingers come closer or shift the picture. You see the finished picture first; from there it goes
// to the phone's own share sheet, which can save it to Photos.
import * as THREE from '../three.js';
import { ICON, icon } from './icons.js';
import { TITLE } from '../config.js';
import { ZONES } from '../world/layout.js';
import { groundHeight } from '../world/ground.js';
import { partOfDay } from '../world/hours.js';
import { settings } from '../core/save.js';
import { $, clamp, damp, el, localDay } from '../core/util.js';

const NEAR = 1.7, // how close the camera can come, and how far it can go, in meters
  FAR = 15,
  LENS = 40, // a longer lens than the game's, so faces look right
  SHARP = 2.5; // most picture dots per screen dot. More would be too much for an older phone

/* the light you can pick: a name, an icon and the time of day */
const LIGHTS = [
  { name: 'Light as it is', icon: 'clock', clock: null },
  { name: 'Early morning', icon: 'sun', clock: 0.262 },
  { name: 'Noon', icon: 'sun', clock: 0.5 },
  { name: 'Sunset', icon: 'sun', clock: 0.747 },
  { name: 'Night', icon: 'moon', clock: 0.92 },
];
const POSES = ['Caught in the act', 'All together', 'Hooray', 'Nap time'];
/* where your kin stand when they line up: meters to the right, meters behind you, and the turn */
const LINE = [
  [1.25, -0.5, -0.22],
  [-1.25, -0.35, 0.22],
  [2.2, 0.75, -0.35],
  [-2.15, 0.9, 0.35],
];
const v = new THREE.Vector3();

export function openPhoto(ui) {
  const app = ui.app,
    G = ui.G,
    P = G.player,
    cam = app.camera,
    hours = G.world.hours,
    fixedLight = !!G.night, // the Long Night brings its own
    canPose = !G.pinned && !G.army;
  // where everything was, so it can go back there
  const was = {
    clock: hours.clock,
    fov: cam.fov,
    yaw: P.yaw,
    kin: G.skein.map(c => ({ c, x: c.pos.x, z: c.pos.z, yaw: c.yaw })),
  };
  // `want` is where your fingers put the camera, `at` follows it softly
  const want = { yaw: G.cam.yaw, pitch: G.cam.pitch, dist: G.cam.dist, right: 0, up: 0.95 },
    at = { ...want };
  let light = 0,
    pose = 0,
    cheerT = 0;

  const page = el(
    'div',
    'screen photo',
    `<div class="eye"></div>
    <button class="round small" data-back aria-label="Back">${ICON.back}</button>
    <p class="how">One finger looks around. Two fingers come closer, or move the picture.</p>
    <div class="tray">
      <button class="btn ghost" data-pose ${canPose ? '' : 'hidden'}></button>
      <button class="shutter" data-shoot aria-label="Take the picture"><i></i></button>
      <button class="btn ghost" data-light ${fixedLight ? 'hidden' : ''}></button>
    </div>`,
  );
  const name = () => {
    $(page, '[data-pose]').innerHTML = `${icon('hoop')}<span>${POSES[pose]}</span>`;
    $(page, '[data-light]').innerHTML =
      `${icon(LIGHTS[light].icon)}<span>${LIGHTS[light].name}</span>`;
  };

  /* ---------- your fingers ---------- */
  const eye = $(page, '.eye'),
    fingers = new Map();
  const pair = () => {
    const [a, b] = [...fingers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
  };
  eye.onpointerdown = e => {
    eye.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    page.classList.add('used');
  };
  eye.onpointermove = e => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const two = fingers.size === 2 && pair(),
      dx = e.clientX - f.x,
      dy = e.clientY - f.y;
    f.x = e.clientX;
    f.y = e.clientY;
    if (two) {
      const now = pair(),
        meters = (2 * want.dist * Math.tan((cam.fov * Math.PI) / 360)) / innerHeight;
      want.dist = clamp((want.dist * two.d) / now.d, NEAR, FAR);
      want.right = clamp(want.right - (now.x - two.x) * meters, -4, 4);
      want.up = clamp(want.up + (now.y - two.y) * meters, 0, 5);
    } else if (fingers.size === 1) {
      want.yaw -= dx * 0.0062;
      want.pitch = clamp(want.pitch + dy * 0.0052, -0.32, 1.35);
    }
  };
  eye.onpointerup = eye.onpointercancel = e => fingers.delete(e.pointerId);
  eye.onwheel = e => {
    want.dist = clamp(want.dist * Math.exp(e.deltaY * 0.0012), NEAR, FAR);
  };

  /* ---------- everyone in place ---------- */
  const lineUp = () => {
    const a = want.yaw + Math.PI, // they look into the camera
      rx = Math.cos(a),
      rz = -Math.sin(a),
      bx = -Math.sin(a),
      bz = -Math.cos(a);
    P.h.group.rotation.y = P.yaw = a;
    P.rig.pose = null;
    was.kin.forEach(({ c }, i) => {
      const [right, back, turn] = LINE[i % LINE.length],
        gap = 1 + Math.max(0, c.radius - 0.4) * 0.8;
      c.jump(P.pos.x + (rx * right + bx * back) * gap, P.pos.z + (rz * right + bz * back) * gap);
      c.yaw = a + turn;
      c.appear = 1;
      c.km.u.uGone.value = 0;
      c.rig.pose = pose === 3 ? 'rest' : null;
    });
  };
  const back = () => {
    P.h.group.rotation.y = P.yaw = was.yaw;
    for (const { c, x, z, yaw } of was.kin) {
      if (c.gone) continue;
      c.jump(x, z);
      c.yaw = yaw;
      c.rig.pose = null;
    }
  };

  /* ---------- each frame ---------- */
  const step = dt => {
    for (const k in want) at[k] = damp(at[k], want[k], 14, dt);
    if (pose) {
      P.rig.update(dt);
      if (pose === 2 && (cheerT -= dt) <= 0) {
        cheerT = 1.5;
        P.rig.play('cheer', 1.4);
        for (const { c } of was.kin) c.rig.play('cheer', 1.1 + Math.random() * 0.3);
      }
      for (const { c } of was.kin) c.tick(dt);
      G.fx.update(dt);
    }
    // in the game, whoever walks between you and the camera turns see-through. Not in a picture
    for (const { c } of was.kin) c.km.u.uFade.value = 0;
    G.world.update(dt, cam, P.pos);
    aim();
  };
  const aim = () => {
    const cp = Math.cos(at.pitch),
      sx = Math.sin(at.yaw),
      sz = Math.cos(at.yaw);
    // the point it circles around: you, moved to the side and up by two fingers
    v.set(P.pos.x - sz * at.right, P.pos.y + at.up, P.pos.z + sx * at.right);
    cam.position.set(
      v.x - sx * cp * at.dist,
      v.y + Math.sin(at.pitch) * at.dist,
      v.z - sz * cp * at.dist,
    );
    cam.position.y = Math.max(cam.position.y, groundHeight(cam.position.x, cam.position.z) + 0.25);
    cam.lookAt(v);
    if (cam.fov !== LENS) {
      cam.fov = LENS;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
  };

  /* ---------- the shutter ---------- */
  const shoot = () => {
    const r = app.renderer,
      raw = document.createElement('canvas'),
      usual = app.dpr;
    // once at full sharpness, straight into a picture
    app.dpr =
      settings.look === 'retro' ? usual : Math.max(usual, Math.min(devicePixelRatio || 1, SHARP));
    r.setPixelRatio(app.dpr);
    r.setSize(innerWidth, innerHeight, false);
    app.fxFov = 0;
    app.draw();
    raw.width = r.domElement.width;
    raw.height = r.domElement.height;
    raw.getContext('2d').drawImage(r.domElement, 0, 0);
    app.fxFov = 0;
    app.resize();
    app.draw();
    ui.snd('shutter');
    app.haptic([8, 30, 12]);
    G.tell('photo');
    const flash = el('div', 'flash');
    page.append(flash);
    setTimeout(() => {
      flash.remove();
      openPicture(ui, raw, caption(G));
    }, 260);
  };

  page.onclick = e => {
    if (e.target.closest('[data-back]')) return ui.back();
    if (e.target.closest('[data-shoot]')) return shoot();
    if (e.target.closest('[data-light]')) {
      light = (light + 1) % LIGHTS.length;
      hours.clock = LIGHTS[light].clock ?? was.clock;
    } else if (e.target.closest('[data-pose]')) {
      pose = (pose + 1) % POSES.length;
      cheerT = 0;
      if (pose) lineUp();
      else back();
      if (pose === 1) {
        // step around to the front, where everyone is looking
        want.dist = Math.min(want.dist, was.kin.length > 2 ? 8.5 : 6.5);
        want.pitch = 0.2;
        want.up = 0.8;
        want.right = 0;
      }
    } else return;
    ui.snd('tap');
    name();
  };
  name();
  ui.open(page, {
    enter: () => {
      app.photo = step;
      aim();
    },
    exit: () => {
      app.photo = null;
      if (pose) back();
      hours.clock = was.clock;
      cam.fov = was.fov;
      cam.updateProjectionMatrix();
      G.cam.snap();
      G.world.update(0.001, cam, P.pos);
    },
  });
}

/* what it says under a framed picture */
function caption(G) {
  const zone = ZONES[G.zoneName]?.name || 'the forest',
    where = G.night ? `Room ${G.night.depth} of a Long Night` : zone,
    when = G.night
      ? ''
      : { Night: ' by night', Dusk: ' at sunset', Dawn: ' at first light' }[
          partOfDay(G.world.hours.clock)
        ] || '';
  return `${settings.name}, ${where[0].toUpperCase()}${where.slice(1)}${when}`;
}

/* ============================== the finished picture ============================== */
/* a mat of indigo cloth with a running stitch, and a line of writing under the picture */
function framed(raw, text) {
  const W = raw.width,
    H = raw.height,
    m = Math.round(Math.min(W, H) * 0.045),
    foot = Math.round(m * 2.6),
    cv = document.createElement('canvas'),
    x = cv.getContext('2d');
  cv.width = W + m * 2;
  cv.height = H + m + foot;
  x.fillStyle = '#242c74';
  x.fillRect(0, 0, cv.width, cv.height);
  x.fillStyle = 'rgba(8, 8, 40, 0.16)';
  for (let i = 0; i < cv.width; i += 4) x.fillRect(i, 0, 1.4, cv.height);
  x.fillStyle = 'rgba(255, 255, 255, 0.035)';
  for (let i = 0; i < cv.height; i += 5) x.fillRect(0, i, cv.width, 1.6);
  x.save();
  x.beginPath();
  x.roundRect(m, m, W, H, m * 0.35);
  x.clip();
  x.drawImage(raw, m, m);
  x.restore();
  x.strokeStyle = '#f2b63e';
  x.lineWidth = m * 0.09;
  x.setLineDash([m * 0.42, m * 0.26]);
  x.lineCap = 'round';
  x.beginPath();
  x.roundRect(m * 0.5, m * 0.5, cv.width - m, cv.height - m, m * 0.6);
  x.stroke();
  // the writing shrinks if it has to
  const y = H + m + foot * 0.42,
    room = W - m * 1.2;
  let size = m * 1.02;
  const font = s => `${s}px Milonga, Georgia, serif`;
  x.textBaseline = 'middle';
  x.font = font(size);
  const own = x.measureText(TITLE).width,
    wide = x.measureText(text).width;
  if (wide + own + m > room) size *= room / (wide + own + m);
  x.font = font(size);
  x.fillStyle = '#f3e7cb';
  x.fillText(text, m * 1.4, y);
  x.fillStyle = '#f2b63e';
  x.textAlign = 'right';
  x.fillText(TITLE, m + W - m * 0.4, y);
  return cv;
}

function openPicture(ui, raw, text) {
  let frame = true,
    file = null,
    url = '';
  const page = ui.sheet(
    'Your picture',
    `<div class="print"><img alt="The picture you took"></div>
    <div class="btns">
      <button class="btn ghost" data-frame>No frame</button>
      <button class="btn" data-share>${icon('share')}Save or share</button>
    </div>
    <p class="note center">You can also press and hold the picture to save it.</p>`,
  );
  page.classList.add('picture');
  const make = () => {
    const cv = frame ? framed(raw, text) : raw;
    cv.toBlob(
      blob => {
        if (!blob) return;
        file = new File([blob], `loomwild-${localDay()}.jpg`, { type: 'image/jpeg' });
        URL.revokeObjectURL(url);
        url = URL.createObjectURL(blob);
        $(page, 'img').src = url;
      },
      'image/jpeg',
      0.93,
    );
  };
  page.addEventListener('click', async e => {
    if (e.target.closest('[data-frame]')) {
      frame = !frame;
      $(page, '[data-frame]').textContent = frame ? 'No frame' : 'Add a frame';
      ui.snd('tap');
      make();
    }
    if (!e.target.closest('[data-share]') || !file) return;
    ui.snd('tap');
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
      } catch {
        /* they closed the share sheet, or the phone said no: the picture is still here */
      }
      return;
    }
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
  });
  ui.open(page, { enter: make, exit: () => URL.revokeObjectURL(url) });
}
