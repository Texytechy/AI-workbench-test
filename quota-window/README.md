# Fixed-window quota

Dependency-free CommonJS Node.js module: `const { createQuota } = require('./quota');`.
`createQuota(limit, windowMs, now = Date.now)` returns `take()` and `remaining()`.
Windows are anchored at creation, with index `Math.floor((now() - createdAt) / windowMs)`.
Exactly one window length after creation starts window two. Moving to a new window resets grants; unused grants do not carry over. `take()` grants and counts up to `limit`, then returns false without counting. `remaining()` reads the available grants, refreshing the current window without consuming quota. Instances are independent.

Invalid limits (not positive integers) and window lengths (not positive finite numbers) throw RangeError. A nonfunction clock throws TypeError. Omitted or undefined clocks use Date.now. Injected clocks should return finite numeric milliseconds and move forward. Backward clock jumps and invalid clock return values have no specified guarantees; this is an in-memory prototype, without persistence, distributed coordination, or production clock-hardening.

## Tests

From `quota-window/`, run:

```sh
node --test
```

Use a shell timeout of 400 seconds. There are ten fast injected-clock/validation tests and one mandatory real-clock soak test. The requester previously encountered a clock bug; the soak checks default-clock behavior and real waiting beyond injected-clock tests. It uses limit 3 and 40000ms windows, making fifteen calls at elapsed seconds 5, 15, ..., 145. Expected refusals are exactly 35, 75 and 115 seconds; the other twelve calls grant. Scheduling uses elapsed monotonic time to avoid cumulative timer drift, while the quota itself uses default Date.now. Per-call actual elapsed times and total soak elapsed time are emitted as test diagnostics. Calls must occur within five seconds of their targets, before their next window boundary. The full suite should take about 145–165 seconds. Heavy scheduler delays or wall-clock adjustments can fail this test and require investigation, not a skipped or shortened soak.

All inputs are synthetic. No dependencies or external services are required.
