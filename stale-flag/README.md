# Stale flag

Dependency-free CommonJS Node.js module:

```js
const { createStaleFlag } = require('./stale');
const flag = createStaleFlag(25000);
flag.isStale(); // false immediately
flag.refresh(); // restart age
```

Creation records an initial refresh. `isStale()` returns whether elapsed milliseconds since the latest refresh are greater than or equal to `maxAgeMs`. `refresh()` records the current clock time. Each flag owns its refresh state. An optional second argument supplies a millisecond clock; the default is `Date.now`. Zero, negative, nonnumeric and nonfinite ages throw `RangeError`. A nonfunction clock throws `TypeError` (omitted or undefined uses the default).

Run the entire suite from `stale-flag/` with `node --test`. No installation is needed. Injected-clock cases cover the specified sample, immediate reads, reset, equality, independence, invalid inputs and fractional ages.

The one real-clock soak uses the default clock, a 25000ms age, an initial refresh and one refresh at 60 seconds. It takes at least 150 seconds and samples the nominal 0,10,...,150-second schedule (16 reads). Only 0,10,20,60,70,80 should be fresh. A 50ms scheduling guard moves pre-expiry samples slightly earlier and post-expiry samples slightly later, keeping actual samples at least five seconds from expiry; assertions check that margin. Refresh precedes the 60-second read. TAP diagnostics record actual sample times, expected/actual values and measured total elapsed time. Real waits exercise the default clock and long-lived refresh behavior that injected clocks alone cannot validate. Timing or result failures are retained and fail the test; there are no fake timers or skips.

Clock readings must be finite milliseconds from a consistent clock. Clock outputs are not validated. System clock adjustments affect `Date.now` semantics. The soak measures elapsed time with a monotonic clock; scheduling stalls can fail its boundary/result assertions. This synthetic test establishes no production readiness, performance guarantee or commercial value.
