# Loomwild project notes

Read this first. To carry on in a new chat, attach the repository's zip and write: "Read PROJECT.md and carry on with Loomwild."

## This project

- **Name and repository:** Loomwild (working title), repository `loomwild`
- **What it is:** a Jade Cocoon-style game with modern action combat. Bind elemental creatures, raise them, fight with a group of them at your side, and merge them into hybrids that truly look and fight like both parents. A second mode turns the same creatures into an army that takes on giants.
- **Size:** vertical slice, meant to grow into a full game
- **Should feel like:** Jade Cocoon, for the binding and the merging, played as a modern real-time action game
- **Modes:** Story (solo), Giants (solo, lead an army), and a Merge lab sandbox, all on the title screen
- **Look:** toon-shaded 3D forest with ink outlines. Everything else is thread and cloth: indigo panels hung on rope, wound-thread bars, embroidery hoops for portraits
- **Store-bound:** not decided. If yes, the app ID is `com.jacobcooper.loomwild` and the game moves into the app-starter layout
- **Skipped from my standards:** Multiplayer
- **Status:** version 0.2.0. The Story slice (0.1.0) was played on Jacob's iPhone and he liked how it plays and looks. New in 0.2.0: the mini map and map page, the two-thumb ring menu, and Giants mode, a slice of its own to find out whether leading an army is fun. The new parts have not been played on a real phone yet

## The words of this world

Creatures are **kin**. The ones walking with you are your **skein**. Capturing is **binding**. Merging happens at **the Loom**. The blight draining the forest is **the Hush**. Kin grow from **Young** to **Grown** to **Elder**.

In Giants mode the small ones that follow you are **kinlings**, all those of one kind are a **squad**, and one that takes too many blows **unravels** into a ball of yarn until you wind it up again.

## What is in the Story slice

- Fighting: three-hit staff combo, dodge with slow motion for a last-moment roll, lock-on, guard breaking, and a staff that takes on the element of the last kin you called
- Four elements that cling to foes. Two different ones burst into one of six reactions
- Up to three kin fight on their own. Tap one to use its move, or rally them all for a shield
- Binding: hold to wind thread, ease off when the kin thrashes
- 8 kin with 3 growth stages each, new features at each stage, 8 moves, 8 traits
- Merging any two kin, hybrids included. The first gives the body and the move, the second gives colors, features and an echo of its own move
- 7 elements a merge can make: Steam, Storm, Magma, Frost, Bloom, Dune, and Prism from all four
- A village, four element glades, a gate, a three-phase boss, an ending, and free roaming afterwards

## What is in Giants mode

- You set out with 8 kinlings of one kind. 20 can walk with you, and 8 more for every giant you free, up to 44
- Tap or hold the big button to throw them at whatever the ring on the ground marks: a wild kin, a cocoon, a knot. The horn calls them back, the arrows send everyone at once, and when you roll they all jump with you
- Cocoons hold more kinlings. Enough of them carry one home by themselves, to the Loom or to any lantern you have lit. Wild kin leave a cocoon when you calm them
- A squad levels up together, and grows at levels 4 and 8
- At the Loom, two squads are woven two by two. A woven kinling bites and carries for both, and has the gifts of both threads: ember squads do not mind fire, tide squads do not mind cold, gale squads land on their feet, stone squads take one more blow
- Three giants: Treadle, Mordant and Thrum. Unpick the pale knots and it topples, then everyone goes for the golden crown knot. A freed giant gives you its young, and will spar with you for fun
- An ending, and free roaming afterwards. It has its own save, so the Story is never touched

## Map and ring, in both modes

- The round map in the corner shows paths, lanterns, foes and where to go. Tap it for the whole forest
- Swipe two thumbs the same way for the ring: up for your skein or squads, right for orders, left for lanterns, down for pages. The small ring button does the same. Settings can turn the swipe off, and choose whether the ring pauses the game

## The one idea everything hangs on

One table in `js/kin/elements.js` runs both halves of the game. The pair that bursts in battle is the pair that merges at the Loom: Ember and Tide make Steam in a fight and a Steam hybrid on the Loom. Learn one and you know the other. Keep it that way as elements are added.

## Where everything is

- `js/config.js`: every feel and balance number, each one explained. Start here
- `js/kin/`: the creatures
  - `species.js`: each kin's shape, colors, features, stats and move
  - `genome.js`: growth, stats and merging
  - `elements.js`: the element table
  - `body.js` and `sculpt.js`: turn those numbers into a smooth, blended 3D body
  - `look.js`, `kinmesh.js`, `rig.js`, `human.js`: painting, meshes, animation, people
- `js/game/`: the rules
  - `player.js`: you, binding and the camera
  - `minds.js`: how your kin, wild kin and the Warden think
  - `fight.js`: hits, clinging elements and reactions
  - `moves.js`: every move and trait
  - `story.js`: quests, dialogue and tips
  - `fx.js`: sparks, marks and weather. `game.js` ties it all together
  - `shade.js`: soft round shadows, for when true ones are off
- `js/army/`: Giants mode
  - `army.js`: runs the mode, from the squads and cocoons to the ending. The list of cocoons on the map is at the top
  - `orders.js`: throw, call back, charge, wait, fetch
  - `kinlings.js`: how one follower thinks and moves. `squad.js`: all those of one kind
  - `giants.js`: the giants. The list at the top has their knots, health and attacks
  - `things.js` and `roads.js`: cocoons, yarn, the Thorn Gate, and the way home
  - `tale.js`: goals, dialogue and tips
  - `crowd.js`: draws dozens of kinlings for the price of a few
- `js/world/`: the forest. `layout.js` is the map
- `js/ui/`: `hud.js` for the playing screen, `screens.js` for menus, `loom.js`, `kinpages.js`, `map.js`, `ring.js`, and `armyhud.js` and `armypages.js` for Giants mode
- `js/core/`: sound, saving, touch input and phone manners
- `sw.js`: offline play and updates
- `tests/`: a robot player for each mode, for Claude only

## Recipes

**A new kin.** Copy a block in `js/kin/species.js`, give it a new id and change what you like. It shows up in the Merge lab and the Pattern book by itself. Add its id to a glade's `wild` list in `js/world/layout.js` and it lives there.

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

**A new move.** Copy one in `js/game/moves.js`, give it a new id, and put that id on a kin.

**A new giant.** Copy a block in `LIST` at the top of `js/army/giants.js`. Pick its kin, its glade and its size, then where the knots sit: the bone, which way out, and how big. `moves` is the list of attacks it draws from.

**A new cocoon on the map.** Add a line to `FOUND` in `js/army/army.js`: a name of its own, the kin, where it lies, how many are inside, how many it takes to carry, and their level.

**Tuning Giants mode.** `ARMY` and `GIANTS` in `js/config.js`: how many can follow, how hard they bite, how fast they carry, how long a giant rests between attacks.

**A new item on the ring.** `storyRings` in `js/ui/ring.js` for the Story, `rings` in `js/ui/armyhud.js` for Giants. Each item is an icon, a name, a line of text and what it does.

**A new release.** Change `VERSION` in both `js/config.js` and `sw.js`. If files were added, list them in `sw.js`. Phones that already have the game show an "Update ready" button.

**A change to what is saved.** Add an upgrade step in `js/core/save.js`, so no one loses their kin.

## Decisions, and why

- **Real blending instead of swapped parts.** Bodies are sculpted from numbers and melted together, so a merge is a new animal and not a costume. It also means endless hybrids without drawing any art.
- **Companions act on their own.** On a phone there is room to command them once in a while, not to steer them.
- **Binding is a tug of war, not dice.** Tired and dazed kin wind faster, so fighting well makes catching easier.
- **Nothing dies.** Beaten kin unravel into light and slip away.
- **The Hush is gray.** Wild kin are pale until you bind them, and the ending pours color back over the forest. It is the reward you can see.
- **One save per mode, with copies.** Safari and the Home Screen app keep separate storage, so Settings can save and load a copy. A copy holds both modes. Copies from 0.1.0 still load.
- **Giants is a mode of its own.** Same forest, same kin, same Loom, its own save and its own rules. It can grow, change or go without touching the Story.
- **Losing followers stings but never costs a life.** They turn into yarn you can save. If you don't, they drift home and come out again at the next lantern.
- **Lanterns take cocoons in.** From the far glades it is 140 meters to the Loom. A lit lantern keeps the wait short, and gives you a reason to light it.
- **Giants aim at the crowd.** Red marks land where most of your kinlings stand, so spreading out, calling back and rolling all matter.
- **The ring opens on a swipe of both thumbs, and always has a button too.** Nothing in the game needs the gesture.

## Limits to hold

- About 90 draw calls and 620,000 triangles at the busiest moment, with 36 followers around a giant. The picture gets softer by itself when a phone falls behind, and on low detail everyone gets a simple round shadow
- 44 followers at most. Their bodies are simpler than a full kin's, and all those of one kind are drawn in one go
- Anyone behind your back or lost in the haze is not drawn (`inSight` in `game.js`)
- A kin's body takes a moment to sculpt, so bodies are built ahead of time and 40 are kept
- The whole game is about 2 MB

## Checked, and not checked

Checked in a headless browser: both modes from start to ending by a robot, with every starter and at several skill levels, all 64 pairings, the two-thumb swipe with real touches, upright, sideways, small phone and left-handed, saving and copies (old ones too), losing, leaving in the middle of a fight, a phone call, offline play, and updating from 0.1.0 with a game in progress. Every feature and pattern listed above was built once at each growth stage.

Difficulty of Giants, by robot: one that never dodges is knocked down about once per game and sees around 50 kinlings unravel. One that dodges now and then usually gets through on its feet.

Not checked: speed, sound, vibration and thumb feel on a real iPhone, above all with a full army. Safari uses a different engine from the test browser.

For testing in a new chat: `python3 tests/playthrough.py` plays the whole Story in about 20 seconds, `--mode giants` does the same for Giants, `--skill 0` plays carelessly, and `--set BOSS.power=50` tries a number without editing a file.

## From slice to full game

0. **Which mode is the heart?** Play both. If Giants is the one you keep opening, the steps below serve it just as well: more kin are more squads, more forest is more giants. If only parts of it are fun, move those into the Story, for example giants as bosses for your three kin
1. **Feel.** Tune fighting, throwing, camera and buttons in `js/config.js`. Everything else depends on this being fun
2. **More kin.** From 8 to about 24, with a second move at Elder, and a few rare features only merging can find
3. **More forest.** New regions, each built around one element pair, with its own warden and its own color to win back
4. **Deeper weaving.** Choose which trait passes on, rare threads that push a merge one way, and an album of every hybrid you have made
5. **A growing village.** People you help move in and bring gardens, dyes and requests that need a certain kind of hybrid
6. **A bigger army game.** Giants for the three glades that have none, ground that only some elements can cross, walls to chew through and bridges to weave, and squads that hold different places at once
7. **Friends.** Trade a kin by code, then two-player duels or co-op with PeerJS: two armies, one giant
8. **Stores.** App-starter layout, icon and store text, and a proper trademark check on the name

## Credits

Loomwild © 2026 Jacob Cooper, JustForFunGames. Three.js under the MIT license. Fonts: Milonga and Alegreya Sans under the SIL Open Font License.
