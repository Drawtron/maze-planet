# Maze Planet — Core Loop & Systems Design Review

*Reviewed against workspace source `v9.0A.4` (`src/version.js`) and project docs (`README.md`, `DEVELOPMENT-ROADMAP.md`, `HANDOFF.md`).*

---

## Executive Summary & Verdict

- **Verdict: Conditional Yes for Cycle 1; Not Yet for Cycle 2+.**
  The current build (`v9.0A.4`, Three.js r170 + custom Web Audio single-file web app) shows **strong evidence** that a player will enjoy completing their **first planet** (intro cliff rescue → musical pools & staff replies → mineral seepage clues → 3 geodes → first survey → Observatory unlock) and trying a few runs of **The Bloom** (spherical arcade chase). However, it shows **weak evidence** that players will start a **second planet cycle**: post-survey Exploration flatlines into infinite rewardless flags, Planet 2+ uses identical mechanics with only a seed/palette/scale swap, and the Observatory currently acts as a static trophy shelf rather than a pull toward a new challenge.
- **Critical Repo Note (Docs vs. Code):** `README.md`, `HANDOFF.md`, and `DEVELOPMENT-ROADMAP.md` describe build `8.0A` and list milestones `8.1–9.0A` as future work, whereas `src/` is already at **`9.0A.4`** with seepage clues (`src/seep.js`), route memory (`src/memory.js`), volcanic fronts (`src/eruption.js`), geode-scaled Ping (`src/beacon.js`), permanent surveys (`src/steering.js`), and the Observatory (`src/observatory.js`) already implemented. Only **`9.0B` (second world with a changed rule)** remains unbuilt.
- **Highest-Leverage Change to Test Next:** Turn **World 2** into a genuinely distinct *clue-reading rule* (as envisioned in `9.0B`) **and** give the Observatory a direct "Chart next uncharted world" pull—while tightening Exploration so Autopilot/Ping cannot short-circuit the core discovery loop.

---

## Project Snapshot (As-Is)

| Dimension | Current State in Workspace |
| :--- | :--- |
| **Engine / Stack** | Web / JavaScript, Three.js r170, custom Web Audio synth & FX rack, bundled via `esbuild` (`build.mjs`) into offline `dist/index.html` (`package.json`). **Not Godot.** |
| **World Topology** | 6×8×8 = 384-cell cube-sphere (`src/basics.js`, `src/planet.js`). Exploration uses a spanning tree; The Bloom opens ~72% of dead ends + 22 cross-links on the same mesh. |
| **Playable Now `[Implemented]`** | Opening maze + 9.6s cliff rescue (`src/ledge.js`), musical pools/crystals & staff reply (`src/trail.js`, `src/staff.js`), mineral seepage trails (`src/seep.js`), durable route memory (`src/memory.js`), volcanic fog fronts (`src/eruption.js`), 3-geode survey + Ping upgrades (`src/gems.js`, `src/beacon.js`, `src/steering.js`), 5-tier Bloom arcade mode (`src/pursuit.js`, `src/dust.js`, `src/scoring.js`), Observatory star chart & motif replay (`src/observatory.js`), IndexedDB/localStorage + JSON export/import saves (`src/saves.js`). |
| **On Paper Only `[Documented only]`** | Curated second world that changes a gameplay rule (`9.0B` in `DEVELOPMENT-ROADMAP.md`), desktop reference walk / human playtest evidence (`8.0B`), stellar anchor astronomy content. |

---

## Part 1: As-Is Core Loop Audit

Maze Planet runs **two distinct gameplay modes** on the same planet: **Exploration** (primary adventure) and **The Bloom** (optional arcade mode entered at the Resonance Stone).

### 1. Short-Term Loop (Seconds to Minutes — Moment-to-Moment Play)

#### Exploration Mode
- **Player actions `[Implemented]`:** Hold directional input (Arrows/WASD/gamepad/touch) to traverse cell-to-cell (`src/steering.js`, `src/controls.js`); reverse mid-edge (`src/loop.js:51-60`); walk through musical pools & gold-tipped crystals (`src/trail.js`); pause ~1 beat to hear the staff answer (`src/staff.js`); tap Ping (`src/beacon.js`); toggle Chase / Planet cam (`src/view.js`); toggle Autopilot (`Space`) or `To stone` recall (`src/session.js`).
- **Feedback `[Implemented]`:** Immediate footsteps & surface-specific prints (`src/tracks.js`), water splashes + double shader ripples + grazing reflections (`src/trail.js`), crystal pitch-rings & reed reply an octave up (`src/staff.js`, `src/crystal.js`), terrain-adaptive Web Audio FX (`Auto`: canyon/mist/heat in `README.md`), mineral seepage stains hugging banks (`src/seep.js`), faint route-memory sheen on visited edges (`src/memory.js`), and Ping ring + skyward flag beam (`src/beacon.js`).
- **Resource consumption / constraints `[Implemented]`:** **None.** Walking, Ping (`triggerPing` simply resets `pingTimer` with no cooldown or cost in `src/beacon.js:70-97`), Autopilot, and `To stone` are all free and unlimited. The only spatial constraint is the tree-maze walls and temporary 6.2s volcanic fog fronts (`src/eruption.js:111-120`).
- **Reward structure `[Implemented]`:** Micro-rewards are sensory (musical phrases, staff replies, dog collar cues on World 1 in `src/ledge.js:147-175`) and functional: each of the 3 dead-end geodes grants `+12%` walk speed (`src/loop.js:46`), wider/longer lamp beam (`src/gems.js:24-25`), and tiered Ping upgrades (1 geode = local resonance audio if within 0.85 rad; 2 geodes = 3.5s mist clear; 3 geodes = sustained flag beam in `src/beacon.js:74-94`).
- **Growth / progression path `[Implemented]`:** 0 → 3 geodes within a planet progressively transform the player from slow/blind to fast/attuned.
- **Failure conditions `[Missing / Unclear]`:** `Not present in current project.` Lava bombs (`src/eruption.js`) and volcanic fronts deal no damage; wrong turns cost only walking time; getting lost is trivially negated by `To stone`, Planet cam, or Autopilot.
- **Feel & Playtest Notes:** Code shows strong craft (0.216-unit planted gait, mid-edge reversal dust bursts, 190ms Web Audio lookahead, audio occlusion around walls). **Needs live playtesting** to verify: (a) whether players actually *notice* seepage trails (`maxSteps = 2` in `src/seep.js:5`) before stumbling onto geodes, (b) whether cube-sphere Chase cam turns feel disorienting at seams, and (c) whether players hear the staff's octave reply as *their own* phrase.

#### The Bloom (Arcade Mode)
- **Player actions `[Implemented]`:** Tap/queue directional turns before intersections (`pickArcadeExit` in `src/steering.js:17-44`), reverse mid-corridor (`dot < -0.72` in `src/loop.js:55`), collect dust pellets (`src/dust.js`), grab 4 power geodes (`src/gems.js:59-70`), evade or chomp 2–5 enemy aliens (`src/pursuit.js`).
- **Feedback `[Implemented]`:** Continuous jaw-arc pickup trail (`src/dust.js:32-46`), decaying 2.25s combo bar + floating score popups (`src/scoring.js:64-106`), pulsing power ring with 2.5s warning flash (`src/gems.js:101-109`), enemy state visuals (sleeping/waking/frightened/eaten eyes in `src/pursuit.js:309-325`), dynamic danger camera zoom (`src/view.js:22-26`), hit-shake (`0.48s`), and adaptive dub rhythm.
- **Resource consumption / constraints `[Implemented]`:** 3 lives (`scoring.lives`), 2.25s combo window (`COMBO_WINDOW`), 9s geode power window (`POWER_SECONDS`), and finite 4 power geodes per run.
- **Reward structure `[Implemented]`:** Dust (`10 × 1–4×` multiplier), near-miss bonus (`+50` with 5s per-enemy cooldown in `src/scoring.js:108-124`), power geode (`+100` + 9s sprint `1.12×` + chomp mode), escalating enemy chomps (`200 → 400 → 800 → 1600 → 3200` in `src/pursuit.js:347`).
- **Growth / progression path `[Implemented]`:** Within a run, pressure rises via `+0.12 × progress` enemy speed scaling (`src/pursuit.js:288-289`) and `sleeper` wakeup at 70% dust or proximity (`src/pursuit.js:275-276`).
- **Failure conditions `[Implemented]`:** Collision with an active enemy costs 1 life and resets all positions to spawn with 2.2s invulnerability; 0 lives ends the run and returns the player to the Resonance Stone (`src/pursuit.js:354-368`).
- **Feel & Playtest Notes:** Mechanically tight and well-instrumented. **Needs live playtesting** for turn-queue responsiveness (`match = 0.62` in `src/steering.js:21`) across curved cube-sphere corners and camera-relative inputs.

**Short-Term Health Assessment:**
- *Exploration* is atmospherically exceptional, but **mechanically low-stakes**: seepage clues only reach 2 cells from a geode, while free Autopilot and Ping risk bypassing spatial curiosity.
- *The Bloom* has strong moment-to-moment tension, though its arcade feel is largely decoupled from Exploration's musical/clue identity.

---

### 2. Mid-Term Loop (Per Planet, Session, or Run)

- **Player actions `[Implemented]`:**
  - *Exploration:* Traverse the planet to collect all 3 dead-end geodes and reach the survey flag (`src/steering.js:68-89`); optionally find the pup on World 1 (`src/ledge.js:147-175`); optionally switch into The Bloom at the Resonance Stone (`src/session.js:150-190`).
  - *The Bloom:* Complete a dust-collection tier (`90 / 140 / 185 / 240 / all` pellets across Tiers 1–5 in `src/scoring.js:12-18`), then choose `Next Bloom`, `Try again`, or `Exploration`.
- **Feedback `[Implemented]`:** First survey triggers `2.2s` celebration, plays `playSurveyResolution(motif)`, bursts sparks, shows `'Planet surveyed! ★ · Observatory unlocked'`, and updates the HUD badge (`src/steering.js:70-86`). Bloom completion shows a results modal with score, personal best, longest streak, aliens eaten, and clear bonus (`src/scoring.js:134-155`).
- **Resource consumption / constraints `[Implemented]`:** Per-planet geode state and visited-cell memory persist cleanly across Bloom detours and reloads (`src/saves.js:128-134`). Interrupting a Bloom run forfeits that run's score while preserving completed clears (`src/saves.js`).
- **Reward structure `[Implemented]`:**
  - *Exploration:* Permanent `★ Surveyed` mark, saved `surveyMotif`, and Observatory unlock (once globally). Subsequent flags on the same planet only increment `Flags: N` and spawn a new farthest flag (`src/steering.js:80-89`).
  - *The Bloom:* Clear bonus (`+1000`, or `+2500` with all 3 lives intact), `session.clears++`, and access to the next difficulty tier (up to Tier 5) on that planet.
- **Growth / progression path `[Implemented]`:**
  - *Exploration:* Clear 15–20 minute arc on a planet (0 → 3 geodes → flag → survey). **Drops off a cliff after the first survey.**
  - *The Bloom:* 5-tier escalation per planet (2→5 enemies, speed `2.10→2.48`, scatter window `7s→3s`, dust target `90→all`).
- **Failure conditions `[Implemented]`:** Bloom loss (`0 lives`) resets the tier attempt; Exploration has no mid-term failure condition.

**Mid-Term Health Assessment:**
The **first survey** is a satisfying complete session. However, **post-survey Exploration** has no reason to keep chasing flags, and **Bloom clears do not feed back into Exploration** (no unlocks, no musical additions, no world changes), making the two modes feel like parallel roommates rather than interlocking loops.

---

### 3. Long-Term Loop (Hours to Days — Meta & Replayability)

- **Player actions `[Implemented]`:** Open the Observatory (`★ Observatory` in `src/observatory.js`) to view a 2D star chart of visited planets, inspect codes/tunings, replay saved planet motifs, or travel back to a saved planet. Roll a random new planet (`Pause > New planet` or `N`) or load a shared `#MP1-XXXXXXXX` code (`src/controls.js:105-115`). Export/import JSON save backups (`src/saves.js`).
- **Feedback `[Implemented]`:** Surveyed worlds glow cyan with a `★` halo on the Observatory star chart; unfinished worlds appear muted purple; constellation lines link visited worlds (`src/observatory.js:89-131`).
- **Resource consumption / constraints `[Missing / Unclear]`:** `Not present in current project.` Travelling to any new or saved planet is unrestricted.
- **Reward structure `[Implemented]`:** Collecting glowing `★` nodes + musical motifs in the Observatory; chasing a single global `bestScore` across Bloom runs (`src/scoring.js:29-56`).
- **Growth / progression path `[Documented only / Missing]`:**
  - `[Implemented]` One-time staff awakening (`player.staff`), one-time Observatory unlock (`hasSurveyedAny()`), and per-planet survey/clear records.
  - `[Documented only]` `9.0B` in `DEVELOPMENT-ROADMAP.md` proposes a second curated world that changes a gameplay rule (e.g., volcanic mist condensing along mineral seams so timing matters). **This is not yet implemented in `src/`.**
- **Failure conditions `[Missing / Unclear]`:** `Not present in current project.`

**Long-Term Health Assessment:**
**Weakest layer in the project.** After surveying Planet 1 and opening the Observatory, there is no new rule, no new tool/ability, no curated destination, and no multi-world goal. Rolling `New planet` repeats the exact same 3-geode + 1-flag routine with a different palette and musical scale.

---

## Part 2: Systems & Dynamics Analysis

### Loop Architecture Diagram

```mermaid
flowchart TD
    %% Styling: solid = Implemented, dashed = Documented only / Missing
    classDef impl fill:#142838,stroke:#52ffd8,color:#eaf8ff,stroke-width:1.5px
    classDef bloom fill:#2c1438,stroke:#ff5ad1,color:#fff0fa,stroke-width:1.5px
    classDef meta fill:#1c2238,stroke:#ffd670,color:#fff8e6,stroke-width:1.5px
    classDef doc fill:#222228,stroke:#999,stroke-dasharray:5 5,color:#ccc

    subgraph Intro["Opening (One-Time)"]
      I1["Muted Pass & Cliff Rescue<br/>(ledge.js) [Implemented]"]:::impl --> I2["Awaken Staff & Colour<br/>(crystal.js) [Implemented]"]:::impl
    end

    subgraph ShortE["Short-Term: Exploration"]
      E1["Walk Tree Maze & Play Pools/Crystals<br/>(steering.js, trail.js) [Implemented]"]:::impl --> E2["Pause -> Staff Octave Reply<br/>(staff.js) [Implemented]"]:::impl
      E1 --> E3["Spot Seepage Stain (<=2 edges)<br/>(seep.js) [Implemented]"]:::impl
      E3 --> E4["Collect Dead-End Geode (1-3)<br/>+12% Speed, Lamp, Ping Tier<br/>(gems.js, beacon.js) [Implemented]"]:::impl
      E4 --> E1
    end

    subgraph MidE["Mid-Term: Planet Survey"]
      E4 -->|"3/3 Geodes + Flag"| M1["Planet Surveyed ★ & Save Motif<br/>(steering.js, saves.js) [Implemented]"]:::impl
      M1 -->|"Post-Survey"| M2["Infinite Respawning Flags<br/>(No New Reward) [Implemented]"]:::impl
    end

    subgraph ShortB["Short-Term & Mid-Term: The Bloom"]
      S0["Resonance Stone Mode Switch<br/>(session.js) [Implemented]"]:::bloom --> B1["Collect Dust (2.25s Combo 1x-4x)<br/>& Evade 2-5 Aliens (pursuit.js) [Implemented]"]:::bloom
      B1 --> B2["Power Geode (9s) -> Chomp Aliens<br/>(200..3200 pts) [Implemented]"]:::bloom
      B2 --> B1
      B1 -->|"Dust Target Met"| B3["Tier Clear (1-5) + Bonus<br/>(scoring.js) [Implemented]"]:::bloom
      B1 -->|"0 Lives"| B4["Run Failed -> Retry Tier<br/>(scoring.js) [Implemented]"]:::bloom
      B3 -.->|"No Feedback to Exploration"| M1
    end

    subgraph Long["Long-Term Meta"]
      M1 --> L1["Unlock Observatory Star Chart<br/>Replay Motifs & Revisit Worlds<br/>(observatory.js) [Implemented]"]:::meta
      L1 --> L2["New Random MP1 Seed<br/>(Same Rules, New Scale/Palette)<br/>(seed.js) [Implemented]"]:::meta
      L1 -.-> L3["Curated World 2: New Clue Rule<br/>(9.0B Roadmap) [Documented only]"]:::doc
      B3 --> L4["Global Personal Best Score<br/>(scoring.js) [Implemented]"]:::meta
    end

    I2 --> E1
    E1 <--> S0
    L2 --> E1
```

### Systemic Risks

1. **Positive Feedback Loops**
   - *Exploration Acceleration (Healthy):* Geodes (`0→3`) increase walk speed (`+12%` each, up to `1.36×`), lamp reach, and Ping utility (local resonance → mist clear → sustained flag beam). This makes the last leg of a planet feel brisk and empowered.
   - *Bloom Score Snowballing (Strong):* Continuous dust pickup builds up to `4×` multiplier (`src/scoring.js:68`), and power geodes double chomp points (`200 * 2^n`).
2. **Negative Feedback Loops**
   - *Bloom Escalation (Healthy):* Enemy speed rises with dust progress (`+0.12 * progress`), scatter windows shrink per tier (`7s→3s`), and the `sleeper` enemy wakes at 70% dust or proximity (`src/pursuit.js:275-289`).
   - *Exploration (Absent):* There is **no counter-pressure** in Exploration. Volcanic fog fronts (`6.2s`) are purely atmospheric and can even be cleared by Ping at 2+ geodes. Without friction, Exploration relies 100% on intrinsic curiosity.
3. **Risk of Repetitive Labour**
   - **High in Exploration after Planet 1:** Every new seed repeats the same 3-geode hunt on an identical 384-cell tree topology with the same 2-edge seepage rule.
   - **Moderate in The Bloom:** `clears` is stored *per planet* (`src/saves.js:129`), so a skilled player moving to a new planet must replay slow Tier 1 (`90` dust, 2 enemies) before reaching Tier 3–5 tension.
   - **Post-survey flags:** Infinite flags with no escalating payoff invite aimless grinding.
4. **Risk of Numerical Inflation**
   - **Low in Exploration:** Geodes are capped at 3; speed caps at `1.36×`.
   - **Moderate in The Bloom:** `bestScore` is global across all tiers and planets, while higher tiers have vastly more dust (`90` → `~350+`) and more enemies (up to 5 = `6200` pts per power geode chain). Tier 1–3 scores quickly become mathematically irrelevant to `bestScore`.

### Causal Model (Ready for LOOPY)

Use these 8 nodes and signed edges (`+` = moves in same direction, `-` = moves in opposite direction) to model Maze Planet's loop dynamics in LOOPY:

| From Variable | To Variable | Polarity | Systemic Meaning (from `src/`) |
| :--- | :--- | :---: | :--- |
| **Route Memory Coverage** (`memory.js`) | **Navigation Clarity** | `+` | Visited edges glow faintly and reveal nearby geodes from orbit (`gems.js:116`). |
| **Volcanic Front Density** (`eruption.js`) | **Navigation Clarity** | `-` | Passing 6.2s fog front temporarily obscures sightlines. |
| **Clue Readability** (`seep.js`, `trail.js`) | **Intentional Discoveries** | `+` | Spotting 2-edge seepage stains or audio cues turns wandering into purposeful turns. |
| **Geodes Collected (0–3)** (`gems.js`) | **Traversal Speed & Ping Power** | `+` | `+12%` speed per geode + resonance / mist clear / sustained flag beam (`beacon.js`). |
| **Traversal Speed & Ping Power** | **Navigation Clarity** | `+` | Faster movement + mist clear + flag beam accelerate survey completion. |
| **Intentional Discoveries** | **Geodes Collected (0–3)** | `+` | Finding dead-end geodes feeds the positive survey loop. |
| **Planets Surveyed** (`observatory.js`) | **Novelty / Motivation to Start Next Cycle** | `-` | *Current bottleneck:* without new rules on World 2+, each repeat planet yields less novelty. |
| **Bloom Dust Progress** (`pursuit.js`) | **Pursuit Pressure** | `+` | Enemy speed scales `+0.12×` and `sleeper` wakes at 70% dust, balancing the arcade loop. |

---

## Part 3: Verdict & Next-Iteration Plan

### The Single Make-or-Break System

**Environmental Clue-Reading in Exploration (the triangle of *Seepage / Audio / Terrain Clues → Intentional Turn → Geode & Musical Payoff*).**

Why: As `DEVELOPMENT-ROADMAP.md` puts it, *"First the player finds something unexpected. Later they recognize the signs and go looking for it on purpose. That second turn is the design target."* The Bloom is already a solid spherical Pac-Man mode, and the Web Audio engine is already remarkably deep. Neither will carry Maze Planet on its own if Exploration feels like wandering a 384-cell tree until you stumble into 3 dead ends (or hitting `Autopilot` to skip it). **That single "aha, I know what's down that corridor" turn** is what makes Maze Planet worth continuing.

### Prioritized Prototype Tasks (Next Iteration — Web / Three.js Stack)

Use existing geometric primitives / simple shader tweaks only—no new art polish until these loop tests pass.

1. **P0 — Implement Curated World 2 with a Distinct Clue Rule (`9.0B` Core Loop Test)**
   - *Task:* Add a curated second world accessible directly from the Observatory (`Chart next world` button) using a data-driven world rule: e.g., **condensing mineral vapour** that briefly reveals geode-adjacent seams right after a volcanic front passes (with a faint persistent trace so players aren't forced to wait).
   - *Acceptance Criteria:*
     - Completing World 1's survey highlights a visible **Uncharted World 2** node in the Observatory star chart.
     - World 2 loads offline, persists its own survey/motif/memory independently, and visibly alters how players locate at least 2 of its 3 geodes compared to World 1.
     - In a blind test, a player can state in one sentence *how* they hunted geodes differently on World 2 than on World 1.

2. **P0 — Validate & Extend Clue Readability on World 1 (`seep.js` + `beacon.js`)**
   - *Task:* Extend seepage reach test (compare `maxSteps = 2` vs. `3` or stronger fork-junction pooling) and ensure `Autopilot` / `Ping` don't trivialize discovery (e.g., add a short diegetic Ping recharge pulse or restrict Autopilot from auto-routing to unvisited flags until after the first survey).
   - *Acceptance Criteria:*
     - On `MP1-FB46C2A7` in Chase cam (muted and unmuted), a test player spots a seepage clue at a fork *before* seeing the geode itself on at least 2 of 3 geodes.
     - Seepage still never crosses an impassable wall (verified by `tests/clues.mjs`).

3. **P1 — Close the Post-Survey Exploration Dead End**
   - *Task:* Once a planet is `★ Surveyed`, stop implying endless progression via bare `Flags: N` increments; instead, present a clear **Survey Complete** prompt pointing to either (a) the **Observatory** (next world), (b) **The Bloom** (speed/arcade mastery of the now-familiar map), or (c) **Unfinished Secrets** (e.g., finding the pup on World 1 if missed).
   - *Acceptance Criteria:*
     - After first survey on a planet, the HUD clearly distinguishes completed survey state from active goals, and players are given a 1-click path into the Observatory without hunting in Pause.
     - Finding the pup on World 1 persists a simple boolean in `saves.js` and displays a small marker in the Observatory.

4. **P1 — Connect The Bloom Back to the Meta Loop & Fix Tier Friction**
   - *Task:* Unlock Bloom tier selection (up to `maxClearsAcrossAllPlanets + 1`, capped at 5) so veteran players aren't forced to replay Tier 1 on every new planet, and track **per-tier personal bests** alongside global best. Display a subtle Bloom mastery mark (e.g., ring around the star node) in the Observatory.
   - *Acceptance Criteria:*
     - A player who cleared Tier 2 on World 1 can start World 2's Bloom at Tier 1, 2, or 3.
     - Observatory visually reflects both Survey (`★`) and Bloom mastery per world.

5. **P2 — Sync Project Documentation to `v9.0A.4`**
   - *Task:* Update `HANDOFF.md` and `DEVELOPMENT-ROADMAP.md` so `8.1–9.0A` are marked shipped with current test statuses, leaving `9.0B` and human playtest validation cleanly at the top.
   - *Acceptance Criteria:* A new contributor or assistant reading `HANDOFF.md` sees `v9.0A.4` accurately reflected with zero stale `8.0A` claims.

### Final Recommendation

Maze Planet **does** show strong evidence of a compelling **first cycle**—the audiovisual craft, musical traversal, and 3-geode survey arc are cohesive and already playable. It does **not yet** show evidence that players will want to start a **second cycle**, because the long-term loop currently stops at an Observatory trophy screen and repeats identical rules on new seeds.

**Highest-leverage change to test next:** Ship **Task P0 (Curated World 2 with a changed clue-reading rule, launched directly from the Observatory)** and playtest the full World 1 → Observatory → World 2 handoff with a fresh desktop player before investing in any further visual or audio polish.
