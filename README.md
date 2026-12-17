# Maze Planet - 8.0A - Terrain

Cliff edges and corridor widths vary with seeded rock formations. Mottled sediment blends into the paths and rock sizes vary across the ridges. The MP1 route graph and save format carry forward. See Maze-Planet-8.0A-Comparison.html for matching orbit, chase and planet views of Cinder Crown. Run node tests/terrain.mjs for crossing checks in Exploration and The Bloom.

After pickup the traveller runs with alternating world-space foot anchors. Each 0.80-unit stride includes 0.216 units of planted support followed by a short airborne interval. The pelvis loads the supporting leg, and the chest counters the hip rotation and banks into turns. Ordinary stops blend to rest in 160 ms. Pool contacts override the landing and keep their original musical note. The cliff and celebration poses use the earlier animation.

Run node tests/gait.mjs for step placement, sound timing, splash and reset checks. Run node tests/gait-browser.mjs with Chromium installed to capture 72 frames on a level test strip at 24 fps. The optional CHROME environment variable specifies a browser executable.

The first ground-contact pass adds projected tracks with a 48-print limit. Dust fades after 9 seconds, ice after 5, basalt after 3 and soft banks after 32. Ground within 0.83 world units of a musical pool on its path is treated as soft unless submerged. The pool shader fills in each footprint over 0.64 seconds. The marks are visual and do not change terrain collision.

Run node tests/prints.mjs for mesh contact, recycling and splash checks. Run node tests/prints-browser.mjs for staged close-ups on the first route of MP1-FB46C2A7. The preview places three samples close together for comparison.


Path echoes drop to 13% during replies. The reed rises about 4 dB. Each note sends a pitch-dependent ring from the crystal. Low notes are mint, higher notes warmer and wider. Reduced motion keeps a subtle glow. Run node tests/music.mjs --pools for the two-pool listening test and node tests/trail.mjs to check the light cues and interruption in both directions. Run node tests/staff.mjs and node tests/music.mjs --staff to check timing and render the listening sequence.

Open `dist/index.html` in a WebGL 2 browser. It includes the game, Three.js r170, the Latin subset of Fredoka, and license notices. No server, account or internet connection is required for play. Scores remain local to the browser and origin. Opening a downloaded copy does not transfer a score from the hosted site.

Dry footsteps use a soft brush sweep with alternating accents. Wet paths keep their splash. Run node tests/steps.mjs for envelope and mute checks.

## Walking rhythm

In Exploration after staff discovery, use Auto with Undersong above zero. Walk continuously on dry ground. The third regular contact introduces wood percussion in the planet scale. The eight-step pattern leaves rests and places a softer tap across the stereo field half a step later, stretching to three quarters at the end. Canyon echo increases the response. Pause for a second or cross water to start the phrase over. Collecting geodes increases walking speed. Dry, a manual mix, or The Bloom leaves the original foot sounds on their own.

Run node tests/stride.mjs to render Maze-Planet-Stride.wav. The four six-second sections isolate the original brush, Auto, Auto with three geodes and Auto with interrupted steps. Run node tests/stride-play.mjs against the built game to check walking, pause and bypass.

## Hearing the effects

After staff discovery open Pause > Play the Undersong · Effects. Press Repeat to run the planet motif once per bar. Tap presets or move sliders while the notes repeat. Dry bypasses the rack and a second tap restores the chosen sound. Play motif strikes once. Play the six keys to add notes. Closing the panel stops the audition. Mix settings carry into play and are included in the existing player save.

After staff discovery, Auto samples the terrain ten times per second and glides between mixes. High walls increase echo and plate reverb. Brine basin mist softens the sound and stretches feedback. The volcano brings up drive, especially during eruptions. Mist is local to the basin. Pause and open Play the Undersong to see the readings. Moving a slider takes the current mix into manual control. Dry bypasses the rack.

Run node tests/acoustics.mjs for terrain coverage and node tests/effects.mjs --terrain to render Maze-Planet-Terrain.wav. The same Glass motif plays at four sampled locations on MP1-FB46C2A7. Open ground starts at 0 seconds, canyon at 8, mist at 16 and volcano at 24.

Auto selects Orbit in Exploration and Dub in The Bloom. Orbit uses a soft stereo tail. Dub favours strong, filtered repeats. Drift layers two longer echoes. Manual presets and custom mixes stay fixed across modes. The volcano and enemy proximity deepen the movement of the filter.

- Drive blends in a soft saturation curve.
- Sweep lowers the resonant cutoff and increases a slow pitch-relative filter sweep.
- Echo adds modulated repeats every three quarters of a beat, alternating sides.
- Loop layers returns at three and four beats with filtered feedback. It never accesses a microphone.
- Plate feeds a per-planet stereo convolution impulse with a fast onset and a darker tail.

The opening, the dog, footsteps, kick and Bloom sub stay clear of the rack. Staff phrases, played notes, pools, crystals, the ambient score and Bloom chords feed it. Each kick briefly ducks the chords. A final soft ceiling protects busy mixes. Echo history clears when the audio graph is retired.

The AMB-1 manual (https://charlesvestal.github.io/fm1-amb/manual/) and DUB-1 instrument guide (https://sbegueria.github.io/fm1-dub/emu/) informed the design. The Web Audio implementation is original. The plate is an approximation via a generated impulse. No firmware, ROMs, samples or external audio libraries ship with the game.

Run node tests/effects.mjs for the four-way Glass demonstration (Dry, Orbit, Dub and Drift at eight-second intervals), stereo tail checks and mobile controls. Run node tests/music.mjs --dub for a scripted 40-second performance that enters The Bloom at 8 seconds and returns to Exploration at 32 seconds. Both WAVs use a single overall gain per file.

## The traveller

Pamela Colman Smith’s Fool for the Rider–Waite deck inspired the traveller’s blue flight suit, white flower and small capsule hanging from the staff. All meshes and textures are generated locally. The palette follows the first planet opened in this version, recorded as player.first. The first world defaults to daylight. An explicit day or night choice always takes priority. Subsequent worlds retain their original colours. Switching between worlds restores each palette. The muted introduction and staff discovery still happen once per player.

## The Precipice

The shortest route through the opening maze takes 17 steps and six turns, about 15 seconds of uninterrupted movement. The final ridge takes another 3.4 seconds before the rescue. The staff plays a single repeating pitch until pickup. Its light wave and the rising colour mark the transition to the planet. Pause > Planet code · Saves > Replay intro opens a temporary run. Reload without ?intro=1 to return to saved progress.

Steer with arrows, WASD, the touch pad or a controller. Tap for a step or hold to continue. Follow the glow at the next turn. The pup trails your footsteps, looking around and sniffing while you wait. The reunion uses the same small dog scale as the opening. After a short pause an arrow points toward the exit. At the ridge, hold forward. The first input enables sound. The collar rings as a six-legged pup follows you. The 9.6-second rescue begins when the traveller reaches the cliff. The staff recoils, plants its foot and levers the traveller back by the hand. The camera follows the pup into the fog before returning to the pair. Reduced motion limits the descent. Run node tests/size.mjs to check the grip, anchor and audio cue order. The pup overshoots the ledge and barks from below. The ridge is an opening scene, separate from the playable maze. At pickup the world regains colour, the Undersong fades in and Planet cam, Ping and the Resonance Stone become available. Use To stone to return to the pools. Collected geodes light three sockets in the staff and strengthen its night beam.

Discovery is saved once per player across planets. Older saves without a staff enter the opening maze before returning to their world. Use ?intro=1 before the planet hash to play a temporary session without saving. In Exploration on the first world, the dog waits eleven path segments from the stone on the original route to the farthest cell. Follow the collar sound or use Autopilot from the stone before reaching the first flag. The saved flag is optional in version 1 exports. Importing a previous save keeps an already discovered staff.

Run node tests/discovery.mjs for the desktop and emulated touch opening. Run node tests/music.mjs --first for a 16-second scripted example with the awakening at 14.6 seconds. Run node tests/reunion.mjs for the pause, jump, distant bark, no-save replay and reunion checks.

## The staff answers

In Exploration after finding the staff, cross two differently pitched pools or gold-tipped crystals and stop within four beats of the last contact. The staff listens for up to four contacts within two bars. After about one beat of stillness, its reed repeats the notes an octave higher. It keeps the order, rounds the gaps to one to three eighth notes and resolves to the tonic. The crystal pulses with the reply. Ordinary path echoes still play separately.

Walk again to interrupt. Brief hesitations keep the notes until the answer begins. The staff waits a bar between answer starts. Pause, Ping, The Bloom, muting the Undersong or changing planets clear the phrase. No musical history is saved.

Run node tests/staff.mjs for timing and interruption checks and node tests/trail.mjs for a browser walk. Run node tests/music.mjs --staff for Maze-Planet-Staff-Memory.wav. In this 24-second scripted example on MP1-FB46C2A7, listen for replies around 3.5 and 14.7 seconds.

## Path Echoes

In Exploration, walk through the first three pools and the gold-tipped crystals, then stand still. Wood echoes the pools and Glass answers the crystals one bar later. A quieter second repeat moves across the stereo field. Reverse direction to change the phrase. Contacts snap to the nearest eighth note for playback only. Each new hit replaces the older one on that beat. Pausing, muting, entering The Bloom or changing planets clears the phrase.

Run node tests/path.mjs to verify timing and replacement. Run node tests/music.mjs --path for Maze-Planet-Path-Echoes.wav, a scripted forward and reverse pass at 1 and 12 seconds.

## Into The Bloom

The planet keeps its tempo and harmony as kick, bass and offbeat chords join the Undersong. Dust streaks, nearby enemies and geode power change the rhythm. Echoes fade back into Exploration. Run node tests/dub.mjs to check transitions and node tests/music.mjs --dub to render the scripted 40-second demo. The Bloom begins at 8 seconds and ends at 32 seconds.

## Play the paths

In Exploration, return with To stone if you have wandered. Choose Pause > Autopilot > Resume to hear the opening path. In Chase cam you can see the droplets and paired gold-tipped crystals. In Planet cam, walk out of the stone and retrace your steps for a different sequence. A second pass retriggers notes after you leave their contact zone.

The water-and-ore-v1 seed stream in src/trail.js uses the original path tree, independent of Bloom shortcuts. Pools play a filtered splash and a rising tone immediately, followed by a quiet Glass answer on the shared clock. The first and third pools span an octave. Gold-tipped formations sound on passage, with a sustained reply. Their notes remain in both modes. The Bloom reduces the level to keep pickups audible. The Sound toggle mutes all audio. The Undersong slider controls the backing music.

Run node tests/trail.mjs with Chromium installed for movement, rest, reversal and mode-switch checks on MP1-FB46C2A7. Run node tests/music.mjs --trail to generate Maze-Planet-Water-and-Stone.wav. The 16-second stereo example scripts the opening sequence forward, backward and faster over the ambient score. It is peak normalized and fades out.

## Hear a planet

Tap Ping once and listen for the four-note reply. Pause shows the key, scale and tempo. The Resonance Stone, geodes, flags and Bloom dust share the tuning. Every third pickup in a chain triggers a low answer on the pulse. Physical contacts remain immediate. Tap the game once to enable audio. Stay still to hear the planet playing on its own. Pause silences the ambient arrangement so you can try the instruments. The Undersong slider affects only the background music. Its setting travels with exported saves. Older saves default to 65%.

The arrangement in src/undersong.js uses a separate ambient-v1 seed stream. It combines two-bar Tide chords, Basalt roots, Glass phrases derived from Ping and an independent Wood pattern. Every 16 bars the section varies, including space for the other sounds. The score feeds the stereo effects rack. The game schedules notes 190 milliseconds ahead against Web Audio time, skips missed events and re-enters on a chord after pausing. The Bloom adds an adaptive dub arrangement to the same clock.

Run node tests/ambient.mjs for 100 seeded scores and a simulated clock gap. Run node tests/music.mjs --ambient to render Maze-Planet-Undersong.wav, a 48-second stereo excerpt of MP1-FB46C2A7 with baseline wind and rumble. The demo includes peak normalization and a two-second fade.

The undersong-v1 stream in src/music.js derives a root, scale, pulse and phrase from MP1 without moving the geography. src/sound.js schedules replies on AudioContext time. Switching planets retires the old musical bus and starts a new clock. No new save fields are needed.

Open Pause > Play the Undersong. Choose a voice and tap Play motif to compare the same four-note phrase in each register. Tap the six scale pads to play freely. Sound must be enabled. The pads respond on contact, including simultaneous touches. Closing the panel releases the audition voices.

The four presets in src/instruments.js define partials, amplitude envelopes, register and optional frequency modulation or detuned unison. Glass carries the Ping reply and geodes, Wood articulates pickups, Tide sustains the stone chord and Basalt anchors streaks. The bank shares a 24-note budget across game and audition events. The oldest note fades when a new one needs its slot.

Run node tests/music.mjs to verify tuning and timing and render Maze-Planet-Four-Voices.wav. The recording plays Glass, Wood, Tide and Basalt at 4.5-second intervals on MP1-FB46C2A7. The final six seconds combine the stone, a ping and a scripted dust streak. The entire recording uses one gain adjustment and a short end fade. Run node tests/keys.mjs after building for the touch controls test.

## Revisit a planet

Open Pause to see your planet code. Copy preserves the current code for sharing. Where clipboard access is unavailable, the game selects the code for manual copying. Paste a code such as `MP1-00001D4D` into the field and choose Load. New planet or N rolls a fresh code. Reloading a URL ending in `#MP1-00001D4D` starts that world in Exploration. Some file previews restrict address changes, so keep the code when moving between devices.

## The Resonance Stone

Choose The Bloom at spawn. Away from the stone, To stone recalls you without starting a run. Leave Bloom returns immediately. A loss or win returns you to the stone before the results panel appears. Try again repeats the same tier. Next Bloom raises the challenge on this planet up to tier five. Each run has a separate score.

Exploration geodes, flags, the current target, wildlife and weather survive transitions. Switching modes stops autopilot and restores your Exploration camera on return.

## Local progress and backups

On this browser and origin, returning to a planet resumes Exploration at your last reached cell. An explicit URL code takes priority over the last planet. Interrupting The Bloom returns you to the stone with completed tiers intact. A live run, weather, footsteps and transient effects are not serialized. Pause lists visited planets. New planet retains previous records. A planet code alone shares the layout.

Pause > Export save downloads a versioned JSON file. On another device or site use Pause > Import save. Review the confirmation before replacing matching planet records and settings. Other planets and the higher personal best stay. Keep an export before clearing site data or moving a downloaded HTML file. Use a single tab for play.

The saves module stores version 1 player preferences, best score, active code and per-code records in IndexedDB with a previous snapshot and a synchronous localStorage mirror. Each planet stores collected geode indices in MP1 spawn order, flags, target cell, last reached cell and Bloom clears. Failed validation protects the existing data. If both stores are unavailable, export before closing. Run node tests/saves.mjs for close/reopen, interrupted Bloom, export/import, corrupt mirror and storage denial checks.

## Build

With Node 24 and npm, run these commands from the project root.

```powershell
npm ci
npm run build
```

Edit the files under `src`. The build replaces `dist/index.html` atomically after bundling. Only the contents of `dist` belong on the static host. This package does not include deployment credentials or a linked Base44 project.

## Architecture

`src/main.js` allocates one namespace for each of the 28 systems. It runs initializers in order so callbacks can refer to systems that finish later. The names in each initializer's parameter list show its dependencies. Keep startup work that requires the whole graph inside `loop.start`. The release build removes the diagnostic probe.

| Responsibility | Modules |
|---|---|
| Configuration, shared math, procedural fields | basics, fields |
| Topology, routes, height and board lifetime | planet, session, stone |
| Renderer, maps, surface materials, terrain and props | graphics, textures, shaders, landscape, minerals |
| Environment | atmosphere, daylight, cosmos, eruption, winds, fauna |
| Movement, camera, audio and character | controls, steering, view, sound, alien, tracks |
| Objectives, interface and arcade rules | beacon, gems, hud, scoring, dust, pursuit |
| Update order and render | loop |

`page.html` and `game.css` provide the shell. The atmospheric module owns its weather reset and sky events. It runs after the camera and before rendering. The current build has no volumetric fog.

### Board ownership

- Session removes terrain and disposes its unique geometry. Minerals releases board-specific rock material, cairn tips, sprite materials and instance buffers. Shared rock shapes, maps and mineral materials stay alive.
- Pursuit releases each unique enemy geometry and material once. Gems releases individual halo materials and retains shared gem meshes' inputs. Tracks clears the footprint and dust pools on replacement.
- One terrain mesh serves both modes. Planet holds both route graphs. Landscape caches changed positions, normals, colors and masks at load. Permanent props avoid the open shortcut paths. Switching changes the active graph and writes the cached differences into existing attributes. Exploration geodes are detached during The Bloom and reattached on return. Weather and wildlife continue on the same clock. Stone activation uses the mode button after finding the staff.

## Generator contract

`src/seed.js` identifies a 32-bit seed with an MP1 prefix. A fresh seed comes from the browser. Named streams separate paths, shortcuts, impact craters, mineral groups, wildlife, initial eruption and sky delays, spawn, geodes, enemy starts and the next planet. The generator never overwrites global randomness. Mobile graphics may render fewer small details. Keep stream identifiers and draw order stable for each generator version.

Run `npm run test:seeds` for the 100-world connectivity and repeatability test without a browser. The route fingerprint guards against accidental changes to MP1. Record a new generator version for incompatible changes and preserve the old one for earlier codes.

## Reproduce the benchmark

On Windows, after installing dependencies, run the following from the root. The browser download requires internet. Tests use a fresh browser profile.

```powershell
node node_modules/playwright-core/cli.js install chromium --only-shell
npm test
```

`tests/benchmark.cjs` opens the release file offline, then uses an instrumented in-memory build for scripted controls, scene samples, restarts and mode changes. Each scene samples up to 360 animation intervals or six seconds at 1280 × 720. Inspect `artifacts/gpu-results.json` for the GPU, raw counts and checks. The run overwrites screenshots and measurements in `artifacts`. The gamepad, geode and flag setup, final dust pickup, last-life collision, weather triggers and portrait touch are simulated. These tests do not establish mobile hardware speed, sound quality or long-session stability.
Run `node tests/mobile.mjs` after browser installation to compare the zero seed across desktop and emulated mobile profiles and verify copying inside an isolated Chromium context.
