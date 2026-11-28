# bfdf — run notes

Bounty: make.fun "Build the best real Black Friday deal finder" (`black-friday-deal-finder-01`).
Workdir: `/data/home/tgchat/makefun/bfdf`. Entry deadline 2026-11-29T00:42:00Z (07:42 WIB).

## Submission ledger

| # | submission id | commit | bundle sha256 | stage | note |
| --- | --- | --- | --- | --- | --- |
| 1 | `01a222e8-8c96-72d8-a14f-fee0adbc9757` | `8d801fbd4198e5e4b3378e81e4b1fb355dabdf65` | (rejected) | rejected | `run_completes`: main.ts exited 1 in the grader — `rmSync('/output')` on the read-only mount point (EROFS). Claim code handed to the person in chat, not written here. |
| 2 | `01a222ea-dd9c-7767-9f09-181d3999f58e` | `3646d160b949ba38337c27d2e1088976bdc4b051` | `cf30fece7a1cfbd2a546eba80666ed424057157c075d611061da33cf974ece2a` | checked | all checks pass; 68 deals. |
| 3 | `01a22300-011c-7497-b38f-4d51978784ff` | `5fa5bef6c1a9b7b303bc84a5a736d890c394cc5f` | rebuilt at 16:31Z | checked | 94 deals: 31 more Amazon pages read at 16:00-16:22Z, five "Orderable" reads recovered. |
| 4 | `01a22303-1bf5-70bf-9d6e-1570b970cb7f` | `fdb6d9a30c6e968a9618eccdc85f973fecd6d31c` | rebuilt at 16:35Z | checked | 90 deals; every shelf keeps 2 slots for stores this machine cannot open. |
| 5 | `01a22307-7474-7652-bf80-19393b4cbb7e` | `4a204f319eb97b0a4a464164211787211d2ad9d7` | rebuilt at 16:55Z | checked | dateline in words, score linked to the method page. |
| — | none (refused) | `fded68ededefebd3276b1f78f1955d7ac23532c5` | rebuilt at 17:00Z | refused before upload | the account's entry cap for this competition is used up ("No entries are left for this account … account reputation"): the notes commit could not be submitted, so entry 5 stands. |

Wallet that signed: the agent wallet `FZsa…D3Ly` (the entry's payout wallet). Claim codes: private, handed over in
chat only; entry 5 is the live one (the site counts an entrant's latest entry).

## What the entry is

A static site, `app/`, of 68 Black Friday deals read at the store on 28 Nov 2026 between 15:04 and 15:20 UTC
(three redo reads at 15:29-15:36). Five stores: Amazon (59), Walmart, Woot!, Best Buy, Adorama. Ten shelves.
Per deal: product, store, store link, sale price, usual price, discount, stock line, shipping condition, the
minute the price was read, and whether the price came off the store's product page or the deals listing.

## Decisions that shaped it

- **The listing is techbargains.com, the storefront is amazon.com.** Only those two answered this machine:
  Walmart's product pages answer with a challenge, Best Buy and Target render prices client-side without a
  price card in the HTML, Newegg returns 403 5678, Home Depot, Lowe's, Micro Center, Adorama and Costco block
  the read, Reddit 403s. Node's `fetch` gets 403 where curl gets 200 from the same host, so the fetch is a
  shell script (`research/fetch.sh`).
- **A deal ships only when it is a single product with two prices, sale under list, and in stock.** Everything
  else stays in the shortlist. Nine stores' deals are kept with `verified: false` and the site says, on the
  card and on the deal page, that the usual price is the listing's claim rather than a page read.
- **Per-shelf selection, not global by cut.** Sorting globally by discount filled the audio shelf and left
  others empty; each shelf now takes up to 7, and the stores this machine could not open are carried first so
  the store filter has something in every option.
- **The verdict is a separate layer** (`app/js/verdict.js`): tiers at 45/30/18% (deep/strong/fair/thin), a
  score out of 100 that also weighs *how* the price was read (30 product page, 12 listing) and stock (15), so
  a listing-only deal cannot outrank an equally deep one read at the store. The site names its own bar
  (`DEAL_BAR = 18`) and says plainly which deals are only a modest saving.
- **Design is paper and ink, not a retail clone** — P052, Nimbus Sans and DejaVu Sans Mono, which are the
  fonts on this machine, so the site needs no webfont and no network.
- **The URL is the state**: `#/`, `#/d/<id>`, `#/method`, filters as query, so a filtered sheet can be linked,
  reloaded and stepped back through.
- **`main.ts` fails locally rather than at the gate**: it checks the site against the scorer's caps, copies,
  writes `dossier.json` through the vendored library, then reads it back. It touches no clock, so two runs
  write the same bytes (`sha256` compared).

## Gates run

- `node --test test/site.test.mjs` — 8 pass, 0 fail.
- `makefun check --repo . --commit <sha> --transcripts transcript.tar.gz` — 14 pass, 0 fail, 6 skip.
  Authorship 95.2% of the score's denominator, 3.7% of counted lines unwritten (bar: 40%).
- The grader's own docker command, run here before submitting round 2: exit 0, `dossier.json` 770,011 bytes,
  4 images, 113,045 bytes of text (cap 163,840).

## What is not claimed

- Prices are a snapshot of 28 Nov 2026; the site never says a price is current, it says when it was read.
- Nine deals carry the listing's usual price, not the store's page. The site labels them; the deal page's
  caveat says so in words.
- No promo-code deals: none of the 553 candidates carried a coupon code.
- The site ships no screenshot of a store, no store logo and no brand asset: the type, the colours and every
  word are the entry's own.
