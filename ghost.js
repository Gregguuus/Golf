/* Mon Golf — Un vrai pro superposé à votre swing.
   Vous importez une fois la vidéo d'un pro (par exemple le ralenti de Suvichaya Vinijchaitham, joueuse du circuit LPGA,
   libre de droits sur Wikimedia Commons). L'appli repère son corps image par image, comme le vôtre.
   Ensuite, sur chacun de vos swings, l'image du pro est posée en transparence sur la vôtre :
   - à votre taille (hauteur tête → chevilles), posée sur vos pieds ;
   - retournée si vous ne swinguez pas du même côté que lui ;
   - au rythme de VOTRE swing : quand vous êtes en haut de la montée, le pro est en haut ; à l'impact, à l'impact. */
'use strict';
const PRO_ID = 'pro-ref';
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
const PR = { rec: undefined, frames: null, prep: null };
async function proGet() { if (PR.rec !== undefined) return PR.rec; try { PR.rec = (await vAll()).find((x) => x.id === PRO_ID) || null; } catch { PR.rec = null; } return PR.rec; }
function drawPose(x, pts, col, w) {
  x.save(); x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round';
  BONES.forEach(([a, b]) => { if (!pts[a] || !pts[b]) return; x.beginPath(); x.moveTo(pts[a][0], pts[a][1]); x.lineTo(pts[b][0], pts[b][1]); x.stroke(); });
  if (pts[0]) { x.beginPath(); x.arc(pts[0][0], pts[0][1], w * 2.2, 0, 7); x.stroke(); }
  x.restore();
}
const IDX = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const near = (fr, t) => fr.reduce((b, f) => (Math.abs(f.t - t) < Math.abs(b.t - t) ? f : b), fr[0]);
/* sens de la montée : +1 si les mains partent vers la droite de l'image, -1 vers la gauche */
function swingSide(fr, ph) {
  const a = near(fr, ph.start), b = near(fr, ph.top), hx = (f) => (f.p[15].x + f.p[16].x) / 2, fx = (f) => (f.p[27].x + f.p[28].x) / 2;
  return hx(b) - fx(b) > hx(a) - fx(a) ? 1 : -1;
}
/* votre instant → instant équivalent du pro (par phases : adresse, haut, impact, finish) */
function warpT(t, u, p) {
  const seg = (t0, t1, q0, q1) => q0 + ((t - t0) / Math.max(0.001, t1 - t0)) * (q1 - q0);
  if (t <= u.start) return Math.max(p.start - (u.start - t) * ((p.top - p.start) / Math.max(0.01, u.top - u.start)), 0);
  if (t <= u.top) return seg(u.start, u.top, p.start, p.top);
  if (t <= u.imp) return seg(u.top, u.imp, p.top, p.imp);
  if (t <= u.fin) return seg(u.imp, u.fin, p.imp, p.fin);
  return p.fin;
}
/* Images du pro, extraites une fois (au plus 120) */
async function proPrepare() {
  if (PR.frames) return PR.frames; if (PR.prep) return PR.prep;
  PR.prep = (async () => {
    const rec = await proGet(); if (!rec || !rec.ai || !rec.ai.frames) return null;
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.src = URL.createObjectURL(rec.blob);
    await new Promise((r) => { v.onloadeddata = r; setTimeout(r, 4000); }); try { await v.play(); v.pause(); } catch {}
    const ph = rec.ai.t, all = rec.ai.frames.filter((f) => f.t >= ph.start - 0.6 && f.t <= ph.fin + 0.2), step = Math.max(1, Math.ceil(all.length / 120));
    const H = 480, W = Math.round((H * (v.videoWidth || 9)) / (v.videoHeight || 16)), out = [];
    for (let i = 0; i < all.length; i += step) {
      const f = all[i]; v.currentTime = f.t; await new Promise((r) => { const d = () => { v.removeEventListener('seeked', d); r(); }; v.addEventListener('seeked', d); setTimeout(d, 500); });
      const c = document.createElement('canvas'); c.width = W; c.height = H; try { c.getContext('2d').drawImage(v, 0, 0, W, H); } catch {}
      out.push({ t: f.t, c, p: f.p });
    }
    URL.revokeObjectURL(v.src);
    PR.frames = { list: out, W, H, ph, side: swingSide(rec.ai.frames, ph), name: rec.name || 'Mon pro' };
    return PR.frames;
  })();
  return PR.prep;
}
/* Dessin du pro sur une image de vous. x = contexte, (dw, dh) = taille de votre image, p = vos repères à cet instant */
function drawProOn(x, pf, P, p, dw, dh, mirror, alpha = 0.5) {
  const uax = ((p[27].x + p[28].x) / 2) * dw, uay = ((p[27].y + p[28].y) / 2) * dh, uh = Math.abs(uay - p[0].y * dh) || dh * 0.5;
  const pax = ((pf.p[27].x + pf.p[28].x) / 2) * P.W, pay = ((pf.p[27].y + pf.p[28].y) / 2) * P.H, phh = Math.abs(pay - pf.p[0].y * P.H) || P.H * 0.5, s = uh / phh;
  x.save(); x.translate(uax, uay); x.scale(mirror ? -s : s, s); x.translate(-pax, -pay);
  x.globalAlpha = alpha; x.drawImage(pf.c, 0, 0, P.W, P.H); x.globalAlpha = 1;
  const pts = {}; IDX.forEach((j) => (pts[j] = [pf.p[j].x * P.W, pf.p[j].y * P.H]));
  drawPose(x, pts, 'rgba(120,255,170,.95)', 3 / s);
  x.restore();
}
const userPts = (p, W, H) => { const o = {}; IDX.forEach((j) => (o[j] = [p[j].x * W, p[j].y * H])); return o; };
/* Superposition en direct sur la vidéo (lecteur, coach) */
function proOverlay(video, canvas, ai, onState) {
  const fr = ai && ai.frames, uph = ai && ai.t; if (!fr || !uph) return () => {};
  let raf = 0, P = null; const uside = swingSide(fr, uph);
  proPrepare().then((r) => { P = r; onState && onState(r ? 'ok' : 'none'); });
  const loop = () => {
    if (!document.body.contains(canvas)) return; raf = requestAnimationFrame(loop);
    const W = (canvas.width = canvas.clientWidth * 2), H = (canvas.height = canvas.clientHeight * 2), x = canvas.getContext('2d');
    x.clearRect(0, 0, W, H); if (canvas.dataset.on !== '1') return;
    const vw = video.videoWidth || 16, vh = video.videoHeight || 9, sc = Math.min(W / vw, H / vh), dw = vw * sc, dh = vh * sc;
    const t = video.currentTime, f = near(fr, t);
    x.save(); x.translate((W - dw) / 2, (H - dh) / 2);
    if (P) { const pf = near(P.list, warpT(t, uph, P.ph)); drawProOn(x, pf, P, f.p, dw, dh, P.side !== uside, +canvas.dataset.alpha || 0.5); }
    drawPose(x, userPts(f.p, dw, dh), 'rgba(255,210,63,.95)', 4);
    x.restore();
  };
  loop(); return () => cancelAnimationFrame(raf);
}

/* ---------- Choisir et enregistrer son pro ---------- */
function sheetProImport(file) {
  const url = URL.createObjectURL(file);
  openSheet(sheetHead('Mon pro de référence', 'data-a="pro-an">Analyser', 'Annuler')
    + `<div class="player"><video id="pro-v" src="${url}" playsinline controls muted></video></div>
      <p class="foot">Faites défiler la vidéo jusqu'à <b>l'adresse</b> du pro (juste avant qu'il bouge) et touchez « Début ». Puis jusqu'à son <b>finish</b> et touchez « Fin ».</p>
      <div class="btns two"><button class="btn gray" id="pro-a">Début ici · <span id="pro-at">—</span></button><button class="btn gray" id="pro-b">Fin ici · <span id="pro-bt">—</span></button></div>
      <div class="group plain mt"><div class="field"><label>Nom</label><input id="pro-n" value="${esc(file.name.replace(/\.[^.]+$/, '').slice(0, 40))}"></div></div>
      <p class="foot" id="pro-st"></p>`, () => URL.revokeObjectURL(url));
  const v = $('#pro-v'), fmt = (s) => s.toFixed(1).replace('.', ',') + ' s';
  PR.imp = { file, a: null, b: null };
  $('#pro-a').onclick = () => { PR.imp.a = v.currentTime; $('#pro-at').textContent = fmt(v.currentTime); };
  $('#pro-b').onclick = () => { PR.imp.b = v.currentTime; $('#pro-bt').textContent = fmt(v.currentTime); };
}
Object.assign(A, {
  'pro-an': async () => {
    const I = PR.imp; if (!I) return; const v = $('#pro-v');
    const a = I.a ?? 0, b = I.b ?? (isFinite(v.duration) ? v.duration : a + 5);
    if (b - a < 0.4) return toast('Choisissez le début puis la fin du swing du pro');
    const st = $('#pro-st'); st.textContent = 'Analyse du pro… (une seule fois)';
    try {
      const ai = await analyseSwing(I.file, a + 0.8, b - 1.2, (k) => { st.textContent = `Analyse du pro… ${Math.round(k * 100)} %`; }, true);
      const rec = { id: PRO_ID, date: new Date().toISOString(), blob: I.file, ai, name: $('#pro-n').value.trim() || 'Mon pro' };
      await vPut(rec); PR.rec = rec; PR.frames = null; PR.prep = null;
      closeSheet(); render(); toast('Pro enregistré : il apparaîtra sur vos swings');
    } catch (e) { st.textContent = `Analyse impossible : ${e.message || e}. Choisissez un passage où le pro est en entier dans l'image, de face.`; }
  },
  'pro-del': async () => { if (!confirm('Retirer ce pro ?')) return; try { await vDel(PRO_ID); } catch {} PR.rec = null; PR.frames = null; PR.prep = null; render(); },
});
document.addEventListener('change', (e) => { if (e.target.id === 'pro-file') { const f = e.target.files[0]; if (f) sheetProImport(f); e.target.value = ''; } });
