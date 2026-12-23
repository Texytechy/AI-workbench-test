# Call limiter

Dependency-free CommonJS module for synthetic, in-process experiments.

```js
const { createLimiter } = require('./limiter');
const limiter = createLimiter(2, 1000);
limiter.allow(); // true; records this call
```

`createLimiter(maxCalls, windowMs, now)` returns an object with `allow()`.
Each decision keeps allowed calls in `(now - windowMs, now]`: a call exactly
one window old expires. Fewer than `maxCalls` retained calls means true and
records the call; otherwise false without recording the refusal. Omit `now`
to use `Date.now`, or supply a nondecreasing function returning finite
milliseconds. Separate instances have separate state.

Invalid `maxCalls` (anything other than an integer >= 1) and invalid `windowMs`
(anything other than a finite number > 0) throw `RangeError`. An explicitly
supplied nonfunction `now`, including undefined, throws `TypeError`.

Run from this directory with `node --test` (allow a 400-second shell timeout).
Ten fast deterministic tests cover the sample, boundaries, staggered expiration,
refusals, idle gaps, fractional windows, isolated state and all validation errors.
One additional real-clock soak uses the default clock with 2 calls per 60000 ms.
It probes initially and every 10010 ms for 15 real waits (at least 150 seconds),
checks window capacity and resumed calls in both later windows, and prints actual
observations and elapsed time. The 10 ms scheduling margin avoids exact-boundary
ambiguity. This test checks real timers and default-clock integration that injected
clock tests cannot exercise; it must not be skipped or replaced by fake timers.

Limitations: linear scan/allocation per call, bounded by retained allowed calls;
process-local state, no persistence or coordination, no clock-rollback protection
or validation of clock return values. Wall-clock jumps or severe event-loop delays
can fail the soak. No load/throughput benchmark, production readiness, independent
QA, or commercial value is established. No runtime dependencies or paid services.
