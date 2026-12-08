/* Stay Connected. Desktop (mouse): opens on hover, closes when the pointer
   leaves. Touch screens: a tap opens it; a tap outside closes it. Keyboard:
   Enter opens; Esc or tabbing out closes. */
(function () {
  var box = document.getElementById('nlx'); if (!box) return;
  var btn = box.querySelector('.nlx-label');
  function set(on) {
    if (box.classList.contains('is-open') === on) return;
    box.classList.toggle('is-open', on);
    btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    box.dispatchEvent(new Event(on ? 'deco:start' : 'deco:stop'));   // colour bars shuffle while open
  }
  var hover = matchMedia('(hover: hover) and (pointer: fine)'), leaveT;
  btn.addEventListener('click', function () {
    if (hover.matches && box.classList.contains('is-open')) return;   // mouse: hover already opened it
    set(!box.classList.contains('is-open'));
  });
  box.addEventListener('mouseenter', function () { if (hover.matches) { clearTimeout(leaveT); set(true); } });
  box.addEventListener('mouseleave', function () {
    if (hover.matches) leaveT = setTimeout(function () { if (!box.contains(document.activeElement) || !document.activeElement.matches(':focus-visible')) set(false); }, 150);
  });
  box.addEventListener('focusout', function (e) { if (!box.contains(e.relatedTarget) && e.relatedTarget) set(false); });
  document.addEventListener('pointerdown', function (e) {   // pointerdown: iOS doesn't send clicks from plain areas
    if (box.contains(e.target)) return;
    set(false);
    if (box.contains(document.activeElement)) document.activeElement.blur();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && box.classList.contains('is-open')) { set(false); btn.focus(); } });
})();
