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
  const ouvre = async (p) => { await p.click('[data-t=round]'); await p.click('.lv-go'); };
  const demarre = async (p, circuit, index = '33') => { await ouvre(p); await p.fill('#ls-i', index); await p.click(`#ls [data-c="${circuit}"]`); await p.waitForTimeout(350); await shot(p, 'reglages-' + circuit); await p.click('#ls-go'); await p.waitForSelector('.live.on'); await p.waitForTimeout(500); };
  const h0 = W.depart(33, '2027-01-01'), [LACS, , FORET] = ETAL.r7743283, carte = (k, sc, type = 'certif') => ({ sss: k.tees[1].sss, slope: k.tees[1].slope, type, holes: k.holes.map((h, i) => ({ ...h, strokes: sc[i] || 0 })) });
  let p; const note = (p, v) => p.click(`[data-a=lv-score][data-v="${v}"]`), idx = (p) => txt(p, '#lv-index');

  if (quoi === 'lacs') { // chaque trou : l'écran doit afficher ce que donne le moteur
  p = await neuf('iPhone 13', { season: { index: 33, goal: 10, start: '2026-09-01', tiles: ['index'] } });
  await p.click('[data-t=round]'); await shot(p, 'onglet'); await demarre(p, 0);
  const sc = [6, 4, 8, 7, 5, 7, 5, 8, 6, 5, 11, 7, 6, 8, 4, 5, 7, 6]; let juste = 0, gestes = 0, traces = new Set();
  eq(await idx(p), fx(W.direct(carte(LACS, []), h0).apres), 'index au départ'); await shot(p, 'trou-1');
  for (let i = 0; i < 18; i++) {
    traces.add(await p.evaluate(() => $$('.lv-plan svg').at(-1)?.innerHTML).then((d) => (/NaN/.test(d || 'NaN') ? null : d)));
    await note(p, sc[i]); gestes++;
    if (await idx(p) === fx(W.direct(carte(LACS, sc.slice(0, i + 1)), h0).apres)) juste++;
    if (i === 6) { await p.waitForTimeout(500); await shot(p, 'trou-8'); }
    if (i === 8) { panne = true; const c = p.context(); await p.close({ runBeforeUnload: false }); panne = false; p = await c.newPage(); p.err = []; p.on('pageerror', (e) => p.err.push(e.message)); p.on('dialog', (d) => d.accept()); await p.goto(url); await p.waitForSelector('.live.on'); await p.waitForTimeout(600); eq((await txt(p, '.lv-trou span')), 'Trou 10 · Par 4', 'application fermée puis rouverte : reprise au trou 10'); }
  }
  eq([juste, gestes, traces.size], [18, 18, 18], 'index juste après chaque trou, 18 appuis, 18 dessins différents');
  const fin = W.direct(carte(LACS, sc), h0); await p.waitForTimeout(500); await shot(p, 'fin');
  eq([await idx(p), await txt(p, '.lv-trou span')], [fx(fin.apres), `Terminé · ${sc.reduce((a, b) => a + b)} coups`], 'écran de fin');
  await p.click('[data-a=lv-prev]'); await p.click('[data-a=lv-prev]'); await note(p, 9); sc[16] = 9; eq(await idx(p), fx(W.direct(carte(LACS, sc), h0).apres), 'corriger le trou 17 après la fin');
  await p.click('[data-a=lv-prev]'); await p.click('[data-a=lv-prev]'); await note(p, 7); sc[16] = 7;
  await p.click('[data-a=lv-compte][data-v=certif]'); eq(await p.evaluate(() => [season().index * 10, db.activeRound, document.querySelector('.live.on')]), [fin.apres, null, null], 'partie comptée, « Ma saison » mise à jour'); await shot(p, 'apres-partie');
  await p.click('[data-a=lv-index]'); await p.waitForTimeout(400); await shot(p, 'mon-index'); eq(await txt(p, '.lv-hh'), fx(fin.apres), 'page Mon index');
  await p.fill('#lh-i', '30,2'); await p.click('[data-a=lv-init]'); eq(await p.evaluate(() => [lvHist().index, season().index]), [302, 30.2], 'index corrigé : la partie déjà jouée n\'est pas recomptée');
  await p.waitForTimeout(400); await p.click('.lv-go'); await p.waitForSelector('.live.on'); eq(await p.locator('#sheet.on').count(), 0, 'partie suivante : « Jouer » démarre sans aucune question');
  await note(p, 5); await p.click('[data-a=lv-annule]'); eq([await txt(p, '.lv-trou span'), await p.evaluate(() => db.activeRound.holes[0].strokes)], ['Trou 1 · Par 4', 0], 'Annuler efface le score');
  await p.click('[data-a=lv-menu]'); await p.waitForTimeout(400); await shot(p, 'menu'); await p.click('#sheet [data-a=abandon]'); eq(await p.evaluate(() => [db.activeRound, document.querySelector('.live.on')]), [null, null], 'abandonner'); eq(p.err, [], 'aucune erreur');

  }
  if (quoi === 'foret') {
  p = await neuf(); await demarre(p, 2); await shot(p, 'foret'); const s9 = [5, 7, 4, 6, 6, 8, 5, 6, 5]; for (const v of s9) await note(p, v);
  const f9 = W.direct(carte(FORET, s9), h0); eq(await idx(p), fx(f9.apres), 'index 9 trous');
  await p.click('[data-a=lv-compte][data-v=amicale]'); eq(await p.evaluate(() => lvHist().index), 330, 'non comptée : l\'index ne bouge pas');
  await p.click('[data-a=view-round]'); await p.waitForTimeout(400); await p.click('[data-a=lv-type]'); eq(await p.evaluate(() => lvHist().index), f9.apres, 'comptée après coup'); eq(p.err, [], 'aucune erreur');

  }
  if (quoi === 'autres') {
  p = await neuf(); await ouvre(p); await p.click('#ls [data-c="1"]'); await p.click('#ls-go'); eq(await p.locator('.live.on').count(), 0, 'hiver : SSS et slope exigés'); await shot(p, 'hiver');
  await p.fill('#ls-s', '68,4'); await p.fill('#ls-p', '125'); await p.click('#ls-go'); await p.waitForSelector('.live.on'); eq(await p.evaluate(() => [sum(db.activeRound.holes, (h) => h.par), db.whs.init]), [70, null], 'hiver : par 70, sans index'); for (let i = 0; i < 18; i++) await note(p, 6); await p.waitForTimeout(500); await shot(p, 'premier-index');
  await p.click('[data-a=lv-compte][data-v=certif]'); await p.click('.lv-go'); await p.waitForSelector('.live.on'); eq(await p.evaluate(() => db.activeRound.whs.sss), 68.4, 'hiver : valeurs retenues la fois suivante');
  await note(p, 5); await p.click('[data-a=lv-menu]'); await p.waitForTimeout(400); const av = await p.evaluate(() => lvHist().index); await p.click('[data-a=lv-stop]'); eq(await p.evaluate(() => [db.activeRound, lvHist().index]), [null, av], 'arrêt en route : enregistrée, index inchangé');
  p = await neuf(); await p.click('[data-t=round]'); await p.click('[data-a=free-round]'); await p.fill('#fr-name', 'Golf test'); await p.click('[data-a=free-go]'); await p.waitForTimeout(400); await p.click('.lv-go'); await p.fill('#ls-i', '33'); await p.fill('#ls-s', '70,1'); await p.fill('#ls-p', '128'); await p.click('#ls-go'); await p.waitForSelector('.live.on'); await p.waitForTimeout(500); await shot(p, 'autre-golf'); await p.click('[data-a=lv-close]');
  await p.click('.hole-nav [data-a=next]'); eq(await p.evaluate(() => db.activeRound.holes[0].strokes), 0, 'passer un trou n\'invente pas un par'); await shot(p, 'partie-en-cours'); eq(p.err, [], 'aucune erreur');
  p = await neuf(); await demarre(p, 0, '12'); for (const h of LACS.holes) await note(p, h.par); eq(await p.locator('[data-v=compet]').count(), 1, 'sous 11,5 : la compétition est proposée à part'); await p.waitForTimeout(500); await shot(p, 'fin-competition');

  }
  if (quoi === 'petit') {
  p = await neuf('iPhone SE'); await demarre(p, 0);
  await p.evaluate(async () => { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; }); await p.reload(); await p.waitForSelector('.live.on');
  panne = true; await p.reload(); await p.waitForSelector('.live.on'); await note(p, 6); await p.waitForTimeout(700); eq(await p.evaluate(() => [JSON.parse(localStorage.mongolf).activeRound.holes[0].strokes, !!document.querySelector('.lv-plan path[stroke-dasharray]')]), [6, true], 'hors réseau : enregistre et dessine le trou'); panne = false;
  const tient = () => p.evaluate(() => { const h = document.querySelector('.lv-haut').getBoundingClientRect(), b = document.querySelector('.lv-bas').getBoundingClientRect(); return [b.bottom <= innerHeight + 1, h.bottom < b.top, [...document.querySelectorAll('.live button')].filter((x) => x.getBoundingClientRect().height < 44).length + (document.querySelector('.lv-trou').scrollWidth > document.querySelector('.lv-trou').clientWidth ? 100 : 0)]; });
  await shot(p, 'petit'); eq(await tient(), [true, true, 0], 'petit écran : tout tient, boutons assez grands'); for (let i = 1; i < 18; i++) await note(p, 6); await p.waitForTimeout(500); await shot(p, 'petit-fin'); eq(await tient(), [true, true, 0], 'petit écran : fin de partie');
  await p.click('[data-a=lv-menu]'); await p.waitForTimeout(400); await p.click('[data-a=lv-gps]'); await p.waitForTimeout(1500); await shot(p, 'plan-gps');
  eq(await p.evaluate(() => { const a = document.querySelector('.lv-pill').getBoundingClientRect(); return [a.width > 0, ...[...document.querySelectorAll('.tool,.gd,.maplibregl-ctrl-attrib,.play-status,.play-nav')].filter((e) => { const z = e.getBoundingClientRect(); return z.width && z.left < a.right && z.right > a.left && z.top < a.bottom && z.bottom > a.top; }).map((e) => e.className)]; }), [true], 'plan GPS : la pastille d\'index ne recouvre rien'); eq(p.err, [], 'aucune erreur');
  }
  await b.close(); srv.close();
};
// Chaque partie a son serveur et son navigateur : elles se jouent en même temps
Promise.all(['lacs', 'foret', 'autres', 'petit'].map((q) => partie(q).catch((e) => { ko++; n++; console.error('✗ ' + q + ' : ' + e.message); }))).then(() => { console.log(`\n${n - ko}/${n} contrôles réussis`); process.exit(ko ? 1 : 0); });
