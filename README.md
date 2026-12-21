# Second Harvest Food Finder

A free iOS and Android app for Second Harvest Food Bank Santa Cruz County. It shows the
nearest open food distribution sites in English and Spanish, works offline, and has no
accounts and collects no data.

**Status (Dec 2026):** core logic built and tested on **sample data**. Live site data waits on
API access from Vivery (AccessFood), which runs the food bank's Food Locator. The
AccessFood record shape used here is a guess until Vivery shares its schema. The sample
sites, hours and phone numbers are not real.

Built with Expo (React Native) and TypeScript.

## Layout
| Path | What it is |
|---|---|
| `src/core/types.ts` | The app's own model (Site, Session, Feed). Screens use only this. |
| `src/core/accessfood/raw.ts` | Our **guess** at AccessFood's record shape. Replace when Vivery shares the schema. |
| `src/core/accessfood/mapper.ts` | Raw records to app model. The only code that must change when the real feed arrives. Skips bad records instead of crashing. |
| `src/core/sources.ts` | `MockSource` (now), `AccessFoodSource` (direct), `SnapshotSource` (recommended: a scheduled job publishes `sites.json`, so the API key never ships in the app). |
| `src/core/schedule.ts` | Open now / opens next in Pacific time: weekly, "2nd & 4th Thursday", "last Saturday", date ranges, holiday closures. |
| `src/core/cache.ts` | Offline cache: saved copy shows instantly, refresh at most every 6 h, a failure never replaces good data, freshness warnings at 3 and 14 days. |
| `src/core/geo.ts` | Distance, and the town list for people who decline location. |
| `src/core/i18n/` | `en.json`, `es.json` (generated) and formatting. |
| `src/core/mock/accessfood-sample.json` | 16 sample sites plus 3 deliberately broken records. |
| `src/core/data/bundled.json` | Site list baked into the app for first launch with no signal (`npm run bundle-feed`). |
| `src/config.ts` | Data source switch, hotline, website links. |
| `scripts/strings.py` | **Single source of every UI string.** Edit there, then `npm run strings`. |
| `review/spanish-review.csv` | All strings for the Spanish reviewer. |
| `docs/vivery-questions.md` | What we need Vivery to confirm. |
| `docs/privacy-policy.md` | Draft bilingual privacy policy for the food bank's website (the stores need a public URL for it). |

## Run
```
npm install
npm test            # core tests
npm run typecheck
npx expo start      # app (Expo Go or a development build)
```

## Try it on your phone
1. Install **Expo Go** from the App Store or Google Play.
2. On a computer with Node 22: `git clone` this repo, then `npm ci` and `npx expo start`.
3. Scan the QR code that appears: with the Camera app on iPhone, or from inside Expo Go on Android. Phone and computer must be on the same Wi-Fi network. If they aren't, use `npx expo start --tunnel`.
4. To test offline, open the app once, then turn on airplane mode and reopen it.

For an installable test build without a computer running: `npx eas-cli@latest build --profile preview --platform android` (needs a free Expo account) gives you an APK link to share with testers.

## When the Vivery API arrives
1. Get a real sample response and add it as a test fixture.
2. Update `raw.ts` and `mapper.ts` until `npm test` passes against it.
3. Pick snapshot or direct in `src/config.ts`.
4. Schedule logic, cache, strings and screens should not need to change.

## Privacy rules for contributors
- No analytics, ads, crash reporting or any SDK that sends data off the phone.
- Location stays on the phone, rounded to about 1 km, never saved or sent.
- The only network request is the public site list, with no identifiers.
