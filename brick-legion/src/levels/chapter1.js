// Chapter 1 scripts: geometry, enemies, gates, mini-kits, objectives and speech-bubble cutscenes.
import { THREE, G, V3, rnd, pick, emit, on } from '../engine/core.js';
import { block, building, ground, patch, prop, buildable, piece, kitRoot, kit, kitFinalize } from '../world/kit.js';
import { removeBox } from '../engine/physics.js';
import { heroById } from '../data/heroes.js';
import { gate, gates } from '../world/gates.js';
import { spawnEnemy } from '../enemies/ai.js';
import { spawnGearjaw } from '../enemies/gearjaw.js';
import { world } from '../engine/physics.js';
import { sparks, flash, ring, bolt, addShake, dust } from '../engine/fx.js';
import { spawnBricks, spawnPips, flyBricks } from '../engine/pools.js';
import { plastic } from '../figures/materials.js';
import * as audio from '../engine/audio.js';

const water = (y = -1.6, size = 400, col = 0x2a86c8) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.08, clearcoat: 1 })); m.rotation.x = -Math.PI / 2; m.position.y = y; kitRoot().add(m); return m; };
// gate that reveals a mini-kit when opened
function gatedKit(r, i, type, x, y, z, opts = {}) { return gate(type, x, y, z, { ...opts, onOpen: () => r.mk(i, x + (opts.kx || 0), (opts.ky ?? y), z + (opts.kz || 1.8)) }); }
const villain = (pos, yaw = 0) => { const u = spawnEnemy('unmaker', pos); u.team = 'civ'; u.invuln = 1e9; u.brain = null; u.yaw = yaw; return u; };

export const SCRIPTS = {
  // ================================================================ L1 HARBOUR HAVOC
  harbour: {
    build(r) {
      world.groundY = null; world.killY = -6; water(-1.6);
      const dock = 0xa07a50, dark = 0x7a5a3a;
      block(0, -1, -14, 16, 1, 40, dock, { studs: false });               // A: docks
      block(0, -1, -48, 18, 1, 30, dock, { studs: false });               // B: crane yard
      block(0, -1, -76, 20, 1, 26, 0x9a9590, { studs: false });           // C: warehouse floor
      block(0, -1, -104, 12, 1, 30, dock, { studs: false });              // D: pier to ship
      for (let z = 4; z > -118; z -= 6) { block(-8.5, -1.6, z, 0.6, 1.6, 0.6, dark); block(8.5, -1.6, z, 0.6, 1.6, 0.6, dark); }
      for (let i = 0; i < 14; i++) prop(pick(['crate', 'barrel', 'crate', 'pallet', 'cone']), rnd(-6.5, 6.5), 0, rnd(-4, -58), rnd(0, 3));
      prop('tnt', 5, 0, -40); prop('tnt', 6, 0, -41);
      // crane + container blocking the yard
      block(-12, -1, -36, 3, 20, 3, 0xf2b01e, { studs: false }); block(-6, 19, -36, 14, 1.2, 1.2, 0xf2b01e);
      r.container = piece(0, 0, -34, 16, 3.4, 3, 0x2f74d0);
      r.cranePile = buildable(5.5, 0, -27, { label: 'Build the crane controls', result: () => r.liftContainer() });
      r.liftContainer = () => { const c = r.container; audio.charge(0.8); let t = 0; const up = { update: (dt) => { t += dt; c.mesh.position.y = 1.7 + Math.min(8, t * 6); c.mesh.position.x = -Math.max(0, t - 1) * 6; if (t > 2.4 && c.alive) { c.remove(true); kit.dyn.splice(kit.dyn.indexOf(up), 1); } } }; kit.dyn.push(up); if (c.box) { removeBox(c.box); c.box = null; } };
      // warehouse with a silver door
      for (const s of [-1, 1]) block(s * 6, 0, -62, 8, 6, 1, 0x9a5a3a, { studs: false });
      block(0, 4, -62, 4, 2, 1, 0x9a5a3a, { studs: false });
      r.silverDoor = prop('crate', 0, 0, -62, 0, { tier: 'silver', scale: 2.4, pips: 2500 });
      block(-7, 0, -80, 4, 3, 6, 0x8a8a8a); // sniper perch
      for (let i = 0; i < 6; i++) prop(pick(['crate', 'pallet', 'barrel']), rnd(-8, 8), 0, rnd(-66, -88), rnd(0, 3));
      // ship
      block(0, -1, -122, 14, 3, 18, 0xd23b3b, { studs: false }); block(0, 2, -122, 13, 0.4, 17, 0xf2e6d0, { studMax: 999 }); block(-3, 2.4, -126, 6, 3, 5, 0xf2f2f2); block(-3, 5.4, -126, 2, 3, 2, 0x333333);
      r.rampPile = buildable(0, 0, -108, { gold: true, label: 'Build a gangplank (TECH)', result: () => { for (let i = 0; i < 5; i++) block(0, 0, -110 - i * 0.7, 4, 0.5 + i * 0.5, 0.8, 0xc8a070); r.flush(); } });
      r.flush = () => kitFinalize();
      // free-play gates + mini-kits (10)
      r.mk(0, -6, 0, -10); r.mk(1, 6, 0, -50); r.mk(2, 0, 2.4, -128);
      gatedKit(r, 3, 'laser', 6, 0, -70, { size: [3], rot: Math.PI / 2, kx: 2.5, kz: 0 });
      gatedKit(r, 4, 'target', -12, 12, -38.6, { ky: 0, kx: 12, kz: -4 });
      gatedKit(r, 5, 'ghostWall', -8, 0, -88, { size: [3, 3, 0.4], kz: -2 });
      gatedKit(r, 6, 'seed', 7, 0, -95, { kx: 0, kz: 0, ky: 0 });
      gatedKit(r, 7, 'handle', -6, 0, -46);
      gatedKit(r, 8, 'speedSwitch', 6, 0, -20);
      gatedKit(r, 9, 'electric', 7, 0, -84, { kx: -2, kz: 0 });
      return { start: V3(0, 0, 0), yaw: Math.PI };
    },
    intro(r) { const a = r.heroWith('arclight'), m = r.heroWith('mauler'), b = r.heroWith('bastion');
      return [{ who: a, text: 'Readings say a Keystone Brick is somewhere in this harbour.', anim: 'pose' }, { who: m, text: 'MAULER SMASH HARBOUR?', anim: 'cheer' }, { who: b, text: 'Let\'s try NOT smashing the harbour. Mostly.', anim: 'block' }, { who: a, text: 'Troopers ahead. Squad up!', anim: 'raise' }]; },
    objectives(r) {
      const R = r; return [
        { type: 'reach', pos: V3(0, 0, -10), r: 6, text: 'Head down the docks' },
        { type: 'defeat', text: 'Stop the Unmade Troopers', enter: (r) => { r.objective.group = r.wave(['trooper', 4], V3(0, 0, -20), 5); } },
        { type: 'build', pile: R.cranePile, text: 'Hold F / X on the brick pile to build the crane controls', pos: R.cranePile.pos },
        { type: 'check', check: () => !R.container.alive, text: 'Clear the path' },
        { type: 'defeat', text: 'A Shield Brute! Hit it from behind, or smash with MAULER', enter: (r) => { r.objective.group = r.wave(['brute', 1, 'trooper', 3], V3(0, 0, -48), 5); } },
        { type: 'check', check: () => !R.silverDoor.alive, text: 'Smash the silver door (MAULER: heavy attack)', pos: V3(0, 0, -62) },
        { type: 'defeat', text: 'Clear the warehouse', enter: (r) => { r.objective.group = [...r.wave(['drone', 3], V3(0, 2.5, -74), 6), ...r.wave(['sniper', 1], V3(-7, 3, -80), 0.5), ...r.wave(['trooper', 2], V3(3, 0, -78), 3)]; } },
        { type: 'build', pile: R.rampPile, text: 'Build the gangplank with ARCLIGHT (TECH)', pos: R.rampPile.pos },
        { type: 'defeat', text: 'Take the ship!', enter: (r) => { r.objective.group = [...r.wave(['brute', 1, 'trooper', 3], V3(0, 2.5, -120), 4), ...r.wave(['drone', 2], V3(0, 4, -118), 4)]; } },
        { type: 'reach', pos: V3(0, 2.4, -128), r: 4, text: 'Reach the bow' },
      ]; },
    outro(r) { const u = villain(V3(3, 2.4, -129), 0); const a = r.heroWith('arclight'), m = r.heroWith('mauler');
      return [{ who: u, text: 'Heroes! How... adorable. You\'re too late. The Keystone is already on its way up.', anim: 'pose' }, { who: m, text: 'UP WHERE?', anim: 'hurt' }, { who: u, text: 'Look up, you lumpy pebble. I unbuild. You rebuild. It\'s so tiring.', anim: 'cast' }, { who: a, text: 'He\'s heading for the rooftops. After him!', anim: 'raise' }]; },
  },

  // ================================================================ L2 ROOFTOP RUN
  rooftop: {
    build(r) {
      world.groundY = null; world.killY = -10;
      const roofs = [[0, 10, 0, 16, 16, 0xd07a5a], [0, 12, -22, 14, 12, 0x7a6ad0], [-4, 18, -44, 14, 14, 0x5ab0a0], [10, 15, -68, 12, 14, 0xe0b04a], [-2, 15, -90, 12, 12, 0xd8664a], [0, 30, -130, 16, 16, 0x5a8ad0]];
      r.roofs = roofs;
      for (const [x, h, z, w, d, c] of roofs) { building(x, z, w, d, h, c, { roofBits: false }); }
      // street far below (visual)
      const st = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), plastic(0x55585e)); st.rotation.x = -Math.PI / 2; st.position.y = -12; kitRoot().add(st);
      for (let i = 0; i < 12; i++) { const x = rnd(-60, 60), z = rnd(-160, 30); if (Math.abs(x) < 16) continue; building(x, z, rnd(8, 14), rnd(8, 14), rnd(8, 34), pick([0xd8664a, 0x5a8ad0, 0xe8c86a, 0x8ac06a, 0xc06a9a]), { roofBits: false }); }
      block(0, 10, -11, 4, 1, 6, 0xf3ead8); // step between A and B
      // climb wall to C + grapple + fallback buildable stairs
      r.stairs = buildable(-4, 12, -30, { label: 'Build stairs', result: () => { for (let i = 0; i < 6; i++) block(-8 + i * 0.1, 12 + i, -32 - i * 1.0, 3, 1, 1.2, 0xf3ead8); kitFinalize(); } });
      gate('grapple', -4, 21, -38, { radius: 10 });
      // plank bridge C -> D (8 m gap) with a grapple point above it
      block(4, 17.6, -56, 2, 0.4, 4, 0xc8a070); gate('grapple', 6, 22, -58, { radius: 11 });
      block(4, 14.6, -80, 3, 0.4, 6, 0xc8a070);
      // flying section: big gap to the tower (FLIGHT); floating brick islands for the others
      for (let i = 0; i < 6; i++) block(-2 + Math.sin(i) * 4, 16 + i * 2.4, -100 - i * 4.5, 3, 0.6, 3, 0xf3ead8, { studMax: 999 });
      block(0, 30, -138, 1, 8, 1, 0xc8ccd2); block(0, 38, -138, 2.5, 0.5, 2.5, 0xff4b2b); // antenna
      for (let i = 0; i < 10; i++) { const [x, h, z, w, d] = pick(roofs); prop(pick(['crate', 'barrel', 'console', 'bin']), x + rnd(-w / 3, w / 3), h + 0.4, z + rnd(-d / 3, d / 3), rnd(0, 3)); }
      // mini-kits
      r.mk(0, 5, 10.4, 5); r.mk(1, -8, 18.4, -48); r.mk(2, 14, 15.4, -72); r.mk(3, 2, 30.4, -126); r.mk(4, -2 + Math.sin(5) * 4, 28.6, -122.5);
      gatedKit(r, 5, 'laser', 0, 12.4, -26, { size: [4], kz: -2, ky: 12.4 });
      gatedKit(r, 6, 'target', 20, 26, -40, { kx: -16, kz: -6, ky: 18.4 });
      gatedKit(r, 7, 'ghostWall', -4, 15.4, -88, { size: [3, 3, 0.4], kz: -2, ky: 15.4 });
      gatedKit(r, 8, 'seed', 13, 15.4, -64, { ky: 15.4, kx: 0, kz: 0 });
      gatedKit(r, 9, 'vent', -6, 10.4, 6, { exit: V3(-6, 10.4, 3), ky: 10.4, kz: -3 });
      return { start: V3(0, 10.4, 4), yaw: Math.PI };
    },
    intro(r) { const t = r.heroWith('threadrunner'), w = r.heroWith('tempest'), g = r.heroWith('grit');
      return [{ who: t, text: 'Big drone. Shiny brick. Very rude. Heading north!', anim: 'pose' }, { who: w, text: 'I shall summon the winds!', anim: 'raise' }, { who: g, text: 'I\'ll just climb. Like a normal person.', anim: 'block' }]; },
    objectives(r) { const R = r; let thief;
      return [
        { type: 'defeat', text: 'Clear the rooftop', enter: (r) => { r.objective.group = [...r.wave(['trooper', 3], V3(0, 12.4, -22), 4), ...r.wave(['sniper', 1], V3(-4, 18.4, -46), 1)]; } },
        { type: 'reach', pos: V3(-4, 18, -44), r: 6, ry: 2.5, text: 'Get up to the high roof: climb (GRIT), grapple (THREADRUNNER), fly (TEMPEST) or build stairs' },
        { type: 'check', text: 'Chase the Keystone drone!', enter: (r) => { thief = spawnEnemy('drone', V3(-4, 22, -50), { hover: 3, aggro: 0 }); thief.brain = null; thief.hp = thief.maxHp = 4; thief.fly = true; r.thief = thief; r.enemies.push(thief); },
          tick: (r, dt) => { if (!thief || thief.dead) return; const c = G.players[0].char; const goal = V3(0, 34, -136); const d = thief.pos.distanceTo(c.pos); const dir = goal.clone().sub(thief.pos); const L = dir.length(); thief.speed = d < 10 ? 6.5 : d > 22 ? 0.5 : 3.5; if (L > 2) { thief.ctrl.mx = dir.x / L; thief.ctrl.mz = dir.z / L; } else { thief.ctrl.mx = thief.ctrl.mz = 0; } thief.ctrl.down = { jump: thief.pos.y < Math.min(34, c.pos.y + 5) }; },
          check: (r) => thief && thief.dead },
        { type: 'defeat', text: 'Drones! Fly with TEMPEST and knock them down', enter: (r) => { r.objective.group = r.wave(['drone', 5], V3(0, 26, -110), 8, { hover: 0 }); } },
        { type: 'reach', pos: V3(0, 30, -134), r: 5, ry: 3, text: 'Reach the antenna tower' },
      ]; },
    outro(r) { const u = villain(V3(2, 30.4, -136), 0); const t = r.heroWith('threadrunner');
      return [{ who: u, text: 'Oh, you broke my drone. That was my favourite drone. I had FOUR favourite drones.', anim: 'hurt' }, { who: t, text: 'Hand over the Keystone, Mr. Gloomy!', anim: 'pose' }, { who: u, text: 'I\'ll be at my lab. Do knock. Or don\'t. The door is made of LASERS.', anim: 'cast' }]; },
  },

  // ================================================================ L3 THE LAB
  lab: {
    build(r) {
      world.groundY = 0; world.killY = -20; ground(220, 0xd8dce4);
      const wall = 0xe8ecf2, trim = 0x3a8ad0; const W = (x, z, w, d, h = 7) => block(x, 0, z, w, h, d, wall, { studs: false });
      // rooms along -Z: 0, -26, -52, -80
      for (const z of [0, -26, -52, -80]) { W(-11, z, 1, 26); W(11, z, 1, 26); block(0, 7, z, 23, 0.4, 0.4, trim, { solid: false, studs: false }); }
      W(0, 13, 23, 1); W(0, -94, 23, 1);
      // dividing walls with door gaps
      const div = (z) => { W(-7, z, 9, 1); W(7, z, 9, 1); block(0, 4.5, z, 5, 2.5, 1, wall, { studs: false }); };
      div(-13); div(-39); div(-66);
      r.iceDoor = gate('iceBlock', 0, 0, -13, { size: [5, 4.5, 0.8] });
      r.door2 = piece(0, 0, -39, 5, 4.5, 0.8, 0x6a7a8a);
      r.door3 = piece(0, 0, -66, 5, 4.5, 0.8, 0x6a7a8a);
      // room 2: vent into the control room on the right
      W(16, -26, 1, 14); W(13.5, -19.5, 6, 1); W(13.5, -32.5, 6, 1); // control room shell
      gate('vent', 10.4, 0, -24, { rot: -Math.PI / 2, exit: V3(14, 0, -26), onOpen: () => { r.door2.remove(true); emit('toast', { text: 'PINT hit the switch! Door open.' }); } });
      block(14, 0, -29, 2, 1.2, 1, 0xd23b3b);
      // room 3: water pool across the room (RIME freezes it)
      r.pool = gate('water', 0, 0, -52, { size: [20, 10] }); block(0, -3, -52, 20, 0.2, 10, 0x2a86c8, { solid: false, studs: false });
      r.poolHole = []; // the pool is a pit: no floor under the water until frozen
      r.door3Btn = gate('terminal', 7, 0, -61, { need: ['ICE', 'TECH', 'FIRE', 'SIZE'] });
      // room 4: VEIL's cage
      r.cage = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; r.cage.push(piece(Math.cos(a) * 1.6, 0, -86 + Math.sin(a) * 1.6, 0.25, 3, 0.25, 0x9aa4ae)); } r.cage.push(piece(0, 3, -86, 3.6, 0.3, 3.6, 0x9aa4ae));
      r.cageHp = 6;
      // props
      for (let i = 0; i < 18; i++) prop(pick(['console', 'tank', 'crate', 'barrel']), rnd(-9, 9), 0, rnd(-90, 10), rnd(0, 3));
      // free-play gates (visible, pay off later) + mini-kits
      r.mk(0, -8, 0, 8); r.mk(1, 8, 0, -20); r.mk(2, 14, 0, -23); r.mk(3, -8, 0, -60);
      gatedKit(r, 4, 'laser', -7, 0, -4, { size: [3], rot: Math.PI / 2, kx: -2, kz: 0 });
      gatedKit(r, 5, 'target', -10.3, 4, -30, { rot: Math.PI / 2, kx: 2, ky: 0, kz: 0 });
      gatedKit(r, 6, 'ghostWall', 8, 0, -76, { size: [4, 4, 0.4], rot: Math.PI / 2, kx: 1.6, kz: 0 });
      gatedKit(r, 7, 'seed', -8, 0, -72, { kx: 0, kz: 0 });
      gatedKit(r, 8, 'handle', 8, 0, 6);
      gatedKit(r, 9, 'grapple', 0, 7.5, -20, { ky: 7.6, kz: 0 });
      return { start: V3(0, 0, 8), yaw: Math.PI };
    },
    intro(r) { const f = r.heroWith('flare'), p = r.heroWith('pint'), i = r.heroWith('rime');
      return [{ who: p, text: 'His lab! Also: we got a message. VEIL is trapped in here.', anim: 'pose' }, { who: f, text: 'Then we bring the heat.', anim: 'raise' }, { who: i, text: 'And I bring the... opposite of heat.', anim: 'cheer' }]; },
    objectives(r) { const R = r;
      return [
        { type: 'defeat', text: 'Clear the entrance', enter: (r) => { r.objective.group = r.wave(['trooper', 3], V3(0, 0, -4), 5); } },
        { type: 'gate', gate: R.iceDoor, text: 'Melt the gold-ice door with FLARE\'s fire', pos: V3(0, 0, -13) },
        { type: 'check', check: () => !R.door2.alive, text: 'Shrink with PINT and crawl through the vent', pos: V3(10.4, 0, -24), enter: (r) => r.wave(['trooper', 2, 'drone', 1], V3(0, 0, -26), 5) },
        { type: 'gate', gate: R.pool, text: 'Freeze the pool with RIME to cross', pos: V3(0, 0, -50) },
        { type: 'gate', gate: R.door3Btn, text: 'Open the door terminal', pos: V3(7, 0, -61), enter: (r) => r.wave(['brute', 1, 'drone', 2], V3(0, 0, -56), 4) },
        { type: 'check', check: () => !R.door3.alive || (R.door3.remove(true), true), text: '' },
        { type: 'defeat', text: 'Free VEIL! Defeat the guards', enter: (r) => { r.objective.group = r.wave(['trooper', 3, 'brute', 1, 'sniper', 1], V3(0, 0, -82), 6); r.veil = spawnEnemy('citizen', V3(0, 0, -86)); r.veil.brain = null; r.veil.team = 'civ'; r.veil.setDef(heroById('veil')); r.veil.team = 'civ'; } },
        { type: 'check', check: () => R.cageHp <= 0, text: 'Break the cage', pos: V3(0, 0, -86) },
      ]; },
    tick(r, dt) {
      // the pool is a pit until frozen
      if (!r.pool.open) for (const c of G.chars) if (!c.dead && !c.fly && Math.abs(c.pos.x) < 10 && Math.abs(c.pos.z + 52) < 5 && c.pos.y < 0.5) { if (c.team === 'hero') { c.vel.y = 6; c.pos.z += c.pos.z < -52 ? -1.5 : 1.5; c.pos.z = c.pos.z < -52 ? Math.min(c.pos.z, -57.2) : Math.max(c.pos.z, -46.8); sparks(c.pos.clone().add(V3(0, 0.5, 0)), 0x6ad0ff, 8, 3); audio.whoosh(0.2, 1.5); if (c.isPlayer) emit('hint', { tag: 'ICE', text: 'Too deep to swim! Freeze it with RIME' }); } }
      if (r.door3Btn.open && r.door3.alive) r.door3.remove(true);
    },
    outro(r) { const v = r.veil; const f = r.heroWith('flare');
      return [{ who: v, text: 'Took you long enough. I\'ve been in here since Tuesday.', anim: 'pose' }, { who: f, text: 'You\'re welcome?', anim: 'block' }, { who: v, text: 'GEARJAW is guarding the Keystone on the roof. Let\'s go break a robot.', anim: 'cheer' }]; },
  },

  // ================================================================ BOSS: GEARJAW
  boss: {
    build(r) {
      world.groundY = null; world.killY = -14;
      const sky = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), plastic(0x3a3a48)); sky.rotation.x = -Math.PI / 2; sky.position.y = -16; kitRoot().add(sky);
      block(0, -2, 0, 30, 2, 30, 0x5a5a66, { studs: false });            // inner arena (static)
      r.tiles = []; for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; const x = Math.cos(a) * 19.5, z = Math.sin(a) * 19.5; if (Math.abs(x) < 15 && Math.abs(z) < 15) continue; r.tiles.push(piece(x, -2, z, 6.4, 2, 6.4, i % 2 ? 0x6a6a76 : 0x7a7a86)); }
      r.pillars = [[-14, -14], [14, -14], [-14, 14], [14, 14]].map(([x, z]) => piece(x, 0, z, 2, 8, 2, 0x8a8a96));
      for (let i = 0; i < 6; i++) prop(pick(['crate', 'barrel', 'tnt']), rnd(-12, 12), 0, rnd(-12, 12), rnd(0, 3));
      for (let i = 0; i < 10; i++) r.mk(i, Math.cos(i / 10 * 6.28) * 21, 0, Math.sin(i / 10 * 6.28) * 21);
      return { start: V3(0, 0, 16), yaw: Math.PI };
    },
    intro(r) { r.boss = spawnGearjaw(V3(0, 0, -8)); r.boss.yaw = 0; r.enemies.push(r.boss); const a = r.heroWith('arclight'), m = r.heroWith('mauler');
      return [{ who: r.boss, text: 'GRRRZZT. KEYSTONE. MINE. CRUNCH.', anim: 'pose' }, { who: a, text: 'Those glowing knees look important.', anim: 'raise' }, { who: m, text: 'MAULER LIKES KNEES.', anim: 'cheer' }]; },
    objectives(r) { const R = r; if (!R.boss) { R.boss = spawnGearjaw(V3(0, 0, -8)); R.enemies.push(R.boss); }
      R.subs.push(on('bossPhase', ({ phase }) => {
        if (phase === 2) { emit('toast', { text: 'Phase 2: Shield!', big: true, sub: 'Zap the electric panels (TEMPEST / ARCLIGHT)' }); R.tiles.slice(0, 6).forEach((t, i) => setTimeout(() => t.remove(true), i * 200));
          for (const s of [-1, 1]) gate('electric', s * 13, 0, 0, { rot: -s * Math.PI / 2, hold: 0.6, onOpen: (g) => { R.boss.dropShield(); setTimeout(() => { g.open = false; g.icon.visible = true; g.progress = 0; }, 8000); } }); }
        if (phase === 3) { emit('toast', { text: 'Phase 3: Armour!', big: true, sub: 'Pull both orange handles (MAULER)' }); R.pillars.forEach((p, i) => setTimeout(() => p.remove(true), i * 300)); R.tiles.slice(6, 12).forEach((t, i) => setTimeout(() => t.remove(true), i * 200));
          let pulls = 0; for (const s of [-1, 1]) gate('handle', s * 9, 0, 9, { hold: 0.7, onOpen: () => { bolt(V3(s * 9, 1.2, 9), R.boss.pos.clone().add(V3(0, 5, 0)), 0xff7a1a, 0.5); if (++pulls >= 2) R.boss.ripPlate(); else emit('toast', { text: 'One more handle!' }); } }); }
      }));
      let stall = 0;
      return [{ type: 'check', check: () => R.boss.dead, text: 'Defeat GEARJAW', tick: (r, dt) => { const B = R.boss; emit('bossbar', { name: 'GEARJAW', hp: Math.max(0, B.hp), max: B.maxHp, phase: B.bossPhase });
        const o = r.objective; const locked = (B.bossPhase === 2 && !(B.shieldDown > 0)) || (B.bossPhase === 3 && !B.plateOff);
        if (locked) { const p = G.players[0]?.char; const near = p && gates.filter(g => !g.open && (g.type === 'electric' || g.type === 'handle')).sort((a, b) => a.pos.distanceToSquared(p.pos) - b.pos.distanceToSquared(p.pos))[0];
          o.pos = near ? near.pos : null; o.text = B.bossPhase === 2 ? 'Shield up! Zap an electric panel (TEMPEST / ARCLIGHT)' : 'Armoured! Pull BOTH orange handles (MAULER)';
          stall += dt; if (stall > 25) { stall = 0; if (B.bossPhase === 2) B.dropShield(); else B.ripPlate(); } }
        else { stall = 0; o.pos = null; o.text = B.bossPhase === 1 ? 'Defeat GEARJAW: hit its glowing knees' : 'Defeat GEARJAW'; } } }]; },
    outro(r) { emit('bossbar', null); const a = r.heroWith('arclight'), t = r.heroWith('tempest'), m = r.heroWith('mauler'); const u = villain(V3(0, 0, -14), 0);
      spawnPips(V3(0, 1, -8), 20000, 8);
      return [{ who: a, text: 'The first Keystone Brick! Got it!', anim: 'cheer' }, { who: u, text: 'Fine. Keep it. There are FIVE more, and I am VERY patient.', anim: 'cast' }, { who: t, text: 'And we are very... persistent!', anim: 'pose' }, { who: m, text: 'MAULER WANTS SNACK.', anim: 'cheer' }]; },
  },
};

// cage damage for L3 (any attack near it)
on('areaHit', ({ center, from }) => { const r = G.level; if (!r || !r.cage || r.cageHp <= 0 || !from || from.team !== 'hero') return; if (center.distanceTo(V3(0, 1.2, -86)) < 3.2 && r.objective && r.objective.text === 'Break the cage') { r.cageHp--; sparks(center, 0xffffff, 8, 4); audio.clack(2, 0.8); if (r.cageHp <= 0) { r.cage.forEach(p => p.remove(true)); spawnPips(V3(0, 1, -86), 3000); audio.built(); } } });
