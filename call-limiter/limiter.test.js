'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { setTimeout: wait } = require('node:timers/promises');
const { performance } = require('node:perf_hooks');
const { createLimiter } = require('./limiter');

function clocked(maxCalls, windowMs) {
  let time = 0;
  return { limiter: createLimiter(maxCalls, windowMs, () => time), at(value) { time = value; } };
}

test('required sample', () => {
  const { limiter, at } = clocked(2, 1000);
  assert.equal(limiter.allow(), true);
  assert.equal(limiter.allow(), true);
  at(500);
  assert.equal(limiter.allow(), false);
  at(1001);
  assert.equal(limiter.allow(), true);
});
test('maxCalls=1 and exact boundary expiration', () => {
  const { limiter, at } = clocked(1, 1000);
  assert.equal(limiter.allow(), true);
  at(999);
  assert.equal(limiter.allow(), false);
  at(1000);
  assert.equal(limiter.allow(), true);
});
test('sliding expiration occurs one call at a time', () => {
  const { limiter, at } = clocked(2, 1000);
  assert.equal(limiter.allow(), true);
  at(400);
  assert.equal(limiter.allow(), true);
  at(1000);
  assert.equal(limiter.allow(), true);
  assert.equal(limiter.allow(), false);
  at(1399);
  assert.equal(limiter.allow(), false);
  at(1400);
  assert.equal(limiter.allow(), true);
});
test('refusals do not consume capacity or extend expiration', () => {
  const { limiter, at } = clocked(1, 1000);
  assert.equal(limiter.allow(), true);
  for (const time of [100, 500, 999]) {
    at(time);
    assert.equal(limiter.allow(), false);
  }
  at(1000);
  assert.equal(limiter.allow(), true);
});
test('idle gap removes all expired calls', () => {
  const { limiter, at } = clocked(2, 10);
  assert.equal(limiter.allow(), true);
  assert.equal(limiter.allow(), true);
  at(10000);
  assert.equal(limiter.allow(), true);
  assert.equal(limiter.allow(), true);
  assert.equal(limiter.allow(), false);
});
test('fractional windows and negative clock origins work', () => {
  const { limiter, at } = clocked(1, 0.5);
  at(-1);
  assert.equal(limiter.allow(), true);
  at(-0.75);
  assert.equal(limiter.allow(), false);
  at(-0.5);
  assert.equal(limiter.allow(), true);
});
test('instances keep separate state', () => {
  const a = clocked(1, 1000).limiter;
  const b = clocked(1, 1000).limiter;
  assert.equal(a.allow(), true);
  assert.equal(a.allow(), false);
  assert.equal(b.allow(), true);
});
test('invalid maxCalls throws RangeError', () => {
  for (const value of [0, -1, 1.5, NaN, Infinity, '2', null, undefined]) {
    assert.throws(() => createLimiter(value, 1000), RangeError);
  }
});
test('invalid windowMs throws RangeError', () => {
  for (const value of [0, -1, NaN, Infinity, -Infinity, '1000', null, undefined]) {
    assert.throws(() => createLimiter(2, value), RangeError);
  }
});
test('supplied nonfunction clock throws TypeError', () => {
  for (const value of [undefined, null, 0, 'clock', {}, true]) {
    assert.throws(() => createLimiter(2, 1000, value), TypeError);
  }
});
test('real-clock soak: 150 seconds, two calls per 60 seconds', { timeout: 190000 }, async t => {
  const limiter = createLimiter(2, 60000);
  const start = performance.now();
  const observations = [];
  for (let probe = 0; probe <= 15; probe++) {
    // Ten seconds plus a small margin avoids ambiguous exact-boundary sampling.
    if (probe > 0) await wait(10010);
    const before = Date.now();
    const allowed = limiter.allow();
    const after = Date.now();
    observations.push({ probe, before, after, allowed });
    if (allowed) {
      // The bounding timestamps also account for time spent inside allow().
      const certainlyRecent = observations.filter(item => item.allowed && item.before > after - 60000);
      assert.ok(certainlyRecent.length <= 2, JSON.stringify(observations));
    }
  }
  const elapsedMs = performance.now() - start;
  assert.ok(elapsedMs >= 150000);
  // Initial capacity and resumed capacity after each of the two full windows.
  for (const probe of [0, 1, 6, 7, 12, 13]) {
    assert.equal(observations[probe].allowed, true, `capacity at probe ${probe}`);
  }
  assert.equal(observations.filter(item => item.allowed).length, 6);
  t.diagnostic(JSON.stringify({ elapsedMs, allowed: 6, probes: 16, observations }));
});
