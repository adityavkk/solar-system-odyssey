# Solar System Odyssey v1: Independent Audit

Scope: every file in `src/` (7,008 LOC), `narration-audio/manifest.json` (267 clips), `src/build.js`, and the built `CosmicSpellExplorer.html` (932 KB).
Method: full source read, plus a headless Chrome 158 run of the built v1 file at 1440x900 and 1024x768 with WebGL call and buffer counters patched in (`.tmp/probe.js` style instrumentation).

Verdict in one line: v1 is a charming, content-rich game with a genuinely good single-file build and strong educational data, but on an iPad it is close to unplayable (no way to steer or walk except tapping), narration silently degrades on iOS Safari, the GPU leaks on every planet visit, and the surface loop has a per-frame DOM rebuild that makes the main touch button unreliable.

---

## 0. Measured facts (v1, headless Chrome, 1440x900, DPR 1)

| Metric | Value |
| --- | --- |
| Built HTML | 932 KB (Three.js bundle 524 KB, font 40 KB, game ~360 KB) |
| Narration | 267 AAC-LC clips, mono 24 kHz, ~67 kbps, 1,783 s total, 16 MB on disk |
| Space scene draw calls / frame | 369 (117k triangles) |
| Mars surface draw calls / frame | ~36 to 90 depending on view (23k+ triangles) |
| GPU buffers leaked after 10 surface visits | +188 WebGL buffers, +39 textures (never freed) |
| Post-processing passes / frame | 6 full-screen passes (scene RT, bright, 2x H+V blur, composite) |
| JS errors on title, space, surface | 0 |
| Correct-answer index distribution (108 questions) | A 40, B 46, C 22, D 0 |

---

## 1. Single-file portability and iPad / tablet readiness

### 1.1 Can it really run from one HTML file?

Strengths
- The build is honest: Three.js r170, the Fredoka font, all textures (procedural canvas), all shaders and all game data are inlined. No network calls on the happy path. Double-click on desktop works offline.
- `build.js` runs `new Function()` syntax checks on modules and the full script. Cheap and effective.

Gaps
- Narration is not in the file. The manifest map is embedded, but values are relative paths (`narration-audio/<hash>.m4a`). AirDrop or email the HTML alone and every voice line first tries a broken `new Audio(url)`, waits for the error, then falls back to `speechSynthesis`. On iOS that fallback is itself gesture-gated (see 1.4), so the usual result is silence.
- iPadOS Files and AirDrop open `.html` in Quick Look, which is a preview surface and should not be relied on for JavaScript or WebGL. "AirDrop and tap" is not a reliable launch path on iPad regardless of how the file is built. Reliable iPad paths are: (a) the same single file served from any static HTTPS host (for example GitHub Pages for this repo) opened in Safari, optionally "Add to Home Screen"; (b) a file-manager app with a full WKWebView (for example Documents by Readdle). Desktop browsers open the local file directly.
- Recommendation implemented in v2: keep the sibling-folder mode, and add a build flag that re-encodes and embeds all 267 clips so the one file is complete wherever it is opened. See 1.5.

### 1.2 Touch controls

This is the largest gap in v1.

- Spaceflight: steering and thrust exist only on WASD / arrows. On touch the only ways to move are: tap a planet or base (autopilot), tap empty space (autopilot to a point on the ecliptic), the quick-nav strip, or WARP. There is no manual flight at all on a tablet.
- Every tap on the space canvas sets an autopilot waypoint. A child trying to "drag to look" will instead keep re-targeting the ship.
- Surface walking: WASD only. On touch the player can tap terrain to auto-walk, or use the landmark list. One-finger drag orbits the camera, but there is no virtual stick, so the core verb (walk around a planet) is missing on iPad.
- JUMP is a `click` button (fires on release, 300 ms feel on some setups). JET uses pointer events correctly.
- No pinch zoom anywhere.
- Verdict: a floating virtual thumbstick is required for both modes, with right-side drag for camera and pinch for zoom.

### 1.3 `touch-action`, safe areas, orientation

- `html, body { touch-action: manipulation }` and `#game { touch-action: none }`. HUD overlays sit above `#game`, so swipes that start on a HUD gap can still scroll or zoom the page in Safari. `user-scalable=no` is ignored by iOS Safari since iOS 10, so double-tap zoom on HUD glass is possible.
- Safe areas: only `--safe-b` (bottom) is used. Top HUD, radar, surface panel, banner and discovery card ignore `safe-area-inset-top/left/right`. On an iPad with Stage Manager or an iPhone in landscape, the top-left HUD sits under the status area or rounded corners.
- Orientation: a plain `resize` listener. No `visualViewport` handling, no debounce. iOS fires `resize` before the final size on rotation, so the canvas can end up one rotation behind. `100%` height is used instead of `100dvh`.

### 1.4 iOS Safari audio

Three separate problems combine:

1. Activation events. iOS only treats `click`, `touchend`, `pointerup` (touch), and `keydown` as user activation. v1 calls `audio.unlock()` from `pointerdown` on the canvas and from `pointerdown` on the flight buttons. Those do not unlock on touch. It mostly works by accident because the title buttons use `click`.
2. One new `Audio()` per line. `SpaceSpeech._tryStaticAudio` creates a fresh `HTMLAudioElement` for every narration line. On iOS a media element that has never been played inside a gesture cannot start later from a timer or the render loop. Touchdown narration is triggered from the descent tick (render loop), autopilot narration from a tap that may be a `pointerdown`. These fail with `NotAllowedError`, then fall back to `speechSynthesis`, which on iOS also needs its first `speak()` inside a gesture. Net effect on iPad: narration often never plays.
3. No recovery. iOS suspends or "interrupts" the `AudioContext` when the app is backgrounded, a call comes in, or Control Center is opened. v1 only resumes inside `unlock()` on the next qualifying input, never on `visibilitychange`, and does not handle the WebKit `interrupted` state. Music and SFX silently die until the user happens to tap a `click` button.

Also: the Web Audio graph is silenced by the iOS ringer/silent setting unless `navigator.audioSession.type = 'playback'` (Safari 17+) is set. v1 does not set it.

### 1.5 External `narration-audio/` dependency and the best single-file strategy

Options considered:

| Strategy | Size impact | iOS reliability | Verdict |
| --- | --- | --- | --- |
| Sibling folder (v1) | 0 | Breaks when the HTML travels alone | Keep as default dev mode |
| Base64 of original 67 kbps m4a | +21 MB | Fine | Too big for AirDrop / Safari memory |
| Re-encode to 20 to 24 kbps AAC-LC, strip MP4 padding, base64 inline, decode lazily | +6.5 to 7.8 MB | Excellent: AAC-LC in MP4 is the most universally decodable format on Apple devices | Chosen |
| HE-AAC 16 kbps | +5 MB | Good on Apple, SBR artefacts on voice | Offered as flag |
| Opus/WebM | Smallest | Safari `decodeAudioData` Opus support is recent and inconsistent | Rejected |

Finding during the experiment: every `afconvert` m4a carries about 2.9 KB of `free` + `udta` atoms (4 KB header for an 18 KB clip at 24 kbps). Stripping them (and patching `stco` offsets) saves about 0.75 MB across 267 clips before base64. v2's build does this.

### 1.6 HUD crowding on tablet viewports

At 1024x768 (screenshot evidence in the v2 PR notes):
- Autopilot pill, banner, and top HUD all anchor at `top: 68px`; the pill covers the banner.
- Autopilot pill stays visible after "Land Now" or a warp: `warpToWorld` -> `enterPlanetSurface` clears `G.targetPos` but never calls `clearAutopilot()`, so the pill floats over the surface HUD and its buttons still act on space state. Confirmed bug.
- Surface: the 295 px landmark panel, the banner, and the keyboard hint strip compete for the same top-left and bottom-right corners. The keyboard hint is shown on touch devices.
- Space: telemetry pill, 18-item quick-nav strip, and two button clusters stack in the bottom 140 px, exactly where thumbs rest.

### 1.7 iPad GPU budget

- `antialias: true` on the renderer is wasted: every frame is drawn into a non-multisampled render target and then composited, so the default framebuffer MSAA never applies. You pay its memory and get aliased edges.
- DPR is clamped to 2 and the scene RT is full resolution. On an iPad Pro at 2732x2048 that is a 5.6 MP RGBA8 scene target plus two 1.4 MP blur targets, 6 full-screen passes, and 369 draw calls in space. Older iPads (A12/A13) will drop well below 60 fps, with no adaptation.
- No adaptive quality, no frame-time measurement, no reduced-bloom path.
- `PortraitRenderer` creates a second `WebGLRenderer` with `preserveDrawingBuffer` when the Space Log opens and never releases it. iOS limits live WebGL contexts and memory; a second context is a real risk.

---

## 2. Gameplay feel, pacing and delight

Strengths
- Very strong world list and real science. 18 worlds, 54 named landmarks with accurate facts, three difficulty ranks, reading passages that actually teach.
- Autopilot obstacle avoidance (radial + tangential push around planets) is clever and avoids deadlocks.
- Supercruise speed ramp plus FOV kick and chromatic warp make long trips feel fast.
- Per-world gravity and jump velocity give each surface a different bounce.

Gaps
- Flight is digital: fixed 2.6 rad/s yaw, no analog input, no camera look-around, speed jumps between modes. There is no camera shake or impulse on boost or slingshot.
- Accidental docking: in manual flight any base within 6.4 units hijacks the ship into a descent. Each base is ringed by crystals at 7.2 units, so collecting them often triggers an unwanted landing.
- Descent is 0.55 s and lerps the ship mesh toward the planet centre while the camera stays on `G.pos`; the ship flies away from the camera, then a hard cut. The landing moment, the emotional peak of the loop, is the weakest transition.
- Surface movement has no acceleration or deceleration, no analog magnitude, no air control model, no landing feedback, no shadow. In low gravity the player cannot judge height because nothing anchors the astronaut to the ground.
- Surface navigation: landmarks are 35 to 40 units away behind fog. Spawn view on Mars shows flat ground (screenshot). No compass or bearing indicator; the only guidance is the side list.
- Scanning is an instant key press. No build-up, no reveal. The most important "discovery" beat is flat.
- Challenges: answer D is never correct and B is correct 43% of the time, so children learn to pick B. One correct answer completes the world. Crystals are re-awarded every time the same question is answered (re-open the modal and repeat, infinitely farmable). After the last hard question, "Try Next Difficulty" wraps to easy. Wrong answers give no hint.
- Warp-gate options use `sort(() => rng() - 0.5)`, a biased shuffle.
- Progression: a world counts as explored after 1 landmark scan plus 1 quiz answer. There is no "world complete" celebration and no visible per-world progress on the surface.
- Radar hides completed bases (`if (b.freed) continue`), so finished worlds disappear from navigation; it is north-up with no heading cone or target line, and the 160 px canvas is drawn at CSS 132 px without DPR scaling (blurry on Retina).

## 3. 3D visual craft and audio polish

Strengths
- Custom lit planet shader with terminator tint, night lights for Earth, atmosphere shells, procedural nebula dome, multi-spectral starfield, ringed planets with radial UV remap. Good taste overall.
- Surface terrain shader with slope-based cliff blend, strata, micro normal perturbation and aerial fog is a real step above flat colours.
- Generative D-Lydian pad plus starlight motif is pleasant and on-theme.

Gaps
- Scene renders to an RGBA8 target, so HDR values (Sun x1.45, emissives) clip at 1.0 before bloom and ACES. Bloom threshold then mostly selects clipped white. Half-float targets would fix this; v2 keeps the 8-bit path for iPad bandwidth and documents it.
- No MSAA (see 1.7): sprite labels, rings and terrain silhouettes shimmer.
- No contact shadow for astronaut, ship or landmarks on surfaces.
- Surface sky is a 3-stop gradient with no sun disc on most worlds.
- Music uses `setInterval` against `AudioContext` time. Background tabs throttle timers while the audio clock keeps running, so chords bunch up on return. No ducking under narration: voice competes with pads.
- SFX are all one-shot oscillator blips; no footsteps, no jetpack loop, no scan build-up, no landing thud.

## 4. Architecture, bugs and resource leaks

### 4.1 Confirmed bugs

| # | Bug | Where | Impact |
| --- | --- | --- | --- |
| B1 | Context prompt `innerHTML` rebuilt every frame on the surface | `05-game.js updateSurfaceContextPrompt` | The "[E] Scan" button is replaced between `pointerdown` and `click`, so taps on iPad often do nothing. 60 DOM rebuilds/s. |
| B2 | Autopilot pill survives warp / Land Now | `warpToWorld`, `enterPlanetSurface` | Stale HUD over the surface (screenshot) |
| B3 | Accidental docking while manually flying | `updateRun` roam docking loop | Unwanted landings near crystal rings |
| B4 | Answer index bias (D never correct) | `01-data.js` | Pedagogy |
| B5 | Infinite crystal farming from repeated correct answers | `renderChallengeModal` | Economy |
| B6 | Biased shuffle in warp gates | `generateWarpGateQuestion` | Minor |
| B7 | Movement keys still steer ship while Star Chart is open | `updateRun` | Minor |
| B8 | Radar hides completed worlds | `drawRadar` | Navigation |
| B9 | Audio unlock on non-activating `pointerdown` | `bindAction`, canvas | iOS audio |
| B10 | New `Audio()` per narration line | `SpaceSpeech` | iOS narration failure |
| B11 | No `AudioContext` resume after interruption | `SpaceAudio` | iOS audio death |
| B12 | Descent camera does not follow the ship | `updateRun` descent | Landing feel |
| B13 | Save written to `localStorage` on every crystal pickup | many | Jank on low-end devices |
| B14 | Resize handled once per event, no `visualViewport` | `05-game.js` | Rotation glitches |

### 4.2 Resource leaks (measured)

- Surface `enter()` calls `worldGroup.clear()` without disposing anything. Each visit allocates a new 77x77 terrain geometry, terrain `ShaderMaterial`, 280-radius sky sphere, star `Points`, ring canvas texture, 5 to 7 badge `CanvasTexture`s, `CircleGeometry`, scan-beam geometry and material, rock `InstancedMesh`, weather geometry, and fresh `SpaceshipModel` / `AstronautModel` / companion meshes with unshared `MeshBasicMaterial`s. Measured: +188 GPU buffers, +39 textures after 10 visits.
- `startVoyage` builds 18 new `SpaceBaseEncounter`s each run (badge textures, beam geometry, basic materials) and `clearMissionBases` only removes them from the scene.
- `clearRunObjects` drops warp gates without disposing per-gate `TorusGeometry`, `CircleGeometry` and number-sprite canvas textures.
- Hangar `ship.build()` / `astronaut.build()` call `clear()` and leak the previous materials (including the unique visor shader).
- `PortraitRenderer` second WebGL context (see 1.7).

### 4.3 Dead code

`SpellKeyboard` and `KB_LAYOUTS` (~135 LOC), `hasPower` / `nextUnlockablePower` / `grantPower`, `easeOutBack`, `G.bubble`, `G.lastNewWords` (always empty), `SpaceBaseEncounter.getFriendWorldPos` and `bubble`, `b.isMath`, and every `miniGame.engine` config (19 blocks; the mini-games no longer exist, only `miniGame.landmark` is read).

### 4.4 State machine

`G.state` (title, diffpick, hangar, codex, run) and `G.phase` (roam, descent, surface, liftoff) are string fields, but modal state (`challengeOpen`, `starChartOpen`, autopilot target, `activeGate`, `discoveryTimer`) lives in independent booleans that each transition must remember to reset. B2 is the direct result. v2 routes HUD visibility through one function keyed on `(state, phase, modal)` and resets transient state in a single `resetTransient()`.

### 4.5 Accessibility

- Modals have no `role="dialog"`, `aria-modal`, or focus management; Escape works but focus stays behind the modal.
- Banner and discovery card are not live regions, so screen readers miss them.
- No visible `:focus-visible` styles; keyboard players cannot see focus.
- No `prefers-reduced-motion` handling for entry flash, warp aberration, and camera motion.
- Challenge answers are mouse/touch only (no 1 to 4 / A to D keys).
- Emoji-only buttons (mute, home) have `aria-label`s; good.

---

## 5. Top strengths

1. Content: 18 worlds, 54 accurate landmarks, 108 multi-format questions, real reading comprehension.
2. Honest single-file build with syntax checks and an embedded font.
3. Distinctive shader work (planets, atmospheres, terrain, nebula) on a tiny budget.
4. Clever autopilot with obstacle avoidance and supercruise.
5. Six-voice pre-generated narration with a deterministic text-keyed manifest.

## 6. Top gaps (priority order)

1. No manual movement on touch (no thumbstick) in either mode.
2. iOS narration and music silently fail (activation events, per-line elements, no interruption recovery).
3. Surface prompt rebuilt every frame (B1) breaks the primary touch action.
4. GPU leak on every surface visit and run restart.
5. No adaptive quality; wasted MSAA; 6 passes at full DPR on iPad.
6. Landing and scanning, the two peak moments, have the weakest feedback.
7. Answer-position bias and farmable rewards undercut the educational loop.
8. Narration not portable with the single file.

Each of these is addressed in `src-v2/` (see `src-v2/README.md`).
