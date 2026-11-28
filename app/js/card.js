// One deal as a card: the store and its cut at the top, the product, the two prices that make the discount, the
// verdict, and the shelf, reading time and store link at the foot. Shared by the sheet and the "more on this shelf"
// list, so a deal never looks like two different things.

import { clock, esc, money } from './format.js';
import { evidence, tierOf } from './verdict.js';

export function tierChip(deal) {
  const tier = tierOf(deal);
  return `<span class="tier tier-${tier.key}">${esc(tier.label)}</span>`;
}

export function cardHtml(deal) {
  return `<article class="card">
        <div class="card-top">
          <span class="store">${esc(deal.store)}</span>
          <span class="cut">&minus;${deal.discount}%</span>
        </div>
        <p class="prices"><span class="sale">${money(deal.sale)}</span><s class="was">${money(deal.list)}</s></p>
        <h3><a href="#/d/${encodeURIComponent(deal.id)}">${esc(deal.product)}</a></h3>
        <p class="card-verdict">${tierChip(deal)}<span>${esc(evidence(deal))}</span></p>
        ${deal.condition ? `<p class="cond">${esc(deal.condition)}</p>` : ''}
        <div class="card-foot">
          <span class="cat">${esc(deal.category)}</span>
          <span class="when">read ${clock(deal.checkedAt)}</span>
          <a class="buy" href="${esc(deal.url)}" rel="noopener">${esc(deal.store)} &nearr;</a>
        </div>
      </article>`;
}
