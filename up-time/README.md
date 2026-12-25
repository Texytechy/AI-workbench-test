# Uptime (synthetic A38-P49-T1)

Dependency-free CommonJS module for Node.js. `const { createUptime } = require('./uptime');`
Call `createUptime()` for a Date.now clock, or `createUptime(now)` with a function returning finite milliseconds. Creation samples the origin once. `seconds()` floors elapsed milliseconds to whole seconds and clamps negative elapsed time to zero. `label()` samples once and formats `Xm Ys`, with unbounded whole minutes, remainder seconds and no leading zeros. Instances retain independent origins. Clock regressions do not reset the origin.

Every explicitly supplied non-function (including undefined) throws TypeError. Omit the argument to use Date.now. Clock functions must return finite numeric milliseconds; malformed readings are outside this contract and are not validated. Exceptions from a clock propagate. Date.now is wall time, so clock adjustments can affect uptime; this is not a monotonic production timer.

## Verification

Run `node --test` inside `up-time/` (workbench shell timeout: 400 seconds). No dependencies, fake timers, generated fixtures or external services are needed. The versioned synthetic vectors and their explicit expected results are in `uptime.test.js`; there is no external dataset. Fast tests cover the required sample and additional origin, rounding, regression, formatting, independence and error cases.

One real-clock soak creates an instance using the default clock and performs 15 reads at elapsed targets 5, 15, 25, ..., 145 seconds, with actual waits. A separate monotonic timer schedules and measures the test, without replacing the module clock. Each target checks the ±2 second tolerance and strict increase. Because seconds() and label() are separate calls, the test brackets label() between two seconds() reads: the label's parsed value must be within that interval, and must equal the first reading when both bracketing readings agree. It never retries to conceal mismatches. Each sample and actual total duration are emitted as test diagnostics. Deadline waiting repeats only if a timer wakes early. Normal full-suite runtime is about 145–165 seconds; a stalled or adjusted clock can fail the soak, faithfully exposing the environment limitation.

This bounded soak verifies one synthetic process over roughly 145 seconds; it does not establish long-term reliability, performance benchmarks, production readiness or independent review/QA approval. No baseline implementation or commercial-value comparison is claimed.
