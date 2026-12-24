// Deterministic frame capture of promo.html?render=<id> -> out/<id>_silent.mp4
// Usage: node record.mjs [id ...]   (FPS env, default 30 for crisp, fast renders)
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer-core';

const FPS = +(process.env.FPS || 30);
const ALL_IDS = ['ng_ranks', 'ng_duel', 'ng_how', 'gl_ranks', 'gl_duel', 'gl_how'];
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ALL_IDS;
const dir = path.dirname(new URL(import.meta.url).pathname);
const OUT = path.join(dir, 'out');
fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--hide-scrollbars', '--force-device-scale-factor=1'],
});
for (const id of ids) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
  await page.goto(`file://${dir}/promo.html?render=${id}`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => window.__ready);
  const dur = await page.evaluate(() => window.__dur);
  const total = Math.round(dur * FPS);
  const out = path.join(OUT, `${id}_silent.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let f = 0; f < total; f++) {
    await page.evaluate(t => window.__seek(t), f / FPS);
    const buf = await page.screenshot({ type: 'jpeg', quality: 92, optimizeForSpeed: true });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (f % 120 === 0) console.log(`${id} ${f}/${total} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  console.log(`done ${out}`);
  await page.close();
}
await browser.close();
