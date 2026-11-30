/* Mouvements GSAP de GameAURA : entrées de page, compteurs, barres, apparitions au défilement, capsule.
   N'anime jamais un élément qui a déjà une animation CSS, et ne fait rien si l'utilisateur réduit les animations. */
(() => {
  const gsap = window.gsap;
  if (!gsap) return;
  const ST = window.ScrollTrigger;
  if (ST) gsap.registerPlugin(ST);
  const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const libre = el => getComputedStyle(el).animationName === 'none';   // pas déjà animé en CSS
  const libres = (root, sel) => [...root.querySelectorAll(sel)].filter(libre);

  // Blocs de chaque page, dans l'ordre où ils apparaissent
  const BLOCS = [
    '.page-head', '.pf-head', '.pf-stats > *', '.pf-vitrine', '.pf-dna, .pf-fav',
    '.cc-cap', '.cc-side > *', '.cc-grid2 > *', '.cc-vitrine > *',
    '.tro2-head', '.tro2-cadres', '.tro2-filters',
    '.defi-grid > li', '.defi-hist > li',
    '.cnx-card', '.swipe-head', '.consolebar'
  ].join(', ');

  // Compteurs : un nombre qui part de 0 (garde le texte autour, ex. « 55 points »)
  function compter(el, delai) {
    const txt = el.textContent, m = txt.match(/^(\D*?)(\d[\d\s ]*)(.*)$/s);
    if (!m) return;
    const fin = parseInt(m[2].replace(/\D/g, ''), 10);
    if (!fin || fin > 100000) return;
    const o = { v: 0 };
    gsap.to(o, { v: fin, duration: Math.min(1.4, .5 + fin / 120), delay: delai, ease: 'power2.out',
      onUpdate: () => { el.textContent = m[1] + Math.round(o.v).toLocaleString('fr-FR') + m[3]; },
      onComplete: () => { el.textContent = txt; } });
  }

  let triggers = [];
  function nettoyer() { triggers.forEach(t => t.kill()); triggers = []; }

  // Appelé après chaque rendu de page. nouvelle = changement de page ou de filtre.
  function vue(root, nom, nouvelle) {
    nettoyer();
    if (!root || calme()) return;
    if (nouvelle) {
      const blocs = libres(root, BLOCS).filter(el => !el.closest('.album'));
      if (blocs.length) gsap.from(blocs, { y: 18, autoAlpha: 0, duration: .6, ease: 'power3.out', stagger: .05, clearProps: 'transform,opacity,visibility' });
      // bandeau des pages Top, Joués, À jouer, Critiques
      const hero = document.getElementById('hero');
      if (hero && !hero.hidden) gsap.from(hero.querySelectorAll('.hero-in > *, .hero-acts'), { y: 14, autoAlpha: 0, duration: .55, ease: 'power3.out', stagger: .06, clearProps: 'transform,opacity,visibility' });
      // chiffres
      root.querySelectorAll('.pcard > b, .stat > b, .tro2-pts b, .cc-box > b, .album-pc b').forEach((el, i) => compter(el, .15 + i * .04));
    }
    if (!ST) return;
    // Albums de cartes : chaque série glisse en place quand on l'atteint, ses barres se remplissent
    root.querySelectorAll('.album').forEach(sec => {
      const cartes = sec.querySelectorAll('.album-grid > *');
      gsap.set(cartes, { y: 26, autoAlpha: 0 });
      const barre = sec.querySelector('.album-pc em');
      const w = barre && barre.style.width;
      if (barre) barre.style.width = '0%';
      triggers.push(ST.create({ trigger: sec, start: 'top 88%', once: true, onEnter: () => {
        gsap.to(cartes, { y: 0, autoAlpha: 1, duration: .55, ease: 'power3.out', stagger: .05, clearProps: 'transform,opacity,visibility' });
        if (barre) gsap.to(barre, { width: w, duration: .9, ease: 'power2.out', delay: .15 });
      } }));
    });
    // Trophées, défis, collections : les éléments plus bas apparaissent au défilement
    const bas = libres(root, '.tro2-grid > li, .col-grid > li, .j-entry').filter(el => el.getBoundingClientRect().top > innerHeight);
    if (bas.length) {
      gsap.set(bas, { y: 22, autoAlpha: 0 });
      triggers.push(...ST.batch(bas, { start: 'top 92%', once: true,
        onEnter: b => gsap.to(b, { y: 0, autoAlpha: 1, duration: .5, ease: 'power3.out', stagger: .05, clearProps: 'transform,opacity,visibility' }) }));
    }
    requestAnimationFrame(() => ST.refresh());
  }

  /* ---------- Capsule ---------- */
  // La capsule tremble de plus en plus fort à chaque palier de rareté, puis se gonfle avant d'éclater
  function capsulePalier(cap, k) {
    if (!cap || calme()) return;
    cap.style.animation = 'none';
    const force = 2 + k * 2.2;
    gsap.timeline()
      .to(cap, { scale: 1 + k * .05 + .08, duration: .12, ease: 'power2.out' })
      .to(cap, { scale: 1 + k * .05, duration: .25, ease: 'elastic.out(1, .4)' })
      .fromTo(cap, { rotation: -force }, { rotation: force, duration: .05, repeat: 5, yoyo: true, ease: 'none', immediateRender: false }, 0)
      .to(cap, { rotation: 0, duration: .08 });
  }
  function capsuleEclat(cap) {
    if (!cap || calme()) return;
    gsap.timeline()
      .to(cap, { scale: '+=.25', duration: .16, ease: 'power2.in' })
      .to(cap, { scale: 2.4, autoAlpha: 0, duration: .22, ease: 'power3.out' });
  }
  // La carte arrive avec un rebond, plus fort pour les raretés hautes ; secousse d'écran à partir de Légendaire
  function carteRevelee(box, rang) {
    if (!box || calme()) return;
    const carte = box.querySelector('.cine-card .gc');
    if (carte) gsap.fromTo(carte, { scale: .55, rotationY: 160 }, { scale: 1, rotationY: 0, duration: rang >= 3 ? 1.3 : .9, ease: rang >= 3 ? 'elastic.out(1, .55)' : 'back.out(1.6)', clearProps: 'transform' });
    if (rang >= 3) gsap.fromTo(box, { x: 0 }, { x: rang >= 4 ? 9 : 6, duration: .045, repeat: 7, yoyo: true, ease: 'none', clearProps: 'transform' });
    const txt = box.querySelectorAll('.cine-txt > *');
    if (txt.length) gsap.from(txt, { y: 16, autoAlpha: 0, duration: .5, ease: 'power3.out', stagger: .07, delay: .55, clearProps: 'transform,opacity,visibility' });
  }

  // Petits rebonds au clic sur les boutons principaux
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('.btn-main, .acons, .side-nav a, .side-more');
    if (!b || calme() || b.disabled) return;
    gsap.fromTo(b, { scale: .96 }, { scale: 1, duration: .45, ease: 'elastic.out(1, .5)', clearProps: 'transform' });
  });

  window.GAMotion = { vue, capsulePalier, capsuleEclat, carteRevelee };
})();
