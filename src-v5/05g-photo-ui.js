// ============================================================================
// 05g-photo-ui.js — Real-photo presentation: photo figures with honest
// credits, rich fact blocks, the telescope capture card and a fullscreen
// tap-to-zoom lightbox.
// ============================================================================
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function photoFigureHtml(bodyId, { cls = '', caption = true } = {}) {
  const p = WORLD_PHOTOS[bodyId];
  if (!p) return '';
  const meta = getBodyMeta(bodyId);
  return `
    <figure class="photo-fig ${cls} kind-${p.kind}">
      <button class="photo-open" data-photo="${bodyId}" aria-label="View ${esc(meta.name)} photo full screen">
        <img src="${photoUrl(bodyId)}" data-body-photo="${bodyId}" alt="${esc(meta.name)}: ${esc(p.note)}" decoding="async" />
        <span class="photo-kind">${PHOTO_KIND_LABEL[p.kind]}</span>
        <span class="photo-zoom" aria-hidden="true">⤢</span>
      </button>
      ${caption ? `<figcaption><b>${esc(p.by)}</b> · ${p.year} · ${esc(p.credit)}<br><span>${esc(p.note)}</span></figcaption>` : ''}
    </figure>`;
}

function factBlocksHtml(bodyId) {
  const f = WORLD_FACTS[bodyId];
  if (!f) return '';
  const li = arr => arr.map(x => `<li>${esc(x)}</li>`).join('');
  return `
    <div class="fact-blocks">
      <section class="fb records"><h4>Wild records</h4><ul>${li(f.records)}</ul></section>
      <section class="fb stand"><h4>What if you stood there?</h4><p>${esc(f.stand)}</p></section>
      <section class="fb visitors"><h4>Spacecraft visitors</h4><ul>${li(f.visitors)}</ul></section>
    </div>`;
}

// Wire every .photo-open inside a container to the lightbox + graceful offline portrait fallback.
function bindPhotoButtons(root) {
  root.querySelectorAll('img[data-body-photo]').forEach(img => {
    if (img._fbWired) return;
    img._fbWired = true;
    img.addEventListener('error', () => {
      if (img.dataset.fbUsed) return;
      img.dataset.fbUsed = '1';
      const id = img.dataset.bodyPhoto;
      if (typeof photoFallbackUrl === 'function') img.src = photoFallbackUrl(id);
    });
  });
  root.querySelectorAll('.photo-open').forEach(b => {
    b.addEventListener('click', e => { e.stopPropagation(); openLightbox(b.dataset.photo); });
  });
}

// --- Fullscreen lightbox -------------------------------------------------------
const LB = { open: false, zoom: false, id: null };

function openLightbox(bodyId) {
  const el = $('lightbox');
  const meta = getBodyMeta(bodyId);
  const p = WORLD_PHOTOS[bodyId];
  if (!el || !p) return;
  LB.open = true; LB.zoom = false; LB.id = bodyId;
  const img = $('lb-img');
  img.dataset.fbUsed = '';
  img.onerror = () => {
    if (img.dataset.fbUsed) return;
    img.dataset.fbUsed = '1';
    if (typeof photoFallbackUrl === 'function') img.src = photoFallbackUrl(bodyId);
  };
  img.src = photoUrl(bodyId);
  img.alt = `${meta.name}: ${p.note}`;
  img.style.transformOrigin = '50% 50%';
  el.classList.remove('zoomed');
  $('lb-title').textContent = `${meta.name} · ${PHOTO_KIND_LABEL[p.kind]}`;
  $('lb-caption').textContent = `${p.by} · ${p.year} · ${p.credit}. ${p.note}`;
  show('lightbox', true);
  pointer.reset();
  keysDown.clear();
  syncBodyClasses();
  $('lb-close').focus({ preventScroll: true });
}

function closeLightbox() {
  if (!LB.open) return;
  LB.open = false;
  show('lightbox', false);
  syncBodyClasses();
}

function initLightbox() {
  const el = $('lightbox'), img = $('lb-img');
  const origin = e => {
    const r = img.getBoundingClientRect();
    const x = clamp((e.clientX - r.left) / r.width, 0, 1) * 100;
    const y = clamp((e.clientY - r.top) / r.height, 0, 1) * 100;
    img.style.transformOrigin = `${x.toFixed(1)}% ${y.toFixed(1)}%`;
  };
  img.addEventListener('click', e => {
    e.stopPropagation();
    LB.zoom = !LB.zoom;
    if (LB.zoom) origin(e);
    el.classList.toggle('zoomed', LB.zoom);
  });
  // While zoomed, moving a finger / mouse pans by moving the zoom origin.
  img.addEventListener('pointermove', e => { if (LB.zoom) origin(e); });
  el.addEventListener('click', e => { if (e.target === el || e.target.classList.contains('lb-stage')) closeLightbox(); });
  $('lb-close').addEventListener('click', e => { e.stopPropagation(); closeLightbox(); });
  const bar = el.querySelector('.lb-bar');
  if (bar && !bar.querySelector('#lb-studio')) {
    const stBtn = document.createElement('button');
    stBtn.type = 'button';
    stBtn.id = 'lb-studio';
    stBtn.className = 'pill-btn';
    stBtn.style.cssText = 'font-size:11.5px;padding:5px 10px;white-space:nowrap;flex-shrink:0';
    stBtn.textContent = '📷 Open Photo Studio';
    stBtn.title = 'Open HUD-Free NASA Photo Studio';
    stBtn.addEventListener('click', e => {
      e.stopPropagation();
      closeLightbox();
      if (G.state === 'codex' && G.codexReturnRun && typeof resumeRunFromOverlay === 'function') resumeRunFromOverlay();
      if (typeof PhotoStudio !== 'undefined' && PhotoStudio.open) PhotoStudio.open();
    });
    bar.insertBefore(stBtn, $('lb-close'));
  }
}

// --- Telescope capture card ------------------------------------------------------
function showPhotoCard(bodyId, isNew) {
  const meta = getBodyMeta(bodyId);
  const p = WORLD_PHOTOS[bodyId];
  const card = $('photo-card');
  // Clean, low-text card: title, photo, one-line caption, tiny credit, bonus trivia.
  const caption = p ? String(p.note || '').split(/[.!?](\s|$)/)[0] : '';
  card.innerHTML = `
    <div class="pc-head">
      <span>${esc(meta.name.toUpperCase())}${isNew ? ' · +15 ◆' : ''}</span>
      <button class="dc-close" id="btn-pc-close" aria-label="Close">✕</button>
    </div>
    ${photoFigureHtml(bodyId, { cls: 'pc-fig', caption: false })}
    ${caption ? `<div class="pc-fact">${esc(caption)}</div>` : ''}
    ${p ? `<div class="pc-credit" style="font-size:10.5px;opacity:.6;margin-top:2px">${esc(p.by)} · ${p.year}</div>` : ''}
    <div style="display:flex;gap:6px;margin-top:8px">
      <button type="button" class="ch-next-btn" id="btn-pc-read" style="min-height:44px;padding:0 10px;flex-shrink:0" aria-label="Read aloud">🔊</button>
      <button type="button" class="ch-next-btn" id="btn-pc-studio" style="min-height:44px;padding:0 9px;font-size:12px;white-space:nowrap;flex-shrink:0" title="Open HUD-Free NASA Photo Studio" aria-label="Open Photo Studio">📷 Studio</button>
      <button type="button" class="ch-next-btn primary" id="btn-pc-trivia" style="flex:1;min-width:0;min-height:44px;padding:0 8px;font-size:12px">❓ Bonus Trivia (+15 ◆)</button>
    </div>
  `;
  bindPhotoButtons(card);
  $('btn-pc-close').onclick = e => { e.stopPropagation(); hidePhotoCard(); };
  $('btn-pc-read').onclick = e => {
    e.stopPropagation();
    const line = caption ? `${meta.name}. ${caption}.` : (meta.fact ? `${meta.name} ${meta.fact}` : meta.name);
    speech?.say?.(line, { pitch: 1.08 });
  };
  $('btn-pc-studio').onclick = e => {
    e.stopPropagation();
    hidePhotoCard();
    if (typeof PhotoStudio !== 'undefined' && PhotoStudio.open) PhotoStudio.open();
  };
  if (isNew && caption && typeof speech !== 'undefined' && !speech.muted) {
    speech.say(`${meta.name}. ${caption}.`, { pitch: 1.08 });
  }
  $('btn-pc-trivia').onclick = e => {
    e.stopPropagation();
    hidePhotoCard();
    if (typeof window.__openQuickTrivia === 'function') window.__openQuickTrivia({ bodyId, worldName: meta.name });
  };
  show('photo-card', true);
  G.photoCardT = 12;
  window.ModalStack?.push?.('photo-card', hidePhotoCard);
}

function hidePhotoCard() {
  G.photoCardT = 0;
  show('photo-card', false);
  window.ModalStack?.remove?.('photo-card');
}

// --- Viewfinder overlay -------------------------------------------------------------
function showViewfinder(on, name = '') {
  show('viewfinder', on);
  if (on) {
    setText($('vf-label'), `TELESCOPE · FRAMING ${name.toUpperCase()}`);
    $('vf-bar').style.transform = 'scaleX(0)';
  }
}
