# Here Be Dragons: Where New Holland's Dragon's Milk Actually Lands

Idea #200 from the factory board (origin: manual, asked for by Dan).

## Pitch

A map of every place that gets New Holland Brewing products and exactly which ones. Search a city to see what's on
shelves near it and the closest place for each beer, tap a beer to light up everywhere it's sold, and see which
metros get the most Dragon's Milk variants.

## Why now

Dan and Misty love Dragon's Milk and its variants. In St. Petersburg, Publix carries Crimson Keep, Tales of Gold,
Emerald IPA and the Reserves. Back home in Nashville it seemed like New Holland wasn't distributed at all. The
finder says Nashville does get Dragon's Milk at 40+ liquor and wine shops, but only the original. Tennessee
only allows beer over 8% ABV in liquor stores, and none of the variants show up there.

## Sparked by

- [New Holland store finder](https://newhollandbrew.com/find-our-products) (VIP / finder.vtinfo.com, custID=NHB)

## Scope for v0.1

- One-time sweep of the finder 50 mi around ~140 US cities (extra Michigan coverage), up to 300 nearest places
  each, merged and deduped into `public/data/finder.json`.
- Products grouped as Dragon's Milk, other New Holland beer, and spirits & canned cocktails, with readable names
  for VIP's truncated brand codes.
- Map: every place as a dot, sized and shaded by how many Dragon's Milk beers it carries. Popups list every
  product, store vs bar, and directions.
- What's near: city/ZIP search or device location, 10/25/50 mi, a count of Dragon's Milk beers present, and the
  nearest place for each product. Shareable URL.
- What they get: every product with place and state counts; tap one to light up just those places.
- Most dragons per metro: cities ranked by distinct Dragon's Milk beers within 50 mi, with capped counts shown
  as `+`, and a list of cities searched with nothing found.
- Light paper layout, one rust accent, mobile-first sidebar under the map on phones.

## Out of scope

- Live inventory or prices.
- Coverage between swept cities.
- Automatic re-sweeps (rerun `pnpm data:finder` by hand).
