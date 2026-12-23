'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');
const { createExpiryStore } = require('./store');

function fixture(ttl = 1000) {
  let time = 0;
  return { store: createExpiryStore(ttl, () => time), at: value => { time = value; } };
}

test('sample: live at 999, expired at 1000', () => {
  const { store, at } = fixture();
  store.set('a', 1);
  at(999); assert.equal(store.get('a'), 1);
  at(1000); assert.equal(store.get('a'), undefined);
  assert.equal(store.size(), 0);
});
test('reset replaces value and extends life', () => {
  const { store, at } = fixture();
  store.set('a', 1); at(900); store.set('a', 2);
  at(1000); assert.equal(store.get('a'), 2);
  at(1899); assert.equal(store.get('a'), 2);
  at(1900); assert.equal(store.get('a'), undefined);
});
test('never-set get and empty size', () => {
  const { store } = fixture();
  assert.equal(store.get('missing'), undefined);
  assert.equal(store.size(), 0);
});
test('size purges dead key and preserves live key', () => {
  const { store, at } = fixture();
  store.set('dead', 1); at(500); store.set('live', 2); at(1000);
  assert.equal(store.size(), 1);
  assert.equal(store.get('live'), 2);
  at(0); assert.equal(store.get('dead'), undefined);
});
test('stores have independent state', () => {
  let time = 0;
  const a = createExpiryStore(10, () => time);
  const b = createExpiryStore(20, () => time);
  a.set('key', 'a'); b.set('key', 'b'); time = 10;
  assert.equal(a.get('key'), undefined);
  assert.equal(b.get('key'), 'b');
  assert.equal(a.size(), 0); assert.equal(b.size(), 1);
});
test('invalid TTL throws RangeError', () => {
  for (const ttl of [undefined, null, 0, -1, NaN, Infinity, -Infinity, '1000', {}, true]) {
    assert.throws(() => createExpiryStore(ttl), RangeError);
  }
});
test('supplied nonfunction clock throws TypeError', () => {
  for (const clock of [null, 0, 'clock', {}, true]) {
    assert.throws(() => createExpiryStore(1000, clock), TypeError);
  }
});
test('invalid keys throw TypeError on get and set', () => {
  const { store } = fixture();
  for (const key of ['', undefined, null, 0, {}, [], false]) {
    assert.throws(() => store.get(key), TypeError);
    assert.throws(() => store.set(key, 1), TypeError);
  }
});
test('expired get permanently removes until set again; arbitrary values work', () => {
  const { store, at } = fixture();
  store.set('a', null); at(1001); assert.equal(store.get('a'), undefined);
  at(0); assert.equal(store.get('a'), undefined);
  store.set('a', undefined); assert.equal(store.size(), 1);
  store.set('a', false); assert.equal(store.get('a'), false);
});
test('real-clock soak: 150 seconds, 16 reads per key', { timeout: 190000 }, async t => {
  const store = createExpiryStore(30000);
  store.set('first', 1);
  // Capture after set: deadlines must never precede the stored timestamp + TTL.
  const start = Date.now();
  const first = [], second = [], elapsed = [];
  let secondStart;
  for (let i = 0; i <= 15; i++) {
    const target = i > 6 ? secondStart + (i - 6) * 10000 : start + i * 10000;
    while (Date.now() < target) await delay(target - Date.now());
    if (i === 6) {
      store.set('second', 2);
      // The second key needs the same post-set anchor for its expiry boundary.
      secondStart = Date.now();
    }
    elapsed.push(Date.now() - start);
    first.push(store.get('first'));
    second.push(store.get('second'));
    t.diagnostic(JSON.stringify({ read: i, elapsedMs: elapsed[i], first: first[i] ?? null, second: second[i] ?? null }));
  }
  t.diagnostic(JSON.stringify({ secondSetOffsetMs: secondStart - start, elapsedMs: elapsed, first, second }));
  assert.ok(Date.now() - start >= 150000);
  assert.deepEqual(first, Array.from({ length: 16 }, (_, i) => i < 3 ? 1 : undefined));
  assert.deepEqual(second, Array.from({ length: 16 }, (_, i) => i >= 6 && i < 9 ? 2 : undefined));
  assert.equal(store.size(), 0);
});
