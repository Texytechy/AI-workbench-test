'use strict';
// TEX-823 (+ TEX-833 revised concept A2, TEX-842 A1 refinements A3 and A4, TEX-847 A3 selected by the CEO): static checks for the logo/icon SVG files in brand/ and the
// preview page logo-preview.html. Built-in modules only. These checks read
// the files as text; they do not render anything (see the PR for the
// separate raster/browser evidence and its limits).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const PREVIEW = 'logo-preview.html';
const SVG_NS = 'http://www.w3.org/2000/svg';
const ICONS = {
  A: 'brand/texytechy-icon.svg', A2: 'brand/texytechy-icon-a2.svg', A3: 'brand/texytechy-icon-a3.svg',
  A4: 'brand/texytechy-icon-a4.svg', B: 'brand/texytechy-icon-b.svg'
};
const LOGOS = {
  A: { light: 'brand/texytechy-logo.svg', dark: 'brand/texytechy-logo-dark.svg' },
  A2: { light: 'brand/texytechy-logo-a2.svg', dark: 'brand/texytechy-logo-a2-dark.svg' },
  A3: { light: 'brand/texytechy-logo-a3.svg', dark: 'brand/texytechy-logo-a3-dark.svg' },
  A4: { light: 'brand/texytechy-logo-a4.svg', dark: 'brand/texytechy-logo-a4-dark.svg' },
  B: { light: 'brand/texytechy-logo-b.svg', dark: 'brand/texytechy-logo-b-dark.svg' }
};
const SVGS = fs.readdirSync(path.join(ROOT, 'brand')).filter((f) => f.endsWith('.svg')).map((f) => 'brand/' + f).sort();
const ALLOWED_ELEMENTS = new Set(['svg', 'title', 'desc', 'g', 'rect', 'path', 'circle', 'text', 'tspan']);
const PALETTE = { ink: '#14213d', brand: '#0b5cad', amber: '#ffbf47', white: '#ffffff', sky: '#8cc0ff' };
const DARK_BG = '#14213d';
const LIGHT_BG = '#ffffff';
const WIDE_FONT_EM = 5.6;
// Wordmark placement per variant: A1, A2, A3 and B share the TEX-823 wordmark; A4 (TEX-842) enlarges it.
const A1_WORDMARK = { x: '80', y: '43', 'font-size': '30', 'font-weight': '700', textLength: '160' };
const WORDMARK = { A: A1_WORDMARK, A2: A1_WORDMARK, A3: A1_WORDMARK, B: A1_WORDMARK, A4: { x: '76', y: '43', 'font-size': '32', 'font-weight': '700', textLength: '172' } };

// ---------- A small, strict XML well-formedness parser ----------
// Supports what these hand-written files use: elements, double-quoted
// attributes, text, comments and the five predefined entities. Anything
// else (DOCTYPE, CDATA, processing instructions, unquoted attributes,
// stray '<' or '&') is rejected, which is stricter than XML requires.
function parseXml(src) {
  const root = { name: '#document', attrs: {}, children: [] };
  const stack = [root];
  let i = 0;
  const textCheck = (t, where) => {
    if (/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(t)) { throw new Error('bare & in ' + where); }
    if (t.includes('>') && where === 'attribute') { throw new Error('> in attribute'); }
  };
  while (i < src.length) {
    if (src.startsWith('<!--', i)) {
      const end = src.indexOf('-->', i + 4);
      if (end < 0) { throw new Error('unclosed comment'); }
      if (src.slice(i + 4, end).includes('--')) { throw new Error('-- inside comment'); }
      i = end + 3;
      continue;
    }
    if (src[i] === '<') {
      const close = /^<\/([A-Za-z_][\w.:-]*)\s*>/.exec(src.slice(i));
      if (close) {
        const top = stack.pop();
        if (!top || top.name !== close[1]) { throw new Error(`mismatched </${close[1]}> (open: ${top && top.name})`); }
        i += close[0].length;
        continue;
      }
      const open = /^<([A-Za-z_][\w.:-]*)((?:\s+[A-Za-z_][\w.:-]*\s*=\s*"[^"<]*")*)\s*(\/?)>/.exec(src.slice(i));
      if (!open) { throw new Error('malformed markup at offset ' + i + ': ' + src.slice(i, i + 30)); }
      const attrs = {};
      for (const m of open[2].matchAll(/([A-Za-z_][\w.:-]*)\s*=\s*"([^"]*)"/g)) {
        if (Object.prototype.hasOwnProperty.call(attrs, m[1])) { throw new Error('duplicate attribute ' + m[1]); }
        textCheck(m[2], 'attribute');
        attrs[m[1]] = m[2];
      }
      const el = { name: open[1], attrs, children: [], text: '' };
      stack[stack.length - 1].children.push(el);
      if (!open[3]) { stack.push(el); }
      i += open[0].length;
      continue;
    }
    const next = src.indexOf('<', i);
    const t = src.slice(i, next < 0 ? src.length : next);
    textCheck(t, 'text');
    if (t.trim()) {
      if (stack.length === 1) { throw new Error('text outside the root element'); }
      stack[stack.length - 1].text += t;
    }
    i = next < 0 ? src.length : next;
  }
  if (stack.length !== 1) { throw new Error('unclosed <' + stack[stack.length - 1].name + '>'); }
  if (root.children.length !== 1) { throw new Error('expected exactly one root element, found ' + root.children.length); }
  return root.children[0];
}

const walk = (el, fn) => { fn(el); el.children.forEach((c) => walk(c, fn)); };
const all = (el) => { const out = []; walk(el, (e) => out.push(e)); return out; };
const shapes = (el) => all(el).filter((e) => e.name === 'rect').map((e) => JSON.stringify(e.attrs));

// ---------- Colour maths (WCAG 2.x relative luminance) ----------
function luminance(hex) {
  const v = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('the parser rejects broken markup (so the validity checks can fail)', () => {
  assert.throws(() => parseXml('<svg><rect></svg>'), /mismatched/);
  assert.throws(() => parseXml('<svg><rect/>'), /unclosed/);
  assert.throws(() => parseXml('<svg a=1/>'), /malformed/);
  assert.throws(() => parseXml('<svg a="1" a="2"/>'), /duplicate/);
  assert.throws(() => parseXml('<svg>R & D</svg>'), /bare &/);
  assert.throws(() => parseXml('<svg/><svg/>'), /exactly one root/);
  assert.equal(parseXml('<svg><title>R &amp; D</title></svg>').children[0].text, 'R &amp; D');
  assert.equal(contrast('#000000', '#ffffff').toFixed(1), '21.0');
});

test('brand/ holds exactly the fifteen expected SVG files', () => {
  assert.equal(SVGS.length, 15);
  assert.deepEqual(SVGS, [...Object.values(ICONS), ...Object.values(LOGOS).flatMap((l) => [l.light, l.dark])].sort());
});

test('every SVG is well-formed, self-contained and uses only basic shapes', () => {
  for (const f of SVGS) {
    const src = read(f);
    const svg = parseXml(src);
    assert.equal(svg.name, 'svg', f);
    assert.equal(svg.attrs.xmlns, SVG_NS, f + ' namespace');
    assert.match(svg.attrs.viewBox || '', /^0 0 \d+ \d+$/, f + ' viewBox');
    assert.equal(svg.attrs.role, 'img', f + ' role');
    const title = svg.children.find((c) => c.name === 'title');
    assert.ok(title && /Texytechy/.test(title.text), f + ' has a <title> naming Texytechy');
    assert.equal(typeof title.attrs.id, 'string', f + ' <title> has an id');
    assert.match(title.attrs.id, /^[A-Za-z_][\w.-]*$/, f + ' <title> id is a non-empty name');
    assert.equal(svg.attrs['aria-labelledby'], title.attrs.id, f + ' aria-labelledby points at the <title> id');
    for (const el of all(svg)) {
      assert.ok(ALLOWED_ELEMENTS.has(el.name), `${f}: element <${el.name}> not allowed`);
      for (const [k, v] of Object.entries(el.attrs)) {
        assert.doesNotMatch(k, /^(on|href$|xlink:|style$|class$)/i, `${f}: attribute ${k}`);
        assert.doesNotMatch(v, /url\(|javascript:|data:/i, `${f}: ${k}="${v}"`);
      }
    }
    // The namespace is the only URL-like text in the file; nothing is fetched.
    assert.deepEqual([...src.matchAll(/[a-z]+:\/\/[^"\s]*/gi)].map((m) => m[0]), [SVG_NS], f + ' URLs');
    assert.doesNotMatch(src, /@import|@font-face|<image|<use|<script|<foreignObject|<style/i, f);
  }
});

test('every fill is from the website palette', () => {
  const css = read('assets/styles.css');
  for (const [name, hex] of Object.entries({ ink: PALETTE.ink, brand: PALETTE.brand, focus: PALETTE.amber })) {
    assert.ok(css.includes(`--${name}: ${hex};`), `styles.css still defines --${name}: ${hex}`);
  }
  const allowed = new Set(Object.values(PALETTE));
  for (const f of SVGS) {
    for (const el of all(parseXml(read(f)))) {
      if (el.attrs.fill !== undefined) { assert.ok(allowed.has(el.attrs.fill), `${f}: fill ${el.attrs.fill}`); }
      assert.equal(el.attrs.stroke, undefined, `${f}: no strokes (they blur at 16 px)`);
    }
  }
});

test('icons: 32-unit square, no text, every edge on whole pixels at 16 px and 32 px, mark centred', () => {
  for (const f of Object.values(ICONS)) {
    const svg = parseXml(read(f));
    assert.equal(svg.attrs.viewBox, '0 0 32 32', f);
    assert.equal(svg.attrs.width, '32', f);
    assert.equal(svg.attrs.height, '32', f);
    const els = all(svg);
    assert.ok(!els.some((e) => e.name === 'text' || e.name === 'tspan'), f + ' has no font-dependent text');
    const rects = els.filter((e) => e.name === 'rect');
    const [tile, ...marks] = rects;
    assert.ok(tile, f + ' has a background tile');
    assert.ok(marks.length > 0, f + ' has at least one mark shape on the tile');
    assert.deepEqual([tile.attrs.width, tile.attrs.height, tile.attrs.x, tile.attrs.y], ['32', '32', undefined, undefined], f + ' full tile first');
    let minX = 32; let maxX = 0; let minY = 32; let maxY = 0;
    for (const r of marks) {
      const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) => Number(r.attrs[k]));
      for (const v of [x, y, w, h]) { assert.ok(Number.isInteger(v) && v % 2 === 0, `${f}: ${v} is an even whole unit`); }
      assert.ok(x >= 4 && y >= 4 && x + w <= 28 && y + h <= 28, `${f}: shape inside the 4-unit safe margin`);
      minX = Math.min(minX, x); maxX = Math.max(maxX, x + w); minY = Math.min(minY, y); maxY = Math.max(maxY, y + h);
      assert.ok(Math.min(w, h) >= 4, `${f}: smallest stroke is at least 2 px at 16 px`);
    }
    assert.ok(minX < maxX && minY < maxY, `${f}: marks span a non-empty area (${minX}-${maxX}, ${minY}-${maxY})`);
    assert.ok(Math.abs((minX + maxX) / 2 - 16) <= 1 && Math.abs((minY + maxY) / 2 - 16) <= 1, `${f}: mark centred (${minX}-${maxX}, ${minY}-${maxY})`);
    // WCAG 1.4.11: graphical parts need 3:1 against the tile.
    for (const r of marks) { assert.ok(contrast(r.attrs.fill, tile.attrs.fill) >= 3, `${f}: ${r.attrs.fill} on ${tile.attrs.fill}`); }
  }
});

test('each logo repeats its icon exactly and carries the "Texytechy" wordmark in readable colours', () => {
  for (const [variant, files] of Object.entries(LOGOS)) {
    const iconShapes = shapes(parseXml(read(ICONS[variant])));
    for (const [mode, f] of Object.entries(files)) {
      const svg = parseXml(read(f));
      assert.equal(svg.attrs.viewBox, '0 0 264 64', f);
      const g = svg.children.find((c) => c.name === 'g');
      assert.equal(g.attrs.transform, 'scale(2)', f);
      assert.deepEqual(shapes(g), iconShapes, `${f} matches ${ICONS[variant]}`);
      const text = svg.children.find((c) => c.name === 'text');
      assert.match(text.attrs['font-family'], /^system-ui, .*sans-serif$/, f + ' system font stack only');
      for (const [k, v] of Object.entries(WORDMARK[variant])) { assert.equal(text.attrs[k], v, `${f} wordmark ${k}`); }
      assert.equal(text.attrs.lengthAdjust, 'spacing', f + ' textLength adjusts spacing, not glyph shapes');
      // Renderers that ignore textLength draw the natural width. DejaVu Sans Bold, a wide
      // fallback font, measured 5.6 em for "Texytechy" in the TEX-823 raster check;
      // the wordmark must still end inside the viewBox with an 8-unit margin.
      const fontSize = Number(text.attrs['font-size']);
      assert.ok(Number(text.attrs.x) + Math.max(160, WIDE_FONT_EM * fontSize) <= 264 - 8, f + ' fits a wide fallback font');
      assert.ok(Number(text.attrs.x) >= 72, f + ' gap between icon (64 units) and wordmark');
      const spans = text.children.filter((c) => c.name === 'tspan');
      assert.deepEqual(spans.map((s) => s.text), ['Texy', 'techy'], f);
      const bg = mode === 'dark' ? DARK_BG : LIGHT_BG;
      const expected = mode === 'dark' ? [PALETTE.white, PALETTE.sky] : [PALETTE.ink, PALETTE.brand];
      assert.deepEqual(spans.map((s) => s.attrs.fill), expected, f + ' wordmark colours');
      for (const s of spans) { assert.ok(contrast(s.attrs.fill, bg) >= 4.5, `${f}: ${s.attrs.fill} on ${bg} = ${contrast(s.attrs.fill, bg).toFixed(2)}`); }
    }
  }
});

// Every href/src value in the page, in double quotes, single quotes or unquoted.
function pageRefs(html) {
  return [...html.matchAll(/\s(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi)]
    .map((m) => (m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3]));
}
// A reference must be a non-empty in-page anchor that exists, or a non-empty
// relative path inside texytechy-prototype/ that names an existing file.
function checkRef(html, ref) {
  assert.ok(ref.trim().length > 0, 'empty href/src');
  assert.equal(ref, ref.trim(), `"${ref}" has surrounding spaces`);
  assert.doesNotMatch(ref, /^\/\/|^\\\\|^[\\/]{2}/, ref + ' is protocol-relative (outside origin)');
  if (ref.startsWith('#')) {
    assert.ok(ref.length > 1 && html.includes(`id="${ref.slice(1)}"`), 'anchor ' + ref);
    return;
  }
  assert.doesNotMatch(ref, /^([a-z][a-z0-9+.-]*:|[\\/])/i, ref + ' must be a relative path');
  assert.doesNotMatch(ref, /\.\./, ref + ' stays inside texytechy-prototype/');
  assert.doesNotMatch(ref, /[?#\\]/, ref + ' is a plain file path');
  const target = path.join(ROOT, ref);
  assert.ok(fs.existsSync(target) && fs.statSync(target).isFile(), ref + ' is an existing file');
}

test('the reference checker rejects empty, directory, protocol-relative and single-quoted external references', () => {
  const html = '<p id="x"></p>';
  for (const bad of ['', ' ', '#', '#nope', '.', 'brand', 'brand/', '//cdn.example.test/a.svg', '\\\\host\\a.svg', 'https://example.test/a.svg', '/brand/texytechy-icon.svg', '../README.md', 'brand/missing.svg']) {
    assert.throws(() => checkRef(html, bad), Error, JSON.stringify(bad));
  }
  checkRef(html, '#x');
  checkRef(html, 'brand/texytechy-icon.svg');
  assert.deepEqual(pageRefs(`<img src='//cdn.example.test/a.svg'><a href="">x</a><img src=brand/x.svg><link HREF = 'a.css'>`),
    ['//cdn.example.test/a.svg', '', 'brand/x.svg', 'a.css']);
});

test('preview page: favicon, relative local references only, and every SVG shown', () => {
  const html = read(PREVIEW);
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="brand\/texytechy-icon-a3\.svg">/);
  const refs = pageRefs(html);
  assert.ok(refs.length > 20, 'found references');
  for (const ref of refs) { checkRef(html, ref); }
  assert.doesNotMatch(html, /\ssrcset\s*=/i, 'no srcset (its URLs are not checked here)');
  for (const f of SVGS) { assert.ok(refs.includes(f), f + ' is shown on the preview page'); }
  assert.doesNotMatch(html, /[a-z]+:\/\//i, 'no absolute URLs anywhere in the page');
  assert.doesNotMatch(html, /<script|<style|\sstyle="|<iframe|<object|<embed|<form|@import/i, 'no scripts, inline styles, frames or forms');
  for (const d of ["default-src 'self'", "script-src 'none'", "connect-src 'none'", "font-src 'none'", "img-src 'self'", "form-action 'none'"]) {
    assert.ok(html.includes(d), 'CSP ' + d);
  }
  for (const img of html.matchAll(/<img\b[^>]*>/g)) { assert.match(img[0], /\salt="[^"]*"/, 'alt on ' + img[0]); }
});

// Background of the rules whose selector is exactly .panel.<mode>; last one wins.
function panelBackground(css, mode) {
  let bg;
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const r of clean.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const sels = r[1].split(',').map((x) => x.trim());
    if (!sels.includes(`.panel.${mode}`)) { continue; }
    for (const d of r[2].matchAll(/(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)/g)) { bg = d[1].trim().toLowerCase(); }
  }
  return bg;
}

test('panelBackground reads the last matching declaration', () => {
  assert.equal(panelBackground('.panel.light { background: #ffffff; } .panel.light { background-color: #000000; }', 'light'), '#000000');
  assert.equal(panelBackground('.panel.dark .x { background: #fff; }', 'dark'), undefined);
});

// The one element whose opening tag carries exactly id="<id>", cut out with
// balanced nesting of its own tag name. Fails when the id is missing or
// repeated, or the element is never closed (no fallback to the end of the page).
function elementById(html, id) {
  const tags = [...html.matchAll(new RegExp(`<([a-z][a-z0-9]*)\\b[^>]*\\sid="${id}"[^>]*>`, 'g'))];
  assert.equal(tags.length, 1, `exactly one element with id ${id}`);
  return elementAt(html, tags[0].index, `<${tags[0][1]} id="${id}">`);
}
// The element whose opening tag starts at offset start, cut out with balanced nesting of its tag name.
function elementAt(html, start, what = 'element') {
  const head = /^<([a-z][a-z0-9]*)\b[^>]*>/.exec(html.slice(start));
  assert.ok(head, `${what}: an opening tag at offset ${start}`);
  const [open, name] = head;
  const re = new RegExp(`<(/?)${name}\\b[^>]*>`, 'g');
  re.lastIndex = start;
  let depth = 0;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    if (m[0].endsWith('/>')) { continue; }
    depth += m[1] ? -1 : 1;
    if (depth === 0) {
      const end = m.index + m[0].length;
      return { name, open, start, end, outer: html.slice(start, end), inner: html.slice(start + open.length, m.index) };
    }
  }
  return assert.fail(`${what} is never closed`);
}
const classesOf = (tag) => { const c = /\sclass="([^"]*)"/.exec(tag); assert.ok(c, 'has a class: ' + tag); return c[1].trim().split(/\s+/).sort(); };
// A panel: exactly one <div> with that id whose own opening tag has exactly the classes "panel <mode>".
function assertPanel(html, id, mode) {
  const el = elementById(html, id);
  assert.equal(el.name, 'div', `${id} is a div`);
  assert.deepEqual(classesOf(el.open), ['panel', mode].sort(), `${id} panel classes`);
  return el;
}
const pageIds = (html) => [...html.matchAll(/\sid\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi)].map((m) => m[1] ?? m[2] ?? m[3]);

test('preview page: each concept shows logo and icon large and small, on light and dark, and the icon at exactly 16 and 32 px', () => {
  const html = read(PREVIEW);
  const panel = (id) => { const s = html.indexOf(`id="${id}"`); assert.ok(s > 0, id); return html.slice(s, html.indexOf('</ul>', s)); };
  for (const [variant, files] of Object.entries(LOGOS)) {
    for (const mode of ['light', 'dark']) {
      const id = `${variant.toLowerCase()}-${mode}`;
      const p = panel(id);
      assertPanel(html, id, mode);
      const logo = files[mode];
      assert.ok(p.includes(`class="logo-large" src="${logo}" width="528" height="128"`), `${variant} ${mode} large logo`);
      assert.ok(p.includes(`class="logo-small" src="${logo}" width="132" height="32"`), `${variant} ${mode} small logo`);
      for (const size of [128, 64]) { assert.ok(p.includes(`src="${ICONS[variant]}" width="${size}" height="${size}"`), `${variant} ${mode} icon ${size}`); }
      for (const size of [32, 16]) { assert.ok(p.includes(`class="exact" src="${ICONS[variant]}" width="${size}" height="${size}"`), `${variant} ${mode} exact icon ${size}`); }
    }
  }
  // Each panel's background really is light or dark (last declaration wins).
  const previewCss = read('brand/logo-preview.css');
  for (const [mode, bg] of [['light', LIGHT_BG], ['dark', DARK_BG]]) {
    assert.equal(panelBackground(previewCss, mode), bg, `.panel.${mode} background`);
    assert.equal(panelBackground(read('assets/styles.css'), mode), undefined, `styles.css does not restyle .panel.${mode}`);
  }
  // The page styles never resize the exact-size icons.
  const css = previewCss + read('assets/styles.css');
  assert.doesNotMatch(css, /\.exact\b/, 'no CSS rule targets .exact');
  assert.doesNotMatch(css, /(^|[\s,}])img\s*\{[^}]*(width|height)/, 'no global img sizing rule');
  assert.doesNotMatch(css, /\.icon-sizes img\s*\{[^}]*(width|height)/, 'icon list does not resize images');
  assert.doesNotMatch(read('brand/logo-preview.css'), /url\(|@import|@font-face/i, 'preview CSS loads nothing');
});

test('preview page explains meaning and lists the CEO choices without claiming trademark clearance', () => {
  const t = read(PREVIEW).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.equal((t.match(/Meaning\./g) || []).length, 3, 'a meaning paragraph per concept version (A1, A2, B)');
  for (const w of ['Concept: A', 'Palette:', 'Wordmark:', 'Adoption:', 'Trademark:']) { assert.ok(t.includes(w), w); }
  assert.match(t, /No trademark search or clearance has been done/);
  assert.doesNotMatch(t, /\b(trademark (is )?cleared|registered trademark|®|™)/i);
});

test('the website pages stay unchanged in this task: none links the preview or an icon', () => {
  for (const f of fs.readdirSync(ROOT).filter((n) => n.endsWith('.html') && n !== PREVIEW)) {
    const html = read(f);
    assert.doesNotMatch(html, /logo-preview\.html|brand\//, f);
  }
});

// ---------- TEX-833: earlier A1 kept unchanged, revised A2 compared with it ----------

// The 32x32 unit grid an icon paints: the fill of the last rect covering each
// unit cell, or null outside the marks. The tile (first rect) is 'tile'.
function paint(svgSrc) {
  const [tile, ...marks] = all(parseXml(svgSrc)).filter((e) => e.name === 'rect');
  const grid = Array.from({ length: 32 }, () => Array(32).fill('tile'));
  for (const r of marks) {
    const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) => Number(r.attrs[k]));
    const fill = r.attrs.fill === tile.attrs.fill ? 'tile' : r.attrs.fill; // a tile-coloured mark is a cut, not stem
    for (let j = y; j < y + h; j++) { for (let i = x; i < x + w; i++) { grid[j][i] = fill; } }
  }
  assert.equal(tile.attrs.fill, PALETTE.brand, 'concept A tile is brand blue');
  return grid;
}
const bbox = (grid, fill) => {
  let x0 = 32; let y0 = 32; let x1 = -1; let y1 = -1;
  grid.forEach((row, y) => row.forEach((c, x) => { if (c === fill) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); } }));
  return { x0, y0, x1, y1 };
};

test('earlier concept A (A1) artwork is unchanged: exact shapes of the TEX-823 icon', () => {
  assert.deepEqual(shapes(parseXml(read(ICONS.A))), [
    '{"width":"32","height":"32","rx":"7","fill":"#0b5cad"}',
    '{"x":"4","y":"6","width":"16","height":"6","fill":"#ffffff"}',
    '{"x":"8","y":"6","width":"8","height":"20","fill":"#ffffff"}',
    '{"x":"22","y":"6","width":"6","height":"6","fill":"#ffbf47"}'
  ]);
  for (const f of Object.values(LOGOS.A)) { assert.match(read(f), /concept A \(Spark T\)/, f + ' keeps its A1 title'); }
});

// Number of 4-connected regions of one fill on the painted grid.
function components(grid, fill) {
  const seen = grid.map((row) => row.map(() => false));
  let n = 0;
  grid.forEach((row, y0) => row.forEach((c, x0) => {
    if (c !== fill || seen[y0][x0]) { return; }
    n++;
    const todo = [[x0, y0]]; seen[y0][x0] = true;
    while (todo.length) {
      const [x, y] = todo.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx; const ny = y + dy;
        if (ny >= 0 && ny < 32 && nx >= 0 && nx < 32 && !seen[ny][nx] && grid[ny][nx] === fill) { seen[ny][nx] = true; todo.push([nx, ny]); }
      }
    }
  }));
  return n;
}

// Checks the two TEX-833 changes (and, TEX-837, an unbroken T) on the painted grid. Returns problems found.
function a2Problems(svgSrc) {
  const g = paint(svgSrc);
  const out = [];
  const spark = bbox(g, PALETTE.amber);
  const white = bbox(g, PALETTE.white);
  // Crossbar: the top white rows; stem: white columns below the crossbar.
  let barBottom = white.y0; while (barBottom < 32 && g[barBottom][white.x0] === PALETTE.white) { barBottom++; }
  const stemRow = g[white.y1 - 1];
  const stemX0 = stemRow.indexOf(PALETTE.white); const stemX1 = stemRow.lastIndexOf(PALETTE.white) + 1;
  // 1. Notch: rows between crossbar and foot where the stem's right side is tile colour, with full stem above and below.
  const notchRows = [];
  for (let y = barBottom; y < white.y1; y++) {
    const row = g[y].slice(stemX0, stemX1);
    if (row[0] === PALETTE.white && row[row.length - 1] === 'tile') { notchRows.push(y); }
  }
  if (notchRows.length < 4) { out.push('stem has no notch at least 4 units (2 px at 16 px) tall'); }
  if (notchRows.some((y, k) => k > 0 && y !== notchRows[k - 1] + 1)) { out.push(`notch rows ${notchRows.join(',')} must be contiguous (one notch)`); }
  // Every notch row: white stem from the left, then one tile-coloured run to the right edge, 4+ units deep, 4+ units of stem left.
  for (const y of notchRows) {
    const row = g[y].slice(stemX0, stemX1);
    const k = row.indexOf('tile');
    if (!row.slice(0, k).every((c) => c === PALETTE.white) || !row.slice(k).every((c) => c === 'tile')) { out.push(`notch row ${y} is not one clean cut from the right`); }
    const depth = row.length - k;
    if (depth < 4 || k < 4) { out.push(`notch depth ${depth} in row ${y} must be at least 4 units and leave at least 4 units of stem`); }
  }
  if (notchRows.length && (notchRows[0] <= barBottom || notchRows[notchRows.length - 1] >= white.y1 - 1)) { out.push('stem must continue above and below the notch'); }
  // TEX-837: the T must stay one piece. A stem core at least 4 units wide (2 px at 16 px), starting at
  // the stem's left edge, runs unbroken from the crossbar top to the foot, and all white is one 4-connected shape.
  for (let y = white.y0; y < white.y1; y++) {
    const core = g[y].slice(stemX0, stemX0 + 4);
    if (core.length < 4 || !core.every((c) => c === PALETTE.white)) {
      out.push(`stem severed at row ${y}: units ${stemX0}-${stemX0 + 3} must all be white from the crossbar top ${white.y0} to the foot ${white.y1 - 1}`);
      break;
    }
  }
  const pieces = components(g, PALETTE.white);
  if (pieces !== 1) { out.push(`stem severed: the white T is ${pieces} separate pieces, not one`); }
  // 2. Spark: not a top-right corner badge. Below the crossbar, level with the notch, separated from the T.
  if (spark.x1 < 0) { out.push('no amber spark'); return out; }
  if (spark.y0 < barBottom + 2) { out.push(`spark top ${spark.y0} must be at least 2 units below the crossbar bottom ${barBottom}`); }
  if (!notchRows.some((y) => y >= spark.y0 && y < spark.y1)) { out.push('spark must sit level with the notch'); }
  if (spark.x0 < stemX1 + 2) { out.push('spark must be separated from the stem by at least 2 units (1 px at 16 px)'); }
  if (spark.x1 > 28 || spark.y0 <= 6) { out.push('spark sits in the top-right badge corner'); }
  return out;
}

test('revised A2: the stem is notched and the spark moved below the crossbar beside the notch (and A1 fails both checks)', () => {
  assert.deepEqual(a2Problems(read(ICONS.A2)), []);
  const a1 = a2Problems(read(ICONS.A));
  assert.ok(a1.some((p) => /notch/.test(p)) && a1.some((p) => /spark top/.test(p)), 'the checks can fail: ' + a1.join('; '));
  // Same tile, palette and mark size class as A1: only the two changes differ.
  const a1g = paint(read(ICONS.A)); const a2g = paint(read(ICONS.A2));
  const a1s = bbox(a1g, PALETTE.amber); const a2s = bbox(a2g, PALETTE.amber);
  assert.deepEqual([a2s.x1 - a2s.x0, a2s.y1 - a2s.y0], [a1s.x1 - a1s.x0, a1s.y1 - a1s.y0], 'spark keeps its 6-unit size');
  assert.equal(bbox(a2g, PALETTE.white).y0, bbox(a1g, PALETTE.white).y0, 'crossbar top unchanged');
  assert.equal(bbox(a2g, PALETTE.white).y1, bbox(a1g, PALETTE.white).y1, 'stem foot unchanged');
});

const pageText = (s) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

// The A1-versus-A2 section: present, in order, with the exact-size icons and
// tab mocks inside each comparison panel (balanced nesting, exact opening tags).
function checkComparison(html) {
  const ids = pageIds(html);
  assert.deepEqual(ids.filter((id, k) => ids.indexOf(id) !== k), [], 'every id on the page is unique');
  const order = ['concept-a2', 'favicon-compare', 'concept-a', 'concept-b'].map((id) => elementById(html, id));
  for (const el of order) { assert.equal(el.name, 'section', `${el.open} is a section`); }
  for (let k = 1; k < order.length; k++) { assert.ok(order[k - 1].end <= order[k].start, `${order[k - 1].open} ends before ${order[k].open}`); }
  const a2 = pageText(order[0].inner);
  assert.match(a2, /Notched stem\./);
  assert.match(a2, /Spark moved down beside the notch\./);
  assert.match(a2, /notification badge/);
  const cmp = order[1];
  for (const mode of ['light', 'dark']) {
    const p = assertPanel(html, `cmp-${mode}`, mode);
    assert.ok(p.start > cmp.start && p.end < cmp.end, `cmp-${mode} is inside the favicon-compare section`);
    assert.doesNotMatch(p.inner, /\sclass="(?:[^"]*\s)?panel(?:\s[^"]*)?"/, `cmp-${mode} holds no nested panel (it would change the background)`);
    for (const [label, f, name] of [['A1', ICONS.A, 'Earlier A1'], ['A2', ICONS.A2, 'Revised A2']]) {
      for (const size of [32, 16]) {
        const tag = `<img class="exact" src="${f}" width="${size}" height="${size}" alt="${name} icon, exactly ${size} px, ${mode} background">`;
        assert.equal(p.inner.split(tag).length - 1, 1, `${mode} ${label} ${size}: ${tag}`);
        assert.equal(pageText(p.inner).split(` ${label} ${size} px `).length - 1, 1, `${mode} ${label} ${size} labelled once`);
      }
      const mock = `<div class="tab-mock"><img class="exact" src="${f}" width="16" height="16" alt="">${label} | Texytechy</div>`;
      assert.equal(p.inner.split(mock).length - 1, 1, `${mode} ${label} tab mock`);
    }
  }
}

test('preview page labels earlier A1 and revised A2, explains both changes and compares them at exactly 16 and 32 px on light and dark', () => {
  const html = read(PREVIEW);
  assert.match(pageText(html), /Concept A, earlier version \(A1\)/);
  assert.match(pageText(html), /Concept A, revised version \(A2\)/);
  checkComparison(html);
  assert.doesNotMatch(pageText(html), /\b(adopted as|is the official|final logo|brand launch)\b/i, 'no adoption claim');
});

test('the comparison and notch checks fail on broken copies of the real files', () => {
  const html = read(PREVIEW);
  const light = elementById(html, 'cmp-light');
  const dark = elementById(html, 'cmp-dark');
  const mocks = (inner) => inner.replace(/\s*<div class="tab-mock">.*?<\/div>/g, '');
  const withPanels = (l, d) => html.slice(0, light.start) + l + html.slice(light.end, dark.start) + d + html.slice(dark.end);
  const lightBody = light.inner; const darkBody = dark.inner;
  const broken = {
    'cmp-light tab mocks deleted': [withPanels(light.open + mocks(lightBody) + '</div>', dark.outer), /light A1 tab mock/],
    'cmp-light emptied into cmp-dark': [withPanels(light.open + '</div>', dark.open + lightBody + darkBody + '</div>'), /^light A1 32: /],
    'cmp-light tag says dark, child says light': [withPanels(light.open.replace('panel light', 'panel dark') + '<div class="panel light">' + lightBody + '</div></div>', dark.outer), /cmp-light panel classes/],
    'cmp-dark holds a light child panel': [withPanels(light.outer, dark.open + '<div class="panel light">' + darkBody + '</div></div>'), /cmp-dark holds no nested panel/],
    'duplicate cmp-dark id': [html.replace('<h3>Light background</h3>', '<h3 id="cmp-dark">Light background</h3>'), /every id on the page is unique/],
    'duplicate other id': [html.replace('<h3>Light background</h3>', '<h3 id="concept-b-title">Light background</h3>'), /every id on the page is unique/],
    'favicon-compare id removed': [html.replace('id="favicon-compare"', ''), /exactly one element with id favicon-compare/],
    'cmp-light closing tag removed': [html.slice(0, light.start) + light.open + lightBody + html.slice(light.end), /cmp-light holds no nested panel/],
    'comparison moved after concept B': [html.slice(0, elementById(html, 'favicon-compare').start) + html.slice(elementById(html, 'favicon-compare').end).replace('</main>', elementById(html, 'favicon-compare').outer + '</main>'), /id="favicon-compare".* ends before .*id="concept-a"/]
  };
  checkComparison(html);
  for (const [what, [bad, why]] of Object.entries(broken)) {
    assert.notEqual(bad, html, what + ' changed the page');
    assert.throws(() => checkComparison(bad), (e) => why.test(e.message), what);
  }
  const svg = read(ICONS.A2);
  const notch = '<rect x="10" y="16" width="4" height="6" fill="#ffffff"/>';
  assert.ok(svg.includes(notch));
  const svgBroken = {
    'rows 18-21 narrowed to 2 units by a legal 4x4 overlay': svg.replace(notch, notch + '<rect x="12" y="18" width="4" height="4" fill="#ffffff"/>'),
    'rows 18-21 narrowed to 2 units': svg.replace(notch, '<rect x="10" y="16" width="4" height="2" fill="#ffffff"/><rect x="10" y="18" width="6" height="4" fill="#ffffff"/>'),
    'row 21 narrowed to 2 units': svg.replace(notch, '<rect x="10" y="16" width="4" height="4" fill="#ffffff"/><rect x="10" y="20" width="4" height="2" fill="#ffffff"/><rect x="14" y="21" width="2" height="1" fill="#ffffff"/>'),
    'notch split in two': svg.replace(notch, '<rect x="10" y="16" width="4" height="6" fill="#ffffff"/><rect x="14" y="18" width="4" height="2" fill="#ffffff"/>')
  };
  assert.deepEqual(a2Problems(svg), []);
  for (const [what, bad] of Object.entries(svgBroken)) { assert.ok(a2Problems(bad).length > 0, what); }
});

// ---------- TEX-837: panels hold exactly their own content; the A2 T stem is never severed ----------

// Class tokens of an opening tag, in any quote style (double, single or unquoted).
function anyClassTokens(tag) {
  const m = /\sclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i.exec(tag);
  return m ? (m[1] ?? m[2] ?? m[3]).trim().split(/\s+/).filter(Boolean) : [];
}
const openingTags = (s) => [...s.matchAll(/<([a-zA-Z][\w-]*)\b(?:[^>"']|"[^"]*"|'[^']*')*>/g)];
const PANEL_SECTIONS = { 'refine-compare': 'rc', 'concept-a3': 'a3', 'concept-a4': 'a4', 'concept-a2': 'a2', 'favicon-compare': 'cmp', 'concept-a': 'a', 'concept-b': 'b' };
// TEX-842: the all-versions favicon comparison, in this order.
const RC_ICONS = [['A1', ICONS.A, 'Earlier A1'], ['A2', ICONS.A2, 'Revised A2'], ['A3', ICONS.A3, 'Selected A3'], ['A4', ICONS.A4, 'Refined A4']];
const PANEL_IDS = Object.values(PANEL_SECTIONS).flatMap((v) => [`${v}-light`, `${v}-dark`]);

// The exact <img> tags (in order) and visible text each panel must hold, and nothing else.
function expectedPanel(id) {
  const [v, mode] = id.split('-');
  if (v === 'rc') {
    const imgs = [32, 16].flatMap((size) => RC_ICONS.map(([, f, name]) => `<img class="exact" src="${f}" width="${size}" height="${size}" alt="${name} icon, exactly ${size} px, ${mode} background">`));
    for (const [, f] of RC_ICONS) { imgs.push(`<img class="exact" src="${f}" width="16" height="16" alt="">`); }
    const labels = [32, 16].flatMap((size) => RC_ICONS.map(([l]) => `${l} ${size} px`)).concat(RC_ICONS.map(([l]) => `${l} | Texytechy`));
    return { imgs, text: `${mode === 'light' ? 'Light' : 'Dark'} background ${labels.join(' ')}` };
  }
  if (v === 'cmp') {
    const pair = [['A1', ICONS.A, 'Earlier A1'], ['A2', ICONS.A2, 'Revised A2']];
    const imgs = [32, 16].flatMap((size) => pair.map(([, f, name]) => `<img class="exact" src="${f}" width="${size}" height="${size}" alt="${name} icon, exactly ${size} px, ${mode} background">`));
    for (const [, f] of pair) { imgs.push(`<img class="exact" src="${f}" width="16" height="16" alt="">`); }
    const title = mode === 'light' ? 'Light' : 'Dark';
    return { imgs, text: `${title} background A1 32 px A2 32 px A1 16 px A2 16 px A1 | Texytechy A2 | Texytechy` };
  }
  const variant = { a2: 'A2', a3: 'A3', a4: 'A4', a: 'A', b: 'B' }[v];
  const logo = LOGOS[variant][mode]; const icon = ICONS[variant];
  const logoName = { A2: 'revised concept A2', A3: 'selected concept A3', A4: 'refined concept A4', A: 'concept A', B: 'concept B' }[variant];
  const iconName = { A2: 'Revised A2 icon', A3: 'Selected A3 icon', A4: 'Refined A4 icon', A: 'Concept A icon', B: 'Concept B icon' }[variant];
  const sfx = mode === 'dark' ? ', dark background' : '';
  return {
    imgs: [
      `<img class="logo-large" src="${logo}" width="528" height="128" alt="Texytechy logo, ${logoName}, large, ${mode} background">`,
      `<img class="logo-small" src="${logo}" width="132" height="32" alt="Texytechy logo, ${logoName}, small, ${mode} background">`,
      `<img src="${icon}" width="128" height="128" alt="${iconName}, 128 px${sfx}">`,
      `<img src="${icon}" width="64" height="64" alt="${iconName}, 64 px${sfx}">`,
      `<img class="exact" src="${icon}" width="32" height="32" alt="${iconName}, exactly 32 px${sfx}">`,
      `<img class="exact" src="${icon}" width="16" height="16" alt="${iconName}, exactly 16 px${sfx}">`,
      `<img class="exact" src="${icon}" width="16" height="16" alt="">`
    ],
    text: `On a ${mode} background 128 px 64 px 32 px 16 px Texytechy | Home`
  };
}

// All eight preview panels: no nested panel (any quote style), no overlap, each inside its own
// section's swatch row with nothing else in that row, and exactly the expected images and text.
function checkPanels(html) {
  const panels = {};
  for (const id of PANEL_IDS) {
    const p = assertPanel(html, id, id.endsWith('-light') ? 'light' : 'dark');
    for (const [tag] of openingTags(p.inner)) {
      assert.ok(!anyClassTokens(tag).includes('panel'), `${id} holds a nested panel: ${tag}`);
      const ids = pageIds(tag);
      assert.ok(!ids.some((x) => PANEL_IDS.includes(x)), `${id} holds a nested panel: ${tag}`);
    }
    panels[id] = p;
  }
  const all8 = openingTags(html).filter(([tag]) => anyClassTokens(tag).includes('panel'));
  assert.equal(all8.length, PANEL_IDS.length, `the page has exactly the ${PANEL_IDS.length} known panels`);
  for (const [sectionId, v] of Object.entries(PANEL_SECTIONS)) {
    const section = elementById(html, sectionId);
    const rowAt = section.outer.indexOf('<div class="swatch-row">');
    assert.ok(rowAt > 0 && section.outer.indexOf('<div class="swatch-row">', rowAt + 1) < 0, `${sectionId} has one swatch row`);
    const row = elementAt(html, section.start + rowAt, `${sectionId} swatch row`);
    const [l, d] = [panels[`${v}-light`], panels[`${v}-dark`]];
    assert.ok(row.start < l.start && l.end <= d.start && d.end < row.end, `${v}-light then ${v}-dark sit inside the ${sectionId} swatch row`);
    const rest = row.inner.replace(l.outer, '').replace(d.outer, '');
    assert.equal(rest.trim(), '', `${sectionId}: content outside a panel in the swatch row`);
  }
  for (const id of PANEL_IDS) {
    const p = panels[id];
    const want = expectedPanel(id);
    for (const [tag, name] of openingTags(p.inner)) {
      assert.ok(['h3', 'ul', 'li', 'img', 'div'].includes(name.toLowerCase()), `${id} content leakage: unexpected <${name}>`);
      if (name.toLowerCase() === 'div') { assert.equal(tag, '<div class="tab-mock">', `${id} content leakage: unexpected ${tag}`); }
    }
    assert.deepEqual(p.inner.match(/<img\b[^>]*>/gi) || [], want.imgs, `${id} content leakage: images must be exactly its own`);
    assert.equal(pageText(p.inner).trim(), want.text, `${id} content leakage: text must be exactly its own`);
  }
}

test('every preview panel holds exactly its own content: no nested panel, no content from another panel', () => {
  checkPanels(read(PREVIEW));
});

test('the panel checks fail for the intended reason on cross-panel leakage and nested panels in broken copies of the real page', () => {
  const html = read(PREVIEW);
  checkPanels(html);
  const el = (id) => elementById(html, id);
  const inject = (id, extra) => { const p = el(id); const at = p.start + p.open.length; return html.slice(0, at) + extra + html.slice(at); };
  const imgIn = (id, n) => el(id).inner.match(/<img\b[^>]*>/g)[n];
  const swap = (id, from, to) => { const p = el(id); return html.slice(0, p.start) + p.outer.replace(from, to) + html.slice(p.end); };
  const aLight = el('a-light'); const aDark = el('a-dark');
  const broken = {
    // cross-panel content leakage
    'a2-dark exact 16 px icon copied into a2-light': [inject('a2-light', imgIn('a2-dark', 5)), /^a2-light content leakage: images/],
    'a-dark large logo moved into a-light': [(() => { const big = imgIn('a-dark', 0); const h = html.replace(big, ''); const p = elementById(h, 'a-light'); const at = p.start + p.open.length; return h.slice(0, at) + big + h.slice(at); })(), /^a-light content leakage: images/],
    'concept B icon leaked into cmp-dark': [inject('cmp-dark', imgIn('b-dark', 4)), /^cmp-dark content leakage: images/],
    'cmp-dark label text leaked into cmp-light': [swap('cmp-light', '<h3>Light background</h3>', '<h3>Light background</h3>A2 16 px dark'), /^cmp-light content leakage: text/],
    'cmp-light dark-background alt text (dark panel content in light panel)': [swap('cmp-light', 'alt="Revised A2 icon, exactly 16 px, light background"', 'alt="Revised A2 icon, exactly 16 px, dark background"'), /^cmp-light content leakage: images/],
    'b-light icon leaked out between b-light and b-dark': [html.slice(0, el('b-light').end) + imgIn('b-light', 2) + html.slice(el('b-light').end), /^concept-b: content outside a panel/],
    // nested panels
    'b-light wraps its content in a dark panel': [(() => { const p = el('b-light'); return html.slice(0, p.start) + p.open + '<div class="panel dark">' + p.inner + '</div></div>' + html.slice(p.end); })(), /^b-light holds a nested panel/],
    "cmp-light holds a single-quoted class='panel dark'": [inject('cmp-light', "<div class='panel dark'>x</div>"), /^cmp-light holds a nested panel/],
    'a2-dark holds an unquoted class=panel': [inject('a2-dark', '<div class=panel>x</div>'), /^a2-dark holds a nested panel/],
    'a-dark moved whole inside a-light': [html.slice(0, aLight.start) + aLight.open + aLight.inner + aDark.outer + '</div>' + html.slice(aLight.end, aDark.start) + html.slice(aDark.end), /^a-light holds a nested panel/],
    'a-light closing tag removed (a-light swallows a-dark)': [html.slice(0, aLight.start) + aLight.open + aLight.inner + html.slice(aLight.end), /^a-light holds a nested panel/]
  };
  for (const [what, [bad, why]] of Object.entries(broken)) {
    assert.notEqual(bad, html, what + ' changed the page');
    assert.throws(() => checkPanels(bad), (e) => { assert.match(e.message, why, what); return true; }, what);
  }
});

test('the stem check fails for the intended reason on severed upper T stems (and passes on A1 and A2)', () => {
  const svg = read(ICONS.A2);
  const upper = '<rect x="10" y="6" width="8" height="10" fill="#ffffff"/>';
  assert.ok(svg.includes(upper));
  assert.deepEqual(a2Problems(svg), []);
  assert.ok(!a2Problems(read(ICONS.A)).some((p) => /severed/.test(p)), 'A1 has an unbroken T');
  const severed = {
    'upper stem starts 2 units below the crossbar (gap rows 12-13)': svg.replace(upper, '<rect x="10" y="14" width="8" height="2" fill="#ffffff"/>'),
    'upper stem stops 2 units above the notch (gap rows 14-15)': svg.replace(upper, '<rect x="10" y="6" width="8" height="8" fill="#ffffff"/>'),
    'tile-coloured cut across the upper stem (rows 12-13)': svg.replace(upper, upper + '<rect x="10" y="12" width="8" height="2" fill="#0b5cad"/>'),
    'upper stem cut to a 2-unit bridge (rows 12-13)': svg.replace(upper, '<rect x="16" y="12" width="2" height="2" fill="#ffffff"/><rect x="10" y="14" width="8" height="2" fill="#ffffff"/>')
  };
  for (const [what, bad] of Object.entries(severed)) {
    assert.notEqual(bad, svg, what + ' changed the icon');
    const problems = a2Problems(bad);
    assert.ok(problems.some((p) => /^stem severed/.test(p)), `${what}: ${problems.join('; ') || 'no problem found'}`);
  }
});

// ---------- TEX-842: A3 and A4 refine the unchanged A1 (no A2 notch) ----------

// The T and spark of a concept A icon, measured on the painted grid.
function tGeometry(svgSrc) {
  const g = paint(svgSrc);
  const white = bbox(g, PALETTE.white);
  let barBottom = white.y0; while (barBottom < 32 && g[barBottom][white.x0] === PALETTE.white) { barBottom++; }
  const foot = g[white.y1 - 1];
  const stemX0 = foot.indexOf(PALETTE.white); const stemX1 = foot.lastIndexOf(PALETTE.white) + 1;
  return { g, white, barBottom, stemX0, stemX1, spark: bbox(g, PALETTE.amber) };
}

// Problems that break A1's essential design in a refinement. Returns [] when the icon is a faithful A1 refinement.
function refinementProblems(svgSrc) {
  const { g, white, barBottom, stemX0, stemX1, spark } = tGeometry(svgSrc);
  const out = [];
  // Crossbar: a solid white block across the full T width, at least 4 units tall.
  for (let y = white.y0; y < barBottom; y++) {
    if (!g[y].slice(white.x0, white.x1).every((c) => c === PALETTE.white)) { out.push(`crossbar row ${y} is not solid`); break; }
  }
  if (barBottom - white.y0 < 4) { out.push('crossbar thinner than 4 units'); }
  // Stem: every row below the crossbar is exactly the same solid white span (no notch, no taper, nothing else white).
  for (let y = barBottom; y < white.y1; y++) {
    const xs = g[y].map((c, x) => (c === PALETTE.white ? x : -1)).filter((x) => x >= 0);
    const solid = xs.length === stemX1 - stemX0 && xs[0] === stemX0 && xs[xs.length - 1] === stemX1 - 1;
    if (!solid) { out.push(`stem row ${y} is not the plain stem ${stemX0}-${stemX1 - 1} (notch or extra shape, as in A2)`); break; }
  }
  if (stemX1 - stemX0 < 4) { out.push('stem thinner than 4 units'); }
  if ((stemX0 + stemX1) !== (white.x0 + white.x1)) { out.push(`stem ${stemX0}-${stemX1} is not centred under the crossbar ${white.x0}-${white.x1}`); }
  if (white.y1 - barBottom < 2 * (barBottom - white.y0)) { out.push('stem below the crossbar is too short to read as a T'); }
  if (components(g, PALETTE.white) !== 1) { out.push('the white T is not one piece'); }
  // Spark: one detached amber square, top-aligned with the crossbar, right of it, at least 4 units (2 px at 16 px) away.
  if (spark.x1 < 0) { out.push('no amber spark'); return out; }
  if (components(g, PALETTE.amber) !== 1) { out.push('spark is not one shape'); }
  if (spark.x1 - spark.x0 !== spark.y1 - spark.y0 || spark.x1 - spark.x0 < 4) { out.push('spark is not a square of at least 4 units'); }
  if (spark.y0 !== white.y0 || spark.y1 > barBottom) { out.push(`spark ${spark.y0}-${spark.y1} is not level with the crossbar ${white.y0}-${barBottom} as in A1`); }
  if (spark.x0 - white.x1 < 4) { out.push(`spark gap ${spark.x0 - white.x1} units: at least 4 units (2 px at 16 px) needed`); }
  return out;
}

// The exact designs described in the page notes (units on the 32-unit grid).
const REFINED = {
  A3: { bar: [4, 6, 14, 6], stem: [8, 6, 6, 20], spark: [22, 6, 6, 6] },
  A4: { bar: [4, 4, 16, 6], stem: [8, 4, 8, 24], spark: [24, 4, 4, 4] }
};
const rectList = ([x, y, w, h], fill) => `{"x":"${x}","y":"${y}","width":"${w}","height":"${h}","fill":"${fill}"}`;

test('A3 and A4 keep A1\'s essential design (solid T, no A2 notch, detached spark level with the crossbar) with a wider spark gap', () => {
  for (const v of ['A3', 'A4']) { assert.deepEqual(refinementProblems(read(ICONS[v])), [], v); }
  // The check can fail: A1 itself only lacks the wider gap, A2 breaks the stem and moves the spark.
  assert.deepEqual(refinementProblems(read(ICONS.A)), ['spark gap 2 units: at least 4 units (2 px at 16 px) needed']);
  const a2 = refinementProblems(read(ICONS.A2));
  assert.ok(a2.some((p) => /notch/.test(p)) && a2.some((p) => /not level with the crossbar/.test(p)), a2.join('; '));
  for (const v of ['A3', 'A4']) {
    assert.ok(a2Problems(read(ICONS[v])).some((p) => /stem has no notch/.test(p)), `${v} does not reuse the A2 notch`);
    const s = REFINED[v];
    assert.deepEqual(shapes(parseXml(read(ICONS[v]))), [
      '{"width":"32","height":"32","rx":"7","fill":"#0b5cad"}',
      rectList(s.bar, PALETTE.white), rectList(s.stem, PALETTE.white), rectList(s.spark, PALETTE.amber)
    ], `${v} exact shapes`);
  }
});

const sectionText = (html, id) => pageText(elementById(html, id).inner);

// Notes, comparison section and order for TEX-842.
function checkRefinements(html) {
  const order = ['refine-compare', 'concept-a3', 'concept-a4', 'concept-a2', 'favicon-compare', 'concept-a', 'concept-b'].map((id) => elementById(html, id));
  for (let k = 1; k < order.length; k++) { assert.ok(order[k - 1].end <= order[k].start, `${order[k - 1].open} ends before ${order[k].open}`); }
  assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="brand\/texytechy-icon-a3\.svg">/, 'selected A3 is the page favicon');
  const a1 = tGeometry(read(ICONS.A));
  const a3 = tGeometry(read(ICONS.A3));
  const a4 = tGeometry(read(ICONS.A4));
  const t3 = sectionText(html, 'concept-a3');
  const t4 = sectionText(html, 'concept-a4');
  for (const [v, t] of [['A3', t3], ['A4', t4]]) {
    assert.equal(t.split('Design note (changes versus A1).').length - 1, 1, `${v} design note`);
    assert.match(t, /The A2 notch is not used\./, `${v} note says the A2 notch is not used`);
  }
  // The notes state the real numbers of the artwork.
  assert.ok(t3.includes(`The stem is ${a3.stemX1 - a3.stemX0} units wide instead of ${a1.stemX1 - a1.stemX0}`), 'A3 note: stem width');
  assert.ok(t3.includes(`The crossbar is ${a3.white.x1 - a3.white.x0} units wide instead of ${a1.white.x1 - a1.white.x0}`), 'A3 note: crossbar width');
  assert.ok(t3.includes(`gap between crossbar and spark grows from ${a1.spark.x0 - a1.white.x1} to ${a3.spark.x0 - a3.white.x1} units`), 'A3 note: gap');
  assert.ok(t4.includes(`The T is ${a4.white.y1 - a4.white.y0} units tall instead of ${a1.white.y1 - a1.white.y0}`), 'A4 note: height');
  assert.ok(t4.includes(`The spark is ${a4.spark.x1 - a4.spark.x0} units square instead of ${a1.spark.x1 - a1.spark.x0}`), 'A4 note: spark size');
  assert.ok(t4.includes(`gap to the crossbar grows from ${a1.spark.x0 - a1.white.x1} to ${a4.spark.x0 - a4.white.x1} units`), 'A4 note: gap');
  const w = WORDMARK.A4;
  assert.ok(t4.includes(`font size ${w['font-size']} instead of ${A1_WORDMARK['font-size']}, fitted width (textLength) ${w.textLength} instead of ${A1_WORDMARK.textLength} units, and starting at x ${w.x} instead of ${A1_WORDMARK.x}`), 'A4 note: wordmark');
  // Favicon comparison: every Concept A version at exactly 32 and 16 px on light and dark, with tab mocks.
  const rc = order[0];
  for (const mode of ['light', 'dark']) {
    const p = assertPanel(html, `rc-${mode}`, mode);
    assert.ok(p.start > rc.start && p.end < rc.end, `rc-${mode} is inside the refine-compare section`);
    for (const [label, f, name] of RC_ICONS) {
      for (const size of [32, 16]) {
        const tag = `<img class="exact" src="${f}" width="${size}" height="${size}" alt="${name} icon, exactly ${size} px, ${mode} background">`;
        assert.equal(p.inner.split(tag).length - 1, 1, `rc ${mode} ${label} ${size}`);
      }
      assert.equal(p.inner.split(`<div class="tab-mock"><img class="exact" src="${f}" width="16" height="16" alt="">${label} | Texytechy</div>`).length - 1, 1, `rc ${mode} ${label} tab mock`);
    }
  }
}

test('preview page: A3 and A4 have design notes with their exact changes versus A1 and appear beside A1 and A2 at exactly 16 and 32 px', () => {
  const html = read(PREVIEW);
  checkRefinements(html);
  const t = pageText(html);
  assert.match(t, /Concept A, refined version \(A3\)/);
  assert.match(t, /Concept A, refined version \(A4\)/);
  assert.match(t, /Concept A, earlier version \(A1\): Spark T, unchanged/);
  assert.match(t, /Concept A, revised version \(A2\)/);
  assert.match(t, /Version: A3 selected by the CEO \(TEX-845\)\. Earlier A1, revised A2, refinement A4 and Concept B stay on this page for comparison only\./);
});

test('the TEX-842 checks fail for the intended reason on broken copies of the real files', () => {
  const a3 = read(ICONS.A3); const a4 = read(ICONS.A4);
  const stem3 = '<rect x="8" y="6" width="6" height="20" fill="#ffffff"/>';
  const bar3 = '<rect x="4" y="6" width="14" height="6" fill="#ffffff"/>';
  const spark4 = '<rect x="24" y="4" width="4" height="4" fill="#ffbf47"/>';
  for (const [s, part] of [[a3, stem3], [a3, bar3], [a4, spark4]]) { assert.ok(s.includes(part)); }
  const icons = {
    'A3 with an A2-style notch cut into the stem': [a3.replace(stem3, stem3 + '<rect x="10" y="16" width="4" height="6" fill="#0b5cad"/>'), /notch or extra shape/],
    'A3 crossbar back to A1 width (gap 2 units)': [a3.replace(bar3, '<rect x="4" y="6" width="16" height="6" fill="#ffffff"/>'), /spark gap 2 units/],
    'A3 stem off-centre': [a3.replace(stem3, '<rect x="6" y="6" width="6" height="20" fill="#ffffff"/>'), /not centred under the crossbar/],
    'A4 spark moved below the crossbar (A2 placement)': [a4.replace(spark4, '<rect x="24" y="16" width="4" height="4" fill="#ffbf47"/>'), /not level with the crossbar/],
    'A4 spark stretched into a bar': [a4.replace(spark4, '<rect x="24" y="4" width="4" height="6" fill="#ffbf47"/>'), /not a square/],
    'A4 extra white block beside the stem': [a4.replace(spark4, spark4 + '<rect x="16" y="20" width="4" height="4" fill="#ffffff"/>'), /notch or extra shape/]
  };
  for (const [what, [bad, why]] of Object.entries(icons)) {
    assert.notEqual(bad, what.startsWith('A3') ? a3 : a4, what + ' changed the icon');
    const problems = refinementProblems(bad);
    assert.ok(problems.some((p) => why.test(p)), `${what}: ${problems.join('; ') || 'no problem found'}`);
  }
  const html = read(PREVIEW);
  checkRefinements(html);
  const a4tag16 = '<img class="exact" src="brand/texytechy-icon-a4.svg" width="16" height="16" alt="Refined A4 icon, exactly 16 px, dark background">';
  const pages = {
    'A4 16 px removed from the dark comparison': [html.replace(a4tag16, ''), /rc dark A4 16/],
    'A3 design note heading removed': [html.replace('<strong>Design note (changes versus A1).</strong> A3', '<strong>Note.</strong> A3'), /A3 design note/],
    'A3 note states a wrong stem width': [html.replace('The stem is 6 units wide instead of 8', 'The stem is 4 units wide instead of 8'), /A3 note: stem width/],
    'A4 note states a wrong wordmark size': [html.replace('font size 32 instead of 30', 'font size 34 instead of 30'), /A4 note: wordmark/],
    'A3 section moved after A2': [(() => { const s = elementById(html, 'concept-a3'); const h = html.slice(0, s.start) + html.slice(s.end); return h.replace('</main>', s.outer + '</main>'); })(), /id="concept-a3".* ends before .*id="concept-a4"|id="concept-b".* ends before .*id="concept-a3"/],
    'page favicon switched back to A1': [html.replace('href="brand/texytechy-icon-a3.svg">', 'href="brand/texytechy-icon.svg">'), /selected A3 is the page favicon/]
  };
  for (const [what, [bad, why]] of Object.entries(pages)) {
    assert.notEqual(bad, html, what + ' changed the page');
    assert.throws(() => checkRefinements(bad), (e) => { assert.match(e.message, why, what); return true; }, what);
  }
});

// ---------- TEX-847: the CEO selected Option A3 ----------

const classTokens = (tag) => anyClassTokens(tag).map((c) => c.toLowerCase());
const A3_FILES = [ICONS.A3, LOGOS.A3.light, LOGOS.A3.dark];

// A3 is marked selected in exactly one place per role, its icon is the only favicon, every A3
// image says "selected" and no other option does, and the page reports the pending adjustments
// and the preview-only scope.
function checkSelection(html) {
  const icons = [...html.matchAll(/<link\b[^>]*\brel\s*=\s*["']?[^"'>]*\bicon\b[^>]*>/gi)].map((m) => m[0]);
  assert.deepEqual(icons, ['<link rel="icon" type="image/svg+xml" href="brand/texytechy-icon-a3.svg">'], 'exactly one favicon link, the selected A3 icon');
  // The favicon is the A3 artwork itself (exact TEX-842 shapes, see REFINED.A3).
  const s = REFINED.A3;
  assert.deepEqual(shapes(parseXml(read(ICONS.A3))), [
    '{"width":"32","height":"32","rx":"7","fill":"#0b5cad"}',
    rectList(s.bar, PALETTE.white), rectList(s.stem, PALETTE.white), rectList(s.spark, PALETTE.amber)
  ], 'favicon file holds the unchanged A3 artwork');
  // Exactly one section is the selected one, and it is A3.
  const selectedSections = openingTags(html).filter(([tag, name]) => name.toLowerCase() === 'section' && classTokens(tag).includes('selected')).map(([tag]) => tag);
  assert.deepEqual(selectedSections, ['<section class="concept selected" id="concept-a3" aria-labelledby="concept-a3-title">'], 'only the A3 section is marked selected');
  // Badges: one in the A3 heading, one in the summary at the top; none in any other section.
  const a3 = elementById(html, 'concept-a3');
  const h2 = elementById(html, 'concept-a3-title');
  assert.ok(h2.start > a3.start && h2.end < a3.end, 'the A3 heading is inside the A3 section');
  assert.match(pageText(h2.inner).trim(), /^Selected Concept A, refined version \(A3\): Spark T with even strokes$/, 'A3 heading says Selected');
  const summary = elementById(html, 'selected-status');
  const badge = '<span class="selected-badge">Selected</span>';
  assert.equal(html.split('selected-badge').length - 1, 2, 'exactly two selected badges');
  assert.ok(h2.inner.includes(badge) && summary.inner.includes(badge), 'badges sit in the A3 heading and the summary');
  for (const id of ['refine-compare', 'concept-a4', 'concept-a2', 'favicon-compare', 'concept-a', 'concept-b']) {
    const sec = elementById(html, id);
    assert.ok(!sec.inner.includes('selected-badge'), `${id} carries no selected badge`);
    for (const m of sec.inner.matchAll(/<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/gi)) { assert.doesNotMatch(m[1], /selected|chosen/i, `${id} heading does not claim selection`); }
  }
  // Accessibility text: every described A3 image says "selected"; no other image does.
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const src = /\ssrc="([^"]*)"/.exec(m[0])[1];
    const alt = /\salt="([^"]*)"/.exec(m[0])[1];
    if (A3_FILES.includes(src)) {
      if (alt) { assert.match(alt, /^(Selected A3 icon|Texytechy logo, selected concept A3), /, `A3 image alt says selected: ${m[0]}`); }
    } else {
      assert.doesNotMatch(alt, /selected|chosen/i, `only A3 images are described as selected: ${m[0]}`);
    }
  }
  const t = pageText(html);
  assert.match(t, /The CEO selected Option A3 \(TEX-845\)/, 'summary names the selection');
  assert.match(t, /The selected A3 icon is the icon of this browser tab\./, 'page copy names the A3 favicon');
  assert.doesNotMatch(t, /A1 icon is the icon of this browser tab/, 'no stale A1 favicon claim');
  assert.match(t, /A1, A2, A4 and Concept B stay on this page for comparison only\./, 'other options kept for comparison');
  // The adjustments the CEO mentioned are reported as pending, not invented.
  assert.match(t, /Small adjustments to A3: pending\./, 'choices list: adjustments pending');
  assert.match(sectionText(html, 'concept-a3'), /Small adjustments mentioned by the CEO are pending: their exact text was not available, so none have been made/, 'A3 note: adjustments pending');
  // Preview-only scope: no rollout or adoption claim.
  assert.match(sectionText(html, 'concept-a3'), /The selection applies to this preview only: the website pages are unchanged/, 'A3 note: preview only');
  assert.doesNotMatch(t, /\b(adopted as|is the official|final logo|brand launch|rolled out|now live|trademark (is )?cleared)\b/i, 'no adoption, rollout or clearance claim');
}

test('TEX-847: A3 is marked selected, is the page favicon and is described consistently; A1, A2, A4 and B stay for comparison', () => {
  const html = read(PREVIEW);
  checkSelection(html);
  // Every option is still shown: each panel section is present, in the TEX-842 order (checked by checkRefinements).
  checkRefinements(html);
  for (const v of ['A', 'A2', 'A4', 'B']) {
    for (const f of [ICONS[v], LOGOS[v].light, LOGOS[v].dark]) { assert.ok(pageRefs(html).includes(f), `${v} still shown: ${f}`); }
  }
  // README documents the selection and the pending adjustments.
  const readme = read('README.md');
  assert.match(readme, /CEO selected Option A3/, 'README names the selection');
  assert.match(readme, /adjustments[^.]*pending/i, 'README reports the adjustments as pending');
});

test('the TEX-847 selection checks fail for the intended reason on broken copies of the real page', () => {
  const html = read(PREVIEW);
  checkSelection(html);
  const fav = '<link rel="icon" type="image/svg+xml" href="brand/texytechy-icon-a3.svg">';
  const pages = {
    'favicon back to A1': [html.replace(fav, fav.replace('-a3.svg', '.svg')), /exactly one favicon link, the selected A3 icon/],
    'a second favicon link': [html.replace(fav, fav + '\n  <link rel="icon" href="brand/texytechy-icon-a4.svg">'), /exactly one favicon link/],
    'selected class moved to A4': [html.replace('class="concept selected" id="concept-a3"', 'class="concept" id="concept-a3"').replace('class="concept" id="concept-a4"', 'class="concept selected" id="concept-a4"'), /only the A3 section is marked selected/],
    'badge removed from the A3 heading': [html.replace('<h2 id="concept-a3-title"><span class="selected-badge">Selected</span> ', '<h2 id="concept-a3-title">'), /A3 heading says Selected/],
    'A4 heading claims selection': [html.replace('<h2 id="concept-a4-title">', '<h2 id="concept-a4-title">Selected '), /concept-a4 heading does not claim selection/],
    'an A3 alt text reverted to Refined': [html.replace('alt="Selected A3 icon, 128 px"', 'alt="Refined A3 icon, 128 px"'), /A3 image alt says selected/],
    'A4 image described as selected': [html.replace('alt="Refined A4 icon, 128 px"', 'alt="Selected A4 icon, 128 px"'), /only A3 images are described as selected/],
    'stale A1 favicon copy': [html.replace('The selected A3 icon is the icon of this browser tab.', 'The earlier A1 icon is the icon of this browser tab.'), /page copy names the A3 favicon/],
    'pending adjustments dropped from the choices': [html.replace('Small adjustments to A3: pending.', 'Small adjustments to A3: done.'), /choices list: adjustments pending/],
    'rollout claimed': [html.replace('Go to the selected A3</a>.', 'Go to the selected A3</a>. A3 is now live on the website.'), /no adoption, rollout or clearance claim/]
  };
  for (const [what, [bad, why]] of Object.entries(pages)) {
    assert.notEqual(bad, html, what + ' changed the page');
    assert.throws(() => checkSelection(bad), (e) => { assert.match(e.message, why, what); return true; }, what);
  }
});
