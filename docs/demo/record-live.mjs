// Records the demo video Google's OAuth verification asks for: the *live* web app, a real Google
// account and Google's real consent screen (record.mjs mocks Google out, which reviewers reject).
//
// Nothing here automates the browser: Google refuses to sign in to a browser controlled by
// automation tools, and that's right. Instead this script
//   - opens a plain Google Chrome with a fresh, empty profile at the app, at phone size,
//   - opens a caption window next to it (a local page that follows the steps),
//   - records the whole screen with macOS `screencapture`,
//   - and walks you through the demo in this terminal: do each step in Chrome, press Enter here,
//     and the caption moves on to the next one.
//
//   node record-live.mjs               record to live-demo.mov (needs Screen Recording permission
//                                      for the app you run it from)
//   node record-live.mjs --no-capture  guide only; record yourself (Cmd+Shift+5)
//   node record-live.mjs --url <url>   use another deployment of the web app
//
// Sign in with a test Google account: the demo saves a real row to a spreadsheet and a real photo
// to a Drive folder in that account. See README.md.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createInterface } from 'node:readline/promises';
import { BUILD_DIR, QR_PAYLOAD } from './fixtures.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const APP_URL = arg('--url') ?? 'https://receipt2sheet.pedrovicente.pt/app';
const CAPTURE = !process.argv.includes('--no-capture');
const OUT = new URL('./live-demo.mov', import.meta.url).pathname;
const PROFILE = `${BUILD_DIR}live-chrome-profile`;
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const SCOPES = `<b>Scopes requested</b><br>
  <code>…/auth/spreadsheets</code>: append invoice rows, create a spreadsheet<br>
  <code>…/auth/drive</code>: list your spreadsheets and folders, upload the invoice photo<br>
  <code>email</code>, <code>profile</code>: show which account is connected`;

// Each step: the caption reviewers see, and what you do in Chrome before pressing Enter.
const STEPS = [
  { step: 'Demo for Google OAuth verification', title: 'Receipt2Sheet', text:
      'Scan the QR code on a Portuguese invoice and it becomes a row in a Google Sheet you choose, with a photo of the invoice in a Drive folder you choose.',
    box: `Recorded on the live web app: <b>${APP_URL}</b>`,
    todo: 'Let this caption show for a few seconds.' },
  { step: 'Step 1', title: 'First launch', text:
      'The app explains what it does before asking for anything. The camera is only used to read the QR code and photograph the invoice.',
    todo: 'In the app, click "Continue" (allow the camera if Chrome asks).' },
  { step: 'Step 2 · Sign-in', title: 'Connect your Google Account', text:
      'Before sign-in, the app lists what it will do with your account, and links the Terms of Service and Privacy Policy.', box: SCOPES,
    todo: 'Pause on this screen for a few seconds.' },
  { step: "Step 2 · Google's OAuth consent screen", title: "Google's own consent screen", text:
      "Google's window, not the app's: the user picks an account and approves the scopes there. The app never sees the password. " +
      "The <code>client_id</code> in this window's address bar identifies the app's OAuth client.", box: SCOPES,
    todo: 'Click "Continue with Google". In Google\'s window: click its address bar and hold for a few seconds so the client_id is readable, sign in, and approve EVERY permission.' },
  { step: 'Step 3 · Drive scope', title: 'Choose where invoices go', text:
      'The <code>drive</code> scope lists your existing spreadsheets so you can pick one. Only file names and edit dates are read.',
    todo: 'Pick a spreadsheet.' },
  { step: 'Step 3 · Drive scope', title: 'Choose a Drive folder for photos', text:
      'The same list for folders. The invoice photo is uploaded into the folder you choose. The narrower <code>drive.file</code> scope can only reach files the app created itself.',
    todo: 'Pick a folder, then continue to the home screen.' },
  { step: 'Step 4 · Scan', title: 'Scan the invoice QR code', text:
      'Every Portuguese invoice has a fiscal QR code with the issuer’s NIF, date, ATCUD and totals. It is decoded on the device.',
    todo: `Click "Scan a new invoice". Scan a real invoice, or click "Paste QR text" and paste the sample (copied to your clipboard).` },
  { step: 'Step 5 · Photo', title: 'Photograph the whole invoice', text:
      'Take a photo or pick a file. The photo is kept on the device only until it is uploaded to your Drive folder.',
    todo: `Click "Choose from library" and pick ${BUILD_DIR}invoice.jpg (or take a photo), crop it, continue.` },
  { step: 'Step 6 · Review and save', title: 'Check the details, then save', text:
      'Every field from the QR code can be edited. Saving makes three requests: read the ATCUD column to skip duplicates (<code>spreadsheets</code>), upload the photo to the chosen folder (<code>drive</code>), then append one row with a link to the photo (<code>spreadsheets</code>).',
    todo: 'Type a merchant name (e.g. "Pastelaria Aurora"), click Save, and wait until it says it was saved.' },
  { step: 'Step 7 · The result in Google Sheets and Drive', title: 'The row and the photo', text:
      'The spreadsheet now has one more row for this invoice, and the photo is in the chosen folder.',
    todo: 'Open a new tab: drive.google.com. Open the spreadsheet to show the new row, then the folder to show the photo. Go back to the app tab.' },
  { step: 'Step 8 · Settings', title: 'You stay in control', text:
      'Settings shows the connected account (<code>email</code>, <code>profile</code>). <i>Sign out</i> revokes the app’s access and clears the device history. Your spreadsheets are left as they are. Access can also be removed at myaccount.google.com/permissions.',
    todo: 'Open Settings and scroll through it slowly (no need to sign out).' },
  { step: 'Summary', title: 'Your data stays yours', text:
      'Receipt2Sheet has no server. Invoice data goes only from your device to your own Google Sheets and Drive. The Privacy Policy and Terms of Service are linked from the sign-in screen.',
    todo: 'Let this caption show for a few seconds. Pressing Enter stops the recording.' },
];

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
  // Follows the step the terminal is on (this page is served by record-live.mjs on localhost).
  var shown = -1;
  setInterval(function () {
    fetch('/step').then(function (r) { return r.json(); }).then(function (c) {
      if (c.index === shown) return;
      shown = c.index;
      document.getElementById('caption').innerHTML = '<div class="fade"><div class="step">' + c.step + '</div><h1>' + c.title + '</h1>' +
        (c.text ? '<p>' + c.text + '</p>' : '') + (c.box ? '<div class="box">' + c.box + '</div>' : '') + '</div>';
    }).catch(function () {});
  }, 300);
</script></body></html>`;

const prompt = createInterface({ input: process.stdin, output: process.stdout });
const waitForEnter = (message) => prompt.question(`\n>>> ${message}\n    Press Enter when done… `);

/** Serves the caption page and the current step. Resolves its URL and a setter for the step. */
function startCaptionServer() {
  let current = 0;
  const server = createServer((req, res) => {
    if (req.url === '/step') {
      const { todo, ...caption } = STEPS[current];
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      return res.end(JSON.stringify({ index: current, ...caption }));
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(CAPTION_HTML);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({
    url: `http://127.0.0.1:${server.address().port}/`,
    show: (i) => { current = i; },
    close: () => server.close(),
  })));
}

/** Plain Google Chrome, a fresh profile, nothing attached to it. */
function openChrome(args) {
  spawn(CHROME, [`--user-data-dir=${PROFILE}`, '--no-first-run', '--no-default-browser-check', ...args],
    { stdio: 'ignore', detached: true }).unref();
}

/** Copies [text] to the macOS clipboard. */
function copyToClipboard(text) {
  const pbcopy = spawn('pbcopy');
  pbcopy.stdin.end(text);
}

/** Starts `screencapture -v` (whole screen, clicks shown). Resolves a function that stops it. */
async function startScreenRecording() {
  const child = spawn('screencapture', ['-v', '-k', OUT], { stdio: ['ignore', 'inherit', 'inherit'] });
  const exited = new Promise((resolve) => child.on('exit', resolve));
  // screencapture fails at once without Screen Recording permission.
  const early = await Promise.race([exited.then(() => true), new Promise((r) => setTimeout(() => r(false), 2500))]);
  if (early) {
    throw new Error('screencapture stopped straight away. Give the app you run this from Screen Recording permission '
      + '(System Settings > Privacy & Security), or run with --no-capture and record with Cmd+Shift+5.');
  }
  return async () => {
    child.kill('SIGINT');
    await exited;
    if (existsSync(OUT)) console.log(`\nRecording saved to ${OUT} (${(statSync(OUT).size / 1e6).toFixed(1)} MB).`);
  };
}

async function main() {
  if (!existsSync(CHROME)) throw new Error(`Google Chrome not found at ${CHROME}.`);
  if (!existsSync(`${BUILD_DIR}invoice.jpg`)) {
    console.log('Rendering the sample invoice photo…');
    const { makeFixtures } = await import('./fixtures.mjs');
    await makeFixtures({ channel: 'chrome' });
  }
  // Fresh every run: no cookies, no Google session, nothing from your own browser.
  rmSync(PROFILE, { recursive: true, force: true });
  mkdirSync(PROFILE, { recursive: true });

  const captions = await startCaptionServer();
  openChrome(['--window-position=40,40', '--window-size=430,900', '--new-window', APP_URL]);
  await new Promise((r) => setTimeout(r, 2500));
  openChrome(['--new-window', captions.url]);
  copyToClipboard(QR_PAYLOAD);

  console.log('\nTwo Chrome windows are open: the app, and the captions.');
  await waitForEnter('Place the app window on the left and the caption window on the right (about 900 px wide), and hide everything else. '
    + (CAPTURE ? 'Recording of the whole screen starts after this.' : 'Start your own screen recording now (Cmd+Shift+5, "Record Entire Screen").'));
  const stopRecording = CAPTURE ? await startScreenRecording() : async () => {};

  try {
    for (const [i, step] of STEPS.entries()) {
      captions.show(i);
      if (step.todo.includes('clipboard')) copyToClipboard(QR_PAYLOAD);
      await waitForEnter(`[${i + 1}/${STEPS.length}] ${step.todo}`);
    }
  } finally {
    await stopRecording();
    prompt.close();
    captions.close();
  }
  console.log('Close the two Chrome windows. Trim the start and end (QuickTime: Edit > Trim), upload to YouTube as Unlisted,');
  console.log('and put the link in the OAuth verification form in Google Cloud Console.');
}

await main();
