// Minions and bosses of THE UNMAKER. shape picks the figure builder; ai picks the brain in enemies/ai.js.
export const ENEMIES = {
  trooper: { name: 'Unmade Trooper', shape: 'figure', ai: 'melee', hp: 3, speed: 4.2, dmg: 1, pips: 60, rebuild: true,
    colors: { a: 0x4a3a5a, b: 0x2a2230, c: 0xc04aff, skin: 0x8a8aa0, hands: 0x2a2230 }, face: 'villain', emblem: 'hex', acc: [{ k: 'helmet', c: 0x2a2230 }] },
  drone: { name: 'Scrap Drone', shape: 'drone', ai: 'drone', hp: 2, speed: 5, dmg: 1, pips: 50, fly: true,
    colors: { a: 0x8a8f96, b: 0x3a3d42, c: 0xff4b2b } },
  brute: { name: 'Shield Brute', shape: 'figure', ai: 'brute', hp: 6, speed: 3.2, dmg: 1, pips: 150, shield: true, body: 'big',
    colors: { a: 0x5a4a3a, b: 0x2a2620, c: 0xc04aff, skin: 0x8a8aa0, hands: 0x2a2620 }, face: 'villain', emblem: false, acc: [{ k: 'helmet', c: 0x2a2620 }, { k: 'shield', c: 0x6a6a72, c2: 0xc04aff }] },
  sniper: { name: 'Sniper', shape: 'figure', ai: 'sniper', hp: 2, speed: 3.5, dmg: 1, pips: 90, range: 26,
    colors: { a: 0x3a4a3a, b: 0x222822, c: 0xff4b2b, skin: 0x8a8aa0, hands: 0x222822 }, face: 'villain', faceX: { visor: '#ff4b2b' }, emblem: false, acc: [{ k: 'hood', c: 0x222822 }, { k: 'blasters', c: 0x333333 }] },
  gearjaw: { name: 'GEARJAW', shape: 'mech', ai: 'gearjaw', hp: 30, speed: 3, dmg: 1, pips: 5000, boss: true,
    colors: { a: 0x6a6a72, b: 0x3a3a40, c: 0xff7a1a } },
  unmaker: { name: 'THE UNMAKER', shape: 'figure', ai: 'none', hp: 999, speed: 0, pips: 0,
    colors: { a: 0x2a1a3a, b: 0x111018, c: 0xc04aff, skin: 0xd0c8e0, hands: 0x111018 }, face: 'villain', emblem: 'hex', acc: [{ k: 'hood', c: 0x111018 }, { k: 'cape', c: 0x2a1a3a }, { k: 'crown', c: 0xc04aff, glow: 1.5 }] },
  bomber: { name: 'Brick Bomber', shape: 'figure', ai: 'bomber', hp: 2, speed: 3.4, dmg: 1, pips: 110,
    colors: { a: 0x6a3a2a, b: 0x2a2020, c: 0xff7a1a, skin: 0x8a8aa0, hands: 0x2a2020 }, face: 'villain', emblem: 'circle', acc: [{ k: 'goggles', c: 0xff7a1a }, { k: 'backpack', c: 0xd23b3b }] },
  charger: { name: 'Rammer', shape: 'figure', ai: 'charger', hp: 4, speed: 3.6, dmg: 1, pips: 140, body: 'big',
    colors: { a: 0x7a5a2a, b: 0x2a2218, c: 0xffd060, skin: 0x8a8aa0, hands: 0x2a2218 }, face: 'villain', emblem: false, acc: [{ k: 'horns', c: 0xe8e0c0 }, { k: 'helmet', c: 0x2a2218 }] },
  // Chapter 2-6 titans: giant heroic-proportion figures driven by enemies/titan.js. moves = attack pool, fx = attack colour.
  frostbyte: { name: 'FROSTBYTE', shape: 'figure', ai: 'titan', hp: 36, speed: 3, dmg: 1, pips: 8000, boss: true, body: 'big', scale: 2, heroic: true, fx: 0x8ff0ff, freeze: true, moves: ['slam', 'volley', 'charge'],
    colors: { a: 0x9fd8f0, b: 0x2a4a6a, c: 0x6ff0ff, skin: 0xdff4ff, hands: 0x2a4a6a }, face: 'villain', faceX: { visor: '#6ff0ff' }, emblem: 'diamond', acc: [{ k: 'crystals', c: 0x9fe6ff }, { k: 'spikes', c: 0xdff4ff }, { k: 'gauntlets', c: 0x2a4a6a }] },
  thornmaw: { name: 'THORNMAW', shape: 'figure', ai: 'titan', hp: 40, speed: 3.2, dmg: 1, pips: 9000, boss: true, body: 'big', scale: 2, heroic: true, fx: 0x8ae04a, moves: ['slam', 'volley', 'summon'],
    colors: { a: 0x4a7a2a, b: 0x5a3a20, c: 0xb0ff4a, skin: 0x6a9a3a, hands: 0x5a3a20 }, face: 'villain', emblem: false, acc: [{ k: 'horns', c: 0x5a3a20 }, { k: 'moss', c: 0x3a8a3a }, { k: 'spikes', c: 0x8a5a3a }, { k: 'claws', c: 0xe8e0c0 }] },
  squallwing: { name: 'SQUALLWING', shape: 'figure', ai: 'titan', hp: 40, speed: 3.6, dmg: 1, pips: 10000, boss: true, body: 'big', scale: 2, heroic: true, fx: 0xbfe0ff, moves: ['charge', 'volley', 'slam', 'gust'],
    colors: { a: 0x3a5a8a, b: 0xe8eef8, c: 0xf2c12e, skin: 0xe8eef8, hands: 0x3a5a8a }, face: 'villain', faceX: { visor: '#f2c12e' }, emblem: 'bolt', acc: [{ k: 'cape', c: 0x3a5a8a }, { k: 'helmet', c: 0xe8eef8 }, { k: 'shoulders', c: 0xf2c12e }] },
  dustking: { name: 'DUSTKING', shape: 'figure', ai: 'titan', hp: 44, speed: 3, dmg: 1, pips: 11000, boss: true, body: 'big', scale: 2, heroic: true, fx: 0xffc860, moves: ['slam', 'volley', 'summon', 'charge'],
    colors: { a: 0xc89a50, b: 0x6a4a2a, c: 0xffd060, skin: 0xe0c080, hands: 0x6a4a2a }, face: 'villain', emblem: 'diamond', acc: [{ k: 'crown', c: 0xffd060, glow: 1.2 }, { k: 'cape', c: 0x8a3a2a }, { k: 'collar', c: 0xffd060 }] },
  unmakerBoss: { name: 'THE UNMAKER', shape: 'figure', ai: 'titan', hp: 50, speed: 3.4, dmg: 1, pips: 20000, boss: true, body: 'big', scale: 1.7, heroic: true, fx: 0xc04aff, moves: ['volley', 'slam', 'teleport', 'summon', 'unbuild'],
    colors: { a: 0x2a1a3a, b: 0x111018, c: 0xc04aff, skin: 0xd0c8e0, hands: 0x111018 }, face: 'villain', emblem: 'hex', acc: [{ k: 'hood', c: 0x111018 }, { k: 'cape', c: 0x2a1a3a }, { k: 'crown', c: 0xc04aff, glow: 1.5 }, { k: 'staff', c: 0xc04aff }] },
  // hub folk
  citizen: { name: 'Citizen', shape: 'figure', ai: 'ped', hp: 1, speed: 2.4, pips: 0, friendly: true },
};
export const CIV_PALETTE = [0xd23b3b, 0x2f74d0, 0xf2c12e, 0x3aa856, 0xf28a2e, 0x8a4ad0, 0xf2f2f2, 0x333333, 0x7ac0e0, 0xe87aa8];
