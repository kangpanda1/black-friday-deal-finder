#!/usr/bin/env python3
"""Write the site's catalogue module from the joined deal list.

The site imports this file with import(), so it is not part of its first load; the
module holds nothing but data (a comment line, a CATALOGUE object and the DEALS
array), and every price in it is one the research log read at the store or in the
deals listing, with the time it was read.
"""

import json
import os
import re


def stock_label(note):
    """Amazon's availability line, cut to the part a reader needs (the rest is inline JSON)."""
    note = (note or "").split("{")[0].strip().rstrip(".").strip()
    if not note:
        return ""
    left = re.search(r"only (\d+) left", note, re.I)
    if left:
        return f"Only {left.group(1)} left"
    if re.search(r"in stock", note, re.I):
        return "In stock"
    note = re.sub(r"\s+-\s+", " – ", note.replace("FREE delivery", "delivery"))
    return note[:44]

HERE = os.path.dirname(os.path.abspath(__file__))
os.makedirs(os.path.join(HERE, "..", "app", "data"), exist_ok=True)
DEALS_JS = os.path.join(HERE, "..", "app", "data", "deals.js")

deals = json.load(open(os.path.join(HERE, "deals-final.json")))

rows = []
for deal in deals:
    checks = [
        {"at": check["at"], "price": check["price"], "where": "product" if "product page" in check["where"] else "listing", "url": check["url"]}
        for check in deal["checks"]
    ]
    rows.append(
        {
            "id": deal["id"],
            "product": deal["product"],
            "store": deal["store"],
            "category": deal["category"],
            "url": deal["storeUrl"],
            "sale": deal["salePrice"],
            "list": deal["listPrice"],
            "discount": round(deal["cut"] * 100),
            "checkedAt": max(c["at"] for c in checks),
            "verified": deal["verifiedAtStore"],
            "brand": deal["brand"],
            "condition": deal.get("condition") or "",
            "listLabel": deal.get("listLabel") or "listing",
            "storeDeclared": bool(deal.get("storeDeclared")),
            "stock": stock_label(deal["stockNote"]),
            "listFrom": deal["listSource"],
            "checks": checks,
        }
    )

rows.sort(key=lambda r: -r["discount"])
times = sorted(r["checkedAt"] for r in rows)
rows_min = times[0][11:16]
rows_max = times[-1][11:16]
body = ",\n  ".join(json.dumps(row, ensure_ascii=False) for row in rows)

header = (
    "// The catalogue: Black Friday deals read at the store or in a deals listing that names\n"
    "// the store, each with the price that was read, the list price it is cut from and the\n"
    "// time of the reading. Loaded by js/main.js with import() after the page shell paints.\n"
    "export const CATALOGUE = {\n"
    f"  checkedOn: '2026-11-28',\n"
    f"  window: '{rows_min}-{rows_max} UTC',\n"
    f"  count: {len(rows)},\n"
    "};\n\n"
    "export const DEALS = [\n  "
)
open(DEALS_JS, "w", encoding="utf-8").write(header + body + ",\n];\n")
print(f"{len(rows)} deals -> {DEALS_JS} ({os.path.getsize(DEALS_JS)} bytes)")
