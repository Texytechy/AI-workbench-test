'use strict';
// Static checks over the prototype's HTML, CSS and JS files. These read the
// files as text; browser behaviour is checked separately in browser-check/.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const PAGES = {
  'index.html': 'Home',
  'custom-software.html': 'Custom Software',
  'finance-ops.html': 'AI Finance &amp; Ops Integration',
  'how-we-work.html': 'How we work',
  'demo.html': 'Demo dashboard (fictional)',
  'contact.html': 'Contact'
};
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const SHIPPED = [
  ...Object.keys(PAGES),
  'assets/styles.css', 'assets/reconcile.js', 'assets/demo-data.js', 'assets/dashboard.js'
];

test('all six pages exist with lang, viewport, title and exactly one h1', () => {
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

test('every page has the full nav, and marks only itself as current', () => {
  for (const [page, label] of Object.entries(PAGES)) {
    const html = read(page);
    for (const [target, tLabel] of Object.entries(PAGES)) {
      const current = target === page ? ' aria-current="page"' : '';
      assert.ok(html.includes(`<a href="${target}"${current}>${tLabel}</a>`), `${page} -> ${target}`);
    }
    assert.equal((html.match(/aria-current="page"/g) || []).length, 1, page);
    assert.ok(label);
  }
});

test('all local links and assets resolve to existing files', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
    for (const ref of refs) {
      if (ref.startsWith('#')) {
        assert.ok(html.includes(`id="${ref.slice(1)}"`), `${page} anchor ${ref}`);
        continue;
      }
      assert.ok(fs.existsSync(path.join(ROOT, ref)), `${page} -> ${ref}`);
    }
  }
});

test('no external URLs, trackers, network calls or storage in shipped files', () => {
  for (const f of SHIPPED) {
    const text = read(f);
    assert.doesNotMatch(text, /https?:\/\//i, f + ' external URL');
    assert.doesNotMatch(text, /\/\/[a-z0-9.-]+\.[a-z]{2,}\//i, f + ' protocol-relative URL');
    assert.doesNotMatch(text, /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|EventSource)\b/, f + ' network API');
    assert.doesNotMatch(text, /\b(localStorage|sessionStorage|indexedDB|document\.cookie)\b/, f + ' storage');
    assert.doesNotMatch(text, /google-analytics|gtag|googletagmanager|facebook|hotjar|segment\.io|plausible/i, f + ' tracker');
    assert.doesNotMatch(text, /mailto:|tel:/i, f + ' contact link');
    assert.doesNotMatch(text, /\b(api[_-]?key|secret|password|token)\b\s*[:=]/i, f + ' secret-like assignment');
  }
});

test('no page contains a form, and every page blocks form submission and network via CSP', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    assert.doesNotMatch(html, /<form[\s>]/i, page + ' has a form');
    assert.doesNotMatch(html, /\saction=/i, page + ' has an action attribute');
    assert.match(html, /http-equiv="Content-Security-Policy"/, page);
    assert.match(html, /connect-src 'none'/, page);
    assert.match(html, /form-action 'none'/, page);
  }
});

test('contact page is a safe placeholder without contact details', () => {
  const html = read('contact.html');
  assert.match(html, /<h1 id="page-title">Contact \(placeholder\)<\/h1>/);
  assert.match(html, /has no form and does not send, store or collect anything/);
  assert.doesNotMatch(html, /<input|<textarea|<select|<button[^>]*type="submit"/i);
  assert.doesNotMatch(html, /@[a-z0-9-]+\.[a-z]{2,}/i, 'email-like text');
  assert.doesNotMatch(html, /\(?\d{3}\)?[ -.]\d{3}[ -.]\d{4}/, 'phone-like text');
});

test('demo page is prominently labelled FICTIONAL and simulated', () => {
  const html = read('demo.html');
  assert.match(html, /<strong>FICTIONAL DEMO DATA\.<\/strong>/);
  assert.match(html, /Nothing is connected to any real bookkeeping, payment or spreadsheet system/);
  assert.match(html, /SIMULATED in your browser only/);
  assert.match(html, /Re-run reconciliation \(simulated\)/);
  assert.match(html, /Mark as reviewed \(simulated\)/);
  assert.ok((html.match(/class="tag-fictional">FICTIONAL</g) || []).length >= 4, 'FICTIONAL tags');
});

test('demo filters have labels and tabs have ARIA wiring', () => {
  const html = read('demo.html');
  for (const id of ['filter-status', 'filter-month', 'filter-query']) {
    assert.match(html, new RegExp(`<label for="${id}">`), id);
  }
  for (const k of ['recon', 'ledger', 'payments', 'sheet']) {
    assert.match(html, new RegExp(`role="tab" id="tab-${k}" aria-controls="panel-${k}"`), k);
    assert.match(html, new RegExp(`role="tabpanel" id="panel-${k}" aria-labelledby="tab-${k}"`), k);
  }
  assert.match(html, /<dialog id="detail" aria-labelledby="detail-title">/);
});

test('copy avoids unsupported claims (guarantees, testimonials, certifications, invented clients)', () => {
  const banned = /\b(guarantee\w*|testimonials?|certified|certifications?|awards?|trusted by|our clients say|proven|best-in-class|ROI)\b|\d+\s*%/gi;
  for (const page of Object.keys(PAGES)) {
    const text = read(page).replace(/<meta http-equiv[^>]+>/, '');
    for (const hit of text.matchAll(banned)) {
      // Only allowed inside an explicit disclaimer sentence.
      const sentence = text.slice(Math.max(0, hit.index - 120), hit.index + 60);
      assert.match(sentence, /makes no claims|not a commitment|No results are promised/i, `${page}: "${hit[0]}"`);
    }
  }
  assert.match(read('index.html'), /Texytechy Ventures LLC builds custom proprietary software and AI-powered finance and operations integrations that help small businesses automate their work and see their numbers clearly\./);
});

test('dashboard script builds DOM without innerHTML (no injection path)', () => {
  const js = read('assets/dashboard.js');
  assert.doesNotMatch(js, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(/);
});

test('pages ship no images or media (no brand assets were supplied); decorative-only content is not hidden content', () => {
  // The prototype deliberately has no imagery. This fails if an image, icon,
  // background image or media element is added without revisiting this test
  // (and the accessibility review that goes with it).
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    assert.doesNotMatch(html, /<(img|svg|picture|video|audio|iframe|object|embed|canvas)\b/i, page + ' media element');
    assert.doesNotMatch(html, /<link\b[^>]*rel="(icon|shortcut icon|apple-touch-icon)"/i, page + ' icon link');
    // Nothing with real content is hidden from assistive technology.
    for (const m of html.matchAll(/<([a-z0-9]+)\b[^>]*aria-hidden="true"[^>]*>([^<]*)</gi)) {
      assert.equal(m[2].trim(), '', page + ' aria-hidden element with text: ' + m[0]);
    }
  }
  assert.doesNotMatch(read('assets/styles.css'), /url\(/i, 'styles.css loads no image or font files');
});

test('all small interactive controls declare at least 44px targets', () => {
  const css = read('assets/styles.css');
  const block = (sel) => {
    const m = css.match(new RegExp(sel.replace('.', '\\.') + '\\s*\\{([^}]*)\\}'));
    assert.ok(m, sel + ' rule exists');
    return m[1];
  };
  const px = (body, prop) => {
    const m = body.match(new RegExp('(^|[\\s;])' + prop + ':\\s*(\\d+)px'));
    return m ? Number(m[2]) : 0;
  };
  const link = block('.link-button');
  assert.ok(px(link, 'min-height') >= 44, '.link-button min-height');
  assert.ok(px(link, 'min-width') >= 44, '.link-button min-width');
  for (const m of css.matchAll(/min-height:\s*(\d+)px/g)) {
    assert.ok(Number(m[1]) >= 44, 'every px min-height in styles.css is >= 44, found ' + m[0]);
  }
});

test('dashboard does not build CSS selectors from record references', () => {
  const js = read('assets/dashboard.js');
  // A reference containing a quote, bracket or backslash would break such a selector.
  assert.doesNotMatch(js, /querySelector(All)?\([^)]*\+/, 'selector built by string concatenation');
  assert.doesNotMatch(js, /querySelector(All)?\(`[^`]*\$\{/, 'selector built by template literal');
  assert.match(js, /getAttribute\('data-ref'\) === ref/);
});

test('demo explains how month and search filters apply per tab', () => {
  const html = read('demo.html');
  assert.match(html, /<label for="filter-query">Search reference, name or description<\/label>/);
  assert.match(html, /id="filter-help"/);
  assert.match(html, /<select id="filter-month" aria-describedby="filter-help">/);
  assert.match(html, /files each record under its bookkeeping date/);
});

test('optional browser tooling uses no substitute browser or ffmpeg binaries', () => {
  const pkg = JSON.parse(read('browser-check/package.json'));
  const deps = Object.keys(Object.assign({}, pkg.dependencies, pkg.devDependencies));
  assert.deepEqual(deps.sort(), ['axe-core', 'playwright-core']);
  for (const f of ['browser-check/launch.js', 'browser-check/run-checks.js', 'browser-check/package-lock.json']) {
    assert.doesNotMatch(read(f), /sparticuz|ffmpeg/i, f);
  }
  assert.equal(fs.existsSync(path.join(ROOT, 'browser-check', 'walkthrough.js')), false, 'walkthrough.js removed');
});
