'use strict';
// Demo 2 (AP and 3-way job-costing): validation, reviewer fixes and approval safeguards.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const A = require('../assets/ap.js');
const FX = require('../assets/ap-fixtures.js');
const GEN = require('../tools/generate-ap-fixtures.js');

const codes = (s, id) => A.exceptions(FX, s, id).map((e) => e.code).sort();

test('committed fixtures equal the generator output (no hand edits)', () => {
  assert.equal(fs.readFileSync(path.join(__dirname, '..', 'assets', 'ap-fixtures.js'), 'utf8'), GEN.render());
});

test('fixtures: 40 fictional multi-line invoices with deliberate problems', () => {
  assert.equal(FX.invoices.length, 40);
  assert.ok(FX.invoices.every((i) => i.lines.length >= 2), 'every invoice has at least two lines');
  assert.equal(new Set(FX.invoices.map((i) => i.id)).size, 40);
  assert.ok(FX.vendors.every((v) => /\(FICTIONAL\)$/.test(v.name)));
  assert.ok(FX.jobs.every((j) => /FICTIONAL/.test(j.name)));
  const defects = FX.invoices.flatMap((i) => i.designedDefects);
  for (const c of ['PRICE_MISMATCH', 'DUPLICATE_INVOICE', 'QTY_OVER_RECEIVED', 'JOB_CODE_MISSING', 'JOB_CODE_UNKNOWN', 'JOB_CLOSED', 'JOB_CODE_PO_MISMATCH', 'SCAN_LOW_CONFIDENCE', 'TOTAL_MISMATCH', 'LINE_NOT_ON_PO', 'PO_NOT_FOUND', 'VENDOR_MISMATCH']) {
    assert.ok(defects.includes(c), c);
  }
  assert.equal(FX.invoices.filter((i) => i.designedDefects.length).length, 22);
  assert.equal(defects.filter((d) => d === 'DUPLICATE_INVOICE').length, 3);
  assert.equal(defects.filter((d) => d === 'PRICE_MISMATCH').length, 4);
  assert.deepEqual([...new Set(FX.invoices.map((i) => i.channel))].sort(), ['email', 's3', 'scan']);
});

test('validator finds exactly the designed defects on every invoice, and nothing on clean ones', () => {
  const s = A.createState(FX);
  for (const inv of FX.invoices) {
    assert.deepEqual([...new Set(codes(s, inv.id))], [...inv.designedDefects].sort(), inv.id);
  }
});

test('duplicate detection normalises case, punctuation and leading zeros, per vendor only', () => {
  assert.equal(A.normalizeInvoiceNumber('INV-07014'), A.normalizeInvoiceNumber('inv 7014'));
  assert.equal(A.normalizeInvoiceNumber('Inv.007014'), 'INV-7014');
  assert.notEqual(A.normalizeInvoiceNumber('INV-7014'), A.normalizeInvoiceNumber('INV-70140'));
  // Same number from a different vendor is not a duplicate.
  const fx = JSON.parse(JSON.stringify(FX));
  const copy = JSON.parse(JSON.stringify(fx.invoices[0]));
  copy.id = 'AP-900'; copy.vendorId = 'V05';
  fx.invoices.push(copy);
  const s = A.createState(fx);
  assert.ok(!A.exceptions(fx, s, 'AP-900').some((e) => e.code === 'DUPLICATE_INVOICE'));
  assert.ok(A.exceptions(fx, s, 'AP-900').some((e) => e.code === 'VENDOR_MISMATCH'));
});

test('three-way view compares invoice, PO and receiving per line', () => {
  const s = A.createState(FX);
  const tw = A.threeWay(FX, s, 'AP-004');
  assert.deepEqual([tw[0].sku, tw[0].invoiceUnitPrice, tw[0].poUnitPrice, tw[0].invoiceQty, tw[0].poQty, tw[0].receivedQty], ['RNT-LIFT-DAY', 18939, 18900, 6, 6, 6]);
  const t7 = A.threeWay(FX, s, 'AP-007');
  assert.equal(t7[1].receivedQty, t7[1].invoiceQty - 1);
  const t23 = A.threeWay(FX, s, 'AP-023');
  assert.equal(t23[0].poQty, null, 'no PO -> nothing to compare');
});

test('unresolved exceptions block approval; fixing three different exceptions allows it', () => {
  let s = A.createState(FX);
  for (const id of ['AP-004', 'AP-009', 'AP-012']) {
    assert.equal(A.canApprove(FX, s, id).ok, false, id);
    assert.throws(() => A.approve(FX, s, id), /cannot approve/);
  }
  // AP-004: price mismatch -> bill at PO price.
  s = A.resolve(FX, s, 'AP-004', 'PRICE_MISMATCH:0', 'use_po_price');
  // AP-009: missing job code -> assign the PO job.
  s = A.resolve(FX, s, 'AP-009', 'JOB_CODE_MISSING:1', 'set_job', 'J-2401');
  // AP-012: price mismatch and unknown job code on another line.
  s = A.resolve(FX, s, 'AP-012', 'PRICE_MISMATCH:0', 'use_po_price');
  assert.equal(A.canApprove(FX, s, 'AP-012').ok, false, 'one exception still open');
  s = A.resolve(FX, s, 'AP-012', 'JOB_CODE_UNKNOWN:1', 'set_job', 'J-2404');
  for (const id of ['AP-004', 'AP-009', 'AP-012']) {
    assert.equal(A.canApprove(FX, s, id).ok, true, id);
    s = A.approve(FX, s, id);
    assert.equal(s.items[id].status, 'approved');
  }
  assert.deepEqual(s.bills.map((b) => b.billRef), ['DRAFT-BILL-0001', 'DRAFT-BILL-0002', 'DRAFT-BILL-0003']);
  const b4 = s.bills[0];
  assert.equal(b4.total, 236400); // 6 x 189.00 + 9 x 95.00 + 3 x 125.00
  assert.equal(b4.difference, 234); // vendor overbilled 6 x $0.39
  assert.match(b4.destination, /NOT written to QuickBooks Online/);
  assert.equal(s.audit.length, 7);
  assert.ok(s.audit.every((a, i) => a.seq === i + 1 && a.actor === 'Reviewer (simulated)'));
  assert.throws(() => A.approve(FX, s, 'AP-004'), /approved/, 'cannot approve twice');
});

test('a wrong job fix does not clear the exception: an inactive job is refused and a different active job still mismatches the PO', () => {
  let s = A.createState(FX);
  assert.throws(() => A.resolve(FX, s, 'AP-009', 'JOB_CODE_MISSING:1', 'set_job', 'J-2398'), /not an active job/);
  assert.throws(() => A.resolve(FX, s, 'AP-009', 'JOB_CODE_MISSING:1', 'set_job', 'J-9999'), /not an active job/);
  s = A.resolve(FX, s, 'AP-009', 'JOB_CODE_MISSING:1', 'set_job', 'J-2402');
  assert.deepEqual(codes(s, 'AP-009'), ['JOB_CODE_PO_MISMATCH']);
  assert.equal(A.canApprove(FX, s, 'AP-009').ok, false);
});

test('duplicates can never be approved, only rejected; rejected invoices stay closed', () => {
  let s = A.createState(FX);
  for (const id of ['AP-014', 'AP-025', 'AP-036']) {
    const c = A.canApprove(FX, s, id);
    assert.equal(c.ok, false);
    assert.ok(c.reasons.includes('Duplicates can never be approved.'), id);
    assert.deepEqual(c.exceptions[0].actions, ['reject_duplicate']);
    assert.throws(() => A.resolve(FX, s, id, 'DUPLICATE_INVOICE:-', 'use_line_sum'), /reject_duplicate is the only allowed action/);
  }
  s = A.resolve(FX, s, 'AP-014', 'DUPLICATE_INVOICE:-', 'reject_duplicate');
  assert.equal(s.items['AP-014'].status, 'rejected');
  assert.throws(() => A.approve(FX, s, 'AP-014'), /rejected/);
  assert.throws(() => A.resolve(FX, s, 'AP-014', 'DUPLICATE_INVOICE:-', 'reject_duplicate'), /cannot be changed/);
});

test('approving the original first makes its duplicate also exceed the received quantity', () => {
  let s = A.createState(FX);
  s = A.approve(FX, s, 'AP-002');
  const c = codes(s, 'AP-014');
  assert.ok(c.includes('DUPLICATE_INVOICE') && c.includes('QTY_OVER_RECEIVED'));
});

test('quantity over received: bill only the received quantity; held invoices cannot be approved', () => {
  let s = A.createState(FX);
  const before = A.threeWay(FX, s, 'AP-007')[1];
  s = A.resolve(FX, s, 'AP-007', 'QTY_OVER_RECEIVED:1', 'bill_received_qty');
  assert.equal(s.items['AP-007'].lines[1].qty, before.receivedQty);
  assert.equal(s.audit[0].valueCents, before.invoiceUnitPrice);
  assert.equal(A.canApprove(FX, s, 'AP-007').ok, true);
  s = A.resolve(FX, s, 'AP-023', 'PO_NOT_FOUND:-', 'hold');
  assert.equal(s.items['AP-023'].status, 'on_hold');
  assert.throws(() => A.approve(FX, s, 'AP-023'), /on hold/);
});

test('overrides and removals: total mismatch, low confidence, accepted price and removed line', () => {
  let s = A.createState(FX);
  assert.deepEqual(codes(s, 'AP-031'), ['SCAN_LOW_CONFIDENCE', 'TOTAL_MISMATCH']);
  s = A.resolve(FX, s, 'AP-031', 'TOTAL_MISMATCH:-', 'use_line_sum');
  s = A.resolve(FX, s, 'AP-031', 'SCAN_LOW_CONFIDENCE:-', 'confirm_extraction');
  s = A.approve(FX, s, 'AP-031');
  assert.equal(s.bills[0].difference, 9000);
  s = A.resolve(FX, s, 'AP-022', 'PRICE_MISMATCH:0', 'accept_invoice_price');
  s = A.approve(FX, s, 'AP-022');
  const inv22 = FX.invoices.find((i) => i.id === 'AP-022');
  assert.equal(s.bills[1].total, inv22.statedTotal);
  s = A.resolve(FX, s, 'AP-018', 'LINE_NOT_ON_PO:' + (FX.invoices.find((i) => i.id === 'AP-018').lines.length - 1), 'remove_line');
  s = A.approve(FX, s, 'AP-018');
  assert.ok(!s.bills[2].lines.some((l) => l.sku === 'MISC-FUEL'));
  assert.equal(s.bills[2].difference, 4500);
  assert.throws(() => A.resolve(FX, s, 'AP-019', 'PRICE_MISMATCH:0', 'use_po_price'), /no open exception/);
});

test('state is immutable and reset restores the original queue', () => {
  const s0 = A.createState(FX);
  const snap = JSON.stringify(s0);
  const s1 = A.approveAllClean(FX, A.resolve(FX, s0, 'AP-004', 'PRICE_MISMATCH:0', 'use_po_price'));
  assert.equal(JSON.stringify(s0), snap, 'original state untouched');
  assert.equal(s1.bills.length, 19, '18 clean on arrival + AP-004 after its fix');
  assert.equal(s1.audit.length, 20);
  assert.ok(FX.invoices.every((i) => s1.items[i.id].status !== 'approved' || i.designedDefects.length === 0 || i.id === 'AP-004'));
  assert.equal(JSON.stringify(A.createState(FX)), snap, 'reset gives the same state');
});

test('Monday report preview: counts, blocked duplicate value and illustrative time, never sent', () => {
  let s = A.createState(FX);
  s = A.resolve(FX, s, 'AP-004', 'PRICE_MISMATCH:0', 'use_po_price');
  s = A.resolve(FX, s, 'AP-014', 'DUPLICATE_INVOICE:-', 'reject_duplicate');
  s = A.approveAllClean(FX, s);
  const r = A.weeklyReport(FX, s, { manualMinutesPerInvoice: 12, assistedMinutesClean: 2, assistedMinutesException: 8, weekEnding: 'Monday 30 November 2026' });
  assert.equal(r.received, 40);
  assert.equal(r.cleanOnArrival, 18);
  assert.equal(r.withExceptions, 22);
  assert.equal(r.exceptionsRaised, 25);
  assert.equal(r.approved, 19);
  assert.equal(r.rejectedDuplicates, 1);
  assert.equal(r.stillOpen, 20);
  assert.equal(r.reviewerFixes, 2);
  assert.equal(r.duplicateValueBlocked, FX.invoices.find((i) => i.id === 'AP-014').statedTotal);
  assert.equal(r.overbillingAvoided, 234);
  assert.equal(r.approvedValue, s.bills.reduce((t, b) => t + b.total, 0));
  assert.equal(r.illustrativeMinutesManual, 480);
  assert.equal(r.illustrativeMinutesAssisted, 18 * 2 + 22 * 8);
  assert.equal(r.sent, false);
});
