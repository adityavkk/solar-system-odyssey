# Solar System Odyssey v5 (`src-v5/`)

Zero-dependency offline single-file 3D space, planetary surface, rocket launch, and deep-sky exploration game compiled from 59 modular JavaScript files + Three.js r170, 18 embedded real NASA/ESA photographs, and 267 Kokoro v1.0 narration clips.

Prior versions (`src/`, `src-v2/`, `src-v3/`, `src-v4/`, and all `CosmicSpellExplorer*.html` v1–v4 outputs) remain completely untouched.

## What's New in v5

### 1. Core Flight, Camera & Articulated IK Astronaut
- **4 Space Camera Modes (`V`) + 3D Interactive Cockpit Interior (`15-v5-cockpit-ride.js`):** Auto-follow **Chase** (default, zero click-drag required), Freelancer-style **Cursor-Steer**, first-person armored **3D Bridge Cockpit** (114-mesh interior with 3 live `CanvasTexture` MFDs — Nav Radar, Flight Telemetry, Dest Brief — animated HOTAS stick & dual throttle levers w/ suit-colored pilot cuffs, 12 blinking overhead LEDs, `±73°` free drag head-look, double-click recenter), and **EVE 360° Free-Orbit**, plus optional pointer-lock mouse-look and native HTML5 Gamepad API support.
- **Guided 33-Stop Scenic Grand Tour Ride Mode (`Y` / `Ride` / Title CTA):** Sit back in the 3D cockpit while autopilot warps and orbits across 33 curated stops (including *ISS, Hubble, Rosetta & Comet 67P, Lucy & Eurybates, Io, Ganymede, Callisto, Mimas, Enceladus, Iapetus, Miranda, Triton, Charon, 50000 Quaoar, Arrokoth, Sedna, 1I/ʻOumuamua, 2I/Borisov, JWST, Voyager 1*, and all major planets) with live narration, Prev/Pause/Next/Photo/Land/Fly Manual controls, and orbital front-framing. Also includes a **Rocket Ascent Crew-Cockpit Camera (`V`)** during Earth spaceport launches.
- **True 3D 6-Axis Flight:** `Space` / `F` climb & dive, `,` / `.` lateral strafe, **Flight Assist / Newtonian Drift (`H`)** with white cold-gas RCS thruster puffs, and soft target-lock framing bias.
- **Articulated Multi-Joint Astronaut (`02f-astronaut-v5.js`):** Analytical 2-bone law-of-cosines foot IK on slopes, world-gravity gaits (Earth/Venus crisp bipedal `highG`, Mars/gas-giant athletic lope `medG`, Moon/Europa/Titan/dwarf Apollo two-foot bunny-hop `lowG`), procedural GLSL woven ripstop suit + ribbed bellows + planetary regolith boot dust, sky-reflecting visor shader (with `clearVisor` glass mode), volumetric twin headlamps, 64-instance fading terrain-aligned boot footprints (`FootprintTrail`), and floating AI shoulder probe (`CompanionDrone`).
- **3× Larger Walkable Terrain:** Surface exploration clamp expanded from `±68` to `±118` across the full `320×320` sculpted worlds with softened rover slope pitch/roll.

### 2. Cross-Disciplinary Interactive Learning Engine (`11b` & `11c`)
- **7 Mix-and-Match Knowledge Tracks:** Space & Astronomy, Earth & Geography, Physics & Chemistry, Math & Estimation, Word Roots & Language, Biology & Nature, and History/Art & Music.
- **4th Explorer Rank (`Deep Dive` / `adult`):** Alongside *Space Cadet*, *Star Pilot*, and *Commander*.
- **Pre-Landing Descent Clearance:** Non-blocking radio micro-prompt during atmospheric entry (`+12 ◆` pinpoint landing bonus when right; safe touchdown + 1-line explanation on miss, skip, or timeout; `Auto: ON/OFF` toggle).
- **6 Tactile Ops Formats:** Estimation Slider (with Great/Close tolerance bands), animated proportional Visual Scale Duel, "Where on Earth?" Orbital Pinpoint canvas map (Haversine km distance), continuous `380–750 nm` Spectral Barcode matcher, playable Web Audio Voyager Golden Record tuner, and Apollo-13-style branching Mission Control Dilemmas.

### 3. Playable Earth Spaceports, Historical Rocket Launches & Living Orbital Station (`12`, `12b`, `12c`)
- **6 Global Spaceports:** Kennedy LC-39A, Baikonur Site 1/5, Kourou ELA-3, Satish Dhawan (Sriharikota), Tanegashima, and Cape Canaveral SLC-41 — showing latitude and real eastward Earth-rotation spin boost (`+1,165` to `+1,663 km/h`).
- **8 Playable Historical Rockets:** Saturn V (Apollo 11), Falcon 9 (with optional playable **Booster Hover-Slam** onto an ocean drone ship & deploying legs!), Vostok-K, Ariane 5 (JWST), LVM3 (Chandrayaan-3), H-IIA (Hayabusa2), Titan IIIE (Voyager 1), and Delta IV Heavy (Parker Solar Probe).
- **Dedicated 3D Launch Scene (`N` / `Launch`):** Thinning atmospheric sky dome → black starfield & curved glowing Earth horizon, retracting gantry umbilical arms & hold clamps, Max-Q throttle bonus warning, gravity turn pitch + `Auto-Guidance` toggle, tumbling Stage 1 separation, twin fairing jettison revealing bespoke mini-payloads, and persistent orbital discovery linking probes (`jwst`, `voyager1`, `parker`) into the live Solar System.
- **Living Earth Orbital Station (`Station`):** Physically assembles up to 6 modular ISS/Gateway sections in LEO (Unity core, gold solar wings, Destiny lab, cupola, rotating centrifuge hab ring, deep-space dish) + Orbital Museum modal with mission patches, drilled rock cores, and Golden Record jukebox.

### 4. Seamless Galaxy Explorer, 3D Constellations, Solar Extras & 4-Tool EVA Lab (`13`, `13b`, `13c`, `14`)
- **Seamless Galaxy Explorer, 3D Constellations, Flyable Exoplanet Systems & EVA Lab (`13`, `13b`, `13c`, `14`):**
  - 16,000-star GPU barred-spiral **Milky Way** with glowing galactic bulge and waypoint markers.
  - **3D Constellation Depth Lab:** 7 real Hipparcos-distance constellations (*Orion, Ursa Major, Cassiopeia, Scorpius, Crux, Cygnus, Leo*) with a `0%–100%` 3D depth slider + 4 cultural sky-lore tabs (*Greek, Indian, Polynesian, Indigenous*). Also toggleable live overhead during spaceflight (`K`).
  - **10 Flyable Exoplanet Star Systems (`F` Fly Ship / `V` 3D Cockpit):** Pilot your customized 3D frigate (keyboard, iPad joystick/arrows, or tap world pills!) around *Alpha / Proxima Centauri, TRAPPIST-1* (7 worlds + green habitable zone), *Sirius A & B, Betelgeuse* (with Sol orbit scale overlay), *51 Pegasi, Kepler-186, Tau Ceti* (with outer debris belt), *K2-18* (Hycean ocean world), *HR 8799* (young directly imaged giants + debris ring), and *PSR B1257+12 (Lich Pulsar)* (spinning neutron star w/ twin relativistic Fresnel beams) — with automatic close-flyby discoveries (`+10 ◆`), spoken facts, and 20 bespoke exoplanet trivia questions.
  - **6 Volumetric Deep-Sky Wonders:** *Orion Nebula (M42), Pillars of Creation (M16), Crab Nebula (M1)* w/ spinning pulsar + audio beat, *Sagittarius A\** custom GLSL gravitational-lensing black hole, *Ring Nebula (M57)* nested ionized planetary nebula, and *Andromeda Galaxy (M31)* 9,000-star GPU spiral flanked by dwarf companions *M32* and *M110*.
- **Grand Frontier Solar System Scale & 24 Deep-Space Cosmic Signatures (`ORBIT_SCALE = 4.2`, `MOON_SCALE = 2.55`, `WORLD_EDGE = 2,558`):** Expansive spacing across **48 total orbiting bodies** (adding *2 Pallas*, ringed Centaur *10199 Chariklo*, *90482 Orcus* + *Vanth*, ringed *50000 Quaoar* + *Weywot*, *225088 Gonggong* + *Xiangliu*, *Ariel*, *Oberon*, *Proteus*, and hypothetical *Planet Nine* at `280 AU`), **3,260 instanced small bodies** (Main Belt `1,300`, Kuiper Belt `1,300`, Jupiter L4/L5 Trojans `320`, **Neptune L4/L5 Trojans** `160`, and **Inner Oort Cloud halo** `180`), 960 Saturn ring ice boulders, **24 discoverable deep-space Cosmic Signatures** with bespoke 3D models & Quick Trivia buttons (*ISS, BepiColombo, Akatsuki, Rosetta & Comet 67P, NASA Lucy & Eurybates, Europa Clipper, Shepherd Moon Daphnis, 2I/Borisov, Hubble, Lunar Gateway, 101955 Bennu & OSIRIS-REx, Juno, Cassini, New Horizons, 486958 Arrokoth, 1I/ʻOumuamua, JWST, Parker, Halley Jet, Occator, 16 Psyche, Enceladus Plume, Voyager 1 & 2*), Sun-outward moon-grouped Overview list, Orbital Era scrubber, Space Trivia Buoys, and magnetic-field clutter removed.
- **32 Landable Worlds · 96 Realistic 3D Landmarks, Walk-Up Auto-Discovery & Spoken Trivia:** Expanded in v5.4 with **Callisto, Mimas, Iapetus, Miranda, Charon, 50000 Quaoar, 225088 Gonggong, and Sedna** (joining *Io, Enceladus, Triton, Ganymede, Phobos, 4 Vesta*, and the original 18 worlds — each with 3 bespoke landmarks, custom sky vistas including vertical-ringed Uranus, looming Pluto, Quaoar's beyond-Roche ring arc & starry Oort skies, core-drill/seismic/drop-lab profiles, and procedural orbital portraits alongside the 18 embedded real NASA/ESA photos). Resonance Lock removed — walking up auto-discovers landmarks (`+12 ◆`) with a clean fact card → instant **spoken trivia** (every question read aloud with `🔊` replay), plus 3 glowing **`?` Knowledge Orbs** per world.
- **Tablet / iPad Touch & Tap-to-Move Everywhere:** Visible resting virtual **Joystick** + switchable **4-Way Arrow D-Pad** (`🕹/✚`), vertical flight buttons (`UP / BOOST / DOWN`), and **tap/click-to-move** across both planetary surfaces (walking & Hover-Rover!) and open spaceflight.

## Key Controls

| Context | Keys |
| --- | --- |
| **Spaceflight** | `WASD`/Arrows steer · `Space`/`F` climb/dive · `,`/`.` strafe · `Shift` boost · `V` camera mode · `H` drift (Flight Assist) · `B` snap cam behind ship · `Q`/`Enter` warp · `C` orbit · `X` D-Scan · `T` photo/scan · `E` land · `O` tactical overlay · `M` map & eras |
| **v5 Modes** | `Y` 3D Cockpit Grand Tour (`Ride`) · `G` Galaxy & Flyable Exoplanet Systems (`F` fly, `V` cockpit) · `N` Earth Spaceport Launch · `K` sky constellations |
| **Planetary Surface** | `WASD` walk/drive/fly drone · `Space` jump (or drone climb) · `F` drone dive · `Shift` jetpack/turbo · `1–4` EVA tools (Scan / Drill / Seismic / Drone) · `B` Physics & Sound Lab · `V` Hover-Rover · `P` drop-probe · `E` interact/scan |
| **Descent Clearance** | `1–3` answer · `Enter`/`Esc` Land Now |
| **Rocket Launch** | `W`/`S` throttle · `A`/`D` manual pitch · `Space` ignite / stage separation · `V` rocket cockpit camera · `Esc` return to Sol System |

## Building

Requires Node.js (plus macOS `afconvert` for `--embed-audio` portable AAC bundling):

```bash
# Standard build (loads 267 Kokoro audio clips from sibling narration-audio/)
node src-v5/build.js
# -> CosmicSpellExplorer-v5.html (3,645,927 B / 3.48 MB)

# Fully standalone portable build (embeds all 267 AAC-compressed clips + 18 NASA/ESA photos)
node src-v5/build.js --embed-audio
# -> CosmicSpellExplorer-v5-portable.html (11,444,382 B / 10.91 MB)
```

Save state uses `localStorage` key `sso.save.v5` and automatically migrates existing saves from `sso.save.v4`, `sso.save.v2b`, and `cse.save.v2`.
