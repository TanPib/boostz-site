// LA PAGE PARTENAIRES (16/12/2026). Une carte de France en trois niveaux :
// les régions avec le nombre de boutiques partenaires, une région par
// départements, un département avec une épingle par boutique. La recherche
// porte sur toute la France, et toucher une boutique zoome la carte dessus.
// TanPib le voulait ainsi pour le jour où il y aura des dizaines de boutiques :
// un point par boutique sur la France entière ne se lirait plus.
//
// Les boutiques viennent du serveur (GET /site/partners, routes/sitePartners.js
// de boostz-mobile) : une boutique qui devient partenaire dans la console
// paraît ici sans retoucher le site. Les contours viennent de
// assets/partenaires/france.json, tirés de france-geojson (Grégoire David,
// licence ouverte), projetés une fois pour toutes (voir P ci-dessous).
//
// Aucun texte venu du serveur n'entre en HTML : noms et villes passent par
// textContent, et un lien n'est posé que s'il commence par http(s).
import { API } from './api.js';

// Les logos, lus sur le site de chaque boutique le 16/12/2026 et rangés dans
// assets/partenaires/. Une boutique sans logo garde l'épingle. Clé : l'id de
// la boutique (TcgVenue.id), stable, contrairement à son nom.
const LOGOS = {
  cmxgeondgtbewm52hwc3al3jj: 'le-crescendo',
  cmxgeo3m0tberm52hjxlhvqw7: 'givet-jouer',
  cmwoukop3h5k4mf2gbe6d385w: 'cardaccess',
  cmwl2f2s8002amf2gvh65kfxd: 'generation-jeux-royan',
  cmxgdtnq6ta6om52h9wg8j8h9: 'japan-world'
};

// La projection des contours : longitude × cos(46,3°) pour que la France ne
// soit pas écrasée, 1 000 unités de large entre 5,15° O et 9,6° E.
const K = Math.cos((46.3 * Math.PI) / 180);
const MINX = -5.15, MAXX = 9.6, MAXY = 51.15;
const SX = 1000 / ((MAXX - MINX) * K);
const P = (lng, lat) => [(lng - MINX) * K * SX, (MAXY - lat) * SX];

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const depuis = (ym) => {
  const m = /^(\d{4})-(\d{2})$/.exec(ym || '');
  return m ? MOIS[Number(m[2]) - 1] + ' ' + m[1] : null;
};
const lien = (u) => (typeof u === 'string' && /^https?:\/\//i.test(u) ? u : null);
const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const pluriel = (n, un, plusieurs) => (n > 1 ? plusieurs : un);
const NS = 'http://www.w3.org/2000/svg';
const $ = (id) => document.getElementById(id);

async function charger() {
  const [geo, res] = await Promise.all([
    fetch('/assets/partenaires/france.json').then((r) => r.json()),
    fetch(API + '/site/partners').then((r) => {
      if (!r.ok) throw new Error('réponse ' + r.status);
      return r.json();
    })
  ]);
  if (!Array.isArray(res.venues)) throw new Error('réponse illisible');
  return { geo, venues: res.venues };
}

function demarrer({ geo, venues }) {
  const svg = $('ptSvg');
  const depOf = Object.fromEntries(geo.deps.map((d) => [d.code, d]));
  const regOf = Object.fromEntries(geo.regions.map((r) => [r.code, r]));
  // Une boutique hors de la métropole (ou sans département lisible) reste
  // dans la liste et la recherche, sans place sur la carte.
  const shops = venues
    .filter((v) => v && typeof v.name === 'string')
    .map((v, i) => {
      const dep = depOf[v.department] || null;
      const pos = Number.isFinite(v.lat) && Number.isFinite(v.lng) ? P(v.lng, v.lat) : dep ? dep.c : null;
      return {
        i, id: v.id, name: v.name, city: v.city || '', dep: dep ? dep.code : null, reg: dep ? dep.reg : null,
        x: pos ? pos[0] : 0, y: pos ? pos[1] : 0, since: depuis(v.partner_since), site: lien(v.website),
        lat: v.lat, lng: v.lng, logo: LOGOS[v.id] || null
      };
    });

  // Les chiffres du haut : boutiques et régions, comptés sur ce qui est servi.
  const nRegs = new Set(shops.map((s) => s.reg).filter(Boolean)).size;
  if (shops.length) {
    $('ptNShops').textContent = shops.length;
    $('ptNShopsL').textContent = pluriel(shops.length, 'boutique', 'boutiques');
    $('ptNRegs').textContent = nRegs;
    $('ptNRegsL').textContent = pluriel(nRegs, 'région', 'régions');
    $('ptNRegs').parentElement.hidden = nRegs === 0;
    $('ptFigs').hidden = false;
  } else {
    $('ptFigs').remove();
  }

  const st = { reg: null, dep: null, sel: null, q: '' };
  const FULL = [-30, -30, 1060, 1030];
  let vb = FULL.slice(), anim = null;
  const el = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const count = (pred) => shops.filter(pred).length;
  // Le cadre d'une forme, élargi de `pad` et ramené aux proportions du dessin.
  const box = (bb, pad) => {
    const w = bb[2] - bb[0], h = bb[3] - bb[1], m = Math.max(w, h) * pad;
    let x = bb[0] - m, y = bb[1] - m, W = w + 2 * m, H = h + 2 * m;
    const r = 1060 / 1030;
    if (W / H > r) { const nh = W / r; y -= (nh - H) / 2; H = nh; } else { const nw = H * r; x -= (nw - W) / 2; W = nw; }
    return [x, y, W, H];
  };
  const calme = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function zoom(to) {
    cancelAnimationFrame(anim);
    if (calme) { vb = to.slice(); svg.setAttribute('viewBox', vb.join(' ')); drawMarks(); return; }
    const from = vb.slice(), t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 550), e = 1 - Math.pow(1 - k, 3);
      vb = from.map((v, i) => v + (to[i] - v) * e);
      svg.setAttribute('viewBox', vb.join(' '));
      drawMarks();
      if (k < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }

  geo.regions.forEach((r) => {
    el('path', { d: r.d, transform: 'translate(10 10)', fill: '#05040A' }, $('ptShadow'));
    const p = el('path', { d: r.d, class: 'pt-reg' + (count((s) => s.reg === r.code) ? ' has' : ''), 'data-reg': r.code }, $('ptRegions'));
    el('title', {}, p).textContent = r.nom;
    p.addEventListener('click', () => go(r.code));
  });

  function drawDeps() {
    const g = $('ptDeps');
    g.replaceChildren();
    if (!st.reg) return;
    geo.deps.filter((d) => d.reg === st.reg).forEach((d) => {
      const cls = 'pt-dep' + (count((s) => s.dep === d.code) ? ' has' : '') + (st.dep && st.dep !== d.code ? ' is-dim' : '') + (st.dep === d.code ? ' is-open' : '');
      const p = el('path', { d: d.d, class: cls }, g);
      el('title', {}, p).textContent = d.nom + ' (' + d.code + ')';
      p.addEventListener('click', () => go(st.reg, d.code));
      el('path', { d: d.d, class: 'pt-shape-dots' }, g);
    });
  }

  // Pastilles et épingles : redessinées à chaque image du zoom, pour garder
  // la même taille à l'écran quel que soit le niveau.
  function drawMarks() {
    const k = vb[2] / 1060, B = $('ptBadges'), Pn = $('ptPins');
    B.replaceChildren(); Pn.replaceChildren();
    const sw = 3 * k;
    document.querySelectorAll('.pt-reg,.pt-dep').forEach((p) => p.setAttribute('stroke-width', (p.classList.contains('pt-dep') ? 2 : 3) * k));
    const badge = (c, n, onClick) => {
      const g = el('g', { class: 'pt-badge', transform: `translate(${c[0]} ${c[1]})` }, B);
      el('circle', { r: 20 * k, 'stroke-width': sw }, g);
      el('text', { y: 7 * k, 'text-anchor': 'middle', 'font-size': 20 * k }, g).textContent = n;
      g.addEventListener('click', onClick);
    };
    if (!st.reg) geo.regions.forEach((r) => { const n = count((s) => s.reg === r.code); if (n) badge(r.c, n, () => go(r.code)); });
    else if (!st.dep) geo.deps.filter((d) => d.reg === st.reg).forEach((d) => { const n = count((s) => s.dep === d.code); if (n) badge(d.c, n, () => go(st.reg, d.code)); });
    else shops.filter((s) => s.dep === st.dep).forEach((s) => {
      const g = el('g', { class: 'pt-pin' + (st.sel === s.i ? ' is-on' : ''), transform: `translate(${s.x} ${s.y}) scale(${k})` }, Pn);
      el('path', { d: 'M0 0 C-12 -16 -19 -26 -19 -38 a19 19 0 0 1 38 0 C19 -26 12 -16 0 0Z', class: 'pt-drop', 'stroke-width': 4 }, g);
      el('circle', { cx: 0, cy: -38, r: 7, fill: '#0B0812' }, g);
      el('title', {}, g).textContent = s.name;
      if (st.sel === s.i) {
        const l = el('g', { class: 'pt-label', transform: 'translate(0 -76)' }, g);
        const w = s.name.length * 10 + 30;
        el('rect', { x: -w / 2, y: -18, width: w, height: 34, rx: 11, 'stroke-width': 3 }, l);
        el('text', { y: 5, 'text-anchor': 'middle', 'font-size': 17 }, l).textContent = s.name;
      }
      g.addEventListener('click', () => pick(s.i));
    });
  }

  function go(reg, dep = null, sel = null) {
    st.reg = reg; st.dep = dep; st.sel = sel;
    document.querySelectorAll('.pt-reg').forEach((p) => {
      const c = p.dataset.reg;
      p.classList.toggle('is-dim', !!reg && c !== reg);
      p.classList.toggle('is-open', c === reg);
    });
    drawDeps();
    zoom(dep ? box(depOf[dep].bb, 0.35) : reg ? box(regOf[reg].bb, 0.08) : FULL);
    render();
  }
  function pick(i) {
    const s = shops[i];
    if (s.dep) go(s.reg, s.dep, i);
    else { st.sel = i; render(); }
  }

  function render() {
    const crumbs = $('ptCrumbs');
    crumbs.replaceChildren();
    const btn = (t, f) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = f; crumbs.appendChild(b); };
    const sep = () => crumbs.appendChild(document.createTextNode('›'));
    const cur = (t) => { const b = document.createElement('b'); b.textContent = t; crumbs.appendChild(b); };
    if (!st.reg) cur('France');
    else {
      btn('France', () => go(null)); sep();
      if (!st.dep) cur(regOf[st.reg].nom);
      else { btn(regOf[st.reg].nom, () => go(st.reg)); sep(); cur(depOf[st.dep].nom + ' (' + st.dep + ')'); }
    }
    $('ptHint').textContent = !st.reg ? 'Touche une région' : !st.dep ? 'Touche un département' : 'Touche une épingle';

    const q = norm(st.q.trim());
    const texte = (s) => norm([s.name, s.city, s.dep, s.dep && depOf[s.dep].nom, s.reg && regOf[s.reg].nom].join(' '));
    const list = q ? shops.filter((s) => texte(s).includes(q))
      : shops.filter((s) => (!st.dep || s.dep === st.dep) && (!st.reg || s.reg === st.reg));
    const where = q ? 'pour « ' + st.q.trim() + ' »' : st.dep ? 'en ' + depOf[st.dep].nom : st.reg ? 'en ' + regOf[st.reg].nom : 'en France';
    $('ptScope').textContent = list.length + ' ' + pluriel(list.length, 'boutique partenaire', 'boutiques partenaires') + ' ' + where;

    const ol = $('ptList');
    ol.replaceChildren();
    if (!list.length) {
      const li = document.createElement('li');
      li.className = 'pt-empty';
      li.append('Pas encore de boutique partenaire ici. Tu en connais une ? ');
      const a = document.createElement('a'); a.href = '/conditions-boutiques.html'; a.textContent = 'Elle peut nous rejoindre';
      li.append(a, '.');
      ol.appendChild(li);
      return;
    }
    list.forEach((s) => {
      const li = document.createElement('li');
      li.className = 'pt-item' + (st.sel === s.i ? ' is-on' : '');
      const ico = document.createElement('span');
      if (s.logo) {
        ico.className = 'pt-ico is-logo';
        const img = document.createElement('img');
        img.src = '/assets/partenaires/' + s.logo + '.png'; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
        ico.appendChild(img);
      } else {
        ico.className = 'pt-ico';
        ico.innerHTML = '<svg width="12" height="14" viewBox="0 0 24 28" aria-hidden="true"><path d="M12 28C5 19 0 14 0 10a12 12 0 0 1 24 0c0 4-5 9-12 18z" fill="#0B0812"/></svg>';
      }
      const div = document.createElement('div');
      const b = document.createElement('b'); b.textContent = s.name;
      const where = document.createElement('span');
      where.textContent = [s.city, s.dep ? depOf[s.dep].nom + ' (' + s.dep + ')' : null, s.since ? 'depuis ' + s.since : null].filter(Boolean).join(' · ');
      const links = document.createElement('span'); links.className = 'pt-links';
      if (s.site) { const a = document.createElement('a'); a.href = s.site; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Site ↗'; links.appendChild(a); }
      if (Number.isFinite(s.lat) && Number.isFinite(s.lng)) {
        const a = document.createElement('a'); a.className = 'is-muted'; a.target = '_blank'; a.rel = 'noopener';
        a.href = 'https://www.google.com/maps/dir/?api=1&destination=' + s.lat + ',' + s.lng;
        a.textContent = 'Itinéraire ↗'; links.appendChild(a);
      }
      div.append(b, where, links);
      li.append(ico, div);
      li.addEventListener('click', (e) => { if (e.target.tagName !== 'A') pick(s.i); });
      ol.appendChild(li);
    });
  }

  $('ptQ').addEventListener('input', (e) => { st.q = e.target.value; render(); });
  go(null);
}

// Serveur injoignable : la carte reste vide plutôt que fausse, et la liste
// dit pourquoi. Le reste de la page (services, devenir partenaire) ne dépend
// pas du serveur.
charger().then(demarrer).catch((e) => {
  console.warn("Partenaires :", e);
  if ($('ptFigs')?.hidden) $('ptFigs').remove();
  $('ptScope').textContent = 'La liste des boutiques ne se charge pas pour le moment. Réessaie dans quelques minutes.';
  $('ptHint').hidden = true;
});
