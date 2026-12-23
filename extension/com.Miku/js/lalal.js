(function () {
  var $ = function (id) { return document.getElementById(id); };
  /* Lucide icons: eye, folder-open, layers, trash-2 */
  var PATHS = {
    eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
    folder: '<path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"/>',
    layers: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><path d="M10 11v6"/><path d="M14 11v6"/>'
  };
  function btn(id, icon, title) {
    return '<button class="mk-btn" id="' + id + '" title="' + title + '" aria-label="' + title + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + PATHS[icon] + '</svg></button>';
  }
  function card(title, body) { return '<div class="card"><div class="settings-section-title">' + title + '</div>' + body + '</div>'; }
  function select(id, label, opts) {
    return '<div class="field-group" id="' + id + '-row"><label class="field-label">' + label + '</label><select id="' + id + '" class="quality-select">' +
      opts.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></div>';
  }
  function check(id, label) { return '<label class="check-row" id="' + id + '-row"><input type="checkbox" id="' + id + '"><span>' + label + '</span></label>'; }

  var STEMS = [['vocals', 'Vocals'], ['drum', 'Drums'], ['bass', 'Bass'], ['piano', 'Piano'], ['guitar', 'Guitar'], ['electric_guitar', 'Electric gtr'],
    ['acoustic_guitar', 'Acoustic gtr'], ['synthesizer', 'Synth'], ['strings', 'Strings'], ['wind', 'Wind']];
  /* Stems each model handles, from LALAL.AI's official API examples */
  var OLD = ['vocals', 'voice', 'drum', 'piano', 'bass', 'electric_guitar', 'acoustic_guitar'];
  var MODELS = {
    andromeda: ['vocals', 'voice', 'drum', 'piano', 'bass', 'guitar'], perseus: OLD, orion: OLD,
    phoenix: OLD.concat(['guitar', 'synthesizer', 'strings', 'wind']), lynx: ['voice'], cepheus: ['voice']
  };
  var OUTPUTS = {
    stems: [['both', 'Stem + everything else'], ['stem', 'Stem only'], ['back', 'Everything else only (ex: instrumental)']],
    music: [['back', 'Voice without music'], ['stem', 'Music only'], ['both', 'Both']],
    clean: [['stem', 'Clean voice'], ['back', 'Removed noise only'], ['both', 'Both']]
  };

  $('page-lalal').innerHTML =
    card('Account (your own LALAL.AI key)',
      '<div class="ll-row"><input type="password" id="ll-key" class="ai-input" placeholder="License key">' + btn('ll-eye', 'eye', 'Show or hide the key') + '</div>' +
      '<div class="ll-row"><button class="secondary-btn" id="ll-minutes">Check minutes left</button></div><div class="whisper-hint" id="ll-minutes-out">The key is stored unencrypted on this computer</div>') +
    card('Audio or video files',
      '<div class="ll-row">' + btn('ll-browse', 'folder', 'Browse files') + btn('ll-layer', 'layers', 'Use the selected layers') + btn('ll-clear', 'trash', 'Clear the list') + '</div>' +
      '<div class="ll-files" id="ll-files"></div>') +
    card('Processing',
      '<div class="chips" id="ll-op"><button class="chip" data-op="stems">Stems</button><button class="chip" data-op="clean">Clean voice</button><button class="chip" data-op="music">No music</button><button class="chip" data-op="voice">Change voice</button></div>' +
      '<div class="ll-stems" id="ll-stems">' + STEMS.map(function (s) { return '<button class="ll-stem" data-stem="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>' +
      '<div class="whisper-hint" id="ll-op-hint"></div>' +
      '<div class="ll-row" id="ll-voice-row"><select id="ll-voice" class="quality-select"><option value="ALEX_KAYE">ALEX_KAYE</option></select><button class="secondary-btn" id="ll-voices">Load voices</button></div>' +
      '<label class="slider-row" id="ll-accent-row"><span>Accent</span><input type="range" id="ll-accent" min="0" max="100" value="100"><output></output></label>' +
      select('ll-tonality', 'Pitch', [['source_file', 'Keep original pitch'], ['voice_pack', 'Match the new voice']]) +
      select('ll-output', 'Files to get', OUTPUTS.stems) +
      select('ll-extraction', 'Extraction', [['deep_extraction', 'Deep (more detail, may bleed)'], ['clear_cut', 'Clear cut (cleaner, less detail)']]) +
      select('ll-noise', 'Voice boost after cleaning', [['0', 'Mild'], ['1', 'Normal'], ['2', 'Aggressive']]) +
      select('ll-splitter', 'Model', [['auto', 'Auto']]) +
      check('ll-multivocal', 'Split lead and backing vocals') +
      check('ll-dereverb', 'Remove echo / reverb')) +
    card('After processing',
      check('ll-import', 'Add the results to the composition') +
      check('ll-delete', 'Delete the files from LALAL.AI servers')) +
    '<div class="action-row"><button class="download-btn" id="ll-start"><span>Process with LALAL.AI</span></button><button class="cancel-btn" id="ll-cancel" hidden><span>Cancel</span></button></div>' +
    '<div class="detail-label" id="ll-status">Ready</div>' +
    '<div class="whisper-hint">Files are uploaded to LALAL.AI and use your minutes (each stem counts)</div>';

  var saved = {};
  try { saved = JSON.parse(localStorage.getItem('mk-lalal')) || {}; } catch (e) {}
  var op = saved.op || 'stems', stems = saved.stems || ['vocals'], files = [], timer = null, running = false;
  var FIELDS = ['ll-tonality', 'll-extraction', 'll-noise', 'll-accent'];
  var CHECKS = ['ll-multivocal', 'll-dereverb', 'll-import', 'll-delete'];
  FIELDS.forEach(function (id) { if (saved[id] !== undefined) $(id).value = saved[id]; });
  if (saved['ll-noise'] === undefined) $('ll-noise').value = '1';
  CHECKS.forEach(function (id) { $(id).checked = saved[id] === undefined ? id === 'll-import' : saved[id]; });

  function save() {
    var s = { op: op, stems: stems, output: saved.output || {}, splitter: $('ll-splitter').value };
    FIELDS.forEach(function (id) { s[id] = $(id).value; });
    CHECKS.forEach(function (id) { s[id] = $(id).checked; });
    saved = s;
    try { localStorage.setItem('mk-lalal', JSON.stringify(s)); } catch (e) {}
  }
  function show(id, on) { $(id).hidden = !on; }
  function refresh() {
    [].forEach.call(document.querySelectorAll('#ll-op .chip'), function (b) { b.classList.toggle('active', b.dataset.op === op); });
    [].forEach.call(document.querySelectorAll('.ll-stem'), function (b) { b.classList.toggle('on', stems.indexOf(b.dataset.stem) >= 0); });
    show('ll-stems', op === 'stems');
    show('ll-extraction-row', op === 'stems');
    show('ll-multivocal-row', op === 'stems' && stems.indexOf('vocals') >= 0);
    show('ll-noise-row', op === 'clean');
    ['ll-voice-row', 'll-accent-row', 'll-tonality-row'].forEach(function (id) { show(id, op === 'voice'); });
    show('ll-output-row', op !== 'voice');
    show('ll-splitter-row', op !== 'music');
    $('ll-op-hint').textContent = { stems: 'Pick one or several instruments', clean: 'Keeps speech, removes noise (wind, crowd, office...)', music: 'Removes the background music behind a voice', voice: 'Turns the voice into a LALAL.AI voice pack' }[op];
    if (OUTPUTS[op]) {
      $('ll-output').innerHTML = OUTPUTS[op].map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('');
      $('ll-output').value = (saved.output || {})[op] || OUTPUTS[op][0][0];
    }
    var need = op === 'clean' ? ['voice'] : op === 'voice' ? ['vocals'] : stems;
    var names = ['auto'].concat(Object.keys(MODELS).filter(function (m) { return need.every(function (s) { return MODELS[m].indexOf(s) >= 0; }); }));
    var keep = $('ll-splitter').value !== 'auto' ? $('ll-splitter').value : saved.splitter;
    $('ll-splitter').innerHTML = names.map(function (n) { return '<option value="' + n + '">' + n.charAt(0).toUpperCase() + n.slice(1) + '</option>'; }).join('');
    $('ll-splitter').value = names.indexOf(keep) >= 0 ? keep : 'auto';
    $('ll-accent').parentNode.querySelector('output').textContent = $('ll-accent').value + '%';
  }
  [].forEach.call(document.querySelectorAll('#ll-op .chip'), function (b) { b.onclick = function () { op = b.dataset.op; refresh(); save(); }; });
  [].forEach.call(document.querySelectorAll('.ll-stem'), function (b) {
    b.onclick = function () {
      var i = stems.indexOf(b.dataset.stem);
      if (i < 0) stems.push(b.dataset.stem); else if (stems.length > 1) stems.splice(i, 1);
      refresh(); save();
    };
  });
  $('ll-output').onchange = function () { saved.output = saved.output || {}; saved.output[op] = this.value; save(); };
  $('page-lalal').addEventListener('change', function (e) { if (e.target.id !== 'll-output' && e.target.id !== 'll-key') save(); });
  $('ll-accent').oninput = function () { this.parentNode.querySelector('output').textContent = this.value + '%'; };

  function jsx(fn, args, cb) {
    window.__adobe_cep__.evalScript(fn + '(' + (args || []).map(function (a) { return JSON.stringify(a); }).join(',') + ')', function (r) {
      r = String(r === undefined || r === null ? '' : r);
      if (r.indexOf('ERROR:') === 0 || r === 'EvalScript error.') { busy(false); return status(r.replace('ERROR:', '')); }
      if (cb) cb(r);
    });
  }
  function status(s) { $('ll-status').textContent = s; }
  function busy(on) {
    running = on;
    ['ll-start', 'll-minutes', 'll-voices'].forEach(function (id) { $(id).disabled = on; });
    $('ll-cancel').hidden = !on;
    if (!on) { clearInterval(timer); timer = null; }
  }
  function drawFiles() {
    $('ll-files').textContent = '';
    if (!files.length) $('ll-files').textContent = 'No file selected';
    files.forEach(function (f) { var d = document.createElement('div'); d.textContent = f.replace(/^.*[\\\/]/, ''); d.title = f; $('ll-files').appendChild(d); });
  }
  function addFiles(r) {
    r.split('\n').filter(Boolean).forEach(function (f) { if (files.indexOf(f) < 0) files.push(f); });
    drawFiles();
  }

  function handle(res) {
    var lines = res.split('\n'), state = lines.shift(), msg = lines.shift();
    if (msg) status(msg);
    var voices = [];
    lines.forEach(function (l) {
      if (l.indexOf('MINUTES:') === 0) { var m = 'Minutes left: ' + l.slice(8); $('ll-minutes-out').textContent = m; status(m); }
      if (l.indexOf('VOICE:') === 0) voices.push(l.slice(6).split('|').map(decodeURIComponent));
    });
    if (voices.length) {
      var was = $('ll-voice').value;
      $('ll-voice').textContent = '';
      voices.forEach(function (v) { $('ll-voice').add(new Option(v[1], v[0])); });
      $('ll-voice').value = was;
      if ($('ll-voice').selectedIndex < 0) $('ll-voice').selectedIndex = 0;
      status(voices.length + ' voices loaded.');
    }
    if (state !== 'running') busy(false);
  }
  function watch() {
    busy(true);
    var waiting = false;
    timer = setInterval(function () {
      if (waiting) return;
      waiting = true;
      jsx('Miku_lalalPoll', [], function (r) { waiting = false; if (running) handle(r); });
    }, 1500);
  }
  function start(job) {
    var key = $('ll-key').value.trim();
    if (!key) return status('Enter your LALAL.AI key first.');
    var ext = decodeURIComponent(window.__adobe_cep__.getSystemPath('extension')).replace(/^file:\/{2,3}/, '');
    if (!/^[A-Za-z]:/.test(ext) && ext.charAt(0) !== '/') ext = '/' + ext;
    busy(true); status('Starting...');
    jsx('Miku_lalalStart', [ext, JSON.stringify(job), key, $('ll-import').checked ? '1' : ''], function (r) {
      if (r !== 'ok') { busy(false); return status(r || 'Could not start.'); }
      watch();
    });
  }

  $('ll-eye').onclick = function () { $('ll-key').type = $('ll-key').type === 'password' ? 'text' : 'password'; };
  $('ll-browse').onclick = function () { jsx('Miku_lalalPickFiles', [], addFiles); };
  $('ll-layer').onclick = function () { jsx('Miku_lalalLayerFiles', [], addFiles); };
  $('ll-clear').onclick = function () { files = []; drawFiles(); };
  $('ll-minutes').onclick = function () { start({ action: 'minutes' }); };
  $('ll-voices').onclick = function () { start({ action: 'voices' }); };
  $('ll-start').onclick = function () {
    if (!files.length) return status('Choose a file first.');
    start({
      action: 'process', files: files, op: op, stems: stems, output: $('ll-output').value, extraction: $('ll-extraction').value,
      splitter: $('ll-splitter').value, multivocal: $('ll-multivocal').checked && stems.indexOf('vocals') >= 0, dereverb: $('ll-dereverb').checked,
      noise: +$('ll-noise').value, voice: $('ll-voice').value, accent: $('ll-accent').value / 100, tonality: $('ll-tonality').value, remove: $('ll-delete').checked
    });
  };
  $('ll-cancel').onclick = function () { busy(false); status('Cancelling...'); jsx('Miku_lalalCancel', [], function () { status('Cancelled.'); }); };

  refresh(); drawFiles();
  jsx('Miku_lalalLoadKey', [], function (k) { $('ll-key').value = k; });
  /* resume a task if the panel was reopened while it was running */
  jsx('Miku_lalalBusy', [], function (r) { if (r === '1') watch(); });
})();
