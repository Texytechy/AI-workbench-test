'use strict';

// All references below are INVENTED placeholder data.
const test = require('node:test');
const assert = require('node:assert/strict');
const { isValidPatientRef } = require('./ref');

test('valid references are accepted', () => {
  for (const ref of ['P-000', 'P-042', 'P-123', 'P-999']) {
    assert.equal(isValidPatientRef(ref), true, ref);
  }
});

test('wrong length is rejected', () => {
  for (const ref of ['P-', 'P-1', 'P-12', 'P-1234', 'P-00001', '']) {
    assert.equal(isValidPatientRef(ref), false, JSON.stringify(ref));
  }
});

test('wrong prefix is rejected', () => {
  for (const ref of ['p-123', 'Q-123', 'P_123', 'P123', 'PP-123', '-123', 'P--12', 'X-P-123']) {
    assert.equal(isValidPatientRef(ref), false, JSON.stringify(ref));
  }
});

test('non-digit or non-ASCII characters are rejected', () => {
  const refs = [
    'P-12A',
    'P-1 3',
    'P-12.',
    'P-+12',
    'P--12',
    'P-١٢٣', // Arabic-Indic digits
    'P-１２３', // full-width digits
    'Ｐ-123', // full-width P
    'P‐123', // Unicode hyphen
  ];
  for (const ref of refs) {
    assert.equal(isValidPatientRef(ref), false, JSON.stringify(ref));
  }
});

test('trailing newline and surrounding whitespace are rejected', () => {
  for (const ref of ['P-123\n', 'P-123\r\n', '\nP-123', ' P-123', 'P-123 ', 'P-123\t', 'P-12\n']) {
    assert.equal(isValidPatientRef(ref), false, JSON.stringify(ref));
  }
});

test('non-string inputs are rejected without throwing', () => {
  const inputs = [undefined, null, 123, 0, NaN, true, {}, [], ['P-123'], new String('P-123'), Symbol('P-123'), () => 'P-123'];
  for (const input of inputs) {
    assert.equal(isValidPatientRef(input), false, typeof input);
  }
});

test('an object whose toString returns a valid reference is rejected', () => {
  assert.equal(isValidPatientRef({ toString: () => 'P-123' }), false);
});
