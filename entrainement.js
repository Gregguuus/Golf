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
    E.golf = m.b.map((x) => ({ id: x.id, url: x.u, author: x.a, title: x.t || '', snippet: x.s || '', category: ov[x.a] || x.c, tp: x.tp, ts: x.ts || 0, caption: x.cap || '' }))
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
  const seg = `<div class="seg" style="margin-bottom:6px">${[['journal', 'Journal'], ['prog', 'Programme'], ['ex', `Exercices${E.golf ? ' · ' + E.golf.length : ''}`]].map(([k, l]) => `<button data-a="t-seg" data-v="${k}" class="${E.seg === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  if (!sigKey() && E.seg === 'ex') return header('Entraînement') + seg + `<div class="card pad mt" style="text-align:center"><b>Vos exercices viennent de vos signets Instagram « Golf »</b><p class="muted" style="font-size:15px">Collez une fois votre lien personnel Signets pour les afficher ici.</p><div class="btns"><button class="btn" data-a="sig-link">Relier mes signets</button></div></div>`;
  if (E.seg === 'ex') { loadGolfSignets(); return header('Entraînement') + seg + exercisesHTML(); }
  if (E.seg === 'prog') return header('Entraînement') + seg + programmeHTML();
  const per = TSTAT_PERIODS.find((p) => p[0] === E.per) || TSTAT_PERIODS[0], since = per[2] ? isoDay(new Date(Date.now() - (per[2] - 1) * 864e5)) : '', ms = db.sessions.filter((s) => s.date >= since);
  const pl = plan().map(sigById).filter(Boolean);
  if (sigKey()) loadGolfSignets();
  return header('Entraînement', '', `<button class="icon-btn" data-a="new-session" aria-label="Nouvelle séance">${I.plus}</button>`) + seg
    + (typeof haradaCard === 'function' ? `<div class="mt">${haradaCard()}</div>` : '')
    + `<h2 class="sec" style="margin-top:14px">Mes stats</h2><div class="seg" style="margin-bottom:10px">${TSTAT_PERIODS.map(([k, l]) => `<button data-a="t-per" data-v="${k}" class="${per[0] === k ? 'on' : ''}">${l}</button>`).join('')}</div>`
    + tiles([[ms.length, 'Séances'], [(sum(ms, (s) => s.duration) / 60).toFixed(1).replace('.', ',') + ' h', 'Temps total'], [sum(ms, (s) => (s.drills || []).length) + progCount(since), 'Exercices faits']])
    + trainStatsHTML(ms, since)
    + `<div class="btns"><button class="btn" data-a="new-session">${I.plus}Nouvelle séance</button></div>`
    + `<h2 class="sec">À travailler <button data-a="t-seg" data-v="ex">Choisir</button></h2>`
    + (pl.length ? `<div class="ex-row">${pl.map(exCard).join('')}</div>` : `<div class="group"><div class="empty">${sigKey() ? 'Dans « Exercices », touchez ☆ sur les vidéos que vous voulez travailler.' : 'Reliez vos signets Instagram pour choisir vos exercices.'}</div></div>`)
    + `<h2 class="sec">Historique</h2><div class="group">${db.sessions.map(sessionRow2).join('') || '<div class="empty">Aucune séance enregistrée.</div>'}</div>`;
}
const TSTAT_PERIODS = [['30', '30 jours', 30], ['90', '3 mois', 90], ['365', '1 an', 365], ['all', 'Tout', 0]];
const progCount = (since) => Object.entries(db.progLog || {}).filter(([d]) => d >= since).reduce((n, [, l]) => n + l.length, 0);
const hTxt = (min) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ' ' + String(min % 60).padStart(2, '0') : ''}` : `${min} min`);
/* Sur quoi je travaille le plus : temps par type de séance, ressenti, exercices les plus faits */
function trainStatsHTML(ms, since) {
  if (!ms.length && !progCount(since)) return `<div class="group mt"><div class="empty">Aucune séance sur cette période.</div></div>`;
  const tot = sum(ms, (s) => +s.duration || 0) || 1, by = {};
  ms.forEach((s) => { const x = (by[s.type] ||= { min: 0, n: 0, feel: 0 }); x.min += +s.duration || 0; x.n++; x.feel += +s.feeling || 3; });
  const types = Object.entries(by).sort((a, b) => b[1].min - a[1].min);
  const ex = {};
  ms.forEach((s) => (s.drills || []).forEach((id) => { const b = sigById(id); const k = b ? (b.title || b.snippet || '@' + b.author).slice(0, 48) : 'Exercice Instagram'; ex[k] = (ex[k] || 0) + 1; }));
  Object.entries(db.progLog || {}).filter(([d]) => d >= since).forEach(([, l]) => l.forEach((id) => { const p = (typeof PROGRAMME !== 'undefined' ? PROGRAMME : []).find((q) => q.id === id); if (p) ex[p.titre] = (ex[p.titre] || 0) + 1; }));
  const top = Object.entries(ex).sort((a, b) => b[1] - a[1]).slice(0, 5), topMax = top.length ? top[0][1] : 1;
  return (types.length ? `<div class="card pad mt tstat"><div class="tstat-h">Ce que je travaille le plus</div>
      <div class="tstat-stack">${types.map(([t, x]) => `<i style="flex:${x.min};background:${SESSION_COLORS[t] || 'var(--accent)'}"></i>`).join('')}</div>
      ${types.map(([t, x]) => `<div class="tstat-row"><span class="dot" style="background:${SESSION_COLORS[t] || 'var(--accent)'}"></span><span class="tstat-t">${esc(t)}</span><span class="tstat-v">${hTxt(x.min)} · ${Math.round((x.min / tot) * 100)} %</span><span class="tstat-f" title="Ressenti moyen">${FEEL[Math.round(x.feel / x.n)]}</span></div>`).join('')}
      <p class="foot" style="margin:8px 0 0">${types[0][0]} : ${Math.round((types[0][1].min / tot) * 100)} % de votre temps.${types.length < SESSION_TYPES.length ? ` Pas encore travaillé : ${SESSION_TYPES.filter((t) => !by[t]).join(', ')}.` : ''}</p></div>` : '')
    + (top.length ? `<div class="card pad mt tstat"><div class="tstat-h">Exercices les plus faits</div>${top.map(([t, n]) => `<div class="tstat-bar"><div class="tstat-bt"><span>${esc(t)}</span><b>${n}×</b></div><div class="tstat-track"><i style="width:${(n / topMax) * 100}%"></i></div></div>`).join('')}</div>` : '');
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
const ytId = (u) => (String(u).match(/(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/) || [])[1];
const progDone = (id) => Object.values(db.progLog || {}).filter((l) => l.includes(id)).length;
function programmeHTML() {
  if (typeof PROGRAMME === 'undefined') return '';
  const today = (db.progLog ||= {})[isoDay()] || [];
  const tag = (v) => (/^Validé|^Bien/.test(v) ? ['ok', '✓'] : /^À vérifier|^C'est le test/.test(v) ? ['check', '?'] : ['work', '!']);
  return `<p class="foot" style="margin:12px 4px 14px">Tiré de l'analyse de votre swing au sandwedge et des consignes de votre pro. Les vidéos se lisent ici même (touchez l'image) ; « Mes signets » cherche dans vos vidéos Instagram.</p>`
    + PROGRAMME.map((p, i) => { const [cls, ic] = tag(p.vu), done = today.includes(p.id), n = progDone(p.id);
      return `<div class="card pad prog ${done ? 'done' : ''}"><div class="prog-top"><span class="prog-n">${i + 1}</span><div class="main"><div class="prog-t">${esc(p.titre)}</div><div class="prog-b">${esc(p.but)}</div></div></div>
        <div class="prog-vu ${cls}"><b>${ic}</b>${esc(p.vu)}</div>
        <ol class="prog-steps">${p.faire.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
        <div class="prog-vids">${p.videos.map(([t, u, l]) => { const id = ytId(u); return id
          ? `<div class="ytv"><button class="ytv-play" data-a="yt-play" data-id="${id}" aria-label="Lire ${esc(t)}"><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy"><span class="ytv-btn">▶</span><span class="ytv-l">${l}</span></button>
             <div class="ytv-cap"><span>${esc(t)}</span><a href="${esc(u)}" target="_blank" rel="noopener">YouTube ↗</a></div></div>`
          : `<a class="yt" href="${esc(u)}" target="_blank" rel="noopener"><span class="yt-ic">▶</span><span class="yt-t">${esc(t)}</span><span class="yt-l">${l}</span></a>`; }).join('')}</div>
        <div class="prog-sig">${p.signets.map((q) => `<button data-a="prog-sig" data-q="${esc(q)}">${I.search}${esc(q)}</button>`).join('')}</div>
        <div class="prog-foot"><details><summary>Sources</summary>${p.sources.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(' · ')}</details>
          <button class="btn small ${done ? 'gray' : ''}" data-a="prog-done" data-id="${p.id}">${done ? '✓ Fait aujourd\'hui' : 'Je l\'ai fait'}${n ? ` · ${n}×` : ''}</button></div></div>`; }).join('')
    + `<div class="btns"><button class="btn" data-a="prog-mail">✉︎ Envoyer le programme par mail</button><a class="btn gray" href="programme.pdf" target="_blank" rel="noopener">⤓ Le programme en PDF</a></div>`;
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
function sheetSession2(pre = [], edit = null) {
  const s = edit || { type: SESSION_TYPES[0], date: isoDay(), duration: 60, feeling: 3, notes: '', drills: pre };
  pre = s.drills || [];
  const choices = [...new Set([...pre, ...plan(), ...(E.golf || []).slice(0, 12).map((b) => b.id)])].map(sigById).filter(Boolean);
  openSheet(sheetHead(edit ? 'Modifier la séance' : 'Nouvelle séance', `data-a="session-save2" data-id="${edit ? edit.id : ''}">${edit ? 'Enregistrer' : 'Ajouter'}`, 'Annuler')
    + `<div class="group plain"><div class="field col" style="padding-top:12px;padding-bottom:12px"><div class="seg" id="ss-type" style="grid-auto-flow:row;grid-template-columns:repeat(3,1fr)">${SESSION_TYPES.map((t) => `<button type="button" data-v="${t}" class="${t === s.type ? 'on' : ''}">${t}</button>`).join('')}</div></div></div>
     <div class="group plain mt"><div class="field"><label>Date</label><input type="date" id="ss-date" value="${s.date}"></div>
       <div class="field"><label>Durée</label><select id="ss-dur">${[...new Set([15, 30, 45, 60, 90, 120, 180, 240, +s.duration])].sort((a, b) => a - b).map((v) => `<option value="${v}" ${v === +s.duration ? 'selected' : ''}>${v < 60 ? v + ' min' : Math.floor(v / 60) + ' h' + (v % 60 ? ' ' + (v % 60) : '')}</option>`).join('')}</select></div></div>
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
  't-per': (b) => { E.per = b.dataset.v; go('train'); },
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
    db.sessions.sort((a, b) => b.date.localeCompare(a.date)); save(); closeSheet(); E.seg = 'journal'; go('train'); toast(old ? 'Séance modifiée' : 'Séance ajoutée');
  },
  'session-edit': (b) => { const s = db.sessions.find((x) => x.id === b.dataset.id); if (s) sheetSession2([], s); },
  'sig-link': () => sheetSigKey(true),
  'prog-sig': (b) => { E.seg = 'ex'; E.q = b.dataset.q; E.theme = 'Tous'; if (!sigKey()) return sheetSigKey(true); go('train'); },
  'prog-mail': async () => {
    const text = 'Mon programme golf : analyse du swing, 7 exercices avec vidéos et sources.';
    try {
      const blob = await (await fetch('programme.pdf')).blob(), file = new File([blob], 'Mon programme sandwedge.pdf', { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Mon programme golf', text }); return; }
    } catch (err) { if (err && err.name === 'AbortError') return; }
    location.href = `mailto:?subject=${encodeURIComponent('Mon programme golf')}&body=${encodeURIComponent(text + '\n\n' + new URL('programme.pdf', location.href).href)}`;
  },
  'yt-play': (b) => {
    $$('.ytv iframe').forEach((f) => { const w = f.parentElement; w.innerHTML = w.dataset.html; });
    const box = b.parentElement; box.dataset.html = box.innerHTML;
    box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${b.dataset.id}?autoplay=1&playsinline=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="Vidéo"></iframe>` + box.querySelector('.ytv-cap').outerHTML;
  },
  'prog-done': (b) => { const l = ((db.progLog ||= {})[isoDay()] ||= []), k = l.indexOf(b.dataset.id); if (k >= 0) l.splice(k, 1); else l.push(b.dataset.id); save(); render(); },
});
document.addEventListener('input', (e) => { if (e.target.id === 't-q') { E.q = e.target.value; const g = $('.ex-grid'); if (g) { const pos = e.target.selectionStart; render(); const i = $('#t-q'); i.focus(); i.setSelectionRange(pos, pos); } } });
