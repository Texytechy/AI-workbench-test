'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateInvoiceTotals } = require('./validate.js');

// Synthetic sample from the requirement.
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

test('sample from the requirement passes', () => {
  assert.deepEqual(validateInvoiceTotals(sampleLines(), 300.0, 8, 24.0, 324.0), { ok: true });
});

test('wrong total is reported with expected and actual', () => {
  const result = validateInvoiceTotals(sampleLines(), 300.0, 8, 24.0, 325.0);
  assert.equal(result.ok, false);
  assert.deepEqual(codes(result), ['TOTAL_MISMATCH']);
  assert.equal(result.faults[0].field, 'total');
  assert.equal(result.faults[0].expected, '324.00');
  assert.equal(result.faults[0].actual, '325.00');
});

test('wrong line total names the line', () => {
  const lines = sampleLines();
  lines[1].lineTotal = 121.0;
  // subtotal is consistent with the stated (wrong) line totals, so only the line is faulted
  const result = validateInvoiceTotals(lines, 301.0, 8, 24.08, 325.08);
  assert.deepEqual(codes(result), ['LINE_TOTAL_MISMATCH']);
  assert.equal(result.faults[0].field, 'lines[1].lineTotal');
  assert.equal(result.faults[0].expected, '120.00');
  assert.equal(result.faults[0].actual, '121.00');
});

test('wrong subtotal is reported', () => {
  const result = validateInvoiceTotals(sampleLines(), 310.0, 8, 24.8, 334.8);
  assert.deepEqual(codes(result), ['SUBTOTAL_MISMATCH']);
  assert.equal(result.faults[0].expected, '300.00');
});

test('wrong tax is reported', () => {
  const result = validateInvoiceTotals(sampleLines(), 300.0, 8, 25.0, 325.0);
  assert.deepEqual(codes(result), ['TAX_MISMATCH']);
  assert.equal(result.faults[0].expected, '24.00');
});

test('rounding: line total rounds half up after multiplication without float error', () => {
  // 3 x 0.335 = 1.005 exactly -> 1.01 (binary floats would give 1.00499999...)
  const lines = [{ quantity: 3, unitPrice: 0.335, lineTotal: 1.01 }];
  assert.deepEqual(validateInvoiceTotals(lines, 1.01, 0, 0, 1.01), { ok: true });
  const roundedDown = [{ quantity: 3, unitPrice: 0.335, lineTotal: 1.0 }];
  assert.deepEqual(codes(validateInvoiceTotals(roundedDown, 1.0, 0, 0, 1.0)), ['LINE_TOTAL_MISMATCH']);
});

test('rounding: tax rounds half up to cents', () => {
  // 0.10 x 5% = 0.005 -> 0.01 ; 10.05 x 5% = 0.5025 -> 0.50
  const small = [{ quantity: 1, unitPrice: 0.1, lineTotal: 0.1 }];
  assert.deepEqual(validateInvoiceTotals(small, 0.1, 5, 0.01, 0.11), { ok: true });
  const mid = [{ quantity: 1, unitPrice: 10.05, lineTotal: 10.05 }];
  assert.deepEqual(validateInvoiceTotals(mid, 10.05, 5, 0.5, 10.55), { ok: true });
  assert.deepEqual(codes(validateInvoiceTotals(mid, 10.05, 5, 0.51, 10.56)), ['TAX_MISMATCH']);
});

test('empty line list is a fault, not an exception', () => {
  const result = validateInvoiceTotals([], 0, 8, 0, 0);
  assert.equal(result.ok, false);
  assert.deepEqual(codes(result), ['EMPTY_LINES']);
  assert.equal(result.faults[0].field, 'lines');
});

test('negative unit price is a fault', () => {
  const lines = [{ quantity: 1, unitPrice: -5, lineTotal: -5 }];
  const result = validateInvoiceTotals(lines, -5, 0, 0, -5);
  assert.ok(codes(result).includes('NEGATIVE_UNIT_PRICE'));
  assert.ok(result.faults.some((f) => f.field === 'lines[0].unitPrice'));
});

test('non-array lines and bad numbers are faults, never exceptions', () => {
  assert.doesNotThrow(() => validateInvoiceTotals(undefined, null, 'x', NaN, Infinity));
  const result = validateInvoiceTotals(undefined, null, 'x', NaN, Infinity);
  assert.equal(result.ok, false);
  assert.ok(codes(result).includes('INVALID_LINES'));
  assert.ok(result.faults.some((f) => f.field === 'subtotal' && f.code === 'INVALID_NUMBER'));
  assert.ok(result.faults.some((f) => f.field === 'taxRatePercent'));
  const nullLine = validateInvoiceTotals([null], 0, 0, 0, 0);
  assert.deepEqual(codes(nullLine), ['INVALID_LINE']);
});

test('stated amounts with more than 2 decimals are faults', () => {
  const lines = [{ quantity: 1, unitPrice: 1.005, lineTotal: 1.005 }];
  const result = validateInvoiceTotals(lines, 1.01, 0, 0, 1.01);
  assert.ok(codes(result).includes('INVALID_AMOUNT'));
  assert.equal(result.faults[0].field, 'lines[0].lineTotal');
});

test('negative quantity is a fault, not an exception', () => {
  const lines = [{ description: 'Synthetic return', quantity: -2, unitPrice: 5, lineTotal: -10 }];
  assert.doesNotThrow(() => validateInvoiceTotals(lines, -10, 0, 0, -10));
  const result = validateInvoiceTotals(lines, -10, 0, 0, -10);
  assert.equal(result.ok, false);
  const fault = result.faults.find((f) => f.code === 'NEGATIVE_QUANTITY');
  assert.ok(fault, 'expected a NEGATIVE_QUANTITY fault');
  assert.equal(fault.field, 'lines[0].quantity');
  assert.equal(fault.actual, '-2');
});

test('sparse arrays: every line position is validated, holes are INVALID_LINE', () => {
  const onlyHole = validateInvoiceTotals(new Array(1), 0, 0, 0, 0);
  assert.equal(onlyHole.ok, false);
  assert.deepEqual(codes(onlyHole), ['INVALID_LINE']);
  assert.equal(onlyHole.faults[0].field, 'lines[0]');

  // eslint-disable-next-line no-sparse-arrays
  const trailingHole = [sampleLines()[0], ,];
  assert.equal(trailingHole.length, 2);
  const result = validateInvoiceTotals(trailingHole, 125.0, 0, 0, 125.0);
  assert.equal(result.ok, false);
  assert.deepEqual(codes(result), ['INVALID_LINE']);
  assert.equal(result.faults[0].field, 'lines[1]');

  const middle = sampleLines();
  delete middle[1];
  const mid = validateInvoiceTotals(middle, 300.0, 8, 24.0, 324.0);
  assert.equal(mid.ok, false);
  assert.ok(mid.faults.some((f) => f.code === 'INVALID_LINE' && f.field === 'lines[1]'));
});

test('non-coercible inputs produce faults, never exceptions', () => {
  const bare = Object.create(null);
  const hostile = {
    [Symbol.toPrimitive]() { throw new Error('must not be called'); },
    toString() { throw new Error('must not be called'); },
  };
  const weird = [bare, hostile, Symbol('s'), 10n, () => 1, [1], 'abc'];
  for (const value of weird) {
    assert.doesNotThrow(() => validateInvoiceTotals(sampleLines(), value, 8, 24.0, 324.0));
    const asSubtotal = validateInvoiceTotals(sampleLines(), value, 8, 24.0, 324.0);
    assert.equal(asSubtotal.ok, false);
    assert.ok(asSubtotal.faults.some((f) => f.field === 'subtotal' && f.code === 'INVALID_NUMBER'));
    for (const f of asSubtotal.faults) assert.equal(typeof f.actual === 'undefined' || typeof f.actual === 'string', true);

    assert.doesNotThrow(() => validateInvoiceTotals(sampleLines(), 300.0, value, value, value));
    const lines = [{ quantity: value, unitPrice: value, lineTotal: value }];
    assert.doesNotThrow(() => validateInvoiceTotals(lines, 0, 0, 0, 0));
    const lineResult = validateInvoiceTotals(lines, 0, 0, 0, 0);
    assert.ok(lineResult.faults.some((f) => f.field === 'lines[0].quantity' && f.code === 'INVALID_NUMBER'));
  }
  assert.equal(validateInvoiceTotals(sampleLines(), bare, 8, 24.0, 324.0).faults[0].actual, 'object');
});

test('a line whose getter throws is a fault, not an exception', () => {
  const line = { unitPrice: 1, lineTotal: 1 };
  Object.defineProperty(line, 'quantity', { enumerable: true, get() { throw new Error('boom'); } });
  assert.doesNotThrow(() => validateInvoiceTotals([line], 1, 0, 0, 1));
  const result = validateInvoiceTotals([line], 1, 0, 0, 1);
  assert.deepEqual(codes(result), ['INVALID_LINE']);
  assert.equal(result.faults[0].field, 'lines[0]');
});
