# Mon Golf

Application web statique (sans build), en français, publiée par GitHub Pages depuis `gh-pages` : publier sur `main`, puis fusionner `main` dans `gh-pages`.

## Vérifier son travail avant de publier

- Analyse de swing (`swing/`) : `node tests/verifier-swing.cjs` doit finir par `ÇA PASSE`. « partiel » veut dire qu'aucun vrai swing n'a été testé : demander le lien privé et relancer avec `MG_VK=…`, ou le dire clairement.
- Télémètre : `node tests/optique.test.mjs`.
- Après tout changement d'un fichier mis en cache, augmenter la version `mongolf-vNN` dans `sw.js`.

## Vidéos et photos personnelles

Le dépôt est public. Les médias personnels sont chiffrés (`*.enc`, lus par `vault.js`) : ne jamais en committer un en clair, ni la clé. L'historique a été réécrit le 1er janvier 2027 : ne rien fusionner depuis un clone plus ancien.
