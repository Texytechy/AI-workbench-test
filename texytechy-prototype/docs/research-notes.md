# LOCAL CEO REVIEW: research notes and assumptions (internal)

INTERNAL: NOT CUSTOMER COPY. These notes back the "LOCAL CEO REVIEW: research
notes and assumptions" section at the end of `finance-ops.html`
(`#ceo-review-research`). They are for the CEO's local review of PR #28 and must
be removed before any customer-facing use.

* Source of the findings: R&D report **TEX-804**, dated 26 Dec 2026, comment
  `f2e5d642-0658-4548-91bf-4e745ab2c2e8`, accepted by the R&D head from TEX-805.
  Relayed to Engineering in the TEX-806 brief. Engineering did no independent web
  research and did not open any of the sources below.
* All sources were retrieved by R&D on **26 Dec 2026**. The addresses are kept as
  inert code text in backticks, so GitHub does not turn them into links
  (`tests/research-notes.test.js` rejects bare URLs in this file). The site shows only the domain names as plain text (no links), so
  the prototype stays local-only (`tests/site.test.js` still forbids URLs in
  shipped files).
* These are attributed research estimates. None of them is a promise, a quote, a
  verified fact or an approved commercial term.

| # | Topic | What R&D reports | Source as reported (plain text) | Status and caveat |
|---|---|---|---|---|
| 1 | Stripe ACH fees | 0.8 percent per transaction, capped at USD 5 per transaction | `https://paycove.io` (secondary source, not Stripe) | Must be checked against Stripe's official current pricing before any use. No checkout link or payment action exists or is planned in this prototype. |
| 2 | Competitor OCR pricing | Entry tiers USD 12-32/month; multi-user tiers USD 50-150+/month | `https://g2.com` | Indicative, vendor- and plan-dependent. Not universal competitor pricing and not verified primary-source quotes. |
| 3 | Senior .NET/AWS contractor benchmark | Latest estimate USD 5,700-10,000+/month, against a roadmap budget of USD 4,500-5,500/month described as mid-level/part-time | `https://lemon.io` | **Discrepancy kept on purpose:** earlier R&D reports TEX-796 and TEX-799 estimated USD 9,500-16,000+/month from the same domain. The latest figure is attributed to R&D and is pending a dated quote for a specific role and hours. It is not a settled fact. |
| 4 | Solo delivery capacity | Plan for 3-5 retainers alongside builds, rather than 10 | `https://clearlyrated.ai` | Unvalidated planning recommendation that depends on workload; not an established hard capacity ceiling. CEO approval of the financial-model adjustment is pending. |
| 5 | Offer ladder | Audit USD 1,500-2,500; Build USD 6,000-15,000; Retainer USD 1,250-2,500/month judged plausible | `https://binaryflow.co` | Plausibility opinion from one source. Prices stay labelled PROPOSED: not market-validated and not approved commercial terms. |

## How the site was qualified (TEX-806)

* `finance-ops.html`: new internal section `#ceo-review-research`, the last
  section inside `<main>` (after the booking placeholder and the About
  section), marked "INTERNAL: NOT CUSTOMER COPY", with the five
  findings, their sources, caveats and effect. The pricing section has a new
  note (`#pricing-status`) saying the prices are proposed, not market-validated
  and not approved, with a link to that section. The site uses the word
  "reasonable" for item 5 because the static tests reserve the word "plausible"
  as the name of an analytics service.
* `demo-ap.html`: the "In a real build" extraction cell now says that no OCR
  provider or cost has been selected and that R&D pricing notes are indicative.
* `assets/video-scripts.js` (and the generated `docs/video-scripts.md`): the
  recording plan says the USD 1,500 audit price in the narration is proposed
  and must be confirmed with the CEO before recording. The narration itself is
  unchanged.
* The fictional demo figures (Demo 1 variances, Demo 2 invoices, illustrative
  Monday report time figures) were deliberately **not** changed to match these
  estimates.
* Before this change the site had no statement on ACH fees, competitor OCR
  pricing, contractor cost or capacity, so there was no older figure to
  contradict; the findings are now visible as notes, not as customer claims.

## Cost

The R&D report states zero spend. Actual provider charges for the research are
unknown and are not verified here. This change used no paid service.

## Decisions pending for the CEO

1. Approve or change the proposed offer ladder (including the USD 1,500 audit
   price used in the CTA and the video narration).
2. Approve or reject the financial-model capacity adjustment (3-5 retainers).
3. Whether to obtain a dated, role- and hours-specific contractor quote, and
   official current payment-fee pricing, before any use of items 1 and 3.
