/* Mon Golf — index en direct. Un écran : le trou dessiné, l'index, un appui pour le score.
   Le calcul est dans whs.js. Données : db.whs = { init, initDate, vus, etal, circuit, tee, ouvert } ; chaque partie garde son étalonnage dans r.whs. */
const lvCfg = () => (db.whs ||= { etal: {} });
const fxi = (t) => (t == null ? '—' : (t < 0 ? '+' : '') + (Math.abs(t) / 10).toFixed(1).replace('.', ','));
const pl = (n, s) => `${n} ${s}${n > 1 ? 's' : ''}`;
const lvDec = (v) => (v == null ? '' : String(v).replace('.', ','));
const lvNb = (s) => parseFloat(String(s).replace(',', '.'));
const lvCarte = (r) => { // handicaps des trous inconnus : répartition alternée aller / retour
  const est = r.holes.some((h) => !h.hcp);
  return { id: r.id, date: r.date, sss: r.whs.sss, slope: r.whs.slope, type: r.whs.type, holes: r.holes.map((h, i) => ({ par: h.par, strokes: h.strokes, hcp: est ? (i < 9 ? 2 * i + 1 : 2 * (i - 9) + 2) : h.hcp })) };
};
const lvPlein = (r) => r.holes.every((h) => h.strokes);
function lvHist() { // `vus` : parties jouées avant que l'index soit (re)saisi, donc déjà dedans
  const c = lvCfg(), vus = new Set(c.vus || []);
  return WHS.historique(c.init ?? null, c.initDate || '', [...db.rounds].reverse().filter((r) => r.whs && r.whs.type !== 'amicale' && lvPlein(r) && !vus.has(r.id)).map(lvCarte));
}
const lvDirect = (type) => { const r = db.activeRound; if (!r?.whs) return null; const c = lvCarte(r); if (type) c.type = type; return WHS.direct(c, lvHist(), r.date); };
const lvFixe = (v) => { const c = lvCfg(); c.init = v; c.initDate = isoDay(); c.vus = db.rounds.map((r) => r.id); };

/* L'index calculé alimente aussi « Ma saison » */
const _saveLv = save;
save = function () { const c = db.whs; if (c && c.init !== undefined) { const h = lvHist(); if (h.journal.length) season().index = h.index / 10; } _saveLv.apply(this, arguments); };

/* ================= Le dessin du trou ================= */
const LV_COUL = { fond: '#3f7d4c', fairways: '#6fae62', water: '#5aa9c9', bunkers: '#f0dfae', greens: '#a9dc83' };
let lvPlan = null, lvPlanCle = '';
async function lvCharge() { // le tracé du golf, s'il est dans la base
  const r = db.activeRound, cle = r?.courseKey || ''; if (!r || (lvPlan && lvPlanCle === cle)) return;
  lvPlan = null; lvPlanCle = cle;
  try { if (r.mapped) { await ensureCourse(); lvPlan = curCourse; } else if (cle) { if (!S.index) await loadIndex(); const e = S.index.find((c) => c.id === cle); if (e?.mapped) lvPlan = await loadCourse(e); } } catch {}
  if (lvPlan && lvEl.classList.contains('on')) lvDessine(true);
}
function lvSvg(W, H, haut, bas, ligne) { // départ en bas, drapeau en haut ; sans ligne : vue d'ensemble du golf
  const c = lvPlan, rect = `<rect width="${W}" height="${H}" fill="${LV_COUL.fond}"/>`, svg = (x) => `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${rect}${x}</svg>`;
  const drapeau = (x, y) => `<path d="M${x} ${y}v-34l20 8-20 8" fill="#e8402a" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>`;
  if (!c) { const y = (haut + bas) / 2; return svg(`<ellipse cx="${W / 2}" cy="${y}" rx="${W * .62}" ry="${(bas - haut) * .62}" fill="${LV_COUL.fairways}"/><ellipse cx="${W / 2}" cy="${y}" rx="${W * .3}" ry="${(bas - haut) * .24}" fill="${LV_COUL.greens}"/>${drapeau(W / 2, y)}`); }
  const tous = c.fairways.flat(), T = ligne ? [ligne[0].lat, ligne[0].lon] : [0, 1].map((k) => { const v = tous.map((p) => p[k]); return (Math.min(...v) + Math.max(...v)) / 2; });
  const k = Math.cos(T[0] * Math.PI / 180), m = (p) => [(p[1] - T[1]) * k * 111320, (p[0] - T[0]) * 111320];
  const e = ligne ? m([ligne.at(-1).lat, ligne.at(-1).lon]) : [1, 0], an = Math.atan2(e[0], e[1]), long = Math.hypot(...e);
  const s = ligne ? Math.min(2, (bas - haut) / long) : H / 1700, y0 = ligne ? (haut + bas + s * long) / 2 : (haut + bas) / 2;
  const q = (p) => { const [x, y] = m(p); return [W / 2 + s * (x * Math.cos(an) - y * Math.sin(an)), y0 - s * (x * Math.sin(an) + y * Math.cos(an))]; }, f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  const forme = (o) => { // contours adoucis : on passe par le milieu de chaque segment
    const z = o.map(q); if (z.length < 3 || z.every((p) => p[0] < -20) || z.every((p) => p[0] > W + 20) || z.every((p) => p[1] < -20) || z.every((p) => p[1] > H + 20)) return '';
    const mi = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = z.length; return `M${f(mi(z[n - 1], z[0]))}${z.map((p, i) => `Q${f(p)} ${f(mi(p, z[(i + 1) % n]))}`).join('')}Z`; };
  const couche = (nom, g) => `<path d="${(c[nom] || []).map(forme).join('')}" fill="${LV_COUL[nom]}" stroke="${LV_COUL[nom]}" stroke-width="${g}" stroke-linejoin="round"/>`;
  const l = ligne ? ligne.map((p) => q([p.lat, p.lon])) : [];
  return svg(couche('fairways', 7) + couche('water', 5) + couche('bunkers', 2) + couche('greens', 5)
    + (ligne ? `<path d="M${l.map(f).join('L')}" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/><circle cx="${l[0][0]}" cy="${l[0][1]}" r="6" fill="#fff"/>${drapeau(...l.at(-1))}` : ''));
}
let lvDessin = '';
function lvDessine(force) {
  const r = db.activeRound, h = r.holes[S.hole], W = lvEl.clientWidth, H = lvEl.clientHeight, cle = [r.id, S.hole, W, H, !!lvPlan, lvFini()].join();
  if (cle === lvDessin && !force) return; lvDessin = cle;
  const haut = $('.lv-haut', lvEl).getBoundingClientRect().bottom + 46, bas = Math.max($('.lv-bas', lvEl).getBoundingClientRect().top - 22, H * .68);
  const g = lvPlan && r.mapped && h.gref != null ? roundHoleData(S.hole) : null, d = el('lv-plan', lvSvg(W, H, haut, Math.max(bas, haut + 60), g?.line)), vieux = $$('.lv-plan', lvEl);
  lvEl.prepend(...vieux, d); setTimeout(() => vieux.forEach((v) => v.remove()), 450);
}

/* ================= L'écran ================= */
const lvEl = document.createElement('section'); lvEl.className = 'live'; lvEl.id = 'live'; lvEl.innerHTML = '<div class="lv-voile"></div><div class="lv-ui"></div>'; document.body.append(lvEl);
let lvCorrige = false, lvDernier = null; // correction d'une carte pleine ; dernier score noté, pour « Annuler »
const lvFini = () => lvPlein(db.activeRound) && !lvCorrige;
function openLive() {
  const r = db.activeRound; if (!r?.whs) return sheetLive();
  lvCorrige = false; lvDernier = null; const i = r.holes.findIndex((h) => !h.strokes); S.hole = i < 0 ? r.holes.length - 1 : i;
  lvCfg().ouvert = true; save(); keepAwake(); lvEl.classList.add('on'); document.body.classList.add('lv-open'); lvDraw(); lvCharge();
}
function lvFerme() { lvEl.classList.remove('on'); document.body.classList.remove('lv-open'); }
function closeLive() { lvCfg().ouvert = false; save(); lvFerme(); if (S.play) updatePlay(); else render(); }
function lvPhrase(x) {
  if (x.avant == null) return 'Votre premier index';
  if (x.reste === x.trous.length) return 'Votre index si vous jouez à votre niveau';
  return x.apres < x.avant ? `Votre index baisse de ${fxi(x.avant - x.apres)}` : x.apres > x.avant ? `Votre index monte de ${fxi(x.apres - x.avant)}` : 'Votre index ne bouge pas';
}
function lvDraw() {
  const r = db.activeRound, x = lvDirect(); if (!x) return;
  const fini = lvFini(), i = S.hole, h = r.holes[i], n = r.holes.length, d = lvDernier;
  $('.lv-ui', lvEl).innerHTML = `<div class="lv-haut"><header><button data-a="lv-close" aria-label="Fermer">✕</button><button data-a="lv-menu" aria-label="Options"><svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></button></header>
      <div class="lv-trou"><button data-a="lv-prev" aria-label="Trou précédent" ${i || fini ? '' : 'disabled'}>‹</button><span>${fini ? `Terminé · ${rStrokes(r)} coups` : `Trou ${i + 1} · Par ${h.par}`}</span><button data-a="lv-next" aria-label="Trou suivant" ${fini || (i === n - 1 && !lvPlein(r)) ? 'disabled' : ''}>›</button></div>
      <strong id="lv-index" aria-live="polite">${fxi(x.apres)}</strong><p>${fini && x.avant != null ? 'Votre nouvel index' : lvPhrase(x)}</p></div>
    <div class="lv-bas">${fini ? lvFin(x) : `<div class="lv-scores">${Array.from({ length: 15 }, (_, k) => `<button data-a="lv-score" data-v="${k + 1}" class="${h.strokes === k + 1 ? 'on' : ''}">${k + 1}</button>`).join('')}</div>
      ${d && r.holes[d.i].strokes ? `<button class="lv-note" data-a="lv-annule">Trou ${d.i + 1} : ${pl(r.holes[d.i].strokes, 'coup')} · <b>Annuler</b></button>` : '<div class="lv-note">Touchez votre score</div>'}`}</div>`;
  const s = $('.lv-scores', lvEl); if (s) { const b = s.children[Math.max(3, h.strokes || x.trous[i].moi) - 1]; s.scrollLeft = b.offsetLeft + b.offsetWidth / 2 - s.clientWidth / 2; }
  lvDessine();
}
function lvFin(x) { // sous 11,5, une compétition peut compter plus qu'une partie entre amis
  const y = lvDirect('compet'), plus = y.apres !== x.apres;
  return `${x.avant == null ? '' : `<div class="lv-av"><span>Avant<b>${fxi(x.avant)}</b></span><span>Après<b>${fxi(x.apres)}</b></span></div>`}
    <button class="lv-oui" data-a="lv-compte" data-v="certif">Compter cette partie</button>${plus ? `<button class="lv-oui" data-a="lv-compte" data-v="compet">C'était une compétition : ${fxi(y.apres)}</button>` : ''}
    <button class="lv-non" data-a="lv-compte" data-v="amicale">Ne pas la compter</button>`;
}
addEventListener('resize', () => { if (lvEl.classList.contains('on') && db.activeRound) lvDraw(); });

/* ================= Réglages, demandés une seule fois ================= */
const lvCarteDe = (c) => ETAL.r7743283.find((k) => k.id === c.circuit);
function lvLance(k, t, e) { // k : parcours connu (ou null), t : départs, e : { sss, slope }
  const c = lvCfg();
  if (!db.activeRound) startRound(S.index?.find((z) => z.id === 'r7743283') || { id: 'r7743283', name: 'Golf de Montgriffon' }, null, null, k.holes.length);
  const a = db.activeRound;
  if (k && !played(a).length) { a.course = k.golf; a.group = ''; a.mapped = k.gps; curCourse = null; S.hole = 0;
    a.holes = k.holes.map((h, j) => ({ par: h.par, parEst: false, hcp: h.hcp, dist: t ? t.m[j] : null, gref: h.gref, strokes: 0, putts: 0, shots: [] })); }
  else if (k) a.holes.forEach((h, j) => { h.par = k.holes[j].par; h.hcp = k.holes[j].hcp; h.parEst = false; if (t) h.dist = t.m[j]; });
  a.whs = { circuit: k?.id || null, tee: t?.nom || null, sss: e.sss, slope: e.slope, type: 'certif' };
  if (k) { c.circuit = k.id; if (t) c.tee = t.nom; }
  lvPlan = null; save(); if (S.play) closePlay(); S.tab = 'round'; render(); openLive();
}
function lvJouer() { // tout est connu : on joue tout de suite
  if (db.activeRound?.whs) return openLive();
  const c = lvCfg(), k = lvCarteDe(c), t = k?.tees.find((z) => z.nom === c.tee), e = k && (c.etal[k.id + (t ? '|' + t.nom : '')] || t);
  if (db.activeRound || c.init === undefined || !e) return sheetLive();
  lvLance(k, t, e);
}
function sheetLive() {
  const c = lvCfg(), r = db.activeRound, fige = !!(r && played(r).length), mont = !r || r.courseKey === 'r7743283', cle = r ? `${r.courseKey || r.course}|${r.holes.length}` : '';
  let cartes = mont ? ETAL.r7743283 : []; // partie déjà commencée : seul le parcours dans le même ordre convient
  if (fige && mont) cartes = cartes.filter((k) => k.id === (r.whs?.circuit || (r.holes.length === 9 ? 'foret' : 'lacs-hiver')));
  let k = cartes.find((z) => z.id === (r?.whs?.circuit || c.circuit)) || cartes[0], tee = r?.whs?.tee || c.tee || 'Jaunes', index = lvDec(db.season?.index);
  const draw = () => {
    const t = k?.tees.find((z) => z.nom === tee) || k?.tees[1], ce = k ? k.id + (t ? '|' + t.nom : '') : cle, v = c.etal[ce] || t || {};
    const champs = `<div class="group plain"><div class="field"><label for="ls-s">SSS</label><input id="ls-s" inputmode="decimal" placeholder="ex. 70,5" value="${lvDec(v.sss)}"></div><div class="field"><label for="ls-p">Slope</label><input id="ls-p" inputmode="numeric" placeholder="ex. 130" value="${lvDec(v.slope)}"></div></div>`;
    openSheet(sheetHead('Jouer', '', 'Annuler') + `<div id="ls">
      ${c.init === undefined ? `<div class="group plain"><div class="field"><label for="ls-i">Mon index</label><input id="ls-i" inputmode="decimal" placeholder="aucun" value="${index}"></div></div><p class="foot">Pour que vos parties comptent à la ffgolf, déclarez-les dans son application avant le départ.</p>` : ''}
      ${cartes.length ? `<div class="group plain">${cartes.map((z, i) => `<button class="row" data-c="${i}" aria-pressed="${z === k}"><div class="main"><div class="t">${z.nom}</div></div>${z === k ? '<span class="lv-ok">✓</span>' : ''}</button>`).join('')}</div>` : ''}
      ${t ? `<div class="gh">Départs</div><div class="lv-tees">${k.tees.map((z) => `<button data-t="${z.nom}" class="${z === t ? 'on' : ''}"><i style="background:${z.coul}"></i>${z.nom}</button>`).join('')}</div>
        <details class="lv-plus"><summary>Corriger les valeurs du parcours</summary>${champs}</details>` : `<div class="gh">À recopier de la carte du club</div>${champs}`}
      <div class="btns"><button class="btn" id="ls-go">${r ? 'Continuer' : 'Commencer'}</button></div></div>`);
    const garde = () => { if ($('#ls-i')) index = $('#ls-i').value; };
    $$('#ls [data-c]').forEach((z) => (z.onclick = () => { garde(); k = cartes[+z.dataset.c]; draw(); }));
    $$('#ls [data-t]').forEach((z) => (z.onclick = () => { garde(); tee = z.dataset.t; draw(); }));
    $('#ls-go').onclick = () => {
      garde(); const i = lvNb(index); if (c.init === undefined && index.trim() && !(i >= -10 && i <= 54)) return toast('Index attendu entre 0 et 54');
      const e = WHS.normalise(lvNb($('#ls-s').value), lvNb($('#ls-p').value), k ? k.holes.length : r.holes.length);
      if (!(e.sss >= 45 && e.sss <= 85)) return toast('Le SSS est sur la carte du club, à côté de vos départs');
      if (!(e.slope >= 55 && e.slope <= 155)) return toast('Le slope est un nombre entre 55 et 155');
      if (c.init === undefined) lvFixe(index.trim() ? i : null);
      if (!t || e.sss !== t.sss || e.slope !== t.slope) c.etal[ce] = e; else delete c.etal[ce];
      closeSheet(); lvLance(k, t, e);
    };
  };
  draw();
}
function sheetLvMenu() {
  const r = db.activeRound, l = (a, t, s = '') => `<button class="row" data-a="${a}"><div class="main"><div class="t" ${s}>${t}</div></div></button>`;
  openSheet(sheetHead('Options') + `<div class="group plain">${r.mapped ? l('lv-gps', 'Plan GPS du trou') : ''}${l('lv-setup', played(r).length ? 'Changer de départs' : 'Changer de parcours ou de départs')}${l('lv-stop', 'Arrêter la partie ici')}${l('abandon', 'Abandonner la partie', 'style="color:var(--red)"')}</div><p class="foot">Dessin des trous : © contributeurs OpenStreetMap.</p>`);
}
function sheetIndex() {
  const h = lvHist(), best = new Set(WHS.retenues(h.lignes).map((l) => l.id)), noms = Object.fromEntries(db.rounds.map((r) => [r.id, r]));
  openSheet(sheetHead('Mon index') + `<div class="lv-hh">${fxi(h.index)}</div>
    ${h.journal.length ? `<div class="gh">Mes parties</div><div class="group plain">${[...h.journal].reverse().map((j) => `<div class="row"><div class="main"><div class="t">${esc(noms[j.id].course)}</div><div class="s">${fmtDay(j.date, { day: 'numeric', month: 'long' })} · ${rStrokes(noms[j.id])} coups${best.has(j.id) ? '' : ' · ne compte pas'}</div></div><span class="v">${fxi(j.apres)}</span></div>`).join('')}</div>` : ''}
    <div class="gh">La ffgolf affiche un autre index ?</div><div class="group plain"><div class="field"><label for="lh-i">Mon index ffgolf</label><input id="lh-i" inputmode="decimal" placeholder="ex. 31,4"></div></div>
    <div class="btns"><button class="btn gray" data-a="lv-init">Corriger mon index</button></div>`);
}

/* ================= Branchements dans l'application ================= */
const lvBande = () => {
  const r = db.activeRound, c = lvCfg(), x = lvDirect(), h = lvHist(), k = lvCarteDe(c), n = r ? played(r).length : 0;
  const sous = x ? (n === r.holes.length ? 'Partie terminée' : `Trou ${r.holes.findIndex((z) => !z.strokes) + 1}`) : r ? 'Suivre cette partie' : k ? `${k.nom}${k.tees.length && c.tee ? ', départs ' + c.tee.toLowerCase() : ''}` : 'Mont Griffon';
  return `<div class="lv-bande"><button data-a="lv-index"><small>Mon index</small><b>${fxi(x ? x.apres : h.index ?? (c.init === undefined && db.season?.index ? Math.round(lvNb(db.season.index) * 10) : null))}</b><span>${sous}</span></button><button class="lv-go" data-a="lv-jouer">${x ? 'Reprendre' : r ? 'Suivre' : 'Jouer'}</button></div>`;
};
const _vRoundLv = vRound;
vRound = function () { const h = _vRoundLv(); return h.replace(db.activeRound ? '<div class="card hole mt" id="holecard">' : '<div class="search">', (m) => lvBande() + m); };
const lvPill = document.createElement('button'); lvPill.className = 'lv-pill'; lvPill.dataset.a = 'lv-jouer'; $('#play').append(lvPill);
const _updatePlayLv = updatePlay;
updatePlay = function () { _updatePlayLv(); const x = lvDirect(); lvPill.hidden = !x; if (x) lvPill.innerHTML = `<small>Index</small><b>${fxi(x.apres)}</b>`; };
const _finishLv = finishRound;
finishRound = function (choix) {
  const r = db.activeRound; if (!r?.whs) return _finishLv();
  const plein = lvPlein(r); if (plein && !choix) { if (S.play) closePlay(); closeSheet(); return openLive(); } // carte pleine : compter ou non ?
  if (plein) r.whs.type = choix;
  const x = lvDirect(); _finishLv(); if (db.activeRound) return;
  lvCfg().ouvert = false; lvFerme(); S.tab = 'round'; save(); render();
  toast(!plein ? 'Partie enregistrée. Carte incomplète : votre index ne change pas' : choix === 'amicale' ? 'Partie enregistrée, index inchangé' : `Votre index : ${fxi(x.apres)}. Faites signer la carte !`);
};
const _rvLv = sheetRoundView;
sheetRoundView = function (r) { _rvLv(r); if (r.whs && lvPlein(r) && !(lvCfg().vus || []).includes(r.id)) $('#sheet .btns').insertAdjacentHTML('afterbegin', `<button class="btn gray" data-a="lv-type" data-id="${r.id}">${r.whs.type === 'amicale' ? 'Compter pour mon index' : 'Ne plus compter pour mon index'}</button>`); };
/* Partie suivie : passer un trou ne lui attribue plus le par, sinon l'index serait faux */
for (const k of ['next', 'score-next']) { const f = A[k]; A[k] = (b) => { const r = db.activeRound; if (!r?.whs || cur().strokes) return f(b); if (k === 'next') { S.hole = (S.hole + 1) % r.holes.length; render(); } else { closeSheet(); goHole(S.hole + 1); } }; }
const _seasonLv = A['season-save'];
A['season-save'] = () => { const v = $('#se-index').value; _seasonLv(); if (db.whs && lvHist().journal.length && lvDec(season().index) !== lvDec(v)) toast('Cet index est calculé avec vos parties. Pour le corriger : Partie, Mon index'); };
const lvNote = (i, v) => { const h = db.activeRound.holes[i]; h.strokes = v; h.manual = true; if (v && h.putts >= v) h.putts = v - 1; save(); };
Object.assign(A, {
  'lv-jouer': lvJouer, 'lv-index': sheetIndex, 'lv-close': closeLive, 'lv-menu': sheetLvMenu, 'lv-setup': sheetLive,
  'lv-gps': () => { closeSheet(); closeLive(); openPlay(); },
  'lv-stop': () => { closeSheet(); finishRound(); },
  'lv-prev': () => { if (lvFini()) { lvCorrige = true; S.hole = db.activeRound.holes.length - 1; } else S.hole = Math.max(0, S.hole - 1); lvDernier = null; lvDraw(); },
  'lv-next': () => { const n = db.activeRound.holes.length; if (S.hole === n - 1) lvCorrige = false; else S.hole++; lvDernier = null; lvDraw(); },
  'lv-score': (b) => { const i = S.hole, hs = db.activeRound.holes; lvDernier = { i, avant: hs[i].strokes }; lvNote(i, +b.dataset.v); lvCorrige = false;
    let j = hs.findIndex((h, z) => z > i && !h.strokes); if (j < 0) j = hs.findIndex((h) => !h.strokes); S.hole = j < 0 ? hs.length - 1 : j; lvDraw(); },
  'lv-annule': () => { const d = lvDernier; lvDernier = null; lvNote(d.i, d.avant); S.hole = d.i; lvDraw(); },
  'lv-compte': (b) => finishRound(b.dataset.v),
  'lv-type': (b) => { const r = db.rounds.find((z) => z.id === b.dataset.id); r.whs.type = r.whs.type === 'amicale' ? 'certif' : 'amicale'; save(); closeSheet(); render(); toast(`Votre index : ${fxi(lvHist().index)}`); },
  'lv-init': () => { const v = lvNb($('#lh-i').value); if (!(v >= -10 && v <= 54)) return toast('Index attendu entre 0 et 54'); lvFixe(v); season().index = v; save(); closeSheet(); render(); toast(`Votre index : ${fxi(Math.round(v * 10))}`); },
});
const _abandonLv = A.abandon;
A.abandon = () => { _abandonLv(); if (!db.activeRound) { lvFerme(); if (db.whs) { db.whs.ouvert = false; save(); } render(); } };
render(); if (db.activeRound?.whs && db.whs?.ouvert) { S.tab = 'round'; render(); openLive(); } // l'iPhone a fermé l'app : on reprend au bon trou
