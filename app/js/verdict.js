// The judgement layer: what counts as a deal here, and how strongly one reads.
//
// Nothing in this file knows about the DOM. A deal's tier comes from its cut against the store's own list price; its
// score adds how the price was read (on the product page, or only in a deals listing) and whether the store said it
// was in stock. The sheet says which of those it had, so a thin score always has a stated reason.

import { pct } from './format.js';

/** Cut thresholds, deepest first. A deal takes the first tier its cut reaches. */
export const TIERS = [
  { key: 'deep', min: 45, label: 'Deep cut', blurb: '45% or more under the store list price' },
  { key: 'strong', min: 30, label: 'Strong price', blurb: '30% to 45% under the store list price' },
  { key: 'fair', min: 18, label: 'Fair price', blurb: '18% to 30% under the store list price' },
  { key: 'thin', min: 0, label: 'Modest saving', blurb: 'under 18% — the sort of discount that runs all season' },
];

/** The bar below which this sheet says a discount is ordinary rather than a Black Friday deal. */
export const DEAL_BAR = 18;

export function tierOf(deal) {
  return TIERS.find((tier) => deal.discount >= tier.min) || TIERS[TIERS.length - 1];
}

/**
 * 0-100, three parts: depth (up to 55, and full at a 60% cut), how the price was read (30 when it was read on the
 * store's own product page, 12 when only a deals listing named it) and stock (15 when the store said it had it).
 */
export function scoreOf(deal) {
  const depth = Math.min(deal.discount / 60, 1) * 55;
  const read = deal.verified ? 30 : 12;
  const stock = deal.stock ? 15 : 5;
  return Math.round(depth + read + stock);
}

/** "55% under list at Amazon" — the one-line evidence a card shows under its price. */
export function evidence(deal) {
  return `${pct(deal.discount)} under list at ${deal.store}`;
}

function median(values) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

/**
 * The middle cut of every category on the sheet, so a deal can be read against its own shelf rather than against the
 * whole catalogue (audio discounts are deeper than camera discounts, and saying so is more useful than one average).
 */
export function categoryMedians(deals) {
  const byCategory = new Map();
  for (const deal of deals) {
    const list = byCategory.get(deal.category) || [];
    list.push(deal.discount);
    byCategory.set(deal.category, list);
  }
  const medians = new Map();
  for (const [category, cuts] of byCategory) medians.set(category, median(cuts));
  medians.set('all', median(deals.map((deal) => deal.discount)));
  return medians;
}

/** Where a deal's cut sits against the rest of its category: "deeper than the typical Audio deal (38%)". */
export function comparison(deal, medians) {
  const typical = medians.get(deal.category);
  if (typical === undefined) return '';
  const gap = deal.discount - typical;
  const middle = `${pct(typical)}`;
  if (gap >= 6) return `deeper than the typical ${deal.category} deal on this sheet (${middle})`;
  if (gap <= -6) return `shallower than the typical ${deal.category} deal on this sheet (${middle})`;
  return `about the typical ${deal.category} deal on this sheet (${middle})`;
}

/** The deal's rank inside its category and across the whole sheet, from the same ordering the cards use. */
export function rankOf(deal, deals) {
  const inCategory = deals
    .filter((other) => other.category === deal.category)
    .sort((a, b) => b.discount - a.discount)
    .findIndex((other) => other.id === deal.id);
  const overall = [...deals].sort((a, b) => b.discount - a.discount).findIndex((other) => other.id === deal.id);
  return { inCategory: inCategory + 1, ofCategory: deals.filter((o) => o.category === deal.category).length, overall: overall + 1, ofAll: deals.length };
}

/** "Today's deep cuts" style headline numbers for the intro block. */
export function tally(deals) {
  const verified = deals.filter((deal) => deal.verified).length;
  return {
    total: deals.length,
    verified,
    listed: deals.length - verified,
    stores: new Set(deals.map((deal) => deal.store)).size,
    categories: new Set(deals.map((deal) => deal.category)).size,
    deep: deals.filter((deal) => deal.discount >= TIERS[0].min).length,
    belowBar: deals.filter((deal) => deal.discount < DEAL_BAR).length,
  };
}
