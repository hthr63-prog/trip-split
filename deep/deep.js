/* The paper look. It only arranges and draws: every amount comes from app.js, every change is saved by app.js.
   Off (and out of the way) when the earlier look is chosen in settings; changing the look opens the page again. */
(function(){
"use strict";
const root=document.documentElement; if(root.dataset.look!=="deep") return;
const D=window.DEEP={api:null}, q=(s,e)=>(e||document).querySelector(s), id=s=>document.getElementById(s);
const HE=window.TRIP_LANG!=="en", L=(he,en)=>HE?he:en;
const calm=()=>{ try{ return matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){ return false; } };
const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const el=(tag,cls,html)=>{ const e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; };

/* ---------- icons: one drawn set in place of the emoji ---------- */
{ const s=el("div"); s.hidden=true; s.innerHTML='<svg xmlns="http://www.w3.org/2000/svg">'+Object.entries(window.DEEP_ICONS||{}).map(([k,v])=>`<symbol id="di-${k}" viewBox="0 0 256 256">${v}</symbol>`).join("")+"</svg>"; document.body.prepend(s); }
const ic=(n,k)=>`<svg class="dic"${k?` data-k="${k}"`:""} aria-hidden="true"><use href="#di-${n}"/></svg>`;
const KIND={"🍜":["fork-knife","food"],"💧":["drop","water"],"🛏":["bed","stay"],"🛺":["taxi","ride"],"🎢":["ticket","fun"],"🏋":["barbell","gym"],"🧺":["t-shirt","wash"],"🛍":["shopping-bag","shop"],"✨":["asterisk","other"],"🛵":["scooter","ride"],"🥾":["boot","fun"],"💆":["hand-heart","fun"],"💊":["pill","other"]};
const EMO={"✓":"check","📍":"map-pin","💵":"money","💸":"hand-coins","🔒":"lock-key","🛂":"identification-card","➕":"plus","💳":"credit-card","⏳":"hourglass-medium","🧳":"suitcase-rolling","✈":"airplane-tilt","✏":"pencil-simple","🏦":"bank","🔁":"arrows-clockwise","🗓":"calendar-blank","🔐":"lock-key","🧾":"receipt","👫":"users","💱":"swap","🔢":"password","📅":"calendar-blank","🗑":"trash","↩":"arrow-u-down-right","🔗":"link","▾":"caret-down","▴":"caret-up","🤝":"handshake","📥":"tray-arrow-down","💼":"briefcase","💬":"chat-circle-text","✕":"x","✖":"x","🌏":"globe-hemisphere-east","🌍":"globe-hemisphere-east","🌐":"globe-hemisphere-east","📊":"chart-bar","💜":"star","🎉":"confetti","🥳":"confetti","🔎":"magnifying-glass","📤":"share-network","🏧":"hand-withdraw","🙋":"user","👤":"user","🎁":"gift","☀":"sun","🌙":"moon","⚠":"warning","📋":"clipboard-text","🎤":"microphone","🎙":"microphone","🫨":"vibrate","🔔":"bell","🔕":"bell-slash","🌅":"sun-horizon","🏆":"trophy","🎬":"film-slate","🧭":"compass","⚡":"lightning","📄":"file-text","🔄":"arrows-clockwise","💾":"floppy-disk","📶":"wifi-high","📴":"wifi-slash","📵":"wifi-slash","📱":"device-mobile","📲":"device-mobile","🕘":"clock-counter-clockwise","🕒":"clock","⏰":"alarm","🪙":"coins","💰":"coins","🏙":"buildings","🎯":"target","⚙":"gear","👋":"hand-waving","👥":"users-three","🏠":"house","🔥":"fire","⛔":"prohibit","⛶":"corners-out","🙂":"smiley","👆":"hand-pointing","👍":"thumbs-up","📕":"book-open","⚖":"scales","📡":"map-pin","🛫":"airplane-takeoff","🛬":"airplane-landing","🎒":"suitcase-rolling","🏅":"medal","➖":"minus","📜":"scroll","🪪":"identification-card","➗":"divide","🪄":"magic-wand","👇":"caret-down","📩":"hand-coins","🖨":"printer","📈":"chart-line-up","📉":"chart-line-up","🏨":"bed","✍":"signature","💡":"lightbulb","🌱":"leaf","⭐":"star","🔓":"key","⬆":"arrow-up","🗺":"map-pin","🗂":"briefcase","⇅":"arrows-down-up","⋯":"dots-three","👏":"thumbs-up","🙏":"handshake","🤷":"question","💎":"star","💯":"star","🦉":"moon","🪶":"leaf"};
/* these say nothing once the words are there */
const GONE=/[●ⓘ➜⏪🕺🤖]/u;
const TAIL="[\\ufe0f\\u{1F3FB}-\\u{1F3FF}]*";
const RX=new RegExp("("+[...Object.keys(KIND),...Object.keys(EMO),"🎉"].map(x=>x).join("|")+"|"+GONE.source+")"+TAIL+"(?:\\u200d[♀♂]\\ufe0f?)?\\s?","gu");
const HAS=new RegExp(Object.keys(KIND).concat(Object.keys(EMO)).join("|")+"|"+GONE.source,"u");
/* small print stays plain text; a name that a person typed keeps what they typed */
const PLAIN=".hint,small,.row .m,.toast,option,.sf-sub,.settle-nudge,.err,.bd-hint,.ca-l,.kp-k,title,.daysum,.sf-delta,.tr-wrap li,.ca-tip,.rec span,.note-badge+*";
const KEEP="script,style,textarea,svg,#status,.err,.rc-body,.bk,#title,.note:not(#netNote):not(.tripnote),.dkeep,#landing,#book,.recap,.medal-pop,.burst,.coin,.curitem .sym,[contenteditable]";
function swapText(n){
  const t=n.nodeValue; if(!t||!HAS.test(t)) return; const p=n.parentElement; if(!p||p.closest(KEEP)) return;
  if(p.tagName==="OPTION"||p.closest(PLAIN)){ const w=t.replace(RX,"").replace(/^\s*·\s*/,""); if(w!==t) n.nodeValue=w; return; }
  const f=document.createDocumentFragment(); let at=0, m; RX.lastIndex=0;
  /* "🎉" is a category in the choices and a cheer everywhere else */
  const cheer=!(p.closest("#fCat,#pCat,.cattile,.recent,.cat,.dayhead,.dcat"));
  while((m=RX.exec(t))){ if(m.index>at) f.append(t.slice(at,m.index)); at=m.index+m[0].length; const e=m[1];
    const k= e==="🎉" ? (cheer?["confetti"]:["martini","party"]) : KIND[e] || (EMO[e]?[EMO[e]]:null);
    if(!k) continue; const h=el("template"); h.innerHTML=ic(k[0],k[1]); f.append(h.content); }
  if(at<t.length) f.append(t.slice(at)); const one=f.childNodes.length===1&&f.firstChild.nodeType===1&&f.firstChild; n.replaceWith(f); if(one&&!p.textContent.trim()&&p.children.length===1) one.classList.add("one"); }
function swapIn(r){ if(!r) return; if(r.nodeType===3) return swapText(r); if(r.nodeType!==1||/^(SCRIPT|STYLE)$/.test(r.tagName)) return;
  const w=document.createTreeWalker(r,NodeFilter.SHOW_TEXT), a=[]; let n; while((n=w.nextNode())) if(HAS.test(n.nodeValue)) a.push(n); a.forEach(swapText);
  const ph=r.matches("[placeholder]")?[r,...r.querySelectorAll("[placeholder]")]:r.querySelectorAll("[placeholder]"); for(const e of ph){ const v=e.getAttribute("placeholder"); if(HAS.test(v)) e.setAttribute("placeholder",v.replace(RX,"")); } }

/* ---------- the picture ---------- */
const scene=id_=>`<div class="dsc" id="${id_}" style="--t:-${(performance.now()/1000+40).toFixed(2)}s" aria-hidden="true"><i class="sky"></i><i class="str"><b class="z-st0"></b><b class="z-st1"></b></i><i class="sun"><b class="z-sun"></b></i><i class="lan">${[0,1,2,3,4].map(i=>`<b class="z-o${i}"></b>`).join("")}</i><i class="far"></i><i class="mid"></i><i class="pal"><span><b class="z-p1"></b><b class="z-p0"></b></span></i><i class="near"></i><i class="front"></i></div>`;
const app=id("app"), hero=el("section","dhead"); hero.id="dhead";
hero.innerHTML=scene("dscene")+`<div class="dtop"><div class="dname"><b id="dTitle"></b><small><span id="dDay"></span><i id="dDot"></i><button type="button" id="dSync"></button></small></div><button type="button" id="dVisa" hidden></button><button type="button" id="dTheme"></button></div><div class="dmid" id="dBal"></div><div class="dmid dside" id="dSide" hidden><div><p id="dLbl"></p><b id="dBig" class="num"></b></div><button type="button" class="dcur" id="dCur2"></button></div>`;
app.prepend(hero);
/* everything is moved once, here; ids stay, so the app keeps finding its own parts */
const shared=id("viewShared"), ticket=id("ticket"), ledCard=id("ledger").parentElement;
id("dBal").append(ticket);
ledCard.classList.add("card","dled");
{ const m=el("section","card dmore"); m.id="dMoreCard"; m.innerHTML=`<div class="card-head"><h2>${L("עוד","More")}</h2></div><div class="dlist" id="dList"></div>`;
  shared.append(id("insight"),ledCard,id("convPanel"),m);
  const row=(i,t,sid,fn)=>{ const b=el("button","drow",`${ic(i)}<span><b>${t}</b><small id="${sid}"></small></span>${ic("caret-left")}`); b.type="button"; b.onclick=()=>{ D.api.buzz(5); fn(); }; id("dList").append(b); return b; };
  row("identification-card",L("הדרכון שלנו","Our passport"),"dPassS",()=>id("pstamp").click());
  row("map-pin",L("איפה אנחנו עכשיו","Where we are now"),"dHereS",()=>id("heroHere").click());
  row("coins",L("המטבע שמשלמים בו","The currency you pay in"),"dLocS",()=>id("localBtn").click());
  const bx=el("div","dbreak"); bx.id="dBreak"; bx.append(id("breakdown")); const tr=el("div"); tr.id="dTrans"; bx.append(tr); id("dList").append(bx); }
app.append(id("sofar"));
/* the language button lives in the settings here */
{ const b=id("langBtn"), w=el("div","dlang",`<span>${L("שפה · Language","Language · שפה")}</span>`); if(b){ w.append(b); id("lookSeg").parentElement.append(w); } }
id("pLedger").parentElement.className="card dled"; id("pLedger").parentElement.before(id("journeyMe"));
id("lSearch").placeholder=id("pSearch").placeholder=L("חיפוש: שם, עיר, תאריך","Search: name, town, date");
/* the search button and "back to the top", at the lower left */
{ const w=el("div"); w.id="dfab"; w.innerHTML=`<button id="dup" type="button" hidden aria-label="${L("חזרה למעלה","Back to the top")}">${ic("arrow-up")}</button><button id="daskb" type="button" aria-label="${L("חיפוש ושאלות","Search and ask")}">${ic("magnifying-glass")}</button>`; id("tabbar").before(w);
  id("dup").onclick=()=>scrollTo({top:0,behavior:calm()?"auto":"smooth"}); id("daskb").onclick=()=>ask(); }
/* icons of the bar */
for(const [s,n] of [['[data-v="shared"]',"users"],['[data-v="personal"]',"wallet"],['[data-v="stats"]',"chart-bar"],['[data-v="acct"]',"user"],["#tabAdd","plus"]]){ const b=q("#tabbar "+s), v=b&&b.querySelector("svg"); if(v) v.outerHTML=ic(n); }
swapIn(document.body);
new MutationObserver(ms=>{ for(const m of ms){ if(m.type==="childList") m.addedNodes.forEach(swapIn); else if(m.type==="characterData") swapText(m.target); else { const v=m.target.getAttribute("placeholder"); if(v&&HAS.test(v)) m.target.setAttribute("placeholder",v.replace(RX,"")); } } }).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["placeholder"]});

const paint=()=>{ const n=root.dataset.theme==="dark"; id("dTheme").innerHTML=ic(n?"sun":"moon"); id("dTheme").setAttribute("aria-label",n?L("מצב יום","Day"):L("מצב לילה","Night")); const m=q('meta[name="theme-color"]'); if(m) m.content=n?"#22132A":"#A9D3D6"; };
new MutationObserver(paint).observe(root,{attributes:true,attributeFilter:["data-theme"]}); paint();

/* the globe in the colours of the picture */
D.globe=()=>root.dataset.theme==="dark"?{bg0:"#1D1226",bg1:"#2B1A2D",glow:"rgba(239,166,180",sea:["#4A3560","#352043","#231530"],land:["#8A5673","#6B3F5C"]}:{day:1,bg0:"#A9D3D6",bg1:"#D8ECE4",glow:"rgba(255,251,247",sea:["#B7DEDF","#8FC4C8","#74AEB5"],land:["#FBE9D2","#F0CFA8"]};

/* ---------- after every render of the app ---------- */
D.settleText=d=>{ const A=D.api, me=A.me(), f=A.fem(d.from); return d.to===me ? L(A.nm(d.from)+(f?" העבירה לך":" העביר לך"),A.nm(d.from)+" paid me") : d.from===me ? L("העברת"+" ל"+A.nm(d.to),"I paid "+A.nm(d.to)) : L(A.nm(d.from)+" ← "+A.nm(d.to),A.nm(d.from)+" → "+A.nm(d.to)); };
const curBtn=b=>{ const A=D.api, c=A.CUR[A.showCur()]||{}; b.innerHTML=`<span>${esc(c.sym||A.showCur())}</span>${ic("caret-down")}`; b.setAttribute("aria-label",L("להציג את הסכומים ב: ","Show amounts in: ")+(c.name||"")); b.onclick=()=>{ A.buzz(6); A.openCurPicker(L("להציג את הסכומים ב…","Show the amounts in…"),A.showCur(),A.setShow); }; };
/* a long amount gets smaller letters, so it is never cut */
const fit=(e,big)=>{ const n=e.textContent.length; e.style.fontSize=Math.min(big,Math.round(big*6.4/Math.max(6.4,n)))+"px"; };
let lastV=null;
/* the balance, its two buttons and the currency. The app may draw this part alone (after "cancel"), so it is watched */
const DO=new MutationObserver(()=>{ if(D.api&&D.api.view()==="shared"&&D.api.me()) bal(); });
function bal(){ DO.disconnect();
    const V=id("verdict"), D0=id("debts"), a=V.querySelector(".amt"); if(a) fit(a,80);
    V.classList.toggle("done",!a);
    let c=id("dCur"); if(!c){ c=el("button","dcur"); c.id="dCur"; c.type="button"; } curBtn(c);
    const first=D0.querySelector(".debt"); (first&&!first.classList.contains("payf")?first:D0).append(c);
    const T=id("dTrans"); T.innerHTML=""; D0.querySelectorAll(":scope > .settle-nudge, :scope > .tr-wrap, :scope > .share-bal").forEach(x=>T.append(x));
    id("dBreak").hidden=!id("breakdown").childElementCount&&!T.childElementCount;
    DO.observe(D0,{childList:true}); }
/* the header of the other screens: always the number that the switch under it is on */
let sf0=null;
D.side=()=>{ const A=D.api; if(!A) return; const v=A.view(), me=A.me(); if(v==="shared"&&me) return; const big=id("dBig"), lb=id("dLbl"); let t="", x=null;
  if(!me) t=L("ברוכים הבאים","Welcome");
  else if(v==="personal"){ if(!A.acctOpen()) t=L("האישי שלך","Your own"); else if(sf0){ t=sf0.t; x=sf0.x; } else { t=L("הוצאת היום","You spent today"); x=0; } }
  else { x=A.statItems().reduce((s,i)=>s+A.spend(i),0); t=!A.stMine()?L("הוצאתם ביחד בטיול","Together, the trip so far"):A.acctOpen()?L("הוצאת בטיול","You spent on the trip"):L("החלק שלך במשותף","Your part of the shared"); }
  lb.textContent=me?t:""; big.textContent=x==null?(me?A.nm(me):t):A.fmt(x,A.showCur()); fit(big,50); curBtn(id("dCur2")); id("dCur2").hidden=x==null; };
D.after=()=>{ const A=D.api; if(!A) return; const S=A.S(), v=A.view(), me=A.me(), on=A.loaded();
  id("dTitle").textContent=(S.trip||L("החשבון של הטיול","Trip")).replace(/[^\p{L}\p{N}\p{P} ]/gu,"").trim();
  const st=A.tripStart(), n=st?A.daysBetween(st,A.todayStr())+1:0, ct=(A.CTRY[S.localCur]||"").split(" ").slice(1).join(" ");
  id("dDay").textContent=n>0 ? L("יום ","Day ")+n+(ct?", "+ct:"") : (id("heroDay").textContent+" "+id("heroSince").textContent.replace(/[^\p{L}\p{N} ]/gu,"")).trim(); id("dhead").classList.toggle("dlong",id("dDay").textContent.length>18);
  const vi=on&&!S.home?A.visaInfo(S.localCur):null, vb=id("dVisa"), chip=q("#heroChips .hero-visa"); vb.hidden=!chip||v!=="shared";
  if(chip){ vb.innerHTML=ic("identification-card")+`<span>${vi&&vi.days?L("ויזה","Visa")+"<br>"+(vi.left<0?L("עברה","over"):vi.left+L(" ימים"," days")):L("ויזה","Visa")}</span>`; vb.classList.toggle("hot",!!(vi&&vi.days&&vi.left<=7)); vb.onclick=()=>chip.click(); }
  const B=v==="shared", scr=B?"shared":v;
  hero.classList.toggle("dmini",!B||!me); id("dBal").hidden=!B||!me; id("dSide").hidden=B&&!!me; id("dscene").classList.toggle("sm",!B||!me);
  root.dataset.dv=scr;
  if(B&&me) bal();
  else D.side();
  id("dPassS").textContent=ct; id("dHereS").textContent=id("heroHere").textContent.trim(); id("dLocS").textContent=(A.CUR[S.localCur]||{}).name||"";
  /* the order of the screen */
  const sf=id("sofar"); if(B){ const lb=id("laterBox"); const anchor=id("insight"); if(id("recentChips").previousElementSibling) shared.prepend(id("recentChips")); if(lb&&lb.parentNode!==shared) shared.insertBefore(lb,id("recentChips").nextSibling); if(sf.parentNode!==shared) shared.insertBefore(sf,anchor); if(lb&&lb.nextElementSibling!==sf) shared.insertBefore(lb,sf); }
  else if(v==="personal"){ const p=id("pBody"); if(sf.parentNode!==p) p.prepend(sf); }
  if(lastV!==v){ if(lastV&&!calm()&&scrollY<200){ hero.querySelectorAll(".dsc i").forEach((e,i)=>e.animate([{translate:-[6,6,10,34,14,30,48,48,64][i]+"px 0"},{translate:"0 0"}],{duration:620,easing:"cubic-bezier(.2,.8,.2,1)"})); } lastV=v; }
  onS(); };
id("dSync").onclick=()=>id("syncDot").click(); id("dTheme").onclick=()=>{ const A=D.api; A.buzz(6); A.applyTheme(root.dataset.theme==="dark"?"light":"dark"); A.redraw(); };
new MutationObserver(()=>{ const s=id("syncDot"); id("dSync").textContent=s.hidden?"":(s.querySelector("span").textContent||"").trim(); id("dDot").hidden=s.hidden; id("dDot").className=s.dataset.st||""; }).observe(id("syncDot"),{attributes:true,attributeFilter:["hidden","data-st"],childList:true,subtree:true,characterData:true});

/* the categories as torn strips of paper, one over the other */
const EDGE=[[0,5,2,7,3,8,4,6,1,6,3,7,2,6,4],[4,1,6,2,7,3,5,8,3,6,1,5,7,2,5],[2,7,3,5,1,6,8,3,6,2,7,4,1,6,3]];
function strips(box){ const b=id(box); if(!b) return; const rows=[...b.querySelectorAll(":scope > .cat")]; b.classList.toggle("dstr",rows.length>0); let sum=0; const w=rows.map(r=>{ const v=parseFloat((r.querySelector(".bar i")||{style:{}}).style.width)||0; sum+=v; return v; });
  rows.forEach((r,i)=>{ if(r.dataset.s) return; r.dataset.s=1; const h=Math.round(54+w[i]/(sum||1)*96), e=EDGE[i%3], k=(r.querySelector(".dic")||{dataset:{}}).dataset.k||kindOf(r.firstElementChild.textContent); r.dataset.k=k||"other"; r.style.height=h+"px"; r.style.zIndex=40-i;
    const s=el("template"); s.innerHTML=`<svg class="dtorn" viewBox="0 0 420 ${h+10}" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H420V${h}L${e.map((y,j)=>`${420-j*30} ${h+y}`).join("L")}Z"/></svg>`; r.prepend(s.content); }); }
/* also when only one card is drawn again (a switch, a search, a day that opens) */
for(const k of ["stCats","pCats"]) if(id(k)) new MutationObserver(()=>strips(k)).observe(id(k),{childList:true});
const kindOf=t=>{ for(const k in KIND) if(t.includes(k)) return KIND[k][1]; return ""; };

/* ---------- "how much today": the shared screen counts what is shared, the personal one your part of it with your own ---------- */
D.sofar=c=>{ const A=D.api; if(!A) return; const F=v=>A.fmt(v,A.showCur()), V=i=>A.spend(i), sum=l=>l.reduce((a,i)=>a+V(i),0), box=id("sofar");
  let o=id("dSum"); if(!o){ o=el("div"); o.id="dSum"; id("sfDay").before(o); const p=el("div"); p.id="dPace"; id("sfDay").after(p); }
  const P=id("dPace"), me=A.me(), In=l=>l.filter(c.inScope), rd=v=>F(v>=5?Math.round(v):v), two=A.active().length===2;
  if(!c.personal){ /* the shared screen: what the two spent together. Your own expenses are not in it */
    const its=In(c.shared), T=sum(its), mine=sum(In(c.part)), paid=me?its.reduce((s,i)=>s+V(i)*A.paidShare(i,me),0):0;
    o.innerHTML=`<p>${esc(L("הוצאתם ביחד ","Together you spent ")+c.scopeWord)}</p><b class="num" id="dSumB"></b><small>${its.length?nOf(its):L("עוד לא נרשמו הוצאות משותפות","No shared expenses yet")}</small>`;
    P.innerHTML=pace(c,T,c.shared,L("תגיעו","you will reach"),1)+spreadsIn(c,c.shared)+(me&&its.length?`<div class="dtwo"><div><span>${L("החלק שלך","Your part")}</span><b class="num">${F(mine)}</b></div><div><span>${L("שילמת","You paid")}</span><b class="num">${F(paid)}</b></div></div>`:"");
    roll(id("dSumB"),T,c.scope+c.day+c.personal); return; }
  const all=[...c.part,...(c.mine||[])], a=sum(In(c.part)), b=c.mine?sum(In(c.mine)):0, T=a+b;
  o.innerHTML=`<p>${esc(L("הוצאת ","You spent ")+c.scopeWord)}</p><b class="num" id="dSumB"></b><small>${b>.5?L(`${rd(a)} במשותף ועוד ${rd(b)} לבד`,`${rd(a)} shared and ${rd(b)} alone`):a>.5?L("הכול מהמשותף","All of it shared"):""}</small>`;
  roll(id("dSumB"),T,c.scope+c.day+c.personal); sf0={t:L("הוצאת ","You spent ")+c.scopeWord,x:T}; D.side();
  P.innerHTML=pace(c,T,all,L("תגיע","you will reach"),1)+spreadsIn(c,all); };
/* the small pictures on a folded day: what kinds of expenses are in it */
D.mini=l=>{ const s=el("span","dminis"); s.setAttribute("aria-hidden","true"); s.innerHTML=[...new Set(l.map(i=>i.kind==="transfer"?"hand-coins":i._pfx?"credit-card":i._fee?"":ICAT[i.cat]?i.cat:"other").filter(Boolean))].slice(0,5).map(k=>k==="other"||ICAT[k]?`<i data-k="${KCAT[k]||"other"}">${ic(ICAT[k]||"asterisk")}</i>`:`<i>${ic(k)}</i>`).join(""); return s; };
const nOf=l=>{ const n=new Set(l.map(i=>i._of||i.id)).size; return n===1?L("הוצאה אחת","1 expense"):n+L(" הוצאות"," expenses"); };
function badge(v,a,w){ const A=D.api, d=v-a; if(!(a>0)) return ""; return Math.abs(d)<a*.03 ? `<em class="dbg">${L("כמו ","Same as ")+w}</em>` : `<em class="dbg ${d>0?"up":"dn"}">${A.fmt(Math.round(Math.abs(d))||Math.abs(d),A.showCur())} ${d>0?L("מעל ","above ")+w:L("מתחת ל","below ")+(HE&&w[0]==="ה"?w.slice(1):w)}</em>`; }
function pace(c,T,list,will,full){ const A=D.api, F=v=>A.fmt(v>=100?Math.round(v):v,A.showCur()), sumFor=f=>list.filter(f).reduce((s,i)=>s+A.spend(i),0), ok=c.preTrip?c.pre:c.onTrip, days=c.pDays; if(!(days>0)) return "";
  const avgW=L("הממוצע","the average"), tot=sumFor(ok), avg=tot/days, line=(t,b)=>full?`<p>${t} ${b||""}</p>`:`<small>${t}</small>`;
  if(c.scope==="day"){ const prev=days>1?(tot-sumFor(i=>ok(i)&&c.inScope(i)))/(days-1):avg;
    if(c.past) return full?`<p>${badge(T,prev,avgW)}</p>`:"";
    if(!(T>0)) return full?`<p>${L("היום עוד לא נרשם כלום. יום ממוצע: ","Nothing yet today. An average day: ")}<b>${F(prev)}</b></p>`:"";
    const e=c.preTrip?null:A.dayEstimate(T,ok,sumFor); if(!e) return ""; if(e.value<=T*1.005) return full?`<p>${badge(T,prev,avgW)}</p>`:""; return line(L(`בקצב הזה ${will} היום ל-`,`At this pace ${will} today `)+`<b>${F(e.value)}</b>`,badge(e.value,prev,avgW)); }
  if(c.scope==="month"&&!c.preTrip){ const e=monthEnd(c,list,ok,avg); if(!e) return ""; return line(L(`בקצב הזה ${will} ${c.scopeWord} ל-`,`At this pace ${will} this month `)+`<b>${F(e.v)}</b>`,badge(e.v,avg*e.dim,L("חודש ממוצע","an average month")))+(full?`<small>${e.left===0?L("זה היום האחרון בחודש","The last day of the month"):e.left===1?L("נשאר יום אחד בחודש","1 day left this month"):L(`נשארו ${e.left} ימים בחודש`,`${e.left} days left this month`)}${L(". חודש ממוצע: ",". An average month: ")}${F(avg*e.dim)}</small>`:""); }
  if(!full) return ""; if(c.scope==="town"&&c.days>0) return `<p>${L("ממוצע ליום: ","Per day: ")}<b>${A.fmt(T/c.days,A.showCur())}</b> ${days>c.days?badge(T/c.days,avg,L("הממוצע בטיול","the trip's average")):""}</p>`;
  return `<p>${L("ממוצע ליום: ","Per day: ")}<b>${A.fmt(avg,A.showCur())}</b></p>`; }
/* the month: what is spent, today's estimate, and the days ahead at the pace of this month's full days */
function monthEnd(c,list,ok,avg){ const A=D.api, td=c.today, [y,m,d]=td.split("-").map(Number), dim=new Date(y,m,0).getDate(), sf=f=>list.filter(f).reduce((s,i)=>s+A.spend(i),0);
  const T=sf(c.inScope), now=sf(i=>c.inScope(i)&&i.date===td), pw=sf(i=>c.inScope(i)&&ok(i)&&i.date<td), st=A.tripStart(), from=st&&st>c.ym+"-01"?st:c.ym+"-01", full=Math.max(0,A.daysBetween(from,td));
  const e=now>0?A.dayEstimate(now,ok,f=>list.filter(f).reduce((s,i)=>s+A.spend(i),0)):null, today=now>0?(e?e.value:now):avg; return {v:D.monthForecast(T,now,today,pw,full,dim-d,avg),dim,left:dim-d}; }
D.monthForecast=(T,now,today,past,full,left,avg)=>T-now+today+(full>0?past/full:avg)*left;
function spreadsIn(c,l){ if(c.scope!=="day") return ""; const A=D.api, by=new Map(); for(const i of l) if(i._of&&i._parts&&c.inScope(i)){ const o=by.get(i._of)||{i,v:0}; o.v+=A.spend(i); by.set(i._of,o); }
  return [...by.values()].slice(0,2).map(o=>`<small>${L("כולל ","Includes ")}${A.fmt(o.v>=5?Math.round(o.v):o.v,A.showCur())} ${L("מ","from ")}"${esc(o.i.desc||L("הוצאה","expense"))}", ${L(`יום ${o.i._part} מתוך ${o.i._parts}`,`day ${o.i._part} of ${o.i._parts}`)}</small>`).join(""); }
/* the number rolls to its new value and always ends on the exact text */
const LAST=new Map(); function roll(e,to,key){ const A=D.api, k="s", f=LAST.get(k); LAST.set(k,to); e.textContent=A.fmt(to,A.showCur()); fit(e,42); if(calm()||f==null||f===to||document.hidden) return; const end=e.textContent, t0=performance.now();
  const s=t=>{ if(!e.isConnected||LAST.get(k)!==to) return; const x=Math.min(1,(t-t0)/480), p=1-Math.pow(1-x,4); e.textContent=x<1?A.fmt(Math.round(f+(to-f)*p),A.showCur()):end; if(x<1) requestAnimationFrame(s); }; requestAnimationFrame(s); setTimeout(()=>{ if(e.isConnected&&LAST.get(k)===to) e.textContent=end; },800); }

/* ---------- search and ask: worked out on the phone, nothing leaves it ---------- */
const CW={"באט":"THB","בהט":"THB","฿":"THB",baht:"THB",thb:"THB","שקל":"ILS","שקלים":"ILS","₪":"ILS",'ש"ח':"ILS",shekel:"ILS",shekels:"ILS",ils:"ILS","דולר":"USD","דולרים":"USD","$":"USD",dollar:"USD",dollars:"USD",usd:"USD","יורו":"EUR","אירו":"EUR","€":"EUR",euro:"EUR",euros:"EUR",eur:"EUR","קיפ":"LAK","₭":"LAK",kip:"LAK","דונג":"VND","₫":"VND",dong:"VND"};
const CK=Object.keys(CW).sort((a,b)=>b.length-a.length).map(s=>s.replace(/[$]/g,"\\$&")).join("|"), CRX=new RegExp("^\\s*([\\d,.]+)\\s*("+CK+")\\s*(?:כמה זה|זה כמה)?\\s*(?:ב|ל|in |to )?\\s*("+CK+")?\\s*\\??\\s*$","i"), CRY=new RegExp("^\\s*(₪|\\$|€|฿|₭|₫)\\s*([\\d,.]+)\\s*$");
const MONTHS=["ינואר","פברואר","מרץ","אפריל","מאי","יוני","יולי","אוגוסט","ספטמבר","אוקטובר","נובמבר","דצמבר"], MEN=["january","february","march","april","may","june","july","august","september","october","november","december"];
const STOP=/^(ו?כמה|ו?מה|הוצאתי|הוצאנו|הוצאת|הוצאתם|הוצאות|הוצאה|יצא|יצאו|עלה|עלו|עלתה|לי|לנו|על|של|את|שלי|שלנו|היה|היו|יש|סך|סהכ|הכל|הכול|בסך|עד|עכשיו|אני|אנחנו|החודש|בחודש|חודש|השבוע|שבוע|היום|אתמול|בטיול|הטיול|כל|שילמתי|שילמנו|ששילמתי|שילמה|ששילמה|שילם|ששילם|במזומן|מזומן|בכרטיס|כרטיס|לבד|ביחד|אישי|אישיות|הכי|יקר|יקרה|יקרות|גדולה|גדול|ממוצע|הממוצע|ליום|יומי|היומי|ביום|how|much|did|i|we|spend|spent|on|in|the|this|month|week|today|yesterday|trip|all|total|average|per|day|cash|card|most|expensive|biggest|paid|by|alone|my|our)$/;
function periodOf(t,raw){ const A=D.api, td=A.todayStr(), st=A.tripStart()||"0000", y=td.slice(0,4), m=/(^|\s)(\d{1,2})[./](\d{1,2})(?=\s|$|\?)/.exec(raw), has=r=>r.test(t);
  if(m&&+m[3]>=1&&+m[3]<=12){ const p=x=>String(x).padStart(2,"0"); let d=y+"-"+p(m[3])+"-"+p(m[2]); if(d>td) d=(y-1)+d.slice(4); return {f:i=>i.date===d,n:1,w:L("ב-","on ")+(+m[2])+"."+(+m[3]),raw:m[0]}; }
  if(has(/אתמול|yesterday/)){ const d=A.dayAdd(td,-1); return {f:i=>i.date===d,n:1,w:L("אתמול","yesterday")}; }
  if(has(/שבוע|week/)){ const d=A.dayAdd(td,-6); return {f:i=>i.date>=d&&i.date<=td,n:7,w:L("ב-7 הימים האחרונים","in the last 7 days")}; }
  const mon=ym=>{ const from=ym+"-01"<st?st:ym+"-01", [a,b]=ym.split("-").map(Number), last=ym+"-"+String(new Date(a,b,0).getDate()).padStart(2,"0"), to=last>td?td:last; return {f:i=>(i.date||"").slice(0,7)===ym,n:Math.max(1,A.daysBetween(from,to)+1),w:HE?"ב"+MONTHS[b-1]:"in "+MEN[b-1]}; };
  if(has(/ (ה|ב|ל)?חודש |month/)) return mon(td.slice(0,7));
  for(let i=0;i<12;i++) if(new RegExp(" ב?"+MONTHS[i]+" | "+MEN[i]+" ").test(t)){ let ym=y+"-"+String(i+1).padStart(2,"0"); if(ym>td.slice(0,7)) ym=(y-1)+ym.slice(4); return {...mon(ym),rm:new RegExp(" ב?"+MONTHS[i]+" | "+MEN[i]+" ")}; }
  const stays=A.tripStops(), own=A.stayDays(stays); for(const s of stays){ const n=A.catNorm(s.n).trim(); if(!n) continue; const r=new RegExp(" [בלהמ]?"+n.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+" "); if(r.test(t)){ const days=[...own].filter(([,k])=>stays[k].n===s.n).length; return {f:i=>i.town?i.town===s.n:own.has(i.date)&&stays[own.get(i.date)].n===s.n,n:Math.max(1,days),w:L("ב","in ")+s.n,rm:r}; } }
  if(has(/ [ולמב]?היום |today/)) return {f:i=>i.date===td,n:1,w:L("היום","today")};
  return {f:i=>(i.date||"")<=td,n:Math.max(1,A.daysBetween(st==="0000"?td:st,td)+1),w:L("בטיול","on the trip"),all:1}; }
const card=(l,v,s,b)=>`<div class="dan" role="status"><p>${l}</p>${v?`<b class="num">${v}</b>`:""}${s?`<small>${s}</small>`:""}${b||""}</div>`, go=(a,t,c)=>`<button type="button" class="btn ${c||""}" data-go="${esc(a)}">${esc(t)}</button>`;
D.answer=raw=>{ const A=D.api, S=A.S(), me=A.me(), t=A.catNorm(raw), has=r=>r.test(t), F=v=>A.fmt(v,A.showCur()), sum=l=>l.reduce((s,i)=>s+A.spend(i),0); if(t.trim().length<2) return ""; let m;
  const no=`<p class="dps">${L("לא הבנתי. אפשר לכתוב שם של הוצאה, קטגוריה, עיר או תאריך, או אחת מהשאלות למטה.","I did not get that. Try the name of an expense, a category, a town or a date, or one of the questions below.")}</p>`, locked=()=>card(L("זה בתוך האישי, והוא נעול","That is in your own part, and it is locked"),"","",go("me",L("לפתוח את האישי","Open it")));
  if((m=CRX.exec(raw))||(m=CRY.exec(raw))&&(m=[0,m[2],m[1]])){ const a=+m[1].replace(/,/g,""), f=CW[m[2].toLowerCase()], g=m[3]?CW[m[3].toLowerCase()]:f==="ILS"?S.localCur:"ILS"; if(a>0&&f&&g&&f!==g) return card(A.fmt(a,f)+L(" הם"," is"),A.fmt(A.conv(a,f,g),g),L("לפי השער של היום","At today's rate")); }
  if(has(/ (מי )?(חייב|חייבת|חייבים) | ה?מאזן | התחשבנות |owe|balance|settle/)){ const c=A.compute(), ds=c.debts.filter(d=>!me||d.from===me||d.to===me); if(!ds.length) return card(L("אתם מאוזנים","You are even")); return ds.map(d=>card(d.to===me?A.nm(d.from)+L(A.fem(d.from)?" חייבת לך":" חייב לך"," owes you"):d.from===me?L(A.fem(me)?"את חייבת ל":"אתה חייב ל","You owe ")+A.nm(d.to):A.nm(d.from)+" ← "+A.nm(d.to),F(d.amt),"",A.canWrite()?go("settle",L("לסגור חשבון","Settle up"),"primary"):"")).join(""); }
  if(has(/ ה?ו?ויזה | דרכון |visa|passport/)){ const v=A.visaInfo(S.localCur); return v&&v.days?card(L("הוויזה בתוקף עד","The visa is good until"),A.shortDate(v.last),v.left<0?L("עבר הזמן","It is over"):L(`נשארו ${v.left} ימים`,`${v.left} days left`),go("visa",L("לוויזה","Visa"))):card(L("עוד לא רשמתם ויזה","No visa is noted yet"),"","",go("visa",L("לרשום ויזה","Note it"))); }
  const spent=has(/ (הוצאתי|הוצאנו|שילמתי|שילמנו|שילמה|שילם|הוצאות|spend|spent|paid) /);
  if(!spent&&has(/ (ב|ה)?(מזומן|ארנק) |wallet|cash/)){ if(!A.acctOpen()) return locked(); const w=Object.entries(A.cashBalances()).filter(x=>Math.abs(x[1])>.004).sort((a,b)=>(b[0]===S.localCur)-(a[0]===S.localCur)||A.conv(b[1],b[0],"ILS")-A.conv(a[1],a[0],"ILS")); return card(L("יש לך בארנק","In your wallet"),w[0]?A.fmt(w[0][1],w[0][0]):A.fmt(0,S.localCur),w.slice(1).map(x=>L("ועוד ","and ")+A.fmt(x[1],x[0])).join(", "),go("wallet",L("לארנק","Wallet"))); }
  if(!spent&&has(/ [במה]{0,2}(תקציב|בנק) | נשאר | יספיק | נגמר |budget|bank|left/)){ if(!A.acctOpen()) return locked(); const r=A.budgetCalc(); if(!r) return card(L("עוד לא הגדרת תקציב","No budget is set yet"),"","",go("budget",L("להגדיר תקציב","Set one"))); const w=A.runwayCalc(r); return card(r.left<0?L("עברת את התקציב ב-","Over the budget by"):L("נשאר לך בבנק","Left in the bank"),A.fmt(Math.abs(r.left),r.cur),w&&w.days!=null?L(`בקצב הזה, עם המזומן, מספיק לעוד ${w.days} ימים`,`At this pace, with the cash, it lasts ${w.days} more days`):"",go("budget",L("לתקציב","Budget"))); }
  const per=periodOf(t,raw), others=A.active().filter(p=>p.id!==me); let payer=has(/ ש?שילמתי | i paid /)?me:""; for(const p of A.active()) if(new RegExp(" (ש?(שילמה|שילם) "+A.catNorm(p.name).trim()+"|"+A.catNorm(p.name).trim()+" ש?(שילמה|שילם)|"+A.catNorm(p.name).trim()+" paid) ").test(t)) payer=p.id;
  const pm=has(/ ב?מזומן |cash/)?"cash":has(/ ב?כרטיס |card/)?"card":"", own=has(/ (לבד|אישי|אישיות) |alone/);
  let base=A.catNorm(per.raw?raw.replace(per.raw," "):raw); if(per.rm) base=base.replace(per.rm," "); const rest=base.trim().split(" ").filter(x=>x&&!STOP.test(x)&&!(payer&&A.catNorm(A.nm(payer)).trim()===x)).join(" ");
  const num=/^(.*\D)\s(\d+(?:\.\d+)?)$/.exec(rest), bare=rest.replace(/^[בלהמ](?=[א-ת]{3})/,""), hit=i=>{ const n=A.catNorm(i.desc); return n.includes(rest)||bare.length>2&&n.includes(bare); };
  const locked0=!A.acctOpen(), mineAll=locked0?[]:A.PT(), sh=S.items.filter(i=>i.kind!=="transfer"); let cat="", name=false;
  if(rest){ const c=A.CATS.find(([k,n])=>{ const w=A.catNorm(n.replace(/^\S+\s/,"")).trim(); return w===rest||w===bare||w.split(" ").includes(bare)&&bare.length>2; }); if(c) cat=c[0]; else if([...sh,...mineAll].some(hit)) name=true; else cat=num?"":A.guessCat(rest,[])||""; }
  if(num&&!spent&&per.all&&A.canWrite()) return card(L("להוסיף ","Add ")+esc(num[1].trim())+"?",A.fmt(+num[2],S.localCur),A.catName(A.guessCat(num[1],sh)||"other").replace(/^\S+\s/,"")+L(", היום",", today"),go("add:"+rest,L("להמשיך להוספה","Go on"),"primary"));
  if(rest&&!cat&&!name) return no;
  const good=i=>per.f(i)&&(!cat||(i.cat||"other")===cat)&&(!name||hit(i))&&(!pm||(i.pm||"cash")===pm), pays=i=>!payer||A.paidShare(i,payer)>0;
  const M=own?[]:A.spreadAll(A.myShareItems()).filter(i=>good(i)&&pays(i)), P=payer&&payer!==me?[]:A.spreadAll(mineAll).filter(good), B=own?[]:A.spreadAll(sh).filter(i=>good(i)&&pays(i)), mine=sum(M)+sum(P), both=payer?B.reduce((s,i)=>s+A.spend(i)*A.paidShare(i,payer),0):sum(B);
  const src=new Map(); for(const i of B) src.set(i._of||i.id,{i:sh.find(x=>x.id===(i._of||i.id))||i}); for(const i of P) src.set(i._of||i.id,{i:mineAll.find(x=>x.id===(i._of||i.id))||i,own:1}); const list=[...src.values()], what=name?`"${esc(rest)}"`:cat?A.catName(cat).replace(/^\S+\s/,""):"", on=what?L("על ","on ")+what+" ":"";
  if(!list.length) return card((what?what+" ":"")+per.w,"",L("לא נמצאו הוצאות כאלה","No such expenses"));
  const row=o=>`<li><button type="button" data-go="${esc((o.own?"mine:":"list:")+(o.i.desc||""))}"><span class="cattile dt" data-k="${KCAT[o.i.cat]||"other"}">${ic(ICAT[o.i.cat]||"asterisk")}</span><span><b>${esc(o.i.desc||L("הוצאה","Expense"))}</b><small>${A.shortDate(o.i.date)}, ${o.own?L("לבד","alone"):esc(A.payName(o.i))}</small></span><b class="num">${A.fmt(+o.i.amount,o.i.cur)}</b></button></li>`;
  if(has(/ הכי |most|biggest/)) return card(L("הכי יקר ","The most expensive ")+per.w,"","",`<ul>${list.sort((a,b)=>A.spend(b.i)-A.spend(a.i)).slice(0,3).map(row).join("")}</ul>`);
  if(has(/ (ה?ממוצע|ביום|ליום) |average|per day/)) return card(L(`ממוצע ליום ${on}${per.w}${me?", החלק שלך":""}`,`Per day ${on}${per.w}${me?", your part":""}`),F((me?mine:both)/per.n),(me&&both?L("כולם יחד: ","All together: ")+F(both/per.n)+L(" ליום, "," a day, "):"")+L(`ב-${per.n} ימים`,`${per.n} days`)+(locked0&&me?L(". בלי האישי, הוא נעול",". Without your own, it is locked"):""));
  const head=payer?(payer===me?L("שילמת ","You paid "):A.nm(payer)+L(A.fem(payer)?" שילמה ":" שילם "," paid ")):me?L("הוצאת ","You spent "):L("הוצאתם ","Spent "), val=payer?both+(payer===me?sum(P):0):me?mine:both;
  return card(head+on+per.w,F(val),[!payer&&me&&both?L(others.length===1?"שניכם יחד: ":"כולכם יחד: ","All together: ")+F(both):me&&!payer?L("רק שלך לבד","Only yours"):"",list.length===1?L("הוצאה אחת","1 expense"):list.length+L(" הוצאות"," expenses"),locked0&&me?L("בלי האישי, הוא נעול","without your own, it is locked"):""].filter(Boolean).join(", "),`<ul>${list.sort((a,b)=>(b.i.date||"").localeCompare(a.i.date||"")).slice(0,4).map(row).join("")}</ul>`+(list.length>4&&(name||cat)?go("list:"+(name?rest:what),L("לכל ההוצאות ברשימה","All of them in the list")):"")); };
const KCAT={food:"food",water:"water",stay:"stay",transport:"ride",ride:"ride",scooter:"ride",flights:"ride",fun:"fun",tours:"fun",massage:"fun",party:"party",gym:"gym",laundry:"wash",shop:"shop",other:"other"}, ICAT={food:"fork-knife",water:"drop",stay:"bed",transport:"taxi",ride:"taxi",scooter:"scooter",flights:"airplane-tilt",fun:"ticket",tours:"boot",massage:"hand-heart",party:"martini",gym:"barbell",laundry:"t-shirt",shop:"shopping-bag"};
let AS=null; const ASKS=()=>{ const A=D.api, st=A.tripStops(), tn=st.length?st[st.length-1].n:""; return HE?["כמה הוצאתי היום?","אוכל החודש","כמה נשאר בתקציב?","מי חייב למי?","מה הכי יקר השבוע?",tn?"ממוצע ב"+tn:"ממוצע ליום","1000 "+(A.S().localCur==="THB"?"באט":"דולר")+" בשקל","קפה 60"]:["Spent today","Food this month","Budget left","Who owes","Most expensive this week","Average per day","100 dollars in shekels","Coffee 60"]; };
function ask(){ const A=D.api; if(!A||!A.loaded()) return; A.buzz(6);
  if(!AS){ AS=el("div","sheet-bg dask"); AS.id="dAsk"; AS.innerHTML=`<div class="sheet" role="dialog" aria-modal="true" aria-label="${L("חיפוש ושאלות","Search and ask")}"><div class="grab" aria-hidden="true"></div><div class="sheet-head"><h2>${L("חיפוש ושאלות","Search and ask")}</h2><button type="button" class="btn icon-btn" id="dAskX" aria-label="${L("סגירה","Close")}">${ic("x")}</button></div><label class="dq">${ic("magnifying-glass")}<input id="dAskQ" type="search" enterkeyhint="search" autocomplete="off" placeholder="${L("מה לחפש? אפשר גם לשאול","Search, or ask")}"></label><div id="dAskA" aria-live="polite"></div><div class="dqs" id="dAskC"></div></div>`; document.body.append(AS);
    id("dAskX").onclick=shut; AS.addEventListener("click",e=>{ if(e.target===AS) return shut(); const g=e.target.closest("[data-go]"), c=e.target.closest(".dqs button"); if(c){ A.buzz(5); id("dAskQ").value=c.textContent; show(); return; } if(g) act(g.dataset.go); });
    id("dAskQ").addEventListener("input",show); addEventListener("keydown",e=>{ if(e.key==="Escape"&&!AS.hidden) shut(); }); }
  id("dAskC").innerHTML=ASKS().map(x=>`<button type="button" class="dkeep">${esc(x)}</button>`).join(""); id("dAskQ").value=""; show(); AS.hidden=false; document.body.style.overflow="hidden"; id("dAskQ").focus({preventScroll:true}); }
const show=()=>{ let h=""; try{ h=D.answer(id("dAskQ").value); }catch(e){ console.error(e); } id("dAskA").innerHTML=h; };
function shut(){ AS.hidden=true; document.body.style.overflow=""; id("dAskQ").blur(); }
function act(g){ const A=D.api, i=g.indexOf(":"), k=i<0?g:g.slice(0,i), v=i<0?"":g.slice(i+1); A.buzz(6); shut();
  const acct=()=>{ A.fillAcct(); A.openSheet("acctSheet"); setTimeout(()=>id("budgetBox").scrollIntoView({block:"start",behavior:"smooth"}),350); };
  if(k==="me") return A.goView("personal"); if(k==="settle"){ A.goView("shared"); setTimeout(()=>{ const b=q("#debts .btn.settle"); if(b) b.click(); },500); return; }
  if(k==="visa"){ if(A.view()!=="shared") A.goView("shared"); setTimeout(()=>{ const b=q("#heroChips .hero-visa"); if(b) b.click(); },500); return; } if(k==="budget") return acct();
  if(k==="wallet"){ A.goView("personal"); setTimeout(()=>id("cashCard").scrollIntoView({block:"start",behavior:"smooth"}),600); return; }
  if(k==="add"){ if(A.view()!=="shared") A.goView("shared"); setTimeout(()=>{ A.openAdd("shared"); setTimeout(()=>A.voiceFill("shared",v),260); },420); return; }
  const mine=k==="mine"; A.goView(mine?"personal":"shared"); setTimeout(()=>{ const s=id(mine?"pSearch":"lSearch"); s.value=v; s.dispatchEvent(new Event("input",{bubbles:true})); setTimeout(()=>s.scrollIntoView({block:"start",behavior:"smooth"}),260); },420); }

/* ---------- scrolling: buttons step aside, the picture rests when it is out of sight ---------- */
const STL=window.CSS&&CSS.supports("animation-timeline:scroll()"), PAR=[["sky",.24],["str",.24],["sun",.28],["lan",.1],["far",.18],["mid",.12],["pal",.05],["near",.05]]; let ly=0, tk=0;
function onS(){ const y=Math.max(0,scrollY), d=y-ly, w=id("dfab"), end=y+innerHeight>=root.scrollHeight-30; if(y<60||end||d<-6) w.classList.remove("off"); else if(d>6) w.classList.add("off"); id("dup").hidden=y<700; if(Math.abs(d)>6||y<60) ly=y;
  const z=y>430||document.body.style.overflow==="hidden", c=document.body.classList; if(z!==c.contains("dzz")){ if(!z) id("dscene").style.setProperty("--t",`-${(performance.now()/1000+40).toFixed(2)}s`); c.toggle("dzz",z); }
  const A=D.api, m=id("mini"); if(A&&A.loaded()&&A.me()){ const on=y>hero.offsetHeight-60; m.classList.toggle("dshow",on); if(on&&A.view()!=="shared"){ m.classList.add("dalt"); m.dataset.l=id("dLbl").textContent; m.dataset.v=id("dBig").textContent; } else m.classList.remove("dalt"); }
  if(!STL&&!calm()&&y<560&&!tk) tk=requestAnimationFrame(()=>{ tk=0; for(const [n,k] of PAR) q("#dscene ."+n).style.transform=`translate3d(0,${y*k}px,0)`; }); }
addEventListener("scroll",onS,{passive:true}); new MutationObserver(onS).observe(document.body,{attributes:true,attributeFilter:["style"]});
/* a tap on the picture is a gust of wind */
hero.addEventListener("click",e=>{ if(calm()||e.target.closest("button,input,.payf,a")) return; const x=e.clientX, y=e.clientY; D.api&&D.api.buzz(8); hero.querySelectorAll(".lan b,.pal b,.sun b").forEach(b=>{ const r=b.getBoundingClientRect(); if(!r.width) return; const dx=r.left+r.width/2-x, dy=r.top+r.height/2-y, d=Math.hypot(dx,dy)||1, p=b.closest(".lan")?Math.max(12,60-d*.14):0, w=(dx<0?-1:1)*(b.closest(".pal")?7:b.closest(".sun")?16:20);
  b.animate([{transform:"none"},{transform:`translate(${dx/d*p}px,${dy/d*p}px) rotate(${w}deg)`,offset:.25,easing:"ease-in-out"},{transform:`translate(${-dx/d*p*.25}px,${-dy/d*p*.25}px) rotate(${-w*.45}deg)`,offset:.6,easing:"ease-in-out"},{transform:"none"}],{duration:1700,easing:"cubic-bezier(.2,.8,.3,1)"}); }); });
/* a sideways swipe on the page moves to the next screen */
{ const O=["shared","personal","stats"]; let x=0, y=0, t=0, on=false; addEventListener("touchstart",e=>{ const p=e.touches[0]; on=e.touches.length===1&&!q(".sheet-bg:not([hidden]),.recap:not([hidden]),.morning,.pass-cer")&&p.clientX>24&&p.clientX<innerWidth-24&&!e.target.closest(".recent,.seg,canvas,.swipe,input,.months,#tabbar,#dfab,.tablewrap,.hist-bg,.tour"); x=p.clientX; y=p.clientY; t=Date.now(); },{passive:true});
  addEventListener("touchend",e=>{ if(!on) return; on=false; const A=D.api, p=e.changedTouches[0], dx=p.clientX-x, dy=p.clientY-y; if(!A||!A.loaded()||!A.me()||Math.abs(dx)<70||Math.abs(dx)<Math.abs(dy)*2.2||Date.now()-t>650) return; const n=O[O.indexOf(A.view())+((dx<0)===(root.dir==="ltr"||getComputedStyle(document.body).direction==="ltr")?1:-1)]; A.buzz(6); if(n) A.goView(n); else if(!calm()) app.animate([{transform:"none"},{transform:`translateX(${dx<0?-14:14}px)`},{transform:"none"}],{duration:300,easing:"ease-out"}); },{passive:true}); }
})();
