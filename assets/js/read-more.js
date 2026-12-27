/* Read More button (.mj-more + .mj-extra in hhmi.css): opens and closes its extra paragraphs, and switches the label
   to "Read Less". The button's aria-controls names the .mj-extra to open. Works for every .mj-more on the page. */
document.querySelectorAll('button.mj-more').forEach(function (btn) {
  var panel = document.getElementById(btn.getAttribute('aria-controls'));
  if (!panel) return;
  panel.inert = true;                                   // hidden text is skipped while closed
  btn.addEventListener('click', function () {
    var open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    panel.classList.toggle('is-open', open);
    panel.inert = !open;
    btn.querySelector('.mj-more-label').textContent = open ? 'Read Less' : 'Read More';
  });
});
