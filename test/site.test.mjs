// Tests for the site as it ships: the catalogue's arithmetic, every deal's store link and reading, and the files the
// page names. They run on Node 22 with no dependencies (`node --test test/`), read the same files the browser reads,
// and fail loudly rather than letting a broken deal or a missing module reach the entry.

import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const appDir = join(root, 'app');

/** The catalogue module holds plain JSON between its brackets, so a test can read it without a bundler. */
function readCatalogue() {
  const source = readFileSync(join(appDir, 'data', 'deals.js'), 'utf8');
  const start = source.indexOf('export const DEALS = [');
  const end = source.lastIndexOf('];');
  assert.ok(start >= 0 && end > start, 'data/deals.js holds an `export const DEALS = [...]` array');
  const body = source.slice(start + 'export const DEALS = ['.length, end).trim().replace(/,$/, '');
  const deals = JSON.parse(`[${body}]`);
  const head = source.slice(0, start);
  const count = Number(/count: (\d+)/.exec(head)?.[1]);
  const window = /window: '([^']+)'/.exec(head)?.[1];
  const checkedOn = /checkedOn: '([^']+)'/.exec(head)?.[1];
  return { deals, meta: { count, window, checkedOn } };
}

const { deals, meta } = readCatalogue();
const STORE_HOSTS = {
  Amazon: 'amazon.com',
  Walmart: 'walmart.com',
  'Woot!': 'woot.com',
  Adorama: 'adorama.com',
  "Best Buy": 'bestbuy.com',
};

test('the catalogue holds the deals it says it holds', () => {
  assert.equal(deals.length, meta.count, 'the count line matches the deals');
  assert.match(meta.checkedOn, /^\d{4}-\d{2}-\d{2}$/, 'the sheet is dated');
  assert.match(meta.window, /^\d{2}:\d{2}-\d{2}:\d{2} UTC$/, 'the reading window is a UTC span');
  assert.ok(deals.length >= 50, `only ${deals.length} deals: the sheet is meant to be many deals, not a sample`);
});

test('every deal names a product, a store, a link and a shelf', () => {
  for (const deal of deals) {
    assert.ok(deal.product && deal.product.length > 8, `${deal.id}: product name`);
    assert.ok(deal.store in STORE_HOSTS, `${deal.id}: known store, got ${deal.store}`);
    assert.ok(deal.category && deal.category.length > 2, `${deal.id}: category`);
    assert.match(deal.url, /^https:\/\//, `${deal.id}: store link is https`);
    assert.ok(deal.url.includes(STORE_HOSTS[deal.store]), `${deal.id}: link points at ${deal.store}`);
    assert.ok(deal.brand && deal.brand.length > 1, `${deal.id}: brand`);
  }
});

test('prices add up: sale under usual, and the discount is the two prices', () => {
  for (const deal of deals) {
    assert.ok(deal.sale > 0, `${deal.id}: sale price above zero`);
    assert.ok(deal.list > deal.sale, `${deal.id}: usual price is above the sale price`);
    const cut = Math.round((1 - deal.sale / deal.list) * 100);
    assert.equal(deal.discount, cut, `${deal.id}: ${deal.discount}% claimed, ${cut}% from the prices`);
    assert.ok(deal.discount >= 8 && deal.discount <= 90, `${deal.id}: cut of ${deal.discount}% is plausible`);
  }
});

test('every deal carries the reading that backs its price', () => {
  for (const deal of deals) {
    assert.ok(Array.isArray(deal.checks) && deal.checks.length >= 1, `${deal.id}: at least one price check`);
    for (const check of deal.checks) {
      assert.match(check.at, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/, `${deal.id}: check time is an ISO UTC stamp`);
      assert.ok(check.price > 0, `${deal.id}: check price`);
      assert.ok(['product', 'listing'].includes(check.where), `${deal.id}: check names where it was read`);
      assert.match(check.url, /^https:\/\//, `${deal.id}: check names its source page`);
    }
    const latest = [...deal.checks].map((check) => check.at).sort().pop();
    assert.equal(deal.checkedAt, latest, `${deal.id}: the shown check time is the latest reading`);
    assert.equal(deal.verified, deal.checks.some((check) => check.where === 'product'), `${deal.id}: verified flag matches its readings`);
  }
});

test('no two deals share an id or a store link', () => {
  const ids = new Set();
  const urls = new Set();
  for (const deal of deals) {
    assert.ok(!ids.has(deal.id), `duplicate id ${deal.id}`);
    ids.add(deal.id);
    const bare = deal.url.split('?')[0];
    assert.ok(!urls.has(bare), `duplicate store link ${bare}`);
    urls.add(bare);
  }
});

test('the sheet spans several shelves and stores', () => {
  assert.ok(new Set(deals.map((deal) => deal.category)).size >= 8, 'at least eight shelves');
  assert.ok(new Set(deals.map((deal) => deal.store)).size >= 3, 'at least three stores');
  for (const store of new Set(deals.map((deal) => deal.store))) {
    const count = deals.filter((deal) => deal.store === store).length;
    assert.ok(count >= 1, `${store} holds a deal`);
  }
});

test('every file index.html names exists inside app/', () => {
  const html = readFileSync(join(appDir, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((href) => !href.startsWith('#'));
  assert.ok(refs.length >= 2, 'the page names its stylesheets and its module');
  for (const ref of refs) {
    assert.ok(!/^[a-z]+:/i.test(ref) && !ref.startsWith('//'), `no network reference: ${ref}`);
    assert.ok(existsSync(join(appDir, ref)), `app/${ref} exists`);
  }
});

test('every module import resolves to a file under app/', () => {
  const seen = new Set();
  const queue = ['js/main.js'];
  while (queue.length > 0) {
    const rel = queue.shift();
    if (seen.has(rel)) continue;
    seen.add(rel);
    const source = readFileSync(join(appDir, rel), 'utf8');
    for (const match of source.matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)) {
      const spec = match[1];
      assert.ok(spec.startsWith('.'), `${rel}: ${spec} is a relative import`);
      const target = resolve(dirname(join(appDir, rel)), spec);
      assert.ok(existsSync(target), `${rel} imports ${spec}, which exists`);
      const relTarget = target.slice(appDir.length + 1);
      if (relTarget.endsWith('.js')) queue.push(relTarget);
    }
  }
  assert.ok(seen.size >= 8, `walked ${seen.size} modules`);
});
