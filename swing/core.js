/* Calculs du swing, sans écran (testés par node tests/swing.test.mjs).
   Une « image » : { t (s), p: [[x,y] ×13] en pixels, w: [[x,y,z] ×13] en mètres }.
   Ordre des points : 0 nez, 1-2 épaules, 3-4 coudes, 5-6 poignets, 7-8 hanches, 9-10 genoux, 11-12 chevilles (gauche puis droite). */
export const PHASES = ['Adresse', 'Haut', 'Impact', 'Finish'];

const mid = (p, a, b) => [(p[a][0] + p[b][0]) / 2, (p[a][1] + p[b][1]) / 2];
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

export function bodyHeight(frames) {
  return median(frames.map((f) => Math.abs((f.p[11][1] + f.p[12][1]) / 2 - f.p[0][1]))) || 1;
}

// Vitesse des mains (hauteurs de corps par seconde), lissée sur 3 images.
export function handSpeed(frames) {
  const H = bodyHeight(frames);
  const raw = frames.map((f, i) => {
    if (!i) return 0;
    const a = mid(frames[i - 1].p, 5, 6), b = mid(f.p, 5, 6);
    return Math.hypot(b[0] - a[0], b[1] - a[1]) / H / Math.max(1e-3, f.t - frames[i - 1].t);
  });
  return raw.map((_, i) => (raw[Math.max(0, i - 1)] + raw[i] + raw[Math.min(raw.length - 1, i + 1)]) / 3);
}

// Position des mains, débarrassée des sauts isolés du suivi (médiane sur 5 images).
export function hands(frames) {
  const raw = frames.map((f) => mid(f.p, 5, 6));
  return raw.map((_, i) => {
    const near = raw.slice(Math.max(0, i - 2), i + 3);
    return [median(near.map((p) => p[0])), median(near.map((p) => p[1]))];
  });
}

// Indices des quatre phases : [adresse, haut, impact, finish].
export function detectPhases(frames) {
  const n = frames.length, H = bodyHeight(frames), v = handSpeed(frames), h = hands(frames);
  const y = h.map((p) => p[1]); // y vers le bas : petit = mains hautes
  // La descente : là où les mains tombent le plus vite (environ un dixième de seconde).
  const k = Math.max(1, Math.round(0.1 / ((frames[n - 1].t - frames[0].t) / (n - 1))));
  let fall = 0, drop = -Infinity;
  for (let i = 0; i + k < n; i++) {
    const d = (y[i + k] - y[i]) / (frames[i + k].t - frames[i].t);
    if (d > drop) { drop = d; fall = i; }
  }
  // Haut : en remontant depuis la descente, le point le plus haut.
  let top = fall;
  for (let i = fall; i >= 0; i--) {
    if (y[i] < y[top]) top = i;
    else if (y[i] > y[top] + 0.15 * H) break;
  }
  // Adresse : la dernière image où les mains sont encore à leur place de départ.
  const low = Math.max(...y.slice(0, top + 1));
  const still = h.slice(0, top + 1).filter((p) => p[1] >= low - 0.08 * H);
  const rest = [median(still.map((p) => p[0])), median(still.map((p) => p[1]))];
  let address = top;
  while (address > 0 && Math.hypot(h[address][0] - rest[0], h[address][1] - rest[1]) > 0.05 * H) address--;
  // Ce seuil est franchi un peu après le vrai départ : on recule d'un peu plus d'un dixième de seconde.
  const moved = frames[address].t;
  while (address > 0 && frames[address].t > moved - 0.12) address--;
  // Impact : les mains reviennent à leur hauteur de départ.
  let impact = top + 1;
  while (impact < n - 1 && mid(frames[impact].p, 5, 6)[1] < rest[1] - 0.04 * H) impact++; // sans lissage : le point bas est bref
  impact = Math.min(impact, n - 1);
  const peak = Math.max(...v.slice(top, Math.min(n, impact + 3)));
  let finish = impact;
  while (finish < n - 1 && v[finish] > 0.08 * peak) finish++;
  return [address, Math.max(top, address + 1), impact, finish];
}

// Angle en b, dans le plan de l'image.
export function angle(a, b, c) {
  const u = [a[0] - b[0], a[1] - b[1]], w = [c[0] - b[0], c[1] - b[1]];
  const k = (u[0] * w[0] + u[1] * w[1]) / (Math.hypot(...u) * Math.hypot(...w) + 1e-9);
  return Math.acos(Math.max(-1, Math.min(1, k))) * 180 / Math.PI;
}

// Rotation d'une ligne (épaules, hanches) vue de dessus, à partir de la profondeur estimée.
export function turn(a, b, i, j) {
  const at = (f) => Math.atan2(f.w[i][2] - f.w[j][2], f.w[i][0] - f.w[j][0]);
  let d = (at(b) - at(a)) * 180 / Math.PI;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return Math.abs(d);
}

// lead : bras « avant » — gauche pour un droitier.
export function measure(frames, ph, lefty = false) {
  const [a, t, i] = ph.map((k) => frames[k]);
  const H = bodyHeight(frames);
  const [s, e, w] = lefty ? [2, 4, 6] : [1, 3, 5];
  const down = i.t - t.t;
  let head = 0;
  for (let k = ph[0]; k <= ph[2]; k++) head = Math.max(head, Math.abs(frames[k].p[0][0] - a.p[0][0]) / H * 100);
  const sh = mid(a.p, 1, 2), hip = mid(a.p, 7, 8);
  return {
    tempo: down > 0 ? (t.t - a.t) / down : null,
    shoulders: turn(a, t, 1, 2),
    hips: turn(a, t, 7, 8),
    armTop: angle(t.p[s], t.p[e], t.p[w]),
    armImpact: angle(i.p[s], i.p[e], i.p[w]),
    head,
    spine: Math.abs(Math.atan2(sh[0] - hip[0], hip[1] - sh[1]) * 180 / Math.PI),
  };
}

// Repères généraux de l'enseignement du golf : des ordres de grandeur, pas des normes.
export const METRICS = [
  { k: 'tempo', label: 'Tempo montée : descente', lo: 2.6, hi: 3.4, fmt: (v) => v.toFixed(1).replace('.', ',') + ' : 1', low: 'Monte plus tranquillement avant de lancer la descente.', high: 'Enchaîne la descente sans t’arrêter en haut.' },
  { k: 'shoulders', label: 'Rotation des épaules', lo: 75, hi: 105, fmt: (v) => Math.round(v) + '°', low: 'Tourne le dos vers la cible en montant.', high: 'Raccourcis un peu la montée pour rester équilibré.' },
  { k: 'hips', label: 'Rotation des hanches', lo: 30, hi: 55, fmt: (v) => Math.round(v) + '°', low: 'Laisse les hanches tourner un peu plus en montée.', high: 'Retiens les hanches : les épaules doivent tourner plus qu’elles.' },
  { k: 'armTop', label: 'Bras avant au sommet', lo: 145, hi: 180, fmt: (v) => Math.round(v) + '°', low: 'Garde le bras avant long au sommet.' },
  { k: 'armImpact', label: 'Bras avant à l’impact', lo: 160, hi: 180, fmt: (v) => Math.round(v) + '°', low: 'Tends le bras avant au moment de toucher la balle.' },
  { k: 'head', label: 'Tête : déplacement de côté', lo: 0, hi: 6, fmt: (v) => v.toFixed(0) + ' % de ta taille', high: 'Garde la tête au-dessus de la balle jusqu’à l’impact.' },
  { k: 'spine', label: 'Buste à l’adresse (de l’image)', fmt: (v) => Math.round(v) + '°' },
];

export function status(m, v) {
  if (v == null || !isFinite(v) || m.lo == null) return 'none';
  return v < m.lo && m.low ? 'low' : v > m.hi && m.high ? 'high' : 'ok';
}

// Le point le plus éloigné de sa zone, ou null si tout est dans les repères.
export function advice(values) {
  let best = null;
  for (const m of METRICS) {
    const v = values[m.k], s = status(m, v);
    if (s !== 'low' && s !== 'high') continue;
    const gap = Math.abs(v - (s === 'low' ? m.lo : m.hi)) / (m.hi - m.lo);
    if (!best || gap > best.gap) best = { gap, label: m.label, text: m[s] };
  }
  return best;
}
