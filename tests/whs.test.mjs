// Contrôle du calcul d'index : node tests/whs.test.mjs
// 1) exemples publiés par la ffgolf  2) 3 000 carrières simulées comparées à une seconde écriture (Python)  3) propriétés du direct
import { createRequire } from 'module';
import { spawnSync } from 'child_process';
import fs from 'fs';
const req = createRequire(import.meta.url), W = req('../whs.js'), ETAL = req('../etalonnages.js');
let n = 0, ko = 0;
const eq = (a, b, m) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { ko++; console.log(`✗ ${m} : ${JSON.stringify(a)} au lieu de ${JSON.stringify(b)}`); } };
const ok = (c, m) => eq(!!c, true, m);
const titre = (t) => console.log('— ' + t);

titre('Exemples officiels ffgolf');
const par18 = [4, 4, 5, 4, 3, 5, 4, 5, 3, 4, 4, 3, 5, 4, 3, 5, 4, 4], dbl = [2, 8, 11]; // trous à 2 coups reçus dans le guide
const hcp18 = (() => { let k = 4; return par18.map((_, i) => (dbl.includes(i) ? dbl.indexOf(i) + 1 : k++)); })();
const sc18 = [5, 5, 6, 5, 4, 6, 5, 6, 4, 5, 5, 4, 6, 5, 4, 7, 8, 5];
const g18 = { sss: 72.1, slope: 122, holes: par18.map((p, i) => ({ par: p, hcp: hcp18[i], strokes: sc18[i] })) };
let t = W.detail(g18, 20.7);
eq(t.hj, 21, 'handicap de jeu 21'); eq(t.total, 94, 'score brut ajusté 94'); eq(W.diff10(g18, t.total, t.parNet), 203, 'différentiel 20,3');
const sc9 = [5, 5, 6, 9, 4, 6, 5, 6, 5], n9 = W.normalise(36, 61, 9);
const g9 = { ...n9, holes: par18.slice(0, 9).map((p, i) => ({ par: p, hcp: i === 2 ? 1 : i + 2, strokes: sc9[i] })) };
t = W.detail(g9, 20.7);
eq(t.hj, 10, '9 trous : handicap de jeu 10'); eq(t.total + t.parNet + 1, 97, '9 trous : score ajusté 97'); eq(W.diff10(g9, t.total, t.parNet), 232, '9 trous : différentiel 23,2');
const vingt = [23.2, 20.7, 30.4, 31.1, 23.8, 24.5, 24.2, 19.9, 22.6, 21.3, 23.0, 26.7, 24.4, 24.1, 19.8, 20.5, 25.2, 20.9, 20.6, 20.3];
const H20 = { lignes: vingt.slice(0, 19).map((d) => ({ d: Math.round(d * 10), aj: 0 })), index: 206, passe: [] };
eq(W.ajoute(H20, 203, '2020-09-21').index, 205, 'index 20,5 sur 20 cartes');
eq(W.ajoute(W.depart(null), 502).index, 482, 'première carte à 50,2 : index 48,2');
eq(W.depart(54).lignes[0].d, 560, "initialisation à 54 : ligne fictive à 56,0");
ok(W.ajoute(W.depart(36.3), 252).exc === -20, 'score exceptionnel 36,3 / 25,2 : 2 points de moins');
eq(W.diff10({ sss: 72.1, slope: 122, holes: Array(18).fill({ par: 4 }) }, 92), 184, 'page ffgolf : 92 sur 72,1 / 122 = 18,4 (la page écrit 18.3, sans arrondir)');

titre('Cartes de Mont Griffon');
const [lacs, hiver, foret] = ETAL.r7743283, tot = (c) => c.holes.reduce((s, h) => s + h.par, 0);
eq([tot(lacs), tot(hiver), tot(foret)], [72, 70, 35], 'pars 72 / 70 / 35');
eq([...lacs.holes].map((h) => h.hcp).sort((a, b) => a - b), Array.from({ length: 18 }, (_, i) => i + 1), 'Lacs : handicaps 1 à 18');
eq(foret.holes.map((h) => h.hcp).sort((a, b) => a - b), [1, 3, 5, 7, 9, 11, 13, 15, 17], 'Forêt : handicaps impairs');
eq([...new Set(lacs.holes.map((h) => h.gref))].length, 18, 'Lacs : 18 trous GPS distincts');
eq(lacs.tees.map((x) => x.m.reduce((a, b) => a + b, 0)), [5907, 5643, 5224, 4864], 'Lacs : longueurs totales publiées');
eq(foret.tees.map((x) => x.m.reduce((a, b) => a + b, 0)), [2807, 2568, 2338, 2182], 'Forêt : longueurs totales publiées');
eq(hiver.tees.map((x) => x.m.reduce((a, b) => a + b, 0)), [5417, 5164, 4794, 4454], 'Hiver : longueurs totales ffgolf');
eq([lacs, hiver, foret].map((c) => c.tees.map((x) => [x.sss, x.slope])), [[[71.9, 137], [70.5, 130], [68.4, 125], [66.6, 122]], [[69.2, 132], [67.8, 125], [68.4, 120], [64.3, 117]], [[71.7, 132], [68.8, 126], [66.4, 122], [64.8, 118]]], 'SSS et slope : calculette ffgolf');
eq(hiver.holes.map((h) => h.hcp), [17, 8, 4, 6, 13, 15, 10, 7, 2, 14, 18, 9, 16, 12, 3, 5, 1, 11], 'Hiver : coups reçus ffgolf');
{ const geo = JSON.parse(fs.readFileSync(new URL('../courses/golf-de-montgriffon-r7743283.json', import.meta.url))), R = Math.PI / 180;
  const D = (a, b) => 12742000 * Math.asin(Math.sqrt(Math.sin((b[0] - a[0]) * R / 2) ** 2 + Math.cos(a[0] * R) * Math.cos(b[0] * R) * Math.sin((b[1] - a[1]) * R / 2) ** 2));
  const L = Object.fromEntries(geo.holes.map((h) => [h.ref, h.line.slice(1).reduce((s, p, i) => s + D(h.line[i], p), 0)]));
  const ecart = (f) => lacs.holes.reduce((s, h, i) => s + Math.abs(L[f(h, i)] - lacs.tees[1].m[i]), 0) / 18;
  ok(ecart((h) => h.gref) < 12 && ecart((h, i) => i + 1) > 80, `plan GPS relié aux bons trous (écart moyen ${ecart((h) => h.gref).toFixed(0)} m, contre ${ecart((h, i) => i + 1).toFixed(0)} m sans correction)`); }

titre('3 000 carrières simulées, comparées à la seconde écriture');
let graine = 20270101; const alea = () => { graine = (Math.imul(graine ^ (graine >>> 15), 2246822519) + 0x9e3779b9) | 0; return ((graine ^ (graine >>> 13)) >>> 0) / 4294967296; };
const ent = (a, b) => a + Math.floor(alea() * (b - a + 1));
const scen = Array.from({ length: 3000 }, () => {
  const init = alea() < 0.15 ? null : ent(-30, 540) / 10, niveau = ent(0, 3), cartes = []; let jour = Date.UTC(2026, 0, 1);
  for (let k = ent(1, 45); k--;) {
    jour += ent(1, 25) * 864e5; const nb = alea() < 0.35 ? 9 : 18, ordre = Array.from({ length: nb }, (_, i) => i + 1).sort(() => alea() - 0.5), forme = alea() * 1.5 - 0.5;
    cartes.push({ date: new Date(jour).toISOString().slice(0, 10), sss: ent(580, 760) / 10, slope: ent(55, 155), type: alea() < 0.3 ? 'certif' : 'compet',
      holes: ordre.map((h) => { const par = ent(3, 5); return { par, hcp: nb === 9 ? 2 * h - 1 : h, strokes: Math.max(1, Math.round(par + niveau + forme + (alea() + alea() + alea() - 1.5) * 4)) }; }) });
  }
  return { init, cartes };
});
const py = spawnSync('python3', [new URL('./whs_reference.py', import.meta.url).pathname], { input: JSON.stringify(scen), maxBuffer: 1e9, encoding: 'utf8' });
if (py.status !== 0) { console.log(py.stderr); process.exit(1); }
const attendu = JSON.parse(py.stdout); let cartes = 0, exc = 0, freins = 0;
scen.forEach((s, i) => { const r = W.historique(s.init, '', s.cartes); cartes += r.journal.length; exc += r.journal.filter((j) => j.exc).length; eq(r.journal.map((j) => [j.d, j.apres]), attendu[i], `carrière ${i}`); });
scen.forEach((s) => { let h = W.depart(s.init); for (const j of W.historique(s.init, '', s.cartes).journal) { h = W.ajoute(h, j.d, j.date); if (h.frein) freins++; } });
console.log(`  ${cartes} cartes comparées, dont ${exc} scores exceptionnels et ${freins} remontées freinées`);
ok(exc > 100 && freins > 100, 'les cas rares sont bien couverts');

titre('En direct');
let parties = 0;
for (const s of scen.slice(0, 1200)) {
  const c = s.cartes.at(-1), h = W.historique(s.init, '', s.cartes.slice(0, -1)), fin = W.historique(s.init, '', s.cartes).journal.at(-1); parties++;
  const plein = W.direct(c, h, c.date);
  if (c.date > (s.cartes.at(-2)?.date || '')) eq(plein.apres, fin.apres, 'au dernier trou, le direct = le calcul final');
  ok(plein.cas.bon.index === plein.apres && plein.cas.mauvais.index === plein.apres, 'au dernier trou, plus de fourchette');
  const mi = { ...c, holes: c.holes.map((x, i) => ({ ...x, strokes: i < 5 ? x.strokes : 0 })) }, d = W.direct(mi, h, c.date);
  ok(d.cas.bon.index <= d.apres && d.apres <= d.cas.mauvais.index, 'bon ≤ prévu ≤ mauvais');
  if (h.index != null && d.seuil != null) { ok(d.pour(d.seuil).index < h.index, 'au seuil : ça baisse'); if (d.seuil < d.trous.reduce((a, x) => a + x.plafond, 0)) ok(d.pour(d.seuil + 1).index >= h.index, 'seuil + 1 : ça ne baisse plus'); }
  eq(W.courbe(mi, h, c.date).at(-1).index, d.apres, 'la courbe finit sur le direct');
}
console.log(`  ${parties} parties`);
console.log(`\n${n - ko}/${n} contrôles réussis`); process.exit(ko ? 1 : 0);
