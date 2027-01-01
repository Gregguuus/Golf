/* Mon Golf — index en direct : l'index se recalcule à chaque trou de la partie en cours.
   Trois présentations du même calcul (whs.js) : Compteur, Objectif, Scénarios.
   Données : db.whs = { init, initDate, manual, etal, vue, circuit, tee, type, ouvert } ; chaque partie garde son étalonnage dans r.whs. */
const LV_VUES = [['compteur', 'Compteur'], ['objectif', 'Objectif'], ['scenarios', 'Scénarios']];
const LV_TYPES = { compet: 'Compétition', certif: 'Certifiée', amicale: 'Amicale' };
const lvCfg = () => (db.whs ||= { manual: [], etal: {}, vue: 'compteur', type: 'certif' });
const fxi = (t) => (t == null ? '—' : (t < 0 ? '+' : '') + (Math.abs(t) / 10).toFixed(1).replace('.', ','));
const pl = (n, s, p = s + 's') => `${n} ${Math.abs(n) > 1 ? p : s}`;
const lvCarte = (r) => { // handicaps des trous inconnus : répartition alternée aller / retour
  const est = r.holes.some((h) => !h.hcp);
  return { id: r.id, date: r.date, sss: r.whs.sss, slope: r.whs.slope, type: r.whs.type, holes: r.holes.map((h, i) => ({ par: h.par, strokes: h.strokes, hcp: est ? (i < 9 ? 2 * i + 1 : 2 * (i - 9) + 2) : h.hcp })) };
};
const lvCompte = (r) => r.whs && r.whs.type !== 'amicale' && r.holes.every((h) => h.strokes);
function lvHist() {
  const c = lvCfg(), rs = [...db.rounds].reverse().filter(lvCompte).map(lvCarte);
  return WHS.historique(c.init ?? null, c.initDate || '', [...c.manual, ...rs].filter((x) => x.date >= (c.initDate || '')));
}
const lvDirect = () => { const r = db.activeRound; return r && r.whs ? WHS.direct(lvCarte(r), lvHist(), r.date) : null; };
const lvDelta = (a, b) => (a == null || b === a ? '' : b < a ? `▼ ${fxi(a - b)}` : `▲ ${fxi(b - a)}`);

/* L'index calculé alimente aussi « Ma saison » */
const _saveLv = save;
save = function () { const c = db.whs; if (c && c.init !== undefined) { const h = lvHist(); if (h.journal.length) season().index = h.index / 10; } _saveLv.apply(this, arguments); };

/* ================= Écran plein ================= */
const lvEl = document.createElement('section'); lvEl.className = 'live'; lvEl.id = 'live'; document.body.append(lvEl);
let lvPoint = null; // trou touché sur la courbe
function openLive() {
  const r = db.activeRound;
  if (!r || !r.whs || lvCfg().init === undefined) return sheetLive();
  if (r.holes[S.hole]?.strokes) { const i = r.holes.findIndex((h) => !h.strokes); if (i >= 0) S.hole = i; }
  lvCfg().ouvert = true; save(); keepAwake(); lvPoint = null; lvEl.classList.add('on'); document.body.classList.add('lv-open'); lvDraw();
}
function closeLive(garde) { if (!garde) { lvCfg().ouvert = false; save(); } lvEl.classList.remove('on'); document.body.classList.remove('lv-open'); if (S.play) updatePlay(); else render(); }
function lvDraw() {
  const r = db.activeRound, x = lvDirect(); if (!x) return;
  const v = lvCfg().vue, haut = lvEl.scrollTop;
  lvEl.className = `live on v-${v}${v === 'objectif' ? ' o-' + lvEtat(x) : ''}`;
  lvEl.innerHTML = `<header class="lv-top"><button class="lv-b" data-a="lv-close" aria-label="Fermer">✕</button>
      <div class="lv-seg" role="tablist">${LV_VUES.map(([k, l]) => `<button role="tab" aria-selected="${k === v}" data-a="lv-vue" data-v="${k}">${l}</button>`).join('')}</div>
      <button class="lv-b" data-a="lv-setup" aria-label="Réglages de la partie">${I.gear}</button></header>
    ${{ compteur: lvCompteur, objectif: lvObjectif, scenarios: lvScenarios }[v](r, x)}`;
  lvEl.scrollTop = haut;
}
const lvPied = (r, x) => `<nav class="lv-nav"><button data-a="lv-prev" ${S.hole ? '' : 'disabled'}>‹ ${S.hole ? 'Trou ' + S.hole : ''}</button>
  ${x.reste ? `<button class="main" data-a="lv-next" ${S.hole + 1 >= r.holes.length ? 'disabled' : ''}>Trou ${Math.min(r.holes.length, S.hole + 2)} ›</button>` : '<button class="main" data-a="finish">Terminer la partie</button>'}</nav>`;
const lvTrou = (r, x) => { const t = x.trous[S.hole], h = r.holes[S.hole]; return `<div class="lv-trou"><b>Trou ${S.hole + 1}</b><span>Par ${t.par}${h.dist ? ` · ${h.dist} m` : ''} · ${t.recu > 0 ? pl(t.recu, 'coup reçu', 'coups reçus') : t.recu < 0 ? pl(-t.recu, 'coup rendu', 'coups rendus') : 'aucun coup reçu'}</span></div>`; };
const lvSaisie = (r, x) => { const t = x.trous[S.hole], s = t.coups, e = s - t.moi;
  return `<div class="lv-pas"><button data-a="lv-pas" data-d="-1" aria-label="Un coup de moins">−</button>
    <button class="val ${s ? '' : 'vide'}" data-a="lv-net"><b>${s || t.moi}</b><span>${!s ? 'Touchez : votre par' : s > t.plafond ? `compte pour ${t.plafond}` : e === 0 ? 'votre par' : e < 0 ? `${pl(-e, 'coup')} de mieux` : `${pl(e, 'coup')} de trop`}</span></button>
    <button data-a="lv-pas" data-d="1" aria-label="Un coup de plus">+</button></div>`; };
const lvPoints = (x) => `<div class="lv-pts n${x.trous.length}">${x.trous.map((t, i) => { const e = t.retenu - t.moi; return `<button data-a="lv-hole" data-i="${i}" class="${i === S.hole ? 'cur ' : ''}${t.joue ? (e < 0 ? 'mieux' : e > 0 ? 'pire' : 'egal') : ''}" aria-label="Trou ${i + 1}${t.joue ? ', ' + t.coups + ' coups' : ''}">${t.joue ? t.coups : i + 1}</button>`; }).join('')}</div>`;
const lvMention = (r, x) => `${r.whs.type === 'amicale' ? 'Partie amicale : ce que donnerait cette carte si elle comptait.' : 'Estimation, avant l\'ajustement du jour de la ffgolf.'}`;

/* A. Le Compteur : un seul chiffre */
function lvCompteur(r, x) {
  const d = lvDelta(x.avant, x.apres);
  return `<div class="lv-c"><div class="lv-k">${x.reste ? 'Votre index si vous finissez à votre niveau' : r.whs.type === 'amicale' ? 'Votre index si ça comptait' : 'Votre nouvel index'}</div>
    <div class="lv-big" id="lv-index">${fxi(x.apres)}</div>
    <div class="lv-d ${x.avant != null && x.apres < x.avant ? 'bas' : x.avant != null && x.apres > x.avant ? 'haut' : ''}">${x.avant == null ? 'Votre premier index' : d ? `${d}<small> depuis ${fxi(x.avant)}</small>` : 'inchangé'}</div>
    ${lvPoints(x)}</div>
    <div class="lv-bas">${lvTrou(r, x)}${lvSaisie(r, x)}${lvPied(r, x)}<p class="lv-m">${lvMention(r, x)}</p></div>`;
}

/* B. L'Objectif : combien de coups de marge pour baisser */
function lvEtat(x) { return x.avant == null ? 'neutre' : x.acquis ? 'acquis' : x.perdu ? 'perdu' : x.marge >= 0 ? 'bon' : 'retard'; }
function lvObjectif(r, x) {
  const e = lvEtat(x), t = x.trous[S.hole], debut = Math.max(1, Math.min(t.par - 1, t.moi - 2)), dernier = debut + 7;
  const gros = { bon: x.marge, retard: -x.marge, acquis: '✓', perdu: '=', neutre: fxi(x.apres) }[e];
  const ex = x.apres === x.avant ? `il reste à ${fxi(x.apres)}` : x.apres > x.avant ? `il passerait à ${fxi(x.apres)}` : `il passe à ${fxi(x.apres)}`;
  const titre = { bon: x.marge ? `${x.marge > 1 ? 'coups' : 'coup'} de marge` : 'marge nulle', retard: `${-x.marge > 1 ? 'coups' : 'coup'} à regagner`, acquis: 'C\'est gagné', perdu: 'Pas de baisse aujourd\'hui', neutre: 'Votre premier index' }[e];
  const phrase = { bon: x.marge ? `Même avec ${pl(x.marge, 'coup')} de trop, votre index baisse.` : 'Jouez votre par jusqu\'au bout et votre index baisse.', retard: `Sur ${pl(x.reste, 'trou')}, pour faire baisser votre index de ${fxi(x.avant)}.`,
    acquis: x.reste ? 'Votre index baisse, quoi qu\'il arrive sur les derniers trous.' : `Votre index baisse : ${ex}.`, perdu: `Jouez libéré : ${ex}.`, neutre: 'Cette carte créera votre premier index.' }[e];
  const n = r.holes.length, joues = sum(r.holes, (h) => h.strokes);
  return `<div class="lv-c"><div class="lv-big" id="lv-marge">${gros}</div><div class="lv-t">${titre}</div><p class="lv-p">${phrase}</p>
      ${x.seuil != null && x.reste ? `<div class="lv-cible"><span><b>${joues || 0}</b> joués</span><span><b>${x.seuil}</b> maximum sur ${n} trous</span></div>` : ''}</div>
    <div class="lv-bas">${lvTrou(r, x)}<div class="lv-grille">${Array.from({ length: 8 }, (_, k) => debut + k).map((s) => `<button data-a="lv-score" data-v="${s}" class="${t.coups === s || (s === dernier && t.coups > s) ? 'on' : ''}${s === t.moi ? ' moi' : ''}"><b>${s === dernier ? s + '+' : s}</b><span>${s === t.moi ? 'votre par' : s === t.par ? 'par' : '&nbsp;'}</span></button>`).join('')}</div>
      ${lvPied(r, x)}<p class="lv-m">${lvMention(r, x)}</p></div>`;
}

/* C. Les Scénarios : la courbe, la fourchette et l'explication */
function lvRegle(n) { const [k, a] = WHS.bareme(n); return `${k === 1 ? 'votre meilleure carte' : `la moyenne de vos ${k} meilleures cartes`} sur ${n}${a ? `, moins ${-a / 10}` : ''}`; }
function lvSvg(r, x) {
  const pts = WHS.courbe(lvCarte(r), lvHist(), r.date), n = r.holes.length, W = 360, H = 190, g = 40, d = 14, h = 16, b = 24;
  const ys = pts.flatMap((p) => [p.index, p.bon, p.mauvais]).concat(x.avant ?? []); let lo = Math.min(...ys), hi = Math.max(...ys); if (hi - lo < 20) { const m = (hi + lo) / 2; lo = m - 10; hi = m + 10; }
  const pas = [5, 10, 20, 50, 100].find((p) => (hi - lo) / p <= 4) || 200; lo = Math.floor(lo / pas) * pas; hi = Math.ceil(hi / pas) * pas;
  const X = (k) => g + (k / n) * (W - g - d), Y = (v) => h + ((hi - v) / (hi - lo)) * (H - h - b), P2 = (f) => pts.map((p) => `${X(p.k).toFixed(1)},${Y(f(p)).toFixed(1)}`);
  let gr = ''; for (let v = lo; v <= hi; v += pas) gr += `<line x1="${g}" x2="${W - d}" y1="${Y(v)}" y2="${Y(v)}" class="gr"/><text x="${g - 8}" y="${Y(v) + 4}" text-anchor="end">${fxi(v)}</text>`;
  const f = pts.at(-1), sel = pts.find((p) => p.k === lvPoint) || f, fx = X(sel.k), droite = fx > W - 70;
  return `<svg viewBox="0 0 ${W} ${H}" class="lv-svg" role="img" aria-label="Index projeté après chaque trou, de ${fxi(pts[0].index)} à ${fxi(f.index)}">${gr}
    ${Array.from({ length: n / (n === 9 ? 1 : 3) }, (_, i) => (i + 1) * (n === 9 ? 1 : 3)).map((k) => `<text x="${X(k)}" y="${H - 6}" text-anchor="middle">${k}</text>`).join('')}
    ${pts.length > 1 ? `<polygon class="bande" points="${[...P2((p) => p.bon), ...P2((p) => p.mauvais).reverse()].join(' ')}"/>` : ''}
    ${x.avant == null ? '' : `<line class="ref" x1="${g}" x2="${W - d}" y1="${Y(x.avant)}" y2="${Y(x.avant)}"/>`}
    <polyline class="li" points="${P2((p) => p.index).join(' ')}"/>
    ${sel === f ? '' : `<line class="viseur-x" x1="${fx}" x2="${fx}" y1="${h}" y2="${H - b}"/>`}
    <circle class="pt" cx="${fx}" cy="${Y(sel.index)}" r="5"/><text class="et" x="${fx + (droite ? -10 : 10)}" y="${Y(sel.index) - 9}" text-anchor="${droite ? 'end' : 'start'}">${fxi(sel.index)}</text>
    ${pts.map((p) => `<rect data-a="lv-pt" data-k="${p.k}" x="${X(p.k) - (W - g - d) / n / 2}" y="0" width="${(W - g - d) / n}" height="${H}" fill="transparent"/>`).join('')}</svg>
    <p class="lv-leg">${lvPoint != null && sel !== f ? `Après ${sel.k ? 'le trou ' + sel.k : 'zéro trou'} : ${fxi(sel.index)}, entre ${fxi(sel.bon)} et ${fxi(sel.mauvais)}.` : `<i class="l1"></i>index prévu <i class="l2"></i>fourchette ${x.avant == null ? '' : `<i class="l3"></i>index actuel`}`}</p>`;
}
function lvScenarios(r, x) {
  const c = x.cas, lig = (k, l, s) => `<div class="lv-sc"><span>${l}<small>${s}</small></span><em>${c[k].total}</em><b>${fxi(c[k].index)}</b></div>`;
  const best = new Set(WHS.retenues(x.fin.lignes)), h = lvHist(), noms = lvNoms();
  const avecSortie = x.fin.sortie && WHS.retenues(h.lignes).includes(x.fin.sortie);
  return `<div class="lv-c"><div class="lv-card">${lvSvg(r, x)}</div>
    <div class="lv-card"><div class="lv-sc tete"><span>${x.reste ? `Sur les ${pl(x.reste, 'trou restant', 'trous restants')}` : 'Résultat'}</span><em>score</em><b>index</b></div>${x.reste ? lig('bon', 'Bon jour', 'vous jouez mieux que votre index') + lig('prevu', 'À votre niveau', 'votre par à chaque trou') + lig('mauvais', 'Mauvais jour', 'les coups s\'envolent') : lig('prevu', 'Carte finale', 'score ajusté')}</div>
    <div class="lv-card lv-saisie">${lvTrou(r, x)}${lvSaisie(r, x)}${lvPied(r, x)}</div>
    <div class="lv-card"><b class="lv-h">Pourquoi ce chiffre</b><p>Avec cette partie, votre index est ${lvRegle(x.fin.lignes.length)}.${x.fin.exc ? ` Score exceptionnel : ${-x.fin.exc / 10} de moins en plus.` : ''}${avecSortie ? ` Attention : une de vos bonnes cartes (${fxi(x.fin.sortie.d)}) sort de vos 20 dernières.` : ''}</p>
      ${[...x.fin.lignes].reverse().map((l) => `<div class="lv-sc carte ${best.has(l) ? 'ret' : ''}"><span>${l.id === 'live' ? 'Cette partie' : esc(noms[l.id] || 'Carte')}<small>${best.has(l) ? '✓ compte' : 'ne compte pas'}${l.date && l.id !== 'live' ? ' · ' + fmtDay(l.date) : ''}</small></span><b>${fxi(l.d + l.aj)}</b></div>`).join('')}</div>
    <p class="lv-m">${lvMention(r, x)}</p></div>`;
}
const lvNoms = () => Object.fromEntries([['init', 'Index de départ + 2'], ...db.rounds.map((r) => [r.id, r.course]), ...lvCfg().manual.map((m) => [m.id, m.nom || 'Carte ajoutée'])]);

/* ================= Réglages de la partie ================= */
function sheetLive() {
  const c = lvCfg(), r = db.activeRound, cartes = !r || String(r.courseKey || '') === 'r7743283' ? ETAL.r7743283 : null, fige = !!(r && played(r).length);
  const cle = r ? `${r.courseKey || r.course}|${r.group || ''}|${r.holes.length}` : '', w = r?.whs || (cartes ? null : c.etal[cle]) || {};
  let ci = cartes ? Math.max(0, cartes.findIndex((k) => k.id === (w.circuit || c.circuit))) : -1, type = w.type || c.type, tee = w.tee || c.tee || 'Jaunes', hcps = null;
  if (cartes && fige && !r.whs) ci = cartes.findIndex((k) => k.id === (r.holes.length === 9 ? 'foret' : 'lacs-hiver')); // partie déjà commencée dans l'ordre du plan
  const dec = (v) => (v == null ? '' : String(v).replace('.', ','));
  let index = c.init !== undefined ? dec(c.init) : dec(db.season?.index);
  const draw = () => {
    const k = cartes?.[ci], ts = k?.tees || []; if (ts.length && !ts.some((t) => t.nom === tee)) tee = 'Jaunes';
    const t = ts.find((z) => z.nom === tee), m = !t && (c.etal[k ? k.id : cle] || {}), v = r?.whs && (!k || r.whs.circuit === k.id) && (!t || r.whs.tee === t.nom) ? r.whs : t || m;
    const trous = k ? k.holes : r.holes, manque = !k && trous.some((h) => !h.hcp);
    openSheet(sheetHead('Index en direct', '', 'Annuler') + `<div id="ls">
      ${c.init === undefined ? `<div class="group plain"><div class="field"><label for="ls-i">Mon index aujourd'hui</label><input id="ls-i" inputmode="decimal" placeholder="aucun" value="${index}" style="max-width:110px"></div></div><p class="foot">Laissez vide si vous n'en avez pas encore.</p>` : ''}
      ${cartes ? `<div class="gh">Parcours</div><div class="group plain">${cartes.map((z, i) => `<button class="row" data-c="${i}" ${fige && i !== ci ? 'disabled' : ''}><div class="main"><div class="t">${z.nom}</div><div class="s">${z.detail}</div></div>${i === ci ? '<span class="lv-ok">✓</span>' : ''}</button>`).join('')}</div>` : ''}
      ${ts.length ? `<div class="gh">Départs</div><div class="lv-tees">${ts.map((z) => `<button data-t="${z.nom}" class="${z.nom === tee ? 'on' : ''}"><i style="background:${z.coul}"></i>${z.nom}</button>`).join('')}</div>` : ''}
      <div class="gh">Difficulté du parcours</div><div class="group plain"><div class="field"><label for="ls-s">SSS</label><input id="ls-s" inputmode="decimal" placeholder="ex. 70,5" value="${dec(v.sss)}" style="max-width:110px"></div><div class="field"><label for="ls-p">Slope</label><input id="ls-p" inputmode="numeric" placeholder="ex. 130" value="${dec(v.slope)}" style="max-width:110px"></div></div>
      <p class="foot">${t ? 'Valeurs messieurs, trouvées en ligne. Comparez-les une fois avec la carte du club.' : 'Ces deux nombres sont sur la carte du club, à côté de la couleur de vos départs.'}${k?.hcpEst ? ' Les handicaps des trous d\'hiver sont estimés.' : ''}</p>
      ${manque ? `<div class="gh">Handicap de chaque trou (facultatif)</div><div class="lv-hcp">${trous.map((h, i) => `<label>${i + 1}<input inputmode="numeric" data-h="${i}" value="${hcps?.[i] ?? h.hcp ?? ''}"></label>`).join('')}</div>` : ''}
      <div class="gh">Type de partie</div><div class="seg" id="ls-y">${Object.entries(LV_TYPES).map(([y, l]) => `<button data-y="${y}" class="${y === type ? 'on' : ''}">${l}</button>`).join('')}</div>
      <p class="foot">${{ compet: 'Compte pour votre index.', certif: 'Entre amis, déclarée avant le départ dans l\'application de la ffgolf, avec un marqueur licencié. Compte pour votre index.', amicale: 'Pour le plaisir : votre index n\'est pas modifié.' }[type]}</p>
      <div class="btns"><button class="btn" id="ls-go">${r?.whs ? 'Enregistrer' : r ? 'Suivre mon index' : 'Commencer la partie'}</button>${r ? '' : `<button class="btn gray" data-a="lv-histo">Mon index et mes cartes</button>`}</div></div>`);
    const lis = () => { if ($('#ls-i')) index = $('#ls-i').value; if (manque) hcps = $$('#ls [data-h]').map((z) => z.value); };
    $$('#ls [data-c]').forEach((z) => (z.onclick = () => { lis(); ci = +z.dataset.c; draw(); }));
    $$('#ls [data-t]').forEach((z) => (z.onclick = () => { lis(); tee = z.dataset.t; draw(); }));
    $$('#ls-y button').forEach((z) => (z.onclick = () => { lis(); const s = $('#ls-s').value, p = $('#ls-p').value; type = z.dataset.y; draw(); $('#ls-s').value = s; $('#ls-p').value = p; }));
    $('#ls-go').onclick = async () => {
      lis(); const nb = (s) => parseFloat(String(s).replace(',', '.')), n = trous.length, i = nb(index);
      if (c.init === undefined && index.trim() && !(i >= -10 && i <= 54)) return toast('Index attendu entre 0 et 54');
      const e = WHS.normalise(nb($('#ls-s').value), nb($('#ls-p').value), n);
      if (!(e.sss >= 45 && e.sss <= 85)) return toast('Indiquez le SSS de vos départs');
      if (!(e.slope >= 55 && e.slope <= 155)) return toast('Indiquez le slope, entre 55 et 155');
      if (c.init === undefined) { c.init = index.trim() ? i : null; c.initDate = r?.date || isoDay(); }
      if (!db.activeRound) { const en = S.index?.find((z) => z.id === 'r7743283') || { id: 'r7743283', name: 'Golf de Montgriffon' }; startRound(en, null, null, n); }
      const a = db.activeRound, change = k && a.whs?.circuit !== k.id;
      if (change && !fige) { a.course = k.golf; a.group = ''; a.mapped = k.gps; curCourse = null; S.hole = 0;
        a.holes = k.holes.map((h, j) => ({ par: h.par, parEst: false, hcp: h.hcp, dist: t ? t.m[j] : null, gref: h.gref, strokes: 0, putts: 0, shots: [] })); ensureCourse(); }
      else if (k) a.holes.forEach((h, j) => { h.par = k.holes[j]?.par ?? h.par; h.hcp = k.holes[j]?.hcp ?? h.hcp; h.parEst = false; if (t) h.dist = t.m[j]; });
      if (hcps) { const q = hcps.map((z) => parseInt(z, 10)); if (q.every((z) => z >= 1 && z <= 18) && new Set(q).size === n) a.holes.forEach((h, j) => { h.hcp = q[j]; h.hcpFixed = true; }); else if (q.some((z) => z)) return toast('Handicaps : un nombre différent par trou, de 1 à 18'); }
      a.whs = { circuit: k?.id || null, tee: t?.nom || null, sss: e.sss, slope: e.slope, type };
      if (!t) c.etal[k ? k.id : cle] = e; if (k) c.circuit = k.id; if (t) c.tee = t.nom; c.type = type;
      save(); closeSheet(); if (S.play) closePlay(); S.tab = 'round'; render(); openLive();
    };
  };
  draw();
}

/* ================= Mon index et mes cartes ================= */
function sheetHisto(tete = '') {
  const c = lvCfg(), h = lvHist(), best = new Set(WHS.retenues(h.lignes).map((l) => l.id)), noms = lvNoms(), but = +String(db.season?.goal ?? '').replace(',', '.');
  openSheet(sheetHead('Mon index') + `${tete}<div class="card pad lv-hh"><b>${fxi(h.index)}</b><span>${h.lignes.length ? 'Calculé : ' + lvRegle(h.lignes.length) + '.' : 'Votre première carte créera votre index.'}</span></div>
    ${but && but < 11.5 ? `<p class="foot">Objectif ${String(but).replace('.', ',')} : sous 11,5, seules les compétitions sur 18 trous font encore baisser l'index.</p>` : ''}
    <div class="gh">Mes cartes</div><div class="group plain">${[...h.journal].reverse().map((j) => `<div class="row"><div class="main"><div class="t">${esc(noms[j.id] || 'Carte')}</div><div class="s">${fmtDay(j.date, { day: 'numeric', month: 'short', year: 'numeric' })} · différentiel ${fxi(j.d)}${best.has(j.id) ? ' · ✓ compte' : ''}</div></div><span class="v">${fxi(j.avant)} → <b style="color:var(--text)">${fxi(j.apres)}</b></span>${c.manual.some((m) => m.id === j.id) ? `<button class="del" data-a="lv-man-del" data-id="${j.id}" aria-label="Supprimer">✕</button>` : ''}</div>`).join('') || '<div class="empty">Aucune carte pour l\'instant.</div>'}</div>
    <div class="gh">Recaler sur la ffgolf</div><div class="group plain"><div class="field"><label for="lh-i">Index de départ</label><input id="lh-i" inputmode="decimal" placeholder="aucun" value="${c.init == null ? '' : String(c.init).replace('.', ',')}" style="max-width:110px"></div><div class="field"><label for="lh-d">À la date du</label><input type="date" id="lh-d" value="${c.initDate || isoDay()}"></div></div>
    <p class="foot">Les cartes jouées avant cette date ne sont plus comptées.</p><div class="btns"><button class="btn gray" data-a="lv-init">Enregistrer l'index de départ</button></div>
    <div class="gh">Ajouter une carte officielle</div><div class="group plain"><div class="field"><label for="lm-d">Date</label><input type="date" id="lm-d" value="${isoDay()}"></div><div class="field"><label for="lm-v">Différentiel (index joué)</label><input id="lm-v" inputmode="decimal" placeholder="ex. 31,4" style="max-width:110px"></div></div>
    <div class="btns"><button class="btn gray" data-a="lv-man">Ajouter la carte</button></div>`);
}

/* ================= Branchements dans l'application ================= */
const lvBande = () => {
  const r = db.activeRound, x = lvDirect();
  if (r && !x) return `<button class="lv-bande" data-a="lv-open"><span><small>Index en direct</small><b>Suivre mon index sur cette partie</b></span>${I.chev}</button>`;
  if (x) return `<button class="lv-bande" data-a="lv-open"><span><small>Index en direct</small><b>${fxi(x.avant)} → ${fxi(x.apres)}</b></span><em>${lvDelta(x.avant, x.apres) || '='}</em>${I.chev}</button>`;
  const h = lvHist();
  return `<button class="lv-bande" data-a="lv-open"><span><small>Index en direct · Mont Griffon</small><b>${h.index == null ? 'Jouer en suivant mon index' : 'Mon index : ' + fxi(h.index)}</b></span>${I.chev}</button>`;
};
const _vRoundLv = vRound;
vRound = function () { const h = _vRoundLv(); return h.replace(db.activeRound ? '<div class="card hole mt" id="holecard">' : '<div class="search">', (m) => lvBande() + m); };
const lvPill = document.createElement('button'); lvPill.className = 'lv-pill'; lvPill.dataset.a = 'lv-open'; $('#play').append(lvPill);
const _updatePlayLv = updatePlay;
updatePlay = function () { _updatePlayLv(); const x = lvDirect(); lvPill.innerHTML = x ? `<small>Index</small><b>${fxi(x.apres)}</b>` : '<small>Suivre mon</small><b>index</b>'; };
const _finishLv = finishRound;
finishRound = function () {
  const r = db.activeRound, x = lvDirect(); _finishLv();
  if (db.activeRound || !r?.whs) return;
  lvCfg().ouvert = false; lvEl.classList.remove('on'); document.body.classList.remove('lv-open'); save(); render();
  const msg = !r.complete ? ['Carte incomplète', `Elle ne compte pas ici.${r.whs.type === 'amicale' ? '' : ' À la ffgolf, une carte non rendue entraîne un score de pénalité : prévenez votre club ou votre marqueur.'}`]
    : r.whs.type === 'amicale' ? ['Partie amicale', `Si elle comptait : ${fxi(x.avant)} → ${fxi(x.apres)}.`]
    : [x.avant == null ? `Premier index : ${fxi(x.apres)}` : `${fxi(x.avant)} → ${fxi(x.apres)}`, `Différentiel ${fxi(x.d)}.${r.whs.type === 'certif' ? ' Faites signer la carte par votre marqueur dans les 48 heures.' : ''}`];
  setTimeout(() => sheetHisto(`<div class="lv-res"><b>${msg[0]}</b><span>${msg[1]}</span></div>`), 80);
};
const _rvLv = sheetRoundView;
sheetRoundView = function (r) { _rvLv(r); if (r.whs && r.complete) $('#sheet .btns').insertAdjacentHTML('afterbegin', `<button class="btn gray" data-a="lv-type" data-id="${r.id}">${r.whs.type === 'amicale' ? 'Compter pour mon index' : 'Ne plus compter pour mon index'}</button>`); };
/* Partie suivie : passer un trou ne lui attribue plus le par, sinon l'index serait faux */
for (const k of ['next', 'score-next']) { const f = A[k]; A[k] = (b) => { const r = db.activeRound; if (!r?.whs || cur().strokes) return f(b); if (k === 'next') { S.hole = (S.hole + 1) % r.holes.length; render(); } else { closeSheet(); goHole(S.hole + 1); } }; }
const _seasonLv = A['season-save'];
A['season-save'] = () => { const v = $('#se-index').value; _seasonLv(); if (db.whs && lvHist().journal.length && String(season().index).replace('.', ',') !== v) toast('Index calculé avec vos cartes : recalez-le dans Partie, Index en direct'); };
const lvMets = (v) => { const h = cur(), x = lvDirect(); h.strokes = Math.max(1, Math.min(20, v(h.strokes, x.trous[S.hole].moi))); h.manual = true; if (h.putts >= h.strokes) h.putts = h.strokes - 1; lvPoint = null; save(); lvDraw(); };
Object.assign(A, {
  'lv-open': openLive,
  'lv-close': () => closeLive(),
  'lv-vue': (b) => { lvCfg().vue = b.dataset.v; lvPoint = null; save(); lvDraw(); lvEl.scrollTop = 0; },
  'lv-setup': sheetLive,
  'lv-histo': () => sheetHisto(),
  'lv-hole': (b) => { S.hole = +b.dataset.i; lvDraw(); },
  'lv-prev': () => { S.hole = Math.max(0, S.hole - 1); lvDraw(); },
  'lv-next': () => { S.hole = Math.min(db.activeRound.holes.length - 1, S.hole + 1); lvDraw(); },
  'lv-pas': (b) => lvMets((s, moi) => (s || moi) + +b.dataset.d),
  'lv-net': () => { if (!cur().strokes) lvMets((s, moi) => moi); },
  'lv-score': (b) => { const i = S.hole, h = cur(), avant = h.strokes, v = +b.dataset.v; lvMets(() => v);
    const n = db.activeRound.holes.length; if (i + 1 < n) { S.hole = i + 1; lvDraw(); }
    toast(`Trou ${i + 1} : ${pl(v, 'coup')}`, 'Annuler', () => { if (!db.activeRound) return; h.strokes = avant; S.hole = i; save(); lvDraw(); }); },
  'lv-pt': (b) => { lvPoint = +b.dataset.k; lvDraw(); },
  'lv-type': (b) => { const r = db.rounds.find((z) => z.id === b.dataset.id); r.whs.type = r.whs.type === 'amicale' ? 'certif' : 'amicale'; save(); closeSheet(); render(); setTimeout(() => sheetHisto(), 60); },
  'lv-init': () => { const c = lvCfg(), s = $('#lh-i').value.trim(), v = parseFloat(s.replace(',', '.')); if (s && !(v >= -10 && v <= 54)) return toast('Index attendu entre 0 et 54'); c.init = s ? v : null; c.initDate = $('#lh-d').value || isoDay(); save(); render(); sheetHisto(); toast('Index de départ enregistré'); },
  'lv-man': () => { const v = parseFloat($('#lm-v').value.replace(',', '.')), d = $('#lm-d').value; if (!(v >= -10 && v <= 90) || !d) return toast('Indiquez la date et le différentiel'); const c = lvCfg(); if (c.init === undefined) c.init = null; if (c.initDate && d < c.initDate) return toast('Cette date est avant votre index de départ'); c.manual.push({ id: uid(), date: d, diff: v }); save(); render(); sheetHisto(); },
  'lv-man-del': (b) => { if (!confirm('Supprimer cette carte ?')) return; const c = lvCfg(); c.manual = c.manual.filter((m) => m.id !== b.dataset.id); save(); render(); sheetHisto(); },
});
const _abandonLv = A.abandon;
A.abandon = () => { _abandonLv(); if (!db.activeRound) { lvEl.classList.remove('on'); document.body.classList.remove('lv-open'); if (db.whs) { db.whs.ouvert = false; save(); } } };
render(); if (db.activeRound?.whs && db.whs?.ouvert) { S.tab = 'round'; render(); openLive(); } // l'iPhone a fermé l'app : on reprend au bon trou
