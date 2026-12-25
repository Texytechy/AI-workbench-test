'use strict';

function createStopwatch(now = Date.now) {
  if (arguments.length > 0 && typeof arguments[0] !== 'function') {
    throw new TypeError('now must be a function');
  }
  const createdAt = now();
  let lapStart = createdAt;
  let endedLaps = 0;
  const seconds = milliseconds => Math.max(0, Math.floor(milliseconds / 1000));

  return {
    lap() {
      const current = now();
      const elapsed = seconds(current - lapStart);
      lapStart = current;
      endedLaps += 1;
      return elapsed;
    },
    laps() {
      return endedLaps;
    },
    total() {
      return seconds(now() - createdAt);
    },
  };
}

module.exports = { createStopwatch };
