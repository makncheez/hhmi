/* Footer: columns are the sidebar menu's content (static markup above). */
(function(){
  document.getElementById('totop').addEventListener('click',function(e){
    e.preventDefault();
    window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  });
})();
/* Particle wordmark. The page above lifts away like a curtain to uncover it; the wordmark is already in place and reacts to the pointer. */
(function(){
  var COLORS=['#8B8B8B','#8B8B8B','#8B8B8B','#8B8B8B','#8B8B8B']; // h, h, m, i stem, i dot (document order)
  var PATHS=[].map.call(document.querySelectorAll('#mfLogo path, #mfLogo polygon'),function(el){
    return new Path2D(el.tagName.toLowerCase()==='polygon'?'M'+el.getAttribute('points').trim().split(/\s+/).join(' ').replace(/(\S+ \S+) /g,'$1 L')+' Z':el.getAttribute('d'));
  });
  var VB_W=128,VB_H=38,FILL=.75;
  var cv=document.getElementById('mfParticles'),ctx=cv.getContext('2d'),spacer=document.getElementById('mfReveal');
  var reduce=matchMedia('(prefers-reduced-motion: reduce)');
  var P=[],G=[],W=0,H=0,r=1.5,DPR=1,img=null,buf=null,R=80,lastW=-1,raf=0,visible=false;
  var mouse={x:-1e4,y:-1e4,on:false,f:4,base:4};

  function dot(){return 1}   // particle size in CSS px, all screens
  function layout(){
    var w=document.documentElement.clientWidth;
    var pad=Math.max(40,Math.min(120,w*.06)),lw=w*FILL,lh=lw*VB_H/VB_W,h=Math.round(lh+pad*2);
    document.documentElement.style.setProperty('--stage-h',h+'px');
    if(w===lastW)return;lastW=w;W=w;H=h;
    var dpr=Math.min(window.devicePixelRatio||1,2);
    cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
    DPR=dpr;img=ctx.createImageData(cv.width,cv.height);buf=new Uint32Array(img.data.buffer);
    var d=dot(w),gap=3,s=lw/VB_W,ox=(W-lw)/2,oy=(H-lh)/2;
    r=d/2;R=Math.max(50,W*.06);
    var t=document.createElement('canvas').getContext('2d');
    var groups={};P=[];
    for(var y=gap/2;y<lh;y+=gap)for(var x=gap/2;x<lw;x+=gap){
      for(var i=0;i<PATHS.length;i++){
        if(t.isPointInPath(PATHS[i],x/s,y/s)){
          var p={hx:x+ox,hy:y+oy,x:x+ox,y:y+oy,vx:0,vy:0,e:.7+Math.random()*.6};
          (groups[COLORS[i]]=groups[COLORS[i]]||[]).push(p);P.push(p);break;
        }
      }
    }
    G=Object.keys(groups).map(function(c){return {c:c,p:groups[c]}});
    draw();
  }
  function step(){
    var moving=0,R2=R*R,m=mouse.on,k=.045;
    mouse.f+=(mouse.base-mouse.f)*.06;
    for(var i=0;i<P.length;i++){
      var p=P[i],ax=(p.hx-p.x)*k*p.e,ay=(p.hy-p.y)*k*p.e;
      if(m){var dx=p.x-mouse.x,dy=p.y-mouse.y,d2=dx*dx+dy*dy;
        if(d2<R2&&d2>.01){var d=Math.sqrt(d2),f=(1-d/R)*mouse.f/d;ax+=dx*f;ay+=dy*f}}
      p.vx=(p.vx+ax)*.86;p.vy=(p.vy+ay)*.86;p.x+=p.vx;p.y+=p.vy;
      if(Math.abs(p.vx)+Math.abs(p.vy)>.03||Math.abs(p.hx-p.x)+Math.abs(p.hy-p.y)>.4)moving++;
    }
    return moving;
  }
  // Packs a #RRGGBB color into one 32-bit pixel (canvas pixels are RGBA bytes, read little-endian).
  function px(hex){var n=parseInt(hex.slice(1),16);return (0xFF000000|((n&255)<<16)|(n&0xFF00)|(n>>16))>>>0}
  function draw(){
    if(r<=.75){ // 1px dots: write squares straight into the pixel buffer (much faster than drawing shapes)
      var cw=cv.width,ch=cv.height,sz=Math.max(1,Math.round(r*2*DPR));
      buf.fill(0);
      for(var g=0;g<G.length;g++){
        var a=G[g].p,c=px(G[g].c);
        for(var i=0;i<a.length;i++){
          var x0=Math.round((a[i].x-r)*DPR),y0=Math.round((a[i].y-r)*DPR);
          if(x0<0||y0<0||x0+sz>cw||y0+sz>ch)continue;
          for(var yy=0;yy<sz;yy++){var o=(y0+yy)*cw+x0;for(var xx=0;xx<sz;xx++)buf[o+xx]=c}
        }
      }
      ctx.putImageData(img,0,0);
      return;
    }
    ctx.clearRect(0,0,W,H);
    for(var g=0;g<G.length;g++){
      var a=G[g].p;ctx.fillStyle=G[g].c;ctx.beginPath();
      for(var i=0;i<a.length;i++){var p=a[i];ctx.moveTo(p.x+r,p.y);ctx.arc(p.x,p.y,r,0,6.2832)}
      ctx.fill();
    }
  }
  function frame(){
    raf=0;var moving=step();draw();
    if(visible&&(moving||mouse.on||mouse.f>mouse.base+.1))raf=requestAnimationFrame(frame);
  }
  function kick(){if(!raf&&visible&&!reduce.matches)raf=requestAnimationFrame(frame)}

  new IntersectionObserver(function(es){visible=es[es.length-1].isIntersecting;kick()},{threshold:0}).observe(spacer);

  function at(e){var b=cv.getBoundingClientRect();mouse.x=e.clientX-b.left;mouse.y=e.clientY-b.top}
  cv.addEventListener('pointermove',function(e){at(e);mouse.on=true;kick()});
  cv.addEventListener('pointerleave',function(e){if(e.pointerType==='mouse'){mouse.on=false;mouse.x=mouse.y=-1e4}});
  cv.addEventListener('pointerdown',function(e){at(e);mouse.on=true;mouse.f=16;kick()});   // click or tap: bigger burst
  function lift(e){if(e.pointerType!=='mouse')setTimeout(function(){mouse.on=false},300)}
  cv.addEventListener('pointerup',lift);cv.addEventListener('pointercancel',lift);

  var rq=0;window.addEventListener('resize',function(){if(rq)return;rq=requestAnimationFrame(function(){rq=0;layout();kick()})});
  layout();
})();
