// DOM UI: title, HUD, prompts, toasts, speech bubbles, menus (story, versus + character select, shop,
// Create-a-Hero, squad, settings, pause, results). Keyboard / gamepad / mouse / touch navigable.
import { THREE, G, V3, on, emit, clamp } from '../engine/core.js';
import { ui as NAV, touch, releaseLock, mouseLocked, requestLock, device } from '../engine/input.js';
import { HEROES, FORMS, POWER_POOL, TRAVEL_POOL, heroById } from '../data/heroes.js';
import { TAGS } from '../data/tags.js';
import { CHAPTERS, chapterUnlocked, keystones } from '../data/levels.js';
import { SHOP_HEROES, CHEATS, GOLD_MILESTONES } from '../data/unlocks.js';
import { ARENAS } from '../levels/versus.js';
import { pipHud } from '../engine/pools.js';
import { camState } from '../camera/camera.js';
import { writeSave, wipeSave } from '../save/save.js';
import * as audio from '../engine/audio.js';

let root, hud, layer, H = {}, screen = null, focus = 0, handlers = {};
const $ = (s, el = root) => el.querySelector(s);
const hex = c => '#' + new THREE.Color(c).getHexString();
const fmt = n => Math.floor(n).toLocaleString('en-US');

const CSS = `
:root{--ink:#2b2118;--paper:#fff7e8;--red:#e2483d;--yel:#ffcf3a;--blu:#2f7fd8;--grn:#3aa856;--sub:1}
#ui{position:fixed;inset:0;pointer-events:none;font-family:'Baloo 2','Fredoka',ui-rounded,system-ui,sans-serif;color:var(--ink);user-select:none;-webkit-user-select:none}
#ui *{box-sizing:border-box}
.panel{background:var(--paper);border:4px solid var(--ink);border-radius:18px;box-shadow:0 6px 0 var(--ink),0 14px 30px rgba(0,0,0,.25)}
.scr{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:auto;background:rgba(40,28,18,.35);backdrop-filter:blur(2px)}
.scr.clear{background:none;backdrop-filter:none}
.menu{padding:22px 26px;min-width:min(420px,92vw);max-width:min(980px,96vw);max-height:92vh;overflow:auto}
.menu h2{margin:0 0 10px;font-size:30px;letter-spacing:.5px}
.menu p{margin:4px 0 12px;font-size:16px;opacity:.85}
.btn{display:flex;align-items:center;gap:10px;width:100%;margin:7px 0;padding:10px 16px;font:inherit;font-size:20px;font-weight:700;color:var(--ink);background:#fff;border:3px solid var(--ink);border-radius:12px;box-shadow:0 4px 0 var(--ink);cursor:pointer;text-align:left;transition:transform .06s}
.btn.f{background:var(--yel);transform:translateY(-2px);box-shadow:0 6px 0 var(--ink)}
.btn.dis{opacity:.45}
.btn small{font-size:14px;font-weight:600;opacity:.75;margin-left:auto}
.row{display:flex;gap:10px;flex-wrap:wrap}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px}
.card{padding:6px;border:3px solid var(--ink);border-radius:12px;background:#fff;box-shadow:0 3px 0 var(--ink);text-align:center;font-weight:800;font-size:13px;cursor:pointer;position:relative}
.card img{width:72px;height:72px;image-rendering:auto;display:block;margin:0 auto 2px}
.card.f{background:var(--yel);transform:translateY(-2px)}
.card.lock{filter:grayscale(1);opacity:.5}
.card .tg{display:flex;gap:2px;justify-content:center;flex-wrap:wrap;margin-top:2px}
.tag{display:inline-flex;align-items:center;gap:3px;padding:0 6px;border-radius:8px;border:2px solid var(--ink);font-size:11px;font-weight:800;background:#fff;line-height:16px}
#title{flex-direction:column;background:linear-gradient(180deg,rgba(255,230,170,.0),rgba(60,30,10,.45))}
.logo{font-size:clamp(48px,10vw,118px);font-weight:900;line-height:.9;color:var(--yel);-webkit-text-stroke:5px var(--ink);paint-order:stroke;text-shadow:0 8px 0 var(--ink),0 16px 26px rgba(0,0,0,.35);letter-spacing:2px;text-align:center;transform:rotate(-2deg)}
.logo b{display:block;color:var(--red);font-size:.62em}
.tagline{margin:12px 0 18px;font-size:20px;font-weight:700;color:#fff;text-shadow:0 2px 0 var(--ink)}
#hud{position:absolute;inset:0}
.hp{position:absolute;top:14px;left:14px;display:flex;flex-direction:column;gap:8px}
.pbox{display:flex;align-items:center;gap:8px;padding:6px 10px 6px 6px}
.pbox img{width:52px;height:52px;border-radius:10px;border:3px solid var(--ink);background:#fff}
.hearts{display:flex;gap:3px;font-size:22px;line-height:1}
.heart{color:var(--red);text-shadow:0 2px 0 var(--ink)} .heart.e{color:#d8cfc0}
.sq{display:flex;gap:4px;margin-top:3px}
.sq img{width:30px;height:30px;border-radius:7px;border:2px solid var(--ink);opacity:.55;background:#fff}
.sq img.a{opacity:1;outline:3px solid var(--yel)}
.cds{display:flex;gap:4px;margin-top:3px}
.cd{width:46px;height:18px;border:2px solid var(--ink);border-radius:6px;background:#fff;position:relative;overflow:hidden;font-size:10px;font-weight:800;text-align:center;line-height:14px}
.cd i{position:absolute;inset:0;background:rgba(43,33,24,.35);transform-origin:left}
.pips{position:absolute;top:14px;right:14px;padding:8px 14px;text-align:right}
.pips .n{font-size:30px;font-weight:900;line-height:1}
.pips .m{font-size:16px;font-weight:900;color:var(--red)}
.pips .th{height:10px;border:2px solid var(--ink);border-radius:6px;margin-top:5px;background:#fff;overflow:hidden;width:190px}
.pips .th i{display:block;height:100%;background:linear-gradient(90deg,#ffcf3a,#ff9a1f)}
.meter{position:absolute;bottom:18px;left:50%;transform:translateX(-50%);width:min(320px,60vw);height:20px;border:3px solid var(--ink);border-radius:10px;background:#fff;overflow:hidden;box-shadow:0 3px 0 var(--ink)}
.meter i{display:block;height:100%;background:linear-gradient(90deg,#ff5ad0,#ffcf3a)}
.meter b{position:absolute;inset:0;text-align:center;font-size:12px;line-height:14px;font-weight:900}
.meter.full{animation:pulse .5s infinite alternate}
@keyframes pulse{to{transform:translateX(-50%) scale(1.06)}}
.obj{position:absolute;top:84px;left:50%;transform:translateX(-50%);padding:6px 16px;font-size:calc(18px*var(--sub));font-weight:800;max-width:80vw;text-align:center}
.prompt{position:absolute;bottom:58px;left:50%;transform:translateX(-50%);padding:6px 16px;font-size:calc(18px*var(--sub));font-weight:800;display:flex;align-items:center;gap:8px}
.prompt.bad{background:#ffe2dc}
.prompt .bar{width:90px;height:10px;border:2px solid var(--ink);border-radius:6px;overflow:hidden;background:#fff}.prompt .bar i{display:block;height:100%;background:var(--grn)}
.toasts{position:absolute;top:30%;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px}
.toast{padding:6px 16px;font-weight:800;font-size:calc(20px*var(--sub));animation:pop .25s ease-out}
.toast.big{font-size:calc(34px*var(--sub));background:var(--yel)}
.toast small{display:block;font-size:.5em;opacity:.8;text-align:center}
@keyframes pop{from{transform:scale(.6);opacity:0}}
.hint{position:absolute;bottom:96px;left:50%;transform:translateX(-50%);padding:4px 12px;font-size:calc(15px*var(--sub));font-weight:700;opacity:.95}
.timer{position:absolute;top:14px;left:50%;transform:translateX(-50%);padding:4px 14px;font-size:26px;font-weight:900}
.boss{position:absolute;top:56px;left:50%;transform:translateX(-50%);width:min(520px,80vw);padding:6px 12px}
.boss .bb{height:16px;border:3px solid var(--ink);border-radius:8px;background:#fff;overflow:hidden}.boss .bb i{display:block;height:100%;background:linear-gradient(90deg,#e2483d,#ff9a1f)}
.lb{position:absolute;left:0;right:0;height:0;background:#111;transition:height .3s}
.lb.t{top:0}.lb.b{bottom:0}
.bubble{position:absolute;transform:translate(-50%,-100%);max-width:min(360px,70vw);padding:10px 14px;font-size:calc(18px*var(--sub));font-weight:800;background:#fff;border:4px solid var(--ink);border-radius:18px;box-shadow:0 5px 0 var(--ink)}
.bubble:after{content:'';position:absolute;left:24px;bottom:-16px;border:10px solid transparent;border-top:14px solid var(--ink)}
.bubble b{display:block;font-size:13px;color:var(--red)}
.mousechip{position:absolute;bottom:52px;right:14px;padding:4px 10px;font-size:13px;font-weight:800;opacity:.9}
.cs-skip{position:absolute;bottom:14px;right:16px;padding:4px 10px;font-size:14px;font-weight:800}
.arrow{position:absolute;width:0;height:0;border-left:14px solid transparent;border-right:14px solid transparent;border-bottom:26px solid var(--yel);filter:drop-shadow(0 3px 0 var(--ink));transform-origin:50% 60%}
.vs{position:absolute;top:12px;left:12px;right:12px;display:flex;justify-content:space-between;gap:12px}
.vs .f{flex:1;max-width:340px;padding:6px 10px}
.vs .f.B{text-align:right}
.vs .hb{height:18px;border:3px solid var(--ink);border-radius:9px;background:#fff;overflow:hidden;margin-top:3px}.vs .hb i{display:block;height:100%}
.vs .sc{align-self:flex-start;padding:4px 14px;font-size:28px;font-weight:900}
.cb .A i,.cb .hb.A i{background:#0072b2!important}.cb .B i,.cb .hb.B i{background:#e69f00!important}
.touch{position:absolute;inset:0;pointer-events:none}
.touch .stick{position:absolute;left:24px;bottom:24px;width:150px;height:150px;border-radius:50%;background:rgba(255,255,255,.25);border:3px solid rgba(43,33,24,.6);pointer-events:auto}
.touch .knob{position:absolute;left:50%;top:50%;width:64px;height:64px;margin:-32px;border-radius:50%;background:rgba(255,207,58,.9);border:3px solid var(--ink)}
.touch .tb{position:absolute;width:64px;height:64px;border-radius:50%;background:rgba(255,255,255,.75);border:3px solid var(--ink);font-weight:900;font-size:13px;display:flex;align-items:center;justify-content:center;pointer-events:auto}
.res td{padding:4px 10px;font-size:18px;font-weight:700}
.col{display:flex;gap:6px;flex-wrap:wrap}.sw{width:30px;height:30px;border-radius:8px;border:3px solid var(--ink);cursor:pointer}.sw.f{outline:3px solid var(--yel);transform:scale(1.1)}
.kbd{display:inline-block;padding:0 6px;border:2px solid var(--ink);border-radius:6px;background:#fff;font-size:13px;font-weight:800}
@media (max-width:640px){.pips .n{font-size:22px}.pbox img{width:40px;height:40px}.logo{-webkit-text-stroke:3px var(--ink)}}
`;

// ---------- portraits ----------
const portraits = new Map();
export function portrait(def) {
  const k = def.id + (def.custom ? JSON.stringify(def.colors) : ''); if (portraits.has(k)) return portraits.get(k);
  const d = def.duo ? FORMS[def.duo[0]] : def; const C = d.colors || {};
  const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
  x.fillStyle = '#f3e6cc'; x.fillRect(0, 0, 96, 96);
  // chest (hex) + head + stud
  x.fillStyle = hex(C.a ?? 0xd23b3b); x.beginPath(); x.moveTo(18, 96); x.lineTo(24, 70); x.lineTo(72, 70); x.lineTo(78, 96); x.fill();
  const hc = hex(C.head ?? C.skin ?? 0xffd25a); x.fillStyle = hc; x.beginPath(); x.roundRect(24, 18, 48, 48, 9); x.fill(); x.fillRect(40, 10, 16, 9);
  x.strokeStyle = '#2b2118'; x.lineWidth = 3; x.beginPath(); x.roundRect(24, 18, 48, 48, 9); x.stroke(); x.strokeRect(40, 10, 16, 9);
  const acc = (d.acc || []).map(a => typeof a === 'string' ? { k: a } : a);
  for (const a of acc) { if (['helmet', 'hood', 'hair', 'longhair', 'mohawk'].includes(a.k)) { x.fillStyle = hex(a.c ?? C.b ?? 0x333333); x.beginPath(); x.roundRect(21, 12, 54, a.k === 'hood' || a.k === 'longhair' ? 22 : 16, 8); x.fill(); x.stroke(); } if (a.k === 'visor' || d.faceX?.visor) { x.fillStyle = d.faceX?.visor || hex(a.c); x.fillRect(28, 34, 40, 10); } }
  if (d.faceX && d.faceX.visor) { x.fillStyle = d.faceX.visor; x.beginPath(); x.roundRect(28, 32, 40, 12, 5); x.fill(); }
  else { x.fillStyle = '#2b2118'; x.beginPath(); x.arc(39, 40, 4, 0, 7); x.arc(57, 40, 4, 0, 7); x.fill(); x.beginPath(); x.arc(48, 49, 9, 0.2 * Math.PI, 0.8 * Math.PI); x.stroke(); }
  const url = c.toDataURL(); portraits.set(k, url); return url;
}
const tagChips = tags => (tags || []).map(t => `<span class="tag" style="background:${TAGS[t]?.c}">${TAGS[t]?.g || ''} ${t}</span>`).join('');

// ---------- init ----------
export function initUI(h) {
  handlers = h;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  root = document.createElement('div'); root.id = 'ui'; document.body.appendChild(root);
  hud = document.createElement('div'); hud.id = 'hud'; root.appendChild(hud); layer = document.createElement('div'); root.appendChild(layer);
  hud.innerHTML = `<div class="lb t"></div><div class="lb b"></div><div class="hp"></div><div class="pips panel"><div class="n">0</div><div class="m"></div><div class="th" style="display:none"><i></i></div></div>
   <div class="obj panel" style="display:none"></div><div class="arrow" style="display:none"></div><div class="prompt panel" style="display:none"></div><div class="hint panel" style="display:none"></div>
   <div class="timer panel" style="display:none"></div><div class="boss panel" style="display:none"></div><div class="meter"><i></i><b>TEAM-UP</b></div><div class="toasts"></div><div class="bubbles"></div><div class="vs" style="display:none"></div><div class="cs-skip panel" style="display:none">Enter / A: next</div><div class="mousechip panel" style="display:none">🖱 Click to steer the camera with your mouse · Esc to release</div>`;
  H = { hp: $('.hp', hud), pips: $('.pips .n', hud), mult: $('.pips .m', hud), th: $('.pips .th', hud), obj: $('.obj', hud), arrow: $('.arrow', hud), prompt: $('.prompt', hud), hint: $('.hint', hud), timer: $('.timer', hud), boss: $('.boss', hud), meter: $('.meter', hud), toasts: $('.toasts', hud), bubbles: $('.bubbles', hud), vs: $('.vs', hud), lbt: $('.lb.t', hud), lbb: $('.lb.b', hud), skip: $('.cs-skip', hud), mchip: $('.mousechip', hud) };
  root.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b || !screen) return; focus = +b.dataset.i; activate(); });
  root.addEventListener('mousemove', e => { const b = e.target.closest('[data-i]'); if (b && screen && +b.dataset.i !== focus) { focus = +b.dataset.i; paintFocus(); } });
  bindEvents(); applySettingsUI(); initTouch();
}
export function applySettingsUI() { const s = G.save.settings; root.style.setProperty('--sub', s.subs || 1); root.classList.toggle('cb', !!s.cb); }
let promptT = 0, hintT = 0, promptData = null, hintData = null, timerData = null, bossData = null, thData = null, vsData = null, bubbles = [];
function bindEvents() {
  on('toast', t => toast(t.text, t.big, t.sub));
  on('prompt', p => { if (!p.c || p.c.pidx !== 0 && G.players.length > 1 && p.c !== G.players[0].char && p.c !== G.players[1]?.char) return; promptData = p; promptT = 0.12; });
  on('hint', h => { if (hintData && hintData.text === h.text && hintT > 0) return; hintData = h; hintT = 3; });
  on('timer', t => { timerData = t; }); on('bossbar', b => { bossData = b; }); on('truehero', t => { thData = t; }); on('versusHud', v => { vsData = v; });
  on('objective', o => { if (o.text) toast(o.text); });
  on('bubble', b => bubble(b.c, b.text, 2.2));
  on('openMenu', name => openMenu(name));
  on('results', r => show('results', r)); on('versusResult', r => show('versusResult', r));
  on('unlock', id => toast(`${heroById(id).name} UNLOCKED!`, true, 'New hero in the roster'));
  on('pipLoss', n => toast(`-${fmt(n)} pips`));
  on('levelEnd', () => { timerData = bossData = thData = vsData = null; bubbles.forEach(b => b.el.remove()); bubbles = []; });
}
function toast(text, big, sub) { const el = document.createElement('div'); el.className = 'toast panel' + (big ? ' big' : ''); el.innerHTML = text + (sub ? `<small>${sub}</small>` : ''); H.toasts.appendChild(el); while (H.toasts.children.length > 3) H.toasts.firstChild.remove(); setTimeout(() => el.remove(), big ? 2600 : 1900); }
function bubble(c, text, dur, name) { const el = document.createElement('div'); el.className = 'bubble'; el.innerHTML = (name ? `<b>${name}</b>` : '') + text; H.bubbles.appendChild(el); const b = { c, el, t: dur }; bubbles.push(b); return b; }

// ---------- per-frame HUD ----------
const _v = new THREE.Vector3();
function project(p, cam) { _v.copy(p).project(cam); return { x: (_v.x * 0.5 + 0.5) * innerWidth, y: (-_v.y * 0.5 + 0.5) * innerHeight, behind: _v.z > 1 }; }
let csBubble = null, lastLine = -1;
export function updateUI(dt) {
  const L = G.level; const inGame = L && (G.mode === 'hub' || G.mode === 'story' || G.mode === 'versus');
  hud.style.display = inGame && !(screen && screen !== 'pause') ? '' : 'none';
  if (screen) navMenu(); else if (inGame && NAV.pause) { show('pause'); audio.ui('back'); }
  if (!inGame) return;
  H.mchip.style.display = !mouseLocked() && !touch.active && device() !== 'pad' && G.mode !== 'versus' && !G.level.cutscene ? '' : 'none';
  const versus = G.mode === 'versus';
  // letterbox
  const lb = Math.max(camState.letterbox, L.cutscene ? 1 : 0) * 9; H.lbt.style.height = H.lbb.style.height = lb + 'vh';
  // player panels
  if (!versus) {
    let html = ''; for (const s of G.players) { const c = s.char; if (!c) continue; const hearts = Array.from({ length: c.maxHp }, (_, i) => `<span class="heart ${i < Math.ceil(c.hp) ? '' : 'e'}">♥</span>`).join('');
      const sq = L.squad ? L.squad.members.map(m => `<img src="${portrait(m.duoDef || m.def)}" class="${m === c ? 'a' : ''}">`).join('') : '';
      const cd = ['p1', 'p2', 'trav'].map(k => { const m = c.def[k]; if (!m) return ''; const f = c.cds[k] > 0 && c.cdMax[k] ? c.cds[k] / c.cdMax[k] : 0; const on = (m.kind === 'fly' && c.fly) || (m.kind === 'speed' && c.speedMode) || (m.kind === 'shrink' && c.sizeMode === 'small'); return `<div class="cd" title="${m.name}" style="${on ? 'background:#ffcf3a' : ''}">${k === 'trav' ? (s.idx ? '⇧' : 'L') : k === 'p1' ? (s.idx ? '4' : 'U') : (s.idx ? '5' : 'I')}<i style="transform:scaleX(${f})"></i></div>`; }).join('');
      html += `<div class="pbox panel"><img src="${portrait(c.duoDef || c.def)}"><div><div style="font-weight:900;font-size:15px">${s.idx ? 'P2 · ' : ''}${c.def.name}${c.arrowKind ? ` <small>(${c.arrowKind})</small>` : ''}</div><div class="hearts">${hearts}</div><div class="sq">${sq}</div><div class="cds">${cd}</div></div></div>`; }
    if (H.hp._h !== html) { H.hp.innerHTML = html; H.hp._h = html; }
    H.hp.style.display = ''; H.meter.style.display = L.squad ? '' : 'none';
    if (L.squad) { $('i', H.meter).style.width = (L.squad.meter * 100) + '%'; H.meter.classList.toggle('full', L.squad.meter >= 1); }
  } else { H.hp.style.display = 'none'; H.meter.style.display = 'none'; }
  // pips
  H.pips.parentElement.style.display = versus ? 'none' : ''; H.pips.textContent = fmt(G.save.pips); H.mult.textContent = pipHud.combo > 1 ? `combo ${pipHud.combo}  ×${pipHud.mult}` : '';
  if (thData && G.mode === 'story') { H.th.style.display = ''; $('i', H.th).style.width = Math.min(100, thData.pips / thData.target * 100) + '%'; H.th.title = 'True Hero'; } else H.th.style.display = 'none';
  // objective + arrow
  const o = L.objective; if (o && o.text && !L.cutscene && !versus) { if (H.obj._t !== o.text) { H.obj.textContent = o.text; H.obj._t = o.text; } H.obj.style.display = ''; } else H.obj.style.display = 'none';
  const cam = G.cam; const op = o && (o.pos || (o.group && o.group.find(e => !e.dead)?.pos) || (o.pile && o.pile.pos));
  if (op && cam && !L.cutscene && G.players[0]) { const s = project(op.clone ? op.clone().add(V3(0, 1.5, 0)) : op, cam); const cx = innerWidth / 2, cy = innerHeight / 2; let dx = s.x - cx, dy = s.y - cy; if (s.behind) { dx = -dx; dy = -dy; } const on = !s.behind && s.x > 40 && s.x < innerWidth - 40 && s.y > 40 && s.y < innerHeight - 40; const ang = Math.atan2(dy, dx); const r = Math.min(innerWidth, innerHeight) * 0.42; const x = on ? s.x : cx + Math.cos(ang) * r, y = on ? s.y - 30 : cy + Math.sin(ang) * r; H.arrow.style.display = ''; H.arrow.style.left = (x - 14) + 'px'; H.arrow.style.top = (y - 13) + 'px'; H.arrow.style.transform = `rotate(${on ? 180 : ang * 180 / Math.PI + 90}deg)`; } else H.arrow.style.display = 'none';
  // prompt / hint / timer / boss
  promptT -= dt; if (promptT > 0 && promptData && !L.cutscene) { const p = promptData; const t = p.tag && TAGS[p.tag] ? `<span class="tag" style="background:${TAGS[p.tag].c}">${TAGS[p.tag].g} ${p.tag}</span>` : ''; const html = `${t}${p.text}${p.progress > 0 ? `<span class="bar"><i style="width:${p.progress * 100}%"></i></span>` : ''}`; if (H.prompt._h !== html) { H.prompt.innerHTML = html; H.prompt._h = html; } H.prompt.className = 'prompt panel' + (p.bad ? ' bad' : ''); H.prompt.style.display = ''; } else H.prompt.style.display = 'none';
  hintT -= dt; if (hintT > 0 && hintData) { H.hint.textContent = hintData.text; H.hint.style.display = ''; } else H.hint.style.display = 'none';
  if (timerData) { H.timer.style.display = ''; H.timer.textContent = `${timerData.label ? timerData.label + ' · ' : ''}${Math.max(0, timerData.t).toFixed(1)}s`; } else H.timer.style.display = 'none';
  if (bossData) { H.boss.style.display = ''; H.boss.innerHTML = `<b>${bossData.name}</b> · phase ${bossData.phase}/3<div class="bb"><i style="width:${bossData.hp / bossData.max * 100}%"></i></div>`; } else H.boss.style.display = 'none';
  // versus
  if (versus && vsData) { H.vs.style.display = ''; const A = vsData.fighters.filter(f => f.team === 'A'), B = vsData.fighters.filter(f => f.team === 'B'); const fb = f => `<div class="f ${f.team} panel"><b>${f.name}</b>${f.cpu ? ` <small>CPU ${f.cpu}</small>` : ''}<div class="hb ${f.team}"><i style="width:${f.hp / f.max * 100}%;background:${f.team === 'A' ? '#ff9a1f' : '#17a7a0'}"></i></div></div>`; const html = `<div style="flex:1;display:flex;flex-direction:column;gap:6px">${A.map(fb).join('')}</div><div class="sc panel">${vsData.score.A} - ${vsData.score.B}</div><div style="flex:1;display:flex;flex-direction:column;gap:6px;align-items:flex-end">${B.map(fb).join('')}</div>`; if (H.vs._h !== html) { H.vs.innerHTML = html; H.vs._h = html; } } else H.vs.style.display = 'none';
  // cutscene bubble
  const cs = L.cutscene; if (cs) { H.skip.style.display = ''; const line = cs.lines[cs.i]; if (cs.i !== lastLine || !csBubble) { if (csBubble) csBubble.el.remove(); bubbles = bubbles.filter(b => b !== csBubble); csBubble = line ? bubble(line.who, line.text, 999, line.who?.def?.name || line.name) : null; lastLine = cs.i; } }
  else { H.skip.style.display = 'none'; if (csBubble) { csBubble.el.remove(); bubbles = bubbles.filter(b => b !== csBubble); csBubble = null; lastLine = -1; } }
  for (let i = bubbles.length - 1; i >= 0; i--) { const b = bubbles[i]; b.t -= dt; if (b.t <= 0 || !b.c || b.c.removed) { b.el.remove(); bubbles.splice(i, 1); continue; } if (!cam) continue; const s = project(b.c.pos.clone().add(V3(0, b.c.height + 0.6, 0)), cam); b.el.style.display = s.behind ? 'none' : ''; b.el.style.left = clamp(s.x + 60, 190, innerWidth - 190) + 'px'; b.el.style.top = clamp(s.y, 90, innerHeight - 20) + 'px'; }
}

// ---------- menus ----------
let menuData = null, items = [];
export const currentScreen = () => screen;
export function show(name, data) { releaseLock(); screen = name; menuData = data || {}; focus = 0; render(); G.paused = name !== 'title' && name !== null; }
export function hide() { screen = null; layer.innerHTML = ''; G.paused = false; if (G.level && G.mode !== 'title' && G.save.settings.touch !== 'on') requestLock(); }
function btn(i, label, small = '', cls = '') { return `<button class="btn ${cls}" data-i="${i}">${label}${small ? `<small>${small}</small>` : ''}</button>`; }
function render() {
  items = []; let html = '';
  const add = (label, act, small, cls) => { items.push(act); return btn(items.length - 1, label, small, cls); };
  const S = G.save;
  switch (screen) {
    case 'title': {
      html = `<div class="scr clear" id="title"><div class="logo">BRICK<b>LEGION</b></div><div class="tagline">Smash it. Build it. Save Brickport.</div><div class="menu panel" style="min-width:300px">
        ${add('▶ Play', () => handlers.play(), fmt(S.pips) + ' pips')}${add('Story', () => show('story'))}${add('Arena Versus', () => show('versus'))}${add('Settings', () => show('settings', { back: 'title' }))}
        <p style="font-size:13px;margin-top:10px">Move <span class="kbd">WASD</span> Jump <span class="kbd">Space</span> Attack <span class="kbd">J</span>/<span class="kbd">K</span> Powers <span class="kbd">U</span>/<span class="kbd">I</span> Travel <span class="kbd">L</span> Swap <span class="kbd">Q</span>/<span class="kbd">E</span> Team-up <span class="kbd">T</span> · P2 joins with <span class="kbd">P</span></p></div></div>`; break;
    }
    case 'pause': {
      const L = G.level; html = `<div class="scr"><div class="menu panel"><h2>Paused</h2>${add('Resume', () => hide())}
        ${G.mode !== 'versus' && L && L.squad ? add(G.players.length > 1 ? 'Player 2: leave' : 'Player 2: join', () => { G.players.length > 1 ? L.leaveP2() : L.joinP2(); hide(); }) : ''}
        ${(G.mode === 'hub' || (G.mode === 'story' && L.freeplay)) ? add('Change Squad', () => show('squad', { back: 'pause' })) : ''}
        ${G.mode === 'story' ? add('Restart Level', () => { hide(); handlers.restart(); }) : ''}
        ${add('Settings', () => show('settings', { back: 'pause' }))}
        ${G.mode !== 'hub' ? add('Back to Brickport', () => { hide(); handlers.toHub(); }) : ''}${add('Quit to Title', () => { hide(); handlers.toTitle(); })}</div></div>`; break;
    }
    case 'story': {
      const ks = keystones(S);
      html = `<div class="scr"><div class="menu panel"><h2>Story</h2><p>Keystones secured: <b>${'◆'.repeat(ks)}${'◇'.repeat(6 - ks)}</b> ${ks} / 6</p>`;
      CHAPTERS.forEach((ch, ci) => { const un = chapterUnlocked(ci, S); const done = ch.levels.filter(l => S.completed[l.id]).length;
        html += add(`${done === ch.levels.length ? '★' : un ? '▸' : '🔒'} ${ch.name}`, () => un && show('chapter', { ci }), un ? `${done}/${ch.levels.length} levels` : 'beat the previous boss', un ? '' : 'dis'); });
      html += add('Back', () => back()) + '</div></div>'; break;
    }
    case 'chapter': {
      const ch = CHAPTERS[menuData.ci];
      html = `<div class="scr"><div class="menu panel"><h2>${ch.name}</h2><p>${ch.blurb}</p>`;
      ch.levels.forEach((lv, i) => { const unlocked = i === 0 || S.completed[ch.levels[i - 1].id]; const done = S.completed[lv.id]; const kits = (S.minikits[lv.id] || []).length;
        html += add(`${done ? '★' : unlocked ? '▸' : '🔒'} ${lv.boss ? 'BOSS: ' : ''}${lv.name}`, () => unlocked && show('levelOpts', { lv, ci: menuData.ci }), `${kits}/10 kits${S.truehero[lv.id] ? ' · True Hero' : ''}`, unlocked ? '' : 'dis'); });
      html += add('Back', () => show('story')) + '</div></div>'; break;
    }
    case 'levelOpts': {
      const lv = menuData.lv; const done = S.completed[lv.id];
      html = `<div class="scr"><div class="menu panel"><h2>${lv.name}</h2><p>Story squad: ${lv.squad.map(id => heroById(id).name).join(', ')}<br>True Hero: ${fmt(lv.truehero)} pips</p>
        ${add('Story Mode', () => { hide(); handlers.story(lv.id, false); })}${add('Free Play', () => done && show('squad', { lv, freeplay: true }), done ? 'pick any 3 heroes' : 'finish Story first', done ? '' : 'dis')}${add('Back', () => show('chapter', { ci: menuData.ci ?? 0 }))}</div></div>`; break;
    }
    case 'squad': {
      // pick 3 heroes from the unlocked roster
      const sel = menuData.sel || (menuData.sel = [...(menuData.lv ? S.squad : (G.level && G.level.squad ? G.level.squad.members.map(m => m.id) : S.squad))]);
      const roster = [...HEROES.map(h => h.id), ...S.custom.map(c => c.id)];
      html = `<div class="scr"><div class="menu panel"><h2>${menuData.freeplay ? 'Free Play Squad' : 'Change Squad'}</h2><p>Pick 3 heroes. Selected: ${sel.map(id => heroById(id, S).name).join(', ')}</p><div class="grid">`;
      roster.forEach(id => { const d = heroById(id, S); const un = S.unlocked.includes(id) || d.custom; const i = items.length; items.push(() => { if (!un) { audio.ui('no'); return; } const k = sel.indexOf(id); if (k >= 0) { if (sel.length > 1) sel.splice(k, 1); } else { sel.push(id); if (sel.length > 3) sel.shift(); } audio.ui('move'); render(); });
        html += `<div class="card ${un ? '' : 'lock'}" data-i="${i}" style="${sel.includes(id) ? 'background:#c8f0b0' : ''}"><img src="${portrait(d)}">${d.name}<div class="tg">${tagChips(d.tags)}</div></div>`; });
      html += `</div>${add('Confirm', () => { if (sel.length < 3) { audio.ui('no'); return; } if (menuData.freeplay) { S.squad = [...sel]; writeSave(S); hide(); handlers.story(menuData.lv.id, true, [...sel]); } else { S.squad = [...sel]; writeSave(S); hide(); handlers.setSquad([...sel]); } })}${add('Back', () => back())}</div></div>`; break;
    }
    case 'versus': {
      const V = menuData; V.mode = V.mode || '1v1'; V.arena = V.arena ?? 0; V.slots = V.slots || [{ id: 'arclight', cpu: false }, { id: 'mauler', cpu: 'medium' }, { id: 'tempest', cpu: 'medium' }, { id: 'rime', cpu: 'medium' }];
      const n = V.mode === '1v1' ? 2 : 4; const un = HEROES.filter(h => S.unlocked.includes(h.id)).map(h => h.id).concat(S.custom.map(c => c.id));
      const cyc = (arr, v, d) => arr[(arr.indexOf(v) + d + arr.length) % arr.length];
      html = `<div class="scr"><div class="menu panel"><h2>Arena Versus</h2>${add(`Mode: ${V.mode}`, () => { V.mode = V.mode === '1v1' ? '2v2' : '1v1'; render(); }, '← →')}${add(`Arena: ${ARENAS[V.arena].name}`, () => { V.arena = (V.arena + 1) % ARENAS.length; render(); }, '← →')}<div class="row">`;
      for (let s = 0; s < n; s++) { const sl = V.slots[s]; const d = heroById(sl.id, S); const team = V.mode === '1v1' ? (s === 0 ? 'A' : 'B') : (s < 2 ? 'A' : 'B');
        html += `<div style="flex:1;min-width:180px"><div class="card" style="cursor:default;background:${team === 'A' ? '#ffe2b8' : '#c8f0ec'}"><img src="${portrait(d)}">${d.name}<div class="tg">${tagChips(d.tags)}</div></div>`;
        html += add(`◀ Hero ▶`, () => { sl.id = cyc(un, sl.id, 1); render(); }, `slot ${s + 1}`); const i = items.length - 1; V.heroIdx = V.heroIdx || {}; V.heroIdx[i] = s;
        html += add(sl.cpu ? `CPU: ${sl.cpu}` : (s === 0 ? 'Player 1' : 'Player 2'), () => { const opts = s === 0 ? [false, 'easy', 'medium', 'hard'] : [false, 'easy', 'medium', 'hard']; sl.cpu = cyc(opts, sl.cpu, 1); render(); }, s === 0 ? 'WASD' : 'arrows / pad 2') + `</div>`; }
      html += `</div>${add('FIGHT!', () => { const humans = V.slots.slice(0, n).filter(x => !x.cpu).length; if (humans > 2) { toast('Max 2 local players'); return; } let p = 0; const fighters = V.slots.slice(0, n).map((x, s) => ({ id: x.id, team: V.mode === '1v1' ? (s === 0 ? 'A' : 'B') : (s < 2 ? 'A' : 'B'), cpu: x.cpu, pidx: x.cpu ? undefined : p++ })); hide(); handlers.versus({ arena: ARENAS[V.arena].id, fighters }); })}${add('Back', () => back())}</div></div>`; break;
    }
    case 'shop': {
      html = `<div class="scr"><div class="menu panel"><h2>Hero Shop</h2><p>You have <b>${fmt(S.pips)}</b> pips · Gold Bricks: <b>${S.gold.length}</b></p><div class="grid">`;
      for (const sh of SHOP_HEROES) { const d = heroById(sh.id); const own = S.unlocked.includes(sh.id); const ms = GOLD_MILESTONES.find(m => m.id === sh.id); const i = items.length; items.push(() => { if (own) return; if (S.pips >= sh.price) { S.pips -= sh.price; S.unlocked.push(sh.id); writeSave(S); audio.ui('unlock'); toast(`${d.name} unlocked!`, true); render(); } else audio.ui('no'); });
        html += `<div class="card ${own ? '' : ''}" data-i="${i}"><img src="${portrait(d)}">${d.name}<div class="tg">${tagChips(d.tags)}</div><div style="font-size:12px">${own ? '✓ Owned' : fmt(sh.price) + ' pips' + (ms ? ` or ${ms.gold} Gold Bricks` : '')}</div></div>`; }
      html += `</div><p><b>Red-brick cheats</b> (find red bricks around Brickport, then buy; toggle on/off)</p><div class="grid">`;
      for (const ch of CHEATS) { const found = S.foundCheats.includes(ch.id), own = S.ownedCheats.includes(ch.id), onn = !!S.cheats[ch.id]; const i = items.length; items.push(() => { if (!found) { audio.ui('no'); return; } if (!own) { if (S.pips >= ch.price) { S.pips -= ch.price; S.ownedCheats.push(ch.id); S.cheats[ch.id] = true; audio.ui('unlock'); } else { audio.ui('no'); return; } } else S.cheats[ch.id] = !S.cheats[ch.id]; writeSave(S); render(); });
        html += `<div class="card ${found ? '' : 'lock'}" data-i="${i}" style="${onn ? 'background:#ffd0c8' : ''}"><div style="font-size:30px">🧱</div>${found ? ch.name : '???'}<div style="font-size:11px">${found ? ch.desc : 'Find the red brick'}</div><div style="font-size:12px">${!found ? '' : own ? (onn ? 'ON' : 'OFF') : fmt(ch.price) + ' pips'}</div></div>`; }
      html += `</div>${add('Back', () => hide())}</div></div>`; break;
    }
    case 'create': {
      const C = menuData; C.body = C.body || 'normal'; C.a = C.a ?? 0xe2483d; C.b = C.b ?? 0x2b2f3a; C.c = C.c ?? 0xffcf3a; C.p1 = C.p1 || POWER_POOL[0][0]; C.p2 = C.p2 || POWER_POOL[9][0]; C.trav = C.trav || TRAVEL_POOL[0][0]; C.emblem = C.emblem || 'diamond'; C.acc = C.acc || 'helmet';
      C.name = C.name || 'NEW HERO ' + (S.custom.length + 1);
      const PAL = [0xe2483d, 0xff9a1f, 0xffcf3a, 0x9be04a, 0x3aa856, 0x17a7a0, 0x2f7fd8, 0x1d2a55, 0x6a2c9a, 0xff5ad0, 0xf2f2f2, 0x8a9098, 0x2b2f3a, 0x7a4a26];
      const cyc = (arr, v) => arr[(arr.indexOf(v) + 1) % arr.length];
      const def = { id: 'preview', custom: true, colors: { a: C.a, b: C.b, c: C.c, skin: 0xffd25a }, acc: [{ k: C.acc, c: C.b }] };
      html = `<div class="scr"><div class="menu panel"><h2>Create-a-Hero</h2><div class="row"><div class="card" style="cursor:default;width:120px"><img src="${portrait(def)}" style="width:96px;height:96px">${C.name}</div><div style="flex:1">`;
      html += add(`Name: ${C.name}`, () => { const n = prompt('Hero name (letters only)', C.name); if (n) C.name = n.replace(/[^A-Za-z0-9 \-]/g, '').toUpperCase().slice(0, 16) || C.name; render(); });
      html += add(`Body: ${C.body}`, () => { C.body = cyc(['normal', 'big', 'small'], C.body); render(); });
      for (const k of ['a', 'b', 'c']) html += add(`${{ a: 'Main', b: 'Second', c: 'Accent' }[k]} colour <span class="sw" style="display:inline-block;width:22px;height:22px;background:${hex(C[k])}"></span>`, () => { C[k] = cyc(PAL, C[k]); render(); });
      html += add(`Headgear: ${C.acc}`, () => { C.acc = cyc(['helmet', 'hood', 'hair', 'longhair', 'mohawk', 'goggles', 'ears', 'horns', 'crown', 'antenna'], C.acc); render(); });
      html += add(`Emblem: ${C.emblem}`, () => { C.emblem = cyc(['diamond', 'bolt', 'ring', 'hex', 'stripe', 'chevron', 'star4', 'leaf', 'flame', 'circle'], C.emblem); render(); });
      html += add(`Power 1: ${C.p1}`, () => { C.p1 = cyc(POWER_POOL.map(p => p[0]), C.p1); render(); }); html += add(`Power 2: ${C.p2}`, () => { C.p2 = cyc(POWER_POOL.map(p => p[0]), C.p2); render(); }); html += add(`Travel: ${C.trav}`, () => { C.trav = cyc(TRAVEL_POOL.map(p => p[0]), C.trav); render(); });
      html += `</div></div>${add('Save to roster', () => { const id = 'custom' + Date.now().toString(36); S.custom.push({ id, name: C.name, body: C.body, a: C.a, b: C.b, c: C.c, p1: C.p1, p2: C.p2, trav: C.trav, emblem: C.emblem, acc: [{ k: C.acc, c: C.b }] }); S.unlocked.push(id); writeSave(S); audio.ui('unlock'); toast(`${C.name} joined the roster!`, true); hide(); })}${add('Back', () => hide())}</div></div>`; break;
    }
    case 'settings': {
      const s = S.settings; const pct = v => Math.round(v * 100) + '%'; const step = v => +(v >= 1 ? 0 : v + 0.1).toFixed(1);
      html = `<div class="scr"><div class="menu panel"><h2>Settings</h2>
        ${add(`Quality: ${s.quality}`, () => { s.quality = { low: 'med', med: 'high', high: 'low' }[s.quality]; handlers.quality(s.quality); writeSave(S); render(); }, 'Low / Med / High')}
        ${add(`Master volume: ${pct(s.vol.master)}`, () => { s.vol.master = step(s.vol.master); audio.setVolumes(s.vol); writeSave(S); render(); })}${add(`Music: ${pct(s.vol.music)}`, () => { s.vol.music = step(s.vol.music); audio.setVolumes(s.vol); writeSave(S); render(); })}${add(`Effects: ${pct(s.vol.sfx)}`, () => { s.vol.sfx = step(s.vol.sfx); audio.setVolumes(s.vol); writeSave(S); render(); })}
        ${add(`Mouse sensitivity: ${Math.round((s.mouse || 1) * 100)}%`, () => { s.mouse = (s.mouse || 1) >= 2 ? 0.4 : +((s.mouse || 1) + 0.2).toFixed(1); writeSave(S); render(); })}${add(`Invert mouse Y: ${s.invertY ? 'on' : 'off'}`, () => { s.invertY = !s.invertY; writeSave(S); render(); })}
        ${add(`Screen shake: ${s.shake ? 'on' : 'off'}`, () => { s.shake = !s.shake; writeSave(S); render(); })}${add(`Subtitle size: ${Math.round(s.subs * 100)}%`, () => { s.subs = s.subs >= 1.5 ? 0.8 : +(s.subs + 0.1).toFixed(1); applySettingsUI(); writeSave(S); render(); })}
        ${add(`Colour-blind safe UI: ${s.cb ? 'on' : 'off'}`, () => { s.cb = !s.cb; applySettingsUI(); writeSave(S); render(); })}${add(`Tilt-shift: ${s.tilt ? 'on' : 'off'}`, () => { s.tilt = !s.tilt; handlers.tilt(s.tilt); writeSave(S); render(); })}
        ${add(`Touch controls: ${s.touch}`, () => { s.touch = { auto: 'on', on: 'off', off: 'auto' }[s.touch]; writeSave(S); initTouch(); render(); })}
        <p style="font-size:13px"><b>Controls</b> · P1: WASD move, Space jump, J light, K heavy, U/I powers, L or Shift travel, F interact, Q/E swap, T team-up, C dodge, mouse steers the camera (click to capture), M city map + fast travel, Esc pause.<br>P2: arrows, Numpad 0 jump, 1 light, 2 heavy, 4/5 powers, 3 travel, 6 interact, 7/9 swap, 8 team-up. Gamepads: A jump, X attack (hold to build), B heavy, LB/RB powers, LT travel, RT team-up, Y / d-pad swap.</p>
        ${add('Erase save data', () => { if (confirm('Erase all progress?')) { G.save = wipeSave(); handlers.toTitle(); hide(); } })}${add('Back', () => back())}</div></div>`; break;
    }
    case 'results': {
      const r = menuData; html = `<div class="scr"><div class="menu panel"><h2>${r.def.name}: complete!</h2><table class="res"><tr><td>Pips collected</td><td>${fmt(r.pips)}</td></tr><tr><td>True Hero (${fmt(r.def.truehero)})</td><td>${r.truehero ? '★ YES' : 'not yet'}</td></tr><tr><td>Mini-kits</td><td>${r.kits} / 10</td></tr><tr><td>Gold Bricks earned</td><td>${r.golds.length}</td></tr></table>
        ${r.def.id === 'c1l3' ? '<p><b>VEIL</b> joins the roster!</p>' : ''}${r.def.keystone ? `<p><b>Keystone ${r.def.keystone} of 6 is safe!</b>${r.def.finale ? ' THE UNMAKER is beaten and Brickport stays built. You finished the story!' : ' The next chapter is open.'}</p>` : ''}${add('Back to Brickport', () => { hide(); handlers.toHub(); })}${add('Replay in Free Play', () => show('squad', { lv: r.def, freeplay: true }))}</div></div>`; break;
    }
    case 'map': {
      const L = G.level; if (!L || !L.mapData) { html = ''; screen = null; break; } const m = L.mapData(), C = m.city;
      const dc = (x, z) => z <= -90 ? '#c9d6ea' : z >= 90 ? '#cfe6c4' : Math.abs(x) <= 56 ? '#efe4d2' : x < 0 ? '#c8dcec' : '#ecd2c4';
      let svg = `<svg viewBox="${-C.halfX - 8} ${-C.halfZ - 8} ${C.halfX * 2 + 16} ${C.halfZ * 2 + 16}" style="width:100%;max-height:46vh;background:#6a6e76;border-radius:12px;display:block">`;
      svg += `<rect x="${-C.halfX - 30}" y="-60" width="22" height="120" fill="#2a86c8"/>`;
      for (const x of C.xs) for (const z of C.zs) svg += `<rect x="${x - 24}" y="${z - 26}" width="48" height="52" rx="3" fill="${dc(x, z)}"/>`;
      m.pois.forEach(p => { const i = items.length; items.push(() => { hide(); L.travel(p.x, p.z); }); svg += `<g data-i="${i}" style="cursor:pointer"><circle cx="${p.x}" cy="${p.z}" r="7" fill="${p.color}" stroke="#221" stroke-width="2"/><title>${p.label}</title></g>`; });
      if (m.me) svg += `<g transform="translate(${m.me.x} ${m.me.z}) rotate(${-m.me.yaw * 180 / Math.PI})"><polygon points="0,12 -8,-8 8,-8" fill="#ffd23a" stroke="#221" stroke-width="2.5"/></g>`;
      svg += '</svg>'; items.length = 0;
      html = `<div class="scr"><div class="menu panel" style="max-width:880px"><h2>Brickport City</h2>${svg}<p style="font-size:13px">Pick a place to fast travel there. M opens this map in the city.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:0 10px">`;
      m.pois.forEach(p => { html += add(`<span style="color:${p.color}">●</span> ${p.label}`, () => { hide(); L.travel(p.x, p.z); }); });
      html += `</div>${add('Close', () => { hide(); })}</div></div>`; break;
    }
    case 'versusResult': {
      const r = menuData; const names = r.fighters.filter(f => f.team === r.winner).map(f => f.name).join(' & ');
      html = `<div class="scr"><div class="menu panel"><h2>${names} WIN!</h2><p>Final score ${r.score.A} - ${r.score.B}</p>${add('Rematch', () => { hide(); handlers.rematch(); })}${add('Change fighters', () => { hide(); handlers.toHub(); setTimeout(() => show('versus'), 50); })}${add('Back to Brickport', () => { hide(); handlers.toHub(); })}</div></div>`; break;
    }
  }
  layer.innerHTML = html; paintFocus();
}
function back() { const b = menuData && menuData.back; if (b) show(b); else if (G.mode === 'title') show('title'); else hide(); audio.ui('back'); }
function openMenu(name) { show(name, {}); audio.ui('ok'); }
function paintFocus() { const els = layer.querySelectorAll('[data-i]'); els.forEach(e => e.classList.toggle('f', +e.dataset.i === focus)); const f = layer.querySelector(`[data-i="${focus}"]`); if (f && f.scrollIntoView) f.scrollIntoView({ block: 'nearest' }); }
function activate() { const f = items[focus]; if (f) { audio.ui('ok'); f(); } }
function navMenu() {
  const n = items.length; if (!n) return; const grid = layer.querySelector('.grid'); const cols = grid ? Math.max(1, Math.round(grid.clientWidth / 120)) : 1;
  const inGrid = grid && layer.querySelector(`.grid [data-i="${focus}"]`);
  if (NAV.down) { focus = (focus + (inGrid ? cols : 1)) % n; if (focus >= n) focus = n - 1; audio.ui('move'); paintFocus(); }
  if (NAV.up) { focus = (focus - (inGrid ? cols : 1) + n) % n; audio.ui('move'); paintFocus(); }
  if (NAV.right) { if (inGrid) { focus = Math.min(n - 1, focus + 1); paintFocus(); audio.ui('move'); } else if (screen === 'versus' || screen === 'create') activate(); }
  if (NAV.left && inGrid) { focus = Math.max(0, focus - 1); paintFocus(); audio.ui('move'); }
  if (NAV.confirm) activate();
  if (NAV.back && screen !== 'title') { if (screen === 'pause' || screen === 'results') hide(); else back(); }
}

// ---------- touch ----------
let touchEl = null;
function initTouch() {
  if (touchEl) { touchEl.remove(); touchEl = null; touch.active = false; }
  const s = G.save.settings.touch; const want = s === 'on' || (s === 'auto' && ('ontouchstart' in window) && matchMedia('(pointer:coarse)').matches); if (!want) return;
  touchEl = document.createElement('div'); touchEl.className = 'touch'; root.appendChild(touchEl); touch.active = true;
  touchEl.innerHTML = `<div class="stick"><div class="knob"></div></div>` + [['jump', 'JUMP', 24, 24, 74], ['light', 'HIT', 104, 34, 64], ['heavy', 'HEAVY', 44, 104, 64], ['p1', 'P1', 180, 40, 56], ['p2', 'P2', 124, 110, 56], ['trav', 'TRAVEL', 28, 180, 56], ['swapR', 'SWAP', 180, 120, 52], ['interact', 'USE', 230, 60, 52], ['team', 'TEAM', 240, 130, 52], ['pause', 'II', 16, 'top', 44]].map(([a, l, r, b, s]) => `<div class="tb" data-a="${a}" style="right:${r}px;${b === 'top' ? 'top:16px' : 'bottom:' + b + 'px'};width:${s}px;height:${s}px">${l}</div>`).join('');
  const stick = touchEl.querySelector('.stick'), knob = touchEl.querySelector('.knob'); let sid = null, cx = 0, cy = 0;
  stick.addEventListener('touchstart', e => { const t = e.changedTouches[0]; sid = t.identifier; const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; e.preventDefault(); }, { passive: false });
  addEventListener('touchmove', e => { for (const t of e.changedTouches) if (t.identifier === sid) { let dx = (t.clientX - cx) / 60, dy = (t.clientY - cy) / 60; const L = Math.hypot(dx, dy); if (L > 1) { dx /= L; dy /= L; } touch.mx = dx; touch.my = -dy; knob.style.transform = `translate(${dx * 44}px,${dy * 44}px)`; } }, { passive: true });
  addEventListener('touchend', e => { for (const t of e.changedTouches) if (t.identifier === sid) { sid = null; touch.mx = touch.my = 0; knob.style.transform = ''; } });
  touchEl.querySelectorAll('.tb').forEach(b => { const a = b.dataset.a; b.addEventListener('touchstart', e => { e.preventDefault(); if (a === 'pause') { if (!screen) show('pause'); return; } touch.btn[a] = true; }, { passive: false }); b.addEventListener('touchend', () => { touch.btn[a] = false; }); });
}
