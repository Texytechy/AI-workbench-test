'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { createBackoff, waitAll } = require('./backoff');
const take = (backoff, count) => Array.from({ length: count }, () => backoff.next());

test('sample caps and resets', () => {
  const backoff = createBackoff(100, 2, 500);
  assert.deepEqual(take(backoff, 5), [100, 200, 400, 500, 500]);
  backoff.reset();
  assert.equal(backoff.next(), 100);
});

test('factor one stays at base with injected sleep', async () => {
  const seen = [];
  assert.equal(await waitAll(take(createBackoff(3, 1, 20), 4), async (ms) => seen.push(ms)), 12);
  assert.deepEqual(seen, [3, 3, 3, 3]);
});

test('schedule reaches maximum exactly and stays there', async () => {
  const seen = [];
  assert.equal(await waitAll(take(createBackoff(2, 2, 8), 5), async (ms) => seen.push(ms)), 30);
  assert.deepEqual(seen, [2, 4, 8, 8, 8]);
});

test('reset midway restarts the schedule', async () => {
  const backoff = createBackoff(2, 3, 100);
  assert.deepEqual(take(backoff, 2), [2, 6]);
  backoff.reset();
  const seen = [];
  assert.equal(await waitAll(take(backoff, 3), async (ms) => seen.push(ms)), 26);
  assert.deepEqual(seen, [2, 6, 18]);
});

test('empty list does not call injected sleep', async () => {
  assert.equal(await waitAll([], async () => assert.fail('unexpected sleep')), 0);
});

test('invalid baseMs throws RangeError', () => {
  for (const value of [0, -1, NaN, Infinity, -Infinity, '1', null, undefined]) {
    assert.throws(() => createBackoff(value, 2, 10), RangeError);
  }
});

test('invalid factor throws RangeError', () => {
  for (const value of [0, 0.9, -1, NaN, Infinity, '2', null, undefined]) {
    assert.throws(() => createBackoff(1, value, 10), RangeError);
  }
});

test('invalid maxMs throws RangeError', () => {
  for (const value of [0, 0.5, -1, NaN, Infinity, '10', null, undefined]) {
    assert.throws(() => createBackoff(1, 2, value), RangeError);
  }
});

test('invalid delays reject TypeError before injected sleep runs', async () => {
  for (const value of [undefined, null, {}, '1', 1, [-1], [NaN], [Infinity], ['1'], [null], [0, -1], new Array(1)]) {
    await assert.rejects(waitAll(value, async () => assert.fail('unexpected sleep')), TypeError);
  }
});

test('injected sleeps are awaited sequentially, including zero and fractions', async () => {
  const events = [];
  assert.equal(await waitAll([0, 0.5, 2], async (ms) => {
    events.push(`start ${ms}`);
    await Promise.resolve();
    events.push(`end ${ms}`);
  }), 2.5);
  assert.deepEqual(events, ['start 0', 'end 0', 'start 0.5', 'end 0.5', 'start 2', 'end 2']);
});

test('sleep rejection stops subsequent delays', async () => {
  const failure = new Error('synthetic failure');
  const seen = [];
  await assert.rejects(waitAll([1, 2, 3], async (ms) => {
    seen.push(ms);
    if (ms === 2) throw failure;
  }), (error) => error === failure);
  assert.deepEqual(seen, [1, 2]);
});

test('equal base and cap, fractional growth, and multiplication overflow', () => {
  assert.deepEqual(take(createBackoff(3, 2, 3), 3), [3, 3, 3]);
  assert.deepEqual(take(createBackoff(0.5, 1.5, 1), 4), [0.5, 0.75, 1, 1]);
  assert.deepEqual(take(createBackoff(1e308, 2, Number.MAX_VALUE), 3), [1e308, Number.MAX_VALUE, Number.MAX_VALUE]);
});

test('real-timer soak: four delays total 150 seconds', async (t) => {
  const delays = take(createBackoff(10000, 2, 80000), 4);
  assert.deepEqual(delays, [10000, 20000, 40000, 80000]);
  const start = performance.now();
  const total = await waitAll(delays);
  const elapsedMs = performance.now() - start;
  t.diagnostic(`soak elapsedMs=${elapsedMs}; totalMs=${total}`);
  assert.equal(total, 150000);
  assert.ok(elapsedMs >= 150000, `elapsed ${elapsedMs}ms below 150 seconds`);
  assert.ok(elapsedMs < 170000, `elapsed ${elapsedMs}ms reached 170 seconds`);
});
