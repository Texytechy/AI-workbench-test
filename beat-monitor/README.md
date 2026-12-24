# Beat monitor

Dependency-free CommonJS: `const { createBeatMonitor } = require('./beats');`.
`createBeatMonitor(intervalMs, now = Date.now)` records an initial beat and returns
`beat()` (record the current time) and `missed()` (floor of elapsed milliseconds
since the last beat divided by the interval). Exactly one interval counts as one.
Reads do not change state; monitors are independent.

The interval must be a finite number greater than zero, otherwise RangeError is
thrown. A nonfunction clock throws TypeError. Omitted/undefined clock uses
Date.now. Injected clocks return milliseconds. Clock rollback and nonfinite clock
outputs are not normalized: the arithmetic result is returned directly.

Run from `beat-monitor/`: `node --test` (allow 400 seconds externally).
Fast tests cover the required synthetic timeline, boundaries, resets, independent
state, fractional intervals and invalid arguments. The one real-clock soak uses
no injected clock or fake timers: interval 45000ms, one beat at 60s, and 15 reads
at 0, 10, ..., 140s, with the 60s beat before that read. Expected ones occur only
at 50, 110, 120, 130 and 140s. All other reads expect zero. This validates default
clock behavior and a reset across actual elapsed intervals. Diagnostics report
actual elapsed time and every reading; output is not committed. The soak waits
at least 140 seconds using monotonic scheduling, while the monitor uses Date.now.
Heavy scheduling delays or system clock adjustments can cause failures; this is
not a hard real-time guarantee. No external data, services or packages are used.
