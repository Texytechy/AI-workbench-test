'use strict';
// Writes the video scripts as Markdown for the operator and founder.
// Usage (from texytechy-prototype/):  node tools/export-video-scripts.js > docs/video-scripts.md
// tests/video.test.js checks that the committed file equals this output.
const V = require('../assets/video-scripts.js');

function mmss(s) { return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

function segments(segs) {
  const out = [];
  for (const s of segs) {
    out.push(`### ${mmss(s.start)}-${mmss(s.end)} (${s.end - s.start} s) - ${s.part}`, '');
    out.push(`**Narration:** ${s.narration}`, '', '**UI actions:**', '');
    s.actions.forEach((a, i) => out.push(`${i + 1}. ${a}`));
    out.push('');
  }
  return out;
}

function render() {
  const out = [
    '<!-- GENERATED FILE: do not edit by hand. Source: assets/video-scripts.js. Run: node tools/export-video-scripts.js > docs/video-scripts.md -->',
    '# Demo video scripts and storyboards (roadmap section 5.2)',
    '',
    `**Status:** ${V.status}`,
    '',
    'All data shown is FICTIONAL (Example Services LLC). Nothing here may be uploaded or published without CEO approval.',
    '',
    '## Recording plan',
    ''
  ];
  V.recordingPlan.forEach((p) => out.push(`- ${p}`));
  out.push('', '## Missing resources (assessed in the build sandbox)', '', '| Stage | Available | Evidence | Operator-provided resource needed |', '|---|---|---|---|');
  V.resources.forEach((r) => out.push(`| ${r.stage} | ${r.available ? 'yes' : 'NO'} | ${r.evidence} | ${r.needed} |`));
  out.push('');
  for (const sc of V.scripts) {
    const total = sc.segments[sc.segments.length - 1].end;
    const live = sc.segments.filter((s) => s.part === 'Live workflow').reduce((t, s) => t + s.end - s.start, 0);
    out.push(`## ${sc.title}`, '', `Page: \`${sc.page}\`. Total ${mmss(total)} (live workflow ${live} s).`, '');
    out.push(...segments(sc.segments));
    out.push('**Cleanup callouts for the edit:**', '');
    sc.cleanup.forEach((c) => out.push(`- at ${mmss(c.at)}: ${c.note}`));
    out.push('');
  }
  out.push(`## ${V.teaser.title}`, '');
  out.push(...segments(V.teaser.segments));
  return out.join('\n');
}

if (require.main === module) { process.stdout.write(render()); }
module.exports = { render, mmss };
