#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

echo "Removing isolated Kokoro environment & model weights (.kokoro-tts/)..."
rm -rf .kokoro-tts

if [[ "${1:-}" == "--all" ]]; then
  echo "Also removing pre-generated audio clips (narration-audio/)..."
  rm -rf narration-audio
  echo "Rebuilding CosmicSpellExplorer.html without static audio manifest..."
  node "./src/build.js"
  echo "All Kokoro files and audio clips cleanly removed."
else
  echo "Removed .kokoro-tts/ (~380 MB). Pre-generated narration-audio/ clips were kept so the game still plays them."
  echo "Run './cleanup-kokoro.sh --all' if you also want to delete narration-audio/."
fi
