/* Mon Golf — Mesure de courtes distances (putting, chipping) avec les capteurs de l'iPhone.
   Visée : hauteur des yeux (taille 1,75 m) + inclinaison du téléphone (gyroscope) → distance = h / tan(angle).
   GPS : drapeau touché sur la carte satellite ou marqué sur place (moyenne de 10 s), position lissée en continu. */
'use strict';

const M = { mode: 'vise', betaBuf: [], frozen: null, raf: 0, stream: null,
  flag: null, flagSrc: '', marking: false, markT0: 0, markBuf: [], fix: [], me: null, map: null, mk: {}, shown: null };
const mset = () => { const s = (db.settings.mesure ||= {}); s.height ||= 175; s.eyeK ||= 0.936; s.log ||= []; return s; };
const eyeH = () => { const s = mset(); return s.fit?.h || (s.height / 100) * s.eyeK; };
const bias = () => mset().fit?.b || 0; // décalage du capteur, en degrés
const distOf = (t) => eyeH() / Math.tan((t + bias()) * RAD);
function fitCal() { // moindres carrés : pour chaque δ testé, h a une solution exacte ; on garde le meilleur couple
  const s = mset(), P = (s.cal || []).filter((p) => p.d > 0 && p.t > 0.5);
  if (!P.length) { delete s.fit; return; }
  let best = null;
  const span = P.length >= 2 ? 3 : 0;
  for (let b = -span; b <= span + 1e-9; b += 0.02) {
    const k = P.map((p) => 1 / Math.tan((p.t + b) * RAD));
    const h = P.reduce((a, p, i) => a + p.d * k[i], 0) / k.reduce((a, x) => a + x * x, 0);
    const err = Math.sqrt(P.reduce((a, p, i) => a + (h * k[i] - p.d) ** 2, 0) / P.length);
    if (!best || err < best.err) best = { h, b, err };
  }
  s.fit = { h: Math.round(best.h * 1000) / 1000, b: Math.round(best.b * 100) / 100, err: best.err, n: P.length };
}
const fmtM = (m) => (m < 10 ? m.toFixed(1).replace('.', ',') : Math.round(m)) + ' m';
const cm = (m) => m.toFixed(2).replace('.', ',');

async function askMotion() { // une seule demande, pendant le geste de l'utilisateur (exigence iOS)
  try {
    const E = window.DeviceOrientationEvent;
    if (E && typeof E.requestPermission === 'function') return (await E.requestPermission()) === 'granted';
    return true;
  } catch { return false; }
}
function logMeasure(d, m) { const s = mset(); s.log.unshift({ id: uid(), d: Math.round(d * 10) / 10, m, t: Date.now() }); s.log = s.log.slice(0, 50); save(); }

/* ================= Écran ================= */
function vMesure() {
  const s = mset();
  const seg = `<div class="seg" style="margin-bottom:14px">${[['vise', 'Visée · 1-30 m'], ['tele', 'Télémètre · 20-250 m'], ['gps', 'GPS']].map(([k, l]) => `<button data-a="m-mode" data-v="${k}" class="${M.mode === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  let body;
  if (M.mode === 'vise') {
    const last = s.log.find((x) => x.m === 'vise');
    body = `<div class="m-hero"><div class="m-big">${last ? fmtM(last.d) : '—'}</div><div class="m-sub">${last ? 'dernière visée' : 'De 1 à 30 m : putts et petites approches'}</div></div>
      <div class="btns"><button class="btn" data-a="m-vise">${I.target}Viser le drapeau</button></div>
      <div class="card pad mt m-how"><b>Comment faire</b><ol>
        <li>Debout à votre balle, l'iPhone <b>à hauteur des yeux</b>, bien droit devant vous.</li>
        <li>Alignez la <b>ligne jaune sur le mât</b> du drapeau, la <b>croix au pied du mât</b>.</li>
        <li>Touchez l'écran : la distance est figée et enregistrée.</li></ol></div>
      <div class="gh">Réglage</div><div class="group plain">
        <div class="field"><label>Ma taille</label><input type="number" inputmode="numeric" id="m-height" value="${s.height}" min="120" max="220" style="max-width:80px"><span class="muted">cm</span></div>
        <div class="field"><label>Yeux à</label><span class="muted">${cm(eyeH())} m du sol${s.fit ? ' · étalonné' : ''}</span></div></div>
      <div class="gh">Étalonnage ${s.fit ? `· ${s.fit.n} point${s.fit.n > 1 ? 's' : ''} · écart moyen ${Math.round(s.fit.err * 100)} cm` : ''}</div>
      <div class="group plain">${(s.cal || []).map((p, i) => `<div class="row"><div class="main"><div class="t">${String(p.d).replace('.', ',')} m</div><div class="s">l'app aurait dit ${fmtM(distOf(p.t))}</div></div><button class="del" data-a="m-cal-del" data-i="${i}" aria-label="Supprimer">${I.trash}</button></div>`).join('')}
        <button class="row" data-a="m-calib"><div class="main"><div class="t" style="color:var(--accent)">${(s.cal || []).length ? 'Ajouter un point' : 'Étalonner'}</div><div class="s">Posez une balle à 2, 5, puis 10 m mesurés au mètre ruban et visez-la</div></div>${I.chev}</button>
        ${(s.cal || []).length ? '<button class="row" data-a="m-cal-reset"><div class="main"><div class="t" style="color:var(--red)">Recommencer l\'étalonnage</div></div></button>' : ''}</div>
      <p class="foot">Avec 2 points ou plus, l'app corrige à la fois la hauteur de vos yeux et le petit décalage du capteur de votre iPhone. Visez toujours de la même façon : debout, iPhone à hauteur des yeux.</p>`;
  } else if (M.mode === 'tele') {
    const last = s.log.find((x) => x.m === 'tele'), ts = tset();
    body = `<div class="m-hero"><div class="m-big">${last ? Math.round(last.d) + ' m' : '—'}</div><div class="m-sub">${last ? (last.note || 'dernier drapeau mesuré') : 'Les drapeaux du fond, jusqu\'à 250 m, même en montée'}</div></div>
      <div class="btns"><button class="btn" data-a="t-open">${I.target}Ouvrir le télémètre</button></div>
      <div class="card pad mt m-how"><b>Comment faire</b><ol>
        <li><b>Étalonnez une fois</b> (7 secondes, ci-dessous) : c'est ce qui fait la précision. Puis <b>pincez l'écran</b> pour zoomer sur le drapeau ; le <b>téléobjectif</b> est choisi d'office quand l'iPhone en a un.</li>
        <li>Touchez <b>« Figer l'image »</b> : l'image ne tremble plus, vous placez les lignes tranquillement.</li>
        <li>Posez la <b>ligne du haut sur le haut du drapeau</b>, la <b>ligne du bas au pied du mât</b>. Les flèches ▲▼ affinent au pixel près.</li>
        <li>La distance s'affiche, avec le <b>dénivelé</b> et la distance <b>« joue comme »</b>. Touchez « Enregistrer », puis passez au drapeau suivant.</li>
        <li><b>À 100 m et plus</b> : zoomez jusqu'à ce que la précision affiche <b>± 1 m ou moins</b> (×8 à ×16), et enregistrez le même drapeau 3 fois : l'appli fait la moyenne.</li></ol></div>
      <div class="gh">Réglage</div><div class="group plain">
        <div class="field"><label>Votre iPhone</label><select id="t-model">${Object.entries(Optique.MODELS).map(([k, m]) => `<option value="${k}"${ts.model === k ? ' selected' : ''}>${m.name}</option>`).join('')}</select></div>
        <div class="field"><label>Drapeaux</label><select id="t-flag">${Object.entries(Optique.FLAGS).map(([k, f]) => `<option value="${k}"${ts.flag === k ? ' selected' : ''}>${f.name} · ${String(f.h).replace('.', ',')} m</option>`).join('')}<option value="custom"${ts.flag === 'custom' ? ' selected' : ''}>Autre hauteur…</option></select></div>
        ${ts.flag === 'custom' ? `<div class="field"><label>Hauteur visible</label><input id="t-flagh" type="text" inputmode="decimal" value="${String(ts.flagH).replace('.', ',')}" style="max-width:70px"><span class="muted">m</span></div>` : ''}</div>
      <div class="gh">Étalonnage de l'optique</div><div class="group plain">
        ${['ultra', 'wide', 'tele'].filter((k) => k !== 'tele' || Optique.MODELS[ts.model].tele).map((k) => { const f = Optique.fuse(ts.cal[k] || [], 0.06), nm = { ultra: 'Ultra grand-angle', wide: 'Grand-angle', tele: 'Téléobjectif' }[k]; return `<div class="row"><div class="main"><div class="t">${nm}</div><div class="s">${f.n ? `étalonné · précision ±${(Math.round(f.s * 1000) / 10).toString().replace('.', ',')} % · ${(ts.cal[k] || []).map((x) => (x.src === 'gyro' ? 'gyroscope' : x.src === 'gps' ? `GPS ${Math.round(x.d0)} m` : `drapeau ${Math.round(x.d0)} m`)).join(', ')}` : 'valeurs d\'usine du modèle (± 6 %)'}</div></div></div>`; }).join('')}
        <button class="row" data-a="t-auto"><div class="main"><div class="t" style="color:var(--accent)">Étalonner automatiquement (7 secondes)</div><div class="s">Visez un point lointain, inclinez l'iPhone d'environ 10° : le gyroscope mesure la focale réelle. À faire une fois par objectif.</div></div>${I.chev}</button>
        <button class="row" data-a="t-cal"><div class="main"><div class="t" style="color:var(--accent)">Affiner sur un drapeau dont je connais la distance</div><div class="s">Encadrez un drapeau mesuré au GPS ou au laser : la précision se cumule avec l'étalonnage automatique.</div></div>${I.chev}</button>
        ${Object.values(ts.cal || {}).some((a) => a.length) ? '<button class="row" data-a="t-cal-reset"><div class="main"><div class="t" style="color:var(--red)">Effacer l\'étalonnage</div></div></button>' : ''}</div>
      <p class="foot">Pourquoi ça marche au fond : un drapeau mesure environ 2,03 m au-dessus du green (mât de 7 pieds, dont une dizaine de centimètres dans le trou). Plus il est loin, plus il paraît petit ; la distance se déduit de sa hauteur à l'écran et de la focale de l'objectif, avec la formule exacte (inclinaison et roulis mesurés par le gyroscope). L'erreur vient surtout de la focale : c'est pourquoi l'étalonnage compte. Avec le téléobjectif et un drapeau cadré à l'écran (×8 ou plus), comptez ± 1 à 3 % de la distance. Autre drapeau (practice, mât de 8 pieds) : changez la hauteur ci-dessus.</p>`;
  } else {
    body = `<div class="m-gps-card card"><div id="m-map"></div>
        <div class="m-gps-read"><b id="m-gd">—</b><span id="m-gs">${M.flag ? 'Recherche du GPS…' : 'Touchez le green sur la carte'}</span></div>
        <div class="m-q" id="m-q"></div>
        ${M.marking ? `<div class="m-marking"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5" class="bg"/><circle cx="18" cy="18" r="15.5" class="fg" id="m-ring" stroke-dasharray="0 100"/></svg><span>Ne bougez plus…</span></div>` : ''}</div>
      <div class="btns two"><button class="btn tinted" data-a="m-flag">${I.flag}${M.marking ? 'Marquage…' : 'Je suis au drapeau'}</button><button class="btn" data-a="m-save" ${M.flag && M.me ? '' : 'disabled'}>Enregistrer</button></div>
      <p class="foot">Deux façons de placer le drapeau : <b>touchez-le sur la carte satellite</b>, ou allez dessus et touchez « Je suis au drapeau » (10 secondes immobile, moyenne de toutes les positions). Votre position est ensuite lissée en continu pour une distance stable.</p>`;
  }
  const log = s.log.slice(0, 12);
  return header('Mesure', 'Du putt au drapeau du fond') + seg + body
    + (log.length ? `<h2 class="sec">Mes mesures <button data-a="m-clear">Tout effacer</button></h2><div class="group">${log.map((x) => `<div class="row"><div class="ic">${x.m === 'gps' ? I.pin : I.target}</div><div class="main" data-a="m-edit" data-t="${x.t}" style="cursor:pointer"><div class="t">${fmtM(x.d)}${x.note ? ` <span class="muted" style="font-weight:400">· ${esc(x.note)}</span>` : ''}</div><div class="s">${x.m === 'gps' ? 'GPS' : x.m === 'tele' ? 'Télémètre' : 'Visée'} · ${new Date(x.t).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</div></div><button class="del" data-a="m-del" data-t="${x.t}" aria-label="Supprimer">${I.trash}</button></div>`).join('')}</div>` : '')
    + `<button class="pro-banner" data-a="tab" data-t="train" style="margin-top:20px"><div class="ic" style="background:#0d6b45;color:#fff;width:40px;height:40px;border-radius:10px;display:grid;place-items:center">${I.train}</div><div class="main"><div class="t">Journal d'entraînement</div><div class="s">Vos séances de practice et de putting</div></div>${I.chev}</button>`;
}

/* ================= Visée : trigonométrie ================= */
function onBeta(e) {
  if (e.beta == null) return;
  // axe de la caméra : angle sous l'horizon = asin(cos β · cos γ) ; vaut 90 - β quand l'iPhone n'est pas penché sur le côté
  const t = Math.asin(Math.max(-1, Math.min(1, Math.cos(e.beta * RAD) * Math.cos((e.gamma || 0) * RAD)))) / RAD;
  M.betaBuf.push({ t, at: performance.now() });
  const lim = performance.now() - 900; while (M.betaBuf.length && M.betaBuf[0].at < lim) M.betaBuf.shift();
}
async function openVise(calib = null) {
  if (!(await askMotion())) return toast('Autorisez « Mouvement et orientation » pour viser');
  M.frozen = null; M.betaBuf = []; M.calib = calib; M.caps = []; M.hold = 0; M.still = 0;
  const o = $('#mesure'); o.classList.add('on');
  o.innerHTML = `<video id="m-video" playsinline muted autoplay></video>
    <div class="m-mast"><i class="pole"></i><i class="flag"></i><i class="base"></i><i class="ring"></i></div>
    <div class="m-read"><b id="m-d">—</b><span id="m-p"></span></div>
    <div class="m-hint">${calib ? `Croix au pied d'un objet situé à exactement ${String(calib).replace('.', ',')} m, puis touchez l'écran` : 'Croix au pied du mât et ne bougez plus : la mesure s\'enregistre. Visez ensuite le drapeau suivant.'}</div>
    <div class="m-level" id="m-level"><i></i></div><div class="m-stab" id="m-stab"></div>
    <div class="m-caps" id="m-caps"></div><button class="vs-close" data-a="m-close">Fermer</button>`;
  try { M.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); $('#m-video').srcObject = M.stream; } catch { /* la visée marche aussi sans image */ }
  window.addEventListener('deviceorientation', onBeta, true);
  o.onclick = (e) => { if (!e.target.closest('button')) tapVise(); };
  loopVise();
}
function tiltDeg() { // moyenne robuste des 0,9 dernière seconde (médiane ± 0,6°)
  const a = M.betaBuf.map((x) => x.t); if (!a.length) return null;
  const med = [...a].sort((x, y) => x - y)[a.length >> 1], k = a.filter((x) => Math.abs(x - med) < 0.6);
  return k.reduce((s, x) => s + x, 0) / k.length;
}
function tiltSD() { const a = M.betaBuf.map((x) => x.t); if (a.length < 5) return 9; const m = a.reduce((s, x) => s + x, 0) / a.length; return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length); }
const precisionOf = (t) => (eyeH() * 0.15 * RAD) / Math.sin(Math.max(1, t + bias()) * RAD) ** 2 + (mset().fit?.err || 0); // capteur ± 0,15° + écart de l'étalonnage
function loopVise() {
  M.raf = requestAnimationFrame(loopVise);
  const t = M.frozen ?? tiltDeg(), dEl = $('#m-d'), pEl = $('#m-p');
  if (!dEl) return;
  if (t == null) { dEl.textContent = '…'; pEl.textContent = 'Inclinez l\'iPhone'; return; }
  $('#m-level i').style.transform = `translateY(${Math.max(-60, Math.min(60, t * 3))}px)`;
  if (M.calib) { dEl.textContent = `${String(M.calib).replace('.', ',')} m`; pEl.textContent = tiltSD() < 0.15 ? 'stable : touchez pour enregistrer ce point' : 'Stabilisez l\'iPhone sur la cible'; return; }
  if (t < 1) { dEl.textContent = '> 50 m'; pEl.textContent = 'Croix plus bas, au pied du mât'; return; }
  if (t > 80) { dEl.textContent = '—'; pEl.textContent = 'Tenez l\'iPhone droit, à hauteur des yeux'; return; }
  const d = distOf(t), pr = precisionOf(t), sd = tiltSD();
  dEl.textContent = fmtM(d);
  const st = $('#m-stab'); if (st) { const k = Math.max(0, Math.min(1, 1 - (sd - 0.08) / 0.6)); st.style.setProperty('--k', k); st.classList.toggle('ok', sd < 0.15); }
  const now = performance.now(), held = M.caps[M.caps.length - 1];
  if (held && now < M.hold) { dEl.textContent = fmtM(held.d); pEl.textContent = `✓ Drapeau ${M.caps.length} enregistré · visez le suivant`; return; }
  pEl.textContent = sd < 0.15 ? `± ${pr < 1 ? Math.round(pr * 100) + ' cm' : fmtM(pr)} · ne bougez plus…` : 'Stabilisez l\'iPhone sur le pied du mât';
  // capture automatique : 1,2 s immobile sur une cible qui n'a pas déjà été mesurée (écart d'angle > 0,5°)
  const known = M.caps.some((c) => Math.abs(c.t - t) < 0.5);
  if (sd < 0.15 && !known) { M.still ||= now; if (now - M.still > 1200) capture(t); } else if (sd >= 0.15) M.still = 0;
}
function capture(t) {
  const d = distOf(t);
  M.caps.push({ t, d }); M.hold = performance.now() + 1500; M.still = 0;
  logMeasure(d, 'vise'); if (navigator.vibrate) navigator.vibrate(40);
  const box = $('#m-caps'); if (!box) return;
  box.innerHTML = M.caps.map((c, i) => `<span><i>${i + 1}</i>${fmtM(c.d)}</span>`).join('')
    + (M.caps.length > 1 ? `<span class="gap">écart ${fmtM(Math.abs(M.caps[M.caps.length - 1].d - M.caps[M.caps.length - 2].d))}</span>` : '')
    + '<button data-a="m-caps-clear">Effacer</button>';
}
function tapVise() {
  const t = tiltDeg(); if (t == null) return;
  if (M.calib) {
    if (t < 0.5) return toast('Croix au pied de l\'objet');
    const s = mset(); (s.cal ||= []).push({ d: M.calib, t: Math.round(t * 1000) / 1000, at: Date.now() }); fitCal(); save();
    toast(`Point ${s.cal.length} enregistré`); return closeVise();
  }
  if (t < 1 || t > 80) return;
  capture(t); // toucher l'écran enregistre aussi le drapeau visé, même s'il est proche d'un autre
}
function closeVise() {
  cancelAnimationFrame(M.raf); window.removeEventListener('deviceorientation', onBeta, true);
  M.stream?.getTracks().forEach((x) => x.stop()); M.stream = null; $('#mesure').classList.remove('on'); render();
}

/* ================= GPS de précision ================= */
// 1. Lissage : moyenne des positions des 8 dernières secondes, pondérée par 1/précision² et par la fraîcheur.
function pushFix() {
  if (!S.pos) return;
  const now = Date.now(), last = M.fix[M.fix.length - 1];
  if (last && last.lat === S.pos.lat && last.lon === S.pos.lon) { last.t = now; } else M.fix.push({ ...S.pos, t: now });
  const moving = (S.pos.speed || 0) > 0.7, win = moving ? 2500 : 8000;
  M.fix = M.fix.filter((f) => now - f.t < win);
  let W = 0, la = 0, lo = 0;
  for (const f of M.fix) { const w = (1 / Math.max(2, f.acc || 10) ** 2) * (1 - (now - f.t) / (win * 1.2)); W += w; la += f.lat * w; lo += f.lon * w; }
  const acc = Math.max(1, Math.min(...M.fix.map((f) => f.acc || 10)) / Math.sqrt(Math.min(M.fix.length, 6)));
  M.me = W ? { lat: la / W, lon: lo / W, acc } : null;
}
// 2. Marquage du drapeau : 10 s de positions, rejet des valeurs aberrantes, moyenne pondérée.
function markFlag() {
  if (!S.pos) return toast('GPS pas encore disponible, patientez');
  M.marking = true; M.markT0 = Date.now(); M.markBuf = []; render();
  const id = setInterval(() => {
    if (S.pos) M.markBuf.push({ ...S.pos });
    const k = Math.min(1, (Date.now() - M.markT0) / 10000), ring = $('#m-ring');
    if (ring) ring.setAttribute('stroke-dasharray', `${k * 97.4} 100`);
    if (k < 1) return;
    clearInterval(id); M.marking = false;
    const b = M.markBuf.length ? M.markBuf : [S.pos];
    const c0 = { lat: b.reduce((a, p) => a + p.lat, 0) / b.length, lon: b.reduce((a, p) => a + p.lon, 0) / b.length };
    const d = b.map((p) => dist(p, c0)), sd = Math.sqrt(d.reduce((a, x) => a + x * x, 0) / d.length) || 0;
    const keep = b.filter((p, i) => d[i] <= Math.max(3, 2 * sd));
    const w = keep.map((p) => 1 / Math.max(2, p.acc || 10) ** 2), W = w.reduce((a, x) => a + x, 0);
    M.flag = { lat: keep.reduce((a, p, i) => a + p.lat * w[i], 0) / W, lon: keep.reduce((a, p, i) => a + p.lon * w[i], 0) / W,
      acc: Math.max(1, Math.min(...keep.map((p) => p.acc || 10)) / Math.sqrt(keep.length)) };
    M.flagSrc = 'gps'; if (navigator.vibrate) navigator.vibrate([40, 60, 40]);
    toast(`Drapeau marqué (± ${Math.round(M.flag.acc)} m) : rejoignez votre balle`); render();
  }, 400);
}
const SAT2 = { version: 8, sources: { sat: { type: 'raster', tileSize: 256, maxzoom: 19, attribution: '© Esri, Maxar',
  tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'] } }, layers: [{ id: 'sat', type: 'raster', source: 'sat' }] };
function circleF(c, r, n = 48) { const pts = []; for (let i = 0; i <= n; i++) pts.push(LL(dest(c, (i * 360) / n, r))); return { type: 'Feature', properties: { r }, geometry: { type: 'LineString', coordinates: pts } }; }
function afterMesure() {
  if (M.map) { M.map.remove(); M.map = null; M.mk = {}; }
  if (M.mode !== 'gps' || !$('#m-map') || typeof maplibregl === 'undefined') return;
  const c = M.flag || M.me || S.pos || HOME;
  const map = (M.map = new maplibregl.Map({ container: 'm-map', style: SAT2, center: LL(c), zoom: 18, attributionControl: false, dragRotate: false, pitchWithRotate: false, maxZoom: 21, fadeDuration: 0 }));
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
  const setup = () => {
    if (map._ready) return; map._ready = true;
    map.addSource('rings', { type: 'geojson', data: fc([]) });
    map.addLayer({ id: 'rings', type: 'line', source: 'rings', paint: { 'line-color': '#ffffff', 'line-opacity': 0.55, 'line-width': 1.5, 'line-dasharray': [2, 2] } });
    map.addSource('acc', { type: 'geojson', data: fc([]) });
    map.addLayer({ id: 'acc', type: 'line', source: 'acc', paint: { 'line-color': '#4aa3ff', 'line-width': 2, 'line-opacity': 0.8 } });
    map.addSource('line', { type: 'geojson', data: fc([]) });
    map.addLayer({ id: 'line', type: 'line', source: 'line', paint: { 'line-color': '#ffd23f', 'line-width': 3 }, layout: { 'line-cap': 'round' } });
    M.mk.flag = new maplibregl.Marker({ element: el('mk-pin', I.flag), draggable: true }).setLngLat(LL(c)).addTo(map);
    M.mk.flag.on('dragend', () => { const l = M.mk.flag.getLngLat(); M.flag = { lat: l.lat, lon: l.lng, acc: 1 }; M.flagSrc = 'map'; tickGPS(); });
    M.mk.me = new maplibregl.Marker({ element: el('mk-me') }).setLngLat(LL(c)).addTo(map);
    map.on('click', (e) => { M.flag = { lat: e.lngLat.lat, lon: e.lngLat.lng, acc: 1 }; M.flagSrc = 'map'; if (navigator.vibrate) navigator.vibrate(30); tickGPS(true); });
    tickGPS(true);
  };
  const wait = () => (map.isStyleLoaded() ? setup() : setTimeout(wait, 60)); map.on('load', setup); wait();
}
function tickGPS(fit = false) {
  pushFix();
  if (S.tab !== 'mesure' || M.mode !== 'gps' || !M.map?._ready) return;
  const me = M.me, f = M.flag, gd = $('#m-gd'), gs = $('#m-gs'), q = $('#m-q');
  const sb = $('[data-a=m-save]'); if (sb) sb.disabled = !(f && me);
  M.mk.flag.getElement().style.display = f ? '' : 'none';
  M.mk.me.getElement().style.display = me ? '' : 'none';
  if (f) M.mk.flag.setLngLat(LL(f));
  if (me) M.mk.me.setLngLat(LL(me));
  M.map.getSource('rings').setData(fc(f ? [5, 10, 20, 30, 50].map((r) => circleF(f, r)) : []));
  M.map.getSource('acc').setData(fc(me ? [circleF(me, me.acc)] : []));
  M.map.getSource('line').setData(fc(f && me ? [lineF([me, f])] : []));
  if (q) { const a = me?.acc ?? 99, lvl = a <= 3 ? 4 : a <= 5 ? 3 : a <= 8 ? 2 : 1;
    q.innerHTML = `<span class="bars">${[1, 2, 3, 4].map((i) => `<i class="${i <= lvl ? 'on' : ''}" style="height:${4 + i * 3}px"></i>`).join('')}</span>${me ? `± ${Math.round(a)} m` : 'GPS…'}`; }
  if (f && me) {
    const d = dist(me, f), target = d;
    M.shown = M.shown == null ? target : M.shown + (target - M.shown) * 0.35; // le chiffre glisse doucement
    gd.textContent = fmtM(M.shown);
    const zone = d <= 5 ? 'Zone de putt' : d <= 10 ? 'Zone de chip' : d <= 30 ? 'Petite approche' : d <= 80 ? 'Approche' : 'Plein coup';
    gs.textContent = `${zone} · ± ${Math.round(Math.hypot(me.acc, f.acc || 1))} m`;
    if (fit) { const b = new maplibregl.LngLatBounds(LL(me), LL(me)).extend(LL(f)); M.map.fitBounds(b, { padding: { top: 150, bottom: 50, left: 50, right: 50 }, maxZoom: 19.5, duration: 0 }); }
  } else if (f) { gd.textContent = '—'; gs.textContent = 'Recherche de votre position…'; if (fit) M.map.jumpTo({ center: LL(f), offset: [0, 50] }); }
  else { gd.textContent = '—'; gs.textContent = 'Touchez le green sur la carte'; if (fit && me) M.map.jumpTo({ center: LL(me), zoom: 18.5 }); }
}
setInterval(() => tickGPS(false), 700);

/* ================= Historiques ================= */
function clearHistory(kind) {
  const labels = { mesures: 'toutes vos mesures', rounds: 'toutes vos parties', sessions: 'toutes vos séances', swings: 'toutes vos vidéos de swing' };
  if (!confirm(`Effacer ${labels[kind]} ? C'est définitif.`)) return;
  if (kind === 'mesures') mset().log = [];
  if (kind === 'rounds') db.rounds = [];
  if (kind === 'sessions') db.sessions = [];
  if (kind === 'swings') { vAll().then((all) => Promise.all(all.map((x) => vDel(x.id)))).then(loadSwings); }
  save(); closeSheet(); render(); toast('Historique effacé');
}

/* ================= Actions ================= */
Object.assign(A, {
  'm-mode': (b) => { M.mode = b.dataset.v; render(); },
  'm-vise': () => openVise(),
  'm-close': closeVise,
  'm-caps-clear': () => { M.caps = []; M.hold = 0; const b = $('#m-caps'); if (b) b.innerHTML = ''; },
  'm-flag': () => { if (!M.marking) markFlag(); },
  'm-save': () => { if (!M.flag || !M.me) return toast('Il faut le drapeau et votre position'); logMeasure(dist(M.me, M.flag), 'gps'); render(); toast('Distance enregistrée'); },
  'm-edit': (b) => {
    const x = mset().log.find((y) => String(y.t) === b.dataset.t); if (!x) return;
    openSheet(sheetHead('Modifier la mesure', `data-a="m-edit-save" data-t="${x.t}">Enregistrer`, 'Annuler')
      + `<div class="group plain"><div class="field"><label>Distance (m)</label><input id="me-d" type="text" inputmode="decimal" value="${String(x.d).replace('.', ',')}"></div>
         <div class="field"><label>Note</label><input id="me-n" value="${esc(x.note || '')}" placeholder="Ex. : green du 3, en montée"></div></div>
       <div class="btns"><button class="btn danger" data-a="m-del" data-t="${x.t}">Supprimer la mesure</button></div>`);
  },
  'm-edit-save': (b) => {
    const x = mset().log.find((y) => String(y.t) === b.dataset.t); if (!x) return;
    const d = parseFloat($('#me-d').value.replace(',', '.')); if (d > 0) x.d = Math.round(d * 10) / 10;
    x.note = $('#me-n').value.trim(); save(); closeSheet(); render(); toast('Mesure modifiée');
  },
  'm-del': (b) => { const s = mset(); s.log = s.log.filter((x) => String(x.t) !== b.dataset.t); save(); closeSheet(); render(); },
  'm-clear': () => clearHistory('mesures'),
  'clear-hist': (b) => clearHistory(b.dataset.k),
  'm-cal-del': (b) => { const s = mset(); s.cal.splice(+b.dataset.i, 1); fitCal(); save(); render(); },
  'm-cal-reset': () => { if (!confirm('Effacer tous les points d\'étalonnage ?')) return; const s = mset(); s.cal = []; delete s.fit; delete s.eyeH; save(); render(); },
  'm-calib': () => {
    const n = (mset().cal || []).length, sug = [2, 5, 10, 15][n] || 8;
    const v = prompt(`Distance exacte entre vos pieds et la balle visée, en mètres (par exemple ${sug}) :`, String(sug));
    const d = parseFloat(String(v || '').replace(',', '.')); if (!(d > 0.5 && d < 40)) return;
    openVise(d);
  },
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'm-height') { const v = +e.target.value; if (v > 100 && v < 230) { mset().height = v; save(); render(); } }
});
