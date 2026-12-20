// Every move type, implemented once and parameterised by hero data.
import { THREE, G, V3, rnd, emit, hitstop, slowmo, flatDist, pick } from '../engine/core.js';
import { sparks, flash, ring, addShake, bolt, beam, dust } from '../engine/fx.js';
import { damage, hitSphere, findTarget, fireProj, hostile, nearestHostile, hasTag } from './combat.js';
import { nearestProp, breakProp, swapProp, hitProps, setPropMatrix, removePropCollider, piece, kit } from '../world/kit.js';
import { spawnBricks } from '../engine/pools.js';
import * as audio from '../engine/audio.js';

const up = V3(0, 1, 0);
export function aimAt(c, range = 18) { if (c.isPlayer && G.mouseAim && (c.pidx || 0) === 0 && G.aimYaw != null) c.yaw = G.aimYaw; const t = findTarget(c, range); if (t) c.yaw = Math.atan2(t.pos.x - c.pos.x, t.pos.z - c.pos.z); return t; }
function dirTo(c, t, from) { const p = from || c.handPos(); if (!t) { const f = c.forward(); return V3(f.x, 0.02, f.z); } return V3(t.pos.x, t.pos.y + t.height * 0.55, t.pos.z).sub(p).normalize(); }

export const POWERS = {
  proj(c, m) {
    const t = aimAt(c, 26); c.setAct(m.alt ? (c._alt = !c._alt) ? 'cast' : 'cast2' : 'cast', 0.25, 0.12);
    const n = m.n || 1;
    for (let i = 0; i < n; i++) {
      const from = m.alt ? c.handPos(i % 2 ? -1 : 1) : c.handPos();
      const d = dirTo(c, t, from); if (n > 1 && m.spread) { const a = (i - (n - 1) / 2) * m.spread / n; d.applyAxisAngle(up, a); d.y += m.kind === 'missile' ? 0.35 : 0; }
      fireProj(c, { kind: m.kind, pos: from, dir: d, speed: m.speed, dmg: m.dmg * c.power, color: m.color, size: m.size, homing: m.homing, explode: m.explode, bounce: m.bounce, ret: m.ret, gravity: m.gravity, freeze: m.freeze, target: t, knock: m.kind === 'shield' ? 7 : 4 });
    }
    flash(c.handPos(), m.color, 1.2, 0.1); audio.blast(m.kind === 'missile' ? 0.7 : m.kind === 'bolt' ? 1.3 : 1);
    if (m.kind === 'missile') audio.whoosh(0.4, 0.7);
  },
  chain(c, m) {
    c.setAct('cast', 0.35, 0.2); let cur = aimAt(c, m.range); const hit = new Set(); let from = c.handPos();
    audio.zap();
    if (!cur) { const to = from.clone().addScaledVector(c.forward(), m.range * 0.7); bolt(from, to, m.color); hitProps(to, 1.5, 2, c); return; }
    for (let j = 0; j <= (m.jumps || 3) && cur; j++) {
      const to = V3(cur.pos.x, cur.pos.y + cur.height * 0.5, cur.pos.z); bolt(from, to, m.color, 0.25); bolt(from, to, 0xffffff, 0.12);
      damage(cur, m.dmg * c.power, c, { color: m.color, stun: 0.4, knock: 2 }); hit.add(cur); from = to;
      let nx = null, bd = m.range * 0.7; for (const e of G.chars) { if (!hostile(c, e) || hit.has(e)) continue; const d = e.pos.distanceTo(cur.pos); if (d < bd) { bd = d; nx = e; } } cur = nx;
    }
  },
  beam(c, m) { c.beamT = m.dur || 1.2; c.beamM = m; c.setAct('cast2', m.dur || 1.2, (m.dur || 1.2) * 0.8); audio.charge(0.3); },
  aoe(c, m) {
    const kind = m.kind;
    const go = () => {
      const p = c.pos.clone(); p.y += 0.5;
      ring(c.pos, m.color, m.radius, 0.5); ring(c.pos, 0xffffff, m.radius * 0.6, 0.35); flash(p, m.color, m.radius * 0.8, 0.25, 2.5);
      sparks(p, m.color, 40, m.radius * 1.8, { g: kind === 'nova' ? 0 : 10 }); dust(c.pos, 10);
      if (kind === 'thunder') { for (let i = 0; i < 5; i++) { const a = rnd(0, 6.28), r = rnd(0, m.radius); const q = V3(c.pos.x + Math.cos(a) * r, c.pos.y, c.pos.z + Math.sin(a) * r); bolt(V3(q.x, q.y + 16, q.z), q, m.color, 0.3); } audio.zap(); }
      if (kind === 'roots') { for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; spawnBricks(V3(c.pos.x + Math.cos(a) * m.radius * 0.6, c.pos.y, c.pos.z + Math.sin(a) * m.radius * 0.6), [0x5e8f2e, 0x7ac043], 1, 3, { life: 1.5 }); } }
      if (kind === 'sonic') { for (let i = 0; i < 3; i++) setTimeout(() => ring(c.pos, m.color, m.radius * (0.5 + i * 0.3), 0.4), i * 90); }
      if (kind === 'ice') { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; spawnBricks(V3(c.pos.x + Math.cos(a) * 2, c.pos.y, c.pos.z + Math.sin(a) * 2), [0xbff4ff, 0xffffff], 1, 4); } }
      audio.boom(m.radius / 6); addShake(0.25 + m.radius * 0.05); hitstop(70);
      hitSphere(p, m.radius, m.dmg * c.power, c, { knock: m.knock ?? 8, lift: kind === 'pound' ? 5 : 3, stun: m.stun, freeze: m.freeze, root: m.root, color: m.color, heavy: true, strength: kind === 'pound' && hasTag(c, 'STRENGTH'), explosive: kind === 'nova' || kind === 'thunder' });
      emit('aoe', { c, m, pos: p });
    };
    if (kind === 'thunder' || kind === 'pound') { c.setAct(kind === 'pound' ? 'slam' : 'raise', 0.5, 0.45); if (c.grounded) c.vel.y = 8; c.pendingSlam = go; audio.charge(0.3); }
    else if (kind === 'shock') { c.setAct('spin', 0.4, 0.3); go(); }
    else { c.setAct('raise', 0.45, 0.35); audio.charge(0.25); setTimeout(go, 160); }
  },
  dash(c, m) {
    const t = aimAt(c, 10); c.dashT = m.dur || 0.35; c.dashM = m; c.dashHit = new Set();
    const f = c.forward(); c.vel.set(f.x * m.speed, c.grounded ? 2 : c.vel.y, f.z * m.speed); c.setAct(m.spin ? 'spin' : 'block', m.dur || 0.35, m.dur || 0.35);
    audio.whoosh(m.dur || 0.3, 1.2); if (m.spin) audio.whoosh(0.8, 0.6);
  },
  blitz(c, m) {
    // speed blitz: zip between nearby enemies hitting each
    const targets = G.chars.filter(e => hostile(c, e) && e.pos.distanceTo(c.pos) < 14).slice(0, m.hits || 6);
    if (!targets.length) { POWERS.dash(c, { dmg: m.dmg, speed: 30, dur: 0.3, color: m.color }); return; }
    let i = 0; const step = () => { if (i >= targets.length || c.dead) { c.hidden = false; return; } const e = targets[i++]; if (!e.dead) { const from = c.pos.clone(); c.pos.set(e.pos.x - Math.sin(c.yaw) * 1, e.pos.y, e.pos.z - Math.cos(c.yaw) * 1); c.yaw = Math.atan2(e.pos.x - c.pos.x, e.pos.z - c.pos.z); beam(from.add(V3(0, 1, 0)), c.pos.clone().add(V3(0, 1, 0)), m.color, 0.2, 0.2); damage(e, m.dmg * c.power, c, { color: m.color, knock: 6 }); audio.whoosh(0.1, 2); } setTimeout(step, 70); };
    c.setAct('jab3', 0.6, 0.5); step();
  },
  buff(c, m) {
    c.setAct('pose', 0.5, 0.3); ring(c.pos, m.color, 4, 0.5); flash(c.pos.clone().add(V3(0, 1, 0)), m.color, 3, 0.3); audio.release(1.2);
    if (m.kind === 'rally') { for (const a of G.chars) if (!hostile(c, a) && !a.dead && a.pos.distanceTo(c.pos) < 14) { a.rallyT = m.dur; a.hp = Math.min(a.maxHp, a.hp + (G.mode === 'versus' ? 10 : 1)); ring(a.pos, m.color, 2, 0.4); } }
    if (m.kind === 'berserk') { c.berserkT = m.dur; audio.punch(1.4); }
    if (m.kind === 'regen') { c.regenT = m.dur; }
    if (m.kind === 'rune') { c.rune = m.dur; }
  },
  toggle(c, m) {
    const k = m.kind;
    if (k === 'fly') { c.fly = !c.fly; if (c.fly) { c.vel.y = 6; c.speedMode = false; audio.whoosh(0.4, 1.4); ring(c.pos, 0xffffff, 2.5, 0.35); } }
    else if (k === 'speed') { c.speedMode = !c.speedMode; audio.whoosh(0.3, 2); }
    else if (k === 'shrink') { c.setSize(c.sizeMode === 'small' ? 'normal' : 'small'); }
    else if (k === 'grow') { c.setSize('giant', m.dur || 8); }
    else if (k === 'cloak') { c.cloak = m.dur || 6; audio.whoosh(0.4, 0.5); emit('cloak', c); }
    else if (k === 'phase') { c.phaseT = m.dur || 6; audio.charge(0.2); }
  },
  pull(c, m) {
    // pull the target to you; with nothing targetable, zip toward a grapple point / forward wall
    const t = aimAt(c, m.range); c.setAct('throw', 0.3, 0.2); const hp = c.handPos();
    if (t) { bolt(hp, V3(t.pos.x, t.pos.y + 1, t.pos.z), m.color, 0.3); const d = V3(c.pos.x - t.pos.x, 0, c.pos.z - t.pos.z); const L = d.length(); d.normalize(); if (!t.def.boss) { t.vel.x = d.x * Math.min(22, L * 2.2); t.vel.z = d.z * Math.min(22, L * 2.2); t.vel.y = 5; } t.stun = Math.max(t.stun, m.roots ? 2 : 0.8); if (m.roots) t.rootT = 1.5; audio.whoosh(0.3, 1.6); damage(t, 0.5, c, { knock: 0, silent: true, color: m.color }); return; }
    const pr = nearestProp(c.pos, m.range, p => p.r.size[1] < 2.5 && p.tier !== 'silver'); if (pr) { bolt(hp, pr.pos.clone().add(V3(0, 0.5, 0)), m.color, 0.3); breakProp(pr, c, { dir: V3(c.pos.x - pr.pos.x, 0, c.pos.z - pr.pos.z).normalize() }); return; }
    emit('grapple', { c, range: m.range });
  },
  slowmo(c, m) { slowmo(0.35, m.dur || 3); c.focusT = m.dur || 3; c.setAct('pose', 0.4, 0.2); ring(c.pos, m.color, 6, 0.6); audio.charge(0.6); emit('slowmo', c); },
  portal(c, m) {
    const f = c.forward(), from = c.pos.clone(); let d = m.dist || 9;
    const to = V3(c.pos.x + f.x * d, c.pos.y + 0.2, c.pos.z + f.z * d);
    ring(from, m.color, 1.6, 0.5); flash(from.clone().add(V3(0, 1, 0)), m.color, 2.5, 0.3); c.pos.copy(to); c.vel.set(0, 2, 0); ring(to, m.color, 1.6, 0.5); flash(to.clone().add(V3(0, 1, 0)), m.color, 2.5, 0.3); audio.release(1.5); c.rig.squash = -0.5;
    c.trav.cd = 0.6;
  },
  rewind(c, m) {
    c.setAct('raise', 0.5, 0.3); ring(c.pos, m.color, 5, 0.6); audio.release(0.8);
    emit('rewind', c); // levels listen for broken objects to repair
    for (const a of G.chars) if (!hostile(c, a) && !a.dead && a.pos.distanceTo(c.pos) < 8) a.hp = Math.min(a.maxHp, a.hp + (G.mode === 'versus' ? 8 : 1));
  },
  pounce(c, m) {
    const t = aimAt(c, m.range); const tgt = t ? t.pos : c.pos.clone().addScaledVector(c.forward(), 7);
    const dx = tgt.x - c.pos.x, dz = tgt.z - c.pos.z, L = Math.hypot(dx, dz) || 1, T = 0.45;
    c.vel.set(dx / T, 9, dz / T); c.grounded = false; c.setAct('heavy', 0.5, 0.45); audio.whoosh(0.4, 1);
    c.pendingSlam = () => { hitSphere(c.pos.clone().add(V3(0, 0.6, 0)), 2.6, m.dmg * c.power, c, { knock: 9, heavy: true, color: m.color }); ring(c.pos, m.color, 3, 0.4); dust(c.pos, 8); audio.punch(1.3); };
  },
  store(c, m) {
    const s = c.store || 0; const p = c.pos.clone(); p.y += 0.8; const r = m.radius * (0.6 + Math.min(1, s / 8));
    c.setAct('raise', 0.4, 0.3); ring(c.pos, m.color, r, 0.5); ring(c.pos, 0xffffff, r * 0.6, 0.35); flash(p, m.color, r, 0.3); sparks(p, m.color, 30, r * 2); audio.boom(0.8);
    hitSphere(p, r, (m.dmg + s * 0.5) * c.power, c, { knock: 10 + s, heavy: true, color: m.color, explosive: s > 6 }); c.store = 0;
  },
  grab(c, m) {
    // pick up the nearest prop (cars!) and hurl it; it smashes whatever it lands on
    if (c.carry) { throwCarry(c, m); return; }
    const p = nearestProp(c.pos, 4, x => x.tier !== 'silver' || hasTag(c, 'STRENGTH'));
    if (!p) { POWERS.aoe(c, { kind: 'pound', dmg: 1.5, radius: 4, color: m.color }); return; }
    c.carry = p; p.carried = true; removePropCollider(p); c.setAct('raise', 0.3, 0.2); audio.clack(3, 0.7); emit('hint', { text: 'Press again to throw!' });
  },
  lift(c, m) { POWERS.grab(c, { ...m, magic: true }); },
  chaos(c, m) {
    c.setAct('cast', 0.35, 0.2); const t = aimAt(c, 14);
    const p = nearestProp(c.pos.clone().addScaledVector(c.forward(), 3), 8);
    flash(c.handPos(), m.color, 2, 0.2); audio.squeak();
    if (p) { const pos = p.pos.clone(); sparks(pos.clone().add(V3(0, 1, 0)), m.color, 25, 5); ring(pos, m.color, 2, 0.4); swapProp(p, pick(['chicken', 'duck', 'donut'])); emit('chaos', { c, pos }); return; }
    if (t) { damage(t, 1.5 * c.power, c, { color: m.color, stun: 1.5, knock: 2 }); t.chickenT = 3; sparks(t.pos.clone().add(V3(0, 1, 0)), m.color, 20, 5); }
  },
  turret(c, m) {
    c.setAct('build', 0.5, 0.4); const f = c.forward(); const pos = c.pos.clone().addScaledVector(f, 1.6);
    emit('spawnTurret', { owner: c, pos, m }); audio.built();
  },
  arrow(c, m) {
    const t = aimAt(c, 34); c.setAct('cast', 0.3, 0.15); const kind = c.arrowKind || 'boom';
    const from = c.handPos(); const d = dirTo(c, t, from);
    const o = { kind: 'arrow', pos: from, dir: d, speed: m.speed, dmg: m.dmg * c.power, color: { rope: 0xfff7c0, boom: 0xffa040, freeze: 0xbff4ff, net: 0xd0d0d0 }[kind], size: 0.3, target: t, knock: 3, arrow: kind };
    if (kind === 'boom') o.explode = 2.5; if (kind === 'freeze') o.freeze = 3; if (kind === 'net') { o.stun = 3; o.onHit = (p, e) => { e.rootT = 3; ring(e.pos, 0xd0d0d0, 1.5, 0.4); }; }
    if (kind === 'rope') o.onWall = (p, h) => emit('ropeArrow', { c, point: h.point });
    o.onEnd = p => emit('arrowLanded', { c, pos: p.pos.clone(), kind });
    fireProj(c, o); audio.whoosh(0.15, 2.2);
  },
  wheel(c, m) { const list = c.def.arrows || ['boom']; c.arrowIdx = ((c.arrowIdx || 0) + 1) % list.length; c.arrowKind = list[c.arrowIdx]; audio.ui('move'); emit('toast', { text: `Arrow: ${c.arrowKind.toUpperCase()}`, who: c }); },
  swapduo(c, m) { c.swapDuo(); },
  // traversal moves
  leap(c, m) { if (!c.grounded) return; const f = c.forward(); c.vel.set(f.x * 9, 17, f.z * 9); c.grounded = false; c.setAct('raise', 0.5, 0.2); audio.whoosh(0.5, 0.6); dust(c.pos, 10); c.pendingSlam = () => { ring(c.pos, m.color || 0xffffff, 4, 0.4); dust(c.pos, 12); audio.boom(0.6); addShake(0.3); hitSphere(c.pos.clone().add(V3(0, 0.5, 0)), 3.5, 2 * c.power, c, { knock: 9, heavy: true, strength: true }); }; },
  swing(c, m) { const f = c.forward(); const anchor = c.pos.clone().add(V3(f.x * 6, 9, f.z * 6)); c.swingT = 0.9; c.swingAnchor = anchor; c.vel.set(f.x * 14, 11, f.z * 14); c.grounded = false; c.setAct('swing', 0.9, 0); audio.whoosh(0.5, 1.4); emit('grapple', { c, range: 16 }); },
  climb(c, m) { c.climbWant = true; },
  roll(c, m) { if (c.trav.cd > 0) return; const f = c.forward(); c.vel.x = f.x * 15; c.vel.z = f.z * 15; c.setAct('spin', 0.35, 0.3); c.invuln = Math.max(c.invuln, 0.3); c.trav.cd = 0.5; audio.whoosh(0.25, 1.2); dust(c.pos, 4); },
  iceslide(c, m) { c.iceT = c.iceT > 0 ? 0 : 99; audio.whoosh(0.3, 1.8); },
};

export function throwCarry(c, m = {}) {
  const p = c.carry; if (!p) return; c.carry = null; p.carried = false; const t = aimAt(c, 22); c.setAct('throw', 0.4, 0.25);
  const f = c.forward(); const d = t ? V3(t.pos.x - c.pos.x, 0, t.pos.z - c.pos.z).normalize() : V3(f.x, 0, f.z);
  const from = c.pos.clone().add(V3(0, c.height + 0.8, 0)); const proj = fireProj(c, { kind: 'junk', pos: from, dir: V3(d.x, 0.25, d.z), speed: 22, dmg: (m.dmg || 3) * c.power, gravity: 14, size: 0.01, color: 0xffffff, knock: 10, life: 3 });
  proj.mesh.visible = false; proj.carryProp = p; audio.whoosh(0.4, 0.6);
  const q = new THREE.Quaternion();
  proj.onEnd = (pp) => { p.pos.copy(pp.pos); p.pos.y = Math.max(0, pp.pos.y - 0.5); breakProp(p, c, { dir: d }); emit('explode', { pos: pp.pos.clone(), radius: 3, dmg: (m.dmg || 3) * c.power, by: c }); };
  proj.update = () => { q.setFromEuler(new THREE.Euler(proj.t * 6, 0, proj.t * 3)); setPropMatrix(p, proj.pos.clone().add(V3(0, -0.5, 0)), q); };
  carried.add(proj);
}
const carried = new Set();
export function updateCarried() { for (const p of carried) { if (p.life <= 0 || !p.mesh.parent) { carried.delete(p); continue; } p.update(); } }

export function usePower(c, slot) {
  const m = slot === 'p1' ? c.def.p1 : slot === 'p2' ? c.def.p2 : c.def.trav; if (!m) return false;
  const cd = c.cds[slot] || 0; if (cd > 0 && m.type !== 'toggle') return false; if (m.type === 'toggle' && cd > 0) return false;
  const f = POWERS[m.type]; if (!f) return false;
  if (c.carry && slot !== 'trav') { throwCarry(c, m); return true; }
  f(c, m); c.cds[slot] = (m.cd ?? (m.type === 'toggle' ? 0.35 : 0.3)) * (c.berserkT > 0 ? 0.5 : 1); c.cdMax[slot] = c.cds[slot];
  emit('power', { c, slot, m }); return true;
}

// continuous beam tick
export function beamTick(c, dt) {
  const m = c.beamM; const from = m.from === 'chest' ? c.chestPos() : c.handPos(); const t = aimAt(c, m.range);
  const dir = dirTo(c, t, from); const to = from.clone().addScaledVector(dir, m.range);
  beam(from, to, m.color, m.width * (0.8 + Math.random() * 0.4), 0.05); beam(from, to, 0xffffff, m.width * 0.35, 0.05);
  sparks(from, m.color, 1, 1, { life: 0.2, g: 0 });
  // hit along the beam
  for (const e of G.chars) { if (!hostile(c, e)) continue; const ep = V3(e.pos.x, e.pos.y + e.height * 0.5, e.pos.z); const v = ep.clone().sub(from); const proj = v.dot(dir); if (proj < 0 || proj > m.range) continue; const dd = v.addScaledVector(dir, -proj).length(); if (dd < e.radius + m.width + 0.3) { e._beamAcc = (e._beamAcc || 0) + m.dps * dt * c.power; if (e._beamAcc >= 1) { damage(e, e._beamAcc, c, { color: m.color, knock: 1.5, freeze: m.freeze, burn: m.melt, silent: true }); audio.zap(); e._beamAcc = 0; } else { e.hurtT = 0.1; } sparks(ep, m.color, 1, 3); } }
  if (Math.random() < dt * 8) hitProps(to.clone().lerp(from, 0.3), 1.2, 1, c, {});
  emit('beam', { c, from, to, m, dir });
}
