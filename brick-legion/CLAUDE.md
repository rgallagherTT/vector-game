# CLAUDE.md — BRICK LEGION

A 3D brick-built superhero action game. Static files, native ES modules, Three.js r160 via importmap. No build step.

## Hard rules
1. **Original IP only.** Never use the name of the famous Danish toy-brick company, the big US comic publisher, its flagship hero team, or any of that publisher's character names — in code, UI, comments or assets. Never copy a real minifigure. Our figure: square head with ONE stud on top, hex chest, mitten hands, block legs. No famous colour schemes or props (red/blue web suit, red/gold armour, star shield, hammer). Currency is **pips**. Cosmic artifacts are **Keystones**.
2. **Feel beats features.** Every hit, smash and pickup gets sound + hit-pause + shake + scattering bricks + pips.
3. **Performance.** 60 fps at 1080p on an integrated-GPU laptop (Med quality), 30+ in split-screen. Instancing for bricks/pips/debris, pooled + fading debris, < 300 draw calls target.
4. **No build step to play.** Runs from GitHub Pages and as a single-origin artifact.
5. **Data-driven.** Heroes, powers, tags, enemies, levels, unlocks live in `src/data/*.js`.
6. **Don't stop to ask.** Decide, log it in `DECISIONS.md`, keep going.
7. **Commit at every milestone.** Never leave a broken commit. Never force-push over the `kinetic-base` tag.

## Definition of done
- `npx playwright test` passes (boot, no console errors, title → hub → level → versus, fps logged).
- The banned-word grep in `tests/banned.sh` prints nothing.
- Feedback is present in play.

## Layout
```
index.html            importmap + boot
src/main.js           mode state machine + frame loop + test hooks (window.BL)
src/engine/           core (G, bus, hitstop), renderer (quality, post), input, audio, physics, pools, fx
src/figures/          materials, procedural figure builder + animation rig
src/world/            kit (bricks, buildings, props, buildables, collectibles), gates (tag puzzles)
src/combat/           damage, projectiles, powers
src/heroes/           Character, Squad (+ team-ups)
src/enemies/          minion AI, GEARJAW boss
src/camera/           follow/orbit, fight pull-back, dynamic split-screen, cinematics
src/levels/           runner base, hub (Brickport), story (Chapter 1), versus
src/ui/               DOM UI: HUD, menus, shop, Create-a-Hero, results, touch
src/save/             versioned localStorage save
src/net/              online stub
src/data/             heroes, tags, teamups, enemies, levels, unlocks
```
