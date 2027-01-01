/* apply the saved theme before first paint */
try{ const t=localStorage.getItem("trip-theme"); const a=localStorage.getItem("trip-autodark");
  /* by hand: as chosen. Automatic: what the sun said last time (fx.js checks again right away) */
  if(t==="light"||t==="dark") document.documentElement.dataset.theme=t;
  else if(a==="light"||a==="dark") document.documentElement.dataset.theme=a;
  else { const h=new Date().getHours(); document.documentElement.dataset.theme=(h>=19||h<6)?"dark":"light"; } }catch(e){}
/* opened as the quick-add shortcut: its own icon and name when added to the home screen */
try{ const qa=new URLSearchParams(location.search).get("add"); if(qa==="1"||qa==="me"){ const me=qa==="me";
  const set=(sel,attr,val)=>{ const el=document.querySelector(sel); if(el) el.setAttribute(attr,val); };
  set('link[rel="apple-touch-icon"]',"href",me?"icon-me-180.png?i=2":"icon-add-180.png?i=3");
  set('link[rel="icon"]',"href",me?"icon-me-192.png?i=2":"icon-add-192.png?i=3");
  set('link[rel="manifest"]',"href",me?"manifest-me.json":"manifest-add.json");
  let m=document.querySelector('meta[name="apple-mobile-web-app-title"]'); if(!m){ m=document.createElement("meta"); m.name="apple-mobile-web-app-title"; document.head.appendChild(m); } m.content=me?"➕ אישי":"➕ הוצאה";
  set('meta[name="theme-color"]',"content",me?"#14B8A6":"#FF8F4F");
  document.documentElement.dataset.quick=me?"me":"1";
} }catch(e){}
/* the look: paper by default, "old" when chosen in settings. A phone too old for it gets the earlier one */
try{ if(localStorage.getItem("trip-look")!=="old"&&window.CSS&&CSS.supports("selector(&)")) document.documentElement.dataset.look="deep"; }catch(e){}
