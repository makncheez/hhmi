/* Pulse Aura as a background: the "20" of studies/webgl-pulse.html (greyscale), drawn into every
   <canvas data-pulse-aura>. The canvas is sized by CSS. The marks are thin diagonal slashes
   instead of the study's plus signs; the rest is the study's own code and settings. */
(function () {
document.querySelectorAll('canvas[data-pulse-aura]').forEach(function (cv) {
const BG    = '#000000';    // black ground
const GREEN = '#252525';    // near-black grey: the plus signs of the rings
const BLUE  = '#252525';    // near-black grey: the plus signs of the "2"
const LIME  = '#3A3A3A';    // slightly lighter grey: plus signs where the "2" and a ring overlap
const WHITE = '#252525';    // near-black grey: the "0" (rings from the centre out to the height of the "2")
const ZERO_BAND = 0.07;     // how gradually the 0's colour turns to the rings' colour (share of the layout unit)
const CELL  = 16;           // grid spacing in screen px
const CELL_SMALL = 8;       // tighter grid on phones (shorter side under 600px), so the small "20" keeps its shape
// Phones also get a steady "0" with softer rings round it, and a lighter "20".
const PHONE_20 = '#3A3A3A', PHONE_LAP = '#4D4D4D';
const WAVE  = 0.42;         // ring spacing, as a share of the screen's shorter side
const PULSE = 3.5;          // seconds for a ring to travel one ring spacing outward
// The "2": ABC Diatype Regular outline (HHMI repo, assets/ABCDiatype-Regular.woff), font units, y up.
const TWO = {d: 'M192 232 287 305Q346 351 382.5 398.0Q419 445 419 504Q419 566 383.5 605.0Q348 644 286 644Q221 644 182.0 598.5Q143 553 143 469V456H53V479Q53 552 83.5 605.5Q114 659 167.0 687.5Q220 716 286 716Q351 716 402.0 690.0Q453 664 481.5 616.5Q510 569 510 505Q510 429 464.5 366.5Q419 304 315 225L266 188Q212 148 186.0 123.0Q160 98 155 80H522V0H46Q46 68 78.0 119.0Q110 170 192 232Z', adv: 567, cap: 716};
const RING_D = 0.84;        // the "2" is as tall as the main ring's diameter (share of the layout unit)
const GAP_2  = 0.03;        // space between the "2" and the ring (share of the layout unit)
// The grid's elements are slashes: 1px lines rising to the right.
const DOT_MAX = 0.75;       // full-size slash on the 16px grid: 12px long
// Mouse: slashes within TURN_R px of the cursor turn to point at it and ease back to the diagonal as it moves on.
const TURN_R = 420;
const REACH = 1.6;          // the aura fades out by about this far (share of the shorter side) from the centre
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const gl = cv.getContext('webgl', {antialias:false, alpha:false, powerPreference:'low-power'});
if(!gl){ cv.style.display = 'none'; return; }   // no WebGL: the page's black shows

const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform float uPx;               // one css px in device px
uniform vec2 uMouse;             // cursor, device px, y up
uniform float uSteady;           // 1 on phones: the "0" holds still, like the "2", and the other rings are softer
uniform float uTurn, uTurnR;     // how strongly it turns the slashes (0-1), and how far it reaches
uniform sampler2D uTwo;          // the "2" mask, drawn at canvas resolution
uniform float uDotMax;           // largest dot diameter, as a share of a cell
uniform vec2 uRes, uCenter;
uniform float uS;              // layout unit, px
uniform float uCell, uTime, uWave, uPulse, uReach;
uniform vec3 uBg, uGreen, uBlue, uLime, uWhite;
uniform float uZeroR, uZeroBand;

void main(){
  // Which grid cell this pixel is in, and where in it.
  vec2 cell = floor(gl_FragCoord.xy / uCell);
  vec2 ctr  = (cell + .5) * uCell;                        // cell centre, px
  vec2 local = gl_FragCoord.xy - floor(ctr) - .5;                     // px from the cell centre

  // Aura strength at the cell centre: perfect circular O rings travelling outward from the screen centre,
  // under an envelope that fades toward the edges, plus a soft core.
  float S = uS;
  vec2 toC = uCenter - ctr;
  float r = length(toC) / S;                              // distance from centre, in screen-short-sides
  float ring = .5 + .5*cos(6.2831853 * (r/uWave - uTime/uPulse));
  ring = pow(ring, mix(2.6, 2.1, smoothstep(0., uReach, r)));   // bands widen just a little as rings travel outward
  float env = 1. - smoothstep(uReach*.35, uReach, r);
  float I = ring * env;
  float zero = smoothstep(.295, .325, r) * (1. - smoothstep(.41, .44, r));
  float soft = mix(1., .45, smoothstep(.42, .47, r)) * mix(.35, 1., smoothstep(.27, .31, r));
  I = mix(I, max(I * soft, zero), uSteady);
  // The "2": the same half-circle grid, full size and still, wherever the cell centre is inside the glyph.
  float two = texture2D(uTwo, ctr / uRes).a;
  float in2 = smoothstep(.3, .7, two);
  float hit = in2 * smoothstep(.25, .6, I);               // a ring passing through the "2"
  I = max(I, in2);

  // Element: a slash at 45 degrees, its length following the strength.
  float rad = uCell * .5 * uDotMax * smoothstep(.06, 1., I);
  // Direction: "/" (2 x 45 degrees = (0,1)) blended with the direction to the cursor. Doubled angles, because a line
  // pointing at the cursor and one pointing away from it look the same.
  vec2 m = uMouse - ctr; float md = max(length(m), .001); m /= md;
  float k = uTurn * (1. - smoothstep(uTurnR*.2, uTurnR, md));
  vec2 dbl = mix(vec2(0., 1.), vec2(m.x*m.x - m.y*m.y, 2.*m.x*m.y), k);
  float ang = .5 * atan(dbl.y, dbl.x);
  vec2 dir = vec2(cos(ang), sin(ang));
  float along = abs(dot(local, dir)), across = abs(local.x*dir.y - local.y*dir.x);
  float a = 1. - smoothstep(-.5, .5, max(along - rad, across - .55*uPx));

  // Each ring takes the 0's colour out to the 0's size, then the ring colour as it travels on (both #252525 here).
  float inZero = 1. - smoothstep(uZeroR + uZeroBand*.3, uZeroR + uZeroBand*1.6, r);
  vec3 ringInk = mix(uGreen, uWhite, inZero);
  vec3 ink = mix(mix(ringInk, uBlue, in2), uLime, hit);
  vec3 col = mix(uBg, ink, a * smoothstep(.04, .5, I));   // weak cells are paler as well as smaller
  gl_FragColor = vec4(col, 1.);
}`;

function sh(t, s){ const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }
const pr = gl.createProgram();
gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
gl.linkProgram(pr); gl.useProgram(pr);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
const pl = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(pl); gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
const U = n => gl.getUniformLocation(pr, n);
const hex = c => [1,3,5].map(i => parseInt(c.slice(i, i+2), 16)/255);
gl.uniform3fv(U('uBg'), hex(BG)); gl.uniform3fv(U('uGreen'), hex(GREEN)); gl.uniform3fv(U('uBlue'), hex(BLUE)); gl.uniform3fv(U('uLime'), hex(LIME)); gl.uniform3fv(U('uWhite'), hex(WHITE));
gl.uniform1f(U('uZeroR'), RING_D/2); gl.uniform1f(U('uZeroBand'), ZERO_BAND);
gl.uniform1f(U('uWave'), WAVE); gl.uniform1f(U('uPulse'), PULSE); gl.uniform1f(U('uReach'), REACH);

// A canvas with a negative sticky top (top: -300px) is that much taller than the screen: only rings are drawn
// in the extra part above, and the "20" is centred in the screen-tall part below it.
// data-pulse-above="selector": on phones the "20" sits in that element's top padding, above its content, instead of behind it.
const above = cv.dataset.pulseAbove && document.querySelector(cv.dataset.pulseAbove);
let W = 0, H = 0, UP = 0, PAD = 0;   // canvas size, the extra part above, and that top padding, css px
function resize(){
  const up = Math.max(0, -parseFloat(getComputedStyle(cv).top) || 0);
  const pad = above ? parseFloat(getComputedStyle(above).paddingTop) : 0;
  if(cv.clientWidth === W && cv.clientHeight === H && up === UP && pad === PAD) return;
  W = cv.clientWidth; H = cv.clientHeight; UP = up; PAD = pad; if(!W || !H) return;
  const d = Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.5 : 2);
  cv.width = Math.round(W*d); cv.height = Math.round(H*d);
  gl.viewport(0, 0, cv.width, cv.height);
  gl.uniform2f(U('uRes'), cv.width, cv.height);
  const small = Math.min(W, H - UP) < 600;
  gl.uniform1f(U('uSteady'), small ? 1 : 0);
  gl.uniform3fv(U('uBlue'), hex(small ? PHONE_20 : BLUE)); gl.uniform3fv(U('uWhite'), hex(small ? PHONE_20 : WHITE)); gl.uniform3fv(U('uLime'), hex(small ? PHONE_LAP : LIME));
  gl.uniform1f(U('uPx'), d); gl.uniform1f(U('uTurnR'), TURN_R*d);
  gl.uniform1f(U('uCell'), (small ? CELL_SMALL : CELL)*d);
  layout(d);
}
// Centre the "2" + ring pair as "20"; the layout unit shrinks on narrow screens so the pair always fits.
// The "2" is drawn once per resize into a mask texture; the shader fills it with dots.
const mask = document.createElement('canvas'), mctx = mask.getContext('2d');
const twoTex = gl.createTexture();
gl.uniform1i(U('uTwo'), 0);
gl.uniform1f(U('uDotMax'), DOT_MAX);
function layout(d){
  const w = W, h = H - UP;
  const k0 = (RING_D * TWO.adv / TWO.cap);                    // width of the "2" per unit
  let S = Math.min(w, h, w / (k0 + GAP_2 + RING_D + .12));  // layout unit, css px
  // Phones: fit it between the menu bar (56px) and the content, 20px above the content. No room (under 70px): stay centred behind.
  const room = above && w < 768 ? PAD - 56 - 12 - 20 : 0, over = room >= 70;
  if(over) S = Math.min(S, room / RING_D);
  const D = RING_D * S, w2 = k0 * S, gap = GAP_2 * S;
  const cx = w/2 + (w2 + gap)/2, cy = UP + (over ? PAD - 20 - D/2 : h/2);                     // ring centre (css px, y down)
  gl.uniform2f(U('uCenter'), cx*d, (H - cy)*d);
  gl.uniform1f(U('uS'), S*d);
  gl.uniform1f(U('uReach'), Math.max(REACH, UP ? cy / S * 1.15 : 0));   // rings carry on to the top of the extra part
  const k = D / TWO.cap, x = cx - D/2 - gap - w2;
  mask.width = cv.width; mask.height = cv.height;
  mctx.setTransform(k*d, 0, 0, -k*d, x*d, (cy + D/2)*d);
  mctx.fillStyle = '#fff'; mctx.fill(new Path2D(TWO.d));
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, twoTex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}
// Runs only while on screen; with reduced motion it is one still frame.
const uTime = U('uTime'), t0 = performance.now();
let raf = 0, visible = false, last = 0;
const uMouse = U('uMouse'), uTurn = U('uTurn'), mouse = {cx:0, cy:0, on:false, x:0, y:0, turn:0};
if(!still){
  addEventListener('pointermove', e => { if(e.pointerType !== 'mouse') return; mouse.cx = e.clientX; mouse.cy = e.clientY; mouse.on = true; }, {passive:true});
  document.documentElement.addEventListener('pointerleave', () => { mouse.on = false; });
}
function follow(now){          // the turning point trails the cursor a little, so the slashes swing instead of snapping
  const dt = Math.min((now - last)/1000, .05); last = now;
  const b = cv.getBoundingClientRect(), x = mouse.cx - b.left, y = mouse.cy - b.top;
  const over = mouse.on && x >= 0 && y >= 0 && x <= b.width && y <= b.height;
  if(over){ const f = mouse.turn < .01 ? 1 : 1 - Math.exp(-dt*9); mouse.x += (x - mouse.x)*f; mouse.y += (y - mouse.y)*f; }
  mouse.turn += ((over ? 1 : 0) - mouse.turn)*(1 - Math.exp(-dt*5));
  const d = cv.width / b.width;
  gl.uniform2f(uMouse, mouse.x*d, cv.height - mouse.y*d); gl.uniform1f(uTurn, mouse.turn);
}
function draw(now){ follow(now); gl.uniform1f(uTime, still ? 1.5 : (now - t0)/1000); gl.drawArrays(gl.TRIANGLES, 0, 3); }
function frame(now){ draw(now); raf = visible && !still ? requestAnimationFrame(frame) : 0; }
function start(){ if(!raf) raf = requestAnimationFrame(frame); }
addEventListener('resize', () => { resize(); start(); });
resize();
if(document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(() => { resize(); start(); }, 0));
new IntersectionObserver(e => { visible = e[e.length-1].isIntersecting; if(visible){ resize(); start(); } }).observe(cv);
});
})();
