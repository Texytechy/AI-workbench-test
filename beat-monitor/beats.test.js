'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { setTimeout: wait } = require('node:timers/promises');
const { performance } = require('node:perf_hooks');
const { createBeatMonitor } = require('./beats');

function clock(interval = 1000, initial = 0) {
  let time = initial;
  return { monitor: createBeatMonitor(interval, () => time), set(value) { time = value; } };
}

test('required injected-clock sample', () => {
  const { monitor, set } = clock();
  for (const [time, expected] of [[999, 0], [1000, 1], [2500, 2]]) {
    set(time); assert.equal(monitor.missed(), expected);
  }
  set(2600); monitor.beat();
  set(3599); assert.equal(monitor.missed(), 0);
  set(3600); assert.equal(monitor.missed(), 1);
});

test('immediate read records creation time', () => {
  assert.equal(clock(1000, 76543).monitor.missed(), 0);
});
test('beat restarts accumulated count', () => {
  const { monitor, set } = clock();
  set(7800); assert.equal(monitor.missed(), 7);
  monitor.beat(); assert.equal(monitor.missed(), 0);
  set(8799); assert.equal(monitor.missed(), 0);
});
test('exact interval boundary counts one', () => {
  const { monitor, set } = clock(25, 100);
  set(124); assert.equal(monitor.missed(), 0);
  set(125); assert.equal(monitor.missed(), 1);
});
test('several intervals floor the elapsed quotient', () => {
  const { monitor, set } = clock(10);
  set(99); assert.equal(monitor.missed(), 9);
  set(100); assert.equal(monitor.missed(), 10);
});
test('two monitors retain independent state', () => {
  let time = 0;
  const first = createBeatMonitor(100, () => time);
  const second = createBeatMonitor(100, () => time);
  time = 250; first.beat();
  assert.equal(first.missed(), 0);
  assert.equal(second.missed(), 2);
});
test('invalid intervals throw RangeError', () => {
  for (const value of [0, -1, NaN, Infinity, -Infinity, '1000', null, undefined, {}, 1n]) {
    assert.throws(() => createBeatMonitor(value), RangeError);
  }
});
test('nonfunction clocks throw TypeError', () => {
  for (const value of [null, 0, 'clock', {}, [], true]) {
    assert.throws(() => createBeatMonitor(1000, value), TypeError);
  }
});
test('positive fractional intervals work', () => {
  const { monitor, set } = clock(0.5);
  set(1.75); assert.equal(monitor.missed(), 3);
});

test('real-clock soak: 15 reads over at least 140 seconds', { timeout: 190000 }, async (t) => {
  const started = performance.now();
  const monitor = createBeatMonitor(45000);
  const ones = new Set([50, 110, 120, 130, 140]);
  const readings = [];
  for (let seconds = 0; seconds <= 140; seconds += 10) {
    const target = started + seconds * 1000;
    while (performance.now() < target) {
      await wait(Math.max(1, Math.ceil(target - performance.now())));
    }
    if (seconds === 60) monitor.beat();
    readings.push({ seconds, elapsedMs: performance.now() - started, missed: monitor.missed() });
  }
  const elapsedMs = performance.now() - started;
  t.diagnostic(JSON.stringify({ elapsedMs, readings }));
  assert.ok(elapsedMs >= 140000, `elapsed ${elapsedMs}ms`);
  assert.equal(readings.length, 15);
  for (const reading of readings) {
    assert.equal(reading.missed, ones.has(reading.seconds) ? 1 : 0, `read at ${reading.seconds}s`);
  }
});
