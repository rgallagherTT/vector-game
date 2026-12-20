# Architecture audit (M0) — what came over from KINETIC

| KINETIC system | Verdict | Where it went |
|---|---|---|
| Renderer setup, ACES tone mapping, PMREM room env, quality tiers | ADAPT | `src/engine/renderer.js` (Low/Med/High, tilt-shift pass added) |
| Bloom post | ADAPT | Selective-by-threshold bloom, power FX only |
| Screen shake, hit-stop, slow-mo | KEEP (pattern) | `src/engine/core.js`, `src/engine/fx.js` |
| Keyboard/gamepad mapping, P2 keys | ADAPT | `src/engine/input.js` (action map, 2 players, touch) |
| Procedural WebAudio sfx | ADAPT | `src/engine/audio.js` (+ brick clacks, pip tink chain, adaptive step-sequencer music) |
| Character controller | REWRITE | `src/heroes/character.js` (coyote, buffer, double jump, climbing, swing, flight) |
| Building collapse | ADAPT | Brick debris pool + breakable props in `src/world/kit.js` |
| GLB hero models | REMOVE | Replaced by the procedural brick figure (`src/figures/figure.js`) |
| Heat / police / news / wanted systems | REMOVE | Not in the brief's toy-box tone |
| Telekinesis power set | REMOVE | Replaced by data-driven powers (`src/combat/powers.js`) |
| Gang wars, factions, interiors, map | REMOVE | Hub is a compact 6-block city instead |
| Single 16k-line HTML file | REMOVE | Module graph under `src/` |

Baseline (headless SwiftShader software renderer, 960×540, Low): 9–13 fps in every mode, 213 draw calls on the title flyover, 180 in the hub, 105–120 in levels, 110 in versus. Software rendering only; real GPUs are an order of magnitude faster.
