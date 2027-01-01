/* Mon Golf — calcul de l'index (WHS, règles françaises). Moteur pur : ni écran, ni mémoire, ni réseau.
   Sources : ffgolf, « Détails du calcul » et « Guide pratique WHS » ; Vademecum 2026 pour les cartes de 9 trous.
   Tous les calculs se font en dixièmes ENTIERS : aucun arrondi flottant ne peut faire bouger un index de 0,1.
   Le SSS et le slope sont toujours exprimés sur 18 trous, même pour une carte de 9 trous.
   Non calculé : le PCC (ajustement du jour, connu seulement le lendemain). */
(function (root) {
  'use strict';
  const d10 = (x) => Math.round(x * 10);
  const demi = (n, d) => Math.floor((2 * n + d) / (2 * d)); // arrondi au plus proche, ,5 vers le haut
  const somme = (a) => a.reduce((t, x) => t + x, 0);
  const MAX = 540, PLANCHER = 115;

  /* Barème ffgolf : nombre de cartes → [meilleures retenues, ajustement en dixièmes] */
  function bareme(n) {
    if (n <= 0) return [0, 0];
    if (n <= 3) return [1, -20];
    if (n === 4) return [1, -10];
    if (n === 5) return [1, 0];
    if (n === 6) return [2, -10];
    if (n <= 8) return [2, 0];
    if (n <= 11) return [3, 0];
    if (n <= 14) return [4, 0];
    if (n <= 16) return [5, 0];
    if (n <= 18) return [6, 0];
    if (n === 19) return [7, 0];
    return [8, 0];
  }

  /* SSS et slope saisis depuis une carte de 9 trous : on accepte 34,4 / 63 comme 68,8 / 126 */
  function normalise(sss, slope, n) {
    if (n === 9) { if (sss < 50) { if (slope < 78) slope *= 2; sss *= 2; } }
    return { sss: d10(sss) / 10, slope: Math.round(slope) };
  }

  /* Handicap de jeu : index × slope ÷ 113 + (SSS − par) ; la moitié sur 9 trous */
  function handicapJeu(index, c) {
    const n = c.holes.length, par = somme(c.holes.map((h) => h.par)), i = d10(index == null ? 54 : index);
    return n === 9 ? demi(i * c.slope + 113 * (d10(c.sss) - 20 * par), 2260) : demi(i * c.slope + 113 * (d10(c.sss) - 10 * par), 1130);
  }
  /* Coups reçus par trou, du plus difficile au plus facile */
  function coupsRecus(hj, holes) {
    const n = holes.length, base = Math.floor(hj / n), reste = hj - base * n;
    const rang = holes.map((h, i) => [h.hcp || 99, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const out = Array(n).fill(base);
    for (let k = 0; k < reste; k++) out[rang[k][1]]++;
    return out;
  }
  /* Détail trou par trou : par personnel (par net), plafond, score retenu */
  function detail(c, index) {
    const hj = handicapJeu(index, c), recu = coupsRecus(hj, c.holes);
    const trous = c.holes.map((h, i) => {
      const moi = h.par + recu[i], plafond = index == null ? h.par + 5 : moi + 2, joue = !!h.strokes;
      return { par: h.par, recu: recu[i], moi, plafond, joue, coups: h.strokes || 0, retenu: joue ? Math.min(h.strokes, plafond) : moi };
    });
    return { hj, trous, joues: trous.filter((t) => t.joue).length, total: somme(trous.map((t) => t.retenu)), parNet: somme(trous.map((t) => t.moi)), max: somme(trous.map((t) => (t.joue ? t.retenu : t.plafond))) };
  }
  /* Différentiel (dixièmes) pour un total ajusté sur les trous de la carte */
  function diff10(c, total, parNet) {
    const sba = c.holes.length === 9 ? total + parNet + 1 : total;
    let d = demi(113 * (10 * sba - d10(c.sss)), c.slope);
    if (c.holes.length === 9 || c.type === 'certif') d = Math.max(PLANCHER, d); // plancher 11,5 : 9 trous et parties certifiées
    return d;
  }

  /* ---- Historique : { lignes:[{d, date, id, aj}], index (dixièmes ou null), passe:[{date, index, n}] } ---- */
  function depart(index, date) {
    if (index == null) return { lignes: [], index: null, passe: [] };
    return { lignes: [{ d: d10(index) + 20, aj: 0, date: date || '', id: 'init' }], index: d10(index), passe: [] };
  }
  function retenues(lignes) {
    const [k] = bareme(lignes.length);
    return lignes.map((l, i) => [l.d + l.aj, -i, l]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, k).map((x) => x[2]);
  }
  const ilYa1an = (date) => `${+date.slice(0, 4) - 1}${date.slice(4)}`;
  function ajoute(h, d, date = '', id = '') {
    const ecart = h.index == null ? 0 : h.index - d, exc = ecart >= 100 ? -20 : ecart >= 70 ? -10 : 0;
    const lignes = [...h.lignes, { d, aj: 0, date, id }].slice(-20).map((l) => (exc ? { ...l, aj: l.aj + exc } : l));
    const [k, aj] = bareme(lignes.length), best = retenues(lignes);
    let index = demi(somme(best.map((l) => l.d + l.aj)), k) + aj, frein = '';
    const ref = lignes.length >= 20 && date ? h.passe.filter((p) => p.n >= 20 && p.date >= ilYa1an(date)).map((p) => p.index) : [];
    if (ref.length) {
      const bas = Math.min(...ref);
      if (index > bas + 30) { index = bas + 30 + demi(index - bas - 30, 2); frein = 'soft'; }
      if (index > bas + 50) { index = bas + 50; frein = 'hard'; }
    }
    index = Math.min(MAX, index);
    return { lignes, index, exc, frein, sortie: h.lignes.length >= 20 ? h.lignes[0] : null, passe: [...h.passe, { date, index, n: lignes.length }] };
  }
  /* Rejoue toutes les cartes dans l'ordre : corriger une vieille carte met tout à jour */
  function historique(init, initDate, cartes) {
    let h = depart(init, initDate); const journal = [];
    for (const c of [...cartes].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))) {
      const avant = h.index;
      let d; if (c.diff != null) d = d10(c.diff); else { const t = detail(c, avant == null ? null : avant / 10); if (t.joues < c.holes.length) continue; d = diff10(c, t.total, t.parNet); }
      h = ajoute(h, d, c.date, c.id);
      journal.push({ id: c.id, date: c.date, d, avant, apres: h.index, exc: h.exc });
    }
    return { ...h, journal };
  }

  /* ---- En direct : les trous restants sont joués « à mon index » (par net) ---- */
  function direct(c, h, date = '') {
    const index = h.index == null ? null : h.index / 10, t = detail(c, index);
    const pour = (total) => ajoute(h, diff10(c, total, t.parNet), date, 'live');
    const fin = pour(t.total), n = t.trous.length, reste = n - t.joues;
    // Total le plus élevé qui fait encore baisser l'index
    let seuil = null, lo = n, hi = somme(t.trous.map((x) => x.plafond));
    const baisse = (T) => h.index != null && pour(T).index < h.index;
    if (baisse(lo)) { if (baisse(hi)) seuil = hi; else { while (hi - lo > 1) { const m = (lo + hi) >> 1; if (baisse(m)) lo = m; else hi = m; } seuil = lo; } }
    // Bon jour / mauvais jour : écart plausible sur les trous restants (1,4 coup × racine du nombre de trous)
    const ecart = Math.round(1.4 * Math.sqrt(reste)), mini = somme(t.trous.map((x) => (x.joue ? x.retenu : 1)));
    const cas = { bon: Math.max(mini, t.total - ecart), prevu: t.total, mauvais: Math.min(t.max, t.total + ecart) };
    return { ...t, reste, avant: h.index, d: diff10(c, t.total, t.parNet), apres: fin.index, fin, seuil, marge: seuil == null ? null : seuil - t.total,
      acquis: seuil != null && t.max <= seuil, perdu: seuil == null || mini > seuil,
      cas: Object.fromEntries(Object.entries(cas).map(([k, T]) => [k, { total: T, d: diff10(c, T, t.parNet), index: pour(T).index }])), pour };
  }
  /* Index projeté après chaque trou joué (pour la courbe) */
  function courbe(c, h, date = '') {
    const pts = []; const holes = c.holes.map((x) => ({ ...x, strokes: 0 }));
    pts.push({ k: 0, ...resume(direct({ ...c, holes }, h, date)) });
    c.holes.forEach((x, i) => { if (!x.strokes) return; holes[i] = x; pts.push({ k: i + 1, ...resume(direct({ ...c, holes }, h, date)) }); });
    return pts;
  }
  const resume = (r) => ({ index: r.apres, bon: r.cas.bon.index, mauvais: r.cas.mauvais.index });

  const api = { bareme, normalise, handicapJeu, coupsRecus, detail, diff10, depart, ajoute, retenues, historique, direct, courbe, demi };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WHS = api;
})(typeof window !== 'undefined' ? window : globalThis);
