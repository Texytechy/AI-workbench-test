'use strict';
// Static checks over the prototype's HTML, CSS and JS files (read as text).
// They do not render pages; browser behaviour is checked separately in
// browser-check/, which needs an operator-provided browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const PAGES = {
  'index.html': 'Home',
  'finance-ops.html': 'AI Finance &amp; Ops service',
  'demo-reporting.html': 'Demo 1: Month-end reporting',
  'demo-ap.html': 'Demo 2: AP exceptions',
  'video.html': 'Demo video scripts',
  'custom-software.html': 'Custom Software',
  'how-we-work.html': 'How we work',
  'contact.html': 'Contact'
};
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ASSETS = fs.readdirSync(path.join(ROOT, 'assets')).map((f) => 'assets/' + f);
const SHIPPED = [...Object.keys(PAGES), ...ASSETS];
const text = (html) => html.replace(/<meta http-equiv[^>]+>/, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/\s+/g, ' ');

test('all eight pages have lang, viewport, title, one h1, main landmark and skip link', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    assert.match(html, /^<!DOCTYPE html>/i, page);
    assert.match(html, /<html lang="en">/, page);
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/, page);
    assert.match(html, /<title>[^<]+<\/title>/, page);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, page + ' h1 count');
    assert.match(html, /<main id="main"/, page);
    assert.match(html, /class="skip-link" href="#main"/, page);
  }
});

test('every page has the full nav and marks only itself as current; the old demo page is gone', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    for (const [target, label] of Object.entries(PAGES)) {
      const current = target === page ? ' aria-current="page"' : '';
      assert.ok(html.includes(`<a href="${target}"${current}>${label}</a>`), `${page} -> ${target}`);
    }
    assert.equal((html.match(/aria-current="page"/g) || []).length, 1, page);
    assert.doesNotMatch(html, /demo\.html"/, page + ' links the removed demo.html');
  }
  assert.equal(fs.existsSync(path.join(ROOT, 'demo.html')), false);
});

test('all local links, anchors and scripts resolve', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const ref = m[1];
      if (ref.startsWith('#')) { assert.ok(html.includes(`id="${ref.slice(1)}"`), `${page} anchor ${ref}`); continue; }
      assert.ok(fs.existsSync(path.join(ROOT, ref)), `${page} -> ${ref}`);
    }
  }
  for (const f of ASSETS.filter((a) => a.endsWith('.js'))) {
    // Every JS asset is used by some page or by the tests/tools.
    const used = Object.keys(PAGES).some((p) => read(p).includes(`src="${f}"`));
    assert.ok(used, f + ' is loaded by a page');
  }
});

test('local-only: no external URLs, network APIs, storage, trackers, contact links or secrets in shipped files', () => {
  for (const f of SHIPPED) {
    const t = read(f);
    assert.doesNotMatch(t, /https?:\/\//i, f + ' external URL');
    assert.doesNotMatch(t, /\/\/[a-z0-9.-]+\.[a-z]{2,}\//i, f + ' protocol-relative URL');
    assert.doesNotMatch(t, /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts|serviceWorker|postMessage|window\.open)\b/, f + ' network/messaging API');
    assert.doesNotMatch(t, /\b(localStorage|sessionStorage|indexedDB|document\.cookie|caches)\b/, f + ' storage');
    assert.doesNotMatch(t, /google-analytics|gtag|googletagmanager|facebook|hotjar|segment\.io|plausible|stripe\.com|js\.stripe|calendly\.com|youtube\.com|youtu\.be|loom\.com|vimeo\.com/i, f + ' third-party service');
    assert.doesNotMatch(t, /mailto:|tel:/i, f + ' contact link');
    assert.doesNotMatch(t, /\b(api[_-]?key|secret|password|token|client[_-]?secret)\b\s*[:=]/i, f + ' secret-like assignment');
    assert.doesNotMatch(t, /\b(intuit|quickbooks\.com|xero\.com|powerbi\.com|sharepoint\.com|amazonaws)\b/i, f + ' service hostname');
  }
});

test('no forms or input submission; CSP blocks network, forms, frames and media on every page', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    assert.doesNotMatch(html, /<form[\s>]/i, page + ' has a form');
    assert.doesNotMatch(html, /\saction=|type="submit"|<input|<textarea/i, page + ' has a submission control');
    for (const d of ["connect-src 'none'", "form-action 'none'", "frame-src 'none'", "object-src 'none'", "media-src 'none'", "script-src 'self'"]) {
      assert.ok(html.includes(d), page + ' CSP ' + d);
    }
  }
  for (const f of ASSETS.filter((a) => a.endsWith('.js'))) {
    assert.doesNotMatch(read(f), /\.submit\(|new FormData|createElement\('(form|input|textarea|iframe|script)'\)/, f);
  }
});

test('service page (roadmap 5.3): exact hero, CTAs, both demos, three workflows, targets not connected', () => {
  const html = read('finance-ops.html');
  const t = text(html);
  assert.match(html, /<h1 id="page-title">Automate Complex Month-End Reporting &amp; Finance Workflows&mdash;Without Losing Human Control<\/h1>/);
  assert.match(html, /<a class="button" id="cta-watch" href="video.html">Watch 2-Minute Demo<\/a>/);
  assert.match(html, /<a class="button secondary" id="cta-audit" href="#start-audit">Start a USD 1,500 Audit<\/a>/);
  assert.match(t, /The demo video has not been recorded yet/);
  assert.match(t, /nothing is booked, paid or sent/);
  assert.ok(html.includes('href="demo-reporting.html"') && html.includes('href="demo-ap.html"'));
  assert.equal((html.match(/<ol class="flow before">/g) || []).length, 2, 'before diagrams for both demos');
  assert.equal((html.match(/<ol class="flow after">/g) || []).length, 2, 'after diagrams for both demos');
  for (const w of ['Management Reporting', 'Complex AP / Job-Costing', 'Contract / SOW Intelligence']) { assert.ok(html.includes(`<h3>${w}</h3>`), w); }
  for (const e of ['QuickBooks Online (QBO)', 'Xero', 'SQL databases', 'Power BI', 'SharePoint']) { assert.ok(html.includes(`<li>${e}</li>`), e); }
  assert.match(t, /Proposed integration targets \(not connected\)/);
  assert.match(t, /None of them is connected to this prototype and no integration has been built or tested/);
  assert.doesNotMatch(t, /\b(integrates with|connected to (QBO|Xero|QuickBooks|Power BI|SharePoint)|seamless|live sync)\b/i);
  assert.match(t, /CFOs, CAS firms and job- or document-heavy small businesses/);
});

test('service page: static pricing, exclusions, security/FAQ and draft legal placeholders', () => {
  const t = text(read('finance-ops.html'));
  assert.match(t, /Audit USD 1,500 One-time/);
  assert.match(t, /Build USD 6,000–15,000/);
  assert.match(t, /Retainer USD 1,250–2,500 per month/);
  assert.match(t, /There is no checkout, payment link or online payment on this site\./);
  for (const ex of ['beyond those named in the agreed statement of work', 'Historical cleanup', "Changes to the client's ERP or chart of accounts", 'Autonomous final posting', 'Non-English, on-site, or protected health information (PHI) work']) {
    assert.ok(t.includes(ex), ex);
  }
  assert.match(t, /When a value has low extraction confidence.*goes to a review queue/);
  assert.match(t, /depends on an approved provider and account configuration, which has not been set up/);
  for (const d of ['Data Processing Agreement (DPA): DRAFT PLACEHOLDER.', 'Privacy notice: DRAFT PLACEHOLDER.', 'Terms of service: DRAFT PLACEHOLDER.']) { assert.ok(t.includes(d), d); }
  assert.equal((t.match(/Not yet written or legally reviewed\./g) || []).length, 3);
  assert.match(t, /illustrative proposals, not verified customer results/);
});

test('service page: booking placeholder with five questions and nothing to enter', () => {
  const html = read('finance-ops.html');
  const from = html.indexOf('id="start-audit"');
  assert.ok(from > 0, 'booking section exists');
  // End at the booking section's own closing tag so the slice can never span
  // later sections (About, or the internal research notes).
  const sec = html.slice(from, html.indexOf('</section>', from));
  assert.doesNotMatch(sec, /<section\b|company-title|ceo-review-research/);
  assert.match(sec, /Booking is not available in this prototype/);
  assert.match(sec, /nothing on this page is submitted or collected/);
  const qs = sec.slice(sec.indexOf('<ol'), sec.indexOf('</ol>'));
  assert.equal((qs.match(/<li>/g) || []).length, 5);
  assert.doesNotMatch(sec, /<(input|select|textarea|button|form)\b/i);
});

test('copy avoids unsupported claims; claim words appear only inside explicit disclaimers', () => {
  const banned = /\b(guarantee\w*|testimonials?|certified|certifications?|SOC ?2|ISO ?27001|HIPAA|GDPR[- ]compliant|awards?|trusted by|our clients say|proven|best-in-class|ROI|monitoring|24\/7)\b|\d+(\.\d+)?\s*%/gi;
  for (const page of Object.keys(PAGES)) {
    const t = text(read(page));
    for (const hit of t.matchAll(banned)) {
      const around = t.slice(Math.max(0, hit.index - 160), hit.index + 80);
      assert.match(around, /makes no claims|not a commitment|No results are promised|not commitments or customer results|illustrative/i, `${page}: "${hit[0]}" in "${around}"`);
    }
  }
  // Demo scripts: no percentage literals in copy outside the formatter, no claim words.
  for (const f of ['assets/ap-ui.js', 'assets/reporting-ui.js', 'assets/video-scripts.js']) {
    assert.doesNotMatch(read(f), /\b(guarantee\w*|certified|proven|trusted by)\b/i, f);
  }
  assert.match(read('index.html'), /Texytechy Ventures LLC builds custom proprietary software and AI-powered finance and operations integrations that help small businesses automate their work and see their numbers clearly\./);
});

test('demo pages are labelled FICTIONAL and say what is simulated', () => {
  const d1 = text(read('demo-reporting.html'));
  assert.match(d1, /FICTIONAL DEMO DATA\./);
  assert.match(d1, /No accounting system, Power BI, AI model or other service is connected or called/);
  assert.match(d1, /SIMULATED AI DRAFT: fixed templates, no model/);
  assert.match(d1, /Local HTML mock representing the planned Power BI output/);
  for (const s of ['ingest', 'normalize', 'variance', 'draft', 'dashboard', 'closepack']) { assert.ok(read('demo-reporting.html').includes(`id="out-${s}"`), s); }
  const d2 = text(read('demo-ap.html'));
  assert.match(d2, /FICTIONAL DEMO DATA\./);
  assert.match(d2, /Inbound email, S3 uploads and scanned paper are SIMULATED, with no files, images or OCR/);
  assert.match(d2, /Nothing is written to QuickBooks Online or any other system/);
  assert.match(d2, /What three-way matching compares/);
  assert.match(d2, /duplicates can never be approved/);
});

test('scripts build DOM without innerHTML and never build CSS selectors from data', () => {
  for (const f of ASSETS.filter((a) => a.endsWith('.js'))) {
    const js = read(f);
    assert.doesNotMatch(js, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/, f);
    assert.doesNotMatch(js, /querySelector(All)?\([^)]*\+/, f + ' selector built by concatenation');
    assert.doesNotMatch(js, /querySelector(All)?\(`[^`]*\$\{/, f + ' selector built by template literal');
  }
});

test('the only download is a locally generated Blob (close-pack CSV)', () => {
  const ui = read('assets/ui.js');
  assert.match(ui, /new Blob\(\[text\]/);
  assert.match(ui, /URL\.createObjectURL\(blob\)/);
  const users = ASSETS.filter((f) => /downloadText\(/.test(read(f))).sort();
  assert.deepEqual(users, ['assets/reporting-ui.js', 'assets/ui.js']);
});

test('pages ship no images or media; no aria-hidden real content', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    assert.doesNotMatch(html, /<(img|svg|picture|video|audio|iframe|object|embed|canvas)\b/i, page + ' media element');
    assert.doesNotMatch(html, /<link\b[^>]*rel="(icon|shortcut icon|apple-touch-icon)"/i, page + ' icon link');
    for (const m of html.matchAll(/<([a-z0-9]+)\b[^>]*aria-hidden="true"[^>]*>([^<]*)</gi)) {
      assert.equal(m[2].trim(), '', page + ' aria-hidden element with text');
    }
  }
  assert.doesNotMatch(read('assets/styles.css'), /url\(/i, 'styles.css loads no image or font files');
});

test('interactive controls declare at least 44px targets', () => {
  const css = read('assets/styles.css');
  for (const sel of ['.link-button', '.button', '.button.small', 'summary', '.fix select', '.site-nav a']) {
    const m = css.match(new RegExp('(^|\\n)' + sel.replace(/\./g, '\\.') + '\\s*\\{([^}]*)\\}'));
    assert.ok(m, sel + ' rule exists');
    const h = m[2].match(/min-height:\s*(\d+)px/);
    assert.ok(h && Number(h[1]) >= 44, sel + ' min-height >= 44px');
  }
  for (const m of css.matchAll(/min-height:\s*(\d+)px/g)) { assert.ok(Number(m[1]) >= 44, m[0]); }
});

test('optional browser tooling uses no substitute browser or ffmpeg binaries', () => {
  const pkg = JSON.parse(read('browser-check/package.json'));
  const deps = Object.keys(Object.assign({}, pkg.dependencies, pkg.devDependencies));
  assert.deepEqual(deps.sort(), ['axe-core', 'playwright-core']);
  for (const f of ['browser-check/launch.js', 'browser-check/run-checks.js', 'browser-check/package-lock.json']) {
    assert.doesNotMatch(read(f), /sparticuz|ffmpeg/i, f);
  }
  assert.equal(fs.existsSync(path.join(ROOT, 'browser-check', 'walkthrough.js')), false);
  const checks = read('browser-check/run-checks.js');
  for (const p of Object.keys(PAGES)) { assert.ok(checks.includes(`'${p}'`), 'browser checks cover ' + p); }
});
