'use strict';
// UI smoke tests: run the real page scripts (in page order) inside node:vm
// against a minimal hand-written DOM stub. This catches script errors and
// checks the click flows and safeguards in the page code. It is NOT a browser:
// it does not render, lay out, apply CSS or check accessibility.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

class Node {
  constructor(doc, tag, text) {
    this.doc = doc; this.tagName = tag ? tag.toUpperCase() : '#text'; this.children = []; this.attrs = {};
    this.listeners = {}; this._text = text || ''; this.style = {}; this.parent = null; this.hidden = false; this._value = undefined;
  }
  get nodeType() { return this.tagName === '#text' ? 3 : 1; }
  get firstChild() { return this.children[0] || null; }
  get id() { return this.attrs.id || ''; }
  set className(v) { this.attrs.class = v; } get className() { return this.attrs.class || ''; }
  set disabled(v) { if (v) { this.attrs.disabled = ''; } else { delete this.attrs.disabled; } }
  get disabled() { return 'disabled' in this.attrs; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); }
  set textContent(v) { this.children.forEach((c) => { c.parent = null; }); this.children = []; this._text = String(v); }
  get value() {
    if (this.tagName === 'SELECT') {
      if (this._value !== undefined) { return this._value; }
      const opts = this.children.filter((c) => c.tagName === 'OPTION');
      const sel = opts.find((o) => 'selected' in o.attrs) || opts[0];
      return sel ? sel.attrs.value : '';
    }
    return this._value === undefined ? (this.attrs.value || '') : this._value;
  }
  set value(v) { this._value = v; }
  appendChild(c) { if (c.parent) { c.parent.removeChild(c); } c.parent = this; this.children.push(c); return c; }
  removeChild(c) { this.children = this.children.filter((x) => x !== c); c.parent = null; return c; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); }
  dispatch(t) { (this.listeners[t] || []).forEach((fn) => fn({ type: t, target: this })); }
  click() { if (this.disabled) { return; } if (this.tagName === 'A' && 'download' in this.attrs) { this.doc.downloads.push(this.attrs.download); } this.dispatch('click'); }
  focus() { this.doc.activeElement = this; }
  *walk() { yield this; for (const c of this.children) { yield* c.walk(); } }
}

function makeDocument(html) {
  const doc = { downloads: [], activeElement: null, listeners: {} };
  doc.createElement = (t) => new Node(doc, t);
  doc.createTextNode = (t) => new Node(doc, null, t);
  doc.body = new Node(doc, 'body');
  // Every element with an id in the page becomes a stub child of body.
  for (const m of html.matchAll(/<(\w+)\b([^>]*)\bid="([^"]+)"([^>]*)>/g)) {
    const n = new Node(doc, m[1]);
    n.attrs.id = m[3];
    if (/\shidden\b/.test(m[2] + m[4])) { n.hidden = true; }
    if (m[1] === 'select') { n._value = html.slice(m.index).match(/<option value="([^"]+)"/)[1]; }
    doc.body.appendChild(n);
  }
  doc.getElementById = (id) => { for (const n of doc.body.walk()) { if (n.attrs.id === id) { return n; } } return null; };
  doc.querySelectorAll = (sel) => {
    const m = sel.match(/^(\w+)\[([\w-]+)\]$/);
    if (!m) { throw new Error('stub supports only tag[attr] selectors: ' + sel); }
    return [...doc.body.walk()].filter((n) => n.tagName === m[1].toUpperCase() && m[2] in n.attrs);
  };
  doc.addEventListener = (t, fn) => { (doc.listeners[t] = doc.listeners[t] || []).push(fn); };
  return doc;
}

// patch(ctx, src) runs after each page script, so a test can swap in
// alternative FICTIONAL data before DOMContentLoaded.
function load(page, patch) {
  const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
  const doc = makeDocument(html);
  const ctx = { document: doc, console, setTimeout: (fn) => fn(), Blob: class { constructor(parts) { this.text = parts.join(''); } },
    URL: { createObjectURL: () => 'blob:stub', revokeObjectURL: () => {} }, Math, JSON, Number, String, Object, Array };
  ctx.self = ctx; ctx.window = ctx;
  vm.createContext(ctx);
  for (const m of html.matchAll(/<script src="([^"]+)"><\/script>/g)) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, m[1]), 'utf8'), ctx, { filename: m[1] });
    if (patch) { patch(ctx, m[1]); }
  }
  (doc.listeners.DOMContentLoaded || []).forEach((fn) => fn());
  const $ = (id) => doc.getElementById(id);
  const buttons = (txt) => [...doc.body.walk()].filter((n) => n.tagName === 'BUTTON' && n.textContent === txt);
  const byAttr = (k, v) => [...doc.body.walk()].find((n) => n.attrs[k] === v);
  return { doc, ctx, $, buttons, byAttr };
}

test('Demo 1 page script: step-by-step run, reconciliation, validation gate, local export and reset', () => {
  const { doc, $ } = load('demo-reporting.html');
  assert.match($('input-csv').textContent, /^GL Account,Account Name,Actual,Budget/);
  assert.equal($('out-ingest').hidden, true);
  $('run-next').click();
  assert.equal($('out-ingest').hidden, false);
  assert.equal($('status-ingest').textContent, 'Done');
  assert.match($('live-status').textContent, /Step 1 of 6 done/);
  $('run-next').click(); $('run-next').click();
  assert.match($('reconcile-check').textContent, /^Reconciled: .*\$85,009\.08/);
  $('run-all').click();
  assert.equal($('run-next').disabled, true);
  assert.match($('closepack-status').textContent, /^DRAFT: 10 of 10/);
  let pending = doc.querySelectorAll('button[data-commentary]');
  assert.equal(pending.length, 10);
  for (let i = 0; i < 10; i++) {
    doc.querySelectorAll('button[data-commentary]').find((b) => b.getAttribute('aria-pressed') === 'false').click();
  }
  assert.match($('closepack-status').textContent, /^READY FOR CONTROLLER SIGN-OFF/);
  assert.equal(doc.activeElement.getAttribute('data-commentary') !== null, true, 'focus stays on a validation button');
  $('export-csv').click();
  assert.deepEqual(doc.downloads, ['example-services-close-pack-nov-2026-FICTIONAL.csv']);
  // Undo one validation -> back to DRAFT.
  doc.querySelectorAll('button[data-commentary]')[3].click();
  assert.match($('closepack-status').textContent, /^DRAFT: 1 of 10/);
  $('reset').click();
  assert.equal($('out-closepack').hidden, true);
  assert.equal($('body-draft').children.length, 0);
});

test('Demo 2 page script: queue, blocked approval, three fixes, duplicate rejection, report and reset', () => {
  const { $, buttons, byAttr } = load('demo-ap.html');
  const rows = () => [...$('queue').walk()].filter((n) => n.tagName === 'TR' && n.parent.tagName === 'TBODY');
  assert.equal(rows().length, 40);
  byAttr('aria-label', 'Review AP-014').click();
  assert.equal($('approve').disabled, true);
  assert.match($('approve-help').textContent, /Duplicates can never be approved/);
  buttons('Reject as duplicate')[0].click();
  assert.match($('detail-title').textContent, /Rejected duplicate/);
  assert.equal(byAttr('id', 'approve'), undefined, 'no approve button on a rejected invoice');

  byAttr('aria-label', 'Review AP-004').click();
  assert.equal($('approve').disabled, true);
  $('approve').click(); // disabled: must do nothing
  assert.match($('detail-title').textContent, /Needs review/);
  buttons('Bill at the PO price (request vendor credit)')[0].click();
  $('approve').click();
  assert.match($('detail-title').textContent, /Approved/);
  assert.match($('detail-body').textContent, /NOT written to QuickBooks Online/);

  byAttr('aria-label', 'Review AP-012').click();
  buttons('Bill at the PO price (request vendor credit)')[0].click();
  assert.equal($('approve').disabled, true, 'job code still wrong');
  buttons('Assign job code')[0].click(); // PO job preselected
  $('approve').click();
  assert.match($('detail-title').textContent, /Approved/);

  byAttr('aria-label', 'Review AP-009').click();
  buttons('Assign job code')[0].click();
  $('approve').click();
  assert.match($('detail-title').textContent, /AP-009 \(Approved/);
  assert.equal($('detail-title').doc.activeElement, $('detail-title'));

  $('approve-clean').click();
  assert.match($('live-status').textContent, /^18 invoices with no open exceptions approved one by one/);
  assert.match($('report').textContent, /PREVIEW ONLY\. Not sent/);
  assert.match($('report').textContent, /Duplicates rejected1/);
  assert.match($('audit').textContent, /#1 AP-014 \| Reviewer \(simulated\) \| reject_duplicate/);

  $('queue-filter').value = 'rejected'; $('queue-filter').dispatch('change');
  assert.equal(rows().length, 1);
  $('reset').click();
  assert.equal(rows().length, 40);
  assert.match($('audit').textContent, /No reviewer actions yet/);
  assert.match($('live-status').textContent, /reset to the original 40 FICTIONAL invoices/);
});

test('Demo 1 page script: zero revenue shows gross margin as unavailable, never 0.0 or NaN', () => {
  const { $ } = load('demo-reporting.html', (ctx, src) => {
    if (src.endsWith('reporting-data.js')) {
      ctx.TexyReportingData = Object.assign({}, ctx.TexyReportingData, {
        csv: 'GL Account,Account Name,Actual,Budget\n6100,Office rent,"$9,800.00","$9,800.00"\n'
      });
    }
  });
  $('run-all').click();
  assert.equal($('gross-margin').textContent, 'Gross margin: n/a (no revenue) actual versus n/a (no revenue) budget.');
  assert.doesNotMatch($('body-dashboard').textContent, /NaN/);
});

test('Demo 1 page script: normal data shows a numeric gross margin', () => {
  const { $ } = load('demo-reporting.html');
  $('run-all').click();
  assert.match($('gross-margin').textContent, /^Gross margin: \d+\.\d% actual versus \d+\.\d% budget\.$/);
});

test('Demo 2 page script: duplicate stays reject-only after its original is approved; bill heading is h3', () => {
  const { $, buttons, byAttr } = load('demo-ap.html');
  byAttr('aria-label', 'Review AP-002').click();
  $('approve').click();
  assert.match($('detail-title').textContent, /AP-002 \(Approved/);
  const headings = [...$('detail-body').walk()].filter((n) => /^H\d$/.test(n.tagName)).map((n) => n.tagName);
  assert.ok(!headings.includes('H4'), 'no h4 directly under the h2 detail title: ' + headings.join(','));
  assert.ok(headings.includes('H3'));
  byAttr('aria-label', 'Review AP-014').click();
  assert.match($('detail-body').textContent, /Billed quantity exceeds quantity received/);
  assert.match($('reject-only').textContent, /^Reject-only/);
  assert.equal(buttons('Bill only the quantity received').length, 0, 'no quantity fix offered on a duplicate');
  assert.equal(buttons('Reject as duplicate').length, 1);
  assert.match($('detail-body').textContent, /Shown for information only/);
  buttons('Reject as duplicate')[0].click();
  assert.match($('report').textContent, /Overbilling avoided on approved draft bills \(price, quantity, removed lines\)\$0\.00/);
});

test('video page script renders the plan, three unavailable resources, two scripts and the teaser', () => {
  const { $ } = load('video.html');
  assert.match($('video-status').textContent, /^NOT RECORDED/);
  assert.equal([...$('resources').walk()].filter((n) => n.tagName === 'TR' && n.parent.tagName === 'TBODY').length, 3);
  const sections = [...$('scripts').walk()].filter((n) => n.tagName === 'SECTION');
  assert.equal(sections.length, 3);
  assert.match(sections[0].textContent, /^Demo 1: Automated month-end management reporting \(2:35\)/);
  assert.match(sections[1].textContent, /^Demo 2: AP and 3-way job-costing exception queue \(2:40\)/);
  assert.match(sections[2].textContent, /^60-second teaser \(both demos\) \(1:00\)/);
});
