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
  // hub folk
  citizen: { name: 'Citizen', shape: 'figure', ai: 'ped', hp: 1, speed: 2.4, pips: 0, friendly: true },
};
export const CIV_PALETTE = [0xd23b3b, 0x2f74d0, 0xf2c12e, 0x3aa856, 0xf28a2e, 0x8a4ad0, 0xf2f2f2, 0x333333, 0x7ac0e0, 0xe87aa8];
