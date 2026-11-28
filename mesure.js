/* Mon Golf — Mesure de courtes distances (putting, chipping) avec les capteurs de l'iPhone.
   1. Visée : hauteur de l'œil + inclinaison du téléphone (gyroscope) → distance = h / tan(angle).
   2. Pas : l'accéléromètre compte les pas entre la balle et le trou.
   3. GPS moyenné : on marque le drapeau, puis on mesure depuis la balle. */
'use strict';

const M = { mode: 'vise', beta: null, betaBuf: [], frozen: null, raf: 0, stream: null,
  steps: 0, walking: false, accBuf: [], lastStep: 0, flag: null, gpsBuf: [], marking: false, live: null };
const mset = () => (db.settings.mesure ||= { height: 175, eyeK: 0.936, stride: 0.75, log: [] });
const eyeH = () => { const s = mset(); return s.eyeH || (s.height / 100) * s.eyeK; };
const fmtM = (m) => (m < 10 ? m.toFixed(1).replace('.', ',') : Math.round(m)) + ' m';
const paces = (m) => Math.max(1, Math.round(m / mset().stride));

async function askMotion(kind) { // une seule demande, pendant le geste de l'utilisateur (exigence iOS)
  try {
    const E = kind === 'motion' ? window.DeviceMotionEvent : window.DeviceOrientationEvent;
    if (E && typeof E.requestPermission === 'function') return (await E.requestPermission()) === 'granted';
    return true;
  } catch { return false; }
}

function vMesure() {
  const s = mset();
  const seg = `<div class="seg" style="margin-bottom:14px">${[['vise', 'Visée'], ['pas', 'Pas'], ['gps', 'GPS']].map(([k, l]) => `<button data-a="m-mode" data-v="${k}" class="${M.mode === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  let body = '';
  if (M.mode === 'vise') {
    body = `<div class="m-hero"><div class="m-big" id="m-last">${s.log[0] ? fmtM(s.log[0].d) : '—'}</div><div class="m-sub">${s.log[0] ? `dernière mesure · ≈ ${paces(s.log[0].d)} pas` : 'Idéal de 1 à 30 m : putts et approches'}</div></div>
      <div class="btns"><button class="btn" data-a="m-vise">${I.target}Viser le drapeau</button></div>
      <div class="card pad mt m-how"><b>Comment faire</b><ol>
        <li>Tenez-vous à la balle, l'iPhone <b>à hauteur des yeux</b>, bien droit.</li>
        <li>Inclinez-le pour placer la <b>croix sur le pied du drapeau</b> (ou le bord du trou).</li>
        <li>Touchez l'écran pour figer la mesure.</li></ol></div>
      <div class="gh">Réglage</div><div class="group plain">
        <div class="field"><label>Ma taille</label><input type="number" inputmode="numeric" id="m-height" value="${s.height}" min="120" max="220" style="max-width:90px"><span class="muted">cm</span></div>
        <button class="row" data-a="m-calib"><div class="main"><div class="t" style="color:var(--accent)">Étalonner sur une distance connue</div><div class="s">Hauteur de visée : ${eyeH().toFixed(2).replace('.', ',')} m${s.eyeH ? ' (étalonnée)' : ''}</div></div>${I.chev}</button></div>`;
  } else if (M.mode === 'pas') {
    body = `<div class="m-hero"><div class="m-big" id="m-steps">${M.steps}</div><div class="m-sub" id="m-stepdist">${M.steps ? `pas · ≈ ${fmtM(M.steps * s.stride)}` : 'pas'}</div></div>
      <div class="btns"><button class="btn ${M.walking ? 'danger-fill' : ''}" data-a="m-walk">${M.walking ? 'Arrêter au trou' : 'Démarrer à la balle'}</button></div>
      <div class="card pad mt m-how"><b>Comment faire</b><ol><li>Touchez « Démarrer » à votre balle, l'iPhone en main.</li><li>Marchez normalement jusqu'au trou.</li><li>Touchez « Arrêter » : l'accéléromètre a compté vos pas.</li></ol></div>
      <div class="gh">Réglage</div><div class="group plain"><div class="field"><label>Longueur de mon pas</label><input type="number" inputmode="decimal" step="0.01" id="m-stride" value="${s.stride}" style="max-width:90px"><span class="muted">m</span></div></div>
      <p class="foot">Astuce : marchez 10 m mesurés (par exemple au practice) et divisez par le nombre de pas pour trouver votre longueur de pas.</p>`;
  } else {
    const d = M.flag && S.pos ? dist(S.pos, M.flag) : null;
    body = `<div class="m-hero"><div class="m-big" id="m-gps">${d != null ? fmtM(d) : '—'}</div><div class="m-sub" id="m-gpssub">${M.flag ? (S.pos ? `jusqu'au drapeau marqué · GPS ± ${Math.round(S.pos.acc || 0)} m` : 'Recherche du GPS…') : 'Pour les approches de 15 à 80 m'}</div></div>
      <div class="btns"><button class="btn" data-a="m-flag">${M.marking ? '<span class="spin"></span> Mesure en cours…' : M.flag ? 'Remarquer le drapeau' : 'Je suis au drapeau : le marquer'}</button></div>
      <div class="card pad mt m-how"><b>Comment faire</b><ol><li>Debout au drapeau, touchez « le marquer » et restez immobile 5 secondes.</li><li>Rejoignez votre balle : la distance se met à jour en direct.</li></ol></div>
      <p class="foot">Le GPS d'un iPhone est précis à ± 3 à 5 m : très bien pour une approche, trop juste pour un putt. Pour un putt, utilisez la visée.</p>`;
  }
  const log = s.log.slice(0, 6);
  return header('Mesure', 'Putting · chipping') + seg + body
    + (log.length ? `<h2 class="sec">Mes mesures</h2><div class="group">${log.map((x) => `<div class="row"><div class="ic">${I.target}</div><div class="main"><div class="t">${fmtM(x.d)} <span class="muted" style="font-weight:400">· ≈ ${paces(x.d)} pas</span></div><div class="s">${{ vise: 'Visée', pas: 'Pas', gps: 'GPS' }[x.m]} · ${new Date(x.t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</div></div></div>`).join('')}</div>` : '')
    + `<button class="pro-banner" data-a="tab" data-t="journal" style="margin-top:20px"><div class="ic" style="background:#0d6b45;color:#fff;width:40px;height:40px;border-radius:10px;display:grid;place-items:center">${I.train}</div><div class="main"><div class="t">Journal d'entraînement</div><div class="s">Vos séances de practice et de putting</div></div>${I.chev}</button>`;
}
function logMeasure(d, m) { const s = mset(); s.log.unshift({ d: Math.round(d * 10) / 10, m, t: Date.now() }); s.log = s.log.slice(0, 30); save(); }

/* ---------- 1. Visée : trigonométrie ---------- */
function onBeta(e) { if (e.beta == null) return; M.betaBuf.push(e.beta); if (M.betaBuf.length > 12) M.betaBuf.shift(); }
async function openVise(calib = null) {
  if (!(await askMotion('orientation'))) return toast('Autorisez « Mouvement et orientation » pour viser');
  M.frozen = null; M.betaBuf = []; M.calib = calib;
  const o = $('#mesure'); o.classList.add('on');
  o.innerHTML = `<video id="m-video" playsinline muted autoplay></video><div class="m-cross"><i></i></div>
    <div class="m-read"><b id="m-d">—</b><span id="m-p"></span></div><div class="m-hint" id="m-hint">${calib ? `Visez le pied d'un objet à exactement ${calib} m` : 'Croix sur le pied du drapeau, puis touchez l\'écran'}</div>
    <div class="m-level" id="m-level"></div><button class="vs-close" data-a="m-close">Fermer</button>`;
  try { M.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); $('#m-video').srcObject = M.stream; } catch { /* la visée marche aussi sans image */ }
  window.addEventListener('deviceorientation', onBeta, true);
  o.onclick = (e) => { if (e.target.closest('button')) return; tapVise(); };
  loopVise();
}
function tiltDeg() { // angle de la visée sous l'horizon, en degrés (iPhone tenu en portrait)
  if (!M.betaBuf.length) return null;
  const b = M.betaBuf.reduce((a, x) => a + x, 0) / M.betaBuf.length;
  return 90 - b;
}
function loopVise() {
  M.raf = requestAnimationFrame(loopVise);
  const t = M.frozen ?? tiltDeg(), dEl = $('#m-d'), pEl = $('#m-p'), lv = $('#m-level');
  if (t == null) { dEl.textContent = '…'; pEl.textContent = 'Inclinez l\'iPhone'; return; }
  lv.style.transform = `translateY(${Math.max(-120, Math.min(120, -(t) * 6))}px)`;
  if (M.calib) { dEl.textContent = t > 0.5 ? `${(M.calib * Math.tan(t * RAD)).toFixed(2).replace('.', ',')} m` : '—'; pEl.textContent = 'hauteur de visée'; return; }
  if (t < 1) { dEl.textContent = '> 50 m'; pEl.textContent = 'Visez plus bas, sur le pied du drapeau'; return; }
  if (t > 80) { dEl.textContent = '—'; pEl.textContent = 'Tenez l\'iPhone droit, à hauteur des yeux'; return; }
  const d = eyeH() / Math.tan(t * RAD);
  dEl.textContent = fmtM(d); pEl.textContent = `≈ ${paces(d)} pas${M.frozen != null ? ' · figé' : ''}`;
}
function tapVise() {
  const t = tiltDeg(); if (t == null) return;
  if (M.calib) {
    if (t < 0.5) return toast('Visez le pied de l\'objet');
    mset().eyeH = Math.round(M.calib * Math.tan(t * RAD) * 1000) / 1000; save();
    toast(`Étalonné : hauteur de visée ${mset().eyeH.toFixed(2).replace('.', ',')} m`); return closeVise();
  }
  if (M.frozen != null) { M.frozen = null; return; }
  if (t < 1 || t > 80) return;
  M.frozen = t; const d = eyeH() / Math.tan(t * RAD); logMeasure(d, 'vise');
  if (navigator.vibrate) navigator.vibrate(40);
}
function closeVise() {
  cancelAnimationFrame(M.raf); window.removeEventListener('deviceorientation', onBeta, true);
  M.stream?.getTracks().forEach((x) => x.stop()); M.stream = null; $('#mesure').classList.remove('on'); render();
}

/* ---------- 2. Pas : podomètre ---------- */
function onStepMotion(e) {
  const a = e.accelerationIncludingGravity; if (!a) return;
  const g = Math.hypot(a.x || 0, a.y || 0, a.z || 0), now = Date.now();
  // filtre passe-bas puis détection des pics (un pic par pas)
  M.lp = M.lp == null ? g : M.lp * 0.8 + g * 0.2;
  M.accBuf.push(M.lp); if (M.accBuf.length > 3) M.accBuf.shift();
  if (M.accBuf.length === 3 && M.accBuf[1] > M.accBuf[0] && M.accBuf[1] >= M.accBuf[2] && M.accBuf[1] > 10.6 && now - M.lastStep > 280) {
    M.lastStep = now; M.steps++;
    const s = $('#m-steps'), d = $('#m-stepdist');
    if (s) s.textContent = M.steps; if (d) d.textContent = `pas · ≈ ${fmtM(M.steps * mset().stride)}`;
  }
}
async function toggleWalk() {
  if (M.walking) {
    window.removeEventListener('devicemotion', onStepMotion); M.walking = false;
    if (M.steps) logMeasure(M.steps * mset().stride, 'pas');
    return render();
  }
  if (!(await askMotion('motion'))) return toast('Autorisez « Mouvement et orientation »');
  M.steps = 0; M.accBuf = []; M.lp = null; M.walking = true;
  window.addEventListener('devicemotion', onStepMotion); render();
}

/* ---------- 3. GPS moyenné ---------- */
function markFlag() {
  if (!S.pos) return toast('GPS pas encore disponible');
  M.marking = true; M.gpsBuf = []; render();
  const t0 = Date.now(), id = setInterval(() => {
    if (S.pos) M.gpsBuf.push({ ...S.pos });
    if (Date.now() - t0 > 5000) {
      clearInterval(id); M.marking = false;
      const w = M.gpsBuf.map((p) => 1 / Math.max(1, p.acc || 5) ** 2), W = w.reduce((a, x) => a + x, 0) || 1;
      M.flag = { lat: M.gpsBuf.reduce((a, p, i) => a + p.lat * w[i], 0) / W, lon: M.gpsBuf.reduce((a, p, i) => a + p.lon * w[i], 0) / W };
      toast('Drapeau marqué : rejoignez votre balle'); render();
    }
  }, 500);
}
function updateMesureGPS() {
  if (S.tab !== 'mesure' || M.mode !== 'gps' || !M.flag || !S.pos) return;
  const e = $('#m-gps'), s = $('#m-gpssub'); if (!e) return;
  const d = dist(S.pos, M.flag); e.textContent = fmtM(d); s.textContent = `jusqu'au drapeau marqué · GPS ± ${Math.round(S.pos.acc || 0)} m`;
}
setInterval(updateMesureGPS, 1000);

/* ---------- Actions ---------- */
Object.assign(A, {
  'm-mode': (b) => { if (M.walking) toggleWalk(); M.mode = b.dataset.v; render(); },
  'm-vise': () => openVise(),
  'm-close': closeVise,
  'm-walk': toggleWalk,
  'm-flag': () => { if (!M.marking) markFlag(); },
  'm-calib': () => {
    const v = prompt('Distance exacte entre vous et l\'objet visé (en mètres), par exemple 5 :', '5');
    const d = parseFloat(String(v || '').replace(',', '.')); if (!(d > 0.5 && d < 40)) return;
    openVise(d);
  },
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'm-height') { const v = +e.target.value; if (v > 100 && v < 230) { mset().height = v; delete mset().eyeH; save(); render(); } }
  if (e.target.id === 'm-stride') { const v = parseFloat(String(e.target.value).replace(',', '.')); if (v > 0.3 && v < 1.5) { mset().stride = v; save(); render(); } }
});
