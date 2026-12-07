#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
echo "Launching ElevenLabs local caching proxy via 1Password (op run)..."
exec op run --env-file=".env.op" -- node elevenlabs-proxy.js
