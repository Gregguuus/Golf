// Parties jouées de bout en bout dans un vrai navigateur, au format iPhone : node tests/live.e2e.cjs [dossier de captures]
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const W = require('../whs.js'), ETAL = require('../etalonnages.js'), R = path.join(__dirname, '..'), OUT = process.argv[2];
let n = 0, ko = 0; const eq = (a, b, m) => { n++; const o = JSON.stringify(a) === JSON.stringify(b); if (!o) ko++; console.log(`${o ? '✓' : '✗'} ${m}${o ? '' : ` : ${JSON.stringify(a)} au lieu de ${JSON.stringify(b)}`}`); };
const T = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.webmanifest': 'application/json', '.svg': 'image/svg+xml' };
const fx = (t) => (t / 10).toFixed(1).replace('.', ',');
(async () => {
  let panne = false;
  const srv = http.createServer((q, s) => { if (panne) return q.socket.destroy(); const f = path.join(R, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
  const url = `http://localhost:${srv.address().port}/`, b = await chromium.launch();
  const neuf = async (dev = 'iPhone 13', seed = {}) => { const { defaultBrowserType, ...o } = devices[dev]; const c = await b.newContext({ ...o, locale: 'fr-FR', serviceWorkers: 'allow' }); await c.route((u) => u.hostname !== 'localhost', (r) => r.abort());
    await c.addInitScript((s) => { if (!localStorage.getItem('mongolf')) localStorage.setItem('mongolf', JSON.stringify({ v: 3, onboarded: true, recon26: true, ...s })); }, seed);
    const p = await c.newPage(); p.err = []; p.on('pageerror', (e) => p.err.push(e.message)); p.on('dialog', (d) => d.accept()); await p.goto(url); await p.waitForSelector('#tabbar button'); return p; };
  const txt = (p, s) => p.locator(s).innerText(), shot = async (p, nom) => { if (OUT) { await p.waitForTimeout(350); await p.screenshot({ path: path.join(OUT, nom + '.png') }); } };
  const demarre = async (p, circuit, type = 'Certifiée', index = '33') => { await p.click('[data-t=round]'); await p.click('.lv-bande'); if (await p.locator('#ls-i').count()) await p.fill('#ls-i', index); await p.click(`#ls [data-c="${circuit}"]`); await p.click(`#ls-y >> text=${type}`); await shot(p, 'reglages-' + circuit); await p.click('#ls-go'); await p.waitForSelector('.live.on'); };
  const [LACS, , FORET] = ETAL.r7743283, carte = (k, sc, type = 'certif') => ({ sss: k.tees[1].sss, slope: k.tees[1].slope, type, holes: k.holes.map((h, i) => ({ ...h, strokes: sc[i] || 0 })) });
  const joue = async (p, s, moi) => { const d = s - moi; if (!d) return p.click('.lv-pas .val'); for (let i = 0; i < Math.abs(d); i++) await p.click(`.lv-pas [data-d="${Math.sign(d)}"]`); };

  console.log('— Les Lacs, 18 trous, au Compteur'); // chaque trou : l'écran doit afficher ce que donne le moteur
  let p = await neuf('iPhone 13', { season: { index: 33, goal: 10, start: '2026-09-01', tiles: ['index'] } });
  await demarre(p, 0);
  const sc = [6, 4, 8, 7, 5, 7, 5, 8, 6, 5, 11, 7, 6, 8, 4, 5, 7, 6], h0 = W.depart(33, '2027-01-01'), moi = W.detail(carte(LACS, []), 33).trous.map((t) => t.moi); let juste = 0;
  eq(await txt(p, '#lv-index'), fx(W.direct(carte(LACS, []), h0).apres), 'index au départ');
  for (let i = 0; i < 18; i++) {
    await joue(p, sc[i], moi[i]);
    if (await txt(p, '#lv-index') === fx(W.direct(carte(LACS, sc.slice(0, i + 1)), h0).apres)) juste++;
    if (i === 6) { await shot(p, 'A-compteur'); await p.click('[data-v=scenarios]'); await shot(p, 'C-scenarios'); await p.screenshot({ path: path.join(OUT || require('os').tmpdir(), 'C-long.png') }); await p.click('[data-k="3"]', { force: true }); eq((await txt(p, '.lv-leg')).startsWith('Après le trou 3'), true, 'courbe : détail au toucher');
      await p.click('[data-v=objectif]'); await shot(p, 'B-objectif'); await p.click('[data-v=compteur]'); }
    if (i === 8) { panne = true; await p.close({ runBeforeUnload: false }); panne = false; p = await p.context().newPage(); p.err = []; p.on('pageerror', (e) => p.err.push(e.message)); p.on('dialog', (d) => d.accept()); await p.goto(url); await p.waitForSelector('.live.on'); eq(await txt(p, '.lv-trou b'), 'Trou 10', 'application fermée puis rouverte : reprise au trou 10'); continue; }
    if (i < 17) await p.click('[data-a=lv-next]');
  }
  eq(juste, 18, 'index affiché juste après chacun des 18 trous');
  const fin = W.direct(carte(LACS, sc), h0);
  await p.click('.lv-nav [data-a=finish]'); await p.waitForSelector('.lv-res'); eq(await txt(p, '.lv-res b'), `33,0 → ${fx(fin.apres)}`, 'résultat final'); await shot(p, 'resultat');
  eq(await p.evaluate(() => season().index * 10), fin.apres, '« Ma saison » mise à jour');
  await p.click('#sheet [data-a=close]'); await p.waitForTimeout(400);
  await p.click('[data-a=view-round]'); await p.click('[data-a=lv-type]'); await p.waitForSelector('#sheet .lv-hh'); eq(await txt(p, '.lv-hh b'), '33,0', 'carte retirée : retour à 33,0'); eq(p.err, [], 'aucune erreur');

  console.log('— La Forêt, 9 trous, à l\'Objectif');
  p = await neuf(); await demarre(p, 2); await p.click('[data-v=objectif]');
  const s9 = [5, 7, 4, 6, 6, 8, 5, 6, 5]; let m9 = 0;
  for (let i = 0; i < 9; i++) { await p.click(`[data-a=lv-score][data-v="${s9[i]}"]`); const x = W.direct(carte(FORET, s9.slice(0, i + 1)), h0), a = await txt(p, '#lv-marge'); if (a === (x.acquis ? '✓' : x.perdu ? '=' : String(Math.abs(x.marge)))) m9++; else console.log(i, a, x.marge, x.seuil); }
  eq(m9, 9, 'marge juste après chacun des 9 trous'); await shot(p, 'B-acquis');
  await p.click('.toast button'); eq(await p.evaluate(() => db.activeRound.holes[8].strokes), 0, 'Annuler efface le dernier score'); await p.click('[data-a=lv-score][data-v="5"]');
  await p.click('.lv-nav [data-a=finish]'); await p.waitForSelector('.lv-res'); eq(await txt(p, '.lv-res b'), `33,0 → ${fx(W.direct(carte(FORET, s9), h0).apres)}`, 'résultat 9 trous'); eq(p.err, [], 'aucune erreur');

  console.log('— Amicale, hiver, autre golf, premier index');
  p = await neuf(); await demarre(p, 0, 'Amicale'); for (let i = 0; i < 18; i++) { await p.click('.lv-pas [data-d="-1"]'); if (i < 17) await p.click('[data-a=lv-next]'); }
  await p.click('.lv-nav [data-a=finish]'); await p.waitForSelector('.lv-res'); eq([await txt(p, '.lv-res b'), await txt(p, '.lv-hh b')], ['Partie amicale', '33,0'], 'amicale : l\'index ne bouge pas');
  p = await neuf(); await p.click('[data-t=round]'); await p.click('.lv-bande'); await p.click('#ls [data-c="1"]'); await p.click('#ls-go'); eq(await p.locator('.live.on').count(), 0, 'hiver : SSS et slope exigés'); await shot(p, 'hiver');
  await p.fill('#ls-s', '68,4'); await p.fill('#ls-p', '125'); await p.click('#ls-go'); await p.waitForSelector('.live.on'); eq(await p.evaluate(() => [sum(db.activeRound.holes, (h) => h.par), db.whs.init]), [70, null], 'hiver : par 70, sans index'); await shot(p, 'premier-index');
  p = await neuf(); await p.click('[data-t=round]'); await p.click('[data-a=free-round]'); await p.fill('#fr-name', 'Golf test'); await p.click('[data-a=free-go]'); await p.waitForTimeout(400); await p.click('.lv-bande'); await p.fill('#ls-i', '33'); await p.fill('#ls-s', '70,1'); await p.fill('#ls-p', '128'); await p.click('#ls-go'); await p.waitForSelector('.live.on'); await p.click('[data-a=lv-close]');
  await p.click('.hole-nav [data-a=next]'); eq(await p.evaluate(() => db.activeRound.holes[0].strokes), 0, 'passer un trou n\'invente plus un par'); eq(await p.locator('.lv-bande b').innerText().then((t) => t.includes('→')), true, 'autre golf : bandeau actif'); eq(p.err, [], 'aucune erreur');

  console.log('— Sans réseau, petit écran');
  p = await neuf('iPhone SE'); await demarre(p, 0);
  await p.evaluate(async () => { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; }); await p.reload(); await p.waitForSelector('.live.on');
  panne = true; await p.reload(); await p.waitForSelector('.live.on'); await p.click('.lv-pas .val'); eq(await p.evaluate(() => JSON.parse(localStorage.mongolf).activeRound.holes[0].strokes > 0), true, 'hors réseau : l\'application s\'ouvre et enregistre'); panne = false;
  for (const v of ['compteur', 'objectif', 'scenarios']) { await p.click(`[data-v=${v}]`); await shot(p, 'petit-' + v); eq(await p.evaluate((v) => { const e = document.querySelector('.live'), petits = [...e.querySelectorAll('.lv-pas button,.lv-grille button,.lv-nav button')].filter((x) => x.getBoundingClientRect().height < 44).length; return [e.scrollWidth <= e.clientWidth, v === 'scenarios' || e.scrollHeight <= e.clientHeight + 1, petits]; }, v), [true, true, 0], `${v} : tient à l'écran, boutons assez grands`); }
  await p.click('[data-a=lv-close]'); await p.click('[data-a=open-play]'); await p.waitForTimeout(1500); await shot(p, 'plan-gps'); eq(await txt(p, '#play-hole'), 'TROU 1', 'plan GPS ouvert au trou 1'); eq((await txt(p, '#play-info')).startsWith('Par 4'), true, 'plan GPS : bon par');
  eq(await p.evaluate(() => { const a = document.querySelector('.lv-pill').getBoundingClientRect(); return [...document.querySelectorAll('.tool,.gd,.maplibregl-ctrl-attrib,.play-status,.play-nav')].filter((e) => { const z = e.getBoundingClientRect(); return z.width && z.left < a.right && z.right > a.left && z.top < a.bottom && z.bottom > a.top; }).map((e) => e.className); }), [], 'plan GPS : la pastille d\'index ne recouvre rien');
  await b.close(); srv.close(); console.log(`\n${n - ko}/${n} contrôles réussis`); process.exit(ko ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
