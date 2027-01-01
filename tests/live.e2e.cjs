// Parties jouées de bout en bout dans un vrai navigateur, au format iPhone : node tests/live.e2e.cjs [dossier de captures]
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const W = require('../whs.js'), ETAL = require('../etalonnages.js'), R = path.join(__dirname, '..'), OUT = process.argv[2];
let n = 0, ko = 0; const eq = (a, b, m) => { n++; const o = JSON.stringify(a) === JSON.stringify(b); if (!o) ko++; console.log(`${o ? '✓' : '✗'} ${m}${o ? '' : ` : ${JSON.stringify(a)} au lieu de ${JSON.stringify(b)}`}`); };
const T = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml' };
const fx = (t) => (t / 10).toFixed(1).replace('.', ',');
const partie = async (quoi) => {
  let panne = false;
  const srv = http.createServer((q, s) => { if (panne) return q.socket.destroy(); const f = path.join(R, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
  const url = `http://localhost:${srv.address().port}/`, b = await chromium.launch();
  const neuf = async (dev = 'iPhone 13', seed = {}) => { const { defaultBrowserType, ...o } = devices[dev]; const c = await b.newContext({ ...o, locale: 'fr-FR', serviceWorkers: 'allow' }); await c.route((u) => u.hostname !== 'localhost', (r) => r.abort());
    await c.addInitScript((s) => { if (!localStorage.getItem('mongolf')) localStorage.setItem('mongolf', JSON.stringify({ v: 3, onboarded: true, recon26: true, ...s })); }, seed);
    const p = await c.newPage(); p.err = []; p.on('pageerror', (e) => p.err.push(e.message)); p.on('dialog', (d) => d.accept()); await p.goto(url); await p.waitForSelector('#tabbar button'); return p; };
  const txt = (p, s) => p.locator(s).innerText(), shot = async (p, nom) => { if (OUT) { await p.waitForTimeout(350); await p.screenshot({ path: path.join(OUT, nom + '.png') }); } };
  const ouvre = async (p) => { await p.click('[data-t=round]'); await p.click('.lv-go'); await p.waitForTimeout(350); };
  const demarre = async (p, circuit, index = '33') => { await ouvre(p); await p.fill('#ls-i', index); await p.click(`#ls [data-c="${circuit}"]`); await p.waitForTimeout(350); await shot(p, 'reglages-' + circuit); await p.click('#ls-go'); await p.waitForSelector('.live.on'); await p.waitForTimeout(500); };
  const h0 = W.depart(33, '2027-01-01'), [LACS, , FORET] = ETAL.r7743283, carte = (k, sc, type = 'certif') => ({ sss: k.tees[1].sss, slope: k.tees[1].slope, type, holes: k.holes.map((h, i) => ({ ...h, strokes: sc[i] || 0 })) });
  let p; const note = async (p, v) => { const b = `[data-a=lv-score][data-v="${v}"]`; if (!await p.locator(b).count()) await p.click('[data-a=lv-autres]'); await p.click(b); }, carteTrou = async (p, t) => { await p.click('[data-a=lv-carte]'); await p.waitForTimeout(350); await p.click(`#sheet [data-a=lv-trou][data-i="${t - 1}"]`); await p.waitForTimeout(350); },
    idx = (p) => txt(p, '#lv-index');

  if (quoi === 'lacs') { // chaque trou : l'écran doit afficher ce que donne le moteur
  p = await neuf('iPhone 13', { season: { index: 33, goal: 10, start: '2026-09-01', tiles: ['index'] } });
  await p.click('[data-t=round]'); await shot(p, 'onglet'); await demarre(p, 0);
  const sc = [6, 4, 8, 7, 5, 7, 5, 8, 6, 5, 11, 7, 6, 8, 4, 5, 7, 6]; let juste = 0, gestes = 0, traces = new Set();
  eq(await idx(p), '33,0', 'au départ : mon index, tel quel'); await shot(p, 'trou-1');
  for (let i = 0; i < 18; i++) {
    traces.add(await p.evaluate(() => $$('.lv-plan svg').at(-1)?.innerHTML).then((d) => (/NaN/.test(d || 'NaN') ? null : d)));
    await note(p, sc[i]); gestes++;
    if (await idx(p) === fx(W.direct(carte(LACS, sc.slice(0, i + 1)), h0).apres)) juste++;
    if (i === 6) { await p.waitForTimeout(500); await shot(p, 'trou-8'); }
    if (i === 8) { panne = true; const c = p.context(); await p.close({ runBeforeUnload: false }); panne = false; p = await c.newPage(); p.err = []; p.on('pageerror', (e) => p.err.push(e.message)); p.on('dialog', (d) => d.accept()); await p.goto(url); await p.waitForSelector('.live.on'); await p.waitForTimeout(600); eq((await txt(p, '.lv-titre')), 'Trou 10 · Par 4', 'application fermée puis rouverte : reprise au trou 10'); }
  }
  eq([juste, gestes, traces.size], [18, 18, 18], 'index juste après chaque trou, 18 appuis, 18 dessins différents');
  const fin = W.direct(carte(LACS, sc), h0); await p.waitForTimeout(500); await shot(p, 'fin');
  eq([await idx(p), await txt(p, '.lv-titre')], [fx(fin.apres), `Terminé · ${sc.reduce((a, b) => a + b)} coups`], 'écran de fin');
  await carteTrou(p, 17); await shot(p, 'corriger'); await note(p, 9); sc[16] = 9; eq(await idx(p), fx(W.direct(carte(LACS, sc), h0).apres), 'corriger le trou 17 après la fin');
  await carteTrou(p, 17); await note(p, 7); sc[16] = 7;
  await p.click('[data-a=lv-compte][data-v=certif]'); eq(await p.evaluate(() => [season().index * 10, db.activeRound, document.querySelector('.live.on')]), [fin.apres, null, null], 'partie comptée, « Ma saison » mise à jour'); await shot(p, 'apres-partie');
  await p.click('[data-a=lv-index]'); await p.waitForTimeout(400); await shot(p, 'mon-index'); eq(await txt(p, '.lv-hh'), fx(fin.apres), 'page Mon index');
  await p.fill('#lh-i', '30,2'); await p.click('[data-a=lv-init]'); eq(await p.evaluate(() => [lvHist().index, season().index]), [302, 30.2], 'index corrigé : la partie déjà jouée n\'est pas recomptée');
  await p.waitForTimeout(400); await p.click('.lv-go'); await p.waitForSelector('.live.on'); eq(await p.locator('#sheet.on').count(), 0, 'partie suivante : « Jouer » démarre sans aucune question');
  await note(p, 5); await p.click('[data-a=lv-annule]'); eq([await txt(p, '.lv-titre'), await p.evaluate(() => db.activeRound.holes[0].strokes)], ['Trou 1 · Par 4', 0], 'Annuler efface le score');
  await p.click('.live [data-a=lv-menu]'); await p.waitForTimeout(400); await shot(p, 'menu'); await p.click('#sheet [data-a=abandon]'); eq(await p.evaluate(() => [db.activeRound, document.querySelector('.live.on')]), [null, null], 'abandonner'); eq(p.err, [], 'aucune erreur');

  }
  if (quoi === 'foret') {
  p = await neuf(); await demarre(p, 2); await shot(p, 'foret'); const s9 = [5, 7, 4, 6, 6, 8, 5, 6, 5]; for (const v of s9) await note(p, v);
  const f9 = W.direct(carte(FORET, s9), h0); eq(await idx(p), fx(f9.apres), 'index 9 trous');
  await p.click('[data-a=lv-compte][data-v=amicale]'); eq(await p.evaluate(() => lvHist().index), 330, 'non comptée : l\'index ne bouge pas');
  await p.click('[data-a=view-round]'); await p.waitForTimeout(400); await p.click('[data-a=lv-type]'); eq(await p.evaluate(() => lvHist().index), f9.apres, 'comptée après coup'); eq(p.err, [], 'aucune erreur');

  }
  if (quoi === 'autres') {
  p = await neuf(); await ouvre(p); await p.click('#ls [data-c="1"]'); await shot(p, 'hiver');
  await p.fill('#ls-i', ''); await p.click('#ls-go'); await p.waitForSelector('.live.on'); eq(await p.evaluate(() => [sum(db.activeRound.holes, (h) => h.par), db.whs.init, db.activeRound.whs.sss]), [70, null, 67.8], 'hiver : rien à recopier, par 70, sans index'); for (let i = 0; i < 18; i++) await note(p, 6); await p.waitForTimeout(500); await shot(p, 'premier-index');
  await p.click('[data-a=lv-compte][data-v=certif]'); await p.click('.lv-go'); await p.waitForSelector('.live.on'); eq(await p.evaluate(() => db.activeRound.whs.circuit), 'lacs-hiver', 'hiver : retenu la fois suivante');
  await p.evaluate(() => { [db.activeRound, db.rounds.find((r) => r.whs)].forEach((r) => Object.assign(r.whs, { sss: 68.5 })); delete db.whs.officiel; save(); }); await p.reload(); await p.waitForSelector('.live.on');
  eq(await p.evaluate(() => [db.activeRound.whs.sss, db.rounds.find((r) => r.whs).whs.sss, db.whs.officiel, season().index * 10 === lvHist().index]), [67.8, 67.8, 1, true], 'parties d\'hiver déjà notées : valeurs officielles, index recalculé');
  await note(p, 5); await p.click('.live [data-a=lv-menu]'); await p.waitForTimeout(400); const av = await p.evaluate(() => lvHist().index); await p.click('[data-a=lv-stop]'); eq(await p.evaluate(() => [db.activeRound, lvHist().index]), [null, av], 'arrêt en route : enregistrée, index inchangé');
  p = await neuf(); await p.click('[data-t=round]'); await p.click('[data-a=free-round]'); await p.fill('#fr-name', 'Golf test'); await p.click('[data-a=free-go]'); await p.waitForTimeout(400); await p.click('.lv-go'); await p.fill('#ls-i', '33'); await p.fill('#ls-s', '70,1'); await p.fill('#ls-p', '128'); await p.click('#ls-go'); await p.waitForSelector('.live.on'); await p.waitForTimeout(500); await shot(p, 'autre-golf'); await p.click('[data-a=lv-close]');
  eq(await p.evaluate(() => [$$('.stepper').length, $$('.lv-grille button').length]), [0, 18], 'onglet Partie : une seule façon de noter'); await shot(p, 'partie-en-cours'); eq(p.err, [], 'aucune erreur');
  p = await neuf(); await p.click('[data-t=round]'); await p.waitForSelector('#courses [data-id=r7743283]'); await p.click('#courses [data-id=r7743283]'); await p.waitForSelector('#ls-go'); await p.evaluate(() => closeSheet()); await p.evaluate(() => { arrivedOnce = false; return onArrive(S.index.find((c) => c.id === 'r7743283')); }); eq([await p.locator('#ls-go').count(), await p.evaluate(() => db.activeRound)], [1, null], 'Mont Griffon depuis la liste ou en arrivant : même départ, bons trous'); eq(p.err, [], 'aucune erreur');
  p = await neuf(); await demarre(p, 0, '12'); for (const h of LACS.holes) await note(p, h.par); eq(await p.locator('[data-v=compet]').count(), 1, 'sous 11,5 : la compétition est proposée à part'); await p.waitForTimeout(500); await shot(p, 'fin-competition');

  }
  if (quoi === 'petit') {
  p = await neuf('iPhone SE'); await demarre(p, 0);
  await p.evaluate(async () => { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; }); await p.reload(); await p.waitForSelector('.live.on');
  panne = true; await p.reload(); await p.waitForSelector('.live.on'); await note(p, 6); await p.waitForTimeout(700); eq(await p.evaluate(() => [JSON.parse(localStorage.mongolf).activeRound.holes[0].strokes, !!document.querySelector('.lv-plan path[stroke-dasharray]')]), [6, true], 'hors réseau : enregistre et dessine le trou'); panne = false;
  const tient = () => p.evaluate(() => { const h = document.querySelector('.lv-haut').getBoundingClientRect(), b = document.querySelector('.lv-bas').getBoundingClientRect(); return [b.bottom <= innerHeight + 1, h.bottom < b.top, [...document.querySelectorAll('.live button')].filter((x) => x.getBoundingClientRect().height < 44).length + (document.querySelector('.lv-haut header').scrollWidth > innerWidth ? 100 : 0)]; });
  await shot(p, 'petit'); eq(await tient(), [true, true, 0], 'petit écran : tout tient, boutons assez grands'); for (let i = 1; i < 18; i++) await note(p, 6); await p.waitForTimeout(500); await shot(p, 'petit-fin'); eq(await tient(), [true, true, 0], 'petit écran : fin de partie');
  await p.click('.live [data-a=lv-menu]'); await p.waitForTimeout(400); await p.click('[data-a=lv-gps]'); await p.waitForTimeout(1500); await shot(p, 'plan-gps');
  eq(await p.evaluate(() => { const a = document.querySelector('.lv-pill').getBoundingClientRect(); return [a.width > 0, ...[...document.querySelectorAll('.tool,.gd,.maplibregl-ctrl-attrib,.play-status,.play-nav')].filter((e) => { const z = e.getBoundingClientRect(); return z.width && z.left < a.right && z.right > a.left && z.top < a.bottom && z.bottom > a.top; }).map((e) => e.className)]; }), [true], 'plan GPS : la pastille d\'index ne recouvre rien'); eq(p.err, [], 'aucune erreur');
  }
  if (quoi.startsWith('propre')) { // règles de propreté, contrôlées sur chaque écran et chaque trou
    const JARGON = 'SSS|slope|diff[ée]rentiel|WHS|marge|fourchette|ajust|plafond|handicap|PCC';
    const defauts = (p, zone, mots) => p.evaluate(([zone, mots, JARGON]) => {
      const Z = document.querySelector(zone), out = [], vu = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
      const textes = []; const w = document.createTreeWalker(Z, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const t = w.currentNode, e = t.parentElement; if (!t.data.trim() || !vu(e)) continue; const r = document.createRange(); r.selectNodeContents(t); const b = r.getBoundingClientRect(), dy = e.id === 'lv-index' || e.className === 'lv-hh' ? b.height * .12 : 2; textes.push({ t: t.data.trim(), e, l: b.left + 1, r: b.right - 1, h: b.top + dy, b: b.bottom - dy }); }
      for (const a of textes) { if (a.l < 0 || a.r > innerWidth) out.push('sort de l\'écran : ' + a.t); if (parseFloat(getComputedStyle(a.e).fontSize) < 13) out.push('trop petit : ' + a.t); if (new RegExp(JARGON, 'i').test(a.t)) out.push('jargon : ' + a.t);
        for (let e = a.e; e && e !== Z; e = e.parentElement) if (getComputedStyle(e).overflowX === 'hidden' && e.scrollWidth > e.clientWidth + 1) out.push('texte coupé : ' + a.t);
        for (const c of textes) if (a !== c && a.l < c.r && c.l < a.r && a.h < c.b && c.h < a.b) out.push(`se chevauchent : ${a.t} / ${c.t}`); }
      for (const b of Z.querySelectorAll('button')) if (vu(b)) { const r = b.getBoundingClientRect(); if (r.width < 39 || r.height < 44) out.push('bouton trop petit : ' + b.textContent); }
      const n = textes.map((x) => x.t).join(' ').split(/\s+/).filter((x) => /[a-zà-ÿ]{2}/i.test(x)).length; if (n > mots) out.push(`trop de texte : ${n} mots`);
      if (zone === '.live') { const h = Z.querySelector('.lv-haut').getBoundingClientRect(), bas = Z.querySelector('.lv-bas').getBoundingClientRect(), d = [...Z.querySelectorAll('.lv-plan svg')].at(-1), tr = d?.querySelector('[stroke-dasharray]'), dr = d?.lastElementChild;
        if (!tr) out.push('trou non dessiné'); else if (Z.querySelector('.lv-scores')) { const a = tr.getBoundingClientRect(), f = dr.getBoundingClientRect(); if (f.top < h.bottom) out.push('drapeau sous le texte'); if (a.bottom > bas.top) out.push('départ caché'); if (a.height < innerHeight * .2) out.push('trou minuscule'); if (/NaN/.test(d.innerHTML)) out.push('dessin faux'); }
        if (bas.bottom > innerHeight + 1 || h.bottom > bas.top) out.push('ne tient pas à l\'écran'); }
      return [...new Set(out)]; }, [zone, mots, JARGON]);
    const dev = quoi.slice(7); p = await neuf(dev); const bilan = [], voir = async (ou, zone, mots) => (await defauts(p, zone, mots)).forEach((d) => bilan.push(`${ou} : ${d}`));
    await p.click('[data-t=round]'); await p.waitForTimeout(300); await voir('carte verte', '.lv-bande', 8); await p.click('.lv-go'); await p.waitForTimeout(400); await p.fill('#ls-i', '33'); await p.click('#ls [data-c="1"]'); await p.waitForTimeout(400); await voir('avant de jouer, hiver', '#ls', 40); await p.click('#ls [data-c="0"]'); await p.waitForTimeout(400); await voir('avant de jouer', '#ls', 30); await shot(p, 'jouer-' + dev);
    await p.click('#ls-go'); await p.waitForSelector('.lv-plan [stroke-dasharray]'); let appuis = 0;
    for (let i = 0; i < 18; i++) { await p.waitForTimeout(40); await voir(`trou ${i + 1}`, '.live', 14); if (i === 4) { await p.click('[data-a=lv-autres]'); await voir('autres scores', '.live', 14); await shot(p, 'autres-' + dev); await p.click('[data-a=lv-autres]'); } await p.click(`[data-a=lv-score][data-v="${LACS.holes[i].par + 2}"]`); appuis++; }
    await p.waitForTimeout(500); await voir('fin', '.live', 18); await shot(p, 'fin-' + dev);
    await p.click('.live [data-a=lv-menu]'); await p.waitForTimeout(400); await voir('options', '#sheet', 24); await p.evaluate(() => closeSheet()); await p.waitForTimeout(350); await p.click('[data-a=lv-carte]'); await p.waitForTimeout(400); await voir('ma carte', '#sheet', 14); await p.evaluate(() => closeSheet()); await p.waitForTimeout(350);
    await p.click('[data-a=lv-compte]'); await p.click('[data-a=lv-index]'); await p.waitForTimeout(400); await voir('mon index', '#sheet', 24);
    eq([appuis, bilan], [18, []], `propreté, ${dev} : 26 écrans sans défaut`);
    // Le contrôle lui-même est piégé : quatre défauts glissés exprès, tous doivent être vus
    await p.evaluate(() => { closeSheet(); lvJouer(); $('.lv-haut p').innerHTML = '<span style="position:relative;top:-60px">Différentiel trop long</span>'; $('.lv-note').style.fontSize = '9px'; $('.lv-scores').lastElementChild.style.height = '20px'; }); const vus = (await defauts(p, '.live', 14)).join(' ');
    eq(['se chevauchent', 'jargon', 'trop petit', 'bouton trop petit'].filter((m) => !vus.includes(m)), [], `propreté, ${dev} : le contrôle voit les défauts glissés exprès`); eq(p.err, [], 'aucune erreur');
  }
  await b.close(); srv.close();
};
// Chaque partie a son serveur et son navigateur : elles se jouent en même temps
Promise.all(['lacs', 'foret', 'autres', 'petit', 'propre:iPhone SE', 'propre:iPhone 13', 'propre:iPhone 15 Pro Max'].map((q) => partie(q).catch((e) => { ko++; n++; console.error('✗ ' + q + ' : ' + e.message); }))).then(() => { console.log(`\n${n - ko}/${n} contrôles réussis`); process.exit(ko ? 1 : 0); });
