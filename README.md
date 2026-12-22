# Second Harvest Food Finder

A free iOS and Android app for Second Harvest Food Bank Santa Cruz County. It shows the
nearest open food distribution sites in English and Spanish, works offline, and has no
accounts and collects no data.

**Status (Dec 2026):** runs on the live site list, published hourly from Vivery, the source behind the
food bank's Food Locator. Two ways to try it on a phone:

- **iPhone or Android, nothing to install:** https://framkenstein.github.io/shfb-food-finder/ then "Add to Home Screen".
- **Android app:** [food-finder-test.apk](https://github.com/Framkenstein/shfb-food-finder/releases/download/android-test/food-finder-test.apk), rebuilt by `.github/workflows/android.yml`. Test signing only, not for Google Play.

Built with Expo (React Native) and TypeScript.

## Layout
| Path | What it is |
|---|---|
| `src/core/types.ts` | The app's own model (Site, Session, Feed). Screens use only this. |
| `src/core/accessfood/raw.ts` | Vivery API record shapes (`/api/public/location`, `/api/public/locationservices`), from their docs. |
| `src/core/accessfood/mapper.ts` | Vivery records to app model: one site per location, hours from its food programs. Skips bad records instead of crashing. |
| `src/core/sources.ts` | `MockSource` (sample), `SnapshotSource` (production: reads the published `sites.json`), `ViverySource` (used only by the scheduled job, so the API key never ships in the app). |
| `src/core/schedule.ts` | Open now / opens next in Pacific time: weekly, "2nd & 4th Thursday", date ranges, holiday closures. |
| `src/core/cache.ts` | Offline cache: saved copy shows instantly, refresh at most every 6 h, a failure never replaces good data, freshness warnings at 3 and 14 days. |
| `src/core/geo.ts` | Distance, and the town list for people who decline location. |
| `src/core/i18n/` | `en.json`, `es.json` (generated) and formatting. |
| `src/core/mock/vivery-sample.json` | 16 sample sites in Vivery's shape plus 3 deliberately broken records (`scripts/mock.py`). |
| `scripts/publish-snapshot.ts` | Hourly job: Vivery → `sites.json`. `--check` prints a summary of the live data instead (workflow "Vivery data check"). |
| `src/core/data/bundled.json` | Real site list baked into the app for first launch with no signal. `npm run bundle-feed` refreshes it from the published list. |
| `src/ui/SiteMap.tsx` | Offline map for Android and web, drawn from `src/core/data/basemap.json` (`scripts/basemap.py`, Natural Earth, public domain). No map company, no key. `SiteMap.ios.tsx` uses Apple Maps. |
| `app.config.ts` | Per-build settings (test app, web path). The rest is in `app.json`. |
| `scripts/finish-web.mjs` | Makes the web version installable and usable offline (`npm run build:web`). |
| `scripts/android-smoke.sh` | Emulator check: opens the app, uses it, then reopens it in airplane mode. |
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

## Run your own copy on a phone
1. Install **Expo Go** from the App Store or Google Play.
2. On a computer with Node 22: `git clone` this repo, then `npm ci` and `npx expo start`.
3. Scan the QR code that appears: with the Camera app on iPhone, or from inside Expo Go on Android. Phone and computer must be on the same Wi-Fi network. If they aren't, use `npx expo start --tunnel`.
4. To test offline, open the app once, then turn on airplane mode and reopen it.

For an installable test build without a computer running: `npx eas-cli@latest build --profile preview --platform android` (needs a free Expo account) gives you an APK link to share with testers.

## Privacy rules for contributors
- No analytics, ads, crash reporting or any SDK that sends data off the phone.
- Location stays on the phone, rounded to about 1 km, never saved or sent.
- The only network request is the public site list, with no identifiers.
