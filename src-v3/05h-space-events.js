// ============================================================================
// 05h-space-events.js — Space gameplay rewards: gravity assists and telescope
// photo capture (detection lives in 09-space-gameplay.js).
// ============================================================================

function onGravityAssist(rec) {
  G.boostT = Math.max(G.boostT, 2.2);
  G.speed = Math.max(G.speed * 1.45, 80);
  G.shake = Math.max(G.shake, 0.6);
  composer.warpIntensity = Math.max(composer.warpIntensity, 0.6);
  audio.slingshot();
  audio.crystal(true);
  SAVE.crystals = (SAVE.crystals || 0) + 6;
  SAVE.assists = (SAVE.assists || 0) + 1;
  persistSave();
  missionEvent('assist', {});
  setText($('crystal-count'), String(SAVE.crystals));
  fx.burst(ship.getExhaustWorld(), { count: 34, speed: 9, size: 0.5, life: 0.8, colors: [0xffc94a, 0xffffff, 0xff9a3a] });
  const lesson = WORLD_FACTS[rec.id]?.assist || 'Spacecraft steal a little of a planet\'s orbital energy to speed up for free.';
  showBanner(`<b>Gravity assist from ${rec.def.name}!</b> +6 crystals · ${lesson}`, 5);
}

// T key / PHOTO button: frame the nearest world through the telescope.
function triggerTelescope() {
  if (G.state !== 'run' || G.phase !== 'roam' || scope.state !== 'idle') return;
  if (!scope.candidate) scope.findCandidate(G.pos);
  if (!scope.begin()) { showBanner('No world in telescope range. Fly closer to a planet, moon or comet.', 2.4); return; }
  showViewfinder(true, scope.target.def.name);
  audio.tone(660, { type: 'sine', dur: 0.5, vol: 0.06, slide: 990 });
}

function onTelescopeCapture(rec) {
  showViewfinder(false);
  const id = rec.id;
  SAVE.photos = SAVE.photos || {};
  const isNew = !SAVE.photos[id];
  if (isNew) {
    SAVE.photos[id] = Date.now();
    SAVE.crystals = (SAVE.crystals || 0) + 15;
    SAVE.stars = (SAVE.stars || 0) + 1;
    persistSave();
    updateHudReadouts();
    missionEvent('photo', { bodyId: id });
  }
  composer.flash = Math.max(composer.flash, 0.75);
  audio.noise({ dur: 0.07, vol: 0.22, freq: 3200, type: 'highpass' });
  audio.tone(1760, { type: 'square', dur: 0.04, vol: 0.05, lp: 5000 });
  showPhotoCard(id, isNew);
  const entry = COSMIC_FRIENDS.find(e => e.bodyId === id);
  if (entry && isNew) speech.say([entry.worldName || entry.word, entry.fact], { pitch: 1.12 }); // existing Space Log clip
}
