# Texytechy AI Finance & Ops service page + two FICTIONAL demos (local prototype)

Local, static prototype for internal CEO review (TEX-797 revision of PR #28, for
TEX-789 / TEX-788; R&D research notes added in TEX-806). It is **not** a published website. Do not deploy, host or
share it publicly without CEO approval.

It follows the CEO roadmap (`Texytechy_Harmonized_AI_Finance_Roadmap.docx`,
sections 5.1-5.3, as summarised by the CTO in the TEX-797 brief):

* `finance-ops.html`: one focused service page (5.3)
* `demo-reporting.html`: Demo 1, automated month-end management reporting (5.1)
* `demo-ap.html`: Demo 2, AP and 3-way job-costing exception queue (5.1)
* `video.html` and `docs/video-scripts.md`: timed video scripts and storyboards (5.2).
  **No video has been recorded.**
* `finance-ops.html#ceo-review-research` and `docs/research-notes.md`: LOCAL CEO
  REVIEW research notes and assumptions from R&D report TEX-804 (internal, not
  customer copy; see below)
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
runner is used; no packages. 108 tests in 9 files:

| File | What it checks |
|---|---|
| `tests/reporting.test.js` (11) | Demo 1 finance logic against hand-calculated figures: money and CSV parsing, bad-row reporting, GL-to-line mapping, subtotals that reconcile to the raw rows, favorable/unfavorable for revenue versus costs, zero budgets, materiality, the commentary validation gate and the close-pack CSV |
| `tests/ap.test.js` (13) | Demo 2: fixtures equal the generator output, the validator finds exactly the designed defects on all 40 invoices, the three-way view, approval blocked while exceptions are open, three different reviewer fixes, duplicates never approvable, held/rejected invoices locked, immutable state and reset, the Monday report figures |
| `tests/video.test.js` (6) | Script timing (20 / 10 / 90-120 / 20 s, contiguous, 60 s teaser), every quoted UI label exists in the pages, honest NOT RECORDED status and missing resources, `docs/video-scripts.md` in sync |
| `tests/site.test.js` (15) | Static checks on all 8 pages: navigation, links, CSP (`connect-src`, `form-action`, `frame-src`, `media-src` all `'none'`), no forms/inputs, no external URLs/network APIs/storage/third-party services/secrets, the exact hero headline and CTAs, pricing, exclusions, FAQ, draft legal placeholders, booking placeholder with five questions and nothing to enter, claim words only inside disclaimers, no media, 44px targets |
| `tests/review-findings.test.js` (12) | Regressions for the TEX-800 review findings: duplicates stay reject-only after their originals are approved, no double counting in the Monday ROI figures, per-SKU quantity across split lines, malformed bracketed negatives, unique commentary ids, zero-revenue gross margin, invoice numbers longer than 15 digits |
| `tests/research-notes.test.js` (9) | TEX-806/TEX-807: the LOCAL CEO REVIEW section is labelled internal and is the last section inside `<main>` (every customer-copy section, including About, comes before it and nothing follows it); each of the five R&D findings shows its figure, plain-text source, retrieval date and caveat; the contractor discrepancy (TEX-796/799 versus TEX-804) is kept; no links or URL schemes in the section; no verified-cost claim; the pricing note, Demo 2 extraction cell and video recording plan are qualified; `docs/research-notes.md` holds the full source addresses only as inert code text (a checked helper rejects bare, auto-linkable URLs) and the pending decisions |
| `tests/csv-escaping.test.js` (4) | TEX-807: the close-pack CSV writer quotes CR as well as LF, CRLF, commas and quotes; values with embedded CR, LF and CRLF round-trip through `parseCsv` as one cell, alone, in a row and inside the close pack |
| `tests/ui-smoke.test.js` (6) | Runs the real page scripts in `node:vm` against a small hand-written DOM stub and clicks through both demos and the video page, including the reject-only duplicate view, the draft-bill heading level and the zero-revenue margin. **Not a browser:** no rendering, CSS, layout or accessibility is checked |
| `tests/logo.test.js` (32) | TEX-823 logo prototype (TEX-833: revised concept A2; TEX-842: A1 refinements A3 and A4; TEX-847: A3 selected by the CEO; TEX-851: the CEO's exact A3 adjustments; TEX-856: the tagline versions fit name and tagline inside the 64-unit icon height, descenders included, checked against measured glyph bounds of five reference fonts and a font-box envelope, with failing layouts as negative cases): a strict XML parser (with its own failure cases) checks every SVG in `brand/` is well-formed, self-contained (no scripts, links, images, styles or fonts) and uses only website palette colours; icons sit on a whole-pixel grid at 16 and 32 px, have at least one mark, are centred and meet 3:1 contrast; every SVG title has an id that aria-labelledby matches (except the TEX-851 files, which keep the CEO's serialization); each logo repeats its icon exactly and its wordmark meets 4.5:1 and fits a wide fallback font; `logo-preview.html` links the SVG favicon, uses only non-empty relative paths that resolve to existing files (any quote style; protocol-relative and absolute URLs rejected), puts each concept on `panel light`/`panel dark` panels whose CSS backgrounds are #ffffff/#14213d, shows each concept large/small on light/dark with the icon at exactly 16 and 32 px, and no website page links it. TEX-833: the earlier A1 icon keeps its exact TEX-823 shapes; on a painted 32-unit grid the revised A2 stem has one contiguous notch (every notch row cut cleanly from the right, at least 4 units deep with at least 4 units of stem left; stem continues above and below) and the spark sits below the crossbar, level with the notch and at least 2 units from the stem (the same checks fail on A1); the page labels A1 and A2, explains both changes and shows both icons at exactly 16 and 32 px on light and dark plus mock tabs; page ids are unique, the A2, comparison, A1 and B sections are present and in that order, and each comparison panel is cut out by balanced nesting from its exact opening tag (classes exactly `panel light`/`panel dark`, no nested panel); a further test proves these checks fail on broken copies of the real page and A2 icon. TEX-837: all eight preview panels hold exactly their own images and text (no content from another panel), contain no nested panel (class `panel` in any quote style, or another panel's id), do not overlap and are the only content of their section's swatch row; on the painted grid the A2 T stem keeps an unbroken core at least 4 units wide from the crossbar top to the foot and the white T is one connected piece; two further tests prove cross-panel leakage, nested panels and a severed upper stem fail for the intended reason. TEX-842: brand/ held 15 SVGs (20 since TEX-851); each logo has the exact wordmark placement of its variant (A4: x 76, size 32, textLength 172; all others x 80, size 30, textLength 160); A3 and A4 have their exact documented shapes and keep A1's essential design on the painted grid (solid crossbar, plain centred stem with no A2 notch or extra shape, one-piece T, one detached square spark top-aligned with the crossbar and at least 4 units from it; A1 fails only the gap rule and A2 fails the notch and spark rules); the page links the favicon named below (A1 until TEX-847, the selected A3 since), orders the all-versions comparison, A3, A4, A2, A1-versus-A2, A1 and B sections, shows A1, A2, A3 and A4 at exactly 32 and 16 px on light and dark with tab mocks, and each A3/A4 design note states the real numbers of its artwork; a further test proves these checks fail for the intended reason on broken copies of the icons and the page. TEX-847: the page has exactly one favicon link, `brand/texytechy-icon-a3.svg`, and that file holds the unchanged A3 shapes; only the selected A3 section carries the `selected` class (since TEX-851 the section with the CEO's adjustments), the two "Selected" badges sit in its heading and the top summary and in no other section, every described image of the A3 icon or a TEX-851 A3 file says it is the selected A3 and no other image or other-section heading claims selection; the page names the selection, keeps A1, A2, A4 and B for comparison, reports the CEO's adjustments as supplied and applied (TEX-847 reported them as pending; that claim is now rejected) and makes no adoption, rollout or clearance claim; README names the selection; a further test proves these checks fail for the intended reason on fourteen broken copies of the page. TEX-851: `brand/texytechy-logo-a3-proposed.svg` is byte-identical to `tests/fixtures/ceo-a3-supplied-light.svg`, whose SHA-256 and length are pinned (one line, no CR/LF, no BOM, ASCII); every d attribute of every A3 proposed file equals the fixture's; the dark file equals the literal with exactly the two named fill replacements (exactly two differing spans, inside the two name fills); `texytechy-icon-a3.svg` keeps its fa5b11a SHA-256, the supplied icon tile and spark equal it and the supplied T path covers exactly its crossbar and stem cells; the name has a 28.16-unit capital height (44 percent of 64), starts 16.64 units after the icon (visible gap 18.06) and stays inside the 279.75 x 64 viewBox; the derived tagline and monochrome files equal the literal plus only the documented changes (tagline under the T, fitted to the name width, regular grey, 4.5:1 contrast, inside the 80-unit canvas; monochrome ink and white only); since the TEX-853 correction the tagline spacing is checked against measured advance widths of six reference fonts (the QA Chromium figure, DejaVu Sans Mono, DejaVu Sans, Open Sans, Roboto, Arimo): the fit must add between 0 and 0.2 em per letter gap in each, and a further test shows size 11, size 10.5, size 8, a narrower textLength and glyph stretching fail; the preview shows the adjusted A3 full and 32 px high in its own 280:64 proportion, the icon at 128/64/32/16 px and tab mocks on light and dark, labels the derived versions and reports the 280 versus 279.75 sizing; a further test proves these checks fail for the intended reason on broken copies. **Not a browser:** nothing is rendered |

Mutation spot-checks: approval allowed despite open exceptions plus a broken
cost-direction rule made 9 tests fail (TEX-797). Restoring the pre-fix
`assets/ap.js`, `assets/reporting.js`, `assets/reporting-ui.js` or
`assets/ap-ui.js` from `094d54f` makes 8, 6, 2 and 1 tests fail respectively
(TEX-800 corrections). For TEX-806, changing the contractor discrepancy text and
turning one source into a link made 2 of the 6 research-notes tests fail. For
TEX-807, restoring the `d363458` versions made new tests fail: the old
`finance-ops.html` section order 2, the old `docs/research-notes.md` (bare URLs)
1, and the old `csvCell` without CR 4. All changes were reverted.

## Browser checks (UNAVAILABLE for this version)

`browser-check/` holds optional Playwright checks, updated for the 8 new pages:
desktop and mobile layout, navigation, the CTAs, both demo flows, the local CSV
download and an axe-core scan (WCAG 2.0/2.1 A and AA plus best-practice) of
every page and of Demo 2 in four review states: AP-012 open, duplicate AP-014
open, AP-004 approved with its draft bill, and AP-014 rejected. They need an **operator-provided Chromium-family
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
| R&D findings TEX-804 (pricing, capacity, contractor, OCR, ACH) | `finance-ops.html#ceo-review-research`, `#pricing-status`, `docs/research-notes.md`, Demo 2 extraction cell, video recording plan | Implemented as internal review notes with provenance and caveats; nothing validated or approved |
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
per line) and with the receiving record. Quantity is checked per PO and SKU:
received quantity, minus quantity already on approved draft bills, minus
quantity of the same SKU on earlier lines of the same invoice, so a split line
cannot bill a receipt twice. "Bill only the quantity received" never goes
above that remainder. The other checks are:

* duplicate invoice number per vendor, ignoring case, punctuation and leading zeros (stripped as text, so long numbers keep every digit)
* missing PO, or a PO that belongs to another vendor
* line not on the PO
* stated total against the line sum
* missing, unknown or closed job code, and a job code that differs from the PO line
* simulated extraction confidence below 0.85

Approval is refused while any exception is open. A duplicate is reject-only in
the logic and on the page: its other exceptions are shown for information with
no fix offered, and every other action is refused. In the Monday report,
"overbilling avoided" counts fixes on approved invoices only; fixes on invoices
still open are shown separately, and rejected or held invoices never add to it,
so no invoice value is counted twice. Every fix and approval is logged with a sequence number. Reset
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
docs/research-notes.md        LOCAL CEO REVIEW research notes with full sources (TEX-804)
tests/                        node --test suites
browser-check/                optional checks (need an operator-provided browser)
evidence/                     current test output + browser UNAVAILABLE record
logo-preview.html             TEX-823/TEX-833/TEX-842/TEX-847/TEX-851 logo/icon preview, A3 selected with the CEO's adjustments (not linked from the site)
brand/                        TEX-823 logo and icon SVGs + preview page CSS
```

Regenerate the generated files with `node tools/generate-ap-fixtures.js > assets/ap-fixtures.js`
and `node tools/export-video-scripts.js > docs/video-scripts.md`; the tests fail if either is out of date.

## Logo and icon prototype (TEX-823; Concept A revisions TEX-833 and TEX-842; A3 selected, TEX-847; CEO adjustments, TEX-851)

Open `logo-preview.html` directly in a browser (no build, server or network).
It shows two original concepts drawn by the team as plain SVG rectangles plus a
system-font wordmark: **A, Spark T** (the earlier version A1, unchanged, and the revised version **A2** in `brand/*-a2*.svg`, with a
notched stem and the spark moved below the crossbar beside the notch so it does
not read as a notification badge) and **B, Step Bars**. A separate section
compares A1 and A2 at exactly 16 and 32 px on light and dark backgrounds. Each is shown large and small on light and dark
backgrounds, with the icon at exactly 16 and 32 px. The files are in `brand/`.
TEX-842 adds two refinements of the unchanged A1, without the A2 notch, in
`brand/*-a3*.svg` and `brand/*-a4*.svg`: **A3** (even 6-unit strokes, 14-unit
crossbar, spark gap 2 to 4 units) and **A4** (T 24 instead of 20 units tall,
4-unit spark top-aligned with the crossbar, spark gap 4 units, wordmark size
32 / textLength 172 / x 76). Each has a design note on the page, and a new first
section shows A1, A2, A3 and A4 side by side at exactly 32 and 16 px on light
and dark backgrounds.
**TEX-847: the CEO selected Option A3 (TEX-845).** The preview marks A3 as the
selected logo (a "Selected" badge in its heading and in a summary at the top,
the `selected` section class, and "Selected A3" alt text on every A3 image),
and `brand/texytechy-icon-a3.svg` is now the favicon of `logo-preview.html`.
A1, A2, A4 and B stay on the page for comparison only.
**TEX-851: the CEO's exact adjustments for A3 (TEX-845, relayed in TEX-850).**
`brand/texytechy-logo-a3-proposed.svg` is the CEO-supplied light logo, stored
byte for byte (newline policy: the file is the one-line literal with no
trailing newline, no carriage return and no byte-order mark; `.gitattributes`
marks it `-text` so git never converts line endings). It keeps the unchanged
A3 icon and draws "Texytechy" (alone, no "Ventures LLC") as fixed Inter Bold
outlines with a 28.16-unit capital height (44 percent of the 64-unit icon).
`brand/texytechy-logo-a3-proposed-dark.svg` is the same bytes with exactly two
fills changed: the first name path #14213d to #ffffff and the second name path
#0b5cad to #8cc0ff. Derived from the CEO's description (not supplied artwork):
`*-tagline.svg` and `*-tagline-dark.svg` add "Custom Software & AI Integration"
in regular grey system-font text (#3d4a63 / #c9d1de, size 10, fitted to the
197.09-unit name width with slight positive letter spacing; size 11 squeezed the
letters in a wide fallback font, TEX-853); since TEX-856 the name (same outlines and size,
moved up) and the tagline together fit inside the 64-unit icon height, descenders included, and `*-mono.svg` is ink
#14213d with a white T and spark (light backgrounds only). The preview shows the
selected, adjusted A3 first (full logo and 32 px high, icon at 128/64/32/16 px,
tab mocks on light and dark), then the derived versions; the earlier A3 section
stays as "before the CEO's adjustments". The favicon is still the unchanged
`brand/texytechy-icon-a3.svg`. The supplied file declares width 280 with a
279.75-unit viewBox; it is kept as supplied and shown in boxes with its own
280:64 proportion. The test fixture `tests/fixtures/ceo-a3-supplied-light.svg`
holds the same literal, copied from the brief separately from the brand file.
The selection applies to this preview only: no website page links the logo or
the favicon yet; a site-wide rollout, palette and wordmark details are separate
CEO decisions listed on the page. No trademark search or clearance has been done.

## LOCAL CEO REVIEW research notes (TEX-806, from R&D report TEX-804)

The service page ends with an internal section, `#ceo-review-research` (the
last section inside `<main>`, after the About section), headed
"LOCAL CEO REVIEW: research notes and assumptions" and marked "INTERNAL: NOT
CUSTOMER COPY". Everything above it is proposed customer copy. It lists, each
with the R&D figure, the source domain as plain text (no link), the retrieval
date 26 Dec 2026, the caveat and the effect on the prototype:

1. Stripe ACH: 0.8 percent capped at USD 5 per transaction (secondary source
   paycove.io); verify against official current pricing before any use. No
   checkout or payment action exists.
2. Competitor OCR: entry tiers USD 12-32/month, multi-user USD 50-150+/month
   (g2.com); indicative and plan-dependent, not verified primary-source quotes.
3. Senior .NET/AWS contractor: latest USD 5,700-10,000+/month (lemon.io) versus
   the roadmap's USD 4,500-5,500 mid-level/part-time; earlier TEX-796/799
   reports said USD 9,500-16,000+ from the same domain. Pending a dated,
   role- and hours-specific quote.
4. Solo capacity: plan for 3-5 retainers alongside builds rather than 10
   (clearlyrated.ai); unvalidated, workload-dependent, not a hard ceiling. CEO
   approval of the financial-model adjustment pending.
5. Offer ladder judged plausible (binaryflow.co); prices stay PROPOSED, not
   market-validated and not approved commercial terms.

The pricing section, the Demo 2 "real build" extraction cell and the video
recording plan now point to these notes. The fictional demo arithmetic was not
changed. The R&D report states zero spend; actual provider charges are unknown
and not verified. Full source addresses and the pending CEO decisions are in
`docs/research-notes.md`, written as code text in backticks so GitHub does
not turn them into links. Engineering did no web research of its own.

## CEO hand-over: run and test locally, step by step

1. Install Git and Node.js 20 or newer. No other packages and no network access
   are needed after cloning.
2. `git clone https://github.com/Texytechy/AI-workbench-test.git`
3. `cd AI-workbench-test`
4. `git fetch origin pull/28/head` then `git checkout FETCH_HEAD`, and check that
   `git rev-parse HEAD` prints the head commit named in the hand-over report.
5. `cd texytechy-prototype`
6. `node --test`: expect `tests 76`, `pass 76`, `fail 0`.
7. Open `finance-ops.html` in a desktop browser (double-click it). Scroll to the
   end for the LOCAL CEO REVIEW research notes, then use the navigation for
   Demo 1, Demo 2 and the video scripts. In Demo 2, click "Reset demo" to start
   over.
8. Optional: `python3 -m http.server 8000 --bind 127.0.0.1` in the same folder
   and open `http://127.0.0.1:8000/finance-ops.html`; stop with Ctrl+C.
9. Optional browser checks (need an installed Chromium-family browser):
   `cd browser-check && npm ci && TEXY_CHROMIUM_PATH=/path/to/chrome node run-checks.js`.
   Exit code 3 means no browser was given.

Steps 7-9 were not carried out by Engineering: the build sandbox has no browser.

## Review findings addressed (TEX-800, Staff review of `094d54f`)

| # | Finding | Change |
|---|---|---|
| 1 | Duplicates became fixable after their originals were approved; overbilling and duplicate value were double counted | Reject-only enforced in `resolve()` and in the page whenever a duplicate is open; overbilling avoided counts approved invoices only |
| 2 | Split lines of one SKU could each bill the full received quantity | Per-SKU accumulation in validation and in "Bill only the quantity received" |
| 3 | `(-$35.00)` parsed as +35.00 | A minus sign inside brackets is rejected, with or without `$` |
| 4 | Draft-bill heading was an `h4` under the `h2` detail title; second axe scan was narrow | Now `h3`; the browser script scans four Demo 2 states with best-practice included. **Not executed:** no approved browser |
| 5 | Commentary ids collided across categories; zero revenue showed a numeric margin | Ids include the category and are checked unique; margin shows "n/a (no revenue)" |
| 6 | Invoice numbers over 15 digits collided | Leading zeros stripped as text, not through `Number` |
| 7 | PR title and body describe the superseded bakery demo | `texy-gh` has no PR-edit command; a corrective PR comment states the current content. Unused tab CSS removed |

## Review findings addressed (TEX-807, Staff review of `d363458`)

| # | Finding | Change |
|---|---|---|
| 1 | The internal research section came before the customer-copy About section | Moved to be the last section in `<main>`; a test checks that nothing follows it, and the booking-placeholder test in `tests/site.test.js` now stops at the booking section's own end |
| 2 | Bare source URLs in `docs/research-notes.md` were auto-linked on GitHub | All addresses wrapped in backticks; a test rejects bare `http(s)://` or `www.` addresses outside code |
| 3 | `csvCell` did not quote CR although `parseCsv` ends rows on CR | CR added to the quoting rule; round-trip tests for CR, LF and CRLF |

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
4. Approve or change the proposed offer ladder (including the USD 1,500 audit
   price in the CTA and the video narration), the 3-5 retainer capacity
   adjustment, and whether to obtain a dated contractor quote and official
   payment-fee pricing (see `docs/research-notes.md`).
5. Can an operator provide a browser machine to run the checks, plus a recorder,
   microphone or narrator, and an editor, to record the two videos and the teaser?
