// Input: keyboard (two layouts), mouse, gamepads and touch, mapped to per-player actions.
// Same action names everywhere so heroes, AI and versus fighters all read one shape of "ctrl".
import { G } from './core.js';

export const ACTIONS = ['jump', 'light', 'heavy', 'p1', 'p2', 'trav', 'interact', 'swapL', 'swapR', 'team', 'pause', 'dodge'];
const KEYMAP = [
  { // P1: WASD
    move: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'] },
    jump: ['Space'], light: ['KeyJ'], heavy: ['KeyK'], p1: ['KeyU'], p2: ['KeyI'], trav: ['ShiftLeft', 'KeyL'],
    interact: ['KeyF'], swapL: ['KeyQ'], swapR: ['KeyE'], team: ['KeyT'], pause: ['Escape'], dodge: ['KeyC'],
  },
  { // P2: arrows + numpad (with a laptop fallback on the right-hand keys)
    move: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'] },
    jump: ['Numpad0', 'Slash'], light: ['Numpad1', 'Period'], heavy: ['Numpad2', 'Comma'], p1: ['Numpad4', 'Semicolon'], p2: ['Numpad5', 'Quote'],
    trav: ['Numpad3', 'ShiftRight'], interact: ['Numpad6', 'BracketRight'], swapL: ['Numpad7'], swapR: ['Numpad9', 'BracketLeft'], team: ['Numpad8', 'Backslash'], pause: ['NumpadAdd'], dodge: ['NumpadDecimal', 'Equal'],
  },
];
// standard gamepad: A jump, X light (hold = build/interact), B heavy, Y swap, LB/RB powers, LT traversal, RT team-up
const PAD = { jump: [0], light: [2], heavy: [1], swapR: [3, 15], swapL: [14], p1: [4], p2: [5], trav: [6], team: [7], pause: [9], interact: [2], dodge: [11] };

const keys = new Set(), keysPrev = new Set(), edge = new Set();
const mouse = { b: [false, false, false], bp: [false, false, false], dx: 0, dy: 0 };
export const touch = { active: false, mx: 0, my: 0, btn: {} };
let lastDevice = 'kb';

function mkState() { const s = { mx: 0, my: 0, down: {}, pressed: {}, released: {}, hold: {} }; for (const a of ACTIONS) { s.down[a] = false; s.pressed[a] = false; s.released[a] = false; s.hold[a] = 0; } return s; }
export const players = [mkState(), mkState()];
export const ui = { up: false, down: false, left: false, right: false, confirm: false, back: false, any: false };
const padPrev = [{}, {}];
export const pads = { count: 0 };
let p2joined = false;
export function setP2(on) { p2joined = on; }

export function initInput(el) {
  addEventListener('keydown', e => { if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); keys.add(e.code); tapped.add(e.code); lastDevice = 'kb'; });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  el.addEventListener('mousedown', e => { mouse.b[e.button] = true; el.focus(); if (lockOk() && !document.pointerLockElement) requestLock(); });
  document.addEventListener('pointerlockchange', () => { const on = !!document.pointerLockElement; const self = selfRelease; selfRelease = false; lockListeners.forEach(f => f(on, self)); });
  lockEl = el;
  addEventListener('mouseup', e => { mouse.b[e.button] = false; });
  el.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('mousemove', e => { if (mouse.b[2] || document.pointerLockElement) { mouse.dx += e.movementX; mouse.dy += e.movementY; } });
}

// a key tapped and released between two frames still counts as down for one frame
const tapped = new Set();
const isDown = k => keys.has(k) || tapped.has(k);
const anyKey = list => list && list.some(isDown);
const anyKeyPrev = list => list && list.some(k => keysPrev.has(k));

export function updateInput(dt) {
  edge.clear(); for (const k of keys) if (!keysPrev.has(k)) edge.add(k);
  const gp = (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter(Boolean);
  pads.count = gp.length;
  for (let p = 0; p < 2; p++) {
    const s = players[p], K = KEYMAP[p];
    // which gamepad drives this player: P1 gets pad 0; P2 gets pad 1 (or pad 0 when P1 is on keyboard and only one pad exists)
    const pad = p === 0 ? gp[0] : (gp[1] || null);
    let mx = (anyKey(K.move.right) ? 1 : 0) - (anyKey(K.move.left) ? 1 : 0), my = (anyKey(K.move.up) ? 1 : 0) - (anyKey(K.move.down) ? 1 : 0);
    if (pad) { const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0; if (Math.hypot(ax, ay) > 0.18) { mx = ax; my = -ay; lastDevice = 'pad'; } if (pad.buttons[12] && pad.buttons[12].pressed) my = 1; if (pad.buttons[13] && pad.buttons[13].pressed) my = -1; }
    if (p === 0 && touch.active && (touch.mx || touch.my)) { mx = touch.mx; my = touch.my; }
    const L = Math.hypot(mx, my); if (L > 1) { mx /= L; my /= L; }
    s.mx = mx; s.my = my;
    for (const a of ACTIONS) {
      let d = anyKey(K[a]);
      if (p === 0 && a === 'light' && mouse.b[0]) d = true;
      if (pad && PAD[a]) for (const b of PAD[a]) if (pad.buttons[b] && pad.buttons[b].pressed) d = true;
      if (p === 0 && touch.btn[a]) d = true;
      s.pressed[a] = d && !s.down[a]; s.released[a] = !d && s.down[a]; s.down[a] = d; s.hold[a] = d ? s.hold[a] + dt : 0;
    }
    if (pad) padPrev[p] = pad.buttons.map(b => b.pressed);
  }
  // menu navigation from any device
  const g0 = gp[0];
  const kp = c => isDown(c) && !keysPrev.has(c);
  const bp = (i) => g0 && g0.buttons[i] && g0.buttons[i].pressed && !(padPrev.ui && padPrev.ui[i]);
  const ax = g0 ? g0.axes[1] || 0 : 0, axx = g0 ? g0.axes[0] || 0 : 0;
  const stickUp = ax < -0.6 && !(padPrev.uiAx < -0.6), stickDn = ax > 0.6 && !(padPrev.uiAx > 0.6), stickL = axx < -0.6 && !(padPrev.uiAxx < -0.6), stickR = axx > 0.6 && !(padPrev.uiAxx > 0.6);
  ui.up = kp('ArrowUp') || kp('KeyW') || bp(12) || stickUp; ui.down = kp('ArrowDown') || kp('KeyS') || bp(13) || stickDn;
  ui.left = kp('ArrowLeft') || kp('KeyA') || bp(14) || stickL; ui.right = kp('ArrowRight') || kp('KeyD') || bp(15) || stickR;
  ui.confirm = kp('Enter') || kp('Space') || kp('NumpadEnter') || bp(0); ui.back = kp('Escape') || kp('Backspace') || bp(1);
  ui.pause = kp('Escape') || bp(9); ui.any = ui.confirm || ui.back || ui.up || ui.down;
  if (g0) { padPrev.ui = g0.buttons.map(b => b.pressed); padPrev.uiAx = ax; padPrev.uiAxx = axx; }
  keysPrev.clear(); for (const k of keys) keysPrev.add(k); tapped.clear();
  mouse.dxF = mouse.dx; mouse.dyF = mouse.dy; mouse.dx = 0; mouse.dy = 0;
}
// pointer lock: the camera follows the mouse while playing. lockOk() is supplied by main (in gameplay, no menu open)
let lockEl = null, lockOk = () => false; const lockListeners = [];
export function setLockCheck(f) { lockOk = f; }
export function onLockChange(f) { lockListeners.push(f); }
export function requestLock() { try { const r = lockEl && lockEl.requestPointerLock && lockEl.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { } }
let selfRelease = false; // true while a release we asked for is in flight, so only the player's Esc opens the pause menu
export function releaseLock() { try { if (document.pointerLockElement) { selfRelease = true; document.exitPointerLock(); } } catch (e) { } }
export const mouseLocked = () => !!document.pointerLockElement;
export const mouseLook = () => ({ dx: mouse.dxF || 0, dy: mouse.dyF || 0 });
export function padLook(p) { const gp = navigator.getGamepads ? navigator.getGamepads()[p] : null; return gp ? { x: Math.abs(gp.axes[2] || 0) > 0.2 ? gp.axes[2] : 0, y: Math.abs(gp.axes[3] || 0) > 0.2 ? gp.axes[3] : 0 } : { x: 0, y: 0 }; }
export const keyDown = c => keys.has(c);
export const keyPressed = c => edge.has(c);
export const device = () => lastDevice;
export function blank() { return mkState(); }
// synthetic presses (tests, touch, menus)
export function press(code, ms = 80) { keys.add(code); setTimeout(() => keys.delete(code), ms); }
