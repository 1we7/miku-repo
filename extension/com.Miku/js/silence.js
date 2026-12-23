(function () {
var ICON = '<svg class="mk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + "<circle cx=\"6\" cy=\"6\" r=\"3\" /><path d=\"M8.12 8.12 12 12\" /><path d=\"M20 4 8.12 15.88\" /><circle cx=\"6\" cy=\"18\" r=\"3\" /><path d=\"M14.8 14.8 20 20\" />" + '</svg>';
var $ = function (id) { return document.getElementById(id); };
var card = document.createElement('div'); card.className = 'card';
function num(id, label, value, step) { return '<label class="sil-row"><span>' + label + '</span><input type="number" class="ai-input" id="' + id + '" value="' + value + '" step="' + step + '"></label>'; }
card.innerHTML = '<div class="settings-section-title">' + ICON + ' Cut silences</div>' +
  '<div class="sil-presets"><button class="tab-btn" data-p="-40,0.5,0.1">Clean voice</button><button class="tab-btn" data-p="-28,0.4,0.08">Noisy mic</button><button class="tab-btn" data-p="-33,0.2,0.04">TikTok pace</button></div>' +
  num('sil-db', 'Silence below (dB)', -35, 1) + num('sil-min', 'Minimum silence (s)', 0.4, 0.1) + num('sil-pad', 'Margin around voice (s)', 0.08, 0.02) +
  '<label class="sil-row"><span>Close the gaps</span><input type="checkbox" id="sil-close" checked></label>' +
  '<div class="action-row"><button class="download-btn" id="sil-go">' + ICON + '<span id="sil-label">Preview cuts</span></button></div>' +
  '<div class="whisper-hint">Needs FFmpeg. The original layer is kept, only turned off.</div><div class="detail-label" id="sil-status">Ready</div>';
var page = $('page-utils'); page.insertBefore(card, $('mk-ren').closest('.card'));
var timer = null, ready = false;
function status(s) { $('sil-status').textContent = s; }
function label() { $('sil-label').textContent = ready ? 'Cut now' : 'Preview cuts'; }
function done(s) { clearInterval(timer); timer = null; $('sil-go').disabled = false; label(); status(s); }
function run(code, cb) { window.__adobe_cep__.evalScript(code, function (r) { cb(String(r || '')); }); }
function reset() { ready = false; label(); status('Ready'); }
[].forEach.call(card.querySelectorAll('[data-p]'), function (b) {
  b.onclick = function () {
    var v = b.getAttribute('data-p').split(','); $('sil-db').value = v[0]; $('sil-min').value = v[1]; $('sil-pad').value = v[2];
    [].forEach.call(card.querySelectorAll('[data-p]'), function (x) { x.classList.toggle('active', x === b); }); reset();
  };
});
['sil-db', 'sil-min', 'sil-pad', 'sil-close'].forEach(function (id) { $(id).addEventListener('change', reset); });
$('sil-go').onclick = function () {
  var db = parseFloat($('sil-db').value), min = parseFloat($('sil-min').value), pad = parseFloat($('sil-pad').value), close = $('sil-close').checked;
  if (!(db < 0) || !(min > 0) || !(pad >= 0)) return status('Check the three values (dB must be negative).');
  $('sil-go').disabled = true;
  if (ready) { ready = false; return run('Miku_silencePoll(' + pad + ',' + close + ',true)', function (r) { done(r.replace('ERROR:', '')); }); }
  status('Listening to the audio...');
  run('Miku_silenceStart(' + db + ',' + min + ')', function (r) {
    if (r !== 'ok') return done(r.replace('ERROR:', '') || 'Could not start.');
    timer = setInterval(function () {
      run('Miku_silencePoll(' + pad + ',' + close + ',false)', function (res) {
        if (!timer || res === 'running') return;
        ready = res.indexOf('PREVIEW:') === 0;
        done(res.replace('ERROR:', '').replace('PREVIEW:', ''));
      });
    }, 1000);
  });
};
})();
