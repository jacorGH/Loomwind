# Loomwild project notes

Read this first. To carry on in a new chat, attach the repository's zip and write: "Read PROJECT.md and carry on with Loomwild."

## This project

- **Name and repository:** Loomwild (working title), repository `loomwild`
- **What it is:** a Jade Cocoon-style game with modern action combat. Bind elemental creatures, raise them, fight with a group of them at your side, and merge them into hybrids that truly look and fight like both parents. A second mode turns the same creatures into an army that takes on giants.
- **Size:** began as a vertical slice. Since 0.3.0 it is a small full game with things to do after the ending, and it keeps growing
- **Should feel like:** Jade Cocoon, for the binding and the merging, played as a modern real-time action game
- **Modes:** Story (solo), the Long Night (runs of rooms, opened inside the Story), Giants (solo, lead an army), and a Merge lab sandbox, all on the title screen
- **Look:** toon-shaded 3D forest with ink outlines. Everything else is thread and cloth: indigo panels hung on rope, wound-thread bars, embroidery hoops for portraits
- **Icon:** Jacob's own picture, a fox and a hare chasing each other in a loop of thread. His painted picture shows when the link is shared
- **Store-bound:** not decided. If yes, the app ID is `com.jacobcooper.loomwild` and the game moves into the app-starter layout
- **Skipped from my standards:** Multiplayer
- **Status:** version 0.3.0. Jacob played the Story slice (0.1.0) on his iPhone and liked how it plays and looks. 0.2.0 brought the map, the ring menu and Giants. 0.3.0 is the big one he asked for: "every feature and idea we can to make it a fun full experience", with the focus on the loop, the chain and how it feels. Nothing new in 0.3.0 has been played on a real phone yet

## The words of this world

Creatures are **kin**. The ones walking with you are your **skein**. Capturing is **binding**. Merging happens at **the Loom**. The blight draining the forest is **the Hush**. Kin grow from **Young** to **Grown** to **Elder**.

**Tufts** are the money, **fibers** of the four elements build things, and **moonthread** is the rare one. Hits in a row are a **chain**, and a full chain ring calls down the **Great Weave**.

In Giants the small ones that follow you are **kinlings**, all those of one kind are a **squad**, and one that takes too many blows **unravels** into a ball of yarn until you wind it up again.

## The loops

Everything new hangs on these. When you add something, ask which loop it feeds.

- **Seconds.** Swing, roll, call a kin, burst two elements. Every hit is a link in the chain, a change of pace counts double, and a full gold ring is the Great Weave
- **A minute.** Calm a group, the last one goes down in style, tufts and fibers fly to you, a wish ticks along
- **Five minutes.** A wish is done, a kin grows, a bundle or a button turns up. Go home and spend it: a stitch, a building, a weave
- **Twenty minutes.** A new glade, a new building, a giant, or a Long Night
- **Longer.** The Tapestry, the weave chart, the sampler, hearts, golden kin, the deepest night, six giants

## The Story

- Fighting: three-hit staff combo, dodge with slow motion for a last-moment roll, lock-on, guard breaking, and a staff that takes on the element of the last kin you called
- Four elements that cling to foes. Two different ones burst into one of six reactions
- Up to three kin fight on their own (four after the ending). Tap one to use its move, or rally them all for a shield
- Binding: hold to wind thread, ease off when the kin thrashes
- 8 kin with 3 growth stages each, new features at each stage, 8 moves, 8 traits. Merging any two, hybrids included
- A village, four element glades, a gate, a three-phase boss, an ending, and free roaming afterwards
- **Chain and Great Weave:** steps at 10, 25, 50 and 100 links make your whole side stronger. When it ends, it pays in tufts
- **Tapestry:** 30 stitches in five branches. The scissors give everything back
- **Charms:** 16, three worn at a time
- **Wishes:** three small goals at a time, a bundle for every fifth. The What now page also lists what is worth doing next
- **Village:** a Den, a Garden, a Dye house, a Charm bench, a better Loom and the Moon door, which is an old stone ring that wakes up after your first hybrid. Day turns into night, and sleeping at a lantern changes one into the other
- **Hearts:** fights, petting and treats. Each heart makes a kin stronger, and at three it takes a blow for you
- **Turning up:** gourds, colored cotton, bundles, lost buttons, Snatchlings, tangles of the Hush, falling stars, champions and golden kin
- **The Long Night:** rooms in the dark with a boon after each one and a choice of doors. 33 boons, a king every fifth room, the Warden's shadow every tenth. Tonight's pattern is the same for everyone, new every day, with three kin on loan

## Giants

- You set out with 8 kinlings of one kind. 20 can walk with you, and 8 more for each of the first three giants, up to 44 (50 with the banner)
- Tap or hold the big button to throw them at whatever the ring on the ground marks: a wild kin, a cocoon, a knot. The horn calls them back, the arrows send everyone at once, and when you roll they all jump with you
- Cocoons hold more kinlings. Enough of them carry one home by themselves, to the Loom or to any lantern you have lit. Wild kin leave a cocoon when you calm them
- A squad levels up together, and grows at levels 4 and 8. At the Loom, two squads are woven two by two
- Six giants. Treadle, Mordant and Thrum lead to the ending. Heddle, Swift and Burl can be freed in any order, and each leaves your army a gift. Each one gets tougher if your squads have outgrown it, and gets back up once before it gives in
- **Chain:** throws, knots and bursts are links. A full gold ring calls a freed giant to help you
- **War banner:** 12 stitches in three branches
- **Lost notions:** seven big things from a sewing box to carry home, each of them useful for good
- Its own save, so the Story is never touched

## In both modes

- The round map in the corner. Tap it for the whole forest
- Swipe two thumbs the same way for the ring: up for your skein or squads, right for orders, left for lanterns, down for pages. The small ring button does the same
- **Camera:** stops time, walks around the scene, lines your kin up, changes the light, and hands the picture to the share sheet
- **Sampler:** 40 patches for everything worth doing. It belongs to you, not to one game
- **Difficulty** in Settings: Gentle, Normal, Fierce
- Tips come one at a time, urgent ones first, and never about something you already do

## The one idea everything hangs on

One table in `js/kin/elements.js` runs both halves of the game. The pair that bursts in battle is the pair that merges at the Loom: Ember and Tide make Steam in a fight and a Steam hybrid on the Loom. Learn one and you know the other. Keep it that way as elements are added.

And one idea runs all the upgrades: a stitch, a charm, a boon, a freed giant's gift and a lost notion are all the same thing, a small table like `{ power: 0.08 }`. `js/game/perks.js` adds them up, and the rest of the game asks `G.perk('power')`.

## Where everything is

- `js/config.js`: every feel and balance number, each one explained. Start here
- `js/kin/`: the creatures
  - `species.js`: each kin's shape, colors, features, stats and move
  - `genome.js`: growth, stats and merging. `elements.js`: the element table
  - `body.js` and `sculpt.js`: turn those numbers into a smooth, blended 3D body
  - `look.js`, `kinmesh.js`, `rig.js`, `human.js`: painting, meshes, animation, people
- `js/game/`: the rules
  - `game.js` ties it all together. `tell(...)` in there is how everything hears about everything else
  - `player.js`: you, binding and the camera. `minds.js`: how your kin, wild kin and the Warden think
  - `fight.js`: hits, clinging elements and reactions. `moves.js`: every move and trait
  - `chain.js`: the chain and the Great Weave. `perks.js`: adds up everything that makes you better
  - `talents.js`, `charms.js`, `boons.js`: the lists of stitches, charms and boons
  - `loot.js`, `finds.js`, `wonders.js`: what drops, what lies about, what turns up
  - `wishes.js`, `sampler.js`, `chart.js`: goals, achievements, the weave chart
  - `village.js`, `bonds.js`, `dyes.js`: home
  - `night.js`, `champions.js`: the Long Night, and foes with tricks
  - `story.js`: quests and every line anyone says. `tips.js`: when a tip may speak up
  - `fx.js`: sparks, marks and weather. `shade.js`: soft round shadows, for when true ones are off
- `js/army/`: Giants
  - `army.js`: runs the mode, from the squads and cocoons to the ending. The list of cocoons on the map is at the top
  - `orders.js`: throw, call back, charge, wait, fetch, call a giant
  - `kinlings.js`: how one follower thinks and moves. `squad.js`: all those of one kind
  - `giants.js`: the giants. The list at the top has their knots, health and attacks
  - `things.js` and `roads.js`: cocoons, notions, yarn, the Thorn Gate, and the way home
  - `tale.js`: goals, dialogue and tips. `crowd.js`: draws dozens of kinlings for the price of a few
- `js/world/`: the forest. `layout.js` is the map, `hours.js` the time of day, `buildings.js`, `oddments.js` and `notions.js` the things you find
- `js/ui/`: `hud.js` and `flow.js` for the playing screen, `screens.js` for the title, menu and settings, `pages.js` for the list of pages, and one file per page
- `js/core/`: sound, saving, touch input and phone manners
- `sw.js`: offline play and updates
- `tests/`: a robot player for each mode, for Claude only

## Recipes

Most lists show up in the game by themselves once a line is added.

**A new kin.** Copy a block in `js/kin/species.js`, give it a new id and change what you like. It shows up in the Merge lab and the Pattern book by itself. Add its id to a glade's `wild` list in `js/world/layout.js` and it lives there. (The weave chart then grows too: change 64 in `game/chart.js`, `game/sampler.js` and `ui/chartpage.js`.)

Feature types to pick from, by slot:

- ears: fox, round, long, leaf, gills
- horns: spike, beetle, ram, antler, feelers, lure, crown, bolt
- back: spikes, crystals, flames, leaves, flowers, mushrooms, vents, plates, fin, shell, case, crust
- tailtip: flame, fin, club, tuft, leaf, bolt, streamers, crystal
- ruff: fur, petals, flame
- wings: moth, feather, fin, leaf
- face: whisker, tusk, mandible
- cheeks: tufts. shoulders: rocks

Skin patterns: stripes, spots, bands, swirl, patches, cracks, facets, waves, bolts.

**A new stitch, charm or boon.** Add a line to `talents.js`, `charms.js` or `boons.js`. `give` says what it does, and the list of things that can be given is at the top of `perks.js`.

**A new wish or patch.** Add a line to `wishes.js` or `sampler.js`. `on` is the moment it listens for, and those are the `tell('...')` calls in the code.

**A new building.** Add a block to `BUILDINGS` in `village.js`, and its shape to `world/buildings.js`.

**A new kind of night room.** Add it to `ROOMS` in `night.js`, write what happens in it next to `cellar`, `lantern`, `peddler` and `mystery`, and give it a chance in `nextDoor`.

**A new move.** Copy one in `js/game/moves.js`, give it a new id, and put that id on a kin.

**A new giant.** Copy a block in `LIST` at the top of `js/army/giants.js`. Pick its kin, its glade and its size, then where the knots sit: the bone, which way out, and how big. `moves` is the list of attacks it draws from, `perk` is what it leaves you with.

**A new cocoon or notion on the map.** A line in `FOUND` in `js/army/army.js`, or in `NOTIONS` in `js/world/notions.js`.

**A new page.** One file in `js/ui/`, and one entry in `js/ui/pages.js`. The menu and the ring both read that list.

**Tuning.** All in `js/config.js`: `CHAIN`, `LOOT`, `WONDER`, `NIGHT`, `DIFFICULTY`, `ARMY`, `GIANTS`.

**A new release.** Change `VERSION` in both `js/config.js` and `sw.js`. If files were added, list them in `sw.js`. Phones that already have the game show an "Update ready" button. If there is something to tell, raise `NEWS` in `js/core/save.js` and change `openNews` in `js/ui/howpage.js`.

**A change to what is saved.** New fields only need a default in `newSave`. If the shape changes, add an upgrade step in `js/core/save.js`, so no one loses their kin.

## Decisions, and why

- **Real blending instead of swapped parts.** Bodies are sculpted from numbers and melted together, so a merge is a new animal and not a costume. It also means endless hybrids without drawing any art.
- **Companions act on their own.** On a phone there is room to command them once in a while, not to steer them.
- **Binding is a tug of war, not dice.** Tired and dazed kin wind faster, so fighting well makes catching easier.
- **Nothing dies.** Beaten kin unravel into light and slip away.
- **The Hush is gray.** Wild kin are pale until you bind them, and the ending pours color back over the forest. It is the reward you can see.
- **The chain rewards variety.** The same button twice is one link, a change of pace is two. In Giants a crowd that nibbles only keeps a chain alive. Throws, knots and bursts build it.
- **Nothing you own is ever taken away.** Falling costs time, never tufts. Loose loot flies into your purse when you leave a place, stitches can be undone for free, and a Long Night only takes back its boons.
- **New things arrive one by one.** The Story plays as it did in 0.1.0. Tufts, stitches, wishes, buildings and the night appear as you get to them.
- **The Long Night fixes how strong you were when you came in.** Growing on the way really helps, and healing is scarce, so runs end between room 5 and 20.
- **One save per mode, with copies.** Safari and the Home Screen app keep separate storage, so Settings can save and load a copy. A copy holds both modes and the sampler. Copies from 0.1.0 and 0.2.0 still load.
- **Giants is a mode of its own.** Same forest, same kin, same Loom, its own save and its own rules.
- **Losing followers stings but never costs a life.** They turn into yarn you can save. If you don't, they drift home and come out again at the next lantern.
- **Giants aim at the crowd.** Red marks land where most of your kinlings stand, so spreading out, calling back and rolling all matter.
- **The ring opens on a swipe of both thumbs, and always has a button too.** Nothing in the game needs the gesture.
- **Vibration on iPhone uses a trick with a hidden switch.** It works from iOS 17.4 to 26.4. Apple closed it in 26.5, and after that nothing happens.

## Limits to hold

- About 75 draw calls and 640,000 triangles at the busiest moment, with 34 followers around a giant. The picture gets softer by itself when a phone falls behind, and on low detail everyone gets a simple round shadow
- About 50 followers at most. Their bodies are simpler than a full kin's, and all those of one kind are drawn in one go
- Anyone behind your back or lost in the haze is not drawn (`inSight` in `game.js`)
- A kin's body takes a moment to sculpt, so bodies are built ahead of time and 40 are kept
- The whole game is about 3 MB

## Checked, and not checked

Checked in a headless browser: Story, Long Night and Giants from start to end by robots, with every starter and at several skill levels. Every page at four screen sizes for both hands, with buttons at least 44 px and none on top of another. The two-thumb swipe and photo mode with real touches. Saving, copies (old ones too), losing, leaving and coming back in the middle of a night, a phone call, offline play, and updating from 0.2.0 with both games in progress. Every sound was rendered once and measured. Going in and out of every mode again and again does not pile anything up.

By robot: the Story takes 3 to 4 minutes when nobody stops to look around, a Long Night at level 6 ends between room 7 and 13, and all six giants take about 9 minutes. One that never dodges falls to the Warden about one time in four. A person takes many times that.

Not checked: speed, sound, vibration and thumb feel on a real iPhone, saving a picture to Photos, and the preview of a shared link. Safari uses a different engine from the test browser.

For testing in a new chat: `python3 tests/playthrough.py` plays the whole Story in about 20 seconds, `--mode night --level 6` walks a Long Night, `--mode giants --all` frees all six giants, `--skill 0` plays carelessly, and `--set BOSS.power=50` tries a number without editing a file.

## Where it can go next

0. **Play it, and say what is fun.** The next steps depend on which part you keep opening: the Story, the night or Giants
1. **Feel.** Tune fighting, throwing, camera, chain and buttons in `js/config.js`
2. **More kin.** From 8 to about 24, with a second move at Elder, and a few rare features only merging can find
3. **More forest.** New regions, each built around one element pair, with its own warden and its own color to win back
4. **People.** Villagers with stories of their own, who ask for a certain kind of hybrid
5. **More nights.** Rooms with rules of their own, and paths that only open with the right kin
6. **A bigger army game.** Ground that only some elements can cross, bridges to weave, and squads that hold different places at once
7. **Friends.** Trade a kin by code, compare tonight's pattern, then two-player duels or co-op with PeerJS
8. **Stores.** App-starter layout, store text, and a proper trademark check on the name

## Credits

Loomwild © 2026 Jacob Cooper, JustForFunGames. Icon and share picture: Jacob Cooper. Three.js under the MIT license. Fonts: Milonga and Alegreya Sans under the SIL Open Font License.
