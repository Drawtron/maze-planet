# Maze Planet | Development roadmap v2

15 December 2026 · Desktop-first adventure · From local build 8.0A to release 1.0

The player learns to read a planet, plays its landscape and brings its song home. A satisfying discovery happens twice. First the player finds something unexpected. Later they recognize the signs and go looking for it on purpose.

Ryan has chosen desktop as the primary experience. The sequence, example clues and performance targets below are proposed design decisions. This plan supersedes the 7.8D roadmap and the planning sections bundled with 8.0A. Milestone numbers describe work ahead. They do not indicate published builds.

## What the player experiences

On a muted ridge, an impulsive traveller follows a faint note. The staff catches the traveller at the cliff. The dog falls out of sight. As colour and music return, the player discovers that the ground can be played and that the patient staff remembers a phrase. A familiar collar sound gives them a personal reason to leave the obvious route.

At a fork, a mineral stain runs down one bank into a pool. The staff answers the water. Following the stain upstream leads to a geode. Much later, the player recognizes the same trace through a break in the fog and turns before the staff speaks. That second turn is the design target.

Three geodes and a visit to the flag finish the survey. Back at the observatory the player can hear the world again, choose a second planet and eventually return to familiar ground. The Bloom offers a faster way to play a place they already know.

## Scope and starting evidence

| Area | What carries forward | What remains open |
| :--- | :--- | :--- |
| World | MP1 geography, shared Exploration and Bloom routes, seeded music, single offline HTML | Long straight runs still show the grid. Check whether they actually spoil navigation. |
| Character | Steerable approach, ridge rescue, six-legged dog and reunion, wooden staff, subtle Fool imagery | Review turns, stops, dog continuity and framing with a controller. |
| Sound and contact | 7.9C combined the stronger staff reply and pitch-driven crystal lights with alternating gait, surface sounds and 48 reusable prints | Confirm that listeners recognize their phrase. Print silhouette and flat pool edges remain art issues. |
| Progress | Geodes already change movement and light. A qualifying flag triggers a chime and survey message. | A permanent first survey, its musical reward, observatory and two-world journey remain to build. |
| Technology | Three.js r170, WebGLRenderer, Web Audio, keyboard, pointer, gamepad and touch paths, Playwright tests | Establish real desktop performance and repeatable event timing before choosing expensive effects. |

The inspected 8.0A archive contains an 889,350-byte offline build. Its SHA-256 matches the archived handoff. That handoff reports 41 passing browser checks and terrain checks across 100 worlds. Those are historical results. No gameplay or performance tests were rerun for this plan. Ryan reported publishing 7.9B. Verify the live version independently before deployment.

## Release decisions

- **Desktop leads.** Design camera, controls, sound and density around keyboard and mouse, gamepad and headphones. Keep speakers, mute and reduced motion usable. Preserve touch where practical. A phone playthrough and visual parity are no longer release conditions.
- **One complete adventure comes first.** Finish one world through its musical resolution before producing the second. Keep the dog findable after a survey and The Bloom optional. No arcade win or precision listening test gates travel.
- **Keep player history intact.** MP1 codes reproduce geography. Saves carry personal progress. Preserve both, along with the offline build, modular source and export/import. Any incompatible maze topology needs a separate generator version.
- **Spend detail where it changes a decision.** A clue must survive lower graphics settings and mute. Reflections, particles and additional lighting can scale independently. Preserve the stylized alien world.
- **Work one playable change at a time.** Review it, keep or revert it, then move on. Record what shipped, what was observed and what remains uncertain in the handoff. Include this plan as `DEVELOPMENT-ROADMAP.md` in the next working source snapshot.

## I · Prove a discovery on the existing planet

### 8.0B · Establish the desktop reference walk — next

Open the 8.0A comparison at the two-geode Cinder Crown save, `MP1-FB46C2A7`. Compare 7.9C and 8.0A from chase, planet and orbit. Start in chase. Before moving, mark the openings that look passable. Walk them, turn back and check whether the same landmarks make sense from the other side. Use the high views last so they cannot give away the route.

Run the stone-to-two-pools phrase in both directions. Stop, listen, move to interrupt the reply and repeat muted. Check the crystal, foot contact and dog on turns. Repeat with keyboard and mouse and a physical gamepad where available. Record missed turns, camera obstructions and any control that forces a device switch.

**Deliverable** — A marked comparison, a short walk recording and a keep/change decision for terrain. Record machine, browser, resolution, frame times and audio interruptions on the same route. If the grid is visible but the turns read well, proceed. Fix misleading geometry before adding fog. Leave cosmetic footprints and hex experiments parked.

### 8.0C · Make that walk repeatable

Extend `tests/terrain-views.mjs` and the existing benchmark. Start with the supplied save, fixed camera poses and timestamped control inputs. Capture the fork, a pool contact, the staff reply, a reverse turn and the same scene from above. Keep a fresh-opening fixture separate.

The live loop uses variable frame deltas. Eruptions and mist use unseeded randomness. Add a test clock and independent repeatable random streams for the events under inspection. Keep the MP1 generator untouched. Compare audio event times against the existing audio clock. Never drive live music from captured video frames.

**Pass** — Two runs on the same setup produce the same route, event order and staff notes. Identify expected pixel variation before flagging visual differences. A pause, dropped frame or resumed tab cannot trigger a burst of overdue cues. Stop here once the test walk works. A player-facing replay editor can wait.

### 8.1 · Build one fork worth investigating

Place a short mineral trail near an existing geode on a curated route. Work backward from the deposit so the stain follows plausible drainage and stays on a reachable side of the wall. Use a second location with the same relationship and different framing. Let the player pass both without penalty. Keep the existing staff response as confirmation.

Compare a plain route with the clue-bearing version before introducing weather. Observe a fresh player without explaining the stain. Ask what made them choose the second turn. Check the reverse approach, muted play and reduced detail. If the clue reads as decoration, change its placement or contrast before adding instructions.

**Pass** — A player predicts where to investigate at the second site and can explain why. The clue never points through an impassable divider. Record misses as well as successes. Only then generalize placement across seeds.

## II · Give the world memory

### 8.2 · Fog, route memory and volcanic weather

Compare short constant vision against clear nearby ground, faint traces of travelled paths and returning distant mist. The staff unlocks a wider view of known routes and landmarks. Keep unvisited pickups hidden. Store route memory per world, with safe defaults for older saves. Keep temporary footprints separate from durable knowledge.

Then introduce one volcanic event. A distant flash, delayed rumble, moving fog front and staff response share an origin and start time. Derive arrival from distance over the sphere. Let the front pass and visibility recover. Provide visual equivalents for sound and reduced-motion alternatives to shake. Protect the cliff, reunion and Bloom danger cues.

**Pass** — Players can retrace a route after a front without seeing the whole solution from orbit. Near and far observations show a consistent order of arrival. Pause and travel clear obsolete effects. If weather hides every useful clue, shorten or thin the front.

### 8.3 · Let the staff teach, then finish the survey

Test one addition at a time on Ping. First try a local resonance response, then a brief opening in the mist, then a sustained bearing toward the flag. Keep light, camera access and existing movement benefits. Cut any ability that solves a junction automatically or makes the environment redundant.

Record completion once per world when the player reaches a flag in Exploration holding all three geodes. Resolve the planet motif and echo a recognizable phrase if one is available. Supply a musical fallback for silent or sparse play and a visible completion state. Save the completion and reward together. Earlier flags alone cannot prove the order of events.

**Pass** — Test zero, two and three geodes, a flag reached too early, a legacy three-geode save, repeat flags, reload, export/import and a Bloom detour. An older qualified player completes at the next flag. No duplicate unlock, lost geode or mandatory dog rescue. A fresh player can finish this first world without coaching.

## III · Deepen the places that matter

### 8.4 · A wet corridor, a living light and a sound around a corner

Use the proven fork as the rendering test scene. Capture a baseline and introduce each effect separately.

| Pass | What the player should notice | Failure to catch |
| :--- | :--- | :--- |
| Ground and water | Irregular shorelines follow low ground. A footfall produces one sound, depression and ripple. Wet surfaces sharpen reflections at a grazing angle. | Floating prints, straight cutoffs, duplicate splashes or a reflection sliding across curved terrain |
| Staff and stone | A note lights the crystal and nearby stone together. Coloured spill fades around the bank. Mist reveals the beam without hiding the clue. | Light through walls, fog washing out colour, mismatched audio and glow |
| Listening around corners | The collar and landscape change with enclosure. A reachable opening helps locate the source. | A louder cue leads into a solid wall, or footsteps mask the reply |
| Character and camera | The traveller plants a foot on a turn. The dog follows a continuous path. A foreground bank frames the next landmark. | Sliding, checkpoint jumps, camera clipping or a reveal that works from only one angle |

Start with local water patches and inexpensive light approximations. Compare a mirrored view only on a sufficiently flat visible pool. Reserve baked lighting for stable geometry and lighting. Keep changing weather, staff and moving characters responsive. Try Blender-generated geometry only for a specific silhouette that fails close review.

**Pass** — Repeat the walk forward, backward and muted. Keep improvements that read in motion within the desktop budget. If a costly effect fails, preserve the clue with the simpler treatment and continue.

### 8.5 · The Bloom as a return visit

At the Resonance Stone, carry the planet motif into a rhythmic pickup. Test entry, enemy wakeups, power expiry, the first three clears, loss, quick retry, personal best and exit. Let route knowledge earned in Exploration help the player anticipate turns. Restore the exploration mix and state cleanly.

**Pass** — A player can leave and resume the adventure with staff, survey, geodes, dog state and route memory intact. A player who never enters The Bloom can reach every adventure destination.

## IV · Bring the song home

### 9.0A · Observatory and first return

Unlock a small observatory on the first completed survey. Let the player replay the planet motif, inspect its code, recognize completion visually and return to the same world. Store enough musical information to reproduce the reward after reload. Keep a simple path back to the dog and unfinished discoveries.

**Pass** — Leave, close the browser, resume offline and return. The player recognizes their world by ear or by sight. The survey survives export and import.

### 9.0B · A second world that changes a choice

Choose a second curated `MP1` seed. Change how a familiar rule is read. For example, on the first world a wet seam leads uphill to a crystal. On the second, volcanic mist briefly condenses along the same mineral, making timing useful. Provide a persistent trace so nobody has to wait through a full cycle. Give the world its own palette, instruments and weather.

Keep world definitions in data. If the chart uses a real stellar anchor, choose it with Ryan and verify catalogue ID, epoch, coordinates and distance before writing the label. Distinguish invented planets and orbits clearly.

**Pass** — Complete an offline round trip. Each world retains its own progress and musical identity. The player can describe a different decision they made on the second planet. A palette swap alone fails this test.

### 9.1 · Desktop release candidate

Run the complete journey twice, once fresh and once from a legacy save. Cover keyboard and mouse, real gamepad including disconnect, headphones, speakers, mute, reduced motion, focus loss, offline launch, interrupted saves, repeated travel and Bloom restarts. Run `npm test` plus targeted discovery, reunion, terrain, gait, prints, staff, music, saves and acoustics checks. Report skipped tests explicitly.

**Proposed performance target** — Aim for 60 fps at 1920 × 1080 on a named reference desktop chosen in 8.0B. Compare median and 95th-percentile frame times, long stalls, memory growth, draw calls, bundle size and audio dropouts on the same hardware. A 60 fps frame has about 16.7 ms. Record a lower-powered desktop separately. Smoke-test touch when available. Phone performance does not veto desktop release.

**Pass** — An uncoached player can finish the round trip, explain one discovery and recover their save. Block release for lost progress, inaccessible required cues, broken controls or repeatable stalls that disrupt play. Document remaining cosmetic issues.

### 1.0 · Publish and preserve the journey

Package the verified offline HTML, modular source, tests, current handoff and roadmap, checksums, release notes and prior rollback build. Verify a private preview first. Ryan controls public deployment. Check the actual public version and save continuity on its own origin. Rehearse recovery with an exported save before changing the live build.

## Technical decisions that can wait

| Question | Trigger for revisiting it |
| :--- | :--- |
| WebGPU and TSL | If a measured bottleneck limits a useful effect, compare one isolated prototype against the same WebGL walk. Include startup, frame timing, visual benefit, fallback and maintenance cost. Keep the current renderer unless the gain justifies migration. |
| Hex topology | Only if players still misread turns after terrain and camera work. Test a separate generator against seams, controller turns and Bloom shortcuts. Preserve MP1. |
| Offline 4K capture | Once repeatable walks work, render a separate trailer pass with synchronized audio. Offline footage cannot establish live performance. |
| Larger simulations and new systems | Defer full fluid simulation, global illumination bakes across planets, dense flocking, body modifications, shoulder companions, multiplayer, creator tools and storefront packaging until the two-world adventure works. |

## Evidence for the next handoff

For each playable change, keep the build ID, seed, starting save, camera, input sequence, hardware, before/after capture and the player’s explanation of their choice. Separate automated results from human judgement. A passing pitch test cannot establish that someone recognized the staff’s answer. A beautiful screenshot cannot establish that someone saw a way through.
