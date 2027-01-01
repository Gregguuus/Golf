/* Mon Golf — cartes et étalonnages vérifiés (SSS et slope messieurs, toujours ramenés à 18 trous).
   Mont Griffon : toutes les valeurs viennent de la calculette officielle de la ffgolf (pages.ffgolf.org, golf 0719, parcours 01, 09 et 02), lue le 1er janvier 2027.
   `gref` relie chaque trou au plan GPS : OpenStreetMap garde l'ancienne numérotation (aller et retour inversés). */
(function (root) {
  const H = (par, hcp, gref) => par.map((p, i) => ({ par: p, hcp: hcp[i], gref: gref ? gref[i] : null }));
  const tee = (nom, coul, sss, slope, m) => ({ nom, coul, sss, slope, m });
  const LACS = {
    id: 'lacs', nom: 'Les Lacs', detail: '18 trous · par 72', golf: 'Mont Griffon, Les Lacs', gps: true,
    holes: H([4, 3, 5, 5, 4, 4, 3, 4, 4, 4, 4, 4, 4, 5, 3, 3, 5, 4], [14, 18, 9, 16, 12, 3, 5, 1, 11, 17, 8, 4, 6, 13, 15, 10, 7, 2],
      [10, 11, 12, 13, 14, 15, 16, 17, 18, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
    tees: [tee('Blancs', '#ffffff', 71.9, 137, [340, 145, 476, 456, 350, 362, 144, 359, 336, 335, 338, 332, 340, 464, 155, 180, 437, 358]),
      tee('Jaunes', '#ffcc00', 70.5, 130, [315, 139, 458, 450, 322, 358, 135, 351, 299, 319, 335, 324, 331, 455, 145, 136, 427, 344]),
      tee('Bleus', '#0a84ff', 68.4, 125, [304, 115, 436, 422, 270, 334, 127, 321, 275, 294, 299, 281, 315, 436, 142, 118, 419, 316]),
      tee('Rouges', '#ff3b30', 66.6, 122, [272, 111, 412, 411, 259, 326, 109, 291, 262, 254, 290, 270, 265, 418, 123, 118, 369, 304])] };
  const FORET = {
    id: 'foret', nom: 'La Forêt', detail: '9 trous · par 35', golf: 'Mont Griffon, La Forêt', gps: false,
    holes: H([3, 5, 3, 4, 4, 5, 3, 4, 4], [13, 1, 17, 5, 11, 3, 7, 15, 9]),
    tees: [tee('Blancs', '#ffffff', 71.7, 132, [128, 432, 143, 418, 350, 453, 186, 352, 345]),
      tee('Jaunes', '#ffcc00', 68.8, 126, [115, 382, 131, 386, 317, 430, 170, 322, 315]),
      tee('Bleus', '#0a84ff', 66.4, 122, [107, 354, 115, 353, 274, 404, 155, 297, 279]),
      tee('Rouges', '#ff3b30', 64.8, 118, [101, 354, 115, 318, 248, 369, 142, 284, 251])] };
  /* Hiver : départ par l'actuel retour, les trous 2 et 3 deviennent des par 3 courts (par 70, homologué le 3 décembre 2024).
     SSS des bleus : 68,4 est bien la valeur officielle, mais elle semble fausse (plus haute que les jaunes : l'aller d'été, 34,2, n'a pas été revu).
     On la garde, car c'est celle que la fédération utilise pour calculer l'index. */
  const ordre = [9, 10, 11, 12, 13, 14, 15, 16, 17, 0, 1, 2, 3, 4, 5, 6, 7, 8], court = (k) => k === 1 || k === 2;
  const hiver = (n, sss, slope, courts) => tee(LACS.tees[n].nom, LACS.tees[n].coul, sss, slope, ordre.map((i, k) => (court(k) ? courts[k - 1] : LACS.tees[n].m[i])));
  const HIVER = { id: 'lacs-hiver', nom: 'Les Lacs, hiver', detail: '18 trous · par 70', golf: 'Mont Griffon, Les Lacs (hiver)', gps: true,
    holes: ordre.map((i, k) => ({ ...LACS.holes[i], par: court(k) ? 3 : LACS.holes[i].par })),
    tees: [hiver(0, 69.2, 132, [95, 85]), hiver(1, 67.8, 125, [95, 85]), hiver(2, 68.4, 120, [80, 70]), hiver(3, 64.3, 117, [80, 70])] };
  const api = { r7743283: [LACS, HIVER, FORET] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ETAL = api;
})(typeof window !== 'undefined' ? window : globalThis);
