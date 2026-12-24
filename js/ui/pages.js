// PAGES — everything you can open while playing. The pause menu and the ring both read this list.
//   badge = a number that is worth a look (stitches you can afford), when = show it only if true
import { openMap } from './map.js';
import { openTodo } from './todo.js';
import { openTapestry, affordable } from './tapestry.js';
import { openCharms } from './charms.js';
import { openVillage } from './villagepage.js';
import { openRun } from './nightpages.js';
import { openSampler } from './samplerpage.js';
import { openPhoto } from './photo.js';
import { Q } from '../game/story.js';

export function pagesOf(ui) {
  const G = ui.G,
    s = G.save,
    army = !!G.army;
  return [
    {
      id: 'night',
      icon: 'moon',
      name: 'This night',
      note: 'The boons you carry, and the way home.',
      when: !!G.night,
      run: () => openRun(ui),
    },
    {
      id: 'todo',
      icon: 'wish',
      name: 'What now',
      note: 'Your goal, three wishes and what is worth doing next.',
      when: !G.night && (army || s.quest > Q.bind),
      run: () => openTodo(ui),
    },
    army
      ? {
          id: 'skein',
          icon: 'flock',
          name: 'Army',
          note: 'Every squad, and who walks with you.',
          run: () => ui.skein(),
        }
      : {
          id: 'skein',
          icon: 'hoop',
          name: 'Skein',
          note: 'Look after your kin, and choose who walks.',
          run: () => ui.skein(),
        },
    {
      id: 'tapestry',
      icon: 'tapestry',
      name: army ? 'Banner' : 'Tapestry',
      note: army ? 'Sew your army stronger.' : 'Turn tufts into stitches that make you better.',
      when: (s.stats.tufts || 0) > 0,
      badge: affordable(G),
      run: () => openTapestry(ui),
    },
    {
      id: 'charms',
      icon: 'button',
      name: 'Charms',
      note: 'What you wear on your cloak.',
      when: !army && s.charms.length > 0,
      run: () => openCharms(ui),
    },
    {
      id: 'village',
      icon: 'village',
      name: 'Village',
      note: 'What Lanternroot can grow into.',
      when: !army && !G.night && s.quest > Q.gather,
      badge: army ? 0 : G.village.affordable().length,
      run: () => openVillage(ui),
    },
    {
      id: 'book',
      icon: 'book',
      name: 'Patterns',
      note: 'Kin you have met, elements and reactions.',
      run: () => ui.book(),
    },
    {
      id: 'map',
      icon: 'map',
      name: 'Map',
      note: 'Where everything is.',
      when: !G.night,
      run: () => openMap(ui),
    },
    {
      id: 'photo',
      icon: 'camera',
      name: 'Camera',
      note: 'Stop time, look around and take a picture.',
      when: army ? s.squads.length > 0 : s.kin.length > 0,
      run: () => openPhoto(ui),
    },
    {
      id: 'sampler',
      icon: 'sampler',
      name: 'Sampler',
      note: 'A patch for everything worth doing.',
      run: () => openSampler(ui),
    },
    {
      id: 'how',
      icon: 'help',
      name: 'How to play',
      note: 'Every control and idea, with pictures.',
      run: () => ui.how(),
    },
    {
      id: 'settings',
      icon: 'gear',
      name: 'Settings',
      note: 'Sound, buttons, camera and saves.',
      run: () => ui.settings(),
    },
  ].filter(p => p.when === undefined || p.when);
}
/* is there anything new to spend your tufts on? The menu button shows a gold knot then */
export const worthALook = ui => pagesOf(ui).some(p => p.badge);
