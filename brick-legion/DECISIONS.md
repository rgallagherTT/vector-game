# Decisions

| # | Decision | Why |
|---|---|---|
| 1 | Fresh modular codebase in `brick-legion/`; KINETIC (`/kinetic`) left untouched. Patterns were copied and adapted (renderer + ACES grade, shake/hit-stop, input mapping, procedural WebAudio) rather than splitting KINETIC's single 16k-line file. | KINETIC is a shipped game the owner wants kept; a clean module graph is faster to build on than surgery. |
| 2 | Tag `kinetic-base` created locally; pushing it returned HTTP 403 from the git proxy. | Proxy policy blocks tag pushes. Main-branch history still marks the base. |
| 3 | Custom AABB physics + spatial hash instead of Rapier. | No WASM fetch, tiny, deterministic enough for brick worlds of boxes. |
| 4 | All art and audio procedural (canvas textures, merged geometry, WebAudio synth + step sequencer). | No asset pipeline, no licensing risk, small download. |
| 5 | Bloom threshold 2.4 in linear HDR; only power FX/glows (colour × 3–5, toneMapped off) cross it. | Plastic must never glow; earlier 0.98 / 1.6 thresholds bloomed white plastic and pale ground. |
| 6 | GTAO (SSAO) only on High; Med = shadows + bloom; Low = no post. | GTAO is the most expensive pass on integrated GPUs. |
| 7 | Right mouse button is camera orbit only (no attack). | Avoids accidental heavies while looking around. |
| 8 | Save in `localStorage` behind try/catch, versioned (`SAVE_VERSION`) with `migrate()`; game runs fine if storage is blocked. | Works on Pages and in sandboxed artifacts. |
| 9 | Online multiplayer is a stub (`src/net/net.js`). Local split-screen co-op + versus ship. | Scope; the seam is defined. |
| 10 | Versus uses a 100-hp bar (`G.dmgScale = 9`) and knockback that grows as hp drops; ring-outs score. | Readable fights, platform-fighter tension. |
| 11 | Story squads are fixed per level; Free Play unlocks after the first clear and lets you pick any 3. | Classic structure; gates designed around the fixed squads. |
| 12 | Chapters 2–6 are listed as "coming soon" — Chapter 1 is fully built (3 levels + boss). | Brief scopes Chapter 1. |
| 13 | Test harness serves Three.js from a local copy (CDN blocked in CI sandbox) via Playwright routing. | Keeps the shipped importmap pointing at the CDN. |
