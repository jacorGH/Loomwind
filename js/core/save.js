// SAVE — everything lives in this phone's local storage. Four keys: settings, the story, Giants mode,
// and the sampler (your achievements), which belongs to both.
import { localDay } from './util.js';

const KEY = 'loomwild.save.1',
  ARMY = 'loomwild.giants.1',
  SAMPLER = 'loomwild.sampler.1',
  SET = 'loomwild.settings.1';

/* Which news a game has seen, see openNews in ui/howpage.js. Raise it when there is something to tell */
export const NEWS = 3;

export const DEFAULT_SETTINGS = {
  name: 'Weaver',
  music: 0.6,
  sound: 0.85,
  haptics: true,
  buttonSize: 1,
  buttonOpacity: 0.92,
  leftHanded: false,
  lookSpeed: 1,
  invertLook: false,
  cameraDistance: 1,
  look: 'smooth',
  quality: 'auto',
  difficulty: 'normal', // see DIFFICULTY in config.js
  shake: true,
  miniMap: true,
  mapTurns: true,
  ringSwipe: true,
  ringPauses: true,
  hintSeen: false,
  cloak: 'weld',
};
export const settings = { ...DEFAULT_SETTINGS };
try {
  Object.assign(settings, JSON.parse(localStorage.getItem(SET) || '{}'));
} catch {
  /* first run */
}
export const saveSettings = () => {
  try {
    localStorage.setItem(SET, JSON.stringify(settings));
  } catch {
    /* storage full or blocked */
  }
};

export const newSave = () => ({
  v: 1,
  news: NEWS,
  started: Date.now(),
  played: 0,
  level: 1,
  xp: 0,
  spools: 6,
  hp: null,
  pos: null,
  shrine: -1,
  lit: [],
  kin: [],
  skein: [],
  quest: 0,
  stance: 'free', // how your skein behaves: free, close or hold
  flags: {},
  met: {},
  blends: {},
  stats: { bound: 0, woven: 0, calmed: 0, falls: 0 },
  // the purse
  tufts: 0,
  moon: 0,
  fibers: { ember: 0, tide: 0, gale: 0, stone: 0 },
  // what makes you better: stitches of the Tapestry, charms you own and the ones you wear
  talents: {},
  charms: [],
  worn: [],
  // what you have found
  bundles: [],
  buttons: [],
  gifts: 0, // how many thanks for lost buttons you have had
  wishes: [], // the three wishes on the list, see game/wishes.js
  // the village: how far each building has come, and what the garden has grown
  built: {},
  treats: 0,
  dyes: [], // cloak colors bought at the Dye house
  ripe: 0,
  clock: 0.3, // time of day: 0 is midnight, 0.5 is noon
  // the Long Night: how deep you got, how often you went, and the run you are in the middle of
  night: { best: 0, runs: 0, run: null, day: '', dayBest: 0 },
  chart: {}, // which pairs of kin you have woven
});
/* ---------- old saves ----------
   If the shape of a save ever changes, raise SAVE_VERSION and add a step to UPGRADES that turns the
   old shape into the new one, for example { 1: s => ({ ...s, v: 2, seeds: [] }) }.
   That way an update never costs anyone their kin. */
const SAVE_VERSION = 1;
const UPGRADES = {};

/* text -> a game that is safe to play, or null */
function readGame(text) {
  try {
    let s = JSON.parse(text || 'null');
    while (s && s.v < SAVE_VERSION) s = UPGRADES[s.v](s);
    const whole = k => k?.id && k.gene?.shape && k.gene.mix && k.level > 0;
    if (s?.v !== SAVE_VERSION || !s.kin?.length || !s.kin.every(whole)) return null;
    const fresh = newSave();
    return { ...fresh, ...s, news: s.news || 0, stats: { ...fresh.stats, ...s.stats } };
  } catch {
    return null;
  }
}
export const loadGame = () => readGame(localStorage.getItem(KEY));

/* ---------- Giants mode keeps a game of its own ----------
   It is the same kind of record, with squads instead of a skein. */
export const newArmy = () => ({
  ...newSave(),
  giantsMode: true,
  first: null, // the kind you set out with
  squads: [],
  giants: {}, // which are free, and which knots are undone
  taken: [], // cocoons of the map that have been carried home
  loose: [], // cocoons of calmed wild kin that still lie about
  step: 0, // how far along army/tale.js you are
  stats: { ...newSave().stats, carried: 0, thrown: 0 },
});
function readArmy(text) {
  try {
    const s = JSON.parse(text || 'null'),
      whole = k => k?.id && k.key && k.gene?.shape && k.gene.mix && k.level > 0;
    if (s?.v !== SAVE_VERSION || !s.giantsMode || !s.squads?.length || !s.squads.every(whole))
      return null;
    const fresh = newArmy();
    return { ...fresh, ...s, news: s.news || 0, stats: { ...fresh.stats, ...s.stats } };
  } catch {
    return null;
  }
}
export const loadArmy = () => readArmy(localStorage.getItem(ARMY));
export const storeArmy = s => put(ARMY, s);
export const storeGame = s => put(KEY, s);
export function eraseGames() {
  localStorage.removeItem(KEY);
  localStorage.removeItem(ARMY);
  localStorage.removeItem(SAMPLER);
}

/* ---------- the sampler ----------
   { done: { patch: day }, n: { patch: times so far } }, see game/sampler.js */
const blankSampler = () => ({ v: 1, done: {}, n: {} });
function readSampler(text) {
  try {
    const s = JSON.parse(text || 'null');
    return s?.v === 1 && s.done && s.n ? s : null;
  } catch {
    return null;
  }
}
export const loadSampler = () => readSampler(localStorage.getItem(SAMPLER)) || blankSampler();
export const storeSampler = s => put(SAMPLER, s);
/* what you had already stays: a copy can only add to it */
function mergeSampler(other) {
  const mine = loadSampler();
  for (const id in other.n) mine.n[id] = Math.max(mine.n[id] || 0, other.n[id]);
  for (const id in other.done)
    if (!mine.done[id] || other.done[id] < mine.done[id]) mine.done[id] = other.done[id];
  for (const id in mine.done) delete mine.n[id];
  storeSampler(mine);
}

let asked = false;
function put(key, s) {
  try {
    localStorage.setItem(key, JSON.stringify(s));
  } catch {
    return false; // storage is full or switched off
  }
  // ask the phone, once, not to clear our storage when it runs low on space
  if (!asked) navigator.storage?.persist?.().catch(() => {});
  asked = true;
  return true;
}

/* ---------- copies ----------
   Safari and the Home Screen app each keep their own storage, and Safari clears a site it has not
   opened for a week. A copy in the Files app moves a game between them, or to a new phone.
   It holds both games: { copy: 2, story, giants, sampler }. Copies from 0.1.0 were just the story, and
   those from 0.2.0 have no sampler. */
function readCopy(text) {
  let all;
  try {
    all = JSON.parse(text || 'null');
  } catch {
    return null;
  }
  const [story, giants] = all?.copy
    ? [readGame(JSON.stringify(all.story)), readArmy(JSON.stringify(all.giants))]
    : [readGame(text), null];
  if (!story && !giants) return null;
  return { story, giants, sampler: readSampler(JSON.stringify(all.sampler ?? null)) };
}
export async function shareCopy() {
  const story = loadGame(),
    giants = loadArmy();
  if (!story && !giants) return;
  const text = JSON.stringify({ copy: 2, story, giants, sampler: loadSampler() });
  const file = new File([text], `loomwild-save-${localDay()}.txt`, { type: 'text/plain' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return; // they closed the share sheet
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
/* the text of a copy -> true if it was a real one and is now what you play. A game that is not in
   the copy is left as it is on this phone */
export function loadCopy(text) {
  const c = readCopy(text);
  if (c?.sampler) mergeSampler(c.sampler);
  return !!c && (!c.story || storeGame(c.story)) && (!c.giants || storeArmy(c.giants));
}
/* which games a copy holds: { story, giants } as true or false. Null when it is not a copy */
export function lookIn(text) {
  const c = readCopy(text);
  return c && { story: !!c.story, giants: !!c.giants };
}
