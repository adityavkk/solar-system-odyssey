// ============================================================================
// 05h-space-events.js — v3 Space gameplay rewards: gravity assists, telescope
// photo capture (with Telephoto Lens bonus) & Halley's Comet tail surfing!
// ============================================================================

function onGravityAssist(rec) {
  const boostDur = typeof getGearBonus === 'function' ? getGearBonus('boostDur') : 2.2;
  G.boostT = Math.max(G.boostT, boostDur);
  G.speed = Math.max(G.speed * 1.48, 86);
  G.shake = Math.max(G.shake, 0.55);
  composer.warpIntensity = Math.max(composer.warpIntensity, 0.62);
  audio.slingshot();
  audio.crystal(true);
  SAVE.crystals = (SAVE.crystals || 0) + 8;
  SAVE.assists = (SAVE.assists || 0) + 1;
  persistSave();
  setText($('crystal-count'), String(SAVE.crystals));
  fx.burst(ship.getExhaustWorld(), { count: 34, speed: 9, size: 0.5, life: 0.8, colors: [0xffc94a, 0xffffff, 0xff9a3a] });
  const lesson = WORLD_FACTS[rec.id]?.assist || 'Spacecraft steal a little of a planet\'s orbital energy to speed up for free.';
  showBanner(`<b>Gravity assist from ${rec.def.name}!</b> +8 crystals · ${lesson}`, 4.8);
  missions?.report('assist', { bodyId: rec.id });
}

// T key / PHOTO button: frame the prioritized world through the telescope.
function triggerTelescope() {
  if (G.state !== 'run' || G.phase !== 'roam' || scope.state !== 'idle') return;
  scope.findCandidate(G.pos);
  if (!scope.begin()) { showBanner('No world in telescope range. Fly closer to a planet, moon or comet.', 2.4); return; }
  showViewfinder(true, scope.target.def.name);
  audio.tone(660, { type: 'sine', dur: 0.45, vol: 0.06, slide: 1020 });
}

function onTelescopeCapture(rec) {
  showViewfinder(false);
  const id = rec.id;
  SAVE.photos = SAVE.photos || {};
  const isNew = !SAVE.photos[id];
  const bonus = typeof getGearBonus === 'function' ? getGearBonus('telephotoBonus') : 0;
  const reward = 15 + bonus;
  if (isNew) {
    SAVE.photos[id] = Date.now();
    SAVE.crystals = (SAVE.crystals || 0) + reward;
    SAVE.stars = (SAVE.stars || 0) + 1;
    persistSave();
    updateHudReadouts();
  }
  composer.flash = Math.max(composer.flash, 0.42);
  audio.noise({ dur: 0.07, vol: 0.22, freq: 3200, type: 'highpass' });
  audio.tone(1760, { type: 'square', dur: 0.04, vol: 0.05, lp: 5000 });
  showPhotoCard(id, isNew, reward);
  // Immediately refresh PHOTO candidate so an adjacent unphotographed moon/planet takes priority!
  G.scopeShown = null;
  G.scanT = 0;
  const entry = COSMIC_FRIENDS.find(e => e.bodyId === id);
  if (entry && isNew) speech.say([entry.narrationName || entry.worldName || entry.word, entry.fact], { pitch: 1.12 });
  missions?.report('photo', { bodyId: id });
}

// Halley's Comet tail surfing shard scoop!
function onCometShard(pos, combo, reward, isDust) {
  SAVE.crystals = (SAVE.crystals || 0) + reward;
  SAVE.cometShards = (SAVE.cometShards || 0) + 1;
  persistSave();
  setText($('crystal-count'), String(SAVE.crystals));
  audio.cometScoop(combo);
  // Subtle exhilarating tail-wind speed rush
  G.speed = Math.min(G.speed + 6, 125);
  composer.warpIntensity = Math.max(composer.warpIntensity, 0.28);
  fx.burst(pos, {
    count: 20, speed: 7.5, size: 0.46, life: 0.65, shape: 'star',
    colors: isDust ? [0xffe8b0, 0xffcf64, 0xffffff] : [0x7cf5ff, 0x38b6ff, 0xffffff]
  });
  showBanner(`<b>Comet Tail Surf${combo > 1 ? ` ×${combo}` : ''}!</b> Scooped ${isDust ? 'golden dust grain' : 'cometary ice shard'} · <b>+${reward} crystals</b>`, 2.4);
  missions?.report('comet_shards', { count: 1, total: SAVE.cometShards });
}
