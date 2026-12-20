// World kit. Four tiers:
//   static  : indestructible studded brick blocks, merged into ONE mesh (vertex colours + seam texture) + one stud InstancedMesh
//   normal  : breakable props, one InstancedMesh per recipe; anything breaks them
//   silver  : chrome props; only STRENGTH heavies or explosives break them
//   gold    : TECH build piles (see buildables) + gold bricks
import { THREE, G, V3, rnd, emit, hitstop } from '../engine/core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addBox, addBoxC, removeBox } from '../engine/physics.js';
import { spawnBricks, spawnPips, flyBricks, brickGeo } from '../engine/pools.js';
import { sparks, dust, flash, ring, addShake } from '../engine/fx.js';
import { brickTexture, plastic, chrome, goldM } from '../figures/materials.js';
import * as audio from '../engine/audio.js';

const root = { g: null };
let statics = [], towers = [], flats = [], studs = [], props = [], recipeMeshes = new Map(), piles = [], dyn = [];
export const kit = { props, piles, dyn };

export function kitBegin(scene) {
  kitClear();
  root.g = new THREE.Group(); scene.add(root.g);
}
export function kitClear() {
  if (root.g) { root.g.traverse(o => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); }); root.g.parent && root.g.parent.remove(root.g); }
  root.g = null; statics = []; towers = []; flats = []; studs = []; props.length = 0; piles.length = 0; dyn.length = 0; recipeMeshes = new Map(); pileMesh = null;
}
export const kitRoot = () => root.g;

// ---------- geometry helpers ----------
const _col = new THREE.Color();
function boxGeom(sx, sy, sz, color, tile = true) {
  const g = new THREE.BoxGeometry(sx, sy, sz); const uv = g.attributes.uv;
  if (tile) { const dims = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]]; for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / 2, uv.getY(i) * dims[f][1] / 0.8); } }
  const n = g.attributes.position.count, c = new Float32Array(n * 3); _col.set(color);
  for (let i = 0; i < n; i++) { c[i * 3] = _col.r; c[i * 3 + 1] = _col.g; c[i * 3 + 2] = _col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
function cylGeom(rt, rb, h, color, seg = 12) { const g = new THREE.CylinderGeometry(rt, rb, h, seg).toNonIndexed(); g.deleteAttribute('uv'); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); const n = g.attributes.position.count, c = new Float32Array(n * 3); _col.set(color); for (let i = 0; i < n; i++) { c[i * 3] = _col.r; c[i * 3 + 1] = _col.g; c[i * 3 + 2] = _col.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }

// ---------- static blocks ----------
const MAX_STUDS = 14000;
// a static block: centre-bottom at (x,y,z). opts: studs (default true if small enough), solid, ghost, tag
export function block(x, y, z, sx, sy, sz, color, opts = {}) {
  const g = boxGeom(sx, sy, sz, color); g.translate(x, y + sy / 2, z); statics.push(g.index ? g.toNonIndexed() : g);
  if (opts.studs !== false && sx * sz <= (opts.studMax || 40) && studs.length < MAX_STUDS) {
    for (let i = 0; i < Math.floor(sx / 0.5); i++) for (let k = 0; k < Math.floor(sz / 0.5); k++) studs.push(x - sx / 2 + 0.25 + i * 0.5, y + sy, z - sz / 2 + 0.25 + k * 0.5, color);
  }
  if (opts.solid === false) return null;
  return addBox(x - sx / 2, y, z - sz / 2, x + sx / 2, y + sy, z + sz / 2, { tag: opts.tag, ghost: opts.ghost, kind: 'static' });
}
// a whole brick building: walls, window rows, rooftop ledge. returns roof height
export function building(x, z, w, d, h, color, opts = {}) {
  const trim = opts.trim ?? 0xf3ead8, win = opts.win ?? 0x9fd8ff;
  block(x, 0, z, w, h, d, color, { studs: false });
  const floors = Math.floor(h / 3);
  for (let f = 0; f < floors; f++) {
    const y = f * 3 + 1.2; if (f === 0 && opts.shop) { block(x, 0.2, z + d / 2 + 0.06, w * 0.7, 2.2, 0.12, win, { solid: false, studs: false }); block(x, 2.5, z + d / 2 + 0.4, w * 0.8, 0.2, 0.8, opts.awning ?? 0xd23b3b, { solid: false, studs: false }); continue; }
    const nW = Math.max(1, Math.floor(w / 2.4)), nD = Math.max(1, Math.floor(d / 2.4));
    for (let i = 0; i < nW; i++) { const wx = x - w / 2 + (i + 0.5) * (w / nW); block(wx, y, z + d / 2 + 0.05, 1.1, 1.3, 0.1, win, { solid: false, studs: false }); block(wx, y, z - d / 2 - 0.05, 1.1, 1.3, 0.1, win, { solid: false, studs: false }); }
    for (let k = 0; k < nD; k++) { const wz = z - d / 2 + (k + 0.5) * (d / nD); block(x + w / 2 + 0.05, y, wz, 0.1, 1.3, 1.1, win, { solid: false, studs: false }); block(x - w / 2 - 0.05, y, wz, 0.1, 1.3, 1.1, win, { solid: false, studs: false }); }
    block(x, f * 3 + 2.85, z, w + 0.2, 0.15, d + 0.2, trim, { solid: false, studs: false });
  }
  // rooftop ledge with studs
  block(x, h, z - d / 2 + 0.25, w, 0.4, 0.5, trim, { studMax: 999 }); block(x, h, z + d / 2 - 0.25, w, 0.4, 0.5, trim, { studMax: 999 });
  block(x - w / 2 + 0.25, h, z, 0.5, 0.4, d - 1, trim, { studMax: 999 }); block(x + w / 2 - 0.25, h, z, 0.5, 0.4, d - 1, trim, { studMax: 999 });
  if (opts.roofBits !== false && w > 5) { block(x + rnd(-w / 4, w / 4), h, z + rnd(-d / 4, d / 4), 1.5, 1, 1.5, 0x9a9a9a); }
  return h;
}

// ---------- cheap skyline towers: one box per building, windows come from a tiling texture ----------
let towerTex;
function towerTexture() {
  if (towerTex) return towerTex;
  const W = 256, c = document.createElement('canvas'); c.width = W; c.height = W; const x = c.getContext('2d');
  x.fillStyle = '#f4f4f4'; x.fillRect(0, 0, W, W);
  x.strokeStyle = 'rgba(0,0,0,0.10)'; x.lineWidth = 2; for (let y = 0; y < W; y += 16) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); for (let i = (y / 16) % 2 ? 0 : 16; i < W; i += 32) { x.beginPath(); x.moveTo(i, y); x.lineTo(i, y + 16); x.stroke(); } }
  // 2 x 2 windows per tile (a tile = 8 m wide x 6 m tall = 2 floors); some lit warm, some cool
  const tint = ['#9fd0f0', '#bfe4ff', '#ffe6a8', '#8fc0e6'];
  for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) { const wx = 20 + k * 128, wy = 30 + r * 128, ww = 88, wh = 72;
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(wx - 6, wy - 6, ww + 12, wh + 14);
    const g = x.createLinearGradient(wx, wy, wx + ww, wy + wh); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, tint[(r * 2 + k) % 4]); g.addColorStop(1, '#6a9cc8'); x.fillStyle = g; x.fillRect(wx, wy, ww, wh);
    x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(wx + ww / 2 - 3, wy, 6, wh); x.fillRect(wx, wy + wh / 2 - 3, ww, 6);
    x.fillStyle = '#e8e8e8'; x.fillRect(wx - 8, wy + wh + 6, ww + 16, 8); }
  towerTex = new THREE.CanvasTexture(c); towerTex.wrapS = towerTex.wrapT = THREE.RepeatWrapping; towerTex.colorSpace = THREE.SRGBColorSpace; towerTex.anisotropy = 8; return towerTex;
}
// a tall building as a single box (1 collider, 24 verts). Returns roof height.
export function tower(x, z, w, d, h, color, opts = {}) {
  const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], null, null, [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; if (dims[f]) uv.setXY(i, uv.getX(i) * dims[f][0] / 8, uv.getY(i) * dims[f][1] / 6 + 0.02); else uv.setXY(i, 0.01, 0.01); }
  const n = g.attributes.position.count, cc = new Float32Array(n * 3); _col.set(color); for (let i = 0; i < n; i++) { cc[i * 3] = _col.r; cc[i * 3 + 1] = _col.g; cc[i * 3 + 2] = _col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); g.translate(x, h / 2, z); towers.push(g.toNonIndexed());
  const trim = opts.trim ?? 0xf3ead8;
  block(x, h, z, w + 0.4, 0.5, d + 0.4, trim, { studs: false });
  if (opts.crown) { block(x, h + 0.5, z, w * 0.6, opts.crown, d * 0.6, color, { studs: false }); block(x, h + 0.5 + opts.crown, z, w * 0.6 + 0.3, 0.3, d * 0.6 + 0.3, trim, { studs: false }); }
  if (opts.antenna) block(x, h + 0.5 + (opts.crown || 0), z, 0.3, opts.antenna, 0.3, 0xd23b3b, { solid: false, studs: false });
  if (opts.tank) { block(x + w * 0.2, h + 0.5, z - d * 0.2, 2, 0.6, 2, 0x6a4a2a, { studs: false }); block(x + w * 0.2, h + 1.1, z - d * 0.2, 1.8, 2.2, 1.8, 0x9a6a3a, { studs: false }); }
  return addBox(x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, { kind: 'static' }) && h;
}
// flat ground decal merged into one mesh (roads, lane dashes, sidewalks)
export function flat(x, z, w, d, color, y = 0.02) {
  const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.translate(x, y, z);
  const n = g.attributes.position.count, cc = new Float32Array(n * 3); _col.set(color); for (let i = 0; i < n; i++) { cc[i * 3] = _col.r; cc[i * 3 + 1] = _col.g; cc[i * 3 + 2] = _col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); flats.push(g.toNonIndexed());
}

let groundMesh;
export function ground(size, color = 0x6dbb4a, y = 0) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, 64, 64);
  for (const [px, py] of [[16, 16], [48, 16], [16, 48], [48, 48]]) { x.fillStyle = 'rgba(0,0,0,0.18)'; x.beginPath(); x.arc(px + 1.5, py + 2, 10, 0, 7); x.fill(); x.fillStyle = '#ececec'; x.beginPath(); x.arc(px, py, 10, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,0.7)'; x.beginPath(); x.arc(px - 3, py - 3, 4, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(size, size); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshPhysicalMaterial({ color, map: t, roughness: 0.45, clearcoat: 0.4 }));
  groundMesh.rotation.x = -Math.PI / 2; groundMesh.position.y = y; groundMesh.receiveShadow = true; root.g.add(groundMesh);
  return groundMesh;
}
// flat coloured patch on the ground (roads, plazas, water) with no collider
export function patch(x, z, w, d, color, y = 0.01, opts = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), opts.mat || plastic(color, { rough: 0.5 })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; root.g.add(m); return m;
}

export function kitFinalize() {
  if (towers.length) { const g = mergeGeometries(towers); const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, map: towerTexture(), roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.3 })); m.castShadow = m.receiveShadow = true; root.g.add(m); towers.forEach(t => t.dispose()); towers = []; }
  if (flats.length) { const g = mergeGeometries(flats); const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: 0.2 })); m.receiveShadow = true; root.g.add(m); flats.forEach(t => t.dispose()); flats = []; }
  if (statics.length) {
    const g = mergeGeometries(statics); const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, map: brickTexture(), roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.25 }));
    m.castShadow = m.receiveShadow = true; root.g.add(m); statics.forEach(s => s.dispose()); statics = [];
  }
  const n = studs.length / 4;
  if (n) {
    const sg = new THREE.CylinderGeometry(0.15, 0.15, 0.1, 10); sg.translate(0, 0.05, 0);
    const im = new THREE.InstancedMesh(sg, new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.34, clearcoat: 0.7 }), n);
    const mm = new THREE.Matrix4(), c = new THREE.Color();
    for (let i = 0; i < n; i++) { mm.makeTranslation(studs[i * 4], studs[i * 4 + 1], studs[i * 4 + 2]); im.setMatrixAt(i, mm); im.setColorAt(i, c.set(studs[i * 4 + 3])); }
    im.castShadow = false; im.receiveShadow = true; root.g.add(im); studs = [];
  }
}

// ---------- props (breakables) ----------
// recipe parts: [shape, x,y,z, sx,sy,sz, color]  (shape 'b' box, 'c' cylinder: sx=r top, sz=r bottom)
export const RECIPES = {
  crate: { parts: [['b', 0, 0.5, 0, 1, 1, 1, 0xb5793e], ['b', 0, 1.0, 0, 1.04, 0.08, 1.04, 0x8a5a2a], ['b', 0, 0.0, 0, 1.04, 0.08, 1.04, 0x8a5a2a]], hp: 1, pips: 40, size: [1, 1.05, 1] },
  barrel: { parts: [['c', 0, 0.55, 0, 0.42, 1.1, 0.42, 0x3a7ad0], ['c', 0, 1.1, 0, 0.44, 0.06, 0.44, 0x2a2a2a], ['c', 0, 0.3, 0, 0.44, 0.06, 0.44, 0x2a2a2a]], hp: 1, pips: 50, size: [0.9, 1.15, 0.9], explosive: false },
  tnt: { parts: [['c', 0, 0.5, 0, 0.4, 1, 0.4, 0xd23b3b], ['b', 0, 0.5, 0.38, 0.5, 0.25, 0.06, 0xf2f2f2]], hp: 1, pips: 80, size: [0.8, 1, 0.8], explode: 4 },
  lamp: { parts: [['c', 0, 1.8, 0, 0.08, 3.6, 0.1, 0x3a3f45], ['b', 0.35, 3.6, 0, 0.8, 0.12, 0.2, 0x3a3f45], ['b', 0.65, 3.45, 0, 0.36, 0.2, 0.3, 0xfff3c0]], hp: 1, pips: 30, size: [0.3, 3.7, 0.3] },
  bench: { parts: [['b', 0, 0.45, 0, 1.8, 0.1, 0.6, 0xb5793e], ['b', 0, 0.85, -0.27, 1.8, 0.5, 0.08, 0xb5793e], ['b', -0.8, 0.2, 0, 0.1, 0.4, 0.5, 0x333333], ['b', 0.8, 0.2, 0, 0.1, 0.4, 0.5, 0x333333]], hp: 1, pips: 40, size: [1.8, 1, 0.6] },
  hydrant: { parts: [['c', 0, 0.35, 0, 0.18, 0.7, 0.22, 0xd23b3b], ['c', 0, 0.75, 0, 0.12, 0.15, 0.18, 0xd23b3b], ['b', 0, 0.45, 0, 0.6, 0.12, 0.12, 0xd23b3b]], hp: 1, pips: 40, size: [0.5, 0.8, 0.5] },
  tree: { parts: [['c', 0, 1, 0, 0.18, 2, 0.24, 0x7a4a26], ['b', 0, 2.5, 0, 2, 1.4, 2, 0x3a9a3e], ['b', 0, 3.4, 0, 1.4, 0.8, 1.4, 0x4ab04e], ['b', 0, 4, 0, 0.7, 0.5, 0.7, 0x5ac25e]], hp: 1, pips: 60, size: [0.5, 4.2, 0.5] },
  bush: { parts: [['b', 0, 0.4, 0, 1.4, 0.8, 1.2, 0x3a9a3e], ['b', 0.2, 0.85, 0, 0.8, 0.4, 0.8, 0x4ab04e]], hp: 1, pips: 25, size: [1.4, 1.05, 1.2] },
  car: { parts: [['b', 0, 0.55, 0, 1.9, 0.6, 3.8, 0xd23b3b], ['b', 0, 1.1, -0.2, 1.7, 0.55, 2, 0x9fd8ff], ['b', 0, 1.42, -0.2, 1.75, 0.1, 2.05, 0xd23b3b], ['c', -0.95, 0.35, 1.2, 0.35, 0.3, 0.35, 0x222222], ['c', 0.95, 0.35, 1.2, 0.35, 0.3, 0.35, 0x222222], ['c', -0.95, 0.35, -1.2, 0.35, 0.3, 0.35, 0x222222], ['c', 0.95, 0.35, -1.2, 0.35, 0.3, 0.35, 0x222222], ['b', 0, 0.6, 1.92, 1.5, 0.2, 0.05, 0xfff3c0]], hp: 2, pips: 200, size: [2, 1.5, 3.9], wheels: true },
  cone: { parts: [['c', 0, 0.35, 0, 0.04, 0.7, 0.25, 0xff7a1a], ['b', 0, 0.03, 0, 0.55, 0.06, 0.55, 0xff7a1a]], hp: 1, pips: 10, size: [0.5, 0.7, 0.5] },
  mailbox: { parts: [['b', 0, 0.6, 0, 0.6, 1.2, 0.5, 0x2f74d0], ['b', 0, 1.25, 0, 0.62, 0.1, 0.52, 0x2f74d0]], hp: 1, pips: 40, size: [0.6, 1.3, 0.5] },
  bin: { parts: [['c', 0, 0.5, 0, 0.32, 1, 0.28, 0x3aa856], ['c', 0, 1.02, 0, 0.36, 0.06, 0.36, 0x2a7a3e]], hp: 1, pips: 30, size: [0.7, 1.05, 0.7] },
  fence: { parts: [['b', 0, 0.7, 0, 2, 0.1, 0.1, 0xf2f2f2], ['b', 0, 0.35, 0, 2, 0.1, 0.1, 0xf2f2f2], ['b', -0.95, 0.45, 0, 0.12, 0.9, 0.12, 0xf2f2f2], ['b', 0.95, 0.45, 0, 0.12, 0.9, 0.12, 0xf2f2f2]], hp: 1, pips: 20, size: [2, 0.9, 0.2] },
  flowers: { parts: [['b', 0, 0.2, 0, 1.2, 0.4, 0.6, 0x8a5a2a], ['b', -0.3, 0.5, 0, 0.25, 0.25, 0.25, 0xff6aa8], ['b', 0.05, 0.55, 0, 0.25, 0.25, 0.25, 0xffd23a], ['b', 0.35, 0.5, 0, 0.25, 0.25, 0.25, 0xa86aff]], hp: 1, pips: 30, size: [1.2, 0.6, 0.6] },
  pallet: { parts: [['b', 0, 0.12, 0, 1.4, 0.24, 1.4, 0xc8a070], ['b', 0, 0.55, 0, 1.2, 0.6, 1.2, 0x7ac0e0]], hp: 1, pips: 50, size: [1.4, 0.85, 1.4] },
  console: { parts: [['b', 0, 0.5, 0, 1.2, 1, 0.6, 0xe8e8ec], ['b', 0, 1.1, -0.1, 1.1, 0.4, 0.08, 0x3ad0ff]], hp: 1, pips: 80, size: [1.2, 1.3, 0.6] },
  tank: { parts: [['c', 0, 1, 0, 0.6, 2, 0.6, 0x9fe6c8], ['c', 0, 2.05, 0, 0.62, 0.12, 0.62, 0x5a6a70], ['c', 0, 0.06, 0, 0.62, 0.12, 0.62, 0x5a6a70]], hp: 1, pips: 120, size: [1.2, 2.1, 1.2] },
  statue: { parts: [['b', 0, 0.5, 0, 1.6, 1, 1.6, 0xd8d8d8], ['b', 0, 1.6, 0, 0.9, 1.2, 0.6, 0xd8d8d8], ['b', 0, 2.5, 0, 0.6, 0.55, 0.6, 0xd8d8d8]], hp: 3, pips: 500, size: [1.6, 2.8, 1.6] },
  vending: { parts: [['b', 0, 1, 0, 1.1, 2, 0.8, 0xd23b3b], ['b', 0, 1.2, 0.41, 0.8, 1.2, 0.02, 0x9fd8ff]], hp: 2, pips: 150, size: [1.1, 2, 0.8] },
  chicken: { parts: [['b', 0, 0.35, 0, 0.5, 0.4, 0.7, 0xffffff], ['b', 0, 0.7, 0.25, 0.3, 0.35, 0.3, 0xffffff], ['b', 0, 0.9, 0.25, 0.08, 0.12, 0.2, 0xd23b3b], ['b', 0, 0.7, 0.44, 0.12, 0.08, 0.1, 0xffa020]], hp: 1, pips: 100, size: [0.5, 1, 0.7] },
  duck: { parts: [['b', 0, 0.4, 0, 1.2, 0.8, 1.6, 0xffd23a], ['b', 0, 1.0, 0.5, 0.8, 0.7, 0.7, 0xffd23a], ['b', 0, 0.95, 0.95, 0.4, 0.15, 0.3, 0xff7a1a]], hp: 1, pips: 200, size: [1.2, 1.4, 1.6] },
  donut: { parts: [['c', 0, 0.35, 0, 1.2, 0.7, 1.2, 0xd08a4a], ['c', 0, 0.72, 0, 1.15, 0.06, 1.15, 0xff8fc8], ['c', 0, 0.74, 0, 0.35, 0.08, 0.35, 0x6a3a1a]], hp: 1, pips: 300, size: [2.4, 0.8, 2.4] },
};
const SILVER = 0xcfd6de;
function recipeGeo(r, silver) {
  const parts = r.parts.map(([s, x, y, z, a, b, c, col]) => { const cc = silver ? SILVER : col; const g = s === 'b' ? boxGeom(a, b, c, cc, false).toNonIndexed() : cylGeom(a, c, b, cc); g.translate(x, y, z); return g; });
  const g = mergeGeometries(parts); g.computeVertexNormals(); return g;
}
const CAP = 160;
function meshFor(name, tier) {
  const k = name + tier; let rm = recipeMeshes.get(k); if (rm) return rm;
  const r = RECIPES[name];
  const mat = tier === 'silver' ? new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.95, roughness: 0.15, clearcoat: 0.5 }) : new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const im = new THREE.InstancedMesh(recipeGeo(r, tier === 'silver'), mat, CAP); im.count = 0; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
  root.g.add(im); rm = { im, free: [], n: 0 }; recipeMeshes.set(k, rm); return rm;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _ax = new THREE.Vector3(0, 1, 0);
// tier: 'normal' | 'silver'. opts: pips, solid, onBreak, scale, gate
export function prop(name, x, y, z, rot = 0, opts = {}) {
  const r = RECIPES[name]; if (!r) return null; const tier = opts.tier || 'normal';
  const rm = meshFor(name, tier); const idx = rm.free.length ? rm.free.pop() : rm.n++; if (idx >= CAP) return null;
  rm.im.count = Math.max(rm.im.count, idx + 1);
  const sc = opts.scale || 1; _q.setFromAxisAngle(_ax, rot); _s.setScalar(sc); _m.compose(V3(x, y, z), _q, _s); rm.im.setMatrixAt(idx, _m); rm.im.instanceMatrix.needsUpdate = true;
  const sw = Math.abs(Math.cos(rot)) * r.size[0] + Math.abs(Math.sin(rot)) * r.size[2], sd = Math.abs(Math.sin(rot)) * r.size[0] + Math.abs(Math.cos(rot)) * r.size[2];
  const p = { name, tier, rm, idx, pos: V3(x, y, z), rot, sc, hp: (r.hp || 1) * (tier === 'silver' ? 2 : 1), alive: true, r, pips: opts.pips ?? (r.pips * (tier === 'silver' ? 3 : 1)), onBreak: opts.onBreak, wob: 0, carried: false };
  if (opts.solid !== false && r.size[1] > 0.4) p.box = addBox(x - sw * sc / 2, y, z - sd * sc / 2, x + sw * sc / 2, y + r.size[1] * sc, z + sd * sc / 2, { kind: 'prop', ref: p });
  props.push(p); return p;
}
export function setPropMatrix(p, pos, q, sc = p.sc) { _s.setScalar(sc); _m.compose(pos, q, _s); p.rm.im.setMatrixAt(p.idx, _m); p.rm.im.instanceMatrix.needsUpdate = true; }
export function hideProp(p) { _m.makeScale(0, 0, 0); p.rm.im.setMatrixAt(p.idx, _m); p.rm.im.instanceMatrix.needsUpdate = true; }
export function removePropCollider(p) { if (p.box) { removeBox(p.box); p.box = null; } }
const discoCols = [0xff4b4b, 0xffd23a, 0x3ad0ff, 0x7aff5a, 0xc04aff, 0xff8a1a];
export function breakProp(p, by, opts = {}) {
  if (!p.alive) return; p.alive = false; hideProp(p); removePropCollider(p); p.rm.free.push(p.idx);
  const c = p.pos.clone(); c.y += p.r.size[1] * p.sc * 0.5;
  const cols = G.save && G.save.cheats && G.save.cheats.disco ? discoCols : (p.tier === 'silver' ? [SILVER, 0x9aa4ae] : p.r.parts.map(x => x[7]));
  const vol = p.r.size[0] * p.r.size[1] * p.r.size[2] * p.sc * p.sc * p.sc;
  spawnBricks(c, cols, Math.min(16, 4 + vol * 3), 5 + Math.min(4, vol), { dir: opts.dir, spread: Math.min(2, p.r.size[0]) });
  spawnPips(c, p.pips); dust(c, 6); sparks(c, 0xffffff, 6, 5, { hdr: 1.2 });
  audio.clack(4, p.tier === 'silver' ? 0.7 : 1); if (p.tier === 'silver') { audio.boom(0.6); addShake(0.35); hitstop(70); } else { addShake(0.12); hitstop(35); }
  if (p.r.explode) { setTimeout(() => emit('explode', { pos: c, radius: p.r.explode, dmg: 3, by }), 60); }
  emit('propBroken', { p, by }); if (p.onBreak) p.onBreak(p, by);
}
// damage props in a sphere. flags: strength (silver ok), explosive (silver ok)
export function hitProps(center, radius, dmg = 1, by = null, flags = {}) {
  let hit = 0;
  for (const p of props) {
    if (!p.alive || p.carried) continue; const dx = p.pos.x - center.x, dz = p.pos.z - center.z, dy = (p.pos.y + p.r.size[1] * 0.5 * p.sc) - center.y;
    const rr = radius + Math.max(p.r.size[0], p.r.size[2]) * 0.5 * p.sc; if (dx * dx + dz * dz > rr * rr || Math.abs(dy) > radius + p.r.size[1] * 0.6 * p.sc) continue;
    if (p.tier === 'silver' && !(flags.strength || flags.explosive)) { sparks(center, 0xffffff, 4, 4); audio.clack(1, 0.6); p.wob = 0.3; if (by && by.isPlayer) emit('hint', { tag: 'STRENGTH', text: 'Silver bricks need STRENGTH or an explosion' }); continue; }
    p.hp -= dmg; hit++; p.wob = 0.25;
    if (p.hp <= 0) breakProp(p, by, { dir: V3(dx, 0, dz).normalize() }); else { audio.clack(2, 0.9); sparks(center, 0xffffff, 5, 4); }
  }
  return hit;
}
export function nearestProp(pos, maxD, filter) {
  let best = null, bd = maxD * maxD; for (const p of props) { if (!p.alive || (filter && !filter(p))) continue; const d = p.pos.distanceToSquared(pos); if (d < bd) { bd = d; best = p; } } return best;
}
// replace a prop with a different recipe (chaos flip)
export function swapProp(p, name) { if (!p.alive) return null; p.alive = false; hideProp(p); removePropCollider(p); p.rm.free.push(p.idx); return prop(name, p.pos.x, p.pos.y, p.pos.z, p.rot, { pips: p.pips * 2 }); }

// ---------- buildables ----------
let pileMesh = null; const PILE_CAP = 360; let pileUsed = 0;
function ensurePileMesh() {
  if (pileMesh) return; pileMesh = new THREE.InstancedMesh(brickGeo(0.5, 0.3, 0.25), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, clearcoat: 0.7 }), PILE_CAP);
  pileMesh.count = PILE_CAP; pileMesh.frustumCulled = false; pileMesh.castShadow = true; pileUsed = 0; for (let i = 0; i < PILE_CAP; i++) { _m.makeScale(0, 0, 0); pileMesh.setMatrixAt(i, _m); } root.g.add(pileMesh);
}
// a pile of bouncing bricks. build(result) is called when the player holds interact long enough.
// opts: gold (TECH only), need (tags), colors, label, result: (pile) => void
export function buildable(x, y, z, opts = {}) {
  ensurePileMesh(); const n = opts.n || 14; if (pileUsed + n > PILE_CAP) return null;
  const pile = { pos: V3(x, y, z), base: pileUsed, n, t: rnd(0, 6), progress: 0, done: false, gold: !!opts.gold, need: opts.gold ? ['TECH'] : (opts.need || null), colors: opts.colors || (opts.gold ? [0xffc23a, 0xffd86a] : [0xd23b3b, 0x2f74d0, 0xf2c12e, 0x3aa856]), result: opts.result, label: opts.label || 'Build', offs: [] };
  pileUsed += n;
  for (let i = 0; i < n; i++) { pile.offs.push([rnd(-0.7, 0.7), rnd(0, 0.5), rnd(-0.7, 0.7), rnd(0, 6)]); pileMesh.setColorAt(pile.base + i, _col.set(pile.colors[i % pile.colors.length])); }
  pileMesh.instanceColor.needsUpdate = true;
  if (pile.gold) { const s = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.3, 32), new THREE.MeshBasicMaterial({ color: 0xffd86a, transparent: true, opacity: 0.8, toneMapped: false })); s.rotation.x = -Math.PI / 2; s.position.set(x, y + 0.03, z); root.g.add(s); pile.ringM = s; }
  piles.push(pile); return pile;
}
export function updateKit(dt, time) {
  if (pileMesh) {
    for (const p of piles) {
      if (p.done) continue; p.t += dt * (1 + p.progress * 6);
      for (let i = 0; i < p.n; i++) { const o = p.offs[i]; const hop = Math.max(0, Math.sin(p.t * 3 + o[3])) * (0.12 + p.progress * 0.6);
        _q.setFromAxisAngle(_ax, o[3] + p.t * p.progress * 4); _s.setScalar(1); _m.compose(V3(p.pos.x + o[0] * (1 - p.progress * 0.7), p.pos.y + o[1] + hop + p.progress * 1.2, p.pos.z + o[2] * (1 - p.progress * 0.7)), _q, _s); pileMesh.setMatrixAt(p.base + i, _m); }
    }
    pileMesh.instanceMatrix.needsUpdate = true;
  }
  for (const p of props) if (p.alive && p.wob > 0 && !p.carried) { p.wob = Math.max(0, p.wob - dt); const w = Math.sin(p.wob * 60) * p.wob * 0.5; _q.setFromEuler(new THREE.Euler(w * 0.3, p.rot, w * 0.3)); setPropMatrix(p, p.pos, _q, p.sc * (1 + p.wob * 0.3)); }
  for (const d of dyn) d.update && d.update(dt, time);
}
// progress a pile by dt; returns true when completed this frame
export function buildTick(pile, dt, by) {
  if (pile.done) return false; const speed = G.save && G.save.cheats && G.save.cheats.fastbuild ? 4 : 1;
  const prev = pile.progress; pile.progress = Math.min(1, pile.progress + dt * speed / 1.3);
  if (Math.floor(prev * 10) !== Math.floor(pile.progress * 10)) audio.build(pile.progress);
  if (pile.progress >= 1) { completeBuild(pile, by); return true; } return false;
}
export function completeBuild(pile, by) {
  pile.done = true; for (let i = 0; i < pile.n; i++) { _m.makeScale(0, 0, 0); pileMesh.setMatrixAt(pile.base + i, _m); } pileMesh.instanceMatrix.needsUpdate = true;
  if (pile.ringM) pile.ringM.visible = false;
  flyBricks(pile.pos, pile.colors, 22, 0.7, () => { audio.built(); flash(V3(pile.pos.x, pile.pos.y + 1, pile.pos.z), 0xfff0a0, 4, 0.25, 2); ring(pile.pos, 0xfff0a0, 4, 0.4); spawnPips(V3(pile.pos.x, pile.pos.y + 1, pile.pos.z), pile.gold ? 1000 : 300); addShake(0.15); if (pile.result) pile.result(pile, by); emit('built', { pile, by }); }, { size: 1, height: 2, radius: 1.4 });
}
export function decayBuild(pile, dt) { if (!pile.done && pile.progress > 0) pile.progress = Math.max(0, pile.progress - dt * 0.8); }

// ---------- dynamic pieces (doors, bridges, platforms) ----------
// a single-mesh studded piece with its own collider; remove() makes it burst into bricks
export function piece(x, y, z, sx, sy, sz, color, opts = {}) {
  const g = boxGeom(sx, sy, sz, color); const m = new THREE.Mesh(g, opts.mat || new THREE.MeshPhysicalMaterial({ vertexColors: true, map: brickTexture(), roughness: 0.36, clearcoat: 0.6, transparent: !!opts.opacity, opacity: opts.opacity || 1 }));
  m.position.set(x, y + sy / 2, z); m.castShadow = m.receiveShadow = true; root.g.add(m);
  const d = { mesh: m, box: opts.solid === false ? null : addBoxC(x, y + sy / 2, z, sx, sy, sz, { ghost: opts.ghost, kind: 'piece' }), color, size: V3(sx, sy, sz), alive: true };
  d.remove = (burst = true) => { if (!d.alive) return; d.alive = false; if (d.box) removeBox(d.box); m.visible = false; if (burst) { spawnBricks(m.position, color, Math.min(24, 6 + sx * sy * sz), 6, { spread: Math.max(sx, sz) / 2 }); dust(m.position, 10); audio.clack(5, 0.8); addShake(0.25); } };
  d.show = () => { d.alive = true; m.visible = true; if (!d.box && opts.solid !== false) d.box = addBoxC(m.position.x, m.position.y, m.position.z, sx, sy, sz, { ghost: opts.ghost, kind: 'piece' }); };
  dyn.push(d); return d;
}
// a gold brick pickup (big shiny 2x4 brick that spins)
export function goldBrick(x, y, z, id, onGet) {
  const m = new THREE.Mesh(brickGeo(0.9, 0.45, 0.45, 2), goldM()); m.position.set(x, y + 0.6, z); m.castShadow = true; root.g.add(m);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ color: new THREE.Color(0xffd86a).multiplyScalar(3), transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(2); m.add(halo);
  const d = { kind: 'gold', id, mesh: m, pos: m.position, alive: true, onGet };
  d.update = (dt, t) => { if (!d.alive) return; m.rotation.y += dt * 2; m.position.y = y + 0.8 + Math.sin(t * 2) * 0.15; };
  dyn.push(d); return d;
}
// a mini-kit canister (10 per level)
export function minikit(x, y, z, id) {
  const g = new THREE.Group(); g.position.set(x, y + 0.6, z);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.6, 14), new THREE.MeshPhysicalMaterial({ color: 0x9fe6ff, transmission: 0, transparent: true, opacity: 0.55, roughness: 0.05, clearcoat: 1 }));
  const cap1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 14), chrome()); cap1.position.y = 0.33; const cap2 = cap1.clone(); cap2.position.y = -0.33;
  const inner = new THREE.Mesh(brickGeo(0.3, 0.18, 0.15, 2), plastic(0xff8a1a)); g.add(body, cap1, cap2, inner); root.g.add(g);
  const d = { kind: 'minikit', id, mesh: g, pos: g.position, alive: true };
  d.update = (dt, t) => { if (!d.alive) return; g.rotation.y += dt * 1.5; inner.rotation.x += dt * 3; g.position.y = y + 0.7 + Math.sin(t * 3 + x) * 0.1; };
  dyn.push(d); return d;
}
export function collectible(d) { d.alive = false; d.mesh.visible = false; }
