# Retry backoff

Dependency-free CommonJS module: `const { createBackoff, waitAll } = require('./backoff')`.

`createBackoff(baseMs, factor, maxMs)` returns `next()` and `reset()`. The first delay is baseMs; each later delay multiplies the previous by factor and is capped at maxMs permanently until reset. Reset restarts at baseMs. Base must be finite and > 0, factor finite and >= 1, and maximum finite and >= base; each invalid parameter throws RangeError.

`await waitAll(delays, sleep)` awaits each delay sequentially and returns their sum. Optional sleep is an async `(ms) => Promise`; the default uses real setTimeout. Delays must be an array of finite numbers >= 0, otherwise the returned promise rejects with TypeError before any sleep. Sparse entries are invalid. The schedule is copied before waiting; sleep failures propagate and stop the schedule.

Run `node --test` from `retry-backoff` (allow 400 seconds). Fast tests use injected sleeps. Exactly one real-timer soak waits 10000, 20000, 40000, and 80000 ms without injection, verifying actual sequential default-timer integration and elapsed time >=150 seconds and <170 seconds. It intentionally takes about 150 seconds; loaded environments may violate the upper bound.

No dependencies or package manifest are needed; Node.js built-ins provide the implementation and tests. These synthetic checks do not establish production readiness. Timer precision and very large timer delays follow Node.js setTimeout behavior; aggregate totals use JavaScript Number arithmetic. There is no cancellation, retry execution, jitter, persistence, or production integration.
