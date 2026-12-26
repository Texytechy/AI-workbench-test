'use strict';
// Unit tests for the FICTIONAL demo reconciliation logic. Expected numbers
// below were calculated by hand from assets/demo-data.js, not by the code.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../assets/reconcile.js');
const DATA = require('../assets/demo-data.js');

function entry(ref, amountCents, date) {
  return { ref, amountCents, date: date || '2026-10-01', counterparty: 'Test Co (fictional)', description: 'x' };
}

test('demo data: hand-calculated statuses for every reference', () => {
  const recs = R.reconcile(DATA);
  const byRef = Object.fromEntries(recs.map((r) => [r.ref, r]));
  assert.equal(recs.length, 13);
  for (const ref of ['INV-1001', 'INV-1002', 'INV-1003', 'INV-1005', 'INV-1007', 'INV-1008', 'INV-1010', 'INV-1013']) {
    assert.equal(byRef[ref].status, 'matched', ref);
    assert.equal(byRef[ref].varianceCents, 0, ref);
  }
  assert.equal(byRef['INV-1004'].status, 'amount_mismatch');
  assert.equal(byRef['INV-1004'].varianceCents, 180);
  assert.equal(byRef['INV-1009'].status, 'amount_mismatch');
  assert.equal(byRef['INV-1009'].varianceCents, 4000);
  assert.equal(byRef['INV-1012'].status, 'amount_mismatch');
  assert.equal(byRef['INV-1012'].varianceCents, 2500);
  assert.equal(byRef['INV-1006'].status, 'missing');
  assert.deepEqual(byRef['INV-1006'].missingFrom, ['payments']);
  assert.equal(byRef['INV-1006'].varianceCents, 9900);
  assert.equal(byRef['INV-1011'].status, 'missing');
  assert.deepEqual(byRef['INV-1011'].missingFrom, ['ledger', 'sheet']);
  assert.equal(byRef['INV-1011'].varianceCents, 4250);
  assert.equal(byRef['INV-1011'].ledgerCents, null);
});

test('demo data: hand-calculated summary totals', () => {
  const s = R.summarize(R.reconcile(DATA));
  assert.equal(s.recordCount, 13);
  assert.deepEqual(s.counts, { matched: 8, amount_mismatch: 3, missing: 2 });
  assert.equal(s.exceptionCount, 5);
  assert.equal(s.totals.ledger, 558875);
  assert.equal(s.totals.payments, 549045);
  assert.equal(s.totals.sheet, 561375);
  assert.equal(s.matchedCents, 356500);
  assert.equal(s.unreconciledCents, 20830);
  assert.equal(R.formatCents(s.totals.ledger), '$5,588.75');
});

test('summary totals equal the sum of the raw source data (consistency)', () => {
  const s = R.summarize(R.reconcile(DATA));
  for (const src of R.SOURCES) {
    const raw = DATA[src].reduce((a, e) => a + e.amountCents, 0);
    assert.equal(s.totals[src], raw, src);
  }
});

test('filtered subsets partition the totals (status and month filters)', () => {
  const recs = R.reconcile(DATA);
  const all = R.summarize(recs);
  for (const field of ['status', 'month']) {
    const values = field === 'status' ? ['matched', 'amount_mismatch', 'missing'] : R.months(recs);
    let ledger = 0; let count = 0; let variance = 0;
    for (const v of values) {
      const s = R.summarize(R.filterRecords(recs, { [field]: v }));
      ledger += s.totals.ledger; count += s.recordCount; variance += s.unreconciledCents;
    }
    assert.equal(ledger, all.totals.ledger, field);
    assert.equal(count, all.recordCount, field);
    assert.equal(variance, all.unreconciledCents, field);
  }
});

test('filterRecords: query, source, combined and no-match cases', () => {
  const recs = R.reconcile(DATA);
  assert.deepEqual(R.filterRecords(recs, { query: 'inv-1004' }).map((r) => r.ref), ['INV-1004']);
  assert.equal(R.filterRecords(recs, { query: '  hotel g ' }).length, 1);
  assert.equal(R.filterRecords(recs, { source: 'payments' }).length, 12);
  assert.equal(R.filterRecords(recs, { source: 'ledger' }).length, 12);
  assert.equal(R.filterRecords(recs, { status: 'missing', source: 'ledger' }).map((r) => r.ref).join(), 'INV-1006');
  assert.equal(R.filterRecords(recs, { status: 'matched', month: '2026-12' }).length, 1);
  assert.equal(R.filterRecords(recs, { query: 'no such thing' }).length, 0);
  assert.equal(R.filterRecords(recs, {}).length, 13);
  assert.equal(R.filterRecords(recs).length, 13);
});

test('months are sorted and unique', () => {
  assert.deepEqual(R.months(R.reconcile(DATA)), ['2026-10', '2026-11', '2026-12']);
});

test('records are sorted by date then ref', () => {
  const recs = R.reconcile({
    ledger: [entry('B', 1, '2026-10-02'), entry('A', 1, '2026-10-02'), entry('C', 1, '2026-09-30')],
    payments: [], sheet: []
  });
  assert.deepEqual(recs.map((r) => r.ref), ['C', 'A', 'B']);
});

test('reconcile rejects duplicates and malformed entries', () => {
  assert.throws(() => R.reconcile({ ledger: [entry('A', 1), entry('A', 2)], payments: [], sheet: [] }), /duplicate ref A/);
  assert.throws(() => R.reconcile({ ledger: [entry('A', 1.5)], payments: [], sheet: [] }), /integer/);
  assert.throws(() => R.reconcile({ ledger: [entry('', 1)], payments: [], sheet: [] }), /ref/);
  assert.throws(() => R.reconcile({ ledger: [entry('A', 1, '10/01/2026')], payments: [], sheet: [] }), /YYYY-MM-DD/);
  assert.throws(() => R.reconcile({ ledger: [], payments: null, sheet: [] }), /payments: expected an array/);
  assert.throws(() => R.reconcile(null), /data object required/);
});

test('empty input gives zero summary without dividing by zero', () => {
  const s = R.summarize(R.reconcile({ ledger: [], payments: [], sheet: [] }));
  assert.equal(s.recordCount, 0);
  assert.equal(s.matchRate, 0);
  assert.equal(s.unreconciledCents, 0);
});

test('negative amounts (refunds) reconcile and format correctly', () => {
  const recs = R.reconcile({ ledger: [entry('R', -500)], payments: [entry('R', -500)], sheet: [entry('R', -450)] });
  assert.equal(recs[0].status, 'amount_mismatch');
  assert.equal(recs[0].varianceCents, 50);
  assert.equal(R.formatCents(-123456789), '-$1,234,567.89');
});

test('formatCents edge cases', () => {
  assert.equal(R.formatCents(0), '$0.00');
  assert.equal(R.formatCents(5), '$0.05');
  assert.equal(R.formatCents(100000), '$1,000.00');
  assert.equal(R.formatCents(null), '—');
  assert.throws(() => R.formatCents(1.5), /integer/);
});

test('every demo record is labelled fictional', () => {
  assert.match(DATA.company, /FICTIONAL/);
  for (const src of R.SOURCES) {
    for (const e of DATA[src]) {
      assert.match(e.counterparty, /\(fictional\)/i, src + ' ' + e.ref);
    }
  }
});
