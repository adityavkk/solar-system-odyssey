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
        <img src="${photoUrl(bodyId)}" alt="${esc(meta.name)}: ${esc(p.note)}" decoding="async" />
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

// Wire every .photo-open inside a container to the lightbox.
function bindPhotoButtons(root) {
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
}

// --- Telescope capture card ------------------------------------------------------
function showPhotoCard(bodyId, isNew, reward = 15) {
  const meta = getBodyMeta(bodyId);
  const f = WORLD_FACTS[bodyId];
  const card = $('photo-card');
  card.innerHTML = `
    <div class="pc-head">
      <span>${isNew ? 'TELESCOPE CAPTURE' : 'ALREADY IN YOUR SPACE LOG'} · ${esc(meta.name.toUpperCase())}</span>
      <button class="dc-close" id="btn-pc-close" aria-label="Close">✕</button>
    </div>
    ${photoFigureHtml(bodyId, { cls: 'pc-fig' })}
    ${f ? `<div class="pc-fact">${esc(f.records[0])}</div>` : ''}
    ${isNew ? `<div class="dc-reward">+${reward} Star Crystals · Photo added to your Space Log</div>` : ''}
  `;
  bindPhotoButtons(card);
  $('btn-pc-close').onclick = e => { e.stopPropagation(); hidePhotoCard(); };
  show('photo-card', true);
  G.photoCardT = 9;
}

function hidePhotoCard() {
  G.photoCardT = 0;
  show('photo-card', false);
}

// --- Viewfinder overlay -------------------------------------------------------------
function showViewfinder(on, name = '') {
  show('viewfinder', on);
  if (on) {
    setText($('vf-label'), `TELESCOPE · FRAMING ${name.toUpperCase()}`);
    $('vf-bar').style.transform = 'scaleX(0)';
  }
}
