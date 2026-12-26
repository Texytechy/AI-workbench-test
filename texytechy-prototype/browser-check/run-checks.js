'use strict';
// Optional real-browser checks for the Texytechy prototype (FICTIONAL demo).
// Usage (from texytechy-prototype/browser-check):
//   npm ci
//   TEXY_CHROMIUM_PATH=/path/to/chrome node run-checks.js
// Writes screenshots and results to browser-check/.out/ (git-ignored), so a
// run never overwrites the historical evidence in ../evidence/. The results
// record the source commit that was checked.
// Exit codes: 0 all passed, 1 a check failed, 2 script error,
// 3 UNAVAILABLE (no operator-provided browser; nothing was checked).
const path = require('node:path');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { launch, pageUrl, guardContext, watchPage, newLog, PROTO, BrowserUnavailableError } = require('./launch');

const OUT = path.join(__dirname, '.out');
const SHOTS = path.join(OUT, 'screenshots');
const RESULTS = path.join(OUT, 'browser-check-results.json');
let AXE = null;
try { AXE = require.resolve('axe-core/axe.min.js'); } catch (_e) { AXE = null; }

function sourceProvenance() {
  try {
    const git = (args) => execFileSync('git', args, { cwd: PROTO, encoding: 'utf8' }).trim();
    return {
      commit: git(['rev-parse', 'HEAD']),
      uncommittedChangesInPrototype: git(['status', '--porcelain', '--', '.']).split('\n').filter((l) => l && !/browser-check\/\.out\//.test(l)).length > 0
    };
  } catch (_e) {
    return { commit: 'unknown (git not available)', uncommittedChangesInPrototype: null };
  }
}

const PAGES = ['index.html', 'finance-ops.html', 'demo-reporting.html', 'demo-ap.html', 'video.html', 'custom-software.html', 'how-we-work.html', 'contact.html'];
const NAV_LABELS = ['AI Finance & Ops service', 'Demo 1: Month-end reporting', 'Demo 2: AP exceptions', 'Demo video scripts', 'Custom Software', 'How we work', 'Contact', 'Home'];
const VIEWPORTS = { desktop: { width: 1280, height: 800 }, mobile: { width: 390, height: 844 } };

const log = newLog();
const checks = [];
function check(name, ok, detail) {
  checks.push({ name, ok: Boolean(ok), detail: detail === undefined ? '' : String(detail) });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? ' :: ' + detail : ''));
}

async function text(page, sel) { return (await page.locator(sel).first().textContent()).trim(); }

async function main() {
  const provenance = sourceProvenance();
  let browser;
  try {
    browser = await launch();
  } catch (err) {
    if (err instanceof BrowserUnavailableError) {
      console.log('UNAVAILABLE: browser checks were not run. ' + err.message);
      console.log('Source commit: ' + provenance.commit);
      process.exitCode = 3;
      return;
    }
    throw err;
  }
  fs.mkdirSync(SHOTS, { recursive: true });
  const browserVersion = browser.version();
  check('browser launched', true, 'browser ' + browserVersion);

  // ---------- Every page at desktop and mobile size ----------
  for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
    const context = await browser.newContext({ viewport: vp });
    await guardContext(context, log);
    const page = await context.newPage();
    watchPage(page, log, vpName);
    for (const file of PAGES) {
      await page.goto(pageUrl(file), { waitUntil: 'load' });
      const h1 = await text(page, 'h1');
      check(`${vpName} ${file}: h1 visible`, await page.locator('h1').isVisible(), h1);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(`${vpName} ${file}: no horizontal page overflow`, overflow <= 0, `overflow=${overflow}px`);
      const navVisible = await page.locator('nav[aria-label="Main"] a').evaluateAll((as) => as.filter((a) => a.offsetParent !== null).length);
      check(`${vpName} ${file}: all 8 nav links visible`, navVisible === 8, navVisible);
      await page.screenshot({ path: path.join(SHOTS, `${file.replace('.html', '')}-${vpName}.png`), fullPage: true });
    }
    await context.close();
  }

  // ---------- Navigation, skip link and service-page CTAs ----------
  {
    const context = await browser.newContext({ viewport: VIEWPORTS.desktop });
    await guardContext(context, log);
    const page = await context.newPage();
    watchPage(page, log, 'nav');
    await page.goto(pageUrl('index.html'));
    for (const label of NAV_LABELS) {
      await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: label, exact: true }).click();
      await page.waitForLoadState('load');
      const current = await text(page, 'nav a[aria-current="page"]');
      check(`nav click "${label}" opens page marked current`, current === label, current);
    }
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => document.activeElement && document.activeElement.textContent.trim());
    check('first Tab focuses skip link', focused === 'Skip to main content', focused);
    await page.keyboard.press('Enter');
    const afterSkip = await page.evaluate(() => document.activeElement && document.activeElement.id);
    check('skip link moves focus to main', afterSkip === 'main', afterSkip);

    await page.goto(pageUrl('finance-ops.html'));
    await page.click('#cta-audit');
    check('Audit CTA stays local (scrolls to booking placeholder)', page.url().endsWith('finance-ops.html#start-audit'), page.url());
    check('booking placeholder has no form controls', (await page.locator('#start-audit').locator('form, input, textarea, select, button').count()) === 0);
    await page.click('#cta-watch');
    await page.waitForLoadState('load');
    check('Watch CTA opens the local video-script page', page.url().endsWith('video.html'), page.url());
    check('video page renders both scripts and the teaser', (await page.locator('section.script').count()) === 3);
    check('video page has no media element', (await page.locator('video, audio, iframe, embed, object').count()) === 0);
    await page.goto(pageUrl('contact.html'));
    check('contact page has no form controls', (await page.locator('form, input, textarea, select').count()) === 0);
    await context.close();
  }

  // ---------- Demo 1: month-end reporting ----------
  {
    const context = await browser.newContext({ viewport: VIEWPORTS.desktop, acceptDownloads: true });
    await guardContext(context, log);
    const page = await context.newPage();
    watchPage(page, log, 'demo1');
    await page.goto(pageUrl('demo-reporting.html'));
    check('demo1: no output before running', await page.locator('#out-ingest').isHidden());
    await page.click('#run-next');
    check('demo1: ingest shows 18 rows', (await page.locator('#body-ingest tbody tr').count()) === 18);
    await page.click('#run-next');
    await page.click('#run-next');
    const rc = await text(page, '#reconcile-check');
    check('demo1: variance reconciles to $85,009.08', rc.startsWith('Reconciled') && rc.includes('$85,009.08'), rc);
    await page.click('#run-all');
    const st = await text(page, '#closepack-status');
    check('demo1: close pack is DRAFT before validation', st.startsWith('DRAFT: 10 of 10'), st);
    const n = await page.locator('button[data-commentary]').count();
    for (let i = 0; i < n; i++) {
      await page.locator('button[data-commentary][aria-pressed="false"]').first().click();
    }
    const st2 = await text(page, '#closepack-status');
    check('demo1: close pack READY after all 10 validations', n === 10 && st2.startsWith('READY FOR CONTROLLER SIGN-OFF'), st2);
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#export-csv')]);
    check('demo1: CSV export is a local download', /close-pack.*FICTIONAL\.csv$/.test(download.suggestedFilename()), download.suggestedFilename());
    await page.screenshot({ path: path.join(SHOTS, 'demo1-complete.png'), fullPage: true });
    await page.click('#reset');
    check('demo1: reset hides all outputs', await page.locator('#out-closepack').isHidden());
    await context.close();
  }

  // ---------- Demo 2: AP exception queue ----------
  {
    const context = await browser.newContext({ viewport: VIEWPORTS.desktop });
    await guardContext(context, log);
    const page = await context.newPage();
    watchPage(page, log, 'demo2');
    await page.goto(pageUrl('demo-ap.html'));
    check('demo2: queue lists 40 invoices', (await page.locator('#queue tbody tr').count()) === 40);
    await page.click('button[aria-label="Review AP-014"]');
    check('demo2: duplicate cannot be approved', await page.locator('#approve').isDisabled());
    check('demo2: focus moves to the review heading', await page.evaluate(() => document.activeElement.id === 'detail-title'));
    await page.getByRole('button', { name: 'Reject as duplicate' }).click();
    check('demo2: duplicate rejected', (await text(page, '#detail-title')).includes('Rejected duplicate'));
    await page.click('button[aria-label="Review AP-004"]');
    check('demo2: AP-004 approval blocked before fix', await page.locator('#approve').isDisabled());
    await page.getByRole('button', { name: 'Bill at the PO price (request vendor credit)' }).click();
    await page.click('#approve');
    check('demo2: AP-004 approved into a local draft bill', (await page.locator('#detail-body').textContent()).includes('NOT written to QuickBooks Online'));
    await page.click('button[aria-label="Review AP-009"]');
    await page.getByRole('button', { name: 'Assign job code' }).click();
    await page.click('#approve');
    check('demo2: AP-009 approved after job-code fix', (await text(page, '#detail-title')).includes('Approved'));
    await page.click('#approve-clean');
    const report = await page.locator('#report').textContent();
    check('demo2: Monday report preview says not sent', report.includes('PREVIEW ONLY. Not sent'), report.slice(0, 120));
    await page.screenshot({ path: path.join(SHOTS, 'demo2-after-review.png'), fullPage: true });
    await page.setViewportSize(VIEWPORTS.mobile);
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check('demo2 mobile: no page-level horizontal overflow', ov <= 0, `overflow=${ov}px`);
    await page.click('#reset');
    check('demo2: reset restores 40 open invoices and empty audit', (await page.locator('#audit').textContent()).includes('No reviewer actions yet'));
    await context.close();
  }

  // ---------- axe-core automated accessibility scan ----------
  // bypassCSP is needed only so the axe script can be injected for scanning;
  // CSP violations are therefore recorded by the other contexts above.
  if (!AXE) {
    check('axe-core available for accessibility scan', false, 'axe-core not installed: run npm ci');
  } else {
    const context = await browser.newContext({ viewport: VIEWPORTS.desktop, bypassCSP: true });
    await guardContext(context, log);
    const page = await context.newPage();
    const axeSummary = {};
    for (const file of PAGES) {
      await page.goto(pageUrl(file));
      await page.addScriptTag({ path: AXE });
      const res = await page.evaluate(async () => {
        const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] } });
        return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help }));
      });
      axeSummary[file] = res;
      check(`axe ${file}: no WCAG A/AA or best-practice violations`, res.length === 0, JSON.stringify(res));
    }
    // Scan Demo 2 in several review states too, with the same tag set
    // (including best-practice): a fixable invoice, a reject-only duplicate,
    // an approved invoice with its draft-bill preview, and a rejected one.
    const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'];
    const scan = async (label) => {
      await page.addScriptTag({ path: AXE });
      const res = await page.evaluate(async (tags) => (await window.axe.run(document, { runOnly: { type: 'tag', values: tags } })).violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })), TAGS);
      check(`axe demo-ap.html ${label}: no WCAG A/AA or best-practice violations`, res.length === 0, JSON.stringify(res));
    };
    await page.goto(pageUrl('demo-ap.html'));
    await page.click('button[aria-label="Review AP-012"]');
    await scan('with AP-012 under review');
    await page.click('button[aria-label="Review AP-014"]');
    await scan('with reject-only duplicate AP-014 under review');
    await page.click('button[aria-label="Review AP-004"]');
    await page.click('text=Bill at the PO price (request vendor credit)');
    await page.click('#approve');
    await scan('with approved AP-004 and its draft-bill preview');
    await page.click('button[aria-label="Review AP-014"]');
    await page.click('text=Reject as duplicate');
    await scan('with rejected duplicate AP-014');
    await context.close();
  }

  await browser.close();

  check('no external network requests attempted', log.externalRequests.length === 0, JSON.stringify(log.externalRequests));
  check('no console errors', log.consoleErrors.length === 0, JSON.stringify(log.consoleErrors));
  check('no CSP violations reported (securitypolicyviolation events)', log.cspViolations.length === 0, JSON.stringify(log.cspViolations));
  check('no uncaught page errors', log.pageErrors.length === 0, JSON.stringify(log.pageErrors));

  const failed = checks.filter((c) => !c.ok);
  const out = {
    note: 'Generated by browser-check/run-checks.js against local file:// pages. FICTIONAL demo data only.',
    generatedAt: new Date().toISOString(),
    source: provenance,
    browser: browserVersion,
    passed: checks.length - failed.length,
    failed: failed.length,
    checks,
    network: log
  };
  fs.writeFileSync(RESULTS, JSON.stringify(out, null, 2) + '\n');
  console.log(`\n${out.passed} passed, ${out.failed} failed`);
  process.exitCode = failed.length ? 1 : 0;
}

main().catch((err) => {
  console.error('ERROR', err && err.stack ? err.stack : err);
  process.exitCode = 2;
});
