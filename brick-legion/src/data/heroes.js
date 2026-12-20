// The roster. Everything a hero is lives here: look, tags, stats and the five-slot move set.
// Move types are implemented once in src/combat/powers.js and parameterised here.
// colours: a = primary, b = secondary, c = accent/emblem, skin = head/hands
export const HEROES = [
  { id: 'arclight', name: 'ARCLIGHT', blurb: 'Armoured inventor', body: 'normal', tags: ['FLIGHT', 'TECH'],
    colors: { a: 0x17a7a0, b: 0xf2f4f5, c: 0x8ff7ff, skin: 0xf2f4f5, hands: 0x17a7a0 }, face: 'smile', faceX: { visor: '#5ff0ff' }, emblem: 'ring',
    acc: [{ k: 'helmet', c: 0x17a7a0 }, { k: 'palms', c: 0x8ff7ff }, { k: 'shoulders', c: 0xf2f4f5 }, { k: 'backpack', c: 0xf2f4f5 }],
    stats: { speed: 1, jump: 1, power: 1 }, light: { style: 'punch', dmg: 1, color: 0x8ff7ff },
    heavy: { type: 'slam', dmg: 2, radius: 3, color: 0x8ff7ff },
    p1: { name: 'Palm Pulse', type: 'proj', kind: 'orb', dmg: 1.5, speed: 30, color: 0x8ff7ff, size: 0.35, cd: 0.35 },
    p2: { name: 'Missile Swarm', type: 'proj', kind: 'missile', dmg: 1, n: 6, spread: 1.2, speed: 16, homing: 6, explode: 2, color: 0xffa040, cd: 4 },
    trav: { name: 'Flight', type: 'toggle', kind: 'fly' } },

  { id: 'bastion', name: 'BASTION', blurb: 'Super-soldier', body: 'normal', tags: ['SHIELD', 'STRENGTH'], strengthLite: true,
    colors: { a: 0x2f6b3a, b: 0xb07a3c, c: 0xe0b060, skin: 0xffd25a }, face: 'smile', emblem: 'chevron',
    acc: [{ k: 'helmet', c: 0x2f6b3a }, { k: 'shield', c: 0xb07a3c, c2: 0x2f6b3a }, { k: 'belt', c: 0x5a3b1e }, { k: 'cape', c: 0x1e4a2a }, { k: 'shoulders', c: 0xb07a3c }],
    stats: { speed: 1, jump: 1, power: 1.1 }, light: { style: 'punch', dmg: 1.1, color: 0xffd080 },
    heavy: { type: 'charge', dmg: 2, color: 0xe0b060 },
    p1: { name: 'Kite-Shield Throw', type: 'proj', kind: 'shield', dmg: 2, speed: 22, bounce: 4, ret: true, color: 0xb07a3c, size: 0.5, cd: 1.1 },
    p2: { name: 'Rally', type: 'buff', kind: 'rally', dur: 8, color: 0x8dff7a, cd: 12 },
    trav: { name: 'Shield Charge', type: 'dash', dmg: 2, speed: 22, dur: 0.35, color: 0xe0b060 } },

  { id: 'tempest', name: 'TEMPEST', blurb: 'Storm god', body: 'normal', tags: ['FLIGHT', 'MAGIC'],
    colors: { a: 0x1d2a55, b: 0xc8d0dc, c: 0x8fd6ff, skin: 0xffd25a }, face: 'smile', faceX: { beard: '#d9c27a' }, emblem: 'bolt',
    acc: [{ k: 'longhair', c: 0xd9c27a }, { k: 'cape', c: 0x1d2a55 }, { k: 'shoulders', c: 0xc8d0dc, metal: 1 }, { k: 'trident' }],
    stats: { speed: 1, jump: 1, power: 1.1 }, light: { style: 'staff', dmg: 1.1, color: 0x8fd6ff },
    heavy: { type: 'slam', dmg: 2.5, radius: 4, color: 0x8fd6ff, kind: 'thunder' },
    p1: { name: 'Trident Chain', type: 'chain', dmg: 1.5, jumps: 4, range: 12, color: 0x9fdcff, cd: 0.9 },
    p2: { name: 'Thunder Slam', type: 'aoe', kind: 'thunder', dmg: 3, radius: 6, color: 0x9fdcff, stun: 1.2, cd: 5 },
    trav: { name: 'Storm Flight', type: 'toggle', kind: 'fly' } },

  { id: 'mauler', name: 'MAULER', blurb: 'Rage giant', body: 'big', tags: ['STRENGTH'],
    colors: { a: 0x6e6a66, b: 0x4a4744, c: 0xff7a1a, skin: 0x7a7570, hands: 0x7a7570 }, face: 'angry', emblem: false,
    acc: [{ k: 'cracks', c: 0xff7a1a }, { k: 'spikes', c: 0x5a5652 }],
    stats: { speed: 0.9, jump: 1.05, power: 1.6 }, light: { style: 'punch', dmg: 1.6, color: 0xff8a2a },
    heavy: { type: 'slam', dmg: 3, radius: 4.5, color: 0xff7a1a, kind: 'pound' },
    p1: { name: 'Ground Pound', type: 'aoe', kind: 'pound', dmg: 2.5, radius: 6, color: 0xff7a1a, knock: 12, cd: 2.5 },
    p2: { name: 'Car Toss', type: 'grab', dmg: 4, color: 0xff7a1a, cd: 1.5 },
    trav: { name: 'Mega Leap', type: 'leap', color: 0xff7a1a } },

  { id: 'threadrunner', name: 'THREADRUNNER', blurb: 'Acrobat', body: 'normal', tags: ['GRAPPLE'], agile: true,
    colors: { a: 0x17171a, b: 0xffd21a, c: 0xffd21a, skin: 0x17171a, hands: 0xffd21a, boots: 0xffd21a }, face: 'smile', faceX: { visor: '#ffe14a' }, emblem: 'stripe',
    acc: [{ k: 'mask', c: 0x17171a }],
    stats: { speed: 1.15, jump: 1.15, power: 0.9 }, light: { style: 'kick', dmg: 0.9, color: 0xffe14a },
    heavy: { type: 'uppercut', dmg: 2, color: 0xffe14a },
    p1: { name: 'Thread Zip', type: 'pull', range: 16, color: 0xfff7c0, cd: 1.2 },
    p2: { name: 'Danger Ping', type: 'slowmo', dur: 3, color: 0xffe14a, cd: 10 },
    trav: { name: 'Thread Swing', type: 'swing', color: 0xfff7c0 } },

  { id: 'grit', name: 'GRIT', blurb: 'Clawed brawler', body: 'normal', tags: ['STRENGTH'], strengthLite: true, climber: true,
    colors: { a: 0xa8471f, b: 0x2e2e33, c: 0xffd23a, skin: 0xffd25a }, face: 'angry', emblem: 'stripe',
    acc: [{ k: 'hair', c: 0x222222 }, { k: 'claws' }, { k: 'belt', c: 0x2e2e33 }],
    stats: { speed: 1.05, jump: 1.05, power: 1.1 }, light: { style: 'claw', dmg: 0.8, color: 0xffffff, fast: true },
    heavy: { type: 'spin', dmg: 2, color: 0xffffff },
    p1: { name: 'Berserk', type: 'buff', kind: 'berserk', dur: 6, color: 0xff4a2a, cd: 12 },
    p2: { name: 'Regenerate', type: 'buff', kind: 'regen', dur: 4, color: 0x8dff7a, cd: 14 },
    trav: { name: 'Claw Climb', type: 'climb' } },

  { id: 'warden', name: 'WARDEN', blurb: 'Sorcerer', body: 'normal', tags: ['MAGIC'],
    colors: { a: 0x1e8a5a, b: 0xf0e8d0, c: 0xffd36b, skin: 0xffd25a }, face: 'smile', emblem: 'ring',
    acc: [{ k: 'cape', c: 0x1e8a5a }, { k: 'collar', c: 0xf0e8d0 }, { k: 'hair', c: 0x5a3b1e }, { k: 'staff', c: 0xf0e8d0, c2: 0x5fff9a }],
    stats: { speed: 1, jump: 1, power: 1 }, light: { style: 'staff', dmg: 1, color: 0x5fff9a },
    heavy: { type: 'slam', dmg: 2, radius: 3.5, color: 0x5fff9a },
    p1: { name: 'Rune Shield', type: 'buff', kind: 'rune', dur: 5, color: 0x5fff9a, cd: 9 },
    p2: { name: 'Rewind', type: 'rewind', color: 0x5fff9a, cd: 3 },
    trav: { name: 'Portal Step', type: 'portal', dist: 9, color: 0xffb84a } },

  { id: 'flare', name: 'FLARE', blurb: 'Cosmic fire', body: 'normal', tags: ['FLIGHT', 'FIRE'],
    colors: { a: 0xf5f3ee, b: 0xe0a82a, c: 0xff8a2a, skin: 0xffd25a }, face: 'smile', emblem: 'star4',
    acc: [{ k: 'longhair', c: 0xffb43a, glow: 0.6 }, { k: 'belt', c: 0xe0a82a, metal: 'gold' }, { k: 'cape', c: 0xe0a82a }],
    stats: { speed: 1, jump: 1, power: 1.1 }, light: { style: 'punch', dmg: 1, color: 0xffa040, burn: true },
    heavy: { type: 'slam', dmg: 2.5, radius: 4, color: 0xffa040 },
    p1: { name: 'Sun Beam', type: 'beam', dps: 5, range: 18, color: 0xffd060, width: 0.35, dur: 1.4, melt: true, cd: 2.2 },
    p2: { name: 'Nova Burst', type: 'aoe', kind: 'nova', dmg: 3, radius: 7, color: 0xffb040, cd: 6 },
    trav: { name: 'Flight', type: 'toggle', kind: 'fly' } },

  { id: 'blink', name: 'BLINK', blurb: 'Speedster', body: 'normal', tags: ['SPEED'], agile: true,
    colors: { a: 0xff7a1a, b: 0xf5f5f5, c: 0xf5f5f5, skin: 0xffd25a, boots: 0xf5f5f5 }, face: 'grin', emblem: 'bolt',
    acc: [{ k: 'helmet', c: 0xff7a1a }, { k: 'goggles', c: 0xf5f5f5 }],
    stats: { speed: 1.3, jump: 1.05, power: 0.9 }, light: { style: 'punch', dmg: 0.6, color: 0xffd080, fast: true },
    heavy: { type: 'spin', dmg: 2, color: 0xffd080 },
    p1: { name: 'Tornado Spin', type: 'dash', spin: true, dmg: 1.5, speed: 14, dur: 1.2, color: 0xffd080, cd: 3 },
    p2: { name: 'Speed Blitz', type: 'blitz', dmg: 1.5, hits: 6, color: 0xffb040, cd: 5 },
    trav: { name: 'Super Speed', type: 'toggle', kind: 'speed' } },

  { id: 'pint', name: 'PINT', blurb: 'Size-shifter', body: 'normal', tags: ['SIZE'],
    colors: { a: 0x6a2c9a, b: 0x9be04a, c: 0x9be04a, skin: 0xffd25a }, face: 'grin', emblem: 'circle',
    acc: [{ k: 'helmet', c: 0x6a2c9a }, { k: 'antenna', c: 0x9be04a }, { k: 'belt', c: 0x9be04a }],
    stats: { speed: 1, jump: 1.05, power: 1 }, light: { style: 'punch', dmg: 1, color: 0x9be04a },
    heavy: { type: 'uppercut', dmg: 2, color: 0x9be04a },
    p1: { name: 'Go Giant', type: 'toggle', kind: 'grow', dur: 8, cd: 10 },
    p2: { name: 'Pint Punch', type: 'dash', dmg: 2.5, speed: 26, dur: 0.25, color: 0x9be04a, cd: 2 },
    trav: { name: 'Shrink', type: 'toggle', kind: 'shrink' } },

  { id: 'rime', name: 'RIME', blurb: 'Crystal ice hero', body: 'normal', tags: ['ICE'],
    colors: { a: 0xbfe8ff, b: 0x6fb6e6, c: 0xffffff, skin: 0xd8f2ff, hands: 0xbfe8ff }, face: 'smile', emblem: 'star4',
    acc: [{ k: 'crystals', c: 0x9fe6ff }, { k: 'cape', c: 0x6fb6e6 }, { k: 'shoulders', c: 0xffffff }],
    stats: { speed: 1, jump: 1, power: 1 }, light: { style: 'punch', dmg: 1, color: 0x9fe6ff, freeze: 0.2 },
    heavy: { type: 'slam', dmg: 2, radius: 3.5, color: 0x9fe6ff, freeze: 2 },
    p1: { name: 'Freeze Ray', type: 'beam', dps: 3, range: 14, color: 0xbff4ff, width: 0.3, dur: 1.2, freeze: 2.5, cd: 2.5 },
    p2: { name: 'Shatter Field', type: 'aoe', kind: 'ice', dmg: 2, radius: 6, color: 0xbff4ff, freeze: 3, cd: 6 },
    trav: { name: 'Ice Slide', type: 'iceslide', color: 0xbff4ff } },

  { id: 'starjack', name: 'STARJACK', blurb: 'Space outlaw', body: 'normal', tags: ['FLIGHT', 'TECH'],
    colors: { a: 0x7a1f2a, b: 0x3b3b44, c: 0xffcf6a, skin: 0xffd25a }, face: 'grin', emblem: false,
    acc: [{ k: 'jacket', c: 0x7a1f2a }, { k: 'hair', c: 0x5a3b1e }, { k: 'jetboots', c: 0x3b3b44 }, { k: 'blasters', c: 0x444444 }, { k: 'boombox', c: 0x222222 }],
    stats: { speed: 1.05, jump: 1, power: 1 }, light: { style: 'kick', dmg: 1, color: 0xffcf6a },
    heavy: { type: 'uppercut', dmg: 2, color: 0xffcf6a },
    p1: { name: 'Twin Blasters', type: 'proj', kind: 'bolt', dmg: 0.8, n: 2, alt: true, speed: 36, color: 0xff6a4a, size: 0.2, cd: 0.18 },
    p2: { name: 'Boombox Stun', type: 'aoe', kind: 'sonic', dmg: 1, radius: 7, stun: 2.5, color: 0xff8af0, cd: 7 },
    trav: { name: 'Jet Boots', type: 'toggle', kind: 'fly' } },

  { id: 'veil', name: 'VEIL', blurb: 'Spy', body: 'normal', tags: ['STEALTH', 'TECH'],
    colors: { a: 0x4a5058, b: 0xff7a62, c: 0xff7a62, skin: 0xffd25a }, face: 'smile', emblem: 'diamond',
    acc: [{ k: 'longhair', c: 0x8a2a1e }, { k: 'belt', c: 0xff7a62 }, { k: 'batons', c: 0x2a2a2a }],
    stats: { speed: 1.1, jump: 1.1, power: 1 }, light: { style: 'baton', dmg: 1.1, color: 0x4fd0ff, stun: 0.3 },
    heavy: { type: 'uppercut', dmg: 2, color: 0x4fd0ff },
    p1: { name: 'Shock Batons', type: 'aoe', kind: 'shock', dmg: 1.5, radius: 3, stun: 2, color: 0x4fd0ff, cd: 3 },
    p2: { name: 'Cloak', type: 'toggle', kind: 'cloak', dur: 6, cd: 8 },
    trav: { name: 'Roll', type: 'roll' } },

  { id: 'fletch', name: 'FLETCH', blurb: 'Trick archer', body: 'normal', tags: ['PRECISION'],
    colors: { a: 0x5b6b2e, b: 0xc8a878, c: 0xc8a878, skin: 0xffd25a }, face: 'smile', emblem: 'chevron',
    acc: [{ k: 'hood', c: 0x5b6b2e }, { k: 'bow', c: 0x5a3b1e }],
    stats: { speed: 1, jump: 1, power: 1 }, light: { style: 'punch', dmg: 1, color: 0xffe0a0 },
    heavy: { type: 'uppercut', dmg: 2, color: 0xffe0a0 },
    p1: { name: 'Fire Arrow', type: 'arrow', dmg: 2, speed: 40, color: 0xffe0a0, cd: 0.45 },
    p2: { name: 'Arrow Wheel', type: 'wheel', cd: 0.2 },
    trav: { name: 'Roll', type: 'roll' },
    arrows: ['rope', 'boom', 'freeze', 'net'] },

  { id: 'prowl', name: 'PROWL', blurb: 'Feline warrior', body: 'normal', tags: ['STRENGTH'], strengthLite: true, climber: true, agile: true,
    colors: { a: 0xefe6d2, b: 0xb8733a, c: 0xb8733a, skin: 0xefe6d2, hands: 0xefe6d2 }, face: 'smile', faceX: { visor: '#b8733a' }, emblem: 'hex',
    acc: [{ k: 'ears', c: 0xefe6d2 }, { k: 'claws' }, { k: 'tail', c: 0xefe6d2 }, { k: 'collar', c: 0xb8733a, metal: 'gold' }],
    stats: { speed: 1.15, jump: 1.15, power: 1.05 }, light: { style: 'claw', dmg: 0.9, color: 0xffd0a0, fast: true },
    heavy: { type: 'spin', dmg: 2, color: 0xffd0a0 },
    p1: { name: 'Pounce', type: 'pounce', dmg: 2.5, range: 12, color: 0xffd0a0, cd: 1.8 },
    p2: { name: 'Kinetic Burst', type: 'store', dmg: 2, radius: 6, color: 0xc07aff, cd: 2 },
    trav: { name: 'Claw Climb', type: 'climb' } },

  { id: 'jinx', name: 'JINX', blurb: 'Chaos mage', body: 'normal', tags: ['MAGIC'],
    colors: { a: 0x3a2a7a, b: 0xc8ccd8, c: 0xff5ad0, skin: 0xffd25a }, face: 'grin', emblem: 'star4',
    acc: [{ k: 'hood', c: 0x3a2a7a }, { k: 'cape', c: 0xc8ccd8 }],
    stats: { speed: 1, jump: 1, power: 1 }, light: { style: 'staff', dmg: 1, color: 0xff5ad0 },
    heavy: { type: 'slam', dmg: 2, radius: 3.5, color: 0xff5ad0 },
    p1: { name: 'Hex Bolt', type: 'proj', kind: 'hex', dmg: 1.6, speed: 24, color: 0xff5ad0, size: 0.35, homing: 3, cd: 0.45 },
    p2: { name: 'Chaos Flip', type: 'chaos', color: 0xff5ad0, cd: 1.5 },
    trav: { name: 'Lift & Throw', type: 'lift', color: 0xff5ad0 } },

  { id: 'phase', name: 'PHASE', blurb: 'Android', body: 'normal', tags: ['PHASE', 'FLIGHT'],
    colors: { a: 0xf3efe8, b: 0xb86a3a, c: 0xffd27a, skin: 0xf3efe8, hands: 0xf3efe8 }, face: 'robot', faceX: { eye: '#ffb84a' }, emblem: false,
    acc: [{ k: 'core', c: 0xffd27a }, { k: 'collar', c: 0xb86a3a, metal: 1 }, { k: 'cape', c: 0xb86a3a }],
    stats: { speed: 1, jump: 1, power: 1.1 }, light: { style: 'punch', dmg: 1.1, color: 0xffd27a },
    heavy: { type: 'slam', dmg: 3, radius: 4, color: 0xffd27a, kind: 'dense' },
    p1: { name: 'Core Beam', type: 'beam', dps: 5, range: 18, color: 0xffd27a, width: 0.4, dur: 1.2, cd: 2.5, from: 'chest' },
    p2: { name: 'Phase Shift', type: 'toggle', kind: 'phase', dur: 6, cd: 6 },
    trav: { name: 'Flight', type: 'toggle', kind: 'fly' } },

  { id: 'bramble', name: 'BRAMBLE & SPROCKET', blurb: 'Two heroes, one slot', duo: ['bramble_g', 'sprocket'], tags: ['NATURE', 'STRENGTH', 'TECH', 'SIZE'] },
];

// duo forms (not in the select grid on their own)
export const FORMS = {
  bramble_g: { id: 'bramble_g', name: 'BRAMBLE', body: 'big', tags: ['NATURE', 'STRENGTH'],
    colors: { a: 0x3f6b2a, b: 0x2c4a1e, c: 0xff8fc8, skin: 0x6a8f3a, hands: 0x6a8f3a }, face: 'smile', emblem: 'leaf',
    acc: [{ k: 'moss' }, { k: 'blossoms' }],
    stats: { speed: 0.9, jump: 1, power: 1.5 }, light: { style: 'punch', dmg: 1.5, color: 0x8dff7a },
    heavy: { type: 'slam', dmg: 3, radius: 4, color: 0x8dff7a, kind: 'pound' },
    p1: { name: 'Root Grab', type: 'pull', range: 14, color: 0x7ac043, cd: 1.5, roots: true },
    p2: { name: 'Ground Roots', type: 'aoe', kind: 'roots', dmg: 1.5, radius: 7, root: 3, color: 0x7ac043, cd: 6 },
    trav: { name: 'Swap to Sprocket', type: 'swapduo' } },
  sprocket: { id: 'sprocket', name: 'SPROCKET', body: 'small', tags: ['TECH', 'SIZE'],
    colors: { a: 0x5c5c66, b: 0xff8a1a, c: 0xff8a1a, skin: 0x8a8a92, hands: 0x3a3a3a }, face: 'grin', faceX: { mask: '#f2f2f2' }, emblem: false,
    acc: [{ k: 'goggles', c: 0xff8a1a }, { k: 'ears', c: 0x5c5c66 }, { k: 'toolbelt', c: 0xff8a1a }, { k: 'tail', c: 0x5c5c66 }],
    stats: { speed: 1.1, jump: 1.1, power: 0.9 }, light: { style: 'punch', dmg: 0.8, color: 0xffb060 },
    heavy: { type: 'uppercut', dmg: 1.6, color: 0xffb060 },
    p1: { name: 'Junk Cannon', type: 'proj', kind: 'junk', dmg: 1.4, n: 3, spread: 0.4, speed: 22, gravity: 8, color: 0xffb060, size: 0.3, cd: 0.6 },
    p2: { name: 'Build Turret', type: 'turret', dmg: 0.6, dur: 12, color: 0xff8a1a, cd: 10 },
    trav: { name: 'Swap to Bramble', type: 'swapduo' } },
};

// Create-a-Hero power pool: borrowed move definitions by key
export const POWER_POOL = [
  ['Palm Pulse', 'arclight', 'p1'], ['Missile Swarm', 'arclight', 'p2'], ['Kite-Shield Throw', 'bastion', 'p1'], ['Trident Chain', 'tempest', 'p1'],
  ['Thunder Slam', 'tempest', 'p2'], ['Ground Pound', 'mauler', 'p1'], ['Thread Zip', 'threadrunner', 'p1'], ['Berserk', 'grit', 'p1'],
  ['Sun Beam', 'flare', 'p1'], ['Nova Burst', 'flare', 'p2'], ['Tornado Spin', 'blink', 'p1'], ['Freeze Ray', 'rime', 'p1'],
  ['Twin Blasters', 'starjack', 'p1'], ['Boombox Stun', 'starjack', 'p2'], ['Hex Bolt', 'jinx', 'p1'], ['Core Beam', 'phase', 'p1'], ['Pounce', 'prowl', 'p1'],
];
export const TRAVEL_POOL = [['Flight', 'arclight', 'trav'], ['Super Speed', 'blink', 'trav'], ['Thread Swing', 'threadrunner', 'trav'], ['Mega Leap', 'mauler', 'trav'], ['Roll', 'veil', 'trav']];

export const STORY_HEROES = HEROES.slice(0, 12).map(h => h.id);
export function heroById(id, save) {
  if (FORMS[id]) return FORMS[id];
  const h = HEROES.find(x => x.id === id); if (h) return h;
  const c = save && save.custom && save.custom.find(x => x.id === id); return c ? customToDef(c) : HEROES[0];
}
export function customToDef(c) {
  const src = (k) => { const [_, hid, slot] = POWER_POOL.find(p => p[0] === k) || TRAVEL_POOL.find(p => p[0] === k) || POWER_POOL[0]; return HEROES.find(h => h.id === hid)[slot]; };
  const p1 = src(c.p1), p2 = src(c.p2), trav = src(c.trav || 'Roll');
  const tags = new Set(); for (const k of [c.p1, c.p2, c.trav]) { const e = [...POWER_POOL, ...TRAVEL_POOL].find(p => p[0] === k); if (e) { const h = HEROES.find(x => x.id === e[1]); if (h) tags.add(h.tags[0]); } }
  return { id: c.id, name: c.name, blurb: 'Custom hero', custom: true, body: c.body || 'normal', tags: [...tags].slice(0, 2),
    colors: { a: c.a, b: c.b, c: c.c, skin: 0xffd25a }, face: c.face || 'smile', emblem: c.emblem || 'diamond', acc: c.acc || [],
    stats: { speed: 1, jump: 1, power: 1 }, light: { style: 'punch', dmg: 1, color: c.c }, heavy: { type: 'slam', dmg: 2, radius: 3.5, color: c.c }, p1, p2, trav };
}
