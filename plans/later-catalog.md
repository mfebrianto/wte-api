# wte — Own Restaurant Catalog (later version)

*Moved out of [0.0.2.md](0.0.2.md) on 2026-12-13. Builds on [step0.md](step0.md).*

## Why it's on hold
* **Every result must show Google's rating**, and Google's terms don't allow storing it. Section 15.3 of the Service Specific Terms only allows caching latitude/longitude for 30 days, and `place_id` may be stored. Everything else (ratings, names, hours, reviews) has to be fetched live.
* So a list with Google ratings always costs one live Google Text Search (~3.5¢), and a catalog can't replace that search.

## When it becomes useful
* **Offline mode** (Pro): browse a city's food places without a connection.
* **Places Google misses**, or a wider "browse everything nearby" mode.
* **Extra detail:** Website and social page links per place.
* **A free "nearest first" browse mode**, if a list without Google ratings ever becomes acceptable.
* **Positioning:** Every place, not just partners (see step0.md section 6, Positioning vs. DoorDash).

## Source: Overture Maps Places
[Overture Maps Places](https://docs.overturemaps.org/guides/places/): ~90M places, mostly from Meta, Microsoft and Foursquare, under CDLA Permissive 2.0 / Apache 2.0. It can be downloaded, stored and searched freely, and is released monthly. It has names, locations, categories, addresses, websites, social links and a confidence score, but **no ratings or opening hours**. Overture itself warns of "duplicates, a high junk rate, and low property completeness".

## Building it (monthly)
1. **Extract:** Query the latest Overture release (Parquet on S3, `s3://overturemaps-us-west-2/release/<release>/theme=places/type=place/*`) with DuckDB for the city's bounding box (Greater Sydney approx. lng 150.50–151.35, lat −34.15 to −33.45).
2. **Filter:** Food and drink categories only (exact list from Overture's taxonomy: `taxonomy.primary`, `taxonomy.alternates`, `basic_category`). Drop places below a confidence threshold.
3. **Deduplicate:** Merge records with the same normalized name within ~30 m, keeping the higher-confidence one.
4. **Write:** One gzipped JSON file per city to an S3 bucket (`catalog/sydney/<overture-release>.json.gz`), plus a `latest.json` pointer.

Expected size for Sydney: roughly 10–20k places, a few MB compressed.

**Record** (`catalog_id` is Overture's GERS ID):
```json
{
  "catalog_id": "08f2...",
  "name": "Example Ramen",
  "lat": -33.8846,
  "lng": 151.2098,
  "category": "ramen_restaurant",
  "categories": ["ramen_restaurant", "japanese_restaurant"],
  "address": "123 Example St, Surry Hills NSW 2010",
  "locality": "Surry Hills",
  "websites": ["https://example.com"],
  "socials": ["https://www.facebook.com/example"],
  "confidence": 0.93
}
```

## Searching it
* The search Lambda loads the catalog from S3 once per cold start and scans it in memory, which takes milliseconds and makes no Google call.
* Matching reuses 0.0.2's smart search (craving → types/categories, filters, suburbs).
* **Order:** Nearest first. Rankings come from Google's rating only (step0.md Decisions), and the catalog has none. A "Best rated (Google)" action can run a live Google search when the user asks.
* **Filters with no data in the catalog:** Price, Open now, Minimum rating, Kid-friendly.

## Linking catalog places to Google
wte's own data stays keyed on Google `place_id`. A catalog place gets its `place_id` only when someone taps it, which counts as normal use rather than a bulk download:
1. **Lookup:** Google Text Search with the IDs-only field mask (`places.id`, free), query "name + address", biased to a small circle around the catalog location.
2. **Store the link** both ways in DynamoDB: `CATALOG#{catalog_id}` / `LINK` ↔ `PLACE#{place_id}` / `CATALOG`.

## Cost
| Action | Google call | Cost (USD) |
|---|---|---|
| Catalog search | None | $0 |
| "Best rated (Google)" | Text Search, Enterprise tier | ~3.5¢ |
| First tap on a place | Text Search IDs-only | $0 |
| Google rating/hours on tap | Place Details, Enterprise tier | ~2¢ |

## Open questions (for when it's picked up)
1. **Quality bar:** e.g. the catalog includes ≥80% of Google's top 20 for common searches, with junk under ~10%. Check with a comparison script per neighborhood.
2. **Confidence threshold and category list.**
3. **OpenStreetMap** for opening hours and dietary tags: its ODbL license has share-alike rules.
4. **Attribution:** The exact Overture attribution text.
