/* Mon Golf — Télémètre longue distance (20 à 250 m), comme un télémètre laser mais avec l'appareil photo.
   Principe (télémètre « stadimétrique ») : un drapeau a une hauteur connue (2,13 m en général).
   Plus il est loin, plus il paraît petit : distance = hauteur réelle × focale (en pixels) ÷ hauteur à l'écran (en pixels).
   Ça marche même si le green est plus haut ou plus bas que vous, contrairement à la Visée par inclinaison.
   En plus : l'inclinaison de l'iPhone donne le dénivelé du drapeau, et donc la distance « jouée ». */
'use strict';
const T = { on: false, zoom: 1, top: 0.42, bot: 0.58, raf: 0, stream: null, track: null, opt: 1, calib: null, caps: [], beta: [], pinch: null };
const tset = () => { const s = mset(); s.tele ||= { flagH: 2.13, k: 1 }; return s.tele; };
function tFocal() { // focale en pixels à l'écran, pour la caméra principale (~67° sur le grand côté), zoom compris
  const v = $('#t-video'); if (!v) return 1000;
  const ew = v.clientWidth, eh = v.clientHeight, vw = v.videoWidth || 1080, vh = v.videoHeight || 1920, sc = Math.max(ew / vw, eh / vh);
  return ((Math.max(vw, vh) * sc) / 2 / Math.tan((67 * RAD) / 2)) * T.zoom * T.opt;
}
function tTilt() { const a = T.beta.map((x) => x.t); if (!a.length) return null; const m = [...a].sort((x, y) => x - y)[a.length >> 1]; const k = a.filter((x) => Math.abs(x - m) < 0.6); return k.reduce((s, x) => s + x, 0) / k.length; }
function tOnBeta(e) {
  if (e.beta == null) return;
  const t = Math.asin(Math.max(-1, Math.min(1, Math.cos(e.beta * RAD) * Math.cos((e.gamma || 0) * RAD)))) / RAD; // angle de visée sous l'horizon
  T.beta.push({ t, at: performance.now() }); const lim = performance.now() - 700; while (T.beta.length && T.beta[0].at < lim) T.beta.shift();
}
/* Lecture : distance, précision, dénivelé, distance jouée */
function tRead() {
  const o = $('#mesure'), H = o.clientHeight, f = tFocal(), s = tset();
  const gap = Math.abs(T.bot - T.top) * H; if (gap < 4) return null;
  const d = ((s.flagH * f) / gap) * s.k, pm = d / gap; // ± 1 pixel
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
  const o = $('#mesure'), H = o.clientHeight;
  $('#t-top').style.top = T.top * H + 'px'; $('#t-bot').style.top = T.bot * H + 'px';
  $('#t-band').style.top = Math.min(T.top, T.bot) * H + 'px'; $('#t-band').style.height = Math.abs(T.bot - T.top) * H + 'px';
  const r = tRead(), dEl = $('#t-d'), pEl = $('#t-p');
  if (T.calib) { dEl.textContent = `${String(T.calib).replace('.', ',')} m`; pEl.textContent = 'Encadrez ce drapeau, puis touchez « Valider »'; return; }
  if (!r) { dEl.textContent = '—'; pEl.textContent = 'Écartez les deux lignes'; return; }
  dEl.textContent = Math.round(r.d) + ' m';
  pEl.innerHTML = `± ${Math.max(1, Math.round(r.pm))} m${r.dz != null && Math.abs(r.dz) >= 0.8 ? ` · dénivelé ${fmtZ(r.dz)} · <em class="t-plays">joue comme ${Math.round(r.plays)} m</em>` : ''}`;
}
function tZoom(z) {
  z = Math.max(1, Math.min(15, z)); T.zoom = z; $('#t-video').style.transform = `scale(${z})`;
  $$('#t-zoom button').forEach((b) => b.classList.toggle('on', Math.abs(+b.dataset.z - z) < 0.01)); $('#t-zl').textContent = `×${(z * T.opt).toFixed(z * T.opt < 10 ? 1 : 0).replace('.', ',')}`; tPlace();
}
async function openTele(calib = null) {
  await askMotion();
  T.calib = calib; T.caps = []; T.beta = []; T.top = 0.42; T.bot = 0.58; T.opt = 1;
  const o = $('#mesure'); o.classList.add('on');
  o.innerHTML = `<video id="t-video" playsinline muted autoplay></video>
    <div class="t-band" id="t-band"></div>
    <div class="t-line" id="t-top"><span>Haut du drapeau</span><i></i></div><div class="t-line bot" id="t-bot"><span>Pied du mât</span><i></i></div>
    <div class="t-cross"></div>
    <div class="m-read"><b id="t-d">—</b><span id="t-p"></span></div>
    <div class="t-zoom" id="t-zoom"><span id="t-zl">×1</span>${[1, 2, 4, 8, 12].map((z) => `<button data-a="t-z" data-z="${z}">×${z}</button>`).join('')}</div>
    <div class="t-nudge"><button data-a="t-n" data-l="top" data-d="-1">▲</button><button data-a="t-n" data-l="top" data-d="1">▼</button><em>haut</em><button data-a="t-n" data-l="bot" data-d="-1">▲</button><button data-a="t-n" data-l="bot" data-d="1">▼</button><em>bas</em></div>
    <div class="m-caps" id="t-caps"></div>
    <div class="t-act">${calib ? '<button class="t-go" data-a="t-cal-ok">Valider l\'étalonnage</button>' : '<button class="t-go" data-a="t-cap">Enregistrer</button>'}<button class="t-x" data-a="t-close">Fermer</button></div>
    <div class="m-hint t-hint">Pincez pour zoomer sur le drapeau. Ligne du haut sur le <b>haut du drapeau</b>, ligne du bas au <b>pied du mât</b>.</div>`;
  try {
    T.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 3840 }, height: { ideal: 2160 } }, audio: false });
    $('#t-video').srcObject = T.stream; T.track = T.stream.getVideoTracks()[0];
    const cap = T.track.getCapabilities ? T.track.getCapabilities() : {};
    if (cap.zoom && cap.zoom.max >= 2) { const z = Math.min(cap.zoom.max, 3); await T.track.applyConstraints({ advanced: [{ zoom: z }] }); T.opt = (T.track.getSettings().zoom || 1); }
  } catch { toast('Caméra non autorisée'); }
  window.addEventListener('deviceorientation', tOnBeta, true);
  $('#t-video').onloadedmetadata = () => tPlace();
  tZoom(1);
  const loop = () => { T.raf = requestAnimationFrame(loop); if (T.beta.length) tPlace(); }; loop();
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
document.addEventListener('touchstart', (e) => { if (!$('#t-video') || e.touches.length !== 2) return; const [a, b] = e.touches; T.pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: T.zoom }; }, { passive: true });
document.addEventListener('touchmove', (e) => { if (!T.pinch || e.touches.length !== 2) return; const [a, b] = e.touches; tZoom(T.pinch.z * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / T.pinch.d); }, { passive: true });
document.addEventListener('touchend', (e) => { if (e.touches.length < 2) T.pinch = null; }, { passive: true });

Object.assign(A, {
  't-open': () => openTele(),
  't-close': closeTele,
  't-z': (b) => tZoom(+b.dataset.z),
  't-n': (b) => { const H = $('#mesure').clientHeight, k = (+b.dataset.d) / H; if (b.dataset.l === 'top') T.top += k; else T.bot += k; tPlace(); },
  't-cap': () => {
    const r = tRead(); if (!r) return toast('Encadrez le drapeau avec les deux lignes');
    T.caps.push(r); logMeasure(r.d, 'tele'); const last = mset().log[0]; if (r.dz != null && Math.abs(r.dz) >= 0.8) { last.note = `dénivelé ${fmtZ(r.dz)}, joue comme ${Math.round(r.plays)} m`; save(); }
    if (navigator.vibrate) navigator.vibrate(40);
    $('#t-caps').innerHTML = T.caps.map((c, i) => `<span><i>${i + 1}</i>${Math.round(c.d)} m</span>`).join('');
    toast(`Drapeau ${T.caps.length} : ${Math.round(r.d)} m`);
  },
  't-cal': () => {
    const v = prompt('Distance exacte d\'un drapeau que vous voyez, en mètres (mesurée avec la Visée, le GPS ou en comptant vos pas) :', '20');
    if (v == null) return; const d = parseFloat(v.replace(',', '.')); if (!(d > 3 && d < 300)) return toast('Distance non valable');
    openTele(d);
  },
  't-cal-ok': () => {
    const s = tset(), k0 = s.k; s.k = 1; const r = tRead(); s.k = k0;
    if (!r) return toast('Encadrez le drapeau avec les deux lignes');
    s.k = Math.round((T.calib / r.d) * 1000) / 1000; s.calAt = Date.now(); save(); toast(`Télémètre étalonné (correction ×${String(s.k).replace('.', ',')})`); closeTele();
  },
  't-cal-reset': () => { const s = tset(); s.k = 1; delete s.calAt; save(); render(); toast('Étalonnage effacé'); },
});
document.addEventListener('change', (e) => {
  if (e.target.id === 't-flagh') { const v = parseFloat(e.target.value.replace(',', '.')); if (v > 0.8 && v < 3.5) { tset().flagH = v; save(); render(); } }
});
