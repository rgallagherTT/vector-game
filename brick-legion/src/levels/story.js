// Story level runner: fixed squad (or any squad in Free Play), objectives, cutscenes, mini-kits, True Hero, results.
import { THREE, G, V3, rnd, emit, on } from '../engine/core.js';
import { ring } from '../engine/fx.js';
import { Runner } from './runner.js';
import { minikit, goldBrick } from '../world/kit.js';
import { spawnEnemy } from '../enemies/ai.js';
import { setSky } from '../engine/renderer.js';
import { world } from '../engine/physics.js';
import { writeSave } from '../save/save.js';
import { RESCUE_UNLOCKS } from '../data/unlocks.js';
import { SCRIPTS } from './chapter1.js';
import { genScript } from './chapters.js';
import * as audio from '../engine/audio.js';

export class Story extends Runner {
  constructor(def, opts = {}) { super(opts); this.def = def; this.levelId = def.id; this.freeplay = !!opts.freeplay; this.squadIds = opts.squad || def.squad; }
  build() {
    this.begin(); const d = this.def; if (d.sky) setSky(d.sky[0], d.sky[1], 60, 200, 2.6, 1.1); world.groundY = 0; world.killY = -25;
    this.script = d.gen ? genScript(d) : SCRIPTS[d.script]; const info = this.script.build(this) || {};
    this.finishBuild();
    const start = info.start || V3(0, 0, 0);
    this.spawnSquad(this.squadIds, start, info.yaw ?? Math.PI);
    audio.music(d.music || 'level');
    const go = () => this.setObjectives(this.script.objectives(this));
    if (this.script.intro && !this.freeplay) this.playCutscene(this.script.intro(this), go); else go();
    emit('toast', { text: d.name, big: true, sub: this.freeplay ? 'Free Play' : 'Story' });
  }
  // helpers for scripts
  hero(i) { return this.squad.members[i] || this.squad.members[0]; }
  heroWith(id) { return this.squad.members.find(m => m.def.id === id) || this.squad.members[0]; }
  wave(list, center, spread = 6, o = {}) { const g = []; let k = 0; for (let i = 0; i < list.length; i += 2) for (let n = 0; n < list[i + 1]; n++) { const p = center.clone().add(V3(rnd(-spread, spread), 0, rnd(-spread, spread)));
      const e = spawnEnemy(list[i], p, o); this.enemies.push(e); g.push(e);
      if (!e.fly && !o.noDrop) { e.pos.y += 9 + k * 1.5; e.rig.root.position.copy(e.pos); e.stun = 0.9 + k * 0.15; ring(p, 0xc04aff, 1.4, 0.8 + k * 0.15, 1.3); k++; } } return g; }
  mk(i, x, y, z) { minikit(x, y, z, i); }
  update(dt) {
    this.updateWorld(dt); this.updateObjectives(dt);
    if (this.script.tick) this.script.tick(this, dt);
    const lp = this.levelPips, th = this.def.truehero; emit('truehero', { pips: lp, target: th });
  }
  complete() {
    if (this.done) return; this.done = true; const d = this.def;
    const finish = () => {
      const S = G.save; const first = !S.completed[d.id]; S.completed[d.id] = 1;
      const tru = this.levelPips >= d.truehero; const kits = (S.minikits[d.id] || []).length;
      const golds = [];
      const give = (id) => { if (!S.gold.includes(id)) { S.gold.push(id); golds.push(id); } };
      give(d.id + '_done'); if (tru) { S.truehero[d.id] = 1; give(d.id + '_true'); } if (kits >= 10) give(d.id + '_kits');
      for (const [hid, lv] of Object.entries(RESCUE_UNLOCKS)) if (lv === d.id && !S.unlocked.includes(hid)) { S.unlocked.push(hid); emit('unlock', hid); }
      writeSave(S); audio.gold();
      emit('results', { def: d, pips: this.levelPips, truehero: tru, kits, golds, first, freeplay: this.freeplay });
    };
    if (this.script.outro && !this.freeplay) this.playCutscene(this.script.outro(this), finish); else finish();
  }
}
