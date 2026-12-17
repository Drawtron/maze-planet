# Maze Planet | Stage 7 baseline

13 December 2026 · Phase 7.5A

## Recovery point

Stage-7.html is a byte-for-byte copy of the verified project entry point and the numbered snapshot. Its SHA-256 is `e6d27bd77b0d7be5510a0dfe7c26b42d6093271937f66c88000ae81e6bd38916`. To roll back, preserve any newer work, then restore Stage-7.html as dist/index.html and check the hash. The game still imports Three.js 0.170.0 from jsDelivr. The test runner uses the included licensed copy locally. No release or save data was changed.

## Desktop measurements

Chrome Headless Shell 160.0.8195.19 · 1280 × 720 · pixel ratio 1 · ANGLE (NVIDIA, NVIDIA GeForce GTX 1060 3GB (0x00001C02) Direct3D11 vs_5_0 ps_5_0, D3D11)

| Scene | Frames | Mean FPS | 95th percentile interval (ms) | Draw calls | Triangles |
|---|---:|---:|---:|---:|---:|
| planet idle | 360 | 60 | 16.7 | 388 | 489,723 |
| chase autopilot after eruption | 360 | 60 | 16.7 | 171 | 480,896 |
| arcade movement | 360 | 60 | 16.8 | 347 | 491,020 |

Each sample spans up to 360 frames or six seconds. Draw calls and triangles reflect the last frame, including shadow work. Frame intervals measure browser animation callbacks. A 60 Hz ceiling limits what these short runs can show about spare GPU capacity.

## Restart findings

- With the test random stream reset to 7501 before each arcade build, renderer geometry counts rose from 183 to 383 over ten restarts. Textures changed from 14 to 14. Post-collection JavaScript heap went from 9.8 to 10.4 MiB. These counters do not measure total GPU memory.
- Median synchronous board generation took 809 ms. This excludes subsequent rendering. Old footprint slots were still active after regeneration (35 on the first test board).
- In a separate mixed-map hardware run, geometry counts rose from 183 to 339. That earlier run overlapped software rendering and is excluded from the timing table.
- Inspect createEnemyAlien, buildCairn, spawnEnemies, buildProps and newMaze. Per-board geometries and materials are created and removed without consistent disposal. Keep shared resources alive. Recheck that counts plateau after warm-up and that new planets start with zero old tracks.
- Current mode switching calls newMaze and regenerates geography. Keep this legacy behaviour visible in the baseline until 7.5D replaces it with shared world state.

## Checks

- Pass — WebGL startup
- Pass — auto chase
- Pass — pause freezes movement and weather
- Pass — resume
- Pass — key steering
- Pass — dust score
- Pass — last life results
- Pass — simulated controller A retry
- Pass — touch chase
- Pass — touch steering
- Pass — touch ping
- Pass — reduced motion
- Pass — no game errors

The test instruments a copy in memory. It triggers a comet, aurora and eruption directly, simulates a final-life collision and a standard gamepad button, and supplies touch events to a portrait desktop viewport. The desktop view uses the original art and rendering settings. This does not certify real phones, physical controllers, audio quality, long sessions, every climate, or live deployment. Screenshots record the legacy Stage 7 interface.

## Reproduce

From the extracted folder on Windows with Node 24 and npm, run the following commands. The first two require internet access. Confirm gpu-results.json identifies the intended hardware. Keep a copy of the original results because rerunning replaces the captures and JSON.

```powershell
npm ci
node node_modules/playwright-core/cli.js install chromium --only-shell
node benchmark.cjs
```

The script checks the snapshot hash at startup. The test seed is external to the game. Production seed generation remains future work. Individual frames and scores can vary with timing.
