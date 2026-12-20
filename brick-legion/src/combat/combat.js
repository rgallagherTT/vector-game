// Damage, hit feedback (hit-pause, shake, sparks, squash, sound), area hits, auto-aim and projectiles.
import { THREE, G, V3, rnd, clamp, emit, on, hitstop, flatDist } from '../engine/core.js';
import { sparks, flash, ring, addShake, bolt, dust } from '../engine/fx.js';
import { hitProps, nearestProp, breakProp } from '../world/kit.js';
import { raycast } from '../engine/physics.js';
import * as audio from '../engine/audio.js';

export const hostile = (a, b) => a !== b && !b.dead && a.team !== b.team && !b.friendly && !a.friendly;
export function hasTag(c, tag) {
  if (G.level && G.level.freeplayAll && c.isPlayer && tag !== 'STRENGTH') { /* free play: squad covers tags normally */ }
  const d = c.def; if (!d.tags || !d.tags.includes(tag)) return false;
  if (tag === 'STRENGTH' && d.strengthLite) return false;
  return true;
}

// opts: knock (number, along from->target), lift, stun, freeze, burn, root, strength, explosive, color, pos, heavy, silent
export function damage(t, amount, from, o = {}) {
  if (!t || t.dead || t.invuln > 0) return false;
  if (t.isPlayer && G.save && G.save.cheats && G.save.cheats.invincible && G.mode !== 'versus') { t.rig.squash = 0.3; return false; }
  const hp = (o.pos || t.pos).clone(); hp.y = t.pos.y + t.height * 0.6;
  // shield brutes: frontal hits bounce unless STRENGTH or explosive
  if (t.def.shield && t.shieldUp && from && !(o.strength || o.explosive)) {
    const fx = Math.sin(t.yaw), fz = Math.cos(t.yaw), dx = from.pos.x - t.pos.x, dz = from.pos.z - t.pos.z;
    if (fx * dx + fz * dz > 0) { sparks(hp, 0xffffff, 10, 6); audio.clack(2, 0.6); audio.blast(0.6); t.rig.squash = 0.15; if (from.isPlayer) emit('hint', { tag: 'STRENGTH', text: 'Hit Shield Brutes from behind, or with STRENGTH' }); if (from.vel) { const k = V3(-dx, 0, -dz).normalize().multiplyScalar(6); from.vel.x += k.x; from.vel.z += k.z; } return false; }
  }
  if (t.armor && !t.armor(o, from)) { sparks(hp, 0xffffff, 8, 5); audio.clack(2, 0.5); t.rig.squash = 0.08; return false; }
  if (t.rune > 0) { sparks(hp, 0x5fff9a, 10, 5); audio.blast(1.4); return false; }
  let dmg = amount * (from && from.dmgMul ? from.dmgMul : 1);
  if (G.mode === 'versus') dmg *= G.dmgScale; if (t.dense) dmg *= 0.5; if (t.vuln > 0) { dmg *= 2; sparks(hp, 0xffe14b, 10, 7); }
  if (t.def.id === 'prowl' || t.store !== undefined) t.store = Math.min(20, (t.store || 0) + dmg);
  t.hp -= dmg; t.hurtT = 0.35; t.lastHitBy = from; t.combatT = 4;
  if (from) { from.combatT = 4; if (from.isPlayer || from.owner?.isPlayer) emit('hitLanded', { from, t, dmg }); }
  // knockback
  const dir = from ? V3(t.pos.x - from.pos.x, 0, t.pos.z - from.pos.z) : V3(rnd(-1, 1), 0, rnd(-1, 1)); if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1); dir.normalize();
  const kb = (o.knock ?? 5) * (t.def.boss ? 0.1 : t.def.body === 'big' ? 0.5 : 1) * (G.mode === 'versus' ? 1 + (1 - clamp(t.hp / t.maxHp, 0, 1)) * 1.2 : 1);
  t.vel.x += dir.x * kb; t.vel.z += dir.z * kb; if (o.lift || kb > 7) t.vel.y = Math.max(t.vel.y, (o.lift || 0) + kb * 0.45);
  if (o.stun) t.stun = Math.max(t.stun, o.stun); if (o.freeze) t.freeze = Math.max(t.freeze, o.freeze); if (o.burn) t.burn = 2; if (o.root) t.rootT = Math.max(t.rootT, o.root);
  t.rig.squash = o.heavy ? 0.55 : 0.32; t.act = 'hurt'; t.actT = 0; t.actDur = 0.3; t.actLock = Math.max(t.actLock, 0.18);
  // feedback
  const col = o.color ?? 0xffe08a;
  sparks(hp, col, o.heavy ? 22 : 12, o.heavy ? 9 : 6); flash(hp, col, o.heavy ? 2.6 : 1.6, 0.12, 2.2);
  if (!o.silent) audio.punch(o.heavy ? 1.3 : 0.8);
  hitstop(o.heavy ? 90 : 60); addShake(o.heavy ? 0.4 : 0.16);
  if (t.isPlayer) audio.hurt();
  if (t.hp <= 0) t.die(from, dir, o);
  return true;
}

// sphere hit on characters + props. returns number of characters hit
export function hitSphere(center, radius, dmg, from, o = {}) {
  let n = 0;
  for (const c of G.chars) {
    if (c === from || c.dead || (from && !hostile(from, c))) continue; if (o.exclude && o.exclude.has(c)) continue;
    const dy = (c.pos.y + c.height * 0.5) - center.y; const r = radius + c.radius;
    if (flatDist(c.pos, center) < r && Math.abs(dy) < radius + c.height * 0.6) { if (damage(c, dmg, from, { ...o, pos: center })) { n++; if (o.exclude) o.exclude.add(c); } }
    else if (c.downed && flatDist(c.pos, center) < radius + 1) { c.finish(from); n++; }
  }
  if (o.props !== false) hitProps(center, radius * 0.9, Math.max(1, dmg), from, { strength: o.strength, explosive: o.explosive });
  emit('areaHit', { center, radius, from, o });
  return n;
}

// auto-aim: nearest hostile in a forward cone; falls back to nearest within range
export function findTarget(from, range = 14, cone = 0.55, pos) {
  const p = pos || from.pos, fx = Math.sin(from.yaw), fz = Math.cos(from.yaw); let best = null, bs = -1e9;
  for (const c of G.chars) {
    if (!hostile(from, c) || c.cloak > 0) continue; const dx = c.pos.x - p.x, dz = c.pos.z - p.z, d = Math.hypot(dx, dz); if (d > range || d < 0.01) continue;
    const dot = (dx * fx + dz * fz) / d; if (dot < cone) continue; const s = dot * 2 - d / range; if (s > bs) { bs = s; best = c; }
  }
  return best;
}
export function nearestHostile(from, range = 20) { let best = null, bd = range; for (const c of G.chars) { if (!hostile(from, c) || c.cloak > 0) continue; const d = c.pos.distanceTo(from.pos); if (d < bd) { bd = d; best = c; } } return best; }

on('explode', e => { const c = e.pos; flash(c, 0xffa040, e.radius * 1.4, 0.3, 3); ring(c, 0xffa040, e.radius * 1.3, 0.45); sparks(c, 0xffa040, 30, 10); dust(c, 14); audio.boom(1); addShake(0.5); hitstop(80); hitSphere(c, e.radius, e.dmg || 3, e.by || null, { explosive: true, knock: 12, heavy: true, color: 0xffa040 }); });

// ---------------- projectiles ----------------
const projs = []; const PGEO = {}; let pScene;
const glowMat = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(4.5), toneMapped: false });
function pgeo(kind) {
  if (PGEO[kind]) return PGEO[kind];
  let g; switch (kind) {
    case 'missile': g = new THREE.CylinderGeometry(0.08, 0.12, 0.6, 8); g.rotateX(Math.PI / 2); break;
    case 'shield': g = new THREE.CylinderGeometry(0.45, 0.45, 0.1, 6); g.rotateX(Math.PI / 2); break;
    case 'arrow': g = new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6); g.rotateX(Math.PI / 2); break;
    case 'bolt': g = new THREE.CapsuleGeometry(0.08, 0.6, 4, 8); g.rotateX(Math.PI / 2); break;
    case 'junk': g = new THREE.BoxGeometry(0.35, 0.25, 0.35); break;
    case 'hex': g = new THREE.OctahedronGeometry(0.3, 0); break;
    default: g = new THREE.IcosahedronGeometry(0.3, 1);
  }
  return PGEO[kind] = g;
}
export function initCombat(scene) { pScene = scene; }
export function clearProjectiles() { for (const p of projs) p.mesh.parent && p.mesh.parent.remove(p.mesh); projs.length = 0; }
// o: { kind, pos, dir, speed, dmg, color, size, homing, explode, bounce, ret, gravity, freeze, stun, pierce, life, target, arrow }
export function fireProj(owner, o) {
  const kind = o.kind || 'orb';
  let mat; if (kind === 'shield') mat = new THREE.MeshPhysicalMaterial({ color: o.color, metalness: 0.6, roughness: 0.3, clearcoat: 1 }); else if (kind === 'junk') mat = new THREE.MeshPhysicalMaterial({ color: [0xd23b3b, 0x2f74d0, 0xf2c12e, 0x888888][Math.floor(rnd(0, 4))], clearcoat: 0.6 }); else if (kind === 'arrow') mat = new THREE.MeshStandardMaterial({ color: 0x6a4a2a }); else mat = glowMat(o.color || 0xffffff);
  const m = new THREE.Mesh(pgeo(kind), mat); m.scale.setScalar((o.size || 0.3) / 0.3); m.position.copy(o.pos); pScene.add(m);
  const p = { owner, mesh: m, pos: m.position, vel: o.dir.clone().normalize().multiplyScalar(o.speed || 20), life: o.life || 2.2, ...o, kind, hits: new Set(), bounces: 0, t: 0 };
  m.lookAt(p.pos.clone().add(p.vel)); projs.push(p); return p;
}
const _d = new THREE.Vector3();
export function updateProjectiles(dt) {
  for (let i = projs.length - 1; i >= 0; i--) {
    const p = projs[i]; p.t += dt; p.life -= dt; let kill = p.life <= 0;
    if (p.homing && !p.returning) { if (!p.target || p.target.dead) p.target = findTarget(p.owner, 24, 0.2, p.pos); if (p.target) { _d.set(p.target.pos.x, p.target.pos.y + p.target.height * 0.5, p.target.pos.z).sub(p.pos).normalize().multiplyScalar(p.vel.length()); p.vel.lerp(_d, Math.min(1, dt * p.homing)); } }
    if (p.returning) { const o = p.owner; _d.set(o.pos.x, o.pos.y + 1.2, o.pos.z).sub(p.pos); if (_d.length() < 1) { kill = true; o.rig.squash = 0.15; audio.clack(1, 1.3); } else p.vel.copy(_d.normalize().multiplyScalar(26)); }
    if (p.gravity) p.vel.y -= p.gravity * dt;
    const step = p.vel.length() * dt; _d.copy(p.vel).normalize();
    const hitW = !p.returning && raycast(p.pos, _d, step + 0.1, p.owner && p.owner.phased);
    p.pos.addScaledVector(p.vel, dt);
    if (p.kind === 'shield') p.mesh.rotation.z += dt * 20; else p.mesh.lookAt(p.pos.clone().add(p.vel));
    if (p.kind === 'missile') sparks(p.pos, 0xff9a40, 2, 1, { life: 0.3, size: 0.25, g: 0 }); else if (p.kind !== 'arrow' && p.kind !== 'junk') sparks(p.pos, p.color || 0xffffff, 1, 0.5, { life: 0.25, size: 0.2, g: 0 });
    // character hits
    for (const c of G.chars) {
      if (!hostile(p.owner, c) || p.hits.has(c)) continue; const dy = p.pos.y - (c.pos.y + c.height * 0.5);
      if (flatDist(p.pos, c.pos) < c.radius + (p.size || 0.3) + 0.2 && Math.abs(dy) < c.height * 0.6 + 0.3) {
        p.hits.add(c); impact(p, c); if (p.bounce && p.bounces < p.bounce) { p.bounces++; const nx = nextBounce(p, c); if (nx) { _d.set(nx.pos.x, nx.pos.y + nx.height * 0.5, nx.pos.z).sub(p.pos).normalize(); p.vel.copy(_d.multiplyScalar(26)); audio.clack(2, 1.4); } else if (p.ret) p.returning = true; else kill = true; }
        else if (p.ret) p.returning = true; else if (!p.pierce) kill = true; break;
      }
    }
    if (hitW && !kill && !p.returning) {
      if (p.onWall) p.onWall(p, hitW);
      if (hitW.box && hitW.box.ref && hitW.box.ref.alive !== undefined && hitW.box.kind === 'prop') { hitProps(hitW.point, 0.8, p.dmg || 1, p.owner, { explosive: !!p.explode }); }
      if (p.ret) p.returning = true; else kill = true;
      if (!p.explode) { sparks(hitW.point, p.color || 0xffffff, 6, 4); audio.clack(1, 1.2); }
      emit('projWall', { p, hit: hitW });
    }
    // prop hits mid-air
    if (!kill && !p.returning && p.t > 0.05) { const pr = nearestProp(p.pos, 1.2, x => !x.box); if (pr) { hitProps(p.pos, 0.6, p.dmg || 1, p.owner, { explosive: !!p.explode }); if (!p.pierce && !p.ret) kill = true; } }
    if (kill) {
      if (p.explode && !p.returning) emit('explode', { pos: p.pos.clone(), radius: p.explode, dmg: p.dmg, by: p.owner });
      if (p.onEnd) p.onEnd(p);
      pScene.remove(p.mesh); p.mesh.material.dispose(); projs.splice(i, 1);
    }
  }
}
function nextBounce(p, from) { let best = null, bd = 14; for (const c of G.chars) { if (!hostile(p.owner, c) || p.hits.has(c)) continue; const d = c.pos.distanceTo(from.pos); if (d < bd) { bd = d; best = c; } } return best; }
function impact(p, c) {
  const o = { knock: p.knock ?? 4, color: p.color, freeze: p.freeze, stun: p.stun, pos: p.pos.clone(), explosive: !!p.explode, heavy: p.kind === 'shield' };
  if (p.onHit) p.onHit(p, c);
  if (p.explode) return; damage(c, p.dmg || 1, p.owner, o);
}
export const liveProjectiles = () => projs.length;
