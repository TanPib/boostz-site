// La vue « Scans » de la console (23/12/2026) : ce que la reconnaissance des
// cartes a conclu chez les membres, et si la carte qu'elle annonçait est bien
// celle qu'ils ont gardée. Avant elle, rien ne disait combien de fois le scan
// tombe juste : ses seuils avaient été réglés sur un banc de seize photos.
//
// Tout vient de GET /admin/scan-stats?days (server/src/routes/events.js,
// lib/scanStats.js), alimenté par deux événements que l'application envoie
// (mobile/src/lib/bilanDuScan.js). Ils ne désignent rien ni personne : ni
// photo, ni carte, ni compte, seulement des compteurs.
//
// Une route absente (404) = serveur plus ancien que la console : la vue le dit.
// Tout texte passe par textContent (el()).
import { call } from './api.js';
import { el } from './chrome.js';

const RANGES = [
  { days: 7, label: '7 jours' },
  { days: 30, label: '30 jours' },
  { days: 90, label: '3 mois' }
];

// Une répartition neutre prend la couleur des visites de l'onglet Audience.
// La carte gardée, elle, se lit en trois états : juste, mauvaise langue, autre.
const NEUTRE = '#9085e9';
const JUSTE = 'var(--fill-success)';
const LANGUE = 'var(--amber)';
const AUTRE = 'var(--text-danger)';

// Les quatre façons de scanner, avec les mots de l'application.
const MODES = {
  carte: { titre: 'Carte seule', unite: 'lecture', lot: false },
  gradee: { titre: 'Carte gradée', unite: 'lecture', lot: false },
  rafale: { titre: 'Plusieurs cartes', unite: 'lot validé', cases: 'Photos lues', lot: true },
  page: { titre: 'Classeur', unite: 'page validée', cases: 'Poches lues', lot: true }
};

const LECTURES = [
  ['certaine', 'Une carte annoncée'],
  ['candidates', 'Plusieurs cartes proposées'],
  ['a-chercher', 'Un nom lu, carte à chercher'],
  ['aucune', 'Rien de lu']
];
const CANAUX = [
  ['texte', 'Le texte lu sur la carte'],
  ['vecteur', 'L’image, par ressemblance'],
  ['empreinte', 'L’image, par empreinte'],
  ['ia', 'Claude']
];
const ETIQUETTES = [
  ['code', 'Le code imprimé (QR, code-barres)'],
  ['texte', 'L’étiquette lue par le téléphone'],
  ['ia', 'L’étiquette lue par Claude'],
  ['aucune', 'Étiquette non lue']
];

const st = { days: 30, status: 'idle', data: null, error: null, seq: 0 };
const int = (n) => new Intl.NumberFormat('fr-FR').format(Number(n) || 0);
const part = (n, total) => (total > 0 ? Math.round((n / total) * 100) + ' %' : '—');
const pluriel = (n, mot) => int(n) + ' ' + mot.replace(/(\S+)/g, (m) => (n > 1 ? m + 's' : m));

async function load(rerender) {
  const seq = ++st.seq;
  st.status = st.data ? 'refreshing' : 'loading';
  rerender();
  try {
    const data = await call(`/admin/scan-stats?days=${st.days}`);
    if (seq !== st.seq) return;
    st.data = data;
    st.status = 'ready';
    st.error = null;
  } catch (e) {
    if (seq !== st.seq) return;
    st.status = e.status === 404 ? 'absent' : 'error';
    st.error = e.message;
  }
  rerender();
}

function filters(rerender) {
  const tab = (active, label, onclick) => el('button', { class: 'bz-tab', type: 'button', role: 'tab', 'aria-selected': String(active), onclick }, label);
  return el('div', { class: 'rv-filters' },
    el('div', { class: 'bz-tabs', role: 'tablist', 'aria-label': 'Période' },
      RANGES.map((r) => tab(st.days === r.days, r.label, () => { st.days = r.days; load(rerender); }))),
    el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Actualiser', onclick: () => load(rerender) }));
}

function kpi(label, value, note) {
  return el('div', { class: 'bz-card is-tight adm-kpi' },
    el('span', { class: 'bz-eyebrow', text: label }),
    el('div', { class: 'adm-kpi-value', text: value }),
    note ? el('span', { class: 'adm-kpi-sub', text: note }) : null);
}

// Une répartition en barres : `lignes` = [libellé, nombre, couleur]. La part
// se lit sur le total des lignes, la barre sur la plus longue.
function repartition(titre, lignes) {
  const total = lignes.reduce((n, [, v]) => n + v, 0);
  const top = Math.max(1, ...lignes.map(([, v]) => v));
  return el('div', { class: 'sc-bloc' },
    el('h4', { class: 'bz-eyebrow', text: titre }),
    total
      ? el('ul', { class: 'au-bars' }, lignes.map(([label, v, couleur]) => el('li', { class: 'au-bar' },
        el('span', { class: 'au-bar-label', text: label }),
        el('span', { class: 'au-bar-track', 'aria-hidden': 'true' },
          v ? el('span', { class: 'au-bar-fill', style: { width: Math.max(2, (v / top) * 100) + '%', background: couleur || NEUTRE } }) : null),
        el('span', { class: 'au-bar-value' }, el('strong', { text: int(v) }), el('span', { text: ' · ' + part(v, total) })))))
      : el('p', { class: 'bz-tiny', text: 'Rien sur cette période.' }));
}

const origine = (m) => {
  const { camera = 0, galerie = 0 } = m.by_source || {};
  return camera + galerie ? 'Appareil photo ' + int(camera) + ' · Galerie ' + int(galerie) : null;
};

// Une carte seule ou une carte gradée : ce que la lecture a conclu, d'où est
// venue la carte, et ce que le membre a gardé.
function carteDuMode(m, mode) {
  const attente = Number.isFinite(m.median_seconds) ? ' · attente médiane ' + new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(m.median_seconds) + ' s' : '';
  return el('section', { class: 'bz-card rv-card sc-card' },
    el('div', { class: 'rv-card-head' }, el('div', {},
      el('h3', { class: 'bz-h3', text: mode.titre }),
      el('p', { class: 'bz-tiny', text: pluriel(m.reads, mode.unite) + attente }))),
    repartition('Ce que la lecture a conclu', LECTURES.map(([k, label]) => [label, m.by_reading?.[k] || 0])),
    repartition('Ce qui a trouvé la carte', CANAUX.map(([k, label]) => [label, m.by_channel?.[k] || 0])),
    repartition('Ce que le membre a gardé', [
      ['La carte annoncée', m.saved_as_announced || 0, JUSTE],
      ['Dans une autre langue', m.saved_other_language || 0, LANGUE],
      ['Une autre carte', m.saved_other || 0, AUTRE]
    ]),
    mode === MODES.gradee ? repartition('D’où viennent la note et le certificat', ETIQUETTES.map(([k, label]) => [label, m.by_label?.[k] || 0])) : null,
    origine(m) ? el('p', { class: 'bz-tiny', text: origine(m) }) : null);
}

// Une rafale ou une page de classeur : un événement par lot validé, avec des
// comptes de cartes.
function carteDuLot(m, mode) {
  const ligne = (dt, dd) => [el('dt', { text: dt }), el('dd', { text: dd })];
  return el('section', { class: 'bz-card rv-card sc-card' },
    el('div', { class: 'rv-card-head' }, el('div', {},
      el('h3', { class: 'bz-h3', text: mode.titre }),
      el('p', { class: 'bz-tiny', text: pluriel(m.saved, mode.unite) }))),
    m.saved
      ? el('dl', { class: 'crash-meta' },
        ligne(mode.cases, int(m.cells)),
        ligne('Reconnues sans aide', int(m.recognised) + ' · ' + part(m.recognised, m.cells)),
        ligne('Ajoutées à la collection', int(m.added)),
        ligne('Corrigées à la main', int(m.corrected) + ' · ' + part(m.corrected, m.added)))
      : el('p', { class: 'bz-tiny', text: 'Rien sur cette période.' }),
    origine(m) ? el('p', { class: 'bz-tiny', text: origine(m) }) : null);
}

export function renderScans({ phone, rerender }) {
  if (st.status === 'idle') {
    // Chargée à la première ouverture de l'onglet, comme l'audience.
    queueMicrotask(() => load(rerender));
  }
  const wrap = el('div', { style: { marginTop: phone ? '4px' : '18px' } });
  wrap.append(filters(rerender));
  if (st.status === 'idle' || st.status === 'loading') {
    wrap.append(el('p', { class: 'bz-tiny', style: { marginTop: '16px' }, text: 'Chargement des scans…' }));
    return wrap;
  }
  if (st.status === 'absent') {
    wrap.append(el('div', { class: 'bz-msg is-info', style: { marginTop: '16px' }, text: 'Les compteurs de scan arrivent avec la prochaine mise à jour du serveur.' }));
    return wrap;
  }
  if (st.status === 'error' && !st.data) {
    wrap.append(el('div', { class: 'bz-msg is-err', role: 'alert', style: { marginTop: '16px' }, text: st.error || 'Impossible de charger les scans.' }));
    return wrap;
  }
  const d = st.data;
  const parMode = Object.fromEntries((d.modes || []).map((m) => [m.mode, m]));
  const seules = ['carte', 'gradee'].map((k) => parMode[k]).filter(Boolean);
  const somme = (cle) => seules.reduce((n, m) => n + (m[cle] || 0), 0);
  const lectures = somme('reads');
  const annoncees = seules.reduce((n, m) => n + (m.by_reading?.certaine || 0), 0);
  const gardees = somme('saved');
  const cartes = Object.entries(MODES).filter(([cle]) => parMode[cle]).map(([cle, mode]) => [parMode[cle], mode]);
  const rien = !lectures && !gardees && !['rafale', 'page'].some((k) => parMode[k]?.saved);
  wrap.append(el('div', { class: 'rv-body' + (st.status === 'refreshing' ? ' is-refreshing' : '') },
    el('div', { class: 'bz-grid adm-kpis au-kpis', style: { marginTop: '14px' } },
      kpi('Lectures', int(lectures), 'carte seule ou gradée'),
      kpi('Carte annoncée', part(annoncees, lectures), 'des lectures'),
      kpi('Annonce gardée', part(somme('saved_as_announced'), gardees), gardees ? 'de ' + pluriel(gardees, 'carte gardée') : null),
      kpi('Mauvaise langue', part(somme('saved_other_language'), gardees), gardees ? 'des cartes gardées' : null)),
    rien ? el('div', { class: 'bz-msg is-note', style: { marginTop: '12px' }, text: 'Aucun scan compté sur cette période.' }) : null,
    // Les deux cartes des lots sont courtes : empilées dans la troisième
    // colonne, au lieu d'en étirer une et de renvoyer l'autre à la ligne.
    el('div', { class: 'rv-grid au-split' },
      cartes.filter(([, mode]) => !mode.lot).map(([m, mode]) => carteDuMode(m, mode)),
      el('div', { class: 'sc-pile' }, cartes.filter(([, mode]) => mode.lot).map(([m, mode]) => carteDuLot(m, mode)))),
    d.truncated ? el('div', { class: 'bz-msg is-note', style: { marginTop: '12px' }, text: 'Période trop chargée : seuls les 50 000 événements les plus récents sont comptés.' }) : null,
    el('p', { class: 'bz-tiny', style: { marginTop: '10px' }, text: 'Compteurs anonymes : ni photo, ni carte, ni compte. « Gardé » compare la carte enregistrée à celle que le scan annonçait ; une carte ajoutée sans scan ne compte pas. Conservés 13 mois.' })));
  if (st.status === 'error') wrap.append(el('div', { class: 'bz-msg is-err', role: 'alert', style: { marginTop: '12px' }, text: st.error }));
  return wrap;
}
