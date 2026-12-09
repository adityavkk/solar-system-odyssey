// ============================================================================
// 11c-v5-learning-ui.js — v5 Cross-Disciplinary Learning Engine UI
//   - Knowledge Tracks selector (7 mix-and-match domains) + Adult Deep Dive
//   - Pre-landing non-blocking "Descent Clearance" radio micro-card
//   - 6 tactile interactive Ops formats: Estimation Slider, Visual Scale Duel,
//     Orbital Earth Pinpoint map, Spectral Barcode matcher, Voyager Golden
//     Record playable Web Audio tuner, and Branching Mission Dilemmas.
//   - Also exports drawEarthMapCanvas() reused by the Spaceport Picker.
// ============================================================================

// Shared simplified continental silhouettes in [lon, lat] degrees (equirectangular)
const EARTH_POLYS = [
  // North & Central America
  [[-166,60],[-160,70],[-136,69],[-112,68],[-94,63],[-82,63],[-78,52],[-64,60],[-56,51],[-66,44],[-75,36],[-81,25],[-83,30],[-97,26],[-96,19],[-87,21],[-84,10],[-78,8],[-84,11],[-94,16],[-105,20],[-112,31],[-117,33],[-124,41],[-125,49],[-137,59],[-151,60],[-162,55]],
  // Greenland
  [[-52,60],[-43,60],[-20,71],[-18,81],[-46,83],[-68,76],[-55,68]],
  // South America
  [[-78,9],[-70,12],[-60,8],[-50,1],[-35,-6],[-38,-14],[-42,-23],[-52,-33],[-65,-41],[-68,-54],[-74,-52],[-72,-35],[-70,-18],[-81,-5],[-79,2]],
  // Europe (mainland)
  [[-9,37],[-9,43],[-2,43],[-4,48],[2,51],[8,54],[10,57],[5,61],[16,69],[28,71],[42,67],[58,69],[58,50],[42,46],[30,46],[28,41],[23,37],[18,40],[14,45],[12,42],[5,43],[0,38],[-5,36]],
  // UK & Ireland
  [[-6,50],[2,51],[-1,55],[-3,58],[-6,57],[-5,53]],
  // Africa
  [[-17,15],[-13,28],[-6,36],[10,37],[12,33],[24,32],[33,31],[43,12],[51,11],[41,-2],[40,-15],[35,-25],[28,-33],[18,-34],[14,-22],[12,-6],[9,4],[2,6],[-8,5],[-16,11]],
  // Madagascar
  [[44,-25],[47,-25],[50,-14],[48,-13],[44,-20]],
  // Asia & Arabia
  [[28,41],[36,36],[35,31],[43,13],[53,16],[59,22],[50,29],[57,26],[67,25],[73,19],[77,8],[80,14],[88,22],[94,18],[98,16],[102,8],[105,10],[109,13],[108,21],[116,23],[121,29],[121,39],[126,38],[129,35],[131,42],[140,48],[141,56],[158,53],[163,60],[178,66],[168,70],[135,72],[104,77],[74,73],[58,69],[58,50],[46,43],[38,45]],
  // Japan
  [[130,31],[133,34],[140,36],[141,41],[145,44],[141,45],[139,38],[135,35],[130,33]],
  // Sumatra / Java / Borneo / Philippines
  [[95,5],[105,-6],[104,-1],[98,3]],
  [[106,-6],[115,-8],[114,-7],[106,-5]],
  [[109,1],[116,-3],[119,1],[117,6],[112,3]],
  [[120,18],[124,12],[126,7],[122,8],[120,14]],
  // New Guinea
  [[132,-2],[141,-3],[150,-10],[146,-9],[136,-5]],
  // Australia
  [[114,-22],[122,-17],[131,-12],[136,-12],[141,-17],[143,-11],[147,-19],[153,-28],[150,-37],[140,-38],[131,-32],[122,-34],[115,-34],[113,-26]],
  // New Zealand
  [[167,-46],[172,-43],[178,-37],[174,-36],[172,-41],[166,-45]],
  // Antarctica
  [[-180,-72],[-130,-74],[-70,-68],[-58,-64],[-40,-75],[0,-70],[60,-68],[110,-66],[160,-71],[180,-72],[180,-90],[-180,-90]],
];

const EARTH_CITY_GLOWS = [
  [-74,40.7],[-87.6,41.8],[-118.2,34],[-122.4,37.7],[-80.2,25.8],[-99.1,19.4],[-46.6,-23.5],[-58.4,-34.6],
  [-0.1,51.5],[2.3,48.9],[13.4,52.5],[12.5,41.9],[-3.7,40.4],[37.6,55.7],[29.0,41.0],[31.2,30.0],
  [3.4,6.5],[28.0,-26.2],[55.3,25.2],[72.8,19.1],[77.2,28.6],[80.2,13.1],[88.3,22.5],[100.5,13.7],
  [103.8,1.3],[106.8,-6.2],[114.2,22.3],[121.5,31.2],[116.4,39.9],[127.0,37.5],[139.7,35.7],[151.2,-33.9]
];

function drawEarthMapCanvas(canvas, opts = {}) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const px = lon => ((lon + 180) / 360) * w;
  const py = lat => ((90 - lat) / 180) * h;

  // Deep orbital ocean gradient
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#071426');
  bg.addColorStop(0.5, '#09203d');
  bg.addColorStop(1, '#061224');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle lat/lon graticule
  ctx.strokeStyle = 'rgba(110, 231, 255, 0.09)';
  ctx.lineWidth = 1;
  for (let lon = -150; lon <= 150; lon += 30) {
    ctx.beginPath(); ctx.moveTo(px(lon), 0); ctx.lineTo(px(lon), h); ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    ctx.beginPath(); ctx.moveTo(0, py(lat)); ctx.lineTo(w, py(lat)); ctx.stroke();
  }
  // Highlight Equator (0° spin-boost band)
  ctx.strokeStyle = 'rgba(255, 208, 102, 0.28)';
  ctx.setLineDash([5, 5]);
  ctx.beginPath(); ctx.moveTo(0, py(0)); ctx.lineTo(w, py(0)); ctx.stroke();
  ctx.setLineDash([]);

  // Continents
  for (let i = 0; i < EARTH_POLYS.length; i++) {
    const poly = EARTH_POLYS[i];
    const isIce = i === EARTH_POLYS.length - 1 || i === 1;
    ctx.beginPath();
    poly.forEach(([lon, lat], k) => (k ? ctx.lineTo(px(lon), py(lat)) : ctx.moveTo(px(lon), py(lat))));
    ctx.closePath();
    ctx.fillStyle = isIce ? 'rgba(195, 222, 244, 0.28)' : 'rgba(54, 128, 110, 0.48)';
    ctx.fill();
    ctx.strokeStyle = isIce ? 'rgba(205, 232, 255, 0.5)' : 'rgba(105, 224, 198, 0.62)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  // Warm orbital city-light specks
  ctx.fillStyle = 'rgba(255, 214, 122, 0.55)';
  for (const [lon, lat] of EARTH_CITY_GLOWS) {
    ctx.beginPath(); ctx.arc(px(lon), py(lat), 1.6, 0, Math.PI * 2); ctx.fill();
  }

  // Optional geodesic line between guess and target
  if (opts.guess && opts.target) {
    const gx = px(opts.guess.lon), gy = py(opts.guess.lat);
    const tx = px(opts.target.lon), ty = py(opts.target.lat);
    ctx.strokeStyle = 'rgba(255, 220, 120, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.setLineDash([]);
  }

  // Optional target bullseye zone
  if (opts.target) {
    const tx = px(opts.target.lon), ty = py(opts.target.lat);
    const radPx = ((opts.target.radiusDeg || 14) / 360) * w;
    ctx.fillStyle = 'rgba(74, 214, 154, 0.18)';
    ctx.strokeStyle = 'rgba(74, 214, 154, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(tx, ty, radPx, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd666';
    ctx.beginPath(); ctx.arc(tx, ty, 5, 0, Math.PI * 2); ctx.fill();
    if (opts.target.name) {
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillStyle = '#fff5d6';
      const lx = tx > w * 0.68 ? tx - 8 : tx + 8;
      ctx.textAlign = tx > w * 0.68 ? 'right' : 'left';
      ctx.fillText(opts.target.name, lx, Math.max(14, ty - 7));
      ctx.textAlign = 'left';
    }
  }

  // Optional player guess pin
  if (opts.guess) {
    const gx = px(opts.guess.lon), gy = py(opts.guess.lat);
    ctx.strokeStyle = '#6ee7ff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(gx, gy, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#6ee7ff';
    ctx.beginPath(); ctx.arc(gx, gy, 3, 0, Math.PI * 2); ctx.fill();
  }

  // Optional labeled pins (used by Spaceport Picker)
  if (Array.isArray(opts.pins)) {
    for (const p of opts.pins) {
      const x = px(p.lon), y = py(p.lat);
      const sel = !!p.selected;
      ctx.fillStyle = sel ? 'rgba(110, 231, 255, 0.24)' : 'rgba(255, 208, 102, 0.14)';
      ctx.beginPath(); ctx.arc(x, y, sel ? 12 : 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = sel ? '#6ee7ff' : '#ffd166';
      ctx.strokeStyle = '#04101f'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, sel ? 5.2 : 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.font = sel ? '700 11px system-ui, sans-serif' : '500 10px system-ui, sans-serif';
      ctx.fillStyle = sel ? '#ffffff' : 'rgba(225,240,255,0.88)';
      const right = x > w * 0.72;
      ctx.textAlign = right ? 'right' : 'left';
      ctx.fillText(p.label, right ? x - 9 : x + 9, y + (p.dy || 3));
    }
    ctx.textAlign = 'left';
  }
}

// Convert normalized t (0..1 across 380..750 nm) to visible RGB color
function nmToRgb(t) {
  const wl = 380 + clamp(t, 0, 1) * 370;
  let r = 0, g = 0, b = 0;
  if (wl < 440) { r = -(wl - 440) / 60; b = 1; }
  else if (wl < 490) { g = (wl - 440) / 50; b = 1; }
  else if (wl < 510) { g = 1; b = -(wl - 510) / 20; }
  else if (wl < 580) { r = (wl - 510) / 70; g = 1; }
  else if (wl < 645) { r = 1; g = -(wl - 645) / 65; }
  else { r = 1; }
  let f = 1;
  if (wl < 420) f = 0.35 + 0.65 * (wl - 380) / 40;
  else if (wl > 700) f = 0.3 + 0.7 * (750 - wl) / 50;
  return `rgb(${Math.round(r * f * 245)},${Math.round(g * f * 245)},${Math.round(b * f * 245)})`;
}

function drawSpectralCanvas(canvas, lines, mini = false) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const g = ctx.createLinearGradient(0, 0, w, 0);
  for (let i = 0; i <= 24; i++) g.addColorStop(i / 24, nmToRgb(i / 24));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Subtle glass sheen
  const sh = ctx.createLinearGradient(0, 0, 0, h);
  sh.addColorStop(0, 'rgba(255,255,255,0.22)');
  sh.addColorStop(0.5, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = sh;
  ctx.fillRect(0, 0, w, h);
  // Crisp Fraunhofer dark absorption bands
  const lw = mini ? 2.1 : 3.4;
  for (const pos of lines) {
    const x = pos * w;
    ctx.fillStyle = 'rgba(2, 4, 12, 0.94)';
    ctx.fillRect(x - lw * 0.5, 0, lw, h);
  }
  if (!mini) {
    ctx.font = '600 9px monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('380 nm', 4, h - 4);
    ctx.fillText('565 nm', w * 0.5 - 16, h - 4);
    ctx.fillText('750 nm', w - 38, h - 4);
  }
}

function haversineDegKm(lon1, lat1, lon2, lat2) {
  const R = Math.PI / 180;
  const dLat = (lat2 - lat1) * R, dLon = (lon2 - lon1) * R;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * R) * Math.cos(lat2 * R) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return { deg: c / R, km: Math.round(c * 6371) };
}

// Bespoke per-world Descent Clearance micro-questions for Asteroid Belt, Dwarf Planets,
// Moons, Outer Giants, and Comets — guarantees startDescentQuiz NEVER asks about a wrong world.
const LOCAL_DESCENT_MICRO_BANK = [
  { id: 'dm_loc_ceres_1', track: 'astronomy', diff: 'medium', body: 'ceres', q: 'What are the gleaming bright spots inside Ceres’s Occator Crater?',
    options: ['Salt deposits left by briny water', 'Pools of molten gold', 'Giant glass mirrors'], ans: 0, explain: 'NASA’s Dawn spacecraft found reflective sodium carbonate salts left behind as salty underground brine erupted and evaporated!' },
  { id: 'dm_loc_ceres_2', track: 'astronomy', diff: 'easy', body: 'ceres', q: 'Where in our Solar System does the dwarf planet Ceres orbit?',
    options: ['Inside Saturn’s rings', 'In the Main Asteroid Belt between Mars and Jupiter', 'Closer to the Sun than Mercury'], ans: 1, explain: 'Ceres is the largest body in the Main Asteroid Belt and the only dwarf planet in the inner Solar System!' },
  { id: 'dm_loc_vesta', track: 'astronomy', diff: 'medium', body: 'vesta', q: 'What towers 22 km high inside giant Rheasilvia Crater at Vesta’s south pole?',
    options: ['A massive central impact peak', 'A frozen methane ocean', 'A ring of active volcanoes'], ans: 0, explain: 'Rheasilvia’s central mountain rivals Mars’s Olympus Mons — blasted upward by an ancient colossal asteroid impact!' },
  { id: 'dm_loc_pallas', track: 'astronomy', diff: 'hard', body: 'pallas', q: 'What makes asteroid 2 Pallas’s path through the Main Belt unusually tricky for spacecraft to visit?',
    options: ['It orbits backwards', 'An extreme ~35° orbital tilt above and below the ecliptic', 'It disappears behind the Sun'], ans: 1, explain: 'Pallas plunges steeply above and below the planetary plane at a 34.8° inclination, demanding huge rocket fuel changes!' },
  { id: 'dm_loc_hygiea', track: 'astronomy', diff: 'medium', body: 'hygiea', q: 'Why do astronomers consider dark, carbon-rich Hygiea a dwarf-planet candidate?',
    options: ['Its own gravity pulled it nearly round', 'It glows brighter than Venus', 'It has liquid oceans'], ans: 0, explain: 'Sharp telescope imaging revealed Hygiea is nearly spherical — the fourth-largest world in the Main Asteroid Belt!' },
  { id: 'dm_loc_saturn', track: 'physics', diff: 'easy', body: 'saturn', q: 'What are Saturn’s dazzling broad rings mostly made of?',
    options: ['Billions of water-ice chunks and icy dust', 'Solid bands of liquid lava', 'Clouds of green smoke'], ans: 0, explain: 'Saturn’s rings consist of over 95% bright water ice, ranging from microscopic frost grains to house-sized boulders!' },
  { id: 'dm_loc_neptune', track: 'astronomy', diff: 'medium', body: 'neptune', q: 'How was the deep-blue ice giant Neptune first discovered in 1846?',
    options: ['Predicted by math from Uranus’s gravity wobble', 'Spotted with the naked eye', 'Visited first by Apollo'], ans: 0, explain: 'Mathematicians calculated Neptune’s exact sky position from tiny gravitational tugs on Uranus before telescopes pointed there!' },
  { id: 'dm_loc_pluto', track: 'astronomy', diff: 'easy', body: 'pluto', q: 'What forms the bright heart-shaped plain (Sputnik Planitia) on Pluto?',
    options: ['A vast convecting glacier of frozen nitrogen', 'Warm tropical sand', 'Liquid iron lava'], ans: 0, explain: 'New Horizons revealed a giant basin of slowly churning solid nitrogen and carbon-monoxide ice shaping Pluto’s famous heart!' },
  { id: 'dm_loc_eris', track: 'astronomy', diff: 'hard', body: 'eris', q: 'Why does distant dwarf planet Eris reflect almost as much sunlight as freshly fallen snow?',
    options: ['Its thin methane air freezes onto its surface as bright frost', 'It sits right next to the Sun', 'It is coated in polished chrome'], ans: 0, explain: 'At ~68 AU from the Sun, Eris is so frigid (-240 °C) that nitrogen and methane freeze into a dazzlingly reflective white frost!' },
  { id: 'dm_loc_haumea', track: 'physics', diff: 'medium', body: 'haumea', q: 'Why is Kuiper Belt dwarf planet Haumea stretched into a fast-spinning egg shape?',
    options: ['It whips around once every ~4 hours', 'Jupiter squeezes it daily', 'It is made of hollow foam'], ans: 0, explain: 'Haumea is one of the fastest-spinning large objects in our Solar System — centrifugal force stretches its equator outward!' },
  { id: 'dm_loc_makemake', track: 'astronomy', diff: 'medium', body: 'makemake', q: 'What gives Kuiper Belt dwarf planet Makemake its warm reddish-brown tint?',
    options: ['Sun-baked organic molecules called tholins on icy frost', 'Active red lava rivers', 'Thick orange oxygen clouds'], ans: 0, explain: 'Ultraviolet sunlight slowly cooks frozen methane and ethane on Makemake into reddish-brown organic tholins!' },
  { id: 'dm_loc_sedna', track: 'astronomy', diff: 'hard', body: 'sedna', q: 'Roughly how long does distant Sedna take to complete ONE elongated orbit around the Sun?',
    options: ['About 11,400 Earth years', 'About 12 Earth years', 'About 88 Earth days'], ans: 0, explain: 'Sedna swings from 76 AU out to over 900 AU — bridging the Kuiper Belt and the inner Oort Cloud on an ~11,400-year loop!' },
  { id: 'dm_loc_quaoar', track: 'astronomy', diff: 'hard', body: 'quaoar', q: 'What surprising feature did astronomers spot circling dwarf planet Quaoar in 2023?',
    options: ['A dense icy ring far outside its expected Roche limit', 'Liquid water waterfalls', 'Active silicate volcanoes'], ans: 0, explain: 'Quaoar’s icy ring orbits over seven planetary radii out — challenging classic rules about where rings should clump into moons!' },
  { id: 'dm_loc_gonggong', track: 'astronomy', diff: 'medium', body: 'gonggong', q: 'What deep-space region is reddish icy world Gonggong and its moon Xiangliu part of?',
    options: ['The Scattered Disc beyond Neptune', 'Inside Mercury’s orbit', 'Saturn’s inner A-ring'], ans: 0, explain: 'Gonggong loops far past Neptune on an eccentric scattered-disc orbit coated in dark red methane frost!' },
  { id: 'dm_loc_chariklo', track: 'astronomy', diff: 'hard', body: 'chariklo', q: 'What made icy centaur 10199 Chariklo famous when it passed in front of a distant star?',
    options: ['First known small body discovered with its own twin rings', 'Largest star near Sol', 'Closest moon to Earth'], ans: 0, explain: 'Twin crisp narrow rings orbit Chariklo between Saturn and Uranus — proving small worlds can host ring systems too!' },
  { id: 'dm_loc_europa', track: 'nature', diff: 'medium', body: 'europa', q: 'What lies hidden beneath Europa’s criss-crossed global shell of water ice?',
    options: ['A deep salty liquid ocean warmed by Jupiter’s tides', 'A hollow cave of dry sand', 'Solid frozen mercury'], ans: 0, explain: 'Jupiter’s tidal flexing warms Europa’s interior, keeping a salty global ocean with roughly twice Earth’s ocean water liquid!' },
  { id: 'dm_loc_titan', track: 'physics', diff: 'medium', body: 'titan', q: 'What liquid fills the rivers, rain clouds, and lakes on Saturn’s giant moon Titan?',
    options: ['Liquid methane and ethane', 'Liquid water at room temperature', 'Molten iron'], ans: 0, explain: 'At -179 °C, hydrocarbons behave like water on Earth — carving real methane river valleys and vast polar seas on Titan!' },
  { id: 'dm_loc_enceladus', track: 'nature', diff: 'easy', body: 'enceladus', q: 'What blasts high into space from the warm "tiger stripe" cracks near Enceladus’s south pole?',
    options: ['Towering geysers of salty water-ice spray', 'Streams of molten rock', 'Clouds of solid gold dust'], ans: 0, explain: 'Enceladus’s icy plumes erupt straight from a warm subsurface ocean — feeding Saturn’s wispy outer E-ring!' },
  { id: 'dm_loc_io', track: 'physics', diff: 'easy', body: 'io', q: 'What powers the hundreds of roaring sulfur volcanoes on Jupiter’s moon Io?',
    options: ['Relentless tidal flexing from Jupiter’s gravity', 'Sunlight melting its ice', 'Stormy hurricane winds'], ans: 0, explain: 'Jupiter and sibling moons Europa and Ganymede constantly stretch and squeeze Io, melting rock deep inside!' },
  { id: 'dm_loc_ganymede', track: 'astronomy', diff: 'medium', body: 'ganymede', q: 'What makes Jupiter’s giant moon Ganymede unique among ALL moons in our Solar System?',
    options: ['It generates its own internal magnetic field', 'It orbits closer than Mercury', 'It has thick orange rings'], ans: 0, explain: 'Bigger than planet Mercury, Ganymede’s liquid iron-rich core drives a magnetic magnetosphere with glowing polar auroras!' },
  { id: 'dm_loc_callisto', track: 'astronomy', diff: 'medium', body: 'callisto', q: 'Why is Jupiter’s outer moon Callisto covered in more craters than almost any other world?',
    options: ['Its ancient icy crust has barely resurfaced for 4 billion years', 'It sits inside the Sun’s corona', 'Volcanoes erase craters daily'], ans: 0, explain: 'Unlike tidally kneaded Io and Europa, Callisto preserved an ancient impact record — including the giant multi-ring Valhalla basin!' },
  { id: 'dm_loc_mimas', track: 'astronomy', diff: 'easy', body: 'mimas', q: 'Which colossal impact crater gives Saturn’s icy moon Mimas its famous "Death Star" look?',
    options: ['Herschel Crater', 'Tycho Crater', 'Olympus Mons'], ans: 0, explain: 'Herschel Crater spans 130 km — nearly one-third the width of Mimas itself — from an impact that almost shattered the moon!' },
  { id: 'dm_loc_tethys', track: 'astronomy', diff: 'medium', body: 'tethys', q: 'What giant 2,000-km-long canyon system slices three-quarters of the way around Saturn’s moon Tethys?',
    options: ['Ithaca Chasma', 'Valles Marineris', 'Caloris Basin'], ans: 0, explain: 'Ithaca Chasma likely cracked open as Tethys’s liquid interior froze and expanded, paired with huge Odysseus Crater!' },
  { id: 'dm_loc_dione', track: 'astronomy', diff: 'medium', body: 'dione', q: 'What created the bright "wispy" streaks seen along Saturn’s icy moon Dione?',
    options: ['Steep tectonic ice cliffs exposing fresh bright frost', 'Rivers of dark mud', 'Thick green forest belts'], ans: 0, explain: 'Cassini close-ups revealed the "wisps" are towering fractured ice cliffs hundreds of meters tall shining brightly in sunlight!' },
  { id: 'dm_loc_rhea', track: 'astronomy', diff: 'easy', body: 'rhea', q: 'Where does icy, crater-scarred Rhea rank in size among Saturn’s moons?',
    options: ['Second-largest, right after hazy Titan', 'Smaller than a house', 'Bigger than Jupiter'], ans: 0, explain: 'At 1,528 km wide, Rhea is Saturn’s second-largest moon — a frigid world of dirty water ice and bright ray craters!' },
  { id: 'dm_loc_iapetus', track: 'astronomy', diff: 'hard', body: 'iapetus', q: 'What two striking mysteries make Saturn’s outer moon Iapetus unlike any other moon?',
    options: ['Yin-yang dark/bright halves & a 20-km equatorial ridge', 'Liquid oceans & green clouds', 'Active lava fountains & purple rings'], ans: 0, explain: 'Iapetus sweeps up dark dust on its leading face while sporting a towering walnut-like mountain ridge right along its equator!' },
  { id: 'dm_loc_miranda', track: 'astronomy', diff: 'medium', body: 'miranda', q: 'What astonishing landmark plunges ~20 km straight down on Uranus’s patchwork moon Miranda?',
    options: ['Verona Rupes — the tallest known cliff in the Solar System', 'A swirling red gas storm', 'An active iron volcano'], ans: 0, explain: 'In Miranda’s tiny gravity, falling down 20-km-tall Verona Rupes would take over 12 minutes!' },
  { id: 'dm_loc_ariel', track: 'astronomy', diff: 'medium', body: 'ariel', q: 'What carved the wide, smooth-floored valleys across Uranus’s brightest moon Ariel?',
    options: ['Tectonic stretching and past icy cryovolcanic flows', 'Warm tropical rainstorms', 'Giant metallic sandstorms'], ans: 0, explain: 'Ariel shows some of the youngest icy plains around Uranus, resurfaced by tectonic canyons and slushy frost flows!' },
  { id: 'dm_loc_oberon', track: 'astronomy', diff: 'medium', body: 'oberon', q: 'Where does heavily cratered Oberon orbit among Uranus’s five major moons?',
    options: ['As the outermost major moon of Uranus', 'Inside Uranus’s inner rings', 'Between Earth and Mars'], ans: 0, explain: 'Oberon is Uranus’s outermost large moon, showing ancient icy craters flooded with mysterious dark carbonaceous material!' },
  { id: 'dm_loc_triton', track: 'astronomy', diff: 'medium', body: 'triton', q: 'Why does Neptune’s largest moon Triton orbit BACKWARDS compared to Neptune’s spin?',
    options: ['It is a captured Kuiper Belt dwarf world', 'It bounced off Mars', 'Solar wind reversed its orbit'], ans: 0, explain: 'Triton’s retrograde orbit proves Neptune snagged this icy Kuiper Belt cousin — complete with active nitrogen geysers!' },
  { id: 'dm_loc_charon', track: 'astronomy', diff: 'easy', body: 'charon', q: 'How do Pluto and its huge moon Charon face each other as they orbit?',
    options: ['Both stay locked showing the same face to each other', 'Charon spins backwards 100 times a day', 'Pluto never rotates at all'], ans: 0, explain: 'Because Charon is half Pluto’s diameter, the pair are mutually tidally locked — like cosmic dance partners facing eye to eye!' },
  { id: 'dm_loc_phobos', track: 'astronomy', diff: 'medium', body: 'phobos', q: 'Why does Mars’s inner moon Phobos rise in the WEST and set in the EAST?',
    options: ['It orbits Mars faster than Mars rotates', 'Mars spins backwards like Venus', 'Phobos hovers stationary in the sky'], ans: 0, explain: 'Skimming just 6,000 km above Mars, Phobos whips around every 7.7 hours — lapping Mars’s 24.6-hour day three times!' },
  { id: 'dm_loc_deimos', track: 'astronomy', diff: 'easy', body: 'deimos', q: 'How does tiny outer Martian moon Deimos look compared to heavily grooved Phobos?',
    options: ['Smoother, blanketed by a deep layer of loose dust', 'Covered in blue oceans', 'Ringed by bright golden ice'], ans: 0, explain: 'Deimos is only ~12 km across, its craters softened by loose dusty regolith as it slowly drifts outward from Mars!' },
  { id: 'dm_loc_comet', track: 'physics', diff: 'easy', body: 'comet', q: 'Which way do a comet’s glowing ion and dust tails ALWAYS point in space?',
    options: ['Directly away from the Sun', 'Straight behind its flight path', 'Toward the nearest planet'], ans: 0, explain: 'Solar wind and sunlight push outgassing plasma and dust outward from the Sun — even when the comet flies away!' }
];

const V5Learning = {
  recentIds: [],
  descent: null,
  _audioNodes: [],

  getTracks() {
    const all = KNOWLEDGE_TRACKS.map(t => t.id);
    if (Array.isArray(SAVE.tracks) && SAVE.tracks.length) {
      return SAVE.tracks.filter(id => all.includes(id));
    }
    if (SAVE.tracks && typeof SAVE.tracks === 'object') {
      const enabled = all.filter(id => SAVE.tracks[id] !== false);
      if (enabled.length) return enabled;
    }
    SAVE.tracks = all.slice();
    return SAVE.tracks;
  },

  setTrack(id, on) {
    const cur = new Set(this.getTracks());
    if (on) cur.add(id);
    else if (cur.size > 1) cur.delete(id); // always keep >=1 active
    SAVE.tracks = [...cur];
    persistSave();
    return SAVE.tracks;
  },

  toggleTrack(id) {
    const cur = this.getTracks();
    return this.setTrack(id, !cur.includes(id));
  },

  trackMeta(id) {
    return KNOWLEDGE_TRACKS.find(t => t.id === id) || KNOWLEDGE_TRACKS[0];
  },

  recordMastery(trackId) {
    if (!trackId) return 0;
    SAVE.trackMastery = SAVE.trackMastery || {};
    SAVE.trackMastery[trackId] = (SAVE.trackMastery[trackId] || 0) + 1;
    persistSave();
    return SAVE.trackMastery[trackId];
  },

  renderTrackChips(container, onChange) {
    if (!container) return;
    const active = new Set(this.getTracks());
    container.innerHTML = KNOWLEDGE_TRACKS.map(tr =>
      `<button type="button" class="v5-tr-chip ${active.has(tr.id) ? 'on' : ''}" data-track="${tr.id}" style="--tc:${tr.color}" title="${tr.label}"><span>${tr.icon}</span><em>${tr.short}</em></button>`
    ).join('');
    container.querySelectorAll('.v5-tr-chip').forEach(btn => btn.addEventListener('click', () => {
      this.toggleTrack(btn.dataset.track);
      audio?.tick();
      this.renderTrackChips(container, onChange);
      if (onChange) onChange(this.getTracks());
    }));
  },

  _pickFrom(pool, { bodyId = null, diff = 'medium', tracks = null, excludeIds = null } = {}) {
    const trSet = new Set(tracks || this.getTracks());
    const recent = new Set(this.recentIds.slice(-14));
    let cands = pool.filter(x => !x.track || trSet.has(x.track));
    if (!cands.length) cands = pool.slice();
    if (excludeIds && excludeIds.size) {
      const unused = cands.filter(x => !excludeIds.has(x.id));
      if (unused.length) cands = unused;
    }
    const diffRank = { easy: 0, medium: 1, hard: 2, adult: 3 };
    const want = diffRank[diff] ?? 1;
    const scored = cands.map(item => {
      let s = Math.random() * 1.2;
      if (!recent.has(item.id)) s += 5;
      if (bodyId && item.body === bodyId) s += 3.0;
      if (item.diff) {
        const gap = Math.abs((diffRank[item.diff] ?? 1) - want);
        s += gap === 0 ? 6 : gap === 1 ? 1.5 : -4;
      }
      return { item, s };
    });
    scored.sort((a, b) => b.s - a.s);
    const chosen = scored[0]?.item || pool[0];
    if (chosen?.id) {
      this.recentIds.push(chosen.id);
      if (this.recentIds.length > 40) this.recentIds.shift();
    }
    return chosen;
  },

  // --- Play Voyager Golden Record Web Audio motif --------------------------
  stopGoldenAudio() {
    for (const n of this._audioNodes) { try { n.stop(); } catch {} }
    this._audioNodes = [];
  },

  playGoldenClip(clip) {
    this.stopGoldenAudio();
    if (!clip || !clip.notes) return false;
    try {
      audio.unlock();
      const ctx = audio.ctx;
      if (!ctx || audio.muted) return true;
      const now = ctx.currentTime + 0.04;
      for (const nt of clip.notes) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = nt.type || 'sine';
        osc.frequency.setValueAtTime(nt.f, now + nt.t);
        g.gain.setValueAtTime(0.0001, now + nt.t);
        g.gain.linearRampToValueAtTime(0.11, now + nt.t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + nt.t + nt.d + 0.04);
        osc.connect(g);
        g.connect(audio.master || ctx.destination);
        osc.start(now + nt.t);
        osc.stop(now + nt.t + nt.d + 0.06);
        this._audioNodes.push(osc);
      }
      return true;
    } catch { return false; }
  },

  // Strictly select a descent clearance question belonging ONLY to `bodyId`.
  // Checks exact-body matches in DESCENT_MICRO_BANK + LOCAL_DESCENT_MICRO_BANK first,
  // then falls back strictly to that exact body's WORLD_MISSIONS entry, or returns null
  // (skipping cleanly — NEVER substituting another world's question like Mercury for Ceres!).
  pickDescentItem(bodyId, diff = null) {
    if (!bodyId) return null;
    const useDiff = diff || (typeof G !== 'undefined' && G ? G.diff : 'medium') || 'medium';
    const baseBank = typeof DESCENT_MICRO_BANK !== 'undefined' && Array.isArray(DESCENT_MICRO_BANK)
      ? DESCENT_MICRO_BANK
      : [];
    const exactPool = [
      ...baseBank.filter(x => x && x.body === bodyId),
      ...LOCAL_DESCENT_MICRO_BANK.filter(x => x && x.body === bodyId)
    ];
    if (exactPool.length) {
      return this._pickFrom(exactPool, { bodyId, diff: useDiff });
    }
    // Fallback strictly to this exact world's WORLD_MISSIONS quiz/challenges
    if (typeof WORLD_MISSIONS !== 'undefined' && Array.isArray(WORLD_MISSIONS)) {
      const m = WORLD_MISSIONS.find(x => x && x.bodyId === bodyId);
      if (m) {
        const missionPool = [];
        const pushQ = (qObj, idx, tag) => {
          if (!qObj || !qObj.q) return;
          const opts = Array.isArray(qObj.options) ? qObj.options : (Array.isArray(qObj.choices) ? qObj.choices : null);
          const ans = typeof qObj.ans === 'number' ? qObj.ans : (typeof qObj.answer === 'number' ? qObj.answer : -1);
          if (!opts || opts.length < 2 || ans < 0 || ans >= opts.length) return;
          missionPool.push({
            id: `dm_wm_${bodyId}_${tag}_${idx}`,
            track: 'astronomy',
            diff: tag === 'quiz' ? useDiff : tag,
            body: bodyId,
            q: qObj.q,
            options: opts,
            ans,
            explain: qObj.explain || ''
          });
        };
        if (Array.isArray(m.quiz)) m.quiz.forEach((q, i) => pushQ(q, i, 'quiz'));
        else if (m.quiz && typeof m.quiz === 'object') pushQ(m.quiz, 0, 'quiz');
        if (!missionPool.length && m.challenges) {
          for (const dKey of [useDiff, 'medium', 'easy', 'hard']) {
            const list = m.challenges[dKey];
            if (!Array.isArray(list)) continue;
            list.forEach((q, i) => {
              if (q.type === 'math' && q.q && q.q.length > 110) return;
              pushQ(q, i, dKey);
            });
          }
        }
        if (missionPool.length) {
          return this._pickFrom(missionPool, { bodyId, diff: useDiff });
        }
      }
    }
    return null;
  },

  // --- Pre-landing non-blocking Descent Clearance micro-radio --------------
  startDescentQuiz(base, onFinish) {
    this.clearDescentQuiz();
    if (!base || SAVE.descentQuizOn === false) return false;
    const item = this.pickDescentItem(base.bodyId, G.diff);
    const el = $('descent-quiz');
    if (!el || !item) return false;
    const tr = this.trackMeta(item.track);
    const meta = getBodyMeta(base.bodyId);
    const dur = { easy: 12.0, medium: 9.0, hard: 7.5, adult: 7.5 }[G.diff] || 9.0;
    const autoOn = SAVE.descentQuizOn !== false;
    this.descent = { base, item, onFinish, tLeft: dur, dur, answered: false, autoEnd: 0 };

    el.innerHTML = `
      <div class="dq-top">
        <span class="dq-tag" style="--tc:${tr.color}"><i>◉</i> DESCENT · ${esc(meta.name.toUpperCase())}</span>
        <button type="button" class="dq-auto" id="dq-read" title="Read aloud" aria-label="Read question aloud">🔊</button>
        <button type="button" class="dq-auto" id="dq-toggle" title="Descent Radio quiz before landing">Radio ${autoOn ? 'On' : 'Off'}</button>
        <button type="button" class="dq-skip" id="dq-skip">Land ▸</button>
      </div>
      <div class="dq-bar"><i id="dq-fill" style="width:100%"></i></div>
      <div class="dq-q">${item.q}</div>
      <div class="dq-opts">
        ${item.options.map((o, i) => `<button type="button" class="dq-opt" data-i="${i}"><b>${i + 1}</b><span>${o}</span></button>`).join('')}
      </div>
      <div class="dq-fb hidden" id="dq-fb"></div>`;
    el.classList.remove('hidden');

    el.querySelectorAll('.dq-opt').forEach(b => b.addEventListener('click', () => this.answerDescent(Number(b.dataset.i))));
    $('dq-skip').onclick = () => this.finishDescent();
    $('dq-read').onclick = () => _speakQuestion(item.q);
    _speakQuestion(item.q);
    $('dq-toggle').onclick = () => {
      const on = SAVE.descentQuizOn === false;
      SAVE.descentQuizOn = on;
      persistSave();
      $('dq-toggle').textContent = `Radio ${on ? 'On' : 'Off'}`;
      const setCb = $('set-descent-quiz');
      if (setCb) setCb.checked = on;
    };
    return true;
  },

  answerDescent(idx) {
    const d = this.descent;
    if (!d || d.answered) return;
    d.answered = true;
    const ok = idx === d.item.ans;
    const el = $('descent-quiz');
    el.querySelectorAll('.dq-opt').forEach((b, i) => {
      b.disabled = true;
      if (i === d.item.ans) b.classList.add('ok');
      else if (i === idx && !ok) b.classList.add('bad');
    });
    const fb = $('dq-fb');
    const exp = typeof _qtFirstSentence === 'function' ? _qtFirstSentence(d.item.explain) : d.item.explain;
    if (ok) {
      SAVE.crystals = (SAVE.crystals || 0) + 12;
      if (d.item.track) this.recordMastery(d.item.track);
      else persistSave();
      updateHudReadouts();
      audio?.fanfare();
      fb.className = 'dq-fb ok';
      fb.innerHTML = `<b>Correct · +12 ◆</b> ${exp}`;
    } else {
      audio?.tick();
      fb.className = 'dq-fb note';
      fb.innerHTML = `<b>Cleared ·</b> ${exp}`;
    }
    d.autoEnd = { easy: 4.4, medium: 3.6, hard: 3.2, adult: 3.2 }[G.diff] || 3.6;
  },

  updateDescent(dt) {
    const d = this.descent;
    if (!d) return false;
    if (d.answered) {
      d.autoEnd -= dt;
      if (d.autoEnd <= 0) this.finishDescent();
      return true;
    }
    d.tLeft = Math.max(0, d.tLeft - dt);
    const fill = $('dq-fill');
    if (fill) fill.style.width = ((d.tLeft / d.dur) * 100).toFixed(1) + '%';
    if (d.tLeft <= 0) this.finishDescent();
    return true;
  },

  finishDescent() {
    const d = this.descent;
    this.clearDescentQuiz();
    if (d?.onFinish) d.onFinish();
  },

  clearDescentQuiz() {
    if (this.descent && !this.descent.answered) _stopSpeech(); // cut an unanswered question mid-read
    this.descent = null;
    $('descent-quiz')?.classList.add('hidden');
  },

  openDescentQuiz(bodyId = 'mars') {
    const base = findBaseByBody(bodyId) || G.curBase || G.bases[0];
    if (!base) return false;
    return this.startDescentQuiz(base, () => {
      if (G.phase === 'descent') enterPlanetSurface(base);
    });
  },

  // --- Build interactive tactile card objects for Mission Control Ops ------
  makeCard(kind, bodyId, diff, excludeIds = null) {
    if (kind === 'estimate') {
      const it = this._pickFrom(ESTIMATION_PROMPTS, { bodyId, diff, excludeIds });
      return { kind: 'estimate', badge: 'ESTIMATION SLIDER', track: it.track, data: it, explain: it.explain };
    }
    if (kind === 'duel') {
      const it = this._pickFrom(SCALE_DUELS, { bodyId, diff, excludeIds });
      return { kind: 'duel', badge: 'SCALE DUEL', track: it.track, data: it, explain: it.explain };
    }
    if (kind === 'earthmap') {
      const it = this._pickFrom(EARTH_PINPOINTS, { bodyId: 'earth', diff, excludeIds });
      return { kind: 'earthmap', badge: 'ORBITAL PINPOINT', track: 'geography', data: it, explain: it.explain };
    }
    if (kind === 'spectral') {
      const it = this._pickFrom(SPECTRAL_SIGNALS, { bodyId, diff, excludeIds });
      const others = shuffled(SPECTRAL_SIGNALS.filter(s => s.id !== it.id)).slice(0, 3);
      return { kind: 'spectral', badge: 'SPECTRAL BARCODE', track: it.track, data: it, choices: shuffled([it, ...others]), explain: it.explain };
    }
    if (kind === 'golden') {
      const it = this._pickFrom(GOLDEN_RECORD_CLIPS, { diff, excludeIds });
      return { kind: 'golden', badge: 'GOLDEN RECORD AUDIO', track: 'culture', data: it, explain: it.explain };
    }
    const it = this._pickFrom(MISSION_DILEMMAS, { bodyId, diff, excludeIds });
    return { kind: 'dilemma', badge: `DILEMMA · ${it.tag}`, track: it.track, data: it, explain: it.choices.find(c => c.score === 100)?.explain || '' };
  },

  buildV5OpsCards(bodyId, diff, count = 4) {
    const tr = new Set(this.getTracks());
    const pool = ['estimate', 'duel', 'dilemma'];
    if (tr.has('geography')) pool.push('earthmap');
    if (tr.has('physics') || tr.has('astronomy') || tr.has('nature') || tr.has('words') || tr.has('geography')) pool.push('spectral');
    if (tr.has('culture')) pool.push('golden');
    const poolBank = {
      estimate: ESTIMATION_PROMPTS, duel: SCALE_DUELS, earthmap: EARTH_PINPOINTS,
      spectral: SPECTRAL_SIGNALS, golden: GOLDEN_RECORD_CLIPS, dilemma: MISSION_DILEMMAS,
    };
    const order = shuffled(pool);
    // Guarantee iconic diversity: pick unique kinds first, avoid duplicate items in one run
    const out = [];
    const usedIds = new Set();
    const pushKind = k => {
      const card = this.makeCard(k, bodyId, diff, usedIds);
      out.push(card);
      if (card?.data?.id) usedIds.add(card.data.id);
    };
    for (const k of order) {
      if (out.length >= count) break;
      pushKind(k);
    }
    while (out.length < count) {
      const avail = pool.filter(k => (poolBank[k] || []).some(it => (!it.track || tr.has(it.track)) && !usedIds.has(it.id)));
      pushKind(pickOne(avail.length ? avail : pool));
    }
    return out;
  },

  isV5Kind(kind) {
    return kind === 'estimate' || kind === 'duel' || kind === 'earthmap' || kind === 'spectral' || kind === 'golden' || kind === 'dilemma';
  },

  // --- Render any V5 interactive Ops card inside #cm-quiz-body -------------
  renderOpsCard(c, root, resolveCb) {
    const slot = root.querySelector('.ops-card');
    if (!slot) return;

    if (c.kind === 'estimate') {
      const d = c.data;
      const start = +((d.min + d.max) * 0.5).toFixed(d.step < 1 ? 1 : 0);
      const u = d.unit ? ` ${d.unit}` : '';
      slot.insertAdjacentHTML('beforeend', `
        <div class="ch-question">${d.q}</div>
        <div class="v5-est-box">
          <div class="v5-est-val" id="v5-est-val">${start}${u}</div>
          <div class="v5-est-track-wrap">
            <div class="v5-est-bands" id="v5-est-bands"></div>
            <input type="range" class="v5-slider" id="v5-est-rng" min="${d.min}" max="${d.max}" step="${d.step}" value="${start}" />
          </div>
          <div class="v5-est-ends"><span>${d.min}${u}</span><span>${d.max}${u}</span></div>
          <button type="button" class="ch-next-btn primary" id="v5-est-lock">Lock In</button>
        </div>`);
      const rng = $('v5-est-rng'), valEl = $('v5-est-val'), btn = $('v5-est-lock');
      rng.addEventListener('input', () => { valEl.textContent = `${rng.value}${u}`; });
      rng.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !CH.answered) { e.preventDefault(); btn.click(); }
      });
      btn.onclick = () => {
        if (CH.answered) return;
        const guess = parseFloat(rng.value);
        rng.disabled = true; btn.disabled = true;
        const pct = v => clamp(((v - d.min) / (d.max - d.min)) * 100, 0, 100);
        const gL = pct(d.answer - d.tolGood), gW = Math.max(2, pct(d.answer + d.tolGood) - gL);
        const rL = pct(d.answer - d.tolGreat), rW = Math.max(1.5, pct(d.answer + d.tolGreat) - rL);
        $('v5-est-bands').innerHTML = `
          <i class="band good" style="left:${gL}%;width:${gW}%"></i>
          <i class="band great" style="left:${rL}%;width:${rW}%"></i>
          <i class="band pin" style="left:${pct(d.answer)}%" title="Exact: ${d.answer}${u}"></i>`;
        const err = Math.abs(guess - d.answer);
        const tier = err <= d.tolGreat ? 'GREAT' : err <= d.tolGood ? 'CLOSE' : 'MISS';
        valEl.innerHTML = `You <b>${guess}${u}</b> · Answer <em class="v5-ans">${d.answer}${u}</em>`;
        if (tier === 'MISS') CH.misses = 1;
        resolveCb(tier === 'MISS' ? 'wrong' : 'solved', tier === 'GREAT' ? 0 : 1);
      };
      return;
    }

    if (c.kind === 'duel') {
      const d = c.data;
      slot.insertAdjacentHTML('beforeend', `
        <div class="ch-question">${d.prompt}</div>
        <div class="v5-duel-grid">
          ${['L', 'R'].map(side => {
            const it = side === 'L' ? d.left : d.right;
            return `<button type="button" class="v5-duel-card" data-side="${side}" style="--dc:${it.col}">
              <div class="v5-duel-stage"><div class="v5-duel-orb" data-rk="${it.radiusK}"></div></div>
              <b>${it.name}</b>
              <span class="v5-duel-val hidden">${it.disp}</span>
              <div class="v5-duel-bar"><i style="width:0%"></i></div>
            </button>`;
          }).join('')}
        </div>
        <div class="ch-keys">Tap the bigger one</div>`);
      slot.querySelectorAll('.v5-duel-card').forEach(card => card.addEventListener('click', () => {
        if (CH.answered) return;
        const pick = card.dataset.side;
        const ok = pick === d.winner;
        slot.querySelectorAll('.v5-duel-card').forEach(el => {
          el.disabled = true;
          const s = el.dataset.side;
          const it = s === 'L' ? d.left : d.right;
          const orb = el.querySelector('.v5-duel-orb');
          const sz = Math.round(28 + it.radiusK * 64);
          orb.style.width = sz + 'px'; orb.style.height = sz + 'px';
          el.querySelector('.v5-duel-val').classList.remove('hidden');
          el.querySelector('.v5-duel-bar i').style.width = Math.round(it.radiusK * 100) + '%';
          if (s === d.winner) el.classList.add('win');
          else if (s === pick && !ok) el.classList.add('lose');
        });
        if (!ok) CH.misses = 1;
        resolveCb(ok ? 'solved' : 'wrong', ok ? 0 : 1);
      }));
      return;
    }

    if (c.kind === 'earthmap') {
      const d = c.data;
      slot.insertAdjacentHTML('beforeend', `
        <div class="ch-question">Find <b>${d.name}</b></div>
        <div class="v5-map-clue">${d.clue} <button type="button" class="v5-hint-btn" id="v5-map-hint">Hint</button></div>
        <div class="v5-map-wrap"><canvas id="v5-earth-cv" width="600" height="270"></canvas></div>
        <div class="ch-keys" id="v5-map-stat">Tap the map to drop a pin</div>`);
      const cv = $('v5-earth-cv');
      drawEarthMapCanvas(cv);
      $('v5-map-hint').onclick = () => { $('v5-map-hint').outerHTML = `<em class="v5-hint-txt">(${d.hint})</em>`; };
      cv.addEventListener('click', ev => {
        if (CH.answered) return;
        const r = cv.getBoundingClientRect();
        const nx = clamp((ev.clientX - r.left) / r.width, 0, 1);
        const ny = clamp((ev.clientY - r.top) / r.height, 0, 1);
        const guess = { lon: nx * 360 - 180, lat: 90 - ny * 180 };
        const dist = haversineDegKm(guess.lon, guess.lat, d.lon, d.lat);
        drawEarthMapCanvas(cv, { guess, target: d });
        const exact = dist.deg <= d.radiusDeg;
        const near = dist.deg <= d.radiusDeg * 1.95;
        $('v5-map-stat').innerHTML = `<b>${dist.km.toLocaleString()} km</b> off · ${exact ? 'Bullseye!' : near ? 'Close!' : 'Too far'}`;
        if (!exact) CH.misses = 1;
        resolveCb(near ? 'solved' : 'wrong', exact ? 0 : 1);
      });
      return;
    }

    if (c.kind === 'spectral') {
      const d = c.data;
      const blindSpec = G.diff === 'hard' || G.diff === 'adult';
      slot.insertAdjacentHTML('beforeend', `
        <div class="ch-question">${d.prompt}</div>
        <div class="v5-spec-mystery"><canvas id="v5-spec-main" width="560" height="58"></canvas></div>
        <div class="v5-spec-grid">
          ${c.choices.map((ch, i) => {
            const clsTag = /[₂₃₄]/.test(ch.formula) ? 'Molecular band' : 'Atomic lines';
            return `<button type="button" class="v5-spec-opt" data-id="${ch.id}" data-i="${i}">
            <div class="v5-spec-head"><span class="ch-let">${'ABCD'[i]}</span><b>${ch.name}</b><em>${ch.formula}</em></div>
            ${blindSpec ? `<div class="v5-spec-clue" style="height:22px;display:flex;align-items:center;justify-content:center;font-family:var(--font-mono);font-size:10px;letter-spacing:.35px;color:#9cc2e4;background:rgba(6,14,28,0.85);border:1px dashed rgba(110,231,255,0.28);border-radius:4px">${ch.lines.length} lines · ${clsTag}</div>` : ''}
            <canvas class="v5-spec-mini${blindSpec ? ' hidden' : ''}" data-ci="${i}" width="240" height="22"></canvas>
          </button>`;
          }).join('')}
        </div>`);
      drawSpectralCanvas($('v5-spec-main'), d.lines, false);
      slot.querySelectorAll('.v5-spec-mini').forEach(cv => {
        drawSpectralCanvas(cv, c.choices[Number(cv.dataset.ci)].lines, true);
      });
      slot.querySelectorAll('.v5-spec-opt').forEach(btn => btn.addEventListener('click', () => {
        if (CH.answered) return;
        const ok = btn.dataset.id === d.id;
        slot.querySelectorAll('.v5-spec-clue').forEach(el => el.classList.add('hidden'));
        slot.querySelectorAll('.v5-spec-mini').forEach(cv => cv.classList.remove('hidden'));
        slot.querySelectorAll('.v5-spec-opt').forEach(b => {
          b.disabled = true;
          if (b.dataset.id === d.id) b.classList.add('correct');
          else if (b === btn && !ok) b.classList.add('wrong');
        });
        if (!ok) CH.misses = 1;
        resolveCb(ok ? 'solved' : 'wrong', ok ? 0 : 1);
      }));
      return;
    }

    if (c.kind === 'golden') {
      const d = c.data;
      slot.insertAdjacentHTML('beforeend', `
        <div class="ch-question">${d.prompt}</div>
        <div class="v5-gr-player">
          <div class="v5-gr-disc" id="v5-gr-disc"><span>◉</span></div>
          <div class="v5-gr-meta"><b>${d.title}</b><small>Golden Record</small></div>
          <button type="button" class="ch-next-btn primary" id="v5-gr-play">▶ Play</button>
        </div>
        <div class="ch-options">
          ${d.options.map((o, i) => `<button type="button" class="ch-opt" data-gi="${i}"><span class="ch-let">${'ABCD'[i]}</span><span>${o}</span></button>`).join('')}
        </div>`);
      const play = () => {
        _stopSpeech(); // never talk over the record
        this.playGoldenClip(d);
        const disc = $('v5-gr-disc');
        if (disc) { disc.classList.add('spin'); setTimeout(() => disc.classList.remove('spin'), 2400); }
      };
      $('v5-gr-play').onclick = play;
      // Read the prompt first, then play the motif once (if this card is still up).
      _speakQuestion(d.prompt, { onend: () => { if (CH.card === c && !CH.answered && G.challengeOpen && $('v5-gr-play')) play(); } });
      slot.querySelectorAll('.ch-opt').forEach(btn => btn.addEventListener('click', () => {
        if (CH.answered) return;
        this.stopGoldenAudio();
        const i = Number(btn.dataset.gi), ok = i === d.ans;
        slot.querySelectorAll('.ch-opt').forEach((b, k) => {
          b.disabled = true;
          if (k === d.ans) b.classList.add('correct');
          else if (k === i && !ok) b.classList.add('wrong');
        });
        if (!ok) CH.misses = 1;
        resolveCb(ok ? 'solved' : 'wrong', ok ? 0 : 1);
      }));
      return;
    }

    // Branching Mission Control Dilemma
    const d = c.data;
    slot.insertAdjacentHTML('beforeend', `
      <div class="ch-question">${d.title}</div>
      <div class="ch-passage v5-dil-sit">${d.situation}</div>
      <div class="v5-dil-list">
        ${d.choices.map((ch, i) => `<button type="button" class="v5-dil-opt" data-di="${i}">
          <span class="ch-let">${i + 1}</span>
          <span class="v5-dil-lbl">${ch.label}</span>
          <em class="v5-dil-tag hidden">${ch.tag}</em>
        </button>`).join('')}
      </div>
      `);
    slot.querySelectorAll('.v5-dil-opt').forEach(btn => btn.addEventListener('click', () => {
      if (CH.answered) return;
      const i = Number(btn.dataset.di);
      const picked = d.choices[i];
      c.explain = `${picked.outcome} ${picked.explain}`;
      slot.querySelectorAll('.v5-dil-opt').forEach((b, k) => {
        b.disabled = true;
        const ch = d.choices[k];
        const tag = b.querySelector('.v5-dil-tag');
        tag.classList.remove('hidden');
        tag.classList.add(ch.score === 100 ? 'opt' : ch.score >= 50 ? 'risk' : 'les');
        if (ch.score === 100) b.classList.add('correct');
        else if (k === i) b.classList.add(ch.score >= 50 ? 'partial' : 'wrong');
      });
      if (picked.score < 100) CH.misses = 1;
      resolveCb(picked.score >= 50 ? 'solved' : 'wrong', picked.score === 100 ? 0 : 1);
    }));
  },

  // Convenience helper to open Mission Control Ops directly onto a specific v5 format
  openPracticeCard(kind, bodyId = null) {
    const b = (bodyId && findBaseByBody(bodyId)) || G.curBase || G.bases[0];
    if (!b) return false;
    G.curBase = b;
    openChallengeModal('quiz');
    CH.intro = false;
    CH.run = {
      cards: [this.makeCard(kind, b.bodyId, G.diff), ...this.buildV5OpsCards(b.bodyId, G.diff, 5)],
      idx: 0, score: 0, streak: 0, bestStreak: 0, firstTry: 0, solved: 0, results: []
    };
    renderChallengeModal();
    return true;
  }
};
