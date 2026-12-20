// Minion shapes and brains, friendly turrets, and hub pedestrians.
import { THREE, G, V3, rnd, pick, emit, on, flatDist, angDiff, clamp } from '../engine/core.js';
import { SHAPES, animateFigure } from '../figures/figure.js';
import { plastic, chrome } from '../figures/materials.js';
import { Character } from '../heroes/character.js';
import { ENEMIES, CIV_PALETTE } from '../data/enemies.js';
import { damage, hitSphere, fireProj, hostile } from '../combat/combat.js';
import { sparks, flash, ring, beam, bolt } from '../engine/fx.js';
import * as audio from '../engine/audio.js';

const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };
// ---- drone shape: a hovering scrap box with rotors and a red eye ----
SHAPES.drone = (def) => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); const C = def.colors; const parts = [];
  const reg = (o, col) => { o.userData.col = col; parts.push(o); body.add(o); return o; };
  reg(mesh(new THREE.BoxGeometry(0.9, 0.45, 0.9), plastic(C.a), 0, 1.6, 0), C.a);
  reg(mesh(new THREE.BoxGeometry(0.5, 0.2, 0.5), plastic(C.b), 0, 1.3, 0), C.b);
  const eye = reg(mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 12), plastic(C.c, { emissive: C.c, ei: 2.5 }), 0, 1.6, 0.47), C.c); eye.rotation.x = Math.PI / 2;
  const rotors = [];
  for (const [x, z] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) { reg(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 6), plastic(C.b), x, 1.85, z), C.b); const r = reg(mesh(new THREE.BoxGeometry(0.6, 0.03, 0.08), plastic(0x222222), x, 2.0, z), 0x222222); rotors.push(r); }
  const rig = { root, body, parts, def, baseScale: 1, squash: 0, phase: 0 };
  rig.custom = (r, st, dt, t, c) => { for (const ro of rotors) ro.rotation.y += dt * 40; body.position.y = Math.sin(t * 3 + c.pos.x) * 0.12; body.rotation.z = clamp(-c.vel.x * 0.03, -0.4, 0.4); body.rotation.x = clamp(c.vel.z * 0.03, -0.4, 0.4); r.squash *= Math.exp(-10 * dt); const s = r.squash; body.scale.set(1 + s * 0.3, 1 - s * 0.4, 1 + s * 0.3); if (st.hurtT > 0) root.visible = true; };
  return rig;
};

export function spawnEnemy(type, pos, o = {}) {
  const def = { ...ENEMIES[type], id: type, heroic: !!ENEMIES[type].heroic };
  if (type === 'citizen') { def.colors = { a: pick(CIV_PALETTE), b: pick(CIV_PALETTE), c: pick(CIV_PALETTE), skin: 0xffd25a }; def.acc = Math.random() < 0.6 ? [{ k: pick(['hair', 'longhair', 'helmet', 'mohawk']), c: pick([0x3a2a1a, 0xd9c27a, 0x8a2a1e, 0x111111, pick(CIV_PALETTE)]) }] : []; def.face = pick(['smile', 'grin']); def.emblem = pick(['stripe', 'circle', 'diamond', false]); }
  const c = new Character(def, { team: o.team || (def.friendly ? 'civ' : 'enemy'), pos, hp: o.hp || def.hp });
  c.brain = def.ai; c.aggro = o.aggro ?? 16; c.atkT = rnd(0.5, 1.5); c.home = pos.clone(); c.shieldUp = !!def.shield;
  if (def.fly) { c.fly = true; c.hoverY = pos.y + (o.hover ?? 3.5); }
  c.speed = def.speed || 4; c.onDefeat = o.onDefeat;
  return c;
}

function targetFor(c) {
  let best = null, bd = c.aggro; for (const h of G.chars) { if (h.team !== 'hero' || h.dead || h.cloak > 0) continue; const d = h.pos.distanceTo(c.pos); if (d < bd) { bd = d; best = h; } } return best;
}
// attack tokens: only 2 minions may wind up on the same hero at once; the rest circle and wait their turn
const attackers = (t) => { let n = 0; for (const e of G.chars) if (e.team === 'enemy' && !e.dead && e.foe === t && (e.windup > 0 || e.charging > 0)) n++; return n; };
const moveTo = (c, tx, tz, s = 1) => { const dx = tx - c.pos.x, dz = tz - c.pos.z, L = Math.hypot(dx, dz) || 1; c.ctrl.mx = dx / L * s; c.ctrl.mz = dz / L * s; return L; };

export function enemyThink(c, dt) {
  const k = c.ctrl; k.pressed = {}; k.down = {}; k.mx = 0; k.mz = 0;
  if (c.dead || c.stun > 0 || c.freeze > 0) return;
  c.atkT -= dt; const t = targetFor(c);
  switch (c.brain) {
    case 'melee': case 'brute': {
      c.foe = t;
      if (c.brain === 'melee' && c.windup > 0 && c.hurtT > 0.2) { c.windup = 0; c.atkT = rnd(0.7, 1.1); k.mx = k.mz = 0; return; } // hit = stagger (brutes shrug it off)
      if (!t) { const L = moveTo(c, c.home.x, c.home.z, 0.4); if (L < 1) { k.mx = k.mz = 0; } return; }
      const d = flatDist(c.pos, t.pos); const reach = c.def.body === 'big' ? 2.6 : 1.7;
      if (c.windup > 0) { c.windup -= dt; k.mx = k.mz = 0; if (c.windup <= 0) { const f = c.forward(); const p = V3(c.pos.x + f.x * reach * 0.8, c.pos.y + 1, c.pos.z + f.z * reach * 0.8); hitSphere(p, 1.3, c.def.dmg || 1, c, { knock: c.brain === 'brute' ? 9 : 5, props: false, color: 0xc04aff }); audio.whoosh(0.15, 0.8); } return; }
      if (d > reach) { moveTo(c, t.pos.x, t.pos.z, c.brain === 'brute' ? 0.7 : 1); if (c.brain === 'brute') { const ty = Math.atan2(t.pos.x - c.pos.x, t.pos.z - c.pos.z); c.yaw += angDiff(c.yaw, ty) * Math.min(1, dt * 2.2); c.actLock = 0.05; } }
      else { const ty = Math.atan2(t.pos.x - c.pos.x, t.pos.z - c.pos.z); c.yaw += angDiff(c.yaw, ty) * Math.min(1, dt * (c.brain === 'brute' ? 2 : 8)); if (c.atkT <= 0 && attackers(t) >= 2) { const a = Math.atan2(c.pos.z - t.pos.z, c.pos.x - t.pos.x) + dt * 1.2; moveTo(c, t.pos.x + Math.cos(a) * 3.4, t.pos.z + Math.sin(a) * 3.4, 0.5); c.atkT = 0.3; } else if (c.atkT <= 0) { ring(c.pos, 0xff3a2a, c.brain === 'brute' ? 2.6 : 1.6, 0.5, 1.2); c.windup = c.brain === 'brute' ? 0.55 : 0.4; c.atkT = rnd(1.1, 1.8); c.setAct(c.brain === 'brute' ? 'heavy' : 'jab3', c.windup + 0.2, c.windup + 0.2); sparks(c.handPos(), 0xc04aff, 4, 1, { g: 0 }); } }
      break;
    }
    case 'bomber': { // lobs a TNT brick at where you are standing; the red circle is your warning
      if (!t) return; const d = flatDist(c.pos, t.pos); c.yaw += angDiff(c.yaw, Math.atan2(t.pos.x - c.pos.x, t.pos.z - c.pos.z)) * Math.min(1, dt * 5);
      if (d < 7) moveTo(c, c.pos.x * 2 - t.pos.x, c.pos.z * 2 - t.pos.z, 0.8); else if (d > 15) moveTo(c, t.pos.x, t.pos.z, 0.7);
      if (c.atkT <= 0 && d < 18) { c.atkT = rnd(2.6, 3.6); c.setAct('throw', 0.6, 0.5); const tgt = t.pos.clone(); ring(tgt, 0xff3a2a, 2.8, 1.1, 1.4);
        const from = c.pos.clone().add(V3(0, 2, 0)); fireProj(c, { kind: 'junk', pos: from, dir: tgt.clone().sub(from).add(V3(0, d * 0.55, 0)), speed: Math.max(9, d * 1.05), gravity: 18, dmg: 1, explode: 2.6, size: 0.4, knock: 9, life: 2.5 }); audio.whoosh(0.3, 0.9); }
      break;
    }
    case 'charger': { // lowers its horns, flashes, then rams in a straight line. Dodge sideways and it gets dizzy
      if (!t) return; c.foe = t; const d = flatDist(c.pos, t.pos);
      if (c.charging > 0) { c.charging -= dt; c.speed = 15; const f = c.forward(); k.mx = f.x; k.mz = f.z; c.actLock = 0.05; if (Math.random() < 0.5) sparks(c.pos.clone().add(V3(0, 0.3, 0)), 0xffd060, 1, 2);
        if (!c.rammed && t.pos.distanceTo(c.pos) < 1.6) { c.rammed = true; damage(t, 1, c, { knock: 14, lift: 6, heavy: true, color: 0xff7a1a }); }
        if (c.charging <= 0 || c.wallHit) { c.charging = 0; c.speed = c.def.speed; c.stun = c.wallHit ? 2.2 : 1.3; ring(c.pos, 0xffd060, 1.6, 0.4); if (c.wallHit) { audio.boom(0.6); sparks(c.pos.clone().add(V3(0, 1.8, 0)), 0xffffff, 12, 4); } } return; }
      if (c.windup > 0) { c.windup -= dt; k.mx = k.mz = 0; if (c.windup <= 0) { c.charging = 1.0; c.rammed = false; audio.whoosh(0.6, 0.7); } return; }
      const ty = Math.atan2(t.pos.x - c.pos.x, t.pos.z - c.pos.z); c.yaw += angDiff(c.yaw, ty) * Math.min(1, dt * 4);
      if (d > 11) moveTo(c, t.pos.x, t.pos.z, 0.8); else if (d < 4) moveTo(c, c.pos.x * 2 - t.pos.x, c.pos.z * 2 - t.pos.z, 0.6);
      if (c.atkT <= 0 && d < 13 && attackers(t) < 2) { c.windup = 0.75; c.atkT = rnd(3, 4); c.yaw = ty; c.setAct('pose', 0.8, 0.75); const f = c.forward(); for (let i = 1; i < 5; i++) ring(c.pos.clone().addScaledVector(f, i * 2.6), 0xff7a1a, 1.1, 0.75, 1.2); audio.charge(0.5); }
      break;
    }
    case 'sniper': {
      if (!t) return; const d = flatDist(c.pos, t.pos); const ty = Math.atan2(t.pos.x - c.pos.x, t.pos.z - c.pos.z); c.yaw += angDiff(c.yaw, ty) * Math.min(1, dt * 6);
      if (d < 8) moveTo(c, c.pos.x * 2 - t.pos.x, c.pos.z * 2 - t.pos.z, 0.8); else if (d > 22) moveTo(c, t.pos.x, t.pos.z, 0.6);
      if (c.aimT > 0) { c.aimT -= dt; k.mx = k.mz = 0; const from = c.handPos(), to = V3(t.pos.x, t.pos.y + 1, t.pos.z); beam(from, to, 0xff2a2a, 0.03, 0.05);
        if (c.aimT <= 0) { fireProj(c, { kind: 'bolt', pos: from, dir: to.sub(from).normalize(), speed: 30, dmg: 1, color: 0xff4b2b, size: 0.18, knock: 5 }); audio.blast(0.8); c.atkT = rnd(2.2, 3.2); } }
      else if (c.atkT <= 0 && d < (c.def.range || 24)) { c.aimT = 1.0; c.setAct('cast', 1.2, 1.1); }
      break;
    }
    case 'drone': {
      const hy = (t ? t.pos.y : c.home.y - 3.5) + 3.5; k.down.jump = c.pos.y < hy; c.fly = true;
      if (!t) { const a = G.time * 0.5 + c.home.x; moveTo(c, c.home.x + Math.cos(a) * 4, c.home.z + Math.sin(a) * 4, 0.4); return; }
      const d = flatDist(c.pos, t.pos); const ang = G.time * 0.8 + (c.home.x % 6);
      if (d > 9) moveTo(c, t.pos.x, t.pos.z, 0.9); else moveTo(c, t.pos.x + Math.cos(ang) * 6, t.pos.z + Math.sin(ang) * 6, 0.6);
      c.yaw = Math.atan2(t.pos.x - c.pos.x, t.pos.z - c.pos.z);
      if (c.atkT <= 0 && d < 16) { const from = c.pos.clone().add(V3(0, 1.4, 0)); fireProj(c, { kind: 'orb', pos: from, dir: V3(t.pos.x, t.pos.y + 1, t.pos.z).sub(from).normalize(), speed: 13, dmg: 1, color: 0xff4b2b, size: 0.22, knock: 3 }); audio.blast(1.5); c.atkT = rnd(1.6, 2.6); flash(from, 0xff4b2b, 1, 0.1); }
      break;
    }
    case 'ped': {
      c.speed = 2.2; const fight = G.chars.some(e => e.team === 'enemy' && !e.dead && e.pos.distanceTo(c.pos) < 10);
      const hero = G.chars.find(h => h.isPlayer && !h.dead && h.pos.distanceTo(c.pos) < 2.2);
      if (fight || c.panicT > 0) { c.panicT = (c.panicT || 2) - dt; c.speed = 5; if (!c.fleeDir) c.fleeDir = rnd(0, 6.28); k.mx = Math.cos(c.fleeDir); k.mz = Math.sin(c.fleeDir); if (Math.random() < dt) c.fleeDir += rnd(-1, 1); if (Math.random() < dt * 0.5) c.setAct('cheer', 0.5); return; }
      if (hero) { c.yaw = Math.atan2(hero.pos.x - c.pos.x, hero.pos.z - c.pos.z); if (!c.waved) { c.waved = 1; c.setAct('cheer', 1.2); if (Math.random() < 0.5) emit('bubble', { c, text: pick(['A hero!', 'Wow, a real hero!', 'Can I get a pip?', 'Looking good!', 'Watch the flowers!']) }); } return; }
      c.waved = 0; c.wT = (c.wT || 0) - dt; if (c.wT <= 0) { c.wT = rnd(2, 6); c.wDir = Math.random() < 0.3 ? null : rnd(0, 6.28); }
      if (c.wDir != null) { k.mx = Math.cos(c.wDir) * 0.5; k.mz = Math.sin(c.wDir) * 0.5; if (c.pos.distanceTo(c.home) > 12) c.wDir = Math.atan2(c.home.z - c.pos.z, c.home.x - c.pos.x); if (c.wallHit) c.wDir += Math.PI; }
      break;
    }
  }
}
on('areaHit', e => { for (const c of G.chars) if (c.brain === 'ped' && c.pos.distanceTo(e.center) < 8) c.panicT = 3; });

// ---- friendly turrets (SPROCKET) ----
const turrets = [];
export function clearTurrets() { for (const t of turrets) G.scene.remove(t.g); turrets.length = 0; }
on('spawnTurret', ({ owner, pos, m }) => {
  const g = new THREE.Group(); g.position.copy(pos);
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.4, 0.4, 8), plastic(0x5c5c66), 0, 0.2, 0)); const head = new THREE.Group(); head.position.y = 0.6; g.add(head);
  head.add(mesh(new THREE.BoxGeometry(0.5, 0.35, 0.5), plastic(0xff8a1a))); const barrel = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8), chrome(), 0, 0, 0.35); barrel.rotation.x = Math.PI / 2; head.add(barrel);
  G.scene.add(g); turrets.push({ g, head, owner, life: m.dur || 12, cd: 0, m }); ring(pos, 0xff8a1a, 1.5, 0.4);
});
export function updateTurrets(dt) {
  for (let i = turrets.length - 1; i >= 0; i--) {
    const t = turrets[i]; t.life -= dt; t.cd -= dt; if (t.life <= 0 || t.owner.removed) { G.scene.remove(t.g); turrets.splice(i, 1); continue; }
    let best = null, bd = 14; for (const e of G.chars) { if (!hostile(t.owner, e)) continue; const d = e.pos.distanceTo(t.g.position); if (d < bd) { bd = d; best = e; } }
    if (best) { t.head.rotation.y = Math.atan2(best.pos.x - t.g.position.x, best.pos.z - t.g.position.z); if (t.cd <= 0) { t.cd = 0.45; const from = t.g.position.clone().add(V3(0, 0.6, 0)); fireProj(t.owner, { kind: 'bolt', pos: from, dir: V3(best.pos.x, best.pos.y + 1, best.pos.z).sub(from).normalize(), speed: 30, dmg: t.m.dmg || 0.6, color: 0xff8a1a, size: 0.15, knock: 2 }); audio.blast(1.6); } }
    else t.head.rotation.y += dt;
  }
}
