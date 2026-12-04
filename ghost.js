/* Mon Golf — Le « fantôme du pro » : une silhouette de swing de référence superposée à votre swing.
   Positions types d'un swing de wedge aux trois quarts, vu de face (adresse, haut de la montée, impact, finish),
   tirées des repères classiques de l'enseignement : bras gauche tendu, mains à hauteur d'épaule en haut,
   mains devant la balle et hanches ouvertes à l'impact, poitrine face à la cible et poids sur le pied avant au finish.
   Unités : la hauteur nez → chevilles vaut 1 ; origine entre les chevilles ; x vers la cible ; y vers le haut négatif.
   L'appli met la silhouette à votre taille, la pose sur vos pieds et la fait bouger au rythme de VOTRE swing. */
'use strict';
const PRO = {
  adresse: { 0: [0, -0.97], 11: [0.11, -0.8], 12: [-0.11, -0.79], 13: [0.08, -0.63], 14: [-0.07, -0.62], 15: [0.02, -0.47], 16: [0.01, -0.47], 23: [0.07, -0.5], 24: [-0.07, -0.5], 25: [0.07, -0.26], 26: [-0.07, -0.26], 27: [0.08, 0], 28: [-0.08, 0] },
  haut: { 0: [-0.01, -0.97], 11: [0.03, -0.8], 12: [-0.1, -0.82], 13: [-0.1, -0.76], 14: [-0.2, -0.78], 15: [-0.27, -0.9], 16: [-0.27, -0.89], 23: [0.05, -0.5], 24: [-0.07, -0.5], 25: [0.03, -0.26], 26: [-0.07, -0.26], 27: [0.08, 0], 28: [-0.08, 0] },
  impact: { 0: [-0.01, -0.96], 11: [0.1, -0.81], 12: [-0.11, -0.78], 13: [0.09, -0.63], 14: [-0.03, -0.62], 15: [0.05, -0.47], 16: [0.04, -0.47], 23: [0.1, -0.51], 24: [-0.03, -0.5], 25: [0.09, -0.26], 26: [-0.03, -0.25], 27: [0.08, 0], 28: [-0.08, 0] },
  finish: { 0: [0.04, -0.98], 11: [0.1, -0.83], 12: [0, -0.82], 13: [0.2, -0.78], 14: [0.12, -0.8], 15: [0.23, -0.92], 16: [0.22, -0.91], 23: [0.1, -0.51], 24: [0.02, -0.51], 25: [0.09, -0.26], 26: [0.03, -0.24], 27: [0.08, 0], 28: [-0.06, -0.04] },
};
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
const lerpPose = (a, b, k) => { const o = {}; for (const j in a) o[j] = [a[j][0] + (b[j][0] - a[j][0]) * k, a[j][1] + (b[j][1] - a[j][1]) * k]; return o; };
const ease = (k) => k * k * (3 - 2 * k);
/* Position du pro à l'instant t, calée sur les phases de votre swing */
function proAt(t, ph) {
  if (!ph || t <= ph.start) return PRO.adresse;
  if (t <= ph.top) return lerpPose(PRO.adresse, PRO.haut, ease((t - ph.start) / Math.max(0.01, ph.top - ph.start)));
  if (t <= ph.imp) return lerpPose(PRO.haut, PRO.impact, ease((t - ph.top) / Math.max(0.01, ph.imp - ph.top)));
  const end = Math.min(ph.fin, ph.imp + 0.9);
  if (t <= end) return lerpPose(PRO.impact, PRO.finish, ease((t - ph.imp) / Math.max(0.01, end - ph.imp)));
  return PRO.finish;
}
/* Dessin : p = landmarks MediaPipe (0..1) de VOTRE image à cet instant ; W, H = taille du dessin en pixels */
function drawPose(x, pts, col, w, dash) {
  x.save(); x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round'; x.setLineDash(dash || []);
  BONES.forEach(([a, b]) => { if (!pts[a] || !pts[b]) return; x.beginPath(); x.moveTo(pts[a][0], pts[a][1]); x.lineTo(pts[b][0], pts[b][1]); x.stroke(); });
  if (pts[0]) { x.beginPath(); x.arc(pts[0][0], pts[0][1], w * 2.2, 0, 7); x.stroke(); }
  x.restore();
}
function ghostPts(pro, p, W, H, mirror) {
  const ax = ((p[27].x + p[28].x) / 2) * W, ay = ((p[27].y + p[28].y) / 2) * H, h = Math.abs(ay - p[0].y * H) || H * 0.5, o = {};
  for (const j in pro) o[j] = [ax + (mirror ? -1 : 1) * pro[j][0] * h, ay + pro[j][1] * h];
  return o;
}
const userPts = (p, W, H) => { const o = {}; [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].forEach((j) => (o[j] = [p[j].x * W, p[j].y * H])); return o; };
/* Le pro est-il à l'envers ? Si votre montée part vers la droite de l'image, on retourne la silhouette (gaucher, ou caméra de l'autre côté) */
function ghostMirror(fr, ph) {
  const at = (t) => fr.reduce((b, f) => (Math.abs(f.t - t) < Math.abs(b.t - t) ? f : b), fr[0]);
  const a = at(ph.start), b = at(ph.top), hx = (f) => (f.p[15].x + f.p[16].x) / 2, fx = (f) => (f.p[27].x + f.p[28].x) / 2;
  return hx(b) - fx(b) > hx(a) - fx(a);
}
/* Superposition en direct sur la vidéo du lecteur */
function ghostOverlay(video, canvas, ai) {
  const fr = ai.frames || [], ph = ai.t; if (!fr.length || !ph) return () => {};
  const mirror = ghostMirror(fr, ph); let raf = 0;
  const loop = () => {
    if (!document.body.contains(canvas)) return; raf = requestAnimationFrame(loop);
    const W = (canvas.width = canvas.clientWidth * 2), H = (canvas.height = canvas.clientHeight * 2), x = canvas.getContext('2d');
    x.clearRect(0, 0, W, H); if (canvas.dataset.on !== '1') return;
    // zone réellement occupée par la vidéo (object-fit: contain)
    const vw = video.videoWidth || 16, vh = video.videoHeight || 9, sc = Math.min(W / vw, H / vh), dw = vw * sc, dh = vh * sc, ox = (W - dw) / 2, oy = (H - dh) / 2;
    const t = video.currentTime, f = fr.reduce((b, g) => (Math.abs(g.t - t) < Math.abs(b.t - t) ? g : b), fr[0]);
    x.save(); x.translate(ox, oy);
    drawPose(x, ghostPts(proAt(t, ph), f.p, dw, dh, mirror), 'rgba(120,255,170,.95)', 5, [10, 7]);
    drawPose(x, userPts(f.p, dw, dh), 'rgba(255,210,63,.95)', 4);
    x.restore();
  };
  loop(); return () => cancelAnimationFrame(raf);
}
