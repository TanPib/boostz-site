// L'onglet « Boutiques » de la console (lot B, 30/09/2026) : les demandes que
// les membres envoient depuis l'app. « Une boutique manque à la liste ? »
// propose une boutique qu'OpenStreetMap ne connaît pas (une création) ;
// « C'est ta boutique ? » demande à gérer une fiche qui existe déjà (une
// affiliation). Aucune boutique n'est créée et aucun gérant n'est rattaché
// sans une décision prise ici, et chaque décision est inscrite au journal par
// le serveur (routes/adminVenues.js).
//
// DEUX NIVEAUX, pour ne jamais mélanger le travail à faire et la consultation :
// « À valider », les seules demandes en attente, et « Annuaire », toutes les
// boutiques, avec la fiche admin de chacune (partenaire, note interne,
// gérants, ce que la boutique a saisi dans l'appli, qu'on peut effacer, et nom
// et adresse de celles créées sur demande). Depuis le lot C, la fiche montre
// aussi l'accueil des échanges (ouvert ou en pause, les heures, le nombre de
// membres qui l'ont cochée), en lecture seule : c'est le gérant qui le règle,
// dans l'appli. Depuis le lot D, elle montre aussi le message épinglé et les
// réponses de la boutique aux avis, qu'on peut masquer ou réafficher. Depuis le
// lot E, elle montre aussi ses événements et ses séries, masquables de même.
// Depuis le passage récompensé (31/10/2026), elle porte aussi le QR code du
// comptoir d'une boutique partenaire : sa référence, son aperçu, le sticker à
// télécharger, et le nombre de passages validés, jamais qui. Depuis le
// 19/12/2026, le sticker est le même pour toutes et le QR de chacune est une
// étiquette : « Stickers du comptoir », au-dessus de l'Annuaire, donne le
// sticker commun et la planche des étiquettes.
//
// BRANCHÉ COMME data.js : l'état vit ici. admin.js n'importe que le chargement
// (pour le badge de l'onglet), le rendu et le compteur, et passe au rendu ses
// propres outils : toast, ask, after, et le volet des écrans étroits. Tout
// texte venu de l'API passe par el() et textContent, jamais par du HTML.
import { call } from './api.js';
import { el, put, clear, dateFr, dateTime } from './chrome.js';
import { stickerFiles, stickerPreviewSrc, commonStickerFiles, labelSheetPdf } from './counter-sticker.js?v=2026-12-19a';

// Le nom des volets ouverts sur écran étroit (state.pane dans admin.js) : une
// demande, ou la fiche d'une boutique de l'Annuaire.
const PANE = 'venue-request';
const DIR_PANE = 'venue-dir';

// `type` : le sous-onglet ouvert, CREATE ou CLAIM. L'API rend les compteurs des
// deux et la liste d'un seul ; `listType` dit à quel sous-onglet appartient
// `list`, pour ne jamais dessiner des créations sous « Affiliations » le temps
// d'un rechargement. `drafts` : ce que l'admin a déjà corrigé, coché ou écrit
// dans une demande, par demande - un redessin de la console (un chargement qui
// aboutit pendant qu'il tape) ne doit pas l'effacer. `busy` : la demande dont
// la décision est en route, pour qu'un double clic n'en envoie pas deux.
// `absent` : l'API ne connaît pas encore la route (404). `seq` : le numéro du
// dernier chargement lancé. `dirVenueId` : la boutique ouverte dans l'Annuaire.
const vn = {
  level: 'pending', type: 'CREATE',
  counts: { CREATE: 0, CLAIM: 0 }, list: null, listType: null,
  selId: null, drafts: new Map(), busy: null,
  loading: false, error: null, absent: false, seq: 0,
  dirVenueId: null
};

// L'Annuaire. `q`, `partnerOnly` et `page` : la recherche en cours, que
// `venues` et `total` reflètent une fois chargés. `seq` écarte la réponse
// d'une recherche dépassée : on tape vite, et une réponse lente pour « Ly »
// ne doit pas écraser celle pour « Lyon ». `venue` : la fiche admin ouverte
// (GET /admin/venues/:id), avec son propre `venueSeq`. `drafts` : ce que
// l'admin a écrit dans la note, le champ « Affilier » et les champs d'une
// boutique créée sur demande, par boutique. `busy` : un geste sur une fiche
// est en route ; pour l'interrupteur partenaire, il porte la valeur visée,
// que la case montre en attendant la réponse. `view` : les morceaux de l'écran
// affiché, que la recherche repeint sur place - redessiner toute la console
// pendant la frappe ferait perdre le champ de recherche, et le clavier avec
// lui sur téléphone. `search` : ce champ, un seul nœud pour tous les rendus.
// `listScroll` : le défilement de la liste, rendu à la nouvelle liste après un
// rendu complet. `stale` : une décision dans « À valider » a pu changer la
// liste, qui sera relue au prochain rendu de l'Annuaire. `alerts` : les QR
// codes de comptoir validés anormalement souvent, toutes boutiques, quelle que
// soit la recherche.
const PAGE = 50;
const dir = {
  q: '', partnerOnly: false, page: 1,
  venues: null, total: 0, alerts: [], loading: false, error: null, seq: 0, timer: null,
  venue: null, venueLoading: false, venueError: null, venueSeq: 0,
  drafts: new Map(), busy: false, view: null, search: null,
  listScroll: 0, stale: false
};

// Le badge de l'onglet : créations et affiliations en attente, additionnées.
export const venuesPendingCount = () => (vn.counts.CREATE || 0) + (vn.counts.CLAIM || 0);

// Ne lève jamais, comme loadIdeas (admin.js) et loadData (data.js) : chargée
// avec tout le reste pour le badge, une panne ici ne doit pas coûter à la
// console son bandeau d'erreur général. Le type est lu au départ, et la liste
// reçue garde ce type (`listType`) : si l'admin change de sous-onglet pendant
// le chargement, le rendu qui suit voit que la liste n'est pas la sienne et
// lance le bon. `seq` jette la réponse d'un chargement quand un autre est
// parti après lui (une décision, « Réessayer ») : seule la dernière compte.
export async function loadVenues() {
  const seq = ++vn.seq;
  const type = vn.type;
  vn.loading = true;
  try {
    const data = await call('/admin/venues/requests?type=' + type);
    if (seq !== vn.seq) return;
    const counts = data.counts || {};
    vn.counts = { CREATE: counts.CREATE || 0, CLAIM: counts.CLAIM || 0 };
    vn.list = data.requests || [];
    vn.listType = type;
    vn.absent = false;
    vn.error = null;
  } catch (e) {
    if (seq !== vn.seq) return;
    // Une API plus ancienne que la console : l'onglet le dit calmement, comme
    // les idées et la vue Data, au lieu d'afficher une panne.
    if (e.status === 404) {
      vn.absent = true;
      vn.counts = { CREATE: 0, CLAIM: 0 };
      vn.list = [];
      vn.listType = type;
    } else {
      vn.error = e.message;
    }
  } finally {
    if (seq === vn.seq) vn.loading = false;
  }
}

// Même règle que sinceFr (admin.js).
function sinceFr(iso) {
  if (!iso) return '';
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'à l’instant';
  if (min < 60) return 'il y a ' + min + ' min';
  const h = Math.floor(min / 60);
  if (h < 24) return 'il y a ' + h + ' h';
  const d = Math.floor(h / 24);
  if (d === 1) return 'hier';
  if (d < 31) return 'il y a ' + d + ' j';
  return 'il y a ' + Math.floor(d / 30) + ' mois';
}

// Le département d'un code postal, aux mêmes règles que le serveur
// (departmentCodeFromPostalCode) : les deux premiers chiffres, et 2A ou 2B
// pour la Corse. C'est lui qui range la boutique dans l'app : l'admin doit le
// voir changer pendant qu'il corrige le code postal.
function departmentOf(postal) {
  const v = String(postal || '').trim();
  if (!/^\d{5}$/.test(v)) return null;
  const prefix = v.slice(0, 2);
  if (prefix === '20') return Number(v) < 20200 ? '2A' : '2B';
  return prefix;
}

const SOURCES = { osm: 'OpenStreetMap', manual: 'Créée sur demande' };
const pseudoOf = (r) => (r.requester && r.requester.pseudo) || 'Un membre';
const muted = (text) => el('span', { class: 'bz-muted', text });
// Un numéro à appeler, touchable sur téléphone. Le lien ne garde que les
// chiffres et le « + » : rien d'autre que « tel: » ne peut y entrer.
const telLink = (phone) => el('a', { href: 'tel:' + String(phone).replace(/[^\d+]/g, ''), text: phone });
const line = (label, value) => el('div', { class: 'adm-line' }, el('span', { class: 'bz-muted', text: label }), el('b', {}, value));

// L'adresse d'une boutique, complétée du code postal et de la ville seulement
// s'ils n'y sont pas déjà : une fiche créée sur demande les porte dans
// `address` (« 12 rue X, 69003 Lyon »), une fiche OSM pas toujours, et
// certaines n'ont pour adresse que leur code postal, sans ville - on lisait
// alors « 69001, 69001 ».
function addressOf(v) {
  const address = (v.address || '').trim();
  const missing = [v.postal_code, v.city].filter((x) => x && !address.includes(x)).join(' ');
  return [address, missing].filter(Boolean).join(', ');
}

const titleOf = (r) => (r.type === 'CREATE'
  ? (r.proposed && r.proposed.name) || '—'
  : r.venue ? r.venue.name : 'Boutique supprimée depuis la demande');
const typePill = (r) => el('span', { class: 'bz-pill is-grey', text: r.type === 'CREATE' ? 'Création' : 'Affiliation' });

// Ce que l'admin a déjà corrigé ou coché dans une demande. Au départ : les
// champs proposés, et « Affilier » coché si le membre dit y travailler - sauf
// s'il est mineur, parce que le serveur refuserait.
function draftOf(r) {
  let d = vn.drafts.get(r.id);
  if (!d) {
    const p = r.proposed || {};
    d = {
      name: p.name || '', street: p.street || '', postal_code: p.postal_code || '', city: p.city || '',
      phone: r.phone || '',
      affiliate: !!r.works_there && !!(r.requester && r.requester.is_adult),
      partner: false,
      reason: ''
    };
    vn.drafts.set(r.id, d);
  }
  return d;
}

// ---------- Décisions ----------
// Une seule à la fois. Après coup, la demande quitte la liste tout de suite
// (le serveur vient de la trancher), le volet se referme sur écran étroit, puis
// after() relit les demandes et le journal, redessine et affiche le toast.
async function decide(ctx, r, verb, body, message) {
  if (vn.busy) return;
  vn.busy = r.id;
  ctx.rerender();
  try {
    await call('/admin/venues/requests/' + encodeURIComponent(r.id) + '/' + verb, { method: 'POST', body });
  } catch (e) {
    vn.busy = null;
    // 409 : la demande a été tranchée entre-temps (un autre admin, un autre
    // onglet), sa boutique a disparu, ou le membre n'est pas majeur. 404 : elle
    // n'existe plus. Dans ces cas la file affichée est fausse : on la relit.
    // Sinon (un champ refusé, le réseau), rien ne bouge et la saisie reste.
    if (e.status === 409 || e.status === 404) {
      staleDirectory(r.venue ? r.venue.id : null);
      await ctx.after(null, loadVenues);
    } else {
      ctx.rerender();
    }
    ctx.toast(e.message, 'err');
    return;
  }
  vn.busy = null;
  vn.list = (vn.list || []).filter((x) => x.id !== r.id);
  vn.counts[r.type] = Math.max(0, (vn.counts[r.type] || 0) - 1);
  vn.drafts.delete(r.id);
  // L'Annuaire a pu changer avec elle : une boutique créée, un gérant ajouté,
  // une demande en moins sur une fiche.
  staleDirectory(r.venue ? r.venue.id : null);
  if (vn.selId === r.id) vn.selId = null;
  if (ctx.narrow && ctx.pane === PANE) ctx.closePane();
  await ctx.after(message, loadVenues);
}

function approve(ctx, r) {
  const d = draftOf(r);
  if (r.type === 'CREATE') {
    return decide(ctx, r, 'approve', {
      name: d.name.trim(),
      street: d.street.trim(),
      postal_code: d.postal_code.trim(),
      city: d.city.trim(),
      // Vide pour retirer le numéro proposé, jamais null : le serveur lit null
      // comme « garder celui de la demande ».
      phone: d.phone.trim(),
      affiliate: !!r.requester.is_adult && d.affiliate,
      partner: d.partner
    }, 'Création validée');
  }
  return decide(ctx, r, 'approve', { partner: !!r.venue && !r.venue.is_partner && d.partner }, 'Affiliation validée');
}

// Le motif est écrit dans la fiche de la demande (300 caractères, comme le
// serveur) ; la boîte de confirmation le relit à l'admin avant l'envoi.
async function reject(ctx, r) {
  if (vn.busy) return;
  const reason = draftOf(r).reason.trim();
  // La boutique est nommée : un même membre peut avoir plusieurs demandes.
  const shop = r.type === 'CREATE' ? r.proposed && r.proposed.name : r.venue && r.venue.name;
  const ok = await ctx.ask({
    title: 'Refuser la demande de ' + pseudoOf(r) + (shop ? ' pour ' + shop : ''),
    text: reason
      ? 'Le membre recevra ce motif : « ' + reason + ' »'
      : 'Sans motif, le membre lira seulement : « L’équipe n’a pas pu valider ta demande. »',
    confirmLabel: 'Refuser', tone: 'red'
  });
  if (!ok) return;
  return decide(ctx, r, 'reject', { reason }, 'Demande refusée');
}

// Ouvrir l'Annuaire sur une boutique, depuis une demande (« Voir dans
// l'annuaire », une boutique proche). Sur écran étroit, le volet de la demande
// laisse la place à celui de la fiche ; son retour mène à la liste de
// l'Annuaire.
function openDirectory(ctx, venueId) {
  vn.level = 'directory';
  if (!venueId) return ctx.rerender();
  pickVenue(venueId);
  ctx.openPane(DIR_PANE);
  ctx.rerender();
  ctx.paneTop();
}

// Un lien direct de la console (#venues/CLAIM/<id>, l'e-mail qui prévient
// l'équipe) : le bon sous-onglet de « À valider », la demande sélectionnée.
// La liste est relue au rendu suivant, puisqu'elle n'est pas de ce type.
export async function selectVenueRequest(type, id) {
  vn.level = 'pending';
  vn.type = type === 'CLAIM' ? 'CLAIM' : 'CREATE';
  vn.selId = id;
  vn.error = null;
  await loadVenues();
}

// Un lien direct vers la fiche d'une boutique de l'Annuaire (#venues/fiche/<id>) :
// le CRM de prospection l'ouvre depuis la fiche d'une boutique démarchée
// (assets/prospection.js, « Ouvrir dans Boutiques »).
export function selectDirectoryVenue(id) {
  vn.level = 'directory';
  pickVenue(id);
}

function openRequest(ctx, id) {
  vn.selId = id;
  ctx.openPane(PANE);
  ctx.rerender();
  ctx.paneTop();
}

// ---------- Morceaux communs aux deux fiches ----------
function checkbox(d, key, label, disabled = false) {
  const box = el('input', { type: 'checkbox', checked: !!d[key], disabled });
  box.addEventListener('change', () => { d[key] = box.checked; });
  // La marge négative aligne la case sur les champs sans perdre la zone de
  // survol de .bz-check.
  return el('label', { class: 'bz-check', style: disabled ? { margin: '0 -10px', cursor: 'not-allowed', color: 'var(--text-disabled)' } : { margin: '0 -10px' } },
    box, el('span', { text: label }));
}

function reasonField(d) {
  const box = el('textarea', { id: 'vn-reason', class: 'bz-input', rows: '3', maxlength: '300', placeholder: 'Ex. : Cette boutique est déjà sur Boostz, sous un autre nom.' });
  box.value = d.reason;
  box.addEventListener('input', () => { d.reason = box.value; });
  return el('div', { class: 'bz-field', style: { marginTop: '14px' } },
    el('label', { class: 'bz-label', for: 'vn-reason' }, 'Motif de refus · ', el('small', { text: 'Envoyé au membre' })),
    box,
    el('span', { class: 'bz-tiny', text: '300 caractères au plus. Vide, le membre lit « L’équipe n’a pas pu valider ta demande. »' }));
}

// `approveLabel` null : seul « Refuser » est proposé. `why` : pourquoi valider
// est grisé, écrit en toutes lettres sous les boutons (une infobulle ne
// s'affiche pas au doigt). Pendant qu'une décision est en route, TOUS les
// boutons sont grisés, pas seulement ceux de sa demande : decide() et reject()
// ignoreraient le clic, et un bouton qui ne répond pas sans le montrer laisse
// croire qu'une seconde décision est partie.
function decisionButtons(ctx, r, approveLabel, why = null) {
  const busy = !!vn.busy;
  return [
    el('div', { class: 'bz-row adm-actions', style: { marginTop: '14px', gap: '8px' } },
      el('button', { class: 'bz-btn is-red', type: 'button', text: 'Refuser', disabled: busy, onclick: () => reject(ctx, r) }),
      approveLabel ? el('button', { class: 'bz-btn is-green', type: 'button', text: approveLabel, disabled: busy || !!why, title: why, onclick: () => approve(ctx, r) }) : null),
    why && approveLabel ? el('p', { class: 'bz-tiny', style: { margin: '8px 0 0' }, text: why }) : null
  ];
}

function detailHead(ctx, r) {
  if (ctx.phone) return null;
  return el('div', { class: 'bz-row' },
    el('b', { style: { fontFamily: 'var(--font-display)', fontSize: '15px', flex: '1', minWidth: '0', overflowWrap: 'anywhere' }, text: titleOf(r) }),
    typePill(r));
}

// ---------- Fiche d'une création ----------
function createDetail(ctx, r) {
  const d = draftOf(r);
  const p = r.proposed || {};
  const pseudo = pseudoOf(r);
  const adult = !!r.requester.is_adult;

  const input = (key, label, attrs, extra = null) => {
    const id = 'vn-' + key;
    const node = el('input', Object.assign({ id, class: 'bz-input', autocomplete: 'off' }, attrs));
    node.value = d[key];
    node.addEventListener('input', () => { d[key] = node.value; });
    return { node, field: el('div', { class: 'bz-field' }, el('label', { class: 'bz-label', for: id, text: label }), node, extra) };
  };

  // Le département de l'API d'abord, puis celui de la saisie, recalculé à
  // chaque chiffre.
  const dept = el('span', { class: 'bz-tiny' });
  const showDept = () => {
    const code = d.postal_code.trim() === p.postal_code && p.department ? p.department : departmentOf(d.postal_code);
    dept.textContent = code ? 'Département ' + code : 'Département : 5 chiffres attendus';
  };
  showDept();

  const name = input('name', 'Nom', { maxlength: '120' });
  const street = input('street', 'Numéro et rue', { maxlength: '160' });
  const postal = input('postal_code', 'Code postal', { maxlength: '5', inputmode: 'numeric' }, dept);
  const city = input('city', 'Ville', { maxlength: '80' });
  const phone = input('phone', 'Téléphone', { type: 'tel', maxlength: '30', placeholder: 'Aucun : la fiche n’aura pas de numéro' });
  postal.node.addEventListener('input', showDept);

  const similar = Array.isArray(r.similar) ? r.similar : [];
  const similarBox = similar.length ? el('div', { class: 'adm-ai-note', style: { marginTop: '14px' } },
    el('span', { class: 'bz-eyebrow', text: similar.length > 1 ? similar.length + ' boutiques proches' : 'Une boutique proche' }),
    el('p', { text: 'Des boutiques proches existent déjà. Si c’est la même, refuse et rattache plutôt le membre à cette fiche depuis l’Annuaire.' }),
    el('div', { style: { marginTop: '8px', border: '1px solid rgba(255,255,255,.08)', borderRadius: '10px', overflow: 'hidden', background: 'rgba(8,6,14,.45)' } },
      similar.map((v) => el('button', { class: 'adm-item', type: 'button', title: 'Ouvrir cette boutique dans l’Annuaire', onclick: () => openDirectory(ctx, v.id) },
        el('b', { style: { display: 'block', fontFamily: 'var(--font-ui)', fontSize: '12.5px', overflowWrap: 'anywhere' }, text: v.name || '—' }),
        el('div', { class: 'bz-small bz-muted', style: { marginTop: '3px' }, text: addressOf(v) || '—' }))))
  ) : null;

  return [
    detailHead(ctx, r),
    el('div', { class: 'adm-quote' },
      el('span', { class: 'bz-eyebrow', text: 'Demande' }),
      el('div', { class: 'bz-stack', style: { gap: '6px', marginTop: '8px' } },
        line('Membre', [pseudo, r.requester.email].filter(Boolean).join(' · ')),
        line('Téléphone', r.phone ? telLink(r.phone) : muted('aucun')),
        line('Reçue le', dateTime(r.created_date) + ' · ' + sinceFr(r.created_date)),
        line('Y travaille', r.works_there ? 'Oui, dit y travailler' : 'Non')),
      r.message ? el('p', { text: r.message }) : null),
    el('span', { class: 'bz-eyebrow', style: { display: 'block', marginTop: '16px' }, text: 'Fiche proposée · modifiable avant publication' }),
    el('div', { class: 'bz-stack', style: { gap: '10px', marginTop: '8px' } },
      name.field,
      street.field,
      el('div', { style: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 2fr)', gap: '10px', alignItems: 'start' } }, postal.field, city.field),
      phone.field),
    similarBox,
    el('div', { style: { marginTop: '12px' } },
      checkbox(d, 'affiliate', 'Affilier ' + pseudo + ' à la boutique', !adult),
      adult ? null : el('p', { class: 'bz-tiny', style: { margin: '0 0 6px 26px' }, text: pseudo + ' n’est pas majeur : il ne peut pas gérer la boutique.' }),
      checkbox(d, 'partner', 'Partenaire dès maintenant')),
    reasonField(d),
    ...decisionButtons(ctx, r, 'Valider la création')
  ];
}

// ---------- Fiche d'une affiliation ----------
function claimDetail(ctx, r) {
  const d = draftOf(r);
  const v = r.venue;
  const pseudo = pseudoOf(r);

  const who = el('div', { class: 'adm-quote' },
    el('span', { class: 'bz-eyebrow', text: 'Qui demande' }),
    el('div', { class: 'bz-stack', style: { gap: '6px', marginTop: '8px' } },
      line('Membre', [pseudo, r.requester.email].filter(Boolean).join(' · ')),
      line('Son numéro', r.phone ? telLink(r.phone) : muted('aucun')),
      line('Reçue le', dateTime(r.created_date) + ' · ' + sinceFr(r.created_date))),
    el('p', { class: r.message ? null : 'bz-muted', text: r.message || 'Pas de message.' }));

  // La boutique a été supprimée depuis : il n'y a plus rien à gérer, seul le
  // refus reste possible (le serveur répondrait 409 à une validation).
  if (!v) {
    return [
      detailHead(ctx, r),
      who,
      el('div', { class: 'bz-msg is-note', style: { marginTop: '14px' }, text: 'Boutique supprimée depuis la demande' }),
      reasonField(d),
      ...decisionButtons(ctx, r, null)
    ];
  }

  const managers = Array.isArray(v.managers) ? v.managers : [];
  // Le serveur refuse un gérant mineur : le bouton le dit avant le clic.
  const why = r.requester.is_adult ? null : pseudo + ' n’est pas majeur : il ne peut pas gérer la boutique.';

  return [
    detailHead(ctx, r),
    who,
    el('div', { class: 'adm-quote' },
      el('span', { class: 'bz-eyebrow', text: 'Numéro public de la boutique, à appeler avant de valider' }),
      el('p', {}, v.phone ? telLink(v.phone) : muted('aucun numéro connu'))),
    el('div', { class: 'adm-quote' },
      el('span', { class: 'bz-eyebrow', text: 'État actuel de la boutique' }),
      el('div', { class: 'bz-stack', style: { gap: '6px', marginTop: '8px' } },
        line('Adresse', addressOf(v) || '—'),
        line('Partenaire', v.is_partner
          ? el('span', {}, el('span', { class: 'bz-pill is-violet', text: 'Partenaire' }), v.partner_since ? ' depuis le ' + dateFr(v.partner_since) : null)
          : muted('Non')),
        line('Gérants', managers.length ? managers.map((m) => m.pseudo).join(', ') : muted('Aucun')),
        line('Source', SOURCES[v.source] || v.source || '—')),
      el('div', { class: 'bz-row', style: { marginTop: '10px' } },
        el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Voir dans l’annuaire', onclick: () => openDirectory(ctx, v.id) }))),
    v.is_partner ? null : el('div', { style: { marginTop: '12px' } }, checkbox(d, 'partner', 'Rendre aussi la boutique partenaire')),
    reasonField(d),
    ...decisionButtons(ctx, r, 'Valider l’affiliation', why)
  ];
}

// ---------- Liste ----------
function requestRow(ctx, x, current) {
  const create = x.type === 'CREATE';
  const p = x.proposed || {};
  const v = x.venue;
  // Une fiche OSM n'a pas toujours de ville : on se rabat sur son code postal,
  // puis sur son adresse, pour que la ligne dise où elle est.
  const place = create ? [p.city, p.department].filter(Boolean).join(' · ') : (v ? v.city || v.postal_code || v.address || '' : '');
  const who = create
    ? 'par ' + pseudoOf(x) + ' · ' + sinceFr(x.created_date)
    : pseudoOf(x) + ' demande à la gérer · ' + sinceFr(x.created_date);
  const titleStyle = { display: 'block', fontFamily: 'var(--font-ui)', fontSize: '12.5px', overflowWrap: 'anywhere' };
  if (!create && !v) titleStyle.color = 'var(--text-muted)';
  return el('button', {
    class: 'adm-item', type: 'button', 'aria-current': current ? 'true' : 'false',
    onclick: () => openRequest(ctx, x.id)
  },
  el('b', { style: titleStyle, text: titleOf(x) }),
  place ? el('div', { class: 'bz-small bz-muted', style: { marginTop: '4px' }, text: place }) : null,
  el('div', { class: 'bz-small bz-muted', style: { marginTop: '3px' }, text: who }));
}

// ---------- Rendu ----------
// ctx : { rerender, toast, ask, after, icon, narrow, phone, pane, openPane,
// closePane, paneTop, backButton, paneHead }, fournis par admin.js au moment
// du rendu.
//
// Un chargement de la file ne redessine que si « À valider » est encore à
// l'écran. Sur l'Annuaire, ce redessin détacherait le champ de recherche
// pendant que l'admin y tape, et fermerait le clavier du téléphone.
const rerenderPending = (ctx) => () => { if (vn.level === 'pending') ctx.rerender(); };

export function renderVenues(ctx) {
  const narrow = ctx.narrow;
  const phone = ctx.phone;
  const refresh = () => loadVenues().then(rerenderPending(ctx));
  // Première ouverture, ou sous-onglet changé : on charge sa liste.
  if (!vn.absent && !vn.error && !vn.loading && (vn.list === null || vn.listType !== vn.type)) refresh();

  if (vn.absent) {
    return el('section', { class: 'bz-card adm-agent-empty', style: { marginTop: '16px' } },
      el('span', { class: 'adm-agent-empty-icon' }, ctx.icon('venues', 22)),
      el('b', { text: 'Boutiques : pas encore branché côté serveur' }),
      el('p', { class: 'bz-small bz-muted', text: 'Ce serveur ne connaît pas encore /admin/venues. Les demandes des membres apparaîtront ici dès que l’API qui les reçoit sera en ligne.' })
    );
  }

  const tabBtn = (selected, label, count, onclick) => el('button', {
    class: 'bz-tab', type: 'button', role: 'tab', 'aria-selected': String(selected), onclick
  }, label, count === null ? null : el('span', { class: 'bz-count', text: String(count) }));

  const levels = el('div', { class: 'bz-tabs', role: 'tablist', 'aria-label': 'Niveaux de l’onglet Boutiques', style: { marginTop: '16px' } },
    tabBtn(vn.level === 'pending', 'À valider', venuesPendingCount(), () => { if (vn.level === 'pending') return; vn.level = 'pending'; ctx.rerender(); }),
    // L'Annuaire se rouvre sur la dernière boutique consultée.
    tabBtn(vn.level === 'directory', 'Annuaire', null, () => { if (vn.level === 'directory') return; vn.level = 'directory'; ctx.rerender(); }));

  if (vn.level === 'directory') return renderDirectory(ctx, levels);

  const types = el('div', { class: 'bz-tabs', role: 'tablist', 'aria-label': 'Type de demande', style: { marginTop: '10px' } },
    ['CREATE', 'CLAIM'].map((t) => tabBtn(vn.type === t, t === 'CREATE' ? 'Créations' : 'Affiliations', vn.counts[t] || 0, () => {
      if (vn.type === t) return;
      vn.type = t;
      vn.selId = null;
      vn.error = null;
      ctx.rerender();
    })));

  const list = vn.listType === vn.type ? vn.list : null;
  // « Réessayer » relance le chargement lui-même : le rendu ne le relance que
  // pour une liste absente ou d'un autre sous-onglet, et le bandeau « Mise à
  // jour impossible » s'affiche justement au-dessus d'une liste déjà là.
  const retry = el('button', {
    class: 'bz-btn is-sm', type: 'button', text: 'Réessayer',
    onclick: () => { vn.error = null; const p = loadVenues(); ctx.rerender(); p.then(rerenderPending(ctx)); }
  });

  if (!list && vn.error) {
    return el('div', {}, levels, types,
      el('div', { class: 'bz-msg is-err', role: 'alert', style: { marginTop: '12px' } },
        el('span', { text: 'Boutiques indisponibles : ' + vn.error + ' ' }), retry));
  }
  if (!list) {
    return el('div', {}, levels, types, el('div', { class: 'bz-skeleton', style: { height: '140px', marginTop: '12px' } }));
  }

  // Les plus anciennes en premier, dans l'ordre de l'API. Sur grand écran, la
  // plus ancienne est ouverte d'office : décider l'une amène la suivante.
  const sel = list.find((x) => x.id === vn.selId) || (!narrow ? list[0] : null) || null;
  const showList = !narrow || ctx.pane !== PANE;
  const showDetail = narrow ? ctx.pane === PANE : !!sel;

  const rows = el('div', { class: 'adm-list' }, list.map((x) => requestRow(ctx, x, !!sel && x.id === sel.id)));
  if (!list.length) {
    rows.append(el('p', { class: 'bz-small bz-muted', style: { padding: '16px', margin: '0' },
      text: vn.type === 'CREATE' ? 'Aucune création en attente.' : 'Aucune affiliation en attente.' }));
  }

  let detail = null;
  if (showDetail) {
    detail = el('div', { class: 'bz-card adm-detail' });
    if (sel) put(detail, sel.type === 'CREATE' ? createDetail(ctx, sel) : claimDetail(ctx, sel));
    else detail.append(el('p', { class: 'bz-small bz-muted', style: { margin: '0' }, text: 'Cette demande n’est plus en attente.' }));
  }

  return el('div', {},
    showList ? levels : null,
    showList ? types : null,
    showList && vn.error ? el('div', { class: 'bz-msg is-err', role: 'alert', style: { marginTop: '12px' } },
      el('span', { text: 'Mise à jour impossible : ' + vn.error + ' ' }), retry) : null,
    el('div', { class: 'adm-split', style: { marginTop: '12px' } },
      showList ? el('section', { class: 'bz-card adm-list-card' },
        el('div', { class: 'adm-list-head', text: (vn.type === 'CREATE' ? 'Créations' : 'Affiliations') + ' · ' + list.length + (vn.loading ? ' · mise à jour…' : '') }),
        rows) : null,
      showDetail && narrow ? (phone && sel
        ? ctx.paneHead('Toutes les demandes', titleOf(sel), sel.type === 'CREATE' ? 'Création · par ' + pseudoOf(sel) : 'Affiliation · ' + pseudoOf(sel), typePill(sel))
        : ctx.backButton('Toutes les demandes')) : null,
      detail
    )
  );
}

// ---------- Annuaire ----------
// Toutes les boutiques, 50 par page, cherchées par nom, ville ou département
// (GET /admin/venues), et la fiche admin de celle qu'on ouvre
// (GET /admin/venues/:id). Chaque geste de la fiche est inscrit au journal
// par le serveur.
const FIELD_KEYS = ['name', 'address', 'postal_code', 'city', 'phone'];
const venuePath = (v) => '/admin/venues/' + encodeURIComponent(v.id);
const plural = (n, one, many) => n.toLocaleString('fr-FR') + ' ' + (n > 1 ? many : one);

// Ne lève jamais. `page` : la page voulue, qui ne devient `dir.page` que si
// son chargement aboutit. Un échec reste dans `error`, que la liste affiche
// avec « Réessayer » - sauf avec `quiet`, pour un simple changement de page :
// la page et les lignes d'avant restent alors à l'écran, et l'appelant
// affiche l'échec en toast. Rend le message d'erreur, ou null.
async function loadDirectory({ page = dir.page, quiet = false } = {}) {
  const seq = ++dir.seq;
  dir.loading = true;
  const q = dir.q.trim();
  const params = [q ? 'q=' + encodeURIComponent(q) : null, dir.partnerOnly ? 'partner=1' : null, page > 1 ? 'page=' + page : null].filter(Boolean);
  try {
    const data = await call('/admin/venues' + (params.length ? '?' + params.join('&') : ''));
    if (seq !== dir.seq) return null;
    const venues = data.venues || [];
    const total = data.total || 0;
    // Le serveur borne la page (1 à 1000), et la sienne fait foi.
    const got = data.page || page;
    // Mais il ne la borne pas à la dernière : quand un geste ou un filtre a fait
    // fondre le total, la page courante peut revenir vide, sans rien pour en
    // sortir. On charge alors la dernière qui existe, ou la première. La cible
    // descend à chaque tour : la boucle s'arrête forcément.
    if (!venues.length && got > 1) {
      return await loadDirectory({ page: Math.min(got - 1, Math.max(1, Math.ceil(total / PAGE))), quiet });
    }
    dir.venues = venues;
    dir.total = total;
    dir.alerts = Array.isArray(data.counter_alerts) ? data.counter_alerts : [];
    dir.page = got;
    dir.error = null;
    return null;
  } catch (e) {
    if (seq !== dir.seq) return null;
    if (!quiet) dir.error = e.message;
    return e.message;
  } finally {
    if (seq === dir.seq) dir.loading = false;
  }
}

// Ne lève jamais non plus. Une boutique supprimée (404) ne laisse pas sa
// dernière fiche à l'écran.
async function loadDirVenue(id) {
  const seq = ++dir.venueSeq;
  dir.venueLoading = true;
  try {
    const v = await call('/admin/venues/' + encodeURIComponent(id));
    if (seq !== dir.venueSeq) return;
    dir.venue = v;
    dir.venueError = null;
  } catch (e) {
    if (seq !== dir.venueSeq) return;
    if (e.status === 404) {
      if (dir.venue && dir.venue.id === id) dir.venue = null;
      dir.venueError = 'Cette boutique n’existe plus.';
    } else {
      dir.venueError = e.message;
    }
  } finally {
    if (seq === dir.venueSeq) dir.venueLoading = false;
  }
}

const currentVenue = () => (dir.venue && dir.venue.id === vn.dirVenueId ? dir.venue : null);

// La fiche choisie se charge d'elle-même, une fois ; une erreur attend
// « Réessayer ». Si l'admin en a choisi une autre pendant le chargement, le
// repeint qui suit voit que la fiche reçue n'est pas la bonne et relance.
function ensureVenue() {
  if (vn.dirVenueId && !currentVenue() && !dir.venueLoading && !dir.venueError) loadDirVenue(vn.dirVenueId).then(repaintDetail);
}

function pickVenue(id) {
  if (vn.dirVenueId === id) return;
  vn.dirVenueId = id;
  dir.venueError = null;
}

// Sur grand écran, choisir une boutique ne change que la fiche et la ligne
// marquée : un redessin complet recréait la liste, qui repartait de son haut
// et laissait sortir du cadre la boutique qu'on venait de choisir. Sur écran
// étroit, la fiche prend la place de la liste : là, on redessine.
function selectVenue(ctx, id) {
  pickVenue(id);
  const view = dir.view;
  if (!ctx.narrow && view && view.detail && view.detail.isConnected) {
    for (const row of view.rows.childNodes) {
      if (row.getAttribute && row.getAttribute('data-venue')) row.setAttribute('aria-current', row.getAttribute('data-venue') === id ? 'true' : 'false');
    }
    paintDetail(view);
    return;
  }
  ctx.openPane(DIR_PANE);
  ctx.rerender();
  ctx.paneTop();
}

// Après une décision dans « À valider » : la liste de l'Annuaire et la fiche en
// cache de la boutique concernée ne sont plus sûres. La liste se relit au
// prochain rendu de l'Annuaire, ses lignes restant à l'écran le temps de la
// réponse ; la fiche est oubliée, et se recharge quand on la rouvre.
function staleDirectory(venueId) {
  dir.stale = true;
  if (venueId && dir.venue && dir.venue.id === venueId) dir.venue = null;
}

// Repeindre sur place la liste, ou la fiche, de l'écran affiché. Rien quand
// elles ne sont pas à l'écran (volet ouvert, autre niveau, autre onglet) : le
// prochain rendu les peindra depuis l'état. Sur écran étroit, la fiche arrivée
// redessine tout, parce que l'en-tête du volet porte son nom.
function repaintList() {
  const view = dir.view;
  if (view && view.rows.isConnected) paintList(view);
}
function repaintDetail() {
  const view = dir.view;
  if (!view || !view.detail || !view.detail.isConnected) return;
  if (view.ctx.narrow) view.ctx.rerender();
  else paintDetail(view);
}

// Recharger la liste, en montrant « mise à jour… » tout de suite. Rend ce que
// rend loadDirectory : le message d'un échec, ou null.
function refreshList(opts) {
  const p = loadDirectory(opts).then((err) => { repaintList(); return err; });
  repaintList();
  return p;
}

// Un changement de page raté ne change rien à l'écran : l'ancienne page reste,
// et l'échec passe en toast.
async function goPage(view, page) {
  const err = await refreshList({ page, quiet: true });
  if (err) return view.ctx.toast(err, 'err');
  view.rows.scrollTop = 0;
  dir.listScroll = 0;
  // Sur écran étroit la liste ne défile pas seule : on remonte à son haut,
  // sous la barre du site, si « Suivant » l'a laissé hors de l'écran.
  if (!view.card.isConnected || typeof view.card.getBoundingClientRect !== 'function') return;
  const top = view.card.getBoundingClientRect().top;
  if (top < 0) window.scrollTo({ top: Math.max(0, top + window.scrollY - 72), behavior: 'instant' });
}

// Une nouvelle recherche (frappe, Entrée, filtre « Partenaires uniquement »)
// repart du haut de la liste, comme un changement de page. Avant, elle gardait
// le défilement de l'ancienne liste : la nouvelle s'ouvrait au milieu, sur des
// lignes qui n'avaient rien à voir, et `listScroll` le rendait encore au rendu
// complet suivant (défaut relevé au contrôle du lot B). Le haut n'est rendu
// qu'à l'arrivée de la liste : pendant le chargement, l'ancienne reste où
// l'admin l'a laissée. Une recherche ratée ne bouge rien, son erreur s'affiche
// au-dessus des anciennes lignes.
async function searchFromTop() {
  const err = await refreshList({ page: 1 });
  if (err) return;
  dir.listScroll = 0;
  const view = dir.view;
  if (view && view.rows.isConnected) view.rows.scrollTop = 0;
}

// Ce que l'admin a écrit dans une fiche : la note, le champ « Affilier » et,
// pour une boutique créée sur demande, ses champs. Après un enregistrement,
// seule la partie enregistrée repart de ce que le serveur a rendu.
function dirDraftOf(v) {
  let d = dir.drafts.get(v.id);
  if (!d) {
    d = {};
    resetDraft(d, v, ['note', 'identifier', 'fields']);
    dir.drafts.set(v.id, d);
  }
  return d;
}
function resetDraft(d, v, parts) {
  if (parts.includes('note')) d.note = (v.profile && v.profile.partner_note) || '';
  if (parts.includes('identifier')) d.identifier = '';
  if (parts.includes('fields')) for (const k of FIELD_KEYS) d[k] = v[k] || '';
}

// Un geste sur la fiche ouverte, un seul à la fois. Toutes ces routes rendent
// la fiche à jour : elle remplace l'ancienne, puis after() relit la liste (les
// pastilles ont pu changer) et le journal, redessine et affiche le toast.
async function venueGesture(ctx, v, send, { message, reset = [], busy = true }) {
  if (dir.busy) return;
  dir.busy = busy;
  ctx.rerender();
  let fresh;
  try {
    fresh = await send();
  } catch (e) {
    dir.busy = false;
    // 404 : la boutique, le compte ou le gérant n'existe pas ou plus. 409 : le
    // geste est refusé (boutique OpenStreetMap, compte mineur, banni, déjà
    // gérant, pseudo porté par plusieurs comptes). La fiche affichée peut être
    // fausse : on la relit, avec la liste. Un 400 (un champ refusé) ne change
    // rien : la saisie reste, pour être corrigée.
    if (e.status === 404 || e.status === 409) await ctx.after(null, loadDirectory, () => loadDirVenue(v.id));
    else ctx.rerender();
    ctx.toast(e.message, 'err');
    return;
  }
  dir.busy = false;
  if (fresh && fresh.id) {
    dir.venue = fresh;
    resetDraft(dirDraftOf(fresh), fresh, reset);
  }
  await ctx.after(typeof message === 'function' ? message(fresh || v) : message, loadDirectory);
}

// LA FIN D'UN STATUT OU D'UN ACCÈS SE MOTIVE ET S'ANNONCE (conditions des
// boutiques, art. 10, 19/10/2026) : le motif part à la boutique, et la fin
// attend 30 jours, sauf obligation légale ou manquements répétés. Le serveur
// refuse sans motif, et prévient lui-même les gérants (dans l'appli et par
// courriel, sans réglage qui l'en empêche).
const END_FIELDS = [
  { name: 'reason', label: 'Motif (envoyé à la boutique)', type: 'textarea', required: true, placeholder: 'Ex. : plus aucun événement publié depuis six mois (article 3).' },
  {
    name: 'mode', label: 'Délai', type: 'select',
    options: [
      { value: 'notice', label: 'Dans 30 jours : la règle' },
      { value: 'legal', label: 'Tout de suite : obligation légale ou réglementaire' },
      { value: 'repeated_breach', label: 'Tout de suite : manquements répétés aux conditions' }
    ]
  }
];
// Masquer un contenu : un motif, envoyé aux gérants, et c'est tout.
const HIDE_FIELDS = [
  { name: 'reason', label: 'Motif (envoyé aux gérants de la boutique)', type: 'textarea', required: true, placeholder: 'Ex. : propos injurieux envers l’auteur de l’avis.' }
];
const endBody = (values) => ({ end_reason: values.reason, end_mode: values.mode });
// Une fin déjà annoncée ne s'avance que par une des deux exceptions : la boîte
// ne propose alors plus la règle des 30 jours, que le serveur refuserait.
const endFields = (alreadyAnnounced) => (alreadyAnnounced
  ? [END_FIELDS[0], { ...END_FIELDS[1], options: END_FIELDS[1].options.filter((o) => o.value !== 'notice') }]
  : END_FIELDS);

// `end` : les valeurs de la boîte de dialogue, pour retirer le statut. Sans
// elle, le statut est donné, ou la fin annoncée annulée.
function setPartner(ctx, v, next, end = null) {
  const body = next ? { partner: true } : { partner: false, ...endBody(end) };
  return venueGesture(ctx, v, () => call(venuePath(v), { method: 'PATCH', body }), {
    message: (f) => {
      const endsAt = f.profile && f.profile.partner_ends_at;
      if (next) return v.profile && v.profile.partner_ends_at ? v.name + ' reste partenaire : la fin annoncée est annulée, et la boutique prévenue.' : v.name + ' est partenaire.';
      return endsAt
        ? v.name + ' reste partenaire jusqu’au ' + dateFr(endsAt) + ' : la boutique est prévenue.'
        : v.name + ' n’est plus partenaire : la boutique est prévenue.';
    },
    busy: { partner: next }
  });
}

function saveNote(ctx, v) {
  const note = dirDraftOf(v).note.trim();
  return venueGesture(ctx, v, () => call(venuePath(v), { method: 'PATCH', body: { partner_note: note } }), {
    message: (f) => (f.profile && f.profile.partner_note ? 'Note enregistrée.' : 'Note effacée.'),
    reset: ['note']
  });
}

// N'envoie que les champs changés : le serveur inscrit au journal ceux qu'il
// reçoit, et « nom, adresse, code postal, ville, téléphone » pour une faute
// de frappe dans le nom mentirait. Un téléphone vidé part vide, ce qui
// l'efface.
function saveFields(ctx, v) {
  const d = dirDraftOf(v);
  const body = {};
  for (const k of FIELD_KEYS) {
    const next = d[k].trim();
    if (next !== (v[k] || '')) body[k] = next;
  }
  if (!Object.keys(body).length) return ctx.toast('Rien n’a changé.', 'note');
  return venueGesture(ctx, v, () => call(venuePath(v), { method: 'PATCH', body }), { message: 'Fiche enregistrée.', reset: ['fields'] });
}

function addManager(ctx, v) {
  const identifier = dirDraftOf(v).identifier.trim();
  if (!identifier) return ctx.toast('Donne un pseudo ou un e-mail.', 'err');
  const before = new Set((v.managers || []).map((m) => m.user_id));
  return venueGesture(ctx, v, () => call(venuePath(v) + '/managers', { method: 'POST', body: { identifier } }), {
    message: (f) => {
      const added = (f.managers || []).find((m) => !before.has(m.user_id));
      return (added ? added.pseudo : identifier) + ' gère maintenant ' + f.name + '.';
    },
    reset: ['identifier']
  });
}

// Efface ce que la boutique a saisi dans « Ma fiche » : un gérant retiré, ou
// dont le compte est supprimé, laisse sinon son texte publié, et rien d'autre
// ne peut le retirer. Le statut partenaire et la note interne sont à l'équipe
// et restent. Le serveur l'inscrit au journal (« Fiche boutique »).
async function clearProfile(ctx, v) {
  if (dir.busy) return;
  const ok = await ctx.ask({
    title: 'Effacer ce que la boutique a saisi',
    text: 'La présentation, les jeux, les horaires et le contact saisis dans l’appli disparaissent de la fiche de ' + v.name + '. Le statut partenaire et la note interne restent.',
    confirmLabel: 'Effacer', tone: 'red'
  });
  if (!ok) return;
  return venueGesture(ctx, v, () => call(venuePath(v), { method: 'PATCH', body: { clear_profile: true } }), {
    message: 'Ce que ' + v.name + ' avait saisi est effacé.'
  });
}

async function removeManager(ctx, v, m) {
  if (dir.busy) return;
  const values = await ctx.ask({
    title: 'Retirer ' + (m.pseudo || 'ce gérant') + ' des gérants',
    text: (m.pseudo || 'Ce compte') + ' est prévenu du motif et de la date, dans l’appli et par courriel. Dans 30 jours, il garde la fiche jusque-là ; tout de suite, seulement pour une obligation légale ou des manquements répétés.',
    fields: endFields(!!m.ends_at),
    confirmLabel: 'Retirer', tone: 'red'
  });
  if (!values) return;
  const who = m.pseudo || 'Ce compte';
  return venueGesture(ctx, v, () => call(venuePath(v) + '/managers/' + encodeURIComponent(m.user_id), { method: 'DELETE', body: endBody(values) }), {
    message: (f) => {
      const still = (f.managers || []).find((x) => x.user_id === m.user_id);
      return still && still.ends_at
        ? who + ' gère ' + v.name + ' jusqu’au ' + dateFr(still.ends_at) + ' : il est prévenu.'
        : who + ' ne gère plus ' + v.name + ' : il est prévenu.';
    }
  });
}

// Annuler la fin annoncée d'un accès : affilier de nouveau le même compte,
// que le serveur reconnaît et prévient.
function keepManager(ctx, v, m) {
  return venueGesture(ctx, v, () => call(venuePath(v) + '/managers', { method: 'POST', body: { identifier: m.email } }), {
    message: (m.pseudo || 'Ce compte') + ' garde la fiche de ' + v.name + ' : la fin annoncée est annulée.'
  });
}

// Une demande en attente sur la boutique ouverte : « À valider », dans son
// sous-onglet, sur elle. La file est relue, la demande pouvant être plus
// récente que la liste chargée.
function openPendingRequest(ctx, r) {
  vn.level = 'pending';
  vn.type = r.type === 'CREATE' ? 'CREATE' : 'CLAIM';
  vn.selId = r.id;
  vn.error = null;
  const p = loadVenues();
  ctx.openPane(PANE);
  ctx.rerender();
  ctx.paneTop();
  p.then(rerenderPending(ctx));
}

// Les pastilles d'une ligne de la liste. La fiche n'a pas les mêmes champs :
// ficheFlags les en déduit. La référence du QR du comptoir reste à la
// boutique quand son code est désactivé : la pastille le dit, pour qu'un
// sticker retrouvé ne passe pas pour un sticker qui marche.
function venuePills(v) {
  return [
    v.is_partner ? el('span', { class: 'bz-pill is-violet', text: 'Partenaire' }) : null,
    v.is_managed ? el('span', { class: 'bz-pill is-green', text: 'Gérée' }) : null,
    v.source === 'manual' ? el('span', { class: 'bz-pill is-amber', text: 'Hors OSM' }) : null,
    v.counter_ref ? el('span', { class: 'bz-pill is-grey', title: 'Référence du QR code du comptoir', text: v.counter_ref + (v.counter_live ? '' : ' · désactivé') }) : null,
    v.counter_alert ? el('span', { class: 'bz-pill is-red', title: 'QR code du comptoir validé anormalement souvent', text: 'Alerte QR' }) : null
  ].filter(Boolean);
}
const ficheFlags = (v) => ({
  is_partner: !!(v.profile && v.profile.partner_since),
  is_managed: (v.managers || []).length > 0,
  source: v.source,
  counter_ref: counterRefOf(v),
  counter_live: !!v.counter_code,
  counter_alert: !!(v.counter_code && v.counter_alert)
});
// La référence d'une boutique : la sienne, donnée au premier QR et gardée
// ensuite ; celle du code vivant avec un serveur qui ne la rend pas encore.
const counterRefOf = (v) => v.counter_ref || (v.counter_code && v.counter_code.ref) || null;

function venueRow(ctx, v) {
  const place = [v.city, v.department].filter(Boolean).join(' · ');
  const pills = venuePills(v);
  return el('button', {
    class: 'adm-item', type: 'button', 'data-venue': v.id, 'aria-current': v.id === vn.dirVenueId ? 'true' : 'false',
    onclick: () => selectVenue(ctx, v.id)
  },
  el('div', { class: 'bz-row', style: { gap: '8px', flexWrap: 'nowrap', alignItems: 'flex-start' } },
    el('b', { style: { fontFamily: 'var(--font-ui)', fontSize: '12.5px', flex: '1', minWidth: '0', overflowWrap: 'anywhere' }, text: v.name || '—' }),
    pills.length ? el('span', { class: 'bz-row', style: { gap: '4px', justifyContent: 'flex-end', maxWidth: '55%' } }, pills) : null),
  place ? el('div', { class: 'bz-small bz-muted', style: { marginTop: '4px' }, text: place }) : null);
}

// Le bandeau au-dessus de la liste : les QR codes de comptoir validés
// anormalement souvent, toutes boutiques. Chacun mène à sa fiche, où l'on
// régénère.
function paintAlerts(view) {
  const box = clear(view.alerts);
  const list = dir.alerts || [];
  if (!list.length) return;
  box.append(el('div', { class: 'adm-agent-alert', role: 'alert', style: { marginTop: '12px' } },
    el('b', { text: list.length > 1 ? list.length + ' QR codes de comptoir validés anormalement souvent' : 'Un QR code de comptoir validé anormalement souvent' }),
    el('ul', {}, list.map((a) => el('li', {},
      el('span', { class: 'adm-agent-alert-count', text: a.ref || '—' }),
      el('span', { style: { flex: '1', minWidth: '0', overflowWrap: 'anywhere' } },
        el('b', { text: a.venue_name || 'Boutique' }),
        el('small', { text: a.message || '' })),
      el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Ouvrir la fiche', onclick: () => selectVenue(view.ctx, a.venue_id) }))))));
}

function paintList(view) {
  const { ctx, head, rows, pager } = view;
  head.textContent = (dir.venues ? plural(dir.total, 'boutique', 'boutiques') : 'Boutiques') + (dir.loading ? ' · mise à jour…' : '');
  paintAlerts(view);
  clear(rows);
  clear(pager);
  // Pas l'attribut hidden : un display en ligne l'emporterait sur lui.
  pager.style.display = 'none';
  const retry = () => el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Réessayer', onclick: () => { dir.error = null; refreshList(); } });
  if (!dir.venues) {
    rows.append(dir.error
      ? el('div', { class: 'bz-msg is-err', role: 'alert', style: { margin: '14px' } }, el('span', { text: 'Annuaire indisponible : ' + dir.error + ' ' }), retry())
      : el('div', { class: 'bz-skeleton', style: { height: '120px', margin: '14px' } }));
    return;
  }
  if (dir.error) {
    rows.append(el('div', { class: 'bz-msg is-err', role: 'alert', style: { margin: '10px 14px' } }, el('span', { text: 'Mise à jour impossible : ' + dir.error + ' ' }), retry()));
  }
  for (const v of dir.venues) rows.append(venueRow(ctx, v));
  if (!dir.venues.length) {
    rows.append(el('p', { class: 'bz-small bz-muted', style: { padding: '16px', margin: '0' },
      text: dir.q.trim() || dir.partnerOnly ? 'Aucune boutique ne correspond.' : 'Aucune boutique.' }));
  }
  const pages = Math.max(1, Math.ceil(dir.total / PAGE));
  // Toujours là au-delà de la page 1, même si le total a fondu entre-temps :
  // « Précédent » reste un moyen d'en revenir.
  if (pages > 1 || dir.page > 1) {
    pager.style.display = 'flex';
    put(pager,
      el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Précédent', disabled: dir.page <= 1 || dir.loading, onclick: () => goPage(view, dir.page - 1) }),
      el('span', { class: 'bz-tiny', text: 'Page ' + dir.page + ' / ' + pages }),
      el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Suivant', disabled: dir.page >= pages || dir.loading, onclick: () => goPage(view, dir.page + 1) }));
  }
}

function paintDetail(view) {
  ensureVenue();
  const box = clear(view.detail);
  const v = currentVenue();
  if (!vn.dirVenueId) {
    box.append(el('p', { class: 'bz-small bz-muted', style: { margin: '0' }, text: 'Choisis une boutique pour ouvrir sa fiche : partenaire, note interne, gérants.' }));
  } else if (v) {
    put(box, venueFiche(view.ctx, v));
  } else if (dir.venueError) {
    box.append(el('div', { class: 'bz-msg is-err', role: 'alert' },
      el('span', { text: dir.venueError + ' ' }),
      el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Réessayer', onclick: () => { dir.venueError = null; paintDetail(view); } })));
  } else {
    box.append(el('div', { class: 'bz-skeleton', style: { height: '160px' } }));
  }
}

// Un champ du brouillon d'une fiche, gardé à chaque frappe.
function draftInput(d, key, label, attrs, extra = null) {
  const id = 'vd-' + key;
  const node = el('input', Object.assign({ id, class: 'bz-input', autocomplete: 'off' }, attrs));
  node.value = d[key];
  node.addEventListener('input', () => { d[key] = node.value; });
  return { node, field: el('div', { class: 'bz-field' }, el('label', { class: 'bz-label', for: id, text: label }), node, extra) };
}

// Ce que la boutique a saisi dans « Ma fiche », dans l'appli, par opposition
// aux champs de l'équipe (partenaire, note interne). Même règle que le serveur
// (hasTypedProfile, routes/adminVenues.js) : rien de saisi, pas de section.
const typedProfile = (p) => !!(p && (p.description || (p.games && p.games.length) || p.hours || p.phone || p.website || p.instagram || p.pinned_message));
const DAYS = [['lun', 'Lun'], ['mar', 'Mar'], ['mer', 'Mer'], ['jeu', 'Jeu'], ['ven', 'Ven'], ['sam', 'Sam'], ['dim', 'Dim']];
// Les noms courts des 9 jeux, ceux de l'appli (mobile/src/constants/games.js).
const GAME_NAMES = {
  pokemon: 'Pokémon', yugioh: 'Yu-Gi-Oh!', onepiece: 'One Piece', lorcana: 'Lorcana', starwarsunlimited: 'Star Wars',
  magic: 'Magic', animalcrossing: 'Animal Crossing', dragonball: 'Dragon Ball Super', wow: 'Warcraft'
};

// Une ligne courte par jour, « fermé » pour un jour sans plage.
function hoursLines(hours) {
  const h = hours && typeof hours === 'object' ? hours : {};
  return DAYS.map(([key, label]) => {
    const ranges = (Array.isArray(h[key]) ? h[key] : []).filter((r) => Array.isArray(r) && r.length === 2);
    return el('div', { class: 'bz-small' },
      el('span', { class: 'bz-muted', style: { display: 'inline-block', width: '3em' }, text: label }),
      el('span', { text: ranges.length ? ranges.map((r) => r[0] + '–' + r[1]).join(', ') : 'fermé' }));
  });
}

// Masquer ou réafficher la présentation ou le message épinglé (24/12/2026). Le
// gérant peut toujours en écrire un autre, qui s'affichera.
async function setTextHidden(ctx, v, field, hidden) {
  if (dir.busy) return;
  let reason;
  if (hidden) {
    const values = await ctx.ask({
      title: field === 'description' ? 'Masquer la présentation' : 'Masquer le message épinglé',
      text: 'Les membres ne le liront plus. Les gérants le voient encore, marqué comme masqué, et peuvent en écrire un autre. Ils reçoivent le motif, dans l’appli et par courriel.',
      fields: HIDE_FIELDS,
      confirmLabel: 'Masquer', tone: 'red'
    });
    if (!values) return;
    reason = values.reason;
  }
  return venueGesture(ctx, v, () => call('/admin/venues/' + v.id + '/texts', { method: 'PATCH', body: { field, hidden, reason } }), {
    message: hidden ? 'Texte masqué.' : 'Texte réaffiché.'
  });
}

// Rien avec un serveur plus ancien, qui ne rend pas la date du masquage.
function textToggle(ctx, v, field, hiddenDate, busy) {
  if (hiddenDate === undefined) return null;
  return el('div', { class: 'bz-row', style: { marginTop: '6px', gap: '8px' } },
    hiddenDate ? el('span', { class: 'bz-tiny', style: { color: 'var(--text-danger)' }, text: 'Masqué le ' + dateFr(hiddenDate) }) : null,
    el('button', { class: 'bz-btn is-sm ' + (hiddenDate ? 'is-green' : 'is-red'), type: 'button', text: hiddenDate ? 'Réafficher' : 'Masquer', disabled: busy, onclick: () => setTextHidden(ctx, v, field, !hiddenDate) }));
}

function typedSection(ctx, v, busy) {
  const p = v.profile;
  if (!typedProfile(p)) return null;
  // Même garde que le site de la fiche d'origine : seul http(s) entre dans un lien.
  const site = p.website && /^https?:\/\//i.test(p.website)
    ? el('a', { href: p.website, target: '_blank', rel: 'noopener noreferrer', text: p.website })
    : p.website || null;
  const lines = [
    p.games && p.games.length ? line('Jeux', p.games.map((g) => GAME_NAMES[g] || g).join(', ')) : null,
    p.phone ? line('Téléphone', telLink(p.phone)) : null,
    site ? line('Site', site) : null,
    p.instagram ? line('Instagram', '@' + p.instagram) : null
  ].filter(Boolean);
  // Le message épinglé, tel que les membres le lisent en haut de la fiche.
  const pinned = p.pinned_message
    ? el('div', { style: { marginTop: '10px' } },
      el('span', { class: 'bz-tiny', style: { display: 'block', marginBottom: '4px' }, text: 'Message épinglé' + (p.pinned_message_date ? ' · le ' + dateFr(p.pinned_message_date) : '') }),
      el('p', { class: 'bz-small', style: { margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }, text: p.pinned_message }),
      textToggle(ctx, v, 'pinned_message', p.pinned_message_hidden_date, busy))
    : null;
  return el('div', { class: 'adm-quote' },
    el('span', { class: 'bz-eyebrow', text: 'Saisi par la boutique, dans l’appli' }),
    p.description ? el('p', { class: 'bz-small', style: { margin: '8px 0 0', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }, text: p.description }) : null,
    p.description ? textToggle(ctx, v, 'description', p.description_hidden_date, busy) : null,
    lines.length ? el('div', { class: 'bz-stack', style: { gap: '6px', marginTop: '10px' } }, lines) : null,
    p.hours ? el('div', { style: { marginTop: '10px' } },
      el('span', { class: 'bz-tiny', style: { display: 'block', marginBottom: '4px' }, text: 'Horaires' }),
      hoursLines(p.hours)) : null,
    pinned,
    el('div', { class: 'bz-row', style: { marginTop: '10px' } },
      el('button', { class: 'bz-btn is-sm is-red', type: 'button', text: 'Effacer ce que la boutique a saisi', disabled: busy, onclick: () => clearProfile(ctx, v) })));
}

// Masquer ou réafficher une réponse de la boutique à un avis. Masquée, elle
// disparaît pour les membres ; le gérant la voit encore, marquée, et ne peut
// plus la modifier. Le serveur l'inscrit au journal (« Réponse de boutique »).
async function setReplyHidden(ctx, v, r, hidden) {
  if (dir.busy) return;
  let reason;
  if (hidden) {
    const values = await ctx.ask({
      title: 'Masquer cette réponse',
      text: 'Les membres ne la verront plus. Les gérants la voient encore, marquée comme masquée, et ne peuvent plus la modifier. Ils reçoivent le motif, dans l’appli et par courriel.',
      fields: HIDE_FIELDS,
      confirmLabel: 'Masquer', tone: 'red'
    });
    if (!values) return;
    reason = values.reason;
  }
  return venueGesture(ctx, v, () => call('/admin/venues/replies/' + r.id, { method: 'PATCH', body: { hidden, reason } }), {
    message: hidden ? 'Réponse masquée.' : 'Réponse réaffichée.'
  });
}

// Les réponses de la boutique aux avis (les 20 plus récentes). Rien avec un
// ancien serveur, qui ne rend pas `replies`, ni quand il n'y en a aucune.
function repliesSection(ctx, v, busy) {
  const count = Number(v.replies_count) || 0;
  if (!Array.isArray(v.replies) || !count) return null;
  const rows = v.replies.map((r) => {
    const rv = r.review || {};
    const meta = ['par ' + (r.author_pseudo || 'gérant supprimé') + ' · le ' + dateFr(r.created_date)];
    if (r.edited_date) meta.push('modifiée');
    if (r.review_changed) meta.push('avis modifié après la réponse');
    return el('div', { class: 'bz-stack', style: { gap: '4px', marginTop: '12px' } },
      el('span', { class: 'bz-small bz-muted', style: { overflowWrap: 'anywhere' }, text: rv.stars + '/5 · ' + (rv.author_pseudo || 'membre') + ' : ' + (rv.comment || '') }),
      el('p', { class: 'bz-small', style: { margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }, text: r.text }),
      el('span', { class: 'bz-tiny', text: meta.join(' · ') }),
      el('div', { class: 'bz-row', style: { gap: '8px' } },
        r.hidden_date ? el('span', { class: 'bz-pill is-amber', text: 'Masquée' }) : null,
        r.hidden_date
          ? el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Réafficher', disabled: busy, onclick: () => setReplyHidden(ctx, v, r, false) })
          : el('button', { class: 'bz-btn is-sm is-red', type: 'button', text: 'Masquer', disabled: busy, onclick: () => setReplyHidden(ctx, v, r, true) })));
  });
  return el('div', { class: 'adm-quote' },
    el('span', { class: 'bz-eyebrow', text: 'Réponses aux avis · ' + count.toLocaleString('fr-FR') }),
    rows,
    count > 20 ? el('span', { class: 'bz-tiny', style: { display: 'block', marginTop: '10px' }, text: 'Les 20 plus récentes.' }) : null);
}

// Masquer ou réafficher un événement, ou une série entière. Masqué, il (elle)
// disparaît pour les membres, sur la fiche comme dans les Tournois du
// département ; les gérants le voient encore, marqué, et ne peuvent plus le
// modifier. Le serveur l'inscrit au journal (« Événement de boutique »).
async function setEventHidden(ctx, v, e, hidden) {
  if (dir.busy) return;
  let reason;
  if (hidden) {
    const values = await ctx.ask({
      title: 'Masquer cet événement',
      text: 'Les membres ne le verront plus, ni sur la fiche ni dans les Tournois du département. Ses gérants le voient encore, marqué comme masqué, et ne peuvent plus le modifier ; ils reçoivent le motif. La notification déjà reçue par les membres devient « événement masqué » ; un e-mail déjà parti ne se rappelle pas.',
      fields: HIDE_FIELDS,
      confirmLabel: 'Masquer', tone: 'red'
    });
    if (!values) return;
    reason = values.reason;
  }
  return venueGesture(ctx, v, () => call('/admin/venues/events/' + encodeURIComponent(e.id), { method: 'PATCH', body: { hidden, reason } }), {
    message: hidden ? 'Événement masqué.' : 'Événement réaffiché.'
  });
}

async function setSeriesHidden(ctx, v, s, hidden) {
  if (dir.busy) return;
  let reason;
  if (hidden) {
    const values = await ctx.ask({
      title: 'Masquer cette série',
      text: 'Les membres ne verront plus aucune de ses dates, ni sur la fiche ni dans les Tournois du département, et aucune date ne s’ajoute. Ses gérants la voient encore, marquée comme masquée, et ne peuvent plus la modifier ; ils reçoivent le motif. La notification déjà reçue par les membres devient « événement masqué » ; un e-mail déjà parti ne se rappelle pas.',
      fields: HIDE_FIELDS,
      confirmLabel: 'Masquer', tone: 'red'
    });
    if (!values) return;
    reason = values.reason;
  }
  return venueGesture(ctx, v, () => call('/admin/venues/event-series/' + encodeURIComponent(s.id), { method: 'PATCH', body: { hidden, reason } }), {
    message: hidden ? 'Série masquée.' : 'Série réaffichée.'
  });
}

// La description et le lien d'un événement ou d'une série. Le lien n'est
// cliquable que s'il commence par http(s) : un `javascript:` reste du texte.
function eventBody(x) {
  const out = [];
  if (x.description) out.push(el('span', { class: 'bz-small bz-muted', style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }, text: x.description }));
  if (x.link) {
    out.push(/^https?:\/\//i.test(x.link)
      ? el('a', { class: 'bz-small', href: x.link, target: '_blank', rel: 'noopener noreferrer', style: { overflowWrap: 'anywhere' }, text: x.link })
      : el('span', { class: 'bz-small bz-muted', style: { overflowWrap: 'anywhere' }, text: x.link }));
  }
  return out;
}

// Les pastilles d'état (annulé, arrêtée, masqué) et le bouton Masquer ou
// Réafficher. `hiddenLabel` s'accorde avec le nom (événement, série).
function stateControls(busy, hiddenDate, hiddenLabel, pill, set) {
  return el('div', { class: 'bz-row', style: { gap: '8px' } },
    pill ? el('span', { class: 'bz-pill is-grey', text: pill }) : null,
    hiddenDate ? el('span', { class: 'bz-pill is-amber', text: hiddenLabel }) : null,
    hiddenDate
      ? el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Réafficher', disabled: busy, onclick: () => set(false) })
      : el('button', { class: 'bz-btn is-sm is-red', type: 'button', text: 'Masquer', disabled: busy, onclick: () => set(true) }));
}

function notifiedText(n) {
  const count = Number(n) || 0;
  return count ? count.toLocaleString('fr-FR') + (count > 1 ? ' membres prévenus' : ' membre prévenu') : 'sans avis';
}

// Les événements de la boutique (les 20 plus récents), les dates masquées une
// à une d'une série comprises. Rien avec un ancien serveur, qui ne rend pas
// `events`, ni quand il n'y en a aucun.
function eventsSection(ctx, v, busy) {
  const count = Number(v.events_count) || 0;
  if (!Array.isArray(v.events) || !count) return null;
  const rows = v.events.map((e) => {
    const meta = ['par ' + (e.author_pseudo || 'gérant supprimé') + ' · publié le ' + dateFr(e.created_date)];
    if (e.edited_date) meta.push('modifié');
    meta.push(notifiedText(e.notified_count));
    if (e.series_id) meta.push('date d’une série');
    return el('div', { class: 'bz-stack', style: { gap: '4px', marginTop: '12px' } },
      el('strong', { style: { overflowWrap: 'anywhere' }, text: e.title }),
      el('span', { class: 'bz-small', text: (GAME_NAMES[e.game] || e.game) + ' · ' + dateTime(e.starts_at) }),
      eventBody(e),
      el('span', { class: 'bz-tiny', text: meta.join(' · ') }),
      stateControls(busy, e.hidden_date, 'Masqué', e.cancelled_date ? 'Annulé' : null, (hidden) => setEventHidden(ctx, v, e, hidden)));
  });
  return el('div', { class: 'adm-quote' },
    el('span', { class: 'bz-eyebrow', text: 'Événements · ' + count.toLocaleString('fr-FR') }),
    rows,
    count > 20 ? el('span', { class: 'bz-tiny', style: { display: 'block', marginTop: '10px' }, text: 'Les 20 plus récents.' }) : null);
}

// Les séries de la boutique (les 20 plus récentes). Masquer une série masque
// toutes ses dates d'un coup ; les dates masquées seules sont dans la section
// Événements.
function seriesSection(ctx, v, busy) {
  const count = Number(v.series_count) || 0;
  if (!Array.isArray(v.series) || !count) return null;
  const rows = v.series.map((s) => {
    const meta = ['par ' + (s.author_pseudo || 'gérant supprimé') + ' · publiée le ' + dateFr(s.created_date)];
    if (s.edited_date) meta.push('modifiée');
    meta.push(notifiedText(s.notified_count));
    const upcoming = Number(s.upcoming_count) || 0;
    const hours = s.start_time + (s.end_time ? '–' + s.end_time : '');
    return el('div', { class: 'bz-stack', style: { gap: '4px', marginTop: '12px' } },
      el('strong', { style: { overflowWrap: 'anywhere' }, text: s.title }),
      el('span', { class: 'bz-small', text: s.rhythm_label + ' · ' + hours + ' · ' + (GAME_NAMES[s.game] || s.game) }),
      el('span', { class: 'bz-small bz-muted', text: 'dès le ' + dateFr(String(s.first_date).slice(0, 10) + 'T12:00:00') + ' · ' + upcoming.toLocaleString('fr-FR') + (upcoming > 1 ? ' dates à venir' : ' date à venir') }),
      eventBody(s),
      el('span', { class: 'bz-tiny', text: meta.join(' · ') }),
      stateControls(busy, s.hidden_date, 'Masquée', s.stopped_date ? 'Arrêtée' : null, (hidden) => setSeriesHidden(ctx, v, s, hidden)));
  });
  return el('div', { class: 'adm-quote' },
    el('span', { class: 'bz-eyebrow', text: 'Séries · ' + count.toLocaleString('fr-FR') }),
    rows,
    count > 20 ? el('span', { class: 'bz-tiny', style: { display: 'block', marginTop: '10px' }, text: 'Les 20 plus récentes.' }) : null);
}

// Le nombre de membres qui ont coché la boutique dans leurs lieux de RDV. Un
// nombre, jamais qui : ni le gérant ni la console ne voient qui vient.
function hostingMembersText(n) {
  const count = Number(n) || 0;
  if (!count) return 'Aucun membre ne l’a cochée comme lieu de RDV.';
  if (count === 1) return '1 membre l’a cochée comme lieu de RDV.';
  return count.toLocaleString('fr-FR') + ' membres l’ont cochée comme lieu de RDV.';
}

// L'accueil des échanges (lot C), en lecture seule : le gérant le règle dans
// l'appli (Ma fiche boutique › Échanges chez toi). Une boutique qui n'est pas
// partenaire n'accueille rien, quelle que soit sa pause : elle garde pourtant
// ses membres, qui la retrouvent si le partenariat reprend. Sans horaires ni
// créneaux, l'appli propose un RDV chaque jour de 8 h à 19 h : la ligne le
// dit. Rien quand le serveur ne rend pas encore `hosting` (avant le lot C), ni
// pour une boutique non partenaire qui n'a rien à dire (aucun membre, pas en
// pause, aux heures d'ouverture) : c'est presque tout l'annuaire, et « inactif,
// aucun membre » sur chaque fiche n'apprendrait rien.
function hostingSection(v, flags) {
  const h = v.hosting;
  if (!h) return null;
  if (!(flags.is_partner || h.members_count > 0 || h.paused || !h.uses_opening_hours)) return null;
  const state = !flags.is_partner
    ? muted('inactif : la boutique n’est pas partenaire')
    : h.paused
      ? el('span', { class: 'bz-pill is-amber', text: 'En pause' })
      : el('span', { class: 'bz-pill is-green', text: 'Ouvert' });
  const openingHours = !!(v.profile && v.profile.hours);
  const mode = h.uses_opening_hours
    ? (openingHours ? 'aux heures d’ouverture' : 'aux heures d’ouverture · aucune saisie, de 8 h à 19 h')
    : 'créneaux choisis';
  return el('div', { class: 'adm-quote' },
    el('span', { class: 'bz-eyebrow', text: 'Accueil des échanges' }),
    el('div', { class: 'bz-stack', style: { gap: '6px', marginTop: '8px' } },
      line('Accueil', state),
      line('Heures', mode)),
    !h.uses_opening_hours && h.hours ? el('div', { style: { marginTop: '8px' } }, hoursLines(h.hours)) : null,
    el('p', { class: 'bz-small', style: { margin: '10px 0 0' }, text: hostingMembersText(h.members_count) }),
    el('span', { class: 'bz-tiny', style: { display: 'block', marginTop: '4px' }, text: 'Le gérant règle l’accueil dans l’appli, depuis Ma fiche boutique. Ni lui ni la console ne voient qui vient.' }));
}

// ---------- Le QR code du comptoir (31/10/2026, le passage récompensé) ----------
// Chaque boutique partenaire reçoit un sticker de comptoir ; son QR code
// porte https://boostz.fr/boutique/<code>, que le membre scanne avec l'appli
// pour valider son passage. La boutique garde sa référence (« B-042 ») du
// premier code à toujours : régénérer ne change que le code caché dans le QR.
// Depuis le 19/12/2026, le sticker est commun et le QR une étiquette collée
// dessus (counter-sticker.js) : « Étiquette QR » ouvre la planche avec cette
// boutique cochée ; « Sticker complet » garde le sticker de la seule boutique,
// QR compris, pour une impression à part.
// « Générer », « Régénérer » et « Désactiver » sont inscrits au journal par le
// serveur ; le sticker est dessiné ici (counter-sticker.js), et seul son
// téléchargement est signalé au serveur, pour le journal. Le code lui-même ne
// s'affiche qu'à travers son QR et son adresse : il vaut des Boosties.
const counterPath = (v, verb = '') => venuePath(v) + '/counter-code' + (verb ? '/' + verb : '');

function generateCounter(ctx, v) {
  return venueGesture(ctx, v, () => call(counterPath(v), { method: 'POST', body: {} }), {
    message: (f) => 'QR code ' + (counterRefOf(f) || '') + ' créé pour ' + v.name + ' : imprime son étiquette (« Étiquette QR »).'
  });
}

async function regenerateCounter(ctx, v) {
  if (dir.busy) return;
  const ref = counterRefOf(v);
  const ok = await ctx.ask({
    title: 'Régénérer le QR code ' + ref,
    text: 'L’étiquette QR collée chez ' + v.name + ' cessera de marcher tout de suite : la scanner ne rapportera plus rien. La référence ' + ref + ' ne change pas, seul le code du QR change. Il faudra imprimer la nouvelle étiquette et l’envoyer à la boutique, qui la collera par-dessus l’ancienne, en la recouvrant entièrement : un ancien QR resté visible ne rapporte plus rien et ferait croire à une panne.',
    confirmLabel: 'Régénérer', tone: 'red'
  });
  if (!ok) return;
  return venueGesture(ctx, v, () => call(counterPath(v, 'regenerate'), { method: 'POST', body: {} }), {
    message: 'Nouveau QR code pour ' + ref + ' : l’ancienne étiquette ne marche plus. Imprime la nouvelle (« Étiquette QR ») et envoie-la à ' + v.name + '.'
  });
}

async function disableCounter(ctx, v) {
  if (dir.busy) return;
  const ref = counterRefOf(v);
  const ok = await ctx.ask({
    title: 'Désactiver le QR code ' + ref,
    text: 'Le QR collé chez ' + v.name + ' cessera de marcher tout de suite : le scanner dira « Ce code n’est plus valable. » C’est le geste pour une boutique qui ne veut plus être partenaire ; demande-lui de retirer le sticker, qui ferait croire à une panne. Pour une étiquette abîmée, perdue ou qui circule en photo, « Régénérer » plutôt.',
    confirmLabel: 'Désactiver', tone: 'red'
  });
  if (!ok) return;
  return venueGesture(ctx, v, () => call(counterPath(v, 'disable'), { method: 'POST', body: {} }), {
    message: 'Le QR code ' + ref + ' est désactivé.'
  });
}

function saveFile({ name, blob }) {
  const href = URL.createObjectURL(blob);
  const link = el('a', { href, download: name, style: { display: 'none' } });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 60000);
}

// Les deux fichiers d'un clic, puis le journal. Si le serveur dit que le code
// n'est plus actif (un autre admin l'a régénéré ou désactivé entre-temps), la
// fiche est relue et l'admin prévenu : les fichiers partis ne marcheront pas.
async function downloadSticker(ctx, v) {
  if (dir.busy) return;
  const c = v.counter_code;
  dir.busy = true;
  ctx.rerender();
  let out;
  try {
    out = await stickerFiles(c.url, c.ref);
  } catch (e) {
    dir.busy = false;
    ctx.rerender();
    ctx.toast('Le sticker n’a pas pu être dessiné : ' + e.message, 'err');
    return;
  }
  for (const file of out.files) saveFile(file);
  try {
    await call(counterPath(v, 'downloaded'), { method: 'POST', body: { formats: ['svg', 'png'] } });
  } catch (e) {
    dir.busy = false;
    if (e.status === 404 || e.status === 409) {
      await ctx.after(null, loadDirectory, () => loadDirVenue(v.id));
      ctx.toast('Ce QR code n’est plus actif : les fichiers téléchargés ne marcheront pas. ' + e.message, 'err');
    } else {
      ctx.rerender();
      ctx.toast('Sticker téléchargé, mais le journal n’a pas pu l’inscrire : ' + e.message, 'err');
    }
    return;
  }
  dir.busy = false;
  await ctx.after(null);
  if (out.full) ctx.toast('Sticker ' + c.ref + ' téléchargé, en SVG et en PNG : prêt pour l’imprimeur.');
  else ctx.toast('Sticker ' + c.ref + ' téléchargé, mais le QR seul : ' + out.fallback + '.', 'note');
}

// ---------- Les stickers du comptoir (19/12/2026) ----------
// Le sticker est le même pour toutes les boutiques ; le QR de chacune est une
// étiquette collée dans son carré blanc (counter-sticker.js). Cette fenêtre
// donne les deux : le sticker commun, pour l'imprimeur, une fois pour toutes,
// et la planche des étiquettes des boutiques cochées, à imprimer sur une
// feuille A4 adhésive. La liste : les partenaires, toutes pages de
// l'Annuaire ; seules celles qui ont un QR vivant se cochent. L'adresse de
// chaque QR vient de sa fiche, relue au moment de dessiner : la liste ne la
// donne pas, et un code régénéré entre-temps ne doit pas partir imprimé.
// Chaque étiquette téléchargée est inscrite au journal, comme un sticker.
const urlOkOf = (c) => !!c && typeof c.url === 'string' && /^https:\/\//.test(c.url) && c.url.endsWith('/' + c.code);
// Les cases d'une feuille : 3 × 4 sur le design de 2026. labelSheetPdf ramène
// une case trop loin à la dernière de la feuille.
const SHEET_CELLS = 12;
// Par référence, celles qui n'en ont pas encore à la fin.
const byRef = (a, b) => (counterRefOf(a) ? 0 : 1) - (counterRefOf(b) ? 0 : 1)
  || String(counterRefOf(a) || '').localeCompare(String(counterRefOf(b) || ''), 'fr', { numeric: true })
  || String(a.name || '').localeCompare(String(b.name || ''), 'fr');

async function partnerVenues() {
  const out = [];
  for (let page = 1; page <= 40; page++) {
    const data = await call('/admin/venues?partner=1' + (page > 1 ? '&page=' + page : ''));
    const venues = data.venues || [];
    out.push(...venues);
    if (!venues.length || out.length >= (data.total || 0)) break;
  }
  return out.sort(byRef);
}

// `only` : la boutique d'une fiche, seule cochée ; sinon toutes celles qui
// ont un QR vivant.
function counterStickersDialog(ctx, { only = null } = {}) {
  if (document.querySelector('dialog.adm-stickers')) return;
  const st = { venues: null, error: null, checked: new Set(), busy: false, note: null };
  const body = el('div', { class: 'bz-stack', style: { gap: '14px' } });
  const dialog = el('dialog', { class: 'bz-dialog adm-stickers', 'aria-label': 'Stickers du comptoir' }, body);
  const close = () => {
    if (st.busy) return;
    dialog.close();
    dialog.remove();
  };
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  const start = el('select', { class: 'bz-input', id: 'stk-start', style: { width: 'auto' } },
    Array.from({ length: SHEET_CELLS }, (_, i) => el('option', { value: String(i), text: 'case ' + (i + 1) })));

  const load = async () => {
    st.error = null;
    paint();
    try {
      st.venues = await partnerVenues();
      st.checked = new Set(st.venues.filter((v) => v.counter_live && (!only || v.id === only)).map((v) => v.id));
    } catch (e) {
      st.error = e.message;
    }
    paint();
  };

  const run = async (label, fn) => {
    if (st.busy) return;
    st.busy = true;
    st.note = { type: 'note', text: label };
    paint();
    try {
      st.note = await fn();
    } catch (e) {
      st.note = { type: 'err', text: e.message };
    }
    st.busy = false;
    paint();
  };

  const downloadCommon = () => run('Dessin du sticker commun…', async () => {
    let out;
    try {
      out = await commonStickerFiles();
    } catch (e) {
      throw new Error('Le sticker commun n’a pas pu être dessiné : ' + e.message + '.');
    }
    for (const file of out.files) saveFile(file);
    return { type: 'ok', text: 'Sticker commun téléchargé, en SVG et en PNG : imprimer à 100 % (' + (out.print || '88 × 122 mm') + '), en nombre, pour toutes les boutiques.' };
  });

  const downloadSheet = () => run('Dessin de la planche…', async () => {
    const chosen = (st.venues || []).filter((v) => v.counter_live && st.checked.has(v.id));
    if (!chosen.length) throw new Error('Coche au moins une boutique.');
    const fiches = await Promise.all(chosen.map((v) => call(venuePath(v))));
    const dead = fiches.filter((f) => !urlOkOf(f.counter_code));
    if (dead.length) {
      throw new Error('Pas de QR actif pour ' + dead.map((f) => f.name || 'une boutique').join(', ') + ' : rien n’est imprimé. Ferme et rouvre la fenêtre pour relire la liste.');
    }
    const items = fiches.map((f) => ({ url: f.counter_code.url, ref: f.counter_code.ref || counterRefOf(f) || '', name: f.name, city: f.city }));
    let sheet;
    try {
      sheet = await labelSheetPdf(items, { start: Number(start.value) || 0 });
    } catch (e) {
      throw new Error('La planche n’a pas pu être dessinée : ' + e.message + '.');
    }
    saveFile(sheet);
    const journal = await Promise.allSettled(fiches.map((f) => call(counterPath(f, 'downloaded'), { method: 'POST', body: { formats: ['etiquette'] } })));
    const missed = journal.filter((r) => r.status === 'rejected').length;
    ctx.after(null);
    const refs = items.map((i) => i.ref).filter(Boolean).join(', ');
    return {
      type: missed ? 'err' : 'ok',
      text: 'Planche téléchargée : ' + plural(items.length, 'étiquette', 'étiquettes') + (refs ? ' (' + refs + ')' : '') + ', ' + plural(sheet.pages, 'page', 'pages')
        + '. Imprimer en taille réelle (100 %), sur une feuille A4 adhésive.'
        + (missed ? ' Le journal n’a pas pu en inscrire ' + plural(missed, 'étiquette', 'étiquettes') + '.' : '')
    };
  });

  const toggle = (v, on) => {
    if (on) st.checked.add(v.id);
    else st.checked.delete(v.id);
    paint();
  };

  function paint() {
    const live = (st.venues || []).filter((v) => v.counter_live);
    const count = live.filter((v) => st.checked.has(v.id)).length;
    let list;
    if (st.error) {
      list = el('div', { class: 'bz-msg is-err', role: 'alert' },
        el('span', { text: 'Liste des partenaires indisponible : ' + st.error + ' ' }),
        el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Réessayer', onclick: load }));
    } else if (!st.venues) {
      list = el('div', { class: 'bz-skeleton', style: { height: '84px' } });
    } else if (!st.venues.length) {
      list = el('p', { class: 'bz-small bz-muted', style: { margin: '0' }, text: 'Aucune boutique partenaire pour l’instant.' });
    } else {
      list = el('div', { class: 'adm-stk-list', role: 'group', 'aria-label': 'Boutiques dont imprimer l’étiquette' },
        st.venues.map((v) => {
          const id = 'stk-' + v.id;
          const ref = counterRefOf(v);
          return el('label', { class: 'adm-stk-row', for: id, 'aria-disabled': v.counter_live ? null : 'true' },
            el('input', { type: 'checkbox', id, checked: v.counter_live && st.checked.has(v.id), disabled: !v.counter_live || st.busy, onchange: (e) => toggle(v, e.target.checked) }),
            el('b', { class: 'adm-stk-ref', text: ref || '—' }),
            el('span', { class: 'adm-stk-name', text: [v.name, v.city].filter(Boolean).join(' · ') || '—' }),
            v.counter_live ? null : el('span', { class: 'bz-tiny', text: ref ? 'QR désactivé' : 'pas encore de QR' }));
        }));
    }
    const allOn = live.length > 0 && count === live.length;
    put(clear(body),
      el('h2', { class: 'bz-h3', style: { fontSize: '16px' }, text: 'Stickers du comptoir' }),
      el('p', { class: 'bz-small bz-muted', style: { margin: '0', lineHeight: '1.6' },
        text: 'Le sticker est le même pour toutes les boutiques. Le QR de chacune est une étiquette, imprimée ici et collée dans le carré blanc du sticker, entre ses repères. Un QR régénéré, c’est une étiquette neuve collée par-dessus l’ancienne, qu’elle recouvre entièrement.' }),
      el('section', { class: 'bz-stack', style: { gap: '8px' } },
        el('span', { class: 'bz-eyebrow', text: 'Le sticker commun' }),
        el('p', { class: 'bz-small', style: { margin: '0' }, text: 'Pour l’imprimeur, en nombre : 88 × 122 mm, fond perdu de 3 mm compris. Ni QR ni référence, un carré blanc et ses repères.' }),
        el('div', { class: 'bz-row' },
          el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Télécharger le sticker commun', disabled: st.busy, onclick: downloadCommon }))),
      el('section', { class: 'bz-stack', style: { gap: '8px' } },
        el('div', { class: 'bz-row', style: { justifyContent: 'space-between', gap: '8px' } },
          el('span', { class: 'bz-eyebrow', text: 'Les étiquettes QR' }),
          live.length > 1 ? el('button', { class: 'bz-btn is-sm', type: 'button', text: allOn ? 'Tout décocher' : 'Tout cocher', disabled: st.busy,
            onclick: () => { st.checked = allOn ? new Set() : new Set(live.map((v) => v.id)); paint(); } }) : null),
        list,
        el('div', { class: 'bz-row', style: { gap: '8px', alignItems: 'center' } },
          el('label', { class: 'bz-small', for: 'stk-start', text: 'Commencer à la' }), start),
        el('span', { class: 'bz-tiny', text: 'Feuille A4 adhésive pleine page : ' + SHEET_CELLS + ' étiquettes de 52 × 57 mm, de gauche à droite et de haut en bas. Une feuille déjà entamée reprend à sa première case libre.' }),
        el('div', { class: 'bz-row' },
          el('button', { class: 'bz-btn is-violet is-sm', type: 'button', disabled: st.busy || !count,
            text: count ? 'Télécharger la planche (' + plural(count, 'étiquette', 'étiquettes') + ')' : 'Télécharger la planche', onclick: downloadSheet }))),
      st.note ? el('div', { class: 'bz-msg is-' + st.note.type, role: st.note.type === 'err' ? 'alert' : 'status', text: st.note.text }) : null,
      el('div', { class: 'bz-row', style: { justifyContent: 'flex-end' } },
        el('button', { class: 'bz-btn', type: 'button', text: 'Fermer', disabled: st.busy, onclick: close })));
    start.disabled = st.busy;
  }

  document.body.append(dialog);
  dialog.showModal();
  load();
}

// Ce qu'on imprime. Le sticker complet (assets/sticker/comptoir.svg) donne
// sa taille ; le QR seul, le repli, se pose dans la zone QR du design.
// L'aperçu de la fiche montre le sticker commun une fois l'étiquette collée.
const PRINT_FULL = (print) => 'L’aperçu : le sticker commun, l’étiquette collée. « Étiquette QR » : la planche A4 à imprimer sur papier adhésif. « Sticker complet » : le sticker de cette seule boutique, QR compris, pour une impression à part (à 100 %, ' + (print || '88 × 122 mm, fond perdu de 3 mm compris') + ').';
const PRINT_QR_ONLY = 'À l’impression, le QR doit mesurer au moins 3 cm : imprime la carte du sticker à au moins 57 mm de large. Les fichiers sont à placer dans la zone QR du design, la référence sous le QR.';

// L'aperçu : le fichier SVG lui-même, dessiné par la console - le sticker
// complet, ou le QR seul si le design ne se charge pas, ce que la note
// d'impression dit alors. Une case blanche de la forme du sticker en
// attendant.
function counterPreview(c, note) {
  const img = el('img', { style: { display: 'block', width: '132px', height: 'auto', aspectRatio: '88 / 122', background: '#fff', borderRadius: '8px' } });
  const box = el('div', { style: { flex: 'none' } }, img);
  stickerPreviewSrc(c.url, c.ref)
    .then((p) => {
      img.alt = (p.full ? 'Sticker ' : 'QR code ') + c.ref;
      img.src = p.src;
      img.style.aspectRatio = 'auto';
      if (!p.full) Object.assign(img.style, { padding: '8px', borderRadius: '12px', boxSizing: 'content-box' });
      note.textContent = p.full ? PRINT_FULL(p.print) : 'Le design du sticker ne s’est pas chargé (' + p.fallback + ') : le téléchargement ne contiendra que le QR. ' + PRINT_QR_ONLY;
    })
    .catch((e) => { clear(box).append(el('span', { class: 'bz-tiny', style: { display: 'block', maxWidth: '148px' }, text: 'Aperçu indisponible : ' + e.message })); });
  return box;
}

const counterCount = (n) => (Number(n) || 0).toLocaleString('fr-FR');

function counterSection(ctx, v, flags, busy) {
  const c = v.counter_code;
  const ref = flags.counter_ref;
  const codes = Number(v.counter_codes_count) || 0;
  const tiny = (text) => el('span', { class: 'bz-tiny', style: { display: 'block', marginTop: '6px' }, text });
  // Le code n'entre dans le QR que s'il est bien au bout de l'adresse rendue :
  // un sticker imprimé ne se corrige plus.
  const urlOk = urlOkOf(c);
  const visits = v.counter_visits || {};
  const counts = codes > 0 ? [
    el('div', { style: { marginTop: '12px' } },
      line('Passages', 'aujourd’hui ' + counterCount(visits.today) + ' · 7 jours ' + counterCount(visits.days7) + ' · 30 jours ' + counterCount(visits.days30))),
    tiny('Passages validés, tous codes de la boutique, jour de Paris : des nombres, jamais qui.')
  ] : [];
  const generate = (why) => el('div', { class: 'bz-row', style: { marginTop: '10px' } },
    el('button', { class: 'bz-btn is-violet is-sm', type: 'button', text: 'Générer', disabled: busy || !!why, title: why, onclick: () => generateCounter(ctx, v) }));
  // Sans code vivant, la référence gardée par la boutique, marquée.
  const refLine = ref ? el('div', { class: 'bz-row', style: { gap: '8px', marginTop: '8px' } },
    el('span', { class: 'adm-kpi-value', style: { marginTop: '0' }, text: ref }),
    el('span', { class: 'bz-pill is-grey', text: 'désactivé' })) : null;

  // Un code vivant d'abord, quel que soit le statut : une boutique qui ne
  // serait plus partenaire avec un code encore vivant doit pouvoir le perdre.
  let body;
  if (!c && !flags.is_partner) {
    body = [refLine, generate('Réservé aux boutiques partenaires.'), tiny('Réservé aux boutiques partenaires.')];
  } else if (!c && !v.department) {
    const why = 'Il faut une adresse avec un code postal lisible : le passage vérifie le département de la boutique.';
    body = [refLine, generate(why), tiny(why + (v.source === 'manual' ? ' Corrige l’adresse plus bas.' : ' L’adresse vient d’OpenStreetMap et s’y corrige.'))];
  } else if (!c) {
    body = [
      refLine,
      el('p', { class: 'bz-small', style: { margin: '8px 0 0' }, text: codes > 0
        ? 'Le QR code ' + (ref ? ref + ' ' : '') + 'est désactivé : son sticker ne rapporte plus rien. « Générer » en crée un nouveau, sous la même référence.'
        : 'Pas encore de QR code. « Générer » donne à la boutique sa référence, qu’elle garde ensuite.' }),
      generate(null)
    ];
  } else {
    const endsAt = v.profile && v.profile.partner_ends_at;
    const note = el('span', { class: 'bz-tiny', style: { display: 'block', marginTop: '6px' }, text: PRINT_FULL(null) });
    body = [
      v.counter_alert ? el('div', { class: 'adm-agent-alert', role: 'alert', style: { marginTop: '10px' } },
        el('b', { text: v.counter_alert.level === 'day' ? 'Alerte du jour' : 'Alerte de la semaine' }),
        el('p', { class: 'bz-small', style: { margin: '6px 0 0', overflowWrap: 'anywhere' }, text: v.counter_alert.message }),
        el('div', { class: 'bz-row', style: { marginTop: '8px' } },
          el('button', { class: 'bz-btn is-sm is-red', type: 'button', text: 'Régénérer', disabled: busy, onclick: () => regenerateCounter(ctx, v) }))) : null,
      el('div', { class: 'bz-row', style: { gap: '14px', alignItems: 'flex-start', marginTop: '10px' } },
        urlOk ? counterPreview(c, note) : null,
        el('div', { class: 'bz-stack', style: { gap: '6px', flex: '1 1 180px', minWidth: '0' } },
          el('span', { class: 'adm-kpi-value', style: { marginTop: '0' }, text: c.ref || ref || '—' }),
          el('span', { class: 'bz-tiny', text: 'Créé le ' + dateFr(c.created_date) }),
          el('span', { class: 'bz-tiny', text: 'Adresse encodée' }),
          el('span', { class: 'bz-small', style: { overflowWrap: 'anywhere' }, text: c.url || '—' }))),
      urlOk ? null : el('div', { class: 'bz-msg is-err', role: 'alert', style: { marginTop: '10px' }, text: 'L’adresse rendue par le serveur ne se termine pas par le code : le sticker n’est pas dessiné.' }),
      el('div', { class: 'bz-row', style: { gap: '8px', marginTop: '12px' } },
        el('button', { class: 'bz-btn is-violet is-sm', type: 'button', text: 'Étiquette QR', disabled: busy || !urlOk, onclick: () => counterStickersDialog(ctx, { only: v.id }) }),
        el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Sticker complet', disabled: busy || !urlOk, onclick: () => downloadSticker(ctx, v) }),
        el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Régénérer', disabled: busy, onclick: () => regenerateCounter(ctx, v) }),
        el('button', { class: 'bz-btn is-sm is-red', type: 'button', text: 'Désactiver', disabled: busy, onclick: () => disableCounter(ctx, v) })),
      tiny('Retirer le statut partenaire rend aussi le code caduc, à la fin du préavis ; « Désactiver » le coupe tout de suite.' + (endsAt ? ' Fin annoncée : le code tombera le ' + dateFr(endsAt) + '.' : '')),
      note
    ];
  }
  return el('div', { class: 'adm-quote' },
    el('span', { class: 'bz-eyebrow', text: 'QR code du comptoir' }),
    body,
    counts);
}

// La fiche admin d'une boutique.
function venueFiche(ctx, v) {
  const d = dirDraftOf(v);
  const flags = ficheFlags(v);
  const busy = !!dir.busy;
  const manual = v.source === 'manual';
  const managers = v.managers || [];
  const pending = v.pending_requests || [];

  // L'identifiant OSM mène à la carte ; il n'est accepté que sous sa forme
  // « node/123 », et un site web que s'il commence par http(s) : aucun autre
  // schéma ne peut entrer dans un lien.
  const osmLink = !manual && /^(node|way|relation)\/\d+$/.test(v.osm_id || '')
    ? el('a', { href: 'https://www.openstreetmap.org/' + v.osm_id, target: '_blank', rel: 'noopener noreferrer', text: v.osm_id })
    : null;
  const source = manual ? 'Créée sur demande' : el('span', {}, 'OpenStreetMap', osmLink ? ' · ' : null, osmLink);
  const site = v.website && /^https?:\/\//i.test(v.website)
    ? el('a', { href: v.website, target: '_blank', rel: 'noopener noreferrer', text: v.website })
    : v.website || null;
  const pills = venuePills(flags);
  // Le numéro que voient les membres : celui que le gérant a saisi dans « Ma
  // fiche », sinon celui de la fiche d'origine (même règle que l'app,
  // lib/venueApi.js). PATCH, lui, n'écrit que celui de la fiche d'origine.
  const managerPhone = (v.profile && v.profile.phone) || null;
  const shownPhone = managerPhone || v.phone;

  // Le statut partenaire. Le retirer efface sa date côté serveur : on le
  // confirme. Annulé, la case revient cochée.
  // Pendant sa requête, la case montre la valeur visée, grisée : reprise de
  // l'ancienne fiche, elle semblerait revenir en arrière, comme un refus.
  const shownPartner = dir.busy && typeof dir.busy.partner === 'boolean' ? dir.busy.partner : flags.is_partner;
  const partnerBox = el('input', { type: 'checkbox', role: 'switch', checked: shownPartner, disabled: busy });
  partnerBox.addEventListener('change', async () => {
    const next = partnerBox.checked;
    if (!next) {
      const values = await ctx.ask({
        title: 'Retirer le statut partenaire',
        text: 'À la date de fin, ' + v.name + ' perd son badge PARTENAIRE, sa place en tête de liste et sa place parmi les lieux de RDV proposés. Les RDV déjà fixés chez elle restent ; ses événements publiés restent affichés, elle n’en publie plus. Ses gérants reçoivent le motif et la date, dans l’appli et par courriel ; dans 30 jours, elle reste partenaire jusque-là.',
        fields: endFields(!!(v.profile && v.profile.partner_ends_at)),
        confirmLabel: 'Retirer', tone: 'red'
      });
      if (!values) { partnerBox.checked = true; return; }
      return setPartner(ctx, v, false, values);
    }
    setPartner(ctx, v, true);
  });
  // Une fin annoncée : la date, le motif envoyé, et de quoi l'annuler.
  const partnerEndsAt = v.profile && v.profile.partner_ends_at;

  const note = el('textarea', { id: 'vd-note', class: 'bz-input', rows: '3', maxlength: '500', placeholder: 'Ex. : Contact : Julie, le samedi. Tournoi Lorcana chaque mois.' });
  note.value = d.note;
  note.addEventListener('input', () => { d.note = note.value; });

  const ident = el('input', { id: 'vd-identifier', class: 'bz-input', autocomplete: 'off', spellcheck: 'false', placeholder: 'Ex. : julie@exemple.fr', style: { flex: '1', minWidth: '0' } });
  ident.value = d.identifier;
  ident.addEventListener('input', () => { d.identifier = ident.value; });
  ident.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addManager(ctx, v); } });

  let fiche;
  if (manual) {
    // La règle du serveur, rappelée et vérifiée pendant la frappe : l'appli
    // tire le département de l'adresse, pas du code postal.
    const rule = el('span', { class: 'bz-tiny', text: 'L’adresse doit contenir le code postal.' });
    const checkRule = () => {
      const pc = d.postal_code.trim();
      rule.style.color = /^\d{5}$/.test(pc) && !d.address.includes(pc) ? 'var(--text-danger)' : '';
    };
    const name = draftInput(d, 'name', 'Nom', { maxlength: '120' });
    // 250, comme le serveur : une boutique créée sur demande compose « rue, CP
    // ville » jusqu'à 248 signes.
    const address = draftInput(d, 'address', 'Adresse', { maxlength: '250' }, rule);
    const postal = draftInput(d, 'postal_code', 'Code postal', { maxlength: '5', inputmode: 'numeric' });
    const city = draftInput(d, 'city', 'Ville', { maxlength: '80' });
    // Quand le gérant affiche son propre numéro, ce champ n'est pas celui que
    // voient les membres : son libellé le dit, pour qu'une correction qui ne se
    // voit pas dans l'app ne passe pas pour un bug.
    const phone = draftInput(d, 'phone', managerPhone ? 'Téléphone de la fiche d’origine' : 'Téléphone', { type: 'tel', maxlength: '30', placeholder: 'Aucun' });
    address.node.addEventListener('input', checkRule);
    postal.node.addEventListener('input', checkRule);
    checkRule();
    fiche = el('div', { class: 'adm-quote' },
      el('span', { class: 'bz-eyebrow', text: 'Fiche · créée sur demande, elle se corrige ici' }),
      el('div', { class: 'bz-stack', style: { gap: '10px', marginTop: '8px' } },
        name.field,
        address.field,
        el('div', { style: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 2fr)', gap: '10px', alignItems: 'start' } }, postal.field, city.field),
        phone.field),
      el('div', { class: 'bz-row', style: { marginTop: '10px' } },
        el('button', { class: 'bz-btn is-violet is-sm', type: 'button', text: 'Enregistrer', disabled: busy, onclick: () => saveFields(ctx, v) })));
  } else {
    fiche = el('p', { class: 'bz-tiny', style: { margin: '14px 0 0' }, text: 'Nom et adresse viennent d’OpenStreetMap et s’y corrigent.' });
  }

  return [
    ctx.phone ? null : el('div', { class: 'bz-row', style: { alignItems: 'flex-start' } },
      el('b', { style: { fontFamily: 'var(--font-display)', fontSize: '15px', flex: '1', minWidth: '0', overflowWrap: 'anywhere' }, text: v.name || '—' }),
      pills.length ? el('span', { class: 'bz-row', style: { gap: '4px' } }, pills) : null),
    ctx.phone && pills.length ? el('div', { class: 'bz-row', style: { gap: '4px' } }, pills) : null,
    el('div', { class: 'bz-stack', style: { gap: '6px', marginTop: '12px' } },
      line('Adresse', addressOf(v) || '—'),
      line('Département', v.department || '—'),
      line('Téléphone', shownPhone ? telLink(shownPhone) : muted('aucun')),
      managerPhone ? el('span', { class: 'bz-tiny', text: 'Numéro saisi par le gérant — c’est celui que voient les membres.' }) : null,
      site ? line('Site', site) : null,
      line('Source', source)),
    pending.length ? el('div', { class: 'adm-ai-note', style: { marginTop: '14px' } },
      el('span', { class: 'bz-eyebrow', text: pending.length > 1 ? pending.length + ' demandes en attente sur cette boutique' : 'Une demande en attente sur cette boutique' }),
      el('div', { class: 'bz-stack', style: { gap: '6px', marginTop: '8px' } },
        pending.map((r) => el('div', { class: 'bz-row', style: { gap: '8px' } },
          el('span', { class: 'bz-small', style: { flex: '1', minWidth: '0', overflowWrap: 'anywhere' },
            text: (r.type === 'CREATE' ? 'Création' : 'Affiliation') + ' · ' + (r.requester_pseudo || 'Un membre') + ' · ' + sinceFr(r.created_date) }),
          el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Ouvrir dans « À valider »', onclick: () => openPendingRequest(ctx, r) }))))) : null,
    el('div', { class: 'adm-quote' },
      el('span', { class: 'bz-eyebrow', text: 'Partenaire' }),
      el('label', { class: 'bz-check', style: { margin: '6px -10px 0' } }, partnerBox,
        el('span', { text: flags.is_partner ? 'Partenaire depuis le ' + dateFr(v.profile.partner_since) : 'Pas partenaire' })),
      partnerEndsAt ? el('div', { class: 'bz-stack', style: { gap: '4px', marginTop: '6px' } },
        el('span', { class: 'bz-pill is-amber', style: { alignSelf: 'flex-start' }, text: 'Fin annoncée le ' + dateFr(partnerEndsAt) }),
        v.profile.partner_end_reason ? el('span', { class: 'bz-tiny', style: { overflowWrap: 'anywhere' }, text: 'Motif envoyé : ' + v.profile.partner_end_reason }) : null,
        el('div', { class: 'bz-row' },
          el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Annuler la fin annoncée', disabled: busy, onclick: () => setPartner(ctx, v, true) }))) : null,
      el('span', { class: 'bz-tiny', style: { display: 'block', marginTop: '4px' }, text: 'Un partenaire porte le badge PARTENAIRE, passe en tête de liste dans son département, et les membres peuvent le choisir comme lieu de RDV. L’appli dit aux membres que les partenaires sont liés à BoostZ par une convention de partenariat et apparaissent en premier.' })),
    counterSection(ctx, v, flags, busy),
    hostingSection(v, flags),
    el('div', { class: 'bz-field', style: { marginTop: '14px' } },
      el('label', { class: 'bz-label', for: 'vd-note' }, 'Note interne · ', el('small', { text: 'lue par les seuls admins' })),
      note,
      el('div', { class: 'bz-row' },
        el('button', { class: 'bz-btn is-violet is-sm', type: 'button', text: 'Enregistrer la note', disabled: busy, onclick: () => saveNote(ctx, v) }))),
    el('div', { class: 'adm-quote' },
      el('span', { class: 'bz-eyebrow', text: 'Gérants · ' + managers.length }),
      managers.length
        ? el('div', {}, managers.map((m) => el('div', { class: 'bz-row', style: { gap: '8px', flexWrap: 'nowrap', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,.06)' } },
          el('span', { style: { flex: '1', minWidth: '0' } },
            el('b', { style: { display: 'block', fontFamily: 'var(--font-ui)', fontSize: '13px', overflowWrap: 'anywhere' }, text: m.pseudo || '—' }),
            el('span', { class: 'bz-tiny', style: { display: 'block', overflowWrap: 'anywhere' }, text: [m.email, m.added_date ? 'depuis le ' + dateFr(m.added_date) : null].filter(Boolean).join(' · ') }),
            m.ends_at ? el('span', { class: 'bz-tiny', style: { display: 'block', overflowWrap: 'anywhere', color: 'var(--amber)' }, text: 'Fin annoncée le ' + dateFr(m.ends_at) + (m.end_reason ? ' · motif : ' + m.end_reason : '') }) : null),
          m.ends_at ? el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Annuler la fin', disabled: busy || !m.email, onclick: () => keepManager(ctx, v, m) }) : null,
          el('button', { class: 'bz-btn is-sm is-red', type: 'button', text: m.ends_at ? 'Tout de suite' : 'Retirer', disabled: busy, onclick: () => removeManager(ctx, v, m) }))))
        : el('span', { class: 'bz-small bz-muted', style: { display: 'block', marginTop: '6px' }, text: 'Aucun gérant.' }),
      el('label', { class: 'bz-label', for: 'vd-identifier', style: { display: 'block', marginTop: '12px' }, text: 'Pseudo ou e-mail d’un compte majeur' }),
      el('div', { class: 'bz-row', style: { gap: '8px', marginTop: '6px', flexWrap: 'nowrap' } },
        ident,
        el('button', { class: 'bz-btn is-violet', type: 'button', text: 'Affilier', disabled: busy, onclick: () => addManager(ctx, v) }))),
    typedSection(ctx, v, busy),
    repliesSection(ctx, v, busy),
    eventsSection(ctx, v, busy),
    seriesSection(ctx, v, busy),
    fiche
  ];
}

// LE CHAMP DE RECHERCHE EST UN SEUL NŒUD, gardé d'un rendu à l'autre, et ses
// écouteurs ne lisent que l'état du module : aucun rendu n'a à le refaire. Un
// rendu complet de la console (after() après un geste) le détache pourtant
// avec l'ancien écran avant de le rattacher au nouveau, et un champ détaché
// perd le focus. renderDirectory le lui rend alors, curseur compris.
function searchInput() {
  if (dir.search) return dir.search;
  // La référence d'un sticker (« B-042 », « b42 ») retrouve aussi sa boutique.
  const search = el('input', { class: 'bz-input', type: 'search', placeholder: 'Nom, ville, département ou référence (B-042)', 'aria-label': 'Rechercher une boutique par nom, ville, département ou référence du QR code', autocomplete: 'off', style: { flex: '1 1 220px', minWidth: '0', width: 'auto' } });
  search.value = dir.q;
  search.addEventListener('input', () => {
    dir.q = search.value;
    clearTimeout(dir.timer);
    // 300 ms sans frappe avant d'interroger le serveur : une requête par mot,
    // pas une par lettre.
    dir.timer = setTimeout(searchFromTop, 300);
  });
  search.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    clearTimeout(dir.timer);
    searchFromTop();
  });
  dir.search = search;
  return search;
}

function renderDirectory(ctx, levels) {
  const narrow = ctx.narrow;
  // Premier passage : la liste se charge. La vue construite plus bas montre
  // l'attente, et le repeint suit la réponse.
  // Après une décision (`stale`), elle se relit, en gardant ses lignes à
  // l'écran avec « mise à jour… ».
  if (!dir.loading && ((dir.venues === null && !dir.error) || dir.stale)) {
    dir.stale = false;
    loadDirectory().then(repaintList);
  }
  const showList = !narrow || ctx.pane !== DIR_PANE;
  const showDetail = !narrow || ctx.pane === DIR_PANE;

  const search = searchInput();
  // L'ancien écran est encore en place à cet instant : render() (admin.js)
  // construit le nouveau avant de vider la page. Si l'admin tape dans le
  // champ, on note son curseur, et on lui rend le focus une fois l'écran posé
  // - la microtâche passe après la fin, synchrone, de render().
  if (showList && document.activeElement === search) {
    const start = search.selectionStart;
    const end = search.selectionEnd;
    queueMicrotask(() => {
      if (!search.isConnected || document.activeElement === search) return;
      search.focus({ preventScroll: true });
      try { search.setSelectionRange(start, end); } catch { /* type sans sélection */ }
    });
  }
  const partnerFilter = el('button', {
    class: 'bz-tab', type: 'button', 'aria-pressed': String(dir.partnerOnly),
    // L'allure d'un onglet choisi quand le filtre est actif.
    style: dir.partnerOnly ? { background: 'var(--soft-violet-fill)', borderColor: 'var(--soft-violet-border)', color: 'var(--soft-violet-text)' } : null,
    onclick: () => { dir.partnerOnly = !dir.partnerOnly; clearTimeout(dir.timer); ctx.rerender(); searchFromTop(); }
  }, 'Partenaires uniquement');

  const head = el('div', { class: 'adm-list-head' });
  const rows = el('div', { class: 'adm-list' });
  // Le défilement de la liste suit l'admin, et la liste d'un rendu complet (un
  // geste sur une fiche, un retour depuis « À valider ») le reprend une fois
  // posée : la boutique choisie reste sous ses yeux.
  rows.addEventListener('scroll', () => { dir.listScroll = rows.scrollTop; });
  if (showList && dir.listScroll) {
    const top = dir.listScroll;
    queueMicrotask(() => { if (rows.isConnected) rows.scrollTop = top; });
  }
  const pager = el('div', { style: { display: 'none', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '10px 16px', borderTop: '1px solid var(--line)' } });
  const card = el('section', { class: 'bz-card adm-list-card' }, head, rows, pager);
  const alerts = el('div');
  const detail = showDetail ? el('div', { class: 'bz-card adm-detail' }) : null;
  const view = { ctx, head, rows, pager, card, alerts, detail };
  dir.view = view;
  paintList(view);
  if (detail) paintDetail(view);
  const v = currentVenue();

  return el('div', {},
    showList ? levels : null,
    showList ? el('div', { class: 'bz-row', style: { gap: '8px', marginTop: '12px' } }, search, partnerFilter,
      el('button', { class: 'bz-tab', type: 'button', 'aria-haspopup': 'dialog', onclick: () => counterStickersDialog(ctx) }, 'Stickers du comptoir')) : null,
    showList ? alerts : null,
    el('div', { class: 'adm-split', style: { marginTop: '12px' } },
      showList ? card : null,
      showDetail && narrow ? (ctx.phone && v
        ? ctx.paneHead('Toutes les boutiques', v.name || '—', [v.city, v.department].filter(Boolean).join(' · '), null)
        : ctx.backButton('Toutes les boutiques')) : null,
      detail
    )
  );
}
