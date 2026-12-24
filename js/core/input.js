// INPUT — thumbs first, keyboard second. Left side moves, right side looks, with a
// strip between them that does nothing so the two never get mixed up.
import { settings } from './save.js';
import { clamp, events } from './util.js';

const MOVE = { w: 0.46, top: 0.48 }; // the move zone: this much of the width, below this height
const LOOK = { from: 0.54, top: 0.42 }; // the look zone: from here across, plus everything above this height
const STICK = 54,
  DEAD = 0.14; // stick travel in pixels, and how much of it is ignored
// Two thumbs swiping the same way open the ring menu. It has to be deliberate, so walking and looking
// at the same time never sets it off: both land within `land` seconds, the first has hardly moved yet,
// and both travel `far` pixels in much the same direction within `time` seconds.
const PAIR = { land: 0.24, still: 12, far: 34, time: 0.6, alike: 0.78 };

export const input = {
  x: 0,
  y: 0,
  lookX: 0,
  lookY: 0,
  bind: false,
  enabled: false,
  ...events(),
  stick: { on: false, x: 0, y: 0, dx: 0, dy: 0 },
};

export function attachInput(surface) {
  let moveId = null,
    lookId = null,
    lx = 0,
    ly = 0,
    sx = 0,
    sy = 0,
    lookT = 0,
    lookMoved = 0;
  const st = input.stick,
    keys = new Set(),
    thumbs = new Map(); // every finger on the picture, and where it came down
  let pair = null; // two thumbs that may be about to swipe
  const letGo = () => {
    moveId = lookId = null;
    st.on = false;
    input.x = input.y = input.lookX = input.lookY = 0;
  };
  const land = e => {
    const now = performance.now() / 1000;
    if (settings.ringSwipe && thumbs.size === 1) {
      const [a] = thumbs.values();
      if (now - a.t < PAIR.land && Math.hypot(a.x - a.x0, a.y - a.y0) < PAIR.still)
        pair = { a: a.id, b: e.pointerId, t: now };
    } else pair = null;
    thumbs.set(e.pointerId, {
      id: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      x: e.clientX,
      y: e.clientY,
      t: now,
    });
  };
  /* true while two thumbs might still be a swipe, so the hero stands still until it is clear */
  const deciding = e => {
    const f = thumbs.get(e.pointerId);
    if (f) {
      f.x = e.clientX;
      f.y = e.clientY;
    }
    if (!pair) return false;
    const a = thumbs.get(pair.a),
      b = thumbs.get(pair.b);
    if (!a || !b || performance.now() / 1000 - pair.t > PAIR.time) {
      pair = null;
      return false;
    }
    const ax = a.x - a.x0,
      ay = a.y - a.y0,
      bx = b.x - b.x0,
      by = b.y - b.y0,
      la = Math.hypot(ax, ay),
      lb = Math.hypot(bx, by),
      alike = (ax * bx + ay * by) / (la * lb || 1);
    if (
      (Math.max(la, lb) > PAIR.far && Math.min(la, lb) < 9) || // one steers, the other rests
      (Math.min(la, lb) > 14 && alike < 0.4) // they part ways
    ) {
      pair = null;
      return false;
    }
    if (la > PAIR.far && lb > PAIR.far && alike > PAIR.alike) {
      const x = ax + bx,
        y = ay + by,
        way = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up';
      pair = null;
      letGo();
      input.emit('ring', way);
    }
    return true;
  };
  const zone = (x, y) => {
    const W = innerWidth,
      H = innerHeight,
      u = settings.leftHanded ? 1 - x / W : x / W,
      v = y / H;
    if (u < MOVE.w && v > MOVE.top) return 'move';
    if (u > LOOK.from || v < LOOK.top) return 'look';
    return null;
  };
  const setStick = (x, y) => {
    let dx = x - sx,
      dy = y - sy;
    const d = Math.hypot(dx, dy);
    if (d > STICK) {
      sx += dx * (1 - STICK / d);
      sy += dy * (1 - STICK / d);
      dx *= STICK / d;
      dy *= STICK / d;
    }
    const m = clamp((Math.hypot(dx, dy) / STICK - DEAD) / (1 - DEAD)),
      a = Math.atan2(dy, dx);
    input.x = m ? Math.cos(a) * m : 0;
    input.y = m ? Math.sin(a) * m : 0;
    Object.assign(st, { x: sx, y: sy, dx, dy });
  };

  surface.addEventListener('pointerdown', e => {
    if (!input.enabled) return;
    input.emit('touch');
    if (e.pointerType === 'mouse') {
      lookId = e.pointerId;
      lx = e.clientX;
      ly = e.clientY;
      lookT = performance.now();
      lookMoved = 0;
      surface.setPointerCapture(e.pointerId);
      return;
    }
    land(e);
    const z = zone(e.clientX, e.clientY);
    if (z === 'move' && moveId == null) {
      moveId = e.pointerId;
      sx = e.clientX;
      sy = e.clientY;
      st.on = true;
      setStick(sx, sy);
      surface.setPointerCapture(e.pointerId);
    } else if (z === 'look' && lookId == null) {
      lookId = e.pointerId;
      lx = e.clientX;
      ly = e.clientY;
      lookT = performance.now();
      lookMoved = 0;
      surface.setPointerCapture(e.pointerId);
    }
  });
  surface.addEventListener('pointermove', e => {
    if (deciding(e)) return;
    if (e.pointerId === moveId) setStick(e.clientX, e.clientY);
    else if (e.pointerId === lookId) {
      const dx = e.clientX - lx,
        dy = e.clientY - ly;
      lx = e.clientX;
      ly = e.clientY;
      lookMoved += Math.abs(dx) + Math.abs(dy);
      if (lookMoved > 5) {
        input.lookX += dx;
        input.lookY += dy;
      }
    }
  });
  const up = e => {
    thumbs.delete(e.pointerId);
    pair = null;
    if (e.pointerId === moveId) {
      moveId = null;
      st.on = false;
      input.x = input.y = 0;
    } else if (e.pointerId === lookId) {
      lookId = null;
      if (e.type === 'pointerup' && lookMoved < 9 && performance.now() - lookT < 320)
        input.emit('tap', e.clientX, e.clientY);
    }
  };
  surface.addEventListener('pointerup', up);
  surface.addEventListener('pointercancel', up);

  /* keyboard, for testing on a big screen */
  const axis = () => {
    const l = keys.has('KeyA') || keys.has('ArrowLeft'),
      r = keys.has('KeyD') || keys.has('ArrowRight'),
      u = keys.has('KeyW') || keys.has('ArrowUp'),
      d = keys.has('KeyS') || keys.has('ArrowDown');
    const x = (r ? 1 : 0) - (l ? 1 : 0),
      y = (d ? 1 : 0) - (u ? 1 : 0),
      m = Math.hypot(x, y) || 1;
    if (moveId == null) {
      input.x = x / m;
      input.y = y / m;
    }
  };
  const MAP = {
    KeyJ: 'attack',
    Space: 'dodge',
    KeyL: 'rally',
    KeyE: 'interact',
    KeyQ: 'ring',
    Escape: 'menu',
    Digit1: 'kin0',
    Digit2: 'kin1',
    Digit3: 'kin2',
    Digit4: 'kin3',
    Tab: 'next',
  };
  addEventListener('keydown', e => {
    if (e.repeat || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    keys.add(e.code);
    if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
    axis();
    if (e.code === 'KeyK' && input.enabled) {
      input.bind = true;
      input.emit('bind', true);
    } else if (MAP[e.code] && (input.enabled || e.code === 'Escape')) input.emit(MAP[e.code]);
  });
  addEventListener('keyup', e => {
    keys.delete(e.code);
    axis();
    if (e.code === 'KeyK') {
      input.bind = false;
      input.emit('bind', false);
    }
  });
  input.reset = () => {
    letGo();
    pair = null;
    input.bind = false;
    keys.clear();
  };
  addEventListener('blur', input.reset);
}

/* A round button that answers the instant a thumb lands on it. */
export function pressable(node, down, up) {
  let id = null;
  node.addEventListener('pointerdown', e => {
    if (id != null) return;
    e.preventDefault();
    e.stopPropagation();
    id = e.pointerId;
    try {
      node.setPointerCapture(id);
    } catch {
      /* synthetic */
    }
    node.classList.add('down');
    down?.(e);
  });
  const end = e => {
    if (e.pointerId !== id) return;
    id = null;
    node.classList.remove('down');
    up?.(e);
  };
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', end);
  node.addEventListener('lostpointercapture', end);
}
