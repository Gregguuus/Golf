/* Mon Golf — Méthode Harada : objectif, tableau 64 cases (8 piliers × 8 actions), routines quotidiennes et journal.
   Adapté à : baisser l'index avec 2 à 4 h de golf par semaine. Tout est modifiable. */
'use strict';

const HARADA_DEFAULT = () => ({
  v: 3,
  goal: 'Index 10 le 23 août 2027', deadline: '2027-08-23',
  why: 'Retrouver mon vrai niveau : j\'ai déjà été à 12. Rendre ma première carte de 18 trous depuis 25 ans, puis passer sous 10.',
  pillars: [
    ['Contact', ['Décembre : centrage et contact, couvre-club au fer 9 et au fer 7', 'Janvier : frappe de balle, la ligne devant la balle', 'Chaque Séance 1 : 10 min pieds joints au wedge', 'Montrer mon swing pieds joints à mon pro (6 décembre)', 'Un seul thème technique par séance', '10 min pour retrouver ma meilleure sensation', 'Filmer mon swing en ralenti 240 i/s chaque mois', '10 min de notes à la fin de chaque séance']],
    ['Petit jeu', ['Une Séance 2 (putting et chips, 1 h) par semaine', 'Test : 10 putts à 1 m d\'affilée', 'Test : 10 chips vers une serviette à 10 m', 'Février : wedges et putts longs', 'Putts longs : la distance prise avec la Visée', 'Chip roulé : la balle roule jusqu\'au trou', 'Bunker : sortir 8 balles sur 10 (mai)', 'Up & down : 1 fois sur 3']],
    ['Driver', ['Mars : le driver à 80 %, jamais plus', 'Le fairway avant la distance', 'Tempo régulier : 3 temps montée, 1 temps descente', 'Mai : les fers longs', 'Juin : la vitesse, une fois la frappe acquise', 'Même routine avant chaque départ', 'Mises en jeu sur le parcours imaginé du practice', '10 min d\'échauffement avant de jouer']],
    ['Parcours', ['Avril : jouer le parcours', '20 min de parcours imaginé à chaque Séance 1', 'Les 9 trous de Mont Griffon La Forêt', 'Les 18 trous des Lacs, départs jaunes', 'Préparer chaque partie sur le plan GPS', 'Viser le centre des greens', 'Le bogey est un bon score : jouer à mon niveau', 'Après un mauvais coup : ressortir en sécurité']],
    ['Index', ['Licence et certificat médical à jour', 'Déclarer ma partie dans Kady avant le trou 1', 'Un marqueur licencié à chaque carte', 'Rendre ma première carte : l\'index peut chuter dès la 1re', 'Les 9 trous comptent aussi pour l\'index', 'Sous 11,5 : seules les compétitions comptent', 'Compétitions sur mes week-ends libres, d\'avril à août', 'Août : affûtage avant le 23']],
    ['Mental', ['Juillet : jouer sous pression', 'Jeux sous pression à l\'entraînement', 'Routine identique avant chaque coup', 'Respirer profondément après un mauvais coup', 'La règle des 10 pas : ensuite j\'oublie le coup', 'Un coup à la fois, pas de calcul de score', 'Noter 3 bons coups après chaque partie', 'Relire mon objectif avant de jouer']],
    ['Physique', ['MaxiCross de Bouffémont le 31 janvier', 'Reprendre la course à pied régulièrement', '10 min de mobilité, 3 fois par semaine', 'Gainage 3 fois par semaine', 'Marcher le parcours', 'Étirements après chaque partie', 'Bien dormir la veille de jouer', 'Boire tous les 3 trous']],
    ['Organisation', ['Caler mes séances sur ma rotation de travail', 'Lundis libres : Séance 1 au practice', 'Week-ends libres : parcours ou compétition', 'Choisir le dimanche mes vidéos « À travailler »', 'Noter chaque séance dans le journal, avec les vidéos', 'Faire le test du mois et le noter', 'Préparer mes questions pour chaque cours', 'Fêter chaque baisse d\'index']],
  ].map(([name, actions]) => ({ name, actions: actions.map((t) => ({ t, done: false })) })),
  routines: ['Relire mon objectif et mon pourquoi', '5 min de putting à la maison', '5 min de mobilité ou de gainage', 'Regarder une vidéo de mes exercices « À travailler »', 'Écrire 2 lignes dans mon journal'],
  days: {}, // 'AAAA-MM-JJ' : { r: [index des routines faites], note: '' }
});
const HARADA_FIX = [["Dosage : 10 balles à 10 m dans un cercle de 1 m", "Dosage : 10 balles à 10 m dans un cercle de 1 m (distance prise avec la Visée)"], ["Noter mes putts à chaque trou", "Noter mes putts à chaque trou dans la carte de score"], ["La moitié de chaque séance au petit jeu", "La moitié de ma séance de la semaine au petit jeu"], ["Connaître mes distances de pitch : 30, 40, 50 m", "Approches : faire rouler 10 balles jusqu'au trou"], ["Calibrer mes approches avec Mesure", "Avant chaque approche : la distance au drapeau avec Mesure"], ["Filmer mon swing au ralenti une fois par mois", "Filmer mon swing en ralenti 240 i/s une fois par mois"], ["Un cours avec un pro chaque mois", "Un cours avec un pro tous les deux mois"], ["Préparer mon plan de jeu sur le plan GPS", "Préparer ma partie à Montgriffon sur le plan GPS"], ["Choisir le club selon la vraie distance", "Viser avec le point de visée du plan GPS, jamais au hasard"], ["Connaître mes distances réelles", "Repérer l'eau et les bunkers sur le plan avant chaque départ"], ["Remplir mon journal après chaque séance", "Noter chaque séance dans le journal, avec les vidéos travaillées"], ["Planifier ma semaine de golf le dimanche", "Choisir le dimanche mes vidéos « À travailler » de la semaine"]];
function migrateHarada(h) {
  if ((h.v || 1) < 3) {
    const nu = HARADA_DEFAULT(), done = new Set(h.pillars.flatMap((p) => p.actions.filter((a) => a.done).map((a) => a.t)));
    nu.pillars.forEach((p) => p.actions.forEach((a) => { if (done.has(a.t)) a.done = true; }));
    if (/^Baisser mon index/.test(h.goal)) { h.goal = nu.goal; h.deadline = nu.deadline; h.why = nu.why; }
    h.pillars = nu.pillars; h.routines = h.routines?.length ? h.routines : nu.routines; h.v = 3;
    const z = (db.season ||= { tiles: ['index', 'goal', 'best'] });
    if (z.index == null || z.index === '') z.index = 33;
    if (z.goal == null || z.goal === '') z.goal = 10;
    if (!z.club) z.club = 'Mont Griffon';
    if (!(z.tiles || []).includes('goal')) z.tiles = [...(z.tiles || []).slice(0, 2), 'goal'].filter((k, i, a) => a.indexOf(k) === i);
    save(); return h;
  }
  if ((h.v || 1) >= 2) return h;
  const m = new Map(HARADA_FIX);
  h.pillars.forEach((p) => p.actions.forEach((a) => { if (m.has(a.t)) a.t = m.get(a.t); }));
  if (JSON.stringify(h.routines) === JSON.stringify(['Relire mon objectif', '5 min de putting à la maison', '5 min de mobilité ou de gainage', 'Visualiser un trou de mon parcours', 'Écrire 2 lignes dans mon journal'])) h.routines = ['Relire mon objectif et mon pourquoi', '5 min de putting à la maison', '5 min de mobilité ou de gainage', 'Regarder une vidéo de mes exercices « À travailler »', 'Écrire 2 lignes dans mon journal'];
  h.v = 2; save(); return h;
}
const MONTH_THEME = { 8: 'Le plan démarre en décembre', 9: 'Le plan démarre en décembre', 10: 'Le plan démarre en décembre : cours le 6', 11: 'Centrage et contact', 0: 'Frappe de balle', 1: 'Wedges et putts longs', 2: 'Driver à 80 % et premières cartes', 3: 'Jouer le parcours', 4: 'Fers longs et bunker', 5: 'Vitesse', 6: 'Sous pression', 7: 'Affûtage' };
function cycleWeek(d = new Date()) { // rotation de travail sur 8 semaines, à partir du lundi 16 novembre 2026
  const w = Math.floor((d - new Date('2026-11-16T00:00:00')) / (7 * 864e5));
  return ((w % 8) + 8) % 8;
}
function weekPlan(d = new Date()) {
  const w = cycleWeek(d), mon = w <= 3, we = w >= 3 && w <= 6;
  return { w, mon, we, text: mon && we ? 'Lundi et week-end libres' : mon ? 'Lundi libre' : we ? 'Week-end libre' : 'Semaine de travail' };
}
const H = () => migrateHarada(db.harada ||= HARADA_DEFAULT());
const HS = { open: null };
const PILLAR_THEMES = { Contact: ['Fers', 'Swing'], 'Petit jeu': ['Putting', 'Chipping', 'Bunker'], Driver: ['Drive'], Mental: ['Mental'], Physique: ['Physique'] };
const pillarPct = (p) => Math.round((p.actions.filter((a) => a.done).length / 8) * 100);
const dayRec = (d = isoDay()) => (H().days[d] ||= { r: [], note: '' });
function streak() {
  const h = H(); let n = 0; const d = new Date();
  if (!(h.days[isoDay(d)]?.r.length >= h.routines.length)) d.setDate(d.getDate() - 1); // aujourd'hui pas encore fini : on compte jusqu'à hier
  while (h.days[isoDay(d)]?.r.length >= h.routines.length && h.routines.length) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
const ring = (pct, size = 44, w = 4) => { const r = (size - w) / 2, c = 2 * Math.PI * r; return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--fill2)" stroke-width="${w}"/>${pct > 0 ? `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--gold)" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${(pct / 100) * c} ${c}" transform="rotate(-90 ${size / 2} ${size / 2})"/>` : ''}</svg>`; };

/* Carte sur l'accueil */
function haradaCard() {
  const h = H(), today = dayRec(), done = today.r.length, n = h.routines.length;
  const days = Math.ceil((new Date(h.deadline) - new Date()) / 864e5), st = streak(), z = db.season || {};
  const t0 = new Date('2026-11-16T00:00:00'), t1 = new Date(h.deadline + 'T00:00:00'), pct = Math.min(100, Math.max(0, ((Date.now() - t0) / (t1 - t0)) * 100));
  const theme = MONTH_THEME[new Date().getMonth()];
  return `<div class="hx-card"><button class="hx-head" data-a="harada"><span class="hx-k">Mon objectif</span><span class="hx-more">Méthode Harada ${I.chev}</span></button>
    <div class="hx-main"><div class="hx-days"><b>${days > 0 ? days : 0}</b><span>jours</span></div>
      <div class="hx-txt"><div class="hx-title">${esc(h.goal)}</div>${z.index != null && z.index !== '' ? `<div class="hx-sub">Index actuel ${String(z.index).replace('.', ',')}${z.goal ? ` → objectif ${String(z.goal).replace('.', ',')}` : ''}</div>` : ''}${theme ? `<div class="hx-sub">Ce mois : <b>${esc(theme)}</b></div>` : ''}</div></div>
    <div class="hx-time"><i style="width:${pct}%"></i></div>
    <div class="hx-rt-h"><span>Mes routines du jour</span><b>${done}/${n}${st ? ` · 🔥 ${st} j` : ''}</b></div>
    <div class="hx-rt">${h.routines.map((r, i) => `<button class="${today.r.includes(i) ? 'on' : ''}" data-a="h-routine" data-i="${i}"><span class="ck">${today.r.includes(i) ? '✓' : ''}</span>${esc(r)}</button>`).join('')}</div></div>`;
}

/* Écran principal */
function vHarada() {
  const h = H(), today = dayRec(), z = db.season || {};
  const days = Math.ceil((new Date(h.deadline) - new Date()) / 864e5), total = h.pillars.reduce((a, p) => a + p.actions.filter((x) => x.done).length, 0);
  const idx = z.index != null && z.goal != null ? `<div class="hx-idx"><div><small>Index actuel</small><b>${String(z.index).replace('.', ',')}</b></div><div class="arrow-r">→</div><div><small>Objectif</small><b>${String(z.goal).replace('.', ',')}</b></div></div>` : `<button class="btn small gray" data-a="season" style="margin-top:10px">Indiquer mon index et mon objectif</button>`;
  const last14 = [...Array(14)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); const r = h.days[isoDay(d)]?.r.length || 0; return `<button class="${r >= h.routines.length && r ? 'full' : r ? 'part' : ''}" data-a="h-day" data-d="${isoDay(d)}" aria-label="${isoDay(d)}"></button>`; }).join('');
  const blocks = [0, 1, 2, 3, 'c', 4, 5, 6, 7].map((k) => k === 'c'
    ? `<div class="hb center"><b>${esc(h.goal)}</b><span>${fmtDay(h.deadline, { month: 'short', year: 'numeric' })}</span></div>`
    : `<button class="hb" data-a="h-pillar" data-i="${k}">${ring(pillarPct(h.pillars[k]), 46, 4)}<b>${esc(h.pillars[k].name)}</b><span>${h.pillars[k].actions.filter((a) => a.done).length}/8</span></button>`).join('');
  return `<header class="lt"><div><button class="back-link" data-a="tab" data-t="train">‹ Entraînement</button><div class="eyebrow">Méthode Harada</div><h1>Mon objectif</h1></div><button class="icon-btn" data-a="h-edit" aria-label="Modifier">${I.gear}</button></header>
    <div class="hx-goal"><div class="hx-g">${esc(h.goal)}</div><div class="hx-d">${days > 0 ? `Encore <b>${days}</b> jours · ${fmtDay(h.deadline, { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Échéance atteinte : fixez le prochain objectif'}</div>${idx}
      <div class="hx-why"><small>Pourquoi</small>${esc(h.why)}</div></div>
    <div class="card pad mt week"><div class="wk-top"><b>Cette semaine</b><span class="pill acc">${weekPlan().text}</span></div>
      ${MONTH_THEME[new Date().getMonth()] ? `<div class="wk-theme">Thème du mois : <b>${MONTH_THEME[new Date().getMonth()]}</b></div>` : ''}
      <ul><li><b>Séance 1 · 1 h 30</b> au practice${weekPlan().mon ? ' (lundi)' : ''} : 10 min pieds joints au wedge, 40 min sur le thème du mois, 20 min de parcours imaginé, 10 min de meilleure sensation, 10 min de notes</li>
      <li><b>Séance 2 · 1 h</b> : putting et chips</li>
      <li>${weekPlan().we ? '<b>Week-end libre</b> : 9 trous à Mont Griffon La Forêt, ou 18 trous aux Lacs' : '<b>15 min par jour</b> à la maison : les routines ci-dessous'}</li></ul></div>
    <h2 class="sec">Aujourd'hui <span class="muted" style="font-family:inherit;font-size:15px;font-weight:500">${streak() ? `🔥 ${streak()} jour${streak() > 1 ? 's' : ''} de suite` : ''}</span></h2>
    <div class="group plain">${h.routines.map((r, i) => `<button class="row h-check ${today.r.includes(i) ? 'on' : ''}" data-a="h-routine" data-i="${i}"><span class="cb"></span><div class="main"><div class="t">${esc(r)}</div></div></button>`).join('')}</div>
    <div class="h14">${last14}</div><p class="foot" style="text-align:center;margin-top:6px">Touchez un jour pour modifier ses routines et son journal.</p>
    <div class="group plain mt"><div class="field col"><textarea id="h-note" placeholder="Mon journal du jour : ce que j'ai fait, ce que j'ai appris, ce que je ferai demain…">${esc(today.note)}</textarea></div></div>
    <h2 class="sec">Mon tableau · 64 actions <span class="muted" style="font-family:inherit;font-size:15px;font-weight:500">${total}/64</span></h2>
    <div class="hgrid">${blocks}</div>
    <p class="foot">Touchez un pilier pour voir ses 8 actions et cocher celles qui sont devenues des habitudes. Méthode de Takashi Harada : un objectif, 8 piliers, 64 actions, des routines quotidiennes et un journal.</p>`;
}

/* Feuilles */
function sheetPillar(i) {
  const p = H().pillars[i];
  openSheet(sheetHead(esc(p.name), `data-a="h-pillar-edit" data-i="${i}">Modifier`) + `<div class="pillar-head">${ring(pillarPct(p), 64, 6)}<div><b>${pillarPct(p)} %</b><span>${p.actions.filter((a) => a.done).length} actions sur 8 sont des habitudes</span></div></div>
    <div class="group plain">${p.actions.map((a, j) => `<button class="row h-check ${a.done ? 'on' : ''}" data-a="h-action" data-i="${i}" data-j="${j}"><span class="cb"></span><div class="main"><div class="t" style="white-space:normal">${esc(a.t)}</div></div></button>`).join('')}</div>
    ${PILLAR_THEMES[p.name] ? `<div class="btns"><button class="btn tinted" data-a="h-videos" data-th="${esc(PILLAR_THEMES[p.name][0])}">${I.play}Mes vidéos ${esc(PILLAR_THEMES[p.name].join(', '))}${typeof E !== 'undefined' && E.golf ? ' · ' + E.golf.filter((b) => PILLAR_THEMES[p.name].includes(b.theme)).length : ''}</button></div>` : ''}`);
}
function sheetPillarEdit(i) {
  const p = H().pillars[i];
  openSheet(sheetHead('Modifier le pilier', `data-a="h-pillar-save" data-i="${i}">OK`, 'Annuler') + `<div class="group plain"><div class="field"><label>Nom</label><input id="hp-name" value="${esc(p.name)}"></div></div>
    <div class="gh">Les 8 actions</div><div class="group plain">${p.actions.map((a, j) => `<div class="field col"><textarea class="hp-a" rows="2" style="min-height:44px">${esc(a.t)}</textarea></div>`).join('')}</div>`);
}
function sheetHaradaEdit() {
  const h = H();
  openSheet(sheetHead('Mon objectif', 'data-a="h-save">OK', 'Annuler') + `<div class="group plain"><div class="field col"><textarea id="he-goal" rows="2" style="min-height:50px" placeholder="Mon objectif">${esc(h.goal)}</textarea></div>
      <div class="field"><label>Échéance</label><input type="date" id="he-date" value="${h.deadline}"></div></div>
    <div class="gh">Pourquoi je le veux</div><div class="group plain"><div class="field col"><textarea id="he-why">${esc(h.why)}</textarea></div></div>
    <div class="gh">Mes routines quotidiennes (une par ligne)</div><div class="group plain"><div class="field col"><textarea id="he-rout" rows="6">${esc(h.routines.join('\n'))}</textarea></div></div>
    <div class="btns"><button class="btn danger" data-a="h-reset">Repartir du modèle de départ</button></div>`);
}

function sheetDay(d) {
  const h = H(), rec = dayRec(d);
  openSheet(sheetHead(fmtDay(d, { weekday: 'long', day: 'numeric', month: 'long' }), `data-a="h-day-save" data-d="${d}">Enregistrer`, 'Annuler')
    + `<div class="group plain" id="hd-r">${h.routines.map((r, i) => `<button class="row h-check ${rec.r.includes(i) ? 'on' : ''}" data-i="${i}" type="button"><span class="cb"></span><div class="main"><div class="t">${esc(r)}</div></div></button>`).join('')}</div>
     <div class="gh">Mon journal</div><div class="group plain"><div class="field col"><textarea id="hd-note">${esc(rec.note)}</textarea></div></div>`);
  $$('#hd-r .h-check').forEach((x) => (x.onclick = () => x.classList.toggle('on')));
}

/* Actions */
Object.assign(A, {
  harada: () => go('harada'),
  'h-day': (b) => sheetDay(b.dataset.d),
  'h-day-save': (b) => { const rec = dayRec(b.dataset.d); rec.r = $$('#hd-r .h-check.on').map((x) => +x.dataset.i); rec.note = $('#hd-note').value.trim(); save(); closeSheet(); render(); toast('Journée modifiée'); },
  'h-videos': (b) => { closeSheet(); E.seg = 'ex'; E.theme = b.dataset.th; go('train'); },
  'h-pillar': (b) => sheetPillar(+b.dataset.i),
  'h-action': (b) => { const a = H().pillars[+b.dataset.i].actions[+b.dataset.j]; a.done = !a.done; save(); sheetPillar(+b.dataset.i); render(); },
  'h-pillar-edit': (b) => sheetPillarEdit(+b.dataset.i),
  'h-pillar-save': (b) => { const p = H().pillars[+b.dataset.i]; p.name = $('#hp-name').value.trim() || p.name; $$('.hp-a').forEach((t, j) => { const v = t.value.trim(); if (v && v !== p.actions[j].t) p.actions[j] = { t: v, done: false }; }); save(); sheetPillar(+b.dataset.i); render(); },
  'h-routine': (b) => { const r = dayRec(), i = +b.dataset.i, k = r.r.indexOf(i); if (k >= 0) r.r.splice(k, 1); else r.r.push(i); save(); render(); if (r.r.length === H().routines.length) toast(`Toutes les routines sont faites 🔥 ${streak()} jour${streak() > 1 ? 's' : ''}`); },
  'h-edit': sheetHaradaEdit,
  'h-save': () => { const h = H(); h.goal = $('#he-goal').value.trim() || h.goal; h.deadline = $('#he-date').value || h.deadline; h.why = $('#he-why').value.trim(); h.routines = $('#he-rout').value.split('\n').map((x) => x.trim()).filter(Boolean); save(); closeSheet(); render(); toast('Objectif mis à jour'); },
  'h-reset': () => { if (!confirm('Remplacer votre tableau par le modèle de départ ? Vos journaux sont conservés.')) return; const days = H().days; db.harada = { ...HARADA_DEFAULT(), days }; save(); closeSheet(); render(); },
});
document.addEventListener('input', (e) => { if (e.target.id === 'h-note') { dayRec().note = e.target.value; save(); } });
