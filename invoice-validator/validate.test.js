'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateInvoiceTotals, roundHalfUpToCents, formatCents } = require('./validate.js');

// Synthetic sample invoice from the brief.
function sampleLines() {
  return [
    { description: 'Blue widget', quantity: 10, unitPrice: 12.5, lineTotal: 125.0 },
    { description: 'Red gadget', quantity: 4, unitPrice: 30.0, lineTotal: 120.0 },
    { description: 'Setup service', quantity: 1, unitPrice: 55.0, lineTotal: 55.0 },
  ];
}

function codes(result) {
  return result.ok ? [] : result.faults.map((f) => f.code);
}

test('sample invoice passes', () => {
  assert.deepEqual(validateInvoiceTotals(sampleLines(), 300.0, 8, 24.0, 324.0), { ok: true });
});

test('sample invoice passes with decimal strings', () => {
  const lines = sampleLines().map((l) => ({
    ...l,
    quantity: String(l.quantity),
    unitPrice: l.unitPrice.toFixed(2),
    lineTotal: l.lineTotal.toFixed(2),
  }));
  assert.deepEqual(validateInvoiceTotals(lines, '300.00', '8', '24.00', '324.00'), { ok: true });
});

test('wrong total is reported', () => {
  const r = validateInvoiceTotals(sampleLines(), 300, 8, 24, 325);
  assert.equal(r.ok, false);
  assert.deepEqual(r.faults, [
    { code: 'TOTAL_MISMATCH', field: 'total', message: 'total is 325.00 but should be 324.00', expected: '324.00', actual: '325.00' },
  ]);
});

test('wrong line total is reported with its line index', () => {
  const lines = sampleLines();
  lines[1].lineTotal = 121.0;
  const r = validateInvoiceTotals(lines, 300, 8, 24, 324);
  assert.equal(r.ok, false);
  assert.deepEqual(codes(r), ['LINE_TOTAL_MISMATCH']);
  assert.equal(r.faults[0].field, 'lines[1].lineTotal');
  assert.equal(r.faults[0].expected, '120.00');
  assert.equal(r.faults[0].actual, '121.00');
});

test('wrong subtotal is reported', () => {
  const r = validateInvoiceTotals(sampleLines(), 299.99, 8, 24, 324);
  assert.deepEqual(codes(r), ['SUBTOTAL_MISMATCH']);
  assert.equal(r.faults[0].expected, '300.00');
  assert.equal(r.faults[0].actual, '299.99');
});

test('wrong tax is reported', () => {
  const r = validateInvoiceTotals(sampleLines(), 300, 8, 24.01, 324);
  assert.deepEqual(codes(r), ['TAX_MISMATCH']);
  assert.equal(r.faults[0].expected, '24.00');
});

test('empty line list returns a fault, not an exception', () => {
  const r = validateInvoiceTotals([], 0, 8, 0, 0);
  assert.equal(r.ok, false);
  assert.deepEqual(codes(r), ['EMPTY_LINES']);
});

test('negative quantity returns a fault', () => {
  const lines = sampleLines();
  lines[0].quantity = -10;
  lines[0].lineTotal = -125;
  const r = validateInvoiceTotals(lines, 50, 8, 4, 54);
  assert.equal(r.ok, false);
  assert.deepEqual(codes(r), ['NEGATIVE_QUANTITY']);
  assert.equal(r.faults[0].field, 'lines[0].quantity');
});

test('negative unit price returns a fault', () => {
  const lines = sampleLines();
  lines[2].unitPrice = -55;
  lines[2].lineTotal = -55;
  const r = validateInvoiceTotals(lines, 190, 8, 15.2, 205.2);
  assert.equal(r.ok, false);
  assert.deepEqual(codes(r), ['NEGATIVE_UNIT_PRICE']);
  assert.equal(r.faults[0].field, 'lines[2].unitPrice');
});

test('half-up rounding on line total: 1 x 0.125 = 0.13 (not banker\'s 0.12)', () => {
  const lines = [{ description: 'Bolt', quantity: 1, unitPrice: 0.125, lineTotal: 0.13 }];
  assert.deepEqual(validateInvoiceTotals(lines, 0.13, 0, 0, 0.13), { ok: true });
  lines[0].lineTotal = 0.12;
  const r = validateInvoiceTotals(lines, 0.13, 0, 0, 0.13);
  assert.deepEqual(codes(r), ['LINE_TOTAL_MISMATCH']);
  assert.equal(r.faults[0].expected, '0.13');
});

test('half-up rounding avoids float error: 1 x 1.005 = 1.01', () => {
  // Math.round(1.005 * 100) / 100 === 1 in binary floating point.
  const lines = [{ description: 'Washer', quantity: 1, unitPrice: 1.005, lineTotal: 1.01 }];
  assert.deepEqual(validateInvoiceTotals(lines, 1.01, 0, 0, 1.01), { ok: true });
});

test('half-up rounding on tax: 20.10 at 5% = 1.005 -> 1.01', () => {
  const lines = [{ description: 'Cable', quantity: 1, unitPrice: 20.1, lineTotal: 20.1 }];
  assert.deepEqual(validateInvoiceTotals(lines, 20.1, 5, 1.01, 21.11), { ok: true });
  const r = validateInvoiceTotals(lines, 20.1, 5, 1.0, 21.1);
  assert.deepEqual(codes(r), ['TAX_MISMATCH', 'TOTAL_MISMATCH']);
});

test('just below half rounds down: 10.09 at 5% = 0.5045 -> 0.50', () => {
  const lines = [{ description: 'Clip', quantity: 1, unitPrice: 10.09, lineTotal: 10.09 }];
  assert.deepEqual(validateInvoiceTotals(lines, 10.09, 5, 0.5, 10.59), { ok: true });
});

test('fractional tax rate: 100.00 at 7.25% = 7.25; 0.10 at 5% = 0.005 -> 0.01', () => {
  const a = [{ quantity: 2, unitPrice: 50, lineTotal: 100 }];
  assert.deepEqual(validateInvoiceTotals(a, 100, 7.25, 7.25, 107.25), { ok: true });
  const b = [{ quantity: 1, unitPrice: 0.1, lineTotal: 0.1 }];
  assert.deepEqual(validateInvoiceTotals(b, 0.1, 5, 0.01, 0.11), { ok: true });
});

test('fractional quantity is rounded half up: 1.5 x 0.33 = 0.495 -> 0.50', () => {
  const lines = [{ quantity: 1.5, unitPrice: 0.33, lineTotal: 0.5 }];
  assert.deepEqual(validateInvoiceTotals(lines, 0.5, 0, 0, 0.5), { ok: true });
});

test('multiple faults are all reported', () => {
  const lines = sampleLines();
  lines[0].lineTotal = 1;
  const r = validateInvoiceTotals(lines, 1, 8, 1, 1);
  assert.deepEqual(codes(r), ['LINE_TOTAL_MISMATCH', 'SUBTOTAL_MISMATCH', 'TAX_MISMATCH', 'TOTAL_MISMATCH']);
});

test('invalid inputs return faults, never throw', () => {
  assert.deepEqual(codes(validateInvoiceTotals(undefined, 0, 8, 0, 0)), ['INVALID_LINES']);
  assert.deepEqual(codes(validateInvoiceTotals([null], 0, 8, 0, 0)), ['INVALID_LINE']);
  const r = validateInvoiceTotals([{ quantity: 'abc', unitPrice: NaN, lineTotal: '1.234' }], 'x', null, 1e21, Infinity);
  assert.equal(r.ok, false);
  assert.deepEqual(codes(r), ['INVALID_NUMBER', 'INVALID_NUMBER', 'TOO_MANY_DECIMALS', 'INVALID_NUMBER', 'INVALID_NUMBER', 'INVALID_NUMBER', 'INVALID_NUMBER']);
});

test('negative tax rate and over-precise money are faults', () => {
  const r = validateInvoiceTotals(sampleLines(), 300.001, -8, 24, 324);
  assert.deepEqual(codes(r), ['TOO_MANY_DECIMALS', 'NEGATIVE_TAX_RATE']);
});

test('helpers: roundHalfUpToCents and formatCents', () => {
  assert.equal(roundHalfUpToCents(125n, 3), 13n); // 0.125 -> 0.13
  assert.equal(roundHalfUpToCents(124n, 3), 12n); // 0.124 -> 0.12
  assert.equal(roundHalfUpToCents(5n, 0), 500n); // 5 -> 5.00
  assert.equal(formatCents(5n), '0.05');
  assert.equal(formatCents(32400n), '324.00');
});
