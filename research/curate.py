#!/usr/bin/env python3
"""Turn the parsed cards into a shortlist of single-product deals worth checking.

Rules, all of them mechanical:
  * the card must name one product (no "up to", no sale-wide collections, no
    coupons, no subscriptions), carry a store, a store link and both prices;
  * a regular price derived from "Save $X" is only trusted up to a 70% cut (a
    deeper one usually means the card was a bundle or a sale-wide blurb);
  * the same product is kept once (Amazon or Walmart duplicates from two pages);
  * a category is read off the product's own words, never the page it was on.
The output keeps every provenance field the card had.
"""

import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))

SALE_WIDE = re.compile(
    r"^(up to|save |free |as low as|coupon|get |\d+% off|membership|best |top |today)",
    re.I,
)
NOT_A_PRODUCT = re.compile(
    r"(vpn|antivirus|norton|subscription|gift card|membership|internet:|tax filing|software \||"
    r"series of|sale:|deals:|starting at|\| high performance|\bcollection\b)",
    re.I,
)

CATEGORY_WORDS = [
    ("Cameras", r"(camera|lens|drone|gimbal|webcam|dash ?cam|endoscope|tripod|action cam)"),
    ("Audio", r"(headphone|earbud|speaker|soundbar|subwoofer|microphone|\bmic\b|turntable|amplifier|\bamp\b|airpods|headset|audio)"),
    ("Kitchen", r"(food storage|food container|air fryer|coffee|espresso|kettle|toaster|blender|microwave|\boven\b|grill|griddle|cookware|\bpan\b|knife|instant pot|moccamaster|keurig|refrigerator|freezer|dishwasher|pizza)"),
    ("Clothing & Shoes", r"(shoe|sneaker|boot|jacket|coat|shirt|pants|jeans|hoodie|sock|underwear|boxer|dress|glove|hat\b|scarf|sweater|shorts|leggings|overall|stocking)"),
    ("Beauty & Health", r"(toothbrush|toothpaste|skincare|serum|cream|lotion|perfume|cologne|fragrance|razor|\bhair\b|makeup|shampoo|vitamin|supplement|medicine|allergy|face mask|theraface|jelly|oral-b)"),
    ("Fitness & Outdoors", r"(fitness|treadmill|dumbbell|weight|yoga|\bbike\b|tent|sleeping bag|backpack|luggage|suitcase|cooler|wagon|bottle)"),
    ("TV & Home Theater", r"(\btv\b|television|projector|streaming stick|roku|fire tv|home theater)"),
    ("Gaming", r"(gaming|console|playstation|xbox|nintendo|game controller|video game|quest|arcade|game stick|\bgame\b)"),
    ("Toys & Games", r"(\btoy\b|figure|plush|lego|funko|board game|puzzle|doll|play set)"),
    ("Pets", r"(cat tree|\bcat\b|\bdog\b|puppy|\bpet\b|aquarium|litter|chew)"),
    ("Phones & Wearables", r"(smartphone|iphone|galaxy s|pixel\b|smartwatch|\bwatch\b|power bank|charger|phone case)"),
    ("Computers", r"(airtag|laptop|notebook|macbook|desktop|\bpc\b|imac|mini pc|monitor|keyboard|\bmouse\b|dock|\bssd\b|hard drive|\bram\b|processor|\bcpu\b|graphics card|\bnas\b|usb|router|switch\b|tablet|ipad|pencil|microsd|flash drive)"),
    ("Home", r"(sewing|service cart|utility cart|power rack|cable crossover|storage rack|smart plug|digital picture frame|flashlight|towel warmer|vacuum|mattress|\bbed\b|sofa|chair|desk|shelf|shelving|cabinet|dresser|table|mirror|lamp|\blights?\b|lighting|heater|air purifier|humidifier|storage box|organizer|curtain|\brug\b|garage|drill|\btool\b|patio|garden|mower|hose|space heater)"),
]


def category_of(name):
    for label, pattern in CATEGORY_WORDS:
        if re.search(pattern, name, re.I):
            return label
    return "Other"


def clean_name(name):
    name = re.sub(r"\s*\|.*$", "", name)
    name = re.sub(r"\s*\$[0-9][0-9,]*\.?[0-9]*\s*$", "", name)
    name = re.sub(r"\s+for\s*$", "", name, flags=re.I)
    return re.sub(r"\s+", " ", name).strip(" ,-")


def main():
    cards = json.load(open(os.path.join(HERE, "deals-candidates.json")))
    seen = {}
    shortlist = []
    for card in cards:
        name = clean_name(card["name"] or "")
        if not name or not card["store"] or not card["storeUrl"]:
            continue
        if SALE_WIDE.search(name) or NOT_A_PRODUCT.search(name):
            continue
        if not (card["salePrice"] and card["regularPrice"] and card["regularPrice"] > card["salePrice"]):
            continue
        cut = 1 - card["salePrice"] / card["regularPrice"]
        if card["regularFrom"] == "derived" and cut > 0.7:
            continue
        if cut > 0.9:
            continue
        key = re.sub(r"[^a-z0-9]", "", name.lower())[:60]
        if key in seen:
            continue
        seen[key] = True
        entry = dict(card)
        entry["name"] = name
        entry["category"] = category_of(name)
        entry["cut"] = round(cut, 4)
        shortlist.append(entry)

    shortlist.sort(key=lambda d: (d["category"], -d["cut"]))
    out = os.path.join(HERE, "shortlist.json")
    json.dump(shortlist, open(out, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    by_cat = {}
    for d in shortlist:
        by_cat[d["category"]] = by_cat.get(d["category"], 0) + 1
    print(f"{len(shortlist)} products -> {out}")
    print(by_cat)
    print({s: sum(1 for d in shortlist if d["store"] == s) for s in {d["store"] for d in shortlist}})


if __name__ == "__main__":
    main()
