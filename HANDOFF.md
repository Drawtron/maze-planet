# Maze Planet handoff | 9.0B.13 physical craft, contact audit & GAME.md

`9.0B.13` is the current local build (`src/version.js`, `dist/index.html` = 931,017 bytes). Not yet published to Base44 (last published live build is `9.0B.12`).

## What shipped since 9.0B.1 (`9.0B.2` – `9.0B.13`)

- **Workflow & review docs:** Added [GAME.md](./GAME.md) (Five Lines That Matter, Two-Take divergence tests, Five Views visual audit, symptom diagnosis table) and [CORE-LOOP-REVIEW.md](./CORE-LOOP-REVIEW.md).
- **Camera & controls (`9.0B.2`, `9.0B.3`, `9.0B.9`):**
  - Full spherical Chase cam free-look (left-drag `360°` yaw + ground-skimming to overhead pitch, right/middle/Shift-drag screen-space framing pan, scroll zoom `2.0–14.0`, double-click reset).
  - Smart Autopilot (routes to nearest uncollected geode first, then flag, then stops on survey) + 1-tap mobile `Auto` toggle on `#bar` (`#bAutoBar`).
- **Physical Observatory Temple (`9.0B.4` – `9.0B.13`):**
  - Placed on the nearest **dead-end cell (`open.size === 1`)** sealed from normal walking (`src/temple.js`, `src/steering.js`) so back/side walls are impassable; players leave the path at the foot of the 6-step staircase to trigger a solemn alternating stair ascent → reverent stillness → hands-together prayer → ancient brass telescope eyepiece → planet map → calm descent.
- **Character, puddles & lighting (`9.0B.10` – `9.0B.13`):**
  - Visually separated warm sand-gold Route Memory (`src/memory.js`) from shimmering crystalline Geode Seepage (`src/seep.js`).
  - Upgraded to slender carved cane (`0.017` shaft), 3 long articulated fingers + thumb wrapping cleanly around the cane surface, and counter-phase staff-planting stride (`src/alien.js`, `src/crystal.js`).
  - Rebuilt puddles (`src/trail.js`) as `12×12` terrain-conforming grids computing real topographic depth (`waterLevel - terrainHeight`) with an organic rainwater shoreline, damp-earth capillary rim, and zero artificial neon outline.
  - Stopped staff light wall-bleeding (`src/graphics.js`, `src/daylight.js`, `src/crystal.js`) via `512×512` SpotLight shadows, `corridorClearance` ray-march clamping both `lamp.distance` and mist cone length, and tightened `staffBounce.distance` (`1.85`).

## Verification (`9.0B.13`)

- `npm run build` → `dist/index.html` (931,017 bytes).
- `npm run test:seeds` → 100 unique connected worlds, exact MP1 route fingerprint preserved.
- `node tests/contact-check.mjs` — PASSED:
  - `maxPalmToStaffDist: 0.0089` (< 9 mm hand-to-cane lock)
  - `staffTipClearanceRange: [-0.0447, 0.1202]`
  - `stairFootClearanceMin: { left: +0.0499, right: +0.0499 }` across all 180 frames of the 6-step climb (zero negative tread penetration)
  - `walkPastState: "idle"` (Take B walk-past verified)
  - Visually inspected `artifacts/contact-check/01-lowground-puddle.png`, `02-hand-cane-closeup.png`, `03-stairs-midclimb.png`.
- Regression suites (`PLAYWRIGHT_BROWSERS_PATH=qa-preview\browsers`): `trail.mjs`, `clues.mjs`, `observatory-9.0A.mjs`, `world2-9.0B.mjs`, `bloom-8.5.mjs` — all PASSED.

## Top 3 Remaining Defects (Fresh-Eyes Audit)

1. **Staff `SpotLight` shadow-pass GPU cost unmeasured on target desktop/mobile hardware:** `lamp.castShadow = true` (`512×512`) adds a second shadow render pass every frame; needs a real hardware median/p95 frame-time check (and optional disable on `basics.isMobile` if it spikes frame times).
2. **No explicit mobile/desktop `Ascend` threshold prompt at the Observatory stairs:** Leaving the path currently requires steering toward the stairs (`d.dot(faceDir) > 0.52`), which is easy with keyboard/mouse but can be finicky on a 4-way mobile touch D-pad.
3. **Observatory has no acoustic boundary ("hear the ceiling"):** Climbing into the enclosed stone dome still plays the same outdoor wind/ambience; hushing wind and adding a quiet resonant sanctuary reverb would complete the solemn transition.

---

## Previous handoff | 9.0B.1 curated World 2 & Core Loop pass

`9.0B.1` is the current local build (`src/version.js`). Milestones `8.1–9.0A` (mineral seepage clues, durable route memory, volcanic fronts, geode-scaled Ping + permanent first survey, double ripples / mist beam / wall occlusion, Bloom return-visit carryover, and Observatory) are all implemented in `src/`.

## What shipped in 9.0B.1

- **Curated World 2 (`Mist Veil`, `MP1-7A3E4C91`)** in `src/worlds.js`, `src/seep.js`, `src/observatory.js`, and `src/session.js`:
  - After surveying World 1, the Observatory star chart highlights **✦ Mist Veil** as an uncharted destination with a `"Chart Mist Veil"` call to action.
  - Mist Veil uses a distinct `vapour` clue rule: mineral seams stay faintly visible (persistent trace so nobody waits through a full cycle) and condense brightly (`1.45×` glow, lingering ~14 s) whenever a volcanic front passes.
- **Clue reach, Ping pacing & post-survey flow** in `src/seep.js`, `src/beacon.js`, `src/ledge.js`, `src/hud.js`, `src/steering.js`:
  - Extended mineral seepage reach from 2 to 3 open corridor edges (stopping at decision forks, zero wall leaks).
  - Added a 1.8 s Ping cooldown that resets immediately on geode collection.
  - Persisted World 1 pup reunion (`pupFound`) in `saves.js` and surfaced it in the Observatory; updated post-survey HUD and `#bObs.ready` glow to direct players cleanly into the Observatory or The Bloom instead of infinite bare flag counts.
- **Bloom meta connection & tier selection** in `src/saves.js`, `src/scoring.js`, `src/controls.js`, `src/observatory.js`, `src/page.html`:
  - Clearing Bloom tiers on any planet unlocks starting up to `maxClears + 1` (capped at 5) from Pause (`#bloomTier`) on any other planet.
  - Recorded per-tier personal bests (`player.tierBests`) alongside global `bestScore` and rendered magenta Bloom mastery arcs (1–5) on Observatory star nodes.
- **Core Loop Review** saved in `CORE-LOOP-REVIEW.md`.

## Verification (9.0B.1)

- `npm run build` → `dist/index.html` (914,382 bytes).
- `npm run test:seeds` → 100 unique connected worlds, exact MP1 route fingerprint preserved.
- Browser suites (with `PLAYWRIGHT_BROWSERS_PATH=qa-preview\browsers`):
  - `node tests/world2-9.0B.mjs` — PASSED (`peakCondensation: 1`, cross-planet Bloom Tier 3 launch, offline round-trip persistence).
  - `node tests/clues.mjs` — PASSED (all 3 seepage trails strictly along open corridors).
  - `node tests/survey-8.3.mjs` — PASSED.
  - `node tests/bloom-8.5.mjs` — PASSED.
  - `node tests/observatory-9.0A.mjs` — PASSED.
  - `node tests/saves.mjs` — PASSED.
- **Remaining open:** Live human desktop playtest of the full World 1 → Observatory → Mist Veil (World 2) handoff (`9.1` release candidate check).

---

## Previous handoff | 8.0A terrain playtest

8.0A is the local build. It varies cliff edges, corridor widths, rock sizes and ground shading. MP1 paths and Bloom shortcuts match the original seed fingerprint. Across 100 worlds, the terrain test found 81,035 clear open crossings and 66,185 raised closed dividers in both modes combined. All 41 browser checks passed. The offline bundle is 889350 bytes. SHA-256 c04c6570014ceee88a72e93472010c78d8a56ad63e5a4f655c8fd81a4f607ef9.

Review the matched orbit, chase and planet views using Maze-Planet-8.0A-Comparison.html. The comparison uses the two-geode Cinder Crown save. Some long straight corridors are still visible. Footprint art and pool shapes remain deferred.

## Previous handoff | 7.9C


Work in the root source. The user reported publishing 7.9B. 7.9C is local only. Do not assume the hosted version matches this integration. Keep the 7.8E and 7.9B archives for rollback. Earlier snapshots below are historical.

The 7.9B source archive contained the same dist/index.html as the standalone 7.9B file. This integration retains its opening pass, cliff rescue, dog, traveller scale, wooden staff, terrain, gait, footprints and audio mix. It carries forward the 7.8E pitch-dependent crystal lights, two-pool demo and related tests. Both sets of staff checks are in tests/staff.mjs.

For a fresh game, follow the opening maze using arrows or WASD, then hold forward on the ridge. The shortest path takes 17 steps before the ridge. The rescue takes 9.6 seconds. See README.md for replay and controls. To test replies, use MP1-FB46C2A7, return to the stone and cross two pools in both directions, pausing after each pair.

Next, review the integrated playtest with Ryan. He deferred fine artwork on the footprints and straight pool edges. Keep one playable change at a time. No public deployment requested.

Verified 7.9C with 41 browser checks, 100 seed fixtures, gait, heel, prints, first-path, size, staff, path, trail and music --pools. The offline release is 888877 bytes. SHA-256 f35b08d074518ef74faec7719cbf59a18c57cccbb5aeb694c3eced0f242f337f. Physical phone review remains open.

## Historical 7.8E notes

Ryan found the 7.8D staff response unclear and requested synchronized light. The 7.8E local candidate brings the existing reed forward and suppresses path echoes during answers. Scheduled notes now keep their own light cues. Higher notes send wider, warmer rings from the held crystal. Reduced motion omits rings. Walking cancels an exploration answer and its lights. The pre-pickup call retains a subtle glow.

Use Maze-Planet-7.8E.html and Maze-Planet-7.8E-Two-Pools.wav. Compare with Maze-Planet-Two-Pools.wav from 7.8D. The new demo uses node tests/music.mjs --pools. The private and public deployments were left untouched. Next decision is Ryan's listening and visual review on headphones and a phone. Keep 7.9 on hold.

Verified locally with 41 browser checks, 100 seeds, staff and path suites, the two-pool audio render and bidirectional browser walk. Release SHA-256 cc963f1e8e1c265e62d5182f09b454c6b3a7357e912c5f5f0c778caaf94bffe4.

## Previous handoff and rollback reference (7.8D)

You are continuing Ryan's existing game in `C:\Winlove-Projects\Maze-Planet`. Work in this folder. Read this file, [DEVELOPMENT-ROADMAP.md](./DEVELOPMENT-ROADMAP.md) and the relevant sections of `README.md`, then inspect the source before editing. Ryan works with multiple assistants. Check for newer work before assuming this snapshot is current. Take one development step at a time and wait for feedback. Ryan is reviewing the proposed roadmap. The game remains at 7.8D. No subsequent implementation is approved yet. Display plans in chat for review. Do not send them to a physical printer.

The game is an original Three.js planetary maze with procedural music. The design test is whether a player can make music through ordinary play, even without opening an instrument panel. Preserve the lightweight offline release and the modular source.

## Release boundary

- **Working source** lives in `src/`, with tests in `tests/`. Node 24.13.1, Three.js r170, esbuild and Playwright Core are installed. The project root has no Git history. Preserve unsnapshotted edits before replacing anything.
- **Known good 7.8D** is `Maze-Planet-7.8D-Source.zip` and `Maze-Planet-7.8D.html`. The source archive contains the game, tests, build tooling and dist. Keep the separate Base44 configuration and preview checkout in place. Earlier releases are rollback material.
- **Verified at handoff** by compiling in memory. Source reproduces `dist/index.html` byte for byte. The release, versioned HTML and local preview copy match the recorded test SHA-256 `61e788e50c4316cc163a492568860dab6517739f2bf3b96aa12f4898b1e8ef37`. Size is 871,854 bytes.
- [Private 7.8D preview](https://maze-planet-preview.seathtron.chatgpt.site/#MP1-FB46C2A7) was deployed successfully. [Temporary intro replay](https://maze-planet-preview.seathtron.chatgpt.site/?intro=1#MP1-FB46C2A7) ignores existing progress and does not save. Remove the query to return to normal play.
- **Public Base44** was last reported published by Ryan after 7.8C. No confirmation of 7.8D public deployment. Do not assume the public version or publish publicly without his direction.

## What the player experiences

- The scattered alien is the Fool. The staff is patient, kind and wise. Keep the sci-fi identity and subtle Rider-Waite references. The first planet uses a warmer Fool-inspired palette. Keep the introduction unusually muted, almost boring. A single faint note guides the player.
- Hold forward for a guided two-edge walk of about 3.4 seconds on a separate foggy ridge. The staff recoils, then catches the alien. The six-legged dog goes over the edge. It can be found later on the first planet by following its collar. The reveal restores colour, musical layers and camera options. Keep this discovery short. Free steering in the opening previously caused an endless loop on `MP1-00001D4D`.
- Exploration and **The Bloom** share the planet. The Resonance Stone handles the transition. Preserve Exploration progress while playing The Bloom. Geodes light sockets on the staff, strengthen the beam and affect movement. The crystal replaces the flashlight. The staff unlocks the wider view.
- Each MP1 seed fixes the geography and musical identity. Save state belongs to the browser origin. A planet code shares geography only. Pause > Planet code · Saves allows export, import and replay. Keep old saves readable and MP1 routes stable. A topology change needs its own generator version.

## Audio through 7.8D

- **7.8A** makes Auto follow wall enclosure, brine mist and volcano heat. The rack includes drive, sweep, echo, loop and plate. Orbit, Dub, Drift, Dry and manual controls remain available. The planet-wide volcanic fog idea is still open. The current basin influence is local.
- **7.8B** restored the cliff, dog, guiding tone and reliable pickup after external edits. Kept the staff reaction, awakening, camera and shared enemy geometry improvements.
- **7.8C** keeps the immediate soft brush snare. In Auto during Exploration, sustained dry steps add pitched wood percussion from the third regular contact. The response follows stride timing. Water resets it. The planet tempo stays fixed.
- **7.8D** replaces the old delayed contrary-motion response. Recent pool and gold-tipped formation contacts supply up to four notes within two bars. Stop within four beats of the last note after playing at least two different pitches. After roughly a beat, the staff repeats their order an octave up with gaps of one to three eighth notes and settles on the tonic. Moving again interrupts it. Ping, pause, mute, mode changes and planet changes clear the phrase. There is no persistent musical history. The existing path echoes are separate.
- Listen to `Maze-Planet-Staff-Memory.wav` in the root. It is a scripted 24-second engine render. Forward and reverse replies start near 3.5 and 14.7 seconds. For a live check use `MP1-FB46C2A7`, return to the stone, cross the first two pools and stop. Leave Undersong above zero.
- The [ambient](https://charlesvestal.github.io/fm1-amb/emu/) and [dub](https://sbegueria.github.io/fm1-dub/emu/) synth references inspired the approach. This is a custom Web Audio implementation. Avoid claiming that firmware runs in the game.

## Where to make changes

| Concern | Files under src |
|---|---|
| Boot, shared state, mode transitions, movement | main.js, session.js, loop.js, steering.js, controls.js |
| Cliff, dog, staff, body and camera | ledge.js, pup.js, crystal.js, alien.js, view.js |
| Seed, maze, appearance, ground and sky | seed.js, planet.js, landscape.js, traveller.js, tracks.js, atmosphere.js, daylight.js, eruption.js |
| Goals, stone and Bloom | stone.js, gems.js, beacon.js, pursuit.js, dust.js, scoring.js |
| Audio clock, voices, FX and geography | sound.js, music.js, instruments.js, effects.js, acoustics.js, dub.js |
| Musical movement and replies | trail.js, stride.js, undersong.js, staff.js |
| Interface and persistence | page.html, game.css, hud.js, saves.js |

For staff behaviour, follow movement from loop.js through AudioEngine.motion and terrain hits from trail.js through playTerrain. undersong.js schedules the reply and glow. staff.js holds the short phrase. crystal.js displays it. Keep scheduling on the existing audio clock. Protect mute, pause, wet steps, mode changes and the 24-voice limit.

## Build and verification

Run PowerShell from the project root. This first check does not overwrite the release.

```powershell
Set-Location 'C:\Winlove-Projects\Maze-Planet'
$env:PLAYWRIGHT_BROWSERS_PATH = (Resolve-Path 'qa-preview\browsers').Path
Get-FileHash dist/index.html
node --input-type=module -e "import {compile} from './build.mjs';import fs from 'node:fs';console.log('matches release',await compile()===fs.readFileSync('dist/index.html','utf8'))" verify
```

For a fresh dependency installation use `npm ci`. If browser binaries are missing, follow README's Chromium install instructions using the same browser path. Build with `npm run build`. Edit source, never the generated bundle. The single HTML embeds the renderer, assets, styles, fonts and licences. Use a browser with WebGL 2. Chat file previews have previously shown only the controls.

```powershell
npm test
node -e "const r=require('./artifacts/gpu-results.json');console.log(r.digest,r.checks.length,r.checks.filter(c=>!c.pass),r.errors)"
node tests/staff.mjs
node tests/path.mjs
node tests/trail.mjs
node tests/music.mjs --staff
```

The 7.8D run passed 100 seed fixtures, 41 browser checks, staff timing across 100 planets, path echoes, a simulated touch walk and the scripted audio render. These are recorded results. Only the source comparison and saved results were checked again for this handoff. The final test regenerates the WAV. The benchmark replaces screenshots and metrics in artifacts. Run browser suites sequentially to avoid competing for the GPU. A simulated phone cannot establish real handset performance or how the mix sounds on speakers.

Additional targeted checks in tests include discovery.mjs, reunion.mjs, saves.mjs, mobile.mjs, traveller.mjs, stride.mjs, stride-play.mjs, steps.mjs, acoustics.mjs and effects.mjs. npm test does not run these automatically.

## Release workflow

1. Keep the working source in the root. After testing, compare the release hash with the benchmark digest. Make a new versioned HTML and source ZIP containing src, tests, build.mjs, package.json, package-lock.json, README.md and dist. Exclude credentials, browser binaries, private-preview and node_modules.
2. The existing private Sites project is `appgprj_6b1ef2ef3e1c8191a588817088628958`. Use its current Sites workflow to open the existing checkout before copying the verified HTML into `private-preview/dist/index.html`. Preserve private visibility. The last 7.8D preview commit was `009254374e9b1e19097ca448a15b7d08fea22764`. This checkout only serves the preview.
3. Ryan normally publishes the public build himself from PowerShell. The configured Base44 site-only command is `npx base44 site deploy -y --no-build`. Check the linked target first. DEPLOY.md predates the local build system. Skip its instruction to replace dist with a downloaded preview.

## Remaining build | proposed, awaiting review

[DEVELOPMENT-ROADMAP.md](./DEVELOPMENT-ROADMAP.md) is the full plan. It includes the player journey, scope, dependencies and acceptance checks. Use the latest feedback from Ryan over this snapshot. These are proposed internal milestones leading to the first public 1.0 release.

- 7.8E — Can players hear their own phrase?
- 7.9 — Feet, terrain and the traveller
- 8.0 — Soften the grid before changing it
- 8.1 — Fog, memory and volcanic weather
- 8.2 — Three geodes and a completed survey
- 8.3 — Make The Bloom worth replaying
- 9.0 — Observatory and two distinct worlds
- 9.1 — Prove the release candidate
- 1.0 release — Publish and protect progress

### What to do next

If asked to continue with the proposed first step, test the existing mix before changing it. On MP1-FB46C2A7, walk from the Resonance Stone through two pools. Stop, listen and reverse the route. Compare the staff reed with the separate path echoes. Ask Ryan about headphones and phone speaker clarity. Automated pitch tests do not establish that the player hears the relationship. If the phrase is distinct, skip the mix change. Otherwise compare a version that briefly lowers competing echoes during the reply. Keep 7.8D available for comparison.

### Decisions to preserve

- Proposed finish for the first release is a complete two-world journey. Survey by reaching the flag with three geodes, hear the world motif at the observatory, travel and return. Bloom stays optional. The survey toast already exists. A permanent completion record and the observatory do not.
- Prototype temporary fog over faint route memory before committing to a visibility model. Try visual changes before touching MP1 topology. Scope the real stellar anchor with Ryan and verify the science before writing astronomy content.
- Persistent body changes, shoulder companions, multiplayer and creator tools are parked. Do not implement them as incidental additions.
- After a milestone, record what actually shipped, evidence, remaining questions and private versus public deployment here. Keep the roadmap status in sync and include both Markdown files in the next source archive.
