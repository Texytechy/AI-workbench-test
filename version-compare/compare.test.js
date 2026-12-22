'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { compareVersions } = require('./compare');

const valid = [
  ['required sample', 'v1.10', '1.9.5', 1],
  ['different lengths equal', '1.2', '1.2.0.0', 0],
  ['lower version', '1.2.3', '1.2.4', -1],
  ['uppercase prefix', 'V3', '3.0', 0],
  ['surrounding whitespace', ' \t v2.1\n', '2.1', 0],
  ['numeric rather than lexical', '1.10', '1.9', 1],
  ['fourth component', '1.0.0.1', '1', 1],
  ['zero padding', '0', '0.0.0.0', 0],
  ['beyond safe integer', '9007199254740992', '9007199254740993', -1],
  ['very large component', '9'.repeat(400), '1'.repeat(401), -1],
];
for (const [name, a, b, expected] of valid) {
  test(name, () => {
    assert.equal(compareVersions(a, b), expected);
    assert.equal(compareVersions(b, a), expected === 0 ? 0 : -expected);
  });
}

const invalid = [
  ['', /empty version/], ['   ', /empty version/], ['v', /empty version/],
  ['1.2.3.4.5', /more than four/],
  ['1..2', /empty component/], ['.1', /empty component/], ['1.', /empty component/],
  ['01', /leading zero/], ['1.00', /leading zero/],
  ['-1', /unsigned whole/], ['+1', /unsigned whole/], ['1.2a', /unsigned whole/],
  ['1e2', /unsigned whole/], ['1 2', /unsigned whole/], ['v 1', /unsigned whole/],
  ['vv1', /unsigned whole/], ['１', /unsigned whole/],
];
for (const [value, message] of invalid) {
  test(`reject invalid ${JSON.stringify(value)} in either argument`, () => {
    for (const args of [[value, '1'], ['1', value]]) {
      assert.throws(() => compareVersions(...args), { name: 'RangeError', message });
    }
  });
}
for (const value of [undefined, null, 1, NaN, true, {}, [], new String('1'), 1n]) {
  test(`reject non-string ${String(value)} (${typeof value})`, () => {
    assert.throws(() => compareVersions(value, '1'), TypeError);
    assert.throws(() => compareVersions('1', value), TypeError);
  });
}
test('validate both operands before comparison', () => {
  assert.throws(() => compareVersions('9', '1.bad'), RangeError);
});
