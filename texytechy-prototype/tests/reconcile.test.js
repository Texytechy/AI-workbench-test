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

// ---------- Regression tests for Staff review TEX-793 (PR #28) ----------

function src(ref, amountCents, date, extra) {
  return Object.assign(entry(ref, amountCents, date), extra || {});
}

test('missing refund gives a positive variance, not a negative one', () => {
  const recs = R.reconcile({ ledger: [entry('RF-1', -2500)], payments: [], sheet: [entry('RF-1', -2500)] });
  assert.equal(recs[0].status, 'missing');
  assert.deepEqual(recs[0].missingFrom, ['payments']);
  assert.equal(recs[0].varianceCents, 2500);
  assert.equal(R.summarize(recs).unreconciledCents, 2500);
});

test('refund present in only one source gives its full magnitude', () => {
  const recs = R.reconcile({ ledger: [], payments: [entry('RF-2', -730)], sheet: [] });
  assert.equal(recs[0].varianceCents, 730);
});

test('missing invoice and missing offsetting refund do not cancel out', () => {
  const recs = R.reconcile({
    ledger: [entry('INV-A', 10000), entry('RF-A', -10000)],
    payments: [],
    sheet: [entry('INV-A', 10000), entry('RF-A', -10000)]
  });
  const s = R.summarize(recs);
  assert.equal(s.exceptionCount, 2);
  assert.equal(s.unreconciledCents, 20000); // was 0 before the fix
  // Source totals still net to zero: they are signed, the exception total is a magnitude.
  assert.equal(s.totals.ledger, 0);
});

test('mixed-negative cases: every exception magnitude is nonnegative and totals add up', () => {
  const data = {
    ledger: [entry('M1', 5000), entry('M2', -1200), entry('M3', 800), entry('M4', -300), entry('M5', 100)],
    payments: [entry('M1', -5000), entry('M2', -1000), entry('M4', -300), entry('M5', 100)],
    sheet: [entry('M1', 5000), entry('M2', -1200), entry('M3', -200), entry('M5', 100)]
  };
  const recs = R.reconcile(data);
  const by = Object.fromEntries(recs.map((r) => [r.ref, r]));
  // Hand-calculated:
  assert.equal(by.M1.status, 'amount_mismatch'); assert.equal(by.M1.varianceCents, 10000); // 5000 - (-5000)
  assert.equal(by.M2.status, 'amount_mismatch'); assert.equal(by.M2.varianceCents, 200); // -1000 - (-1200)
  assert.equal(by.M3.status, 'missing'); assert.equal(by.M3.varianceCents, 1000); // max(|800|, 800 - (-200))
  assert.equal(by.M4.status, 'missing'); assert.equal(by.M4.varianceCents, 300); // missing refund
  assert.equal(by.M5.status, 'matched'); assert.equal(by.M5.varianceCents, 0);
  for (const r of recs) { assert.ok(r.varianceCents >= 0, r.ref); }
  const s = R.summarize(recs);
  assert.equal(s.unreconciledCents, 10000 + 200 + 1000 + 300);
  assert.equal(s.totals.ledger, 5000 - 1200 + 800 - 300 + 100);
  assert.equal(s.totals.payments, -5000 - 1000 - 300 + 100);
  assert.equal(s.totals.sheet, 5000 - 1200 - 200 + 100);
});

test('invalid calendar dates are rejected, real ones accepted', () => {
  for (const bad of ['2026-02-30', '2026-02-29', '2026-13-01', '2026-00-10', '2026-04-31', '2026-01-00', '2026-1-01', ' 2026-01-01']) {
    assert.equal(R.isValidDate(bad), false, bad);
    assert.throws(() => R.reconcile({ ledger: [entry('D', 1, bad)], payments: [], sheet: [] }), /real calendar date/, bad);
  }
  for (const good of ['2028-02-29', '2026-12-31', '2026-01-01']) {
    assert.equal(R.isValidDate(good), true, good);
  }
  assert.equal(R.isValidDate(20260101), false);
});

test('Payments view search matches payment descriptions and methods', () => {
  const recs = R.reconcile(DATA);
  // "Check deposit" exists only in the payments source (INV-1009).
  assert.deepEqual(R.filterRecords(recs, { query: 'check deposit', source: 'payments' }).map((r) => r.ref), ['INV-1009']);
  assert.equal(R.filterRecords(recs, { query: 'bank transfer', source: 'payments' }).length, 3);
  assert.equal(R.filterRecords(recs, { query: 'Card (simulated)', source: 'payments' }).length, 8);
  // A ledger-only phrase does not match rows in the Payments view.
  assert.equal(R.filterRecords(recs, { query: 'holiday pies', source: 'payments' }).length, 0);
  assert.deepEqual(R.filterRecords(recs, { query: 'holiday pies', source: 'ledger' }).map((r) => r.ref), ['INV-1009']);
  // The Reconciliation view searches all sources.
  assert.deepEqual(R.filterRecords(recs, { query: 'check deposit' }).map((r) => r.ref), ['INV-1009']);
  assert.equal(R.filterRecords(recs, { query: 'order tracker row', source: 'sheet' }).length, 12);
  assert.throws(() => R.filterRecords(recs, { source: 'bank' }), /unknown source/);
});

test('cross-month records: source views use their own entry date, reconciliation uses the anchor', () => {
  const data = {
    ledger: [src('X-1', 1000, '2026-10-30'), src('X-2', 500, '2026-11-02')],
    payments: [src('X-1', 1000, '2026-11-03'), src('X-2', 500, '2026-11-04')],
    sheet: [src('X-1', 1000, '2026-10-30')]
  };
  const recs = R.reconcile(data);
  const refs = (f) => R.filterRecords(recs, f).map((r) => r.ref);
  assert.deepEqual(R.months(recs), ['2026-10', '2026-11']);
  assert.deepEqual(refs({ month: '2026-10' }), ['X-1']); // anchored to ledger date
  assert.deepEqual(refs({ month: '2026-10', source: 'payments' }), []); // payment was in November
  assert.deepEqual(refs({ month: '2026-11', source: 'payments' }), ['X-1', 'X-2']);
  assert.deepEqual(refs({ month: '2026-10', source: 'ledger' }), ['X-1']);
  // Payments-only record is anchored to its payment date.
  const only = R.reconcile({ ledger: [], payments: [src('P-1', 10, '2026-12-01')], sheet: [] });
  assert.equal(only[0].month, '2026-12');
});

test('per-source month filters partition each source total exactly', () => {
  const data = {
    ledger: [src('X-1', 1000, '2026-10-30'), src('X-2', 500, '2026-11-02')],
    payments: [src('X-1', 1000, '2026-11-03'), src('X-2', 480, '2026-12-01')],
    sheet: [src('X-1', 1000, '2026-10-30'), src('X-2', 500, '2026-11-02')]
  };
  const recs = R.reconcile(data);
  for (const s of R.SOURCES) {
    let total = 0;
    for (const m of R.months(recs)) {
      total += R.filterRecords(recs, { month: m, source: s }).reduce((a, r) => a + r[s + 'Cents'], 0);
    }
    assert.equal(total, R.summarize(recs).totals[s], s);
  }
});

test('references with spaces, quotes and special characters reconcile and filter', () => {
  const odd = ['INV 77', 'A"B', "C'D", 'E]F\\G', 'Ünï-çødé #1'];
  const recs = R.reconcile({
    ledger: odd.map((r) => entry(r, 100)),
    payments: odd.map((r) => entry(r, 100)),
    sheet: odd.map((r) => entry(r, 100))
  });
  assert.equal(recs.length, odd.length);
  for (const r of recs) { assert.equal(r.status, 'matched', r.ref); }
  for (const ref of odd) {
    assert.deepEqual(R.filterRecords(recs, { query: ref }).map((r) => r.ref), [ref], ref);
  }
});
