// Story chapters as data. Each level names its builder script (src/levels/chapter1.js) so later chapters slot in
// by adding a new data block + script module.
export const CHAPTERS = [
  { id: 'c1', name: 'Chapter 1: The First Keystone', villain: 'THE UNMAKER',
    blurb: 'THE UNMAKER wants all six Keystone Bricks so he can unbuild the world. The first one is hidden in Brickport.',
    levels: [
      { id: 'c1l1', name: 'Harbour Havoc', script: 'harbour', squad: ['arclight', 'mauler', 'bastion'], truehero: 40000, music: 'level', sky: [0x8fd0ff, 0xc8e8ff] },
      { id: 'c1l2', name: 'Rooftop Run', script: 'rooftop', squad: ['threadrunner', 'tempest', 'grit'], truehero: 40000, music: 'level', sky: [0xffb88a, 0xffd8b0] },
      { id: 'c1l3', name: 'The Lab', script: 'lab', squad: ['flare', 'pint', 'rime'], truehero: 45000, music: 'level', sky: [0x9fb8d8, 0xc8d8e8] },
      { id: 'c1boss', name: 'Gearjaw', script: 'boss', squad: ['arclight', 'tempest', 'mauler'], truehero: 30000, music: 'boss', sky: [0x5a4a7a, 0x8a7aa0] },
    ] },
];
export const allLevels = () => CHAPTERS.flatMap(c => c.levels);
export const levelById = id => allLevels().find(l => l.id === id);
