<!-- GENERATED FILE: do not edit by hand. Source: assets/video-scripts.js. Run: node tools/export-video-scripts.js > docs/video-scripts.md -->
# Demo video scripts and storyboards (roadmap section 5.2)

**Status:** NOT RECORDED. Scripts and storyboards only. No browser, screen recorder, microphone or video encoder is available in the build sandbox (see "Missing resources").

All data shown is FICTIONAL (Example Services LLC). Nothing here may be uploaded or published without CEO approval.

## Recording plan

- Capture at 1920x1080 (1080p), 30 frames per second, browser in full-screen mode (F11) so the address bar and its local file path are not shown.
- Clean desktop: close other apps and tabs, hide the bookmarks bar, turn off notifications, use a neutral browser profile with no extensions or account avatar visible.
- Large cursor (operating system accessibility setting, size about 2x) and browser zoom 125 percent so table text is readable on a phone.
- Natural founder voice, recorded in a quiet room; one take per segment is fine. No music is needed.
- Never show API keys, internal URLs, email, chat or file explorer windows. All data on screen is FICTIONAL (Example Services LLC).
- The USD 1,500 audit price in the narration is a PROPOSED price, not market-validated and not approved commercial terms. Confirm it with the CEO before recording (see the LOCAL CEO REVIEW research notes on finance-ops.html).
- Click "Reset demo" before every take. Keep the final files local; do not upload them to YouTube, Loom or any other service without CEO approval.

## Missing resources (assessed in the build sandbox)

| Stage | Available | Evidence | Operator-provided resource needed |
|---|---|---|---|
| Screen capture and browser | NO | No Chromium, Chrome, Edge or Firefox on PATH; TEXY_CHROMIUM_PATH not set (browser checks exit 3 UNAVAILABLE); no display server (DISPLAY and WAYLAND_DISPLAY unset). | An operator machine with an installed desktop browser at 1920x1080 and an approved screen recorder (for example the operating system built-in recorder), with a large-cursor setting. |
| Voice recording | NO | No audio device (/dev/snd absent) and no recording tool (arecord, parecord, pw-record, sox absent). | The founder (or an operator-approved narrator) recording the narration below with a microphone, either live during capture or as a separate voice track. |
| Editing and encoding | NO | No ffmpeg, ffprobe, OBS or other editor/encoder on PATH; earlier npm ffmpeg substitutes were removed on review and must not be used. | An operator-approved local video editor or encoder that can trim, add the cleanup callouts and export 1080p MP4 (H.264, AAC) without uploading. |

## Demo 1: Automated month-end management reporting

Page: `demo-reporting.html`. Total 2:35 (live workflow 105 s).

### 0:00-0:20 (20 s) - Problem

**Narration:** Month-end at a services firm still means exporting the P&L, pasting it next to the budget, working out every variance by hand and writing commentary late at night. Each copy and paste is another chance for an error.

**UI actions:**

1. Open demo-reporting.html in full screen, scrolled to the top.
2. Rest the cursor on the FICTIONAL banner for Example Services LLC.

### 0:20-0:30 (10 s) - What you will see

**Narration:** In the next two minutes a fictional company goes from raw export to a reviewed close pack, and a person validates every line of draft commentary.

**UI actions:**

1. Scroll slowly over the "What is real and what is simulated" table.

### 0:30-0:45 (15 s) - Live workflow

**Narration:** Step one: ingest. The workbook export has dollar signs, commas and a bracketed credit for bank fees. All eighteen rows are read into exact cents.

**UI actions:**

1. Click "Run next step".
2. Point at the Bank fees row showing -$35.00 in the parsed rows table.

### 0:45-0:55 (10 s) - Live workflow

**Narration:** Normalize maps the general ledger onto management-report lines; software and cloud hosting roll up into one line.

**UI actions:**

1. Click "Run next step".
2. Point at "Software & hosting" with GL accounts 6200 + 6210.

### 0:55-1:20 (25 s) - Live workflow

**Narration:** Variances are calculated, not typed. Revenue above budget is favorable, costs above budget are not. Training has no budget, so there is no percentage and it is flagged for commentary. Net operating income lands nine dollars over budget, and the check confirms the rows, lines and subtotals reconcile.

**UI actions:**

1. Click "Run next step".
2. Point at Training workshops (n/a, no budget), Marketing (favorable) and Subcontractors (unfavorable).
3. Point at the green "Reconciled" line under the table.

### 1:20-1:45 (25 s) - Live workflow

**Narration:** Next, the draft commentary. In this demo it is a fixed template, clearly labelled as a simulated AI draft. It does not know why subcontractors ran over, so the controller validates each item and adds the reason.

**UI actions:**

1. Click "Run next step".
2. Point at the SIMULATED AI DRAFT label.
3. Click "Validate as reviewer (simulated)" on the Summary and the Subcontractors items.

### 1:45-2:00 (15 s) - Live workflow

**Narration:** The dashboard stands in for the planned Power BI report: headline numbers and the largest variances at a glance.

**UI actions:**

1. Click "Run next step".
2. Move the cursor across the four KPI cards and the variance bars.

### 2:00-2:15 (15 s) - Live workflow

**Narration:** The close pack stays marked as a draft until every item is validated. Once it is, it is ready for sign-off and exports as a clean file.

**UI actions:**

1. Click "Run next step".
2. Point at the DRAFT status line, then click "Validate as reviewer (simulated)" on the remaining items.
3. Show the status change to READY FOR CONTROLLER SIGN-OFF, then click "Export close pack CSV (local file)".

### 2:15-2:35 (20 s) - Audit CTA

**Narration:** If your close still looks like the before picture, start with a fifteen-hundred-dollar audit. We map one workflow, your data and your approvals, and you get a fixed-scope build proposal. Start the audit from our service page.

**UI actions:**

1. Open finance-ops.html.
2. Rest the cursor on "Start a USD 1,500 Audit" without clicking anything external (the button only scrolls to the local booking placeholder).

**Cleanup callouts for the edit:**

- at 0:00: Lower-third label: "FICTIONAL company and data: Example Services LLC".
- at 1:20: Zoom to 150 percent on the SIMULATED AI DRAFT label and add the caption "Template text, not a live model. A person validates every item."
- at 1:45: Caption: "Local mock of the planned Power BI output, not Power BI."
- at 2:00: Trim any pause while validating the remaining items; keep the status change visible.

## Demo 2: AP and 3-way job-costing exception queue

Page: `demo-ap.html`. Total 2:40 (live workflow 110 s).

### 0:00-0:20 (20 s) - Problem

**Narration:** A job-heavy business gets dozens of multi-line vendor invoices a week, by email, upload and paper. Each one has to be checked against the purchase order and what actually arrived, coded to the right job, and the duplicate caught before it is paid twice.

**UI actions:**

1. Open demo-ap.html in full screen, scrolled to the top.
2. Rest the cursor on the FICTIONAL banner.

### 0:20-0:30 (10 s) - What you will see

**Narration:** You will see forty fictional invoices checked automatically, a reviewer fixing the exceptions, and nothing approved until it is clean.

**UI actions:**

1. Scroll over the "What three-way matching compares" panel.

### 0:30-0:45 (15 s) - Live workflow

**Narration:** These forty invoices arrived through simulated email, upload and scanned channels. Twenty-two carry deliberate problems: price differences, short deliveries, job-code errors and duplicates.

**UI actions:**

1. Scroll over the summary cards.
2. Point at the "Received via" and "Open exceptions" columns of the queue.

### 0:45-1:05 (20 s) - Live workflow

**Narration:** AP-004: the scissor lift is billed at thirty-nine cents a day more than the PO. The three-way table puts the invoice, the PO and receiving side by side. Bill at the PO price and request a credit.

**UI actions:**

1. Click "Review" on AP-004.
2. Point at the invoice and PO unit price columns.
3. Click "Bill at the PO price (request vendor credit)".

### 1:05-1:20 (15 s) - Live workflow

**Narration:** AP-009 has a line with no job code. The PO job is suggested; the reviewer confirms it, and only then can the invoice be approved.

**UI actions:**

1. Click "Review" on AP-009.
2. Leave "J-2401 (PO job)" selected and click "Assign job code".
3. Click "Approve and create local draft bill" and point at "NOT written to QuickBooks Online".

### 1:20-1:35 (15 s) - Live workflow

**Narration:** AP-014 looks new, but it is AP-002 again with the invoice number typed differently. Approval is blocked; duplicates can only be rejected.

**UI actions:**

1. Click "Review" on AP-014.
2. Point at the disabled Approve button and the "Approval blocked" text.
3. Click "Reject as duplicate".

### 1:35-1:55 (20 s) - Live workflow

**Narration:** AP-012 has two problems at once: a price above the PO and a job code with a letter O instead of a zero. Fix both, and the invoice is approved with the right job cost.

**UI actions:**

1. Click "Review" on AP-012.
2. Click "Bill at the PO price (request vendor credit)".
3. Leave "J-2404 (PO job)" selected and click "Assign job code".
4. Click "Approve and create local draft bill".

### 1:55-2:10 (15 s) - Live workflow

**Narration:** Clean invoices are approved in one pass, and each approval is still logged on its own.

**UI actions:**

1. Scroll up and click "Approve all ... invoices with no open exceptions".
2. Point at the updated summary cards.

### 2:10-2:20 (10 s) - Live workflow

**Narration:** Every action is in the audit trail, and Monday's report is ready as a preview. Nothing is sent.

**UI actions:**

1. Scroll to the audit trail, then to the Monday AP report preview and its "PREVIEW ONLY" label.

### 2:20-2:40 (20 s) - Audit CTA

**Narration:** If your AP team is matching invoices by hand, start with a fifteen-hundred-dollar audit. We review one workflow and your approvals and give you a fixed-scope proposal. Start the audit from our service page.

**UI actions:**

1. Open finance-ops.html.
2. Rest the cursor on "Start a USD 1,500 Audit".

**Cleanup callouts for the edit:**

- at 0:00: Lower-third label: "FICTIONAL invoices. Email, upload and scan channels are simulated; no OCR."
- at 0:45: Zoom to 150 percent on the three-way match table for AP-004.
- at 1:20: Highlight box around the disabled Approve button and the "Duplicates can never be approved" reason.
- at 2:10: Caption: "Preview only. Not sent. Time figures are illustrative assumptions."

## 60-second teaser (both demos)

### 0:00-0:08 (8 s) - Hook

**Narration:** Month-end and AP still eat days of manual checking. Here is what that looks like with automation and a person still in control.

**UI actions:**

1. Open finance-ops.html; show the headline.

### 0:08-0:28 (20 s) - Demo 1 highlight

**Narration:** A fictional P&L goes from raw export to reconciled variances, a clearly labelled draft commentary that a person validates, and a close pack ready for sign-off.

**UI actions:**

1. Cut to demo-reporting.html: click "Run all steps".
2. Show the "Reconciled" line, a validated commentary item and the close-pack status.

### 0:28-0:48 (20 s) - Demo 2 highlight

**Narration:** Forty fictional vendor invoices are matched against purchase orders and receiving. Price errors and job codes are fixed, and the duplicate is blocked, before anything is approved.

**UI actions:**

1. Cut to demo-ap.html: show AP-004 three-way table, then AP-014 with approval blocked.
2. Show a draft-bill preview labelled "NOT written to QuickBooks Online".

### 0:48-1:00 (12 s) - Audit CTA

**Narration:** Start with a fifteen-hundred-dollar audit of one workflow. Everything you saw used fictional data.

**UI actions:**

1. Cut to finance-ops.html; rest the cursor on "Start a USD 1,500 Audit".
