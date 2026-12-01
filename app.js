(() => {
  const KEY = 'ludotheque.v1';           // jeux et top (format inchangé)
  const PKEY = 'ludotheque.profil';      // profil : pseudo, thème, consoles
  const steam = id => `https://cdn.cloudflare.steamstatic.com/steam/apps/${id}/library_600x900.jpg`;
  const CAT = window.CATALOGUE || [];
  const CONSOLES = window.CONSOLES || [];
  const consoleById = id => CONSOLES.find(c => c.id === id);
  // Bannière large Steam du même jeu, sinon la jaquette
  const heroOf = g => {
    if (!g || !g.cover) return '';
    const m = g.cover.match(/steam\/apps\/(\d+)\/library_600x900\.jpg/);
    return m ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${m[1]}/library_hero.jpg` : g.cover;
  };
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Sons : synthétisés dans le navigateur (aucun fichier), doux et courts ---------- */
  const SKEY = 'ludotheque.son';
  const sfx = (() => {
    let ctx = null, master = null, echo = null;
    let on = localStorage.getItem(SKEY) !== 'off';
    const PENTA = [0, 2, 4, 7, 9, 12, 14, 16]; // gamme pentatonique : rien ne sonne faux
    const hz = semi => 523.25 * Math.pow(2, semi / 12); // à partir de do5
    function init() {
      if (ctx) return ctx.state === 'suspended' ? ctx.resume() : null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = .55;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
      master.connect(lp).connect(ctx.destination);
      // Écho léger, pour le côté verre
      echo = ctx.createDelay(1); echo.delayTime.value = .17;
      const fb = ctx.createGain(); fb.gain.value = .32;
      const ef = ctx.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 3200;
      const wet = ctx.createGain(); wet.gain.value = .35;
      echo.connect(ef).connect(fb).connect(echo);
      ef.connect(wet).connect(master);
    }
    function tone(f, { t = 0, dur = .25, vol = .08, type = 'sine', to = null, wet = false, attack = .005 } = {}) {
      if (!on || !ctx) return;
      const now = ctx.currentTime + t;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, now);
      if (to) o.frequency.exponentialRampToValueAtTime(to, now + dur);
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(vol, now + attack);
      g.gain.exponentialRampToValueAtTime(.0001, now + dur);
      o.connect(g).connect(master);
      if (wet) g.connect(echo);
      o.start(now); o.stop(now + dur + .05);
    }
    function whoosh({ t = 0, dur = .6, from = 500, to = 3500, vol = .035 } = {}) {
      if (!on || !ctx) return;
      const now = ctx.currentTime + t, len = Math.ceil(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(); src.buffer = buf;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
      bp.frequency.setValueAtTime(from, now); bp.frequency.exponentialRampToValueAtTime(to, now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(vol, now + dur * .45); g.gain.linearRampToValueAtTime(0, now + dur);
      src.connect(bp).connect(g).connect(master);
      src.start(now); src.stop(now + dur);
    }
    // Cloche de verre : partiels inharmoniques qui s'éteignent lentement
    function bell(f, t = 0, vol = .05) {
      [[1, 1, 1.4], [2.76, .45, .9], [5.4, .22, .5], [8.9, .1, .3]].forEach(([m, v, d]) => tone(f * m, { t, dur: d, vol: vol * v, wet: true, attack: .003 }));
    }
    let lastClick = 0;
    return {
      init,
      get on() { return on; },
      set on(v) { on = v; localStorage.setItem(SKEY, v ? 'on' : 'off'); },
      // Petit clic feutré pour les boutons et la navigation
      click() { const n = performance.now(); if (n - lastClick < 40) return; lastClick = n; tone(880, { dur: .07, vol: .045, to: 620, type: 'triangle' }); tone(220, { dur: .06, vol: .03 }); },
      // Deux notes rondes quand on choisit un jeu
      select() { tone(hz(4), { dur: .35, vol: .06, wet: true }); tone(hz(11), { t: .07, dur: .45, vol: .05, wet: true }); },
      // Envol de la jaquette en 3D : souffle qui monte et carillon de verre, accordé sur le jeu
      glass(seed = 0) {
        const base = hz(PENTA[seed % 5] - 12);
        whoosh({ dur: .7 });
        bell(base * 2, .08, .05); bell(base * 3, .2, .04); bell(base * 4, .34, .035);
      },
      land() { tone(160, { dur: .16, vol: .09, to: 80 }); bell(hz(12), .02, .025); },
      // N°1 : petite fanfare de victoire, accord majeur qui monte puis scintille
      gold() {
        whoosh({ dur: .55, vol: .03 });
        [0, 4, 7, 12].forEach((s, i) => { tone(hz(s), { t: .05 + i * .09, dur: .22, vol: .07, type: 'triangle' }); tone(hz(s + 12), { t: .05 + i * .09, dur: .18, vol: .025 }); });
        [0, 4, 7, 12, 16].forEach(s => tone(hz(s), { t: .45, dur: 1.4, vol: .035, wet: true, attack: .02 }));
        tone(hz(-12), { t: .45, dur: 1.2, vol: .05, attack: .02 });
        [19, 24, 21, 26, 28].forEach((s, i) => bell(hz(s), .55 + i * .11, .02));
      },
      // N°2 : carillon argenté, clair et aigu
      silver() { whoosh({ dur: .5, vol: .028, from: 900, to: 4500 }); bell(hz(12), .08, .05); bell(hz(19), .22, .04); bell(hz(24), .36, .03); },
      // N°3 : cloche bronze, plus chaude et plus grave
      bronze() { whoosh({ dur: .5, vol: .026, from: 300, to: 2000 }); bell(hz(-5), .08, .06); bell(hz(0), .24, .045); tone(hz(-17), { t: .08, dur: .5, vol: .04 }); },
      back() { whoosh({ dur: .45, from: 2600, to: 400, vol: .025 }); tone(hz(7), { dur: .3, vol: .035, to: hz(0), wet: true }); },
      star(v) { const i = Math.max(0, Math.min(PENTA.length - 1, Math.round(v * 2) - 1)); tone(hz(PENTA[i] + 0), { dur: .28, vol: .06, wet: true }); tone(hz(PENTA[i] + 12), { dur: .14, vol: .02, type: 'triangle' }); },
      yes() { tone(hz(4), { dur: .2, vol: .06 }); tone(hz(9), { t: .08, dur: .3, vol: .06, wet: true }); },
      no() { tone(hz(-3), { dur: .22, vol: .05, to: hz(-8) }); },
      later() { tone(hz(7), { dur: .25, vol: .05, wet: true }); },
      tick() { tone(1400, { dur: .03, vol: .025, type: 'triangle' }); },
      drop() { tone(140, { dur: .14, vol: .08, to: 90 }); tone(hz(9), { dur: .2, vol: .03, wet: true }); },
      claimed: 0
    };
  })();
  // Le contexte audio ne peut démarrer qu'après un geste de l'utilisateur
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => sfx.init(), { capture: true, passive: true }));
  const play = (name, ...a) => { sfx.claimed = performance.now(); sfx[name](...a); };
  const hashOf = id => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };


  const THEMES = [
    { id: 'ivoire', nom: 'Ivoire', bg: '#0b0b0a', ac: '#ff5b35', groupe: 'sobres' },
    { id: 'or', nom: 'Nuit dorée', bg: '#0c0d0f', ac: '#d9ae5b', groupe: 'sobres' },
    { id: 'braise', nom: 'Braise', bg: '#110c0a', ac: '#ff7a45', groupe: 'sobres' },
    { id: 'givre', nom: 'Givre', bg: '#0a0e13', ac: '#6cc8f0', groupe: 'sobres' },
    { id: 'jade', nom: 'Jade', bg: '#0a0f0d', ac: '#4fd1a1', groupe: 'sobres' },
    { id: 'ronin', nom: 'Ronin', bg: '#0b0a0d', ac: '#e5243b', groupe: 'sobres' },
    { id: 'arcade', nom: 'Arcade', bg: '#0d0b07', ac: '#ffc727', groupe: 'univers', desc: 'Salle d’arcade, lignes d’écran' },
    { id: 'cyber', nom: 'Cyber', bg: '#07080c', ac: '#ff2e88', groupe: 'univers', desc: 'Ville la nuit, rose et cyan' },
    { id: 'pixel', nom: 'Pixel', bg: '#0b170b', ac: '#9bbc0f', groupe: 'univers', desc: 'Console portable des années 90' },
    { id: 'horreur', nom: 'Horreur', bg: '#090606', ac: '#c1121f', groupe: 'univers', desc: 'Pénombre et rouge sang' },
    { id: 'abysses', nom: 'Abysses', bg: '#04090f', ac: '#2ec4b6', groupe: 'univers', desc: 'Fonds marins, bleu profond' }
  ];

  // Jaquettes d'exemple : fond de la création du profil, aperçus des thèmes, et jeux de démonstration des anciennes versions
  const SAMPLE = [
    ['outer-wilds', 'Outer Wilds', 2019, 753640, 'joue', 5, 'On ne peut le découvrir qu’une fois. Ne lisez rien avant.'],
    ['hollow-knight', 'Hollow Knight', 2017, 367520, 'joue', 5, ''],
    ['disco-elysium', 'Disco Elysium', 2019, 632470, 'joue', 4.5, 'Presque pas de combats, et pourtant impossible à lâcher.'],
    ['hades', 'Hades', 2020, 1145360, 'joue', 4.5, ''],
    ['celeste', 'Celeste', 2018, 504230, 'joue', 4, 'Dur, mais jamais injuste.'],
    ['obra-dinn', 'Return of the Obra Dinn', 2018, 653530, 'joue', 4.5, ''],
    ['elden-ring', 'Elden Ring', 2022, 1245620, 'joue', 4, ''],
    ['portal-2', 'Portal 2', 2011, 620, 'joue', 4.5, ''],
    ['stardew', 'Stardew Valley', 2016, 413150, 'joue', 3.5, 'Parfait le soir, une saison à la fois.'],
    ['rdr2', 'Red Dead Redemption 2', 2018, 1174180, 'joue', 4, ''],
    ['bg3', 'Baldur’s Gate 3', 2023, 1086940, 'a-jouer', null, ''],
    ['sekiro', 'Sekiro: Shadows Die Twice', 2019, 814380, 'a-jouer', null, ''],
    ['witcher-3', 'The Witcher 3: Wild Hunt', 2015, 292030, 'a-jouer', null, ''],
    ['inside', 'Inside', 2016, 304430, 'a-jouer', null, '']
  ];

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && Array.isArray(d.games) && Array.isArray(d.top)) { if (!Array.isArray(d.collections)) d.collections = []; return d; }
    } catch (e) { /* données illisibles : on repart d'une bibliothèque vide */ }
    return { games: [], top: [], collections: [] };
  }
  function loadProfil() {
    try {
      const p = JSON.parse(localStorage.getItem(PKEY));
      if (p && p.pseudo && Array.isArray(p.consoles)) return p;
    } catch (e) { /* pas de profil */ }
    return null;
  }

  let db = load();
  // Année de sortie retrouvée par le titre (Découvrir) ou le numéro Steam (catalogue)
  let anneeMap = null;
  function anneeDe(titre, cover) {
    if (!anneeMap) {
      anneeMap = { t: {}, s: {} };
      Object.values(window.DECOUVERTE || {}).forEach(l => l.forEach(([ti, an, cv]) => { if (an) { anneeMap.t[normT(ti)] = an; if (String(cv).startsWith('steam:')) anneeMap.s[cv.slice(6)] = an; } }));
      (window.CATALOGUE || []).forEach(([ti, app, an]) => { if (an) { anneeMap.t[normT(ti)] = anneeMap.t[normT(ti)] || an; anneeMap.s[app] = anneeMap.s[app] || an; } });
    }
    const m = String(cover || '').match(/apps\/(\d+)\//);
    return anneeMap.t[normT(titre)] || (m && anneeMap.s[m[1]]) || null;
  }
  function normT(t) { return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  // Jaquettes Steam qui n'existent plus : remplacées une fois pour toutes
  const COVER_FIX = { '2933620': 'img/jaquettes/call-of-duty-black-ops-6-key-art-19f6d4.webp' };
  (() => {
    let changed = false;
    db.games.forEach(g => {
      const m = String(g.cover || '').match(/apps\/(\d+)\//);
      if (m && COVER_FIX[m[1]]) { g.cover = COVER_FIX[m[1]]; changed = true; }
      const lg = String(g.cover || '').match(/^img\/jaquettes\/(fortnite|minecraft|roblox)-logo\.webp$/);
      if (lg) { g.cover = `img/jaquettes/${lg[1]}-hd.webp`; changed = true; }
      if (!g.annee) { const a = anneeDe(g.titre, g.cover); if (a) { g.annee = a; changed = true; } }
    });
    if (changed) try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* quota */ }
  })();
  let profil = loadProfil();

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* quota */ } queueTrophies(); };
  const saveProfil = () => { try { localStorage.setItem(PKEY, JSON.stringify(profil)); } catch (e) { /* quota */ } queueTrophies(); };
  const byId = id => db.games.find(g => g.id === id);
  // Accord des textes selon le choix du profil : « m » masculin, « f » féminin, « n » neutre
  const acc = (m, f, n) => { const a = profil && profil.accord; return a === 'f' ? f : a === 'n' ? (n ?? m) : m; };
  // Les jeux enregistrés avant les consoles viennent de Steam : PC
  const consoleOf = g => g.console || 'pc';

  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  const VIEWS = { top: 'Top', joues: 'Joués', 'a-jouer': 'À jouer', critiques: 'Critiques', decouvrir: 'Découvrir', profil: 'Profil', journal: 'Journal', wrapped: 'Ton année', collections: 'Collections', collection: 'Collection', partage: 'Collection partagée', trophees: 'Trophées', cartes: 'Cartes', amis: 'Amis', compte: 'Compte', u: 'Profil public', jeu: 'Jeu', confidentialite: 'Confidentialité', conditions: 'Conditions d’utilisation', defis: 'Défis du mois', connexions: 'Connexions' };
  let view = 'top';
  const TOP_MAX = 10; // le top va de 1 à 10
  const topFull = () => db.top.length >= TOP_MAX;
  const fullMsg = () => toast(`Ton top est complet : ${TOP_MAX} jeux. Retire-en un pour faire de la place.`);
  let filtre = null;   // console affichée, ou null pour toutes
  let flashId = null;
  let celebrate = null;   // jeu qui vient d'entrer dans le top : petite animation selon sa place

  const hero = id => `https://cdn.cloudflare.steamstatic.com/steam/apps/${id}/library_hero.jpg`;
  const FONDS = [
    { id: '', nom: 'Aucun' },
    { id: 'top1', nom: 'Mon n°1' },
    ...[[1778820, 'Tekken 8'], [2909400, 'Final Fantasy VII Rebirth'], [2515020, 'Final Fantasy XVI'], [1245620, 'Elden Ring'], [1364780, 'Street Fighter 6'],
      [1091500, 'Cyberpunk 2077'], [2322010, 'God of War Ragnarök'], [2215430, 'Ghost of Tsushima'], [2651280, 'Spider-Man 2'], [367520, 'Hollow Knight'],
      [1145350, 'Hades II'], [990080, 'Hogwarts Legacy'], [1174180, 'Red Dead Redemption 2'], [2767030, 'Marvel Rivals'], [1086940, 'Baldur’s Gate 3']]
      .map(([id, nom]) => ({ id: String(id), nom, img: hero(id) }))
  ];
  // Couleur d'accent tirée de l'image : la teinte vive la plus présente
  const accentCache = {};
  function accentFrom(url) {
    if (accentCache[url]) return Promise.resolve(accentCache[url]);
    return new Promise(res => {
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => {
        try {
          const c = document.createElement('canvas'); c.width = 48; c.height = 27;
          const x = c.getContext('2d'); x.drawImage(im, 0, 0, 48, 27);
          const d = x.getImageData(0, 0, 48, 27).data;
          // Histogramme des teintes (12 secteurs) : on garde la teinte vive dominante, sans mélanger rouge et bleu
          const bins = Array.from({ length: 12 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 510, sat = mx ? (mx - mn) / mx : 0;
            if (sat < .4 || l < .2 || l > .88) continue;
            let h = 0;
            if (mx === r) h = ((g - b) / (mx - mn)) % 6; else if (mx === g) h = (b - r) / (mx - mn) + 2; else h = (r - g) / (mx - mn) + 4;
            h = (h * 60 + 360) % 360;
            const k = Math.floor(h / 30), w = sat * sat * (1 - Math.abs(l - .55));
            bins[k].w += w; bins[k].r += r * w; bins[k].g += g * w; bins[k].b += b * w;
          }
          const best = bins.reduce((a, c) => (c.w > a.w ? c : a));
          if (best.w < .5) return res(null);
          let rgb = [best.r / best.w, best.g / best.w, best.b / best.w];
          // Plus vif : on écarte du gris, et on éclaircit si trop sombre
          const avg = (rgb[0] + rgb[1] + rgb[2]) / 3;
          rgb = rgb.map(v => Math.max(0, Math.min(255, avg + (v - avg) * 1.35)));
          const lum = (.299 * rgb[0] + .587 * rgb[1] + .114 * rgb[2]);
          if (lum < 130) rgb = rgb.map(v => v + (255 - v) * (130 - lum) / 255);
          res(accentCache[url] = rgb.map(Math.round));
        } catch (e) { res(null); }
      };
      im.onerror = () => res(null);
      im.src = url;
    });
  }
  function fondUrl(id) {
    if (!id) return '';
    if (id === 'top1') { const g = byId(db.top[0]); const h = heroOf(g); return h && /library_hero/.test(h) ? h : (g && g.cover) || ''; }
    const f = FONDS.find(x => x.id === id); return f ? f.img : '';
  }
  let fondToken = 0;
  function applyFond(id = profil ? profil.fond : '') {
    const el = $('#game-bg'), url = fondUrl(id), root = document.documentElement.style, tok = ++fondToken;
    ['--ac', '--ac-rgb', '--ac-3'].forEach(p => root.removeProperty(p));
    if (!url) { el.classList.remove('on'); return; }
    el.style.backgroundImage = `url("${url}")`;
    el.classList.add('on');
    accentFrom(url).then(rgb => {
      if (!rgb || tok !== fondToken) return;
      const [r, g, b] = rgb, light = rgb.map(v => Math.round(v + (255 - v) * .35));
      root.setProperty('--ac', `rgb(${r} ${g} ${b})`);
      root.setProperty('--ac-rgb', `${r} ${g} ${b}`);
      root.setProperty('--ac-3', `rgb(${light.join(' ')})`);
    });
  }

  function applyTheme(id) {
    document.documentElement.dataset.theme = THEMES.some(t => t.id === id) ? id : 'ivoire';
  }

  function starsHtml(n) {
    if (n == null) return '';
    let s = '';
    for (let i = 1; i <= 5; i++) {
      if (n >= i) s += '★';
      else if (n >= i - 0.5) s += '<span class="half">★</span>';
      else s += '<span class="off">★</span>';
    }
    return `<span class="stars" aria-label="${String(n).replace('.', ',')} sur 5">${s}</span>`;
  }

  function coverHtml(g) {
    const big = g.cover && /library_600x900\.jpg$/.test(g.cover) ? ` srcset="${esc(g.cover)} 1x, ${esc(g.cover.replace(/\.jpg$/, '_2x.jpg'))} 2x"` : '';
    const img = g.cover ? `<img src="${esc(g.cover)}"${big} alt="" loading="lazy" decoding="async" draggable="false">` : '';
    return `<div class="cover${g.cover ? '' : ' broken'}"><div class="cover-empty">${esc(g.titre)}</div>${img}</div>`;
  }

  // Étoiles à toucher directement sous la jaquette (demi-étoile : moitié gauche)
  function rateHtml(g) {
    const n = g.note || 0;
    let b = '';
    for (let i = 1; i <= 5; i++) {
      const cls = n >= i ? 'on' : n >= i - .5 ? 'half' : '';
      b += `<button type="button" class="${cls}" data-rate="${esc(g.id)}" data-v="${i}" aria-label="${i} étoile${i > 1 ? 's' : ''}">★</button>`;
    }
    return `<span class="rate" role="group" aria-label="Noter ${esc(g.titre)}${n ? `, ${String(n).replace('.', ',')} sur 5` : ''}">${b}</span>`;
  }

  function card(g, withMeta = true) {
    const btn = inner => `<button type="button" class="card${g.id === flashId ? ' flash' : ''}" data-open="${esc(g.id)}" aria-label="${esc(g.titre)}">${coverHtml(g)}${inner}</button>`;
    if (!withMeta) return btn('');
    return btn(`<div class="card-t">${esc(g.titre)}</div>`)
      + `<div class="card-m"><span>${esc(g.annee || '')}</span>${g.statut === 'joue' ? rateHtml(g) : ''}<span class="card-pad" title="${esc((consoleById(consoleOf(g)) || {}).nom || '')}">${icon('pad')}</span></div>`;
  }
  // Étincelles autour de la jaquette du n°1 (positions fixes, rythmes décalés)
  const SPARKS = '<span class="sparks" aria-hidden="true">' + [[-6, 8, 0], [104, 4, .6], [-8, 46, 1.3], [106, 38, .2], [102, 78, 1.7], [-5, 88, .9], [30, -4, 1.1], [74, -5, .4], [62, 103, 1.5], [18, 102, .7], [108, 60, 2.1], [-9, 66, 1.9]]
    .map(([x, y, d], k) => `<i style="--x:${x}%;--y:${y}%;--d:${d}s;--s:${k % 3 ? .7 : 1}"></i>`).join('') + '</span>';
  const CROWN = '<svg class="crown" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 8.5 8 12l4-6 4 6 4.5-3.5L19 18H5L3.5 8.5Z"/><path d="M5 20.5h14"/></svg>';
  const delBtn = g => `<button type="button" class="del" data-del="${esc(g.id)}" aria-label="Retirer ${esc(g.titre)} de ma liste">${icon('trash')}</button>`;


  /* =====================================================================
     Façons de voir sa ludothèque : grille, mur, étagères, frise, consoles, ma collection
     ===================================================================== */
  const VUES = [['grille', 'Grille'], ['mur', 'Mur'], ['etageres', 'Étagères'], ['frise', 'Frise'], ['consoles', 'Consoles'], ['copies', 'Ma collection']];
  const MATIERES = [['bois', 'Bois'], ['metal', 'Métal'], ['neon', 'Néon']];
  const GENS = [['actuelles', 'Génération actuelle'], ['precedentes', 'Génération précédente'], ['retro', 'Rétro']];
  const lsGet = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* quota */ } };
  let vue = lsGet('gameaura.vue', 'grille'), matiere = lsGet('gameaura.etagere', 'bois');
  const tile = (g, i, extra = '') => `<li style="--i:${Math.min(i, 24)}">${extra}<button type="button" class="card" data-open="${esc(g.id)}" aria-label="${esc(g.titre)}" title="${esc(g.titre)}">${coverHtml(g)}</button></li>`;
  function vuesBar() {
    return `<div class="vues-bar"><div class="vues" role="tablist" aria-label="Affichage">${VUES.map(([id, nom]) => `<button type="button" role="tab" class="vue-b" data-vue="${id}" aria-selected="${vue === id}">${nom}</button>`).join('')}</div>
      ${vue === 'etageres' ? `<div class="vues mat" role="radiogroup" aria-label="Étagères">${MATIERES.map(([id, nom]) => `<button type="button" role="radio" class="vue-b" data-matiere="${id}" aria-checked="${matiere === id}">${nom}</button>`).join('')}</div>` : ''}</div>`;
  }
  function libraryHtml(list) {
    const L = sorted(list);
    if (vue === 'mur') return `<ul class="mur">${L.map((g, i) => tile(g, i)).join('')}</ul>`;
    if (vue === 'etageres') {
      const by = {};
      L.forEach(g => { (by[consoleOf(g)] = by[consoleOf(g)] || []).push(g); });
      return `<div class="etageres mat-${matiere}">${Object.entries(by).sort((a, b) => b[1].length - a[1].length).map(([cid, gs]) => {
        const c = consoleById(cid);
        return `<section class="etagere"><h3>${c ? `<img src="${esc(c.img)}" alt="">${esc(c.nom)}` : 'Autre'}<span>${gs.length}</span></h3><ul class="shelf">${gs.map((g, i) => tile(g, i)).join('')}</ul></section>`;
      }).join('')}</div>`;
    }
    if (vue === 'frise') {
      const by = {};
      list.forEach(g => { const y = g.annee || 0; (by[y] = by[y] || []).push(g); });
      const years = Object.keys(by).map(Number).sort((a, b) => (a || 9999) - (b || 9999));
      let k = 0;
      return `<ol class="frise">${years.map(y => `<li class="an"><span class="an-y">${y || 'Année inconnue'}</span><ul class="an-g">${by[y].map(g => tile(g, k++)).join('')}</ul></li>`).join('')}</ol>`;
    }
    if (vue === 'consoles') {
      return GENS.map(([gen, nom]) => {
        const cs = CONSOLES.filter(c => c.gen === gen).map(c => ({ c, gs: L.filter(g => consoleOf(g) === c.id) })).filter(x => x.gs.length);
        if (!cs.length) return '';
        return `<section class="gen"><h2 class="gen-t">${nom}</h2>${cs.map(({ c, gs }) => `<div class="gen-c"><div class="gen-cons"><img src="${esc(c.img)}" alt=""><b>${esc(c.nom)}</b><span>${gs.length} jeu${gs.length > 1 ? 'x' : ''}</span></div><ul class="gen-row">${gs.map((g, i) => tile(g, i)).join('')}</ul></div>`).join('')}</section>`;
      }).join('');
    }
    if (vue === 'copies') {
      const col = L.filter(g => g.collector), phy = L.filter(g => !g.collector && g.format === 'physique'), num_ = L.filter(g => !g.collector && g.format === 'numerique'), none = L.filter(g => !g.collector && !g.format);
      const sec = (cls, titre, sous, gs, badge) => gs.length ? `<section class="copie ${cls}"><h2 class="gen-t">${titre}<span>${gs.length}</span></h2>${sous ? `<p class="pf-src">${sous}</p>` : ''}<ul class="mur copie-g">${gs.map((g, i) => tile(g, i, badge ? badge(g) : '')).join('')}</ul></section>` : '';
      return sec('c-col', 'Éditions collector', '', col, g => `<span class="col-badge">${esc(g.edition || 'Collector')}</span>`)
        + sec('c-phy', 'Physique', '', phy, g => g.edition ? `<span class="ed-badge">${esc(g.edition)}</span>` : '')
        + sec('c-num', 'Numérique', '', num_, g => g.edition ? `<span class="ed-badge">${esc(g.edition)}</span>` : '')
        + sec('c-none', 'Format pas encore indiqué', 'Ouvre un jeu, « Fiche complète », puis « Ma copie » pour dire si tu l’as en boîte, en numérique ou en collector.', none);
    }
    return `<ul class="grid">${L.map((g, i) => `<li style="--i:${Math.min(i, 14)}">${delBtn(g)}${card(g)}</li>`).join('')}</ul>`;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-vue]');
    if (b) { vue = b.dataset.vue; lsSet('gameaura.vue', vue); play('select'); animateNext = true; render(); return; }
    const m = e.target.closest('[data-matiere]');
    if (m) { matiere = m.dataset.matiere; lsSet('gameaura.etagere', matiere); play('tick'); render(); }
  });

  function sorted(list) {
    const k = $('#sort').value;
    const a = [...list];
    if (k === 'note') a.sort((x, y) => (y.note ?? -1) - (x.note ?? -1));
    else if (k === 'titre') a.sort((x, y) => x.titre.localeCompare(y.titre, 'fr'));
    else if (k === 'annee') a.sort((x, y) => (y.annee || 0) - (x.annee || 0));
    else a.sort((x, y) => y.ajout - x.ajout);
    return a;
  }

  const visible = g => !filtre || consoleOf(g) === filtre;
  const topIds = () => db.top.filter(id => { const g = byId(id); return g && visible(g); });

  // Consoles affichées : celles du profil, plus celles qui ont déjà des jeux
  function shownConsoles() {
    const ids = new Set(profil ? profil.consoles : []);
    db.games.forEach(g => ids.add(consoleOf(g)));
    return CONSOLES.filter(c => ids.has(c.id));
  }

  const icon = (id, cls = 'ico') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const emptyHtml = msg => `<div class="empty"><p>${msg}</p></div>`;

  function renderConsolebar() {
    const list = shownConsoles();
    const bar = $('#consolebar');
    if (filtre && !list.some(c => c.id === filtre)) filtre = null;
    if (list.length < 2) { bar.innerHTML = ''; bar.hidden = true; return; }
    bar.hidden = false;
    const count = id => view === 'decouvrir' ? deck(id || null).length : db.games.filter(g => !id || consoleOf(g) === id).length;
    bar.innerHTML = `<button type="button" class="cchip cchip-all" data-filtre="" aria-pressed="${!filtre}">Toutes <span class="n">${count(null)}</span></button>`
      + list.map(c => `<button type="button" class="cchip" data-filtre="${c.id}" aria-pressed="${filtre === c.id}" aria-label="${esc(c.nom)}, ${count(c.id)} jeux">
        <span class="cchip-img"><img src="${esc(c.img)}" alt="" draggable="false"></span>${esc(c.nom)} <span class="n">${count(c.id)}</span></button>`).join('');
  }

  // Compteurs du menu et des puces de console : recalculés après chaque action, pas seulement au changement de page

  /* Petite visite : trois bulles, une seule fois */
  function maybeTour() {
    if (!profil || profil.tour || view !== 'top' || !db.games.some(g => g.statut === 'joue') || $('.tour') || !onb.hidden) return;
    const mobile = matchMedia('(max-width: 760px)').matches;
    const steps = mobile
      ? [['.bottombar a[data-view="top"]', 'Ton top 10', 'Glisse les jaquettes pour changer l’ordre, ou fais des duels pour le ranger tout seul.'],
         ['#more-btn', 'Tout le reste est ici', 'Trophées, défis du mois, collections, ton année et l’import de tes jeux Steam, Xbox ou PlayStation.']]
      : [['.side-nav a[data-view="top"]', 'Ton top 10', 'Glisse les jaquettes pour changer l’ordre, ou fais des duels pour le ranger tout seul.'],
         ['.side-me', 'Ton niveau', 'Les trophées se débloquent tout seuls et font monter ton niveau. Les niveaux donnent des cadres d’avatar.'],
         ['.side-nav a[data-view="cartes"]', 'Tes cartes', 'Une capsule gratuite par jour, et d’autres en jouant. Collectionne les personnages de tes séries préférées.'],
         ['.side-more', 'Tout le reste', 'Trophées, défis du mois, critiques, ton année et l’import de tes jeux Steam, Xbox ou PlayStation.']];
    let i = 0;
    const ov = document.createElement('div');
    ov.className = 'tour';
    document.body.appendChild(ov);
    const end = () => { ov.remove(); profil.tour = 1; persistProfil(); };
    const show = () => {
      const [sel, titre, texte] = steps[i], el = $(sel);
      const r = el && el.getBoundingClientRect();
      if (!el || !r.width) { if (++i < steps.length) return show(); return end(); }
      const below = r.top < innerHeight / 2;
      const x = Math.min(Math.max(16, r.left), innerWidth - 336);
      ov.innerHTML = `<div class="tour-ring" style="left:${r.left - 6}px;top:${r.top - 6}px;width:${r.width + 12}px;height:${r.height + 12}px"></div>
        <div class="tour-tip" role="dialog" aria-live="polite" style="left:${x}px;${below ? `top:${r.bottom + 14}px` : `bottom:${innerHeight - r.top + 14}px`}">
          <small>${i + 1} / ${steps.length}</small><b>${titre}</b><p>${texte}</p>
          <div><button type="button" class="btn btn-ghost" data-tour="fin">Passer</button><button type="button" class="btn btn-main" data-tour="suite">${i < steps.length - 1 ? 'Suivant' : 'Compris'}</button></div></div>`;
      ov.querySelector('[data-tour="suite"]').focus({ preventScroll: true });
    };
    ov.addEventListener('click', e => {
      const b = e.target.closest('[data-tour]');
      if (!b) return;
      play('tick');
      if (b.dataset.tour === 'fin' || ++i >= steps.length) return end();
      show();
    });
    show();
  }

  // Niveau et progression jusqu'au suivant, à côté de l'avatar en haut à droite
  function paintLevel() {
    if (!profil) return;
    const pts = pointsOf(profil.trophees || {}), lv = levelOf(pts), lo = NIVEAUX[lv - 1], hi = NIVEAUX[lv];
    const pct = hi == null ? 100 : Math.round((pts - lo) / (hi - lo) * 100);
    document.querySelectorAll('[data-lv]').forEach(el => { el.textContent = `Niv. ${lv}`; });
    document.querySelectorAll('[data-lv-n]').forEach(el => { el.textContent = lv; });
    document.querySelectorAll('[data-lv-bar]').forEach(el => { el.style.width = pct + '%'; });
    const btn = $('#me-btn');
    if (btn) { btn.style.setProperty('--lvp', pct); btn.title = hi == null ? `Niveau ${lv} (maximum)` : `Niveau ${lv} · encore ${hi - pts} points pour le niveau ${lv + 1}`; }
  }

  // Menu de gauche : « Plus » déplie les rubriques secondaires
  const sideMore = $('.side-more'), sideMoreList = $('#side-more-list');
  let sideMoreVue = null;
  function setSideMore(open) {
    if (!sideMore) return;
    sideMore.setAttribute('aria-expanded', open);
    sideMoreList.hidden = !open;
  }
  if (sideMore) sideMore.addEventListener('click', () => { setSideMore(sideMoreList.hidden); play('tick'); });

  function refreshCounts() {
    const all = db.games.filter(visible), played = all.filter(g => g.statut === 'joue');
    const counts = { trophees: `${Object.keys((profil && profil.trophees) || {}).length}/${TROPHEES.length}`, top: topIds().length, joues: played.length, 'a-jouer': all.filter(g => g.statut === 'a-jouer').length, critiques: played.filter(g => g.critique && g.critique.trim()).length, collections: (db.collections || []).length || '' };
    document.querySelectorAll('[data-count]').forEach(el => { el.textContent = counts[el.dataset.count] ?? ''; });
    // Journal, Ton année et Défis apparaissent quand on a joué assez de jeux pour qu'ils aient du sens
    document.querySelectorAll('[data-min]').forEach(el => { el.hidden = played.length < +el.dataset.min && view !== el.getAttribute('href').slice(1); });
    renderConsolebar();
    updateCounts();
    paintLevel();
  }

  let animateNext = true; // apparition progressive au changement de vue ou de filtre

  function render() {
    db.top = db.top.filter(id => byId(id)).slice(0, TOP_MAX);
    if (profil && profil.fond === 'top1' && $('#game-bg').dataset.top !== (db.top[0] || '')) { $('#game-bg').dataset.top = db.top[0] || ''; applyFond(); }
    const all = db.games.filter(visible);
    const played = all.filter(g => g.statut === 'joue');
    const wish = all.filter(g => g.statut === 'a-jouer');
    const withReview = played.filter(g => g.critique && g.critique.trim());
    const top = topIds();

    const tab = ['top', 'joues', 'a-jouer', 'critiques'].includes(view) ? 'bibli' : view === 'collection' ? 'collections' : view;
    document.querySelectorAll('.tabs a').forEach(a => { if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.querySelectorAll('.side-nav a, .bottombar a').forEach(a => {
      if (a.dataset.view === (view === 'collection' ? 'collections' : view)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (sideMoreList && sideMoreVue !== view) { sideMoreVue = view; setSideMore(!!sideMoreList.querySelector('[aria-current]')); }
    const cons = filtre && consoleById(filtre);
    $('#view-title').textContent = VIEWS[view];
    document.title = `${VIEWS[view]} · GameAURA`;
    $('#sort-wrap').hidden = !(view === 'joues' || view === 'a-jouer');
    $('#add-cta').hidden = view === 'critiques';
    $('#add-cta-t').textContent = view === 'a-jouer' ? 'Ajouter un jeu à jouer' : view === 'top' ? 'Ajouter un jeu au top' : 'Ajouter un jeu joué';

    refreshCounts();
    refreshCapsBadge();
    const SPECIAL = { decouvrir: renderSwipe, profil: renderProfil, journal: renderJournal, wrapped: renderWrapped, collections: renderCollections, collection: renderCollection, partage: renderShared, trophees: renderTrophees, cartes: renderCartes, amis: renderAmis, compte: renderCompte, u: renderProfilPublic, jeu: renderJeu, confidentialite: renderConfidentialite, conditions: renderConditions, defis: renderDefis, connexions: renderConnexions };
    $('#hero').hidden = !!SPECIAL[view];
    $('#consolebar').hidden = $('#consolebar').hidden || (SPECIAL[view] && view !== 'decouvrir');
    $('#reco-btn').hidden = view !== 'a-jouer';
    $('#duel-btn').hidden = view !== 'top' || !played.some(g => !db.top.includes(g.id));
    $('#share-top-btn').hidden = view !== 'top' || db.top.length < 3;
    verifierTopComplet();
    if (SPECIAL[view]) {
      const vv = $('#view');
      if (view === 'collection') { const c = colById(colId); document.title = `${c ? c.titre : 'Collection'} · GameAURA`; }
      SPECIAL[view](vv);
      vv.classList.toggle('enter', animateNext && !reduceMotion.matches);
      if (window.GAMotion) GAMotion.vue(vv, view, animateNext);
      flashId = null; animateNext = false;
      if (quickId) { const c = coverOf(quickId); if (c) c.style.visibility = 'hidden'; }
      return;
    }

    const lead = {
      top: byId(top[0]),
      joues: [...played].sort((x, y) => y.ajout - x.ajout)[0],
      'a-jouer': [...wish].sort((x, y) => y.ajout - x.ajout)[0],
      critiques: [...withReview].sort((x, y) => y.ajout - x.ajout)[0]
    }[view];
    setBackdrop(heroOf(lead));
    const kick = { top: 'N°1', joues: 'Dernier ajout', 'a-jouer': 'Prochain sur la liste', critiques: 'Dernière critique' }[view];
    $('#kicker').innerHTML = lead ? `${kick} <b>${esc(lead.titre)}</b>` : (cons ? esc(cons.nom) : '');

    const n = (x, one, many) => `${x} ${x > 1 ? many : one}`;
    const where = cons ? ` sur ${cons.nom}` : '';
    const stats = {
      top: top.length ? `${top.length} sur ${TOP_MAX}${where}.` + (top.length > 1 ? ' Glisse une jaquette pour changer l’ordre.' : '') : `Ton top 10 est vide pour l’instant${where}.`,
      joues: n(played.length, 'jeu joué', 'jeux joués') + where + '.',
      'a-jouer': n(wish.length, 'jeu', 'jeux') + ' à jouer' + where + '.',
      critiques: n(withReview.length, 'critique', 'critiques') + where + '.'
    };
    $('#stats').textContent = stats[view];

    const v = $('#view');
    if (view === 'top') {
      const rest = sorted(played.filter(g => !db.top.includes(g.id)));
      v.innerHTML = (top.length
        ? `<ol class="rank">${top.map((id, i) => {
            const g = byId(id);
            return `<li data-id="${esc(id)}" style="--i:${i}">
              ${card(g)}
              <div class="rank-n" aria-hidden="true">${i + 1}</div>
              ${i === 0 && !filtre ? SPARKS + CROWN : ''}
              <button type="button" class="rm" data-rm aria-label="Retirer ${esc(g.titre)} du top">${icon('x')}</button>
            </li>`;
          }).join('')}</ol>`
        : (played.length ? `<div class="welcome top-start"><h2>Choisis ton n°1</h2><p>Tu as ${played.length} jeu${played.length > 1 ? 'x' : ''} joué${played.length > 1 ? 's' : ''}${where}. Le plus simple : quelques duels « lequel tu préfères ? », et ton top se range tout seul. Tu peux aussi toucher une jaquette juste en dessous.</p><button type="button" class="btn btn-main btn-lg" data-duels>${icon('swords')}Classer par duels</button></div>`
          : `<div class="welcome"><h2>Ton top 10 commence ici</h2><p>Dis d’abord à quels jeux tu as joué : un glissé à droite pour oui, à gauche pour non.</p><a class="btn btn-main btn-lg" href="#decouvrir">Découvrir des jeux</a><p class="welcome-alt">ou tape le nom d’un jeu au-dessus</p></div>`))
        + (!played.length ? '' : `<section class="tray" aria-labelledby="tray-t">
            <div class="tray-head">
              <h2 id="tray-t">À ajouter au top</h2>
              <p>${topFull() ? `Ton top est complet (${TOP_MAX}/${TOP_MAX}). Retire un jeu pour en ajouter un autre.` : rest.length ? 'Touche une jaquette pour la placer en dernier.' : ''}</p>
              ${rest.length > 5 ? `<div class="tray-nav"><button type="button" class="icon-btn" data-tray="-1" aria-label="Défiler vers la gauche">${icon('left')}</button><button type="button" class="icon-btn" data-tray="1" aria-label="Défiler vers la droite">${icon('right')}</button></div>` : ''}
            </div>
            ${rest.length || top.length ? `<ul class="tray-row">${rest.map((g, i) =>
              `<li style="--i:${i}"><button type="button" class="pick" data-pick="${esc(g.id)}" aria-label="Ajouter ${esc(g.titre)} au top">${coverHtml(g)}<span class="pick-plus-b" aria-hidden="true">${icon('plus')}Top</span><span class="pick-t">${esc(g.titre)}</span><span class="pick-m">${starsHtml(g.note)}</span></button></li>`).join('')}
              <li style="--i:${rest.length}"><button type="button" class="pick pick-add" data-focus-add>${icon('plus')}<span>Ajouter un jeu</span></button></li></ul>` : ''}
            ${!rest.length && top.length ? `<p class="tray-empty-t sr">Tous tes jeux joués sont déjà dans le top.</p>` : ''}
          </section>`);
    } else if (view === 'joues' || view === 'a-jouer') {
      const list = view === 'joues' ? played : wish;
      v.innerHTML = list.length
        ? vuesBar() + `<div class="lib lib-${vue}">${libraryHtml(list)}</div>`
        : emptyHtml(`Rien ici pour l’instant${where}. <a href="#decouvrir">Découvre des jeux</a> ou tape un nom au-dessus.`);
    } else {
      const list = [...withReview].sort((x, y) => y.ajout - x.ajout);
      v.innerHTML = list.length
        ? `<ul class="reviews">${list.map((g, i) => `<li class="review" style="--i:${Math.min(i, 8)}">
            ${card(g, false)}
            <div>
              <h3>${esc(g.titre)}<span class="yr">${esc(g.annee || '')}</span></h3>
              <div class="meta">${starsHtml(g.note)}<span>${new Date(g.ajout).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}</span></div>
              <p>${esc(g.critique)}</p>
            </div>
          </li>`).join('')}</ul>`
        : emptyHtml(`Aucune critique${where}. Touche un jeu joué pour en écrire une.`);
    }
    v.classList.toggle('enter', animateNext && !reduceMotion.matches);
    if (window.GAMotion) GAMotion.vue(v, view, animateNext);
    animateNext = false;
    flashId = null;
    if (view === 'top') setTimeout(maybeTour, 900);
    if (celebrate) { const id = celebrate; celebrate = null; if (view === 'top') requestAnimationFrame(() => celebrateRank(id)); }
    if (quickId) { const c = coverOf(quickId); if (c) c.style.visibility = 'hidden'; }
  }

  function setBackdrop(url) {
    const img = $('#backdrop');
    if (!url) { img.classList.remove('on'); img.removeAttribute('src'); return; }
    if (img.getAttribute('src') === url) return;
    img.classList.remove('on');
    img.classList.toggle('soft', !/library_hero/.test(url));
    img.onload = () => img.classList.add('on');
    img.src = url;
  }

  // Jaquettes : fondu à l'arrivée, titre à la place si l'image ne charge pas
  function fitCover(img) {
    const c = img.parentElement;
    if (!c || !c.classList.contains('cover') || !img.naturalWidth) return;
    c.classList.add('ld');
    const off = Math.abs(img.naturalWidth / img.naturalHeight - 2 / 3) > .06;
    c.classList.toggle('fit', off);
    if (off) c.style.setProperty('--bgimg', `url("${img.currentSrc || img.src}")`);
  }
  document.addEventListener('load', e => { if (e.target.tagName === 'IMG') fitCover(e.target); }, true);
  document.addEventListener('error', e => {
    const t = e.target;
    if (t.tagName !== 'IMG') return;
    if (t.id === 'f-preview') { t.hidden = true; return; }
    if (t.id === 'backdrop' || t.id === 'f-banner') { t.removeAttribute('src'); t.classList.remove('on'); return; }
    if (t.dataset.sd) { const sd = t.dataset.sd; delete t.dataset.sd; t.src = sd; return; }
    if (t.hasAttribute('srcset')) { t.removeAttribute('srcset'); return; }
    const sm = !t.dataset.alt && (t.getAttribute('src') || '').match(/cdn\.cloudflare\.steamstatic\.com\/steam\/apps\/(\d+)\/(.+)$/);
    if (sm) { t.dataset.alt = '1'; t.src = `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${sm[1]}/${sm[2]}`; return; }
    const c = t.closest('.cover');
    if (c) c.classList.add('broken');
  }, true);
  // Images déjà en cache au moment du rendu
  function markLoaded(root) {
    root.querySelectorAll('.cover img').forEach(img => { if (img.complete && img.naturalWidth) fitCover(img); });
  }
  new MutationObserver(() => markLoaded($('#view'))).observe($('#view'), { childList: true });

  // Changement de page en douceur (View Transitions quand le navigateur sait faire)
  function smooth(update) {
    if (document.startViewTransition && !reduceMotion.matches && document.visibilityState === 'visible') {
      // Une transition interrompue (fenêtre redimensionnée, clic rapide) n'est pas une erreur
      const t = document.startViewTransition(update);
      [t.ready, t.finished, t.updateCallbackDone].forEach(p => p && p.catch(() => {}));
    }
    else update();
  }
  function route() {
    const h = location.hash.slice(1), before = view + (colId || '') + (profilVu || '') + (jeuVu || '');
    if (h.startsWith('collection/')) { view = 'collection'; colId = decodeURIComponent(h.slice(11)); }
    else if (h.startsWith('partage=')) { view = 'partage'; sharedData = h.slice(8); }
    else if (h.startsWith('u/')) { view = 'u'; profilVu = decodeURIComponent(h.slice(2)).toLowerCase(); }
    else if (h.startsWith('jeu/')) { view = 'jeu'; jeuVu = decodeURIComponent(h.slice(4)).toLowerCase(); }
    else { const hv = h.split('?')[0]; view = VIEWS[hv] && hv !== 'collection' && hv !== 'partage' && hv !== 'u' && hv !== 'jeu' ? hv : 'top'; }
    closeSugg();
    animateNext = true;
    if (before !== view + (colId || '') + (profilVu || '') + (jeuVu || '')) window.scrollTo(0, 0);
    smooth(render);
  }
  window.addEventListener('hashchange', route);
  $('#sort').addEventListener('change', () => { animateNext = true; render(); });

  $('#consolebar').addEventListener('click', e => {
    const b = e.target.closest('[data-filtre]');
    if (!b) return;
    const next = b.dataset.filtre || null;
    if (next === filtre) return;
    filtre = next;
    animateNext = true;
    smooth(render);
  });

  $('#view').addEventListener('click', e => {
    const b = e.target.closest('[data-tray]');
    if (!b) return;
    const row = $('.tray-row');
    row.scrollBy({ left: Number(b.dataset.tray) * row.clientWidth * .8, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  });

  /* ---------- Retrait rapide, avec « Annuler » ---------- */
  let toastTimer = 0;
  function toast(msg, undo) {
    let t = $('#toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status');
      document.body.appendChild(t);
    }
    t.innerHTML = `<span>${msg}</span>${undo ? '<button type="button" class="toast-undo">Annuler</button>' : ''}`;
    if (undo) t.querySelector('.toast-undo').onclick = () => { undo(); t.classList.remove('on'); };
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('on'), 5000);
  }
  /* Désintégration : la jaquette se découpe en petits morceaux qui s'envolent comme de la poussière */
  function disintegrate(cover, dir) {
    const D = dir || { x: 1, y: -1 };
    if (!cover || reduceMotion.matches) return 0;
    const r = cover.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > innerHeight) return 0;
    const img = cover.querySelector('img'), ok = img && img.naturalWidth && !cover.classList.contains('broken');
    const src = ok ? (img.currentSrc || img.src) : '';
    let bw = r.width, bh = r.height, ox = 0, oy = 0;
    if (ok) {
      const k = (cover.classList.contains('fit') ? Math.min : Math.max)(r.width / img.naturalWidth, r.height / img.naturalHeight);
      bw = img.naturalWidth * k; bh = img.naturalHeight * k; ox = (r.width - bw) / 2; oy = (r.height - bh) / 2;
    }
    const cols = r.width > 140 ? 16 : 12, rows = Math.round(cols * r.height / r.width), w = r.width / cols, h = r.height / rows;
    const frag = document.createDocumentFragment(), bg = getComputedStyle(document.documentElement).getPropertyValue('--surface');
    let longest = 0;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const d = document.createElement('i');
      d.className = 'dust';
      Object.assign(d.style, { left: r.left + x * w + 'px', top: r.top + y * h + 'px', width: Math.ceil(w) + 1 + 'px', height: Math.ceil(h) + 1 + 'px' });
      if (src) { d.style.backgroundImage = `url("${src}")`; d.style.backgroundSize = `${bw}px ${bh}px`; d.style.backgroundPosition = `${ox - x * w}px ${oy - y * h}px`; }
      else d.style.background = bg;
      frag.appendChild(d);
      const fx = D.x > 0 ? x / cols : 1 - x / cols;
      const delay = D.choc ? fx * 120 + Math.random() * 90 : (x / cols) * 380 + (1 - y / rows) * 120 + Math.random() * 160;
      const dur = 700 + Math.random() * 600;
      longest = Math.max(longest, delay + dur);
      const force = D.choc ? 1.7 : 1;
      const dx = D.x * (30 + Math.random() * 120) * force, dy = (D.choc ? (Math.random() - .65) * 160 : -(40 + Math.random() * 130)), rot = (Math.random() - .5) * 240;
      d.animate([
        { transform: 'translate(0, 0) rotate(0) scale(1)', opacity: 1 },
        { offset: .25, opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg) scale(${.2 + Math.random() * .4})`, opacity: 0 }
      ], { duration: dur, delay, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'both' }).onfinish = () => d.remove();
    }
    document.body.appendChild(frag);
    return longest;
  }


  /* Petites fenêtres maison (texte, confirmation, lien à copier) : les fenêtres natives sont bloquées par certains navigateurs */
  function ask({ titre, texte = '', valeur = null, ok = 'OK', danger = false, copie = false }) {
    return new Promise(res => {
      const ov = document.createElement('div');
      ov.className = 'ask';
      ov.innerHTML = `<div class="ask-dim"></div><form class="ask-box" role="dialog" aria-modal="true" aria-labelledby="ask-t">
        <h2 id="ask-t">${esc(titre)}</h2>${texte ? `<p>${esc(texte)}</p>` : ''}
        ${valeur != null ? `<input class="ask-in" maxlength="80" value="${esc(valeur)}"${copie ? ' readonly' : ''}>` : ''}
        <div class="ask-btns"><button type="button" class="btn btn-ghost" data-ask="non">${copie ? 'Fermer' : 'Annuler'}</button><button type="submit" class="btn ${danger ? 'btn-danger' : 'btn-main'}">${esc(ok)}</button></div></form>`;
      document.body.appendChild(ov);
      requestAnimationFrame(() => ov.classList.add('on'));
      const inp = ov.querySelector('.ask-in'), prev = document.activeElement;
      const done = v => { ov.classList.remove('on'); setTimeout(() => ov.remove(), 200); document.removeEventListener('keydown', key, true); if (prev && prev.focus) prev.focus({ preventScroll: true }); res(v); };
      const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(null); } };
      document.addEventListener('keydown', key, true);
      ov.querySelector('.ask-dim').addEventListener('click', () => done(null));
      ov.querySelector('[data-ask="non"]').addEventListener('click', () => done(null));
      ov.querySelector('form').addEventListener('submit', e => {
        e.preventDefault();
        if (copie) { inp.select(); try { document.execCommand('copy'); toast('Lien copié.'); } catch (err) { /* sélection seulement */ } return done(true); }
        done(inp ? inp.value.trim() : true);
      });
      setTimeout(() => { if (inp) { inp.focus(); inp.select(); } else ov.querySelector('[type=submit]').focus(); }, 30);
    });
  }


  /* Éclats : la jaquette percutée se brise en morceaux de verre qui partent dans le sens du choc puis retombent */
  function shatter(cover, sens) {
    const r = cover.getBoundingClientRect();
    const img = cover.querySelector('img'), ok = img && img.naturalWidth && !cover.classList.contains('broken');
    const src = ok ? (img.currentSrc || img.src) : '';
    let bw = r.width, bh = r.height, ox = 0, oy = 0;
    if (ok) {
      const k = (cover.classList.contains('fit') ? Math.min : Math.max)(r.width / img.naturalWidth, r.height / img.naturalHeight);
      bw = img.naturalWidth * k; bh = img.naturalHeight * k; ox = (r.width - bw) / 2; oy = (r.height - bh) / 2;
    }
    // grille de points légèrement décalés, chaque case coupée en deux triangles
    const C = 4, R = 6, W = r.width, H = r.height, P = [];
    for (let y = 0; y <= R; y++) { P.push([]); for (let x = 0; x <= C; x++) {
      const bord = x === 0 || y === 0 || x === C || y === R;
      P[y].push([x / C * W + (bord && (x === 0 || x === C) ? 0 : (Math.random() - .5) * W / C * .7), y / R * H + (bord && (y === 0 || y === R) ? 0 : (Math.random() - .5) * H / R * .7)]);
    } }
    const ix = sens < 0 ? W : 0, iy = H * .45;                    // point d'impact : le bord touché
    const box = document.createElement('div');
    box.className = 'shards';
    Object.assign(box.style, { left: r.left + 'px', top: r.top + 'px', width: W + 'px', height: H + 'px' });
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--surface');
    for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
      const a = P[y][x], b = P[y][x + 1], c = P[y + 1][x + 1], d = P[y + 1][x];
      const tris = (x + y) % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
      tris.forEach(t => {
        const el = document.createElement('i');
        el.className = 'shard';
        el.style.clipPath = `polygon(${t.map(([px, py]) => `${px.toFixed(1)}px ${py.toFixed(1)}px`).join(',')})`;
        if (src) { el.style.backgroundImage = `url("${src}")`; el.style.backgroundSize = `${bw}px ${bh}px`; el.style.backgroundPosition = `${ox}px ${oy}px`; }
        else el.style.background = bg;
        const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3;
        el.style.transformOrigin = `${cx}px ${cy}px`;
        box.appendChild(el);
        // éjection : à l'opposé du point d'impact, plus forte près de lui
        let vx = cx - ix, vy = cy - iy; const dist = Math.hypot(vx, vy) || 1; vx /= dist; vy /= dist;
        const proche = 1 - Math.min(1, Math.abs(cx - ix) / W);
        const v = 140 + proche * 220 + Math.random() * 120;
        const tx = vx * v + sens * 60, ty = vy * v * .6 - 60 - Math.random() * 60;
        const rot = (Math.random() - .5) * 540, delay = (1 - proche) * 70 + Math.random() * 40;
        const chute = 260 + Math.random() * 220;
        el.animate([
          { transform: 'translate(0, 0) rotate(0) scale(1)', opacity: 1, filter: 'brightness(1.6)' },
          { offset: .08, filter: 'brightness(1)' },
          { offset: .45, transform: `translate(${tx * .75}px, ${ty * .75}px) rotate(${rot * .55}deg) scale(.95)`, opacity: 1 },
          { transform: `translate(${tx}px, ${ty + chute}px) rotate(${rot}deg) scale(.7)`, opacity: 0 }
        ], { duration: 900 + Math.random() * 350, delay, easing: 'cubic-bezier(.2,.6,.5,1)', fill: 'both' });
      });
    }
    // éclair blanc et étincelles au point d'impact
    const flash = document.createElement('i');
    flash.className = 'shard-flash';
    Object.assign(flash.style, { left: ix + 'px', top: iy + 'px' });
    box.appendChild(flash);
    flash.animate([{ transform: 'translate(-50%, -50%) scale(.2)', opacity: .95 }, { transform: 'translate(-50%, -50%) scale(1.6)', opacity: 0 }], { duration: 320, easing: 'ease-out', fill: 'forwards' });
    for (let k = 0; k < 14; k++) {
      const sp = document.createElement('i');
      sp.className = 'spark-p';
      const ang = (sens > 0 ? 0 : Math.PI) + (Math.random() - .5) * 2.2, d = 50 + Math.random() * 120, sz = 4 + Math.random() * 7;
      Object.assign(sp.style, { position: 'absolute', left: ix + 'px', top: iy + 'px', width: sz + 'px', height: sz + 'px' });
      box.appendChild(sp);
      sp.animate([{ transform: 'translate(-50%, -50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(ang) * d}px), calc(-50% + ${Math.sin(ang) * d + 30}px)) scale(.3)`, opacity: 0 }], { duration: 450 + Math.random() * 300, easing: 'cubic-bezier(.15,.7,.3,1)', fill: 'forwards' });
    }
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 1600);
    play('glass', 9);
  }

  /* Retrait : la carte qui va prendre la place recule, fonce et pulvérise l'autre au contact.
     S'il n'y a pas de carte après, la jaquette part simplement en poussière. Renvoie false si rien n'est à l'écran. */
  function smash(li, cover, done) {
    if (!li || !cover || cover.dataset.dusting) return false;
    const r = cover.getBoundingClientRect();
    if (reduceMotion.matches || !r.width || r.bottom < 0 || r.top > innerHeight) return false;
    cover.dataset.dusting = '1';
    li.style.pointerEvents = 'none';
    const next = li.nextElementSibling && li.nextElementSibling.tagName === 'LI' && li.nextElementSibling.querySelector('.cover') ? li.nextElementSibling : null;
    const nr = next && next.getBoundingClientRect();
    if (!next || nr.bottom < 0 || nr.top > innerHeight) {
      play('no');
      disintegrate(cover);
      li.style.transition = 'opacity .25s'; li.style.opacity = '0';
      setTimeout(done, 380);
      return true;
    }
    const a = li.getBoundingClientRect();
    const dx = a.left - nr.left, dy = a.top - nr.top, sens = dx < 0 ? -1 : 1, T = 560;
    next.style.position = 'relative'; next.style.zIndex = '6';
    next.animate([
      { transform: 'none', easing: 'cubic-bezier(.2,.8,.3,1)' },
      { offset: .3, transform: `translate(${-sens * 18}px, -12px) rotate(${-sens * 6}deg) scale(1.06)`, easing: 'cubic-bezier(.7,0,.9,.5)' },
      { offset: .78, transform: `translate(${dx * 1.04}px, ${dy * 1.04}px) rotate(${sens * 5}deg) scale(1.04)`, easing: 'ease-out' },
      { offset: .9, transform: `translate(${dx * .98}px, ${dy * .98}px) rotate(${sens * -1.5}deg)`, easing: 'ease-in-out' },
      { transform: `translate(${dx}px, ${dy}px)` }
    ], { duration: T, fill: 'forwards' });
    play('whoosh' in sfx ? 'whoosh' : 'tick');
    setTimeout(() => {
      // contact : la carte retirée éclate dans le sens du choc, petite secousse
      shatter(cover, sens);
      li.style.transition = 'opacity .05s'; li.style.opacity = '0';
      const v = $('#view');
      if (v) v.animate([{ transform: 'none' }, { transform: `translate(${sens * 4}px, 2px)` }, { transform: `translate(${-sens * 3}px, -1px)` }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
    }, T * .78);
    setTimeout(() => { done(); next.style.zIndex = ''; }, T + 40);
    return true;
  }

  function removeGame(id) {
    const gi = db.games.findIndex(g => g.id === id);
    if (gi < 0) return;
    const el = document.querySelector(`#view [data-open="${CSS.escape(id)}"] .cover`);
    if (el && smash(el.closest('li'), el, () => doRemove(id))) return;
    play('no');
    doRemove(id);
  }
  /* Après un retrait : les cartes suivantes glissent vers la place libérée (au lieu de sauter) */
  function flipRender(change) {
    const key = el => el.dataset.open || el.dataset.pick;
    const box = el => el.closest('li') || el;
    const before = new Map();
    document.querySelectorAll('#view [data-open], #view [data-pick]').forEach(el => before.set(key(el), box(el).getBoundingClientRect()));
    change();
    if (reduceMotion.matches) return;
    // pas d'animation d'entrée rejouée sur des cartes déjà là
    document.querySelectorAll('#view li').forEach(li => li.getAnimations().forEach(a => { if (a.animationName) a.finish(); }));
    document.querySelectorAll('#view [data-open], #view [data-pick]').forEach((el, k) => {
      const li = box(el), b = before.get(key(el)), a = li.getBoundingClientRect();
      if (!b) { li.animate([{ opacity: 0, transform: 'scale(.85)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 120, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }); return; }
      const dx = b.left - a.left, dy = b.top - a.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      li.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 520, delay: Math.min(k, 12) * 18, easing: 'cubic-bezier(.25,.9,.25,1)', fill: 'backwards' });
    });
  }

  function doRemove(id) {
    const gi = db.games.findIndex(g => g.id === id);
    if (gi < 0) return;
    const g = db.games[gi], ti = db.top.indexOf(id);
    flipRender(() => {
      db.games.splice(gi, 1);
      if (ti >= 0) db.top.splice(ti, 1);
      save(); render();
    });
    toast(`« ${esc(g.titre)} » retiré de ta liste`, () => {
      db.games.splice(Math.min(gi, db.games.length), 0, g);
      if (ti >= 0) db.top.splice(Math.min(ti, db.top.length), 0, id);
      save(); render();
    });
  }

  /* ---------- Relief 3D des jaquettes ---------- */
  const TILT = 10; // degrés au maximum
  let tiltEl = null, tiltRaf = 0, tiltPos = null;
  function tiltAt(cover, x, y, press) {
    const r = cover.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (x - r.left) / r.width)), py = Math.min(1, Math.max(0, (y - r.top) / r.height));
    cover.style.setProperty('--ry', `${(px - .5) * TILT * 2}deg`);
    cover.style.setProperty('--rx', `${(.5 - py) * TILT * 2}deg`);
    cover.style.setProperty('--mx', `${px * 100}%`);
    cover.style.setProperty('--my', `${py * 100}%`);
    cover.style.setProperty('--glare', '1');
    if (press) cover.style.setProperty('--sc', '.97');
  }
  function untilt(cover) {
    if (!cover) return;
    cover.classList.remove('tilting');
    ['--rx', '--ry', '--mx', '--my', '--glare', '--sc'].forEach(p => cover.style.removeProperty(p));
  }
  const tiltTarget = t => {
    const sc = t && t.closest && t.closest('.sheet-cover');
    if (sc) return sc;
    const c = t && t.closest && t.closest('.card, .pick');
    return c && !c.classList.contains('pick-add') ? c.querySelector('.cover') : null;
  };
  // Souris : la jaquette suit le pointeur
  document.addEventListener('pointermove', e => {
    if (reduceMotion.matches || document.body.classList.contains('dragging')) return;
    if (e.pointerType === 'mouse') {
      const cover = tiltTarget(e.target);
      if (cover !== tiltEl) { untilt(tiltEl); tiltEl = cover; }
    }
    if (!tiltEl) return;
    tiltEl.classList.add('tilting');
    tiltPos = [e.clientX, e.clientY];
    if (!tiltRaf) tiltRaf = requestAnimationFrame(() => {
      tiltRaf = 0;
      if (tiltEl && tiltPos) tiltAt(tiltEl, tiltPos[0], tiltPos[1], tiltEl.dataset.press);
    });
  }, { passive: true });
  // Doigt : la jaquette s'enfonce légèrement vers le point touché
  document.addEventListener('pointerdown', e => {
    if (reduceMotion.matches || e.pointerType === 'mouse') return;
    const cover = tiltTarget(e.target);
    if (!cover) return;
    untilt(tiltEl);
    tiltEl = cover;
    cover.dataset.press = '1';
    cover.classList.add('tilting');
    tiltAt(cover, e.clientX, e.clientY, true);
  }, { passive: true });
  const release = e => {
    if (e.pointerType === 'mouse' || !tiltEl) return;
    delete tiltEl.dataset.press;
    untilt(tiltEl);
    tiltEl = null;
  };
  document.addEventListener('pointerup', release, { passive: true });
  document.addEventListener('pointercancel', release, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => { untilt(tiltEl); tiltEl = null; });

  /* ---------- Ajout rapide ---------- */
  const q = $('#q'), sugg = $('#sugg');
  let options = [], active = 0;

  function findGame(title, cover) {
    const t = norm(title);
    return db.games.find(g => (cover && g.cover === cover) || norm(g.titre) === t);
  }

  // Abréviations courantes des joueurs
  const ALIAS = { gta: 'grand theft auto', ff: 'final fantasy', cod: 'call of duty', rdr: 'red dead redemption', botw: 'breath of the wild', totk: 'tears of the kingdom',
    mk: 'mario kart', lol: 'league of legends', ac: 'assassin s creed', re: 'resident evil', gow: 'god of war', tlou: 'the last of us', acnh: 'animal crossing new horizons',
    nfs: 'need for speed', mgs: 'metal gear solid', hl: 'half life', cs: 'counter strike', csgo: 'counter strike', dmc: 'devil may cry', ssbu: 'smash bros ultimate',
    smash: 'smash bros', pkmn: 'pokemon', bg3: 'baldur s gate 3', ow: 'overwatch', wow: 'world of warcraft', mc: 'minecraft',
    ds3: 'dark souls iii', er: 'elden ring', hk: 'hollow knight', p5: 'persona 5', kh: 'kingdom hearts', dk: 'donkey kong', sm64: 'super mario 64', oot: 'ocarina of time' };
  const ROMAIN = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv', 'xvi'];
  const ecart = (a, b) => {   // distance d'édition (fautes de frappe)
    if (Math.abs(a.length - b.length) > 2) return 3;
    let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const c = [i];
      for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      p = c;
    }
    return p[b.length];
  };
  function motsRecherche(text) {
    // « ff7 » devient « ff 7 », puis les abréviations sont développées
    const brut = norm(text).replace(/([a-z])(\d)/g, '$1 $2').split(' ').filter(Boolean);
    return brut.flatMap(w => (ALIAS[w] && brut.length <= 3 ? ALIAS[w].split(' ') : [w]));
  }
  function correspond(words, name) {
    const n = norm(name), toks = n.split(' ');
    return words.every(w => {
      if (n.includes(w)) return true;
      const num = /^\d+$/.test(w) ? ROMAIN[+w] : ROMAIN.indexOf(w) > 0 ? String(ROMAIN.indexOf(w)) : null;
      if (num && toks.includes(num)) return true;
      if (w.length >= 4) return toks.some(t => t.length >= 3 && ecart(w, t) <= (w.length >= 8 ? 2 : 1));
      return false;
    });
  }
  function search(text) {
    const words = motsRecherche(text);
    if (!words.length) return [];
    const hit = name => correspond(words, name);
    const score = name => { const n = norm(name); const s = words.join(' '); return n === s ? 0 : n.startsWith(s) ? 1 : n.includes(s) ? 2 : 3; };
    const mine = db.games.filter(g => hit(g.titre)).map(g => ({ titre: g.titre, cover: g.cover, mine: g }));
    const seenT = new Set(mine.map(m => norm(m.titre)));
    const dec = [];
    const decCons = {};   // consoles où chaque jeu de Découvrir existe
    Object.entries(window.DECOUVERTE || {}).forEach(([c, l]) => l.forEach(([titre]) => { (decCons[norm(titre)] = decCons[norm(titre)] || []).push(c); }));
    Object.values(window.DECOUVERTE || {}).forEach(l => l.forEach(([titre, annee, cover]) => {
      const k = norm(titre);
      if (!seenT.has(k) && hit(titre)) { seenT.add(k); dec.push({ titre, annee, cons: decCons[k], cover: cover.startsWith('steam:') ? steam(cover.slice(6)) : cover }); }
    }));
    const cat = [...dec, ...CAT.filter(([name]) => hit(name) && !seenT.has(norm(name)))
      .map(([name, app, annee]) => ({ titre: name, annee: annee || null, cover: steam(app) }))]
      .filter(o => !mine.some(m => m.mine.cover === o.cover));
    const all = [...mine, ...cat].sort((a, b) => score(a.titre) - score(b.titre)).slice(0, 6);
    const exact = all.some(o => norm(o.titre) === norm(text));
    if (!exact) all.push({ titre: text.trim(), cover: '', free: true });
    return all;
  }

  function statusLabel(g) {
    if (view === 'top') return db.top.includes(g.id) ? 'déjà dans le top' : 'dans tes jeux';
    return g.statut === 'joue' ? 'déjà dans Joués' : 'déjà dans À jouer';
  }

  // Champ vide : jeux populaires sur tes consoles, que tu n'as pas encore
  let addCons = null;   // plateforme choisie dans la fenêtre « Ajouter un jeu »
  function ideas() {
    const D = window.DECOUVERTE || {};
    const have = new Set(db.games.map(g => norm(g.titre)));
    const cons = addCons ? [addCons].filter(c => D[c]) : (profil && profil.consoles.length ? profil.consoles : Object.keys(D)).filter(c => D[c]);
    const lists = cons.map(c => D[c].filter(([t]) => !have.has(norm(t))));
    const max = addm ? 18 : 9;
    const out = [], seen = new Set();
    for (let k = 0; out.length < max && lists.some(l => l.length > k); k++) {
      lists.forEach(l => {
        const e = l[k];
        if (!e || out.length >= max || seen.has(norm(e[0]))) return;
        seen.add(norm(e[0]));
        out.push({ titre: e[0], annee: e[1], cover: e[2].startsWith('steam:') ? steam(e[2].slice(6)) : e[2] });
      });
    }
    return out;
  }

  // Jeux introuvables dans nos listes : on cherche les articles Wikipédia de jeux vidéo (jaquette comprise)
  let webJeton = 0, webTimer = null;
  const webCache = new Map();
  async function chercherWeb(texte) {
    const cle = norm(texte);
    if (webCache.has(cle)) return webCache.get(cle);
    const langs = window.GA_LANG === 'en' ? ['en', 'fr'] : ['fr', 'en'];
    const appel = lang => fetch(`https://${lang}.wikipedia.org/w/api.php?` + new URLSearchParams({
      action: 'query', format: 'json', origin: '*', generator: 'search', gsrnamespace: '0', gsrlimit: '10',
      gsrsearch: texte + (lang === 'fr' ? ' jeu vidéo' : ' video game'), prop: 'pageimages|description', piprop: 'thumbnail', pithumbsize: '400', pilicense: 'any'
    })).then(r => r.json()).then(d => Object.values((d.query && d.query.pages) || {}).sort((a, b) => a.index - b.index)).catch(() => []);
    const mots = motsRecherche(texte);
    const res = (await Promise.all(langs.map(appel))).flat();
    const vus = new Set(), out = [];
    res.forEach(p => {
      const desc = p.description || '';
      if (!/jeu vid[ée]o|video game|role-playing game|platform game|fighting game|simulation game|puzzle game|shooter|jeu de r[ôo]le|jeu de plates?-formes/i.test(desc)) return;
      if (/genre|company|entreprise|soci[ée]t[ée]|console|studio|d[ée]veloppeur|developer|publisher|[ée]diteur|series|s[ée]rie|franchise|award|prix|magazine|character|personnage|expansion|downloadable|extension/i.test(desc)) return;
      const titre = p.title.replace(/\s*\((jeu vidéo|video game|\d{4} video game|jeu vidéo, \d{4})\)$/i, '').trim();
      if (!correspond(mots, titre)) return;   // le titre doit vraiment ressembler à ce qu'on a tapé
      const k = norm(titre);
      if (vus.has(k)) return;
      vus.add(k);
      const an = (desc.match(/\b(19[7-9]\d|20[0-3]\d)\b/) || [])[1];
      out.push({ titre, annee: an ? +an : null, cover: p.thumbnail ? p.thumbnail.source : '', web: true });
    });
    webCache.set(cle, out.slice(0, 6));
    return webCache.get(cle);
  }
  function showSugg() {
    const empty = !q.value.trim();
    options = empty ? ideas() : search(q.value);
    sugg.classList.toggle('is-ideas', empty);
    active = empty ? -1 : 0;
    clearTimeout(webTimer);
    const jeton = ++webJeton, texte = q.value.trim();
    if (!empty && texte.length >= 3 && options.filter(o => !o.free).length < 4) {
      webTimer = setTimeout(async () => {
        const web = await chercherWeb(texte);
        if (jeton !== webJeton || !web.length) return;
        const deja = new Set(options.filter(o => !o.free).map(o => norm(o.titre)));
        const neufs = web.filter(o => !deja.has(norm(o.titre)));
        if (!neufs.length) return;
        // si Wikipédia connaît le titre tapé, plus besoin de proposer de l'ajouter sans jaquette
        const libre = options.filter(o => o.free && !neufs.some(n => norm(n.titre) === norm(o.titre)));
        options = [...options.filter(o => !o.free), ...neufs, ...libre].slice(0, 12);
        peindreSugg(false);
      }, 350);
    }
    if (!options.length) return closeSugg();
    peindreSugg(empty);
  }
  function peindreSugg(empty) {
    sugg.innerHTML = options.map((o, i) => `<li role="option" id="opt-${i}" data-i="${i}"${i === active ? ' aria-selected="true"' : ''}>
      <span class="sugg-c">${o.cover ? `<img src="${esc(o.cover)}" alt="" draggable="false"${empty ? ' onerror="this.closest(&quot;li&quot;).hidden=true"' : ''}>` : ''}</span>
      <span class="sugg-t">${o.free ? `Ajouter « ${esc(o.titre)} »<small>sans jaquette, à compléter plus tard</small>` : esc(o.titre)}${o.mine ? `<small>${statusLabel(o.mine)}</small>` : o.web ? `<small>${o.annee ? o.annee + ' · ' : ''}Wikipédia</small>` : ''}</span>
    </li>`).join('');
    sugg.hidden = false;
    q.setAttribute('aria-expanded', 'true');
    if (!empty) q.setAttribute('aria-activedescendant', 'opt-0');
  }
  function closeSugg() {
    sugg.hidden = true; sugg.innerHTML = ''; options = [];
    q.setAttribute('aria-expanded', 'false');
    q.removeAttribute('aria-activedescendant');
  }
  function setActive(i) {
    active = (i + options.length) % options.length;
    [...sugg.children].forEach((li, k) => li.toggleAttribute('aria-selected', k === active));
    q.setAttribute('aria-activedescendant', 'opt-' + active);
    sugg.children[active].scrollIntoView({ block: 'nearest' });
  }

  // Console d'un nouveau jeu : celle affichée, sinon la seule du profil, sinon PC si le jeu vient de Steam
  // Plateforme d'un jeu ajouté : celle choisie si le jeu y existe, sinon sa vraie console (un jeu DS reste sur DS)
  function consoleAjout(o) {
    if (o.cons && o.cons.length && !(addCons && o.cons.includes(addCons))) {
      const mine = profil ? profil.consoles : [];
      return o.cons.find(c => mine.includes(c)) || o.cons[0];
    }
    return addCons || defaultConsole(/steamstatic/.test(o.cover));
  }
  function defaultConsole(fromSteam) {
    if (filtre) return filtre;
    const mine = profil ? profil.consoles : [];
    if (mine.length === 1) return mine[0];
    if (fromSteam && (!mine.length || mine.includes('pc'))) return 'pc';
    return mine[0] || 'pc';
  }

  function add(o) {
    if (!o || !o.titre) return;
    let g = o.mine || findGame(o.titre, o.cover);
    if (!g) {
      const base = norm(o.titre).replace(/ /g, '-') || 'jeu';
      let id = base, i = 2;
      while (byId(id)) id = `${base}-${i++}`;
      g = { id, titre: o.titre, annee: o.annee || anneeDe(o.titre, o.cover), cover: o.cover, statut: view === 'a-jouer' ? 'a-jouer' : 'joue', note: null, critique: '', ajout: Date.now(), console: consoleAjout(o) };
      db.games.push(g);
    }
    if (view !== 'a-jouer') g.statut = 'joue';
    if (view === 'top' && !db.top.includes(g.id)) { if (topFull()) fullMsg(); else { db.top.push(g.id); celebrate = g.id; } }
    if (filtre && consoleOf(g) !== filtre) filtre = null; // pour que le jeu reste visible
    save();
    flashId = g.id;
    q.value = '';
    closeSugg();
    render();
    const el = document.querySelector(`[data-open="${CSS.escape(g.id)}"]`);
    if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  q.addEventListener('input', showSugg);
  document.addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || !$('#onb').hidden || document.querySelector('.addm, .cine, .gfiche, .ask')) return;
    if (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); openAddModal(); }
  });
  const topBar = $('.top');
  /* « Ajouter un jeu » : une fenêtre au centre, avec un grand champ et les idées dessous (au lieu de la liste coincée en haut à droite).
     Le champ de recherche de la barre du haut est déplacé dedans le temps de l'ajout, puis remis à sa place. */
  const quickBox = $('#quick'), quickHome = quickBox.parentNode, quickNext = quickBox.nextSibling;
  let addm = null;
  function addmConsHtml(toutes) {
    const mine = profil ? profil.consoles : [];
    const list = (toutes ? CONSOLES : CONSOLES.filter(c => mine.includes(c.id) || c.id === addCons));
    return `<span class="addm-cons-t">Sur quelle plateforme ?</span>`
      + `<button type="button" class="acons" role="radio" aria-checked="${!addCons}" data-acons="">Toutes</button>`
      + list.map(c => `<button type="button" class="acons" role="radio" aria-checked="${addCons === c.id}" data-acons="${c.id}"><img src="${esc(c.img)}" alt="">${esc(c.nom)}</button>`).join('')
      + (toutes ? '' : '<button type="button" class="acons acons-plus" data-acons-plus>Autre console…</button>');
  }
  function openAddModal() {
    if (addm) return;
    addCons = filtre || (profil && profil.consoles.length === 1 ? profil.consoles[0] : null);
    const titre = view === 'a-jouer' ? 'Ajouter un jeu à jouer' : view === 'top' ? 'Ajouter un jeu au top' : 'Ajouter un jeu joué';
    addm = document.createElement('div');
    addm.className = 'addm';
    addm.innerHTML = `<div class="addm-dim"></div><div class="addm-panel" role="dialog" aria-modal="true" aria-labelledby="addm-t">
      <div class="addm-head"><h2 id="addm-t">${titre}</h2><button type="button" class="icon-btn" data-addm-close aria-label="Fermer">${icon('x')}</button></div>
      <div class="addm-cons" role="radiogroup" aria-label="Plateforme">${addmConsHtml(false)}</div>
      <div class="addm-slot"></div>
      <p class="addm-foot">Tape un nom, ou touche une idée. Tu peux en ajouter plusieurs d’affilée.</p></div>`;
    document.body.appendChild(addm);
    addm.querySelector('.addm-slot').appendChild(quickBox);
    quickBox.classList.add('in-modal');
    document.body.classList.add('qr-open');
    requestAnimationFrame(() => addm && addm.classList.add('on'));
    q.value = '';
    q.placeholder = 'Nom du jeu…';
    setTimeout(() => { q.focus(); showSugg(); }, 30);
    addm.addEventListener('click', e => {
      if (e.target.closest('[data-addm-close]') || e.target.classList.contains('addm-dim')) return closeAddModal();
      if (e.target.closest('[data-acons-plus]')) { addm.querySelector('.addm-cons').innerHTML = addmConsHtml(true); play('tick'); return; }
      const b = e.target.closest('[data-acons]');
      if (b) {
        addCons = b.dataset.acons || null;
        addm.querySelectorAll('[data-acons]').forEach(x => x.setAttribute('aria-checked', x === b));
        play('tick');
        q.focus();
        showSugg();
      }
    });
  }
  function closeAddModal() {
    if (!addm) return;
    const box = addm; addm = null; addCons = null;
    closeSugg();
    q.value = '';
    q.placeholder = 'Rechercher un jeu…';
    quickBox.classList.remove('in-modal');
    quickHome.insertBefore(quickBox, quickNext);
    box.classList.remove('on');
    document.body.classList.remove('qr-open');
    setTimeout(() => box.remove(), 220);
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && addm) { e.preventDefault(); closeAddModal(); } }, true);
  const openSearch = () => { if (matchMedia('(max-width: 760px)').matches) openAddModal(); else { topBar.classList.add('searching'); q.focus(); showSugg(); } };
  $('#add-cta').addEventListener('click', openAddModal);
  $('#search-btn').addEventListener('click', openAddModal);
  q.addEventListener('blur', () => setTimeout(() => { if (!q.value.trim() && document.activeElement !== q) topBar.classList.remove('searching'); }, 200));
  q.addEventListener('focus', showSugg);
  q.addEventListener('click', () => { if (sugg.hidden) showSugg(); });
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' && options.length) { e.preventDefault(); setActive(active + 1); }
    else if (e.key === 'ArrowUp' && options.length) { e.preventDefault(); setActive(active - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); if (active >= 0) add(options[active]); }
    else if (e.key === 'Escape') { q.value = ''; closeSugg(); }
  });
  sugg.addEventListener('pointerdown', e => e.preventDefault()); // garde le focus dans le champ
  sugg.addEventListener('click', e => {
    const li = e.target.closest('li');
    if (li) { const wasIdea = sugg.classList.contains('is-ideas'); add(options[Number(li.dataset.i)]); q.focus(); if (wasIdea) showSugg(); }
  });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#quick') && !e.target.closest('.addm')) closeSugg(); });

  /* ---------- Clics dans la vue ---------- */
  let suppressClick = false;
  $('#view').addEventListener('click', e => {
    if (suppressClick) { e.preventDefault(); e.stopPropagation(); return; }
    const rb = e.target.closest('[data-rate]');
    if (rb) {
      const g = byId(rb.dataset.rate);
      if (!g) return;
      const r = rb.getBoundingClientRect();
      const v = Number(rb.dataset.v) - (e.clientX && e.clientX - r.left < r.width / 2 ? .5 : 0);
      g.note = g.note === v ? null : v;
      play('star', g.note || 0);
      save(); render();
      const again = document.querySelector(`[data-rate="${CSS.escape(g.id)}"][data-v="${rb.dataset.v}"]`);
      if (again && e.detail === 0) again.focus();
      return;
    }
    const del = e.target.closest('[data-del]');
    if (del) { removeGame(del.dataset.del); return; }
    const rm = e.target.closest('[data-rm]');
    if (rm) {
      const li = rm.closest('li'), id = li.dataset.id;
      if (smash(li, li.querySelector('.cover'), () => flipRender(() => { db.top = db.top.filter(x => x !== id); save(); render(); }))) { /* animation en cours */ }
      else { db.top = db.top.filter(x => x !== id); save(); render(); }
      return;
    }
    const pick = e.target.closest('[data-pick]');
    if (pick) {
      if (topFull()) { play('no'); fullMsg(); return; }
      db.top.push(pick.dataset.pick); celebrate = pick.dataset.pick; save(); render(); return;
    }
    if (e.target.closest('[data-focus-add]')) { q.scrollIntoView({ block: 'center', behavior: 'smooth' }); q.focus({ preventScroll: true }); return; }
    const op = e.target.closest('[data-open]');
    if (op) openGame(op.dataset.open, op.querySelector('.cover'));
  }, true);

  // Range l'ordre affiché dans le top complet (les jeux masqués par le filtre gardent leur place)
  function commitVisibleOrder(ids) {
    const set = new Set(ids);
    const slots = db.top.map((id, i) => (set.has(id) ? i : -1)).filter(i => i >= 0);
    slots.forEach((slot, k) => { db.top[slot] = ids[k]; });
  }

  // Clavier : Alt + flèches pour déplacer un jeu du top
  $('#view').addEventListener('keydown', e => {
    const li = e.target.closest('.rank:not(.shared) li');
    if (!li || !e.altKey || e.target.closest('.col-note')) return;
    const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const c = li.parentNode.dataset.col && colById(li.parentNode.dataset.col);
    const ids = c ? [...c.items] : topIds(), id = li.dataset.id, from = ids.indexOf(id), to = from + d;
    if (to < 0 || to >= ids.length) return;
    ids.splice(from, 1); ids.splice(to, 0, id);
    if (c) c.items = ids; else commitVisibleOrder(ids);
    save(); render();
    document.querySelector(`.rank li[data-id="${CSS.escape(id)}"] .card`).focus();
  });

  /* ---------- Glisser-déposer (souris et doigt) ---------- */
  let pd = null;
  const HOLD = 200;

  $('#view').addEventListener('pointerdown', e => {
    const li = e.target.closest('.rank:not(.shared) li');
    if (!li || e.button > 0 || e.target.closest('[data-rm], [data-rate], [data-del], [data-col-rm], .col-note')) return;
    pd = { li, pid: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse', on: false };
    if (pd.touch) pd.timer = setTimeout(() => pd && start(), HOLD);
  });

  function start() {
    const { li } = pd;
    const c = li.querySelector('.cover').getBoundingClientRect();
    pd.on = true;
    pd.dx = pd.x - c.left; pd.dy = pd.y - c.top;
    const ghost = li.querySelector('.cover').cloneNode(true);
    ghost.className = 'cover ghost';
    ghost.style.width = c.width + 'px';
    document.body.appendChild(ghost);
    pd.ghost = ghost;
    li.classList.add('placeholder');
    document.body.classList.add('dragging');
    if (navigator.vibrate && pd.touch) navigator.vibrate(10);
    place();
    pd.raf = requestAnimationFrame(tick);
  }

  function place() {
    pd.ghost.style.transform = `translate(${pd.x - pd.dx}px, ${pd.y - pd.dy}px) rotate(-2deg) scale(1.04)`;
  }

  function reorder() {
    const el = document.elementFromPoint(pd.x, pd.y);
    const over = el && el.closest('.rank li');
    if (!over || over === pd.li) return;
    if (over.getAnimations().length) return; // laisse finir l'animation en cours
    const items = [...over.parentNode.children];
    const before = new Map(items.map(el => [el, el.getBoundingClientRect()]));
    const after = items.indexOf(pd.li) < items.indexOf(over);
    over.parentNode.insertBefore(pd.li, after ? over.nextSibling : over);
    sfx.tick();
    if (!reduceMotion.matches) items.forEach(el => {
      if (el === pd.li) return;
      const a = before.get(el), b = el.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (dx || dy) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
    [...pd.li.parentNode.children].forEach((x, i) => { x.querySelector('.rank-n').textContent = i + 1; });
  }

  function tick() {
    if (!pd || !pd.on) return;
    const edge = 70;
    if (pd.y < edge) window.scrollBy(0, -Math.ceil((edge - pd.y) / 5));
    else if (pd.y > innerHeight - edge) window.scrollBy(0, Math.ceil((pd.y - innerHeight + edge) / 5));
    reorder();
    pd.raf = requestAnimationFrame(tick);
  }

  window.addEventListener('pointermove', e => {
    if (!pd || e.pointerId !== pd.pid) return;
    pd.x = e.clientX; pd.y = e.clientY;
    if (!pd.on) {
      const d = Math.hypot(pd.x - pd.x0, pd.y - pd.y0);
      if (pd.touch) { if (d > 10) cancel(); return; }
      else if (d > 5) start();
      else return;
    }
    place();
    reorder();
  });

  // Empêche le défilement de la page pendant qu'on déplace au doigt
  document.addEventListener('touchmove', e => { if (pd && pd.on) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', e => { if (pd || e.target.closest('.rank')) e.preventDefault(); });

  function cancel() {
    if (!pd) return;
    clearTimeout(pd.timer);
    pd = null;
  }

  function end(e) {
    if (!pd || (e && e.pointerId !== pd.pid)) return;
    if (e && e.type === 'pointerup') { pd.x = e.clientX; pd.y = e.clientY; }
    clearTimeout(pd.timer);
    if (pd.on) {
      reorder();
      cancelAnimationFrame(pd.raf);
      const ghost = pd.ghost, target = pd.li.querySelector('.cover').getBoundingClientRect();
      if (!reduceMotion.matches) {
        ghost.style.transition = 'transform .18s cubic-bezier(.2,.8,.2,1)';
        ghost.style.transform = `translate(${target.left}px, ${target.top}px)`;
        setTimeout(() => ghost.remove(), 180);
      } else ghost.remove();
      document.body.classList.remove('dragging');
      const order = [...pd.li.parentNode.children].map(x => x.dataset.id), colList = pd.li.parentNode.dataset.col;
      const before = colList ? -1 : db.top.indexOf(pd.li.dataset.id);
      if (colList) { const c = colById(colList); if (c) c.items = order; } else commitVisibleOrder(order);
      const after = colList ? -1 : db.top.indexOf(pd.li.dataset.id);
      if (after >= 0 && after < 3 && after !== before && !filtre) setTimeout(() => celebrateRank(pd_id), 190); else sfx.drop();
      const pd_id = pd.li.dataset.id;
      flashId = pd.li.dataset.id;
      save();
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
      const id = pd.li.dataset.id;
      render();
      const placed = document.querySelector(`.rank li[data-id="${CSS.escape(id)}"] .card`);
      if (placed && !reduceMotion.matches) { placed.style.visibility = 'hidden'; setTimeout(() => { placed.style.visibility = ''; }, 180); }
    }
    pd = null;
  }
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);

  /* ---------- Fiche jeu ---------- */
  const dlg = $('#dlg'), form = $('#form'), starsEl = $('#stars');
  let editing = null, note = 0;

  starsEl.innerHTML = '<span>★</span><span>★</span><span>★</span><span>★</span><span>★</span>';
  const noteVal = document.createElement('span');
  noteVal.className = 'note-val';
  starsEl.after(noteVal);

  function setNote(n, silent) {
    note = Math.max(0, Math.min(5, Math.round(n * 2) / 2));
    [...starsEl.children].forEach((s, i) => {
      s.className = note >= i + 1 ? 'on' : note >= i + 0.5 ? 'half' : '';
    });
    starsEl.setAttribute('aria-valuenow', note);
    starsEl.setAttribute('aria-valuetext', note ? `${String(note).replace('.', ',')} sur 5` : 'Pas de note');
    noteVal.textContent = note ? `${String(note).replace('.', ',')} / 5` : 'Pas encore noté';
    if (!silent) apply();
  }
  starsEl.addEventListener('click', e => {
    const s = e.target.closest('span');
    if (!s) return;
    const i = [...starsEl.children].indexOf(s);
    const r = s.getBoundingClientRect();
    const v = i + (e.clientX - r.left < r.width / 2 ? 0.5 : 1);
    setNote(v === note ? 0 : v);
  });
  starsEl.addEventListener('keydown', e => {
    const k = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5 }[e.key];
    if (k) { e.preventDefault(); setNote(note + k); }
    else if (e.key === 'Home') { e.preventDefault(); setNote(0); }
    else if (e.key === 'End') { e.preventDefault(); setNote(5); }
  });

  function coverUrl(v) {
    v = v.trim();
    if (/^\d{1,8}$/.test(v)) return steam(v);
    const m = v.match(/store\.steampowered\.com\/app\/(\d+)/);
    if (m) return steam(m[1]);
    return v;
  }
  function preview() {
    const url = coverUrl(form.cover.value);
    const img = $('#f-preview');
    $('#f-empty').textContent = form.titre.value.trim();
    $('#dlg-title').textContent = form.titre.value.trim() || editing.titre;
    const cons = editing && consoleById(consoleOf(editing));
    $('#dlg-meta').textContent = [form.annee.value.trim(), cons && cons.nom].filter(Boolean).join(' · ');
    const banner = $('#f-banner'), h = heroOf({ cover: url });
    banner.classList.toggle('soft', !/library_hero/.test(h));
    if (!h) banner.removeAttribute('src'); else if (banner.getAttribute('src') !== h) banner.src = h;
    if (!url) { img.hidden = true; img.removeAttribute('src'); return; }
    img.hidden = false;
    if (img.getAttribute('src') !== url) img.src = url;
  }

  function syncCopie() {
    if (!editing) return;
    document.querySelectorAll('[data-format]').forEach(b => b.setAttribute('aria-pressed', editing.format === b.dataset.format));
    form.collector.checked = !!editing.collector;
    form.edition.value = editing.edition || '';
  }
  document.querySelectorAll('[data-format]').forEach(b => b.addEventListener('click', () => {
    if (!editing) return;
    editing.format = editing.format === b.dataset.format ? '' : b.dataset.format;
    play('tick'); syncCopie(); save(); render();
  }));
  form.addEventListener('input', e => {
    if (!editing) return;
    if (e.target.name === 'collector') { editing.collector = e.target.checked; if (e.target.checked) play('gold'); save(); render(); }
    else if (e.target.name === 'edition') { editing.edition = e.target.value.trim(); save(); }
  });
  // Choix de la console dans la fiche
  function renderConsPick() {
    const cur = consoleOf(editing);
    const ids = [...new Set([...(profil ? profil.consoles : []), cur])];
    $('#cons-pick').innerHTML = CONSOLES.filter(c => ids.includes(c.id)).map(c =>
      `<button type="button" role="radio" aria-checked="${c.id === cur}" data-cons="${c.id}"><img src="${esc(c.img)}" alt="" draggable="false"><span>${esc(c.nom)}</span></button>`).join('');
  }
  $('#cons-pick').addEventListener('click', e => {
    const b = e.target.closest('[data-cons]');
    if (!b || !editing) return;
    editing.console = b.dataset.cons;
    renderConsPick();
    preview();
    save(); render();
    renderStepper();
  });

  // Place dans le top : alternative au glisser-déposer, au doigt et au clavier
  function renderStepper() {
    const ids = topIds(), i = editing ? ids.indexOf(editing.id) : -1;
    const st = $('#stepper');
    st.hidden = i < 0;
    if (i < 0) return;
    $('#rank-val').innerHTML = `${i + 1}<small> / ${ids.length}</small>`;
    st.querySelector('[data-step-rank="-1"]').disabled = i === 0;
    st.querySelector('[data-step-rank="1"]').disabled = i === ids.length - 1;
  }
  $('#stepper').addEventListener('click', e => {
    const b = e.target.closest('[data-step-rank]');
    if (!b || !editing) return;
    const ids = topIds(), from = ids.indexOf(editing.id), to = from + Number(b.dataset.stepRank);
    if (from < 0 || to < 0 || to >= ids.length) return;
    ids.splice(from, 1); ids.splice(to, 0, editing.id);
    commitVisibleOrder(ids);
    save(); render(); renderStepper();
  });

  // Chaque changement est enregistré tout de suite : pas de bouton à ne pas oublier
  function apply() {
    if (!editing) return;
    const statut = form.statut.value;
    form.classList.toggle('is-wish', statut === 'a-jouer');
    const crit0 = editing.critique || '';
    Object.assign(editing, {
      titre: form.titre.value.trim() || editing.titre,
      annee: Number(form.annee.value) || null,
      cover: coverUrl(form.cover.value),
      statut,
      note: statut === 'joue' && note ? note : null,
      critique: statut === 'joue' ? form.critique.value.trim() : editing.critique
    });
    if (editing.critique && editing.critique !== crit0) editing.critiqueLe = Date.now();
    const inTop = db.top.includes(editing.id);
    const wantTop = statut === 'joue' && form.top.checked;
    if (wantTop && !inTop) { if (topFull()) { form.top.checked = false; fullMsg(); } else db.top.push(editing.id); }
    if (!wantTop && inTop) db.top = db.top.filter(x => x !== editing.id);
    save();
    render();
    renderStepper();
  }
  form.addEventListener('input', e => { if (e.target.name === 'titre' || e.target.name === 'cover' || e.target.name === 'annee') preview(); apply(); });
  form.addEventListener('change', apply);

  /* Ouverture d'un jeu : la jaquette vole au centre en 3D avec une figure propre à chaque jeu,
     puis se range dans la fiche. Chaque jeu garde toujours la même figure. */
  const FIGURES = [
    ['rotateY(0deg)', 'rotateY(200deg)', 'rotateY(360deg)'],                          // retournement
    ['rotateX(0deg)', 'rotateX(-210deg)', 'rotateX(-360deg)'],                        // salto
    ['rotateZ(0deg)', 'rotateZ(190deg) rotateY(20deg)', 'rotateZ(360deg) rotateY(0deg)'], // tourbillon
    ['rotateY(0deg) rotateZ(0deg)', 'rotateY(-220deg) rotateZ(10deg)', 'rotateY(-360deg) rotateZ(0deg)'], // vrille
    ['rotateX(0deg) rotateY(0deg)', 'rotateX(28deg) rotateY(-34deg)', 'rotateX(0deg) rotateY(0deg)'],       // révérence
    ['rotateY(0deg) rotateX(0deg)', 'rotateY(180deg) rotateX(25deg)', 'rotateY(360deg) rotateX(0deg)']      // tonneau
  ];
  const figureOf = id => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return FIGURES[h % FIGURES.length]; };
  let opening = false;

  /* Clic sur un jeu : la jaquette vient au centre en 3D (figure propre au jeu),
     puis un petit panneau propose de donner son avis. « Plus tard » la renvoie à sa place. */
  let quickId = null;
  const coverOf = id => document.querySelector(`#view [data-open="${CSS.escape(id)}"] .cover`);

  function quickBody(g) {
    if (g.statut !== 'joue') {
      return `<p class="qr-q">Tu y as joué ?</p>
        <div class="qr-row"><button type="button" class="btn btn-main" data-qr="played">Oui, je le note</button></div>`;
    }
    const n = g.note || 0;
    const stars = [1, 2, 3, 4, 5].map(i => `<span class="${n >= i ? 'on' : n >= i - .5 ? 'half' : ''}">★</span>`).join('');
    return `<p class="qr-q">${n ? 'Ta note' : 'Tu veux donner ton avis ?'}</p>
      <div class="qr-stars stars-input" role="slider" tabindex="0" aria-label="Note" aria-valuemin="0" aria-valuemax="5" aria-valuenow="${n}" aria-valuetext="${n ? String(n).replace('.', ',') + ' sur 5' : 'Pas de note'}">${stars}</div>
      <div class="qr-crit">${g.critique
        ? `<textarea class="qr-text" rows="3" maxlength="500" aria-label="Ton avis">${esc(g.critique)}</textarea>`
        : `<button type="button" class="btn btn-ghost qr-write" data-qr="write">Écrire un avis</button>`}</div>`;
  }

  /* Entrée dans le top : n°1 en or, n°2 en argent, n°3 en bronze, les autres en douceur */
  const RANK_FX = [
    { sound: 'gold', color: '#f3c766', glow: 'rgb(255 196 80 / .9)', n: 34 },
    { sound: 'silver', color: '#e3e8f0', glow: 'rgb(220 232 250 / .85)', n: 20 },
    { sound: 'bronze', color: '#d99a64', glow: 'rgb(214 130 70 / .85)', n: 14 }
  ];
  function celebrateRank(id) {
    const li = document.querySelector(`.rank li[data-id="${CSS.escape(id)}"]`);
    if (!li) return;
    const i = [...li.parentNode.children].indexOf(li);
    const fx = RANK_FX[i];
    play(fx ? fx.sound : 'drop');
    if (reduceMotion.matches) return;
    const card = li.querySelector('.card'), num = li.querySelector('.rank-n'), cover = li.querySelector('.cover');
    const ease = 'cubic-bezier(.2,.9,.25,1.2)';
    if (!fx) {
      card.animate([{ transform: 'translateY(28px) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.2,.8,.2,1)' });
      return;
    }
    li.classList.remove('cel-1', 'cel-2', 'cel-3'); void li.offsetWidth; li.classList.add('cel-' + (i + 1));
    setTimeout(() => li.classList.remove('cel-' + (i + 1)), 1800);
    if (i === 0) {
      // Or : la jaquette tombe du ciel en tournant, le chiffre explose, onde dorée et pluie d'étincelles
      card.animate([
        { transform: 'perspective(900px) translateY(-140px) rotateX(35deg) rotateZ(-6deg) scale(1.25)', opacity: 0 },
        { offset: .55, transform: 'perspective(900px) translateY(10px) rotateX(-6deg) scale(.97)', opacity: 1 },
        { offset: .8, transform: 'perspective(900px) translateY(-4px) rotateX(2deg) scale(1.02)' },
        { transform: 'none', opacity: 1 }
      ], { duration: 950, easing: 'cubic-bezier(.3,.7,.3,1)' });
      num.animate([{ transform: 'scale(0) rotate(-30deg)', opacity: 0 }, { offset: .6, transform: 'scale(1.6) rotate(6deg)', opacity: 1 }, { transform: 'none', opacity: 1 }], { duration: 800, delay: 380, easing: ease, fill: 'backwards' });
    } else if (i === 1) {
      // Argent : la jaquette se retourne, un reflet passe dessus
      card.animate([
        { transform: 'perspective(900px) rotateY(-180deg) scale(.85)', opacity: 0 },
        { offset: .4, opacity: 1 },
        { offset: .75, transform: 'perspective(900px) rotateY(12deg) scale(1.03)' },
        { transform: 'none', opacity: 1 }
      ], { duration: 850, easing: 'cubic-bezier(.25,.8,.3,1)' });
      num.animate([{ transform: 'translateY(-18px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, delay: 300, easing: ease, fill: 'backwards' });
    } else {
      // Bronze : la jaquette tombe et rebondit
      card.animate([
        { transform: 'translateY(-90px) scale(.9)', opacity: 0 },
        { offset: .45, transform: 'translateY(0) scaleY(.9) scaleX(1.06)', opacity: 1 },
        { offset: .65, transform: 'translateY(-16px) scale(1)' },
        { offset: .82, transform: 'translateY(0) scaleY(.97) scaleX(1.02)' },
        { transform: 'none', opacity: 1 }
      ], { duration: 800, easing: 'ease-out' });
      num.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 450, delay: 300, easing: ease, fill: 'backwards' });
    }
    // Onde et étincelles, au moment où la jaquette se pose
    setTimeout(() => {
      const b = cover.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      const ring = document.createElement('i');
      ring.className = 'cel-ring';
      Object.assign(ring.style, { left: cx + 'px', top: cy + 'px', width: b.width + 'px', height: b.width + 'px', borderColor: fx.color, boxShadow: `0 0 30px ${fx.glow}, inset 0 0 20px ${fx.glow}` });
      document.body.appendChild(ring);
      ring.animate([{ transform: 'translate(-50%, -50%) scale(.3)', opacity: .95 }, { transform: `translate(-50%, -50%) scale(${i === 0 ? 2.6 : 1.9})`, opacity: 0 }], { duration: i === 0 ? 900 : 700, easing: 'cubic-bezier(.15,.7,.3,1)' }).onfinish = () => ring.remove();
      for (let k = 0; k < fx.n; k++) {
        const p = document.createElement('i');
        p.className = 'spark-p cel-p';
        const a = (k / fx.n) * Math.PI * 2 + Math.random() * .4, d = b.width * (.6 + Math.random() * (i === 0 ? .9 : .5)), size = (i === 0 ? 7 : 5) + Math.random() * 8;
        Object.assign(p.style, { left: cx + 'px', top: cy + 'px', width: size + 'px', height: size + 'px', background: fx.color, filter: `drop-shadow(0 0 6px ${fx.glow})` });
        document.body.appendChild(p);
        p.animate([
          { transform: 'translate(-50%, -50%) scale(0)', opacity: 1 },
          { offset: .3, opacity: 1 },
          { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d + (i === 0 ? 40 : 20)}px)) scale(.6) rotate(${180 + Math.random() * 180}deg)`, opacity: 0 }
        ], { duration: 800 + Math.random() * 600, easing: 'cubic-bezier(.15,.7,.3,1)' }).onfinish = () => p.remove();
      }
    }, i === 0 ? 520 : i === 1 ? 560 : 360);
  }

  function sparkBurst(el) {
    if (reduceMotion.matches) return;
    const b = el.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    for (let i = 0; i < 26; i++) {
      const s = document.createElement('i');
      s.className = 'spark-p';
      const a = (i / 26) * Math.PI * 2 + Math.random() * .3, d = Math.max(b.width, b.height) * (.55 + Math.random() * .45);
      const size = 6 + Math.random() * 10;
      Object.assign(s.style, { left: cx + 'px', top: cy + 'px', width: size + 'px', height: size + 'px' });
      document.querySelector('.qr').appendChild(s);
      s.animate([
        { transform: 'translate(-50%, -50%) scale(0) rotate(0deg)', opacity: 1 },
        { offset: .35, opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) scale(1) rotate(${180 + Math.random() * 180}deg)`, opacity: 0 }
      ], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.15,.7,.3,1)', fill: 'forwards' }).finished.then(() => s.remove());
    }
  }

  async function quickOpen(g, src) {
    opening = true;
    quickId = g.id;
    const fig = figureOf(g.id), c = consoleById(consoleOf(g));
    const r = src.getBoundingClientRect();
    const ov = document.createElement('div');
    ov.className = 'qr';
    ov.innerHTML = `<div class="qr-dim" data-qr="later"></div>
      <div class="qr-stage">
        <div class="qr-cover" aria-hidden="true"></div>
        <div class="qr-panel" role="dialog" aria-modal="true" aria-labelledby="qr-t">
          <p class="qr-meta">${[g.annee, c && c.nom].filter(Boolean).map(esc).join(' · ')}</p>
          <h2 id="qr-t">${esc(g.titre)}</h2>
          <div class="qr-body">${quickBody(g)}</div>
          <div class="qr-actions">
            <button type="button" class="btn btn-ghost" data-qr="later">Plus tard</button>
            <button type="button" class="btn btn-ghost" data-qr="full">Fiche complète</button>
            ${sb ? '<button type="button" class="btn btn-ghost" data-qr="page">Page du jeu</button>' : ''}
          </div>
        </div>
      </div>`;
    const clone = src.cloneNode(true);
    clone.removeAttribute('style');
    clone.className = 'cover fly ld' + (src.classList.contains('fit') ? ' fit' : '');
    Object.assign(clone.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    if (src.classList.contains('fit')) clone.style.setProperty('--bgimg', src.style.getPropertyValue('--bgimg'));
    ov.appendChild(clone);
    document.body.appendChild(ov);
    document.body.classList.add('qr-open');
    src.style.visibility = 'hidden';
    const ph = ov.querySelector('.qr-cover').getBoundingClientRect();
    const k = ph.height / r.height;
    const dx = ph.left + ph.width / 2 - (r.left + r.width / 2), dy = ph.top + ph.height / 2 - (r.top + r.height / 2);
    ov.quick = { g, clone, r, dx, dy, k, fig };
    const rank = db.top.indexOf(g.id);
    play(rank === 0 ? 'gold' : rank === 1 ? 'silver' : rank === 2 ? 'bronze' : 'glass', hashOf(g.id));
    requestAnimationFrame(() => ov.classList.add('on'));
    const P = 'perspective(1400px) ';
    await clone.animate([
      { transform: `${P}translate(0px, 0px) scale(1) ${fig[0]}` },
      { offset: .6, transform: `${P}translate(${dx * .85}px, ${dy * .85}px) scale(${k * .92}) ${fig[1]}` },
      { transform: `${P}translate(${dx}px, ${dy}px) scale(${k}) ${fig[2]}` }
    ], { duration: 720, easing: 'cubic-bezier(.22,.9,.24,1)', fill: 'forwards' }).finished;
    ov.classList.add('ready');
    if (rank === 0) sparkBurst(clone); else sfx.land();
    opening = false;
    const first = ov.querySelector('.qr-stars, [data-qr="played"]');
    if (first) first.focus({ preventScroll: true });
  }

  // Ferme le panneau : la jaquette retourne à sa place (ou s'efface si elle n'est plus à l'écran)
  async function closeQuick(then) {
    const ov = $('.qr');
    if (!ov || ov.closing) return;
    ov.closing = true;
    const { g, clone, r, dx, dy, k, fig } = ov.quick;
    if (!then) play('back');
    ov.classList.remove('ready', 'on');
    const P = 'perspective(1400px) ';
    const dest = coverOf(g.id);
    const d = dest && dest.getBoundingClientRect();
    const from = `${P}translate(${dx}px, ${dy}px) scale(${k}) ${fig[2]}`;
    if (!then && d && d.width && d.bottom > 0 && d.top < innerHeight) {
      const tx = d.left + d.width / 2 - (r.left + r.width / 2), ty = d.top + d.height / 2 - (r.top + r.height / 2);
      await clone.animate([
        { transform: from },
        { offset: .5, transform: `${P}translate(${(dx + tx) / 2}px, ${(dy + ty) / 2 - 24}px) scale(${(k + d.width / r.width) / 2}) rotateY(-12deg)` },
        { transform: `${P}translate(${tx}px, ${ty}px) scale(${d.width / r.width})` }
      ], { duration: 420, easing: 'cubic-bezier(.5,0,.25,1)', fill: 'forwards' }).finished.catch(() => {});
    } else {
      await clone.animate([{ transform: from, opacity: 1 }, { transform: `${from} scale(.92)`, opacity: 0 }], { duration: 240, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {});
    }
    quickId = null;
    ov.remove();
    document.body.classList.remove('qr-open');
    const now = coverOf(g.id);
    if (now) now.style.visibility = '';
    if (then) then();
  }

  // Note, avis et choix dans le panneau
  function quickRate(ov, span, clientX) {
    const g = ov.quick.g, spans = [...span.parentNode.children], i = spans.indexOf(span);
    const rc = span.getBoundingClientRect();
    const v = i + (clientX && clientX - rc.left < rc.width / 2 ? .5 : 1);
    g.note = g.note === v ? null : v;
    play('star', g.note || 0);
    save(); render();
    ov.querySelector('.qr-q').textContent = g.note ? 'Ta note' : 'Tu veux donner ton avis ?';
    paintQuickStars(ov);
  }
  function paintQuickStars(ov) {
    const n = ov.quick.g.note || 0, st = ov.querySelector('.qr-stars');
    [...st.children].forEach((s, i) => { s.className = n >= i + 1 ? 'on' : n >= i + .5 ? 'half' : ''; });
    st.setAttribute('aria-valuenow', n);
    st.setAttribute('aria-valuetext', n ? `${String(n).replace('.', ',')} sur 5` : 'Pas de note');
  }
  document.addEventListener('click', e => {
    const ov = e.target.closest('.qr');
    if (!ov || ov.closing) return;
    const g = ov.quick.g;
    const star = e.target.closest('.qr-stars span');
    if (star) return quickRate(ov, star, e.clientX);
    const act = e.target.closest('[data-qr]');
    if (!act) return;
    const a = act.dataset.qr;
    if (a === 'later') closeQuick();
    else if (a === 'full') closeQuick(() => openGame(g.id));
    else if (a === 'page') closeQuick(() => { location.hash = '#jeu/' + slugJeu(g.titre); });
    else if (a === 'played') {
      g.statut = 'joue'; play('yes'); save(); render();
      ov.querySelector('.qr-body').innerHTML = quickBody(g);
      ov.querySelector('.qr-body').classList.add('swap');
      ov.querySelector('.qr-stars').focus();
    } else if (a === 'write') {
      ov.querySelector('.qr-crit').innerHTML = '<textarea class="qr-text" rows="3" maxlength="500" aria-label="Ton avis" placeholder="Ton avis, en une ou deux phrases"></textarea>';
      ov.querySelector('.qr-text').focus();
    }
  });
  document.addEventListener('input', e => {
    if (!e.target.classList.contains('qr-text')) return;
    const ov = e.target.closest('.qr');
    ov.quick.g.critique = e.target.value.trim();
    ov.quick.g.critiqueLe = Date.now();
    refreshCounts();
    save();
  });
  document.addEventListener('keydown', e => {
    const ov = $('.qr');
    if (!ov) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeQuick(); return; }
    const st = e.target.closest && e.target.closest('.qr-stars');
    const step = { ArrowRight: .5, ArrowUp: .5, ArrowLeft: -.5, ArrowDown: -.5 }[e.key];
    if (st && step) {
      e.preventDefault();
      const g = ov.quick.g;
      g.note = Math.max(0, Math.min(5, (g.note || 0) + step)) || null;
      play('star', g.note || 0);
      save(); render(); paintQuickStars(ov);
    }
  }, true);

  function openGame(id, fromCover) {
    if (opening) return;
    editing = byId(id);
    if (!editing) return;
    const g = editing;
    form.titre.value = g.titre;
    form.annee.value = g.annee || '';
    form.cover.value = g.cover;
    form.statut.value = g.statut;
    form.critique.value = g.critique || '';
    form.top.checked = db.top.includes(g.id);
    form.querySelector('.more').open = !g.cover;
    form.classList.toggle('is-wish', g.statut === 'a-jouer');
    setNote(g.note || 0, true);
    preview();
    renderConsPick();
    renderStepper();
    fillJournal(g);
    syncCopie();
    if (fromCover && fromCover.isConnected && !reduceMotion.matches && document.visibilityState === 'visible') {
      quickOpen(editing, fromCover).catch(err => { console.error('Ouverture animée impossible :', err); opening = false; quickId = null; document.querySelectorAll('.qr').forEach(x => x.remove()); document.body.classList.remove('qr-open'); fromCover.style.visibility = ''; dlg.showModal(); });
      return;
    }
    play('select');
    revealSheet();
    dlg.showModal();
    starsEl.blur();
  }

  /* Apparition de la fiche : bannière, titre, puis étoiles une à une et champ d'avis */
  const mobileSheet = matchMedia('(max-width: 760px)');
  const slideFrom = () => mobileSheet.matches ? 'translateY(80px)' : 'translateX(70px)';
  let revealTimer = 0;
  function revealSheet() {
    if (reduceMotion.matches) return;
    form.classList.remove('reveal');
    void form.offsetWidth; // relance les animations
    form.classList.add('reveal');
    clearTimeout(revealTimer);
    revealTimer = setTimeout(() => form.classList.remove('reveal', 'landing'), 1400);
  }

  /* Fermeture : le panneau s'efface et la jaquette revient à sa place dans la liste */
  let closing = false;
  async function closeSheet() {
    if (!dlg.open || closing || opening) return;
    const id = editing && editing.id;
    const dest = id && document.querySelector(`#view [data-open="${CSS.escape(id)}"] .cover`);
    const d = dest && dest.getBoundingClientRect();
    const onScreen = d && d.width && d.bottom > 0 && d.top < innerHeight;
    if (reduceMotion.matches || document.visibilityState !== 'visible') return dlg.close();
    closing = true;
    const anims = [];
    const sc = form.querySelector('.sheet-cover');
    const r = sc.getBoundingClientRect();
    let clone = null;
    if (onScreen) {
      clone = sc.cloneNode(true);
      clone.removeAttribute('style');
      clone.className = 'cover fly ld';
      Object.assign(clone.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
      dlg.appendChild(clone);
      sc.style.visibility = 'hidden';
      dest.style.visibility = 'hidden';
    }
    anims.push(form.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: slideFrom() }], { duration: 260, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }));
    anims.push(dlg.animate([{ backgroundColor: getComputedStyle(dlg).backgroundColor }, { backgroundColor: 'transparent', boxShadow: 'none', borderColor: 'transparent' }], { duration: 300, fill: 'forwards' }));
    try { anims.push(dlg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, fill: 'forwards', pseudoElement: '::backdrop' })); } catch (err) { /* navigateur sans animation du fond */ }
    if (clone) {
      const k = d.width / r.width;
      const tx = d.left + d.width / 2 - (r.left + r.width / 2), ty = d.top + d.height / 2 - (r.top + r.height / 2);
      await clone.animate([
        { transform: 'perspective(1200px) translate(0px, 0px) scale(1) rotateY(0deg)' },
        { offset: .5, transform: `perspective(1200px) translate(${tx * .5}px, ${ty * .5 - 30}px) scale(${(1 + k) / 2 * 1.08}) rotateY(-14deg)` },
        { transform: `perspective(1200px) translate(${tx}px, ${ty}px) scale(${k}) rotateY(0deg)` }
      ], { duration: 520, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'forwards' }).finished.catch(() => {});
    } else {
      await anims[0].finished.catch(() => {});
    }
    dlg.close();
    anims.forEach(a => a.cancel());
    if (clone) clone.remove();
    sc.style.visibility = '';
    if (dest) dest.style.visibility = '';
    closing = false;
  }

  form.addEventListener('submit', e => { e.preventDefault(); closeSheet(); });
  dlg.addEventListener('cancel', e => { e.preventDefault(); closeSheet(); });
  dlg.addEventListener('close', () => { editing = null; });

  $('#btn-del').addEventListener('click', () => {
    if (!editing) return;
    const id = editing.id;
    dlg.close();
    setTimeout(() => removeGame(id), 60);
  });
  $('#btn-close').addEventListener('click', closeSheet);
  dlg.addEventListener('click', e => { if (e.target === dlg) closeSheet(); });

  /* ---------- Découvrir : un jeu à la fois, glisser à droite si on y a joué ---------- */
  const swipeHist = [];   // pour « Annuler »
  let swipeAdded = 0;

  // Jeux proposés pour les consoles du profil (ou la console filtrée), en alternant les consoles
  let deckAll = false, swipeLock = [];
  // Profil de goûts : moyenne des axes des jeux joués (les plus récents comptent)
  function gouts() {
    const joues = db.games.filter(g => g.statut === 'joue').sort((a, b) => b.ajout - a.ajout).slice(0, 30);
    if (!joues.length) return null;
    const p = Object.fromEntries(AXES.map(a => [a.id, 0]));
    let n = 0;
    joues.forEach(g => { const ax = axesOf(g); if (!Object.values(ax).some(Boolean)) return; n++; AXES.forEach(a => { p[a.id] += ax[a.id]; }); });
    if (!n) return null;
    AXES.forEach(a => { p[a.id] /= n; });
    return p;
  }
  function ordonner(list) {
    const P = gouts();
    const ax = list.map(g => axesOf(g));
    const principal = a => { let best = 'aucun', v = 0; AXES.forEach(x => { if (a[x.id] > v) { v = a[x.id]; best = x.id; } }); return best; };
    // pas encore de goûts : on alterne les familles de jeux pour montrer de tout dès les premières cartes
    if (!P) {
      const groupes = new Map();
      list.forEach((g, i) => { const k = principal(ax[i]); if (!groupes.has(k)) groupes.set(k, []); groupes.get(k).push(g); });
      const out = [], gs = [...groupes.values()];
      for (let i = 0; out.length < list.length; i++) gs.forEach(l => { if (l[i]) out.push(l[i]); });
      return out;
    }
    // ensuite : ressemblance avec ce que tu as joué, en gardant un peu de popularité et de découverte
    const sc = list.map((g, i) => ({ g, s: AXES.reduce((t, a) => t + ax[i][a.id] * P[a.id], 0) + (1 - i / list.length) * .35 + (i % 5 === 4 ? .25 : 0) }));
    return sc.sort((a, b) => b.s - a.s).map(x => x.g);
  }
  function deck(only) {
    const D = window.DECOUVERTE || {};
    const cons = only !== undefined ? (only ? [only] : (deckAll ? Object.keys(D) : (profil ? profil.consoles : []))) : filtre ? [filtre] : deckAll ? Object.keys(D) : (profil ? profil.consoles : []);
    const have = new Set(db.games.map(g => norm(g.titre)));
    const seen = new Set((profil && profil.vus) || []);
    const lists = cons.map(c => (D[c] || []).map(([titre, annee, cover]) => ({ titre, annee, cover: cover.startsWith('steam:') ? steam(cover.slice(6)) : cover, console: c })));
    const out = [], used = new Set();
    const max = Math.max(0, ...lists.map(l => l.length));
    for (let i = 0; i < max; i++) {
      for (const l of lists) {
        const g = l[i];
        if (!g) continue;
        const k = norm(g.titre);
        if (have.has(k) || seen.has(k) || used.has(k)) continue;
        used.add(k);
        out.push(g);
      }
    }
    if (only !== undefined) return out;
    // les cartes déjà posées sur la pile ne bougent pas
    const ord = ordonner(out), fixes = swipeLock.map(t => ord.find(g => norm(g.titre) === t)).filter(Boolean);
    return [...fixes, ...ord.filter(g => !fixes.includes(g))];
  }

  // Jaquettes Steam en double définition quand elles existent
  const hd = src => String(src).replace(/library_600x900\.jpg$/, 'library_600x900_2x.jpg');
  function swipeCard(g, pos) {
    const c = consoleById(g.console);
    return `<article class="sw-card" data-t="${esc(norm(g.titre))}" data-pos="${pos}"${pos ? ' aria-hidden="true"' : ''}>
      <div class="cover"><div class="cover-empty">${esc(g.titre)}</div><img src="${esc(hd(g.cover))}"${/library_600x900_2x/.test(hd(g.cover)) ? ` data-sd="${esc(g.cover)}"` : ''} alt="" draggable="false"${pos > 1 ? ' loading="lazy"' : ''}></div>
      <div class="sw-info">
        <h2>${esc(g.titre)}</h2>
        <p>${g.annee ? `<span>${g.annee}</span>` : ''}${c ? `<span class="sw-cons"><img src="${esc(c.img)}" alt="" draggable="false">${esc(c.nom)}</span>` : ''}</p>
      </div>
      <span class="stamp stamp-yes" aria-hidden="true">Joué</span>
      <span class="stamp stamp-no" aria-hidden="true">Pas joué</span>
      <span class="stamp stamp-later" aria-hidden="true">À jouer</span>
    </article>`;
  }

  // Note du dernier jeu marqué « Joué » et pied de page (compteurs, annuler)
  function swRateHtml() {
    const h = swipeHist[swipeHist.length - 1], lg = h && h.dir === 'right' && byId(h.id);
    if (!lg) return '';
    const n = lg.note || 0;
    const cs = profil && profil.consoles.length > 1 ? profil.consoles.map(consoleById).filter(Boolean) : [];
    return `<div class="sw-rate" data-sw-id="${esc(lg.id)}"><span>Ta note pour <b>${esc(lg.titre)}</b> ?</span><span class="sw-stars">${[1, 2, 3, 4, 5].map(v => `<button type="button" class="${n >= v ? 'on' : ''}" data-sw-rate="${v}" aria-label="${v} étoile${v > 1 ? 's' : ''}">★</button>`).join('')}</span>${cs.length ? `<span class="sw-cons-pick" role="group" aria-label="Sur quelle console ?">${cs.map(c => `<button type="button" data-sw-cons="${c.id}" aria-pressed="${consoleOf(lg) === c.id}" title="${esc(c.nom)}"><img src="${esc(c.img)}" alt="${esc(c.nom)}"></button>`).join('')}</span>` : ''}</div>`;
  }
  function swFootHtml(d) {
    const n = (x, one, many) => `${x} ${x > 1 ? many : one}`;
    return `<button type="button" class="btn btn-ghost sw-undo" data-undo${swipeHist.length ? '' : ' disabled'}>${icon('undo')}Annuler</button><span>${n(d.length, 'jeu', 'jeux')} à voir${swipeAdded ? ` · ${n(swipeAdded, 'ajouté', 'ajoutés')}` : ''}</span>`;
  }
  // Passe au jeu suivant sans tout redessiner : les cartes remontent, le fond change en fondu
  function advanceSwipe() {
    const v = $('#view'), stack = v.querySelector('.swipe-stack');
    if (stack) swipeLock = [...stack.querySelectorAll('.sw-card:not(.gone)')].sort((a, b) => a.dataset.pos - b.dataset.pos).map(c => c.dataset.t);
    const d = deck();
    if (!stack || !d.length) return renderSwipe(v);
    const cards = [...stack.querySelectorAll('.sw-card:not(.gone)')].sort((a, b) => a.dataset.pos - b.dataset.pos);
    const same = cards.every((c, i) => d[i] && c.dataset.t === norm(d[i].titre));
    if (!same) return renderSwipe(v, true);
    cards.forEach((c, i) => { c.dataset.pos = i; if (i) c.setAttribute('aria-hidden', 'true'); else c.removeAttribute('aria-hidden'); });
    for (let i = cards.length; i < Math.min(3, d.length); i++) {
      const tmp = document.createElement('div');
      tmp.innerHTML = swipeCard(d[i], i);
      const el = tmp.firstElementChild;
      el.classList.add('incoming');
      stack.prepend(el);
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('incoming')));
    }
    const amb = v.querySelector('.swipe-amb'), old = amb && amb.querySelector('img:last-child');
    if (amb && (!old || old.getAttribute('src') !== d[0].cover)) {
      const im = document.createElement('img');
      im.alt = ''; im.src = d[0].cover; im.className = 'amb-in';
      amb.appendChild(im);
      requestAnimationFrame(() => requestAnimationFrame(() => im.classList.remove('amb-in')));
      setTimeout(() => { [...amb.querySelectorAll('img')].slice(0, -1).forEach(x => x.remove()); }, 700);
    }
    swipeLock = d.slice(0, 3).map(g => norm(g.titre));
    const slot = v.querySelector('.sw-rate-slot');
    if (slot) slot.innerHTML = swRateHtml();
    const foot = v.querySelector('.swipe-foot');
    if (foot) foot.innerHTML = swFootHtml(d);
    refreshCounts();
    markLoaded(v);
  }
  function renderSwipe(v, promote) {
    const d = deck();
    const n = (x, one, many) => `${x} ${x > 1 ? many : one}`;
    const undo = `<button type="button" class="btn btn-ghost sw-undo" data-undo${swipeHist.length ? '' : ' disabled'}>${icon('undo')}Annuler</button>`;
    if (!d.length) {
      v.innerHTML = `<section class="swipe swipe-end">
        <div class="swipe-done">
          <h1>C’est tout pour ${filtre ? esc(consoleById(filtre).nom) : 'tes consoles'}</h1>
          <p>${swipeAdded ? `Tu as ajouté ${n(swipeAdded, 'jeu', 'jeux')}. ` : ''}Il ne reste plus de jeux à te proposer.</p>
          <div class="swipe-end-actions"><a class="btn btn-main btn-lg" href="#top">Classer mon top</a>${!deckAll && !filtre ? '<button type="button" class="btn btn-ghost" data-deck-all>Voir des jeux d’autres consoles</button>' : ''}<a class="btn btn-ghost" href="#joues">Voir mes jeux</a></div>
          ${undo}
        </div></section>`;
      return;
    }
    const top = d[0];
    swipeLock = d.slice(0, 3).map(g => norm(g.titre));
    v.innerHTML = `<section class="swipe" aria-labelledby="sw-title">
      <div class="swipe-head">
        <h1 id="sw-title">Tu y as joué ?</h1>
        <p>Glisse à droite si oui, à gauche sinon. Vers le haut pour le garder dans À jouer.</p>
        <button type="button" class="btn btn-main sw-finish" data-finish>J’ai fini ${icon('right')}</button>
      </div>
      <div class="swipe-stage">
        <div class="swipe-amb" aria-hidden="true"><img src="${esc(top.cover)}" alt=""></div>
        <div class="swipe-stack${promote ? ' promote' : ''}" aria-live="polite">${d.slice(0, 3).map((g, i) => swipeCard(g, i)).reverse().join('')}</div>
      </div>
      <div class="sw-rate-slot">${swRateHtml()}</div>
      <div class="swipe-actions">
        <button type="button" class="sw-btn sw-no" data-swipe="left" aria-label="Pas joué" data-l="Pas joué">${icon('x')}</button>
        <button type="button" class="sw-btn sw-later" data-swipe="up" aria-label="À jouer" data-l="À jouer">${icon('mark')}</button>
        <button type="button" class="sw-btn sw-yes" data-swipe="right" aria-label="Joué" data-l="Joué">${icon('check')}</button>
      </div>
      <div class="swipe-foot">${swFootHtml(d)}</div>
    </section>`;
    markLoaded(v);
  }

  function commitSwipe(dir, g) {
    const k = norm(g.titre);
    if (profil) { profil.swipes = num(profil.swipes) + 1; if (dir !== 'left' && apres(Date.now())) { const mk = moisCle(); profil.swipesMois = { ...(profil.swipesMois || {}), [mk]: num((profil.swipesMois || {})[mk]) + 1 }; } persistProfil(); }
    if (dir === 'left') {
      profil.vus = [...(profil.vus || []), k];
      saveProfil();
      swipeHist.push({ dir, k });
    } else {
      const base = k.replace(/ /g, '-') || 'jeu';
      let id = base, i = 2;
      while (byId(id)) id = `${base}-${i++}`;
      db.games.push({ id, titre: g.titre, annee: g.annee || null, cover: g.cover, statut: dir === 'right' ? 'joue' : 'a-jouer', note: null, critique: '', ajout: Date.now(), console: g.console });
      save();
      swipeAdded++;
      swipeHist.push({ dir, id });
    }
  }

  function undoSwipe() {
    const h = swipeHist.pop();
    if (!h) return;
    if (h.dir === 'left') { profil.vus = (profil.vus || []).filter(x => x !== h.k); saveProfil(); }
    else { db.games = db.games.filter(g => g.id !== h.id); db.top = db.top.filter(x => x !== h.id); save(); swipeAdded = Math.max(0, swipeAdded - 1); }
    render();
  }

  let flying = false;
  const flyFile = [];
  function fly(dir, card) {
    if (flying) { if (!card && flyFile.length < 4) flyFile.push(dir); return; }
    const g = deck()[0];
    card = card || document.querySelector('.sw-card[data-pos="0"]');
    if (!g || !card) return;
    flying = true;
    play(dir === 'right' ? 'yes' : dir === 'left' ? 'no' : 'later');
    card.classList.add('show-' + dir);
    const w = card.offsetWidth;
    const to = dir === 'right' ? `translate(${w * 1.6}px, 40px) rotate(18deg)` : dir === 'left' ? `translate(${-w * 1.6}px, 40px) rotate(-18deg)` : `translate(0, ${-w * 1.9}px)`;
    if (reduceMotion.matches) { commitSwipe(dir, g); flying = false; renderSwipe($('#view')); updateCounts(); return; }
    card.classList.add('gone');
    card.removeAttribute('data-pos');
    card.style.transition = 'transform .42s cubic-bezier(.3,.6,.4,1), opacity .42s';
    card.style.transform = to;
    card.style.opacity = '0';
    commitSwipe(dir, g);
    advanceSwipe();
    updateCounts();
    setTimeout(() => card.remove(), 450);
    setTimeout(() => { flying = false; if (flyFile.length && view === 'decouvrir') fly(flyFile.shift()); }, 230);
  }

  function updateCounts() {
    const el = document.querySelector('[data-count="decouvrir"]');
    if (el) el.textContent = deck().length || '';
  }

  // Geste : souris ou doigt sur la carte du dessus
  let sw = null;
  $('#view').addEventListener('pointerdown', e => {
    const card = e.target.closest('.sw-card[data-pos="0"]');
    if (!card || flying || e.button > 0) return;
    sw = { card, pid: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 };
    try { card.setPointerCapture(e.pointerId); } catch (err) { /* pointeur déjà relâché */ }
    card.style.transition = 'none';
  });
  $('#view').addEventListener('pointermove', e => {
    if (!sw || e.pointerId !== sw.pid) return;
    sw.dx = e.clientX - sw.x0; sw.dy = e.clientY - sw.y0;
    sw.card.style.transform = `translate(${sw.dx}px, ${sw.dy}px) rotate(${sw.dx / 18}deg)`;
    const up = sw.dy < -40 && Math.abs(sw.dx) < Math.abs(sw.dy);
    sw.card.style.setProperty('--yes', up ? 0 : Math.max(0, Math.min(1, sw.dx / 110)));
    sw.card.style.setProperty('--no', up ? 0 : Math.max(0, Math.min(1, -sw.dx / 110)));
    sw.card.style.setProperty('--later', up ? Math.min(1, -sw.dy / 130) : 0);
  });
  function swipeEnd(e) {
    if (!sw || e.pointerId !== sw.pid) return;
    const { card, dx, dy } = sw;
    sw = null;
    if (dx > 110) return fly('right', card);
    if (dx < -110) return fly('left', card);
    if (dy < -130 && Math.abs(dx) < Math.abs(dy)) return fly('up', card);
    card.style.transition = 'transform .35s cubic-bezier(.2,1.4,.4,1)';
    card.style.transform = '';
    ['--yes', '--no', '--later'].forEach(p => card.style.removeProperty(p));
  }
  $('#view').addEventListener('pointerup', swipeEnd);
  $('#view').addEventListener('pointercancel', swipeEnd);
  $('#view').addEventListener('click', e => {
    const sc = e.target.closest('[data-sw-cons]');
    if (sc) {
      const g = byId(sc.closest('[data-sw-id]').dataset.swId);
      if (!g) return;
      g.console = sc.dataset.swCons; play('tick'); save();
      sc.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === sc));
      refreshCounts();
      return;
    }
    const sr = e.target.closest('[data-sw-rate]');
    if (sr) {
      const g = byId(sr.closest('[data-sw-id]').dataset.swId), v = Number(sr.dataset.swRate);
      if (!g) return;
      g.note = g.note === v ? null : v;
      play('star', g.note || 0); save();
      sr.parentNode.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', (g.note || 0) >= i + 1));
      return;
    }
    const b = e.target.closest('[data-swipe]');
    if (b) return fly(b.dataset.swipe);
    if (e.target.closest('[data-undo]')) undoSwipe();
    if (e.target.closest('[data-finish]')) { play('select'); location.hash = db.games.some(g => g.statut === 'joue') ? '#top' : '#joues'; return; }
    if (e.target.closest('[data-deck-all]')) { deckAll = true; play('select'); animateNext = true; render(); updateCounts(); }
  });
  document.addEventListener('keydown', e => {
    if (view !== 'decouvrir' || dlg.open || !$('#onb').hidden || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    const dir = { ArrowRight: 'right', ArrowLeft: 'left', ArrowUp: 'up' }[e.key];
    if (dir) { e.preventDefault(); fly(dir); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undoSwipe(); }
  });


  /* =====================================================================
     Partager son top : une image prête pour les réseaux et un lien qui s'ouvre sans compte
     ===================================================================== */
  async function imageTop() {
    await document.fonts.ready;
    const W = 1080, H = 1350, P = palette();
    const games = db.top.map(byId).filter(Boolean).slice(0, TOP_MAX);
    const ims = await Promise.all(games.map(g => loadImg(g.cover)));
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    drawBack(x, W, H, P, ims[0], 0, 1);
    brand(x, W, H, P, '', 1);
    txt(x, 'Mon top ' + games.length, 70, 230, FONT(700, 84), P.TX, 1, 'left');
    if (profil && profil.pseudo) txt(x, 'par ' + profil.pseudo, 72, 285, FONT(500, 34), P.TX2, 1, 'left');
    const cw = 178, ch = 267, gap = 23, x0 = (W - (5 * cw + 4 * gap)) / 2;
    games.forEach((g, i) => {
      const col = i % 5, row = Math.floor(i / 5);
      const X = x0 + col * (cw + gap), Y = 350 + row * (ch + 120);
      coverAt(x, ims[i], X, Y, cw, ch, 14, P, g.titre);
      // numéro de la place, doré, argenté, bronze puis sobre
      const med = ['#f2c94c', '#cfd5de', '#d08a52'][i] || P.TX;
      x.save(); x.beginPath(); x.arc(X + 30, Y + ch - 30, 24, 0, Math.PI * 2); x.fillStyle = 'rgba(0,0,0,.72)'; x.fill();
      x.lineWidth = 3; x.strokeStyle = med; x.stroke(); x.restore();
      txt(x, String(i + 1), X + 30, Y + ch - 20, FONT(800, 26), med);
      x.font = FONT(600, 22);
      let t = g.titre;
      while (x.measureText(t).width > cw && t.length > 3) t = t.slice(0, -2);
      if (t !== g.titre) t = t.trim() + '…';
      txt(x, t, X + cw / 2, Y + ch + 36, FONT(600, 22), P.TX);
      if (g.note) txt(x, stars(g.note), X + cw / 2, Y + ch + 68, FONT(500, 22), P.AC);
    });
    txt(x, 'Fais le tien sur GameAURA', W / 2, H - 70, FONT(600, 32), P.TX2);
    return new Promise(res => { try { c.toBlob(b => res(b), 'image/png'); } catch (e) { res(null); } });
  }
  function lienTop() {
    const handle = lsGet('gameaura.handle'), pub = lsGet('gameaura.public') === '1';
    if (session && handle && pub) return location.href.split('#')[0] + '#u/' + handle;
    return shareLink({ titre: `Top ${db.top.length}`, desc: '', items: db.top });
  }
  let partageOuvert = false;
  async function partagerTop() {
    if (partageOuvert || db.top.length < 3) return;
    // les trophées et niveaux gagnés en même temps passent d'abord
    if (annEnCours || annFile.length || document.querySelector('.ann')) { setTimeout(partagerTop, 700); return; }
    partageOuvert = true;
    if (profil) { profil.topPartage = db.top.join(','); persistProfil(); }
    const ov = document.createElement('div');
    ov.className = 'ptop';
    ov.innerHTML = `<div class="ptop-dim" data-ptop-close></div><div class="ptop-in" role="dialog" aria-modal="true" aria-labelledby="ptop-t">
      <div class="ptop-img"><span class="ptop-load">Préparation de l’image…</span></div>
      <div class="ptop-t"><h2 id="ptop-t">${db.top.length >= TOP_MAX ? 'Ton top 10 est prêt' : 'Ton top prend forme'}</h2>
        <p>Envoie-le à tes amis : ils voient ton classement et peuvent faire le leur.</p>
        <div class="ptop-btns">
          ${navigator.share ? '<button type="button" class="btn btn-main" data-ptop="share">Partager</button>' : ''}
          <button type="button" class="btn ${navigator.share ? 'btn-ghost' : 'btn-main'}" data-ptop="lien">Copier le lien</button>
          <button type="button" class="btn btn-ghost" data-ptop="image">Télécharger l’image</button>
        </div>
        <button type="button" class="ptop-plus-tard" data-ptop-close>Plus tard</button>
      </div></div>`;
    document.body.appendChild(ov);
    document.body.classList.add('qr-open');
    requestAnimationFrame(() => ov.classList.add('on'));
    play('gold');
    const fermer = () => { ov.classList.remove('on'); document.body.classList.remove('qr-open'); setTimeout(() => ov.remove(), 250); partageOuvert = false; document.removeEventListener('keydown', esc_); };
    const esc_ = e => { if (e.key === 'Escape') fermer(); };
    document.addEventListener('keydown', esc_);
    let blob = null;
    imageTop().then(b => {
      blob = b;
      const box = ov.querySelector('.ptop-img');
      if (b) box.innerHTML = `<img src="${URL.createObjectURL(b)}" alt="Image de ton top">`;
      else { box.innerHTML = '<span class="ptop-load">Image indisponible (jaquettes protégées). Le lien marche quand même.</span>'; const bi = ov.querySelector('[data-ptop="image"]'); if (bi) bi.hidden = true; }
    });
    ov.addEventListener('click', async e => {
      if (e.target.closest('[data-ptop-close]')) return fermer();
      const b = e.target.closest('[data-ptop]');
      if (!b) return;
      const url = lienTop(), texte = `Mon top ${db.top.length} sur GameAURA`;
      if (b.dataset.ptop === 'lien') {
        try { await navigator.clipboard.writeText(url); toast('Lien copié. Envoie-le à tes amis.'); play('yes'); }
        catch (err) { ask({ titre: 'Ton lien', texte: 'Copie-le et envoie-le à tes amis.', valeur: url, copie: true }); }
      } else if (b.dataset.ptop === 'image') {
        if (blob) { download(blob, 'gameaura-top.png'); play('yes'); }
      } else if (b.dataset.ptop === 'share') {
        const fichier = blob && new File([blob], 'gameaura-top.png', { type: 'image/png' });
        const data = fichier && navigator.canShare && navigator.canShare({ files: [fichier] }) ? { files: [fichier], text: texte + ' ' + url } : { title: texte, text: texte, url };
        try { await navigator.share(data); play('yes'); } catch (err) { /* partage annulé */ }
      }
    });
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-share-top]')) partagerTop(); });
  // Quand le top vient d'être complété, on propose de le partager (une fois par version du top)
  let topAvant = null;
  function verifierTopComplet() {
    const n = db.top.length;
    if (topAvant !== null && topAvant < TOP_MAX && n >= TOP_MAX && profil && profil.topPartage !== db.top.join(',')) setTimeout(partagerTop, 1400);
    topAvant = n;
  }

  /* =====================================================================
     Collections : classements et listes personnelles, partageables par lien
     ===================================================================== */
  const COL_IDEES = ['Top jeux narratifs', 'Top bandes-son', 'Top antagonistes', 'Top mondes ouverts', 'Top direction artistique', 'Les jeux qui m’ont marqué', 'Mes jeux indépendants préférés', 'À jouer avant 2027'];
  const colById = id => (db.collections || []).find(c => c.id === id);
  let colId = null, sharedData = null;

  function newCollection(titre) {
    db.collections = db.collections || [];
    const base = norm(titre).replace(/ /g, '-') || 'collection';
    let id = base, i = 2;
    while (colById(id)) id = `${base}-${i++}`;
    db.collections.unshift({ id, titre, desc: '', items: [], notes: {}, cree: Date.now() });
    save();
    return id;
  }

  // Petit éventail de jaquettes pour représenter une collection
  function fanHtml(ids) {
    const gs = ids.map(byId).filter(Boolean).slice(0, 3);
    if (!gs.length) return '<div class="fan fan-empty" aria-hidden="true"><span></span><span></span><span></span></div>';
    return `<div class="fan" aria-hidden="true">${gs.map((g, i) => `<span style="--k:${i}">${g.cover ? `<img src="${esc(g.cover)}" alt="" loading="lazy">` : `<b>${esc(g.titre)}</b>`}</span>`).join('')}</div>`;
  }

  function renderCollections(v) {
    const cols = db.collections || [];
    const n = (x, one, many) => `${x} ${x > 1 ? many : one}`;
    v.innerHTML = `<section class="page">
      <header class="page-head">
        <div><h1>Collections</h1><p>Tes classements et tes listes, à ta façon. Chaque collection se partage par un lien.</p></div>
        <button type="button" class="btn btn-main" data-col-new>Nouvelle collection</button>
      </header>
      ${cols.length ? `<ul class="col-grid">${cols.map((c, i) => `<li style="--i:${i}"><a class="col-card" href="#collection/${encodeURIComponent(c.id)}">
          ${fanHtml(c.items)}
          <span class="col-t">${esc(c.titre)}</span>
          <span class="col-n">${n(c.items.length, 'jeu', 'jeux')}</span>
        </a></li>`).join('')}</ul>` : emptyHtml('Aucune collection pour l’instant. Crée la première, ou pars d’une idée ci-dessous.')}
      <div class="idees"><h2>Idées</h2><div class="chips">${COL_IDEES.filter(t => !cols.some(c => c.titre === t)).map(t => `<button type="button" class="chip" data-col-idee="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>
    </section>`;
  }

  function colItemHtml(g, i, c) {
    return `<li data-id="${esc(g.id)}" style="--i:${Math.min(i, 12)}">
      ${card(g)}
      <div class="rank-n" aria-hidden="true">${i + 1}</div>
      <button type="button" class="rm" data-col-rm aria-label="Retirer ${esc(g.titre)} de la collection">${icon('x')}</button>
      <input class="col-note" data-col-note="${esc(g.id)}" maxlength="140" placeholder="Un mot sur ce choix" value="${esc((c.notes || {})[g.id] || '')}" aria-label="Commentaire pour ${esc(g.titre)}">
    </li>`;
  }

  function renderCollection(v) {
    const c = colById(colId);
    if (!c) { v.innerHTML = emptyHtml('Cette collection n’existe plus. <a href="#collections">Voir mes collections</a>.'); return; }
    const items = c.items.map(byId).filter(Boolean);
    const libre = db.games.filter(g => !c.items.includes(g.id));
    v.innerHTML = `<section class="page">
      <a class="back" href="#collections">${icon('left')}Collections</a>
      <header class="col-head">
        <input class="col-title" data-col-field="titre" value="${esc(c.titre)}" maxlength="80" aria-label="Titre de la collection">
        <textarea class="col-desc" data-col-field="desc" rows="2" maxlength="400" placeholder="Une description, si tu veux" aria-label="Description">${esc(c.desc || '')}</textarea>
        <div class="col-actions">
          <button type="button" class="btn btn-main" data-col-share>Copier le lien de partage</button>
          <button type="button" class="btn btn-ghost danger" data-col-del>Supprimer</button>
        </div>
      </header>
      ${items.length ? `<ol class="rank col-rank" data-col="${esc(c.id)}">${items.map((g, i) => colItemHtml(g, i, c)).join('')}</ol>`
        : emptyHtml('Collection vide. Ajoute des jeux de ta bibliothèque ci-dessous, puis glisse-les pour les classer.')}
      <section class="tray" aria-labelledby="col-add-t">
        <div class="tray-head"><h2 id="col-add-t">Ajouter depuis ta bibliothèque</h2><p>${libre.length ? 'Touche une jaquette pour l’ajouter à la fin.' : 'Tous tes jeux sont déjà dans cette collection.'}</p></div>
        ${libre.length ? `<ul class="tray-row">${libre.map((g, i) => `<li style="--i:${Math.min(i, 12)}"><button type="button" class="pick" data-col-add="${esc(g.id)}" aria-label="Ajouter ${esc(g.titre)}">${coverHtml(g)}<span class="pick-plus-b" aria-hidden="true">${icon('plus')}Ajouter</span><span class="pick-t">${esc(g.titre)}</span></button></li>`).join('')}</ul>` : ''}
      </section>
    </section>`;
  }

  // Lien de partage : la collection est entièrement contenue dans l'adresse
  const shortCover = u => { const m = (u || '').match(/steam\/apps\/(\d+)\/library_600x900/); return m ? 's' + m[1] : (u || ''); };
  const longCover = u => (/^s\d+$/.test(u) ? steam(u.slice(1)) : u);
  const b64e = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const b64d = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
  function shareLink(c) {
    const data = { t: c.titre, d: c.desc || '', p: profil ? profil.pseudo : '', i: c.items.map(byId).filter(Boolean).map(g => [g.titre, g.annee || 0, shortCover(g.cover), (c.notes || {})[g.id] || ''].filter((x, k) => k < 3 || x)) };
    return location.href.split('#')[0] + '#partage=' + b64e(JSON.stringify(data));
  }
  function renderShared(v) {
    let d = null;
    try { d = JSON.parse(b64d(sharedData || '')); } catch (e) { /* lien abîmé */ }
    if (!d || !Array.isArray(d.i)) { v.innerHTML = emptyHtml('Ce lien de collection est incomplet ou abîmé.'); return; }
    v.innerHTML = `<section class="page">
      <header class="col-head shared">
        <p class="kicker">${d.p ? `Collection de <b>${esc(d.p)}</b>` : 'Collection partagée'}</p>
        <h1>${esc(d.t)}</h1>
        ${d.d ? `<p class="col-desc-ro">${esc(d.d)}</p>` : ''}
        <div class="col-actions"><button type="button" class="btn btn-main" data-shared-import>Ajouter à mes collections</button></div>
      </header>
      <ol class="rank col-rank shared">${d.i.map(([titre, annee, cover, note], i) => `<li style="--i:${Math.min(i, 12)}">
        <div class="card"><div class="cover"><div class="cover-empty">${esc(titre)}</div>${cover ? `<img src="${esc(longCover(cover))}" alt="" loading="lazy">` : ''}</div><div class="card-t">${esc(titre)}</div></div>
        <div class="card-m"><span>${annee || ''}</span></div>
        <div class="rank-n" aria-hidden="true">${i + 1}</div>
        ${note ? `<p class="col-note-ro">${esc(note)}</p>` : ''}
      </li>`).join('')}</ol>
    </section>`;
    v.sharedPayload = d;
  }
  function importShared(d) {
    let added = 0;
    const id = newCollection(d.t);
    const c = colById(id);
    c.desc = d.d || '';
    d.i.forEach(([titre, annee, cover, note]) => {
      let g = db.games.find(x => norm(x.titre) === norm(titre));
      if (!g) {
        const base = norm(titre).replace(/ /g, '-') || 'jeu';
        let gid = base, k = 2;
        while (byId(gid)) gid = `${base}-${k++}`;
        g = { id: gid, titre, annee: annee || null, cover: longCover(cover || ''), statut: 'a-jouer', note: null, critique: '', ajout: Date.now(), console: /steam/.test(longCover(cover || '')) ? 'pc' : (profil && profil.consoles[0]) || 'pc' };
        db.games.push(g); added++;
      }
      c.items.push(g.id);
      if (note) c.notes[g.id] = note;
    });
    save();
    toast(added ? `Collection ajoutée. ${added} jeu${added > 1 ? 'x' : ''} rejoint${added > 1 ? 'nt' : ''} ta liste À jouer.` : 'Collection ajoutée à tes collections.');
    location.hash = '#collection/' + encodeURIComponent(id);
  }

  document.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('[data-col-new]')) {
      ask({ titre: 'Nouvelle collection', texte: 'Donne-lui un nom, tu pourras le changer ensuite.', valeur: 'Ma collection', ok: 'Créer' }).then(titre => {
        if (titre) { play('select'); location.hash = '#collection/' + encodeURIComponent(newCollection(titre)); }
      });
      return;
    }
    const idee = t.closest('[data-col-idee]');
    if (idee) { play('select'); location.hash = '#collection/' + encodeURIComponent(newCollection(idee.dataset.colIdee)); return; }
    const c = colById(colId);
    if (view === 'collection' && c) {
      const add = t.closest('[data-col-add]');
      if (add) { c.items.push(add.dataset.colAdd); flashId = add.dataset.colAdd; play('drop'); save(); render(); return; }
      const rm = t.closest('[data-col-rm]');
      if (rm) { const id = rm.closest('li').dataset.id; c.items = c.items.filter(x => x !== id); play('no'); save(); render(); return; }
      if (t.closest('[data-col-share]')) {
        const url = shareLink(c);
        (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(
          () => toast('Lien copié. Il s’ouvre tel quel sur ce site, sans compte.'),
          () => { ask({ titre: 'Lien de partage', texte: 'Copie ce lien pour partager ta collection.', valeur: url, ok: 'Copier', copie: true }); });
        play('select');
        return;
      }
      if (t.closest('[data-col-del]')) {
        ask({ titre: 'Supprimer la collection ?', texte: `« ${c.titre} » sera supprimée. Les jeux restent dans ta bibliothèque.`, ok: 'Supprimer', danger: true }).then(yes => {
          if (!yes) return;
          db.collections = db.collections.filter(x => x !== c); save();
          location.hash = '#collections';
        });
        return;
      }
    }
    if (t.closest('[data-shared-import]')) { const d = $('#view').sharedPayload; if (d) importShared(d); }
  });
  // Titre, description et petits mots : enregistrés pendant la frappe, sans redessiner la page
  document.addEventListener('input', e => {
    const c = colById(colId);
    if (!c || view !== 'collection') return;
    const f = e.target.dataset.colField, nid = e.target.dataset.colNote;
    if (f) { c[f] = f === 'titre' ? (e.target.value.trim() || 'Sans titre') : e.target.value; save(); }
    else if (nid) { c.notes = c.notes || {}; c.notes[nid] = e.target.value.trim(); save(); }
  });

  /* =====================================================================
     Gaming DNA : portrait calculé à partir des jeux joués, de leurs notes
     et de leurs genres (tags des joueurs Steam, genres Wikidata)
     ===================================================================== */
  const AXES = [
    { id: 'explo', nom: 'Exploration', types: ['L’Explorateur', 'L’Exploratrice', 'Âme d’exploration'], goût: 'les mondes à explorer', k: ['exploration', 'open world', 'metroidvania', 'sandbox', 'survival', 'space', 'open-world', 'action-adventure'] },
    { id: 'recit', nom: 'Narration', types: ['Le Conteur', 'La Conteuse', 'Amour des histoires'], goût: 'les histoires fortes où tes choix comptent', k: ['story rich', 'narrat', 'choices matter', 'visual novel', 'detective', 'mystery', 'rpg', 'role-playing', 'interactive fiction', 'lore', 'psychological', 'adventure game', 'great soundtrack?'] },
    { id: 'atmo', nom: 'Atmosphère', types: ['L’Esthète', 'L’Esthète', 'Œil d’esthète'], goût: 'les ambiances soignées aux univers marquants', k: ['atmospheric', 'beautiful', 'great soundtrack', 'dark', 'surreal', 'horror', 'hand-drawn', 'artistic', 'stylized', 'emotional', 'cinematic', 'gothic', 'dark fantasy'] },
    { id: 'defi', nom: 'Difficulté', types: ['Le Persévérant', 'La Persévérante', 'Goût du défi'], goût: 'le défi qui demande de persévérer', k: ['difficult', 'souls', 'roguelike', 'roguelite', 'precision platformer', 'bullet hell', 'permadeath'] },
    { id: 'action', nom: 'Action', types: ['Le Combattant', 'La Combattante', 'Esprit de combat'], goût: 'les combats nerveux', k: ['=action', 'action game', 'combat', 'shooter', 'fps', 'hack and slash', 'fighting', 'beat \'em up', 'racing', 'battle royale'] },
    { id: 'reflex', nom: 'Réflexion', types: ['Le Stratège', 'La Stratège', 'Esprit stratège'], goût: 'les énigmes à résoudre, la stratégie', k: ['puzzle', 'strategy', 'turn-based', 'management', 'tactical', 'city builder', 'automation', 'card', 'deckbuild', 'logic', 'investigation'] },
    { id: 'detente', nom: 'Détente', types: ['Le Flâneur', 'La Flâneuse', 'Esprit cosy'], goût: 'les jeux reposants, à savourer sans pression', k: ['relaxing', 'cozy', 'casual', 'farming', 'cute', 'life sim', 'wholesome', 'family friendly', 'life simulation', 'social simulation', 'colorful'] },
    { id: 'multi', nom: 'Jeu à plusieurs', types: ['L’Équipier', 'L’Équipière', 'Esprit d’équipe'], goût: 'jouer avec les autres', k: ['multiplayer', 'co-op', 'pvp', 'competitive', 'mmo', 'massively', 'team-based', 'battle royale', 'party game'] }
  ];
  // Traduction des tags les plus courants pour les explications
  const TAG_FR = { 'Atmospheric': 'atmosphérique', 'Exploration': 'exploration', 'Story Rich': 'histoire forte', 'Relaxing': 'reposant', 'Cozy': 'cosy', 'Difficult': 'difficile', 'Souls-like': 'soulslike', 'Puzzle': 'énigmes', 'Open World': 'monde ouvert', 'Metroidvania': 'metroidvania', 'Roguelike': 'roguelike', 'Roguelite': 'roguelite', 'Strategy': 'stratégie', 'Multiplayer': 'multijoueur', 'Co-op': 'coopération', 'Online Co-Op': 'coop en ligne', 'Great Soundtrack': 'bande-son marquante', 'Beautiful': 'très beau', 'Choices Matter': 'choix qui comptent', 'Casual': 'accessible', 'Action': 'action', 'Horror': 'horreur', 'Funny': 'drôle', 'Cute': 'mignon', 'Farming Sim': 'vie à la ferme', 'Detective': 'enquête', 'Mystery': 'mystère', 'Fantasy': 'fantasy', 'Sci-fi': 'science-fiction', 'Space': 'espace', 'Survival': 'survie', 'RPG': 'RPG', 'Platformer': 'plateformes', 'Hand-drawn': 'dessiné à la main', 'Pixel Graphics': 'pixel art', 'Short': 'court', 'Emotional': 'émouvant', 'Dark': 'sombre', 'Indie': 'indépendant', 'Adventure': 'aventure', 'Singleplayer': 'solo', 'PvP': 'joueur contre joueur', 'Competitive': 'compétitif', 'Turn-Based': 'tour par tour', 'Narration': 'narration', 'Fast-Paced': 'nerveux', 'Combat': 'combats' };
  const trTag = t => TAG_FR[t] || t.replace(/ video game$| game$/i, '');
  function tagsOf(g) {
    const G = window.GENRES || {};
    const m = (g.cover || '').match(/steam\/apps\/(\d+)\//);
    return (m && G['s' + m[1]]) || G['t' + norm(g.titre)] || [];
  }
  function axesOf(g) {
    const tags = tagsOf(g).map(t => t.toLowerCase());
    const out = {};
    AXES.forEach(a => {
      const hits = tags.filter(t => a.k.some(k => k[0] === '=' ? t === k.slice(1) : t.includes(k.replace('?', '')))).length;
      out[a.id] = hits ? Math.min(1, .55 + .15 * (hits - 1)) : 0;
    });
    return out;
  }
  function gamingDNA(list = db.games, min = 3) {
    const played = list.filter(g => g.statut === 'joue' && tagsOf(g).length);
    if (played.length < min) return null;
    const sum = Object.fromEntries(AXES.map(a => [a.id, 0]));
    let wsum = 0;
    const per = played.map(g => {
      const ax = axesOf(g), ti = db.top.indexOf(g.id);
      const w = (g.note ? g.note / 5 : .5) + (ti >= 0 ? (10 - ti) / 25 : 0);
      AXES.forEach(a => { sum[a.id] += ax[a.id] * w; });
      wsum += w;
      return { g, ax, w };
    });
    const scores = AXES.map(a => ({ ...a, v: Math.min(100, Math.round(sum[a.id] / wsum * 125)) })).sort((x, y) => y.v - x.v);
    const top3 = scores.slice(0, 3);
    const aff = per.map(p => ({ g: p.g, s: (p.ax[top3[0].id] * 2 + p.ax[top3[1].id]) * p.w })).sort((a, b) => b.s - a.s).slice(0, 4).map(x => x.g);
    return { scores, type: acc(...top3[0].types), phrase: `Tu sembles particulièrement apprécier ${top3[0].goût}, ${top3[1].goût} et ${top3[2].goût}.`, aff, n: played.length };
  }


  /* Illustrations des cartes du profil (dessinées pour le site) */
  const ILLUS = {
    pad: `<svg viewBox="0 0 160 120" aria-hidden="true"><defs><linearGradient id="il-pad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a3343"/><stop offset=".55" stop-color="#121722"/><stop offset="1" stop-color="#07090e"/></linearGradient><radialGradient id="il-stk" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#3a4558"/><stop offset="1" stop-color="#0b0e14"/></radialGradient></defs>
      <g transform="rotate(-22 100 90) translate(18 18)"><path d="M30 62C30 44 44 36 60 38h44c16-2 30 6 30 24l9 33c3 15-11 23-22 13l-14-14H54L40 108c-11 10-25 2-22-13Z" fill="url(#il-pad)" stroke="var(--sc)" stroke-opacity=".55" stroke-width="1.2"/>
      <path d="M36 50c6-8 16-10 26-9" stroke="#fff" stroke-opacity=".25" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M52 56h6v-6h6v6h6v6h-6v6h-6v-6h-6Z" fill="#05070b" stroke="#3b4658" stroke-width=".8"/>
      <circle cx="108" cy="52" r="4" fill="#0b0e14" stroke="#4a5568"/><circle cx="117" cy="60" r="4" fill="#0b0e14" stroke="#4a5568"/><circle cx="99" cy="60" r="4" fill="#0b0e14" stroke="#4a5568"/><circle cx="108" cy="68" r="4" fill="#0b0e14" stroke="#4a5568"/>
      <circle cx="68" cy="80" r="9" fill="url(#il-stk)" stroke="#05070b" stroke-width="2"/><circle cx="96" cy="80" r="9" fill="url(#il-stk)" stroke="#05070b" stroke-width="2"/></g></svg>`,
    flag: `<svg viewBox="0 0 160 120" aria-hidden="true"><defs><linearGradient id="il-mt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d3b33"/><stop offset="1" stop-color="#060c0a"/></linearGradient><radialGradient id="il-mist" cx=".7" cy=".55" r=".6"><stop offset="0" stop-color="var(--sc)" stop-opacity=".45"/><stop offset="1" stop-color="var(--sc)" stop-opacity="0"/></radialGradient></defs>
      <rect width="160" height="120" fill="url(#il-mist)"/>
      <path d="M0 120 30 96l16 8 22-26 14 12 18-30 16 20 14-10 30 26v24Z" fill="#0d1a16"/>
      <path d="M40 120 70 90l12 6 20-34 18 24 12-6 28 40Z" fill="url(#il-mt)" stroke="var(--sc)" stroke-opacity=".35" stroke-width=".8"/>
      <path d="M102 62 106 70 98 74 104 82" stroke="#cfe" stroke-opacity=".25" fill="none"/>
      <path d="M102 63V28" stroke="#c9d2cf" stroke-width="1.6"/><path d="M102 29c8 3 14-2 22 1v14c-8-3-14 2-22-1Z" fill="#0b1411" stroke="#2c4a42" stroke-width=".8"/></svg>`,
    boxes: `<svg viewBox="0 0 160 120" aria-hidden="true"><defs><linearGradient id="il-box" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a2414"/><stop offset=".5" stop-color="#4a3f22"/><stop offset="1" stop-color="#15120a"/></linearGradient></defs>
      ${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<g transform="translate(${44 + i * 15} ${18 + (i % 3) * 4}) rotate(${-14 + i * 3})"><rect width="13" height="110" rx="2" fill="url(#il-box)" stroke="var(--sc)" stroke-opacity="${.25 + (i % 3) * .15}" stroke-width=".8"/><rect x="3" y="12" width="7" height="34" rx="1" fill="#0a0904" opacity=".7"/><rect x="3" y="54" width="7" height="2" fill="var(--sc)" opacity=".5"/></g>`).join('')}</svg>`,
    pen: `<svg viewBox="0 0 160 120" aria-hidden="true"><defs><linearGradient id="il-pap" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a2c2c"/><stop offset="1" stop-color="#120c0c"/></linearGradient><linearGradient id="il-pen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a0a0a"/><stop offset=".5" stop-color="#3a3a3a"/><stop offset="1" stop-color="#0a0a0a"/></linearGradient></defs>
      <g transform="rotate(-12 90 90)"><path d="M30 60h110l8 60H22Z" fill="url(#il-pap)" stroke="#fff" stroke-opacity=".08"/>
      ${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${40 - i}  ${72 + i * 8}q14-4 28 0t28 0 28 0" stroke="#d8c8c0" stroke-opacity=".18" stroke-width="1.2" fill="none"/>`).join('')}</g>
      <g transform="rotate(-38 120 70)"><rect x="60" y="66" width="96" height="9" rx="4.5" fill="url(#il-pen)"/><path d="M60 66 44 70.5 60 75Z" fill="#c9a24a"/><rect x="120" y="65" width="4" height="11" fill="#c9a24a"/><rect x="64" y="67" width="80" height="1.5" fill="#fff" opacity=".2"/></g></svg>`,
    star: `<svg viewBox="0 0 160 120" aria-hidden="true"><defs><radialGradient id="il-glow" cx=".62" cy=".58" r=".45"><stop offset="0" stop-color="#ffcf6b" stop-opacity=".6"/><stop offset="1" stop-color="#ffcf6b" stop-opacity="0"/></radialGradient><linearGradient id="il-s1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe7a3"/><stop offset="1" stop-color="#b9781f"/></linearGradient><linearGradient id="il-s2" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6c45c"/><stop offset="1" stop-color="#7a4a12"/></linearGradient></defs>
      <rect width="160" height="120" fill="url(#il-glow)"/>
      <g transform="translate(100 72)"><path d="M0-46 12-14 46-14 18 6 28 40 0 20-28 40-18 6-46-14-12-14Z" fill="url(#il-s2)"/>
      <path d="M0-46 12-14 0 0Z M46-14 18 6 0 0Z M28 40 0 20 0 0Z M-28 40-18 6 0 0Z M-46-14-12-14 0 0Z" fill="url(#il-s1)"/>
      <path d="M0-46 12-14 46-14 18 6 28 40 0 20-28 40-18 6-46-14-12-14Z" fill="none" stroke="#fff2c8" stroke-opacity=".6" stroke-width=".8"/></g>
      ${[[60, 40], [140, 30], [70, 100], [148, 96], [122, 18]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${1 + i % 2}" fill="#ffe7a3" opacity=".8"/>`).join('')}</svg>`,
    cards: `<svg viewBox="0 0 160 120" aria-hidden="true"><defs><linearGradient id="il-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd9ee"/><stop offset="1" stop-color="#1b5e73"/></linearGradient></defs>
      ${[2, 1, 0].map(i => `<g transform="translate(${70 + i * 14} ${40 - i * 6}) rotate(${-14 + i * 7})"><rect width="72" height="96" rx="6" fill="#0b2430" stroke="var(--sc)" stroke-opacity="${.3 + (2 - i) * .2}"/><rect x="5" y="5" width="62" height="60" rx="3" fill="url(#il-sky)" opacity="${.45 + (2 - i) * .25}"/><path d="M5 65 22 40l10 12 14-22 21 35Z" fill="#0b2430" opacity=".85"/><rect x="9" y="72" width="40" height="4" rx="2" fill="#bde9f4" opacity=".35"/><rect x="9" y="80" width="28" height="3" rx="1.5" fill="#bde9f4" opacity=".2"/></g>`).join('')}</svg>`
  };

  /* =====================================================================
     Profil
     ===================================================================== */
  function renderProfil(v) {
    const p = profil || { pseudo: '' };
    const all = db.games, played = all.filter(g => g.statut === 'joue'), wish = all.filter(g => g.statut === 'a-jouer');
    const rated = played.filter(g => g.note), reviews = played.filter(g => g.critique && g.critique.trim());
    const avg = rated.length ? (rated.reduce((s, g) => s + g.note, 0) / rated.length) : 0;
    const fav = byId(db.top[0]);
    const byCons = {};
    all.forEach(g => { byCons[consoleOf(g)] = (byCons[consoleOf(g)] || 0) + 1; });
    const cons = Object.entries(byCons).sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ c: consoleById(id), n })).filter(x => x.c);
    const maxC = Math.max(1, ...cons.map(x => x.n));
    const dist = [1, 2, 3, 4, 5].map(s => rated.filter(g => Math.ceil(g.note) === s).length);
    const maxD = Math.max(1, ...dist);
    const dna = gamingDNA();
    const depuis = p.cree ? new Date(p.cree).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) : '';
    const stat = (n, l, href, invite, inviteHref) => (n === 0 || n === '–') && invite
      ? `<a class="stat stat-zero" href="${inviteHref || href || '#joues'}"><span>${l}</span><b>${invite}</b></a>`
      : `<a class="stat" ${href ? `href="${href}"` : ''}><b>${n}</b><span>${l}</span></a>`;
    v.innerHTML = `<section class="page profil">
      <header class="pf-head">
        <span class="avatar pf-av" data-avatar></span>
        <div class="pf-id"><h1>${esc(p.pseudo || 'Profil')}</h1>${depuis ? `<p>Sur GameAURA depuis ${depuis}</p>` : ''}</div>
        <div class="pf-btns">
          <button type="button" class="btn btn-main" data-reco>Je ne sais pas à quoi jouer</button>
          <button type="button" class="btn btn-ghost" data-profil>Thème et consoles</button>
        </div>
        <nav class="pf-links" aria-label="Ton parcours"><a href="#journal">Journal</a><a href="#wrapped">Ton année ${new Date().getFullYear()}</a><a href="#collections">Collections</a><a href="#critiques">Critiques</a></nav>
      </header>
      ${vitrineProfil()}
      <div class="pf-stats">
        ${[
          [played.length, 'Jeux joués', '#joues', 'Découvre des jeux', '#decouvrir', 'pad', '#4a9cff', 'premier', 'pad'],
          [all.filter(g => g.journal && g.journal.etat === 'termine').length, 'Jeux terminés', '#journal', 'Marque un jeu terminé', '#joues', 'check', '#2fd59b', 'fini5', 'flag'],
          [wish.length, 'À jouer', '#a-jouer', 'Garde des envies', '#decouvrir', 'mark', '#e9b949', '', 'boxes'],
          [reviews.length, 'Critiques', '#critiques', 'Écris un avis', '#joues', 'quote', '#ef4a5a', 'critique1', 'pen'],
          [avg ? avg.toFixed(1).replace('.', ',') : '–', 'Note moyenne', '#joues', 'Note tes jeux', '#joues', 'star', '#f0a83a', 'note20', 'star'],
          [(db.collections || []).length, 'Collections', '#collections', 'Crée une collection', '#collections', 'layers', '#3fc6e0', 'collection', 'cards']
        ].map(([n, l, href, invite, ihref, ic, c, tid, il], i) => {
          const t = TROPHEES.find(x => x.id === tid), got = t && profil && profil.trophees && profil.trophees[t.id];
          const zero = n === 0 || n === '–';
          return `<a class="stat pcard${zero ? ' pcard-go' : ''}" href="${zero ? ihref : href}" style="--sc:${c};--i:${i}">
            <span class="pcard-art">${ILLUS[il]}</span>
            <span class="pcard-ic pcard-ic-${ic}">${icon(ic)}</span>
            ${zero ? `<span class="pcard-arrow">${icon('right')}</span>` : ''}
            ${zero ? `<b class="pcard-t">${invite}</b>` : `<b class="pcard-n">${n}</b>`}
            <span class="pcard-sub">${zero && t && !got ? `${medal(t.rang, 'medal mini-m')}<span class="hint-l">Trophée à gagner</span><em>+${RANGS[t.rang].pts}</em>` : l}</span>
          </a>`;
        }).join('')}
      </div>

      <div class="pf-grid">
        <section class="pf-card pf-dna">
          <h2>Gaming DNA</h2>
          ${dna ? `<p class="dna-type">${dna.type}</p>
            <p class="dna-phrase">${dna.phrase}</p>
            <ul class="dna-bars">${dna.scores.map(a => `<li><span>${a.nom}</span><i style="--v:${a.v}"></i><b>${a.v}</b></li>`).join('')}</ul>
            <div class="dna-aff"><h3>Tes affinités</h3><div class="mini-row">${dna.aff.map(g => `<button type="button" class="mini" data-open="${esc(g.id)}" aria-label="${esc(g.titre)}">${coverHtml(g)}</button>`).join('')}</div></div>
            <p class="pf-src">Calculé à partir de ${dna.n} jeux joués, de tes notes et de leurs genres (tags des joueurs Steam, Wikidata).</p>`
            : `<p class="dna-wait">Ton empreinte apparaîtra quand tu auras joué à au moins 3 jeux dont on connaît le genre. <a href="#decouvrir">Découvre des jeux</a> pour l’enrichir.</p>`}
        </section>

        <section class="pf-card pf-fav">
          <h2>Jeu préféré</h2>
          ${fav ? `<button type="button" class="fav" data-open="${esc(fav.id)}">${coverHtml(fav)}<span class="fav-t">${esc(fav.titre)}</span><span class="fav-m">${fav.annee || ''}</span></button>` : `<p class="dna-wait">Classe un jeu en n°1 dans ton <a href="#top">Top</a>.</p>`}
        </section>

        <section class="pf-card pf-top">
          <h2>Top 10</h2>
          ${db.top.length ? `<ol class="mini-top">${db.top.slice(0, 10).map((id, i) => { const g = byId(id); return g ? `<li><span class="mt-n">${i + 1}</span><button type="button" class="mini" data-open="${esc(g.id)}" aria-label="${esc(g.titre)}">${coverHtml(g)}</button></li>` : ''; }).join('')}</ol>` : '<p class="dna-wait">Ton top est vide.</p>'}
        </section>

        <section class="pf-card">
          <h2>Plateformes</h2>
          <ul class="bars">${cons.map(x => `<li><img src="${esc(x.c.img)}" alt=""><span>${esc(x.c.nom)}</span><i style="--v:${Math.round(x.n / maxC * 100)}"></i><b>${x.n}</b></li>`).join('') || '<li>Aucun jeu</li>'}</ul>
        </section>

        <section class="pf-card">
          <h2>Tes notes</h2>
          ${rated.length ? `<div class="dist">${dist.map((n, i) => `<div class="dist-col"><i style="--v:${Math.round(n / maxD * 100)}"></i><b>${n}</b><span>${i + 1}★</span></div>`).join('')}</div>` : '<p class="dna-wait">Pas encore de note.</p>'}
        </section>
      </div>
    </section>`;
    v.querySelectorAll('[data-avatar]').forEach(el => paintAvatar(el, p));
  }

  /* =====================================================================
     « Je ne sais pas à quoi jouer » : 3 jeux de ta bibliothèque, avec la raison
     ===================================================================== */
  const MOODS = [
    { id: 'detente', nom: 'Me détendre', axes: { detente: 2, atmo: .6 } },
    { id: 'immersion', nom: 'M’immerger', axes: { recit: 1.6, atmo: 1.2, explo: 1 } },
    { id: 'defi', nom: 'Un défi', axes: { defi: 2, action: .6 } },
    { id: 'action', nom: 'De l’action', axes: { action: 2, multi: .3 } },
    { id: 'reflex', nom: 'Réfléchir', axes: { reflex: 2, recit: .4 } }
  ];
  let reco = { mood: 'immersion', qui: 'solo', cons: '', replay: false };
  function recommend() {
    const dna = gamingDNA(), m = MOODS.find(x => x.id === reco.mood);
    const pool = db.games.filter(g => (g.statut === 'a-jouer' || reco.replay) && (!reco.cons || consoleOf(g) === reco.cons));
    return pool.map(g => {
      const ax = axesOf(g), tags = tagsOf(g);
      let s = 0;
      Object.entries(m.axes).forEach(([a, w]) => { s += ax[a] * w; });
      // Critères principaux de l'envie (poids ≥ 1) : il faut en remplir au moins un
      const moodScore = Object.entries(m.axes).filter(([, w]) => w >= 1).reduce((acc, [k]) => acc + ax[k], 0);
      if (reco.qui === 'multi') s += ax.multi ? 1.5 : -2;
      if (reco.qui === 'solo' && ax.multi && !tags.some(t => /single/i.test(t))) s -= 1;
      if (dna) s += dna.scores.slice(0, 3).reduce((acc, a) => acc + ax[a.id] * (a.v / 100), 0) * .6;
      if (g.statut === 'a-jouer') s += .3;
      const matching = tags.filter(t => Object.keys(m.axes).some(a => AXES.find(x => x.id === a).k.some(k => t.toLowerCase().includes(k.replace('?', ''))))).slice(0, 3);
      const why = [];
      if (matching.length) why.push(`Correspond à ton envie : ${matching.map(trTag).join(', ')}.`);
      if (dna && ax[dna.scores[0].id]) why.push(`Proche de ton empreinte (${dna.scores[0].nom.toLowerCase()}).`);
      why.push(g.statut === 'a-jouer' ? 'Dans ta liste À jouer' + (consoleById(consoleOf(g)) ? `, sur ${consoleById(consoleOf(g)).nom}.` : '.') : (g.note ? `Tu l’as noté ${String(g.note).replace('.', ',')}/5 : une bonne occasion d’y revenir.` : 'Tu y as déjà joué : une bonne occasion d’y revenir.'));
      const r = { g, s, why, moodScore };
      r.multi = ax.multi;
      return r;
    }).filter(r => r.moodScore > 0 && (reco.qui !== 'multi' || r.multi > 0)) // envie et « à plusieurs » respectés
      .sort((a, b) => b.s - a.s).slice(0, 3);
  }
  function openReco() {
    let ov = $('.reco');
    if (!ov) { ov = document.createElement('div'); ov.className = 'reco'; document.body.appendChild(ov); }
    const consList = shownConsoles();
    const chip = (grp, val, label) => `<button type="button" class="chip" data-reco-set="${grp}" data-v="${val}" aria-pressed="${reco[grp] === val}">${label}</button>`;
    const res = recommend();
    ov.innerHTML = `<div class="reco-dim" data-reco-close></div>
      <div class="reco-panel" role="dialog" aria-modal="true" aria-labelledby="reco-t">
        <button type="button" class="icon-btn reco-x" data-reco-close aria-label="Fermer">${icon('x')}</button>
        <h2 id="reco-t">Je ne sais pas à quoi jouer</h2>
        <p class="reco-sub">Trois jeux de ta bibliothèque, choisis selon ton envie.</p>
        <div class="reco-q"><span>Envie</span><div class="chips">${MOODS.map(m => chip('mood', m.id, m.nom)).join('')}</div></div>
        <div class="reco-q"><span>Avec qui</span><div class="chips">${chip('qui', 'solo', 'Seul')}${chip('qui', 'multi', 'À plusieurs')}${chip('qui', 'any', 'Peu importe')}</div></div>
        ${consList.length > 1 ? `<div class="reco-q"><span>Sur</span><div class="chips">${chip('cons', '', 'Toutes')}${consList.map(c => chip('cons', c.id, esc(c.nom))).join('')}</div></div>` : ''}
        <label class="check reco-replay"><input type="checkbox" data-reco-replay ${reco.replay ? 'checked' : ''}><span>Inclure les jeux déjà joués</span></label>
        <ol class="reco-res">${res.length ? res.map((r, i) => `<li style="--i:${i}">
            <button type="button" class="mini" data-open="${esc(r.g.id)}" data-reco-close aria-label="${esc(r.g.titre)}">${coverHtml(r.g)}</button>
            <div><h3>${esc(r.g.titre)}</h3><p>${r.why.join(' ')}</p></div>
          </li>`).join('') : `<li class="reco-none">Aucun jeu ne correspond${reco.replay ? '' : ' dans ta liste À jouer'}. Essaie une autre envie, ${reco.replay ? '' : 'inclus les jeux déjà joués, '}ou <a href="#decouvrir" data-reco-close>découvre des jeux</a>.</li>`}</ol>
        <p class="pf-src">Basé sur les genres des jeux (tags des joueurs Steam, Wikidata) et sur ton Gaming DNA. La durée des jeux n’est pas connue.</p>
      </div>`;
    requestAnimationFrame(() => ov.classList.add('on'));
    document.body.classList.add('qr-open');
  }
  function closeReco() {
    const ov = $('.reco');
    if (!ov) return;
    ov.classList.remove('on');
    document.body.classList.remove('qr-open');
    setTimeout(() => ov.remove(), 250);
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-reco]')) { play('select'); openReco(); return; }
    const ov = e.target.closest('.reco');
    if (!ov) return;
    const set = e.target.closest('[data-reco-set]');
    if (set) { reco[set.dataset.recoSet] = set.dataset.v; play('tick'); openReco(); return; }
    if (e.target.closest('[data-reco-close]')) {
      const open = e.target.closest('[data-open]');
      closeReco();
      if (open) setTimeout(() => openGame(open.dataset.open), 260);
    }
  });
  document.addEventListener('change', e => { if (e.target.matches('[data-reco-replay]')) { reco.replay = e.target.checked; openReco(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('.reco')) closeReco(); });
  /* =====================================================================
     Journal : dates, état, moments, ressenti et capture, par jeu
     ===================================================================== */
  const ETATS = { 'en-cours': 'En cours', termine: 'Terminé', abandonne: 'Abandonné' };
  const fmtDate = (d, opts = { day: 'numeric', month: 'long', year: 'numeric' }) => d ? new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', opts) : '';
  const today = () => new Date().toISOString().slice(0, 10);
  const hasJournal = g => { const j = g.journal; return !!(j && (j.debut || j.fin || j.etat || j.moment || j.perso || j.ressenti || j.capture || j.heures)); };

  function fillJournal(g) {
    const j = g.journal || {};
    form.j_debut.value = j.debut || '';
    form.j_fin.value = j.fin || '';
    form.j_moment.value = j.moment || '';
    form.j_perso.value = j.perso || '';
    form.j_ressenti.value = j.ressenti || '';
    form.j_heures.value = j.heures || '';
    form.j_rejoue.value = j.rejoue || '';
    form.j_sansGuide.checked = !!j.sansGuide;
    syncJournalUI(j);
    $('#journal-box').open = hasJournal(g);
  }
  function syncJournalUI(j) {
    document.querySelectorAll('[data-j-etat]').forEach(b => b.setAttribute('aria-pressed', j.etat === b.dataset.jEtat));
    $('#j-fin-l').textContent = j.etat === 'abandonne' ? 'Arrêté le' : 'Terminé le';
    const img = $('#j-cap-img');
    img.hidden = !j.capture;
    if (j.capture) img.src = j.capture; else img.removeAttribute('src');
    $('#j-cap-rm').hidden = !j.capture;
    $('#j-cap-add').textContent = j.capture ? 'Changer la capture' : 'Ajouter une capture';
  }
  function journalOf() { if (!editing.journal) editing.journal = {}; return editing.journal; }
  form.addEventListener('input', e => {
    if (!editing || !/^j_/.test(e.target.name || '')) return;
    const j = journalOf();
    j[e.target.name.slice(2)] = e.target.type === 'checkbox' ? e.target.checked : e.target.value.trim();
    save();
  });
  document.querySelectorAll('[data-j-etat]').forEach(b => b.addEventListener('click', () => {
    if (!editing) return;
    const j = journalOf(), v = b.dataset.jEtat;
    j.etat = j.etat === v ? '' : v;
    if ((j.etat === 'termine' || j.etat === 'abandonne') && !j.fin) { j.fin = today(); form.j_fin.value = j.fin; }
    if (j.etat === 'en-cours' && !j.debut) { j.debut = today(); form.j_debut.value = j.debut; }
    play(j.etat === 'termine' ? 'yes' : 'tick');
    syncJournalUI(j); save(); render();
  }));
  $('#j-cap-add').addEventListener('click', () => $('#j-cap-file').click());
  $('#j-cap-rm').addEventListener('click', () => { if (!editing) return; delete journalOf().capture; syncJournalUI(journalOf()); save(); });
  $('#j-cap-file').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f || !/^image\//.test(f.type) || !editing) return;
    const url = URL.createObjectURL(f), img = new Image(), g = editing;
    img.onload = () => {
      const k = Math.min(1, 720 / img.naturalWidth), c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const before = g.journal ? g.journal.capture : undefined;
      (g.journal = g.journal || {}).capture = c.toDataURL('image/jpeg', .72);
      try { localStorage.setItem(KEY, JSON.stringify(db)); }
      catch (err) { g.journal.capture = before; toast('Plus assez de place dans ce navigateur pour cette capture.'); return; }
      if (editing === g) syncJournalUI(g.journal);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  });

  function renderJournal(v) {
    const entries = db.games.filter(hasJournal).map(g => ({ g, j: g.journal, k: g.journal.fin || g.journal.debut || '' }))
      .sort((a, b) => (b.k || '0').localeCompare(a.k || '0'));
    const done = entries.filter(e => e.j.etat === 'termine').length, quit = entries.filter(e => e.j.etat === 'abandonne').length, now = entries.filter(e => e.j.etat === 'en-cours').length;
    let lastMonth = null;
    const rows = entries.map((e, i) => {
      const month = e.k ? fmtDate(e.k, { month: 'long', year: 'numeric' }) : 'Sans date';
      const head = month !== lastMonth ? `<li class="j-month">${month}</li>` : '';
      lastMonth = month;
      const j = e.j;
      const when = j.etat === 'termine' && j.fin ? `Terminé le ${fmtDate(j.fin)}` : j.etat === 'abandonne' ? `Abandonné${j.fin ? ' le ' + fmtDate(j.fin) : ''}` : j.etat === 'en-cours' ? `En cours${j.debut ? ' depuis le ' + fmtDate(j.debut) : ''}` : j.fin ? `Fini le ${fmtDate(j.fin)}` : j.debut ? `Commencé le ${fmtDate(j.debut)}` : '';
      const since = j.debut && (j.etat === 'termine' || j.etat === 'abandonne') ? ` · commencé le ${fmtDate(j.debut, { day: 'numeric', month: 'long' })}` : '';
      return head + `<li class="j-entry" style="--i:${Math.min(i, 10)}">
        <button type="button" class="mini" data-open="${esc(e.g.id)}" aria-label="${esc(e.g.titre)}">${coverHtml(e.g)}</button>
        <div class="j-body">
          <p class="j-when"><span class="j-etat j-${j.etat || 'aucun'}">${esc(when)}</span>${esc(since)}</p>
          <h3>${esc(e.g.titre)}</h3>
          ${j.ressenti ? `<blockquote>« ${esc(j.ressenti)} »</blockquote>` : ''}
          ${j.moment ? `<p class="j-line"><b>Moment préféré</b> ${esc(j.moment)}</p>` : ''}
          ${j.perso ? `<p class="j-line"><b>Personnage préféré</b> ${esc(j.perso)}</p>` : ''}
          ${j.capture ? `<img class="j-shot" src="${j.capture}" alt="Capture de ${esc(e.g.titre)}" loading="lazy">` : ''}
        </div>
      </li>`;
    }).join('');
    v.innerHTML = `<section class="page">
      <header class="page-head"><div><h1>Journal</h1><p>${entries.length ? `${done} terminé${done > 1 ? 's' : ''}, ${now} en cours, ${quit} abandonné${quit > 1 ? 's' : ''}.` : 'Ton parcours, jeu après jeu.'}</p></div></header>
      ${entries.length ? `<ol class="jlist">${rows}</ol>` : emptyHtml('Ton journal est vide. Ouvre un jeu, choisis « Fiche complète », puis la partie Journal : dates, moment préféré, ressenti après le générique, capture.')}
    </section>`;
  }

  /* =====================================================================
     Ton année : le bilan, et une image à partager
     ===================================================================== */
  let wrapYear = null;
  const yearOf = g => {
    const j = g.journal || {};
    if (j.fin) return Number(j.fin.slice(0, 4));
    if (j.debut) return Number(j.debut.slice(0, 4));
    return g.statut === 'joue' ? new Date(g.ajout).getFullYear() : null;
  };
  function wrappedData(y) {
    const games = db.games.filter(g => g.statut === 'joue' && yearOf(g) === y);
    if (!games.length) return null;
    const rated = games.filter(g => g.note).sort((a, b) => b.note - a.note);
    const finished = games.filter(g => g.journal && g.journal.etat === 'termine');
    const byCons = {};
    games.forEach(g => { byCons[consoleOf(g)] = (byCons[consoleOf(g)] || 0) + 1; });
    const cons = consoleById(Object.entries(byCons).sort((a, b) => b[1] - a[1])[0][0]);
    const dna = gamingDNA(games, 1);
    const found = rated.filter(g => new Date(g.ajout).getFullYear() === y);
    const low = [...rated].reverse().find(g => g.note <= 2.5);
    return { y, games, rated, finished, cons, dna, best: rated[0], discovery: found[0] && found[0] !== rated[0] ? found[0] : found[1], low, top5: rated.slice(0, 5) };
  }
  function renderWrapped(v) {
    const years = [...new Set(db.games.map(yearOf).filter(Boolean))].sort((a, b) => b - a);
    const y = wrapYear && years.includes(wrapYear) ? wrapYear : years[0];
    const w = y && wrappedData(y);
    if (!w) { v.innerHTML = `<section class="page"><header class="page-head"><div><h1>Ton année</h1></div></header>${emptyHtml('Pas encore de jeux joués à résumer.')}</section>`; return; }
    const tile = (label, g, extra = '') => g ? `<div class="wr-pick"><button type="button" class="mini" data-open="${esc(g.id)}" aria-label="${esc(g.titre)}">${coverHtml(g)}</button><div><span>${label}</span><b>${esc(g.titre)}</b>${extra}</div></div>` : '';
    v.innerHTML = `<section class="page">
      <header class="page-head"><div><h1>Ton année</h1><p>Le bilan de tes jeux, et une image à partager.</p></div>
        ${years.length > 1 ? `<div class="chips">${years.map(x => `<button type="button" class="chip" data-wrap-year="${x}" aria-pressed="${x === y}">${x}</button>`).join('')}</div>` : ''}</header>
      <div class="wr">
        <article class="wr-card" id="wr-card">
          <p class="wr-brand"><span class="brand-full">Game<b>AURA</b></span></p>
          <p class="wr-year">${y}</p>
          <div class="wr-big"><b>${w.games.length}</b><span>jeu${w.games.length > 1 ? 'x' : ''} joué${w.games.length > 1 ? 's' : ''}${w.finished.length ? `, dont ${w.finished.length} terminé${w.finished.length > 1 ? 's' : ''}` : ''}</span></div>
          ${tile('Le mieux noté', w.best, w.best ? starsHtml(w.best.note) : '')}
          ${w.dna ? `<div class="wr-row"><span>Ton style</span><b>${w.dna.type}</b><small>${w.dna.scores[0].nom}, ${w.dna.scores[1].nom.toLowerCase()}</small></div>` : ''}
          ${w.cons ? `<div class="wr-row"><span>Sur</span><b>${esc(w.cons.nom)}</b><img src="${esc(w.cons.img)}" alt=""></div>` : ''}
          ${tile('Meilleure découverte', w.discovery)}
          ${tile('Plus grosse déception', w.low, w.low ? starsHtml(w.low.note) : '')}
          ${w.top5.length > 1 ? `<div class="wr-top"><span>Ton classement de l’année</span><ol>${w.top5.map((g, i) => `<li><i>${i + 1}</i><button type="button" class="mini" data-open="${esc(g.id)}" aria-label="${esc(g.titre)}">${coverHtml(g)}</button></li>`).join('')}</ol></div>` : ''}
        </article>
        <aside class="wr-side">
          <button type="button" class="btn btn-main btn-lg wr-play" data-story-open>${icon('right')}Voir mon année</button>
          <p>Ton année en plusieurs écrans animés. Touche à droite pour avancer, garde le doigt appuyé pour faire pause.</p>
          <h3 class="wr-h">Partager</h3>
          <div class="wr-exp">
            <button type="button" class="btn btn-ghost" data-export="video">Vidéo 9:16<small>Instagram, TikTok</small></button>
            <button type="button" class="btn btn-ghost" data-export="story">Image story<small>Instagram, TikTok</small></button>
            <button type="button" class="btn btn-ghost" data-export="carre">Image carrée<small>Publication Instagram</small></button>
            <button type="button" class="btn btn-ghost" data-export="discord">Image 16:9<small>Discord</small></button>
          </div>
          <p class="pf-src">Compté à partir des dates de ton journal, sinon de la date d’ajout. Les heures et les parties recommencées se notent dans le journal de chaque jeu.</p>
        </aside>
      </div>
    </section>`;
  }
  /* =====================================================================
     Ton année en histoire : plusieurs écrans animés, dessinés sur un canvas.
     Le même dessin sert au lecteur plein écran, à la vidéo et aux images.
     ===================================================================== */
  const GENERIC_TAGS = /^(singleplayer|multiplayer|indie|action|adventure|great soundtrack|atmospheric|classic|free to play|early access|casual|3d|2d|colorful|third person|first-person|third-person|controller|family friendly|beautiful|story rich|open world|online co-op|co-op|pvp|e-sports|competitive|female protagonist|funny|cute|difficult|fantasy|sci-fi|.*video game.*)$/i;
  function storyData(y) {
    const w = wrappedData(y);
    if (!w) return null;
    const inYear = g => yearOf(g) === y;
    const discovered = db.games.filter(g => new Date(g.ajout).getFullYear() === y).length;
    const yearGames = db.games.filter(inYear);
    const hours = yearGames.reduce((s, g) => s + num(g.journal && g.journal.heures), 0);
    const goty = w.games.map(g => ({ g, ti: db.top.indexOf(g.id) })).sort((a, b) => (a.ti < 0 ? 99 : a.ti) - (b.ti < 0 ? 99 : b.ti) || (b.g.note || 0) - (a.g.note || 0))[0].g;
    const hard = w.games.map(g => ({ g, d: axesOf(g).defi })).filter(x => x.d > 0).sort((a, b) => b.d - a.d || (b.g.note || 0) - (a.g.note || 0))[0];
    const count = {};
    w.games.forEach(g => tagsOf(g).slice(0, 8).forEach(t => { if (!GENERIC_TAGS.test(t.trim())) count[t.trim()] = (count[t.trim()] || 0) + 1; }));
    const genre = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
    const replay = yearGames.filter(g => num(g.journal && g.journal.rejoue) > 0).sort((a, b) => num(b.journal.rejoue) - num(a.journal.rejoue))[0];
    const tro = Object.values((profil && profil.trophees) || {}).filter(ts => new Date(ts).getFullYear() === y).length;
    return { ...w, discovered, hours, goty, low: w.low && w.low !== goty ? w.low : null, hard: hard && hard.g !== goty ? hard.g : null, genre: genre && genre[1] >= 2 ? trTag(genre[0]) : null, replay, tro };
  }
  function storySlides(d) {
    const p = (n, one, many) => n > 1 ? many : one;
    const S = [{ k: 'intro' }];
    S.push({ k: 'stat', kick: 'Cette année, tu as découvert', n: d.discovered, label: p(d.discovered, 'jeu', 'jeux'), sub: 'ajoutés à ta ludothèque' });
    if (d.finished.length) S.push({ k: 'stat', kick: 'Et tu en as terminé', n: d.finished.length, label: p(d.finished.length, 'jeu', 'jeux'), sub: 'jusqu’au générique' });
    else S.push({ k: 'stat', kick: 'Tu as joué à', n: d.games.length, label: p(d.games.length, 'jeu', 'jeux'), sub: `en ${d.y}` });
    if (d.hours) S.push({ k: 'stat', kick: 'Au total', n: d.hours, label: p(d.hours, 'heure', 'heures'), sub: 'notées dans ton journal' });
    S.push({ k: 'game', kick: 'Ton jeu de l’année', g: d.goty, gold: true, sub: d.goty.note ? d.goty.note : null });
    if (d.low) S.push({ k: 'game', kick: 'Ta plus grosse déception', g: d.low, sub: d.low.note });
    if (d.hard) S.push({ k: 'game', kick: 'Ton jeu le plus difficile', g: d.hard, subText: 'Respect.' });
    if (d.replay) S.push({ k: 'game', kick: 'Le jeu auquel tu as le plus rejoué', g: d.replay, subText: `Recommencé ${num(d.replay.journal.rejoue)} fois` });
    if (d.genre) S.push({ k: 'text', kick: 'Ton genre dominant', word: d.genre.charAt(0).toUpperCase() + d.genre.slice(1) });
    if (d.dna) S.push({ k: 'text', kick: acc('Ton profil de joueur', 'Ton profil de joueuse', 'Ton profil'), word: d.dna.type, sub: `${d.dna.scores[0].nom}, ${d.dna.scores[1].nom.toLowerCase()}` });
    if (d.top5.length > 1) S.push({ k: 'list', kick: 'Ton classement de l’année', list: d.top5 });
    if (d.tro) S.push({ k: 'stat', kick: 'Et en chemin', n: d.tro, label: p(d.tro, 'trophée', 'trophées'), sub: 'gagnés sur GameAURA' });
    S.push({ k: 'outro' });
    return S;
  }
  const SLIDE_DUR = 4;

  // Images : jaquettes (HD si possible) et fonds flous mis en cache
  const imgCache = new Map();
  function loadImg(src) {
    if (!src) return Promise.resolve(null);
    if (imgCache.has(src)) return imgCache.get(src);
    const pr = new Promise(res => {
      const tryOne = (u, next) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => next ? tryOne(next) : res(null); im.src = u; };
      const big = hd(src);
      tryOne(big, big !== src ? src : null);
      setTimeout(() => res(null), 8000);
    });
    imgCache.set(src, pr);
    return pr;
  }
  const blurCache = new Map();
  function blurred(im, W, H) {
    const key = im.src + W + 'x' + H;
    if (blurCache.has(key)) return blurCache.get(key);
    const c = document.createElement('canvas'); c.width = W / 4; c.height = H / 4;
    const x = c.getContext('2d');
    x.filter = 'blur(14px) saturate(1.3)';
    const k = Math.max(c.width / im.width, c.height / im.height) * 1.2;
    x.drawImage(im, (c.width - im.width * k) / 2, (c.height - im.height * k) / 2, im.width * k, im.height * k);
    blurCache.set(key, c);
    return c;
  }

  const clamp01 = v => Math.max(0, Math.min(1, v));
  const easeOut = v => 1 - Math.pow(1 - clamp01(v), 3);
  const easeBack = v => { v = clamp01(v); const c = 1.7; return 1 + (c + 1) * Math.pow(v - 1, 3) + c * Math.pow(v - 1, 2); };
  function palette() {
    const cs = getComputedStyle(document.documentElement), col = n => cs.getPropertyValue(n).trim();
    return { BG: col('--bg') || '#0b0b0a', TX: col('--tx') || '#fff', TX2: col('--tx-2') || '#aaa', AC: col('--ac') || '#ff5b35', CARD: col('--card') || '#171716' };
  }
  const FONT = (w8, size) => `${w8} ${Math.round(size)}px "Instrument Sans", system-ui, sans-serif`;
  function wrapLines(x, text, maxW) {
    const words = String(text).split(' '), out = [];
    let line = '';
    words.forEach(wd => { const t = line ? line + ' ' + wd : wd; if (x.measureText(t).width > maxW && line) { out.push(line); line = wd; } else line = t; });
    if (line) out.push(line);
    return out;
  }
  function coverAt(x, im, X, Y, w, h, r, P, titre) {
    x.save(); x.beginPath(); x.roundRect(X, Y, w, h, r); x.clip();
    if (im) { const k = Math.max(w / im.width, h / im.height); x.drawImage(im, X + (w - im.width * k) / 2, Y + (h - im.height * k) / 2, im.width * k, im.height * k); }
    else { x.fillStyle = P.CARD; x.fillRect(X, Y, w, h); x.fillStyle = P.TX2; x.font = FONT(600, w / 9); x.textAlign = 'center'; wrapLines(x, titre || '', w * .8).forEach((l, i) => x.fillText(l, X + w / 2, Y + h / 2 + i * w / 8)); x.textAlign = 'left'; }
    x.restore();
  }
  function stars(n) { return n ? '★'.repeat(Math.floor(n)) + (n % 1 ? '½' : '') : ''; }

  // Fond commun : couleur du thème, jaquette floue qui zoome lentement, halo d'accent
  function drawBack(x, W, H, P, im, t, glow = .5) {
    x.fillStyle = P.BG; x.fillRect(0, 0, W, H);
    if (im) {
      const b = blurred(im, W, H), z = 1.08 + t * .015;
      x.save(); x.globalAlpha = .5; x.drawImage(b, W * (1 - z) / 2, H * (1 - z) / 2, W * z, H * z); x.restore();
    }
    const g = x.createRadialGradient(W * .5, H * .35, 0, W * .5, H * .35, H * .7);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, P.BG);
    x.save(); x.globalAlpha = .9; x.fillStyle = g; x.fillRect(0, 0, W, H); x.restore();
    const a = x.createRadialGradient(W * .85, H * .08, 0, W * .85, H * .08, W * .9);
    a.addColorStop(0, P.AC); a.addColorStop(1, 'transparent');
    x.save(); x.globalAlpha = .18 * glow; x.fillStyle = a; x.fillRect(0, 0, W, H); x.restore();
  }
  function brand(x, W, H, P, y, u) {
    x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    x.fillStyle = P.TX; x.font = FONT(400, 40 * u); x.fillText('Game', 70 * u, 110 * u);
    const gw = x.measureText('Game').width; x.font = FONT(650, 40 * u); x.fillText('AURA', 70 * u + gw, 110 * u);
    const aw = x.measureText('AURA').width; x.fillStyle = P.AC; x.fillRect(70 * u + gw + aw + 5 * u, 102 * u, 8 * u, 8 * u);
    x.fillStyle = P.TX2; x.font = FONT(500, 34 * u); x.textAlign = 'right'; x.fillText(String(y), W - 70 * u, 110 * u); x.textAlign = 'left';
  }
  function txt(x, s, X, Y, font, color, alpha = 1, align = 'center', dy = 0) {
    x.save(); x.globalAlpha = alpha; x.font = font; x.fillStyle = color; x.textAlign = align; x.fillText(s, X, Y + dy); x.restore();
  }
  function sparks(x, cx, cy, t, R, color, n = 18) {
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + t * .4, r = R * (1 + .08 * Math.sin(t * 3 + i)), s = 6 + 5 * Math.sin(t * 4 + i * 1.7);
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r * 1.35;
      x.save(); x.globalAlpha = .5 + .5 * Math.sin(t * 5 + i); x.fillStyle = color; x.translate(px, py); x.rotate(t + i);
      x.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? s * .35 : s; x.lineTo(Math.cos(k * Math.PI / 4) * rr, Math.sin(k * Math.PI / 4) * rr); } x.fill(); x.restore();
    }
  }

  // Un écran à l'instant t (secondes depuis son début)
  function drawSlide(x, s, t, W, H, d, ims) {
    const P = palette(), u = W / 1080, cx = W / 2;
    const im = s.g ? ims.get(s.g.cover) : s.k === 'intro' || s.k === 'outro' || s.k === 'stat' ? ims.get(d.goty.cover) : null;
    drawBack(x, W, H, P, im, t, s.k === 'stat' ? 1 : .6);
    brand(x, W, H, P, d.y, u);
    const e = (delay, dur = .7) => easeOut((t - delay) / dur);
    x.textBaseline = 'alphabetic';
    if (s.k === 'intro') {
      txt(x, 'TON ANNÉE GAMING', cx, H * .4, FONT(600, 50 * u), P.TX2, e(.1), 'center', (1 - e(.1)) * 40 * u);
      const sc = .6 + .4 * easeBack((t - .35) / .9);
      x.save(); x.translate(cx, H * .55); x.scale(sc, sc); txt(x, String(d.y), 0, 0, FONT(700, 330 * u), P.TX, e(.35, .5)); x.restore();
      x.save(); x.globalAlpha = e(.9); x.fillStyle = P.AC; const bw = 220 * u * e(.9, .8); x.fillRect(cx - bw / 2, H * .6, bw, 10 * u); x.restore();
      if (profil && profil.pseudo) txt(x, `de ${profil.pseudo}`, cx, H * .67, FONT(500, 52 * u), P.TX, e(1.2), 'center', (1 - e(1.2)) * 30 * u);
    } else if (s.k === 'stat') {
      txt(x, s.kick, cx, H * .32, FONT(500, 56 * u), P.TX2, e(.1), 'center', (1 - e(.1)) * 40 * u);
      const n = Math.round(s.n * easeOut((t - .4) / 1.3));
      x.save(); x.shadowColor = P.AC; x.shadowBlur = 60 * u * e(.4);
      const sc = .7 + .3 * easeBack((t - .35) / .8);
      x.translate(cx, H * .55); x.scale(sc, sc); txt(x, String(n), 0, 0, FONT(700, (String(s.n).length > 3 ? 280 : 380) * u), P.TX, e(.35, .4)); x.restore();
      txt(x, s.label, cx, H * .64, FONT(650, 92 * u), P.AC, e(1), 'center', (1 - e(1)) * 30 * u);
      if (s.sub) txt(x, s.sub, cx, H * .7, FONT(400, 46 * u), P.TX2, e(1.3), 'center', (1 - e(1.3)) * 30 * u);
    } else if (s.k === 'game') {
      txt(x, s.kick, cx, H * .17, FONT(600, 58 * u), s.gold ? '#f3c766' : P.TX, e(.1), 'center', (1 - e(.1)) * 40 * u);
      const cw = 560 * u, ch = cw * 1.5, k = .75 + .25 * easeBack((t - .3) / .9);
      const cy = H * .2 + 30 * u;
      x.save(); x.globalAlpha = e(.3, .4);
      x.translate(cx, cy + ch / 2); x.rotate((1 - easeOut((t - .3) / 1)) * -.08); x.scale(k, k);
      x.shadowColor = s.gold ? 'rgba(255,196,80,.75)' : 'rgba(0,0,0,.8)'; x.shadowBlur = (s.gold ? 90 : 60) * u; x.shadowOffsetY = s.gold ? 0 : 30 * u;
      x.fillStyle = P.CARD; x.beginPath(); x.roundRect(-cw / 2, -ch / 2, cw, ch, 26 * u); x.fill(); x.shadowColor = 'transparent';
      coverAt(x, ims.get(s.g.cover), -cw / 2, -ch / 2, cw, ch, 26 * u, P, s.g.titre);
      if (s.gold) { x.strokeStyle = '#f3c766'; x.lineWidth = 5 * u; x.beginPath(); x.roundRect(-cw / 2, -ch / 2, cw, ch, 26 * u); x.stroke(); }
      x.restore();
      if (s.gold && t > .8) sparks(x, cx, cy + ch / 2, t, cw * .62, '#ffe39a');
      x.font = FONT(700, 74 * u);
      const lines = wrapLines(x, s.g.titre, W - 160 * u).slice(0, 2);
      lines.forEach((l, i) => txt(x, l, cx, cy + ch + 120 * u + i * 84 * u, FONT(700, 74 * u), P.TX, e(1 + i * .1), 'center', (1 - e(1)) * 30 * u));
      const sy = cy + ch + 120 * u + lines.length * 84 * u + 10 * u;
      if (s.sub) txt(x, stars(s.sub), cx, sy, FONT(400, 64 * u), '#f3c04f', e(1.3));
      else if (s.subText) txt(x, s.subText, cx, sy, FONT(500, 48 * u), P.TX2, e(1.3));
    } else if (s.k === 'text') {
      txt(x, s.kick, cx, H * .38, FONT(500, 56 * u), P.TX2, e(.1), 'center', (1 - e(.1)) * 40 * u);
      x.font = FONT(700, 150 * u);
      const lines = wrapLines(x, s.word, W - 140 * u);
      const big = lines.length > 2 ? 110 : 150;
      lines.forEach((l, i) => {
        const sc = .8 + .2 * easeBack((t - .4 - i * .12) / .8);
        x.save(); x.translate(cx, H * .52 + i * big * 1.05 * u); x.scale(sc, sc); txt(x, l, 0, 0, FONT(700, big * u), P.TX, e(.4 + i * .12, .5)); x.restore();
      });
      x.save(); x.globalAlpha = e(.9); x.fillStyle = P.AC; const bw = 180 * u * e(.9, .8); x.fillRect(cx - bw / 2, H * .52 + lines.length * big * 1.05 * u - 40 * u, bw, 10 * u); x.restore();
      if (s.sub) txt(x, s.sub, cx, H * .52 + lines.length * big * 1.05 * u + 50 * u, FONT(400, 46 * u), P.TX2, e(1.2));
    } else if (s.k === 'list') {
      txt(x, s.kick, cx, H * .15, FONT(600, 58 * u), P.TX, e(.1), 'center', (1 - e(.1)) * 40 * u);
      const rowH = 250 * u, top = H * .19, cw = 150 * u;
      const colors = ['#f3c766', '#dfe4ec', '#d08a52', P.TX, P.TX];
      s.list.forEach((g, i) => {
        const a = e(.4 + i * .22, .6), Y = top + i * (rowH + 22 * u);
        x.save(); x.globalAlpha = a; x.translate((1 - a) * 120 * u, 0);
        x.fillStyle = 'rgba(255,255,255,.05)'; x.beginPath(); x.roundRect(70 * u, Y, W - 140 * u, rowH, 24 * u); x.fill();
        txt(x, String(i + 1), 150 * u, Y + rowH / 2 + 36 * u, FONT(700, 100 * u), colors[i], 1);
        coverAt(x, ims.get(g.cover), 230 * u, Y + 12 * u, cw, rowH - 24 * u, 14 * u, P, g.titre);
        x.font = FONT(650, 50 * u);
        wrapLines(x, g.titre, W - 560 * u).slice(0, 2).forEach((l, k) => txt(x, l, 420 * u, Y + 100 * u + k * 58 * u, FONT(650, 50 * u), P.TX, 1, 'left'));
        if (g.note) txt(x, stars(g.note), 420 * u, Y + rowH - 40 * u, FONT(400, 40 * u), '#f3c04f', 1, 'left');
        x.restore();
      });
    } else {
      drawSummaryBody(x, W, H, d, ims, P, t);
    }
  }

  // Bilan sur une seule image : portrait (story), carré ou paysage (Discord)
  function drawSummaryBody(x, W, H, d, ims, P, t = 99) {
    const land = W > H * 1.2, sq = !land && W > H * .8;
    const u = land ? H / 1080 : W / 1080;
    const e = delay => easeOut((t - delay) / .7);
    const stats = [[d.discovered, 'découverts'], [d.finished.length || d.games.length, d.finished.length ? 'terminés' : 'joués']];
    if (d.hours) stats.push([d.hours, 'heures']);
    if (d.tro) stats.push([d.tro, 'trophées']);
    const im = ims.get(d.goty.cover);
    if (land) {
      const cw = 470 * u, ch = cw * 1.5, X = W - cw - 110 * u, Y = (H - ch) / 2;
      x.save(); x.shadowColor = 'rgba(255,196,80,.6)'; x.shadowBlur = 70 * u; x.fillStyle = P.CARD; x.beginPath(); x.roundRect(X, Y, cw, ch, 24 * u); x.fill(); x.restore();
      coverAt(x, im, X, Y, cw, ch, 24 * u, P, d.goty.titre);
      txt(x, 'MON ANNÉE GAMING', 110 * u, 260 * u, FONT(600, 44 * u), P.TX2, e(.1), 'left');
      txt(x, String(d.y), 100 * u, 470 * u, FONT(700, 230 * u), P.TX, e(.2), 'left');
      stats.slice(0, 4).forEach(([n, l], i) => { const X0 = 110 * u + i * 300 * u; txt(x, String(n), X0, 680 * u, FONT(700, 110 * u), P.TX, e(.4 + i * .1), 'left'); txt(x, l, X0, 740 * u, FONT(500, 38 * u), P.AC, e(.4 + i * .1), 'left'); });
      txt(x, 'Jeu de l’année', 110 * u, 860 * u, FONT(500, 38 * u), P.TX2, e(.8), 'left');
      x.font = FONT(700, 64 * u); txt(x, wrapLines(x, d.goty.titre, W - cw - 360 * u)[0], 110 * u, 940 * u, FONT(700, 64 * u), P.TX, e(.8), 'left');
      return;
    }
    const top = sq ? 170 * u : 260 * u;
    txt(x, 'MON ANNÉE GAMING', W / 2, top, FONT(600, 44 * u), P.TX2, e(.1));
    txt(x, String(d.y), W / 2, top + (sq ? 190 : 230) * u, FONT(700, (sq ? 200 : 250) * u), P.TX, e(.2));
    const sy = top + (sq ? 330 : 420) * u, n = Math.min(stats.length, sq ? 3 : 4), colW = (W - 140 * u) / n;
    stats.slice(0, n).forEach(([v, l], i) => { const X0 = 70 * u + colW * (i + .5); txt(x, String(v), X0, sy, FONT(700, (sq ? 96 : 120) * u), P.TX, e(.4 + i * .1)); txt(x, l, X0, sy + 56 * u, FONT(500, 38 * u), P.AC, e(.4 + i * .1)); });
    if (sq) {
      const cw = 250 * u, ch = cw * 1.5, X = 110 * u, Y = H - ch - 90 * u;
      coverAt(x, im, X, Y, cw, ch, 18 * u, P, d.goty.titre);
      txt(x, 'Jeu de l’année', X + cw + 50 * u, Y + 120 * u, FONT(500, 40 * u), P.TX2, e(.7), 'left');
      x.font = FONT(700, 64 * u);
      wrapLines(x, d.goty.titre, W - cw - 280 * u).slice(0, 2).forEach((l, i) => txt(x, l, X + cw + 50 * u, Y + 200 * u + i * 72 * u, FONT(700, 64 * u), P.TX, e(.7), 'left'));
      if (d.goty.note) txt(x, stars(d.goty.note), X + cw + 50 * u, Y + 200 * u + 160 * u, FONT(400, 52 * u), '#f3c04f', e(.8), 'left');
      return;
    }
    const cw = 420 * u, ch = cw * 1.5, Y = sy + 140 * u;
    txt(x, 'Mon jeu de l’année', W / 2, Y - 20 * u, FONT(500, 42 * u), P.TX2, e(.6));
    x.save(); x.globalAlpha = e(.6); x.shadowColor = 'rgba(255,196,80,.6)'; x.shadowBlur = 70 * u; x.fillStyle = P.CARD; x.beginPath(); x.roundRect(W / 2 - cw / 2, Y + 20 * u, cw, ch, 24 * u); x.fill(); x.restore();
    x.save(); x.globalAlpha = e(.6); coverAt(x, im, W / 2 - cw / 2, Y + 20 * u, cw, ch, 24 * u, P, d.goty.titre); x.restore();
    x.font = FONT(700, 64 * u);
    txt(x, wrapLines(x, d.goty.titre, W - 160 * u)[0], W / 2, Y + ch + 110 * u, FONT(700, 64 * u), P.TX, e(.8));
    if (d.dna) txt(x, d.dna.type, W / 2, Y + ch + 180 * u, FONT(500, 44 * u), P.AC, e(.9));
    txt(x, 'gameaura · mon année de jeu', W / 2, H - 80 * u, FONT(400, 32 * u), P.TX2, e(1));
  }

  async function storyAssets(d, slides) {
    await document.fonts.ready;
    const srcs = new Set([d.goty.cover, ...slides.flatMap(s => s.g ? [s.g.cover] : s.list ? s.list.map(g => g.cover) : [])]);
    const ims = new Map();
    await Promise.all([...srcs].map(async src => ims.set(src, await loadImg(src))));
    return ims;
  }

  // Lecteur plein écran : barres de progression, touche à droite/gauche, appui long pour pause
  let story = null;
  async function openStory() {
    const years = [...new Set(db.games.map(yearOf).filter(Boolean))].sort((a, b) => b - a);
    const y = wrapYear && years.includes(wrapYear) ? wrapYear : years[0];
    const d = y && storyData(y);
    if (!d) return;
    const slides = storySlides(d);
    const ov = document.createElement('div');
    ov.className = 'story';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', `Ton année ${y}`);
    ov.innerHTML = `<div class="story-in">
        <div class="story-bars">${slides.map(() => '<i><b></b></i>').join('')}</div>
        <button type="button" class="story-x" data-story="close" aria-label="Fermer">${icon('x')}</button>
        <canvas width="1080" height="1920"></canvas>
        <button type="button" class="story-zone story-prev" data-story="prev" aria-label="Écran précédent"></button>
        <button type="button" class="story-zone story-next" data-story="next" aria-label="Écran suivant"></button>
        <div class="story-end" hidden>
          <button type="button" class="btn btn-main" data-export="video">${icon('right')}Vidéo</button>
          <button type="button" class="btn btn-ghost" data-export="story">Image story</button>
          <button type="button" class="btn btn-ghost" data-export="carre">Image carrée</button>
          <button type="button" class="btn btn-ghost" data-export="discord">Image Discord</button>
          <button type="button" class="btn btn-ghost" data-story="replay">${icon('undo')}Revoir</button>
        </div>
        <p class="story-load">Préparation…</p>
      </div>`;
    document.body.appendChild(ov);
    document.body.classList.add('qr-open');
    requestAnimationFrame(() => ov.classList.add('on'));
    const ims = await storyAssets(d, slides);
    ov.querySelector('.story-load').remove();
    const cv = ov.querySelector('canvas'), x = cv.getContext('2d');
    story = { ov, d, slides, ims, i: 0, t: 0, last: performance.now(), paused: false, raf: 0 };
    const bars = [...ov.querySelectorAll('.story-bars b')];
    const go = i => { story.i = Math.max(0, Math.min(slides.length - 1, i)); story.t = 0; play(slides[story.i].g && slides[story.i].gold ? 'gold' : 'tick'); };
    story.go = go;
    const loop = now => {
      if (!story) return;
      const dt = Math.min(.1, (now - story.last) / 1000); story.last = now;
      if (!story.paused) story.t += dt;
      const last = story.i === slides.length - 1;
      if (story.t >= SLIDE_DUR && !last) go(story.i + 1);
      try { drawSlide(x, slides[story.i], story.t, 1080, 1920, d, ims); } catch (err) { console.error('Écran de l’année :', err); if (!last) story.t = SLIDE_DUR; }
      bars.forEach((b, k) => { b.style.width = k < story.i ? '100%' : k > story.i ? '0%' : `${Math.min(100, story.t / SLIDE_DUR * 100)}%`; });
      ov.querySelector('.story-end').hidden = !(last && story.t > 1);
      story.raf = requestAnimationFrame(loop);
    };
    play('glass');
    story.raf = requestAnimationFrame(loop);
    let holdT = 0;
    cv.parentElement.addEventListener('pointerdown', e => { if (e.target.closest('.story-end, .story-x')) return; holdT = setTimeout(() => { if (story) story.paused = true; }, 220); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => cv.parentElement.addEventListener(ev, () => { clearTimeout(holdT); if (story && story.paused) { story.paused = false; story.held = true; setTimeout(() => { if (story) story.held = false; }, 50); } }));
  }
  function closeStory() {
    if (!story) return;
    cancelAnimationFrame(story.raf);
    const ov = story.ov; story = null;
    ov.classList.remove('on');
    setTimeout(() => { ov.remove(); document.body.classList.remove('qr-open'); }, 300);
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-story-open]')) { play('select'); openStory(); return; }
    const b = e.target.closest('[data-story]');
    if (!b || !story) return;
    if (story.held) return;
    const a = b.dataset.story;
    if (a === 'close') closeStory();
    else if (a === 'prev') story.go(story.i - 1);
    else if (a === 'next') { if (story.i < story.slides.length - 1) story.go(story.i + 1); }
    else if (a === 'replay') story.go(0);
  });
  document.addEventListener('keydown', e => {
    if (!story) return;
    if (e.key === 'Escape') { e.preventDefault(); closeStory(); }
    else if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); if (story.i < story.slides.length - 1) story.go(story.i + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); story.go(story.i - 1); }
  }, true);

  /* ---------- Exports : images (story, carré, Discord) et vidéo ---------- */
  const FORMATS = { story: [1080, 1920, 'story'], carre: [1080, 1080, 'carre'], discord: [1920, 1080, 'discord'] };
  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function exported() { if (profil && !profil.wrapExport) { profil.wrapExport = true; persistProfil(); queueTrophies(); } }
  async function exportImage(fmt, d) {
    const [W, H, nom] = FORMATS[fmt];
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    const ims = await storyAssets(d, []);
    drawBack(x, W, H, palette(), ims.get(d.goty.cover), 0, 1);
    if (H > W) brand(x, W, H, palette(), d.y, W / 1080);
    drawSummaryBody(x, W, H, d, ims, palette());
    const blob = await new Promise(res => c.toBlob(res, 'image/png'));
    if (!blob) throw new Error('canvas');
    download(blob, `gameaura-${d.y}-${nom}.png`);
    exported();
  }
  async function exportVideo(d, btn) {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) { toast('Ton navigateur ne sait pas créer de vidéo. Essaie avec Chrome ou Edge.'); return; }
    const slides = storySlides(d), ims = await storyAssets(d, slides);
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
    const x = c.getContext('2d');
    const types = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    const mime = types.find(tp => MediaRecorder.isTypeSupported(tp)) || '';
    const stream = c.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8e6 });
    const parts = [];
    rec.ondataavailable = ev => { if (ev.data.size) parts.push(ev.data); };
    const done = new Promise(res => { rec.onstop = res; });
    const total = (slides.length - 1) * SLIDE_DUR + 3;
    const label = btn && btn.innerHTML;
    rec.start(500);
    const t0 = performance.now();
    await new Promise(res => {
      const tick = () => {
        const T = (performance.now() - t0) / 1000;
        const i = Math.min(slides.length - 1, Math.floor(T / SLIDE_DUR));
        drawSlide(x, slides[i], T - i * SLIDE_DUR, 1080, 1920, d, ims);
        if (btn) btn.textContent = `Création… ${Math.min(99, Math.round(T / total * 100))} %`;
        if (T >= total) return res();
        setTimeout(tick, 1000 / 30);
      };
      tick();
    });
    rec.stop();
    await done;
    const blob = new Blob(parts, { type: mime || 'video/webm' });
    download(blob, `gameaura-${d.y}.${/mp4/.test(mime) ? 'mp4' : 'webm'}`);
    if (btn) btn.innerHTML = label;
    exported();
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-export]');
    if (!b || b.disabled) return;
    const d = story ? story.d : (() => { const years = [...new Set(db.games.map(yearOf).filter(Boolean))].sort((a, z) => z - a); const y = wrapYear && years.includes(wrapYear) ? wrapYear : years[0]; return y && storyData(y); })();
    if (!d) return;
    const fmt = b.dataset.export, label = b.innerHTML;
    document.querySelectorAll('[data-export]').forEach(x => { x.disabled = true; });
    if (fmt !== 'video') b.textContent = 'Création…';
    (fmt === 'video' ? exportVideo(d, b) : exportImage(fmt, d))
      .then(() => play('yes'))
      .catch(() => toast('Impossible de créer le fichier.'))
      .finally(() => { b.innerHTML = label; document.querySelectorAll('[data-export]').forEach(x => { x.disabled = false; }); });
  });

  /* =====================================================================
     Trophées : se débloquent tout seuls à partir de ce que tu fais.
     Ils rapportent des points, les points un niveau, les niveaux des cadres d'avatar.
     ===================================================================== */
  const RANGS = { bronze: { pts: 10, nom: 'Bronze', c: '#d08a52', sound: 'bronze' }, argent: { pts: 25, nom: 'Argent', c: '#dfe4ec', sound: 'silver' }, or: { pts: 50, nom: 'Or', c: '#f3c766', sound: 'gold' }, platine: { pts: 100, nom: 'Platine', c: '#9fe7ff', sound: 'gold' } };
  const TROPHEES = [
    { id: 'premier', nom: 'Premier pas', desc: 'Ajoute ton premier jeu', rang: 'bronze', v: s => s.all, max: 1 },
    { id: 'joue10', get nom() { return acc('Habitué', 'Habituée', 'Habitude'); }, desc: 'Joue à 10 jeux', rang: 'bronze', v: s => s.played, max: 10 },
    { id: 'joue25', get nom() { return acc('Passionné', 'Passionnée', 'Passion'); }, desc: 'Joue à 25 jeux', rang: 'argent', v: s => s.played, max: 25 },
    { id: 'joue50', nom: 'Encyclopédie', desc: 'Joue à 50 jeux', rang: 'or', v: s => s.played, max: 50 },
    { id: 'joue100', nom: 'Légende', desc: 'Joue à 100 jeux', rang: 'platine', v: s => s.played, max: 100 },
    { id: 'podium', nom: 'Podium', desc: 'Place 3 jeux dans ton top', rang: 'bronze', v: s => s.top, max: 3 },
    { id: 'top10', nom: 'Top complet', desc: 'Remplis ton top 10', rang: 'argent', v: s => s.top, max: 10 },
    { id: 'critique1', nom: 'Première critique', desc: 'Écris un avis', rang: 'bronze', v: s => s.reviews, max: 1 },
    { id: 'critique10', nom: 'Plume reconnue', desc: 'Écris 10 avis', rang: 'or', v: s => s.reviews, max: 10 },
    { id: 'note20', nom: 'Juge', desc: 'Note 20 jeux', rang: 'argent', v: s => s.rated, max: 20 },
    { id: 'cinq', nom: 'Coups de cœur', desc: 'Donne 5 étoiles à 5 jeux', rang: 'argent', v: s => s.five, max: 5 },
    { id: 'severe', nom: 'Sans pitié', desc: 'Donne une étoile ou moins à un jeu', rang: 'bronze', v: s => s.harsh, max: 1 },
    { id: 'plateformes', nom: 'Multiplateforme', desc: 'Des jeux sur 3 consoles différentes', rang: 'argent', v: s => s.cons, max: 3 },
    { id: 'retro', nom: 'Rétro', desc: 'Joue à un jeu sorti avant 2000', rang: 'bronze', v: s => s.retro, max: 1 },
    { id: 'eclaireur', get nom() { return acc('Éclaireur', 'Éclaireuse', 'Avant-garde'); }, desc: 'Passe 40 jeux en revue dans Découvrir', rang: 'argent', v: s => s.swipes, max: 40 },
    { id: 'journal3', nom: 'Mémoires', desc: 'Remplis le journal de 3 jeux', rang: 'bronze', v: s => s.journal, max: 3 },
    { id: 'fini5', nom: 'Jusqu’au générique', desc: 'Termine 5 jeux', rang: 'argent', v: s => s.finished, max: 5 },
    { id: 'heures100', nom: 'Marathon', desc: 'Note 100 heures de jeu dans ton journal', rang: 'or', v: s => s.hours, max: 100 },
    { id: 'collection', get nom() { return acc('Curateur', 'Curatrice', 'Curation'); }, desc: 'Crée une collection', rang: 'bronze', v: s => s.cols, max: 1 },
    { id: 'adn', nom: 'ADN révélé', desc: 'Débloque ton Gaming DNA', rang: 'bronze', v: s => s.dna, max: 1 },
    { id: 'bilan', nom: 'Bilan partagé', desc: 'Exporte ton année en image ou en vidéo', rang: 'argent', v: s => s.wrap, max: 1 },
    { id: 'defi1', nom: 'Relève le défi', desc: 'Réussis un défi du mois', rang: 'argent', v: s => s.defis, max: 1 },
    { id: 'fidele', nom: 'Fidèle', desc: 'Sois sur GameAURA depuis 30 jours', rang: 'or', v: s => s.days, max: 30 }
  ];
  const NIVEAUX = [0, 40, 100, 180, 280, 400, 550, 750, 1000, 1300];
  const CADRES = [
    { id: '', nom: 'Aucun', niv: 1 },
    { id: 'bronze', nom: 'Bronze', niv: 2 },
    { id: 'argent', nom: 'Argent', niv: 4 },
    { id: 'or', nom: 'Or', niv: 6 },
    { id: 'aura', nom: 'Aura', niv: 8 }
  ];
  const num = v => Math.max(0, Number(v) || 0);
  let decSet = null;
  const decTitles = () => decSet || (decSet = new Set(Object.values(window.DECOUVERTE || {}).flatMap(l => l.map(e => norm(e[0])))));
  function trophyStats() {
    const all = db.games, played = all.filter(g => g.statut === 'joue'), rated = played.filter(g => g.note);
    const p = profil || {};
    return {
      all: all.length, played: played.length, top: db.top.length,
      reviews: played.filter(g => g.critique && g.critique.trim()).length,
      rated: rated.length, five: rated.filter(g => g.note >= 5).length, harsh: rated.some(g => g.note <= 1) ? 1 : 0,
      cons: new Set(played.map(consoleOf)).size, retro: played.some(g => g.annee && g.annee < 2000) ? 1 : 0,
      swipes: Math.max(num(p.swipes), (p.vus || []).length + all.filter(g => decTitles().has(norm(g.titre))).length), journal: all.filter(hasJournal).length,
      finished: all.filter(g => g.journal && g.journal.etat === 'termine').length,
      hours: all.reduce((s, g) => s + num(g.journal && g.journal.heures), 0),
      cols: (db.collections || []).length, dna: gamingDNA() ? 1 : 0, wrap: p.wrapExport ? 1 : 0,
      defis: Object.keys(p.defis || {}).length,
      days: p.cree ? Math.floor((Date.now() - p.cree) / 864e5) : 0
    };
  }
  const pointsOf = have => Object.keys(have || {}).reduce((s, id) => { const t = TROPHEES.find(x => x.id === id); return s + (t ? RANGS[t.rang].pts : 0); }, 0) + defiPoints();
  const levelOf = pts => { let n = 1; NIVEAUX.forEach((x, i) => { if (pts >= x) n = i + 1; }); return n; };
  function persistProfil() { try { localStorage.setItem(PKEY, JSON.stringify(profil)); } catch (e) { /* quota */ } }

  var trophyTimer = 0;
  function queueTrophies() { clearTimeout(trophyTimer); trophyTimer = setTimeout(() => { checkDefis(); checkTrophies(); capsuleGains(); }, 450); }
  function checkTrophies() {
    if (!profil) return;
    const s = trophyStats();
    const now = TROPHEES.filter(t => t.v(s) >= t.max).map(t => t.id);
    if (!profil.trophees) { profil.trophees = Object.fromEntries(now.map(id => [id, Date.now()])); persistProfil(); return; }
    const fresh = now.filter(id => !profil.trophees[id]);
    if (!fresh.length) return;
    const before = levelOf(pointsOf(profil.trophees));
    fresh.forEach(id => { profil.trophees[id] = Date.now(); });
    persistProfil();
    const after = levelOf(pointsOf(profil.trophees));
    const liste = fresh.map(id => TROPHEES.find(t => t.id === id));
    if (liste.length === 1) announce(liste[0]);
    else {
      const meilleur = liste.reduce((m, t) => RANGS[t.rang].pts > RANGS[m.rang].pts ? t : m, liste[0]);
      announce(null, `${medal(meilleur.rang, 'medal ann-m')}<div><small>${liste.length} trophées débloqués</small><b>${liste.slice(0, 3).map(t => esc(t.nom)).join(', ')}${liste.length > 3 ? ` et ${liste.length - 3} autre${liste.length > 4 ? 's' : ''}` : ''}</b><span>+${liste.reduce((n, t) => n + RANGS[t.rang].pts, 0)} points</span></div>`, RANGS[meilleur.rang].sound);
    }
    if (after > before) announceLevel(after);
    paintLevel();
    refreshCounts();
  }

  // Médaille dessinée : couleur du rang, étoile au centre
  const medal = (rang, cls = 'medal') => `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true" style="--mc:${RANGS[rang] ? RANGS[rang].c : rang}"><path d="M15 3h7l4 11-6 3ZM33 3h-7l-4 11 6 3Z" class="m-rib"/><circle cx="24" cy="29" r="15" class="m-disc"/><circle cx="24" cy="29" r="11" class="m-in"/><path d="m24 21 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-3.9-3.8 5.4-.8Z" class="m-star"/></svg>`;

  // Annonce : une carte qui glisse depuis le haut, la médaille tourne
  const annQueue = [];
  const annFile = [];
  let annEnCours = false;
  function announce(t, extra, son) {
    annFile.push({ html: t ? `${medal(t.rang, 'medal ann-m')}<div><small>Trophée débloqué · ${RANGS[t.rang].nom}</small><b>${esc(t.nom)}</b><span>${esc(t.desc)} · +${RANGS[t.rang].pts} points</span></div>` : extra,
      couleur: t ? RANGS[t.rang].c : 'var(--ac)', son: son || (t ? RANGS[t.rang].sound : 'gold') });
    if (!annEnCours) annSuivante();
  }
  function annSuivante() {
    const a = annFile.shift();
    if (!a) { annEnCours = false; return; }
    annEnCours = true;
    const el = document.createElement('div');
    el.className = 'ann';
    el.setAttribute('role', 'status');
    el.innerHTML = `<div class="ann-card">${a.html}</div>`;
    el.style.setProperty('--mc', a.couleur);
    document.body.appendChild(el);
    play(a.son);
    requestAnimationFrame(() => el.classList.add('on'));
    let fini = false;
    const fermer = () => { if (fini) return; fini = true; el.classList.remove('on'); el.classList.add('off'); setTimeout(() => { el.remove(); setTimeout(annSuivante, 150); }, 260); };
    el.querySelector('.ann-card').addEventListener('click', () => { fermer(); location.hash = '#trophees'; });
    setTimeout(fermer, annFile.length ? 1900 : 2600);
  }
  function announceLevel(n) {
    const c = CADRES.find(x => x.niv === n && x.id);
    announce(null, `<span class="ann-lv">${n}</span><div><small>Niveau supérieur</small><b>Niveau ${n}</b><span>${c ? `Nouveau cadre d’avatar : ${esc(c.nom)}` : 'Continue comme ça'}</span></div>`);
  }

  // Icônes dorées des trophées (dessinées pour le site), teinte selon le rang
  const TICO = {
    cup: '<path d="M14 7h20v9c0 8-4.5 13-10 13S14 24 14 16Z"/><path d="M14 10H8c0 6 3 10 8 10M34 10h6c0 6-3 10-8 10" fill="none" stroke-width="3"/><path d="M21 29h6v6h-6ZM14 35h20v5H14Z"/>',
    pad: '<path d="M10 19c0-4 3-7 7-7h14c4 0 7 3 7 7l3 13c1 5-4 8-7 4l-4-5H18l-4 5c-3 4-8 1-7-4Z"/><path d="M16 20v6M13 23h6" stroke="#2a1a04" stroke-width="2" fill="none"/><circle cx="31" cy="21" r="2" class="d"/><circle cx="35" cy="25" r="2" class="d"/>',
    crown: '<path d="M6 36 9 13l9 10 6-13 6 13 9-10 3 23Z"/><path d="M8 38h32v4H8Z"/><circle cx="24" cy="30" r="2.6" class="d"/><circle cx="15" cy="31" r="1.8" class="d"/><circle cx="33" cy="31" r="1.8" class="d"/>',
    podium: '<path d="M18 14h12v28H18ZM5 25h13v17H5ZM30 30h13v12H30Z"/><path d="M22 20h4M9 31h5M34 35h5" stroke="#2a1a04" stroke-width="2"/>',
    book: '<path d="M5 12c7-2 13-1 18 3v26c-5-4-11-5-18-3ZM43 12c-7-2-13-1-18 3v26c5-4 11-5 18-3Z"/><path d="M9 18c4-1 8 0 11 2M9 24c4-1 8 0 11 2M28 20c3-2 7-3 11-2M28 26c3-2 7-3 11-2" stroke="#2a1a04" stroke-width="1.4" fill="none" opacity=".6"/>',
    laurel: '<path d="M24 44c-10-3-17-12-17-24M24 44c10-3 17-12 17-24" fill="none" stroke-width="2.4"/>' + [0, 1, 2, 3, 4].map(i => `<ellipse cx="${8 + i * 1.6}" cy="${36 - i * 6}" rx="2.6" ry="5" transform="rotate(${-40 + i * 8} ${8 + i * 1.6} ${36 - i * 6})"/><ellipse cx="${40 - i * 1.6}" cy="${36 - i * 6}" rx="2.6" ry="5" transform="rotate(${40 - i * 8} ${40 - i * 1.6} ${36 - i * 6})"/>`).join('') + '<path d="M24 14l2 5h5l-4 3 2 5-5-3-5 3 2-5-4-3h5Z"/>',
    quill: '<path d="M40 5C25 9 14 21 11 38l4-2c3-10 9-18 17-24-6 8-11 16-13 24C31 31 39 19 40 5Z"/><path d="M9 43l6-7" stroke-width="2.6"/>',
    star: '<path d="M24 4l6 13 14 2-10 10 2 14-12-7-12 7 2-14L4 19l14-2Z"/><path d="M24 4l6 13-6 7Z" fill="#fff" opacity=".35"/>',
    heart: '<path d="M24 41C10 31 5 23 5 16a9.5 9.5 0 0 1 19-2 9.5 9.5 0 0 1 19 2c0 7-5 15-19 25Z"/><path d="M12 13c2-3 6-3 8 0" stroke="#fff" stroke-opacity=".5" stroke-width="2" fill="none"/>',
    skull: '<path d="M24 5C15 5 9 11 9 20c0 6 3 9 6 11v7h18v-7c3-2 6-5 6-11 0-9-6-15-15-15Z"/><circle cx="18" cy="21" r="4" class="d"/><circle cx="30" cy="21" r="4" class="d"/><path d="M22 29h4l-2-4Z" class="d"/><path d="M19 38v4M24 38v4M29 38v4" stroke-width="2"/>',
    consoles: '<rect x="22" y="8" width="20" height="26" rx="3"/><rect x="26" y="12" width="12" height="9" rx="1" class="d"/><path d="M6 26c0-3 2-5 5-5h10c3 0 5 2 5 5l2 10c1 4-3 6-5 3l-3-4h-8l-3 4c-2 3-6 1-5-3Z"/>',
    cart: '<path d="M11 6h26v29l-5 6H16l-5-6Z"/><rect x="15" y="10" width="18" height="15" rx="2" class="d"/><path d="M17 36h3M22 36h3M27 36h3" stroke="#2a1a04" stroke-width="2"/>',
    compass: '<circle cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="13" class="d"/><path d="M24 11l4 13-4 13-4-13Z"/><path d="M24 11l4 13h-8Z" fill="#fff" opacity=".45"/>',
    scroll: '<path d="M12 8h24a4 4 0 0 1 4 4v24a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4Z"/><path d="M8 12a4 4 0 0 1 8 0v4H8Z"/><path d="M18 16h16M18 22h16M18 28h11" stroke="#2a1a04" stroke-width="1.8"/>',
    flag: '<path d="M11 5h3v39h-3Z"/><path d="M14 7c8-3 12 4 22 0v18c-10 4-14-3-22 0Z"/><path d="M5 44h15v-3H5Z"/>',
    hourglass: '<path d="M12 5h24v5c0 7-7 10-9 14 2 4 9 7 9 14v5H12v-5c0-7 7-10 9-14-2-4-9-7-9-14Z"/><path d="M17 38c2-4 5-5 7-5s5 1 7 5Z" class="d"/>',
    cards: '<rect x="8" y="12" width="22" height="30" rx="3" transform="rotate(-12 19 27)" opacity=".55"/><rect x="14" y="9" width="22" height="30" rx="3" transform="rotate(-2 25 24)" opacity=".8"/><rect x="20" y="8" width="22" height="30" rx="3" transform="rotate(10 31 23)"/>',
    dna: '<path d="M15 4c0 10 18 10 18 20S15 34 15 44M33 4c0 10-18 10-18 20s18 10 18 20" fill="none" stroke-width="3"/><path d="M18 10h12M16 17h16M18 30h12M16 37h16" stroke-width="2"/>',
    film: '<rect x="6" y="9" width="36" height="30" rx="3"/><rect x="12" y="15" width="24" height="18" rx="1" class="d"/><path d="M8.5 13h2M8.5 20h2M8.5 27h2M8.5 34h2M37.5 13h2M37.5 20h2M37.5 27h2M37.5 34h2" stroke="#2a1a04" stroke-width="2"/>',
    target: '<circle cx="22" cy="26" r="17"/><circle cx="22" cy="26" r="11" class="d"/><circle cx="22" cy="26" r="6"/><path d="M22 26 40 8M34 6l6 2 2 6" fill="none" stroke-width="2.6"/>',
    shield: '<path d="M24 4 40 10v12c0 10-7 18-16 22C15 40 8 32 8 22V10Z"/><path d="M24 12l2.5 6h6l-5 4 2 6-5.5-3.5-5.5 3.5 2-6-5-4h6Z" class="d"/>'
  };
  const TROPHY_ICON = { premier: 'cup', joue10: 'pad', joue25: 'crown', joue50: 'book', joue100: 'laurel', podium: 'podium', top10: 'crown', critique1: 'quill', critique10: 'quill', note20: 'star', cinq: 'heart', severe: 'skull', plateformes: 'consoles', retro: 'cart', eclaireur: 'compass', journal3: 'scroll', fini5: 'flag', heures100: 'hourglass', collection: 'cards', adn: 'dna', bilan: 'film', defi1: 'target', fidele: 'shield' };
  const tIcon = t => `<svg class="ticon" viewBox="0 0 48 48" aria-hidden="true" fill="url(#tg-${t.rang})" stroke="url(#tg-${t.rang})">${TICO[TROPHY_ICON[t.id]] || TICO.cup}</svg>`;
  const TGRAD = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <linearGradient id="tg-bronze" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd2a6"/><stop offset=".45" stop-color="#d08a52"/><stop offset="1" stop-color="#6e3a16"/></linearGradient>
    <linearGradient id="tg-argent" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#c9d0da"/><stop offset="1" stop-color="#6c7480"/></linearGradient>
    <linearGradient id="tg-or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2b8"/><stop offset=".45" stop-color="#e9b949"/><stop offset="1" stop-color="#8a5a10"/></linearGradient>
    <linearGradient id="tg-platine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f2fdff"/><stop offset=".45" stop-color="#9fe7ff"/><stop offset="1" stop-color="#3a8aa8"/></linearGradient></defs></svg>`;
  // Bannière de niveau : étendard rouge, couronne, lauriers
  const banner = lv => `<svg class="tb-banner" viewBox="0 0 220 300" aria-hidden="true"><defs>
      <linearGradient id="tb-cloth" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a0b12"/><stop offset=".5" stop-color="#a3162a"/><stop offset="1" stop-color="#4a090f"/></linearGradient>
      <linearGradient id="tb-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".5" stop-color="#e2ad45"/><stop offset="1" stop-color="#8a5a10"/></linearGradient></defs>
    <rect x="6" y="10" width="208" height="8" rx="4" fill="url(#tb-gold)"/><circle cx="8" cy="14" r="7" fill="url(#tb-gold)"/><circle cx="212" cy="14" r="7" fill="url(#tb-gold)"/>
    <path d="M24 18h172v226l-86 46-86-46Z" fill="url(#tb-cloth)"/>
    <path d="M36 30h148v206l-74 40-74-40Z" fill="none" stroke="url(#tb-gold)" stroke-width="2.5"/>
    <path d="M36 30h148v206l-74 40-74-40Z" fill="#000" opacity=".18"/>
    <path d="M96 62l7 9 7-13 7 13 7-9-3 18h-22Z" fill="url(#tb-gold)"/>
    ${(() => {
      // Branche : une tige en arc et des feuilles posées dans le sens de la tige
      const cx = 110, cy = 160, r = 58, out = [];
      const side = (from, to, dir) => {
        const pts = []; for (let k = 0; k <= 7; k++) pts.push(from + (to - from) * k / 7);
        const P = A => [cx + Math.cos(A * Math.PI / 180) * r, cy - Math.sin(A * Math.PI / 180) * r];
        const [x0, y0] = P(from), [x1, y1] = P(to);
        out.push(`<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 0 ${dir > 0 ? 1 : 0} ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="url(#tb-gold)" stroke-width="2.2"/>`);
        pts.slice(1).forEach((A, k) => {
          const [x, y] = P(A), rad = A * Math.PI / 180;
          const tan = Math.atan2(-Math.cos(rad), -Math.sin(rad)) * 180 / Math.PI * (dir > 0 ? 1 : -1) + (dir > 0 ? 0 : 180);
          const nx = Math.cos(rad), ny = -Math.sin(rad), sz = 1 - k * .07;
          [[1, 32], [-1, -32]].forEach(([o, tilt]) => {
            const lx = x + nx * 5.5 * o, ly = y + ny * 5.5 * o;
            out.push(`<ellipse cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" rx="${(3.2 * sz).toFixed(1)}" ry="${(8 * sz).toFixed(1)}" transform="rotate(${(tan + 90 + tilt * dir).toFixed(0)} ${lx.toFixed(1)} ${ly.toFixed(1)})"/>`);
          });
        });
      };
      side(262, 160, 1); side(278, 380, -1);
      return `<g fill="url(#tb-gold)">${out.join('')}</g>`;
    })()}
    <text x="110" y="112" text-anchor="middle" class="tb-niv">NIVEAU</text>
    <text x="110" y="196" text-anchor="middle" class="tb-num">${lv}</text></svg>`;
  let troFilter = 'tous';
  function renderTrophees(v) {
    if (profil && !profil.trophees) checkTrophies();
    const have = (profil && profil.trophees) || {};
    const s = trophyStats();
    const pts = pointsOf(have), lv = levelOf(pts);
    const lo = NIVEAUX[lv - 1], hi = NIVEAUX[lv] ?? null;
    const pct = hi == null ? 100 : Math.round((pts - lo) / (hi - lo) * 100);
    const got = TROPHEES.filter(t => have[t.id]);
    const enCours = TROPHEES.filter(t => !have[t.id] && t.v(s) > 0);
    const locked = TROPHEES.filter(t => !have[t.id] && !(t.v(s) > 0));
    const cadre = (profil && profil.cadre) || '';
    const pctAll = Math.round(got.length / TROPHEES.length * 100);
    const last = got.slice().sort((a, b) => have[b.id] - have[a.id])[0];
    const list = { tous: [...got.sort((a, b) => have[a.id] - have[b.id]), ...enCours.sort((a, b) => b.v(s) / b.max - a.v(s) / a.max), ...locked], obtenus: got, encours: enCours, verrou: locked }[troFilter];
    const cur = CADRES.find(c => c.id === cadre) || CADRES[0];
    v.innerHTML = `${TGRAD}<section class="page tro2">
      <header class="tro2-head">
        <div class="tro2-art" aria-hidden="true"></div>
        ${banner(lv)}
        <div class="tro2-id">
          <p class="tro2-crumb"><a href="#profil">Profil</a> / Trophées</p>
          <h1>Trophées</h1>
          <p class="tro2-sub">Accomplis des défis, débloque des récompenses et façonne ton identité ${acc('de joueur', 'de joueuse', 'de gamer')}.</p>
          <div class="tro2-pts"><span><b>${pts} points</b>${hi != null ? ` <small>/ ${hi}</small>` : ''}</span><span>${got.length} sur ${TROPHEES.length} · ${pctAll} %</span></div>
          <div class="tro2-bar"><i style="width:${pct}%"></i></div>
          <p class="tro2-next">${hi != null ? `Encore ${hi - pts} points pour le niveau ${lv + 1}` : 'Niveau maximum atteint'}</p>
        </div>
      </header>
      <h2 class="tro2-t"><span class="orn" aria-hidden="true"></span>Cadres d’avatar<span class="orn r" aria-hidden="true"></span></h2>
      <div class="tro2-cadres">
        <div class="cadres2" role="radiogroup" aria-label="Cadre d’avatar">${CADRES.map(c => {
          const ok = lv >= c.niv, on = cadre === c.id;
          return `<button type="button" class="cadre2${on ? ' on' : ''}" role="radio" aria-checked="${on}" data-cadre="${c.id}"${ok ? '' : ' disabled'}>
            <span class="cadre-prev"><span class="avatar" data-avatar data-cadre-preview="${c.id}"></span>${ok ? '' : '<span class="cadre-lock"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="11" width="12" height="9" rx="2"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/></svg></span>'}</span>
            <b>${c.nom}</b><small>${on ? 'Porté' : ok ? 'Débloqué' : `Niveau ${c.niv}`}</small></button>`;
        }).join('')}</div>
        <div class="cadre-show" aria-hidden="true"><span class="cadre-prev"><span class="avatar" data-avatar data-cadre-preview="${cur.id}"></span></span><b>${cur.id ? `Cadre ${cur.nom}` : 'Sans cadre'}</b><small>Équipé</small></div>
      </div>
      <div class="tro2-row">
        <h2 class="tro2-t"><span class="orn" aria-hidden="true"></span>Tes trophées</h2>
        <div class="tro2-filters" role="tablist">${[['tous', 'Tous', TROPHEES.length], ['obtenus', 'Obtenus', got.length], ['encours', 'En cours', enCours.length], ['verrou', 'Verrouillés', locked.length]].map(([id, nom, n]) => `<button type="button" role="tab" class="tf" data-tro-filter="${id}" aria-selected="${troFilter === id}">${nom} (${n})</button>`).join('')}</div>
      </div>
      <ul class="tro2-grid">${list.map((t, i) => {
        const ok = !!have[t.id], val = Math.min(t.v(s), t.max), p = Math.round(val / t.max * 100);
        return `<li class="tc${ok ? ' ok' : ''}${t === last ? ' last' : ''}${!ok && !val ? ' locked' : ''}" style="--i:${Math.min(i, 16)};--mc:${RANGS[t.rang].c}">
          <span class="tc-ic">${tIcon(t)}</span>
          <div class="tc-b"><b>${esc(t.nom)}</b><span>${esc(t.desc)}</span>
          ${ok ? `<em class="tc-pts">${icon('check')}${RANGS[t.rang].pts} pts</em>`
            : `<div class="tc-bar"><i style="width:${p}%"></i></div><small><span>${val} / ${t.max}</span><span>${p} %</span></small>`}</div>
          ${ok ? `<span class="tc-ok" aria-label="Obtenu">${icon('check')}</span>` : ''}
        </li>`;
      }).join('')}</ul>
    </section>`;
    fillProfil();
    v.querySelectorAll('[data-cadre-preview]').forEach(el => paintAvatar(el, { ...(profil || {}), cadre: el.dataset.cadrePreview }));
  }
  document.addEventListener('click', e => {
    const f = e.target.closest('[data-tro-filter]');
    if (!f) return;
    troFilter = f.dataset.troFilter;
    play('tick');
    render();
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-cadre]');
    if (!b || b.disabled || !profil) return;
    profil.cadre = b.dataset.cadre;
    persistProfil();
    play('select');
    fillProfil();
    render();
  });

  /* =====================================================================
     Défis du mois : trois objectifs qui changent chaque mois.
     Progression comptée sur ce que tu fais pendant le mois en cours.
     ===================================================================== */
  const moisCle = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const dansMois = (ts, cle) => !!ts && moisCle(new Date(ts)) === cle;
  const jourDansMois = (iso, cle) => !!iso && iso.slice(0, 7) === cle;
  const hasTag = (g, re) => tagsOf(g).some(t => re.test(t));
  // Les défis démarrent le lendemain de l'inscription (sinon on les finit en remplissant son profil)
  const apres = ts => !!ts && (!profil || !profil.cree || ts - profil.cree > 864e5);
  const DEFIS = [
    { id: 'rpg40', nom: 'Le long voyage', desc: 'Termine un RPG en notant au moins 40 heures', badge: '#ff9f43', max: 1,
      v: k => db.games.filter(g => g.journal && g.journal.etat === 'termine' && jourDansMois(g.journal.fin, k) && num(g.journal.heures) >= 40 && hasTag(g, /rpg|role-playing/i)).length },
    { id: 'indes', nom: 'Esprit indé', desc: 'Ajoute 3 jeux indépendants joués ce mois-ci', badge: '#4fd1a1', max: 3,
      v: k => db.games.filter(g => g.statut === 'joue' && dansMois(g.ajout, k) && apres(g.ajout) && hasTag(g, /^indie$/i)).length },
    { id: 'retro', nom: 'Retour vers le passé', desc: 'Ajoute un jeu sorti avant 2000', badge: '#ffc727', max: 1,
      v: k => db.games.filter(g => g.statut === 'joue' && dansMois(g.ajout, k) && apres(g.ajout) && g.annee && g.annee < 2000).length },
    { id: 'sansguide', nom: 'Sans filet', desc: 'Termine un jeu sans guide (coche-le dans le journal)', badge: '#ff7a59', max: 1,
      v: k => db.games.filter(g => g.journal && g.journal.etat === 'termine' && g.journal.sansGuide && jourDansMois(g.journal.fin, k)).length },
    { id: 'critiques', nom: 'Plume du mois', desc: 'Écris 3 avis ce mois-ci', badge: '#5aa9ff', max: 3,
      v: k => db.games.filter(g => g.critique && g.critique.trim() && dansMois(g.critiqueLe, k)).length },
    { id: 'decouvre', get nom() { return acc('Curieux', 'Curieuse', 'Curiosité'); }, desc: 'Ajoute 15 jeux depuis Découvrir', badge: '#ee72aa', max: 15,
      v: k => Math.max(num(((profil && profil.swipesMois) || {})[k]), db.games.filter(g => dansMois(g.ajout, k) && apres(g.ajout) && decTitles().has(norm(g.titre))).length) },
    { id: 'fini', nom: 'Jusqu’au bout', desc: 'Termine 2 jeux ce mois-ci', badge: '#e5243b', max: 2,
      v: k => db.games.filter(g => g.journal && g.journal.etat === 'termine' && jourDansMois(g.journal.fin, k)).length },
    { id: 'notes', nom: 'Verdicts', desc: 'Note 10 jeux ajoutés ce mois-ci', badge: '#43c6d9', max: 10,
      v: k => db.games.filter(g => g.note && dansMois(g.ajout, k) && apres(g.ajout)).length }
  ];
  // Trois défis par mois, toujours les mêmes pour un mois donné
  function defisDuMois(k = moisCle()) {
    const [y, m] = k.split('-').map(Number), seed = y * 12 + m;
    const ids = [], pool = [...DEFIS];
    for (let i = 0; i < 3; i++) ids.push(pool.splice((seed * 7 + i * 5) % pool.length, 1)[0]);
    return ids;
  }
  function defiPoints() { return Object.keys((profil && profil.defis) || {}).length * 30; }
  function checkDefis() {
    if (!profil) return false;
    const k = moisCle(), done = profil.defis || (profil.defis = {});
    let fresh = [];
    defisDuMois(k).forEach(d => { const key = `${k}:${d.id}`; if (!done[key] && d.v(k) >= d.max) { done[key] = Date.now(); fresh.push(d); } });
    if (!fresh.length) return false;
    persistProfil();
    announce(null, `<span class="ann-badge" style="--bc:${fresh[0].badge}">${icon('check')}</span><div><small>${fresh.length > 1 ? `${fresh.length} défis du mois réussis` : 'Défi du mois réussi'}</small><b>${fresh.map(d => esc(d.nom)).join(', ')}</b><span>Badge${fresh.length > 1 ? 's' : ''} gagné${fresh.length > 1 ? 's' : ''} · +${fresh.length * 30} points</span></div>`);
    return true;
  }
  function renderDefis(v) {
    const k = moisCle(), list = defisDuMois(k), done = (profil && profil.defis) || {};
    const fin = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1);
    const jours = Math.ceil((fin - Date.now()) / 864e5);
    const mois = new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    const hist = Object.entries(done).sort((a, b) => b[1] - a[1]).map(([key, ts]) => { const [mk, id] = key.split(':'); const d = DEFIS.find(x => x.id === id); return d && { d, mk, ts }; }).filter(Boolean);
    v.innerHTML = `<section class="page defis">
      <header class="page-head"><div><h1>Défis du mois</h1><p>${mois.charAt(0).toUpperCase() + mois.slice(1)} · encore ${jours} jour${jours > 1 ? 's' : ''}. Chaque défi réussi donne un badge et 30 points.</p></div></header>
      <ul class="defi-grid">${list.map((d, i) => {
        const val = Math.min(d.v(k), d.max), ok = !!done[`${k}:${d.id}`];
        return `<li class="defi${ok ? ' ok' : ''}" style="--bc:${d.badge};--i:${i}">
          <span class="defi-badge">${ok ? icon('check') : `<b>${val}/${d.max}</b>`}</span>
          <h3>${esc(d.nom)}</h3><p>${esc(d.desc)}</p>
          <div class="tro-p"><i style="width:${Math.round(val / d.max * 100)}%"></i></div>
          <small>${ok ? 'Réussi' : `${val} sur ${d.max}`}</small>
        </li>`;
      }).join('')}</ul>
      <h2 class="tro-t">Badges gagnés</h2>
      ${hist.length ? `<ul class="defi-hist">${hist.map(h => `<li style="--bc:${h.d.badge}"><span class="defi-badge sm">${icon('check')}</span><div><b>${esc(h.d.nom)}</b><small>${new Date(h.mk + '-15').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</small></div></li>`).join('')}</ul>`
        : `<p class="pf-src">Aucun badge pour l’instant. Les défis se vérifient tout seuls dès que tu ajoutes, notes ou termines un jeu.</p>`}
      <p class="pf-src">Le classement entre joueurs demande un serveur : tes données restent sur cet appareil pour l’instant.</p>
    </section>`;
  }

  /* =====================================================================
     Cartes à collectionner : capsules gagnées en jouant, ouverture, album, fragments, vitrine.
     Tout reste sur cet appareil. Pas d'achat, probabilités affichées, doublons changés en fragments.
     ===================================================================== */
  const CKEY = 'gameaura.cartes';
  const RARETES = [
    { id: 'commune', nom: 'Commune', en: 'COMMON', p: 51, frag: 5, cout: 20, son: 'select' },
    { id: 'rare', nom: 'Rare', en: 'RARE', p: 27, frag: 10, cout: 40, son: 'bronze' },
    { id: 'epique', nom: 'Épique', en: 'EPIC', p: 13, frag: 20, cout: 80, son: 'silver' },
    { id: 'legendaire', nom: 'Légendaire', en: 'LEGENDARY', p: 6, frag: 40, cout: 160, son: 'gold' },
    { id: 'mythique', nom: 'Mythique', en: 'MYTHIC', p: 2, frag: 80, cout: 320, son: 'gold' },
    { id: 'limitee', nom: 'Limitée', en: 'LIMITED', p: 1, frag: 80, cout: 0, son: 'gold' }
  ];
  const RAR = Object.fromEntries(RARETES.map((r, i) => [r.id, { ...r, i }]));
  const SERIES = (window.CARTES_SERIES || []).map(s => ({ ...s, cartes: s.cartes.map(([id, nom, type, r, desc, jeu], k) => ({ id: s.id + ':' + id, nom, type, r, desc, jeu: jeu || s.jeu, serie: s, n: k + 1 })) }));
  const CARTE = Object.fromEntries(SERIES.flatMap(s => s.cartes.map(c => [c.id, c])));
  const JOUR = 864e5, MAX_JOUR = 3, BONUS_MAX = 2;
  const jourCle = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  // Série de la semaine : change chaque lundi
  function semaine(t = Date.now()) {
    const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d;
  }
  const serieSemaine = () => SERIES[Math.floor(semaine().getTime() / (7 * JOUR)) % SERIES.length];

  function colMetriques() {
    const p = profil || {};
    return {
      joues: db.games.filter(g => g.statut === 'joue').length,
      defis: Object.keys(p.defis || {}).length,
      profil: p.pseudo && p.avatar && (p.consoles || []).length ? 1 : 0,
      vus: (p.vus || []).length,
      series: SERIES.filter(s => serieComplete(s)).length
    };
  }
  function loadCol() {
    let c = null;
    try { c = JSON.parse(localStorage.getItem(CKEY)); } catch (e) { /* illisible */ }
    if (!c || typeof c !== 'object') c = { cartes: {}, frag: 0, libre: 0, bonus: 0, reserve: 0, jour: { cle: '', n: 0 }, vitrine: [], ouvertes: 0 };
    c.cartes = c.cartes || {}; c.vitrine = c.vitrine || []; c.jour = c.jour || { cle: '', n: 0 };
    return c;
  }
  let col = loadCol();
  // cartes retirées du jeu : rendues en fragments
  Object.keys(col.cartes).forEach(id => { if (!CARTE[id]) { col.frag = (col.frag || 0) + 10 * (col.cartes[id].n || 1); delete col.cartes[id]; col.vitrine = col.vitrine.filter(x => x !== id); } });
  const saveCol = () => { try { localStorage.setItem(CKEY, JSON.stringify(col)); } catch (e) { /* quota */ } };
  const aCarte = id => (col.cartes[id] && col.cartes[id].n) > 0;
  const serieComplete = s => s.cartes.filter(c => c.r !== 'limitee').every(c => aCarte(c.id));
  if (!col.base) { col.base = colMetriques(); saveCol(); }   // on ne récompense que ce qui est fait à partir de maintenant

  const libreDispo = () => Date.now() - (col.libre || 0) >= JOUR;
  const capsulesDispo = () => (libreDispo() ? 1 : 0) + col.bonus;

  // Ce qui fait gagner une capsule (engagement réel, pas chaque clic)
  const GAINS = [
    { k: 'joues', pas: 5, t: n => `Ajoute ${n} jeux joués` },
    { k: 'defis', pas: 1, t: () => 'Réussis un défi du mois' },
    { k: 'vus', pas: 30, t: n => `Trie ${n} jeux dans Découvrir` },
    { k: 'series', pas: 1, t: () => 'Complète une série de cartes' },
    { k: 'profil', pas: 1, t: () => 'Complète ton profil (avatar et consoles)' }
  ];
  function capsuleGains(silencieux) {
    if (!profil) return;
    const m = colMetriques(), b = col.base;
    let gagne = 0;
    GAINS.forEach(g => {
      const n = Math.floor((m[g.k] - (b[g.k] || 0)) / g.pas);
      if (n > 0) { gagne += n; b[g.k] = (b[g.k] || 0) + n * g.pas; }
      if (m[g.k] < (b[g.k] || 0)) b[g.k] = m[g.k];   // un jeu retiré ne doit pas bloquer la suite
    });
    col.reserve = Math.min(6, (col.reserve || 0) + gagne);
    // au plus 2 capsules bonus par jour, le reste attend en réserve
    if (col.jour.cle !== jourCle()) col.jour = { cle: jourCle(), n: 0 };
    let donne = 0;
    while (col.reserve > 0 && col.bonus < BONUS_MAX && col.jour.n < BONUS_MAX) { col.reserve--; col.bonus++; col.jour.n++; donne++; }
    saveCol();
    if (donne && !silencieux) announce(null, `<span class="ann-cap" aria-hidden="true"></span><div><small>Capsule gagnée</small><b>${donne > 1 ? donne + ' nouvelles capsules' : 'Une nouvelle capsule'}</b><span>À ouvrir dans Cartes</span></div>`, 'yes');
    refreshCapsBadge();
  }
  function refreshCapsBadge() {
    document.querySelectorAll('[data-count="cartes"]').forEach(el => { const n = capsulesDispo(); el.textContent = n ? n : ''; el.classList.toggle('cnt-hot', n > 0); });
  }

  function tirer() {
    let x = Math.random() * 100, r = RARETES[0];
    for (const rr of RARETES) { if (x < rr.p) { r = rr; break; } x -= rr.p; }
    const sem = serieSemaine();
    const serie = r.id === 'limitee' || Math.random() < .5 ? sem : SERIES[Math.floor(Math.random() * SERIES.length)];
    const pool = serie.cartes.filter(c => c.r === r.id);
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function gagnerCarte(c) {
    const e = col.cartes[c.id];
    if (e && e.n > 0) { e.n++; col.frag += RAR[c.r].frag; return { doublon: true, frag: RAR[c.r].frag }; }
    col.cartes[c.id] = { n: 1, t: Date.now() };
    return { doublon: false };
  }
  function ouvrirCapsule() {
    if (!capsulesDispo()) return;
    if (libreDispo()) col.libre = Date.now(); else col.bonus--;
    const c = tirer();
    if (!c || !c.id) return;
    const res = gagnerCarte(c);
    col.ouvertes = (col.ouvertes || 0) + 1;
    saveCol();
    cinematique(c, res);
  }

  const artCarte = c => steam(c.jeu);
  // Capsule : sphère fluide WebGL (vendor/fluid-orb.js), couleur de l'accent ou de la rareté
  const ORB_R = { commune: '#cfd5de', rare: '#4da3ff', epique: '#2fd39a', legendaire: '#f2b73a', mythique: '#ff4b3a', limitee: '#ffd36b' };
  const accentHex = () => getComputedStyle(document.documentElement).getPropertyValue('--ac').trim() || '#ff5b35';
  function monterOrbe(el, size, color) {
    if (!el || !window.FluidOrb) return null;
    el.classList.add('has-gl');
    return window.FluidOrb(el, { size, color });
  }
  // Portrait du personnage : déposer img/cartes/<serie>-<id>.webp et ajouter son nom dans CARTES_PORTRAITS (cartes.js)
  const PORTRAITS = new Set((window.CARTES_PORTRAITS || []).map(x => x.replace('-', ':')));
  // Cadrage différent pour chaque carte d'une même jaquette
  const cadrage = c => { let h = 0; for (const ch of c.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return { x: 10 + h % 80, y: 5 + (h >> 7) % 70, z: 1.35 + ((h >> 13) % 75) / 100 }; };
  function carteHTML(c, o = {}) {
    const r = RAR[c.r], f = cadrage(c), e = col.cartes[c.id];
    const parts = r.i >= 3 ? `<span class="gc-parts" aria-hidden="true">${'<i></i>'.repeat(r.i >= 4 ? 12 : 7)}</span>` : '';
    return `<div class="gc${o.tilt ? ' tilt' : ''}${o.cls ? ' ' + o.cls : ''}" data-r="${c.r}"${o.btn ? ` role="button" tabindex="0" data-carte="${c.id}" aria-label="${esc(c.nom)}, ${r.nom}"` : ''}${serieComplete(c.serie) ? ' data-complet' : ''}>
      ${parts}<div class="gc-in">
        <div class="gc-art">${PORTRAITS.has(c.id) ? `<img src="img/cartes/${c.id.replace(':', '-')}.webp" alt="" draggable="false">` : `<img src="${esc(artCarte(c))}" alt="" draggable="false" style="object-position:${f.x}% ${f.y}%;transform:scale(${f.z})">`}</div>
        <span class="gc-tex"></span><span class="gc-foil"></span><span class="gc-glare"></span><span class="gc-frame"></span>
        <div class="gc-top"><span class="gc-type">${esc(c.type)}</span><span class="gc-num">${String(c.n).padStart(2, '0')}/${String(c.serie.cartes.length).padStart(2, '0')}</span></div>
        <div class="gc-bot"><small>${esc(c.serie.nom)}</small><b>${esc(c.nom)}</b><span class="gc-rar"><i></i>${r.nom}${e && e.n > 1 && !o.sansNb ? ` · ×${e.n}` : ''}</span></div>
      </div></div>`;
  }
  // Inclinaison à la souris, reflets qui suivent le pointeur
  document.addEventListener('pointermove', e => {
    const g = e.target.closest && e.target.closest('.gc.tilt');
    if (!g || e.pointerType === 'touch' && !g.classList.contains('gc-big')) return;
    const b = g.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
    g.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); g.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    g.style.setProperty('--ry', ((x - .5) * 22).toFixed(2) + 'deg'); g.style.setProperty('--rx', ((.5 - y) * 22).toFixed(2) + 'deg');
    g.classList.add('hov');
  });
  document.addEventListener('pointerout', e => {
    const g = e.target.closest && e.target.closest('.gc.tilt');
    if (g && !g.contains(e.relatedTarget)) { g.classList.remove('hov'); ['--rx', '--ry'].forEach(p => g.style.setProperty(p, '0deg')); }
  });

  /* ---------- Ouverture cinématique ---------- */
  let cine = null;
  function cinematique(c, res) {
    const r = RAR[c.r];
    cine = document.createElement('div');
    cine.className = 'cine';
    cine.dataset.r = c.r;
    cine.innerHTML = `<div class="cine-bg"></div>
      <div class="cine-cap" aria-hidden="true"><span class="cap-gl"></span><span class="cap-ring"></span></div>
      <div class="cine-card">${carteHTML(c, { tilt: true, cls: 'gc-big', sansNb: true })}</div>
      <div class="cine-txt" role="status"><span class="cine-rar">${r.nom}<small>${r.en}</small></span>
        <b>${esc(c.nom)}</b><p>${res.doublon ? `Déjà dans ta collection : +${res.frag} fragments` : 'Nouvelle carte ajoutée à ton album'}</p>
        <div class="cine-btns"><button type="button" class="btn btn-main" data-cine-ok>Continuer</button>${capsulesDispo() ? '<button type="button" class="btn btn-ghost" data-cine-encore>Ouvrir la suivante</button>' : ''}</div></div>
      <button type="button" class="cine-skip" data-cine-skip>Passer</button>`;
    document.body.appendChild(cine);
    document.body.classList.add('qr-open');
    const box = cine;
    const orbe = monterOrbe(box.querySelector('.cine-cap .cap-gl'), 150, ORB_R.commune);
    const etapes = [];
    const at = (ms, fn) => etapes.push(setTimeout(() => { if (cine === box) fn(); }, reduceMotion.matches ? 0 : ms));
    requestAnimationFrame(() => box.classList.add('on'));
    // la lueur grimpe les raretés une par une jusqu'à la bonne : le suspense
    const montee = RARETES.slice(0, r.i + 1);
    montee.forEach((m, k) => at(700 + k * 380, () => { box.style.setProperty('--glow', `var(--r-${m.id})`); orbe && orbe.setColor(ORB_R[m.id]); if (window.GAMotion) GAMotion.capsulePalier(box.querySelector('.cine-cap'), k); else box.classList.add('pulse'); setTimeout(() => box.classList.remove('pulse'), 200); play('tick', k); }));
    const fin = 700 + montee.length * 380 + 250;
    if (window.GAMotion) box.classList.add('gsap');
    at(fin, () => { box.classList.add('burst'); if (window.GAMotion) GAMotion.capsuleEclat(box.querySelector('.cine-cap')); play('glass', 6 + r.i * 2); });
    at(fin + 260, () => { box.classList.add('reveal'); if (window.GAMotion) GAMotion.carteRevelee(box, r.i); play(r.son); });
    at(fin + 900, () => box.classList.add('done'));
    box._fin = () => { etapes.forEach(clearTimeout); box.style.setProperty('--glow', `var(--r-${c.r})`); box.classList.add('burst', 'reveal', 'done'); };
    box.addEventListener('click', e => {
      if (e.target.closest('[data-cine-skip]')) return box._fin();
      if (e.target.closest('[data-cine-ok]')) return fermerCine();
      if (e.target.closest('[data-cine-encore]')) { fermerCine(true); return ouvrirCapsule(); }
      if (!box.classList.contains('done')) box._fin();
    });
  }
  function fermerCine(vite) {
    if (!cine) return;
    const box = cine; cine = null;
    box._fin && box._fin();
    box.classList.remove('on');
    document.body.classList.remove('qr-open');
    setTimeout(() => box.remove(), vite ? 0 : 250);
    capsuleGains();
    if (view === 'cartes') render();
  }

  /* ---------- Fiche d'une carte ---------- */
  let fiche = null;
  function ouvrirFiche(id) {
    const c = CARTE[id]; if (!c) return;
    const e = col.cartes[id], vit = col.vitrine.includes(id);
    fiche = document.createElement('div');
    fiche.className = 'gfiche';
    fiche.innerHTML = `<div class="gfiche-dim" data-fiche-close></div><div class="gfiche-in" role="dialog" aria-modal="true" aria-label="${esc(c.nom)}">
      ${carteHTML(c, { tilt: true, cls: 'gc-big', sansNb: true })}
      <div class="gfiche-t"><span class="cine-rar" style="--glow:var(--r-${c.r})">${RAR[c.r].nom}<small>${RAR[c.r].en}</small></span>
        <h2>${esc(c.nom)}</h2><p class="gfiche-s">${esc(c.type)} · ${esc(c.serie.nom)} · carte ${c.n} sur ${c.serie.cartes.length}</p>
        <p>${esc(c.desc)}</p>
        <p class="gfiche-s">${e.n > 1 ? `Tu l’as en ${e.n} exemplaires.` : 'Un exemplaire.'} Obtenue le ${new Date(e.t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>
        <div class="cine-btns"><button type="button" class="btn ${vit ? 'btn-ghost' : 'btn-main'}" data-vitrine="${c.id}">${vit ? 'Retirer de ma vitrine' : 'Mettre dans ma vitrine'}</button><button type="button" class="btn btn-ghost" data-fiche-close>Fermer</button></div>
      </div></div>`;
    document.body.appendChild(fiche);
    document.body.classList.add('qr-open');
    requestAnimationFrame(() => fiche && fiche.classList.add('on'));
    play('select');
  }
  function fermerFiche() {
    if (!fiche) return;
    const f = fiche; fiche = null;
    f.classList.remove('on'); document.body.classList.remove('qr-open');
    setTimeout(() => f.remove(), 220);
  }
  document.addEventListener('click', e => {
    const v = e.target.closest('[data-vitrine]');
    if (v) {
      const id = v.dataset.vitrine;
      if (col.vitrine.includes(id)) col.vitrine = col.vitrine.filter(x => x !== id);
      else { if (col.vitrine.length >= 3) col.vitrine.shift(); col.vitrine.push(id); }
      saveCol(); play('yes'); fermerFiche();
      toast(col.vitrine.includes(id) ? 'Ajoutée à ta vitrine. Elle s’affiche sur ton profil.' : 'Retirée de ta vitrine.');
      if (view === 'cartes' || view === 'profil') render();
      return;
    }
    if (e.target.closest('[data-fiche-close]')) return fermerFiche();
    const c = e.target.closest('[data-carte]');
    if (c && !e.target.closest('.cine')) return ouvrirFiche(c.dataset.carte);
    if (e.target.closest('[data-capsule]')) return ouvrirCapsule();
    const fab = e.target.closest('[data-fabriquer]');
    if (fab) {
      const k = CARTE[fab.dataset.fabriquer], cout = RAR[k.r].cout;
      ask({ titre: `Fabriquer ${k.nom} ?`, texte: `Ça coûte ${cout} fragments. Il t’en restera ${col.frag - cout}.`, ok: 'Fabriquer' }).then(ok => {
        if (!ok || col.frag < cout || aCarte(k.id)) return;
        col.frag -= cout; gagnerCarte(k); saveCol(); play(RAR[k.r].son);
        render(); capsuleGains();
        setTimeout(() => ouvrirFiche(k.id), 250);
      });
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (cine) { e.preventDefault(); fermerCine(); } else if (fiche) { e.preventDefault(); fermerFiche(); } }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-carte]')) { e.preventDefault(); ouvrirFiche(e.target.dataset.carte); }
  });

  const dureeTxt = ms => { const h = Math.floor(ms / 36e5), m = Math.ceil((ms % 36e5) / 6e4); return h ? `${h} h ${String(m === 60 ? 59 : m).padStart(2, '0')} min` : `${m} min`; };
  let capTimer = null;
  function renderCartes(v) {
    capsuleGains(true);
    const dispo = capsulesDispo(), sem = serieSemaine(), m = colMetriques(), b = col.base;
    const total = SERIES.reduce((s, x) => s + x.cartes.length, 0), eues = Object.keys(col.cartes).filter(aCarte).length;
    const lundi = new Date(semaine().getTime() + 7 * JOUR);
    const vit = col.vitrine.map(id => CARTE[id]).filter(Boolean);
    v.innerHTML = `<section class="page cartes">
      <header class="page-head"><div><h1>Cartes</h1><p>Collectionne les personnages de tes séries préférées. ${eues} carte${eues > 1 ? 's' : ''} sur ${total}.</p></div></header>
      <div class="cc">
        <div class="cc-cap${dispo ? ' ready' : ''}">
          <div class="cc-orb" aria-hidden="true"><span class="cap-gl"></span><span class="cap-ring"></span></div>
          <div class="cc-cap-t">
            <small>${dispo ? 'Capsule mystère' : 'Prochaine capsule'}</small>
            <b data-cap-timer>${dispo ? 'Une carte à découvrir' : dureeTxt((col.libre || 0) + JOUR - Date.now())}</b>
            <span class="cc-pips" aria-label="${dispo} capsule${dispo > 1 ? 's' : ''} disponible${dispo > 1 ? 's' : ''} aujourd’hui">${[0, 1, 2].map(i => `<i class="${i < dispo ? 'on' : ''}"></i>`).join('')}<em>${String(dispo).padStart(2, '0')} / ${String(MAX_JOUR).padStart(2, '0')} aujourd’hui</em></span>
            <button type="button" class="btn btn-main" data-capsule ${dispo ? '' : 'disabled'}>${dispo ? 'Ouvrir la capsule' : 'Reviens plus tard'}</button>
          </div>
        </div>
        <div class="cc-side">
          <div class="cc-box cc-week"><small>Série de la semaine</small><b>${esc(sem.nom)}</b><span>Une carte sur deux vient de cette série. Sa carte limitée n’est disponible que jusqu’au ${lundi.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}.</span></div>
          <div class="cc-box"><small>Fragments</small><b>${col.frag}</b><span>Chaque doublon devient des fragments. Ils servent à fabriquer une carte qui te manque.</span></div>
        </div>
      </div>
      <div class="cc-grid2">
        <div class="cc-box"><h2 class="cc-h">Gagner des capsules</h2>
          <p class="cc-note">Une capsule gratuite toutes les 24 h, plus 2 au maximum par jour en jouant.${col.reserve ? ` ${col.reserve} en réserve pour demain.` : ''}</p>
          <ul class="cc-gains">${GAINS.map(g => { const unique = g.k === 'profil' && m.profil >= 1, fait = unique ? 1 : Math.max(0, m[g.k] - (b[g.k] || 0)); return `<li${unique ? ' class="ok"' : ''}><span>${g.t(g.pas)}</span><i><em style="width:${Math.min(100, fait / g.pas * 100)}%"></em></i><small>${unique ? 'Fait' : `${Math.min(fait, g.pas)}/${g.pas}`}</small></li>`; }).join('')}</ul>
        </div>
        <div class="cc-box"><h2 class="cc-h">Probabilités réelles</h2>
          <ul class="cc-proba">${RARETES.map(r => `<li data-r="${r.id}"><i></i><span>${r.nom}</span><b>${String(r.p).replace('.', ',')} %</b></li>`).join('')}</ul>
          <p class="cc-note">Les cartes limitées ne viennent que de la série de la semaine. Il n’y a rien à acheter.</p>
        </div>
      </div>
      <h2 class="tro-t">Ma vitrine <small>${vit.length}/3 · affichée sur ton profil</small></h2>
      <div class="cc-vitrine">${[0, 1, 2].map(i => vit[i] ? carteHTML(vit[i], { tilt: true, btn: true }) : '<div class="gc-slot"><span>Ouvre une carte et choisis « Mettre dans ma vitrine »</span></div>').join('')}</div>
      ${SERIES.map(s => {
        const n = s.cartes.filter(c => aCarte(c.id)).length, ok = serieComplete(s);
        return `<section class="album${ok ? ' complet' : ''}">
          <header class="album-h"><div><h2>${esc(s.nom)}${s === sem ? ' <span class="album-tag">Cette semaine</span>' : ''}</h2><p>${ok ? 'Série complète : finition dorée débloquée' : `${n} sur ${s.cartes.length} · complète les 6 cartes permanentes pour débloquer la finition dorée de la série`}</p></div>
            <span class="album-pc"><b>${Math.round(n / s.cartes.length * 100)} %</b><i><em style="width:${n / s.cartes.length * 100}%"></em></i></span></header>
          <div class="album-grid">${s.cartes.map(c => aCarte(c.id) ? carteHTML(c, { tilt: true, btn: true })
            : `<div class="gc-slot" data-r="${c.r}"><b>${String(c.n).padStart(2, '0')}</b><span>${RAR[c.r].nom}</span>${c.r !== 'limitee' ? `<button type="button" class="btn btn-ghost btn-sm" data-fabriquer="${c.id}" ${col.frag >= RAR[c.r].cout ? '' : 'disabled'}>Fabriquer · ${RAR[c.r].cout}</button>` : '<small>Semaine de la série</small>'}</div>`).join('')}</div>
        </section>`;
      }).join('')}
    </section>`;
    monterOrbe(v.querySelector('.cc-orb .cap-gl'), 112, accentHex());
    clearInterval(capTimer);
    if (!dispo) capTimer = setInterval(() => {
      const el = $('[data-cap-timer]');
      if (!el || view !== 'cartes') return clearInterval(capTimer);
      if (libreDispo()) { clearInterval(capTimer); render(); } else el.textContent = dureeTxt((col.libre || 0) + JOUR - Date.now());
    }, 30000);
  }
  function vitrineProfil() {
    const vit = col.vitrine.map(id => CARTE[id]).filter(Boolean);
    if (!vit.length) return '';
    return `<section class="pf-vitrine"><h2 class="tro-t">Vitrine <a href="#cartes">Voir l’album</a></h2><div class="cc-vitrine">${vit.map(c => carteHTML(c, { tilt: true, btn: true })).join('')}</div></section>`;
  }

  /* =====================================================================
     Compte : sauvegarde en ligne (Supabase), profil public, amis.
     Sans configuration (config.js vide), seule la sauvegarde dans un fichier est proposée.
     ===================================================================== */
  const CFG = window.GAMEAURA_CONFIG || {};
  const sb = CFG.supabaseUrl && CFG.supabaseKey && window.supabase ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey) : null;
  const CLES_SYNC = [KEY, PKEY, 'gameaura.cartes'];
  const MAJ_KEY = 'gameaura.maj', PUB_KEY = 'gameaura.public';
  let session = null, syncTimer = null, syncEtat = '', enPull = false;
  const lsPut = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* quota */ } };

  // Toute modification de tes données déclenche une sauvegarde en ligne quelques secondes plus tard
  const setItemNatif = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    setItemNatif.call(this, k, v);
    if (this === window.localStorage && CLES_SYNC.includes(k) && !enPull) {
      setItemNatif.call(this, MAJ_KEY, String(Date.now()));
      if (session) { clearTimeout(syncTimer); syncTimer = setTimeout(pousser, 4000); }
    }
  };

  const paquet = () => ({ v: 1, maj: +(lsGet(MAJ_KEY) || 0), donnees: Object.fromEntries(CLES_SYNC.map(k => [k, lsGet(k)])) });
  function appliquerPaquet(p) {
    enPull = true;
    CLES_SYNC.forEach(k => { if (p.donnees && p.donnees[k] != null) lsPut(k, p.donnees[k]); });
    lsPut(MAJ_KEY, String(p.maj || Date.now()));
    enPull = false;
  }

  /* ---------- Sauvegarde dans un fichier (marche partout, même sans compte) ---------- */
  function exporterFichier() {
    const blob = new Blob([JSON.stringify(paquet(), null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `gameaura-${(profil && profil.pseudo) || 'sauvegarde'}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Sauvegarde téléchargée.');
  }
  function importerFichier(file) {
    const r = new FileReader();
    r.onload = () => {
      let p = null;
      try { p = JSON.parse(r.result); } catch (e) { /* illisible */ }
      if (!p || !p.donnees || !p.donnees[KEY]) return toast('Ce fichier n’est pas une sauvegarde GameAURA.');
      ask({ titre: 'Remplacer tes données ?', texte: 'Les jeux, le profil et les cartes de cet appareil seront remplacés par ceux du fichier.', ok: 'Remplacer', danger: true }).then(ok => {
        if (!ok) return;
        appliquerPaquet(p); location.reload();
      });
    };
    r.readAsText(file);
  }

  /* ---------- En ligne ---------- */
  async function pousser() {
    if (!sb || !session) return;
    syncEtat = 'envoi'; peindreSync();
    const p = paquet();
    const { error } = await sb.from('sauvegardes').upsert({ id: session.user.id, donnees: p, maj: new Date(p.maj || Date.now()).toISOString() });
    if (!error) { if (lsGet(PUB_KEY) === '1') await publierProfil(); await publierAvis(); }
    syncEtat = error ? 'erreur' : 'ok';
    if (!error) lsPut('gameaura.sync', String(Date.now()));
    peindreSync();
  }
  async function tirerCompte(demander) {
    if (!sb || !session) return;
    const { data, error } = await sb.from('sauvegardes').select('donnees').eq('id', session.user.id).maybeSingle();
    if (error) { syncEtat = 'erreur'; peindreSync(); return; }
    const distant = data && data.donnees, local = paquet();
    const localVide = !db.games.length;
    if (!distant) return pousser();                       // premier appareil : on envoie
    if ((distant.maj || 0) <= (local.maj || 0) && !localVide) return pousser();
    if (localVide || !demander) { appliquerPaquet(distant); location.reload(); return; }
    const ok = await ask({ titre: 'Une sauvegarde plus récente existe', texte: 'Ton compte contient des données plus récentes que cet appareil. Les récupérer ici ?', ok: 'Récupérer' });
    if (ok) { appliquerPaquet(distant); location.reload(); } else pousser();
  }

  /* ---------- Profil public ---------- */
  const handleOk = h => /^[a-z0-9_]{3,20}$/.test(h);
  function carteProfil() {
    const played = db.games.filter(g => g.statut === 'joue');
    const mini = g => ({ t: g.titre, c: g.cover || '', n: g.note || null, a: g.ajout || 0, k: g.console || '' });
    const av = profil && profil.avatar && profil.avatar.length < 150000 ? profil.avatar : '';
    return {
      pseudo: (profil && profil.pseudo) || '', avatar: av, cadre: (profil && profil.cadre) || '',
      niveau: levelOf(pointsOf((profil && profil.trophees) || {})),
      top: db.top.map(byId).filter(Boolean).map(mini),
      recents: [...played].sort((a, b) => (b.ajout || 0) - (a.ajout || 0)).slice(0, 12).map(mini),
      joues: played.map(g => norm(g.titre)),
      notes: Object.fromEntries(played.filter(g => g.note).map(g => [norm(g.titre), g.note])),
      stats: { joues: played.length, aJouer: db.games.filter(g => g.statut === 'a-jouer').length, critiques: played.filter(g => g.critique && g.critique.trim()).length },
      vitrine: (col.vitrine || []).slice(0, 3)
    };
  }
  async function publierProfil() {
    if (!sb || !session) return;
    const handle = lsGet('gameaura.handle');
    if (!handle) return;
    await sb.from('profils').upsert({ id: session.user.id, pseudo: handle, carte: carteProfil(), maj: new Date().toISOString() });
  }
  // Goûts en commun : jeux joués en commun et notes proches, pondérés par le top
  function compatibilite(autre) {
    const mes = new Set(db.games.filter(g => g.statut === 'joue').map(g => norm(g.titre)));
    const siens = new Set(autre.joues || []);
    if (!mes.size || !siens.size) return null;
    const communs = [...mes].filter(x => siens.has(x));
    const base = communs.length / Math.min(mes.size, siens.size);
    const mesNotes = Object.fromEntries(db.games.filter(g => g.note).map(g => [norm(g.titre), g.note]));
    const ecarts = communs.filter(t => mesNotes[t] && (autre.notes || {})[t]).map(t => Math.abs(mesNotes[t] - autre.notes[t]) / 4);
    const accord = ecarts.length ? 1 - ecarts.reduce((a, b) => a + b, 0) / ecarts.length : .7;
    const topCommun = (autre.top || []).filter(g => db.top.some(id => byId(id) && norm(byId(id).titre) === norm(g.t))).length;
    return { pc: Math.round(Math.min(1, base * .6 + accord * .3 + Math.min(topCommun, 3) / 30) * 100), communs: communs.length, topCommun };
  }

  let profilVu = null;
  async function renderProfilPublic(v) {
    const h = profilVu;
    v.innerHTML = `<section class="page pub"><p class="pf-src">Chargement du profil…</p></section>`;
    if (!sb) { v.innerHTML = `<section class="page pub"><h1>Profil introuvable</h1><p class="pf-src">Les profils publics demandent la sauvegarde en ligne, pas encore activée sur ce site.</p></section>`; return; }
    const { data } = await sb.from('profils').select('id,pseudo,carte').eq('pseudo', h).maybeSingle();
    if (view !== 'u' || profilVu !== h) return;
    if (!data) { v.innerHTML = `<section class="page pub"><h1>Profil introuvable</h1><p class="pf-src">Personne ne s’appelle « ${esc(h)} » sur GameAURA.</p></section>`; return; }
    const c = data.carte || {}, moi = session && session.user.id === data.id;
    if (c.prive && !moi) { v.innerHTML = `<section class="page pub"><h1>Profil privé</h1><p class="pf-src">@${esc(data.pseudo)} n’a pas rendu son profil visible.</p></section>`; return; }
    const cp = moi ? null : compatibilite(c);
    let suivi = false;
    if (session && !moi) { const r = await sb.from('abonnements').select('suivi').eq('suiveur', session.user.id).eq('suivi', data.id).maybeSingle(); suivi = !!r.data; }
    const jaq = g => `<li><a class="pub-lien" href="#jeu/${slugJeu(g.t)}"><div class="cover"><div class="cover-empty">${esc(g.t)}</div>${g.c ? `<img src="${esc(g.c)}" alt="" loading="lazy">` : ''}</div><b>${esc(g.t)}</b>${g.n ? `<small>${'★'.repeat(Math.round(g.n))}</small>` : ''}</a></li>`;
    v.innerHTML = `<section class="page pub">
      <header class="pub-head">
        <span class="avatar pub-av"></span>
        <div><h1>${esc(c.pseudo || data.pseudo)}</h1><p>@${esc(data.pseudo)} · niveau ${c.niveau || 1} · ${c.stats ? c.stats.joues : 0} jeux joués</p></div>
        <div class="pub-acts">
          ${moi ? '<a class="btn btn-ghost" href="#compte">Gérer mon compte</a>' : session ? `<button type="button" class="btn ${suivi ? 'btn-ghost' : 'btn-main'}" data-suivre="${data.id}" data-etat="${suivi ? 1 : 0}">${suivi ? 'Suivi' : 'Suivre'}</button>` : '<a class="btn btn-main" href="#compte">Se connecter pour suivre</a>'}
          <button type="button" class="btn btn-ghost" data-copier-lien>Copier le lien</button>
        </div>
      </header>
      ${cp ? `<div class="pub-compat" style="--pc:${cp.pc}"><b>${cp.pc} %</b><div><strong>de goûts en commun</strong><span>${cp.communs} jeu${cp.communs > 1 ? 'x' : ''} joué${cp.communs > 1 ? 's' : ''} en commun${cp.topCommun ? `, dont ${cp.topCommun} dans vos deux tops` : ''}</span></div></div>` : ''}
      ${(c.vitrine || []).length ? `<h2 class="tro-t">Vitrine</h2><div class="cc-vitrine">${c.vitrine.map(id => CARTE[id]).filter(Boolean).map(k => carteHTML(k, { tilt: true, sansNb: true })).join('')}</div>` : ''}
      <h2 class="tro-t">Top 10</h2>
      ${(c.top || []).length ? `<ol class="pub-grid pub-top">${c.top.map(jaq).join('')}</ol>` : '<p class="pf-src">Pas encore de top.</p>'}
      <h2 class="tro-t">Derniers jeux joués</h2>
      ${(c.recents || []).length ? `<ul class="pub-grid">${c.recents.map(jaq).join('')}</ul>` : '<p class="pf-src">Rien pour l’instant.</p>'}
    </section>`;
    paintAvatar(v.querySelector('.pub-av'), { pseudo: c.pseudo, avatar: c.avatar, cadre: c.cadre });
    document.title = `${c.pseudo || data.pseudo} · GameAURA`;
  }

  /* ---------- Amis : fil des derniers jeux des gens suivis ---------- */
  async function renderAmis(v) {
    if (!sb || !session) {
      v.innerHTML = `<section class="page amis"><header class="page-head"><div><h1>Amis</h1><p>Suis tes amis, vois ce qu’ils jouent et compare vos goûts.</p></div></header>
        <div class="cc-box amis-vide"><b>${sb ? 'Connecte-toi pour suivre tes amis' : 'Bientôt disponible'}</b><span>${sb ? 'Ton compte garde aussi tes jeux à l’abri si tu changes d’appareil.' : 'Les amis demandent la sauvegarde en ligne, pas encore activée sur ce site.'}</span>${sb ? '<a class="btn btn-main" href="#compte">Se connecter</a>' : ''}</div></section>`;
      return;
    }
    v.innerHTML = `<section class="page amis"><header class="page-head"><div><h1>Amis</h1><p>Ce que jouent les gens que tu suis.</p></div></header>
      <form class="amis-cherche" data-amis-cherche autocomplete="off"><input name="h" placeholder="Pseudo d’un ami (ex. yu_42)" spellcheck="false" aria-label="Pseudo d’un ami"><button class="btn btn-main" type="submit">Voir son profil</button></form>
      <div id="amis-fil"><p class="pf-src">Chargement…</p></div></section>`;
    const { data: ab } = await sb.from('abonnements').select('suivi').eq('suiveur', session.user.id);
    const ids = (ab || []).map(x => x.suivi);
    const fil = $('#amis-fil');
    if (!fil || view !== 'amis') return;
    if (!ids.length) { fil.innerHTML = '<p class="pf-src">Tu ne suis personne pour l’instant. Cherche le pseudo d’un ami, ou envoie-lui le lien de ton profil.</p>'; return; }
    const { data: ps } = await sb.from('profils').select('id,pseudo,carte').in('id', ids);
    const items = (ps || []).flatMap(p => (p.carte.recents || []).map(g => ({ ...g, h: p.pseudo, nom: p.carte.pseudo || p.pseudo }))).sort((a, b) => b.a - a.a).slice(0, 40);
    fil.innerHTML = `<div class="amis-liste">${(ps || []).map(p => `<a class="amis-chip" href="#u/${esc(p.pseudo)}">${esc(p.carte.pseudo || p.pseudo)}<small>@${esc(p.pseudo)}</small></a>`).join('')}</div>
      <ul class="amis-fil">${items.map(g => `<li><a href="#u/${esc(g.h)}">${esc(g.nom)}</a> a joué à <a class="amis-jeu" href="#jeu/${slugJeu(g.t)}">${esc(g.t)}</a>${g.n ? ` <span class="amis-note">${'★'.repeat(Math.round(g.n))}</span>` : ''}<small>${g.a ? new Date(g.a).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : ''}</small></li>`).join('')}</ul>`;
  }

  /* ---------- Page Compte ---------- */
  function peindreSync() {
    const el = $('#sync-etat');
    if (!el) return;
    const t = +(lsGet('gameaura.sync') || 0);
    el.textContent = syncEtat === 'envoi' ? 'Sauvegarde en cours…' : syncEtat === 'erreur' ? 'La sauvegarde a échoué. Vérifie ta connexion.' : t ? `Sauvegardé ${new Date(t).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : '';
  }
  function renderCompte(v) {
    const handle = lsGet('gameaura.handle') || '', pub = lsGet(PUB_KEY) === '1';
    const fichier = `<div class="cc-box"><h2 class="cc-h">Sauvegarde dans un fichier</h2><p class="cc-note">Télécharge tes jeux, ton profil et tes cartes dans un fichier, pour les garder ou les remettre sur un autre appareil.</p>
      <div class="cine-btns"><button type="button" class="btn btn-main" data-export>Télécharger ma sauvegarde</button><label class="btn btn-ghost compte-import">Remettre une sauvegarde<input type="file" accept="application/json,.json" data-import hidden></label></div></div>`;
    if (!sb) {
      v.innerHTML = `<section class="page compte"><header class="page-head"><div><h1>Compte</h1><p>Tes données sont enregistrées sur cet appareil seulement.</p></div></header>${fichier}
        <div class="cc-box"><h2 class="cc-h">Sauvegarde en ligne</h2><p class="cc-note">Pas encore activée sur ce site.</p></div>
        <p class="lg-liens"><a href="#confidentialite">Confidentialité</a> · <a href="#conditions">Conditions d’utilisation</a></p></section>`;
      return;
    }
    if (!session) {
      v.innerHTML = `<section class="page compte"><header class="page-head"><div><h1>Compte</h1><p>Crée un compte pour ne jamais perdre tes jeux, les retrouver sur tous tes appareils et suivre tes amis.</p></div></header>
        <form class="cc-box compte-form" data-auth autocomplete="on">
          <div class="oauth" id="oauth" hidden></div>
          <label class="field"><span>Email</span><input name="email" type="email" required autocomplete="email"></label>
          <label class="field"><span>Mot de passe</span><input name="mdp" type="password" required minlength="8" autocomplete="current-password"></label>
          <p class="cnx-err" hidden></p>
          <div class="cine-btns"><button class="btn btn-main" type="submit" data-mode="connexion">Se connecter</button><button class="btn btn-ghost" type="submit" data-mode="inscription">Créer un compte</button></div>
          <p class="cc-note">Ton mot de passe est géré par Supabase, le service de sauvegarde. GameAURA ne le voit jamais.</p>
          <p class="cc-note">En créant un compte, tu acceptes les <a href="#conditions">conditions d’utilisation</a> et la <a href="#confidentialite">politique de confidentialité</a>.</p>
        </form>${fichier}</section>`;
      peindreFournisseurs();
      return;
    }
    v.innerHTML = `<section class="page compte"><header class="page-head"><div><h1>Compte</h1><p>Connecté avec ${esc(session.user.email || '')}.</p></div></header>
      <div class="cc-box"><h2 class="cc-h">Sauvegarde en ligne</h2><p class="cc-note">Chaque changement est sauvegardé tout seul quelques secondes après.</p><p class="compte-sync" id="sync-etat"></p>
        <div class="cine-btns"><button type="button" class="btn btn-main" data-sync>Sauvegarder maintenant</button><button type="button" class="btn btn-ghost" data-deco>Se déconnecter</button></div></div>
      <form class="cc-box compte-form" data-public autocomplete="off"><h2 class="cc-h">Profil public</h2>
        <p class="cc-note">Ton top 10, tes derniers jeux, ta vitrine, et tes notes et critiques sur la page de chaque jeu, visibles par tous. Ton journal reste privé.</p>
        <label class="field"><span>Ton pseudo public (3 à 20 lettres minuscules, chiffres ou _)</span><input name="h" value="${esc(handle)}" pattern="[a-z0-9_]{3,20}" required spellcheck="false"></label>
        <label class="compte-check"><input type="checkbox" name="pub" ${pub ? 'checked' : ''}> Rendre mon profil visible</label>
        <p class="cnx-err" hidden></p>
        <div class="cine-btns"><button class="btn btn-main" type="submit">Enregistrer</button>${handle && pub ? `<a class="btn btn-ghost" href="#u/${esc(handle)}">Voir mon profil</a><button type="button" class="btn btn-ghost" data-copier-lien="${esc(handle)}">Copier mon lien</button>` : ''}</div>
      </form>${fichier}
      <div class="cc-box compte-danger"><h2 class="cc-h">Supprimer mon compte</h2><p class="cc-note">Efface pour de bon ta sauvegarde en ligne, ton profil public, tes avis et tes abonnements.</p><button type="button" class="btn btn-ghost btn-danger" data-suppr-compte>Supprimer mon compte</button></div>
      <p class="lg-liens"><a href="#confidentialite">Confidentialité</a> · <a href="#conditions">Conditions d’utilisation</a></p></section>`;
    peindreSync();
  }

  document.addEventListener('click', async e => {
    if (e.target.closest('[data-export]')) return exporterFichier();
    if (e.target.closest('[data-sync]')) return pousser();
    if (e.target.closest('[data-deco]')) { await sb.auth.signOut(); toast('Déconnecté. Tes données restent sur cet appareil.'); return; }
    const cl = e.target.closest('[data-copier-lien]');
    if (cl) {
      const h = cl.dataset.copierLien || profilVu;
      const url = location.href.split('#')[0] + '#u/' + h;
      try { await navigator.clipboard.writeText(url); toast('Lien copié.'); } catch (err) { ask({ titre: 'Ton lien', texte: 'Copie-le et envoie-le à tes amis.', valeur: url, copie: true }); }
      return;
    }
    const s = e.target.closest('[data-suivre]');
    if (s && session) {
      s.disabled = true;
      const id = s.dataset.suivre, on = s.dataset.etat === '1';
      const r = on ? await sb.from('abonnements').delete().eq('suiveur', session.user.id).eq('suivi', id)
        : await sb.from('abonnements').insert({ suiveur: session.user.id, suivi: id });
      s.disabled = false;
      if (r.error) return toast('Impossible pour l’instant. Réessaie.');
      s.dataset.etat = on ? '0' : '1'; s.textContent = on ? 'Suivre' : 'Suivi';
      s.classList.toggle('btn-main', on); s.classList.toggle('btn-ghost', !on);
      play(on ? 'tick' : 'yes');
    }
  });
  document.addEventListener('change', e => { const f = e.target.closest('[data-import]'); if (f && f.files[0]) importerFichier(f.files[0]); });
  document.addEventListener('submit', async e => {
    const auth = e.target.closest('[data-auth]'), pubF = e.target.closest('[data-public]'), cherche = e.target.closest('[data-amis-cherche]');
    if (!auth && !pubF && !cherche) return;
    e.preventDefault();
    if (cherche) { const h = cherche.elements.h.value.trim().toLowerCase().replace(/^@/, ''); if (h) location.hash = '#u/' + h; return; }
    const err = e.target.querySelector('.cnx-err');
    const montrer = m => { err.hidden = !m; err.textContent = m || ''; if (m) play('no'); };
    if (auth) {
      const mode = (e.submitter && e.submitter.dataset.mode) || 'connexion';
      const email = auth.elements.email.value.trim(), password = auth.elements.mdp.value;
      const r = mode === 'inscription' ? await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.href.split('#')[0] + '#compte' } }) : await sb.auth.signInWithPassword({ email, password });
      if (r.error) return montrer(/Invalid login/i.test(r.error.message) ? 'Email ou mot de passe incorrect.' : /registered/i.test(r.error.message) ? 'Un compte existe déjà avec cet email. Connecte-toi.' : /Password/i.test(r.error.message) ? 'Le mot de passe doit faire au moins 8 caractères.' : r.error.message);
      if (mode === 'inscription' && !r.data.session) return montrer('Compte créé. Ouvre l’email de confirmation, puis connecte-toi.');
      montrer(''); play('yes');
      return;
    }
    const h = pubF.elements.h.value.trim().toLowerCase(), pub = pubF.elements.pub.checked;
    if (!handleOk(h)) return montrer('Le pseudo doit faire 3 à 20 caractères : lettres minuscules, chiffres ou _.');
    const r = await sb.from('profils').upsert({ id: session.user.id, pseudo: h, carte: pub ? carteProfil() : { pseudo: (profil && profil.pseudo) || '', prive: true }, maj: new Date().toISOString() });
    if (r.error) return montrer(/duplicate|unique/i.test(r.error.message) ? 'Ce pseudo est déjà pris. Essaie-en un autre.' : 'Impossible d’enregistrer pour l’instant.');
    lsPut('gameaura.handle', h); lsPut(PUB_KEY, pub ? '1' : '0');
    publierAvis();
    play('yes'); toast(pub ? 'Profil public enregistré.' : 'Profil privé.');
    render();
  });

  if (sb) {
    sb.auth.onAuthStateChange((evt, s) => {
      const avant = session;
      session = s;
      document.documentElement.classList.toggle('connecte', !!s);
      if (s && !avant) tirerCompte(evt === 'SIGNED_IN');
      if (['compte', 'amis', 'u'].includes(view)) render();
    });
  }

  /* =====================================================================
     Page commune d'un jeu : note moyenne, joueurs, tops et critiques de tous les profils publics
     ===================================================================== */
  const slugJeu = t => norm(t).replace(/ /g, '-').slice(0, 120);
  // Publie mes avis (note, critique, place dans le top) quand mon profil est public ; les retire sinon
  async function publierAvis() {
    if (!sb || !session) return;
    const pub = lsGet('gameaura.public') === '1' && lsGet('gameaura.handle');
    if (!pub) { await sb.from('avis').delete().eq('user_id', session.user.id); return; }
    const lignes = db.games.filter(g => g.statut === 'joue').map(g => {
      const r = db.top.indexOf(g.id);
      return { user_id: session.user.id, jeu: slugJeu(g.titre), titre: g.titre.slice(0, 200), cover: (g.cover || '').startsWith('http') || (g.cover || '').startsWith('img/') ? g.cover.slice(0, 600) : '',
        note: g.note ? Math.min(5, Math.max(.5, g.note)) : null, critique: (g.critique || '').trim().slice(0, 500), top_rang: r >= 0 && r < 10 ? r + 1 : null, maj: new Date(g.ajout || Date.now()).toISOString() };
    }).filter(l => l.jeu);
    const vus = new Set(), uniques = lignes.filter(l => !vus.has(l.jeu) && vus.add(l.jeu));
    for (let i = 0; i < uniques.length; i += 200) await sb.from('avis').upsert(uniques.slice(i, i + 200), { onConflict: 'user_id,jeu' });
    const { data } = await sb.from('avis').select('jeu').eq('user_id', session.user.id);
    const enTrop = (data || []).map(x => x.jeu).filter(j => !vus.has(j));
    if (enTrop.length) await sb.from('avis').delete().eq('user_id', session.user.id).in('jeu', enTrop);
  }

  let jeuVu = null;
  async function renderJeu(v) {
    const slug = jeuVu;
    const moi = db.games.find(g => slugJeu(g.titre) === slug);
    const entete = (titre, cover, annee) => `<header class="jp-head">
        <div class="jp-cover"><div class="cover-empty">${esc(titre)}</div>${cover ? `<img src="${esc(cover)}" alt="">` : ''}</div>
        <div class="jp-id"><p class="kicker">Page du jeu</p><h1>${esc(titre)}</h1>${annee ? `<p class="jp-an">${annee}</p>` : ''}
          <div class="jp-acts">${moi ? `<button type="button" class="btn btn-ghost" data-ouvrir-jeu="${esc(moi.id)}">Ma fiche</button>` : `<button type="button" class="btn btn-main" data-ajout-jeu>Ajouter à mes jeux</button>`}
          <button type="button" class="btn btn-ghost" data-copier-jeu>Copier le lien</button></div></div>
      </header>`;
    v.innerHTML = `<section class="page jp">${entete(moi ? moi.titre : slug.replace(/-/g, ' '), moi && moi.cover, moi && moi.annee)}<p class="pf-src">Chargement des avis…</p></section>`;
    if (!sb) { v.querySelector('.pf-src').textContent = 'Les avis des autres joueurs demandent la sauvegarde en ligne, pas encore activée sur ce site.'; return; }
    const { data, error } = await sb.from('avis').select('note,critique,top_rang,maj,titre,cover,profils(pseudo,carte->>pseudo)').eq('jeu', slug).order('maj', { ascending: false }).limit(300);
    if (view !== 'jeu' || jeuVu !== slug) return;
    if (error) { v.querySelector('.pf-src').textContent = 'Impossible de charger les avis pour l’instant.'; return; }
    const avis = data || [];
    const ref = avis.find(a => a.cover) || avis[0];
    const titre = moi ? moi.titre : ref ? ref.titre : slug.replace(/-/g, ' ');
    const notes = avis.filter(a => a.note).map(a => +a.note);
    const moy = notes.length ? notes.reduce((s, n) => s + n, 0) / notes.length : 0;
    const dist = [1, 2, 3, 4, 5].map(k => notes.filter(n => Math.ceil(n) === k).length), maxD = Math.max(1, ...dist);
    const tops = avis.filter(a => a.top_rang), n1 = avis.filter(a => a.top_rang === 1).length;
    const crit = avis.filter(a => a.critique).slice(0, 30);
    const nom = a => (a.profils && (a.profils.pseudo || '')) || '';
    v.innerHTML = `<section class="page jp">${entete(titre, (moi && moi.cover) || (ref && ref.cover), moi && moi.annee)}
      <div class="jp-stats">
        <div class="cc-box jp-moy"><small>Note moyenne</small><b>${notes.length ? moy.toFixed(1).replace('.', ',') : '–'}</b><span>${notes.length ? `${notes.length} note${notes.length > 1 ? 's' : ''}` : 'Pas encore de note'}</span>
          ${notes.length ? `<div class="jp-dist">${dist.map((d, i) => `<i style="--h:${Math.round(d / maxD * 100)}%" title="${i + 1} étoile${i ? 's' : ''} : ${d}"></i>`).join('')}</div>` : ''}</div>
        <div class="cc-box"><small>Joueurs</small><b>${avis.length}</b><span>${avis.length > 1 ? 'joueurs l’ont joué' : avis.length ? 'joueur l’a joué' : 'Personne pour l’instant'}</span></div>
        <div class="cc-box"><small>Dans les tops</small><b>${tops.length}</b><span>${n1 ? `dont ${n1} en n°1` : tops.length ? 'dans un top 10' : 'Dans aucun top pour l’instant'}</span></div>
      </div>
      <h2 class="tro-t">Critiques</h2>
      ${crit.length ? `<ul class="jp-crit">${crit.map(a => `<li><div class="jp-crit-h"><a href="#u/${esc(nom(a))}">@${esc(nom(a))}</a>${a.note ? `<span class="amis-note">${stars(+a.note)}</span>` : ''}${a.top_rang ? `<em>n°${a.top_rang} de son top</em>` : ''}</div><p>${esc(a.critique)}</p></li>`).join('')}</ul>`
        : '<p class="pf-src">Aucune critique publique pour ce jeu. Sois le premier : note-le et écris un avis, avec un profil public.</p>'}
    </section>`;
    document.title = `${titre} · GameAURA`;
  }
  document.addEventListener('click', async e => {
    const o = e.target.closest('[data-ouvrir-jeu]');
    if (o) return openGame(o.dataset.ouvrirJeu);
    if (e.target.closest('[data-copier-jeu]')) {
      const url = location.href.split('#')[0] + '#jeu/' + jeuVu;
      try { await navigator.clipboard.writeText(url); toast('Lien copié.'); } catch (err) { ask({ titre: 'Lien du jeu', valeur: url, copie: true }); }
      return;
    }
    if (e.target.closest('[data-ajout-jeu]')) {
      const t = $('.jp h1') && $('.jp h1').textContent, im = $('.jp-cover img');
      if (t) { add({ titre: t, cover: im ? im.getAttribute('src') : '' }); render(); }
    }
  });

  /* =====================================================================
     Pages légales et suppression du compte
     ===================================================================== */
  function renderLegal(v, quoi) {
    const maj = '1er décembre 2026';
    const conf = `<h1>Confidentialité</h1><p class="lg-maj">Dernière mise à jour : ${maj}</p>
      <h2>En bref</h2><p>GameAURA sert à garder la liste de tes jeux. Sans compte, tout reste dans ton navigateur et rien n’est envoyé à un serveur. Avec un compte, tes données sont sauvegardées en ligne pour que tu les retrouves partout. On ne vend rien, on n’affiche pas de publicité et on ne te suit pas d’un site à l’autre.</p>
      <h2>Ce qui est enregistré</h2>
      <ul><li><b>Sans compte</b> : tes jeux, notes, critiques, journal, profil (pseudo, avatar, thème, consoles), cartes et réglages, dans le stockage de ton navigateur (localStorage). Ils ne quittent pas ton appareil.</li>
      <li><b>Avec un compte</b> : ton adresse email et ton mot de passe, gérés par Supabase (le mot de passe est chiffré, GameAURA ne le voit jamais), et une copie de tes données ci-dessus, lisible par toi seul.</li>
      <li><b>Profil public</b> (seulement si tu l’actives) : ton pseudo public, ton avatar, ton niveau, ton top 10, tes derniers jeux, ta vitrine de cartes, et tes notes, critiques et places dans le top pour chaque jeu joué. Ces informations sont visibles par tout le monde, sur ta page et sur la page de chaque jeu.</li>
      <li><b>Connexion avec Google ou Discord</b> : on reçoit seulement ton adresse email et l’identifiant de ton compte, pour te reconnaître.</li></ul>
      <h2>Où sont les données</h2><p>Le site est hébergé par GitHub Pages (GitHub, Inc.). Les comptes et sauvegardes sont stockés chez Supabase (Supabase, Inc.). Ces services peuvent traiter des données hors de l’Union européenne, avec les garanties prévues par leurs conditions.</p>
      <h2>Services tiers contactés par ton navigateur</h2><ul><li>Steam (jaquettes) et Wikimedia (jaquettes et recherche de jeux) : ton navigateur leur demande des images ou des résultats, ce qui leur transmet ton adresse IP. Le texte tapé dans la recherche est envoyé à Wikipédia quand le jeu n’est pas dans nos listes.</li>
      <li>Import Steam, Xbox ou PlayStation : seulement si tu le lances, et uniquement depuis le serveur local décrit dans Connexions.</li></ul>
      <h2>Cookies</h2><p>Aucun cookie publicitaire ou de mesure d’audience. Le site utilise le stockage du navigateur pour fonctionner (tes données, ta session de connexion, la langue).</p>
      <h2>Combien de temps</h2><p>Tant que ton compte existe. Si tu le supprimes, tout est effacé immédiatement de la base : sauvegarde, profil public, avis et abonnements.</p>
      <h2>Tes droits</h2><p>Tu peux à tout moment télécharger tes données (Compte, « Télécharger ma sauvegarde »), les corriger dans le site, rendre ton profil privé ou supprimer ton compte (Compte, « Supprimer mon compte »). Pour toute autre demande : <a href="https://github.com/Yukouf/GameAURA/issues" target="_blank" rel="noopener">github.com/Yukouf/GameAURA/issues</a>. Tu peux aussi saisir la CNIL (cnil.fr).</p>`;
    const cgu = `<h1>Conditions d’utilisation</h1><p class="lg-maj">Dernière mise à jour : ${maj}</p>
      <h2>Le service</h2><p>GameAURA est un carnet de jeux vidéo gratuit : liste de jeux, top 10, critiques, trophées, cartes à collectionner et profils publics. Il est fourni tel quel, sans garantie de disponibilité, et peut évoluer ou s’arrêter.</p>
      <h2>Ton compte</h2><p>Tu dois avoir au moins 15 ans pour créer un compte, ou l’accord d’un parent. Tu es responsable de ton mot de passe. Un compte par personne.</p>
      <h2>Ce que tu publies</h2><p>Ton pseudo, ton avatar et tes critiques publiques doivent respecter la loi et les autres : pas d’insultes, de harcèlement, de contenu haineux, sexuel ou illégal, pas d’usurpation d’identité, pas de spam. Les contenus qui ne respectent pas ces règles peuvent être retirés et le compte fermé.</p><p>Tu restes propriétaire de tes critiques. En les rendant publiques, tu autorises GameAURA à les afficher sur le site.</p>
      <h2>Jeux, jaquettes et personnages</h2><p>Les jeux, leurs jaquettes et leurs personnages appartiennent à leurs éditeurs. GameAURA n’est affilié à aucun d’eux. Les cartes à collectionner sont gratuites, sans achat ni valeur marchande, et ne peuvent pas être échangées contre de l’argent.</p>
      <h2>Responsabilité</h2><p>Garde une sauvegarde de tes données (Compte, « Télécharger ma sauvegarde ») : GameAURA ne peut pas garantir qu’aucune donnée ne sera jamais perdue.</p>
      <h2>Contact</h2><p><a href="https://github.com/Yukouf/GameAURA/issues" target="_blank" rel="noopener">github.com/Yukouf/GameAURA/issues</a></p>`;
    const confEn = `<h1>Privacy</h1><p class="lg-maj">Last updated: December 1, 2026</p>
      <h2>In short</h2><p>GameAURA keeps the list of your games. Without an account, everything stays in your browser and nothing is sent to a server. With an account, your data is backed up online so you can find it anywhere. We don’t sell anything, show ads or track you across sites.</p>
      <h2>What is stored</h2>
      <ul><li><b>Without an account</b>: your games, ratings, reviews, journal, profile (username, avatar, theme, consoles), cards and settings, in your browser’s storage (localStorage). They never leave your device.</li>
      <li><b>With an account</b>: your email address and password, handled by Supabase (the password is encrypted, GameAURA never sees it), and a copy of the data above, readable by you only.</li>
      <li><b>Public profile</b> (only if you turn it on): your public username, avatar, level, top 10, recent games, card showcase, and your ratings, reviews and top positions for each game played. This is visible to everyone, on your page and on each game’s page.</li>
      <li><b>Signing in with Google or Discord</b>: we only receive your email address and account ID, to recognize you.</li></ul>
      <h2>Where the data lives</h2><p>The site is hosted by GitHub Pages (GitHub, Inc.). Accounts and backups are stored by Supabase (Supabase, Inc.). These services may process data outside the European Union, with the safeguards set out in their terms.</p>
      <h2>Third-party services your browser contacts</h2><ul><li>Steam (covers) and Wikimedia (covers and game search): your browser asks them for images or results, which shares your IP address with them. The text you type in search is sent to Wikipedia when the game isn’t in our lists.</li>
      <li>Steam, Xbox or PlayStation import: only if you start it, and only through the local server described in Connections.</li></ul>
      <h2>Cookies</h2><p>No advertising or analytics cookies. The site uses browser storage to work (your data, your sign-in session, the language).</p>
      <h2>How long</h2><p>As long as your account exists. If you delete it, everything is erased from the database immediately: backup, public profile, reviews and follows.</p>
      <h2>Your rights</h2><p>At any time you can download your data (Account, “Download my backup”), correct it on the site, make your profile private or delete your account (Account, “Delete my account”). For anything else: <a href="https://github.com/Yukouf/GameAURA/issues" target="_blank" rel="noopener">github.com/Yukouf/GameAURA/issues</a>. You can also contact your data protection authority (CNIL in France).</p>`;
    const cguEn = `<h1>Terms of use</h1><p class="lg-maj">Last updated: December 1, 2026</p>
      <h2>The service</h2><p>GameAURA is a free video game journal: game lists, top 10, reviews, trophies, collectible cards and public profiles. It is provided as is, with no guarantee of availability, and may change or stop.</p>
      <h2>Your account</h2><p>You must be at least 15 to create an account, or have a parent’s consent. You are responsible for your password. One account per person.</p>
      <h2>What you publish</h2><p>Your username, avatar and public reviews must respect the law and other people: no insults, harassment, hateful, sexual or illegal content, no impersonation, no spam. Content that breaks these rules may be removed and the account closed.</p><p>You keep ownership of your reviews. By making them public, you allow GameAURA to display them on the site.</p>
      <h2>Games, covers and characters</h2><p>Games, their covers and characters belong to their publishers. GameAURA is not affiliated with any of them. Collectible cards are free, with no purchases or market value, and cannot be exchanged for money.</p>
      <h2>Liability</h2><p>Keep a backup of your data (Account, “Download my backup”): GameAURA cannot guarantee that no data will ever be lost.</p>
      <h2>Contact</h2><p><a href="https://github.com/Yukouf/GameAURA/issues" target="_blank" rel="noopener">github.com/Yukouf/GameAURA/issues</a></p>`;
    const en = window.GA_LANG === 'en';
    v.innerHTML = `<section class="page legal" ${en ? 'data-notr' : ''}>${quoi === 'conditions' ? (en ? cguEn : cgu) : (en ? confEn : conf)}
      <p class="lg-liens"><a href="#confidentialite">${en ? 'Privacy' : 'Confidentialité'}</a> · <a href="#conditions">${en ? 'Terms of use' : 'Conditions d’utilisation'}</a> · <a href="#compte">${en ? 'Account' : 'Compte'}</a></p></section>`;
  }
  const renderConfidentialite = v => renderLegal(v, 'confidentialite');
  const renderConditions = v => renderLegal(v, 'conditions');

  async function supprimerCompte() {
    if (!sb || !session) return;
    const ok = await ask({ titre: 'Supprimer ton compte ?', texte: 'Ta sauvegarde en ligne, ton profil public, tes avis et tes abonnements seront effacés pour de bon. Les données de cet appareil restent, tu pourras les supprimer à part.', ok: 'Supprimer mon compte', danger: true });
    if (!ok) return;
    const { error } = await sb.rpc('supprimer_mon_compte');
    if (error) { toast('La suppression a échoué. Réessaie, ou écris-nous depuis la page Confidentialité.'); return; }
    await sb.auth.signOut();
    ['gameaura.handle', 'gameaura.public', 'gameaura.sync'].forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* rien */ } });
    toast('Compte supprimé. Tes données restent sur cet appareil.');
    render();
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-suppr-compte]')) supprimerCompte(); });

  /* ---------- Connexion avec Google ou Discord ---------- */
  let fournisseurs = null;
  async function chargerFournisseurs() {
    if (!sb || fournisseurs) return fournisseurs;
    try {
      const r = await fetch(CFG.supabaseUrl + '/auth/v1/settings', { headers: { apikey: CFG.supabaseKey } });
      const d = await r.json();
      fournisseurs = { google: !!(d.external && d.external.google), discord: !!(d.external && d.external.discord) };
    } catch (e) { fournisseurs = { google: false, discord: false }; }
    return fournisseurs;
  }
  async function peindreFournisseurs() {
    const box = $('#oauth');
    if (!box) return;
    const f = await chargerFournisseurs();
    if (!f || (!f.google && !f.discord)) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = `${f.google ? '<button type="button" class="btn btn-oauth" data-oauth="google"><span class="oa-ic oa-g" aria-hidden="true">G</span>Continuer avec Google</button>' : ''}
      ${f.discord ? '<button type="button" class="btn btn-oauth" data-oauth="discord"><span class="oa-ic oa-d" aria-hidden="true"></span>Continuer avec Discord</button>' : ''}
      <p class="oauth-ou"><span>ou avec ton email</span></p>`;
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-oauth]');
    if (!b || !sb) return;
    b.disabled = true;
    const { error } = await sb.auth.signInWithOAuth({ provider: b.dataset.oauth, options: { redirectTo: location.href.split('#')[0] + '#compte' } });
    if (error) { b.disabled = false; toast('Connexion impossible pour l’instant.'); }
  });

  /* =====================================================================
     Connexions : récupérer automatiquement les jeux joués sur Steam, Xbox, PlayStation.
     Passe par le serveur local (serve.py) : un navigateur ne peut pas interroger ces services directement.
     ===================================================================== */
  const CNX_KEY = 'gameaura.cnx';
  const cnxGet = () => { try { return JSON.parse(localStorage.getItem(CNX_KEY)) || {}; } catch (e) { return {}; } };
  const cnxSet = v => { try { localStorage.setItem(CNX_KEY, JSON.stringify(v)); } catch (e) { /* quota */ } };
  const PLATS = {
    steam: { nom: 'Steam', c: '#66c0f4', bg: '#1b2838', champs: [['profil', 'Ton profil Steam', 'Rempli tout seul après « Se connecter avec Steam »', false]],
      etapes: ['Dans Steam : Profil, Modifier le profil, Confidentialité, mets « Détails des jeux » sur Public.', 'Clique sur « Se connecter avec Steam » : tu te connectes sur le site de Steam, ton profil est reconnu tout seul.'] },
    xbox: { nom: 'Xbox', c: '#7fd36b', bg: '#0e3a12', champs: [['key', 'Ta clé OpenXBL', 'Clé personnelle', true]],
      etapes: ['Xbox n’a pas d’accès ouvert : on passe par OpenXBL, un service indépendant et gratuit.', 'Connecte-toi sur <a href="https://xbl.io" target="_blank" rel="noopener">xbl.io</a> avec ton compte Microsoft, puis crée une clé dans « API Keys ».', 'Colle la clé ci-dessous.'] },
    psn: { nom: 'PlayStation', c: '#5a9bff', bg: '#0a1f4a', champs: [['npsso', 'Ton code NPSSO', '64 caractères', true]], secret: true,
      etapes: ['Sony n’a pas d’accès public : on utilise ton code de session (NPSSO), comme les applis de suivi de trophées.', 'Connecte-toi sur <a href="https://www.playstation.com" target="_blank" rel="noopener">playstation.com</a>, puis ouvre <a href="https://ca.account.sony.com/api/v1/ssocookie" target="_blank" rel="noopener">cette page</a> : copie la valeur après "npsso".', 'Ce code donne accès à ton compte : il n’est jamais enregistré, ni ici ni sur le serveur. Ne le donne à personne.'] }
  };
  let cnxServeur = null, cnxResultat = null;
  async function cnxPing() {
    try { const r = await fetch('api/ping', { cache: 'no-store' }); cnxServeur = r.ok; } catch (e) { cnxServeur = false; }
    return cnxServeur;
  }
  // Clé Steam : saisie une seule fois, gardée par le serveur local (jamais renvoyée au navigateur)
  async function paintSteamBox() {
    const box = $('#cnx-steam');
    if (!box) return;
    let cle = false;
    try { const r = await fetch('api/steam/etat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); cle = r.ok && (await r.json()).cle; } catch (e) { /* serveur absent */ }
    box.innerHTML = `<a class="btn btn-steam" href="api/steam/connexion">Se connecter avec Steam</a>
      ${cle ? '<p class="cnx-ok">Clé Steam enregistrée sur cet ordinateur.</p>'
        : `<div class="cnx-cle"><p>Une seule fois : crée ta clé gratuite sur <a href="https://steamcommunity.com/dev/apikey" target="_blank" rel="noopener">steamcommunity.com/dev/apikey</a> (domaine : « localhost ») et colle-la ici.</p>
          <div class="cnx-cle-row"><input type="password" id="steam-cle" placeholder="32 caractères" autocomplete="off" spellcheck="false"><button type="button" class="btn btn-ghost" data-steam-cle>Enregistrer</button></div></div>`}`;
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-steam-cle]');
    if (!b) return;
    const inp = $('#steam-cle'), err = b.closest('form').querySelector('.cnx-err');
    b.disabled = true;
    try {
      const r = await fetch('api/steam/cle', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: inp.value.trim() }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.erreur || 'Clé refusée.');
      play('yes'); err.hidden = true; paintSteamBox();
    } catch (ex) { err.hidden = false; err.textContent = ex.message; play('no'); }
    finally { b.disabled = false; }
  });

  function renderConnexions(v) {
    const mem = cnxGet(), sync = (profil && profil.sync) || {};
    v.innerHTML = `<section class="page cnx">
      <header class="page-head"><div><h1>Connexions</h1><p>Récupère d’un coup les jeux auxquels tu as joué, avec ton temps de jeu quand la plateforme le donne. Tu vois la liste avant que rien ne soit ajouté.</p></div></header>
      <div class="cnx-srv" id="cnx-srv" hidden></div>
      <div class="cnx-grid">${Object.entries(PLATS).filter(([id]) => id !== 'liste').map(([id, P]) => `<article class="cnx-card" style="--pc:${P.c};--pb:${P.bg}">
        <header><span class="cnx-logo">${P.nom}</span>${sync[id] ? `<small>Dernier import le ${new Date(sync[id]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</small>` : ''}</header>
        <ol class="cnx-steps">${P.etapes.map(e => `<li>${e}</li>`).join('')}</ol>
        <form class="cnx-form" data-cnx="${id}" autocomplete="off">
          ${P.champs.map(([k, label, ph, pw]) => `<label class="field"><span>${label}</span><input name="${k}" ${pw ? 'type="password"' : ''} placeholder="${ph}" value="${P.secret ? '' : esc((mem[id] || {})[k] || '')}" spellcheck="false" autocomplete="off"></label>`).join('')}
          ${P.secret ? '' : `<label class="j-check"><input type="checkbox" name="memo"${mem[id] ? ' checked' : ''}><span>Se souvenir sur cet appareil</span></label>`}
          ${id === 'steam' ? '<div class="cnx-steam" id="cnx-steam"></div>' : ''}
          <button type="submit" class="btn btn-main">Récupérer mes jeux</button>
          <p class="cnx-err" role="alert" hidden></p>
        </form>
      </article>`).join('')}</div>
      <article class="cnx-card cnx-liste" style="--pc:#e5243b;--pb:#3a0d14">
        <header><span class="cnx-logo">Nintendo Switch, ou n’importe quelle liste</span></header>
        <p class="cnx-steps-p">Nintendo n’a aucun accès pour récupérer tes jeux. Colle simplement leurs noms, un par ligne (depuis tes notes, une capture recopiée, un tableur…), on retrouve les jaquettes.</p>
        <form class="cnx-form" data-cnx-liste autocomplete="off">
          <textarea name="liste" rows="6" placeholder="Mario Kart 8 Deluxe&#10;Animal Crossing&#10;Zelda Tears of the Kingdom"></textarea>
          <label class="field"><span>Sur quelle console ?</span><select name="console">${CONSOLES.map(c => `<option value="${c.id}"${(profil && profil.consoles[0]) === c.id ? ' selected' : ''}>${esc(c.nom)}</option>`).join('')}</select></label>
          <button type="submit" class="btn btn-main">Trouver mes jeux</button>
        </form>
      </article>
      <div id="cnx-res"></div>
    </section>`;
    cnxPing().then(ok => {
      const el = $('#cnx-srv');
      if (!el || ok) return;
      el.hidden = false;
      el.innerHTML = `<b>Le serveur local n’est pas lancé.</b> L’import a besoin de lui. Ferme la page, puis lance <code>python jeux/serve.py</code> depuis le dossier du site et rouvre <code>http://localhost:5500/jeux/</code>.`;
    });
    if (cnxResultat) renderApercu();
    // retour de la connexion Steam : « #connexions?steam=7656… »
    const m = location.hash.match(/steam=(\d{17}|refus)/);
    if (m) {
      const mem = cnxGet();
      if (m[1] !== 'refus') { mem.steam = { ...(mem.steam || {}), profil: m[1] }; cnxSet(mem); const f = v.querySelector('[data-cnx="steam"] [name="profil"]'); if (f) f.value = m[1]; toast('Compte Steam reconnu.'); }
      else toast('Connexion Steam annulée ou refusée.');
      history.replaceState(null, '', '#connexions');
    }
    paintSteamBox();
  }

  // Ce qui est déjà dans la ludothèque : par titre ou par numéro Steam
  function dejaLa(j) {
    const t = norm(j.titre);
    return db.games.find(g => norm(g.titre) === t || (j.appid && String(g.cover || '').includes(`/apps/${j.appid}/`)));
  }
  function renderApercu() {
    const box = $('#cnx-res'), R = cnxResultat;
    if (!box || !R) return;
    const P = PLATS[R.plateforme];
    const joues = R.jeux.filter(j => j.titre && (R.plateforme !== 'steam' || j.minutes > 0));
    const jamais = R.plateforme === 'steam' ? R.jeux.filter(j => j.titre && !j.minutes) : [];
    const nouveaux = joues.filter(j => !dejaLa(j)), connus = joues.filter(j => dejaLa(j));
    const h = j => j.minutes ? `${Math.max(1, Math.round(j.minutes / 60))} h` : '';
    box.innerHTML = `<section class="cnx-apercu" style="--pc:${P.c}">
      <h2>${P.nom} : ${joues.length} jeu${joues.length > 1 ? 'x' : ''} joué${joues.length > 1 ? 's' : ''}</h2>
      <p>${nouveaux.length} nouveau${nouveaux.length > 1 ? 'x' : ''} · ${connus.length} déjà dans ta liste${jamais.length ? ` · ${jamais.length} jamais lancé${jamais.length > 1 ? 's' : ''}` : ''}</p>
      ${nouveaux.length ? `<ul class="cnx-list">${nouveaux.slice(0, 60).map(j => `<li><span class="cnx-c">${j.appid ? `<img src="${esc(steam(j.appid))}" alt="" loading="lazy">` : j.image ? `<img src="${esc(j.image)}" alt="" loading="lazy">` : ''}</span><b>${esc(j.titre)}</b><small>${j.inconnu ? 'pas trouvé, ajouté sans jaquette' : h(j)}</small></li>`).join('')}${nouveaux.length > 60 ? `<li class="cnx-more">et ${nouveaux.length - 60} autres</li>` : ''}</ul>` : '<p class="pf-src">Tous ces jeux sont déjà dans ta liste.</p>'}
      <div class="cnx-opts">
        ${connus.length && joues.some(j => j.minutes) ? '<label class="j-check"><input type="checkbox" id="cnx-heures" checked><span>Mettre à jour les heures des jeux déjà présents</span></label>' : ''}
        ${jamais.length ? `<label class="j-check"><input type="checkbox" id="cnx-jamais"><span>Ajouter aussi les ${jamais.length} jeux jamais lancés dans « À jouer »</span></label>` : ''}
      </div>
      <div class="cnx-acts"><button type="button" class="btn btn-main btn-lg" data-cnx-ok>${nouveaux.length ? `Ajouter ${nouveaux.length} jeu${nouveaux.length > 1 ? 'x' : ''}` : 'Mettre à jour'}</button><button type="button" class="btn btn-ghost" data-cnx-cancel>Annuler</button></div>
    </section>`;
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function appliquerImport() {
    const R = cnxResultat;
    if (!R) return;
    const heures = $('#cnx-heures') ? $('#cnx-heures').checked : true, jamais = $('#cnx-jamais') && $('#cnx-jamais').checked;
    const ajoutes = [], avant = JSON.stringify(db);
    let maj = 0;
    R.jeux.forEach(j => {
      if (!j.titre) return;
      const joue = R.plateforme !== 'steam' || j.minutes > 0;
      if (!joue && !jamais) return;
      const g = dejaLa(j);
      const hh = j.minutes ? Math.max(1, Math.round(j.minutes / 60)) : 0;
      if (g) {
        if (heures && hh && num(g.journal && g.journal.heures) < hh) { g.journal = { ...(g.journal || {}), heures: String(hh) }; maj++; }
        if (joue && g.statut !== 'joue') { g.statut = 'joue'; maj++; }
        return;
      }
      const cover = j.appid ? steam(j.appid) : (j.image || '');
      const base = norm(j.titre).replace(/ /g, '-') || 'jeu';
      let id = base, i = 2;
      while (byId(id)) id = `${base}-${i++}`;
      const ng = { id, titre: j.titre.replace(/[™®]/g, '').trim(), annee: j.annee || anneeDe(j.titre, cover), cover, statut: joue ? 'joue' : 'a-jouer', note: null, critique: '', ajout: Date.now(), console: j.console || (R.plateforme === 'steam' ? 'pc' : 'pc'), source: R.plateforme };
      if (hh) ng.journal = { heures: String(hh) };
      db.games.push(ng);
      ajoutes.push(id);
    });
    if (profil) { profil.sync = { ...(profil.sync || {}), [R.plateforme]: Date.now() }; const c = consoleDe(R.plateforme); if (c && !profil.consoles.includes(c)) profil.consoles.push(c); persistProfil(); }
    save();
    cnxResultat = null;
    play('gold');
    render();
    toast(`${ajoutes.length} jeu${ajoutes.length > 1 ? 'x' : ''} ajouté${ajoutes.length > 1 ? 's' : ''}${maj ? `, ${maj} mis à jour` : ''} depuis ${PLATS[R.plateforme].nom}.`, () => { db = JSON.parse(avant); save(); render(); });
  }
  const consoleDe = p => ({ steam: 'pc', xbox: 'xsx', psn: 'ps5' }[p]);
  PLATS.liste = { nom: 'Ta liste', c: '#e5243b' };
  // Une ligne = un jeu : on cherche le titre le plus proche dans Découvrir et dans le catalogue
  function trouverTitre(ligne) {
    const t = norm(ligne);
    if (!t) return null;
    const candidats = [];
    Object.values(window.DECOUVERTE || {}).forEach(l => l.forEach(([titre, annee, cover]) => candidats.push({ titre, annee, cover: cover.startsWith('steam:') ? steam(cover.slice(6)) : cover })));
    (window.CATALOGUE || []).forEach(([titre, app, annee]) => candidats.push({ titre, annee, cover: steam(app) }));
    const mots = t.split(' ');
    let best = null, bs = 0;
    candidats.forEach(c => {
      const n = norm(c.titre);
      const nm = n.split(' '), trouves = mots.filter(m => nm.includes(m)).length;
      // tous les mots tapés présents dans le titre = bon signe, même si le titre officiel est plus long
      const sc = n === t ? 100 : n.startsWith(t) || t.startsWith(n) ? 85 - Math.abs(n.length - t.length) / 10 : trouves / mots.length * 80 - Math.max(0, nm.length - mots.length) * 2;
      if (sc > bs) { bs = sc; best = c; }
    });
    return bs >= 45 ? best : null;
  }
  document.addEventListener('submit', e => {
    const f = e.target.closest('[data-cnx-liste]');
    if (!f) return;
    e.preventDefault();
    const cons = f.elements.console.value, lignes = f.elements.liste.value.split(/\n+/).map(x => x.replace(/^[-*•\d.)\s]+/, '').trim()).filter(Boolean).slice(0, 300);
    if (!lignes.length) return;
    const vus = new Set(), jeux = [];
    lignes.forEach(l => {
      const c = trouverTitre(l), titre = c ? c.titre : l;
      if (vus.has(norm(titre))) return;
      vus.add(norm(titre));
      jeux.push({ id: 'liste:' + norm(titre), titre, image: c ? c.cover : '', console: cons, annee: c ? c.annee : null, inconnu: !c });
    });
    cnxResultat = { plateforme: 'liste', compte: '', jeux };
    play('select');
    renderApercu();
  });
  document.addEventListener('submit', async e => {
    const f = e.target.closest('[data-cnx]');
    if (!f) return;
    e.preventDefault();
    const plat = f.dataset.cnx, err = f.querySelector('.cnx-err'), btn = f.querySelector('[type=submit]');
    const data = Object.fromEntries(PLATS[plat].champs.map(([k]) => [k, f.elements[k].value.trim()]));
    err.hidden = true;
    if (!(await cnxPing())) { err.hidden = false; err.textContent = 'Le serveur local n’est pas lancé : voir l’encadré en haut de la page.'; $('#cnx-srv') && ($('#cnx-srv').hidden = false); return; }
    btn.disabled = true; btn.textContent = 'Récupération…';
    try {
      const r = await fetch('api/' + plat, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.erreur || `Erreur ${r.status}`);
      const mem = cnxGet();
      if (!PLATS[plat].secret) { if (f.elements.memo && f.elements.memo.checked) mem[plat] = data; else delete mem[plat]; cnxSet(mem); }
      if (PLATS[plat].secret) f.elements.npsso.value = '';
      cnxResultat = d;
      play('select');
      renderApercu();
    } catch (ex) {
      err.hidden = false; err.textContent = ex.message;
      play('no');
    } finally { btn.disabled = false; btn.textContent = 'Récupérer mes jeux'; }
  });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-cnx-ok]')) appliquerImport();
    else if (e.target.closest('[data-cnx-cancel]')) { cnxResultat = null; const b = $('#cnx-res'); if (b) b.innerHTML = ''; }
  });

  /* =====================================================================
     Classer par duels : lequel des deux mérite la meilleure place ?
     Chaque jeu joué hors du top est inséré par recherche dichotomique (3 ou 4 duels)
     ===================================================================== */
  let duel = null;
  function openDuels() {
    const cands = db.games.filter(g => g.statut === 'joue' && !db.top.includes(g.id)).sort((a, b) => (b.note || 0) - (a.note || 0));
    if (!cands.length) { toast('Tous tes jeux joués sont déjà dans ton top.'); return; }
    duel = { cands, ci: 0, lo: 0, hi: db.top.length, placed: 0 };
    nextDuel();
  }
  function nextDuel() {
    const d = duel;
    while (d.ci < d.cands.length) {
      const g = d.cands[d.ci];
      if (!db.top.length) { db.top.push(g.id); d.placed++; save(); d.ci++; d.lo = 0; d.hi = db.top.length; continue; }
      if (d.lo >= d.hi) {
        if (d.lo < TOP_MAX) { db.top.splice(d.lo, 0, g.id); if (db.top.length > TOP_MAX) db.top.length = TOP_MAX; d.placed++; save(); }
        d.ci++; d.lo = 0; d.hi = Math.min(db.top.length, TOP_MAX); continue;
      }
      return showDuel(g, byId(db.top[Math.floor((d.lo + d.hi) / 2)]));
    }
    closeDuels(true);
  }
  function showDuel(a, b) {
    let ov = $('.duel');
    if (!ov) { ov = document.createElement('div'); ov.className = 'duel'; document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('on')); document.body.classList.add('qr-open'); }
    const side = (g, k) => `<button type="button" class="duel-pick" data-duel="${k}" aria-label="${esc(g.titre)}">${coverHtml(g)}<b>${esc(g.titre)}</b><span>${g.annee || ''}${g.note ? ' · ' + starsHtml(g.note) : ''}</span></button>`;
    ov.innerHTML = `<div class="reco-dim"></div><div class="duel-panel" role="dialog" aria-modal="true" aria-labelledby="duel-t">
      <p class="duel-step">Jeu ${duel.ci + 1} sur ${duel.cands.length}</p>
      <h2 id="duel-t">Lequel tu préfères ?</h2>
      <div class="duel-pair">${side(a, 'a')}<span class="duel-vs">ou</span>${side(b, 'b')}</div>
      <div class="duel-actions"><button type="button" class="btn btn-ghost" data-duel="skip">Passer ce jeu</button><button type="button" class="btn btn-ghost" data-duel="stop">Terminer</button></div>
      <p class="pf-src">Touche ou utilise les flèches ← →. Ton top se met à jour à chaque jeu placé.</p>
    </div>`;
  }
  function closeDuels(done) {
    const ov = $('.duel'), d = duel;
    duel = null;
    if (ov) { ov.classList.remove('on'); setTimeout(() => ov.remove(), 250); }
    document.body.classList.remove('qr-open');
    animateNext = true; render();
    if (d && d.placed) { toast(`${d.placed} jeu${d.placed > 1 ? 'x' : ''} placé${d.placed > 1 ? 's' : ''} dans ton top.`); if (db.top.length >= 5 && profil && profil.topPartage !== db.top.join(',')) setTimeout(partagerTop, 900); }
    else if (done) toast('Aucun changement : ton top reste le même.');
  }
  function choose(k) {
    const d = duel;
    if (!d) return;
    if (k === 'stop') return closeDuels();
    if (k === 'skip') { d.ci++; d.lo = 0; d.hi = Math.min(db.top.length, TOP_MAX); return nextDuel(); }
    const mid = Math.floor((d.lo + d.hi) / 2);
    if (k === 'a') d.hi = mid; else d.lo = mid + 1;
    play('select');
    const pick = $(`.duel-pick[data-duel="${k}"]`);
    if (pick && !reduceMotion.matches) { pick.classList.add('won'); setTimeout(nextDuel, 260); } else nextDuel();
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-duels]')) { play('select'); openDuels(); return; }
    const b = e.target.closest('.duel [data-duel]');
    if (b) choose(b.dataset.duel);
    const yb = e.target.closest('[data-wrap-year]');
    if (yb) { wrapYear = Number(yb.dataset.wrapYear); animateNext = true; render(); }
  });
  document.addEventListener('keydown', e => {
    if (!duel) return;
    const k = { ArrowLeft: 'a', ArrowRight: 'b', Escape: 'stop' }[e.key];
    if (k) { e.preventDefault(); choose(k); }
  });

  /* ---------- Profil : pseudo, thème, consoles ---------- */
  const onb = $('#onb');
  let step = 1, draft = null;

  function paintAvatar(el, p) {
    el.textContent = ((p && p.pseudo) || '?').trim().charAt(0).toUpperCase() || '?';
    el.style.backgroundImage = p && p.avatar ? `url("${p.avatar}")` : '';
    el.classList.toggle('has-photo', !!(p && p.avatar));
    if (p && p.cadre) el.dataset.cadre = p.cadre; else delete el.dataset.cadre;
  }
  function fillProfil() {
    const p = profil || { pseudo: '' };
    document.querySelectorAll('[data-pseudo]').forEach(el => { el.textContent = p.pseudo; });
    document.querySelectorAll('[data-avatar]').forEach(el => paintAvatar(el, p));
  }

  // Photo de profil : recadrée en carré, réduite à 192 px, gardée dans le profil
  function syncAvatarPreview() {
    paintAvatar($('#av-preview'), draft);
    $('#av-remove').hidden = !draft.avatar;
    $('#av-choose').textContent = draft.avatar && !draft.avatar.startsWith('img/') ? 'Changer la photo' : 'Choisir une photo';
    document.querySelectorAll('#av-grid button').forEach(b => b.setAttribute('aria-checked', b.dataset.av === draft.avatar));
  }
  // Avatars en pixel art, dessinés pour le site
  const AVATARS = [['robot', 'Robot'], ['chat', 'Chat'], ['astronaute', 'Astronaute'], ['renard', 'Renard'], ['chevalier', 'Chevalier'], ['slime', 'Slime'], ['manette', 'Manette'], ['alien', 'Alien'], ['mage', 'Mage'], ['panda', 'Panda'], ['lapin', 'Lapin'], ['fantome', 'Fantôme'], ['dragon', 'Dragon'], ['champignon', 'Champignon']];
  $('#av-grid').innerHTML = AVATARS.map(([id, nom]) => `<button type="button" role="radio" aria-checked="false" aria-label="${nom}" title="${nom}" data-av="img/avatars/${id}.svg"><img src="img/avatars/${id}.svg" alt="" width="56" height="56"></button>`).join('');
  $('#av-grid').addEventListener('click', e => {
    const b = e.target.closest('button[data-av]');
    if (!b || !draft) return;
    draft.avatar = b.dataset.av;
    play('select');
    syncAvatarPreview();
  });
  const pickAvatar = () => $('#av-file').click();
  $('#av-pick').addEventListener('click', pickAvatar);
  $('#av-choose').addEventListener('click', pickAvatar);
  $('#av-remove').addEventListener('click', () => { draft.avatar = ''; syncAvatarPreview(); });
  $('#av-file').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f || !/^image\//.test(f.type)) return;
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      const n = 192, side = Math.min(img.naturalWidth, img.naturalHeight);
      const c = document.createElement('canvas');
      c.width = c.height = n;
      c.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, n, n);
      draft.avatar = c.toDataURL('image/jpeg', .85);
      URL.revokeObjectURL(url);
      syncAvatarPreview();
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  });

  // Mosaïque de vraies jaquettes derrière la création du profil
  function onbBackground() {
    const covers = SAMPLE.map(s => steam(s[3]));
    $('#onb-bg').innerHTML = Array.from({ length: 24 }, (_, i) => `<img src="${covers[i % covers.length]}" alt="">`).join('');
  }

  function renderThemes() {
    const card = t => `<button type="button" class="theme" role="radio" aria-checked="${draft.theme === t.id}" data-theme-id="${t.id}" style="--t-bg:${t.bg};--t-ac:${t.ac}">
      <span class="theme-prev${t.id === 'arcade' || t.id === 'pixel' ? ' tp-lines' : ''}" aria-hidden="true">
        <span class="tp-side"><i></i><i></i><i></i></span>
        <span class="tp-main"><b></b><span class="tp-covers"><img src="${steam(753640)}" alt=""><img src="${steam(367520)}" alt=""><img src="${steam(1145360)}" alt=""></span></span>
      </span>
      <span class="theme-n">${t.nom}</span>${t.desc ? `<span class="theme-d">${t.desc}</span>` : ''}
    </button>`;
    const fond = f => `<button type="button" class="fond" role="radio" aria-checked="${(draft.fond || '') === f.id}" data-fond-id="${f.id}">
      <span class="fond-img">${f.img ? `<img src="${f.img}" alt="" loading="lazy">` : `<span class="fond-none">${f.id === 'top1' ? 'Ton n°1' : 'Sans fond'}</span>`}</span>
      <span class="fond-n">${f.nom}</span>
    </button>`;
    $('#themes').innerHTML = `<h3 class="theme-group">Couleurs</h3><div class="themes-grid">${THEMES.filter(t => t.groupe === 'sobres').map(card).join('')}</div>
      <h3 class="theme-group">Univers de jeu</h3><div class="themes-grid">${THEMES.filter(t => t.groupe === 'univers').map(card).join('')}</div>
      <h3 class="theme-group">Fond d’écran (facultatif)</h3><div class="fonds">${FONDS.filter(f => f.id !== 'top1' || db.top.length).map(fond).join('')}</div>`;
    syncChosen();
  }
  function syncChosen() {
    const t = THEMES.find(x => x.id === draft.theme), f = FONDS.find(x => x.id === (draft.fond || ''));
    $('#theme-chosen').textContent = [t && t.nom, f && f.id ? 'fond ' + f.nom : ''].filter(Boolean).join(', ');
  }

  function renderOnbConsoles() {
    const groups = [['actuelles', 'Actuelles'], ['precedentes', 'Génération précédente'], ['retro', 'Rétro']];
    $('#onb-consoles').innerHTML = groups.map(([g, label]) => `<h3 class="cgroup">${label}</h3><div class="cgrid">${
      CONSOLES.filter(c => c.gen === g).map(c => `<button type="button" class="ccard" aria-pressed="${draft.consoles.includes(c.id)}" data-cid="${c.id}">
        <span class="ccard-img"><img src="${esc(c.img)}" alt="" draggable="false"></span>
        <span class="ccard-n">${esc(c.nom)}</span>
        <span class="ccard-ok" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
      </button>`).join('')}</div>`).join('');
    $('#credits').innerHTML = CONSOLES.filter(c => c.credit).map(c =>
      `<li>${esc(c.nom)} : ${esc(c.credit.auteur)}, ${esc(c.credit.licence)}, <a href="${esc(c.credit.source)}" target="_blank" rel="noopener">Wikimedia Commons</a></li>`).join('')
      + '<li>Fortnite, Minecraft, Roblox : logos officiels (Wikipédia)</li>';
  }

  function showStep(n) {
    step = n;
    onb.querySelectorAll('.onb-step').forEach(s => { s.hidden = Number(s.dataset.step) !== n; });
    onb.querySelectorAll('.onb-steps li').forEach((li, i) => { li.className = i < n ? 'done' : ''; if (i === n - 1) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
    $('#onb-back').hidden = n === 1;
    const next = $('#onb-next');
    next.textContent = n < 3 ? 'Continuer' : (profil ? 'Enregistrer' : 'C’est parti');
    validate();
    const focus = n === 1 ? $('#onb-pseudo') : onb.querySelector(`.onb-step[data-step="${n}"] h2`);
    if (n === 1) focus.focus(); else { focus.setAttribute('tabindex', '-1'); focus.focus({ preventScroll: true }); }
    onb.querySelector('.onb-panel').scrollTop = 0;
  }

  function syncAccord() { document.querySelectorAll('[data-accord]').forEach(b => b.setAttribute('aria-checked', b.dataset.accord === (draft && draft.accord))); }
  document.querySelectorAll('[data-accord]').forEach(b => b.addEventListener('click', () => { if (!draft) return; draft.accord = b.dataset.accord; play('tick'); syncAccord(); }));

  function validate() {
    if (!draft) return;
    const ok = step === 1 ? draft.pseudo.trim().length > 0 : step === 3 ? draft.consoles.length > 0 : true;
    $('#onb-next').disabled = !ok;
    const hint = $('#onb-hint');
    if (hint) hint.textContent = ok ? '' : step === 1 ? 'Choisis un pseudo pour continuer' : 'Choisis au moins une console';
  }

  function openOnboarding() {
    draft = profil ? { ...profil, consoles: [...profil.consoles], accord: profil.accord || 'm' } : { pseudo: '', theme: 'ivoire', consoles: [], avatar: '', accord: 'n' };
    syncAccord();
    $('#onb-pseudo').value = draft.pseudo;
    syncAvatarPreview();
    onbBackground();
    renderThemes();
    renderOnbConsoles();
    onb.hidden = false;
    onb.classList.toggle('editing', !!profil);
    document.body.classList.add('onb-open');
    if (document.documentElement.classList.contains('first')) onb.classList.add('in', 'instant');
    else requestAnimationFrame(() => onb.classList.add('in'));
    showStep(1);
  }

  function closeOnboarding() {
    onb.classList.remove('in');
    document.body.classList.remove('onb-open');
    setTimeout(() => { onb.hidden = true; }, reduceMotion.matches ? 0 : 300);
  }

  $('#onb-pseudo').addEventListener('input', e => { if (!draft) return; draft.pseudo = e.target.value; syncAvatarPreview(); validate(); });
  $('#onb-pseudo').addEventListener('keydown', e => { if (e.key === 'Enter' && !$('#onb-next').disabled) $('#onb-next').click(); });
  $('#themes').addEventListener('click', e => {
    const b = e.target.closest('[data-theme-id]');
    if (!b) return;
    draft.theme = b.dataset.themeId;
    applyTheme(draft.theme);
    applyFond(draft.fond);
    syncChosen();
    $('#themes').querySelectorAll('.theme').forEach(t => t.setAttribute('aria-checked', t === b));
  });
  $('#themes').addEventListener('click', e => {
    const b = e.target.closest('[data-fond-id]');
    if (!b) return;
    draft.fond = b.dataset.fondId;
    $('#themes').querySelectorAll('.fond').forEach(x => x.setAttribute('aria-checked', x === b));
    applyFond(draft.fond);
    syncChosen();
    play('select');
  });
  $('#onb-consoles').addEventListener('click', e => {
    const b = e.target.closest('[data-cid]');
    if (!b) return;
    const id = b.dataset.cid;
    draft.consoles = draft.consoles.includes(id) ? draft.consoles.filter(x => x !== id) : [...draft.consoles, id];
    b.setAttribute('aria-pressed', draft.consoles.includes(id));
    validate();
  });
  $('#onb-back').addEventListener('click', () => showStep(step - 1));
  $('#onb-next').addEventListener('click', () => {
    if (!draft || onb.hidden) return;
    if (step < 3) return showStep(step + 1);
    const ordered = CONSOLES.map(c => c.id).filter(id => draft.consoles.includes(id));
    const isNew = !profil;
    profil = { ...(profil || { trophees: {} }), accord: draft.accord || 'n', pseudo: draft.pseudo.trim(), theme: draft.theme, fond: draft.fond || '', consoles: ordered, cree: profil ? profil.cree : Date.now(), vus: profil ? (profil.vus || []) : [], avatar: draft.avatar || '' };
    // Les jeux d'exemple ne restent pas dans un nouveau profil
    const demo = new Set(SAMPLE.map(x => x[0]));
    if (isNew && db.games.length && db.games.every(g => demo.has(g.id))) { db = { games: [], top: [] }; save(); }
    saveProfil();
    fillProfil();
    applyTheme(profil.theme);
    applyFond();
    document.documentElement.classList.remove('first');
    onb.classList.remove('instant');
    closeOnboarding();
    if (isNew) { location.hash = $('#onb-import') && $('#onb-import').checked ? '#connexions' : '#decouvrir'; route(); } else render();
  });
  // En modification, Échap annule et remet le thème d'avant
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !onb.hidden && profil) { applyTheme(profil.theme); applyFond(); closeOnboarding(); }
  });
  document.querySelectorAll('[data-profil]').forEach(b => b.addEventListener('click', openOnboarding));


  /* Mobile : « Plus » ouvre les rubriques qui n'ont pas de place dans la barre du bas */
  const moreSheet = $('#more-sheet'), moreBtn = $('#more-btn');
  const moreOpen = open => { moreSheet.hidden = !open; moreBtn.setAttribute('aria-expanded', open); };
  moreBtn.addEventListener('click', e => { e.stopPropagation(); moreOpen(moreSheet.hidden); });
  moreSheet.addEventListener('click', e => { if (e.target.closest('a')) moreOpen(false); });
  document.addEventListener('pointerdown', e => { if (!moreSheet.hidden && !e.target.closest('#more-sheet, #more-btn')) moreOpen(false); });

  // Menu du profil (en haut à droite)
  const meBtn = $('#me-btn'), meMenu = $('#me-menu');
  const meOpen = open => { meMenu.hidden = !open; meBtn.setAttribute('aria-expanded', open); };
  meBtn.addEventListener('click', () => meOpen(meMenu.hidden));
  meMenu.addEventListener('click', e => { if (e.target.closest('a, [data-profil]')) meOpen(false); });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.me')) meOpen(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !meMenu.hidden) { meOpen(false); meBtn.focus(); } });

  // Clic feutré pour les autres boutons et liens (les actions qui ont leur propre son passent avant)
  document.addEventListener('click', e => {
    if (performance.now() - sfx.claimed < 60) return;
    if (e.target.closest('button, a[href], [role="radio"], summary, label')) sfx.click();
  });
  function syncSound() {
    document.querySelectorAll('[data-sound]').forEach(b => {
      b.setAttribute('aria-pressed', sfx.on);
      b.setAttribute('aria-label', sfx.on ? 'Couper les sons' : 'Activer les sons');
      b.title = sfx.on ? 'Sons activés' : 'Sons coupés';
    });
  }
  document.querySelectorAll('[data-sound]').forEach(b => b.addEventListener('click', () => {
    sfx.on = !sfx.on;
    syncSound();
    if (sfx.on) { sfx.init(); play('select'); } else sfx.claimed = performance.now();
  }));
  syncSound();

  /* =====================================================================
     Intro : écran « Appuie pour commencer », tunnel de jaquettes en 3D,
     puis le logo qui s'assemble lettre par lettre. Une fois par visite.
     ===================================================================== */
  const INTRO_KEY = 'gameaura.intro';
  function intro(done) {
    let seen = false;
    try { seen = sessionStorage.getItem(INTRO_KEY) === '1'; } catch (e) { /* navigation privée */ }
    // L'intro accueille les nouveaux venus ; un joueur qui a déjà un profil arrive directement sur ses jeux
    try { if (localStorage.getItem(PKEY)) seen = true; } catch (e) { /* navigation privée */ }
    if (seen || reduceMotion.matches) return done();
    try { sessionStorage.setItem(INTRO_KEY, '1'); } catch (e) { /* rien */ }
    // Jaquettes : celles du top, complétées par des jeux connus
    const mine = db.top.map(byId).filter(g => g && g.cover).map(g => g.cover);
    const base = [1245620, 1145360, 367520, 1091500, 1174180, 2909400, 1778820, 990080, 1086940, 292030, 753640, 632470, 504230, 413150, 1364780, 2515020, 2322010, 1888930].map(steam);
    const logos = ['img/jaquettes/fortnite-hd.webp', 'img/jaquettes/minecraft-hd.webp', 'img/jaquettes/roblox-hd.webp'];
    const covers = [...new Set([...mine, ...logos, ...base])].slice(0, 26);
    covers.forEach(src => { const i = new Image(); i.src = src; });

    const ov = document.createElement('div');
    ov.className = 'intro';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-label', 'Introduction de GameAURA');
    ov.innerHTML = `<div class="intro-tunnel" aria-hidden="true"></div>
      <div class="intro-logo" aria-hidden="true"><span class="il-game">${'Game'.split('').map(c => `<i>${c}</i>`).join('')}</span><span class="il-aura">${'AURA'.split('').map(c => `<i>${c}</i>`).join('')}</span><span class="il-dot"></span></div>
      <button type="button" class="intro-start"><span class="is-mark">Game<b>AURA</b></span><span class="is-press">Appuie pour commencer</span></button>
      <button type="button" class="intro-skip">Passer</button>`;
    document.body.appendChild(ov);
    document.body.classList.add('intro-open');
    requestAnimationFrame(() => ov.classList.add('on'));

    let finished = false, timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    function finish() {
      if (finished) return;
      finished = true;
      timers.forEach(clearTimeout);
      document.removeEventListener('keydown', onKey, true);
      ov.classList.add('out');
      setTimeout(() => { ov.remove(); document.body.classList.remove('intro-open'); }, 650);
      done();
    }
    function onKey(e) {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); finish(); }
      else if (!ov.classList.contains('go')) { e.preventDefault(); go(); }
    }
    document.addEventListener('keydown', onKey, true);
    ov.querySelector('.intro-skip').addEventListener('click', e => { e.stopPropagation(); finish(); });
    ov.querySelector('.intro-start').addEventListener('click', go);
    ov.querySelector('.intro-start').focus({ preventScroll: true });

    function go() {
      if (ov.classList.contains('go')) return;
      ov.classList.add('go');
      sfx.init();
      sfx.claimed = performance.now();
      // 1. Tunnel : les jaquettes foncent vers toi
      const tunnel = ov.querySelector('.intro-tunnel');
      const W = innerWidth, H = innerHeight, R = Math.max(W, H);
      covers.forEach((src, k) => {
        const el = document.createElement('img');
        el.src = src; el.alt = '';
        tunnel.appendChild(el);
        const a = k * 2.399 + Math.random() * .4;                  // angle d'or : bien réparti
        const rad = R * (.18 + (k % 5) * .07 + Math.random() * .05);
        const x = Math.cos(a) * rad, y = Math.sin(a) * rad * .7, rot = (Math.random() - .5) * 30;
        const delay = k * 42;
        el.animate([
          { transform: `translate(-50%, -50%) translate3d(${x * .2}px, ${y * .2}px, -2600px) rotate(${rot}deg)`, opacity: 0 },
          { offset: .25, opacity: 1 },
          { transform: `translate(-50%, -50%) translate3d(${x}px, ${y}px, 700px) rotate(${rot * 2}deg)`, opacity: 0 }
        ], { duration: 1500, delay, easing: 'cubic-bezier(.55,0,.85,.4)', fill: 'both' });
      });
      sfx.glass(7);
      // 2. Le logo s'assemble, le point s'allume
      later(() => {
        ov.classList.add('logo');
        ov.querySelectorAll('.intro-logo i').forEach((el, k) => el.animate([
          { opacity: 0, transform: 'translateY(40px) rotateX(80deg)', filter: 'blur(8px)' },
          { opacity: 1, transform: 'none', filter: 'blur(0)' }
        ], { duration: 620, delay: k * 55, easing: 'cubic-bezier(.2,.9,.2,1.15)', fill: 'both' }));
      }, 1350);
      later(() => {
        const dot = ov.querySelector('.il-dot');
        dot.animate([{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1.8)', opacity: 1, offset: .55 }, { transform: 'scale(1)', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'both' });
        ov.classList.add('flash');
        sfx.gold();
        // Gerbe d'étincelles depuis le point
        const b = dot.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
        for (let i = 0; i < 30; i++) {
          const s = document.createElement('i'); s.className = 'spark-p';
          const ang = Math.random() * Math.PI * 2, dist = 80 + Math.random() * 220, size = 5 + Math.random() * 10;
          Object.assign(s.style, { left: cx + 'px', top: cy + 'px', width: size + 'px', height: size + 'px', zIndex: 3 });
          ov.appendChild(s);
          s.animate([{ transform: 'translate(-50%, -50%) scale(0)', opacity: 1 }, { offset: .3, opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist}px)) scale(1) rotate(200deg)`, opacity: 0 }], { duration: 900 + Math.random() * 600, easing: 'cubic-bezier(.15,.7,.3,1)', fill: 'forwards' });
        }
      }, 1350 + 8 * 55 + 260);
      // 3. On entre
      later(finish, 3300);
    }
  }

  // Changer de langue : français ou anglais
  document.querySelectorAll('[data-lang-switch]').forEach(b => {
    const lbl = b.querySelector('span') || b;
    lbl.textContent = window.GA_LANG === 'en' ? 'Français' : 'English';
    b.addEventListener('click', () => window.GA_setLang && window.GA_setLang(window.GA_LANG === 'en' ? 'fr' : 'en'));
  });
  if (profil) { applyTheme(profil.theme); applyFond(); if (!profil.trophees) checkTrophies(); }
  // Appli installable et utilisable hors ligne (ignoré là où le navigateur l'interdit)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
  fillProfil();
  route();
  intro(() => { if (!profil) openOnboarding(); });
})();
