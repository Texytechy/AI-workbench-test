# Evidence and provenance

All data in this evidence is FICTIONAL demo data.

## `current/`: checks executed for the latest PR #28 source (TEX-807 review corrections)

* `current/test-output.txt`: output of `node --test` in `texytechy-prototype/`.
  The header names the exact source commit that was tested and the Node.js
  version. The evidence commit that adds it changes only files under
  `evidence/`, so the tested source equals the PR head. Reviewers can confirm
  this with `git diff --name-only <tested commit> <head>`.
* `current/browser-check-status.txt`: the browser checks were **not run**.
  `node run-checks.js` reported UNAVAILABLE (exit code 3) because the build
  sandbox has no operator-provided browser. There are no current screenshots,
  no browser results and no video. Rendering and accessibility of this version
  are not verified.

## `historical-67fb319/`: old evidence, NOT valid for this version

This evidence came from source commit `67fb3194454e574cf4cbc15d21c776d1c79feae1`,
the first PR #28 head. It shows the old bakery reconciliation demo
(`demo.html`), which TEX-797 removed, and is kept unchanged as a record only.
That browser run used a substitute Chromium binary from npm, which was later
removed on review, so it cannot be reproduced. It says nothing about the
current pages.
