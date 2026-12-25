# Stopwatch

Dependency-free CommonJS module for Node.js. Import with
`const { createStopwatch } = require('./stopwatch');`.

`createStopwatch()` starts immediately using `Date.now`. Alternatively pass a
function returning milliseconds for a deterministic clock. Every explicitly
supplied non-function, including `undefined` or `null`, throws `TypeError`.
Clock callbacks must return finite numeric milliseconds; callback errors
propagate, and invalid return values are outside this module's contract.

- `lap()` ends and counts a lap, returning whole seconds rounded down since
  creation or the previous lap. Fractional seconds are discarded. A backwards
  clock returns zero and still resets the next lap start to that reading.
- `laps()` returns the number of ended laps, including zero-duration laps.
- `total()` returns whole seconds since creation, clamped to zero and independent
  of lap calls. Reading total or lap count does not end a lap.

Example: creation at 0 ms, laps at 2500 and 4000 ms return 2 and 1;
`laps()` is 2 and `total()` at 4000 ms is 4. A lap at 4999 ms returns 0
and raises the lap count to 3. Each instance holds its own state.

Run the complete suite from this folder with `node --test`. It includes nine
fast injected-clock cases and exactly one real-clock soak, without fake timers.
The soak waits at least 145 actual seconds, reads total at 5 seconds and every
10 seconds thereafter through 145 seconds, and checks increasing totals within
2 seconds of each target. Laps at 45, 95 and 145 seconds must be 43–47, 48–52
and 48–52 seconds; the final count must be 3. Diagnostics report actual elapsed
time and every reading, including on failure. Allow about 145–165 seconds for
the suite and an outer command timeout of 400 seconds.

The soak checks the default wall clock and real waiting over a sustained run.
Host scheduling delays or wall-clock adjustments can fail its bounded checks;
this is not a monotonic timer, a performance benchmark, or production validation.
