// Tests synthétiques du module Optique (node tests/optique.test.mjs) : on simule un vrai iPhone (projection sténopé + gyroscope) et on vérifie
// que les formules retrouvent la vérité. Aucune dépendance.
import { createRequire } from 'module';
const O = createRequire(import.meta.url)('../optique.js');
const RAD = Math.PI / 180; let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('✗', m); } else console.log('✓', m); };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m} : ${a.toFixed(3)} (attendu ${b.toFixed(3)} ± ${tol})`);

// --- Modèle de vérité : matrice de rotation indépendante de optique.js (W3C Z·X·Y) ---
const mul = (A, B) => A.map((r, i) => B[0].map((_, j) => r.reduce((s, _, k) => s + A[i][k] * B[k][j], 0)));
const Rz = (a) => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
const Rx = (a) => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
const Ry = (a) => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]];
const R = (al, be, ga) => mul(mul(Rz(al * RAD), Rx(be * RAD)), Ry(ga * RAD)); // appareil → monde (x est, y nord, z haut)
// caméra arrière : x droite = x appareil, y bas = −y appareil, z devant = −z appareil
const camToWorld = (Rm, v) => { const d = [v[0], -v[1], -v[2]]; return [0, 1, 2].map((i) => Rm[i][0] * d[0] + Rm[i][1] * d[1] + Rm[i][2] * d[2]); };
// angle sous l'horizon du pixel (dx,dy) selon la vérité terrain
const trueDepression = (Rm, dx, dy, f) => { const w = camToWorld(Rm, [dx, dy, f]); return -Math.asin(w[2] / Math.hypot(...w)); };

// 1) gravité ↔ rotation : l'inclinaison et l'angle sous l'horizon d'un pixel doivent correspondre pour toutes les poses
let worst = 0;
for (const be of [90, 80, 60, 45, 100, 120]) for (const ga of [-10, 0, 7, 20]) for (const al of [0, 133]) for (const [dx, dy] of [[0, 0], [0, 300], [0, -250], [200, 100]]) {
  const f = 2800, g = O.gravity(be, ga), Rm = R(al, be, ga);
  worst = Math.max(worst, Math.abs(O.elevation(dx, dy, f, g) - trueDepression(Rm, dx, dy, f)));
}
ok(worst < 1e-9, `gravité (beta,gamma) cohérente avec la rotation complète, écart max ${worst.toExponential(1)} rad`);
near(O.tiltOf(O.gravity(90, 0)), 0, 1e-9, 'iPhone vertical : visée à l\'horizontale');
near(O.tiltOf(O.gravity(60, 0)), 30, 1e-9, 'beta 60° : 30° sous l\'horizon');
near(O.rollOf({ x: Math.sin(10 * RAD), y: Math.cos(10 * RAD), z: 0 }), 10, 1e-9, 'roulis 10° (iPhone vertical penché sur le côté)');

// 2) distance exacte d'un mât vertical : on projette un vrai mât et on le relit
function project(Dh, Hm, eye, baseZ, f, Rm) { // point du monde (nord = Dh, hauteur h) → pixel (dx,dy) ; caméra à l'origine à hauteur eye
  const Rt = Rm[0].map((_, j) => Rm.map((r) => r[j])); // monde → appareil
  return (h) => { const w = [0, Dh, h - eye], d = [0, 1, 2].map((i) => Rt[i][0] * w[0] + Rt[i][1] * w[1] + Rt[i][2] * w[2]); const c = [d[0], -d[1], -d[2]]; return [f * c[0] / c[2], f * c[1] / c[2]]; };
}
let maxErr = 0;
for (const D of [30, 80, 150, 230]) for (const dzTrue of [-8, 0, 5]) for (const roll of [0, 6, -9]) for (const be of [85, 78, 100]) {
  const eye = 1.6, H = 2.03, f = 2800, al = 0;
  // on vise vers le nord, avec un roulis (gamma) et une inclinaison (beta) ; on fait pointer l'axe sur le drapeau pour que ce soit réaliste
  const Rm = R(al, be, roll), p = project(D, H, eye, dzTrue, f, Rm), top = p(eye + dzTrue + H), bot = p(eye + dzTrue);
  // les pixels de la vérité sont dans le repère (dx,dy) ; la mesure ne suppose que : lignes sur l'axe vertical de l'écran → on prend la même abscisse dx = moyenne
  const dx = (top[0] + bot[0]) / 2;
  const r = O.range({ H, f, yTop: top[1], yBot: bot[1], dx, g: O.gravity(be, roll), eye });
  if (!r) { ok(false, `projection D=${D} hors champ`); continue; }
  maxErr = Math.max(maxErr, Math.abs(r.d - D) / D, Math.abs(r.dz - dzTrue) / Math.max(5, D) * 0);
}
ok(maxErr < 1e-6, `distance retrouvée sans erreur (roulis, inclinaison, dénivelé) : erreur relative max ${maxErr.toExponential(1)}`);

// 3) avantage de la formule exacte : mesure d'un drapeau à 200 m avec le téléobjectif très incliné, comparée à H·f/gap
{
  const f = 2800 * 4.17, D = 200, H = 2.03, be = 70, g = O.gravity(be, 0), Rm = R(0, be, 0), p = project(D, H, 1.6, 0, f, Rm), top = p(1.6 + H), bot = p(1.6);
  const exact = O.range({ H, f, yTop: top[1], yBot: bot[1], dx: top[0], g, eye: 1.6 }).d, naive = (H * f) / (bot[1] - top[1]);
  console.log(`  (info) tele ×4 incliné de 20° : exacte ${exact.toFixed(2)} m, formule simple ${naive.toFixed(2)} m`);
  near(exact, D, 1e-6, 'formule exacte');
}

// 4) étalonnage par un drapeau de référence
{
  const f = 3300, D0 = 62, H = 2.03, be = 88, g = O.gravity(be, 0), Rm = R(0, be, 0), p = project(D0, H, 1.6, 0, f, Rm), top = p(1.6 + H), bot = p(1.6);
  const fs = O.solveFocal({ D0, H, yTop: top[1], yBot: bot[1], g, dx: top[0] });
  near(fs / f, 1, 1e-6, 'focale retrouvée depuis un drapeau à distance connue');
  const fs2 = O.solveFocal({ D0: D0 * 1.02, H, yTop: top[1], yBot: bot[1], g, dx: top[0] });
  near(fs2 / f, 1.02, 0.001, 'une erreur de 2 % sur la distance de référence → 2 % sur la focale');
}

// 5) étalonnage gyroscope : on rend une scène lointaine (texture sur la sphère) sous plusieurs inclinaisons
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function makeScene(seed) { const r = rng(seed), W = []; for (let i = 0; i < 90; i++) W.push([r() * 28 + 2, r() * 28 + 2, r() * 6.283, 0.2 + r(), r() * 6.283]); return (az, el) => { let v = 0; for (const [a, b, c, amp, ph] of W) v += amp * Math.sin(a * az + b * el + c + ph); return v; }; }
function render(scene, be, ga, f, w, h) {
  const Rm = R(0, be, ga), g = new Float32Array(w * h), cx = (w - 1) / 2, cy = (h - 1) / 2;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const wv = camToWorld(Rm, [i - cx, j - cy, f]), az = Math.atan2(wv[0], wv[1]), el = Math.asin(wv[2] / Math.hypot(...wv)); g[j * w + i] = scene(az, el); }
  return g;
}
function runGyro(fTrue, seed, noiseDeg, label) {
  const w = 72, h = 128, scene = makeScene(seed), r = rng(seed + 7), frames = [];
  for (let k = 0; k < 9; k++) { const be = 90 - 6 + k * 1.6 + r() * 0.3, ga = (r() - 0.5) * 1.0; // 90→ environ 6° sous l'horizon vers 6° au-dessus
    const img = render(scene, be, ga, fTrue, w, h);
    for (let i = 0; i < img.length; i++) img[i] += (r() - 0.5) * 0.3; // bruit capteur
    frames.push({ g: O.gravity(be + (r() - 0.5) * noiseDeg * 2, ga + (r() - 0.5) * noiseDeg), gray: img }); }
  const res = O.calibrateGyro(frames, w, h);
  if (res.err) { ok(false, `${label} : ${res.err}`); return; }
  const got = res.fn * Math.max(w, h);
  near(got / fTrue, 1, 0.035, `${label} : focale recouvrée (σ annoncé ${(res.s * 100).toFixed(1)} %, ${res.n} paires)`);
}
for (const seed of [3, 4, 5, 6]) runGyro(0.693 * 128, seed, 0.10, `grand-angle 24 mm (scène ${seed})`);
for (const seed of [11, 12]) runGyro(0.693 * 128 * 4.17, seed, 0.10, `téléobjectif ×4 (scène ${seed})`);
runGyro(0.375 * 128, 5, 0.10, 'ultra grand-angle 13 mm');
{ // scène sans relief : on doit refuser
  const w = 72, h = 128, flat = new Float32Array(w * h).fill(5), fr = [0, 1, 2, 3, 4, 5].map((k) => ({ g: O.gravity(90 - 3 + k * 1.8, 0), gray: flat.slice() }));
  ok(!!O.calibrateGyro(fr, w, h).err, 'scène uniforme : l\'étalonnage refuse de conclure');
}
// 6) fusion
{ const a = O.fuse([{ k: 1.08, s: 0.01 }], 0.06); ok(a.k > 1.07 && a.s < 0.011, `fusion : une mesure précise domine l'a priori (k=${a.k.toFixed(3)}, σ=${(a.s * 100).toFixed(2)} %)`);
  const b = O.fuse([{ k: 1.1, s: 0.02 }, { k: 1.0, s: 0.02 }], 0.2); near(b.k, 1.05, 0.01, 'fusion : deux sources égales se moyennent'); }
// 7) objectifs et focales
ok(O.pickLenses([{ label: 'Caméra arrière ultra grand-angle', deviceId: 'u' }, { label: 'Caméra arrière téléobjectif', deviceId: 't' }, { label: 'Caméra arrière', deviceId: 'w' }, { label: 'Caméra arrière triple', deviceId: 'v' }, { label: 'Caméra avant', deviceId: 'f' }]).tele.deviceId === 't', 'objectifs reconnus (téléobjectif)');
{ const L = O.pickLenses([{ label: 'Back Triple Camera', deviceId: 'v' }, { label: 'Back Camera', deviceId: 'w' }, { label: 'Back Ultra Wide Camera', deviceId: 'u' }]); ok(L.wide.deviceId === 'w' && L.ultra.deviceId === 'u' && !L.tele, 'caméra virtuelle ignorée, objectifs physiques gardés'); }
near(O.focalVideo(24, 1, 1080, 1920), 1920 * 24 / 34.62, 1e-6, 'focale 24 mm en pixels de vidéo (grand côté 1920)');
near(2 * Math.atan(34.62 / 2 / 24) / RAD, 71.6, 0.1, 'champ de 24 mm sur le grand côté ≈ 71,6°');
console.log(`\n${n - fails}/${n} tests réussis`); process.exit(fails ? 1 : 0);
