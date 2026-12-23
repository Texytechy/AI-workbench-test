# Expiry store

Dependency-free CommonJS: `const { createExpiryStore } = require('./store');`.
Create with `createExpiryStore(ttlMs, now)`; omit `now` to use `Date.now`.
Each store exposes `set(key, value)`, `get(key)`, and `size()` with independent state.
Setting replaces the value and resets that key's timestamp. Values may be anything.
A key lives only while elapsed milliseconds are strictly less than TTL. At or after
TTL, get returns undefined and removes it; size removes expired entries and counts
only live entries. Removed entries stay absent until set again. Expiry is lazy;
there is no background timer. Stored undefined is counted by size but get cannot
distinguish it from a missing value.

TTL must be a finite positive number or construction throws RangeError. A supplied
nonfunction clock throws TypeError (undefined uses the default). Get/set keys must
be nonempty strings or throw TypeError. Clock return values must be milliseconds;
clock rollback can extend the life of entries not yet removed, as with Date.now.

Run from this folder: `node --test` (allow 400 seconds in the workbench).
Fast injected-clock cases check boundaries, replacement, cleanup, isolation and
validation. Exactly one real-clock soak uses a 30000ms TTL without clock injection,
sets a second key after 60 seconds and reads both keys 16 times over at least 150
seconds. Each must be alive for exactly three reads. Deadlines are anchored to a
timestamp captured immediately after each key's set, so even a clock tick during
set cannot schedule that key's expiry-boundary read too early. The second key's
post-set anchor controls subsequent deadlines. Actual read offsets and the second
set offset are emitted as diagnostics; missing values appear as null in JSON.
Real waiting checks default-clock integration, but host suspension or heavy
scheduling delay can fail this timing-sensitive acceptance check. It does not
establish load performance or production readiness.
