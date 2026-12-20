// Versioned save. Storage can be missing (private mode, artifacts): everything degrades to in-memory.
import { START_UNLOCKED, SAVE_VERSION } from '../data/unlocks.js';
const KEY = 'brick-legion-save';
export const DEFAULT_SETTINGS = { quality: 'med', vol: { master: 0.8, sfx: 0.9, music: 0.55 }, shake: true, subs: 1, cb: false, tilt: false, touch: 'auto', mouse: 1, invertY: false };
export function freshSave() {
  return { v: SAVE_VERSION, pips: 0, gold: [], minikits: {}, unlocked: [...START_UNLOCKED], completed: {}, truehero: {}, cheats: {}, ownedCheats: [], foundCheats: [], custom: [], races: {}, missions: {}, settings: { ...DEFAULT_SETTINGS, vol: { ...DEFAULT_SETTINGS.vol } }, squad: ['arclight', 'tempest', 'mauler'] };
}
function migrate(s) {
  if (!s || typeof s !== 'object') return freshSave();
  const f = freshSave();
  // v0 -> v1: anything missing gets defaults; future versions add steps here
  for (const k in f) if (s[k] === undefined) s[k] = f[k];
  s.settings = { ...f.settings, ...s.settings, vol: { ...f.settings.vol, ...(s.settings && s.settings.vol) } };
  for (const id of START_UNLOCKED) if (!s.unlocked.includes(id)) s.unlocked.push(id);
  s.v = SAVE_VERSION; return s;
}
export function loadSave() {
  try { const raw = localStorage.getItem(KEY); if (raw) return migrate(JSON.parse(raw)); } catch (e) { /* storage blocked */ }
  return freshSave();
}
let pending = null;
export function writeSave(s) {
  // throttle: coalesce bursts of pip pickups into one write
  if (pending) return; pending = setTimeout(() => { pending = null; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* ignore */ } }, 400);
}
export function wipeSave() { try { localStorage.removeItem(KEY); } catch (e) { } return freshSave(); }
