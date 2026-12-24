// « L'offre Pass » de l'onglet Revenus : ce que deviennent les fenêtres qui
// proposent le Pass, par endroit (serveur : GET /admin/pass-stats, lib/passStats.js).
//
// DES ÉVÉNEMENTS, PAS DES PERSONNES : aucune ligne ne porte de membre, donc
// quelqu'un qui revoit trois fois la même fenêtre compte trois fois. La carte
// le dit elle-même.
import { call } from './api.js';
import { el } from './chrome.js';
import { int } from './revenue.js?v=2026-10-26a';

const WINDOWS = [7, 30, 90];
// Les raisons de l'appli (serveur, lib/telemetry.js, PASS_REASONS).
const PLACES = {
  games_cap: 'Limite de jeux',
  analyses_cap: 'Plus d’analyses',
  alert_slots_cap: 'Limite d’alertes',
  wishlist_cap: 'Wishlist pleine',
  open_exchanges_cap: 'Limite d’échanges ouverts',
  history_depth: 'Historique des prix',
  export: 'Export de la collection',
  shop: 'Boutique de l’appli',
  profile: 'Profil',
  topbar: 'Barre du haut',
  upgrade: 'Passage à l’année'
};

const po = { status: 'idle', days: 30, data: null, error: null, seq: 0 };

async function load(rerender) {
  const seq = ++po.seq;
  if (!po.data) po.status = 'loading';
  po.error = null;
  try {
    const data = await call('/admin/pass-stats?days=' + po.days);
    if (seq !== po.seq) return;
    po.data = data;
    po.status = 'ready';
  } catch (e) {
    if (seq !== po.seq) return;
    // 404 : un serveur plus ancien que la console. Rien à montrer.
    po.status = e.status === 404 ? 'absent' : 'error';
    po.error = e.message;
  }
  rerender();
}

const share = (part, whole) => (whole ? String(Math.round((part / whole) * 1000) / 10).replace('.', ',') + ' %' : '—');

export function passOfferCard({ rerender }) {
  if (po.status === 'idle') { po.status = 'loading'; load(rerender); }
  if (po.status === 'absent') return null;
  const head = el('div', { class: 'rv-card-head' },
    el('div', {},
      el('h3', { class: 'bz-h3', text: 'L’offre Pass' }),
      el('p', { class: 'bz-tiny', style: { margin: '2px 0 0' }, text: 'Fenêtres affichées, pas des personnes' })),
    el('div', { class: 'bz-tabs', style: { flex: 'none' }, role: 'tablist', 'aria-label': 'Période de l’offre Pass' }, WINDOWS.map((n) => el('button', {
      class: 'bz-tab', type: 'button', role: 'tab', 'aria-selected': String(po.days === n),
      onclick: () => { if (po.days === n) return; po.days = n; load(rerender); rerender(); }
    }, n + ' j'))));
  const card = (...kids) => el('section', { class: 'bz-card rv-card', style: { marginTop: '14px' } }, head, ...kids);

  if (po.status === 'loading') return card(el('div', { class: 'bz-skeleton', style: { height: '62px', marginTop: '10px' } }));
  if (po.status === 'error') {
    return card(el('div', { class: 'bz-msg is-err', role: 'alert' },
      el('span', { text: 'Offre Pass indisponible : ' + po.error + ' ' }),
      el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Réessayer', onclick: () => load(rerender) })));
  }
  const { totals = {}, reasons = [] } = po.data || {};
  if (!reasons.length) return card(el('p', { class: 'bz-small bz-muted', style: { margin: '10px 0 0' }, text: 'Aucune fenêtre affichée sur la période.' }));

  const row = (label, c, strong) => el('tr', {},
    el('td', {}, strong ? el('b', { text: label }) : label),
    el('td', { text: int(c.shown) }),
    el('td', { text: int(c.dismissed) }),
    el('td', { text: int(c.checkout) }),
    el('td', { text: int(c.purchased) }),
    el('td', { text: share(c.checkout, c.shown) }));
  return card(el('div', { class: 'bz-table-wrap', style: { marginTop: '10px' } },
    el('table', { class: 'bz-table rv-table' },
      el('thead', {}, el('tr', {}, ['Où', 'Affichée', 'Fermée', 'Paiement commencé', 'Payée', 'Vers le paiement'].map((t) => el('th', { text: t })))),
      el('tbody', {},
        reasons.map((r) => row(PLACES[r.reason] || 'Autre', r)),
        row('Total', totals, true)))));
}
