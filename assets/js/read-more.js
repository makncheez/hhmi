/* Read More button (.mj-more + .mj-extra in hhmi.css): opens and closes its extra paragraphs, and switches the label
   to "Read Less". The button's aria-controls names the .mj-extra to open. Works for every button.mj-more on the page.
   Whole card as the button: put class="card-more" on a clear button over the card (see hhmi.css), with the
   visible "Read More" as a <span class="mj-more"> elsewhere in the card. A click anywhere on the card opens it;
   another click, on the card or anywhere outside it, closes it. That includes a click on another card: it only
   closes the open one, and a second click opens the other. */
document.querySelectorAll('button.mj-more, button.card-more').forEach(function (btn) {
  var panel = document.getElementById(btn.getAttribute('aria-controls'));
  if (!panel) return;
  var label = (btn.classList.contains('card-more') ? btn.parentNode : btn).querySelector('.mj-more-label');
  panel.inert = true;                                   // hidden text is skipped while closed
  function toggle() {
    var open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    panel.classList.toggle('is-open', open);
    panel.inert = !open;
    if (label) label.textContent = open ? 'Read Less' : 'Read More';
  }
  btn.addEventListener('click', function (e) {
    // While another card is open, a click or tap here only closes that one (below); click again to open this one.
    // From the keyboard (detail 0), Enter still moves straight on to this card.
    if (e.detail && btn.classList.contains('card-more') && document.querySelector('.card-more[aria-expanded="true"]:not(#' + btn.id + ')')) return;
    toggle();
  });
  if (btn.classList.contains('card-more')) document.addEventListener('click', function (e) {   // a click outside an open card closes it
    if (btn.getAttribute('aria-expanded') === 'true' && !btn.parentNode.contains(e.target)) toggle();
  });
});
