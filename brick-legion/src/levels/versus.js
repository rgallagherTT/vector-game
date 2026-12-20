// Arena Versus: 1v1 / 2v2, local players + CPU (easy/medium/hard), health bars, ring-outs, best of 3,
// three arenas that crumble into bricks as you fight.
import { THREE, G, V3, rnd, pick, emit, on, flatDist, angDiff, clamp } from '../engine/core.js';
import { Runner } from './runner.js';
import { block, piece, prop, kitRoot, kit } from '../world/kit.js';
import { Character } from '../heroes/character.js';
import { heroById } from '../data/heroes.js';
import { world } from '../engine/physics.js';
import { setSky } from '../engine/renderer.js';
import { fixedView, resetCams } from '../camera/camera.js';
import { players as INPUT } from '../engine/input.js';
import { hostile } from '../combat/combat.js';
import { usePower } from '../combat/powers.js';
import { plastic } from '../figures/materials.js';
import { ring, sparks } from '../engine/fx.js';
import * as audio from '../engine/audio.js';

export const ARENAS = [
  { id: 'rooftop', name: 'Rooftop', sky: [0xffb88a, 0xffd8b0], tiles: { w: 7, d: 7, s: 4 }, color: [0xd07a5a, 0xe08a6a], base: 0x3a3a48, props: ['crate', 'bin', 'console'] },
  { id: 'harbour', name: 'Harbour Platform', sky: [0x8fd0ff, 0xc8e8ff], tiles: { w: 9, d: 5, s: 4 }, color: [0xa07a50, 0xb58a5a], base: 0x2a86c8, props: ['crate', 'barrel', 'tnt'] },
  { id: 'reactor', name: 'Lab Reactor', sky: [0x4a5a7a, 0x6a7a9a], tiles: { w: 7, d: 7, s: 4, round: true }, color: [0xc8ccd2, 0xb0b8c2], base: 0x1a2030, props: ['tank', 'console', 'tnt'] },
];
const DIFF = { easy: { react: 0.55, aggr: 0.35, power: 0.15, block: 0.0, edge: 0.6 }, medium: { react: 0.3, aggr: 0.6, power: 0.35, block: 0.2, edge: 0.85 }, hard: { react: 0.12, aggr: 0.9, power: 0.6, block: 0.45, edge: 1 } };

export class Versus extends Runner {
  // cfg: { arena, fighters: [{ id, team: 'A'|'B', cpu: false|'easy'|'medium'|'hard', pidx }] }
  constructor(cfg) { super(); this.cfg = cfg; this.levelId = 'versus'; this.score = { A: 0, B: 0 }; this.round = 0; this.state = 'intro'; this.stateT = 0; }
  build() {
    this.begin(); G.mode = 'versus'; G.dmgScale = 9; const A = ARENAS.find(a => a.id === this.cfg.arena) || ARENAS[0]; this.arena = A;
    setSky(A.sky[0], A.sky[1], 60, 200, 2.6, 1.1); world.groundY = null; world.killY = -12;
    const base = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), plastic(A.base, { rough: 0.2 })); base.rotation.x = -Math.PI / 2; base.position.y = -14; kitRoot().add(base);
    this.buildTiles(); this.finishBuild();
    this.fighters = this.cfg.fighters.map((f, i) => {
      const c = new Character(heroById(f.id, G.save), { team: f.team, versus: true, pos: this.spawnPos(f.team, i) }); c.cpuLevel = f.cpu; c.name = heroById(f.id, G.save).name; c.yaw = f.team === 'A' ? Math.PI : 0;
      if (f.cpu) c.cpu = (dt) => cpuThink(c, dt, DIFF[f.cpu] || DIFF.medium, this); else { c.isPlayer = true; c.pidx = f.pidx ?? 0; }
      c.respawn = () => { }; // no respawn inside a round
      return c;
    });
    G.players = this.fighters.filter(c => c.isPlayer).map(c => ({ idx: c.pidx, char: c }));
    if (!G.players.length) G.players = [];
    audio.music('versus'); this.newRound();
  }
  buildTiles() {
    const A = this.arena, T = A.tiles; this.tiles = [];
    for (let i = 0; i < T.w; i++) for (let k = 0; k < T.d; k++) {
      const x = (i - (T.w - 1) / 2) * T.s, z = (k - (T.d - 1) / 2) * T.s; if (T.round && Math.hypot(x, z) > T.w * T.s / 2) continue;
      const t = piece(x, -1.5, z, T.s - 0.08, 1.5, T.s - 0.08, A.color[(i + k) % 2]); t.hp = 10; t.x = x; t.z = z; t.edge = Math.max(Math.abs(x), Math.abs(z)); this.tiles.push(t);
    }
    if (A.id === 'reactor') { this.core = piece(0, 0, 0, 2.4, 6, 2.4, 0x3ad0ff, { mat: new THREE.MeshPhysicalMaterial({ color: 0x3ad0ff, emissive: 0x1a8aff, emissiveIntensity: 1.2, roughness: 0.2, clearcoat: 1 }) }); }
    for (let i = 0; i < 5; i++) prop(pick(A.props), rnd(-T.w, T.w), 0, rnd(-T.d, T.d), rnd(0, 3));
    this.subs.push(on('areaHit', ({ center, radius, o }) => { for (const t of this.tiles) if (t.alive && Math.hypot(t.x - center.x, t.z - center.z) < radius + 1.5 && center.y < 2) { t.hp -= o.heavy ? 3 : 1; if (t.hp <= 0) this.dropTile(t); else t.mesh.position.y = -0.75 - (10 - t.hp) * 0.01; } }));
    this.subs.push(on('ringOut', c => { emit('toast', { text: 'RING OUT!', big: true }); audio.boom(1); }));
  }
  dropTile(t) { if (!t.alive) return; t.remove(true); }
  spawnPos(team, i) { const T = this.arena.tiles; const side = team === 'A' ? 1 : -1; const n = this.cfg.fighters.filter(f => f.team === team).indexOf(this.cfg.fighters[i]); return V3((n - 0.5) * 3 * (this.cfg.fighters.length > 2 ? 1 : 0), 0.2, side * T.d * T.s * 0.28); }
  newRound() {
    this.round++; this.state = 'intro'; this.stateT = 2.2; G.chars.forEach(c => { if (c.cpu === undefined && !this.fighters.includes(c)) return; });
    // restore tiles each round
    for (const t of this.tiles) { if (!t.alive) t.show(); t.hp = 10; t.mesh.position.y = -0.75; }
    this.fighters.forEach((c, i) => { c.pos.copy(this.spawnPos(c.team, i)); c.vel.set(0, 0, 0); c.hp = c.maxHp; c.dead = false; c.fly = false; c.speedMode = false; c.store = 0; c.stun = c.freeze = c.rootT = 0; c.invuln = 2.2; c.rig.hidden = false; c.rig.root.visible = true; c.yaw = c.team === 'A' ? Math.PI : 0; c.setSize('normal'); c.sizeMul = 1; });
    emit('toast', { text: `ROUND ${this.round}`, big: true, sub: 'Ready...' }); audio.ui('ok'); this.crumbleT = 50;
  }
  update(dt) {
    this.stateT -= dt;
    if (this.state === 'intro') { this.playerCtrl(); for (const s of G.players) { s.char.ctrl.mx = s.char.ctrl.mz = 0; s.char.ctrl.pressed = {}; } this.fighters.forEach(c => { c.update(dt); }); if (this.stateT <= 0) { this.state = 'fight'; emit('toast', { text: 'BRICK!', big: true }); audio.boom(0.7); } emit('versusHud', this.hud()); return; }
    if (this.state === 'end') { this.fighters.forEach(c => { c.ctrl.mx = c.ctrl.mz = 0; c.ctrl.pressed = {}; c.update(dt); }); if (this.stateT <= 0) { if (this.matchOver) { emit('versusResult', { winner: this.matchWinner, score: this.score, fighters: this.fighters }); this.state = 'done'; } else this.newRound(); } emit('versusHud', this.hud()); this.updateWorldLite(dt); return; }
    if (this.state === 'done') { this.updateWorldLite(dt); return; }
    this.updateWorld(dt);
    // sudden-death crumble: the arena eats itself from the edges
    this.crumbleT -= dt; if (this.crumbleT <= 0) { this.crumbleT = 4; const alive = this.tiles.filter(t => t.alive).sort((a, b) => b.edge - a.edge); if (alive.length > 6) { const t = alive[Math.floor(rnd(0, Math.min(4, alive.length)))]; t.mesh.position.y = -0.9; sparks(t.mesh.position, 0xffffff, 6, 3); setTimeout(() => this.dropTile(t), 900); } }
    const teamsAlive = { A: this.fighters.some(c => c.team === 'A' && !c.dead), B: this.fighters.some(c => c.team === 'B' && !c.dead) };
    if (!teamsAlive.A || !teamsAlive.B) {
      const w = teamsAlive.A ? 'A' : teamsAlive.B ? 'B' : null; if (w) this.score[w]++;
      emit('toast', { text: w ? `${this.teamName(w)} WINS THE ROUND!` : 'DRAW!', big: true, sub: `${this.score.A} - ${this.score.B}` }); audio.gold();
      this.fighters.filter(c => !c.dead && c.team === w).forEach(c => c.setAct('cheer', 2));
      this.state = 'end'; this.stateT = 3; if (this.score.A >= 2 || this.score.B >= 2) { this.matchOver = true; this.matchWinner = this.score.A >= 2 ? 'A' : 'B'; }
    }
    emit('versusHud', this.hud());
  }
  updateWorldLite(dt) { this.time += dt; }
  teamName(t) { const f = this.fighters.filter(c => c.team === t); return f.length === 1 ? f[0].name : t === 'A' ? 'TEAM ORANGE' : 'TEAM TEAL'; }
  hud() { return { fighters: this.fighters.map(c => ({ name: c.name, hp: Math.max(0, c.hp), max: c.maxHp, team: c.team, cpu: c.cpuLevel, dead: c.dead })), score: this.score, round: this.round }; }
  views(dt) {
    const alive = this.fighters.filter(c => !c.dead); const list = alive.length ? alive : this.fighters; const ctr = V3(); list.forEach(c => ctr.add(c.pos)); ctr.divideScalar(list.length);
    let spread = 0; list.forEach(c => { spread = Math.max(spread, c.pos.distanceTo(ctr)); }); this.camD = this.camD || 18; this.camD += (clamp(14 + spread * 1.3, 16, 34) - this.camD) * Math.min(1, dt * 2);
    this.camC = this.camC || ctr.clone(); this.camC.lerp(ctr, Math.min(1, dt * 3)); const c = this.camC;
    return fixedView(V3(c.x, c.y + this.camD * 0.62, c.z + this.camD * 0.85), V3(c.x, c.y + 0.8, c.z), 50);
  }
}

// ---------------- CPU fighter brain ----------------
function cpuThink(c, dt, D, vs) {
  const k = c.ctrl; k.pressed = {}; k.down = {}; k.hold = {};
  if (c.dead || vs.state !== 'fight') { k.mx = k.mz = 0; return; }
  c._react = (c._react || 0) - dt; if (c._react > 0) return; c._react = D.react * rnd(0.6, 1.2);
  let foe = null, bd = 1e9; for (const e of G.chars) { if (!hostile(c, e) || !vs.fighters.includes(e)) continue; const d = e.pos.distanceTo(c.pos); if (d < bd) { bd = d; foe = e; } }
  if (!foe) { k.mx = k.mz = 0; return; }
  // edge awareness: steer back toward the middle if near the rim or a missing tile ahead
  const T = vs.arena.tiles, half = T.w * T.s / 2 - 2; const toC = V3(-c.pos.x, 0, -c.pos.z); const nearEdge = Math.abs(c.pos.x) > half * 0.85 || Math.abs(c.pos.z) > (T.d * T.s / 2 - 2) * 0.85;
  const dx = foe.pos.x - c.pos.x, dz = foe.pos.z - c.pos.z, d = Math.hypot(dx, dz) || 1;
  let mx = dx / d, mz = dz / d;
  if (nearEdge && Math.random() < D.edge) { const L = toC.length() || 1; mx = toC.x / L; mz = toC.z / L; }
  if (c.pos.y < -0.5 && Math.random() < D.edge) { const L = toC.length() || 1; mx = toC.x / L; mz = toC.z / L; k.pressed.jump = true; k.down.jump = true; if (c.canFly()) { usePower(c, 'trav'); } }
  if (d < 1.8) { mx *= 0.2; mz *= 0.2; if (Math.random() < D.aggr) k.pressed.light = true; else if (Math.random() < 0.3) k.pressed.heavy = true; }
  else if (d < 12 && Math.random() < D.power) k.pressed[Math.random() < 0.6 ? 'p1' : 'p2'] = true;
  if (foe.actLock > 0.1 && d < 3 && Math.random() < D.block) { k.pressed.jump = true; mx = -mx; mz = -mz; }
  if (Math.random() < 0.05) k.pressed.jump = true;
  k.mx = mx; k.mz = mz; k.down.jump = k.pressed.jump;
}
