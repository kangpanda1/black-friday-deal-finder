// One deal's page: the price and its score, the reasons the sheet reads it as a deal (with where each number came
// from), the reading log itself, what the sheet cannot say, and the shopper's way out to the store.

import { clock, dayLabel, esc, money, ordinal, pct, stamp } from '../format.js';
import { tierChip } from '../card.js';
import { DEAL_BAR, categoryMedians, comparison, rankOf, scoreOf, tierOf } from '../verdict.js';

const SOURCE_LABEL = { product: 'product page', listing: 'deals listing' };

function reasonList(deal, deals, medians) {
  const rank = rankOf(deal, deals);
  const reasons = [];

  if (deal.verified) {
    const at = deal.checks.filter((check) => check.where === 'product').map((check) => check.at).sort().pop();
    const declared = deal.storeDeclared ? ` The page carried its own &minus;${deal.discount}% badge, so the cut is the store's claim as well as the arithmetic.` : '';
    reasons.push(
      `<b>${money(deal.sale)}</b> was the price on the ${esc(deal.store)} product page when it was read at ${clock(at)} on ${dayLabel(at)}.${declared}`
    );
  } else {
    const at = deal.checks.map((check) => check.at).sort().pop();
    reasons.push(
      `<b>${money(deal.sale)}</b> is the price a deals listing quoted for ${esc(deal.store)} at ${clock(at)} on ${dayLabel(at)}; ${esc(deal.store)} would not serve its product page to this machine, so the listing is the check.`
    );
  }

  if (deal.listFrom === 'store' && deal.listLabel === 'typical price') {
    reasons.push(
      `<s>${money(deal.list)}</s> is the price it is cut from, and it is what ${esc(deal.store)} calls the product's <b>typical price</b> — the usual price the store compares against, not a dated list price.`
    );
  } else if (deal.listFrom === 'store') {
    reasons.push(
      `<s>${money(deal.list)}</s> is the price it is cut from: the list price ${esc(deal.store)} struck through beside the sale price, in the same page load.`
    );
  } else {
    reasons.push(
      `<s>${money(deal.list)}</s> as the usual price comes from the deals listing, not from ${esc(deal.store)}'s own page — treat it as the listing's claim.`
    );
  }

  reasons.push(
    `That is a <b>${pct(deal.discount)}</b> cut, ${esc(comparison(deal, medians))}. It ranks <b>${ordinal(rank.inCategory)}</b> of ${rank.ofCategory} on the ${esc(deal.category)} shelf and <b>${ordinal(rank.overall)}</b> of ${rank.ofAll} on the sheet.`
  );

  if (deal.discount < DEAL_BAR) {
    reasons.push(
      `This one sits <b>below the ${DEAL_BAR}% bar</b> this sheet uses for a real Black Friday cut: it is genuinely under the usual price, and it is labelled a modest saving rather than a deal of the day.`
    );
  }

  if (deal.condition) {
    reasons.push(`The listing adds what a shopper needs besides the price: <b>${esc(deal.condition)}</b>.`);
  }

  if (deal.stock) {
    reasons.push(
      deal.verified
        ? `${esc(deal.store)} said <b>&ldquo;${esc(deal.stock)}&rdquo;</b> at the same reading, so the price was buyable then.`
        : `The listing marked it available (${esc(deal.stock.toLowerCase())}), which is the listing's word rather than the store's.`
    );
  } else {
    reasons.push(`Availability was not read: this machine could not open the store's page, so stock is unknown.`);
  }

  return `<ul class="reasons">${reasons.map((reason) => `<li>${reason}</li>`).join('')}</ul>`;
}

function checksTable(deal) {
  const rows = [...deal.checks]
    .sort((a, b) => a.at.localeCompare(b.at))
    .map(
      (check) => `<tr>
            <td class="num">${clock(check.at)}</td>
            <td class="num">${money(check.price)}</td>
            <td>${esc(deal.store)} ${SOURCE_LABEL[check.where] || check.where}</td>
            <td><a href="${esc(check.url)}" rel="noopener">open</a></td>
          </tr>`
    )
    .join('');
  return `<table class="checks">
        <thead><tr><th>Read at</th><th>Price</th><th>Where</th><th>Source</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
}

/** The same maker at another store, when the sheet holds one: a real cross-store comparison, never an invented one. */
function sameBrand(deal, deals) {
  const others = deals
    .filter((other) => other.brand.toLowerCase() === deal.brand.toLowerCase() && other.store !== deal.store)
    .sort((a, b) => b.discount - a.discount)
    .slice(0, 3);
  if (others.length === 0) return '';
  return `<section class="related">
        <h2>${esc(deal.brand)} at other stores</h2>
        <div class="related-list">
          ${others
            .map(
              (other) => `<a class="related-item" href="#/d/${encodeURIComponent(other.id)}">
              <span>${esc(other.product)} <span class="rs">${esc(other.store)}</span></span>
              <span class="rp">${money(other.sale)}</span>
              <span class="rc">&minus;${other.discount}%</span>
            </a>`
            )
            .join('')}
        </div>
      </section>`;
}

function relatedList(deal, deals) {
  const related = deals
    .filter((other) => other.category === deal.category && other.id !== deal.id)
    .sort((a, b) => scoreOf(b) - scoreOf(a))
    .slice(0, 4);
  if (related.length === 0) return '';
  return `<section class="related">
        <h2>More on the ${esc(deal.category)} shelf</h2>
        <div class="related-list">
          ${related
            .map(
              (other) => `<a class="related-item" href="#/d/${encodeURIComponent(other.id)}">
              <span>${esc(other.product)} <span class="rs">${esc(other.store)}</span></span>
              <span class="rp">${money(other.sale)}</span>
              <span class="rc">&minus;${other.discount}%</span>
            </a>`
            )
            .join('')}
        </div>
      </section>`;
}

export function detailPage(deal, deals) {
  const medians = categoryMedians(deals);
  const tier = tierOf(deal);
  const score = scoreOf(deal);
  const readAt = [...deal.checks].map((check) => check.at).sort().pop();

  return `<a class="back" href="#/">&#8592; All ${deals.length} deals</a>
    <header class="detail-head">
      <div class="crumbs">
        <span>${esc(deal.store)}</span><span class="sep">/</span><span>${esc(deal.category)}</span>
        <span class="sep">/</span><span>checked ${stamp(readAt)}</span>
      </div>
      <h1>${esc(deal.product)}</h1>
    </header>
    <div class="detail-grid">
      <div class="detail-main">
        <div class="pricebox">
          <p class="big">${money(deal.sale)}</p>
          <p class="wasline">usual <s>${money(deal.list)}</s> &middot; <b>${pct(deal.discount)} off</b> &middot; ${esc(deal.store)}</p>
          <p class="card-verdict">${tierChip(deal)}<span>${esc(tier.blurb)}</span></p>
          <div class="scorebar"><i style="width:${score}%"></i></div>
          <p class="scoreline"><span>Deal score ${score} / 100</span><span>${deal.verified ? 'price read on the product page' : 'price from a deals listing'}</span></p>
          <p class="tiny"><a href="#/method">How the score is built</a></p>
        </div>

        <section class="panel">
          <h2>Why this reads as a deal</h2>
          ${reasonList(deal, deals, medians)}
        </section>

        <section class="panel">
          <h2>Price checks</h2>
          ${checksTable(deal)}
        </section>

        <section class="panel">
          <h2>What the sheet cannot say</h2>
          <ul class="reasons">
            <li>The cut is against the usual price the ${esc(deal.store)} page or listing shows, not against the lowest price this product ever sold at — a ${pct(deal.discount)} saving can still sit above a quiet-week price.</li>
            <li>One reading, at one moment. Black Friday prices are repriced through the day; the figures here are the ones on the page at ${clock(readAt)}.</li>
            <li>No coupons, tax, shipping or membership discounts are folded into the price: ${money(deal.sale)} is the figure the store showed before any of that.</li>
          </ul>
        </section>
      </div>

      <aside class="detail-side">
        <a class="cta" href="${esc(deal.url)}" rel="noopener">See it at ${esc(deal.store)} &nearr;</a>
        <dl class="spec">
          <dt>Store</dt><dd>${esc(deal.store)}</dd>
          <dt>Shelf</dt><dd>${esc(deal.category)}</dd>
          <dt>Sale price</dt><dd>${money(deal.sale)}</dd>
          <dt>Usual price</dt><dd>${money(deal.list)}</dd>
          <dt>Cut</dt><dd>${pct(deal.discount)}</dd>
          <dt>Checked</dt><dd>${stamp(readAt)}</dd>
          <dt>Read where</dt><dd>${deal.verified ? 'product page' : 'deals listing'}</dd>
          <dt>Readings</dt><dd>${deal.checks.length}</dd>
          ${deal.condition ? `<dt>The listing adds</dt><dd>${esc(deal.condition)}</dd>` : ''}
        </dl>
        <p class="tiny">
          Figures are what the store (or the listing) showed at the time above. Prices move; open the store before you buy.
        </p>
        ${sameBrand(deal, deals)}
        ${relatedList(deal, deals)}
      </aside>
    </div>`;
}
