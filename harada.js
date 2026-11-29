/* Mon Golf — Méthode Harada : objectif, tableau 64 cases (8 piliers × 8 actions), routines quotidiennes et journal.
   Adapté à : baisser l'index avec 2 à 4 h de golf par semaine. Tout est modifiable. */
'use strict';

const HARADA_DEFAULT = () => ({
  goal: 'Baisser mon index de 5 points', deadline: `${new Date().getFullYear() + 1}-09-30`,
  why: 'Prendre plus de plaisir sur le parcours, jouer à armes égales avec mes partenaires et être fier de ma progression.',
  pillars: [
    ['Putting', ['5 min de putting à la maison, 5 jours sur 7', 'Drill des 3 tees : 1, 2 et 3 m', 'Dosage : 10 balles à 10 m dans un cercle de 1 m (distance prise avec la Visée)', '20 putts de 1 m d\'affilée', 'Même routine avant chaque putt', 'Lire la pente : regarder du bas du green', 'Maximum un 3-putts par partie', 'Noter mes putts à chaque trou dans la carte de score']],
    ['Petit jeu', ['La moitié de ma séance de la semaine au petit jeu', 'Chip roulé au fer 8 : 10 balles près du trou', 'Approches : faire rouler 10 balles jusqu\'au trou', 'Up & down : 1 fois sur 3', 'Bunker : sortir 8 balles sur 10', 'Toujours choisir le coup le plus simple', 'Jeu des 9 trous de petit jeu chaque mois', 'Avant chaque approche : la distance au drapeau avec Mesure']],
    ['Swing', ['Grip, posture, alignement à chaque séance', 'Filmer mon swing en ralenti 240 i/s une fois par mois', 'Un seul point technique à la fois', 'Tempo régulier : 3 temps montée, 1 temps descente', 'Fers : prendre la balle puis le gazon', 'Driver : le fairway avant la distance', '10 min d\'échauffement avant de jouer', 'Un cours avec un pro tous les deux mois']],
    ['Stratégie', ['Viser le centre des greens', 'Jouer à mon index : le bogey est un bon score', 'Après un mauvais coup, ressortir en sécurité', 'Préparer ma partie à Montgriffon sur le plan GPS', 'Viser avec le point de visée du plan GPS, jamais au hasard', 'Pas de coup héroïque sous les arbres', 'Repérer l\'eau et les bunkers sur le plan avant chaque départ', 'Après la partie : noter les 3 coups qui ont coûté cher']],
    ['Mental', ['Routine identique avant chaque coup', 'Respirer profondément après un mauvais coup', 'La règle des 10 pas : ensuite, j\'oublie le coup', 'Un coup à la fois, pas de calcul de score', 'Visualiser la trajectoire avant de jouer', 'Rester positif avec moi-même', 'Noter 3 bons coups après chaque partie', 'Accepter qu\'il y aura des mauvais coups']],
    ['Physique', ['10 min de mobilité, 3 fois par semaine', 'Gainage 3 fois par semaine', 'Marcher le parcours plutôt que la voiturette', 'Étirements après chaque partie', 'Bien dormir la veille de jouer', 'Boire tous les 3 trous', 'Renforcer les fessiers et le dos', 'Échauffement dynamique avant le 1er départ']],
    ['Compétition', ['Une carte qui compte pour l\'index chaque mois', 'Les compétitions de mon club', 'Jouer avec des partenaires meilleurs que moi', 'Jeux sous pression à l\'entraînement', 'Bilan de mes statistiques chaque mois', 'Un objectif chaque trimestre', 'Bien connaître les règles', 'Fêter chaque baisse d\'index']],
    ['Attitude', ['Choisir le dimanche mes vidéos « À travailler » de la semaine', 'Noter chaque séance dans le journal, avec les vidéos travaillées', 'Nettoyer et ranger mon matériel', 'Relever mes pitchs et replacer mes divots', 'Être à l\'heure au départ', 'Encourager mes partenaires', 'Remercier le personnel du club', 'Relire mon objectif chaque matin']],
  ].map(([name, actions]) => ({ name, actions: actions.map((t) => ({ t, done: false })) })),
  routines: ['Relire mon objectif et mon pourquoi', '5 min de putting à la maison', '5 min de mobilité ou de gainage', 'Regarder une vidéo de mes exercices « À travailler »', 'Écrire 2 lignes dans mon journal'],
  v: 2,
  days: {}, // 'AAAA-MM-JJ' : { r: [index des routines faites], note: '' }
});
const HARADA_FIX = [["Dosage : 10 balles à 10 m dans un cercle de 1 m", "Dosage : 10 balles à 10 m dans un cercle de 1 m (distance prise avec la Visée)"], ["Noter mes putts à chaque trou", "Noter mes putts à chaque trou dans la carte de score"], ["La moitié de chaque séance au petit jeu", "La moitié de ma séance de la semaine au petit jeu"], ["Connaître mes distances de pitch : 30, 40, 50 m", "Approches : faire rouler 10 balles jusqu'au trou"], ["Calibrer mes approches avec Mesure", "Avant chaque approche : la distance au drapeau avec Mesure"], ["Filmer mon swing au ralenti une fois par mois", "Filmer mon swing en ralenti 240 i/s une fois par mois"], ["Un cours avec un pro chaque mois", "Un cours avec un pro tous les deux mois"], ["Préparer mon plan de jeu sur le plan GPS", "Préparer ma partie à Montgriffon sur le plan GPS"], ["Choisir le club selon la vraie distance", "Viser avec le point de visée du plan GPS, jamais au hasard"], ["Connaître mes distances réelles", "Repérer l'eau et les bunkers sur le plan avant chaque départ"], ["Remplir mon journal après chaque séance", "Noter chaque séance dans le journal, avec les vidéos travaillées"], ["Planifier ma semaine de golf le dimanche", "Choisir le dimanche mes vidéos « À travailler » de la semaine"]];
function migrateHarada(h) {
  if ((h.v || 1) >= 2) return h;
  const m = new Map(HARADA_FIX);
  h.pillars.forEach((p) => p.actions.forEach((a) => { if (m.has(a.t)) a.t = m.get(a.t); }));
  if (JSON.stringify(h.routines) === JSON.stringify(['Relire mon objectif', '5 min de putting à la maison', '5 min de mobilité ou de gainage', 'Visualiser un trou de mon parcours', 'Écrire 2 lignes dans mon journal'])) h.routines = ['Relire mon objectif et mon pourquoi', '5 min de putting à la maison', '5 min de mobilité ou de gainage', 'Regarder une vidéo de mes exercices « À travailler »', 'Écrire 2 lignes dans mon journal'];
  h.v = 2; save(); return h;
}
const H = () => migrateHarada(db.harada ||= HARADA_DEFAULT());
const HS = { open: null };
const PILLAR_THEMES = { Putting: ['Putting'], 'Petit jeu': ['Chipping', 'Bunker'], Swing: ['Swing', 'Fers', 'Drive'], Mental: ['Mental'], Physique: ['Physique'] };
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
  const days = Math.ceil((new Date(h.deadline) - new Date()) / 864e5);
  return `<button class="harada-card" data-a="harada"><div class="hc-top"><span class="hc-k">Mon objectif · méthode Harada</span>${ring(n ? (done / n) * 100 : 0, 40, 4)}</div>
    <div class="hc-goal">${esc(h.goal)}</div><div class="hc-s">${days > 0 ? `J-${days}` : 'Échéance atteinte'} · ${done}/${n} routines aujourd'hui${streak() ? ` · 🔥 ${streak()} jour${streak() > 1 ? 's' : ''}` : ''}</div></button>`;
}

/* Écran principal */
function vHarada() {
  const h = H(), today = dayRec(), z = db.season || {};
  const days = Math.ceil((new Date(h.deadline) - new Date()) / 864e5), total = h.pillars.reduce((a, p) => a + p.actions.filter((x) => x.done).length, 0);
  const idx = z.index != null && z.goal != null ? `<div class="hx-idx"><div><small>Index actuel</small><b>${String(z.index).replace('.', ',')}</b></div><div class="arrow-r">→</div><div><small>Objectif</small><b>${String(z.goal).replace('.', ',')}</b></div></div>` : `<button class="btn small gray" data-a="season" style="margin-top:10px">Indiquer mon index et mon objectif</button>`;
  const last14 = [...Array(14)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); const r = h.days[isoDay(d)]?.r.length || 0; return `<i class="${r >= h.routines.length && r ? 'full' : r ? 'part' : ''}" title="${isoDay(d)}"></i>`; }).join('');
  const blocks = [0, 1, 2, 3, 'c', 4, 5, 6, 7].map((k) => k === 'c'
    ? `<div class="hb center"><b>${esc(h.goal)}</b><span>${fmtDay(h.deadline, { month: 'short', year: 'numeric' })}</span></div>`
    : `<button class="hb" data-a="h-pillar" data-i="${k}">${ring(pillarPct(h.pillars[k]), 46, 4)}<b>${esc(h.pillars[k].name)}</b><span>${h.pillars[k].actions.filter((a) => a.done).length}/8</span></button>`).join('');
  return `<header class="lt"><div><button class="back-link" data-a="tab" data-t="train">‹ Entraînement</button><div class="eyebrow">Méthode Harada</div><h1>Mon objectif</h1></div><button class="icon-btn" data-a="h-edit" aria-label="Modifier">${I.gear}</button></header>
    <div class="hx-goal"><div class="hx-g">${esc(h.goal)}</div><div class="hx-d">${days > 0 ? `Encore <b>${days}</b> jours · ${fmtDay(h.deadline, { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Échéance atteinte : fixez le prochain objectif'}</div>${idx}
      <div class="hx-why"><small>Pourquoi</small>${esc(h.why)}</div></div>
    <div class="card pad mt week"><b>Ma semaine type · environ 3 h 30</b><ul><li><b>15 min par jour</b> à la maison : les routines ci-dessous</li><li><b>1 séance de 45 à 60 min</b> au practice, moitié petit jeu</li><li><b>9 ou 18 trous à ${esc(db.season?.club || 'Montgriffon')}</b> avec le plan GPS</li></ul></div>
    <h2 class="sec">Aujourd'hui <span class="muted" style="font-family:inherit;font-size:15px;font-weight:500">${streak() ? `🔥 ${streak()} jour${streak() > 1 ? 's' : ''} de suite` : ''}</span></h2>
    <div class="group plain">${h.routines.map((r, i) => `<button class="row h-check ${today.r.includes(i) ? 'on' : ''}" data-a="h-routine" data-i="${i}"><span class="cb"></span><div class="main"><div class="t">${esc(r)}</div></div></button>`).join('')}</div>
    <div class="h14">${last14}</div>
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

/* Actions */
Object.assign(A, {
  harada: () => go('harada'),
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
