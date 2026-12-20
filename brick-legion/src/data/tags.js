// Ability tags: what a hero can interact with in the world. Colours are colour-blind-safe-ish and paired with glyphs.
export const TAGS = {
  STRENGTH: { c: '#e8572a', g: '✊', hint: 'Silver bricks and orange handles' },
  FLIGHT: { c: '#5fb6ff', g: '🪽', hint: 'Fly to high places' },
  TECH: { c: '#ffc21a', g: '⚙', hint: 'Gold build piles and terminals' },
  MAGIC: { c: '#b06cff', g: '✦', hint: 'Magic runes and floating objects' },
  GRAPPLE: { c: '#f2e14b', g: '⤴', hint: 'Grapple points' },
  SIZE: { c: '#9be04a', g: '⇕', hint: 'Mini vents and giant smashes' },
  SPEED: { c: '#ff9a1f', g: '»', hint: 'Speed switches' },
  FIRE: { c: '#ff5a3c', g: '🔥', hint: 'Melt gold-ice blocks' },
  ICE: { c: '#9fe6ff', g: '❄', hint: 'Freeze water into platforms' },
  SHIELD: { c: '#4fae6a', g: '⬡', hint: 'Shield panels and ricochet targets' },
  STEALTH: { c: '#8a9bb0', g: '◐', hint: 'Laser grids and camera zones' },
  PRECISION: { c: '#d9c08a', g: '◎', hint: 'Distant targets and switches' },
  PHASE: { c: '#e7dcff', g: '◌', hint: 'Ghost-brick walls' },
  NATURE: { c: '#62c45a', g: '❦', hint: 'Seed spots: vine bridges and ladders' },
};
// which world gate needs which tag(s)
export const GATES = {
  silver: ['STRENGTH'], handle: ['STRENGTH'], goldBuild: ['TECH'], terminal: ['TECH'], electric: ['MAGIC', 'TECH'],
  speedSwitch: ['SPEED'], vent: ['SIZE'], iceBlock: ['FIRE'], water: ['ICE'], laser: ['STEALTH'], target: ['PRECISION'],
  ghostWall: ['PHASE'], seed: ['NATURE'], grapple: ['GRAPPLE'], high: ['FLIGHT'], rune: ['MAGIC'], shieldPanel: ['SHIELD'],
};
