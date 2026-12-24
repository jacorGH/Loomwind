// ROBOT — a pretend player with ordinary reflexes. It walks the whole slice from New game to the
// ending: fights, dodges, binds, weaves, opens the gate and faces the Warden.
// playthrough.py loads it. It is never part of the game itself.
import { SPOTS, ZONES } from '../js/world/layout.js';
import { Q } from '../js/game/story.js';
import { weave, threadList, elementOf } from '../js/kin/genome.js';
import { FRAME, gap, luck, makeLegs, inMark } from './walk.js';

const REACTION = 0.32; // seconds before it notices a red mark

export function makeRobot(app, { seed = 1, skill = 0.4, starter = 'brandle' } = {}) {
  const G = app.G,
    log = [],
    say = text => log.push(`${clock.toFixed(1).padStart(6)}s  ${text}`),
    legs = makeLegs(G),
    { walkTo, push, dodgeAlong } = legs;
  let clock = 0,
    keep = 3, // bind until it owns this many
    quest = -1,
    lastHp = 0,
    hurt = 0,
    falls = 0,
    calmSince = 0,
    wasCalm = null;
  const seen = new Map(); // red marks it has made up its mind about
  luck(seed);

  /* roll out of red marks, if this one was noticed */
  function dodging() {
    const P = G.player.pos;
    for (const m of G.fx.marks.list) {
      if (!m.on) continue;
      const away = Math.atan2(P.x - m.x, P.z - m.z);
      if (m.mode === 0 && inMark(m, legs.here)) {
        if (!seen.has(m)) seen.set(m, Math.random() < skill);
        if (seen.get(m) && m.t > REACTION && m.life - m.t < 0.3) {
          const line = m.m.uniforms.uShape.value.x === 2;
          dodgeAlong(line ? m.yaw + Math.PI / 2 : away);
          return true;
        }
      } else if (m.mode === 0) seen.delete(m);
      // the Warden's shockwave: roll through it as it arrives
      if (m.mode === 1 && m.r > 9 && G.boss?.awake) {
        const wave = (1 - (1 - Math.min(1, m.t / m.life)) ** 1.6) * m.r,
          left = Math.hypot(P.x - m.x, P.z - m.z) - wave;
        if (left > 0.2 && left < 1.6 && Math.random() < skill * FRAME * 14) {
          dodgeAlong(away + Math.PI);
          return true;
        }
      }
    }
    return false;
  }
  function fighting(hunt) {
    const P = G.player,
      B = G.bind;
    if (B.on) {
      const calm = B.phase === 'calm' || B.tg.dazed > 0;
      calmSince = calm === wasCalm ? calmSince + FRAME : 0;
      wasCalm = calm;
      if (calmSince > 0.22) B.holding = calm;
      return true;
    }
    const far = f => Math.hypot(f.pos.x - P.pos.x, f.pos.z - P.pos.z),
      foes = G.foesOf('ally')
        .filter(f => f.alive && !(f.safe > 0))
        .sort((a, b) => far(a) - far(b)),
      foe = (G.lock?.alive && G.lock) || foes.find(f => f.angry) || (hunt && foes[0]);
    if (!foe || (far(foe) > 16 && !hunt)) return false;
    const d = far(foe),
      weak = foe.dazed > 1.5 || foe.hp / foe.maxHp < 0.4,
      want = !foe.isBoss && G.save.kin.length < keep && G.save.spools > 0 && B.cool <= 0;
    if (d < 7 && (foe.pullable || (want && weak))) {
      B.press();
      wasCalm = null;
      return true;
    }
    G.skein.forEach((c, i) => {
      if (c.ready && d < 9 && Math.random() < FRAME * 1.6) G.callKin(i);
    });
    if (G.rallyT <= 0 && G.skein.some(c => c.alive && c.hp / c.maxHp < 0.35)) G.rally();
    if (d < 2.4 + foe.radius) {
      if (Math.random() < 0.9) P.attack();
      if (P.swing) return true;
    }
    push(foe.pos.x, foe.pos.z);
    return true;
  }

  /* ---------- plans: what each step of the story asks for ---------- */
  function atTheLoom() {
    let best = null;
    for (const a of G.save.kin)
      for (const b of G.save.kin) {
        const child = a === b ? null : weave(a, b, 1);
        if (!child || threadList(child).length < 2) continue;
        const score = child.gene.stats.power * child.level;
        if (!best || score > best.score) best = { score, a, b };
      }
    if (!best) return (keep = G.save.kin.length + 1);
    const { child } = G.weaveKin(best.a, best.b);
    say(`wove ${child.name}, level ${child.level} ${elementOf(child)}`);
    keep = G.save.kin.length + 1;
  }
  const lowGlade = starter === 'brandle' ? ZONES.tide : ZONES.ember,
    highGlade = seed % 2 ? ZONES.gale : ZONES.stone;
  const goals = {
    [Q.walk]: [0, 28],
    [Q.gather]: [lowGlade.x, lowGlade.z],
    [Q.weave]: [2, 65],
    [Q.raise]: [highGlade.x, highGlade.z],
    [Q.gate]: [SPOTS.gate[0], SPOTS.gate[1] + 2.9],
    [Q.warden]: [SPOTS.boss[0], SPOTS.boss[1] + 12],
  };
  function newQuest() {
    quest = G.quest;
    say(
      `${Object.keys(Q)[quest]}: level ${G.save.level}, hurt ${Math.round(hurt)}, ${G.save.kin.map(k => `${k.name} ${k.level}`).join(', ')}`,
    );
    if (quest === Q.gather) keep = G.save.kin.length + 2;
    if (goals[quest]) walkTo(...goals[quest]);
  }
  function think() {
    const P = G.player,
      near = G.near?.text;
    legs.stop();
    if (P.hp < lastHp) hurt += lastHp - P.hp;
    lastHp = P.hp;
    if (G.frozen || G.paused || P.down) return;
    if (G.quest !== quest) newQuest();
    if (near === 'Light the lantern') G.near.do();
    if (near === 'Rest' && G.save.spools < 2) {
      G.near.do();
      app.screens.cur && app.screens.back();
    }
    if (legs.route.length && gap(legs.route[0], legs.here) < 2.2) legs.route.shift();
    if (!legs.route.length) {
      if (quest === Q.weave) atTheLoom();
      if (near === 'Touch the thorns') return void G.near.do();
    }
    if (dodging() || fighting(!legs.route.length)) return;
    if (legs.route.length) push(...legs.route[0]);
    else if (legs.aim && gap(legs.aim, legs.here) > 6) walkTo(...legs.aim);
  }

  return {
    async start() {
      await app.play(true);
      G.pickStarter(starter);
      G.starterShow(false);
      G.advance(Q.walk);
      const fall = G.onFall.bind(G);
      G.onFall = () => {
        falls++;
        say('knocked down');
        return fall().then(() => legs.aim && walkTo(...legs.aim));
      };
    },
    /* play this many seconds, then report */
    run(seconds) {
      for (let t = 0; t < seconds; t += FRAME) {
        think();
        app.advance(FRAME);
        clock += FRAME;
        if (G.paused) break;
      }
      const done = !!G.save.flags.freed && !G.frozen;
      return { done, clock, falls, hurt: Math.round(hurt), log: log.splice(0) };
    },
  };
}
