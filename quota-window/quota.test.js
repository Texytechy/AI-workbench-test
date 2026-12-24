'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { setTimeout: wait } = require('node:timers/promises');
const { createQuota } = require('./quota');

function clock(initial = 0) {
  let value = initial;
  return { now: () => value, set: next => { value = next; } };
}

test('required sample', () => {
  const c = clock();
  const q = createQuota(2, 1000, c.now);
  assert.equal(q.take(), true);
  c.set(100); assert.equal(q.take(), true);
  c.set(200); assert.equal(q.take(), false);
  c.set(999); assert.equal(q.remaining(), 0);
  c.set(1000); assert.equal(q.remaining(), 2);
  assert.equal(q.take(), true);
});

test('remaining immediately after creation and repeated reads', () => {
  const q = createQuota(3, 1000, () => 42);
  assert.equal(q.remaining(), 3);
  assert.equal(q.remaining(), 3);
});

test('refusal counts nothing and reads do not grant', () => {
  const c = clock();
  const q = createQuota(1, 100, c.now);
  assert.equal(q.take(), true);
  for (let i = 0; i < 10; i++) assert.equal(q.take(), false);
  assert.equal(q.remaining(), 0);
  c.set(100);
  assert.equal(q.remaining(), 1);
  assert.equal(q.take(), true);
  assert.equal(q.remaining(), 0);
});

test('exact window boundary is relative to creation', () => {
  const c = clock(123);
  const q = createQuota(1, 1000, c.now);
  assert.equal(q.take(), true);
  c.set(1122); assert.equal(q.take(), false);
  c.set(1123); assert.equal(q.take(), true);
  assert.equal(q.remaining(), 0);
});

test('jump over multiple windows discards old grants', () => {
  const c = clock();
  const q = createQuota(2, 100, c.now);
  q.take(); q.take();
  c.set(1050);
  assert.equal(q.remaining(), 2);
  assert.equal(q.take(), true);
  c.set(1099); assert.equal(q.remaining(), 1);
  c.set(1100); assert.equal(q.remaining(), 2);
});

test('quota instances have independent state and creation anchors', () => {
  const c = clock();
  const first = createQuota(1, 100, c.now);
  first.take();
  c.set(50);
  const second = createQuota(1, 100, c.now);
  assert.equal(second.remaining(), 1);
  second.take();
  c.set(100);
  assert.equal(first.remaining(), 1);
  assert.equal(second.remaining(), 0);
  c.set(150); assert.equal(second.remaining(), 1);
});

test('fractional positive window lengths are supported', () => {
  const c = clock();
  const q = createQuota(1, 0.5, c.now);
  assert.equal(q.take(), true);
  c.set(0.49); assert.equal(q.take(), false);
  c.set(0.5); assert.equal(q.take(), true);
});

test('invalid limits throw RangeError', () => {
  for (const value of [0, -1, 1.5, NaN, Infinity, '2', null, undefined]) {
    assert.throws(() => createQuota(value, 100), RangeError);
  }
});

test('invalid window lengths throw RangeError', () => {
  for (const value of [0, -1, NaN, Infinity, -Infinity, '100', null, undefined]) {
    assert.throws(() => createQuota(1, value), RangeError);
  }
});

test('nonfunction clocks throw TypeError', () => {
  for (const value of [null, 0, 'clock', {}, true]) {
    assert.throws(() => createQuota(1, 100, value), TypeError);
  }
});

test('real-clock soak: fifteen calls across four fixed windows', { timeout: 180000 }, async t => {
  const started = performance.now();
  const quota = createQuota(3, 40000);
  const observations = [];
  for (let seconds = 5; seconds <= 145; seconds += 10) {
    const targetMs = seconds * 1000;
    while (performance.now() - started < targetMs) {
      await wait(Math.max(1, targetMs - (performance.now() - started)));
    }
    const granted = quota.take();
    const elapsedMs = performance.now() - started;
    observations.push({ targetSeconds: seconds, elapsedMs, granted });
    t.diagnostic(JSON.stringify(observations.at(-1)));
  }
  const elapsedMs = performance.now() - started;
  t.diagnostic(`actual soak elapsed milliseconds: ${elapsedMs}`);
  assert.ok(elapsedMs >= 145000);
  assert.deepEqual(observations.filter(row => !row.granted).map(row => row.targetSeconds), [35, 75, 115]);
  assert.equal(observations.filter(row => row.granted).length, 12);
  assert.equal(observations.length, 15);
  for (const row of observations) {
    assert.ok(row.elapsedMs >= row.targetSeconds * 1000);
    assert.ok(row.elapsedMs < row.targetSeconds * 1000 + 5000, 'call must remain before the next window boundary');
  }
});
