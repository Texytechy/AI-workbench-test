# Event tally

Dependency-free CommonJS: `const { createTally } = require('./tally');`.
`createTally(bucketMs, now)` returns `add()`, `count()` and `previous()`.
The clock defaults to `Date.now` only when omitted; inject a function returning
milliseconds for deterministic tests. Creation reads the clock once and anchors
fixed buckets at that instant. Bucket index is
`Math.floor((now() - creationTime) / bucketMs)`. Exact boundaries start the next
bucket. `add()` counts one event; `count()` reads the current bucket;
`previous()` reads the immediately preceding bucket, initially zero. Skipping
buckets yields zero for an empty preceding bucket. Reads advance the window too.
Storage is constant: only the current and preceding counts are retained.

A non-number, nonfinite, or nonpositive bucket size throws `RangeError`.
A supplied non-function clock (including explicit undefined) throws `TypeError`.
Clocks must return finite, nondecreasing millisecond values; clock rollback and
invalid clock outputs are outside this prototype's contract. Counts use normal
JavaScript numbers and are not guaranteed exact beyond Number.MAX_SAFE_INTEGER.

Run `node --test` from `event-tally/` with at least a 190-second process budget.
Nine fast injected-clock tests cover the supplied synthetic sample, boundaries,
gaps, independent instances, fractional intervals and errors. One mandatory
real-clock soak uses 40-second buckets and 15 additions at 5, 15, ..., 145
seconds. Each addition immediately reads both counters. Its diagnostics preserve
actual timings and counts. The soak checks default-clock behavior across several
real bucket transitions; it deliberately takes at least 145 seconds and uses no
fake timers. Severe scheduling delays can cause a legitimate soak failure.

This is synthetic practice, not evidence of production readiness. No external
services, datasets, dependencies, customer data or commercial claims are used.
