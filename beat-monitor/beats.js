'use strict';

function createBeatMonitor(intervalMs, now = Date.now) {
  if (typeof intervalMs !== 'number' || !Number.isFinite(intervalMs) || intervalMs <= 0) {
    throw new RangeError('intervalMs must be a finite number greater than zero');
  }
  if (typeof now !== 'function') {
    throw new TypeError('now must be a function');
  }
  let lastBeat = now();
  return {
    beat() { lastBeat = now(); },
    missed() { return Math.floor((now() - lastBeat) / intervalMs); },
  };
}

module.exports = { createBeatMonitor };
