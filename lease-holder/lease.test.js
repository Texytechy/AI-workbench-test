'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { setTimeout: wait } = require('node:timers/promises');
const { createLease } = require('./lease');

function clockLease(ttl = 1000) {
  let time = 0;
  return { lease: createLease(ttl, () => time), at(value) { time = value; } };
}

test('required sample, including zero timestamp and second renewal', () => {
  const { lease, at } = clockLease();
  assert.equal(lease.held(), false);
  lease.renew();
  at(999); assert.equal(lease.held(), true);
  at(1000); assert.equal(lease.held(), false);
  at(1200); lease.renew();
  at(2199); assert.equal(lease.held(), true);
  at(2200); assert.equal(lease.held(), false);
});

test('reads before renewal never consult the clock', () => {
  const lease = createLease(1, () => { throw new Error('unexpected clock call'); });
  assert.equal(lease.held(), false);
  assert.equal(lease.held(), false);
});

test('second renewal restarts an unexpired TTL', () => {
  const { lease, at } = clockLease(10);
  lease.renew();
  at(9); lease.renew();
  at(10); assert.equal(lease.held(), true);
  at(18); assert.equal(lease.held(), true);
  at(19); assert.equal(lease.held(), false);
});

test('exact TTL expires, including fractional durations', () => {
  const { lease, at } = clockLease(0.5);
  lease.renew();
  at(0.499); assert.equal(lease.held(), true);
  at(0.5); assert.equal(lease.held(), false);
  at(0.501); assert.equal(lease.held(), false);
});

test('two leases retain independent renewal state', () => {
  let time = 0;
  const a = createLease(10, () => time);
  const b = createLease(10, () => time);
  a.renew();
  assert.equal(b.held(), false);
  time = 5; b.renew();
  time = 10;
  assert.equal(a.held(), false);
  assert.equal(b.held(), true);
  time = 15; assert.equal(b.held(), false);
});

test('expired lease can be renewed', () => {
  const { lease, at } = clockLease(5);
  lease.renew();
  at(100); assert.equal(lease.held(), false);
  lease.renew(); assert.equal(lease.held(), true);
  at(105); assert.equal(lease.held(), false);
});

test('held reads do not extend the lease', () => {
  const { lease, at } = clockLease(3);
  lease.renew();
  at(1); assert.equal(lease.held(), true);
  at(2); assert.equal(lease.held(), true);
  at(3); assert.equal(lease.held(), false);
});

test('invalid TTL values throw RangeError', () => {
  for (const ttl of [0, -1, NaN, Infinity, -Infinity, '10', null, undefined, {}, 1n]) {
    assert.throws(() => createLease(ttl, () => 0), RangeError);
  }
});

test('nonfunction clocks throw TypeError', () => {
  for (const now of [null, 0, 'clock', {}, [], true]) {
    assert.throws(() => createLease(1, now), TypeError);
  }
});

test('real-clock soak: 16 reads over at least 150 seconds', { timeout: 190000 }, async (t) => {
  const lease = createLease(25000);
  const start = performance.now();
  const expectedTrue = new Set([0, 10, 20, 60, 70, 80]);
  const readings = [];
  for (let seconds = 0; seconds <= 150; seconds += 10) {
    const target = start + seconds * 1000;
    while (performance.now() < target) {
      await wait(Math.max(1, target - performance.now()));
    }
    if (seconds === 0 || seconds === 60) lease.renew();
    const held = lease.held();
    readings.push({ seconds, elapsedMs: performance.now() - start, held });
  }
  const elapsedMs = performance.now() - start;
  t.diagnostic(JSON.stringify({ elapsedMs, readings }));
  assert.ok(elapsedMs >= 150000, `elapsed ${elapsedMs}ms`);
  assert.equal(readings.length, 16);
  for (const reading of readings) {
    assert.equal(reading.held, expectedTrue.has(reading.seconds), `read at ${reading.seconds}s`);
  }
});
