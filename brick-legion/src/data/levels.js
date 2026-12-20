// Story chapters as data. Chapter 1 levels name a hand-built script (src/levels/chapter1.js). Chapters 2-6 use the
// level generator (src/levels/chapters.js): `gen` picks the theme, the tag gates on the critical path (they must match
// the story squad's tags), the difficulty and the boss. Dialogue lines are [speaker, text, anim]; speaker is a squad
// index (0-2), 'B' (the boss) or 'U' (THE UNMAKER).
const L = (id, name, squad, theme, gates, diff, intro, outro, extra = {}) => ({ id, name, squad, truehero: 40000 + diff * 6000, music: 'level', gen: { theme, gates, diff }, intro, outro, ...extra });
const B = (id, name, squad, theme, boss, gates, diff, intro, outro, extra = {}) => ({ id, name, squad, truehero: 30000 + diff * 5000, music: 'boss', boss: true, gen: { theme, boss, gates, diff }, intro, outro, ...extra });

export const CHAPTERS = [
  { id: 'c1', name: 'Chapter 1: The First Keystone', villain: 'THE UNMAKER',
    blurb: 'THE UNMAKER wants all six Keystone Bricks so he can unbuild the world. The first one is hidden in Brickport.',
    levels: [
      { id: 'c1l1', name: 'Harbour Havoc', script: 'harbour', squad: ['arclight', 'mauler', 'bastion'], truehero: 40000, music: 'level', sky: [0x8fd0ff, 0xc8e8ff] },
      { id: 'c1l2', name: 'Rooftop Run', script: 'rooftop', squad: ['threadrunner', 'tempest', 'grit'], truehero: 40000, music: 'level', sky: [0xffb88a, 0xffd8b0] },
      { id: 'c1l3', name: 'The Lab', script: 'lab', squad: ['flare', 'pint', 'rime'], truehero: 45000, music: 'level', sky: [0x9fb8d8, 0xc8d8e8] },
      { id: 'c1boss', name: 'Gearjaw', script: 'boss', squad: ['arclight', 'tempest', 'mauler'], truehero: 30000, music: 'boss', sky: [0x5a4a7a, 0x8a7aa0], boss: true, keystone: 1 },
    ] },
  { id: 'c2', name: 'Chapter 2: The Frozen Keystone', blurb: 'The second Keystone fell into the northern glaciers. FROSTBYTE, a titan of living ice, has wrapped it in a blizzard.',
    levels: [
      L('c2l1', 'Glacier Gate', ['rime', 'bastion', 'starjack'], 'frost', ['electric', 'terminal'], 1,
        [[0, 'Finally. Somewhere that feels like home.', 'cheer'], [1, 'My shield is frozen to my arm.', 'block'], [2, 'I\'m reading the Keystone past those gates. Let\'s move.', 'raise']],
        [['U', 'You\'re cold, you\'re tired, and the Keystone is deeper in the ice. Give up!', 'cast'], [2, 'Nope.', 'pose']]),
      L('c2l2', 'Icefall Mine', ['flare', 'mauler', 'warden'], 'frost', ['iceBlock', 'rune', 'handle'], 2,
        [[0, 'Gold ice in the mine shafts? Leave it to me.', 'raise'], [2, 'The old runes here still hum. I can wake them.', 'cast']],
        [[1, 'The shafts open out to the station. FROSTBYTE is close.', 'pose']]),
      L('c2l3', 'Aurora Station', ['arclight', 'blink', 'rime'], 'frost', ['speedSwitch', 'terminal', 'electric'], 3,
        [[1, 'Speed switches! Finally a puzzle for me!', 'cheer'], [0, 'Get the station power back on and we can find the titan.', 'raise']],
        [[2, 'The aurora is pointing at the summit. That\'s where it waits.', 'pose']]),
      B('c2boss', 'Frostbyte', ['flare', 'mauler', 'tempest'], 'frost', 'frostbyte', ['electric', 'handle'], 3,
        [['B', 'CRACK. CRUNCH. ALL WILL FREEZE.', 'pose'], [0, 'Not on my watch, ice cube.', 'raise'], [1, 'MAULER BREAK ICE.', 'cheer']],
        [[0, 'Keystone number two!', 'cheer'], ['U', 'You melted my titan. I liked that titan.', 'hurt'], [2, 'Next time pick a warmer hobby.', 'pose']],
        { keystone: 2 }),
    ] },
  { id: 'c3', name: 'Chapter 3: The Jungle Keystone', blurb: 'Deep in the green, the third Keystone has rooted itself in a temple. THORNMAW guards it with a mouth full of brambles.',
    levels: [
      L('c3l1', 'Vine Temple', ['threadrunner', 'mauler', 'warden'], 'jungle', ['handle', 'rune'], 2,
        [[0, 'Vines everywhere. I\'m basically at home.', 'pose'], [1, 'MAULER HATES BUGS.', 'hurt']],
        [[2, 'The temple runes speak of the river ruins below.', 'cast']]),
      L('c3l2', 'River Ruins', ['tempest', 'bramble', 'starjack'], 'jungle', ['electric', 'terminal', 'handle'], 3,
        [[1, 'Quiet. Something is watching us from the trees.', 'block'], [2, 'Probably THE UNMAKER\'s scouts. Let\'s say hi.', 'raise']],
        [[0, 'The river leads up the canopy. Up we go!', 'raise']]),
      L('c3l3', 'Canopy Climb', ['jinx', 'grit', 'blink'], 'jungle', ['rune', 'speedSwitch', 'electric'], 3,
        [[0, 'Lucky me, the bad guys built bridges out of junk again.', 'cheer'], [2, 'Race you to the top!', 'pose']],
        [['U', 'THORNMAW is hungry. Do be a snack.', 'cast'], [1, 'I taste terrible.', 'block']]),
      B('c3boss', 'Thornmaw', ['flare', 'bastion', 'warden'], 'jungle', 'thornmaw', ['rune', 'rune'], 4,
        [['B', 'ROOTS DEEP. TEETH SHARP. KEYSTONE MINE.', 'pose'], [2, 'Old magic against older magic. Let\'s see.', 'cast']],
        [[1, 'Three Keystones. Halfway there.', 'cheer'], ['U', 'Halfway is not ALL the way, little shield.', 'cast']],
        { keystone: 3 }),
    ] },
  { id: 'c4', name: 'Chapter 4: The Sky Keystone', blurb: 'The fourth Keystone floats above the clouds in a storm engine. SQUALLWING rides the wind around it.',
    levels: [
      L('c4l1', 'Cloud Docks', ['arclight', 'tempest', 'grit'], 'sky', ['terminal', 'electric', 'rune'], 3,
        [[1, 'The winds are mine to command!', 'raise'], [2, 'Don\'t look down. Don\'t look down.', 'hurt']],
        [[0, 'Docks clear. The spire is next.', 'pose']]),
      L('c4l2', 'Wind Spire', ['phase', 'mauler', 'blink'], 'sky', ['speedSwitch', 'handle'], 3,
        [[0, 'I can walk through the walls. You two can... jump.', 'pose'], [2, 'Jumping is my favourite!', 'cheer']],
        [[1, 'The storm engine is above us.', 'raise']]),
      L('c4l3', 'Storm Engine', ['starjack', 'jinx', 'mauler'], 'sky', ['terminal', 'rune', 'handle'], 4,
        [[0, 'Big engine. Big lightning. I like it.', 'cheer'], [2, 'MAULER PUNCH ENGINE?', 'pose']],
        [['U', 'You climbed all this way just to fall. How sweet.', 'cast']]),
      B('c4boss', 'Squallwing', ['arclight', 'flare', 'bastion'], 'sky', 'squallwing', ['terminal', 'terminal'], 4,
        [['B', 'SKREEE. THE SKY BELONGS TO THE STORM.', 'pose'], [0, 'And the storm belongs in a museum.', 'raise']],
        [[2, 'Four Keystones safe.', 'cheer'], ['U', 'Two left. And I know where both of them are.', 'cast']],
        { keystone: 4 }),
    ] },
  { id: 'c5', name: 'Chapter 5: The Desert Keystone', blurb: 'The fifth Keystone is buried under a sun-baked tomb. DUSTKING rules the dunes from a throne of sand.',
    levels: [
      L('c5l1', 'Dune Market', ['blink', 'warden', 'mauler'], 'desert', ['speedSwitch', 'rune', 'handle'], 4,
        [[0, 'Sand in my boots. Sand in my everything.', 'hurt'], [1, 'The market traders say the tomb is cursed.', 'cast']],
        [[2, 'MAULER NOT SCARED OF CURSE.', 'cheer']]),
      L('c5l2', 'Sunken Tomb', ['flare', 'veil', 'grit'], 'desert', ['iceBlock', 'terminal', 'iceBlock'], 4,
        [[1, 'Lasers, traps, guards. My kind of party.', 'pose'], [0, 'Gold ice again. Somebody really likes gold ice.', 'raise']],
        [[2, 'The tomb opens onto the mirage works.', 'pose']]),
      L('c5l3', 'Mirage Works', ['fletch', 'arclight', 'bramble'], 'desert', ['terminal', 'electric', 'handle'], 5,
        [[0, 'If it\'s a mirage, I\'ll still hit it.', 'pose'], [1, 'This is a factory. He\'s building more troopers.', 'raise']],
        [['U', 'DUSTKING will bury you. Slowly. In sand.', 'cast']]),
      B('c5boss', 'Dustking', ['tempest', 'mauler', 'starjack'], 'desert', 'dustking', ['electric', 'handle'], 5,
        [['B', 'KNEEL TO THE KING OF DUST.', 'pose'], [1, 'MAULER NOT KNEEL. MAULER SMASH.', 'cheer']],
        [[2, 'Five Keystones. One left.', 'cheer'], ['U', 'One left... and it is MINE. Come and get it.', 'cast']],
        { keystone: 5 }),
    ] },
  { id: 'c6', name: 'Chapter 6: The Last Keystone', blurb: 'THE UNMAKER has torn a rift in the world and hidden the last Keystone inside it. Everything here is coming apart.',
    levels: [
      L('c6l1', 'Unbuilt Streets', ['arclight', 'mauler', 'tempest'], 'rift', ['terminal', 'handle', 'rune'], 5,
        [[0, 'He\'s unbuilding Brickport\'s streets brick by brick.', 'raise'], [2, 'Then we build them back faster.', 'pose']],
        [[1, 'MAULER FIX STREET. WITH FISTS.', 'cheer']]),
      L('c6l2', 'Fracture Gardens', ['bramble', 'flare', 'blink'], 'rift', ['iceBlock', 'speedSwitch', 'terminal'], 6,
        [[0, 'Even the plants are falling apart. Let me help them grow back.', 'cast'], [2, 'Speed run! Go go go!', 'cheer']],
        [[1, 'The workshop is right ahead. I can feel the heat.', 'pose']]),
      L('c6l3', 'The Last Workshop', ['veil', 'jinx', 'bastion'], 'rift', ['terminal', 'rune', 'electric'], 6,
        [[0, 'His workshop. Every trap he ever made is in here.', 'block'], [2, 'Shields up.', 'raise']],
        [['U', 'Enough! Come to the heart of the rift. Let\'s finish this.', 'cast']]),
      B('c6boss', 'The Unmaker', ['arclight', 'mauler', 'tempest'], 'rift', 'unmakerBoss', ['electric', 'handle'], 7,
        [['B', 'Six Keystones. One world. And I am SO tired of fixing it.', 'cast'], [0, 'Then let us fix it for you.', 'raise'], [1, 'MAULER READY.', 'cheer']],
        [['B', 'No... I just wanted... a clean slate...', 'hurt'], [0, 'All six Keystones are safe. Brickport stays built!', 'cheer'], [2, 'Same time next week?', 'pose']],
        { keystone: 6, finale: true }),
    ] },
];
export const allLevels = () => CHAPTERS.flatMap(c => c.levels);
export const levelById = id => allLevels().find(l => l.id === id);
// a chapter opens when the previous chapter's boss is beaten
export const chapterUnlocked = (i, save) => i === 0 || !!save.completed[CHAPTERS[i - 1].levels[CHAPTERS[i - 1].levels.length - 1].id];
export const keystones = save => CHAPTERS.filter(c => save.completed[c.levels[c.levels.length - 1].id]).length;
