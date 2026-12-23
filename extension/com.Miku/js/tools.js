(function () {
var ICONS = {"star": "<path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z\" />", "type": "<polyline points=\"4 7 4 4 20 4 20 7\" /><line x1=\"9\" x2=\"15\" y1=\"20\" y2=\"20\" /><line x1=\"12\" x2=\"12\" y1=\"4\" y2=\"20\" />", "palette": "<circle cx=\"13.5\" cy=\"6.5\" r=\".5\" fill=\"currentColor\" /><circle cx=\"17.5\" cy=\"10.5\" r=\".5\" fill=\"currentColor\" /><circle cx=\"8.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\" /><circle cx=\"6.5\" cy=\"12.5\" r=\".5\" fill=\"currentColor\" /><path d=\"M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z\" />", "text-cursor-input": "<path d=\"M5 4h1a3 3 0 0 1 3 3 3 3 0 0 1 3-3h1\" /><path d=\"M13 20h-1a3 3 0 0 1-3-3 3 3 0 0 1-3 3H5\" /><path d=\"M5 16H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h1\" /><path d=\"M13 8h7a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-7\" /><path d=\"M9 7v10\" />", "plus": "<path d=\"M5 12h14\" /><path d=\"M12 5v14\" />", "upload": "<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\" /><polyline points=\"17 8 12 3 7 8\" /><line x1=\"12\" x2=\"12\" y1=\"3\" y2=\"15\" />", "pipette": "<path d=\"m2 22 1-1h3l9-9\" /><path d=\"M3 21v-3l9-9\" /><path d=\"m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z\" />", "trash-2": "<path d=\"M3 6h18\" /><path d=\"M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6\" /><path d=\"M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2\" /><line x1=\"10\" x2=\"10\" y1=\"11\" y2=\"17\" /><line x1=\"14\" x2=\"14\" y1=\"11\" y2=\"17\" />"};
function icon(n, c) { return '<svg class="' + (c || 'mk-ic') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICONS[n] + '</svg>'; }
var $ = function (id) { return document.getElementById(id); };
function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
function toast(m) { $('mk-msg').textContent = m; $('mk-msg').classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { $('mk-msg').classList.remove('on'); }, 3500); }
function jsx(fn, args, cb) {
  window.__adobe_cep__.evalScript(fn + '(' + (args || []).map(function (a) { return JSON.stringify(a); }).join(',') + ')', function (r) {
    r = String(r || '');
    if (r.indexOf('ERROR:') === 0 || r === 'EvalScript error.') return toast(r.replace('ERROR:', ''));
    if (cb) cb(r);
  });
}
function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} return null; }
document.body.appendChild(el('div', '', '')).id = 'mk-msg';

/* Palette + rename, inside Utils */
var pal = el('div', 'card', '<div class="settings-section-title">' + icon('palette') + ' Palette</div><div id="mk-sw"></div><div class="field-input-row"><input id="mk-hex" class="ai-input" placeholder="#A8A2D8" maxlength="7"><button class="mk-btn" id="mk-add" title="Add color">' + icon('plus') + '</button><button class="mk-btn" id="mk-pick" title="Take color from selected layer">' + icon('pipette') + '</button></div><div class="whisper-hint">Click a color to apply it. Right-click to remove it.</div>');
var ren = el('div', 'card', '<div class="settings-section-title">' + icon('text-cursor-input') + ' Bulk rename</div><input id="mk-base" class="ai-input" placeholder="New name, # = number (ex: Shot ##)"><input id="mk-find" class="ai-input" placeholder="Or find..."><input id="mk-rep" class="ai-input" placeholder="...replace with"><div class="action-row"><button class="download-btn" id="mk-ren">' + icon('text-cursor-input') + '<span>Rename selected layers</span></button></div>');
$('page-utils').appendChild(ren); $('page-utils').appendChild(pal);
var colors = store('mk-colors') || ['#A8A2D8', '#FFFFFF', '#101014'];
function drawColors() {
  $('mk-sw').innerHTML = '';
  colors.forEach(function (c, i) {
    var b = el('button', 'mk-swatch'); b.style.background = c; b.title = c;
    b.onclick = function () { jsx('Miku_applyColor', [c], toast); };
    b.oncontextmenu = function (e) { e.preventDefault(); colors.splice(i, 1); store('mk-colors', colors); drawColors(); };
    $('mk-sw').appendChild(b);
  });
}
function addColor(c) { if (!/^#[0-9a-f]{6}$/i.test(c)) return toast('Use a color like #A8A2D8'); colors.push(c.toUpperCase()); store('mk-colors', colors); drawColors(); }
$('mk-add').onclick = function () { addColor($('mk-hex').value.trim()); };
$('mk-pick').onclick = function () { jsx('Miku_pickColor', [], addColor); };
$('mk-ren').onclick = function () { jsx('Miku_bulkRename', [$('mk-base').value, $('mk-find').value, $('mk-rep').value], toast); };
drawColors();

/* Animated text library */
var page = el('div', 'page', '<div class="card"><input id="mk-text" class="ai-input" placeholder="Your text (empty = animate selected layers)"><div id="mk-anims"></div></div><div class="card"><div class="settings-section-title">My animations</div><button class="secondary-btn" id="mk-import">' + icon('upload') + ' Import .ffx presets</button><div class="whisper-hint">A .gif or .png with the same name, next to the .ffx, becomes its preview.</div><div id="mk-mine"></div></div>');
page.id = 'page-textlib'; page.hidden = true;
$('page-utils').parentNode.appendChild(page);
function tile(name, demo, click) {
  var b = el('button', 'mk-tile'); b.appendChild(demo); var n = el('span'); n.textContent = name; b.appendChild(n); b.onclick = click;
  var favs = store('mk-favs') || [], on = favs.indexOf(name) >= 0, st = el('i', 'mk-star' + (on ? ' on' : ''), icon('star'));
  st.title = 'Favorite'; b.style.order = on ? -1 : 0;
  st.onclick = function (e) {
    e.stopPropagation(); var f = store('mk-favs') || [], i = f.indexOf(name);
    if (i < 0) f.push(name); else f.splice(i, 1);
    store('mk-favs', f); st.classList.toggle('on', i < 0); b.style.order = i < 0 ? -1 : 0;
  };
  b.appendChild(st); return b;
}
[['pop', 'Pop'], ['slide', 'Slide up'], ['fade', 'Fade in'], ['type', 'Typewriter'], ['blur', 'Blur in']].forEach(function (a) {
  $('mk-anims').appendChild(tile(a[1], el('b', 'mk-demo mk-' + a[0], 'Miku'), function () { jsx('Miku_textAnim', [a[0], $('mk-text').value], toast); }));
});
function drawMine() {
  jsx('Miku_listAnims', [], function (r) {
    $('mk-mine').innerHTML = '';
    r.split('\n').filter(Boolean).forEach(function (line) {
      var p = line.split('|'), demo;
      if (p[2]) { demo = el('img', 'mk-demo'); demo.src = encodeURI('file:///' + p[2].replace(/\\/g, '/').replace(/^\//, '')).replace(/#/g, '%23'); }
      else { demo = el('b', 'mk-demo', icon('type')); }
      var t = tile(p[0], demo, function () { jsx('Miku_applyAnim', [p[1], $('mk-text').value], toast); });
      var del = el('i', 'mk-del', icon('trash-2')); del.title = 'Remove';
      del.onclick = function (e) {
        e.stopPropagation();
        if (!del.armed) { del.armed = true; del.classList.add('armed'); toast('Click the trash again to delete ' + p[0]); setTimeout(function () { del.armed = false; del.classList.remove('armed'); }, 3000); return; }
        jsx('Miku_removeAnim', [p[1]], drawMine);
      };
      t.appendChild(del); $('mk-mine').appendChild(t);
    });
  });
}
$('mk-import').onclick = function () { jsx('Miku_importAnims', [], function (r) { toast(r); drawMine(); }); };

var bar = document.querySelector('.nav-btn[data-page="utils"]').parentNode;
function navBtn(title, ic) { var b = el('button', 'nav-btn', icon(ic, 'nav-icon') + '<span>' + title + '</span>'); b.title = title; bar.insertBefore(b, document.querySelector('.nav-btn[data-page="settings"]')); return b; }
var textBtn = navBtn('Text', 'type');
textBtn.onclick = function () {
  [].forEach.call(document.querySelectorAll('.page'), function (p) { p.hidden = p !== page; p.classList.toggle('active', p === page); });
  [].forEach.call(document.querySelectorAll('.nav-btn'), function (b) { b.classList.toggle('active', b === textBtn); });
  $('page-title').textContent = 'Text'; $('add-nav').hidden = true; drawMine();
};
bar.addEventListener('click', function (e) {
  var b = e.target.closest('.nav-btn');
  if (!b || b === textBtn) return;
  page.hidden = true; page.classList.remove('active'); textBtn.classList.remove('active');
  if (b.dataset.page && $('page-' + b.dataset.page)) $('page-' + b.dataset.page).hidden = false;
});

})();
