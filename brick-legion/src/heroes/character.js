// One Character class for heroes, companions, enemies and versus fighters.
// Everyone reads the same ctrl shape: { mx, mz (world move), down{}, pressed{}, hold{} }.
import { THREE, G, V3, clamp, damp, angDiff, emit, rnd, hitstop } from '../engine/core.js';
import { moveBody, world } from '../engine/physics.js';
import { buildFigure, animateFigure, fallApart, rebuild, SHAPES } from '../figures/figure.js';
import { usePower, beamTick, throwCarry, POWERS } from '../combat/powers.js';
import { hitSphere, findTarget, hasTag } from '../combat/combat.js';
import { sparks, dust, ring, flash, addShake } from '../engine/fx.js';
import { spawnPips, spawnBricks } from '../engine/pools.js';
import { heroById } from '../data/heroes.js';
import { setPropMatrix } from '../world/kit.js';
import * as audio from '../engine/audio.js';

export const blankCtrl = () => ({ mx: 0, mz: 0, down: {}, pressed: {}, hold: {}, released: {} });
const GRAV = 30, JUMP = 10.2, COYOTE = 0.11, BUFFER = 0.13;
const _q = new THREE.Quaternion(), _e = new THREE.Euler();

export class Character {
  constructor(def, o = {}) {
    this.team = o.team || 'hero'; this.isPlayer = !!o.isPlayer; this.ai = o.ai || null; this.ctrl = blankCtrl();
    this.pos = (o.pos || V3()).clone(); this.vel = V3(); this.yaw = o.yaw || 0; this.grounded = false; this.phased = false; this.noGround = !!o.noGround;
    this.cds = {}; this.cdMax = {}; this.trav = { cd: 0 };
    this.stun = 0; this.freeze = 0; this.burn = 0; this.rootT = 0; this.hurtT = 0; this.invuln = 0; this.cloak = 0; this.phaseT = 0; this.rune = 0;
    this.act = null; this.actT = 0; this.actDur = 0; this.actLock = 0; this.combo = 0; this.comboT = 0; this.coyote = 0; this.jumpBuf = 0; this.jumps = 0;
    this.combatT = 0; this.dead = false; this.downed = false; this.fly = false; this.speedMode = false; this.sizeMode = 'normal'; this.sizeT = 0;
    this.safePos = this.pos.clone(); this.lives = o.lives ?? Infinity; this.hearts = o.hearts ?? 4;
    this.versus = !!o.versus;
    this.setDef(def, o);
    G.chars.push(this);
  }
  setDef(def, o = {}) {
    if (def.duo) { this.duoDef = def; this.duoIdx = this.duoIdx || 0; def = heroById(def.duo[this.duoIdx]); }
    if (this.rig) G.scene.remove(this.rig.root);
    this.def = def; this.rig = def.shape && SHAPES[def.shape] ? SHAPES[def.shape](def) : buildFigure(def); G.scene.add(this.rig.root);
    const big = def.body === 'big', small = def.body === 'small';
    this.baseRadius = def.radius || (big ? 0.75 : small ? 0.3 : 0.45); this.baseHeight = def.height || (big ? 2.9 : small ? 1.2 : 1.95);
    this.radius = this.baseRadius; this.height = this.baseHeight;
    const st = def.stats || {}; this.speed = 7.8 * (st.speed || 1); this.jumpV = JUMP * (st.jump || 1); this.power = st.power || 1;
    if (o.hp) this.maxHp = o.hp; else if (!this.maxHp) this.maxHp = this.versus ? 100 : this.team === 'hero' ? 4 : (def.hp || 3);
    if (this.hp === undefined || o.hp) this.hp = this.maxHp;
    this.friendly = !!def.friendly; this.fly = this.fly && this.canFly();
  }
  get r() { return this.radius; }
  get h() { return this.height; }
  get id() { return this.duoDef ? this.duoDef.id : this.def.id; }
  canFly() { return [this.def.trav].some(m => m && m.type === 'toggle' && m.kind === 'fly'); }
  forward() { return V3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  handPos(side = 1) { const f = this.forward(), s = this.rig.baseScale * (this.sizeMul || 1); return V3(this.pos.x + f.x * 0.6 * s + Math.cos(this.yaw) * 0.35 * side * s, this.pos.y + 1.2 * s, this.pos.z + f.z * 0.6 * s - Math.sin(this.yaw) * 0.35 * side * s); }
  chestPos() { const f = this.forward(), s = this.rig.baseScale * (this.sizeMul || 1); return V3(this.pos.x + f.x * 0.35 * s, this.pos.y + 1.05 * s, this.pos.z + f.z * 0.35 * s); }
  setAct(a, dur, lock = 0) { this.act = a; this.actT = 0; this.actDur = dur; this.actLock = Math.max(this.actLock, lock); }
  swapDuo() { if (!this.duoDef) return; this.duoIdx = 1 - this.duoIdx; const p = this.pos.clone(); fallApart(this.rig, 2); const d = this.duoDef; this.setDef(d); this.rig.root.visible = false; this.rig.hidden = true; rebuild(this.rig, p, null, 0.35); audio.swap(); }
  setSize(mode, dur = 0) {
    this.sizeMode = mode; this.sizeT = dur; const mul = mode === 'small' ? 0.32 : mode === 'giant' ? 2.3 : 1; this.sizeMul = mul;
    this.radius = this.baseRadius * mul; this.height = this.baseHeight * mul; ring(this.pos, 0x9be04a, 2 * mul, 0.4); audio.release(mode === 'small' ? 2 : 0.5); this.rig.squash = -0.6;
    if (mode === 'giant') { addShake(0.4); this.dmgMul = 2.5; } else this.dmgMul = 1;
  }

  update(dt) {
    const c = this.ctrl, r = this.rig;
    // timers
    for (const k in this.cds) if (this.cds[k] > 0) this.cds[k] -= dt;
    this.trav.cd -= dt; this.dodgeCd = (this.dodgeCd || 0) - dt; this.hurtT -= dt; this.invuln -= dt; this.stun -= dt; this.freeze -= dt; this.rootT -= dt; this.combatT -= dt; this.actLock -= dt; this.comboT -= dt;
    if (this.cloak > 0) { this.cloak -= dt; if (this.cloak <= 0) emit('uncloak', this); }
    if (this.phaseT > 0) this.phaseT -= dt; this.phased = this.phaseT > 0;
    if (this.rune > 0) this.rune -= dt; if (this.rallyT > 0) this.rallyT -= dt; if (this.berserkT > 0) this.berserkT -= dt; if (this.focusT > 0) this.focusT -= dt; if (this.chickenT > 0) this.chickenT -= dt;
    if (this.regenT > 0) { this.regenT -= dt; this._rg = (this._rg || 0) + dt; if (this._rg > (this.versus ? 0.2 : 1)) { this._rg = 0; this.hp = Math.min(this.maxHp, this.hp + 1); sparks(this.pos.clone().add(V3(0, 1, 0)), 0x8dff7a, 4, 2); } }
    if (this.sizeT > 0) { this.sizeT -= dt; if (this.sizeT <= 0) this.setSize('normal'); }
    if (this.burn > 0) { this.burn -= dt; if (Math.random() < dt * 20) sparks(this.pos.clone().add(V3(0, this.height * 0.6, 0)), 0xff7a2a, 1, 2, { g: -4 }); }
    if (this.act) { this.actT += dt / Math.max(0.01, this.actDur); if (this.actT >= 1) { this.act = null; } }
    if (this.dead) { this.updateDead(dt); return; }
    const frozen = this.freeze > 0, stunned = this.stun > 0 || frozen, rooted = this.rootT > 0;
    // movement
    let mx = stunned ? 0 : c.mx, mz = stunned ? 0 : c.mz; if (rooted) { mx *= 0; mz *= 0; }
    const ml = Math.hypot(mx, mz);
    let spd = this.speed * (this.speedMode ? 2.3 : 1) * (this.fly ? 1.45 : 1) * (this.sizeMode === 'small' ? 0.7 : this.sizeMode === 'giant' ? 0.9 : 1) * (this.rallyT > 0 ? 1.15 : 1) * (this.berserkT > 0 ? 1.2 : 1) * (this.iceT > 0 ? 1.7 : 1) * (this.chickenT > 0 ? 0.5 : 1);
    if (this.carry) spd *= 0.8; if (this.actLock > 0 && this.grounded && !this.dashT) spd *= 0.25;
    const k = this.dashT > 0 ? 0 : this.grounded || this.fly ? 16 : 7;
    const tx = mx * spd, tz = mz * spd;
    this.vel.x = damp(this.vel.x, tx, k, dt); this.vel.z = damp(this.vel.z, tz, k, dt);
    if (ml > 0.1 && this.actLock <= 0 && !stunned) { const ty = Math.atan2(mx, mz); this.yaw += angDiff(this.yaw, ty) * Math.min(1, dt * 16); }
    // jump with coyote time + buffer + double jump
    if (this.grounded) { this.coyote = COYOTE; this.jumps = 0; } else this.coyote -= dt;
    if (c.pressed.jump && !stunned) this.jumpBuf = BUFFER; else this.jumpBuf -= dt;
    const agile = this.def.agile || this.def.stats?.jump > 1.05;
    if (this.fly) {
      const want = (c.down.jump ? 1 : 0) - (c.down.heavy && !c.pressed.heavy && c.hold.heavy > 0.25 ? 1 : 0);
      this.vel.y = damp(this.vel.y, want * 9 + Math.sin(G.time * 2) * 0.3, 6, dt);
      if (this.pos.y > 60) this.vel.y = Math.min(0, this.vel.y);
    } else if (this.swingT > 0) {
      this.swingT -= dt; this.vel.y -= GRAV * 0.45 * dt;
    } else if (this.climbing) {
      this.vel.y = c.mx || c.mz ? 6 : 0; if (this.jumpBuf > 0) { this.climbing = false; this.vel.y = this.jumpV; const f = this.forward(); this.vel.x = -f.x * 6; this.vel.z = -f.z * 6; this.jumpBuf = 0; }
    } else {
      if (this.jumpBuf > 0 && (this.coyote > 0 || (this.jumps < (agile ? 2 : 1)))) {
        const dbl = this.coyote <= 0; this.vel.y = this.jumpV * (dbl ? 0.9 : 1) * (this.sizeMode === 'giant' ? 1.3 : 1); this.jumps = dbl ? this.jumps + 1 : 1; if (dbl) this.jumps = 2; this.coyote = 0; this.jumpBuf = 0; this.grounded = false;
        r.squash = -0.45; audio.whoosh(0.15, dbl ? 1.8 : 1.2); if (dbl) { ring(this.pos, 0xffffff, 1.5, 0.3); sparks(this.pos, 0xffffff, 6, 3); } else dust(this.pos, 3);
      }
      const fallMul = this.vel.y < 0 ? 1.55 : (!c.down.jump && this.vel.y > 0 ? 2.2 : 1);
      this.vel.y -= GRAV * fallMul * dt; if (this.vel.y < -32) this.vel.y = -32;
    }
    // actions
    if (!stunned) this.actions(dt);
    if (this.beamT > 0) { this.beamT -= dt; beamTick(this, dt); }
    if (this.dashT > 0) { this.dashT -= dt; const m = this.dashM; const f = this.forward(); if (!m.spin) { this.vel.x = f.x * m.speed; this.vel.z = f.z * m.speed; } else { this.vel.x += c.mx * 30 * dt; this.vel.z += c.mz * 30 * dt; const sp = Math.hypot(this.vel.x, this.vel.z); if (sp > m.speed) { this.vel.x *= m.speed / sp; this.vel.z *= m.speed / sp; } this.yaw += dt * 30; }
      const n = hitSphere(this.pos.clone().add(V3(0, 0.9, 0)), (m.spin ? 2 : 1.3) * (this.sizeMul || 1), m.dmg * this.power, this, { knock: 9, color: m.color, exclude: this.dashHit, heavy: true, strength: hasTag(this, 'STRENGTH') });
      if (Math.random() < 0.5) sparks(this.pos.clone().add(V3(0, 1, 0)), m.color, 2, 2, { g: 0 }); if (m.spin && Math.random() < 0.4) dust(this.pos, 1);
      if (this.dashT <= 0) { this.vel.x *= 0.3; this.vel.z *= 0.3; } }
    if (this.iceT > 0 && this.grounded && Math.hypot(this.vel.x, this.vel.z) > 3) { if (Math.random() < dt * 30) sparks(this.pos, 0xbff4ff, 2, 1, { g: 0, life: 0.6, hdr: 1.2 }); emit('iceTrail', { c: this, pos: this.pos.clone() }); }
    if (this.speedMode && Math.hypot(this.vel.x, this.vel.z) > 10 && Math.random() < dt * 30) sparks(this.pos.clone().add(V3(0, 1, 0)), 0xffd080, 2, 1, { g: 0, life: 0.3 });
    // climbing: climber heroes stick to walls they push into
    const pushing = Math.hypot(c.mx, c.mz) > 0.5;
    // physics
    const body = this; const wasGrounded = this.grounded; const vyBefore = this.vel.y;
    moveBody(body, dt);
    if (this.wallHit && pushing && (this.def.climber || this.def.id === 'threadrunner' || this.climbWant) && !this.fly) { if (!this.climbing) { this.climbing = true; audio.clack(1, 1.4); } }
    else if (this.climbing && (!this.wallHit || !pushing)) { this.climbing = false; if (!this.grounded && this.vel.y > 0) { this.vel.y = 6; const f = this.forward(); this.vel.x = f.x * 4; this.vel.z = f.z * 4; } }
    if (this.climbing && this.grounded && !c.mx && !c.mz) this.climbing = false;
    this.climbWant = false;
    if (this.grounded && !wasGrounded) {
      if (vyBefore < -8) { r.squash = Math.min(0.5, -vyBefore / 40); dust(this.pos, 4); audio.clack(1, 0.8); }
      if (this.pendingSlam) { const f = this.pendingSlam; this.pendingSlam = null; f(); }
      if (this.fly) this.fly = this.fly; // stays flying
      this.swingT = 0;
      if (this.grounded && this.groundBox !== undefined && Math.abs(this.vel.y) < 0.1 && !this.noGround) this.safePos.copy(this.pos);
    }
    if (this.grounded && !this.fly && !this.dashT && this.pos.y > -1) { this._safeT = (this._safeT || 0) + dt; if (this._safeT > 0.5) { this.safePos.copy(this.pos); this._safeT = 0; } }
    if (this.fly && this.grounded && c.mx === 0 && c.mz === 0 && !c.down.jump) { /* hover on ground ok */ }
    if (this.pos.y < world.killY) this.fellOut();
    // carried prop follows overhead
    if (this.carry) { _q.setFromEuler(_e.set(0, this.yaw, 0)); setPropMatrix(this.carry, V3(this.pos.x, this.pos.y + this.height + 0.3, this.pos.z), _q); }
    // anim
    const hs = Math.hypot(this.vel.x, this.vel.z) / 8;
    const st = { speed: frozen ? 0 : hs, grounded: this.grounded || this.climbing, vy: this.vel.y, act: this.climbing ? 'climb' : this.act, actT: this.actT, fly: this.fly && !this.grounded, hurtT: this.hurtT, blink: this.invuln > 0 };
    if (!frozen) (r.custom ? r.custom(r, st, dt, G.time, this) : animateFigure(r, st, dt, G.time));
    this.syncRig();
  }
  syncRig() {
    const r = this.rig; r.root.position.copy(this.pos); r.root.rotation.y = this.yaw;
    const s = r.baseScale * (this.sizeMul || 1); r.root.scale.setScalar(damp(r.root.scale.x, s, 12, G.dt || 0.016));
    if (this.fly && !this.grounded) r.root.rotation.x = Math.min(0.5, Math.hypot(this.vel.x, this.vel.z) / 25); else r.root.rotation.x = 0;
    if (this.chickenT > 0) r.root.rotation.z = Math.sin(G.time * 20) * 0.2; else r.root.rotation.z = 0;
    // cloak: fade the figure; phase: ghostly flicker
    const vis = this.cloak > 0 ? 0.25 : this.phased ? 0.55 : 1;
    if (vis !== this._vis) { this._vis = vis; r.root.traverse(o => { if (o.isMesh) { if (vis < 1) { if (!o.userData.om) { o.userData.om = o.material; o.material = Array.isArray(o.material) ? o.material.map(m => { const x = m.clone(); x.transparent = true; return x; }) : Object.assign(o.material.clone(), { transparent: true }); } (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.opacity = vis); } else if (o.userData.om) { o.material = o.userData.om; o.userData.om = null; } } }); }
    if (this.freeze > 0 && !this._iceShown) { this._iceShown = true; emit('frozen', this); }
    if (this.freeze <= 0) this._iceShown = false;
  }

  actions(dt) {
    const c = this.ctrl;
    if (this.actLock > 0 && !c.pressed.light) { /* allow combo buffering on light */ }
    if (c.pressed.light && !this.beamT) {
      if (this.carry) { throwCarry(this, { dmg: 3 }); return; }
      if (this.actLock <= 0.05 || (this.comboT > 0 && this.actLock < 0.12)) this.lightAttack();
      else this._lightBuf = 0.2;
    } else if (this._lightBuf > 0) { this._lightBuf -= dt; if (this.actLock <= 0.04) { this._lightBuf = 0; this.lightAttack(); } }
    if (c.pressed.dodge && (this.dodgeCd || 0) <= 0 && !this.fly && this.team === 'hero') this.dodge();
    if (c.pressed.heavy && this.actLock <= 0 && !this.fly) this.heavyAttack();
    if (c.pressed.heavy && this.fly && this.actLock <= 0) this.heavyAttack();
    if (c.pressed.p1 && this.actLock <= 0.1) usePower(this, 'p1');
    if (c.pressed.p2 && this.actLock <= 0.1) usePower(this, 'p2');
    if (c.pressed.trav) usePower(this, 'trav');
    if (this.def.trav && this.def.trav.type === 'climb' && c.down.trav) this.climbWant = true;
  }
  // dodge roll: quick burst in the stick direction (or backwards), brief invulnerability, cancels attack recovery
  dodge() {
    const c = this.ctrl; let dx = c.mx, dz = c.mz; if (Math.hypot(dx, dz) < 0.2) { const f = this.forward(); dx = -f.x; dz = -f.z; } const L = Math.hypot(dx, dz) || 1;
    this.vel.x = dx / L * 17; this.vel.z = dz / L * 17; if (this.grounded) this.vel.y = 2.5; this.yaw = Math.atan2(dx, dz);
    this.invuln = Math.max(this.invuln, 0.38); this.actLock = 0.22; this.dodgeCd = 0.55; this.setAct('spin', 0.3, 0.22); this.rig.squash = -0.3;
    dust(this.pos, 8); audio.whoosh(0.35, 1.8); ring(this.pos, 0xffffff, 1.4, 0.25);
    // perfect dodge: an enemy mid-swing right next to you gets staggered and slowed time rewards you
    for (const e of G.chars) if (e.team === 'enemy' && !e.dead && (e.windup > 0 || e.charging > 0) && e.pos.distanceTo(this.pos) < 4.5) { e.windup = 0; if (!e.def.boss) e.stun = Math.max(e.stun, 1.2); sparks(e.pos.clone().add(V3(0, 1.5, 0)), 0x9fe6ff, 14, 5); hitstop(120); emit('toast', { text: 'Perfect dodge!' }); audio.ui('ok'); break; }
  }
  lightAttack() {
    const L = this.def.light || { dmg: 1 }; const fast = L.fast || this.berserkT > 0;
    const seq = L.style === 'kick' ? ['jab1', 'kick', 'jab3'] : ['jab1', 'jab2', 'jab3'];
    this.combo = this.comboT > 0 ? (this.combo + 1) % 3 : 0; const idx = this.combo;
    const dur = (fast ? 0.17 : 0.24) * (idx === 2 ? 1.4 : 1); this.setAct(seq[idx], dur, dur * 0.85); this.comboT = dur + 0.28;
    const t = findTarget(this, 4.5, 0.2); if (t) { this.yaw = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z); const d = this.pos.distanceTo(t.pos); if (d > 1.4 && this.grounded) { const f = this.forward(); this.vel.x += f.x * Math.min(10, d * 3); this.vel.z += f.z * Math.min(10, d * 3); } }
    else if (this.grounded) { const f = this.forward(); this.vel.x += f.x * 3; this.vel.z += f.z * 3; }
    audio.whoosh(0.1, 1.5 + idx * 0.3);
    const s = (this.sizeMul || 1) * this.rig.baseScale;
    setTimeout(() => { if (this.dead) return; const f = this.forward(); const p = V3(this.pos.x + f.x * 1.0 * s, this.pos.y + 1.0 * s, this.pos.z + f.z * 1.0 * s);
      const fin = idx === 2; const n = hitSphere(p, 1.15 * s, (L.dmg || 1) * this.power * (fin ? 1.6 : 1), this, { knock: fin ? 8 : 3, lift: fin ? 4 : 0, color: L.color, heavy: fin, stun: L.stun, freeze: L.freeze, burn: L.burn, strength: false });
      if (!n) sparks(p, 0xffffff, 2, 2, { hdr: 0.8, life: 0.15 }); }, dur * 400);
  }
  heavyAttack() {
    const H = this.def.heavy || { type: 'slam', dmg: 2, radius: 3 }; const str = hasTag(this, 'STRENGTH'); const s = (this.sizeMul || 1) * this.rig.baseScale;
    if (H.type === 'slam' || !this.grounded) {
      this.setAct('heavy', 0.55, 0.5); if (this.grounded) this.vel.y = 7; else this.vel.y = -18;
      audio.charge(0.25);
      this.pendingSlam = () => { const p = this.pos.clone().add(V3(0, 0.4, 0)); const R = (H.radius || 3) * s;
        ring(this.pos, H.color || 0xffffff, R * 1.2, 0.4); dust(this.pos, 10); sparks(p, H.color || 0xffe08a, 18, 7); audio.boom(0.5 + s * 0.2); addShake(0.3 + s * 0.08); hitstop(80);
        hitSphere(p, R, (H.dmg || 2) * this.power, this, { knock: 10, lift: 6, color: H.color, heavy: true, strength: str, freeze: H.freeze });
        if (H.kind === 'thunder') emit('thunderSlam', this); };
      if (this.fly) { this.fly = false; }
    } else if (H.type === 'uppercut') {
      this.setAct('jab3', 0.35, 0.3); audio.whoosh(0.2, 1);
      setTimeout(() => { if (this.dead) return; const f = this.forward(); hitSphere(V3(this.pos.x + f.x * s, this.pos.y + s, this.pos.z + f.z * s), 1.4 * s, (H.dmg || 2) * this.power, this, { knock: 4, lift: 11, color: H.color, heavy: true, strength: str }); }, 120);
    } else if (H.type === 'charge') { POWERS.dash(this, { dmg: H.dmg || 2, speed: 20, dur: 0.3, color: H.color }); this.actLock = 0.35; }
    else if (H.type === 'spin') { this.setAct('spin', 0.45, 0.4); audio.whoosh(0.4, 1.3); const ex = new Set(); for (let i = 0; i < 3; i++) setTimeout(() => { if (!this.dead) hitSphere(this.pos.clone().add(V3(0, 1, 0)), 2.1 * s, (H.dmg || 2) * this.power / 2, this, { knock: 7, color: H.color, exclude: ex, heavy: i === 2, strength: str }); }, 80 + i * 110); }
  }

  die(from, dir, o = {}) {
    if (this.dead) return; this.dead = true; this.fly = false; this.carry = null; this.beamT = 0; this.dashT = 0;
    if (this.isPlayer || this.team === 'hero' || this.versus) audio.clack(5, 0.9); else audio.clack(4, 1.1);
    fallApart(this.rig, 7, dir); addShake(0.3); hitstop(90);
    flash(this.pos.clone().add(V3(0, 1, 0)), 0xffffff, 2.5, 0.2, 1.5);
    if (this.team !== 'hero' && !this.versus) {
      if (this.def.rebuild && !this._rebuilt && !o.finish) { this.downed = true; this.downT = 3; this.rebuildPos = this.pos.clone(); spawnPips(this.pos, Math.floor((this.def.pips || 50) / 2)); emit('downed', this); return; }
      spawnPips(this.pos, this.def.pips || 50); emit('enemyDefeated', { c: this, by: from });
    } else emit('heroDown', { c: this, by: from });
    this.respawnT = this.versus ? 1.6 : 1.5;
  }
  finish(by) { if (!this.downed) return; this.downed = false; spawnBricks(this.rebuildPos, this.def.colors.a, 6, 5); spawnPips(this.rebuildPos, Math.floor((this.def.pips || 50) / 2)); ring(this.rebuildPos, 0xffffff, 1.6, 0.3); audio.clack(3, 1.2); emit('enemyDefeated', { c: this, by }); this.downT = 0; }
  updateDead(dt) {
    if (this.downed) { this.downT -= dt; if (Math.random() < dt * 4) sparks(this.rebuildPos, 0xc04aff, 1, 1.5, { g: -2 }); if (this.downT <= 0) { this.downed = false; this._rebuilt = true; this.hp = 1; rebuild(this.rig, this.rebuildPos, () => { this.dead = false; this.invuln = 0.5; }, 0.6); emit('enemyRebuilt', this); } return; }
    if (this.team !== 'hero' && !this.versus) { this.gone = true; return; }
    if (this.respawnT > 0) { this.respawnT -= dt; if (this.respawnT <= 0) this.respawn(); }
  }
  respawn() {
    const p = this.spawnOverride ? this.spawnOverride() : this.safePos.clone(); this.pos.copy(p); this.vel.set(0, 0, 0); this.hp = this.maxHp; this.setSize('normal'); this.sizeMul = 1;
    this.rig.root.position.copy(p);
    rebuild(this.rig, p, () => { this.dead = false; this.invuln = 1.5; audio.clack(3, 1.4); emit('heroRebuilt', this); }, 0.65);
  }
  fellOut() {
    if (this.dead) return;
    if (this.versus) { emit('ringOut', this); this.hp = 0; this.die(this.lastHitBy, V3(0, 1, 0)); return; }
    // bosses never fall out of the fight: they climb back up onto the middle of the arena
    if (this.def.boss) { this.pos.set(0, 2, 0); this.vel.set(0, 0, 0); this.charging = 0; this.stun = 1.5; flash(this.pos.clone().add(V3(0, 3, 0)), 0xffffff, 4, 0.3); dust(this.pos, 20); audio.boom(0.8); addShake(0.5); return; }
    if (this.team !== 'hero') { this.dead = true; this.gone = true; emit('enemyDefeated', { c: this, by: null }); return; }
    this.hp -= 1; emit('heroFell', this); this.pos.copy(this.safePos); this.pos.y += 0.5; this.vel.set(0, 0, 0); this.invuln = 1; this.fly = false; this.rig.squash = -0.5; audio.hurt();
    if (this.hp <= 0) this.die(null, V3(0, 1, 0));
  }
  destroy() { G.scene.remove(this.rig.root); const i = G.chars.indexOf(this); if (i >= 0) G.chars.splice(i, 1); this.removed = true; }
}
