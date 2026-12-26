# Evidence and provenance

All data in this evidence is FICTIONAL demo data.

## `current/`: checks executed on the corrected source (TEX-791 correction round)

* `current/test-output.txt`: output of `node --test` in `texytechy-prototype/`.
  The file header names the exact source commit that was tested and the Node.js
  version. The evidence commit that adds this file changes only files under
  `evidence/`, so the tested source is identical to the PR head; reviewers can
  confirm that with `git diff --name-only <tested commit> <head>`.
* `current/browser-check-status.txt`: the browser checks were **not run** on
  the corrected source. `node run-checks.js` reported UNAVAILABLE (exit code 3)
  because no operator-provided browser exists in the build sandbox. There are
  no current screenshots, no current browser results and no walkthrough video.

## `historical-67fb319/`: earlier evidence, NOT valid for the corrected head

Produced on 26 Dec 2026 from source commit
`67fb3194454e574cf4cbc15d21c776d1c79feae1` (the first PR #28 head), before the
Staff review (TEX-793) findings were fixed. Kept unchanged as a record only.

* `test-output.txt`: 23 node tests passed on 67fb319.
* `browser-check-output.txt`, `browser-check-results.json`, `screenshots/` (19 PNG):
  89 browser checks passed on 67fb319. That run used a headless Chromium binary
  taken from the `@sparticuz/chromium` npm package. That workaround was removed
  from the tooling in this correction round, as requested in the review, so this
  run **cannot be reproduced** with the current tooling and has **not** been
  repeated on the corrected source. The screenshots show the 32px View buttons
  and the old search label; they do not show the corrected head.
* A 43-second frame-captured walkthrough MP4 was made locally on 67fb319 with an
  ffmpeg binary from the `@ffmpeg-installer/ffmpeg` npm package. It was never
  committed or published. That tooling has been removed, and the video does not
  represent the corrected head.

Earlier refused attempts (preserved facts, not retried): Playwright's own
browser/ffmpeg download was refused by the sandbox network, and an ffmpeg
download from GitHub returned HTTP 429.
