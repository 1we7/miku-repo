// Charge le code After Effects de Miku avec un chemin absolu, avant tout autre appel.
(function () {
  'use strict';
  var cs = new CSInterface();
  var base = cs.getSystemPath(SystemPath.EXTENSION) + '/jsx/Miku.';
  cs.evalScript('try { var f = new File(' + JSON.stringify(base + 'jsxbin') + '); $.evalFile(f.exists ? f : new File(' + JSON.stringify(base + 'jsx') + ')); typeof Miku_getSettings; } ' +
    'catch (e) { "ERROR: " + e.toString() + " | " + e.fileName + " | line " + e.line; }', function (r) {
    if (r === 'function') return;
    function show() {
      var box = document.createElement('div');
      box.style.cssText = 'position:fixed;left:8px;right:8px;top:8px;z-index:99;padding:10px;border-radius:10px;background:#7a2233;color:#fff;font-size:11px;word-break:break-word';
      box.textContent = 'Miku could not load its After Effects code: ' + (r || 'no answer') + ' (click to close)';
      box.onclick = function () { box.remove(); };
      document.body.appendChild(box);
    }
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
  });
}());
