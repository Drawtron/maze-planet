# GAME.md — Maze Planet Working Brief

*Adapted for Maze Planet (`Three.js r170` + custom `Web Audio` + single-file offline `dist/index.html`, \$0 procedural generation).*

---

## The Five Lines That Matter

1. **Fantasy:** Wander a living musical planet, read its terrain like a map, and bring its song home.
2. **Decision:** Which corridor fork to trust (mineral seepage, condensing vapour, audio cues), and whether to survey deeper, enter The Bloom, or chart a new world.
3. **Signal:** Warm-gold walked Route Memory vs. shimmering crystalline Geode Seepage / condensing vapour, octave-up staff replies, and glowing Observatory lanterns.
4. **Recovery:** Instant `To stone` recall, calm 7-step temple descent, quick Bloom retry, and offline IndexedDB + JSON save recovery.
5. **Proof:** Two takes from the same seed and starting cell — **do the intended action**, then **deliberately walk past or do something else** — and verify the first frame where outcomes diverge.

---

## Core Boundaries

1. **Preserve the playable build & MP1 contract:** Never break `npm run test:seeds` (100 connected worlds, exact MP1 route fingerprint) or existing v1 save compatibility. Keep `dist/index.html` 100% offline with zero network dependencies.
2. **\$0 generation by default:** All meshes, shaders, textures, and audio are procedural in `src/`. Never incur external API spend or upload private project files without explicit approval.
3. **No unrequested public deploys:** Build and verify locally first; only run `npx base44 site deploy -y --no-build` when explicitly asked.
4. **Stop after two same-mode failures:** If a fix fails the same way twice, stop patching symptoms and isolate the smallest broken root cause (e.g., check `gait.js` ground projection before adding height offsets).

---

## Two-Take Divergence & Five-View Verification

Passing state assertions (`geodes === 3`, `allOpen === true`) does **not** prove a scene looks or feels right. Before shipping any camera, movement, clue, or landmark change, verify:

### The Two-Take Test (Same Seed, Same Start, Normal Controls)
| System | Take A (Intended) | Take B (Walk Past / Mistake) | Reject If… |
| :--- | :--- | :--- | :--- |
| **Clue Forks (World 1 & 2)** | Spot seepage/vapour at fork, turn in, collect geode. | Walk past the fork without turning. | Clue leaks through a wall, blends into Route Memory, or fails when muted. |
| **Pools & Staff Reply** | Cross 2 differently pitched pools, pause 1 beat → staff answers an octave up. | Keep walking past the 2nd pool → reply cleanly interrupts. | Stale crystal light stays lit, echoes drown the reed, or audio clips. |
| **The Bloom Chase** | Queue a turn before an intersection, chain dust, chomp frightened alien. | Miss a turn / take a hit / retry. | Turn queue drops at cube-sphere seam, lives don't reset, or Exploration state is lost. |
| **Observatory Temple** | Leave path at foot of stairs → climb 7 steps → prayer → telescope → descend. | Walk straight past the stairs along the corridor. | Pillar blocks view, rider clips/yanks underground, or temple steals camera on walk-past. |
| **Cold Offline Launch** | Open `dist/index.html` offline, reload, export/import save. | Deny storage or load legacy v1 save. | Missing fonts/assets, blank canvas, or lost progress. |

### The Five Views (For Any Visual or Camera Change)
Capture and inspect from the **actual player camera** (not an orbit debug angle):
1. **Decision distance** — where the player decides whether to turn or climb.
2. **Point of contact** — feet on treads/pools, hands in prayer, eyestalks at eyepiece.
3. **180° reverse view** — walking back out of the dead end or descending the stairs.
4. **Worst-case angle** — camera tight against a corridor wall, low pitch, or near a seam.
5. **Continuous gameplay speed** — including one deliberate mistake and recovery.

---

## Diagnose by Symptom (Maze Planet)

| Symptom | First Place to Inspect | Cheap Local Fix to Try First |
| :--- | :--- | :--- |
| **Character sinks/disappears into a structure** | `src/gait.js` (`landscape.groundPoint` subtracting `baseHeight` from `hips.position.y`). | Bypass `gait.update` during custom surface/stair states (`temple.js`, `alien.js`). |
| **Ground lines look confusing / identical** | `src/memory.js` vs. `src/seep.js` hue, blending, and width. | Keep Route Memory warm-muted amber/gold (`NormalBlending`) and Geode Seepage bright crystalline veins with subtle shimmer. |
| **Player misses a fork or clue** | Chase cam framing, contrast at thumbnail size, muted play. | Increase silhouette/hue separation at the fork; remove competing glow; verify muted. |
| **Pillar or wall blocks the camera** | `src/view.js` camera angle vs. landmark geometry (`temple.js`, `shaders.fadeObstacles`). | Widen entrance archways beyond camera angle and keep `fadeObstacles` enabled. |
| **Scene feels flat even with audio on** | `src/acoustics.js`, `src/sound.js` — mute Undersong and walk between open ridge, canyon, basin, and dome. | Emphasize acoustic boundaries (wind hush, reverb shift, distinct surface footsteps). |
| **Average FPS looks fine, turns stutter** | `artifacts/gpu-results.json` — check **median, 95th-percentile frame times, and worst hitch** (`16.7ms` = 60 fps). | Profile one fixed route twice; disable one render/update group at a time. |
| **Autopilot loops endlessly** | `src/steering.js` (`autoTarget()`). | Route to uncollected geodes first, then flag, then stop cleanly once surveyed. |

---

## Verification & Handoff Checklist

Before ending any milestone or handoff:
- Run `npm run build` and `npm run test:seeds`.
- Run targeted Playwright suites sequentially with `$env:PLAYWRIGHT_BROWSERS_PATH='c:\Winlove-Projects\Maze-Planet\qa-preview\browsers'`.
- Record in `HANDOFF.md`: build version (`src/version.js`), exact commands run, pass/fail results, what still requires live human playtesting, and the single next highest-leverage change.
