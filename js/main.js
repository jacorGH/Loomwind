// MAIN — starts everything, keeps the picture smooth, and moves between title and forest.
import * as THREE from './three.js';
import { Game } from './game/game.js';
import { Hud } from './ui/hud.js';
import { Screens } from './ui/screens.js';
import { Ring } from './ui/ring.js';
import { worthALook } from './ui/pages.js';
import { openVillage } from './ui/villagepage.js';
import { openDyes } from './ui/dyehouse.js';
import { openCharms } from './ui/charms.js';
import { openNight, openCards, openMorning } from './ui/nightpages.js';
import { openMap } from './ui/map.js';
import { armyEnding } from './ui/armypages.js';
import { openNews } from './ui/howpage.js';
import { Portraits, Stage } from './ui/kinview.js';
import { Audio } from './core/audio.js';
import { input, attachInput } from './core/input.js';
import { settings, newSave, newArmy, loadGame, loadArmy, saveSettings, NEWS } from './core/save.js';
import { phoneManners, stayAwake, offline } from './core/phone.js';
import { groundHeight } from './world/ground.js';
import { shared } from './kin/look.js';
import { env } from './world/envlook.js';
import { clamp } from './core/util.js';

const $ = id => document.getElementById(id),
  params = new URLSearchParams(location.search);
const fail = (h, t) => {
  $('loading').innerHTML =
    `<div class="errbox"><h2>${h}</h2><p style="margin-top:12px">${t}</p></div>`;
  $('loading').classList.remove('done');
};

// The title screen is a family photo: you, and your kin around you.
// Each spot is [meters to the right, meters towards the camera, how far it is turned].
const PHOTO_ANGLE = 0.42;
const PHOTO_SPOTS = [
  [1.2, 1.0, -0.25],
  [-1.1, -1.0, 0.35],
  [1.85, -1.3, -0.45],
  [0.6, -2.1, 0],
];

class App {
  constructor() {
    this.canvas = $('game');
    this.audio = new Audio();
    this.mode = 'title';
    this.t = 0;
    this.last = 0;
    this.scaleQ = 1;
    this.slowT = 0;
    this.fastT = 0;
    this.avg = 16;
    this.manual = params.has('manual');
    const r = (this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      stencil: true,
      powerPreference: 'high-performance',
    }));
    r.shadowMap.enabled = true; // whether the sun casts any is up to the detail setting
    r.shadowMap.type = THREE.PCFShadowMap;
    r.setClearColor(0x171c47);
    r.info.autoReset = true;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.25, 130);
    this.portraits = new Portraits(r);
    this.stage = new Stage();
    this.G = new Game(this.scene, this.camera, this.audio);
    this.canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      this.lost = true;
      this.G.store?.();
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      location.reload();
    });
  }
  async boot() {
    phoneManners();
    attachInput(this.canvas);
    const bar = $('bar'),
      what = $('what'),
      low = settings.quality === 'low';
    await document.fonts?.load('30px Milonga').catch(() => {});
    await this.G.build(
      { grass: low ? 1800 : 4200, motes: low ? 110 : 220, shadows: !low, far: low ? 58 : 78 },
      async (p, t) => {
        bar.style.transform = `scaleX(${p})`;
        what.textContent = t;
        await new Promise(res => setTimeout(res, 0));
      },
    );
    this.hud = new Hud($('ui'), this.G, this.portraits);
    this.hud.app = this;
    this.hud.onMenu = () => this.menu();
    this.hud.openLoom = () => {
      this.hold();
      this.screens.loom(false);
    };
    this.hud.openLanterns = i => {
      this.hold();
      if (!this.screens.lanterns(i)) this.release();
    };
    this.hud.chooseStarter = ids => {
      this.hud.show(false);
      return this.screens.starter(ids).then(id => {
        this.hud.show(true);
        return id;
      });
    };
    this.hud.ending = () => {
      this.hold();
      this.screens.ending();
    };
    this.hud.armyEnding = () => {
      this.hold();
      armyEnding(this.screens);
    };
    this.screens = new Screens($('screens'), this);
    // these pages open from a button in the village, or from the menu
    const page =
      open =>
      (...a) => {
        this.hold();
        return open(this.screens, ...a);
      };
    this.hud.openVillage = page(openVillage);
    this.hud.openDyes = page(openDyes);
    this.hud.openCharms = page(openCharms);
    this.hud.openSkein = page(ui => ui.skein());
    this.hud.openNight = page(openNight);
    this.hud.choose = page(openCards);
    this.hud.nightOver = page(openMorning);
    this.hud.news = () => worthALook(this.screens);
    this.ring = new Ring($('screens'), this);
    this.hud.onRing = way => {
      if (this.mode === 'play' && !this.busy && !this.screens.cur) this.ring.open(way);
    };
    this.hud.onMap = () => {
      if (this.mode !== 'play' || this.busy || this.screens.cur || this.G.frozen) return;
      this.hold();
      openMap(this.screens);
    };
    this.G.save = newSave();
    this.applySettings();
    this.resize();
    document.addEventListener(
      'pointerdown',
      () => {
        this.audio.unlock();
        stayAwake();
        if (this.hud.skipLine) this.hud.skipLine();
      },
      true,
    );
    document.addEventListener('pointerup', () => this.audio.unlock(), true);
    document.addEventListener('visibilitychange', () => this.visible());
    addEventListener('pagehide', () => this.G.mode !== 'title' && this.saveNow());
    addEventListener('blur', () => {
      input.reset?.();
      this.letGo();
    });
    let rs = 0;
    const again = () => {
      this.resize();
      clearTimeout(rs);
      rs = setTimeout(() => this.resize(), 250);
    };
    addEventListener('resize', again);
    addEventListener('orientationchange', again);
    visualViewport?.addEventListener('resize', again);
    stayAwake();
    offline(go => {
      if (this.updateShown) return;
      this.updateShown = true;
      const b = document.createElement('button');
      b.className = 'btn update';
      b.textContent = 'Update ready. Tap to refresh';
      b.onclick = () => {
        this.saveNow();
        go();
        setTimeout(() => location.reload(), 1200);
      };
      document.body.append(b);
    });
    this.toTitle(true);
    bar.style.transform = 'scaleX(1)';
    this.renderer.compile(this.scene, this.camera);
    this.frame(performance.now(), true);
    $('loading').classList.add('done');
    setTimeout(() => $('loading').remove(), 700);
    if (!this.manual) requestAnimationFrame(t => this.loop(t));
  }

  /* ---------- picture size: sharp when the phone can afford it, softer when it cannot ---------- */
  resize() {
    const W = innerWidth,
      H = innerHeight,
      retro = settings.look === 'retro',
      cap = settings.quality === 'low' ? 1.25 : settings.quality === 'high' ? 2.5 : 2;
    const dpr = retro ? 0.62 : Math.min(devicePixelRatio || 1, cap) * this.scaleQ;
    this.dpr = dpr;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(W, H, false);
    this.camera.aspect = W / H;
    this.camera.updateProjectionMatrix();
    this.canvas.classList.toggle('retro', retro);
    this.G.fx?.setPixels(H, dpr, this.camera.fov);
    if (this.G.world) this.G.world.motes.material.uniforms.uPx.value = (H * dpr) / 844;
    this.screens?.reAim?.();
  }
  adapt(ms) {
    if (
      settings.quality !== 'auto' ||
      settings.look === 'retro' ||
      this.mode !== 'play' ||
      ms > 200
    )
      return;
    this.avg += (ms - this.avg) * 0.05;
    if (this.avg > 23) {
      this.slowT += ms;
      this.fastT = 0;
    } else if (this.avg < 17.6) {
      this.fastT += ms;
      this.slowT = 0;
    } else this.slowT = this.fastT = 0;
    if (this.slowT > 1800 && this.scaleQ > 0.56) {
      this.scaleQ = Math.max(0.55, this.scaleQ - 0.12);
      this.slowT = 0;
      this.avg = 18;
      this.resize();
      if (this.scaleQ < 0.7 && this.G.trueShadows) this.G.world.scatter.maxDist = 60;
      if (this.scaleQ < 0.8) this.G.thrifty = true;
    } else if (this.fastT > 14000 && this.scaleQ < 1) {
      this.scaleQ = Math.min(1, this.scaleQ + 0.08);
      this.fastT = 0;
      this.resize();
    }
  }
  applySettings(k) {
    this.audio.volumes();
    this.hud.applySettings();
    if (k === 'cloak') {
      this.G.player.dress();
      if (this.mode === 'title') this.titleCam(0);
    }
    if (k === 'look' || k === 'quality') {
      this.scaleQ = 1;
      const low = settings.quality === 'low';
      this.G.world.scatter.maxDist = low ? 58 : 78;
      this.G.world.sun.castShadow = !low;
      this.G.thrifty = false;
      this.resize();
    }
  }
  haptic(p) {
    this.G.haptic(p);
  }

  /* ---------- moving between places ---------- */
  toTitle(first) {
    this.mode = 'title';
    const G = this.G;
    G.paused = true;
    input.enabled = false;
    this.hud.show(false);
    G.clearField();
    G.player.mercy = 0;
    G.player.h.group.visible = true; // it blinks after a blow
    const s = loadGame();
    G.save = s || newSave();
    G.quest = G.save.quest;
    G.world.waving = false;
    if (G.save.flags.freed) G.world.releaseColor(true);
    G.player.pos.set(1.7, groundHeight(1.7, 64.4), 64.4);
    G.player.yaw = 0.35;
    G.player.down = false;
    G.player.rig.pose = null;
    G.starterShow(false);
    G.syncSkein();
    G.skein.forEach((c, i) => {
      const [x, z, yaw] = this.photoSpot(i);
      c.jump(x, z);
      c.yaw = yaw;
      c.appear = 1;
      c.km.u.uGone.value = 0;
    });
    if (!G.skein.length) {
      G.starterShow(true);
      G.starters.forEach((s, i) => ([s.x, s.z, s.c.yaw] = this.photoSpot(i)));
    }
    G.fx.clear();
    this.audio.zone = 'hub';
    this.audio.mode = 'calm';
    this.screens.closeAll();
    this.screens.title();
    if (first) G.world.settle(this.camera, G.player.pos);
  }
  photoSpot(i) {
    const [right, near, turn] = PHOTO_SPOTS[i % PHOTO_SPOTS.length],
      P = this.G.player.pos,
      a = PHOTO_ANGLE,
      s = Math.sin(a),
      c = Math.cos(a);
    return [P.x + c * right + s * near, P.z - s * right + c * near, a + turn];
  }
  /* mode: 'story' or 'giants' */
  async play(fresh, mode = 'story') {
    if (this.busy) return;
    this.busy = true;
    await this.hud.curtain(() => {
      this.screens.closeAll();
      const s =
        mode === 'giants'
          ? (!fresh && loadArmy()) || newArmy()
          : (!fresh && loadGame()) || newSave();
      this.G.world.waving = false;
      this.G.world.wave = -100;
      this.resetWorld(); // the two games keep their own lanterns
      this.G.starterShow(false);
      this.G.start(s);
      this.mode = 'play';
      this.hud.show(true);
      input.enabled = true;
    });
    this.busy = false;
    if (fresh && mode === 'story') this.G.tip('move');
    // a game from before the last big update hears once what is new
    const s = this.G.save;
    if (s.news >= NEWS) return;
    s.news = NEWS;
    this.hold();
    openNews(this.screens);
  }
  resetWorld() {
    const W = this.G.world;
    for (const s of W.shrines) {
      s.lit = false;
      W.glows.set(s.glow, 0.035, 0x8fb8e0);
      W.glows.set(s.core, 0);
    }
    W.gateGoal = 0;
    W.gateOpen = 0;
    W.web.visible = true;
    W.web.material.uniforms.uOpen.value = 0;
    for (const b of W.gateBlocks) b.off = false;
  }
  async leave() {
    this.saveNow();
    await this.hud.curtain(() => {
      this.screens.closeAll();
      if (this.G.bossFight) this.G.bossFight = false;
      this.hud.bossBar(false);
      this.toTitle();
    });
  }
  erased() {
    this.G.sampler.reload();
    this.resetWorld();
    this.G.world.waving = false;
    this.toTitle();
  }
  hold() {
    this.G.paused = true;
    input.enabled = false;
    input.reset();
    this.letGo();
    this.hud.show(false);
  }
  /* no button stays pressed while a page is open */
  letGo() {
    const G = this.G;
    G.player.held = false;
    G.bind.release();
    if (!G.army) return;
    G.army.release();
    G.army.horn(false);
  }
  release() {
    if (this.mode !== 'play') return;
    this.G.paused = false;
    input.enabled = true;
    this.hud.show(true);
    this.hud.hk = '';
    this.hud.skein();
    this.hud.objective();
  }
  /* the ring menu lies over the game, which waits for it unless you would rather it did not */
  ringOpened(pause) {
    input.enabled = false;
    input.reset();
    this.letGo();
    if (!pause) return;
    this.G.paused = true;
    this.hud.show(false);
  }
  ringClosed() {
    if (!this.screens.cur) this.release();
  }
  onScreensClosed(keep) {
    if (this.mode === 'play' && !keep) this.release();
  }
  menu() {
    if (this.mode !== 'play' || this.busy) return;
    if (this.ring.on) return this.ring.close();
    if (this.screens.cur) return this.screens.back();
    if (this.G.frozen) return;
    this.saveNow();
    this.hold();
    this.screens.pause();
  }
  saveNow() {
    if (this.mode === 'play') this.G.store();
    saveSettings();
  }
  visible() {
    if (document.visibilityState === 'hidden') {
      this.saveNow();
      this.audio.hush();
      if (this.mode === 'play' && !this.screens.cur && !this.G.frozen) {
        this.ring.close(true);
        this.hold();
        this.screens.pause();
      }
    } else {
      this.audio.wake();
      stayAwake();
      this.last = 0;
      this.resize();
    }
  }

  /* ---------- each frame ---------- */
  titleCam(dt) {
    this.t += dt;
    const G = this.G,
      P = G.player.pos,
      tall = this.camera.aspect < 1,
      a = PHOTO_ANGLE + Math.sin(this.t * 0.11) * 0.16,
      d = tall ? 7.0 : 6.2;
    G.cam.yaw = a + Math.PI;
    const cx = P.x + Math.sin(a) * d,
      cz = P.z + Math.cos(a) * d,
      y = P.y;
    this.camera.position.set(cx, y + 1.5 + Math.sin(this.t * 0.17) * 0.12, cz);
    this.camera.lookAt(P.x + 0.35, y + (tall ? 0.42 : 1.0), P.z);
    const f = tall ? 58 : 44;
    if (this.camera.fov !== f) {
      this.camera.fov = f;
      this.camera.updateProjectionMatrix();
    }
    this.camera.updateMatrixWorld();
  }
  frame(now, force) {
    const dt = this.last ? clamp((now - this.last) / 1000, 0, 0.1) : 0.016;
    this.last = now;
    if (this.lost) return;
    this.advance(dt);
    this.draw();
    if (!force) this.adapt(dt * 1000);
  }
  advance(dt) {
    const G = this.G;
    if (this.stage.on) this.stage.update(dt, this.camera.aspect, innerHeight * this.dpr * 1.9);
    else if (this.photo)
      this.photo(dt); // photo mode moves the camera itself, see ui/photo.js
    else if (this.mode === 'title') {
      this.titleCam(dt);
      G.fx.update(dt);
      G.player.rig.update(dt);
      G.player.h.group.rotation.y = G.player.yaw;
      for (const c of G.skein) c.tick(dt);
      for (const s of G.starters || []) {
        s.c.tick(dt);
        s.km.group.position.set(s.x, groundHeight(s.x, s.z), s.z);
      }
      for (const n of G.npcs) n.rig.update(dt);
      G.world.update(dt, this.camera, G.player.pos);
    } else {
      G.update(dt);
      if (!G.paused) this.hud.update(dt);
      if (this.ring.on && (G.frozen || G.player.down)) this.ring.close(true);
      this.ring.update(dt);
    }
    this.audio.tick(dt);
  }
  draw() {
    if (!this.stage.on) this.G.draw();
    if (this.fxFov !== this.camera.fov) {
      this.fxFov = this.camera.fov; // sparks and motes are sized for the lens
      this.G.fx.setPixels(innerHeight, this.dpr, this.fxFov);
    }
    shared.uOutW.value = settings.look === 'retro' ? 0.0042 : 0.0028;
    env.uSeeOn.value = this.mode === 'play' ? 1 : 0;
    if (this.stage.on) this.renderer.render(this.stage.s, this.stage.c);
    else this.renderer.render(this.scene, this.camera);
  }
  loop(t) {
    requestAnimationFrame(n => this.loop(n)); // booked first, so one bad frame can never freeze the game
    this.frame(t);
  }
}

try {
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe)
    fail(
      'This phone cannot draw Loomwild',
      'It needs WebGL 2, which comes with iOS 15 and later. Updating your phone or browser should fix it.',
    );
  else {
    const app = new App();
    window.loomwild = app;
    app.boot().catch(e => {
      console.error(e);
      fail(
        'The thread got tangled',
        'Something went wrong while loading. Close the game and open it again. If it keeps happening, tell us: ' +
          String(e.message || e).slice(0, 140),
      );
    });
  }
} catch (e) {
  console.error(e);
  fail('The thread got tangled', String(e.message || e).slice(0, 160));
}
