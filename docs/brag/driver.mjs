// Interactive driver used to find tap positions: keeps the mocked app open and takes commands over
// HTTP on 127.0.0.1:7788, e.g. curl -s localhost:7788 -d '{"tap":[195,500],"shot":"x"}'.
// Commands run in order: tap [x,y], type "text", key "End", wheel dy, wait ms, eval "js", shot name,
// files path (arms the next file chooser), viewport [w,h].
import { createServer } from 'node:http';
import { mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { chromium } from '../demo/node_modules/playwright/index.mjs';
import { DIST } from '../demo/browser.mjs';
import { BUILD_DIR, makeFixtures } from '../demo/fixtures.mjs';
import { ACCOUNT, createGoogleMock } from '../demo/google-mock.mjs';
import { startServer } from '../demo/stage.mjs';

const cache = `${homedir()}/Library/Caches/ms-playwright/`;
const exe = process.env.CHROMIUM ?? (() => {
  const dir = readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().at(-1);
  return dir && `${cache}${dir}/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
})();
if (exe) { const launch = chromium.launch.bind(chromium); chromium.launch = (o = {}) => launch({ executablePath: exe, ...o }); }

const OUT = new URL('./work/shots/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
ACCOUNT.email = 'ana.demo@example.com';
ACCOUNT.name = 'Ana Demo';

const [w, h, scale] = (process.argv[2] ?? '390x780x3').split('x').map(Number);
await makeFixtures();
const server = await startServer(`${DIST}productionExecutable`);
const browser = await chromium.launch({
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${BUILD_DIR}camera.y4m`],
});
const google = createGoogleMock();
const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, locale: 'en-GB', timezoneId: 'Europe/Lisbon' });
await context.grantPermissions(['camera', 'notifications'], { origin: server.url });
await google.install(context);
await context.addInitScript(() => {
  window.Notification = class { static permission = 'granted'; static requestPermission() { return Promise.resolve('granted'); } };
});
const page = await context.newPage();
await page.goto(`${server.url}/app.html`);
globalThis.google = google;

createServer(async (req, res) => {
  let body = '';
  for await (const c of req) body += c;
  const out = [];
  try {
    for (const [cmd, arg] of Object.entries(JSON.parse(body || '{}'))) {
      if (cmd === 'tap') await page.mouse.click(arg[0], arg[1]);
      else if (cmd === 'type') await page.keyboard.type(arg, { delay: 50 });
      else if (cmd === 'key') await page.keyboard.press(arg);
      else if (cmd === 'wheel') { await page.mouse.move(w / 2, h / 2); for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, arg / 6); await page.waitForTimeout(50); } }
      else if (cmd === 'wait') await page.waitForTimeout(arg);
      else if (cmd === 'eval') out.push(await page.evaluate(arg));
      else if (cmd === 'pick') {
        const [fc] = await Promise.all([page.waitForEvent('filechooser', { timeout: 5000 }), page.mouse.click(arg[0], arg[1])]);
        await fc.setFiles(arg[2]); out.push('picked');
      }
      else if (cmd === 'files') page.once('filechooser', (fc) => fc.setFiles(arg));
      else if (cmd === 'viewport') await page.setViewportSize({ width: arg[0], height: arg[1] });
      else if (cmd === 'drag') { await page.mouse.move(arg[0], arg[1]); await page.mouse.down(); await page.mouse.move(arg[2], arg[3], { steps: 12 }); await page.mouse.up(); }
      else if (cmd === 'shot') { await page.screenshot({ path: `${OUT}${arg}.png` }); out.push(`${OUT}${arg}.png`); }
      else if (cmd === 'google') out.push(google.state);
      else if (cmd === 'quit') { res.end('bye'); await browser.close(); server.close(); process.exit(0); }
      // Run several commands of one kind by sending an array of objects.
    }
    res.end(JSON.stringify(out));
  } catch (e) { res.end(`ERR ${e.message}`); }
}).listen(7788, '127.0.0.1', () => console.log('driver ready on 7788'));
