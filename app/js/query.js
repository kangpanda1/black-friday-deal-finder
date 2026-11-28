// The URL is the state. A view is the hash: "#/" the sheet, "#/d/<id>" one deal, "#/method" the notes; the sheet's
// filters ride behind it as a query ("#/?cat=Audio&cut=25"), so a filtered sheet can be linked, reloaded and walked
// back to without any code keeping a second copy of where the reader is.

import { scoreOf } from './verdict.js';

export const SORTS = [
  { key: 'score', label: 'Deal score' },
  { key: 'cut', label: 'Biggest cut' },
  { key: 'price', label: 'Lowest price' },
  { key: 'new', label: 'Recently checked' },
];

/** The "at least this much off" steps the cut filter offers. */
export const CUT_STEPS = [0, 15, 25, 35, 45];

const SORT_KEYS = new Set(SORTS.map((sort) => sort.key));

/** A fresh, unfiltered sheet state. */
export function blank() {
  return { view: 'list', id: '', q: '', cat: '', store: '', cut: 0, sort: 'score' };
}

export function parseHash(hash) {
  const state = blank();
  const raw = String(hash || '').replace(/^#/, '');
  const [path, query] = raw.split('?');
  const parts = path.split('/').filter(Boolean);

  if (parts[0] === 'method') state.view = 'method';
  else if (parts[0] === 'd' && parts[1]) {
    state.view = 'deal';
    state.id = decodeURIComponent(parts[1]);
  }

  const params = new URLSearchParams(query || '');
  state.q = params.get('q') || '';
  state.cat = params.get('cat') || '';
  state.store = params.get('store') || '';
  state.cut = Number(params.get('cut')) || 0;
  const sort = params.get('sort') || 'score';
  state.sort = SORT_KEYS.has(sort) ? sort : 'score';
  if (!CUT_STEPS.includes(state.cut)) state.cut = 0;
  return state;
}

export function toHash(state) {
  if (state.view === 'method') return '#/method';
  if (state.view === 'deal') return `#/d/${encodeURIComponent(state.id)}`;
  const params = new URLSearchParams();
  if (state.q.trim()) params.set('q', state.q.trim());
  if (state.cat) params.set('cat', state.cat);
  if (state.store) params.set('store', state.store);
  if (state.cut) params.set('cut', String(state.cut));
  if (state.sort !== 'score') params.set('sort', state.sort);
  const query = params.toString();
  return `#/${query ? `?${query}` : ''}`;
}

/** True when anything narrows the sheet — the list view uses it to decide whether to offer a reset. */
export function isFiltered(state) {
  return Boolean(state.q.trim() || state.cat || state.store || state.cut);
}

/** How many deals each category and store holds, for the chip and select labels. */
export function facets(deals) {
  const categories = new Map();
  const stores = new Map();
  for (const deal of deals) {
    categories.set(deal.category, (categories.get(deal.category) || 0) + 1);
    stores.set(deal.store, (stores.get(deal.store) || 0) + 1);
  }
  const byCount = (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]);
  return {
    categories: [...categories.entries()].sort(byCount),
    stores: [...stores.entries()].sort(byCount),
  };
}

/** What a search box looks through: the product, its shelf, its store, and the catalogue id (which carries the model). */
function haystack(deal) {
  return `${deal.product} ${deal.category} ${deal.store} ${deal.id}`.toLowerCase();
}

export function matches(deal, state) {
  if (state.cat && deal.category !== state.cat) return false;
  if (state.store && deal.store !== state.store) return false;
  if (state.cut && deal.discount < state.cut) return false;
  const needle = state.q.trim().toLowerCase();
  if (!needle) return true;
  return needle.split(/\s+/).every((word) => haystack(deal).includes(word));
}

export function sortDeals(items, sort) {
  const sorted = [...items];
  if (sort === 'cut') sorted.sort((a, b) => b.discount - a.discount || a.product.localeCompare(b.product));
  else if (sort === 'price') sorted.sort((a, b) => a.sale - b.sale || b.discount - a.discount);
  else if (sort === 'new') sorted.sort((a, b) => b.checkedAt.localeCompare(a.checkedAt) || b.discount - a.discount);
  else sorted.sort((a, b) => scoreOf(b) - scoreOf(a) || b.discount - a.discount || a.product.localeCompare(b.product));
  return sorted;
}

/** The deals the sheet shows for a state, plus the total before filtering (the "24 of 66" line). */
export function selectDeals(deals, state) {
  const items = deals.filter((deal) => matches(deal, state));
  return { items: sortDeals(items, state.sort), total: deals.length };
}
