#!/usr/bin/env node
// ============================================================================
// elevenlabs-proxy.js — Zero-Dependency Local ElevenLabs TTS Proxy + Disk Cache
// Usage:
//   ELEVENLABS_API_KEY="sk_..." node elevenlabs-proxy.js
// Then enable "ElevenLabs Voice" inside Solar System Odyssey (Controls & Audio).
// Caches every generated MP3 in ./narration-cache so you never pay twice!
// ============================================================================

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 3847);
const API_KEY = process.env.ELEVENLABS_API_KEY;
const CACHE_DIR = path.join(__dirname, 'narration-cache');

if (!API_KEY) {
  console.error('\nMissing ELEVENLABS_API_KEY environment variable!');
  console.error('Run with:  ELEVENLABS_API_KEY="your_key_here" node elevenlabs-proxy.js\n');
  process.exit(1);
}

fs.mkdirSync(CACHE_DIR, { recursive: true });

const server = http.createServer(async (req, res) => {
  // CORS headers for file:// and localhost browser pages
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, cacheDir: CACHE_DIR }));
    return;
  }
  if (req.method !== 'POST' || req.url !== '/api/tts') {
    res.writeHead(404); res.end('Not found'); return;
  }

  let body = '';
  req.on('data', chunk => { body += chunk; });
  req.on('end', async () => {
    try {
      const { text, voiceId = 'JBFqnCBsd6RMkjVDRZzb', modelId = 'eleven_flash_v2_5' } = JSON.parse(body || '{}');
      if (!text || typeof text !== 'string') { res.writeHead(400); res.end('Missing text'); return; }

      const hash = crypto.createHash('sha1').update(`${voiceId}|${modelId}|${text}`).digest('hex');
      const cacheFile = path.join(CACHE_DIR, `${hash}.mp3`);

      if (fs.existsSync(cacheFile)) {
        res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'X-Cache': 'HIT' });
        fs.createReadStream(cacheFile).pipe(res);
        return;
      }

      const upstream = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/stream?output_format=mp3_44100_128`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'xi-api-key': API_KEY },
          body: JSON.stringify({
            text,
            model_id: modelId,
            voice_settings: { stability: 0.48, similarity_boost: 0.78, style: 0.2 }
          })
        }
      );

      if (!upstream.ok) {
        const errTxt = await upstream.text();
        console.error('ElevenLabs error:', upstream.status, errTxt);
        res.writeHead(upstream.status); res.end(errTxt); return;
      }

      const buf = Buffer.from(await upstream.arrayBuffer());
      fs.writeFileSync(cacheFile, buf);
      res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'X-Cache': 'MISS' });
      res.end(buf);
      console.log(`[TTS] Cached (${Math.round(buf.length / 1024)} KB): "${text.slice(0, 60)}"`);
    } catch (err) {
      console.error('Proxy error:', err);
      res.writeHead(500); res.end('Proxy error');
    }
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\nElevenLabs Narration Proxy running on http://localhost:${PORT}/api/tts`);
  console.log(`MP3 cache directory: ${CACHE_DIR}\n`);
});
