// ============================================================================
// 10f-eve-hud-flight.js — EveHud mixin: semicircular ship HUD + hairline target brackets
// (split from its predecessor in JS_FILES; shares the same global scope)
// ============================================================================

Object.assign(EveHud.prototype, {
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
  },

  _distToWorld(id) {
    const rec = world.bodies.get(id);
    return rec ? Math.max(0, G.pos.distanceTo(rec.worldPos) - rec.radius) : Infinity;
  },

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
  },
});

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
