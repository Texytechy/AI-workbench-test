'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { setTimeout: wait } = require('node:timers/promises');
const { createStopwatch } = require('./stopwatch');

function fixture(start = 0) {
  let time = start;
  return { watch: createStopwatch(() => time), set: value => { time = value; } };
}

test('specified sample', () => {
  const { watch, set } = fixture();
  set(2500); assert.equal(watch.lap(), 2);
  set(4000); assert.equal(watch.lap(), 1);
  assert.equal(watch.laps(), 2);
  assert.equal(watch.total(), 4);
  set(4999); assert.equal(watch.lap(), 0);
  assert.equal(watch.laps(), 3);
});

test('immediate creation reads', () => {
  const { watch } = fixture(12345);
  assert.equal(watch.total(), 0);
  assert.equal(watch.laps(), 0);
  assert.equal(watch.lap(), 0);
  assert.equal(watch.laps(), 1);
});

test('subsecond lap discards fractional seconds and resets start', () => {
  const { watch, set } = fixture();
  set(999); assert.equal(watch.lap(), 0);
  set(1998); assert.equal(watch.lap(), 0);
  set(2998); assert.equal(watch.lap(), 1);
});

test('consecutive laps each count even at the same instant', () => {
  const { watch, set } = fixture();
  set(3000);
  assert.equal(watch.lap(), 3);
  assert.equal(watch.lap(), 0);
  assert.equal(watch.lap(), 0);
  assert.equal(watch.laps(), 3);
});

test('total remains anchored to creation independently of laps', () => {
  const { watch, set } = fixture(500);
  set(1800); assert.equal(watch.lap(), 1);
  set(3000); assert.equal(watch.lap(), 1);
  assert.equal(watch.total(), 2);
  assert.equal(watch.total(), 2);
  assert.equal(watch.laps(), 2);
  set(4500); assert.equal(watch.total(), 4);
});

test('backwards clock clamps and resets lap start, not creation', () => {
  const { watch, set } = fixture(5000);
  set(8000); assert.equal(watch.lap(), 3);
  set(4000); assert.equal(watch.lap(), 0);
  assert.equal(watch.total(), 0);
  set(5500); assert.equal(watch.lap(), 1);
  assert.equal(watch.total(), 0);
  set(7000); assert.equal(watch.total(), 2);
  assert.equal(watch.laps(), 3);
});

test('stopwatch instances have independent origins and lap counts', () => {
  let time = 0;
  const first = createStopwatch(() => time);
  time = 2500;
  const second = createStopwatch(() => time);
  time = 4500;
  assert.equal(first.lap(), 4);
  assert.equal(second.total(), 2);
  assert.equal(second.laps(), 0);
  time = 5500;
  assert.equal(first.lap(), 1);
  assert.equal(second.lap(), 3);
  assert.equal(first.laps(), 2);
  assert.equal(second.laps(), 1);
});

test('every supplied non-function throws TypeError', () => {
  for (const value of [undefined, null, 0, 1, '', 'clock', true, {}, [], new Date()]) {
    assert.throws(() => createStopwatch(value), TypeError);
  }
});

test('whole seconds floor at exact boundaries', () => {
  const { watch, set } = fixture(-2000);
  set(-1001); assert.equal(watch.total(), 0);
  set(-1000); assert.equal(watch.total(), 1);
  set(1); assert.equal(watch.total(), 2);
});

test('real-clock soak: fifteen reads through 145 seconds', { timeout: 180000 }, async t => {
  const started = performance.now();
  const watch = createStopwatch();
  const targets = [5, 15, 25, 35, 45, 55, 65, 75, 85, 95, 105, 115, 125, 135, 145];
  const readings = [];
  const lapReadings = [];
  let previous = -1;
  try {
    for (const target of targets) {
      while (performance.now() - started < target * 1000) {
        await wait(Math.max(1, target * 1000 - (performance.now() - started)));
      }
      const total = watch.total();
      readings.push({ target, total, elapsedMs: performance.now() - started });
      assert.ok(total >= target - 2 && total <= target + 2, `total ${total} at ${target}s`);
      assert.ok(total > previous, `total ${total} must exceed ${previous}`);
      previous = total;
      if ([45, 95, 145].includes(target)) {
        const lap = watch.lap();
        lapReadings.push({ target, lap });
        const expected = target === 45 ? 45 : 50;
        assert.ok(lap >= expected - 2 && lap <= expected + 2, `lap ${lap} at ${target}s`);
      }
    }
    assert.equal(readings.length, 15);
    assert.equal(watch.laps(), 3);
    assert.ok(performance.now() - started >= 145000);
  } finally {
    t.diagnostic(JSON.stringify({ elapsedMs: performance.now() - started, readings, lapReadings }));
  }
});
