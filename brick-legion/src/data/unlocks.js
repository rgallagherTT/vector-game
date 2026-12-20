// Progression: what's unlocked from the start, what the shop sells, and Gold Brick milestones.
export const START_UNLOCKED = ['arclight', 'bastion', 'tempest', 'mauler', 'threadrunner', 'grit', 'warden', 'flare', 'blink', 'pint', 'rime', 'starjack'];
export const SHOP_HEROES = [
  { id: 'fletch', price: 150000 },
  { id: 'jinx', price: 250000 },
  { id: 'phase', price: 400000 },
  { id: 'prowl', price: 300000 },
  { id: 'bramble', price: 500000 },
];
// heroes also unlocked by Gold Brick counts (whichever comes first, shop or milestone)
export const GOLD_MILESTONES = [{ gold: 5, id: 'fletch' }, { gold: 10, id: 'prowl' }, { gold: 15, id: 'jinx' }, { gold: 20, id: 'phase' }];
// VEIL unlocks by rescuing her in Chapter 1, Level 3
export const RESCUE_UNLOCKS = { veil: 'c1l3' };
// red-brick cheats: found in the hub, then bought
export const CHEATS = [
  { id: 'x2', name: 'Pips x2', price: 100000, desc: 'Every pip is worth double.' },
  { id: 'magnet', name: 'Super Magnet', price: 40000, desc: 'Pips fly to you from much further away.' },
  { id: 'invincible', name: 'Unbreakable', price: 200000, desc: 'Heroes never fall apart.' },
  { id: 'fastbuild', name: 'Fast Build', price: 30000, desc: 'Buildables snap together in a blink.' },
  { id: 'x4', name: 'Pips x4', price: 500000, desc: 'Stacks with Pips x2.' },
  { id: 'disco', name: 'Disco Bricks', price: 10000, desc: 'Debris comes in every colour.' },
];
export const SAVE_VERSION = 1;
