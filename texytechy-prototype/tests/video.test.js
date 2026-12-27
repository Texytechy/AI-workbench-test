'use strict';
// Video scripts (roadmap 5.2): timing structure, UI actions that exist, and honest status.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const V = require('../assets/video-scripts.js');
const EXPORT = require('../tools/export-video-scripts.js');
const FX = require('../assets/ap-fixtures.js');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const dur = (segs, part) => segs.filter((s) => s.part === part).reduce((t, s) => t + s.end - s.start, 0);

test('each hero script: Problem 20 s, What you will see 10 s, Live 90-120 s, Audit CTA 20 s, contiguous', () => {
  assert.deepEqual(V.scripts.map((s) => s.page), ['demo-reporting.html', 'demo-ap.html']);
  for (const sc of V.scripts) {
    const segs = sc.segments;
    assert.equal(segs[0].start, 0, sc.id);
    segs.slice(1).forEach((s, i) => assert.equal(s.start, segs[i].end, sc.id + ' gap/overlap at ' + s.start));
    assert.equal(dur(segs, 'Problem'), 20, sc.id);
    assert.equal(dur(segs, 'What you will see'), 10, sc.id);
    const live = dur(segs, 'Live workflow');
    assert.ok(live >= 90 && live <= 120, sc.id + ' live ' + live);
    assert.equal(dur(segs, 'Audit CTA'), 20, sc.id);
    assert.deepEqual([...new Set(segs.map((s) => s.part))], ['Problem', 'What you will see', 'Live workflow', 'Audit CTA'], sc.id + ' order');
    assert.ok(sc.cleanup.length >= 2 && sc.cleanup.length <= 4, sc.id + ' cleanup callouts');
    for (const s of segs) { assert.ok(s.narration.length > 40 && s.actions.length >= 1, sc.id + ' ' + s.start); }
  }
});

test('teaser is exactly 60 seconds and contiguous', () => {
  const segs = V.teaser.segments;
  assert.equal(segs[0].start, 0);
  segs.slice(1).forEach((s, i) => assert.equal(s.start, segs[i].end));
  assert.equal(segs[segs.length - 1].end, 60);
});

test('every quoted button or link label in the UI actions exists in the pages or their scripts', () => {
  const corpus = ['finance-ops.html', 'demo-reporting.html', 'demo-ap.html', 'assets/reporting-ui.js', 'assets/ap-ui.js', 'assets/ap.js', 'assets/reporting.js', 'assets/reporting-data.js'].map(read).join('\n').replace(/&amp;/g, '&');
  const all = V.scripts.concat([V.teaser]).flatMap((s) => s.segments.flatMap((x) => x.actions));
  let n = 0;
  for (const a of all) {
    for (const m of a.matchAll(/"([^"]+)"/g)) {
      let label = m[1].replace('Approve all ... invoices with no open exceptions', 'invoices with no open exceptions');
      const job = label.match(/^(J-\d{4}) \(PO job\)$/);
      if (job) {
        // The job select marks the PO line's job with " (PO job)"; check that suffix exists and the job is real and active.
        assert.ok(corpus.includes(" (PO job)"), 'PO job marker');
        assert.ok(FX.jobs.some((j) => j.code === job[1] && j.status === 'active'), 'active job ' + job[1]);
        n++;
        continue;
      }
      assert.ok(corpus.includes(label), 'label not found in UI: ' + m[1]);
      n++;
    }
  }
  assert.ok(n >= 15, 'enough concrete UI actions checked: ' + n);
});

test('status is honest: not recorded, three stages unavailable with an exact operator resource each', () => {
  assert.match(V.status, /^NOT RECORDED/);
  assert.deepEqual(V.resources.map((r) => r.stage), ['Screen capture and browser', 'Voice recording', 'Editing and encoding']);
  for (const r of V.resources) { assert.equal(r.available, false); assert.ok(r.needed.length > 40 && r.evidence.length > 20); }
  const plan = V.recordingPlan.join(' ');
  for (const w of ['1920x1080', 'Large cursor', 'Clean desktop', 'founder voice', 'No music', 'API keys']) { assert.ok(plan.includes(w), w); }
  assert.doesNotMatch(JSON.stringify(V), /https?:\/\/|youtube\.com|loom\.com/i);
});

test('docs/video-scripts.md equals the exporter output', () => {
  assert.equal(read('docs/video-scripts.md'), EXPORT.render());
});

test('video page has no player or media and explains that nothing was recorded', () => {
  const html = read('video.html');
  assert.doesNotMatch(html, /<(video|audio|iframe|embed|object)\b/i);
  assert.match(html, /NO VIDEO AVAILABLE\./);
  assert.match(html, /There is no video player here and nothing plays\./);
});
