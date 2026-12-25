'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { setTimeout: wait } = require('node:timers/promises');
const { createUptime } = require('./uptime');

function clock(start = 0) {
  let time = start;
  return { now: () => time, set: value => { time = value; } };
}

const format = seconds => `${Math.floor(seconds / 60)}m ${seconds % 60}s`;

test('required synthetic sample', () => {
  const c = clock();
  const uptime = createUptime(c.now);
  for (const [time, expected] of [[0, 0], [999, 0], [1000, 1], [59999, 59], [60000, 60], [125400, 125]]) {
    c.set(time);
    assert.equal(uptime.seconds(), expected);
    assert.equal(uptime.label(), format(expected));
  }
});

for (const [name, start, read, expected, label] of [
  ['immediate creation read', 12345, 12345, 0, '0m 0s'],
  ['last millisecond before full second', 12345, 13344, 0, '0m 0s'],
  ['exact first second from nonzero origin', 12345, 13345, 1, '0m 1s'],
  ['exactly one minute', 12345, 72345, 60, '1m 0s'],
  ['more than one hour preserves whole minutes', 12345, 3735345, 3723, '62m 3s'],
  ['clock before creation clamps to zero', 12345, 12344, 0, '0m 0s'],
  ['negative clock origin', -5000, -3000, 2, '0m 2s'],
  ['fractional elapsed milliseconds round down', 0, 1999.9, 1, '0m 1s'],
]) {
  test(name, () => {
    const c = clock(start);
    const uptime = createUptime(c.now);
    c.set(read);
    assert.equal(uptime.seconds(), expected);
    assert.equal(uptime.label(), label);
  });
}

test('independent uptime instances retain separate creation times', () => {
  const c = clock(1000);
  const first = createUptime(c.now);
  c.set(3500);
  const second = createUptime(c.now);
  c.set(6500);
  assert.equal(first.seconds(), 5);
  assert.equal(second.seconds(), 3);
  assert.equal(first.label(), '0m 5s');
  assert.equal(second.label(), '0m 3s');
});

test('every supplied non-function throws TypeError', () => {
  for (const value of [undefined, null, false, 0, 1, '', 'clock', {}, [], Symbol('clock')]) {
    assert.throws(() => createUptime(value), TypeError);
  }
});

test('backwards movement is clamped without resetting the origin', () => {
  const c = clock(10000);
  const uptime = createUptime(c.now);
  c.set(13000);
  assert.equal(uptime.seconds(), 3);
  c.set(0);
  assert.equal(uptime.seconds(), 0);
  c.set(14000);
  assert.equal(uptime.seconds(), 4);
});

test('real-clock soak: 15 actual waits through 145 seconds', { timeout: 390000 }, async t => {
  const started = performance.now();
  const uptime = createUptime();
  let previous = -1;
  try {
    for (let target = 5; target <= 145; target += 10) {
      // Recheck the monotonic deadline because timers can wake slightly early.
      while (performance.now() - started < target * 1000) {
        await wait(Math.max(1, target * 1000 - (performance.now() - started)));
      }
      const before = uptime.seconds();
      const label = uptime.label();
      const after = uptime.seconds();
      const elapsed = (performance.now() - started) / 1000;
      t.diagnostic(JSON.stringify({ target, elapsed, before, label, after }));
      assert.ok(before >= target - 2 && before <= target + 2, `target ${target}: got ${before}`);
      assert.ok(before > previous, `target ${target}: ${before} must exceed ${previous}`);
      assert.match(label, /^(0|[1-9]\d*)m (0|[1-9]\d*)s$/);
      // label() samples its own clock. Bracket it rather than assuming separate
      // calls are atomic across a second boundary; no retry hides a failure.
      const [, minutes, seconds] = /^(\d+)m (\d+)s$/.exec(label);
      const labelSeconds = Number(minutes) * 60 + Number(seconds);
      assert.ok(Number(seconds) < 60);
      assert.ok(labelSeconds >= before && labelSeconds <= after);
      assert.equal(label, format(labelSeconds));
      if (before === after) assert.equal(label, format(before));
      previous = before;
    }
  } finally {
    t.diagnostic(`Actual soak duration seconds: ${((performance.now() - started) / 1000).toFixed(6)}`);
  }
});
