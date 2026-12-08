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

// T key / PHOTO button: frame the selected (if in range) or nearest world through the telescope.
function triggerTelescope(preferBodyId = null) {
  if (G.state !== 'run' || G.phase !== 'roam' || scope.state !== 'idle' || signatures.scanState) return;
  if (preferBodyId) {
    const rec = world.bodies.get(preferBodyId);
    if (rec && G.pos.distanceTo(rec.worldPos) - rec.radius < scope.range(rec)) {
      scope.candidate = rec;
    } else if (rec) {
      showBanner(`<b>${getBodyMeta(preferBodyId).name}</b> out of telescope range · Warp closer first.`, 2.4);
      return;
    }
  } else {
    // Prefer active selected world if in range, else nearest uncaptured world
    const selId = eveHud?.selected?.kind === 'world' ? eveHud.selected.id : null;
    const selRec = selId ? world.bodies.get(selId) : null;
    if (selRec && G.pos.distanceTo(selRec.worldPos) - selRec.radius < scope.range(selRec)) {
      scope.candidate = selRec;
    } else {
      scope.findCandidate(G.pos);
    }
  }
  if (!scope.begin()) { showBanner('No world in telescope range · Warp closer to capture its photo.', 2.4); return; }
  showViewfinder(true, scope.target.def.name);
  audio.tone(660, { type: 'sine', dur: 0.5, vol: 0.06, slide: 990 });
}

function triggerSignatureOrScope(preferSigId = null) {
  if (G.state !== 'run' || G.phase !== 'roam' || scope.state !== 'idle' || signatures.scanState) return;
  const wantSig = preferSigId || (eveHud?.selected?.kind === 'sig' ? eveHud.selected.id : null);
  if (wantSig) {
    const it = signatures.get(wantSig);
    if (!it) return;
    if (signatures.isScanned(wantSig) && G.pos.distanceTo(it.worldPos) > it.def.scanRange) {
      showSignatureCard(it, false);
      return;
    }
    if (G.pos.distanceTo(it.worldPos) <= it.def.scanRange) {
      signatures.beginScan(it);
      showViewfinder(true, `${it.def.code} · ${it.def.shortName}`);
      setText($('vf-label'), `TELEMETRY SCAN · ${it.def.name.toUpperCase()}`);
      audio.tone(520, { type: 'sine', dur: 0.65, vol: 0.06, slide: 1040, echo: true });
      return;
    }
    showBanner(`<b>${esc(it.def.name)}</b> out of scan range · Press <b>Q</b> to Warp closer.`, 2.6);
    return;
  }
  const nearSig = signatures.findInScanRange(G.pos);
  if (nearSig && !signatures.isScanned(nearSig.id)) {
    signatures.beginScan(nearSig);
    showViewfinder(true, nearSig.def.name);
    setText($('vf-label'), `TELEMETRY SCAN · ${nearSig.def.name.toUpperCase()}`);
    audio.tone(520, { type: 'sine', dur: 0.65, vol: 0.06, slide: 1040, echo: true });
    return;
  }
  triggerTelescope();
}

function onSignatureScanned(item, isNew) {
  showViewfinder(false);
  if (isNew) {
    SAVE.crystals = (SAVE.crystals || 0) + item.def.rewardCrystals;
    SAVE.stars = (SAVE.stars || 0) + item.def.rewardStars;
    persistSave();
    updateHudReadouts();
    missionEvent('signature', { sigId: item.id, bodyId: item.def.linkedBody });
  }
  composer.flash = Math.max(composer.flash, 0.45);
  audio.sigComplete();
  fx.burst(item.worldPos.clone(), { count: 28, speed: 5.5, size: 0.36, life: 0.75, colors: [item.def.color, 0x6ee7ff, 0xffffff] });
  showSignatureCard(item, isNew);
  eveHud?.renderOverview(true);
  showBanner(
    isNew
      ? `<b>${esc(item.def.name)} archived!</b> +${item.def.rewardCrystals} crystals · +${item.def.rewardStars} star${item.def.rewardStars > 1 ? 's' : ''}`
      : `<b>${esc(item.def.name)}</b> telemetry dossier opened.`,
    4.0
  );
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
  eveHud?.renderOverview(true);
  layoutLeftStack();
  const entry = COSMIC_FRIENDS.find(e => e.bodyId === id);
  if (entry && isNew) speech.say([entry.worldName || entry.word, entry.fact], { pitch: 1.12 }); // existing Space Log clip
}
