// ============================================================================
// planets/00-registry.js — Pluggable Per-Planet Rich Surface Module Registry
// Gives every planet its own dedicated, collision-free module in src-v5/planets/
// with authentic geological sculpting, bespoke landmarks & environmental art,
// interactive planetary science activities (walk-up + E key + iPad tap button),
// per-frame animations/physics, and 100% automatic GPU disposal via worldGroup.
// ============================================================================

const PLANET_MODULES = Object.create(null);

function registerPlanetModule(bodyId, mod) {
  if (!bodyId || !mod) return;
  PLANET_MODULES[bodyId] = mod;
  if (mod.specPatch && typeof SURFACE_SPECS !== 'undefined' && SURFACE_SPECS[bodyId]) {
    const sp = SURFACE_SPECS[bodyId];
    for (const [k, v] of Object.entries(mod.specPatch)) {
      if (k !== 'features') sp[k] = v;
    }
  }
}

(function () {
  if (typeof PlanetSurfaceWorld === 'undefined') return;

  function _makeBadgeSprite(text, accentHex = 0x62f5ff) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 96;
    const ctx = c.getContext('2d');
    const col = new THREE.Color(accentHex);
    const rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
    ctx.clearRect(0, 0, c.width, c.height);
    // Pill card with crisp border
    const r = 24, x = 16, y = 14, w = c.width - 32, h = c.height - 28;
    ctx.fillStyle = 'rgba(7, 14, 28, 0.84)';
    ctx.strokeStyle = `rgba(${rgb}, 0.85)`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.font = '700 28px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f4f9ff';
    ctx.fillText(String(text || '').slice(0, 32), c.width * 0.5, c.height * 0.52);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: true,
      depthWrite: false
    });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(4.1, 0.78, 1);
    sp.renderOrder = 9;
    return sp;
  }

  function _redrawRegistryBadge(sp, text, accentHex = 0x62f5ff) {
    if (!sp || !sp.material) return sp;
    const fresh = _makeBadgeSprite(text, accentHex);
    const oldMap = sp.material.map;
    sp.material.map = fresh.material.map;
    sp.material.needsUpdate = true;
    if (oldMap && oldMap !== fresh.material.map && typeof oldMap.dispose === 'function') oldMap.dispose();
    fresh.material.map = null;
    fresh.material.dispose();
    return sp;
  }
  if (typeof window !== 'undefined') window.__redrawRegistryBadge = _redrawRegistryBadge;

  function _awardPlanetCrystals(n) {
    if (!n || typeof SAVE === 'undefined') return;
    SAVE.crystals = (SAVE.crystals || 0) + n;
    if (typeof persistSave === 'function') persistSave();
    if (typeof updateHudReadouts === 'function') updateHudReadouts();
  }

  // Safely check if (x, z) is clear of landing pad, ship, base, features, station & registered interactables
  function _makeHelpers(surface, group, interactables) {
    const isCloud = surface.spec?.mode === 'clouddeck';
    const rngSeed = Array.from(String(surface.bodyId || 'p')).reduce((a, ch) => a * 31 + ch.charCodeAt(0), 17);
    const rng = typeof makeRng === 'function' ? makeRng(rngSeed) : Math.random;

    const helpers = {
      GEO,
      markShared,
      addPart,
      sciFiMat,
      rockInstancedMat,
      makeCanvasTex,
      makeRng,
      rng,
      clamp,
      lerp,
      fbm2,
      noise2,
      audio: typeof audio !== 'undefined' ? audio : null,
      awardCrystals: _awardPlanetCrystals,
      showBanner: (html, dur = 3.2) => { if (typeof showBanner === 'function') showBanner(html, dur); },
      isReducedMotion: () => !!(typeof ComfortUI !== 'undefined' && ComfortUI.isReducedMotion?.()),
      makeBadge: (text, accentHex = 0x62f5ff) => {
        const stats = window.DiscoveryFog?.getWorldDiscoveryStats?.(surface.bodyId);
        const reveal = !window.DiscoveryFog
          || window.DiscoveryFog.isEducatorRevealAll?.()
          || (stats && stats.discoveredFeatures > 0);
        const initTxt = reveal ? text : '◌ Uncharted Feature';
        const sp = _makeBadgeSprite(initTxt, accentHex);
        sp.userData._fogMeta = {
          kind: 'ambient',
          realText: text,
          maskedText: '◌ Uncharted Feature',
          accentHex,
          shownText: initTxt
        };
        surface._ambientBadges = surface._ambientBadges || [];
        surface._ambientBadges.push(sp);
        return sp;
      },
      getGroundY: (x, z) => surface.getHeight(x, z),
      placeOnGround: (obj, x, z, yOff = 0) => {
        const y = surface.getHeight(x, z) + yOff;
        obj.position.set(x, y, z);
        return y;
      },
      isClear: (x, z, padR = 6.0) => {
        // Keep landing pad (0, 13), ship, base, and player spawn clear
        if (Math.hypot(x, z - 13) < Math.max(14, padR)) return false;
        if (surface.shipPos && Math.hypot(x - surface.shipPos.x, z - surface.shipPos.z) < Math.max(7.5, padR)) return false;
        if (surface.basePos && Math.hypot(x - surface.basePos.x, z - surface.basePos.z) < Math.max(7.5, padR)) return false;
        for (const f of surface.features || []) {
          const fr = Math.max(5.5, (f.def?.ringR || 4.5) + 1.5);
          if (Math.hypot(x - f.pos.x, z - f.pos.z) < Math.max(fr, padR * 0.85)) return false;
        }
        if (surface._worldStation && Math.hypot(x - surface._worldStation.x, z - surface._worldStation.z) < 6.0) return false;
        for (const it of interactables) {
          if (Math.hypot(x - it.x, z - it.z) < 5.5) return false;
        }
        return true;
      },
      makeGroundRing: (r = 2.0, col = 0x62f5ff) => {
        const g = new THREE.Group();
        const mat = new THREE.MeshBasicMaterial({
          color: col, transparent: true, opacity: 0.52,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        });
        const ring = new THREE.Mesh(GEO.torusThin, mat);
        ring.rotation.x = Math.PI * 0.5;
        ring.scale.set(r, r, r * 0.45);
        g.add(ring);
        return { group: g, mesh: ring, mat };
      },
      makeGlowHalo: (r = 1.6, col = 0x62f5ff, opacity = 0.55) => {
        const mat = new THREE.MeshBasicMaterial({
          color: col, transparent: true, opacity,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        });
        const m = new THREE.Mesh(GEO.disc, mat);
        m.scale.setScalar(r);
        return { mesh: m, mat };
      },
      // Register an interactive planetary activity (works via walk-up, E key, AND iPad Tap prompt!)
      addInteractable: (cfg) => {
        const x = cfg.x ?? 0;
        const z = cfg.z ?? 0;
        const y = cfg.y !== undefined ? cfg.y : surface.getHeight(x, z);
        const col = cfg.color ?? surface.spec?.features?.[0]?.glow ?? 0x62f5ff;
        const root = new THREE.Group();
        root.position.set(x, y, z);
        group.add(root);

        const halo = helpers.makeGroundRing(cfg.ringRadius || 1.9, col);
        halo.group.position.y = 0.14;
        root.add(halo.group);

        const itemId = cfg.id || `act_${interactables.length}`;
        const realBadge = cfg.badge || cfg.label || 'Inspect';
        const expKnown = !window.DiscoveryFog || window.DiscoveryFog.isExperimentDiscovered(surface.bodyId, itemId);
        const initBadgeText = expKnown ? realBadge : '◌ Uncharted Field Site';
        const badge = _makeBadgeSprite(initBadgeText, col);
        badge.userData._fogMeta = {
          kind: 'registry',
          id: itemId,
          realText: realBadge,
          maskedText: '◌ Uncharted Field Site',
          accentHex: col,
          shownText: initBadgeText
        };
        badge.position.set(0, cfg.badgeY ?? 3.6, 0);
        root.add(badge);

        const item = {
          id: itemId,
          label: cfg.label || cfg.badge || 'Activate',
          badgeText: cfg.badge || cfg.label || 'Activate',
          x, z, y,
          radius: cfg.radius ?? 7.4,
          autoRadius: cfg.autoRadius ?? 3.1,
          autoTrigger: cfg.autoTrigger !== false,
          cooldown: cfg.cooldown ?? 8.0,
          cd: 0,
          triggeredCount: 0,
          color: col,
          root,
          halo,
          badge,
          onTrigger: typeof cfg.onTrigger === 'function' ? cfg.onTrigger : null
        };
        interactables.push(item);
        return item;
      },
      isCloudDeck: isCloud
    };
    return helpers;
  }

  PlanetSurfaceWorld.prototype._applyPlanetHeightOffset = function (x, z, baseH) {
    const mod = PLANET_MODULES[this.bodyId];
    if (!mod || typeof mod.heightOffset !== 'function' || this.spec?.mode === 'clouddeck') return baseH;
    // Smoothly keep landing pad & spawn circle (0, 13) level so ship/rover/astronaut stay grounded
    const dPad = Math.hypot(x, z - 13);
    if (dPad < 12) return baseH;
    const padBlend = clamp((dPad - 12) / 9, 0, 1);
    const smooth = padBlend * padBlend * (3 - 2 * padBlend);
    const delta = mod.heightOffset(x, z, baseH, this.spec);
    if (!Number.isFinite(delta)) return baseH;
    return baseH + delta * smooth;
  };

  PlanetSurfaceWorld.prototype._buildPlanetModule = function () {
    this._planetMod = null;
    this._planetModGroup = null;
    this._planetModState = null;
    this._planetInteractables = [];
    this._ambientBadges = [];
    this._propPlates = [];
    this.nearInteractable = null;

    const mod = PLANET_MODULES[this.bodyId];
    if (!mod) return;
    const group = new THREE.Group();
    group.name = `planet_mod_${this.bodyId}`;
    this.worldGroup.add(group);

    const interactables = [];
    const helpers = _makeHelpers(this, group, interactables);
    this._planetMod = mod;
    this._planetModGroup = group;
    this._planetInteractables = interactables;
    this._planetModHelpers = helpers;

    if (typeof mod.onEnterSky === 'function') {
      mod.onEnterSky(this, helpers);
    }
    if (typeof mod.build === 'function') {
      this._planetModState = mod.build(this, group, helpers) || {};
    }
  };

  PlanetSurfaceWorld.prototype.preferInteractableOverFeature = function () {
    const it = this.nearInteractable;
    if (!it) return false;
    const f = this.nearFeature;
    if (!f) return true;
    const dIt = Math.hypot(this.pos.x - it.x, this.pos.z - it.z);
    const dF = Math.hypot(this.pos.x - f.pos.x, this.pos.z - f.pos.z);
    return dIt <= dF || (f.scanned && dIt < 6.0);
  };

  PlanetSurfaceWorld.prototype.triggerPlanetInteractable = function (targetOrId, force = false) {
    const list = this._planetInteractables || [];
    const item = typeof targetOrId === 'string'
      ? list.find(it => it.id === targetOrId)
      : (targetOrId || this.nearInteractable);
    if (!item) return false;
    if (!force && item.cd > 0) return false;
    item.cd = item.cooldown;
    item.triggeredCount++;
    let first = item.triggeredCount === 1;
    if (typeof SAVE !== 'undefined') {
      SAVE.planetActs = SAVE.planetActs || {};
      const key = `${this.bodyId}:${item.id}`;
      first = !SAVE.planetActs[key];
      if (first) {
        SAVE.planetActs[key] = true;
        if (typeof persistSave === 'function') persistSave();
      }
    }
    if (item.onTrigger) {
      item.onTrigger({
        surface: this,
        state: this._planetModState,
        helpers: this._planetModHelpers,
        item,
        firstTime: first
      });
    }
    if (this.fx) {
      this.fx.burst(new THREE.Vector3(item.x, item.y + 1.2, item.z), {
        count: first ? 26 : 16, speed: 5.5, size: 0.4, life: 0.72,
        colors: [item.color, 0xffd24a, 0xffffff]
      });
    }
    try {
      window.dispatchEvent(new CustomEvent('sso:planet-act', {
        detail: { bodyId: this.bodyId, actId: item.id, label: item.label, firstTime: first }
      }));
    } catch {}
    try {
      const mediaEntry = window.NasaMediaArchive?.getForInteractable?.(this.bodyId, item.id);
      if (mediaEntry) window.SurfaceExpedition?.offerMediaPeek?.(mediaEntry);
    } catch {}
    if (first && typeof renderSurfaceHud === 'function') renderSurfaceHud();
    return true;
  };

  PlanetSurfaceWorld.prototype._updatePlanetModule = function (dt, t, callbacks) {
    const list = this._planetInteractables || [];
    const inDrone = !!this.drone?.active;
    let best = null, bestD = Infinity;
    for (const it of list) {
      if (it.cd > 0) it.cd = Math.max(0, it.cd - dt);
      const ready = it.cd <= 0;
      const pulse = 0.5 + 0.5 * Math.sin(t * (ready ? 3.5 : 1.4));
      if (it.halo) {
        it.halo.mesh.rotation.z = t * (ready ? 1.1 : 0.35);
        it.halo.group.scale.setScalar((ready ? 1.0 : 0.84) + pulse * 0.08);
        it.halo.mat.opacity = ready ? (0.44 + pulse * 0.34) : 0.16;
      }
      if (!inDrone) {
        const d = Math.hypot(this.pos.x - it.x, this.pos.z - it.z);
        if (it.badge?.material) {
          const visorOn = !!(typeof window !== 'undefined' && window.SurfaceExpedition?.visorOpen);
          const op = visorOn ? 0 : clamp(1 - (d - 11) / 15, 0, 0.94);
          it.badge.material.opacity = op;
          it.badge.visible = !visorOn && op > 0.04;
        }
        if (d < it.radius && d < bestD) { bestD = d; best = it; }
        if (it.autoTrigger && ready && d < it.autoRadius) {
          this.triggerPlanetInteractable(it);
        }
      }
    }
    this.nearInteractable = inDrone ? null : best;

    const mod = this._planetMod;
    if (mod && typeof mod.update === 'function') {
      mod.update(dt, t, {
        surface: this,
        group: this._planetModGroup,
        state: this._planetModState,
        helpers: this._planetModHelpers,
        interactables: list,
        callbacks
      });
    }
    window.SurfaceExpedition?.update?.(dt, t, this);
  };

  PlanetSurfaceWorld.prototype._exitPlanetModule = function () {
    window.SurfaceExpedition?.exit?.();
    const mod = this._planetMod;
    if (mod && typeof mod.exit === 'function') {
      mod.exit(this, this._planetModState);
    }
    this._planetMod = null;
    this._planetModGroup = null;
    this._planetModState = null;
    this._planetModHelpers = null;
    this._planetInteractables = [];
    this._ambientBadges = [];
    this._propPlates = [];
    this.nearInteractable = null;
  };
})();
