'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { setTimeout: wait } = require('node:timers/promises');
const { createTally } = require('./tally');

function fixture(size = 1000, initial = 0) {
  let time = initial;
  return { tally: createTally(size, () => time), at(value) { time = value; } };
}

test('required sample', () => {
  const { tally: t, at } = fixture();
  for (const time of [0, 100, 900]) { at(time); t.add(); }
  at(999); assert.equal(t.count(), 3); assert.equal(t.previous(), 0);
  at(1000); assert.equal(t.count(), 0); assert.equal(t.previous(), 3);
  at(1500); t.add(); assert.equal(t.count(), 1);
  at(3000); assert.equal(t.count(), 0); assert.equal(t.previous(), 0);
});
test('empty immediately after creation', () => {
  const { tally: t } = fixture();
  assert.equal(t.count(), 0); assert.equal(t.previous(), 0);
});
test('exact boundary belongs to next bucket and previous can advance first', () => {
  const { tally: t, at } = fixture();
  t.add(); at(1000); assert.equal(t.previous(), 1);
  t.add(); assert.equal(t.count(), 1); assert.equal(t.previous(), 1);
});
test('jump across several buckets discards old counts', () => {
  const { tally: t, at } = fixture();
  t.add(); at(9000); assert.equal(t.count(), 0); assert.equal(t.previous(), 0);
  t.add(); assert.equal(t.count(), 1);
});
test('empty bucket between used buckets stays empty in previous', () => {
  const { tally: t, at } = fixture();
  t.add(); at(2000); t.add(); assert.equal(t.previous(), 0);
  at(3000); assert.equal(t.previous(), 1); assert.equal(t.count(), 0);
});
test('two tallies have isolated counts and creation anchors', () => {
  let time = 100;
  const a = createTally(1000, () => time); a.add();
  time = 600; const b = createTally(1000, () => time); b.add(); b.add();
  time = 1100;
  assert.equal(a.count(), 0); assert.equal(a.previous(), 1);
  assert.equal(b.count(), 2); assert.equal(b.previous(), 0);
});
test('fractional bucket size and nonzero creation time', () => {
  const { tally: t, at } = fixture(0.5, 10);
  t.add(); at(10.49); assert.equal(t.count(), 1);
  at(10.5); assert.equal(t.count(), 0); assert.equal(t.previous(), 1);
});
test('invalid bucket sizes throw RangeError', () => {
  for (const size of [0, -1, NaN, Infinity, -Infinity, '1000', null, undefined, {}, 1n]) {
    assert.throws(() => createTally(size), RangeError);
  }
});
test('invalid supplied clocks throw TypeError', () => {
  for (const clock of [null, 0, false, 'clock', {}, undefined]) {
    assert.throws(() => createTally(1000, clock), TypeError);
  }
});
test('real clock soak: 15 additions from 5 through 145 seconds', { timeout: 190000 }, async (t) => {
  const tally = createTally(40000);
  const start = performance.now();
  for (let i = 0; i < 15; i++) {
    const target = 5000 + i * 10000;
    while (performance.now() - start < target) {
      await wait(Math.max(1, target - (performance.now() - start)));
    }
    tally.add();
    const count = tally.count();
    const previous = tally.previous();
    const elapsed = performance.now() - start;
    t.diagnostic(JSON.stringify({ call: i + 1, elapsedMs: elapsed, count, previous }));
    assert.equal(count, i % 4 + 1);
    assert.equal(previous, i < 4 ? 0 : 4);
  }
  const elapsed = performance.now() - start;
  assert.ok(elapsed >= 145000);
  t.diagnostic(`soak elapsed milliseconds: ${elapsed}`);
});
