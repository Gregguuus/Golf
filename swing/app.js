/* Analyse de swing : la vidéo reste sur l'appareil. */
import { PoseLandmarker, FilesetResolver } from '../lib/mp/vision_bundle.mjs';
import { PHASES, METRICS, detectPhases, handSpeed, measure, status, advice } from './core.js';

const $ = (id) => document.getElementById(id);
const IDX = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const BONES = [[1, 2], [1, 3], [3, 5], [2, 4], [4, 6], [1, 7], [2, 8], [7, 8], [7, 9], [9, 11], [8, 10], [10, 12]];
const HISTORY = 'swing-history';
const S = { frames: [], ph: [0, 0, 0, 0], cur: 0, lefty: localStorage.getItem('swing-lefty') === '1', url: null, id: null, busy: false };
const video = $('video'), canvas = $('overlay');

let model;
async function landmarker() {
  if (model) return model;
  const files = await FilesetResolver.forVisionTasks('../lib/mp/wasm');
  const make = (delegate) => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: '../lib/mp/pose_landmarker_full.task', delegate }, runningMode: 'VIDEO', numPoses: 1 });
  try { model = await make('GPU'); } catch { model = await make('CPU'); }
  return model;
}

const once = (el, ev, ms = 8000) => new Promise((ok, ko) => {
  const timer = setTimeout(() => done(ko, new Error('La vidéo ne répond pas. Réessaie, ou exporte-la de nouveau depuis Photos.')), ms);
  const good = () => done(ok), bad = () => done(ko, new Error('Cette vidéo ne peut pas être lue ici. Choisis un fichier .mov ou .mp4 de l’iPhone.'));
  function done(f, x) { clearTimeout(timer); el.removeEventListener(ev, good); el.removeEventListener('error', bad); f(x); }
  el.addEventListener(ev, good); el.addEventListener('error', bad);
});

async function seek(t) {
  if (Math.abs(video.currentTime - t) < 1e-4) return;
  const p = once(video, 'seeked');
  video.currentTime = t;
  await p;
}

let stamp = 0;
async function read(times, progress) {
  const lm = await landmarker(), frames = [];
  for (let k = 0; k < times.length; k++) {
    await seek(times[k]);
    const r = lm.detectForVideo(video, (stamp += 40));
    const a = r.landmarks?.[0], w = r.worldLandmarks?.[0];
    if (a) frames.push({ t: times[k], p: IDX.map((i) => [a[i].x * video.videoWidth, a[i].y * video.videoHeight]), w: IDX.map((i) => [w[i].x, w[i].y, w[i].z]) });
    if (k % 4 === 0) progress(k / times.length);
  }
  return frames;
}
const range = (from, to, n) => Array.from({ length: n }, (_, k) => from + (to - from) * k / Math.max(1, n - 1));

// Deux passes : on repère le swing dans toute la vidéo, puis on le mesure de près.
async function analyse(file) {
  if (S.busy) return;
  S.busy = true;
  show('progress');
  const step = (text, x) => { $('ptext').textContent = text; $('pbar').style.width = Math.round(x * 100) + '%'; };
  try {
    step('Préparation (le modèle se charge la première fois)…', 0);
    await landmarker();
    if (S.url) URL.revokeObjectURL(S.url);
    S.url = URL.createObjectURL(file);
    const ready = once(video, 'loadeddata', 30000);
    video.src = S.url; video.load();
    await ready;
    const end = Math.max(0, video.duration - 0.03);
    if (!isFinite(end) || end < 0.5) throw new Error('Vidéo trop courte.');
    if (end > 90) throw new Error('Vidéo trop longue : garde seulement le swing (moins de 90 secondes).');
    const coarse = await read(range(0, end, Math.min(240, Math.ceil(end * 12))), (x) => step('Recherche du swing…', x * 0.4));
    if (coarse.length < 10) throw new Error('Je ne vois pas bien une personne en entier. Filme de face, en pied, téléphone immobile.');
    const rough = detectPhases(coarse);
    const from = Math.max(0, coarse[rough[0]].t - 0.5), to = Math.min(end, coarse[rough[3]].t + 0.5);
    const fine = await read(range(from, to, Math.min(300, Math.max(30, Math.ceil((to - from) * 60)))), (x) => step('Mesure image par image…', 0.4 + x * 0.6));
    if (fine.length < 20) throw new Error('Le swing est mal visible. Vérifie la lumière et le cadrage.');
    S.frames = fine;
    S.ph = detectPhases(fine);
    S.id = Date.now();
    show('result');
    await go(0);
    render();
  } catch (e) {
    $('error').textContent = e.message || String(e);
    show('start');
  } finally { S.busy = false; }
}

function show(name) {
  for (const s of ['start', 'progress', 'result']) $(s).hidden = s !== name;
  // La vidéo doit rester affichée (même invisible) pendant la mesure, sinon Safari ne la décode pas.
  $('stage').className = name === 'result' ? 'stage' : name === 'progress' ? 'stage ghost' : 'stage off';
  if (name !== 'start') $('error').textContent = '';
  if (name === 'start') renderHistory();
}

function nearest(t) {
  let best = 0;
  S.frames.forEach((f, i) => { if (Math.abs(f.t - t) < Math.abs(S.frames[best].t - t)) best = i; });
  return best;
}

async function go(i) {
  video.pause();
  S.cur = Math.max(0, Math.min(S.frames.length - 1, i));
  await seek(S.frames[S.cur].t);
  draw();
}

function draw() {
  const W = video.videoWidth, H = video.videoHeight;
  if (!W || !S.frames.length) return;
  if (canvas.width !== W) { canvas.width = W; canvas.height = H; }
  const g = canvas.getContext('2d'), f = S.frames[S.cur], u = Math.max(W, H) / 400;
  g.clearRect(0, 0, W, H);
  g.lineCap = 'round';
  // Trajet des mains jusqu'à l'image affichée.
  g.strokeStyle = '#ffd60a'; g.lineWidth = u * 1.4; g.beginPath();
  for (let k = S.ph[0]; k <= S.cur; k++) { const p = S.frames[k].p; g.lineTo((p[5][0] + p[6][0]) / 2, (p[5][1] + p[6][1]) / 2); }
  g.stroke();
  g.strokeStyle = '#34c759'; g.lineWidth = u * 2;
  for (const [a, b] of BONES) { g.beginPath(); g.moveTo(...f.p[a]); g.lineTo(...f.p[b]); g.stroke(); }
  g.fillStyle = '#fff';
  for (const p of f.p) { g.beginPath(); g.arc(p[0], p[1], u * 1.8, 0, 7); g.fill(); }
  $('scrub').max = S.frames.length - 1;
  $('scrub').value = S.cur;
  $('frame').textContent = `Image ${S.cur + 1} sur ${S.frames.length}`;
  document.querySelectorAll('[data-phase]').forEach((b) => b.classList.toggle('on', S.ph[+b.dataset.phase] === S.cur));
}

const values = () => measure(S.frames, S.ph, S.lefty);

function render() {
  const v = values(), tip = advice(v);
  $('metrics').innerHTML = METRICS.map((m) => {
    const s = status(m, v[m.k]);
    const badge = { ok: 'dans les repères', low: 'en dessous', high: 'au-dessus', none: '' }[s];
    return `<li><span>${m.label}<small class="${s}">${badge}</small></span><b>${v[m.k] == null ? '—' : m.fmt(v[m.k])}</b></li>`;
  }).join('');
  $('tip').innerHTML = tip ? `<b>À travailler : ${tip.label.toLowerCase()}.</b> ${tip.text}` : '<b>Tout est dans les repères.</b> Refilme dans quelques jours pour comparer.';
  save(v);
}

function history() {
  try { return JSON.parse(localStorage.getItem(HISTORY)) || []; } catch { return []; }
}
// Seuls les chiffres sont gardés, jamais la vidéo.
function save(v) {
  const list = history().filter((x) => x.id !== S.id);
  list.unshift({ id: S.id, tempo: v.tempo, shoulders: v.shoulders, head: v.head });
  try { localStorage.setItem(HISTORY, JSON.stringify(list.slice(0, 30))); } catch { /* stockage plein ou privé */ }
}
function renderHistory() {
  const list = history(), f = (k, x) => (x == null ? '—' : METRICS.find((m) => m.k === k).fmt(x));
  $('history').innerHTML = list.length
    ? '<h2>Mes analyses</h2><ul class="list">' + list.map((x) => `<li><span>${new Date(x.id).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}<small>épaules ${f('shoulders', x.shoulders)} · tête ${f('head', x.head)}</small></span><b>${f('tempo', x.tempo)}</b></li>`).join('') + '</ul><button class="link" id="wipe">Effacer l’historique</button>'
    : '';
  const w = $('wipe');
  if (w) w.onclick = () => { if (confirm('Effacer toutes les analyses enregistrées ?')) { localStorage.removeItem(HISTORY); renderHistory(); } };
}

$('file').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) analyse(f); };
const drop = $('drop');
for (const ev of ['dragover', 'drop']) addEventListener(ev, (e) => e.preventDefault());
drop.addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (f) analyse(f); });

$('phases').innerHTML = PHASES.map((p, i) => `<button data-phase="${i}">${p}</button>`).join('');
$('phases').onclick = (e) => { const b = e.target.closest('[data-phase]'); if (b) go(S.ph[+b.dataset.phase]); };
$('fix').innerHTML = '<option value="">Corriger : cette image est…</option>' + PHASES.map((p, i) => `<option value="${i}">${p}</option>`).join('');
$('fix').onchange = (e) => {
  if (e.target.value === '') return;
  const i = +e.target.value, ph = [...S.ph];
  ph[i] = S.cur;
  e.target.value = '';
  if (ph.some((x, k) => k && x <= ph[k - 1])) return alert('L’ordre doit rester : adresse, haut, impact, finish.');
  S.ph = ph; draw(); render();
};
$('scrub').oninput = (e) => go(+e.target.value);
$('prev').onclick = () => go(S.cur - 1);
$('next').onclick = () => go(S.cur + 1);
$('play').onclick = async () => {
  if (!video.paused) return video.pause();
  if (video.currentTime >= S.frames[S.ph[3]].t - 0.05) await seek(S.frames[S.ph[0]].t);
  video.playbackRate = 0.5;
  await video.play();
  const follow = () => {
    S.cur = nearest(video.currentTime); draw();
    if (video.currentTime >= S.frames[S.frames.length - 1].t) video.pause();
    if (!video.paused) requestAnimationFrame(follow);
  };
  follow();
};
$('lefty').checked = S.lefty;
$('lefty').onchange = (e) => {
  S.lefty = e.target.checked;
  localStorage.setItem('swing-lefty', S.lefty ? '1' : '0');
  if (S.frames.length && !$('result').hidden) render();
};
$('again').onclick = () => { video.pause(); show('start'); };

renderHistory();
// Pour les tests.
window.swingState = () => ({ frames: S.frames.length, ph: S.ph.map((i) => +S.frames[i]?.t.toFixed(2)), values: S.frames.length ? values() : null, speed: S.frames.length ? Math.max(...handSpeed(S.frames)) : 0 });
