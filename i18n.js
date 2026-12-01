/* Langue de GameAURA. Le site est écrit en français ; en anglais, chaque texte affiché est remplacé
   à la volée grâce au dictionnaire de lang-en.js (textes fixes et gabarits avec parties variables).
   Les contenus de l'utilisateur (titres, critiques, pseudo) ne correspondent à aucune entrée et restent tels quels. */
(() => {
  const LKEY = 'gameaura.lang';
  let choisi = null;
  try { choisi = localStorage.getItem(LKEY); } catch (e) { /* stockage bloqué */ }
  const lang = choisi || ((navigator.language || 'fr').toLowerCase().startsWith('fr') ? 'fr' : 'en');
  window.GA_LANG = lang;
  window.GA_setLang = l => { try { localStorage.setItem(LKEY, l); } catch (e) { /* stockage bloqué */ } location.reload(); };
  document.documentElement.lang = lang;
  if (lang !== 'en' || !window.GAMEAURA_EN) return;

  const net = s => s.replace(/\s+/g, ' ').trim();
  const exact = new Map(), gabarits = [];
  const echap = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const [fr, en] of Object.entries(window.GAMEAURA_EN)) {
    if (!/\{\d+\}/.test(fr)) { exact.set(net(fr), en); continue; }
    const ordre = [];
    const re = new RegExp('^' + echap(fr).replace(/\\\{(\d+)\\\}/g, (_, n) => { ordre.push(+n); return '(.*?)'; }) + '$', 's');
    gabarits.push({ re, ordre, en });
  }
  // les gabarits les plus longs (les plus précis) d'abord
  gabarits.sort((a, b) => b.re.source.length - a.re.source.length);

  function traduire(txt) {
    const t = net(txt);
    if (!t || !/[A-Za-zÀ-ÿ]/.test(t)) return null;
    if (exact.has(t)) return exact.get(t);
    for (const g of gabarits) {
      const m = t.match(g.re);
      if (!m) continue;
      const val = {};
      g.ordre.forEach((n, i) => { val[n] = m[i + 1]; });
      return g.en.replace(/\{(\d+)(?::([s-]))?\}/g, (_, n, mod) => {
        const v = val[n] ?? '';
        if (mod === 's') return v ? 's' : '';
        if (mod === '-') return '';
        return v;
      });
    }
    return null;
  }
  window.GA_t = s => traduire(s) ?? s;

  const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  const PASSE = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE']);
  function noeud(n) {
    if (n.nodeType === 3) {
      const p = n.parentNode;
      if (!p || PASSE.has(p.nodeName) || (p.closest && p.closest('[contenteditable], [data-notr]'))) return;
      const en = traduire(n.nodeValue);
      if (en != null && en !== net(n.nodeValue)) {
        const debut = n.nodeValue.match(/^\s*/)[0], fin = n.nodeValue.match(/\s*$/)[0];
        n.nodeValue = debut + en + fin;
      }
      return;
    }
    if (n.nodeType !== 1 || (PASSE.has(n.nodeName) && n.nodeName !== 'TEXTAREA')) return;
    for (const a of ATTRS) {
      const v = n.getAttribute(a);
      if (v) { const en = traduire(v); if (en != null && en !== v) n.setAttribute(a, en); }
    }
    if (n.nodeName !== 'TEXTAREA') for (const c of n.childNodes) noeud(c);
  }
  new MutationObserver(ms => {
    for (const m of ms) {
      if (m.type === 'characterData') noeud(m.target);
      else if (m.type === 'attributes') noeud(m.target);
      else m.addedNodes.forEach(noeud);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  noeud(document.body);

  // Titre de l'onglet
  const titre = document.querySelector('title');
  const majTitre = () => {
    const parts = document.title.split(' · ');
    const en = parts.map(p => traduire(p) ?? p).join(' · ');
    if (en !== document.title) document.title = en;
  };
  if (titre) new MutationObserver(majTitre).observe(titre, { childList: true, characterData: true, subtree: true });
  majTitre();

  // Textes dessinés dans les images (Ton année) et dates en anglais
  const C = CanvasRenderingContext2D.prototype, fill = C.fillText, mesure = C.measureText, stroke = C.strokeText;
  C.fillText = function (t, ...r) { return fill.call(this, window.GA_t(String(t)), ...r); };
  C.strokeText = function (t, ...r) { return stroke.call(this, window.GA_t(String(t)), ...r); };
  C.measureText = function (t) { return mesure.call(this, window.GA_t(String(t))); };
  const loc = l => (l === 'fr-FR' || l === 'fr' ? 'en-GB' : l);
  const D = Date.prototype, ld = D.toLocaleDateString, ls = D.toLocaleString, lt = D.toLocaleTimeString;
  D.toLocaleDateString = function (l, o) { return ld.call(this, loc(l), o); };
  D.toLocaleString = function (l, o) { return ls.call(this, loc(l), o); };
  D.toLocaleTimeString = function (l, o) { return lt.call(this, loc(l), o); };
})();
