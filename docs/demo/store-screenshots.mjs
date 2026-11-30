// Captures the Play Store phone screenshots in store-listing/<locale>/images/phoneScreenshots/:
// the production web build driven in a phone-sized headless Chromium (1080x2160, a 1:2 ratio, the
// tallest Google Play accepts), with Google mocked by google-mock.mjs and the camera fed by
// fixtures.mjs - the same harness as the demo video, so no Google account is needed.
//
//   node store-screenshots.mjs            capture using the existing web build
//   node store-screenshots.mjs --build    build the web app with the demo OAuth client ID first
//
// The tap coordinates are the ones record.mjs uses (the app's 390x780 layout); update both if the
// screens change.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { DEMO_CLIENT_ID, DIST } from './browser.mjs';
import { BUILD_DIR, INVOICE, makeFixtures } from './fixtures.mjs';
import { createGoogleMock } from './google-mock.mjs';
import { PHONE, startServer } from './stage.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const PHOTO = `${BUILD_DIR}invoice.jpg`;
const SCALE = 1080 / PHONE.width;
const LOCALES = [
  // The web camera and crop overlays (fatura-bridge.js) are English-only, so the Portuguese set skips the crop shot.
  { dir: 'pt-PT', language: 'PT', browserLocale: 'pt-PT', cropShot: false },
  { dir: 'en-US', language: 'EN', browserLocale: 'en-GB', cropShot: true },
];

if (process.argv.includes('--build')) {
  execFileSync('./gradlew', [':composeApp:wasmJsBrowserDistribution', `-Pgoogle.webClientId=${DEMO_CLIENT_ID}`], { cwd: ROOT, stdio: 'inherit' });
}

async function capture(server, { dir, language, browserLocale, cropShot }) {
  const out = `${ROOT}store-listing/${dir}/images/phoneScreenshots/`;
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({
    // Set PLAYWRIGHT_CHROMIUM to use an already-installed Chromium instead of `npx playwright install`.
    executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined,
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${BUILD_DIR}camera.y4m`],
  });
  const context = await browser.newContext({
    viewport: PHONE, deviceScaleFactor: SCALE, locale: browserLocale, timezoneId: 'Europe/Lisbon', colorScheme: 'light',
  });
  await context.grantPermissions(['camera', 'notifications'], { origin: server.url });
  const google = createGoogleMock();
  await google.install(context);
  await context.addInitScript(([lang, clientId]) => {
    localStorage.setItem('language', lang);
    // The same key the app's "Enter OAuth client ID" field writes, so a build without one baked in works too.
    if (!localStorage.getItem('google_oauth_client_id')) localStorage.setItem('google_oauth_client_id', clientId);
    window.Notification = class { static permission = 'granted'; static requestPermission() { return Promise.resolve('granted'); } };
  }, [language, DEMO_CLIENT_ID]);

  const page = await context.newPage();
  const wait = (ms) => page.waitForTimeout(ms);
  const tap = async (x, y, pause = 900) => { await page.mouse.click(x, y); await wait(pause); };
  const drag = async (x1, y1, x2, y2) => {
    await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move(x2, y2, { steps: 12 }); await page.mouse.up(); await wait(300);
  };
  const scroll = async (dy) => { await page.mouse.move(195, 400); await page.mouse.wheel(0, dy); await wait(1200); };
  let n = 0;
  const shot = async (name) => {
    const path = `${out}${++n}_${name}.png`;
    await page.screenshot({ path });
    console.log(`wrote ${path}`);
  };

  await page.goto(`${server.url}/app.html`);
  await wait(6000); // Let the Wasm app boot.
  await shot('welcome');

  await tap(195, 667, 1500); // Get started
  await tap(195, 513, 9500); // Continue with Google (mocked)
  await tap(180, 316, 1800); // First spreadsheet
  await shot('choose_spreadsheet');
  await tap(180, 316, 1500); // First folder
  await tap(195, 733, 3500); // Start scanning

  await tap(195, 230, 7000); // Scan: the fake camera feed's QR code is decoded and the photo step opens.
  // "Upload photo" on the camera overlay; how long the QR decode takes varies, so tap until the picker opens.
  for (let attempt = 1; ; attempt++) {
    const chooser = page.waitForEvent('filechooser', { timeout: 4000 }).catch(() => null);
    await tap(195, 628, 0);
    const picker = await chooser;
    if (picker) { await picker.setFiles(PHOTO); break; }
    if (attempt === 6) throw new Error('The photo picker never opened');
  }
  await wait(2500);
  await drag(43, 130, 62, 157);
  await drag(346, 130, 322, 155);
  await drag(346, 605, 330, 577);
  await drag(43, 605, 68, 583);
  await wait(900);
  if (cropShot) await shot('crop_photo');
  await tap(195, 684, 4000); // Crop
  await tap(195, 628, 3000); // Continue

  await tap(320, 485, 400); // Merchant field
  await page.keyboard.type(INVOICE.merchant.slice(0, 1));
  await wait(300);
  await tap(340, 423, 300);
  await page.keyboard.press('End');
  await page.keyboard.type(INVOICE.merchant.slice(1));
  await wait(1200);
  await page.mouse.click(195, 60); // Drop focus so no caret shows.
  await wait(600);
  await shot('review');
  await scroll(500);
  await tap(195, 734, 12000); // Save, then let the "Saved" snackbar go away.
  await shot('home_saved');

  await tap(341, 725, 2000); // Settings
  await shot('settings');

  await browser.close();
}

// The camera feed and invoice photo are reused from an earlier run (record.mjs makes them too).
if (!existsSync(`${BUILD_DIR}camera.y4m`) || !existsSync(PHOTO)) await makeFixtures();
// WEB_DIST points at another build's productionExecutable folder (e.g. one from a different branch).
const server = await startServer(process.env.WEB_DIST || `${DIST}productionExecutable`);
try {
  for (const locale of LOCALES) await capture(server, locale);
} finally {
  server.close();
}
