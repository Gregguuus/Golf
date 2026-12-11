/* Mon Golf — Notes : mes vidéos, liens et repères de swing, entièrement modifiables (onglet Plan › Notes).
   Rien n'est figé : on ajoute, modifie, supprime, coche « vu », et on exporte le tout en Markdown (copier ou fichier Notes golf.md). */
'use strict';
const NCATS = [['takeaway', 'Début de backswing'], ['tempo', 'Rythme · tempo'], ['autre', 'Autres']];
const nCatName = (k) => (NCATS.find((c) => c[0] === k) || NCATS[2])[1];
const N = { f: 'all' };
const nOf = (kind, cat, title, url, by, note) => ({ kind, cat, title, url, by, note: note || '', seen: false });
/* Liens trouvés par recherche (YouTube, GolfPass, GOLF.com, MyGolfSpy). Les descriptions reprennent ce que dit chaque page. */
const NOTES_SEED = [
  nOf('video', 'takeaway', 'Jason Baile : une astuce simple pour un meilleur takeaway', 'https://www.youtube.com/watch?v=bcXhlJdSZ64', 'Titleist · Jason Baile', 'Les trois premiers pieds du backswing décident du reste. Repère visuel sur le manche : on voit tout de suite si le club part fermé.'),
  nOf('video', 'takeaway', '3 exercices de pros pour un takeaway parfait', 'https://m.youtube.com/watch?v=sHB2vFuDAKU', 'Giles Gill Golf', 'Trois exercices : « drag back » (éviter de partir trop à l\'intérieur), « volant » (rotation des épaules) et « push down » (ne pas lever le club trop tôt).'),
  nOf('video', 'takeaway', 'Le meilleur exercice de takeaway et de backswing', 'https://www.youtube.com/watch?v=33jwOgsJ8oE', '', 'Le « push back drill » met le takeaway sur le plan en quelques swings ; le second exercice synchronise bras et corps.'),
  nOf('video', 'takeaway', 'Golf takeaway drill pour un meilleur backswing', 'https://www.youtube.com/watch?v=6ZDe2wTAmm8', 'Mark Crossfield', ''),
  nOf('video', 'takeaway', 'Cet exercice de takeaway simplifie tout le backswing', 'https://www.youtube.com/watch?v=hwfNuUh9yL0', '', 'Deux étapes pour savoir exactement comment démarrer le swing.'),
  nOf('video', 'takeaway', 'Le takeaway parfait : les 2 premiers pieds', 'https://m.youtube.com/watch?v=Q8hepj7-BVY', 'Danny Maude', 'Réussir les 2 premiers pieds augmente les chances d\'arriver en haut du backswing en bonne position.'),
  nOf('video', 'takeaway', 'Takeaway en une seule pièce (bras et torse ensemble)', 'https://www.youtube.com/watch?v=NwD8t5lYJ9s', '', 'Garde les bras et le torse ensemble, le club reste sur la ligne de cible au début.'),
  nOf('video', 'takeaway', 'Construire un takeaway en une pièce, tout en douceur', 'https://www.youtube.com/watch?v=51UWL0unI4s', '', 'Une suite d\'exercices progressifs.'),
  nOf('article', 'takeaway', 'Le fil de fer sur le shaft (repère visuel)', 'https://golf.com/instruction/master-golf-takeaway-drill-jason-baile/', 'GOLF.com · Jason Baile', 'Un lien de serrage enroulé sur le manche fait des « ailes » : si elles penchent vers le sol, le takeaway est fermé.'),
  nOf('article', 'takeaway', 'Le « couch drill » : éviter le canapé', 'https://golf.com/instruction/inside-takeaway-fix-couch-drill/', 'GOLF.com', 'Se placer près d\'un canapé : si le club part trop à l\'intérieur, on le touche. Faisable à la maison.'),
  nOf('article', 'takeaway', 'Les deux balles', 'https://golf.com/instruction/master-takeaway-with-tour-trusted-two-ball-drill', 'GOLF.com', 'Une seconde balle derrière la première : la tête de club doit la pousser le long de la trajectoire.'),
  nOf('article', 'takeaway', 'Le cadran d\'horloge : takeaway à 2 heures (2 min 18)', 'https://www.golfpass.com/watch/school-of-golf/2-oclock-takeaway-drill', 'GolfPass · Eric Cogorno et Blair O\'Neal', 'Un cadran sert de repère visuel avec un point de contrôle à 2 heures.'),
  nOf('article', 'takeaway', 'Le contrôle « club à hauteur de ceinture »', 'https://mygolfspy.com/news-opinion/instruction/mygolfspy-drill-of-the-week-the-waist-high-clubface-check/', 'MyGolfSpy', 'Un club, un tee, un miroir ou le téléphone pour se filmer : on recule jusqu\'à la ceinture et on s\'arrête.'),
  nOf('article', 'takeaway', 'Shaft parallèle à la ligne des pieds', 'https://www.golf.com/instruction/2018/10/17/3-keys-perfect-golf-swing-takeaway-golf-top-teacher', 'GOLF.com', 'À mi-backswing, le shaft parallèle à la ligne des pieds : pause, vérification, puis on reprend.'),
  nOf('article', 'takeaway', 'Le « laser » dans le grip', 'https://mygolfspy.com/news-opinion/instruction/mygolfspy-drill-of-the-week-the-laser-light-takeaway/', 'MyGolfSpy · Adam Bazalgette', 'Un faisceau imaginaire sort du bout du grip et pointe vers soi : partir trop à l\'intérieur fait souvent repasser par-dessus.'),
  nOf('insta', 'takeaway', 'Compte Instagram @golfswingguide0 (drills de swing)', 'https://www.instagram.com/golfswingguide0/', 'Instagram', 'Compte de conseils de swing (plus de 300 000 abonnés). Lien vers le compte, pas vers un post précis.'),
  nOf('video', 'tempo', 'Ton tempo de swing est sûrement faux (ratio 3:1)', 'https://m.youtube.com/watch?v=ok9PTHWYN1M', 'Kerrod Gray et TPR Golf Academy', 'Un backswing environ trois fois plus long que la descente ; comment corriger une descente trop rapide.'),
  nOf('video', 'tempo', 'Utiliser un métronome pour trouver le bon tempo', 'https://www.youtube.com/watch?v=nzVQFl3GEYw', 'Alex Shattuck', 'Comment régler un métronome en partant de la moyenne du PGA Tour.'),
  nOf('video', 'tempo', 'Le tempo 3 pour 1 avec un métronome', 'https://www.youtube.com/watch?v=0pA3JRw2xJA', '', ''),
  nOf('video', 'tempo', 'Tour Tempo : la règle du 3-1', 'https://www.youtube.com/watch?v=V-8UIPxsJiQ', '', ''),
  nOf('video', 'tempo', 'Ne plus jamais précipiter son swing (tempo 3:1)', 'https://www.youtube.com/watch?v=Sbe1gudwNcE', '', ''),
  nOf('video', 'tempo', 'Chaîne Golf BPM : de la musique calée sur le bon tempo', 'https://www.youtube.com/c/golfbpm', 'Golf BPM', 'Au lieu du « tic » sec d\'un métronome, une musique à swinguer en rythme.'),
  nOf('article', 'tempo', 'Améliorer son ratio de tempo : « And-1-2-3-1-2-3 » (2 min 48)', 'https://www.golfpass.com/daily-video-tips/improve-your-tempo-ratio', 'GolfPass', 'Le backswing démarre sur « And » et finit sur le premier 3 ; le contact tombe sur le second 1.'),
  { kind: 'note', cat: 'tempo', title: 'Mon repère de rythme', url: '', by: '', note: 'Monter en comptant 1, 2, 3 ; descendre en comptant 1. Faire une courte pause en haut pour éviter la transition précipitée. Le métronome de l\'application (onglet Mesure ou Plan) donne le bip.', seen: false },
  { kind: 'note', cat: 'autre', title: 'Attention', url: '', by: '', note: 'Ces repères servent à vérifier le début du mouvement. Ne pas raccourcir la rotation : on tourne autour du corps, on ne lève pas les bras.', seen: false },
];
function notesDB() {
  if (!db.notes) { db.notes = { v: 1, items: NOTES_SEED.map((n, i) => ({ ...n, id: 'seed' + i, at: Date.now() - i })) }; save(); }
  return db.notes;
}
const nHost = (u) => { try { return new URL(u).hostname.replace(/^(www|m)\./, ''); } catch { return ''; } };
const nIcon = (n) => (n.kind === 'video' ? '▶︎' : n.kind === 'insta' ? '◎' : n.kind === 'note' ? '✎' : '↗︎');
function notesHTML() {
  const all = notesDB().items, f = N.f, list = all.filter((n) => f === 'all' || (f === 'todo' ? !n.seen && n.url : f === 'seen' ? n.seen : n.cat === f));
  const chips = [['all', 'Tout'], ...NCATS, ['todo', 'À voir'], ['seen', 'Vues']].map(([k, l]) => `<button data-a="n-filter" data-v="${k}" class="${f === k ? 'on' : ''}">${l}</button>`).join('');
  const cats = f === 'all' ? NCATS : NCATS.filter((c) => c[0] === f || f === 'todo' || f === 'seen');
  const sec = cats.map(([k, label]) => {
    const rows = list.filter((n) => n.cat === k); if (!rows.length) return '';
    return `<h2 class="sec">${label}</h2><div class="group notes">${rows.map((n) => `<div class="row n-row${n.seen ? ' done' : ''}">
        <button class="n-chk" data-a="n-seen" data-id="${n.id}" aria-label="${n.seen ? 'Marquer à revoir' : 'Marquer comme vu'}">${n.seen ? '✓' : ''}</button>
        <div class="main" data-a="n-edit" data-id="${n.id}"><div class="t n-t">${esc(n.title)}</div>
          <div class="s n-s">${nIcon(n)} ${esc([n.by, n.kind === 'video' ? 'YouTube' : n.kind === 'insta' ? 'Instagram' : nHost(n.url)].filter(Boolean).join(' · ') || (n.kind === 'note' ? 'Note' : ''))}</div>
          ${n.note ? `<div class="n-note">${esc(n.note)}</div>` : ''}</div>
        ${n.url ? `<a class="n-go" href="${esc(n.url)}" target="_blank" rel="noopener" aria-label="Ouvrir le lien">↗︎</a>` : ''}</div>`).join('')}</div>`;
  }).join('') || '<div class="card empty">Rien ici pour le moment.</div>';
  return `<div class="n-chips">${chips}</div>${sec}
    <div class="btns" style="margin-top:14px"><button class="btn" data-a="n-new">${I.plus}Ajouter une note ou un lien</button></div>
    <div class="group plain" style="margin-top:12px"><button class="row" data-a="n-copy"><div class="main"><div class="t" style="color:var(--accent)">Copier tout en Markdown</div><div class="s">Pour coller dans Notes, un mail ou un document</div></div></button>
      <button class="row" data-a="n-dl"><div class="main"><div class="t" style="color:var(--accent)">Télécharger « Notes golf.md »</div><div class="s">Un fichier texte modifiable, liens compris</div></div></button>
      <button class="row" data-a="n-reset"><div class="main"><div class="t" style="color:var(--red)">Remettre la liste d'origine</div><div class="s">Efface vos modifications de cette page</div></div></button></div>
    <p class="foot">Touchez le rond pour cocher « vu », la flèche ↗︎ pour ouvrir la vidéo, le texte pour modifier. Ces notes restent sur votre téléphone ; elles font partie de la sauvegarde de l'application.</p>`;
}
function notesMarkdown() {
  const items = notesDB().items, out = ['# Notes golf', '', `_Exporté le ${new Date().toLocaleDateString('fr-FR')} depuis Mon Golf. Cochez les cases [x] pour ce que vous avez vu._`];
  for (const [k, label] of NCATS) {
    const rows = items.filter((n) => n.cat === k); if (!rows.length) continue;
    out.push('', `## ${label}`, '');
    for (const n of rows) {
      const head = n.url ? `[${n.title}](${n.url})` : `**${n.title}**`;
      out.push(`- [${n.seen ? 'x' : ' '}] ${head}${n.by ? ` — ${n.by}` : ''}`);
      if (n.note) out.push(`  ${n.note.replace(/\n+/g, '\n  ')}`);
    }
  }
  return out.join('\n') + '\n';
}
function sheetNote(id) {
  const n = id ? notesDB().items.find((x) => x.id === id) : { kind: 'note', cat: N.f && NCATS.some((c) => c[0] === N.f) ? N.f : 'takeaway', title: '', url: '', by: '', note: '' };
  if (!n) return;
  openSheet(sheetHead(id ? 'Modifier' : 'Nouvelle note', `data-a="n-save" data-id="${id || ''}">OK`, 'Annuler')
    + `<div class="group plain">
        <div class="field"><label for="n-title">Titre</label><input id="n-title" value="${esc(n.title)}" placeholder="ex. Takeaway à la ceinture" style="text-align:right"></div>
        <div class="field"><label for="n-url">Lien</label><input id="n-url" type="url" inputmode="url" autocapitalize="off" value="${esc(n.url)}" placeholder="https://… (facultatif)" style="text-align:right"></div>
        <div class="field"><label for="n-by">Source</label><input id="n-by" value="${esc(n.by)}" placeholder="chaîne, coach… (facultatif)" style="text-align:right"></div>
        <div class="field"><label for="n-cat">Rubrique</label><select id="n-cat">${NCATS.map(([k, l]) => `<option value="${k}"${n.cat === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div></div>
      <div class="gh">Ma note</div><div class="group plain"><textarea id="n-note" class="n-ta" rows="5" placeholder="Ce que je dois retenir, le ressenti, un repère…">${esc(n.note)}</textarea></div>
      ${id ? `<div class="group plain" style="margin-top:14px"><button class="row" data-a="n-del" data-id="${id}"><div class="main"><div class="t" style="color:var(--red)">Supprimer</div></div></button></div>` : ''}`);
}
const nCleanUrl = (u) => { u = (u || '').trim(); if (!u) return ''; if (!/^https?:\/\//i.test(u)) u = 'https://' + u; try { return new URL(u).href; } catch { return ''; } };
Object.assign(A, {
  'n-filter': (b) => { N.f = b.dataset.v; render(); },
  'n-seen': (b) => { const n = notesDB().items.find((x) => x.id === b.dataset.id); if (n) { n.seen = !n.seen; save(); render(); } },
  'n-new': () => sheetNote(''),
  'n-edit': (b) => sheetNote(b.dataset.id),
  'n-save': (b) => {
    const t = $('#n-title').value.trim(), url = nCleanUrl($('#n-url').value); if ($('#n-url').value.trim() && !url) return toast('Lien non valable');
    if (!t && !url) return toast('Ajoutez au moins un titre ou un lien');
    const d = notesDB(), id = b.dataset.id, kind = !url ? 'note' : /youtube\.com|youtu\.be/i.test(url) ? 'video' : /instagram\.com/i.test(url) ? 'insta' : 'article';
    const rec = { title: t || nHost(url) || 'Lien', url, by: $('#n-by').value.trim(), cat: $('#n-cat').value, note: $('#n-note').value.trim(), kind };
    if (id) Object.assign(d.items.find((x) => x.id === id) || {}, rec); else d.items.unshift({ ...rec, id: uid(), seen: false, at: Date.now() });
    save(); closeSheet(); render();
  },
  'n-del': (b) => { const d = notesDB(), i = d.items.findIndex((x) => x.id === b.dataset.id); if (i < 0) return; const [old] = d.items.splice(i, 1); save(); closeSheet(); render(); toast('Supprimé', 'Annuler', () => { d.items.splice(i, 0, old); save(); render(); }); },
  'n-copy': async () => { try { await navigator.clipboard.writeText(notesMarkdown()); toast('Notes copiées'); } catch { toast('Copie impossible : utilisez le fichier'); } },
  'n-dl': () => {
    const blob = new Blob([notesMarkdown()], { type: 'text/markdown;charset=utf-8' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'Notes golf.md'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  },
  'n-reset': () => { if (!confirm('Remettre la liste d\'origine ? Vos ajouts et modifications de cette page seront effacés.')) return; delete db.notes; notesDB(); render(); toast('Liste remise à zéro'); },
});
