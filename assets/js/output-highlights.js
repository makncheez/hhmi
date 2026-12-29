// Output Highlights photos: each large background photo loads when its card is first pointed at, focused or opened.
// Background photo size: work out the open height before the card starts to grow, and hold the photo at it (see --bg-h in resource-page.css)
(function () {
  var sec = document.querySelector('.oh'), wide = innerWidth;
  document.querySelectorAll('.oh-bg').forEach(function (bg) {
    var btn = document.getElementById(bg.dataset.card), panel = document.getElementById(btn.getAttribute('aria-controls'));
    function set() { bg.style.setProperty('--bg-h', Math.ceil(sec.getBoundingClientRect().height) + 'px'); }
    new MutationObserver(function () {   // runs before the next paint, so none of this shows
      if (btn.getAttribute('aria-expanded') !== 'true') return;
      panel.style.transition = 'none'; set();                                  // fully open: measure
      panel.classList.remove('is-open'); panel.getBoundingClientRect();        // back to closed…
      panel.style.transition = ''; panel.classList.add('is-open');             // …and open with the usual motion
    }).observe(btn, { attributes: true, attributeFilter: ['aria-expanded'] });
    addEventListener('resize', function () {   // new window width: the text reflows, so measure again (fully open, even mid-motion)
      if (innerWidth === wide || btn.getAttribute('aria-expanded') !== 'true') return;
      panel.style.transition = 'none'; set(); panel.style.transition = '';
    });
  });
  addEventListener('resize', function () { wide = innerWidth; });
})();
document.querySelectorAll('.oh-bg[data-src]').forEach(function (img) {
  var card = document.getElementById(img.dataset.card).parentNode;
  function load() { if (img.dataset.src && matchMedia('(min-width: 1000px)').matches) { img.src = img.dataset.src; img.removeAttribute('data-src'); } }
  ['pointerenter', 'focusin', 'click'].forEach(function (t) { card.addEventListener(t, load); });
});
// Output Highlights videos: play only while their card is open, and only the copy on show (behind the grid, or inside the card
// below 1000px). preload="none": nothing downloads until then. Reduced motion: the still poster.
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var vids = document.querySelectorAll('.oh video[data-card]');
  function sync() {
    vids.forEach(function (v) {
      var open = document.getElementById(v.dataset.card).getAttribute('aria-expanded') === 'true';
      if (open && v.offsetWidth) { var p = v.play(); if (p) p.catch(function () {}); } else v.pause();
    });
  }
  vids.forEach(function (v) { new MutationObserver(sync).observe(document.getElementById(v.dataset.card), { attributeFilter: ['aria-expanded'] }); });
  matchMedia('(min-width: 1000px)').addEventListener('change', sync);
})();
