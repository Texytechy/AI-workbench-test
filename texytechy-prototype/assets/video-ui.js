// Renders the demo video scripts (assets/video-scripts.js) on video.html.
// There is no video player: no video has been recorded.
(function () {
  'use strict';
  var V = window.TexyVideoScripts;
  var U = window.TexyUi;
  var el = U.el;
  function mmss(s) { return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

  function segmentList(segs) {
    return el('ol', { className: 'storyboard' }, segs.map(function (s) {
      return el('li', null, [
        el('h4', { text: mmss(s.start) + '-' + mmss(s.end) + ' (' + (s.end - s.start) + ' s): ' + s.part }),
        el('p', null, [el('strong', { text: 'Narration: ' }), s.narration]),
        el('p', null, [el('strong', { text: 'UI actions:' })]),
        el('ol', null, s.actions.map(function (a) { return el('li', { text: a }); }))
      ]);
    }));
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.getElementById('video-status').textContent = V.status;
    var plan = U.clear(document.getElementById('recording-plan'));
    plan.appendChild(el('ul', null, V.recordingPlan.map(function (p) { return el('li', { text: p }); })));
    var res = U.clear(document.getElementById('resources'));
    res.appendChild(U.table('Video production stages and missing resources', ['Stage', 'Available here', 'Evidence', 'Operator-provided resource needed'],
      V.resources.map(function (r) { return [r.stage, r.available ? 'Yes' : 'No', r.evidence, r.needed]; }), { rowHeader: true }));
    var box = U.clear(document.getElementById('scripts'));
    V.scripts.concat([V.teaser]).forEach(function (sc) {
      var total = sc.segments[sc.segments.length - 1].end;
      var parts = [el('h3', { id: 'script-' + sc.id, text: sc.title + ' (' + mmss(total) + ')' })];
      if (sc.page) { parts.push(el('p', null, ['Demo page: ', el('a', { href: sc.page, text: sc.page })])); }
      parts.push(segmentList(sc.segments));
      if (sc.cleanup) {
        parts.push(el('h4', { text: 'Cleanup callouts for the edit' }));
        parts.push(el('ul', null, sc.cleanup.map(function (c) { return el('li', { text: 'At ' + mmss(c.at) + ': ' + c.note }); })));
      }
      box.appendChild(el('section', { className: 'script', 'aria-labelledby': 'script-' + sc.id }, parts));
    });
  });
})();
