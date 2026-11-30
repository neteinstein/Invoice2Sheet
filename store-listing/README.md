# Google Play store listing

Everything the Play Console asks for to publish **Receipt2Sheet** (`org.neteinstein.receipt2sheet`),
in one place. Text files follow the fastlane `supply` layout (`<locale>/title.txt`, …), so they can be
pasted into the Console by hand or uploaded by a tool later. Nothing here is uploaded automatically:
the release workflow only uploads the app bundle and the release notes in
`androidApp/src/playstore/play/release-notes/`.

```
store-listing/
  en-US/  pt-PT/                  one folder per listing language (pt-PT is the default language)
    title.txt                     App name                (max 30 chars)
    short_description.txt         Short description       (max 80 chars)
    full_description.txt          Full description        (max 4000 chars)
    changelogs/default.txt        "What's new" for the first release (max 500 chars)
    images/icon.png               App icon                512×512 PNG, full square (Play rounds it)
    images/featureGraphic.png     Feature graphic         1024×500 PNG
    images/phoneScreenshots/*.png Phone screenshots       1080×2160 PNG, in upload order
  app-access/sample-invoice.jpg   A made-up invoice with a valid fiscal QR code, for reviewers
```

## Regenerating the images

Screenshots come from the production web build, driven in a phone-sized headless Chromium with
Google mocked (the same harness as the OAuth demo video, see [`docs/demo/`](../docs/demo/README.md)).
The icon and feature graphic are drawn from the logo, and the feature graphic embeds the Home
screenshot, so run them in this order:

```bash
cd docs/demo && npm install && node store-screenshots.mjs --build
```

```bash
python3 scripts/generate_store_assets.py
```

`--build` compiles the web app with the demo OAuth client ID; drop it to reuse the last build. If
Playwright's own Chromium isn't installed, point `PLAYWRIGHT_CHROMIUM` at any Chromium or
`chrome-headless-shell` binary. The camera and crop overlays are English-only on the web, so the
Portuguese set has no crop screenshot.

## Main store listing

| Field | Value |
|---|---|
| App name, descriptions | the locale folders above (add **pt-PT** as the default language, **en-US** as a translation) |
| App category | **Productivity** (Finance would pull in the financial features declaration's extra review) |
| Tags | Productivity, Business, Expense tracking |
| Contact email | the developer account's support address |
| Website | `https://receipt2sheet.pedrovicente.pt/` |
| Privacy policy | `https://receipt2sheet.pedrovicente.pt/privacy.html` |

## App content (Policy → App content)

**Privacy policy:** `https://receipt2sheet.pedrovicente.pt/privacy.html`

**App access:** *All or some functionality is restricted.* Reviewers need any Google account and a
Portuguese invoice QR code. Paste this as the instructions:

> Sign in with any Google account on the "Connect your Google Account" screen and allow access to
> Google Sheets and Drive. Pick or create a spreadsheet and a Drive folder. Tap "Scan a new invoice"
> and point the camera at the QR code on the attached sample invoice (or open it on another screen).
> Tap "Choose from library" to use the same image as the photo, review the fields, type any shop
> name and tap Save. The invoice appears as a row in the chosen spreadsheet. The interface language
> can be switched with the PT/EN button at the top right.

Attach or link `app-access/sample-invoice.jpg`; it's a made-up invoice with a valid QR code.

**Ads:** No, the app contains no ads.

**Content rating** (IARC questionnaire): category *Utility, Productivity, Communication or Other*;
answer **No** to every content question (violence, sexuality, language, controlled substances,
gambling). The app doesn't let users talk to each other, share their location or buy digital goods.
Expected rating: PEGI 3 / Everyone.

**Target audience:** 18 and over (the privacy policy says the app isn't meant for under 16s). Not
designed to appeal to children.

**News app:** No. **Government app:** No. **Health apps:** none of the features apply.

**Financial features:** *My app doesn't provide any financial features.* It records invoices in the
user's own spreadsheet; it doesn't move money, lend, trade or give financial advice.

**Advertising ID:** No. The app has no ads or analytics. Check the merged manifest of a playstore
release build has no `com.google.android.gms.permission.AD_ID` before answering.

**Permissions:** `CAMERA` (scan the QR code, photograph the invoice), `POST_NOTIFICATIONS` (save
finished or failed), `INTERNET`. None of them need a Play declaration.

### Data safety

The app has no server. Data leaves the phone only to go to the user's own Google account through
Google's APIs, over HTTPS, when the user asks for it. Play still counts that as *collected*, so
declare it. None of it is *shared*: transfers the user starts, to their own account, are exempt.

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | Yes |
| Is all of the user data collected by your app encrypted in transit? | Yes |
| Do you provide a way for users to request that their data is deleted? | Yes: sign out in Settings, uninstall, or revoke access at myaccount.google.com/permissions. Rows and photos live in the user's own Sheets and Drive. |

| Data type | Collected | Shared | Required? | Purpose |
|---|---|---|---|---|
| Personal info → Name | Yes | No | Required | Account management (shows the connected account) |
| Personal info → Email address | Yes | No | Required | Account management |
| Financial info → Purchase history | Yes (invoice data: NIFs, amounts, VAT, ATCUD, shop name) | No | Required | App functionality |
| Photos and videos → Photos | Yes (invoice photos uploaded to Drive) | No | Optional (the photo step can be skipped) | App functionality |
| App info and performance → Diagnostics | Yes, by Google ML Kit on Android | No | Required | Analytics |

The last row comes from ML Kit's own disclosure; check
[ML Kit's data disclosure](https://developers.google.com/ml-kit/android-data-disclosure) for the
current list (it may also list device IDs) and mirror it. Data is processed ephemerally: no.

## Release notes

`changelogs/default.txt` is the "What's new" text for the first release, per language. The release
workflow uploads `androidApp/src/playstore/play/release-notes/en-US/default.txt` with each bundle;
copy the en-US text there (and add a `pt-PT/default.txt` beside it) before the first release.

## Before publishing

- The store name must match the launcher name: `appName` in `Locale.kt` and `app_name` in
  `androidApp/src/main/res/values/strings.xml` both say Receipt2Sheet. Change all three together.
- The first upload of a new app has to be done by hand in the Play Console before the release
  workflow's service account can publish to it.
