// Shared game context, maths helpers and a tiny event bus.
import * as THREE from 'three';
export { THREE };

export const G = {
  scene: null, renderer: null, time: 0, rtime: 0, dt: 0, rdt: 0,
  hitstop: 0, slowT: 0, slowScale: 1, mode: 'boot', paused: false,
  players: [],      // player slots: { idx, char, input }
  chars: [],        // every live Character (heroes, companions, enemies, fighters)
  level: null,      // active level runner (hub, story, versus)
  save: null, settings: null,
  dmgScale: 1,      // versus scales damage into a 100 hp bar
  fps: 0, stats: { frames: 0 },
};

const bus = {};
export function on(e, f) { (bus[e] || (bus[e] = [])).push(f); return () => { bus[e] = bus[e].filter(x => x !== f); }; }
export function emit(e, d) { const l = bus[e]; if (l) for (const f of l.slice()) f(d); }
export function clearBus(e) { delete bus[e]; }

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const rnd = (a, b) => a + Math.random() * (b - a);
export const rndi = (a, b) => Math.floor(rnd(a, b + 1));
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const TAU = Math.PI * 2;
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const flatDist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// hit-pause: the whole simulation freezes for a few frames, the renderer keeps going
export function hitstop(ms) { G.hitstop = Math.max(G.hitstop, ms / 1000); }
export function slowmo(scale, dur) { G.slowScale = scale; G.slowT = Math.max(G.slowT, dur); }

// deterministic-ish id
let _id = 1; export const uid = () => _id++;
