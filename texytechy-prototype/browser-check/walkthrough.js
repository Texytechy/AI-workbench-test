'use strict';
// Optional: produce a local walkthrough video of the prototype (FICTIONAL data).
// Playwright's own video recorder needs a separate ffmpeg download that this
// sandbox cannot reach, so this script captures browser frames step by step
// and encodes them with the ffmpeg binary shipped in @ffmpeg-installer/ffmpeg.
// Output: browser-check/.out/walkthrough.mp4 (git-ignored, never published).
const path = require('node:path');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { launch, pageUrl, guardContext } = require('./launch');
const ffmpeg = require('@ffmpeg-installer/ffmpeg').path;

const OUT = path.join(__dirname, '.out');
const FRAMES = path.join(OUT, 'frames');
const FPS = 2;

async function main() {
  fs.rmSync(FRAMES, { recursive: true, force: true });
  fs.mkdirSync(FRAMES, { recursive: true });
  const browser = await launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const blocked = [];
  await guardContext(context, { externalRequests: blocked });
  const page = await context.newPage();
  let n = 0;

  async function caption(textLine) {
    await page.evaluate((t) => {
      let c = document.getElementById('wt-caption');
      if (!c) {
        c = document.createElement('div');
        c.id = 'wt-caption';
        Object.assign(c.style, {
          position: 'fixed', left: '0', right: '0', bottom: '0', zIndex: '9999',
          background: 'rgba(20,33,61,0.92)', color: '#fff', font: '600 18px sans-serif',
          padding: '10px 16px', textAlign: 'center'
        });
        document.body.appendChild(c);
      }
      c.textContent = t;
    }, textLine + '  |  Local prototype, FICTIONAL data, simulated actions');
  }

  async function shot(textLine, seconds) {
    await caption(textLine);
    const frames = Math.max(1, Math.round(seconds * FPS));
    const file = path.join(FRAMES, String(n).padStart(4, '0') + '.png');
    await page.screenshot({ path: file });
    n += 1;
    for (let i = 1; i < frames; i += 1) {
      fs.copyFileSync(file, path.join(FRAMES, String(n).padStart(4, '0') + '.png'));
      n += 1;
    }
  }

  await page.goto(pageUrl('index.html'));
  await shot('Home: company summary and offer', 3);
  await page.mouse.wheel(0, 500);
  await shot('Home: what we do', 2);
  for (const [label, msg] of [
    ['Custom Software', 'Custom Software page'],
    ['AI Finance & Ops Integration', 'AI Finance & Ops Integration page'],
    ['How we work', 'How we work: proposed steps'],
    ['Contact', 'Contact: placeholder, no form, sends nothing']
  ]) {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: label, exact: true }).click();
    await page.waitForLoadState('load');
    await shot(msg, 2.5);
  }
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Demo dashboard (fictional)', exact: true }).click();
  await page.waitForLoadState('load');
  await shot('Demo dashboard: FICTIONAL banner', 3);
  await page.locator('#summary-title').scrollIntoViewIfNeeded();
  await shot('Summary metrics computed from the fictional records', 3);
  await page.locator('#explore-title').scrollIntoViewIfNeeded();
  await shot('Reconciliation view across ledger, payments and spreadsheet', 3);
  await page.selectOption('#filter-status', 'missing');
  await shot('Filter: records missing in a source', 2.5);
  await page.selectOption('#filter-status', 'amount_mismatch');
  await shot('Filter: amount mismatches', 2.5);
  await page.click('#panel-recon button[data-ref="INV-1012"]');
  await shot('Record detail: side-by-side comparison', 3.5);
  await page.click('#detail-review');
  await shot('Mark as reviewed (simulated, nothing saved or sent)', 2.5);
  await page.click('#detail-close');
  await page.click('#filter-reset');
  await page.click('#tab-payments');
  await page.locator('#tablist').scrollIntoViewIfNeeded();
  await shot('Payments view with total', 2.5);
  await page.click('#tab-sheet');
  await shot('Spreadsheet view with total', 2.5);
  await page.click('#tab-recon');
  await page.click('#rerun');
  await page.locator('#rerun').scrollIntoViewIfNeeded();
  await shot('Simulated re-run: computed locally, no systems contacted', 3);

  await browser.close();
  const mp4 = path.join(OUT, 'walkthrough.mp4');
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(FRAMES, '%04d.png'),
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-r', '10', mp4]);
  const size = fs.statSync(mp4).size;
  console.log(JSON.stringify({ video: mp4, frames: n, seconds: n / FPS, bytes: size, blockedExternalRequests: blocked }));
}

main().catch((err) => { console.error('ERROR', err && err.stack ? err.stack : err); process.exitCode = 2; });
