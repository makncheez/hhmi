/* Image slider (.is): one image at a time with previous/next arrows, counter and caption, like the photo viewer (.lc-modal).
   Loops at both ends. Left/right arrow keys work while focus is inside; on touch screens, swipe. Works for any number on a page.
   Caption = data-cap on each .is-shot. */
document.querySelectorAll('.is').forEach(function (root) {
  var shots = root.querySelectorAll('.is-shot'), count = root.querySelector('.lc-count'), text = root.querySelector('.lc-text');
  var stage = root.querySelector('.is-stage'), cur = 0, startX = null, startY = 0;
  function show(i) {
    shots[cur].classList.remove('is-on');
    cur = (i + shots.length) % shots.length;
    shots[cur].classList.add('is-on');
    count.textContent = (cur + 1) + ' / ' + shots.length;
    text.textContent = shots[cur].dataset.cap || '';
  }
  root.querySelector('.lc-prev').addEventListener('click', function () { show(cur - 1); });
  root.querySelector('.lc-next').addEventListener('click', function () { show(cur + 1); });
  root.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') show(cur - 1);
    if (e.key === 'ArrowRight') show(cur + 1);
  });
  stage.addEventListener('dragstart', function (e) { e.preventDefault(); });
  stage.addEventListener('pointerdown', function (e) { if (e.isPrimary) { startX = e.clientX; startY = e.clientY; } });
  addEventListener('pointerup', function (e) {
    if (startX === null || !e.isPrimary) return;
    var dx = e.clientX - startX, dy = e.clientY - startY; startX = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) show(cur + (dx < 0 ? 1 : -1));
  });
  addEventListener('pointercancel', function () { startX = null; });
});
