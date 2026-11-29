// Renders docs/brag/video.html frame by frame and muxes it with the soundtrack.
//
//   node docs/brag/render.mjs --stills 1,3.2,8.1   PNG stills of those times into work/stills/
//   node docs/brag/render.mjs                      the full video: work/frames/ → brag.mp4
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { chromium } from '../demo/node_modules/playwright/index.mjs';

const DIR = new URL('./', import.meta.url).pathname;
const FPS = 30, DURATION = 25;
const cache = `${homedir()}/Library/Caches/ms-playwright/`;
const exe = process.env.CHROMIUM ?? (() => {
  const dir = readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().at(-1);
  return dir && `${cache}${dir}/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
})();

const browser = await chromium.launch(exe ? { executablePath: exe } : {});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(`file://${DIR}video.html`);
await page.evaluate(() => window.ready);
await page.waitForTimeout(500);
const stage = await page.$('#stage');

async function frame(t, path) {
  await page.evaluate((t) => window.render(t), t);
  await stage.screenshot({ path });
}

const stillsArg = process.argv.indexOf('--stills');
if (stillsArg > 0) {
  mkdirSync(`${DIR}work/stills`, { recursive: true });
  for (const t of process.argv[stillsArg + 1].split(',').map(Number)) await frame(t, `${DIR}work/stills/t${t.toFixed(2)}.png`);
} else {
  const frames = `${DIR}work/frames/`;
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  for (let i = 0; i < FPS * DURATION; i++) {
    await frame(i / FPS, `${frames}${String(i).padStart(4, '0')}.png`);
    if (i % 60 === 0) console.log(`frame ${i}`);
  }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${frames}%04d.png`, '-i', `${DIR}work/music.wav`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS),
    '-c:a', 'aac', '-b:a', '192k', '-t', String(DURATION), '-movflags', '+faststart', `${DIR}work/brag-raw.mp4`], { stdio: 'inherit' });
  console.log('wrote work/brag-raw.mp4');
}
await browser.close();
