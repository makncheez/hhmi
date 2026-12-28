/* Read More button (.mj-more + .mj-extra in hhmi.css): opens and closes its extra paragraphs, and switches the label
   to "Read Less". The button's aria-controls names the .mj-extra to open. Works for every button.mj-more on the page.
   Whole card as the button: put class="card-more" on a clear button over the card (see hhmi.css), with the
   visible "Read More" as a <span class="mj-more"> elsewhere in the card. A click anywhere on the card opens it. */
document.querySelectorAll('button.mj-more, button.card-more').forEach(function (btn) {
  var panel = document.getElementById(btn.getAttribute('aria-controls'));
  if (!panel) return;
  var label = (btn.classList.contains('card-more') ? btn.parentNode : btn).querySelector('.mj-more-label');
  panel.inert = true;                                   // hidden text is skipped while closed
  btn.addEventListener('click', function () {
    var open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    panel.classList.toggle('is-open', open);
    panel.inert = !open;
    if (label) label.textContent = open ? 'Read Less' : 'Read More';
  });
});
