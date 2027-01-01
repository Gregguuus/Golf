/* Mon Golf — index en direct : le trou dessiné, l'index, un appui pour le score.
   Calcul : whs.js. Dessin : trou.js. Cartes des parcours : etalonnages.js.
   Données : db.whs = { init, initDate, vus, circuit, tee, etal, ouvert } ; chaque partie suivie garde son étalonnage dans r.whs. */
const MG = 'r7743283'; // Mont Griffon
const lvCfg = () => (db.whs ||= { etal: {} });
const fxi = (t) => (t == null ? '—' : (t < 0 ? '+' : '') + (Math.abs(t) / 10).toFixed(1).replace('.', ','));
const lvNb = (s) => parseFloat(String(s).replace(',', '.'));
const lvPlein = (r) => r.holes.every((h) => h.strokes);

/* ================= Calcul ================= */
function lvCarte(r) { // handicaps des trous inconnus : répartition alternée aller / retour
  const sans = r.holes.some((h) => !h.hcp);
  return { id: r.id, date: r.date, ...r.whs, holes: r.holes.map((h, i) => ({ par: h.par, strokes: h.strokes, hcp: sans ? (i < 9 ? 2 * i + 1 : 2 * i - 16) : h.hcp })) };
}
function lvHist() { // `vus` : parties déjà comprises dans l'index saisi
  const c = lvCfg(), vus = new Set(c.vus), compte = (r) => r.whs && r.whs.type !== 'amicale' && lvPlein(r) && !vus.has(r.id);
  return WHS.historique(c.init ?? null, c.initDate || '', [...db.rounds].reverse().filter(compte).map(lvCarte));
}
function lvDirect(type) { const r = db.activeRound; if (!r?.whs) return null; const c = lvCarte(r); return WHS.direct({ ...c, type: type || c.type }, lvHist(), r.date); }
function lvFixe(v) { Object.assign(lvCfg(), { init: v, initDate: isoDay(), vus: db.rounds.map((r) => r.id) }); }
function lvTexte(x) { // le chiffre affiché et sa phrase
  if (x.reste === x.trous.length) return x.avant == null ? ['—', 'Votre premier index arrive'] : [fxi(x.avant), 'Votre index au départ'];
  const e = x.apres - x.avant, fin = !x.reste;
  return [fxi(x.apres), x.avant == null ? 'Votre premier index' : fin ? (e ? `Votre nouvel index, au lieu de ${fxi(x.avant)}` : 'Votre index ne bouge pas') : e < 0 ? `Votre index baisserait de ${fxi(-e)}` : e ? `Votre index monterait de ${fxi(e)}` : 'Votre index ne bougerait pas'];
}
const _saveLv = save; // « Ma saison » suit l'index calculé
save = function () { if (db.whs?.init !== undefined) { const h = lvHist(); if (h.journal.length) season().index = h.index / 10; } _saveLv.apply(this, arguments); };

/* ================= L'écran ================= */
const lvEl = el('live', '<div class="lv-voile"></div><div class="lv-ui"></div>'); document.body.append(lvEl);
const lv = { golf: null, corrige: false, autres: null, dernier: null, dessin: '' }; // dernier : score qu'« Annuler » efface
const lvOuvert = () => lvEl.classList.contains('on');
const lvFini = () => lvPlein(db.activeRound) && !lv.corrige;
function openLive(trou) {
  const r = db.activeRound, vide = r.holes.findIndex((h) => !h.strokes), n = r.holes.length;
  S.hole = trou ?? (vide < 0 ? n - 1 : vide); Object.assign(lv, { corrige: trou != null, autres: null, dernier: null, dessin: '' });
  lvCfg().ouvert = true; save(); keepAwake(); lvEl.classList.add('on'); document.body.classList.add('lv-open'); lvDraw(); lvCharge();
}
function lvCache() { lvCfg().ouvert = false; lvEl.classList.remove('on'); document.body.classList.remove('lv-open'); }
async function lvCharge() { // tracé du golf, s'il est dans la base
  const r = db.activeRound; lv.golf = null;
  try { if (!S.index) await loadIndex(); const e = S.index.find((c) => c.id === r.courseKey); if (e?.mapped) { lv.golf = await loadCourse(e); if (r.mapped) curCourse = lv.golf; } } catch {}
  if (lv.golf && lvOuvert() && db.activeRound === r) { lv.dessin = ''; lvDessine(); }
}
function lvDessine() {
  const r = db.activeRound, W = lvEl.clientWidth, H = lvEl.clientHeight, cle = [S.hole, W, H].join(); if (cle === lv.dessin) return; lv.dessin = cle;
  const g = lv.golf && r.mapped && r.holes[S.hole].gref != null ? roundHoleData(S.hole) : null, vieux = $$('.lv-plan', lvEl);
  const haut = $('.lv-haut', lvEl).getBoundingClientRect().bottom + 50, bas = H - $('.lv-scores', lvEl)?.parentNode.offsetHeight - 24 || H * .7;
  lvEl.prepend(...vieux, el('lv-plan', Trou.svg({ golf: lv.golf, ligne: g?.line.map((p) => [p.lat, p.lon]), W, H, haut, bas })));
  setTimeout(() => vieux.forEach((v) => v.remove()), 450);
}
function lvScores(par, s) { // six scores courants ; « + » montre les autres
  const proches = [0, 1, 2, 3, 4, 5].map((k) => par - 1 + k), loin = Array.from({ length: 12 }, (_, k) => k + 1).filter((v) => !proches.includes(v)), v = Math.min(s, 12), ouvert = lv.autres ?? (s > 0 && !proches.includes(v));
  return `<div class="lv-scores">${(ouvert ? loin : proches).map((k) => `<button data-a="lv-score" data-v="${k}" class="${k === v ? 'on' : ''}">${k}</button>`).join('')}<button class="plus" data-a="lv-autres" aria-label="${ouvert ? 'Scores courants' : 'Autres scores'}">${ouvert ? '‹' : '+'}</button></div>`;
}
function lvDraw() {
  const r = db.activeRound, x = lvDirect(), h = r.holes[S.hole], fini = lvFini(), d = lv.dernier, [nombre, phrase] = lvTexte(x), compet = fini ? lvDirect('compet').apres : 0;
  const compte = (type, texte, cls = 'lv-oui') => `<button class="${cls}" data-a="lv-compte" data-v="${type}">${texte}</button>`;
  $('.lv-ui', lvEl).innerHTML = `<div class="lv-haut"><header><button data-a="lv-close" aria-label="Fermer">✕</button>
      <button class="lv-titre" data-a="lv-carte" aria-label="Voir ma carte">${fini ? `Terminé · ${rStrokes(r)} coups` : `Trou ${S.hole + 1} · Par ${h.par}`}<i></i></button>
      <button data-a="lv-menu" aria-label="Options">•••</button></header>
      <strong id="lv-index" aria-live="polite">${nombre}</strong><p>${phrase}</p></div>
    <div class="lv-bas">${fini ? compte('certif', 'Compter cette partie') + (compet !== x.apres ? compte('compet', `C'était une compétition : ${fxi(compet)}`) : '') + compte('amicale', 'Ne pas la compter', 'lv-note')
      : lvScores(h.par, h.strokes) + (d ? `<button class="lv-note" data-a="lv-annule">Trou ${d.i + 1} : ${r.holes[d.i].strokes} · <b>Annuler</b></button>` : `<div class="lv-note">${h.strokes ? 'Touchez le bon score' : 'Touchez votre score'}</div>`)}</div>`;
  lvDessine();
}
addEventListener('resize', () => { if (lvOuvert()) lvDraw(); });
const lvGrille = (r) => `<div class="lv-grille">${r.holes.map((h, i) => `<button data-a="lv-trou" data-i="${i}" aria-label="Trou ${i + 1}, ${h.strokes ? h.strokes + ' coups' : 'pas encore joué'}"><small>${i + 1}</small>${h.strokes || ''}</button>`).join('')}</div>`;

/* ================= Avant de jouer ================= */
function lvLance(k, t, e) { // k : parcours de Mont Griffon ou null, t : départs, e : { sss, slope }
  const c = lvCfg();
  if (!db.activeRound) startRound(S.index?.find((z) => z.id === MG) || { id: MG, name: 'Golf de Montgriffon' }, null, null, k.holes.length);
  const r = db.activeRound;
  if (k) {
    const neuve = !played(r).length; Object.assign(c, { circuit: k.id, tee: t.nom });
    if (neuve) { Object.assign(r, { course: k.golf, group: '', mapped: k.gps }); r.holes = k.holes.map((h) => ({ gref: h.gref, strokes: 0, putts: 0, shots: [] })); }
    r.holes.forEach((h, j) => Object.assign(h, { par: k.holes[j].par, hcp: k.holes[j].hcp, parEst: false, dist: t.m[j] }));
  }
  r.whs = { circuit: k?.id || null, tee: t?.nom || null, sss: e.sss, slope: e.slope, type: 'certif' };
  save(); if (S.play) closePlay(); S.tab = 'round'; render(); openLive();
}
function lvJouer() { // tout est déjà connu : on joue
  const c = lvCfg(), r = db.activeRound, k = ETAL[MG].find((z) => z.id === c.circuit), t = k?.tees.find((z) => z.nom === c.tee);
  if (r?.whs) openLive(); else if (r || c.init === undefined || !t) sheetLive(); else lvLance(k, t, t);
}
function sheetLive() {
  const c = lvCfg(), r = db.activeRound, n = r?.holes.length, cle = r && `${r.courseKey || r.course}|${n}`, demande = c.init === undefined, commencee = r && played(r).length;
  // Partie déjà commencée : seul le parcours joué dans le même ordre convient
  const choix = r && r.courseKey !== MG ? [] : ETAL[MG].filter((k) => !commencee || k.id === (r.whs?.circuit || (n === 9 ? 'foret' : 'lacs-hiver')));
  let k = choix.find((z) => z.id === (r?.whs?.circuit || c.circuit)) || choix[0], tee = r?.whs?.tee || c.tee || 'Jaunes', index = String(db.season?.index ?? '').replace('.', ',');
  const champ = (id, nom, ex, v = '') => `<div class="field"><label for="${id}">${nom}</label><input id="${id}" inputmode="decimal" placeholder="${ex}" value="${String(v).replace('.', ',')}"></div>`;
  const draw = () => {
    const e = c.etal?.[cle] || {};
    openSheet(sheetHead(r ? 'Ma partie' : 'Jouer', '', 'Annuler') + `<div id="ls">${demande ? `<div class="group plain">${champ('ls-i', 'Mon index', 'aucun', index)}</div>` : ''}
      ${k ? `<div class="lv-choix">${choix.map((z, i) => `<button data-c="${i}" aria-pressed="${z === k}">${z.nom}<small>${z.detail}</small></button>`).join('')}</div>
        <div class="lv-choix quatre">${k.tees.map((z) => `<button data-t="${z.nom}" aria-pressed="${z.nom === tee}"><i style="background:${z.coul}"></i>${z.nom}</button>`).join('')}</div>`
        : `<div class="gh">Sur la carte du club, à côté de vos départs</div><div class="group plain">${champ('ls-s', 'SSS', 'ex. 70,5', e.sss)}${champ('ls-p', 'Slope', 'ex. 130', e.slope)}</div>`}
      <div class="btns"><button class="btn" id="ls-go">${r ? 'Continuer' : 'Commencer'}</button></div></div>`);
    const choisir = (b, f) => $$(`#ls [data-${b}]`).forEach((z) => (z.onclick = () => { if (demande) index = $('#ls-i').value; f(z.dataset[b]); draw(); }));
    choisir('c', (i) => (k = choix[i])); choisir('t', (nom) => (tee = nom));
    $('#ls-go').onclick = () => {
      const i = demande && $('#ls-i').value.trim() ? lvNb($('#ls-i').value) : null, t = k?.tees.find((z) => z.nom === tee), v = t || WHS.normalise(lvNb($('#ls-s').value), lvNb($('#ls-p').value), n);
      if (i !== null && !(i >= -10 && i <= 54)) return toast('Index attendu entre 0 et 54');
      if (!(v.sss >= 45 && v.sss <= 85)) return toast('Recopiez le SSS de la carte du club');
      if (!(v.slope >= 55 && v.slope <= 155)) return toast('Le slope est un nombre entre 55 et 155');
      if (demande) lvFixe(i); if (!k) (c.etal ||= {})[cle] = v;
      closeSheet(); lvLance(k, t, v);
    };
  };
  draw();
}

/* ================= Feuilles ================= */
const lvLigne = (a, t, rouge) => `<button class="row" data-a="${a}"><div class="main"><div class="t"${rouge ? ' style="color:var(--red)"' : ''}>${t}</div></div></button>`;
function sheetLvMenu() {
  const r = db.activeRound;
  openSheet(sheetHead('Ma partie') + `<div class="group plain">${r.mapped ? lvLigne('lv-gps', 'Plan GPS') : ''}${lvLigne('lv-setup', played(r).length ? 'Changer de départs' : 'Changer de parcours')}${lvLigne('lv-stop', 'Arrêter et enregistrer')}${lvLigne('abandon', 'Abandonner', true)}</div><p class="foot">Dessin des trous : © contributeurs OpenStreetMap.</p>`);
}
function sheetIndex() {
  const h = lvHist(), best = new Set(WHS.retenues(h.lignes).map((l) => l.id)), jeu = (j) => db.rounds.find((r) => r.id === j.id);
  openSheet(sheetHead('Mon index') + `<div class="lv-hh">${fxi(h.index)}</div>
    ${h.journal.length ? `<div class="group plain">${[...h.journal].reverse().map((j) => `<div class="row"><div class="main"><div class="t">${esc(jeu(j).course)}</div><div class="s">${fmtDay(j.date, { day: 'numeric', month: 'long' })} · ${rStrokes(jeu(j))} coups${best.has(j.id) ? '' : ' · pas retenue'}</div></div><span class="v">${fxi(j.apres)}</span></div>`).join('')}</div>` : ''}
    <div class="group plain"><div class="field"><label for="lh-i">Mon index ffgolf</label><input id="lh-i" inputmode="decimal" placeholder="ex. 31,4"></div></div><div class="btns"><button class="btn gray" data-a="lv-init">Corriger mon index</button></div>`);
}

/* ================= Dans l'application ================= */
function lvBande() {
  const r = db.activeRound, x = lvDirect(), c = lvCfg(), k = ETAL[MG].find((z) => z.id === c.circuit), saison = lvNb(db.season?.index);
  const nombre = x ? lvTexte(x)[0] : fxi(c.init === undefined && saison ? Math.round(saison * 10) : lvHist().index), vide = r?.holes.findIndex((h) => !h.strokes) + 1;
  return `<div class="lv-bande"><button data-a="lv-index"><small>Mon index</small><b>${nombre}</b><span>${x ? (vide ? `Trou ${vide}` : 'Partie terminée') : k && !r ? `${k.nom}, ${c.tee.toLowerCase()}` : 'Mont Griffon'}</span></button><button class="lv-go" data-a="lv-jouer">${x ? 'Reprendre' : r ? 'Suivre' : 'Jouer'}</button></div>`;
}
const _vRoundLv = vRound;
vRound = function () { // partie suivie : une seule façon de noter, l'écran en direct
  const r = db.activeRound;
  if (r?.whs) return header(esc(r.course), 'Partie en cours', `<button class="icon-btn" data-a="lv-menu" aria-label="Options">${I.gear}</button>`) + lvBande() + lvGrille(r) + (r.mapped ? `<div class="btns"><button class="btn gray" data-a="open-play">${I.target}Plan GPS</button></div>` : '');
  return _vRoundLv().replace(r ? '<div class="card hole mt" id="holecard">' : '<div class="search">', (m) => (r && r.courseKey !== MG ? lvBande().replace('Mont Griffon', 'Suivre cette partie') : lvBande()) + m);
};
const lvPill = el('lv-pill'); lvPill.dataset.a = 'lv-jouer'; lvPill.setAttribute('role', 'button'); $('#play').append(lvPill);
const _updatePlayLv = updatePlay;
updatePlay = function () { _updatePlayLv(); const x = lvDirect(); lvPill.hidden = !x; if (x) lvPill.innerHTML = `<small>Index</small><b>${lvTexte(x)[0]}</b>`; };
const _finishLv = finishRound;
finishRound = function (choix) {
  const r = db.activeRound, plein = r?.whs && lvPlein(r); if (!r?.whs) return _finishLv();
  if (plein && !choix) { if (S.play) closePlay(); return openLive(); } // compter ou non ?
  if (plein) r.whs.type = choix;
  _finishLv(); if (db.activeRound) return;
  lvCache(); S.tab = 'round'; save(); render();
  toast(!plein ? 'Partie enregistrée. Incomplète, elle ne change pas votre index' : choix === 'amicale' ? 'Partie enregistrée' : `Votre index : ${fxi(lvHist().index)}. Faites signer la carte !`);
};
const _rvLv = sheetRoundView;
sheetRoundView = function (r) { _rvLv(r); if (r.whs && lvPlein(r) && !lvCfg().vus?.includes(r.id)) $('#sheet .btns').insertAdjacentHTML('afterbegin', `<button class="btn gray" data-a="lv-type" data-id="${r.id}">${r.whs.type === 'amicale' ? 'Compter pour mon index' : 'Ne plus compter'}</button>`); };
/* Mont Griffon passe toujours par « Jouer » : le plan OpenStreetMap a gardé l'ancienne numérotation des trous */
const _sheetCourseLv = sheetCourse, _onArriveLv = onArrive;
sheetCourse = (e) => (e.id === MG && !db.activeRound ? sheetLive() : _sheetCourseLv(e));
onArrive = async (c) => {
  if (db.activeRound?.whs) { arrivedOnce = true; return; }
  if (c.id !== MG || db.activeRound || arrivedOnce || !db.settings.auto || db.rounds.some((r) => r.date === isoDay() && r.courseKey === MG)) return _onArriveLv(c);
  arrivedOnce = true; go('round'); sheetLive();
};
const _nextLv = A['score-next']; // plan GPS : un trou passé reste vide, un par inventé fausserait l'index
A['score-next'] = (b) => { if (!db.activeRound?.whs || cur().strokes) return _nextLv(b); closeSheet(); goHole(S.hole + 1); };
const _seasonLv = A['season-save'];
A['season-save'] = () => { const v = lvNb($('#se-index').value); _seasonLv(); if (db.whs && lvHist().journal.length && lvNb(season().index) !== v) toast('Pour corriger cet index : Partie, Mon index'); };
const _abandonLv = A.abandon;
A.abandon = () => { _abandonLv(); if (!db.activeRound) { lvCache(); save(); render(); } };
function lvNote(i, v) { const h = db.activeRound.holes[i]; Object.assign(h, { strokes: v, manual: true, putts: Math.min(h.putts, Math.max(0, v - 1)) }); save(); }
Object.assign(A, {
  'lv-jouer': lvJouer, 'lv-index': sheetIndex, 'lv-menu': sheetLvMenu, 'lv-setup': sheetLive,
  'lv-close': () => { lvCache(); save(); if (S.play) updatePlay(); else render(); },
  'lv-gps': () => { closeSheet(); lvCache(); save(); openPlay(); },
  'lv-stop': () => { closeSheet(); finishRound(); },
  'lv-carte': () => openSheet(sheetHead('Ma carte') + lvGrille(db.activeRound) + '<p class="foot">Touchez un trou pour corriger son score.</p>'),
  'lv-trou': (b) => { closeSheet(); openLive(+b.dataset.i); },
  'lv-autres': (b) => { lv.autres = b.textContent === '+'; lvDraw(); },
  'lv-score': (b) => {
    const i = S.hole, hs = db.activeRound.holes; lv.dernier = { i, avant: hs[i].strokes }; lvNote(i, +b.dataset.v); Object.assign(lv, { corrige: false, autres: null });
    const suite = hs.findIndex((h, j) => j > i && !h.strokes), vide = suite < 0 ? hs.findIndex((h) => !h.strokes) : suite; S.hole = vide < 0 ? hs.length - 1 : vide; lvDraw();
  },
  'lv-annule': () => { const { i, avant } = lv.dernier; lv.dernier = null; lvNote(i, avant); S.hole = i; lvDraw(); },
  'lv-compte': (b) => finishRound(b.dataset.v),
  'lv-type': (b) => { const w = db.rounds.find((z) => z.id === b.dataset.id).whs; w.type = w.type === 'amicale' ? 'certif' : 'amicale'; save(); closeSheet(); render(); toast(`Votre index : ${fxi(lvHist().index)}`); },
  'lv-init': () => { const v = lvNb($('#lh-i').value); if (!(v >= -10 && v <= 54)) return toast('Index attendu entre 0 et 54'); lvFixe(v); season().index = v; save(); closeSheet(); render(); toast(`Votre index : ${fxi(Math.round(v * 10))}`); },
});
// Parties d'hiver notées avec les premières valeurs, estimées : on leur donne les valeurs officielles
if (db.whs && !db.whs.officiel) { [db.activeRound, ...db.rounds].forEach((r) => { const t = r?.whs?.circuit === 'lacs-hiver' && ETAL[MG][1].tees.find((z) => z.nom === r.whs.tee); if (t) Object.assign(r.whs, { sss: t.sss, slope: t.slope }); }); db.whs.officiel = 1; save(); }
render(); if (db.activeRound?.whs && db.whs?.ouvert) { S.tab = 'round'; render(); openLive(); } // l'iPhone avait fermé l'app : on reprend au bon trou
