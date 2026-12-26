# Texytechy website prototype + FICTIONAL Finance & Ops demo

Local, static prototype for internal CEO review (TEX-791, for TEX-789 / TEX-788).
It is **not** a published website and must not be deployed, hosted or shared
publicly without CEO approval.

* Five website sections: Home, Custom Software, AI Finance & Ops Integration,
  How we work, Contact (placeholder).
* A clickable demo dashboard (`demo.html`) that reconciles a **FICTIONAL**
  bookkeeping ledger, payments list and order spreadsheet.

Everything in the demo is invented. No real business, customer, account or
system is involved, and no figure is a business result. All buttons in the
demo are simulated and act only inside the open browser tab.

## Run it locally

Prerequisites: a current desktop browser with JavaScript enabled. The pages use
only standard HTML, CSS and JavaScript, but the only browser ever used to check
them was headless Chromium 158 on Linux, on the earlier commit 67fb319; Firefox,
Safari and Edge are untested. Node.js 20 or newer is needed only to run the tests. No packages, no build step
and no network access are needed.

1. Get the files (clone the repository and check out the PR branch
   `lead/tex-791-website-prototype`).
2. Open `texytechy-prototype/index.html` in the browser (double-click it, or
   File > Open). The pages work from `file://`; no server is needed.
3. Optional, if you prefer a local server (Python 3):
   `cd texytechy-prototype && python3 -m http.server 8000 --bind 127.0.0.1`
   then open `http://127.0.0.1:8000/` in your browser. Stop it with Ctrl+C.
   (Not verified by the author: the build sandbox refuses local socket
   connections, so only the `file://` route was browser-tested.)

## Tests

```
cd texytechy-prototype
node --test
```

Prerequisites: Node.js 20 or newer (the recorded run used v24.22.2 on Linux
x86_64). Only the built-in test runner is used; no packages are needed.
36 tests:

* `tests/reconcile.test.js`: reconciliation logic with totals calculated by
  hand (statuses, variances, totals, filters that split totals exactly, duplicate
  and malformed input, real-calendar-date validation, refunds). It includes
  regression tests from Staff review TEX-793: missing refunds, an invoice and
  an offsetting refund both missing, mixed positive and negative amounts,
  Payments-tab search by payment description and method, cross-month records,
  and references with spaces, quotes and other special characters.
* `tests/site.test.js`: static checks over every page (single h1, `lang`,
  viewport, skip link, full navigation with `aria-current`, links resolve, no
  external URLs/trackers/network APIs/storage/secret-like values, no `<form>`
  anywhere, CSP with `connect-src 'none'` and `form-action 'none'`, FICTIONAL and
  simulated labels, labelled filters, tab ARIA wiring, no unsupported claims, no
  images or media, 44px minimum targets in the CSS, no CSS selectors built from
  record references, and browser tooling without substitute binaries).

These are text and logic checks. They do not render the pages in a browser.
Current output, with the tested source commit: `evidence/current/test-output.txt`.

## Optional real-browser checks (currently UNAVAILABLE)

`browser-check/` holds optional tooling. It is not needed to view the site, and
it downloads no browser or video binaries.

Prerequisites:

* Node.js 20 or newer, and network access to the public npm registry for `npm ci`
  (installs `playwright-core` and `axe-core`, both JavaScript only)
* **an installed Chromium-family browser (Chrome, Chromium or Edge) provided by
  the operator**, given by the path to its executable in `TEXY_CHROMIUM_PATH`
* tested platform: none yet for this tooling version (see below)

```
cd texytechy-prototype/browser-check
npm ci
TEXY_CHROMIUM_PATH=/path/to/chrome node run-checks.js
```

Exit codes: 0 all passed, 1 a check failed, 2 script error, 3 UNAVAILABLE (no
browser given; nothing was checked). The output goes to `browser-check/.out/`
(git-ignored) and records the source commit checked. Every request that is not
`file://` or `data:` is blocked and counted as a failure, and Content-Security-Policy
violations (`securitypolicyviolation` events and console messages) are counted as
failures. The checks cover every page at 1280x800 and 390x844, navigation and the
skip link, the contact page having no form controls, dashboard metrics, footer
totals, filters including Payments-tab search, View buttons of at least 44x44px,
the detail dialog and focus handling, tab keyboard support, and an axe-core scan.
The axe scan context bypasses CSP only to inject axe; CSP is checked in the other contexts.

**Status for the corrected source: not run.** The build sandbox has no browser,
and the review asked to stop using the substitute Chromium binary from npm.
Running `node run-checks.js` here gives `UNAVAILABLE ... TEXY_CHROMIUM_PATH is not
set` with exit code 3 (`evidence/current/browser-check-status.txt`). The 89 passing
checks and 19 screenshots in `evidence/historical-67fb319/` came from the earlier
head and the removed workaround; they do not validate this version.
**Resource the operator must provide:** a machine with an installed
Chromium-family browser on which to run the command above.

## Walkthrough video

Not feasible with the current approved tooling. A screen-recorded walkthrough
needs a real browser plus a video encoder or screen recorder (for example
ffmpeg, or Playwright video recording, which itself needs ffmpeg). Neither is
available in the build sandbox, and the substitute binaries from npm were removed
on review. Playwright's ffmpeg download was refused earlier, and a GitHub-hosted
ffmpeg returned HTTP 429; neither attempt was retried. **Missing resource:** an
operator-provided browser and screen recorder (or ffmpeg). An earlier
frame-captured video of commit 67fb319 exists only locally, was never committed
or published, and does not show this version.

## File layout

```
index.html, custom-software.html, finance-ops.html, how-we-work.html,
contact.html, demo.html      pages (static HTML, shared header/footer)
assets/styles.css            styles (system fonts, no external assets)
assets/demo-data.js          FICTIONAL ledger, payments and spreadsheet data
assets/reconcile.js          pure reconciliation logic (browser + Node)
assets/dashboard.js          dashboard UI (DOM building, no innerHTML)
tests/                       node --test suites
browser-check/               optional browser checks (needs an operator-provided browser)
evidence/                    current test output + historical evidence (see evidence/README.md)
```

## How the demo reconciles

Records are matched by invoice reference across the three fictional sources.
**Matched** means the record is present in all three sources with the same
amount. **Amount mismatch** means it is in all three but the amounts differ.
**Missing in a source** means it is absent from at least one source.

Variance is always zero or positive (a magnitude, in integer cents):

* all three present: the largest amount minus the smallest
* missing from a source: the largest absolute amount present, or the spread
  between the present amounts if that is larger. So a missing refund of -$25.00
  counts as $25.00, and a missing invoice and a missing offsetting refund add up
  instead of cancelling out.

Source totals (ledger, payments, spreadsheet) are signed sums, so refunds reduce
them. "Unreconciled variance" is the sum of exception magnitudes. Metrics, table
footers and filtered totals are all calculated from the same record list.

Dates must be real calendar dates in `YYYY-MM-DD` form (for example `2026-02-30`
is rejected). Each record is filed ("pinned") under the date of its bookkeeping
entry, or of the payment or spreadsheet row if there is no bookkeeping entry.
The Reconciliation tab filters months by that date and searches the reference
plus the text of all three sources. The Bookkeeping, Payments and Spreadsheet tabs
filter months by each entry's own date and search the reference plus that
entry's own text (counterparty, description, account, method or owner). The
fictional demo data has no record that crosses a month; the unit tests cover
that case with invented data. "Suggested next steps" in the detail dialog are
fixed rules, not output from an AI model.

## Limitations

* Prototype only: no deployment, hosting, domain, analytics, accounts or
  integrations. Nothing connects to real bookkeeping, payment or spreadsheet
  systems, and there is no AI model in the demo.
* The contact page is a placeholder with no form and no contact details,
  because approved contact channels were not provided.
* Copy is based only on the company description in the CEO brief (TEX-788).
  The attached document that the brief refers to was **not supplied**. Its
  contents were not used or guessed, and copy may need changes once it is available.
* No logo, brand colours, imagery or legal pages (privacy, terms) were
  supplied, so none are included. Colours and wording are placeholders.
* No browser check has been run on the corrected source (see above). The only
  browser run (historical, commit 67fb319) used headless Chromium 158 on Linux.
  Firefox, Safari, real mobile devices and screen readers were never tested.
  Automated axe checks do not replace a manual accessibility review.
* The header, navigation and footer are copied into each page (no build step),
  so a change to them must be made in all six files. The tests check that the
  navigation stays the same on every page.
* Demo state, such as "reviewed" marks, is held only in memory and is lost on reload.

## Questions for CEO review

1. Can you supply the referenced attached document so the copy can be checked
   against it?
2. Which contact method should a future version offer (none, email, a form
   through an approved provider)? Who will handle replies, and what privacy notice is needed?
3. Is the wording of the five sections acceptable, particularly how "proposed
   capability" is described and the disclaimers?
4. Should the fictional sample business (a bakery) and the three-source
   reconciliation scenario stay, or should a different fictional scenario be used?
5. Are there brand assets (logo, colours, fonts) to apply?
6. Can an operator provide a machine with an installed Chromium-family browser
   (and, if a video is wanted, a screen recorder or ffmpeg) to run the browser
   checks and record a walkthrough of the corrected version?
7. Should the optional browser-check tooling (npm dev dependencies) stay in
   the repository, or move out of it?
