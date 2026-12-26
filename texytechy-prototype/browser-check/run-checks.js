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

const PAGES = ['index.html', 'custom-software.html', 'finance-ops.html', 'how-we-work.html', 'demo.html', 'contact.html'];
const VIEWPORTS = { desktop: { width: 1280, height: 800 }, mobile: { width: 390, height: 844 } };

const log = newLog();
const checks = [];
function check(name, ok, detail) {
  checks.push({ name, ok: Boolean(ok), detail: detail === undefined ? '' : String(detail) });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? ' :: ' + detail : ''));
}

async function text(page, sel) { return (await page.locator(sel).first().textContent()).trim(); }
async function rowCount(page, panel) { return page.locator(`#${panel} tbody tr[data-ref]`).count(); }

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
      check(`${vpName} ${file}: all 6 nav links visible`, navVisible === 6, navVisible);
      const name = `${file.replace('.html', '')}-${vpName}.png`;
      await page.screenshot({ path: path.join(SHOTS, name), fullPage: true });
    }
    await context.close();
  }

  // ---------- Navigation by clicking ----------
  {
    const context = await browser.newContext({ viewport: VIEWPORTS.desktop });
    await guardContext(context, log);
    const page = await context.newPage();
    watchPage(page, log, 'nav');
    await page.goto(pageUrl('index.html'));
    const labels = ['Custom Software', 'AI Finance & Ops Integration', 'How we work', 'Demo dashboard (fictional)', 'Contact', 'Home'];
    for (const label of labels) {
      await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: label, exact: true }).click();
      await page.waitForLoadState('load');
      const current = await text(page, 'nav a[aria-current="page"]');
      check(`nav click "${label}" opens page marked current`, current === label, current);
    }
    // Skip link is the first focusable element and moves focus to main.
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => document.activeElement && document.activeElement.textContent.trim());
    check('first Tab focuses skip link', focused === 'Skip to main content', focused);
    await page.screenshot({ path: path.join(SHOTS, 'home-skip-link-focus.png') });
    await page.keyboard.press('Enter');
    const afterSkip = await page.evaluate(() => document.activeElement && document.activeElement.id);
    check('skip link moves focus to main', afterSkip === 'main', afterSkip);

    // Contact placeholder: nothing to submit.
    await page.goto(pageUrl('contact.html'));
    const controls = await page.locator('form, input, textarea, select').count();
    check('contact page has no form controls', controls === 0, controls);
    await context.close();
  }

  // ---------- Dashboard interactions ----------
  {
    const context = await browser.newContext({ viewport: VIEWPORTS.desktop });
    await guardContext(context, log);
    const page = await context.newPage();
    watchPage(page, log, 'demo');
    await page.goto(pageUrl('demo.html'));

    const banner = await page.locator('#fictional-banner').isVisible();
    check('FICTIONAL banner visible', banner);
    const metrics = await page.locator('#metrics .metric').allTextContents();
    const m = metrics.join(' | ');
    check('metrics: ledger total $5,588.75', m.includes('Ledger total (fictional)$5,588.75'), m);
    check('metrics: payments total $5,490.45', m.includes('Payments total (fictional)$5,490.45'));
    check('metrics: spreadsheet total $5,613.75', m.includes('Spreadsheet total (fictional)$5,613.75'));
    check('metrics: 8 of 13 matched', m.includes('Matched records (fictional)8 of 13'));
    check('metrics: 5 exceptions', m.includes('Exceptions to review (fictional)5'));
    check('metrics: unreconciled $208.30', m.includes('Unreconciled variance (fictional)$208.30'));
    check('every metric labelled fictional', metrics.every((t) => t.includes('(fictional)')), metrics.length);

    check('reconciliation shows 13 rows', (await rowCount(page, 'panel-recon')) === 13);
    const foot = await page.locator('#panel-recon tfoot').textContent();
    check('reconciliation footer totals match metrics', foot.includes('$5,588.75') && foot.includes('$5,490.45') && foot.includes('$5,613.75') && foot.includes('$208.30'), foot.replace(/\s+/g, ' '));
    await page.screenshot({ path: path.join(SHOTS, 'demo-01-overview.png'), fullPage: true });

    await page.selectOption('#filter-status', 'missing');
    check('status=missing filter shows 2 rows', (await rowCount(page, 'panel-recon')) === 2);
    const missingFoot = await page.locator('#panel-recon tfoot').textContent();
    check('missing filter footer variance $141.50', missingFoot.includes('$141.50'), missingFoot.replace(/\s+/g, ' '));
    await page.screenshot({ path: path.join(SHOTS, 'demo-02-filter-missing.png'), fullPage: true });

    await page.selectOption('#filter-status', 'all');
    await page.selectOption('#filter-month', '2026-11');
    check('month=2026-11 shows 6 rows', (await rowCount(page, 'panel-recon')) === 6);
    await page.click('#filter-reset');
    await page.fill('#filter-query', 'inv-1004');
    check('search "inv-1004" shows 1 row', (await rowCount(page, 'panel-recon')) === 1);
    check('result count announced', (await text(page, '#result-count')) === 'Showing 1 of 13 fictional records in this view.');
    // Payments tab searches the payment entry text (TEX-793 finding 4).
    await page.click('#filter-reset');
    await page.click('#tab-payments');
    await page.fill('#filter-query', 'check deposit');
    check('Payments tab: search "check deposit" shows INV-1009', (await rowCount(page, 'panel-payments')) === 1 &&
      (await page.locator('#panel-payments tbody tr[data-ref="INV-1009"]').count()) === 1);
    await page.click('#tab-recon');
    await page.fill('#filter-query', 'zzz-no-match');
    check('no-match search shows empty message', (await page.locator('#panel-recon tbody').textContent()).includes('No fictional records match'));
    await page.click('#filter-reset');

    // View buttons are at least 44x44 CSS px (TEX-793 finding 4).
    const box = await page.locator('#panel-recon button[data-ref="INV-1004"]').boundingBox();
    check('View button target is at least 44x44px', box && box.width >= 44 && box.height >= 44, box && `${box.width}x${box.height}`);

    // Record detail
    await page.click('#panel-recon button[data-ref="INV-1004"]');
    const dlgOpen = await page.locator('#detail').evaluate((d) => d.open);
    check('detail dialog opens', dlgOpen);
    const title = await text(page, '#detail-title');
    check('detail title shows mismatch', title === 'INV-1004: Amount mismatch (FICTIONAL)', title);
    const body = await page.locator('#detail-body').textContent();
    check('detail shows $1.80 difference and three sources', body.includes('$1.80') && body.includes('$159.75') && body.includes('$157.95'), body.replace(/\s+/g, ' ').slice(0, 200));
    check('focus moves into dialog', await page.evaluate(() => document.activeElement.id === 'detail-close'));
    await page.click('#detail-review');
    check('mark reviewed is labelled simulated', (await text(page, '#detail-status')).includes('simulated'));
    await page.screenshot({ path: path.join(SHOTS, 'demo-03-record-detail.png') });
    await page.keyboard.press('Escape');
    check('Escape closes dialog', !(await page.locator('#detail').evaluate((d) => d.open)));
    const back = await page.evaluate(() => document.activeElement.getAttribute('data-ref'));
    check('focus returns to the View button', back === 'INV-1004', back);
    check('row shows reviewed (simulated)', (await page.locator('#panel-recon tr[data-ref="INV-1004"]').textContent()).includes('Reviewed (simulated)'));

    // Missing record detail
    await page.click('#panel-recon button[data-ref="INV-1011"]');
    const body2 = await page.locator('#detail-body').textContent();
    check('missing record detail says not found', (body2.match(/Not found in this source/g) || []).length === 2, body2.replace(/\s+/g, ' ').slice(0, 160));
    await page.click('#detail-close');

    // Tabs by keyboard and their totals
    await page.focus('#tab-recon');
    await page.keyboard.press('ArrowRight');
    check('ArrowRight selects Bookkeeping tab', (await page.getAttribute('#tab-ledger', 'aria-selected')) === 'true');
    check('Bookkeeping panel visible, others hidden', await page.locator('#panel-ledger').isVisible() && !(await page.locator('#panel-recon').isVisible()));
    check('Bookkeeping footer total $5,588.75 over 12 entries', (await page.locator('#panel-ledger tfoot').textContent()).includes('$5,588.75') && (await rowCount(page, 'panel-ledger')) === 12);
    await page.screenshot({ path: path.join(SHOTS, 'demo-04-bookkeeping-tab.png'), fullPage: true });
    await page.keyboard.press('ArrowRight');
    check('Payments footer total $5,490.45', (await page.locator('#panel-payments tfoot').textContent()).includes('$5,490.45'));
    await page.keyboard.press('End');
    check('End selects Spreadsheet; total $5,613.75', (await page.getAttribute('#tab-sheet', 'aria-selected')) === 'true' && (await page.locator('#panel-sheet tfoot').textContent()).includes('$5,613.75'));
    await page.keyboard.press('Home');
    check('Home returns to Reconciliation tab', (await page.getAttribute('#tab-recon', 'aria-selected')) === 'true');

    await page.click('#rerun');
    const live = await text(page, '#live-status');
    check('simulated re-run announces local-only result', live.includes('No systems were contacted') && live.includes('13 fictional records'), live);
    await page.screenshot({ path: path.join(SHOTS, 'demo-05-simulated-rerun.png') });

    // Mobile dashboard: table scrolls inside its wrapper, page itself does not overflow.
    await page.setViewportSize(VIEWPORTS.mobile);
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check('mobile dashboard: no page-level horizontal overflow', ov <= 0, `overflow=${ov}px`);
    await page.click('#panel-recon button[data-ref="INV-1012"]');
    await page.screenshot({ path: path.join(SHOTS, 'demo-06-mobile-detail.png') });
    await page.keyboard.press('Escape');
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
    // Scan the open dialog state too.
    await page.goto(pageUrl('demo.html'));
    await page.click('#panel-recon button[data-ref="INV-1006"]');
    await page.addScriptTag({ path: AXE });
    const dlgRes = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })));
    check('axe demo.html with dialog open: no WCAG A/AA violations', dlgRes.length === 0, JSON.stringify(dlgRes));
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
