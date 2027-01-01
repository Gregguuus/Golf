// Tests synthétiques de l'analyse de swing (node tests/swing.test.mjs), sans dépendance.
import { detectPhases, measure, angle, turn, status, advice, METRICS } from '../swing/core.js';
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) fails++; console.log(c ? '✓' : '✗', m); };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m} : ${a.toFixed(2)} (attendu ${b})`);

// Swing fabriqué : 1 s immobile, montée 0,9 s, descente 0,3 s, traversée 0,5 s, puis immobile.
const ease = (x) => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, x)))) / 2;
function frame(t) {
  const low = 600, high = 250;
  let y = low, x = 300, turned = 0;
  if (t > 1 && t <= 1.9) { const k = ease((t - 1) / 0.9); y = low - (low - high) * k; x = 300 - 120 * k; turned = 90 * k; }
  else if (t > 1.9 && t <= 2.2) { const k = ((t - 1.9) / 0.3) ** 2; y = high + (low - high) * k; x = 180 + 120 * k; turned = 90 * (1 - k); }
  else if (t > 2.2) { const k = 1 - (1 - Math.min(1, (t - 2.2) / 0.5)) ** 2; y = low - 330 * k; x = 300 + 140 * k; }
  const p = [[300, 200], [260, 300], [340, 300], [250, 380], [350, 380], [x, y], [x + 10, y], [270, 500], [330, 500], [265, 620], [335, 620], [260, 740], [340, 740]];
  const a = turned * Math.PI / 180;
  const w = p.map(() => [0, 0, 0]);
  w[1] = [-Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2]; w[2] = [Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2];
  w[7] = [-0.15, 0, 0]; w[8] = [0.15, 0, 0];
  return { t, p, w };
}
const frames = Array.from({ length: 200 }, (_, i) => frame(i / 50));
const ph = detectPhases(frames), t = ph.map((i) => frames[i].t);
near(t[0], 1.0, 0.2, 'adresse');
near(t[1], 1.9, 0.08, 'haut');
near(t[2], 2.18, 0.08, 'impact');
ok(t[3] > t[2] && t[3] <= 3.0, `finish après l'impact : ${t[3].toFixed(2)}`);
const m = measure(frames, ph);
near(m.tempo, 3.2, 0.9, 'tempo');
near(m.shoulders, 90, 3, 'épaules');
near(m.hips, 0, 1, 'hanches');
near(m.head, 0, 0.1, 'tête immobile');
near(angle([0, 0], [1, 0], [2, 0]), 180, 0.1, 'bras tendu');
near(turn({ w: [[1, 0, 0], [0, 0, 0]] }, { w: [[-1, 0, 0.01], [0, 0, 0]] }, 0, 1), 179.4, 0.3, 'rotation sans saut à 180°');
const tempo = METRICS[0];
ok(status(tempo, 3) === 'ok' && status(tempo, 2) === 'low' && status(tempo, 5) === 'high' && status(tempo, null) === 'none', 'repères du tempo');
ok(advice({ tempo: 3, shoulders: 40, hips: 40, armTop: 170, armImpact: 170, head: 2 }).label === 'Rotation des épaules', 'conseil sur le plus gros écart');
ok(advice({ tempo: 3, shoulders: 90, hips: 40, armTop: 170, armImpact: 170, head: 2 }) === null, 'aucun conseil si tout est bon');
console.log(`${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
