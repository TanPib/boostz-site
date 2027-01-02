// La vue « Post pub » de la console (02/01/2027) : où parler de BoostZ pour
// trouver des testeurs, le texte à coller, et ce qui est déjà posté. Une
// recherche par semaine, côté serveur, ajoute de nouveaux endroits. Tout vient
// de GET /admin/post-pub (server/src/routes/postPub.js), textes compris : ce
// dépôt est public, ils n'ont rien à y faire.
import { call } from './api.js';
import { el, dateShort } from './chrome.js';

const pp = {
  status: 'idle', spots: [], kinds: {}, texts: [], search: null, error: null, seq: 0,
  filter: 'a_poster', adding: false, editText: null, showTexts: false, open: null, urlFor: null, busy: new Set(), timer: 0,
  drafts: {}, at: 0
};

const todo = (s) => !s.posted_at && !s.discarded_at;
const FILTERS = [
  ['a_poster', 'À poster', todo],
  ['postes', 'Postés', (s) => s.posted_at && !s.discarded_at],
  ['ecartes', 'Écartés', (s) => s.discarded_at],
  ['tout', 'Tout', () => true]
];

async function load() {
  const seq = ++pp.seq;
  pp.at = Date.now();
  try {
    const data = await call('/admin/post-pub');
    if (seq !== pp.seq) return;
    pp.spots = data.spots || [];
    pp.kinds = data.kinds || {};
    pp.texts = data.texts || [];
    pp.search = data.search || null;
    pp.status = 'ready';
    pp.error = null;
  } catch (e) {
    if (seq !== pp.seq) return;
    if (e.status === 404) pp.status = 'absent';
    else { pp.status = pp.spots.length ? 'ready' : 'error'; pp.error = e.message; }
  }
}

// Chaque rendu refait les champs : ce qui est tapé se garde ici, par formulaire,
// jusqu'à l'enregistrement ou l'annulation.
function keepDraft(form, key) {
  const fields = [...form.querySelectorAll('input, textarea, select')];
  const saved = pp.drafts[key];
  if (saved) fields.forEach((f, i) => { f.value = saved[i]; });
  form.addEventListener('input', () => { pp.drafts[key] = fields.map((f) => f.value); });
  return form;
}
const dropDraft = (key) => { delete pp.drafts[key]; };

// Un geste : l'appel, la relecture, un mot. Rend true si tout s'est bien passé.
async function act(key, ctx, path, options, message) {
  pp.busy.add(key);
  ctx.rerender();
  let ok = false;
  try {
    await call('/admin/post-pub' + path, options);
    await load();
    ok = true;
    if (message) ctx.toast(message);
  } catch (e) {
    ctx.toast(e.message, 'err');
  }
  pp.busy.delete(key);
  ctx.rerender();
  return ok;
}
const patch = (s, body, ctx, message) => act(s.id, ctx, '/' + encodeURIComponent(s.id), { method: 'PATCH', body }, message);

const PLACES = { discord: 'serveur', facebook: 'groupe', reddit: 'groupe' };
const textOf = (key) => pp.texts.find((t) => t.key === key) || null;
// Discord et Reddit comprennent **gras** et <lien sans aperçu> ; ailleurs, ces
// signes s'afficheraient tels quels : ils sont retirés.
const markdown = (s) => s.kind === 'discord' || s.kind === 'reddit';
const fill = (body, s) => {
  const text = body.replaceAll('[JEU]', s.games || 'les cartes à collectionner').replaceAll('[LIEU]', PLACES[s.kind] || 'forum');
  return markdown(s) ? text : text.replace(/\*\*(.+?)\*\*/g, '$1').replace(/<(https?:\/\/[^>\s]+)>/g, '$1');
};
const adOf = (s) => s.texts.map(textOf).filter(Boolean).map((t) => fill(t.body, s)).join('\n\n');
const titleOf = (s) => s.texts.map(textOf).filter((t) => t && t.title).map((t) => t.title)[0] || null;

async function copy(text, message, ctx) {
  try {
    await navigator.clipboard.writeText(text);
    ctx.toast(message);
  } catch {
    ctx.toast('Copie impossible : sélectionne le message et copie-le à la main.', 'note');
  }
}

const btn = (text, onclick, extra = {}) => el('button', { class: 'bz-btn is-sm' + (extra.violet ? ' is-violet' : ''), type: 'button', text, disabled: Boolean(extra.disabled), 'aria-expanded': extra.pressed === undefined ? null : String(extra.pressed), onclick });
const field = (label, input) => el('label', { class: 'bz-stack', style: { gap: '4px' } }, el('span', { class: 'bz-small bz-muted', text: label }), input);
const pill = (text, tone = 'is-grey') => el('span', { class: 'bz-pill ' + tone, text });

function urlForm(s, ctx) {
  const input = el('input', { class: 'bz-input', type: 'url', value: s.post_url || '', placeholder: 'https://…', 'aria-label': 'Lien du post', style: { flex: '1', minWidth: '180px' } });
  const key = 'url-' + s.id;
  return keepDraft(el('form', {
    style: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '10px' },
    onsubmit: async (e) => {
      e.preventDefault();
      // Refusé, le formulaire reste ouvert avec ce qui a été tapé.
      if (await patch(s, { post_url: input.value.trim() }, ctx, 'Lien enregistré.')) { dropDraft(key); pp.urlFor = null; ctx.rerender(); }
    }
  }, input,
  el('button', { class: 'bz-btn is-violet is-sm', type: 'submit', text: 'Enregistrer' }),
  btn('Annuler', () => { dropDraft(key); pp.urlFor = null; ctx.rerender(); })), key);
}

// Le message tel qu'il s'affichera : le gras en gras, les liens en entier.
function rendered(text, s) {
  if (!markdown(s)) return [text];
  return text.replace(/<(https?:\/\/[^>\s]+)>/g, '$1').split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? el('b', { text: part }) : part));
}

function closePanel() {
  pp.open = null;
  if (pp.editText && pp.editText.startsWith('panel:')) pp.editText = null;
}

// Un message avant de le copier, avec ce qui le compose à modifier sur place.
// Discord refuse un message de plus de 2 000 caractères sans Nitro.
const DISCORD_MAX = 2000;
function panel(s, what, ctx) {
  const keys = what === 'demande' ? ['moderateurs'] : s.texts.filter((k) => textOf(k));
  const editing = keys.find((k) => pp.editText === 'panel:' + k);
  const box = { marginTop: '12px', border: '1px solid var(--line)', borderRadius: '14px', overflow: 'hidden' };
  if (editing) return el('div', { class: 'pp-panel', style: box }, textForm(textOf(editing), ctx));
  const message = what === 'demande' ? fill(textOf('moderateurs').body, s) : adOf(s);
  const title = what === 'demande' ? null : titleOf(s);
  const tooLong = s.kind === 'discord' && message.length > DISCORD_MAX;
  return el('div', { class: 'pp-panel', style: { ...box, padding: '14px 16px' } },
    title ? el('div', { style: { fontWeight: '700', marginBottom: '10px', overflowWrap: 'anywhere' }, text: title }) : null,
    el('div', { class: 'pp-message', style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: '1.5' } }, rendered(message, s)),
    tooLong ? el('div', { class: 'bz-msg is-err', role: 'alert', style: { marginTop: '12px' }, text: 'Trop long pour Discord : ' + message.length + ' caractères, 2 000 au plus.' }) : null,
    el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '14px' } },
      title ? btn('Copier le titre', () => copy(title, 'Titre copié.', ctx)) : null,
      btn(what === 'demande' ? 'Copier la demande' : 'Copier l’annonce', () => copy(message, what === 'demande' ? 'Demande aux modérateurs copiée.' : 'Annonce copiée.', ctx), { violet: true }),
      keys.map((k) => btn(keys.length === 1 ? 'Modifier' : 'Modifier : ' + textOf(k).label.toLowerCase(), () => { pp.editText = 'panel:' + k; ctx.rerender(); }))));
}

function row(s, ctx) {
  const busy = pp.busy.has(s.id);
  const posted = Boolean(s.posted_at);
  const discarded = Boolean(s.discarded_at);
  const check = (label, on, onchange) => el('label', { class: 'bz-small', style: { display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: '700', minHeight: '32px' } },
    el('input', { type: 'checkbox', checked: on, disabled: busy, onchange, 'aria-label': label + ' : ' + s.name, style: { width: '18px', height: '18px', flex: 'none', accentColor: '#7C3AED', cursor: 'pointer' } }),
    el('span', { text: label }));
  const isOpen = (what) => Boolean(pp.open && pp.open.id === s.id && pp.open.what === what);
  const toggle = (what) => {
    const next = isOpen(what) ? null : { id: s.id, what };
    closePanel();
    pp.open = next;
    ctx.rerender();
  };
  return el('div', { class: 'pp-row', style: { padding: '14px 16px', borderTop: '1px solid var(--line)' } },
    el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 8px' } },
      el('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', style: { fontFamily: 'var(--font-ui)', fontWeight: '700', overflowWrap: 'anywhere', opacity: discarded ? '.6' : '1' }, text: s.name + ' ↗' }),
      s.games ? pill(s.games) : null,
      s.origin === 'recherche' && todo(s) ? pill('Trouvé le ' + dateShort(s.created_at), 'is-violet') : null,
      // Un endroit trouvé par la recherche montre son domaine : son nom vient d'un modèle.
      s.origin === 'recherche' ? el('span', { class: 'bz-tiny bz-muted', text: new URL(s.url).host }) : null,
      s.audience ? el('span', { class: 'bz-tiny bz-muted', text: s.audience }) : null),
    s.note ? el('div', { class: 'bz-small bz-muted', style: { marginTop: '4px', overflowWrap: 'anywhere' }, text: s.note }) : null,
    discarded ? null : el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 18px', marginTop: '8px' } },
      s.ask_first ? check(s.asked_at ? 'Accord demandé le ' + dateShort(s.asked_at) : 'Accord demandé', Boolean(s.asked_at), () => patch(s, { asked: !s.asked_at }, ctx)) : null,
      check(posted ? 'Post effectué le ' + dateShort(s.posted_at) : 'Post effectué', posted, () => { closePanel(); patch(s, { posted: !posted }, ctx, posted ? 'Remis dans « À poster ».' : 'Rangé dans « Postés ».'); }),
      s.post_url ? el('a', { class: 'bz-small', href: s.post_url, target: '_blank', rel: 'noopener noreferrer', text: 'Voir le post ↗' }) : null),
    pp.urlFor === s.id ? urlForm(s, ctx) : el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '10px' } },
      !discarded && !posted && s.ask_first && textOf('moderateurs') ? btn('Voir la demande', () => toggle('demande'), { violet: !s.asked_at, pressed: isOpen('demande') }) : null,
      !discarded && adOf(s) ? btn('Voir l’annonce', () => toggle('annonce'), { violet: !posted && (!s.ask_first || Boolean(s.asked_at)), pressed: isOpen('annonce') }) : null,
      posted && !discarded ? btn(s.post_url ? 'Changer le lien' : 'Ajouter le lien du post', () => { pp.urlFor = s.id; ctx.rerender(); }) : null,
      discarded ? btn('Remettre dans la liste', () => patch(s, { discarded: false }, ctx, 'Remis dans la liste.'), { disabled: busy })
        : posted ? null : btn('Écarter', () => { closePanel(); patch(s, { discarded: true }, ctx, 'Écarté : la recherche ne le reproposera pas.'); }, { disabled: busy })),
    !discarded && pp.open && pp.open.id === s.id ? panel(s, pp.open.what, ctx) : null);
}

function addForm(ctx) {
  const name = el('input', { class: 'bz-input', maxlength: '120', required: true, autocomplete: 'off' });
  const url = el('input', { class: 'bz-input', type: 'url', maxlength: '500', required: true, placeholder: 'https://…', autocomplete: 'off' });
  const games = el('input', { class: 'bz-input', maxlength: '120', autocomplete: 'off', placeholder: 'Pokémon, Magic…' });
  const note = el('input', { class: 'bz-input', maxlength: '1000', autocomplete: 'off' });
  const kind = el('select', { class: 'bz-input' }, Object.entries(pp.kinds).map(([v, label]) => el('option', { value: v, text: label })));
  return keepDraft(el('form', {
    class: 'bz-card is-tight bz-stack', style: { gap: '10px', marginTop: '12px' },
    onsubmit: async (e) => {
      e.preventDefault();
      const button = e.target.querySelector('[type=submit]');
      button.disabled = true;
      // Sans redessiner tant que ce n'est pas enregistré : un refus garde la saisie.
      try {
        await call('/admin/post-pub', { method: 'POST', body: { name: name.value, url: url.value, games: games.value, note: note.value, kind: kind.value } });
        dropDraft('add');
        pp.adding = false;
        pp.filter = 'a_poster';
        await load();
        ctx.toast('Endroit ajouté.');
        ctx.rerender();
      } catch (err) {
        button.disabled = false;
        ctx.toast(err.message, 'err');
      }
    }
  },
  el('div', { class: 'bz-grid', style: { gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' } },
    field('Nom', name), field('Adresse', url), field('Type', kind), field('Jeux', games)),
  field('Note', note),
  el('div', { style: { display: 'flex', gap: '8px', justifyContent: 'flex-end' } },
    el('button', { class: 'bz-btn', type: 'button', text: 'Annuler', onclick: () => { dropDraft('add'); pp.adding = false; ctx.rerender(); } }),
    el('button', { class: 'bz-btn is-violet', type: 'submit', text: 'Ajouter' }))), 'add');
}

function textCard(t, ctx) {
  if (pp.editText === 'list:' + t.key) return textForm(t, ctx);
  return el('div', { style: { padding: '14px 16px', borderTop: '1px solid var(--line)' } },
      el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' } },
        el('b', { class: 'bz-small', style: { flex: '1' }, text: t.label }),
        t.edited ? pill('Corrigé', 'is-violet') : null,
        btn('Modifier', () => { pp.editText = 'list:' + t.key; ctx.rerender(); })),
      t.title ? el('div', { class: 'bz-small', style: { marginTop: '6px', fontWeight: '700' }, text: t.title }) : null,
      el('div', { class: 'bz-small bz-muted', style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', marginTop: '6px' }, text: t.body }));
}

// La correction vaut partout où le texte sert : elle le dit.
function textForm(t, ctx) {
  const key = 'text-' + t.key;
  const path = '/texts/' + encodeURIComponent(t.key);
  const used = pp.spots.filter((s) => !s.discarded_at && (t.key === 'moderateurs' ? s.ask_first : s.texts.includes(t.key))).length;
  const title = t.title === null ? null : el('input', { class: 'bz-input', maxlength: '200', value: t.title });
  const body = el('textarea', { class: 'bz-input', rows: '12', maxlength: '6000', required: true });
  body.value = t.body;
  return keepDraft(el('form', {
    class: 'bz-stack', style: { gap: '10px', padding: '14px 16px', borderTop: '1px solid var(--line)' },
    onsubmit: async (e) => {
      e.preventDefault();
      const button = e.target.querySelector('[type=submit]');
      button.disabled = true;
      try {
        await call('/admin/post-pub' + path, { method: 'PUT', body: { title: title ? title.value : null, body: body.value } });
        dropDraft(key);
        pp.editText = null;
        await load();
        ctx.toast('Texte enregistré.');
        ctx.rerender();
      } catch (err) {
        button.disabled = false;
        ctx.toast(err.message, 'err');
      }
    }
  },
  el('div', {},
    el('b', { class: 'bz-small', text: t.label }),
    el('div', { class: 'bz-tiny bz-muted', text: (used > 1 ? 'Sert à ' + used + ' endroits : le changement vaut pour tous.' : 'Sert à un seul endroit.') + (/\[(JEU|LIEU)\]/.test(t.body) ? ' [JEU] et [LIEU] sont remplacés tout seuls.' : '') })),
  title ? field('Titre', title) : null,
  field('Texte', body),
  el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'flex-end' } },
    t.edited ? btn('Revenir au texte d’origine', async () => {
      const ok = await ctx.ask({ title: 'Revenir au texte d’origine ?', text: 'Ta correction de « ' + t.label + ' » sera effacée.', confirmLabel: 'Revenir', tone: 'red' });
      if (ok && await act(key, ctx, path, { method: 'DELETE' }, 'Texte d’origine remis.')) { dropDraft(key); pp.editText = null; ctx.rerender(); }
    }) : null,
    btn('Annuler', () => { dropDraft(key); pp.editText = null; ctx.rerender(); }),
    el('button', { class: 'bz-btn is-violet is-sm', type: 'submit', text: 'Enregistrer' }))), key);
}

// La recherche hebdomadaire : son état, son prix réel, et le bouton.
function searchCard(ctx) {
  const s = pp.search || {};
  const last = s.last;
  const running = last && last.status === 'en_cours';
  const price = last && last.cost_usd != null ? ' · ' + last.cost_usd.toFixed(2).replace('.', ',') + ' $' : '';
  const line = !s.open ? 'Pas encore ouverte : elle attend ton accord, car chaque recherche est payante.'
    : !last ? 'Aucune recherche pour l’instant. La première part toute seule.'
      : running ? 'Recherche en cours, quelques minutes…'
        : last.status === 'erreur' ? 'Échec le ' + dateShort(last.started_at) + price + (last.error ? ' : ' + last.error : '.')
          : 'Dernière le ' + dateShort(last.finished_at) + ' : ' + (last.added ? last.added + (last.added > 1 ? ' endroits ajoutés' : ' endroit ajouté') : 'rien de nouveau') + price;
  return el('section', { class: 'bz-card is-tight', style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', marginTop: '16px' } },
    el('div', { style: { flex: '1', minWidth: '200px' } },
      el('b', { class: 'bz-small', text: 'Recherche de la semaine' }),
      el('div', { class: 'bz-small bz-muted', style: { overflowWrap: 'anywhere' }, text: line })),
    s.open ? btn(running ? 'En cours…' : 'Chercher maintenant', async () => {
      const ok = await ctx.ask({ title: 'Lancer une recherche ?', text: 'Elle est payante' + (price ? ' (la dernière :' + price.replace(' · ', ' ') + ')' : '') + ', et limitée à ' + s.max_per_week + ' par semaine.', confirmLabel: 'Chercher' });
      if (ok) await act('search', ctx, '/search', { method: 'POST' }, 'Recherche lancée.');
    }, { disabled: running || pp.busy.has('search') }) : null);
}

// Tant qu'une recherche tourne, la liste se relit toute seule. Pas pendant une
// saisie, que le rendu effacerait.
function watch(ctx) {
  clearTimeout(pp.timer);
  if (!pp.search || !pp.search.last || pp.search.last.status !== 'en_cours') return;
  const relire = async () => {
    if (pp.adding || pp.editText || pp.urlFor) { pp.timer = setTimeout(relire, 15000); return; }
    await load();
    ctx.rerender();
  };
  pp.timer = setTimeout(relire, 15000);
}

export function renderPostPub(ctx) {
  if (pp.status === 'idle') {
    pp.status = 'loading';
    load().then(ctx.rerender);
  } else if (Date.now() - pp.at > 60000 && !pp.adding && !pp.editText && !pp.urlFor) {
    // Une console restée ouverte se remet à jour quand on y revient.
    load().then(ctx.rerender);
  }
  if (pp.status === 'loading' && !pp.spots.length) {
    return el('div', {}, el('div', { class: 'bz-skeleton', style: { height: '60px', marginTop: '16px' } }), el('div', { class: 'bz-skeleton', style: { height: '320px', marginTop: '12px' } }));
  }
  if (pp.status === 'absent') {
    return el('section', { class: 'bz-card', style: { marginTop: '16px' } },
      el('b', { text: 'Post pub : pas encore branché côté serveur' }),
      el('p', { class: 'bz-small bz-muted', text: 'La liste apparaîtra ici dès que le serveur sera à jour.' }));
  }
  if (pp.status === 'error') {
    return el('div', { class: 'bz-msg is-err', role: 'alert', style: { marginTop: '16px' } },
      el('span', { text: 'Post pub indisponible : ' + pp.error + ' ' }),
      btn('Réessayer', () => { pp.status = 'loading'; ctx.rerender(); load().then(ctx.rerender); }));
  }
  watch(ctx);

  const keep = (FILTERS.find(([id]) => id === pp.filter) || FILTERS[0])[2];
  const shown = pp.spots.filter(keep);
  const tabs = el('div', { class: 'bz-tabs', role: 'tablist', 'aria-label': 'Filtrer les endroits', style: { flex: '1 1 320px', minWidth: '0' } },
    FILTERS.map(([id, label, test]) => el('button', {
      class: 'bz-tab', type: 'button', role: 'tab', 'aria-selected': String(pp.filter === id),
      onclick: () => { closePanel(); pp.filter = id; ctx.rerender(); }
    }, label, el('span', { class: 'bz-count', text: String(pp.spots.filter(test).length) }))));
  const groups = Object.entries(pp.kinds).map(([kind, label]) => {
    const items = shown.filter((s) => s.kind === kind);
    return items.length ? el('section', { class: 'bz-card', style: { padding: '0', overflow: 'hidden', marginTop: '12px' } },
      el('div', { class: 'adm-list-head', text: label }), items.map((s) => row(s, ctx))) : null;
  }).filter(Boolean);

  return el('div', {},
    pp.error ? el('div', { class: 'bz-msg is-err', role: 'alert', style: { marginTop: '16px' }, text: 'Dernière mise à jour impossible : ' + pp.error }) : null,
    searchCard(ctx),
    el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', marginTop: '16px' } },
      tabs,
      btn('Modifier les textes', () => { pp.showTexts = !pp.showTexts; if (!pp.showTexts && (pp.editText || '').startsWith('list:')) pp.editText = null; ctx.rerender(); }, { pressed: pp.showTexts }),
      btn('Ajouter un endroit', () => { pp.adding = !pp.adding; ctx.rerender(); }, { violet: true })),
    pp.adding ? addForm(ctx) : null,
    pp.showTexts ? el('section', { class: 'bz-card', style: { padding: '0', overflow: 'hidden', marginTop: '12px' } },
      el('div', { class: 'adm-list-head', text: 'Les textes' }), pp.texts.map((t) => textCard(t, ctx))) : null,
    groups.length ? groups : el('p', { class: 'bz-small bz-muted', style: { padding: '24px 0', textAlign: 'center' }, text: pp.filter === 'a_poster' ? 'Tout est posté.' : 'Rien ici.' }));
}
