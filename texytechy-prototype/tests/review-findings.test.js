'use strict';
// Regression tests for the TEX-800 Staff review findings on PR #28
// (head 094d54f88e7c80a93cea41683803398522abcfe6). Each test reproduces the
// reported defect and would fail on that head. FICTIONAL data only.
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../assets/ap.js');
const FX = require('../assets/ap-fixtures.js');
const R = require('../assets/reporting.js');
const DATA = require('../assets/reporting-data.js');

const ASSUME = { manualMinutesPerInvoice: 12, assistedMinutesClean: 2, assistedMinutesException: 8, weekEnding: 'Monday 30 November 2026' };
const DUPES = { 'AP-014': 'AP-002', 'AP-025': 'AP-006', 'AP-036': 'AP-021' };
const ALL_ACTIONS = Object.keys(A.ACTION_LABELS);
const stated = (id) => FX.invoices.find((i) => i.id === id).statedTotal;

// ---------- Finding 1: duplicates stay strictly reject-only ----------

test('F1: after the originals are approved, duplicates gain QTY_OVER_RECEIVED but stay reject-only in logic', () => {
  let s = A.createState(FX);
  for (const orig of Object.values(DUPES)) { s = A.approve(FX, s, orig); }
  for (const dup of Object.keys(DUPES)) {
    const ex = A.exceptions(FX, s, dup);
    assert.ok(ex.some((e) => e.code === 'QTY_OVER_RECEIVED'), dup + ' over-received after its original was approved');
    for (const e of ex) {
      if (e.code === 'DUPLICATE_INVOICE') { assert.deepEqual(e.actions, ['reject_duplicate']); continue; }
      assert.deepEqual(e.actions, [], dup + ' ' + e.key + ' offers no fix');
      assert.equal(e.blockedByDuplicate, true);
      // Every action on every non-duplicate exception is refused, state untouched.
      for (const action of ALL_ACTIONS) {
        const before = JSON.stringify(s);
        assert.throws(() => A.resolve(FX, s, dup, e.key, action, 'J-2401'), action === 'reject_duplicate' ? /does not resolve/ : /duplicate invoice: reject_duplicate is the only allowed action/, dup + ' ' + e.key + ' ' + action);
        assert.equal(JSON.stringify(s), before);
      }
    }
    // Non-reject actions on the duplicate exception itself are refused too.
    for (const action of ALL_ACTIONS.filter((a) => a !== 'reject_duplicate')) {
      assert.throws(() => A.resolve(FX, s, dup, 'DUPLICATE_INVOICE:-', action), /only allowed action/);
    }
    assert.equal(A.canApprove(FX, s, dup).ok, false);
  }
});

test('F1: AP-014 rejection is counted once: no overbilling credit, duplicate value equals its stated total', () => {
  let s = A.createState(FX);
  s = A.approve(FX, s, 'AP-002');
  // The previously possible path: bill-received fixes on the duplicate.
  assert.throws(() => A.resolve(FX, s, 'AP-014', 'QTY_OVER_RECEIVED:0', 'bill_received_qty'), /only allowed action/);
  s = A.resolve(FX, s, 'AP-014', 'DUPLICATE_INVOICE:-', 'reject_duplicate');
  assert.deepEqual(s.audit.map((a) => a.action), ['approve', 'reject_duplicate']);
  const r = A.weeklyReport(FX, s, ASSUME);
  assert.equal(r.duplicateValueBlocked, stated('AP-014'));
  assert.equal(r.overbillingAvoided, 0);
  assert.equal(r.fixValuePendingApproval, 0);
  assert.equal(r.rejectedDuplicates, 1);
});

test('F1: overbilling avoided counts approved invoices only; open fixes are pending; rejected or held invoices never count', () => {
  let s = A.createState(FX);
  s = A.resolve(FX, s, 'AP-004', 'PRICE_MISMATCH:0', 'use_po_price');
  let r = A.weeklyReport(FX, s, ASSUME);
  assert.deepEqual([r.overbillingAvoided, r.fixValuePendingApproval], [0, 234]);
  const held = JSON.parse(JSON.stringify(s));
  held.items['AP-004'].status = 'on_hold';
  r = A.weeklyReport(FX, held, ASSUME);
  assert.deepEqual([r.overbillingAvoided, r.fixValuePendingApproval], [0, 0], 'held invoice excluded');
  const rejected = JSON.parse(JSON.stringify(s));
  rejected.items['AP-004'].status = 'rejected';
  r = A.weeklyReport(FX, rejected, ASSUME);
  assert.deepEqual([r.overbillingAvoided, r.duplicateValueBlocked], [0, 0], 'a rejected invoice adds to neither figure via fixes');
  s = A.approve(FX, s, 'AP-004');
  r = A.weeklyReport(FX, s, ASSUME);
  assert.deepEqual([r.overbillingAvoided, r.fixValuePendingApproval], [234, 0]);
});

test('F1: whole queue worked through: no invoice value appears in two ROI figures', () => {
  let s = A.approveAllClean(FX, A.createState(FX));
  for (const dup of Object.keys(DUPES)) { s = A.resolve(FX, s, dup, 'DUPLICATE_INVOICE:-', 'reject_duplicate'); }
  s = A.resolve(FX, s, 'AP-004', 'PRICE_MISMATCH:0', 'use_po_price');
  s = A.approve(FX, s, 'AP-004');
  const r = A.weeklyReport(FX, s, ASSUME);
  assert.equal(r.duplicateValueBlocked, Object.keys(DUPES).reduce((t, id) => t + stated(id), 0));
  assert.equal(r.overbillingAvoided, 234);
  const fixed = new Set(s.audit.filter((a) => ['use_po_price', 'bill_received_qty', 'remove_line'].includes(a.action)).map((a) => a.invoiceId));
  const rejected = new Set(s.audit.filter((a) => a.action === 'reject_duplicate').map((a) => a.invoiceId));
  assert.deepEqual([...fixed].filter((id) => rejected.has(id)), []);
});

// ---------- Finding 2: per-SKU quantity across split lines ----------

function withSplitInvoice(qtys, opts) {
  const fx = JSON.parse(JSON.stringify(FX));
  const base = fx.invoices.find((i) => i.id === 'AP-001'); // clean, PO-5101, LUM-2X4-8 received 3
  const l0 = base.lines[0];
  const inv = JSON.parse(JSON.stringify(base));
  inv.id = 'AP-901';
  inv.invoiceNumber = 'INV-99901';
  inv.lines = qtys.map((q) => ({ sku: l0.sku, description: l0.description, qty: q, unitPrice: l0.unitPrice, job: l0.job }));
  inv.statedTotal = qtys.reduce((t, q) => t + q * l0.unitPrice, 0);
  inv.designedDefects = [];
  if (opts && opts.replaceOriginal) { fx.invoices = fx.invoices.filter((i) => i.id !== 'AP-001'); }
  fx.invoices.push(inv);
  return { fx, sku: l0.sku, price: l0.unitPrice, received: 3 };
}

test('F2: two lines each billing the full received quantity of one SKU are flagged and cannot be approved', () => {
  const { fx, sku, received } = withSplitInvoice([3, 3], { replaceOriginal: true });
  let s = A.createState(fx);
  const ex = A.exceptions(fx, s, 'AP-901');
  assert.deepEqual(ex.map((e) => e.key), ['QTY_OVER_RECEIVED:1']);
  assert.match(ex[0].message, /received and not yet billed 0 after 3 on earlier lines/);
  assert.equal(A.canApprove(fx, s, 'AP-901').ok, false);
  s = A.resolve(fx, s, 'AP-901', 'QTY_OVER_RECEIVED:1', 'bill_received_qty');
  assert.deepEqual(s.items['AP-901'].lines.map((l) => [l.qty, l.excluded]), [[3, false], [0, true]]);
  s = A.approve(fx, s, 'AP-901');
  const billed = s.bills[0].lines.filter((l) => l.sku === sku).reduce((t, l) => t + l.qty, 0);
  assert.equal(billed, received);
});

test('F2: partial split remediation bills only the remainder, and accounts for earlier approved bills', () => {
  let { fx, price } = withSplitInvoice([2, 2], { replaceOriginal: true });
  let s = A.createState(fx);
  assert.deepEqual(A.exceptions(fx, s, 'AP-901').map((e) => e.key), ['QTY_OVER_RECEIVED:1']);
  s = A.resolve(fx, s, 'AP-901', 'QTY_OVER_RECEIVED:1', 'bill_received_qty');
  assert.equal(s.items['AP-901'].lines[1].qty, 1);
  assert.equal(s.audit[0].valueCents, price);
  // With the original AP-001 approved first (3 of 3 billed), both split lines are over.
  ({ fx } = withSplitInvoice([1, 1]));
  s = A.approve(fx, A.createState(fx), 'AP-001');
  assert.deepEqual(A.exceptions(fx, s, 'AP-901').map((e) => e.key), ['QTY_OVER_RECEIVED:0', 'QTY_OVER_RECEIVED:1']);
  s = A.resolve(fx, s, 'AP-901', 'QTY_OVER_RECEIVED:0', 'bill_received_qty');
  s = A.resolve(fx, s, 'AP-901', 'QTY_OVER_RECEIVED:1', 'bill_received_qty');
  assert.equal(A.canApprove(fx, s, 'AP-901').ok, false, 'no billable lines remain');
});

test('F2: removing an earlier split line frees its quantity again; nothing ever bills more than received', () => {
  const { fx } = withSplitInvoice([3, 3], { replaceOriginal: true });
  const s = A.createState(fx);
  const working = JSON.parse(JSON.stringify(s));
  working.items['AP-901'].lines[0].excluded = true;
  assert.deepEqual(A.exceptions(fx, working, 'AP-901'), []);
});

test('F2: invariant over the full fixture set: billed quantity per PO and SKU never exceeds received', () => {
  let s = A.approveAllClean(FX, A.createState(FX));
  for (const inv of FX.invoices) {
    if (s.items[inv.id].status !== 'open') { continue; }
    let guard = 0;
    for (;;) {
      const e = A.exceptions(FX, s, inv.id).find((x) => x.code === 'QTY_OVER_RECEIVED' && x.actions.length);
      if (!e || ++guard > 10) { break; }
      s = A.resolve(FX, s, inv.id, e.key, 'bill_received_qty');
    }
    if (A.canApprove(FX, s, inv.id).ok) { s = A.approve(FX, s, inv.id); }
  }
  const received = {};
  FX.receipts.forEach((r) => r.lines.forEach((l) => { received[r.po + '|' + l.sku] = l.qtyReceived; }));
  const billed = {};
  s.bills.forEach((b) => b.lines.forEach((l) => { const k = b.po + '|' + l.sku; billed[k] = (billed[k] || 0) + l.qty; }));
  for (const k of Object.keys(billed)) { assert.ok(billed[k] <= (received[k] || 0), k + ' billed ' + billed[k] + ' > received ' + received[k]); }
});

// ---------- Finding 3: malformed double negatives ----------

test('F3: parseMoney rejects a minus sign inside brackets, with or without a currency sign', () => {
  for (const bad of ['(-35.00)', '(-$35.00)', '($-35.00)', '( -35.00 )', '(- $35.00)', '-(35.00)', '--35.00', '$-35.00', '-($35.00)']) {
    assert.throws(() => R.parseMoney(bad), /not a money amount/, bad);
  }
  assert.equal(R.parseMoney('($35.00)'), -3500);
  assert.equal(R.parseMoney('(35.00)'), -3500);
  assert.equal(R.parseMoney('-$35.00'), -3500);
  assert.equal(R.parseMoney('- 35.00'), -3500);
  const ing = R.ingest('GL Account,Account Name,Actual,Budget\n6800,Bank fees,(-$35.00),$150.00\n');
  assert.deepEqual([ing.rows.length, ing.errors.length], [0, 1], 'malformed row reported, not ingested as +35.00');
});

// ---------- Finding 5: commentary ids and zero-revenue margin ----------

test('F5: commentary ids are unique when the same line name exists in two categories', () => {
  const analysis = R.analyze([
    { line: 'Other', category: 'revenue', actual: 500000, budget: 0, gl: ['4999'] },
    { line: 'Other', category: 'opex', actual: 500000, budget: 0, gl: ['6999'] }
  ], DATA.materiality);
  const items = R.draftCommentary(analysis);
  assert.equal(items.length, 3);
  assert.equal(new Set(items.map((i) => i.id)).size, 3);
  const v = { [items[1].id]: true };
  assert.equal(R.commentaryStatus(items, v).pending, 2, 'validating one "Other" does not validate the other');
});

test('F5: zero revenue gives an unavailable gross margin, not 0.0 or NaN', () => {
  const analysis = R.analyze([{ line: 'Rent', category: 'opex', actual: 100000, budget: 100000, gl: ['6100'] }], DATA.materiality);
  assert.deepEqual(analysis.totals.grossMargin, { actual: null, budget: null });
  assert.equal(R.formatMargin(null), 'n/a (no revenue)');
  assert.equal(R.formatMargin(NaN), 'n/a (no revenue)');
  assert.equal(R.formatMargin(0), '0.0%');
  assert.equal(R.formatMargin(-0.00001), '0.0%');
  assert.equal(R.formatMargin(0.25), '25.0%');
  assert.equal(R.formatMargin(-1.5), '-150.0%');
  const real = R.runPipeline(DATA).analysis.totals.grossMargin;
  assert.match(R.formatMargin(real.actual), /^\d+\.\d%$/);
});

// ---------- Finding 6: long invoice numbers ----------

test('F6: invoice numbers longer than 15 digits keep every digit; leading zeros still normalise', () => {
  assert.notEqual(A.normalizeInvoiceNumber('12345678901234567890'), A.normalizeInvoiceNumber('12345678901234567891'));
  assert.equal(A.normalizeInvoiceNumber('INV-0012345678901234567890'), 'INV-12345678901234567890');
  assert.equal(A.normalizeInvoiceNumber('inv 000'), 'INV-0');
  assert.equal(A.normalizeInvoiceNumber('Inv.007014'), 'INV-7014');
  // Two distinct 20-digit numbers from one vendor are not treated as duplicates.
  const fx = JSON.parse(JSON.stringify(FX));
  const a = JSON.parse(JSON.stringify(fx.invoices.find((i) => i.id === 'AP-001')));
  const b = JSON.parse(JSON.stringify(a));
  a.id = 'AP-910'; a.invoiceNumber = '12345678901234567890';
  b.id = 'AP-911'; b.invoiceNumber = '12345678901234567891';
  fx.invoices.push(a, b);
  const s = A.createState(fx);
  assert.ok(!A.exceptions(fx, s, 'AP-911').some((e) => e.code === 'DUPLICATE_INVOICE'));
});
