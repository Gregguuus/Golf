/* Mon Golf — Entraînement : journal des séances relié aux signets Instagram « Golf » (exercices).
   Les signets sont chiffrés (signets/data/*.bin) ; la clé reste sur l'iPhone (localStorage « sg-k »). */
'use strict';

const E = { seg: 'journal', theme: 'Tous', q: '', golf: null, err: null, loading: false, thumbs: {}, packs: {} };
const THEMES = [
  ['Putting', /\bputt|putting|green\b|ligne de putt|lecture de green|dosage/i],
  ['Chipping', /\bchip|chipping|approche|pitch|wedge|lob|flop|petit jeu|short game/i],
  ['Bunker', /bunker|sable|\bsand\b/i],
  ['Drive', /\bdrive|driver|mise en jeu|tee shot|vitesse de club|club ?speed|distance/i],
  ['Fers', /\bfers?\b|\birons?\b|contact|compression|divot|frappe/i],
  ['Mental', /mental|routine|stratégi|strategy|course management|confiance|concentration|pression/i],
  ['Physique', /mobilit|souplesse|stretch|fitness|gym|muscu|gainage|exercice physique|workout/i],
  ['Swing', /swing|backswing|downswing|transition|rotation|hanche|épaule|grip|posture|setup|alignement|tempo|plan de swing/i],
];
const themeOf = (b) => { const t = `${b.title} ${b.snippet} ${b.caption || ''}`; for (const [k, re] of THEMES) if (re.test(t)) return k; return 'Swing'; };
const sigKey = () => { try { return localStorage.getItem('sg-k'); } catch { return null; } };
const plan = () => (db.plan ||= []);

async function loadGolfSignets() {
  if (E.golf || E.loading || !sigKey() || !window.SG) return;
  E.loading = true; E.err = null;
  try {
    const m = await SG.json('signets/data/meta.bin');
    let ov = {}; try { ov = JSON.parse(localStorage.getItem('sg-ov') || '{}'); } catch {}
    const base = m.b.map((x) => ({ id: x.id, url: x.u, author: x.a, title: x.t || '', snippet: x.s || '', category: ov[x.a] || x.c, tp: x.tp, ts: x.ts || 0, caption: x.cap || '' }));
    // Signets ajoutés depuis la page Signets (via GitHub, déchiffrés ici) puis ajouts locaux pas encore synchronisés
    const have = new Set(base.map((b) => b.url));
    try {
      const L = await (await fetch('signets/adds/list.json', { cache: 'no-cache' })).json();
      const ex = (await Promise.all(L.map((id) => SG.addRecord('signets/adds/' + encodeURIComponent(id) + '.json').catch(() => null)))).filter(Boolean);
      ex.forEach((r) => { if (!have.has(r.u)) { have.add(r.u); base.push({ id: r.id, url: r.u, author: r.a, title: r.t || '', snippet: r.s || '', category: ov[r.a] || r.c, ts: r.ts || 0, caption: r.cap || '' }); } });
    } catch {}
    try { JSON.parse(localStorage.getItem('sg-add') || '[]').forEach((r) => { if (!have.has(r.url)) { have.add(r.url); base.push({ id: r.id, url: r.url, author: r.author, title: r.title || '', snippet: r.snippet || '', category: ov[r.author] || r.category, ts: r.ts || 0, caption: r.caption || '' }); } }); } catch {}
    E.golf = base
      .filter((b) => b.category === 'Golf').map((b) => ({ ...b, theme: themeOf(b) })).sort((a, b) => b.ts - a.ts);
  } catch (e) { E.err = String(e.message || e); }
  E.loading = false;
  if (S.tab === 'train' || S.tab === 'today') render();
}
async function loadThumbs(list) { // miniatures WebP chiffrées, par paquet
  const need = [...new Set(list.filter((b) => b.tp != null && !E.thumbs[b.id]).map((b) => b.tp))];
  for (const tp of need) {
    if (E.packs[tp]) continue;
    E.packs[tp] = SG.json(`signets/data/t-${tp}.bin`).then((o) => Object.assign(E.thumbs, o)).catch(() => {});
    await E.packs[tp];
    $$('img[data-sth]').forEach((im) => { const t = E.thumbs[im.dataset.sth]; if (t) im.src = 'data:image/webp;base64,' + t; });
  }
}
const sigById = (id) => E.golf?.find((b) => b.id === id);
const thumbTag = (b) => (E.thumbs[b.id] ? `<img src="data:image/webp;base64,${E.thumbs[b.id]}" alt="">` : b.tp != null ? `<img data-sth="${esc(b.id)}" alt="">` : `<img src="${SG.cover({ ...b, category: 'Golf' })}" alt="">`);
const drillStats = (id) => { const ss = db.sessions.filter((s) => (s.drills || []).includes(id)); return { n: ss.length, last: ss[0]?.date }; };

/* ================= Écran Entraînement ================= */
function vTrain() {
  const seg = `<div class="seg" style="margin-bottom:6px">${[['journal', 'Journal'], ['stats', 'Stats'], ['prog', 'Programme'], ['ex', 'Exercices'], ['notes', 'Notes']].map(([k, l]) => `<button data-a="t-seg" data-v="${k}" class="${E.seg === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  if (!sigKey() && E.seg === 'ex') return header('Entraînement') + seg + `<div class="card pad mt" style="text-align:center"><b>Vos exercices viennent de vos signets Instagram « Golf »</b><p class="muted" style="font-size:15px">Collez une fois votre lien personnel Signets pour les afficher ici.</p><div class="btns"><button class="btn" data-a="sig-link">Relier mes signets</button></div></div>`;
  if (E.seg === 'ex') { loadGolfSignets(); return header('Entraînement') + seg + exercisesHTML(); }
  if (E.seg === 'notes') return header('Notes') + seg + notesHTML();
  if (E.seg === 'prog') return header('Entraînement') + seg + programmeHTML();
  if (E.seg === 'stats') return header('Entraînement') + seg + statsHTML();
  const pl = plan().map(sigById).filter(Boolean);
  if (sigKey()) loadGolfSignets();
  return header('Entraînement', '', `<button class="icon-btn" data-a="new-session" aria-label="Nouvelle séance">${I.plus}</button>`) + seg
    + weekHTML() + `<div class="mt"></div>` + monthPeek()
    + `<div class="btns"><button class="btn" data-a="new-session">${I.plus}Nouvelle séance</button></div>`
    + `<h2 class="sec">À travailler <button data-a="t-seg" data-v="ex">Choisir</button></h2>`
    + (pl.length ? `<div class="ex-row">${pl.map(exCard).join('')}</div>` : `<div class="group"><div class="empty">${sigKey() ? 'Dans « Exercices », touchez ☆ sur les vidéos que vous voulez travailler.' : 'Reliez vos signets Instagram pour choisir vos exercices.'}</div></div>`)
    + `<h2 class="sec">Historique</h2>` + (db.sessions.length ? monthsOf(db.sessions).map(([m, ss]) => `<div class="mhead"><b>${monthName(m)}</b><span>${ss.length} séance${ss.length > 1 ? 's' : ''} · ${hTxt(sum(ss, (s) => +s.duration || 0))}</span></div><div class="group">${ss.map(sessionRow2).join('')}</div>`).join('') : '<div class="group"><div class="empty">Aucune séance enregistrée.</div></div>');
}
const hTxt = (min) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ' ' + String(min % 60).padStart(2, '0') : ''}` : `${min} min`);
const monthName = (m) => { const s = new Date(m + '-15').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); return s[0].toUpperCase() + s.slice(1); };
const monthShort = (m) => new Date(m + '-15').toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '');
const addMonth = (m, k) => { const d = new Date(m + '-15'); d.setMonth(d.getMonth() + k); return isoDay(d).slice(0, 7); };
const monthsOf = (ss) => { const g = {}; ss.forEach((s) => (g[s.date.slice(0, 7)] ||= []).push(s)); return Object.entries(g).sort((a, b) => b[0].localeCompare(a[0])); };
const inMonth = (m) => db.sessions.filter((s) => s.date.startsWith(m));
const progIn = (m) => Object.entries(db.progLog || {}).filter(([d]) => d.startsWith(m)).reduce((n, [, l]) => n + l.length, 0);
const feelAvg = (ss) => (ss.length ? FEEL[Math.round(sum(ss, (s) => +s.feeling || 3) / ss.length)] : '—');
/* Mois affiché dans Stats : le mois en cours, ou le dernier mois avec des séances s'il est encore vide */
function statMonth() {
  if (E.month) return E.month;
  const cur = isoDay().slice(0, 7);
  if (inMonth(cur).length || !db.sessions.length) return cur;
  return db.sessions.map((s) => s.date.slice(0, 7)).sort().pop();
}
/* Bandeau en haut du journal : le mois en cours, et le mois dernier tant que celui-ci démarre */
/* Ma semaine : 7 jours, séances faites, séances prévues, routines, résumé */
function weekHTML() {
  const off = E.wk || 0, now = new Date(isoDay() + 'T12:00:00'), mon = new Date(now); mon.setDate(now.getDate() - ((now.getDay() + 6) % 7) + 7 * off);
  const days = [...Array(7)].map((_, i) => { const d = new Date(mon); d.setDate(mon.getDate() + i); return isoDay(d); });
  const wp = typeof weekPlan === 'function' ? weekPlan(new Date(days[0] + 'T12:00:00')) : { mon: true, we: false, text: '' };
  const planned = { [days[0]]: wp.mon ? 'Séance 1 au practice' : null, [days[5]]: wp.we ? 'Parcours' : null };
  const hd = typeof H === 'function' ? H() : null, ses = db.sessions.filter((s) => s.date >= days[0] && s.date <= days[6]);
  const pills = days.map((d, i) => { const ss = ses.filter((s) => s.date === d), rt = hd && (hd.days[d]?.r.length || 0) >= hd.routines.length && hd.routines.length;
    const dots = ss.map((s) => `<span class="wk-dot" style="background:${SESSION_COLORS[s.type] || 'var(--red)'}">✓</span>`).join('') || (planned[d] && d >= isoDay() ? '<span class="wk-dot plan">○</span>' : '');
    return `<button class="${d === isoDay() ? 'today' : ''}" data-a="st-day" data-d="${d}"><small>${['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'][i]}</small><b>${+d.slice(8)}</b>${dots}${(db.progLog || {})[d]?.length ? `<span class="wk-dot pg">${db.progLog[d].length}</span>` : ''}${rt ? '<span class="wk-dot rt"></span>' : ''}</button>`; }).join('');
  const progMin = days.filter((d) => !ses.some((s) => s.date === d)).reduce((n, d) => n + ((db.progLog || {})[d]?.length || 0) * 5, 0), min = sum(ses, (s) => +s.duration || 0) + progMin, goalMin = 150 + (wp.we ? 120 : 0), nPlan = 2 + (wp.we ? 1 : 0);
  const pw = typeof planWeek === 'function' ? Math.floor(dayN(PLAN_START, days[0]) / 7) + 1 : 0;
  const idea = typeof HOME_IDEAS !== 'undefined' ? HOME_IDEAS[((pw % HOME_IDEAS.length) + HOME_IDEAS.length) % HOME_IDEAS.length] : null;
  const fd = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'numeric' });
  return `<div class="wk-nav"><button data-a="wk" data-d="-1" aria-label="Semaine précédente">‹</button><div><b>${pw > 0 ? 'Semaine ' + pw : 'Semaine'}</b><span>${esc(wp.text || '')} · ${fd(days[0])} au ${fd(days[6])}</span></div><button data-a="wk" data-d="1" ${off >= 0 ? 'disabled' : ''} aria-label="Semaine suivante">›</button></div>
    <div class="wk-card"><div class="wk-head"><b>Ma semaine</b><span>du ${fmtDay(days[0])} au ${fmtDay(days[6])}</span></div><div class="wk-days">${pills}</div>
      <div class="wk-leg"><span><i style="background:var(--green)"></i>Séance faite</span><span><i style="background:var(--sand)"></i>Exercices du programme</span><span><i style="background:var(--yellow)"></i>Routines faites</span><span><i class="d"></i>Prévue</span></div>
      <p class="foot" style="margin:8px 4px 0">Touchez un jour pour ajouter ou corriger une séance.</p></div>
    <div class="wk-sum"><div class="big"><b>${hTxt(min)}</b><span>d'entraînement sur ${hTxt(goalMin)} prévues</span></div>
      <div class="k">${ses.length} séance${ses.length > 1 ? 's' : ''} faite${ses.length > 1 ? 's' : ''} sur ${nPlan}</div><div class="wk-bar"><i style="width:${Math.min(100, (min / goalMin) * 100)}%"></i></div>
      ${idea ? `<p><b>Petite action de la semaine</b><br>${esc(idea.t)} : ${esc(idea.faire[0])}</p>` : ''}</div>`;
}
function monthPeek() {
  const cur = isoDay().slice(0, 7), prev = addMonth(cur, -1), ms = inMonth(cur), pm = inMonth(prev);
  const cell = (m, ss, lbl) => `<button class="peek" data-a="stats-month" data-m="${m}"><span>${lbl}</span><b>${hTxt(sum(ss, (s) => +s.duration || 0))}</b><i>${ss.length} séance${ss.length > 1 ? 's' : ''} ${ss.length ? feelAvg(ss) : ''}</i></button>`;
  return `<div class="peeks mt">${cell(cur, ms, monthName(cur))}${cell(prev, pm, monthName(prev))}</div>`;
}
function donut(parts, total, label) {
  const R = 54, C = 2 * Math.PI * R; let off = 0;
  const arcs = parts.map(([v, col]) => { const L = (v / (total || 1)) * C, s = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${col}" stroke-width="16" stroke-dasharray="${Math.max(0, L - 2)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"/>`; off += L; return s; }).join('');
  return `<svg viewBox="0 0 140 140" class="donut"><circle r="${R}" cx="70" cy="70" fill="none" stroke="var(--fill)" stroke-width="16"/>${arcs}<text x="70" y="68" text-anchor="middle" class="d-big">${label[0]}</text><text x="70" y="88" text-anchor="middle" class="d-sm">${label[1]}</text></svg>`;
}
function statsHTML() {
  const m = statMonth(), ms = inMonth(m), prevM = inMonth(addMonth(m, -1)), cur = isoDay().slice(0, 7);
  const min = sum(ms, (s) => +s.duration || 0), pmin = sum(prevM, (s) => +s.duration || 0), diff = min - pmin;
  const nav = `<div class="mnav"><button data-a="stats-month" data-m="${addMonth(m, -1)}" aria-label="Mois précédent">‹</button><b>${monthName(m)}</b><button data-a="stats-month" data-m="${addMonth(m, 1)}" ${m >= cur ? 'disabled' : ''} aria-label="Mois suivant">›</button></div>`;
  // Carte héros
  const hero = `<div class="st-hero"><div class="st-k">Temps d'entraînement</div><div class="st-big">${hTxt(min)}</div>
    <div class="st-cmp ${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}">${pmin || min ? (diff === 0 ? 'Autant qu\'en' : (diff > 0 ? '▲ ' : '▼ ') + hTxt(Math.abs(diff)) + (diff > 0 ? ' de plus qu\'en' : ' de moins qu\'en')) + ' ' + monthName(addMonth(m, -1)).split(' ')[0].toLowerCase() : 'Aucune séance pour l\'instant'}</div>
    <button class="st-edit" data-a="st-month-edit" data-m="${m}">✎ Modifier</button>
    <div class="st-row"><div><b>${ms.length}</b><span>Séances</span></div><div><b>${sum(ms, (s) => (s.drills || []).length) + progIn(m)}</b><span>Exercices</span></div><div><b>${feelAvg(ms)}</b><span>Ressenti</span></div></div></div>`;
  // Calendrier du mois
  const first = new Date(m + '-01T12:00:00'), nDays = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), lead = (first.getDay() + 6) % 7;
  const byDay = {}; ms.forEach((s) => (byDay[s.date] ||= []).push(s));
  const cal = `<div class="card pad mt"><div class="st-h">Mes jours d'entraînement</div><div class="cal">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => `<i>${d}</i>`).join('')}${'<span class="blank"></span>'.repeat(lead)}
    ${[...Array(nDays)].map((_, i) => { const d = `${m}-${String(i + 1).padStart(2, '0')}`, ss = byDay[d] || [];
      return `<button class="${ss.length ? 'on' : ''} ${d === isoDay() ? 'today' : ''}" data-a="st-day" data-d="${d}" ${d > isoDay() ? 'disabled' : ''} ${ss.length ? `style="background:${SESSION_COLORS[ss[0].type] || 'var(--accent)'}"` : ''}>${i + 1}</button>`; }).join('')}</div>
    <p class="foot" style="margin:10px 0 0">Touchez un jour pour ajouter ou corriger une séance. ${Object.keys(byDay).length} jour${Object.keys(byDay).length > 1 ? 's' : ''} d'entraînement${weeksStreak() > 1 ? ` · 🔥 ${weeksStreak()} semaines d'affilée` : ''}</p></div>`;
  // Répartition par type
  const by = {}; ms.forEach((s) => { const x = (by[s.type] ||= { min: 0, n: 0, feel: 0 }); x.min += +s.duration || 0; x.n++; x.feel += +s.feeling || 3; });
  const types = Object.entries(by).sort((a, b) => b[1].min - a[1].min);
  const rep = types.length ? `<div class="card pad mt"><div class="st-h">Ce que je travaille le plus</div><div class="st-donut">${donut(types.map(([t, x]) => [x.min, SESSION_COLORS[t] || 'var(--accent)']), min, [hTxt(min), 'au total'])}
      <div class="st-leg">${types.map(([t, x]) => `<div><span class="dot" style="background:${SESSION_COLORS[t] || 'var(--accent)'}"></span><span class="lt">${esc(t)}</span><b>${Math.round((x.min / (min || 1)) * 100)} %</b></div>`).join('')}</div></div>
      <div class="st-list">${types.map(([t, x]) => `<div data-a="st-month-edit" data-m="${m}" data-t="${esc(t)}"><span class="lt">${esc(t)}</span><span class="lv">${x.n} séance${x.n > 1 ? 's' : ''} · ${hTxt(x.min)}</span><span>${FEEL[Math.round(x.feel / x.n)]}</span>${I.chev}</div>`).join('')}</div>
      <p class="st-tip">${tipFor(types, by)}</p></div>` : '';
  // 6 derniers mois
  const months = [...Array(6)].map((_, i) => addMonth(m, i - 5)), mm = months.map((x) => ({ m: x, ss: inMonth(x) })), top = Math.max(60, ...mm.map((x) => sum(x.ss, (s) => +s.duration || 0)));
  const bars = `<div class="card pad mt"><div class="st-h">Sur 6 mois</div><div class="bars6">${mm.map(({ m: x, ss }) => { const t = {}; ss.forEach((s) => (t[s.type] = (t[s.type] || 0) + (+s.duration || 0)));
      const tot = sum(ss, (s) => +s.duration || 0);
      return `<button class="b6 ${x === m ? 'sel' : ''}" data-a="stats-month" data-m="${x}"><em>${tot ? hTxt(tot) : ''}</em><div class="b6-col" style="height:${(tot / top) * 100}%">${Object.entries(t).map(([k, v]) => `<i style="flex:${v};background:${SESSION_COLORS[k] || 'var(--accent)'}"></i>`).join('')}</div><span>${monthShort(x)}</span></button>`; }).join('')}</div></div>`;
  // Exercices les plus faits
  const ex = {};
  ms.forEach((s) => (s.drills || []).forEach((id) => { const b = sigById(id); const k = b ? (b.title || b.snippet || '@' + b.author).slice(0, 48) : 'Exercice Instagram'; ex[k] = (ex[k] || 0) + 1; }));
  Object.entries(db.progLog || {}).filter(([d]) => d.startsWith(m)).forEach(([, l]) => l.forEach((id) => { const p = (typeof PROGRAMME !== 'undefined' ? PROGRAMME : []).find((q) => q.id === id); if (p) ex[p.titre] = (ex[p.titre] || 0) + 1; }));
  const tops = Object.entries(ex).sort((a, b) => b[1] - a[1]).slice(0, 5), tmax = tops.length ? tops[0][1] : 1;
  const exs = `<div class="card pad mt"><div class="st-h" style="display:flex;justify-content:space-between">Exercices les plus faits<button class="link" data-a="st-prog" data-m="${m}">Modifier</button></div>${tops.length ? '' : '<div class="muted" style="font-size:14px">Aucun exercice noté ce mois-ci.</div>'}${tops.map(([t, n], i) => `<div class="tstat-bar"><div class="tstat-bt"><span>${i === 0 ? '🥇 ' : ''}${esc(t)}</span><b>${n}×</b></div><div class="tstat-track"><i style="width:${(n / tmax) * 100}%"></i></div></div>`).join('')}</div>`;
  // Méthode Harada sur le mois
  let hr = '';
  if (typeof H === 'function') {
    const h = H(), days = Object.entries(h.days).filter(([d]) => d.startsWith(m)), done = sum(days, ([, v]) => v.r.length), full = days.filter(([, v]) => v.r.length >= h.routines.length && h.routines.length).length;
    const elapsed = m === cur ? new Date().getDate() : nDays, pct = Math.round((done / ((h.routines.length || 1) * elapsed)) * 100);
    hr = `<button class="card pad mt st-hr" data-a="harada"><div class="st-h" style="color:var(--gold)">Routines Harada</div><div class="st-hr-r">${typeof ring === 'function' ? ring(pct, 56, 6) : ''}<div><b>${pct} %</b><span>des routines faites · ${full} journée${full > 1 ? 's' : ''} complète${full > 1 ? 's' : ''}</span></div>${I.chev}</div></button>`;
  }
  return nav + hero + (ms.length ? rep : `<div class="group mt"><div class="empty">Aucune séance en ${monthName(m).toLowerCase()}.<br>Touchez ‹ pour voir les mois précédents.</div></div>`) + cal + bars + exs + hr;
}
/* Feuilles de modification des stats */
function sheetDayStats(d) {
  const ss = db.sessions.filter((s) => s.date === d);
  openSheet(sheetHead(fmtDay(d, { weekday: 'long', day: 'numeric', month: 'long' }))
    + (ss.length ? `<div class="group">${ss.map(sessionRow2).join('')}</div>` : `<div class="group"><div class="empty">Aucune séance ce jour-là.</div></div>`)
    + `<div class="btns"><button class="btn" data-a="st-add" data-d="${d}">${I.plus}Ajouter une séance ce jour-là</button></div>`);
}
function sheetMonthEdit(m, type) {
  const ss = inMonth(m).filter((s) => !type || s.type === type), last = m === isoDay().slice(0, 7) ? isoDay() : `${m}-15`;
  openSheet(sheetHead(type ? `${esc(type)} · ${monthName(m)}` : monthName(m))
    + `<p class="foot" style="margin:0 4px 10px">Touchez une séance pour changer sa date, sa durée, son type ou son ressenti. Les stats se recalculent toutes seules.</p>`
    + (ss.length ? `<div class="group">${ss.map(sessionRow2).join('')}</div>` : `<div class="group"><div class="empty">Aucune séance.</div></div>`)
    + `<div class="btns"><button class="btn" data-a="st-add" data-d="${last}">${I.plus}Ajouter une séance oubliée</button></div>`);
}
function sheetProgMonth(m) {
  const P = typeof PROGRAMME !== 'undefined' ? PROGRAMME : [];
  const cnt = (id) => Object.entries(db.progLog || {}).filter(([d]) => d.startsWith(m)).reduce((n, [, l]) => n + l.filter((x) => x === id).length, 0);
  openSheet(sheetHead(`Exercices · ${monthName(m)}`)
    + `<p class="foot" style="margin:0 4px 10px">Combien de fois avez-vous fait chaque exercice du programme ce mois-ci ?</p><div class="group plain" id="st-prog">`
    + P.map((p) => `<div class="row"><div class="main"><div class="t">${esc(p.titre)}</div></div><div class="mini-step"><button data-a="st-prog-step" data-m="${m}" data-id="${p.id}" data-d="-1">−</button><b>${cnt(p.id)}</b><button data-a="st-prog-step" data-m="${m}" data-id="${p.id}" data-d="1">+</button></div></div>`).join('')
    + `</div><p class="foot">Les exercices Instagram se modifient dans chaque séance.</p>`);
}
function tipFor(types, by) {
  const missing = SESSION_TYPES.filter((t) => !by[t] && t !== 'Physique');
  const [t0, x0] = types[0], tot = types.reduce((a, [, x]) => a + x.min, 0), share = Math.round((x0.min / tot) * 100);
  if (share >= 60 && types.length > 1) return `Vous passez ${share} % de votre temps en ${t0.toLowerCase()}. Pensez à équilibrer.`;
  if (missing.includes('Putting')) return 'Pas de putting ce mois-ci : c\'est souvent là que se gagnent le plus de coups.';
  if (missing.length) return `Pas encore travaillé ce mois-ci : ${missing.join(', ').toLowerCase()}.`;
  return 'Bel équilibre : tous les domaines ont été travaillés.';
}
function weeksStreak() {
  const wk = (d) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return isoDay(x); };
  const set = new Set(db.sessions.map((s) => wk(s.date))); let n = 0; const d = new Date(wk(isoDay()) + 'T12:00:00');
  if (!set.has(isoDay(d))) d.setDate(d.getDate() - 7);
  while (set.has(isoDay(d))) { n++; d.setDate(d.getDate() - 7); }
  return n;
}
function exCard(b) {
  const st = drillStats(b.id);
  return `<button class="ex-card" data-a="ex-open" data-id="${esc(b.id)}"><div class="ex-im">${thumbTag(b)}<span class="ex-th">${esc(b.theme)}</span>${plan().includes(b.id) ? '<span class="ex-star">★</span>' : ''}</div>
    <div class="ex-t">${esc((b.title || b.snippet || '@' + b.author).slice(0, 70))}</div><div class="ex-s">@${esc(b.author)}${st.n ? ` · fait ${st.n}×` : ''}</div></button>`;
}
function exercisesHTML() {
  if (E.err) return `<div class="group mt"><div class="empty">Impossible d'ouvrir vos signets (${esc(E.err)}). Vérifiez votre lien personnel.<div class="btns"><button class="btn gray" data-a="sig-link">Recoller mon lien</button></div></div></div>`;
  if (!E.golf) return '<div class="group mt"><div class="empty"><span class="spin"></span> Déchiffrement de vos signets…</div></div>';
  const counts = {}; E.golf.forEach((b) => (counts[b.theme] = (counts[b.theme] || 0) + 1));
  const q = norm(E.q.trim());
  const list = E.golf.filter((b) => (E.theme === 'Tous' || (E.theme === '★' ? plan().includes(b.id) : b.theme === E.theme)) && (!q || norm(`${b.title} ${b.snippet} ${b.author}`).includes(q)));
  setTimeout(() => loadThumbs(list.slice(0, 60)), 0);
  return `<div class="search mt">${I.search}<input type="search" id="t-q" placeholder="Rechercher un exercice" value="${esc(E.q)}" autocomplete="off"></div>
    <div class="chips mt">${[['Tous', E.golf.length], ['★', plan().length], ...THEMES.map(([k]) => [k, counts[k] || 0]).filter((x) => x[1])].map(([k, n]) => `<button data-a="t-theme" data-v="${esc(k)}" class="${E.theme === k ? 'on' : ''}">${k === '★' ? '★ À travailler' : esc(k)} <span class="muted">${n}</span></button>`).join('')}</div>
    <div class="ex-grid">${list.slice(0, 120).map(exCard).join('') || '<div class="empty">Aucun exercice.</div>'}</div>
    ${list.length > 120 ? `<p class="foot">${list.length - 120} autres : affinez avec la recherche.</p>` : ''}
    <p class="foot">Vos ${E.golf.length} signets Instagram de la catégorie Golf, classés automatiquement par thème. <a href="signets/" style="color:var(--accent)">Tous mes signets</a></p>`;
}
function sessionRow2(s) {
  const dr = (s.drills || []).map(sigById).filter(Boolean);
  return `<div class="row" style="align-items:flex-start"><div class="ic" style="background:${SESSION_COLORS[s.type] || 'var(--accent)'}">${I.train}</div><div class="main" data-a="session-edit" data-id="${s.id}" style="cursor:pointer"><div class="t">${esc(s.type)} · ${s.duration} min ${FEEL[s.feeling] || ''}</div><div class="s" style="white-space:normal">${fmtDay(s.date, { day: 'numeric', month: 'long' })}${s.notes ? ' — ' + esc(s.notes) : ''}</div>
    ${dr.length ? `<div class="drills">${dr.map((b) => `<button class="drill" data-a="ex-open" data-id="${esc(b.id)}">${thumbTag(b)}</button>`).join('')}</div>` : (s.drills?.length ? `<div class="s">${s.drills.length} exercice(s)</div>` : '')}</div>
    <button class="del edit" data-a="session-edit" data-id="${s.id}" aria-label="Modifier">✎</button></div>`;
}

/* ================= Programme (analyse du swing + vidéos + signets) ================= */
const ytStart = (u) => +((String(u).match(/[?&]t=(\d+)/) || [])[1] || 0);
const ytAt = (u) => { const s = ytStart(u); return s ? ` · à partir de ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : ''; };
const ytId = (u) => (String(u).match(/(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/) || [])[1];
const progDone = (id) => Object.values(db.progLog || {}).filter((l) => l.includes(id)).length;
/* Minuteur des tranches de 5 minutes */
const SLICE = 5 * 60;
const PT = { id: null, left: 0, run: false, seq: false, iv: null, wl: null };
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function beep(n = 3) {
  try { const A = new (window.AudioContext || window.webkitAudioContext)(); for (let i = 0; i < n; i++) { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = 880; o.connect(g); g.connect(A.destination); const t = A.currentTime + i * .35; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.4, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .25); o.start(t); o.stop(t + .3); } } catch {}
  try { navigator.vibrate && navigator.vibrate([300, 150, 300]); } catch {}
}
function ptPaint() {
  const box = PT.id && $(`#pt-${PT.id}`); if (!box) return;
  box.querySelector('b').textContent = mmss(PT.left);
  box.querySelector('.pt-bar i').style.width = `${(1 - PT.left / SLICE) * 100}%`;
  box.querySelector('[data-a=pt-pause]').textContent = PT.run ? 'Pause' : 'Reprendre';
}
function ptTick() {
  if (!PT.run) return; PT.left--; ptPaint();
  if (PT.left > 0) return;
  clearInterval(PT.iv); PT.run = false; beep();
  const l = ((db.progLog ||= {})[isoDay()] ||= []); if (!l.includes(PT.id)) l.push(PT.id); save();
  const k = PROGRAMME.findIndex((p) => p.id === PT.id), next = PROGRAMME[k + 1];
  if (PT.seq && next) { toast(`5 min terminées ✓ Suivant : ${next.titre}`); ptStart(next.id, true); }
  else { const seq = PT.seq; ptStop(); if (seq) ptSaveSession(); else toast('5 minutes terminées ✓'); }
}
async function ptStart(id, seq = false) {
  clearInterval(PT.iv); Object.assign(PT, { id, left: SLICE, run: true, seq }); if (!PT.t0 || !seq) PT.t0 = Date.now();
  try { if ('wakeLock' in navigator && !PT.wl) PT.wl = await navigator.wakeLock.request('screen'); } catch {}
  render(); PT.iv = setInterval(ptTick, 1000);
  setTimeout(() => { const c = $(`#pt-${id}`); if (c) c.closest('.prog').scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
}
function ptStop() { clearInterval(PT.iv); PT.id = null; PT.run = false; PT.seq = false; try { PT.wl && PT.wl.release(); } catch {} PT.wl = null; render(); }
function ptSaveSession() {
  const min = Math.max(5, Math.round((Date.now() - (PT.t0 || Date.now())) / 300000) * 5);
  db.sessions.unshift({ id: uid(), type: 'Practice', date: isoDay(), duration: min, feeling: 3, notes: `Programme en tranches de 5 min (${PROGRAMME.length} exercices)`, drills: [] });
  db.sessions.sort((a, b) => b.date.localeCompare(a.date)); save(); render(); toast(`Séance de ${hTxt(min)} ajoutée au journal ✓`);
}
const ptBox = (p) => PT.id === p.id
  ? `<div class="pt" id="pt-${p.id}"><div class="pt-top"><span>⏱ Tranche de 5 min${PT.seq ? ` · ${PROGRAMME.findIndex((q) => q.id === p.id) + 1}/${PROGRAMME.length}` : ''}</span><b>${mmss(PT.left)}</b></div><div class="pt-bar"><i style="width:${(1 - PT.left / SLICE) * 100}%"></i></div>
     <div class="pt-btns"><button data-a="pt-pause">${PT.run ? 'Pause' : 'Reprendre'}</button>${PT.seq ? '<button data-a="pt-next">Suivant ›</button>' : ''}<button data-a="pt-stop">Arrêter</button></div></div>`
  : `<button class="pt-go" data-a="pt-start" data-id="${p.id}">⏱ Lancer 5 min</button>`;
const ytListId = (u) => (String(u || '').match(/[?&]list=([\w-]+)/) || [])[1];
function ytListHTML() {
  const u = db.settings.ytList, id = ytListId(u);
  return `<div class="card pad mt"><div class="st-h">Ma playlist YouTube</div>`
    + (id ? `<div class="ytv"><iframe src="https://www.youtube-nocookie.com/embed/videoseries?list=${id}&playsinline=1&rel=0&hl=fr&cc_lang_pref=fr" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy" title="Ma playlist"></iframe></div>
         <div class="btns two"><a class="btn" href="https://www.youtube.com/playlist?list=${id}" target="_blank" rel="noopener">Ouvrir dans YouTube</a><button class="btn gray" data-a="yt-list">Changer</button></div>`
       : `<p class="foot" style="margin:0 0 12px">Rangez vos vidéos de golf dans une playlist YouTube (« Enregistrer » sous une vidéo, puis « Nouvelle playlist »), mettez-la en « Non répertoriée » ou « Publique », puis collez son lien ici : elle s'affichera dans Mon Golf.</p><div class="btns"><button class="btn" data-a="yt-list">Coller le lien de ma playlist</button></div>`)
    + `</div>`;
}
function programmeHTML() {
  if (typeof PROGRAMME === 'undefined') return '';
  const today = (db.progLog ||= {})[isoDay()] || [];
  const tag = (v) => (/^Validé|^Bien/.test(v) ? ['ok', '✓'] : /^À vérifier|^C'est le test/.test(v) ? ['check', '?'] : ['work', '!']);
  return `<div class="pt-seq"><div><b>Séance en tranches de 5 minutes</b><span>${PROGRAMME.length} exercices × 5 min = ${hTxt(PROGRAMME.length * 5)}. L'appli sonne à chaque fin de tranche et passe au suivant.</span></div>
      ${PT.seq ? '<button class="btn gray" data-a="pt-stop">Arrêter la séance</button>' : `<button class="btn" data-a="pt-seq">⏱ Lancer la séance (${hTxt(PROGRAMME.length * 5)})</button>`}</div>
    <p class="foot" style="margin:12px 4px 14px">Tiré de l'analyse de votre swing au sandwedge et des consignes de votre pro. Les vidéos se lisent ici même et démarrent au moment où l'exercice est expliqué. Les vidéos en anglais sont doublées par une voix française ; « Mes signets » cherche dans vos vidéos Instagram.</p>`
    + PROGRAMME.map((p, i) => { const [cls, ic] = tag(p.vu), done = today.includes(p.id), n = progDone(p.id);
      return `<div class="card pad prog ${done ? 'done' : ''}"><div class="prog-top"><span class="prog-n">${i + 1}</span><div class="main"><div class="prog-t">${esc(p.titre)}</div><div class="prog-b">${esc(p.but)}</div></div><span class="pill">5 min</span></div>${ptBox(p)}
        <div class="prog-vu ${cls}"><b>${ic}</b>${esc(p.vu)}</div>
        <ol class="prog-steps">${p.faire.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
        <div class="prog-vids">${p.videos.map(([t, u]) => ytBlock(t, u)).join('')}</div>
        <div class="prog-sig">${p.signets.map((q) => `<button data-a="prog-sig" data-q="${esc(q)}">${I.search}${esc(q)}</button>`).join('')}</div>
        <div class="prog-foot"><details><summary>Sources</summary>${p.sources.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(' · ')}</details>
          <button class="btn small ${done ? 'gray' : ''}" data-a="prog-done" data-id="${p.id}">${done ? '✓ Fait aujourd\'hui' : 'Je l\'ai fait'}${n ? ` · ${n}×` : ''}</button></div></div>`; }).join('')
    + ytListHTML()
    + `<div class="btns"><button class="btn" data-a="prog-mail">✉︎ Envoyer le programme par mail</button><a class="btn gray" href="#" data-a="prog-pdf">⤓ Le programme en PDF</a></div>`;
}

/* ================= Feuilles ================= */
function sheetExercise(id) {
  const b = sigById(id); if (!b) return;
  const st = drillStats(id), inPlan = plan().includes(id);
  openSheet(sheetHead(esc(b.theme)) + `<div class="ex-big">${thumbTag(b)}</div>
    <div class="card pad mt"><div class="muted" style="font-size:14px">@${esc(b.author)}</div><div style="font-weight:600;margin-top:4px">${esc(b.title || b.snippet)}</div><div id="ex-cap" class="muted" style="font-size:14px;margin-top:8px;white-space:pre-line"></div>
      <div class="muted" style="font-size:13px;margin-top:10px">${st.n ? `Travaillé ${st.n} fois · dernière fois le ${fmtDay(st.last, { day: 'numeric', month: 'long' })}` : 'Pas encore travaillé'}</div></div>
    <div class="btns"><a class="btn insta" href="${esc(b.url)}" target="_blank" rel="noopener">${I.insta}Voir la vidéo sur Instagram</a>
      <button class="btn ${inPlan ? 'gray' : 'gold'}" data-a="ex-plan" data-id="${esc(id)}">${inPlan ? '★ Retirer de « À travailler »' : '☆ Ajouter à « À travailler »'}</button>
      <button class="btn tinted" data-a="ex-did" data-id="${esc(id)}">${I.plus}Je l'ai travaillé aujourd'hui</button></div>`);
  loadThumbs([b]);
  if (window.SG && b.caption === '' && b.cp == null) {} // légende courte déjà dans le titre
}
function sheetSession2(pre = [], edit = null, day = null) {
  const s = edit || { type: SESSION_TYPES[0], date: day || isoDay(), duration: 60, feeling: 3, notes: '', drills: pre };
  pre = s.drills || [];
  const choices = [...new Set([...pre, ...plan(), ...(E.golf || []).slice(0, 12).map((b) => b.id)])].map(sigById).filter(Boolean);
  openSheet(sheetHead(edit ? 'Modifier la séance' : 'Nouvelle séance', `data-a="session-save2" data-id="${edit ? edit.id : ''}">${edit ? 'Enregistrer' : 'Ajouter'}`, 'Annuler')
    + `<div class="group plain"><div class="field col" style="padding-top:12px;padding-bottom:12px"><div class="seg" id="ss-type" style="grid-auto-flow:row;grid-template-columns:repeat(3,1fr)">${SESSION_TYPES.map((t) => `<button type="button" data-v="${t}" class="${t === s.type ? 'on' : ''}">${t}</button>`).join('')}</div></div></div>
     <div class="group plain mt"><div class="field"><label>Date</label><input type="date" id="ss-date" value="${s.date}"></div>
       <div class="field"><label>Durée</label><div class="dur-step"><button type="button" data-a="dur" data-d="-5" aria-label="Moins 5 minutes">−</button><b id="ss-dur-t">${hTxt(+s.duration || 60)}</b><button type="button" data-a="dur" data-d="5" aria-label="Plus 5 minutes">+</button></div><input type="hidden" id="ss-dur" value="${+s.duration || 60}"></div></div>
     ${choices.length ? `<div class="gh">Exercices travaillés</div><div class="ex-pick" id="ss-drills">${choices.map((b) => `<button type="button" class="pick ${pre.includes(b.id) ? 'on' : ''}" data-id="${esc(b.id)}">${thumbTag(b)}<span>${esc((b.title || b.snippet || b.theme).slice(0, 40))}</span></button>`).join('')}</div>` : ''}
     <div class="gh">Ressenti</div><div class="group plain"><div class="days" id="ss-feel">${[1, 2, 3, 4, 5].map((v) => `<button type="button" data-v="${v}" class="${v === (+s.feeling || 3) ? 'on' : ''}" style="font-size:22px;width:52px;height:52px">${FEEL[v]}</button>`).join('')}</div></div>
     <div class="gh">Mes sensations</div><div class="group plain"><div class="field col"><textarea id="ss-notes" placeholder="Ce que j'ai travaillé, ce que j'ai ressenti, ce qui marche…">${esc(s.notes || '')}</textarea></div></div>
     ${edit ? `<div class="btns"><button class="btn danger" data-a="del-session" data-id="${edit.id}">Supprimer la séance</button></div>` : ''}`);
  const single = (sel) => $$(sel + ' button').forEach((x) => (x.onclick = () => $$(sel + ' button').forEach((y) => y.classList.toggle('on', y === x))));
  single('#ss-type'); single('#ss-feel');
  $$('#ss-drills .pick').forEach((x) => (x.onclick = () => x.classList.toggle('on')));
  loadThumbs(choices);
}

/* ================= Actions ================= */
Object.assign(A, {
  't-seg': (b) => { E.seg = b.dataset.v; go('train'); },
  'st-day': (b) => sheetDayStats(b.dataset.d),
  'st-add': (b) => { closeSheet(); setTimeout(() => sheetSession2([], null, b.dataset.d), 60); },
  'st-month-edit': (b) => sheetMonthEdit(b.dataset.m, b.dataset.t),
  'st-prog': (b) => sheetProgMonth(b.dataset.m),
  'st-prog-step': (b) => {
    const m = b.dataset.m, id = b.dataset.id, log = (db.progLog ||= {});
    if (+b.dataset.d > 0) { const d = m === isoDay().slice(0, 7) ? isoDay() : `${m}-15`; (log[d] ||= []).push(id); }
    else { const d = Object.keys(log).filter((k) => k.startsWith(m) && log[k].includes(id)).sort().pop(); if (!d) return; log[d].splice(log[d].lastIndexOf(id), 1); if (!log[d].length) delete log[d]; }
    save(); render(); sheetProgMonth(m);
  },
  wk: (b) => { E.wk = Math.min(0, (E.wk || 0) + +b.dataset.d); go('train'); },
  dur: (b) => { const i = $('#ss-dur'), v = Math.min(480, Math.max(5, Math.round((+i.value + +b.dataset.d) / 5) * 5)); i.value = v; $('#ss-dur-t').textContent = hTxt(v); },
  'stats-month': (b) => { E.month = b.dataset.m; E.seg = 'stats'; go('train'); },
  't-theme': (b) => { E.theme = b.dataset.v; render(); },
  'ex-open': (b) => sheetExercise(b.dataset.id),
  'ex-plan': (b) => { const id = b.dataset.id, p = plan(); const i = p.indexOf(id); if (i >= 0) p.splice(i, 1); else p.unshift(id); save(); closeSheet(); render(); toast(i >= 0 ? 'Retiré' : 'Ajouté à « À travailler »'); },
  'ex-did': (b) => { closeSheet(); setTimeout(() => sheetSession2([b.dataset.id]), 60); },
  'new-session': () => sheetSession2(),
  'session-save2': (b) => {
    const data = { type: $('#ss-type button.on').dataset.v, date: $('#ss-date').value || isoDay(), duration: +$('#ss-dur').value,
      feeling: +$('#ss-feel button.on').dataset.v, notes: $('#ss-notes').value.trim(), drills: $$('#ss-drills .pick.on').map((x) => x.dataset.id) };
    const old = b.dataset.id && db.sessions.find((x) => x.id === b.dataset.id);
    if (old) Object.assign(old, data); else db.sessions.unshift({ id: uid(), ...data });
    db.sessions.sort((a, b) => b.date.localeCompare(a.date)); save(); closeSheet(); if (E.seg !== 'stats') E.seg = 'journal'; else E.month = data.date.slice(0, 7); go('train'); toast(old ? 'Séance modifiée' : 'Séance ajoutée');
  },
  'session-edit': (b) => { const s = db.sessions.find((x) => x.id === b.dataset.id); if (s) sheetSession2([], s); },
  'sig-link': () => sheetSigKey(true),
  'prog-sig': (b) => { E.seg = 'ex'; E.q = b.dataset.q; E.theme = 'Tous'; if (!sigKey()) return sheetSigKey(true); go('train'); },
  'prog-pdf': async () => {
    if (!vault.hasKey()) return vault.ask();
    try { location.href = await vault.url('programme.pdf'); } catch { toast('PDF illisible : vérifiez le lien privé'); }
  },
  'prog-mail': async () => {
    const text = 'Mon programme golf : analyse du swing, 7 exercices avec vidéos et sources.';
    try {
      const blob = await (await fetch(await vault.url('programme.pdf'))).blob(), file = new File([blob], 'Mon programme sandwedge.pdf', { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Mon programme golf', text }); return; }
    } catch (err) { if (err && err.name === 'AbortError') return; }
    location.href = `mailto:?subject=${encodeURIComponent('Mon programme golf')}&body=${encodeURIComponent(text + '\n\n' + new URL('./', location.href).href)}`;
  },
  'yt-play': (b) => {
    if (typeof dubStop === 'function') dubStop();
    $$('.ytv').forEach((w) => { if (w.dataset.html && !w.querySelector('.ytv-play')) w.innerHTML = w.dataset.html; });
    const box = b.parentElement; box.dataset.html = box.innerHTML;
    playDub(box, b.dataset.id, +b.dataset.s || 0);
  },
  'dub-toggle': (b) => {
    DB.on = !DB.on; try { speechSynthesis.cancel(); } catch {}
    if (DB.p) { if (DB.on) DB.p.mute(); else DB.p.unMute(); }
    b.classList.toggle('on', DB.on); b.textContent = DB.on ? '🔊 Voix française activée · toucher pour le son d\'origine' : '🔈 Son d\'origine · toucher pour la voix française';
  },
  'yt-list': () => {
    const u = prompt('Collez le lien de votre playlist YouTube (il contient « list= ») :', db.settings.ytList || '');
    if (u == null) return; if (u.trim() && !ytListId(u)) return toast('Ce lien n\'est pas une playlist (il manque « list= »)');
    db.settings.ytList = u.trim(); save(); render(); toast(u.trim() ? 'Playlist ajoutée' : 'Playlist retirée');
  },
  'pt-start': (b) => ptStart(b.dataset.id),
  'pt-seq': () => { PT.t0 = Date.now(); ptStart(PROGRAMME[0].id, true); },
  'pt-pause': () => { PT.run = !PT.run; ptPaint(); },
  'pt-next': () => { PT.left = 1; PT.run = true; ptTick(); },
  'pt-stop': () => { const seq = PT.seq, done = PT.t0 && Date.now() - PT.t0 > 4 * 60e3; ptStop(); if (seq && done && confirm('Enregistrer cette séance dans le journal ?')) ptSaveSession(); },
  'prog-done': (b) => { const l = ((db.progLog ||= {})[isoDay()] ||= []), k = l.indexOf(b.dataset.id); if (k >= 0) l.splice(k, 1); else l.push(b.dataset.id); save(); render(); },
});
document.addEventListener('input', (e) => { if (e.target.id === 't-q') { E.q = e.target.value; const g = $('.ex-grid'); if (g) { const pos = e.target.selectionStart; render(); const i = $('#t-q'); i.focus(); i.setSelectionRange(pos, pos); } } });
