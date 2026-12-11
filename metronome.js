/* Mon Golf — Métronome entièrement réglable.
   Tempo 30–240, tap tempo, nombre de temps, accent réglable temps par temps, subdivisions,
   4 sons, volume, réglages golf prêts à l'emploi et réglages personnels. Marche écran verrouillé
   (iPhone : même en mode silencieux) et continue quand on ferme la fenêtre (pastille en bas). */
'use strict';

const METRO_KEY = 'mongolf-metro-v1';
const METRO_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 21h7l2-14.5a2 2 0 0 0-.7-1.8L13 2h-2L7.2 4.7a2 2 0 0 0-.7 1.8z"/><path d="M12 17 16 7"/><circle cx="14.4" cy="10.6" r="1" fill="currentColor"/></svg>';
const METRO_PRESETS = [
  { n: 'Putting', bpm: 70, beats: 2, sub: 1, pat: [2, 1] },
  { n: 'Petit jeu', bpm: 66, beats: 2, sub: 1, pat: [2, 1] },
  { n: 'Swing 3 : 1', bpm: 210, beats: 4, sub: 1, pat: [1, 1, 1, 2] },
];
const METRO_SOUNDS = [['clic', 'Clic'], ['bois', 'Bois'], ['cloche', 'Cloche'], ['bip', 'Bip']];

const MT = {
  st: { bpm: 70, beats: 4, sub: 1, pat: [2, 1, 1, 1], sound: 'clic', vol: 0.8, mine: [] },
  run: false, ctx: null, out: null, next: 0, beat: 0, subi: 0, total: 0, q: [], timer: 0, raf: 0, wake: null,
  vis: { n: 0, t: 0 }, taps: [], open: false,
};
try {
  const s = JSON.parse(localStorage.getItem(METRO_KEY));
  if (s) Object.assign(MT.st, s);
} catch {}
const mtClamp = (v, a, b) => Math.min(b, Math.max(a, v));
function mtFix() {
  const s = MT.st;
  s.bpm = mtClamp(Math.round(+s.bpm) || 70, 30, 240); s.beats = mtClamp(Math.round(+s.beats) || 4, 1, 12);
  s.sub = [1, 2, 3, 4].includes(+s.sub) ? +s.sub : 1; s.vol = mtClamp(+s.vol || 0.8, 0.05, 1);
  if (!METRO_SOUNDS.some(([k]) => k === s.sound)) s.sound = 'clic';
  if (!Array.isArray(s.pat)) s.pat = [];
  s.pat = Array.from({ length: s.beats }, (_, i) => (s.pat[i] === 0 || s.pat[i] === 1 || s.pat[i] === 2 ? s.pat[i] : i === 0 ? 2 : 1));
  if (!Array.isArray(s.mine)) s.mine = [];
}
mtFix();
const mtSave = () => { try { localStorage.setItem(METRO_KEY, JSON.stringify(MT.st)); } catch {} };
const mtName = (b) => (b < 40 ? 'Grave' : b < 60 ? 'Largo' : b < 66 ? 'Larghetto' : b < 76 ? 'Adagio' : b < 108 ? 'Andante' : b < 120 ? 'Moderato' : b < 168 ? 'Allegro' : b < 200 ? 'Presto' : 'Prestissimo');

/* ---------- sons ---------- */
function mtTone(t, f, dur, vol, type, f2) {
  const c = MT.ctx, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(MT.out); o.start(t); o.stop(t + dur + 0.02);
}
function mtClick(t, level, sub) { // level : 2 accent, 1 normal ; sub : subdivision (plus doux, plus grave)
  const k = sub ? 0.45 : 1, a = level === 2;
  switch (MT.st.sound) {
    case 'bois': mtTone(t, a ? 1500 : sub ? 760 : 1000, 0.07, 0.9 * k, 'triangle', a ? 900 : 600); break;
    case 'cloche': mtTone(t, a ? 1320 : sub ? 660 : 880, 0.42, 0.6 * k, 'sine'); mtTone(t, (a ? 1320 : sub ? 660 : 880) * 2.76, 0.18, 0.2 * k, 'sine'); break;
    case 'bip': mtTone(t, a ? 880 : sub ? 330 : 440, 0.09, 0.7 * k, 'sine'); break;
    default: mtTone(t, a ? 2000 : sub ? 1000 : 1400, 0.03, 0.9 * k, 'square'); // clic
  }
}

/* ---------- moteur (planification en avance sur l'horloge audio : aucun battement perdu) ---------- */
function mtSchedule() {
  const c = MT.ctx, s = MT.st;
  while (MT.next < c.currentTime + 0.12) {
    const lvl = s.pat[MT.beat % s.beats];
    if (MT.subi === 0) { if (lvl) mtClick(MT.next, lvl, false); MT.q.push({ t: MT.next, i: MT.beat % s.beats, n: MT.total++ }); }
    else mtClick(MT.next, 1, true);
    MT.next += 60 / s.bpm / s.sub;
    if (++MT.subi >= s.sub) { MT.subi = 0; MT.beat = (MT.beat + 1) % s.beats; }
  }
}
async function mtStart() {
  if (MT.run) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  if (!MT.ctx) MT.ctx = new (window.AudioContext || window.webkitAudioContext)();
  try { await MT.ctx.resume(); } catch {}
  MT.out = MT.ctx.createGain(); MT.out.gain.value = MT.st.vol; MT.out.connect(MT.ctx.destination);
  MT.next = MT.ctx.currentTime + 0.08; MT.beat = 0; MT.subi = 0; MT.total = 0; MT.q = []; MT.vis = { n: 0, t: MT.next };
  MT.run = true; MT.timer = setInterval(mtSchedule, 25); mtSchedule();
  mtFrame(); mtUI();
  try { MT.wake = await navigator.wakeLock.request('screen'); } catch {}
}
function mtStop() {
  if (!MT.run) return;
  MT.run = false; clearInterval(MT.timer); cancelAnimationFrame(MT.raf);
  try { MT.out.disconnect(); } catch {}
  MT.wake?.release?.().catch?.(() => {}); MT.wake = null;
  mtUI(); mtPose(0, -1);
}
document.addEventListener('visibilitychange', async () => { // l'écran se rallume : reprendre le verrou d'écran
  if (document.visibilityState === 'visible' && MT.run && !MT.wake) { try { MT.wake = await navigator.wakeLock.request('screen'); } catch {} }
});

/* ---------- affichage ---------- */
const mtEl = (id) => document.getElementById(id);
function mtPose(n, hit) {
  const arm = mtEl('mt-arm'); if (arm) arm.setAttribute('transform', `rotate(${(n * 30).toFixed(2)} 100 112)`);
  document.querySelectorAll('.mt-dot').forEach((d, i) => d.classList.toggle('hit', i === hit));
}
function mtFrame() {
  if (!MT.run) return;
  const now = MT.ctx.currentTime - (MT.ctx.outputLatency || 0), spb = 60 / MT.st.bpm;
  while (MT.q.length && MT.q[0].t <= now) MT.vis = MT.q.shift();
  if (MT.vis.t != null && MT.vis.i != null) {
    const frac = mtClamp((now - MT.vis.t) / spb, 0, 1), ph = MT.vis.n + frac; // un extrême du pendule à chaque battement
    mtPose(Math.cos(Math.PI * ph), frac < 0.35 ? MT.vis.i : -1);
  }
  const pill = mtEl('mt-pill'); if (pill) pill.classList.toggle('flash', MT.vis.i === 0 && now - MT.vis.t < 0.08);
  MT.raf = requestAnimationFrame(mtFrame);
}
function mtDots() {
  const s = MT.st;
  mtEl('mt-dots').innerHTML = s.pat.map((l, i) => `<button class="mt-dot l${l}" data-i="${i}" aria-label="Temps ${i + 1} : ${['muet', 'normal', 'accentué'][l]}"><span>${i + 1}</span></button>`).join('');
}
function mtUI() {
  const s = MT.st;
  const bpm = mtEl('mt-bpm'); if (bpm && document.activeElement !== bpm) bpm.value = s.bpm;
  const set = (id, fn) => { const e = mtEl(id); if (e) fn(e); };
  set('mt-name', (e) => { e.textContent = mtName(s.bpm); });
  set('mt-slider', (e) => { e.value = s.bpm; });
  set('mt-vol', (e) => { e.value = s.vol; });
  set('mt-beats', (e) => { e.textContent = s.beats; });
  set('mt-go', (e) => { e.textContent = MT.run ? 'Arrêter' : 'Démarrer'; e.classList.toggle('on', MT.run); });
  document.querySelectorAll('[data-sub]').forEach((b) => b.classList.toggle('on', +b.dataset.sub === s.sub));
  document.querySelectorAll('[data-snd]').forEach((b) => b.classList.toggle('on', b.dataset.snd === s.sound));
  mtDots(); mtPill();
}
function mtPill() {
  let p = mtEl('mt-pill');
  const show = MT.run && !MT.open;
  if (!show) { p?.classList.remove('on'); return; }
  if (!p) {
    p = document.createElement('div'); p.id = 'mt-pill'; p.className = 'mt-pill';
    p.innerHTML = `<button class="mt-p-open" data-a="metro">${METRO_ICON}<b id="mt-p-bpm"></b><span>BPM</span></button><button class="mt-p-stop" data-a="metro-stop" aria-label="Arrêter le métronome">Arrêter</button>`;
    document.body.appendChild(p);
  }
  mtEl('mt-p-bpm').textContent = MT.st.bpm; requestAnimationFrame(() => p.classList.add('on'));
}

/* ---------- réglages ---------- */
function mtApply(patch) {
  Object.assign(MT.st, patch); mtFix(); mtSave();
  if (MT.out) MT.out.gain.value = MT.st.vol;
  mtUI();
}
const mtSetBpm = (v) => mtApply({ bpm: v });
function mtTap() {
  const now = performance.now(), t = MT.taps;
  if (t.length && now - t[t.length - 1] > 2000) t.length = 0;
  t.push(now); if (t.length > 6) t.shift();
  if (t.length >= 2) { const d = (t[t.length - 1] - t[0]) / (t.length - 1); mtSetBpm(60000 / d); }
}
function mtPreset(p) { mtApply({ bpm: p.bpm, beats: p.beats, sub: p.sub, pat: p.pat.slice() }); }

function openMetro() {
  MT.open = true; mtPill();
  const st = MT.st;
  openSheet(sheetHead('Métronome', '', 'Fermer') + `
    <div class="mt-wrap">
      <div class="mt-stage">
        <svg viewBox="0 0 200 124" aria-hidden="true"><path d="M30 118h140" stroke="var(--text3)" stroke-width="3" stroke-linecap="round"/>
          <g id="mt-arm" transform="rotate(30 100 112)"><line x1="100" y1="112" x2="100" y2="22" stroke="var(--text2)" stroke-width="3" stroke-linecap="round"/><circle cx="100" cy="34" r="10" fill="var(--accent)"/></g>
          <circle cx="100" cy="112" r="5" fill="var(--text)"/></svg>
        <div class="mt-read"><button class="mt-step" id="mt-m" aria-label="Moins vite">−</button>
          <div class="mt-num"><input id="mt-bpm" type="number" inputmode="numeric" min="30" max="240" value="${st.bpm}" aria-label="Battements par minute"><span id="mt-name"></span></div>
          <button class="mt-step" id="mt-p" aria-label="Plus vite">+</button></div>
      </div>
      <input id="mt-slider" class="mt-range" type="range" min="30" max="240" step="1" value="${st.bpm}" aria-label="Tempo">
      <div class="mt-btns"><button class="btn" id="mt-go"></button><button class="btn gray" id="mt-tap">Tap tempo</button></div>

      <div class="gh">Réglages golf</div>
      <div class="mt-chips" id="mt-presets">${METRO_PRESETS.map((p, i) => `<button class="chip" data-p="${i}"><b>${p.n}</b><span>${p.bpm} BPM · ${p.beats} temps</span></button>`).join('')}</div>
      <p class="foot">Points de départ, tout se règle ensuite. « Swing 3 : 1 » : montée sur les temps 1, 2, 3 et impact sur le temps 4 (accentué).</p>

      <div class="gh">Mesure</div>
      <div class="group plain">
        <div class="field"><label>Nombre de temps</label><span class="mt-stepper"><button id="mt-bm" aria-label="Un temps de moins">−</button><b id="mt-beats"></b><button id="mt-bp" aria-label="Un temps de plus">+</button></span></div>
        <div class="field col"><label>Accents <small>(touchez un temps : accentué, normal, muet)</small></label><div class="mt-dots" id="mt-dots"></div></div>
        <div class="field col"><label>Subdivision</label><div class="seg">${[[1, 'Noires'], [2, 'Croches'], [3, 'Triolets'], [4, 'Doubles']].map(([v, l]) => `<button data-sub="${v}">${l}</button>`).join('')}</div></div></div>

      <div class="gh">Son</div>
      <div class="group plain">
        <div class="field col"><div class="seg">${METRO_SOUNDS.map(([k, l]) => `<button data-snd="${k}">${l}</button>`).join('')}</div></div>
        <div class="field"><label for="mt-vol">Volume</label><input id="mt-vol" class="mt-range sm" type="range" min="0.05" max="1" step="0.05" value="${st.vol}"></div></div>

      <div class="gh">Mes réglages</div>
      <div class="group plain" id="mt-mine"></div>
      <div class="btns"><button class="btn tinted" id="mt-save">Enregistrer le réglage actuel</button></div>
      <p class="foot">Le métronome continue quand vous fermez cette fenêtre : une pastille reste en bas de l'écran pour l'arrêter. Sur iPhone, il sonne même en mode silencieux.</p>
    </div>`, () => { MT.open = false; mtPill(); });

  mtUI(); mtMine();
  const hold = (id, d) => { // appui long = défilement rapide
    const b = mtEl(id); let t1, t2;
    const stop = () => { clearTimeout(t1); clearInterval(t2); };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); mtSetBpm(MT.st.bpm + d); t1 = setTimeout(() => { t2 = setInterval(() => mtSetBpm(MT.st.bpm + d), 70); }, 400); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, stop));
  };
  hold('mt-m', -1); hold('mt-p', 1);
  mtEl('mt-slider').oninput = (e) => mtSetBpm(+e.target.value);
  mtEl('mt-bpm').onchange = (e) => mtSetBpm(+e.target.value);
  mtEl('mt-bpm').onkeydown = (e) => { if (e.key === 'Enter') e.target.blur(); };
  mtEl('mt-vol').oninput = (e) => mtApply({ vol: +e.target.value });
  mtEl('mt-go').onclick = () => (MT.run ? mtStop() : mtStart());
  mtEl('mt-tap').onclick = mtTap;
  mtEl('mt-bm').onclick = () => mtApply({ beats: MT.st.beats - 1 });
  mtEl('mt-bp').onclick = () => mtApply({ beats: MT.st.beats + 1 });
  mtEl('mt-dots').onclick = (e) => { const d = e.target.closest('.mt-dot'); if (!d) return; const i = +d.dataset.i, p = MT.st.pat.slice(); p[i] = (p[i] + 2) % 3; mtApply({ pat: p }); }; // 2 → 1 → 0 → 2
  mtEl('mt-presets').onclick = (e) => { const b = e.target.closest('[data-p]'); if (b) mtPreset(METRO_PRESETS[+b.dataset.p]); };
  document.querySelectorAll('[data-sub]').forEach((b) => (b.onclick = () => mtApply({ sub: +b.dataset.sub })));
  document.querySelectorAll('[data-snd]').forEach((b) => (b.onclick = async () => {
    mtApply({ sound: b.dataset.snd });
    if (!MT.run) { // aperçu du son
      try { if (!MT.ctx) MT.ctx = new (window.AudioContext || window.webkitAudioContext)(); await MT.ctx.resume(); } catch { return; }
      const o = MT.out || (MT.out = MT.ctx.createGain()); o.gain.value = MT.st.vol; o.connect(MT.ctx.destination);
      mtClick(MT.ctx.currentTime + 0.03, 2, false); mtClick(MT.ctx.currentTime + 0.35, 1, false);
    }
  }));
  mtEl('mt-save').onclick = () => {
    const n = (prompt('Nom du réglage', `${MT.st.bpm} BPM`) || '').trim().slice(0, 30); if (!n) return;
    const { bpm, beats, sub, pat, sound } = MT.st;
    MT.st.mine.unshift({ n, bpm, beats, sub, pat: pat.slice(), sound }); MT.st.mine = MT.st.mine.slice(0, 20); mtSave(); mtMine();
  };
  mtEl('mt-mine').onclick = (e) => {
    const b = e.target.closest('[data-m]'); if (!b) return; const i = +b.dataset.m, p = MT.st.mine[i]; if (!p) return;
    if (b.dataset.k === 'del') { MT.st.mine.splice(i, 1); mtSave(); mtMine(); } else { mtApply({ bpm: p.bpm, beats: p.beats, sub: p.sub, pat: p.pat.slice(), sound: p.sound || MT.st.sound }); }
  };
}
function mtMine() {
  const el = mtEl('mt-mine'); if (!el) return;
  el.innerHTML = MT.st.mine.length
    ? MT.st.mine.map((p, i) => `<div class="row"><button class="main mt-load" data-m="${i}"><div class="t">${esc(p.n)}</div><div class="s">${p.bpm} BPM · ${p.beats} temps</div></button><button class="mt-del" data-m="${i}" data-k="del" aria-label="Supprimer">${I.x || '✕'}</button></div>`).join('')
    : '<div class="empty">Aucun réglage enregistré.</div>';
}

Object.assign(A, { metro: openMetro, 'metro-stop': mtStop });
