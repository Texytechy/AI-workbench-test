'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');
const { createThrottle } = require('./throttle');

function clock(gap = 1000) {
  let time = 0;
  return { throttle: createThrottle(gap, () => time), set: value => { time = value; } };
}

test('specified 0, 999, 1000 sample', () => {
  const { throttle: t, set } = clock();
  assert.equal(t.tryCall(), true);
  set(999);
  assert.equal(t.tryCall(), false);
  assert.equal(t.waitMs(), 1);
  set(1000);
  assert.equal(t.tryCall(), true);
});
test('wait before first acceptance is zero and does not accept', () => {
  const { throttle: t } = clock();
  assert.equal(t.waitMs(), 0);
  assert.equal(t.waitMs(), 0);
  assert.equal(t.tryCall(), true);
});
test('immediate wait is full gap and repeated call refuses', () => {
  const { throttle: t } = clock();
  assert.equal(t.tryCall(), true);
  assert.equal(t.waitMs(), 1000);
  assert.equal(t.tryCall(), false);
});
test('refusals do not postpone acceptance', () => {
  const { throttle: t, set } = clock();
  t.tryCall();
  for (const time of [100, 500, 999]) {
    set(time);
    assert.equal(t.tryCall(), false);
    assert.equal(t.waitMs(), 1000 - time);
  }
  set(1000);
  assert.equal(t.tryCall(), true);
});
test('two throttles have isolated state', () => {
  let time = 0;
  const a = createThrottle(10, () => time);
  const b = createThrottle(10, () => time);
  assert.equal(a.tryCall(), true);
  time = 5;
  assert.equal(b.waitMs(), 0);
  assert.equal(b.tryCall(), true);
  time = 10;
  assert.equal(a.tryCall(), true);
  assert.equal(b.tryCall(), false);
  assert.equal(b.waitMs(), 5);
});
test('elapsed gap clamps wait to zero and acceptance resets interval', () => {
  const { throttle: t, set } = clock();
  t.tryCall();
  set(2500);
  assert.equal(t.waitMs(), 0);
  assert.equal(t.tryCall(), true);
  assert.equal(t.waitMs(), 1000);
});
test('fractional gap and negative initial clock are supported', () => {
  const { throttle: t, set } = clock(0.5);
  set(-10);
  assert.equal(t.tryCall(), true);
  set(-9.75);
  assert.equal(t.waitMs(), 0.25);
  assert.equal(t.tryCall(), false);
  set(-9.5);
  assert.equal(t.tryCall(), true);
});
test('invalid gaps throw RangeError', () => {
  for (const gap of [0, -1, NaN, Infinity, -Infinity, '1', null, undefined, {}, 1n]) {
    assert.throws(() => createThrottle(gap), RangeError);
  }
});
test('supplied nonfunction clocks throw TypeError', () => {
  for (const now of [undefined, null, 0, 'clock', {}, true]) {
    assert.throws(() => createThrottle(1000, now), TypeError);
  }
});
test('real clock: sixteen probes over at least 150 seconds', async context => {
  const t = createThrottle(30000);
  const start = Date.now();
  const probes = [];
  const acceptedTimes = [];
  for (let index = 0; index < 16; index++) {
    if (index > 0) await delay(10000);
    const before = Date.now();
    const accepted = t.tryCall();
    const after = Date.now();
    probes.push({ index, before, after, elapsedMs: before - start, accepted });
    if (accepted) acceptedTimes.push(before);
  }
  const durationMs = Date.now() - start;
  context.diagnostic(JSON.stringify({ start, durationMs, probeCount: probes.length,
    acceptanceCount: acceptedTimes.length, probes, node: process.version,
    platform: process.platform, arch: process.arch }));
  assert.ok(durationMs >= 150000);
  assert.equal(probes.length, 16);
  assert.equal(acceptedTimes.length, 6);
  for (let i = 1; i < acceptedTimes.length; i++) {
    assert.ok(acceptedTimes[i] - acceptedTimes[i - 1] >= 30000);
  }
});
