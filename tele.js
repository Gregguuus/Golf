/* Mon Golf — Télémètre longue distance (20 à 250 m), comme un télémètre laser mais avec l'appareil photo.
   Principe (télémètre « stadimétrique ») : un drapeau a une hauteur connue (2,13 m en général).
   Plus il est loin, plus il paraît petit : distance = hauteur réelle × focale (en pixels) ÷ hauteur à l'écran (en pixels).
   Ça marche même si le green est plus haut ou plus bas que vous, contrairement à la Visée par inclinaison.
   En plus : l'inclinaison de l'iPhone donne le dénivelé du drapeau, et donc la distance « jouée ». */
'use strict';
const T = { zoom: 1, top: 0.42, bot: 0.58, raf: 0, stream: null, track: null, nz: 1, nzMax: 1, lens: null, lenses: [], calib: null, caps: [], beta: [], pinch: null, frozen: null, zt: 0 };
const tset = () => { const s = mset(); s.tele ||= { flagH: 2.13, k: 1 }; s.tele.kBy ||= {}; return s.tele; };
/* Objectifs de l'iPhone : Safari les présente comme des caméras séparées (grand-angle, téléobjectif ×2/×3/×5 selon le modèle).
   Le téléobjectif donne une vraie image agrandie (zoom optique) : bien plus précis au fond du parcours. */
const isTele = (l) => /t[ée]l[ée]/i.test(l || '');
const lensKey = () => (T.lens && isTele(T.lens.label) ? 'tele' : 'wide');
const lensK = () => { const s = tset(); return s.kBy[lensKey()] ?? (lensKey() === 'wide' ? s.k : 1); };
function tFocal() { // focale en pixels à l'écran : grand-angle ≈ 67° sur le grand côté ; téléobjectif ≈ ×3 (corrigé par l'étalonnage)
  const v = $('#t-canvas') && T.frozen ? $('#t-canvas') : $('#t-video'); if (!v) return 1000;
  const ew = v.clientWidth, eh = v.clientHeight, vw = (T.frozen ? T.frozen.w : v.videoWidth) || 1080, vh = (T.frozen ? T.frozen.h : v.videoHeight) || 1920, sc = Math.max(ew / vw, eh / vh);
  const lensMul = lensKey() === 'tele' ? 3 : 1, nz = T.frozen ? T.frozen.nz : T.nz;
  return ((Math.max(vw, vh) * sc) / 2 / Math.tan((67 * RAD) / 2)) * lensMul * nz * T.zoom;
}
function tTilt() { if (T.frozen) return T.frozen.tilt; const a = T.beta.map((x) => x.t); if (!a.length) return null; const m = [...a].sort((x, y) => x - y)[a.length >> 1]; const k = a.filter((x) => Math.abs(x - m) < 0.6); return k.reduce((s, x) => s + x, 0) / k.length; }
function tOnBeta(e) {
  if (e.beta == null) return;
  const t = Math.asin(Math.max(-1, Math.min(1, Math.cos(e.beta * RAD) * Math.cos((e.gamma || 0) * RAD)))) / RAD; // angle de visée sous l'horizon
  T.beta.push({ t, at: performance.now() }); const lim = performance.now() - 700; while (T.beta.length && T.beta[0].at < lim) T.beta.shift();
}
/* Lecture : distance, précision, dénivelé, distance jouée */
function tRead(kOverride) {
  const o = $('#mesure'), H = o.clientHeight, f = tFocal(), s = tset();
  const gap = Math.abs(T.bot - T.top) * H; if (gap < 4) return null;
  const d = ((s.flagH * f) / gap) * (kOverride ?? lensK()), pm = d / gap; // ± 1 pixel
  let dz = null; const t = tTilt();
  if (t != null) {
    const yb = Math.max(T.bot, T.top) * H, below = Math.atan((yb - H / 2) / f) / RAD; // le pied du mât est « below » degrés sous le centre de l'image
    const a = (t + below + (mset().fit?.b || 0)) * RAD; // angle du pied du mât sous l'horizon
    dz = eyeH() - d * Math.tan(a); // hauteur du pied du drapeau par rapport à vos pieds
  }
  return { d, pm, dz, plays: dz == null ? null : d + dz, gap };
}
const fmtZ = (z) => (z >= 0 ? '+' : '−') + Math.abs(z).toFixed(1).replace('.', ',') + ' m';
function tPlace() {
  const o = $('#mesure'), H = o.clientHeight; if (!$('#t-top')) return;
  $('#t-top').style.top = T.top * H + 'px'; $('#t-bot').style.top = T.bot * H + 'px';
  $('#t-band').style.top = Math.min(T.top, T.bot) * H + 'px'; $('#t-band').style.height = Math.abs(T.bot - T.top) * H + 'px';
  const r = tRead(), dEl = $('#t-d'), pEl = $('#t-p');
  if (T.calib) { dEl.textContent = `${String(T.calib).replace('.', ',')} m`; pEl.textContent = 'Encadrez ce drapeau, puis touchez « Valider »'; return; }
  if (!r) { dEl.textContent = '—'; pEl.textContent = 'Écartez les deux lignes'; return; }
  dEl.textContent = Math.round(r.d) + ' m';
  pEl.innerHTML = `± ${r.pm < 1 ? (Math.round(r.pm * 10) / 10).toString().replace('.', ',') : Math.round(r.pm)} m${r.dz != null && Math.abs(r.dz) >= 0.8 ? ` · dénivelé ${fmtZ(r.dz)} · <em class="t-plays">joue comme ${Math.round(r.plays)} m</em>` : ''}`;
}
/* Zoom : d'abord le vrai zoom de la caméra (capteur, Safari 17+), puis l'agrandissement de l'image */
function tZoomLabel() { const tot = T.zoom * T.nz * (lensKey() === 'tele' ? 3 : 1); $('#t-zl').textContent = `×${tot < 10 ? tot.toFixed(1).replace('.', ',') : Math.round(tot)}`; }
function tZoom(z) {
  z = Math.max(1, Math.min(20, z));
  const nzWant = T.frozen ? null : Math.min(T.nzMax, z);
  if (nzWant != null && T.track && T.nzMax > 1 && Math.abs(nzWant - T.nz) > 0.05) {
    const now = performance.now();
    if (now - T.zt > 120) { T.zt = now; T.track.applyConstraints({ advanced: [{ zoom: nzWant }] }).then(() => { T.nz = T.track.getSettings().zoom || nzWant; T.zoom = Math.max(1, z / T.nz); tApplyCss(); }).catch(() => {}); }
    T.zoom = Math.max(1, z / T.nz);
  } else T.zoom = T.frozen ? z / T.frozen.nz < 1 ? 1 : z / T.frozen.nz : Math.max(1, z / T.nz);
  tApplyCss();
  $$('#t-zoom button').forEach((b) => b.classList.toggle('on', Math.abs(+b.dataset.z - z) < 0.01));
}
function tApplyCss() { const el = T.frozen ? $('#t-canvas') : $('#t-video'); if (el) el.style.transform = `scale(${T.zoom})`; tZoomLabel(); tPlace(); }
async function tStart(deviceId) {
  T.stream?.getTracks().forEach((x) => x.stop());
  const v = deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'environment' };
  T.stream = await navigator.mediaDevices.getUserMedia({ video: { ...v, width: { ideal: 3840 }, height: { ideal: 2160 } }, audio: false });
  $('#t-video').srcObject = T.stream; T.track = T.stream.getVideoTracks()[0];
  const cap = T.track.getCapabilities ? T.track.getCapabilities() : {};
  T.nzMax = cap.zoom && cap.zoom.max > 1 ? Math.min(cap.zoom.max, 10) : 1; T.nz = (T.track.getSettings && T.track.getSettings().zoom) || 1;
  const id = T.track.getSettings ? T.track.getSettings().deviceId : null;
  T.lens = T.lenses.find((d) => d.deviceId === id) || { label: T.track.label, deviceId: id };
  $$('#t-lens button').forEach((b) => b.classList.toggle('on', b.dataset.id === id));
  tZoom(1);
}
async function tLenses() {
  try { const all = await navigator.mediaDevices.enumerateDevices(); T.lenses = all.filter((d) => d.kind === 'videoinput' && !/front|avant|facetime/i.test(d.label)); } catch { T.lenses = []; }
  const wide = T.lenses.find((d) => !isTele(d.label) && !/ultra|double|dual|triple/i.test(d.label)), tele = T.lenses.find((d) => isTele(d.label));
  const box = $('#t-lens'); if (!box) return;
  box.innerHTML = tele ? `<button data-a="t-lens" data-id="${esc(wide ? wide.deviceId : '')}">Grand-angle</button><button data-a="t-lens" data-id="${esc(tele.deviceId)}">Téléobjectif</button>` : '';
  $$('#t-lens button').forEach((b) => b.classList.toggle('on', T.lens && b.dataset.id === T.lens.deviceId));
  return tele;
}
function tFreeze() {
  const v = $('#t-video'), c = $('#t-canvas'); if (!v || !v.videoWidth) return;
  if (T.frozen) { T.frozen = null; c.hidden = true; v.hidden = false; $('#t-fz').textContent = '❄︎ Figer l\'image'; tZoom(T.zoom * T.nz); return; }
  c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
  T.frozen = { w: v.videoWidth, h: v.videoHeight, nz: T.nz, tilt: tTilt() };
  c.hidden = false; v.hidden = true; c.style.transform = `scale(${T.zoom})`; $('#t-fz').textContent = '▶︎ Reprendre';
  if (navigator.vibrate) navigator.vibrate(30); tPlace();
}
async function openTele(calib = null) {
  await askMotion();
  Object.assign(T, { calib, caps: [], beta: [], top: 0.42, bot: 0.58, frozen: null, zoom: 1, nz: 1 });
  const o = $('#mesure'); o.classList.add('on');
  o.innerHTML = `<video id="t-video" playsinline muted autoplay></video><canvas id="t-canvas" hidden></canvas>
    <div class="t-band" id="t-band"></div>
    <div class="t-line" id="t-top"><span>Haut du drapeau</span><i></i></div><div class="t-line bot" id="t-bot"><span>Pied du mât</span><i></i></div>
    <div class="t-cross"></div>
    <div class="m-read"><b id="t-d">—</b><span id="t-p"></span></div>
    <div class="t-lens" id="t-lens"></div>
    <div class="t-zoom" id="t-zoom"><span id="t-zl">×1</span>${[1, 2, 4, 8, 16].map((z) => `<button data-a="t-z" data-z="${z}">×${z}</button>`).join('')}</div>
    <div class="t-nudge"><button data-a="t-n" data-l="top" data-d="-1">▲</button><button data-a="t-n" data-l="top" data-d="1">▼</button><em>haut</em><button data-a="t-n" data-l="bot" data-d="-1">▲</button><button data-a="t-n" data-l="bot" data-d="1">▼</button><em>bas</em></div>
    <div class="m-caps" id="t-caps"></div>
    <div class="t-act"><button class="t-fz" id="t-fz" data-a="t-fz">❄︎ Figer l'image</button>${calib ? '<button class="t-go" data-a="t-cal-ok">Valider</button>' : '<button class="t-go" data-a="t-cap">Enregistrer</button>'}<button class="t-x" data-a="t-close">Fermer</button></div>
    <div class="m-hint t-hint">1. Pincez pour zoomer sur le drapeau. 2. Touchez <b>Figer l'image</b> : plus de tremblement. 3. Ligne du haut sur le <b>haut du drapeau</b>, ligne du bas au <b>pied du mât</b>.</div>`;
  try {
    await tStart();
    const tele = await tLenses();
    if (tele && tset().useTele !== false) await tStart(tele.deviceId); // le téléobjectif par défaut quand l'iPhone en a un
  } catch { toast('Caméra non autorisée'); }
  window.addEventListener('deviceorientation', tOnBeta, true);
  $('#t-video').onloadedmetadata = () => tPlace();
  const loop = () => { T.raf = requestAnimationFrame(loop); if (T.beta.length && !T.frozen) tPlace(); }; loop();
}
function closeTele() {
  cancelAnimationFrame(T.raf); window.removeEventListener('deviceorientation', tOnBeta, true);
  T.stream?.getTracks().forEach((x) => x.stop()); T.stream = null; $('#mesure').classList.remove('on'); render();
}
/* Glisser les lignes, pincer pour zoomer */
let tDrag = null;
document.addEventListener('pointerdown', (e) => { const l = e.target.closest('.t-line'); if (l) { tDrag = l.id; e.preventDefault(); } });
document.addEventListener('pointermove', (e) => {
  if (!tDrag || T.pinch) return; const r = $('#mesure').getBoundingClientRect(), y = Math.min(0.96, Math.max(0.04, (e.clientY - r.top) / r.height));
  if (tDrag === 't-top') T.top = y; else T.bot = y; tPlace();
});
document.addEventListener('pointerup', () => { tDrag = null; });
document.addEventListener('touchstart', (e) => { if (!$('#t-video') || e.touches.length !== 2) return; const [a, b] = e.touches; T.pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: T.zoom * (T.frozen ? T.frozen.nz : T.nz) }; }, { passive: true });
document.addEventListener('touchmove', (e) => { if (!T.pinch || e.touches.length !== 2) return; const [a, b] = e.touches; tZoom(T.pinch.z * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / T.pinch.d); }, { passive: true });
document.addEventListener('touchend', (e) => { if (e.touches.length < 2) T.pinch = null; }, { passive: true });

Object.assign(A, {
  't-open': () => openTele(),
  't-close': closeTele,
  't-z': (b) => tZoom(+b.dataset.z),
  't-fz': () => tFreeze(),
  't-lens': async (b) => { if (T.frozen) tFreeze(); tset().useTele = isTele((T.lenses.find((d) => d.deviceId === b.dataset.id) || {}).label); save(); try { await tStart(b.dataset.id || undefined); } catch { toast('Objectif indisponible'); } },
  't-n': (b) => { const H = $('#mesure').clientHeight, k = (+b.dataset.d) / H; if (b.dataset.l === 'top') T.top += k; else T.bot += k; tPlace(); },
  't-cap': () => {
    const r = tRead(); if (!r) return toast('Encadrez le drapeau avec les deux lignes');
    T.caps.push(r); logMeasure(r.d, 'tele'); const last = mset().log[0]; if (r.dz != null && Math.abs(r.dz) >= 0.8) { last.note = `dénivelé ${fmtZ(r.dz)}, joue comme ${Math.round(r.plays)} m`; save(); }
    if (navigator.vibrate) navigator.vibrate(40);
    // Même drapeau mesuré plusieurs fois (écart < 4 %) : on fait la moyenne, l'erreur diminue
    const ref = T.caps[T.caps.length - 1], same = T.caps.filter((c) => Math.abs(c.d - ref.d) / ref.d < 0.04), avg = same.reduce((s2, c) => s2 + c.d, 0) / same.length;
    $('#t-caps').innerHTML = T.caps.map((c, i) => `<span><i>${i + 1}</i>${Math.round(c.d)} m</span>`).join('')
      + (same.length > 1 ? `<span class="gap">moyenne de ${same.length} : ${avg.toFixed(1).replace('.', ',')} m ± ${(ref.pm / Math.sqrt(same.length)).toFixed(1).replace('.', ',')}</span>` : '');
    toast(`Drapeau ${T.caps.length} : ${Math.round(r.d)} m`);
  },
  't-cal': () => {
    const v = prompt('Distance exacte d\'un drapeau que vous voyez, en mètres (mesurée avec la Visée, le GPS ou en comptant vos pas) :', '20');
    if (v == null) return; const d = parseFloat(v.replace(',', '.')); if (!(d > 3 && d < 300)) return toast('Distance non valable');
    openTele(d);
  },
  't-cal-ok': () => {
    const s = tset(), r = tRead(1);
    if (!r) return toast('Encadrez le drapeau avec les deux lignes');
    const k = Math.round((T.calib / r.d) * 1000) / 1000; s.kBy[lensKey()] = k; if (lensKey() === 'wide') s.k = k; s.calAt = Date.now(); save();
    toast(`${lensKey() === 'tele' ? 'Téléobjectif' : 'Grand-angle'} étalonné (correction ×${String(k).replace('.', ',')})`); closeTele();
  },
  't-cal-reset': () => { const s = tset(); s.k = 1; s.kBy = {}; delete s.calAt; save(); render(); toast('Étalonnage effacé'); },
});
document.addEventListener('change', (e) => {
  if (e.target.id === 't-flagh') { const v = parseFloat(e.target.value.replace(',', '.')); if (v > 0.8 && v < 3.5) { tset().flagH = v; save(); render(); } }
});
