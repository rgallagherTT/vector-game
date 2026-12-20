// Instanced, pooled physics bricks (debris + "fly together" builds) and pips (the currency).
// One draw call for all debris, one per pip colour. Everything fades and recycles; capped for perf.
import { THREE, G, V3, rnd, clamp, emit } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundAt } from './physics.js';
import * as audio from './audio.js';

export function brickGeo(w = 0.5, h = 0.3, d = 0.25, studs = 2) {
  const parts = [new THREE.BoxGeometry(w, h, d)];
  const sp = w / studs;
  for (let i = 0; i < studs; i++) { const s = new THREE.CylinderGeometry(d * 0.32, d * 0.32, h * 0.32, 10); s.translate(-w / 2 + sp * (i + 0.5), h / 2 + h * 0.16, 0); parts.push(s); }
  const g = mergeGeometries(parts.map(p => p.index ? p.toNonIndexed() : p)); g.computeVertexNormals(); return g;
}

// ---------------- debris bricks ----------------
export const MAX_BRICKS = 600;
let bricks, bmesh;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _c = new THREE.Color();
export function initPools(scene) {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  bmesh = new THREE.InstancedMesh(brickGeo(), mat, MAX_BRICKS); bmesh.castShadow = true; bmesh.frustumCulled = false;
  bmesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bricks = [];
  for (let i = 0; i < MAX_BRICKS; i++) { bricks.push({ on: false, p: V3(), v: V3(), r: V3(), w: V3(), life: 0, max: 1, sc: 1, home: null, t: 0, dur: 0, from: V3(), cb: null }); bmesh.setColorAt(i, _c.set(0xffffff)); _m.makeScale(0, 0, 0); bmesh.setMatrixAt(i, _m); }
  scene.add(bmesh);
  initPips(scene);
}
export function resetPools() { for (const b of bricks) b.on = false; for (const p of pips) p.on = false; }
let cursor = 0;
function grab() {
  for (let n = 0; n < MAX_BRICKS; n++) { const i = (cursor + n) % MAX_BRICKS; if (!bricks[i].on) { cursor = i + 1; return i; } }
  // all busy: recycle the oldest-looking (lowest life) loose brick
  let best = -1, bl = 1e9; for (let i = 0; i < MAX_BRICKS; i++) { const b = bricks[i]; if (!b.home && b.life < bl) { bl = b.life; best = i; } }
  return best;
}
const asArr = c => Array.isArray(c) ? c : [c];
// burst of loose bricks: colours can be a single colour or an array
export function spawnBricks(pos, colors, n = 8, power = 5, opts = {}) {
  const cols = asArr(colors); const q = G.quality === 'low' ? 0.5 : 1; n = Math.max(1, Math.round(n * q));
  for (let k = 0; k < n; k++) {
    const i = grab(); if (i < 0) return; const b = bricks[i];
    b.on = true; b.home = null; b.p.set(pos.x + rnd(-0.4, 0.4) * (opts.spread || 1), pos.y + rnd(0, 0.6), pos.z + rnd(-0.4, 0.4) * (opts.spread || 1));
    const a = rnd(0, Math.PI * 2), sp = rnd(0.4, 1) * power;
    b.v.set(Math.cos(a) * sp + (opts.dir ? opts.dir.x * power : 0), rnd(0.5, 1.2) * power * 0.9 + (opts.up || 0), Math.sin(a) * sp + (opts.dir ? opts.dir.z * power : 0));
    b.r.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); b.w.set(rnd(-12, 12), rnd(-12, 12), rnd(-12, 12));
    b.life = b.max = opts.life || rnd(2.2, 3.4); b.sc = (opts.scale || 1) * rnd(0.8, 1.25);
    bmesh.setColorAt(i, _c.set(cols[k % cols.length]));
  }
  bmesh.instanceColor.needsUpdate = true;
}
// bricks fly in from around `to` and snap together over dur; cb fires when the last lands
export function flyBricks(to, colors, n, dur = 0.8, cb, opts = {}) {
  const cols = asArr(colors); let left = n;
  for (let k = 0; k < n; k++) {
    const i = grab(); if (i < 0) { left--; continue; } const b = bricks[i];
    b.on = true; b.home = V3(to.x + rnd(-1, 1) * (opts.size || 0.6), to.y + rnd(0, 1) * (opts.height || 1.2), to.z + rnd(-1, 1) * (opts.size || 0.6));
    const a = rnd(0, Math.PI * 2), rr = rnd(2, 5) * (opts.radius || 1);
    b.from.set(to.x + Math.cos(a) * rr, to.y + rnd(0, 3), to.z + Math.sin(a) * rr); if (opts.from) b.from.copy(opts.from).add(V3(rnd(-0.5, 0.5), rnd(0, 1), rnd(-0.5, 0.5)));
    b.p.copy(b.from); b.t = -k * (dur * 0.5 / n); b.dur = dur * 0.6; b.life = b.max = 9; b.sc = (opts.scale || 1); b.r.set(rnd(0, 6), rnd(0, 6), 0);
    b.cb = () => { left--; if (k % 3 === 0) audio.clack(1, 1 + (n - left) / n); if (left <= 0 && cb) { cb(); cb = null; } };
    bmesh.setColorAt(i, _c.set(cols[k % cols.length]));
  }
  bmesh.instanceColor.needsUpdate = true;
  if (left <= 0 && cb) cb();
}
export function liveBricks() { let n = 0; for (const b of bricks) if (b.on) n++; return n; }

function updateBricks(dt) {
  for (let i = 0; i < MAX_BRICKS; i++) {
    const b = bricks[i]; if (!b.on) continue;
    if (b.home) {
      b.t += dt; const u = clamp(b.t / b.dur, 0, 1);
      if (b.t < 0) { _m.makeScale(0, 0, 0); bmesh.setMatrixAt(i, _m); continue; }
      const e = 1 - Math.pow(1 - u, 3); b.p.lerpVectors(b.from, b.home, e); b.p.y += Math.sin(u * Math.PI) * 1.2;
      _e.set(b.r.x * (1 - e), b.r.y * (1 - e), 0); _q.setFromEuler(_e); _s.setScalar(b.sc * (0.6 + 0.4 * e));
      _m.compose(b.p, _q, _s); bmesh.setMatrixAt(i, _m);
      if (u >= 1) { b.on = false; b.home = null; _m.makeScale(0, 0, 0); bmesh.setMatrixAt(i, _m); if (b.cb) { const f = b.cb; b.cb = null; f(); } }
      continue;
    }
    b.life -= dt; if (b.life <= 0) { b.on = false; _m.makeScale(0, 0, 0); bmesh.setMatrixAt(i, _m); continue; }
    b.v.y -= 22 * dt; b.p.addScaledVector(b.v, dt); b.r.addScaledVector(b.w, dt);
    const g = groundAt(b.p.x, b.p.z, b.p.y + 0.2);
    if (b.p.y < g + 0.08) {
      if (g < -100) { /* falling into the void */ } else {
        b.p.y = g + 0.08; if (b.v.y < -2.5 && Math.random() < 0.15) audio.clack(1, 1.3);
        b.v.y = -b.v.y * 0.35; b.v.x *= 0.6; b.v.z *= 0.6; b.w.multiplyScalar(0.6);
        if (Math.abs(b.v.y) < 0.8) { b.v.y = 0; b.w.set(0, 0, 0); b.r.x = Math.round(b.r.x / (Math.PI / 2)) * Math.PI / 2; b.r.z = Math.round(b.r.z / (Math.PI / 2)) * Math.PI / 2; }
      }
    }
    _e.set(b.r.x, b.r.y, b.r.z); _q.setFromEuler(_e);
    const fade = clamp(b.life / 0.5, 0, 1); _s.setScalar(b.sc * fade);
    _m.compose(b.p, _q, _s); bmesh.setMatrixAt(i, _m);
  }
  bmesh.instanceMatrix.needsUpdate = true;
}

// ---------------- pips ----------------
export const PIP_TYPES = [
  { v: 10000, c: 0xb05cff, e: 0x6a1fd0, s: 1.6 },
  { v: 1000, c: 0x3d8bff, e: 0x1250c0, s: 1.35 },
  { v: 100, c: 0xffc62e, e: 0xa06a00, s: 1.15 },
  { v: 10, c: 0xdfe6ee, e: 0x555a60, s: 1 },
];
const MAX_PIPS = 260; let pips = [], pmeshes = [];
const pipState = { combo: 0, comboT: 0, mult: 1, banked: 0 };
export const pipHud = pipState;
function initPips(scene) {
  // a pip is a chunky round 1x1 "stud" tile: cylinder with a smaller stud on top
  const g = mergeGeometries([new THREE.CylinderGeometry(0.2, 0.2, 0.07, 16).toNonIndexed(), (() => { const s = new THREE.CylinderGeometry(0.11, 0.11, 0.07, 14).toNonIndexed(); s.translate(0, 0.07, 0); return s; })()]);
  g.rotateX(Math.PI / 2); g.computeVertexNormals();
  pips = []; pmeshes = PIP_TYPES.map(t => {
    const m = new THREE.InstancedMesh(g, new THREE.MeshPhysicalMaterial({ color: t.c, metalness: 0.85, roughness: 0.18, clearcoat: 1, emissive: t.e, emissiveIntensity: 0.35 }), MAX_PIPS);
    m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < MAX_PIPS; i++) { _m.makeScale(0, 0, 0); m.setMatrixAt(i, _m); } scene.add(m); return m;
  });
  for (let t = 0; t < PIP_TYPES.length; t++) for (let i = 0; i < MAX_PIPS; i++) pips.push({ on: false, t, i, p: V3(), v: V3(), age: 0, spin: rnd(0, 6) });
}
// spray a value as a mix of pip denominations
export function spawnPips(pos, value, power = 4) {
  if (value <= 0) return; let left = value; let count = 0;
  for (let t = 0; t < PIP_TYPES.length && count < 30; t++) { const v = PIP_TYPES[t].v; while (left >= v && count < 30) { left -= v; count++; spawnPip(pos, t, power); } }
}
function spawnPip(pos, t, power) {
  const p = pips.find(x => !x.on && x.t === t); if (!p) return;
  p.on = true; p.age = 0; p.p.copy(pos); p.p.y += 0.5; const a = rnd(0, 6.283), s = rnd(0.3, 1) * power * 0.6;
  p.v.set(Math.cos(a) * s, rnd(4, 7), Math.sin(a) * s);
}
export function nearestCollector(p) {
  let best = null, bd = 1e9; for (const s of G.players) { const c = s.char; if (!c || c.dead) continue; const d = c.pos.distanceToSquared(p); if (d < bd) { bd = d; best = c; } } return best;
}
function updatePips(dt) {
  pipState.comboT -= dt; if (pipState.comboT <= 0) pipState.combo = 0;
  const dirty = new Set();
  for (const p of pips) {
    if (!p.on) continue; dirty.add(p.t); p.age += dt; p.spin += dt * 5;
    const c = nearestCollector(p.p);
    if (c && p.age > 0.35) {
      const tgt = c.pos.clone(); tgt.y += 1; const d = tgt.distanceTo(p.p);
      const R = 4.5 + (G.save && G.save.cheats && G.save.cheats.magnet ? 6 : 0);
      if (d < R) { const k = 1 - d / R; p.v.lerp(tgt.sub(p.p).normalize().multiplyScalar(16 + 10 * k), Math.min(1, dt * (6 + 14 * k))); }
      if (d < 0.7) { collect(p, c); continue; }
    }
    p.v.y -= 18 * dt; p.p.addScaledVector(p.v, dt);
    const g = groundAt(p.p.x, p.p.z, p.p.y + 0.3); if (p.p.y < g + 0.22 && g > -100) { p.p.y = g + 0.22; p.v.y = Math.abs(p.v.y) * 0.45; p.v.x *= 0.8; p.v.z *= 0.8; }
    if (p.age > 20 || p.p.y < -40) { p.on = false; _m.makeScale(0, 0, 0); pmeshes[p.t].setMatrixAt(p.i, _m); continue; }
    const blink = p.age > 16 && Math.floor(p.age * 8) % 2 ? 0 : 1;
    _e.set(0, p.spin, 0); _q.setFromEuler(_e); _s.setScalar(PIP_TYPES[p.t].s * blink * Math.min(1, p.age * 6));
    _m.compose(p.p, _q, _s); pmeshes[p.t].setMatrixAt(p.i, _m);
  }
  for (const t of dirty) pmeshes[t].instanceMatrix.needsUpdate = true;
}
function collect(p, c) {
  p.on = false; _m.makeScale(0, 0, 0); pmeshes[p.t].setMatrixAt(p.i, _m); pmeshes[p.t].instanceMatrix.needsUpdate = true;
  pipState.combo++; pipState.comboT = 1.3;
  const comboMult = pipState.combo >= 40 ? 4 : pipState.combo >= 20 ? 3 : pipState.combo >= 8 ? 2 : 1;
  const cheat = G.save && G.save.cheats ? (G.save.cheats.x2 ? 2 : 1) * (G.save.cheats.x4 ? 4 : 1) : 1;
  pipState.mult = comboMult * cheat;
  const v = PIP_TYPES[p.t].v * pipState.mult;
  audio.tink(PIP_TYPES[p.t].v);
  emit('pips', { amount: v, by: c, pos: p.p });
}
export function updatePools(dt) { updateBricks(dt); updatePips(dt); }
