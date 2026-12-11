/* Mon Golf — Optique : le modèle de caméra et les calculs du télémètre (sans accès à l'écran, donc testable).
   Tout part d'un modèle « sténopé » de l'appareil photo :
     • focale f (en pixels de la vidéo) = focale équivalente 24×36 ÷ 34,62 × plus grand côté de l'image × zoom
     • un point situé à (x, y) pixels du centre de l'image a un angle sous l'horizon donné par la pesanteur (gyroscope)
   Distance exacte d'un mât vertical de hauteur H dont on connaît les angles du haut (at) et du pied (ab) sous l'horizon :
        D = H ÷ (tan ab − tan at)          dénivelé du pied : dz = hauteur des yeux − D × tan ab
   (aucune approximation « petits angles » : le téléobjectif, l'inclinaison et le roulis sont gérés exactement).
   Étalonnage automatique : on incline l'iPhone devant une scène lointaine ; le gyroscope donne l'angle parcouru, l'image donne
   le déplacement en pixels → focale réelle. Plusieurs sources (gyroscope, drapeaux de référence) sont fusionnées par pondération
   inverse de leur variance. */
(function (root) {
  'use strict';
  const RAD = Math.PI / 180;
  const SENSOR_LONG = 34.62; // diagonale d'un 24×36 mm = 43,27 ; grand côté d'un capteur 4:3 en équivalent 24×36 = 34,62 mm
  /* Focales équivalentes 24×36 (mm) des objectifs, par modèle d'iPhone. Le navigateur ne donne pas le modèle : on le demande une fois,
     et l'étalonnage automatique corrige de toute façon ce qui est faux. */
  const MODELS = {
    p17: { name: 'iPhone 17 Pro / Pro Max', wide: 24, ultra: 13, tele: 100 },
    p16: { name: 'iPhone 16 Pro / Pro Max · 15 Pro Max', wide: 24, ultra: 13, tele: 120 },
    p15: { name: 'iPhone 15 Pro · 14 Pro', wide: 24, ultra: 13, tele: 77 },
    std: { name: 'iPhone 16 · 15 · 14 · 13', wide: 26, ultra: 13, tele: null },
  };
  const DEFAULT_MODEL = 'p17';
  /* Hauteur visible d'un drapeau : mât de 7 ft (2,13 m) ou 8 ft (2,44 m) moins ≈ 10 cm enfoncés dans le trou */
  const FLAGS = { '7': { name: 'Mât de 7 pieds', h: 2.03 }, '8': { name: 'Mât de 8 pieds (PGA Tour)', h: 2.34 } };

  const virtualRe = /dual|double|triple|duo|trio/i;
  const kindOfLabel = (l) => { l = l || ''; if (/ultra/i.test(l)) return 'ultra'; if (/t[ée]l[ée]/i.test(l)) return 'tele'; if (virtualRe.test(l)) return 'virtual'; return 'wide'; };
  /* Parmi les caméras listées, repère les objectifs physiques (pas les caméras virtuelles qui changent d'objectif toutes seules) */
  function pickLenses(devs) {
    const out = { wide: null, ultra: null, tele: null };
    for (const d of devs || []) {
      if (/front|avant|facetime|user/i.test(d.label || '')) continue;
      const k = kindOfLabel(d.label); if (k === 'virtual') continue;
      if (!out[k]) out[k] = d;
    }
    return out;
  }
  const fEquiv = (model, kind) => { const m = MODELS[model] || MODELS[DEFAULT_MODEL]; return m[kind] || m.wide; };
  /* focale en pixels de la vidéo ; nz = zoom déjà appliqué par la caméra ; k = correction d'étalonnage */
  const focalVideo = (fEq, nz, vw, vh, k = 1) => (fEq / SENSOR_LONG) * nz * Math.max(vw, vh) * k;

  /* Pesanteur dans le repère de la caméra arrière (x droite, y bas, z devant), d'après beta / gamma (DeviceOrientation) */
  function gravity(beta, gamma) {
    const b = beta * RAD, g = (gamma || 0) * RAD;
    return { x: Math.cos(b) * Math.sin(g), y: Math.sin(b), z: Math.cos(b) * Math.cos(g) };
  }
  const tiltOf = (g) => Math.asin(Math.max(-1, Math.min(1, g.z))) / RAD; // axe optique sous l'horizon, en degrés
  const rollOf = (g) => Math.atan2(g.x, g.y) / RAD; // roulis, en degrés
  /* Moyenne de vecteurs (on ignore les valeurs aberrantes) */
  function avgGravity(list) {
    if (!list.length) return null;
    let m = { x: 0, y: 0, z: 0 }; for (const g of list) { m.x += g.x; m.y += g.y; m.z += g.z; } const n = list.length; m = { x: m.x / n, y: m.y / n, z: m.z / n };
    let l = Math.hypot(m.x, m.y, m.z) || 1; m = { x: m.x / l, y: m.y / l, z: m.z / l };
    const keep = list.filter((g) => g.x * m.x + g.y * m.y + g.z * m.z > Math.cos(0.6 * RAD)); if (keep.length < list.length && keep.length >= 3) return avgGravity(keep);
    return m;
  }
  /* Angle sous l'horizon (radians) du rayon passant par le pixel (dx, dy) du centre de l'image (dy vers le bas) */
  function elevation(dx, dy, f, g) { return Math.asin(Math.max(-1, Math.min(1, (dx * g.x + dy * g.y + f * g.z) / Math.hypot(dx, dy, f)))); }

  /* Distance, dénivelé et distance jouée. yTop / yBot : pixels de la vidéo sous le centre ; H : hauteur du mât ; eye : hauteur des yeux */
  function range(o) {
    const { H, f, yTop, yBot, g, eye = 1.6, dx = 0 } = o;
    const at = elevation(dx, yTop, f, g), ab = elevation(dx, yBot, f, g), den = Math.tan(ab) - Math.tan(at);
    if (!(den > 1e-7) || ab >= 89 * RAD) return null;
    const d = H / den, dz = eye - d * Math.tan(ab);
    return { d, dz, plays: d + dz, at: at / RAD, ab: ab / RAD };
  }
  /* Incertitude (1 σ) de la distance : focale, placement des lignes, hauteur réelle du mât */
  function sigma(o) {
    const { d, gapPx, sf = 0.05, sGapPx = 2.5, sH = 0.05, H = 2.03 } = o;
    const rel = Math.hypot(sf, sGapPx / Math.max(gapPx, 1), sH / H);
    return { rel, m: d * rel };
  }
  /* Focale (px) qui fait coïncider la distance connue D0 avec le mât encadré : l'inverse de range(), par dichotomie */
  function solveFocal(o) {
    const { D0, H, yTop, yBot, g, dx = 0 } = o;
    const fn = (f) => { const r = range({ H, f, yTop, yBot, g, eye: 0, dx }); return r ? r.d - D0 : NaN; };
    let lo = 150, hi = 60000, flo = fn(lo), fhi = fn(hi);
    if (!(flo < 0 && fhi > 0)) return null; // la distance croît avec f ; sinon, pas de solution plausible
    for (let i = 0; i < 80; i++) { const mid = Math.sqrt(lo * hi), fm = fn(mid); if (fm < 0) lo = mid; else hi = mid; }
    return Math.sqrt(lo * hi);
  }

  /* ---------- Fusion des étalonnages ---------- */
  /* entries : [{ k, s }] (correction relative et son écart-type relatif). L'a priori du modèle vaut k = 1 ± priorS. */
  function fuse(entries, priorS = 0.06) {
    let sw = 1 / (priorS * priorS), sk = 1 * sw;
    for (const e of entries || []) { const w = 1 / (Math.max(e.s, 0.004) ** 2); sw += w; sk += e.k * w; }
    return { k: sk / sw, s: Math.sqrt(1 / sw), n: (entries || []).length };
  }

  /* ---------- Étalonnage automatique par le gyroscope ---------- */
  /* Une image « gris » (Float32Array w×h). Rotation pure d'angle δ (axe horizontal de la caméra) entre A et B :
     pour chaque pixel de B on retrouve le pixel de A et on mesure la corrélation (NCC). La focale est celle qui la maximise. */
  function warpNcc(A, B, w, h, f, delta) {
    const c = Math.cos(delta), s = Math.sin(delta), cx = (w - 1) / 2, cy = (h - 1) / 2;
    let n = 0, sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
    const mx = Math.floor(w * 0.06), my = Math.floor(h * 0.06);
    for (let j = my; j < h - my; j++) {
      const yb = j - cy;
      const za = -yb * s + f * c; if (za <= f * 0.2) continue;
      const ya = yb * c + f * s, ys = (f * ya) / za + cy;
      if (ys < 1 || ys > h - 2) continue;
      const y0 = Math.floor(ys), fy = ys - y0, k = za / f;
      for (let i = mx; i < w - mx; i++) {
        const xs = (i - cx) * k + cx; if (xs < 1 || xs > w - 2) continue;
        const x0 = Math.floor(xs), fx = xs - x0, p = y0 * w + x0;
        const a = A[p] * (1 - fx) * (1 - fy) + A[p + 1] * fx * (1 - fy) + A[p + w] * (1 - fx) * fy + A[p + w + 1] * fx * fy, b = B[j * w + i];
        n++; sa += a; sb += b; saa += a * a; sbb += b * b; sab += a * b;
      }
    }
    if (n < w * h * 0.25) return -1;
    const va = saa - (sa * sa) / n, vb = sbb - (sb * sb) / n; if (va < 1e-6 || vb < 1e-6) return -1;
    return (sab - (sa * sb) / n) / Math.sqrt(va * vb);
  }
  /* Meilleure focale normalisée (f ÷ grand côté de l'image) pour la paire (A, B) ; null si l'image est trop pauvre ou la corrélation faible */
  function focalFromPair(A, B, w, h, delta) {
    const L = Math.max(w, h); let best = null;
    const fns = []; for (let fn = 0.25; fn < 9; fn *= 1.05) fns.push(fn);
    for (const fn of fns) { const sc = warpNcc(A, B, w, h, fn * L, delta); if (!best || sc > best.sc) best = { fn, sc }; }
    if (!best || best.sc < 0.45) return null;
    let lo = best.fn / 1.05, hi = best.fn * 1.05; const g = 0.618;
    let x1 = hi - g * (hi - lo), x2 = lo + g * (hi - lo), f1 = warpNcc(A, B, w, h, x1 * L, delta), f2 = warpNcc(A, B, w, h, x2 * L, delta);
    for (let i = 0; i < 18; i++) {
      if (f1 > f2) { hi = x2; x2 = x1; f2 = f1; x1 = hi - g * (hi - lo); f1 = warpNcc(A, B, w, h, x1 * L, delta); }
      else { lo = x1; x1 = x2; f1 = f2; x2 = lo + g * (hi - lo); f2 = warpNcc(A, B, w, h, x2 * L, delta); }
    }
    const fn = (lo + hi) / 2, sc = warpNcc(A, B, w, h, fn * L, delta);
    // un vrai pic : la corrélation doit baisser de chaque côté (sinon, scène sans relief ou mouvement parasite)
    if (sc < 0.45 || warpNcc(A, B, w, h, fn * 0.8 * L, delta) > sc - 0.02 || warpNcc(A, B, w, h, fn * 1.25 * L, delta) > sc - 0.02) return null;
    return { fn, sc };
  }
  /* frames : [{ g, gray }] enregistrées pendant l'inclinaison. Renvoie { fn (focale ÷ grand côté), s (écart relatif), n } ou { err } */
  function calibrateGyro(frames, w, h, opt = {}) {
    const minD = opt.minDeg ?? 4, maxD = opt.maxDeg ?? 30, est = [];
    const tilts = frames.map((fr) => tiltOf(fr.g));
    // paires : on prend des images assez éloignées en angle, bien nettes, avec peu de roulis entre elles
    for (let i = 0; i < frames.length; i++) for (let j = i + 1; j < frames.length; j++) {
      const dt = tilts[j] - tilts[i], ad = Math.abs(dt); if (ad < minD || ad > maxD) continue;
      if (Math.abs(rollOf(frames[i].g) - rollOf(frames[j].g)) > 3) continue;
      est.push({ i, j, dt });
    }
    if (est.length > 40) { const step = est.length / 40, pick = []; for (let q = 0; q < 40; q++) pick.push(est[Math.floor(q * step)]); est.length = 0; est.push(...pick); }
    const res = [];
    for (const p of est) {
      const r = focalFromPair(frames[p.i].gray, frames[p.j].gray, w, h, (p.dt) * RAD); // B plus penchée de dt → l'image monte
      if (r) res.push(r.fn);
    }
    if (res.length < 3) return { err: res.length ? 'trop peu de paires fiables' : 'image trop pauvre ou mouvement trop faible', n: res.length };
    res.sort((a, b) => a - b); const med = res[res.length >> 1], dev = res.map((x) => Math.abs(x - med)).sort((a, b) => a - b), mad = dev[dev.length >> 1] * 1.4826;
    return { fn: med, s: Math.max(0.012, (mad / med) / Math.sqrt(Math.min(res.length, 5))), n: res.length };
  }

  const api = { RAD, MODELS, DEFAULT_MODEL, FLAGS, kindOfLabel, pickLenses, fEquiv, focalVideo, gravity, tiltOf, rollOf, avgGravity, elevation, range, sigma, solveFocal, fuse, warpNcc, focalFromPair, calibrateGyro };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Optique = api;
})(typeof window !== 'undefined' ? window : globalThis);
