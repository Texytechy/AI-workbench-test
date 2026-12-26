# Texytechy AI Finance & Ops service page + two FICTIONAL demos (local prototype)

Local, static prototype for internal CEO review (TEX-797 revision of PR #28, for
TEX-789 / TEX-788). It is **not** a published website. Do not deploy, host or
share it publicly without CEO approval.

It follows the CEO roadmap (`Texytechy_Harmonized_AI_Finance_Roadmap.docx`,
sections 5.1-5.3, as summarised by the CTO in the TEX-797 brief):

* `finance-ops.html`: one focused service page (5.3)
* `demo-reporting.html`: Demo 1, automated month-end management reporting (5.1)
* `demo-ap.html`: Demo 2, AP and 3-way job-costing exception queue (5.1)
* `video.html` and `docs/video-scripts.md`: timed video scripts and storyboards (5.2).
  **No video has been recorded.**
* Company context kept from the earlier version: `index.html`,
  `custom-software.html`, `how-we-work.html`, `contact.html` (placeholder)

All demo data is invented, for the fictional company **Example Services LLC**.
Nothing connects to QuickBooks Online, Xero, SQL, Power BI, SharePoint, email,
S3, an AI model or any other service. Prices and outcomes are proposals and
illustrative figures, not verified customer results.

## Open it locally

Prerequisites: a current desktop browser with JavaScript enabled. No packages,
no build step and no network are needed.

1. Clone the repository and check out the PR branch `lead/tex-791-website-prototype`.
2. Open `texytechy-prototype/finance-ops.html` (the service page) or
   `index.html` in the browser (double-click, or File > Open). The pages work
   from `file://`.
3. Optional local server (Python 3):
   `cd texytechy-prototype && python3 -m http.server 8000 --bind 127.0.0.1`,
   then open `http://127.0.0.1:8000/finance-ops.html`. Stop with Ctrl+C.
   Not verified by the author: the build sandbox has no browser.

**Browser status: this version has never been opened in a real browser.** See
"Browser checks" below.

## Test it

```
cd texytechy-prototype
node --test
```

Node.js 20 or newer (the recorded run used v24.22.2). Only the built-in test
runner is used; no packages. 48 tests in 5 files:

| File | What it checks |
|---|---|
| `tests/reporting.test.js` (11) | Demo 1 finance logic against hand-calculated figures: money and CSV parsing, bad-row reporting, GL-to-line mapping, subtotals that reconcile to the raw rows, favorable/unfavorable for revenue versus costs, zero budgets, materiality, the commentary validation gate and the close-pack CSV |
| `tests/ap.test.js` (13) | Demo 2: fixtures equal the generator output, the validator finds exactly the designed defects on all 40 invoices, the three-way view, approval blocked while exceptions are open, three different reviewer fixes, duplicates never approvable, held/rejected invoices locked, immutable state and reset, the Monday report figures |
| `tests/video.test.js` (6) | Script timing (20 / 10 / 90-120 / 20 s, contiguous, 60 s teaser), every quoted UI label exists in the pages, honest NOT RECORDED status and missing resources, `docs/video-scripts.md` in sync |
| `tests/site.test.js` (15) | Static checks on all 8 pages: navigation, links, CSP (`connect-src`, `form-action`, `frame-src`, `media-src` all `'none'`), no forms/inputs, no external URLs/network APIs/storage/third-party services/secrets, the exact hero headline and CTAs, pricing, exclusions, FAQ, draft legal placeholders, booking placeholder with five questions and nothing to enter, claim words only inside disclaimers, no media, 44px targets |
| `tests/ui-smoke.test.js` (3) | Runs the real page scripts in `node:vm` against a small hand-written DOM stub and clicks through both demos and the video page. **Not a browser:** no rendering, CSS, layout or accessibility is checked |

A mutation spot-check (approval allowed despite open exceptions, plus a broken
cost-direction rule) made 9 tests fail; both changes were reverted.

## Browser checks (UNAVAILABLE for this version)

`browser-check/` holds optional Playwright checks, updated for the 8 new pages:
desktop and mobile layout, navigation, the CTAs, both demo flows, the local CSV
download and an axe-core scan. They need an **operator-provided Chromium-family
browser**; the tooling downloads no browser or video binaries.

```
cd texytechy-prototype/browser-check
npm ci
TEXY_CHROMIUM_PATH=/path/to/chrome node run-checks.js
```

Exit codes: 0 passed, 1 a check failed, 2 script error, 3 UNAVAILABLE. In the
build sandbox the result is `UNAVAILABLE ... TEXY_CHROMIUM_PATH is not set`, exit
code 3 (`evidence/current/browser-check-status.txt`). The updated checks have
therefore **never been executed**, and rendering, layout and accessibility of
this version are **not verified**. The historical evidence in
`evidence/historical-67fb319/` belongs to the old bakery demo, which has been removed.

## Source-to-feature mapping

| Roadmap item | Where | State |
|---|---|---|
| 5.3 Hero headline, Watch 2-Minute Demo CTA | `finance-ops.html` hero; CTA opens `video.html` (scripts plus links to the live demos) | Implemented; video not recorded |
| 5.3 Start a USD 1,500 Audit CTA | Same-page link to `#start-audit` booking placeholder | Implemented as a local placeholder; no booking, payment or contact |
| 5.3 Proof for both demos, before/after diagrams | `#proof`: two before/after flow diagrams, links to both demos, no video | Implemented |
| 5.3 Three workflows, ecosystems | `#workflows`; QBO, Xero, SQL, Power BI and SharePoint shown as "Proposed integration targets (not connected)" | Implemented; Contract/SOW has no demo |
| 5.3 Pricing | `#pricing`: Audit USD 1,500; Build USD 6,000-15,000; Retainer USD 1,250-2,500/month; no payment link | Implemented, static |
| 5.3 Exclusions | `#pricing`, "Not included" | Implemented |
| 5.3 Security/FAQ, DPA/Privacy/Terms | `#security`: human review when the AI is unsure; no-training depends on an approved provider configuration (not set up); no certification claims; three DRAFT PLACEHOLDER legal items | Implemented; legal texts do not exist |
| 5.3 Booking + five qualification questions | `#start-audit` | Placeholder; nothing can be entered or sent |
| 5.1 Demo 1: ingest, normalize, variance, draft, dashboard, close pack | `demo-reporting.html`, `assets/reporting.js`, `assets/reporting-data.js` | Ingest SIMULATED (embedded CSV); normalize and variance real deterministic code; commentary SIMULATED AI DRAFT (templates, no model) with human validation; dashboard is a local mock of the planned Power BI output; close pack preview and local CSV export |
| 5.1 Demo 2: 30-50 invoices, 3-way match, job costing, reviewer fixes, approval, draft bill, Monday report | `demo-ap.html`, `assets/ap.js`, `assets/ap-fixtures.js` (40 invoices from `tools/generate-ap-fixtures.js`) | Inbound and extraction SIMULATED (no files, images or OCR; scanned or skewed inputs are invented confidence values); validation, review, approval safeguards, audit trail and reset real local code; draft bills and report are local previews, never written or sent |
| 5.2 Video scripts, teaser, recording plan | `assets/video-scripts.js` (source), `video.html`, `docs/video-scripts.md` | Scripts implemented; recording UNAVAILABLE (see below) |

### Demo 1 inputs and assumptions

Input: an embedded FICTIONAL CSV export (18 GL rows, November 2026) that mixes
`$`, thousands separators, quoted fields and a bracketed credit `($35.00)`.
Variance = actual - budget. Revenue and profit above budget are favorable; costs
above budget are unfavorable. Variance % uses the absolute budget and is
"n/a (no budget)" when the budget is zero. A line is material when the variance
is at least $2,500, or at least 10 percent and $500, or when it has no budget.
Whole cents throughout. Checked totals: revenue $287,830.40 against $276,500.00;
net operating income $85,009.08 against $85,000.00.

### Demo 2 checks

The three-way match compares the invoice with the PO (items, unit prices, job
per line) and with the receiving record (received quantity minus quantity
already on approved draft bills). The other checks are:

* duplicate invoice number per vendor, ignoring case, punctuation and leading zeros
* missing PO, or a PO that belongs to another vendor
* line not on the PO
* stated total against the line sum
* missing, unknown or closed job code, and a job code that differs from the PO line
* simulated extraction confidence below 0.85

Approval is refused while any exception is open, and a duplicate can only be
rejected. Every fix and approval is logged with a sequence number. Reset
restores the original state. Time figures in the Monday report are illustrative
assumptions (12 minutes per invoice manual; 2 minutes clean or 8 minutes with an
exception assisted), not measurements.

## Video (section 5.2): scripts delivered, recording not possible here

Two hero scripts (2:35 and 2:40) and a 60-second teaser, each with timed
narration and exact UI actions. The hero scripts also have 3-4 cleanup callouts.
The recording plan covers 1080p, a large cursor, a clean desktop, a natural
founder voice and no music. Stages assessed in the build sandbox:

| Stage | Available | Operator-provided resource needed |
|---|---|---|
| Screen capture / browser | No (no browser, `TEXY_CHROMIUM_PATH` unset, no display) | A machine with an installed browser at 1920x1080 and an approved screen recorder with a large-cursor setting |
| Voice recording | No (no audio device or recorder) | The founder or an approved narrator with a microphone |
| Editing / encoding | No (no ffmpeg or editor; npm substitutes not allowed) | An approved local editor or encoder that exports 1080p MP4 without uploading |

Nothing is uploaded to YouTube, Loom or any other service.

## File layout

```
finance-ops.html, demo-reporting.html, demo-ap.html, video.html,
index.html, custom-software.html, how-we-work.html, contact.html
assets/styles.css             styles (system fonts, no external assets)
assets/ui.js                  DOM helpers (no HTML strings) + local Blob download
assets/reporting*.js          Demo 1 data, logic and page script
assets/ap*.js                 Demo 2 fixtures (generated), logic and page script
assets/video-*.js             video scripts (source) and page script
tools/                        fixture generator, video-script exporter
docs/video-scripts.md         generated from assets/video-scripts.js
tests/                        node --test suites
browser-check/                optional checks (need an operator-provided browser)
evidence/                     current test output + browser UNAVAILABLE record
```

Regenerate the generated files with `node tools/generate-ap-fixtures.js > assets/ap-fixtures.js`
and `node tools/export-video-scripts.js > docs/video-scripts.md`; the tests fail if either is out of date.

## Limitations

* Not rendered or checked in any browser; the browser checks have never run on this version.
* The demos are simulations: there is no OCR, inbound email or S3, AI model,
  Power BI, accounting-system connection or production pipeline. Contract/SOW
  Intelligence is described only, without a demo.
* The demo state lives in memory only; a reload resets it.
* The legal documents (DPA, privacy notice, terms) do not exist. The booking
  method and contact channel are not decided.
* The header and footer are copied into each page (no build step); the tests check the navigation stays identical.
* The earlier bakery reconciliation demo (`demo.html` and its scripts) was removed
  because the roadmap replaces it. It remains in the git history at `401132c`.

## Questions for CEO review

1. Approve the service-page wording, the pricing presentation and the exclusions?
2. Which booking method and contact channel should replace the placeholders?
3. Who drafts and reviews the DPA, privacy notice and terms?
4. Can an operator provide a browser machine to run the checks, plus a recorder,
   microphone or narrator, and an editor, to record the two videos and the teaser?
