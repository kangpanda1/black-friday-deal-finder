// The method notes behind the sheet: where the prices came from, what a cut is measured against, how the score is
// weighted, and what the sheet deliberately cannot say. A shopper who distrusts a deal can read this in one screen.

import { dayLabel, deals as countDeals, esc, pct } from '../format.js';
import { DEAL_BAR, TIERS, categoryMedians, tally } from '../verdict.js';

export function methodPage(deals, catalogue) {
  const facts = tally(deals);
  const medians = categoryMedians(deals);
  const tierRows = TIERS.map(
    (tier) =>
      `<tr><td><span class="tier tier-${tier.key}">${esc(tier.label)}</span></td><td class="mono">${tier.min}%+</td><td>${esc(tier.blurb)}</td></tr>`
  ).join('');

  return `<article class="method">
      <h1>How these prices were checked.</h1>
      <p class="lede">
        This sheet is a record, not a feed. On ${dayLabel(catalogue.checkedOn)} a browser opened ${countDeals(facts.total)} product
        pages and deals listings between ${esc(catalogue.window.replace('-', ' and '))}, read the sale price and the usual price off each one, and
        wrote down the time. What follows is exactly what that reading could and could not establish.
      </p>

      <h2>Where the prices came from</h2>
      <p>
        ${facts.verified} of the ${facts.total} deals were read on the store's own product page: the price in the buy box and the
        struck-through or "typical" price beside it, in the same page load. The other ${facts.listed} come from a deals listing
        that names the store, quotes the sale price and links to the product; those stores would not serve their product
        pages to this machine (bot walls, not downtime), so the listing's figure is the only check behind them, and their
        pages say so instead of hiding it.
      </p>
      <p>
        Every store link on the sheet goes to the page the price was read at, or — for the ${facts.listed} listing-only deals —
        to the product the listing names. No link is an affiliate hop of this site's own, and the site requests nothing
        over the network: it is files in a folder.
      </p>

      <h2>What a cut means here</h2>
      <p>
        A cut is measured against the usual price the store itself presents: its list price where it shows one, its
        "typical price" where that is what it calls it, and — only where the store page would not open — the price the
        deals listing quotes. The median cut on the whole sheet is <b>${pct(medians.get('all'))}</b>, and the tiers are:
      </p>
      <table class="tiers-table">
        <thead><tr><th>Tier</th><th>Cut</th><th>What it means</th></tr></thead>
        <tbody>${tierRows}</tbody>
      </table>
      <p>
        Below ${DEAL_BAR}% a saving is ordinary for the season. ${facts.belowBar === 1 ? 'One deal on the sheet is' : `${facts.belowBar} deals are`}
        that shallow, labelled as modest, and kept because they are genuinely under the usual price rather than because
        they are remarkable.
      </p>

      <h2>The deal score</h2>
      <p>Each deal's score is three parts, and it is only a way to order the sheet:</p>
      <ul>
        <li><b>Depth, up to 55 points:</b> the cut against the usual price, full marks at 60% or deeper.</li>
        <li><b>How it was read, up to 30:</b> 30 when the price came off the store's product page, 12 when only a deals listing named it.</li>
        <li><b>Stock, up to 15:</b> 15 when the store said it was in stock at that reading, 5 when availability was not read.</li>
      </ul>
      <p>
        So a listing-only deal can never outrank an equally deep one read at the store, and a very deep cut with unknown
        stock sorts under a shallower one that was confirmed buyable.
      </p>

      <h2>What this sheet does not do</h2>
      <ul>
        <li>No price history: it cannot say whether the "list" price was ever charged, only that the store shows it.</li>
        <li>No live prices: every figure carries the minute it was read, and nothing refreshes behind your back.</li>
        <li>No coupons, membership, trade-in or shipping estimates folded into the price.</li>
        <li>No feed or API: the deals are a module in this site's own files, loaded after the page paints.</li>
      </ul>

      <h2>The sheet itself</h2>
      <p>
        ${countDeals(facts.total)} deals across ${facts.categories} shelves and ${facts.stores} stores, ${facts.deep} at 45% off or
        deeper. Search looks through the product, its shelf and its store; the shelf chips, the store select and the cut
        select narrow the same list, and the URL keeps the filters so any view can be linked or reloaded. On a phone the
        sheet is one card wide, with the filters folded to two rows.
      </p>
    </article>`;
}
