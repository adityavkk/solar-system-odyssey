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
    this.collapsed = !!SAVE.overviewCollapsed;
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
    const ringTags = ['24M km', '55M km', '96M km', '1.14 AU'];
    for (let i = 0; i < ringTags.length; i++) {
      const sp = document.createElement('span');
      sp.className = 'tac-ring-lbl hidden';
      sp.textContent = ringTags[i];
      host.appendChild(sp);
      this._tacLabels.push({ el: sp, r: [19.6, 44.8, 78.4, 114.8][i], vis: false });
    }
  }

  _bind() {
    document.querySelectorAll('#ov-tabs .ov-tab').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        this.setFilter(btn.dataset.filter);
      });
    });
    bindBtn('btn-ov-toggle', () => this.setCollapsed(!this.collapsed));
    bindBtn('btn-ov-open', () => this.setCollapsed(false));

    bindBtn('sel-act-warp', () => {
      if (this.selected) beginWarpTo(this.selected);
    });
    bindBtn('sel-act-orbit', () => {
      if (this.selected) toggleOrbitTarget(this.selected);
    });
    bindBtn('sel-act-photo', () => {
      if (this.selected?.kind === 'sig') triggerSignatureOrScope(this.selected.id);
      else triggerTelescope(this.selected?.id);
    });
    bindBtn('sel-act-land', () => {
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
    audio.tick();
  }

  setCollapsed(on, persist = true) {
    this.collapsed = !!on;
    const el = $('eve-overview');
    if (el) el.classList.toggle('collapsed', this.collapsed);
    show('btn-ov-open', this.collapsed && G.state === 'run' && G.phase === 'roam');
    document.body.classList.toggle('ov-collapsed', this.collapsed);
    if (persist) {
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
    let name = '', sub = '', thumbHtml = '', canLand = false, landLbl = 'Land', photoLbl = 'Photo', statusTag = '', isOrbit = false, isWarp = false, inScope = false;

    isOrbit = orbitPilot.active && orbitPilot.target?.kind === sel.kind && orbitPilot.target?.id === sel.id;
    isWarp = warpDrive.active && warpDrive.target?.kind === sel.kind && warpDrive.target?.id === sel.id;

    if (sel.kind === 'sig') {
      const it = signatures.get(sel.id);
      if (!it) return;
      const scanned = signatures.isScanned(sel.id);
      const dist = G.pos.distanceTo(it.worldPos);
      name = it.def.shortName || it.def.name;
      sub = `${it.def.code} · ${it.def.sigClass} · ${fmtSpaceGap(G.pos, it.worldPos)}`;
      thumbHtml = `<span class="ov-sel-glyph sig" style="color:#${it.def.color.toString(16).padStart(6, '0')}">${sigTypeGlyph(it.def)}</span>`;
      photoLbl = scanned ? 'Dossier' : 'Scan';
      inScope = dist <= it.def.scanRange;
      canLand = !!it.def.linkedBody;
      landLbl = canLand ? 'Land' : 'Probe';
      statusTag = scanned ? 'LOGGED' : (inScope ? 'SCAN READY' : 'SIGNAL');
    } else {
      const meta = getBodyMeta(sel.id);
      const rec = world.bodies.get(sel.id);
      const prog = worldProgress(sel.id);
      const dist = rec ? Math.max(0, G.pos.distanceTo(rec.worldPos) - rec.radius) : 0;
      name = meta.name;
      sub = `${meta.kind} · ${meta.au.split(' (')[0]} · ${rec ? fmtSpaceGap(G.pos, rec.worldPos, rec.radius) : fmtSpaceDist(dist)}`;
      const unlocked = isPhotoUnlocked(sel.id);
      if (WORLD_PHOTOS[sel.id] && unlocked) {
        thumbHtml = `<button class="ov-sel-thumb photo-open" data-photo="${sel.id}" title="View NASA/ESA photo"><img src="${photoUrl(sel.id)}" alt="" /></button>`;
      } else {
        thumbHtml = `<span class="ov-sel-glyph" style="color:#${(meta.color || 0x6ee7ff).toString(16).padStart(6, '0')}">${bodyTypeGlyph(meta)}</span>`;
      }
      canLand = true;
      landLbl = 'Land';
      inScope = rec ? (dist < scope.range(rec)) : false;
      photoLbl = SAVE.photos?.[sel.id] ? 'Photo ✓' : 'Photo';
      statusTag = prog.complete ? 'COMPLETE' : `${prog.scans}/${prog.total} SCANS`;
    }

    const key = `${sel.kind}|${sel.id}|${statusTag}|${isOrbit}|${isWarp}|${inScope}|${photoLbl}|${canLand}`;
    setText($('ov-sel-sub'), sub);
    if (key === this._selKey && !force) return;
    this._selKey = key;

    setText($('ov-sel-name'), name);
    const badge = $('ov-sel-badge');
    if (badge) {
      badge.textContent = statusTag;
      badge.className = 'ov-sel-badge' + (statusTag === 'COMPLETE' || statusTag === 'LOGGED' ? ' ok' : statusTag === 'SCAN READY' ? ' ready' : '');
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
    setText($('ov-hdr-count'), `${countCompletedWorlds()}/18 · ${discSigs.length}/${totalSigs} SIG`);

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
            h.textContent = `COSMIC SIGNATURES (${scannedCnt}/${totalSigs})`;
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
              <span class="ov-nm">${esc(it.def.shortName)}<small>${esc(it.def.code)}</small></span>
              <span class="ov-st">${scanned ? '✓' : '●'}</span>
              <span class="ov-dist"></span>`;
            row.addEventListener('click', e => { e.stopPropagation(); selectTarget('sig', it.id); });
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
          cta.innerHTML = `<span>◎ ${rem} UNRESOLVED SIGNAL${rem > 1 ? 'S' : ''}</span><b>D-SCAN [X]</b>`;
          cta.addEventListener('click', e => { e.stopPropagation(); triggerDScan(); });
          list.appendChild(cta);
        } else if (this.filter === 'all' && discSigs.length === 0) {
          const cta = document.createElement('button');
          cta.type = 'button';
          cta.className = 'ov-dscan-cta';
          cta.innerHTML = `<span>◎ ${totalSigs} HIDDEN SIGNATURES</span><b>D-SCAN [X]</b>`;
          cta.addEventListener('click', e => { e.stopPropagation(); triggerDScan(); });
          list.appendChild(cta);
        }
      }

      if (this.filter === 'all' || this.filter === 'worlds') {
        if (this.filter === 'all') {
          const h = document.createElement('div');
          h.className = 'ov-sec';
          h.textContent = 'SOLAR SYSTEM WORLDS (18)';
          list.appendChild(h);
        }
        for (const m of WORLD_MISSIONS) {
          const meta = getBodyMeta(m.bodyId);
          const p = worldProgress(m.bodyId);
          const hasPhoto = !!(SAVE.photos && SAVE.photos[m.bodyId]);
          const row = document.createElement('button');
          row.type = 'button';
          row.className = 'ov-row world' + (p.complete ? ' done' : (p.scans || p.quiz ? ' part' : '')) +
            (this.selected?.kind === 'world' && this.selected.id === m.bodyId ? ' sel' : '');
          row.dataset.kind = 'world';
          row.dataset.id = m.bodyId;
          const col = '#' + (meta.color || 0x6ee7ff).toString(16).padStart(6, '0');
          const tag = meta.category === 'dwarf' ? 'DWF' : meta.category === 'moon' ? 'MOON' : meta.id === 'comet' ? 'COM' : meta.id === 'sun' ? 'STAR' : '';
          row.innerHTML = `
            <span class="ov-ico" style="color:${col}">${bodyTypeGlyph(meta)}</span>
            <span class="ov-nm">${esc(meta.name)}${tag ? `<small>${tag}</small>` : ''}</span>
            <span class="ov-st">${p.complete ? '✓' : hasPhoto ? '⌖' : ''}</span>
            <span class="ov-dist"></span>`;
          row.addEventListener('click', e => { e.stopPropagation(); selectTarget('world', m.bodyId); });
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
          h.textContent = `${selMeta.name.toUpperCase()} SURFACE (${spec.features.length})`;
          list.appendChild(h);
          for (const f of spec.features) {
            const done = !!(SAVE.scannedLandmarks?.[selWorldId]?.[f.id]);
            const row = document.createElement('button');
            row.type = 'button';
            row.className = 'ov-row landmark' + (done ? ' done' : '');
            row.innerHTML = `
              <span class="ov-ico" style="color:${done ? '#4ce3a0' : '#e9b44c'}">${done ? '✓' : '◇'}</span>
              <span class="ov-nm">${esc(f.name)}<small>${esc(selMeta.name)}</small></span>
              <span class="ov-dist">LAND ▸</span>`;
            row.addEventListener('click', e => { e.stopPropagation(); triggerLandTarget(selWorldId); });
            list.appendChild(row);
          }
        }
        const h2 = document.createElement('div');
        h2.className = 'ov-sec';
        h2.textContent = 'SYSTEM LANDMARK INDEX';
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
            <span class="ov-nm">${esc(meta.landmark || meta.name)}<small>${esc(meta.name)} · ${p.scans}/${p.total}</small></span>
            <span class="ov-dist"></span>`;
          row.addEventListener('click', e => { e.stopPropagation(); selectTarget('world', m.bodyId); });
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

  updateShipHud() {
    // 1. Velocity readout
    const inWarp = warpDrive.stage === 'warp' || (warpDrive.stage === 'decel' && warpDrive.auPerSec > 0.08);
    const velNum = inWarp ? warpDrive.auPerSec.toFixed(1) : String(Math.round(Math.abs(G.speed) * 2.4));
    const velUnit = inWarp ? 'AU/s' : 'km/s';
    setText($('ship-vel-val'), velNum);
    setText($('ship-vel-unit'), velUnit);

    let modeLbl = 'STANDBY';
    if (warpDrive.stage === 'align') modeLbl = 'ALIGNING';
    else if (warpDrive.stage === 'spool') modeLbl = 'SPOOLING';
    else if (warpDrive.stage === 'warp') modeLbl = 'WARP';
    else if (warpDrive.stage === 'decel') modeLbl = 'DECEL';
    else if (G.inTail) modeLbl = 'TAIL SURF';
    else if (G.boostT > 0) modeLbl = 'OVERDRIVE';
    else if (orbitPilot.active) modeLbl = 'ORBIT';
    else if (G.targetPos) modeLbl = 'APPROACH';
    else if (Math.abs(G.speed) > 2) modeLbl = G.speedMode === 'fast' ? 'MAX THRUST' : 'CRUISE';
    const modeEl = $('ship-mode-lbl');
    setText(modeEl, modeLbl);
    if (modeEl) modeEl.className = 'sh-mode' + (warpDrive.active ? ' warp' : orbitPilot.active ? ' orbit' : G.boostT > 0 ? ' boost' : '');

    // 2. Capacitor 16-segment arc
    const cap = clamp(G.capacitor ?? 1, 0, 1);
    const lit = Math.round(cap * this._capSegs.length);
    const low = cap < 0.28;
    for (let i = 0; i < this._capSegs.length; i++) {
      const p = this._capSegs[i];
      const on = i < lit;
      p.classList.toggle('on', on);
      p.classList.toggle('low', on && low);
      p.classList.toggle('surge', on && (warpDrive.active || G.boostT > 0));
    }

    // 3. Outer Warp Spool / Speed arc (stroke-dasharray path length = 264)
    const outerArc = $('hud-outer-arc');
    if (outerArc) {
      const frac = warpDrive.active
        ? clamp(warpDrive.spoolFrac, 0, 1)
        : clamp(Math.abs(G.speed) / (G.speedMode === 'fast' ? 66 : 38), 0, 1) * 0.72;
      outerArc.style.strokeDashoffset = String((264 * (1 - frac)).toFixed(1));
      outerArc.classList.toggle('warp', warpDrive.active);
    }

    // 4. Module circular buttons active/cooldown state
    const setRing = (id, frac) => {
      const r = $(id)?.querySelector('.mod-ring');
      if (r) r.style.strokeDashoffset = String((125.6 * (1 - clamp(frac, 0, 1))).toFixed(1));
    };
    const mw = $('mod-warp');
    mw?.classList.toggle('on', warpDrive.active);
    setRing('mod-warp', warpDrive.active ? warpDrive.spoolFrac : 0);

    const mo = $('mod-orbit');
    mo?.classList.toggle('on', orbitPilot.active);
    setRing('mod-orbit', orbitPilot.active ? 1 : 0);

    const mab = $('mod-ab');
    const abCool = G.boostCD > 0 && G.boostT <= 0;
    mab?.classList.toggle('on', G.boostT > 0);
    mab?.classList.toggle('cool', abCool);
    const gt = gearTuning();
    setRing('mod-ab', G.boostT > 0 ? G.boostT / gt.boostDur : abCool ? 1 - G.boostCD / gt.boostCD : 0);

    const md = $('mod-dscan');
    const dsActive = signatures.pulse.active;
    const dsCool = signatures.cooldown > 0;
    md?.classList.toggle('on', dsActive);
    md?.classList.toggle('cool', dsCool && !dsActive);
    setRing('mod-dscan', dsCool ? 1 - signatures.cooldown / 2.4 : 0);

    const nearSig = signatures.findInScanRange(G.pos, this.selected?.kind === 'sig' ? this.selected.id : null);
    const scopeReady = !!(G.scopeShown || nearSig);
    const ms = $('mod-scope');
    ms?.classList.toggle('ready', scopeReady);
    ms?.classList.toggle('on', scope.state === 'framing' || !!signatures.scanState);
    if (ms) setText(ms.querySelector('.ml'), nearSig && !signatures.isScanned(nearSig.id) ? 'SCAN' : 'PHOTO');
    setRing('mod-scope', scope.state === 'framing' ? scope.progress : signatures.scanState ? signatures.scanState.t / signatures.scanState.dur : 0);

    const ml = $('mod-land');
    const landReady = !!G.landCandidate || (this.selected?.kind === 'world' && this._distToWorld(this.selected.id) < 28);
    const isSigOnly = this.selected?.kind === 'sig' && !signatures.get(this.selected.id)?.def.linkedBody && !G.landCandidate;
    ml?.classList.toggle('ready', landReady || (isSigOnly && !!nearSig));
    ml?.classList.toggle('dim', isSigOnly && !nearSig);
    if (ml) setText(ml.querySelector('.ml'), isSigOnly ? 'SCAN' : 'LAND');
  }

  _distToWorld(id) {
    const rec = world.bodies.get(id);
    return rec ? Math.max(0, G.pos.distanceTo(rec.worldPos) - rec.radius) : Infinity;
  }

  // Minimal diegetic hairline brackets — active target + up to 5 nearby / freshly pinged POIs
  updateBrackets(camera) {
    const showSpace = G.state === 'run' && G.phase === 'roam' && !G.starChartOpen && !G.challengeOpen && !LB.open && scope.state === 'idle' && warpDrive.stage !== 'warp' && warpDrive.stage !== 'spool';
    if (!showSpace) {
      for (const b of this._brackets) if (b.vis) { b.el.classList.add('hidden'); b.vis = false; }
      for (const tl of this._tacLabels) if (tl.vis) { tl.el.classList.add('hidden'); tl.vis = false; }
      return;
    }
    const w = window.innerWidth, h = window.innerHeight;
    const rightLimit = this.collapsed ? w - 18 : w - 284;
    const candidates = [];

    // 1. Always include selected target first
    if (this.selected) {
      const wp = this.getSelectedWorldPos(new THREE.Vector3());
      if (wp) {
        const isSig = this.selected.kind === 'sig';
        const sig = isSig ? signatures.get(this.selected.id) : null;
        const rec = !isSig ? world.bodies.get(this.selected.id) : null;
        const d = rec ? Math.max(0, G.pos.distanceTo(wp) - rec.radius) : G.pos.distanceTo(wp);
        candidates.push({
          kind: this.selected.kind,
          id: this.selected.id,
          pos: wp,
          radius: rec ? rec.radius : 0,
          name: isSig ? (sig?.def.shortName || '') : getBodyMeta(this.selected.id).name,
          dist: d,
          selected: true,
          pinged: isSig && sig?.justPinged > 0,
          col: isSig ? ('#' + (sig?.def.color || 0x6ee7ff).toString(16).padStart(6, '0')) : '#6ee7ff',
          done: isSig ? signatures.isScanned(this.selected.id) : worldProgress(this.selected.id).complete
        });
      }
    }

    // 2. Include freshly D-Scan-pinged signatures & nearby POIs (capped quietly at 5 extras!)
    const extras = [];
    for (const it of signatures.items) {
      if (!signatures.isDiscovered(it.id)) continue;
      if (this.selected?.kind === 'sig' && this.selected.id === it.id) continue;
      const d = G.pos.distanceTo(it.worldPos);
      if (it.justPinged > 0 || d < 180 || tacticalOverlay.enabled) {
        extras.push({
          kind: 'sig', id: it.id, pos: it.worldPos, name: it.def.shortName, dist: d,
          selected: false, pinged: it.justPinged > 0,
          col: '#' + it.def.color.toString(16).padStart(6, '0'),
          done: signatures.isScanned(it.id),
          prio: it.justPinged > 0 ? d * 0.2 : d
        });
      }
    }
    const worldRange = tacticalOverlay.enabled ? 280 : 120;
    for (const m of WORLD_MISSIONS) {
      if (this.selected?.kind === 'world' && this.selected.id === m.bodyId) continue;
      const rec = world.bodies.get(m.bodyId);
      if (!rec) continue;
      const d = Math.max(0, G.pos.distanceTo(rec.worldPos) - rec.radius);
      if (d < worldRange) {
        extras.push({
          kind: 'world', id: m.bodyId, pos: rec.worldPos, radius: rec.radius, name: getBodyMeta(m.bodyId).name, dist: d,
          selected: false, pinged: false, col: '#9cc8e8',
          done: worldProgress(m.bodyId).complete, prio: d + 40
        });
      }
    }
    extras.sort((a, b) => a.prio - b.prio);
    const maxExtra = tacticalOverlay.enabled ? 7 : 4;
    for (let i = 0; i < Math.min(maxExtra, extras.length); i++) candidates.push(extras[i]);

    let slot = 0;
    for (const c of candidates) {
      if (slot >= this._brackets.length) break;
      const v = this._v.copy(c.pos).project(camera);
      if (v.z > 1 || v.z < -1) continue;
      const px = (v.x * 0.5 + 0.5) * w;
      const py = (-v.y * 0.5 + 0.5) * h;
      if (px < 24 || px > rightLimit || py < 56 || py > h - 108) continue;
      // Avoid parking a tiny icon right on top of the active selected reticle when zoomed into a planet
      const b = this._brackets[slot++];
      b.el.dataset.kind = c.kind;
      b.el.dataset.id = c.id;
      b.el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
      b.el.style.setProperty('--bc', c.done && !c.selected ? '#4ce3a0' : c.col);
      b.el.className = 'tb-item' +
        (c.selected ? ' sel' : '') +
        (c.kind === 'sig' ? ' sig' : '') +
        (c.pinged ? ' ping' : '') +
        (tacticalOverlay.enabled ? ' tac' : '') +
        (c.selected && warpDrive.active ? ' warp' : '') +
        (c.selected && orbitPilot.active ? ' orbit' : '');
      const showLbl = c.selected || c.pinged || (tacticalOverlay.enabled && c.dist < 220);
      setText(b.nameEl, showLbl ? c.name : '');
      setText(b.distEl, showLbl ? fmtSpaceGap(G.pos, c.pos, c.radius || 0) : '');
      b.vis = true;
    }
    for (let i = slot; i < this._brackets.length; i++) {
      const b = this._brackets[i];
      if (b.vis) { b.el.classList.add('hidden'); b.vis = false; }
    }

    // Tactical overlay concentric range labels (only when O toggle is ON)
    if (tacticalOverlay.enabled) {
      const rightDir = Math.cos(G.camAz || 0);
      const fwdDir = -Math.sin(G.camAz || 0);
      for (const tl of this._tacLabels) {
        const v = this._v.set(G.pos.x + rightDir * tl.r, G.pos.y - 0.15, G.pos.z + fwdDir * tl.r).project(camera);
        const ok = v.z > -1 && v.z < 1;
        const px = (v.x * 0.5 + 0.5) * w;
        const py = (-v.y * 0.5 + 0.5) * h;
        if (ok && px > 40 && px < rightLimit - 40 && py > 62 && py < h - 110) {
          tl.el.style.transform = `translate3d(${px.toFixed(0)}px, ${py.toFixed(0)}px, 0)`;
          if (!tl.vis) { tl.el.classList.remove('hidden'); tl.vis = true; }
        } else if (tl.vis) {
          tl.el.classList.add('hidden'); tl.vis = false;
        }
      }
    } else {
      for (const tl of this._tacLabels) if (tl.vis) { tl.el.classList.add('hidden'); tl.vis = false; }
    }
  }
}

// --- Signature Telemetry Dossier Card (#sig-card) --------------------------
function showSignatureCard(item, isNew) {
  const d = item.def;
  const el = $('sig-card');
  if (!el) return;
  el.innerHTML = `
    <div class="sg-head">
      <span class="sg-code" style="color:#${d.color.toString(16).padStart(6, '0')}">${sigTypeGlyph(d)} ${esc(d.code)} · ${esc(d.sigClass)}</span>
      <span class="sg-status">${isNew ? 'NEW DISCOVERY' : 'ARCHIVED'}</span>
      <button class="dc-close" id="btn-sg-close" aria-label="Close">✕</button>
    </div>
    <div class="sg-title">${esc(d.name)}</div>
    <div class="sg-sub">${esc(d.kind)} · ${esc(d.agency)} · ${esc(d.launched)}</div>
    <div class="sg-tel"><span>TELEMETRY</span><b>${esc(d.telemetry)}</b></div>
    <div class="sg-tel"><span>CARRIER</span><b>${esc(d.signalFreq)} · ${esc(d.au)}</b></div>
    <p class="sg-body">${esc(d.summary)}</p>
    <ul class="sg-lore">${d.lore.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
    ${isNew ? `<div class="dc-reward">+${d.rewardCrystals} Star Crystals · +${d.rewardStars} Star${d.rewardStars > 1 ? 's' : ''} · Added to Space Log</div>` : ''}
  `;
  $('btn-sg-close').onclick = e => { e.stopPropagation(); hideSignatureCard(); };
  show('sig-card', true);
  G.sigCardT = 13;
  layoutLeftStack();
}

function hideSignatureCard() {
  G.sigCardT = 0;
  show('sig-card', false);
}
