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
  constructor({ el, onChange, onLocked, onName, onDone }) {
    this.el = el;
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

  open() {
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
    const cat = this.tab;
    this.itemsEl.innerHTML = '';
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
// 3D Friend Portrait Renderer + Cosmic Codex ("Space Log & Astronomy Guide")
// ============================================================================
// Portraits render on the MAIN renderer into a small offscreen target (v1
// spun up a second WebGL context with preserveDrawingBuffer and never freed it,
// which is risky on iPad where live contexts and GPU memory are limited).
class PortraitRenderer {
  constructor(size = 180, getRenderer) {
    this.size = size;
    this.getRenderer = getRenderer;
    this.cache = new Map();
    this.queue = [];
    this.rt = null;
  }

  init() {
    if (this.rt) return;
    this.rt = new THREE.WebGLRenderTarget(this.size, this.size, { samples: 4 });
    this.rt.texture.colorSpace = THREE.SRGBColorSpace;
    this.pixels = new Uint8Array(this.size * this.size * 4);
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = this.size;
    this.ctx2d = this.canvas.getContext('2d');
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xd8ecff, 0x3b2c66, 1.8));
    const dl = new THREE.DirectionalLight(0xffffff, 2.2);
    dl.position.set(3, 5, 6);
    this.scene.add(dl);
    this.cam = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
  }

  render(entry) {
    if (this.cache.has(entry.word)) return this.cache.get(entry.word);
    this.init();
    const r = this.getRenderer();
    const obj = buildCosmicFriend(entry);
    obj.rotation.y = -0.35;
    obj.userData.update(0.3, 'idle');
    this.scene.add(obj);
    const box = new THREE.Box3().setFromObject(obj);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const dist = (Math.max(size.x, size.y, size.z) * 0.65) / Math.tan((this.cam.fov * Math.PI) / 360) + 0.4;
    this.cam.position.set(center.x + dist * 0.15, center.y + dist * 0.14, center.z + dist);
    this.cam.lookAt(center);

    const prevTarget = r.getRenderTarget();
    const prevAlpha = r.getClearAlpha();
    r.setClearAlpha(0);
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(this.scene, this.cam);
    r.readRenderTargetPixels(this.rt, 0, 0, this.size, this.size, this.pixels);
    r.setRenderTarget(prevTarget);
    r.setClearAlpha(prevAlpha);

    // GL rows are bottom-up; flip into the 2D canvas.
    const img = this.ctx2d.createImageData(this.size, this.size);
    const row = this.size * 4;
    for (let y = 0; y < this.size; y++) img.data.set(this.pixels.subarray((this.size - 1 - y) * row, (this.size - y) * row), y * row);
    this.ctx2d.putImageData(img, 0, 0);
    const url = this.canvas.toDataURL('image/png');

    this.scene.remove(obj);
    disposeTree(obj);
    this.cache.set(entry.word, url);
    return url;
  }

  fill(imgs) {
    this.queue = [...imgs];
    const step = () => {
      const t0 = performance.now();
      while (this.queue.length && performance.now() - t0 < 14) {
        const img = this.queue.shift();
        const entry = COSMIC_FRIENDS.find(f => f.word === img.dataset.word);
        if (entry) {
          img.src = this.render(entry);
          img.classList.add('ready');
        }
      }
      if (this.queue.length) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}

class CodexUI {
  constructor({ el, onSay, onClose, getRenderer }) {
    this.el = el;
    this.onSay = onSay;
    this.grid = el.querySelector('.codex-grid');
    this.countEl = el.querySelector('.codex-count');
    this.factPanel = el.querySelector('.codex-fact');
    this.portraits = new PortraitRenderer(180, getRenderer);
    el.querySelector('.codex-close').addEventListener('click', onClose);
    el.addEventListener('click', e => { if (e.target === el) onClose(); });
  }

  open(newWords = []) {
    const foundCount = Object.keys(SAVE.friends).length;
    this.countEl.textContent = `${foundCount} / ${COSMIC_FRIENDS.length}`;
    this.factPanel.classList.add('hidden');
    this.grid.innerHTML = '';
    const imgs = [];

    for (const entry of COSMIC_FRIENDS) {
      const rec = SAVE.friends[entry.word];
      const locked = !rec;
      const card = document.createElement('button');
      card.className = 'card' + (locked ? ' locked' : '');
      const img = document.createElement('img');
      img.dataset.word = entry.word;
      img.alt = locked ? 'Unknown cosmic friend' : entry.word;
      imgs.push(img);

      const nm = document.createElement('span');
      nm.className = 'name';
      nm.textContent = entry.worldName || entry.word;

      const sub = document.createElement('span');
      sub.className = 'card-sub';
      const st = SAVE.worldStamps?.[entry.bodyId] || {};
      const stamps = (st.mini ? '🎮' : '') + (st.quiz ? '🧠' : '');
      sub.textContent = locked ? entry.miniGame.landmark : (stamps ? `${stamps} ${entry.baseName}` : entry.baseName);

      card.append(img, nm, sub);
      if (rec) {
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = `×${rec.n}`;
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
        card.offsetWidth;
        card.classList.add('boing');
        this.onSay(entry, !locked);
        if (!locked) this.showFact(entry);
      });
      this.grid.appendChild(card);
    }

    this.el.classList.remove('hidden');
    this.portraits.fill(imgs);
  }

  showFact(entry) {
    // Look up astronomical body metadata!
    let bodyDef = SOLAR_BODIES.find(b => b.id === entry.bodyId);
    if (!bodyDef) {
      for (const p of SOLAR_BODIES) {
        const m = (p.moons || []).find(x => x.id === entry.bodyId);
        if (m) { bodyDef = m; break; }
      }
    }
    const stats = bodyDef && bodyDef.au
      ? `<div class="fact-stats">
          <span>☀ ${bodyDef.au}</span>
          <span>📏 ${bodyDef.diameter}</span>
          <span>🌙 Moons: ${bodyDef.moonsCount}</span>
          <span>⚖ Gravity: ${bodyDef.gravity}</span>
          <span>🌡 ${bodyDef.temp}</span>
        </div>`
      : '';
    this.factPanel.innerHTML = `
      <div class="fact-head">
        <b>✨ ${entry.word.toUpperCase()}</b> — ${entry.friendName} at <i>${entry.baseName}</i>
      </div>
      <div class="fact-text">🔭 ${entry.fact}</div>
      ${stats}
    `;
    this.factPanel.classList.remove('hidden');
  }

  close() {
    this.el.classList.add('hidden');
  }
}
