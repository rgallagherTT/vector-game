// Titans: the Chapter 2-6 bosses. One brain drives all of them; each def in data/enemies.js picks its move pool.
// Three phases (at 2/3 and 1/3 HP):
//   1 open       -> just hit it
//   2 shield dome -> use the arena gate (gen.gates[0]) to drop the shield for a few seconds
//   3 armour      -> use BOTH arena gates of gen.gates[1] to drop it
// Moves: slam (ground ring), volley (lobbed orbs), charge (dash), summon (minions), gust (push), teleport, unbuild (eat arena tiles).
import { THREE, G, V3, rnd, emit, flatDist, angDiff, hitstop } from '../engine/core.js';
import { spawnEnemy } from './ai.js';
import { fireProj, damage } from '../combat/combat.js';
import { sparks, flash, ring, addShake, dust, bolt } from '../engine/fx.js';
import { spawnBricks } from '../engine/pools.js';
import * as audio from '../engine/audio.js';

export function spawnTitan(type, pos, hooks = {}) {
  const c = spawnEnemy(type, pos, { aggro: 80 }); const d = c.def;
  const s = c.rig.baseScale; c.radius = c.baseRadius = 0.5 * s; c.height = c.baseHeight = 1.95 * s;
  c.maxHp = c.hp = d.hp; c.bossPhase = 1; c.brain = 'titan'; c.speed = d.speed; c.atkT = 2.5; c.hooks = hooks; c.minions = [];
  const glow = new THREE.Color(d.fx).multiplyScalar(1.5);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.55, 24, 16), new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  dome.position.y = 1.0; dome.visible = false; c.rig.root.add(dome); c.dome = dome;
  c.armor = () => {
    if (c.bossPhase === 1 || c.shieldDown > 0) return true;
    emit('hint', { text: c.bossPhase === 2 ? 'The shield is up! Use the glowing gate in the arena to drop it' : 'Armoured! Use BOTH arena gates to break it open' }); return false;
  };
  c.dropShield = (t = 7) => { if (c.bossPhase === 1) return; c.shieldDown = t; c.stun = 2.5; audio.zap(); audio.boom(0.9); ring(c.pos, d.fx, 7, 0.5); flash(c.pos.clone().add(V3(0, 3, 0)), d.fx, 4, 0.3); emit('toast', { text: 'Shield down! Hit it now!' }); };
  return c;
}

export function titanThink(c, dt) {
  const k = c.ctrl; k.pressed = {}; k.down = {}; k.mx = 0; k.mz = 0; const d = c.def;
  c.dome.visible = !c.dead && c.bossPhase > 1 && !(c.shieldDown > 0);
  if (c.dome.visible) { c.dome.material.opacity = 0.16 + Math.sin(G.time * 6) * 0.06; c.dome.rotation.y += dt; }
  if (c.dead) return;
  if (c.vuln > 0) { c.vuln -= dt; if (Math.random() < dt * 12) sparks(c.pos.clone().add(V3(Math.cos(G.time * 6) * 1.2, c.height + 0.3, Math.sin(G.time * 6) * 1.2)), 0xffe14b, 1, 0.5, { g: 0 }); }
  // keep the titan on the arena
  if (Math.hypot(c.pos.x, c.pos.z) > 13.5 && !(c.charging > 0)) { const L = Math.hypot(c.pos.x, c.pos.z); c.vel.x -= c.pos.x / L * dt * 30; c.vel.z -= c.pos.z / L * dt * 30; }
  if (c.shieldDown > 0) { c.shieldDown -= dt; if (c.shieldDown <= 0) { ring(c.pos, d.fx, 6, 0.4); audio.charge(0.4); c.hooks.shieldUp && c.hooks.shieldUp(c); } }
  // phase transitions (checked even while stunned, so a stun-lock can't skip a phase)
  const ph = c.hp <= c.maxHp / 3 ? 3 : c.hp <= c.maxHp * 2 / 3 ? 2 : 1;
  if (ph > c.bossPhase) { c.bossPhase = ph; c.shieldDown = 0; c.stun = 1.6; c.charging = 0; audio.boom(1.4); addShake(0.8); hitstop(90); ring(c.pos, d.fx, 10, 0.6); spawnBricks(c.pos.clone().add(V3(0, 3, 0)), [d.colors.a, d.colors.c], 16, 8); c.setAct('raise', 1.2, 1.2); emit('bossPhase', { c, phase: ph }); return; }
  if (c.stun > 0 || c.freeze > 0) return;
  let t = null, bd = 90; for (const h of G.chars) { if (h.team !== 'hero' || h.dead) continue; const dd = h.pos.distanceTo(c.pos); if (dd < bd) { bd = dd; t = h; } }
  if (!t) return;
  const dist = flatDist(c.pos, t.pos), ty = Math.atan2(t.pos.x - c.pos.x, t.pos.z - c.pos.z);
  if (c.charging > 0) return chargeTick(c, dt);
  c.yaw += angDiff(c.yaw, ty) * Math.min(1, dt * 2); c.actLock = Math.max(c.actLock, 0.02);
  if (c.busy > 0) { c.busy -= dt; return; }
  c.speed = d.speed * (1 + (c.bossPhase - 1) * 0.15);
  if (dist > 4.5) { const L = dist || 1; k.mx = (t.pos.x - c.pos.x) / L * 0.75; k.mz = (t.pos.z - c.pos.z) / L * 0.75; }
  c.atkT -= dt; if (c.atkT > 0) return;
  const pool = d.moves.filter(m => (m !== 'summon' || c.bossPhase > 1) && (m !== 'unbuild' || c.bossPhase > 1));
  let mv = dist < 6.5 && Math.random() < 0.55 ? 'slam' : pool[Math.floor(Math.random() * pool.length)];
  if (mv === 'summon' && c.minions.filter(m => !m.dead).length >= 3) mv = 'volley';
  MOVES[mv](c, t);
  c.atkT = (c.bossPhase === 1 ? rnd(2.2, 3) : c.bossPhase === 2 ? rnd(1.8, 2.5) : rnd(1.4, 2)) * (d.id === 'unmakerBoss' ? 0.85 : 1);
}

const heroesNear = (p, r, yTol = 1.6) => G.chars.filter(h => h.team === 'hero' && !h.dead && flatDist(h.pos, p) < r && h.pos.y < p.y + yTol);
const MOVES = {
  slam(c) {
    c.setAct('slam', 1.0, 1.0); c.busy = 1.1; audio.charge(0.5); ring(c.pos, c.def.fx, 7.5, 0.7, 1.4);
    setTimeout(() => { if (c.dead) return; const p = c.pos.clone(); ring(p, c.def.fx, 9, 0.6); ring(p, 0xffffff, 6, 0.4); dust(p, 24); audio.boom(1.3); addShake(0.75); hitstop(70);
      spawnBricks(p, [c.def.colors.a, c.def.colors.b], 8, 7);
      for (const h of heroesNear(p, 7.5)) damage(h, 1, c, { knock: 13, lift: 7, heavy: true, color: c.def.fx, freeze: c.def.freeze ? 1.2 : 0 }); }, 650);
  },
  volley(c, t) {
    c.setAct('throw', 1.0, 1.0); c.busy = 1.0; audio.charge(0.7); const n = 3 + c.bossPhase * 2;
    for (let i = 0; i < n; i++) setTimeout(() => { if (c.dead) return;
      const from = c.pos.clone().add(V3(0, c.height * 0.8, 0)); const tgt = t.pos.clone().add(V3(rnd(-3, 3), 0.8, rnd(-3, 3)));
      fireProj(c, { kind: 'orb', pos: from, dir: tgt.sub(from), speed: 15, dmg: 1, color: c.def.fx, size: 0.55, life: 3, knock: 6, freeze: c.def.freeze ? 1.5 : 0 }); audio.whoosh(0.2, 1.4);
    }, 300 + i * 140);
  },
  charge(c, t) {
    c.setAct('pose', 0.7, 0.7); c.busy = 0; c.charging = 1.5; c.chargeT = 0; c.chargeYaw = Math.atan2(t.pos.x - c.pos.x, t.pos.z - c.pos.z); c.chargeHit = new Set(); audio.charge(0.9);
    const f = V3(Math.sin(c.chargeYaw), 0, Math.cos(c.chargeYaw)); for (let i = 1; i < 6; i++) ring(c.pos.clone().addScaledVector(f, i * 3), c.def.fx, 1.6, 0.7, 1.1);
  },
  gust(c) {
    c.setAct('cast', 1.0, 1.0); c.busy = 1.0; audio.whoosh(1, 0.6); ring(c.pos, 0xffffff, 12, 0.6);
    setTimeout(() => { if (c.dead) return; for (const h of heroesNear(c.pos, 16, 6)) { const dx = h.pos.x - c.pos.x, dz = h.pos.z - c.pos.z, L = Math.hypot(dx, dz) || 1; h.vel.x += dx / L * 16; h.vel.z += dz / L * 16; h.vel.y += 5; sparks(h.pos.clone().add(V3(0, 1, 0)), 0xffffff, 6, 4); } dust(c.pos, 30); addShake(0.4); }, 500);
  },
  summon(c) {
    c.setAct('raise', 1.2, 1.2); c.busy = 1.2; audio.charge(0.6); const L = G.level;
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + rnd(0, 1); const p = c.pos.clone().add(V3(Math.cos(a) * 5, 0, Math.sin(a) * 5));
      setTimeout(() => { if (c.dead || !L || L !== G.level) return; ring(p, c.def.fx, 2, 0.5); sparks(p, c.def.fx, 14, 5); const e = spawnEnemy(i === 2 && c.bossPhase === 3 ? 'brute' : 'trooper', p); L.enemies.push(e); c.minions.push(e); }, 500 + i * 200); }
  },
  teleport(c, t) {
    c.busy = 0.6; flash(c.pos.clone().add(V3(0, 3, 0)), c.def.fx, 4, 0.3); sparks(c.pos.clone().add(V3(0, 3, 0)), c.def.fx, 30, 8); audio.zap();
    const a = rnd(0, Math.PI * 2), r = rnd(7, 11); const np = V3(t.pos.x + Math.cos(a) * r, c.pos.y, t.pos.z + Math.sin(a) * r);
    if (Math.hypot(np.x, np.z) > 15) np.multiplyScalar(15 / Math.hypot(np.x, np.z)).setY(c.pos.y);
    c.pos.copy(np); c.vel.set(0, 0, 0); flash(c.pos.clone().add(V3(0, 3, 0)), c.def.fx, 4, 0.3); ring(c.pos, c.def.fx, 5, 0.4);
  },
  unbuild(c) {
    c.setAct('cast', 1.2, 1.2); c.busy = 1.2; audio.charge(1); if (c.hooks.unbuild) c.hooks.unbuild(c); bolt(c.handPos(), c.pos.clone().add(V3(rnd(-12, 12), 0, rnd(-12, 12))), c.def.fx, 0.4);
  },
};
function chargeTick(c, dt) {
  c.chargeT += dt; const k = c.ctrl; if (c.chargeT < 0.6) { c.yaw = c.chargeYaw; return; }
  c.speed = 15; k.mx = Math.sin(c.chargeYaw); k.mz = Math.cos(c.chargeYaw); c.yaw = c.chargeYaw; c.actLock = 0.05;
  if (Math.random() < 0.6) dust(c.pos, 3);
  for (const h of heroesNear(c.pos, c.radius + 1.4, 3)) { if (c.chargeHit.has(h)) continue; c.chargeHit.add(h); damage(h, 1, c, { knock: 16, lift: 6, heavy: true, color: c.def.fx }); addShake(0.4); hitstop(50); }
  c.charging -= dt; if (c.charging <= 0 || (c.chargeT > 0.9 && Math.hypot(c.pos.x, c.pos.z) > 12.5) || c.wallHit) { c.charging = 0; c.speed = c.def.speed; c.vel.x *= 0.2; c.vel.z *= 0.2; c.busy = 0; c.stun = 1.8; c.vuln = 2.2; ring(c.pos, c.def.fx, 4, 0.4); audio.boom(0.7); emit('toast', { text: 'Dizzy! Double damage!' }); }
}
