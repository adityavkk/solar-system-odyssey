// ============================================================================
// 04c-hangar-codex.js — Hangar Customization + Functional Gear Upgrades UI,
// and Cosmic Space Log Real-Photo Gallery (fixes Halley's Comet label &
// visited/captured unlock badges!).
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
  constructor({ el, onChange, onUpgrade, onLocked, onName, onDone }) {
    this.el = el;
    this.onChange = onChange;
    this.onUpgrade = onUpgrade;
    this.onLocked = onLocked;
    this.onName = onName;
    this.tab = 'gear';
    this.tabsEl = el.querySelector('.hangar-tabs');
    this.itemsEl = el.querySelector('.hangar-items');
    this.nameInput = el.querySelector('.hangar-name-input');
    this.crystalEl = el.querySelector('#hangar-crystals');
    this.doneBtn = el.querySelector('.hangar-done');
    this.doneBtn.addEventListener('click', onDone);

    // Functional Gear Upgrades tab first so players discover real gameplay upgrades immediately!
    const gearBtn = document.createElement('button');
    gearBtn.className = 'tab gear-tab';
    gearBtn.dataset.tab = 'gear';
    gearBtn.innerHTML = `<span class="ti">⚡</span><span>Gear</span>`;
    gearBtn.addEventListener('click', () => { this.tab = 'gear'; this.render(); });
    this.tabsEl.appendChild(gearBtn);

    for (const [cat, def] of Object.entries(CATALOG)) {
      const btn = document.createElement('button');
      btn.className = 'tab';
      btn.dataset.tab = cat;
      btn.innerHTML = `<span class="ti">${def.icon}</span><span>${def.label}</span>`;
      btn.addEventListener('click', () => { this.tab = cat; this.render(); });
      this.tabsEl.appendChild(btn);
    }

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

  open(defaultTab = null) {
    if (defaultTab) this.tab = defaultTab;
    this.nameInput.value = SAVE.name || '';
    this.el.classList.remove('hidden');
    this.render();
  }

  close() {
    this.el.classList.add('hidden');
    this.nameInput.blur();
  }

  render() {
    if (this.crystalEl) this.crystalEl.textContent = String(SAVE.crystals || 0);
    for (const b of this.tabsEl.children) b.classList.toggle('on', b.dataset.tab === this.tab);
    const cat = this.tab;
    this.itemsEl.innerHTML = '';
    this.itemsEl.classList.toggle('gear-list', cat === 'gear');

    if (cat === 'gear' && typeof GEAR_UPGRADES !== 'undefined') {
      for (const g of GEAR_UPGRADES) {
        const lvl = getGearLevel(g.id);
        const maxed = lvl >= g.costs.length;
        const nextCost = maxed ? 0 : g.costs[lvl];
        const canAfford = !maxed && (SAVE.crystals || 0) >= nextCost;
        const card = document.createElement('div');
        card.className = 'gear-card' + (maxed ? ' maxed' : canAfford ? ' afford' : '');
        const pips = g.costs.map((_, i) => `<i class="gp ${i < lvl ? 'on' : ''}"></i>`).join('');
        const statText = lvl > 0 ? g.tierLabels[lvl - 1] : `Tier 1: ${g.tierLabels[0]}`;
        card.innerHTML = `
          <div class="gc-top">
            <span class="gc-icon">${g.icon}</span>
            <div class="gc-info">
              <div class="gc-name"><b>${g.name}</b><span class="gc-pips">${pips}</span></div>
              <div class="gc-stat">${maxed ? 'MAX · ' : ''}${statText}</div>
            </div>
            <button class="gc-buy" ${maxed ? 'disabled' : ''}>${maxed ? 'MAXED' : `<span class="crystal-icon"></span>${nextCost}`}</button>
          </div>
          <div class="gc-desc">${g.desc}${!maxed && lvl > 0 ? ` <b>Next:</b> ${g.tierLabels[lvl]}` : ''}</div>
        `;
        const btn = card.querySelector('.gc-buy');
        btn.addEventListener('click', () => {
          const res = buyGearUpgrade(g.id);
          if (!res.ok) {
            if (typeof audio !== 'undefined') audio.boop();
            card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
            return;
          }
          this.render();
          this.onUpgrade?.(res);
        });
        this.itemsEl.appendChild(card);
      }
      return;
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
// Space Log: real-photo gallery of all 18 worlds. Unlocks via telescope OR
// landing on the world (SAVE.friends) OR scanning / stamping!
// ============================================================================
class CodexUI {
  constructor({ el, onSay, onClose }) {
    this.el = el;
    this.onSay = onSay;
    this.grid = el.querySelector('.codex-grid');
    this.countEl = el.querySelector('.codex-count');
    this.factPanel = el.querySelector('.codex-fact');
    el.querySelector('.codex-close').addEventListener('click', onClose);
    el.addEventListener('click', e => { if (e.target === el) onClose(); });
  }

  open(newWords = []) {
    const unlockedCount = COSMIC_FRIENDS.filter(e => isPhotoUnlocked(e.bodyId)).length;
    this.countEl.textContent = `${unlockedCount} / ${COSMIC_FRIENDS.length} photos`;
    this.factPanel.classList.add('hidden');
    this.grid.innerHTML = '';

    for (const entry of COSMIC_FRIENDS) {
      const displayName = entry.bodyId === 'comet' ? "Halley's Comet" : (entry.worldName || entry.word);
      const unlocked = isPhotoUnlocked(entry.bodyId);
      const p = WORLD_PHOTOS[entry.bodyId];
      const card = document.createElement('button');
      card.className = 'card photo-card-tile' + (unlocked ? '' : ' locked');
      card.dataset.bodyId = entry.bodyId;
      const frame = document.createElement('span');
      frame.className = 'tile-img';
      if (unlocked) {
        const img = document.createElement('img');
        img.src = photoUrl(entry.bodyId);
        img.alt = displayName;
        img.decoding = 'async';
        img.loading = 'lazy';
        frame.appendChild(img);
      } else {
        frame.textContent = '?';
      }

      const nm = document.createElement('span');
      nm.className = 'name';
      nm.textContent = displayName;

      const sub = document.createElement('span');
      sub.className = 'card-sub';
      sub.textContent = unlocked && p ? `${p.by.split(' (')[0]} · ${p.year}` : 'Photograph or land to unlock';

      card.append(frame, nm, sub);
      if (SAVE.photos && SAVE.photos[entry.bodyId]) {
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = 'CAPTURED';
        card.appendChild(badge);
      } else if (unlocked) {
        const badge = document.createElement('span');
        badge.className = 'badge visited';
        badge.textContent = 'VISITED';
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
    this.el.classList.remove('hidden');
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
