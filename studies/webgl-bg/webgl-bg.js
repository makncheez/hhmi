/*!
 * webgl-bg: a duotone photo slideshow background (HHMI studies).
 * No dependencies. WebGL 1. Works in all current browsers; falls back to the <img> inside.
 *
 * <div data-webgl-bg data-images="img/01.jpg, img/02.jpg, …">
 *   <img src="img/fallback.jpg" alt="">        (optional: shown until WebGL draws, or if it can't)
 * </div>
 * <script src="webgl-bg.js" defer></script>
 *
 * Options (all optional, as data- attributes):
 *   data-colors="#3FC2CD,#7DE050"   shadow and highlight colours
 *   data-hold="8"  data-fade="4"    seconds each image holds, and the dissolve between images
 *   data-soft="0.08"                 contrast softening: lifts shadows and eases highlights (0 = none)
 *   data-gamma="1"                  tone curve: above 1 keeps more of the image in the shadow colour,
 *                                    with the highlight colour as an accent (e.g. 2.4)
 *   data-contrast="1"               above 1 pushes tones apart for a high-contrast, black-and-white look (e.g. 2.2)
 *   data-grain="0"                  static film grain inside the duotone, 0 = none (e.g. 0.45 heavy)
 *
 * Images should be greyscale with their levels already stretched (see README); any image works.
 * Call WebGLBg.init(element) for elements added after the page loads.
 */
(function () {
  'use strict';

  var CSS =
    '[data-webgl-bg]{position:relative;overflow:hidden;background:#3FC2CD}' +
    '[data-webgl-bg]>img,[data-webgl-bg]>canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}' +
    '[data-webgl-bg]>canvas{opacity:0;transition:opacity .6s ease}' +
    '[data-webgl-bg]>canvas.is-on{opacity:1}' +
    '@media (prefers-reduced-motion:reduce){[data-webgl-bg]>canvas{transition:none}}';

  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision mediump float;',
    'uniform sampler2D uA,uB;',          // current image, next image
    'uniform vec2 uCa,uCb,uRes;',        // cover-fit uv scales; canvas size in px
    'uniform float uMix,uSoft,uGamma,uCon,uGrain;', // dissolve 0..1; softening; tone curve; contrast
    'uniform vec3 uDark,uLight;',
    'float lum(sampler2D t,vec2 c){vec2 uv=(gl_FragCoord.xy/uRes-.5)*c+.5;return texture2D(t,uv).g;}',
    'float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'void main(){',
    '  float L=mix(lum(uA,uCa),lum(uB,uCb),uMix);',             // dissolve in tone space: in-between frames stay duotone
    '  L=clamp((L-.5)*uCon+.5,0.,1.);',                           // contrast around mid-grey (1 = unchanged)
    '  L=pow(L,uGamma);',                                          // tone curve (1 = unchanged)
    '  L=mix(uSoft,1.-uSoft,smoothstep(0.,1.,L)*.5+L*.5);',      // gentle S-curve, softened ends
    '  L=clamp(L+(hash(floor(gl_FragCoord.xy))-.5)*uGrain,0.,1.);', // grain (0 = none)
    '  gl_FragColor=vec4(mix(uDark,uLight,L),1.);',
    '}'
  ].join('\n');

  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  var styled = false;

  function hex(c) {
    c = c.trim().replace('#', '');
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    return [0, 2, 4].map(function (i) { return parseInt(c.slice(i, i + 2), 16) / 255; });
  }
  function ease(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }

  function init(el) {
    if (!el || el.__webglBg) return;
    el.__webglBg = true;
    if (!styled) {
      var s = document.createElement('style'); s.textContent = CSS;
      document.head.insertBefore(s, document.head.firstChild);   // first, so page CSS can override
      styled = true;
    }

    var srcs = (el.getAttribute('data-images') || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    if (!srcs.length) return;
    var cols = (el.getAttribute('data-colors') || '#3FC2CD,#7DE050').split(',');
    var HOLD = parseFloat(el.getAttribute('data-hold')) || 8;
    var FADE = parseFloat(el.getAttribute('data-fade')) || 4;
    var SOFT = el.hasAttribute('data-soft') ? parseFloat(el.getAttribute('data-soft')) : 0.08;
    var GAMMA = parseFloat(el.getAttribute('data-gamma')) || 1;
    var CON = parseFloat(el.getAttribute('data-contrast')) || 1;
    var GRAIN = parseFloat(el.getAttribute('data-grain')) || 0;
    var STEP = HOLD + FADE, N = srcs.length;

    var cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    var gl = cv.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power' }) ||
             cv.getContext('experimental-webgl');
    if (!gl) return;                      // no WebGL: the fallback <img> (or background colour) stays
    el.appendChild(cv);

    // ---- images: loaded lazily, current and next first ----
    var imgs = srcs.map(function (src) { return { src: src, img: null, ok: false, loading: false, w: 16, h: 9 }; });
    function load(i, cb) {
      var s = imgs[i];
      if (s.ok) { if (cb) cb(); return; }
      if (s.loading) { (s.cbs = s.cbs || []).push(cb); return; }
      s.loading = true; s.cbs = cb ? [cb] : [];
      var im = new Image();
      im.decoding = 'async';
      im.onload = function () {
        s.img = im; s.ok = true; s.w = im.naturalWidth; s.h = im.naturalHeight;
        s.cbs.forEach(function (f) { if (f) f(); }); s.cbs = [];
        kick();
      };
      im.onerror = function () { s.loading = false; };
      im.src = s.src;
    }

    // ---- GL resources (rebuilt if the context is lost and restored) ----
    var prog, U = {}, tex = {};          // tex: image index -> texture (only current and next are kept)
    function setup() {
      function sh(t, src) { var o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; }
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { cv.remove(); return false; }
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var p = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
      ['uA', 'uB', 'uCa', 'uCb', 'uRes', 'uMix', 'uSoft', 'uGamma', 'uCon', 'uGrain', 'uDark', 'uLight'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
      gl.uniform1i(U.uA, 0); gl.uniform1i(U.uB, 1);
      gl.uniform3fv(U.uDark, hex(cols[0] || '#3FC2CD')); gl.uniform3fv(U.uLight, hex(cols[1] || '#7DE050'));
      gl.uniform1f(U.uSoft, SOFT); gl.uniform1f(U.uGamma, GAMMA); gl.uniform1f(U.uCon, CON); gl.uniform1f(U.uGrain, GRAIN);
      tex = {};
      size();
      return true;
    }
    function texture(i) {
      if (tex[i]) return tex[i];
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, imgs[i].img);
      // No mipmaps: works with any image size in WebGL 1
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return (tex[i] = t);
    }
    function keepOnly(a, b) {           // free GPU memory for images no longer on screen
      for (var k in tex) if (+k !== a && +k !== b) { gl.deleteTexture(tex[k]); delete tex[k]; }
    }

    // ---- size: follows the element, capped pixel density ----
    var dirty = true;
    function size() {
      var r = el.getBoundingClientRect();
      var d = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
      var w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(U.uRes, w, h);
      dirty = true;
    }
    function cover(s) { var sa = cv.width / cv.height, ia = s.w / s.h; return sa > ia ? [1, ia / sa] : [sa / ia, 1]; }

    // ---- clock: pauses while off-screen or hidden, so nothing jumps on return ----
    var t0 = performance.now(), pausedAt = 0, visible = true, timer = 0, raf = 0, lastKey = '';
    function now() { return ((pausedAt || performance.now()) - t0) / 1000; }
    function pause() { if (!pausedAt) pausedAt = performance.now(); clearTimeout(timer); cancelAnimationFrame(raf); raf = 0; }
    function resume() { if (pausedAt) { t0 += performance.now() - pausedAt; pausedAt = 0; } kick(); }
    function kick() { if (!pausedAt && !raf) raf = requestAnimationFrame(frame); }

    function frame() {
      raf = 0; clearTimeout(timer);
      if (gl.isContextLost()) return;
      var t = now() % (STEP * N), i = Math.floor(t / STEP), u = t - i * STEP, j = (i + 1) % N;
      var fading = !reduced && u > HOLD;
      var m = fading ? ease((u - HOLD) / FADE) : 0;

      load(i); load(j);                                   // current and next, ahead of time
      var a = imgs[i], b = imgs[j];
      if (!a.ok) return;                                  // first image not in yet: load() will kick again
      if (fading && !b.ok) m = 0;                         // next image late: hold until it arrives

      var key = i + ':' + (m ? m.toFixed(4) : 0);
      if (dirty || key !== lastKey) {
        keepOnly(i, b.ok ? j : -1);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texture(i));
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b.ok ? texture(j) : texture(i));
        gl.uniform2fv(U.uCa, cover(a)); gl.uniform2fv(U.uCb, cover(b.ok ? b : a));
        gl.uniform1f(U.uMix, m);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        lastKey = key; dirty = false;
        if (!cv.classList.contains('is-on')) cv.classList.add('is-on');
      }
      // During a dissolve: every frame. While holding: sleep until the next dissolve.
      if (fading && b.ok) raf = requestAnimationFrame(frame);
      else timer = setTimeout(kick, Math.max(16, (HOLD - u) * 1000 + 5));
    }

    // ---- wiring ----
    if (!setup()) return;
    // Resizing a canvas wipes it. Redraw straight away, inside the resize
    // callback (before the browser paints), so a changing height never shows
    // a blank frame; then carry on with the normal schedule.
    function resized() {
      size();
      if (pausedAt || gl.isContextLost()) return;
      cancelAnimationFrame(raf); raf = 0; clearTimeout(timer);
      frame();
    }
    if (window.ResizeObserver) new ResizeObserver(resized).observe(el);
    else window.addEventListener('resize', resized);
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (e) { visible = e[0].isIntersecting; visible && !document.hidden ? resume() : pause(); }).observe(el);
    }
    document.addEventListener('visibilitychange', function () { document.hidden || !visible ? pause() : resume(); });
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); pause(); cv.classList.remove('is-on'); }, false);
    cv.addEventListener('webglcontextrestored', function () { if (setup()) resume(); }, false);
    kick();
  }

  function all() { Array.prototype.forEach.call(document.querySelectorAll('[data-webgl-bg]'), init); }
  window.WebGLBg = { init: init };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', all); else all();
})();
