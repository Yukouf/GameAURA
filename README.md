# GameAURA

<p align="center">
  <a href="README.md">English</a> &bull;
  <a href="README_fr.md">Français</a>
</p>

Your video game journal: the games you've played, your top 10, your reviews, your trophies and a collection of character cards.

Built with HTML, CSS and JavaScript, no framework, in French and English. Data stays in the browser, with an optional account to back it up online and follow friends (Supabase). The app installs on a phone and works offline.

![Top 10](captures/07-top.jpg)

## What you can do

- **Discover**: games suggested for your consoles, sorted by swiping (played, not played, want to play). Suggestions adapt to your tastes.
- **Top 10**: drag covers to reorder, or rank them through head-to-head duels. Places 1, 2 and 3 each get their own animation.
- **Played and To play**: 6 ways to display your collection (grid, wall, shelves, timeline, consoles, my collection), ratings, reviews and a game journal.
- **Collectible cards**: one free capsule a day, up to 2 more by playing. 6 rarities, each with its own material, reflections and opening animation. Real odds are shown, duplicates turn into fragments, and a showcase sits on your profile.
- **Trophies, levels and avatar frames**, plus monthly challenges.
- **Your year**: an animated recap, exportable as a video or an image.
- **Import**: Steam (official sign-in), Xbox, PlayStation, or a plain list of titles for Switch and everything else.
- **Account and friends** (when online backup is enabled): automatic backup, a public profile with a link (`#u/username`), a taste-match percentage, and a feed of what the people you follow are playing. Without an account, back up to a file.
- **Motion**: GSAP for page entrances, counters, scroll reveals and the capsule opening. Respects the reduced-motion setting.

## Screenshots

| | |
|---|---|
| ![Title screen](captures/01-ecran-titre.jpg) | ![Intro](captures/02-intro.jpg) |
| ![Sign-up](captures/03-inscription.jpg) | ![Choosing a style](captures/04-style.jpg) |
| ![Choosing consoles](captures/05-consoles.jpg) | ![Discover](captures/06-decouvrir.jpg) |
| ![Cards](captures/08-cartes.jpg) | ![Opening a legendary card](captures/09-ouverture-legendaire.jpg) |
| ![Album](captures/10-album.jpg) | ![Trophies](captures/11-trophees.jpg) |
| ![Profile](captures/12-profil.jpg) | |

On a phone:

<p>
  <img src="captures/13-mobile-top.jpg" width="260" alt="Top on mobile">
  <img src="captures/14-mobile-decouvrir.jpg" width="260" alt="Discover on mobile">
</p>

## Running the site

You need Python 3. The folder must be named `jeux` (the server serves its parent folder and the site lives at /jeux/).

```
git clone https://github.com/Yukouf/GameAURA.git jeux
cd jeux
python serve.py
```

Then open http://localhost:5500/jeux/

Without the server, the site also works by opening `index.html`, except the Steam, Xbox and PlayStation import, which needs the server to reach those services.

The Steam key entered in Connexions is kept in `.cles.json`, which is never sent to the browser or to GitHub.

## Enabling online backup (optional)

1. Create a free project on [supabase.com](https://supabase.com).
2. In **SQL Editor**, paste the content of `supabase.sql` and run it, then do the same with `supabase-2.sql` (public reviews for game pages, account deletion).
3. In **Project Settings > API**, copy the project URL and the `anon public` key into `config.js`.

The `anon` key is meant to be public: the database rules in `supabase.sql` protect each user's data.

## Files

- `index.html`, `style.css`, `app.js`: the site.
- `motion.js`: GSAP animations.
- `i18n.js`, `lang-en.js`: the English version.
- `config.js`, `supabase.sql`: online backup.
- `sw.js`, `manifest.webmanifest`: installable, offline app.
- `catalogue.js`: Steam games for search.
- `decouverte.js`: suggested games per console, with cover and year.
- `cartes.js`: card series. Character portraits can be added in `img/cartes/`.
- `consoles.js`, `genres.js`: consoles and genres.
- `vendor/`: GSAP 3.15.1, ScrollTrigger, Fluid Orb and Supabase JS 2.119.
- `serve.py`: small local server for game import.

## Credits

- Covers: Steam and Wikipedia articles. Games and their artwork belong to their publishers.
- Console photos: Wikimedia Commons, authors and licenses in `consoles.js`.
- Animations: [GSAP](https://gsap.com) by GreenSock, under its standard license.
- Capsule sphere: adapted from the Fluid Orb component of [rare-ui](https://github.com/swamimalode07/rare-ui).
- Font: Instrument Sans, under the SIL Open Font License (`fonts/OFL.txt`).
