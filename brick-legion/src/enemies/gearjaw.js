// GEARJAW: Chapter 1 boss mech. Three phases, each exposed by a different tag:
//   1 knees glow  -> hit the knees (melee from the ground)
//   2 shield dome -> zap the electric panels (MAGIC / TECH) to drop it
//   3 chest plate -> pull the orange handles (STRENGTH) to expose the core
import { THREE, G, V3, rnd, emit, flatDist, angDiff, hitstop } from '../engine/core.js';
import { SHAPES } from '../figures/figure.js';
import { plastic, chrome } from '../figures/materials.js';
import { spawnEnemy } from './ai.js';
import { hitSphere, fireProj, damage } from '../combat/combat.js';
import { sparks, flash, ring, beam, addShake, dust, bolt } from '../engine/fx.js';
import { spawnBricks, spawnPips } from '../engine/pools.js';
import * as audio from '../engine/audio.js';

const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };
SHAPES.mech = (def) => {
  const C = def.colors; const root = new THREE.Group(), body = new THREE.Group(); root.add(body); const parts = [];
  const reg = (par, o, col) => { o.userData.col = col; parts.push(o); par.add(o); return o; };
  const mA = plastic(C.a), mB = plastic(C.b), glow = plastic(C.c, { emissive: C.c, ei: 2.5 });
  const legs = []; const knees = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 1.3, 3.4, 0); body.add(hip);
    reg(hip, mesh(new THREE.BoxGeometry(1, 1.6, 1.2), mA, 0, -0.8, 0), C.a);
    const knee = reg(hip, mesh(new THREE.SphereGeometry(0.55, 12, 10), glow, 0, -1.7, 0.1), C.c); knees.push(knee);
    reg(hip, mesh(new THREE.BoxGeometry(0.9, 1.6, 1), mB, 0, -2.6, 0), C.b);
    reg(hip, mesh(new THREE.BoxGeometry(1.4, 0.4, 2), mA, 0, -3.3, 0.3), C.a);
    legs.push(hip);
  }
  const torso = new THREE.Group(); torso.position.y = 3.6; body.add(torso);
  reg(torso, mesh(new THREE.BoxGeometry(3.4, 2.4, 2.2), mA, 0, 1.2, 0), C.a);
  const core = reg(torso, mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.3, 16), plastic(0xff3a2a, { emissive: 0xff3a2a, ei: 3 }), 0, 1.3, 1.05), 0xff3a2a); core.rotation.x = Math.PI / 2;
  const plate = reg(torso, mesh(new THREE.BoxGeometry(2.2, 1.8, 0.3), chrome(), 0, 1.3, 1.2), 0xcfd6de);
  for (const s of [-1, 1]) { const h = reg(torso, mesh(new THREE.BoxGeometry(0.3, 0.6, 0.3), plastic(0xff7a1a), s * 0.8, 1.3, 1.42), 0xff7a1a); h.userData.handle = s; }
  // head with gear jaw
  const head = new THREE.Group(); head.position.set(0, 2.6, 0.3); torso.add(head);
  reg(head, mesh(new THREE.BoxGeometry(1.6, 0.9, 1.4), mB, 0, 0.45, 0), C.b);
  const eye = reg(head, mesh(new THREE.BoxGeometry(1.1, 0.2, 0.1), glow, 0, 0.6, 0.72), C.c);
  const jaw = new THREE.Group(); jaw.position.set(0, 0.05, 0.2); head.add(jaw);
  reg(jaw, mesh(new THREE.BoxGeometry(1.5, 0.35, 1.2), mA, 0, -0.15, 0.1), C.a);
  for (let i = 0; i < 6; i++) reg(jaw, mesh(new THREE.ConeGeometry(0.1, 0.25, 4), chrome(), -0.6 + i * 0.24, 0.1, 0.65), 0xcfd6de);
  const gear = reg(torso, mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.3, 12), chrome(), 0, 2.2, -1.2), 0xcfd6de); gear.rotation.x = Math.PI / 2;
  const arms = [];
  for (const s of [-1, 1]) { const sh = new THREE.Group(); sh.position.set(s * 2.1, 2.1, 0); torso.add(sh); reg(sh, mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), mB, 0, 0, 0), C.b); reg(sh, mesh(new THREE.BoxGeometry(0.7, 2, 0.7), mA, s * 0.2, -1.3, 0), C.a); reg(sh, mesh(new THREE.BoxGeometry(1, 0.8, 1.2), mB, s * 0.2, -2.5, 0.2), C.b); arms.push(sh); }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4.6, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6ad0ff).multiplyScalar(1.4), transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); dome.position.y = 3.5; dome.visible = false; root.add(dome);
  const rig = { root, body, parts, def, baseScale: 1, squash: 0, phase: 0, legs, knees, torso, head, jaw, arms, plate, core, dome, gear, eye };
  rig.custom = (r, st, dt, t, c) => {
    r.phase += dt * (st.speed > 0.05 ? 5 : 0); const sw = Math.sin(r.phase);
    legs[0].rotation.x = sw * 0.35 * Math.min(1, st.speed); legs[1].rotation.x = -sw * 0.35 * Math.min(1, st.speed);
    body.position.y = Math.abs(Math.cos(r.phase)) * 0.15 * Math.min(1, st.speed) - (c.kneel || 0) * 1.4;
    jaw.rotation.x = 0.1 + Math.max(0, Math.sin(t * 6)) * 0.25 * (c.roar || 0.2); gear.rotation.z += dt * 2;
    const a = c.act, u = c.actT || 0;
    arms[0].rotation.x = a === 'swipe' ? -2 * Math.sin(u * Math.PI) : Math.sin(t * 1.5) * 0.1; arms[1].rotation.x = a === 'barrage' ? -2.4 : a === 'swipe' ? 0.5 * Math.sin(u * Math.PI) : -Math.sin(t * 1.5) * 0.1;
    if (a === 'stomp') { legs[0].rotation.x = -0.9 * Math.sin(Math.min(1, u * 1.4) * Math.PI); }
    torso.rotation.y = c.sweepYaw || 0;
    r.squash *= Math.exp(-10 * dt); body.scale.set(1 + r.squash * 0.2, 1 - r.squash * 0.25, 1 + r.squash * 0.2);
    dome.visible = c.bossPhase === 2 && !(c.shieldDown > 0); if (dome.visible) dome.material.opacity = 0.18 + Math.sin(t * 6) * 0.06;
    for (const k of knees) k.visible = true; knees.forEach(k => k.scale.setScalar(c.bossPhase === 1 ? 1 + Math.sin(t * 8) * 0.12 : 0.7));
    root.visible = true;
  };
  return rig;
};

export function spawnGearjaw(pos, hooks = {}) {
  const c = spawnEnemy('gearjaw', pos, { aggro: 60 });
  Object.assign(c.def, { radius: 2.2, height: 6.5 }); c.radius = 2.2; c.height = 6.5; c.maxHp = c.hp = 30; c.bossPhase = 1; c.brain = 'gearjaw'; c.speed = 3.2; c.atkT = 3; c.hooks = hooks;
  const wp = new THREE.Vector3();
  c.armor = (o, from) => {
    if (c.bossPhase === 1) { if (!o.pos) return false; for (const k of c.rig.knees) { k.getWorldPosition(wp); if (wp.distanceTo(o.pos) < 2.6) return true; } emit('hint', { text: 'Hit GEARJAW in its glowing knees!' }); return false; }
    if (c.bossPhase === 2) { if (c.shieldDown > 0) return true; emit('hint', { tag: 'MAGIC', text: 'Zap the electric panels to drop the shield (TEMPEST / ARCLIGHT)' }); return false; }
    if (c.bossPhase === 3) { if (c.plateOff) return true; emit('hint', { tag: 'STRENGTH', text: 'Pull the orange handles to rip off the chest plate (MAULER)' }); return false; }
    return true;
  };
  c.dropShield = () => { if (c.bossPhase !== 2) return; c.shieldDown = 7; c.stun = 3; c.kneel = 1; audio.zap(); audio.boom(0.8); ring(c.pos, 0x6ad0ff, 6, 0.5); emit('toast', { text: 'Shield down! Hit it now!' }); };
  c.ripPlate = () => { if (c.plateOff) return; c.plateOff = true; c.rig.plate.visible = false; const p = c.rig.plate.getWorldPosition(new THREE.Vector3()); spawnBricks(p, [0xcfd6de, 0x9aa4ae], 20, 8); audio.boom(1.2); addShake(0.6); c.stun = 3; c.kneel = 1; emit('toast', { text: 'Core exposed!' }); };
  return c;
}

// called every frame by the boss level
export function gearjawThink(c, dt) {
  const k = c.ctrl; k.pressed = {}; k.down = {}; k.mx = 0; k.mz = 0;
  if (c.dead) return;
  if (Math.hypot(c.pos.x, c.pos.z) > 12) { const L = Math.hypot(c.pos.x, c.pos.z); c.vel.x -= c.pos.x / L * dt * 30; c.vel.z -= c.pos.z / L * dt * 30; }
  if (c.shieldDown > 0) { c.shieldDown -= dt; if (c.shieldDown <= 0) { c.kneel = 0; ring(c.pos, 0x6ad0ff, 5, 0.4); } }
  if (c.stun > 0) { c.kneel = Math.max(c.kneel || 0, 0.6); return; } else if (!(c.shieldDown > 0)) c.kneel = Math.max(0, (c.kneel || 0) - dt * 2);
  // phase transitions
  if (c.bossPhase === 1 && c.hp <= 20) { c.bossPhase = 2; c.stun = 2; c.roar = 1; audio.boom(1.4); addShake(0.8); emit('bossPhase', { c, phase: 2 }); }
  if (c.bossPhase === 2 && c.hp <= 10) { c.bossPhase = 3; c.shieldDown = 0; c.stun = 2; c.roar = 1; audio.boom(1.4); addShake(0.8); emit('bossPhase', { c, phase: 3 }); }
  c.roar = Math.max(0.2, (c.roar || 0) - dt);
  let t = null, bd = 80; for (const h of G.chars) { if (h.team !== 'hero' || h.dead) continue; const d = h.pos.distanceTo(c.pos); if (d < bd) { bd = d; t = h; } }
  if (!t) return;
  const d = flatDist(c.pos, t.pos), ty = Math.atan2(t.pos.x - c.pos.x, t.pos.z - c.pos.z);
  c.yaw += angDiff(c.yaw, ty) * Math.min(1, dt * 1.5); c.actLock = Math.max(c.actLock, 0.02);
  if (c.busy > 0) { c.busy -= dt; if (c.sweeping) sweepTick(c, dt); return; }
  c.sweepYaw = 0; c.sweeping = false;
  if (d > 5) { const L = d || 1; k.mx = (t.pos.x - c.pos.x) / L * 0.8; k.mz = (t.pos.z - c.pos.z) / L * 0.8; }
  c.atkT -= dt; if (c.atkT > 0) return;
  const r = Math.random();
  if (d < 7 && r < 0.6) stomp(c); else if (c.bossPhase === 3 && r < 0.5) sweep(c); else barrage(c, t);
  c.atkT = c.bossPhase === 1 ? rnd(2.4, 3.2) : rnd(1.8, 2.6);
}
function stomp(c) {
  c.setAct('stomp', 0.9, 0.9); c.busy = 1.0; audio.charge(0.5);
  setTimeout(() => { if (c.dead) return; const p = c.pos.clone(); ring(p, 0xff7a1a, 8, 0.6); ring(p, 0xffffff, 5, 0.4); dust(p, 20); audio.boom(1.2); addShake(0.7); hitstop(60);
    for (const h of G.chars) if (h.team === 'hero' && !h.dead && h.pos.distanceTo(p) < 8 && h.pos.y < p.y + 1.2) damage(h, 1, c, { knock: 12, lift: 6, heavy: true, color: 0xff7a1a }); }, 600);
}
function barrage(c, t) {
  c.setAct('barrage', 1.2, 1.2); c.busy = 1.2; audio.charge(0.8);
  for (let i = 0; i < (c.bossPhase === 1 ? 4 : 7); i++) {
    const tgt = t.pos.clone().add(V3(rnd(-4, 4), 0, rnd(-4, 4))); tgt.y = t.grounded ? t.pos.y : c.pos.y;
    setTimeout(() => ring(tgt, 0xff2a2a, 2.2, 0.9, 1.4), i * 120);
    setTimeout(() => { if (c.dead) return; flash(tgt.clone().add(V3(0, 0.5, 0)), 0xffa040, 3, 0.3); ring(tgt, 0xffa040, 2.8, 0.4); sparks(tgt, 0xffa040, 16, 7); dust(tgt, 6); audio.boom(0.6);
      for (const h of G.chars) if (h.team === 'hero' && !h.dead && h.pos.distanceTo(tgt) < 2.4) damage(h, 1, c, { knock: 8, lift: 5, color: 0xffa040 });
      spawnBricks(tgt, [0x6a6a72, 0xff7a1a], 3, 5); }, 1000 + i * 120);
    setTimeout(() => { if (!c.dead) fireProj(c, { kind: 'missile', pos: c.pos.clone().add(V3(0, 7, 0)), dir: V3(rnd(-0.3, 0.3), 1, rnd(-0.3, 0.3)), speed: 14, dmg: 0, color: 0xffa040, life: 0.6 }); }, i * 120);
  }
}
function sweep(c) { c.busy = 2.4; c.sweeping = true; c.sweepT = 0; c.roar = 1; audio.charge(1.2); }
function sweepTick(c, dt) {
  c.sweepT += dt; if (c.sweepT < 0.6) return; const a = (c.sweepT - 0.6) / 1.8; c.sweepYaw = -1.2 + a * 2.4;
  const yaw = c.yaw + c.sweepYaw; const from = c.pos.clone().add(V3(Math.sin(yaw) * 1.2, 6.4, Math.cos(yaw) * 1.2)); const dir = V3(Math.sin(yaw), -0.32, Math.cos(yaw)).normalize(); const to = from.clone().addScaledVector(dir, 22);
  beam(from, to, 0xff3a2a, 0.35, 0.05); beam(from, to, 0xffffff, 0.12, 0.05); if (Math.random() < 0.5) sparks(to, 0xff3a2a, 3, 4);
  for (const h of G.chars) { if (h.team !== 'hero' || h.dead || h.invuln > 0) continue; const v = V3(h.pos.x, h.pos.y + 0.6, h.pos.z).sub(from); const pr = v.dot(dir); if (pr < 0 || pr > 22) continue; if (v.addScaledVector(dir, -pr).length() < 0.9) damage(h, 1, c, { knock: 8, color: 0xff3a2a }); }
}
