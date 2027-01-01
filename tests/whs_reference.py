"""Seconde écriture, indépendante, du calcul d'index (fractions exactes), pour contrôler whs.js.
Écrite d'après le texte des règles ffgolf, sans reprendre le code JavaScript.
Entrée (stdin) : liste JSON de scénarios. Sortie : liste JSON de résultats."""
import json, sys
from fractions import Fraction as F
from decimal import Decimal, ROUND_FLOOR

def fr(x): return F(Decimal(str(x)))
def arrondi(x, pas):  # au multiple de pas le plus proche, le demi monte
    q = x / pas + F(1, 2)
    return (q.numerator // q.denominator) * pas
DIXIEME = F(1, 10)
TABLE = {1: (1, -2), 2: (1, -2), 3: (1, -2), 4: (1, -1), 5: (1, 0), 6: (2, -1), 7: (2, 0), 8: (2, 0), 9: (3, 0), 10: (3, 0), 11: (3, 0),
         12: (4, 0), 13: (4, 0), 14: (4, 0), 15: (5, 0), 16: (5, 0), 17: (6, 0), 18: (6, 0), 19: (7, 0), 20: (8, 0)}

def recus(index, carte):
    trous = carte['holes']; n = len(trous); par = sum(t['par'] for t in trous)
    i = F(54) if index is None else index
    sss, slope = fr(carte['sss']), F(carte['slope'])
    hj = i * slope / 113 + sss - par if n == 18 else i * (slope / 2) / 113 + sss / 2 - par
    hj = int(arrondi(hj, F(1)))
    r = [0] * n
    rang = sorted(range(n), key=lambda k: trous[k]['hcp'])
    while hj > 0:
        for k in rang:
            if hj == 0: break
            r[k] += 1; hj -= 1
    while hj < 0:
        for k in reversed(rang):
            if hj == 0: break
            r[k] -= 1; hj += 1
    return r

def differentiel(index, carte):
    r = recus(index, carte); total = 0; net = 0
    for t, c in zip(carte['holes'], r):
        cap = t['par'] + 5 if index is None else t['par'] + c + 2
        total += min(t['strokes'], cap) if t.get('strokes') else t['par'] + c
        net += t['par'] + c
    if len(r) == 9: total += net + 1
    d = arrondi(F(113) / carte['slope'] * (total - fr(carte['sss'])), DIXIEME)
    return max(d, F(23, 2)) if len(r) == 9 or carte.get('type') == 'certif' else d

def rejoue(init, cartes):
    hist = [] if init is None else [fr(init) + 2]
    index = None if init is None else fr(init); suivi = []; sortie = []
    for c in sorted(cartes, key=lambda c: c['date']):
        d = differentiel(index, c)
        baisse = 0
        if index is not None:
            if index - d >= 10: baisse = 2
            elif index - d >= 7: baisse = 1
        hist = [x - baisse for x in (hist + [d])[-20:]]
        k, aj = TABLE[len(hist)]
        nouveau = arrondi(sum(sorted(hist)[:k]) / k, DIXIEME) + aj
        if len(hist) == 20:
            an = str(int(c['date'][:4]) - 1) + c['date'][4:]
            bas = [i for (dt, i, n) in suivi if n == 20 and dt >= an]
            if bas:
                b = min(bas)
                if nouveau - b > 3: nouveau = arrondi(b + 3 + (nouveau - b - 3) / 2, DIXIEME)
                nouveau = min(nouveau, b + 5)
        index = min(nouveau, F(54)); suivi.append((c['date'], index, len(hist)))
        sortie.append([int(d * 10), int(index * 10)])
    return sortie

json.dump([rejoue(s['init'], s['cartes']) for s in json.load(sys.stdin)], sys.stdout)
