#!/usr/bin/env python3
"""Parse the saved TechBargains pages into one candidate deal list with provenance.

Each card carries a JSON `:offer` attribute: the deal's name, its merchant (the store)
and an affiliate hop whose `url=` parameter is the store's own product page. The card
text names the sale price and, usually, the regular price it is cut from -- either as
"off the $Y regular price" or as "Save $X off", from which the regular price is the
sale price plus the stated saving. Everything keeps the page and fetch time it came
from, so each price can be traced back to what the page showed when it was read.
"""

import glob
import html
import json
import os
import re
from urllib.parse import unquote

HERE = os.path.dirname(os.path.abspath(__file__))
MONEY = re.compile(r"\$([0-9][0-9,]*\.?[0-9]*)")


def money(text):
    m = MONEY.search(text or "")
    return float(m.group(1).replace(",", "")) if m else None


def strip_tags(text):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", text or ""))).strip()


def store_url(href):
    m = re.search(r"[?&]url=([^&]+)", href or "")
    return unquote(m.group(1)) if m else None


def canonical(path):
    body = open(path, encoding="utf-8", errors="ignore").read()
    m = re.search(r'<link rel="canonical" href="([^"]+)"', body)
    return m.group(1) if m else None


def prices(name, desc):
    """Sale price from the card's name, and the regular price it is cut from."""
    sale = money(name) if "$" in name else money(desc)
    if sale is None:
        return None, None, None
    for pattern in (r"off (?:the )?\$([0-9][0-9,]*\.?[0-9]*)", r"was \$([0-9][0-9,]*\.?[0-9]*)", r"reg(?:ular)?\.? \$([0-9][0-9,]*\.?[0-9]*)"):
        m = re.search(pattern, desc, re.I)
        if m:
            return sale, float(m.group(1).replace(",", "")), "stated"
    m = re.search(r"save \$([0-9][0-9,]*\.?[0-9]*)", desc, re.I)
    if m:
        saving = float(m.group(1).replace(",", ""))
        return sale, round(sale + saving, 2), "derived"
    return sale, None, None


pages = []
for path in sorted(glob.glob(os.path.join(HERE, "pages", "*.html"))):
    pages.append((path, canonical(path), open(path + ".fetched").read().strip()))

deals = {}
for path, page_url, fetched in pages:
    body = open(path, encoding="utf-8", errors="ignore").read()
    for raw in re.findall(r':offer="([^"]*)"', body):
        try:
            offer = json.loads(html.unescape(raw))
        except json.JSONDecodeError:
            continue
        key = str(offer.get("id"))
        if key in deals:
            continue
        desc = strip_tags(offer.get("description_tracked"))
        name = strip_tags(offer.get("name"))
        sale, regular, how = prices(name, desc)
        posted = None
        m = re.search(r'id="%s"[\s\S]{0,600}?<time>([^<]*)</time>' % re.escape(key), body)
        if m:
            posted = m.group(1).strip()
        deals[key] = {
            "tbId": offer.get("id"),
            "name": name,
            "description": desc,
            "salePrice": sale,
            "regularPrice": regular,
            "regularFrom": how,
            "store": (offer.get("merchant") or {}).get("name"),
            "storeSlug": (offer.get("merchant") or {}).get("slug"),
            "storeUrl": store_url(offer.get("outbound_url")),
            "posted": posted,
            "sourcePage": page_url,
            "fetchedAt": fetched,
        }

out = os.path.join(HERE, "deals-candidates.json")
with open(out, "w", encoding="utf-8") as fh:
    json.dump(list(deals.values()), fh, indent=1, ensure_ascii=False)

usable = [
    d
    for d in deals.values()
    if d["store"] and d["storeUrl"] and d["salePrice"] and d["regularPrice"] and d["regularPrice"] > d["salePrice"]
]
print(f"{len(deals)} distinct cards, {len(usable)} with store + link + both prices -> {out}")
counts = {}
for d in usable:
    counts[d["store"]] = counts.get(d["store"], 0) + 1
print(counts)
