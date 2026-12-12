// ============================================================================
// 05h-space-events.js — Space gameplay rewards: gravity assists and telescope
// photo capture (detection lives in 09-space-gameplay.js).
// ============================================================================

function onGravityAssist(rec, opts = {}) {
  const nowMs = performance.now();
  const nowTs = Date.now();
  G._slingshotBodyUntil = G._slingshotBodyUntil || {};
  G._slingshotBodyUntil[rec.id] = nowMs + 20000;

  const isOberth = !!(opts?.oberth || G.boostT > 0 || (G.overdriveT || 0) > 0.05);
  const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
  const rm = typeof ComfortUI !== 'undefined' && ComfortUI.isReducedMotion?.();
  const shakeScale = ec?.shakeScale ?? 1;

  // Multi-planet slingshot chain bonus (+6 ◆ when chained to another world within 45 s!)
  let chainBonus = 0;
  if (G._lastSlingshot && G._lastSlingshot.bodyId !== rec.id && (nowTs - G._lastSlingshot.ts) <= 45000) {
    chainBonus = 6;
    G._slingshotChain = (G._slingshotChain || 1) + 1;
  } else {
    G._slingshotChain = 1;
  }
  G._lastSlingshot = { bodyId: rec.id, ts: nowTs };

  // Real-physics Oberth periapsis efficiency factor (1.35x - 2.10x) from true body GM & radius
  const gm = (typeof BODY_GM_KM3_S2 !== 'undefined' && BODY_GM_KM3_S2[rec.id]) || 398600.44;
  const rKm = (typeof REAL_BODY_RADIUS_KM !== 'undefined' && REAL_BODY_RADIUS_KM[rec.id]) || 6371;
  const vEsc = Math.sqrt((2 * gm) / Math.max(1, rKm));
  const periRatio = clamp(opts?.periapsisRatio ?? 0.65, 0, 1);
  const odBonus = clamp(G.overdriveT || 0, 0, 1) * 0.14;
  const wellTerm = clamp(Math.log10(Math.max(1.2, vEsc)) / Math.log10(65), 0, 1);
  const oberthGain = clamp(1.35 + wellTerm * 0.50 + periRatio * 0.16 + odBonus, 1.35, 2.10);
  const baseBurnKmS = clamp(vEsc * 0.044, 0.35, 3.2);
  const deltaVKms = baseBurnKmS * oberthGain;

  const baseEnv = G._lastBaseMaxSpd || 5.0;
  const surgeMul = isOberth ? 1.45 : 1.25;
  const impulseCap = Math.max(12, baseEnv * (isOberth ? 3.6 : 2.8));

  if (isOberth) {
    G._oberthT = Math.max(G._oberthT || 0, 2.6);
    G.boostT = Math.max(G.boostT || 0, 2.6);
    G.capacitor = Math.min(1, (G.capacitor ?? 1) + 0.35);
    G.boostCD = 0;
  } else {
    G.boostT = Math.max(G.boostT || 0, 1.8);
    G.capacitor = Math.min(1, (G.capacitor ?? 1) + 0.15);
  }

  G.speed = Math.min(impulseCap, Math.max((G.speed || 0) * surgeMul, baseEnv * surgeMul));
  if (typeof V5Flight !== 'undefined' && V5Flight && V5Flight.vel3) {
    if (V5Flight.vel3.lengthSq() > 0.01) {
      V5Flight.vel3.multiplyScalar(surgeMul);
      const len3 = V5Flight.vel3.length();
      if (len3 > impulseCap) V5Flight.vel3.multiplyScalar(impulseCap / len3);
    } else {
      V5Flight.vel3.set(Math.sin(G.heading) * G.speed, 0, Math.cos(G.heading) * G.speed);
    }
  }

  if (!rm) {
    G.shake = Math.max(G.shake, (isOberth ? 0.44 : 0.32) * shakeScale);
    composer.warpIntensity = Math.max(composer.warpIntensity, isOberth ? 0.46 : 0.36);
  }

  if (isOberth && typeof audio.oberthSlingshot === 'function') audio.oberthSlingshot();
  else audio.slingshot();
  audio.crystal(true);

  const baseCrystals = isOberth ? 12 : 10;
  const totalCrystals = baseCrystals + chainBonus;
  SAVE.crystals = (SAVE.crystals || 0) + totalCrystals;
  SAVE.assists = (SAVE.assists || 0) + 1;
  persistSave();
  missionEvent('assist', { bodyId: rec.id, oberth: isOberth, oberthGain });
  setText($('crystal-count'), String(SAVE.crystals));
  if (typeof updateHudReadouts === 'function') updateHudReadouts();

  fx.burst(ship.getExhaustWorld(), {
    count: isOberth ? 44 : 32,
    speed: isOberth ? 10.5 : 8.5,
    size: isOberth ? 0.54 : 0.46,
    life: isOberth ? 0.92 : 0.78,
    colors: isOberth ? [0xffd166, 0xfff6c8, 0x7ef2ff, 0xff9a3a] : [0xffc94a, 0xffffff, 0xff9a3a]
  });

  const cinBusy = !!(typeof window !== 'undefined' && (window.CameraDirector?.busy || window.FirstLight?.active));
  if (!cinBusy) {
    const name = typeof esc === 'function' ? esc(rec.def?.name || rec.id) : (rec.def?.name || rec.id);
    const chainTag = chainBonus > 0 ? ` · Chain ×${G._slingshotChain} (+${chainBonus} ◆)` : '';
    if (isOberth) {
      showBanner(
        `<b>⚡ OBERTH SLINGSHOT · ${name}</b> (+${deltaVKms.toFixed(1)} km/s Δv · ${oberthGain.toFixed(1)}× periapsis efficiency · +${totalCrystals} ◆${chainTag})`,
        5.0
      );
    } else {
      showBanner(
        `<b>Gravity Slingshot · ${name}</b> (+25% speed · +${totalCrystals} ◆${chainTag}) · Hold <b>Shift</b> at periapsis for Oberth Boost`,
        4.2
      );
    }
  }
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
  hidePhotoCard();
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
  hideSignatureCard();
  showPhotoCard(id, isNew);
  eveHud?.renderOverview(true);
  layoutLeftStack();
  const entry = COSMIC_FRIENDS.find(e => e.bodyId === id);
  if (entry && isNew) speech.say([entry.worldName || entry.word, entry.fact], { pitch: 1.12 }); // existing Space Log clip
}

// ============================================================================
// Sol System Stumble-Upon Space Trivia Beacons (v5.2)
//   Maintains up to 2 gentle glowing golden-cyan Trivia Buoys near the
//   player's cruise neighborhood in roam. Zero GPU leaks (2-slot reusable pool).
// ============================================================================
class SpaceTriviaBeacons {
  constructor() {
    this.maxBeacons = 2;
    this.pool = [];
    this.initialized = false;
    this.spawnTimer = 2.0;
    this.globalCooldown = 0;
    this._nearBeacon = null;
    this._pillEl = null;
    this._tmpPos = new THREE.Vector3();
  }

  _isQuietRoam() {
    if (typeof G === 'undefined' || G.state !== 'run' || G.phase !== 'roam') return false;
    if (G.challengeOpen || G.starChartOpen) return false;
    if (typeof LB !== 'undefined' && LB.open) return false;
    if (typeof warpDrive !== 'undefined' && warpDrive.active) return false;
    if (typeof CockpitRide !== 'undefined' && CockpitRide.active) return false;
    if (typeof scope !== 'undefined' && scope.state !== 'idle') return false;
    if (typeof signatures !== 'undefined' && signatures.scanState) return false;
    if (window.CameraDirector?.busy) return false;
    if (typeof LivingCosmos !== 'undefined' && LivingCosmos?._eclipseWatch) return false;
    if (typeof SeamlessCosmicZoom !== 'undefined' && SeamlessCosmicZoom?.active) return false;
    if (typeof InterstellarJump !== 'undefined' && InterstellarJump?.active) return false;
    if (typeof PhotoStudio !== 'undefined' && PhotoStudio?.active) return false;
    if (typeof FirstLight !== 'undefined' && FirstLight?.active) return false;
    if (window.WitnessPoints?.active || window.WitnessPoints?.pickerOpen) return false;
    const sm = $('station-modal');
    if (sm && !sm.classList.contains('hidden')) return false;
    return true;
  }

  _ensureInit() {
    if (this.initialized || typeof scene === 'undefined') return;
    this.initialized = true;

    const coreGeo = markShared(new THREE.OctahedronGeometry(0.52, 0));
    const ringGeo = markShared(new THREE.TorusGeometry(0.95, 0.048, 8, 28));
    const coreMat = markShared(sciFiMat(0xffd166, { roughness: 0.25, metalness: 0.45, emissive: 0x6b4408, rimColor: 0x5be4ff, rimStrength: 0.72 }));
    const ringMat = markShared(new THREE.MeshBasicMaterial({
      color: 0x5be4ff, transparent: true, opacity: 0.78,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));

    for (let i = 0; i < this.maxBeacons; i++) {
      const grp = new THREE.Group();
      grp.visible = false;
      const core = new THREE.Mesh(coreGeo, coreMat);
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI * 0.42;
      const glowMat = new THREE.SpriteMaterial({
        map: typeof TEX_STAR !== 'undefined' ? TEX_STAR : null,
        color: 0xffdc78, transparent: true, opacity: 0.55,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      const glow = new THREE.Sprite(glowMat);
      glow.scale.set(3.0, 3.0, 1);
      grp.add(core, ring, glow);
      scene.add(grp);
      this.pool.push({
        grp, core, ring, glow, glowMat,
        active: false, cooldown: 0, phase: i * 2.1,
        nearWorldId: 'earth'
      });
    }

    // Compact, non-intrusive HUD prompt pill (bottom-center above ship HUD)
    if (!document.getElementById('space-trivia-pill')) {
      const pill = document.createElement('button');
      pill.id = 'space-trivia-pill';
      pill.type = 'button';
      pill.className = 'hidden';
      pill.style.cssText = [
        'position:fixed', 'left:50%', 'bottom:calc(126px + var(--safe-b, 0px))', 'transform:translateX(-50%)',
        'z-index:16', 'padding:6px 14px', 'border-radius:99px', 'cursor:pointer',
        'background:rgba(5,14,30,0.90)', 'backdrop-filter:blur(8px)',
        'border:1px solid rgba(255,209,102,0.72)', 'color:#fff7d6',
        'font-size:11.5px', 'font-weight:700', 'letter-spacing:0.01em',
        'box-shadow:0 6px 22px rgba(0,0,0,0.5), 0 0 14px rgba(91,228,255,0.28)'
      ].join(';');
      pill.onclick = () => {
        if (this._nearBeacon && this._nearBeacon.active) {
          this._collect(this._nearBeacon);
        }
      };
      document.body.appendChild(pill);
      this._pillEl = pill;
    } else {
      this._pillEl = document.getElementById('space-trivia-pill');
    }
  }

  _nearestWorldId(pos) {
    let bestId = 'earth', bestD = Infinity;
    if (typeof world !== 'undefined' && world?.bodies) {
      world.bodies.forEach((rec, id) => {
        if (!rec?.worldPos) return;
        const d = pos.distanceTo(rec.worldPos) - (rec.radius || 0);
        if (d < bestD) { bestD = d; bestId = id; }
      });
    }
    return bestId;
  }

  _placeBeacon(b) {
    if (typeof G === 'undefined') return;
    const hdg = G.heading || 0;
    const ang = hdg + (Math.random() - 0.5) * 2.1;
    const dist = 28 + Math.random() * 36;
    const px = G.pos.x + Math.sin(ang) * dist;
    const pz = G.pos.z + Math.cos(ang) * dist;
    const py = clamp((G.pos.y || 0) + (Math.random() - 0.5) * 8.0, -200, 200);
    this._tmpPos.set(px, py, pz);

    // Keep safely outside any planet, rings, moon, or the Sun
    if (typeof world !== 'undefined' && world?.bodies) {
      world.bodies.forEach((rec) => {
        if (!rec?.worldPos) return;
        const maxR = Math.max(rec.radius || 3, rec.def?.rings?.outer || 0);
        const minClear = maxR + 12;
        const d = this._tmpPos.distanceTo(rec.worldPos);
        if (d < minClear) {
          const push = this._tmpPos.clone().sub(rec.worldPos);
          if (push.lengthSq() < 0.01) push.set(1, 0, 0);
          push.normalize().multiplyScalar(minClear);
          this._tmpPos.copy(rec.worldPos).add(push);
        }
      });
    }
    // Keep within Solar System outer boundary
    const maxEdge = (typeof SOLAR_RADIUS !== 'undefined' ? SOLAR_RADIUS : 7420) - 18;
    const rr = Math.hypot(this._tmpPos.x, this._tmpPos.z);
    if (rr > maxEdge) {
      this._tmpPos.x *= maxEdge / rr;
      this._tmpPos.z *= maxEdge / rr;
    }

    b.grp.position.copy(this._tmpPos);
    b.nearWorldId = this._nearestWorldId(this._tmpPos);
    b.active = true;
    b.grp.visible = true;
  }

  _collect(b) {
    if (!b || !b.active) return;
    const worldId = b.nearWorldId || this._nearestWorldId(G.pos);
    const pos = b.grp.position.clone();
    b.active = false;
    b.grp.visible = false;
    b.cooldown = 16 + Math.random() * 8;
    this.globalCooldown = 12;
    this._nearBeacon = null;
    if (this._pillEl) this._pillEl.classList.add('hidden');

    SAVE.crystals = (SAVE.crystals || 0) + 5;
    persistSave();
    updateHudReadouts?.();
    audio?.crystal?.(true);
    if (typeof fx !== 'undefined' && fx?.burst) {
      fx.burst(pos, { count: 22, speed: 4.5, size: 0.22, life: 0.7, colors: [0xffd166, 0x5be4ff, 0xffffff] });
    }

    if (typeof window.__openQuickTrivia === 'function') {
      window.__openQuickTrivia({
        bodyId: worldId,
        title: 'Deep-Space Signal'
      });
    } else {
      const meta = typeof getBodyMeta === 'function' ? getBodyMeta(worldId) : { name: 'Deep Space' };
      showBanner(`<b>📡 Deep-Space Signal decoded!</b> +5 ◆ near ${esc(meta.name || 'Sol')}`, 3.0);
    }
  }

  hideAll() {
    this._nearBeacon = null;
    if (this._pillEl) this._pillEl.classList.add('hidden');
    for (const b of this.pool) {
      b.grp.visible = false;
    }
  }

  update(dt, t) {
    this._ensureInit();
    if (!this.initialized) return;

    const quiet = this._isQuietRoam();
    if (!quiet) {
      this.hideAll();
      return;
    }

    this.globalCooldown = Math.max(0, this.globalCooldown - dt);
    this.spawnTimer = Math.max(0, this.spawnTimer - dt);

    let nearB = null;
    let nearD = Infinity;

    for (const b of this.pool) {
      if (b.cooldown > 0) b.cooldown = Math.max(0, b.cooldown - dt);
      if (!b.active) {
        if (b.cooldown <= 0 && this.spawnTimer <= 0 && this.globalCooldown <= 0) {
          this._placeBeacon(b);
          this.spawnTimer = 6.5;
        }
        continue;
      }

      // Despawn & recycle cleanly if player warped/flew far away
      const d = G.pos.distanceTo(b.grp.position);
      if (d > 220) {
        b.active = false;
        b.grp.visible = false;
        b.cooldown = 3.0;
        continue;
      }

      b.grp.visible = true;
      b.core.rotation.y = t * 1.35 + b.phase;
      b.core.rotation.x = Math.sin(t * 1.1 + b.phase) * 0.35;
      b.ring.rotation.z = -t * 1.6 + b.phase;
      const pulse = 0.85 + 0.18 * Math.sin(t * 3.4 + b.phase);
      b.glow.scale.setScalar(3.0 * pulse);
      b.glowMat.opacity = 0.42 + 0.20 * Math.sin(t * 3.4 + b.phase);

      if (d < 5.0 && this.globalCooldown <= 0) {
        this._collect(b);
        return;
      }
      if (d < 24 && d < nearD) {
        nearD = d;
        nearB = b;
      }
    }

    this._nearBeacon = nearB;
    if (this._pillEl) {
      if (nearB && this.globalCooldown <= 0) {
        const meta = typeof getBodyMeta === 'function' ? getBodyMeta(nearB.nearWorldId) : null;
        const lbl = meta?.name ? `${meta.name} Signal` : 'Deep-Space Signal';
        const distLbl = typeof fmtSpaceDist === 'function' ? fmtSpaceDist(nearD) : `${Math.round(nearD * 528).toLocaleString()} km`;
        this._pillEl.textContent = `📡 ${lbl} (${distLbl}) · Tap for +5 ◆ Trivia`;
        this._pillEl.classList.remove('hidden');
      } else {
        this._pillEl.classList.add('hidden');
      }
    }
  }
}

const spaceTriviaBeacons = new SpaceTriviaBeacons();
if (typeof assists !== 'undefined' && assists && !assists._triviaWrapped) {
  assists._triviaWrapped = true;
  const _origAssistUpdate = assists.update.bind(assists);
  assists.update = function(dt, t, shipState, onAssist) {
    _origAssistUpdate(dt, t, shipState, onAssist);
    spaceTriviaBeacons.update(dt, t);
  };
  const _origAssistHide = assists.hideAll.bind(assists);
  assists.hideAll = function() {
    _origAssistHide();
    spaceTriviaBeacons.hideAll();
  };
}
