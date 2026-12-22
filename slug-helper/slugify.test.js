'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { slugify } = require('./slugify.js');

test('sample from the requirement', () => {
  assert.equal(slugify('  Hello, World! Café 2026 '), 'hello-world-cafe-2026');
});

test('accented Latin letters lose their accents', () => {
  assert.equal(slugify('été À Zürich Ñandú'), 'ete-a-zurich-nandu');
});

test('accent given as decomposed combining mark is also removed', () => {
  assert.equal(slugify('Café'), 'cafe');
});

test('repeated separators collapse to one hyphen', () => {
  assert.equal(slugify('a -- b __ c!!!d...e'), 'a-b-c-d-e');
});

test('leading and trailing separators are removed', () => {
  assert.equal(slugify('---Hello---'), 'hello');
  assert.equal(slugify('!!!abc???'), 'abc');
});

test('uppercase becomes lowercase and digits are kept', () => {
  assert.equal(slugify('ABC123xyz'), 'abc123xyz');
});

test('default maxLength is 60', () => {
  const out = slugify('a'.repeat(100));
  assert.equal(out, 'a'.repeat(60));
});

test('truncation cuts to maxLength', () => {
  assert.equal(slugify('hello world', 5), 'hello');
  assert.equal(slugify('abcdef', 3), 'abc');
});

test('truncation never ends in a hyphen', () => {
  // 'hello-world' cut at 6 would be 'hello-'
  assert.equal(slugify('hello world', 6), 'hello');
  const out = slugify('ab cd ef gh', 6);
  assert.equal(out, 'ab-cd');
  assert.ok(!out.endsWith('-'));
});

test('maxLength of 1 is allowed', () => {
  assert.equal(slugify('Hello', 1), 'h');
});

test('text with no usable character returns empty string', () => {
  assert.equal(slugify(''), '');
  assert.equal(slugify('   '), '');
  assert.equal(slugify('!@#$%^&*()'), '');
  assert.equal(slugify('☃❤'), '');
});

test('non-string text throws TypeError', () => {
  for (const bad of [undefined, null, 42, {}, [], true, Symbol('s')]) {
    assert.throws(() => slugify(bad), TypeError);
  }
});

test('maxLength below 1 throws RangeError', () => {
  assert.throws(() => slugify('abc', 0), RangeError);
  assert.throws(() => slugify('abc', -5), RangeError);
  assert.throws(() => slugify('abc', 0.5), RangeError);
});

test('assumption: non-number or NaN maxLength throws RangeError', () => {
  assert.throws(() => slugify('abc', NaN), RangeError);
  assert.throws(() => slugify('abc', '10'), RangeError);
  assert.throws(() => slugify('abc', null), RangeError);
});

test('assumption: non-integer maxLength is rounded down', () => {
  assert.equal(slugify('abcdef', 3.9), 'abc');
});

test('TypeError for text is checked before maxLength', () => {
  assert.throws(() => slugify(5, 0), TypeError);
});
