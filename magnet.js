/* magnet.js: hold the + and the three expenses you add most open above it. The button leans after the finger,
   the nearest one is pulled to it and grips; letting go there adds it. A normal tap still opens "new expense".
   It adds nothing by itself: every choice runs the same code as its button in the quick strip, with the same "undo". */
(()=>{ "use strict";
window.Magnet=o=>{ /* {btn, items(), tile(it), money(it), T(he,en), buzz, calm} */
  const B=o.btn, HOLD=300, IN=60, OUT=78, X=[[0],[-62,62],[-122,0,122]], Y=[[-128],[-118,-118],[-84,-142,-84]];
  let box=null, L=[], hot=null, timer=0, pid=null, x0=0, y0=0, openAt=0, eat=0, moved=false;
  const still=()=>o.calm();
  const lean=(x,y)=>{ B.style.translate= x||y ? x+"px "+y+"px" : ""; };
  function focus(n){ if(n===hot) return; if(hot){ hot.el.classList.remove("hot"); hot.el.style.translate=""; } hot=n; const c=box.querySelector(".mg-say");
    if(n){ n.el.classList.add("hot"); o.buzz(10); }
    c.textContent= n ? (n.q.fast?o.T("לעזוב כדי להוסיף: ","Let go to add: "):o.T("לעזוב כדי לפתוח: ","Let go to open: "))+n.q.it.desc : o.T("להחליק אל הוצאה","Slide to an expense"); }
  function open(){ timer=0; const q=o.items(); if(!q.length||box) return false;
    const R=B.getBoundingClientRect(), cx=R.left+R.width/2, cy=R.top+R.height/2;
    box=document.createElement("div"); box.className="magnet"; box.innerHTML='<div class="mg-dim"></div><p class="mg-say" role="status"></p>';
    const wide=Math.min(1,(innerWidth-108)/2/122);
    L=q.map((it,i)=>{ const x=cx+X[q.length-1][i]*wide, y=cy+Y[q.length-1][i], b=document.createElement("button"); b.type="button"; b.className="mg-it"+(it.fast?" fast":""); b.style.left=x+"px"; b.style.top=y+"px";
      b.style.setProperty("--fx",(cx-x)+"px"); b.style.setProperty("--fy",(cy-y)+"px"); b.style.setProperty("--d",i*35+"ms");
      const t=document.createElement("span"); t.className="mg-t"; const n=document.createElement("b"); n.textContent=it.it.desc; const a=document.createElement("small"); a.className="num"; a.textContent=o.money(it.it); t.append(n,a); b.append(t,o.tile(it.it));
      const e={el:b,q:it,x,y}; b.onclick=()=>choose(e); box.appendChild(b); return e; });
    box.querySelector(".mg-say").style.top=(cy-288)+"px"; document.body.appendChild(box); B.classList.add("mg-on"); hot=undefined; focus(null); openAt=Date.now(); o.buzz(14); return true; }
  function close(){ clearTimeout(timer); timer=0; pid=null; lean(0,0); if(!box) return; const b=box; box=null; hot=null; L=[]; B.classList.remove("mg-on"); b.classList.add("bye"); setTimeout(()=>b.remove(),still()?0:220); }
  function choose(e){ if(!box) return; e.el.classList.add("go"); const q=e.q; close(); o.buzz(16); q.go(); }
  function drag(x,y){ const dx=x-x0, dy=y-y0; if(Math.hypot(dx,dy)>12) moved=true;
    if(!still()){ const d=Math.hypot(dx,dy)||1, k=Math.min(24,d*.3)/d; lean(dx*k,dy*k); }
    let best=null, bd=1e9; for(const e of L){ const d=Math.hypot(x-e.x,y-e.y); if(d<bd){ bd=d; best=e; } }
    focus(bd<IN||best===hot&&bd<OUT ? best : null);
    if(!still()) for(const e of L){ const ex=x-e.x, ey=y-e.y, d=Math.hypot(ex,ey)||1, p= e===hot ? .4*d : d<150 ? (1-d/150)*10 : 0; e.el.style.translate=(ex/d*p)+"px "+(ey/d*p)+"px"; } }
  B.addEventListener("pointerdown",e=>{ if(box||pid!==null||e.pointerType==="mouse"&&e.button!==0) return; pid=e.pointerId; x0=e.clientX; y0=e.clientY; moved=false; try{ B.setPointerCapture(pid); }catch(_){}
    timer=setTimeout(()=>{ if(!open()) timer=0; },HOLD); });
  B.addEventListener("pointermove",e=>{ if(e.pointerId!==pid) return; if(box) return drag(e.clientX,e.clientY); if(timer&&Math.hypot(e.clientX-x0,e.clientY-y0)>14){ clearTimeout(timer); timer=0; } });
  B.addEventListener("pointerup",e=>{ if(e.pointerId!==pid) return; pid=null; clearTimeout(timer); timer=0; if(!box) return; eat=Date.now();
    if(hot&&Date.now()-openAt>120) return choose(hot);
    if(moved) return close(); lean(0,0);   /* held and let go in place: stays open, a tap chooses */
    box.classList.add("stay"); box.querySelector(".mg-say").textContent=o.T("מה להוסיף?","What to add?"); });
  B.addEventListener("pointercancel",e=>{ if(e.pointerId===pid) close(); });
  B.addEventListener("contextmenu",e=>e.preventDefault());
  /* the click that ends a hold is not a tap on the + */
  B.addEventListener("click",e=>{ if(Date.now()-eat<500){ eat=0; e.stopPropagation(); e.preventDefault(); } },true);
  addEventListener("pointerdown",e=>{ if(!box||pid!==null||e.target.closest(".mg-it")) return; if(B.contains(e.target)) eat=Date.now(); e.stopPropagation(); close(); },true);
  addEventListener("keydown",e=>{ if(box&&e.key==="Escape") close(); });
  document.addEventListener("visibilitychange",()=>{ if(document.hidden) close(); }); addEventListener("resize",close);
};
})();
