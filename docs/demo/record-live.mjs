// Records the demo video Google's OAuth verification asks for: the *live* web app, a real Google
// account and Google's real consent screen (record.mjs mocks Google out, which reviewers reject).
//
// It opens two Chrome windows side by side, the app at phone size and a caption window, records
// the whole screen with macOS `screencapture`, and drives the app's own screens. It never touches
// Google's pages: whenever Google's sign-in/consent popup is open, it waits for you to finish it.
//
//   node record-live.mjs               record to live-demo.mov (needs Screen Recording permission
//                                      for the terminal you run it from)
//   node record-live.mjs --no-capture  drive the demo only; record it yourself (Cmd+Shift+5)
//   node record-live.mjs --url <url>   use another deployment of the web app
//
// Sign in with a test Google account: the demo saves a real row to a spreadsheet and a real photo
// to a Drive folder in that account. See README.md.
import { spawn } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { chromium } from 'playwright';
import { BUILD_DIR, INVOICE, makeFixtures } from './fixtures.mjs';
import { PHONE } from './stage.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const APP_URL = arg('--url') ?? 'https://receipt2sheet.pedrovicente.pt/app';
const CAPTURE = !process.argv.includes('--no-capture');
const OUT = new URL('./live-demo.mov', import.meta.url).pathname;
const PHOTO = `${BUILD_DIR}invoice.jpg`;

const SCOPES = `<b>Scopes requested</b><br>
  <code>…/auth/spreadsheets</code>: append invoice rows, create a spreadsheet<br>
  <code>…/auth/drive</code>: list your spreadsheets and folders, upload the invoice photo<br>
  <code>email</code>, <code>profile</code>: show which account is connected`;

const CAPTION_HTML = `<!doctype html><html><head><meta charset="utf-8"><title>Receipt2Sheet: OAuth demo</title><style>
  html, body { margin: 0; height: 100%; }
  body { display: flex; align-items: center; padding: 0 56px; overflow: hidden; background: linear-gradient(135deg, #10131a, #1d2433);
         font-family: system-ui, sans-serif; color: #edf0f5; }
  .brand { font-size: 22px; font-weight: 800; }
  .step { margin-top: 28px; color: #7fb0ff; font-size: 15px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; }
  h1 { margin: 10px 0 0; font-size: 34px; line-height: 1.15; }
  p { margin: 16px 0 0; font-size: 19px; line-height: 1.5; color: #c4cad6; }
  .box { margin-top: 24px; padding: 14px 18px; border-radius: 14px; background: rgba(127,176,255,.12); border: 1px solid rgba(127,176,255,.35);
         font-size: 16px; line-height: 1.5; color: #dce7ff; word-break: break-all; }
  .box b { color: #fff; } code { font-size: 14px; color: #9fc3ff; }
  .fade { animation: fade .45s ease both; } @keyframes fade { from { opacity: 0; transform: translateY(8px); } }
</style></head><body><div><div class="brand">Receipt2Sheet</div><div id="caption"></div></div>
<script>
  window.setCaption = function (c) {
    document.getElementById('caption').innerHTML = '<div class="fade"><div class="step">' + c.step + '</div><h1>' + c.title + '</h1>' +
      (c.text ? '<p>' + c.text + '</p>' : '') + (c.box ? '<div class="box">' + c.box + '</div>' : '') + '</div>';
  };
</script></body></html>`;

const prompt = createInterface({ input: process.stdin, output: process.stdout });
const waitForEnter = (message) => prompt.question(`\n>>> ${message}\n    Press Enter to continue… `);

/** Moves and resizes the OS window that shows [page]. */
async function placeWindow(page, bounds) {
  const cdp = await page.context().newCDPSession(page);
  const { windowId } = await cdp.send('Browser.getWindowForTarget');
  await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } });
  await cdp.send('Browser.setWindowBounds', { windowId, bounds });
  await cdp.detach();
}

/** Starts `screencapture -v` (whole screen, clicks shown). Resolves a function that stops it. */
async function startScreenRecording() {
  const child = spawn('screencapture', ['-v', '-k', OUT], { stdio: ['ignore', 'inherit', 'inherit'] });
  const exited = new Promise((resolve) => child.on('exit', resolve));
  // screencapture fails at once without Screen Recording permission.
  const early = await Promise.race([exited.then(() => true), new Promise((r) => setTimeout(() => r(false), 2500))]);
  if (early) {
    throw new Error('screencapture stopped straight away. Give your terminal Screen Recording permission '
      + '(System Settings > Privacy & Security), or run with --no-capture and record with Cmd+Shift+5.');
  }
  return async () => {
    child.kill('SIGINT');
    await exited;
    if (existsSync(OUT)) console.log(`\nRecording saved to ${OUT} (${(statSync(OUT).size / 1e6).toFixed(1)} MB).`);
  };
}

async function main() {
  // invoice.jpg, and the fake camera feed showing the invoice's QR code. Rendered with the installed
  // Chrome, like the rest of this script, so Playwright's own browsers needn't be downloaded.
  await makeFixtures({ channel: 'chrome' });
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: false,
    args: [
      // A camera feed showing the sample invoice, so the scan works the same on every machine.
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-video-capture=${BUILD_DIR}camera.y4m`,
    ],
  });

  const captions = await (await browser.newContext({ viewport: null })).newPage();
  await captions.setContent(CAPTION_HTML);
  await placeWindow(captions, { left: 500, top: 40, width: 900, height: 860 });
  const caption = (c) => captions.evaluate((c) => window.setCaption(c), c);

  // A fresh context: no cookies, no Google session, nothing from your own browser.
  const app = await browser.newContext({ viewport: PHONE, locale: 'en-GB', timezoneId: 'Europe/Lisbon' });
  await app.grantPermissions(['camera', 'notifications'], { origin: new URL(APP_URL).origin });
  const page = await app.newPage();
  await placeWindow(page, { left: 40, top: 40, width: PHONE.width + 20, height: PHONE.height + 110 });

  const tap = async (x, y, pause = 900) => {
    await page.mouse.move(x, y, { steps: 12 });
    await page.mouse.down(); await page.waitForTimeout(80); await page.mouse.up();
    await page.waitForTimeout(pause);
  };
  const drag = async (x1, y1, x2, y2, pause = 300) => {
    await page.mouse.move(x1, y1, { steps: 10 }); await page.mouse.down();
    await page.mouse.move(x2, y2, { steps: 18 }); await page.mouse.up();
    await page.waitForTimeout(pause);
  };
  const scroll = async (dy, pause = 700) => {
    await page.mouse.move(195, 400);
    for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, dy / 6); await page.waitForTimeout(60); }
    await page.waitForTimeout(pause);
  };
  const wait = (ms) => page.waitForTimeout(ms);

  await caption({ step: 'Demo for Google OAuth verification', title: 'Receipt2Sheet', text:
    'Scan the QR code on a Portuguese invoice and it becomes a row in a Google Sheet you choose, with a photo of the invoice in a Drive folder you choose.',
    box: `Recorded on the live web app: <b>${APP_URL}</b>` });
  await page.goto(APP_URL);
  await wait(6000); // let the Wasm app boot

  await waitForEnter(CAPTURE
    ? 'Arrange nothing else on screen. Recording of the whole screen starts when you press Enter.'
    : 'Start your own screen recording now (Cmd+Shift+5, "Record Entire Screen").');
  const stopRecording = CAPTURE ? await startScreenRecording() : async () => {};
  await wait(2000);

  try {
    await caption({ step: 'Step 1', title: 'First launch', text:
      'The app explains what it does before asking for anything. The camera is only used to read the QR code and photograph the invoice.' });
    await wait(5000);
    await tap(195, 667, 1500);

    await caption({ step: 'Step 2 · Sign-in', title: 'Connect your Google Account', text:
      'Before sign-in, the app lists what it will do with your account, and links the Terms of Service and Privacy Policy.', box: SCOPES });
    await wait(7000);
    const popupOpened = page.waitForEvent('popup', { timeout: 30000 });
    await tap(195, 535, 200); // "Continue with Google"
    const popup = await popupOpened;
    // The popup starts as about:blank, then goes to Google.
    await popup.waitForURL(/accounts\.google\.com/, { timeout: 20000 }).catch(() => {});
    const clientId = URL.parse(popup.url())?.searchParams.get('client_id') ?? '(see the address bar)';
    await caption({ step: 'Step 2 · Google OAuth consent screen', title: "Google's own consent screen", text:
      "Google's window, not the app's: the user picks an account and approves the scopes there. The app never sees the password.",
      box: `<b>OAuth client ID</b> (client_id in the address bar of Google's window):<br><code>${clientId}</code><br><br>${SCOPES}` });
    console.log(`\n>>> Google's window is open (client_id ${clientId}).`);
    console.log('    Sign in, open the address bar so the client_id is readable, approve every permission. Waiting for the window to close…');
    await popup.waitForEvent('close', { timeout: 0 });
    await wait(4000);

    await caption({ step: 'Step 3 · Drive scope', title: 'Choose where invoices go', text:
      'The <code>drive</code> scope lists your existing spreadsheets so you can pick one. Only file names and edit dates are read.' });
    await wait(6000);
    await tap(180, 316, 1800);
    await caption({ step: 'Step 3 · Drive scope', title: 'Choose a Drive folder for photos', text:
      'The same list for folders. The invoice photo is uploaded into the folder you choose. The narrower <code>drive.file</code> scope can only reach files the app created itself.' });
    await wait(5000);
    await tap(180, 316, 1500);
    await tap(195, 733, 2500);

    await caption({ step: 'Step 4 · Home', title: 'Ready to scan', text: 'Home shows this month’s invoices and the spreadsheet they go to.' });
    await wait(3500);
    await tap(195, 230, 200);
    await caption({ step: 'Step 5 · Camera', title: 'Scan the invoice QR code', text:
      'Every Portuguese invoice has a fiscal QR code with the issuer’s NIF, date, ATCUD and totals. It is decoded on the device.' });
    await wait(4000);

    await caption({ step: 'Step 6 · Photo', title: 'Photograph the whole invoice', text:
      'Take a photo or pick a file. The photo is kept on the device only until it is uploaded to your Drive folder.' });
    await wait(3500);
    const chooser = page.waitForEvent('filechooser');
    await tap(195, 628, 0);
    await (await chooser).setFiles(PHOTO);
    await wait(2500);
    await caption({ step: 'Step 6 · Photo', title: 'Straighten it', text: 'Drag the corners onto the invoice to crop it.' });
    await drag(43, 130, 62, 157);
    await drag(346, 130, 322, 155);
    await drag(346, 605, 330, 577);
    await drag(43, 605, 68, 583, 1200);
    await tap(195, 684, 2500);
    await tap(195, 628, 2000);

    await caption({ step: 'Step 7 · Review', title: 'Check the details', text:
      'Every field from the QR code can be edited. The QR code has no shop name, so you type it once and it is remembered for that NIF.' });
    await wait(4000);
    await tap(320, 485, 400);
    await page.keyboard.type(INVOICE.merchant.slice(0, 1), { delay: 70 });
    await wait(300);
    // The first letter clears the "No merchant name" warning and re-lays out the list, which drops
    // focus on the web; tap the field again to carry on typing.
    await tap(340, 423, 300);
    await page.keyboard.press('End');
    await page.keyboard.type(INVOICE.merchant.slice(1), { delay: 70 });
    await wait(1500);
    await scroll(500, 3000);

    await tap(195, 734, 300);
    await caption({ step: 'Step 8 · Save', title: 'Saved in the background', text:
      'Three requests, in order: read the ATCUD column to skip duplicates (<code>spreadsheets</code>), upload the photo to the chosen folder (<code>drive</code>), then append one row with a link to the photo (<code>spreadsheets</code>).' });
    await wait(8000);

    // Show the result in Google's own apps, signed in through the consent flow above.
    const drive = await app.newPage();
    await drive.setViewportSize({ width: 1280, height: 800 });
    await placeWindow(drive, { left: 40, top: 40, width: 1300, height: 900 });
    await drive.goto('https://drive.google.com/drive/recent');
    await caption({ step: 'Step 8 · The result in Google Drive and Sheets', title: 'The row and the photo', text:
      'The spreadsheet now has one more row for this invoice, and the photo is in the chosen folder.' });
    await waitForEnter('In the Drive window, open the spreadsheet to show the new row, then the photo in its folder.');
    await drive.close();
    await page.bringToFront();

    await tap(341, 725, 300);
    await caption({ step: 'Step 9 · Settings', title: 'You stay in control', text:
      'Settings shows the connected account (<code>email</code>, <code>profile</code>). <i>Sign out</i> revokes the app’s access and clears the device history. Your spreadsheets are left as they are. Access can also be removed at myaccount.google.com/permissions.' });
    await wait(6000);
    await scroll(600, 4500);
    await scroll(-600, 2500);

    await caption({ step: 'Summary', title: 'Your data stays yours', text:
      'Receipt2Sheet has no server. Invoice data goes only from your device to your own Google Sheets and Drive. The Privacy Policy and Terms of Service are linked from the sign-in screen.' });
    await wait(7000);
  } finally {
    await stopRecording();
    prompt.close();
    await browser.close();
  }
  if (CAPTURE) {
    console.log('Trim the start and end (QuickTime: Edit > Trim), then upload it to YouTube as Unlisted and put the link in');
    console.log('the OAuth verification form in Google Cloud Console.');
  }
}

await main();
