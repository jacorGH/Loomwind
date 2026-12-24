// SAVE — everything lives in this phone's local storage. Three keys: settings, the story, and Giants mode.
const KEY = 'loomwild.save.1',
  ARMY = 'loomwild.giants.1',
  SET = 'loomwild.settings.1';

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
    return { ...fresh, ...s, stats: { ...fresh.stats, ...s.stats } };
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
    return { ...fresh, ...s, stats: { ...fresh.stats, ...s.stats } };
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
   It holds both games: { copy: 2, story, giants }. Copies from version 0.1.0 were just the story. */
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
  return story || giants ? { story, giants } : null;
}
export async function shareCopy() {
  const story = loadGame(),
    giants = loadArmy();
  if (!story && !giants) return;
  const text = JSON.stringify({ copy: 2, story, giants });
  const day = new Date().toISOString().slice(0, 10),
    file = new File([text], `loomwild-save-${day}.txt`, { type: 'text/plain' });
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
  return !!c && (!c.story || storeGame(c.story)) && (!c.giants || storeArmy(c.giants));
}
/* which games a copy holds: { story, giants } as true or false. Null when it is not a copy */
export function lookIn(text) {
  const c = readCopy(text);
  return c && { story: !!c.story, giants: !!c.giants };
}
