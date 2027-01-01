# ⛳ Mon Golf

Application de golf gratuite, hébergée sur GitHub Pages : **https://gregguuus.github.io/Golf/**

## Fonctions
- **Index en direct** (onglet Partie) : l'index WHS, règles ffgolf, recalculé à chaque trou, sur un seul écran : le trou dessiné, l'index, un appui pour le score. Calcul dans `whs.js`, dessin dans `trou.js`, étalonnages dans `etalonnages.js`. Vérification : `node tests/whs.test.mjs` et `node tests/live.e2e.cjs`.
- **Plan GPS des trous** (vue satellite) : distance au début, au centre et au fond du green, point de visée déplaçable, arcs de 50 à 250 m, vent orienté sur le trou.
- **Suivi des coups** : bouton « Coup » (position GPS) ou détection automatique du swing par les capteurs de l'iPhone ; distance de chaque coup affichée.
- **Base des golfs** à 50 km de Luzarches (dossier `courses/`), construite depuis OpenStreetMap par GitHub Actions et mise à jour chaque mois.
- **Aujourd'hui** : météo en direct (vent, rafales, pluie, prévisions heure par heure) avec conseils de jeu, prochains rappels, saison.
- **Partie** : golfs à proximité et recherche par nom ; **vraies cartes de score** (par, handicap et distance de chaque trou, données OpenStreetMap) ; saisie trou par trou (balayage gauche/droite), putts, fairways ; birdies et bogeys marqués comme sur une vraie carte ; historique et statistiques.
- **Détection automatique** : en ouvrant l'app sur un golf, la carte de score de ce golf se lance toute seule.
- **Swing** : filmer, revoir au ralenti (×¼, ×½) et image par image.
- **Entraînement** : journal des séances et lien direct vers votre collection Instagram « Golf » + posts favoris par catégorie.
- **Rappels** : entraînements réguliers et parties planifiées, ajoutés au **Calendrier Apple**, à Google Agenda ou à Outlook avec alerte.

## Installer sur iPhone
Safari → ouvrir le lien → Partager → **Sur l'écran d'accueil**. Autoriser la localisation et la caméra.

## Bon à savoir
- Si un golf n'a pas encore sa carte dans OpenStreetMap, vous saisissez les pars une fois : ils sont mémorisés.
- Instagram n'autorise aucune application à lire vos enregistrements : l'app ouvre directement votre collection.
- Les données restent sur le téléphone (Réglages → Exporter une sauvegarde).

## Télémètre (Mesure › Télémètre) et Notes

- `optique.js` : modèle de caméra et calculs (sans écran, testés par `node tests/optique.test.mjs`). Distance exacte `D = H / (tan ab − tan at)` avec les angles donnés par la pesanteur (inclinaison et roulis), focale = focale équivalente de l'objectif ÷ 34,62 × grand côté de la vidéo × zoom × correction d'étalonnage.
- `tele.js` : écran du télémètre. Objectifs physiques choisis par identifiant (jamais la caméra « triple »), mât de 7 ou 8 pieds, incertitude affichée, recoupement GPS.
- Étalonnage : automatique par gyroscope (on incline l'iPhone devant une scène lointaine) et/ou sur un drapeau de distance connue ; les sources sont fusionnées par pondération inverse de la variance. Réglage du modèle d'iPhone dans Mesure › Télémètre.
- `notes.js` : Plan › Notes. Liens vidéo et mémos modifiables, case « vu », export Markdown (copie ou fichier « Notes golf.md »).
