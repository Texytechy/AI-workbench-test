# Lease holder

Dependency-free CommonJS module: `const { createLease } = require('./lease')`.
`createLease(ttlMs, now)` returns `renew()` and `held()`. No lease is held
before renewal. Renewal records the current clock value; reads are true only
when a renewal exists and its age is strictly less than the TTL. A second
renewal starts the TTL again, including after expiry. Each lease has independent
state. Reads never renew the lease.

TTL must be a finite positive number or construction throws `RangeError`.
The optional clock defaults to `Date.now`; a nonfunction clock throws
`TypeError`. Injected clocks should return numeric milliseconds. Clock values
are not validated and backward clock adjustments follow the same age formula;
this is a local time-based primitive, not a distributed lock.

Run from `lease-holder/` with `node --test` (Node.js 18+). The tests include
the required sample and fast synthetic clock cases. One real-clock soak uses
the default clock with a 25-second TTL. It renews at start and 60 seconds,
then checks every 10 seconds from 0 through 150, renewing before a same-time
read. The 16 expected results are true only at 0, 10, 20, 60, 70 and 80 seconds.
Real waiting validates default-clock expiry and renewal over elapsed time;
no fake timers or skipped waits are used. The test prints measured elapsed
time and all observations as diagnostics. Allow about 150–170 seconds for
the full run. Large scheduler delays or system clock adjustments may fail it.
No packages, network service, persistence or production integration are needed.
