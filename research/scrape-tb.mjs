// Scrape TechBargains offer cards (a deals source that names the store) into JSONL
// with provenance: the page URL, the fetch time (UTC), the store, the store product
// URL decoded out of the affiliate hop, and the prices as printed in the card text.
import { appendFileSync, writeFileSync } from 'node:fs';

const PAGES = process.argv.slice(2);
const OUT = '/data/home/tgchat/makefun/bfdf/research/raw-tb.jsonl';
writeFileSync(OUT, '');

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const unescapeHtml = (s) =>
  s.replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

function storeUrl(href) {
  const m = /[?&]url=([^&]+)/.exec(href);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return null;
  }
}

const stripTags = (s) => unescapeHtml(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

const money = (s) => {
  const m = /\$([0-9][0-9,]*\.?[0-9]*)/.exec(s);
  return m ? Number(m[1].replace(/,/g, '')) : null;
};

let total = 0;
for (const page of PAGES) {
  const fetchedAt = new Date().toISOString();
  let html;
  try {
    const res = await fetch(page, { headers: { 'user-agent': UA, accept: 'text/html' }, redirect: 'follow' });
    if (!res.ok) {
      console.error(`skip ${page}: HTTP ${res.status}`);
      continue;
    }
    html = await res.text();
  } catch (error) {
    console.error(`skip ${page}: ${error.message}`);
    continue;
  }
  let count = 0;
  const re = /:offer="([^"]*)"/g;
  let m;
  while ((m = re.exec(html))) {
    let offer;
    try {
      offer = JSON.parse(unescapeHtml(m[1]));
    } catch {
      continue;
    }
    const desc = stripTags(offer.description_tracked ?? '');
    const name = stripTags(offer.name ?? '');
    const price = money(name) ?? money(desc);
    const regular = (() => {
      const r = /off the \$([0-9][0-9,]*\.?[0-9]*)/i.exec(desc);
      return r ? Number(r[1].replace(/,/g, '')) : null;
    })();
    const posted = (() => {
      const p = new RegExp(`id="${offer.id}"[\\s\\S]{0,400}?<time>([^<]*)</time>`).exec(html);
      return p ? p[1].trim() : null;
    })();
    appendFileSync(
      OUT,
      JSON.stringify({
        source: 'techbargains',
        sourcePage: page,
        fetchedAt,
        id: offer.id,
        name,
        description: desc,
        salePrice: price,
        regularPrice: regular,
        store: offer.merchant?.name ?? null,
        storeSlug: offer.merchant?.slug ?? null,
        storeUrl: offer.outbound_url ? storeUrl(offer.outbound_url) : null,
        posted,
      }) + '\n',
    );
    count += 1;
    total += 1;
  }
  console.error(`${page}: ${count} offers`);
}
console.error(`wrote ${total} offers -> ${OUT}`);
