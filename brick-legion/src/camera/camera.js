// Third-person action camera: frames the hero, pulls back in fights, orbit on right-drag / right stick,
// cinematic cut for ultimates, and dynamic split-screen that merges when players are close.
import { THREE, G, V3, clamp, damp, lerp, on } from '../engine/core.js';
import { shake } from '../engine/fx.js';
import { raycast } from '../engine/physics.js';
import { mouseLook, padLook, mouseLocked } from '../engine/input.js';

class Cam {
  constructor() { this.cam = new THREE.PerspectiveCamera(50, 1, 0.1, 500); this.yaw = 0; this.pitch = 0.5; this.dist = 11; this.tgt = V3(); this.look = V3(); this.pos = V3(0, 8, 12); this.fight = 0; this.userT = 0; this.fov = 50; }
}
export const cams = [new Cam(), new Cam()];
let split = 0; // 0 merged .. 1 split (animated)
let cine = null; export const camState = { cine: false, split: false, letterbox: 0 };
export const camYaw = (pidx) => (camState.split ? cams[pidx] : cams[0]).yaw;

export function resetCams(yaw = 0, pos) { for (const c of cams) { c.yaw = yaw; c.pitch = 0.5; c.dist = 11; if (pos) { c.tgt.copy(pos); c.look.copy(pos); c.pos.copy(pos).add(V3(-Math.sin(yaw) * 11, 6, -Math.cos(yaw) * 11)); } } cine = null; split = 0; }
on('cinematic', e => { cine = { ...e, t: 0, ang: Math.atan2(e.a.pos.x - e.b.pos.x, e.a.pos.z - e.b.pos.z) + Math.PI / 2 }; });

function follow(c, target, dt, extraDist = 0, pidx = 0) {
  // manual orbit input
  const m = mouseLook(); const pl = padLook(pidx);
  if (pidx === 0 && (m.dx || m.dy)) { const sens = (G.settings && G.settings.mouse) || 1, inv = G.settings && G.settings.invertY ? -1 : 1; c.yaw -= m.dx * 0.0038 * sens; c.pitch = clamp(c.pitch + m.dy * 0.003 * sens * inv, 0.08, 1.3); c.userT = mouseLocked() ? 1e9 : 3; }
  if (pidx === 0 && !mouseLocked() && c.userT > 100) c.userT = 3;
  if (pl.x || pl.y) { c.yaw -= pl.x * dt * 2.6; c.pitch = clamp(c.pitch + pl.y * dt * 1.6, 0.12, 1.25); c.userT = 3; }
  c.userT -= dt;
  // gentle auto-follow behind movement when the player isn't steering the camera
  if (c.userT <= 0 && target.hero) { const v = target.hero.vel, sp = Math.hypot(v.x, v.z); if (sp > 4 && !target.hero.climbing) { const want = Math.atan2(v.x, v.z); let d = want - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 2.2) c.yaw += d * Math.min(1, dt * 0.6 * (sp / 8)); } }
  // fight pull-back
  c.fight = damp(c.fight, target.fight ? 1 : 0, 2, dt);
  const big = target.hero ? Math.max(1, (target.hero.sizeMul || 1) * target.hero.rig.baseScale) : 1;
  const want = (c.distBase || 11) * (0.85 + 0.15 * big) + c.fight * 4 + extraDist + (target.hero && target.hero.fly ? 2 : 0);
  c.dist = damp(c.dist, want, 3, dt);
  c.tgt.x = damp(c.tgt.x, target.p.x, 10, dt); c.tgt.z = damp(c.tgt.z, target.p.z, 10, dt); c.tgt.y = damp(c.tgt.y, target.p.y + 1.4 * big, 6, dt);
  const cp = Math.cos(c.pitch), dir = V3(-Math.sin(c.yaw) * cp, Math.sin(c.pitch), -Math.cos(c.yaw) * cp);
  let d = c.dist; const hit = raycast(c.tgt, dir, d, true); if (hit && hit.box && hit.box.kind === 'static') d = Math.max(2.5, hit.t - 0.4);
  const p = c.tgt.clone().addScaledVector(dir, d);
  c.pos.lerp(p, Math.min(1, dt * 12)); c.look.lerp(c.tgt, Math.min(1, dt * 14));
}
function apply(c) {
  c.cam.position.copy(c.pos); if (shake.amt > 0) { const a = shake.amt * shake.amt * 0.6; c.cam.position.add(V3((Math.random() - 0.5) * a, (Math.random() - 0.5) * a, (Math.random() - 0.5) * a)); }
  c.cam.lookAt(c.look); c.cam.fov = damp(c.cam.fov, c.fov, 6, G.rdt || 0.016); c.cam.updateProjectionMatrix();
}

// targets: [{ p, hero, fight }] one per active player. Returns render views.
export function updateCameras(dt, targets, opts = {}) {
  camState.letterbox = damp(camState.letterbox, cine ? 1 : 0, 6, dt);
  if (cine) {
    cine.t += dt; const c = cams[0], u = cine.t / cine.dur; const ang = cine.ang + u * 0.8;
    const ctr = cine.center.clone().add(V3(0, 1.6, 0));
    c.pos.lerp(ctr.clone().add(V3(Math.sin(ang) * 7, 1.6 + u * 2, Math.cos(ang) * 7)), Math.min(1, dt * 8)); c.look.lerp(ctr, Math.min(1, dt * 10)); c.fov = 40; apply(c); camState.cine = true;
    if (cine.t >= cine.dur) { cine = null; c.fov = 50; c.userT = 0; }
    return [{ cam: c.cam, x: 0, y: 0, w: 1, h: 1 }];
  }
  camState.cine = false;
  if (targets.length < 2) { cams[0].distBase = opts.dist || 11; follow(cams[0], targets[0], dt, 0, 0); apply(cams[0]); camState.split = false; return [{ cam: cams[0].cam, x: 0, y: 0, w: 1, h: 1 }]; }
  const a = targets[0].p, b = targets[1].p; const sep = Math.hypot(a.x - b.x, a.z - b.z) + Math.abs(a.y - b.y) * 0.5;
  const wantSplit = sep > 20 ? 1 : sep < 15 ? 0 : (camState.split ? 1 : 0);
  if (wantSplit && !camState.split) { cams[1].yaw = cams[0].yaw; cams[1].pitch = cams[0].pitch; cams[1].pos.copy(cams[0].pos); cams[1].look.copy(cams[0].look); cams[1].tgt.copy(cams[0].tgt); }
  camState.split = !!wantSplit;
  if (camState.split) {
    for (let i = 0; i < 2; i++) { cams[i].distBase = (opts.dist || 11) * 0.9; follow(cams[i], targets[i], dt, 0, i); apply(cams[i]); }
    return [{ cam: cams[0].cam, x: 0, y: 0, w: 0.5, h: 1 }, { cam: cams[1].cam, x: 0.5, y: 0, w: 0.5, h: 1 }];
  }
  const mid = { p: a.clone().lerp(b, 0.5), hero: null, fight: targets[0].fight || targets[1].fight };
  cams[0].distBase = opts.dist || 11; follow(cams[0], mid, dt, sep * 0.55, 0); apply(cams[0]);
  return [{ cam: cams[0].cam, x: 0, y: 0, w: 1, h: 1 }];
}
// a free camera path for the title flyover
export function flyover(t, center, r = 60, h = 26) {
  const c = cams[0]; const a = t * 0.07; c.pos.set(center.x + Math.sin(a) * r, h + Math.sin(t * 0.2) * 4, center.z + Math.cos(a) * r); c.look.set(center.x + Math.sin(a + 0.6) * r * 0.2, 4, center.z + Math.cos(a + 0.6) * r * 0.2); c.fov = 50; apply(c);
  return [{ cam: c.cam, x: 0, y: 0, w: 1, h: 1 }];
}
export function fixedView(pos, look, fov = 50) { const c = cams[0]; c.pos.copy(pos); c.look.copy(look); c.fov = fov; apply(c); return [{ cam: c.cam, x: 0, y: 0, w: 1, h: 1 }]; }
