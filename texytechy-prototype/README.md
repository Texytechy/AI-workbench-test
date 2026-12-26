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

Prerequisites: any current desktop browser (Chrome, Edge, Firefox or Safari).
Node.js 20 or newer is needed only to run the tests. No packages, no build step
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

Uses only the Node.js built-in test runner (no dependencies). 23 tests:

* `tests/reconcile.test.js`: reconciliation logic with totals calculated by
  hand from the demo data (statuses, variances, totals, filters that split
  totals exactly, duplicate and malformed input, refunds, formatting).
* `tests/site.test.js`: static checks over every page (single h1, `lang`,
  viewport, skip link, full navigation with `aria-current`, links resolve, no
  external URLs/trackers/network APIs/storage/secret-like values, no `<form>`
  anywhere, CSP with `connect-src 'none'` and `form-action 'none'`, FICTIONAL and
  simulated labels, labelled filters, tab ARIA wiring, no unsupported claims).

Last recorded output: `evidence/test-output.txt`.

## Optional real-browser checks and screenshots

`browser-check/` holds optional tooling. It is not needed to view the site.

```
cd texytechy-prototype/browser-check
npm install            # playwright-core, @sparticuz/chromium, axe-core, @ffmpeg-installer/ffmpeg (all free, public npm)
node run-checks.js     # 89 checks, writes evidence/screenshots/*.png and evidence/browser-check-results.json
node walkthrough.js    # optional: writes browser-check/.out/walkthrough.mp4 (git-ignored)
```

It uses the headless Chromium shipped inside the `@sparticuz/chromium` npm
package, so no separate browser download is needed. It was run on Linux x64.
Every request that is not a local `file://` URL is blocked and counted; the
recorded runs show zero such requests. The checks cover the following:

* every page at desktop (1280x800) and mobile (390x844) width: h1 visible, no
  horizontal page overflow, all six nav links visible, plus a full-page screenshot
* clicking through the navigation, the skip link with the keyboard, and the
  contact page having no form controls
* dashboard: metric values, footer totals that match the metrics, status, month
  and search filters, an empty result, the record detail dialog (focus moves in,
  Escape closes, focus returns to the button), mark reviewed (simulated), tab
  keyboard support (arrow keys, Home and End), per-source totals and the simulated
  re-run message
* an axe-core 4.14 scan (WCAG 2.0/2.1 A and AA plus best-practice) of every page,
  and of the dashboard with the dialog open
* no console errors, CSP violations or page errors

Output: `evidence/browser-check-output.txt`, `evidence/browser-check-results.json`,
`evidence/screenshots/`.

## Walkthrough video

`browser-check/walkthrough.js` builds a 43-second 1280x720 MP4 from browser frames
captured step by step, encoded with the ffmpeg binary in the npm package
`@ffmpeg-installer/ffmpeg`. It is a frame-captured walkthrough with captions, not
a live screen recording. Playwright's built-in video recorder could not be used
because its ffmpeg download was refused by the sandbox network. The video stays
local (`browser-check/.out/`, git-ignored). It is neither committed nor published.

## File layout

```
index.html, custom-software.html, finance-ops.html, how-we-work.html,
contact.html, demo.html      pages (static HTML, shared header/footer)
assets/styles.css            styles (system fonts, no external assets)
assets/demo-data.js          FICTIONAL ledger, payments and spreadsheet data
assets/reconcile.js          pure reconciliation logic (browser + Node)
assets/dashboard.js          dashboard UI (DOM building, no innerHTML)
tests/                       node --test suites
browser-check/               optional browser checks and walkthrough tooling
evidence/                    recorded test output, browser results, screenshots
```

## How the demo reconciles

Records are matched by invoice reference across the three fictional sources.
**Matched** means the record is present in all three sources with the same
amount. **Amount mismatch** means it is in all three but the amounts differ.
**Missing in a source** means it is absent from at least one source. Variance is
the largest minus the smallest amount; for a missing record it is the full
amount. Metrics, table footers and filtered totals are all calculated from the
same record list, in integer cents. "Suggested next steps" in the detail dialog
are fixed rules, not output from an AI model.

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
* Browser checks ran only in headless Chromium 158 on Linux. Firefox, Safari,
  real mobile devices and screen readers were not tested. Automated axe
  checks do not replace a manual accessibility review.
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
6. Should the local walkthrough video be shared internally, and through which
   approved channel? It is not committed to the repository and has not been published.
7. Should the optional browser-check tooling (npm dev dependencies) stay in
   the repository, or move out of it?
