// ARMY ROBOT — a pretend player for Giants mode. It throws, carries, hunts, blows the horn, dodges,
// weaves two squads, sews its war banner and frees the giants. playthrough.py --mode giants loads it.
// With { all: true } it goes on after the ending, until the last of the six is free.
import { SPOTS, ZONES } from '../js/world/layout.js';
import { nextStitch } from '../js/ui/tapestry.js';
import { FRAME, gap, luck, makeLegs, inMark } from './walk.js';

const REACTION = 0.4; // seconds before it notices a red mark or a warning

export function makeArmyRobot(
  app,
  { seed = 1, skill = 0.4, starter = 'brandle', all = false } = {},
) {
  const G = app.G,
    log = [],
    say = text => log.push(`${clock.toFixed(1).padStart(6)}s  ${text}`),
    legs = makeLegs(G),
    { walkTo, push, dodgeAlong } = legs,
    seen = new Map();
  let clock = 0,
    step = '',
    falls = 0,
    hurt = 0,
    lastHp = 0,
    unraveled = 0,
    drifted = 0,
    throwT = 0,
    hornT = 0,
    shakeSeen = 0,
    wakeAt = 0,
    mode = '',
    goal = null,
    goalT = 0,
    stitches = 0,
    calls = 0,
    stuck = 0,
    was = [0, 0];
  luck(seed);
  const A = () => G.army,
    P = () => G.player,
    far = p => gap([p.x, p.z], legs.here),
    ready = () => A().list.filter(k => k.state === 'follow' && far(k.pos) < 8).length,
    army = () =>
      A()
        .squads.map(s => `${s.name} ${s.out}+${s.kin.rest} L${s.level}`)
        .join(', ');

  function dodging() {
    const p = P().pos;
    for (const m of G.fx.marks.list) {
      if (!m.on || m.mode !== 0) continue;
      const near = inMark(m, legs.here) || inMark(m, [A().anchor.x, A().anchor.z]);
      if (!near) {
        seen.delete(m);
        continue;
      }
      if (!seen.has(m)) seen.set(m, Math.random() < skill);
      if (seen.get(m) && m.t > REACTION && m.life - m.t < 0.45) {
        const line = m.m.uniforms.uShape.value.x === 2;
        dodgeAlong(line ? m.yaw + Math.PI / 2 : Math.atan2(p.x - m.x, p.z - m.z));
        return true;
      }
    }
    return false;
  }
  function horn() {
    if (hornT > 0) return;
    hornT = 2;
    A().horn(true);
    A().horn(false);
  }
  function throwing(at) {
    if (throwT > 0) return;
    throwT = 0.2;
    G.lockOn(at && at.isKnot && at.alive ? at : null);
    A().findAim();
    A().throwOne();
  }

  /* tufts are for the banner */
  function sew() {
    const q = nextStitch(G);
    if (!q || !G.loot.pay(q.cost)) return;
    G.save.talents[q.t.id] = (G.save.talents[q.t.id] || 0) + 1;
    G.perks.refresh();
    stitches++;
  }

  /* ---------- a giant is awake ---------- */
  function battle(g) {
    if (g.mode !== mode) {
      mode = g.mode;
      say(
        `  ${g.def.name} ${mode}, knots ${g.left}, crown ${Math.round((g.crown.hp / g.crown.maxHp) * 100)}%`,
      );
    }
    if (G.chain.flare >= 1 && g.mode === 'hunt' && Math.random() < FRAME) {
      calls++;
      G.rally();
    }
    if (dodging()) return;
    if (g.warnShake > 0 && g.plan && g.hanging) {
      if (!shakeSeen) shakeSeen = Math.random() < skill ? 1 : 2;
      if (shakeSeen === 1 && g.warnShake) horn();
    } else shakeSeen = 0;
    const balls = A().list.filter(k => k.state === 'ball' && far(k.pos) < 11).length;
    if (balls > 2 && g.hanging < 3 && hornT <= 0) horn();
    const d = far(g.pos),
      knots = A().knots();
    if (g.mode === 'down') {
      if (d > 7) push(g.crown.pos.x, g.crown.pos.z);
      else if (A().chargeT <= 0 && ready() > 2) A().charge();
      return;
    }
    // close in to throw, and stay out of reach while they work
    const n = ready(),
      near = n > 2 ? 6.5 : 10,
      wide = n > 2 ? 9.5 : 14;
    if (d < near) push(2 * P().pos.x - g.pos.x, 2 * P().pos.z - g.pos.z);
    else if (d > wide) push(g.pos.x, g.pos.z);
    const k = knots.sort((a, b) => a.hp - b.hp).find(q => q.room > 0 && far(q.pos) < 11.5);
    if (k && ready() && g.mode === 'hunt' && !(g.warnShake > 0 && g.plan)) throwing(k);
  }

  /* ---------- getting bigger ---------- */
  function gather(limit = 40) {
    const L = A()
      .cocoons.filter(c => !c.home && c.coming < c.need && far(c.pos) < limit)
      .sort((a, b) => far(a.pos) - far(b.pos));
    const foes = G.wilds.filter(w => w.alive && far(w.pos) < (w.angry ? 14 : 11));
    foes.sort((a, b) => far(a.pos) - far(b.pos));
    const balls = A().list.filter(k => k.state === 'ball');
    if (balls.some(k => far(k.pos) < 11 && k.t > 1)) horn();
    if (foes.length && (foes[0].angry || ready() >= 5)) {
      if (dodging()) return true;
      const w = foes[0];
      G.lockOn(w);
      if (far(w.pos) > 7) push(w.pos.x, w.pos.z);
      if (ready() && far(w.pos) < 11) throwing(null);
      else if (!ready() && far(w.pos) < 2.6) P().attack();
      return true;
    }
    const c = L.find(q => q.need - q.coming <= ready());
    if (!c) return false;
    G.lockOn(null);
    if (far(c.pos) > 6) {
      if (goal !== c) {
        goal = c;
        walkTo(c.pos.x, c.pos.z);
      }
      follow();
    } else {
      const a = Math.atan2(c.pos.x - P().pos.x, c.pos.z - P().pos.z);
      G.cam.yaw = a;
      throwing(null);
    }
    return true;
  }
  function follow() {
    if (legs.route.length && gap(legs.route[0], legs.here) < 2.4) legs.route.shift();
    if (legs.route.length) push(...legs.route[0]);
  }
  function go(x, z) {
    if (
      !legs.aim ||
      gap(legs.aim, [x, z]) > 1 ||
      (!legs.route.length && gap([x, z], legs.here) > 1.2)
    )
      walkTo(x, z);
    follow();
  }
  const giant = id => A().giants.find(g => g.def.id === id);
  /* walk up and wake it, once there are enough of them (or it has waited long enough) */
  function challenge(id, need) {
    const g = giant(id);
    if (G.wilds.some(w => w.alive && w.angry && far(w.pos) < 12) && gather(1)) return;
    if (A().out < need && clock - goalT < 260) {
      if (gather(id === 'treadle' ? 30 : 75)) return;
      if (A().waiting.length || A().list.some(k => k.state === 'carry')) {
        return follow();
      }
      const zone = [ZONES.tide, ZONES.ember, ZONES.stone, ZONES.first][Math.floor(clock / 40) % 4];
      return go(zone.x + 6, zone.z + 6);
    }
    if (ready() < A().out * 0.7 && clock - wakeAt > 6) {
      horn();
      wakeAt = clock;
    }
    if (far(g.pos) > g.radius + 3.6) return go(g.pos.x, g.pos.z + g.radius + 2.5);
    if (clock - wakeAt < 1.5) return;
    say(`wakes ${g.def.name} with ${A().out}: ${army()}`);
    wakeAt = clock;
    mode = '';
    A().wake(g);
  }

  function think() {
    const p = P(),
      s = A().step.id;
    legs.stop();
    throwT -= FRAME;
    hornT -= FRAME;
    if (p.hp < lastHp) hurt += lastHp - p.hp;
    lastHp = p.hp;
    if (G.frozen || G.paused || p.down) return;
    if (s !== step) {
      step = s;
      goalT = clock;
      goal = null;
      say(`${s}: ${A().out} of ${A().cap}, ${army()}`);
    }
    if (G.near?.text === 'Light the lantern') G.near.do();
    if (A().giant) return battle(A().giant);
    if (!G.fighting) sew();
    const next =
      all && G.save.flags.ended && ['heddle', 'swift', 'burl'].find(id => !A().isFree(id));
    if (s === 'free' && !next) return G.hud.clearCards(); // real players read them
    // not getting anywhere? jump back to a lantern, as a player would
    if (clock % 20 < FRAME) {
      if (gap(was, legs.here) < 1.5) stuck++;
      else stuck = 0;
      was = legs.here;
      if (stuck > 2) {
        const states = {};
        for (const k of A().list) states[k.state] = (states[k.state] || 0) + 1;
        say(
          `stuck at ${legs.here.map(v => v.toFixed(0))} during ${s}, aiming at ${A().aim.tg?.id || A().aim.tg?.kin?.name}, ${JSON.stringify(states)}, foes ${G.wilds.length}, cocoons ${A().cocoons.map(c => `${c.coming}/${c.need}@${far(c.pos).toFixed(0)}`)}`,
        );
        stuck = 0;
        legs.aim = null;
        G.travel(-1);
        return;
      }
    }
    if (s === 'fetch' || s === 'grow') {
      if (!gather(40)) {
        const c = A().cocoons.find(q => q.hands.size);
        if (c) go(c.pos.x, c.pos.z);
        else go(ZONES.first.x + 8, ZONES.first.z + 8);
      }
    } else if (s === 'treadle') challenge('treadle', 14);
    else if (s === 'weave') {
      if (clock - wakeAt < 1) return; // the step only moves on every half second
      if (gap(legs.here, [1, 64]) > 3) return go(2, 65);
      G.rest(-1);
      app.screens.cur && app.screens.back();
      const L = [...A().squads].sort((a, b) => b.out + b.kin.rest - (a.out + a.kin.rest)),
        n = Math.floor(A().pairs(L[0], L[1]) / 2),
        made = A().weave(L[0], L[1], Math.max(1, n));
      wakeAt = clock;
      say(`wove ${Math.max(1, n)} ${made?.name}`);
    } else if (s === 'mordant') challenge('mordant', 22);
    else if (s === 'gate') {
      if (gap(legs.here, SPOTS.gate) > 9) return go(SPOTS.gate[0], SPOTS.gate[1] + 5);
      G.cam.yaw = Math.PI;
      if (A().chargeT <= 0 && ready() > 3) A().charge();
    } else if (s === 'thrum') challenge('thrum', 30);
    else if (next) {
      if (next !== goal) goalT = clock;
      goal = next;
      challenge(next, giant(next).def.want);
    }
  }

  return {
    async start() {
      await app.play(true, 'giants');
      A().setOutWith(starter);
      const fall = G.onFall.bind(G),
        undone = A().onUnravel.bind(A()),
        drift = A().drift.bind(A());
      A().onUnravel = k => (unraveled++, undone(k));
      A().drift = k => (drifted++, drift(k));
      G.onFall = () => {
        falls++;
        say('knocked down');
        return fall().then(() => ((legs.aim = null), (goal = null)));
      };
    },
    /* play this many seconds, then report */
    run(seconds) {
      for (let t = 0; t < seconds; t += FRAME) {
        think();
        app.advance(FRAME);
        clock += FRAME;
        if (G.paused) {
          if (all && G.save.flags.ended) app.screens.cur && app.screens.back();
          break;
        }
      }
      const done =
        !!G.save.flags.freed &&
        !G.frozen &&
        !!G.save.flags.ended &&
        (!all || A().giants.every(g => g.won));
      if (done || G.paused) if (app.screens.cur) app.screens.back();
      const s = G.save.stats;
      return {
        done,
        clock,
        falls,
        hurt: Math.round(hurt),
        extra: `${unraveled} unraveled, ${drifted} drifted home, ${s.carried} carried, ${s.calmed} calmed, ${s.thrown} thrown, ${stitches} stitches, ${s.tufts || 0} tufts found, longest chain ${s.chain || 0}, ${calls} calls for a giant`,
        log: log.splice(0),
      };
    },
  };
}
