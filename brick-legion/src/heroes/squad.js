// Squad of 3: instant swap, companion AI, team-up meter + ultimates.
import { THREE, G, V3, rnd, emit, on, flatDist, slowmo, hitstop, pick } from '../engine/core.js';
import { Character } from './character.js';
import { heroById } from '../data/heroes.js';
import { teamupFor } from '../data/teamups.js';
import { hitSphere, hostile, nearestHostile, fireProj } from '../combat/combat.js';
import { usePower } from '../combat/powers.js';
import { sparks, flash, ring, bolt, addShake, beam, dust } from '../engine/fx.js';
import { spawnBricks } from '../engine/pools.js';
import * as audio from '../engine/audio.js';

export class Squad {
  constructor(ids, pos) {
    this.members = ids.map((id, i) => new Character(heroById(id, G.save), { team: 'hero', pos: pos.clone().add(V3(i * 1.6 - 1.6, 0, -1)) }));
    this.members.forEach(m => m.squad = this);
    this.meter = 0; this.controlled = new Map(); // playerIdx -> member index
    this.ultT = 0;
  }
  control(pidx, i) {
    const prev = this.controlled.get(pidx); if (prev !== undefined) { this.members[prev].isPlayer = false; this.members[prev].pidx = undefined; }
    this.controlled.set(pidx, i); const m = this.members[i]; m.isPlayer = true; m.pidx = pidx; return m;
  }
  active(pidx = 0) { const i = this.controlled.get(pidx); return i === undefined ? null : this.members[i]; }
  swap(pidx, dir) {
    const cur = this.controlled.get(pidx); if (cur === undefined) return null; const taken = new Set([...this.controlled.entries()].filter(([p]) => p !== pidx).map(([, i]) => i));
    let n = cur; for (let k = 0; k < this.members.length; k++) { n = (n + dir + this.members.length) % this.members.length; if (!taken.has(n)) break; }
    if (n === cur) return this.members[cur];
    const a = this.members[cur], b = this.members[n];
    // swap feel: the new hero pops in exactly where you were (snappy, < 0.4 s), the old one takes the companion spot
    if (!b.dead && !a.dead) { const pa = a.pos.clone(), pb = b.pos.clone(), ya = a.yaw; if (flatDist(pa, pb) > 6) { b.pos.copy(pa).add(V3(0.1, 0, 0.1)); } b.yaw = ya; b.vel.copy(a.vel); b.fly = b.canFly() && a.fly; }
    const m = this.control(pidx, n); m.rig.squash = -0.5; ring(m.pos, 0xffffff, 1.8, 0.25); sparks(m.pos.clone().add(V3(0, 1, 0)), 0xffffff, 10, 4); audio.swap();
    emit('swap', { pidx, c: m }); return m;
  }
  setMember(i, id) {
    const old = this.members[i]; const pos = old.pos.clone(); const wasP = old.isPlayer, pidx = old.pidx; old.destroy();
    const c = new Character(heroById(id, G.save), { team: 'hero', pos }); c.squad = this; this.members[i] = c; if (wasP) { c.isPlayer = true; c.pidx = pidx; }
    return c;
  }
  addMeter(v) { const before = this.meter; this.meter = Math.min(1, this.meter + v); if (before < 1 && this.meter >= 1) { audio.ui('unlock'); emit('toast', { text: 'TEAM-UP READY! (T / RT)' }); } }
  update(dt) {
    for (const m of this.members) {
      if (m.isPlayer) continue;
      companionAI(m, this, dt);
    }
    if (this.ultT > 0) this.ultT -= dt;
  }
  tryTeamUp(pidx) {
    if (this.meter < 1 || this.ultT > 0) return false; const a = this.active(pidx); if (!a || a.dead) return false;
    let partner = null, bd = 7; for (const m of this.members) { if (m === a || m.dead) continue; const d = m.pos.distanceTo(a.pos); if (d < bd) { bd = d; partner = m; } }
    if (!partner) { emit('toast', { text: 'Get close to a squad mate for a Team-Up!' }); audio.ui('no'); return false; }
    this.meter = 0; this.ultT = 3; teamUp(a, partner); return true;
  }
  destroy() { for (const m of this.members) m.destroy(); }
  get list() { return this.members; }
}

// ---------------- companion AI: follow, help fight, never get in the way ----------------
export function companionAI(m, squad, dt) {
  const c = m.ctrl; c.pressed = {}; c.down = {}; c.hold = {};
  if (m.dead) return;
  const lead = squad.active(0) || squad.members[0]; if (!lead || lead === m) { c.mx = c.mz = 0; return; }
  const idx = squad.members.indexOf(m); const side = idx % 2 ? 1 : -1;
  m._think = (m._think || 0) - dt;
  const foe = (lead.combatT > 0 || m.combatT > 0) ? nearestHostile(lead, 12) : null;
  let tx, tz, dist;
  if (foe && !foe.def.boss || (foe && foe.def.boss && Math.random() < 0.5)) {
    tx = foe.pos.x; tz = foe.pos.z; dist = flatDist(m.pos, foe.pos);
    if (dist < 1.8) { tx = m.pos.x; tz = m.pos.z; m.yaw = Math.atan2(foe.pos.x - m.pos.x, foe.pos.z - m.pos.z); if (m._think <= 0) { c.pressed.light = true; m._think = rnd(0.25, 0.5); } }
    else if (dist < 10 && m._think <= 0 && Math.random() < 0.08) { c.pressed.p1 = true; m._think = 0.6; }
  } else {
    const back = lead.forward(); tx = lead.pos.x - back.x * 2.2 + Math.cos(lead.yaw) * 1.8 * side; tz = lead.pos.z - back.z * 2.2 - Math.sin(lead.yaw) * 1.8 * side; dist = Math.hypot(tx - m.pos.x, tz - m.pos.z);
  }
  const dx = tx - m.pos.x, dz = tz - m.pos.z, L = Math.hypot(dx, dz);
  if (L > 0.6) { const s = Math.min(1, L / 2.5); c.mx = dx / L * s; c.mz = dz / L * s; } else { c.mx = c.mz = 0; }
  // keep up: jump at walls, fly if lead flies, teleport if far away
  m.fly = m.canFly() && lead.fly; if (m.fly) { c.down.jump = lead.pos.y > m.pos.y + 1; }
  else if (m.wallHit && m.grounded && L > 1) c.pressed.jump = true;
  if (lead.pos.y > m.pos.y + 2.5 && m.grounded && L < 4) c.pressed.jump = true;
  if (m.pos.distanceTo(lead.pos) > 22 && !foe) { m.pos.copy(lead.pos).add(V3(side * 1.5, 0.3, -1.5)); m.vel.set(0, 0, 0); ring(m.pos, 0xffffff, 1.2, 0.3); }
  c.down.jump = c.down.jump || c.pressed.jump;
}

// ---------------- team-up ultimates ----------------
export function teamUp(a, b) {
  const T = teamupFor(a.def.id, b.def.id); const center = a.pos.clone().lerp(b.pos, 0.5); center.y = Math.min(a.pos.y, b.pos.y);
  emit('cinematic', { a, b, T, center, dur: 2.2 }); emit('toast', { text: `${T.name}!`, big: true, sub: T.line });
  slowmo(0.25, 0.9); a.setAct('pose', 1.2, 1.0); b.setAct('cheer', 1.2, 1.0); a.invuln = 2.5; b.invuln = 2.5;
  audio.charge(0.9); flash(center.clone().add(V3(0, 1.5, 0)), T.color, 6, 0.6, 2); ring(center, T.color, 4, 0.8);
  const R = 13; const col = T.color;
  const strike = (dmg, o = {}) => hitSphere(center.clone().add(V3(0, 1, 0)), R, dmg, a, { knock: 14, lift: 8, heavy: true, color: col, strength: true, explosive: true, ...o });
  const fx = {
    storm() { for (let i = 0; i < 14; i++) setTimeout(() => { const q = center.clone().add(V3(rnd(-R, R), 0, rnd(-R, R))); bolt(q.clone().add(V3(0, 20, 0)), q, col, 0.3); bolt(b.pos.clone().add(V3(0, 1.4, 0)), q, 0xffffff, 0.2); ring(q, col, 2, 0.3); audio.zap(); sparks(q, col, 10, 6); }, i * 60); setTimeout(() => strike(5, { stun: 2 }), 400); },
    rain() { for (let i = 0; i < 26; i++) setTimeout(() => { const q = center.clone().add(V3(rnd(-R, R), 0, rnd(-R, R))); fireProj(a, { kind: 'arrow', pos: q.clone().add(V3(rnd(-2, 2), 14, rnd(-2, 2))), dir: V3(0, -1, 0), speed: 40, dmg: 2, color: 0xffa040, explode: 2 }); }, i * 40); setTimeout(() => strike(3), 900); },
    shatter() { strike(1, { freeze: 3 }); for (let i = 0; i < 20; i++) spawnBricks(center.clone().add(V3(rnd(-6, 6), 0, rnd(-6, 6))), [0xbff4ff, 0xffffff], 1, 3); setTimeout(() => { ring(center, 0xffffff, R, 0.5); audio.boom(1.4); spawnBricks(center, [0xbff4ff, 0xffffff, 0x9fe6ff], 30, 12); strike(6, { freeze: 0 }); }, 800); },
    swarm() { for (let i = 0; i < 20; i++) setTimeout(() => fireProj(i % 2 ? a : b, { kind: 'missile', pos: (i % 2 ? a : b).pos.clone().add(V3(0, 2, 0)), dir: V3(rnd(-1, 1), 1, rnd(-1, 1)), speed: 16, dmg: 2, homing: 5, explode: 2.5, color: 0xffa040 }), i * 50); },
    webslam() { strike(1, { stun: 2, knock: 0, lift: 12 }); for (const e of G.chars) if (hostile(a, e) && e.pos.distanceTo(center) < R) bolt(b.pos.clone().add(V3(0, 1.4, 0)), e.pos.clone().add(V3(0, 1, 0)), 0xfff7c0, 0.6); setTimeout(() => { strike(5, { knock: 6 }); audio.boom(1.2); }, 700); },
    portalstorm() { for (let i = 0; i < 10; i++) setTimeout(() => { const q = center.clone().add(V3(rnd(-R, R), rnd(2, 6), rnd(-R, R))); ring(q, col, 2.5, 0.6); flash(q, col, 3, 0.4); spawnBricks(q, [0xffb84a, 0xffd27a, 0xffffff], 6, 6); audio.release(1.2); }, i * 90); setTimeout(() => strike(5), 900); },
    tornado() { for (let i = 0; i < 30; i++) setTimeout(() => { const ang = i * 0.6, r = 2 + i * 0.25; const q = center.clone().add(V3(Math.cos(ang) * r, 0, Math.sin(ang) * r)); dust(q, 3); sparks(q.clone().add(V3(0, rnd(0, 6), 0)), col, 4, 4, { g: -4 }); if (i % 4 == 0) bolt(q.clone().add(V3(0, 10, 0)), q, col); }, i * 35); setTimeout(() => strike(5, { lift: 16 }), 600); },
    giantsmash() { a.setSize('giant', 6); setTimeout(() => { ring(center, col, R, 0.6); dust(center, 20); audio.boom(1.6); addShake(1); strike(6); }, 500); },
    ambush() { a.cloak = 3; b.cloak = 3; for (const e of G.chars) if (hostile(a, e) && e.pos.distanceTo(center) < R) setTimeout(() => { if (!e.dead) { flash(e.pos.clone().add(V3(0, 1, 0)), col, 2, 0.2); } }, rnd(100, 700)); setTimeout(() => strike(6, { stun: 2 }), 800); },
    catapult() { b.vel.y = 22; b.grounded = false; b.pendingSlam = () => { ring(b.pos, col, R, 0.6); audio.boom(1.5); addShake(0.9); hitSphere(b.pos.clone().add(V3(0, 1, 0)), R, 7, b, { knock: 16, lift: 10, heavy: true, color: col, strength: true, explosive: true }); }; },
    thornfield() { for (let i = 0; i < 24; i++) { const ang = i / 24 * 6.28, r = rnd(3, R); spawnBricks(center.clone().add(V3(Math.cos(ang) * r, 0, Math.sin(ang) * r)), [0x9fe6ff, 0x5e8f2e, 0xffffff], 2, 6); } strike(5, { root: 3, freeze: 2 }); },
    solar() { for (let i = 0; i < 8; i++) setTimeout(() => { const q = center.clone().add(V3(rnd(-R, R), 0, rnd(-R, R))); beam(q.clone().add(V3(0, 25, 0)), q, 0xffd060, 1.2, 0.4); bolt(q.clone().add(V3(0, 20, 0)), q, col); ring(q, 0xffd060, 3, 0.4); audio.zap(); }, i * 80); setTimeout(() => strike(6), 700); },
    nova() { setTimeout(() => { flash(center.clone().add(V3(0, 1, 0)), col, R, 0.5, 3); ring(center, col, R, 0.6); ring(center, 0xffffff, R * 0.6, 0.4); sparks(center.clone().add(V3(0, 1, 0)), col, 60, 18, { g: 0 }); audio.boom(1.5); addShake(0.8); strike(5); }, 450); },
    chaos() { const other = a.def.id === 'jinx' ? b : a; usePower(other, 'p1'); usePower(other, 'p2'); setTimeout(() => { for (let i = 0; i < 12; i++) spawnBricks(center.clone().add(V3(rnd(-R, R), 4, rnd(-R, R))), [0xff5ad0, 0x7aff5a, 0xffd23a, 0x3ad0ff], 3, 6); strike(5, { stun: 1.5 }); audio.squeak(); }, 600); },
  };
  (fx[T.fx] || fx.nova)();
  emit('teamup', { a, b, T });
}
