// HOW TO PLAY — every control and idea, for both modes, in sections that fold open.
// Also the page that tells an older game what an update has brought.
import { ICON } from './icons.js';
import { some } from './purse.js';
import { SPECIES } from '../kin/species.js';
import { weave, speciesGene, makeKin, GROWTH } from '../kin/genome.js';
import { CHAIN } from '../config.js';
import { COVER_AT } from '../game/bonds.js';
import { CHARM_SLOTS } from '../game/charms.js';
import { settings } from '../core/save.js';
import { $, $$ } from '../core/util.js';

const step = (art, head, text) =>
  `<div class="step"><span class="ico">${art}</span><span><b>${head}</b>${text}</span></div>`;
const part = (name, body, open) =>
  `<details class="part" ${open ? 'open' : ''}><summary>${name}</summary>${body}</details>`;

export function openHow(ui, giants = !!ui.G.army) {
  const L = settings.leftHanded,
    hybrid = weave(makeKin(speciesGene('brandle'), 4), makeKin(speciesGene('cobblet'), 4), 5),
    sample = (id, stage) => makeKin(speciesGene(id), GROWTH.stageAt[stage - 1]);
  const pic = (id, stage = 2) =>
      `<img alt="${SPECIES[id].name}" data-kin="${id}" data-stage="${stage}" src="${ui.P.get(speciesGene(id), stage)}">`,
    ages = id => `<div class="trio">${pic(id, 1)}${pic(id, 2)}${pic(id, 3)}</div>`,
    sum = `<div class="trio sum">
        ${pic('brandle')}<i>${ICON.plus}</i>${pic('cobblet')}<i>${ICON.loom}</i>
        <img alt="${hybrid.name}" data-hybrid src="${ui.P.of(hybrid)}">
      </div>`;
  const chain = who =>
    step(
      ICON.chain,
      'Keep a chain going',
      `${who} At ${CHAIN.steps.slice(0, -1).join(', ')} and ${CHAIN.steps.at(-1)} links everyone on your side grows stronger. When it ends, every link pays in tufts. A blow costs you more than half of it.`,
    );
  const way = part(
    'Finding your way',
    `${step(ICON.wish, 'What now', 'Your goal, three small wishes and a few things worth doing. It is in the menu. Every fifth wish brings a bundle.')}
    ${step(ICON.ring, 'The ring', 'Swipe two thumbs the same way, or tap the small ring button. Swipe sideways to spin it, up or down for another ring, and tap what sits under the clasp.')}
    ${step(ICON.map, 'The map', 'Tap the little map to open the big one. Tap a lit lantern there to follow the thread to it.')}
    ${step(ICON.camera, 'The camera', 'Stops time, so you can walk around the picture and take one home. It is in the menu.')}
    ${step(ICON.sampler, 'The sampler', 'A patch for everything worth doing, in either mode. Each is worth a few tufts.')}`,
  );
  const story = () =>
    part(
      'Moving and fighting',
      `${step(ICON.walk, 'Walk and look', `Drag on the ${L ? 'right' : 'left'} to walk, on the ${L ? 'left' : 'right'} to look around. Tap a foe to keep your eyes on it.`)}
      ${step(ICON.staff, 'Swing', 'Tap for a three-hit combo, or hold to keep swinging. The third hit is the heavy one.')}
      ${step(ICON.dodge, 'Dodge', 'Red on the ground means a blow is coming. Roll through it at the last moment and time slows down.')}
      ${step(pic('brandle'), 'Call your kin', 'Tap a hoop to use that kin\u2019s move. Your staff takes on its element for a while.')}
      ${step(ICON.horn, 'Rally', 'Calls everyone back to you and shields them.')}`,
      true,
    ) +
    part(
      'Chains and the Great Weave',
      `${chain('Every hit in a row is a link. A change of pace counts double, so mix swings, rolls and calls.')}
      ${step(ICON.flare, 'The Great Weave', 'A chain fills the gold ring around the horn. When the horn glows, tap it in a fight: every kin strikes at once.')}
      ${step(ICON.crown, 'Champions', 'A gold outline means a tougher foe with a trick of its own. Pale rings mean a shell: hit it until its guard breaks.')}`,
    ) +
    part(
      'Elements',
      `${step(ICON.steam, 'Make them burst', 'Hit a foe with one element, then a different one. Ember then Tide bursts into Steam. The small mark over a foe shows what is clinging to it.')}
      ${step(ICON.book, 'The pattern book', 'It keeps every pair you have found, and who beats whom.')}`,
    ) +
    part(
      'Binding kin',
      `${step(ICON.thread, 'Wind, then ease off', 'Hold to wind thread around a wild kin. When the ring turns red it is thrashing: let go, or the thread snaps. Tired and dazed kin wind much faster.')}
      ${step(ICON.spool, 'Spools', 'Each try uses one. Rest at any lantern to fill up.')}`,
    ) +
    part(
      'Growing and weaving',
      `${ages('brandle')}
      <p>Kin grow twice, at levels ${GROWTH.stageAt[1]} and ${GROWTH.stageAt[2]}, and gain new features each time.</p>
      ${sum}
      <p>At the Loom, two kin become one. The first gives the body and the move. The second gives the
        spirit: its colors, its features, and an echo of its own move. You can weave a hybrid again.</p>
      ${step(ICON.chart, 'The weave chart', 'Every body with every spirit, 64 pairs in all. It is in the pattern book, and filling it earns moonthread.')}`,
    ) +
    part(
      'Friends for life',
      `${step(ICON.pet, 'Hearts', `Fights you win together, petting and treats fill a kin\u2019s hearts. Each one makes it stronger, and at ${COVER_AT} it jumps in front of a blow for you.`)}
      ${step(ICON.berry, 'Treats', 'They ripen in the Garden. Open a kin\u2019s page to give it one.')}`,
    ) +
    part(
      'Getting better',
      `${step(ICON.tuft, 'Tufts', 'What everything costs. Break gourds, calm wild kin and keep long chains.')}
      ${step(ICON.tapestry, 'The Tapestry', 'Every stitch makes you better for good. The scissors unpick it all and give everything back, so try things.')}
      ${step(ICON.bell, 'Charms', `Wear ${CHARM_SLOTS} at a time. They hide in bundles, wait in the Long Night, or come from the Charm bench.`)}
      ${step(ICON.moon, 'Moonthread', 'Rare. Golden kin, fallen stars and the Long Night have it.')}`,
    ) +
    part(
      'The village',
      `${step(ICON.village, 'Room to grow', 'Pegs and a ribbon show where something could stand: a Den, a Garden, a Dye house, a Charm bench and the Moon door.')}
      ${step(ICON.ember, 'Fibers', 'Building takes fibers of all four elements. Wild kin drop them, and colored cotton grows them.')}
      ${step(ICON.rest, 'Day and night', 'Sleep at any lantern to change one into the other. Stars only fall at night.')}`,
    ) +
    part(
      'The Long Night',
      `${step(ICON.door, 'Room after room', 'Through the Moon door, nothing is the same twice. Clear a room, choose a boon, choose the next door. Every fifth room has a king.')}
      ${step(ICON.stay, 'Stop any time', 'Each room is saved. If you fall or turn back you keep what you found, but the boons fade.')}
      ${step(ICON.star, 'Tonight\u2019s pattern', 'The same rooms for everyone, new every day, with three kin on loan.')}`,
    ) +
    part(
      'Things that turn up',
      `${step(ICON.bundle, 'Snatchlings', 'Small, quick, with a sack full of tufts. Hit it before it gets away.')}
      ${step(ICON.knot, 'Tangles of the Hush', 'Pull the pale knot and hold out against three waves.')}
      ${step(ICON.gilt, 'Golden kin', 'Very rare. Bind one if you can.')}
      ${step(ICON.button, 'Lost buttons', 'They ring softly when you come close. Tamsin has something for you for every four.')}`,
    ) +
    way;
  const army = () =>
    part(
      'Leading',
      `${step(ICON.throw, 'Throw', 'Tap to throw a kinling at whatever the ring on the ground marks. Hold to keep throwing. With nobody at hand, the same button swings your staff.')}
      ${step(pic('rillet'), 'Choose a squad', 'Tap a hoop to choose who you throw. Its number is how many are at hand.')}
      ${step(ICON.horn, 'Call back', 'Everyone in earshot drops what they are doing and comes back. Balls of yarn wind themselves up again.')}
      ${step(ICON.charge, 'Charge', 'Sends everyone close by at the nearest foe, knot or cocoon.')}
      ${step(ICON.dodge, 'Dodge', 'Red on the ground means a blow is coming. Roll, and the whole crowd jumps with you.')}`,
      true,
    ) +
    part(
      'Growing your army',
      `${step(ICON.carry, 'Carry cocoons home', 'There are more kinlings inside. The number shows how many it takes to carry one to the Loom, or to any lantern you have lit. Wild kin leave a cocoon too, once you calm them.')}
      ${ages('zephare')}
      <p>A squad levels up together, and grows at levels ${GROWTH.stageAt[1]} and ${GROWTH.stageAt[2]}. Grown ones can take more blows, and elders carry double.</p>
      ${sum}
      <p>At the Loom, two squads are woven two by two. One woven kinling is worth more than the pair it came
        from, and only so many can walk with you.</p>`,
    ) +
    part(
      'Giants',
      `${step(ICON.giant, 'Unpick the knots', 'Throw your army at the pale knots. When the last one comes undone the giant topples, and the golden crown knot opens for a few seconds. That is the time to charge.')}
      ${step(ICON.horn, 'Before it shakes', 'When the horn button glows, it is about to shake everyone off. Call them back in time.')}
      ${step(ICON.steam, 'Mix your elements', 'Two elements on one knot burst together. Send two squads at once.')}
      ${step(ICON.ember, 'Mind who you send', 'Ember squads do not mind fire. Tide squads do not mind cold. Gale squads land on their feet, and stone squads take one more blow. A woven squad has the gifts of both.')}`,
    ) +
    part(
      'Chains, and calling a giant',
      `${chain('Throws, knots and bursts in a row are links.')}
      ${step(ICON.flare, 'Call a giant', 'Once a giant is free, a chain fills the gold ring around its button. When it glows, tap it in a fight, and your friend comes to help.')}`,
    ) +
    part(
      'Getting better',
      `${step(ICON.tapestry, 'The war banner', 'Tufts buy stitches that make your whole army better for good. The scissors unpick them and give everything back.')}
      ${step(ICON.thimble, 'Lost notions', 'Seven things from a very big sewing box. Have one carried home and it helps you from then on.')}
      ${step(ICON.giant, 'Friends in high places', 'Every giant you free has a gift for your army, and it will spar with you.')}`,
    ) +
    way;
  const page = ui.sheet(
    'How to play',
    `<div class="seg" role="group" aria-label="Mode">
      <button data-how="story" class="${giants ? '' : 'on'}">Story</button>
      <button data-how="giants" class="${giants ? 'on' : ''}">Giants</button>
    </div>
    ${giants ? army() : story()}
    <p class="note">Press and hold any kin on this page to see it up close.</p>`,
  );
  page.addEventListener('click', e => {
    const to = e.target.closest('[data-how]')?.dataset.how;
    if (e.target.closest('summary')) ui.snd('tap');
    if (!to || (to === 'giants') === giants) return;
    ui.snd('tap');
    ui.drop(ui.cur);
    ui.cur = null;
    openHow(ui, to === 'giants');
  });
  for (const img of $$(page, '[data-kin]'))
    ui.hold(img, sample(img.dataset.kin, +img.dataset.stage));
  ui.hold($(page, '[data-hybrid]'), hybrid);
  ui.open(page);
}

/* ============================== what is new ============================== */
/* Shown once to a game that was started before the update. Raise NEWS in core/save.js to show it again.
   It comes with some tufts for everything that game has already done. */
export function openNews(ui) {
  const G = ui.G,
    army = !!G.army,
    { calmed = 0, bound = 0, carried = 0 } = G.save.stats,
    gift = Math.min(160, 40 + calmed + (bound + carried) * 3);
  const page = ui.sheet(
    'New in the forest',
    army
      ? `<p class="lead">Your army is just as you left it. A few things have been added around it.</p>
        ${step(ICON.giant, 'Three more giants', 'Heddle in the Mirror Pools, Swift in Whistling Rise and Burl in the Old Cairns.')}
        ${step(ICON.flare, 'Call a giant', 'Throws, knots and bursts in a row make a chain. A long one fills the gold ring, and a freed giant comes to help.')}
        ${step(ICON.tapestry, 'A war banner', 'Tufts buy stitches that make your whole army better for good.')}
        ${step(ICON.thimble, 'Lost notions', 'Seven big things to carry home, each of them useful.')}
        ${step(ICON.wish, 'Wishes, a sampler and a camera', 'All in the menu.')}`
      : `<p class="lead">Your kin and your story are just as you left them. A few things have been added around them.</p>
        ${step(ICON.chain, 'Chains and the Great Weave', 'Hits in a row make everyone stronger and pay in tufts. Fill the gold ring around the horn, then tap it.')}
        ${step(ICON.tapestry, 'The Tapestry and charms', 'Tufts buy stitches that make you better for good. Charms hide in bundles.')}
        ${step(ICON.village, 'A village that grows', 'Look for pegs with a ribbon. Your kin come out to play once the Den stands.')}
        ${step(ICON.moon, 'The Long Night', 'Open the Moon door at the south end of the village, and see how many rooms you can walk.')}
        ${step(ICON.star, 'Surprises', 'Snatchlings, tangles, golden kin, fallen stars and lost buttons.')}
        ${step(ICON.camera, 'A camera and a sampler', 'Both are in the menu, with \u201cWhat now\u201d when you want ideas.')}`,
  );
  $(page, '.body').insertAdjacentHTML(
    'beforeend',
    `<p class="kept">${some('tufts', '+' + gift)} For everything you have done so far.</p>`,
  );
  G.loot.give('tuft', gift);
  const go = document.createElement('button');
  go.className = 'btn wide';
  go.textContent = 'Off we go';
  go.onclick = () => ui.back();
  $(page, '.body').append(go);
  ui.open(page);
}
