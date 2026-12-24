// Loomwild's offline worker. The first time the game opens it saves every file on the phone,
// so after that it plays with no signal at all.
//
// For every release: change VERSION here AND in js/config.js (they must match).
// If you add a file to the game, add it to FILES too.

const VERSION = '0.2.0';
const FILES = [
  './',
  'manifest.webmanifest',
  'css/style.css',
  'fonts/milonga.woff2',
  'fonts/alegreya-sans-500.woff2',
  'fonts/alegreya-sans-700.woff2',
  'fonts/alegreya-sans-800.woff2',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'vendor/three.module.min.js',
  'js/main.js',
  'js/config.js',
  'js/three.js',
  'js/core/audio.js',
  'js/core/input.js',
  'js/core/noise.js',
  'js/core/phone.js',
  'js/core/save.js',
  'js/core/util.js',
  'js/army/army.js',
  'js/army/crowd.js',
  'js/army/giants.js',
  'js/army/kinlings.js',
  'js/army/orders.js',
  'js/army/roads.js',
  'js/army/squad.js',
  'js/army/tale.js',
  'js/army/things.js',
  'js/kin/body.js',
  'js/kin/elements.js',
  'js/kin/genome.js',
  'js/kin/human.js',
  'js/kin/kinmesh.js',
  'js/kin/look.js',
  'js/kin/rig.js',
  'js/kin/sculpt.js',
  'js/kin/species.js',
  'js/world/bits.js',
  'js/world/envlook.js',
  'js/world/ground.js',
  'js/world/layout.js',
  'js/world/props.js',
  'js/world/scatter.js',
  'js/world/world.js',
  'js/game/actor.js',
  'js/game/fight.js',
  'js/game/fx.js',
  'js/game/game.js',
  'js/game/minds.js',
  'js/game/moves.js',
  'js/game/player.js',
  'js/game/shade.js',
  'js/game/story.js',
  'js/ui/armyhud.js',
  'js/ui/armypages.js',
  'js/ui/hud.js',
  'js/ui/icons.js',
  'js/ui/kinpages.js',
  'js/ui/kinview.js',
  'js/ui/loom.js',
  'js/ui/map.js',
  'js/ui/ring.js',
  'js/ui/screens.js',
];

// Every project on the same github.io address shares one storage space, so only ever touch caches with our own name.
const NAME = 'loomwild-',
  CACHE = NAME + VERSION;

// Saving: fetch fresh copies of everything first, and keep them only if the whole set arrived and belongs together.
// (Just after a push, GitHub Pages can serve a mix of old and new files for a minute. Then this simply tries again later.)
self.addEventListener('install', e =>
  e.waitUntil(
    (async () => {
      const got = await Promise.all(
        FILES.map(async f => {
          const r = await fetch(new Request(f, { cache: 'reload' }));
          if (!r.ok) throw new Error(`${f} answered ${r.status}`);
          return [f, r];
        }),
      );
      const config = await got
        .find(([f]) => f === 'js/config.js')[1]
        .clone()
        .text();
      if (!config.includes(`VERSION = '${VERSION}'`))
        throw new Error('js/config.js is from another version');
      const cache = await caches.open(CACHE);
      await Promise.all(got.map(([f, r]) => cache.put(f, r)));
    })(),
  ),
);

// A new version waits until the player taps "Update", so nothing changes in the middle of a fight.
self.addEventListener('message', e => {
  if (e.data === 'go') self.skipWaiting();
});

self.addEventListener('activate', e =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith(NAME) && k !== CACHE) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);

// Playing: always use the saved files; only ask the network for something we never saved.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const page = e.request.mode === 'navigate' && /(\/|\/index\.html)$/.test(url.pathname);
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      return (
        (await cache.match(page ? './' : e.request, { ignoreSearch: true })) || fetch(e.request)
      );
    })(),
  );
});
