// PHONE — the manners a game needs on an iPhone or Android: no zooming, no bouncing,
// no text selection, screen stays on, plays offline, tells you when there is an update.

import { isIOS } from './util.js';

/* A short buzz. Android has a real switch for it. On iPhones a hidden toggle does the trick from
   iOS 17.4 to 26.4. After that Apple closed the door, and nothing happens. */
let toggle = null;
export function buzz(pattern) {
  if (navigator.vibrate) {
    try {
      navigator.vibrate(pattern);
    } catch {
      /* not allowed right now */
    }
    return;
  }
  if (!isIOS) return;
  if (!toggle) {
    toggle = document.createElement('label');
    toggle.style.cssText = 'position:fixed;left:-99px;opacity:0;pointer-events:none';
    toggle.setAttribute('aria-hidden', 'true');
    toggle.innerHTML = '<input type="checkbox" switch tabindex="-1">';
    document.body.append(toggle);
  }
  toggle.click();
}

export function phoneManners() {
  const stop = e => e.preventDefault(),
    inField = e => /INPUT|TEXTAREA/.test(e.target.tagName);
  for (const n of ['gesturestart', 'gesturechange', 'gestureend'])
    document.addEventListener(n, stop, { passive: false });
  document.addEventListener('contextmenu', stop);
  document.addEventListener('dragstart', stop);
  document.addEventListener('selectstart', e => {
    if (!inField(e)) stop(e);
  });
  // two fingers never pinch the page; one finger only scrolls real lists; edge swipes do not leave the game
  document.addEventListener(
    'touchmove',
    e => {
      if (e.touches.length > 1 || !e.target.closest?.('.scroll, .list, input')) stop(e);
    },
    { passive: false },
  );
  document.addEventListener(
    'touchstart',
    e => {
      const x = e.touches[0].clientX;
      if (
        e.target.id === 'game' ||
        ((x < 22 || x > innerWidth - 22) && !e.target.closest?.('button, input, .scroll, .list'))
      )
        stop(e);
    },
    { passive: false },
  );
  let last = 0;
  document.addEventListener(
    'touchend',
    e => {
      const n = performance.now();
      if (
        n - last < 320 &&
        !inField(e) &&
        !e.target.closest?.('button, .btn, a, label, input, summary')
      )
        stop(e);
      last = n;
    },
    { passive: false },
  );
  document.addEventListener('dblclick', stop, { passive: false });
  addEventListener('scroll', () => scrollTo(0, 0));
}

let lock = null;
export async function stayAwake() {
  if (document.visibilityState !== 'visible' || lock || !navigator.wakeLock) return;
  try {
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => {
      lock = null;
    });
  } catch {
    lock = null;
  }
}

/* offline play + a quiet "new version" prompt */
export function offline(onUpdate) {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker
    .register('sw.js', { updateViaCache: 'none' })
    .then(r => {
      const watch = w =>
        w &&
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && had)
            onUpdate(() => {
              w.postMessage('go');
            });
        });
      watch(r.installing);
      r.addEventListener('updatefound', () => watch(r.installing));
      if (r.waiting && had) onUpdate(() => r.waiting.postMessage('go'));
      // browsers take their time to look for a new version, so ask: now, and whenever you come back
      const look = () => r.update().catch(() => {});
      if (had) setTimeout(look, 2500);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') look();
      });
    })
    .catch(() => {});
  let done = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (had && !done) {
      done = true;
      location.reload();
    }
  });
}
