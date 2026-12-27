// Timed scripts and storyboards for the two hero demo videos and a 60-second
// teaser (roadmap section 5.2). This file is the single source: video.html
// renders it and tools/export-video-scripts.js writes docs/video-scripts.md.
// No video has been recorded. Times are in seconds from the start of the video.
(function (root) {
  'use strict';

  var DATA = {
    status: 'NOT RECORDED. Scripts and storyboards only. No browser, screen recorder, microphone or video encoder is available in the build sandbox (see "Missing resources").',
    recordingPlan: [
      'Capture at 1920x1080 (1080p), 30 frames per second, browser in full-screen mode (F11) so the address bar and its local file path are not shown.',
      'Clean desktop: close other apps and tabs, hide the bookmarks bar, turn off notifications, use a neutral browser profile with no extensions or account avatar visible.',
      'Large cursor (operating system accessibility setting, size about 2x) and browser zoom 125 percent so table text is readable on a phone.',
      'Natural founder voice, recorded in a quiet room; one take per segment is fine. No music is needed.',
      'Never show API keys, internal URLs, email, chat or file explorer windows. All data on screen is FICTIONAL (Example Services LLC).',
      'The USD 1,500 audit price in the narration is a PROPOSED price, not market-validated and not approved commercial terms. Confirm it with the CEO before recording (see the LOCAL CEO REVIEW research notes on finance-ops.html).',
      'Click "Reset demo" before every take. Keep the final files local; do not upload them to YouTube, Loom or any other service without CEO approval.'
    ],
    resources: [
      { stage: 'Screen capture and browser', available: false,
        evidence: 'No Chromium, Chrome, Edge or Firefox on PATH; TEXY_CHROMIUM_PATH not set (browser checks exit 3 UNAVAILABLE); no display server (DISPLAY and WAYLAND_DISPLAY unset).',
        needed: 'An operator machine with an installed desktop browser at 1920x1080 and an approved screen recorder (for example the operating system built-in recorder), with a large-cursor setting.' },
      { stage: 'Voice recording', available: false,
        evidence: 'No audio device (/dev/snd absent) and no recording tool (arecord, parecord, pw-record, sox absent).',
        needed: 'The founder (or an operator-approved narrator) recording the narration below with a microphone, either live during capture or as a separate voice track.' },
      { stage: 'Editing and encoding', available: false,
        evidence: 'No ffmpeg, ffprobe, OBS or other editor/encoder on PATH; earlier npm ffmpeg substitutes were removed on review and must not be used.',
        needed: 'An operator-approved local video editor or encoder that can trim, add the cleanup callouts and export 1080p MP4 (H.264, AAC) without uploading.' }
    ],
    scripts: [
      {
        id: 'demo-1',
        title: 'Demo 1: Automated month-end management reporting',
        page: 'demo-reporting.html',
        segments: [
          { part: 'Problem', start: 0, end: 20, narration: 'Month-end at a services firm still means exporting the P&L, pasting it next to the budget, working out every variance by hand and writing commentary late at night. Each copy and paste is another chance for an error.',
            actions: ['Open demo-reporting.html in full screen, scrolled to the top.', 'Rest the cursor on the FICTIONAL banner for Example Services LLC.'] },
          { part: 'What you will see', start: 20, end: 30, narration: 'In the next two minutes a fictional company goes from raw export to a reviewed close pack, and a person validates every line of draft commentary.',
            actions: ['Scroll slowly over the "What is real and what is simulated" table.'] },
          { part: 'Live workflow', start: 30, end: 45, narration: 'Step one: ingest. The workbook export has dollar signs, commas and a bracketed credit for bank fees. All eighteen rows are read into exact cents.',
            actions: ['Click "Run next step".', 'Point at the Bank fees row showing -$35.00 in the parsed rows table.'] },
          { part: 'Live workflow', start: 45, end: 55, narration: 'Normalize maps the general ledger onto management-report lines; software and cloud hosting roll up into one line.',
            actions: ['Click "Run next step".', 'Point at "Software & hosting" with GL accounts 6200 + 6210.'] },
          { part: 'Live workflow', start: 55, end: 80, narration: 'Variances are calculated, not typed. Revenue above budget is favorable, costs above budget are not. Training has no budget, so there is no percentage and it is flagged for commentary. Net operating income lands nine dollars over budget, and the check confirms the rows, lines and subtotals reconcile.',
            actions: ['Click "Run next step".', 'Point at Training workshops (n/a, no budget), Marketing (favorable) and Subcontractors (unfavorable).', 'Point at the green "Reconciled" line under the table.'] },
          { part: 'Live workflow', start: 80, end: 105, narration: 'Next, the draft commentary. In this demo it is a fixed template, clearly labelled as a simulated AI draft. It does not know why subcontractors ran over, so the controller validates each item and adds the reason.',
            actions: ['Click "Run next step".', 'Point at the SIMULATED AI DRAFT label.', 'Click "Validate as reviewer (simulated)" on the Summary and the Subcontractors items.'] },
          { part: 'Live workflow', start: 105, end: 120, narration: 'The dashboard stands in for the planned Power BI report: headline numbers and the largest variances at a glance.',
            actions: ['Click "Run next step".', 'Move the cursor across the four KPI cards and the variance bars.'] },
          { part: 'Live workflow', start: 120, end: 135, narration: 'The close pack stays marked as a draft until every item is validated. Once it is, it is ready for sign-off and exports as a clean file.',
            actions: ['Click "Run next step".', 'Point at the DRAFT status line, then click "Validate as reviewer (simulated)" on the remaining items.', 'Show the status change to READY FOR CONTROLLER SIGN-OFF, then click "Export close pack CSV (local file)".'] },
          { part: 'Audit CTA', start: 135, end: 155, narration: 'If your close still looks like the before picture, start with a fifteen-hundred-dollar audit. We map one workflow, your data and your approvals, and you get a fixed-scope build proposal. Start the audit from our service page.',
            actions: ['Open finance-ops.html.', 'Rest the cursor on "Start a USD 1,500 Audit" without clicking anything external (the button only scrolls to the local booking placeholder).'] }
        ],
        cleanup: [
          { at: 0, note: 'Lower-third label: "FICTIONAL company and data: Example Services LLC".' },
          { at: 80, note: 'Zoom to 150 percent on the SIMULATED AI DRAFT label and add the caption "Template text, not a live model. A person validates every item."' },
          { at: 105, note: 'Caption: "Local mock of the planned Power BI output, not Power BI."' },
          { at: 120, note: 'Trim any pause while validating the remaining items; keep the status change visible.' }
        ]
      },
      {
        id: 'demo-2',
        title: 'Demo 2: AP and 3-way job-costing exception queue',
        page: 'demo-ap.html',
        segments: [
          { part: 'Problem', start: 0, end: 20, narration: 'A job-heavy business gets dozens of multi-line vendor invoices a week, by email, upload and paper. Each one has to be checked against the purchase order and what actually arrived, coded to the right job, and the duplicate caught before it is paid twice.',
            actions: ['Open demo-ap.html in full screen, scrolled to the top.', 'Rest the cursor on the FICTIONAL banner.'] },
          { part: 'What you will see', start: 20, end: 30, narration: 'You will see forty fictional invoices checked automatically, a reviewer fixing the exceptions, and nothing approved until it is clean.',
            actions: ['Scroll over the "What three-way matching compares" panel.'] },
          { part: 'Live workflow', start: 30, end: 45, narration: 'These forty invoices arrived through simulated email, upload and scanned channels. Twenty-two carry deliberate problems: price differences, short deliveries, job-code errors and duplicates.',
            actions: ['Scroll over the summary cards.', 'Point at the "Received via" and "Open exceptions" columns of the queue.'] },
          { part: 'Live workflow', start: 45, end: 65, narration: 'AP-004: the scissor lift is billed at thirty-nine cents a day more than the PO. The three-way table puts the invoice, the PO and receiving side by side. Bill at the PO price and request a credit.',
            actions: ['Click "Review" on AP-004.', 'Point at the invoice and PO unit price columns.', 'Click "Bill at the PO price (request vendor credit)".'] },
          { part: 'Live workflow', start: 65, end: 80, narration: 'AP-009 has a line with no job code. The PO job is suggested; the reviewer confirms it, and only then can the invoice be approved.',
            actions: ['Click "Review" on AP-009.', 'Leave "J-2401 (PO job)" selected and click "Assign job code".', 'Click "Approve and create local draft bill" and point at "NOT written to QuickBooks Online".'] },
          { part: 'Live workflow', start: 80, end: 95, narration: 'AP-014 looks new, but it is AP-002 again with the invoice number typed differently. Approval is blocked; duplicates can only be rejected.',
            actions: ['Click "Review" on AP-014.', 'Point at the disabled Approve button and the "Approval blocked" text.', 'Click "Reject as duplicate".'] },
          { part: 'Live workflow', start: 95, end: 115, narration: 'AP-012 has two problems at once: a price above the PO and a job code with a letter O instead of a zero. Fix both, and the invoice is approved with the right job cost.',
            actions: ['Click "Review" on AP-012.', 'Click "Bill at the PO price (request vendor credit)".', 'Leave "J-2404 (PO job)" selected and click "Assign job code".', 'Click "Approve and create local draft bill".'] },
          { part: 'Live workflow', start: 115, end: 130, narration: 'Clean invoices are approved in one pass, and each approval is still logged on its own.',
            actions: ['Scroll up and click "Approve all ... invoices with no open exceptions".', 'Point at the updated summary cards.'] },
          { part: 'Live workflow', start: 130, end: 140, narration: 'Every action is in the audit trail, and Monday\'s report is ready as a preview. Nothing is sent.',
            actions: ['Scroll to the audit trail, then to the Monday AP report preview and its "PREVIEW ONLY" label.'] },
          { part: 'Audit CTA', start: 140, end: 160, narration: 'If your AP team is matching invoices by hand, start with a fifteen-hundred-dollar audit. We review one workflow and your approvals and give you a fixed-scope proposal. Start the audit from our service page.',
            actions: ['Open finance-ops.html.', 'Rest the cursor on "Start a USD 1,500 Audit".'] }
        ],
        cleanup: [
          { at: 0, note: 'Lower-third label: "FICTIONAL invoices. Email, upload and scan channels are simulated; no OCR."' },
          { at: 45, note: 'Zoom to 150 percent on the three-way match table for AP-004.' },
          { at: 80, note: 'Highlight box around the disabled Approve button and the "Duplicates can never be approved" reason.' },
          { at: 130, note: 'Caption: "Preview only. Not sent. Time figures are illustrative assumptions."' }
        ]
      }
    ],
    teaser: {
      id: 'teaser',
      title: '60-second teaser (both demos)',
      segments: [
        { part: 'Hook', start: 0, end: 8, narration: 'Month-end and AP still eat days of manual checking. Here is what that looks like with automation and a person still in control.',
          actions: ['Open finance-ops.html; show the headline.'] },
        { part: 'Demo 1 highlight', start: 8, end: 28, narration: 'A fictional P&L goes from raw export to reconciled variances, a clearly labelled draft commentary that a person validates, and a close pack ready for sign-off.',
          actions: ['Cut to demo-reporting.html: click "Run all steps".', 'Show the "Reconciled" line, a validated commentary item and the close-pack status.'] },
        { part: 'Demo 2 highlight', start: 28, end: 48, narration: 'Forty fictional vendor invoices are matched against purchase orders and receiving. Price errors and job codes are fixed, and the duplicate is blocked, before anything is approved.',
          actions: ['Cut to demo-ap.html: show AP-004 three-way table, then AP-014 with approval blocked.', 'Show a draft-bill preview labelled "NOT written to QuickBooks Online".'] },
        { part: 'Audit CTA', start: 48, end: 60, narration: 'Start with a fifteen-hundred-dollar audit of one workflow. Everything you saw used fictional data.',
          actions: ['Cut to finance-ops.html; rest the cursor on "Start a USD 1,500 Audit".'] }
      ]
    }
  };

  if (typeof module !== 'undefined' && module.exports) { module.exports = DATA; }
  else { root.TexyVideoScripts = DATA; }
})(typeof self !== 'undefined' ? self : this);
