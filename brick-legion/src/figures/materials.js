// Plastic: clearcoated physical material, cached per colour. Plus chrome/gold and procedural textures.
import { THREE } from '../engine/core.js';

const cache = new Map();
export function plastic(color, o = {}) {
  const k = color + '|' + (o.metal || 0) + '|' + (o.emissive || 0) + '|' + (o.trans || 0) + '|' + (o.vc ? 1 : 0);
  let m = cache.get(k); if (m) return m;
  m = new THREE.MeshPhysicalMaterial({
    color, roughness: o.rough ?? (o.metal ? 0.22 : 0.34), metalness: o.metal || 0,
    clearcoat: o.metal ? 0.4 : 0.75, clearcoatRoughness: 0.22, sheen: 0,
    emissive: o.emissive || 0x000000, emissiveIntensity: o.ei ?? 1, vertexColors: !!o.vc,
    transparent: !!o.trans, opacity: o.trans ? o.trans : 1,
  });
  cache.set(k, m); return m;
}
export const chrome = () => plastic(0xd8dee6, { metal: 0.95, rough: 0.12 });
export const goldM = () => plastic(0xffc23a, { metal: 0.9, rough: 0.2 });

// brick seams + soft bevel shading as a tiling greyscale map (multiplied with vertex colour)
let brickTex;
export function brickTexture() {
  if (brickTex) return brickTex;
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128);
  // two rows of running-bond bricks
  const row = (y, off) => { for (let i = -1; i < 3; i++) { const bx = i * 64 + off; const g = x.createLinearGradient(0, y, 0, y + 64); g.addColorStop(0, '#ffffff'); g.addColorStop(0.85, '#f1f1f1'); g.addColorStop(1, '#d9d9d9'); x.fillStyle = g; x.fillRect(bx + 2, y + 2, 60, 60); x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(bx, y, 2, 64); x.fillRect(bx, y, 64, 2); } };
  row(0, 0); row(64, 32);
  brickTex = new THREE.CanvasTexture(c); brickTex.wrapS = brickTex.wrapT = THREE.RepeatWrapping; brickTex.colorSpace = THREE.SRGBColorSpace; brickTex.anisotropy = 4;
  return brickTex;
}

// toy face: two dot eyes with highlights, brows and a mouth; expression variants
const faceCache = new Map();
export function faceTexture(kind = 'smile', skin = '#ffd25a', extra = {}) {
  const k = kind + skin + JSON.stringify(extra); if (faceCache.has(k)) return faceCache.get(k);
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = skin; x.fillRect(0, 0, 128, 128);
  if (extra.mask) { x.fillStyle = extra.mask; x.fillRect(0, 34, 128, 30); }
  if (extra.visor) { x.fillStyle = extra.visor; x.beginPath(); x.roundRect(14, 36, 100, 26, 12); x.fill(); x.fillStyle = 'rgba(255,255,255,0.5)'; x.fillRect(22, 40, 40, 5); }
  const eye = (ex) => { x.fillStyle = '#1b1612'; x.beginPath(); x.ellipse(ex, 52, 8, 10, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(ex + 3, 48, 3, 0, 7); x.fill(); };
  if (!extra.visor) {
    if (kind === 'angry' || kind === 'villain') { eye(44); eye(84); x.strokeStyle = '#1b1612'; x.lineWidth = 6; x.beginPath(); x.moveTo(30, 34); x.lineTo(56, 42); x.moveTo(98, 34); x.lineTo(72, 42); x.stroke(); }
    else if (kind === 'robot') { x.fillStyle = extra.eye || '#ff4b2b'; x.fillRect(30, 44, 22, 12); x.fillRect(76, 44, 22, 12); }
    else { eye(44); eye(84); x.strokeStyle = '#1b1612'; x.lineWidth = 5; x.beginPath(); x.moveTo(34, 34); x.lineTo(54, 32); x.moveTo(74, 32); x.lineTo(94, 34); x.stroke(); }
  }
  x.strokeStyle = '#1b1612'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath();
  if (kind === 'robot') { x.moveTo(44, 90); x.lineTo(84, 90); }
  else if (kind === 'angry' || kind === 'villain') { x.arc(64, 104, 18, 1.15 * Math.PI, 1.85 * Math.PI); }
  else if (kind === 'grin') { x.arc(64, 78, 24, 0.15 * Math.PI, 0.85 * Math.PI); x.closePath(); x.fillStyle = '#fff'; x.fill(); }
  else x.arc(64, 76, 22, 0.2 * Math.PI, 0.8 * Math.PI);
  x.stroke();
  if (extra.beard) { x.fillStyle = extra.beard; x.beginPath(); x.moveTo(16, 82); x.quadraticCurveTo(64, 140, 112, 82); x.lineTo(112, 128); x.lineTo(16, 128); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; faceCache.set(k, t); return t;
}
// chest print: an emblem shape on a hex torso (original simple geometric marks only)
const embCache = new Map();
export function emblemTexture(base, mark, shape = 'diamond') {
  const k = base + mark + shape; if (embCache.has(k)) return embCache.get(k);
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#' + new THREE.Color(base).getHexString(); x.fillRect(0, 0, 128, 128);
  x.fillStyle = '#' + new THREE.Color(mark).getHexString(); x.strokeStyle = x.fillStyle; x.lineWidth = 8; x.beginPath();
  const cx = 64, cy = 60;
  if (shape === 'diamond') { x.moveTo(cx, cy - 22); x.lineTo(cx + 18, cy); x.lineTo(cx, cy + 22); x.lineTo(cx - 18, cy); x.closePath(); x.fill(); }
  else if (shape === 'bolt') { x.moveTo(cx + 6, cy - 26); x.lineTo(cx - 14, cy + 4); x.lineTo(cx, cy + 4); x.lineTo(cx - 6, cy + 26); x.lineTo(cx + 14, cy - 4); x.lineTo(cx, cy - 4); x.closePath(); x.fill(); }
  else if (shape === 'ring') { x.arc(cx, cy, 16, 0, 7); x.stroke(); }
  else if (shape === 'hex') { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; x.lineTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20); } x.closePath(); x.fill(); }
  else if (shape === 'stripe') { x.fillRect(0, cy - 8, 128, 16); }
  else if (shape === 'chevron') { x.moveTo(cx - 24, cy - 10); x.lineTo(cx, cy + 12); x.lineTo(cx + 24, cy - 10); x.stroke(); }
  else if (shape === 'star4') { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, r = i % 2 ? 7 : 22; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.closePath(); x.fill(); }
  else if (shape === 'leaf') { x.ellipse(cx, cy, 10, 22, 0.5, 0, 7); x.fill(); }
  else if (shape === 'flame') { x.moveTo(cx, cy - 26); x.quadraticCurveTo(cx + 22, cy, cx, cy + 22); x.quadraticCurveTo(cx - 22, cy, cx, cy - 26); x.fill(); }
  else if (shape === 'circle') { x.arc(cx, cy, 14, 0, 7); x.fill(); }
  else if (shape === 'belt') { x.fillRect(0, 104, 128, 16); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; embCache.set(k, t); return t;
}
