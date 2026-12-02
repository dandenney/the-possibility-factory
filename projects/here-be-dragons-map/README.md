# Here Be Dragons

A map of where New Holland Brewing's Dragon's Milk, its variants and reserves, and the rest of the New Holland lineup actually land, and what each place gets. Search a city (or use your location) to see every New Holland product within 10, 25 or 50 miles and the nearest place for each. Tap a beer to light up everywhere it's sold.

Live: https://here-be-dragons-map.netlify.app

- Data comes from New Holland's own [store finder](https://newhollandbrew.com/find-our-products) (VIP distributor sales), swept 50 miles around ~140 US cities. Rural areas between them aren't covered.
- Distributor sales aren't live stock. A seasonal can be sold out. Call ahead.
- "Most dragons per metro" ranks cities by how many distinct Dragon's Milk beers are on shelves nearby. Nashville gets the original only; St. Pete gets the variants and reserves.
- Map tiles © OpenStreetMap contributors. Place search by Nominatim. Not affiliated with New Holland Brewing.

## Develop

```sh
pnpm install
pnpm dev
pnpm check            # typecheck, tests, build
pnpm data:finder      # re-sweep the finder into public/data/finder.json (resumable; --fresh to start over)
```
