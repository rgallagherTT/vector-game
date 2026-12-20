// Shared level runner: players + squad, input -> ctrl, enemies, pickups, objectives, cutscenes, pips.
// Hub, story levels and versus all extend this.
import { THREE, G, V3, emit, on, clearBus, rnd, flatDist } from '../engine/core.js';
import { players as INPUT, keyPressed, setP2 } from '../engine/input.js';
import { clearWorld, world } from '../engine/physics.js';
import { kitBegin, kitClear, kitFinalize, updateKit, kit, collectible } from '../world/kit.js';
import { clearGates, updateGates, gates } from '../world/gates.js';
import { Squad } from '../heroes/squad.js';
import { enemyThink, updateTurrets, clearTurrets } from '../enemies/ai.js';
import { gearjawThink } from '../enemies/gearjaw.js';
import { titanThink } from '../enemies/titan.js';
import { updateProjectiles, clearProjectiles, hostile } from '../combat/combat.js';
import { updateCarried } from '../combat/powers.js';
import { updateCameras, camYaw, resetCams, camState } from '../camera/camera.js';
import { resetPools, spawnPips, pipHud } from '../engine/pools.js';
import { setSky, followSun } from '../engine/renderer.js';
import { writeSave } from '../save/save.js';
import { heroById } from '../data/heroes.js';
import * as audio from '../engine/audio.js';

export class Runner {
  constructor(opts = {}) {
    this.opts = opts; this.enemies = []; this.objectives = []; this.objIdx = 0; this.levelPips = 0; this.minikitsGot = new Set(); this.time = 0; this.cutscene = null; this.subs = [];
    this.coop = false; this.paused = false; this.done = false; this.dist = 11;
  }
  // ---- lifecycle ----
  begin() {
    G.chars.length = 0; clearWorld(); clearGates(); clearProjectiles(); clearTurrets(); resetPools(); kitBegin(G.scene);
    this.subs.push(on('pips', e => this.onPips(e)), on('heroDown', e => this.onHeroDown(e)), on('hitLanded', e => this.squad && this.squad.addMeter(0.025)), on('enemyDefeated', e => { if (this.squad) this.squad.addMeter(0.06); this.onEnemyDefeated && this.onEnemyDefeated(e); }));
  }
  finishBuild() { kitFinalize(); }
  spawnSquad(ids, pos, yaw = 0) {
    this.squad = new Squad(ids, pos); const p0 = this.squad.control(0, 0); p0.yaw = yaw; this.squad.members.forEach(m => { m.yaw = yaw; m.safePos.copy(m.pos); });
    G.players = [{ idx: 0, char: p0 }]; resetCams(yaw, pos);
    if (G.coop) this.joinP2();
    return p0;
  }
  joinP2() {
    if (!this.squad || G.players.length > 1) return; const i = this.squad.members.findIndex((m, k) => k !== this.squad.controlled.get(0)); if (i < 0) return;
    const c = this.squad.control(1, i); G.players.push({ idx: 1, char: c }); setP2(true); G.coop = true; audio.ui('ok'); emit('toast', { text: 'Player 2 joined!' });
  }
  leaveP2() { if (G.players.length < 2) return; const c = G.players[1].char; c.isPlayer = false; this.squad.controlled.delete(1); G.players.length = 1; setP2(false); G.coop = false; }
  dispose() {
    for (const u of this.subs) u(); this.subs = []; if (this.squad) this.squad.destroy(); for (const c of [...G.chars]) c.destroy(); G.chars.length = 0;
    clearProjectiles(); clearTurrets(); kitClear(); clearGates(); clearWorld(); G.players = []; emit('levelEnd', this);
  }
  // ---- events ----
  onPips(e) { G.save.pips += e.amount; this.levelPips += e.amount; writeSave(G.save); }
  onHeroDown(e) {
    if (G.mode === 'versus') return; const lose = Math.min(G.save.pips, Math.max(200, Math.floor(this.levelPips * 0.08)), 6000);
    if (lose > 0) { G.save.pips -= lose; this.levelPips = Math.max(0, this.levelPips - lose); spawnPips(e.c.pos, Math.floor(lose * 0.4), 7); emit('pipLoss', lose); }
  }
  // ---- per frame ----
  playerCtrl() {
    for (const s of G.players) {
      const c = s.char; if (!c) continue; const inp = INPUT[s.idx], k = c.ctrl, yaw = camYaw(s.idx);
      const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -Math.cos(yaw), rz = Math.sin(yaw);
      const lock = this.cutscene || this.paused || camState.cine;
      k.mx = lock ? 0 : fx * inp.my + rx * inp.mx; k.mz = lock ? 0 : fz * inp.my + rz * inp.mx;
      for (const a in inp.down) { k.down[a] = !lock && inp.down[a]; k.pressed[a] = !lock && inp.pressed[a]; k.hold[a] = lock ? 0 : inp.hold[a]; k.released[a] = inp.released[a]; }
    }
  }
  handleSwaps() {
    if (!this.squad || this.cutscene) return;
    for (const s of G.players) {
      const inp = INPUT[s.idx];
      if (inp.pressed.swapL || inp.pressed.swapR) { const c = this.squad.swap(s.idx, inp.pressed.swapR ? 1 : -1); if (c) s.char = c; }
      if (inp.pressed.team) this.squad.tryTeamUp(s.idx);
    }
    if (!G.coop && (keyPressed('KeyP') || keyPressed('NumpadEnter') || padStart(1))) this.joinP2();
  }
  updateWorld(dt) {
    this.time += dt;
    this.playerCtrl(); this.handleSwaps();
    if (this.squad) this.squad.update(dt);
    for (const c of G.chars) { if (c.brain === 'gearjaw') gearjawThink(c, dt); else if (c.brain === 'titan') titanThink(c, dt); else if (c.brain && !c.isPlayer) enemyThink(c, dt); else if (c.cpu) c.cpu(dt); }
    for (const c of [...G.chars]) { c.update(dt); }
    for (let i = G.chars.length - 1; i >= 0; i--) if (G.chars[i].gone) G.chars[i].destroy();
    this.enemies = this.enemies.filter(e => !e.removed);
    updateProjectiles(dt); updateCarried(); updateTurrets(dt); updateKit(dt, this.time);
    updateGates(dt, G.players.map(p => p.char).concat(this.squad ? this.squad.members.filter(m => !m.isPlayer) : []).filter(Boolean));
    this.pickups();
    // music intensity follows the fight
    const fight = G.players.some(p => p.char && p.char.combatT > 0) || this.enemies.some(e => !e.dead && G.players.some(p => p.char && p.char.pos.distanceTo(e.pos) < 14));
    this.fight = fight; audio.intensity(fight ? 0.9 : 0.25);
    const p0 = G.players[0] && G.players[0].char; if (p0) followSun(p0.pos);
  }
  pickups() {
    for (const d of kit.dyn) {
      if (!d.alive || !d.kind || (d.kind !== 'gold' && d.kind !== 'minikit')) continue;
      for (const s of G.players) { const c = s.char; if (!c || c.dead) continue; if (c.pos.distanceTo(d.pos) < 1.6 + c.radius) { collectible(d); this.onCollect(d, c); break; } }
    }
  }
  onCollect(d, c) {
    if (d.kind === 'gold') { if (!G.save.gold.includes(d.id)) G.save.gold.push(d.id); audio.gold(); emit('toast', { text: 'GOLD BRICK!', big: true, sub: `${G.save.gold.length} found` }); emit('goldBrick', d); if (d.onGet) d.onGet(d); }
    else if (d.kind === 'minikit') { this.minikitsGot.add(d.id); const key = this.levelId; G.save.minikits[key] = G.save.minikits[key] || []; if (!G.save.minikits[key].includes(d.id)) G.save.minikits[key].push(d.id); audio.ui('unlock'); emit('toast', { text: `Mini-kit ${G.save.minikits[key].length} / 10` }); }
    writeSave(G.save);
  }
  targets() { return G.players.map(s => ({ p: s.char.pos, hero: s.char, fight: this.fight })); }
  views(dt) { return updateCameras(dt, this.targets(), { dist: this.dist }); }
  // ---- objectives ----
  setObjectives(list) { this.objectives = list; this.objIdx = 0; this.enterObjective(); }
  get objective() { return this.objectives[this.objIdx]; }
  enterObjective() { const o = this.objective; if (!o) return; if (o.enter) o.enter(this); emit('objective', o); }
  nextObjective() { const o = this.objective; if (o && o.exit) o.exit(this); this.objIdx++; if (this.objIdx >= this.objectives.length) { this.complete && this.complete(); return; } this.enterObjective(); }
  updateObjectives(dt) {
    const o = this.objective; if (!o || this.cutscene) return; const p = G.players[0]?.char; if (!p) return;
    let done = false;
    if (o.type === 'reach') done = G.players.some(s => s.char && flatDist(s.char.pos, o.pos) < (o.r || 3) && Math.abs(s.char.pos.y - o.pos.y) < (o.ry || 4));
    else if (o.type === 'defeat') done = (o.group || []).every(e => e.dead && !e.downed);
    else if (o.type === 'gate') done = o.gate.open;
    else if (o.type === 'build') done = o.pile.done;
    else if (o.type === 'check') done = o.check(this);
    if (o.tick) o.tick(this, dt);
    if (done) this.nextObjective();
  }
  // ---- cutscenes: [{ who: Character|null, name, text }] ----
  playCutscene(lines, onEnd) { this.cutscene = { lines, i: 0, t: 0, onEnd }; emit('cutscene', this.cutscene); }
  updateCutscene(dt, confirm) {
    const cs = this.cutscene; if (!cs) return; cs.t += dt; const line = cs.lines[cs.i];
    if (line && line.who && line.anim && cs.t < 0.05) line.who.setAct(line.anim, 1.2);
    if ((confirm && cs.t > 0.25) || cs.t > (line ? 2.2 + line.text.length * 0.035 : 0)) { cs.i++; cs.t = 0; audio.ui('move'); if (cs.i >= cs.lines.length) { this.cutscene = null; emit('cutsceneEnd'); cs.onEnd && cs.onEnd(); } else emit('cutscene', cs); }
  }
  cutsceneView() {
    const cs = this.cutscene; const line = cs && cs.lines[cs.i]; const who = line && line.who; if (!who) return null;
    const f = who.forward(); const pos = who.pos.clone().add(V3(f.x * 5 + Math.cos(who.yaw) * 2.2, 2.4 + who.height * 0.3, f.z * 5 - Math.sin(who.yaw) * 2.2));
    return { pos, look: who.pos.clone().add(V3(0, who.height * 0.65, 0)) };
  }
}
function padStart(i) { const g = navigator.getGamepads ? navigator.getGamepads()[i] : null; if (!g) return false; const b = g.buttons[9]; const was = padStart.prev[i]; padStart.prev[i] = b && b.pressed; return b && b.pressed && !was; }
padStart.prev = {};
