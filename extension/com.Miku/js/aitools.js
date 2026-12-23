(function () {
  var $ = function (id) { return document.getElementById(id); };
  var PAGES = { autobeat: 'page-autobeat', captions: 'page-captions', vocals: 'page-vocalremover', lalal: 'page-lalal' };
  var current = 'autobeat', switching = false;
  var bar = $('bottom-nav');
  var oldBtn = bar.querySelector('.nav-btn[data-page="vocalremover"]');
  var aiBtn = document.createElement('button');
  aiBtn.className = 'nav-btn'; aiBtn.title = 'AI Tools';
  aiBtn.innerHTML = '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" /><path d="M20 3v4" /><path d="M22 5h-4" /><path d="M4 17v2" /><path d="M5 18H3" /></svg><span>AI Tools</span>';
  bar.insertBefore(aiBtn, oldBtn);

  /* AI Tools follows the order and visibility chosen in Settings > Tabs */
  function follow() {
    if (aiBtn.nextElementSibling !== oldBtn) bar.insertBefore(aiBtn, oldBtn);
    if (aiBtn.hidden !== oldBtn.hidden) aiBtn.hidden = oldBtn.hidden;
  }
  new MutationObserver(follow).observe(bar, { childList: true });
  new MutationObserver(follow).observe(oldBtn, { attributes: true, attributeFilter: ['hidden'] });
  function renameRow() {
    [].forEach.call(document.querySelectorAll('#tab-list span'), function (s) { if (s.textContent === 'Vocal Remover') s.textContent = 'AI Tools'; });
  }
  new MutationObserver(renameRow).observe($('tab-list'), { childList: true, subtree: true });

  /* LALAL.AI has its own page, so switching to it animates like the others */
  var page = document.createElement('div');
  page.className = 'page'; page.id = 'page-lalal'; page.hidden = true;
  $('page-vocalremover').parentNode.appendChild(page);

  /* One shared sub-tab bar: visible only while an AI page is shown */
  function syncNav() {
    $('ai-nav').hidden = Object.keys(PAGES).every(function (k) { return $(PAGES[k]).hidden; });
  }
  Object.keys(PAGES).forEach(function (k) {
    new MutationObserver(syncNav).observe($(PAGES[k]), { attributes: true, attributeFilter: ['hidden'] });
  });

  function open(name) {
    current = name;
    var target = PAGES[name];
    /* lets main.js leave its current page and run its dependency checks */
    var hidden = bar.querySelector('.nav-btn[data-page="' + (name === 'lalal' ? 'vocalremover' : target.slice(5)) + '"]');
    switching = true; hidden.click(); switching = false;
    [].forEach.call(document.querySelectorAll('#ai-nav .chip'), function (b) { b.classList.toggle('active', b.dataset.ai === name); });
    [].forEach.call(document.querySelectorAll('.page'), function (p) {
      p.hidden = p.id !== target; p.classList.toggle('active', p.id === target);
    });
    syncNav();
    [].forEach.call(bar.querySelectorAll('.nav-btn'), function (b) { b.classList.toggle('active', b === aiBtn); });
    $('page-title').textContent = 'AI Tools';
  }
  aiBtn.addEventListener('click', function () { open(current); });
  [].forEach.call(document.querySelectorAll('#ai-nav .chip'), function (b) {
    b.addEventListener('click', function () { if (b.dataset.ai !== current || $(PAGES[current]).hidden) open(b.dataset.ai); });
  });
  bar.addEventListener('click', function (e) {
    var b = e.target.closest('.nav-btn');
    if (!b || b === aiBtn || switching) return;
    aiBtn.classList.remove('active');
    Object.keys(PAGES).forEach(function (k) {
      if (PAGES[k] !== 'page-' + b.dataset.page) { $(PAGES[k]).hidden = true; $(PAGES[k]).classList.remove('active'); }
    });
  });
})();

/* Text : un GIF tourne sans arret, on montre sa premiere image et on ne l'anime qu'au survol */
(function () {
  var box = document.getElementById('mk-mine');
  if (!box) return;
  function freeze(img) {
    var gif = img.getAttribute('src') || '';
    if (img.dataset.gif || !/\.gif(\?.*)?$/i.test(gif)) return;
    img.dataset.gif = gif;
    var probe = new Image();
    probe.onload = function () {
      var c = document.createElement('canvas'), k = Math.min(1, 240 / probe.width);
      c.width = probe.width * k; c.height = probe.height * k;
      c.getContext('2d').drawImage(probe, 0, 0, c.width, c.height);
      var still;
      try { still = c.toDataURL(); } catch (e) { return; }
      img.src = still;
      var tile = img.closest('.mk-tile') || img;
      tile.addEventListener('mouseenter', function () { img.src = gif; });
      tile.addEventListener('mouseleave', function () { img.src = still; });
    };
    probe.src = gif;
  }
  new MutationObserver(function () { [].forEach.call(box.querySelectorAll('img'), freeze); })
    .observe(box, { childList: true, subtree: true });
})();
