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
    this.render();
  }

  close() {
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
class CodexUI {
  constructor({ el, onSay, onClose }) {
    this.el = el;
    this.onSay = onSay;
    this.tab = 'photos'; // photos | sigs
    this.grid = el.querySelector('.codex-grid');
    this.countEl = el.querySelector('.codex-count');
    this.subEl = el.querySelector('#codex-sub');
    this.factPanel = el.querySelector('.codex-fact');
    el.querySelector('.codex-close').addEventListener('click', onClose);
    el.addEventListener('click', e => { if (e.target === el) onClose(); });
    el.querySelectorAll('.cx-tab').forEach(b => {
      b.addEventListener('click', () => {
        this.tab = b.dataset.cx;
        this.render([]);
      });
    });
  }

  open(newWords = [], tab = null) {
    if (tab) this.tab = tab;
    this.render(newWords);
    this.el.classList.remove('hidden');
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
        const card = document.createElement('button');
        card.className = 'card photo-card-tile' + (isScan ? '' : ' locked');
        const frame = document.createElement('span');
        frame.className = 'tile-img';
        frame.innerHTML = `<span class="sig-tile-glyph" style="color:${isDisc ? col : 'rgba(130,175,215,0.28)'}">${isDisc ? sigTypeGlyph(s) : '?'}</span>`;
        const nm = document.createElement('span');
        nm.className = 'name';
        nm.textContent = isDisc ? s.name : `Unresolved (${s.code})`;
        const sub = document.createElement('span');
        sub.className = 'card-sub';
        sub.textContent = isScan ? `${s.agency} · ${s.au.split(' (')[0]}` : isDisc ? 'Detected — warp close & scan' : 'Pulse D-Scan (X) to locate';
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
      const card = document.createElement('button');
      card.className = 'card photo-card-tile' + (unlocked ? '' : ' locked');
      const frame = document.createElement('span');
      frame.className = 'tile-img';
      if (unlocked) {
        const img = document.createElement('img');
        img.src = photoUrl(entry.bodyId);
        img.alt = entry.displayName || entry.worldName || entry.word;
        img.decoding = 'async';
        img.loading = 'lazy';
        frame.appendChild(img);
      } else {
        frame.textContent = '?';
      }

      const nm = document.createElement('span');
      nm.className = 'name';
      nm.textContent = entry.displayName || entry.worldName || entry.word;

      const sub = document.createElement('span');
      sub.className = 'card-sub';
      sub.textContent = unlocked && p ? `${p.by.split(' (')[0]} · ${p.year}` : 'Photograph it with your telescope';

      card.append(frame, nm, sub);
      if (SAVE.photos && SAVE.photos[entry.bodyId]) {
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = 'CAPTURED';
        card.appendChild(badge);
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
    if (!isDisc) {
      this.factPanel.innerHTML = `<div class="fact-head"><b>${esc(s.code)}</b> · unresolved cosmic signature</div>
        <div class="fact-text">Launch into space and press <b>X</b> (or tap <b>D-SCAN</b> on the ship HUD) to triangulate this hidden astronomical signal.</div>`;
    } else if (!isScan) {
      this.factPanel.innerHTML = `<div class="fact-head"><b>${esc(s.name)}</b> · ${esc(s.code)} · signal detected</div>
        <div class="fact-text">Located at ${esc(s.au)}. Select it in your <b>Overview → Sigs</b> tab, engage <b>Warp</b>, and press <b>T / E</b> up close to archive its full dossier (+${s.rewardCrystals} crystals, +${s.rewardStars} star${s.rewardStars > 1 ? 's' : ''}).</div>`;
    } else {
      this.factPanel.innerHTML = `
        <div class="fact-head"><b>${esc(s.name)}</b> · ${esc(s.kind)} · ${esc(s.agency)}</div>
        <div class="fact-text">${esc(s.summary)}</div>
        <div class="fact-stats"><span>${esc(s.au)}</span><span>${esc(s.launched)}</span><span>${esc(s.signalFreq)}</span><span>${esc(s.telemetry)}</span></div>
        <ul class="sg-lore" style="margin-top:8px">${s.lore.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
    }
    this.factPanel.classList.remove('hidden');
    this.factPanel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  showFact(entry) {
    const id = entry.bodyId;
    const meta = getBodyMeta(id);
    if (!isPhotoUnlocked(id)) {
      this.factPanel.innerHTML = `
        <div class="fact-head"><b>${esc(meta.name)}</b> · photo locked</div>
        <div class="fact-text">Fly close to ${esc(meta.name)} and press <b>T</b> (or tap <b>PHOTO</b>) to capture its real photograph, or land on it.</div>`;
      this.factPanel.classList.remove('hidden');
      return;
    }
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
          ${stats}
          ${factBlocksHtml(id)}
        </div>
      </div>`;
    bindPhotoButtons(this.factPanel);
    this.factPanel.classList.remove('hidden');
    this.factPanel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  close() {
    this.el.classList.add('hidden');
  }
}
