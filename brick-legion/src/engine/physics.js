// Lightweight AABB world: static boxes in a spatial hash, swept-by-axis character movement with step-up,
// ray casts for projectiles. No WASM, no solver: toy-box action wants crisp and predictable, not realistic.
import { THREE } from './core.js';

const CELL = 8;
const grid = new Map();
export const world = { boxes: new Set(), groundY: 0, killY: -30 };
let stamp = 1;

const key = (i, k) => i * 73856093 ^ k * 19349663;
function cells(b, f) {
  const i0 = Math.floor(b.min.x / CELL), i1 = Math.floor(b.max.x / CELL), k0 = Math.floor(b.min.z / CELL), k1 = Math.floor(b.max.z / CELL);
  for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) f(key(i, k));
}
// box: { min, max, ghost?, solid=true, ref?, tag? }
export function addBox(minX, minY, minZ, maxX, maxY, maxZ, opts = {}) {
  const b = { min: new THREE.Vector3(minX, minY, minZ), max: new THREE.Vector3(maxX, maxY, maxZ), _s: 0, ...opts };
  world.boxes.add(b); cells(b, k => { let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(b); });
  return b;
}
export function addBoxC(cx, cy, cz, sx, sy, sz, opts) { return addBox(cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2, opts); }
export function removeBox(b) {
  if (!b || !world.boxes.has(b)) return; world.boxes.delete(b);
  cells(b, k => { const c = grid.get(k); if (c) { const i = c.indexOf(b); if (i >= 0) c.splice(i, 1); } });
}
export function clearWorld() { world.boxes.clear(); grid.clear(); world.groundY = 0; world.killY = -30; }

const out = [];
export function query(minX, minZ, maxX, maxZ) {
  out.length = 0; stamp++;
  const i0 = Math.floor(minX / CELL), i1 = Math.floor(maxX / CELL), k0 = Math.floor(minZ / CELL), k1 = Math.floor(maxZ / CELL);
  for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) { const c = grid.get(key(i, k)); if (c) for (const b of c) if (b._s !== stamp) { b._s = stamp; out.push(b); } }
  return out;
}

const STEP = 0.4;
// body: { pos, vel, r, h, grounded, phased, noGround }
export function moveBody(body, dt) {
  const p = body.pos, v = body.vel, r = body.r, h = body.h;
  const near = query(p.x - r - Math.abs(v.x * dt) - 1, p.z - r - Math.abs(v.z * dt) - 1, p.x + r + Math.abs(v.x * dt) + 1, p.z + r + Math.abs(v.z * dt) + 1).slice();
  const wasGrounded = body.grounded; body.grounded = false; body.wallHit = null;
  const solid = b => b.solid !== false && !(b.ghost && body.phased);
  // X then Z with step-up
  for (const ax of ['x', 'z']) {
    p[ax] += v[ax] * dt;
    for (const b of near) {
      if (!solid(b)) continue;
      if (p.x + r <= b.min.x || p.x - r >= b.max.x || p.z + r <= b.min.z || p.z - r >= b.max.z || p.y + h <= b.min.y || p.y >= b.max.y) continue;
      if (b.max.y - p.y <= STEP && wasGrounded && !blockedAbove(near, p, r, h, b.max.y, solid)) { p.y = b.max.y; continue; }
      const c = (b.min[ax] + b.max[ax]) / 2;
      if (p[ax] < c) p[ax] = b.min[ax] - r - 1e-4; else p[ax] = b.max[ax] + r + 1e-4;
      body.wallHit = b; v[ax] = 0;
    }
  }
  const py = p.y; p.y += v.y * dt;
  for (const b of near) {
    if (!solid(b)) continue;
    if (p.x + r <= b.min.x || p.x - r >= b.max.x || p.z + r <= b.min.z || p.z - r >= b.max.z || p.y + h <= b.min.y || p.y >= b.max.y) continue;
    if (v.y <= 0 && py >= b.max.y - 0.25) { p.y = b.max.y; v.y = 0; body.grounded = true; body.groundBox = b; }
    else if (v.y > 0 && py + h <= b.min.y + 0.25) { p.y = b.min.y - h; v.y = 0; }
    else { p.y = b.max.y; v.y = Math.max(0, v.y); body.grounded = true; body.groundBox = b; }
  }
  if (!body.noGround && world.groundY !== null && p.y <= world.groundY) { p.y = world.groundY; if (v.y < 0) v.y = 0; body.grounded = true; body.groundBox = null; }
}
function blockedAbove(near, p, r, h, top, solid) {
  for (const b of near) { if (!solid(b)) continue; if (p.x + r <= b.min.x || p.x - r >= b.max.x || p.z + r <= b.min.z || p.z - r >= b.max.z) continue; if (b.min.y < top + h && b.max.y > top + 0.01) return true; }
  return false;
}

// height of the highest surface under (x, z) below y (for debris, pips and drop shadows)
export function groundAt(x, z, y = 999) {
  let g = world.groundY === null ? -999 : world.groundY;
  for (const b of query(x, z, x, z)) { if (b.solid === false) continue; if (x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z && b.max.y <= y + 0.3 && b.max.y > g) g = b.max.y; }
  return g;
}

// slab ray vs boxes; returns { t, box, point, normal } or null
export function raycast(o, d, maxT, ignoreGhost = false) {
  const ex = o.x + d.x * maxT, ez = o.z + d.z * maxT; let best = null;
  for (const b of query(Math.min(o.x, ex), Math.min(o.z, ez), Math.max(o.x, ex), Math.max(o.z, ez))) {
    if (b.solid === false || (b.ghost && ignoreGhost)) continue;
    let t0 = 0, t1 = maxT, n = null;
    let ok = true;
    for (const ax of ['x', 'y', 'z']) {
      const inv = 1 / (d[ax] || 1e-9); let ta = (b.min[ax] - o[ax]) * inv, tb = (b.max[ax] - o[ax]) * inv; let sgn = -1;
      if (ta > tb) { const t = ta; ta = tb; tb = t; sgn = 1; }
      if (ta > t0) { t0 = ta; n = { ax, s: sgn }; } if (tb < t1) t1 = tb; if (t0 > t1) { ok = false; break; }
    }
    if (ok && (!best || t0 < best.t)) best = { t: t0, box: b, n };
  }
  if (!best && world.groundY !== null && d.y < 0) { const t = (world.groundY - o.y) / d.y; if (t >= 0 && t <= maxT) best = { t, box: null, n: { ax: 'y', s: 1 } }; }
  if (best) { best.point = new THREE.Vector3().copy(o).addScaledVector(d, best.t); const nv = new THREE.Vector3(); if (best.n) nv[best.n.ax] = best.n.s; best.normal = nv; }
  return best;
}
