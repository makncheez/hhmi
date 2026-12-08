  /* Touch screens: a tap toggles the H; tapping anywhere else turns it back */
  (function () {
    var btn = document.querySelector('.explore');
    btn.addEventListener('pointerup', function (e) {
      if (e.pointerType !== 'mouse') btn.classList.toggle('is-h');
    });
    document.addEventListener('pointerdown', function (e) {
      if (!btn.contains(e.target)) btn.classList.remove('is-h');
    });
  })();


/* Sidebar menu: Explore opens it instantly;
   H button, Esc or a click on the dimmed page closes it. "Main" slides
   the main menu in from the left. The switch turns the
   sidebar light; the choice is remembered in this browser. */
(function () {
  var dlg = document.getElementById('smenu'), btn = document.querySelector('.explore');
  if (!dlg || !btn) return;
  var mode = dlg.querySelector('.sm-mode');
  function setLight(on) { dlg.classList.toggle('is-light', on); mode.setAttribute('aria-checked', on ? 'true' : 'false'); }
  try { setLight(localStorage.getItem('hhmiMenuLight') === '1'); } catch (e) {}
  mode.addEventListener('click', function () {
    var on = mode.getAttribute('aria-checked') !== 'true';
    setLight(on);
    try { localStorage.setItem('hhmiMenuLight', on ? '1' : '0'); } catch (e) {}
  });
  var closeBtn = dlg.querySelector('.sm-close'), top = dlg.querySelector('.sm-top');
  // Put the close H exactly where the header's Explore icon is; centre the
  // switch on the same line.
  function place() {
    var r = btn.querySelector('.explore-icon').getBoundingClientRect(), d = dlg.getBoundingClientRect();
    closeBtn.style.left = r.left + 'px';
    closeBtn.style.top = r.top + 'px';
    top.style.height = (2 * (r.top + r.height / 2 - d.top)) + 'px';
  }
  window.addEventListener('resize', function () { if (dlg.open) place(); });
  var fadeT, still = matchMedia('(prefers-reduced-motion: reduce)');
  function open() {
    if (fadeT) { clearTimeout(fadeT); fadeT = 0; dlg.classList.add('is-in'); btn.setAttribute('aria-expanded', 'true'); return; }   // reopened mid fade-out
    if (dlg.open) return;
    document.documentElement.classList.add('sm-open');   // lock first, then measure
    dlg.showModal();
    place();
    dlg.offsetWidth;                                       // commit opacity 0 so the fade-in runs
    dlg.classList.add('is-in');
    btn.setAttribute('aria-expanded', 'true');
  }
  function close() {
    if (!dlg.open || fadeT) return;
    dlg.classList.remove('is-in');                         // fade out, then actually close
    btn.setAttribute('aria-expanded', 'false');
    fadeT = setTimeout(function () {
      fadeT = 0;
      dlg.close();
      document.documentElement.classList.remove('sm-open');
      btn.classList.remove('is-h');
      btn.focus({ preventScroll: true });
    }, still.matches ? 0 : 300);
  }
  btn.addEventListener('click', open);
  dlg.querySelector('.sm-close').addEventListener('click', close);
  dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
  dlg.addEventListener('click', function (e) {
    if (e.target !== dlg) return;
    var r = dlg.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  });
  // Two panels: Janelia (default) and Main. "Main" slides the main panel in
  // from the left; "Back" (same spot) slides back. The stage
  // takes the height of the panel showing, so News & Updates follows it.
  var stage = dlg.querySelector('.sm-stage'), mainP = dlg.querySelector('.sm-panel--main'), jrcP = dlg.querySelector('.sm-panel--jrc');
  var mainBtn = dlg.querySelector('.sm-main:not(.sm-back)'), backBtn = dlg.querySelector('.sm-back');
  function fit() { stage.style.height = (dlg.classList.contains('is-main') ? mainP : jrcP).offsetHeight + 'px'; }
  function show(main, focus) {
    dlg.classList.toggle('is-main', main);
    mainP.inert = !main; jrcP.inert = main;
    mainBtn.hidden = main; backBtn.hidden = !main;
    fit();
    if (focus) (main ? backBtn : mainBtn).focus({ preventScroll: true });
  }
  mainBtn.addEventListener('click', function () { show(true, true); });
  backBtn.addEventListener('click', function () { show(false, true); });
  window.addEventListener('resize', function () { if (dlg.open) fit(); });
  btn.addEventListener('click', function () {   // always opens fresh: Janelia panel, every section collapsed
    [].forEach.call(dlg.querySelectorAll('.sm-row[aria-controls]'), function (row) {
      row.setAttribute('aria-expanded', 'false');
      document.getElementById(row.getAttribute('aria-controls')).hidden = true;
    });
    show(false, false);
  });
  [].forEach.call(dlg.querySelectorAll('.sm-row[aria-controls]'), function (row) {
    var sub = document.getElementById(row.getAttribute('aria-controls'));
    row.addEventListener('click', function () {
      var on = row.getAttribute('aria-expanded') !== 'true';
      row.setAttribute('aria-expanded', on ? 'true' : 'false');
      sub.hidden = !on;
      fit();
    });
  });
})();
