// Brick figure builder + procedural animation rig.
// Our figure (original): square head with ONE stud, hexagonal chest, mitten hands, block legs.
import { THREE, rnd, clamp, lerp, V3 } from '../engine/core.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { plastic, chrome, goldM, faceTexture, emblemTexture } from './materials.js';
import { spawnBricks, flyBricks } from '../engine/pools.js';

export const SHAPES = {}; // custom rig builders (drones, mechs) registered by enemies/
const GC = new Map();
const geo = (k, f) => { let g = GC.get(k); if (!g) GC.set(k, g = f()); return g; };
const rbox = (w, h, d, r = 0.05) => geo(`rb${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 2, r));
const cyl = (rt, rb, h, s = 12) => geo(`cy${rt},${rb},${h},${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));
const hexChest = () => geo('hex', () => { const g = new THREE.CylinderGeometry(0.34, 0.42, 0.62, 6, 1); g.rotateY(Math.PI / 6); g.scale(1, 1, 0.62); return g; });
// heroes get a V-taper: broad shoulders, narrow waist, deeper chest
const heroChest = () => geo('hexH', () => { const g = new THREE.CylinderGeometry(0.5, 0.33, 0.66, 6, 1); g.rotateY(Math.PI / 6); g.scale(1, 1, 0.66); return g; });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };
const hex = c => typeof c === 'string' ? new THREE.Color(c).getHex() : c;

// def: { colors: { a, b, c, skin }, body, face, emblem, acc: [] , scale }
export function buildFigure(def) {
  const C = def.colors || {}; const A = hex(C.a ?? 0xd23b3b), B = hex(C.b ?? 0x2b2f3a), Cc = hex(C.c ?? 0xffd23a), skin = hex(C.skin ?? 0xffd25a);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const big = def.body === 'big', small = def.body === 'small'; const H = def.heroic !== false;
  const parts = []; const reg = (o, col) => { o.userData.col = col; parts.push(o); return o; };
  const mA = plastic(A), mB = plastic(B), mC = plastic(Cc), mS = plastic(skin);
  // legs (block) + hips
  const hips = new THREE.Group(); hips.position.y = 0.62; body.add(hips);
  reg(hips.add(mesh(rbox(0.7, 0.16, 0.38, 0.04), mB, 0, 0.02, 0)) && hips.children[0], B);
  const leg = (side) => { const p = new THREE.Group(); p.position.set(side * 0.18, 0, 0); hips.add(p);
    const l = reg(mesh(rbox(0.32, 0.5, 0.36, 0.05), def.legsA ? mA : mB, 0, -0.3, 0), def.legsA ? A : B); p.add(l);
    const f = reg(mesh(rbox(0.32, 0.1, 0.42, 0.03), plastic(hex(C.boots ?? B)), 0, -0.57, 0.03), hex(C.boots ?? B)); p.add(f); return p; };
  const legL = leg(-1), legR = leg(1);
  if (H) { for (const L of [legL, legR]) { L.scale.set(1.08, 1.14, 1.05); L.position.x *= 1.15; } }
  // torso (hex chest) with emblem print on the front
  const hipY = H ? 0.7 : 0.62, torY = H ? 0.8 : 0.7; hips.position.y = hipY;
  const torso = new THREE.Group(); torso.position.y = torY; body.add(torso);
  const chestMats = [mA, mA, mA]; // cylinder groups: side, top, bottom
  const chest = reg(mesh(H ? heroChest() : hexChest(), chestMats, 0, H ? 0.33 : 0.31, 0), A); torso.add(chest);
  if (H) { // pec plates + abs band + belt give a sculpted, armoured silhouette
    const pecM = plastic(A, { rough: 0.25 }); for (const sx of [-1, 1]) { const pc = reg(mesh(rbox(0.3, 0.2, 0.08, 0.04), pecM, sx * 0.16, 0.48, 0.27), A); pc.rotation.y = sx * 0.18; torso.add(pc); }
    torso.add(reg(mesh(rbox(0.5, 0.08, 0.5, 0.03), plastic(B), 0, 0.02, 0), B));
  }
  if (def.emblem !== false) {
    const em = new THREE.Mesh(geo('embP', () => new THREE.PlaneGeometry(0.42, 0.42)), new THREE.MeshPhysicalMaterial({ map: emblemTexture(A, hex(C.c ?? 0xffffff), def.emblem || 'diamond'), roughness: 0.34, clearcoat: 0.75, transparent: false }));
    if (H) { em.scale.setScalar(1.15); em.position.set(0, 0.3, 0.31); em.rotation.x = 0.14; } else { em.position.set(0, 0.33, 0.245); em.rotation.x = -0.07; } torso.add(em); em.userData.col = A;
  }
  // head: rounded square + ONE stud
  const head = new THREE.Group(); head.position.y = H ? 0.92 : 0.9; if (H) head.scale.setScalar(0.92); torso.add(head);
  const headCol = hex(C.head ?? skin);
  const hm = reg(mesh(rbox(0.5, 0.46, 0.5, 0.09), plastic(headCol), 0, 0.25, 0), headCol); head.add(hm);
  const stud = reg(mesh(cyl(0.13, 0.13, 0.1, 16), plastic(headCol), 0, 0.53, 0), headCol); head.add(stud);
  const face = new THREE.Mesh(geo('faceP', () => new THREE.PlaneGeometry(0.44, 0.4)), new THREE.MeshPhysicalMaterial({ map: faceTexture(def.face || 'smile', '#' + new THREE.Color(headCol).getHexString(), def.faceX || {}), roughness: 0.34, clearcoat: 0.75 }));
  face.position.set(0, 0.25, 0.252); head.add(face);
  // arms: angled cylinder + mitten hand
  const arm = (side) => { const sh = new THREE.Group(); sh.position.set(side * (H ? 0.56 : 0.4), H ? 0.56 : 0.55, 0); if (H) sh.scale.set(1.2, 1.08, 1.2); torso.add(sh);
    if (H) { const dl = reg(mesh(geo('delt', () => new THREE.SphereGeometry(0.15, 12, 8)), def.armsB ? mB : mA, 0, -0.02, 0), def.armsB ? B : A); dl.scale.set(1, 0.85, 1); sh.add(dl); }
    const a = reg(mesh(cyl(0.1, 0.12, 0.48, 10), def.armsB ? mB : mA, 0, -0.22, 0), def.armsB ? B : A); a.rotation.z = side * 0.12; sh.add(a);
    const handCol = hex(C.hands ?? skin);
    const h = reg(mesh(rbox(0.2, 0.22, 0.22, 0.07), plastic(handCol), side * 0.03, -0.5, 0.02), handCol); sh.add(h);
    const thumb = mesh(rbox(0.08, 0.1, 0.08, 0.03), plastic(handCol), -side * 0.11, -0.46, 0.06); sh.add(thumb); return sh; };
  const armL = arm(-1), armR = arm(1);
  const rig = { root, body, hips, legL, legR, torso, head, armL, armR, chest, parts, def, phase: 0, squash: 0, pose: {}, held: null, accs: {}, heroic: H, hipY, torY };
  addAccessories(rig, def.acc || [], { A, B, Cc, skin, headCol });
  const s = (def.scale || 1) * (big ? 1.5 : small ? 0.62 : 1);
  root.scale.setScalar(s); rig.baseScale = s;
  if (big) { torso.scale.set(1.25, 1.05, 1.2); armL.scale.setScalar(1.25); armR.scale.setScalar(1.25); }
  root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return rig;
}

function addAccessories(rig, list, P) {
  const { head, torso, armL, armR, legL, legR, hips } = rig;
  const col = (c, d) => hex(c ?? d);
  for (const a0 of list) {
    const a = typeof a0 === 'string' ? { k: a0 } : a0; const c = col(a.c, P.B); const m = a.metal === 'gold' ? goldM() : a.metal ? chrome() : plastic(c, { emissive: a.glow ? c : 0, ei: a.glow || 1 });
    const add = (par, o, colr = c) => { o.userData.col = colr; o.castShadow = true; par.add(o); rig.parts.push(o); return o; };
    switch (a.k) {
      case 'helmet': add(head, mesh(rbox(0.56, 0.32, 0.56, 0.1), m, 0, 0.42, -0.02)); break;
      case 'hood': { add(head, mesh(rbox(0.58, 0.52, 0.42, 0.12), m, 0, 0.27, -0.1)); break; }
      case 'hair': add(head, mesh(rbox(0.54, 0.16, 0.54, 0.06), m, 0, 0.52, -0.02)); add(head, mesh(rbox(0.54, 0.3, 0.1, 0.04), m, 0, 0.3, -0.24)); break;
      case 'longhair': add(head, mesh(rbox(0.56, 0.18, 0.56, 0.07), m, 0, 0.52, -0.02)); add(head, mesh(rbox(0.58, 0.62, 0.14, 0.05), m, 0, 0.12, -0.26)); break;
      case 'mohawk': add(head, mesh(rbox(0.1, 0.22, 0.46, 0.04), m, 0, 0.62, 0)); break;
      case 'visor': add(head, mesh(rbox(0.52, 0.12, 0.08, 0.03), plastic(c, { emissive: c, ei: 1.6 }), 0, 0.3, 0.27)); break;
      case 'goggles': add(head, mesh(rbox(0.54, 0.1, 0.06, 0.03), plastic(0x2a2a2a), 0, 0.33, 0.26)); for (const s of [-1, 1]) add(head, mesh(cyl(0.08, 0.08, 0.06, 14), plastic(c, { metal: 0.6 }), s * 0.12, 0.33, 0.3)).rotation.x = Math.PI / 2; break;
      case 'ears': for (const s of [-1, 1]) add(head, mesh(geo('ear', () => new THREE.ConeGeometry(0.1, 0.2, 4)), m, s * 0.18, 0.56, 0)); break;
      case 'horns': for (const s of [-1, 1]) { const h = add(head, mesh(geo('horn', () => new THREE.ConeGeometry(0.06, 0.3, 6)), m, s * 0.22, 0.58, 0)); h.rotation.z = -s * 0.5; } break;
      case 'crown': for (let i = 0; i < 5; i++) add(head, mesh(geo('crn', () => new THREE.ConeGeometry(0.05, 0.16, 4)), m, -0.2 + i * 0.1, 0.6, 0.2)); break;
      case 'antenna': add(head, mesh(cyl(0.02, 0.02, 0.3, 6), m, 0.16, 0.66, 0)); add(head, mesh(geo('ball', () => new THREE.SphereGeometry(0.05, 10, 8)), plastic(c, { emissive: c, ei: 2 }), 0.16, 0.82, 0)); break;
      case 'cape': { const g = new THREE.Group(); g.position.set(0, rig.heroic ? 0.64 : 0.62, rig.heroic ? -0.3 : -0.2); if (rig.heroic) g.scale.set(1.35, 1.15, 1); torso.add(g); const cp = add(g, mesh(geo('cape', () => { const b = new THREE.BoxGeometry(0.7, 1.0, 0.04, 1, 6, 1); b.translate(0, -0.5, 0); return b; }), m, 0, 0, 0)); rig.cape = g; cp.userData.cape = 1; break; }
      case 'collar': add(torso, mesh(rbox(0.7, 0.18, 0.42, 0.05), m, 0, 0.64, -0.02)); break;
      case 'jacket': for (const s of [-1, 1]) add(torso, mesh(rbox(0.2, 0.62, 0.06, 0.02), m, s * 0.24, 0.32, 0.23)); add(torso, mesh(rbox(0.72, 0.16, 0.42, 0.04), m, 0, 0.66, -0.02)); break;
      case 'belt': add(torso, mesh(rbox(0.86, 0.1, 0.56, 0.03), m, 0, 0.04, 0)); add(torso, mesh(rbox(0.14, 0.12, 0.06, 0.02), goldM(), 0, 0.04, 0.27)); break;
      case 'toolbelt': add(torso, mesh(rbox(0.88, 0.12, 0.58, 0.03), m, 0, 0.04, 0)); for (const s of [-1, 1]) add(torso, mesh(rbox(0.12, 0.16, 0.12, 0.03), m, s * 0.36, -0.04, 0.2)); break;
      case 'backpack': add(torso, mesh(rbox(0.5, 0.5, 0.2, 0.05), m, 0, 0.36, -0.3)); for (const s of [-1, 1]) add(torso, mesh(cyl(0.07, 0.09, 0.2, 10), chrome(), s * 0.15, 0.08, -0.32)); rig.jets = true; break;
      case 'jetboots': for (const L of [legL, legR]) add(L, mesh(rbox(0.36, 0.18, 0.46, 0.04), m, 0, -0.52, 0)); rig.jets = true; break;
      case 'shoulders': for (const [s, A] of [[-1, armL], [1, armR]]) add(A, mesh(rbox(0.3, 0.14, 0.34, 0.05), m, s * 0.03, 0.04, 0)); break;
      case 'shield': { const g = new THREE.Group(); g.position.set(-0.08, -0.32, 0.12); armL.add(g); const s = add(g, mesh(geo('kite', () => { const sh = new THREE.Shape(); sh.moveTo(0, 0.34); sh.lineTo(0.26, 0.18); sh.lineTo(0.22, -0.12); sh.lineTo(0, -0.38); sh.lineTo(-0.22, -0.12); sh.lineTo(-0.26, 0.18); sh.closePath(); const e = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }); return e; }), m, 0, 0, 0)); s.rotation.y = -Math.PI / 2; add(g, mesh(cyl(0.1, 0.1, 0.03, 6), plastic(col(a.c2, P.Cc), { metal: 0.6 }), -0.05, 0, 0)).rotation.z = Math.PI / 2; rig.accs.shield = g; break; }
      case 'trident': { const g = new THREE.Group(); g.position.set(0, -0.5, 0.05); armR.add(g); add(g, mesh(cyl(0.025, 0.025, 1.5, 8), chrome(), 0, 0.3, 0)); for (const x of [-0.1, 0, 0.1]) add(g, mesh(geo('tip', () => new THREE.ConeGeometry(0.035, 0.22, 6)), chrome(), x, 1.12 + (x ? 0 : 0.05), 0)); add(g, mesh(rbox(0.26, 0.04, 0.04, 0.01), chrome(), 0, 1.0, 0)); rig.accs.weapon = g; break; }
      case 'staff': { const g = new THREE.Group(); g.position.set(0, -0.5, 0.05); armR.add(g); add(g, mesh(cyl(0.03, 0.03, 1.4, 8), m, 0, 0.25, 0)); add(g, mesh(geo('orb', () => new THREE.IcosahedronGeometry(0.1, 0)), plastic(col(a.c2, P.Cc), { emissive: col(a.c2, P.Cc), ei: 2 }), 0, 1.0, 0)); rig.accs.weapon = g; break; }
      case 'bow': { const g = new THREE.Group(); g.position.set(0, -0.5, 0.06); armL.add(g); add(g, mesh(geo('bowT', () => new THREE.TorusGeometry(0.42, 0.025, 6, 16, Math.PI)), m, 0, 0, 0)).rotation.z = Math.PI / 2; rig.accs.weapon = g; add(torso, mesh(cyl(0.08, 0.08, 0.5, 8), plastic(P.B), 0.15, 0.4, -0.28)).rotation.z = 0.4; break; }
      case 'blasters': for (const A of [armL, armR]) add(A, mesh(rbox(0.1, 0.12, 0.3, 0.02), m, 0, -0.5, 0.18)); break;
      case 'batons': for (const A of [armL, armR]) { const b = add(A, mesh(cyl(0.025, 0.025, 0.5, 6), plastic(c, { emissive: 0x4fd0ff, ei: 0.6 }), 0, -0.52, 0.12)); b.rotation.x = Math.PI / 2; } break;
      case 'claws': for (const A of [armL, armR]) for (const x of [-0.06, 0, 0.06]) add(A, mesh(geo('claw', () => new THREE.ConeGeometry(0.018, 0.3, 4)), chrome(), x, -0.62, 0.12)).rotation.x = Math.PI * 0.9; break;
      case 'gauntlets': for (const A of [armL, armR]) add(A, mesh(rbox(0.26, 0.2, 0.26, 0.05), m, 0, -0.36, 0)); break;
      case 'palms': for (const A of [armL, armR]) add(A, mesh(cyl(0.06, 0.06, 0.02, 12), plastic(c, { emissive: c, ei: 2 }), 0, -0.62, 0.02)); break;
      case 'core': add(torso, mesh(cyl(0.09, 0.09, 0.04, 16), plastic(c, { emissive: c, ei: 2.5 }), 0, 0.36, 0.26)).rotation.x = Math.PI / 2; break;
      case 'cracks': { const cm = plastic(c, { emissive: c, ei: 2 }); for (let i = 0; i < 5; i++) { const s = add(torso, mesh(rbox(0.04, rnd(0.18, 0.34), 0.02, 0.01), cm, rnd(-0.25, 0.25), rnd(0.15, 0.5), 0.25)); s.rotation.z = rnd(-0.8, 0.8); } for (const A of [armL, armR]) add(A, mesh(rbox(0.03, 0.22, 0.03, 0.01), cm, 0, -0.2, 0.11)); break; }
      case 'crystals': for (let i = 0; i < 4; i++) { const s = add(i < 2 ? head : torso, mesh(geo('crys', () => new THREE.OctahedronGeometry(0.12, 0)), plastic(c, { emissive: c, ei: 0.4, trans: 0.85 }), rnd(-0.25, 0.25), i < 2 ? 0.6 : 0.6, rnd(-0.2, 0))); s.scale.y = 1.8; s.rotation.z = rnd(-0.5, 0.5); } break;
      case 'blossoms': for (let i = 0; i < 6; i++) add(i % 2 ? torso : head, mesh(geo('bl', () => new THREE.IcosahedronGeometry(0.07, 0)), plastic(0xff8fc8), rnd(-0.28, 0.28), i % 2 ? rnd(0.1, 0.6) : 0.5, rnd(0.1, 0.26))); break;
      case 'moss': for (let i = 0; i < 5; i++) add(i % 2 ? torso : head, mesh(rbox(0.2, 0.08, 0.2, 0.03), plastic(0x5e8f2e), rnd(-0.24, 0.24), i % 2 ? 0.62 : 0.5, rnd(-0.2, 0.2))); break;
      case 'tail': { const t = add(hips, mesh(cyl(0.05, 0.03, 0.6, 8), m, 0, 0, -0.32)); t.rotation.x = -1.0; rig.tail = t; break; }
      case 'spikes': for (let i = 0; i < 4; i++) add(torso, mesh(geo('spk', () => new THREE.ConeGeometry(0.07, 0.2, 5)), m, -0.2 + i * 0.13, 0.66, -0.15)); break;
      case 'scarf': add(torso, mesh(rbox(0.66, 0.14, 0.46, 0.06), m, 0, 0.6, 0)); add(torso, mesh(rbox(0.12, 0.4, 0.04, 0.02), m, 0.16, 0.36, -0.26)); break;
      case 'mask': add(head, mesh(rbox(0.52, 0.12, 0.06, 0.03), m, 0, 0.3, 0.255)); break;
      case 'boombox': add(torso, mesh(rbox(0.36, 0.22, 0.14, 0.03), m, 0.32, 0.1, -0.26)); break;
      default: break;
    }
  }
}

// ---------------- animation ----------------
// st: { speed 0..1, grounded, vy, act, actT 0..1, fly, hurtT, guard, climb, size }
export function animateFigure(rig, st, dt, time) {
  const { body, hips, legL, legR, torso, head, armL, armR } = rig;
  const sp = clamp(st.speed || 0, 0, 1.6);
  rig.phase += dt * (6 + sp * 9) * (sp > 0.05 ? 1 : 0);
  const ph = rig.phase, sw = Math.sin(ph), bob = Math.abs(Math.cos(ph));
  let la = 0, ra = 0, ll = 0, rl = 0, lz = 0.08, rz = -0.08, tor = 0, ty = 0, hy = 0, by = 0, tz = 0, hx = 0;
  if (st.fly) { la = -0.4; ra = -0.4; ll = 0.25; rl = 0.1; tor = 0.55 * Math.min(1, sp); lz = 0.5; rz = -0.5; by = Math.sin(time * 3) * 0.05; }
  else if (!st.grounded) { if (st.vy > 0) { la = -2.6; ra = -0.6; ll = -0.9; rl = 0.4; } else { la = -1.4; ra = -1.6; ll = -0.3; rl = 0.2; lz = 0.6; rz = -0.6; } tor = 0.1; }
  else if (sp > 0.05) { const a = 0.9 * Math.min(1, sp); ll = sw * a * 1.1; rl = -sw * a * 1.1; la = -sw * a; ra = sw * a; by = bob * 0.06 * sp; tor = 0.12 * sp; ty = Math.sin(ph) * 0.12 * sp;
    if (rig.heroic) { tor = 0.22 * sp; la = -sw * a * 1.3 - 0.2; ra = sw * a * 1.3 - 0.2; lz = 0.12; rz = -0.12; } }
  else { const b = Math.sin(time * 2.2); by = b * 0.012; la = 0.05 + b * 0.03; ra = 0.05 - b * 0.03; hx = Math.sin(time * 0.7) * 0.06;
    if (rig.heroic) { tor = -0.08 + b * 0.015; lz = 0.2; rz = -0.2; la = 0.12 + b * 0.03; ra = 0.12 - b * 0.03; hx = -0.08 + Math.sin(time * 0.7) * 0.05; } }
  // actions override arms/torso
  const u = st.actT || 0, ease = Math.sin(Math.min(1, u) * Math.PI);
  switch (st.act) {
    case 'jab1': ra = -1.5 * ease - 0.1; ty = -0.5 * ease; tor = 0.15; break;
    case 'jab2': la = -1.5 * ease - 0.1; ty = 0.5 * ease; tor = 0.15; break;
    case 'jab3': ra = -2.4 + u * 3.6; la = -0.3; ty = -1.4 + u * 2.6; by += 0.1 * ease; tor = 0.25; break;
    case 'kick': rl = -1.6 * ease; la = -0.8 * ease; ra = 0.5; tor = -0.2 * ease; break;
    case 'heavy': { const k = u < 0.4 ? u / 0.4 : 1 - (u - 0.4) / 0.6; la = ra = -2.9 * k; lz = 0.3; rz = -0.3; tor = u < 0.4 ? -0.3 * k : 0.6 * k; by += u < 0.4 ? 0.15 * k : -0.05; break; }
    case 'cast': ra = -1.55; la = -1.55 * ease; ty = -0.2; tor = 0.1; lz = 0.1; rz = -0.1; break;
    case 'cast2': ra = la = -1.55; lz = 0.25; rz = -0.25; tor = 0.12; break;
    case 'raise': ra = la = -2.9 * ease; lz = 0.4; rz = -0.4; hx = -0.3 * ease; break;
    case 'throw': ra = u < 0.35 ? -2.8 * (u / 0.35) : -2.8 + (u - 0.35) / 0.65 * 3.6; ty = u < 0.35 ? 0.6 : -0.8; tor = 0.25; break;
    case 'spin': ty = u * Math.PI * 4; la = ra = 0; lz = 1.4; rz = -1.4; break;
    case 'slam': ra = la = u < 0.5 ? -3.0 : -0.4; tor = u < 0.5 ? -0.2 : 0.7; by += u < 0.5 ? 0.1 : -0.12; break;
    case 'block': la = -1.5; ra = -1.2; lz = -0.6; rz = 0.6; tor = 0.15; break;
    case 'pose': ra = -2.6; la = 0.3; lz = 0.6; hx = -0.2; tor = -0.1; break;
    case 'hurt': tor = -0.35 * ease; la = -0.6 * ease; ra = -0.6 * ease; hx = -0.3 * ease; break;
    case 'build': la = -1.2 + Math.sin(time * 18) * 0.4; ra = -1.2 - Math.sin(time * 18) * 0.4; tor = 0.3; break;
    case 'climb': la = -2.6 + Math.sin(time * 9) * 0.5; ra = -2.6 - Math.sin(time * 9) * 0.5; ll = Math.sin(time * 9) * 0.6; rl = -ll; tor = -0.1; break;
    case 'swing': ra = -2.9; la = -0.6; lz = 0.7; ll = 0.5; rl = -0.4; tor = 0.3; break;
    case 'cheer': ra = la = -2.8 + Math.sin(time * 14) * 0.2; lz = 0.5; rz = -0.5; by += Math.abs(Math.sin(time * 7)) * 0.18; break;
    case 'ko': tor = 1.2; break;
  }
  const k = 1 - Math.exp(-22 * dt), J = (o, ax, v) => { o.rotation[ax] += (v - o.rotation[ax]) * k; };
  J(armL, 'x', la); J(armR, 'x', ra); J(armL, 'z', lz); J(armR, 'z', rz); J(legL, 'x', ll); J(legR, 'x', rl);
  J(torso, 'x', tor); J(torso, 'y', ty); J(torso, 'z', tz); J(head, 'y', hy - ty * 0.4); J(head, 'x', hx);
  hips.position.y = (rig.hipY || 0.62) + by; torso.position.y = (rig.torY || 0.7) + by;
  if (rig.heroic) { const st0 = !st.act && st.grounded && sp < 0.05 ? 1 : 0; legL.rotation.z += ((-0.07 * st0) - legL.rotation.z) * k; legR.rotation.z += ((0.07 * st0) - legR.rotation.z) * k; }
  // squash & stretch: rig.squash > 0 squashes, < 0 stretches; springs back
  rig.squash *= Math.exp(-10 * dt);
  const s = rig.squash; body.scale.set(1 + s * 0.35, 1 - s * 0.45, 1 + s * 0.35);
  if (rig.cape) { const c = rig.cape; const target = 0.15 + sp * 0.7 + (st.fly ? 0.6 : 0) + (st.grounded ? 0 : 0.3); c.rotation.x += (target + Math.sin(time * 8) * 0.06 - c.rotation.x) * k; }
  if (rig.tail) rig.tail.rotation.z = Math.sin(time * 4) * 0.4;
  if (st.hurtT > 0) { const f = Math.sin(time * 60) > 0; rig.root.visible = st.blink ? f : true; } else if (!rig.hidden) rig.root.visible = true;
}

// ---------------- fall apart + rebuild ----------------
export function fallApart(rig, power = 6, dir) {
  const wp = new THREE.Vector3(); rig.root.updateMatrixWorld(true);
  for (const p of rig.parts) { if (!p.isMesh) continue; p.getWorldPosition(wp); const big = rig.def.body === 'big' ? 2 : 1; spawnBricks(wp, p.userData.col ?? 0xffffff, rnd(0.6, 1.4) * big, power, { dir, scale: rig.baseScale * 0.9 }); }
  rig.root.visible = false; rig.hidden = true;
}
export function rebuild(rig, pos, cb, dur = 0.7) {
  const cols = rig.parts.map(p => p.userData.col ?? 0xffffff);
  flyBricks(V3(pos.x, pos.y + 0.2, pos.z), cols, Math.min(18, cols.length), dur, () => { rig.hidden = false; rig.root.visible = true; rig.squash = -0.6; cb && cb(); }, { size: 0.3, height: 1.3 * rig.baseScale, radius: 1.2 });
}
