# Solar System Odyssey v3

v3 builds on v2 (commit 3b49b71) with two goals: make it look breathtaking and make it more fun. v1 (`src/`, `CosmicSpellExplorer.html`) and v2 (`src-v2/`, `CosmicSpellExplorer-v2*.html`) are unchanged. Everything from v2 carries over: 18 worlds, 54 landmarks, 3 ranks, 18 real photos with the lightbox, the 267 Kokoro narration clips, iPad touch controls and the 3 quality tiers.

## Build

```sh
node src-v3/build.js                  # CosmicSpellExplorer-v3.html
node src-v3/build.js --embed-audio    # CosmicSpellExplorer-v3-portable.html
```

The build flags (`--embed-audio=N`, `--codec=aach`) and the audio size trade-offs are the same as in v2. See `../src-v2/README.md`.

## Outputs and sizes (measured)

| File | Bytes | Narration |
|---|---|---|
| `CosmicSpellExplorer-v3.html` | 2,381,362 | sibling `narration-audio/`, else the device voice |
| `CosmicSpellExplorer-v3-portable.html` | 10,179,821 | all 267 clips embedded |

Both files embed the 18 photos. The game code is 495 KB across 35 modules, up from 349 KB in v2.

## Controls added in v3

| Action | Keyboard | Touch |
|---|---|---|
| Hover-rover on or off (rocky surfaces) | V | ROVER / EXIT button |
| Rover turbo | jetpack key (Shift) | TURBO button (JET becomes TURBO while driving) |
| Drop probe from anywhere on a deck (Jupiter, Saturn, Uranus, Neptune, Sun) | P | PROBE button (shown on landing) |
| Telescope photo | T | PHOTO button |
| Go to the active mission | GO on the mission card | GO on the mission card |
| Hangar Gear upgrades mid-run | Gear button (Esc returns) | Gear button |

## v3-final: what came from each build

`v3-final` starts from `v3-opus-mini` and folds in the best parts of `v3-neon-xhigh`.

- **Kept from v3-opus-mini:** the planet GPU shaders (Earth city lights, clouds, oceans, cratered Moon, Saturn ring shadow), the delta-wing twin-nacelle ship, the compact 3-ring orbital bases with no cones, the Mars sun halo, lens flare, ridges and dark dust devils, the 35-module layout and the flat GPU disposal, and the Space Log fixes.
- **Ported from v3-neon-xhigh:**
  - Rover look: open cockpit with the seated astronaut, roll cage, windshield, 4 articulated hover pods (front pair steers), spinning radar dish, headlights, tail lights and thruster sparkles. Built without cone geometry.
  - Drop probe: launch from anywhere on a deck. The probe arcs over the nearest open rim and dives through 3 real cloud layers. The LIVE DEEP PROBE card shows depth, pressure, wind, temperature, the 3 layers with checkmarks and the crystal reward.
  - HUD: the Gear button and a GO pill on the mission card.
  - Ship: red port and green starboard wingtip strobes with a white anti-collision strobe, plus visible gear (telephoto turret, gold afterburner rings, sweeper ring).
  - Skies: colossal ringed Saturn over Titan; Io and Europa large in Jupiter's amber sky. Hero sky bodies can be front-lit (`frontLit`) so they do not show as black discs against a low sun.
  - Cloud decks: bridges run rim to rim, so no guide lines cross the deck floors.
- **Fixes in both builds:**
  - Rover chase camera keeps the rover in the lower-centre third, well above the bottom buttons. The touchdown establishing shot keeps the astronaut in frame.
  - Banner layout: the banner sits in a centre lane (`max-width: min(560px, 100vw - 652px)`), and the right-side cards (mission tracker, probe card, discovery card, photo card) are stacked top-down by `layoutRightStack()` in `05j`, so none of them overlap. Verified at 1024x768, 1280x800 and 1440x900.
  - Fewer shard clusters around Earth so the launch view is cleaner.

## What is new in v3

### Must-fix bugs
- `isPhotoUnlocked()` also checks `SAVE.friends`, so photos of friend worlds (Halley, Ceres and others) unlock.
- The Space Log and the codex show "Halley's Comet" through a new `displayName` field. `worldName` is unchanged, so the narration keys still match.
- The telescope prefers worlds that have not been photographed yet.
- The quick-nav bar has left and right arrows and edge fades that show when more items can scroll into view.
- Mars touchdown framing: landing now plays a 3.6 s establishing shot from behind and above the astronaut toward the hero landmark (Olympus Mons), then hands over to the normal camera.

### Visuals
- **Procedural planet shaders** (`02c`, `02d`): every planet and moon uses a GPU shader with fbm terrain, bands, storms, ice caps, city lights, clouds, Fresnel atmosphere shells and Saturn's ring shadow. Ring materials have dust gaps and planet shadow.
- **Sun:** animated granulation, corona sprite, and a screen-space lens flare in the post pass (streak, starburst, halo, 5 ghosts). The flare fades when the Sun is behind a planet in space, or behind terrain on a surface (heightfield march).
- **Cones and pyramids removed:** no `ConeGeometry` remains in space or on surfaces. Spike landmarks are rounded peaks, and crystal landmarks are clusters of shards.
- **New hero ship and EVA astronaut** (`02b`): layered hull, canopy, engine glow, suit with helmet visor and backpack, walk, jump and drive poses.
- **Hero vistas** (`06f`): each world has its own sun angle, sky colors and sky props. Phobos crosses the sky over Olympus Mons, Saturn and its rings hang over Titan, Jupiter and Io fill the sky on Europa, auroras ripple over Earth, prominences arc from the Sun's surface, and Charon, Earthrise and other companions appear where they belong. Venus has lightning in its clouds.
- **Lighting:** terrain has baked contact shadows and ambient occlusion (`aShade`, raymarched once at load), rim light, sky and ground fill, and sun haze in the fog. Rocks are instanced with the same lighting.
- **Space bases** have docking rings and blinking approach lights.

### Fun
- **Hover-rover** (`06d`): drift grip, boost, jumps and crest launches, pitch and roll on slopes, dust trails, a chase camera and a ground light pool. A mission event fires every 60 m driven.
- **Surface toys** (`06e`): geysers on Europa, Pluto, Ceres, Eris, the comet and Earth lift you high into the air. Mars has 3 roaming dust devils and Venus has vents.
- **Drop probe** on the gas giants and the Sun: launch from anywhere on a deck; the probe arcs over the nearest rim and dives through 3 cloud layers while the LIVE DEEP PROBE card streams depth, pressure, wind and temperature. A complete run gives +12 crystals.
- **Halley tail surfing:** flying inside the comet's tail gives speed and streaks. Ice shards in the tail can be scooped up in combos for bonus crystals.
- **Active Missions** (`05i`): a tracker card always shows one of 16 short missions (land on Mars, drive 300 m, ride a geyser, drop a probe, photograph a world and others). Missions pay crystals, rotate automatically and can be skipped. GO (or tapping the card) sets the autopilot to the mission's world, from space or from another world's surface.
- **Hangar Gear** (`04d`): 5 low-cost items bought with crystals: Turbo (rover), Telephoto (longer telescope range and faster framing), Afterburner (longer boost), Geyser Jets (stronger lift) and Sweeper (bigger crystal magnet).

## Getting it onto an iPad

| Method | Narration | Notes |
|---|---|---|
| Static HTTPS host (GitHub Pages, Netlify, any web server) with `narration-audio/` next to the HTML | Kokoro clips | Best option. Add to Home Screen for full screen. |
| Portable HTML opened from the Files app in a browser or file-manager app that runs JavaScript | Kokoro clips (embedded) | One file. Works offline. |
| `CosmicSpellExplorer-v3.html` alone | Device voice | Detects the missing folder once, then uses Web Speech. |
| Quick Look preview (tapping the file in Files or Mail) | Not reliable | Quick Look does not reliably run scripts or WebGL. Use a browser instead. |

## Carried over from v2

### iPad and touch
- **Controls:**
  - A virtual thumbstick appears under the left thumb. It is analog, with a dead zone and a response curve.
  - Dragging on the right side moves the camera. Pinch or the mouse wheel zooms.
  - A quick tap sets the autopilot target in space, or walk-to on a surface. A drag never counts as a tap.
  - Touch UI turns on with the first real touch. It can also be pinned on or off in Settings.
- **Layout:**
  - Space actions sit in a cluster under the right thumb. Surface jump and jetpack use large buttons.
  - Keyboard hints are hidden in touch mode, and the surface mission panel can be collapsed.
  - The autopilot pill and the banner no longer overlap. The compass and the banner have fixed slots.
- **Page behavior:**
  - `touch-action: none` is set on the canvas.
  - `env(safe-area-inset-*)` is applied on every edge, and the page uses `100dvh`.
  - Resize, `orientationchange` (re-measured after 350 ms) and `visualViewport` changes are all handled.
  - The page itself never zooms or scrolls (`touch-action: none` on the body), while scrollable panels keep native panning.
- **Adaptive quality:**

  | Tier | DPR | MSAA | Bloom resolution | Blur passes |
  |---|---|---|---|---|
  | low | 1.0 | off | 1/4 | 1 |
  | medium | 1.5 | 2x | 1/4 | 1 |
  | high | 2.0 | 4x | 1/2 | 2 |

  - Tablets start at medium and desktops start at high.
  - The tier steps down when frames average over 21.5 ms for 1.2 s, and steps up after 9 s under 17.6 ms. It stops stepping up after two step-downs.
  - The tier can be fixed with `?q=low|medium|high` or in Settings.
  - MSAA now lives on the scene render target. v1 asked for renderer antialiasing, which had no effect because the scene was drawn offscreen.

### Audio on iOS
- **Unlock:**
  - Unlock runs on `click`, `pointerup`, `touchend` and `keydown`, in the capture phase. iOS does not count `pointerdown` as a user gesture, so v1's unlock on `pointerdown` often failed (B9).
  - `navigator.audioSession.type = 'playback'` keeps sound playing when the silent switch is on.
  - The AudioContext resumes after `visibilitychange` and after interruptions (B11).
- **Narration:**
  - One `<audio>` element is primed inside the first gesture and reused for every line (B10).
  - Embedded clips play through `decodeAudioData` on the voice bus, which has no gesture rules. They fall back to a Blob URL on the primed element.
  - A missing `narration-audio/` folder is detected once and not retried.
  - The device voice (Web Speech) is primed in the same gesture.
- **Mixing:**
  - Music is ducked while narration plays.
  - Music uses a lookahead scheduler on the audio clock, so timers no longer drift.
  - New sound effects: footsteps, landing thud, jump, jetpack loop, scan sweep, atmospheric entry and world-complete fanfare.

### Real photos and facts
- **Photos:** one real public-domain photograph per world, from Wikimedia Commons. The sources are NASA, ESA, JPL, STScI/Hubble, SDO, MESSENGER, Mariner 10, Apollo 17, LRO, Viking, Dawn, Galileo, Cassini, Voyager 2 and New Horizons. Credits, links and licenses are in `../real-images/CREDITS.md`, and the raw metadata is in `../real-images/sources.json`.
  - Each photo is labeled with the spacecraft or telescope, the year and a credit line. There are three kinds: spacecraft photograph (13), telescope photograph (Jupiter from Hubble, Halley from the ground) and real telescope frame with the world unresolved (Haumea, Makemake, Eris). No artist's impressions are used.
  - The photos are optimized with `sips` to 386-900 px and 17-72 KB each (893,237 B for all 18), with no upscaling. They are embedded as base64. At runtime each one is turned into a Blob URL once (`photoUrl()` in `01c-world-photos.js`), so the large strings never pass through `innerHTML`.
- **Where photos appear:**
  - The Space Log is now a photo gallery. A photo unlocks when you capture it with the telescope, land on the world or scan a landmark there.
  - The Planetary Data Sheet in the challenge modal.
  - Star Chart cards.
  - The approach telemetry card shows a thumbnail.
  - The telescope capture card.
- **Lightbox:** tap any photo to open it full screen. Tap to zoom to 2.4x at the tap point and drag to pan. Esc, Enter, the close button or a tap on the backdrop closes it.
- **Facts:** `WORLD_FACTS` adds three records, "What if you stood there?" and the spacecraft visitors for each world, plus a gravity-assist lesson for each planet. Moon counts were updated: Jupiter 97, Saturn 274, Uranus 29.

### Spacious layout
- All orbit radii are scaled by `ORBIT_SCALE = 1.75`, and moon distances by `MOON_SCALE = 1.35`. Mercury is at 59.5 units, Neptune at 451 and Eris at 668.5. The smallest clear gap between neighboring orbits is 22.3 units.
- The asteroid belt, the Kuiper belt, Vesta, Pallas, the comet path and the debris clusters are spread to match. The starfield and nebula follow the camera, and the camera far plane (2600) and fog (900-2100) were pushed out.
- Speeds were retuned to match: manual cruise 38, fast 66, and supercruise of `clamp(70 + dist * 0.62, 90, 290)` when the target is more than 50 units away.
- **Destination pip:** a small diamond marks the autopilot target, or the next base, with its name and ETA. When the target is off screen the pip becomes an arrow at the screen edge. It hides within 14 units.
- **Orrery Radar:** uses a square-root radial scale, so the inner planets stay readable while the outer worlds still fit.

### Space gameplay (number-puzzle rings removed)
- **Removed:** the number-puzzle warp-gate rings, the number sprites and the slingshot pads (`addMathWarpGate`, `addSlingshotPad`, `makeNumberSprite`, `generateWarpGateQuestion`, `TRIVIA_MATH_GATES`, and `warpGates` in `DIFF_CONFIG`). Puzzles now appear only at the planetary bases.
- **Telescope capture (T key or PHOTO button):**
  - The button appears when a world is in range. The range is `max(48, radius * 6)` from the surface.
  - Pressing it swings the camera to the target and narrows the field of view to 28 degrees. A viewfinder frames the target for 1.1 s, then the shutter fires.
  - The capture card shows the real photo and its credit. The first capture of each world gives +15 crystals and +1 star and unlocks the photo in the Space Log.
  - If the target leaves range during framing, the capture is cancelled.
- **Gravity assists:**
  - Each of the 8 planets has a golden arc just outside its rings or surface. The arc fades in during manual flight within 34 units, and always faces the ship.
  - A tangential skim through the band at more than 12 speed gives a boost, raises speed to at least 80, gives +6 crystals and shows a short lesson about real gravity assists. A radial dive does not count.
  - Each planet has a 25 s cooldown. Autopilot never triggers assists.
- **Narration:** no new spoken lines were added. A first capture plays the world's existing Space Log clip (`[worldName, fact]`, already in the Kokoro manifest). Banners and cards are text only.

### Gameplay and UX
- **Flight and landing:**
  - Manual flight shows a "Land on X" prompt (E or a button) instead of docking you whenever you pass a base (B3). Autopilot still docks on its own.
  - Landing is a 1.4 s descent: the camera follows the ship, the screen shakes, re-entry sparks fly and the view whites out before touchdown (B12).
- **Surface:**
  - Walking keeps your analog speed and reads camera-relative input.
  - Jumping has coyote time and a jump buffer, falls faster than it rises, squashes on landing and casts a blob shadow.
  - Falling through a cloud deck respawns you at the landing pad.
  - A compass strip points to the landmarks, the base and the ship.
- **Scanning and progress:**
  - Scanning charges for 1.15 s, with a progress ring on the prompt. It cancels if you walk away.
  - The prompt is rebuilt only when its state changes, so taps no longer land on a button that was just replaced (B1).
  - A world is complete after 3 landmark scans plus a correct challenge answer. Completion plays a celebration and gives +25 crystals and an unlock.
  - The radar keeps completed worlds on the map in green and draws a dashed autopilot line (B8).
- **Challenges:**
  - Answer order is shuffled for each question (B4; v1 never used D).
  - Keys 1-4 and A-D answer, and Enter moves on.
  - After two misses, one wrong option is removed as a hint.
  - Crystals are awarded only for the first solve of each question (B5).
  - Progress dots show where you are, and a summary appears at the end of a rank instead of silently wrapping.
  - The Star Chart releases the stick and keys while it is open (B7).
- **Saving:**
  - Saves are debounced (400 ms) and flushed on `pagehide` and when the page is hidden (B13).
  - The save key is `sso.save.v2b`, and v1 saves are migrated.

### Architecture, bugs and leaks
- **GPU leaks:** v1 never freed surface worlds, models or bases. v2 registers shared GPU resources in `SHARED_GPU`, and `disposeTree`/`disposeChildren` free everything else.
  - Measured: GPU buffer and texture counts stop growing after the first visit to each world. Fifteen more surface visits added 0 buffers and 0 textures. In v1, ten visits added 188 buffers and 39 textures.
- **Fewer GL contexts:** the Space Log shows real photos instead of 3D portraits, so the page uses one WebGL context.
- **DOM writes:** the DOM is written only when a value changes. The searches for the next base and the nearest body run every 0.25 s instead of every frame.
- **Code layout:** modules were split along domain lines. `resetTransient()` closes every overlay and clears every input latch on each phase change.
- **Startup:** the game waits up to 1.2 s for the embedded font, and shows a clear message if WebGL is unavailable.

## Module order

See `JS_FILES` in `build.js`. New in v3: `02c-planet-shaders`, `02d-planet-materials`, `02e-models-props`, `03b-space-fx`, `03c-comet-radar`, `04d-gear`, `06d-rover`, `06e-surface-toys`, `06f-surface-vista`, `06g-surface-camera`, `05i-missions`, `05j-v3-hooks`, and `styles-v3.css`. The rover, toys, vista, camera and comet modules are mixins added to their classes with `Object.assign(X.prototype, {...})`. Mixins use methods instead of getters, because `Object.assign` copies a getter's value.

The modules are joined into one function scope, so a module's top-level `const` values are not available until that module has run. Modules that use another module's values at load time must come after it.

Known limits: `01-data.js` and `05-game.js` are still over 500 lines. They are mostly v1 data tables and game flow, and splitting them was not worth the risk in this pass.
