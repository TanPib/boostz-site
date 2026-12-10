// La vue « Annonces » de la console (10/12/2026) : écrire une annonce aux
// membres, l'essayer sur son propre téléphone, la programmer, et relire ce
// qu'ont donné les précédentes. Tout vient de /admin/announcements
// (server/src/routes/adminAnnouncements.js) ; les règles - une par semaine,
// rien entre 21 h et 9 h, un essai avant toute programmation - sont tenues par
// le serveur, qui refuse ce qui les enfreint. Cette page les dit, et n'offre
// que les gestes permis.
//
// Une annonce part en notification « Annonces de BoostZ » : dans la cloche, en
// push, et par courriel pour qui l'a demandé. Un membre qui a coupé ce type
// dans l'appli ne reçoit rien. Jamais de promotion des offres de BoostZ : la
// politique de confidentialité promet qu'il n'y en a aucune.
import { call } from './api.js';
import { el, dateTime, dateShort } from './chrome.js';

const an = { status: 'idle', data: null, error: null, seq: 0, editing: null, planning: null, filter: 'all', busy: new Set() };

export async function loadAnnouncements() {
  const seq = ++an.seq;
  try {
    const data = await call('/admin/announcements');
    if (seq !== an.seq) return;
    an.data = data;
    an.status = 'ready';
    an.error = null;
  } catch (e) {
    if (seq !== an.seq) return;
    if (e.status === 404) an.status = 'absent';
    else { an.status = an.data ? 'ready' : 'error'; an.error = e.message; }
  }
}

const STATUS = {
  draft: ['Brouillon', 'is-grey'],
  scheduled: ['Programmée', 'is-violet'],
  sending: ['Envoi en cours', 'is-amber'],
  sent: ['Envoyée', 'is-green'],
  cancelled: ['Annulée', 'is-grey']
};

const plural = (n, one, many) => n + ' ' + (n > 1 ? many : one);
const audienceOf = (key) => (an.data?.audiences || []).find((a) => a.key === key);

// '21:00' -> « 21 h », '09:30' -> « 9 h 30 ».
const hour = (hhmm) => Number(hhmm.slice(0, 2)) + ' h' + (hhmm.slice(3) === '00' ? '' : ' ' + hhmm.slice(3));
const path = (a, step = '') => '/admin/announcements' + (a ? '/' + encodeURIComponent(a.id) : '') + step;

// Un geste sur une annonce (a absent : la création). `message` : le texte du
// toast, ou une fonction de la réponse.
async function act(a, url, method, body, ctx, message) {
  const key = a ? a.id : 'new';
  an.busy.add(key);
  ctx.rerender();
  try {
    const r = await call(url, { method, body });
    await loadAnnouncements();
    if (message) ctx.toast(typeof message === 'function' ? message(r) : message);
    return r;
  } catch (e) {
    ctx.toast(e.message, 'err');
    return null;
  } finally {
    an.busy.delete(key);
    ctx.rerender();
  }
}

// ---- le formulaire ------------------------------------------------------------

// L'aperçu de la notification, tel qu'un téléphone l'affiche replié.
function preview(title, message) {
  return el('div', { class: 'an-preview', 'aria-label': 'Aperçu de la notification' },
    el('div', { class: 'an-preview-head' },
      el('span', { class: 'an-preview-icon', 'aria-hidden': 'true', text: 'B' }),
      el('span', { text: 'BoostZ · maintenant' })),
    el('b', { class: 'an-preview-title', text: title || 'Titre de l’annonce' }),
    el('span', { class: 'an-preview-text', text: message || 'Le message, en une ou deux phrases.' }));
}

function form(a, ctx) {
  const rules = an.data.rules;
  const counter = (input, max) => {
    const out = el('span', { class: 'bz-tiny bz-muted', text: input.value.length + ' / ' + max });
    input.addEventListener('input', () => { out.textContent = input.value.length + ' / ' + max; });
    return out;
  };
  const title = el('input', { class: 'bz-input', value: a ? a.title : '', maxlength: String(rules.title_max), required: true, autocomplete: 'off', placeholder: 'Ex. : Les classeurs arrivent' });
  const message = el('textarea', { class: 'bz-input', rows: '3', maxlength: String(rules.message_max), required: true, placeholder: 'Ce qui change pour le membre, en une ou deux phrases.' });
  message.value = a ? a.message : '';
  const audience = el('select', { class: 'bz-input' },
    an.data.audiences.map((x) => el('option', { value: x.key, text: x.label + ' (' + x.count + ')', selected: (a ? a.audience : 'all') === x.key })));
  const shown = el('div', {}, preview(title.value, message.value));
  const refresh = () => shown.replaceChildren(preview(title.value.trim(), message.value.trim()));
  title.addEventListener('input', refresh);
  message.addEventListener('input', refresh);
  const field = (label, input, extra) => el('label', { class: 'bz-stack', style: { gap: '4px' } },
    el('span', { class: 'bz-small bz-muted', style: { display: 'flex', justifyContent: 'space-between', gap: '8px' } }, el('span', { text: label }), extra), input);
  const busy = an.busy.has(a ? a.id : 'new');
  return el('form', {
    class: 'bz-card is-tight bz-stack', style: { gap: '10px', marginTop: '12px' },
    onsubmit: async (e) => {
      e.preventDefault();
      const body = { title: title.value, message: message.value, audience: audience.value };
      const r = a
        ? await act(a, path(a), 'PATCH', body, ctx, 'Brouillon enregistré.')
        : await act(null, path(null), 'POST', body, ctx, 'Brouillon créé : essaie-le sur ton téléphone avant de le programmer.');
      if (r) { an.editing = null; ctx.rerender(); }
    }
  },
  el('div', { class: 'an-form-grid' },
    el('div', { class: 'bz-stack', style: { gap: '10px' } },
      field('Titre', title, counter(title, rules.title_max)),
      field('Message', message, counter(message, rules.message_max)),
      field('Destinataires', audience)),
    shown),
  el('div', { style: { display: 'flex', gap: '8px', justifyContent: 'flex-end' } },
    el('button', { class: 'bz-btn', type: 'button', text: 'Annuler', onclick: () => { an.editing = null; ctx.rerender(); } }),
    el('button', { class: 'bz-btn is-violet', type: 'submit', disabled: busy, text: busy ? 'Enregistrement…' : 'Enregistrer le brouillon' })));
}

// ---- programmer ---------------------------------------------------------------

// La date et l'heure d'un champ, lues à l'heure de ce navigateur (celle de
// Paris pour l'équipe). Vide : dès que possible.
function plannedIso(day, time) {
  if (!day.value) return null;
  const d = new Date(day.value + 'T' + (time.value || '10:00'));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function planner(a, ctx) {
  const when = el('select', { class: 'bz-input' },
    el('option', { value: 'now', text: 'Dès que possible' }),
    el('option', { value: 'at', text: 'À une date précise' }));
  const day = el('input', { class: 'bz-input', type: 'date' });
  const time = el('input', { class: 'bz-input', type: 'time', value: '10:00', step: '300' });
  const at = el('div', { style: { display: 'none', gap: '8px' } }, day, time);
  when.addEventListener('change', () => { at.style.display = when.value === 'at' ? 'flex' : 'none'; });
  // La répétition : chaque semaine, le même jour à la même heure, avec une
  // fin facultative. Une seule à la fois (le serveur le refuse sinon).
  const repeat = el('input', { type: 'checkbox', style: { accentColor: '#7C3AED', width: '16px', height: '16px' } });
  const until = el('input', { class: 'bz-input', type: 'date', 'aria-label': 'Dernier jour de la répétition' });
  const untilBox = el('label', { class: 'bz-small bz-muted', style: { display: 'none', alignItems: 'center', gap: '6px' } }, 'jusqu’au', until, el('span', { class: 'bz-tiny', text: '(facultatif)' }));
  repeat.addEventListener('change', () => { untilBox.style.display = repeat.checked ? 'flex' : 'none'; });
  const target = audienceOf(a.audience);
  const busy = an.busy.has(a.id);
  return el('form', {
    class: 'bz-stack', style: { gap: '8px', marginTop: '10px', paddingTop: '10px', borderTop: '1px solid var(--surface-border, rgba(255,255,255,.08))' },
    onsubmit: async (e) => {
      e.preventDefault();
      const send_at = when.value === 'at' ? plannedIso(day, time) : null;
      if (when.value === 'at' && !send_at) { ctx.toast('Choisis un jour.', 'err'); return; }
      // L'heure demandée tombe-t-elle la nuit ? Le serveur la décalera : autant le dire avant.
      const { quiet_start, quiet_end } = an.data.rules;
      const hhmm = send_at ? (time.value || '10:00') : new Date().toTimeString().slice(0, 5);
      const night = hhmm >= quiet_start || hhmm < quiet_end;
      const weekly = repeat.checked;
      const ok = await ctx.ask({
        title: (weekly ? 'Répéter « ' : 'Envoyer « ') + a.title + ' » ?',
        text: (target ? plural(target.count, 'membre', 'membres') + ' (' + target.label.toLowerCase() + ')' : 'Les destinataires')
          + ' la recevront dans la cloche, et en push s’ils ne l’ont pas coupée, '
          + (send_at ? 'le ' + dateTime(send_at) : 'dans la minute')
          + (night ? ' (c’est la nuit : elle attendra ' + hour(quiet_end) + ')' : '')
          + (weekly ? ', puis chaque semaine le même jour à la même heure' + (until.value ? ' jusqu’au ' + new Date(until.value + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : ', jusqu’à ce que tu l’arrêtes') + '.' : '. Une annonce partie ne se rappelle pas.'),
        confirmLabel: weekly ? 'Répéter chaque semaine' : 'Programmer'
      });
      if (!ok) return;
      const body = { send_at, repeat: weekly ? 'weekly' : null, repeat_until: weekly && until.value ? until.value : null };
      const r = await act(a, path(a, '/schedule'), 'POST', body, ctx,
        (res) => (weekly ? 'Répétée chaque semaine, premier envoi le ' : 'Programmée pour le ') + dateTime(res.announcement.send_at) + (res.moved ? ' : la nuit, elle attend 9 h.' : '.'));
      if (r) { an.planning = null; ctx.rerender(); }
    }
  },
  el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' } }, when, at),
  el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px 14px', alignItems: 'center' } },
    el('label', { class: 'bz-small', style: { display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' } }, repeat, 'Répéter chaque semaine'),
    untilBox),
  el('div', { style: { display: 'flex', gap: '8px', justifyContent: 'flex-end' } },
    el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Fermer', onclick: () => { an.planning = null; ctx.rerender(); } }),
    el('button', { class: 'bz-btn is-violet is-sm', type: 'submit', disabled: busy, text: 'Programmer' })));
}

// ---- une annonce --------------------------------------------------------------

async function tryOut(a, ctx) {
  const r = await act(a, path(a, '/test'), 'POST', {}, ctx, null);
  if (!r) return;
  const res = r.result || {};
  ctx.toast(res.push
    ? 'Essai envoyé : regarde ton téléphone, et la cloche de l’appli.'
    : 'Essai écrit dans ta cloche, mais ton téléphone n’a pas sonné' + (res.push_reason ? ' (' + res.push_reason + ')' : '') + '.', res.push ? undefined : 'note');
}

async function cancel(a, ctx) {
  const stop = a.repeat && a.status === 'scheduled';
  const ok = await ctx.ask({
    title: (stop ? 'Arrêter « ' : 'Annuler « ') + a.title + ' » ?',
    text: stop ? 'Elle ne repartira plus' + (a.send_count ? ' (déjà envoyée ' + plural(a.send_count, 'fois', 'fois') + ')' : '') + ', et reste dans l’historique.'
      : 'Elle ne partira pas, et reste dans l’historique.',
    confirmLabel: stop ? 'Arrêter la répétition' : 'Annuler l’annonce',
    tone: 'red'
  });
  if (ok) await act(a, path(a, '/cancel'), 'POST', {}, ctx, stop ? 'Répétition arrêtée.' : 'Annonce annulée.');
}

// L'envoi automatique des nouvelles extensions, allumé ou éteint.
async function toggleNewSets(on, ctx) {
  const ok = await ctx.ask(on
    ? { title: 'Notifier les nouvelles extensions ?', text: 'À chaque extension qui entre dans l’appli, une notification part vers les membres qui ont activé son jeu. Celles sorties pendant l’arrêt ne seront pas notifiées après coup.', confirmLabel: 'Activer' }
    : { title: 'Arrêter les notifications d’extensions ?', text: 'Plus aucune nouvelle extension ne sera notifiée tant que tu ne les rallumes pas. Celles déjà programmées partiront quand même : annule-les dans la liste si besoin.', confirmLabel: 'Arrêter', tone: 'red' });
  if (ok) await act(null, '/admin/announcements/settings', 'POST', { new_set_notifications: on }, ctx, on ? 'Nouvelles extensions : notifications activées.' : 'Nouvelles extensions : notifications arrêtées.');
}

function stats(a) {
  if (!a.sent_at) return null;
  const parts = [plural(a.written ?? 0, 'membre', 'membres')];
  if (a.reached !== null) parts.push(plural(a.reached, 'joignable', 'joignables') + ' hors de l’appli');
  if (a.pushed !== null) parts.push(plural(a.pushed, 'téléphone a sonné', 'téléphones ont sonné'));
  return el('span', { class: 'bz-tiny bz-muted', text: parts.join(' · ') });
}

// L'heure d'une annonce programmée. Une heure passée veut dire « dans la
// minute », sauf la nuit : le serveur attend alors le matin.
function dueText(iso) {
  if (new Date(iso) > new Date()) return 'Part le ' + dateTime(iso);
  const { quiet_start, quiet_end } = an.data.rules;
  const now = new Date().toTimeString().slice(0, 5);
  return now >= quiet_start || now < quiet_end ? 'Attend ' + hour(quiet_end) + ' : rien ne part la nuit' : 'Part dans la minute';
}

const weekdayOf = (iso) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'long' });
const timeOf = (iso) => hour(new Date(iso).toTimeString().slice(0, 5));

function card(a, ctx, canAct) {
  if (an.editing === a.id) return form(a, ctx);
  const auto = a.kind === 'new_set';
  const stopped = a.repeat && a.status === 'cancelled' && a.send_count > 0;
  const [label, tone] = stopped ? ['Arrêtée', 'is-grey'] : a.repeat && a.status === 'scheduled' ? ['Répétée', 'is-violet'] : STATUS[a.status] || [a.status, 'is-grey'];
  const busy = an.busy.has(a.id);
  const when = a.repeat && a.status === 'scheduled'
    ? 'Chaque ' + weekdayOf(a.send_at) + ' à ' + timeOf(a.send_at) + ' · prochain envoi le ' + dateTime(a.send_at)
      + (a.repeat_until ? ' · jusqu’au ' + dateShort(a.repeat_until) : '') + (a.send_count ? ' · ' + plural(a.send_count, 'envoi', 'envois') : '')
    : a.status === 'scheduled' ? dueText(a.send_at)
      : a.sent_at ? (a.send_count > 1 ? 'Dernier envoi le ' : 'Partie le ') + dateTime(a.sent_at) + (a.send_count > 1 ? ' · ' + plural(a.send_count, 'envoi', 'envois') : '')
        : 'Créée le ' + dateTime(a.created_date) + (a.created_by?.pseudo ? ' par ' + a.created_by.pseudo : '');
  const buttons = !canAct ? [] : auto ? (a.status === 'scheduled' ? [
    el('button', { class: 'bz-btn is-sm', type: 'button', disabled: busy, text: 'Annuler', onclick: () => cancel(a, ctx) })
  ] : []) : a.status === 'draft' ? [
    el('button', { class: 'bz-btn is-sm', type: 'button', disabled: busy, text: 'Modifier', onclick: () => { an.editing = a.id; an.planning = null; ctx.rerender(); } }),
    el('button', { class: 'bz-btn is-sm', type: 'button', disabled: busy, text: a.tested_at ? 'Refaire un essai' : 'M’envoyer un essai', onclick: () => tryOut(a, ctx) }),
    el('button', {
      class: 'bz-btn is-violet is-sm', type: 'button', disabled: busy || !a.tested_at,
      title: a.tested_at ? null : 'Essaie d’abord l’annonce sur ton téléphone.',
      text: 'Programmer', onclick: () => { an.planning = a.id; ctx.rerender(); }
    }),
    el('button', { class: 'bz-btn is-sm', type: 'button', disabled: busy, text: 'Annuler', onclick: () => cancel(a, ctx) })
  ] : a.status === 'scheduled' ? [
    el('button', { class: 'bz-btn is-sm', type: 'button', disabled: busy, text: 'Repasser en brouillon', onclick: () => act(a, path(a, '/unschedule'), 'POST', {}, ctx, 'Repassée en brouillon : elle ne partira pas.') }),
    el('button', { class: 'bz-btn is-sm', type: 'button', disabled: busy, text: a.repeat ? 'Arrêter' : 'Annuler', onclick: () => cancel(a, ctx) })
  ] : [];
  return el('section', { class: 'bz-card is-tight', style: { marginTop: '12px' } },
    el('div', { class: 'an-card' },
      el('div', { style: { minWidth: '0', flex: '1' } },
        el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center', marginBottom: '8px' } },
          el('span', { class: 'bz-pill ' + tone, text: label }),
          auto ? el('span', { class: 'bz-pill is-violet', text: 'Automatique' }) : null,
          a.repeat ? el('span', { class: 'bz-pill is-violet', text: a.repeat_label || 'Chaque semaine' }) : null,
          el('span', { class: 'bz-pill is-grey', text: a.audience_label }),
          a.status === 'draft' ? el('span', { class: 'bz-pill ' + (a.tested_at ? 'is-green' : 'is-amber'), text: a.tested_at ? 'Essayée' : 'Pas encore essayée' }) : null,
          a.push_interrupted ? el('span', { class: 'bz-pill is-red', text: 'Push interrompu' }) : null),
        el('b', { style: { display: 'block', fontFamily: 'var(--font-ui)' }, text: a.title }),
        el('p', { class: 'bz-small', style: { margin: '4px 0 6px', whiteSpace: 'pre-wrap' }, text: a.message }),
        el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px 12px' } }, el('span', { class: 'bz-tiny bz-muted', text: when }), stats(a))),
      buttons.length ? el('div', { class: 'an-actions' }, buttons) : null),
    an.planning === a.id && a.status === 'draft' ? planner(a, ctx) : null);
}

// ---- l'onglet -----------------------------------------------------------------

export function renderAnnouncements(ctx) {
  if (an.status === 'idle') {
    an.status = 'loading';
    loadAnnouncements().then(ctx.rerender);
  }
  if (an.status === 'loading' && !an.data) {
    return el('div', {}, el('div', { class: 'bz-skeleton', style: { height: '44px', marginTop: '16px' } }), el('div', { class: 'bz-skeleton', style: { height: '240px', marginTop: '12px' } }));
  }
  if (an.status === 'absent') {
    return el('section', { class: 'bz-card', style: { marginTop: '16px' } },
      el('b', { text: 'Annonces : pas encore branchées côté serveur' }),
      el('p', { class: 'bz-small bz-muted', text: 'Ce serveur ne connaît pas encore /admin/announcements. L’onglet s’allumera dès qu’il sera en ligne.' }));
  }
  if (an.status === 'error') {
    return el('div', { class: 'bz-msg is-err', role: 'alert', style: { marginTop: '16px' } },
      el('span', { text: 'Annonces indisponibles : ' + an.error + ' ' }),
      el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Réessayer', onclick: () => { an.status = 'loading'; ctx.rerender(); loadAnnouncements().then(ctx.rerender); } }));
  }

  const d = an.data;
  const canAct = !!ctx.me?.is_super_admin;
  const all = d.announcements || [];
  const FILTERS = [['all', 'Toutes', () => true], ['manual', 'Écrites', (a) => a.kind !== 'new_set'], ['new_set', 'Nouvelles extensions', (a) => a.kind === 'new_set']];
  const keep = (FILTERS.find(([id]) => id === an.filter) || FILTERS[0])[2];
  const list = all.filter(keep);
  const newSetsOn = !!d.settings?.new_set_notifications;
  const newSets = el('section', { class: 'bz-card is-tight', style: { marginTop: '14px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' } },
    el('div', { style: { flex: '1', minWidth: '220px' } },
      el('b', { style: { fontFamily: 'var(--font-ui)' }, text: 'Nouvelles extensions' }),
      el('div', { class: 'bz-small bz-muted', style: { marginTop: '2px' },
        text: newSetsOn
          ? 'Activées : chaque extension qui entre dans l’appli est notifiée aux membres qui ont activé son jeu (depuis le ' + dateShort(d.settings.new_set_since) + ').'
          : 'Arrêtées : aucune nouvelle extension n’est notifiée.' })),
    el('span', { class: 'bz-pill ' + (newSetsOn ? 'is-green' : 'is-grey'), text: newSetsOn ? 'Activées' : 'Arrêtées' }),
    canAct ? el('button', { class: 'bz-btn is-sm' + (newSetsOn ? '' : ' is-violet'), type: 'button', disabled: an.busy.has('new'), text: newSetsOn ? 'Arrêter' : 'Activer', onclick: () => toggleNewSets(!newSetsOn, ctx) }) : null);
  const tabs = el('div', { class: 'bz-tabs', role: 'tablist', 'aria-label': 'Filtrer les annonces', style: { marginTop: '14px' } },
    FILTERS.map(([id, label, test]) => el('button', {
      class: 'bz-tab', type: 'button', role: 'tab', 'aria-selected': String((an.filter || 'all') === id),
      onclick: () => { an.filter = id; ctx.rerender(); }
    }, label, el('span', { class: 'bz-count', text: String(all.filter(test).length) }))));
  return el('div', {},
    an.error ? el('div', { class: 'bz-msg is-err', role: 'alert', style: { marginTop: '16px' }, text: 'Dernière mise à jour impossible : ' + an.error }) : null,
    d.enabled ? null : el('div', { class: 'bz-msg is-err', role: 'alert', style: { marginTop: '16px' },
      text: 'Envois suspendus : BOOSTZ_ANNOUNCEMENTS=non sur Render. Les annonces programmées attendent que ce réglage soit levé.' }),
    el('div', { class: 'bz-msg is-note', style: { marginTop: '16px' },
      text: 'Une annonce informe : une fonction nouvelle, un événement, une panne. Jamais de promotion du Pass, des packs ou d’une offre : la politique de confidentialité promet qu’il n’y en a aucune.' }),
    el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', marginTop: '14px' } },
      el('span', { class: 'bz-small bz-muted', style: { flex: '1', minWidth: '220px' },
        text: 'Une annonce par semaine au plus, plus une répétée chaque semaine (jamais le même jour), rien entre ' + hour(d.rules.quiet_start) + ' et ' + hour(d.rules.quiet_end)
          + '. Prochaine annonce possible : ' + dateTime(d.next_free_at) + '.' }),
      canAct ? el('button', { class: 'bz-btn is-violet is-sm', type: 'button', text: 'Nouvelle annonce', onclick: () => { an.editing = 'new'; an.planning = null; ctx.rerender(); } }) : null,
      el('button', { class: 'bz-btn is-sm', type: 'button', text: 'Actualiser', onclick: () => { loadAnnouncements().then(ctx.rerender); } })),
    canAct ? null : el('p', { class: 'bz-tiny bz-muted', style: { marginTop: '8px' }, text: 'Seul un super admin écrit et envoie une annonce.' }),
    an.editing === 'new' ? form(null, ctx) : null,
    newSets,
    tabs,
    list.length ? list.map((a) => card(a, ctx, canAct))
      : el('p', { class: 'bz-small bz-muted', style: { padding: '24px 0', textAlign: 'center' }, text: 'Aucune annonce ici pour l’instant.' }));
}
