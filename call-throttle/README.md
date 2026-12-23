# Call throttle

Dependency-free CommonJS: `const { createThrottle } = require('./throttle');`.
`createThrottle(minGapMs, now)` returns `tryCall()` and `waitMs()`.
The first call accepts; subsequent calls accept only after at least the gap
since the last accepted call. Refusals and wait queries never reset that time.
`waitMs()` returns zero before the first acceptance or after the gap, otherwise
the remaining milliseconds. Each instance owns its state. `now` is optional;
omitting it uses `Date.now`. A supplied clock must return finite milliseconds.

A gap other than a finite number strictly above zero throws `RangeError`.
An explicitly supplied nonfunction clock (including undefined) throws `TypeError`.
For a 1000-ms gap, injected times 0, 999, 1000 accept, refuse (wait 1), accept.

Run from `call-throttle`: `node --test` (allow 400 seconds).
Nine fast tests use invented clock values. One mandatory real-clock soak uses
no injected clock or fake timers: a 30000-ms gap, sixteen probes, first immediately
and then fifteen actual 10000-ms waits. It asserts at least 150 seconds elapsed,
exactly six acceptances, and accepted probe timestamps at least 30000 ms apart.
Diagnostics retain all probe times, acceptance flags, duration and runtime.

The soak exercises the default clock and actual event-loop delays. Waits are
relative, so scheduling overhead accumulates beyond nominal 0–150 seconds.
It assumes a stable wall clock and no severe scheduling stalls; clock adjustments
or long pauses can cause failure. Probe timestamps bracket the internal clock
read, rather than observing it directly. This is a local synthetic check, not a
throughput benchmark, distributed rate limiter, production-readiness assessment,
or independent verification. No external calls, real data, packages or services
are used. Wall-clock rollback delays acceptance; invalid clock return values are
outside the contract. Costs and model latency are not measured.
