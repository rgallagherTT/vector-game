// BRICK LEGION entry point: boots systems, owns the mode state machine and the frame loop.
import { THREE, G, V3, emit, on } from './engine/core.js';
import { initRenderer, applyQuality, setTilt, render, setSky } from './engine/renderer.js';
import { initInput, updateInput, ui as NAV, setLockCheck, onLockChange, requestLock, releaseLock, mouseLocked } from './engine/input.js';
import * as audio from './engine/audio.js';
import { initPools, updatePools, liveBricks, spawnBricks } from './engine/pools.js';
import { initFx, updateFx } from './engine/fx.js';
import { initCombat } from './combat/combat.js';
import { loadSave, writeSave } from './save/save.js';
import { initUI, updateUI, show, hide, currentScreen } from './ui/ui.js';
import { flyover, camState, fixedView, camYaw } from './camera/camera.js';
import { Hub } from './levels/hub.js';
import { Story } from './levels/story.js';
import { Versus } from './levels/versus.js';
import { levelById } from './data/levels.js';
import { updateKit } from './world/kit.js';
import './enemies/gearjaw.js';

const app = document.getElementById('app') || document.body;
G.save = loadSave(); G.settings = G.save.settings;
const QP = new URLSearchParams(location.search);
initRenderer(app); applyQuality(QP.get('q') || G.settings.quality); setTilt(!!G.settings.tilt);
initInput(G.renderer.domElement); initPools(G.scene); initFx(G.scene); initCombat(G.scene);

let lastVersus = null, lastStory = null;
function unlockAudio() { if (!audio.ready()) { audio.initAudio(); audio.setVolumes(G.settings.vol); audio.music(G.mode === 'title' ? 'title' : G.mode === 'versus' ? 'versus' : G.mode === 'story' ? (G.level?.def?.music || 'level') : 'hub'); } }
addEventListener('pointerdown', unlockAudio); addEventListener('keydown', unlockAudio); addEventListener('touchstart', unlockAudio);

function setLevel(L, mode) {
  if (G.level) G.level.dispose(); hide(); camState.letterbox = 0; camState.cine = null;
  G.mode = mode; G.dmgScale = 1; G.level = L; L.build(mode === 'title'); if (mode === 'title') G.mode = 'title';
}
const H = {
  play: () => { setLevel(new Hub(), 'hub'); },
  toHub: () => { setLevel(new Hub(), 'hub'); },
  toTitle: () => toTitle(),
  story: (id, freeplay, squad) => { const def = levelById(id); lastStory = { id, freeplay, squad }; G.mode = 'story'; setLevel(new Story(def, { freeplay, squad }), 'story'); },
  restart: () => { if (lastStory) H.story(lastStory.id, lastStory.freeplay, lastStory.squad); },
  versus: cfg => { lastVersus = cfg; setLevel(new Versus(cfg), 'versus'); audio.music('versus'); },
  rematch: () => { if (lastVersus) H.versus(lastVersus); },
  setSquad: ids => { const L = G.level; if (!L || !L.squad) return; const p = L.squad.active(0).pos.clone(); const yaw = L.squad.active(0).yaw; L.squad.destroy(); L.spawnSquad(ids, p, yaw); },
  quality: q => applyQuality(q), tilt: on => setTilt(on),
};
function toTitle() { releaseLock(); setLevel(new Hub(), 'title'); G.mode = 'title'; show('title'); audio.music('title'); }
initUI(H);
// mouse look: clicking the game (or starting a mode from a menu) captures the pointer; losing it pauses
const inPlay = () => G.mode === 'hub' || G.mode === 'story' || G.mode === 'versus';
setLockCheck(() => inPlay() && !currentScreen() && !(G.level && G.level.cutscene));
onLockChange((on, self) => { if (!on && !self && inPlay() && !currentScreen() && !G.level?.done) show('pause'); });
for (const k of ['play', 'toHub', 'story', 'restart', 'versus', 'rematch', 'setSquad']) { const f = H[k]; H[k] = (...a) => { const r = f(...a); if (G.save.settings.touch !== 'on') requestLock(); return r; }; }
H.lock = requestLock;
toTitle();

// distance cull for background townsfolk (each figure is ~25 draw calls)
function cullFolk(cam) { for (const c of G.chars) if (c.friendly && !c.dead && c.rig) c.rig.root.visible = c.pos.distanceToSquared(cam.position) < 40 * 40; }

// ---------------- frame loop ----------------
let last = performance.now(), fpsAcc = 0, fpsN = 0, titleT = 0;
const fpsLog = [];
function frame(now) {
  requestAnimationFrame(frame);
  const realDt = (now - last) / 1000; let rdt = Math.min(0.05, realDt); last = now; G.rdt = rdt; G.rtime += rdt;
  fpsAcc += realDt; fpsN++; if (fpsAcc >= 0.5) { G.fps = fpsN / fpsAcc; fpsLog.push(G.fps); if (fpsLog.length > 240) fpsLog.shift(); fpsAcc = 0; fpsN = 0; }
  updateInput(rdt);
  // simulation time: hit-pause freezes, slow-mo scales
  let dt = rdt;
  if (G.hitstop > 0) { G.hitstop -= rdt; dt = 0; }
  if (G.slowT > 0) { G.slowT -= rdt; dt *= G.slowScale; if (G.slowT <= 0) G.slowScale = 1; }
  const L = G.level; let views;
  try {
    if (G.mode === 'title') {
      titleT += rdt; updateKit(rdt, G.rtime); if (L && L.updateFolk) L.updateFolk(rdt);
      views = flyover(titleT * 0.05, V3(0, 0, -20), 150, 55);
    } else if (L) {
      if (!G.paused && dt > 0) { G.dt = dt; G.time += dt; L.update(dt); }
      if (L.cutscene && L.updateCutscene) L.updateCutscene(rdt, NAV.confirm && !currentScreen());
      const cv = L.cutscene && L.cutsceneView ? L.cutsceneView() : null;
      views = cv ? fixedView(cv.pos, cv.look, 45) : L.views(rdt);
    }
    updateFx(G.paused ? 0 : rdt); if (!G.paused) updatePools(dt);
    if (audio.ready()) audio.updateAudio(rdt);
    G.mouseAim = mouseLocked(); G.aimYaw = camYaw(0);
    if (views) { G.cam = views[0].cam; cullFolk(views[0].cam); render(views); }
    updateUI(rdt);
  } catch (e) { console.error(e); G.lastError = String(e && e.stack || e); }
  G.stats.frames++;
}
requestAnimationFrame(frame);

// ---------------- test / debug hooks ----------------
window.BL = {
  G, H, show, hide, fpsLog, levelById,
  state: () => ({ mode: G.mode, screen: currentScreen(), fps: Math.round(G.fps), chars: G.chars.length, bricks: liveBricks(), pips: G.save.pips, calls: G.renderer.info.render.calls, tris: G.renderer.info.render.triangles, err: G.lastError || null, objective: G.level?.objective?.text || null }),
  smash: (n = 40) => { const c = G.players[0]?.char; if (!c) return; for (let i = 0; i < n; i++) spawnBricks(c.pos.clone().add(V3((Math.random() - .5) * 10, 2, (Math.random() - .5) * 10)), [0xe2483d, 0xffcf3a, 0x2f7fd8], 12, 7); },
};
