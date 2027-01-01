# Marlow Street Physio opening hours (practice, invented data)

Marlow Street Physio is an invented practice. No real customer data.

`formatHours(periods)` in `hours.js` (Node.js, no dependencies) turns a list of
opening periods into seven display lines, Mon..Sun.

## Conventions

- Input: array of `{ day, open, close }`.
  - `day`: `Mon`, `Tue`, `Wed`, `Thu`, `Fri`, `Sat`, `Sun` (case-insensitive;
    full names such as `Monday` are rejected).
  - `open`, `close`: `HH:MM`, 24-hour, `00:00`..`23:59` (two-digit hour).
  - `close` must be later than `open` on the same day; overnight periods are
    not supported.
- Output: array of exactly seven strings, always in order Mon..Sun.
  - `Mon 08:00 to 17:00` for one period, `Mon closed` for no period.
  - Several periods on one day: sorted by open time, joined with `, `, e.g.
    `Mon 08:00 to 12:00, 13:00 to 17:00`.
  - Touching periods (one closes when the next opens) are merged.
  - Overlapping periods on the same day are rejected.
- Errors: `TypeError` for wrong types or shapes (not an array, a period that is
  not an object, non-string fields, missing day); `RangeError` for an unknown
  day, a malformed or out-of-range time, close not later than open, or
  overlapping periods. The input array is not modified.

## Tests

```
cd practice/marlow-hours && node --test
```
