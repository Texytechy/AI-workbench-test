// Small DOM helpers shared by the demo pages. Builds elements with
// textContent and DOM nodes only (never HTML strings), so fixture text can never become markup.
(function (root) {
  'use strict';

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) { return; }
        if (k === 'text') { node.textContent = v; }
        else if (k === 'className') { node.className = v; }
        else if (k === 'onClick') { node.addEventListener('click', v); }
        else if (k === 'onChange') { node.addEventListener('change', v); }
        else if (v === true) { node.setAttribute(k, ''); }
        else { node.setAttribute(k, String(v)); }
      });
    }
    (children || []).forEach(function (c) {
      if (c === null || c === undefined || c === false) { return; }
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return node;
  }

  function clear(node) { while (node.firstChild) { node.removeChild(node.firstChild); } return node; }

  function table(caption, headers, rows, opts) {
    opts = opts || {};
    var numeric = opts.numeric || [];
    var thead = el('thead', null, [el('tr', null, headers.map(function (h, i) {
      return el('th', { scope: 'col', className: numeric.indexOf(i) >= 0 ? 'num' : null, text: h });
    }))]);
    var body = el('tbody', null, rows.map(function (r) {
      var cells = r.cells || r;
      return el('tr', { className: r.className || null }, cells.map(function (c, i) {
        if (c && c.nodeType) { return el('td', { className: numeric.indexOf(i) >= 0 ? 'num' : null }, [c]); }
        return el(i === 0 && opts.rowHeader ? 'th' : 'td', { scope: i === 0 && opts.rowHeader ? 'row' : null, className: numeric.indexOf(i) >= 0 ? 'num' : null, text: String(c) });
      }));
    }));
    var parts = [el('caption', { text: caption }), thead, body];
    if (opts.foot) {
      parts.push(el('tfoot', null, opts.foot.map(function (r) {
        return el('tr', null, r.map(function (c, i) {
          return el(i === 0 ? 'th' : 'td', { scope: i === 0 ? 'row' : null, className: numeric.indexOf(i) >= 0 ? 'num' : null, text: String(c) });
        }));
      })));
    }
    return el('div', { className: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': caption }, [el('table', null, parts)]);
  }

  // Local-only download of text generated in this tab (no network involved).
  function downloadText(filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain' });
    var url = URL.createObjectURL(blob);
    var a = el('a', { href: url, download: filename });
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 0);
  }

  root.TexyUi = { el: el, clear: clear, table: table, downloadText: downloadText };
})(typeof self !== 'undefined' ? self : this);
