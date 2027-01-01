/* Mon Golf — dessin d'un trou, départ en bas et drapeau en haut. Le trou joué ressort, le reste du golf s'efface.
   Trou.svg({ golf, ligne, W, H, haut, bas }) : golf = géométrie OpenStreetMap (ou null), ligne = [[lat, lon], …] du trou (ou null : vue d'ensemble). */
(function (root) {
  const C = { fond: '#3c7849', loin: '#47854f', herbe: '#74b566', green: '#b2e48b', sable: '#f3e3b5', eau: '#5aa9c9' };
  const dist = ([x, y], [a, b], [c, d]) => { const u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))); return Math.hypot(x - a - t * u, y - b - t * v); };
  const dans = ([x, y], p) => p.reduce((r, [a, b], i) => { const [c, d] = p[(i + p.length - 1) % p.length]; return (b > y) !== (d > y) && x < ((c - a) * (y - b)) / (d - b) + a ? !r : r; }, false);
  const drapeau = (x, y) => `<path d="M${x} ${y}v-34l20 8-20 8" fill="#e8402a" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>`;

  function svg({ golf, ligne, W, H, haut, bas }) {
    const cadre = (x) => `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><rect width="${W}" height="${H}" fill="${C.fond}"/>${x}</svg>`, milieu = (haut + bas) / 2;
    if (!golf) { const h = bas - haut; return cadre(`<ellipse cx="${W / 2}" cy="${milieu}" rx="${W * .42}" ry="${h * .5}" fill="${C.herbe}"/><ellipse cx="${W / 2}" cy="${milieu}" rx="${W * .24}" ry="${h * .22}" fill="${C.green}"/>${drapeau(W / 2, milieu)}`); }

    // 1. Le golf en mètres, autour du départ (ou de son centre)
    const pts = golf.fairways.flat(), centre = [0, 1].map((k) => { const v = pts.map((p) => p[k]); return (Math.min(...v) + Math.max(...v)) / 2; });
    const O = ligne ? ligne[0] : centre, k = Math.cos(O[0] * Math.PI / 180) * 111320, m = (p) => [(p[1] - O[1]) * k, (p[0] - O[0]) * 111320];
    const L = ligne?.map(m), fin = L ? L.at(-1) : [1, 0], long = Math.hypot(...fin);
    const ecart = (o) => Math.min(...o.map((p) => Math.min(...L.slice(1).map((b, i) => dist(p, L[i], b)))));
    const jalons = L?.slice(1).flatMap((b, i) => Array.from({ length: 21 }, (_, n) => [L[i][0] + (b[0] - L[i][0]) * n / 20, L[i][1] + (b[1] - L[i][1]) * n / 20]));
    const estDuTrou = { fairways: (o) => jalons.some((p) => dans(p, o)), greens: (o) => dans(fin, o) || Math.min(...o.map((p) => Math.hypot(p[0] - fin[0], p[1] - fin[1]))) < 12, bunkers: (o) => ecart(o) < 38, water: () => true };

    // 2. Des mètres à l'écran : le trou est redressé et cadré entre `haut` et `bas`
    const a = Math.atan2(fin[0], fin[1]), e = L ? Math.min(2, (bas - haut) / long) : H / 1700, y0 = L ? milieu + e * long / 2 : milieu;
    const q = ([x, y]) => [W / 2 + e * (x * Math.cos(a) - y * Math.sin(a)), y0 - e * (x * Math.sin(a) + y * Math.cos(a))], f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    const contour = (o) => { const z = o.map(q), n = z.length, mi = (i) => f([(z[i][0] + z[(i + 1) % n][0]) / 2, (z[i][1] + z[(i + 1) % n][1]) / 2]);
      if (n < 3 || [0, 1].some((c) => z.every((p) => p[c] < -20) || z.every((p) => p[c] > (c ? H : W) + 20))) return '';
      return `M${mi(n - 1)}${z.map((p, i) => `Q${f(p)} ${mi(i)}`).join('')}Z`; };
    const couche = (formes, coul, bord) => `<path d="${formes.map(contour).join('')}" fill="${coul}" stroke="${coul}" stroke-width="${bord}" stroke-linejoin="round"/>`;
    const tri = (nom) => { const t = (golf[nom] || []).map((o) => o.map(m)); return L ? [t.filter(estDuTrou[nom]), t.filter((o) => !estDuTrou[nom](o))] : [t, []]; };
    const [herbe, autres] = tri('fairways'), [greens] = tri('greens'), [sable] = tri('bunkers'), [eau] = tri('water'), l = L?.map(q);
    return cadre(couche(autres, C.loin, 7) + couche(herbe, C.herbe, 9) + couche(eau, C.eau, 5) + couche(sable, C.sable, 2) + couche(greens, C.green, 5)
      + (l ? `<path d="M${l.map(f).join('L')}" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/><circle cx="${l[0][0]}" cy="${l[0][1]}" r="6" fill="#fff"/>${drapeau(...l.at(-1))}` : ''));
  }
  root.Trou = { svg };
})(window);
