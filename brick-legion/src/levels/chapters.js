// Level generator for Chapters 2-6. A level def's `gen` block ({ theme, gates, diff, boss }) becomes a full script
// with the same shape as the hand-built Chapter 1 scripts: build / intro / objectives / outro (see story.js).
// Layout of a normal level, running down -Z:
//   start pad + fight -> build a bridge over a gap -> fight -> tag gate -> floating stepping stones -> fight -> tag gate
//   -> arena fight (-> third tag gate) -> Keystone trail end.  10 mini-kits: 5 free, 5 behind Free Play tag gates.
// Boss levels: a themed arena with breakable tiles + pillars and a titan (enemies/titan.js) whose shield phases are
// dropped by the arena gates listed in gen.gates.
import { THREE, G, V3, emit, on } from '../engine/core.js';
import { block, prop, buildable, piece, kitRoot, kitFinalize, minikit } from '../world/kit.js';
import { gate, gates } from '../world/gates.js';
import { GATES, TAGS } from '../data/tags.js';
import { THEMES } from '../data/themes.js';
import { heroById } from '../data/heroes.js';
import { spawnEnemy } from '../enemies/ai.js';
import { spawnTitan } from '../enemies/titan.js';
import { world } from '../engine/physics.js';
import { setSky } from '../engine/renderer.js';
import { sparks, ring, bolt } from '../engine/fx.js';
import { spawnPips } from '../engine/pools.js';
import { plastic } from '../figures/materials.js';
import * as audio from '../engine/audio.js';

// ---------- helpers ----------
const seeded = (str) => { let h = 2166136261; for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
const tagOk = (d, tag) => (d.tags || []).includes(tag) && !(tag === 'STRENGTH' && d.strengthLite);
const PATH_TYPES = ['handle', 'terminal', 'electric', 'rune', 'speedSwitch', 'iceBlock'];
// keep the authored gate if the squad can open it, otherwise swap to one it can (Free Play), else a build pile
function pickGate(type, ids) {
  const defs = ids.map(id => heroById(id, G.save)).filter(Boolean); const can = t => (GATES[t] || []).some(tag => defs.some(d => tagOk(d, tag)));
  if (can(type)) return type; return PATH_TYPES.find(can) || 'build';
}
const VERB = { handle: 'Pull the orange handle', terminal: 'Hack the terminal', electric: 'Zap the electric panel', rune: 'Cast on the magic rune', speedSwitch: 'Spin the speed switch', iceBlock: 'Melt the gold-ice door', build: 'Build the door switch' };
function gateText(type, ids) {
  if (type === 'build') return VERB.build + ' (hold F / X)';
  const tags = GATES[type]; const who = ids.map(id => heroById(id, G.save)).filter(d => d && tags.some(t => tagOk(d, t))).map(d => d.name);
  return `${VERB[type]} (${tags.join(' / ')}${who.length ? ': ' + who.slice(0, 2).join(' or ') : ''})`;
}
const villain = (pos, yaw = 0) => { const u = spawnEnemy('unmaker', pos); u.team = 'civ'; u.invuln = 1e9; u.brain = null; u.yaw = yaw; return u; };
function lines(r, list, where) {
  return (list || []).map(([who, text, anim]) => {
    let c; if (who === 'B') c = r.boss && !r.boss.dead ? r.boss : (r.unmaker || (r.unmaker = villain(where.clone(), 0))); else if (who === 'U') c = r.unmaker || (r.unmaker = villain(where.clone(), 0)); else c = r.hero(who);
    return { who: c, text, anim };
  });
}
function voidFloor(T, y = -14) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), T.scenery === 'clouds' ? new THREE.MeshStandardMaterial({ color: T.voidC, roughness: 1 }) : new THREE.MeshPhysicalMaterial({ color: T.voidC, roughness: T.scenery === 'pyramids' ? 0.9 : 0.15, clearcoat: T.scenery === 'pyramids' ? 0 : 0.8 }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; kitRoot().add(m);
}
// big background shapes, all merged into the static mesh (one draw call)
function scenery(T, rnd, z0, z1, n = 26, avoid = 10) {
  const c = () => T.deco[Math.floor(rnd() * T.deco.length)];
  for (let i = 0; i < n; i++) {
    const side = rnd() < 0.5 ? -1 : 1; const x = side * (avoid + 4 + rnd() * 40), z = z0 + (z1 - z0) * rnd();
    switch (T.scenery) {
      case 'spires': { const w = 2 + rnd() * 3, h = 12 + rnd() * 30; block(x, -14, z, w, h, w, c(), { studs: false, solid: false }); block(x, -14 + h, z, w * 0.6, 3 + rnd() * 4, w * 0.6, 0xffffff, { studs: false, solid: false }); break; }
      case 'trees': { const h = 10 + rnd() * 16, s = 5 + rnd() * 5; block(x, -14, z, 1.8, h, 1.8, 0x6a4a2a, { studs: false, solid: false }); block(x, -14 + h, z, s, 3, s, c(), { studs: false, solid: false }); block(x, -11 + h, z, s * 0.65, 2.4, s * 0.65, c(), { studs: false, solid: false }); break; }
      case 'clouds': { const y = -10 + rnd() * 34, w = 6 + rnd() * 12; block(x, y, z, w, 1.6, w * 0.6, 0xffffff, { studs: false, solid: false }); block(x + w * 0.15, y + 1.6, z, w * 0.55, 1.4, w * 0.4, 0xf4f8ff, { studs: false, solid: false }); break; }
      case 'pyramids': { const b = 8 + rnd() * 14, col = c(); for (let k = 0; k < 5; k++) { const s = b * (1 - k / 5); block(x, -14 + k * b * 0.22, z, s, b * 0.22, s, col, { studs: false, solid: false }); } break; }
      case 'shards': { const y = -8 + rnd() * 30, s = 1.5 + rnd() * 5; block(x, y, z, s, s * (0.6 + rnd()), s, c(), { studs: false, solid: false }); if (rnd() < 0.4) block(x, y - 3, z, s * 0.4, 1, s * 0.4, 0xc04aff, { studs: false, solid: false }); break; }
    }
  }
}
function pad(T, z0, z1, y = 0) { const len = Math.abs(z1 - z0), zc = (z0 + z1) / 2; block(0, y - 1, zc, 12, 1, len, T.plat, { studs: false }); for (const s of [-1, 1]) block(s * 6.25, y - 1, zc, 0.5, 1.35, len, T.edge, { studs: false }); }
// a tag-gated door across the walkway. returns { kind, gate|pile, door }
function door(r, T, type, z) {
  for (const s of [-1, 1]) block(s * 4.25, 0, z, 3.5, 8, 1, T.edge, { studs: false });
  block(0, 4.5, z, 5, 3.5, 1, T.edge, { studs: false });
  if (type === 'iceBlock') return { kind: 'gate', gate: gate('iceBlock', 0, 0, z, { size: [5, 4.5, 0.8] }) };
  const d = piece(0, 0, z, 5, 4.5, 0.8, T.deco[3] ?? 0x8a8a96);
  const open = () => { d.remove(true); audio.built(); emit('toast', { text: 'Gate open!' }); };
  if (type === 'build') return { kind: 'build', pile: buildable(3.5, 0, z + 3, { label: 'Build the door switch', result: open }), door: d };
  return { kind: 'gate', gate: gate(type, 3.5, 0, z + 3, { onOpen: open }), door: d };
}
const FREEPLAY_TYPES = ['laser', 'target', 'ghostWall', 'seed', 'grapple', 'vent', 'handle', 'electric', 'speedSwitch', 'rune', 'terminal', 'iceBlock'];
function kitGate(r, i, type, x, y, z) {
  const mk = (kx = 0, ky = y, kz = -1.8) => () => minikit(x + kx, ky, z + kz, i);
  switch (type) {
    case 'laser': return gate('laser', x, y, z, { size: [3], rot: Math.PI / 2, onOpen: mk(x < 0 ? -1.5 : 1.5, y, 0) });
    case 'target': return gate('target', x, y + 3.5, z, { onOpen: mk(0, y, 0) });
    case 'ghostWall': return gate('ghostWall', x, y, z, { size: [3, 3, 0.4], onOpen: mk() });
    case 'grapple': return gate('grapple', x, y + 7, z, { onOpen: mk(0, y, 0) });
    case 'vent': return gate('vent', x, y, z, { exit: V3(x, y, z - 2), onOpen: mk(0, y, -2.5) });
    case 'iceBlock': return gate('iceBlock', x, y, z, { onOpen: mk(0, y, -1.5) });
    default: return gate(type, x, y, z, { onOpen: mk(0, y, 1.6) });
  }
}

export function genScript(def) { const T = THEMES[def.gen.theme] || THEMES.frost; return def.gen.boss ? bossScript(def, T) : levelScript(def, T); }

// ================================================================ normal level
function levelScript(def, T) {
  const g = def.gen, D = g.diff || 1;
  return {
    build(r) {
      const rnd = seeded(def.id); const ids = r.squadIds; world.groundY = null; world.killY = -9;
      setSky(T.sky[0], T.sky[1], 70, 260, 2.6, 1.1); voidFloor(T); scenery(T, rnd, 30, -190, 34);
      // walkway
      pad(T, 8, -20); pad(T, -27, -55); pad(T, -79, -111); pad(T, -111, -141); pad(T, -141, -154);
      const stones = [[0, 0], [2, 0.7], [-1, 1.4], [1, 0.7], [-2, 1.4], [0, 0]];
      stones.forEach(([x, y], i) => block(x, y - 1, -57 - i * 4, 3, 1, 3, i % 2 ? T.deco[1] : T.plat, { studMax: 999 }));
      block(6.5, 0.4, -67, 2.6, 1, 2.6, T.edge, { studMax: 999 }); // bonus stone
      // bridge gap
      r.bridge = buildable(3, 0, -16, { label: 'Build a bridge', result: () => { for (let i = 0; i < 7; i++) block(0, -0.7, -20.5 - i, 4, 0.7, 1, i % 2 ? T.edge : T.plat, { studMax: 999 }); kitFinalize(); } });
      // the critical-path tag gates
      const types = g.gates.map(t => pickGate(t, ids)); r.doors = [];
      [-50, -106, -136].forEach((z, i) => { if (types[i]) r.doors.push({ type: types[i], z, ...door(r, T, types[i], z) }); });
      // Keystone trail end: a glowing pedestal
      block(0, 0, -149, 2.4, 1, 2.4, T.edge, { studs: false });
      const ks = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), plastic(0xffd86a, { emissive: 0xffc23a, ei: 2.2 })); ks.position.set(0, 1.9, -149); ks.rotation.set(0.6, 0.6, 0); kitRoot().add(ks); r.ksMesh = ks;
      // props
      for (let i = 0; i < 18; i++) { const zs = [[4, -18], [-29, -46], [-81, -102], [-113, -132]][i % 4]; prop(T.props[Math.floor(rnd() * T.props.length)], -5 + rnd() * 10, 0, zs[0] + (zs[1] - zs[0]) * rnd(), rnd() * 3); }
      prop('tnt', -4.5, 0, -98); prop('tnt', 4.5, 0, -126);
      // mini-kits: 5 free + 5 behind Free Play gates
      [[-5, 0, 2], [5, 0, -40], [6.5, 1.4, -67], [-5, 0, -95], [5, 0, -146]].forEach(([x, y, z], i) => r.mk(i, x, y, z));
      const pool = [...FREEPLAY_TYPES]; for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      [[-4, 0, -8], [4, 0, -31], [-4, 0, -86], [4, 0, -118], [-4, 0, -130]].forEach(([x, y, z], i) => kitGate(r, 5 + i, pool[i], x, y, z));
      return { start: V3(0, 0, 4), yaw: Math.PI };
    },
    intro(r) { return lines(r, def.intro, V3(0, 0, -6)); },
    objectives(r) {
      const n = (a) => Math.round(a); const ids = r.squadIds;
      const doorObj = (dd) => dd.kind === 'build' ? { type: 'build', pile: dd.pile, text: gateText('build', ids), pos: dd.pile.pos } : { type: 'gate', gate: dd.gate, text: gateText(dd.type, ids), pos: dd.gate.pos };
      const list = [
        { type: 'reach', pos: V3(0, 0, -8), r: 6, text: 'Move out' },
        { type: 'defeat', text: 'Stop the Unmade Troopers', enter: (r) => { r.objective.group = r.wave(['trooper', n(3 + D / 3)], V3(0, 0, -12), 4); } },
        { type: 'build', pile: r.bridge, text: 'Build a bridge across the gap (hold F / X on the brick pile)', pos: r.bridge.pos },
        { type: 'defeat', text: 'Fight through!', enter: (r) => { r.objective.group = [...r.wave(['trooper', n(2 + D / 2)], V3(0, 0, -36), 4), ...r.wave(['drone', n(1 + D / 3)], V3(0, 2.5, -40), 5), ...r.wave(['bomber', D >= 2 ? 1 : 0], V3(0, 0, -45), 2)]; } },
        doorObj(r.doors[0]),
        { type: 'reach', pos: V3(0, 0, -81), r: 5, ry: 3, text: 'Hop across the floating stones' },
        { type: 'defeat', text: D > 2 ? 'A Shield Brute! Hit it from behind' : 'Clear the way', enter: (r) => { r.objective.group = [...r.wave(['brute', D > 2 ? 1 : 0, 'trooper', n(2 + D / 2)], V3(0, 0, -90), 5), ...r.wave(['sniper', 1], V3(4, 0, -100), 1), ...r.wave(['charger', D >= 3 ? 1 : 0], V3(0, 0, -96), 2)]; } },
        doorObj(r.doors[1]),
        { type: 'defeat', text: 'Clear the arena', enter: (r) => { r.objective.group = [...r.wave(['brute', 1 + (D > 4 ? 1 : 0), 'trooper', n(3 + D / 2)], V3(0, 0, -122), 6), ...r.wave(['drone', n(1 + D / 3)], V3(0, 3, -126), 6), ...r.wave(['sniper', D > 2 ? 1 : 0], V3(-4, 0, -134), 1), ...r.wave(['bomber', 1, 'charger', D >= 4 ? 1 : 0], V3(0, 0, -132), 3)]; } },
      ];
      if (r.doors[2]) list.push(doorObj(r.doors[2]));
      list.push({ type: 'reach', pos: V3(0, 0, -147), r: 4, text: 'Reach the Keystone trail' });
      return list;
    },
    tick(r, dt) { if (r.ksMesh) { r.ksMesh.rotation.y += dt * 1.5; r.ksMesh.position.y = 1.9 + Math.sin(G.time * 2) * 0.15; } },
    outro(r) { return lines(r, def.outro, V3(2.5, 0, -151)); },
  };
}

// ================================================================ boss arena
function bossScript(def, T) {
  const g = def.gen;
  return {
    build(r) {
      const rnd = seeded(def.id); world.groundY = null; world.killY = -12;
      setSky(new THREE.Color(T.sky[0]).multiplyScalar(0.7).getHex(), T.sky[1], 60, 240, 2.4, 1.0); voidFloor(T, -16); scenery(T, rnd, 60, -60, 30, 24);
      block(0, -2, 0, 30, 2, 30, T.plat, { studs: false });
      for (const [x, z, w, d] of [[0, 15.25, 30, 0.5], [0, -15.25, 30, 0.5], [15.25, 0, 0.5, 31], [-15.25, 0, 0.5, 31]]) block(x, -2, z, w, 2.6, d, T.edge, { studs: false });
      r.tiles = []; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; const x = Math.cos(a) * 20, z = Math.sin(a) * 20; r.tiles.push(piece(x, -2, z, 5.6, 2, 5.6, i % 2 ? T.plat : T.deco[1])); }
      r.pillars = [[-12, -12], [12, -12], [-12, 12], [12, 12]].map(([x, z]) => piece(x, 0, z, 2, 7, 2, T.edge));
      for (let i = 0; i < 6; i++) prop(T.props[Math.floor(rnd() * T.props.length)], -11 + rnd() * 22, 0, -11 + rnd() * 22, rnd() * 3);
      for (let i = 0; i < 10; i++) r.mk(i, Math.cos(i / 10 * 6.283 + 0.3) * 20, 0, Math.sin(i / 10 * 6.283 + 0.3) * 20);
      return { start: V3(0, 0, 8), yaw: Math.PI };
    },
    spawnBoss(r) {
      if (r.boss) return r.boss;
      r.boss = spawnTitan(g.boss, V3(0, 0, -7), {
        unbuild: () => { const live = r.tiles.filter(t => t.alive); const t = live[Math.floor(Math.random() * live.length)]; if (t) { bolt(r.boss.handPos(), t.mesh.position.clone(), 0xc04aff, 0.4); setTimeout(() => t.remove(true), 350); } },
      });
      r.boss.yaw = 0; r.enemies.push(r.boss); return r.boss;
    },
    intro(r) { this.spawnBoss(r); return lines(r, def.intro, V3(4, 0, -12)); },
    objectives(r) {
      const R = r, B = this.spawnBoss(r), ids = r.squadIds; const [tA, tB] = (g.gates || []).map(t => pickGate(t, ids)); const name = B.def.name;
      if (tA === 'build' || tB === 'build') B.armor = null; // nothing this squad can use: no shield phases
      const reset = (gt) => { gt.open = false; gt.icon.visible = true; gt.progress = 0; if (gt.handle) { gt.handle.position.z = 0.35; gt.handle.rotation.x = 0; } };
      R.subs.push(on('bossPhase', ({ c, phase }) => {
        if (c !== B) return;
        if (phase === 2) {
          emit('toast', { text: 'Phase 2: Shield!', big: true, sub: tA === 'build' ? 'Keep hitting!' : gateText(tA, ids) + ' to drop it' });
          R.tiles.filter((t, i) => i % 4 === 0).forEach((t, i) => setTimeout(() => t.remove(true), i * 200));
          if (tA !== 'build') for (const s of [-1, 1]) gate(tA, s * 13, 0, 0, { rot: -s * Math.PI / 2, hold: 0.6, onOpen: (gt) => { B.dropShield(7); setTimeout(() => reset(gt), 8000); } });
        }
        if (phase === 3) {
          emit('toast', { text: 'Phase 3: Armour!', big: true, sub: tB === 'build' ? 'Finish it!' : 'Use BOTH gates: ' + gateText(tB, ids) });
          R.pillars.forEach((p, i) => setTimeout(() => p.remove(true), i * 300)); R.tiles.filter((t, i) => i % 4 === 2).forEach((t, i) => setTimeout(() => t.remove(true), i * 200));
          if (tB !== 'build') { const pair = []; let used = 0;
            for (const s of [-1, 1]) pair.push(gate(tB, s * 9, 0, 9, { hold: 0.7, onOpen: (gt) => { bolt(gt.pos.clone().add(V3(0, 1.2, 0)), B.pos.clone().add(V3(0, B.height * 0.7, 0)), B.def.fx, 0.5);
              if (++used >= 2) { B.dropShield(9); used = 0; setTimeout(() => pair.forEach(reset), 10000); } else emit('toast', { text: 'One more!' }); } })); }
        }
      }));
      let stall = 0;
      return [{ type: 'check', check: () => B.dead, text: `Defeat ${name}`, tick: (r, dt) => { emit('bossbar', { name, hp: Math.max(0, B.hp), max: B.maxHp, phase: B.bossPhase });
        const o = r.objective; const shielded = B.armor && B.bossPhase > 1 && !(B.shieldDown > 0);
        if (shielded) { const p = G.players[0]?.char; const near = p && gates.filter(gt => !gt.open && gt.mode === 'hold').sort((a, b) => a.pos.distanceToSquared(p.pos) - b.pos.distanceToSquared(p.pos))[0];
          o.pos = near ? near.pos : null; o.text = near ? `Shield up! ${B.bossPhase === 3 ? 'Use BOTH gates' : 'Use a gate'}: ${gateText(near.type, ids)}` : `Defeat ${name}`;
          stall += dt; if (stall > 22) { stall = 0; B.dropShield(5); emit('toast', { text: `${name}'s shield flickers!`, sub: 'Hit it now!' }); } }
        else { stall = 0; o.pos = null; o.text = B.vuln > 0 ? `${name} is dizzy: hit it!` : `Defeat ${name}`; } } }];
    },
    outro(r) {
      emit('bossbar', null); spawnPips(V3(0, 1, -7), 20000 + (g.diff || 1) * 3000, 8);
      const ks = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), plastic(0xffd86a, { emissive: 0xffc23a, ei: 2.6 })); ks.position.set(0, 2.2, -7); ks.rotation.set(0.6, 0.6, 0); kitRoot().add(ks);
      ring(ks.position, 0xffd86a, 6, 0.8); sparks(ks.position, 0xffd86a, 40, 8); audio.gold();
      return lines(r, def.outro, V3(4, 0, -12));
    },
  };
}
