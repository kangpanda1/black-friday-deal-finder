// Entry point: holds the catalogue and the URL state, paints a view, and wires the controls. The catalogue is the one
// file pulled in with import(), after the shell has already painted, so the first load stays small and this file's
// imports stay the shell's own code.

import { dayLabel, esc } from './format.js';
import { cardHtml } from './card.js';
import { detailPage } from './views/deal.js';
import { listPage } from './views/list.js';
import { methodPage } from './views/method.js';
import { isFiltered, parseHash, selectDeals, toHash } from './query.js';

const app = document.getElementById('app');
const dateline = document.getElementById('dateline');

let deals = [];
let catalogue = null;
let state = parseHash(location.hash);

const SORT_LABEL = { score: 'deal score', cut: 'biggest cut', price: 'lowest price', new: 'most recently checked' };

/** "66 deals · Amazon, Walmart, Woot!, Adorama · prices read 28 Nov 2026, 15:04-15:20 UTC" */
function writeDateline() {
  const stores = [...new Set(deals.map((deal) => deal.store))].sort((a, b) => a.localeCompare(b));
  dateline.textContent = `${deals.length} deals · ${stores.join(', ')} · prices read ${dayLabel(catalogue.checkedOn)} ${catalogue.checkedOn.slice(0, 4)}, ${catalogue.window.replace('-', ' to ')}`;
}

function markNav(view) {
  for (const link of document.querySelectorAll('.nav-link')) {
    const target = link.classList.contains('nav-method') ? 'method' : 'list';
    if (target === view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

/** Fills the grid for the current filters and keeps the count line, chips and empty state in step with it. */
function paint() {
  const { items, total } = selectDeals(deals, state);
  const results = document.getElementById('results');
  if (!results) return;
  results.innerHTML = items.map(cardHtml).join('');

  const empty = document.getElementById('empty');
  if (empty) empty.hidden = items.length > 0;
  results.hidden = items.length === 0;

  const count = document.getElementById('count');
  if (count) {
    const sortLabel = SORT_LABEL[state.sort] || 'deal score';
    const narrowing = isFiltered(state) ? ' matching your filters' : '';
    count.innerHTML = `Showing <b>${items.length}</b> of ${total} deals${narrowing} &middot; sorted by ${esc(sortLabel)}`;
  }

  const reset = document.getElementById('reset');
  if (reset) reset.hidden = !isFiltered(state);

  for (const chip of document.querySelectorAll('.chip')) {
    chip.setAttribute('aria-pressed', String((chip.dataset.cat || '') === state.cat));
  }
  const search = document.getElementById('q');
  if (search && search.value !== state.q) search.value = state.q;
}

function render() {
  state = parseHash(location.hash);
  markNav(state.view);

  if (state.view === 'method') {
    document.title = 'How we check prices — Cutline';
    app.innerHTML = methodPage(deals, catalogue);
    return;
  }

  if (state.view === 'deal') {
    const deal = deals.find((candidate) => candidate.id === state.id);
    if (deal) {
      document.title = `${deal.product} — ${deal.discount}% off at ${deal.store} · Cutline`;
      app.innerHTML = detailPage(deal, deals);
      return;
    }
    state = { ...state, view: 'list', id: '' };
  }

  document.title = 'Cutline — Black Friday deals, every price read at the store';
  app.innerHTML = listPage(deals, state, catalogue);
  paint();
}

/** Keeps the URL on the filters without adding history entries for every keystroke. */
function syncUrl() {
  const hash = toHash(state);
  if (hash !== location.hash) history.replaceState(null, '', hash);
}

function setFilter(patch) {
  state = { ...state, ...patch };
  syncUrl();
  paint();
}

function onInput(event) {
  if (event.target.id !== 'q') return;
  state = { ...state, q: event.target.value };
  syncUrl();
  paint();
}

function onChange(event) {
  const { id, value } = event.target;
  if (id === 'store') setFilter({ store: value });
  else if (id === 'cut') setFilter({ cut: Number(value) || 0 });
  else if (id === 'sort') setFilter({ sort: value });
}

function onClick(event) {
  const chip = event.target.closest('.chip');
  if (chip) {
    setFilter({ cat: chip.dataset.cat || '' });
    return;
  }
  if (event.target.closest('[data-clear]')) {
    state = { ...state, q: '', cat: '', store: '', cut: 0 };
    syncUrl();
    render();
  }
}

async function boot() {
  try {
    // The one file fetched after the shell: the deal catalogue, kept out of the first load.
    const data = await import('../data/deals.js');
    deals = data.DEALS;
    catalogue = data.CATALOGUE;
    document.getElementById('loading')?.remove();
    writeDateline();
    render();
  } catch (error) {
    dateline.textContent = 'The catalogue did not load.';
    app.innerHTML = `<section class="empty"><h2>The price sheet could not be opened.</h2><p>${esc(String(error && error.message ? error.message : error))}</p></section>`;
    throw error;
  }
}

document.addEventListener('input', onInput);
document.addEventListener('change', onChange);
document.addEventListener('click', onClick);
window.addEventListener('hashchange', render);

boot();
