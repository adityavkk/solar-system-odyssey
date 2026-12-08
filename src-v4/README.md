# Solar System Odyssey v4: EVE Odyssey

v4 builds on v3-final (commit `ebaeafb`). The idea is "EVE Online meets the real Solar System": a quiet, monumental space view, minimal hairline UI, and real distances. v1, v2 and v3 sources and HTML files are unchanged. Everything from v3 carries over: 18 worlds and surfaces, 54 landmarks, gravity assists, telescope photos with the lightbox, missions, gear, the rover (V), geysers, dust devils, drop-probes (P), the 267 Kokoro narration clips, 18 real photos, iPad touch controls and the 3 quality tiers. See `../src-v3/README.md` for the v3 details.

## Build

```sh
node src-v4/build.js                  # CosmicSpellExplorer-v4.html
node src-v4/build.js --embed-audio    # CosmicSpellExplorer-v4-portable.html
```

## Outputs and sizes (measured)

| File | Bytes | Narration |
|---|---|---|
| `CosmicSpellExplorer-v4.html` | 2,606,582 | sibling `narration-audio/`, else the device voice |
| `CosmicSpellExplorer-v4-portable.html` | 10,405,037 | all 267 clips embedded |

The game code is 667 KB across 47 modules.

## Space

- **Overview** (right side, collapsible): tabs All, Worlds, Sigs and Sites. The selected item bar offers Warp, Orbit, Photo and Land. Distances use real units: AU between worlds, km near a target.
- **Ship HUD** (bottom center): a semicircle with speed, a capacitor arc and a warp spool arc. The modules are Warp, Orbit, Boost, D-Scan, Scan (telescope) and Land.
- **Warp drive**: Align, then Spool, then Warp through a converging tunnel. The readout shows real AU/s. You arrive on the day side of the target.
- **Orbit**: an automated orbit around the selected object. The camera orbits freely in 360 degrees. After 3 seconds without input it slowly recomposes so the ship and the target are both in frame.
- **D-Scan (X)**: an expanding scan shell. It reveals 8 hidden signatures: Voyager 1 and 2, JWST at L2, Parker Solar Probe, Halley's Comet, the Enceladus plume, Ceres Occator and 16 Psyche. Undiscovered signatures are not drawn.
- **Tactical Overlay (O)**: off by default. It shows hairline range rings, orbit tracks and velocity and target vectors at a constant pixel width.

## Surfaces

- **Movement**: damped animation poses, a gait that keeps its phase, a slope snap that keeps the walker grounded, and a lazy chase camera that swings behind you while you move.
- **Resonance Lock scan (E or SCAN)**: a ring shrinks toward the landmark. Press when it crosses the green band. You need 3 locks. Each perfect lock pays bonus crystals.
- **Survey Route**: scanning a landmark unlocks a 6-gate route around it. The gates need running, jumping and jetpack flight. You have 60 seconds. Gold, silver and bronze medals pay 15, 10 and 6 crystals. The best medal per landmark is saved.

## Mission Control Ops (challenges)

The old quiz is now a timed run of 6 cards:

- 3 cards from the world's question bank. The field log is blurred until your first miss.
- Gravity scale: what a 30 kg reading on Earth shows on this world.
- Radio light-lag: minutes for a signal to reach this world.
- Rank: order 4 worlds by distance from the Sun or by size.
- Decode the signal: spell a landmark name from letter tiles. Hard mode adds decoy tiles.

Each card has a timer: 40, 30 or 22 seconds by rank. A first-try answer scores 100 points plus 4 per second left, times the streak multiplier, which goes up to x3. The grade is S, A, B or C. Crystals and the best score per world are saved. Keys: 1-4 or A-D, letters for tiles, Backspace, Enter.

## Controls added in v4

| Action | Keyboard | Touch |
|---|---|---|
| Warp to selected (again to cancel) | Q or Enter | WARP |
| Orbit selected | C | ORBIT |
| Next target | Tab | Overview row |
| Telescope photo or signature scan | T | SCAN |
| D-Scan | X | D-SCAN |
| Tactical Overlay | O | TACTICAL |
| Scan lock on a surface | E | SCAN |

## Layout

The files concatenate in the order of `JS_FILES` in `build.js`. The v4 modules are:

- `10a-eve-units.js`: real AU and km distance mapping.
- `10-eve-signatures.js`, `10d-eve-sig-models.js`, `10e-eve-sig-scanner.js`: the signature catalog, models and D-Scan.
- `10b-eve-warp-tactical.js`, `10g-eve-orbit-tactical.js`: the warp tunnel and drive, the orbit pilot and the tactical overlay.
- `10c-eve-hud.js`, `10f-eve-hud-flight.js`: the Overview and the ship HUD with brackets.
- `05l-game-flow.js`, `05m-flight-roam.js`: game flow and the space update loop, split out of `05-game.js` and `05d-flight.js`.
- `06h-survey-route.js`: Survey Route gates.
- `05k-ops-puzzles.js`, `05e-challenge.js`: Mission Control Ops.
- `styles-v4.css`, `styles-v4-hud.css`, `styles-v4-ops.css`.

## Verification

Headless Chrome (`--headless=new --disable-extensions`, focus emulation) at 1440x900, 1280x800 and 1024x768 on desktop, and at 1440x900, 1180x820 and 1024x768 with iPad touch emulation. Both builds were tested. The run covered space, the tactical overlay, D-Scan, warp to Saturn, Voyager 1, JWST, the Sun, Earth, the Mars surface with scan, route, Ops and rover, Titan, and the Jupiter deck with a probe. Result: 0 JS errors, 0 console errors, 0 WebGL errors and no HUD overlaps.
