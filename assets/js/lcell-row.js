/* Draggable row (.lcell-row in hhmi.css): drag with the mouse; on release the row keeps the throw's speed and
   glides to the nearest cell. Same feel as Highlighted Stories. Touch uses the native swipe, and the arrow keys
   scroll it when it has focus. Works for every .lcell-row on the page, and for any other sideways-scrolling row
   with class="drag-row" (its direct children are the cells). A row that fits its width is left alone.
   Dots: data-dots="ID" on the row fills <div class="hs-dots" id="ID"> with one dot per cell and a marker that follows the
   scroll (the Highlighted Stories dots; the page needs their #hsGoo filter). */
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('.lcell-row, .drag-row').forEach(function (row) {
    var cells = [].slice.call(row.classList.contains('drag-row') ? row.children : row.querySelectorAll('.lcell'));
    if (!cells.length) return;
    var raf = 0, down = false, moved = false, x0 = 0, s0 = 0, samples = [];
    function max() { return row.scrollWidth - row.clientWidth; }
    function pos(c) { return c.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft - parseFloat(getComputedStyle(row).paddingLeft); }
    function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    function go(x) {
      x = Math.max(0, Math.min(x, max()));
      stop();
      var from = row.scrollLeft, d = x - from;
      if (reduce.matches || Math.abs(d) < 1) { row.scrollLeft = x; row.classList.remove('is-dragging', 'is-gliding'); return; }
      var dur = Math.min(750, 320 + Math.abs(d) * 0.35), t0 = performance.now();
      row.classList.remove('is-dragging'); row.classList.add('is-gliding');
      (function frame(now) {
        var t = Math.max(0, Math.min(1, (now - t0) / dur));
        row.scrollLeft = from + d * (1 - Math.pow(1 - t, 3));
        if (t < 1) raf = requestAnimationFrame(frame);
        else { raf = 0; row.classList.remove('is-gliding'); }
      })(t0);
    }
    row.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0 || max() < 1 || !/auto|scroll/.test(getComputedStyle(row).overflowX)) return;
      stop();
      down = true; moved = false; x0 = e.clientX; s0 = row.scrollLeft;
      samples = [{ x: e.clientX, t: e.timeStamp }];
      row.classList.add('is-holding');
    });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - x0;
      if (!moved && Math.abs(dx) > 4) { moved = true; row.classList.add('is-dragging'); }
      if (!moved) return;
      row.scrollLeft = s0 - dx;
      samples.push({ x: e.clientX, t: e.timeStamp });
      if (samples.length > 6) samples.shift();
    });
    function release(e) {
      if (!down) return;
      down = false;
      row.classList.remove('is-holding');
      if (!moved) { row.classList.remove('is-gliding'); return; }
      setTimeout(function () { moved = false; }, 50);                  // the click that ends this drag comes before then
      var last = samples[samples.length - 1], first = samples[0];      // throw speed over the last 100ms
      for (var i = samples.length - 1; i >= 0; i--) { if (last.t - samples[i].t > 100) break; first = samples[i]; }
      var v = last.t > first.t ? (last.x - first.x) / (last.t - first.t) : 0;
      if (e.timeStamp - last.t > 80) v = 0;                            // held still before letting go
      var target = row.scrollLeft - v * 260, best = 0, d = Infinity;
      cells.map(pos).concat(max()).forEach(function (x) { var k = Math.abs(x - target); if (k < d) { d = k; best = x; } });
      go(best);
    }
    var dots = document.getElementById(row.dataset.dots || ''), btns = [], blob;
    if (dots) {
      var goo = document.createElement('div'); goo.className = 'hs-goo'; goo.setAttribute('aria-hidden', 'true');
      dots.appendChild(goo);
      btns = cells.map(function (c, k) {
        goo.appendChild(document.createElement('i'));
        var b = document.createElement('button'); b.type = 'button';
        b.setAttribute('aria-label', 'Show ' + (k + 1) + ' of ' + cells.length);
        b.addEventListener('click', function (e) { e.stopPropagation(); go(pos(c)); });   // not a click outside an open card
        dots.appendChild(b);
        return b;
      });
      blob = document.createElement('b'); goo.appendChild(blob);
      var rq = 0, sync = function () {
        rq = 0;
        if (!dots.offsetWidth) return;                                 // dots hidden: the row isn't scrolling at this width
        var x = row.scrollLeft, m = max(), stops = cells.map(function (c) { return Math.min(pos(c), m); }), f = stops.length - 1;
        for (var k = 0; k < stops.length - 1; k++) if (x < stops[k + 1] - 1) { f = k + Math.max(0, x - stops[k]) / (stops[k + 1] - stops[k]); break; }
        btns.forEach(function (b, k) { b.setAttribute('aria-current', String(k === Math.round(f))); });
        var i = Math.floor(f), t = f - i, mid = function (b) { return b.offsetLeft + b.offsetWidth / 2; }, a = mid(btns[i]);
        blob.style.setProperty('--bx', a + (mid(btns[Math.min(i + 1, btns.length - 1)]) - a) * t + 'px');
        blob.style.setProperty('--blob', 9.5 - 3 * Math.sin(Math.PI * t) + 'px');
      }, queue = function () { if (!rq) rq = requestAnimationFrame(sync); };
      row.addEventListener('scroll', queue, { passive: true });
      window.addEventListener('resize', queue);
      sync();
    }
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    row.addEventListener('dragstart', function (e) { e.preventDefault(); });      // links and photos don't drag off
    window.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);   // a drag isn't a click, wherever it ends
  });
})();
