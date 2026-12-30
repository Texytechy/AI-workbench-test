# Harbor Desk reminder planner (practice, invented customer Harbor Desk Dental)

API: `planReminders(csvText, targetDate)` from `reminder-plan.js` (CommonJS, no dependencies) returns
`{ reminders: [{ date, time, patient_ref, phone_ref }], skipped }`, reminders sorted by `time`; equal times keep input order.
CSV: first non-blank line is a header naming `date,time,patient_ref,phone_ref` (any order, each once, exactly four columns: an extra or trailing empty column throws).
Plain comma splitting only: no quoted fields or embedded commas. CRLF/LF, a leading BOM, blank lines and spaces around fields are accepted.
Dates are ISO `YYYY-MM-DD` and must exist on the calendar (leap years checked); times are 24-hour zero-padded `HH:mm`.
`skipped` counts rows with a wrong column count or a missing/malformed date or time, whatever their date.
Valid rows for other dates are ignored and NOT counted in `skipped`. Blank lines are not counted.
`patient_ref` and `phone_ref` are returned as trimmed strings exactly as given; they are not validated.
A non-string `csvText` throws TypeError; an invalid `targetDate` throws RangeError. No time zones are involved.
Run tests: `cd practice/harbor-desk && node --test` (Node.js 18+).
Test data uses invented placeholders only (P-001, T-001); never real names or phone numbers.
