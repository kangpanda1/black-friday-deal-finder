# How the deals were found

The site's catalogue is not hand-typed: it is the end of a small pipeline that ran on 28 November 2026 between
15:04 and 15:36 UTC. This folder keeps the scripts and the method, not the raw downloads (the store and listing
pages are third-party HTML, large, and not ours to republish).

## The steps

1. `fetch.sh <url>…` — curl with a desktop user agent, one file per page, each with a `.fetched` stamp holding the
   UTC time it was read. Non-200 responses are deleted rather than parsed. (Node's `fetch` gets a 403 from the same
   hosts where curl gets a 200, so the fetch stays in the shell.)
2. `parse-tb.py` — reads the deals listing's cards (each one carries an embedded JSON offer: product, price,
   original price, merchant, outbound product URL) into `deals-candidates.json`, deriving the usual price from
   "off the $Y regular price" and "Save $X off" as well.
3. `curate.py` — drops sale-wide blurbs ("up to", "coupon", "free with"), subscriptions and gift cards, dedupes
   products, assigns a shelf from the product's own words, and writes `shortlist.json`.
4. Amazon product pages were then opened in a real browser, one by one, and the buy-box price, the struck-through
   or "typical" price, the savings badge and the availability line were read off the page and appended to
   `verified.jsonl` with the time of the reading. Where the first pass missed a price (a different page layout),
   the price block's text was re-read (`redo.jsonl`) and the sale price recovered from it.
5. `build-deals.py` — joins the two, keeps a deal only when it is a single product, both prices are known, the sale
   price is under the usual price and the store reported it in stock; spreads the catalogue across shelves and
   stores rather than letting one shelf fill it; adds the brand and the listing's shipping condition.
6. `emit-deals.py` — writes `app/data/deals.js`, the module the site loads.

## What the site keeps of it

Every deal in `app/data/deals.js` carries its `checks`: the price read, where it was read (`product` page or
`listing`), the source URL, and an ISO UTC stamp for the reading. Those stamps are what the cards and the deal
pages show, and they are the whole provenance claim: no price on the site exists without one.
