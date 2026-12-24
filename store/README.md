# Store listings

Everything to paste into Google Play Console and App Store Connect. The text itself lives in
`scripts/strings.py` (keys `store.*`), so it goes through the same Spanish review as the app.

| Field | Google Play | App Store |
|---|---|---|
| Name (30 max) | `store.name` | `store.name` |
| Short text | `store.short` (80 max) | `store.subtitle` (30 max) |
| Description | `store.description` | `store.description` |
| Keywords (100 max) | not used | `food bank,pantry,free food,groceries,meals,hunger,santa cruz,watsonville,comida,despensa,calfresh` |
| Category | Food & Drink | Food & Drink |
| Languages | English (US), Spanish (US) | English (US), Spanish (Mexico) |
| Price and countries | Free, United States | Free, United States |
| Support / contact | food bank to choose | https://www.thefoodbank.org/aboutus/contact-us/ |
| Privacy policy | **needs the published page** (`docs/privacy-policy.md`) | same |
| Pictures | `store/google-play/` | `store/app-store/` |

The pictures come from the test runs: download the screenshots from the `android-test` or `ios-test` release and run
`node scripts/store-shots.mjs <android|ios> <folder>`. The Spanish captions still need the food bank's review.

## Privacy answers

The app sends nothing about the person. Its only request is a download of the public site list.
Location is used on the phone to sort the list and is never sent.

- **Google, Data safety:** "Does your app collect or share any of the required user data types?" **No.**
- **Apple, App Privacy:** **Data Not Collected.**
- **Apple, encryption:** already answered in the app (standard HTTPS only).

GitHub Pages, which hosts the site list, sees the phone's internet address like any web server does.
We don't receive or keep it. Tell the food bank this, so it is their informed answer.

## Other questions

| Question | Answer |
|---|---|
| Ads | No |
| Sign-in needed to review | No, everything is open |
| Target age | 13 and over is simplest: including under-13s brings in Google's Families rules |
| Age rating forms | "No" to every content question |
| Government app | No |
| News, health or financial app | No |
| Sells anything, in-app purchases | No. "Donate" opens the food bank's website in the browser |

## Note for Apple's reviewer

> Food Finder lists free food distributions in Santa Cruz County, California, for Second Harvest Food Bank,
> the account holder. No sign-in is needed. If you are outside the county, tap "Choose a town instead" and pick
> Watsonville. To check offline use, open the app once, turn on Airplane Mode and open it again. Donations are
> not taken in the app; the Donate row opens the food bank's website.
