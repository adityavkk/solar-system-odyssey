# Solar System Odyssey v2

v2 is an upgrade of v1. `src/` and `CosmicSpellExplorer.html` are unchanged. All content carries over: 18 worlds, 54 landmarks, 3 ranks and the 6-voice Kokoro narration. v2 adds real NASA/ESA photographs of all 18 worlds, a more spacious solar system and new space gameplay (telescope capture and gravity assists) in place of the number-puzzle rings. See `../AUDIT-v1.md` for the findings this version addresses.

## Build

```sh
node src-v2/build.js                     # CosmicSpellExplorer-v2.html (about 2.1 MB)
node src-v2/build.js --embed-audio       # CosmicSpellExplorer-v2-portable.html (about 9.6 MB)
node src-v2/build.js --embed-audio=20    # smaller portable build (about 8.4 MB)
node src-v2/build.js --embed-audio=16 --codec=aach   # HE-AAC, about 7.3 MB (see trade-offs)
```

The build uses only `vendor/` and Node. `--embed-audio` uses macOS `afconvert`. If `afconvert` is missing, it embeds the original clips without re-encoding them. Re-encoded clips are cached in `.cache/narration-<codec>-<kbps>/`. Both builds embed the 18 photos from `real-images/optimized/` as base64 (872 KB of JPEG, 1163 KB as base64).

## Outputs and sizes (measured)

| File | Bytes | Narration |
|---|---|---|
| `CosmicSpellExplorer.html` (v1, unchanged) | 955,681 | sibling folder only |
| `CosmicSpellExplorer-v2.html` | 2,243,272 | sibling `narration-audio/`, else the device voice |
| `CosmicSpellExplorer-v2-portable.html` | 10,041,727 | all 267 clips embedded |

Both v2 files include the 18 photos (1.16 MB of base64). The audio settings table below lists the portable size without the photos; add about 1.2 MB.

Size of the portable build at each setting (267 clips, 1783 s of speech, 15.23 MB of source m4a at about 67 kbps):

| Setting | Audio bytes | HTML total | Notes |
|---|---|---|---|
| AAC-LC 24 kbps CBR (default) | 5.57 MB | 8.41 MB | Clean speech. Decodes everywhere. |
| AAC-LC 20 kbps CBR | 4.71 MB | 7.27 MB | Slightly duller sibilants. Still clear for narration. |
| HE-AAC 16 kbps CBR | 3.84 MB | 6.10 MB | Smallest. HE-AAC decode in `decodeAudioData` is less certain on older WebKit, so it is not the default. |

How the size is reduced:
- The clips are mono 24 kHz. Re-encoding at 24 kbps CBR (`afconvert -f m4af -d aac@24000 -b 24000 -s 0`) cuts them to about 37% of the source size. `-s 3` (VBR) ignores `-b`, so the build uses CBR.
- `afconvert` writes a 2.6 KB `free` atom and a 250 B `udta` atom into every file. The build removes both and rewrites the `stco` chunk offsets so the files stay valid. This saves about 0.77 MB before base64. All 267 slimmed clips decode in Chrome, and `afinfo` reads them correctly.
- Base64 adds 33%. Three.js (522 KB), the font (39 KB), CSS (37 KB) and game code (349 KB) add about 0.95 MB.

## Getting it onto an iPad

| Method | Narration | Notes |
|---|---|---|
| Static HTTPS host (GitHub Pages, Netlify, any web server) with `narration-audio/` next to the HTML | Kokoro clips | Best option. Add to Home Screen for full screen. |
| Portable HTML opened from the Files app in a browser or file-manager app that runs JavaScript | Kokoro clips (embedded) | One file. Works offline. |
| `CosmicSpellExplorer-v2.html` alone | Device voice | Detects the missing folder once, then uses Web Speech. |
| Quick Look preview (tapping the file in Files or Mail) | Not reliable | Quick Look does not reliably run scripts or WebGL. Use a browser instead. |

## What changed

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

`01-data`, `01b-platform`, `02-materials-textures`, `02b-models`, `03-solar-world`, `04-audio-save`, `04b-narration`, `04c-hangar-codex`, `07-postfx`, `06-surface-specs`, `06b-surface-world`, `06c-surface-builders`, `08-touch-controls`, `09-space-gameplay`, `05b-hud-ui`, `05e-challenge`, `05f-progress`, `05g-photo-ui`, `05-game`, `05d-flight`, `05h-space-events`, `05c-input-boot`. `01c-world-photos` comes after `01b-platform`.

The modules are joined into one function scope, so a module's top-level `const` values are not available until that module has run. Modules that use another module's values at load time must come after it.

Known limits: `01-data.js`, `02-materials-textures.js`, `03-solar-world.js` and `05-game.js` are still over 500 lines. They are mostly v1 data tables and procedural textures, and splitting them was not worth the risk in this pass.
