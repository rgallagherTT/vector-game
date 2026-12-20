// BRICKPORT CITY hub: 6 blocks (harbour, downtown, rooftops / park, lab, stadium), traffic, folk,
// 3 races, 6 side missions, 20 Gold Bricks, red-brick cheats, shop, Create-a-Hero, story + versus portals.
import { THREE, G, V3, rnd, pick, emit, on, flatDist } from '../engine/core.js';
import { Runner } from './runner.js';
import { block, building, ground, patch, flat, tower, prop, buildable, piece, goldBrick, kit, kitRoot, setPropMatrix, breakProp } from '../world/kit.js';
import { gate } from '../world/gates.js';
import { spawnEnemy } from '../enemies/ai.js';
import { world } from '../engine/physics.js';
import { setSky } from '../engine/renderer.js';
import { sparks, flash, ring } from '../engine/fx.js';
import { spawnPips } from '../engine/pools.js';
import { plastic } from '../figures/materials.js';
import { writeSave } from '../save/save.js';
import { CHEATS } from '../data/unlocks.js';
import * as audio from '../engine/audio.js';
import { keyPressed } from '../engine/input.js';
import { resetCams } from '../camera/camera.js';

export const BLOCKS = { harbour: [-56, -30], downtown: [0, -30], rooftops: [56, -30], park: [-56, 30], lab: [0, 30], stadium: [56, 30] };
const ROAD = 0x55585e, WALK = 0xc4b9a6;

// build the city geometry (also used behind the title screen)
// Core: the 6 themed blocks (x -84..84, z -60..60). Around them a 9 x 6 grid of 48 more blocks in four districts:
// Skyline (north), Suburbs (south), Docklands (west), Foundry (east). Towers are single textured boxes (one draw call).
export const CITY = { xs: [-224, -168, -112, -56, 0, 56, 112, 168, 224], zs: [-150, -90, -30, 30, 90, 150], halfX: 256, halfZ: 182 };
export function districtOf(x, z) { if (Math.abs(x) <= 84 && Math.abs(z) <= 60) return 'core'; if (z <= -90) return 'skyline'; if (z >= 90) return 'suburbs'; return x < 0 ? 'docklands' : 'foundry'; }
let seed = 7; const srnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); }; const spick = a => a[Math.floor(srnd(0, a.length))];
export function buildCity(r) {
  seed = 7;
  setSky(0x8fd0ff, 0xc8e8ff, 140, 440, 2.7, 1.15);
  world.groundY = 0; world.killY = -30;
  ground(660, 0x6dbb4a);
  const HX = CITY.halfX, HZ = CITY.halfZ;
  // roads: every 60 m north-south rows, every 56 m east-west columns, with lane dashes
  for (let z = -180; z <= 180; z += 60) { flat(0, z, HX * 2, 8, ROAD, 0.02); for (let x = -HX + 4; x <= HX - 4; x += 6) flat(x, z, 2.4, 0.3, 0xf2f2f2, 0.03); }
  for (let x = -252; x <= 252; x += 56) { flat(x, 0, 8, HZ * 2, ROAD, 0.021); for (let z = -HZ + 4; z <= HZ - 4; z += 6) flat(x, z, 0.3, 2.4, 0xf2f2f2, 0.031); }
  for (const bx of CITY.xs) for (const bz of CITY.zs) flat(bx, bz, 48, 52, districtOf(bx, bz) === 'suburbs' ? 0x8ccf6a : WALK, 0.015);
  harbour(r); downtown(r); rooftops(r); park(r); lab(r); stadium(r);
  for (const bx of CITY.xs) for (const bz of CITY.zs) { const d = districtOf(bx, bz); if (d === 'core' || (bx === 0 && bz === -150)) continue; ({ skyline, suburbs, docklands, foundry })[d](bx, bz, r); }
  landmarks(r);
  // water beyond the docklands + city edge walls
  patch(-HX - 40, 0, 76, HZ * 2 + 80, 0x2a86c8, 0.04, { mat: new THREE.MeshPhysicalMaterial({ color: 0x2a86c8, roughness: 0.08, clearcoat: 1 }) });
  for (const [x, z, w, d] of [[0, -HZ - 2, HX * 2, 2], [0, HZ + 2, HX * 2, 2], [-HX - 2, 0, 2, HZ * 2], [HX + 2, 0, 2, HZ * 2]]) block(x, 0, z, w, 3, d, 0xb9b0a0, { studs: false });
}
const SKY_COLS = [0x5a8ad0, 0x8a9ab0, 0x3a6a9a, 0xc8d2e0, 0x6a7ad0, 0x2f5a7a, 0xd8dee6, 0x9ab8c8];
const WARM_COLS = [0xd8664a, 0xe8c86a, 0x8ac06a, 0xc06a9a, 0xe09a5a, 0xf2e6d0, 0x7ab0d0, 0xd04a4a];
function skyline(bx, bz) {
  // 2 x 2 skyscrapers with a plaza between
  for (const [ox, oz] of [[-12, -13], [12, -13], [-12, 13], [12, 13]]) { if (srnd(0, 1) < 0.15) continue; const w = srnd(12, 18), d = srnd(12, 18), h = Math.round(srnd(36, 88) / 3) * 3;
    tower(bx + ox, bz + oz, w, d, h, spick(SKY_COLS), { crown: srnd(0, 1) < 0.5 ? srnd(3, 8) : 0, antenna: srnd(0, 1) < 0.4 ? srnd(6, 14) : 0 }); }
  prop(spick(['lamp', 'bench', 'hydrant', 'bin']), bx + srnd(-3, 3), 0, bz + srnd(-3, 3), srnd(0, 3)); prop('lamp', bx - 22, 0, bz, 0); prop('lamp', bx + 22, 0, bz, 0);
  if (srnd(0, 1) < 0.5) prop('car', bx + srnd(-4, 4), 0, bz + 24, Math.PI / 2, { pips: 300 });
}
function suburbs(bx, bz) {
  // little houses with pitched roofs, gardens, trees
  for (let i = 0; i < 6; i++) { const ox = -14 + (i % 3) * 14, oz = i < 3 ? -13 : 13; const w = srnd(7, 9), d = srnd(7, 9), h = srnd(5, 8); const col = spick(WARM_COLS);
    tower(bx + ox, bz + oz, w, d, h, col, { trim: 0xf2f2f2 }); const roof = spick([0xb03a2a, 0x5a3a2a, 0x3a5a8a, 0x6a6a6a]);
    block(bx + ox, h + 0.5, bz + oz, w - 1, 1.2, d - 1, roof, { studs: false }); block(bx + ox, h + 1.7, bz + oz, w - 3, 1.0, d - 3, roof, { studs: false });
    if (srnd(0, 1) < 0.6) prop('tree', bx + ox + srnd(-5, 5), 0, bz + (i < 3 ? -4 : 4), srnd(0, 3)); }
  prop(spick(['flowers', 'bush', 'mailbox', 'bench']), bx + srnd(-10, 10), 0, bz + srnd(-2, 2), srnd(0, 3));
  if (srnd(0, 1) < 0.4) prop('car', bx + srnd(-12, 12), 0, bz, srnd(0, 3), { pips: 300 });
}
function docklands(bx, bz) {
  // warehouses, container stacks, the odd crane
  tower(bx - 10, bz - 10, 22, 16, srnd(8, 13), spick([0x9a5a3a, 0x8a6a4a, 0x6a7a8a, 0xa06a4a]), { trim: 0xd8d0c0, tank: srnd(0, 1) < 0.4 });
  const cc = [0x2f74d0, 0xd23b3b, 0xf2b01e, 0x3aa856, 0xe0e0e0];
  for (let i = 0; i < 4; i++) { const h = Math.floor(srnd(1, 4)); for (let k = 0; k < h; k++) block(bx + 6 + (i % 2) * 7, k * 2.6, bz + 6 + Math.floor(i / 2) * 9, 6, 2.6, 2.6, spick(cc), { studs: false }); }
  if (srnd(0, 1) < 0.35) { block(bx + 18, 0, bz - 18, 2, 22, 2, 0xf2b01e, { studs: false }); block(bx + 10, 22, bz - 18, 18, 1.2, 1.2, 0xf2b01e, { studs: false }); }
  for (let i = 0; i < 4; i++) prop(spick(['crate', 'barrel', 'pallet', 'crate']), bx + srnd(-20, 0), 0, bz + srnd(2, 22), srnd(0, 3));
  if (srnd(0, 1) < 0.25) prop('tnt', bx + srnd(-6, 6), 0, bz + srnd(0, 4));
}
function foundry(bx, bz) {
  // factories with chimneys + mid-rise offices
  const fh = srnd(10, 16); tower(bx - 9, bz, 22, 30, fh, spick([0x8a8a96, 0x9a6a5a, 0x7a8a7a]), { trim: 0x5a5a66 });
  for (let i = 0; i < 2; i++) { block(bx - 14 + i * 8, fh, bz - 8, 2.4, srnd(8, 16), 2.4, 0xb04a3a, { studs: false }); }
  tower(bx + 14, bz - 12, 12, 12, Math.round(srnd(18, 40) / 3) * 3, spick(WARM_COLS), {}); tower(bx + 14, bz + 12, 12, 12, Math.round(srnd(12, 30) / 3) * 3, spick(SKY_COLS), {});
  for (let i = 0; i < 3; i++) prop(spick(['barrel', 'tank', 'crate', 'console']), bx + srnd(0, 6), 0, bz + srnd(-20, 20), srnd(0, 3));
}
function landmarks(r) {
  // Brickport Spire: the tallest tower in the city (north), Gold Brick on top
  tower(0, -150, 20, 20, 120, 0xe8ecf2, { crown: 12, antenna: 24, trim: 0xffc21a });
  // the big wheel on the suburbs side
  const [wx, wz] = [0, 150]; block(wx, 0, wz, 3, 2, 3, 0x8a8a96, { studs: false });
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; block(wx + Math.cos(a) * 16, 18 + Math.sin(a) * 16, wz, 2.2, 2.2, 2.2, [0xd23b3b, 0xf2c12e, 0x2f74d0, 0x3aa856][i % 4], { studs: false }); }
  block(wx, 2, wz, 1.4, 16, 1.4, 0xd8d8e0, { solid: false, studs: false });
  // west lighthouse + east smokestack
  tower(-236, -10, 8, 8, 34, 0xf2f2f2, { crown: 4, trim: 0xd23b3b }); block(-236, 38.5, -10, 3, 2, 3, 0xffe08a, { studs: false });
}
function harbour(r) {
  const [x, z] = BLOCKS.harbour;
  patch(x - 6, z - 12, 36, 22, 0x2f8fd0, 0.04, { mat: new THREE.MeshPhysicalMaterial({ color: 0x2a86c8, roughness: 0.08, clearcoat: 1 }) });
  block(x + 14, 0, z - 6, 6, 1, 36, 0xa07a50); block(x - 6, 0, z, 30, 1, 3, 0xa07a50); // docks
  for (let i = 0; i < 6; i++) block(x - 18 + i * 6, 0, z + 2, 0.5, 1.6, 0.5, 0x6a4a2a);
  // crane
  block(x + 18, 0, z - 18, 2, 18, 2, 0xf2b01e, { studs: false }); block(x + 10, 18, z - 18, 18, 1.2, 1.2, 0xf2b01e); block(x + 3, 12, z - 18, 0.3, 6, 0.3, 0x333333, { solid: false });
  // boat
  block(x - 10, 0, z - 14, 10, 1.5, 4, 0xd23b3b); block(x - 11, 1.5, z - 14, 4, 2, 3, 0xf2f2f2);
  // warehouse
  building(x - 12, z + 14, 14, 10, 6, 0x9a5a3a, { win: 0xf2d7a0 });
  for (let i = 0; i < 10; i++) prop(pick(['crate', 'barrel', 'crate', 'pallet']), x + rnd(-2, 20), 0, z + rnd(4, 22), rnd(0, 3));
  prop('tnt', x + 18, 0, z + 18); prop('tnt', x + 19.2, 0, z + 18.5);
  for (let i = 0; i < 4; i++) prop('crate', x + 14, 1, z - 18 + i * 4, 0);
}
function downtown(r) {
  const [x, z] = BLOCKS.downtown; const cols = [0xd8664a, 0x5a8ad0, 0xe8c86a, 0x8ac06a, 0xc06a9a, 0xe0e0e0];
  building(x - 14, z - 14, 14, 14, 21, cols[0]); building(x + 14, z - 14, 12, 14, 27, cols[1]); building(x - 14, z + 14, 12, 10, 12, cols[2], { shop: true });
  building(x + 14, z + 15, 14, 10, 9, cols[3], { shop: true, awning: 0x2f74d0 });
  // plaza with statue + fountain
  block(x, 0, z, 10, 0.3, 10, 0xe8e0d0, { studMax: 999 }); prop('statue', x, 0.3, z, 0, { tier: 'silver', pips: 3000 });
  for (let i = 0; i < 6; i++) prop(pick(['lamp', 'bench', 'hydrant', 'mailbox', 'bin', 'flowers']), x + rnd(-20, 20), 0, z + rnd(-4, 4) + (i % 2 ? 8 : -8), rnd(0, 3));
  prop('vending', x - 6, 0, z + 9, 0); prop('vending', x + 6, 0, z - 9, Math.PI);
}
function rooftops(r) {
  const [x, z] = BLOCKS.rooftops;
  building(x - 14, z - 14, 12, 12, 15, 0x7a6ad0); building(x + 13, z - 13, 12, 12, 24, 0xd07a5a); building(x - 13, z + 13, 12, 12, 33, 0x5ab0a0); building(x + 13, z + 13, 10, 10, 18, 0xe0b04a);
  // stepping stones up the towers
  for (let i = 0; i < 6; i++) block(x - 4 + (i % 2) * 2, i * 2.5, z - 4 + i * 1.4, 3, 0.6, 3, 0xf3ead8, { studMax: 999 });
  block(x, 15, z - 4, 10, 0.6, 3, 0xf3ead8, { studMax: 999 }); // bridge between roofs
}
function park(r) {
  const [x, z] = BLOCKS.park;
  patch(x, z, 46, 50, 0x5aac3e, 0.017);
  for (let i = 0; i < 14; i++) prop('tree', x + rnd(-20, 20), 0, z + rnd(-22, 22), rnd(0, 3));
  for (let i = 0; i < 12; i++) prop(pick(['bush', 'flowers', 'bench', 'lamp']), x + rnd(-20, 20), 0, z + rnd(-22, 22), rnd(0, 3));
  block(x + 10, 0, z - 10, 6, 0.6, 6, 0xd8d2c4, { studMax: 999 }); // bandstand
  block(x + 10, 0.6, z - 10, 0.4, 3, 0.4, 0xf2f2f2); block(x + 10, 3.6, z - 10, 6.4, 0.4, 6.4, 0xd23b3b, { studMax: 999 });
}
function lab(r) {
  const [x, z] = BLOCKS.lab;
  building(x, z + 14, 26, 12, 12, 0xe8ecf2, { win: 0x6ad0ff, trim: 0x3a8ad0 });
  block(x + 16, 0, z - 6, 6, 4, 6, 0xc8ccd2); block(x + 16, 4, z - 6, 4, 1, 4, 0x6ad0ff);
  for (let i = 0; i < 5; i++) prop(pick(['console', 'tank', 'crate']), x + rnd(-16, -6), 0, z + rnd(-14, 2), rnd(0, 3));
}
function stadium(r) {
  const [x, z] = BLOCKS.stadium;
  patch(x, z, 30, 20, 0x3aa84e, 0.02); for (let i = -2; i <= 2; i++) patch(x + i * 6, z, 0.25, 20, 0xffffff, 0.025);
  // bleachers: tiers around the pitch
  for (let t = 0; t < 3; t++) { const o = 12 + t * 2; block(x, t * 1.2, z - o, 34 + t * 4, 1.2, 2, [0xd23b3b, 0xf2f2f2, 0x2f74d0][t]); block(x, t * 1.2, z + o, 34 + t * 4, 1.2, 2, [0xd23b3b, 0xf2f2f2, 0x2f74d0][t]); block(x - 18 - t * 2, t * 1.2, z, 2, 1.2, 22 + t * 4, [0xd23b3b, 0xf2f2f2, 0x2f74d0][t]); }
  for (const s of [-1, 1]) { block(x + s * 14, 0, z, 0.3, 2.4, 0.3, 0xffffff, { solid: false }); block(x + s * 14, 0, z - 3, 0.3, 2.4, 0.3, 0xffffff, { solid: false }); }
}

// ---------------------------------------------------------------- the hub runner
export class Hub extends Runner {
  constructor(opts = {}) { super(opts); this.levelId = 'hub'; this.stations = []; this.traffic = []; this.mission = null; this.race = null; }
  build(forTitle = false) {
    this.begin(); buildCity(this);
    this.addContent(); this.finishBuild();
    if (!forTitle) { const sq = G.save.squad || ['arclight', 'tempest', 'mauler']; this.spawnSquad(sq, V3(0, 0, 12), Math.PI); }
    this.spawnFolk(); audio.music('hub');
  }
  station(pos, label, action, color = 0xffd23a) {
    const g = new THREE.Group(); g.position.copy(pos);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.15, 24), plastic(color)); pad.position.y = 0.08; g.add(pad);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 4, 24, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = 2; g.add(beam);
    kitRoot().add(g); const s = { pos, label, action, g, beam }; this.stations.push(s); return s;
  }
  portal(pos, color, label, action) {
    const g = new THREE.Group(); g.position.copy(pos);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1, 6, 1), plastic(0x3a3f48)); p.position.set(s * 2.6, 3, 0); g.add(p); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1, 1), plastic(0x3a3f48)); top.position.y = 6.2; g.add(top);
    const sw = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 5.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.6), transparent: true, opacity: 0.7, toneMapped: false, side: THREE.DoubleSide })); sw.position.y = 2.9; g.add(sw);
    kitRoot().add(g); const s = this.station(pos, label, action, color); s.swirl = sw; return s;
  }
  addContent() {
    const B = BLOCKS;
    this.portal(V3(B.lab[0] - 8, 0, B.lab[1] + 4), 0x9a5aff, 'Story: The Six Keystones', () => emit('openMenu', 'story'));
    this.portal(V3(B.stadium[0] - 26, 0, B.stadium[1]), 0xff5a3c, 'Arena Versus', () => emit('openMenu', 'versus'));
    this.station(V3(B.downtown[0] + 7, 0, B.downtown[1] + 5), 'Hero Shop', () => emit('openMenu', 'shop'), 0xffc21a);
    this.station(V3(B.lab[0] + 8, 0, B.lab[1] + 2), 'Create-a-Hero', () => emit('openMenu', 'create'), 0x3ad0ff);
    this.station(V3(-3, 0, 6), 'Change Squad', () => emit('openMenu', 'squad'), 0x7aff5a);
    // ---- 20 Gold Bricks: 11 placed, 3 races, 6 missions ----
    const gb = (id, x, y, z) => { if (!G.save.gold.includes(id)) goldBrick(x, y, z, id); };
    gb('hub1', B.rooftops[0] - 13, 33.4, B.rooftops[1] + 13);           // tallest roof (FLIGHT / stepping)
    gb('hub2', B.downtown[0] + 14, 27.4, B.downtown[1] - 14);          // downtown tower
    gb('hub3', B.harbour[0] + 10, 19.2, B.harbour[1] - 18);            // crane arm
    gb('hub4', B.park[0] + 10, 4, B.park[1] - 10);                     // bandstand roof
    gb('hub5', B.rooftops[0] + 13, 24.4, B.rooftops[1] - 13);
    gb('hub12', 0, 133.4, -150);                                         // top of Brickport Spire
    gb('hub13', -236, 41, -10);                                          // lighthouse lamp
    gb('hub14', 0, 36.8, 150);                                           // top of the big wheel
    gb('hub15', -168, 0.6, 150);                                         // suburbs back garden
    gb('hub16', 168, 0.6, -150);                                         // skyline plaza
    // gated ones
    const vaultBlock = (id, x, z, type, opts = {}) => { if (G.save.gold.includes(id)) return; const g = gate(type, x, 0, z, { ...opts, onOpen: () => { goldBrick(x + (opts.dx || 0), opts.gy || 0, z + (opts.dz || 1.8), id); } }); return g; };
    vaultBlock('hub6', B.downtown[0] - 20, B.downtown[1] + 2, 'handle');
    vaultBlock('hub7', B.lab[0] - 14, B.lab[1] - 16, 'terminal');
    vaultBlock('hub8', B.stadium[0], B.stadium[1] - 6, 'speedSwitch');
    vaultBlock('hub9', B.park[0] - 16, B.park[1] + 16, 'seed');
    vaultBlock('hub10', B.lab[0] + 18, B.lab[1] + 2, 'electric');
    // silver safe + gold-ice block + ghost wall vault
    if (!G.save.gold.includes('hub11')) prop('vending', B.harbour[0] + 4, 0, B.harbour[1] + 20, 0, { tier: 'silver', pips: 2000, onBreak: (p) => goldBrick(p.pos.x, 0, p.pos.z, 'hub11') });
    // ability gates with pip rewards everywhere (Free Play pays off)
    gate('iceBlock', B.rooftops[0] - 6, 0, B.rooftops[1] + 3, { reward: 3000 });
    gate('water', B.park[0] - 10, 0, B.park[1] - 12, { size: [8, 8], reward: 2000 });
    patch(B.park[0] - 10, B.park[1] - 12, 8.4, 8.4, 0x2a86c8, 0.03);
    gate('ghostWall', B.lab[0] - 2, 0, B.lab[1] + 7.6, { size: [3, 3, 0.4], reward: 2500 });
    gate('laser', B.downtown[0] - 14, 0, B.downtown[1] + 9, { size: [3.5], reward: 2500 });
    gate('target', B.harbour[0] - 20, 8, B.harbour[1] - 22, { reward: 4000 });
    gate('grapple', B.rooftops[0] - 14, 16.5, B.rooftops[1] - 14, { radius: 10 });
    gate('rune', B.park[0] + 16, 0, B.park[1] + 16, { reward: 3000 });
    gate('broken', B.downtown[0] + 18, 0, B.downtown[1] + 2, { reward: 2500 });
    gate('vent', B.lab[0] + 13, 0, B.lab[1] + 7.7, { exit: V3(B.lab[0] + 14, 4.8, B.lab[1] + 14), reward: 1500 });
    // buildables
    buildable(B.park[0] + 2, 0, B.park[1] + 6, { label: 'Build a slide', result: (p) => { block(p.pos.x, 0, p.pos.z, 2, 3, 2, 0xd23b3b); piece(p.pos.x + 2, 0, p.pos.z, 2, 1.5, 2, 0xf2c12e); } });
    buildable(B.downtown[0] - 4, 0, B.downtown[1] - 20, { gold: true, label: 'Build a pip fountain', result: (p) => { for (let i = 0; i < 6; i++) setTimeout(() => spawnPips(V3(p.pos.x, 1, p.pos.z), 1000, 6), i * 200); } });
    buildable(B.stadium[0] + 20, 0, B.stadium[1] - 20, { label: 'Build a launch pad', result: (p) => { const pad = piece(p.pos.x, 0, p.pos.z, 2.4, 0.4, 2.4, 0x7aff5a); pad.update = () => { for (const s of G.players) { const c = s.char; if (c && flatDist(c.pos, p.pos) < 1.4 && Math.abs(c.pos.y - 0.4) < 0.3) { c.vel.y = 24; ring(p.pos, 0x7aff5a, 2, 0.3); audio.whoosh(0.5, 2); } } }; } });
    // red bricks: hidden cheats
    const reds = [[B.harbour[0] - 11, 3.6, B.harbour[1] - 14], [B.park[0] + 10, 4.1, B.park[1] - 12], [B.downtown[0] - 14, 21.5, B.downtown[1] - 14], [B.lab[0] + 16, 5.1, B.lab[1] - 6], [B.stadium[0] - 22, 3.7, B.stadium[1]], [B.rooftops[0], 15.7, B.rooftops[1] - 4]];
    reds.forEach(([x, y, z], i) => { const ch = CHEATS[i]; if (!ch || G.save.foundCheats.includes(ch.id)) return; const d = goldBrick(x, y, z, 'red_' + ch.id); d.mesh.material = plastic(0xd23b3b, { emissive: 0x5a0000, ei: 0.5 }); d.kind = 'red'; d.cheat = ch; });
    // races + missions
    this.raceDefs = [
      { id: 'race1', name: 'Harbour Dash', start: V3(B.harbour[0] + 20, 0, B.harbour[1] + 26), par: 32, pts: [[-40, 26], [-84, 0], [-56, -2], [-28, -30], [-28, -56], [-84, -60], [-84, 30]] },
      { id: 'race2', name: 'Downtown Loop', start: V3(B.downtown[0] + 26, 0, B.downtown[1] + 26), par: 36, pts: [[28, 0], [28, -56], [-28, -60], [-28, 0], [0, 4]] },
      { id: 'race3', name: 'Skyline Sprint', start: V3(B.rooftops[0] - 26, 0, B.rooftops[1] + 26), par: 40, pts: [[56, -30, 15.6], [56, -22, 0], [84, 0], [56, 60], [28, 30]] },
    ];
    for (const rd of this.raceDefs) this.station(rd.start, `Race: ${rd.name}${G.save.races[rd.id] ? ' ✓' : ''}`, () => this.startRace(rd), 0xff9a1f);
    this.missionDefs = [
      { id: 'm1', name: 'Cat on a Roof', type: 'rescue', giver: V3(B.rooftops[0] - 20, 0, B.rooftops[1] + 4), roof: V3(B.rooftops[0] + 13, 18.4, B.rooftops[1] + 13) },
      { id: 'm2', name: 'Stop That Drone!', type: 'chase', giver: V3(B.downtown[0] - 4, 0, B.downtown[1] + 22) },
      { id: 'm3', name: 'Harbour Defense', type: 'defend', giver: V3(B.harbour[0] + 2, 0, B.harbour[1] + 24), at: V3(B.harbour[0] + 6, 0, B.harbour[1] + 10) },
      { id: 'm4', name: 'Smash-a-thon', type: 'smash', giver: V3(B.park[0] + 20, 0, B.park[1] + 24) },
      { id: 'm5', name: 'Lab Breakout', type: 'fight', giver: V3(B.lab[0] - 20, 0, B.lab[1] - 2), at: V3(B.lab[0] - 10, 0, B.lab[1] - 6), waves: [['trooper', 4], ['trooper', 3, 'brute', 1]] },
      { id: 'm6', name: 'Stadium Brawl', type: 'fight', giver: V3(B.stadium[0] - 4, 0, B.stadium[1] + 22), at: V3(B.stadium[0], 0, B.stadium[1]), waves: [['trooper', 4, 'drone', 2], ['brute', 1, 'sniper', 2, 'trooper', 3]] },
    ];
    for (const m of this.missionDefs) { const s = this.station(m.giver, `Mission: ${m.name}${G.save.missions[m.id] ? ' ✓' : ''}`, () => this.startMission(m), 0xff5ad0); s.mission = m; }
    // traffic: cars that drive the road loop (breakable!)
    const loop = [[-84, -60], [84, -60], [84, 60], [-84, 60]];
    for (let i = 0; i < 7; i++) { const col = pick([0xd23b3b, 0x2f74d0, 0xf2c12e, 0x3aa856, 0xf2f2f2]); const p = prop('car', 0, 0, 0, 0, { solid: false, pips: 300 }); if (!p) break; this.traffic.push({ p, u: i / 7, speed: rnd(0.012, 0.018), lane: i % 2 ? 2 : -2 }); }
    // outer ring roads
    for (const [L2, n, sp] of [[[[-252, -180], [252, -180], [252, 180], [-252, 180]], 8, 0.005], [[[-196, -120], [196, -120], [196, 120], [-196, 120]], 7, 0.0068]]) for (let i = 0; i < n; i++) { const p = prop('car', 0, 0, 0, 0, { solid: false, pips: 300 }); if (!p) break; this.traffic.push({ p, L: L2, u: i / n, speed: sp * rnd(0.85, 1.2), lane: i % 2 ? 2 : -2 }); }
    this.loop = loop;
  }
  spawnFolk() {
    for (let i = 0; i < 18; i++) { const bx = pick(CITY.xs), bz = pick(CITY.zs); if (districtOf(bx, bz) === 'core') continue; spawnEnemy('citizen', V3(bx + rnd(-22, 22), 0, bz + (Math.random() < 0.5 ? -24 : 24))); }
    for (let i = 0; i < 14; i++) { const [bx, bz] = pick(Object.values(BLOCKS)); spawnEnemy('citizen', V3(bx + rnd(-18, 18), 0, bz + rnd(-20, 20))); } }

  update(dt) {
    this.updateWorld(dt);
    this.updateTraffic(dt);
    // station prompts
    for (const s of this.stations) { if (s.swirl) s.swirl.material.opacity = 0.55 + Math.sin(this.time * 4) * 0.15; s.beam.rotation.y += dt; }
    if (!this.mission && !this.race) {
      for (const pl of G.players) { const c = pl.char; if (!c) continue; for (const s of this.stations) { if (flatDist(c.pos, s.pos) < 2 && Math.abs(c.pos.y - s.pos.y) < 2) { emit('prompt', { c, text: `${s.label} (F / X)` }); if (c.ctrl.pressed.interact) { audio.ui('ok'); s.action(); } } } }
    }
    // red brick cheats count as found when touched
    for (const d of kit.dyn) if (d.kind === 'red' && d.alive) for (const pl of G.players) if (pl.char && pl.char.pos.distanceTo(d.pos) < 1.8) { d.alive = false; d.mesh.visible = false; G.save.foundCheats.push(d.cheat.id); writeSave(G.save); audio.gold(); emit('toast', { text: 'RED BRICK!', big: true, sub: `${d.cheat.name} can now be bought in the Hero Shop` }); }
    if (this.race) this.updateRace(dt);
    if (this.mission) this.updateMission(dt);
    if (keyPressed('KeyM') && !this.race && !this.mission) emit('openMenu', 'map');
    // far stations cost draw calls: hide them past 120 m
    const cam = G.cam; if (cam) for (const s of this.stations) s.g.visible = s.g.position.distanceToSquared(cam.position) < 120 * 120;
    this.updateObjectives(dt);
  }
  // ---- city map + fast travel ----
  mapData() {
    const pois = this.stations.filter(s => !s.mission || !G.save.missions[s.mission.id]).map(s => ({ label: s.label, x: s.pos.x, z: s.pos.z + 3, color: '#' + s.beam.material.color.getHexString() }));
    pois.push({ label: 'Brickport Spire', x: 0, z: -120, color: '#c8ccd2' }, { label: 'Big Wheel', x: 0, z: 120, color: '#f2c12e' }, { label: 'Lighthouse', x: -236, z: 0, color: '#d23b3b' },
      { label: 'Skyline District', x: 112, z: -120, color: '#5a8ad0' }, { label: 'Suburbs', x: -112, z: 120, color: '#3aa856' }, { label: 'Docklands', x: -196, z: -60, color: '#2f74d0' }, { label: 'Foundry', x: 196, z: 60, color: '#e8572a' });
    const p = G.players[0]?.char; return { pois, me: p ? { x: p.pos.x, z: p.pos.z, yaw: p.yaw } : null, city: CITY };
  }
  travel(x, z) {
    if (this.race || this.mission || !this.squad) return; const pos = V3(x, 0.2, z);
    this.squad.members.forEach((m, i) => { ring(m.pos, 0x9be04a, 1.5, 0.3); m.pos.set(pos.x + (i - 1) * 1.6, pos.y, pos.z); m.vel.set(0, 0, 0); m.safePos.copy(m.pos); ring(m.pos, 0x9be04a, 2, 0.4); });
    resetCams(Math.PI, pos); audio.whoosh(0.6, 1.6); emit('toast', { text: 'Fast travel' });
  }
  updateTraffic(dt) {
    const seg0 = (L, u) => { const n = L.length, f = (u % 1) * n, i = Math.floor(f), t = f - i; const a = L[i], b = L[(i + 1) % n]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])]; };
    const q = new THREE.Quaternion(), ax = V3(0, 1, 0);
    for (const t of this.traffic) {
      if (!t.p.alive) continue; const seg = u => seg0(t.L || this.loop, u); let block = false; const [x, z, yaw] = seg(t.u + 0.004);
      for (const c of G.chars) if (!c.dead && Math.hypot(c.pos.x - x, c.pos.z - z) < 3.2) { block = true; if (c.isPlayer && Math.random() < dt * 0.5) audio.ui('back'); }
      if (!block) t.u = (t.u + t.speed * dt) % 1;
      const [px, pz, py] = seg(t.u); const ox = Math.cos(py) * t.lane, oz = -Math.sin(py) * t.lane;
      t.p.pos.set(px + ox, 0, pz + oz); q.setFromAxisAngle(ax, py); setPropMatrix(t.p, t.p.pos, q);
    }
  }
  // ---- races: checkpoint rings, any hero, beat the par time ----
  startRace(rd) {
    const rings = rd.pts.map(([x, z, y = 0]) => { const m = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.25, 8, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9a1f).multiplyScalar(3.5), toneMapped: false })); m.position.set(x, y + 2.4, z); kitRoot().add(m); m.visible = false; return m; });
    this.race = { rd, rings, i: 0, t: 0, countdown: 3 }; rings[0].visible = true; emit('toast', { text: rd.name, big: true, sub: `Beat ${rd.par}s` }); audio.music('level');
  }
  updateRace(dt) {
    const R = this.race; const c = G.players[0].char;
    if (R.countdown > 0) { const before = Math.ceil(R.countdown); R.countdown -= dt; if (Math.ceil(R.countdown) !== before) { audio.ui('move'); emit('toast', { text: R.countdown > 0 ? String(Math.ceil(R.countdown)) : 'GO!' }); } c.vel.x *= 0.5; c.vel.z *= 0.5; return; }
    R.t += dt; emit('timer', { t: R.t, par: R.rd.par, label: `Checkpoint ${R.i + 1}/${R.rings.length}` });
    const ringM = R.rings[R.i]; ringM.rotation.y += dt * 2;
    if (c.pos.distanceTo(ringM.position) < 3.6 || (flatDist(c.pos, ringM.position) < 3 && c.pos.y < ringM.position.y + 2)) {
      ringM.visible = false; audio.tink(1000); ring(ringM.position, 0xff9a1f, 3, 0.3); R.i++;
      if (R.i >= R.rings.length) { const win = R.t <= R.rd.par; emit('timer', null); emit('toast', { text: win ? 'RACE WON!' : 'Too slow!', big: true, sub: `${R.t.toFixed(1)}s (par ${R.rd.par}s)` });
        if (win && !G.save.races[R.rd.id]) { G.save.races[R.rd.id] = 1; goldBrick(c.pos.x + 2, c.pos.y, c.pos.z, 'hub_' + R.rd.id); writeSave(G.save); }
        R.rings.forEach(m => m.parent && m.parent.remove(m)); this.race = null; audio.music('hub'); return; }
      R.rings[R.i].visible = true;
    }
    if (R.t > R.rd.par * 2) { emit('timer', null); emit('toast', { text: 'Race abandoned' }); R.rings.forEach(m => m.parent && m.parent.remove(m)); this.race = null; audio.music('hub'); }
  }
  // ---- side missions ----
  startMission(m) {
    const M = this.mission = { m, t: 0, group: [] }; emit('toast', { text: m.name, big: true }); audio.music('level');
    const done = () => this.endMission(true), fail = () => this.endMission(false);
    if (m.type === 'rescue') { const cat = spawnEnemy('citizen', m.roof.clone()); cat.def.name = 'Mrs. Whiskers'; cat.brain = null; cat.team = 'civ'; M.cat = cat; this.setObjectives([{ type: 'reach', pos: m.roof, r: 3, ry: 3, text: 'Rescue the cat lady from the rooftop' }]); this.complete = done; M.limit = 90; }
    if (m.type === 'chase') { const d = spawnEnemy('drone', m.giver.clone().add(V3(0, 0, -6)), { hover: 3, aggro: 0 }); d.brain = 'thief'; d.hp = d.maxHp = 3; M.thief = d; M.group = [d]; this.setObjectives([{ type: 'defeat', group: [d], text: 'Catch the thief drone!' }]); this.complete = done; M.limit = 45; }
    if (m.type === 'defend') { const truck = prop('car', m.at.x, 0, m.at.z, 0, { pips: 0 }); M.truck = truck; M.limit = 40; M.survive = true; this.setObjectives([{ type: 'check', check: () => M.t >= 40, text: 'Protect the pip truck for 40 seconds' }]); this.complete = done; M.spawnT = 0; }
    if (m.type === 'smash') { M.count = 0; M.limit = 45; M.sub = on('propBroken', () => { M.count++; }); this.setObjectives([{ type: 'check', check: () => M.count >= 25, text: 'Smash 25 things!' }]); this.complete = done; }
    if (m.type === 'fight') { M.wave = 0; M.limit = 120; const spawnWave = () => { const w = m.waves[M.wave]; const grp = []; for (let i = 0; i < w.length; i += 2) for (let n = 0; n < w[i + 1]; n++) { const e = spawnEnemy(w[i], m.at.clone().add(V3(rnd(-8, 8), 0, rnd(-8, 8)))); this.enemies.push(e); grp.push(e); } return grp; };
      this.setObjectives(m.waves.map((_, i) => ({ type: 'defeat', text: `Wave ${i + 1} / ${m.waves.length}`, enter: (r) => { r.objectives[i].group = spawnWave(); M.wave++; } }))); this.complete = done; }
    this.missionFail = fail;
  }
  updateMission(dt) {
    const M = this.mission; M.t += dt; if (M.limit) emit('timer', { t: M.limit - M.t, label: M.m.name, countdown: true });
    if (M.thief && !M.thief.dead) { const t = M.thief, c = G.players[0].char; const away = V3(t.pos.x - c.pos.x, 0, t.pos.z - c.pos.z); const L = away.length() || 1; t.ctrl.mx = away.x / L; t.ctrl.mz = away.z / L; t.speed = L < 12 ? 7 : 4; t.ctrl.down = { jump: t.pos.y < 3.5 }; t.fly = true; if (Math.abs(t.pos.x) > 110 || Math.abs(t.pos.z) > 62) { t.ctrl.mx = -t.pos.x / 100; t.ctrl.mz = -t.pos.z / 60; } }
    if (M.survive) { M.spawnT -= dt; if (M.spawnT <= 0) { M.spawnT = 6; for (let i = 0; i < 2; i++) { const a = rnd(0, 6.28); const e = spawnEnemy('trooper', M.truck.pos.clone().add(V3(Math.cos(a) * 16, 0, Math.sin(a) * 16)), { aggro: 40 }); this.enemies.push(e); } }
      for (const e of this.enemies) if (!e.dead && flatDist(e.pos, M.truck.pos) < 2.6) { M.truckHp = (M.truckHp ?? 10) - dt * 2; if (M.truckHp <= 0) { breakProp(M.truck, e); this.endMission(false); return; } } }
    if (M.limit && M.t > M.limit && !M.survive) this.endMission(false);
  }
  endMission(win) {
    const M = this.mission; if (!M) return; this.mission = null; emit('timer', null); this.objectives = []; this.complete = null; if (M.sub) M.sub();
    for (const e of this.enemies) if (!e.dead) e.die(null, V3(0, 1, 0), { finish: true }); if (M.cat) M.cat.destroy(); if (M.truck && M.truck.alive) breakProp(M.truck, null);
    const c = G.players[0].char;
    if (win) { emit('toast', { text: 'MISSION COMPLETE!', big: true, sub: M.m.name }); spawnPips(c.pos, 5000); if (!G.save.missions[M.m.id]) { G.save.missions[M.m.id] = 1; goldBrick(c.pos.x + 2, c.pos.y, c.pos.z, 'hub_' + M.m.id); } writeSave(G.save); audio.built(); }
    else { emit('toast', { text: 'Mission failed', sub: 'Talk to them again to retry' }); audio.ui('no'); }
    audio.music('hub');
  }
}
