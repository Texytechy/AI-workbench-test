'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { setTimeout: delay } = require('node:timers/promises');
const { createStaleFlag } = require('./stale');

function clock() {
  let time = 0;
  return { now: () => time, set: value => { time = value; } };
}

test('required sample: 999/1000 and refresh at 1200', () => {
  const c = clock();
  const flag = createStaleFlag(1000, c.now);
  for (const [time, expected] of [[999, false], [1000, true]]) {
    c.set(time);
    assert.equal(flag.isStale(), expected);
  }
  c.set(1200);
  flag.refresh();
  c.set(2199);
  assert.equal(flag.isStale(), false);
  c.set(2200);
  assert.equal(flag.isStale(), true);
});

test('immediate read is fresh at a nonzero creation time', () => {
  const c = clock();
  c.set(400);
  assert.equal(createStaleFlag(1, c.now).isStale(), false);
});

test('refresh restarts age before expiry', () => {
  const c = clock();
  const flag = createStaleFlag(100, c.now);
  c.set(90);
  flag.refresh();
  c.set(100);
  assert.equal(flag.isStale(), false);
  c.set(190);
  assert.equal(flag.isStale(), true);
});

test('exact-age boundary includes equality', () => {
  const c = clock();
  const flag = createStaleFlag(10, c.now);
  c.set(9);
  assert.equal(flag.isStale(), false);
  c.set(10);
  assert.equal(flag.isStale(), true);
  c.set(11);
  assert.equal(flag.isStale(), true);
});

test('flags have independent refresh state', () => {
  const c = clock();
  const first = createStaleFlag(10, c.now);
  const second = createStaleFlag(10, c.now);
  c.set(9);
  first.refresh();
  c.set(10);
  assert.equal(first.isStale(), false);
  assert.equal(second.isStale(), true);
});

test('invalid ages throw RangeError', () => {
  for (const age of [0, -1, NaN, Infinity, -Infinity, '10', null, undefined, {}, 1n]) {
    assert.throws(() => createStaleFlag(age, () => 0), RangeError);
  }
});

test('nonfunction clocks throw TypeError', () => {
  for (const now of [null, 0, 'clock', {}, [], true]) {
    assert.throws(() => createStaleFlag(10, now), TypeError);
  }
});

test('refresh revives an expired flag and fractional positive ages work', () => {
  const c = clock();
  const flag = createStaleFlag(0.5, c.now);
  c.set(1);
  assert.equal(flag.isStale(), true);
  flag.refresh();
  assert.equal(flag.isStale(), false);
  c.set(1.5);
  assert.equal(flag.isStale(), true);
});

test('real-clock soak: 150 seconds, 16 reads, refresh at 60 seconds', { timeout: 190000 }, async t => {
  const start = performance.now();
  const flag = createStaleFlag(25000);
  const freshSeconds = new Set([0, 10, 20, 60, 70, 80]);
  let refreshedAtMs;
  const failures = [];
  for (let second = 0; second <= 150; second += 10) {
    // A 50ms guard keeps actual reads at least 5s from expiry despite timer jitter.
    const guard = [10, 20, 70, 80].includes(second) ? -50 : (second === 0 || second === 60 ? 0 : 50);
    const target = second * 1000 + guard;
    while (performance.now() - start < target) {
      await delay(Math.max(1, target - (performance.now() - start)));
    }
    if (second === 60) {
      flag.refresh();
      refreshedAtMs = performance.now() - start;
    }
    const elapsedMs = performance.now() - start;
    const ageMs = second >= 60 ? elapsedMs - refreshedAtMs : elapsedMs;
    const actual = flag.isStale();
    const expected = !freshSeconds.has(second);
    t.diagnostic(JSON.stringify({ second, elapsedMs, ageMs, actual, expected }));
    if (Math.abs(ageMs - 25000) < 5000) failures.push(`read at ${second}s too close to age boundary: ${ageMs}ms`);
    if (actual !== expected) failures.push(`read at ${second}s: expected ${expected}, got ${actual}`);
  }
  const elapsedMs = performance.now() - start;
  t.diagnostic(`real soak elapsed milliseconds: ${elapsedMs}`);
  assert.ok(elapsedMs >= 150000);
  assert.deepEqual(failures, []);
});
