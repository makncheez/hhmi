/* Side panel (.lmodal, .lm-* in hhmi.css; frame in _includes/side-panel.html). Same look and behaviour as the
   Senior Leadership panel. To use it on a page:
     1. {% include side-panel.html %} inside <main>, and this script.
     2. One <template id="panel-SLUG"> per panel, holding what goes in the panel body: .lm-head, .lm-bio, .lm-sec ...
        Put an empty <div class="lm-actions"></div> under the title for the copy-link and open-page buttons.
        Optional: data-url="https://..." on the template shows the "open the full page" button.
     3. data-panel="SLUG" on every button that opens it.
   page.html#SLUG opens that panel directly. Close: X, Esc or a click on the dimmed page. */
(function () {
  var dlg = document.getElementById('sidePanel');
  if (!dlg || !dlg.showModal) return;
  var body = dlg.querySelector('.lm-body'), ext = dlg.querySelector('.lm-ext');
  var copyBtn = dlg.querySelector('.lm-copy'), copyStatus = dlg.querySelector('.lm-copy-status');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, opener = null, copyTimer = 0, closeTimer = 0;

  function tpl(slug) { return slug ? document.getElementById('panel-' + slug) : null; }
  function render(slug) {
    var t = tpl(slug);
    body.replaceChildren(t.content.cloneNode(true));
    var name = body.querySelector('.lm-name'); if (name) name.id = 'lmName';      // names the dialog
    var actions = body.querySelector('.lm-actions'); if (actions) actions.append(copyBtn, copyStatus, ext);
    ext.hidden = !t.dataset.url;
    if (t.dataset.url) ext.href = t.dataset.url;
    copyBtn.dataset.url = location.href.split('#')[0] + '#' + slug;
    copyBtn.classList.remove('is-copied'); copyStatus.textContent = '';
    var row = body.querySelector('.lm-stories'); if (row) dragScroll(row);
  }
  function open(slug, btn) {
    clearTimeout(closeTimer);
    render(slug); opener = btn;
    history.replaceState(null, '', '#' + slug);                   // the address bar shows this panel's link
    document.documentElement.classList.add('lm-open');
    if (!dlg.open) dlg.showModal();
    dlg.focus({ preventScroll: true }); dlg.scrollTop = 0;        // focus the panel, not the X
    requestAnimationFrame(function () { requestAnimationFrame(function () { dlg.classList.add('is-in'); }); });
  }
  function close() {
    if (!dlg.open) return;
    dlg.classList.remove('is-in');
    function done() {
      dlg.close(); document.documentElement.classList.remove('lm-open');
      if (tpl(location.hash.slice(1))) history.replaceState(null, '', location.pathname + location.search);
      if (opener) opener.focus({ preventScroll: true });
    }
    clearTimeout(closeTimer);
    if (reduce) done(); else closeTimer = setTimeout(done, 450);
  }

  document.querySelectorAll('[data-panel]').forEach(function (btn) {
    btn.addEventListener('click', function () { if (tpl(btn.dataset.panel)) open(btn.dataset.panel, btn); });
  });
  dlg.querySelector('.lm-close:not(.lm-copy):not(.lm-ext)').addEventListener('click', close);
  dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); });          // Esc
  dlg.addEventListener('click', function (e) {                                            // click on the dimmed page
    if (e.target === dlg && e.clientX < dlg.getBoundingClientRect().left) close();
  });

  // Arriving with (or changing to) #slug opens that panel.
  function fromHash() {
    var slug = location.hash.slice(1); if (!tpl(slug)) return;
    if (dlg.open) { render(slug); dlg.scrollTop = 0; return; }
    var btn = document.querySelector('[data-panel="' + slug + '"]');
    if (btn) (btn.closest('section') || btn).scrollIntoView();                            // its section sits behind the panel
    open(slug, btn);
  }
  addEventListener('hashchange', fromHash);
  if (document.readyState === 'complete') fromHash(); else addEventListener('load', fromHash);

  // Copy link: puts the panel's link on the clipboard and shows a tick for 1.5s.
  copyBtn.addEventListener('click', function () {
    var url = copyBtn.dataset.url;
    function done() {
      copyBtn.classList.add('is-copied'); copyStatus.textContent = 'Link copied';
      clearTimeout(copyTimer);
      copyTimer = setTimeout(function () { copyBtn.classList.remove('is-copied'); copyStatus.textContent = ''; }, 1500);
    }
    function fallback() {                                          // older browsers / blocked clipboard API
      var t = document.createElement('textarea'); t.value = url; t.setAttribute('readonly', '');
      t.style.position = 'fixed'; t.style.opacity = '0'; dlg.appendChild(t); t.select();
      try { if (document.execCommand('copy')) done(); } catch (e) {}
      t.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, fallback); else fallback();
  });

  // Related Stories: mouse drag scrolls the row sideways (touch and trackpad scroll natively).
  function dragScroll(el) {
    var x0 = null, left0 = 0, moved = false;
    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      x0 = e.clientX; left0 = el.scrollLeft; moved = false;
    });
    el.addEventListener('pointermove', function (e) {
      if (x0 === null) return;
      if (!moved && Math.abs(e.clientX - x0) > 5) { moved = true; el.classList.add('is-dragging'); el.setPointerCapture(e.pointerId); }
      if (moved) el.scrollLeft = left0 - (e.clientX - x0);
    });
    function end() {
      if (x0 === null) return;
      x0 = null;
      if (!moved) return;
      var l = el.scrollLeft; el.classList.remove('is-dragging'); el.scrollLeft = l;       // settle onto the nearest card
      var max = el.scrollWidth - el.clientWidth, stops = [max];
      for (var x = 0; x < max; x += 250) stops.push(x);
      el.scrollTo({ left: stops.reduce(function (a, b) { return Math.abs(b - l) < Math.abs(a - l) ? b : a; }), behavior: reduce ? 'auto' : 'smooth' });
    }
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
  }
})();
