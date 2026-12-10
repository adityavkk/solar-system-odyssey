// ============================================================================
// Hangar Customization UI ("My Astronaut & Ship")
// ============================================================================
function paintSwatch(el, cat, item) {
  el.textContent = '';
  el.style.background = '';
  el.classList.remove('emoji');
  const hex = c => '#' + c.toString(16).padStart(6, '0');
  if (cat === 'suit' || cat === 'visor') {
    el.style.background = item.prism
      ? 'linear-gradient(135deg,#ff7ec8,#ffd24a,#52de97,#55d8ff,#a378ff)'
      : hex(item.color);
  } else if (cat === 'hull') {
    el.style.background = `linear-gradient(135deg, ${hex(item.color)} 55%, ${hex(item.accent)} 55%)`;
  } else if (cat === 'thruster') {
    el.style.background = `linear-gradient(135deg, ${item.colors.map(hex).join(', ')})`;
  } else {
    el.textContent = item.emoji || '✨';
    el.classList.add('emoji');
  }
}

class HangarUI {
  constructor({ el, onChange, onLocked, onName, onDone, onGear }) {
    this.el = el;
    this.onGear = onGear;
    this.onChange = onChange;
    this.onLocked = onLocked;
    this.onName = onName;
    this.onDone = onDone;
    this.tab = 'suit';
    this.tabsEl = el.querySelector('.hangar-tabs');
    this.itemsEl = el.querySelector('.hangar-items');
    this.nameInput = el.querySelector('.hangar-name-input');
    this.doneBtn = el.querySelector('.hangar-done');
    this.doneBtn.addEventListener('click', onDone);

    for (const [cat, def] of Object.entries(CATALOG)) {
      const btn = document.createElement('button');
      btn.className = 'tab';
      btn.dataset.tab = cat;
      btn.innerHTML = `<span class="ti">${def.icon}</span><span>${def.label}</span>`;
      btn.addEventListener('click', () => { this.tab = cat; this.render(); });
      this.tabsEl.appendChild(btn);
    }
    const gearBtn = document.createElement('button');
    gearBtn.className = 'tab gear-tab';
    gearBtn.dataset.tab = 'gear';
    gearBtn.innerHTML = '<span class="ti gear-ti">+</span><span>Gear</span>';
    gearBtn.addEventListener('click', () => { this.tab = 'gear'; this.render(); });
    this.tabsEl.appendChild(gearBtn);

    this.nameInput.addEventListener('input', () => {
      const clean = this.nameInput.value.replace(/[^a-zA-Z0-9 -]/g, '').slice(0, 14);
      SAVE.name = clean;
      this.onName(clean, true);
    });
    this.nameInput.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') this.nameInput.blur();
    });
  }

  open(tab = null) {
    if (tab) this.tab = tab;
    this.nameInput.value = SAVE.name || '';
    this.el.classList.remove('hidden');
    window.ModalStack?.push('hangar', () => this.onDone?.());
    this.render();
  }

  close() {
    window.ModalStack?.remove('hangar');
    this.el.classList.add('hidden');
    this.nameInput.blur();
  }

  render() {
    for (const b of this.tabsEl.children) b.classList.toggle('on', b.dataset.tab === this.tab);
    const crEl = this.el.querySelector('#hangar-crystals');
    if (crEl) crEl.textContent = String(SAVE.crystals || 0);
    const cat = this.tab;
    if (cat === 'gear') { renderGearTab(this.itemsEl, (g, r) => { this.onGear?.(g, r); this.render(); }); return; }
    this.itemsEl.innerHTML = '';
    if (cat === 'visor') {
      const clr = document.createElement('button');
      clr.type = 'button';
      clr.className = 'item' + (SAVE.clearVisor ? ' on' : '');
      clr.innerHTML = `<span class="sw" style="background:radial-gradient(circle at 35% 35%, rgba(255,255,255,0.85), rgba(110,231,255,0.28) 65%, rgba(16,28,48,0.55));border:1px solid rgba(110,231,255,0.65)"></span><span class="il">${SAVE.clearVisor ? 'Clear Glass: ON' : 'Clear Glass: OFF'}</span>`;
      clr.title = 'Toggle transparent visor glass to reveal your astronaut’s animated eyes';
      clr.addEventListener('click', () => {
        SAVE.clearVisor = !SAVE.clearVisor;
        astronaut?.setClearVisor?.(SAVE.clearVisor);
        surface?.astronaut?.setClearVisor?.(SAVE.clearVisor);
        persistSave();
        audio?.tick();
        this.render();
      });
      this.itemsEl.appendChild(clr);
    }
    for (const item of CATALOG[cat].items) {
      const locked = !isOwned(cat, item.id);
      const btn = document.createElement('button');
      btn.className = 'item' + (SAVE.look[cat] === item.id ? ' on' : '') + (locked ? ' locked' : '');
      const sw = document.createElement('span');
      sw.className = 'sw';
      paintSwatch(sw, cat, item);
      const lbl = document.createElement('span');
      lbl.className = 'il';
      lbl.textContent = locked ? 'Locked' : item.name;
      btn.append(sw, lbl);
      if (locked) {
        const lk = document.createElement('span');
        lk.className = 'lock';
        lk.textContent = '🎁 Pod';
        btn.appendChild(lk);
      }
      btn.addEventListener('click', () => {
        if (locked) {
          this.onLocked(item);
          btn.classList.remove('shake');
          btn.offsetWidth;
          btn.classList.add('shake');
          return;
        }
        SAVE.look[cat] = item.id;
        this.render();
        this.onChange(cat, item);
      });
      this.itemsEl.appendChild(btn);
    }
  }
}

// ============================================================================
// Space Log: real-photo gallery of all 18 worlds. A photo unlocks when you
// capture it with the onboard telescope or land on that world. v2 replaced the
// v1 3D friend portraits (which needed an offscreen render per card).
// ============================================================================
function formatCodexText(raw) {
  const s = String(raw || '');
  return s.replace(/\((\d+(?:\.\d+)?)\s*u\)/gi, (_, num) => {
    const val = Number(num);
    if (!isFinite(val)) return '';
    const dist = typeof fmtSpaceDist === 'function' ? fmtSpaceDist(val) : `${Math.round(val * 528).toLocaleString()} km`;
    return `(${dist})`;
  });
}

function codexWorldProfile(entry) {
  const id = entry.bodyId;
  let b = null, parentName = '';
  if (typeof SOLAR_BODIES !== 'undefined') {
    for (const p of SOLAR_BODIES) {
      if (p.id === id) { b = p; break; }
      const m = (p.moons || []).find(x => x.id === id);
      if (m) { b = m; parentName = p.name; break; }
    }
  }
  if (!b && typeof getBodyMeta === 'function') b = getBodyMeta(id);
  const hex = (n, fb) => (typeof n === 'number' ? '#' + n.toString(16).padStart(6, '0') : fb);
  const c1 = hex(b?.color ?? entry.color, '#6ee7ff');
  const c2 = hex(b?.accent, id === 'comet' ? '#1c4d7a' : '#1b263b');
  const hasRing = !!(b?.rings);
  const ringCol = hex(b?.rings?.color, '#e6d8b5');
  let region = '';
  if (id === 'comet') {
    region = 'Periodic Comet · Sol';
  } else if (parentName) {
    const rawKind = String(b?.kind || 'Moon');
    const moonKind = /volcan/i.test(rawKind) ? 'Volcanic Moon'
      : /hazy/i.test(rawKind) ? 'Giant Moon'
      : /ice|icy|geyser|canyon|cliff|fractured|two-tone|retrograde|pure-ice|outer uranian/i.test(rawKind) ? 'Ice Moon'
      : /binary/i.test(rawKind) ? 'Binary Moon'
      : /crater|ancient/i.test(rawKind) ? 'Cratered Moon'
      : /largest/i.test(rawKind) ? 'Giant Moon'
      : /natural satellite|martian/i.test(rawKind) ? 'Moon'
      : rawKind;
    region = `${moonKind} · ${parentName}`;
  } else {
    const rawKind = String(b?.kind || 'World')
      .replace(/\s*\([^)]*\)/g, '')
      .replace(/Inner Oort Cloud Dwarf Candidate/i, 'Oort Dwarf')
      .replace(/Giant Protoplanet|Tilted Protoplanet/i, 'Protoplanet')
      .replace(/Ringed Centaur Asteroid/i, 'Ringed Centaur')
      .replace(/Ringed Dwarf Planet/i, 'Ringed Dwarf')
      .trim();
    const au = b?.au ? String(b.au).split(' (')[0] : '';
    region = au ? `${rawKind} · ${au}` : rawKind;
  }
  return {
    id, c1, c2, hasRing, ringCol, region,
    isStar: id === 'sun',
    isComet: id === 'comet',
    isVerticalRing: id === 'uranus',
    isWideRing: id === 'saturn',
    isOval: id === 'haumea'
  };
}

class CodexUI {
  constructor({ el, onSay, onClose }) {
    this.el = el;
    this.onSay = onSay;
    this.onClose = onClose;
    this.tab = 'photos'; // photos | sigs
    this.tabsWrap = el.querySelector('.codex-tabs');
    this.grid = el.querySelector('.codex-grid');
    this.countEl = el.querySelector('.codex-count');
    this.subEl = el.querySelector('#codex-sub');
    this.factPanel = el.querySelector('.codex-fact');
    if (typeof document !== 'undefined' && !document.getElementById('v9-codex-touch-css')) {
      const st = document.createElement('style');
      st.id = 'v9-codex-touch-css';
      st.textContent = `
        body.touch-ui #codex .cx-tab,
        body.touch-ui #codex .codex-close { min-width: 44px !important; min-height: 44px !important; display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; }
        @media (pointer: coarse), (max-width: 1180px) {
          #codex .cx-tab, #codex .codex-close { min-width: 44px !important; min-height: 44px !important; display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; }
        }
      `;
      document.head.appendChild(st);
    }
    el.querySelector('.codex-close').addEventListener('click', onClose);
    el.addEventListener('click', e => { if (e.target === el) onClose(); });
    el.querySelectorAll('.cx-tab').forEach(b => {
      b.addEventListener('click', () => {
        this.tab = b.dataset.cx;
        this.render([]);
      });
    });
  }

  _syncJournalTab() {
    const hasJournal = !!(window.CosmicJournal && typeof window.CosmicJournal.open === 'function');
    if (!this.tabsWrap) return hasJournal;
    let btn = this.tabsWrap.querySelector('.cx-tab[data-cx="journal"]');
    if (hasJournal && !btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cx-tab';
      btn.dataset.cx = 'journal';
      btn.textContent = '✦ Cosmic Journal';
      btn.addEventListener('click', () => {
        window.CosmicJournal.open({
          onClose: () => this.onClose?.(),
          openClassic: (classicTab) => this.open([], classicTab || 'photos')
        });
      });
      this.tabsWrap.insertBefore(btn, this.tabsWrap.firstChild);
    } else if (!hasJournal && btn) {
      btn.remove();
    }
    return hasJournal;
  }

  open(newWords = [], tab = null) {
    const hasJournal = this._syncJournalTab();
    const wantClassic = tab === 'photos' || tab === 'sigs' || tab === 'classic';
    if (tab === 'photos' || tab === 'sigs') this.tab = tab;
    else if (tab === 'classic') this.tab = 'photos';
    this.render(newWords);
    this.el.classList.remove('hidden');
    window.ModalStack?.push('codex', () => this.onClose?.());
    if (hasJournal && !wantClassic) {
      try {
        window.CosmicJournal.open({
          tab: typeof tab === 'string' ? tab : null,
          onClose: () => this.onClose?.(),
          openClassic: (classicTab) => this.open(newWords, classicTab || 'photos')
        });
      } catch {}
    }
  }

  render(newWords = []) {
    this.el.querySelectorAll('.cx-tab').forEach(b => b.classList.toggle('on', b.dataset.cx === this.tab));
    this.factPanel.classList.add('hidden');
    this.grid.innerHTML = '';

    if (this.tab === 'sigs' && typeof COSMIC_SIGNATURES !== 'undefined') {
      const scanned = COSMIC_SIGNATURES.filter(s => SAVE.scannedSigs && SAVE.scannedSigs[s.id]).length;
      const disc = COSMIC_SIGNATURES.filter(s => SAVE.discoveredSigs && SAVE.discoveredSigs[s.id]).length;
      this.countEl.textContent = `${scanned} / ${COSMIC_SIGNATURES.length} scanned`;
      if (this.subEl) this.subEl.textContent = `Pulse D-Scan (X) in space to detect hidden probes & anomalies (${disc}/${COSMIC_SIGNATURES.length} detected), then warp close and scan (T / E) to archive full telemetry.`;
      for (const s of COSMIC_SIGNATURES) {
        const isScan = !!(SAVE.scannedSigs && SAVE.scannedSigs[s.id]);
        const isDisc = isScan || !!(SAVE.discoveredSigs && SAVE.discoveredSigs[s.id]);
        const col = '#' + s.color.toString(16).padStart(6, '0');
        const media = isDisc ? (window.NasaMediaArchive?.getForSignature?.(s.id) || null) : null;
        const card = document.createElement('button');
        card.className = 'card photo-card-tile' + (isScan ? '' : ' locked');
        const frame = document.createElement('span');
        if (isDisc && media) {
          frame.className = 'tile-img v9-sig-photo';
          const src = window.NasaMediaArchive.resolvePhotoSrc(media);
          const fbBody = media.fallbackBodyId || media.bodyId || 'earth';
          frame.innerHTML = `<img src="${esc(src)}" alt="${esc(formatCodexText(s.name))}" loading="lazy" decoding="async" data-v9-fb-body="${esc(fbBody)}" onerror="window.NasaMediaArchive&&window.NasaMediaArchive._onImgError(this)">` +
            (media.year ? `<span class="v9-sig-yr">${esc(media.year)}</span>` : '') +
            (media.video ? `<span class="v9-sig-vid-dot">▶ Video</span>` : '');
          frame.title = `Open Real NASA View: ${media.title}`;
          frame.addEventListener('click', e => {
            e.stopPropagation();
            this.showSigFact(s, isDisc, isScan);
            window.NasaMediaArchive?.openTheater?.(media);
          });
        } else {
          frame.className = 'tile-img';
          frame.innerHTML = `<span class="sig-tile-glyph" style="color:${isDisc ? col : 'rgba(130,175,215,0.28)'}">${isDisc ? sigTypeGlyph(s) : '?'}</span>`;
        }
        const nm = document.createElement('span');
        nm.className = 'name';
        nm.textContent = isDisc ? formatCodexText(s.name) : `Unresolved (${s.code})`;
        const sub = document.createElement('span');
        sub.className = 'card-sub';
        sub.textContent = isScan
          ? `${media?.year ? media.year + ' · ' : ''}${s.agency} · ${formatCodexText(s.au).split(' (')[0]}`
          : isDisc ? `${media?.year ? media.year + ' · ' : ''}Detected — warp close & scan` : 'Pulse D-Scan (X) to locate';
        card.append(frame, nm, sub);
        if (isScan) {
          const badge = document.createElement('span');
          badge.className = 'badge';
          badge.textContent = 'LOGGED';
          card.appendChild(badge);
        }
        card.addEventListener('click', () => this.showSigFact(s, isDisc, isScan));
        this.grid.appendChild(card);
      }
      return;
    }

    const unlockedCount = COSMIC_FRIENDS.filter(e => isPhotoUnlocked(e.bodyId)).length;
    this.countEl.textContent = `${unlockedCount} / ${COSMIC_FRIENDS.length} photos`;
    if (this.subEl) this.subEl.textContent = 'Real photographs from NASA and ESA spacecraft and telescopes. Capture each world with your telescope (T) or land on it to unlock its photo and science brief.';

    for (const entry of COSMIC_FRIENDS) {
      const unlocked = isPhotoUnlocked(entry.bodyId);
      const p = WORLD_PHOTOS[entry.bodyId];
      const prof = codexWorldProfile(entry);
      const card = document.createElement('button');
      card.className = 'card photo-card-tile' + (unlocked ? '' : ' locked unexplored');
      const frame = document.createElement('span');
      frame.className = 'tile-img';
      if (unlocked) {
        const worldMedia = window.NasaMediaArchive?.getForWorld?.(entry.bodyId) || null;
        frame.className = 'tile-img v9-sig-photo';
        const img = document.createElement('img');
        img.src = photoUrl(entry.bodyId);
        img.alt = entry.displayName || entry.worldName || entry.word;
        img.decoding = 'async';
        img.loading = 'lazy';
        frame.appendChild(img);
        if (worldMedia?.year) {
          const yr = document.createElement('span');
          yr.className = 'v9-sig-yr';
          yr.textContent = String(worldMedia.year);
          frame.appendChild(yr);
        }
        if (worldMedia?.video) {
          const vd = document.createElement('span');
          vd.className = 'v9-sig-vid-dot';
          vd.textContent = '▶ Video';
          frame.appendChild(vd);
        }
      } else {
        frame.style.setProperty('--c1', prof.c1);
        frame.style.setProperty('--c2', prof.c2);
        const embCls = [
          'cx-emblem',
          prof.isStar ? 'is-star' : '',
          prof.isComet ? 'is-comet' : '',
          prof.isOval ? 'is-oval' : '',
          prof.hasRing ? (prof.isWideRing ? 'has-ring wide' : prof.isVerticalRing ? 'has-ring vert' : 'has-ring thin') : ''
        ].filter(Boolean).join(' ');
        const ringHtml = prof.hasRing ? `<span class="cx-ring" style="--rc:${prof.ringCol}"></span>` : '';
        const tailHtml = prof.isComet ? '<span class="cx-comet-tail"></span>' : '';
        frame.innerHTML = `<span class="${embCls}" aria-hidden="true">${tailHtml}<span class="cx-planet"></span>${ringHtml}</span>`;
      }

      const nm = document.createElement('span');
      nm.className = 'name';
      nm.textContent = entry.displayName || entry.worldName || entry.word;

      const sub = document.createElement('span');
      sub.className = 'card-sub';
      sub.textContent = unlocked && p ? `${p.by.split(' (')[0]} · ${p.year}` : prof.region;

      card.append(frame, nm, sub);
      if (SAVE.photos && SAVE.photos[entry.bodyId]) {
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = 'CAPTURED';
        card.appendChild(badge);
      } else if (!unlocked) {
        const tag = document.createElement('span');
        tag.className = 'cx-unexplored';
        tag.textContent = 'UNEXPLORED';
        card.appendChild(tag);
      }
      if (newWords.includes(entry.word)) {
        const nt = document.createElement('span');
        nt.className = 'new-tag';
        nt.textContent = 'NEW';
        card.appendChild(nt);
      }

      card.addEventListener('click', () => {
        card.classList.remove('boing');
        void card.offsetWidth;
        card.classList.add('boing');
        this.onSay(entry, unlocked);
        this.showFact(entry);
      });
      this.grid.appendChild(card);
    }
  }

  showSigFact(s, isDisc, isScan) {
    const cleanName = formatCodexText(s.name);
    const cleanAu = formatCodexText(s.au);
    const media = isDisc ? (window.NasaMediaArchive?.getForSignature?.(s.id) || null) : null;
    const mediaHtml = media ? (window.NasaMediaArchive.renderInlineStrip(media, { compact: false }) || '') : '';
    if (!isDisc) {
      this.factPanel.innerHTML = `<div class="fact-head"><b>${esc(s.code)}</b> · unresolved cosmic signature</div>
        <div class="fact-text">Launch into space and press <b>X</b> (or tap <b>D-SCAN</b> on the ship HUD) to triangulate this hidden astronomical signal.</div>`;
    } else if (!isScan) {
      this.factPanel.innerHTML = `<div class="fact-head"><b>${esc(cleanName)}</b> · ${esc(s.code)} · signal detected</div>
        ${mediaHtml}
        <div class="fact-text">Located at ${esc(cleanAu)}. Select it in your <b>Overview → Sigs</b> tab, engage <b>Warp</b>, and press <b>T / E</b> up close to archive its full dossier (+${s.rewardCrystals} crystals, +${s.rewardStars} star${s.rewardStars > 1 ? 's' : ''}).</div>`;
    } else {
      this.factPanel.innerHTML = `
        <div class="fact-head"><b>${esc(cleanName)}</b> · ${esc(s.kind)} · ${esc(s.agency)}</div>
        ${mediaHtml}
        <div class="fact-text">${esc(formatCodexText(s.summary))}</div>
        <div class="fact-stats"><span>${esc(cleanAu)}</span><span>${esc(s.launched)}</span><span>${esc(s.signalFreq)}</span><span>${esc(formatCodexText(s.telemetry))}</span></div>
        <ul class="sg-lore" style="margin-top:8px">${s.lore.map(l => `<li>${esc(formatCodexText(l))}</li>`).join('')}</ul>`;
    }
    if (media) {
      this.factPanel.querySelectorAll('[data-v9-open-theater]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          const playVideo = btn.getAttribute('data-v9-play-video') === '1';
          window.NasaMediaArchive?.openTheater?.(media, { playVideo });
        });
      });
    }
    this.factPanel.classList.remove('hidden');
    this.factPanel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  showFact(entry) {
    const id = entry.bodyId;
    const meta = getBodyMeta(id);
    if (!isPhotoUnlocked(id)) {
      const prof = codexWorldProfile(entry);
      this.factPanel.innerHTML = `
        <div class="fact-head"><b>${esc(meta.name)}</b> · ${esc(prof.region)} · <span class="cx-unexp-inline">Unexplored</span></div>
        <div class="fact-text">Fly close to ${esc(meta.name)} and press <b>T</b> (Scope) to reveal its real NASA/ESA photograph, or land on its surface to archive its field dossier.</div>`;
      this.factPanel.classList.remove('hidden');
      return;
    }
    const worldMedia = window.NasaMediaArchive?.getForWorld?.(id) || null;
    const worldMediaHtml = worldMedia ? (window.NasaMediaArchive.renderInlineStrip(worldMedia, { compact: false }) || '') : '';
    const stats = meta.au
      ? `<div class="fact-stats">
          <span>${esc(meta.au)}</span><span>${esc(meta.diameter)}</span>
          <span>Moons: ${esc(meta.moonsCount)}</span><span>Gravity: ${esc(meta.gravity)}</span><span>${esc(meta.temp)}</span>
        </div>`
      : '';
    this.factPanel.innerHTML = `
      <div class="codex-detail">
        ${photoFigureHtml(id, { cls: 'codex-fig' })}
        <div class="codex-info">
          <div class="fact-head"><b>${esc(meta.name)}</b> · ${esc(meta.kind || '')}</div>
          <div class="fact-text">${esc(entry.fact)}</div>
          ${worldMediaHtml}
          ${stats}
          ${factBlocksHtml(id)}
        </div>
      </div>`;
    bindPhotoButtons(this.factPanel);
    if (worldMedia) {
      this.factPanel.querySelectorAll('[data-v9-open-theater]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          const playVideo = btn.getAttribute('data-v9-play-video') === '1';
          window.NasaMediaArchive?.openTheater?.(worldMedia, { playVideo });
        });
      });
    }
    this.factPanel.classList.remove('hidden');
    this.factPanel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  close() {
    window.ModalStack?.remove('codex');
    this.el.classList.add('hidden');
    if (window.CosmicJournal?.active) {
      try { window.CosmicJournal.close?.(); } catch {}
    }
  }
}
