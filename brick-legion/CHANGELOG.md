# Changelog

## 1.2.0
- Boss fights can no longer stall: while a boss is shielded the objective arrow points at the nearest arena gate and says which hero opens it; if no gate is used for ~25 s the shield flickers off by itself. Bosses that fall off the arena climb back to the middle instead of vanishing. Titans stay inside the arena.
- Better fights: dodge roll (C / Numpad . / R3) with invulnerability frames and a "Perfect dodge!" stagger; minions take turns (max 2 winding up on one hero, the rest circle); every minion wind-up shows a red warning ring; light hits stagger troopers mid-swing.
- New minions: Brick Bomber (lobs TNT at a marked circle) and Rammer (telegraphed charge, gets dizzy if it hits a wall). Mixed into Chapters 2–6.
- Titans get dizzy after a charge: 2 s of double damage. Enemy waves drop in from above with landing rings.

## 1.1.0
- Story is complete: Chapters 2–6 (The Frozen, Jungle, Sky, Desert and Last Keystone), 15 new levels plus 5 titan bosses (FROSTBYTE, THORNMAW, SQUALLWING, DUSTKING, THE UNMAKER). Each level has 10 mini-kits, True Hero and Free Play.
- Data-driven level generator (`src/levels/chapters.js`) + themes (`src/data/themes.js`); titan boss brain (`src/enemies/titan.js`) with slam, volley, charge, gust, summon, teleport and unbuild moves and gate-dropped shield phases.
- Story menu: chapter list, chapters unlock after the previous boss, Keystone counter.
- Mouse-look camera with pointer lock (click to capture, Esc to release); mouse sensitivity + invert-Y settings; powers aim where the camera looks.
- Heroic hero proportions: V-taper chest, broader shoulders with deltoids, longer legs, heroic idle and run, capes on more heroes. Minions and citizens keep normal proportions.
- Brickport is about 4× bigger: 54 city blocks in five districts (core, skyline, suburbs, docklands, foundry), Brickport Spire, Big Wheel, Lighthouse, two traffic loops, more citizens, 5 more Gold Bricks.
- City map (M) with fast travel to every station, landmark and district.
- Fixes: the pause menu no longer pops up when the game itself releases the mouse; far stations and citizens are culled to keep draw calls down.

## 1.0.0
- M0: architecture audit of the earlier sandbox game; reusable parts identified.
- M1: modular ES-module engine (renderer, input, audio, physics, pools, fx).
- M2: toy-box rebrand; crime/heat systems removed.
- M3: procedural brick figure + accessories + animation rig; clearcoat plastic; studded merged bricks; bloom only on powers; ACES; tilt-shift; Low/Med/High.
- M4: pooled debris (600 cap), pips 10/100/1,000/10,000 with magnet, tink chain and combo multiplier; hit-pause, shake, knockback; enemies fall into bricks; heroes fall apart and rebuild; buildables; procedural sfx and adaptive music; coyote time, jump buffer, double jump; fight camera; team-up cinematics.
- M5: 18 data-driven heroes, squads of 3 with swapping, 15 team-ups + generic, Create-a-Hero.
- M6: Brickport hub with races, missions, gold bricks, shop, cheats, portals.
- M7: Chapter 1 with three levels and the GEARJAW boss; mini-kits, True Hero, Free Play, cutscenes.
- M8: Arena Versus (local + CPU), drop-in co-op with dynamic split-screen, online stub.
- M9: title flyover, settings, pause, versioned saves, touch controls, Playwright tests, docs.
