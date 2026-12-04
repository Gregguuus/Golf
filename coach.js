/* Mon Golf — Coach de swing automatique, en série.
   Boucle : compte à rebours → la caméra filme → l'appli voit le swing passer et coupe toute seule → elle analyse → swing suivant.
   Analyse : détection du corps (MediaPipe Pose, Google, licence Apache 2.0) image par image, directement dans l'iPhone.
   Mesures (iPhone posé face à vous, corps entier dans l'image) :
   - tempo montée / descente (référence : environ 3 pour 1 chez les pros, « Tour Tempo », John Novosel) ;
   - hauteur des mains en haut de la montée (consigne du programme : épaules au plus, pas au-dessus de la tête) ;
   - tête stable, hanches qui ne glissent pas, pieds joints ;
   - finish : poitrine face à la cible et équilibre tenu. */
'use strict';
const C = { on: false, state: '', stream: null, rec: null, chunks: [], t0: 0, motion: [], swingT0: 0, swingT1: 0, raf: 0, timer: null, wait: 5, lm: null, fps: 0, n: 0, cancel: false };
const cset = () => { const s = (db.settings.coach ||= { wait: 5, pause: 10 }); return s; };

/* ---------- Détection du corps ---------- */
async function poseModel() {
  if (C.lm) return C.lm;
  const v = await import('./lib/mp/vision_bundle.mjs');
  const files = await v.FilesetResolver.forVisionTasks(new URL('lib/mp/wasm', location.href).href);
  const mk = (delegate) => v.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: new URL('lib/mp/pose_landmarker_lite.task', location.href).href, delegate }, runningMode: 'VIDEO', numPoses: 1 });
  try { C.lm = await mk('GPU'); } catch { C.lm = await mk('CPU'); }
  return C.lm;
}

/* ---------- Écran du coach ---------- */
function coachUI(html) {
  let o = $('#coach'); if (!o) { o = document.createElement('section'); o.id = 'coach'; o.className = 'coach'; document.body.appendChild(o); }
  o.classList.add('on'); o.innerHTML = html;
}
function coachClose() {
  C.on = false; C.cancel = true; clearInterval(C.timer); cancelAnimationFrame(C.raf);
  try { C.rec && C.rec.state !== 'inactive' && C.rec.stop(); } catch {}
  C.stream?.getTracks().forEach((t) => t.stop()); C.stream = null;
  const o = $('#coach'); if (o) o.classList.remove('on');
  loadSwings(); if (S.tab === 'swing') render();
}
function beepC(f = 880, d = .15) { try { const A = (C.ac ||= new (window.AudioContext || window.webkitAudioContext)()); const o = A.createOscillator(), g = A.createGain(); o.frequency.value = f; o.connect(g); g.connect(A.destination); const t = A.currentTime; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.35, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.start(t); o.stop(t + d + .05); } catch {} }

async function coachStart() {
  C.on = true; C.cancel = false; C.n = 0; C.series = [];
  try { (C.ac ||= new (window.AudioContext || window.webkitAudioContext)()).resume(); } catch {} // débloque le son pendant le toucher (iPhone)
  poseModel().catch(() => {}); // le modèle se charge pendant le premier compte à rebours
  coachLoop();
}
async function camHigh() {
  const tries = [240, 120, 60].map((fps) => ({ video: { facingMode: 'environment', frameRate: { min: fps, ideal: fps }, height: { ideal: fps > 60 ? 720 : 1080 } }, audio: false }));
  tries.push({ video: { facingMode: 'environment' }, audio: false });
  for (const c of tries) { try { return await navigator.mediaDevices.getUserMedia(c); } catch (e) { if (e.name === 'NotAllowedError') throw e; } }
  throw new Error('cam');
}
async function coachLoop() {
  if (!C.on) return;
  C.n++;
  try { C.stream = await camHigh(); } catch { toast('Caméra non autorisée'); return coachClose(); }
  C.fps = Math.round(C.stream.getVideoTracks()[0]?.getSettings?.().frameRate || 30);
  coachUI(`<video id="c-video" playsinline muted autoplay></video><div class="c-frame"></div>
    <div class="c-top"><span class="c-n">Swing ${C.n}</span><span class="c-fps">${C.fps} i/s</span></div>
    <div class="c-big" id="c-big"></div><div class="c-msg" id="c-msg">Posez l'iPhone face à vous, à 3 ou 4 m, le corps entier dans le cadre.</div>
    <div class="c-btns"><button data-a="c-stop">Arrêter la série</button></div>`);
  const v = $('#c-video'); v.srcObject = C.stream; await v.play().catch(() => {});
  // compte à rebours
  let n = cset().wait; $('#c-big').textContent = n; beepC(660);
  await new Promise((res) => { C.timer = setInterval(() => { if (!C.on) { clearInterval(C.timer); return res(); } n--; if (n > 0) { $('#c-big').textContent = n; beepC(660); } else { clearInterval(C.timer); res(); } }, 1000); });
  if (!C.on) return;
  beepC(1100, .3); $('#c-big').textContent = '●'; $('#c-big').classList.add('rec'); $('#c-msg').textContent = 'Ça tourne : faites votre swing. L\'appli coupe toute seule à la fin.';
  await coachRecord(v);
  if (!C.on) return;
  C.stream.getTracks().forEach((t) => t.stop()); C.stream = null; // la caméra est coupée après le swing
  const blob = new Blob(C.chunks, { type: (C.rec && C.rec.mimeType) || 'video/mp4' });
  coachUI(`<div class="c-an"><div class="c-spin"></div><b>Analyse du swing ${C.n}…</b><span id="c-prog">Détection du corps</span></div><div class="c-btns"><button data-a="c-stop">Arrêter</button></div>`);
  let ai = null;
  try { ai = await analyseSwing(blob, C.swingT0 / 1000, C.swingT1 / 1000, (p) => { const e = $('#c-prog'); if (e) e.textContent = `Image par image… ${Math.round(p * 100)} %`; }); } catch (e) { ai = { err: String(e && e.message || e) }; }
  const s = { id: uid(), date: new Date().toISOString(), blob, fps: C.fps, ai, note: '' };
  try { await vPut(s); } catch {}
  if (!C.on) return;
  showResult(s);
}
/* Enregistre et coupe tout seul : on mesure le mouvement dans l'image (différence entre deux images, en petit) */
function coachRecord(v) {
  return new Promise((res) => {
    const mime = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported?.(m)) || '';
    C.chunks = []; C.rec = new MediaRecorder(C.stream, mime ? { mimeType: mime } : undefined);
    C.rec.ondataavailable = (e) => e.data.size && C.chunks.push(e.data);
    C.rec.onstop = () => res();
    C.rec.start(200); C.t0 = performance.now(); C.swingT0 = 0; C.swingT1 = 0;
    const cv = document.createElement('canvas'); cv.width = 48; cv.height = 64; const cx = cv.getContext('2d', { willReadFrequently: true });
    let prev = null, base = [], moving = false, quietSince = 0;
    const step = () => {
      if (!C.on) return;
      C.raf = requestAnimationFrame(step);
      const t = performance.now() - C.t0;
      try { cx.drawImage(v, 0, 0, 48, 64); } catch { return; }
      const d = cx.getImageData(0, 0, 48, 64).data; let m = 0;
      if (prev) { for (let i = 0; i < d.length; i += 4) m += Math.abs(d[i + 1] - prev[i + 1]); m /= d.length / 4; }
      prev = new Uint8ClampedArray(d);
      if (t < 700) { base.push(m); return; }
      const b = base.length ? base.reduce((a, x) => a + x, 0) / base.length : 1, thr = Math.max(4, b * 3 + 2);
      if (!moving && m > thr) { moving = true; C.swingT0 = t; }
      if (moving) { if (m < thr * 0.6) { quietSince ||= t; if (t - quietSince > 1300) { C.swingT1 = quietSince; return stop(); } } else quietSince = 0; }
      if (t > 12000 || (!moving && t > 9000)) { C.swingT1 = t; stop(); }
    };
    const stop = () => { cancelAnimationFrame(C.raf); setTimeout(() => { try { C.rec.state !== 'inactive' && C.rec.stop(); } catch { res(); } }, 600); };
    step();
  });
}

/* ---------- Analyse ---------- */
const L = { nose: 0, ls: 11, rs: 12, lw: 15, rw: 16, lh: 23, rh: 24, la: 27, ra: 28 };
async function analyseSwing(blob, t0, t1, prog, isPro = false) {
  const lm = await poseModel();
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.src = URL.createObjectURL(blob);
  await new Promise((r, j) => { v.onloadeddata = r; v.onerror = () => j(new Error('vidéo illisible')); setTimeout(r, 4000); });
  try { await v.play(); v.pause(); } catch {}
  let dur = isFinite(v.duration) && v.duration > 0 ? v.duration : (t1 || 8) + 1;
  const a = Math.max(0, (t0 || 0) - 0.8), b = Math.min(dur - 0.05, (t1 || dur) + 1.2), stepT = Math.max(1 / 24, (b - a) / 160), frames = [];
  for (let t = a; t <= b; t += stepT) {
    if (C.cancel && !C.on) break;
    v.currentTime = t; await new Promise((r) => { const done = () => { v.removeEventListener('seeked', done); r(); }; v.addEventListener('seeked', done); setTimeout(done, 400); });
    C.ts = (C.ts || 0) + 50; let res; try { res = lm.detectForVideo(v, C.ts); } catch { continue; }
    const p = res && res.landmarks && res.landmarks[0]; if (p) frames.push({ t, p });
    prog && prog((t - a) / (b - a));
  }
  if (frames.length < 10) throw new Error('corps non détecté');
  const r = measure(frames, (v.videoWidth || 16) / (v.videoHeight || 9));
  r.frames = frames.map((f) => ({ t: +f.t.toFixed(3), p: f.p.map((q) => ({ x: +q.x.toFixed(4), y: +q.y.toFixed(4) })) }));
  r.isPro = isPro; r.keys = await keyShots(v, frames, r);
  URL.revokeObjectURL(v.src);
  return r;
}
function measure(F0, ar = 1) {
  // Tout est mesuré par rapport aux pieds et à la taille du corps : si l'iPhone bouge (filmé à la main), les mesures restent justes.
  const F = F0.map((f) => { const p = f.p.map((q) => ({ x: q.x * ar, y: q.y })), ax = (p[27].x + p[28].x) / 2, ay = (p[27].y + p[28].y) / 2, h = Math.abs(ay - p[0].y) || 0.5;
    return { t: f.t, p: p.map((q) => ({ x: (q.x - ax) / h, y: (q.y - ay) / h })) }; });
  const mid = (p, i, j) => ({ x: (p[i].x + p[j].x) / 2, y: (p[i].y + p[j].y) / 2 });
  const hand = F.map((f) => mid(f.p, L.lw, L.rw)), body = F.map((f) => Math.abs(mid(f.p, L.la, L.ra).y - f.p[L.nose].y) || 0.5);
  const H = body.slice(0, 6).reduce((s, x) => s + x, 0) / Math.min(6, body.length); // taille du corps à l'écran
  const addr = hand.slice(0, 6).reduce((s, h) => ({ x: s.x + h.x / 6, y: s.y + h.y / 6 }), { x: 0, y: 0 });
  const dist = (h) => Math.hypot(h.x - addr.x, h.y - addr.y) / H;
  if (Math.max(...hand.map(dist)) < 0.25) throw new Error('aucun swing vu (les mains ont peu bougé)');
  const iStart = Math.max(0, hand.findIndex((h) => dist(h) > 0.06));
  let iTop = iStart; for (let i = iStart; i < hand.length; i++) { if (hand[i].y < hand[iTop].y) iTop = i; if (i > iTop + 8 && hand[i].y > hand[iTop].y + 0.15 * H) break; } // point le plus haut de la montée
  let iImp = iTop; for (let i = iTop; i < hand.length; i++) { if (hand[i].y > hand[iImp].y) iImp = i; if (i > iImp + 4 && hand[i].y < hand[iImp].y - 0.1 * H) break; } // mains revenues en bas
  const iFin = F.length - 1;
  const back = F[iTop].t - F[iStart].t, down = F[iImp].t - F[iTop].t, tempo = down > 0 ? back / down : null;
  const p0 = F[0].p, pT = F[iTop].p, pI = F[iImp].p, pF = F[iFin].p;
  // hauteur des mains en haut : par rapport aux épaules et à la tête
  const shY = (pT[L.ls].y + pT[L.rs].y) / 2, hipY = (pT[L.lh].y + pT[L.rh].y) / 2, topY = hand[iTop].y;
  const handsTop = topY < pT[L.nose].y ? 'tete' : topY < shY + 0.03 ? 'epaules' : topY < (shY + hipY) / 2 ? 'poitrine' : 'hanches';
  // tête : déplacement du nez entre l'adresse et l'impact
  const head = Math.hypot(pI[L.nose].x - p0[L.nose].x, pI[L.nose].y - p0[L.nose].y) / H;
  // hanches : glissement latéral pendant la montée
  const hipW = Math.abs(p0[L.lh].x - p0[L.rh].x) || 0.05, sway = Math.abs(mid(pT, L.lh, L.rh).x - mid(p0, L.lh, L.rh).x) / hipW;
  // pieds joints : écart des chevilles par rapport à la largeur des hanches
  const feet = Math.abs(p0[L.la].x - p0[L.ra].x) / hipW;
  // finish : poitrine tournée (épaules vues « de profil » donc plus étroites), mains hautes, et stable sur la fin
  const shW0 = Math.abs(p0[L.ls].x - p0[L.rs].x) || 0.05, shWF = Math.abs(pF[L.ls].x - pF[L.rs].x), turn = shWF / shW0;
  const last = F.slice(-10), hipMove = last.length > 2 ? Math.max(...last.map((f) => mid(f.p, L.lh, L.rh).x)) - Math.min(...last.map((f) => mid(f.p, L.lh, L.rh).x)) : 0;
  const balance = hipMove / hipW;
  const items = [];
  const add = (k, ok, titre, valeur, conseil, drill) => items.push({ k, ok, titre, valeur, conseil, drill });
  if (tempo) add('tempo', tempo >= 2.2 && tempo <= 3.8, 'Tempo', `${tempo.toFixed(1).replace('.', ',')} pour 1 (montée ${Math.round(back * 1000)} ms, descente ${Math.round(down * 1000)} ms)`,
    tempo < 2.2 ? 'Montée trop rapide par rapport à la descente : prenez votre temps en haut. Les pros sont autour de 3 pour 1.' : tempo > 3.8 ? 'Descente un peu molle : laissez le club accélérer vers la cible.' : 'Bon rythme, proche du 3 pour 1 des pros.', 'horloge');
  add('mains', handsTop !== 'tete', 'Hauteur des mains en haut', { tete: 'au-dessus de la tête', epaules: 'à hauteur des épaules', poitrine: 'à hauteur de poitrine', hanches: 'à hauteur des hanches' }[handsTop],
    handsTop === 'tete' ? 'Les mains montent trop haut : tournez le buste au lieu de lever les bras (serviette sous le bras).' : 'Bien : les mains ne montent pas au-dessus de la tête.', 'buste');
  add('tete', head < 0.06, 'Tête', head < 0.06 ? 'stable' : `bouge de ${Math.round(head * 175)} cm environ`, head < 0.06 ? 'La tête reste au-dessus de la balle.' : 'La tête bouge entre l\'adresse et l\'impact : gardez-la au-dessus de la balle jusqu\'après la frappe.', 'pieds');
  add('hanches', sway < 0.35, 'Hanches', sway < 0.35 ? 'tournent sur place' : 'glissent sur le côté', sway < 0.35 ? 'Vous tournez autour d\'un centre stable.' : 'Les hanches glissent vers l\'arrière : tournez sur place, pieds joints pour le sentir.', 'pieds');
  add('pieds', true, 'Pieds', feet < 0.7 ? 'joints (exercice de votre pro)' : 'écartés', feet < 0.7 ? 'Exercice pieds joints détecté.' : 'Swing normal, pieds écartés.', null);
  add('finish', turn < 0.75 && balance < 0.25, 'Finish', `${turn < 0.75 ? 'poitrine tournée' : 'poitrine peu tournée'} · ${balance < 0.25 ? 'en équilibre' : 'déséquilibré'}`,
    turn < 0.75 && balance < 0.25 ? 'Bien fini, face à la cible et stable.' : 'Finissez la poitrine face à la cible et tenez la position 3 secondes.', 'finish');
  const score = Math.round((items.filter((x) => x.ok).length / items.length) * 100);
  return { score, items, tempo, idx: { start: iStart, top: iTop, imp: iImp, fin: iFin }, t: { start: F[iStart].t, top: F[iTop].t, imp: F[iImp].t, fin: F[iFin].t } };
}
/* 4 images clés avec le squelette dessiné */
async function keyShots(v, F, r) {
  const out = {}, W = 240, Hh = Math.round((W * (v.videoHeight || 16)) / (v.videoWidth || 9)) || 426;
  const P = !r.isPro && typeof proPrepare === 'function' ? await proPrepare().catch(() => null) : null;
  const bones = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
  for (const [k, i] of Object.entries({ adresse: 0, haut: r.idx.top, impact: r.idx.imp, finish: r.idx.fin })) {
    const f = F[i]; v.currentTime = f.t; await new Promise((res) => { const d = () => { v.removeEventListener('seeked', d); res(); }; v.addEventListener('seeked', d); setTimeout(d, 500); });
    const c = document.createElement('canvas'); c.width = W; c.height = Hh; const x = c.getContext('2d');
    try { x.drawImage(v, 0, 0, W, Hh); } catch {}
    if (P && k !== 'trajet') drawProOn(x, near(P.list, warpT(f.t, r.t, P.ph)), P, f.p, W, Hh, P.side !== swingSide(F, r.t), 0.45); // le vrai pro, en transparence
    x.strokeStyle = '#ffd23f'; x.lineWidth = 3; x.lineCap = 'round';
    bones.forEach(([a, b]) => { x.beginPath(); x.moveTo(f.p[a].x * W, f.p[a].y * Hh); x.lineTo(f.p[b].x * W, f.p[b].y * Hh); x.stroke(); });
    x.fillStyle = '#ff5a52'; [15, 16, 0].forEach((j) => { x.beginPath(); x.arc(f.p[j].x * W, f.p[j].y * Hh, 4, 0, 7); x.fill(); });
    if (k === 'haut') out.haut = c.toDataURL('image/jpeg', 0.7);
    if (k === 'haut') { // trajet complet des mains : montée en jaune, descente en rouge
      const hp = (g) => ({ x: ((g.p[15].x + g.p[16].x) / 2) * W, y: ((g.p[15].y + g.p[16].y) / 2) * Hh });
      [[r.idx.start, r.idx.top, '#ffd23f'], [r.idx.top, r.idx.fin, '#ff5a52']].forEach(([a, b, col]) => {
        x.strokeStyle = col; x.lineWidth = 3; x.setLineDash([]); x.beginPath();
        for (let j = a; j <= b; j++) { const q = hp(F[j]); if (j === a) x.moveTo(q.x, q.y); else x.lineTo(q.x, q.y); } x.stroke(); });
      out.trajet = c.toDataURL('image/jpeg', 0.7); continue;
    }
    out[k] = c.toDataURL('image/jpeg', 0.7);
  }
  return out;
}

/* ---------- Voix du coach : la note et le conseil principal, à voix haute ---------- */
function coachSay(text) {
  if (cset().voice === false || !window.speechSynthesis) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'fr-FR'; const v = typeof frVoice === 'function' && frVoice(); if (v) u.voice = v; u.rate = 1.02; speechSynthesis.speak(u); } catch {}
}
function speakResult(ai) {
  if (!ai || ai.err) return coachSay(`Swing ${C.n} : je n'ai pas bien vu votre corps. Mettez-vous en entier dans l'image.`);
  const bad = ai.items.filter((x) => !x.ok), tempo = ai.tempo ? ` Tempo ${ai.tempo.toFixed(1).replace('.', ',')} pour 1.` : '';
  const prev = C.series.length > 1 ? C.series[C.series.length - 2] : null, trend = prev && !prev.err ? (ai.score > prev.score ? ' Mieux que le précédent.' : ai.score < prev.score ? ' Un peu moins bien que le précédent.' : '') : '';
  coachSay(`Swing ${C.n} : ${ai.score} sur 100.${trend}${tempo} ${bad.length ? `À travailler : ${bad[0].titre.toLowerCase()}. ${bad[0].conseil.split(':')[0].trim()}.` : 'Tout est bon, continuez comme ça.'}`);
}

/* ---------- Bilan de la série ---------- */
function bilanHTML() {
  const ok = C.series.filter((a) => a && !a.err); if (!ok.length) return '';
  const avg = Math.round(ok.reduce((s, a) => s + a.score, 0) / ok.length), best = ok.reduce((b, a) => (a.score > b.score ? a : b)), bi = C.series.indexOf(best) + 1;
  const tem = ok.filter((a) => a.tempo), tAvg = tem.length ? tem.reduce((s, a) => s + a.tempo, 0) / tem.length : null;
  const freq = {}; ok.forEach((a) => a.items.filter((x) => !x.ok).forEach((x) => (freq[x.titre] = (freq[x.titre] || 0) + 1)));
  const top = Object.entries(freq).sort((a, b) => b[1] - a[1])[0];
  const max = Math.max(100, ...ok.map((a) => a.score));
  return `<div class="c-res"><div class="c-res-h"><b>Bilan de la série</b><span>${C.series.length} swing${C.series.length > 1 ? 's' : ''} filmé${C.series.length > 1 ? 's' : ''}</span></div>
    <div class="c-bil"><div><b>${avg}</b><span>note moyenne</span></div><div><b>${best.score}</b><span>meilleur (swing ${bi})</span></div><div><b>${tAvg ? tAvg.toFixed(1).replace('.', ',') : '—'}</b><span>tempo moyen</span></div></div>
    <div class="c-prog">${C.series.map((a, i) => `<div><i style="height:${a && !a.err ? (a.score / max) * 100 : 4}%"></i><span>${i + 1}</span></div>`).join('')}</div>
    ${top ? `<div class="c-it ko"><i>!</i><div><b>Ce qui revient le plus : ${esc(top[0].toLowerCase())}</b><span>${top[1]} swing${top[1] > 1 ? 's' : ''} sur ${ok.length}. C'est le point à travailler à la prochaine séance.</span></div></div>` : '<div class="c-it ok"><i>✓</i><div><b>Aucun défaut qui revient</b><span>Belle série !</span></div></div>'}
    <div class="c-btns" style="margin-top:18px"><button data-a="c-close" class="go">Terminer</button></div></div>`;
}

/* ---------- Résultat, puis swing suivant ---------- */
function aiHTML(ai) {
  if (!ai) return '';
  if (ai.err) return `<div class="c-err">Analyse impossible : ${esc(ai.err)}. Vérifiez que tout votre corps est dans l'image, face à l'iPhone.</div>`;
  const P = typeof PROGRAMME !== 'undefined' ? PROGRAMME : [];
  return `<div class="c-score"><b>${ai.score}</b><span>/100</span></div>
    ${ai.keys ? `<div class="c-keys">${['adresse', 'haut', 'impact', 'finish', 'trajet'].filter((k) => ai.keys[k]).map((k) => [k === 'trajet' ? 'trajet des mains' : k, ai.keys[k]]).map(([k, u]) => `<figure><img src="${u}" alt=""><figcaption>${k}</figcaption></figure>`).join('')}</div>` : ''}
    <div class="c-items">${ai.items.map((x) => `<div class="c-it ${x.ok ? 'ok' : 'ko'}"><i>${x.ok ? '✓' : '!'}</i><div><b>${esc(x.titre)} : ${esc(x.valeur)}</b><span>${esc(x.conseil)}${!x.ok && x.drill && P.find((p) => p.id === x.drill) ? ` → exercice « ${esc(P.find((p) => p.id === x.drill).titre)} »` : ''}</span></div></div>`).join('')}</div>`;
}
/* Revoir le swing au ralenti, avec le fantôme du pro par-dessus */
function showCompare(s) {
  clearInterval(C.timer); const url = URL.createObjectURL(s.blob);
  coachUI(`<div class="c-cmp"><div class="c-res-h"><b>Vous et le pro</b><span id="cv-l"><i class="lg y"></i>vous · <i class="lg g"></i>votre pro, en transparence</span></div>
    <div class="c-vid"><video id="cv" src="${url}" playsinline muted autoplay loop></video><canvas id="cv-g" data-on="1"></canvas></div>
    <div class="seg" id="cv-rate">${[[0.125, '×⅛'], [0.25, '×¼'], [0.5, '×½'], [1, '×1']].map(([v, l]) => `<button data-v="${v}" class="${v === 0.25 ? 'on' : ''}">${l}</button>`).join('')}</div>
    <p class="c-tip">Regardez surtout le haut de la montée (où vont les mains) et le finish (où va la poitrine).</p>
    <div class="c-btns"><button data-a="c-back" class="go">Retour</button></div></div>`);
  const v = $('#cv'); v.playbackRate = 0.25; v.onloadedmetadata = () => { v.playbackRate = 0.25; if (s.ai.t) v.currentTime = Math.max(0, s.ai.t.start - 0.4); };
  $$('#cv-rate button').forEach((b) => (b.onclick = () => { v.playbackRate = +b.dataset.v; $$('#cv-rate button').forEach((x) => x.classList.toggle('on', x === b)); }));
  C.stopGhost = proOverlay(v, $('#cv-g'), s.ai, (st) => { if (st === 'none') $('#cv-l').innerHTML = 'Aucun pro enregistré : ajoutez-le dans l\'onglet Swing → « Mon pro de référence ».'; }); C.cmpUrl = url; C.cmpFrom = s;
}
function showResult(s, again = false) {
  let n = cset().pause; C.last = s; if (!again) { C.series.push(s.ai); speakResult(s.ai); }
  coachUI(`<div class="c-res"><div class="c-res-h"><b>Swing ${C.n}</b><span>filmé à ${s.fps} i/s · enregistré dans Mes swings</span></div>${aiHTML(s.ai)}</div>
    <div class="c-next"><span id="c-cd">Prochain swing dans ${n} s</span><div class="c-btns">${s.ai && s.ai.frames ? '<button data-a="c-cmp">👻 Revoir avec le pro</button>' : ''}<button data-a="c-pause">Pause</button><button data-a="c-next" class="go">Swing suivant</button><button data-a="c-stop">Terminer</button></div></div>`);
  C.timer = setInterval(() => { if (!C.on) return clearInterval(C.timer); n--; const e = $('#c-cd'); if (e) e.textContent = `Prochain swing dans ${n} s`; if (n <= 0) { clearInterval(C.timer); coachLoop(); } }, 1000);
}
Object.assign(A, {
  'c-start': () => coachStart(),
  'c-stop': () => {
    const html = C.series && C.series.some((a) => a && !a.err) ? bilanHTML() : '';
    if (!html) return coachClose();
    C.on = false; clearInterval(C.timer); cancelAnimationFrame(C.raf); try { C.rec && C.rec.state !== 'inactive' && C.rec.stop(); } catch {}
    C.stream?.getTracks().forEach((t) => t.stop()); C.stream = null; coachUI(html);
    const avg = Math.round(C.series.filter((a) => a && !a.err).reduce((s, a, _, arr) => s + a.score / arr.length, 0));
    coachSay(`Fin de la série. Note moyenne ${avg} sur 100.`);
  },
  'c-close': () => coachClose(),
  'c-cmp': () => { const s = C.last; if (s) showCompare(s); },
  'c-back': () => { C.stopGhost && C.stopGhost(); URL.revokeObjectURL(C.cmpUrl); if (C.on && C.last) showResult(C.last, true); else coachClose(); },
  'c-voice': () => { const s = cset(); s.voice = s.voice === false; save(); render(); },
  'c-next': () => { clearInterval(C.timer); coachLoop(); },
  'c-pause': (b) => { clearInterval(C.timer); b.textContent = 'En pause'; b.disabled = true; const e = $('#c-cd'); if (e) e.textContent = 'En pause : touchez « Swing suivant » quand vous êtes prêt'; },
  'c-wait': (b) => { cset().wait = +b.dataset.v; save(); render(); },
});
