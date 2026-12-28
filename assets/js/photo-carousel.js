/* Photo carousel + viewer (.lc, .lc-modal in hhmi.css), from the Careers page. Used by tools-resources.html.
   Works for any number of .lc carousels on a page; they share one #lcModal viewer. */
/* Life at Janelia carousel motion. The track holds the photos twice, so
   shifting it by half its width looks identical; the position wraps within
   that range forever. It drifts left (one loop per 70s), and can be dragged
   with a mouse or swiped on touch, gliding briefly on release. A drag never
   counts as a click on a photo. Paused on hover, keyboard focus, while the
   viewer is open, off screen, or with reduced motion (drag still works). */
document.querySelectorAll('.lc').forEach(function (lc) {
  var track = lc.querySelector('.lc-track');
  if (!track) return;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var LOOP_S = +lc.dataset.loop || 70,   // seconds for half the track; data-loop on .lc changes it
      x = 0, half = 1, v = 0, last = 0, hover = false, visible = true;
  var down = null, dragging = false, moved = 0, lastMove = 0, lastX = 0, swallowClick = false;
  function measure() { half = track.scrollWidth / 2 || 1; }
  function wrap() { while (x <= -half) x += half; while (x > 0) x -= half; }
  function paint() { track.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)'; }
  // Keyboard focus pauses it: only when a photo was reached with Tab, not focus left behind by a click
  // or handed back when the viewer closes (even with Esc).
  var tabbed = false, keyIn = false;
  document.addEventListener('keydown', function (e) { if (e.key === 'Tab') tabbed = true; }, true);
  document.addEventListener('pointerdown', function () { tabbed = false; }, true);
  lc.addEventListener('focusin', function () { keyIn = tabbed; });
  lc.addEventListener('focusout', function (e) { if (!lc.contains(e.relatedTarget)) keyIn = false; });
  function keyFocus() { return keyIn && lc.contains(document.activeElement); }
  function paused() { return still || hover || keyFocus() || lc.classList.contains('is-paused') || !visible || document.hidden; }
  function tick(t) {
    var dt = last ? Math.min((t - last) / 1000, 0.05) : 0; last = t;
    if (!dragging) {
      if (Math.abs(v) > 0.02) { x += v * dt * 60; v *= Math.pow(0.92, dt * 60); }   // glide after a fling
      else { v = 0; if (!paused()) x -= half / LOOP_S * dt; }
      wrap(); paint();
    }
    requestAnimationFrame(tick);
  }
  lc.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    down = { x: e.clientX, y: e.clientY, pos: x, id: e.pointerId };
    moved = 0; v = 0; lastX = e.clientX; lastMove = performance.now();
  });
  lc.addEventListener('pointermove', function (e) {
    if (!down || e.pointerId !== down.id) return;
    var dx = e.clientX - down.x;
    if (!dragging) {
      if (Math.abs(dx) < 5) return;                      // small wobble: still a click
      if (Math.abs(e.clientY - down.y) > Math.abs(dx)) { down = null; return; }   // vertical: let the page scroll
      dragging = true; lc.classList.add('is-dragging');
      try { lc.setPointerCapture(e.pointerId); } catch (err) {}
    }
    var now = performance.now(), step = e.clientX - lastX;
    v = step / Math.max(now - lastMove, 1) * 16.7;      // px per frame, for the glide
    lastX = e.clientX; lastMove = now;
    moved = Math.abs(dx);
    x = down.pos + dx; wrap(); paint();
  });
  function end(e) {
    if (!down) return;
    if (dragging) { swallowClick = moved > 5; if (performance.now() - lastMove > 80) v = 0; }
    dragging = false; down = null; lc.classList.remove('is-dragging');
  }
  lc.addEventListener('pointerup', end);
  lc.addEventListener('pointercancel', end);
  lc.addEventListener('click', function (e) {             // a drag isn't a click on a photo
    if (swallowClick) { e.preventDefault(); e.stopImmediatePropagation(); swallowClick = false; }
  }, true);
  lc.addEventListener('mouseenter', function () { hover = true; });
  lc.addEventListener('mouseleave', function () { hover = false; });
  // keep a keyboard-focused photo on screen
  lc.addEventListener('focusin', function (e) {
    var r = e.target.getBoundingClientRect(), box = lc.getBoundingClientRect();
    if (r.left < box.left + 20) x += box.left + 20 - r.left;
    else if (r.right > box.right - 20) x -= r.right - (box.right - 20);
    wrap(); paint();
  });
  if (window.IntersectionObserver) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(lc);
  addEventListener('resize', function () { var f = x / half; measure(); x = f * half; wrap(); paint(); });
  measure(); requestAnimationFrame(tick);
});
/* Life at Janelia carousel: click a photo to open the viewer (caption,
   previous / next, Esc or click outside to close). The carousel pauses
   while the viewer is open. */
(function () {
  var dlg = document.getElementById('lcModal');
  if (!dlg || !dlg.showModal) return;
  var big = dlg.querySelector('.lc-big'), text = dlg.querySelector('.lc-text'), count = dlg.querySelector('.lc-count');
  var photos = [], cur = 0, opener = null, active = null;   // of the carousel whose photo was clicked
  function show(i) {
    cur = (i + photos.length) % photos.length;
    big.src = photos[cur].src; big.alt = photos[cur].alt;
    text.textContent = photos[cur].cap;
    count.textContent = (cur + 1) + ' / ' + photos.length;
  }
  document.querySelectorAll('.lc').forEach(function (lc) {
    var own = [].map.call(lc.querySelectorAll('.lc-open:not([aria-hidden])'), function (b) {   // caption and description sit on each photo's button
      return { src: b.querySelector('img').getAttribute('src'), cap: b.dataset.cap || '', alt: b.dataset.alt || '' };
    });
    lc.addEventListener('click', function (e) {
      var b = e.target.closest('.lc-open'); if (!b) return;
      photos = own; active = lc; opener = b; show(+b.dataset.i);
      lc.classList.add('is-paused'); dlg.showModal();
    });
  });
  dlg.querySelector('.lc-prev').addEventListener('click', function () { show(cur - 1); });
  dlg.querySelector('.lc-next').addEventListener('click', function () { show(cur + 1); });
  dlg.querySelector('.lc-close').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });   // backdrop
  dlg.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') show(cur - 1);
    if (e.key === 'ArrowRight') show(cur + 1);
  });
  dlg.addEventListener('close', function () {
    if (active) active.classList.remove('is-paused');
    if (opener && opener.getAttribute('tabindex') !== '-1') opener.focus();
  });
})();
