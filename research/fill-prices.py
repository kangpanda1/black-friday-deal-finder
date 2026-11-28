#!/usr/bin/env python3
"""Fill sale price, usual price and discount into rows whose page layout the selectors missed.

Amazon shows the same numbers in the buy box's own text: "$219.99 with 21 percent savings | -21% | ... |
Typical price: $279.99" (or "List Price: $1,099.00"). When the price selectors come back empty, this reads
that text instead, and only where the number is actually there. Rows with no price in the text stay empty:
the deal is not shipped on a guess.
"""

import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
ROWS = os.path.join(HERE, "verified.jsonl")

MONEY = re.compile(r"\$([0-9][0-9,]*\.?[0-9]*)")
LIST = re.compile(r"(List Price|Typical price|Was)\s*:?\s*\$([0-9][0-9,]*\.?[0-9]*)", re.I)
PCT = re.compile(r"-(\d{1,2})%")


def money(value):
    """A price out of "$1,099.00", 1099.0 or None; a number already there is kept as it is."""
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return float(value)
    text = str(value).replace("$", "").replace(",", "").strip()
    try:
        return float(text)
    except ValueError:
        return None


def main():
    rows, seen = [], {}
    with open(ROWS) as fh:
        for line in fh:
            line = line.strip()
            if not line:
                continue
            row = json.loads(line)
            for field in ("price", "list", "pct"):
                if field in row:
                    row[field] = money(row[field])
            block = " ".join((row.get("priceBlock") or "").split())
            if not row.get("price") and block:
                first = MONEY.search(block)
                if first:
                    row["price"] = float(first.group(1).replace(",", ""))
            if not row.get("list") and block:
                found = LIST.search(block)
                if found:
                    row["list"] = money(found.group(2))
                    row["listLabel"] = found.group(1)
            if row.get("price") is None or row.get("list") is None:
                row.pop("price", None)
                row.pop("list", None)
            if row.get("price") and row.get("list") and row["list"] > 0:
                row["pct"] = round(1 - row["price"] / row["list"], 4)
            elif block:
                found = PCT.search(block)
                if found:
                    row["pct"] = int(found.group(1)) / 100
            seen[row["asin"]] = row  # the last read of an ASIN wins
            rows.append(row)

    keep = []
    for row in rows:
        if seen.get(row["asin"]) is row:
            keep.append(row)
    with open(ROWS, "w") as fh:
        for row in keep:
            fh.write(json.dumps(row) + "\n")
    priced = sum(1 for row in keep if row.get("price") and row.get("list"))
    print(f"{len(keep)} rows, {priced} with both prices -> {ROWS}")


if __name__ == "__main__":
    main()
