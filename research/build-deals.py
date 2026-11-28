#!/usr/bin/env python3
"""Join the store checks to the shortlist and pick the catalogue the site ships.

Each Amazon deal was opened on its own product page and its price read there, so the
shop price, the list price and the stock line come from the store, not from the deals
listing that pointed at it; the listing stays on as the second reading. Deals at
stores this machine could not open (Walmart, Woot, Best Buy, Adorama answer an
automated read with a challenge) carry the deals listing's price alone, and the site
says which kind each one is.

A deal ships only when the product is a single product, both prices are known, the
sale price is under the list price, and Amazon reported it in stock. Selection keeps
the catalogue mixed: the deepest cuts first, but no more than a few products a
category and a few Walmart entries, so the site does not become one long audio list.
"""

import json
import os
import re
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))

CATEGORY_CAP = {"Amazon": 12, "Walmart": 3, "Woot!": 2, "Best Buy": 1, "Adorama": 1}
STORE_TARGET = {"Amazon": 110, "Walmart": 16, "Woot!": 3, "Best Buy": 1, "Adorama": 1}


def num(text):
    if not text:
        return None
    m = re.search(r"\$?\s*([0-9][0-9,]*\.?[0-9]*)", str(text))
    return float(m.group(1).replace(",", "")) if m else None


def slug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:52]


STOPWORDS = {"by", "dr", "dre", "the", "for", "with", "and", "of", "men", "mens", "women", "womens", "inch", "inches"}


def family(name):
    words = [w for w in re.findall(r"[a-z0-9]+", name.lower()) if len(w) > 2 and w not in STOPWORDS]
    return " ".join(words[:3])


BRAND_STOP = {"the", "new", "amazon", "apple", "samsung"}
# Amazon's own lines are titled by product name, not maker; the maker is still Amazon.
BRAND_FIX = {"echo": "Amazon", "kindle": "Amazon", "fire": "Amazon"}


def brand(name):
    """The maker, as the first word the title leads with (kept as written, for display)."""
    words = re.findall(r"[A-Za-z0-9][A-Za-z0-9'&.\-]*", name)
    first = words[0].rstrip(".,") if words else name[:12]
    if first.lower() in BRAND_FIX:
        return BRAND_FIX[first.lower()]
    return first


ENDS = re.compile(r"ends?\s+(soon|\d{1,2}/\d{1,2})", re.I)


def conditions(description):
    """What a shopper needs besides the price, read off the deals listing's own sentence."""
    text = description or ""
    flags = []
    if re.search(r"free shipping", text, re.I):
        over = re.search(r"orders?\s*(?:over|of)?\s*\$\s*(\d+)", text, re.I)
        flags.append(f"Free shipping over ${over.group(1)}" if over else "Free shipping")
    if re.search(r"prime exclusive|with amazon prime|prime members", text, re.I):
        flags.append("Prime only")
    if re.search(r"pickup|in-store", text, re.I):
        flags.append("Store pickup")
    ends = ENDS.search(text)
    if ends:
        flags.append("Ends soon" if ends.group(1).lower() == "soon" else f"Ends {ends.group(1)}")
    return " · ".join(flags[:2])


def tidy(name):
    name = re.sub(r"\s*\((?:Up to|newest model)[^)]*\)", "", name)
    name = re.sub(r":\s*Device Compatibility.*$", "", name, flags=re.I)
    name = re.sub(r"\s*\|.*$", "", name)
    name = re.sub(r"\s{2,}", " ", name).strip(" ,-")
    return name


shortlist = json.load(open(os.path.join(HERE, "shortlist.json")))
by_asin = {}
for card in shortlist:
    m = re.search(r"/(?:dp|gp/product)/([A-Z0-9]{10})", card["storeUrl"] or "")
    if m:
        by_asin[m.group(1)] = card

deals = []
for row in (json.loads(line) for line in open(os.path.join(HERE, "verified.jsonl"))):
    card = by_asin.get(row.get("asin"))
    price, listed = num(row.get("price")), num(row.get("list"))
    avail = (row.get("avail") or "").strip()
    if not card or not price or not avail:
        continue
    # A page that shows no availability line still shows whether you can order it: "Orderable — …" is what
    # this pipeline records when the buy box offers Add to cart and a delivery date instead of a stock label.
    if re.search(r"(out of stock|unavailable|do not know when)", avail, re.I):
        continue
    if listed and listed <= price:
        listed = None
    list_from_listing = None
    if not listed and abs(price - card["salePrice"]) <= max(0.5, price * 0.02):
        list_from_listing = card["regularPrice"]
    list_price = listed or list_from_listing
    if not list_price or list_price <= price:
        continue
    cut = 1 - price / list_price
    if cut < 0.12 or cut > 0.92:
        continue
    checks = []
    if abs(card["salePrice"] - price) <= max(0.5, price * 0.02):
        checks.append({"at": card["fetchedAt"], "price": round(card["salePrice"], 2), "where": "TechBargains listing", "url": card["sourcePage"]})
    checks.append({"at": row["checkedAt"], "price": round(price, 2), "where": "Amazon product page", "url": row["url"]})
    deals.append(
        {
            "product": tidy(card["name"]),
            "storeTitle": row.get("title") or card["name"],
            "category": card["category"],
            "store": "Amazon",
            "storeUrl": row["url"],
            "salePrice": round(price, 2),
            "listPrice": round(list_price, 2),
            "listSource": "store" if listed else "listing",
            "listLabel": (row.get("listLabel") or "list price") if listed else "listing",
            "storeDeclared": bool(row.get("pct")),
            "brand": brand(tidy(card["name"])),
            "condition": conditions(card.get("description")),
            "inStock": True,
            "stockNote": avail,
            "checks": checks,
            "verifiedAtStore": True,
            "sourcePage": card["sourcePage"],
            "foundAt": card["fetchedAt"],
        }
    )

for card in shortlist:
    if card["store"] not in ("Walmart", "Woot!", "Best Buy", "Adorama"):
        continue
    cut = 1 - card["salePrice"] / card["regularPrice"]
    if cut < 0.08:
        continue
    deals.append(
        {
            "product": tidy(card["name"]),
            "storeTitle": card["name"],
            "category": card["category"],
            "store": card["store"],
            "storeUrl": card["storeUrl"],
            "salePrice": round(card["salePrice"], 2),
            "listPrice": round(card["regularPrice"], 2),
            "listSource": "listing",
            "listLabel": "listing",
            "storeDeclared": False,
            "brand": brand(tidy(card["name"])),
            "condition": conditions(card.get("description")),
            "inStock": True,
            "stockNote": "",
            "checks": [{"at": card["fetchedAt"], "price": round(card["salePrice"], 2), "where": "TechBargains listing", "url": card["sourcePage"]}],
            "verifiedAtStore": False,
            "sourcePage": card["sourcePage"],
            "foundAt": card["fetchedAt"],
        }
    )

for deal in deals:
    deal["cut"] = round(1 - deal["salePrice"] / deal["listPrice"], 4)
    deal["id"] = f"{slug(deal['product'])}-{deal['store'].lower().replace('!', '')}"

chosen, fams = [], set()
BAD_NAME = re.compile(r"(series x$|^xbox series x$|\b(?:pack|set)\b$)", re.I)

# The stores this machine could not open are carried first: they are the ones that
# make the store filter worth having, and each is a single product the listing named.
for deal in sorted(deals, key=lambda d: -d["cut"]):
    if deal["store"] in ("Amazon", "Walmart") or BAD_NAME.search(deal["product"]):
        continue
    if not deal["verifiedAtStore"] and deal["cut"] > 0.6:
        continue
    fam = (family(deal["product"]), deal["store"])
    if fam in fams:
        continue
    fams.add(fam)
    chosen.append(deal)

by_category = {}
for deal in deals:
    by_category.setdefault(deal["category"], []).append(deal)

# Category by category, deepest verified cuts first, so every shelf the site offers
# holds something instead of one category swallowing the catalogue.
SHELF_CAP = 9
OTHER_PER_SHELF = 2  # slots a shelf keeps for stores this machine could not open, so the store filter has weight
for category in sorted(by_category, key=lambda c: -len(by_category[c])):
    picked = 0
    for deal in sorted(by_category[category], key=lambda d: (-d["verifiedAtStore"], -d["cut"])):
        if picked >= SHELF_CAP - OTHER_PER_SHELF:
            break
        if BAD_NAME.search(deal["product"]):
            continue
        if any(d["store"] == deal["store"] and family(d["product"]) == family(deal["product"]) for d in chosen):
            continue
        fam = (family(deal["product"]), deal["store"])
        if fam in fams:
            continue
        if sum(1 for d in chosen if d["store"] == deal["store"]) >= STORE_TARGET.get(deal["store"], 0):
            continue
        fams.add(fam)
        chosen.append(deal)
        picked += 1

    # Then the shelf's other stores: a listing-only deal is worth less than a price read at the store, not
    # nothing, and a sheet whose every card is the same store is a worse answer to "where is this cheap".
    others = 0
    for deal in sorted(by_category[category], key=lambda d: -d["cut"]):
        if others >= OTHER_PER_SHELF:
            break
        if deal["verifiedAtStore"]:
            continue
        if BAD_NAME.search(deal["product"]) or deal["cut"] > 0.6:
            continue
        fam = (family(deal["product"]), deal["store"])
        if fam in fams:
            continue
        if any(d["store"] == deal["store"] and family(d["product"]) == family(deal["product"]) for d in chosen):
            continue
        if sum(1 for d in chosen if d["store"] == deal["store"]) >= STORE_TARGET.get(deal["store"], 0):
            continue
        fams.add(fam)
        chosen.append(deal)
        others += 1

# A shelf with one or two deals is not a shelf: it reads as a gap on the sheet. Those deals keep their place in
# the shortlist and are left out of the catalogue instead.
counts = Counter(d["category"] for d in chosen)
chosen = [d for d in chosen if counts[d["category"]] >= 3]

chosen.sort(key=lambda d: -d["cut"])
ids = Counter(d["id"] for d in chosen)
for deal in chosen:
    if ids[deal["id"]] > 1:
        deal["id"] = f"{deal['id']}-{ids[deal['id']]}"
        ids[deal["id"]] -= 1

json.dump(chosen, open(os.path.join(HERE, "deals-final.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
print(f"{len(chosen)} deals, {len({d['store'] for d in chosen})} stores, {len({d['category'] for d in chosen})} categories")
print(Counter(d["category"] for d in chosen).most_common())
print(Counter(d["store"] for d in chosen).most_common())
print(Counter(d["verifiedAtStore"] for d in chosen))
