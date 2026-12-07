# Solar System Odyssey (`CosmicSpellExplorer.html`)

A self-contained 3D open-world Solar System exploration & educational game built with Three.js r170, procedural shaders, 18 explorable worlds (8 planets, 5 IAU dwarf planets, major moons, Sun), 54 walkable 3D planetary landmarks, multi-format educational challenges (Trivia, Reading, Math), generative Web Audio music, and a 6-voice pre-generated Kokoro-82M narration cast.

## Project Layout
- `src/` — Modular game source (`01-data.js` through `07-postfx.js`, `styles.css`, `build.js`)
- `vendor/` — Portable Three.js r170 bundle + embedded Fredoka font CSS
- `narration-audio/` — 267 pre-generated AAC `.m4a` clips + `manifest.json` (6-voice Kokoro cast)
- `CosmicSpellExplorer.html` — Built v1 game HTML

## Build
```bash
node src/build.js
```
