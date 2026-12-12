# Questions for Vivery (AccessFood API)

Context: Second Harvest Food Bank of Santa Cruz County (Region 75, Food Locator map
36a7d74c-68ef-45ea-b4f4-55887d59086f) is building a free, non-commercial iOS/Android app that
shows its own distribution sites. No accounts, no data collection. We want to read the same
site data the Food Locator shows, through a sanctioned API rather than scraping.

## Access and terms
1. Is there an API or data feed partners can use to read their own region's locations? What does it cost, if anything, on the food bank's current plan?
2. What terms govern it? Can the data be shown in a free public app and cached on phones for offline use?
3. How are keys issued, and to whom (the food bank, or its volunteer developer)? Can we get a sandbox/test key now?
4. Is the key meant to stay server-side, or is there a public read-only key (like the one the widget uses) that is safe to ship inside an app?
5. Rate limits? We'd expect about 24 requests a day from one server, or (if direct) a few per user per day.
6. Do you require attribution or a "Powered by Vivery" mark?

## Data
7. Can you share the schema and a sample response for our region's locations?
8. How are recurring hours represented: weekly, "2nd and 4th Thursday", "last Saturday", seasonal date ranges?
9. How are holiday closures and one-off changes represented?
10. Which fields map to the Food Locator filters (Food Distribution, Hot/Cold Meal Program, Diapers)?
11. Are requirements / "what to bring" stored as structured tags or free text? What's the full tag list?
12. Is there Spanish text for notes and descriptions, or English only?
13. Time zone of times: local wall-clock or UTC?
14. Is there a "last updated" or "verified" date per location?
15. How are hidden/inactive or private (agency-only) locations flagged so we never show them?
16. Is there a way to fetch only changes since a timestamp (ETag, If-Modified-Since, or a changes endpoint)?

## Operations
17. Uptime/SLA, and where are outages or API changes announced?
18. Versioning: how much notice before breaking changes?
19. Does the API log anything about callers beyond the key? (Our privacy promise: we collect nothing about app users.)
20. Technical contact for questions during the build?
