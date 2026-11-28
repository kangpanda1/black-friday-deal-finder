// The sheet: the opening statement of what was read, the controls, and the empty grid main.js fills with cards.

import { dayLabel, deals as countDeals, esc } from '../format.js';
import { CUT_STEPS, SORTS, isFiltered } from '../query.js';
import { tally } from '../verdict.js';

function introBlock(deals, catalogue) {
  const facts = tally(deals);
  return `<section class="intro">
      <div>
        <h1>Black Friday prices, read at the store.</h1>
        <p class="lede">
          ${countDeals(facts.total)} from ${facts.stores} stores, each one opened and read on ${dayLabel(catalogue.checkedOn)} between
          ${esc(catalogue.window.replace('-', ' and '))}: the sale price on the page, the list price beside it, and the cut between them. Nothing
          here comes from a price feed, and every card links to the store it was read at.
        </p>
      </div>
      <ul class="facts">
        <li><b>${facts.verified}</b> read on the product page</li>
        <li><b>${facts.listed}</b> from a deals listing that names the store</li>
        <li><b>${facts.categories}</b> shelves &middot; <b>${facts.stores}</b> stores</li>
        <li><b>${facts.deep}</b> at 45% off list or deeper</li>
      </ul>
    </section>`;
}

function chipRow(facets, state, total) {
  const chip = (value, label, count) =>
    `<button type="button" class="chip" data-cat="${esc(value)}" aria-pressed="${state.cat === value}">${esc(label)} <b>${count}</b></button>`;
  return `<div class="chips" role="group" aria-label="Filter by shelf">${chip('', 'All deals', total)}${facets.categories
    .map(([category, count]) => chip(category, category, count))
    .join('')}</div>`;
}

function toolbar(facets, state, total) {
  const storeOptions = [`<option value="">All stores</option>`]
    .concat(facets.stores.map(([store, count]) => `<option value="${esc(store)}">${esc(store)} (${count})</option>`))
    .join('');
  const cutOptions = CUT_STEPS.map((step) =>
    step === 0 ? `<option value="0">Any cut</option>` : `<option value="${step}">${step}% or more off</option>`
  ).join('');
  const sortOptions = SORTS.map((sort) => `<option value="${sort.key}">${esc(sort.label)}</option>`).join('');

  return `<div class="toolbar" id="controls" role="search">
      <div class="toolbar-row">
        <label class="field search">
          <svg class="search-icon" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7">
            <circle cx="7" cy="7" r="4.4"></circle>
            <path d="M10.4 10.4 14 14"></path>
          </svg>
          <input id="q" type="search" value="${esc(state.q)}" placeholder="Search ${total} deals — try &ldquo;oled&rdquo;, &ldquo;air fryer&rdquo;, &ldquo;dji&rdquo;" autocomplete="off" spellcheck="false" aria-label="Search deals" />
        </label>
        <label class="field select"><span>Store</span><select id="store">${storeOptions}</select></label>
        <label class="field select"><span>Cut</span><select id="cut">${cutOptions}</select></label>
        <label class="field select"><span>Sort</span><select id="sort">${sortOptions}</select></label>
      </div>
      ${chipRow(facets, state, total)}
      <div class="resultline">
        <p id="count" role="status"></p>
        <a href="#/" id="reset" ${isFiltered(state) ? '' : 'hidden'}>Reset the filters</a>
      </div>
    </div>`;
}

function emptyState(total) {
  return `<div class="empty">
      <h2>Nothing on the sheet matches that.</h2>
      <p>Those filters are narrow — clear one and the rest of the ${total} deals come back.</p>
      <button type="button" data-clear>Clear the filters</button>
    </div>`;
}

/** Counts for the chips and the store select, deepest shelf first. */
function facetsOf(deals) {
  const categories = new Map();
  const stores = new Map();
  for (const deal of deals) {
    categories.set(deal.category, (categories.get(deal.category) || 0) + 1);
    stores.set(deal.store, (stores.get(deal.store) || 0) + 1);
  }
  return {
    categories: [...categories.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    stores: [...stores.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
  };
}

export function listPage(deals, state, catalogue) {
  return `${introBlock(deals, catalogue)}
    ${toolbar(facetsOf(deals), state, deals.length)}
    <div class="grid" id="results"></div>
    <div id="empty" hidden>${emptyState(deals.length)}</div>`;
}
