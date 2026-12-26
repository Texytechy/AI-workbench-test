'use strict';
// TEX-806: the R&D findings from TEX-804 must be visible on the site, with
// provenance and caveats, separated from customer copy, and must not turn into
// promises, links or changed demo arithmetic.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&ndash;/g, '–').replace(/\s+/g, ' ');

const page = read('finance-ops.html');
const start = page.indexOf('<section class="block internal-notes"');
const end = page.indexOf('</section>', start);
const sec = page.slice(start, end);
const st = text(sec);
const row = (id) => {
  const i = sec.indexOf(`<tr id="${id}">`);
  assert.ok(i > 0, id + ' row exists');
  return text(sec.slice(i, sec.indexOf('</tr>', i)));
};

test('research section exists, is labelled internal and sits after all customer copy sections', () => {
  assert.ok(start > 0, 'internal-notes section exists');
  assert.match(sec, /id="ceo-review-research"/);
  assert.match(st, /INTERNAL: NOT CUSTOMER COPY\./);
  assert.match(st, /LOCAL CEO REVIEW: research notes and assumptions/);
  for (const id of ['proof', 'workflows', 'pricing', 'security', 'start-audit', 'company-title']) {
    assert.ok(page.indexOf(`id="${id}"`) > 0, id + ' exists');
    assert.ok(page.indexOf(`id="${id}"`) < start, id + ' comes before the internal notes');
  }
  assert.match(st, /TEX-804 dated 26 Dec 2026/);
  assert.match(st, /f2e5d642-0658-4548-91bf-4e745ab2c2e8/);
  assert.match(st, /retrieved by R&D on 26 Dec 2026/);
  assert.match(st, /not promises, quotes or verified facts/);
});

test('the internal research section is the last section in main: no customer copy follows it', () => {
  const mainStart = page.indexOf('<main');
  const mainEnd = page.indexOf('</main>');
  assert.ok(mainStart > 0 && mainEnd > mainStart, 'page has one main element');
  assert.equal(page.indexOf('<main', mainStart + 1), -1, 'only one main element');
  assert.ok(start > mainStart && end < mainEnd, 'research section sits inside main');
  const main = page.slice(mainStart, mainEnd);
  const sections = [...main.matchAll(/<section\b[^>]*>/g)].map((m) => m[0]);
  assert.ok(sections.length >= 7, 'service page sections found');
  assert.match(sections[sections.length - 1], /id="ceo-review-research"/, 'last section in main is the internal research section');
  assert.equal(sections.filter((t) => /internal-notes/.test(t)).length, 1, 'exactly one internal-notes section');
  // Nothing but whitespace between the end of the research section and </main>.
  const after = page.slice(end + '</section>'.length, mainEnd);
  assert.equal(after.trim(), '', 'no content follows the internal research section inside main');
});

test('each finding has its figure, its source as plain text and its caveat', () => {
  const ach = row('research-ach');
  assert.match(ach, /0\.8 percent per transaction, capped at USD 5 per transaction/);
  assert.match(ach, /paycove\.io \(secondary source, not Stripe\)/);
  assert.match(ach, /official current pricing before any use/);
  assert.match(ach, /no checkout, payment link or payment action/);

  const ocr = row('research-ocr');
  assert.match(ocr, /USD 12–32 per month/);
  assert.match(ocr, /USD 50–150\+ per month/);
  assert.match(ocr, /g2\.com/);
  assert.match(ocr, /Not universal competitor pricing and not verified primary-source quotes/);

  const c = row('research-contractor');
  assert.match(c, /USD 5,700–10,000\+ per month/);
  assert.match(c, /USD 4,500–5,500 per month, described as mid-level or part-time/);
  assert.match(c, /lemon\.io/);
  assert.match(c, /TEX-796 and TEX-799\) estimated USD 9,500–16,000\+ per month from the same domain/);
  assert.match(c, /pending a dated quote for a specific role and hours; it is not a settled fact/);

  const cap = row('research-capacity');
  assert.match(cap, /3–5 retainers alongside builds, rather than 10/);
  assert.match(cap, /clearlyrated\.ai/);
  assert.match(cap, /Unvalidated planning recommendation/);
  assert.match(cap, /not an established hard capacity ceiling/);
  assert.match(cap, /CEO approval of the financial-model adjustment is pending/);

  const lad = row('research-ladder');
  assert.match(lad, /Audit USD 1,500–2,500; Build USD 6,000–15,000; Retainer USD 1,250–2,500 per month/);
  assert.match(lad, /binaryflow\.co/);
  assert.match(lad, /not market-validated and not approved commercial terms/);
});

test('sources are inert text: no links or schemes in the section', () => {
  assert.doesNotMatch(sec, /https?:|\/\/[a-z]/i);
  const links = [...sec.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(links, [], 'no links inside the research section');
});

test('no unsupported cost claim; demo arithmetic declared unchanged', () => {
  assert.match(st, /actual provider charges for the research are unknown and are not verified here/);
  assert.doesNotMatch(st, /\b(cost|spend|charge)\w* (was|is) (zero|USD 0|\$0)/i);
  assert.match(st, /deliberately not changed to match these commercial estimates/);
});

test('older customer copy is qualified consistently', () => {
  const t = text(page);
  assert.match(t, /Proposed pricing only: these figures are not market-validated and are not approved commercial terms\./);
  assert.ok(page.includes('href="#ceo-review-research"'), 'pricing note links to the notes');
  assert.match(text(read('demo-ap.html')), /No provider or cost has been selected; R&D pricing notes are indicative only/);
  const V = require('../assets/video-scripts.js');
  assert.ok(V.recordingPlan.some((p) => /USD 1,500 audit price in the narration is a PROPOSED price, not market-validated and not approved commercial terms/.test(p)));
});

const SOURCES = ['https://paycove.io', 'https://g2.com', 'https://lemon.io', 'https://clearlyrated.ai', 'https://binaryflow.co'];

// Returns the URL-like strings that are NOT inside a Markdown inline code span
// (single backticks) or a fenced code block, i.e. the ones GitHub would auto-link.
function bareUrls(md) {
  const withoutFences = md.replace(/^```[\s\S]*?^```/gm, ' ');
  const withoutCode = withoutFences.replace(/`[^`\n]*`/g, ' ');
  return withoutCode.match(/(https?:\/\/|www\.)[^\s)>\]|]*/gi) || [];
}

test('bareUrls detects auto-linkable addresses and ignores code spans', () => {
  assert.deepEqual(bareUrls('see https://example.test and www.example.test'), ['https://example.test', 'www.example.test']);
  assert.deepEqual(bareUrls('| https://example.test (note) |'), ['https://example.test']);
  assert.deepEqual(bareUrls('see `https://example.test` only'), []);
  assert.deepEqual(bareUrls('```\nhttps://example.test\n```\n'), []);
});

test('docs/research-notes.md: every source address is inert code text, none is bare', () => {
  const md = read('docs/research-notes.md');
  assert.deepEqual(bareUrls(md), [], 'no bare (auto-linkable) URLs in docs/research-notes.md');
  assert.doesNotMatch(md, /\[[^\]]*\]\([^)]*\)|<https?:/i, 'no Markdown or angle-bracket links');
  for (const u of SOURCES) {
    assert.ok(md.includes('`' + u + '`'), u + ' kept as provenance inside backticks');
  }
});

test('docs/research-notes.md keeps full sources, the contractor discrepancy and pending decisions', () => {
  const md = read('docs/research-notes.md');
  for (const u of SOURCES) {
    assert.ok(md.includes(u), u);
  }
  assert.match(md, /TEX-796 and TEX-799 estimated USD 9,500-16,000\+\/month from the same domain/);
  assert.match(md, /Actual provider charges for the research are\s+unknown/);
  assert.match(md, /Decisions pending for the CEO/);
});
