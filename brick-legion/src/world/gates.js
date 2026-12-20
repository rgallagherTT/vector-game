// Ability gates: objects in the world that only certain tags can use. Each shows its tag icon so Free Play
// exploration reads at a glance. Modes: hold (interact held), hit (opened by an attack), pass (walk-through rule).
import { THREE, G, V3, rnd, emit, on, flatDist } from '../engine/core.js';
import { TAGS, GATES } from '../data/tags.js';
import { hasTag } from '../combat/combat.js';
import { HEROES } from '../data/heroes.js';
import { piece, kitRoot } from './kit.js';
import { plastic, chrome } from '../figures/materials.js';
import { addBox, addBoxC, removeBox } from '../engine/physics.js';
import { sparks, flash, ring, bolt, dust } from '../engine/fx.js';
import { spawnBricks, spawnPips, flyBricks } from '../engine/pools.js';
import * as audio from '../engine/audio.js';

export const gates = [];
export function clearGates() { gates.length = 0; }
const iconCache = {};
function iconTex(tag) {
  if (iconCache[tag]) return iconCache[tag]; const T = TAGS[tag] || { c: '#fff', g: '?' };
  const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
  x.fillStyle = 'rgba(30,24,20,0.85)'; x.beginPath(); x.arc(48, 48, 44, 0, 7); x.fill(); x.lineWidth = 7; x.strokeStyle = T.c; x.stroke();
  x.fillStyle = '#fff'; x.font = 'bold 40px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(T.g, 48, 46);
  x.font = 'bold 13px system-ui, sans-serif'; x.fillStyle = T.c; x.fillText(tag, 48, 80);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return iconCache[tag] = t;
}
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };
export function whoHas(tag) { return HEROES.filter(h => (h.tags || []).includes(tag) && !(tag === 'STRENGTH' && h.strengthLite)).map(h => h.name); }

// type: gate kind (see data/tags.js GATES). opts: { onOpen, label, hold, rot, exit (vent), size, reward }
export function gate(type, x, y, z, opts = {}) {
  const need = opts.need || GATES[type] || []; const g = { type, pos: V3(x, y, z), need, open: false, progress: 0, opts, objs: [], radius: opts.radius || 2.2, hold: opts.hold ?? 0.9 };
  const root = new THREE.Group(); root.position.set(x, y, z); root.rotation.y = opts.rot || 0; kitRoot().add(root); g.root = root;
  const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTex(need[0]), depthTest: true, transparent: true })); icon.scale.setScalar(0.9); icon.position.y = (opts.iconY || 2.6); root.add(icon); g.icon = icon;
  switch (type) {
    case 'handle': { root.add(mesh(new THREE.BoxGeometry(0.4, 1.4, 0.4), plastic(0x555a60), 0, 0.7, 0)); const h = mesh(new THREE.BoxGeometry(0.9, 0.2, 0.2), plastic(0xff7a1a), 0, 1.2, 0.35); root.add(h); g.handle = h; break; }
    case 'terminal': { root.add(mesh(new THREE.BoxGeometry(0.9, 1.2, 0.5), plastic(0xe8e8ec), 0, 0.6, 0)); const s = mesh(new THREE.BoxGeometry(0.7, 0.45, 0.05), plastic(0x3ad0ff, { emissive: 0x3ad0ff, ei: 1.4 }), 0, 1.0, 0.27); root.add(s); g.screen = s; break; }
    case 'electric': { root.add(mesh(new THREE.BoxGeometry(1.2, 1.6, 0.3), plastic(0x333840), 0, 0.8, 0)); const s = mesh(new THREE.BoxGeometry(0.8, 0.8, 0.05), plastic(0x6ad0ff, { emissive: 0x6ad0ff, ei: 0.6 }), 0, 0.9, 0.17); root.add(s); g.screen = s; break; }
    case 'speedSwitch': { root.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.2, 8), chrome(), 0, 0.6, 0)); const t = new THREE.Group(); t.position.y = 1; for (let i = 0; i < 3; i++) { const a = mesh(new THREE.BoxGeometry(1.4, 0.12, 0.12), plastic(0xff9a1f)); a.rotation.y = i * Math.PI / 3; t.add(a); } root.add(t); g.spin = t; break; }
    case 'vent': { root.add(mesh(new THREE.BoxGeometry(1, 0.7, 0.15), plastic(0x8a9098), 0, 0.35, 0)); for (let i = 0; i < 4; i++) root.add(mesh(new THREE.BoxGeometry(0.8, 0.06, 0.05), plastic(0x2a2d32), 0, 0.12 + i * 0.15, 0.09)); g.icon.position.y = 1.4; break; }
    case 'iceBlock': { const p = piece(x, y, z, opts.size?.[0] || 2.4, opts.size?.[1] || 2.6, opts.size?.[2] || 0.6, 0xffe9a0, { mat: new THREE.MeshPhysicalMaterial({ color: 0xffe08a, transparent: true, opacity: 0.75, roughness: 0.05, clearcoat: 1, emissive: 0x6a4a00, emissiveIntensity: 0.3 }) }); g.objs.push(p); g.mode = 'hit'; break; }
    case 'water': { const w = new THREE.Mesh(new THREE.PlaneGeometry(opts.size?.[0] || 6, opts.size?.[1] || 6), new THREE.MeshPhysicalMaterial({ color: 0x2f8fd0, transparent: true, opacity: 0.8, roughness: 0.05, clearcoat: 1 })); w.rotation.x = -Math.PI / 2; w.position.y = 0.05; root.add(w); g.water = w; g.icon.position.y = 1.2; g.radius = Math.max(opts.size?.[0] || 6, opts.size?.[1] || 6) * 0.6; break; }
    case 'laser': { const L = opts.size?.[0] || 3; for (let i = 0; i < 5; i++) { const b = mesh(new THREE.CylinderGeometry(0.03, 0.03, L, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2a2a).multiplyScalar(4), toneMapped: false }), 0, 0.3 + i * 0.45, 0); b.rotation.z = Math.PI / 2; b.castShadow = false; root.add(b); } for (const s of [-1, 1]) root.add(mesh(new THREE.BoxGeometry(0.3, 2.4, 0.3), plastic(0x333840), s * L / 2, 1.2, 0)); g.mode = 'pass'; g.L = L; break; }
    case 'target': { const t = mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.15, 20), plastic(0xffffff), 0, 0, 0); t.rotation.x = Math.PI / 2; root.add(t); for (const [r, c] of [[0.5, 0xd23b3b], [0.3, 0xffffff], [0.14, 0xd23b3b]]) { const q = mesh(new THREE.CylinderGeometry(r, r, 0.17, 20), plastic(c), 0, 0, 0); q.rotation.x = Math.PI / 2; root.add(q); } g.mode = 'hit'; g.icon.position.y = 1.2; break; }
    case 'ghostWall': { const p = piece(x, y, z, opts.size?.[0] || 3, opts.size?.[1] || 3, opts.size?.[2] || 0.5, 0xc8b8ff, { ghost: true, mat: new THREE.MeshPhysicalMaterial({ color: 0xc8b8ff, transparent: true, opacity: 0.45, emissive: 0x6a4aff, emissiveIntensity: 0.4, roughness: 0.2 }) }); p.mesh.rotation.y = opts.rot || 0; g.objs.push(p); g.mode = 'pass'; g.icon.position.y = (opts.size?.[1] || 3) + 0.6; break; }
    case 'seed': { root.add(mesh(new THREE.SphereGeometry(0.6, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), plastic(0x6a4a2a), 0, 0, 0)); root.add(mesh(new THREE.ConeGeometry(0.12, 0.4, 5), plastic(0x62c45a), 0, 0.6, 0)); g.icon.position.y = 1.6; break; }
    case 'grapple': { const r = mesh(new THREE.TorusGeometry(0.5, 0.1, 8, 20), plastic(0xf2e14b, { metal: 0.5 }), 0, 0, 0); root.add(r); g.ring = r; g.icon.position.y = 1.1; g.radius = opts.radius || 9; g.hold = 0; break; }
    case 'rune': { const r = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.3, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xb06cff).multiplyScalar(3.5), toneMapped: false, side: THREE.DoubleSide })); r.rotation.x = -Math.PI / 2; r.position.y = 0.05; root.add(r); g.rune = r; g.icon.position.y = 1.4; break; }
    case 'shieldPanel': { root.add(mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.2, 6), plastic(0x4fae6a, { metal: 0.4 }), 0, 0, 0)).rotation.x = Math.PI / 2; g.mode = 'hit'; g.icon.position.y = 1.4; break; }
    case 'broken': { for (let i = 0; i < 8; i++) root.add(mesh(new THREE.BoxGeometry(0.5, 0.3, 0.25), plastic(0x9a9aa0), rnd(-0.8, 0.8), 0.15, rnd(-0.8, 0.8))).rotation.y = rnd(0, 3); g.mode = 'hit'; g.icon.position.y = 1.4; break; }
    case 'high': g.mode = 'none'; break;
  }
  g.mode = g.mode || 'hold';
  gates.push(g); return g;
}

export function openGate(g, by) {
  if (g.open) return; g.open = true; g.icon.visible = false;
  const p = g.pos.clone().add(V3(0, 1, 0)); flash(p, TAGS[g.need[0]]?.c ? new THREE.Color(TAGS[g.need[0]].c).getHex() : 0xffffff, 3, 0.25, 2); ring(g.pos, 0xffffff, 3, 0.4); sparks(p, 0xffffff, 16, 5); audio.built();
  switch (g.type) {
    case 'handle': g.handle.position.z = 0.9; g.handle.rotation.x = 0.6; audio.clack(4, 0.7); break;
    case 'terminal': g.screen.material = plastic(0x5aff7a, { emissive: 0x5aff7a, ei: 1.6 }); break;
    case 'electric': g.screen.material = plastic(0x9fdcff, { emissive: 0x9fdcff, ei: 2.5 }); break;
    case 'iceBlock': g.objs.forEach(o => { o.remove(false); spawnBricks(o.mesh.position, [0xffe08a, 0xfff3c0], 14, 4); }); audio.release(0.7); break;
    case 'water': { const s = g.opts.size || [6, 6]; g.water.material = new THREE.MeshPhysicalMaterial({ color: 0xcff4ff, roughness: 0.1, clearcoat: 1 }); g.water.position.y = 0.2; g.box = addBoxC(g.pos.x, g.pos.y + 0.1, g.pos.z, s[0], 0.4, s[1], { kind: 'static' }); audio.release(1.8); break; }
    case 'target': audio.ui('ok'); break;
    case 'seed': audio.release(1); break;
    case 'broken': g.root.visible = false; break;
  }
  if (g.opts.reward) spawnPips(p, g.opts.reward);
  emit('gateOpen', { g, by }); if (g.opts.onOpen) g.opts.onOpen(g, by);
}

// per-frame: proximity prompts, hold progress, pass rules. players: array of active player characters
export function updateGates(dt, players) {
  for (const g of gates) {
    if (g.spin && g.progress > 0) g.spin.rotation.y += dt * (g.open ? 3 : 18 * g.progress);
    if (g.ring) g.ring.rotation.y += dt * 2; if (g.rune) g.rune.rotation.z += dt * (g.open ? 4 : 0.6);
    if (g.icon.visible) g.icon.position.y += Math.sin(G.time * 3 + g.pos.x) * 0.002;
    if (g.type === 'laser' && !g.open) laserTick(g, players);
    if (g.open || g.mode !== 'hold') continue;
    let user = null;
    for (const c of players) { if (!c || c.dead) continue; const d = flatDist(c.pos, g.pos); if (d < g.radius && Math.abs(c.pos.y - g.pos.y) < 3.5) { user = c; break; } }
    if (!user) { g.progress = Math.max(0, g.progress - dt); continue; }
    const ok = g.need.some(t => hasTag(user, t)) && (g.type !== 'vent' || user.sizeMode === 'small');
    const verb = { handle: 'Pull', terminal: 'Hack', electric: 'Zap', speedSwitch: 'Spin', vent: 'Crawl in', water: 'Freeze', seed: 'Grow', grapple: 'Grapple', rune: 'Cast' }[g.type] || 'Use';
    if (!ok) { const needTxt = g.type === 'vent' && g.need.some(t => hasTag(user, t)) ? 'Shrink first (traversal button)' : `Needs ${g.need.join(' / ')}: ${g.need.flatMap(whoHas).slice(0, 3).join(', ')}`; emit('prompt', { c: user, text: needTxt, tag: g.need[0], bad: true }); continue; }
    emit('prompt', { c: user, text: `${verb}${g.hold > 0 ? ' (hold F / X)' : ' (F / X)'}`, tag: g.need[0], progress: g.progress });
    const k = user.ctrl; if (k.down.interact || (k.hold.light > 0.25 && !k.pressed.light)) {
      if (g.hold <= 0) { useGate(g, user); continue; }
      const before = g.progress; g.progress += dt / g.hold; user.setAct(g.type === 'handle' ? 'throw' : g.type === 'speedSwitch' ? 'spin' : 'cast', 0.2, 0.15);
      if (Math.floor(before * 6) !== Math.floor(g.progress * 6)) { audio.build(g.progress); if (g.type === 'electric' || g.type === 'terminal') bolt(user.handPos(), g.pos.clone().add(V3(0, 1, 0)), 0x9fdcff, 0.15); }
      if (g.progress >= 1) useGate(g, user);
    }
  }
}
function useGate(g, c) {
  if (g.type === 'vent') { const e = g.opts.exit; if (e) { ring(c.pos, 0x9be04a, 1, 0.3); c.pos.set(e.x, e.y, e.z); c.vel.set(0, 0, 0); ring(c.pos, 0x9be04a, 1, 0.3); audio.whoosh(0.4, 2); } g.progress = 0; if (g.opts.onOpen && !g.used) { g.used = true; g.opts.onOpen(g, c); } return; }
  if (g.type === 'grapple') { const tp = g.pos.clone(); bolt(c.handPos(), tp, 0xfff7c0, 0.4); const d = tp.clone().sub(c.pos); c.vel.set(d.x * 2.2, Math.max(10, d.y * 2.4 + 6), d.z * 2.2); c.grounded = false; c.fly = false; c.setAct('swing', 0.8); audio.whoosh(0.5, 1.6); g.progress = 0; if (!g.used) { g.used = true; if (g.opts.onOpen) g.opts.onOpen(g, c); } return; }
  openGate(g, c);
}
function laserTick(g, players) {
  const R = g.root, cos = Math.cos(R.rotation.y), sin = Math.sin(R.rotation.y);
  for (const c of G.chars) {
    if (c.dead || c.team !== 'hero') continue; const dx = c.pos.x - g.pos.x, dz = c.pos.z - g.pos.z; const lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
    if (Math.abs(lx) < g.L / 2 && Math.abs(lz) < 0.5 + c.radius && c.pos.y < g.pos.y + 2.4) {
      if (c.cloak > 0 || hasTag(c, 'STEALTH') && c.cloak > 0) continue;
      const push = lz >= 0 ? 1 : -1; c.vel.x += sin * push * 14; c.vel.z += cos * push * 14; c.pos.x += sin * push * 0.4; c.pos.z += cos * push * 0.4; sparks(c.pos.clone().add(V3(0, 1, 0)), 0xff2a2a, 10, 5); audio.zap();
      if (c.isPlayer) emit('hint', { tag: 'STEALTH', text: 'Laser grid! Cloak with VEIL to slip through' });
    }
  }
}

// hit-mode gates react to attacks and powers
function nearGate(type, pos, r) { return gates.filter(g => g.type === type && !g.open && g.pos.distanceTo(pos) < r); }
on('beam', ({ c, from, to, m }) => { if (!hasTag(c, 'FIRE')) return; for (const g of gates) { if (g.type !== 'iceBlock' || g.open) continue; const d = segDist(g.pos.clone().add(V3(0, 1.2, 0)), from, to); if (d < 1.8) { g.heat = (g.heat || 0) + G.dt; sparks(g.pos.clone().add(V3(0, 1.2, 0)), 0xffd060, 2, 3); if (g.heat > 0.8) openGate(g, c); } } });
on('areaHit', ({ center, radius, from, o }) => {
  if (!from) return;
  if (hasTag(from, 'FIRE')) for (const g of nearGate('iceBlock', center, radius + 2)) { g.heat = (g.heat || 0) + 0.35; sparks(g.pos.clone().add(V3(0, 1, 0)), 0xffd060, 6, 3); if (g.heat > 0.8) openGate(g, from); }
  if (hasTag(from, 'ICE')) for (const g of nearGate('water', center, radius + 3)) openGate(g, from);
});
on('projWall', ({ p, hit }) => {
  const o = p.owner; if (!o) return;
  for (const g of gates) { if (g.open) continue; const d = g.pos.distanceTo(hit.point);
    if (g.type === 'target' && d < 1.6 && hasTag(o, 'PRECISION')) openGate(g, o);
    if (g.type === 'shieldPanel' && d < 1.8 && hasTag(o, 'SHIELD')) openGate(g, o);
    if (g.type === 'iceBlock' && d < 2 && hasTag(o, 'FIRE')) openGate(g, o); }
});
on('arrowLanded', ({ c, pos }) => { for (const g of gates) if (!g.open && g.type === 'target' && g.pos.distanceTo(pos) < 1.8) openGate(g, c); });
on('rewind', c => { for (const g of nearGate('broken', c.pos, 9)) { flyBricks(g.pos, [0x9a9aa0, 0xd8d8d8], 10, 0.6); setTimeout(() => openGate(g, c), 500); } });
on('iceTrail', ({ c, pos }) => { for (const g of nearGate('water', pos, 3)) openGate(g, c); });
function segDist(p, a, b) { const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq())); return a.clone().addScaledVector(ab, t).distanceTo(p); }
