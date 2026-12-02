# Demo video

> **For Google's OAuth verification, use the live recording below.** Reviewers rejected the mocked
> video (`invoice2sheet-demo.mp4`) because it shows a placeholder instead of Google's real consent
> screen. The mocked one is still useful for the site and the store listing.

## Live recording for OAuth verification (`record-live.mjs`)

Records the live web app (https://receipt2sheet.pedrovicente.pt/app) with a real Google account,
showing Google's real consent screen and its `client_id`:

- **Windows:** Chrome opens two windows side by side, the app at phone size and a caption window.
  The Chrome profile is fresh, with no cookies and nothing from your own browser.
- **Recording:** macOS `screencapture` records the whole screen, including Chrome's address bar, to
  `live-demo.mov`.
- **What the script does:** it drives only the app's own screens. **It never touches Google's
  pages.** When Google's sign-in and consent window opens, the script waits until you've signed in
  and approved, and the caption window shows the `client_id` from that window's URL.
- **After saving:** it opens Google Drive and pauses while you open the spreadsheet (the new row)
  and the folder (the photo).

```bash
cd docs/demo
npm install
node record-live.mjs               # records the screen to live-demo.mov
node record-live.mjs --no-capture  # or record yourself with Cmd+Shift+5
```

Use a test Google account, since the demo saves a real row and a real photo in it. Before you start:

- **Screen Recording permission:** the terminal needs it (System Settings > Privacy & Security >
  Screen Recording). Without it, use `--no-capture`.
- **Screen:** close or hide other windows. The script records the whole screen.
- **In Google's window:** click the address bar or zoom in so the `client_id` is readable, and
  approve **every** permission. Leave the browser language on English.

Afterwards, trim the start and end (QuickTime: Edit > Trim), upload to YouTube as **Unlisted**, and
paste the link in the verification form in Google Cloud Console.

The tap coordinates match the deployed app at a 390×780 viewport. The first two (welcome and
sign-in) were checked against the live site. If a later screen's layout changes, update its
coordinates in `record-live.mjs`; they're the same as in `record.mjs`.

## Mocked recording (`record.mjs`)

[`invoice2sheet-demo.mp4`](invoice2sheet-demo.mp4) (1080p, about 2 minutes) shows the web app from
first launch to a saved invoice. It's meant for Google's OAuth verification reviewers and anyone
else who wants to see the app without signing in. Captions next to the app explain what each step
does with the user's Google data.

1. Welcome screen and the **Connect your Google Account** screen, which lists the requested scopes
   (`spreadsheets`, `drive`, `email`, `profile`) and links the Terms and Privacy Policy.
2. Google sign-in with the **Web application** OAuth client.
3. Picking a spreadsheet and a Drive folder (`drive` scope: lists names and edit dates only).
4. Scanning the invoice QR code with the camera, photographing and cropping the invoice.
5. Reviewing the fields and saving: a duplicate check, the photo upload to the chosen folder, and
   the row appended to the sheet. The video shows the exact row sent to the Sheets API.
6. Settings: the connected account, **Sign out**, and the permissions.

## How it's made

`record.mjs` drives the production web build in headless Chromium with Playwright, inside a 16:9
stage (`stage.mjs`), and encodes a DevTools screencast with ffmpeg. No Google account is used:

- `google-mock.mjs` intercepts the Google Identity Services script, the userinfo endpoint and the
  Drive v3 / Sheets v4 calls, and answers them with sample data (`reviewer.demo@example.com`, a few
  spreadsheets and folders).
- Google's own account picker and consent screen can't be shown without a real account, so the
  recording shows a labelled placeholder listing the permissions instead.
- `fixtures.mjs` generates a made-up invoice with a valid Portuguese fiscal QR code, and a camera
  feed for Chromium's fake video capture device.

To re-record (needs Node 18+, ffmpeg and a JDK):

```bash
cd docs/demo
npm install
node record.mjs --build   # builds the web app with a placeholder OAuth client ID, then records
node record.mjs           # re-records using the existing build
```

The tap coordinates in `record.mjs` match the current screens; update them if the layout changes.
