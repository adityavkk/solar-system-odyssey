// ============================================================================
// 10c-eve-hud.js — EVE Online Obsidian-Glass UI:
//   - Collapsible Overview Panel (All | Worlds | Signatures | Landmarks)
//     with integrated Selected Item radial/action bar (Warp | Orbit | Photo | Land)
//   - Semicircular Ship HUD (velocity km/s or AU/s, 16-segment capacitor arc,
//     outer warp-spool arc, 6 circular active module slots)
//   - Minimal Diegetic 2D Hairline Tactical Brackets (pooled GPU transforms)
//   - Signature Dossier Card (#sig-card) for Voyager 1/2, JWST, Parker, etc.
// ============================================================================

function bodyTypeGlyph(meta) {
  if (!meta) return '○';
  if (meta.id === 'sun') return '☀';
  if (meta.id === 'comet') return '☄';
  if (meta.category === 'dwarf') return '◐';
  if (meta.category === 'moon') return '☾';
  if (meta.rings) return '◎';
  return '●';
}

function sigTypeGlyph(def) {
  if (!def) return '◇';
  if (def.sigClass === 'RELIC') return '❖';
  if (def.sigClass === 'MINERAL') return '◈';
  if (def.sigClass === 'SPACECRAFT') return '✦';
  return '◇';
}

class EveHud {
  constructor() {
    this.filter = 'all'; // all | worlds | signatures | landmarks
    this._userToggled = false;
    // Quiet Cockpit default: Overview starts collapsed on BOTH desktop and iPad (Tab or click opens).
    this.collapsed = true;
    this.selected = { kind: 'world', id: 'earth' };
    this._listKey = '';
    this._selKey = '';
    this._distEls = new Map();
    this._capSegs = [];
    this._brackets = [];
    this._tacLabels = [];
    this._v = new THREE.Vector3();
    this._buildShipSvg();
    this._buildBracketPool();
    this._bind();
    this.setCollapsed(this.collapsed, false);
    // touch-ui is detected after boot, so re-check once settled and on resize.
    setTimeout(() => this._autoCollapse(), 0);
    window.addEventListener('resize', () => this._autoCollapse());
    window.addEventListener('touchstart', () => setTimeout(() => this._autoCollapse(), 0), { once: true, passive: true });
  }

  // Tablet / narrow: calm by default, overview starts collapsed (one tap to open).
  _isNarrow() {
    return window.innerWidth < 1180 || document.body.classList.contains('touch-ui');
  }

  _autoCollapse() {
    if (this._userToggled || this.collapsed || !this._isNarrow() || window.HUDFocus?.overviewPinned) return;
    this.setCollapsed(true, false);
  }

  _buildShipSvg() {
    const capGroup = $('cap-segs');
    if (!capGroup) return;
    capGroup.innerHTML = '';
    this._capSegs = [];
    const total = 16;
    const cx = 110, cy = 104, rIn = 64, rOut = 76;
    // Sweep across top semicircle from PI + 0.14 to 2*PI - 0.14 (left to right)
    const a0 = Math.PI + 0.14;
    const a1 = Math.PI * 2 - 0.14;
    const step = (a1 - a0) / total;
    const gap = 0.032;
    const ns = 'http://www.w3.org/2000/svg';
    for (let i = 0; i < total; i++) {
      const s = a0 + i * step + gap * 0.5;
      const e = a0 + (i + 1) * step - gap * 0.5;
      const x1 = cx + Math.cos(s) * rOut, y1 = cy + Math.sin(s) * rOut;
      const x2 = cx + Math.cos(e) * rOut, y2 = cy + Math.sin(e) * rOut;
      const x3 = cx + Math.cos(e) * rIn, y3 = cy + Math.sin(e) * rIn;
      const x4 = cx + Math.cos(s) * rIn, y4 = cy + Math.sin(s) * rIn;
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', `M${x1.toFixed(1)},${y1.toFixed(1)} A${rOut},${rOut} 0 0,1 ${x2.toFixed(1)},${y2.toFixed(1)} L${x3.toFixed(1)},${y3.toFixed(1)} A${rIn},${rIn} 0 0,0 ${x4.toFixed(1)},${y4.toFixed(1)} Z`);
      p.setAttribute('class', 'cap-seg on');
      capGroup.appendChild(p);
      this._capSegs.push(p);
    }
  }

  _buildBracketPool() {
    const host = $('tactical-brackets');
    if (!host) return;
    host.innerHTML = '';
    this._brackets = [];
    for (let i = 0; i < 10; i++) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'tb-item hidden';
      el.innerHTML = `<span class="tb-box"><i></i></span><span class="tb-tag"><b class="tb-name"></b><em class="tb-dist"></em></span>`;
      el.addEventListener('click', e => {
        e.stopPropagation();
        const kind = el.dataset.kind, id = el.dataset.id;
        if (kind && id) selectTarget(kind, id);
      });
      el.addEventListener('dblclick', e => {
        e.stopPropagation();
        const kind = el.dataset.kind, id = el.dataset.id;
        if (kind && id) beginWarpTo({ kind, id });
      });
      host.appendChild(el);
      this._brackets.push({
        el,
        nameEl: el.querySelector('.tb-name'),
        distEl: el.querySelector('.tb-dist'),
        vis: false
      });
    }
    this._tacLabels = [];
    const ringRadii = [36.4, 83.2, 145.6, 213.2];
    for (let i = 0; i < ringRadii.length; i++) {
      const r = ringRadii[i];
      const sp = document.createElement('span');
      sp.className = 'tac-ring-lbl hidden';
      sp.textContent = fmtSpaceDist(r);
      host.appendChild(sp);
      this._tacLabels.push({ el: sp, r, vis: false });
    }
    // Lightweight interstellar neighbor & Sol Oort Cloud labels (clickable jump beacons outside Sol's Oort Cloud!)
    this._neighborLabels = [];
    for (let i = 0; i < 6; i++) {
      const sp = document.createElement('button');
      sp.type = 'button';
      sp.className = 'hidden';
      sp.style.cssText = 'position:fixed;top:0;left:0;pointer-events:none;transform:translate(-50%,-50%);font-size:10.5px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#cfeaff;text-shadow:0 1px 8px rgba(0,0,0,.95),0 0 12px rgba(70,150,255,.45);white-space:nowrap;padding:3px 8px;border-radius:6px;background:rgba(8,14,28,.58);border:1px solid rgba(140,205,255,.32);font-family:inherit;';
      sp.addEventListener('click', e => {
        e.stopPropagation();
        const nid = sp.dataset.neighborId;
        if (nid && typeof InterstellarJump !== 'undefined') InterstellarJump.jumpToNeighbor(nid);
      });
      host.appendChild(sp);
      this._neighborLabels.push({ el: sp, vis: false });
    }
  }

  _bind() {
    document.querySelectorAll('#ov-tabs .ov-tab').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        this.setFilter(btn.dataset.filter);
      });
    });
    bindBtn('btn-ov-toggle', () => { this._userToggled = true; this.setCollapsed(!this.collapsed); });
    bindBtn('btn-ov-open', () => { this._userToggled = true; this.setCollapsed(false); });

    bindBtn('sel-act-warp', () => {
      window.HUDFocus?.noteOverviewInteract?.();
      if (this.selected) beginWarpTo(this.selected);
    });
    bindBtn('sel-act-orbit', () => {
      window.HUDFocus?.noteOverviewInteract?.();
      if (this.selected) toggleOrbitTarget(this.selected);
    });
    bindBtn('sel-act-photo', () => {
      window.HUDFocus?.noteOverviewInteract?.();
      if (this.selected?.kind === 'sig') triggerSignatureOrScope(this.selected.id);
      else triggerTelescope(this.selected?.id);
    });
    bindBtn('sel-act-land', () => {
      window.HUDFocus?.noteOverviewInteract?.();
      if (!this.selected) return;
      if (this.selected.kind === 'world') triggerLandTarget(this.selected.id);
      else {
        const it = signatures.get(this.selected.id);
        if (it?.def.linkedBody) triggerLandTarget(it.def.linkedBody);
        else triggerSignatureOrScope(this.selected.id);
      }
    });

    bindBtn('ship-vel-btn', toggleSpeedMode);
    bindBtn('mod-warp', () => {
      if (warpDrive.active) cancelWarpDrive();
      else if (this.selected) beginWarpTo(this.selected);
      else lockOntoNextBase();
    });
    bindBtn('mod-orbit', () => toggleOrbitTarget(this.selected));
    bindBtn('mod-ab', triggerBoost);
    bindBtn('mod-dscan', triggerDScan);
    bindBtn('mod-scope', () => triggerSignatureOrScope());
    bindBtn('mod-land', triggerLandOrWarp);
  }

  setFilter(f) {
    if (!['all', 'worlds', 'signatures', 'landmarks'].includes(f)) return;
    this.filter = f;
    document.querySelectorAll('#ov-tabs .ov-tab').forEach(b => b.classList.toggle('on', b.dataset.filter === f));
    this._listKey = '';
    this.renderOverview(true);
    window.HUDFocus?.noteOverviewInteract?.();
    audio.tick();
  }

  setCollapsed(on, persist = true) {
    this.collapsed = !!on;
    const el = $('eve-overview');
    if (el) el.classList.toggle('collapsed', this.collapsed);
    show('btn-ov-open', this.collapsed && G.state === 'run' && G.phase === 'roam');
    const openBtn = $('btn-ov-open');
    if (openBtn && openBtn.textContent !== 'Overview ◂') openBtn.textContent = 'Overview ◂';
    document.body.classList.toggle('ov-collapsed', this.collapsed);
    if (this.collapsed) window.HUDFocus?.cancelOverviewIdle?.();
    else window.HUDFocus?.noteOverviewInteract?.();
    if (persist && !this._isNarrow()) {
      SAVE.overviewCollapsed = this.collapsed;
      persistSave();
    }
  }

  setSelected(kind, id) {
    if (!kind || !id) return;
    this.selected = { kind, id };
    this._selKey = '';
    this.renderSelected(true);
    document.querySelectorAll('#ov-list .ov-row').forEach(r => {
      r.classList.toggle('sel', r.dataset.kind === kind && r.dataset.id === id);
    });
  }

  getSelectedWorldPos(out = new THREE.Vector3()) {
    if (!this.selected) return null;
    if (this.selected.kind === 'sig') {
      const it = signatures.get(this.selected.id);
      return it ? out.copy(it.worldPos) : null;
    }
    const rec = world.bodies.get(this.selected.id);
    return rec ? world.getBodyWorldPos(this.selected.id, out) : null;
  }

  getSelectedName() {
    if (!this.selected) return '';
    if (this.selected.kind === 'sig') return signatures.get(this.selected.id)?.def.name || '';
    return getBodyMeta(this.selected.id)?.name || '';
  }

  renderSelected(force = false) {
    const sel = this.selected;
    if (!sel) return;
    let name = '', sub = '', thumbHtml = '', canLand = false, landLbl = 'Land', photoLbl = 'Scope', statusTag = '', isOrbit = false, isWarp = false, inScope = false;

    isOrbit = orbitPilot.active && orbitPilot.target?.kind === sel.kind && orbitPilot.target?.id === sel.id;
    isWarp = warpDrive.active && warpDrive.target?.kind === sel.kind && warpDrive.target?.id === sel.id;

    if (sel.kind === 'sig') {
      const it = signatures.get(sel.id);
      if (!it) return;
      const scanned = signatures.isScanned(sel.id);
      const dist = G.pos.distanceTo(it.worldPos);
      name = it.def.shortName || it.def.name;
      sub = fmtSpaceGap(G.pos, it.worldPos);
      thumbHtml = `<span class="ov-sel-glyph sig" style="color:#${it.def.color.toString(16).padStart(6, '0')}">${sigTypeGlyph(it.def)}</span>`;
      photoLbl = scanned ? 'Scope ✓' : 'Scope';
      inScope = dist <= it.def.scanRange;
      canLand = !!it.def.linkedBody;
      landLbl = canLand ? 'Land' : 'Probe';
      statusTag = scanned ? 'LOGGED' : (inScope ? 'READY' : 'SIGNAL');
    } else {
      const meta = getBodyMeta(sel.id);
      const rec = world.bodies.get(sel.id);
      const prog = worldProgress(sel.id);
      const dist = rec ? Math.max(0, G.pos.distanceTo(rec.worldPos) - rec.radius) : 0;
      name = meta.name;
      sub = `${meta.kind} · ${rec ? fmtSpaceGap(G.pos, rec.worldPos, rec.radius) : fmtSpaceDist(dist)}`;
      const unlocked = isPhotoUnlocked(sel.id);
      if (WORLD_PHOTOS[sel.id] && unlocked) {
        thumbHtml = `<button class="ov-sel-thumb photo-open" data-photo="${sel.id}" title="View NASA/ESA photo"><img src="${photoUrl(sel.id)}" alt="" /></button>`;
      } else {
        thumbHtml = `<span class="ov-sel-glyph" style="color:#${(meta.color || 0x6ee7ff).toString(16).padStart(6, '0')}">${bodyTypeGlyph(meta)}</span>`;
      }
      canLand = true;
      landLbl = 'Land';
      inScope = rec ? (dist < scope.range(rec)) : false;
      photoLbl = SAVE.photos?.[sel.id] ? 'Scope ✓' : 'Scope';
      statusTag = prog.complete ? 'DONE' : `${prog.scans}/${prog.total}`;
    }

    const key = `${sel.kind}|${sel.id}|${statusTag}|${isOrbit}|${isWarp}|${inScope}|${photoLbl}|${canLand}`;
    setText($('ov-sel-sub'), sub);
    if (key === this._selKey && !force) return;
    this._selKey = key;

    setText($('ov-sel-name'), name);
    const badge = $('ov-sel-badge');
    if (badge) {
      badge.textContent = statusTag;
      badge.className = 'ov-sel-badge' + (statusTag === 'DONE' || statusTag === 'LOGGED' ? ' ok' : statusTag === 'READY' ? ' ready' : '');
    }
    const slot = $('ov-sel-icon');
    if (slot) {
      slot.innerHTML = thumbHtml;
      bindPhotoButtons(slot);
    }
    const bw = $('sel-act-warp'), bo = $('sel-act-orbit'), bp = $('sel-act-photo'), bl = $('sel-act-land');
    bw?.classList.toggle('active', isWarp);
    bo?.classList.toggle('active', isOrbit);
    bp?.classList.toggle('ready', inScope);
    if (bp) setText(bp.querySelector('span'), photoLbl);
    if (bl) {
      bl.disabled = !canLand;
      bl.classList.toggle('disabled', !canLand);
      setText(bl.querySelector('span'), landLbl);
    }
  }

  renderOverview(force = false) {
    const list = $('ov-list');
    if (!list) return;
    const discSigs = signatures.items.filter(it => signatures.isDiscovered(it.id));
    const scannedCnt = signatures.scannedCount();
    const totalSigs = signatures.items.length;

    const sigBadge = $('ov-sig-cnt');
    if (sigBadge) setText(sigBadge, `${discSigs.length}/${totalSigs}`);
    setText($('ov-hdr-count'), `${countCompletedWorlds()}/${WORLD_MISSIONS.length}`);

    const selWorldId = this.selected?.kind === 'world' ? this.selected.id : 'earth';
    const key = [
      this.filter,
      countCompletedWorlds(),
      discSigs.map(s => s.id + (signatures.isScanned(s.id) ? '1' : '0')).join(','),
      this.filter === 'landmarks' ? selWorldId + ':' + Object.keys(SAVE.scannedLandmarks?.[selWorldId] || {}).length : ''
    ].join('|');

    if (key !== this._listKey || force) {
      this._listKey = key;
      this._distEls.clear();
      list.innerHTML = '';

      if (this.filter === 'all' || this.filter === 'signatures') {
        if (discSigs.length) {
          if (this.filter === 'all') {
            const h = document.createElement('div');
            h.className = 'ov-sec';
            h.textContent = `SIGNALS ${scannedCnt}/${totalSigs}`;
            list.appendChild(h);
          }
          for (const it of discSigs) {
            const scanned = signatures.isScanned(it.id);
            const row = document.createElement('button');
            row.type = 'button';
            row.className = 'ov-row sig' + (scanned ? ' done' : '') + (this.selected?.kind === 'sig' && this.selected.id === it.id ? ' sel' : '');
            row.dataset.kind = 'sig';
            row.dataset.id = it.id;
            const col = '#' + it.def.color.toString(16).padStart(6, '0');
            row.innerHTML = `
              <span class="ov-ico" style="color:${col}">${sigTypeGlyph(it.def)}</span>
              <span class="ov-nm">${esc(it.def.shortName)}</span>
              <span class="ov-st">${scanned ? '✓' : '●'}</span>
              <span class="ov-dist"></span>`;
            row.addEventListener('click', e => { e.stopPropagation(); window.HUDFocus?.noteOverviewInteract?.(); selectTarget('sig', it.id); });
            row.addEventListener('dblclick', e => { e.stopPropagation(); beginWarpTo({ kind: 'sig', id: it.id }); });
            list.appendChild(row);
            this._distEls.set('sig:' + it.id, row.querySelector('.ov-dist'));
          }
        }
        const rem = totalSigs - discSigs.length;
        if (this.filter === 'signatures' && rem > 0) {
          const cta = document.createElement('button');
          cta.type = 'button';
          cta.className = 'ov-dscan-cta';
          cta.innerHTML = `<span>◎ ${rem} hidden</span><b>D-SCAN</b>`;
          cta.addEventListener('click', e => { e.stopPropagation(); triggerDScan(); });
          list.appendChild(cta);
        } else if (this.filter === 'all' && discSigs.length === 0) {
          const cta = document.createElement('button');
          cta.type = 'button';
          cta.className = 'ov-dscan-cta';
          cta.innerHTML = `<span>◎ ${totalSigs} hidden signals</span><b>D-SCAN</b>`;
          cta.addEventListener('click', e => { e.stopPropagation(); triggerDScan(); });
          list.appendChild(cta);
        }
      }

      if (this.filter === 'all' || this.filter === 'worlds') {
        if (this.filter === 'all') {
          const h = document.createElement('div');
          h.className = 'ov-sec';
          h.textContent = 'WORLDS';
          list.appendChild(h);
        }
        // Order worlds naturally Sun-outward with each planet's landable moons indented right beneath it
        const mById = new Map(WORLD_MISSIONS.map(m => [m.bodyId, m]));
        const ordered = [];
        const seen = new Set();
        for (const sb of SOLAR_BODIES) {
          if (mById.has(sb.id)) { ordered.push({ m: mById.get(sb.id), isMoon: false }); seen.add(sb.id); }
          for (const mn of sb.moons || []) {
            if (mById.has(mn.id)) { ordered.push({ m: mById.get(mn.id), isMoon: true }); seen.add(mn.id); }
          }
        }
        for (const m of WORLD_MISSIONS) {
          if (!seen.has(m.bodyId)) ordered.push({ m, isMoon: false });
        }
        const beltDividers = {
          vesta: 'MAIN ASTEROID BELT',
          jupiter: 'OUTER GIANTS',
          pluto: 'KUIPER BELT',
          sedna: 'INNER OORT CLOUD'
        };
        for (const { m, isMoon } of ordered) {
          if (!isMoon && beltDividers[m.bodyId]) {
            const dh = document.createElement('div');
            dh.className = 'ov-sec';
            dh.textContent = beltDividers[m.bodyId];
            list.appendChild(dh);
          }
          const meta = getBodyMeta(m.bodyId);
          const p = worldProgress(m.bodyId);
          const hasPhoto = !!(SAVE.photos && SAVE.photos[m.bodyId]);
          const row = document.createElement('button');
          row.type = 'button';
          row.className = 'ov-row world' + (isMoon ? ' moon-sub' : '') + (p.complete ? ' done' : (p.scans || p.quiz ? ' part' : '')) +
            (this.selected?.kind === 'world' && this.selected.id === m.bodyId ? ' sel' : '');
          if (isMoon) row.style.paddingLeft = '18px';
          row.dataset.kind = 'world';
          row.dataset.id = m.bodyId;
          const col = '#' + (meta.color || 0x6ee7ff).toString(16).padStart(6, '0');
          row.innerHTML = `
            <span class="ov-ico" style="color:${col}">${bodyTypeGlyph(meta)}</span>
            <span class="ov-nm">${esc(meta.name)}</span>
            <span class="ov-st">${p.complete ? '✓' : hasPhoto ? '⌖' : ''}</span>
            <span class="ov-dist"></span>`;
          row.addEventListener('click', e => { e.stopPropagation(); window.HUDFocus?.noteOverviewInteract?.(); selectTarget('world', m.bodyId); });
          row.addEventListener('dblclick', e => { e.stopPropagation(); beginWarpTo({ kind: 'world', id: m.bodyId }); });
          list.appendChild(row);
          this._distEls.set('world:' + m.bodyId, row.querySelector('.ov-dist'));
        }
      }

      if (this.filter === 'landmarks') {
        const spec = SURFACE_SPECS[selWorldId];
        const selMeta = getBodyMeta(selWorldId);
        if (spec?.features?.length) {
          const h = document.createElement('div');
          h.className = 'ov-sec';
          h.textContent = selMeta.name.toUpperCase();
          list.appendChild(h);
          for (const f of spec.features) {
            const done = !!(SAVE.scannedLandmarks?.[selWorldId]?.[f.id]);
            const row = document.createElement('button');
            row.type = 'button';
            row.className = 'ov-row landmark' + (done ? ' done' : '');
            row.innerHTML = `
              <span class="ov-ico" style="color:${done ? '#4ce3a0' : '#e9b44c'}">${done ? '✓' : '◇'}</span>
              <span class="ov-nm">${esc(f.name)}</span>
              <span class="ov-dist">Land ▸</span>`;
            row.addEventListener('click', e => { e.stopPropagation(); triggerLandTarget(selWorldId); });
            list.appendChild(row);
          }
        }
        const h2 = document.createElement('div');
        h2.className = 'ov-sec';
        h2.textContent = 'ALL LANDMARKS';
        list.appendChild(h2);
        for (const m of WORLD_MISSIONS) {
          const meta = getBodyMeta(m.bodyId);
          const p = worldProgress(m.bodyId);
          const row = document.createElement('button');
          row.type = 'button';
          row.className = 'ov-row landmark' + (p.complete ? ' done' : '');
          row.dataset.kind = 'world';
          row.dataset.id = m.bodyId;
          row.innerHTML = `
            <span class="ov-ico" style="color:#${(meta.color || 0x6ee7ff).toString(16).padStart(6, '0')}">◇</span>
            <span class="ov-nm">${esc(meta.name)}<small>${p.scans}/${p.total}</small></span>
            <span class="ov-dist"></span>`;
          row.addEventListener('click', e => { e.stopPropagation(); window.HUDFocus?.noteOverviewInteract?.(); selectTarget('world', m.bodyId); });
          row.addEventListener('dblclick', e => { e.stopPropagation(); beginWarpTo({ kind: 'world', id: m.bodyId }); });
          list.appendChild(row);
          this._distEls.set('world:' + m.bodyId, row.querySelector('.ov-dist'));
        }
      }
    }

    // Fast live distance update (text-only mutations, zero DOM rebuilds)
    for (const [k, el] of this._distEls) {
      if (!el) continue;
      if (k.startsWith('sig:')) {
        const it = signatures.get(k.slice(4));
        if (it) setText(el, fmtSpaceGap(G.pos, it.worldPos));
      } else {
        const rec = world.bodies.get(k.slice(6));
        if (rec) setText(el, fmtSpaceGap(G.pos, rec.worldPos, rec.radius));
      }
    }
    this.renderSelected(false);
  }
}
