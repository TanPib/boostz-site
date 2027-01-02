// La console d'administration de boostz.fr.
//
// Elle ne décide de rien. Chaque bouton appelle une route /admin/* et le serveur
// accepte ou refuse selon le rôle et le rang du compte connecté ; les actions
// grisées ne font qu'annoncer un refus certain, avec sa raison. Tout
// texte venu de l'API (pseudos, messages, signalements) passe par textContent.
import { session, refreshMe, call, isAdmin } from './api.js';
import { el, clear, put, renderTop, gate, dateShort, dateTime, dateTimeShort, roleLabel, rolePillClass, initialOf, thumbs, togglePopover, closePopover } from './chrome.js';
import { renderRevenue, passSummary, hasPassData } from './revenue.js?v=2026-10-26a';
import { passOfferCard } from './pass-offer.js?v=2026-12-24f';
import { loadData, renderData, dataRedCount } from './data.js?v=2026-10-19g';
import { renderBeta, onPlatform, platformText, profileText, platformFilter, platformCounts, testPill } from './beta.js?v=2026-11-15a';
import { loadTodo, renderTodo, todoMineCount } from './todo.js?v=2026-10-19g';
import { loadSources, renderSources, sourcesCutCount } from './sources.js';
import { loadVenues, renderVenues, venuesPendingCount, selectVenueRequest, selectDirectoryVenue } from './venues.js?v=2026-12-25b';
import { renderAudience } from './audience.js?v=2026-10-19g';
import { renderCrashes } from './plantages.js?v=2026-10-19j';
import { renderScans } from './scans.js?v=2026-12-23a';
import { renderHome } from './home.js?v=2026-10-19g';
import { renderBilling } from './billing.js?v=2026-10-19g';
import { renderStudio } from './studio.js?v=2026-10-19g';
import { renderProspection } from './prospection.js?v=2026-12-31a';
import { renderAnnouncements } from './annonces.js?v=2026-12-10b';
import { renderPostPub } from './post-pub.js?v=2027-01-02b';

const REASONS = {
  fraud: 'Arnaque ou tentative de fraude',
  counterfeit: 'Carte ou produit contrefait',
  item_not_as_described: 'Objet non conforme à l’annonce',
  no_show: 'Absence au rendez-vous',
  off_platform_payment: 'Demande d’argent ou de paiement',
  unsafe_meetup: 'Comportement dangereux au rendez-vous',
  harassment: 'Harcèlement ou intimidation',
  hate_speech: 'Propos haineux ou discriminatoires',
  inappropriate_content: 'Contenu choquant ou inapproprié',
  impersonation: 'Usurpation d’identité ou faux profil',
  underage: 'Compte semblant appartenir à un mineur',
  spam: 'Spam ou publicité',
  other: 'Autre'
};
const CONTEXTS = {
  forum_thread: 'Fil de forum',
  forum_message: 'Message de forum',
  place_review: 'Avis sur un lieu',
  place_message: 'Message sur un lieu',
  news_comment: 'Commentaire d’actualité',
  venue_review_reply: 'Réponse d’une boutique à un avis',
  venue_event: 'Événement d’une boutique',
  venue_description: 'Présentation d’une boutique',
  venue_pinned: 'Message épinglé d’une boutique',
  // Revue juridique du 04/10/2026, lot 4 : la note laissée après un échange
  // devient signalable, et un litige d'échange garde son échange.
  exchange_review: 'Note après un échange',
  exchange: 'Litige d’échange'
};
const REPORT_STATUS = {
  OPEN: ['Ouvert', 'bz-pill is-red'],
  INVESTIGATING: ['En cours', 'bz-pill is-violet'],
  RESOLVED: ['Traité', 'bz-pill is-green'],
  DISMISSED: ['Classé sans suite', 'bz-pill is-grey']
};
// L'analyse automatique des demandes (agent du support). L'API rend les clés
// brutes ; les libellés sont ceux de la console.
const AGENT_VERDICTS = {
  solution: ['Solution proposée', 'bz-pill is-violet'],
  ticket: ['Transmise par l’agent', 'bz-pill is-grey'],
  indisponible: ['Agent indisponible', 'bz-pill is-red']
};
const AGENT_REASONS = {
  desactive: 'Agent coupé',
  sans_cle: 'Clé Anthropic absente',
  limite_membre: 'Limite du membre atteinte (5 / 24 h)',
  plafond_global: 'Plafond global atteint (200 / 24 h)',
  delai: 'Délai dépassé',
  quota: 'Anthropic surchargé ou à court de crédit',
  erreur: 'Erreur serveur',
  reponse_invalide: 'Réponse du modèle illisible',
  sans_accord: 'Le membre a refusé l’aide d’une IA'
};
// Ce qu'il y a à faire quand une raison revient. Les limites, elles, protègent
// la facture et n'appellent aucune action.
const AGENT_REASON_HINTS = {
  quota: 'Vérifier le solde de crédits et les limites dans la console Anthropic (platform.claude.com).',
  sans_cle: 'Renseigner ANTHROPIC_API_KEY sur Render.',
  desactive: 'SUPPORT_AGENT_ENABLED vaut false sur Render.',
  plafond_global: '200 analyses en 24 h : le reste part en ticket direct.',
  delai: 'Le modèle a dépassé 15 s : surveiller si cela se répète.',
  erreur: 'Consulter les journaux du serveur sur Render.',
  reponse_invalide: 'Consulter les journaux du serveur sur Render.'
};
const AGENT_RESULTS = {
  propose: ['En attente de réponse', 'bz-pill is-amber'],
  regle: ['Réglée par l’agent', 'bz-pill is-green'],
  ticket: ['Devenue un ticket', 'bz-pill is-violet'],
  abandonne: ['Abandonnée', 'bz-pill is-grey']
};

const TICKET_STATUS = {
  PENDING: ['En attente', 'bz-pill is-amber'],
  OPEN: ['En cours', 'bz-pill is-violet'],
  CLOSED: ['Clôturé', 'bz-pill is-green']
};
const ACTIONS = {
  ban: 'Suspension ou bannissement',
  unban: 'Réactivation du compte',
  // Les décisions motivées (revue juridique du 04/10/2026, lot 4).
  moderation_hide: 'Contenu masqué',
  moderation_revoke: 'Décision annulée',
  role: 'Changement de rôle',
  super_admin: 'Rang de super admin',
  super_user: 'Super User',
  warn: 'Avertissement',
  delete_account: 'Suppression du compte',
  birth_date: 'Date de naissance corrigée',
  report_status: 'Décision sur un signalement',
  venue_request: 'Demande de boutique',
  venue_partner: 'Partenaire',
  venue_counter_code: 'QR du comptoir',
  venue_manager: 'Gérant',
  venue_edit: 'Fiche boutique',
  venue_reply: 'Réponse de boutique',
  venue_text: 'Texte de boutique',
  venue_event: 'Événement de boutique',
  age_override: 'Âge simulé',
  pass_override: 'Pass simulé',
  venue_simulation: 'Gérant simulé',
  // L'onglet Sources (13/10/2026, mise en conformité).
  source_cut: 'Source coupée',
  source_restore: 'Source rétablie',
  // L'onglet Facturation (18/10/2026).
  billing_partner: 'Partenaire facturé',
  billing_invoice: 'Facture (Qonto)',
  // L'onglet Sites web (19/10/2026).
  studio_catalog: 'Catalogue sites web',
  studio_client: 'Client sites web',
  studio_quote: 'Devis sites web',
  studio_invoice: 'Facture sites web',
  studio_contract: 'Contrat sites web',
  // L'onglet Prospection (31/10/2026).
  prospection: 'Prospection',
  // L'onglet Annonces (10/12/2026).
  announcement: 'Annonce aux membres'
};
// Les champs d'une fiche boutique corrigés dans la console, nommés en français
// dans le journal : le serveur y écrit les clés de l'API.
const VENUE_FIELDS = { name: 'nom', address: 'adresse', postal_code: 'code postal', city: 'ville', phone: 'téléphone', partner_note: 'note interne', profile: 'ce que la boutique a saisi' };
const SUPER_ONLY = 'Réservé aux super admins.';

const state = {
  me: null,
  // L'accueil s'ouvre en premier : un tableau de bord (home.js), plus la
  // liste des comptes.
  tab: 'home',
  users: [], adminCount: 0, superCount: 0,
  reports: [], reportId: null,
  tickets: [], ticketCounts: { PENDING: 0, OPEN: 0, CLOSED: 0 }, ticketFilter: '', ticketId: null, ticket: null,
  // Vue « Idées » : chargée avec le reste pour le badge de l'onglet, puis à
  // chaque changement de filtre. `absent` : l'API ne connaît pas encore la
  // route (404). `seq` écarte une réponse dépassée, comme pour l'agent.
  ideas: { list: null, counts: {}, unread: 0, statuses: [], topics: [], status: '', topic: '', selId: null, sel: null, loading: false, error: null, absent: false, seq: 0 },
  actions: [],
  pane: null,
  // Vue « Agent » : chargée à la première ouverture de l'onglet, puis à chaque
  // changement de période ou de filtre. `seq` écarte une réponse dépassée.
  agent: { days: 7, result: '', stats: null, list: null, loading: false, error: null, selId: null, seq: 0 },
  // Encarts repliés, et sections « Ce que l'agent a lu » dépliées, par analyse :
  // un redessin de la console ne doit pas rouvrir ce qu'on vient de fermer.
  aiClosed: new Set(),
  aiMore: new Set(),
  q: '', userKinds: new Set(['members', 'admins', 'supers', 'banned']),
  // Le filtre par téléphone de l'onglet Utilisateurs : '' (tous), 'android'
  // ou 'ios'.
  userPlatform: '',
  loaded: false
};

const pill = (map, key) => {
  const [label, cls] = map[key] || [key, 'bz-pill'];
  return el('span', { class: cls, text: label });
};

const shortId = (id) => '#' + String(id).slice(-6).toUpperCase();

// Le nom de chaque section, dans l'en-tête et la barre d'onglets du téléphone.
const SECTIONS = { home: 'Accueil', users: 'Utilisateurs', revenue: 'Revenus', billing: 'Facturation', studio: 'Sites web', prospection: 'Prospection', reports: 'Signalements', support: 'Support', announcements: 'Annonces', 'post-pub': 'Post pub', venues: 'Boutiques', ideas: 'Idées', agent: 'Agent', journal: 'Journal', data: 'Data', sources: 'Sources', beta: 'Bêta', todo: 'Todo', audience: 'Audience', crashes: 'Plantages', scans: 'Scans', more: 'Plus' };

// Icônes en trait, même famille que celles de l'app (épaisseur 2, bouts ronds).
const ICONS = {
  home: 'M3 11 12 4l9 7M5 10v10h14V10',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-3.5-3.5',
  users: 'M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM20 20v-1.3a3.2 3.2 0 0 0-2.4-3.1M15.5 4.7a3.4 3.4 0 0 1 0 6.6',
  reports: 'M5 21V4M5 4h11.5l-2 4 2 4H5',
  support: 'M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H9l-5 4V5.5Z',
  ideas: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z',
  venues: 'M3 9l1.6-5h14.8L21 9M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 11.8V20h14v-8.2M10 20v-5h4v5',
  journal: 'M12 7v5l3 2M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9Z',
  agent: 'M12 3.5l1.9 4.6 4.6 1.9-4.6 1.9L12 16.5l-1.9-4.6L5.5 10l4.6-1.9L12 3.5ZM18.5 15l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8.8-1.9Z',
  data: 'M3 12h4l3-8 4 16 3-8h4',
  // Des ciseaux, pour l'onglet des coupures de sources.
  sources: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12',
  // Une liste cochée, pour la todolist officielle.
  todo: 'M10 6h10M10 12h10M10 18h10M4 6l1.2 1.2L7.5 5M4 12l1.2 1.2L7.5 11M4 18l1.2 1.2L7.5 17',
  // La fiole de la bêta, comme sur l'accueil de boostz.fr.
  beta: 'M9 3h6M10 3v6.2L4.6 18.4A1.7 1.7 0 0 0 6.1 21h11.8a1.7 1.7 0 0 0 1.5-2.6L14 9.2V3M7.2 15h9.6',
  caret: 'M6 9l6 6 6-6',
  filter: 'M4 6h16M7 12h10M10 18h4',
  send: 'M5 12h13M13 6l6 6-6 6',
  chevron: 'M9 6l6 6-6 6',
  back: 'M15 6l-6 6 6 6',
  revenue: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  // Une cloche, pour les annonces aux membres.
  announcements: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0',
  // Un porte-voix, pour la prospection des boutiques.
  prospection:'M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1ZM17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11',
  // Une bulle et un plus, pour les annonces à poster ailleurs.
  'post-pub': 'M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H13l-5 4v-4H5.5A1.5 1.5 0 0 1 4 14.5ZM12 7v6M9 10h6',
  // Un globe, pour l'activité sites web de l'EI.
  studio: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z',
  // Un reçu, pour la facturation des partenaires.
  billing: 'M5 3v18l2.5-1.5L10 21l2-1.5 2 1.5 2.5-1.5L19 21V3l-2.5 1.5L14 3l-2 1.5L10 3 7.5 4.5 5 3ZM9 9h6M9 13h6M9 17h3',
  // Un œil, pour l'audience du site.
  audience: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  // Un triangle d'alerte, pour les plantages de l'appli.
  crashes: 'M10.3 4.2 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0ZM12 9.5v4M12 17h.01',
  // Un viseur, pour ce que le scan des cartes a reconnu.
  scans: 'M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M8 12h8',
  more: 'M5 12h.01M12 12h.01M19 12h.01'
};
function icon(name, size = 20) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', ICONS[name]);
  svg.append(p);
  return svg;
}

// Téléphone (640 px et moins) : des fiches au lieu des tableaux. Écran étroit
// (860 px et moins) : la liste OU le détail d'un signalement ou d'un ticket,
// jamais l'un sous l'autre. Posé sous la liste, le détail obligeait à redescendre
// chercher ce qu'on venait de toucher, puis à remonter pour le suivant.
const PHONE = window.matchMedia('(max-width: 640px)');
const NARROW = window.matchMedia('(max-width: 860px)');
let listScroll = 0;

function openPane(pane) {
  if (!NARROW.matches) return;
  if (!state.pane) listScroll = window.scrollY;
  state.pane = pane;
}

// Après avoir ouvert un détail : on le montre depuis son haut, sous les onglets.
function paneTop() {
  if (!NARROW.matches || !state.pane) return;
  if (PHONE.matches) return window.scrollTo({ top: 0, behavior: 'instant' });
  const anchor = host.querySelector('.adm-back');
  if (anchor) window.scrollTo({ top: Math.max(0, anchor.getBoundingClientRect().top + window.scrollY - 72), behavior: 'instant' });
}

function closePane() {
  state.pane = null;
  render();
  window.scrollTo({ top: listScroll, behavior: 'instant' });
}

function backButton(label) {
  return el('button', { class: 'adm-back', type: 'button', onclick: closePane }, el('span', { 'aria-hidden': 'true', text: '‹' }), label);
}

// Téléphone : l'en-tête d'un détail, collé sous la barre du site. Retour carré,
// titre sur une ligne, sous-titre, et une commande à droite (statut).
function paneHead(backLabel, title, sub, side) {
  return el('div', { class: 'adm-phead' },
    el('button', { class: 'adm-back is-square', type: 'button', 'aria-label': backLabel, onclick: closePane }, icon('back', 18)),
    el('div', { class: 'adm-phead-text' }, el('b', { text: title }), sub ? el('span', { text: sub }) : null),
    side || null
  );
}

let host, topHost, toastHost, toastTimer;

// ---------- Bandeau de retour ----------
function toast(text, type = 'ok') {
  clearTimeout(toastTimer);
  clear(toastHost).append(el('div', { class: 'bz-msg is-' + type, role: type === 'err' ? 'alert' : 'status', text }));
  toastTimer = setTimeout(() => clear(toastHost), type === 'err' ? 7000 : 4000);
}

// ---------- Boîte de dialogue ----------
// fields : [{ name, label, type: 'textarea'|'text'|'select', required, placeholder, options, check }]
// check(valeur) : le message à afficher si la saisie ne va pas, sinon null.
// options (pour 'select') : [{ value, label }], la première choisie d'office.
// confirmText : saisie exacte exigée avant d'activer le bouton.
function ask({ title, text, fields = [], confirmLabel = 'Confirmer', tone = 'violet', confirmText = null }) {
  return new Promise((resolve) => {
    const inputs = {};
    const confirm = el('button', { class: 'bz-btn is-' + tone, type: 'submit', text: confirmLabel });
    const cancel = el('button', { class: 'bz-btn', type: 'button', text: 'Annuler' });
    const error = el('div');
    const body = el('form', { method: 'dialog', class: 'bz-stack', style: { gap: '12px' } },
      el('h2', { class: 'bz-h3', style: { fontSize: '16px' }, text: title }),
      text ? el('p', { class: 'bz-small bz-muted', style: { margin: '0', lineHeight: '1.6' }, text }) : null
    );
    for (const f of fields) {
      const id = 'dlg-' + f.name;
      if (f.type === 'checkbox') {
        const box = el('input', { id, type: 'checkbox', checked: !!f.checked, style: { accentColor: '#7C3AED', width: '18px', height: '18px', flex: 'none', margin: '2px 0 0' } });
        inputs[f.name] = box;
        body.append(el('label', { class: 'bz-small', for: id, style: { display: 'flex', gap: '10px', alignItems: 'flex-start', lineHeight: '1.5', cursor: 'pointer' } }, box, el('span', { text: f.label })));
        continue;
      }
      const input = f.type === 'textarea'
        ? el('textarea', { id, class: 'bz-input', rows: '4', maxlength: '4000', placeholder: f.placeholder || '' })
        : f.type === 'select'
          ? el('select', { id, class: 'bz-input' }, (f.options || []).map((o) => el('option', { value: o.value, text: o.label })))
          : el('input', { id, class: 'bz-input', autocomplete: 'off', placeholder: f.placeholder || '' });
      inputs[f.name] = input;
      body.append(el('div', { class: 'bz-field' }, el('label', { class: 'bz-label', for: id, text: f.label }), input));
    }
    if (confirmText) {
      const input = el('input', { id: 'dlg-confirm', class: 'bz-input', autocomplete: 'off', spellcheck: 'false', placeholder: confirmText });
      inputs.__confirm = input;
      confirm.disabled = true;
      input.addEventListener('input', () => { confirm.disabled = input.value.trim() !== confirmText; });
      body.append(el('div', { class: 'bz-field' },
        el('label', { class: 'bz-label', for: 'dlg-confirm' }, 'Retape ', el('b', { style: { textTransform: 'none', color: 'var(--text)' }, text: confirmText }), ' pour confirmer'),
        input));
    }
    body.append(error, el('div', { class: 'bz-row', style: { justifyContent: 'flex-end' } }, cancel, confirm));

    const dialog = el('dialog', { class: 'bz-dialog' }, body);
    document.body.append(dialog);
    const close = (value) => { dialog.close(); dialog.remove(); resolve(value); };
    cancel.addEventListener('click', () => close(null));
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(null); });
    body.addEventListener('submit', (e) => {
      e.preventDefault();
      const values = {};
      for (const f of fields) {
        if (f.type === 'checkbox') { values[f.name] = inputs[f.name].checked; continue; }
        values[f.name] = inputs[f.name].value.trim();
        if (f.required && !values[f.name]) {
          clear(error).append(el('div', { class: 'bz-msg is-err', text: f.label + ' : champ requis.' }));
          inputs[f.name].focus();
          return;
        }
        const wrong = f.check && f.check(values[f.name]);
        if (wrong) {
          clear(error).append(el('div', { class: 'bz-msg is-err', text: wrong }));
          inputs[f.name].focus();
          return;
        }
      }
      if (confirmText && inputs.__confirm.value.trim() !== confirmText) return;
      close(values);
    });
    dialog.showModal();
    const first = fields.length ? inputs[fields[0].name] : (confirmText ? inputs.__confirm : confirm);
    first.focus();
  });
}

// ---------- Décisions de modération motivées ----------
// Revue juridique du 04/10/2026, lot 4. Masquer un contenu, suspendre ou
// bannir exige la règle enfreinte et les faits : le membre les reçoit, dans
// l'application et par courriel, avec la façon de contester (article 17 du
// DSA). Les règles viennent du serveur, qui refuse une clé qu'il ne connaît pas.
let rulesCache = null;
async function moderationRules() {
  if (!rulesCache) rulesCache = await call('/admin/moderation/rules');
  return rulesCache;
}
function decisionFields(rules) {
  return [
    { name: 'rule', label: 'Règle enfreinte', type: 'select', options: rules.rules.map((r) => ({ value: r.key, label: (r.needs_legal_ref ? 'Loi' : r.article) + ' — ' + r.label })) },
    { name: 'legal_ref', label: 'Loi en cause (seulement pour la règle « Loi »)', placeholder: 'Ex. : article 222-17 du Code pénal' },
    { name: 'facts', label: 'Faits (envoyés au membre)', type: 'textarea', required: true, placeholder: 'Ce qui a été publié ou fait, quand et où.' }
  ];
}
const MEASURES = {
  hide_content: ['Contenu masqué', 'bz-pill is-amber'],
  warning: ['Avertissement', 'bz-pill is-violet'],
  suspension: ['Suspension', 'bz-pill is-red'],
  ban: ['Bannissement', 'bz-pill is-red']
};
const publications = (n, effect) => n + (n > 1 ? ' publications ' + effect + 's' : ' publication ' + effect);
const DECISION_NOTE = 'Le membre reçoit la décision dans l’application et par courriel : la mesure, les faits, la règle et comment contester.';
// Les contenus de membre que la console masque d'ici. Les réponses et les
// événements des boutiques gardent leurs propres boutons.
const MODERATED = ['forum_thread', 'forum_message', 'place_review', 'place_message', 'news_comment', 'exchange_review'];

// ---------- Chargements ----------
// Un garde-fou, pas une limite attendue : quarante pages.
const MAX_USERS = 20000;
async function loadUsers() {
  // Tous les comptes, page après page : la recherche, les filtres et l'onglet
  // Revenus travaillent sur la liste entière. Jusqu'au 24/12/2026 elle s'arrêtait
  // aux 500 plus récents. Un serveur d'avant ne rend pas `next_cursor` : une page.
  const byId = new Map();
  let data;
  let cursor = null;
  do {
    data = await call('/admin/users?limit=500' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''));
    for (const u of data.users) byId.set(u.id, u);
    cursor = data.next_cursor || null;
  } while (cursor && byId.size < MAX_USERS);
  state.users = [...byId.values()];
  state.adminCount = data.admin_count;
  state.superCount = data.super_admin_count;
}
async function loadReports() {
  state.reports = (await call('/admin/reports')).reports;
  if (!state.reportId && state.reports.length) state.reportId = state.reports[0].id;
}
async function loadTickets() {
  const q = state.ticketFilter ? '?status=' + encodeURIComponent(state.ticketFilter) : '';
  const data = await call('/admin/support/tickets' + q);
  state.tickets = data.tickets;
  state.ticketCounts = data.counts;
}
async function loadAgent({ withStats = true } = {}) {
  const a = state.agent;
  const seq = ++a.seq;
  a.loading = true;
  a.error = null;
  const q = '?days=' + a.days;
  try {
    const [stats, list] = await Promise.all([
      withStats || !a.stats ? call('/admin/support/analyses/stats' + q) : Promise.resolve(a.stats),
      call('/admin/support/analyses' + q + (a.result ? '&result=' + encodeURIComponent(a.result) : ''))
    ]);
    if (seq !== a.seq) return;
    a.stats = stats;
    a.list = list.analyses || [];
    if (a.selId && !a.list.some((x) => x.id === a.selId)) a.selId = null;
  } catch (e) {
    if (seq !== a.seq) return;
    a.error = e.message;
  }
  a.loading = false;
}

async function loadActions() {
  state.actions = (await call('/admin/actions')).actions;
}

async function loadAll() {
  const results = await Promise.allSettled([loadUsers(), loadReports(), loadTickets(), loadActions(), loadIdeas(), loadData(), loadVenues(), loadTodo(), loadSources()]);
  const failed = results.find((r) => r.status === 'rejected');
  state.loaded = true;
  if (failed) {
    if (failed.reason && failed.reason.status === 401) return start();
    toast(failed.reason ? failed.reason.message : 'Chargement incomplet.', 'err');
  }
  render();
}

// Après un geste : relire ce qu'il a pu changer, puis redessiner.
async function after(message, ...loaders) {
  try {
    await Promise.all([loadActions(), ...loaders.map((fn) => fn())]);
  } catch (e) {
    toast(e.message, 'err');
  }
  render();
  if (message) toast(message, 'ok');
}

// ---------- Gestes sur les comptes ----------
const nameOf = (u) => u.pseudo || u.email || 'ce compte';

// « 05/11/2009 » → « 2009-11-05 », ou null si ce jour n'existe pas.
function isoFromFrench(text) {
  const m = /^(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})$/.exec(text.trim());
  if (!m) return null;
  const [d, month, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const day = new Date(Date.UTC(y, month - 1, d));
  if (y < 1900 || day.getUTCMonth() !== month - 1 || day.getUTCDate() !== d) return null;
  return day.toISOString().slice(0, 10);
}

// Ce que la correction change, d'après l'aperçu du serveur.
function birthDateEffect({ effect, is_adult: adult, closes }) {
  if (adult) return effect === 'to_adult' ? 'Le compte redevient majeur : échanges et achats se rouvrent. Le profil reste privé, le membre le rouvre lui-même.' : 'Le compte reste majeur : rien d’autre ne change.';
  const count = (n, one, many) => n + ' ' + (n > 1 ? many : one);
  const list = [
    closes.was_public && 'le profil passe en privé',
    closes.exchanges && count(closes.exchanges, 'échange en cours est annulé et l’autre membre prévenu', 'échanges en cours sont annulés et les autres membres prévenus'),
    closes.listed && count(closes.listed, 'objet n’est plus proposé à l’échange', 'objets ne sont plus proposés à l’échange'),
    closes.super_user && 'le Pass Super User est retiré'
  ].filter(Boolean);
  // Le magasin continue de facturer : BoostZ ne peut pas l'arrêter d'ici.
  const live = closes.subscriptions || [];
  const paid = live.length
    ? ' Attention : ce membre a un BoostZ Pass payé qui court toujours. ' + live.map((s) => (s.store === 'apple'
      ? 'Chez Apple, lui seul peut le résilier et demander son remboursement : écris-lui.'
      : 'Chez Google, rembourse-le dans l’onglet Revenus, ce qui l’arrête aussi.')).join(' ')
    : '';
  return (effect === 'to_minor' ? 'Le compte devient mineur : échanges et achats se ferment.' : 'Le compte reste mineur.')
    + (list.length ? ' De plus, ' + list.join(', ') + '.' : '') + paid;
}

async function run(fn) {
  try {
    await fn();
  } catch (e) {
    toast(e.message, 'err');
  }
}

const userActs = {
  promote: (u) => run(async () => {
    await call(`/admin/users/${u.id}/role`, { method: 'PATCH', body: { role: 'admin' } });
    await after(nameOf(u) + ' est maintenant admin.', loadUsers);
  }),
  demote: (u) => run(async () => {
    const ok = await ask({ title: 'Retirer les droits admin', text: nameOf(u) + ' redeviendra membre' + (u.is_super_admin ? ' et perdra son rang de super admin.' : '.'), confirmLabel: 'Retirer', tone: 'red' });
    if (!ok) return;
    await call(`/admin/users/${u.id}/role`, { method: 'PATCH', body: { role: 'user' } });
    await after('Droits admin retirés à ' + nameOf(u) + '.', loadUsers);
  }),
  superOn: (u) => run(async () => {
    const ok = await ask({ title: 'Nommer super admin', text: nameOf(u) + ' pourra bannir, supprimer des comptes et nommer d’autres super admins.', confirmLabel: 'Nommer', tone: 'amber' });
    if (!ok) return;
    await call(`/admin/users/${u.id}/super-admin`, { method: 'PATCH', body: { super_admin: true } });
    await after(nameOf(u) + ' est maintenant super admin.', loadUsers);
  }),
  superOff: (u) => run(async () => {
    const self = u.id === state.me.id;
    const ok = await ask({ title: 'Retirer le rang de super admin', text: self ? 'Tu garderas les droits admin, mais tu ne pourras plus bannir ni supprimer.' : nameOf(u) + ' restera admin.', confirmLabel: 'Retirer le rang', tone: 'red' });
    if (!ok) return;
    await call(`/admin/users/${u.id}/super-admin`, { method: 'PATCH', body: { super_admin: false } });
    if (self) state.me = await refreshMe();
    await after('Rang de super admin retiré à ' + nameOf(u) + '.', loadUsers);
    if (self) renderHeader();
  }),
  // Un avertissement est une décision motivée comme les autres (24/12/2026). Un
  // serveur d'avant l'envoie encore dans un ticket de support : l'ancien
  // formulaire reste pour lui, `features` dit lequel répond.
  warn: (u, reportId = null) => run(async () => {
    const rules = await moderationRules();
    if (rules.features?.warning_decision) {
      const reasons = await ask({
        title: 'Avertir ' + nameOf(u),
        text: DECISION_NOTE + ' Un avertissement ne change rien au compte ni à ce qui est publié.',
        fields: decisionFields(rules),
        confirmLabel: 'Envoyer l’avertissement'
      });
      if (!reasons) return;
      await call(`/admin/users/${u.id}/warn`, { method: 'POST', body: { ...reasons, ...(reportId ? { report_id: reportId } : {}) } });
      await after('Avertissement envoyé à ' + nameOf(u) + '.', loadReports);
      return;
    }
    const values = await ask({
      title: 'Avertir ' + nameOf(u),
      text: 'Le message part dans un ticket de support à son nom. Le membre le voit comme une réponse non lue et peut y répondre.',
      fields: [{ name: 'message', label: 'Message', type: 'textarea', required: true, placeholder: 'Ce qui est reproché, et ce qui est attendu désormais.' }],
      confirmLabel: 'Envoyer l’avertissement'
    });
    if (!values) return;
    await call(`/admin/users/${u.id}/warn`, { method: 'POST', body: { message: values.message, ...(reportId ? { report_id: reportId } : {}) } });
    await after('Avertissement envoyé à ' + nameOf(u) + '.', loadReports, loadTickets);
  }),
  ban: (u, reportId = null) => run(async () => {
    const rules = await moderationRules();
    // Ce que deviennent ses publications se choisit, sans réponse d'office. Un
    // serveur d'avant ne sait pas les masquer : la question n'est pas posée.
    const asksContents = !!rules.features?.sanction_contents;
    const values = await ask({
      title: 'Suspendre ou bannir ' + nameOf(u),
      text: DECISION_NOTE + ' Ses sessions ouvertes cessent de fonctionner ; une suspension se lève seule à son terme. Réversible.' +
        (asksContents ? ' Masquer ses publications retire ses sujets et réponses du forum, ses messages et avis sur les lieux et ses commentaires d’actualité, règle les signalements ouverts sur eux, et dure au-delà d’une suspension : seule l’annulation de la décision les rétablit. Ses notes d’échange restent.' : ''),
      fields: [
        {
          name: 'duration', label: 'Durée', type: 'select',
          options: [...rules.suspension_days.map((d) => ({ value: String(d), label: 'Suspension de ' + d + ' jours' })), { value: 'definitif', label: 'Bannissement définitif' }]
        },
        ...(asksContents ? [{
          name: 'contents', label: 'Ses publications', type: 'select', required: true,
          options: [{ value: '', label: 'À choisir…' }, { value: 'keep', label: 'Les laisser visibles' }, { value: 'hide', label: 'Les masquer' }]
        }] : []),
        ...decisionFields(rules)
      ],
      confirmLabel: 'Appliquer la sanction', tone: 'red'
    });
    if (!values) return;
    const updated = await call(`/admin/users/${u.id}/ban`, { method: 'POST', body: { ...values, ...(reportId ? { report_id: reportId } : {}) } });
    await after(nameOf(u) + (updated && updated.banned_until ? ' est suspendu jusqu’au ' + dateShort(updated.banned_until) : ' est banni') + '.', loadUsers, loadReports);
  }),
  unban: (u) => run(async () => {
    const values = await ask({
      title: 'Réactiver ' + nameOf(u),
      text: 'La décision qui tient le compte est annulée, et le membre en est prévenu dans l’application et par courriel. Les publications masquées avec elle, s’il y en a, redeviennent visibles.',
      fields: [{ name: 'reason', label: 'Motif de l’annulation (envoyé au membre)', type: 'textarea', placeholder: 'Ex. : contestation admise.' }],
      confirmLabel: 'Réactiver', tone: 'green'
    });
    if (!values) return;
    await call(`/admin/users/${u.id}/unban`, { method: 'POST', body: { reason: values.reason } });
    await after(nameOf(u) + ' est réactivé.', loadUsers, loadReports);
  }),
  // SUPER USER (26/10/2026) : le Pass annuel sans échéance et les Boosties
  // sans solde, jusqu'au retrait. Réservé aux super admins, jamais à un
  // mineur : le serveur le refuse aussi (lib/adminGuards.js, canSetSuperUser).
  superUserOn: (u) => run(async () => {
    const ok = await ask({ title: 'Passer ' + nameOf(u) + ' Super User', text: 'Le compte reçoit le Boostz Pass en formule annuelle, sans échéance, et dépense ses Boosties sans solde, jusqu’à ce que tu le retires. Un abonnement payé n’est pas touché.', confirmLabel: 'Passer Super User', tone: 'green' });
    if (!ok) return;
    await call(`/admin/users/${u.id}/super-user`, { method: 'PATCH', body: { super_user: true } });
    await after(nameOf(u) + ' est maintenant Super User.', loadUsers);
  }),
  superUserOff: (u) => run(async () => {
    const ok = await ask({ title: 'Retirer Super User à ' + nameOf(u), text: 'Le Pass offert et les Boosties sans solde s’arrêtent tout de suite. Un abonnement payé reprend là où il en est ; son solde réel de Boosties n’a pas bougé.', confirmLabel: 'Retirer', tone: 'red' });
    if (!ok) return;
    await call(`/admin/users/${u.id}/super-user`, { method: 'PATCH', body: { super_user: false } });
    await after('Super User retiré à ' + nameOf(u) + '.', loadUsers);
  }),
  // CORRIGER UNE DATE DE NAISSANCE (24/12/2026) : l'appli la verrouille après
  // l'inscription et renvoie au support. En deux temps : le serveur dit d'abord
  // ce que la correction ferme, puis elle s'applique. La date en place n'est
  // jamais affichée, et le journal ne garde que les âges.
  birthDate: (u) => run(async () => {
    const values = await ask({
      title: 'Corriger la date de naissance de ' + nameOf(u),
      fields: [
        { name: 'date', label: 'Nouvelle date', required: true, placeholder: 'JJ/MM/AAAA', check: (v) => (isoFromFrench(v) ? null : 'Écris une date qui existe, au format JJ/MM/AAAA.') },
        { name: 'reason', label: 'Motif (gardé au journal, sans écrire la date)', type: 'textarea', required: true, placeholder: 'Ex. : erreur de saisie signalée dans le ticket du 12/01.' }
      ],
      confirmLabel: 'Voir l’effet'
    });
    if (!values) return;
    const birthDate = isoFromFrench(values.date);
    const effect = await call(`/admin/users/${u.id}/birth-date`, { method: 'POST', body: { birth_date: birthDate, preview: true } });
    const ok = await ask({
      title: nameOf(u) + ' aura ' + effect.age + ' ans',
      text: birthDateEffect(effect),
      confirmLabel: 'Corriger la date', tone: effect.effect === 'none' ? 'violet' : 'red'
    });
    if (!ok) return;
    await call(`/admin/users/${u.id}/birth-date`, { method: 'POST', body: { birth_date: birthDate, reason: values.reason } });
    await after('Date de naissance de ' + nameOf(u) + ' corrigée.', loadUsers);
  }),
  // LES DÉCISIONS D'UN COMPTE, et leur annulation (24/12/2026). C'était
  // introuvable : un avertissement contesté, ou une suspension échue qui garde
  // des publications masquées, ne pouvait s'annuler de nulle part.
  decisions: (u) => run(async () => {
    const { decisions } = await call('/admin/moderation/decisions?user_id=' + encodeURIComponent(u.id));
    const picked = await pickDecision(u, decisions);
    if (!picked) return;
    const hidden = picked.contents_hidden || 0;
    const closes = picked.measure === 'suspension' || picked.measure === 'ban';
    const values = await ask({
      title: 'Annuler cette décision',
      text: (picked.measure === 'hide_content' ? 'Le contenu redevient visible.' : closes ? 'Le compte est réactivé si c’est elle qui le tient' + (hidden ? ', et ' + publications(hidden, 'masquée') + ' avec elle ' + (hidden > 1 ? 'redeviennent visibles.' : 'redevient visible.') : '.') : 'L’avertissement ne compte plus.') + ' Le membre en est prévenu dans l’application et par courriel.',
      fields: [{ name: 'reason', label: 'Motif de l’annulation (envoyé au membre)', type: 'textarea', placeholder: 'Ex. : contestation admise.' }],
      confirmLabel: 'Confirmer l’annulation', tone: 'green'
    });
    if (!values) return;
    await call('/admin/moderation/decisions/' + encodeURIComponent(picked.id) + '/revoke', { method: 'POST', body: { reason: values.reason } });
    await after('Décision annulée, membre prévenu.', loadUsers, loadReports);
  }),
  remove: (u) => run(async () => {
    const rules = await moderationRules();
    const canErase = !!rules.features?.delete_erase_public;
    const values = await ask({
      title: 'Supprimer le compte de ' + nameOf(u),
      text: 'Même effacement que la suppression faite par le membre : collection, photos, alertes et données personnelles. Immédiat et définitif.' +
        (!canErase ? '' : u.is_adult ? ' Coche la case s’il s’agit d’un enfant qui s’est déclaré plus âgé.' : ' Compte mineur : ses publications partent aussi, sauf si tu décoches la case.'),
      fields: [
        { name: 'reason', label: 'Motif (gardé au journal)', type: 'textarea' },
        ...(canErase ? [{ name: 'erase_public', type: 'checkbox', checked: !u.is_adult, label: 'Effacer aussi ses publications : sujets et réponses du forum, avis et messages sur les lieux, commentaires d’actualité.' }] : [])
      ],
      confirmText: u.pseudo || u.email,
      confirmLabel: 'Supprimer définitivement', tone: 'cta'
    });
    if (!values) return;
    const gone = await call(`/admin/users/${u.id}/delete`, { method: 'POST', body: values });
    await after('Compte de ' + nameOf(u) + ' supprimé' + (gone && gone.public_erased ? ', avec ' + publications(gone.public_erased, 'effacée') : '') + '.', loadUsers, loadReports);
  })
};

// La liste des décisions d'un compte. Rend celle que l'admin veut annuler, ou null.
function pickDecision(u, decisions) {
  return new Promise((resolve) => {
    const closeBtn = el('button', { class: 'bz-btn', type: 'button', text: 'Fermer' });
    const dialog = el('dialog', { class: 'bz-dialog', 'aria-label': 'Décisions de modération' });
    const close = (value) => { dialog.close(); dialog.remove(); resolve(value); };
    const card = (d) => {
      const closes = d.measure === 'suspension' || d.measure === 'ban';
      const why = closes && !state.me.is_super_admin ? SUPER_ONLY : null;
      return el('div', { class: 'adm-quote', style: { marginTop: '0' } },
        el('div', { class: 'bz-row', style: { gap: '8px' } },
          pill(MEASURES, d.measure),
          d.revoked_at ? el('span', { class: 'bz-pill is-grey', text: 'Annulée' }) : null,
          el('span', { class: 'adm-date', text: dateShort(d.created_date) })),
        el('p', { text: d.facts }),
        el('p', { class: 'bz-tiny bz-muted', text: [
          d.rule_text,
          d.excerpt ? '« ' + d.excerpt + ' »' : null,
          d.ends_at ? 'Jusqu’au ' + dateShort(d.ends_at) : null,
          d.contents_hidden ? publications(d.contents_hidden, 'masquée') : null,
          d.appealed_at ? 'Contestée le ' + dateShort(d.appealed_at) : null,
          d.revoked_at ? 'Annulée le ' + dateShort(d.revoked_at) + (d.revoke_reason ? ' : ' + d.revoke_reason : '') : null
        ].filter(Boolean).join('\n') }),
        d.revoked_at ? null : el('div', { class: 'bz-row', style: { marginTop: '10px', gap: '8px' } },
          el('button', { class: 'bz-btn is-sm is-green', type: 'button', text: 'Annuler la décision', disabled: !!why, onclick: () => close(d) }),
          why ? el('span', { class: 'bz-tiny bz-muted', text: why }) : null)
      );
    };
    dialog.append(el('div', { class: 'bz-stack', style: { gap: '12px' } },
      el('h2', { class: 'bz-h3', style: { fontSize: '16px' }, text: 'Décisions de modération · ' + nameOf(u) }),
      decisions.length
        ? el('div', { class: 'bz-stack', style: { gap: '10px', maxHeight: '60vh', overflowY: 'auto' } }, decisions.map(card))
        : el('p', { class: 'bz-small bz-muted', style: { margin: '0' }, text: 'Aucune décision contre ce compte.' }),
      el('div', { class: 'bz-row', style: { justifyContent: 'flex-end' } }, closeBtn)));
    document.body.append(dialog);
    closeBtn.addEventListener('click', () => close(null));
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(null); });
    dialog.showModal();
    closeBtn.focus();
  });
}

// Les gestes possibles sur un compte, pour le menu « … » de sa ligne. `why`
// désactive l'entrée et dit pourquoi, en toutes lettres sous le libellé : une
// infobulle ne s'affiche pas au doigt. Le serveur refuserait de toute façon.
function userMenuItems(u) {
  const me = state.me;
  const isSuper = !!me.is_super_admin;
  const self = u.id === me.id;
  const superWhy = isSuper ? null : SUPER_ONLY;
  const item = (label, tone, run, why) => ({ label, tone, run, why: why || null });
  const items = [];
  if (u.deleted) return items;
  // Retirer reste possible sur un compte banni : retirer un avantage ne se
  // bloque jamais.
  const superUserOff = () => item('Retirer Super User', 'amber', () => userActs.superUserOff(u), superWhy);
  const decisions = () => item('Décisions de modération', 'violet', () => userActs.decisions(u));
  if (u.banned_at) {
    items.push(item('Réactiver le compte', 'green', () => userActs.unban(u), superWhy));
    items.push(decisions());
    if (u.super_user_since) items.push(superUserOff());
    items.push(item('Supprimer le compte', 'red', () => userActs.remove(u), superWhy));
    return items;
  }
  if (u.is_super_admin) {
    const lastSuper = state.superCount <= 1 ? 'C’est le dernier super admin.' : null;
    items.push(item('Retirer le rang de super admin', 'amber', () => userActs.superOff(u), superWhy || lastSuper));
    items.push(item('Retirer les droits admin', 'violet', () => userActs.demote(u), superWhy || lastSuper));
  } else if (u.role === 'admin') {
    items.push(item('Retirer les droits admin', 'violet', () => userActs.demote(u), state.adminCount <= 1 ? 'C’est le dernier administrateur.' : null));
    items.push(item('Nommer super admin', 'amber', () => userActs.superOn(u), superWhy));
  } else {
    items.push(item('Passer admin', 'violet', () => userActs.promote(u)));
    // Un admin a déjà les avantages du Pass : le statut ne se propose
    // qu'aux membres.
    if (u.super_user_since) items.push(superUserOff());
    else items.push(item('Passer Super User', 'green', () => userActs.superUserOn(u), superWhy || (!u.is_adult ? 'Compte mineur : le Pass est réservé aux majeurs.' : null)));
  }
  if (u.birth_date_declared_at) items.push(item('Corriger la date de naissance', 'violet', () => userActs.birthDate(u), u.is_super_admin ? superWhy : null));
  items.push(decisions());
  if (!u.is_super_admin) {
    items.push(item('Avertir', 'violet', () => userActs.warn(u), self ? 'C’est ton compte.' : null));
    items.push(item('Bannir', 'red', () => userActs.ban(u), self ? 'C’est ton compte.' : superWhy));
    items.push(item('Supprimer le compte', 'red', () => userActs.remove(u), self ? 'Passe par la page de suppression.' : superWhy));
  }
  return items;
}

// Le menu « … » d'une ligne. La fenêtre elle-même (placement, panneau sur
// téléphone, clavier) est dans chrome.js, partagée avec le menu du compte.
function openActionMenu(anchor, title, items) {
  const buttons = [];
  togglePopover(anchor, buttons, () => el('div', { class: 'bz-menu', role: 'menu', 'aria-label': title },
    el('div', { class: 'bz-menu-title', text: title }),
    items.length
      ? items.map((it) => {
        const b = el('button', {
          class: 'bz-menu-item is-' + it.tone,
          type: 'button',
          role: 'menuitem',
          disabled: !!it.why,
          onclick: () => { closePopover(); it.run(); }
        },
        el('span', { class: 'bz-menu-label', text: it.label }),
        it.why ? el('span', { class: 'bz-menu-why', text: it.why }) : null);
        buttons.push(b);
        return b;
      })
      : el('p', { class: 'bz-menu-why', style: { padding: '6px 10px', margin: '0' }, text: 'Aucune action possible sur un compte supprimé.' })
  ));
}

function statusPills(u) {
  const pills = [];
  if (u.deleted) pills.push(el('span', { class: 'bz-pill is-grey', text: 'Supprimé' }));
  else if (u.banned_at) pills.push(el('span', { class: 'bz-pill is-red', text: u.banned_until ? 'Suspendu' : 'Banni' }));
  else pills.push(el('span', { class: rolePillClass(u), text: roleLabel(u) }));
  if (!u.deleted && u.super_user_since) pills.push(el('span', { class: 'bz-pill is-green', title: 'Pass annuel offert et Boosties sans solde', text: 'Super User' }));
  if (!u.deleted && !u.is_adult) pills.push(el('span', { class: 'bz-pill is-amber', text: 'Mineur' }));
  if (!u.deleted && u.is_test_account) pills.push(testPill());
  return pills;
}

// « il y a 3 h » sous la date exacte : la date dit quand, la durée dit si le
// membre est encore là.
function sinceFr(iso) {
  if (!iso) return '';
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.floor(ms / 60000);
  if (min < 1) return 'à l’instant';
  if (min < 60) return 'il y a ' + min + ' min';
  const h = Math.floor(min / 60);
  if (h < 24) return 'il y a ' + h + ' h';
  const d = Math.floor(h / 24);
  if (d === 1) return 'hier';
  if (d < 31) return 'il y a ' + d + ' j';
  const mo = Math.floor(d / 30);
  return 'il y a ' + mo + ' mois';
}

// Trois points dessinés : le caractère « … » dépend de la police et reste
// minuscule dans la plupart d'entre elles.
function dotsIcon() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'currentColor');
  svg.setAttribute('aria-hidden', 'true');
  for (const cx of [5, 12, 19]) {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', String(cx));
    c.setAttribute('cy', '12');
    c.setAttribute('r', '2.1');
    svg.append(c);
  }
  return svg;
}

// Une information du compte sur deux lignes : [principale, précision]. La même
// paire remplit une cellule du tableau sur ordinateur et une fiche sur téléphone.
const cell2 = ([main, sub], attrs = {}) => el('td', attrs,
  el('div', { style: { whiteSpace: 'nowrap' } }, main),
  sub ? el('div', { class: 'bz-tiny', style: { whiteSpace: 'nowrap', marginTop: '2px' } }, sub) : null
);
const dd2 = ([main, sub]) => el('dd', {}, main, sub ? el('small', {}, sub) : null);

function ageInfo(u) {
  if (u.deleted) return ['—'];
  if (u.declared_age !== null && u.declared_age !== undefined) {
    const changed = u.current_age !== null && u.current_age !== u.declared_age;
    return [el('b', { style: { fontFamily: 'var(--font-ui)' }, text: u.declared_age + ' ans' }), changed ? u.current_age + ' ans aujourd’hui' : null];
  }
  if (u.current_age !== null && u.current_age !== undefined) {
    return [el('b', { style: { fontFamily: 'var(--font-ui)' }, text: u.current_age + ' ans' }), 'âge actuel'];
  }
  return [el('span', { class: 'bz-muted', text: 'Non déclaré' })];
}

function declaredAtInfo(u) {
  if (u.deleted) return ['—'];
  if (!u.birth_date_declared_at) {
    return [el('span', { class: 'bz-muted', text: u.current_age !== null && u.current_age !== undefined ? 'Non enregistrée' : '—' })];
  }
  if (u.birth_date_declared_estimated) {
    return [
      el('span', { title: 'Estimée d’après la fin de l’onboarding : la date exacte n’était pas enregistrée avant le 14 septembre 2026.', text: '≈ ' + dateTimeShort(u.birth_date_declared_at) }),
      'estimée'
    ];
  }
  return [el('span', { text: dateTimeShort(u.birth_date_declared_at) })];
}

function lastSeenInfo(u) {
  if (u.deleted) return ['—'];
  if (!u.last_app_seen_at) return [el('span', { class: 'bz-muted', text: 'Aucune' }), 'depuis le 14 sept. 2026'];
  return [el('span', { text: dateTimeShort(u.last_app_seen_at) }), sinceFr(u.last_app_seen_at)];
}

// Le téléphone et le profil d'un compte (15/11/2026), avec les mots de l'onglet
// Bêta (beta.js). Rien tant que /admin/users ne les porte pas.
const hasPlatformData = (users) => users.some((u) => u.platforms !== undefined);

function platformInfo(u) {
  if (u.deleted) return ['—'];
  const names = platformText(u);
  return [names ? el('span', { text: names }) : el('span', { class: 'bz-muted', title: 'Ce compte n’a pas lancé l’appli des magasins', text: '—' })];
}

function profileInfo(u) {
  if (u.deleted) return ['—'];
  const profile = profileText(u);
  return [el('span', { class: u.is_public ? null : 'bz-muted', text: profile || '—' })];
}

// Dans le tableau, le téléphone et le profil partagent une colonne : deux
// colonnes de plus poussaient le statut et le bouton « … » hors de l'écran.
// Un profil public ressort ; privé, le réglage par défaut, reste discret.
function appInfo(u) {
  if (u.deleted) return ['—'];
  const profile = profileText(u);
  return [
    platformInfo(u)[0],
    profile ? el('span', { style: { color: u.is_public ? 'var(--text)' : '' }, text: 'Profil ' + profile.toLowerCase() }) : null
  ];
}

// ---------- Boostz Pass d'un compte ----------
// Rien tant que /admin/users ne porte pas `boostz_pass` (voir revenue.js).
function passInfo(u) {
  const p = passSummary(u.boostz_pass);
  if (!p) return [el('span', { class: 'bz-muted', text: '—' })];
  if (!p.active) return [el('span', { class: 'bz-muted', text: 'Expiré' }), 'le ' + p.expires];
  // Les deux offres se renouvellent seules : la date est un renouvellement,
  // sauf résiliation, où elle devient la fin de l'abonnement. Tant qu'aucune
  // facturation n'existe, `will_renew` est null - « on ne sait pas » - et la
  // ligne n'annonce plus qu'une échéance (23/09/2026).
  const fin = !p.renewKnown ? 'échéance le ' : p.willRenew ? 'renouvellement le ' : 'se termine le ';
  return [
    el('span', { class: 'adm-pass' },
      el('b', { text: p.planLabel }),
      p.statusLabel !== 'Actif' ? el('span', { class: p.statusCls, text: p.statusLabel }) : null,
      // Un Pass posé par la bascule d'administration n'a rien payé.
      p.qa ? el('span', { class: 'bz-pill is-grey', title: 'État posé par la bascule d’administration', text: 'Test' }) : null,
      p.offered ? el('span', { class: 'bz-pill is-green', title: 'Pass offert à un Super User, sans paiement', text: 'Offert' }) : null),
    (p.sinceSpan ? 'depuis ' + p.sinceSpan + ' · ' : '') + (p.hasEnd ? fin + p.expires : 'sans échéance')
  ];
}

// ---------- Onglet Utilisateurs ----------
// Chaque compte tombe dans exactement une catégorie, dans cet ordre de priorité :
// un admin banni se range avec les bannis, un super admin n'est pas compté deux
// fois. La liste à cocher peut ainsi montrer un total juste par case.
const USER_KINDS = [
  ['members', 'Membres'],
  ['admins', 'Admins'],
  ['supers', 'Super admins'],
  ['banned', 'Bannis'],
  ['deleted', 'Supprimés']
];
const DEFAULT_KINDS = ['members', 'admins', 'supers', 'banned'];

function userKind(u) {
  if (u.deleted) return 'deleted';
  if (u.banned_at) return 'banned';
  if (u.is_super_admin) return 'supers';
  if (u.role === 'admin') return 'admins';
  return 'members';
}

function kindsLabel(kinds) {
  if (kinds.size === USER_KINDS.length) return 'Tous les comptes';
  if (kinds.size === 0) return 'Aucun compte';
  if (kinds.size === DEFAULT_KINDS.length && DEFAULT_KINDS.every((k) => kinds.has(k))) return 'Tous sauf supprimés';
  if (kinds.size === 1) return USER_KINDS.find(([k]) => kinds.has(k))[1];
  return kinds.size + ' catégories';
}

function caretIcon() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', '12');
  svg.setAttribute('height', '12');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2.6');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', 'M6 9l6 6 6-6');
  svg.append(p);
  return svg;
}

// La liste « Comptes affichés ». Cocher une case redessine le tableau sur
// place, sans fermer la liste : on en coche souvent plusieurs d'affilée.
function openKindsList(anchor, onChange) {
  const boxes = [];
  const counts = Object.fromEntries(USER_KINDS.map(([k]) => [k, 0]));
  for (const u of state.users) counts[userKind(u)]++;
  const sync = () => { for (const b of boxes) if (b.type === 'checkbox') b.checked = state.userKinds.has(b.value); };
  const setAll = (kinds) => { state.userKinds = new Set(kinds); sync(); onChange(); };

  togglePopover(anchor, boxes, () => el('div', { class: 'bz-menu', role: 'dialog', 'aria-label': 'Comptes affichés' },
    el('div', { class: 'bz-menu-title', text: 'Comptes affichés' }),
    USER_KINDS.map(([kind, label]) => {
      const box = el('input', { type: 'checkbox', value: kind, checked: state.userKinds.has(kind) });
      box.addEventListener('change', () => {
        if (box.checked) state.userKinds.add(kind); else state.userKinds.delete(kind);
        onChange();
      });
      boxes.push(box);
      return el('label', { class: 'bz-check' }, box,
        el('span', { text: label }),
        el('span', { class: 'bz-check-count', text: String(counts[kind]) }));
    }),
    el('div', { class: 'bz-menu-foot' },
      (() => { const b = el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Tout cocher', onclick: () => setAll(USER_KINDS.map(([k]) => k)) }); boxes.push(b); return b; })(),
      (() => { const b = el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Par défaut', onclick: () => setAll(DEFAULT_KINDS) }); boxes.push(b); return b; })()
    )
  ));
}

function renderUsers() {
  const search = el('input', { class: 'bz-input', type: 'search', value: state.q, placeholder: 'Rechercher un pseudo ou une adresse…', 'aria-label': 'Rechercher un compte', style: { flex: '1', minWidth: '200px' } });
  search.addEventListener('input', () => { state.q = search.value; update(); });

  const phone = PHONE.matches;
  const filterLabel = el('span', { class: phone ? 'bz-sr' : null });
  const filterDot = el('span', { class: 'adm-filter-dot', hidden: true });
  const filter = phone
    ? el('button', { class: 'bz-filter-btn adm-filter-icon', type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', title: 'Choisir les comptes affichés' }, icon('filter', 18), filterDot, filterLabel)
    : el('button', { class: 'bz-input bz-filter-btn', type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', title: 'Choisir les comptes affichés' }, filterLabel, caretIcon());
  filter.addEventListener('click', () => openKindsList(filter, update));

  // Android ou iPhone (15/11/2026) : à côté du filtre des catégories, pas
  // dedans, parce que c'est le tri qu'on fait le plus pendant la bêta.
  const withPlatforms = hasPlatformData(state.users);
  const platforms = platformFilter((value) => { state.userPlatform = value; update(); });

  const count = el('span', { class: 'bz-small bz-muted adm-count', style: { whiteSpace: 'nowrap' } });
  const tbody = el('tbody');
  const cards = el('div', { class: 'bz-cards' });
  const empty = el('p', { class: 'bz-small bz-muted adm-empty', style: { padding: '20px 16px', margin: '0', textAlign: 'center' } });

  // Redessine les lignes, le compteur et le libellé du bouton, sans toucher au
  // reste : la recherche garde son focus, la liste à cocher reste ouverte.
  function update() {
    const q = state.q.trim().toLowerCase();
    const matching = state.users.filter((u) =>
      !q || (u.pseudo || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q));
    const kept = matching.filter((u) => state.userKinds.has(userKind(u)));
    // Les totaux du filtre par téléphone portent sur ce que la recherche et
    // les catégories laissent : un chiffre qu'un clic retrouve à l'identique.
    platforms.set(state.userPlatform, platformCounts(kept));
    const shown = state.userPlatform ? kept.filter((u) => onPlatform(u, state.userPlatform)) : kept;
    const hidden = matching.length - kept.length;
    filterLabel.textContent = kindsLabel(state.userKinds);
    // Un point sur le filtre dès qu'on s'écarte du réglage par défaut.
    filterDot.hidden = state.userKinds.size === DEFAULT_KINDS.length && DEFAULT_KINDS.every((k) => state.userKinds.has(k));
    count.textContent = shown.length + (shown.length > 1 ? ' comptes' : ' compte') + (hidden ? ' · ' + hidden + (hidden > 1 ? ' masqués' : ' masqué') : '');
    if (phone) put(clear(cards), shown.map(userLine));
    else put(clear(tbody), shown.map(userRow));
    empty.hidden = shown.length > 0;
    empty.textContent = state.userKinds.size ? 'Aucun compte ne correspond.' : 'Aucune catégorie cochée.';
  }
  update();

  if (phone) {
    search.style.minWidth = '0';
    return el('div', { class: 'adm-users-phone' },
      el('div', { class: 'adm-toolbar' }, search, filter),
      withPlatforms ? platforms.node : null,
      el('div', { class: 'adm-count' }, count),
      el('section', { class: 'bz-card adm-ulist' }, cards, empty)
    );
  }

  return el('section', { class: 'bz-card', style: { padding: '0', overflow: 'hidden', marginTop: '16px' } },
    el('div', { class: 'bz-row adm-users-bar', style: { padding: '14px 16px', borderBottom: '1px solid var(--line)' } },
      search, filter, withPlatforms ? platforms.node : null, count
    ),
    // Téléphone : des fiches. Un tableau de neuf colonnes cachait le statut et le
    // bouton « … » derrière un défilement horizontal.
    phone ? cards : el('div', { class: 'bz-table-wrap' },
      el('table', { class: 'bz-table is-compact', style: { minWidth: (hasPassData(state.users) ? 1220 : 1040) + (withPlatforms ? 110 : 0) + 'px' } },
        el('thead', {}, el('tr', {},
          el('th', { text: 'Membre' }), el('th', { text: 'Inscription' }),
          el('th', { text: 'Âge déclaré' }), el('th', { text: 'Déclaré le' }), el('th', { text: 'Dernière utilisation' }),
          withPlatforms ? el('th', { text: 'Appli · Profil', title: 'Le téléphone sur lequel le compte utilise l’appli des magasins, et son réglage « Profil public »' }) : null,
          hasPassData(state.users) ? el('th', { text: 'Boostz Pass' }) : null,
          el('th', { style: { textAlign: 'center' }, text: 'Reçus' }), el('th', { style: { textAlign: 'center' }, text: 'Émis' }),
          el('th', { text: 'Statut' }), el('th', { style: { textAlign: 'right' } }, el('span', { class: 'bz-sr', text: 'Actions' }))
        )),
        tbody
      )
    ),
    empty
  );
}

// Téléphone : une ligne par compte. Toucher la ligne ouvre sa fiche, qui porte
// tout le détail et les actions. La fiche d'avant tenait 230 px par compte.
function userLine(u) {
  const name = nameOf(u);
  const age = u.declared_age ?? u.current_age;
  const meta = u.deleted ? 'Compte supprimé' : [
    age !== null && age !== undefined ? age + ' ans' : 'âge non déclaré',
    u.last_app_seen_at ? 'vu ' + sinceFr(u.last_app_seen_at) : 'jamais vu dans l’app',
    u.reports_received ? u.reports_received + ' signalement' + (u.reports_received > 1 ? 's' : '') : null,
    passSummary(u.boostz_pass) && passSummary(u.boostz_pass).active ? 'Pass ' + passSummary(u.boostz_pass).planLabel.toLowerCase() : null
  ].filter(Boolean).join(' · ');
  const row = el('button', {
    class: 'bz-cardrow adm-urow' + (u.deleted ? ' is-deleted' : (u.banned_at ? ' is-banned' : '')),
    type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': 'Fiche de ' + name
  },
  el('span', { class: 'bz-avatar', 'aria-hidden': 'true', text: initialOf(u) }),
  el('span', { class: 'adm-urow-main' },
    el('span', { class: 'adm-urow-top' }, el('b', { text: u.pseudo || '—' }), el('span', { class: 'bz-cardrow-pills' }, statusPills(u))),
    el('span', { class: 'adm-urow-mail', text: u.email }),
    el('span', { class: 'adm-urow-meta' + (u.reports_received >= 3 ? ' is-alert' : ''), text: meta })
  ),
  el('span', { class: 'adm-urow-chev' }, icon('chevron', 16)));
  row.addEventListener('click', () => openUserSheet(row, u));
  return row;
}

function openUserSheet(anchor, u) {
  const name = nameOf(u);
  const items = userMenuItems(u);
  const buttons = [];
  const received = el('span', { style: { fontWeight: '700', color: u.reports_received >= 3 ? 'var(--text-danger)' : 'inherit' }, text: u.reports_received + ' reçu' + (u.reports_received > 1 ? 's' : '') });
  togglePopover(anchor, buttons, () => el('div', { class: 'bz-menu adm-usheet', role: 'dialog', 'aria-label': 'Fiche de ' + name },
    el('div', { class: 'bz-menu-account' },
      el('span', { class: 'bz-avatar is-lg', 'aria-hidden': 'true', text: initialOf(u) }),
      el('span', { style: { minWidth: '0', flex: '1' } }, el('b', { text: u.pseudo || '—' }), el('span', { text: u.email })),
      el('div', { class: 'bz-cardrow-pills adm-usheet-pills' }, statusPills(u))
    ),
    el('dl', { class: 'bz-dl adm-usheet-dl' },
      el('div', {}, el('dt', { text: 'Âge déclaré' }), dd2(ageInfo(u))),
      el('div', {}, el('dt', { text: 'Déclaré le' }), dd2(declaredAtInfo(u))),
      el('div', {}, el('dt', { text: 'Dernière utilisation' }), dd2(lastSeenInfo(u))),
      el('div', {}, el('dt', { text: 'Inscription' }), dd2([dateShort(u.created_date)])),
      hasPlatformData(state.users) ? el('div', {}, el('dt', { text: 'Appli' }), dd2(platformInfo(u))) : null,
      hasPlatformData(state.users) ? el('div', {}, el('dt', { text: 'Profil' }), dd2(profileInfo(u))) : null,
      el('div', { class: 'is-full' }, el('dt', { text: 'Signalements' }), dd2([el('span', {}, received, ' · ' + u.reports_sent + ' émis')])),
      u.banned_reason && !u.deleted ? el('div', { class: 'is-full' }, el('dt', { text: 'Motif de la sanction' }), dd2([u.banned_reason + (u.banned_until ? ' (jusqu’au ' + dateShort(u.banned_until) + ')' : '')])) : null,
      hasPassData(state.users) ? el('div', { class: 'is-full' }, el('dt', { text: 'Boostz Pass' }), dd2(passInfo(u))) : null
    ),
    items.length ? el('div', { class: 'adm-usheet-label', text: 'Actions' }) : null,
    items.map((it) => {
      const b = el('button', {
        class: 'bz-menu-item is-' + it.tone, type: 'button', role: 'menuitem', disabled: !!it.why,
        onclick: () => { closePopover(); it.run(); }
      },
      el('span', { class: 'bz-menu-label', text: it.label }),
      it.why ? el('span', { class: 'bz-menu-why', text: it.why }) : null);
      buttons.push(b);
      return b;
    })
  ));
}

function moreButton(u) {
  const name = u.pseudo || u.email || 'ce compte';
  const more = el('button', {
    class: 'bz-more',
    type: 'button',
    'aria-haspopup': 'menu',
    'aria-expanded': 'false',
    'aria-label': 'Actions pour ' + name,
    title: 'Actions'
  }, dotsIcon());
  more.addEventListener('click', () => openActionMenu(more, name, userMenuItems(u)));
  return more;
}

function userCard(u) {
  const received = el('span', { style: { fontWeight: '700', color: u.reports_received >= 3 ? 'var(--text-danger)' : 'inherit' }, text: u.reports_received + ' reçu' + (u.reports_received > 1 ? 's' : '') });
  return el('article', { class: 'bz-cardrow' + (u.deleted ? ' is-deleted' : (u.banned_at ? ' is-banned' : '')) },
    el('div', { class: 'bz-cardrow-head' },
      el('span', { class: 'bz-avatar', 'aria-hidden': 'true', text: initialOf(u) }),
      el('div', { class: 'bz-cardrow-name' },
        el('b', { text: u.pseudo || '—' }),
        el('span', { text: u.email }),
        el('div', { class: 'bz-cardrow-pills' }, statusPills(u))
      ),
      u.deleted ? null : moreButton(u)
    ),
    el('dl', { class: 'bz-dl' },
      el('div', {}, el('dt', { text: 'Âge déclaré' }), dd2(ageInfo(u))),
      el('div', {}, el('dt', { text: 'Déclaré le' }), dd2(declaredAtInfo(u))),
      el('div', {}, el('dt', { text: 'Dernière utilisation' }), dd2(lastSeenInfo(u))),
      el('div', {}, el('dt', { text: 'Inscription' }), dd2([dateShort(u.created_date)])),
      el('div', { class: 'is-full' }, el('dt', { text: 'Signalements' }), dd2([el('span', {}, received, ' · ' + u.reports_sent + ' émis')])),
      u.banned_reason && !u.deleted ? el('div', { class: 'is-full' }, el('dt', { text: 'Motif de la sanction' }), dd2([u.banned_reason + (u.banned_until ? ' (jusqu’au ' + dateShort(u.banned_until) + ')' : '')])) : null
    )
  );
}

function userRow(u) {
  const more = moreButton(u);
  return el('tr', { class: u.deleted ? 'is-deleted' : (u.banned_at ? 'is-banned' : '') },
    el('td', {},
      el('div', { class: 'bz-row', style: { gap: '9px', flexWrap: 'nowrap' } },
        el('span', { class: 'bz-avatar', 'aria-hidden': 'true', text: initialOf(u) }),
        el('div', { style: { minWidth: '0' } },
          el('b', { style: { fontFamily: 'var(--font-ui)', display: 'block', whiteSpace: 'nowrap' }, text: u.pseudo || '—' }),
          el('span', { class: 'bz-tiny', title: u.email, style: { display: 'block', whiteSpace: 'nowrap', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis' }, text: u.email })
        )
      )
    ),
    cell2([el('span', { class: 'bz-muted', text: dateShort(u.created_date) })]),
    cell2(ageInfo(u)),
    cell2(declaredAtInfo(u)),
    cell2(lastSeenInfo(u)),
    hasPlatformData(state.users) ? cell2(appInfo(u)) : null,
    hasPassData(state.users) ? cell2(passInfo(u)) : null,
    el('td', { style: { textAlign: 'center', fontWeight: '700', color: u.reports_received >= 3 ? 'var(--text-danger)' : 'var(--text-muted)' }, text: String(u.reports_received) }),
    el('td', { style: { textAlign: 'center' }, class: 'bz-muted', text: String(u.reports_sent) }),
    el('td', {}, el('div', { class: 'bz-row', style: { gap: '5px' } }, statusPills(u)), u.banned_reason && !u.deleted ? el('div', { class: 'bz-tiny', title: u.banned_reason, style: { marginTop: '4px', maxWidth: '170px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, text: 'Motif : ' + u.banned_reason }) : null),
    el('td', { style: { textAlign: 'right' } }, u.deleted ? el('span', { class: 'bz-tiny', text: '—' }) : more)
  );
}

// ---------- Onglet Signalements ----------
function renderReports() {
  const narrow = NARROW.matches;
  const showList = !narrow || state.pane !== 'report';
  const showDetail = !narrow || state.pane === 'report';
  const list = el('div', { class: 'adm-list' });
  for (const r of state.reports) {
    list.append(el('button', {
      class: 'adm-item', type: 'button', 'aria-current': r.id === state.reportId ? 'true' : 'false',
      onclick: () => { state.reportId = r.id; openPane('report'); render(); paneTop(); }
    },
    el('div', { class: 'bz-row', style: { gap: '8px' } },
      el('b', { style: { fontFamily: 'var(--font-ui)', fontSize: '12.5px' }, text: REASONS[r.reason] || r.reason }),
      pill(REPORT_STATUS, r.status),
      el('span', { class: 'adm-date', text: dateShort(r.created_date) })
    ),
    el('div', { class: 'bz-small', style: { marginTop: '7px', color: 'var(--text-muted)' } },
      'par ', el('b', { style: { color: 'var(--text)' }, text: r.reporter.pseudo || '—' }),
      ' → ', el('b', { style: { color: 'var(--text-danger)' }, text: r.reported.pseudo || '—' }))
    ));
  }
  if (!state.reports.length) list.append(el('p', { class: 'bz-small bz-muted', style: { padding: '16px', margin: '0' }, text: 'Aucun signalement. Bonne nouvelle.' }));

  const r = state.reports.find((x) => x.id === state.reportId);
  const detail = el('div', { class: 'bz-card adm-detail' });
  if (!r) {
    detail.append(el('p', { class: 'bz-small bz-muted', style: { margin: '0' }, text: 'Sélectionne un signalement pour voir le détail.' }));
  } else {
    const isSuper = !!state.me.is_super_admin;
    const target = state.users.find((u) => u.id === r.reported.id);
    const line = (label, value) => el('div', { class: 'adm-line' }, el('span', { class: 'bz-muted', text: label }), el('b', {}, value));
    const setStatus = (status, label) => run(async () => {
      await call(`/admin/reports/${r.id}`, { method: 'PATCH', body: { status } });
      await after('Signalement ' + shortId(r.id) + ' : ' + label + '.', loadReports);
    });
    const statusBtn = (status, label, tone) => el('button', {
      class: 'bz-btn is-sm is-' + tone, type: 'button', text: label, disabled: r.status === status,
      onclick: () => setStatus(status, label.toLowerCase())
    });
    // Masquer un contenu de boutique se motive (conditions des boutiques,
    // art. 10, 19/10/2026) : le serveur refuse sans motif, et l'envoie aux
    // gérants de la boutique, dans l'appli et par courriel.
    const shopHideFields = [{ name: 'reason', label: 'Motif (envoyé aux gérants de la boutique)', type: 'textarea', required: true, placeholder: 'Ex. : propos injurieux envers l’auteur de l’avis.' }];
    // Une réponse de boutique signalée se masque d'ici ; la réafficher se fait
    // depuis la fiche de la boutique (onglet Boutiques › Annuaire).
    const hideReply = async () => {
      const values = await ask({
        title: 'Masquer cette réponse',
        text: 'Les membres ne la verront plus. Les gérants la voient encore, marquée comme masquée, et ne peuvent plus la modifier. Ils reçoivent le motif.',
        fields: shopHideFields,
        confirmLabel: 'Masquer', tone: 'red'
      });
      if (!values) return;
      run(async () => {
        await call('/admin/venues/replies/' + r.context_id, { method: 'PATCH', body: { hidden: true, reason: values.reason } });
        await after('Réponse masquée.', loadReports);
      });
    };
    // Un événement signalé se masque d'ici ; le réafficher se fait depuis la
    // fiche de la boutique (onglet Boutiques › Annuaire).
    const hideEvent = async () => {
      const values = await ask({
        title: 'Masquer cet événement',
        text: 'Les membres ne le verront plus, ni sur la fiche ni dans les Tournois du département. Ses gérants le voient encore, marqué comme masqué, et ne peuvent plus le modifier ; ils reçoivent le motif. ' + (inSeries ? 'Seule cette date est masquée : les autres dates de la série restent, et l’avis de la série, envoyé une seule fois, ne change pas.' : 'La notification déjà reçue par les membres devient « événement masqué » ; un e-mail déjà parti ne se rappelle pas.'),
        fields: shopHideFields,
        confirmLabel: 'Masquer', tone: 'red'
      });
      if (!values) return;
      run(async () => {
        await call('/admin/venues/events/' + encodeURIComponent(r.context_id), { method: 'PATCH', body: { hidden: true, reason: values.reason } });
        await after('Événement masqué.', loadReports);
      });
    };
    // La présentation ou le message épinglé d'une boutique (24/12/2026) : l'id du
    // signalement est celui de la boutique. Le gérant peut en écrire un autre,
    // qui s'affichera ; réafficher celui-ci se fait depuis la fiche (Annuaire).
    const textField = { venue_description: 'description', venue_pinned: 'pinned_message' }[r.context_type] || null;
    const textHidden = !!textField && typeof r.content === 'string' && r.content.startsWith('[Masqué]');
    const hideText = async () => {
      const values = await ask({
        title: textField === 'description' ? 'Masquer cette présentation' : 'Masquer ce message épinglé',
        text: 'Les membres ne le liront plus. Les gérants le voient encore, marqué comme masqué, et peuvent en écrire un autre. Ils reçoivent le motif.',
        fields: shopHideFields,
        confirmLabel: 'Masquer', tone: 'red'
      });
      if (!values) return;
      run(async () => {
        await call('/admin/venues/' + encodeURIComponent(r.context_id) + '/texts', { method: 'PATCH', body: { field: textField, hidden: true, reason: values.reason } });
        await after('Texte masqué.', loadReports);
      });
    };
    // Date d'une série : le texte signalé porte la marque du serveur. Masquer la
    // date ne retire que cette date ; la série entière se masque d'un second geste.
    const inSeries = r.context_type === 'venue_event' && typeof r.content === 'string' && r.content.includes('[Date d’une série');
    const alreadyHidden = r.context_type === 'venue_event' && typeof r.content === 'string' && r.content.startsWith('[Masqué]');
    const seriesHidden = inSeries && r.content.includes('[Série masquée]');
    const hideSeries = async () => {
      const values = await ask({
        title: 'Masquer toute la série',
        text: 'Les membres ne verront plus aucune date de cette série, ni sur la fiche ni dans les Tournois du département, et aucune date ne s’ajoute. Ses gérants la voient encore, marquée comme masquée, et ne peuvent plus la modifier ; ils reçoivent le motif. La notification déjà reçue par les membres devient « événement masqué » ; un e-mail déjà parti ne se rappelle pas.',
        fields: shopHideFields,
        confirmLabel: 'Masquer la série', tone: 'red'
      });
      if (!values) return;
      run(async () => {
        await call('/admin/venues/events/' + encodeURIComponent(r.context_id), { method: 'PATCH', body: { hidden: true, scope: 'series', reason: values.reason } });
        await after('Série masquée.', loadReports);
      });
    };
    // Masquer un contenu de membre en motivant la décision (lot 4) : il
    // disparaît pour tous, son auteur reçoit la décision, et les signalements
    // ouverts sur ce contenu sont tranchés, leurs auteurs prévenus.
    const moderable = MODERATED.includes(r.context_type);
    const contentHidden = typeof r.content === 'string' && r.content.startsWith('[Masqué]');
    const hideContent = () => run(async () => {
      const rules = await moderationRules();
      const values = await ask({
        title: 'Masquer ce contenu',
        text: 'Il disparaît pour tous les membres, son auteur compris. ' + DECISION_NOTE + ' Les signalements ouverts sur ce contenu sont tranchés, et leurs auteurs prévenus.',
        fields: decisionFields(rules),
        confirmLabel: 'Masquer', tone: 'red'
      });
      if (!values) return;
      await call('/admin/moderation/decisions', { method: 'POST', body: { ...values, context_type: r.context_type, context_id: r.context_id, report_id: r.id } });
      await after('Contenu masqué, décision envoyée au membre.', loadReports);
    });
    // Annuler la décision : contestation admise, ou erreur.
    const restoreContent = () => run(async () => {
      const values = await ask({
        title: 'Rétablir ce contenu',
        text: 'La décision est annulée : le contenu redevient visible, et son auteur en est prévenu.',
        fields: [{ name: 'reason', label: 'Motif de l’annulation (envoyé au membre)', type: 'textarea', placeholder: 'Ex. : contestation admise.' }],
        confirmLabel: 'Rétablir', tone: 'green'
      });
      if (!values) return;
      await call('/admin/moderation/decisions/' + encodeURIComponent(r.decision_id) + '/revoke', { method: 'POST', body: { reason: values.reason } });
      await after('Contenu rétabli, membre prévenu.', loadReports);
    });
    // Annuler la décision ne rétablit ce contenu que si c'est lui qu'elle a
    // masqué. Tranché par une sanction de compte, le même geste lèverait la
    // sanction : on passe par les décisions du compte. Un serveur d'avant ne dit
    // pas ce que la décision a fait, et le bouton reste comme il était.
    const canRestore = contentHidden && !!r.decision_id && !r.decision_revoked && (!r.decision_measure || r.decision_measure === 'hide_content');
    // La copie prise au moment du signalement : ce que le signalant a vraiment lu.
    const showCopy = !!r.content_excerpt && (r.content_deleted || r.content_changed);
    const cannotAct = r.reported.deleted ? 'Ce compte est supprimé.' : null;
    const banWhy = cannotAct || (r.reported.banned_at ? 'Déjà banni.' : null) || (r.reported.is_super_admin ? 'Retire-lui d’abord le rang de super admin.' : null) || (isSuper ? null : SUPER_ONLY);

    put(detail,
      PHONE.matches ? null : el('div', { class: 'bz-row' }, el('b', { style: { fontFamily: 'var(--font-display)', fontSize: '16px' }, text: 'Signalement ' + shortId(r.id) }), pill(REPORT_STATUS, r.status)),
      el('div', { class: 'bz-stack', style: { gap: '8px', marginTop: '14px' } },
        line('Date', dateTime(r.created_date)),
        line('Motif', REASONS[r.reason] || r.reason),
        line('Signalant', (r.reporter.pseudo || '—') + (r.reporter.email ? ' · ' + r.reporter.email : '')),
        line('Signalé', el('span', { style: { color: 'var(--text-danger)' }, text: (r.reported.pseudo || '—') + ' · signalé ' + r.reported.reports_received + ' fois' + (r.reported.banned_at ? ' · banni' : '') + (r.reported.deleted ? ' · supprimé' : '') })),
        line('Contexte', r.context_type ? (CONTEXTS[r.context_type] || r.context_type) : 'Le membre, sans contenu précis')
      ),
      el('div', { class: 'adm-quote' },
        el('span', { class: 'bz-eyebrow', text: 'Commentaire du signalant' }),
        el('p', { text: r.description || '—' })
      ),
      showCopy ? el('div', { class: 'adm-quote is-red' },
        el('span', { class: 'bz-eyebrow', style: { color: 'var(--text-danger)' }, text: 'Contenu au moment du signalement' }),
        el('p', { text: r.content_excerpt })
      ) : null,
      r.content ? el('div', { class: showCopy ? 'adm-quote' : 'adm-quote is-red' },
        el('span', { class: 'bz-eyebrow', style: showCopy ? {} : { color: 'var(--text-danger)' }, text: showCopy ? 'Contenu actuel, modifié depuis' : 'Contenu signalé' }),
        el('p', { text: r.content })
      ) : null,
      r.content_deleted ? el('p', { class: 'bz-small bz-muted', style: { margin: '10px 0 0' }, text: 'Le contenu signalé a été supprimé depuis.' + (showCopy ? '' : ' Aucune copie n’en a été gardée.') }) : null,
      el('div', { class: 'bz-row adm-actions', style: { marginTop: '16px', gap: '7px' } },
        el('button', { class: 'bz-btn is-violet', type: 'button', text: 'Avertir', disabled: !!cannotAct || !target, title: cannotAct || '', onclick: () => target && userActs.warn(target, r.id) }),
        el('button', { class: 'bz-btn is-red', type: 'button', text: 'Suspendre ou bannir', disabled: !!banWhy || !target, title: banWhy || '', onclick: () => target && userActs.ban(target, r.id) }),
        moderable ? (canRestore
          ? el('button', { class: 'bz-btn is-green', type: 'button', text: 'Rétablir le contenu', onclick: restoreContent })
          : el('button', { class: 'bz-btn is-red', type: 'button', text: 'Masquer le contenu', disabled: !!r.content_deleted || contentHidden, title: contentHidden ? 'Ce contenu est déjà masqué.' : '', onclick: hideContent })) : null,
        el('button', { class: 'bz-btn', type: 'button', text: 'Décisions du compte', disabled: !!cannotAct || !target, title: cannotAct || '', onclick: () => target && userActs.decisions(target) }),
        r.context_type === 'venue_review_reply' ? el('button', { class: 'bz-btn is-red', type: 'button', text: 'Masquer la réponse', disabled: !!r.content_deleted, onclick: hideReply }) : null,
        textField ? el('button', { class: 'bz-btn is-red', type: 'button', text: 'Masquer ce texte', disabled: !!r.content_deleted || textHidden, title: textHidden ? 'Ce texte est déjà masqué.' : '', onclick: hideText }) : null,
        r.context_type === 'venue_event' ? el('button', { class: 'bz-btn is-red', type: 'button', text: 'Masquer l’événement', disabled: !!r.content_deleted || alreadyHidden, title: alreadyHidden ? 'Cet événement est déjà masqué.' : '', onclick: hideEvent }) : null,
        inSeries ? el('button', { class: 'bz-btn is-red', type: 'button', text: 'Masquer toute la série', disabled: !!r.content_deleted || seriesHidden, title: seriesHidden ? 'Cette série est déjà masquée.' : '', onclick: hideSeries }) : null
      ),
      moderable && contentHidden && !canRestore ? el('p', { class: 'bz-tiny bz-muted', style: { margin: '8px 0 0' }, text: 'Ce contenu est déjà masqué. Pour le rétablir, annule la décision qui l’a masqué dans « Décisions du compte ».' }) : null,
      el('div', { class: 'bz-row adm-status', style: { marginTop: '10px', gap: '6px' } },
        el('span', { class: 'bz-tiny', text: 'Statut :' }),
        statusBtn('INVESTIGATING', 'En cours', 'violet'),
        statusBtn('RESOLVED', 'Traité', 'green'),
        statusBtn('DISMISSED', 'Classé sans suite', 'grey'),
        statusBtn('OPEN', 'Rouvrir', 'grey')
      ),
      // L'article 16 du DSA : l'auteur du signalement apprend la suite donnée.
      el('p', { class: 'bz-tiny bz-muted', style: { margin: '8px 0 0' }, text: '« Traité » et « Classé sans suite » préviennent le signalant de la suite donnée.' })
    );
  }

  return el('div', { class: 'adm-split' },
    showList ? el('section', { class: 'bz-card adm-list-card' },
      el('div', { class: 'adm-list-head', text: 'Signalements · ' + state.reports.length }),
      list
    ) : null,
    showDetail && narrow ? (PHONE.matches && r
      ? paneHead('Tous les signalements', 'Signalement ' + shortId(r.id), REASONS[r.reason] || r.reason, pill(REPORT_STATUS, r.status))
      : backButton('Tous les signalements')) : null,
    showDetail ? detail : null
  );
}

// ---------- Onglet Support ----------
async function openTicket(id) {
  const opening = state.pane !== 'ticket' || state.ticketId !== id;
  state.ticketId = id;
  state.ticket = null;
  openPane('ticket');
  render();
  if (opening) paneTop();
  try {
    // Ouvrir, c'est prendre en charge : le serveur passe le ticket en cours et
    // l'écrit dans le fil du membre.
    const { ticket } = await call(`/admin/support/tickets/${id}`);
    state.ticket = ticket;
    await loadTickets();
  } catch (e) {
    toast(e.message, 'err');
  }
  render();
}

function renderSupport() {
  const narrow = NARROW.matches;
  const showList = !narrow || state.pane !== 'ticket';
  const showDetail = !narrow || state.pane === 'ticket';
  const filterBtn = (value, label, count) => el('button', {
    class: 'bz-tab', type: 'button', role: 'tab', 'aria-selected': String(state.ticketFilter === value),
    onclick: async () => {
      state.ticketFilter = value;
      try { await loadTickets(); } catch (e) { toast(e.message, 'err'); }
      render();
    }
  }, label, count === null ? null : el('span', { class: 'bz-count', text: String(count) }));

  const c = state.ticketCounts;
  const filters = el('div', { class: 'bz-tabs', role: 'tablist', 'aria-label': 'Filtrer les tickets', style: { marginTop: '16px' } },
    filterBtn('', 'Tous', null),
    filterBtn('PENDING', 'En attente', c.PENDING),
    filterBtn('OPEN', 'En cours', c.OPEN),
    filterBtn('CLOSED', 'Clôturés', c.CLOSED)
  );

  const list = el('div', { class: 'adm-list' });
  for (const t of state.tickets) {
    list.append(el('button', {
      class: 'adm-item', type: 'button', 'aria-current': t.id === state.ticketId ? 'true' : 'false',
      onclick: () => openTicket(t.id)
    },
    el('div', { class: 'bz-row', style: { gap: '8px' } },
      t.has_unread ? el('span', { class: 'bz-dot', title: 'Nouveau message du membre' }) : null,
      el('b', { style: { fontFamily: 'var(--font-ui)', fontSize: '12.5px', flex: '1', minWidth: '0', overflowWrap: 'anywhere' }, text: t.subject }),
      pill(TICKET_STATUS, t.status)
    ),
    el('div', { class: 'bz-small bz-muted', style: { marginTop: '5px' } },
      el('span', { text: (t.user.pseudo || t.user.email || '—') + ' · ' + t.topic_label + ' · ' + t.age })
    )
    ));
  }
  if (!state.tickets.length) list.append(el('p', { class: 'bz-small bz-muted', style: { padding: '16px', margin: '0' }, text: 'Aucun ticket dans cette file.' }));

  const t = state.ticket;
  if (PHONE.matches && showDetail) return renderTicketChat(t);
  const detail = el('div', { class: 'bz-card adm-detail' });
  if (!state.ticketId) {
    detail.append(el('p', { class: 'bz-small bz-muted', style: { margin: '0' }, text: 'Sélectionne un ticket pour ouvrir la conversation. L’ouvrir le prend en charge.' }));
  } else if (!t) {
    detail.append(el('div', { class: 'bz-skeleton', style: { height: '140px' } }));
  } else {
    const setStatus = (status) => run(async () => {
      const { ticket } = await call(`/admin/support/tickets/${t.id}`, { method: 'PATCH', body: { status } });
      state.ticket = ticket;
      await loadTickets();
      render();
      toast('Ticket ' + shortId(t.id) + ' : ' + TICKET_STATUS[status][0].toLowerCase() + '.');
    });
    const statusRow = el('div', { class: 'bz-row adm-status', style: { gap: '6px', marginTop: '10px' } },
      ...['PENDING', 'OPEN', 'CLOSED'].map((s) => el('button', {
        class: 'bz-btn is-sm' + (t.status === s ? ' is-violet' : ''), type: 'button', text: TICKET_STATUS[s][0],
        disabled: t.status === s, onclick: () => setStatus(s)
      }))
    );
    const thread = el('div', { class: 'bz-thread adm-thread' });
    for (const m of t.messages || []) {
      if (m.kind === 'system') {
        thread.append(el('span', { class: 'bz-system', text: m.body + ' · ' + dateShort(m.created_date) }));
        continue;
      }
      const mine = m.kind === 'support';
      thread.append(el('div', { class: 'bz-bubble-wrap' + (mine ? ' is-mine' : '') },
        el('span', { class: 'bz-bubble-meta', text: (mine ? 'Support boostZ' : (t.user.pseudo || 'Membre')) + ' · ' + dateTime(m.created_date) }),
        m.body ? el('span', { class: 'bz-bubble', text: m.body }) : null,
        thumbs(m.images)
      ));
    }
    const reply = el('textarea', { class: 'bz-input', rows: '3', maxlength: '4000', 'aria-label': 'Réponse au membre', placeholder: 'Répondre au membre…' });
    const send = el('button', { class: 'bz-btn is-violet', type: 'button', text: 'Envoyer' });
    send.addEventListener('click', () => run(async () => {
      if (!reply.value.trim()) return toast('Écris une réponse.', 'err');
      send.disabled = true;
      await call(`/admin/support/tickets/${t.id}/messages`, { method: 'POST', body: { message: reply.value.trim() } });
      const { ticket } = await call(`/admin/support/tickets/${t.id}`);
      state.ticket = ticket;
      await loadTickets();
      render();
      toast('Réponse envoyée.');
    }));
    const ctx = t.context || {};
    const ctxText = [ctx.app_version && 'app ' + ctx.app_version, ctx.platform, ctx.os_version && 'OS ' + ctx.os_version, ctx.update_id && 'OTA ' + String(ctx.update_id).slice(0, 8)].filter(Boolean).join(' · ');

    put(detail,
      el('div', { class: 'bz-row' },
        el('b', { style: { fontFamily: 'var(--font-display)', fontSize: '15px', flex: '1', minWidth: '0', overflowWrap: 'anywhere' }, text: t.subject }),
        pill(TICKET_STATUS, t.status)),
      el('div', { class: 'bz-small bz-muted', style: { marginTop: '4px' } },
        el('span', { text: (t.user.pseudo || '—') + ' · ' + (t.user.email || '') + ' · ' + t.topic_label + (t.when_label ? ' · ' + t.when_label : '') })),
      statusRow,
      t.automatic_analysis ? analysisPanel(t.automatic_analysis) : null,
      el('div', { class: 'adm-quote' },
        el('span', { class: 'bz-eyebrow', text: 'Demande' }),
        el('p', { text: t.description }),
        t.steps ? el('p', { class: 'bz-muted', text: 'Étapes : ' + t.steps }) : null,
        thumbs(t.images),
        ctxText ? el('p', { class: 'bz-tiny', text: ctxText }) : null
      ),
      thread,
      el('div', { class: 'bz-stack', style: { gap: '8px', marginTop: '12px' } }, reply, el('div', { class: 'bz-row bz-actions' }, send))
    );
  }

  return el('div', {},
    showList ? filters : null,
    el('div', { class: 'adm-split', style: { marginTop: '12px' } },
      showList ? el('section', { class: 'bz-card adm-list-card' },
        el('div', { class: 'adm-list-head', text: 'Tickets · ' + state.tickets.length }),
        list) : null,
      showDetail && narrow ? backButton('Tous les tickets') : null,
      showDetail ? detail : null
    )
  );
}

// Téléphone : la conversation d'un ticket comme une messagerie. En-tête collé
// avec retour et statut, la demande en tête du fil, et la zone de réponse
// collée au bas de l'écran avec un bouton d'envoi rond, comme dans l'app.
function renderTicketChat(t) {
  if (!t) {
    return el('div', { class: 'adm-chat' },
      paneHead('Tous les tickets', 'Chargement…', null, null),
      el('div', { class: 'bz-skeleton', style: { height: '140px', marginTop: '12px' } })
    );
  }
  const statusBtn = el('button', { class: 'adm-status-btn', type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': 'Changer le statut du ticket' },
    pill(TICKET_STATUS, t.status));
  statusBtn.addEventListener('click', () => {
    const buttons = [];
    togglePopover(statusBtn, buttons, () => el('div', { class: 'bz-menu', role: 'menu', 'aria-label': 'Statut du ticket' },
      el('div', { class: 'bz-menu-title', text: 'Statut du ticket' }),
      ['PENDING', 'OPEN', 'CLOSED'].map((s) => {
        const b = el('button', {
          class: 'bz-menu-item', type: 'button', role: 'menuitem', disabled: t.status === s,
          onclick: () => {
            closePopover();
            run(async () => {
              const { ticket } = await call(`/admin/support/tickets/${t.id}`, { method: 'PATCH', body: { status: s } });
              state.ticket = ticket;
              await loadTickets();
              render();
              toast('Ticket ' + shortId(t.id) + ' : ' + TICKET_STATUS[s][0].toLowerCase() + '.');
            });
          }
        }, el('span', { class: 'bz-menu-label', text: TICKET_STATUS[s][0] }), t.status === s ? el('span', { class: 'bz-menu-why', text: 'Statut actuel' }) : null);
        buttons.push(b);
        return b;
      })
    ));
  });

  const ctx = t.context || {};
  const ctxText = [ctx.app_version && 'app ' + ctx.app_version, ctx.platform, ctx.os_version && 'OS ' + ctx.os_version, ctx.update_id && 'OTA ' + String(ctx.update_id).slice(0, 8)].filter(Boolean).join(' · ');
  const thread = el('div', { class: 'bz-thread adm-thread' });
  for (const m of t.messages || []) {
    if (m.kind === 'system') {
      thread.append(el('span', { class: 'bz-system', text: m.body + ' · ' + dateShort(m.created_date) }));
      continue;
    }
    const mine = m.kind === 'support';
    thread.append(el('div', { class: 'bz-bubble-wrap' + (mine ? ' is-mine' : '') },
      el('span', { class: 'bz-bubble-meta', text: (mine ? 'Support boostZ' : (t.user.pseudo || 'Membre')) + ' · ' + dateTime(m.created_date) }),
      m.body ? el('span', { class: 'bz-bubble', text: m.body }) : null,
      thumbs(m.images)
    ));
  }

  const reply = el('textarea', { class: 'adm-composer-input', rows: '1', maxlength: '4000', 'aria-label': 'Réponse au membre', placeholder: 'Répondre au membre…' });
  const send = el('button', { class: 'adm-send', type: 'button', 'aria-label': 'Envoyer la réponse', disabled: true }, icon('send', 18));
  // La zone grandit avec le texte, jusqu'à cinq lignes environ.
  reply.addEventListener('input', () => {
    reply.style.height = 'auto';
    reply.style.height = Math.min(reply.scrollHeight, 120) + 'px';
    send.disabled = !reply.value.trim();
  });
  send.addEventListener('click', () => run(async () => {
    if (!reply.value.trim()) return;
    send.disabled = true;
    await call(`/admin/support/tickets/${t.id}/messages`, { method: 'POST', body: { message: reply.value.trim() } });
    const { ticket } = await call(`/admin/support/tickets/${t.id}`);
    state.ticket = ticket;
    await loadTickets();
    render();
    // Le message envoyé est en bas du fil : on y va.
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    toast('Réponse envoyée.');
  }));

  return el('div', { class: 'adm-chat' },
    paneHead('Tous les tickets', t.subject, (t.user.pseudo || t.user.email || '—') + ' · ' + t.topic_label, statusBtn),
    t.automatic_analysis ? analysisPanel(t.automatic_analysis) : null,
    el('div', { class: 'adm-quote adm-chat-fiche' },
      el('span', { class: 'bz-eyebrow', text: 'Demande' + (t.when_label ? ' · ' + t.when_label : '') }),
      el('p', { text: t.description }),
      t.steps ? el('p', { class: 'bz-muted', text: 'Étapes : ' + t.steps }) : null,
      thumbs(t.images),
      el('p', { class: 'bz-tiny', text: [t.user.email, ctxText].filter(Boolean).join(' · ') })
    ),
    thread,
    el('div', { class: 'adm-composer' }, reply, send)
  );
}

// ---------- Onglet Idées ----------
// Les idées envoyées depuis « Proposer une idée », sur l'écran Support de l'app
// (21/09/2026). Pas de conversation : un statut, que le membre suit sous son
// idée, et un mot de l'équipe qu'il y lit. Les libellés des statuts et des
// zones viennent de l'API - le membre lit les mêmes - ; la console n'y ajoute
// que la couleur.
const IDEA_TONES = {
  NEW: 'bz-pill is-amber',
  REVIEWING: 'bz-pill is-violet',
  PLANNED: 'bz-pill is-violet',
  SHIPPED: 'bz-pill is-green',
  DECLINED: 'bz-pill is-grey'
};
const ideaPill = (x) => el('span', { class: IDEA_TONES[x.status] || 'bz-pill is-grey', text: x.status_label || x.status });

// Ne lève jamais : un échec reste dans `error`, que l'onglet affiche avec un
// bouton pour réessayer. Chargée avec tout le reste pour le badge, une panne
// des idées ne doit pas coûter à la console son bandeau d'erreur général.
async function loadIdeas() {
  const d = state.ideas;
  const seq = ++d.seq;
  d.loading = true;
  const q = [d.status && 'status=' + encodeURIComponent(d.status), d.topic && 'topic=' + encodeURIComponent(d.topic)].filter(Boolean).join('&');
  try {
    const data = await call('/admin/suggestions' + (q ? '?' + q : ''));
    if (seq !== d.seq) return;
    d.list = data.suggestions || [];
    d.counts = data.counts || {};
    d.unread = data.unread || 0;
    d.statuses = data.statuses || [];
    d.topics = data.topics || [];
    d.absent = false;
    d.error = null;
  } catch (e) {
    if (seq !== d.seq) return;
    // Une API plus ancienne que la console : l'onglet le dit calmement, comme
    // la vue Revenus, au lieu d'afficher une panne.
    if (e.status === 404) {
      d.absent = true;
      d.list = [];
    } else {
      d.error = e.message;
    }
  } finally {
    if (seq === d.seq) d.loading = false;
  }
}

async function openIdea(id) {
  const d = state.ideas;
  const opening = state.pane !== 'idea' || d.selId !== id;
  d.selId = id;
  d.sel = null;
  openPane('idea');
  render();
  if (opening) paneTop();
  try {
    // L'ouvrir la marque lue pour la console, et seulement pour elle : son
    // statut ne bouge pas, contrairement à un ticket qu'on prend en charge.
    const { suggestion } = await call(`/admin/suggestions/${id}`);
    d.sel = suggestion;
    await loadIdeas();
  } catch (e) {
    toast(e.message, 'err');
  }
  render();
}

// Un statut ou un mot de l'équipe. Le serveur rallume le « nouveau » du membre,
// et rend l'idée telle quelle quand rien ne change (un double clic).
const patchIdea = (x, body, message) => run(async () => {
  const { suggestion } = await call(`/admin/suggestions/${x.id}`, { method: 'PATCH', body });
  state.ideas.sel = suggestion;
  await loadIdeas();
  render();
  toast(message(suggestion));
});

function renderIdeas() {
  const d = state.ideas;
  const narrow = NARROW.matches;
  const phone = PHONE.matches;
  const refresh = () => loadIdeas().then(() => { if (state.tab === 'ideas') render(); });
  if (d.list === null && !d.loading && !d.error) refresh();

  if (d.absent) {
    return el('section', { class: 'bz-card adm-agent-empty', style: { marginTop: '16px' } },
      el('span', { class: 'adm-agent-empty-icon' }, icon('ideas', 22)),
      el('b', { text: 'Idées : pas encore branché côté serveur' }),
      el('p', { class: 'bz-small bz-muted', text: 'Ce serveur ne connaît pas encore /admin/suggestions. Les idées des membres apparaîtront ici dès que l’API qui les reçoit sera en ligne.' })
    );
  }
  if (d.error && !d.list) {
    return el('div', { class: 'bz-msg is-err', role: 'alert', style: { marginTop: '16px' } },
      el('span', { text: 'Idées indisponibles : ' + d.error + ' ' }),
      el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Réessayer', onclick: () => { d.error = null; render(); } }));
  }
  if (!d.list) return el('div', { class: 'bz-skeleton', style: { height: '140px', marginTop: '16px' } });

  const showList = !narrow || state.pane !== 'idea';
  const showDetail = !narrow || state.pane === 'idea';

  // Le statut en onglets, avec les totaux globaux que rend l'API ; la zone en
  // liste, parce que huit onglets de plus ne tiendraient sur aucun écran.
  const filterBtn = (key, label, count) => el('button', {
    class: 'bz-tab', type: 'button', role: 'tab', 'aria-selected': String(d.status === key),
    onclick: () => { if (d.status === key) return; d.status = key; render(); refresh(); }
  }, label, count ? el('span', { class: 'bz-count', text: String(count) }) : null);
  const total = Object.values(d.counts).reduce((n, c) => n + c, 0);
  const filters = el('div', { class: 'bz-tabs', role: 'tablist', 'aria-label': 'Filtrer les idées', style: { marginTop: '16px' } },
    filterBtn('', 'Toutes', total),
    d.statuses.map((s) => filterBtn(s.key, s.label, d.counts[s.key] || 0)));
  const zone = el('select', { class: 'bz-input', 'aria-label': 'Filtrer par zone', style: { maxWidth: '320px', marginTop: '10px' } },
    el('option', { value: '', text: 'Toutes les zones' }),
    d.topics.map((t) => el('option', { value: t.key, text: t.label, selected: d.topic === t.key })));
  zone.addEventListener('change', () => { d.topic = zone.value; refresh(); });

  const list = el('div', { class: 'adm-list' });
  for (const x of d.list) {
    list.append(el('button', {
      class: 'adm-item', type: 'button', 'aria-current': x.id === d.selId ? 'true' : 'false',
      onclick: () => openIdea(x.id)
    },
    el('div', { class: 'bz-row', style: { gap: '8px', flexWrap: 'nowrap' } },
      x.has_unread ? el('span', { class: 'bz-dot', title: 'Jamais ouverte' }) : null,
      el('b', { style: { fontFamily: 'var(--font-ui)', fontSize: '12.5px', flex: '1', minWidth: '0', overflowWrap: 'anywhere' }, text: x.title }),
      ideaPill(x)
    ),
    el('div', { class: 'bz-small bz-muted', style: { marginTop: '5px' } },
      el('span', { text: (x.user.pseudo || x.user.email || '—') + (x.user.deleted ? ' (supprimé)' : '') + ' · ' + x.topic_label + ' · ' + x.age })
    )));
  }
  if (!d.list.length) {
    list.append(el('p', { class: 'bz-small bz-muted', style: { padding: '16px', margin: '0' },
      text: d.status || d.topic ? 'Aucune idée dans ce filtre.' : 'Aucune idée pour l’instant. Elles arriveront ici depuis « Proposer une idée », sur l’écran Support de l’app.' }));
  }

  const x = d.sel;
  const detail = el('div', { class: 'bz-card adm-detail' });
  if (!d.selId) {
    detail.append(el('p', { class: 'bz-small bz-muted', style: { margin: '0' }, text: 'Sélectionne une idée pour la lire et la classer. L’ouvrir ne change pas son statut.' }));
  } else if (!x) {
    detail.append(el('div', { class: 'bz-skeleton', style: { height: '140px' } }));
  } else {
    const statusRow = el('div', { class: 'bz-row adm-status', style: { gap: '6px', marginTop: '10px' } },
      el('span', { class: 'bz-tiny', text: 'Statut :' }),
      d.statuses.map((s) => el('button', {
        class: 'bz-btn is-sm' + (x.status === s.key ? ' is-violet' : ''), type: 'button', text: s.label,
        disabled: x.status === s.key,
        onclick: () => patchIdea(x, { status: s.key }, (y) => 'Idée ' + shortId(y.id) + ' : ' + String(y.status_label).toLowerCase() + '.')
      })));
    const ctx = x.context || {};
    const ctxText = [ctx.app_version && 'app ' + ctx.app_version, ctx.platform, ctx.os_version && 'OS ' + ctx.os_version, ctx.update_id && 'OTA ' + String(ctx.update_id).slice(0, 8)].filter(Boolean).join(' · ');
    // Le mot est lu par le membre sous son idée : court (500 au plus, borné
    // aussi par le serveur), et vide pour l'effacer.
    const note = el('textarea', { id: 'idea-note', class: 'bz-input', rows: '3', maxlength: '500', placeholder: 'Ex. : Prévu pour la prochaine version, merci !' });
    note.value = x.team_note || '';
    const save = el('button', { class: 'bz-btn is-violet', type: 'button', text: 'Enregistrer le mot' });
    save.addEventListener('click', () => patchIdea(x, { team_note: note.value.trim() }, (y) => (y.team_note ? 'Mot de l’équipe enregistré.' : 'Mot de l’équipe effacé.')));

    put(detail,
      phone ? null : el('div', { class: 'bz-row' },
        el('b', { style: { fontFamily: 'var(--font-display)', fontSize: '15px', flex: '1', minWidth: '0', overflowWrap: 'anywhere' }, text: x.title }),
        ideaPill(x)),
      el('div', { class: 'bz-small bz-muted', style: { marginTop: '4px' } },
        el('span', { text: [(x.user.pseudo || '—') + (x.user.deleted ? ' (compte supprimé)' : ''), x.user.email, x.topic_label, dateTime(x.created_date)].filter(Boolean).join(' · ') })),
      statusRow,
      el('div', { class: 'adm-quote' },
        el('span', { class: 'bz-eyebrow', text: 'Ce que ça lui apporterait' }),
        el('p', { class: x.details ? null : 'bz-muted', text: x.details || 'Pas de précision : l’idée tient dans son titre.' }),
        thumbs(x.images),
        ctxText ? el('p', { class: 'bz-tiny', text: ctxText }) : null
      ),
      el('div', { class: 'bz-field', style: { marginTop: '14px' } },
        el('label', { class: 'bz-label', for: 'idea-note', text: 'Mot de l’équipe · visible par le membre' }),
        note),
      el('div', { class: 'bz-row bz-actions', style: { marginTop: '8px', gap: '10px' } },
        save,
        el('span', { class: 'bz-tiny', text: 'Le membre le lit sous son idée, avec un point « nouveau ». Vide, il est effacé.' }))
    );
  }

  return el('div', {},
    showList ? filters : null,
    showList ? zone : null,
    el('div', { class: 'adm-split', style: { marginTop: '12px' } },
      showList ? el('section', { class: 'bz-card adm-list-card' },
        el('div', { class: 'adm-list-head', text: 'Idées · ' + d.list.length + (d.loading ? ' · mise à jour…' : '') }),
        list) : null,
      showDetail && narrow ? (phone && x
        ? paneHead('Toutes les idées', x.title, (x.user.pseudo || x.user.email || '—') + ' · ' + x.topic_label, ideaPill(x))
        : backButton('Toutes les idées')) : null,
      showDetail ? detail : null
    )
  );
}

// ---------- Analyse automatique ----------
const agentPill = (map, key) => {
  const [label, cls] = map[key] || [key || '—', 'bz-pill is-grey'];
  return el('span', { class: cls, text: label });
};

function durationFr(ms) {
  if (typeof ms !== 'number') return null;
  return ms < 1000 ? ms + ' ms' : (ms / 1000).toFixed(1).replace('.', ',') + ' s';
}

// Une fiche du guide : son titre, ou son identifiant quand le guide ne la
// connaît plus (titre null).
function articleChips(list) {
  return el('ul', { class: 'adm-ai-chips' }, list.map((f) => el('li', { title: f.chapitre ? 'Chapitre ' + f.chapitre : '' },
    f.titre ? el('span', { text: f.titre }) : el('code', { text: f.id }))));
}

// Ce qui s'est passé, en une ligne. Dans la fiche d'un ticket, une solution
// proposée a forcément été écartée ; dans la vue Agent, le résultat le précise.
function agentHeadline(a, inTicket) {
  if (a.verdict === 'ticket') return 'L’agent a transmis sans proposer de solution';
  if (a.verdict === 'indisponible') return 'L’agent n’a pas pu répondre' + (a.reason ? ' : ' + (AGENT_REASONS[a.reason] || a.reason) : '');
  if (inTicket || a.result === 'ticket') return 'Le membre a déjà reçu cette proposition et l’a écartée';
  if (a.result === 'regle') return 'Le membre a jugé la proposition utile : aucun ticket';
  if (a.result === 'abandonne') return 'Proposition restée sans réponse plus d’une heure';
  return 'Proposition envoyée, le membre n’a pas encore répondu';
}

// L'encart « Analyse automatique ». Tout texte vient d'un membre ou du modèle :
// il passe par el() et textContent, jamais par du HTML.
function analysisPanel(a, { inTicket = true } = {}) {
  const tone = a.verdict === 'indisponible' ? 'is-red' : a.verdict === 'ticket' ? 'is-grey' : 'is-violet';
  const facts = Array.isArray(a.facts) ? a.facts : [];
  const cited = Array.isArray(a.cited_articles) ? a.cited_articles : [];
  const sent = Array.isArray(a.guide_articles_sent) ? a.guide_articles_sent : [];
  const tech = [a.model ? 'Modèle ' + a.model : 'Modèle non appelé', durationFr(a.duration_ms), a.created_date ? 'analysée le ' + dateTime(a.created_date) : null].filter(Boolean).join(' · ');

  const more = el('details', { class: 'adm-ai-more', open: state.aiMore.has(a.id) },
    el('summary', {}, icon('caret', 14), 'Ce que l’agent a lu'),
    el('div', { class: 'adm-ai-more-body' },
      el('span', { class: 'bz-eyebrow', text: 'Faits du compte' }),
      facts.length
        ? el('ul', { class: 'adm-ai-facts' }, facts.map((x) => el('li', { text: String(x) })))
        : el('p', { class: 'bz-tiny', text: 'Aucun fait relevé.' }),
      el('span', { class: 'bz-eyebrow', text: 'Fiches envoyées au modèle' + (sent.length ? ' · ' + sent.length : '') }),
      sent.length ? articleChips(sent) : el('p', { class: 'bz-tiny', text: 'Aucune : le modèle n’a pas été appelé.' }),
      el('p', { class: 'bz-tiny adm-ai-tech', text: tech })
    )
  );
  more.addEventListener('toggle', () => { if (more.open) state.aiMore.add(a.id); else state.aiMore.delete(a.id); });

  const box = el('details', { class: 'adm-ai ' + tone, open: !state.aiClosed.has(a.id) },
    el('summary', { class: 'adm-ai-sum' },
      el('span', { class: 'adm-ai-icon' }, icon('agent', 16)),
      el('b', { text: 'Analyse automatique' }),
      agentPill(AGENT_VERDICTS, a.verdict),
      el('span', { class: 'adm-ai-caret' }, icon('caret', 16))
    ),
    el('div', { class: 'adm-ai-body' },
      el('p', { class: 'adm-ai-headline', text: agentHeadline(a, inTicket) }),
      a.verdict === 'solution' && a.answer ? el('blockquote', { class: 'adm-ai-answer' },
        el('span', { class: 'bz-eyebrow', text: 'Ce que le membre a lu' }),
        el('p', { text: a.answer })
      ) : null,
      a.support_note ? el('div', { class: 'adm-ai-note' },
        el('span', { class: 'bz-eyebrow', text: 'Note de l’agent pour le support' }),
        el('p', { text: a.support_note })
      ) : null,
      cited.length ? el('div', { class: 'adm-ai-sec' },
        el('span', { class: 'bz-eyebrow', text: 'Fiches citées' }),
        articleChips(cited)
      ) : null,
      more
    )
  );
  box.addEventListener('toggle', () => { if (box.open) state.aiClosed.delete(a.id); else state.aiClosed.add(a.id); });
  return box;
}

// ---------- Onglet Agent ----------
function renderAgent() {
  const a = state.agent;
  const phone = PHONE.matches;
  const narrow = NARROW.matches;
  if (!a.stats && !a.loading && !a.error) loadAgent().then(() => { if (state.tab === 'agent') render(); });

  const periods = el('div', { class: 'bz-tabs adm-agent-periods', role: 'tablist', 'aria-label': 'Période' },
    [7, 30, 90].map((d) => el('button', {
      class: 'bz-tab', type: 'button', role: 'tab', 'aria-selected': String(a.days === d),
      onclick: () => { if (a.days === d) return; a.days = d; a.selId = null; state.pane = null; render(); loadAgent().then(() => { if (state.tab === 'agent') render(); }); }
    }, d + ' jours')));

  const wrap = (...children) => el('div', { class: 'adm-agent' }, ...children);
  // Une mise à jour ratée garde les chiffres précédents, mais le dit.
  const staleError = a.error && a.stats ? el('div', { class: 'bz-msg is-err', role: 'alert', style: { marginTop: '10px' }, text: 'Mise à jour impossible : ' + a.error }) : null;

  if (a.error && !a.stats) {
    return wrap(periods, el('div', { class: 'bz-msg is-err', role: 'alert', style: { marginTop: '12px' } },
      el('span', { text: 'Statistiques indisponibles : ' + a.error + ' ' }),
      el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Réessayer', onclick: () => { a.error = null; render(); } })));
  }
  if (!a.stats) {
    return wrap(periods, el('div', { class: 'adm-agent-kpis' }, [1, 2, 3, 4].map(() => el('div', { class: 'bz-skeleton', style: { height: '62px' } }))));
  }

  const st = a.stats;
  const r = st.by_result || {};
  const v = st.by_verdict || {};
  const periodLabel = a.days === 7 ? 'les 7 derniers jours' : 'les ' + a.days + ' derniers jours';

  // Pane « analyse » ouvert sur écran étroit : le détail seul.
  const sel = (a.list || []).find((x) => x.id === a.selId) || (!narrow ? (a.list || [])[0] : null);
  if (narrow && state.pane === 'analysis' && sel) {
    return wrap(
      phone ? paneHead('Toutes les analyses', sel.subject, (sel.user && sel.user.pseudo || 'Membre') + ' · ' + sel.topic_label, agentPill(AGENT_RESULTS, sel.result)) : backButton('Toutes les analyses'),
      analysisDetail(sel)
    );
  }

  if (!st.total) {
    return wrap(periods, el('section', { class: 'bz-card adm-agent-empty' },
      el('span', { class: 'adm-agent-empty-icon' }, icon('agent', 22)),
      el('b', { text: 'Aucune analyse sur ' + periodLabel }),
      el('p', { class: 'bz-small bz-muted', text: 'Chaque demande envoyée depuis une application à jour passe d’abord par l’agent. Ses analyses apparaîtront ici, avec leurs résultats et les fiches du guide qu’il cite.' })
    ));
  }

  const tile = (label, short, value, sub, color) => el('div', { class: 'bz-card is-tight adm-kpi' },
    el('span', { class: 'bz-eyebrow' }, el('span', { class: 'bz-hide-sm', text: label }), el('span', { class: 'bz-show-sm', text: short })),
    el('div', { class: 'adm-kpi-value', style: { color: color || 'var(--text)' }, text: String(value) }),
    sub ? el('span', { class: 'adm-kpi-sub', text: sub }) : null
  );
  const kpis = el('div', { class: 'adm-agent-kpis' },
    tile('Analyses', 'Analyses', st.total, r.propose ? r.propose + ' en attente' : null),
    tile('Réglées par l’agent', 'Réglées', r.regle || 0, null, r.regle ? 'var(--soft-green-text)' : null),
    tile('Devenues tickets', 'Tickets', r.ticket || 0, null, r.ticket ? 'var(--soft-violet-text)' : null),
    tile('Abandonnées', 'Abandon.', r.abandonne || 0),
    tile('Agent indisponible', 'Indispo.', v.indisponible || 0, null, v.indisponible ? 'var(--text-danger)' : null),
    tile('Taux de résolution', 'Résolution', st.resolution_rate === null || st.resolution_rate === undefined ? '—' : st.resolution_rate + ' %', 'des propositions'),
    tile('Durée médiane', 'Durée', durationFr(st.median_duration_ms) || '—')
  );

  const reasons = Object.entries(st.by_reason || {}).sort((x, y) => y[1] - x[1]);
  const reasonsBox = reasons.length ? el('section', { class: 'adm-agent-alert', role: 'status' },
    el('b', { text: 'L’agent a été indisponible ' + reasons.reduce((n, [, c]) => n + c, 0) + ' fois sur ' + periodLabel }),
    el('ul', {}, reasons.map(([key, count]) => el('li', { class: key === 'quota' ? 'is-urgent' : '' },
      el('span', { class: 'adm-agent-alert-count', text: '× ' + count }),
      el('span', {}, el('b', { text: AGENT_REASONS[key] || key }), AGENT_REASON_HINTS[key] ? el('small', { text: AGENT_REASON_HINTS[key] }) : null)
    )))
  ) : null;

  const zones = (st.by_topic || []).filter((z) => z.total > 0).sort((x, y) => (y.tickets - x.tickets) || (y.total - x.total));
  const zonesCard = el('section', { class: 'bz-card adm-agent-card' },
    el('div', { class: 'adm-list-head', text: 'Zones qui finissent en ticket' }),
    el('ul', { class: 'adm-agent-zones' }, zones.map((z) => el('li', {},
      el('div', { class: 'adm-agent-zone-top' }, el('b', { text: z.label }), el('span', { text: z.tickets + ' ticket' + (z.tickets > 1 ? 's' : '') + ' / ' + z.total })),
      el('div', { class: 'adm-agent-bar', role: 'presentation' },
        el('span', { class: 'is-ticket', style: { width: (z.total ? (z.tickets / z.total) * 100 : 0) + '%' } }),
        el('span', { class: 'is-regle', style: { width: (z.total ? (z.regles / z.total) * 100 : 0) + '%' } })),
      el('span', { class: 'bz-tiny', text: z.regles + ' réglée' + (z.regles > 1 ? 's' : '') + ' par l’agent' })
    ))),
    el('p', { class: 'bz-tiny adm-agent-foot', text: 'Une zone qui finit souvent en ticket appelle une fiche du guide.' })
  );

  const top = st.top_cited_articles || [];
  const topCard = el('section', { class: 'bz-card adm-agent-card' },
    el('div', { class: 'adm-list-head', text: 'Fiches les plus citées' }),
    top.length
      ? el('ol', { class: 'adm-agent-top' }, top.map((t) => el('li', {},
        t.titre ? el('span', { text: t.titre }) : el('code', { text: t.id }),
        el('span', { class: 'bz-tiny', text: t.count + ' fois' }))))
      : el('p', { class: 'bz-small bz-muted', style: { padding: '14px 16px', margin: '0' }, text: 'Aucune fiche citée sur la période.' })
  );

  // La liste des analyses, filtrable par résultat.
  const filterBtn = (key, label) => el('button', {
    class: 'bz-tab', type: 'button', role: 'tab', 'aria-selected': String(a.result === key),
    onclick: () => { if (a.result === key) return; a.result = key; a.selId = null; render(); loadAgent({ withStats: false }).then(() => { if (state.tab === 'agent') render(); }); }
  }, label, key && r[key] ? el('span', { class: 'bz-count', text: String(r[key]) }) : null);
  const filters = el('div', { class: 'bz-tabs', role: 'tablist', 'aria-label': 'Filtrer les analyses' },
    filterBtn('', 'Toutes'), filterBtn('propose', 'En attente'), filterBtn('regle', 'Réglées'), filterBtn('ticket', 'Tickets'), filterBtn('abandonne', 'Abandonnées'));

  const list = el('div', { class: 'adm-list' });
  for (const x of a.list || []) {
    list.append(el('button', {
      class: 'adm-item', type: 'button', 'aria-current': sel && x.id === sel.id ? 'true' : 'false',
      onclick: () => { a.selId = x.id; openPane('analysis'); render(); paneTop(); }
    },
    el('div', { class: 'bz-row', style: { gap: '8px', flexWrap: 'nowrap' } },
      el('b', { style: { fontFamily: 'var(--font-ui)', fontSize: '12.5px', flex: '1', minWidth: '0', overflowWrap: 'anywhere' }, text: x.subject }),
      agentPill(AGENT_RESULTS, x.result)
    ),
    el('div', { class: 'bz-small bz-muted', style: { marginTop: '5px' } },
      el('span', { text: dateTimeShort(x.created_date) + ' · ' + (x.user ? (x.user.pseudo || 'Membre') + (x.user.deleted ? ' (supprimé)' : '') : '—') + ' · ' + x.topic_label })
    ),
    el('div', { style: { marginTop: '6px' } }, agentPill(AGENT_VERDICTS, x.verdict))
    ));
  }
  if (a.list && !a.list.length) list.append(el('p', { class: 'bz-small bz-muted', style: { padding: '16px', margin: '0' }, text: 'Aucune analyse avec ce résultat sur la période.' }));
  if (!a.list) list.append(el('div', { class: 'bz-skeleton', style: { height: '120px', margin: '14px' } }));

  const showDetail = !narrow && sel;
  return wrap(
    periods,
    staleError,
    kpis,
    reasonsBox,
    el('div', { class: 'adm-agent-grid' }, zonesCard, topCard),
    el('h2', { class: 'bz-h3 adm-agent-title', text: 'Analyses' }),
    filters,
    el('div', { class: 'adm-split', style: { marginTop: '10px' } },
      el('section', { class: 'bz-card adm-list-card' },
        el('div', { class: 'adm-list-head', text: 'Analyses · ' + (a.list ? a.list.length : '…') + (a.loading ? ' · mise à jour…' : '') }),
        list),
      showDetail ? analysisDetail(sel) : null
    )
  );
}

// Le détail d'une analyse dans la vue Agent : la demande, puis l'encart.
function analysisDetail(x) {
  const ctx = x.context || {};
  const ctxText = [ctx.app_version && 'app ' + ctx.app_version, ctx.platform, ctx.os_version && 'OS ' + ctx.os_version, ctx.update_id && 'OTA ' + String(ctx.update_id).slice(0, 8)].filter(Boolean).join(' · ');
  return el('div', { class: 'bz-card adm-detail adm-agent-detail' },
    PHONE.matches ? null : el('div', { class: 'bz-row' },
      el('b', { style: { fontFamily: 'var(--font-display)', fontSize: '15px', flex: '1', minWidth: '0', overflowWrap: 'anywhere' }, text: x.subject }),
      agentPill(AGENT_RESULTS, x.result)),
    el('div', { class: 'bz-small bz-muted', style: { marginTop: '4px' } },
      el('span', { text: (x.user ? (x.user.pseudo || 'Membre') + (x.user.deleted ? ' (compte supprimé)' : '') : '—') + ' · ' + x.topic_label + ' · ' + dateTime(x.created_date) })),
    x.ticket_id ? el('div', { class: 'bz-row adm-agent-ticket' },
      el('button', { class: 'bz-btn is-sm is-violet', type: 'button', text: 'Ouvrir le ticket', onclick: () => { state.tab = 'support'; state.pane = null; openTicket(x.ticket_id); } }),
      el('span', { class: 'bz-tiny', text: 'L’ouvrir le prend en charge, comme depuis l’onglet Support.' })
    ) : null,
    el('div', { class: 'adm-quote' },
      el('span', { class: 'bz-eyebrow', text: 'Demande' }),
      el('p', { text: x.description || '—' }),
      x.steps ? el('p', { class: 'bz-muted', text: 'Étapes : ' + x.steps }) : null,
      thumbs(x.images),
      ctxText ? el('p', { class: 'bz-tiny', text: ctxText }) : null
    ),
    analysisPanel(x, { inTicket: false })
  );
}

// ---------- Onglet Journal ----------
function detailText(a) {
  const d = a.details || {};
  const role = (r) => (r === 'admin' ? 'admin' : 'membre');
  switch (a.action) {
    case 'role': return role(d.from) + ' → ' + role(d.to) + (d.cleared_super_admin ? ', rang de super admin retiré' : '');
    case 'super_admin': return d.super_admin ? 'nommé super admin' : 'rang retiré';
    case 'super_user': return d.super_user ? 'passé Super User' : 'Super User retiré';
    case 'report_status': return (REPORT_STATUS[d.from] || [d.from])[0] + ' → ' + (REPORT_STATUS[d.to] || [d.to])[0];
    case 'delete_account': return (d.cards_deleted ?? 0) + ' cartes, ' + (d.photos_deleted ?? 0) + ' photos, ' + (d.exchanges_cancelled ?? 0) + ' échanges annulés' + (d.erase_public ? ', ' + publications(d.public_erased ?? 0, 'effacée') : '');
    case 'ban': return [(MEASURES[d.measure] || [''])[0], d.ends_at ? 'jusqu’au ' + dateShort(d.ends_at) : '', d.contents === 'hide' ? publications(d.contents_hidden ?? 0, 'masquée') : d.contents === 'keep' ? 'publications laissées' : ''].filter(Boolean).join(' · ');
    case 'moderation_revoke': return [(MEASURES[d.measure] || [''])[0], d.account_lifted ? 'compte réactivé' : '', d.contents_restored ? publications(d.contents_restored, 'rétablie') : ''].filter(Boolean).join(' · ');
    case 'birth_date': return (d.from_age ?? '?') + ' → ' + (d.to_age ?? '?') + ' ans' + (d.exchanges_cancelled ? ' · ' + d.exchanges_cancelled + (d.exchanges_cancelled > 1 ? ' échanges annulés' : ' échange annulé') : '');
    case 'unban': return d.previous_reason ? 'motif initial : ' + d.previous_reason : '';
    case 'warn': return d.report_id ? 'lié au signalement ' + shortId(d.report_id) : '';
    // Boutiques : le nom est celui du moment du geste ; nul quand une demande
    // d'affiliation est refusée après la suppression de sa boutique. « Affiliation »,
    // comme le sous-onglet de la console, et non « gérance ».
    case 'venue_request': return (d.decision === 'APPROVED' ? 'Validée' : 'Refusée') + (d.type === 'CLAIM' ? ' · affiliation' : ' · création') + ' · ' + (d.venueName || 'boutique supprimée');
    // Le QR du comptoir : le geste et la référence, jamais le code (il vaut des Boosties).
    // « etiquette » : l'étiquette QR de la planche (19/12/2026), qui remplace le
    // sticker de la boutique ; « svg » et « png », son sticker complet.
    case 'venue_counter_code': {
      const formats = Array.isArray(d.formats) ? d.formats : [];
      const label = d.change === 'downloaded' && formats.includes('etiquette') ? 'Étiquette QR téléchargée'
        : ({ generated: 'Généré', regenerated: 'Régénéré', disabled: 'Désactivé', downloaded: 'Sticker téléchargé' }[d.change] || d.change || '');
      const files = formats.filter((f) => f !== 'etiquette');
      return label + (d.ref ? ' · ' + d.ref : '') + (files.length ? ' · ' + files.join(', ').toUpperCase() : '') + ' · ' + (d.venueName || 'boutique supprimée');
    }
    case 'venue_partner': return (d.partner ? 'Devient partenaire · ' : 'N’est plus partenaire · ') + (d.venueName || 'boutique supprimée');
    case 'venue_manager': return (d.change === 'removed' ? 'Gérant retiré · ' : 'Gérant ajouté · ') + (d.venueName || 'boutique supprimée');
    case 'venue_reply': return (d.hidden ? 'Masquée · ' : 'Réaffichée · ') + (d.venueName || 'boutique supprimée');
    case 'venue_text': return (d.hidden ? 'Masqué · ' : 'Réaffiché · ') + (d.field === 'description' ? 'présentation' : 'message épinglé') + ' · ' + (d.venueName || 'boutique supprimée');
    case 'venue_event': return (d.hidden ? 'Masqué · ' : 'Réaffiché · ') + (d.seriesId ? (d.eventId ? 'date d’une série · ' : 'série · ') : '') + (d.title || 'événement') + ' · ' + (d.venueName || 'boutique supprimée');
    case 'venue_edit': return (d.venueName || 'boutique supprimée') + ' · ' + (Array.isArray(d.fields) ? d.fields.map((f) => VENUE_FIELDS[f] || f).join(', ') : '');
    // Les gestes de test de l'admin sur son propre compte (simulateurs de la page Admin de l'app).
    case 'age_override': return d.mode === 'adult' ? 'majeur' : d.mode === 'minor' ? 'mineur' : 'âge réel';
    case 'pass_override': return d.mode === 'active' ? (d.plan === 'year' ? 'abonné annuel' : 'abonné mensuel') : d.mode === 'none' ? 'sans Pass' : 'abonnement réel';
    case 'venue_simulation': return d.venue_id ? (d.name || 'boutique supprimée') : 'arrêtée';
    // L'onglet Sources : ce qui a été coupé ou rétabli.
    case 'source_cut':
    case 'source_restore': return (d.kind === 'actus' ? 'Actualités · ' : '') + (d.label || d.target || '');
    // L'onglet Facturation : la fiche, ou l'étape de la facture et son montant.
    case 'billing_partner': return (d.step === 'create' ? 'Fiche créée · ' : 'Fiche modifiée · ') + (d.name || '');
    case 'billing_invoice': return ({ create: 'Brouillon créé', finalize: 'Finalisée', cancel: 'Annulée' }[d.step] || d.step) + ' · ' + (d.partner || '') + (d.number ? ' · ' + d.number : '') + (Number.isInteger(d.amount_cents) ? ' · ' + (d.amount_cents / 100).toFixed(2).replace('.', ',') + ' €' : '');
    // L'onglet Sites web : l'étape et ce qu'elle concerne.
    case 'studio_catalog': return (d.label || d.key || '') + (Number.isInteger(d.to_cents) && d.to_cents !== d.from_cents ? ' · ' + (d.from_cents / 100).toFixed(2).replace('.', ',') + ' € → ' + (d.to_cents / 100).toFixed(2).replace('.', ',') + ' €' : '') + (d.active === false ? ' · retirée' : '');
    case 'studio_client': return (d.step === 'create' ? 'Fiche créée · ' : 'Fiche modifiée · ') + (d.name || '');
    case 'studio_quote': return ({ create: 'Créé', send: 'Envoyé', accept: 'Accepté', refuse: 'Refusé', deliver: 'Livré' }[d.step] || d.step) + ' · ' + (d.client || '') + (d.number ? ' · ' + d.number : '');
    case 'studio_invoice': return ({ deposit: 'Acompte', balance: 'Solde', yearly: 'Services annuels', modification: 'Modifications' }[d.purpose] || 'Facture') + ' en brouillon · ' + (d.client || '') + (Number.isInteger(d.amount_cents) ? ' · ' + (d.amount_cents / 100).toFixed(2).replace('.', ',') + ' €' : '');
    case 'studio_contract': return d.step === 'modifications' ? 'Modifications · ' + (d.client || '') + ' · ' + d.pages + ' page' + (d.pages > 1 ? 's' : '') + (d.covered ? ' (' + d.covered + ' incluse' + (d.covered > 1 ? 's' : '') + ')' : '') : ({ renew: 'Renouvelé', stop: 'Arrêté', restart: 'Repris' }[d.step] || d.step) + ' · ' + (d.client || '');
    // L'onglet Prospection : le geste et ce qu'il concerne.
    case 'prospection': return ({ send: 'E-mail envoyé à la main', template: 'Texte modifié', template_reset: 'Texte d’origine rétabli', settings: 'Réglages de l’envoi', import: 'Import', opt_out_removed: 'Adresse retirée de « Ne pas contacter »', venue_create: 'Boutique créée dans l’appli', venue_link: 'Reliée à une boutique de l’appli', venue_unlink: 'Déliée de sa boutique de l’appli' }[d.step] || d.step) +
      (d.venue_name ? ' · ' + d.venue_name : '') + (d.force ? ' · malgré une boutique ressemblante' : '') +
      (d.key ? ' · ' + d.key : '') + (d.value ? ' · ' + d.value : '') + (d.step === 'import' ? ' · ' + (d.created || 0) + ' créée(s), ' + (d.updated || 0) + ' mise(s) à jour' : '') +
      (d.step === 'settings' && typeof d.sending_enabled === 'boolean' ? ' · envoi ' + (d.sending_enabled ? 'allumé' : 'éteint') : '');
    // L'onglet Annonces : le geste, le titre, et pour une programmation l'heure et le nombre de membres.
    case 'announcement':
      if (d.step === 'settings') return 'Nouvelles extensions : notifications ' + (d.new_set_notifications ? 'activées' : 'arrêtées');
      return ({ create: 'Brouillon créé', edit: 'Brouillon modifié', test: 'Essai sur son compte', schedule: d.repeat ? 'Répétée chaque semaine' : 'Programmée', unschedule: 'Repassée en brouillon', cancel: 'Annulée', stop: 'Répétition arrêtée' }[d.step] || d.step) +
      (d.title ? ' · « ' + d.title + ' »' : '') +
      (d.step === 'schedule' && d.send_at ? ' · ' + dateTimeShort(d.send_at) + (Number.isInteger(d.recipients) ? ' · ' + d.recipients + ' membre' + (d.recipients > 1 ? 's' : '') : '') : '') +
      (d.step === 'stop' && Number.isInteger(d.sends) ? ' · après ' + d.sends + ' envoi' + (d.sends > 1 ? 's' : '') : '');
    default: return '';
  }
}

function journalCard(a) {
  const detail = [a.reason, detailText(a)].filter(Boolean).join(' · ');
  return el('article', { class: 'bz-cardrow adm-jrow' },
    el('div', { class: 'adm-jrow-top' },
      el('b', { text: ACTIONS[a.action] || a.action }),
      el('span', { text: dateTimeShort(a.created_date) })
    ),
    el('div', { class: 'adm-jrow-who' },
      el('span', { text: a.actor.pseudo || '—' }), ' → ', el('span', { text: a.target ? (a.target.pseudo || a.target.email || '—') : '—' })
    ),
    detail ? el('div', { class: 'adm-jrow-detail', text: detail }) : null
  );
}

function renderJournal() {
  const rows = PHONE.matches ? [] : state.actions.map((a) => el('tr', {},
    el('td', { class: 'bz-muted', style: { whiteSpace: 'nowrap' }, text: dateTime(a.created_date) }),
    el('td', {}, el('b', { style: { fontFamily: 'var(--font-ui)' }, text: a.actor.pseudo || '—' })),
    el('td', { text: ACTIONS[a.action] || a.action }),
    el('td', { text: a.target ? (a.target.pseudo || a.target.email || '—') : '—' }),
    el('td', { class: 'bz-muted', style: { maxWidth: '280px', overflowWrap: 'anywhere' }, text: a.reason || '—' }),
    el('td', { class: 'bz-muted', text: detailText(a) || '—' })
  ));
  return el('section', { class: 'bz-card', style: { padding: '0', overflow: 'hidden', marginTop: '16px' } },
    el('div', { class: 'adm-list-head', text: 'Journal des actions · 200 dernières' }),
    PHONE.matches ? el('div', { class: 'bz-cards' }, state.actions.map(journalCard)) : el('div', { class: 'bz-table-wrap' },
      el('table', { class: 'bz-table' },
        el('thead', {}, el('tr', {}, el('th', { text: 'Date' }), el('th', { text: 'Auteur' }), el('th', { text: 'Action' }), el('th', { text: 'Compte visé' }), el('th', { text: 'Motif' }), el('th', { text: 'Détail' }))),
        el('tbody', {}, rows)
      )
    ),
    state.actions.length ? null : el('p', { class: 'bz-small bz-muted', style: { padding: '20px 16px', margin: '0', textAlign: 'center' }, text: 'Aucune action enregistrée pour le moment.' })
  );
}

// ---------- Rendu général ----------
// Les compteurs du menu, de la barre du téléphone et de l'accueil : une seule
// source, pour qu'un chiffre ne dise jamais deux choses différentes.
function counts() {
  return {
    todo: todoMineCount(),
    reports: state.reports.filter((r) => r.status === 'OPEN').length,
    tickets: state.ticketCounts.PENDING || 0,
    venues: venuesPendingCount(),
    ideas: state.ideas.unread,
    data: dataRedCount(),
    sources: sourcesCutCount()
  };
}

// Le menu latéral (ordinateur, plus de 860 px). Les groupes suivent l'usage :
// piloter, s'occuper des membres, tenir les contenus, puis les outils. La
// lettre de chaque entrée sert au raccourci « G puis lettre ».
const NAV = [
  ['', [['home', 'h']]],
  ['Pilotage', [['todo', 't'], ['audience', 'a'], ['revenue', 'r'], ['billing', 'f']]],
  ['Membres', [['users', 'u'], ['reports', 's'], ['support', 'p'], ['announcements', 'n']]],
  ['Contenus', [['venues', 'b'], ['prospection', 'o'], ['post-pub', 'x'], ['ideas', 'i'], ['sources', 'c'], ['data', 'd']]],
  ['Outils', [['crashes', 'l'], ['scans', 'v'], ['agent', 'e'], ['journal', 'j'], ['beta', 'k']]],
  // L'activité de création de sites de l'EI, sans lien avec l'appli.
  ['Hors appli', [['studio', 'w']]]
];
const NAV_KEYS = Object.fromEntries(NAV.flatMap(([, items]) => items.map(([id, key]) => [key, id])));

// La pastille de chaque entrée : rouge pour ce qui retire quelque chose aux
// membres ou qui est en panne, violette pour ce qui attend un geste.
function navBadge(id, c) {
  const n = { todo: c.todo, reports: c.reports, support: c.tickets, venues: c.venues, ideas: c.ideas, data: c.data, sources: c.sources,
    home: c.reports + c.tickets + c.venues + c.ideas + c.data + c.sources }[id] || 0;
  const red = id === 'data' || id === 'sources' || id === 'reports';
  return n ? el('span', { class: 'adm-side-count' + (red ? ' is-red' : ''), text: n > 99 ? '99+' : String(n) }) : null;
}

function sidebar(c) {
  const search = el('input', {
    type: 'search', class: 'adm-side-input', placeholder: 'Chercher un membre…', 'aria-label': 'Chercher un membre', id: 'adm-search',
    value: state.tab === 'users' ? state.q : '',
    onkeydown: (e) => {
      if (e.key !== 'Enter') return;
      state.q = e.target.value.trim();
      state.userKinds = new Set(DEFAULT_KINDS);
      goTo('users');
    }
  });
  const kbd = (t) => el('kbd', { text: t });
  return el('aside', { class: 'adm-side' },
    el('nav', { class: 'adm-side-nav', 'aria-label': 'Sections de la console' },
      el('label', { class: 'adm-side-search' }, icon('search', 15), search, kbd('/')),
      NAV.map(([title, items]) => el('div', { class: 'adm-side-group' },
        title ? el('span', { class: 'adm-side-title', text: title }) : null,
        items.map(([id, key]) => el('button', {
          class: 'adm-side-item', type: 'button', 'aria-current': state.tab === id ? 'page' : null,
          title: SECTIONS[id] + ' · G puis ' + key.toUpperCase(), onclick: () => goTo(id)
        }, icon(id, 18), el('span', { text: SECTIONS[id] }), navBadge(id, c)))))),
    el('div', { class: 'adm-side-keys' },
      el('span', { class: 'adm-side-title', text: 'Raccourcis' }),
      el('span', {}, 'Chercher un membre', kbd('/')),
      el('span', {}, 'Aller à une page', kbd('G puis lettre')),
      el('span', { class: 'bz-tiny bz-muted', text: 'La lettre de chaque page s’affiche au survol.' })),
    el('div', { class: 'adm-side-foot' },
      el('a', { href: 'compte.html', text: 'Mon compte' }),
      el('a', { href: 'index.html', text: 'Retour au site ↗' })));
}

// « / » pour chercher, « G » puis une lettre pour changer de page. Jamais
// pendant une saisie, ni avec une touche de modification.
let pendingG = 0;
function shortcuts(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || !state.loaded) return;
  const t = e.target;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
  const k = e.key.toLowerCase();
  if (k === '/' && !PHONE.matches) {
    const input = document.getElementById('adm-search');
    if (input) { e.preventDefault(); input.focus(); }
    return;
  }
  if (pendingG && Date.now() - pendingG < 1500 && NAV_KEYS[k]) {
    pendingG = 0;
    e.preventDefault();
    goTo(NAV_KEYS[k]);
    return;
  }
  pendingG = k === 'g' ? Date.now() : 0;
}

// Tout relire, sans redessiner : le bouton Actualiser de l'accueil.
async function reloadAll() {
  await Promise.allSettled([loadUsers(), loadReports(), loadTickets(), loadActions(), loadIdeas(), loadData(), loadVenues(), loadTodo(), loadSources()]);
}

function renderHeader() {
  renderTop(topHost, { label: 'ADMINISTRATION', next: 'admin', adminLabel: true, title: state.loaded ? SECTIONS[state.tab] : '' });
}

function goTo(tab) {
  state.tab = tab;
  state.pane = null;
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

// Téléphone : la navigation de la console, collée en bas, comme celle de l'app.
// Cinq entrées au plus : Accueil, Utilisateurs, Signalements, Support, et tout
// le reste sous « Plus », qui l'ouvre en panneau et reste allumé quand l'une de
// ces pages est affichée. Les badges des demandes de boutiques en attente, des idées jamais
// ouvertes et des points rouges de Data remontent sur « Plus », faute de place
// à eux.
const MORE_TABS = ['todo', 'revenue', 'billing', 'studio', 'audience', 'announcements', 'venues', 'prospection', 'post-pub', 'ideas', 'agent', 'journal', 'data', 'sources', 'crashes', 'scans', 'beta'];
function bottomNav(openReports, pending) {
  const item = (id, badge, onclick) => el('button', {
    class: 'adm-nav-item', type: 'button', onclick: onclick || (() => goTo(id)),
    'aria-current': (id === 'more' ? MORE_TABS.includes(state.tab) : state.tab === id) ? 'page' : null
  },
  el('span', { class: 'adm-nav-icon' }, icon(id, 22), badge ? el('span', { class: 'adm-nav-badge', text: badge > 99 ? '99+' : String(badge) }) : null),
  el('span', { class: 'adm-nav-label', text: SECTIONS[id] }));
  const more = item('more', venuesPendingCount() + state.ideas.unread + dataRedCount() + todoMineCount(), () => {
    const buttons = [];
    togglePopover(more, buttons, () => el('div', { class: 'bz-menu', role: 'menu', 'aria-label': 'Autres sections' },
      el('div', { class: 'bz-menu-title', text: 'Autres sections' }),
      MORE_TABS.map((id) => {
        const b = el('button', { class: 'bz-menu-item adm-more-item', type: 'button', role: 'menuitem', 'aria-current': state.tab === id ? 'page' : null, onclick: () => { closePopover(); goTo(id); } },
          el('span', { class: 'bz-menu-label' }, icon(id, 18), el('span', { text: SECTIONS[id] + (id === 'venues' && venuesPendingCount() ? ' · ' + venuesPendingCount() : '') + (id === 'ideas' && state.ideas.unread ? ' · ' + state.ideas.unread : '') + (id === 'data' && dataRedCount() ? ' · ' + dataRedCount() : '') + (id === 'todo' && todoMineCount() ? ' · ' + todoMineCount() : '') + (id === 'sources' && sourcesCutCount() ? ' · ' + sourcesCutCount() + ' coupée' + (sourcesCutCount() > 1 ? 's' : '') : '') })));
        buttons.push(b);
        return b;
      })
    ));
  });
  more.setAttribute('aria-haspopup', 'menu');
  return el('nav', { class: 'adm-nav', 'aria-label': 'Sections de la console' },
    item('home', 0), item('users', 0), item('reports', openReports), item('support', pending), more);
}

function render() {
  if (!state.loaded) return;
  closePopover();
  const phone = PHONE.matches;
  // Plus de 860 px : le menu latéral. Entre 641 et 860 px : la barre d'onglets
  // d'avant, faute de place pour un menu à côté du contenu. Téléphone : la barre
  // collée en bas.
  const wide = !NARROW.matches;
  renderHeader();
  const c = counts();
  // `tone` : la couleur du compteur, rouge pour les points en panne de Data.
  const tab = (id, count, tone) => el('button', {
    class: 'bz-tab', type: 'button', role: 'tab', 'aria-selected': String(state.tab === id),
    onclick: () => goTo(id)
  }, SECTIONS[id], count ? el('span', { class: 'bz-count' + (tone ? ' ' + tone : ''), text: String(count) }) : null);

  const panel = state.tab === 'home' ? renderHome({
    me: state.me, users: state.users, actions: state.actions, counts: c,
    // Les tickets s'ouvrent sur ceux qui attendent une réponse, ceux qu'on compte.
    go: (id) => (id === 'support' ? run(async () => { state.ticketFilter = 'PENDING'; await loadTickets(); goTo('support'); }) : goTo(id)),
    actionLabel: (a) => ACTIONS[a.action] || a.action,
    refresh: reloadAll, rerender: () => { if (state.tab === 'home') render(); }
  })
    : state.tab === 'users' ? renderUsers()
    : state.tab === 'reports' ? renderReports()
      : state.tab === 'support' ? renderSupport()
        : state.tab === 'ideas' ? renderIdeas()
        : state.tab === 'venues' ? renderVenues({
          rerender: () => { if (state.tab === 'venues') render(); }, toast, ask, after, icon,
          narrow: NARROW.matches, phone, pane: state.pane, openPane, closePane, paneTop, backButton, paneHead
        })
        : state.tab === 'agent' ? renderAgent()
          : state.tab === 'studio' ? renderStudio({ me: state.me, rerender: () => { if (state.tab === 'studio') render(); }, toast, ask })
          : state.tab === 'prospection' ? renderProspection({ me: state.me, rerender: () => { if (state.tab === 'prospection') render(); }, toast, ask, phone })
          : state.tab === 'post-pub' ? renderPostPub({ rerender: () => { if (state.tab === 'post-pub') render(); }, toast, ask })
          : state.tab === 'announcements' ? renderAnnouncements({ me: state.me, rerender: () => { if (state.tab === 'announcements') render(); }, toast, ask })
          : state.tab === 'billing' ? renderBilling({ me: state.me, rerender: () => { if (state.tab === 'billing') render(); }, toast, ask })
          : state.tab === 'revenue' ? el('div', {}, renderRevenue({ users: state.users, phone, rerender: () => { if (state.tab === 'revenue') render(); }, toast, ask }), passOfferCard({ rerender: () => { if (state.tab === 'revenue') render(); } }))
          : state.tab === 'data' ? renderData({ rerender: () => { if (state.tab === 'data') render(); }, toast, icon })
          : state.tab === 'todo' ? renderTodo({ rerender: () => { if (state.tab === 'todo') render(); }, toast, ask })
          : state.tab === 'audience' ? renderAudience({ phone, rerender: () => { if (state.tab === 'audience') render(); } })
          : state.tab === 'crashes' ? renderCrashes({ phone, rerender: () => { if (state.tab === 'crashes') render(); } })
          : state.tab === 'scans' ? renderScans({ phone, rerender: () => { if (state.tab === 'scans') render(); } })
          : state.tab === 'beta' ? renderBeta({ rerender: () => { if (state.tab === 'beta') render(); }, toast, phone })
          : state.tab === 'sources' ? renderSources({ rerender: () => { if (state.tab === 'sources') render(); }, toast, ask })
          : renderJournal();

  const scrollY = window.scrollY;
  const chat = phone && state.pane === 'ticket';
  document.body.classList.toggle('adm-with-nav', phone && !chat);
  document.body.classList.toggle('adm-with-composer', chat && !!state.ticket);

  // Le titre de la section, au-dessus de son contenu : le menu latéral ne le
  // dit plus en surbrillance seulement. L'accueil a le sien.
  const title = wide && state.tab !== 'home' ? el('h1', { class: 'bz-h2 adm-section-title', text: SECTIONS[state.tab] }) : null;
  const tabs = phone || wide ? null : el('div', { class: 'bz-tabs', role: 'tablist', 'aria-label': 'Sections de la console', style: { marginBottom: '20px' } },
    tab('home'), tab('todo', c.todo), tab('users'), tab('revenue'), tab('billing'), tab('studio'), tab('audience'),
    tab('reports', c.reports), tab('support', c.tickets), tab('announcements'), tab('venues', c.venues), tab('prospection'), tab('post-pub'), tab('ideas', c.ideas),
    tab('agent'), tab('journal'),
    tab('data', c.data, 'is-red'),
    // Le compteur dit combien de coupures sont en cours : en rouge, parce
    // qu'une coupure retire quelque chose aux membres.
    tab('sources', c.sources, 'is-red'),
    tab('crashes'),
    tab('scans'),
    tab('beta'));
  const note = phone ? null : el('p', { class: 'bz-tiny', style: { marginTop: '12px' },
    text: state.me.is_super_admin
      ? 'Tu es super admin : tu peux bannir, supprimer un compte et nommer un super admin. Chaque geste est inscrit au journal.'
      : 'Seul un super admin peut bannir, supprimer un compte ou nommer un super admin. Chaque geste est inscrit au journal.' });
  const foot = phone || wide ? null : el('nav', { class: 'bz-foot' },
    el('a', { href: 'compte.html', text: 'Mon compte' }),
    el('a', { href: 'index.html', class: 'push', text: '← Retour au site' }));

  put(clear(host),
    wide ? el('div', { class: 'adm-shell' }, sidebar(c), el('div', { class: 'adm-main' }, title, panel, note)) : [tabs, panel, note, foot],
    phone && !chat ? bottomNav(c.reports, c.tickets) : null
  );
  // Sans animation : html défile en douceur, et le redessin repartait du haut.
  window.scrollTo({ top: scrollY, behavior: 'instant' });
}

// LES LIENS DIRECTS (30/10/2026) : les e-mails qui préviennent l'équipe d'une
// demande (serveur, lib/staffAlertMail.js) mènent à admin.html#support/<id>,
// #reports/<id>, #venues/<CREATE|CLAIM>/<id> ou #ideas/<id>. Sans session,
// l'ancre est gardée le temps de la connexion, qui revient ici sans elle.
const DEEP_LINK_KEY = 'boostz.adminDeepLink';
// Les alertes sans fiche (pannes, remboursements, factures, plantages) mènent
// à leur onglet : #data, #revenue, #billing, #studio, #crashes, #scans.
const DEEP_TABS = { support: 'support', reports: 'reports', venues: 'venues', ideas: 'ideas', data: 'data', revenue: 'revenue', billing: 'billing', studio: 'studio', crashes: 'crashes', scans: 'scans', prospection: 'prospection', annonces: 'announcements', 'post-pub': 'post-pub' };

function rememberDeepLink() {
  try { if (location.hash.length > 1) sessionStorage.setItem(DEEP_LINK_KEY, location.hash); } catch {}
}

function takeDeepLink() {
  let hash = location.hash;
  try {
    if (hash.length <= 1) hash = sessionStorage.getItem(DEEP_LINK_KEY) || '';
    sessionStorage.removeItem(DEEP_LINK_KEY);
  } catch {}
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  const [tab, ...rest] = hash.replace(/^#/, '').split('/').map((x) => decodeURIComponent(x));
  // Ses propres onglets seulement : #constructor trouvait la fonction Object (07/11/2026).
  return Object.hasOwn(DEEP_TABS, tab) ? { tab: DEEP_TABS[tab], rest } : null;
}

async function openDeepLink(link) {
  if (!link) return;
  const [a, b] = link.rest;
  if (link.tab === 'support' && a) { state.tab = 'support'; state.pane = null; return openTicket(a); }
  if (link.tab === 'ideas' && a) { state.tab = 'ideas'; state.pane = null; return openIdea(a); }
  if (link.tab === 'reports' && a) {
    state.reportId = a;
    goTo('reports');
    openPane('report');
    return render();
  }
  // #venues/fiche/<id> : une boutique de l'Annuaire, ouverte depuis le CRM.
  if (link.tab === 'venues' && a === 'fiche' && b) {
    selectDirectoryVenue(b);
    goTo('venues');
    openPane('venue-dir');
    return render();
  }
  if (link.tab === 'venues' && b) {
    await selectVenueRequest(a, b);
    goTo('venues');
    openPane('venue-request');
    return render();
  }
  goTo(link.tab);
}

export async function start() {
  host = document.getElementById('main');
  topHost = document.getElementById('top');
  toastHost = document.getElementById('toast');

  if (!session()) {
    rememberDeepLink();
    renderTop(topHost, { label: 'ADMINISTRATION', next: 'admin', adminLabel: true });
    return gate(host, { title: 'Accès réservé aux admins', text: 'Cette console est réservée aux comptes administrateurs. Connecte-toi avec ton compte pour continuer.', next: 'admin', red: true, cta: 'Ouvrir une session admin' });
  }
  const wake = setTimeout(() => toast('Le serveur se réveille, cela peut prendre une trentaine de secondes…', 'note'), 2500);
  try {
    state.me = await refreshMe();
  } catch (e) {
    clearTimeout(wake);
    if (e.status === 401) return start();
    renderTop(topHost, { label: 'ADMINISTRATION', next: 'admin', adminLabel: true });
    return clear(host).append(el('div', { class: 'bz-msg is-err', role: 'alert', text: e.message }));
  }
  renderHeader();
  if (!isAdmin(state.me)) {
    clearTimeout(wake);
    gate(host, { title: 'Accès réservé aux admins', text: 'Le compte ' + (state.me.pseudo || state.me.email) + ' n’a pas les droits administrateur.', next: 'admin', red: true, cta: 'Aller à mon compte' });
    // Pas vers la connexion : elle renverrait aussitôt ici un compte déjà connecté.
    const link = host.querySelector('a.bz-btn');
    if (link) link.setAttribute('href', 'compte.html');
    return;
  }
  const link = takeDeepLink();
  await loadAll();
  clearTimeout(wake);
  clear(toastHost);
  await openDeepLink(link);
  // Tourner le téléphone ou redimensionner la fenêtre change la mise en page.
  PHONE.addEventListener('change', () => render());
  document.addEventListener('keydown', shortcuts);
  NARROW.addEventListener('change', () => { state.pane = null; render(); });
}
