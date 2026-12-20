# BRICK LEGION

A 3D brick-built superhero action game for the browser. Smash everything into studs, collect pips, swap between a squad of three heroes, solve tag puzzles, take down GEARJAW, and fight friends in crumbling versus arenas.

**Play:** https://rgallaghertt.github.io/vector-game/brick-legion/

## Controls
| | Player 1 (keyboard) | Player 2 (keyboard) | Gamepad |
|---|---|---|---|
| Move | WASD | Arrows | Left stick |
| Camera | Right-drag mouse | — | Right stick |
| Jump (double-jump for agile heroes) | Space | Numpad 0 | A |
| Light combo / heavy | J / K | Numpad 1 / 2 | X / B |
| Powers | U / I | Numpad 4 / 5 | LB / RB |
| Travel power (fly, swing, speed…) | L or Shift | Numpad 3 | LT |
| Interact / build (hold) | F | Numpad 6 | X (hold) |
| Swap hero | Q / E | Numpad 7 / 9 | Y, D-pad |
| Team-Up Ultimate (meter full, partner near) | T | Numpad 8 | RT |
| Pause | Esc | — | Start |

Player 2 drops in any time with **P** (or Numpad Enter / Start on pad 2). Split-screen opens when you drift apart and merges when you regroup. Touch controls appear automatically on phones and tablets.

## What's in it
- **18 heroes**, each with a light combo, a heavy, two powers and a travel power, plus **Create-a-Hero**.
- **14 ability tags** (STRENGTH, TECH, MAGIC, SPEED, SIZE, FIRE, ICE, STEALTH, PRECISION, PHASE, NATURE, GRAPPLE, FLIGHT, SHIELD) that open matching gates.
- **15 Team-Up Ultimates** for specific pairs, plus a chaos team-up and a generic nova.
- **Brickport hub:** 6 blocks, traffic and townsfolk, 3 races, 6 side missions, 20+ Gold Bricks, a hero shop, red-brick cheats, Create-a-Hero station.
- **Six chapters, 24 levels:** Chapter 1 (Harbour Havoc, Rooftop Run, The Lab, GEARJAW) plus Chapters 2–6 across glaciers, jungle, sky, desert and the rift, each with three levels and a titan boss, ending with THE UNMAKER. Every level has 10 mini-kits, a True Hero pip target and Free Play.
- **Brickport City:** five districts, landmarks, traffic, races and missions, and a city map (M) with fast travel.
- **Mouse-look:** click to let the mouse steer the camera; Esc releases it.
- **Arena Versus:** 1v1 or 2v2, local players and CPU (easy/medium/hard), best of three, ring-outs, 3 crumbling arenas.
- Settings: Low/Med/High quality, volumes, screen-shake toggle, subtitle size, colour-blind-safe UI, tilt-shift.

## Run locally
No build step. Serve the folder with any static server:
```
npx http-server . -p 8080 -c-1
```

## Tests
```
npm i
npx playwright test     # boot, full mode flow, menus, heavy-destruction fps
sh tests/banned.sh      # must print nothing
```

All art and audio are procedural. Everything here is original.
