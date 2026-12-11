/* Mon Golf — Télémètre longue distance (20 à 250 m), comme un télémètre laser mais avec l'appareil photo.
   Principe (télémètre « stadimétrique ») : un drapeau a une hauteur connue. Plus il est loin, plus il paraît petit.
   Le calcul est fait par optique.js (modèle de caméra exact, gyroscope pour l'inclinaison et le roulis, étalonnage automatique).
   Ça marche même si le green est plus haut ou plus bas que vous, contrairement à la Visée par inclinaison. */
'use strict';
const T = { zoom: 1, top: 0.42, bot: 0.58, raf: 0, stream: null, track: null, nz: 1, nzMax: 1, lens: { kind: 'wide', deviceId: null, label: '' }, lenses: { wide: null, ultra: null, tele: null }, calib: null, auto: null, caps: [], grav: [], pinch: null, frozen: null, zt: 0, vw: 0, vh: 0 };
const KIND_NAME = { ultra: 'ultra grand-angle', wide: 'grand-angle', tele: 'téléobjectif' };
const tset = () => {
  const s = mset(); s.tele ||= {};
  const t = s.tele;
  if (t.v !== 2) { // nouvelle optique : les anciens coefficients étaient relatifs à un modèle d'objectif faux, on les écarte
    delete t.k; delete t.kBy; delete t.calAt; t.cal = {}; t.v = 2;
    if (!t.flag) { t.flag = Math.abs((t.flagH || 0) - 2.13) < 0.01 || !t.flagH ? '7' : 'custom'; if (t.flag === '7') t.flagH = Optique.FLAGS['7'].h; }
  }
  t.model ||= Optique.DEFAULT_MODEL; t.cal ||= {}; if (!t.flagH) t.flagH = Optique.FLAGS['7'].h;
  return t;
};
const Kfuse = (kind) => Optique.fuse(tset().cal[kind || T.lens.kind] || [], 0.06);
const lensEq = (kind) => Optique.fEquiv(tset().model, kind || T.lens.kind);
const lensName = (kind) => { const m = lensEq(kind) / 24, n = m < 0.8 ? '0,5' : String(Math.round(m * 10) / 10).replace('.', ','); return `${n}×`; };
const fmt1 = (x) => (Math.round(x * 10) / 10).toString().replace('.', ',');

/* Géométrie : l'image est affichée en « cover » dans le plein écran, puis agrandie par CSS (T.zoom) autour du centre */
function tGeom() {
  const el = $('#mesure'); if (!el) return null;
  const H = el.clientHeight, W = el.clientWidth, vw = (T.frozen ? T.frozen.w : T.vw) || 1080, vh = (T.frozen ? T.frozen.h : T.vh) || 1920;
  const sc = Math.max(W / vw, H / vh), nz = T.frozen ? T.frozen.nz : T.nz, z = T.frozen ? T.frozen.zoom : T.zoom;
  return { H, W, vw, vh, sc, nz, z, f: Optique.focalVideo(lensEq(), nz, vw, vh, Kfuse().k) };
}
const toVideoY = (g, yCss) => (yCss - g.H / 2) / (g.sc * g.z); // pixels de la vidéo sous le centre de l'image
function tGrav() { if (T.frozen) return T.frozen.g; const lim = performance.now() - 450, a = T.grav.filter((x) => x.at >= lim).map((x) => x.g); return a.length ? Optique.avgGravity(a) : null; }
function tOnOrient(e) {
  if (e.beta == null) return;
  T.grav.push({ g: Optique.gravity(e.beta, e.gamma || 0), at: performance.now() }); const lim = performance.now() - 1500; while (T.grav.length && T.grav[0].at < lim) T.grav.shift();
}
/* Lecture : distance, précision, dénivelé, distance jouée */
function tRead() {
  const g = tGeom(); if (!g) return null;
  const yt = Math.min(T.top, T.bot) * g.H, yb = Math.max(T.top, T.bot) * g.H, gap = yb - yt; if (gap < 4) return null;
  const grav = tGrav(), s = tset(), up = grav || Optique.gravity(90, 0);
  const r = Optique.range({ H: s.flagH, f: g.f, yTop: toVideoY(g, yt), yBot: toVideoY(g, yb), g: up, eye: eyeH() });
  if (!r) return null;
  const gapVideo = gap / (g.sc * g.z), sg = Optique.sigma({ d: r.d, gapPx: gapVideo, sf: Kfuse().s, sGapPx: (T.frozen ? 1.5 : 4) / (g.sc * g.z), H: s.flagH });
  return { d: r.d, pm: sg.m, rel: sg.rel, dz: grav ? r.dz : null, plays: grav ? r.plays : null, gap, f: g.f, up, yt, yb, g };
}
const fmtZ = (z) => (z >= 0 ? '+' : '−') + Math.abs(z).toFixed(1).replace('.', ',') + ' m';
function tGpsHint(d) { // recoupement avec le GPS : utile pour repérer une erreur grossière (mauvais drapeau, mauvaise hauteur)
  try { if (!S.pos || typeof pinOf !== 'function') return ''; const g = dist(S.pos, pinOf()); if (!(g > 10 && g < 400)) return ''; const e = Math.abs(d - g) / g; return ` · GPS ${Math.round(g)} m${e > 0.15 ? ' <em class="t-warn">écart important</em>' : ''}`; } catch { return ''; }
}
function tQualityLine() { const k = Kfuse(), n = k.n; return n ? `étalonné ±${fmt1(k.s * 100)} %` : '<em class="t-warn">non étalonné</em>'; }
function tPlace() {
  const g = tGeom(); if (!g || !$('#t-d')) return; const H = g.H;
  if ($('#t-top')) {
    $('#t-top').style.top = T.top * H + 'px'; $('#t-bot').style.top = T.bot * H + 'px';
    $('#t-band').style.top = Math.min(T.top, T.bot) * H + 'px'; $('#t-band').style.height = Math.abs(T.bot - T.top) * H + 'px';
  }
  const dEl = $('#t-d'), pEl = $('#t-p');
  if (T.auto) { dEl.textContent = T.auto.big || '—'; pEl.textContent = T.auto.msg || ''; return; }
  const r = tRead(), qb = $('#t-qcal'), gb = $('#t-gpsb');
  if (qb) { qb.hidden = !!Kfuse().n; const gd = tGpsDist(); gb.hidden = !(gd && r); if (gd) gb.textContent = `Étalonner sur le GPS (${Math.round(gd.d)} m)`; }
  if (T.lensWarn) { pEl.innerHTML = '<em class="t-warn">L\'iPhone a changé d\'objectif : mesure à refaire</em>'; if (r) dEl.textContent = '—'; return; }
  if (T.calib) { dEl.textContent = `${String(T.calib).replace('.', ',')} m`; pEl.textContent = r ? 'Encadrez ce drapeau, puis touchez « Valider »' : 'Écartez les deux lignes'; return; }
  if (!r) { dEl.textContent = '—'; pEl.textContent = 'Écartez les deux lignes'; return; }
  dEl.textContent = Math.round(r.d) + ' m';
  pEl.innerHTML = `± ${r.pm < 1 ? fmt1(r.pm) : Math.round(r.pm)} m${r.dz != null && Math.abs(r.dz) >= 0.8 ? ` · dénivelé ${fmtZ(r.dz)} · <em class="t-plays">joue comme ${Math.round(r.plays)} m</em>` : ''}<small class="t-sub">${tQualityLine()}${tGpsHint(r.d)}</small>`;
}
/* Zoom : d'abord le vrai zoom de la caméra (capteur, Safari 17+), puis l'agrandissement de l'image */
function tZoomLabel() { const tot = T.zoom * T.nz * (lensEq() / 24); $('#t-zl').textContent = `×${tot < 10 ? tot.toFixed(1).replace('.', ',') : Math.round(tot)}`; }
function tZoom(z) { // z = zoom total relatif à l'objectif choisi
  z = Math.max(1, Math.min(24, z));
  if (T.frozen) { T.zoom = Math.max(1, z / T.frozen.nz); T.frozen.zoom = T.zoom; }
  else {
    const nzWant = Math.min(T.nzMax, z);
    if (T.track && T.nzMax > 1 && Math.abs(nzWant - T.nz) > 0.05) {
      const now = performance.now();
      if (now - T.zt > 120) { T.zt = now; T.track.applyConstraints({ advanced: [{ zoom: nzWant }] }).then(() => { T.nz = T.track.getSettings().zoom || nzWant; T.zoom = Math.max(1, z / T.nz); tApplyCss(); }).catch(() => {}); }
    }
    T.zoom = Math.max(1, z / T.nz);
  }
  tApplyCss();
  $$('#t-zoom button').forEach((b) => b.classList.toggle('on', Math.abs(+b.dataset.z - z) < 0.01));
}
function tApplyCss() { const el = T.frozen ? $('#t-canvas') : $('#t-video'); if (el) el.style.transform = `scale(${T.zoom})`; tZoomLabel(); tPlace(); }
/* Caméra : un objectif physique choisi par son identifiant (jamais la caméra « triple » qui change d'objectif toute seule) */
async function tStart(deviceId) {
  T.stream?.getTracks().forEach((x) => x.stop());
  const v = deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'environment' };
  T.stream = await navigator.mediaDevices.getUserMedia({ video: { ...v, width: { ideal: 3840 }, height: { ideal: 2160 } }, audio: false });
  const vd = $('#t-video'); vd.srcObject = T.stream; T.track = T.stream.getVideoTracks()[0];
  const cap = T.track.getCapabilities ? T.track.getCapabilities() : {}, st = T.track.getSettings ? T.track.getSettings() : {};
  T.nzMax = cap.zoom && cap.zoom.max > 1 ? Math.min(cap.zoom.max, 12) : 1; T.nz = st.zoom || 1;
  const id = st.deviceId || deviceId || null, found = Object.entries(T.lenses).find(([, d]) => d && d.deviceId === id);
  T.lens = { kind: found ? found[0] : Optique.kindOfLabel(T.track.label) === 'virtual' ? 'wide' : Optique.kindOfLabel(T.track.label), deviceId: id, label: T.track.label };
  T.vw = st.width && st.height ? Math.min(st.width, st.height) : 0; T.vh = st.width && st.height ? Math.max(st.width, st.height) : 0; // l'iPhone livre la vidéo en portrait
  vd.onloadedmetadata = () => { T.vw = vd.videoWidth; T.vh = vd.videoHeight; tPlace(); };
  $$('#t-lens button').forEach((b) => b.classList.toggle('on', b.dataset.kind === T.lens.kind));
  tZoom(1);
}
async function tLenses() {
  try { const all = await navigator.mediaDevices.enumerateDevices(); T.lenses = Optique.pickLenses(all.filter((d) => d.kind === 'videoinput')); } catch { T.lenses = { wide: null, ultra: null, tele: null }; }
  const box = $('#t-lens'); if (!box) return;
  const have = ['ultra', 'wide', 'tele'].filter((k) => T.lenses[k] && (k !== 'tele' || Optique.MODELS[tset().model].tele));
  box.innerHTML = have.length > 1 ? have.map((k) => `<button data-a="t-lens" data-kind="${k}">${lensName(k)}</button>`).join('') : '';
  return T.lenses;
}
/* L'iPhone peut changer d'objectif tout seul (basse lumière, mise au point proche) : on le détecte, car la focale ne serait plus la bonne */
function tGuard() {
  try {
    if (T.frozen) return;
    const st = T.track.getSettings(), want = T.lens.deviceId, was = T.lensWarn;
    T.lensWarn = !!(want && st.deviceId && st.deviceId !== want) || (st.zoom != null && Math.abs(st.zoom - T.nz) > 0.15);
    if (T.lensWarn && !was) { if (navigator.vibrate) navigator.vibrate([60, 40, 60]); tPlace(); } else if (!T.lensWarn && was) tPlace();
  } catch {}
}
function tFreeze() {
  const v = $('#t-video'), c = $('#t-canvas'); if (!v || !v.videoWidth) return;
  if (T.frozen) { T.frozen = null; c.hidden = true; v.hidden = false; $('#t-fz').textContent = '❄︎ Figer l\'image'; tZoom(T.zoom * T.nz); return; }
  c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
  T.frozen = { w: v.videoWidth, h: v.videoHeight, nz: T.nz, zoom: T.zoom, g: tGrav() };
  c.hidden = false; v.hidden = true; c.style.transform = `scale(${T.zoom})`; $('#t-fz').textContent = '▶︎ Reprendre';
  if (navigator.vibrate) navigator.vibrate(30); tPlace();
}


/* Distance GPS au drapeau si elle est assez fiable pour servir de référence (position précise, drapeau entre 25 et 250 m) */
function tGpsDist() {
  try { if (!S.pos || typeof pinOf !== 'function' || !(S.pos.acc <= 8)) return null; const d = dist(S.pos, pinOf()); if (!(d > 25 && d < 250)) return null; return { d, s: Math.hypot(S.pos.acc, 3) / d }; } catch { return null; }
}
/* Étalonne l'objectif courant sur un drapeau dont la distance est connue (saisie, GPS) ; sExtra = incertitude relative de cette distance */
function tCalFlag(D0, sExtra, src) {
  const r = tRead(), g = tGeom(), s = tset(); if (!r || !D0) return toast('Encadrez le drapeau avec les deux lignes');
  const fs = Optique.solveFocal({ D0, H: s.flagH, yTop: toVideoY(g, r.yt), yBot: toVideoY(g, r.yb), g: r.up });
  if (!fs) return toast('Calcul impossible, vérifiez les lignes');
  const model = Optique.focalVideo(lensEq(), g.nz, g.vw, g.vh, 1), k = fs / model;
  if (k < 0.6 || k > 1.7) return toast('Résultat improbable : vérifiez la distance et les lignes');
  const gapVideo = r.gap / (g.sc * g.z), sRel = Math.hypot(0.025, (T.frozen ? 1.5 : 4) / (g.sc * g.z) / gapVideo, sExtra || 1 / Math.max(D0, 1));
  const arr = (s.cal[T.lens.kind] ||= []); arr.push({ src, k, s: sRel, d0: D0, at: Date.now() }); s.cal[T.lens.kind] = arr.slice(-6); save();
  toast(`${KIND_NAME[T.lens.kind]} étalonné sur ${Math.round(D0)} m (précision ±${fmt1(Optique.fuse(s.cal[T.lens.kind]).s * 100)} %)`); closeTele();
}

/* ---------- Étalonnage automatique : on incline l'iPhone devant une scène lointaine, gyroscope + image → focale réelle ---------- */
const AUTO_SEC = 7;
function tAutoStart() {
  if (T.auto?.run) return;
  if (T.frozen) tFreeze();
  tZoom(1);
  const v = $('#t-video'); if (!v.videoWidth) return toast('Caméra pas prête');
  const asp = v.videoWidth / v.videoHeight, w = asp < 1 ? 72 : 128, h = Math.round(w / asp), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d', { willReadFrequently: true }), frames = [], t0 = performance.now(); let tmin = 99, tmax = -99;
  T.auto = { run: true, big: '…', msg: 'Inclinez doucement l\'iPhone vers le haut puis vers le bas' };
  $('#t-go-auto').disabled = true;
  const iv = setInterval(() => {
    const g = tGrav(), el = (performance.now() - t0) / 1000;
    if (g) { const t = Optique.tiltOf(g); tmin = Math.min(tmin, t); tmax = Math.max(tmax, t);
      cx.drawImage(v, 0, 0, w, h); const px = cx.getImageData(0, 0, w, h).data, gray = new Float32Array(w * h);
      for (let i = 0; i < gray.length; i++) gray[i] = (px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114) / 255;
      frames.push({ g, gray, el }); }
    T.auto.big = `${Math.max(0, Math.ceil(AUTO_SEC - el))} s`; T.auto.msg = g ? `Amplitude : ${fmt1(tmax - tmin)}° (visez 8° ou plus)` : 'Gyroscope indisponible';
    tPlace();
    if (el >= AUTO_SEC) { clearInterval(iv); tAutoFinish(frames, w, h, tmax - tmin); }
  }, 130);
}
function tAutoFinish(frames, w, h, span) {
  T.auto = { big: '…', msg: 'Calcul en cours' }; tPlace();
  setTimeout(() => {
    const done = (big, msg) => { T.auto = { big, msg, ended: true }; $('#t-go-auto').disabled = false; $('#t-go-auto').textContent = 'Recommencer'; tPlace(); };
    if (frames.length < 12) return done('✗', 'Gyroscope ou caméra indisponible');
    if (span < 5) return done('✗', `Inclinaison trop faible (${fmt1(span)}°). Recommencez en inclinant d'environ 10°.`);
    const r = Optique.calibrateGyro(frames, w, h), v = $('#t-video'), L = Math.max(v.videoWidth, v.videoHeight);
    if (r.err) return done('✗', `Pas assez net : ${r.err}. Visez une scène lointaine avec du relief (arbres, bâtiments) et bougez plus doucement.`);
    const nz = T.nz, model = Optique.focalVideo(lensEq(), nz, v.videoWidth, v.videoHeight, 1), real = r.fn * L, k = real / model;
    if (k < 0.6 || k > 1.7) return done('✗', `Résultat improbable (×${fmt1(k)} du modèle). Vérifiez le modèle d'iPhone dans les réglages, puis recommencez.`);
    const s = tset(), arr = (s.cal[T.lens.kind] ||= []).filter((x) => x.src !== 'gyro'); arr.push({ src: 'gyro', k, s: r.s, n: r.n, at: Date.now() }); s.cal[T.lens.kind] = arr; save();
    const eq = Math.round(((real / L) * 34.62) / nz);
    if (navigator.vibrate) navigator.vibrate([40, 40, 40]);
    done('✓', `Objectif ${KIND_NAME[T.lens.kind]} : ${eq} mm équivalent (±${fmt1(r.s * 100)} %). Étalonnage enregistré.`);
  }, 60);
}

async function openTele(calib = null, auto = false) {
  await askMotion();
  Object.assign(T, { calib, auto: auto ? { big: '', msg: 'Visez un point lointain (arbres, bâtiments à plus de 50 m)' } : null, caps: [], grav: [], top: 0.42, bot: 0.58, frozen: null, zoom: 1, nz: 1 });
  const o = $('#mesure'); o.classList.add('on');
  const act = auto ? '<button class="t-go" id="t-go-auto" data-a="t-auto-go">Démarrer (7 s)</button>' : `<button class="t-fz" id="t-fz" data-a="t-fz">❄︎ Figer l'image</button>${calib ? '<button class="t-go" data-a="t-cal-ok">Valider</button>' : '<button class="t-go" data-a="t-cap">Enregistrer</button>'}`;
  o.innerHTML = `<video id="t-video" playsinline muted autoplay></video><canvas id="t-canvas" hidden></canvas>
    ${auto ? '' : `<div class="t-band" id="t-band"></div>
    <div class="t-line" id="t-top"><span>Haut du drapeau</span><i></i></div><div class="t-line bot" id="t-bot"><span>Pied du mât</span><i></i></div>`}
    <div class="t-cross"></div>
    <div class="m-read"><b id="t-d">—</b><span id="t-p"></span></div>
    <div class="t-lens" id="t-lens"></div>
    ${auto || calib ? '' : '<div class="t-quick"><button id="t-qcal" data-a="t-auto" hidden>Étalonner (7 s)</button><button id="t-gpsb" data-a="t-cal-gps" hidden></button></div>'}
    ${auto ? '' : `<div class="t-zoom" id="t-zoom"><span id="t-zl">×1</span>${[1, 2, 4, 8, 16].map((z) => `<button data-a="t-z" data-z="${z}">×${z}</button>`).join('')}</div>
    <div class="t-nudge"><button data-a="t-n" data-l="top" data-d="-1">▲</button><button data-a="t-n" data-l="top" data-d="1">▼</button><em>haut</em><button data-a="t-n" data-l="bot" data-d="-1">▲</button><button data-a="t-n" data-l="bot" data-d="1">▼</button><em>bas</em></div>
    <div class="m-caps" id="t-caps"></div>`}
    ${auto ? '<span id="t-zl" hidden></span>' : ''}
    <div class="t-act ${auto ? 'auto' : ''}">${act}<button class="t-x" data-a="t-close">Fermer</button></div>
    <div class="m-hint t-hint">${auto
      ? '<b>Étalonnage automatique.</b> Visez un point <b>lointain</b> (arbres, clubhouse, à plus de 50 m), touchez <b>Démarrer</b>, puis inclinez doucement l\'iPhone d\'environ <b>10° vers le haut puis vers le bas</b>, sans bouger les pieds. Une fois par objectif suffit.'
      : calib ? '<b>Étalonnage sur un drapeau.</b> Encadrez le drapeau dont vous connaissez la distance, puis touchez Valider.'
      : '1. Pincez pour zoomer sur le drapeau. 2. Touchez <b>Figer l\'image</b> : plus de tremblement. 3. Ligne du haut sur le <b>haut du drapeau</b>, ligne du bas au <b>pied du mât</b>.'}</div>`;
  try {
    await tStart(); // le navigateur n'affiche les noms des objectifs qu'une fois la caméra autorisée
    const L = await tLenses(), want = tset().useTele === false ? 'wide' : 'tele', pick = L[want] || L.wide;
    if (pick && pick.deviceId !== T.lens.deviceId) await tStart(pick.deviceId);
    $$('#t-lens button').forEach((b) => b.classList.toggle('on', b.dataset.kind === T.lens.kind));
  } catch { toast('Caméra non autorisée'); }
  window.addEventListener('deviceorientation', tOnOrient, true);
  let chk = 0;
  const loop = () => { T.raf = requestAnimationFrame(loop); if (T.track && performance.now() - chk > 400) { chk = performance.now(); tGuard(); } if (T.grav.length && !T.frozen && !(T.auto && T.auto.ended)) tPlace(); }; loop();
}
function closeTele() {
  cancelAnimationFrame(T.raf); window.removeEventListener('deviceorientation', tOnOrient, true); T.auto = null;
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
document.addEventListener('touchmove', (e) => { if (!T.pinch || e.touches.length !== 2 || T.auto) return; const [a, b] = e.touches; tZoom(T.pinch.z * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / T.pinch.d); }, { passive: true });
document.addEventListener('touchend', (e) => { if (e.touches.length < 2) T.pinch = null; }, { passive: true });

Object.assign(A, {
  't-open': () => openTele(),
  't-auto': () => openTele(null, true),
  't-auto-go': tAutoStart,
  't-close': closeTele,
  't-z': (b) => tZoom(+b.dataset.z),
  't-fz': () => tFreeze(),
  't-lens': async (b) => {
    if (T.frozen) tFreeze(); const d = T.lenses[b.dataset.kind]; if (!d) return; tset().useTele = b.dataset.kind === 'tele'; save();
    try { await tStart(d.deviceId); if (T.auto) { T.auto = { big: '', msg: 'Visez un point lointain' }; tPlace(); } } catch { toast('Objectif indisponible'); }
  },
  't-n': (b) => { const H = $('#mesure').clientHeight, k = (+b.dataset.d) / H; if (b.dataset.l === 'top') T.top += k; else T.bot += k; tPlace(); },
  't-cap': () => {
    const r = tRead(); if (!r) return toast('Encadrez le drapeau avec les deux lignes');
    T.caps.push(r); logMeasure(r.d, 'tele'); const last = mset().log[0], bits = [`± ${r.pm < 1 ? fmt1(r.pm) : Math.round(r.pm)} m`];
    if (r.dz != null && Math.abs(r.dz) >= 0.8) bits.push(`dénivelé ${fmtZ(r.dz)}, joue comme ${Math.round(r.plays)} m`);
    last.note = bits.join(' · '); save();
    if (navigator.vibrate) navigator.vibrate(40);
    // Même drapeau mesuré plusieurs fois (écart < 4 %) : on fait la moyenne, l'erreur de placement diminue (pas celle de l'étalonnage)
    const ref = T.caps[T.caps.length - 1], same = T.caps.filter((c) => Math.abs(c.d - ref.d) / ref.d < 0.04), avg = same.reduce((s2, c) => s2 + c.d, 0) / same.length;
    $('#t-caps').innerHTML = T.caps.map((c, i) => `<span><i>${i + 1}</i>${Math.round(c.d)} m</span>`).join('')
      + (same.length > 1 ? `<span class="gap">moyenne de ${same.length} : ${avg.toFixed(1).replace('.', ',')} m</span>` : '');
    toast(`Drapeau ${T.caps.length} : ${Math.round(r.d)} m`);
  },
  't-cal': () => {
    const v = prompt('Distance exacte d\'un drapeau que vous voyez, en mètres (mesurée au GPS, au télémètre laser ou sur le plan du parcours) :', '60');
    if (v == null) return; const d = parseFloat(v.replace(',', '.')); if (!(d > 15 && d < 300)) return toast('Distance non valable (15 à 300 m)');
    openTele(d);
  },
  't-cal-ok': () => tCalFlag(T.calib, 0, 'flag'),
  't-cal-gps': () => { const d = tGpsDist(); if (!d) return toast('GPS pas assez précis'); tCalFlag(d.d, d.s, 'gps'); },
  't-cal-reset': () => { const s = tset(); s.cal = {}; save(); render(); toast('Étalonnage effacé'); },
});
document.addEventListener('change', (e) => {
  if (e.target.id === 't-flagh') { const v = parseFloat(e.target.value.replace(',', '.')); if (v > 0.8 && v < 3.5) { const s = tset(); s.flagH = v; s.flag = 'custom'; save(); render(); } }
  if (e.target.id === 't-flag') { const s = tset(), k = e.target.value; s.flag = k; if (Optique.FLAGS[k]) s.flagH = Optique.FLAGS[k].h; save(); render(); }
  if (e.target.id === 't-model') { const s = tset(); s.model = e.target.value; s.cal = {}; save(); render(); toast('Modèle changé : étalonnage à refaire'); }
});
