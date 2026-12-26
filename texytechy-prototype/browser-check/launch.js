'use strict';
// Shared headless Chromium launcher for the OPTIONAL browser checks.
//
// This tooling does not download, bundle or install any browser or video
// binary. It drives a Chromium-family browser that the operator provides,
// given by its executable path in the environment variable TEXY_CHROMIUM_PATH
// (for example a locally installed Google Chrome, Chromium or Microsoft Edge).
// When no browser is provided, launch() throws BrowserUnavailableError and the
// checks report themselves as UNAVAILABLE instead of passing or failing.
//
// Everything stays local: any request that is not a file:// or data: URL is
// aborted and recorded, and Content-Security-Policy violations are recorded.
const path = require('node:path');
const fs = require('node:fs');

const PROTO = path.resolve(__dirname, '..');

class BrowserUnavailableError extends Error {}

function browserPath() {
  const p = process.env.TEXY_CHROMIUM_PATH;
  if (!p) {
    throw new BrowserUnavailableError('TEXY_CHROMIUM_PATH is not set. Provide the path to an installed Chromium-family browser executable.');
  }
  if (!fs.existsSync(p)) {
    throw new BrowserUnavailableError('TEXY_CHROMIUM_PATH does not exist: ' + p);
  }
  return p;
}

async function launch() {
  const executablePath = browserPath();
  let chromium;
  try {
    ({ chromium } = require('playwright-core'));
  } catch (err) {
    throw new BrowserUnavailableError('playwright-core is not installed. Run npm ci in browser-check/ first.');
  }
  return chromium.launch({ executablePath, headless: true });
}

function pageUrl(file) {
  return 'file://' + path.join(PROTO, file);
}

function newLog() {
  return { externalRequests: [], consoleErrors: [], pageErrors: [], cspViolations: [] };
}

async function guardContext(context, log) {
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith('file://') || url.startsWith('data:')) { return route.continue(); }
    log.externalRequests.push(url);
    return route.abort();
  });
  // Record every CSP violation the page reports (in addition to console text).
  await context.exposeBinding('__texyCspViolation', (_src, info) => { log.cspViolations.push(info); });
  await context.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      window.__texyCspViolation(location.pathname.split('/').pop() + ': ' + e.violatedDirective + ' ' + e.blockedURI);
    });
  });
}

function watchPage(page, log, label) {
  page.on('console', (msg) => {
    if (msg.type() === 'error' || /Refused to|Content Security Policy/.test(msg.text())) {
      log.consoleErrors.push(label + ': ' + msg.text());
    }
  });
  page.on('pageerror', (err) => log.pageErrors.push(label + ': ' + err.message));
}

module.exports = { launch, pageUrl, guardContext, watchPage, newLog, PROTO, BrowserUnavailableError };
