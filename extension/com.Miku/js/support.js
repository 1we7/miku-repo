(function () {
/* Fill in to turn on update notices: a public JSON file such as
   {"version": "2.8.0", "url": "https://..."} */
var UPDATE_URL = 'https://raw.githubusercontent.com/1we7/miku-repo/HEAD/version.json';
var WEBHOOK = ''; // keep it out of the public repository
var I = {"bug": "<path d=\"m8 2 1.88 1.88\" /><path d=\"M14.12 3.88 16 2\" /><path d=\"M9 7.13v-1a3.003 3.003 0 1 1 6 0v1\" /><path d=\"M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6\" /><path d=\"M12 20v-9\" /><path d=\"M6.53 9C4.6 8.8 3 7.1 3 5\" /><path d=\"M6 13H2\" /><path d=\"M3 21c0-2.1 1.7-3.9 3.8-4\" /><path d=\"M20.97 5c0 2.1-1.6 3.8-3.5 4\" /><path d=\"M22 13h-4\" /><path d=\"M17.2 17c2.1.1 3.8 1.9 3.8 4\" />", "eye": "<path d=\"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0\" /><circle cx=\"12\" cy=\"12\" r=\"3\" />", "x": "<path d=\"M18 6 6 18\" /><path d=\"m6 6 12 12\" />", "circle-arrow-up": "<circle cx=\"12\" cy=\"12\" r=\"10\" /><path d=\"m16 12-4-4-4 4\" /><path d=\"M12 16V8\" />", "send": "<path d=\"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z\" /><path d=\"m21.854 2.147-10.94 10.939\" />"};
function icon(n) { return '<svg class="mk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + I[n] + '</svg>'; }
var $ = function (id) { return document.getElementById(id); };
var lastErrors = [];
function note(e) { lastErrors.push(String(e).slice(0, 200)); if (lastErrors.length > 3) lastErrors.shift(); }
window.addEventListener('error', function (e) { note(e.message + ' (' + String(e.filename || '').split('/').pop() + ':' + e.lineno + ')'); });
window.addEventListener('unhandledrejection', function (e) { note(e.reason); });
try {
  var cep = window.__adobe_cep__, real = cep.evalScript.bind(cep);
  cep.evalScript = function (code, cb) {
    return real(code, function (r) { if (/^(ERROR:|EvalScript error)|^error\|/.test(String(r))) note(r); if (cb) cb(r); });
  };
} catch (e) {}
function version(cb) {
  var x = new XMLHttpRequest();
  x.onload = function () { var m = x.responseText.match(/ExtensionBundleVersion="([^"]+)"/); cb(m ? m[1] : '?'); };
  x.onerror = function () { cb('?'); };
  try { x.open('GET', 'CSXS/manifest.xml'); x.send(); } catch (e) { cb('?'); }
}
function scrub(s) { return String(s).replace(/([\/\\](?:Users|home)[\/\\])[^\/\\"']+/gi, '$1***'); }

/* Bug report, in Settings */
var card = document.createElement('div'); card.className = 'card';
card.innerHTML = '<div class="settings-section-title">' + icon('bug') + ' Report a bug</div>' +
  '<textarea id="bug-text" class="ai-input" rows="4" maxlength="900" placeholder="What did you do, and what happened?"></textarea>' +
  '<div class="action-row"><button class="download-btn" id="bug-send">' + icon('send') + '<span>Send report</span></button></div>' +
  '<div class="whisper-hint">Sends your message, the Miku, After Effects and system versions, and the last errors to the developer. Folder user names are hidden.</div><div class="detail-label" id="bug-status"></div>';
card.setAttribute('data-sec', 'system');
$('page-settings').insertBefore(card, $('settings-save'));
card.hidden = true;
$('bug-send').onclick = function () {
  var text = $('bug-text').value.trim(), status = $('bug-status');
  if (!WEBHOOK) { status.textContent = 'Bug reports are not set up in this build.'; return; }
  if (text.length < 10) { status.textContent = 'Describe the problem in a few words first.'; return; }
  var last = 0; try { last = +localStorage.getItem('miku-bug-time') || 0; } catch (e) {}
  if (Date.now() - last < 60000) { status.textContent = 'Please wait a minute before sending another report.'; return; }
  $('bug-send').disabled = true; status.textContent = 'Sending...';
  version(function (v) {
    var host = {}; try { host = JSON.parse(window.__adobe_cep__.getHostEnvironment()); } catch (e) {}
    var field = function (name, value, inline) { return { name: name, value: (scrub(value) || 'None').slice(0, 1000), inline: !!inline }; };
    var body = { username: 'Miku Bug Report', allowed_mentions: { parse: [] }, embeds: [{
      title: 'New bug report', color: 0xA8A2D8, description: scrub(text),
      fields: [field('Miku', v, true), field('After Effects', String(host.appVersion || '?'), true),
        field('System', /Mac/.test(navigator.userAgent) ? 'macOS' : 'Windows', true),
        field('Page', $('page-title') ? $('page-title').textContent : '', true),
        field('Last errors', lastErrors.join('\n'))],
      timestamp: new Date().toISOString() }] };
    fetch(WEBHOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        try { localStorage.setItem('miku-bug-time', Date.now()); } catch (e) {}
        $('bug-text').value = ''; status.textContent = 'Report sent, thank you!';
      })
      .catch(function (e) { status.textContent = 'Could not send (' + e.message + '). Check your connection.'; })
      .then(function () { $('bug-send').disabled = false; });
  });
};

/* Small, dismissible update notice */
function newer(a, b) {
  a = a.split('.'); b = b.split('.');
  for (var i = 0; i < 3; i++) if (+(a[i] || 0) !== +(b[i] || 0)) return +(a[i] || 0) > +(b[i] || 0);
  return false;
}
if (UPDATE_URL) version(function (mine) {
  fetch(UPDATE_URL, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (info) {
    var seen = ''; try { seen = localStorage.getItem('miku-update-seen'); } catch (e) {}
    if (mine === '?' || !/^\d+(\.\d+){0,2}$/.test(info.version) || !newer(info.version, mine) || seen === info.version) return;
    var pill = document.createElement('div'); pill.id = 'upd-pill';
    pill.innerHTML = icon('circle-arrow-up') + '<span></span><button title="Close">' + icon('x') + '</button>';
    pill.querySelector('span').textContent = 'Miku ' + info.version + ' is available';
    pill.querySelector('button').onclick = function (e) { e.stopPropagation(); pill.remove(); try { localStorage.setItem('miku-update-seen', info.version); } catch (err) {} };
    pill.onclick = function () {
      if (/^https:\/\/[^\s"']+$/.test(info.url)) window.__adobe_cep__.evalScript('Miku_openLink(' + JSON.stringify(info.url) + ')', function () {});
    };
    document.body.appendChild(pill);
  }).catch(function () {});
});
})();
