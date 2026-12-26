'use strict';
// Shared headless Chromium launcher for the optional browser checks.
// Uses the Chromium build shipped inside the @sparticuz/chromium npm package
// (no separate browser download). Everything stays local: any request that is
// not a file:// URL is aborted and recorded.
const path = require('node:path');
const fs = require('node:fs');

const PROTO = path.resolve(__dirname, '..');
const TMP = path.join(__dirname, '.tmp');
fs.mkdirSync(TMP, { recursive: true });
process.env.TMPDIR = TMP;
// Ask @sparticuz/chromium to unpack its bundled shared libraries
// (needed on hosts without libnspr4/libnss3). Local effect only.
process.env.AWS_LAMBDA_JS_RUNTIME = process.env.AWS_LAMBDA_JS_RUNTIME || 'nodejs22.x';

const chromiumPkg = require('@sparticuz/chromium').default;
const { chromium } = require('playwright-core');

// Drop flags that relax browser security; we want the page CSP enforced.
const DROP = new Set(['--disable-web-security', '--allow-running-insecure-content']);

async function launch() {
  const executablePath = await chromiumPkg.executablePath();
  // The bundled fonts.conf only lists /tmp/fonts, which may not be writable.
  // Point fontconfig at the fonts unpacked into our local TMPDIR instead.
  const conf = path.join(TMP, 'fonts.local.conf');
  fs.writeFileSync(conf, '<?xml version="1.0"?>\n<!DOCTYPE fontconfig SYSTEM "fonts.dtd">\n<fontconfig>\n' +
    '  <dir>' + path.join(TMP, 'fonts') + '</dir>\n  <cachedir>' + path.join(TMP, 'fonts-cache') + '</cachedir>\n</fontconfig>\n');
  process.env.FONTCONFIG_FILE = conf;
  const args = chromiumPkg.args.filter((a) => !DROP.has(a));
  return chromium.launch({ executablePath, args, headless: true });
}

function pageUrl(file) {
  return 'file://' + path.join(PROTO, file);
}

async function guardContext(context, log) {
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith('file://') || url.startsWith('data:')) { return route.continue(); }
    log.externalRequests.push(url);
    return route.abort();
  });
}

function watchPage(page, log, label) {
  page.on('console', (msg) => {
    if (msg.type() === 'error' || /Refused to/.test(msg.text())) {
      log.consoleErrors.push(label + ': ' + msg.text());
    }
  });
  page.on('pageerror', (err) => log.pageErrors.push(label + ': ' + err.message));
}

module.exports = { launch, pageUrl, guardContext, watchPage, PROTO };
