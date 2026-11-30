# GameAURA

<p align="center">
  <a href="README.md">English</a> &bull;
  <a href="README_fr.md">Français</a>
</p>

Ton carnet de jeux vidéo : les jeux auxquels tu as joué, ton top 10, tes avis, tes trophées et une collection de cartes de personnages.

Site en HTML, CSS et JavaScript, sans framework. Tout est enregistré dans le navigateur (localStorage) : pas de compte, rien n'est envoyé sur un serveur.

![Top 10](captures/07-top.jpg)

## Ce qu'on peut faire

- **Découvrir** : des jeux proposés selon tes consoles, à trier en glissant (joué, pas joué, à jouer). Les propositions s'adaptent à tes goûts.
- **Top 10** : glisser les jaquettes pour changer l'ordre, ou les classer par duels. Animation différente pour les places 1, 2 et 3.
- **Joués et À jouer** : 6 façons d'afficher sa collection (grille, mur, étagères, frise, consoles, ma collection), notes, critiques, journal de jeu.
- **Cartes à collectionner** : une capsule gratuite par jour, 2 de plus en jouant. 6 raretés avec chacune sa matière, ses reflets et son ouverture. Probabilités affichées, doublons changés en fragments, vitrine sur le profil.
- **Trophées, niveaux et cadres d'avatar**, défis du mois.
- **Ton année** : un récapitulatif animé, exportable en vidéo ou en image.
- **Import** : Steam (connexion officielle), Xbox, PlayStation, ou une simple liste de titres pour la Switch et le reste.
- **Animations** : GSAP pour les entrées de page, les compteurs, les apparitions au défilement et l'ouverture des capsules. Respecte le réglage « réduire les animations ».

## Captures

| | |
|---|---|
| ![Écran titre](captures/01-ecran-titre.jpg) | ![Intro](captures/02-intro.jpg) |
| ![Inscription](captures/03-inscription.jpg) | ![Choix du style](captures/04-style.jpg) |
| ![Choix des consoles](captures/05-consoles.jpg) | ![Découvrir](captures/06-decouvrir.jpg) |
| ![Cartes](captures/08-cartes.jpg) | ![Ouverture d'une carte légendaire](captures/09-ouverture-legendaire.jpg) |
| ![Album](captures/10-album.jpg) | ![Trophées](captures/11-trophees.jpg) |
| ![Profil](captures/12-profil.jpg) | |

Sur téléphone :

<p>
  <img src="captures/13-mobile-top.jpg" width="260" alt="Top sur mobile">
  <img src="captures/14-mobile-decouvrir.jpg" width="260" alt="Découvrir sur mobile">
</p>

## Lancer le site

Il faut Python 3. Le dossier doit s'appeler `jeux` (le serveur sert le dossier parent et le site est à l'adresse /jeux/).

```
git clone https://github.com/Yukouf/GameAURA.git jeux
cd jeux
python serve.py
```

Puis ouvrir http://localhost:5500/jeux/

Sans le serveur, le site marche aussi en ouvrant `index.html`, sauf l'import Steam, Xbox et PlayStation, qui a besoin du serveur pour interroger ces services.

La clé Steam saisie dans Connexions est gardée dans `.cles.json`, qui n'est jamais envoyé au navigateur ni sur GitHub.

## Fichiers

- `index.html`, `style.css`, `app.js` : le site.
- `motion.js` : les animations GSAP.
- `catalogue.js` : jeux Steam pour la recherche.
- `decouverte.js` : jeux proposés par console, avec jaquette et année.
- `cartes.js` : les séries de cartes. Les portraits de personnages peuvent être ajoutés dans `img/cartes/`.
- `consoles.js`, `genres.js` : consoles et genres.
- `vendor/` : GSAP 3.15.1, ScrollTrigger et Fluid Orb.
- `serve.py` : petit serveur local pour l'import des jeux.

## Crédits

- Jaquettes : Steam et articles Wikipédia. Les jeux et leurs visuels appartiennent à leurs éditeurs.
- Photos des consoles : Wikimedia Commons, auteurs et licences dans `consoles.js`.
- Animations : [GSAP](https://gsap.com) de GreenSock, sous sa licence standard.
- Sphère de la capsule : adaptée du composant Fluid Orb de [rare-ui](https://github.com/swamimalode07/rare-ui).
- Police : Instrument Sans, sous licence SIL Open Font License (`fonts/OFL.txt`).
