// Visual feedback: sparks (one Points draw), shock rings, HDR flashes (the only things that bloom),
// lightning bolts, beams, dust puffs and screen shake. Everything pooled.
import { THREE, G, V3, rnd, clamp } from './core.js';

const MAXS = 1400; let spts, sgeo, sp = [], scur = 0;
let rings = [], flashes = [], bolts = [], beams = [], scene;
export const shake = { amt: 0, kick: V3() };

function radialTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t;
}
let RT;
export function initFx(sc) {
  scene = sc; RT = radialTex();
  sgeo = new THREE.BufferGeometry();
  sgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXS * 3), 3).setUsage(THREE.DynamicDrawUsage));
  sgeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAXS * 3), 3).setUsage(THREE.DynamicDrawUsage));
  sgeo.setAttribute('size', new THREE.BufferAttribute(new Float32Array(MAXS), 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: RT }, uScale: { value: innerHeight / 2 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: 'attribute float size; attribute vec3 color; varying vec3 vC; uniform float uScale; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 vC; void main(){ vec4 t = texture2D(map, gl_PointCoord); if (t.a < 0.02) discard; gl_FragColor = vec4(vC * t.a, t.a); }',
  });
  spts = new THREE.Points(sgeo, mat); spts.frustumCulled = false; scene.add(spts);
  for (let i = 0; i < MAXS; i++) sp.push({ on: false, p: V3(), v: V3(), c: new THREE.Color(), life: 0, max: 1, s: 0.2, g: 0, drag: 0 });
  const rg = new THREE.RingGeometry(0.85, 1, 48); rg.rotateX(-Math.PI / 2);
  for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); m.visible = false; scene.add(m); rings.push({ m, t: 0, dur: 1, r: 1 }); }
  for (let i = 0; i < 24; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: RT, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.visible = false; scene.add(s); flashes.push({ s, t: 0, dur: 1, size: 1, c: new THREE.Color() }); }
  for (let i = 0; i < 16; i++) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(32 * 3), 3)); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, toneMapped: false })); l.frustumCulled = false; l.visible = false; scene.add(l); bolts.push({ l, t: 0, dur: 0.2, a: V3(), b: V3(), c: new THREE.Color() }); }
  const bg = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true); bg.translate(0, 0.5, 0); bg.rotateX(Math.PI / 2);
  for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.visible = false; scene.add(m); beams.push({ m, t: 0, dur: 0.1, w: 0.2 }); }
}

const lowQ = () => G.quality === 'low';
// colour can exceed 1 for HDR glow (bloom picks it up)
export function sparks(pos, color = 0xffd36b, n = 12, speed = 6, opts = {}) {
  const c = new THREE.Color(color).multiplyScalar(opts.hdr || 4.5); if (lowQ()) n = Math.ceil(n / 2);
  for (let k = 0; k < n; k++) {
    const s = sp[scur]; scur = (scur + 1) % MAXS;
    s.on = true; s.p.copy(pos); if (opts.jitter) s.p.add(V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(opts.jitter));
    const v = V3(rnd(-1, 1), rnd(-0.2, 1), rnd(-1, 1)).normalize().multiplyScalar(speed * rnd(0.3, 1)); if (opts.dir) v.addScaledVector(opts.dir, speed);
    s.v.copy(v); s.c.copy(c); s.life = s.max = (opts.life || 0.45) * rnd(0.6, 1.2); s.s = (opts.size || 0.18) * rnd(0.6, 1.3); s.g = opts.g ?? 14; s.drag = opts.drag ?? 1.5;
  }
}
export function dust(pos, n = 8, color = 0x9a8f80, size = 0.9) {
  // dust is a normal-blended puff, faked with dim additive points so it stays one draw
  sparks(pos, color, n, 2.2, { hdr: 0.35, size, life: 0.9, g: -0.5, drag: 2.5, jitter: 0.5 });
}
export function ring(pos, color = 0xffffff, radius = 4, dur = 0.4, hdr = 4) {
  const r = rings.find(x => !x.m.visible) || rings[0]; r.m.visible = true; r.m.position.copy(pos); r.m.position.y += 0.08; r.t = 0; r.dur = dur; r.r = radius;
  r.m.material.color.set(color).multiplyScalar(hdr);
}
export function flash(pos, color = 0xffffff, size = 3, dur = 0.18, hdr = 4.5) {
  const f = flashes.find(x => !x.s.visible) || flashes[0]; f.s.visible = true; f.s.position.copy(pos); f.t = 0; f.dur = dur; f.size = size; f.c.set(color).multiplyScalar(hdr);
}
export function bolt(a, b, color = 0x9fdcff, dur = 0.18) {
  const o = bolts.find(x => !x.l.visible) || bolts[0]; o.l.visible = true; o.a.copy(a); o.b.copy(b); o.t = 0; o.dur = dur; o.c.set(color).multiplyScalar(5); o.l.material.color.copy(o.c); jag(o);
}
function jag(o) {
  const arr = o.l.geometry.attributes.position.array, n = 32, d = o.b.clone().sub(o.a), L = d.length();
  for (let i = 0; i < n; i++) { const u = i / (n - 1), j = (i === 0 || i === n - 1) ? 0 : L * 0.06;
    arr[i * 3] = o.a.x + d.x * u + rnd(-j, j); arr[i * 3 + 1] = o.a.y + d.y * u + rnd(-j, j); arr[i * 3 + 2] = o.a.z + d.z * u + rnd(-j, j); }
  o.l.geometry.attributes.position.needsUpdate = true;
}
// a straight glowing beam a->b, kept alive by calling every frame
export function beam(a, b, color = 0xfff0a0, width = 0.25, dur = 0.06) {
  const o = beams.find(x => !x.m.visible) || beams[0]; o.m.visible = true; o.t = 0; o.dur = dur; o.w = width;
  o.m.position.copy(a); o.m.lookAt(b); o.m.scale.set(width, width, a.distanceTo(b)); o.m.material.color.set(color).multiplyScalar(4.5);
}
export function addShake(a) { if (G.settings && G.settings.shake === false) return; shake.amt = Math.min(1.4, shake.amt + a); }

export function updateFx(dt) {
  const P = sgeo.attributes.position.array, C = sgeo.attributes.color.array, S = sgeo.attributes.size.array;
  for (let i = 0; i < MAXS; i++) {
    const s = sp[i];
    if (!s.on) { S[i] = 0; continue; }
    s.life -= dt; if (s.life <= 0) { s.on = false; S[i] = 0; continue; }
    s.v.y -= s.g * dt; s.v.multiplyScalar(1 - Math.min(1, s.drag * dt)); s.p.addScaledVector(s.v, dt);
    const k = s.life / s.max; P[i * 3] = s.p.x; P[i * 3 + 1] = s.p.y; P[i * 3 + 2] = s.p.z;
    C[i * 3] = s.c.r * k; C[i * 3 + 1] = s.c.g * k; C[i * 3 + 2] = s.c.b * k; S[i] = s.s * (0.5 + 0.5 * k) * 10;
  }
  sgeo.attributes.position.needsUpdate = true; sgeo.attributes.color.needsUpdate = true; sgeo.attributes.size.needsUpdate = true;
  spts.material.uniforms.uScale.value = innerHeight / 20;
  for (const r of rings) { if (!r.m.visible) continue; r.t += dt; const u = r.t / r.dur; if (u >= 1) { r.m.visible = false; continue; } const e = 1 - Math.pow(1 - u, 3); r.m.scale.setScalar(0.2 + r.r * e); r.m.material.opacity = 1 - u; }
  for (const f of flashes) { if (!f.s.visible) continue; f.t += dt; const u = f.t / f.dur; if (u >= 1) { f.s.visible = false; continue; } f.s.scale.setScalar(f.size * (0.6 + u * 0.8)); f.s.material.color.copy(f.c).multiplyScalar(1 - u); }
  for (const o of bolts) { if (!o.l.visible) continue; o.t += dt; if (o.t >= o.dur) { o.l.visible = false; continue; } if (Math.random() < 0.5) jag(o); o.l.material.opacity = 1 - o.t / o.dur; }
  for (const o of beams) { if (!o.m.visible) continue; o.t += dt; if (o.t >= o.dur) { o.m.visible = false; continue; } o.m.material.opacity = 0.8 * (1 - o.t / o.dur) + 0.2; }
  shake.amt = Math.max(0, shake.amt - dt * 2.4);
}
