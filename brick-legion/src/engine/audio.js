// Procedural WebAudio: brick clacks, pip tinks (rising pitch chain), punches, whooshes, power charge/release,
// UI blips and an adaptive music loop that layers up in combat. No samples, no copyrighted music.
import { G } from './core.js';

let ctx = null, master, sfx, mus, noiseBuf, comp;
const vol = { master: 0.8, sfx: 0.9, music: 0.55 };

export function initAudio() {
  const start = () => {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ctx.destination);
    master = ctx.createGain(); master.connect(comp); sfx = ctx.createGain(); sfx.connect(master); mus = ctx.createGain(); mus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    setVolumes(G.settings ? G.settings.vol : vol);
  };
  addEventListener('pointerdown', start); addEventListener('keydown', start); addEventListener('gamepadconnected', start);
}
export function setVolumes(v) { Object.assign(vol, v || {}); if (!ctx) return; master.gain.value = vol.master; sfx.gain.value = vol.sfx; mus.gain.value = vol.music * 0.5; }
export const ready = () => !!ctx;

function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function osc(type, f, t, dur, peak, dest = sfx, f2) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); env(g, t, 0.004, peak, dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05); return o; }
function noise(t, dur, peak, type = 'bandpass', f = 2000, q = 1, dest = sfx, f2) { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q; env(g, t, 0.003, peak, dur); s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05); }
const T = () => ctx.currentTime;
let lastClack = 0;

// plastic bricks knocking together: a hard click plus a hollow resonant body
export function clack(n = 1, pitch = 1) {
  if (!ctx) return; const now = T(); if (now - lastClack < 0.012) return; lastClack = now;
  for (let i = 0; i < Math.min(n, 5); i++) { const t = now + i * 0.028 + Math.random() * 0.02, p = pitch * (0.85 + Math.random() * 0.4);
    noise(t, 0.03, 0.35, 'highpass', 3500 * p, 0.7); osc('triangle', 1400 * p, t, 0.05, 0.18, sfx, 900 * p); osc('square', 2600 * p, t, 0.018, 0.05); }
}
// pips: each pickup within a short window steps up the scale
let tinkStep = 0, tinkT = 0; const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31];
export function tink(value = 10) {
  if (!ctx) return; const now = T(); if (now - tinkT > 0.45) tinkStep = 0; tinkT = now;
  const semi = SCALE[Math.min(tinkStep++, SCALE.length - 1)], f = 1320 * Math.pow(2, semi / 12) * (value >= 1000 ? 0.5 : 1);
  osc('sine', f, now, 0.16, 0.22); osc('sine', f * 2.01, now, 0.09, 0.07); if (value >= 100) osc('triangle', f * 1.5, now + 0.05, 0.22, 0.12);
}
export function punch(power = 1) { if (!ctx) return; const t = T(); osc('sine', 150 * (1.2 - power * 0.2), t, 0.14 + power * 0.06, 0.5 * Math.min(1.4, power), sfx, 45); noise(t, 0.08, 0.35 * power, 'lowpass', 1800, 0.8); clack(1, 0.8); }
export function whoosh(len = 0.2, hi = 1) { if (!ctx) return; noise(T(), len, 0.18, 'bandpass', 500 * hi, 1.4, sfx, 2400 * hi); }
export function boom(size = 1) { if (!ctx) return; const t = T(); osc('sine', 90, t, 0.5 * size, 0.7, sfx, 28); noise(t, 0.6 * size, 0.5, 'lowpass', 900, 0.5, sfx, 120); clack(4, 0.7); }
export function zap() { if (!ctx) return; const t = T(); for (let i = 0; i < 4; i++) osc('sawtooth', 300 + Math.random() * 900, t + i * 0.03, 0.06, 0.08); noise(t, 0.15, 0.2, 'highpass', 4000, 1); }
export function blast(hi = 1) { if (!ctx) return; const t = T(); osc('square', 880 * hi, t, 0.12, 0.08, sfx, 220 * hi); noise(t, 0.08, 0.12, 'bandpass', 3000 * hi, 2); }
export function charge(dur = 0.5) { if (!ctx) return; const t = T(); osc('sawtooth', 160, t, dur, 0.06, sfx, 900); osc('sine', 320, t, dur, 0.08, sfx, 1800); }
export function release(hi = 1) { if (!ctx) return; const t = T(); osc('sine', 1200 * hi, t, 0.3, 0.18, sfx, 200); noise(t, 0.25, 0.25, 'bandpass', 1500, 0.8, sfx, 300); }
export function build(progress) { if (!ctx) return; const t = T(); osc('triangle', 500 + progress * 900, t, 0.06, 0.1); clack(1, 0.9 + progress * 0.6); }
export function built() { if (!ctx) return; const t = T(); [0, 4, 7, 12].forEach((s, i) => osc('triangle', 660 * Math.pow(2, s / 12), t + i * 0.07, 0.25, 0.16)); clack(5, 1.1); }
export function ui(kind = 'move') { if (!ctx) return; const t = T(); if (kind === 'move') osc('square', 760, t, 0.04, 0.05); else if (kind === 'ok') { osc('triangle', 880, t, 0.08, 0.12); osc('triangle', 1320, t + 0.06, 0.1, 0.1); } else if (kind === 'back') osc('triangle', 520, t, 0.1, 0.1, sfx, 380); else if (kind === 'no') osc('square', 180, t, 0.18, 0.1, sfx, 140); else if (kind === 'unlock') [0, 4, 7, 11, 14].forEach((s, i) => osc('triangle', 523 * Math.pow(2, s / 12), t + i * 0.08, 0.3, 0.14)); }
export function hurt() { if (!ctx) return; const t = T(); osc('square', 420, t, 0.18, 0.1, sfx, 180); clack(2, 0.7); }
export function swap() { if (!ctx) return; const t = T(); osc('sine', 600, t, 0.1, 0.1, sfx, 1400); clack(3, 1.2); }
export function gold() { if (!ctx) return; const t = T(); [0, 7, 12, 16, 19, 24].forEach((s, i) => { osc('triangle', 523 * Math.pow(2, s / 12), t + i * 0.09, 0.5, 0.15); osc('sine', 1046 * Math.pow(2, s / 12), t + i * 0.09, 0.3, 0.05); }); }
export function squeak() { if (!ctx) return; const t = T(); osc('square', 900, t, 0.12, 0.06, sfx, 1600); osc('square', 1500, t + 0.1, 0.1, 0.05, sfx, 900); }

// ---------- adaptive music: a step sequencer; intensity adds kick, snare and lead ----------
const THEMES = {
  title: { bpm: 104, root: 57, prog: [0, 5, 7, 3], mode: [0, 2, 4, 5, 7, 9, 11] },
  hub: { bpm: 112, root: 55, prog: [0, 4, 5, 3], mode: [0, 2, 4, 5, 7, 9, 11] },
  level: { bpm: 124, root: 52, prog: [0, 3, 5, 4], mode: [0, 2, 3, 5, 7, 8, 10] },
  boss: { bpm: 138, root: 50, prog: [0, 1, 5, 4], mode: [0, 1, 3, 5, 7, 8, 10] },
  versus: { bpm: 132, root: 53, prog: [0, 5, 3, 4], mode: [0, 2, 3, 5, 7, 9, 10] },
};
const M = { theme: null, step: 0, next: 0, intensity: 0, target: 0, on: false };
export function music(theme) { M.theme = THEMES[theme] || null; M.step = 0; M.next = ctx ? T() + 0.1 : 0; M.on = !!M.theme; }
export function intensity(v) { M.target = Math.max(0, Math.min(1, v)); }
const mf = n => 440 * Math.pow(2, (n - 69) / 12);
export function updateAudio(dt) {
  if (!ctx || !M.on) return; M.intensity += (M.target - M.intensity) * Math.min(1, dt * 1.5);
  const th = M.theme, spb = 60 / th.bpm / 4;
  while (M.next < T() + 0.12) {
    const t = M.next, s = M.step % 16, bar = Math.floor(M.step / 16) % th.prog.length, deg = th.prog[bar];
    const rootN = th.root + th.mode[deg % 7] - 12, I = M.intensity;
    if (s % 4 === 0 || (I > 0.5 && s === 10)) { osc('sine', 120, t, 0.18, 0.5 * (0.35 + I * 0.65), mus, 40); }
    if (I > 0.35 && (s === 4 || s === 12)) noise(t, 0.12, 0.25 * I, 'bandpass', 1800, 0.7, mus);
    if (s % 2 === 1) noise(t, 0.03, 0.06 + I * 0.05, 'highpass', 7000, 1, mus);
    if (s % 4 === 0 || s % 4 === 3) osc('triangle', mf(rootN + (s === 7 ? 7 : 0)), t, spb * 1.6, 0.16, mus);
    const arp = [0, 2, 4, 7][s % 4]; if (s % 2 === 0) osc('square', mf(th.root + 12 + th.mode[(deg + arp) % 7] + (deg + arp >= 7 ? 12 : 0)), t, spb * 0.9, 0.025 + 0.02 * (1 - I), mus);
    if (I > 0.6 && (s === 0 || s === 6 || s === 8 || s === 14)) osc('sawtooth', mf(th.root + 24 + th.mode[(deg + (s >> 2)) % 7]), t, spb * 1.8, 0.03 * I, mus);
    M.step++; M.next += spb;
  }
}
