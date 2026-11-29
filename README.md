<p align="center"><img src="docs/logo/logo.svg" alt="Invoice2Sheet logo" width="128"></p>

<h1 align="center">Invoice2Sheet</h1>

<p align="center">Scan the QR code on a Portuguese invoice. It becomes a row in your Google Sheet, with the photo filed in your Google Drive.</p>

<p align="center">
  <a href="https://receipt2sheet.pedrovicente.pt/"><img alt="Website" src="https://img.shields.io/badge/web-receipt2sheet.pedrovicente.pt-FF6A3D?style=for-the-badge&logo=googlechrome&logoColor=white"></a>
  <img alt="Platforms: Android, iOS, Web" src="https://img.shields.io/badge/platforms-Android%20%7C%20iOS%20%7C%20Web-5B3BD6?style=for-the-badge">
</p>
<p align="center">
  <a href="https://github.com/neteinstein/Receipt2Sheet/actions/workflows/pr-checks.yml"><img alt="PR Checks" src="https://img.shields.io/github/actions/workflow/status/neteinstein/Receipt2Sheet/pr-checks.yml?style=flat-square&label=PR%20checks"></a>
  <a href="https://github.com/neteinstein/Receipt2Sheet/actions/workflows/deploy-web.yml"><img alt="Web deploy" src="https://img.shields.io/github/actions/workflow/status/neteinstein/Receipt2Sheet/deploy-web.yml?branch=main&style=flat-square&label=web%20deploy"></a>
  <img alt="Kotlin 2.4.10" src="https://img.shields.io/badge/Kotlin-2.4.10-7F52FF?style=flat-square&logo=kotlin&logoColor=white">
  <img alt="Compose Multiplatform 1.11.1" src="https://img.shields.io/badge/Compose%20Multiplatform-1.11.1-4285F4?style=flat-square&logo=jetpackcompose&logoColor=white">
  <img alt="Kotlin/Wasm" src="https://img.shields.io/badge/Kotlin%2FWasm-web-654FF0?style=flat-square&logo=webassembly&logoColor=white">
  <img alt="Min SDK 24" src="https://img.shields.io/badge/minSdk-24-3DDC84?style=flat-square&logo=android&logoColor=white">
  <img alt="Google Sheets and Drive" src="https://img.shields.io/badge/Google-Sheets%20%2B%20Drive-34A853?style=flat-square&logo=googlesheets&logoColor=white">
  <img alt="No backend" src="https://img.shields.io/badge/backend-none-12151B?style=flat-square">
</p>

<p align="center">
  <a href="docs/brag/brag.mp4"><img src="docs/brag/brag.gif" alt="Invoice2Sheet launch video: receipts pile up, the app scans one on Android, the same app runs on the web, and every receipt lands in Google Drive and a Google Sheet" width="800"></a>
  <br><sub>For anyone who has to hand in receipts: expense reports, freelancers, small businesses. <a href="docs/brag/brag.mp4">Watch with sound (MP4, 25 s)</a> · <a href="docs/brag/brag-vertical.mp4">Vertical for Reels and Shorts</a>.
  <br>Em português: <a href="docs/brag/brag-pt.mp4">vídeo (16:9)</a> · <a href="docs/brag/brag-vertical-pt.mp4">vertical para Reels e Shorts</a>.</sub>
</p>

An app to snap a picture of an invoice and place it on Google Sheets.

The product name is **Invoice2Sheet** (the codebase is still called Snap2Sheet). Scan an invoice's QR code and it's
parsed and appended as a row to a Google Sheet you choose, no typing required.

Read the [Privacy Policy](https://receipt2sheet.pedrovicente.pt/privacy.html) and the
[Terms of Service](https://receipt2sheet.pedrovicente.pt/terms.html).

Building, Google Cloud setup, deployment and releases are in [TECH.md](TECH.md).

## How it works

1. **Set up once.** Sign in with Google, then pick a default **spreadsheet**, where each invoice
   becomes a row, and a default **Drive folder**, where invoice photos go. You can create new ones
   from the app.
2. **Scan the QR code.** The camera decodes the fiscal QR code printed on every Portuguese invoice
   (Portaria n.º 195/2020, e.g. `A:<NIF emitente>*B:<NIF adquirente>*…*H:<ATCUD>*…*O:<total>`).
   A code that isn't a Portuguese invoice is rejected on the spot. Android uses CameraX + ML Kit,
   iOS uses AVFoundation, and the web uses `getUserMedia` with `BarcodeDetector`, falling back to
   jsQR. An invoice without a readable code can be pasted as text or typed in.
3. **Photograph the whole invoice.** This uses the system camera or the photo library. On the web
   you can also pick a PDF. The photo is scaled down to at most 2000 px and kept on the device until
   it has been uploaded.
4. **Review.** Every field is editable. The QR code carries no merchant name, so you type it once
   and it's remembered for that NIF. NIF check digits, totals and missing ATCUDs are flagged, but
   they don't block saving.
5. **Save.** Saving goes to the defaults, or to a spreadsheet and folder you pick for this invoice.
   The save runs **in the background** in three steps. First, the ATCUD is checked against the
   sheet, so a duplicate uploads nothing. Then the photo is uploaded to the folder. Finally, the
   row is appended, with a link to the photo in a *Comprovativo* column. Each step is recorded as it
   completes, so a retry never uploads or appends twice.
6. **Retry.** Network hiccups are retried automatically with backoff: 5 s, 20 s, 1 min, 5 min,
   15 min. Anything that needs you, like an expired session or a deleted sheet, fails straight
   away and can be retried from History or from the banner on Home. Queued saves survive app
   restarts. On Android, WorkManager also finishes them after the app is closed, once there's a
   network. iOS asks for background time to finish the save in progress. The web only works while
   the tab is open.
7. **Notification.** A local notification fires when each invoice finishes: saved, skipped as a
   duplicate, or failed. You can turn this off in Settings.

The append rules in Settings apply to every row. *Match columns by header* fills your existing
columns by name (Portuguese or English, accents ignored). *Skip duplicate invoices* compares
ATCUDs. *New sheet tab each month* writes to a `YYYY-MM` tab by invoice date.
