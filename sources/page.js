{
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const page = $('#page');
const large = matchMedia('(min-width:1000px)');
const petit = matchMedia('(max-width:699px)');
const ORDRE = { couvert: 4, partiel: 3, commun: 2.5, repere: 2, saisie: 1, absent: 0 };
let D, jeuDe, srcDe, typeDe, langDe, affDe, etatDe, ROUTES;
// m : jeux automatiques ou manuels. g, t, l : le choix partagé par les deux vues. s, src, envers : propres au schéma.
const E = { vue: 'simple', g: null, t: null, l: null, s: null, src: null, envers: false, avant: null, ouvert: null, cel: null, aide: false, aideM: false, f: null, survol: null, hors: new Set(), essaiCle: '', bloc: null, m: 'auto' };

/* ---------- petits outils ---------- */
const h = (tag, attrs = {}, ...enf) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'on') e.addEventListener('click', v);
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const x of enf.flat(9)) if (x != null && x !== false) e.append(typeof x === 'string' ? x.replace(/ ([:;%»?])/g, '\u00a0$1').replace(/« /g, '«\u00a0') : x);
  return e;
};
const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs = {}, ...enf) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...enf);
  return e;
};
const COUL = { couvert: '#5FD3A3', partiel: '#C9B6FA', repere: '#93A5FF', commun: '#E4DCF5', saisie: '#6FD3E8', absent: '#8D86A3', neutre: '#7C6BB0' };
// les deux signes de l'appli : l'éclair arrive tout seul, le crayon s'écrit
const SIGNE = { auto: 'M13 2 4 14h6l-1 8 9-12h-6l1-8z', saisie: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z' };
const signe = (m) => sv('svg', { viewBox: '0 0 24 24', class: `ico signe s-${m}`, 'aria-hidden': 'true' }, sv('path', { d: SIGNE[m], fill: 'currentColor' }));
// une forme par état : jamais la couleur seule
const ico = (etat) => {
  const c = COUL[etat], s = sv('svg', { viewBox: '0 0 16 16', class: 'ico', 'aria-hidden': 'true' });
  if (etat === 'couvert') s.append(sv('circle', { cx: 8, cy: 8, r: 7.2, fill: c }), sv('path', { d: 'M4.7 8.3l2.3 2.3 4.4-4.9', fill: 'none', stroke: '#120D1F', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  if (etat === 'partiel') s.append(sv('circle', { cx: 8, cy: 8, r: 6.3, fill: 'none', stroke: c, 'stroke-width': 1.8 }), sv('path', { d: 'M8 1.7a6.3 6.3 0 0 1 0 12.6z', fill: c }));
  if (etat === 'repere') s.append(sv('path', { d: 'M2 5.5h11M10 2.5l3 3-3 3M14 10.5H3M6 7.5l-3 3 3 3', fill: 'none', stroke: c, 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  if (etat === 'commun') s.append(sv('path', { d: 'M8 1.6a6.4 6.4 0 1 0 0 12.8A6.4 6.4 0 0 0 8 1.6zM1.8 8h12.4M8 1.6c-3.6 3.6-3.6 9.2 0 12.8M8 1.6c3.6 3.6 3.6 9.2 0 12.8', fill: 'none', stroke: c, 'stroke-width': 1.4 }));
  if (etat === 'saisie') s.append(sv('path', { d: SIGNE.saisie, fill: c, transform: 'translate(-.4 -.4) scale(.7)' }));
  if (etat === 'absent') s.append(sv('circle', { cx: 8, cy: 8, r: 6.4, fill: 'none', stroke: c, 'stroke-width': 1.5 }), sv('path', { d: 'M5.6 5.6l4.8 4.8M10.4 5.6l-4.8 4.8', stroke: c, 'stroke-width': 1.7, 'stroke-linecap': 'round' }));
  return s;
};
const tracer = (g, d, etat, ep, fond) => {
  const c = COUL[etat];
  if (etat === 'repere') g.append(sv('path', { d, stroke: c, 'stroke-width': ep + 2.4 }), sv('path', { d, stroke: fond || '#120D1F', 'stroke-width': ep - .4 }));
  else g.append(sv('path', { d, stroke: c, 'stroke-width': etat === 'absent' ? 2 : ep, ...(etat === 'partiel' ? { 'stroke-dasharray': '9 7' } : etat === 'saisie' ? { 'stroke-dasharray': '11 5 .1 5' } : etat === 'commun' ? { 'stroke-dasharray': '2 6' } : etat === 'absent' ? { 'stroke-dasharray': '.1 6' } : {}) }));
};
const trait = (etat) => {
  const s = sv('svg', { viewBox: '0 0 38 8', class: 'trait', 'aria-hidden': 'true' }), g = sv('g', { class: 'fil' });
  tracer(g, 'M3 4H35', etat, 2.8, '#150F24'); s.append(g); return s;
};
const croix = () => { const s = sv('svg', { viewBox: '0 0 10 10', 'aria-hidden': 'true' }); s.append(sv('path', { d: 'M1.5 1.5l7 7M8.5 1.5l-7 7', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round' })); return s; };
const chev = () => { const s = sv('svg', { viewBox: '0 0 18 18', class: 'chev', 'aria-hidden': 'true' }); s.append(sv('path', { d: 'M4 7l5 5 5-5', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })); return s; };
const disque = (j) => h('span', { class: 'disque', style: `--jeu:${j.couleur}` }, h('img', { src: j.embleme, alt: '' }));
const drap = (l) => h('img', { class: 'drap', src: l.drapeau, alt: '' });
const fmt = (n) => n.toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0');
const jour = (d) => { const [a, m, j] = d.split('-'); return `${j}/${m}/${a}`; };
const court = (s) => s.court || s.nom;
const cap = (x) => x[0].toUpperCase() + x.slice(1);
const mot = (x) => x.mot || (x.etat === 'repere' ? 'En anglais' : etatDe[x.etat].nom);
const rangTxt = (r) => (r === 1 ? '1er' : `${r}e`);
// le total, et toujours écrit à côté : ce qui vient de l'anglais ou d'une cote commune
const chiffree = (m) => m.part != null || m.partRepere != null;
const valeur = (m) => (!chiffree(m) ? mot(m) : `${(m.part || 0) + (m.partRepere || 0) + (m.partCommun || 0)} %`);
const reste = (m) => (m.partRepere != null ? (m.part ? `dont ${m.partRepere} % en anglais` : 'en anglais') : m.partCommun != null ? (m.part ? `dont ${m.partCommun} % en cote européenne` : `${m.partCommun} % des cartes`) : null);
// le drapeau anglais et le globe : quand l'essentiel ne vient pas de la langue
const melange = (m) => m.part > 0 && (m.partRepere > 0 || m.partCommun > 0);
const surtoutEn = (m) => m.partRepere != null && m.partRepere > (m.part || 0);
const surtoutCommun = (m) => m.partCommun != null && m.partCommun > (m.part || 0);
const valeurs = (m) => [valeur(m), reste(m)].filter(Boolean).join(m.partRepere != null && !m.part ? ' ' : ', ');
// deux sources de même rang se lisent « eBay ou CardTrader », les suivantes « puis »
const nomSrc = (id) => (id === 'membre' ? 'toi' : court(srcDe[id]));
const parToi = (m) => m.sources.every((s) => s.id === 'membre');
const enOrdre = (l) => l.map((x, i) => (i ? (!x.rang ? ' et ' : x.rang === l[i - 1].rang ? ' ou ' : ', puis ') : '') + nomSrc(x.id)).join('');
const lienExt = (s, txt) => h('a', { class: 'lien-src ui', href: s.lien, target: '_blank', rel: 'noopener' }, txt || court(s));
const dateDe = (c) => [...new Set(['liste', 'images', 'prix'].map((a) => c[a]?.releve).filter(Boolean))].sort().map(jour).join(' et ');

/* ---------- automatique ou manuel ---------- */
const duMode = () => D.jeux.filter((j) => j.mode === E.m);
const choisirMode = (m) => {
  if (m === E.m) return;
  if (!E.envers) Object.assign(E, { g: null, ouvert: null, cel: null, src: null });
  Object.assign(E, { m, f: null, survol: null, bloc: null }); rendre();
};
const modes = () => h('div', { class: 'modes ui', role: 'group', 'aria-label': 'Façon d\'ajouter tes cartes' }, D.modes.map((m) => h('button', { type: 'button', 'data-k': `mo-${m.id}`, 'aria-pressed': String(E.m === m.id), on: () => choisirMode(m.id) }, signe(m.id), m.nom, h('span', { class: 'n' }, String(D.jeux.filter((j) => j.mode === m.id).length)))));
// le filtre, son « i », et l'explication qu'il ouvre dessous
const blocModes = () => [
  h('div', { class: 'mode-l' }, modes(), h('button', { type: 'button', class: 'info', 'data-k': 'info-m', 'aria-expanded': String(E.aideM), 'aria-label': 'Automatique ou manuel, quelle différence ?', on: () => { E.aideM = !E.aideM; rendre(); } }, h('b', { 'aria-hidden': 'true' }, 'i'))),
  E.aideM && h('div', { class: 'aide aide-m' }, D.modes.map((m) => h('p', {}, signe(m.id), h('span', {}, h('strong', { class: 'ui' }, m.nom), ` : ${m.texte}`))))];
const parMode = (liste, f, tri) => (tri ? [...D.modes].sort((a, b) => (b.id === E.m) - (a.id === E.m)) : D.modes).map((m) => { const l = liste.filter((j) => j.mode === m.id); return l.length > 0 && f(m, l); });

/* ---------- choix ---------- */
const revenir = () => { if (E.envers) { Object.assign(E, { envers: false, src: null }, E.avant || {}); E.avant = null; } };
const choisirVue = (v) => { E.f = null; E.bloc = null; E.survol = null; revenir(); dernierCadre = ''; E.vue = v; E.src = null; rendre(); };
const choisirSource = (id) => {
  if (E.envers && E.src === id) { revenir(); return rendre(); }
  if (!E.envers) E.avant = { t: E.t, l: E.l, s: E.s };
  if (!ROUTES.some((r) => r.src === id && jeuDe[r.j].mode === E.m)) E.m = E.m === 'auto' ? 'saisie' : 'auto';
  Object.assign(E, { envers: true, src: id, t: null, l: null, s: null }); rendre(); montrerSource();
};
// au téléphone, la fiche de la source s'ouvre plus bas : on y descend
const montrerSource = () => { if (!large.matches && E.src) page.querySelector('.leg')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
const choisirJeu = (id) => {
  if (E.envers) { Object.assign(E, { envers: false, g: id, avant: null }); return rendre(); }
  E.g = E.g === id ? null : id;
  if (E.src && !(E.g && ROUTES.some((r) => r.j === E.g && r.src === E.src))) E.src = null;
  rendre();
};
const basculer = (k, v) => { E[k] = E[k] === v ? null : v; if (E.src && !ROUTES.some((r) => convient(r))) E.src = null; rendre(); };
const toutEffacer = () => { Object.assign(E, { g: null, t: null, l: null, s: null, src: null, envers: false, avant: null, f: null }); rendre(); };
const jeuVu = () => (E.envers ? null : E.g);
function convient(r, v = E) {
  const g = jeuVu() || v.gs;
  return (!g || r.j === g) && (!v.t || r.t === v.t) && (!v.l || r.l === v.l) && (r.abs ? !v.src : (!v.s || r.s === v.s) && (!v.src || r.src === v.src));
}

/* ---------- morceaux communs ---------- */
const puceJeu = (j) => h('button', { type: 'button', class: 'puce ui', 'data-k': `fj-${j.id}`, 'aria-pressed': String(E.g === j.id), on: () => { E.g = E.g === j.id ? null : j.id; E.ouvert = E.g; E.cel = null; rendre(); } }, disque(j), j.nom);
const segment = (nom, cle, items) => h('div', { class: 'seg ui', role: 'group', 'aria-label': nom }, items.map((o) => h('button', { type: 'button', 'data-k': `f${cle}-${o.id}`, 'aria-pressed': String(E[cle] === o.id), 'aria-label': o.dit || null, on: () => { E[cle] = o.id; E.cel = null; rendre(); } }, o.drapeau && drap(o), o.nom)));
/* ---------- la phrase à compléter : même ordre que les colonnes du schéma ---------- */
const BLOCS = [
  { cle: 'g', nom: 'Jeu', titre: 'Quel jeu ?', vide: 'un jeu', items: () => D.jeux, dit: (x) => x.nom, signe: disque },
  { cle: 't', nom: 'Cartes ou scellés', titre: 'Cartes ou scellés ?', vide: 'cartes ou scellés', items: () => D.types, dit: (x) => x.nom.toLowerCase() },
  { cle: 'l', nom: 'Langue', titre: 'Quelle langue ?', vide: 'une langue', items: () => D.langues, dit: (x) => x.nom.toLowerCase(), signe: drap },
  { cle: 's', nom: 'Ce que tu cherches', titre: 'Que cherches-tu ?', vide: 'des prix ou des images', items: () => ['prix', 'images', 'liste'].map((a) => affDe[a]), dit: (x) => x.phrase }
];
// au téléphone, partir d'une source se fait aussi par une phrase
const BLOC_SRC = { cle: 'src', nom: 'Source', titre: 'Quelle source ?', vide: 'une source', items: () => D.sources.filter((s) => !s.horsSchema && !s.horsListe), dit: (x) => court(x) };
const valeurBloc = (b) => (b === BLOC_SRC ? E.src : E.envers ? null : E[b.cle]);
const caseAbsente = () => !E.envers && E.g && E.t && E.l && jeuDe[E.g][E.t][E.l].etat === 'absent';
const blocSuivant = () => (caseAbsente() ? null : BLOCS.find((b) => !valeurBloc(b)) || null);
const phraseFinie = () => !E.envers && !!(E.g && E.t && E.l && (E.s || caseAbsente()));
// ce que donnerait une option, avec le reste de la phrase déjà choisi
const etatOption = (cle, id) => {
  const v = { g: valeurBloc(BLOCS[0]), t: E.t, l: E.l, s: E.s, [cle]: id };
  if (!v.g || (cle === 'g' && !v.t && !v.l) || (cle === 's' && !(v.t && v.l))) return null;
  const ms = D.types.filter((t) => !v.t || t.id === v.t).flatMap((t) => D.langues.filter((l) => !v.l || l.id === v.l).map((l) => { const c = jeuDe[v.g][t.id][l.id]; return c.etat === 'absent' ? c : c[v.s || 'liste']; }));
  return ms.reduce((a, b) => (ORDRE[b.etat] > ORDRE[a.etat] ? b : a));
};
const majLeg = () => { const k = document.activeElement?.dataset?.k; page.querySelector('.leg').replaceChildren(legende()); if (k && document.activeElement?.dataset?.k !== k) page.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); };
const apercu = (cle, id) => { if (!G) return; const v = cle === 'g' ? (jeuVu() || (id && jeuDe[id].mode !== E.m) ? null : { gs: id }) : { [cle]: id }; E.survol = id ? v : null; allumer(); };
let feuilleLa = false; // la feuille ne glisse qu'à l'ouverture, pas d'une question à l'autre
const ouvrirBloc = (cle) => {
  E.bloc = cle; majLeg(); feuilleLa = !!cle;
  if (cle) (page.querySelector('.choix [aria-selected=true]') || page.querySelector('.choix [role=option]'))?.focus({ preventScroll: true });
};
const fermerBloc = (rendreFocus) => { const c = E.bloc; if (!c) return; E.bloc = null; feuilleLa = false; apercu(c, null); majLeg(); if (rendreFocus) page.querySelector(`[data-k="bl-${c}"]`)?.focus({ preventScroll: true }); };
const remplir = (cle, id) => {
  if (cle === 'src') { Object.assign(E, { src: id, bloc: null }); feuilleLa = false; rendre(); return page.querySelector('[data-k="bl-src"]')?.focus({ preventScroll: true }); }
  // la phrase est vide à l'envers : on repart de ce qui est affiché, pas de l'ancien choix
  if (E.envers) Object.assign(E, { envers: false, avant: null, g: null, t: null, l: null, s: null });
  Object.assign(E, { [cle]: id, src: null, f: null, survol: null, bloc: null });
  const suite = blocSuivant(); rendre();
  if (suite) return ouvrirBloc(suite.cle);
  feuilleLa = false;
  page.querySelector(`[data-k="bl-${cle}"]`)?.focus({ preventScroll: true });
  // la phrase est complète : on amène la réponse sous les yeux
  const doux = { block: 'start', behavior: reduit.matches ? 'auto' : 'smooth' };
  if (!large.matches) page.querySelector('.parcours').scrollIntoView(doux);
  else if (G.el.getBoundingClientRect().bottom > innerHeight) page.querySelector('.phrase').scrollIntoView(doux);
};
const clavierChoix = (ev) => {
  const l = [...ev.currentTarget.querySelectorAll('[role=option]')], i = l.indexOf(document.activeElement);
  const va = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: l.length - 1 }[ev.key];
  if (va != null) { ev.preventDefault(); l[(va + l.length) % l.length].focus({ preventScroll: true }); } else if (ev.key === 'Escape') { ev.preventDefault(); fermerBloc(true); }
};
const groupes = (b, opts) => (b.cle !== 'g' ? opts : parMode(D.jeux, (m, l) => h('div', { class: 'grp', role: 'group', 'aria-label': m.nom }, h('span', { class: 'grp-t ui', 'aria-hidden': 'true' }, signe(m.id), m.nom), l.map((j) => opts[D.jeux.indexOf(j)]))));
const bloc = (b) => {
  const id = valeurBloc(b), x = id && b.items().find((o) => o.id === id), ouvert = E.bloc === b.cle, tour = !id && blocSuivant() === b;
  const z = h('span', { class: 'bloc-z' }, h('button', { type: 'button', class: `bloc b-${b.cle}${x ? ' plein' : ''}${tour ? ' tour' : ''}`, style: b.cle === 'g' && x ? `--jeu:${x.couleur}` : null, 'data-k': `bl-${b.cle}`, 'aria-haspopup': 'listbox', 'aria-expanded': String(ouvert), 'aria-label': `${b.nom} : ${x ? b.dit(x) : 'à choisir'}`, on: () => (ouvert ? fermerBloc(true) : ouvrirBloc(b.cle)) }, x && b.signe?.(x), x ? b.dit(x) : b.vide, chev()));
  if (ouvert) {
    const liste = h('div', { class: `choix ch-${b.cle}`, role: 'listbox', 'aria-label': b.nom }, groupes(b, b.items().map((o) => {
      const m = etatOption(b.cle, o.id), n = h('button', { type: 'button', role: 'option', class: `ui${m?.etat === 'absent' ? ' sans' : ''}`, 'data-k': `op-${b.cle}-${o.id}`, 'aria-selected': String(o.id === id), on: () => remplir(b.cle, o.id) }, b.signe?.(o), h('span', {}, b === BLOC_SRC ? court(o) : o.nom), m && h('span', { class: `v c-${m.etat}` }, ico(m.etat), b.cle === 's' && o.id !== 'liste' ? valeurs(m) : mot(m)));
      n.addEventListener('pointerenter', () => apercu(b.cle, o.id)); n.addEventListener('focus', () => apercu(b.cle, o.id)); return n;
    })));
    liste.addEventListener('keydown', clavierChoix); liste.addEventListener('pointerleave', () => apercu(b.cle, null)); 
    if (large.matches) z.append(liste);
    else {
      const n = BLOCS.indexOf(b), f = h('div', { class: `feuille${feuilleLa ? '' : ' entre'}` },
        h('div', { class: 'f-tete' }, h('b', { class: 'h' }, b.titre), n >= 0 && h('span', { class: 'f-pas', 'aria-hidden': 'true' }, BLOCS.map((_, i) => h('i', { class: i === n ? 'ici' : null }))), h('button', { type: 'button', class: 'f-x', 'aria-label': 'Fermer', on: () => fermerBloc(true) }, croix())), liste);
      z.append(h('div', { class: `voile${feuilleLa ? '' : ' entre'}`, on: () => fermerBloc(false) }), f);
    }
  }
  return z;
};
// la ponctuation reste collée à son bloc, même quand la phrase passe à la ligne
const colle = (b, c) => h('span', { class: 'colle' }, bloc(b), c);
const vider = () => { E.bloc = null; toutEffacer(); page.querySelector('[data-k="bl-g"]')?.focus({ preventScroll: true }); };
const partirSource = () => { E.avant = { t: E.t, l: E.l, s: E.s }; Object.assign(E, { envers: true, src: null, t: null, l: null, s: null }); rendre(); ouvrirBloc('src'); };
const phrase = () => {
  const envers = E.envers && !large.matches, plein = !E.envers && (E.g || E.t || E.l || E.s);
  return h('div', { class: 'phrase', role: 'group', 'aria-label': 'Compose ta question' },
    envers ? h('p', {}, h('span', { class: 'bout' }, 'Je veux voir ', h('span', {}, 'tous les jeux de '), colle(BLOC_SRC, '.')))
      : h('p', {}, h('span', { class: 'bout' }, 'Je collectionne ', colle(BLOCS[0], '.')), ' ', h('span', { class: 'bout' }, 'Pour mes ', bloc(BLOCS[1])), ' ', h('span', { class: 'bout' }, 'en ', colle(BLOCS[2], ',')), ' ', h('span', { class: 'bout' }, 'je veux la source ', colle(BLOCS[3], '.'))),
    large.matches ? plein && h('button', { type: 'button', class: 'vider ui', 'data-k': 'vider', on: vider }, 'Recommencer')
      : h('div', { class: 'ph-bas' }, plein && h('button', { type: 'button', class: 'vider ui', 'data-k': 'vider', on: vider }, 'Recommencer'),
        envers ? h('button', { type: 'button', class: 'vider ui', 'data-k': 'dep-jeu', on: () => { revenir(); rendre(); } }, 'Partir d\'un jeu') : h('button', { type: 'button', class: 'vider ui', 'data-k': 'dep-src', on: partirSource }, 'Partir d\'une source')));
};
document.addEventListener('pointerdown', (ev) => { if (E.bloc && !ev.target.closest('.bloc-z')) fermerBloc(false); });

const legende = () => {
  const actif = E.vue === 'schema' && large.matches;
  const z = h('div', {},
    E.vue === 'schema' && phrase(),
    E.vue === 'schema' && (large.matches || (!E.g && !E.envers)) && blocModes(),
    h('div', { class: 'legende ui', role: 'group', 'aria-label': actif ? 'Légende, clique pour filtrer' : 'Légende' },
      D.etats.map((e) => (actif ? h('button', { type: 'button', class: 'e', 'data-k': `et-${e.id}`, 'aria-pressed': String(E.f === e.id), on: () => { E.f = E.f === e.id ? null : e.id; rendre(); } }, trait(e.id), ico(e.id), e.nom) : h('span', { class: `e${e.id === 'repere' ? ' vo' : ''}` }, e.id === 'repere' ? h('img', { class: 'uk', src: langDe.en.drapeau, alt: '' }) : ico(e.id), e.id === 'repere' ? 'Version anglaise' : e.nom))),
      h('span', { class: 'l-t', 'aria-hidden': 'true' }, 'Légende'), h('button', { type: 'button', class: 'info', 'data-k': 'info', 'aria-expanded': String(E.aide), 'aria-label': 'Comprendre la légende', on: () => { E.aide = !E.aide; rendre(); } }, h('b', { 'aria-hidden': 'true' }, 'i')),
      actif && Object.keys(pos).length > 0 && h('button', { type: 'button', class: 'ranger', 'data-k': 'ranger', on: ranger }, 'Ranger les blocs')));
  if (E.aide) z.append(h('div', { class: 'aide' }, h('dl', {}, D.etats.map((e) => [h('dt', { class: 'ui' }, e.id === 'repere' ? h('img', { class: 'uk', src: langDe.en.drapeau, alt: '' }) : ico(e.id), e.id === 'repere' ? 'Version anglaise' : e.nom), h('dd', {}, e.texte)]),
    h('dt', { class: 'ui' }, 'Pourcentage'), h('dd', {}, 'La part qui a une image ou un prix. Quand il y a deux origines, la part de chacune est écrite sous la barre, avec son drapeau. Affiché seulement quand il est mesuré.'),
    E.vue === 'schema' && large.matches && [h('dt', { class: 'ui' }, 'Schéma'), h('dd', {}, 'Survole ou clique un bloc ou un fil. Fais glisser un bloc pour le déplacer. Clique un état de la légende pour ne voir que lui.')],
    h('dt', { class: 'ui' }, 'Annonce'), h('dd', {}, 'eBay et CardTrader donnent des prix demandés, pas des ventes.'))));
  return z;
};
// deux origines dans la barre : chacune écrit sa part dessous, avec son drapeau et sa couleur
const parts = (m, l) => h('span', { class: 'parts ui' }, h('span', { class: 'c-couvert' }, drap(l), `${m.part} %`),
  m.partRepere > 0 && h('span', { class: 'c-repere' }, drap(langDe.en), `${m.partRepere} %`), m.partCommun > 0 && h('span', { class: 'c-commun' }, ico('commun'), `${m.partCommun} %`));
const barre = (m, l) => {
  if (!chiffree(m) && m.partCommun == null) return null;
  const p = m.partRepere != null, b = h('span', { class: 'barre', 'aria-hidden': 'true' });
  if (m.part) b.append(h('i', { class: `b-${m.etat === 'repere' ? 'couvert' : m.etat}`, style: `width:${m.part}%` }));
  if (p) b.append(h('i', { class: 'b-repere', style: `width:${m.partRepere}%` }));
  if (m.partCommun != null) b.append(h('i', { class: 'b-commun', style: `width:${m.partCommun}%` }));
  return melange(m) ? [b, parts(m, l)] : b;
};
const sourcesDe = (m) => h('ol', { class: 'ordre' }, m.sources.map((s) => h('li', {},
  s.rang ? h('span', { class: 'r ui', 'aria-label': `Consultée en ${rangTxt(s.rang)}` }, String(s.rang)) : ico(s.etat),
  h('span', {}, h('button', { type: 'button', class: 'lien-src ui', 'data-k': `ls-${s.id}`, on: () => { E.vue = 'schema'; E.envers = false; choisirSource(s.id); } }, court(srcDe[s.id])), h('br'), s.apport))));

/* ---------- vue Simple ---------- */
// la case montrée dans le détail : celle qu'on a touchée, sinon la première couverte
const caseVue = (j, types, langues) => {
  const { t, l } = E.cel || {}; if (t && l && types.some((x) => x.id === t) && langues.some((x) => x.id === l)) return { t, l };
  for (const a of types) for (const b of langues) if (j[a.id][b.id].etat !== 'absent') return { t: a.id, l: b.id };
  return { t: types[0].id, l: langues[0].id };
};
let yListe = 0;
const ouvrirJeu = (j, cel) => { if (!E.g) yListe = scrollY; Object.assign(E, { g: j.id, ouvert: j.id, cel }); const haut = page.querySelector('.table')?.getBoundingClientRect().top < 0; rendre(); if (haut || !petit.matches) (page.querySelector('.retour-l') || page.querySelector('.mode-l')).scrollIntoView({ block: petit.matches ? 'start' : 'nearest' }); };
const retourListe = () => { Object.assign(E, { g: null, ouvert: null, cel: null }); rendre(); scrollTo(0, yListe); };
const mini = (j, t, l, sel, seule) => {
  const c = j[t.id][l.id], vide = c.etat === 'absent', et = vide ? c : c.liste;
  return h('button', { type: 'button', class: `cel mini${vide ? ' vide' : ''}${seule ? ' seule' : ''}`, 'data-k': `c-${j.id}-${t.id}-${l.id}`, 'aria-pressed': E.g ? String(sel) : null, on: () => (E.g ? (E.cel = { t: t.id, l: l.id }, rendre()) : ouvrirJeu(j, { t: t.id, l: l.id })),
    'aria-label': `${j.nom}, ${t.nom.toLowerCase()}, ${l.nom.toLowerCase()} : ${mot(et).toLowerCase()}.${vide ? '' : ` Prix : ${valeurs(c.prix)}.`}` },
    h('span', { class: `et ui c-${et.etat}` }, drap(l), ico(et.etat), seule && !vide && mot(et)), h('span', { class: 'px' }, vide ? mot(c) : ['Prix ', h('b', { class: 'ui' }, chiffree(c.prix) ? valeur(c.prix) : c.prix.etat === 'commun' ? 'commun' : c.prix.etat === 'repere' ? 'anglais' : mot(c.prix).toLowerCase()), surtoutEn(c.prix) && [' ', h('img', { class: 'uk', src: langDe.en.drapeau, alt: 'en anglais' })]]));
};
const vueMini = (types, langues) => {
  const j = petit.matches && E.g && jeuDe[E.g], nl = `--nl:${langues.length}`, vu = j && caseVue(j, types, langues);
  const carte = (x) => h('article', { class: 'ligne mini-l', style: `--jeu:${x.couleur}` },
    h('h2', { style: 'margin:0;font:inherit;display:flex' }, h('button', { type: 'button', class: 'tete-jeu', 'data-k': `j-${x.id}`, 'aria-expanded': String(!!j), on: () => (j ? retourListe() : ouvrirJeu(x, null)) }, disque(x), h('span', {}, h('span', { class: 'n' }, x.nom), x.note && j && h('span', { class: 'note' }, x.note)), chev())),
    h('div', { class: 'corps-jeu' }, types.map((t) => h('div', { class: 'type' }, h('h3', { class: 'ui' }, t.nom), h('div', { class: 'cels', style: nl }, langues.map((l) => mini(x, t, l, !!vu && vu.t === t.id && vu.l === l.id, langues.length === 1)))))),
    j && detail(x, types, langues));
  return [j && h('button', { type: 'button', class: 'retour-l ui', 'data-k': 'fj-tous', on: retourListe }, chev(), 'Tous les jeux'), h('div', { class: 'table minis' }, (j ? [j] : duMode()).map(carte))];
};
const celulle = (j, t, l) => {
  const c = j[t.id][l.id], sel = E.ouvert === j.id && E.cel?.t === t.id && E.cel?.l === l.id;
  const ouvrir = () => { if (sel) { E.ouvert = null; E.cel = null; } else { E.ouvert = j.id; E.cel = { t: t.id, l: l.id }; } rendre(); };
  const vide = c.etat === 'absent', et = vide ? c : c.liste;
  const b = h('button', { type: 'button', class: `cel${vide ? ' vide' : ''}`, 'data-k': `c-${j.id}-${t.id}-${l.id}`, 'aria-expanded': String(sel), on: ouvrir,
    'aria-label': `${j.nom}, ${t.nom.toLowerCase()}, ${l.nom.toLowerCase()} : ${mot(et).toLowerCase()}.${vide ? '' : ` Images : ${valeurs(c.images)}. Prix : ${valeurs(c.prix)}.`}`,
    style: sel ? 'border-color:#D9C4FB;background:rgba(139,61,255,.16)' : null },
    h('span', {}, h('span', { class: 'lg' }, drap(l), l.nom), h('span', { class: `et ui c-${et.etat}` }, ico(et.etat), mot(et)), !vide && c.liste.nombre && h('span', { class: 'nb' }, `${fmt(c.liste.nombre)} ${t.unite}`)));
  if (!vide) b.append(h('span', {}, [['Images', c.images], ['Prix', c.prix]].map(([n, m]) => h('span', { class: `mes${chiffree(m) ? '' : ' sec'}` }, h('span', {}, n), h('span', { class: `v ui${chiffree(m) ? '' : ` c-${m.etat}`}` }, surtoutEn(m) && !melange(m) && [h('img', { class: 'uk', src: langDe.en.drapeau, alt: 'en anglais' }), ' '], surtoutCommun(m) && !melange(m) ? [ico('commun'), `${m.partCommun} %`] : valeur(m)), barre(m, l), null))));
  return b;
};
const detail = (j, types, langues) => {
  const { t, l } = caseVue(j, types, langues);
  const c = j[t][l], T = typeDe[t], La = langDe[l];
  const blocs = c.etat === 'absent' ? [h('p', { style: 'margin:0', class: 'manque' }, c.texte)]
    : D.affichages.map((a) => { const m = c[a.id]; return [h('h5', { class: 'ui' }, a.nom, ' : ', h('span', { class: `c-${m.etat}` }, valeurs(m) + (chiffree(m) && !reste(m) ? `, ${mot(m).toLowerCase()}` : ''))), petit.matches && (a.id === 'liste' ? m.nombre && h('p', { class: 'nombre num' }, `${fmt(m.nombre)} ${T.unite}`) : barre(m, La)), m.texte && h('p', { style: 'margin:0;font-size:13.5px;color:var(--corps)' }, m.texte), sourcesDe(m)]; });
  return h('div', { class: 'detail', id: `d-${j.id}` },
    h('section', {}, h('h4', { class: 'ui', style: 'display:flex;align-items:center;gap:8px' }, drap(La), `${T.nom} en ${La.nom.toLowerCase()}`), blocs, c.etat !== 'absent' && h('p', { class: 'date' }, `Relevé du ${dateDe(c)}`)),
    h('div', { style: 'display:grid;gap:14px;align-content:start' },
      h('section', {}, h('h4', { class: 'ui' }, 'Bon à savoir'), types.map((x) => [h('h5', { class: 'ui' }, x.nom), h('ul', { class: 'manque' }, j.manque[x.id].map((m) => h('li', {}, h('b', { class: 'pt', 'aria-hidden': 'true' }), h('span', {}, m))))])),
      h('button', { type: 'button', class: 'bouton ui', 'data-k': `vs-${j.id}`, on: () => { Object.assign(E, { g: j.id, t, l, s: null, src: null, envers: false, vue: 'schema' }); rendre(); $('.inter').scrollIntoView({ block: 'start' }); } }, 'Voir le chemin en schéma')));
};
// les barres ne se remplissent qu'à l'arrivée ou quand un filtre change
let dernierCadre = '';
const cadre = () => { const c = `${E.g}|${E.t}|${E.l}`, neuf = c !== dernierCadre; dernierCadre = c; return neuf; };
const vueSimple = () => {
  const types = D.types.filter((t) => !E.t || t.id === E.t), langues = D.langues.filter((l) => !E.l || l.id === E.l), jeux = duMode().filter((j) => !E.g || j.id === E.g);
  const nl = `--nl:${langues.length}`;
  return h('div', { class: 'in' },
    h('div', { class: 'filtres' }, blocModes(),
      h('div', { class: 'rangs' },
        segment('Cartes ou scellés', 't', [{ id: null, nom: 'Tout' }, ...D.types]),
        segment('Langue', 'l', [{ id: null, nom: 'Toutes' }, ...D.langues.map((l) => ({ ...l, nom: petit.matches ? null : l.nom, dit: l.nom }))])),
      !petit.matches && h('div', { class: 'jeux', role: 'group', 'aria-label': 'Jeu', style: `--nj:${duMode().length < 10 ? duMode().length + 1 : Math.ceil((duMode().length + 1) / 2)}` }, h('button', { type: 'button', class: 'puce nue ui', 'data-k': 'fj-tous', 'aria-pressed': String(!E.g), on: () => { E.g = null; E.ouvert = null; E.cel = null; rendre(); } }, 'Tous les jeux'), duMode().map(puceJeu))),
    legende(),
    petit.matches || (E.m === 'saisie' && !E.g) ? vueMini(types, langues) : h('div', { class: `table${cadre() ? ' anime' : ''}` },
      h('div', { class: 'ent ui', 'aria-hidden': 'true' }, h('span'), h('div', { class: 'cels', style: nl }, langues.map((l) => h('span', {}, drap(l), l.nom)))),
      jeux.map((j) => {
        const ouvert = E.ouvert === j.id;
        return h('article', { class: 'ligne', style: `--jeu:${j.couleur}` }, h('div', { class: 'haut-ligne' },
          h('h2', { style: 'margin:0;font:inherit;display:flex' }, h('button', { type: 'button', class: 'tete-jeu', 'data-k': `j-${j.id}`, 'aria-expanded': String(ouvert), 'aria-controls': `d-${j.id}`, on: () => { E.ouvert = ouvert ? null : j.id; E.cel = null; rendre(); } }, disque(j), h('span', {}, h('span', { class: 'n' }, j.nom), j.note && h('span', { class: 'note' }, j.note)), chev())),
          h('div', { class: 'corps-jeu' }, types.map((t) => h('div', { class: 'type' }, h('h3', { class: 'ui' }, t.nom), h('div', { class: 'cels', style: nl }, langues.map((l) => celulle(j, t, l))))))),
          ouvert && detail(j, types, langues));
      })));
};

/* ---------- vue Schéma : le volet ---------- */
// le choix se lit déjà dans la phrase : ici, seulement ce qu'elle ne dit pas
const filAriane = () => {
  const x = [];
  if (E.envers && E.t) x.push([typeDe[E.t].nom, () => basculer('t', E.t)]);
  if (E.envers && E.l) x.push([langDe[E.l].nom, () => basculer('l', E.l)]);
  if (E.envers && E.s) x.push([affDe[E.s].nom, () => basculer('s', E.s)]);
  if (E.f) x.push([etatDe[E.f].nom, () => { E.f = null; rendre(); }]);
  if (E.src) x.push([court(srcDe[E.src]), () => { if (E.envers) revenir(); else E.src = null; rendre(); }]);
  return x.length ? h('div', { class: 'fil-ar ui', role: 'group', 'aria-label': 'Ton choix' }, x.map(([n, f], i) => h('button', { type: 'button', 'data-k': `ar-${i}`, 'aria-label': `Retirer ${n}`, on: f }, n, croix())), x.length > 1 && h('button', { type: 'button', 'data-k': 'ar-x', style: 'background:none;color:#C4B5FD', on: toutEffacer }, 'Tout effacer')) : null;
};
const ligneEtat = (m) => h('div', { class: `etat ui c-${m.etat}` }, ico(m.etat), m.partRepere != null && m.etat === 'repere' ? 'Surtout en anglais' : mot(m), chiffree(m) && h('span', { class: 'num' }, valeurs(m)));
// ce qu'une source apporte à un jeu, en mots
const apportsAuJeu = (id, jid) => {
  const rs = ROUTES.filter((r) => r.src === id && r.j === jid);
  return D.types.map((t) => { const x = rs.filter((r) => r.t === t.id); return x.length ? `${t.nom} : ${D.affichages.filter((a) => x.some((r) => r.s === a.id)).map((a) => a.nom.toLowerCase()).join(', ')}` : null; }).filter(Boolean).join(' · ');
};
const jeuxDeSource = (id) => D.jeux.filter((j) => ROUTES.some((r) => r.src === id && r.j === j.id));
const voletSource = (s) => {
  const jx = jeuxDeSource(s.id), g = jeuVu();
  return [E.envers && E.g && h('button', { type: 'button', class: 'bouton ui', style: 'margin-bottom:14px;width:100%', 'data-k': 'retour', on: () => { revenir(); rendre(); } }, `Revenir à ${jeuDe[E.g].nom}`),
    h('h3', { class: 'h' }, court(s)), s.nature && h('p', { class: 'c-repere ui', style: 'font-size:12.5px;margin-top:4px;color:#C4B5FD' }, s.nature), h('p', {}, s.role),
    g && h('ul', { class: 'manque', style: 'margin-top:12px' }, [...new Map(ROUTES.filter((r) => convient(r)).map((r) => [r.t + r.s + r.apport, r])).values()].map((r) => h('li', {}, ico(r.etat), h('span', {}, h('b', { class: 'ui', style: 'color:#fff' }, `${typeDe[r.t].nom}, ${affDe[r.s].nom.toLowerCase()} : `), r.apport)))),
    h('p', { class: 'ui', style: 'color:#fff;margin-top:16px' }, s.id === 'membre' ? `Pour ${jx.length} jeux` : jx.length > 1 ? `Alimente ${jx.length} jeux` : 'Alimente un seul jeu'),
    parMode(jx, (m, l) => [jx.some((j) => j.mode !== m.id) && h('p', { class: 'grp-t ui' }, signe(m.id), m.nom), h('ul', { class: 'liste-et g', style: 'margin-top:4px' }, l.map((j) => h('li', {}, h('button', { type: 'button', 'data-k': `vj-${j.id}`, on: () => (E.envers ? choisirJeu(j.id) : j.id === E.g ? choisirSource(s.id) : (E.g = j.id, rendre())) }, disque(j), h('span', {}, h('b', { class: 'ui' }, j.nom), h('br'), h('span', { style: 'font-size:12px;color:#A8A2B8' }, apportsAuJeu(s.id, j.id))), h('span')))))], true),
    s.lien && h('p', { class: 'mention' }, s.mention ? s.mention : h('a', { href: '/mentions-legales.html#sources-de-donnees-et-credits' }, 'Conditions dans les mentions légales')),
    s.lien && h('p', {}, lienExt(s, 'Voir le site'))];
};
// un état choisi dans la légende : tout ce qui est dans ce cas
const voletEtat = () => {
  const e = etatDe[E.f], g = jeuVu(), jx = (g ? [jeuDe[g]] : duMode()).map((j) => {
    const l = [];
    for (const t of D.types) if (!E.t || t.id === E.t) for (const la of D.langues) if (!E.l || la.id === E.l) {
      const c = j[t.id][la.id];
      if (c.etat === 'absent') { if (E.f === 'absent') l.push({ t, la, txt: `${t.nom} en ${la.nom.toLowerCase()}` }); } else for (const a of D.affichages) if ((!E.s || a.id === E.s) && c[a.id].etat === E.f) l.push({ t, la, a, txt: `${a.nom} des ${t.nom.toLowerCase()} en ${la.nom.toLowerCase()}`, v: chiffree(c[a.id]) ? valeurs(c[a.id]) : null });
    }
    return { j, l };
  }).filter((x) => x.l.length);
  return [h('h3', { class: 'h' }, e.nom), h('p', {}, e.texte), !jx.length && h('p', {}, 'Aucun cas ici.'), jx.map(({ j, l }) => [!g && h('p', { class: 'ui', style: 'color:#fff;margin-top:14px;display:flex;align-items:center;gap:8px' }, disque(j), j.nom),
    h('ul', { class: 'liste-et', style: 'margin-top:4px' }, l.map((x) => h('li', {}, h('button', { type: 'button', 'data-k': `ve-${j.id}-${x.t.id}-${x.la.id}-${x.a?.id || ''}`, on: () => { Object.assign(E, { g: j.id, envers: false, t: x.t.id, l: x.la.id, s: x.a?.id || null, f: null }); rendre(); } }, ico(E.f), h('span', {}, x.txt), h('span', { class: 'v' }, x.v == null ? '' : x.v)))))])];
};
const voletCorps = () => {
  if (E.src) return voletSource(srcDe[E.src]);
  if (E.f) return voletEtat();
  const g = jeuVu();
  if (!g) {
    const choix = E.t || E.l || E.s;
    return [h('h3', { class: 'h' }, choix ? 'Quels jeux ?' : 'Choisis un jeu'), !choix && large.matches && h('p', {}, 'Ou pars d\'une source, à droite, pour voir tous les jeux qu\'elle alimente.'),
      h('ul', { class: 'liste-et g' }, duMode().map((j) => {
        const cs = D.types.filter((t) => !E.t || t.id === E.t).flatMap((t) => D.langues.filter((l) => !E.l || l.id === E.l).map((l) => { const c = j[t.id][l.id]; return c.etat === 'absent' ? c : c[E.s || 'liste']; }));
        const m = cs.reduce((a, b) => (ORDRE[b.etat] > ORDRE[a.etat] ? b : a));
        return h('li', {}, h('button', { type: 'button', 'data-k': `vj-${j.id}`, on: () => choisirJeu(j.id) }, disque(j), h('b', { class: 'ui' }, j.nom), choix ? h('span', { class: `v ui c-${m.etat}`, style: 'display:flex;gap:6px;align-items:center' }, ico(m.etat), E.t && E.l ? valeurs(m) : mot(m)) : h('span')));
      }))];
  }
  const j = jeuDe[g];
  const cel = []; for (const t of D.types) if (!E.t || t.id === E.t) for (const l of D.langues) if (!E.l || l.id === E.l) { const c = j[t.id][l.id]; if (c.etat === 'absent') cel.push({ t, l, m: c }); else for (const a of D.affichages) if (!E.s || a.id === E.s) cel.push({ t, l, a, m: c[a.id], c }); }
  if (cel.length === 1) {
    const { t, l, a, m } = cel[0];
    const x = essai(), autres = D.langues.filter((o) => o !== l), dans = (o) => { const y = j[t.id][o.id]; return y.etat === 'absent' ? y : a ? y[a.id] : y.liste; };
    return [h('h3', { class: 'h' }, a ? `${a.nom} des ${t.nom.toLowerCase()} en ${l.nom.toLowerCase()}` : `${t.nom} en ${l.nom.toLowerCase()}`),
      x ? resultat(x) : a && h('div', { class: `resultat${parToi(m) ? ' toi' : ''}` }, h('span', {}, `${a.nom} : ${parToi(m) ? 'ça vient de' : m.sources.length > 1 ? 'les sources' : 'la source'}`), h('b', { class: 'h' }, m.sources.map((o) => court(srcDe[o.id])).join(' et '))),
      ligneEtat(m), a && barre(m, l), a?.id === 'liste' && m.nombre && h('p', { class: 'num', style: 'font-size:18px;color:#fff' }, `${fmt(m.nombre)} ${t.unite}`), m.texte && h('p', {}, m.texte),
      a && (x ? essaiListe(x) : sourcesDe(m)),
      a?.id === 'prix' && m.sources.some((o) => o.id === 'ebay' || o.id === 'cardtrader') && h('p', { class: 'mention' }, 'Une annonce est un prix demandé, pas une vente.'),
      h('div', { class: 'ailleurs' }, h('p', { class: 'ui' }, 'Dans les autres langues'), h('div', {}, autres.map((o) => { const y = dans(o); return h('button', { type: 'button', class: 'ui', 'data-k': `al-${o.id}`, on: () => { E.l = o.id; rendre(); } }, drap(o), h('span', {}, o.nom), h('span', { class: `v c-${y.etat}` }, ico(y.etat), a && a.id !== 'liste' && y.etat !== 'absent' ? valeurs(y) : mot(y))); }))),
      h('div', { class: 'ailleurs' }, h('p', { class: 'ui' }, `Bon à savoir, ${t.nom.toLowerCase()} ${j.nom}`), h('ul', { class: 'manque' }, j.manque[t.id].map((y) => h('li', {}, ico('absent'), h('span', {}, y))))),
      a && h('p', { class: 'date' }, `Relevé du ${jour(m.releve)}`)];
  }
  // une ligne par couple type et langue tant que le choix est large, puis par affichage
  const fin = E.t && E.l, lignes = fin ? cel : [...new Map(cel.map((x) => [x.t.id + x.l.id, E.s ? x : { ...x, a: null, m: x.c ? x.c.liste : x.m }])).values()];
  return [h('h3', { class: 'h' }, fin ? `${typeDe[E.t].nom} en ${langDe[E.l].nom.toLowerCase()}` : E.s ? `${affDe[E.s].nom} ${j.nom}` : j.nom), !fin && !E.s && j.note && h('p', {}, j.note),
    D.types.filter((t) => lignes.some((x) => x.t === t)).map((t) => [!fin && h('p', { class: 'ui', style: 'font-size:12.5px;margin-top:14px' }, t.nom),
      h('ul', { class: 'liste-et', style: fin ? null : 'margin-top:2px' }, lignes.filter((x) => x.t === t).map((x) => h('li', {}, h('button', { type: 'button', 'data-k': `vl-${x.t.id}-${x.l.id}-${x.a?.id || ''}`, on: () => { Object.assign(E, { t: x.t.id, l: x.l.id }); if (fin) E.s = x.a.id; rendre(); } }, ico(x.m.etat), h('span', { class: 'ui' }, fin ? x.a.nom : x.l.nom), h('span', { class: 'v' }, x.m.etat === 'absent' ? mot(x.m) : x.a && x.a.id !== 'liste' ? valeurs(x.m) : x.m.nombre ? `${fmt(x.m.nombre)} ${t.unite}` : mot(x.m))))))]),
    fin && cel[0].c && h('p', { class: 'date' }, `Relevé du ${dateDe(cel[0].c)}`)];
};

/* ---------- le schéma en texte ---------- */
const phraseJeu = (j) => [h('h4', { class: 'ui' }, j.nom), h('ul', {}, D.types.flatMap((t) => D.langues.map((l) => {
  const c = j[t.id][l.id];
  if (c.etat === 'absent') return h('li', {}, `${t.nom}, ${l.nom.toLowerCase()} : ${mot(c).toLowerCase()}. ${c.texte}`);
  const f = (a) => { const m = c[a]; return `${cap(a)} : ${mot(m).toLowerCase()}${chiffree(m) ? ` (${valeurs(m)})` : ''}, par ${enOrdre(m.sources)}.`; };
  return h('li', {}, `${t.nom}, ${l.nom.toLowerCase()}. ${f('liste')} ${f('images')} ${f('prix')}`);
})))];
const enTexte = () => {
  const g = jeuVu(), d = h('details', { class: 'texte', open: enTexte.ouvert }, h('summary', { class: 'ui', 'data-k': 'texte' }, chev(), g ? `Lire le schéma ${jeuDe[g].nom} en texte` : 'Lire le schéma en texte'),
    h('div', { class: 'dedans' }, E.src && E.envers ? [h('h4', { class: 'ui' }, court(srcDe[E.src])), h('ul', {}, jeuxDeSource(E.src).map((j) => h('li', {}, `${j.nom}. ${apportsAuJeu(E.src, j.id)}.`)))] : (g ? [jeuDe[g]] : D.jeux).map(phraseJeu)));
  d.addEventListener('toggle', () => { enTexte.ouvert = d.open; });
  return d;
};

/* ---------- quelle source répond ? ---------- */
const reduit = matchMedia('(prefers-reduced-motion:reduce)');
const celluleChoisie = () => { const g = jeuVu(); if (!g || !E.t || !E.l || !E.s) return null; const c = jeuDe[g][E.t][E.l]; return c.etat === 'absent' ? null : c[E.s]; };
// les sources se lisent dans l'ordre : la première qui n'est pas coupée donne le prix
const essai = () => {
  const m = celluleChoisie(); if (!m || !(E.s === 'prix' || m.sources.some((s) => s.rang)) || parToi(m)) return null;
  const cle = `${jeuVu()}|${E.t}|${E.l}|${E.s}`;
  const ordre = [...m.sources].sort((a, b) => (a.rang || 1) - (b.rang || 1));
  // l'exemple part du cas le plus courant : les sources qui répondent rarement y sont déjà muettes
  const usuelle = ordre.findIndex((s) => s.etat === m.etat), rares = ordre.slice(0, Math.max(0, usuelle)).map((s) => s.id);
  if (E.essaiCle !== cle) { E.essaiCle = cle; E.hors = new Set(rares); }
  const gagne = ordre.find((s) => !E.hors.has(s.id)) || null;
  const k = gagne ? ordre.indexOf(gagne) : ordre.length;
  return { m, cle, ordre, gagne, courant: rares.length > 0 && E.hors.size === rares.length && rares.every((id) => E.hors.has(id)), statut: Object.fromEntries(ordre.map((s, i) => [s.id, E.hors.has(s.id) ? 'rien' : i === k ? 'repond' : 'attend'])) };
};
const STATUT = { repond: 'Répond', rien: 'Rien trouvé', attend: 'Pas consultée' };
const couper = (id) => { if (E.hors.has(id)) E.hors.delete(id); else E.hors.add(id); rendre(); jouer(); };
const interrupteur = (id, ou) => h('button', { type: 'button', role: 'switch', class: 'bascule', 'data-k': `${ou}-${id}`, 'aria-checked': String(!E.hors.has(id)), 'aria-label': `${court(srcDe[id])} a une réponse`, on: () => couper(id) }, h('i', { 'aria-hidden': 'true' }));
const resultat = (x) => h('div', { class: `resultat${x.gagne ? '' : ' vide'}` }, h('span', {}, x.gagne ? `${x.courant ? 'Le plus souvent' : 'Dans cet exemple'}, ton ${E.s === 'prix' ? 'prix' : 'image'} vient de` : 'Aucune source ne répond'),
  h('b', { class: 'h' }, x.gagne ? nomSrc(x.gagne.id) : E.s === 'prix' ? 'Pas de cote' : 'Pas d\'image'), x.gagne?.etiquette && h('span', { class: 'etiq ui' }, `L'appli écrit « ${x.gagne.etiquette} »`));
const essaiListe = (x) => [h('div', { class: 'essai-t ui' }, 'Et si une source ne répond pas ?', large.matches && !reduit.matches && h('button', { type: 'button', class: 'rejouer', 'data-k': 'rejouer', on: () => jouer() }, 'Rejouer')),
  h('ul', { class: 'essai' }, x.ordre.map((s) => h('li', { class: x.statut[s.id] }, h('span', { class: 'r ui' }, String(s.rang || 1)),
    h('span', {}, h('button', { type: 'button', class: 'lien-src ui', 'data-k': `ls-${s.id}`, 'aria-label': `Voir les jeux de ${court(srcDe[s.id])}`, on: () => choisirSource(s.id) }, court(srcDe[s.id])), h('span', { class: 'ap' }, s.apport), h('span', { class: 'st ui' }, STATUT[x.statut[s.id]])),
    s.id === 'membre' ? h('span') : interrupteur(s.id, 'vb'))))];

/* ---------- vue Schéma, grand écran ---------- */
let G = null; // le dessin en cours : noeuds, fils
const pos = {}; // blocs déplacés à la main
const PLEIN = () => !jeuVu() && !(E.envers && E.src);
const cleDessin = () => `${E.m}|${jeuVu() || 'tous'}|${E.envers ? E.src : ''}|${jeuVu() ? '' : E.f || ''}`;
// ce qu'on regarde : le choix, plus ce que la souris survole
const regard = () => { if (!E.survol) return E; const v = { ...E, ...E.survol }; return ROUTES.some((r) => convient(r, v)) ? v : E; };
const segments = () => {
  const g = jeuVu(), m = new Map(), vers = E.envers && E.src;
  for (const r of ROUTES) {
    if (g ? r.j !== g : jeuDe[r.j].mode !== E.m || r.abs && E.f !== 'absent') continue;
    if (vers && r.src !== E.src) continue;
    const pose = (k, a, b, etat, d) => { const s = m.get(k) || { k, a, b, etat, d, n: +k[0], etats: new Set(), rs: [] }; if (ORDRE[etat] > ORDRE[s.etat]) s.etat = etat; s.etats.add(etat); s.rs.push(r); m.set(k, s); };
    pose(`1|${r.j}|${r.t}`, `j-${r.j}`, `t-${r.t}`, vers ? r.etat : r.eL, { g: r.j, t: r.t });
    pose(`2|${r.t}|${r.l}`, `t-${r.t}`, `l-${r.l}`, vers ? r.etat : r.eL, { t: r.t, l: r.l });
    if (r.abs) continue;
    pose(`3|${r.t}|${r.l}|${r.s}`, `l-${r.l}`, `s-${r.s}`, vers ? r.etat : r.eS, { t: r.t, l: r.l, s: r.s });
    pose(`4|${r.t}|${r.l}|${r.s}|${r.src}`, `s-${r.s}`, `o-${r.src}`, r.etat, { t: r.t, l: r.l, s: r.s, src: r.src });
  }
  const l = [...m.values()];
  if (!g) l.forEach((s) => { if (E.f && s.etats.has(E.f)) s.etat = E.f; else if (PLEIN()) s.etat = 'neutre'; });
  return l;
};
const noeud = (k, cls, enf, f, titre) => h('div', { class: 'porte', 'data-p': k }, h('button', { type: 'button', class: `nd ui ${cls}`, 'data-k': k, 'data-n': k, 'aria-label': titre, 'aria-pressed': 'false', on: f }, enf));
const nomme = (n) => h('span', { class: 'nm' }, n, h('small'));
const vueGraphe = () => {
  const g = jeuVu(), vus = new Set(ROUTES.filter((r) => !r.abs && (g ? r.j === g : jeuDe[r.j].mode === E.m)).map((r) => r.src));
  const srcs = D.sources.filter((s) => vus.has(s.id));
  const col = (cls, titre, ns) => h('div', { class: `col ${cls}`, role: 'group', 'aria-label': titre }, h('h3', { class: 'ui' }, titre), h('div', { class: 'noeuds' }, ns));
  const fils = sv('svg', { class: 'fils', 'aria-hidden': 'true' });
  const el = h('div', { class: `graphe trace${E.envers && E.src ? ' envers' : ''}${g ? '' : ' entier'}${duMode().length > 12 ? ' dense' : ''}`, style: g ? `--jeu:${jeuDe[g].couleur}` : null }, fils,
    col('c-jeu', 'Jeu', duMode().map((j) => { const n = noeud(`j-${j.id}`, 'jeu', [disque(j), h('span', {}, j.nom)], () => choisirJeu(j.id)); n.style.setProperty('--jeu', j.couleur); return n; })),
    col('c-type', 'Type', D.types.map((t) => noeud(`t-${t.id}`, '', nomme(t.nom), () => basculer('t', t.id)))),
    col('c-lang', 'Langue', D.langues.map((l) => noeud(`l-${l.id}`, '', [drap(l), nomme(l.nom)], () => basculer('l', l.id)))),
    col('c-aff', 'Ce qu\'on affiche', D.affichages.map((a) => noeud(`s-${a.id}`, '', nomme(a.nom), () => basculer('s', a.id)))),
    col('c-src', 'Source', srcs.map((s) => noeud(`o-${s.id}`, '', nomme(court(s)), () => choisirSource(s.id)))),
    h('div', { class: 'bulle', hidden: true, 'aria-hidden': 'true' }));
  el.addEventListener('keydown', fleches);
  el.addEventListener('pointerdown', saisir);
  el.addEventListener('pointerover', survoler);
  el.addEventListener('pointerleave', () => { E.survol = null; $('.bulle', el).hidden = true; allumer(); });
  el.addEventListener('pointermove', suivreBulle);
  setTimeout(() => el.classList.remove('trace'), 700);
  G = { cle: cleDessin(), el, fils, segs: segments(), ne: performance.now() };
  for (const p of el.querySelectorAll('.porte')) if (pos[p.dataset.p]) p.style.transform = `translate(${pos[p.dataset.p].x}px,${pos[p.dataset.p].y}px)`;
  return h('div', { class: 'scene' }, h('div', {}, el), h('aside', { class: 'volet', 'aria-label': 'Détail de ton choix' }));
};
const fleches = (ev) => {
  const n = ev.target.closest('.nd'); if (!n || !/^Arrow/.test(ev.key)) return;
  ev.preventDefault();
  const cols = [...G.el.querySelectorAll('.col')], i = cols.indexOf(n.closest('.col')), ns = [...cols[i].querySelectorAll('.nd')], k = ns.indexOf(n);
  if (ev.key === 'ArrowDown') ns[(k + 1) % ns.length].focus();
  else if (ev.key === 'ArrowUp') ns[(k - 1 + ns.length) % ns.length].focus();
  else {
    const c = cols[i + (ev.key === 'ArrowRight' ? 1 : -1)]; if (!c) return;
    const y = n.getBoundingClientRect(), m = y.top + y.height / 2;
    [...c.querySelectorAll('.nd')].sort((a, b) => Math.abs(a.getBoundingClientRect().top - m) - Math.abs(b.getBoundingClientRect().top - m))[0].focus();
  }
};

/* survoler : le chemin s'allume avant même de cliquer */
const CLE = { t: 't', l: 'l', s: 's', o: 'src' };
const survoler = (ev) => {
  if (ev.pointerType === 'touch' || G.glisse) return;
  const n = ev.target.closest?.('.nd'), f = ev.target.closest?.('[data-fil]'), b = $('.bulle', G.el);
  let sur = null, txt = null;
  if (f) { const s = G.segs[+f.dataset.fil]; const { g, ...reste } = s.d; sur = g && !jeuVu() ? { ...reste, gs: g } : reste; txt = bulleFil(s); }
  else if (n) { const k = n.dataset.n, id = k.slice(2); if (k[0] === 'j') { txt = bulleJeu(jeuDe[id]); if (!jeuVu()) sur = { gs: id }; } else { sur = { [CLE[k[0]]]: id }; if (k[0] === 'o') { const s = srcDe[id]; txt = [h('b', {}, court(s)), h('span', {}, s.nature || s.role), h('span', {}, `Clique pour voir ses ${jeuxDeSource(id).length > 1 ? `${jeuxDeSource(id).length} jeux` : 'cartes'}`)]; } } }
  const cle = JSON.stringify(sur); if (cle === G.surCle && !b.hidden === !!txt) return;
  G.surCle = cle; E.survol = sur; b.hidden = !txt; if (txt) b.replaceChildren(...txt.flat().filter(Boolean));
  allumer();
};
const suivreBulle = (ev) => {
  const b = $('.bulle', G.el); if (b.hidden) return;
  const R = G.el.getBoundingClientRect(), x = ev.clientX - R.left, y = ev.clientY - R.top, l = b.offsetWidth;
  b.style.transform = `translate(${Math.max(8, Math.min(R.width - l - 8, x + 16))}px,${Math.min(R.height - b.offsetHeight - 8, y + 18)}px)`;
};
const bulleFil = (s) => {
  const { g, t, l, s: a, src } = s.d, j = g || jeuVu(), haut = [j && jeuDe[j].nom, typeDe[t].nom, l && langDe[l].nom, a && affDe[a].nom, src && court(srcDe[src])].filter(Boolean).join(' › ');
  if (s.etat === 'neutre') return [h('b', {}, haut)];
  const c = jeuVu() && l ? jeuDe[jeuVu()][t][l] : null, m = c && (c.etat === 'absent' ? c : a && !src ? c[a] : null), app = src && jeuVu() ? s.rs[0].apport : null;
  return [h('b', {}, haut), h('span', { class: `lg c-${s.etat}` }, ico(s.etat), m && a ? valeurs(m) : m ? mot(m) : etatDe[s.etat].nom), app && h('span', {}, app)];
};
const bulleJeu = (j) => [h('b', {}, j.nom), ...D.langues.map((l) => { const c = j.cartes[l.id], z = j.scelles[l.id], e = (x) => (x.etat === 'absent' ? x : x.liste); return h('span', { class: 'lg' }, drap(l), ico(e(c).etat), 'Cartes', ico(e(z).etat), 'Scellés'); })];

/* déplacer un bloc : les fils suivent */
const saisir = (ev) => {
  const p = ev.target.closest('.porte'); if (!p || ev.button || ev.pointerType === 'touch' || ev.target.closest('.bascule')) return;
  const k = p.dataset.p, d = pos[k] || { x: 0, y: 0 }, R = G.el.getBoundingClientRect(), r = p.getBoundingClientRect(), x0 = ev.clientX, y0 = ev.clientY;
  let pris = false, img = 0;
  const bouger = (e) => {
    let dx = e.clientX - x0, dy = e.clientY - y0;
    if (!pris) { if (Math.hypot(dx, dy) < 6) return; pris = true; G.glisse = true; course++; G.cache = false; page.querySelector('.volet')?.classList.remove('cherche'); G.billes?.replaceChildren(); E.survol = null; $('.bulle', G.el).hidden = true; G.el.classList.add('glisse'); p.classList.add('tenu'); allumer(); }
    dx = Math.max(R.left - r.left + 8, Math.min(R.right - r.right - 8, dx)); dy = Math.max(R.top - r.top + 8, Math.min(R.bottom - r.bottom - 8, dy));
    pos[k] = { x: d.x + dx, y: d.y + dy }; p.style.transform = `translate(${pos[k].x}px,${pos[k].y}px)`;
    cancelAnimationFrame(img); img = requestAnimationFrame(dessiner);
  };
  const lacher = () => {
    removeEventListener('pointermove', bouger); removeEventListener('pointerup', lacher); removeEventListener('pointercancel', lacher);
    if (!pris) return;
    G.glisse = false; G.el.classList.remove('glisse'); p.classList.remove('tenu');
    const stop = (e) => { e.stopPropagation(); e.preventDefault(); };
    addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 0);
    majLeg();
  };
  addEventListener('pointermove', bouger); addEventListener('pointerup', lacher); addEventListener('pointercancel', lacher);
};
const ranger = () => {
  for (const k of Object.keys(pos)) delete pos[k];
  G.el.classList.add('range'); G.el.querySelectorAll('.porte').forEach((p) => { p.style.transform = ''; });
  const fin = performance.now() + 300, pas = () => { dessiner(); if (performance.now() < fin) requestAnimationFrame(pas); else G.el.classList.remove('range'); }; pas();
  majLeg();
};

const dessiner = () => {
  if (!G || !G.el.isConnected) return;
  const R = G.el.getBoundingClientRect(), bord = G.el.clientLeft, boite = {};
  G.el.querySelectorAll('.nd').forEach((n) => { const r = n.getBoundingClientRect(); boite[n.dataset.n] = { g: r.left - R.left - bord, d: r.right - R.left - bord, y: r.top - R.top - bord + r.height / 2, h: r.height }; });
  G.fils.setAttribute('viewBox', `0 0 ${G.el.clientWidth} ${G.el.clientHeight}`);
  const cote = new Map(), ajoute = (k, s) => (cote.get(k) || cote.set(k, []).get(k)).push(s);
  for (const s of G.segs) { ajoute(`${s.a}>`, s); ajoute(`${s.b}<`, s); }
  // chaque fil a sa prise : ils arrivent côte à côte, sans se recouvrir
  for (const [k, l] of cote) {
    const sort = k.endsWith('>'), pas = Math.min(6, (boite[k.slice(0, -1)].h - 16) / Math.max(1, l.length - 1));
    l.sort((x, y) => boite[sort ? x.b : x.a].y - boite[sort ? y.b : y.a].y || x.k.localeCompare(y.k));
    l.forEach((s, i) => { s[sort ? 'da' : 'db'] = (i - (l.length - 1) / 2) * pas; });
  }
  const prises = sv('g', { class: 'prises' }), traits = sv('g');
  G.billes = sv('g', { class: 'billes' });
  G.segs.forEach((s, i) => {
    const a = boite[s.a], b = boite[s.b], x1 = a.d + 3, y1 = a.y + s.da, x2 = b.g - 3, y2 = b.y + s.db, m = Math.max(34, Math.abs(x2 - x1) * .5), el = sv('g', { class: 'fil' });
    s.chemin = `M${x1} ${y1}C${x1 + m} ${y1} ${x2 - m} ${y2} ${x2} ${y2}`;
    tracer(el, s.chemin, s.etat, s.etat === 'neutre' ? 1.4 : 2.6);
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, x = sv('g', { class: `croix${s.etat === 'absent' ? ' la' : ''}` });
    x.append(sv('circle', { cx, cy, r: 8, fill: '#120D1F', stroke: COUL.absent, 'stroke-width': 1.5 }), sv('path', { d: `M${cx - 3} ${cy - 3}l6 6M${cx + 3} ${cy - 3}l-6 6`, stroke: '#B7B0CB', 'stroke-width': 1.8 })); el.append(x);
    s.el = el; traits.append(el);
    const p = sv('path', { d: s.chemin, 'data-fil': i }); p.addEventListener('click', () => choisirFil(s)); prises.append(p); s.prise = p;
  });
  G.traits = traits; G.fils.replaceChildren(traits, G.billes, prises);
  allumer();
};
const choisirFil = (s) => {
  const { g, t, l, s: a } = s.d; if (g && !jeuVu()) { if (E.envers) E.envers = false; E.g = g; E.avant = null; }
  Object.assign(E, { t, l: l || E.l, s: a || E.s, survol: null }); if (a && !E.envers) E.src = null;
  rendre();
};

/* les petits chiffres dans les blocs suivent le choix, et le survol */
const chiffre = (k, id, v) => {
  const g = jeuVu();
  if (!g) { const w = { ...v, [CLE[k]]: id }, n = new Set(ROUTES.filter((r) => !r.abs && jeuDe[r.j].mode === E.m && convient(r, w)).map((r) => r.j)).size; return [null, n ? `${n} jeu${n > 1 ? 'x' : ''}` : '']; }
  const j = jeuDe[g], c = (t, l) => { const x = j[t][l]; return x.etat === 'absent' ? x : x.liste; };
  if (k === 't') { const m = (v.l ? [v.l] : D.langues.map((x) => x.id)).map((l) => c(id, l)).reduce((a, b) => (ORDRE[b.etat] > ORDRE[a.etat] ? b : a)); return [m.etat, mot(m)]; }
  if (k === 'l') { const m = (v.t ? [v.t] : D.types.map((x) => x.id)).map((t) => c(t, id)).reduce((a, b) => (ORDRE[b.etat] > ORDRE[a.etat] ? b : a)); return [m.etat, v.t && m.nombre ? fmt(m.nombre) : mot(m)]; }
  if (k === 's') { if (!v.t || !v.l) return [null, '']; const x = j[v.t][v.l]; return x.etat === 'absent' ? ['absent', mot(x)] : [x[id].etat, id === 'liste' ? mot(x[id]) : valeur(x[id])]; }
  const s = srcDe[id]; return [null, s.nature ? (s.nature.startsWith('Prix') ? 'Prix demandés' : s.nature) : ''];
};
const allumer = () => {
  if (!G) return;
  const v = regard(), bons = new Set(ROUTES.filter((r) => convient(r, v))), g = jeuVu(), x = essai();
  const vifs = new Set(), montre = x && !E.survol && !G.cache;
  for (const s of G.segs) {
    const on = s.rs.some((r) => bons.has(r)) && (!E.f || s.etats.has(E.f)) && (!s.d.g || !v.gs || s.d.g === v.gs);
    s.vif = on; s.el.classList.toggle('off', !on); if (on) { vifs.add(s.a); vifs.add(s.b); }
    const st = on && montre && s.n === 4 ? x.statut[s.d.src] : '';
    s.el.classList.toggle('rien', st === 'rien'); s.el.classList.toggle('attend', st === 'attend');
  }
  if (!E.survol && G.traits) G.segs.filter((s) => s.vif).forEach((s) => G.traits.append(s.el));
  G.el.classList.toggle('focal', phraseFinie() && !E.survol);
  const libre = !(v.t || v.l || v.s || v.src || v.gs || E.f) && !g;
  G.el.querySelectorAll('.nd').forEach((n) => {
    const p = n.dataset.n, k = p[0], id = p.slice(2), choisi = { j: g, t: E.t, l: E.l, s: E.s, o: E.src }[k] === id;
    n.setAttribute('aria-pressed', String(choisi));
    n.classList.toggle('off', !choisi && !vifs.has(p) && !libre);
    const sm = n.querySelector('small'), sx = k === 'o' && x?.statut[id];
    if (sm) { const [e, t] = sx ? [null, G.cache ? '…' : STATUT[sx]] : chiffre(k, id, v); sm.className = e ? `c-${e}` : ''; sm.replaceChildren(...[e && ico(e), t].filter(Boolean)); }
    if (k !== 'o') return;
    const porte = n.parentElement; n.classList.toggle('repond', !!montre && sx === 'repond'); n.classList.toggle('muet', !!montre && (sx === 'rien' || sx === 'attend'));
    n.querySelector('.rang')?.remove(); if (sx) n.prepend(h('span', { class: 'rang' }, String(x.ordre.find((s) => s.id === id).rang || 1)));
    const b = porte.querySelector('.bascule'); if (!sx) b?.remove(); else if (!b) { if (id !== 'membre') porte.append(interrupteur(id, 'gb')); } else b.setAttribute('aria-checked', String(!E.hors.has(id)));
  });
};

/* une bille suit le chemin : la question part, le prix revient */
let course = 0;
const filer = (chemin, sens, ms, ray, couleur, moi) => new Promise((fin) => {
  if (!G?.billes || moi !== course) return fin(false);
  const p = sv('path', { d: chemin }), L = p.getTotalLength(), c = sv('circle', { r: ray, fill: couleur }), t0 = performance.now(); G.billes.append(c);
  const pas = (t) => {
    if (moi !== course) { c.remove(); return fin(false); }
    const u = Math.min(1, Math.max(0, (t - t0) / ms)), d = u < .5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2, q = p.getPointAtLength(L * (sens > 0 ? d : 1 - d));
    c.setAttribute('cx', q.x); c.setAttribute('cy', q.y);
    if (u < 1) requestAnimationFrame(pas); else { c.remove(); fin(true); }
  };
  requestAnimationFrame(pas);
});
const patienter = (ms) => new Promise((r) => setTimeout(r, ms));
const jouer = async () => {
  const moi = ++course; if (G) { G.billes?.replaceChildren(); G.cache = false; page.querySelector('.volet')?.classList.remove('cherche'); }
  if (!G || reduit.matches) return G && allumer();
  const x = essai(), frais = 620 - (performance.now() - G.ne);
  if (!x) { if (E.t || E.l || E.s || E.src || jeuVu()) { if (frais > 0) await patienter(frais); if (moi === course) vague(moi); } return; }
  const g = jeuVu(), fil = (n, src) => G.segs.find((s) => s.n === n && s.d.t === E.t && (n < 2 || s.d.l === E.l) && (n < 3 || s.d.s === E.s) && (n < 4 || s.d.src === src));
  G.cache = true; page.querySelector('.volet').classList.add('cherche'); allumer(); if (frais > 0) await patienter(frais);
  if (moi !== course) return; // le choix a changé pendant l'attente
  for (const n of [1, 2, 3]) if (!await filer(fil(n).chemin, 1, 240, 4, '#fff', moi)) return;
  for (const s of x.ordre) {
    if (!await filer(fil(4, s.id).chemin, 1, 360, 4, '#fff', moi)) return;
    const small = G.el.querySelector(`[data-n="o-${s.id}"] small`); if (small) small.textContent = STATUT[x.statut[s.id]];
    if (s === x.gagne) break;
    fil(4, s.id).el.classList.add('rien');
    if (!await filer(fil(4, s.id).chemin, -1, 260, 3, COUL.absent, moi)) return;
  }
  G.cache = false; page.querySelector('.volet').classList.remove('cherche'); allumer();
  if (!x.gagne) return;
  const c = COUL[x.gagne.etat];
  for (const f of [fil(4, x.gagne.id), fil(3), fil(2), fil(1)]) if (!await filer(f.chemin, -1, 230, 6, c, moi)) return;
  for (const n of [G.el.querySelector(`[data-n="j-${g}"]`), page.querySelector('.volet .resultat')]) { if (!n) continue; n.classList.remove('arrive'); void n.offsetWidth; n.classList.add('arrive'); }
};
const vague = async (moi) => {
  const vifs = G.segs.filter((s) => s.vif && s.etat !== 'absent'); if (vifs.length > 60) return;
  for (const n of E.envers ? [4, 3, 2, 1] : [1, 2, 3, 4]) { const l = vifs.filter((s) => s.n === n); if (l.length && !(await Promise.all(l.map((s) => filer(s.chemin, E.envers ? -1 : 1, 260, 3, s.etat === 'neutre' ? '#C4B5FD' : COUL[s.etat], moi)))).every(Boolean)) return; }
};

/* ---------- vue Schéma, téléphone : le parcours ---------- */
const lienV = (etat) => { const s = sv('svg', { viewBox: '0 0 14 14', class: 'lien-v', 'aria-hidden': 'true' }), g = sv('g', { class: 'fil' }); tracer(g, 'M7 0V14', etat, 2.6, '#17112A'); s.append(g); return s; };
let parcoursVu = '';
const vueParcours = () => {
  const cleP = `${E.envers}|${E.g}|${E.t}|${E.l}|${E.s}|${E.src}`, z = h('div', { class: `parcours${cleP !== parcoursVu ? ' anime' : ''}` }), j = !E.envers && E.g && jeuDe[E.g]; parcoursVu = cleP;
  if (j) {
    const c = E.t && E.l ? j[E.t][E.l] : null, vide = c?.etat === 'absent';
    const mieux = (t, l) => (l ? [l] : D.langues.map((x) => x.id)).map((x) => j[t][x]).map((x) => (x.etat === 'absent' ? x : x.liste)).reduce((a, b) => (ORDRE[b.etat] > ORDRE[a.etat] ? b : a));
    const pas = (cle, signe, nom, m, txt, f) => h('button', { type: 'button', class: `pas ui${nom ? '' : ' creux'}`, 'data-k': `ch-${cle}`, 'aria-haspopup': f ? null : 'listbox', on: f || (() => ouvrirBloc(cle)) }, signe || h('span', { class: 'rond' }, m && ico(m.etat)), h('span', { class: 'pn' }, nom || BLOCS.find((b) => b.cle === cle).titre), m && h('span', { class: `c-${m.etat}` }, txt || mot(m)));
    const ch = h('div', { class: 'chemin', style: `--jeu:${j.couleur}`, role: 'group', 'aria-label': 'Le chemin choisi' }, pas('g', disque(j), j.nom));
    const suite = (etat, x) => ch.append(lienV(etat), x);
    const mt = E.t && mieux(E.t, E.l), ml = c && (vide ? c : c.liste), ms = c && !vide && E.s && c[E.s];
    // le premier choix qui manque se montre en creux, les suivants attendent
    let reste = true; const etage = (cle, m, nom, signe, txt) => { if (!reste) return; suite(m ? m.etat : 'neutre', pas(cle, signe, nom, m, txt)); if (!m && !nom) reste = false; };
    etage('t', mt, E.t && typeDe[E.t].nom); etage('l', ml || null, E.l && langDe[E.l].nom);
    if (!vide) etage('s', ms || null, E.s && affDe[E.s].nom, null, ms && E.s !== 'liste' && valeur(ms));
    if (ms && reste) {
      const x = essai(), so = x ? x.gagne : ms.sources[0];
      if (so) { suite(so.etat, pas('src', null, x || parToi(ms) ? court(srcDe[so.id]) : enOrdre(ms.sources), { etat: so.etat }, null, () => choisirSource(so.id))); } else suite('absent', pas('src', null, 'Aucune source ne répond', { etat: 'absent' }, ' ', () => {}));
      ch.lastChild.classList.add('fin'); if (parToi(ms)) ch.lastChild.classList.add('toi');
    }
    z.append(ch);
  }
  if (!E.envers || E.src) z.append(h('section', { class: 'volet' }, voletCorps()));
  return h('div', { class: 'in' }, z);
};

/* ---------- toutes les sources ---------- */
const progres = () => $('#progres').replaceChildren(
  h('div', {}, h('h2', { class: 'h', id: 't-progres' }, D.progres.titre), h('p', {}, D.progres.texte), h('p', { class: 'gros' }, h('b', { class: 'h' }, D.progres.nombre), h('span', {}, D.progres.legende))),
  h('ol', {}, D.progres.etapes.map(([d, titre, texte]) => h('li', {}, h('time', { datetime: d, class: 'ui' }, jour(d)), h('b', { class: 'ui' }, titre), h('span', {}, texte)))));
const grille = () => $('#grille').replaceChildren(...D.sources.filter((s) => !s.horsListe).map((s) => {
  const jx = jeuxDeSource(s.id), pts = !s.horsSchema && h('span', { class: 'pts', 'aria-hidden': 'true' }, jx.slice(0, 8).map(disque), jx.length > 8 && h('span', { class: 'plus ui' }, `+${jx.length - 8}`)), titre = h('h3', { class: 'ui' }, s.nom);
  const corps = [s.nature && h('span', { class: 'nature ui' }, s.nature), h('p', {}, s.role), s.mention && h('p', { class: 'mention' }, s.mention),
    h('div', { class: 'bas' }, lienExt(s, 'Voir le site'), !s.horsSchema && h('button', { type: 'button', class: 'lien-src ui', 'aria-label': `Voir les jeux de ${court(s)}`, on: () => { Object.assign(E, { vue: 'schema', envers: false }); choisirSource(s.id); if (large.matches) $('.inter').scrollIntoView({ block: 'start' }); } }, 'Voir ses jeux'), !petit.matches && pts)];
  return petit.matches ? h('details', { class: 'fiche pli' }, h('summary', {}, titre, pts, chev()), h('div', { class: 'dedans' }, corps)) : h('article', { class: 'fiche' }, titre, corps);
}));

/* ---------- rendu ---------- */
const annoncer = () => {
  const g = jeuVu(), x = [g && jeuDe[g].nom, E.t && typeDe[E.t].nom, E.l && langDe[E.l].nom, E.vue === 'schema' && E.s && affDe[E.s].nom, E.src && court(srcDe[E.src])].filter(Boolean);
  let f = x.join(', ') || 'Tous les jeux';
  if (E.vue === 'schema' && g && E.t && E.l && E.s && !E.src) { const c = jeuDe[g][E.t][E.l], m = c.etat === 'absent' ? c : c[E.s]; f += ` : ${mot(m).toLowerCase()}. ${m.sources ? `Sources : ${enOrdre(m.sources)}.` : m.texte}`; }
  if (E.envers && E.src) f += `. Alimente ${jeuxDeSource(E.src).map((j) => j.nom).join(', ')}.`;
  $('#annonce').textContent = f;
};
let vueRendue = '', dernierChoix = '';
function rendre() {
  const k = document.activeElement?.dataset?.k, schema = E.vue === 'schema', sig = `${E.vue}|${large.matches}`;
  if (jeuVu()) E.m = jeuDe[jeuVu()].mode;
  $('.inter').dataset.vue = E.vue;
  document.querySelectorAll('.inter button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vue === E.vue)));
  if (schema && large.matches && vueRendue === sig && G?.el.isConnected && G.cle === cleDessin()) {
    allumer(); majLeg();
  } else {
    if (!schema) { G = null; page.replaceChildren(vueSimple()); }
    else if (large.matches) { page.replaceChildren(h('div', { class: 'in large' }, h('div', { class: 'leg' }, legende()), vueGraphe(), h('div', { class: 'txt' }))); dessiner(); }
    else { G = null; page.replaceChildren(h('div', { class: 'in leg' }, legende()), vueParcours(), h('div', { class: 'in txt' })); }
  }
  if (schema) { page.querySelector('.txt').replaceChildren(enTexte()); const v = page.querySelector('.scene .volet'); if (v) v.replaceChildren(...[filAriane(), voletCorps()].flat(9).filter(Boolean)); }
  if (vueRendue !== sig) vueRendue = sig;
  // le schéma se joue quand le choix change, pas à chaque clic dans le volet
  const choix = [E.vue, jeuVu(), E.t, E.l, E.s, E.src, E.f].join('|');
  if (schema && large.matches && choix !== dernierChoix && !E.f) jouer();
  if (choix !== dernierChoix && E.f && G) { course++; G.cache = false; G.billes?.replaceChildren(); page.querySelector('.volet')?.classList.remove('cherche'); allumer(); }
  dernierChoix = choix;
  if (k && document.activeElement?.dataset?.k !== k) page.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
  annoncer();
}

document.querySelectorAll('.inter button').forEach((b) => b.addEventListener('click', () => choisirVue(b.dataset.vue)));
large.addEventListener('change', () => { if (D) { E.bloc = null; rendre(); } });
petit.addEventListener('change', () => { if (D) { grille(); rendre(); } });
let attente; addEventListener('resize', () => { cancelAnimationFrame(attente); attente = requestAnimationFrame(dessiner); });

fetch('/sources/sources.json?v=2026-12-26h').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => {
  D = d; const idx = (l) => Object.fromEntries(l.map((x) => [x.id, x]));
  jeuDe = idx(D.jeux); srcDe = idx(D.sources); typeDe = idx(D.types); langDe = idx(D.langues); affDe = idx(D.affichages); etatDe = idx(D.etats);
  ROUTES = D.jeux.flatMap((j) => D.types.flatMap((t) => D.langues.flatMap((l) => {
    const c = j[t.id][l.id], b = { j: j.id, t: t.id, l: l.id };
    return c.etat === 'absent' ? [{ ...b, abs: true, eL: 'absent' }] : D.affichages.flatMap((a) => c[a.id].sources.map((s) => ({ ...b, s: a.id, src: s.id, etat: s.etat, eS: c[a.id].etat, eL: c.liste.etat, apport: s.apport })));
  })));
  progres(); grille(); $('#sources').hidden = false; rendre();
  document.fonts?.ready.then(dessiner);
}).catch((e) => { console.error(e); page.replaceChildren(h('p', { class: 'in erreur' }, 'Les données ne se chargent pas. Recharge la page.')); });
}
