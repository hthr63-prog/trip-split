(function(){
const $=id=>document.getElementById(id);
const PAGE_URL=location.origin+location.pathname;
/* the app's language: what was chosen (the switch at the top), else Hebrew for our own trip, else the phone's language */
const LANG=window.TRIP_LANG==="en"?"en":"he"; /* worked out in i18n.js */
const EN=LANG==="en"&&window.EN_DICT ? window.EN_DICT : null;
/* every Hebrew text in the app goes through TX: the same text in Hebrew, its English in English */
const TX=s=> EN&&EN[s]!=null ? EN[s] : s;
const LOC=EN?"en-GB":"he-IL";
const PL=n=> EN&&window.EN_PLACES&&window.EN_PLACES[n] || n;
/* English: the page's fixed texts, and place names wherever they show up (also in what people typed) */
const enDom=(()=>{ if(!EN) return ()=>{};
  const P=window.EN_PLACES||{}, HE=/[א-ת]/, esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const PRX=new RegExp("(^|[^א-ת])("+Object.keys(P).sort((x,y)=>y.length-x.length).map(esc).join("|")+")(?![א-ת])","g");
  const iso=t=> /[A-Za-z0-9₪฿$€]/.test(t)&&t.indexOf("\u2068")<0 ? t.replace(/[\u05D0-\u05EA][\u05D0-\u05EA\u05F3\u05F4'" \-]*[\u05D0-\u05EA]|[\u05D0-\u05EA]/g,"\u2068$&\u2069") : t;
  const ONE=/(^|[^\d.,])1 (expenses|days|transfers|medals|destinations|times|travellers|months|years|payments|charges|countries|notes|visits)\b/g, need=t=>HE.test(t)||/(^|\D)1 [a-z]+s\b/.test(t);
  const plur=t=>t.replace(ONE,(m,a,w)=>a+"1 "+(w==="countries"?"country":w.slice(0,-1)));
  const one=t=>{ if(!t||!need(t)) return t; if(!HE.test(t)) return plur(t); const k=t.trim(); if(EN[k]!=null) return t.replace(k,EN[k]); return plur(iso(t.replace(PRX,(m,a,b)=>a+P[b]))); };
  const ATTR=["aria-label","placeholder","title","alt"];
  const el=e=>{ for(const n of ATTR){ const v=e.getAttribute&&e.getAttribute(n); if(v&&HE.test(v)){ const w=one(v); if(w!==v) e.setAttribute(n,w); } } };
  const walk=root=>{ if(!root) return; if(root.nodeType===3){ const w=one(root.nodeValue); if(w!==root.nodeValue) root.nodeValue=w; return; }
    if(root.nodeType!==1||/^(SCRIPT|STYLE)$/.test(root.tagName)) return; el(root);
    const tw=document.createTreeWalker(root,NodeFilter.SHOW_TEXT); let n; while((n=tw.nextNode())){ if(!need(n.nodeValue)) continue; const p=n.parentNode; if(p&&/^(SCRIPT|STYLE)$/.test(p.nodeName)) continue; const w=one(n.nodeValue); if(w!==n.nodeValue) n.nodeValue=w; }
    root.querySelectorAll("[aria-label],[placeholder],[title],[alt]").forEach(el); };
  return walk; })();
if(EN){ document.documentElement.lang="en"; document.documentElement.dir="ltr"; enDom(document.body); document.title=TX(document.title);
  try{ new MutationObserver(ms=>{ for(const m of ms){ if(m.type==="childList") m.addedNodes.forEach(enDom); else enDom(m.target); } }).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["aria-label","placeholder","title","alt"]}); }catch(e){} }
/* "Hey Siri": a Shortcut opens the quick-add link with what was said after #…&say= (it stays on the phone, like the key) */
const SAY=(()=>{ try{ return (new URLSearchParams(location.hash.replace(/^#/,"")).get("say")||"").slice(0,120); }catch(e){ return ""; } })();
/* the home-screen widget keeps a small notebook of expenses and hands it over in the link, after #pad=. Kept on the phone until it is
   answered, so it is not lost when the key is missing here and the personal link is opened first */
const PAD=(()=>{ try{ const q=new URLSearchParams(location.hash.replace(/^#/,"")).get("pad"); if(q) localStorage.setItem("trip-pad",q.slice(0,6000)); return q||localStorage.getItem("trip-pad")||""; }catch(e){ return ""; } })();
let QUICK=(()=>{ try{ const a=new URLSearchParams(location.search).get("add"); return a==="1"||a==="me" ? a : ""; }catch(e){ return ""; } })();
window.APP_V=(document.querySelector('meta[name="app-v"]')||{}).content||"";
/* ---- motion & feedback ---- */
const calm=()=>{ try{ return matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){ return false; } };
let hapticEl=null;
const buzz=ms=>{ try{
  if(navigator.vibrate){ navigator.vibrate(ms||8); return; }
  if(!hapticEl){ const l=document.createElement("label"); l.setAttribute("aria-hidden","true"); l.style.cssText="position:fixed;left:-200px;top:0;opacity:0;pointer-events:none"; const i=document.createElement("input"); i.type="checkbox"; i.setAttribute("switch",""); i.tabIndex=-1; l.appendChild(i); document.body.appendChild(l); hapticEl=l; }
  hapticEl.click();
}catch(e){} };
let lastUndo=null;   /* the last action that can be undone (toast "ביטול"), for shake-to-undo */
const MONEY=new Map();   /* last shown value per number, to count from it */
function money(el,v,cur,key){
  if(!el) return; key=key||el.id||""; const prev=MONEY.get(key); MONEY.set(key,{v,cur});
  /* a new display currency rolls too: from the number shown a moment ago to the new one, in the new currency */
  /* written straight away: any roll still running on this element is stopped, or it would land on an old number */
  if(calm()||!prev||!isFinite(prev.v)||!isFinite(v)||Math.abs(prev.v-v)<0.005){
    if(el.__to===v&&el.__toCur===cur&&el.classList.contains("ticking")) return;   /* already rolling to this very number */
    el.__cnt=(el.__cnt||0)+1; el.__to=v; el.__toCur=cur; el.classList.remove("ticking"); el.textContent=fmt(v,cur); return; }
  el.__to=v; el.__toCur=cur;
  /* the number rolls to its new value on a spring (motion.js), like a meter settling */
  el.classList.add("ticking");
  if(window.Motion){ Motion.count(el,prev.v,v,x=>{ el.textContent=fmt(x,cur); if(x===v) el.classList.remove("ticking"); },"smooth"); return; }
  el.textContent=fmt(v,cur); el.classList.remove("ticking");
}
function flash(el,cls,ms){ if(!el||calm()) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(()=>el.classList.remove(cls),ms||600); }
function viewSwap(fn){ if(document.startViewTransition&&!calm()){ try{ const t=document.startViewTransition(fn); t.ready.catch(()=>{}); return; }catch(e){} } fn(); }
let popKey=null;
/* all square: the two of you meet in the middle, a heart, and a shimmer across the screen */
function kissFx(a,b){
  if(calm()) return; const box=document.createElement("div"); box.className="kiss"; box.setAttribute("aria-hidden","true");
  const mk=(id,side)=>{ const d=document.createElement("div"); d.className="kiss-b "+side; d.textContent=ini(nm(id)); box.appendChild(d); return d; };
  const A=mk(a,"l"), B=mk(b,"r"), H=document.createElement("div"); H.className="kiss-h"; H.textContent="💜"; box.appendChild(H);
  const sh=document.createElement("div"); sh.className="kiss-sh"; box.appendChild(sh); document.body.appendChild(box);
  const t={duration:900,easing:"cubic-bezier(.3,1.25,.5,1)",fill:"forwards"};
  A.animate([{transform:"translateX(-46vw) scale(.6)",opacity:0},{transform:"translateX(-30px) scale(1) rotate(8deg)",opacity:1}],t);
  B.animate([{transform:"translateX(46vw) scale(.6)",opacity:0},{transform:"translateX(30px) scale(1) rotate(-8deg)",opacity:1}],t);
  H.animate([{transform:"translate(-50%,-50%) scale(0)",opacity:0},{transform:"translate(-50%,-50%) scale(0)",opacity:0,offset:.55},{transform:"translate(-50%,-120%) scale(1.6)",opacity:1,offset:.8},{transform:"translate(-50%,-220%) scale(1.2)",opacity:0}],{duration:1700,easing:"ease-out",fill:"forwards"});
  sh.animate([{transform:"translateX(120%) skewX(-18deg)"},{transform:"translateX(-120%) skewX(-18deg)"}],{duration:1100,delay:500,easing:"ease-in-out",fill:"both"});
  box.animate([{opacity:1},{opacity:1,offset:.8},{opacity:0}],{duration:2200,fill:"forwards"}).finished.then(()=>box.remove());
  buzz([10,40,10,40,30]); sound("chime");
}
function confetti(){
  if(calm()) return;
  const colors=window.DEEP?["#F2894A","#EFA3B4","#7FB9AE","#E8B85A","#B79AD1"]:["#6C4BFF","#FF4D8D","#FFC93C","#14C9A5","#B84DFF"]; const box=document.createElement("div"); box.className="confetti"; document.body.appendChild(box);
  for(let i=0;i<46;i++){ const s=document.createElement("i"); s.style.background=colors[i%colors.length]; s.style.left=(40+Math.random()*20)+"%"; box.appendChild(s);
    const dx=(Math.random()-.5)*520, dy=-(260+Math.random()*320), rot=(Math.random()-.5)*720;
    s.animate([{transform:"translate(0,0) rotate(0)",opacity:1},{transform:`translate(${dx}px,${dy}px) rotate(${rot}deg)`,opacity:1,offset:.55},{transform:`translate(${dx*1.2}px,${dy+520}px) rotate(${rot*1.6}deg)`,opacity:0}],{duration:1500+Math.random()*700,easing:"cubic-bezier(.2,.7,.3,1)",fill:"forwards"}); }
  setTimeout(()=>box.remove(),2400);
}

const ASIA=[["THB",TX("באט תאילנדי"),"฿"],["VND",TX("דונג וייטנאמי"),"₫"],["LAK",TX("קיפ לאוסי"),"₭"],["KHR",TX("ריאל קמבודי"),"៛"],["MMK",TX("קיאט מיאנמרי")],["MYR",TX("רינגיט מלזי"),"RM"],["SGD",TX("דולר סינגפורי"),"S$"],["IDR",TX("רופיה אינדונזית"),"Rp"],["PHP",TX("פסו פיליפיני"),"₱"],["BND",TX("דולר ברוניי")],["JPY",TX("ין יפני"),"¥"],["KRW",TX("וון קוריאני"),"₩"],["CNY",TX("יואן סיני"),"CN¥"],["HKD",TX("דולר הונג קונגי"),"HK$"],["MOP",TX("פטקה מקאו")],["TWD",TX("דולר טייוואני"),"NT$"],["MNT",TX("טוגריק מונגולי"),"₮"],["INR",TX("רופי הודי"),"₹"],["NPR",TX("רופי נפאלי")],["LKR",TX("רופי סרי לנקי")],["BTN",TX("נגולטרום בהוטני")],["MVR",TX("רופיה מלדיבית")],["BDT",TX("טאקה בנגלדשי"),"৳"],["PKR",TX("רופי פקיסטני")],["KZT",TX("טנגה קזחי"),"₸"],["UZS",TX("סום אוזבקי")],["KGS",TX("סום קירגיזי")],["AED",TX("דירהם אמירותי")]];
const MAIN=[["ILS",TX("שקל"),"₪"],["USD",TX("דולר אמריקאי"),"$"],["EUR",TX("אירו"),"€"]];
const OTHER=[["GBP",TX("לירה שטרלינג"),"£"],["CHF",TX("פרנק שווייצרי")],["AUD",TX("דולר אוסטרלי"),"A$"],["NZD",TX("דולר ניו זילנדי"),"NZ$"],["CAD",TX("דולר קנדי"),"C$"],["TRY",TX("לירה טורקית"),"₺"],["GEL",TX("לארי גאורגי")],["AMD",TX("דראם ארמני")],["AZN",TX("מנאט אזרבייג׳ני")],["JOD",TX("דינר ירדני")],["EGP",TX("לירה מצרית")],["QAR",TX("ריאל קטארי")],["OMR",TX("ריאל עומאני")],["MAD",TX("דירהם מרוקאי")],["ZAR",TX("ראנד דרום אפריקאי")],["KES",TX("שילינג קנייתי")],["TZS",TX("שילינג טנזני")],["FJD",TX("דולר פיג׳י")],["MXN",TX("פסו מקסיקני")],["BRL",TX("ריאל ברזילאי")],["ARS",TX("פסו ארגנטינאי")],["CLP",TX("פסו צ׳יליאני")],["PEN",TX("סול פרואני")],["COP",TX("פסו קולומביאני")],["CZK",TX("קורונה צ׳כית")],["HUF",TX("פורינט הונגרי")],["PLN",TX("זלוטי פולני")],["RON",TX("לאו רומני")],["BGN",TX("לב בולגרי")],["RSD",TX("דינר סרבי")],["SEK",TX("קרונה שוודית")],["NOK",TX("קרונה נורווגית")],["DKK",TX("קרונה דנית")],["ISK",TX("קרונה איסלנדית")]];
const CUR={}; for(const [c,n,s] of [...MAIN,...ASIA,...OTHER]) CUR[c]={name:n,sym:s||""};
const CATS=[["food",TX("🍜 אוכל")],["water",TX("💧 מים")],["stay",TX("🛏️ לינה")],["transport",TX("🛺 תחבורה")],["fun",TX("🎢 אטרקציות")],["party",TX("🎉 מסיבות")],["gym",TX("🏋️ אימונים/חדר כושר")],["laundry",TX("🧺 כביסה")],["shop",TX("🛍️ קניות")],["other",TX("✨ אחר")]];
/* names for categories that were offered briefly, so older entries still read well */
const OLD_CATS={scooter:TX("🛵 קטנוע ודלק"),flights:TX("✈️ טיסות"),tours:TX("🥾 טרקים וסיורים"),massage:TX("💆 עיסויים"),sim:TX("📶 סים ואינטרנט"),visa:TX("🛂 ויזה"),health:TX("💊 בריאות")};
const CATNAME=Object.fromEntries(CATS);
/* guess the category from the name: first from what you called things before, then from common words */
const CAT_WORDS={
  transport:["מונית","טקסי","taxi","טוקטוק","טוק טוק","tuk","גרב","גראב","grab","bolt","בולט","אובר","uber","אוטובוס","bus","רכבת","train","סליפר","sleeper","מעבורת","ferry","סירה","לונגטייל","longtail","boat","טיסה","טיסות","flight","שדה תעופה","airport","דלק","fuel","קטנוע","אופנוע","scooter","bike","טרנספר","transfer","הסעה","ואן","מיניבוס","מיניוואן","van","סונגתאו","songthaew","bts","mrt","מטרו","metro","חניה","parking","הובלה"],
  stay:["מלון","hotel","הוסטל","hostel","לינה","צימר","באנגלו","bungalow","airbnb","איירביאנבי","אירביאנבי","גסטהאוס","guesthouse","guest house","resort","ריזורט","לילה","לילות","night","חדר","room","וילה","villa"],
  food:["ארוחה","ארוחת","בוקר","breakfast","צהריים","lunch","ערב","dinner","אוכל","food","קפה","coffee","אספרסו","קפוצ","לאטה","תה","שייק","shake","מיץ","juice","פאד תאי","pad thai","מסעדה","restaurant","פיצה","pizza","המבורגר","burger","ברגר","גלידה","ice cream","מאפה","מאפייה","bakery","סושי","sushi","ראמן","ramen","נודלס","noodle","אורז","rice","פו","pho","סלט","salad","פירות","fruit","מנגו","mango","קוקוס","coconut","דוכן","street food","סנדוויץ","טוסט","קרואסון","שוק לילה","night market","סבן","7-11","711","seven","סופר","supermarket","מכולת","חטיף","snack","שתייה","בננה","פנקייק","pancake","קארי","curry","ברביקיו","bbq","דים סאם"],
  party:["בירה","beer","קוקטייל","cocktail","משקה","drink","בר","bar","פאב","pub","מועדון","club","מסיבה","party","פול מון","full moon","וודקה","וויסקי","יין","wine","שוט","shot","באקט","bucket"],
  fun:["כניסה","entrance","ticket","כרטיס כניסה","מקדש","temple","פארק","park","טרק","trek","סיור","tour","שנורקל","snorkel","צלילה","dive","diving","קורס","course","שיעור","class","עיסוי","מסאז","massage","ספא","spa","מוזיאון","museum","אטרקציה","קייאק","kayak","רפטינג","rafting","זיפליין","zipline","פילים","elephant","מופע","show","הופעה","מואי","muay","קולנוע","cinema","איים","island","שייט","cruise","מפל","waterfall"],
  water:["מים","מי שתייה","בקבוק מים","בקבוקי מים","מים מינרלים","water","drinking water","น้ำเปล่า","น้ำดื่ม"],
  gym:["חדר כושר","מכון כושר","כושר","ג׳ים","אימון","אימונים","אימוני","מאמן","מאמנת","יוגה","פילאטיס","קרוספיט","gym","fitness","workout","training","trainer","yoga","pilates","crossfit"],
  laundry:["כביסה","laundry","מכבסה","ייבוש","גיהוץ"],
  shop:["קניות","shopping","מזכרת","מזכרות","souvenir","מגנט","magnet","בגד","בגדים","חולצה","shirt","מכנסיים","pants","שמלה","dress","נעליים","shoes","כפכפים","גרביים","socks","תיק","bag","כובע","hat","משקפי","קרם","sunscreen","סים","sim","esim","מטען","charger","כבל","cable","קניון","mall","מתנה","gift","תכשיט","שעון","פארם","pharmacy","תרופה","תרופות"],
  other:["ויזה","visa","ביטוח","insurance","עמלה","fee","טיפ","tip","קנס","fine"]
};
const GYM_AT=1798453247633;   /* the gym category exists since then: a habit from before it does not count against it */
function catNorm(t){ return " "+String(t||"").toLowerCase().replace(/[׳'"`’.,!?()\-–_/]+/g," ").replace(/\s+/g," ").trim()+" "; }
function guessCat(desc,pool){
  const q=catNorm(desc).trim(); if(q.length<2) return null;
  /* 1. you already named something like this: use what you chose then */
  let hist=null, histAt=0;
  for(const it of [...(pool||[])].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0))){ if(!it.cat||it.kind==="transfer"||it._fee) continue; const d=catNorm(it.desc).trim(); if(d&&(d===q||(q.length>=3&&d.startsWith(q))||(d.length>=4&&q.startsWith(d)))){ hist=it.cat; histAt=+it.createdAt||0; break; } }
  /* 2. common words, also with a Hebrew prefix (במונית, לקפה, והמלון) */
  /* the earliest word in the name wins ("מונית למלון" is a taxi); a longer word breaks ties */
  const t=catNorm(desc); let best=null, len=0, pos=1e9;
  for(const [cat,words] of Object.entries(CAT_WORDS)) for(const w of words){ const k=catNorm(w).trim();
    const at=t.indexOf(k); if(at<0) continue; const before=t.slice(0,at), sp=before.lastIndexOf(" "), pre=before.slice(sp+1);
    if(pre.length>2||!/^[והבלמשכ]*$/.test(pre)) continue;
    if(sp<pos||(sp===pos&&k.length>len)){ best=cat; len=k.length; pos=sp; } }
  /* "a class", "entrance" and the like come before the word that matters: "yoga class" in Hebrew is class first */
  if(best==="fun"&&CAT_WORDS.gym.some(w=>new RegExp("(^| )[והבלמשכ]{0,2}"+catNorm(w).trim()+"( |$)").test(t))) best="gym";
  if(best==="gym"&&hist&&histAt<GYM_AT) return best;
  /* "food" was the old default, so an old food entry does not beat a clear word */
  /* water has its own category now: the word beats an older food/other/shopping habit */
  if(best==="water"&&(!hist||WATER_FROM.has(hist))) return best;
  if(hist&&!(hist==="food"&&best&&best!=="food")) return hist;
  return best;
}

/* rates snapshot (units per 1 USD), used only until live rates load */
const SNAPSHOT={"ILS":3.171842,"USD":1,"EUR":0.890365,"THB":33.719076,"VND":25729.735232,"LAK":22505.1838,"KHR":4065.593788,"MMK":2098.794175,"MYR":4.072794,"SGD":1.279887,"IDR":18143.678069,"PHP":63.478823,"BND":1.279887,"JPY":157.949155,"KRW":1340.784427,"CNY":6.684037,"HKD":7.845861,"MOP":8.081237,"TWD":32.830657,"MNT":3601.958391,"INR":94.779591,"NPR":151.71843,"LKR":331.826006,"BTN":94.779591,"MVR":15.459298,"BDT":124.174282,"PKR":275.809125,"KZT":452.607877,"UZS":11885.050986,"KGS":87.457295,"AED":3.6725,"GBP":0.743257,"CHF":0.817104,"AUD":1.432863,"NZD":1.785676,"CAD":1.397182,"TRY":50.017333,"GEL":2.593158,"JOD":0.709,"EGP":55.339922,"QAR":3.64,"OMR":0.384886,"ZAR":16.566684,"MXN":18.801918,"BRL":5.488807,"ARS":1550.805724,"CLP":981.86821,"PEN":3.452304,"COP":3245.471352,"CZK":21.682276,"HUF":324.682409,"PLN":3.930636,"RON":4.756031,"BGN":1.741402,"SEK":9.759447,"NOK":9.26785,"DKK":6.654908,"ISK":121.298704,"MAD":9.795078,"KES":129.924573,"TZS":2643.325335,"FJD":2.248705,"RSD":104.76815,"AMD":359.039516,"AZN":1.7};

/* written once, the first time the database is empty */
const SEED_META={trip:"גלי ויאירוש במזרח🕺🏼🥳",localCur:"THB",people:[{id:"yair",name:"יאיר",g:"m"},{id:"gali",name:"גלי",g:"f"}]};
const SEED_ITEMS=[
  {id:"sw-hotel-chiangmai",kind:"expense",desc:"מלון צאנג מאי",amount:50.57,cur:"USD",payer:"yair",among:["yair","gali"],pcts:null,cat:"stay",date:"2026-10-29",createdAt:1793260800000,source:"splitwise"},
  {id:"sw-sleeper-chiangmai",kind:"expense",desc:"סליפר צאנג מאי",amount:68.39,cur:"USD",payer:"yair",among:["yair","gali"],pcts:null,cat:"transport",date:"2026-10-29",createdAt:1793260801000,source:"splitwise"}];

let S={trip:"",localCur:"THB",people:[],items:[],fx:{rates:{...SNAPSHOT},at:null,live:false}};
let db=null, canWrite=false, busy=false, editingId=null, filter="all", loaded=false;
let form={payer:null,among:null,mode:"equal",pcts:{},cat:null,catSet:false};
/* amounts show in the currency you pay in now (Thailand: baht). A different choice lasts until the app is closed. */
let showPick=(()=>{ try{ const v=sessionStorage.getItem("trip-show"); return CUR[v]?v:null; }catch(e){ return null; } })();
function showDefault(){ return CUR[S.localCur]?S.localCur:"ILS"; }
let me=null, showCur=showPick||"ILS";
let nuG="m";

function load(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
function store(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }
function person(id){ return S.people.find(p=>p.id===id); }
function active(){ return S.people.filter(p=>!p.archived); }
function nm(id){ return person(id)?.name||TX("מישהו"); }
/* "each paid their own part": a shared expense (it counts in every total) that leaves no debt between you */
const EACH="each";
/* several people paid one bill (150 + 10 for a taxi): paidBy {id: amount}. The split between them stays as chosen;
   only who put the money down changes. "payer" stays the one who paid most, for older versions of the app. */
function isMulti(it){ const pb=it&&it.kind!=="transfer"&&it.paidBy; return !!(pb&&typeof pb==="object"&&Object.keys(pb).filter(k=>+pb[k]>0).length>1); }
function payFrac(it){ if(!it) return {}; if(it.kind==="transfer") return {[it.payer]:1};
  if(isMulti(it)){ const pb=it.paidBy, ks=Object.keys(pb).filter(k=>+pb[k]>0), s=ks.reduce((a,k)=>a+(+pb[k]),0), o={}; for(const k of ks) o[k]=(+pb[k])/s; return o; }
  if(it.payer===EACH) return sharesOf(it); return {[it.payer]:1}; }
function paidShare(it,id){ if(!it) return 0; return payFrac(it)[id]||0; }
function payName(it){ if(isMulti(it)) return Object.entries(it.paidBy).filter(([,v])=>+v>0).map(([k,v])=>nm(k)+" "+fmt(+v,it.cur)).join(" + "); return it.payer===EACH ? TX("כל אחד על עצמו") : nm(it.payer); }
function pidx(id){ const i=S.people.findIndex(p=>p.id===id); return i<0?0:i%6; }
function fem(id){ return person(id)?.g==="f"; }
const g={
  paid:w=>fem(w)?TX("שילמה"):TX("שילם"),
  owes:w=>EN?(w===me?"owe":"owes"):fem(w)?TX("חייבת"):TX("חייב"),
  you:w=>fem(w)?TX("את"):TX("אתה"),
  transferred:w=>fem(w)?TX("העבירה"):TX("העביר"),
};
function todayStr(){ const d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
function uid(p){ return p+Date.now().toString(36)+Math.random().toString(36).slice(2,6); }

/* ---- live exchange rates: refreshed on open and every hour ---- */
async function fetchJson(url){ const r=await fetch(url,{cache:"no-store"}); if(!r.ok) throw new Error(r.status); return r.json(); }
async function refreshRates(){
  const next={...S.fx.rates}; let got=false, stamp=null;
  try{ const d=await fetchJson("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json");
    for(const c in CUR){ const v=d.usd&&d.usd[c.toLowerCase()]; if(v>0) next[c]=v; } got=true; stamp=d.date?new Date(d.date+"T00:00:00Z"):new Date(); }catch(e){}
  try{ const d=await fetchJson("https://api.coinbase.com/v2/exchange-rates?currency=USD");
    const r=d.data&&d.data.rates; if(r){ for(const c in CUR){ const v=parseFloat(r[c]); if(v>0) next[c]=v; } got=true; stamp=new Date(); } }catch(e){}
  if(got){ S.fx={rates:next,at:stamp,live:true}; store("trip-fx",JSON.stringify({rates:next,at:stamp.toISOString()})); renderAll(); setTimeout(freezeOld,1500); }
}
try{ const c=JSON.parse(load("trip-fx")||"null"); if(c&&c.rates){ S.fx={rates:{...SNAPSHOT,...c.rates},at:new Date(c.at),live:false}; } }catch(e){}

/* ---- money ---- */
function perUsd(c){ return +S.fx.rates[c]||NaN; }
/* every shared expense and transfer keeps the rate of the moment it was entered (rIls: 1 unit = rIls shekels).
   Balances add up those frozen shekel values, so a later move in rates never changes who owes what. */
function rateNow(c){ return c==="ILS" ? 1 : conv(1,c,"ILS"); }
/* a shared expense paid by card in a foreign currency costs the payer 1% more (card fee, Max "Backpacker").
   That 1% is part of the expense, so it is split like the expense: nobody pays a fee for the other. */
/* the 1% foreign-card fee is Yair & Gali's card (Max Backpacker); a new trip starts without it */
/* the card's fee on foreign-currency charges, set per trip (settings); Yair & Gali's trip keeps its 1% */
function feeR(){ try{ const v=META&&META.cardFee; if(typeof v==="number"&&v>=0&&v<0.1) return v; return isOurs()?0.01:0; }catch(e){ return 0.01; } }
function feePct(){ return +(feeR()*100).toFixed(2)+"%"; }
function feeOn(){ return feeR()>0; }
function feeRate(it){ return feeOn()&&it&&it.kind!=="transfer"&&it.pm==="card"&&!it._fee&&it.cur&&it.cur!=="ILS" ? feeR() : 0; }
function ils(it){ const v=+it.amount||0; return it.rIls>0 ? v*it.rIls : conv(v,it.cur||"ILS","ILS"); }
function conv(v,from,to){ if(from===to) return v; return v/perUsd(from)*perUsd(to); }
/* what an expense cost, in the currency shown: one rule for every total in the app.
   Its own amount when shown in its own currency; otherwise at the rate saved when it was entered
   (what it really cost then), so totals don't drift as rates move and always equal the rows they sum. */
/* ================= not part of the trip: subscriptions and bills at home =================
   A personal expense can be "not of the trip" (Spotify, Disney+, a bill at home): it comes out of the bank
   (the budget) but is left out of every trip number. "Every month" repeats it on the same day each month. */
function recurDates(it,upto){ upto=upto||todayStr(); const out=[]; if(!it.date) return out; const [y,m,d]=it.date.split("-").map(Number);
  for(let k=0;k<240;k++){ const t=new Date(y,m-1+k,1), last=new Date(t.getFullYear(),t.getMonth()+1,0).getDate(); const ds=t.getFullYear()+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+String(Math.min(d,last)).padStart(2,"0"); if(ds>upto) break; out.push(ds); }
  return out; }
function expandRecur(list,upto){ const out=[]; for(const it of list||[]){ if(it.recur!=="month"){ out.push(it); continue; } recurDates(it,upto).forEach((ds,k)=>out.push(k?{...it,date:ds,_of:it.id,_occ:k}:it)); } return out; }
/* my personal expenses that belong to the trip (every month's charge counted) */
function PT(){ return expandRecur(P).filter(it=>!it.offTrip); }
/* ================= spreading: one payment, many nights =================
   An expense with spread {n,from} is counted as n equal daily parts from "from" (its date if not set).
   Days, averages, towns and months see only the parts up to today; the balance, the budget and the list
   keep the real payment on the day it was paid. */
function spreadN(it){ const n=it&&it.kind!=="transfer"&&it.spread&&Math.round(+it.spread.n); return n>1?Math.min(n,366):1; }
function spreadAll(list,upto){ upto=upto||todayStr(); const out=[];
  for(const it of list||[]){ const n=spreadN(it); if(n<2){ out.push(it); continue; } const from=it.spread.from||it.date; if(!from){ out.push(it); continue; }
    for(let i=0;i<n;i++){ const d=dayAdd(from,i); if(d>upto) break; out.push({...it,date:d,amount:(+it.amount||0)/n,_of:it.id,_part:i+1,_parts:n}); } }
  return out; }
/* what was paid ahead for days still to come */
function spreadAhead(list,upto){ upto=upto||todayStr(); let v=0; for(const it of list||[]){ const n=spreadN(it); if(n<2) continue; const from=it.spread.from||it.date; for(let i=0;i<n;i++){ if(dayAdd(from,i)>upto) v+=spend(it)/n; } } return v; }
const nUniq=list=>new Set(list.map(x=>x._of||x.id)).size;
/* in the lists: a spread expense shows on each of its days (other than the day it was paid) as "used today",
   at the top of that day; the day's total is what was used that day, the same number the daily average counts */
function ledgerParts(list,upto){ upto=upto||todayStr(); const out=[];
  for(const it of list||[]){ const n=spreadN(it); if(n<2) continue; const from=it.spread.from||it.date;
    for(let i=0;i<n;i++){ const d=dayAdd(from,i); if(d>upto) break; if(d===it.date) continue;
      out.push({...it,id:"vp-"+it.id+"-"+i,_vpart:true,_of:it.id,_i:i+1,_n:n,date:d,amount:(+it.amount||0)/n,createdAt:Date.parse(d+"T23:59:59")||0}); } }
  return out; }
/* what an entry adds to its own day: a spread payment only its own day's part (or nothing, if paid after its days) */
function dayVal(it){ if(it._vpart) return spend(it); const n=spreadN(it); if(n<2) return spend(it); const from=it.spread.from||it.date, end=dayAdd(from,n-1); return it.date>=from&&it.date<=end ? spend(it)/n : 0; }
function spreadNote(it){ const n=spreadN(it); if(n<2) return ""; const from=it.spread.from||it.date, end=dayAdd(from,n-1), sd=x=>{ const [y,m,d]=x.split("-"); return +d+"."+(+m); };
  return it.date>=from&&it.date<=end ? TX("🗓️ נפרס על ")+n+TX(" ימים (")+sd(from)+"–"+sd(end)+TX(") · מתוכו היום ")+fmt((+it.amount||0)/n,it.cur)+" · " : TX("🗓️ נפרס על ")+sd(from)+"–"+sd(end)+TX(" · נספר בימים ההם · "); }
function partRow(it,orig,personal){
  const r=document.createElement("div"); r.className="row vpart"; r.dataset.of=it._of; const sd=x=>{ const [y,m,d]=x.split("-"); return +d+"."+(+m); };
  const dot=catTile(it,null); const main=document.createElement("div"); main.className="main";
  const t=document.createElement("div"); t.className="t"; t.textContent="🗓️ "+(it.desc||TX("הוצאה"));
  const m=document.createElement("div"); m.className="m"; m.textContent=TX("נוצל היום · שולם ב-")+sd(orig?orig.date:it.date)+TX(" · יום ")+it._i+TX(" מתוך ")+it._n+(personal?TX(" · אישי"):"");
  main.append(t,m); const right=document.createElement("div"); right.className="r"; const b=document.createElement("b"); b.className="num"; b.textContent=fmt(+it.amount,it.cur); right.appendChild(b);
  if(it.cur!=="ILS"){ const s=document.createElement("span"); s.className="m num"; s.textContent="≈ "+fmt(spend(it,"ILS"),"ILS"); right.appendChild(s); }
  r.append(dot,main,right);
  if(orig&&canWrite){ r.setAttribute("role","button"); r.tabIndex=0; r.onclick=()=>{ buzz(5); personal?pStartEdit(orig):startEdit(orig); }; }
  return r; }
function spend(it,to){ to=to||showCur; const c=it.cur||"ILS", v=+it.amount||0; if(c===to) return v; return conv(ils(it),"ILS",to); }
/* number formatters are costly to create: make the three once */
const NF=[0,1,2].map(d=>new Intl.NumberFormat("en-US",{minimumFractionDigits:0,maximumFractionDigits:d}));
function fmt(v,cur){
  const info=CUR[cur]||{sym:""}; const a=Math.abs(v);
  if(!isFinite(a)) return "—";
  const dig=a>=1000?0:a>=100?1:2;
  let t=NF[dig].format(a);
  if(a>0&&a<0.01) t=a.toPrecision(2);
  const sign=v<0?"-":"";
  return info.sym? sign+info.sym+t : sign+t+" "+cur;
}
function curLabel(c){ const i=CUR[c]; return i? c+" · "+i.name : c; }
function sharesOf(it){
  const out={};
  if(it.kind==="transfer"){ out[it.to]=1; return out; }
  if(it.pcts){ let sum=0; for(const k in it.pcts) sum+=+it.pcts[k]||0; if(sum>0){ for(const k in it.pcts) out[k]=(+it.pcts[k]||0)/sum; return out; } }
  const among=(it.among&&it.among.length)?it.among:active().map(p=>p.id);
  for(const k of among) out[k]=1/among.length; return out;
}
/* what a settle-up of amt (in cur) from→to closes, per original currency: the payer's whole position
   (what they owe and what is owed to them, in every currency), scaled to the part being paid, at today's rates */
function settleOf(from,to,amt,cur){
  const n=compute().net[from]||{}, pos=Object.entries(n).filter(([,x])=>Math.abs(x)>0.004);
  const total=-pos.reduce((a,[c,x])=>a+conv(x,c,cur),0); if(!(total>0)||!(amt>0)) return null;
  let k=amt/total; if(Math.abs(k-1)<0.005) k=1; if(k>1) return null;      /* paying more than owed: keep it a plain transfer */
  const v={}; for(const [c,x] of pos) v[c]=Math.round(-x*k*1e6)/1e6; return v;
}
let froze=false;
function freezeOld(){
  if(froze||!canWrite||navigator.onLine===false||!S.fx.live) return;
  const old=ALL.filter(x=>!x.deleted&&x.kind!=="private"&&(x.kind==="expense"||x.kind==="transfer")&&!(x.rIls>0)&&x.cur&&x.cur!=="ILS");
  froze=true; if(!old.length) return;
  const batch=db.batch(); let n=0;
  for(const x of old){ const r=rateNow(x.cur); if(r>0){ batch.update(EXP().doc(x.id),{rIls:r}); n++; } }
  if(n) batch.commit().catch(e=>{ console.error(e); froze=false; });
}
function compute(){
  /* net: what each person paid minus their share, per original currency (for the per-currency breakdown);
     base: the same in shekels at each expense's own rate (for the balance itself) */
  const net={}, base={}; let total=0; const paid={}, share={}, cats={};
  const netB={};
  const add=(id,c,v,b)=>{ if(!net[id]) net[id]={}; net[id][c]=(net[id][c]||0)+v; base[id]=(base[id]||0)+b; if(!netB[id]) netB[id]={}; netB[id][c]=(netB[id][c]||0)+b; };
  for(const p of S.people){ net[p.id]={}; base[p.id]=0; paid[p.id]=0; share[p.id]=0; }
  for(const it of S.items){
    /* older settle-ups (before rates were frozen) recorded what they closed per currency */
    if(it.kind==="transfer"&&!(it.rIls>0)&&it.vec&&typeof it.vec==="object"){ for(const c in it.vec){ const v=+it.vec[c]||0, b=conv(v,c,"ILS"); add(it.payer,c,v,b); add(it.to,c,-v,-b); } continue; }
    const c=it.cur||"ILS", vb=ils(it), sh=sharesOf(it), f=1+feeRate(it), v=(+it.amount||0)*f, vf=vb*f;
    if(it.kind==="transfer") add(it.payer,c,v,vf); else { const pf=payFrac(it); for(const k in pf) add(k,c,v*pf[k],vf*pf[k]); }
    for(const k in sh) add(k,c,-v*sh[k],-vf*sh[k]);
    if(it.kind==="transfer") continue;
    const sv=spend(it); total+=sv;   /* shown totals: the same value as every other total (the 1% stays in the balance only) */
    { const pf=payFrac(it); for(const k in pf) paid[k]=(paid[k]||0)+sv*pf[k]; }
    for(const k in sh) share[k]=(share[k]||0)+sv*sh[k];
    const ck=it.cat||"other"; cats[ck]=(cats[ck]||0)+sv;
  }
  const bal={}; for(const id in base) bal[id]=conv(base[id],"ILS",showCur);
  const eps=conv(0.5,"ILS",showCur);
  const cr=Object.entries(bal).filter(([,b])=>b>eps).map(([id,b])=>({id,b})).sort((x,y)=>y.b-x.b);
  const dr=Object.entries(bal).filter(([,b])=>b<-eps).map(([id,b])=>({id,b:-b})).sort((x,y)=>y.b-x.b);
  const debts=[]; let i=0,j=0;
  while(i<dr.length&&j<cr.length){ const x=Math.min(dr[i].b,cr[j].b); if(x>eps) debts.push({from:dr[i].id,to:cr[j].id,amt:x}); dr[i].b-=x; cr[j].b-=x; if(dr[i].b<=eps) i++; if(cr[j].b<=eps) j++; }
  return {net,netB,base,bal,total,paid,share,cats,debts};
}

/* ---- extra state ---- */
let view="shared";
let editOrig=null, PENDING=new Set(), FRESH=new Set(), BIN=[], BINRAW=[], purged=false, CASH=[], dayCur="ILS", cashForm=null;                 // "shared" | "personal"
let P=[], pLoaded=false, pEditingId=null, pform={cat:null,catSet:false}, BUDGET=null, INCOME=[];
let cur={fCur:null,pCur:null,cFrom:null,cTo:"ILS"};
let cLast="A";                     // which converter field the person typed in

/* ---- theme ---- */
function themePref(){ return load("trip-theme")||"auto"; }
function isDark(){ const t=themePref(); return t==="dark"||(t==="auto"&&document.documentElement.dataset.theme==="dark"); }
function applyTheme(t){
  if(t==="auto"){ store("trip-theme",""); window.FX&&FX.autoTheme(true); }
  else { document.documentElement.dataset.theme=t; store("trip-theme",t); }
  const tb=$("themeBtn"); if(tb){ tb.setAttribute("aria-checked",String(isDark())); tb.dataset.mode=themePref(); tb.setAttribute("aria-label",TX("מצב תצוגה: ")+({auto:TX("אוטומטי לפי השקיעה"),light:TX("בהיר"),dark:TX("כהה")})[themePref()]); }
  if($("motionBtn")) $("motionBtn").onclick=()=>window.askMotion&&window.askMotion(true);
  if($("jsonBtn")) $("jsonBtn").onclick=()=>backupJson();
  if($("delTripBtn")) $("delTripBtn").onclick=()=>deleteTrip();
  if($("tourBtn")) $("tourBtn").onclick=()=>{ closeSheet("setSheet"); setTimeout(()=>tour(false),250); };
  if($("inviteBtn")) $("inviteBtn").onclick=()=>{ if(!me){ toast(TX("קודם בוחרים מי אתם")); return; } inviteSheet(); };
  if($("siriBtn")) $("siriBtn").onclick=()=>{ if(!me){ toast(TX("קודם בוחרים מי אתם")); return; } siriHelp(); };
  if($("soundSeg")) seg($("soundSeg"),[["on",TX("🔔 צלילים")],["off",TX("🔕 בלי")]],v=>v===(load("trip-sound")==="off"?"off":"on"),v=>{ store("trip-sound",v); applyTheme(themePref()); if(v==="on") sound("coin"); });
  /* the paper look is the default; the earlier one stays, a tap away (kept on this phone, the page opens again in it) */
  if($("lookSeg")) seg($("lookSeg"),[["deep",TX("חדש · נייר")],["old",TX("הקודם")]],v=>v===(document.documentElement.dataset.look==="deep"?"deep":"old"),v=>{ if(v===(document.documentElement.dataset.look==="deep"?"deep":"old")) return; store("trip-look",v); location.reload(); });
  if($("themeSeg")) seg($("themeSeg"),[["auto",TX("🌅 אוטומטי")],["light",TX("☀️ בהיר")],["dark",TX("🌙 כהה")]],v=>v===themePref(),v=>applyTheme(v));
}
/* three places on the switch: ☀️ light · 🌅 automatic (by sunset where you are) · 🌙 dark. Tap a place, or tap to move on. */
$("langBtn").onclick=()=>{ buzz(8); store("trip-lang",EN?"he":"en"); location.reload(); };
/* the day/night switch lives in ⚙️ settings (🌅 אוטומטי / ☀️ בהיר / 🌙 כהה); this handler is kept for a header switch if one comes back */
if($("themeBtn")) $("themeBtn").onclick=e=>{ const r=document.documentElement, b=$("themeBtn"), box=b.getBoundingClientRect();
  const order=["light","auto","dark"]; let next;
  if(e&&e.clientX&&box.width){ next=order[Math.max(0,Math.min(2,Math.floor((e.clientX-box.left)/box.width*3)))]; if(next===themePref()) next=order[(order.indexOf(next)+1)%3]; }
  else next=order[(order.indexOf(themePref())+1)%3];
  if(!calm()){ r.classList.add("theming"); setTimeout(()=>r.classList.remove("theming"),500); } buzz(6); applyTheme(next);
  toast(({auto:TX("🌅 אוטומטי: כהה מהשקיעה ועד הזריחה"),light:TX("☀️ בהיר"),dark:TX("🌙 כהה")})[next]); };
/* automatic: dark after sunset where you are, light after sunrise (fx.js); the switch above sets it by hand */

/* ---- search keywords per currency ---- */
const KW={THB:"תאילנד thailand bangkok בנגקוק",VND:"וייטנאם vietnam",LAK:"לאוס laos",KHR:"קמבודיה cambodia",MMK:"מיאנמר בורמה myanmar burma",MYR:"מלזיה malaysia",SGD:"סינגפור singapore",IDR:"אינדונזיה באלי indonesia bali",PHP:"פיליפינים philippines",BND:"ברוניי brunei",JPY:"יפן japan",KRW:"קוריאה korea",CNY:"סין china",HKD:"הונג קונג hong kong",MOP:"מקאו macau",TWD:"טייוואן taiwan",MNT:"מונגוליה mongolia",INR:"הודו india",NPR:"נפאל nepal",LKR:"סרי לנקה sri lanka",BTN:"בהוטן bhutan",MVR:"מלדיביים maldives",BDT:"בנגלדש bangladesh",PKR:"פקיסטן pakistan",KZT:"קזחסטן kazakhstan",UZS:"אוזבקיסטן uzbekistan",KGS:"קירגיזסטן kyrgyzstan",AED:"אמירויות דובאי uae dubai emirates",ILS:"ישראל israel שקל nis shekel",USD:"ארצות הברית אמריקה usa us dollar",EUR:"אירופה europe euro",GBP:"בריטניה אנגליה לונדון uk england pound",CHF:"שווייץ switzerland",AUD:"אוסטרליה australia",NZD:"ניו זילנד new zealand",CAD:"קנדה canada",TRY:"טורקיה turkey",GEL:"גאורגיה גרוזיה georgia",AMD:"ארמניה armenia",AZN:"אזרבייגן azerbaijan",JOD:"ירדן jordan",EGP:"מצרים egypt",QAR:"קטאר qatar",OMR:"עומאן oman",MAD:"מרוקו morocco",ZAR:"דרום אפריקה south africa",KES:"קניה kenya",TZS:"טנזניה tanzania",FJD:"פיגי fiji",MXN:"מקסיקו mexico",BRL:"ברזיל brazil",ARS:"ארגנטינה argentina",CLP:"צילה chile",PEN:"פרו peru",COP:"קולומביה colombia",CZK:"צכיה פראג czech prague",HUF:"הונגריה hungary",PLN:"פולין poland",RON:"רומניה romania",BGN:"בולגריה bulgaria",RSD:"סרביה serbia",SEK:"שוודיה sweden",NOK:"נורווגיה norway",DKK:"דנמרק denmark",ISK:"איסלנד iceland"};
const norm=s=>String(s||"").toLowerCase().replace(/[׳'"`]/g,"").replace(/\s+/g," ").trim();

/* ---- sheets ---- */
/* sheets move on springs (motion.js): up on open, follow the finger down, settle back or close */
const M=window.Motion;
function sheetEl(s){ return s.querySelector(".sheet"); }
function openSheet(id){ const s=$(id); s.classList.remove("closing"); const wasHidden=s.hidden; s.hidden=false; document.body.style.overflow="hidden"; if(id==="acctSheet") renderTabs();
  const sh=sheetEl(s); if(sh&&!sh.querySelector(".grab")){ const g=document.createElement("div"); g.className="grab"; g.setAttribute("aria-hidden","true"); sh.prepend(g); }
  if(!M||calm()||!wasHidden) return;
  s.classList.add("msp"); const wide=innerWidth>=640;
  M.animate(s,[{opacity:0},{opacity:1}],{spring:"snappy"});
  M.animate(sh,wide?[{opacity:0,transform:"scale(.94)"},{opacity:1,transform:"none"}]:[{transform:"translateY(100%)"},{transform:"none"}],{spring:"smooth"});
  if(id==="addSheet"){ const f=$("addSlot").firstElementChild; if(f) M.enter([...f.children].filter(c=>!c.hidden),{delay:90,stagger:26,max:8}); }
}
function closeSheet(id){
  const s=$(id); if(s.hidden) return;
  if(M&&!calm()&&s.classList.contains("msp")){ const sh=sheetEl(s); if(s.dataset.closing) return; s.dataset.closing="1";
    const fin=()=>{ delete s.dataset.closing; if(sh){ sh.style.transform=""; sh.getAnimations().forEach(a=>a.cancel()); } s.getAnimations().forEach(a=>a.cancel()); s.hidden=true; s.classList.remove("msp"); if(id==="addSheet") restoreAdd(); if($("curSheet").hidden&&$("setSheet").hidden&&$("addSheet").hidden&&$("acctSheet").hidden) document.body.style.overflow=""; if(id==="acctSheet") renderTabs(); };
    const from=sh&&sh.style.transform||"none";
    Promise.all([M.animate(s,[{opacity:1},{opacity:0}],{spring:"snappy",keep:true}), sh?M.animate(sh,innerWidth>=640?[{opacity:1,transform:"none"},{opacity:0,transform:"scale(.96)"}]:[{transform:from},{transform:"translateY(100%)"}],{spring:"snappy",keep:true}):null]).then(fin);
    return; }
  const finish=()=>{ s.hidden=true; s.classList.remove("closing"); if(id==="addSheet") restoreAdd(); if($("curSheet").hidden&&$("setSheet").hidden&&$("addSheet").hidden&&$("acctSheet").hidden) document.body.style.overflow=""; };
  if(calm()) return finish();
  s.classList.add("closing"); setTimeout(finish,190);
}
for(const id of ["curSheet","setSheet","addSheet","acctSheet"]) $(id).addEventListener("click",e=>{ if(e.target.id===id) closeSheet(id); });
/* drag a sheet down to close it (from the top, or anywhere while it is scrolled to the top) */
for(const id of ["curSheet","setSheet","addSheet","acctSheet"]){ const s=$(id), sh=sheetEl(s); if(!sh) continue;
  let y0=0,t0=0,dy=0,on=false,pid=null;
  sh.addEventListener("pointerdown",e=>{ if(innerWidth>=640||e.pointerType==="mouse"&&e.button!==0) return; if(e.target.closest("input,textarea,select,button,.seg,.curlist,.recent")) return; if(sh.scrollTop>0&&!e.target.closest(".sheet-head,.grab")) return; y0=e.clientY; t0=performance.now(); dy=0; on=true; pid=e.pointerId; },{passive:true});
  sh.addEventListener("pointermove",e=>{ if(!on||e.pointerId!==pid) return; dy=Math.max(0,e.clientY-y0); if(dy>4){ sh.style.transform="translateY("+dy+"px)"; s.style.opacity=String(Math.max(.35,1-dy/600)); } },{passive:true});
  const end=()=>{ if(!on) return; on=false; const v=dy/Math.max(1,performance.now()-t0);
    if(dy>110||(dy>30&&v>.55)){ s.classList.add("msp"); s.style.opacity=""; buzz(6); closeSheet(id); }
    else if(dy>0){ const from=sh.style.transform; sh.style.transform=""; s.style.opacity=""; if(M) M.animate(sh,[{transform:from},{transform:"none"}],{spring:"bouncy"}); } };
  sh.addEventListener("pointerup",end); sh.addEventListener("pointercancel",end);
}
/* after saving: a little chip with the expense flies from the button into the total, which pops */
/* the landing: a ring and sparks burst from where the money hit */
function hitFx(r){
  if(calm()) return; const cx=r.left+r.width/2, cy=r.top+r.height/2;
  const ring=document.createElement("div"); ring.className="hit-ring"; ring.style.left=cx+"px"; ring.style.top=cy+"px"; document.body.appendChild(ring);
  ring.animate([{transform:"translate(-50%,-50%) scale(.2)",opacity:.9},{transform:"translate(-50%,-50%) scale(2.6)",opacity:0}],{duration:620,easing:"cubic-bezier(.2,.8,.2,1)"}).finished.then(()=>ring.remove());
  for(let i=0;i<9;i++){ const s=document.createElement("i"); s.className="hit-spark"; s.style.left=cx+"px"; s.style.top=cy+"px"; document.body.appendChild(s);
    const ang=i/9*Math.PI*2+Math.random()*.4, d=50+Math.random()*40;
    s.animate([{transform:"translate(-50%,-50%) scale(1)",opacity:1},{transform:`translate(calc(-50% + ${Math.cos(ang)*d}px),calc(-50% + ${Math.sin(ang)*d}px)) scale(.2)`,opacity:0}],{duration:520+Math.random()*200,easing:"cubic-bezier(.2,.8,.3,1)"}).finished.then(()=>s.remove()); }
}
function flyToTotal(from,label){
  if(!M||calm()||!from) return;
  const a=from.getBoundingClientRect(); if(!a.width) return;
  const chip=document.createElement("div"); chip.className="fly-chip"; chip.textContent=label; document.body.appendChild(chip);
  const cw=chip.offsetWidth, ch=chip.offsetHeight; chip.style.left=(a.left+a.width/2-cw/2)+"px"; chip.style.top=(a.top+a.height/2-ch/2)+"px";
  setTimeout(()=>{ const onScr=e=>{ if(!e||!e.offsetParent) return null; const q=e.getBoundingClientRect(); return q.width&&q.bottom>0&&q.top<innerHeight?q:null; };
    let t=!$("sofar").hidden?$("sfBig"):null, r=onScr(t); if(!r){ t=$("stTotal"); r=onScr(t); } if(!r){ t=$("verdict"); r=onScr(t); }
    const ok=!!r;
    const dx=ok?(r.left+r.width/2)-(a.left+a.width/2):0, dy=ok?(r.top+r.height/2)-(a.top+a.height/2):-120;
    /* an arc: up and over, shrinking into a glowing ball, then it lands on the total with a hit */
    const mx=dx*.5, my=Math.min(dy,0)*.5-90;
    const a2=chip.animate([{transform:"translate(0,0) scale(1) rotate(0)",opacity:1,borderRadius:"999px"},
        {transform:`translate(${mx}px,${my}px) scale(.8) rotate(-8deg)`,opacity:1,offset:.45},
        {transform:`translate(${dx}px,${dy}px) scale(${ok?.32:.6}) rotate(6deg)`,opacity:ok?.95:0}],{duration:720,easing:"cubic-bezier(.45,.05,.3,1)",fill:"forwards"});
    a2.finished.then(()=>{ chip.remove(); if(ok){ M.pop(t); hitFx(r); buzz([8,30,14]); } sound("coin"); }).catch(()=>chip.remove());
  },260);
}
document.addEventListener("keydown",e=>{ if(e.key==="Escape"){ if(!$("curSheet").hidden) closeSheet("curSheet"); else if(!$("hereSheet").hidden) closeSheet("hereSheet"); else { closeSheet("setSheet"); closeSheet("addSheet"); } } });

/* ---- currency picker ---- */
let sheetCb=null, sheetCur=null, sheetMode="cur";
function curText(c){ const i=CUR[c]; return i? (i.sym?i.sym+" ":"")+c : c; }
function setCurBtn(id,c){ const b=$(id); if(b){ b.textContent=curText(c); const inp=b.closest(".amount")&&b.closest(".amount").querySelector("input"); if(inp&&inp.__kp) inp.__kp(c); } }
function recentCurs(){ const seen=[]; [...S.items,...P].sort((x,y)=>(y.createdAt||0)-(x.createdAt||0)).forEach(it=>{ if(it.cur&&!seen.includes(it.cur)) seen.push(it.cur); }); return seen.slice(0,5); }
function openCurPicker(title,current,cb){
  sheetMode="cur"; sheetCb=cb; sheetCur=current; $("curSheetTitle").textContent=title; $("curSearch").value=""; $("curSearch").placeholder=TX("🔎 חיפוש: מטבע, מדינה או קוד (פסו, באלי, PHP)");
  openSheet("curSheet"); renderCurList();
  setTimeout(()=>{ try{ $("curSearch").focus({preventScroll:true}); }catch(e){} },60);
}
function openLocPicker(current,cb){
  sheetMode="loc"; sheetCb=cb; sheetCur=current; $("curSheetTitle").textContent=TX("איפה זה היה? 🌏"); $("curSearch").value="";
  $("curSearch").placeholder=TX("🔎 חיפוש מדינה"); openSheet("curSheet"); renderCurList();
}
function renderLocList(q,L){
  const item=k=>{ const b=document.createElement("button"); b.type="button"; b.className="curitem"; b.setAttribute("aria-selected",String(k===sheetCur)); b.style.gridTemplateColumns="1fr";
    const n=document.createElement("span"); n.textContent=locName(k); b.appendChild(n);
    b.onclick=()=>{ const cb=sheetCb; closeSheet("curSheet"); sheetCb=null; if(cb) cb(k); }; return b; };
  const group=(label,keys)=>{ if(!keys.length) return; const h=document.createElement("h3"); h.textContent=label; L.appendChild(h); keys.forEach(k=>L.appendChild(item(k))); };
  const countries=[...ASIA.map(x=>x[0]),...OTHER.map(x=>x[0]),"USD","EUR","ILS"].filter((c,i,arr)=>CTRY[c]&&arr.indexOf(c)===i);
  if(q){ const hits=["prep","?",...countries].filter(k=>norm(locName(k)+" "+(KW[k]||"")+(k==="prep"?TX(" הכנות קדם נלווים ציוד ביטוח"):"")).includes(q));
    if(!hits.length){ const e=document.createElement("div"); e.className="empty"; e.textContent=TX("לא נמצאה מדינה כזו."); L.appendChild(e); return; }
    group(TX("תוצאות"),hits); return; }
  const used=[...new Set([...S.items,...P].map(locOf))].filter(k=>CTRY[k]);
  group(TX("כללי"),["prep","?"]);
  group(TX("איפה שהייתם"),[S.localCur,...used].filter((c,i,arr)=>CTRY[c]&&arr.indexOf(c)===i));
  group(TX("כל המדינות"),countries);
}
function renderCurList(){
  const q=norm($("curSearch").value); const L=$("curList"); L.innerHTML="";
  if(sheetMode==="loc") return renderLocList(q,L);
  if(sheetMode==="town") return renderTownList(q,L);
  const item=c=>{ const i=CUR[c]; const b=document.createElement("button"); b.type="button"; b.className="curitem"; b.setAttribute("aria-selected",String(c===sheetCur));
    const s=document.createElement("span"); s.className="sym"; s.textContent=i.sym||"·";
    const n=document.createElement("span"); n.textContent=i.name;
    const k=document.createElement("span"); k.className="code"; k.textContent=c;
    b.append(s,n,k); b.onclick=()=>{ const cb=sheetCb; closeSheet("curSheet"); sheetCb=null; if(cb) cb(c); }; return b; };
  const group=(label,codes)=>{ if(!codes.length) return; const h=document.createElement("h3"); h.textContent=label; L.appendChild(h); codes.forEach(c=>L.appendChild(item(c))); };
  if(q){
    const all=[...MAIN,...ASIA,...OTHER].map(([c])=>c);
    const hits=all.filter(c=>norm(c+" "+CUR[c].name+" "+(KW[c]||"")+" "+CUR[c].sym).includes(q));
    if(!hits.length){ const e=document.createElement("div"); e.className="empty"; e.textContent=TX("לא נמצא מטבע כזה. נסו שם מדינה או קוד של 3 אותיות."); L.appendChild(e); return; }
    group(TX("תוצאות"),hits); return;
  }
  const top=[S.localCur,"ILS","USD",...recentCurs()].filter((c,i,a)=>CUR[c]&&a.indexOf(c)===i);
  group(TX("נפוצים אצלכם"),top); group(TX("אסיה"),ASIA.map(x=>x[0])); group(TX("מטבעות עיקריים"),MAIN.map(x=>x[0])); group(TX("עוד מטבעות"),OTHER.map(x=>x[0]));
}
$("curSearch").addEventListener("input",renderCurList);
$("curSearch").addEventListener("keydown",e=>{ if(e.key==="Enter"){ const f=$("curList").querySelector(".curitem"); if(f) f.click(); } });
$("curClose").onclick=()=>closeSheet("curSheet");

function seg(el,opts,isOn,onPick){
  if(!el) return;
  /* same buttons, same choice as last time: just refresh what a tap does. Rebuilding and measuring every row on
     every render forced the whole page to be laid out again and again (the main cause of stalls). */
  const key=JSON.stringify(opts.map(([v,l])=>[v,l,!!isOn(v)]));
  if(el.__segKey===key&&el.children.length){ const bs=el.querySelectorAll(":scope > button"); opts.forEach(([val],i)=>{ const b=bs[i]; if(b){ const pk=(el.id||"")+"|"+val; b.onclick=()=>{ popKey=pk; buzz(6); onPick(val); }; } });
    /* drawn while hidden (a closed sheet): give it its pill once it can be seen */
    if(window.Motion&&!el.querySelector(":scope > .seg-ind")) queueGlide(el,null); return; }
  el.__segKey=key;
  /* keep the gliding pill across re-renders, so a second render mid-glide does not cut it short */
  /* where the pill was: remembered from last time, not measured (measuring here forced a full layout per row) */
  const ind=el.querySelector(":scope > .seg-ind"); let was=null; try{ was=ind&&ind.dataset.to?JSON.parse(ind.dataset.to):null; }catch(e){}
  el.innerHTML=""; if(ind) el.prepend(ind);
  for(const [val,label] of opts){
    const b=document.createElement("button"); b.type="button"; b.textContent=label;
    const pk=(el.id||"")+"|"+val; b.setAttribute("aria-pressed",String(isOn(val)));
    if(popKey===pk){ b.classList.add("pop"); popKey=null; }
    b.onclick=()=>{ popKey=pk; buzz(6); onPick(val); }; el.appendChild(b);
  }
  if(window.Motion) queueGlide(el,was);
}
function queueGlide(el,was){ GLIDE.set(el,was); if(!glideRaf) glideRaf=requestAnimationFrame(()=>{ glideRaf=0; const q=[...GLIDE]; GLIDE.clear(); for(const [r,w] of q) if(r.isConnected) Motion.glide(r,w); }); }
/* all pills are measured together once the page has been drawn: one layout instead of one per row */
const GLIDE=new Map(); let glideRaf=0;
/* "show in": one small button with the currency shown now; the choices open under it */
const SHOWOPEN=new Set();
function showinRow(el){
  el.innerHTML="";
  const open=SHOWOPEN.has(el.id), c=CUR[showCur]||CUR.ILS;
  const t=document.createElement("button"); t.type="button"; t.className="chip showin-t"; t.setAttribute("aria-expanded",String(open));
  t.textContent=TX("להציג ב:")+" "+(c.sym?c.sym+" ":"")+c.name+(open?" ▴":" ▾");
  t.onclick=()=>{ buzz(6); if(open) SHOWOPEN.delete(el.id); else SHOWOPEN.add(el.id); showinRow(el); };
  el.appendChild(t); if(!open) return;
  const quick=[S.localCur,"ILS","USD"].filter((x,i,a)=>CUR[x]&&a.indexOf(x)===i);
  for(const q of quick){ const b=document.createElement("button"); b.type="button"; b.className="chip"; b.textContent=(CUR[q].sym?CUR[q].sym+" ":"")+CUR[q].name; b.setAttribute("aria-pressed",String(showCur===q)); b.onclick=()=>setShow(q); el.appendChild(b); }
  const o=document.createElement("button"); o.type="button"; o.className="curbtn"; o.textContent=quick.includes(showCur)?TX("🔎 מטבע אחר"):curText(showCur);
  o.onclick=()=>openCurPicker(TX("להציג את הסכומים ב…"),showCur,setShow); el.appendChild(o);
}

/* ---- render: header ---- */
function renderHeader(){ syncDot();
  { const T=$("title"), name=S.trip||TX("החשבון של הטיול"); T.innerHTML="";
    const m=/^(.*?)([\p{Extended_Pictographic}\u200d\ufe0f\u{1F3FB}-\u{1F3FF}\s]*)$/u.exec(name)||[name,name,""];
    const a=document.createElement("span"); a.className="tt"; a.textContent=m[1].trim()||name; T.appendChild(a);
    if(m[2]&&m[2].trim()){ const e=document.createElement("span"); e.className="te"; e.textContent=m[2].trim(); T.appendChild(e); } }
  document.title=(S.trip||TX("החשבון של הטיול"));
  /* the name under the home-screen icon: a new trip's own name (Yair & Gali's stays as it is) */
  if(loaded&&!isOurs()){ const m=document.querySelector('meta[name="apple-mobile-web-app-title"]'); if(m) m.setAttribute("content",(S.trip||TX("יומן הטיול")).replace(/[^\p{L}\p{N} ]/gu,"").trim().slice(0,18)||TX("יומן הטיול")); }
  const names=active().map(p=>p.name);
  $("sub").textContent= me? (view==="personal"?TX("ההוצאות האישיות של ")+nm(me):TX("היי ")+nm(me)+" 👋 · "+names.length+TX(" משתתפים")) : (names.length? TX("החשבון המשותף של ")+(names.length>1?names.slice(0,-1).join(", ")+TX(" ו")+names[names.length-1]:names[0]) : "");
  $("settingsBtn").hidden=true; if($("acctSetBtn")) $("acctSetBtn").hidden=!canWrite;
  const showMine=!!me&&canWrite;
  $("viewBtn").hidden=!showMine; $("toprow").classList.toggle("one",!showMine);
  $("viewBtn").setAttribute("aria-pressed",String(view==="personal"));
  $("meBadge").textContent= me? ini(nm(me)) : "";
  renderAcct();
  $("viewTxt").textContent= view==="personal" ? TX("← לחשבון המשותף") : TX("האישי שלי");
  $("viewSmall").textContent= view==="personal" ? TX("חזרה") : (me&&fem(me)?TX("רק את רואה"):TX("רק אתה רואה"));
  const lc=CUR[S.localCur]; $("localSym").textContent=lc.sym||S.localCur.slice(0,1); $("localName").textContent=lc.name;
  $("localSmall").textContent= S.home ? TX("עד הטיסה · ואז ")+(CUR[S.dest]?.name||"") : TX("המטבע עכשיו · להחלפה");
  $("localBtn").disabled=!canWrite;
  const W=$("whoBtns"); W.innerHTML="";
  active().forEach((p,i)=>{ const b=document.createElement("button"); b.type="button"; b.className="btn big "+(i===0?"primary":i===1?"sun":""); b.textContent=TX("אני ")+p.name; b.onclick=()=>setMe(p.id,true); W.appendChild(b); });
  const nb=document.createElement("button"); nb.type="button"; nb.className="btn big"; nb.textContent=TX("➕ משתמש חדש"); nb.onclick=()=>{ $("newUser").hidden=false; $("nuName").focus(); }; W.appendChild(nb);
  seg($("nuG"),[["m",TX("זכר")],["f",TX("נקבה")]],v=>v===nuG,v=>{nuG=v;renderHeader();});
  $("picker").hidden=!!me || !loaded;
  $("foot").hidden=!me;
  $("footWho").textContent= me? TX("מחובר/ת בתור ")+nm(me)+"." : "";
  $("viewShared").hidden= view==="stats" || (view==="personal" && !!me);
  $("viewPersonal").hidden= !(view==="personal" && me);
  $("viewStats").hidden= view!=="stats";
  $("toprow").hidden= view==="stats";
  $("statsBtn").setAttribute("aria-pressed",String(view==="stats"));
  $("fabAdd").hidden= !canWrite || !loaded || document.body.classList.contains("has-tabs");
  renderTabs(); $("fabAdd").hidden= !canWrite || !loaded || !$("tabbar").hidden;
}

/* ---- render: shared ---- */
const SETTLE_AT=500;   /* ₪ */
/* once a day per phone, a short note when the debt crosses the line */
function settleToast(d){ const k="trip-nudge-"+todayStr(); if(load(k)) return; store(k,"1");
  setTimeout(()=>toast("🤝 "+(d.to===me?nm(d.from)+" "+g.owes(d.from)+TX(" לך "):g.you(me)+" "+g.owes(me)+TX(" ל")+nm(d.to)+" ")+fmt(d.amt,showCur)+TX(". אולי זה זמן לסגור חשבון"),TX("לסגירה"),()=>{ const b=document.querySelector("#debts .btn.nudge"); if(b){ b.scrollIntoView({block:"center",behavior:"smooth"}); setTimeout(()=>b.click(),450); } }),1800); }
/* the transfers between two people (or all of them), newest first */
function transfersOf(a,b){ return S.items.filter(it=>it.kind==="transfer"&&(+it.amount>0)&&(!a||((it.payer===a&&it.to===b)||(it.payer===b&&it.to===a)))).sort((x,y)=>(y.date||"").localeCompare(x.date||"")||(y.createdAt||0)-(x.createdAt||0)); }
function trWay(it){ return it.pm==="cash"?"cash":it.via==="bit"?"bit":"bank"; }
function shortDate(s){ const p=String(s||"").split("-"); return p.length===3?(+p[2])+"."+(+p[1]):""; }
function daysSince(s){ if(!s) return 0; const a=new Date(s+"T12:00:00"), b=new Date(todayStr()+"T12:00:00"); return Math.round((b-a)/864e5); }
/* a ready message asking for what is still owed: shekels first, since Bit and bank transfers are in shekels */
function payRequest(d){
  const ils_=conv(d.amt,showCur,"ILS"), x=fmt(ils_,"ILS")+(showCur!=="ILS"?" ("+fmt(d.amt,showCur)+")":"");
  const had=transfersOf(d.from,d.to).length>0, trip=S.trip||TX("הטיול");
  const txt=EN?"Hi "+nm(d.from)+" 🙂\n"+(had?x+" is still open for "+trip:"By "+trip+", you owe me "+x)+"\nBit or a bank transfer is fine 🙏"
    :"היי "+nm(d.from)+" 🙂\n"+(had?"נשאר "+x+" לסגור על "+trip:"לפי "+trip+" "+(fem(d.from)?"את חייבת לי ":"אתה חייב לי ")+x)+"\nאפשר בביט או בהעברה 🙏";
  if(navigator.share) navigator.share({text:txt}).catch(()=>{}); else location.href="https://wa.me/?text="+encodeURIComponent(txt);
  return txt;
}
/* once a day: some days after the last transfer, if something is still open, say so quietly. Shares the day's key with settleToast */
function openDebtToast(d){
  const k="trip-nudge-"+todayStr(); if(load(k)) return true;
  const last=transfersOf(d.from,d.to)[0]; if(!last||daysSince(last.date)<3||conv(d.amt,showCur,"ILS")<50) return false;
  store(k,"1");
  setTimeout(()=>toast((EN?"💸 Since the transfer on "+shortDate(last.date)+", "+fmt(d.amt,showCur)+" is still open with "+nm(d.to===me?d.from:d.to):"💸 מאז ההעברה ב-"+shortDate(last.date)+" נשאר "+fmt(d.amt,showCur)+" לסגור עם "+nm(d.to===me?d.from:d.to)),
    d.to===me?TX("לבקש"):TX("לסגירה"),()=>{ if(d.to===me) payRequest(d); else { const b=document.querySelector("#debts .btn.settle"); if(b){ b.scrollIntoView({block:"center",behavior:"smooth"}); setTimeout(()=>b.click(),450); } } },9000),1800);
  return true;
}
/* the list of transfers in the balance card: who, how much, how, and the totals per way */
function trList(D){
  const other=me?active().find(p=>p.id!==me)?.id:null, list=transfersOf(me,other); if(!list.length) return;
  const open=!!window.__trOpen, w=document.createElement("div"); w.className="tr-wrap"+(open?" open":"");
  const t=document.createElement("button"); t.type="button"; t.className="bd-toggle tr-toggle"; t.setAttribute("aria-expanded",String(open));
  t.textContent=(open?"▴ ":"▾ ")+(me?TX("ההעברות בינינו"):TX("ההעברות"))+" ("+list.length+")"; t.onclick=()=>{ buzz(5); window.__trOpen=!open; renderAll(); }; w.appendChild(t);
  if(open){
    const WAY={cash:TX("💵 מזומן"),bit:TX("📱 ביט"),bank:TX("🏦 העברה")}, tot={}, by={};
    const ul=document.createElement("ul"); ul.className="tr-list";
    for(const it of list){ const v=conv(ils(it),"ILS",showCur), w_=trWay(it); tot[w_]=(tot[w_]||0)+v; by[it.payer]=(by[it.payer]||0)+v;
      const li=document.createElement("li"); const a=document.createElement("span"); a.textContent=shortDate(it.date)+" · "+nm(it.payer)+" ← "+nm(it.to);
      const b=document.createElement("b"); b.className="num"; b.textContent=fmt(+it.amount,it.cur||"ILS");
      const c=document.createElement("small"); c.textContent=WAY[w_]; li.append(a,b,c); ul.appendChild(li); }
    w.appendChild(ul);
    const s=document.createElement("div"); s.className="tr-tot";
    s.textContent=TX("סה״כ: ")+["cash","bit","bank"].filter(k=>tot[k]).map(k=>WAY[k]+" "+fmt(tot[k],showCur)).join(" · ");
    w.appendChild(s);
    const ids=Object.keys(by); if(ids.length>1){ const s2=document.createElement("div"); s2.className="tr-tot"; s2.textContent=ids.map(id=>nm(id)+" "+g.transferred(id)+" "+fmt(by[id],showCur)).join(" · "); w.appendChild(s2); }
  }
  D.appendChild(w);
}
function renderTicket(){
  const c=compute();
  const V=$("verdict"), D=$("debts"), B=$("breakdown");
  const kept=PAYF&&{...PAYF,val:PAYF.inp.value,focus:document.activeElement===PAYF.inp?[PAYF.inp.selectionStart,PAYF.inp.selectionEnd]:null}; PAYF=null;
  V.innerHTML=""; D.innerHTML=""; B.innerHTML="";
  const amt=v=>{ const s=document.createElement("span"); s.className="amt num"; money(s,v,showCur,"verdict:"+(me||"")); return s; };
  if(me){
    $("ticketLbl").textContent=TX("המאזן של ")+nm(me);
    money($("stPaid"),c.paid[me]||0,showCur); $("stPaidLbl").textContent=TX("שילמת");
    money($("stShare"),c.share[me]||0,showCur); $("stShareLbl").textContent=TX("החלק שלך");
  }else{
    $("ticketLbl").textContent=TX("מי חייב למי");
    const a=active()[0]?.id, b=active()[1]?.id;
    $("stPaid").textContent=fmt(c.paid[a]||0,showCur); $("stPaidLbl").textContent=a?nm(a)+" "+g.paid(a):"";
    $("stShare").textContent=fmt(c.paid[b]||0,showCur); $("stShareLbl").textContent=b?nm(b)+" "+g.paid(b):"";
  }
  money($("stTotal"),c.total,showCur);
  const mine=me? c.debts.filter(d=>d.from===me||d.to===me) : c.debts;
  const br=()=>V.appendChild(document.createElement("br"));
  if(!loaded){ V.innerHTML='<span class="skel" style="width:70%"></span><br><span class="skel" style="width:40%;height:1.4em"></span>'; }
  else if(!S.items.length){ V.textContent=TX("עוד אין הוצאות. מתחילים למטה 👇"); }
  else if(!c.debts.length){ V.textContent=TX("אתם מאוזנים 🎉 אף אחד לא חייב כלום"); }
  else if(me&&!mine.length){ V.textContent=(fem(me)?TX("את מאוזנת"):TX("אתה מאוזן"))+" 🎉"; }
  else if(mine.length===1){
    const d=mine[0];
    if(me&&d.to===me){ V.append(nm(d.from)+" "+g.owes(d.from)+TX(" לך")); br(); V.appendChild(amt(d.amt)); }
    else if(me){ V.append(g.you(me)+" "+g.owes(me)+TX(" ל")+nm(d.to)); br(); V.appendChild(amt(d.amt)); }
    else { V.append(nm(d.from)+" "+g.owes(d.from)+TX(" ל")+nm(d.to)); br(); V.appendChild(amt(d.amt)); }
  }else{
    if(me){ const b=c.bal[me]||0; if(b>0){ V.append(TX("בסך הכול מגיע לך")); br(); V.appendChild(amt(b)); } else { V.append(TX("בסך הכול ")+g.you(me)+" "+g.owes(me)); br(); V.appendChild(amt(-b)); } }
    else V.textContent=TX("כדי לסגור את החשבון:");
    if(!canWrite) for(const d of mine){
      const row=document.createElement("div"); row.className="debt";
      const t=document.createElement("span"); t.textContent=nm(d.from)+" ← "+nm(d.to)+": "; const a=document.createElement("b"); a.className="num"; a.textContent=fmt(d.amt,showCur); t.appendChild(a);
      row.appendChild(t); D.appendChild(row);
    }
  }
  /* a gentle reminder to settle once the debt is worth ₪500 or more (at today's rate) */
  const big=d=>conv(d.amt,showCur,"ILS")>=SETTLE_AT;
  if(loaded&&me&&mine.some(big)){ const d=mine.find(big), n=document.createElement("div"); n.className="settle-nudge"; n.setAttribute("role","note");
    n.textContent=TX("🤝 החוב עבר ")+fmt(SETTLE_AT,"ILS")+TX(". אולי זה זמן טוב לסגור חשבון");
    D.appendChild(n); }
  if(loaded&&me&&mine.length){ const d=mine[0]; if(!openDebtToast(d)&&mine.some(big)) settleToast(mine.find(big)); }
  if(canWrite){
    for(const d of mine){
      const row=document.createElement("div"); row.className="debt";
      const b=document.createElement("button"); b.type="button"; b.className="btn settle"; b.textContent=window.DEEP&&me ? DEEP.settleText(d) : TX("✓ סמנו ש")+nm(d.from)+" "+g.transferred(d.from)+(EN?" to ":TX(" ל"))+nm(d.to)+" "+fmt(d.amt,showCur);
      b.onclick=()=>{ buzz(6); payForm(row,d); };
      if(big(d)) b.classList.add("nudge");
      row.appendChild(b);
      if(me&&d.to===me){ const q=document.createElement("button"); q.type="button"; q.className="btn small ask-pay"; q.textContent=window.DEEP ? TX("לבקש") : TX("📩 לבקש מ")+nm(d.from); q.onclick=()=>{ buzz(6); payRequest(d); }; row.appendChild(q); }
      D.appendChild(row);
      if(kept&&kept.trip===curTrip&&kept.from===d.from&&kept.to===d.to) payForm(row,d,kept);
      b.dataset.share="• "+nm(d.from)+" "+(fem(d.from)?TX("צריכה"):TX("צריך"))+TX(" להעביר ל")+nm(d.to)+" "+fmt(d.amt,showCur);
    }
  }
  if(me&&S.items.length){
    const parts=Object.entries(c.net[me]||{}).filter(([k,x])=>Math.abs(conv(x,k,"ILS"))>=0.5);
    if(parts.length>1||(parts.length===1&&parts[0][0]!==showCur)){
      const lead=document.createElement("button"); lead.type="button"; lead.className="bd-toggle"; lead.setAttribute("aria-expanded",String(!!window.__bdOpen)); lead.textContent=(window.__bdOpen?"▴ ":"▾ ")+TX("פירוט לפי מטבע");
      lead.onclick=()=>{ window.__bdOpen=!window.__bdOpen; renderAll(); }; B.appendChild(lead); B.classList.toggle("open",!!window.__bdOpen);
      /* each currency: in whose favour, in its own money; and what that is worth at the rates of the days it was spent.
         Those last amounts add up exactly to the balance above. */
      if(window.__bdOpen){
        const other=active().filter(p=>p.id!==me), them=other.length===1?nm(other[0].id):"";
        const ul=document.createElement("ul"); ul.className="bd-list";
        const hint=document.createElement("li"); hint.className="bd-hint"; hint.textContent=TX("מאיפה המאזן מגיע, לפי המטבע ששולם בו:"); ul.appendChild(hint);
        let sum=0;
        for(const [k,x] of parts){ const v=conv((c.netB[me]||{})[k]||0,"ILS",showCur); sum+=v;
          const li=document.createElement("li"); li.className="num";
          const a=document.createElement("span"); a.textContent=((CUR[k]&&CUR[k].name)||k)+": ";
          const b=document.createElement("b"); b.textContent=fmt(Math.abs(x),k)+" "+(x>0?TX("לטובתך"):them?TX("לטובת ")+them:TX("לחובתך"));
          li.append(a,b); if(k!==showCur){ const s=document.createElement("small"); s.textContent=" ≈ "+fmt(Math.abs(v),showCur); li.appendChild(s); } ul.appendChild(li); }
        const tot=document.createElement("li"); tot.className="bd-tot num"; tot.textContent=TX("ביחד: ")+(Math.abs(sum)<0.5?TX("מאוזנים"):fmt(Math.abs(sum),showCur)+" "+(sum>0?TX("לטובתך"):them?TX("לטובת ")+them:TX("לחובתך")));
        ul.appendChild(tot); B.appendChild(ul);
      }
    }
  }
  if(D.children.length&&me&&!D.querySelector(".ask-pay")){ const sh=document.createElement("button"); sh.type="button"; sh.className="btn small ghost share-bal"; sh.textContent=TX("📤 לשלוח את המאזן");
    sh.onclick=()=>{ const lines=[...D.querySelectorAll(".debt .btn.settle")].map(x=>x.dataset.share||""); const txt=(S.trip||TX("הטיול"))+" 💸\n"+V.textContent.trim()+"\n"+lines.join("\n");
      if(navigator.share) navigator.share({text:txt}).catch(()=>{}); else location.href="https://wa.me/?text="+encodeURIComponent(txt); };
    D.appendChild(sh); }
  if(loaded) trList(D);
  showinRow($("showin"));
}
/* settling: all of the debt or part of it, in any currency, in cash, Bit or a bank transfer */
/* the settle form while it is open: news from the other phone redraws the screen, and what was typed stays */
let PAYF=null;
function payForm(row,d,keep){
  row.innerHTML=""; row.classList.add("ask","payf");
  const el=(tag,cls,txt)=>{ const e=document.createElement(tag); if(cls) e.className=cls; if(txt!=null) e.textContent=txt; return e; };
  /* the currencies people actually hand over: what is shown now, the local cash, shekels, dollars */
  const curs=[...new Set([showCur,S.localCur,"ILS","USD"])].filter(c=>c&&CUR[c]);
  const st=keep&&keep.st||{cur:showCur,pm:"",via:"",typed:false};
  const r2c=v=>Math.round(v*100)/100;
  const q=el("span","ask-q",d.from===me ? (EN?"How much did you send, and how?":"כמה העברת ואיך?") : TX("כמה ")+(fem(d.from)?TX("היא העבירה"):TX("הוא העביר"))+TX(" ואיך?"));
  const line=el("div","pf-line");
  const inp=el("input","num pf-amt"); inp.id="pfAmt"; inp.inputMode="decimal"; inp.autocomplete="off"; inp.setAttribute("aria-label",TX("כמה הועבר"));
  const all=el("button","btn small pf-all",TX("הכול")); all.type="button";
  line.append(inp,all);
  const cr=el("div","seg pf-seg"); cr.id="pfCur"; cr.setAttribute("aria-label",TX("באיזה מטבע"));
  const pr=el("div","seg pf-seg"); pr.id="pfPm"; pr.setAttribute("aria-label",TX("איך הועבר"));
  const left=el("div","pf-left"); left.id="pfLeft"; left.setAttribute("aria-live","polite");
  const ok=el("button","btn pf-ok"); ok.type="button"; ok.id="pfOk";
  const no=el("button","link",TX("ביטול")); no.type="button"; no.onclick=()=>{ PAYF=null; renderAll(); };
  const amt=()=>parseFloat(String(inp.value).replace(/,/g,""))||0;
  const setFull=()=>{ inp.value=group(String(r2c(conv(d.amt,showCur,st.cur)))); st.typed=false; };
  /* a different currency: a typed amount is converted at today's rate, an untouched one becomes the full debt */
  const toCur=c=>{ const was=st.cur; st.cur=c; if(st.typed) inp.value=group(String(r2c(conv(amt(),was,c)))); else setFull(); };
  const upd=()=>{ const a=r2c(amt()), rest=r2c(d.amt-conv(a,st.cur,showCur));
    left.classList.toggle("over",a>0&&rest<-Math.max(0.01,d.amt*0.005));
    if(!(a>0)) left.textContent=TX("כמה הועבר?");
    else if(Math.abs(rest)<=Math.max(0.01,d.amt*0.005)) left.textContent=TX("סוגר את כל החוב 🎉");
    else if(rest>0) left.textContent=TX("נשאר לסגור אחרי זה: ")+fmt(rest,showCur);
    else left.textContent=TX("יותר מהחוב ב-")+fmt(-rest,showCur)+TX(". ההפרש יירשם כחוב לכיוון השני");
    ok.disabled=!(a>0)||!st.pm; if(!st.pm){ ok.textContent=TX("👆 איך הועבר? מזומן, ביט או העברה"); return; }
    ok.textContent="✓ "+nm(d.from)+" "+g.transferred(d.from)+(a>0?" "+fmt(a,st.cur):"")+" "+(st.via==="bit"?TX("בביט"):st.pm==="cash"?TX("במזומן"):TX("בהעברה")); };
  const draw=()=>{
    seg(cr,curs.map(c=>[c,((CUR[c].sym||"")+" "+c).trim()]),v=>v===st.cur,v=>{ toCur(v); if(v!=="ILS"&&st.via==="bit"){ st.via=""; } draw(); });
    /* Bit moves shekels out of a bank account: it counts like a bank transfer, in shekels */
    seg(pr,[["cash",TX("💵 מזומן")],["bit",TX("📱 ביט")],["bank",TX("🏦 העברה לחשבון")]],v=>v===(st.via||st.pm),v=>{
      if(v==="bit"){ st.pm="bank"; st.via="bit"; if(st.cur!=="ILS") toCur("ILS"); } else { st.pm=v; st.via=""; } draw(); });
    upd(); };
  liveGroup(inp); inp.addEventListener("input",()=>{ st.typed=true; upd(); });
  all.onclick=()=>{ buzz(6); setFull(); upd(); };
  const go=a=>{ ok.disabled=true; PAYF=null; addTransfer(d.from,d.to,a,st.pm,st.cur,st.via); };
  ok.onclick=()=>{ const a=r2c(amt()); if(!(a>0)||!st.pm) return;
    const want=conv(a,st.cur,"ILS"), dup=transfersOf(d.from,d.to).find(t=>t.payer===d.from&&t.to===d.to&&Date.now()-(t.createdAt||0)<15*60e3&&Math.abs(ils(t)-want)<=Math.max(1,want*0.05));
    if(!dup) return go(a);
    buzz([8,40,8]); const box=el("div","pf-dup"); box.setAttribute("role","alert");
    const mins=Math.max(1,Math.round((Date.now()-(dup.createdAt||0))/60e3));
    box.append(el("span","",TX("⚠️ כבר נרשמה העברה של ")+fmt(+dup.amount,dup.cur)+TX(" לפני ")+(mins===1?TX("דקה"):mins+TX(" דקות"))+(dup.by&&dup.by!==me?" ("+nm(dup.by)+")":"")+TX(". זו אותה העברה?")));
    const same=el("button","btn small",TX("כן, לא לרשום שוב")); same.type="button"; same.onclick=()=>{ buzz(6); PAYF=null; renderAll(); toast(TX("👍 לא נרשם פעמיים")); };
    const more=el("button","btn small ghost",TX("לא, זו העברה נוספת")); more.type="button"; more.onclick=()=>{ box.remove(); go(a); };
    box.append(same,more); ok.replaceWith(box); };
  row.append(q,line,cr,pr,left,ok,no);
  if(st.typed&&keep) inp.value=keep.val; else setFull();
  draw(); PAYF={from:d.from,to:d.to,trip:curTrip,st,inp};
  if(!keep) setTimeout(()=>{ try{ inp.focus({preventScroll:true}); inp.select(); }catch(e){} },60);
  else if(keep.focus) try{ inp.focus({preventScroll:true}); inp.setSelectionRange(...keep.focus); }catch(e){}
}
function setShow(c){ showCur=c; showPick=c; try{ sessionStorage.setItem("trip-show",c); }catch(e){} SHOWOPEN.clear(); renderAll(); }

function fmtRate(r){ return r>=100?r.toFixed(1):r>=1?r.toFixed(4):r.toPrecision(4); }
function plain(v){ if(!isFinite(v)) return ""; const a=Math.abs(v); return String(Math.round(v*(a>=1000?1:100))/(a>=1000?1:100)); }
function renderConv(){
  if(!cur.cFrom) cur.cFrom=S.localCur;
  if(cur.cFrom===cur.cTo&&!window.__cPicked){ cur.cTo= cur.cFrom==="ILS" ? (S.dest&&S.dest!=="ILS"?S.dest:"USD") : "ILS"; }
  const f=cur.cFrom, t=cur.cTo; setCurBtn("cFrom",f); setCurBtn("cTo",t);
  const pa=v=>parseFloat(String(v).replace(/,/g,""));
  if(cLast==="A"){ const a=pa($("cA").value); if(document.activeElement!==$("cB")) $("cB").value= a>=0? group(plain(conv(a,f,t))) : ""; }
  else { const b=pa($("cB").value); if(document.activeElement!==$("cA")) $("cA").value= b>=0? group(plain(conv(b,t,f))) : ""; }
  const r=conv(1,f,t);
  $("cRate").innerHTML=""; const s1=document.createElement("span"); s1.textContent="1 "+f+" = "+fmtRate(r)+" "+t; const s2=document.createElement("span"); s2.textContent="1 "+t+" = "+fmtRate(1/r)+" "+f; $("cRate").append(s1,s2);
  const Q=$("cQuick"); Q.innerHTML="";
  const mult=Math.max(1,Math.pow(10,Math.floor(Math.log10(perUsd(f)||1))));
  for(const x of [100,500,1000].map(v=>v*mult)){ const b=document.createElement("button"); b.type="button"; b.className="chip"; b.textContent=fmt(x,f)+" = "+fmt(conv(x,f,t),t); b.onclick=()=>{ cLast="A"; $("cA").value=group(String(x)); renderConv(); }; Q.appendChild(b); }
  const at=S.fx.at;
  $("fxDate").textContent= S.fx.live&&at ? TX("שער עדכני · ")+at.toLocaleTimeString(LOC,{hour:"2-digit",minute:"2-digit"}) : at ? TX("שער מ-")+at.toLocaleDateString(LOC,{day:"numeric",month:"long"}) : TX("טוען שער…");
}

/* the "spread over nights" row of a form (k = "f" shared, "p" personal) */
function renderSpread(k,f){
  /* a range of days, picked from the calendar (backwards too: a motorbike paid on the last day);
     the quick choices count forward from the expense's date */
  const n=f.spread&&f.spread.n>1?f.spread.n:1, base=$(k+"Date").value||todayStr();
  const quick=[2,3,4,5,7], custom=n>1&&!(quick.includes(n)&&f.spread.from===base);
  const opts=[["1",TX("לא")],...quick.map(q=>[String(q),String(q)]),["r",TX("📅 מתאריך עד תאריך")]];
  seg($(k+"Spread"),opts,v=>v==="r"?custom:(!custom&&+v===n),v=>{
    if(v==="r"){ const to= f.spread ? dayAdd(f.spread.from,f.spread.n-1) : base; f.spread={from:f.spread?f.spread.from:dayAdd(base,-6),n:0}; f.spread.n=daysBetween(f.spread.from,to)+1; if(f.spread.n<2){ f.spread.from=dayAdd(to,-1); f.spread.n=2; } }
    else { const m=+v; f.spread= m>1 ? {n:m,from:base} : null; }
    renderSpread(k,f); });
  const L=$(k+"SpreadFromL"), A=$(k+"SpreadFrom"), B=$(k+"SpreadTo"), info=$(k+"SpreadInfo"); L.hidden=n<2;
  if(n>1){ const to=dayAdd(f.spread.from,n-1); A.value=f.spread.from; B.value=to; A.max=B.value; B.min=A.value;
    const set=(from,end)=>{ if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(end)) return; if(end<from){ const t=from; from=end; end=t; }
      const m=Math.min(366,daysBetween(from,end)+1); f.spread= m>1 ? {n:m,from} : null; renderSpread(k,f); };
    A.onchange=()=>set(A.value,B.value); B.onchange=()=>set(A.value,B.value);
    const amt=parseFloat(String($(k+"Amt").value).replace(/,/g,""))||0, c=(k==="f"?cur.fCur:cur.pCur)||S.localCur, sd=x=>{ const [y,m,d]=x.split("-"); return +d+"."+(+m); };
    info.textContent=(amt>0?"≈ "+fmt(amt/n,c)+TX(" ליום · "):"")+n+TX(" ימים · ")+sd(f.spread.from)+"–"+sd(to)+TX(" · כל יום נספר בממוצע היומי ביום שלו"); }
  else info.textContent="";
  moreSum();
}
/* ================= "how much did we pay last time?" =================
   While a name is typed: what the same thing cost before, in this country, in the form's currency;
   a warning when the amount typed is well above that. */
function priceHint(k){
  const el=$(k+"PriceHint"); if(!el) return; const q=catNorm($(k+"Desc").value).trim(); el.hidden=true; el.className="pricehint"; if(q.length<2) return;
  const f= k==="f"?form:pform, loc=f.loc||defLoc(), c=(k==="f"?cur.fCur:cur.pCur)||S.localCur, skip= k==="f"?editingId:pEditingId;
  const pool=[...S.items.filter(it=>it.kind!=="transfer"),...(acct&&acctFor===me?P:[])].filter(it=>!it._fee&&it.id!==skip&&!it.offTrip&&locOf(it)===loc);
  const same=pool.filter(it=>{ const d=catNorm(it.desc).trim(); return d&&(d===q||(q.length>=3&&(d.startsWith(q)||q.startsWith(d))&&Math.min(d.length,q.length)>=3)); });
  if(!same.length) return;
  const v=same.map(it=>spend(it,c)).sort((a,b)=>a-b), lo=v[0], hi=v[v.length-1], mid=v[Math.floor(v.length/2)];
  const last=same.slice().sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.createdAt||0)-(a.createdAt||0))[0], sd=x=>{ const [y,m,d]=(x||"").split("-"); return +d+"."+(+m); };
  const where=CTRY[loc]?TX(" ב")+CTRY[loc].split(" ").slice(1).join(" "):"";
  let t= v.length===1 ? TX("💬 פעם קודמת")+where+": "+fmt(lo,c)+" ("+sd(last.date)+")" : TX("💬 שילמתם ")+v.length+TX(" פעמים")+where+": "+(Math.abs(hi-lo)<0.5?fmt(lo,c):fmt(lo,c)+"–"+fmt(hi,c))+TX(" · בדרך כלל ")+fmt(mid,c);
  const amt=parseFloat(String($(k+"Amt").value).replace(/,/g,""))||0;
  if(amt>0&&amt>hi*1.3){ t+=TX(" · ⚠️ יקר מהרגיל"); el.classList.add("hi"); } else if(amt>0&&amt<lo*0.75){ t+=TX(" · 👍 זול מהרגיל"); el.classList.add("lo"); }
  el.textContent=t; el.hidden=false;
}
/* "several paid": an amount box per person; with two people, typing one fills the other with the rest */
const pbNum=v=>{ const n=parseFloat(String(v==null?"":v).replace(/,/g,"")); return isNaN(n)?0:n; };
function paidByDraw(){
  const PB=$("fPaidBy"); if(!PB) return; const on=form.payer==="multi"; PB.hidden=!on; if(!on){ PB.innerHTML=""; PB.dataset.ids=""; return; }
  const ids=active().map(p=>p.id); if(!form.paidBy) form.paidBy={};
  if(PB.dataset.ids!==ids.join(",")){ PB.innerHTML=""; PB.dataset.ids=ids.join(",");
    for(const id of ids){ const l=document.createElement("label"); l.className="pb-row"; const s=document.createElement("span"); s.textContent=nm(id)+" "+g.paid(id);
      const i=document.createElement("input"); i.className="num"; i.inputMode="decimal"; i.id="pb-"+id; i.autocomplete="off"; i.placeholder="0"; i.setAttribute("aria-label",nm(id)+" "+g.paid(id));
      liveGroup(i); i.addEventListener("input",()=>{ form.paidBy[id]=pbNum(i.value); form.pbLast=id; paidByRest(id); paidByNote(); });
      l.append(s,i); PB.appendChild(l); }
    const n=document.createElement("div"); n.className="pb-note"; n.id="fPbNote"; n.setAttribute("aria-live","polite"); PB.appendChild(n); }
  for(const id of ids){ const i=$("pb-"+id); if(i&&document.activeElement!==i) i.value=form.paidBy[id]?group(String(form.paidBy[id])):""; }
  paidByNote();
}
function paidByRest(id){ const ids=active().map(p=>p.id); if(ids.length!==2) return; const o=ids.find(x=>x!==id), tot=pbNum($("fAmt").value), v=+form.paidBy[id]||0;
  if(!(tot>0)||v>tot) return; form.paidBy[o]=Math.round((tot-v)*100)/100; const i=$("pb-"+o); if(i) i.value=form.paidBy[o]?group(String(form.paidBy[o])):"0"; }
function paidByNote(){ const n=$("fPbNote"); if(!n) return; const c=cur.fCur||S.localCur, tot=pbNum($("fAmt").value), sum=Object.values(form.paidBy||{}).reduce((a,v)=>a+(+v||0),0), d=Math.round((tot-sum)*100)/100;
  n.classList.toggle("bad",!!tot&&Math.abs(d)>0.01);
  n.textContent= !(tot>0) ? TX("קודם מקלידים את הסכום הכולל למעלה") : Math.abs(d)<=0.01 ? TX("✓ ביחד ")+fmt(tot,c)+TX(" · החלוקה ביניכם נשארת כמו שבחרתם למטה") : d>0 ? TX("חסרים ")+fmt(d,c)+TX(" כדי להגיע ל-")+fmt(tot,c) : TX("יותר מדי ב-")+fmt(-d,c); }
function renderForm(){
  laterForm();
  const ids=active().map(p=>p.id);
  if(!form.payer||(form.payer!==EACH&&form.payer!=="multi"&&!person(form.payer))||(form.payer==="multi"&&ids.length<2)) form.payer=me||ids[0];
  if(!form.among) form.among=[...ids];
  form.among=form.among.filter(person);
  if(!cur.fCur) cur.fCur=S.localCur; setCurBtn("fCur",cur.fCur);
  const payers=active(); if(form.payer&&!payers.find(p=>p.id===form.payer)&&person(form.payer)) payers.push(person(form.payer));
  seg($("fPm"),[["cash",TX("💵 מזומן")],["card",TX("💳 כרטיס")]],v=>v===(form.pm||"cash"),v=>{form.pm=v;renderForm();});
  seg($("fPayer"),[...payers.map(p=>[p.id,p.name+" "+g.paid(p.id)]),...(ids.length>1?[[EACH,TX("👫 כל אחד על עצמו")],["multi",TX("👥 כמה שילמו")]]:[])],v=>v===form.payer,v=>{ const was=form.payer; form.payer=v; if(v==="multi"&&was!=="multi") form.paidBy={}; renderForm(); if(v===EACH) toast(TX("👫 כל אחד שילם את החלק שלו: נספר כהוצאה משותפת, בלי חוב ביניכם")); if(v==="multi") setTimeout(()=>{ const i=document.querySelector("#fPaidBy input"); if(i) i.focus(); },60); });
  paidByDraw();
  seg($("fAmong"),active().map(p=>[p.id,p.name]),v=>form.among.includes(v),v=>{ form.among=form.among.includes(v)?form.among.filter(x=>x!==v):[...form.among,v]; renderForm(); });
  seg($("fMode"),[["equal",TX("בחלקים שווים")],["pct",TX("באחוזים")]],v=>v===form.mode,v=>{form.mode=v;renderForm();});
  const Pc=$("fPcts"); Pc.hidden=form.mode!=="pct"; Pc.innerHTML="";
  if(form.mode==="pct"){
    for(const id of form.among){
      if(form.pcts[id]==null) form.pcts[id]=Math.round(100/form.among.length);
      const l=document.createElement("label"); l.textContent=nm(id)+" (%)";
      const i=document.createElement("input"); i.className="num"; i.setAttribute("inputmode","numeric"); i.id="pct-"+id; i.value=form.pcts[id];
      i.oninput=()=>{ form.pcts[id]=i.value; }; l.appendChild(i); Pc.appendChild(l);
    }
  }
  $("fLoc").textContent=locName(form.loc||defLoc()); renderSpread("f",form); moreSum(); priceHint("f");
  seg($("fCat"),CATS,v=>v===form.cat,v=>{form.cat=v;form.catSet=true;renderForm(); if(v==="other") $("fCatLabel").focus();});
  $("fCatAuto").hidden=!(form.cat&&!form.catSet);
  $("fCatLabel").hidden=form.cat!=="other";
  convHint("fAmt",cur.fCur,"fConv");
}
function convHint(amtId,c,outId){
  const a=parseFloat(String($(amtId).value).replace(/,/g,""));
  $(outId).textContent= a>0&&c!=="ILS" ? "≈ "+fmt(conv(a,c,"ILS"),"ILS")+(S.localCur!==c&&S.localCur!=="ILS"?"  ·  ≈ "+fmt(conv(a,c,S.localCur),S.localCur):"") : "";
}
/* a share that is not zero never reads "0%" */
function pctTxt(v,t){ const p=t>0?v/t*100:0; return p>0&&p<0.5?"<1%":Math.round(p)+"%"; }
function catBars(el,panel,cats){
  const ent=Object.entries(cats).sort((x,y)=>y[1]-x[1]); const total=ent.reduce((s,[,v])=>s+v,0);
  $(panel).hidden=!ent.length; if(!ent.length) return;
  const max=ent[0][1]||1; $(el).innerHTML="";
  for(const [k,v] of ent){
    const r=document.createElement("div"); r.className="cat";
    r.innerHTML=`<span></span><div class="bar"><i style="width:${(v/max*100).toFixed(1)}%"></i></div><b class="num"></b>`;
    r.children[0].textContent=catName(k); r.children[2].textContent=fmt(v,showCur)+" · "+pctTxt(v,total);
    $(el).appendChild(r);
  }
}
/* the time an expense was logged, shown in the time zone of the place it was logged */
function hereTz(){ try{ return Intl.DateTimeFormat().resolvedOptions().timeZone||null; }catch(e){ return null; } }
function timeOf(it){
  if(!it.createdAt||it.source==="splitwise") return "";
  const o={hour:"2-digit",minute:"2-digit",hourCycle:"h23"};
  try{ return new Date(it.createdAt).toLocaleTimeString(LOC,it.tz?{...o,timeZone:it.tz}:o); }catch(e){ return new Date(it.createdAt).toLocaleTimeString(LOC,o); }
}
function withTime(it,txt){ const t=timeOf(it); return t? "🕒 "+t+" · "+txt : txt; }
/* meta lines under a row: each " · " part stays whole, so a line never starts or ends with a lone dot (the text itself is unchanged) */
function segMeta(m){ const s=m.textContent; if(m.dataset.seg===s&&m.firstElementChild) return; const parts=s.split(" · ").filter(p=>p.trim()); if(parts.length<2){ m.dataset.seg=s; m.classList.remove("segs"); return; }
  const inn=document.createElement("span"); inn.className="ms-in"; parts.forEach((p,i)=>{ const sp=document.createElement("span"); sp.className="ms"; if(i){ const d=document.createElement("i"); d.className="sd"; d.textContent=" · "; d.setAttribute("aria-hidden","true"); sp.appendChild(d); } sp.appendChild(document.createTextNode(p)); inn.appendChild(sp); });
  m.classList.add("segs"); m.replaceChildren(inn); m.dataset.seg=m.textContent; }
const SEG_SEL=".row .main>div.m";
try{ new MutationObserver(rs=>{ for(const r of rs){ const t=r.target; if(t.nodeType===1&&t.matches(SEG_SEL)){ segMeta(t); continue; } r.addedNodes.forEach(n=>{ if(n.nodeType!==1) return; if(n.matches(SEG_SEL)) segMeta(n); else if(n.firstElementChild) n.querySelectorAll(SEG_SEL).forEach(segMeta); }); } }).observe(document.body,{childList:true,subtree:true}); }catch(e){}
/* how it was paid, on every expense row; old entries without a mark count as cash, so they say so */
function pmText(it){ if(!it||it.kind==="transfer"||it._fee) return ""; if(it.pm==="bank") return TX("🏦 מהבנק"); if(it.pm==="deposit") return TX("🔒 מהפיקדון"); return it.pm==="card" ? TX("💳 כרטיס")+(feeRate(it)?TX(" · עמלה\u00a0")+feePct():"") : TX("💵 מזומן"); }
/* the search: every word must match something about the expense — what, who, category, how paid, amount,
   date (29.10, 29/10, October, a weekday), country (or "הכנות" / "לפני הטיול"), town, currency.
   A word like >500 or <100 compares the amount (in the currency shown); 200-500 is a range. */
let matchPC=null, matchPCat=0;
function matchCtx(){ const now=Date.now(); if(!matchPC||now-matchPCat>800){ matchPC=placeCtx(); matchPCat=now; } return matchPC; }
function matches(it,q){
  if(!q) return true;
  const PC=matchCtx(), loc=PC.effLoc(it), [y,m,d]=(it.date||"--").split("-");
  const place= loc==="prep" ? TX("לפני הטיול הכנות הכנה") : loc==="?" ? TX("לא ידוע") : (CTRY[loc]||locName(loc));
  const town= it.town || (()=>{ const k=PC.stayOf(it); return k>=0&&PC.stays[k] ? PC.stays[k].n : ""; })();
  const dates= it.date ? [+d+"."+(+m),+d+"/"+(+m),+d+"."+(+m)+"."+y.slice(2),it.date,monthName(y+"-"+m,true)].join(" ") : "";
  const hay=norm([it.desc,pmText(it),it.pm==="card"?TX("כרטיס אשראי"):it.pm==="cash"?TX("מזומן"):"",catName(catKey(it)),it.catLabel||"",payName(it),it.payer===EACH?active().map(p=>p.name).join(" "):"",it.to?nm(it.to):"",it.kind==="transfer"?TX("העברה"):"",it.via==="bit"?TX("ביט"):it.via==="widget"?TX("ווידג'ט"):"",it.cur,CUR[it.cur]?.name,String(it.amount),dayLabel(it.date),dates,place,town].join(" "));
  const val=spend(it);
  return q.split(" ").filter(Boolean).every(w=>{
    let r=w.match(/^([<>])=?(\d+(?:\.\d+)?)$/); if(r) return r[1]===">" ? val>=+r[2] : val<=+r[2];
    r=w.match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/); if(r) return val>=+r[1]&&val<=+r[2];
    /* spelling varies (צאנג / צ׳יאנג, תאילנד / טאילנד): also try without י and ו */
    return hay.includes(w) || hay.replace(/[יו]/g,"").includes(w.replace(/[יו]/g,"")); });
}
const CTRY={THB:"🇹🇭 תאילנד",VND:"🇻🇳 וייטנאם",LAK:"🇱🇦 לאוס",KHR:"🇰🇭 קמבודיה",MMK:"🇲🇲 מיאנמר",MYR:"🇲🇾 מלזיה",SGD:"🇸🇬 סינגפור",IDR:"🇮🇩 אינדונזיה",PHP:"🇵🇭 פיליפינים",BND:"🇧🇳 ברוניי",JPY:"🇯🇵 יפן",KRW:"🇰🇷 קוריאה",CNY:"🇨🇳 סין",HKD:"🇭🇰 הונג קונג",MOP:"🇲🇴 מקאו",TWD:"🇹🇼 טייוואן",MNT:"🇲🇳 מונגוליה",INR:"🇮🇳 הודו",NPR:"🇳🇵 נפאל",LKR:"🇱🇰 סרי לנקה",BTN:"🇧🇹 בהוטן",MVR:"🇲🇻 מלדיביים",BDT:"🇧🇩 בנגלדש",PKR:"🇵🇰 פקיסטן",KZT:"🇰🇿 קזחסטן",UZS:"🇺🇿 אוזבקיסטן",KGS:"🇰🇬 קירגיזסטן",AED:"🇦🇪 אמירויות",ILS:"🇮🇱 ישראל",USD:"🇺🇸 ארה״ב",EUR:"🇪🇺 אירופה",GBP:"🇬🇧 בריטניה",CHF:"🇨🇭 שווייץ",AUD:"🇦🇺 אוסטרליה",NZD:"🇳🇿 ניו זילנד",CAD:"🇨🇦 קנדה",TRY:"🇹🇷 טורקיה",GEL:"🇬🇪 גאורגיה",AMD:"🇦🇲 ארמניה",AZN:"🇦🇿 אזרבייג׳ן",JOD:"🇯🇴 ירדן",EGP:"🇪🇬 מצרים",QAR:"🇶🇦 קטאר",OMR:"🇴🇲 עומאן",MAD:"🇲🇦 מרוקו",ZAR:"🇿🇦 דרום אפריקה",KES:"🇰🇪 קניה",TZS:"🇹🇿 טנזניה",FJD:"🇫🇯 פיג׳י",MXN:"🇲🇽 מקסיקו",BRL:"🇧🇷 ברזיל",ARS:"🇦🇷 ארגנטינה",CLP:"🇨🇱 צ׳ילה",PEN:"🇵🇪 פרו",COP:"🇨🇴 קולומביה",CZK:"🇨🇿 צ׳כיה",HUF:"🇭🇺 הונגריה",PLN:"🇵🇱 פולין",RON:"🇷🇴 רומניה",BGN:"🇧🇬 בולגריה",RSD:"🇷🇸 סרביה",SEK:"🇸🇪 שוודיה",NOK:"🇳🇴 נורווגיה",DKK:"🇩🇰 דנמרק",ISK:"🇮🇸 איסלנד"};
/* where an expense happened: saved with new expenses; older ones are inferred from their currency */
function locOf(it){
  if(it.loc) return it.loc;
  if(it.source==="splitwise") return "THB";
  if(["USD","EUR","GBP","ILS"].includes(it.cur)) return "?";
  return it.cur||"?";
}
function locName(k){ return k==="?" ? TX("🌐 לא ידוע") : k==="prep" ? TX("🧳 לפני הטיול והכנות") : (CTRY[k]||CUR[k]?.name||k); }
function catKey(it){ const l=(it.catLabel||"").trim(); return (it.cat||"other")==="other"&&l ? "other:"+l : (it.cat||"other"); }
function catName(k){ return k.startsWith("other:") ? "✨ "+k.slice(6) : (CATNAME[k]||OLD_CATS[k]||TX("✨ אחר")); }
function monthOf(it){ return (it.date||"").slice(0,7); }
function thisMonth(){ return todayStr().slice(0,7); }
function monthName(ym,long){ const [y,m]=ym.split("-").map(Number); return new Date(y,m-1,1).toLocaleDateString(LOC,long?{month:"long",year:"numeric"}:{month:"short"}); }
/* totals shown beside each day heading */
function sharedDay(d){ const v=spreadAll(S.items.filter(it=>it.kind!=="transfer")).filter(it=>it.date===d).reduce((s,it)=>s+spend(it),0); return v>0?TX("סה״כ ")+fmt(v,showCur):""; }
function mineDay(d){
  const alone=spreadAll(PT()).filter(it=>it.date===d).reduce((s,it)=>s+spend(it),0);
  const tog=spreadAll(myShareItems()).filter(it=>it.date===d).reduce((s,it)=>s+spend(it),0);
  return TX("לבד ")+fmt(alone,showCur)+TX(" · ביחד ")+fmt(tog,showCur)+TX(" · משולב ")+fmt(alone+tog,showCur);
}
function dayHead(h,d,extra){ h.className="dayhead"; const a=document.createElement("span"); a.textContent=dayLabel(d); h.appendChild(a); if(extra){ const b=document.createElement("span"); b.className="daysum num"; b.textContent=extra; h.appendChild(b); } }
function nExp(n){ return n===1?TX("הוצאה אחת"):n+TX(" הוצאות"); }
function dayLabel(s){
  if(!s) return TX("ללא תאריך"); if(s===todayStr()) return TX("היום");
  const [y,m,d]=s.split("-").map(Number); return new Date(y,m-1,d).toLocaleDateString(LOC,{weekday:"long",day:"numeric",month:"long"});
}
function splitText(it){
  if(it.pcts) return Object.entries(it.pcts).map(([k,v])=>nm(k)+" "+v+"%").join(" · ");
  const among=(it.among&&it.among.length)?it.among:S.people.map(p=>p.id);
  if(among.length===1) return TX("רק של ")+nm(among[0]);
  if(among.length===2) return TX("חצי-חצי, ")+among.map(nm).join(TX(" ו"));
  return TX("שווה בין ")+among.map(nm).join(", ");
}
/* rows that appear after the first load slide in */
const SEEN=new Set(); let seenReady=false;
function isNew(id){ if(!seenReady) { SEEN.add(id); return false; } if(SEEN.has(id)) return false; SEEN.add(id); return true; }
function delBtn(onConfirm){
  const d=document.createElement("button"); d.className="link danger"; d.type="button"; d.textContent=TX("מחיקה");
  d.onclick=()=>{ if(d.dataset.sure){ onConfirm(); } else { d.dataset.sure="1"; d.textContent=TX("בטוח?"); setTimeout(()=>{ if(d.isConnected){ delete d.dataset.sure; d.textContent=d.dataset.label||TX("מחיקה"); } },3000); } };
  return d;
}
/* lists keep their place: rows that stay slide to their new spot, new rows drop in, all on springs */
function flipKeys(box){ const m=new Map(); if(!box) return m;
  box.querySelectorAll(".row[data-id]").forEach(r=>m.set("r:"+r.dataset.id,r.closest(".swipe")||r));
  box.querySelectorAll(".day > h3").forEach(h=>m.set("h:"+h.textContent.slice(0,24),h)); return m; }
function flipList(box,render){
  const live= M&&!calm()&&box&&box.offsetParent!==null&&seenReady;
  const vis=r=>r.bottom>-80&&r.top<innerHeight+80;
  const before=new Map(); if(live) for(const [k,el] of flipKeys(box)){ const r=el.getBoundingClientRect(); if(vis(r)) before.set(k,r); }
  const out=render(); if(!live) return out;
  const fresh=[];
  for(const [k,el] of flipKeys(box)){ const b=el.getBoundingClientRect(); if(!vis(b)) continue; const a=before.get(k);
    if(a){ const dx=a.left-b.left, dy=a.top-b.top; if(Math.abs(dx)>.5||Math.abs(dy)>.5) M.animate(el,[{transform:`translate(${dx}px,${dy}px)`},{transform:"none"}],{spring:"smooth"}); }
    else if(k.startsWith("r:")&&before.size) fresh.push(el); }
  if(fresh.length&&fresh.length<8&&!window.__deck) M.enter(fresh,{spring:"bouncy",stagger:45});
  return out; }
const LIST_STEP=40, listLim={shared:LIST_STEP,mine:LIST_STEP};
/* folded days: which past days were opened by hand (per list), kept while the app is open */
/* folded list: months → days → expenses. What you opened or closed by hand is kept while the app is open. */
const FOLD={shared:new Map(),mine:new Map()};
/* something new in a day that was closed by hand: open it again, so the new row is seen */
function unfold(date){ for(const k in FOLD) for(const key of ["d"+date,"m"+String(date||"").slice(0,7)]) if(FOLD[k].get(key)===false) FOLD[k].delete(key); }
function groupDays(list){ const m=new Map(); for(const it of list){ const a=m.get(it.date)||[]; a.push(it); m.set(it.date,a); } return m; }
/* the day open by default: today, or on a day with nothing yet the latest day (so the screen is not empty) */
function autoDay(list){ const t=todayStr(); return list.some(it=>it.date===t)||!list.length ? t : list[0].date; }
function isOpen(k,key,def){ const v=FOLD[k].get(key); return v===undefined?def:v; }
function foldState(list,k){ const a=autoDay(list), tm=todayStr().slice(0,7);
  return { day:d=>d===todayStr()&&!window.DEEP||isOpen(k,"d"+d,d===a), month:m=>isOpen(k,"m"+m,m===tm||m===a.slice(0,7)) }; }
/* one line for a whole past month: name, how many days and expenses, the total; tap to see its days */
/* the new look: today and the two days before it stand on their own; the rest of this month folds into a line a week.
   Gives, for a date, its week (a key and every row in it), or null for a day that stands alone */
function weekFolds(list){ const m=new Map(); if(!window.DEEP) return m; const td=todayStr(), tm=td.slice(0,7);
  const days=[...new Set(list.map(x=>x.date||""))].filter(d=>d.slice(0,7)===tm&&d<td).slice(2), wk=new Map();
  for(const d of days){ const s=dayAdd(d,-new Date(d+"T12:00").getDay()); (wk.get(s)||wk.set(s,[]).get(s)).push(d); }
  for(const [s,ds] of wk) if(ds.length>1){ const o={key:"w"+s,items:list.filter(x=>ds.includes(x.date)),from:ds[ds.length-1],to:ds[0]}; ds.forEach(d=>m.set(d,o)); } return m; }
function weekName(w){ const f=(d,o)=>new Date(d+"T12:00").toLocaleDateString(LOC,o), a=+w.from.slice(8), b=+w.to.slice(8); return EN ? f(w.from,{month:"long"})+" "+a+"–"+b : a+"–"+b+" "+f(w.to,{day:"numeric",month:"long"}).replace(/^\d+\s*/,""); }
function monthFold(L,ym,items,open,k,redraw,sum,wk){
  const b=document.createElement("button"); b.type="button"; b.className="monthfold"+(open?" on":""); b.setAttribute("aria-expanded",String(open));
  const n=items.filter(it=>it.kind!=="transfer"&&!it._vpart&&!it._fee).length, days=new Set(items.map(it=>it.date)).size;
  const tx=document.createElement("span"); tx.className="df-tx"; const t=document.createElement("b"); t.textContent= wk ? weekName(wk) : "🗓️ "+monthName(ym,true); if(wk) b.classList.add("wk");
  const sub=document.createElement("small"); sub.textContent=(days===1?TX("יום אחד"):days+TX(" ימים"))+" · "+(n===1?TX("הוצאה אחת"):n+TX(" הוצאות")); tx.append(t,sub);
  const c=document.createElement("span"); c.className="df-go num"; c.textContent=sum>0?fmt(sum,showCur):"";
  const ch=document.createElement("i"); ch.className="df-ch"; ch.setAttribute("aria-hidden","true"); ch.textContent="▾";
  b.dataset.ym= wk ? wk.key : ym;
  b.append(tx,c,ch); b.onclick=()=>{ buzz(5); FOLD[k].set(wk?wk.key:"m"+ym,!open); window.__deck=!open; redraw(); if(!open&&window.Cinema) Cinema.opened(k==="shared"?"ledger":"pLedger","m",wk?wk.key:ym); }; L.appendChild(b);
}
function dayFold(box,h,date,items,open,k,redraw){
  box.classList.add("fold"); box.classList.toggle("shut",!open);
  if(date===todayStr()&&!window.DEEP) return;
  /* one compact line replaces the day title: date and what was in it on the right, the day's total and ▾ on the left */
  const sum=document.createElement("button"); sum.type="button"; sum.className="dayfold"; sum.setAttribute("aria-expanded",String(open));
  const n=(items||[]).filter(it=>it.kind!=="transfer"&&!it._vpart&&!it._fee).length, fee=(items||[]).some(it=>it._fee), tr=(items||[]).filter(it=>it.kind==="transfer").length;
  const tx=document.createElement("span"); tx.className="df-tx";
  const d=document.createElement("b"); d.textContent=h.firstChild?h.firstChild.textContent:date;
  const sub=document.createElement("small"); sub.textContent=[...new Set((items||[]).map(catEmoji))].slice(0,5).join(" ")+"  "+(!n&&(fee||tr)?"":n===1?TX("הוצאה אחת"):n+TX(" הוצאות"))+(fee?(n?" · ":"")+TX("עמלות"):"")+(tr?" · "+(tr===1?TX("העברה"):tr+TX(" העברות")):"");
  if(window.DEEP&&DEEP.mini) sub.prepend(DEEP.mini(items||[]));
  tx.append(d,sub);
  const c=document.createElement("span"); c.className="df-go num"; c.textContent=((h.querySelector(".daysum")||{}).textContent||"").replace(/^סה״כ /,"");
  const ch=document.createElement("i"); ch.className="df-ch"; ch.setAttribute("aria-hidden","true"); ch.textContent="▾";
  sum.append(tx,c,ch); h.hidden=true;
  box.dataset.date=date;
  sum.onclick=()=>{ buzz(5); FOLD[k].set("d"+date,!open); window.__deck=!open; redraw(); if(!open&&window.Cinema) Cinema.opened(k==="shared"?"ledger":"pLedger","d",date); };
  h.after(sum);
}
function moreBtn(L,left,fn){ if(left<=0) return; const b=document.createElement("button"); b.type="button"; b.className="btn block more-rows"; b.textContent=TX("עוד ")+Math.min(left,LIST_STEP)+TX(" הוצאות · נשארו ")+left; b.onclick=()=>{ buzz(5); fn(); }; L.appendChild(b); }
function renderLedger(){ return flipList($("ledger"),renderLedger_); }
/* registered on the home-screen widget: its names come from a ready-made list, so the mark explains a name that says little and leads to changing it */
function widgetMark(it){ const b=document.createElement("button"); b.type="button"; b.className="note-badge wdg"; b.textContent=TX("📲 ווידג'ט"); b.setAttribute("aria-label",TX("נרשם מהווידג'ט"));
  b.onclick=e=>{ e.stopPropagation(); buzz(5); toast(TX("📲 נרשם מהווידג'ט. השם נבחר מרשימה מוכנה, אז הוא כללי"),canWrite?TX("שינוי השם"):null,canWrite?()=>startEdit(it):null,7000); }; return b; }
function renderLedger_(){
  seg($("filter"),[["all",TX("הכול")],...active().map(p=>[p.id,p.name]),["transfers",TX("💸 העברות")]],v=>v===filter,v=>{filter=v;listLim.shared=LIST_STEP;renderLedger();});
  const L=$("ledger"); L.innerHTML="";
  const q=norm($("lSearch").value);
  const base=S.items.filter(it=>(filter==="all"||(filter==="transfers"?it.kind==="transfer":paidShare(it,filter)>0))&&matches(it,q));
  const list=base.concat(ledgerParts(base)).sort((x,y)=>(y.date||"").localeCompare(x.date||"")||(y.createdAt||0)-(x.createdAt||0));
  if(!loaded){ for(let i=0;i<3;i++){ const s=document.createElement("div"); s.className="row skelrow"; s.innerHTML='<span class="skel dotsk"></span><span><span class="skel" style="width:60%"></span><br><span class="skel" style="width:40%;height:.7em"></span></span><span class="skel" style="width:3.5em"></span>'; L.appendChild(s); } return; }
  if(!list.length){ const e=document.createElement("div");
    if(loaded&&!q&&!S.items.length){ richEmpty(e,"🧳",TX("עוד אין הוצאות בטיול"),TX("הקפה הראשון, המונית מהשדה, הכול מתחיל כאן."),TX("➕ הוצאה ראשונה"),openAdd); }
    else { e.className="empty"; e.textContent=!loaded?"":q?TX("לא נמצאה הוצאה שמתאימה לחיפוש"):TX("אין הוצאות בסינון הזה"); }
    L.appendChild(e); return; }
  let curDay=null, box=null, skip=false, curMon=null, skipMon=false, curW=null;
  /* today in full; earlier days fold into one line each, past months into one line each (tap to open). Searching or filtering opens everything. */
  const fold=!q&&filter==="all", wks=fold?weekFolds(list):new Map(), st=foldState(list,"shared"), byDay=fold?groupDays(list):null, tm=todayStr().slice(0,7);
  /* a long trip has hundreds of rows: draw the newest ones, more on request */
  const shown=fold?list:list.slice(0,listLim.shared);
  for(const it of shown){
    const ym=(it.date||"").slice(0,7);
    if(fold&&ym!==curMon){ curMon=ym; skipMon=false; if(ym!==tm){ const mi=list.filter(x=>(x.date||"").slice(0,7)===ym); skipMon=!st.month(ym);
        monthFold(L,ym,mi,!skipMon,"shared",renderLedger,mi.filter(x=>x.kind!=="transfer").reduce((a,x)=>a+dayVal(x),0)); } }
    if(skipMon) continue;
    { const w=wks.get(it.date); if(w){ if(w!==curW){ curW=w; monthFold(L,ym,w.items,isOpen("shared",w.key,false),"shared",renderLedger,w.items.filter(x=>x.kind!=="transfer").reduce((a,x)=>a+dayVal(x),0),w); } if(!isOpen("shared",w.key,false)) continue; } }
    if(it.date!==curDay){ curDay=it.date; box=document.createElement("div"); box.className="day"; const h=document.createElement("h3"); dayHead(h,it.date,sharedDay(it.date)); box.appendChild(h); L.appendChild(box);
      skip=fold&&!st.day(it.date); if(fold) dayFold(box,h,it.date,byDay.get(it.date),!skip,"shared",renderLedger); }
    if(skip) continue;
    if(it._vpart){ box.appendChild(partRow(it,S.items.find(x=>x.id===it._of),false)); continue; }
    const r=document.createElement("div"); r.className="row"+(it.kind==="transfer"?" transfer":"")+(FRESH.has(it.id)?" fresh":"")+(PENDING.has(it.id)?" pending":"")+(isNew(it.id)?" enter":""); r.dataset.id=it.id;
    const dot=catTile(it, it.kind==="transfer"||it.payer===EACH||isMulti(it)?null:it.payer);
    const main=document.createElement("div"); main.className="main";
    const t=document.createElement("div"); t.className="t"; const m=document.createElement("div"); m.className="m";
    if(it.kind==="transfer"){ t.textContent="💸 "+nm(it.payer)+" "+g.transferred(it.payer)+(EN?" to ":TX(" ל"))+nm(it.to); m.textContent=withTime(it,TX("סגירת חשבון")+(it.pm==="cash"?TX(" · 💵 מזומן"):it.via==="bit"?TX(" · 📱 ביט"):it.pm==="bank"?TX(" · 🏦 העברה לחשבון"):"")); }
    else{ t.textContent=(PENDING.has(it.id)?"⏳ ":"")+(it.desc||TX("הוצאה")); if(notesOf(it).length){ const nb=document.createElement("button"); nb.type="button"; nb.className="note-badge"+(noteUnseen(it)?" new":""); nb.textContent="💬 "+notesOf(it).length; nb.setAttribute("aria-label",notesOf(it).length+TX(" הערות")); nb.onclick=e=>{ e.stopPropagation(); showNotes(it); }; t.appendChild(nb); } if(it.via==="widget") t.appendChild(widgetMark(it)); m.textContent=withTime(it,spreadNote(it)+(it.payer===EACH?TX("👫 כל אחד שילם על עצמו"):isMulti(it)?"👥 "+payName(it):nm(it.payer)+" "+g.paid(it.payer))+" · "+pmText(it)+(feeRate(it)?TX("\u00a0מתחלקת"):"")+" · "+splitText(it)+" · "+catName(catKey(it)).replace(/^\S+\s/,"")); }
    main.append(t,m);
    const right=document.createElement("div"); right.className="r";
    const b=document.createElement("b"); b.className="num"; b.textContent=fmt(+it.amount,it.cur); right.appendChild(b);
    if(it.cur!=="ILS"){ const s=document.createElement("span"); s.className="m num"; s.textContent="≈ "+fmt(ils(it),"ILS"); right.appendChild(s); }
    if(me&&it.kind!=="transfer"){ const sh=sharesOf(it); const fa=(+it.amount)*(1+feeRate(it)); const d=fa*paidShare(it,me)-fa*(sh[me]||0); if(Math.abs(d)>0.0001){ const s=document.createElement("span"); s.className="mine num "+(d>0?"plus":"minus"); s.textContent=(d>0?TX("מגיע לך "):TX("עליך "))+fmt(Math.abs(d),it.cur); right.appendChild(s); } }
    if(canWrite){
      const acts=document.createElement("div"); acts.className="acts";
      if(it.kind!=="transfer"){ const e=document.createElement("button"); e.className="link"; e.type="button"; e.textContent=TX("עריכה"); e.onclick=()=>startEdit(it); acts.appendChild(e);
        if(it.hist&&it.hist.length){ const hb=document.createElement("button"); hb.className="link"; hb.type="button"; hb.textContent=TX("🕘 גרסאות"); hb.onclick=()=>showHistory(it,false); acts.appendChild(hb); }
        const nt=document.createElement("button"); nt.className="link"; nt.type="button"; nt.textContent=TX("💬 הערה"); nt.onclick=()=>showNotes(it); acts.appendChild(nt); }
      if(it.kind!=="transfer"){ const ag=document.createElement("button"); ag.className="link"; ag.type="button"; ag.textContent=TX("🔁 שוב"); ag.title=TX("להוסיף את אותה הוצאה להיום"); ag.onclick=()=>again(it,false); acts.prepend(ag); }
      const d=delBtn(()=>delItem(it,false)); if(it.kind==="transfer"){ d.textContent=TX("ביטול ההעברה"); d.dataset.label=TX("ביטול ההעברה"); }
      acts.appendChild(d);
      r.appendChild(acts);
    }
    r.append(dot,main,right); tapRow(r); box.appendChild(swipeWrap(r,it,false));
  }
  if(!fold) moreBtn(L,list.length-shown.length,()=>{ listLim.shared+=LIST_STEP; renderLedger(); });
}

/* ---- personal account: password-protected, works on any device ----
   A key is derived from the person's password (PBKDF2). Personal items are stored in the shared
   "expenses" collection, encrypted with that key; only the matching tag is decrypted. */
const enc=new TextEncoder(), dec=new TextDecoder();
const b64=buf=>btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const hex=buf=>Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,"0")).join("");
const unhex=h=>Uint8Array.from(h.match(/../g).map(x=>parseInt(x,16)));
async function sha(s){ return new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(s))); }
let RAW=[], acct=null, acctFor=null, pSeq=0;
async function deriveRaw(pid,pw){
  const base=await crypto.subtle.importKey("raw",enc.encode(pw),"PBKDF2",false,["deriveBits"]);
  const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:enc.encode("trip-split:"+pid),iterations:150000,hash:"SHA-256"},base,256);
  return hex(bits);
}
async function ctxFromRaw(rawHex){
  const key=await crypto.subtle.importKey("raw",unhex(rawHex),{name:"AES-GCM"},false,["encrypt","decrypt"]);
  return {key,tag:hex(await sha("tag:"+rawHex)).slice(0,32),vk:hex(await sha("vk:"+rawHex)).slice(0,32)};
}
async function legacyCtx(k){ /* device keys from the previous version */
  const key=await crypto.subtle.importKey("raw",await sha("key:"+k),{name:"AES-GCM"},false,["encrypt","decrypt"]);
  return {key,tag:hex(await sha("tag:"+k)).slice(0,32)};
}
async function loadAcct(){
  if(!me){ acct=null; acctFor=null; return null; }
  if(acct&&acctFor===me) return acct;
  const raw=load("trip-ak-"+me); const p=person(me);
  if(!raw||!p||!p.vk){ acct=null; acctFor=null; return null; }
  const c=await ctxFromRaw(raw);
  if(c.vk!==p.vk){ store("trip-ak-"+me,""); acct=null; acctFor=null; return null; }   /* password changed elsewhere */
  acct=c; acctFor=me; return acct;
}
async function decryptMine(c){
  const out=[];
  for(const r of RAW){ if(r.tag!==c.tag) continue;
    try{ const plainBuf=await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(r.iv)},c.key,unb64(r.data)); out.push({...JSON.parse(dec.decode(plainBuf)),id:r.id}); }catch(e){} }
  return out;
}
async function encFor(c,obj){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=await crypto.subtle.encrypt({name:"AES-GCM",iv},c.key,enc.encode(JSON.stringify(obj)));
  return {kind:"private",amount:1,tag:c.tag,iv:b64(iv),data:b64(data)};
}
/* a new category takes the entries from before it existed, by their name: water, then the gym.
   Not one whose category someone already changed by hand (its history shows it), and nothing entered after the category came. */
const WATER_FROM=new Set(["food","party","shop","other"]), WATER_AT=1796446616000;
const MOVES=[{cat:"water",from:WATER_FROM,at:WATER_AT,done:n=>TX("💧 ")+n+TX(" הוצאות על מים עברו לקטגוריה החדשה \"מים\"")},
  {cat:"gym",from:new Set(["fun","stay","shop","food","other"]),at:GYM_AT,label:true,done:n=>"🏋️ "+(n===1?TX("הוצאה אחת עברה לקטגוריה \"אימונים/חדר כושר\""):n+TX(" הוצאות עברו לקטגוריה \"אימונים/חדר כושר\""))}];
function moveOf(it){ if(!it||it.deleted||it._fee||(it.kind&&it.kind!=="expense")) return null;
  if(Array.isArray(it.hist)&&it.hist.some(h=>h&&h.old&&"cat" in h.old)) return null;
  const cat=it.cat||"other", own=cat==="other"?(it.catLabel||"").trim():"";
  for(const m of MOVES){ if((+it.createdAt||0)>m.at||!m.from.has(cat)) continue;
    /* a name of its own under "other": moves only when that name says the same (other · gym) */
    if(own){ if(m.label&&guessCat(own,[])===m.cat) return m; continue; }
    if(guessCat(it.desc,[])===m.cat) return m; }
  return null; }
const movedData=(x,m)=>({cat:m.cat,catLabel:"",hist:histPush(x.hist,{cat:x.cat||"other",catLabel:x.catLabel||""})});
function movedToast(list){ MOVES.forEach((m,i)=>{ const n=list.filter(x=>x.m===m).length; if(n) setTimeout(()=>toast(m.done(n)),2500+i*3500); }); }
let moveDone=false, movePDone=false;
function moveOnce(){
  if(moveDone||!canWrite||navigator.onLine===false) return; moveDone=true;
  const list=ALL.filter(x=>x.kind==="expense").map(x=>({x,m:moveOf(x)})).filter(o=>o.m); if(!list.length) return;
  const batch=db.batch(); for(const {x,m} of list) batch.update(EXP().doc(x.id),movedData(x,m));
  batch.commit().then(()=>movedToast(list)).catch(e=>{ console.error(e); moveDone=false; });
}
async function moveMine(c,mine){
  if(movePDone||!canWrite||navigator.onLine===false) return; movePDone=true;
  const list=mine.filter(x=>!x.type).map(x=>({x,m:moveOf(x)})).filter(o=>o.m); if(!list.length) return;
  try{ for(const {x,m} of list){ const {id,...rest}=x; await EXP().doc(id).set(await encFor(c,{...rest,...movedData(x,m)})); } movedToast(list); }
  catch(e){ console.error(e); movePDone=false; }
}
async function refreshPersonal(){
  const seq=++pSeq;
  if(!me||!window.crypto||!crypto.subtle){ P=[]; pLoaded=true; return; }
  try{
    const c=await loadAcct();
    const out= c? await decryptMine(c) : [];
    if(seq!==pSeq) return;
    const mine=out.filter(x=>tripOf(x)===curTrip);
    if(c) setTimeout(()=>moveMine(c,out.filter(x=>!x.deleted)),3000);
    tagMoveSoon();
    CASH=mine.filter(x=>x.type==="cash"); countNudge();
    const fees=CASH.filter(x=>(x.sub==="withdraw"||x.sub==="exchange")&&+x.fee>0).map(x=>{ const st=tripStart(), early= x.sub==="exchange"&&st&&(x.date||"")<st;   /* rate loss on money changed before the flight counts as trip spending */
      return {id:"fee-"+x.id,_wid:x.id,_fee:true,desc:x.sub==="exchange"?TX("הפרשי שער בצ׳יינג׳"):TX("עמלת משיכה"),amount:+x.fee,cur:x.feeCur||x.cur,cat:"other",catLabel:x.sub==="exchange"?"הפרשי שער":TX("עמלות משיכה"),pm:"fee",date:early?st:x.date,createdAt:x.createdAt,tz:x.tz,loc:early?(S.dest||x.loc):x.loc}; });
    for(const x of CASH){ const v=cardFee(x); if(v>0) fees.push({id:"cfee-"+x.id,_wid:x.id,_fee:true,desc:TX("עמלת כרטיס ")+feePct()+TX(" על משיכה"),amount:v,cur:x.cur,cat:"other",catLabel:TX("עמלות משיכה"),pm:"fee",date:x.date,createdAt:(x.createdAt||0)+1,tz:x.tz,loc:x.loc}); }
    /* the part of a deposit that did not come back: my own expense (it already left the wallet / bank with the deposit) */
    for(const {x,rs} of depState()) for(const r of rs) if(+r.kept>0&&!r.keptShared) fees.push({id:"dkeep-"+r.id,_wid:r.id,_fee:true,_dep:true,desc:TX("פיקדון שלא חזר")+(x.note?" · "+x.note:""),amount:+r.kept,cur:x.cur,cat:"other",catLabel:TX("פיקדון שלא חזר"),pm:"fee",date:r.date,createdAt:r.createdAt,tz:r.tz,loc:r.loc});
    INCOME=mine.filter(x=>x.type==="budget-in");
    BUDGET=mine.filter(x=>x.type==="budget").sort((a,b)=>(b.createdAt||0)-(a.createdAt||0))[0]||null;
    STOPS=mine.filter(x=>x.type==="stop");
    setTimeout(moveOldStops,1500);
    P=[...mine.filter(x=>x.type!=="cash"&&x.type!=="budget"&&x.type!=="budget-in"&&x.type!=="stop"),...fees]; pLoaded=true; syncCardFees(); if(!$("acctSheet").hidden) fillAcct(); if(view==="personal") renderAll();
  }catch(e){ console.error(e); pLoaded=true; }
}
/* too easy to guess offline: only digits, or built from the person's name or username */
function weakPw(pw){ const p=pw.toLowerCase(), q=person(me)||{};
  if(/^\d+$/.test(p)||/^(.)\1+$/.test(p)) return true;
  const ids=[q.name,q.u,(q.u||"").split(/[._]/)[0],me].filter(Boolean).map(x=>String(x).toLowerCase()).filter(x=>x.length>=2);
  return ids.some(x=>p.includes(x)); }
async function setPassword(pw){
  /* create or replace the account password; moves existing personal items to the new key */
  const raw=await deriveRaw(me,pw); const nc=await ctxFromRaw(raw);
  const moving=[];
  const old=await loadAcct(); if(old) moving.push(...(await decryptMine(old)));
  const legacy=load("trip-pk-"+me); if(legacy){ moving.push(...(await decryptMine(await legacyCtx(legacy)))); }
  const batch=db.batch();
  for(const it of moving){ const {id,...rest}=it; batch.set(EXP().doc(id),await encFor(nc,rest)); }
  await batch.commit();
  await db.runTransaction(async tx=>{ const s=await tx.get(metaRef()); const people=((s.data()?.people)||[]).map(p=>p.id===me?{...p,vk:nc.vk}:p); tx.update(metaRef(),{people}); });
  const p=person(me); if(p) p.vk=nc.vk;
  store("trip-ak-"+me,raw); store("trip-pk-"+me,""); acct=nc; acctFor=me;
}
async function unlock(pw){
  const raw=await deriveRaw(me,pw); const c=await ctxFromRaw(raw);
  if(c.vk!==person(me)?.vk) return false;
  store("trip-ak-"+me,raw); acct=c; acctFor=me; return true;
}
function renderLock(){
  const p=person(me); const has=!!p?.vk;
  $("lockTitle").textContent= has? TX("שלום ")+nm(me)+" 🔐" : TX("בוא/י ניצור לך חשבון אישי");
  $("lockText").textContent= has? TX("מכניסים את הסיסמה של החשבון האישי. צריך לעשות את זה פעם אחת בכל מכשיר.") :
    TX("בוחרים סיסמה (לפחות 8 תווים, שלא דומה לשם). איתה ההוצאות האישיות שלך יופיעו בכל טלפון ובכל דפדפן, ואף אחד אחר לא יוכל לקרוא אותן. חשוב לזכור אותה: אי אפשר לשחזר סיסמה שנשכחה.");
  $("lockPw2Wrap").hidden=has; $("lockBtn").textContent= has? TX("כניסה") : TX("יצירת חשבון");
  $("lockPw").setAttribute("autocomplete",has?"current-password":"new-password");
}
$("lockBtn").onclick=async()=>{
  showErr("lockErr"); const pw=$("lockPw").value; const p=person(me);
  if(pw.length<4) return showErr("lockErr",TX("הסיסמה צריכה להיות לפחות 4 תווים"));
  if(!person(me)?.vk&&pw.length<8) return showErr("lockErr",TX("סיסמה חדשה צריכה להיות לפחות 8 תווים"));
  if(!person(me)?.vk&&weakPw(pw)) return showErr("lockErr",TX("הסיסמה קלה לניחוש. בחרו משהו שלא דומה לשם ולא רק מספרים"));
  $("lockBtn").disabled=true; $("lockBtn").textContent=TX("רגע…");
  try{
    if(p?.vk){ const ok=await unlock(pw); if(!ok){ showErr("lockErr",TX("הסיסמה לא נכונה. נסו שוב.")); return; } }
    else { if(pw!==$("lockPw2").value) return showErr("lockErr",TX("שתי הסיסמאות לא זהות")); await setPassword(pw); }
    $("lockPw").value=""; $("lockPw2").value=""; await refreshPersonal(); renderAll();
    if(QUICK==="me"&&view==="personal"&&!window.__qOpened){ window.__qOpened=true; setTimeout(openAdd,250); }
  }catch(e){ console.error(e); showErr("lockErr",TX("משהו השתבש. בדקו את החיבור ונסו שוב.")); }
  finally{ $("lockBtn").disabled=false; renderLock(); }
};
$("lockPw").addEventListener("keydown",e=>{ if(e.key==="Enter"){ if(!$("lockPw2Wrap").hidden) $("lockPw2").focus(); else $("lockBtn").click(); } });
$("lockPw2").addEventListener("keydown",e=>{ if(e.key==="Enter") $("lockBtn").click(); });

/* ---- render: personal ---- */
function myShareItems(){
  const out=[];
  for(const it of S.items){ if(it.kind==="transfer") continue; const sh=sharesOf(it)[me]||0; if(sh>0) out.push({...it,amount:(+it.amount||0)*sh}); }
  return out;
}
function renderPForm(){
  if(!cur.pCur) cur.pCur=S.localCur; setCurBtn("pCur",cur.pCur);
  $("pLoc").textContent=locName(pform.loc||defLoc()); renderSpread("p",pform); moreSum(); priceHint("p");
  seg($("pPm"),[["cash",TX("💵 מזומן")],["card",TX("💳 כרטיס")],["bank",TX("🏦 מהבנק")]],v=>v===(pform.pm||"cash"),v=>{pform.pm=v;renderPForm();});
  /* of the trip, or not (a subscription or a bill at home): comes out of the bank, stays out of the trip */
  seg($("pOff"),[["trip",TX("✈️ של הטיול")],["home",TX("🏠 לא קשור לטיול")]],v=>v===(pform.offTrip?"home":"trip"),v=>{ pform.offTrip=v==="home"; if(pform.offTrip&&(pform.pm||"cash")==="cash") pform.pm="card"; if(!pform.offTrip) pform.recur=null; renderPForm(); });
  { const R=$("pRecur"); R.hidden=!pform.offTrip; seg(R,[["once",TX("פעם אחת")],["month",TX("🔁 כל חודש")]],v=>v===(pform.recur==="month"?"month":"once"),v=>{ pform.recur=v==="month"?"month":null; renderPForm(); });
    const d=$("pDate").value||todayStr(); $("pOffInfo").textContent= !pform.offTrip ? "" : (pform.recur==="month" ? TX("🔁 ירד מהבנק ב-")+(+d.slice(8))+TX(" בכל חודש · ") : "")+TX("לא נספר בהוצאות הטיול, רק בעו״ש"); }
  seg($("pCat"),CATS,v=>v===pform.cat,v=>{pform.cat=v;pform.catSet=true;renderPForm(); if(v==="other") $("pCatLabel").focus();});
  $("pCatAuto").hidden=!(pform.cat&&!pform.catSet);
  $("pCatLabel").hidden=pform.cat!=="other";
  convHint("pAmt",cur.pCur,"pConv"); saveLabel();
}
function renderPersonal(){ renderPForm(); const out=flipList($("pLedger"),renderPersonal_); try{ if(view==="personal") renderJourney("mine"); }catch(e){} return out; }
function renderPersonal_(){
  if(view!=="personal"||!me) return;
  const locked=!(acct&&acctFor===me);
  $("lockCard").hidden=!locked; $("pBody").hidden=locked;
  if(locked){ renderLock(); return; }
  const shared=myShareItems();
  let own=0, share=0, today=0; const cats={}; const td=todayStr();
  const ym=thisMonth();
  for(const it of PT()){ const v=spend(it); own+=v; if(monthOf(it)===ym){ const k=catKey(it); cats[k]=(cats[k]||0)+v; } if(it.date===td) today+=v; }
  for(const it of shared){ const v=spend(it); share+=v; if(monthOf(it)===ym){ const k=catKey(it); cats[k]=(cats[k]||0)+v; } if(it.date===td) today+=v; }
  $("pCatTitle").textContent=TX("📊 לאן הלך הכסף שלך ב")+monthName(ym,true).split(" ")[0];
  $("pLbl").textContent=TX("ההוצאות של ")+nm(me)+TX(" בטיול · רק ")+(fem(me)?TX("את רואה"):TX("אתה רואה"))+TX(" את המסך הזה");
  $("pOnly").textContent= fem(me)?TX("רק את רואה"):TX("רק אתה רואה");
  money($("pAll"),own+share,showCur); money($("pOwn"),own,showCur); money($("pShare"),share,showCur); money($("pToday"),today,showCur);
  showinRow($("pShowin"));
  renderDaily(); renderCash(); renderMoney();
  catBars("pCats","pCatPanel",cats);
  const L=$("pLedger"); L.innerHTML="";
  const pq=norm($("pSearch").value);
  /* the 1% card fees: a row of their own on each day that had a card payment, and their total in one line on top */
  const pbase=P.filter(it=>matches(it,pq));
  const list=pbase.concat(ledgerParts(pbase.filter(x=>!x.offTrip))).sort((x,y)=>(y.date||"").localeCompare(x.date||"")||(y.createdAt||0)-(x.createdAt||0));
  if(!list.length){ const e=document.createElement("div");
    if(pLoaded&&!pq) richEmpty(e,"🔐",TX("עוד אין הוצאות אישיות"),TX("מזכרות, קפה, עיסוי. ")+(fem(me)?TX("רק את רואה אותן."):TX("רק אתה רואה אותן.")),TX("➕ הוצאה אישית"),openAdd);
    else { e.className="empty"; e.textContent=!pLoaded?TX("טוען…"):TX("לא נמצאה הוצאה שמתאימה לחיפוש"); }
    L.appendChild(e); }
  if(!pq){ const fees=P.filter(x=>x._pfx), fv=fees.reduce((s,x)=>s+spend(x),0);
    if(fv>0.004){ const f=document.createElement("div"); f.className="pfee-sum"; f.id="pFeeSum"; f.textContent=TX("💳 עמלות כרטיס ")+feePct()+TX(" בטיול: ")+fmt(fv,showCur)+TX(" · מופיעות ברשימה"); L.appendChild(f); } }
  let curDay=null, box=null, skip=false, curMon=null, skipMon=false, curW=null;
  const fold=!pq, wks=fold?weekFolds(list):new Map(), st=foldState(list,"mine"), byDay=fold?groupDays(list):null, tm=todayStr().slice(0,7);
  const shown=fold?list:list.slice(0,listLim.mine);
  for(const it of shown){
    const ym=(it.date||"").slice(0,7);
    if(fold&&ym!==curMon){ curMon=ym; skipMon=false; if(ym!==tm){ const mi=list.filter(x=>(x.date||"").slice(0,7)===ym); skipMon=!st.month(ym);
        monthFold(L,ym,mi,!skipMon,"mine",renderPersonal,mi.filter(x=>!x.offTrip).reduce((a,x)=>a+dayVal(x),0)); } }
    if(skipMon) continue;
    { const w=wks.get(it.date); if(w){ if(w!==curW){ curW=w; monthFold(L,ym,w.items,isOpen("mine",w.key,false),"mine",renderPersonal,w.items.filter(x=>!x.offTrip).reduce((a,x)=>a+dayVal(x),0),w); } if(!isOpen("mine",w.key,false)) continue; } }
    if(it.date!==curDay){ curDay=it.date; box=document.createElement("div"); box.className="day"; const h=document.createElement("h3"); dayHead(h,it.date,(()=>{ const v=list.filter(x=>x.date===it.date&&!x.offTrip).reduce((a,x)=>a+dayVal(x),0); return v>0?TX("סה״כ ")+fmt(v,showCur):""; })()); box.appendChild(h); L.appendChild(box);
      skip=fold&&!st.day(it.date); if(fold) dayFold(box,h,it.date,byDay.get(it.date),!skip,"mine",renderPersonal); }
    if(skip) continue;
    if(it._vpart){ box.appendChild(partRow(it,P.find(x=>x.id===it._of),true)); continue; }
    const r=document.createElement("div"); r.className="row"+(isNew(it.id)?" enter":""); r.dataset.id=it.id;
    const dot=catTile(it,null);
    const main=document.createElement("div"); main.className="main";
    const t=document.createElement("div"); t.className="t"; t.textContent=it.desc||TX("הוצאה");
    const m=document.createElement("div"); m.className="m"; m.textContent=withTime(it,TX("אישי · ")+(it.offTrip?TX("🏠 לא מהטיול · ")+(it.recur==="month"?TX("🔁 כל חודש (")+recurDates(it).length+TX(" חיובים) · "):""):"")+spreadNote(it)+(it._fee?"":pmText(it)+" · ")+catName(catKey(it)).replace(/^\S+\s/,""));
    main.append(t,m);
    const right=document.createElement("div"); right.className="r";
    const b=document.createElement("b"); b.className="num"; b.textContent=fmt(+it.amount,it.cur); right.appendChild(b);
    if(it.cur!=="ILS"){ const s=document.createElement("span"); s.className="m num"; s.textContent="≈ "+fmt(spend(it,"ILS"),"ILS"); right.appendChild(s); }
    const acts=document.createElement("div"); acts.className="acts";
    if(it._fee){ const n=document.createElement("span"); n.className="m fee-note"; n.textContent= it._dep ? TX("🔒 מתוך פיקדון בארנק") : it.catLabel==="הפרשי שער" ? TX("💱 מתוך החלפה בארנק") : it._pfx ? TX("💳 מחושב לבד מהתשלומים בכרטיס") : TX("🏧 מתוך משיכה בארנק"); if(window.DEEP){ m.textContent=n.textContent; r.classList.add("feer"); } else right.appendChild(n);
      const w=CASH.find(x=>x.id===it._wid);
      r.append(dot,main,right); r.dataset.id=it.id;
      if(w&&w.sub==="depret"){ box.appendChild(swipeWrap(r,it,true,{del:()=>delItem({id:w.id,desc:TX("החזרת פיקדון")},true),delLabel:TX("🗑 מחיקת ההחזרה")})); continue; }
      box.appendChild(w ? swipeWrap(r,it,true,{again:()=>againCash(w),againLabel:w.sub==="exchange"?TX("🔁 עוד החלפה כזו"):TX("🔁 עוד משיכה כזו"),del:()=>delItem({id:w.id,desc:w.sub==="exchange"?TX("החלפת מטבע"):TX("משיכה מכספומט")},true),delLabel:w.sub==="exchange"?TX("🗑 מחיקת ההחלפה"):TX("🗑 מחיקת המשיכה")}) : r); continue; }
    const e=document.createElement("button"); e.className="link"; e.type="button"; e.textContent=TX("עריכה"); e.onclick=()=>pStartEdit(it); acts.appendChild(e);
    if(it.hist&&it.hist.length){ const hb=document.createElement("button"); hb.className="link"; hb.type="button"; hb.textContent=TX("🕘 גרסאות"); hb.onclick=()=>showHistory(it,true); acts.appendChild(hb); }
    const ag=document.createElement("button"); ag.className="link"; ag.type="button"; ag.textContent=TX("🔁 שוב"); ag.onclick=()=>again(it,true); acts.prepend(ag);
    acts.appendChild(delBtn(()=>delItem(it,true)));
    r.appendChild(acts);
    r.append(dot,main,right); tapRow(r); box.appendChild(swipeWrap(r,it,true));
  }
  if(!fold) moreBtn(L,list.length-shown.length,()=>{ listLim.mine+=LIST_STEP; renderPersonal(); });
}

/* ================= playful layer ================= */
/* swipe a row: right = repeat for today, left = delete (with undo) */
function richEmpty(e,ill,title,text,cta,fn){
  e.className="empty rich"; const i=document.createElement("span"); i.className="ill"; i.textContent=ill;
  const b=document.createElement("b"); b.textContent=title; const t=document.createElement("span"); t.textContent=text; e.append(i,b,t);
  if(canWrite&&cta){ const k=document.createElement("button"); k.type="button"; k.className="btn primary"; k.textContent=cta; k.onclick=fn; e.appendChild(k); }
}
/* tap a row to show its actions (edit, again, delete); tap again or another row to hide */
function tapRow(r){
  if(!r.querySelector(".acts button")) return;
  r.classList.add("tappable"); r.tabIndex=0; r.setAttribute("aria-expanded","false");
  const toggle=e=>{ if(e.target.closest(".acts")) return; const open=!r.classList.contains("open");
    document.querySelectorAll(".row.open").forEach(x=>{ x.classList.remove("open"); x.setAttribute("aria-expanded","false"); });
    if(open){ r.classList.add("open"); r.setAttribute("aria-expanded","true"); buzz(5); if(M) M.enter(r.querySelectorAll(".acts > *"),{spring:"snappy",stagger:35}); } };
  r.addEventListener("click",toggle);
  r.addEventListener("keydown",e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); toggle(e); } });
}
function swipeWrap(r,it,personal,o){
  o=o||{};
  const w=document.createElement("div"); w.className="swipe";
  if(!canWrite||(it._fee&&!o.del)) { w.appendChild(r); return w; }
  const doAgain= "again" in o ? o.again : (it.kind!=="transfer" ? ()=>again(it,personal) : null);
  const doDel= o.del || (()=>delItem(it,personal));
  const canAgain=!!doAgain;
  w.innerHTML='<div class="sw-bg"><span class="sw-again"></span><span class="sw-del"></span></div>';
  w.querySelector(".sw-again").textContent= canAgain ? (o.againLabel||TX("🔁 שוב להיום")) : "";
  w.querySelector(".sw-del").textContent= o.delLabel || (it.kind==="transfer"?TX("↩️ ביטול"):TX("🗑 מחיקה"));
  w.appendChild(r);
  let x0=0,y0=0,dx=0,drag=false,locked=false,id=null,armed=0;
  const TH=88;
  r.addEventListener("pointerdown",e=>{ if(e.target.closest("button")) return; x0=e.clientX; y0=e.clientY; dx=0; drag=true; locked=false; id=e.pointerId; armed=0; });
  r.addEventListener("pointermove",e=>{
    if(!drag||e.pointerId!==id) return; const mx=e.clientX-x0, my=e.clientY-y0;
    if(!locked){ if(Math.abs(mx)<8&&Math.abs(my)<8) return; if(Math.abs(my)>Math.abs(mx)){ drag=false; return; } locked=true; try{ r.setPointerCapture(id); }catch(_){} w.classList.add("dragging"); }
    /* rubber band: heavy until the line, then it gives way */
    dx= mx>0&&!canAgain ? mx*.2 : mx; const ad=Math.abs(dx), ease=Math.sign(dx)*(ad<TH ? ad*.5 : TH*.5+(ad-TH)*.95);
    r.style.transform="translateX("+ease+"px)"; w.classList.toggle("to-again",dx>0); w.classList.toggle("to-del",dx<0);
    const now= Math.abs(dx)>TH ? Math.sign(dx) : 0; if(now!==armed){ armed=now; w.classList.toggle("armed",!!now); if(now) buzz(10); }
  });
  const end=()=>{ if(!drag) return; drag=false; w.classList.remove("dragging");
    const act=armed, from=r.style.transform||"none"; r.style.transform="";
    if(M&&!calm()&&from!=="none"){
      if(act<0){ /* the bin swallows the row: it shrinks and tips into the bin, which gulps */
        const bin=w.querySelector(".sw-del"); w.classList.add("gulp");
        r.animate([{transform:from,opacity:1},{transform:"translateX(-62%) scale(.55) rotate(-6deg)",opacity:.9,offset:.55},{transform:"translateX(-78%) scale(.05) rotate(-18deg)",opacity:0}],{duration:520,easing:"cubic-bezier(.5,0,.75,0)",fill:"forwards"});
        /* the delete runs on a timer, not on the animation: a re-draw in the middle must not lose it */
        setTimeout(()=>{ if(bin) bin.animate([{transform:"scale(1.18)"},{transform:"scale(1.5) rotate(-10deg)"},{transform:"scale(1)"}],{duration:380,easing:"cubic-bezier(.3,1.6,.5,1)"}); buzz([6,24,12]); sound("swoosh"); },520);
        setTimeout(()=>{ w.classList.remove("armed","to-again","to-del","gulp"); doDel(); },680); return; }
      M.animate(r,[{transform:from},{transform:"none"}],{spring:"bouncy"}).then(()=>w.classList.remove("armed","to-again","to-del"));
      if(act>0&&canAgain){ M.pop(r); doAgain(); } return; }
    w.classList.remove("armed","to-again","to-del");
    if(act>0&&canAgain) doAgain(); else if(act<0) doDel(); };
  r.addEventListener("pointerup",end); r.addEventListener("pointercancel",end);
  return w;
}

/* ripple from the touch point */
document.addEventListener("pointerdown",e=>{
  if(calm()) return; const t=e.target.closest(".btn,.chip,.seg button,.pill,.curbtn,.fab,.curitem,.hero-place"); if(!t||t.disabled) return;
  const r=t.getBoundingClientRect(), s=Math.max(r.width,r.height)*2.2, d=document.createElement("span"); d.className="ripple";
  d.style.width=d.style.height=s+"px"; d.style.left=(e.clientX-r.left-s/2)+"px"; d.style.top=(e.clientY-r.top-s/2)+"px";
  t.appendChild(d); setTimeout(()=>d.remove(),600);
},{passive:true});

/* category emoji burst when an expense is saved */
function burst(from,emoji){
  if(calm()||!from) return; const r=from.getBoundingClientRect(); const box=document.createElement("div"); box.className="burst"; document.body.appendChild(box);
  for(let i=0;i<10;i++){ const s=document.createElement("span"); s.textContent=emoji; s.style.left=(r.left+r.width/2)+"px"; s.style.top=(r.top+r.height/2)+"px"; box.appendChild(s);
    const a=Math.PI*(1.1+Math.random()*.8), dist=70+Math.random()*90;
    s.animate([{transform:"translate(-50%,-50%) scale(.4)",opacity:1},{transform:`translate(calc(-50% + ${Math.cos(a)*dist}px),calc(-50% + ${Math.sin(a)*dist}px)) scale(1.15)`,opacity:1,offset:.6},{transform:`translate(calc(-50% + ${Math.cos(a)*dist*1.2}px),calc(-50% + ${Math.sin(a)*dist*1.2+40}px)) scale(.8)`,opacity:0}],{duration:900+Math.random()*300,easing:"cubic-bezier(.2,.8,.3,1)",fill:"forwards"}); }
  setTimeout(()=>box.remove(),1400);
}

/* streak milestones */
function checkStreak(){
  if(!me) return; const n=streak(); const k="trip-streak-"+me; const prev=+load(k)||0; store(k,String(n));
  if(n>prev&&n>=2){ setTimeout(()=>{ cheer(TX("🔥 רצף של ")+n+TX(" ימים! ממשיכים ככה")); if(n%5===0) confetti(); buzz([10,50,10,50,20]); },700); }
}

/* scroll: hero parallax, compact bar, back-to-top, reveal on scroll */
let ticking=false;
function onScroll(){
  ticking=false; const y=window.scrollY;
  upVis(y);
  if(!calm()){ const sc=document.querySelector(".hero .scene"), tx=document.querySelector(".hero-txt");
    if(sc&&y<400){ sc.style.transform="translateY("+(y*.35)+"px) scale("+(1+y/1600)+")"; tx.style.opacity=String(Math.max(0,1-y/170)); tx.style.transform="translateY("+(y*.15)+"px)"; } }
  const t=$("ticket"); const mini=$("mini");
  if(view!=="shared"||!loaded||!t){ mini.classList.remove("show"); return; }
  const b=t.getBoundingClientRect().bottom; mini.classList.toggle("show",b<0);
}
window.addEventListener("scroll",()=>{ if(!ticking){ ticking=true; requestAnimationFrame(onScroll); } },{passive:true});
function renderMini(){
  const c=compute(); const mine=me? c.debts.filter(d=>d.from===me||d.to===me):c.debts; let txt=TX("אתם מאוזנים 🎉");
  if(mine.length===1){ const d=mine[0]; txt= me&&d.to===me ? nm(d.from)+" "+g.owes(d.from)+TX(" לך ")+fmt(d.amt,showCur) : me ? g.you(me)+" "+g.owes(me)+TX(" ל")+nm(d.to)+" "+fmt(d.amt,showCur) : nm(d.from)+" ← "+nm(d.to)+" "+fmt(d.amt,showCur); }
  else if(mine.length>1&&me){ const b=c.bal[me]||0; txt= b>0?TX("מגיע לך ")+fmt(b,showCur):g.you(me)+" "+g.owes(me)+" "+fmt(-b,showCur); }
  $("miniTxt").textContent=txt; $("miniDay").textContent=$("heroDay").textContent+" "+$("heroSince").textContent;
}
$("mini").onclick=()=>window.scrollTo({top:0,behavior:"smooth"});
const revealed=new WeakSet();
const io=("IntersectionObserver" in window)? new IntersectionObserver(es=>{ for(const e of es){ if(e.isIntersecting){ e.target.classList.add("in"); io.unobserve(e.target); } } },{rootMargin:"0px 0px -6% 0px",threshold:.08}) : null;
function watchReveal(){
  if(!io||calm()||window.__cinema) return;   /* the cinema layer (cinema.js) moves the cards */
  document.querySelectorAll("#viewShared > section, #viewPersonal section, #viewStats > section, .insight").forEach(el=>{
    if(revealed.has(el)) return; revealed.add(el);
    const r=el.getBoundingClientRect(); if(r.top<innerHeight) return;   /* already on screen: leave it alone */
    el.classList.add("rv"); io.observe(el);
  });
}

/* coins pop out of the open backpack while the rates refresh */
function coins(from){
  if(calm()) return; const r=from.getBoundingClientRect(), cx=r.left+r.width/2, cy=r.top+r.height/2;
  for(let i=0;i<7;i++){ const c=document.createElement("span"); c.className="coin"; c.textContent=["🪙","💵","🪙","💶","🪙","💴","🪙"][i]; c.style.left=cx+"px"; c.style.top=cy+"px"; document.body.appendChild(c);
    const dx=(i-3)*26+(Math.random()-.5)*14, up=70+Math.random()*50;
    c.animate([{transform:"translate(-50%,-50%) scale(.3) rotate(0)",opacity:0},{transform:`translate(calc(-50% + ${dx*.6}px),calc(-50% - ${up}px)) scale(1) rotate(${dx*3}deg)`,opacity:1,offset:.45},{transform:`translate(calc(-50% + ${dx}px),calc(-50% + 40px)) scale(.7) rotate(${dx*6}deg)`,opacity:0}],{duration:1000+i*60,delay:i*55,easing:"cubic-bezier(.2,.7,.4,1)",fill:"backwards"}).finished.then(()=>c.remove()); }
}
/* pull down at the top to refresh the rates */
(()=>{
  let y0=null, pull=0; const P=$("ptr");
  window.addEventListener("touchstart",e=>{ y0= window.scrollY<=0 && !document.querySelector(".sheet-bg:not([hidden])") ? e.touches[0].clientY : null; pull=0; },{passive:true});
  window.addEventListener("touchmove",e=>{ if(y0==null) return; pull=Math.max(0,e.touches[0].clientY-y0); if(pull<=0) return;
    const d=Math.min(110,pull*.5); P.style.transform="translate(-50%,"+(d-50)+"px) rotate("+(Math.sin(d/9)*12)+"deg) scale("+(0.7+d/220)+")"; P.style.opacity=String(Math.min(1,d/60)); P.classList.toggle("ready",d>=70); },{passive:true});
  window.addEventListener("touchend",async()=>{ if(y0==null) return; const go=P.classList.contains("ready"); y0=null;
    if(go){ P.classList.add("spin"); buzz(12); coins(P); sound("coins"); await refreshRates(); checkUpdate&&checkUpdate(); setTimeout(()=>{ P.classList.remove("spin","ready"); P.style.transform=""; P.style.opacity="0"; toast(TX("✈️ רוענן: שער עדכני ")+new Date().toLocaleTimeString(LOC,{hour:"2-digit",minute:"2-digit"})); },600); }
    else { P.classList.remove("ready"); P.style.transform=""; P.style.opacity="0"; } },{passive:true});
})();


/* ================= "the trip in review": story slides ================= */
let RC=null;
function recapData(loc,range){
  /* the trip itself: what was paid before it (flights, insurance) is left out, a booking for a town of the trip is in */
  const PCr=placeCtx(), stR=tripStart(), tdR=todayStr();
  const inLoc0=it=> loc ? PCr.effLoc(it)===loc : PCr.effLoc(it)!=="prep";
  const inLoc=it=> inLoc0(it)&&(!range||(it.date>=range.from&&it.date<=range.to));
  const items=spreadAll(S.items.filter(it=>it.kind!=="transfer")).filter(inLoc);
  const V=it=>spend(it,"ILS");
  const total=items.reduce((s,it)=>s+V(it),0);
  const dates=[...new Set(items.map(it=>it.date).filter(Boolean))].sort();
  /* days = trip days: from the start of the trip (or the first day in this country) to today, never the booking days before it */
  let d0=dates[0]; if(d0&&stR&&d0<stR) d0=stR; const dEnd= !loc||loc===S.localCur ? tdR : dates[dates.length-1];
  const days= d0&&dEnd>=d0 ? daysBetween(d0,dEnd)+1 : 0;
  const countries=[...new Set(PCr.major.filter(c=>CTRY[c]).concat(!S.home&&CTRY[S.localCur]?[S.localCur]:[]))].filter(c=>!loc||c===loc);
  const cats={}; for(const it of items){ const k=catKey(it); cats[k]=(cats[k]||0)+V(it); }
  const topCat=Object.entries(cats).sort((x,y)=>y[1]-x[1])[0];
  const byDay={}; for(const it of items){ (byDay[it.date]=byDay[it.date]||[]).push(it); }
  const bigDay=Object.entries(byDay).map(([d,l])=>[d,l.reduce((s,it)=>s+V(it),0),l]).sort((x,y)=>y[1]-x[1])[0];
  const bigOne=[...items].sort((x,y)=>V(y)-V(x))[0];
  const paid={}; for(const it of items){ const pf=payFrac(it); for(const k in pf) paid[k]=(paid[k]||0)+V(it)*pf[k]; }
  const share=me? myShareItems().filter(inLoc).reduce((s,it)=>s+spend(it,"ILS"),0) : 0;
  const alone=me&&acct&&acctFor===me ? PT().filter(inLoc).reduce((s,it)=>s+V(it),0) : null;
  const transfers=S.items.filter(it=>it.kind==="transfer"&&inLoc(it)).length;
  /* a range with a country is one stay in it (from the passport): its own days; a range alone is a week */
  const nd= range ? (loc ? daysBetween(range.from,range.to)+1 : 7) : days;
  return {loc,week:range&&!loc?range:null,rng:range&&loc?range:null,items,total,dates,days:nd,countries,topCat,cats,bigDay,bigOne,paid,share,alone,transfers,avg: nd? total/nd : 0};
}
/* ================= the trip book: one page to keep (print / save as PDF) ================= */
function tripBook(){
  const st=tripStart(), td=todayStr(); const PC=placeCtx(), V=it=>spend(it,"ILS");
  const orig=S.items.filter(it=>it.kind!=="transfer"&&PC.effLoc(it)!=="prep"), parts=spreadAll(orig);
  const sd=x=>{ const [y,m,d]=x.split("-"); return +d+"."+(+m)+"."+y.slice(2); }, esc=t=>String(t==null?"":t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const total=parts.reduce((a,it)=>a+V(it),0), days= st&&st<=td ? daysBetween(st,td)+1 : 0, prep=S.items.filter(it=>it.kind!=="transfer"&&PC.effLoc(it)==="prep").reduce((a,it)=>a+V(it),0);
  const byC={}; for(const it of parts){ const k=PC.effLoc(it); if(!CTRY[k]) continue; const o=byC[k]||(byC[k]={v:0,min:null,max:null}); o.v+=V(it); if(!o.min||it.date<o.min) o.min=it.date; if(!o.max||it.date>o.max) o.max=it.date; }
  const cats={}; for(const it of parts) cats[catKey(it)]=(cats[catKey(it)]||0)+V(it);
  const c=compute(), people=active();
  const stops=tripStops(), legs=(()=>{ try{ return journeyLegs("shared"); }catch(e){ return []; } })();
  let globe=""; try{ const g=GLOBE; if(g&&g.cv){ drawGlobe(g); globe=g.cv.toDataURL("image/png"); } }catch(e){}
  const rec=tripRecords()||[];
  const o=document.createElement("div"); o.id="book"; o.setAttribute("dir","rtl");
  o.innerHTML=TX('<div class="bk-bar"><button type="button" class="btn small" id="bkClose">סגירה</button><button type="button" class="btn primary small" id="bkPrint">🖨️ שמירה כ-PDF</button></div>')+
   TX('<article class="bk"><header><div class="bk-kick">📕 ספר הטיול</div><h1>')+esc(S.trip||TX("הטיול שלנו"))+'</h1><p>'+(st?sd(st)+" – "+sd(td)+" · ":"")+days+TX(" ימים · ")+esc(people.map(p=>p.name).join(", "))+'</p></header>'+
   (globe?TX('<img class="bk-globe" alt="המסלול על הגלובוס" src="')+globe+'">':'')+
   bookPassport()+TX('<section><h2>במספרים</h2><div class="bk-nums"><div><b>')+fmt(total,"ILS")+TX('</b><small>הוצאנו בטיול</small></div><div><b>')+fmt(days?total/days:0,"ILS")+TX('</b><small>ממוצע ליום</small></div><div><b>')+nUniq(parts)+TX('</b><small>הוצאות</small></div><div><b>')+Object.keys(byC).length+TX('</b><small>מדינות</small></div></div>')+
     (prep>0.5?TX('<p class="bk-note">ועוד ')+fmt(prep,"ILS")+TX(' לפני הטיול (טיסות, ביטוח, ציוד)</p>'):'')+'</section>'+
   (Object.keys(byC).length?TX('<section><h2>לפי מדינה</h2><table>')+Object.entries(byC).sort((a,b)=>b[1].v-a[1].v).map(([k,o])=>{ const from=st&&o.min<st?st:o.min, end=k===S.localCur&&!S.home?td:o.max, n=daysBetween(from,end)+1; return '<tr><td>'+esc(CTRY[k])+'</td><td>'+n+TX(' ימים</td><td>')+fmt(o.v,"ILS")+'</td><td>'+fmt(o.v/Math.max(1,n),"ILS")+TX(' ליום</td></tr>'); }).join("")+'</table></section>':'')+
   (legs.length?TX('<section><h2>המסלול</h2><table>')+legs.map(l=>'<tr><td>📍 '+esc(l.name)+'</td><td>'+(l.from?sd(l.from):"")+(l.left?" – "+sd(l.left):l.last?TX(" – היום"):"")+'</td><td>'+l.days+TX(' ימים</td><td>')+fmt(conv(l.spent,showCur,"ILS"),"ILS")+'</td></tr>').join("")+'</table></section>':'')+
   (rec.length?TX('<section><h2>🏆 שיאים</h2><table>')+rec.map(([ic,t,v,sub])=>'<tr><td>'+ic+' '+esc(t)+'</td><td>'+fmt(v,"ILS")+'</td><td>'+esc(sub)+'</td></tr>').join("")+'</table></section>':'')+
   TX('<section><h2>על מה הלך הכסף</h2><table>')+Object.entries(cats).sort((a,b)=>b[1]-a[1]).map(([k,v])=>'<tr><td>'+esc(catName(k))+'</td><td>'+fmt(v,"ILS")+'</td><td>'+Math.round(v/Math.max(1,total)*100)+'%</td></tr>').join("")+'</table></section>'+
   (people.length>1?TX('<section><h2>מי שילם</h2><table>')+people.map(p=>'<tr><td>'+esc(p.name)+TX('</td><td>שילם/ה ')+fmt(conv(c.paid[p.id]||0,showCur,"ILS"),"ILS")+TX('</td><td>החלק ')+fmt(conv(c.share[p.id]||0,showCur,"ILS"),"ILS")+'</td></tr>').join("")+'</table></section>':'')+
   TX('<footer>נוצר ב-')+sd(td)+TX(' · יומן הטיול</footer></article>');
  document.body.appendChild(o); document.body.classList.add("book-open");
  o.querySelector("#bkClose").onclick=()=>{ o.remove(); document.body.classList.remove("book-open"); };
  o.querySelector("#bkPrint").onclick=()=>{ buzz(5); window.print(); };
}
/* ================= the trip's records ================= */
function tripRecords(){
  const st=tripStart(), td=todayStr(); if(!st||st>td) return null; const PC=placeCtx(), onTrip=it=>PC.effLoc(it)!=="prep";
  const orig=S.items.filter(it=>it.kind!=="transfer"&&onTrip(it)), parts=spreadAll(orig), sd=x=>{ const [y,m,d]=x.split("-"); return +d+"."+(+m); };
  if(orig.length<3) return null; const V=it=>spend(it,"ILS"), out=[];
  const byDay={}; for(const it of parts){ if(it.date<st||it.date>td) continue; byDay[it.date]=(byDay[it.date]||0)+V(it); }
  const days=Object.entries(byDay); if(days.length){ const hi=days.slice().sort((a,b)=>b[1]-a[1])[0]; out.push(["📈",TX("היום הכי יקר"),hi[1],sd(hi[0])]);
    const full=days.filter(([d])=>d<td); if(full.length>=2){ const lo=full.slice().sort((a,b)=>a[1]-b[1])[0]; out.push(["🪶",TX("היום הכי חסכוני"),lo[1],sd(lo[0])]); } }
  const meals=orig.filter(it=>catKey(it)==="food"&&+it.amount>0); if(meals.length>=2){ const m=meals.slice().sort((a,b)=>V(a)-V(b))[0]; out.push(["🍜",TX("הארוחה הכי זולה"),V(m),(m.desc||"")+" · "+sd(m.date)]); }
  const big=orig.slice().sort((a,b)=>V(b)-V(a))[0]; if(big) out.push(["💸",TX("ההוצאה הכי גדולה"),V(big),(big.desc||"")+" · "+sd(big.date)]);
  try{ const towns=journeyTowns(journeyLegs("shared")).filter(t=>t.days>=2); if(towns.length>=2){ const pd=t=>conv(t.spent,showCur,"ILS")/t.days; const s2=towns.slice().sort((a,b)=>pd(a)-pd(b)); out.push(["🏙️",TX("העיר הכי משתלמת"),pd(s2[0]),s2[0].name+TX(" · ליום")]); out.push(["🏨",TX("העיר הכי יקרה"),pd(s2[s2.length-1]),s2[s2.length-1].name+TX(" · ליום")]); } }catch(e){}
  const cats={}; for(const it of parts) cats[catKey(it)]=(cats[catKey(it)]||0)+V(it); const tc=Object.entries(cats).sort((a,b)=>b[1]-a[1])[0], tot=Object.values(cats).reduce((a,b)=>a+b,0);
  if(tc&&tot>0) out.push([catName(tc[0]).split(" ")[0],TX("הכי הרבה הלך על"),tc[1],catName(tc[0]).split(" ").slice(1).join(" ")+" · "+Math.round(tc[1]/tot*100)+"%"]);
  return out;
}
function renderRecords(){ const card=$("stRecCard"); if(!card) return; if($("bookBtn")) $("bookBtn").onclick=()=>tripBook(); const r=tripRecords(); card.hidden=!r||!r.length; if(card.hidden) return;
  const G=$("stRecs"); G.innerHTML=""; for(const [ic,t,v,sub] of r){ const d=document.createElement("div"); d.className="rec"; d.innerHTML='<span class="ic"></span><small></small><b class="num"></b><span></span>';
    d.children[0].textContent=ic; d.children[1].textContent=t; d.children[2].textContent=fmt(conv(v,"ILS",showCur),showCur); d.children[3].textContent=sub; G.appendChild(d); } }
function recapSlides(d){
  const title= d.week ? TX("השבוע שלנו") : d.loc ? locName(d.loc) : (S.trip||TX("הטיול שלנו"));
  const sd=s=>{ const [y,m,dd]=s.split("-").map(Number); return dd+"."+m; };
  const range= d.week ? TX("מ-")+sd(d.week.from)+TX(" עד ")+sd(d.week.to) : d.rng ? TX("מ-")+sd(d.rng.from)+TX(" עד ")+sd(d.rng.to) : d.dates.length ? TX("מ-")+sd(d.dates[0])+TX(" עד ")+sd(d.dates[d.dates.length-1]) : "";
  if(d.items.length<(d.loc?1:3)) return [{bg:"g1",big:"⏳",h:TX("עוד קצת סבלנות"),p:TX("הסיכום נבנה מההוצאות שלכם. אחרי כמה ימי טיול יהיה פה סיפור שלם.")}];
  const S2=[];
  S2.push({bg:"g1",kick:d.week?TX("שבוע שעבר בסיכום"):d.loc?TX("הסיכום של"):TX("הטיול שלנו בסיכום"),h:title,p:range,big:"🎬"});
  if(!d.week) S2.push({bg:"g2",kick:TX("יצאנו לדרך"),num:d.days,unit:d.days===1?TX("יום"):TX("ימים"),p:d.countries.length>1?d.countries.length+TX(" מדינות: ")+d.countries.map(c=>CTRY[c].split(" ")[0]).join(" "):(d.countries[0]?CTRY[d.countries[0]]:"")});
  S2.push({bg:"g3",kick:TX("הוצאנו ביחד"),money:d.total,p:TX("בממוצע ")+fmt(d.avg,"ILS")+TX(" ליום · ")+nExp(nUniq(d.items))});
  if(d.topCat) S2.push({bg:"g4",kick:TX("הכי הרבה הלך על"),big:catName(d.topCat[0]).split(" ")[0],h:catName(d.topCat[0]).split(" ").slice(1).join(" "),p:Math.round(d.topCat[1]/d.total*100)+TX("% מכל ההוצאות · ")+fmt(d.topCat[1],"ILS")});
  if(d.bigDay) S2.push({bg:"g5",kick:TX("היום הכי יקר"),h:dayLabel(d.bigDay[0]),money:d.bigDay[1],p:d.bigDay[2].slice().sort((x,y)=>conv(+y.amount,y.cur,"ILS")-conv(+x.amount,x.cur,"ILS")).slice(0,3).map(it=>it.desc).join(" · ")});
  if(d.bigOne) S2.push({bg:"g6",kick:TX("ההוצאה הכי גדולה"),big:catEmoji(d.bigOne),h:d.bigOne.desc||TX("הוצאה"),p:fmt(+d.bigOne.amount,d.bigOne.cur)+(d.bigOne.cur!=="ILS"?" ≈ "+fmt(conv(+d.bigOne.amount,d.bigOne.cur,"ILS"),"ILS"):"")});
  const pe=Object.entries(d.paid).sort((x,y)=>y[1]-x[1]);
  if(pe.length>1) S2.push({bg:"g2",kick:TX("מי פתח יותר את הארנק"),bars:pe.map(([id,v])=>[nm(id),Math.round(v/d.total*100)]),p:nm(pe[0][0])+" "+g.paid(pe[0][0])+" "+Math.round(pe[0][1]/d.total*100)+TX("% מההוצאות")});
  if(me) S2.push({bg:"g3",kick:fem(me)?TX("ואת?"):TX("ואתה?"),money:d.share+(d.alone||0),p:(d.alone!=null?TX("🙋 לבד ")+fmt(d.alone,"ILS")+" · ":"")+TX("👫 ביחד ")+fmt(d.share,"ILS")});
  if(!d.week&&!d.loc){ const rr=tripRecords(); if(rr&&rr.length>=3){ const pick=rr.filter(x=>/זולה|משתלמת|חסכוני/.test(x[1])).slice(0,3); if(pick.length) S2.push({bg:"g5",kick:TX("🏆 שיאי הטיול"),h:pick[0][1]+": "+fmt(pick[0][2],"ILS"),p:pick.map(x=>x[0]+" "+x[1]+" · "+x[3]).join("  ·  ")}); } }
  S2.push({bg:"g4",kick:TX("בשורה התחתונה"),h:nUniq(d.items)+TX(" הוצאות · ")+d.transfers+TX(" העברות"),p:TX("🔥 הרצף הכי ארוך שלכם: ")+bestStreak(d)+TX(" ימים של רישום")});
  S2.push({bg:"g1",end:true,kick:d.week?TX("שבוע טוב 💜"):TX("היה שווה כל שקל 💜"),h:title,p:TX("שתפו את הסיכום")});
  return S2;
}
function bestStreak(d){ let best=0,run=0,prev=null; for(const x of d.dates){ run= prev&&daysBetween(prev,x)===1? run+1 : 1; best=Math.max(best,run); prev=x; } return best; }
function openRecap(loc,range){
  const d=recapData(loc||null,range||null); const slides=recapSlides(d); RC={d,slides,i:0,timer:null};
  const R=$("recap"); R.hidden=false; document.body.style.overflow="hidden"; buzz(10);
  const bars=$("rcBars"); bars.innerHTML=""; slides.forEach(()=>{ const b=document.createElement("span"); b.innerHTML="<i></i>"; bars.appendChild(b); });
  showSlide(0);
}
function closeRecap(){ if(!RC) return; clearTimeout(RC.timer); $("recap").hidden=true; document.body.style.overflow=""; RC=null; }
function showSlide(i){
  if(!RC) return; clearTimeout(RC.timer);
  if(i<0) i=0; if(i>=RC.slides.length){ closeRecap(); return; }
  RC.i=i; const s=RC.slides[i]; const B=$("rcBody"); $("recap").dataset.bg=s.bg;
  [...$("rcBars").children].forEach((b,k)=>{ b.className= k<i?"done":k===i?"now":""; });
  B.innerHTML=""; const add=(tag,cls,txt)=>{ const e=document.createElement(tag); e.className=cls; if(txt!=null) e.textContent=txt; B.appendChild(e); return e; };
  if(s.kick) add("div","rc-kick",s.kick);
  if(s.big) add("div","rc-big",s.big);
  if(s.num!=null){ const n=add("div","rc-num",""); const u=add("div","rc-unit",s.unit); countUp(n,s.num,v=>String(Math.round(v))); }
  if(s.money!=null){ const n=add("div","rc-num",""); countUp(n,s.money,v=>fmt(v,"ILS")); }
  if(s.h) add("div","rc-h",s.h);
  if(s.bars){ const w=add("div","rc-pbars",null); for(const [n,pct] of s.bars){ const r=document.createElement("div"); r.className="rc-bar"; r.innerHTML='<span></span><b><i></i></b><em></em>'; r.children[0].textContent=n; r.querySelector("em").textContent=pct+"%"; w.appendChild(r); requestAnimationFrame(()=>requestAnimationFrame(()=>{ r.querySelector("i").style.width=pct+"%"; })); } }
  if(s.p) add("div","rc-p",s.p);
  if(s.end){ const b=add("button","btn rc-share",TX("📤 שיתוף הסיכום")); b.type="button"; b.onclick=e=>{ e.stopPropagation(); shareRecap(); }; if(!calm()) confetti(); }
  if(!s.end) RC.timer=setTimeout(()=>showSlide(RC.i+1),5200);
}
function countUp(el,to,f){ if(calm()){ el.textContent=f(to); return; } const t0=performance.now(), dur=1100; const step=n=>{ const k=Math.min(1,(n-t0)/dur), e=1-Math.pow(1-k,3); el.textContent=f(to*e); if(k<1&&el.isConnected) requestAnimationFrame(step); }; requestAnimationFrame(step); }
$("rcClose").onclick=e=>{ e.stopPropagation(); closeRecap(); };
$("recap").addEventListener("click",e=>{ if(!RC||e.target.closest("button")) return; const x=e.clientX/innerWidth; buzz(6); showSlide(RC.i+(x>.66?-1:1)); });
document.addEventListener("keydown",e=>{ if(!RC) return; if(e.key==="Escape") closeRecap(); if(e.key==="ArrowLeft") showSlide(RC.i+1); if(e.key==="ArrowRight") showSlide(RC.i-1); });
$("recapBtn").onclick=()=>openRecap(null);
$("weekBtn").onclick=()=>weekly(true);
async function shareRecap(){
  if(!RC) return; const d=RC.d; const W=1080,H=1350; const c=document.createElement("canvas"); c.width=W; c.height=H; const x=c.getContext("2d");
  try{ await document.fonts.ready; }catch(e){}
  const gr=x.createLinearGradient(0,0,W,H); gr.addColorStop(0,"#6C4BFF"); gr.addColorStop(.55,"#B84DFF"); gr.addColorStop(1,"#FF4D8D"); x.fillStyle=gr; x.fillRect(0,0,W,H);
  x.fillStyle="rgba(255,255,255,.10)"; x.beginPath(); x.arc(160,140,360,0,Math.PI*2); x.fill(); x.beginPath(); x.arc(W-60,H-120,260,0,Math.PI*2); x.fill();
  x.direction="rtl"; x.textAlign="right"; x.fillStyle="#fff"; const R=W-90;
  const T=(txt,size,y,w)=>{ x.font=(w||600)+" "+size+"px Assistant, sans-serif"; x.fillText(txt,R,y); };
  T(d.loc?TX("הסיכום של"):TX("הטיול שלנו בסיכום"),44,150,500);
  T(d.loc?locName(d.loc):(S.trip||TX("הטיול שלנו")),78,250,700);
  const rows=[["🗓️",d.days+TX(" ימים")],["🌏",d.countries.length+" "+(d.countries.length===1?TX("מדינה"):TX("מדינות"))+"  "+d.countries.map(c=>CTRY[c].split(" ")[0]).join(" ")],["💸",TX("הוצאנו ביחד ")+fmt(d.total,"ILS")],["📊",TX("ממוצע ליום ")+fmt(d.avg,"ILS")]];
  if(d.topCat) rows.push([catName(d.topCat[0]).split(" ")[0],TX("הכי הרבה על ")+catName(d.topCat[0]).split(" ").slice(1).join(" ")+" ("+Math.round(d.topCat[1]/d.total*100)+"%)"]);
  if(d.bigOne) rows.push(["🏆",TX("ההוצאה הגדולה: ")+(d.bigOne.desc||"")]);
  let y=430; for(const [e,t] of rows){ x.font="64px sans-serif"; x.fillText(e,R,y); T(t,48,y-6,500); y+=130; }
  x.textAlign="center"; x.font="500 36px Assistant, sans-serif"; x.fillStyle="rgba(255,255,255,.85)"; x.fillText("גלי ויאירוש במזרח 🕺🏼",W/2,H-80);
  const blob=await new Promise(r=>c.toBlob(r,"image/png")); const file=new File([blob],"trip-recap.png",{type:"image/png"});
  try{ if(navigator.canShare&&navigator.canShare({files:[file]})){ await navigator.share({files:[file],title:TX("הטיול שלנו בסיכום")}); return; } }catch(e){ if(e&&e.name==="AbortError") return; }
  const u=URL.createObjectURL(file); const l=document.createElement("a"); l.href=u; l.download="trip-recap.png"; document.body.appendChild(l); l.click(); l.remove(); setTimeout(()=>URL.revokeObjectURL(u),4000);
}

/* ---- visual layer: category tiles, hero, insights ---- */
const CAT_TINT={food:"#FF8A3D",water:"#0EA5E9",stay:"#6C4BFF",transport:"#14B8A6",fun:"#FF4D8D",party:"#B84DFF",gym:"#65A30D",laundry:"#3B82F6",shop:"#F59E0B",other:"#8B85A8"};
function catEmoji(it){ if(it.kind==="transfer") return "💸"; if(it._fee) return it.catLabel==="הפרשי שער"?"💱":it._pfx?"💳":"🏧"; const k=it.cat||"other"; const l=(CATNAME[k]||OLD_CATS[k]||"✨").split(" ")[0]; return l; }
function catTile(it,payer){
  const d=document.createElement("div"); d.className="cattile"; d.style.setProperty("--tint",it.kind==="transfer"?"#0E9F7E":(CAT_TINT[it.cat]||CAT_TINT.other)); d.textContent=catEmoji(it);
  if(payer){ const w=document.createElement("span"); w.className="who c"+pidx(payer); w.textContent=nm(payer).trim().charAt(0); d.appendChild(w); }
  return d;
}
/* ---- trips: every expense belongs to one; the first trip ("t1") holds everything written before trips existed ---- */
let META={}, ALL=[], curTrip="t1";
function tripOf(x){ return x.trip||"t1"; }
function tripsList(){ const d=META||{}; return (d.trips&&d.trips.length)? d.trips : [{id:"t1",name:d.trip||"",localCur:d.localCur||"THB",startDate:d.startDate||""}]; }
function activeTrip(){ const L=tripsList(); return (META&&META.active&&L.find(t=>t.id===META.active))? META.active : L[L.length-1].id; }
function tripById(id){ return tripsList().find(t=>t.id===id)||tripsList()[0]; }
function applyTrip(){
  const L=tripsList(), act=activeTrip(), seen=load("trip-active-seen");
  let v=load("trip-view");
  /* follow a newly opened trip unless this phone deliberately looks at another one */
  if(!v||!L.find(t=>t.id===v)||(seen&&seen!==act&&v===seen)) v=act;
  store("trip-active-seen",act); curTrip=v; store("trip-view",v);
  const T=tripById(curTrip); S.trip=T.name||""; S.startDate=T.startDate||""; S.dest=CUR[T.localCur]?T.localCur:"THB";
  /* Israel was until 12.11; the trip (days, daily average) starts on 13.11 */
  if(curTrip==="t1"&&S.startDate==="2026-11-12"){ S.startDate="2026-11-13"; setTimeout(()=>{ if(canWrite) patchTrip("t1",{startDate:"2026-11-13"}).catch(()=>{}); },4000); }
  homeMode();
}
/* until the flight you're at home: shekels, Israel, and expenses count as "before the trip" */
function homeMode(){ const st=tripStart(); S.home=!!(st&&todayStr()<st); S.localCur= S.home ? "ILS" : (S.dest||S.localCur); }
function defLoc(){ return S.home ? "prep" : S.localCur; }
/* the town an expense belongs to: picked by hand, or the place you were on that day (the journey), or where the phone is */
function autoTown(date){ try{ const st=tripStops(); if(st.length){ const own=stayDays(st), k=own.get(date||todayStr()); if(k!=null) return st[k].n; }
  return (date||todayStr())===todayStr() ? hereName() : ""; }catch(e){ return ""; } }
function townOf(it){ return it.town || autoTown(it.date); }
/* where a town is on the globe: a stop of ours, a town we know, or the main city of its country */
function townLL(name,loc){ const s=tripStops().find(x=>x.n===name); if(s) return [s.lat,s.lng]; const t=TOWNS.find(x=>x[0]===name); if(t) return [t[1],t[2]];
  const P=PLACE[loc]||PLACE[S.localCur]; return P?[P[0],P[1]]:null; }
function townBtn(el,town,date){ el.innerHTML=""; const a=document.createElement("span"); a.textContent="🏙️ "+(town||autoTown(date)||TX("עיר")); el.appendChild(a);
  if(!town){ const s=document.createElement("small"); s.textContent=TX(" · אוטומטי"); el.appendChild(s); } }
function openTownPicker(current,date,cb){
  sheetMode="town"; sheetCb=cb; sheetCur=current||null; $("curSheetTitle").textContent=TX("באיזו עיר? 🏙️"); $("curSearch").value="";
  $("curSearch").placeholder=TX("🔎 חיפוש עיר, או כותבים עיר חדשה"); sheetDate=date; openSheet("curSheet"); renderCurList(); }
let sheetDate=null;
function renderTownList(q,L){
  const raw=$("curSearch").value.trim();
  const item=(label,val,sub)=>{ const b=document.createElement("button"); b.type="button"; b.className="curitem"; b.setAttribute("aria-selected",String(val===sheetCur)); b.style.gridTemplateColumns="1fr auto";
    const n=document.createElement("span"); n.textContent=label; b.appendChild(n); if(sub){ const s=document.createElement("small"); s.className="sub"; s.textContent=sub; b.appendChild(s); }
    b.onclick=()=>{ const cb=sheetCb; closeSheet("curSheet"); sheetCb=null; if(cb) cb(val); }; return b; };
  const group=(label,els)=>{ if(!els.length) return; const h=document.createElement("h3"); h.textContent=label; L.appendChild(h); els.forEach(e=>L.appendChild(e)); };
  const auto=autoTown(sheetDate);
  const ours=[...new Set(tripStops().map(x=>x.n))], rest=TOWNS.map(t=>t[0]).filter(n=>!ours.includes(n)).sort((a,b)=>a.localeCompare(b,"he"));
  const f=n=>!q||norm(n).includes(q);
  if(!q) group(TX("אוטומטי"),[item("📍 "+(auto||TX("לפי היעדים"))+TX(" · אוטומטי"),null,TX("לפי היעד שלכם באותו יום"))]);
  group(TX("היעדים שלנו"),ours.filter(f).map(n=>item(n,n)));
  group(q?TX("ערים"):TX("עוד ערים"),rest.filter(f).map(n=>item(n,n)));
  if(raw&&![...ours,...rest].includes(raw)) group(TX("עיר חדשה"),[item("✏️ "+raw.slice(0,40),raw.slice(0,40),TX("על המיקום של המדינה שנבחרה"))]);
}
function splitItems(){
  const live=ALL.filter(x=>!x.deleted&&tripOf(x)===curTrip), gone=ALL.filter(x=>x.deleted&&tripOf(x)===curTrip);
  S.items=live.filter(x=>x.kind!=="private"); RAW=ALL.filter(x=>!x.deleted&&x.kind==="private");
  BIN=gone.filter(x=>x.kind!=="private"); BINRAW=ALL.filter(x=>x.deleted&&x.kind==="private");
  return ALL.filter(x=>x.deleted);
}
async function updateTrips(fn){
  return run(()=>db.runTransaction(async tx=>{ const s=await tx.get(metaRef()); const d=s.data()||{};
    const list=(d.trips&&d.trips.length)? d.trips.map(t=>({...t})) : [{id:"t1",name:d.trip||"",localCur:d.localCur||"THB",startDate:d.startDate||""}];
    const out=fn(list,d)||{}; const patch={trips:list,...out};
    const t1=list.find(t=>t.id==="t1"); if(t1){ patch.trip=t1.name; patch.localCur=t1.localCur; if(t1.startDate) patch.startDate=t1.startDate; }
    tx.update(metaRef(),patch); }));
}
const patchTrip=(id,patch)=>updateTrips(list=>{ const t=list.find(x=>x.id===id); if(t) Object.assign(t,patch); });
function switchTrip(id){
  viewSwap(()=>{ curTrip=id; store("trip-view",id); const T=tripById(id); S.trip=T.name||""; S.startDate=T.startDate||""; S.dest=CUR[T.localCur]?T.localCur:"THB"; homeMode();
    cur.fCur=S.localCur; cur.pCur=S.localCur; cur.cFrom=S.localCur; SEEN.clear(); seenReady=false; setTimeout(()=>seenReady=true,800);
    splitItems(); refreshPersonal(); renderAll(); window.scrollTo({top:0,behavior:"instant"}); });
  toast("🧳 "+(tripById(id).name||TX("הטיול"))+(id===activeTrip()?"":TX(" · מצב ארכיון")));
}

/* the trip starts on 12.11.2026 unless changed in settings */
const TRIP_START="2026-11-13";
/* the trip this app was first built for (its own defaults stay as they were) */
function isOurs(){ return S.people.some(p=>p.id==="yair")&&S.people.some(p=>p.id==="gali"); }
function tripStart(){ if(S.startDate) return S.startDate; if(TRIP_START&&curTrip==="t1"&&isOurs()) return TRIP_START; const ds=S.items.filter(it=>it.kind!=="transfer"&&locOf(it)!=="prep"&&it.date).map(it=>it.date).sort(); return ds[0]||null; }
function daysBetween(a,b){ const [y1,m1,d1]=a.split("-").map(Number),[y2,m2,d2]=b.split("-").map(Number); return Math.round((Date.UTC(y2,m2-1,d2)-Date.UTC(y1,m1-1,d1))/864e5); }
function streak(){
  const days=new Set([...S.items.filter(it=>it.kind!=="transfer").map(it=>it.date),...P.map(it=>it.date)]);
  let n=0, d=todayStr(); if(!days.has(d)){ const y=new Date(); y.setDate(y.getDate()-1); d=y.getFullYear()+"-"+String(y.getMonth()+1).padStart(2,"0")+"-"+String(y.getDate()).padStart(2,"0"); }
  while(days.has(d)){ n++; const [Y,M,D]=d.split("-").map(Number); const t=new Date(Y,M-1,D-1); d=t.getFullYear()+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+String(t.getDate()).padStart(2,"0"); }
  return n;
}
const SCENES={home:["ILS"],beach:["PHP","IDR","MYR","MVR","FJD","LKR","BND"],karst:["VND","LAK"],fuji:["JPY"],city:["SGD","HKD","KRW","CNY","TWD","MOP","AED","USD","EUR","GBP","CAD","AUD","NZD","QAR","OMR"],peaks:["NPR","BTN","KGS","UZS","KZT","MNT","GEL","AMD","CHF","ISK","NOK"],taj:["INR","PKR","BDT"]};
function sceneFor(c){ for(const k in SCENES) if(SCENES[k].includes(c)) return k; return "temple"; }
const PLACE={ILS:[32.08,34.78],THB:[13.75,100.5],VND:[21.03,105.85],LAK:[17.97,102.6],KHR:[11.56,104.92],MMK:[16.8,96.15],MYR:[3.14,101.69],SGD:[1.35,103.82],IDR:[-8.65,115.22],PHP:[14.6,120.98],JPY:[35.68,139.69],KRW:[37.57,126.98],CNY:[39.9,116.4],HKD:[22.3,114.17],TWD:[25.03,121.56],INR:[28.61,77.21],NPR:[27.7,85.32],LKR:[6.93,79.86],MVR:[4.18,73.51],BTN:[27.47,89.64],MNT:[47.92,106.92],USD:[40.71,-74.0],EUR:[48.86,2.35],GBP:[51.5,-0.12],AUD:[-33.87,151.21],AED:[25.2,55.27]};
/* the phone's own location, rounded to ~1 km and kept only on this phone (never uploaded); refreshed when the app opens */
let HERE=(()=>{ try{ const v=JSON.parse(load("trip-here")||"null"); return v&&isFinite(v.lat)&&isFinite(v.lng)?v:null; }catch(e){ return null; } })();
function hereNow(){ return HERE&&Date.now()-(HERE.at||0)<3*864e5 ? HERE : null; }
let hereAsked=0;
/* Location is asked for ONCE. After that it is read only if the phone already allows it (no repeated prompts);
   the "📍 איפה אנחנו?" button in the journey asks on purpose. */
async function geoState(){ try{ return (await navigator.permissions.query({name:"geolocation"})).state; }catch(e){ return "unknown"; } }
async function askHere(force){
  if(!navigator.geolocation) return; if(!force&&Date.now()-hereAsked<20*60e3) return;
  /* a place picked by hand wins over the phone's guess for a day */
  if(!force&&HERE&&HERE.manual&&Date.now()-(HERE.at||0)<864e5) return;
  if(!force){ const st=await geoState(); if(st==="denied") return; if(st!=="granted"){ if(load("trip-geo-asked3")) return; store("trip-geo-asked3","1"); } }
  hereAsked=Date.now();
  try{ navigator.geolocation.getCurrentPosition(p=>{
      const lat=Math.round(p.coords.latitude*100)/100, lng=Math.round(p.coords.longitude*100)/100;
      const moved=!HERE||Math.abs(HERE.lat-lat)>0.01||Math.abs(HERE.lng-lng)>0.01;
      const wasManual=HERE&&HERE.manual; HERE={lat,lng,at:Date.now()}; store("trip-here",JSON.stringify(HERE)); if((moved||wasManual)&&loaded){ renderHero(); if(window.FX) FX.autoTheme(); } if(hereOpen()) fillHere(); { const t=nearTown(lat,lng); if(t) recordTown(t,!!(force&&wasManual)); } if(force){ const t=nearTown(lat,lng), last=tripStops().slice(-1)[0]; toast("📍 "+(t?t.name+(last&&last.n===t.name?TX(" · כבר במסע, אין עצירה חדשה"):TX(" · נוספה למסע")):TX("לא מצאתי עיר מוכרת קרובה"))); } if(window.__mnTown){ const t=nearTown(lat,lng); if(t) window.__mnTown(t.name); window.__mnTown=null; }
    },e=>{ if(force) toast(e&&e.code===1?TX("📍 המיקום חסום. מאשרים בהגדרות: פרטיות ← שירותי מיקום ← אתרי ספארי"):TX("📍 לא הצלחתי למצוא מיקום כרגע")); },{enableHighAccuracy:false,maximumAge:force?60e3:30*60e3,timeout:20000}); }catch(e){}
}
setTimeout(askHere,1500);
document.addEventListener("visibilitychange",()=>{ if(document.visibilityState==="visible") askHere(); });
/* back in the app: the card is on today again */
document.addEventListener("visibilitychange",()=>{ if(document.visibilityState==="visible"&&sfDay){ sfDay=null; try{ renderSofar(); }catch(e){} } });
/* ================= the visa: days left in the country =================
   Days allowed are set once per country (the rules for an Israeli passport change, so they are asked, not guessed);
   the day of entry comes from the journey (the first day of the trip in that country), and can be changed.
   Kept with the trip, so both of you see it. */
function visaOf(c){ const T=tripById(curTrip)||{}; return (T.visa||{})[c]||null; }
function visaEntry(c){
  const v=visaOf(c); if(v&&v.entry) return {date:v.entry,auto:false};
  const st=tripStart(); if(!st) return null; const PC=placeCtx(); let first=null;
  /* a stop with no expenses of its own takes the country of the stop before it (or after) */
  const mj=PC.major.slice(); for(let i=0;i<mj.length;i++) if(!mj[i]) mj[i]=mj[i-1]||null; for(let i=mj.length-1;i>=0;i--) if(!mj[i]) mj[i]=mj[i+1]||null;
  for(const [d,k] of PC.own) if(mj[k]===c&&(!first||d<first)) first=d;
  if(!first) for(const it of S.items) if(it.kind!=="transfer"&&it.date>=st&&PC.effLoc(it)===c&&(!first||it.date<first)) first=it.date;
  if(!first&&c===S.localCur&&st<=todayStr()) first=st;
  return first?{date:first,auto:true}:null; }
function visaInfo(c){ const v=visaOf(c), e=visaEntry(c); if(!e) return null;
  /* allowed until a set date (an extension, a stamp with a date): that date is the last day, whatever the entry */
  if(v&&v.until&&/^\d{4}-\d{2}-\d{2}$/.test(v.until)) return {entry:e.date,auto:e.auto,days:Math.max(1,daysBetween(e.date,v.until)+1),last:v.until,until:true,left:daysBetween(todayStr(),v.until)};
  const days=v&&+v.days>0?+v.days:0; if(!days) return {entry:e.date,auto:e.auto,days:0};
  const last=dayAdd(e.date,days-1); return {entry:e.date,auto:e.auto,days,last,left:daysBetween(todayStr(),last)}; }
function visaChip(c){ const i=visaInfo(c), n=(CTRY[c]||"").split(" ").slice(1).join(" "); if(!i) return null;
  { const lv=leaveOf(c); if(lv&&(!i.days||daysBetween(todayStr(),lv)<i.left)){ const l=daysBetween(todayStr(),lv); if(l>=0) return [l===0?TX("🧳 היום יוצאים מ")+n:l===1?TX("🧳 מחר יוצאים מ")+n:TX("🧳 עוד ")+l+TX(" ימים ב")+n,l<=2]; } }
  if(!i.days) return [TX("🛂 ויזה ל")+n+"?",false];
  if(i.left<0) return [TX("⛔ חרגתם מהוויזה ב-")+(-i.left)+TX(" ימים"),true];
  if(i.left===0) return [TX("🛂 היום היום האחרון בוויזה!"),true];
  return [TX("🛂 עוד ")+i.left+" "+(i.left===1?TX("יום"):TX("ימים"))+TX(" בוויזה"),i.left<=7]; }
/* the day you leave a country, when you know it (not where to: that is often not known). Optional; kept with the trip */
function leaveOf(c){ const T=tripById(curTrip)||{}; const d=(T.leave||{})[c]; return d&&/^\d{4}-\d{2}-\d{2}$/.test(d)?d:""; }
/* after two weeks in a country with no visa and no leaving day: asked once, gently; "not yet" asks again in a week */
function leaveAsk(){
  if(!loaded||S.home||!canWrite||!CTRY[S.localCur]) return; const c=S.localCur; if(leaveOf(c)) return; const vi=visaInfo(c); if(!vi||vi.days) return;
  if(daysBetween(vi.entry,todayStr())<14) return; const k="trip-leaveask-"+c, t=+load(k)||0; if(Date.now()-t<7*864e5) return;
  setTimeout(()=>{ if(sheetOpen()||document.querySelector(".hist-bg")||Date.now()-(+load(k)||0)<7*864e5) return; store(k,String(Date.now())); const nm=(CTRY[c]||"").split(" ").slice(1).join(" ");
    toast(TX("🧳 יודעים בערך מתי יוצאים מ")+nm+TX("? לא חובה. עם תאריך תקבלו תזכורת על המזומן שנשאר"),TX("לרשום"),()=>openVisa(c,true),12000); },26000); }
function openVisa(c,toLeave){
  c=c||S.localCur; const n=(CTRY[c]||c).split(" ").slice(1).join(" ")||c; const v=visaOf(c)||{}; let leave=leaveOf(c); let days=+v.days||0; let entry=(visaEntry(c)||{}).date||todayStr(), entrySet=!!v.entry, until=v.until||"";
  const o=document.createElement("div"); o.className="hist-bg"; o.setAttribute("role","dialog"); o.setAttribute("aria-label",TX("ויזה"));
  const box=document.createElement("div"); box.className="hist"; o.appendChild(box); const close=()=>o.remove(); o.addEventListener("click",e=>{ if(e.target===o) close(); });
  const draw=()=>{ box.innerHTML="";
    const h=document.createElement("div"); h.className="hist-h"; const t=document.createElement("b"); t.textContent=TX("🛂 ויזה · ")+(CTRY[c]||n); const x=document.createElement("button"); x.type="button"; x.className="btn small"; x.textContent=TX("סגירה"); x.onclick=close; h.append(t,x); box.appendChild(h);
    const q=document.createElement("div"); q.className="hint"; q.textContent=TX("כמה ימים מותר לכם להיות ב")+n+"?"; box.appendChild(q);
    const sg=document.createElement("div"); sg.className="seg"; box.appendChild(sg);
    const opts=[[15,"15"],[30,"30"],[45,"45"],[60,"60"],[90,"90"]]; if(days&&!until&&!opts.some(o=>o[0]===days)) opts.push([days,String(days)]); opts.push(["x",TX("אחר…")],["u",TX("📅 עד תאריך")]);
    seg(sg,opts.map(o=>[String(o[0]),o[1]]),k=>k==="u"?!!until:(!until&&+k===days),k=>{
      if(k==="u"){ if(!until) until=dayAdd(entry,(days||30)-1); draw(); return; }
      if(k==="x"){ const a=parseInt(prompt(TX("כמה ימים?"),days||"30"),10); if(!(a>0)) return; k=String(Math.min(a,365)); } days=+k; until=""; draw(); });
    if(until){ const ul=document.createElement("label"); ul.className="j-lab"; const us=document.createElement("span"); us.textContent=TX("📅 מותר עד (כולל היום הזה)"); const ui=document.createElement("input"); ui.type="date"; ui.id="visaUntil"; ui.value=until;
      ui.onchange=()=>{ if(/^\d{4}-\d{2}-\d{2}$/.test(ui.value)){ until=ui.value; draw(); } }; ul.append(us,ui); box.appendChild(ul);
      days=Math.max(1,daysBetween(entry,until)+1); }
    const lab=document.createElement("label"); lab.className="j-lab"; const sp=document.createElement("span"); sp.textContent=TX("🛬 נכנסתם ב־")+(entrySet?"":TX(" (לפי המסלול)")); const inp=document.createElement("input"); inp.type="date"; inp.value=entry; inp.onchange=()=>{ if(/^\d{4}-\d{2}-\d{2}$/.test(inp.value)){ entry=inp.value; entrySet=true; draw(); } }; lab.append(sp,inp); box.appendChild(lab);
    const info=document.createElement("p"); info.className="here-now";
    if(days){ const last=until||dayAdd(entry,days-1), left=daysBetween(todayStr(),last), sd=x=>{ const [y,m,d]=x.split("-"); return +d+"."+(+m)+"."+y.slice(2); }; info.textContent=TX("יום אחרון: ")+sd(last)+" · "+(left>=0?TX("עוד ")+left+TX(" ימים"):TX("⛔ חרגתם ב-")+(-left)+TX(" ימים"))+TX(" · תזכורת שבוע לפני"); }
    else info.textContent=TX("בוחרים מספר ימים, והאפליקציה סופרת לאחור ומזכירה שבוע לפני.");
    box.appendChild(info);
    { const lb=document.createElement("label"); lb.className="j-lab"; lb.id="leaveBox"; const sp=document.createElement("span"); sp.textContent=TX("🧳 מתי יוצאים מ")+n+TX("? (לא חובה)");
      const li=document.createElement("input"); li.type="date"; li.id="visaLeave"; li.value=leave; li.min=entry; li.onchange=()=>{ leave=/^\d{4}-\d{2}-\d{2}$/.test(li.value)?li.value:""; draw(); };
      lb.append(sp,li); box.appendChild(lb);
      const ln=document.createElement("div"); ln.className="leave-row";
      const lt=document.createElement("small"); lt.className="hint"; lt.textContent= leave ? TX("תזכורת על המזומן שנשאר יומיים לפני") : TX("לא יודעים עדיין? בסדר. אפשר לרשום כשיודעים");
      ln.appendChild(lt);
      if(leave){ const nx=document.createElement("button"); nx.type="button"; nx.className="btn small"; nx.id="leaveClear"; nx.textContent=TX("עוד לא יודעים"); nx.onclick=()=>{ leave=""; draw(); }; ln.appendChild(nx); }
      box.appendChild(ln); }
    const tip=document.createElement("small"); tip.className="here-tip"; tip.textContent=TX("הכללים לדרכון ישראלי משתנים. כדאי לוודא באתר הרשמי של המדינה או אצל הקונסוליה, ולעדכן כאן אם הארכתם."); box.appendChild(tip);
    const row=document.createElement("div"); row.className="actions";
    const save=document.createElement("button"); save.type="button"; save.className="btn primary small"; save.textContent=TX("שמירה");
    save.onclick=async()=>{ const T=tripById(curTrip)||{}; const all={...(T.visa||{})}; all[c]= days ? {days,...(until?{until}:{}),...(entrySet?{entry}:{})} : null; if(!all[c]) delete all[c];
      const lv={...(T.leave||{})}; if(leave) lv[c]=leave; else delete lv[c]; if(!leave) store("trip-leaveask-"+c,String(Date.now()));
      const ok=await patchTrip(curTrip,{visa:all,leave:lv}); if(ok!==false){ if(T){ T.visa=all; T.leave=lv; } close(); renderHero(); toast(leave&&!days?TX("🧳 נשמר: יוצאים מ")+n+TX(" ב-")+shortDate(leave)+TX(" · תזכורת יומיים לפני"):days?(until?TX("🛂 נשמר: מותר עד ")+shortDate(until)+TX(" ב")+n:TX("🛂 נשמר: ")+days+TX(" ימים ב")+n):TX("🛂 הוויזה הוסרה")); } };
    row.appendChild(save);
    if(v.days||leaveOf(c)){ const del=document.createElement("button"); del.type="button"; del.className="btn small"; del.textContent=TX("הסרה"); del.onclick=()=>{ days=0; until=""; leave=""; save.onclick(); }; row.appendChild(del); }
    box.appendChild(row); };
  draw(); document.body.appendChild(o);
  if(toLeave) setTimeout(()=>{ const l=$("leaveBox"); if(l){ l.scrollIntoView({behavior:"smooth",block:"center"}); flash(l,"glow",900); } },120);
}
/* once a day, from a week before the last day */
/* ================= moving on: settle up before the border =================
   When the country changes (or the visa is about to end): who should pay whom to close the account,
   and how much cash of the old currency is still in the wallet. */
function settleHint(fromCur,toCur){
  if(!me) return null; const c=compute(), d=c.debts.find(x=>x.from===me||x.to===me);
  let cashLeft=0; try{ if(CASH.length) cashLeft=+(cashBalances()[fromCur]||0); }catch(e){}
  const parts=[]; if(d&&d.amt>conv(5,"ILS",showCur)) parts.push(d.to===me ? nm(d.from)+" "+g.owes(d.from)+TX(" לך ")+fmt(d.amt,showCur) : g.you(me)+" "+g.owes(me)+TX(" ל")+nm(d.to)+" "+fmt(d.amt,showCur));
  if(cashLeft>0.5) parts.push(TX("נשארו לך ")+fmt(cashLeft,fromCur)+TX(" במזומן"));
  if(!parts.length) return null;
  const n=(CTRY[toCur]||"").split(" ").slice(1).join(" ");
  return {text:"🧳 "+(n?TX("לפני שעוברים ל")+n+": ":TX("לפני שעוברים מדינה: "))+parts.join(" · "),debt:!!d};
}
function goSettle(){ goView&&view!=="shared"&&goView("shared"); setTimeout(()=>{ const b=document.querySelector("#debts .btn.nudge")||document.getElementById("debts"); if(b){ b.scrollIntoView({block:"center",behavior:"smooth"}); if(b.click&&b.classList.contains("btn")) setTimeout(()=>b.click(),450); } },300); }
function settleNudge(fromCur,toCur){ const h=settleHint(fromCur,toCur); if(!h) return;
  setTimeout(()=>toast(h.text,h.debt?TX("לסגירה"):null,h.debt?goSettle:null,12000),700); }
/* moving to another country: one small screen with what is left of the old one (cash, an open balance),
   then the stamp; what was picked here (an exchange, closing the balance) opens right after the stamp */
let afterStamp=null;
function crossTo(c){
  if(!CUR[c]||c===S.localCur) return;
  const from=S.localCur; let cash=0; try{ if(CASH.length) cash=+(cashBalances()[from]||0); }catch(e){}
  let debt=null; try{ const d=me?compute().debts.find(x=>x.from===me||x.to===me):null; if(d&&d.amt>conv(5,"ILS",showCur)) debt=d; }catch(e){}
  const go=then=>{ changeCountry(c,true); if(then){ afterStamp=then; setTimeout(()=>{ if(afterStamp&&!document.querySelector(".pass-cer")){ const f=afterStamp; afterStamp=null; f(); } },1400); } };
  if(!(cash>0.5)&&!debt){ go(); return; }
  const o=document.createElement("div"); o.className="hist-bg"; o.setAttribute("role","dialog"); o.setAttribute("aria-label",TX("מעבר גבול"));
  const box=document.createElement("div"); box.className="hist border-x"; o.appendChild(box); const close=()=>o.remove();
  o.addEventListener("click",e=>{ if(e.target===o) close(); });
  const h=document.createElement("div"); h.className="hist-h"; const t=document.createElement("b"); t.textContent=TX("🛂 עוברים ל")+PL(ctryName(c))+" "+ctryFlag(c); h.appendChild(t); box.appendChild(h);
  const line=txt=>{ const p=document.createElement("p"); p.className="bx-l"; p.textContent=txt; box.appendChild(p); };
  if(cash>0.5) line(TX("💵 נשארו לך ")+fmt(cash,from)+TX(" במזומן"));
  if(debt) line("⚖️ "+(debt.to===me ? nm(debt.from)+" "+g.owes(debt.from)+TX(" לך ")+fmt(debt.amt,showCur) : g.you(me)+" "+g.owes(me)+TX(" ל")+nm(debt.to)+" "+fmt(debt.amt,showCur)));
  const row=document.createElement("div"); row.className="actions";
  const btn=(txt,cls,id,fn)=>{ const b=document.createElement("button"); b.type="button"; b.className="btn small "+cls; b.id=id; b.textContent=txt; b.onclick=()=>{ buzz(6); close(); fn(); }; row.appendChild(b); return b; };
  let first=null;
  if(cash>0.5) first=btn(TX("💱 להחליף אותו ל")+(CUR[c].name||c),"primary","bxSwap",()=>go(()=>{ cur.cxF=from; cur.cxT=c; openAdd("shared"); sheetExchange(true);
    setTimeout(()=>{ const a=$("cxAmt"); if(a&&!a.value){ a.value=group(String(Math.round(cash*100)/100)); a.dispatchEvent(new Event("input",{bubbles:true})); } },160); }));
  if(debt){ const b=btn(TX("⚖️ לסגור חשבון"),first?"":"primary","bxSettle",()=>go(goSettle)); first=first||b; }
  btn(cash>0.5?TX("✓ להשאיר ולעבור"):TX("✓ לעבור"),"","bxGo",()=>go());
  box.appendChild(row);
  const cl=document.createElement("button"); cl.type="button"; cl.className="link bx-cancel"; cl.id="bxCancel"; cl.textContent=TX("ביטול, נשארים ב")+PL(ctryName(from)); cl.onclick=close; box.appendChild(cl);
  document.body.appendChild(o); setTimeout(()=>first&&first.focus(),50); }
function visaNudge(){ if(!loaded||S.home) return; const c=S.localCur, i=visaInfo(c); if(!i||!i.days||i.left>7) return; const k="trip-visa-"+c+"-"+todayStr(); if(load(k)) return; store(k,"1");
  const n=(CTRY[c]||"").split(" ").slice(1).join(" "), [y,m,d]=i.last.split("-");
  setTimeout(()=>toast(i.left<0?TX("⛔ חרגתם מהוויזה ב")+n+TX(" ב-")+(-i.left)+TX(" ימים"):TX("🛂 עוד ")+i.left+TX(" ימים לוויזה ב")+n+TX(" · יום אחרון ")+(+d)+"."+(+m),TX("פרטים"),()=>openVisa(c),9000),2500);
  /* the last three days: time to close the account and spend the cash */
  if(i.left<=3&&i.left>=0){ const h=settleHint(c,null); if(h) setTimeout(()=>toast(h.text,h.debt?TX("לסגירה"):null,h.debt?()=>{ const b=document.querySelector("#debts .btn.nudge"); if(b){ b.scrollIntoView({block:"center",behavior:"smooth"}); setTimeout(()=>b.click(),450); } }:null,12000),12500); } }
function renderHero(){
  const H=$("hero"); H.hidden= !loaded || view==="stats";
  if(H.hidden) return;
  H.dataset.scene=sceneFor(S.localCur);
  /* where the sky is: where the phone is (sunrise/sunset of the real place). Without location permission,
     the capital (or main hub) of the country whose currency is in use; Israel before the flight */
  { const h=hereNow(), L=h?[h.lat,h.lng]:(PLACE[S.localCur]||PLACE.ILS); H.dataset.lat=L[0]; H.dataset.lng=L[1]; H.dataset.where=h?"here":"capital";
    const b=$("heroHere"), nm=hereName(); b.textContent= nm ? "📍 "+nm+(h&&h.manual?" ✏️":"") : TX("📍 איפה אנחנו?"); b.classList.toggle("ask",!nm); }
  const k=S.localCur; const name=(CTRY[k]||CUR[k]?.name||k); const flag=name.split(" ")[0]; const country=CTRY[k]?name.slice(flag.length+1):name;
  $("heroFlag").textContent=CTRY[k]?flag:"🌏"; $("heroCountry").textContent=CTRY[k]?country:name;
  const st=tripStart(); const diff= st? daysBetween(st,todayStr()) : 0;
  if(st&&diff<0){ const left=-diff; const to=(CTRY[S.dest]||"").split(" ").slice(1).join(" "); $("heroDay").textContent= left===1?TX("מחר!"):TX("עוד ")+left; $("heroSince").textContent= (left===1?TX("טסים"):TX("ימים לטיסה"))+(to?TX(" ל")+to:"")+" ✈️"; }
  else { $("heroDay").textContent=TX("יום ")+(diff+1); $("heroSince").textContent=TX("לטיול"); }
  const C=$("heroChips"); C.innerHTML="";
  const chip=(txt,hot)=>{ const s=document.createElement("span"); s.textContent=txt; if(hot) s.className="hot"; C.appendChild(s); };
  /* the visa: days left in this country (tap to set) */
  if(!S.home&&CTRY[S.localCur]){ const vc=visaChip(S.localCur); if(vc){ const el=document.createElement("button"); el.type="button"; el.className="hero-visa"+(vc[1]?" hot":""); el.textContent=vc[0]; el.onclick=()=>{ buzz(5); openVisa(S.localCur); }; C.appendChild(el); } }
  $("heroChips").hidden=!$("heroChips").childElementCount;
  visaNudge(); cashNudge(); leaveAsk(); laterNudge();
  renderPassport();
}
/* leaving a country within two days (the visa's last day, or the day you set to leave in the route):
   how much of its money is still in the wallet. Once a day. */
function cashNudge(){
  if(!loaded||S.home||!CTRY[S.localCur]||S.localCur==="ILS") return; const c=S.localCur, today=todayStr(); let left=null;
  const v=visaInfo(c); if(v&&v.days&&v.left>=0&&v.left<=2) left=v.left;
  { const lv=leaveOf(c); if(lv){ const l=daysBetween(today,lv); if(l>=0&&l<=2&&(left===null||l<left)) left=l; } }
  const PC=placeCtx(); PC.stays.forEach((x,i)=>{ const xc=(x.c&&CTRY[x.c])?x.c:PC.major[i]; if(xc!==c||!x.e||x.d>today||x.e<today) return; const nx=PC.stays[i+1], nc=nx?((nx.c&&CTRY[nx.c])?nx.c:PC.major[i+1]):null; if(nc===c) return; const l=daysBetween(today,x.e); if(l>=0&&l<=2&&(left===null||l<left)) left=l; });
  if(left===null) return; const k="trip-cashnudge-"+c+"-"+today; if(load(k)) return; store(k,"1");
  const bal= me&&acct&&acctFor===me&&CASH.length ? (cashBalances()[c]||0) : null, nm=PL(ctryName(c));
  const when= left===0 ? TX("היום יוצאים מ")+nm : left===1 ? TX("מחר יוצאים מ")+nm : TX("עוד יומיים יוצאים מ")+nm;
  /* something left with someone (the passport at the motorbike rental) comes first: it cannot be left behind */
  const its= me&&acct&&acctFor===me ? itemsOpen() : [], itm= its.length ? TX(" · ⚠️ לא לשכוח: ")+its.map(x=>itemName(x)+(x.note?TX(" אצל ")+x.note:"")).join(", ") : "";
  const msg0= bal>0 ? "🧳 "+when+TX(". נשארו ")+fmt(bal,c)+TX(" במזומן: כדאי לבזבז או להחליף") : bal===null ? "🧳 "+when+TX(". כדאי לבדוק כמה ")+CUR[c].name+TX(" נשאר במזומן") : null;
  const msg= msg0 ? msg0+itm : itm ? "🧳 "+when+itm : null;
  if(!msg) return;
  setTimeout(()=>{ if(sheetOpen()) return; toast(msg,TX("לארנק"),()=>{ goView("personal"); setTimeout(()=>{ const w=$("cashCard"); if(w) w.scrollIntoView({behavior:"smooth",block:"center"}); },450); },11000); },17000);
}

/* ================= the passport in the top card: the stamp of the country you are in (its real entry day),
   and under it, faded, the country you came from (Israel for the first one) ================= */
const dPlus=(s,n)=>{ const [y,m,d]=s.split("-").map(Number); const t=new Date(Date.UTC(y,m-1,d+n)); return t.toISOString().slice(0,10); };
/* the countries of the trip in order, each with the day you entered and the last day there:
   the route (each stay's country) first, and on days the route says nothing, the country of that day's expenses */
function countryRuns(){
  const st=tripStart(), today=todayStr(); if(!st||st>today) return [];
  const PC=placeCtx(), byDay=new Map(), cnt=new Map();
  for(const it of S.items){ if(it.kind==="transfer"||!it.date||it.date<st||it.date>today) continue; const l=PC.effLoc(it); if(!CTRY[l]||l==="ILS") continue;
    const m=cnt.get(it.date)||{}; m[l]=(m[l]||0)+1; cnt.set(it.date,m); }
  for(const [d,m] of cnt) byDay.set(d,{c:Object.entries(m).sort((x,y)=>y[1]-x[1])[0][0],r:0});
  PC.stays.forEach((x,i)=>{ const c=(x.c&&CTRY[x.c])?x.c:PC.major[i]; if(!CTRY[c]||c==="ILS") return;
    const end=x.e||(PC.stays[i+1]?dPlus(PC.stays[i+1].d,-1):today); for(let d=x.d<st?st:x.d, k=0; d<=end&&d<=today&&k<800; d=dPlus(d,1), k++) byDay.set(d,{c,r:1}); });
  const runs=[];
  for(const d of [...byDay.keys()].sort()){ const v=byDay.get(d), r=runs[runs.length-1]; if(r&&r.c===v.c){ r.to=d; r.route=r.route||v.r; continue; } runs.push({c:v.c,from:d,to:d,route:!!v.r}); }
  /* one day of another country's expenses in the middle of a stay (no route to say so) is not a border crossing */
  for(let i=1;i<runs.length-1;i++){ const r=runs[i]; if(!r.route&&r.from===r.to&&runs[i-1].c===runs[i+1].c){ runs[i-1].to=runs[i+1].to; runs.splice(i,2); i--; } }
  if(runs.length) runs[0].from=st;   /* the first country: from the day you flew */
  /* where you are now: the currency in use, if the days have not shown it yet (today's own expenses already showing a new country win) */
  if(!S.home&&CTRY[S.localCur]&&S.localCur!=="ILS"&&(!runs.length||runs[runs.length-1].c!==S.localCur)&&!(runs.length>1&&runs[runs.length-1].from===today)) runs.push({c:S.localCur,from:runs.length?today:st,to:today,now:1});
  if(runs.length) runs[runs.length-1].to=today;
  return runs;
}
const INKS=["#1E4FA8","#0E7A55","#7A2BB5","#B45309","#0F766E","#4338CA"];
const RED="#C8102E";   /* the country you are in: always the red stamp */
function inkOf(c){ let h=0; for(const ch of String(c)) h=(h*31+ch.charCodeAt(0))%997; return INKS[h%INKS.length]; }
function ctryName(c){ const v=CTRY[c]||""; return v ? v.split(" ").slice(1).join(" ") : (CUR[c]?.name||c); }
function ctryFlag(c){ return (CTRY[c]||"🌏").split(" ")[0]; }
function stampDate(s){ const [y,m,d]=s.split("-"); return (+d)+"."+(+m)+"."+y.slice(2); }
const escX=t=>String(t).replace(/[&<>"]/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[ch]));
function passportData(){
  const st=tripStart(), today=todayStr(), home={c:"ILS",from:st,to:st,home:1};
  if(S.home||(st&&st>today)){ const to=CTRY[S.dest]?S.dest:null; return {soon:true,cur:to?{c:to,from:st}:null,prev:home,prevs:[home],runs:[]}; }
  const runs=countryRuns(); const cur=runs[runs.length-1]||null;
  /* every country before this one, like a real passport: Israel first, then each entry (the same country twice = two stamps) */
  const prevs=[home].concat(runs.slice(0,-1));
  return {cur,prev:prevs[prevs.length-1],prevs,runs};
}
/* where the earlier stamps go on the page: the latest one up top, the older ones around it, each with its own shape */
const SLOTS=[[104,46,14],[46,46,-12],[122,96,10],[118,154,-6],[44,156,12],[82,160,4],[76,30,-4]];
function oldStamp(r,k,n){
  const [x,y,rot]=SLOTS[k], ink=inkOf(r.c), nm=escX(PL(ctryName(r.c))), sz=k<2?(n>4?.88:1):.72, op=(k===0?.6:.42).toFixed(2), shape=["c","r","e"][(r.c.charCodeAt(0)+k)%3];
  const date=r.home? (r.from?stampDate(r.from)+" ✈":"✈") : stampDate(r.to)+" ✈";
  const fs=nm.length>7?8:10.5;
  let body;
  if(shape==="c") body='<circle cx="0" cy="0" r="25" fill="none" stroke="'+ink+'" stroke-width="2.2"/><circle cx="0" cy="0" r="19.5" fill="none" stroke="'+ink+'" stroke-width="1"/>';
  else if(shape==="r") body='<rect x="-30" y="-18" width="60" height="36" rx="5" fill="none" stroke="'+ink+'" stroke-width="2.2"/><rect x="-26" y="-14" width="52" height="28" rx="3" fill="none" stroke="'+ink+'" stroke-width=".8"/>';
  else body='<ellipse cx="0" cy="0" rx="31" ry="20" fill="none" stroke="'+ink+'" stroke-width="2.2"/><path d="M-22 5 H22" stroke="'+ink+'" stroke-width=".8"/>';
  return '<g class="ly" style="--i:'+(1+(k%2))+'"><g transform="translate('+x+' '+y+') rotate('+rot+') scale('+sz+')" opacity="'+op+'">'+body+
    '<text x="0" y="'+(shape==="e"?0:-1)+'" text-anchor="middle" font-weight="800" font-size="'+fs+'" fill="'+ink+'">'+nm+'</text>'+
    '<text x="0" y="'+(shape==="e"?13:10)+'" text-anchor="middle" font-weight="700" font-size="7" fill="'+ink+'">'+date+'</text></g></g>';
}
function passportSVG(d){
  const cur=d.cur, nmC=c=>escX(PL(ctryName(c)));
  /* the latest earlier stamp in the first slot; the ones before it in the next slots; the oldest drop off the page when it is full (all of them are in the passport) */
  const shown=d.prevs.slice(-SLOTS.length).reverse();
  const prevG=shown.map((r,k)=>oldStamp(r,k,shown.length)).reverse().join("");
  let curG='';
  if(cur){ const ink=RED, n=nmC(cur.c), fs=n.length>8?11:n.length>6?13:15;
    const soon=d.soon, lbl= soon ? TX("בקרוב") : TX("כניסה")+" · "+stampDate(cur.from);
    curG='<g class="ly cur" style="--i:3"><g class="stp" transform="rotate(-10 66 112)"'+(soon?' opacity=".7"':'')+'>'+
      '<circle class="ink" cx="66" cy="112" r="10" fill="'+ink+'" opacity="0"/>'+
      '<rect x="16" y="78" width="100" height="68" rx="8" fill="none" stroke="'+ink+'" stroke-width="3"'+(soon?' stroke-dasharray="6 4"':'')+'/>'+
      '<rect x="21" y="83" width="90" height="58" rx="5" fill="none" stroke="'+ink+'" stroke-width="1"/>'+
      '<text x="66" y="103" text-anchor="middle" font-size="15">'+ctryFlag(cur.c)+'</text>'+
      '<text x="66" y="122" text-anchor="middle" font-weight="800" font-size="'+fs+'" fill="'+ink+'">'+n+'</text>'+
      '<text x="66" y="135" text-anchor="middle" font-weight="700" font-size="8.5" fill="'+ink+'">'+escX(lbl)+'</text></g></g>'; }
  return '<g class="ly" style="--i:0"><g transform="rotate(-7 75 92)"><rect x="8" y="14" width="134" height="160" rx="10" fill="#F6F0DE"/><rect x="8" y="14" width="134" height="160" rx="10" fill="none" stroke="#D9CFB4" stroke-width="1.5"/><path d="M18 32 H132 M18 160 H132" stroke="#E5DCC2"/></g></g>'+prevG+curG;
}
function renderPassport(){
  const P=$("pstamp"); if(!P) return; const d=passportData(), cur=d.cur, prev=d.prev;
  const key=cur&&!d.soon ? cur.c+"|"+cur.from : "";
  const pk=d.prevs.map(r=>r.c+r.to).join(","); if(P.__key===key&&P.__prev===pk) return; P.__prev=pk;
  P.querySelector("svg").innerHTML=passportSVG(d);
  P.setAttribute("aria-label",cur? (d.soon? TX("הדרכון שלנו")+" · "+ctryName(cur.c)+" "+TX("בקרוב") : TX("הדרכון שלנו")+" · "+ctryName(cur.c)+", "+TX("כניסה")+" "+stampDate(cur.from)) : TX("הדרכון שלנו"));
  const first=P.__key===undefined; P.__key=key;
  /* a new country (or a new entry to it): the stamp comes down once, with a thud */
  if(key&&loaded){ const sk="trip-stamped-"+curTrip+"-"+key; if(!load(sk)){ store(sk,"1"); setTimeout(()=>stampSlam(true),first?900:250);
    /* you just left a country: its story is ready */
    if(prev&&!prev.home&&prev.to&&d.runs.length>1){ const days=daysBetween(prev.from,prev.to)+1;
      setTimeout(()=>{ if(sheetOpen()) return; toast(TX("🎬 הסיכום של ")+PL(ctryName(prev.c))+" ("+(days===1?TX("יום אחד"):days+TX(" ימים"))+TX(") מוכן"),TX("לצפייה"),()=>openRecap(prev.c,{from:prev.from,to:prev.to}),10000); },first?3200:2400); } } }
}
/* the passport as a picture, to send: the page with all its stamps, the countries and the days */
async function sharePassport(){
  const d=passportData(), W=1080, H=1350, c=document.createElement("canvas"); c.width=W; c.height=H; const x=c.getContext("2d");
  try{ await document.fonts.ready; }catch(e){}
  const gr=x.createLinearGradient(0,0,W,H); gr.addColorStop(0,"#2A1B6E"); gr.addColorStop(.6,"#5A3BE8"); gr.addColorStop(1,"#E83B7E"); x.fillStyle=gr; x.fillRect(0,0,W,H);
  x.fillStyle="rgba(255,255,255,.08)"; x.beginPath(); x.arc(150,130,300,0,Math.PI*2); x.fill();
  x.direction=EN?"ltr":"rtl"; x.textAlign="center"; x.fillStyle="#fff";
  x.font="800 64px Assistant, sans-serif"; x.fillText(TX("🛂 הדרכון שלנו"),W/2,130);
  x.font="600 40px Assistant, sans-serif"; x.fillStyle="rgba(255,255,255,.85)"; x.fillText(S.trip||TX("הטיול שלנו"),W/2,195);
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 180" width="660" height="792" font-family="Assistant, Arial, sans-serif">'+passportSVG(d)+'</svg>';
  try{ const img=new Image(); img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg); await img.decode(); x.save(); x.shadowColor="rgba(10,4,40,.45)"; x.shadowBlur=40; x.shadowOffsetY=18; x.drawImage(img,(W-660)/2,235,660,792); x.restore(); }catch(e){}
  const runs=d.runs, days=runs.length?daysBetween(tripStart(),todayStr())+1:0, n=new Set(runs.map(r=>r.c)).size;
  x.fillStyle="#fff"; x.font="64px sans-serif"; x.fillText(["🇮🇱"].concat(runs.map(r=>ctryFlag(r.c))).join(" ➜ ").slice(0,120),W/2,1130);
  x.font="700 46px Assistant, sans-serif"; x.fillText(n+" "+(n===1?TX("מדינה"):TX("מדינות"))+(days?" · "+days+TX(" ימים"):""),W/2,1215);
  let blob=null; try{ blob=await new Promise(r=>c.toBlob(r,"image/png")); }catch(e){}
  if(!blob){ toast(TX("השליחה נכשלה")); return; }
  const file=new File([blob],"passport.png",{type:"image/png"});
  try{ if(navigator.canShare&&navigator.canShare({files:[file]})){ await navigator.share({files:[file],title:TX("הדרכון שלנו")}); return; } }catch(e){ if(e&&e.name==="AbortError") return; }
  const u=URL.createObjectURL(file); const l=document.createElement("a"); l.href=u; l.download="passport.png"; document.body.appendChild(l); l.click(); l.remove(); setTimeout(()=>URL.revokeObjectURL(u),4000);
}
/* the passport page of the trip book: every stamp, with its towns */
function bookPassport(){ const d=passportData(), st=tripStart(); const list=[{c:"ILS",from:st,home:1}].concat(d.runs); if(list.length<2) return "";
  return '<section class="bk-pass"><h2>'+escX(TX("🛂 הדרכון שלנו"))+'</h2><div class="bk-stamps">'+list.map((r,i)=>{ const ink= i===list.length-1&&!r.home ? RED : inkOf(r.c), days=r.home?0:daysBetween(r.from,r.to)+1;
    const sub= r.home ? TX("יציאה")+" · "+stampDate(r.from) : TX("כניסה")+" · "+stampDate(r.from)+" – "+stampDate(r.to)+" · "+(days===1?TX("יום אחד"):days+TX(" ימים"));
    const towns=runTowns(r).map(t=>escX(PL(t.n))).join(" · ");
    return '<div class="bk-stamp'+(r.home?' home':'')+'" style="color:'+ink+';border-color:'+ink+';transform:rotate('+(((i*37)%13)-6)+'deg)"><b>'+ctryFlag(r.c)+' '+escX(PL(ctryName(r.c)))+'</b><small>'+escX(sub)+'</small>'+(towns?'<small class="tw">📍 '+towns+'</small>':'')+'</div>'; }).join("")+'</div></section>'; }
/* the towns of one country stay: the small stamps under it in the passport */
function runTowns(r){ if(r.home||r.soon) return []; const PC=placeCtx();
  return PC.stays.map((x,i)=>({x,c:(x.c&&CTRY[x.c])?x.c:PC.major[i]})).filter(o=>o.c===r.c&&o.x.d<=r.to&&(o.x.e||r.to)>=r.from).map(o=>({n:o.x.n,d:o.x.d<r.from?r.from:o.x.d})); }
/* a new country: the passport comes up big in the middle, the stamp comes down hard, ink flies, and it goes back to its place */
function stampCeremony(){
  const d=passportData(); if(!d.cur||d.soon||calm()||document.querySelector(".pass-cer")) return false; const c=d.cur.c;
  const o=document.createElement("div"); o.className="pass-cer"; o.setAttribute("role","dialog"); o.setAttribute("aria-label",TX("חותמת חדשה בדרכון"));
  const card=document.createElement("div"); card.className="pc-card"; card.innerHTML='<svg viewBox="0 0 150 180" class="pc-svg" font-family="Assistant, Arial, sans-serif" aria-hidden="true">'+passportSVG(d)+'</svg>';
  const n=new Set(d.runs.map(r=>r.c)).size, t=document.createElement("div"); t.className="pc-txt";
  const b=document.createElement("b"); b.textContent=TX("ברוכים הבאים ל")+PL(ctryName(c))+" "+ctryFlag(c);
  const s=document.createElement("small"); s.textContent=TX("כניסה · ")+stampDate(d.cur.from)+" · "+(n<=1?TX("המדינה הראשונה בטיול"):TX("המדינה ה-")+n+TX(" בטיול")); t.append(b,s); card.appendChild(t);
  const ink=document.createElement("canvas"); ink.className="pc-ink"; o.append(ink,card); document.body.appendChild(o);
  let gone=false; const end=()=>{ if(gone) return; gone=true; o.classList.add("out"); setTimeout(()=>{ o.remove(); stampSlam(false,true); if(afterStamp){ const f=afterStamp; afterStamp=null; setTimeout(f,350); } },480); };
  o.addEventListener("click",end); setTimeout(end,3600);
  requestAnimationFrame(()=>requestAnimationFrame(()=>o.classList.add("in")));
  setTimeout(()=>{ const g=card.querySelector(".cur"); if(g) g.classList.add("slam"); },480);
  setTimeout(()=>{ buzz([28,40,18]); sound("stamp"); o.classList.add("hit"); const st=card.querySelector(".cur .stp"), r=st?st.getBoundingClientRect():card.getBoundingClientRect();
    const col=(st&&st.querySelector("[stroke]")&&st.querySelector("[stroke]").getAttribute("stroke"))||RED; inkSplash(ink,r.left+r.width/2,r.top+r.height/2,col); },480+330);
  return true; }
function inkSplash(cv,cx,cy,col){ const dpr=Math.min(2,devicePixelRatio||1), W=innerWidth, H=innerHeight; cv.width=W*dpr; cv.height=H*dpr; const x=cv.getContext("2d"); x.scale(dpr,dpr);
  const drops=[]; for(let i=0;i<46;i++){ const a=Math.random()*Math.PI*2, v=120+Math.random()*420; drops.push({x:cx,y:cy,vx:Math.cos(a)*v,vy:Math.sin(a)*v-80,r:1+Math.random()*3.6,life:1}); }
  const blots=[]; for(let i=0;i<7;i++){ const a=Math.random()*Math.PI*2, dd=40+Math.random()*70; blots.push({x:cx+Math.cos(a)*dd,y:cy+Math.sin(a)*dd*.8,r:1.5+Math.random()*4}); }
  let last=performance.now(), t0=last;
  const tick=t=>{ const dt=Math.min(.033,(t-last)/1000); last=t; const age=(t-t0)/1000; x.clearRect(0,0,W,H); x.fillStyle=col;
    for(const b of blots){ x.globalAlpha=Math.max(0,.75-age*.25); x.beginPath(); x.arc(b.x,b.y,b.r,0,Math.PI*2); x.fill(); }
    for(const p of drops){ p.vy+=700*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.vx*=.98; p.life-=dt*1.1; if(p.life<=0) continue; x.globalAlpha=Math.max(0,p.life); x.beginPath(); x.arc(p.x,p.y,p.r,0,Math.PI*2); x.fill(); }
    x.globalAlpha=1; if(age<2.6&&cv.isConnected) requestAnimationFrame(tick); };
  requestAnimationFrame(tick); }
function stampSlam(big,after){
  if(big&&!after&&stampCeremony()) return;
  const P=$("pstamp"); const g=P&&P.querySelector(".cur"); if(!g||calm()) return;
  g.classList.remove("slam"); void g.getBoundingClientRect(); g.classList.add("slam"); setTimeout(()=>g.classList.remove("slam"),900);
  if(after){ setTimeout(()=>{ buzz(8); },200); return; }
  setTimeout(()=>{ buzz(big?[16,40,10]:12); sound("stamp"); const H=$("hero"); if(H&&big){ H.classList.remove("thud"); void H.offsetWidth; H.classList.add("thud"); setTimeout(()=>H.classList.remove("thud"),400); } },big?330:200);
}
/* the whole passport: every country of the trip, its stamp, when you came in and how long you stayed */
function openPassport(){
  const d=passportData(), today=todayStr(); const o=document.createElement("div"); o.className="hist-bg"; o.setAttribute("role","dialog"); o.setAttribute("aria-label",TX("הדרכון שלנו"));
  const box=document.createElement("div"); box.className="hist pass"; o.appendChild(box);
  const head=document.createElement("div"); head.className="hist-h"; const t=document.createElement("b"); t.textContent=TX("🛂 הדרכון שלנו"); const x=document.createElement("button"); x.type="button"; x.className="btn small"; x.textContent=TX("סגירה"); head.append(t,x); box.appendChild(head);
  const close=()=>o.remove(); x.onclick=close; o.addEventListener("click",e=>{ if(e.target===o) close(); });
  const grid=document.createElement("div"); grid.className="pass-grid"; box.appendChild(grid);
  const st=tripStart(); const list=[{c:"ILS",from:st,home:1}].concat(d.runs);
  if(d.soon&&d.cur) list.push({c:d.cur.c,from:st,soon:1});
  list.forEach((r,i)=>{ const cell=document.createElement("div"); cell.className="pass-s"+(r.home?" home":"")+(r.soon?" soon":""); cell.style.setProperty("--ink",i===list.length-1&&!r.home?RED:inkOf(r.c)); cell.style.setProperty("--rot",((i*37)%17-8)+"deg");
    const n=document.createElement("b"); n.textContent=ctryFlag(r.c)+" "+PL(ctryName(r.c));
    const s=document.createElement("small");
    if(r.home) s.textContent=r.from?TX("יציאה")+" · "+stampDate(r.from)+" ✈":TX("יציאה");
    else if(r.soon) s.textContent=TX("בקרוב");
    else { const days=daysBetween(r.from,r.to)+1, last=i===list.length-1; s.textContent=TX("כניסה")+" · "+stampDate(r.from)+(last?" · "+TX("עכשיו"):" – "+stampDate(r.to))+" · "+(days===1?TX("יום אחד"):days+TX(" ימים")); }
    cell.append(n,s);
    const towns=runTowns(r); if(towns.length){ const tw=document.createElement("div"); tw.className="pass-t"; for(const t of towns){ const e=document.createElement("span"); e.textContent="📍 "+PL(t.n)+" · "+stampDate(t.d).slice(0,-3); tw.appendChild(e); } cell.appendChild(tw); }
    if(!r.home&&!r.soon){ const b=document.createElement("button"); b.type="button"; b.className="pass-go"; b.textContent=TX("🎬 סיכום"); b.onclick=()=>{ close(); openRecap(r.c,{from:r.from,to:r.to}); }; cell.appendChild(b); }
    grid.appendChild(cell); });
  if(!d.runs.length&&!d.soon){ const e=document.createElement("p"); e.className="hint"; e.textContent=TX("החותמות מתמלאות מהמסלול ומההוצאות. \"📍 איפה אנחנו?\" מוסיף יעד."); box.appendChild(e); }
  else { const e=document.createElement("p"); e.className="hint"; e.textContent=TX("תאריך הכניסה לפי המסלול, ואם אין, לפי ההוצאה הראשונה במדינה. תיקון תאריכים: \"✏️ היעדים שלנו\" בגרפים."); box.appendChild(e); }
  const sh=document.createElement("button"); sh.type="button"; sh.className="btn primary block"; sh.textContent=TX("📤 שיתוף הדרכון"); sh.onclick=()=>{ buzz(8); sharePassport(); }; box.appendChild(sh);
  document.body.appendChild(o);
}

/* the time of day an expense was logged, in the place it was logged (minutes after midnight), and that day */
const TOD=new Map();
function todOf(it){ const k=(it.createdAt||0)+"|"+(it.tz||""); if(TOD.has(k)) return TOD.get(k); let r=null;
  try{ if(it.createdAt){ const p=new Intl.DateTimeFormat("en-CA",{timeZone:it.tz||undefined,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(it.createdAt)); const g=t=>(p.find(x=>x.type===t)||{}).value;
    r={day:g("year")+"-"+g("month")+"-"+g("day"),min:(+g("hour"))*60+(+g("minute"))}; } }catch(e){}
  TOD.set(k,r); return r; }
/* how much today will come to: spent so far + the average of what was still spent after this hour on the last days.
   Nights paid ahead (spread) count from the morning. An expense logged on another day than its own is taken as spread over its day. */
function dayEstimate(sofar,pFilter,sumFor){
  const td=todayStr(), st=tripStart(); if(!st||st>=td) return null;
  const now=new Date(), nowMin=now.getHours()*60+now.getMinutes(), left=1-nowMin/1440;
  const days=[]; for(let i=1;i<=14;i++){ const d=dayAdd(td,-i); if(d<st) break; days.push(d); } if(days.length<2) return null;
  let rest=0;
  for(const d of days){
    rest+=sumFor(it=>pFilter(it)&&it.date===d&&!it._part&&(()=>{ const t=todOf(it); return t&&t.day===d&&t.min>nowMin; })());
    rest+=left*sumFor(it=>pFilter(it)&&it.date===d&&!it._part&&(()=>{ const t=todOf(it); return !t||t.day!==d; })()); }
  return {value:sofar+rest/days.length,rest:rest/days.length};
}
let insIdx=0, insTimer=null;
function insights(){
  const out=[]; const td=todayStr(); const sh=spreadAll(S.items.filter(it=>it.kind!=="transfer"&&locOf(it)!=="prep"));
  const byDay={}; for(const it of sh){ byDay[it.date]=(byDay[it.date]||0)+spend(it); }
  const days=Object.keys(byDay).filter(d=>d!==td); const avg=days.length? days.reduce((s,d)=>s+byDay[d],0)/days.length : 0;
  const today=byDay[td]||0;
  if(false&&avg>0&&today>0){ const diff=(today-avg)/avg; out.push(diff<=-.1?["👏",TX("היום הוצאתם ")+fmt(today,showCur)+", "+Math.round(-diff*100)+TX("% פחות מהממוצע היומי")]:diff>=.1?["🧭",TX("היום כבר ")+fmt(today,showCur)+", "+Math.round(diff*100)+TX("% מעל הממוצע היומי (")+fmt(avg,showCur)+")"]:["🎯",TX("היום בדיוק בקצב: ")+fmt(today,showCur)+TX(", כמו הממוצע היומי")]); }
  else if(false) out.push(["☀️",""]);
  const ym=thisMonth(), cats={}; let tot=0; for(const it of sh){ if(monthOf(it)!==ym) continue; const v=spend(it); cats[catKey(it)]=(cats[catKey(it)]||0)+v; tot+=v; }
  const top=Object.entries(cats).sort((x,y)=>y[1]-x[1])[0]; if(top&&tot>0) out.push([catName(top[0]).split(" ")[0],TX("הכי הרבה החודש הולך על ")+catName(top[0]).split(" ").slice(1).join(" ")+": "+Math.round(top[1]/tot*100)+TX("% מההוצאות")]);
  const week=sh.filter(it=>daysBetween(it.date||td,td)<7).length; if(week>0) out.push(["✍️",week+TX(" הוצאות נרשמו השבוע. ככה המאזן תמיד מדויק")]);
  const c=compute(); if(me&&!c.debts.length&&sh.length) out.push(["🤝",TX("אתם מאוזנים. אף אחד לא חייב כלום")]);
  return out;
}
function renderInsight(){
  const I=$("insight"); const list=(loaded&&view==="shared")?insights():[]; I.hidden=!list.length; if(!list.length) return;
  const [ico,txt]=list[insIdx%list.length]; $("insIco").textContent=ico; $("insTxt").textContent=txt;
  clearInterval(insTimer); if(list.length>1) insTimer=setInterval(()=>{ insIdx++; const L=insights(); if(!L.length) return; const [i2,t2]=L[insIdx%L.length]; $("insIco").textContent=i2; $("insTxt").textContent=t2; flash(I,"swap",400); },7000);
}
$("heroPlace").onclick=()=>$("localBtn").click();
$("pstamp").onclick=()=>{ stampSlam(false); setTimeout(openPassport,calm()?0:420); };
/* ---- where are we: the phone's location, or a city and country picked by hand ---- */
function hereName(){ const h=hereNow(); if(!h) return ""; if(h.name) return h.name; try{ const t=nearTown(h.lat,h.lng); return t?t.name:""; }catch(e){ return ""; } }
function hereOpen(){ const s=$("hereSheet"); return s&&!s.hidden; }
async function fillHere(){
  const h=hereNow(), st=await geoState(), nm=hereName();
  $("hereNowTxt").textContent= h ? (h.manual?TX("✏️ נבחר ידנית: "):TX("📡 לפי הטלפון: "))+(nm||TX("מקום לא מוכר"))+(h.manual&&h.ctry&&CTRY[h.ctry]?" · "+CTRY[h.ctry]:"") : st==="denied" ? TX("📵 המיקום חסום בטלפון הזה. מאשרים בהגדרות ← פרטיות ← שירותי מיקום ← אתרי ספארי ← \"בעת השימוש ביישום\"") : TX("עוד אין מיקום בטלפון הזה");
  const sel=$("hereCtry"); if(!sel.options.length){ for(const [k,v] of Object.entries(CTRY).sort((a,b)=>a[1].split(" ").slice(1).join(" ").localeCompare(b[1].split(" ").slice(1).join(" "),"he"))){ const o=document.createElement("option"); o.value=k; o.textContent=v; sel.appendChild(o); }
    const dl=$("hereTowns"); for(const t of TOWNS){ const o=document.createElement("option"); o.value=t[0]; dl.appendChild(o); } }
  sel.value= h&&h.ctry&&CTRY[h.ctry] ? h.ctry : CTRY[S.localCur] ? S.localCur : "THB";
  $("hereCity").value= nm.replace(/^ליד /,"");
}
async function setHereManual(city,ctry){
  city=(city||"").trim().slice(0,40); if(!city){ toast(TX("✏️ כותבים שם של עיר")); $("hereCity").focus(); return; }
  const t=TOWNS.find(x=>x[0]===city), P=PLACE[ctry];
  /* a known town has its own spot; another city is put at its country's main city (enough for sunset) */
  const lat= t ? t[1] : P ? P[0] : HERE ? HERE.lat : 13.75, lng= t ? t[2] : P ? P[1] : HERE ? HERE.lng : 100.5;
  HERE={lat,lng,at:Date.now(),manual:true,name:city,ctry}; store("trip-here",JSON.stringify(HERE));
  closeSheet("hereSheet"); renderHero(); if(window.FX) FX.autoTheme();
  await recordTown({name:city,lat,lng},true);
  if(ctry!==S.localCur&&canWrite&&!S.home&&CUR[ctry]&&CTRY[ctry]){ toast(TX("📍 עכשיו ב")+city); setTimeout(()=>crossTo(ctry),500); }
  else toast(TX("📍 עכשיו ב")+city);
}
$("heroHere").onclick=()=>{ buzz(5); fillHere(); openSheet("hereSheet"); };
$("hereClose").onclick=()=>closeSheet("hereSheet");
$("hereGps").onclick=()=>{ buzz(6); askHere(true); };
$("hereSave").onclick=()=>setHereManual($("hereCity").value,$("hereCtry").value);
$("hereCity").addEventListener("keydown",e=>{ if(e.key==="Enter"){ e.preventDefault(); $("hereSave").click(); } });


/* a tap that lands just outside a small pill (in the gap or the padding around it) goes to the nearest one */
function nearTap(box,sel){ box.addEventListener("click",e=>{ if(e.target.closest(sel)) return;
  let best=null,bd=1e9; for(const b of box.querySelectorAll(sel)){ const r=b.getBoundingClientRect(); if(!r.width) continue;
    const dx=Math.max(r.left-e.clientX,0,e.clientX-r.right), dy=Math.max(r.top-e.clientY,0,e.clientY-r.bottom), d=Math.hypot(dx,dy); if(d<bd){ bd=d; best=b; } }
  if(best&&bd<=12) best.click(); }); }
nearTap($("sofar").querySelector(".sf-top"),"#sfSeg button");
nearTap($("showin"),".chip,.curbtn"); nearTap($("sfShow"),".chip,.curbtn");
/* ---- "so far": spent until now, for the trip / this month / today ---- */
/* ================= the jar of the day: a coin for every bit spent, up to a line at the daily average =================
   Coins drop in as you spend; tilt the phone and they slide, shake it and they jump (after one tap allows the motion
   sensor on iPhone). Past the line the glass turns amber, far past it red. Midnight: an empty jar. Asleep when still. */
const JAR={c:null,coins:[],key:"",n:0,g:{x:0,y:1},raf:0,still:0,motion:false,asked:false,state:"",sym:"฿"};
function jarGeom(){ const W=84,H=108; return {W,H,L:9,R:W-9,T:24,B:H-7,r:5.4}; }
function jarCap(){ const G=jarGeom(); return Math.floor((G.R-G.L)*(G.B-G.T)*0.8/(Math.PI*G.r*G.r)); }
function renderJar(show,spent,avg,day){
  const cv=$("sfJar"), box=$("sofar"); if(!cv) return; cv.hidden=!show; box.classList.toggle("has-jar",!!show); if(!show){ jarStop(); return; }
  if(JAR.c!==cv){ JAR.c=cv; const G=jarGeom(), dpr=Math.min(3,window.devicePixelRatio||1); cv.width=G.W*dpr; cv.height=G.H*dpr; cv.style.width=G.W+"px"; cv.style.height=G.H+"px"; cv.getContext("2d").setTransform(dpr,0,0,dpr,0,0);
    cv.onclick=()=>{ buzz(8); jarShake(1); };
    jarAskMotion(); }
  const cap=jarCap(), full=avg>0?avg*1.4:Math.max(spent,1)*2, n=spent>0?Math.max(1,Math.min(cap,Math.round(spent/full*cap))):0;
  JAR.state= avg>0&&spent>avg*1.4 ? "red" : avg>0&&spent>avg ? "amber" : ""; JAR.line= avg>0 ? 1/1.4 : 0; JAR.sym=(CUR[showCur]&&CUR[showCur].sym)||"";
  cv.setAttribute("aria-label",TX("צנצנת היום: ")+fmt(spent,showCur)+(avg>0?TX(" מתוך ממוצע של ")+fmt(avg,showCur)+TX(" ליום"):""));
  const key=day+"|"+showCur;
  if(key!==JAR.key){ JAR.key=key; JAR.coins=[]; jarFill(n,true); }
  else if(n>JAR.coins.length){ const add=n-JAR.coins.length; jarFill(add,false); if(!calm()){ setTimeout(()=>{ sound(add>2?"coins":"coin"); },260); } }
  else if(n<JAR.coins.length){ JAR.coins.sort((a,b)=>a.y-b.y).splice(0,JAR.coins.length-n); }
  jarRun();
}
/* settled: built up in rows from the bottom; new: dropped in from the neck */
function jarFill(k,settled){ const G=jarGeom(), per=Math.floor((G.R-G.L)/(G.r*2)); let row=0,col=0;
  if(settled){ for(let i=0;i<k;i++){ const off=(row%2)*G.r; JAR.coins.push({x:G.L+G.r+off+col*G.r*2+(Math.random()-.5),y:G.B-G.r-row*G.r*1.75,vx:0,vy:0,t:Math.random()*6}); col++; if(col>=per-(row%2)){ col=0; row++; } }
    for(let i=0;i<90;i++) jarStep(1/60,true); return; }
  for(let i=0;i<k;i++) JAR.coins.push({x:G.L+G.r+Math.random()*(G.R-G.L-G.r*2),y:G.T-14-i*11,vx:(Math.random()-.5)*40,vy:60,t:Math.random()*6}); JAR.still=0; }
function jarStep(dt,quiet){ const G=jarGeom(), cs=JAR.coins, r=G.r, g=900; let mv=0;
  for(const c of cs){ c.px=c.x; c.py=c.y; c.vx+=JAR.g.x*g*dt; c.vy+=JAR.g.y*g*dt; c.vx*=.992; c.vy*=.992; c.x+=c.vx*dt; c.y+=c.vy*dt; }
  for(let it=0;it<4;it++){
    for(let i=0;i<cs.length;i++){ const a=cs[i];
      for(let j=i+1;j<cs.length;j++){ const b=cs[j], dx=b.x-a.x, dy=b.y-a.y, d2=dx*dx+dy*dy; if(d2>=4*r*r||d2===0) continue;
        const d=Math.sqrt(d2), o=(2*r-d)/2, nx=dx/d, ny=dy/d; a.x-=nx*o; a.y-=ny*o; b.x+=nx*o; b.y+=ny*o;
        const rv=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny; if(rv<0){ const im=-(1.25)*rv/2; a.vx-=im*nx; a.vy-=im*ny; b.vx+=im*nx; b.vy+=im*ny; } }
      if(a.x<G.L+r){ a.x=G.L+r; a.vx=Math.abs(a.vx)*.3; } if(a.x>G.R-r){ a.x=G.R-r; a.vx=-Math.abs(a.vx)*.3; }
      if(a.y>G.B-r){ a.y=G.B-r; a.vy=-Math.abs(a.vy)*.25; a.vx*=.9; } if(a.y<G.T-40&&a.vy<0){ a.y=G.T-40; a.vy=0; }
      /* the rounded bottom corners */
      for(const cx of [G.L+10,G.R-10]){ const cy=G.B-10, ex=a.x-cx, ey=a.y-cy; if(ey>0&&((cx<G.W/2&&ex<0)||(cx>G.W/2&&ex>0))){ const dd=Math.hypot(ex,ey), lim=10-r; if(dd>lim&&lim>0){ a.x=cx+ex/dd*lim; a.y=cy+ey/dd*lim; a.vx*=.5; a.vy*=.5; } } } } }
  /* how far the coins really moved (a coin resting on others keeps some speed that the pile cancels) */
  for(const c of cs){ mv=Math.max(mv,(Math.abs(c.x-c.px)+Math.abs(c.y-c.py))/dt); c.t+=(c.vx)*dt*.05; }
  return mv; }
function jarDraw(){ const cv=JAR.c; if(!cv) return; const x=cv.getContext("2d"), G=jarGeom(); x.clearRect(0,0,G.W,G.H);
  const dark=document.documentElement.dataset.theme==="dark", st=JAR.state, edge= st==="red"?"#EF4444":st==="amber"?"#F59E0B":dark?"rgba(196,181,253,.55)":"rgba(108,75,255,.42)";
  const body=()=>{ x.beginPath(); x.moveTo(G.L-3,G.T-6); x.lineTo(G.L-3,G.B-8); x.quadraticCurveTo(G.L-3,G.B+3,G.L+8,G.B+3); x.lineTo(G.R-8,G.B+3); x.quadraticCurveTo(G.R+3,G.B+3,G.R+3,G.B-8); x.lineTo(G.R+3,G.T-6); };
  body(); x.fillStyle= st==="red"?"rgba(239,68,68,.10)":st==="amber"?"rgba(245,158,11,.10)":dark?"rgba(255,255,255,.06)":"rgba(108,75,255,.05)"; x.fill();
  /* the line at the daily average */
  if(JAR.line){ const y=G.B-(G.B-G.T)*JAR.line; x.save(); x.setLineDash([3,3]); x.strokeStyle=dark?"rgba(255,255,255,.45)":"rgba(30,22,64,.35)"; x.lineWidth=1; x.beginPath(); x.moveTo(G.L-1,y); x.lineTo(G.R+1,y); x.stroke(); x.restore(); }
  for(const c of JAR.coins.slice().sort((a,b)=>a.y-b.y)){ const gr=x.createRadialGradient(c.x-1.8,c.y-2,.5,c.x,c.y,G.r); gr.addColorStop(0,"#FFF3B0"); gr.addColorStop(.45,"#FFCB2E"); gr.addColorStop(1,"#C98A00");
    x.beginPath(); x.arc(c.x,c.y,G.r,0,Math.PI*2); x.fillStyle=gr; x.fill(); x.lineWidth=.8; x.strokeStyle="rgba(140,90,0,.75)"; x.stroke();
    x.beginPath(); x.arc(c.x,c.y,G.r-1.8,0,Math.PI*2); x.strokeStyle="rgba(255,248,200,.7)"; x.lineWidth=.6; x.stroke();
    if(JAR.sym&&JAR.sym.length<=2){ x.save(); x.translate(c.x,c.y); x.rotate(Math.sin(c.t)*.5); x.fillStyle="rgba(130,80,0,.85)"; x.font="800 6px system-ui,sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText(JAR.sym,0,.4); x.restore(); } }
  /* glass on top: the outline, a shine, the neck and the lid */
  body(); x.lineWidth=2; x.strokeStyle=edge; x.stroke();
  x.beginPath(); x.moveTo(G.L+3,G.T+4); x.lineTo(G.L+3,G.B-14); x.strokeStyle="rgba(255,255,255,.55)"; x.lineWidth=2.2; x.lineCap="round"; x.stroke();
  const lg=x.createLinearGradient(0,G.T-20,0,G.T-8); lg.addColorStop(0,"#8B6CFF"); lg.addColorStop(1,"#6C4BFF");
  x.beginPath(); x.roundRect(G.L-6,G.T-19,G.R-G.L+12,11,4); x.fillStyle=st==="red"?"#EF4444":st==="amber"?"#F59E0B":lg; x.fill();
  x.fillStyle="rgba(255,255,255,.35)"; x.fillRect(G.L-2,G.T-17,G.R-G.L+4,2); }
function jarRun(){ if(calm()){ for(let i=0;i<120;i++) jarStep(1/60,true); jarDraw(); return; } JAR.age=0; if(JAR.raf) return; JAR.still=0;
  let last=performance.now();
  const tick=t=>{ const dt=Math.min(1/30,(t-last)/1000)||1/60; last=t; const mv=jarStep(dt); jarDraw();
    if(mv<6) JAR.still++; else JAR.still=0;
    if(JAR.still>45||++JAR.age>60*12||!JAR.c||JAR.c.hidden||document.hidden){ JAR.raf=0; return; } JAR.raf=requestAnimationFrame(tick); };
  JAR.raf=requestAnimationFrame(tick); }
function jarStop(){ if(JAR.raf) cancelAnimationFrame(JAR.raf); JAR.raf=0; }
function jarShake(p){ for(const c of JAR.coins){ c.vx+=(Math.random()-.5)*220*p; c.vy-=(80+Math.random()*160)*p; } jarRun(); }
/* the phone's tilt moves the coins; a shake makes them jump.
   Listening costs nothing and asks nothing: the sensor's permission is the app's own (iPhone asks once, on a tap anywhere,
   the same one that tilts the balance card), and once it is allowed the events simply start to arrive here too. */
function jarAskMotion(){ if(JAR.motion) return; JAR.motion=true;
  const onScreen=()=>{ const c=JAR.c; if(!c||c.hidden||document.hidden) return false; const r=c.getBoundingClientRect(); return r.bottom>0&&r.top<innerHeight; };
  addEventListener("deviceorientation",e=>{ if(e.gamma==null||e.beta==null) return;
    /* where "down" is on the phone's own screen: from the two tilt angles, then turned with the screen when it is sideways */
    const b=e.beta*Math.PI/180, g=e.gamma*Math.PI/180, sx=Math.sin(g)*Math.cos(b), sy=Math.sin(b);
    let ang=0; try{ ang=(screen.orientation&&typeof screen.orientation.angle==="number")?screen.orientation.angle:(+window.orientation||0); }catch(x){}
    const a=ang*Math.PI/180, X=sx*Math.cos(a)+sy*Math.sin(a), Y=-sx*Math.sin(a)+sy*Math.cos(a);
    /* the lid stays shut: upside down, the coins only lean on the side */
    const ny0=Math.max(.15,Y), m=Math.hypot(X,ny0)||1, nx=X/m, ny=ny0/m;
    if(Math.abs(nx-JAR.g.x)+Math.abs(ny-JAR.g.y)>.04){ JAR.g={x:nx,y:ny}; if(onScreen()) jarRun(); } },{passive:true});
  let lastShake=0; addEventListener("devicemotion",e=>{ const a=e.acceleration; if(!a) return; const m=Math.hypot(a.x||0,a.y||0,a.z||0); if(m>14&&Date.now()-lastShake>350&&onScreen()){ lastShake=Date.now(); jarShake(Math.min(2,m/14)); sound("coins"); buzz(6); } },{passive:true}); }
let sfDay=null;   /* the day the "today" tab shows: null is today; an earlier day to see what it cost */
const SFK=window.DEEP?"trip-sf-new":"trip-sf";   /* the paper look opens on today */
let sfScope=(()=>{ const d=window.DEEP?"day":"trip"; try{ return localStorage.getItem(SFK)||d; }catch(e){ return d; } })();
function sfDays(scope){
  const td=todayStr(); if(scope==="day") return 1;
  const st=tripStart(); const from= scope==="month" ? (st&&st.slice(0,7)===td.slice(0,7)&&st>td.slice(0,7)+"-01" ? st : td.slice(0,7)+"-01") : st;
  if(!from||from>td) return 0;
  return Math.round((new Date(td+"T12:00")-new Date(from+"T12:00"))/864e5)+1;
}
function renderSofar(){
  const box=$("sofar"); const personal= view==="personal"&&!!me;
  const locked= personal && !(acct&&acctFor===me);
  box.hidden= !loaded || view==="stats" || locked || !S.items.length&&!personal;
  if(box.hidden) return;
  const td=todayStr(), ym=thisMonth();
  /* long stays spread over their nights: the card counts each night on its day, up to today */
  const SI=spreadAll(S.items), SP=personal?spreadAll(PT()):[], SMS=personal||me?spreadAll(myShareItems()):[];
  /* the place you are in now: what it has cost so far, every visit (an expense marked with a town counts there) */
  const stays=tripStops(), ownD=stayDays(stays), townAt=d=>{ const k=ownD.get(d); return k!=null?stays[k].n:""; };
  const onTripNow= tripStart()&&tripStart()<=td, town= onTripNow ? townAt(td) : "", townOfIt=it=>it.town||townAt(it.date||"");
  /* the destination is two places, shown one at a time: the town you are in and the country it is in */
  const ctry= onTripNow&&!S.home&&CTRY[S.localCur] ? S.localCur : "", ctryName= ctry ? CTRY[ctry].split(" ").slice(1).join(" ") : "";
  let place=load("trip-sf-place")||"town"; if(place==="town"&&!town) place="country"; if(place==="country"&&!ctry) place="town";
  const here= place==="town" ? town : ctryName;
  const tabs=[["trip",TX("הטיול")],...(town||ctry?[["town",TX("היעד")]]:[]),["month",TX("החודש")],["day",TX("היום")]]; if(window.DEEP) tabs.sort((a,b)=>["day","month","town","trip"].indexOf(a[0])-["day","month","town","trip"].indexOf(b[0]));
  /* the saved choice stays; until the places have loaded the card shows the trip */
  const scope= sfScope==="town"&&!here ? "trip" : sfScope;
  /* the day tab can go back: yesterday, last week, any day of the trip. An earlier day never looks like today:
     the tab shows its date, the card turns amber and says "not today"; going to another tab or back into the app returns to today */
  const dayMin=tripStart()||"", dayX= sfDay&&sfDay<td&&(!dayMin||sfDay>=dayMin) ? sfDay : td, past=dayX!==td;
  const dm=x=>{ const [,m,d]=x.split("-"); return +d+"."+(+m); };
  seg($("sfSeg"),tabs.map(t=>t[0]==="day"&&past?["day","📅 "+dm(dayX)]:t),v=>v===scope,v=>{ if(v!==sfScope) sfDay=null; sfScope=v; try{ localStorage.setItem(SFK,v); }catch(e){} renderSofar(); });
  box.classList.toggle("past",scope==="day"&&past);
  { const nav=$("sfDay"); nav.hidden= scope!=="day";
    if(scope==="day"){ const go=d=>{ buzz(4); sfDay= !d||d>=td ? null : d; renderSofar(); };
      { const L=$("sfDayL"); L.innerHTML=""; const tg=document.createElement("small"); tg.className="sfd-tag "+(past?"old":"now");
        const ago=daysBetween(dayX,td); tg.textContent= past ? (ago===1?TX("⏪ לא היום · אתמול"):TX("⏪ לא היום · לפני ")+ago+TX(" ימים")) : TX("● היום · עכשיו");
        const dt=document.createElement("span"); dt.textContent=new Date(dayX+"T12:00").toLocaleDateString(LOC,{weekday:"long",day:"numeric",month:"long"}); L.append(tg,dt); }
      $("sfPrev").disabled= !!dayMin&&dayX<=dayMin; $("sfPrev").onclick=()=>go(dayAdd(dayX,-1));
      $("sfNext").disabled= !past; $("sfNext").onclick=()=>go(dayAdd(dayX,1));
      $("sfToday").hidden= !past; $("sfToday").onclick=()=>go(null);
      const I=$("sfDayI"); I.max=td; if(dayMin) I.min=dayMin; I.value=dayX; I.onchange=()=>{ if(/^\d{4}-\d{2}-\d{2}$/.test(I.value)) go(I.value); }; } }
  const stT=tripStart();
  const PC=placeCtx();
  /* the town is always taken out of its country's expenses, so it can never cost more than the country */
  const kNow=PC.own.get(td), townCtry=(kNow!=null&&PC.major[kNow])||ctry;
  const inCtry=(it,c)=> PC.effLoc(it)===c;
  const onTownDays=it=> it.town ? it.town===town : PC.stays.some((x,i)=>x.n===town&&PC.stayOf(it)===i);
  const inPlace=it=> place==="town" ? onTownDays(it)&&(!townCtry||inCtry(it,townCtry)) : inCtry(it,ctry);
  /* what happened on the town's days but is not counted there (marked another country, or before the trip) */
  const leftOut= scope==="town"&&place==="town" ? [...SI.filter(it=>it.kind!=="transfer"),...(personal?SP:[])].filter(it=>onTownDays(it)&&!inPlace(it)) : [];
  { const ps=$("sfPlace"); ps.hidden= scope!=="town"; if(scope==="town") seg(ps,[...(town?[["town","🏙️ "+town]]:[]),...(ctry?[["country",CTRY[ctry]]]:[])],v=>v===place,v=>{ store("trip-sf-place",v); renderSofar(); }); }
  const inScope=it=> scope==="trip" ? true : scope==="town" ? inPlace(it) : scope==="month" ? monthOf(it)===ym : it.date===dayX;
  const V=it=>spend(it);
  /* days in the place: the town's own days on the journey; for the country, every day from the first one there until today */
  let townDays=0; if(place==="town") townDays=[...ownD].filter(([,k])=>stays[k].n===town).length;
  else { let f=[...SI,...(personal?SP:[])].filter(it=>it.kind!=="transfer"&&inPlace(it)).map(it=>it.date).filter(Boolean).sort()[0]; if(f&&stT&&f<stT) f=stT; townDays= f&&f<=td ? daysBetween(f,td)+1 : 0; }   /* a booking made before the trip doesn't add days */
  const days= scope==="town" ? townDays : sfDays(scope);
  const R=$("sfRow"); R.innerHTML="";
  /* money cells roll to their new value like the big number (also on a currency switch); counts are plain text */
  const cell=(val,label,sw)=>{ const d=document.createElement("div"); const b=document.createElement("b"); b.className="num"; const key="sfc"+R.children.length;
    if(typeof val==="number") money(b,val,showCur,key); else { b.textContent=val; MONEY.delete(key); } const l=document.createElement("span");
    if(sw){ const i=document.createElement("i"); i.className="sw"; i.style.background=sw; l.appendChild(i); } l.appendChild(document.createTextNode(label)); d.append(b,l); R.appendChild(d); };
  const st=tripStart();
  const daysCell=()=>{ if(st&&st>td){ cell(String(Math.round((new Date(st+"T12:00")-new Date(td+"T12:00"))/864e5)),TX("ימים לטיסה")); }
    else if(days>0) cell(String(days),scope==="day"?TX("יום"):scope==="town"?TX("ימים ב")+here:(scope==="month"?TX("ימים החודש"):TX("ימים בטיול")));
    else if(false){ cell(String(Math.round((new Date(st+"T12:00")-new Date(td+"T12:00"))/864e5)),TX("ימים לטיסה")); }
    else cell("—",TX("ימים")); };
  /* averages count only what was spent on the trip itself, not flights and insurance bought before it */
  const onTrip=it=> PC.effLoc(it)!=="prep";
  const preTrip= !!st && st>td;
  const dd=(a,b)=>Math.round((new Date(b+"T12:00")-new Date(a+"T12:00"))/864e5)+1;
  const pre=it=>!onTrip(it);
  /* before the flight: average of the preparations, counted from the first one */
  const firstPrep=[...SI.filter(x=>x.kind!=="transfer"),...(personal?SP:[])].filter(pre).map(x=>x.date||td).sort()[0];
  const prepDays= firstPrep&&firstPrep<=td ? dd(firstPrep,td) : 0;
  /* third column, by the tab: trip = per day, month = per month, today = per day with today against it */
  let jarSpent=0, jarAvg=0;
  const avgCell=(total,sumFor)=>{
    const pFilter= preTrip ? pre : onTrip, pDays= preTrip ? prepDays : sfDays("trip"), pStart= preTrip ? firstPrep : st;
    jarSpent=total;
    if(!pDays){ daysCell(); return; }
    const daily=sumFor(pFilter)/pDays, tail= preTrip ? TX(" בהכנות") : ""; if(!preTrip) jarAvg= scope==="day"&&pDays>1 ? (sumFor(pFilter)-sumFor(it=>pFilter(it)&&inScope(it)))/(pDays-1) : daily;   /* the jar: the other days' average, so the day does not move its own line */
    let val=daily, label=TX("ממוצע ליום")+tail, badge=null;
    if(scope==="month"){
      val=daily*30.44; label=(pDays>=30?TX("ממוצע לחודש"):TX("קצב לחודש"))+tail;
      const ms=td.slice(0,7)+"-01", from= pStart&&pStart>ms ? pStart : ms;
      if(pStart&&pStart<ms&&daily>0){ const rate=sumFor(it=>inScope(it)&&pFilter(it))/dd(from,td); const pct=Math.round((rate-daily)/daily*100);
        badge=[pct>0?"up":"down", pct===0?TX("החודש בדיוק בקצב"):TX("החודש ")+(pct>0?"▲ ":"▼ ")+Math.abs(pct)+"%"]; }
    } else if(scope==="town"){
      /* per day in this place, against the trip's own average, in money */
      const tDaily= days>0 ? total/days : 0; label=TX("ממוצע ליום ב")+here; val=tDaily;
      if(daily>0&&total>0&&pDays>days){ const diff=tDaily-daily; badge= Math.abs(diff)<0.5 ? ["",TX("בדיוק כמו בטיול")] : [diff>0?"up":"down",(diff>0?"▲ ":"▼ ")+fmt(Math.max(1,Math.round(Math.abs(diff))),showCur)+TX(" מהממוצע בטיול")]; }
    } else if(scope==="day"&&past){
      label=TX("ממוצע ליום")+tail;
      if(daily>0){ const diff=total-daily; badge= Math.abs(diff)/daily<0.03 ? ["",TX("כמו הממוצע")] : [diff>0?"up":"down",(diff>0?"▲ ":"▼ ")+fmt(Math.max(1,Math.round(Math.abs(diff))),showCur)+TX(" מהממוצע")]; }
    } else if(scope==="day"&&pDays>=2&&daily>0){
      const prev=(sumFor(pFilter)-sumFor(it=>pFilter(it)&&inScope(it)))/(pDays-1);
      const est= preTrip ? null : dayEstimate(total,pFilter,sumFor);
      if(est){
        /* today: what is already spent, plus what usually still goes out from this hour until the night (the last two weeks) */
        val=est.value; label=TX("הערכה להיום");
        const diff=est.value-prev; badge= prev>0&&Math.abs(diff)/prev<0.03 ? ["",TX("כמו הממוצע")] : [diff>0?"up":"down",(diff>0?"▲ ":"▼ ")+fmt(Math.max(1,Math.round(Math.abs(diff))),showCur)+TX(" מהממוצע")];
      } else {
        /* too few days to know how a day goes: the daily average as it stands with today in it, and how much today moved it */
        label=TX("בקצב הזה, ממוצע ליום")+tail; const diff=daily-prev;
        badge= total===0 ? ["",TX("היום עוד כלום")] : Math.abs(diff)<0.5 ? ["",TX("היום בדיוק בקצב")] : [diff>0?"up":"down",TX("היום ")+(diff>0?TX("העלה "):TX("הוריד "))+fmt(Math.max(1,Math.round(Math.abs(diff))),showCur)];
      }
    }
    const d=document.createElement("div"); const bb=document.createElement("b"); bb.className="num"; money(bb,val,showCur,"sfc"+R.children.length);
    const l=document.createElement("span"); l.textContent=label; if(label.length>14) l.className="lwrap"; d.append(bb,l);
    if(badge){ const t=document.createElement("em"); t.className="sf-delta "+badge[0]; t.textContent=badge[1]; d.appendChild(t); }
    R.appendChild(d);
  };
  const flightNote= preTrip ? TX(" · ✈️ עוד ")+(dd(td,st)-1)+TX(" ימים לטיסה") : "";
  const scopeWord= scope==="trip" ? TX("בטיול") : scope==="town" ? TX("ב")+here : scope==="month" ? TX("ב")+monthName(ym,true).split(" ")[0] : past ? (dayX===dayAdd(td,-1)?TX("אתמול"):TX("ב-")+shortDate(dayX)) : TX("היום");
  const pastDay= scope==="day"&&past;
  if(!personal){
    const its=SI.filter(it=>it.kind!=="transfer"&&inScope(it));
    const total=its.reduce((a,it)=>a+V(it),0);
    const mine= me ? its.reduce((a,it)=>a+V(it)*(sharesOf(it)[me]||0),0) : 0;
    const paid= me ? its.reduce((a,it)=>a+V(it)*paidShare(it,me),0) : 0;
    $("sfKick").textContent=(scope==="town"||pastDay?TX("הוצאנו "):TX("הוצאנו עד עכשיו "))+scopeWord;
    money($("sfBig"),total,showCur,"sf");
    const all2=SI.filter(it=>it.kind!=="transfer");
    const partsNote=(()=>{ if(scope!=="day") return ""; const ps=its.filter(x=>x._of&&x._parts); if(!ps.length) return ""; return " · "+ps.slice(0,2).map(x=>TX("🗓️ כולל ")+fmt(V(x),showCur)+TX(" מ\"")+(x.desc||TX("הוצאה"))+TX("\" (יום ")+x._part+TX(" מתוך ")+x._parts+")").join(" · "); })();
    $("sfSub").textContent=( its.length ? nExp(nUniq(its))+(scope!=="day"&&days>0?" · "+(days===1?TX("יום אחד"):days+TX(" ימים")):"") : (pastDay?TX("לא נרשמו הוצאות ביום הזה"):scope==="day"?TX("עוד לא נרשמו הוצאות היום"):TX("עוד לא נרשמו הוצאות")) )+partsNote+flightNote;
    $("sfBar").hidden=true;
    { const ah= scope==="trip"||scope==="month" ? spreadAhead(S.items.filter(it=>it.kind!=="transfer")) : 0; if(ah>0.5) $("sfSub").textContent+=TX(" · 🗓️ עוד ")+fmt(ah,showCur)+TX(" שולם מראש לימים הבאים"); }
    if(me){ cell(mine,TX("החלק שלך")); cell(paid,TX("שילמת")); avgCell(total,f=>all2.filter(f).reduce((a,it)=>a+V(it),0)); }
    else { cell(String(its.length),TX("הוצאות")); daysCell(); avgCell(total,f=>all2.filter(f).reduce((a,it)=>a+V(it),0)); }
    R.hidden=false;
  } else {
    const own=SP.filter(it=>inScope(it)).reduce((a,it)=>a+V(it),0);
    const tog=SMS.filter(it=>inScope(it)).reduce((a,it)=>a+V(it),0);
    const all=own+tog;
    $("sfKick").textContent=(scope==="town"||pastDay?TX("הוצאת "):TX("הוצאת עד עכשיו "))+scopeWord;
    money($("sfBig"),all,showCur,"sf");
    const partsNoteP=(()=>{ if(scope!=="day") return ""; const ps=[...SP,...SMS].filter(x=>x._of&&x._parts&&inScope(x)); if(!ps.length) return ""; const by=new Map(); for(const x of ps){ const o=by.get(x._of)||{x,v:0}; o.v+=V(x); by.set(x._of,o); } return " · "+[...by.values()].slice(0,2).map(o=>TX("🗓️ כולל ")+fmt(o.v,showCur)+TX(" מ\"")+(o.x.desc||TX("הוצאה"))+TX("\" (יום ")+o.x._part+TX(" מתוך ")+o.x._parts+")").join(" · "); })();
    $("sfSub").textContent=( all>0 ? TX("לבד + החלק שלך במשותף")+(scope!=="day"&&days>0?" · "+(days===1?TX("יום אחד"):days+TX(" ימים")):"") : (pastDay?TX("לא נרשמו הוצאות ביום הזה"):scope==="day"?TX("עוד אין הוצאות היום"):TX("עוד אין הוצאות")) )+partsNoteP+flightNote;
    const bar=$("sfBar"); bar.hidden=!(all>0);
    if(all>0){ $("sfBarA").style.width=(own/all*100)+"%"; $("sfBarB").style.width=(tog/all*100)+"%"; }
    cell(own,TX("לבד"),"#14B8A6"); cell(tog,TX("ביחד"),"linear-gradient(135deg,#6C4BFF,#FF4D8D)");
    avgCell(all,f=>SP.filter(f).reduce((a,it)=>a+V(it),0)+SMS.filter(f).reduce((a,it)=>a+V(it),0));
  }
  if(window.DEEP){ const own=acct&&acctFor===me; try{ DEEP.sofar({personal,scope,past,today:td,day:dayX,ym,here,scopeWord,days,shared:SI.filter(it=>it.kind!=="transfer"),mine:own?spreadAll(PT()):null,part:me?SMS:[],inScope,onTrip,pre,preTrip,pDays:preTrip?prepDays:sfDays("trip")}); }catch(e){ console.error(e); } }
  else try{ renderJar(scope==="day"&&!preTrip,jarSpent,jarAvg,dayX); }catch(e){ console.error(e); }
  /* a tap on the note lists what was left out and why, so a gap is never a mystery */
  { const sub=$("sfSub"); let n=sub.parentNode.querySelector(".sf-left"); if(!leftOut.length){ if(n) n.remove(); }
    else { if(!n){ n=document.createElement("button"); n.type="button"; n.className="sf-left"; sub.after(n); }
      n.textContent="ⓘ "+(nUniq(leftOut)===1?TX("הוצאה אחת"):nUniq(leftOut)+TX(" הוצאות"))+TX(" מהימים האלה לא נספרות כאן");
      n.onclick=()=>{ buzz(5); toast(leftOut.slice(0,6).map(it=>(it.desc||TX("הוצאה"))+" "+fmt(V(it),showCur)+TX(" · מסומנת ")+locName(PC.effLoc(it))).join(" • ")+(leftOut.length>6?" • …":"")+TX(" — אפשר לשנות מדינה בעריכת ההוצאה"),null,null,9000); }; } }
  { const bb=$("sfBud"), r= personal ? budgetCalc() : null; bb.hidden=!r;
    if(r){ bb.querySelector(".t").textContent= r.left<0 ? TX("עברת את התקציב ב-")+fmt(-r.left,r.cur) : TX("נשארו ")+fmt(r.left,r.cur)+TX(" מהתקציב");
      { const W=worthCalc(r); bb.querySelector(".w").textContent= W.cash.length||W.depW>0.004 ? ((W.depW>0.004?(W.cash.length?TX("· עם המזומן והפיקדון "):TX("· עם הפיקדון ")):TX("· עם המזומן "))+fmt(W.total,W.cur)).replace(/^·\s*/,"") : ""; }
      { const rw=runwayCalc(r), el=bb.querySelector(".rw"); el.hidden=!(rw&&rw.days!=null); if(rw&&rw.days!=null) el.textContent=TX("⏳ בקצב הזה הכסף מספיק לעוד כ-")+rw.days.toLocaleString("en-US")+TX(" ימים")+runwayLong(rw.days)+TX(" · עד ")+rw.until; }
      bb.querySelector("i").style.width=Math.round((1-r.pct)*100)+"%"; bb.classList.toggle("warn",r.left>=0&&r.left<r.amount*0.15); bb.classList.toggle("over",r.left<0); } }
  /* the personal screen has no other card with the currency switch now */
  const sh=$("sfShow"); sh.hidden=!personal; if(personal) showinRow(sh);
}
/* ================= where is my money =================
   Bank (what is left of the budget), the cash in each currency, what was paid ahead and not used yet
   (the rest of a hotel), and the account with the others: what you really have, right now. */
function renderMoney(){
  const card=$("moneyCard"); if(!card) return; const on= view==="personal"&&me&&acct&&acctFor===me; card.hidden=!on; if(!on) return;
  const C=showCur, R=$("moneyRows"); R.innerHTML=""; let total=0;
  const row=(ic,t,v,sub,neutral,noNum)=>{ const d=document.createElement("div"); d.className="money-row"; const a=document.createElement("span"); a.textContent=ic+" "+t; const b=document.createElement("b"); b.className="num"+(v<0?" minus":""); b.textContent=noNum?"":(v<0?"−":"")+fmt(Math.abs(v),C); d.append(a,b); if(sub){ const s=document.createElement("small"); s.textContent=sub; d.appendChild(s); } R.appendChild(d); if(!neutral) total+=v; };
  const r=budgetCalc();
  if(r) row("🏦",TX("בבנק (מה שנשאר מהתקציב)"),conv(r.left,r.cur,C));
  else row("🏦",TX("בבנק"),0,TX("עוד לא הוגדר תקציב · מגדירים בכרטיס התקציב, ואז רואים כאן כמה נשאר"),true);
  let bal={}; try{ bal=CASH.length?cashBalances():{}; }catch(e){}
  const cash=Object.entries(bal).filter(([,v])=>v>0.004).sort((a,b)=>conv(b[1],b[0],C)-conv(a[1],a[0],C));
  for(const [c,v] of cash) row("💵",TX("מזומן · ")+(CUR[c]?.name||c),conv(v,c,C),c!==C?fmt(v,c):"");
  /* cash paid in a currency the wallet never had: not money you hold, just a hint to record where it came from */
  const missing=Object.entries(bal).filter(([,v])=>v<-0.004);
  if(missing.length) row("💵",TX("שולם במזומן בלי רישום בארנק"),0,missing.map(([c,v])=>fmt(-v,c)).join(" · ")+TX(" · מוסיפים בארנק \"מזומן מהבית\" כדי שיסתדר"),true);
  if(!cash.length) row("💵",TX("מזומן בארנק"),0,TX("אין מזומן רשום · מוסיפים משיכה או מזומן מהבית בארנק"),true);
  /* deposits: my money waiting with someone until it comes back */
  { const ds=depOpen(); if(ds.length) row("🔒",TX("פיקדונות שמחכים לך"),ds.reduce((a,d)=>a+conv(d.left,d.x.cur,C),0),ds.map(d=>(d.x.note||TX("פיקדון"))+" "+fmt(d.left,d.x.cur)).join(" · ")); }
  /* refunds on the way: shown, but not in the total until they arrive */
  { const rs=refOpen(); if(rs.length) row("📥",TX("מגיע לך בחזרה"),rs.reduce((a,d)=>a+conv(d.left,d.x.cur,C),0),rs.map(d=>(d.x.note||TX("החזר"))+" "+fmt(d.left,d.x.cur)).join(" · ")+TX(" · לא בסה״כ עד שמתקבל"),true); }
  { const its=itemsOpen(); if(its.length) row("🛂",its.map(x=>itemName(x)+(x.note?TX(" אצל ")+x.note:"")).join(" · "),0,TX("לא לשכוח לקחת בחזרה"),true,true); }
  /* paid ahead, not used yet: my part of what is spread over days still to come */
  const mine=[...P.filter(x=>!x._pfx&&!x.offTrip),...myShareItems()], ahead=spreadAhead(mine);
  if(ahead>0.5){ const names=[...new Set(mine.filter(x=>spreadN(x)>1&&dayAdd(x.spread.from||x.date,spreadN(x)-1)>todayStr()).map(x=>x.desc||TX("הוצאה")))].slice(0,3).join(", ");
    row("🗓️",TX("שולם מראש ועוד לא נוצל"),ahead,names?names+TX(" · הימים שעוד לא עברו"):""); }
  /* the account with the others */
  if(me&&active().length>1){ const c=compute(); const my=(c.bal||{})[me]||0; const d=c.debts.filter(x=>x.from===me||x.to===me);
    const sub=d.map(x=>x.to===me?nm(x.from)+" "+g.owes(x.from)+TX(" לך ")+fmt(x.amt,C):g.you(me)+" "+g.owes(me)+TX(" ל")+nm(x.to)+" "+fmt(x.amt,C)).join(" · ");
    if(Math.abs(my)>0.004) row("🤝",my>0?TX("מגיע לך מהשותפים"):TX("מגיע ממך לשותפים"),my,sub); else row("🤝",TX("החשבון עם השותפים"),0,TX("מאוזן, אף אחד לא חייב"),true); }
  $("moneyTotal").textContent=fmt(total,C);
  $("moneyNote").textContent= r ? TX("התקציב לפי מה שהזנת ועדכוני הבנק · המזומן לפי הארנק · הכול ב")+(CUR[C]?.name||C)+TX(" בשער של היום") : "";
}
function renderAll(){
  if(!showPick&&loaded) showCur=showDefault();
  syncCardFees(); applyG(); if(loaded&&!window.__mornT){ window.__mornT=setTimeout(()=>{ window.__mornT=0; morning(); checkMedals(); setTimeout(()=>weekly(false),document.querySelector(".morning")?3600:200); },900); } renderHero(); renderInsight(); renderSofar();
  { const arch=loaded&&curTrip!==activeTrip(); $("tripNote").hidden=!arch; if(arch) $("tripNoteTxt").textContent=TX("🗂️ אתם צופים בטיול ")+(S.trip||TX("קודם"))+TX(" מהארכיון"); }
  requestAnimationFrame(()=>{ watchReveal(); renderMini(); onScroll(); });
  renderHeader();
  if(view==="stats"){ renderStats(); }
  else if(view==="personal"&&me){ renderPersonal(); }
  else { renderTicket(); renderConv(); renderForm(); renderLedger(); renderLater(); }
  /* shared screen: the balance ("who owes whom") comes first, right under the trip card, and the spending summary after it */
  if(!window.DEEP){ const t=$("ticket"), sf=$("sofar"), lb=$("laterBox"); if(view==="shared"&&!sf.hidden){ if(lb){ if(t.nextElementSibling!==lb||lb.nextElementSibling!==sf){ sf.before(t); t.after(lb); } } else if(t.nextElementSibling!==sf) sf.before(t); } else if(t.parentNode!==$("viewShared")) $("viewShared").prepend(t);
    /* what is still to pay sits right under the balance */
    if(lb&&t.parentNode===$("viewShared")&&t.nextElementSibling!==lb) t.after(lb); }
  $("form").hidden=!canWrite || !$("addSlot").contains($("form"));
  /* the big "new expense" card only until the first expense: after that the + in the bar does the same */
  $("addCtaBtn").hidden=!canWrite || !loaded || S.items.some(it=>it.kind!=="transfer");
  $("pAddCtaBtn").hidden=P.some(x=>!x._pfx);
  $("pForm").hidden=!$("addSlot").contains($("pForm"));
  renderRecent();
  if(!$("setSheet").hidden) renderSettings();
  if(window.DEEP) DEEP.after();
}
/* the paper look (deep/deep.js) draws from the same numbers: it reads through these and never writes by itself */
if(window.DEEP) DEEP.api={stMine:()=>stScope==="mine"&&!!me,statItems,$,S:()=>S,me:()=>me,view:()=>view,loaded:()=>loaded,canWrite:()=>canWrite,compute,fmt,conv,showCur:()=>showCur,setShow,openCurPicker,CUR,CTRY,TX,EN,LOC,buzz,nm,fem,active,
  spend,spreadAll,PT:()=>PT(),PERS:()=>P,acctOpen:()=>!!(acct&&acctFor===me),myShareItems,sharesOf,paidShare,payName,cashBalances:()=>cashBalances(),budgetCalc:()=>budgetCalc(),runwayCalc:r=>runwayCalc(r),
  visaInfo:c=>visaInfo(c),tripStart:()=>tripStart(),todayStr,dayAdd:(a,b)=>dayAdd(a,b),daysBetween:(a,b)=>daysBetween(a,b),tripStops:()=>tripStops(),stayDays:x=>stayDays(x),dayEstimate:(a,b,c)=>dayEstimate(a,b,c),
  catNorm,guessCat,CATS,CATNAME,catKey,catName,goView:v=>goView(v),openAdd:k=>openAdd(k),voiceFill:(k,x)=>voiceFill(k,x),openSheet,closeSheet,fillAcct:()=>fillAcct(),goSettle:()=>goSettle(),themePref,applyTheme,isDark,
  prepLoc:it=>locOf(it)==="prep",shortDate,monthName,curTrip:()=>curTrip,redraw:()=>renderAll()};

/* ---- writes ---- */
async function run(fn){
  if(!canWrite||busy) return false;
  busy=true; $("status").textContent=TX("שומר…"); document.querySelectorAll("#saveBtn,#nuSave,#pSave").forEach(b=>{ b.disabled=true; b.classList.add("busy"); });
  const done=()=>{ $("status").textContent="נשמר ✓"; setTimeout(()=>{ if($("status").textContent==="נשמר ✓") $("status").textContent=""; },2000); };
  try{
    /* without reception the write is kept on the phone and uploads later; don't wait for the server */
    const job=Promise.resolve().then(fn);
    const r=await Promise.race([job.then(()=>"ok"),new Promise(res=>setTimeout(()=>res("slow"),2500))]);
    if(r==="slow"){ $("status").textContent=TX("⏳ נשמר בטלפון, יעלה כשתחזור קליטה"); toast(TX("⏳ נשמר בטלפון, יעלה כשתחזור קליטה")); job.then(done).catch(e=>{ console.error(e); $("status").textContent=TX("השמירה נכשלה. נסו שוב."); }); return true; }
    done(); return true; }
  catch(e){ if(e&&e.code==="needs-network"){ $("status").textContent=TX("📶 בשביל זה צריך קליטה. נסו שוב כשתחזור."); toast(TX("📶 בשביל זה צריך קליטה. ההוצאות עצמן נשמרות גם בלי.")); return false; }
    console.error(e); $("status").textContent= e&&e.code==="permission-denied" ? TX("אין הרשאה לשמור.") : TX("השמירה נכשלה. בדקו את החיבור ונסו שוב."); return false; }
  finally{ busy=false; document.querySelectorAll("#saveBtn,#nuSave,#pSave").forEach(b=>{ b.disabled=false; b.classList.remove("busy"); }); }
}
/* the sync dot in the header: green = everything is on the server, amber = saving now or waiting for reception */
let syncBusy=false, syncFly=false, syncGen=0;
function syncDot(){ const d=$("syncDot"); if(!d) return;
  const st= !loaded||!canWrite ? "" : navigator.onLine===false ? "off" : (syncBusy||PENDING.size) ? "wait" : "ok";
  d.hidden=!st; if(!st||d.dataset.st===st) return; d.dataset.st=st;
  d.lastChild.textContent= st==="off" ? TX("ממתין לקליטה") : st==="wait" ? TX("שומר…") : TX("הכול נשמר"); }
function syncCheck(){ syncGen++; if(!db||typeof db.waitForPendingWrites!=="function") return; syncBusy=true; syncDot(); if(syncFly) return; syncFly=true; const g=syncGen;
  db.waitForPendingWrites().catch(()=>{}).then(()=>{ syncFly=false; if(g!==syncGen) return syncCheck(); syncBusy=false; syncDot(); }); }
$("syncDot").onclick=()=>{ buzz(5); const st=$("syncDot").dataset.st;
  toast(st==="off" ? TX("📴 אין קליטה. מה שתוסיפו נשמר בטלפון ויעלה לבד כשתחזור קליטה.") : st==="wait" ? TX("⏳ שומר… עוד רגע זה עולה לענן") : TX("✓ הכול נשמר בענן, וכל מי שבטיול רואה את אותו הדבר")); };
/* ---- private space: the trip lives under a long random key that only the shared links carry (after #k=).
   Without the key nobody can read or change anything, and there is no way to list the spaces. ---- */
const KEY_RE=/^[a-z0-9]{32,64}$/;
function readKey(){
  try{ const k=new URLSearchParams(location.hash.replace(/^#/,"")).get("k"); if(k&&KEY_RE.test(k)) return k; }catch(e){}
  const s=load("trip-space"); return s&&KEY_RE.test(s)?s:null;
}
let SPACE=readKey(); if(SPACE) store("trip-space",SPACE);
function newKey(){ const a=new Uint8Array(24); crypto.getRandomValues(a); return Array.from(a,b=>(b%36).toString(36)).join("")+Date.now().toString(36).slice(-8); }
const spaceRef=()=>db.collection("spaces").doc(SPACE);
const EXP=()=>spaceRef().collection("expenses");
const metaRef=()=>spaceRef().collection("trip").doc("meta");
const keyHash=()=>SPACE?"#k="+SPACE:"";

/* ---- the preferred (local) currency ---- */
$("localBtn").onclick=()=>S.home ? openCurPicker(TX("לאן טסים? ✈️"),S.dest,c=>{ S.dest=c; patchTrip(curTrip,{localCur:c}); renderAll(); toast(TX("✈️ מיום הטיסה המטבע יתחלף ל")+CUR[c].name); }) : openCurPicker(TX("באיזו מדינה אתם עכשיו? 🌏"),S.localCur,c=>setTimeout(()=>crossTo(c),280));

function changeCountry(c,quiet){
  if(!CUR[c]||c===S.localCur) return;
  const fromCur=S.localCur; if(!quiet) settleNudge(fromCur,c);
  S.localCur=c; if(!editingId) cur.fCur=c; if(!pEditingId) cur.pCur=c; cur.cFrom=c; renderAll();
  patchTrip(curTrip,{localCur:c});
}
/* an expense of today in another country's own currency: did you cross a border? (once a day for each currency) */
const BORDER_SKIP=["USD","EUR","GBP","ILS"];
function borderCheck(data){
  if(!data||S.home||!loaded) return; const c=data.loc&&CTRY[data.loc]?data.loc:data.cur;
  if(!CTRY[c]||BORDER_SKIP.includes(c)||c===S.localCur||(data.date||todayStr())!==todayStr()) return;
  const k="trip-border-"+c+"-"+todayStr(); if(load(k)) return; store(k,"1");
  setTimeout(()=>{ if(sheetOpen()) return; toast(TX("🛂 עברתם ל")+PL(ctryName(c))+"? "+ctryFlag(c),TX("כן, להטביע"),()=>{ crossTo(c);
    /* the stamp is down: now the town, so the route (and the passport's towns) know where you are */
    setTimeout(()=>{ if(!sheetOpen()) toast(TX("📍 להוסיף עיר למסלול?"),TX("איפה אנחנו?"),()=>$("heroHere").click(),8000); },13500); },12000); },6400);
}

/* ---- who am I ---- */
function isApp(){ try{ return navigator.standalone===true||matchMedia("(display-mode: standalone)").matches; }catch(e){ return false; } }
function readParam(name){ try{ return new URLSearchParams(location.search).get(name); }catch(e){ return null; } }
function readHash(){ let u=readParam("u"); if(!u) u=decodeURIComponent(location.hash.replace("#","")); return person(u)?u:null; }
function personalUrl(id,noKey){ return PAGE_URL+"?u="+encodeURIComponent(id)+(noKey?"":keyHash()); }
function syncUrl(){
  if(!me) return;
  let u=personalUrl(me,true); if(view==="personal") u+="&v=me"; if(view==="stats") u+="&v=stats"; if(QUICK) u+="&add="+QUICK; u+=keyHash();
  try{ history.replaceState(null,"",u); }catch(e){}
}
function setMe(id,updateUrl){
  me=id; if(id) setTimeout(sinceLastVisit,300);
  if(id&&QUICK&&!window.__qOpened&&canWrite){ window.__qOpened=true; view= QUICK==="me" ? "personal" : "shared"; setTimeout(()=>{ if(view!=="personal"||(acct&&acctFor===me)) openAdd(); },400); } acct=null; acctFor=null; store("trip-me",id||""); if(id){ form.payer=id; if(updateUrl) syncUrl(); refreshPersonal(); }
  $("newUser").hidden=true; renderAll(); window.scrollTo({top:0,behavior:"instant"});
}
$("switchBtn").onclick=()=>{ me=null; store("trip-me",""); view="shared"; P=[]; acct=null; try{ history.replaceState(null,"",location.pathname); }catch(e){} renderAll(); $("picker").scrollIntoView({behavior:"smooth"}); };
$("viewBtn").onclick=()=>{ buzz(6); viewSwap(()=>{ view= view==="personal"?"shared":"personal"; syncUrl(); renderAll(); window.scrollTo({top:0,behavior:"instant"}); }); };
$("nuCancel").onclick=()=>{ $("newUser").hidden=true; };
$("nuSave").onclick=async()=>{
  const name=$("nuName").value.trim(); showErr("nuErr");
  if(!name) return showErr("nuErr",TX("צריך לכתוב שם"));
  const nu=$("nuU").value.trim(); { const bad=uCheck(nu); if(bad) return showErr("nuErr",bad); }
  if(!canWrite) return showErr("nuErr",TX("אין חיבור לשמירה כרגע."));
  const id=uid("p");
  const ok=await run(()=>db.runTransaction(async tx=>{ const s=await tx.get(metaRef()); const people=(s.data()?.people)||[]; tx.update(metaRef(),{people:[...people,nu?{id,name,g:nuG,u:nu}:{id,name,g:nuG}]}); }));
  if(ok){ if(!person(id)) S.people.push(nu?{id,name,g:nuG,u:nu}:{id,name,g:nuG}); $("nuU").value=""; $("nuName").value=""; setMe(id,true); }
};

/* ---- shared form ---- */
/* field: the input that is missing. It gets a red ring, the cursor, and scrolls into view; typing clears both. */
function showErr(id,msg,field){ const e=$(id); e.textContent=msg||""; e.hidden=!msg; document.querySelectorAll(".bad-f").forEach(x=>x.classList.remove("bad-f"));
  if(!msg) return; flash(e.closest(".card,.sheet,.stack")||e,"shake",450); buzz([10,40,10]);
  if(field){ const box=field.closest(".amount")||field; box.classList.add("bad-f");
    try{ box.scrollIntoView({block:"center",behavior:calm()?"auto":"smooth"}); field.focus({preventScroll:true}); }catch(_){}
    const clear=()=>{ box.classList.remove("bad-f"); if(e.textContent===msg){ e.hidden=true; e.textContent=""; } };
    field.addEventListener("input",clear,{once:true}); field.addEventListener("click",clear,{once:true}); } }
function dayWord(v){ const t=todayStr(); if(!v||v===t) return TX("היום"); const y=new Date(Date.now()-864e5), ys=y.getFullYear()+"-"+String(y.getMonth()+1).padStart(2,"0")+"-"+String(y.getDate()).padStart(2,"0"); if(v===ys) return TX("אתמול"); const a=v.split("-").map(Number); return a[2]+"."+a[1]; }
/* the folded "date · place" line of both forms; it turns amber when the date is not today */
function moreSum(){ for(const [k,f] of [["f",form],["p",pform]]){ const el=$(k+"MoreSum"); if(!el) continue; const v=$(k+"Date").value; const tw=f.town||autoTown(v||todayStr()); if($(k+"Town")) townBtn($(k+"Town"),f.town,v||todayStr()); el.textContent="📅 "+dayWord(v)+" · "+locName(f.loc||defLoc())+(tw?" · "+tw:"")+(f.spread&&f.spread.n>1?" · 🗓️ "+f.spread.n+TX(" ימים"):""); $(k+"More").classList.toggle("off",!!v&&v!==todayStr()); } }
/* texts that speak to one person, in his or her gender */
function applyG(){ if(!me) return; const f=fem(me); document.querySelectorAll("[data-gm]").forEach(e=>{ const t=f?e.dataset.gf:e.dataset.gm; if(e.textContent!==t) e.textContent=t; }); }
function done(btn){ if(!btn) return; buzz(10); if(calm()) return; btn.classList.add("ok"); setTimeout(()=>btn.classList.remove("ok"),900); }
$("fCur").onclick=()=>openCurPicker(TX("באיזה מטבע שילמתם?"),cur.fCur,c=>{ cur.fCur=c; renderForm(); });
$("cFrom").onclick=()=>openCurPicker(TX("יש לי…"),cur.cFrom,c=>{ cur.cFrom=c; renderConv(); });
$("cTo").onclick=()=>openCurPicker(TX("מקבלים…"),cur.cTo,c=>{ cur.cTo=c; window.__cPicked=true; renderConv(); });
function startEdit(it){
  if(!$("addSheet").hidden) closeSheet("addSheet");
  editingId=it.id; editOrig=JSON.parse(JSON.stringify(it)); form.payer=isMulti(it)?"multi":it.payer; form.paidBy=isMulti(it)?{...it.paidBy}:{}; form.cat=it.cat||"other"; form.catSet=true; form.loc=locOf(it); form.town=it.town||null; form.spread=it.spread&&it.spread.n>1?{from:it.date,...it.spread}:null; form.pm=it.pm||"cash";
  form.among=it.pcts?Object.keys(it.pcts):((it.among&&it.among.length)?[...it.among]:S.people.map(p=>p.id));
  form.mode=it.pcts?"pct":"equal"; form.pcts=it.pcts?{...it.pcts}:{};
  $("fDesc").value=it.desc||""; $("fCatLabel").value=it.catLabel||""; $("fAmt").value=group(String(it.amount)); $("fDate").value=it.date||todayStr(); cur.fCur=it.cur;
  renderForm();
  $("formTitle").textContent=TX("✏️ עריכת הוצאה"); $("saveBtn").textContent=TX("שמירת שינויים"); $("cancelEdit").hidden=false; saveLabel();
  if(!$("addSlot").contains($("form"))) openAdd("shared"); else $("form").scrollIntoView({behavior:"smooth",block:"start"});
}
function resetForm(){ setTimeout(()=>fDateChips(),0);
  editingId=null; form.later=false; form.laterId=null; form.cat=null; form.catSet=false; $("fDesc").value=""; $("fCatLabel").value=""; $("fAmt").value=""; form.mode="equal"; form.pcts={}; form.among=null; if(me) form.payer=me; form.paidBy={}; form.pm="cash"; cur.fCur=S.localCur; form.loc=null; form.town=null; form.spread=null;
  $("formTitle").textContent=TX("➕ הוצאה משותפת"); $("saveBtn").textContent=TX("הוספה"); $("cancelEdit").hidden=true; renderForm(); saveLabel();
}
async function save(){
  if(form.later&&!editingId&&!form.laterId) return saveLater();
  /* the dishes are still open and filled in: "add" takes them as if "apply" was tapped */
  { const b=$("fDish"); if(DISH&&DISH.apply&&b&&!b.hidden) DISH.apply(true); }
  showErr("fErr");
  const amount=parseFloat(String($("fAmt").value).replace(/,/g,""));
  if(!(amount>0)) return showErr("fErr",TX("צריך להזין סכום גדול מאפס"),$("fAmt"));
  if(!$("fDesc").value.trim()) return showErr("fErr",TX("צריך לתת שם להוצאה, למשל: ארוחת ערב"),$("fDesc"));
  if(!form.among.length) return showErr("fErr",TX("צריך לבחור לפחות אדם אחד שמתחלק בהוצאה"),$("fAmong"));
  let pcts=null;
  if(form.mode==="pct"){ pcts={}; let sum=0; for(const id of form.among){ const v=+form.pcts[id]; if(!(v>=0)) return showErr("fErr",TX("אחוז לא תקין אצל ")+nm(id)); pcts[id]=v; sum+=v; } if(Math.abs(sum-100)>0.5) return showErr("fErr",TX("האחוזים צריכים להסתכם ל-100 (כרגע ")+sum+")"); }
  let payer=form.payer, paidBy=null;
  if(payer==="multi"){ const ks=Object.keys(form.paidBy||{}).filter(k=>person(k)&&+form.paidBy[k]>0), sum=ks.reduce((a,k)=>a+(+form.paidBy[k]),0);
    if(Math.abs(sum-amount)>0.01) return showErr("fErr",TX("מה שכל אחד שילם צריך להסתכם ל-")+fmt(amount,cur.fCur)+TX(" (כרגע ")+fmt(sum,cur.fCur)+")",$("fPaidBy"));
    if(ks.length===1) payer=ks[0]; else { paidBy={}; for(const k of ks) paidBy[k]=Math.round(+form.paidBy[k]*100)/100; payer=[...ks].sort((a,b)=>paidBy[b]-paidBy[a])[0]; } }
  const data={rIls:(editingId&&editOrig&&editOrig.cur===cur.fCur&&editOrig.rIls>0)?editOrig.rIls:rateNow(cur.fCur),kind:"expense",desc:$("fDesc").value.trim(),amount,cur:cur.fCur,payer,paidBy,among:pcts?null:[...form.among],pcts,cat:form.cat||"other",catLabel:form.cat==="other"?$("fCatLabel").value.trim():"",loc:form.loc||defLoc(),pm:form.pm||"cash",date:$("fDate").value||todayStr(),...((form.town||editingId)?{town:form.town||null}:{}),...((form.spread||editingId)?{spread:form.spread||null}:{})};
  const id=editingId||uid("e"), laterId=form.laterId;
  let patch=data;
  /* an empty text and a missing one are the same: no change */
  if(editingId&&editOrig){ patch={}; const z=v=>v===""||v===undefined?null:v; for(const k of Object.keys(data)){ if(JSON.stringify(z(data[k]))!==JSON.stringify(z(editOrig[k]))) patch[k]=data[k]; } }
  if(editingId&&!Object.keys(patch).length){ const keep=$("fDate").value; resetForm(); $("fDate").value=keep; closeSheet("addSheet"); toast(TX("לא שונה כלום")); return; }
  /* every edit keeps what it replaced (the last 10), so a wrong edit can be put back */
  let undoOld=null;
  if(editingId&&editOrig){ undoOld={}; for(const k of Object.keys(patch)) undoOld[k]=editOrig[k]??null; patch.hist=histPush(editOrig.hist,undoOld); }
  unfold(data.date); const job=run(()=> editingId ? EXP().doc(id).update(patch) : EXP().doc(id).set({...data,createdAt:Date.now(),tz:hereTz(),by:me||null,trip:curTrip}));
  /* optimistic: the sheet goes away at once; if saving fails it comes back with everything still filled in */
  const fromBtn=$("saveBtn").getBoundingClientRect().width?$("saveBtn"):null, label=catEmoji(data)+" "+fmt(amount,data.cur);
  if(!$("addSheet").hidden){ buzz(10); flyToTotal(fromBtn,label); closeSheet("addSheet"); }
  const ok=await job;
  if(!ok&&canWrite){ setTimeout(()=>{ openAdd(); showErr("fErr",TX("לא נשמר. בדקו את החיבור ונסו שוב.")); },400); return; }
  if(ok&&!editingId) notifyOthers("🧾 "+nm(me||active()[0]?.id)+" "+(fem(me||active()[0]?.id)?TX("הוסיפה"):TX("הוסיף"))+": "+data.desc+" "+fmt(amount,data.cur));
  if(ok&&!editingId) toast((/^⏳/.test($("status").textContent)?TX("⏳ נשמר בטלפון, יעלה כשתחזור קליטה · "):TX("✓ נוסף: "))+label,"ביטול",()=>run(()=>EXP().doc(id).update({deleted:true,deletedAt:Date.now(),deletedBy:me||null})),6000);
  if(ok&&undoOld) toast(TX("✏️ השינויים נשמרו"),"ביטול",()=>restoreVersion(id,false,undoOld),10000);
  if(ok&&editingId&&editOrig){ const b4={...editOrig}, af={...editOrig,...patch}; setTimeout(()=>keepCount(b4,af,false),900); }
  if(ok&&!editingId) borderCheck(data);
  if(ok&&!editingId&&laterId) dropLater(laterId,true);
  if(ok){ done($("saveBtn")); setTimeout(checkStreak,400); }
  if(ok){ const keep=$("fDate").value; resetForm(); $("fDate").value=keep; if(!$("addSheet").hidden) closeSheet("addSheet"); }
}
/* ---- the widget's notebook: a list to check, names that can be changed, one tap saves all.
   Each entry brings its own id, which becomes the document's id: handing the same notebook over twice adds nothing twice ---- */
const PAD_CATS=["food","water","stay","transport","fun","party","gym","laundry","shop","other"], PAD_WHO=["yair","gali"];
function padParse(q){
  const seen=new Set(), out=[];
  for(const p of String(q||"").split("~").slice(0,60)){ const m=/^([a-z0-9]{6,16})_(\d{1,8})_(\d)_([01])_(\d{1,3})_([01])_(\d{4})(\d\d)(\d\d)_([A-Z]{3})(?:_([^_~]{1,24}))?$/.exec(p); if(!m||seen.has(m[1])) continue;
    const amount=+m[2], pct=+m[5], date=m[7]+"-"+m[8]+"-"+m[9], at=parseInt(m[1].slice(0,8),36);
    if(!(amount>0)||pct>100||!CUR[m[10]]||isNaN(Date.parse(date))) continue; seen.add(m[1]);
    out.push({id:"w"+m[1],amount,cat:PAD_CATS[+m[3]],payer:PAD_WHO[+m[4]],pct,pm:m[6]==="1"?"card":"cash",date,cur:m[10],name:(m[11]||"").trim(),at:at>1.7e12&&at<Date.now()?at:Date.now()}); }
  return out;
}
function padImport(){
  const list=padParse(PAD), drop=()=>{ try{ localStorage.removeItem("trip-pad"); }catch(e){} };
  if(!list.length||!PAD_WHO.every(p=>person(p))||$("padBox")){ if(!list.length) drop(); return; }
  if(sheetOpen()||document.querySelector(".hist-bg")){ setTimeout(padImport,1500); return; }
  const have=new Set(ALL.map(x=>x.id)), fresh=list.filter(x=>!have.has(x.id)), old=list.length-fresh.length;
  if(!fresh.length){ drop(); toast(TX("✓ כל ההוצאות מהווידג'ט כבר נשמרו"),null,null,5000); return; }
  const o=document.createElement("div"); o.className="hist-bg"; o.id="padBox"; o.setAttribute("role","dialog"); o.setAttribute("aria-label",TX("הוצאות מהווידג'ט"));
  const box=document.createElement("div"); box.className="hist pad-in"; o.appendChild(box);
  const h=document.createElement("div"); h.className="hist-h"; const t=document.createElement("b"); t.textContent=TX("📲 הוצאות מהווידג'ט"); h.appendChild(t); box.appendChild(h);
  if(old){ const p=document.createElement("p"); p.className="bx-l"; p.textContent=old===1?TX("הוצאה אחת כבר נשמרה קודם, ולא תירשם שוב"):old+TX(" הוצאות כבר נשמרו קודם, ולא יירשמו שוב"); box.appendChild(p); }
  const on=new Set(fresh.map(x=>x.id)), names={}, L=document.createElement("div"); L.className="pad-l"; box.appendChild(L);
  for(const x of fresh){ const word=CATNAME[x.cat].replace(/^\S+\s/,"");
    const r=document.createElement("div"); r.className="pad-r"; const c=document.createElement("input"); c.type="checkbox"; c.checked=true; c.setAttribute("aria-label",TX("לשמור: ")+word+" "+fmt(x.amount,x.cur)); c.onchange=()=>{ c.checked?on.add(x.id):on.delete(x.id); r.classList.toggle("off",!c.checked); paint(); };
    const mid=document.createElement("div"); mid.className="main"; const n=document.createElement("input"); n.type="text"; n.maxLength=60; n.value=x.name||word; n.setAttribute("aria-label",TX("שם ההוצאה")); names[x.id]=n;
    const m=document.createElement("small"); const a=nm("yair"), b=nm("gali"); m.textContent=CATNAME[x.cat].split(" ")[0]+" "+nm(x.payer)+" "+(fem(x.payer)?TX("שילמה"):TX("שילם"))+" · "+(x.pct===50?TX("חצי-חצי"):x.pct===100?TX("רק על ")+a:x.pct===0?TX("רק על ")+b:a+" "+x.pct+"% · "+b+" "+(100-x.pct)+"%")+" · "+(x.pm==="card"?TX("💳 בכרטיס"):TX("💵 במזומן"))+" · "+dayLabel(x.date);
    mid.append(n,m); const v=document.createElement("b"); v.className="num"; v.textContent=fmt(x.amount,x.cur); r.append(c,mid,v); L.appendChild(r); }
  const row=document.createElement("div"); row.className="actions"; const go=document.createElement("button"); go.type="button"; go.id="padSave"; go.className="btn primary";
  const paint=()=>{ go.disabled=!on.size; go.textContent=on.size===1?TX("לשמור הוצאה אחת"):TX("לשמור ")+on.size+TX(" הוצאות"); }; paint();
  go.onclick=async()=>{ go.disabled=true; const pick=fresh.filter(x=>on.has(x.id));
    let there=new Set(); if(navigator.onLine!==false) try{ const g=await Promise.all(pick.map(x=>EXP().doc(x.id).get())); there=new Set(g.filter(d=>d.exists).map(d=>d.id)); }catch(e){}
    const add=pick.filter(x=>!there.has(x.id)); let ok=true;
    const docs=add.map(x=>({id:x.id,data:{rIls:rateNow(x.cur),kind:"expense",desc:names[x.id].value.trim()||CATNAME[x.cat].replace(/^\S+\s/,""),amount:x.amount,cur:x.cur,payer:x.payer,paidBy:null,
      among:x.pct===50?[...PAD_WHO]:x.pct===100?["yair"]:x.pct===0?["gali"]:null,pcts:x.pct%50?{yair:x.pct,gali:100-x.pct}:null,cat:x.cat,catLabel:"",loc:defLoc(),pm:x.pm,date:x.date,createdAt:x.at,tz:hereTz(),by:me||null,trip:curTrip,via:"widget"}}));
    if(docs.length) ok=await run(()=>{ const B=db.batch(); for(const x of docs) B.set(EXP().doc(x.id),x.data); return B.commit(); });
    if(!ok){ go.disabled=false; return; }
    drop(); o.remove(); buzz([8,30,10]); sound("tick"); toast((add.length===1?TX("✓ נשמרה הוצאה אחת"):TX("✓ נשמרו ")+add.length+TX(" הוצאות")),"ביטול",()=>run(()=>{ const B=db.batch(); for(const x of add) B.update(EXP().doc(x.id),{deleted:true,deletedAt:Date.now(),deletedBy:me||null}); return B.commit(); }),9000);
    setTimeout(()=>padCount(docs.map(x=>({...x.data,id:x.id}))),1200); };
  row.appendChild(go); box.appendChild(row);
  const no=document.createElement("button"); no.type="button"; no.className="link bx-cancel"; no.id="padNo"; no.textContent=TX("לא עכשיו (אפשר לפתוח שוב מהווידג'ט)"); no.onclick=()=>{ drop(); o.remove(); }; box.appendChild(no);
  document.body.appendChild(o); setTimeout(()=>go.focus(),50);
}
async function addTransfer(from,to,amt,pm,tc,via){
  const showCur_=showCur; const showCur2=tc||showCur_;
  const id=uid("t");
  unfold(todayStr()); const ok=await run(()=>EXP().doc(id).set({kind:"transfer",amount:amt,cur:showCur2,rIls:rateNow(showCur2),payer:from,to,pm:pm==="cash"?"cash":"bank",...(via==="bit"?{via:"bit"}:{}),date:todayStr(),createdAt:Date.now(),tz:hereTz(),loc:defLoc(),by:me||null,trip:curTrip}));
  if(ok){ setTimeout(()=>{ const c=compute(); if(!c.debts.length){ kissFx(from,to); setTimeout(confetti,900); } flash($("ticket"),"glow",900); },60); buzz([12,60,12]); }
  if(ok) notifyOthers("💸 "+nm(from)+" "+g.transferred(from)+(EN?" to ":TX(" ל"))+nm(to)+" "+fmt(amt,showCur2));
  if(ok) toast(TX("💸 נרשם: ")+nm(from)+" "+g.transferred(from)+(EN?" to ":TX(" ל"))+nm(to)+" "+fmt(amt,showCur2)+(pm==="cash"?TX(" במזומן · עודכן בארנק"):via==="bit"?TX(" בביט · עודכן בתקציב"):TX(" בהעברה · עודכן בתקציב")),"ביטול",()=>run(()=>EXP().doc(id).delete()).then(k=>{ if(k) toast(TX("ההעברה בוטלה")); }));
}
let toastTimer=null;
/* good news waits its turn: it never takes the place of a message that still offers "undo" */
let undoTill=0;
function cheer(msg,actLabel,act,ms){ const left=undoTill-Date.now(); if(left>0&&!$("toast").hidden){ setTimeout(()=>cheer(msg,actLabel,act,ms),left+350); return; } toast(msg,actLabel,act,ms); }
function toast(msg,actLabel,act,ms){
  undoTill= actLabel==="ביטול"&&act ? Date.now()+(ms||10000) : 0;
  if(actLabel==="ביטול"&&act) lastUndo={msg,act,until:Date.now()+(ms||10000)+20000};
  const T=$("toast"); T.innerHTML=""; const s=document.createElement("span"); s.textContent=msg; T.appendChild(s);
  const life=ms||(actLabel?10000:3000);
  const hide=()=>{ if(calm()){ T.hidden=true; return; } T.classList.add("out"); setTimeout(()=>{ T.hidden=true; T.classList.remove("out"); },200); };
  if(actLabel){ const b=document.createElement("button"); b.type="button"; b.textContent=actLabel; b.onclick=()=>{ clearTimeout(toastTimer); hide(); buzz(8); act(); }; T.appendChild(b);
    const bar=document.createElement("i"); bar.className="tbar"; bar.style.animationDuration=life+"ms"; T.appendChild(bar); }
  T.classList.remove("out"); T.hidden=false; flash(T,"tin",320); clearTimeout(toastTimer); toastTimer=setTimeout(hide,life);
}

/* ---- personal form ---- */
$("pCur").onclick=()=>openCurPicker(TX("באיזה מטבע שילמת?"),cur.pCur,c=>{ cur.pCur=c; renderPersonal(); });
function pStartEdit(it){
  if(!$("addSheet").hidden) closeSheet("addSheet");
  pEditingId=it.id; pform.cat=it.cat||"other"; pform.catSet=true; pform.loc=locOf(it); pform.town=it.town||null; pform.offTrip=!!it.offTrip; pform.recur=it.recur||null; pform.spread=it.spread&&it.spread.n>1?{from:it.date,...it.spread}:null; pform.pm=it.pm||"cash"; cur.pCur=it.cur;
  $("pDesc").value=it.desc||""; $("pCatLabel").value=it.catLabel||""; $("pAmt").value=group(String(it.amount)); $("pDate").value=it.date||todayStr();
  $("pFormTitle").textContent=TX("✏️ עריכת הוצאה אישית"); $("pSave").textContent=TX("שמירת שינויים"); $("pCancel").hidden=false; saveLabel(); renderPersonal();
  if(!$("addSlot").contains($("pForm"))) openAdd("me"); else $("pForm").scrollIntoView({behavior:"smooth",block:"start"});
}
function pReset(){
  pEditingId=null; pform.cat=null; pform.catSet=false; pform.pm="cash"; $("pDesc").value=""; $("pCatLabel").value=""; $("pAmt").value=""; cur.pCur=S.localCur; pform.loc=null; pform.town=null; pform.offTrip=false; pform.recur=null; pform.spread=null;
  $("pFormTitle").textContent=TX("➕ הוצאה אישית"); $("pSave").textContent=TX("הוספה"); $("pCancel").hidden=true; renderPersonal(); saveLabel();
}
async function pSave(){
  showErr("pErr");
  const amount=parseFloat(String($("pAmt").value).replace(/,/g,""));
  if(!(amount>0)) return showErr("pErr",TX("צריך להזין סכום גדול מאפס"),$("pAmt"));
  if(!$("pDesc").value.trim()) return showErr("pErr",TX("צריך לתת שם להוצאה, למשל: קפה"),$("pDesc"));
  const c=await loadAcct(); if(!c) return showErr("pErr",TX("צריך להיכנס לחשבון האישי קודם."));
  const data={desc:$("pDesc").value.trim(),amount,cur:cur.pCur,cat:pform.cat||"other",catLabel:pform.cat==="other"?$("pCatLabel").value.trim():"",loc:pform.loc||defLoc(),pm:pform.pm||"cash",date:$("pDate").value||todayStr(),trip:curTrip,...(pform.offTrip?{offTrip:true}:{}),...(pform.offTrip&&pform.recur==="month"?{recur:"month"}:{}),...(pform.town?{town:pform.town}:{}),...(pform.spread?{spread:pform.spread}:{})};
  const id=pEditingId||uid("m"); const old=P.find(x=>x.id===id);
  /* the rate of the day is kept with it, like the shared ones, so its value in shekels stays what it cost */
  data.rIls=(old&&old.cur===data.cur&&old.rIls>0)?old.rIls:rateNow(data.cur);
  let undoOldP=null;
  if(old){ const ch={}; for(const k of Object.keys(data)) if(JSON.stringify(data[k]??null)!==JSON.stringify(old[k]??null)) ch[k]=old[k]??null; if(Object.keys(ch).length){ undoOldP=ch; data.hist=histPush(old.hist,ch); } else if(old.hist) data.hist=old.hist; }
  const doc=await encFor(c,{...data,createdAt:old?.createdAt||Date.now(),tz:old?.tz||hereTz()});
  unfold(data.date); const job=run(()=>EXP().doc(id).set(doc));
  if(!$("addSheet").hidden){ buzz(10); flyToTotal($("pSave"),catEmoji(data)+" "+fmt(amount,data.cur)); closeSheet("addSheet"); }
  const ok=await job;
  if(!ok&&canWrite){ setTimeout(()=>{ openAdd(); showErr("pErr",TX("לא נשמר. בדקו את החיבור ונסו שוב.")); },400); return; }
  if(ok&&!old) toast((/^⏳/.test($("status").textContent)?TX("⏳ נשמר בטלפון, יעלה כשתחזור קליטה · "):TX("✓ נוסף: "))+catEmoji(data)+" "+fmt(amount,data.cur),"ביטול",()=>run(()=>EXP().doc(id).update({deleted:true,deletedAt:Date.now(),deletedBy:me||null})),6000);
  if(ok&&undoOldP) toast(TX("✏️ השינויים נשמרו"),"ביטול",()=>restoreVersion(id,true,undoOldP),10000);
  if(ok&&old){ const b4={...old}, af={...old,...data}; setTimeout(()=>keepCount(b4,af,true),900); }
  if(ok&&!old) borderCheck(data);
  if(ok){ done($("pSave")); setTimeout(checkStreak,400); }
  if(ok){ const keep=$("pDate").value; pReset(); $("pDate").value=keep; if(!$("addSheet").hidden) closeSheet("addSheet"); }
}
$("fLoc").onclick=()=>openLocPicker(form.loc||defLoc(),k=>{ form.loc=k; renderForm(); });
$("fTown").onclick=()=>openTownPicker(form.town,$("fDate").value||todayStr(),t=>{ form.town=t; renderForm(); });
$("pTown").onclick=()=>openTownPicker(pform.town,$("pDate").value||todayStr(),t=>{ pform.town=t; renderPForm(); });
$("pLoc").onclick=()=>openLocPicker(pform.loc||defLoc(),k=>{ pform.loc=k; renderPersonal(); });
$("pSave").onclick=pSave; $("pCancel").onclick=pReset;
$("pAmt").addEventListener("input",()=>convHint("pAmt",cur.pCur,"pConv"));
$("pAmt").addEventListener("keydown",e=>{ if(e.key==="Enter") pSave(); });
$("pDesc").addEventListener("keydown",e=>{ if(e.key==="Enter") $("pAmt").focus(); });


/* ---- stats page: spending per month and by category ---- */
let stScope="trip", stMonth=null, locScope="couple";
/* where the last tap was: the next screen grows out of that spot */
let lastTap=null; document.addEventListener("pointerdown",e=>{ lastTap={x:e.clientX,y:e.clientY,t:Date.now()}; },{capture:true,passive:true});
function goView(v){ sfDay=null;
  /* the current screen shrinks back into the distance and the new one opens as a circle from the button you pressed */
  if(document.startViewTransition&&!calm()&&v!==view){ const R=document.documentElement, tp=lastTap&&Date.now()-lastTap.t<1500?lastTap:{x:innerWidth/2,y:innerHeight-40};
    R.style.setProperty("--vx",tp.x+"px"); R.style.setProperty("--vy",tp.y+"px"); R.classList.add("vt-hole");
    try{ const t=document.startViewTransition(()=>{ view=v; syncUrl(); renderAll(); window.scrollTo({top:0,behavior:"instant"}); }); const done=()=>R.classList.remove("vt-hole"); t.ready.catch(()=>{}); t.finished.then(done,done); setTimeout(done,1200); return; }catch(e){ R.classList.remove("vt-hole"); } }
  /* with motion.js: the new screen's blocks rise in one after another instead of a whole-page cross-fade */
  if(M&&!calm()){ view=v; syncUrl(); renderAll(); window.scrollTo({top:0,behavior:"instant"});
    const box=$(v==="stats"?"viewStats":v==="personal"?"viewPersonal":"viewShared");
    const parts=[$("hero"),$("sofar"),...(box?box.querySelectorAll(":scope > *, :scope > #pBody > *"):[])].filter(el=>el&&!el.hidden&&el.offsetParent!==null&&el.id!=="pBody"&&el.getBoundingClientRect().top<innerHeight);
    M.enter(parts.slice(0,6),{stagger:45}); return; }
  viewSwap(()=>{ view=v; syncUrl(); renderAll(); window.scrollTo({top:0,behavior:"instant"}); }); }
$("statsBtn").onclick=()=>goView(view==="stats"?"shared":"stats");
$("statsBack").onclick=()=>goView("shared");
$("pCatMore").onclick=()=>{ stScope="mine"; locScope="both"; stMonth=thisMonth(); goView("stats"); };
function statItems(){
  /* [{date,cur,amount,cat,catLabel,payer}] in the chosen scope */
  if(stScope==="mine"&&me){ return spreadAll([...myShareItems(), ...(acct&&acctFor===me?PT():[])]); }
  return spreadAll(S.items.filter(it=>it.kind!=="transfer"));
}
/* ================= the journey: where you were, day by day (private) =================
   The phone's place is matched to the nearest town from a built-in list (nothing is looked up online)
   and kept as an encrypted personal entry, one per town change, so only you see it. */
const TOWNS=[["תל אביב",32.08,34.78],["ירושלים",31.77,35.21],["בנגקוק",13.75,100.5],["צ׳יאנג מאי",18.79,98.98],["פאי",19.36,98.44],["צ׳יאנג ראי",19.91,99.83],["צ׳יאנג דאו",19.37,98.96],["מה הונג סון",19.3,97.97],["סוקוטאי",17.01,99.82],["איוטאיה",14.35,100.57],["קנצ׳נבורי",14.02,99.53],["הואה הין",12.57,99.96],["פטאיה",12.93,100.88],["קו צ׳אנג",12.06,102.33],["קו סמט",12.57,101.45],["קו פנגן",9.73,100.02],["קו סמוי",9.51,100.01],["קו טאו",10.1,99.84],["קרבי",8.09,98.91],["אאו נאנג",8.04,98.82],["פוקט",7.88,98.39],["קו פי פי",7.74,98.77],["קו לנטה",7.62,99.05],["קו ליפה",6.49,99.3],["קאו סוק",8.91,98.53],["האט יאי",7.01,100.47],["אודון תאני",17.41,102.79],["נונג קאי",17.88,102.74],["לואנג פרבנג",19.89,102.13],["ונג ויינג",18.92,102.45],["ויינטיאן",17.97,102.6],["נונג קיאו",20.57,102.62],["פאקסה",15.12,105.8],["4000 האיים",14.11,105.85],["האנוי",21.03,105.85],["הא לונג",20.95,107.08],["סאפה",22.34,103.84],["הא ג׳יאנג",22.82,104.98],["נין בין",20.25,105.97],["פונג נה",17.59,106.28],["הואה",16.46,107.59],["דה נאנג",16.05,108.2],["הוי אן",15.88,108.33],["נה טראנג",12.24,109.19],["דלאת",11.94,108.44],["מוי נה",10.93,108.29],["הו צ׳י מין",10.78,106.7],["קאן טו",10.03,105.78],["פו קוק",10.29,103.98],["סיאם ריפ",13.36,103.86],["פנום פן",11.56,104.92],["קמפוט",10.61,104.18],["קו רונג",10.73,103.25],["בטמבנג",13.1,103.2],["יאנגון",16.84,96.17],["בגאן",21.17,94.86],["מנדליי",21.97,96.08],["אגם אינלה",20.55,96.92],["קואלה לומפור",3.14,101.69],["פנאנג",5.41,100.33],["לנגקאווי",6.35,99.8],["מלאקה",2.19,102.25],["קמרון היילנדס",4.47,101.38],["האיים פרהנטיאן",5.92,102.73],["סינגפור",1.35,103.82],["אובוד",-8.51,115.26],["קוטה, באלי",-8.72,115.17],["צ׳אנגו",-8.65,115.14],["האיים גילי",-8.35,116.04],["לומבוק",-8.65,116.32],["יוגיקרטה",-7.8,110.36],["ג׳קרטה",-6.2,106.85],["לבואן באג׳ו",-8.5,119.88],["מנילה",14.6,120.98],["אל נידו",11.19,119.4],["קורון",12.0,120.2],["סבו",10.32,123.89],["סיארגאו",9.85,126.05],["בוהול",9.65,123.85],["דלהי",28.61,77.21],["מומבאי",19.08,72.88],["גואה",15.5,73.83],["ריישיקש",30.09,78.27],["מנאלי",32.24,77.19],["דרמסלה",32.22,76.32],["וארנסי",25.32,83.0],["ג׳איפור",26.91,75.79],["אגרה",27.18,78.01],["קטמנדו",27.7,85.32],["פוקרה",28.21,83.99],["קולומבו",6.93,79.86],["אלה",6.87,81.05],["קנדי",7.29,80.63],["טוקיו",35.68,139.69],["קיוטו",35.01,135.77],["אוסקה",34.69,135.5],["סיאול",37.57,126.98],["הונג קונג",22.32,114.17],["טאיפיי",25.03,121.57],["בייג׳ינג",39.9,116.4]];
function kmBetween(a,b,c,d){ const R=6371, r=Math.PI/180, x=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2; return 2*R*Math.asin(Math.sqrt(x)); }
function nearTown(lat,lng){ let best=null, km=1e9; for(const t of TOWNS){ const k=kmBetween(lat,lng,t[1],t[2]); if(k<km){ km=k; best=t; } } return best&&km<60 ? {name:best[0],lat:best[1],lng:best[2],km} : best ? {name:TX("ליד ")+best[0],lat:Math.round(lat*10)/10,lng:Math.round(lng*10)/10,km} : null; }
let STOPS=[];   /* old personal stops (before the journey became shared); merged in and moved over once */
/* The journey is shared by the trip: a list of {n: town, lat, lng, d: arrival date}. Either phone adds a stop when
   it finds itself in a new town; stops can also be added or fixed by hand. Only the town (its centre) is kept. */
/* ================= the journey: places you stayed =================
   A stay is {n: town, lat, lng (the town centre), d: arrival, e: departure (empty = still there)}. Shared by the trip.
   Every day of the trip belongs to the stay that covers it; that is how days, money and per-day averages are counted. */
function tripStops(){ const T=tripById(curTrip)||{}; const sh=(T.stops||[]).map(x=>({...x}));
  for(const x of STOPS){ if(!sh.some(y=>y.n===x.name&&y.d===x.date)) sh.push({n:x.name,lat:x.lat,lng:x.lng,d:x.date,at:x.createdAt||0,old:true}); }
  return mergeStays(sh.filter(x=>x&&x.n&&x.d).sort((a,b)=>a.d.localeCompare(b.d)||(a.at||0)-(b.at||0))); }
/* the same town twice in a row without leaving it in between is one stay, not two visits */
function mergeStays(list){ const out=[];
  for(const x of list){ const p=out[out.length-1];
    if(p&&p.n===x.n&&(!p.e||p.e>=x.d)){ if(!p.e||!x.e) p.e= p.e&&!x.e&&p.e>=x.d ? null : (x.e||null); else p.e= x.e>p.e ? x.e : p.e; if(x.pin&&!p.pin){ p.lat=x.lat; p.lng=x.lng; p.pin=1; } continue; }
    out.push(x); }
  return out; }
const dayAdd=(s,n)=>{ const [y,m,d]=s.split("-").map(Number); const t=new Date(y,m-1,d+n); return t.getFullYear()+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+String(t.getDate()).padStart(2,"0"); };
/* which stay each day belongs to: the latest arrival on or before it, unless that stay had already been left */
function stayDays(stays){
  const st=tripStart(), today=todayStr(); if(!stays.length) return new Map();
  /* a stay picked up automatically (never set by hand) that starts after the trip did: it counts from the start */
  const first=stays[0]; if(st&&first.d>st&&!first.m) { first.d0=first.d; first.d=st; first.est=true; }
  const own=new Map(); const from=st&&st<first.d?st:first.d;
  for(let day=from; day<=today; day=dayAdd(day,1)){
    let k=-1; for(let i=0;i<stays.length;i++){ if(stays[i].d<=day) k=i; }
    if(k<0) continue; const x=stays[k]; if(x.e&&day>x.e) continue;
    /* the day you leave belongs to the next place if you arrive there that day */
    if(x.e&&day===x.e&&stays[k+1]&&stays[k+1].d===day) continue;
    own.set(day,k);
  }
  return own;
}
/* the money of a day, for the couple (shared) or for me (mine alone + my share of the shared) */
function dayItems(mode){
  if(mode==="mine") return spreadAll([...(acct&&acctFor===me?PT():[]).map(it=>({...it,_alone:true})), ...myShareItems()]);
  return spreadAll(S.items.filter(it=>it.kind!=="transfer"));
}
/* where an expense really was, one rule for the town, the country and the globe:
   each stay has a country (the one most of its expenses are marked with); an expense of unknown place
   (paid in shekels or dollars, no country set) belongs to the country of the stay it happened in;
   an expense marked with another country, or as "before the trip", is not part of the town */
function placeCtx(){
  const stays=tripStops(), own=stayDays(stays), cnt=stays.map(()=>({}));
  for(const it of [...S.items,...(acct&&acctFor===me?PT():[])]){ if(it.kind==="transfer") continue; const k=it.town ? stays.findIndex(s=>s.n===it.town) : own.get(it.date||""); if(k==null||k<0) continue;
    const l=locOf(it); if(l==="prep"||l==="?") continue; cnt[k][l]=(cnt[k][l]||0)+1; }
  const major=cnt.map(c=>(Object.entries(c).sort((a,b)=>b[1]-a[1])[0]||[null])[0]);
  const stayOf=it=> it.town ? (()=>{ let k=-1; stays.forEach((x,i)=>{ if(x.n===it.town&&(k<0||x.d<=(it.date||""))) k=i; }); return k; })() : (own.has(it.date||"")?own.get(it.date):-1);
  const st=tripStart();
  /* paid before the trip: "before the trip", unless it is marked with a town of the trip (a hotel booked ahead belongs to its town and country) */
  const effLoc=it=>{ const l=locOf(it); if(st&&(it.date||"")<st&&!(it.town&&l!=="prep")) return "prep"; if(l!=="?") return l; const k=stayOf(it); return (k>=0&&major[k])||l; };
  /* part of stay k: by its date (or its town), and in the stay's country */
  const inStay=(it,k)=> stayOf(it)===k && (!!it.town || !major[k] || effLoc(it)===major[k]);
  return {stays,own,major,effLoc,inStay,stayOf};
}
function journeyLegs(mode){
  const stays=tripStops(), own=stayDays(stays), all=dayItems(mode), today=todayStr();
  /* an expense marked with a town goes to that town (a hotel in Pai booked from Chiang Mai is Pai's) */
  const items=all.filter(it=>!it.town), tagged=all.filter(it=>it.town);
  const legOf=it=>{ let k=-1; stays.forEach((x,i)=>{ if(x.n===it.town&&(k<0||x.d<=(it.date||""))) k=i; }); return k; };
  const PC=placeCtx();
  const legs=stays.map((x,i)=>{ const days=[...own].filter(([,k])=>k===i).map(([d])=>d).sort();
    const its=items.filter(it=>PC.inStay(it,i)).concat(tagged.filter(it=>legOf(it)===i));
    return {name:x.n,lat:x.lat,lng:x.lng,from:x.d,to:x.e||(stays[i+1]?stays[i+1].d:null),left:x.e||null,last:i===stays.length-1&&!x.e,est:!!x.est,
      days:days.length,dates:days,items:its,spent:its.reduce((a,it)=>a+spend(it),0),
      alone:its.filter(it=>it._alone).reduce((a,it)=>a+spend(it),0)}; });   /* a town passed through the same day stays on the route, with 0 days */
  /* towns paid for but not (yet) on the route: on the globe with their money and no days */
  const ex=new Map(); for(const it of tagged){ if(legOf(it)>=0) continue; const e=ex.get(it.town)||{name:it.town,items:[]}; e.items.push(it); ex.set(it.town,e); }
  legs.extra=[...ex.values()].map(e=>{ const ll=townLL(e.name,locOf(e.items[0]))||[0,0]; const sum=f=>e.items.filter(f).reduce((a,it)=>a+spend(it),0);
    return {name:e.name,lat:ll[0],lng:ll[1],items:e.items,spent:sum(()=>true),alone:sum(it=>it._alone),ahead:true}; });
  return legs;
}
/* towns: going back to the same place adds to its days and money */
function journeyTowns(legs){ const m=new Map();
  for(const e of legs.extra||[]) m.set(e.name,{name:e.name,lat:e.lat,lng:e.lng,days:0,spent:e.spent,alone:e.alone,visits:[],items:[...e.items],ahead:true});
  for(const l of legs){ const t=m.get(l.name)||{name:l.name,lat:l.lat,lng:l.lng,days:0,spent:0,alone:0,visits:[],items:[]}; delete t.ahead; t.days+=l.days; t.spent+=l.spent; t.alone+=l.alone||0; t.visits.push([l.from,l.left||(l.last?null:l.to)]); if(l.est) t.est=true; t.items.push(...l.items); m.set(l.name,t); }
  return [...m.values()]; }
let stopBusy=false;
async function recordStop(lat,lng){ const t=nearTown(lat,lng); if(t) return recordTown(t); }
async function recordTown(t,fix){
  if(!loaded||!canWrite||stopBusy||navigator.onLine===false||!t) return;
  const all=tripStops(), last=all[all.length-1]; if(last&&last.n===t.name&&!last.e) return;   /* still in the same town */
  const st=tripStart(); if(st&&todayStr()<st) return;   /* not before the flight */
  stopBusy=true; let added=false;
  /* through updateTrips: it also builds the trip list for older spaces that never had one */
  try{ await updateTrips(list=>{ const T=list.find(x=>x.id===curTrip); if(!T) return;
      const cur=mergeStays((T.stops||[]).map(x=>({...x})).sort((a,b)=>a.d.localeCompare(b.d)||(a.at||0)-(b.at||0))); const l=cur[cur.length-1]; if(l&&l.n===t.name&&!l.e) return;
      const today=todayStr();
      /* picking the place by hand (or asking the phone again after that) corrects today's place rather than adding another */
      if(l&&!l.m&&l.d===today&&!l.e&&(fix||l.h)){ cur.pop(); const p=cur[cur.length-1]; if(p&&p.e===today){ if(p.n===t.name){ p.e=null; T.stops=cur; added=true; return; } } }
      const L2=cur[cur.length-1]; if(L2&&L2.n===t.name&&!L2.e){ T.stops=cur; added=true; return; }
      if(L2&&!L2.e) L2.e=today;   /* the last place was left today */
      T.stops=[...cur,{n:t.name,lat:t.lat,lng:t.lng,d:today,e:null,at:Date.now(),by:me||null,...(fix?{h:1}:{})}]; added=true; });
    if(!added) return;
    toast(TX("📍 יעד חדש במסע: ")+t.name); renderJourneys(); setTimeout(tagMoveDays,600); }catch(e){} finally{ stopBusy=false; }
}
/* moving town in the middle of a day (picked by hand or noticed by the phone): what was spent that day before the move stays in the town you left.
   Those expenses get that town written on them, on both phones (shared ones once, personal ones by their owner). */
const MOVE_AT=1796453306000;
let moveBusy=false, moveTimer=null;
function tagMoveSoon(){ clearTimeout(moveTimer); moveTimer=setTimeout(tagMoveDays,2500); }
async function tagMoveDays(){
  if(moveBusy||!canWrite||!loaded||navigator.onLine===false) return;
  const T=tripById(curTrip), st=((T&&T.stops)||[]).map(x=>({...x})).sort((a,b)=>a.d.localeCompare(b.d)||(a.at||0)-(b.at||0));
  const jobs=[];
  for(let i=1;i<st.length;i++){ const s=st[i], p=st[i-1]; if(!(s.at>=MOVE_AT)||p.e!==s.d||p.n===s.n) continue;
    const before=x=>!x.deleted&&!x._fee&&!x._of&&!x.type&&!x.town&&x.kind!=="transfer"&&x.date===s.d&&(x.createdAt||0)<s.at;
    for(const it of S.items) if(it.kind==="expense"&&before(it)) jobs.push([false,it,p.n]);
    if(acct&&acctFor===me) for(const it of P) if(before(it)) jobs.push([true,it,p.n]); }
  if(!jobs.length) return; moveBusy=true;
  try{ const sh=jobs.filter(j=>!j[0]); if(sh.length){ const b=db.batch(); for(const [,it,t] of sh) b.update(EXP().doc(it.id),{town:t}); await b.commit(); }
    const c=jobs.some(j=>j[0])?await loadAcct():null;
    if(c) for(const [,it,t] of jobs.filter(j=>j[0])){ const {id,...rest}=it; await EXP().doc(id).set(await encFor(c,{...rest,town:t})); } }
  catch(e){ console.error(e); } finally{ moveBusy=false; }
}
function moveOldStops(){ if(!STOPS.length||!canWrite) return; const T=tripById(curTrip)||{}; const have=T.stops||[];
  const add=STOPS.filter(x=>!have.some(y=>y.n===x.name&&y.d===x.date)); if(!add.length) return;
  patchTrip(curTrip,{stops:[...have,...add.map(x=>({n:x.name,lat:x.lat,lng:x.lng,d:x.date,e:null,at:x.createdAt||0,by:me||null}))].sort((a,b)=>a.d.localeCompare(b.d))}).catch(()=>{}); }
/* ================= the journey as a globe =================
   A real globe (land from world.js, loaded only when the graphs screen opens), turned with a finger,
   pinched to zoom. It flies in from the whole earth to where you have been; the route is drawn between the stops. */
let GLOBE=null, GLOBE_ME=null, worldP=null, RINGS=null;
function loadWorld(){ if(window.WORLD) return Promise.resolve(); if(worldP) return worldP;
  worldP=new Promise(res=>{ const s=document.createElement("script"); s.src="world.js?v=2"; s.onload=res; s.onerror=res; document.head.appendChild(s); }); return worldP; }
function worldRings(){
  if(RINGS) return RINGS; const Q=window.WORLD_Q||20, out=[];
  for(const part of String(window.WORLD||"").split(";")){ const n=part.split(",").map(Number); let x=0,y=0; const lon=new Float32Array(n.length/2), lat=new Float32Array(n.length/2);
    let mnx=1e9,mxx=-1e9,mny=1e9,mxy=-1e9;
    for(let i=0;i<n.length;i+=2){ x+=n[i]; y+=n[i+1]; const a=x/Q,b=y/Q; lon[i/2]=a; lat[i/2]=b; if(a<mnx)mnx=a; if(a>mxx)mxx=a; if(b<mny)mny=b; if(b>mxy)mxy=b; }
    /* the same outline without the jump at the 180° line (Russia, Antarctica); a piece that goes right round
       the pole is closed through the pole, so "inside" can be tested on the flat map */
    const m=lon.length, ul=new Float32Array(m); let off=0; ul[0]=lon[0]; for(let i=1;i<m;i++){ let d=lon[i]-lon[i-1]; if(d>180) off-=360; else if(d<-180) off+=360; ul[i]=lon[i]+off; }
    let cd=lon[0]-lon[m-1]; if(cd>180) cd-=360; else if(cd<-180) cd+=360; const wrap=Math.round((ul[m-1]-ul[0]+cd)/360)*360;
    const cl=(mnx+mxx)/2, cb=(mny+mxy)/2; out.push({lon,lat,ul,wrap,pole:mny+mxy<0?-90:90,c:[cl,cb],r:Math.max(mxx-mnx,mxy-mny)*0.75}); }
  if(out.length>1) RINGS=out; return out;
}
const D2R=Math.PI/180;
/* country borders (lines between neighbours) and where each country's name goes */
let BLINES=null;
function borderLines(){ if(BLINES) return BLINES; const Q=window.WORLD_Q||20, out=[];
  for(const part of String(window.BORDERS||"").split(";")){ if(!part) continue; const n=part.split(",").map(Number); let x=0,y=0; const lon=new Float32Array(n.length/2), lat=new Float32Array(n.length/2); let sx=0,sy=0;
    for(let i=0;i<n.length;i+=2){ x+=n[i]; y+=n[i+1]; lon[i/2]=x/Q; lat[i/2]=y/Q; sx+=x/Q; sy+=y/Q; }
    const c=[sx/lon.length,sy/lon.length]; let r=0; for(let i=0;i<lon.length;i++) r=Math.max(r,Math.hypot(lon[i]-c[0],lat[i]-c[1])); out.push({lon,lat,c,r}); }
  if(out.length) BLINES=out; return out; }
function gproj(g,lon,lat){ const l=(lon-g.lon)*D2R, p=lat*D2R, p0=g.lat*D2R, cp=Math.cos(p);
  const cosc=Math.sin(p0)*Math.sin(p)+Math.cos(p0)*cp*Math.cos(l);
  let x=cp*Math.sin(l), y=Math.cos(p0)*Math.sin(p)-Math.sin(p0)*cp*Math.cos(l);
  if(cosc<0){ const m=Math.hypot(x,y)||1; x/=m; y/=m; }   /* behind the earth: pinned to the rim */
  return [g.cx+x*g.R, g.cy-y*g.R, cosc>=0]; }
function angDist(a,b,c,d){ return Math.acos(Math.min(1,Math.sin(b*D2R)*Math.sin(d*D2R)+Math.cos(b*D2R)*Math.cos(d*D2R)*Math.cos((a-c)*D2R)))/D2R; }
function roundRect(c,x,y,w,h,r){ c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); }
/* a point a share t of the way along the great circle from a to b */
function gc(a,b,t){ const f1=a.lat*D2R,l1=a.lng*D2R,f2=b.lat*D2R,l2=b.lng*D2R; const d=angDist(a.lng,a.lat,b.lng,b.lat)*D2R; if(d<1e-6) return [a.lng,a.lat];
  const A=Math.sin((1-t)*d)/Math.sin(d), B=Math.sin(t*d)/Math.sin(d); const x=A*Math.cos(f1)*Math.cos(l1)+B*Math.cos(f2)*Math.cos(l2), y=A*Math.cos(f1)*Math.sin(l1)+B*Math.cos(f2)*Math.sin(l2), z=A*Math.sin(f1)+B*Math.sin(f2);
  return [Math.atan2(y,x)/D2R, Math.atan2(z,Math.hypot(x,y))/D2R]; }
function globeFit(legs,W,H){
  if(!legs.length){ const h=hereNow&&hereNow(); return {lon:h?h.lng:100.5,lat:h?h.lat:13.7,R:Math.min(W,H)*.42}; }
  const mean=legs.reduce((a,l)=>[a[0]+l.lng,a[1]+l.lat],[0,0]).map(v=>v/legs.length);
  /* room around the towns for their labels; never closer than ~7 degrees, so one town still shows its country and coast */
  const span=Math.max(7,Math.max(1.2,...legs.map(l=>angDist(mean[0],mean[1],l.lng,l.lat)))*1.7);
  return {lon:mean[0],lat:mean[1],R:Math.min(9000,Math.max(Math.min(W,H)*.42,Math.min(W,H)*.36/Math.sin(Math.min(80,span)*D2R)))};
}
/* where the sun is overhead now (declination by the day of the year, longitude by the UTC hour) */
function subsolar(){ const d=new Date(), y0=Date.UTC(d.getUTCFullYear(),0,1), n=(d-y0)/864e5, h=d.getUTCHours()+d.getUTCMinutes()/60;
  const B=2*Math.PI*(n-81)/364, eot=9.87*Math.sin(2*B)-7.53*Math.cos(B)-1.5*Math.sin(B);   /* minutes */
  return {lat:-23.44*Math.cos(2*Math.PI*(n+10)/365), lng:((-15*(h-12)-eot/4)+540)%360-180}; }
/* the night side, darkened with a soft dusk line: drawn small and stretched, so it costs little */
function nightShade(g,c){
  const sc=3, w=Math.ceil(g.W/sc), h=Math.ceil(g.H/sc); let o=g.nightCv; if(!o||o.width!==w||o.height!==h){ o=g.nightCv=document.createElement("canvas"); o.width=w; o.height=h; }
  const ox=o.getContext("2d"), img=ox.createImageData(w,h), dt=img.data, sun=subsolar(), sl=sun.lat*D2R, sg=sun.lng, p0=g.lat*D2R, sp0=Math.sin(p0), cp0=Math.cos(p0);
  for(let j=0;j<h;j++) for(let i=0;i<w;i++){ const x=(i*sc+sc/2-g.cx)/g.R, y=(g.cy-(j*sc+sc/2))/g.R, rho=Math.hypot(x,y); if(rho>1) continue;
    const cc=Math.asin(Math.min(1,rho)), sc2=Math.sin(cc), cc2=Math.cos(cc);
    const lat=rho<1e-9?p0:Math.asin(cc2*sp0+y*sc2*cp0/rho), lon=g.lon+Math.atan2(x*sc2,rho*cc2*cp0-y*sc2*sp0)/D2R;
    const cz=Math.sin(lat)*Math.sin(sl)+Math.cos(lat)*Math.cos(sl)*Math.cos((lon-sg)*D2R);
    const a= cz>0.08 ? 0 : cz<-0.12 ? 0.62 : (0.08-cz)/0.2*0.62, k=(j*w+i)*4; dt[k]=8; dt[k+1]=6; dt[k+2]=40; dt[k+3]=a*255; }
  ox.putImageData(img,0,0); c.save(); c.imageSmoothingEnabled=true; c.drawImage(o,0,0,g.W,g.H); c.restore();
}
/* one piece of land, cut where it goes behind the earth. The cut ends are joined along the rim in the
   direction that runs over land (checked against the outline itself), so a big coast half behind the
   horizon never floods the sea. Returns false when nothing of it faces us. */
function inRing(r,lon,lat){
  const X=r.ul||r.lon, Y=r.lat, n=X.length;
  if(r.wrap){ /* round the pole: shift the point into the outline's 360° and close it through the pole */
    const a=Math.min(X[0],X[n-1]); let L=lon; while(L<a) L+=360; while(L>=a+360) L-=360; let ins=false;
    const px=i=> i<n ? X[i] : i===n ? X[n-1] : X[0], py=i=> i<n ? Y[i] : r.pole, N=n+2;
    for(let i=0,j=N-1;i<N;j=i++){ const yi=py(i), yj=py(j), xi=px(i), xj=px(j); if((yi>lat)!==(yj>lat)&&L<(xj-xi)*(lat-yi)/(yj-yi)+xi) ins=!ins; } return ins; }
  for(const L of [lon,lon-360,lon+360]){ let ins=false;
    for(let i=0,j=n-1;i<n;j=i++){ if((Y[i]>lat)!==(Y[j]>lat)&&L<(X[j]-X[i])*(lat-Y[i])/(Y[j]-Y[i])+X[i]) ins=!ins; } if(ins) return true; }
  return false; }
function rimLonLat(g,a){ const x=Math.cos(a), y=-Math.sin(a), p0=g.lat*D2R;
  let lon=g.lon+Math.atan2(x,-y*Math.sin(p0))/D2R; lon=((lon+540)%360)-180; return [lon,Math.asin(y*Math.cos(p0))/D2R]; }
function landPath(c,g,r){
  const n=r.lon.length, stp=g.R<500&&n>60?2:1, p0=g.lat*D2R, sp0=Math.sin(p0), cp0=Math.cos(p0);
  const U=r.ul||r.lon, cz=i=>{ const p=r.lat[i]*D2R; return sp0*Math.sin(p)+cp0*Math.cos(p)*Math.cos((U[i]-g.lon)*D2R); };
  const idx=[]; for(let i=0;i<n;i+=stp) idx.push(i); const m=idx.length, z=idx.map(cz);
  let vis=0; for(const v of z) if(v>=0) vis++;
  if(!vis) return false;
  if(vis===m){ for(let k=0;k<m;k++){ const [x,y]=gproj(g,r.lon[idx[k]],r.lat[idx[k]]); k?c.lineTo(x,y):c.moveTo(x,y); } c.closePath(); return true; }
  /* where the outline crosses the horizon, as an angle on the rim */
  const cross=(a,b)=>{ const t=z[a]/(z[a]-z[b]), i=idx[a], j=idx[b]; const [x,y]=gproj(g,U[i]+(U[j]-U[i])*t,r.lat[i]+(r.lat[j]-r.lat[i])*t); return Math.atan2(y-g.cy,x-g.cx); };
  /* the parts that face us, each from the rim back to the rim */
  let k0=0; while(z[k0]>=0) k0++;
  const segs=[]; let cur=null;
  for(let s=1;s<=m;s++){ const a=(k0+s-1)%m, b=(k0+s)%m;
    if(z[a]<0&&z[b]>=0){ cur={a0:cross(a,b),pts:[b]}; }
    else if(z[a]>=0&&z[b]>=0&&cur){ cur.pts.push(b); }
    else if(z[a]>=0&&z[b]<0&&cur){ cur.a1=cross(a,b); segs.push(cur); cur=null; } }
  if(!segs.length) return false;
  const TAU=2*Math.PI, fwd=(a,b)=>((b-a)%TAU+TAU)%TAU;
  /* every cut on the rim, in order round it; for each exit, the land runs along the rim on one side of it
     (checked half way to the neighbouring cut), and that is the way to the next entry */
  const cuts=[]; segs.forEach((s,k)=>{ cuts.push({a:fwd(0,s.a0),k,in:true},{a:fwd(0,s.a1),k,in:false}); }); cuts.sort((x,y)=>x.a-y.a);
  const L=cuts.length, landAt=(a0,a1)=>{ const d=fwd(a0,a1); if(d<1e-6) return null; const [lo,la]=rimLonLat(g,a0+d/2); return inRing(r,lo,la); };
  const nextIn=(a,dir)=>{ let best=-1, bd=Infinity; segs.forEach((t,j)=>{ const d= dir>0 ? fwd(a,t.a0) : fwd(t.a0,a); if(d<bd){ bd=d; best=j; } }); return [best,bd]; };
  /* one outline always keeps land on the same side, so the clear cuts vote for the way round, and all follow it */
  let vote=0;
  for(let i=0;i<L;i++){ const x=cuts[i]; if(x.in) continue;
    const f=landAt(x.a,cuts[(i+1)%L].a), bk=landAt(cuts[(i-1+L)%L].a,x.a);
    if(f===true&&bk===false) vote++; else if(bk===true&&f===false) vote--; }
  const dir= vote>0 ? 1 : vote<0 ? -1 : 0;
  for(const s of segs){ let d=dir; if(!d){ const F=nextIn(s.a1,1), B=nextIn(s.a1,-1); d= F[1]<=B[1] ? 1 : -1; }
    const [to,bd]=nextIn(s.a1,d); s.dir=d; s.to=to; s.bd=bd; }
  const used=new Set();
  for(let st=0;st<segs.length;st++){ if(used.has(st)) continue; let k=st, first=true;
    while(k>=0&&!used.has(k)){ used.add(k); const s=segs[k];
      const x0=g.cx+Math.cos(s.a0)*g.R, y0=g.cy+Math.sin(s.a0)*g.R; first?c.moveTo(x0,y0):c.lineTo(x0,y0); first=false;
      for(const q of s.pts){ const [x,y]=gproj(g,r.lon[idx[q]],r.lat[idx[q]]); c.lineTo(x,y); }
      c.arc(g.cx,g.cy,g.R,s.a1,s.a1+s.dir*s.bd,s.dir<0); k=s.to; }
    c.closePath(); }
  return true;
}
/* marking a place with a finger: the globe flies to it, the next tap on it sets the spot */
function gunproj(g,x,y){ const X=(x-g.cx)/g.R, Y=(g.cy-y)/g.R, rho=Math.hypot(X,Y); if(rho>1) return null; const c=Math.asin(rho), sc=Math.sin(c), cc=Math.cos(c), p0=g.lat*D2R;
  const lat= rho<1e-9 ? g.lat : Math.asin(cc*Math.sin(p0)+Y*sc*Math.cos(p0)/rho)/D2R; let lon=g.lon+Math.atan2(X*sc,rho*cc*Math.cos(p0)-Y*sc*Math.sin(p0))/D2R; lon=((lon+540)%360)-180; return [lon,lat]; }
function pickOnGlobe(name,at,cb){ const g=GLOBE; if(!g){ toast(TX("🌍 הגלובוס עוד נטען, רגע")); return; }
  townCard(null,g); g.cv.parentNode.scrollIntoView({behavior:calm()?"auto":"smooth",block:"center"});
  g.pin=[at[1],at[0]]; flyGlobe({lon:at[1],lat:at[0],R:Math.min(9000,Math.min(g.W,g.H)*.36/Math.sin(5*D2R))},g);
  g.pick=(lon,lat)=>{ g.pick=null; g.pin=[lon,lat]; g.pinShow=true; setTimeout(()=>{ g.pinShow=false; drawGlobe(g); },4000); drawGlobe(g); cb(Math.round(lat*100)/100,Math.round(lon*100)/100); toast("📍 "+name+TX(" סומנה · לא לשכוח \"שמירה\"")); };
  g.cv.parentNode.classList.add("picking"); toast(TX("👆 נוגעים בגלובוס במקום של ")+name+TX(" (אפשר לסובב ולהגדיל קודם)")); }
function drawCountryNames(g,c){ const W=g.W, H=g.H;
  /* country names: the big ones first; a name shows only where its country is wide enough on screen */
  if(window.CTRS){ c.textAlign="center";
    /* room kept free: the town pins with their labels, the zoom buttons, the totals box */
    const boxes=[{x0:0,x1:50,y0:0,y1:142},{x0:W*.44,x1:W,y0:0,y1:80},...(g.keep||[])];
    for(const h of g.hits||[]) boxes.push(h.r>=24&&h.t ? {x0:h.x-h.r,x1:h.x+h.r,y0:h.y-17,y1:h.y+17} : {x0:h.x-h.r,x1:h.x+h.r,y0:h.y-h.r,y1:h.y+h.r}); c.direction=EN?"ltr":"rtl"; c.textBaseline="middle";
    /* the countries of this trip come first and always get their name */
    const been=new Set([...S.items,...P].map(it=>CTRY[locOf(it)]).filter(Boolean).map(v=>v.split(" ").slice(1).join(" ")).map(n=>n==="פיליפינים"?"הפיליפינים":n==="אמירויות"?"איחוד האמירויות":n==="קוריאה"?"דרום קוריאה":n));
    const list=[...window.CTRS].sort((a,b)=>(been.has(b[0])?1:0)-(been.has(a[0])?1:0));
    for(const [nm0,lo,la,ar] of list){ const [x,y,v]=gproj(g,lo,la); if(!v||x<0||x>W||y<0||y>H) continue; const mine=been.has(nm0), nm=PL(nm0);
      const span=Math.sqrt(ar)*D2R*g.R*.75; const fs=Math.max(mine?11:9.5,Math.min(15,span/7)); c.font="700 "+fs.toFixed(1)+"px Assistant, system-ui, sans-serif";
      const w=c.measureText(nm).width; if(!mine&&span<w*.9) continue;
      /* a country of the trip may move a little to get out from under a pin */
      const tries= mine ? [[0,0],[0,22],[0,-22],[w*.6+16,0],[-w*.6-16,0],[0,40]] : [[0,0]];
      for(const [dx,dy] of tries){ const X=x+dx, Y=y+dy, bx={x0:X-w/2-3,x1:X+w/2+3,y0:Y-fs/2-2,y1:Y+fs/2+2};
        if(bx.x0<2||bx.x1>W-2||bx.y0<2||bx.y1>H-2||Math.hypot(Math.max(Math.abs(bx.x0-g.cx),Math.abs(bx.x1-g.cx)),Math.abs(Y-g.cy))>g.R*.97) continue;
        if(boxes.some(o=>!(bx.x1<o.x0||bx.x0>o.x1||bx.y1<o.y0||bx.y0>o.y1))) continue; boxes.push(bx);
        c.lineWidth=3; const nz=window.DEEP&&!DEEP.globe().day; c.strokeStyle= nz ? "rgba(34,19,42,.8)" : "rgba(235,255,245,.75)"; c.strokeText(nm,X,Y); c.fillStyle= nz ? (mine?"#FFC79B":"#FCEFDD") : mine ? "rgba(120,20,70,.8)" : "rgba(25,55,85,.72)"; c.fillText(nm,X,Y); break; } }
    c.textBaseline="alphabetic"; }
}
function drawGlobe(g){
  g=g||GLOBE; if(!g||!g.cv.isConnected) return; const c=g.ctx, W=g.W, H=g.H; c.clearRect(0,0,W,H);
  /* the paper look has its own sea and land */
  const Z=window.DEEP?DEEP.globe():null, day=Z&&Z.day, hot= Z ? (g.mode==="mine"?"#7DB5AC":"#F2894A") : g.mode==="mine"?"#14C9A5":"#FF4D8D", gold= Z?"#E8B85A":"#FFC93C";
  const bg=c.createLinearGradient(0,0,0,H); bg.addColorStop(0,Z?Z.bg0:"#120B33"); bg.addColorStop(1,Z?Z.bg1:"#241455"); c.fillStyle=bg; c.fillRect(0,0,W,H);
  if(!g.stars){ g.stars=[]; for(let i=0;i<70;i++) g.stars.push([Math.random()*W,Math.random()*H,Math.random()*1.3+.2,Math.random()*.6+.2]); }
  for(const [x,y,r,a] of day?[]:g.stars){ c.globalAlpha=a; c.fillStyle="#fff"; c.beginPath(); c.arc(x,y,r,0,7); c.fill(); } c.globalAlpha=1;
  const glow=c.createRadialGradient(g.cx,g.cy,g.R*.95,g.cx,g.cy,g.R*1.16); glow.addColorStop(0,Z?Z.glow+",.5)":"rgba(120,160,255,.55)"); glow.addColorStop(1,Z?Z.glow+",0)":"rgba(120,160,255,0)");
  c.fillStyle=glow; c.beginPath(); c.arc(g.cx,g.cy,Math.min(g.R*1.16,Math.hypot(W,H)),0,7); c.fill();
  const sea=c.createRadialGradient(g.cx-g.R*.35,g.cy-g.R*.45,g.R*.05,g.cx,g.cy,g.R); if(Z) Z.sea.forEach((k,i)=>sea.addColorStop(i/2,k)); else { sea.addColorStop(0,"#3E7BE0"); sea.addColorStop(.6,"#1F4FB8"); sea.addColorStop(1,"#122E7A"); }
  c.save(); c.beginPath(); c.arc(g.cx,g.cy,g.R,0,7); c.fillStyle=sea; c.fill(); c.clip();
  c.strokeStyle="rgba(255,255,255,.10)"; c.lineWidth=1; const step=g.R>2500?2:g.R>900?5:15;
  for(let lon=-180;lon<180;lon+=step){ c.beginPath(); let on=false; for(let lat=-85;lat<=85;lat+=2.5){ const [x,y,v]=gproj(g,lon,lat); if(v){ on?c.lineTo(x,y):c.moveTo(x,y); on=true; } else on=false; } c.stroke(); }
  for(let lat=-75;lat<=75;lat+=step){ c.beginPath(); let on=false; for(let lon=-180;lon<=180;lon+=2.5){ const [x,y,v]=gproj(g,lon,lat); if(v){ on?c.lineTo(x,y):c.moveTo(x,y); on=true; } else on=false; } c.stroke(); }
  const view=Math.min(90,Math.asin(Math.min(1,Math.hypot(W,H)/2/g.R))/D2R+2);
  const land=c.createLinearGradient(0,g.cy-g.R,0,g.cy+g.R); land.addColorStop(0,Z?Z.land[0]:"#B9F0D2"); land.addColorStop(1,Z?Z.land[1]:"#7DD8B0");
  c.fillStyle=land; c.strokeStyle="rgba(255,255,255,.45)"; c.lineWidth=.8;
  for(const r of g.rings){ if(angDist(g.lon,g.lat,r.c[0],r.c[1])-r.r>view) continue;
    c.beginPath(); if(landPath(c,g,r)){ c.fill(); c.stroke(); } }
  /* borders: thin lines between countries */
  c.strokeStyle=Z?"rgba(110,60,60,.4)":"rgba(40,70,110,.42)"; c.lineWidth=g.R>2000?1.1:.8; c.setLineDash(g.R>1500?[]:[3,2]); c.beginPath();
  for(const b of borderLines()){ if(angDist(g.lon,g.lat,b.c[0],b.c[1])-b.r>view) continue; let on=false;
    for(let i=0;i<b.lon.length;i++){ const [x,y,v]=gproj(g,b.lon[i],b.lat[i]); if(v){ on?c.lineTo(x,y):c.moveTo(x,y); on=true; } else on=false; } }
  c.stroke(); c.setLineDash([]);
  nightShade(g,c);
  const sh=c.createRadialGradient(g.cx-g.R*.45,g.cy-g.R*.5,g.R*.05,g.cx,g.cy,g.R*1.02); sh.addColorStop(0,"rgba(255,255,255,.22)"); sh.addColorStop(.65,"rgba(255,255,255,0)"); sh.addColorStop(1,"rgba(5,0,40,.45)");
  c.fillStyle=sh; c.fillRect(0,0,W,H); c.restore();
  const L=g.legs; c.lineCap="round"; c.lineJoin="round";
  if(L.length>1){ let drawn=g.draw*(L.length-1);
    for(let i=1;i<L.length&&drawn>0;i++,drawn--){ const a=L[i-1], b=L[i], part=Math.min(1,drawn), pts=[]; for(let k=0;k<=24;k++) pts.push(gc({lat:a.lat,lng:a.lng},{lat:b.lat,lng:b.lng},k/24));
      const A0=gproj(g,pts[0][0],pts[0][1]), B0=gproj(g,pts[24][0],pts[24][1]), hmax=Math.min(30,Math.hypot(A0[0]-B0[0],A0[1]-B0[1])*.2), m=Math.max(1,Math.round(part*24));
      c.beginPath(); for(let k=0;k<=m;k++){ const [x,y]=gproj(g,pts[k][0],pts[k][1]); const lift=Math.sin(k/24*Math.PI)*hmax; k?c.lineTo(x,y-lift):c.moveTo(x,y-lift); }
      c.strokeStyle=Z?hot+"59":g.mode==="mine"?"rgba(20,201,165,.35)":"rgba(255,77,141,.35)"; c.lineWidth=9; c.stroke(); c.strokeStyle=hot; c.lineWidth=3; c.stroke(); } }
  const T=g.towns, maxS=Math.max(1,...T.map(t=>t.spent)); g.hits=[];
  const nowName=(L.find(l=>l.last)||{}).name;
  const P2=[]; for(const t of T){ const [x,y,v]=gproj(g,t.lng,t.lat); if(!v) continue; P2.push({t,x,y,r:7+Math.sqrt(t.spent/maxS)*9,now:t.name===nowName}); }
  if(g.draw<1) P2.forEach(p=>{ const i=L.findIndex(l=>l.name===p.t.name); if(i>0&&g.draw<i/(L.length-1)-0.001) p.hide=true; });
  for(const p of P2){ if(p.hide) continue; const pulse=c.createRadialGradient(p.x,p.y,0,p.x,p.y,p.r*2.2); pulse.addColorStop(0,Z?hot+"73":p.now?"rgba(255,201,60,.55)":"rgba(255,77,141,.45)"); pulse.addColorStop(1,Z?hot+"00":"rgba(255,77,141,0)");
    c.fillStyle=pulse; c.beginPath(); c.arc(p.x,p.y,p.r*2.2,0,7); c.fill();
    c.beginPath(); c.arc(p.x,p.y,p.r,0,7); c.fillStyle=p.now?gold:hot; c.fill(); c.lineWidth=3; c.strokeStyle="#fff"; c.stroke();
    g.hits.push({x:p.x,y:p.y,r:Math.max(22,p.r+10),t:p.t}); }
  const taken=P2.filter(p=>!p.hide).map(p=>({x0:p.x-p.r,x1:p.x+p.r,y0:p.y-p.r,y1:p.y+p.r})).concat(g.keep||[]); c.textAlign="center"; c.direction="rtl";
  for(const p of P2.filter(p=>!p.hide).sort((a,b)=>b.t.spent-a.t.spent)){ const t=p.t, amt=fmt(t.spent,showCur);
    c.font="800 12.5px Assistant, system-ui, sans-serif"; const w=Math.max(c.measureText(t.name).width,c.measureText(amt).width)+18;
    for(const [lx,ly] of [[p.x,p.y-p.r-38],[p.x,p.y+p.r+6],[p.x+p.r+w/2+6,p.y-16],[p.x-p.r-w/2-6,p.y-16],[p.x+w/2-p.r,p.y+p.r+6],[p.x+w/2-p.r,p.y-p.r-38],[p.x-w/2+p.r,p.y+p.r+6],[p.x-w/2+p.r,p.y-p.r-38]]){ const b={x0:lx-w/2,x1:lx+w/2,y0:ly,y1:ly+32};
      if(b.x0<2||b.x1>W-2||b.y0<44||b.y1>H-2||taken.some(o=>!(b.x1<o.x0||b.x0>o.x1||b.y1<o.y0||b.y0>o.y1))) continue; taken.push(b);
      c.fillStyle="rgba(255,255,255,.95)"; roundRect(c,b.x0,b.y0,w,32,11); c.fill();
      c.fillStyle="#1E1640"; c.font="800 12.5px Assistant, system-ui, sans-serif"; c.fillText(PL(t.name),lx,ly+14);
      c.fillStyle=Z?"#A03C12":g.mode==="mine"?"#0E9F7E":hot; c.font="800 11.5px Assistant, system-ui, sans-serif"; c.fillText(amt,lx,ly+27);
      g.hits.push({x:lx,y:ly+16,r:Math.max(24,w/2),t}); break; } }
  c.save(); c.beginPath(); c.arc(g.cx,g.cy,g.R,0,7); c.clip(); drawCountryNames(g,c); c.restore();
  if(g.pin&&(g.pick||g.pinShow)){ const [x,y,v]=gproj(g,g.pin[0],g.pin[1]); if(v){ c.strokeStyle="#FFC93C"; c.lineWidth=2.5; c.beginPath(); c.arc(x,y,11,0,7); c.moveTo(x-17,y); c.lineTo(x+17,y); c.moveTo(x,y-17); c.lineTo(x,y+17); c.stroke(); } }
}
/* both globes: the couple's (graphs) and mine (personal) */
function renderJourneys(){ if(view==="stats") renderJourney("shared"); if(view==="personal") renderJourney("mine"); }
function renderJourney(mode){
  mode=mode||"shared"; const mine=mode==="mine", own=mine||stScope==="mine"&&!!me, data=own?"mine":"shared";   /* the globe in the charts follows their switch */
  const box=$(mine?"jMapMe":"jMap"); if(!box||!box.offsetParent&&box.closest("[hidden]")) { if(!mine) renderStopsEditor(); return; }
  const note=$(mine?"jNoteMe":"jNote");
  if(mine&&!(acct&&acctFor===me)){ note.textContent=TX("פותחים את האישי כדי לראות כמה הוצאת בכל יעד"); box.innerHTML=""; return; }
  const legs=journeyLegs(data), towns=journeyTowns(legs);
  const total=[...legs,...(legs.extra||[])].reduce((a,l)=>a+l.spent,0), days=legs.reduce((a,l)=>a+l.days,0);
  note.textContent= !legs.length ? (mine?TX("היעדים משותפים · מוסיפים אותם במסך הגרפים"):TX("עוד אין יעדים · \"📍 איפה אנחנו?\" או \"✏️ היעדים שלנו\"")) : legs.some(l=>l.est) ? TX("היעד הראשון נספר מתחילת הטיול · ✏️ לתקן תאריכים") : own ? TX("שלך: אישי + החלק שלך במשותף · נגיעה ביעד לפרטים") : TX("נגיעה ביעד לפרטים · מסובבים באצבע");
  /* money that belongs to no place on the route is said, so the globe and the total above it never disagree in silence */
  if(legs.length){ const gap=dayItems(data).reduce((a,it)=>a+spend(it),0)-total; if(Math.abs(gap)>=conv(.05,"ILS",showCur)) note.textContent+=TX(" · עוד ")+fmt(gap,showCur)+TX(" בלי יעד"); }
  loadWorld().then(()=>{
    let cv=box.querySelector("canvas.globe"), head=box.querySelector(".gl-head");
    const full=box.classList.contains("gl-full");
    const W= full ? box.clientWidth||innerWidth : box.clientWidth||340, H= full ? box.clientHeight||innerHeight : Math.round(Math.min(440,Math.max(320,W*1.02))), dpr=Math.min(3,window.devicePixelRatio||1);
    if(!cv){ box.innerHTML=""; cv=document.createElement("canvas"); cv.className="globe"; cv.setAttribute("role","img"); box.appendChild(cv);
      head=document.createElement("div"); head.className="gl-head"; box.appendChild(head); }
    if(!box.querySelector(".gl-zoom")){ const z=document.createElement("div"); z.className="gl-zoom";
      for(const [t,l,f] of [["＋",TX("קירוב"),1.6],["－",TX("התרחקות"),1/1.6],["🌍",TX("כל כדור הארץ"),0],["⛶",TX("מסך מלא"),"full"]]){ const b=document.createElement("button"); b.type="button"; b.textContent=t; b.setAttribute("aria-label",l);
        if(f==="full"){ b.className="gl-fs"; b.onclick=()=>globeFull(box,mode); z.appendChild(b); continue; }
        b.onclick=()=>{ const g=cv.__g; if(!g) return; if(!f){ const out=g.R>Math.min(g.W,g.H)*.6; flyGlobe(out?{lon:g.lon,lat:g.lat*.3,R:Math.min(g.W,g.H)*.4}:g.fit,g); } else flyGlobe({lon:g.lon,lat:g.lat,R:Math.max(Math.min(g.W,g.H)*.3,Math.min(12000,g.R*f))},g); }; z.appendChild(b); }
      box.appendChild(z); }
    head.innerHTML=""; if(legs.length){ const b=document.createElement("b"); b.className="num"; b.textContent=fmt(total,showCur); const sm=document.createElement("small"); sm.textContent=(days===1?TX("יום אחד"):days+TX(" ימים"))+" · "+(towns.length===1?TX("יעד אחד"):towns.length+TX(" יעדים"))+" · "+fmt(total/Math.max(1,days),showCur)+TX(" ליום"); head.append(b,sm);
      if(own){ const al=[...legs,...(legs.extra||[])].reduce((a,l)=>a+(l.alone||0),0), sp=document.createElement("div"); sp.className="gl-split"; const x1=document.createElement("span"); x1.textContent=TX("🙋 אישי ")+fmt(al,showCur); const x2=document.createElement("span"); x2.textContent=TX("👫 משותף ")+fmt(total-al,showCur); sp.append(x1,x2); head.appendChild(sp); } }
    cv.width=W*dpr; cv.height=H*dpr; cv.style.width=W+"px"; cv.style.height=H+"px"; cv.setAttribute("aria-label",(own?TX("הגלובוס שלי: "):TX("גלובוס המסע: "))+(towns.map(t=>t.name+" "+fmt(t.spent,showCur)).join(", ")||TX("עוד אין יעדים")));
    const ctx=cv.getContext("2d"); ctx.setTransform(dpr,0,0,dpr,0,0);
    const fit=globeFit(legs,W,H), prev0=cv.__g, prev=prev0&&{...prev0};
    /* the window changed size (full screen and back): the globe keeps its look, scaled to the new room */
    if(prev&&(prev.W!==W||prev.H!==H)){ prev.R*=Math.min(W,H)/Math.min(prev.W,prev.H); prev.stars=null; }
    const g={cv,ctx,W,H,cx:W/2,cy:H/2+12,legs,towns,mode:data,rings:worldRings(),lon:prev?prev.lon:fit.lon-70,lat:prev?prev.lat:fit.lat*0.3,R:prev?prev.R:Math.min(W,H)*.40,draw:prev?prev.draw:0,fit,flown:prev?prev.flown:false,stars:prev?prev.stars:null};
    /* a fly-in cut short (full screen tapped while it flew) ends where it was going, with the route drawn */
    if(prev&&prev.flown&&g.draw<1) Object.assign(g,{draw:1,lon:fit.lon,lat:fit.lat,R:Math.max(g.R,fit.R*Math.min(W,H)/Math.min(prev0.W,prev0.H))});
    /* what lies over the map: the buttons and the totals; labels keep clear of them */
    g.keep=[...box.querySelectorAll(".gl-zoom,.gl-head")].filter(e=>e.offsetWidth).map(e=>({x0:e.offsetLeft-3,x1:e.offsetLeft+e.offsetWidth+3,y0:e.offsetTop-3,y1:e.offsetTop+e.offsetHeight+3}));
    cv.__g=g; if(mine) GLOBE_ME=g; else GLOBE=g;
    drawGlobe(g); globeInput(cv);
    if(!g.flown) globeWhenSeen(box,g);
  });
  if(!mine) renderStopsEditor();
}
/* the globe as the whole window: tap ⛶, everything else steps aside; ✕ (or Esc) brings it back */
function globeFull(box,mode,force){ const on= force!=null ? force : !box.classList.contains("gl-full");
  if(on===box.classList.contains("gl-full")) return;
  /* lifted out to the page itself while full (a moving card around it would otherwise hold it in) */
  if(on){ box.__home=document.createComment("globe"); box.parentNode.insertBefore(box.__home,box); document.body.appendChild(box); }
  else if(box.__home&&box.__home.parentNode){ box.__home.parentNode.insertBefore(box,box.__home); box.__home.remove(); box.__home=null; }
  box.classList.toggle("gl-full",on); document.body.classList.toggle("globe-open",on); buzz(6);
  const cv=box.querySelector("canvas.globe"); if(cv) cv.style.touchAction= on ? "none" : "pan-y";
  const b=box.querySelector(".gl-fs"); if(b){ b.textContent= on ? "✕" : "⛶"; b.setAttribute("aria-label",on?TX("יציאה ממסך מלא"):TX("מסך מלא")); }
  townCard(null,cv&&cv.__g);
  if(on) box.__back=()=>globeFull(box,mode,false); else box.__back=null;
  renderJourney(mode); if(!on) setTimeout(()=>box.scrollIntoView({block:"center",behavior:calm()?"auto":"smooth"}),30); }
document.addEventListener("keydown",e=>{ if(e.key==="Escape"){ const b=document.querySelector(".jmap.gl-full"); if(b&&b.__back) b.__back(); } });
addEventListener("resize",()=>{ const b=document.querySelector(".jmap.gl-full"); if(b) renderJourney(b.id==="jMapMe"?"mine":"shared"); });
/* a card for one place: total, days, per day, the visits, what the money went on */
function townCard(t,g){
  g=g||GLOBE; const box=g&&g.cv.parentNode; if(!box) return; let o=box.querySelector(".gl-card"); if(o) o.remove(); if(!t) return;
  o=document.createElement("div"); o.className="gl-card"; o.setAttribute("role","dialog"); o.setAttribute("aria-label",t.name);
  const sd=s=>{ const [y,m,d]=s.split("-").map(Number); return d+"."+m; };
  const cats={}; for(const it of t.items){ const k=catKey(it); cats[k]=(cats[k]||0)+spend(it); }
  const top=Object.entries(cats).sort((a,b)=>b[1]-a[1]).slice(0,3);
  const rows=[["💰",g.mode==="mine"?TX("הוצאות"):TX("הוצאנו"),fmt(t.spent,showCur)],["📅",TX("ימים"),String(t.days)],["📊",TX("ממוצע ליום"),t.days?fmt(t.spent/t.days,showCur):"—"],["🧾",TX("הוצאות"),String(t.items.filter(i=>i.kind!=="transfer").length)]];
  const h=document.createElement("div"); h.className="glc-h"; const n=document.createElement("b"); n.textContent="📍 "+t.name; const x=document.createElement("button"); x.type="button"; x.className="glc-x"; x.textContent="✕"; x.setAttribute("aria-label",TX("סגירה")); x.onclick=()=>townCard(null,g); h.append(n,x); o.appendChild(h);
  const gr=document.createElement("div"); gr.className="glc-g"; for(const [ic,l,v] of rows){ const d=document.createElement("div"); const s1=document.createElement("small"); s1.textContent=ic+" "+l; const s2=document.createElement("b"); s2.className="num"; s2.textContent=v; d.append(s2,s1); gr.appendChild(d); } o.appendChild(gr);
  if(g.mode==="mine"){ const sp=document.createElement("div"); sp.className="glc-split"; for(const [ic,l,v] of [["🙋",TX("אישי"),t.alone||0],["👫",TX("משותף (החלק שלך)"),t.spent-(t.alone||0)]]){ const d=document.createElement("div"); const a=document.createElement("b"); a.className="num"; a.textContent=fmt(v,showCur); const b=document.createElement("small"); b.textContent=ic+" "+l; d.append(a,b); sp.appendChild(d); } o.appendChild(sp); }
  const vs=document.createElement("div"); vs.className="glc-v"; vs.textContent= !t.visits.length ? TX("🧳 שולם מראש · עוד לא הגענו לכאן") : (t.visits.length>1?"🔁 "+t.visits.length+TX(" ביקורים: "):"🗓️ ")+t.visits.map(([a,b])=>sd(a)+(b?"–"+sd(b):TX(" ← עכשיו"))).join(" · ")+(t.est?TX(" · ההגעה משוערת (מתחילת הטיול)"):""); o.appendChild(vs);
  if(top.length){ const c=document.createElement("div"); c.className="glc-c"; c.textContent=top.map(([k,v])=>catName(k).split(" ")[0]+" "+Math.round(v/Math.max(1,t.spent)*100)+"%").join("  "); o.appendChild(c); }
  box.appendChild(o); buzz(8); sound("tick");
  if(!calm()) o.animate([{opacity:0,transform:"translateY(14px) scale(.96)"},{opacity:1,transform:"none"}],{duration:320,easing:"cubic-bezier(.2,.9,.3,1.2)"});
}
/* the places by hand: town, arrival, departure (or "still here"), and what that covers in the expenses */
let stopsEdit=false;
function renderStopsEditor(){
  const card=$("journey"); if(!card) return; let bar=$("jBar"), ed=$("jEdit");
  if(!bar){ bar=document.createElement("div"); bar.id="jBar"; bar.className="j-bar"; card.appendChild(bar); ed=document.createElement("div"); ed.id="jEdit"; ed.className="j-edit"; card.appendChild(ed); }
  bar.innerHTML="";
  const here=document.createElement("button"); here.type="button"; here.className="btn small"; here.textContent=TX("📍 איפה אנחנו?"); here.onclick=()=>{ buzz(6); askHere(true); };
  const edb=document.createElement("button"); edb.type="button"; edb.className="btn small"; edb.textContent=stopsEdit?TX("סגירה"):TX("✏️ היעדים שלנו"); edb.onclick=()=>{ stopsEdit=!stopsEdit; buzz(5); renderStopsEditor(); };
  bar.append(here); if(canWrite) bar.append(edb);
  ed.hidden=!stopsEdit; if(!stopsEdit){ ed.innerHTML=""; return; }
  ed.innerHTML="";
  const st=tripStart()||todayStr(), today=todayStr();
  const rows=tripStops().map(x=>({n:x.n,lat:x.lat,lng:x.lng,d:x.d0||x.d,e:x.e||"",at:x.at||0,by:x.by||null,pinned:!!x.pin,ctry:x.c||null}));
  /* first time with an automatic first stop: suggest the start of the trip as its arrival */
  if(rows.length&&rows[0].d>st&&!tripStops()[0].m) rows[0].d=st;
  const names=[...TOWNS.map(t=>t[0])].sort((a,b)=>a.localeCompare(b,"he"));
  const ex=S.items.filter(it=>it.kind!=="transfer");
  const sd=s=>{ const [y,m,d]=s.split("-").map(Number); return d+"."+m; };
  const list=document.createElement("div"); list.className="j-rows"; ed.appendChild(list);
  const draw=()=>{ list.innerHTML="";
    /* the same day-by-day split the globe uses, on the rows as they are now */
    const ord=rows.slice().sort((a,b)=>a.d.localeCompare(b.d)||a.at-b.at), own0=stayDays(ord.map(r=>({...r,e:r.e||null,m:1}))), own=new Map([...own0].map(([d,k])=>[d,ord[k]]));
    rows.forEach((r,i)=>{ const card=document.createElement("div"); card.className="j-stay";
      const top=document.createElement("div"); top.className="j-top";
      const num=document.createElement("span"); num.className="j-num"; num.textContent=String(i+1);
      const sel=document.createElement("select"); sel.setAttribute("aria-label",TX("יעד")); for(const n of names){ const o=document.createElement("option"); o.value=n; o.textContent=n; if(n===r.n) o.selected=true; sel.appendChild(o); }
      if(!names.includes(r.n)){ const o=document.createElement("option"); o.value=r.n; o.textContent=r.n; o.selected=true; sel.prepend(o); }
      { const o=document.createElement("option"); o.value="__other"; o.textContent=TX("✏️ עיר אחרת…"); sel.appendChild(o); }
      sel.onchange=()=>{ if(sel.value==="__other"){ const nm=(prompt(TX("איך קוראים לעיר?"),"")||"").trim().slice(0,40); if(!nm){ sel.value=r.n; return; }
          /* a city not in the list: at the place picked in "📍 איפה אנחנו" if it is the same name, else the country's main city
             until it is marked on the globe */
          const h=HERE&&HERE.name===nm?HERE:null, P=PLACE[S.localCur]||[r.lat,r.lng]; r.n=nm; r.lat=h?h.lat:P[0]; r.lng=h?h.lng:P[1]; r.ctry=S.localCur; r.pinned=!!h; draw(); return; }
        r.n=sel.value; const t=TOWNS.find(x=>x[0]===sel.value); if(t){ r.lat=t[1]; r.lng=t[2]; } };
      const x=document.createElement("button"); x.type="button"; x.className="j-x"; x.textContent="✕"; x.setAttribute("aria-label",TX("הסרת יעד")); x.onclick=()=>{ rows.splice(i,1); draw(); };
      top.append(num,sel,x); card.appendChild(top);
      /* a city of our own: its country, and its exact spot marked with a finger on the globe */
      if(!TOWNS.some(t=>t[0]===r.n)){ const row=document.createElement("div"); row.className="j-own";
        const cs=document.createElement("select"); cs.setAttribute("aria-label",TX("מדינה")); const near=Object.keys(PLACE).map(k=>[k,kmBetween(r.lat,r.lng,PLACE[k][0],PLACE[k][1])]).sort((a,b)=>a[1]-b[1])[0];
        if(!r.ctry) r.ctry=near?near[0]:S.localCur;
        for(const k of Object.keys(PLACE).filter(k=>CTRY[k]).sort((a,b)=>CTRY[a].split(" ").slice(1).join(" ").localeCompare(CTRY[b].split(" ").slice(1).join(" "),"he"))){ const o=document.createElement("option"); o.value=k; o.textContent=CTRY[k]; if(k===r.ctry) o.selected=true; cs.appendChild(o); }
        cs.onchange=()=>{ r.ctry=cs.value; const P=PLACE[cs.value]; if(P&&!r.pinned){ r.lat=P[0]; r.lng=P[1]; } else if(P&&kmBetween(r.lat,r.lng,P[0],P[1])>2500){ r.lat=P[0]; r.lng=P[1]; r.pinned=false; } draw(); };
        const pin=document.createElement("button"); pin.type="button"; pin.className="btn small j-pin"; pin.textContent= r.pinned ? TX("🎯 סומן · לסמן שוב") : TX("🎯 לסמן על הגלובוס");
        pin.onclick=()=>pickOnGlobe(r.n,[r.lat,r.lng],(lat,lng)=>{ r.lat=lat; r.lng=lng; r.pinned=true; draw(); });
        const st=document.createElement("small"); st.className="j-own-st"; st.textContent= r.pinned ? TX("📍 במקום שסימנתם") : TX("📍 בינתיים על העיר הראשית של המדינה");
        row.append(cs,pin,st); card.appendChild(row); }
      const dates=document.createElement("div"); dates.className="j-dates";
      const lab=(t,inp)=>{ const l=document.createElement("label"); l.className="j-lab"; const s=document.createElement("span"); s.textContent=t; l.append(s,inp); return l; };
      const a=document.createElement("input"); a.type="date"; a.value=r.d; a.min=st; a.max=today; a.onchange=()=>{ r.d=a.value; draw(); };
      dates.appendChild(lab(TX("🛬 הגעה"),a));
      if(r.e){ const b=document.createElement("input"); b.type="date"; b.value=r.e; b.min=r.d; b.max=today; b.onchange=()=>{ r.e=b.value; draw(); };
        const l=lab(TX("🛫 עזיבה"),b); const still=document.createElement("button"); still.type="button"; still.className="j-still"; still.textContent=TX("עוד כאן"); still.onclick=()=>{ r.e=""; draw(); }; l.appendChild(still); dates.appendChild(l); }
      else { const l=document.createElement("div"); l.className="j-lab"; const s=document.createElement("span"); s.textContent=TX("🛫 עזיבה"); const b=document.createElement("button"); b.type="button"; b.className="j-here"; b.textContent=TX("✓ עוד לא עזבנו · לחיצה כשעוזבים");
        b.onclick=()=>{ const nx=rows[i+1]; r.e=nx?nx.d:today; draw(); }; l.append(s,b); dates.appendChild(l); }
      card.appendChild(dates);
      /* what these dates cover in the expenses (counted exactly as the globe will), so a wrong date shows at once */
      const mine=[...own].filter(([,k])=>k===r).map(([d])=>d).sort(), set=new Set(mine), its=ex.filter(it=>it.town ? it.town===r.n&&rows.filter(q=>q.n===r.n).sort((a,b)=>a.d.localeCompare(b.d)).filter((q,j)=>j===0||q.d<=(it.date||"")).pop()===r : set.has(it.date)), span=mine.length, sum=its.reduce((s,it)=>s+spend(it),0);
      const info=document.createElement("div"); info.className="j-info"; info.textContent= r.e&&r.e<r.d ? TX("⚠️ תאריך העזיבה לפני ההגעה") : span>0 ? TX("לפי ההוצאות: ")+(span===1?TX("יום אחד"):span+TX(" ימים"))+" ("+sd(mine[0])+(span>1?"–"+sd(mine[span-1]):"")+") · "+its.length+TX(" הוצאות · ")+fmt(sum,showCur) : TX("אין ימים ליעד הזה (יעד אחר מכסה את התאריכים)");
      card.appendChild(info);
      list.appendChild(card); }); };
  draw();
  const add=document.createElement("button"); add.type="button"; add.className="btn small"; add.textContent=TX("➕ יעד נוסף");
  add.onclick=()=>{ const last=rows[rows.length-1];
    /* arrival: the day the last place was left, or the next day with expenses after its arrival (dates can be changed) */
    let d= !last ? st : last.e ? last.e : (ex.map(i=>i.date).filter(x=>x>last.d).sort()[0]||today); if(d>today) d=today;
    const t=TOWNS.find(x=>x[0]==="בנגקוק"); rows.push({n:t[0],lat:t[1],lng:t[2],d,e:"",at:Date.now(),by:me||null}); draw(); setTimeout(()=>{ const s=list.querySelectorAll("select"); s[s.length-1]&&s[s.length-1].focus(); },60); };
  const save=document.createElement("button"); save.type="button"; save.className="btn primary small"; save.textContent=TX("שמירה");
  save.onclick=async()=>{ const clean=rows.filter(r=>r.n&&/^\d{4}-\d{2}-\d{2}$/.test(r.d)).map(r=>({n:r.n,lat:r.lat,lng:r.lng,d:r.d,e:/^\d{4}-\d{2}-\d{2}$/.test(r.e)?r.e:null,m:1,at:r.at||Date.now(),by:r.by||me||null,...(r.pinned?{pin:1}:{}),...(r.ctry&&!TOWNS.some(t=>t[0]===r.n)?{c:r.ctry}:{})})).sort((a,b)=>a.d.localeCompare(b.d)||a.at-b.at);
    const ok=await patchTrip(curTrip,{stops:clean}); if(ok){ STOPS=[]; stopsEdit=false; const T=tripById(curTrip); if(T) T.stops=clean; for(const id of ["jMap","jMapMe"]){ const b=$(id); if(b) b.innerHTML=""; } GLOBE=null; GLOBE_ME=null; renderJourneys(); toast(TX("🧭 היעדים עודכנו")); } };
  const f=document.createElement("div"); f.className="actions"; f.append(add,save); ed.appendChild(f);
}
/* when it first comes into view: from the whole earth to where you have been, then the route draws itself */
function globeWhenSeen(box,g){ if(box.__io) box.__io.disconnect(); if(!("IntersectionObserver" in window)||calm()){ Object.assign(g,{lon:g.fit.lon,lat:g.fit.lat,R:g.fit.R,draw:1,flown:true}); drawGlobe(g); return; }
  const io=new IntersectionObserver(es=>{ if(!es.some(e=>e.isIntersecting)) return; io.disconnect(); g.flown=true;
    const from={lon:g.lon,lat:g.lat,R:g.R}, to=g.fit, t0=performance.now(), T1=1900, T2=1300;
    const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
    const step=n=>{ if(g.cv.__g!==g) return; const t=Math.min(1,(n-t0)/T1), e=ease(t);
      g.lon=from.lon+(to.lon-from.lon)*e; g.lat=from.lat+(to.lat-from.lat)*e; g.R=Math.exp(Math.log(from.R)+(Math.log(to.R)-Math.log(from.R))*Math.min(1,e*1.15));
      g.draw=Math.max(0,Math.min(1,(n-t0-T1*0.75)/T2)); drawGlobe(g); if(n-t0<T1+T2) requestAnimationFrame(step); else { g.draw=1; drawGlobe(g); } };
    requestAnimationFrame(step); },{threshold:.4}); box.__io=io; io.observe(box); }
/* sideways turns the globe (up/down still scrolls the page), a double tap flies out and back, a tap on a place opens its card */
function globeInput(cv){
  if(cv.__wired) return; cv.__wired=true; const pts=new Map(); let lastTap=0, d0=0, R0=0, tapAt=null;
  cv.style.touchAction="pan-y";
  cv.addEventListener("pointerdown",e=>{ cv.setPointerCapture(e.pointerId); pts.set(e.pointerId,[e.clientX,e.clientY]); tapAt=[e.clientX,e.clientY,Date.now()]; const g=cv.__g; if(!g) return; g.drag=true;
    if(pts.size===2){ const [a,b]=[...pts.values()]; d0=Math.hypot(a[0]-b[0],a[1]-b[1]); R0=g.R; }
    const now=Date.now(); if(pts.size===1&&now-lastTap<300){ const out=g.R>Math.min(g.W,g.H)*.6; flyGlobe(out?{lon:g.lon,lat:g.lat*.3,R:Math.min(g.W,g.H)*.42}:g.fit,g); } lastTap=now; });
  cv.addEventListener("pointermove",e=>{ const p=pts.get(e.pointerId); if(!p) return; const g=cv.__g; if(!g) return;
    if(pts.size===1){ const k=57.3/g.R; g.lon-=(e.clientX-p[0])*k; g.lat=Math.max(-80,Math.min(80,g.lat+(e.clientY-p[1])*k)); }
    pts.set(e.pointerId,[e.clientX,e.clientY]);
    if(pts.size===2){ const [a,b]=[...pts.values()]; const d=Math.hypot(a[0]-b[0],a[1]-b[1]); if(d0) g.R=Math.max(Math.min(g.W,g.H)*.3,Math.min(12000,R0*d/d0)); }
    if(!g.raf) g.raf=requestAnimationFrame(()=>{ g.raf=0; drawGlobe(g); }); });
  cv.addEventListener("pointerup",e=>{ const g=cv.__g; if(g&&tapAt&&Math.hypot(e.clientX-tapAt[0],e.clientY-tapAt[1])<8&&Date.now()-tapAt[2]<500){ const r=cv.getBoundingClientRect(), x=e.clientX-r.left, y=e.clientY-r.top;
      if(g.pick){ const ll=gunproj(g,x,y); if(ll){ cv.parentNode.classList.remove("picking"); g.pick(ll[0],ll[1]); } tapAt=null; return; }
      const h=(g.hits||[]).map(h=>[h,Math.hypot(h.x-x,h.y-y)]).filter(([h,d])=>d<=h.r).sort((a,b)=>a[1]-b[1])[0]; townCard(h?h[0].t:null,g); } tapAt=null; });
  const up=e=>{ pts.delete(e.pointerId); if(pts.size<2) d0=0; if(!pts.size&&cv.__g) cv.__g.drag=false; };
  cv.addEventListener("pointerup",up); cv.addEventListener("pointercancel",up);
}
function flyGlobe(to,g){ g=g||GLOBE; if(!g) return; const from={lon:g.lon,lat:g.lat,R:g.R}, t0=performance.now(), T=1100; buzz(6);
  const step=n=>{ const t=Math.min(1,(n-t0)/T), e=1-Math.pow(1-t,3); g.lon=from.lon+(to.lon-from.lon)*e; g.lat=from.lat+(to.lat-from.lat)*e; g.R=Math.exp(Math.log(from.R)+(Math.log(to.R)-Math.log(from.R))*e); drawGlobe(g); if(t<1) requestAnimationFrame(step); };
  requestAnimationFrame(step); }
function drawJourney(){}

/* ================= good morning: a short card the first time the app opens each day ================= */
/* celebrations wait while a sheet is open (adding an expense, the account…) so they never cover what you are doing */
const sheetOpen=()=>!!document.querySelector(".sheet-bg:not([hidden])");
function morning(){
  const k="trip-morning-"+(me||""), t=todayStr(); if(!loaded||!me||load(k)===t||document.documentElement.dataset.quick) return;
  /* it is a hello, not an interruption: if you were busy in the first seconds, skip it for today */
  if(sheetOpen()||performance.now()>12000){ store(k,t); return; } store(k,t);
  if(calm()) return;
  const h=new Date().getHours(), hi= h<5?TX("לילה טוב"):h<12?TX("בוקר טוב"):h<17?TX("צהריים טובים"):h<21?TX("ערב טוב"):TX("לילה טוב");
  const st=tripStart(), day= st&&st<=t ? daysBetween(st,t)+1 : null;
  const here=hereNow&&hereNow(); const town= here? (nearTown(here.lat,here.lng)||{}).name : null;
  const y=new Date(); y.setDate(y.getDate()-1); const ys=y.getFullYear()+"-"+String(y.getMonth()+1).padStart(2,"0")+"-"+String(y.getDate()).padStart(2,"0");
  const yday=spreadAll(S.items.filter(it=>it.kind!=="transfer")).filter(it=>it.date===ys).reduce((a,it)=>a+spend(it),0);
  const sky=($("hero")&&$("hero").dataset.sky)||"day";
  const o=document.createElement("div"); o.className="morning"; o.dataset.sky=sky; o.setAttribute("role","dialog"); o.setAttribute("aria-label",hi);
  const ic= sky==="night"?"🌙":sky==="dusk"?"🌅":"☀️";
  o.innerHTML=TX('<div class="mn-orb"></div><div class="mn-in"><div class="mn-ic"></div><h2></h2><p class="mn-day"></p><p class="mn-y"></p><small>נגיעה כדי להמשיך</small></div>');
  o.querySelector(".mn-ic").textContent=ic; o.querySelector("h2").textContent=hi+", "+nm(me);
  const dayLine=tw=>[day?TX("יום ")+day+TX(" בטיול"):null,tw].filter(Boolean).join(" · ")||(S.trip||"");
  o.querySelector(".mn-day").textContent=dayLine(town);
  /* the place may arrive a moment after the card opens */
  if(!town) window.__mnTown=tw=>{ const e=o.querySelector(".mn-day"); if(o.isConnected&&e) e.textContent=dayLine(tw); };
  o.querySelector(".mn-y").textContent= yday>0 ? TX("אתמול הוצאתם ביחד ")+fmt(yday,showCur) : TX("אתמול לא נרשמו הוצאות משותפות");
  document.body.appendChild(o); buzz(8);
  const bye=()=>{ if(!o.isConnected) return; o.classList.add("out"); setTimeout(()=>o.remove(),520); };
  o.addEventListener("click",bye); setTimeout(bye,3200);
}

/* ================= medals: little milestones along the way ================= */
const MEDALS=[
  ["first","🧾",TX("ההוצאה הראשונה"),TX("רשמתם את ההוצאה הראשונה"),d=>d.n>=1],
  ["n50","🎯",TX("50 הוצאות"),TX("50 הוצאות משותפות"),d=>d.n>=50],
  ["n100","💯",TX("100 הוצאות"),TX("100 הוצאות משותפות"),d=>d.n>=100],
  ["n250","🏆",TX("250 הוצאות"),TX("250 הוצאות משותפות"),d=>d.n>=250],
  ["week","🎒",TX("שבוע בדרכים"),TX("7 ימים בטיול"),d=>d.day>=7],
  ["month","🗺️",TX("חודש בדרכים"),TX("30 ימים בטיול"),d=>d.day>=30],
  ["d100","🌏",TX("100 ימים"),TX("100 ימים בטיול"),d=>d.day>=100],
  ["c2","🛂",TX("מדינה חדשה"),TX("הוצאות בשתי מדינות"),d=>d.countries>=2],
  ["c4","✈️",TX("ארבע מדינות"),TX("הוצאות בארבע מדינות"),d=>d.countries>=4],
  ["streak7","🔥",TX("שבוע ברצף"),TX("7 ימים ברצף עם רישום"),d=>d.streak>=7],
  ["settle","🤝",TX("חשבון נקי"),TX("סגרתם חשבון בפעם הראשונה"),d=>d.transfers>=1],
  ["thrift","🌱",TX("שבוע חסכוני"),TX("7 ימים אחרונים מתחת לממוצע"),d=>d.thrift],
  ["owl","🦉",TX("ינשוף לילה"),TX("הוצאה שנרשמה אחרי חצות"),d=>d.owl],
  ["towns3","📍",TX("שלוש ערים"),TX("שלוש עצירות במסע"),d=>d.towns>=3],
  ["towns10","🧭",TX("עשר ערים"),TX("עשר עצירות במסע"),d=>d.towns>=10]];
/* an action can be undone for ~10 seconds: medals only count what stayed */
let UNDO_MS=12000;
function medalData(){
  const cut=Date.now()-UNDO_MS, kept=S.items.filter(it=>!(it.createdAt>cut));
  const ex=kept.filter(it=>it.kind!=="transfer"), t=todayStr(), st=tripStart();
  const day= st&&st<=t ? daysBetween(st,t)+1 : 0;
  const countries=new Set(ex.map(it=>locOf(it)).filter(k=>k&&k!=="prep"&&k!=="?")).size;
  const onTrip=ex.filter(it=>st&&it.date>=st&&locOf(it)!=="prep"), tot=onTrip.reduce((a,it)=>a+ils(it),0), avg=day>0?tot/day:0;
  const w=new Date(); w.setDate(w.getDate()-7); const ws=w.getFullYear()+"-"+String(w.getMonth()+1).padStart(2,"0")+"-"+String(w.getDate()).padStart(2,"0");
  const last7=onTrip.filter(it=>it.date>ws&&it.date<t).reduce((a,it)=>a+ils(it),0);
  const owl=ex.some(it=>{ try{ const h=+new Date(it.createdAt).toLocaleTimeString("en-GB",{hour:"2-digit",hour12:false,...(it.tz?{timeZone:it.tz}:{})}).slice(0,2); return h>=0&&h<4; }catch(e){ return false; } });
  return {n:ex.length,day,countries,streak:streak(),transfers:kept.filter(it=>it.kind==="transfer").length,thrift:day>=14&&avg>0&&last7<avg*7*0.9,owl,towns:journeyLegs().length};
}
function medalsNow(){ const d=medalData(); return MEDALS.filter(m=>{ try{ return m[4](d); }catch(e){ return false; } }).map(m=>m[0]); }
let medalQ=[], medalBusy=false;
function checkMedals(){
  if(!loaded||!me) return; if(sheetOpen()){ clearTimeout(window.__mdT); window.__mdT=setTimeout(checkMedals,4000); return; } const k="trip-medals-"+me; const seen=new Set((load(k)||"").split(",").filter(Boolean)); const first=!load(k);
  /* something new may still be undone: look again once the undo time is over */
  if(S.items.some(it=>it.createdAt>Date.now()-UNDO_MS)){ clearTimeout(window.__mdU); window.__mdU=setTimeout(checkMedals,UNDO_MS+800); }
  const now=medalsNow(), fresh=now.filter(id=>!seen.has(id));
  /* a medal whose reason was undone (a test settle-up, a deleted expense) is taken back */
  const keep=[...seen].filter(id=>now.includes(id)); if(!first&&keep.length!==seen.size&&!fresh.length){ store(k,keep.join(",")||","); return; }
  if(!fresh.length) return;
  store(k,[...new Set([...keep,...now])].join(","));
  /* the first time: no parade of old ones, one note with how many there are */
  if(first){ if(now.length>1) setTimeout(()=>!sheetOpen()&&cheer(TX("🏅 כבר יש לכם ")+now.length+TX(" מדליות"),TX("לאוסף"),()=>{ fillAcct(); openSheet("acctSheet"); setTimeout(()=>$("medalBox")&&$("medalBox").scrollIntoView({behavior:"smooth",block:"center"}),300); }),4200); else if(now.length===1){ medalQ.push(now[0]); showMedal(); } return; }
  medalQ.push(...fresh); showMedal();
}
function showMedal(){
  if(medalBusy||!medalQ.length) return; if(sheetOpen()){ setTimeout(showMedal,3000); return; } const id=medalQ.shift(), m=MEDALS.find(x=>x[0]===id); if(!m) return showMedal();
  if(calm()){ toast(m[1]+TX(" מדליה חדשה: ")+m[2]); return showMedal(); }
  medalBusy=true; const o=document.createElement("div"); o.className="medal-o"; o.setAttribute("role","dialog"); o.setAttribute("aria-label",TX("מדליה חדשה: ")+m[2]);
  o.innerHTML=TX('<div class="medal"><div class="medal-f"><span></span></div><div class="medal-b"></div></div><div class="medal-t"><small>מדליה חדשה</small><b></b><span></span></div>');
  o.querySelector(".medal-f span").textContent=m[1]; o.querySelector(".medal-t b").textContent=m[2]; o.querySelector(".medal-t span").textContent=m[3];
  document.body.appendChild(o); buzz([10,40,10,40,24]); sound("chime"); setTimeout(confetti,700);
  const bye=()=>{ if(!o.isConnected) return; o.classList.add("out"); setTimeout(()=>{ o.remove(); medalBusy=false; setTimeout(showMedal,300); },450); };
  o.addEventListener("click",bye); setTimeout(bye,3600);
}
function renderMedals(){
  const box=$("medalGrid"); if(!box) return; box.innerHTML=""; const have=new Set(loaded?medalsNow():[]);
  /* the ones you already have come first (in their usual order), then the locked ones */
  for(const m of [...MEDALS.filter(x=>have.has(x[0])),...MEDALS.filter(x=>!have.has(x[0]))]){ const d=document.createElement("div"); d.className="mdl"+(have.has(m[0])?" on":""); d.title=m[3];
    const i=document.createElement("span"); i.className="mdl-i"; i.textContent=have.has(m[0])?m[1]:"🔒"; const t=document.createElement("b"); t.textContent=m[2]; const s=document.createElement("small"); s.textContent=m[3];
    d.append(i,t,s); box.appendChild(d); }
  $("medalCount").textContent=have.size+TX(" מתוך ")+MEDALS.length;
}

function renderStats(){
  try{ renderRecords(); }catch(e){}
  const mineOk=!!me;
  if(!mineOk) stScope="trip";
  try{ renderJourney("shared"); }catch(e){}
  seg($("stScope"),mineOk?[["trip",TX("כל הטיול")],["mine",TX("שלי")]]:[["trip",TX("כל הטיול")]],v=>v===stScope,v=>{stScope=v; locScope= v==="mine"?"both":"couple"; renderStats();});
  const items=statItems();
  const byMonth={}; let all=0;
  for(const it of items){ const m=monthOf(it); if(!m) continue; const v=spend(it); byMonth[m]=(byMonth[m]||0)+v; all+=v; }
  const months=Object.keys(byMonth).sort();
  if(!stMonth||(stMonth!=="all"&&!byMonth[stMonth])) stMonth= byMonth[thisMonth()]?thisMonth():(months[months.length-1]||thisMonth());
  const ALL=stMonth==="all", inMon=it=> ALL || monthOf(it)===stMonth, mLabel= ALL ? TX("כל הטיול") : monthName(stMonth,true);
  /* monthly bars: one series, one hue; the chosen month is emphasized */
  const M=$("stMonths"); M.innerHTML="";
  const max=Math.max(1,...months.map(m=>byMonth[m]));
  if(!months.length){ M.innerHTML=TX('<div class="hint" style="align-self:center">עוד אין הוצאות.</div>'); }
  /* "everything so far": one more choice before the months */
  if(months.length>1){ const b=document.createElement("button"); b.type="button"; b.className="mbar mall"; b.setAttribute("role","listitem"); b.setAttribute("aria-pressed",String(ALL)); b.setAttribute("aria-label",TX("כל הטיול עד עכשיו: ")+fmt(all,showCur));
    const v=document.createElement("span"); v.className="v num"; v.textContent=fmt(all,showCur); const c=document.createElement("span"); c.className="col"; c.textContent="∑"; const l=document.createElement("span"); l.className="l"; l.textContent=TX("עד עכשיו");
    b.append(v,c,l); b.onclick=()=>{ stMonth="all"; renderStats(); }; M.appendChild(b); }
  for(const m of months){
    const b=document.createElement("button"); b.type="button"; b.className="mbar"; b.setAttribute("role","listitem"); b.setAttribute("aria-pressed",String(m===stMonth));
    b.setAttribute("aria-label",monthName(m,true)+": "+fmt(byMonth[m],showCur)); b.title=monthName(m,true)+": "+fmt(byMonth[m],showCur);
    const v=document.createElement("span"); v.className="v num"; v.textContent=fmt(byMonth[m],showCur);
    const c=document.createElement("span"); c.className="col"; c.style.height=Math.max(3,Math.round(byMonth[m]/max*120))+"px";
    const l=document.createElement("span"); l.className="l"; l.textContent=monthName(m,false);
    b.append(v,c,l); b.onclick=()=>{ stMonth=m; renderStats(); }; M.appendChild(b);
  }
  const inM=items.filter(inMon);
  const tot=inM.reduce((s,it)=>s+spend(it),0);
  /* per day = calendar days, as everywhere else: from the month's first expense to today (this month) or to its last one */
  const md=inM.map(it=>it.date).filter(Boolean).sort(), mEnd= (ALL||stMonth===thisMonth()) ? todayStr() : md[md.length-1];
  const days= md.length&&mEnd>=md[0] ? daysBetween(md[0],mEnd)+1 : 1;
  $("stLbl").textContent= stScope==="mine" ? TX("ההוצאות של ")+nm(me) : TX("ההוצאות של כל הטיול");
  $("stMonthName").textContent=mLabel;
  { const mn=stScope==="mine"; $("stMonTitle").textContent=mn?TX("📅 כמה הוצאת בכל חודש"):TX("📅 כמה הוצאנו בכל חודש"); $("stRecTitle").textContent=mn?TX("🏆 שיאי הטיול המשותף"):TX("🏆 שיאי הטיול"); $("jTitle").textContent=mn?TX("🧭 המסע שלי"):TX("🧭 המסע שלנו"); }
  money($("stMonthTotal"),tot,showCur,"stm:"+stScope);
  if(stScope==="mine"){
    /* summary split: alone (personal) vs. my part of what we shared */
    const sum=list=>list.filter(inMon).reduce((s,it)=>s+spend(it),0);
    const own= acct&&acctFor===me ? sum(spreadAll(PT())) : 0, shared=sum(spreadAll(myShareItems()));   /* the same expenses as the total above, so the two parts always add up to it */
    const others=active().filter(p=>p.id!==me).map(p=>p.name);
    $("stCount").textContent=fmt(own,showCur); $("stL1").textContent=TX("🙋 לבד (אישי)");
    $("stPerDay").textContent=fmt(shared,showCur); $("stL2").textContent="👫 "+(others.length===1?TX("עם ")+others[0]:TX("משותף"))+TX(" (החלק שלך)");
    $("stAllTime").textContent=fmt(own+shared,showCur); $("stL3").textContent= ALL ? TX("💜 ביחד בטיול") : TX("💜 ביחד החודש");
  }else{
    $("stCount").textContent=nUniq(inM); $("stL1").textContent=TX("הוצאות");
    $("stPerDay").textContent=fmt(tot/days,showCur); $("stL2").textContent=TX("ממוצע ליום");
    $("stAllTime").textContent=fmt(all,showCur); $("stL3").textContent=TX("כל הטיול");
  }
  showinRow($("stShowin"));
  const lock=$("stLock"); lock.hidden=!(stScope==="mine"&&!(acct&&acctFor===me));
  lock.textContent=TX("כרגע מוצג רק החלק שלך בהוצאות המשותפות. כדי לכלול גם את ההוצאות האישיות, נכנסים פעם אחת ל\"האישי שלי\" עם הסיסמה.");
  /* by category, with amount and share */
  const cats={}; for(const it of inM){ const k=catKey(it); cats[k]=(cats[k]||0)+spend(it); }
  $("stCatTitle").textContent=TX("📊 על מה הלך הכסף ")+(ALL?TX("בכל הטיול"):TX("ב")+monthName(stMonth,true).split(" ")[0]);
  const C=$("stCats"); C.innerHTML="";
  const ent=Object.entries(cats).sort((x,y)=>y[1]-x[1]); const cmax=ent[0]?.[1]||1;
  if(!ent.length) C.innerHTML=TX('<div class="hint">אין הוצאות בחודש הזה.</div>');
  for(const [k,v] of ent){
    const r=document.createElement("div"); r.className="cat";
    r.innerHTML='<span></span><div class="bar"><i></i></div><span class="amtpct"><b class="num"></b><small class="num"></small></span>';
    r.children[0].textContent=catName(k); r.querySelector("i").style.width=(v/cmax*100).toFixed(1)+"%";
    r.querySelector("b").textContent=fmt(v,showCur); r.querySelector("small").textContent=pctTxt(v,tot||1);
    r.title=catName(k)+": "+fmt(v,showCur); C.appendChild(r);
  }
  /* by country, across the whole trip */
  /* the country card has its own switch: couple (shared expenses) or personal (only my own) */
  const canMine=!!me; if(!canMine) locScope="couple";
  seg($("stLocScope"),canMine?[["couple",TX("👫 זוגי")],["mine",TX("🙋 אישי")],["both",TX("💜 משולב")]]:[["couple",TX("👫 זוגי")]],v=>v===locScope,v=>{locScope=v;renderStats();});
  const mineP= acct&&acctFor===me ? PT() : [];
  /* both: my own expenses plus my part of the shared ones */
  const locItems=spreadAll( locScope==="mine" ? mineP : locScope==="both" ? [...myShareItems(),...mineP] : S.items.filter(it=>it.kind!=="transfer") );
  $("stLocNote").hidden=!((locScope==="mine"||locScope==="both")&&!(acct&&acctFor===me));
  /* one rule everywhere: anything dated before the trip started counts as "before the trip", and a country's days are
     the calendar days from the first to the last day there (days without expenses count too, as in the daily average) */
  const stC=tripStart(), tdC=todayStr();
  $("stLocTitle").textContent=TX("🌏 לפי מדינה · ")+(ALL?TX("כל הטיול"):monthName(stMonth,true).split(" ")[0]);
  const PCc=placeCtx(); const byC={}; for(const it of locItems.filter(inMon)){ const k=PCc.effLoc(it); const o=byC[k]||(byC[k]={v:0,days:new Set(),min:null,max:null}); o.v+=spend(it); if(it.date){ o.days.add(it.date); if(!o.min||it.date<o.min) o.min=it.date; if(!o.max||it.date>o.max) o.max=it.date; } }
  /* days in a country: from the first day there (not before the trip) to the last, or to today while you're there; within the chosen month */
  const mFrom= ALL ? null : stMonth+"-01";
  for(const [k,o] of Object.entries(byC)){ if(k==="prep"||k==="?"||!o.min) continue; let from=o.min; if(stC&&from<stC) from=stC; if(mFrom&&from<mFrom) from=mFrom;
    const end= k===S.localCur&&!S.home&&(ALL||stMonth===thisMonth()) ? tdC : o.max; o.span= end>=from ? daysBetween(from,end)+1 : 0; }
  const ce=Object.entries(byC).sort((x,y)=>y[1].v-x[1].v); const cm=ce[0]?.[1].v||1; const CC=$("stCountries"); CC.innerHTML="";
  if(!ce.length) CC.innerHTML=TX('<div class="hint">עוד אין הוצאות.</div>');
  for(const [k,o] of ce){
    const r=document.createElement("div"); r.className="cat";
    r.innerHTML='<span></span><div class="bar"><i></i></div><span class="amtpct"><b class="num"></b><small></small></span>';
    r.children[0].textContent=locName(k); r.querySelector("i").style.width=(o.v/cm*100).toFixed(1)+"%"; if(k!=="?"){ r.classList.add("tap"); r.title=TX("סיכום של ")+locName(k); r.onclick=()=>openRecap(k); }
    r.querySelector("b").textContent=fmt(o.v,showCur);
    const n=o.span||o.days.size; { const sm=r.querySelector("small"); sm.textContent=""; if(!(k==="prep"||k==="?")&&o.span!==0){ const pd=document.createElement("b"); pd.className="num pd"; pd.textContent=fmt(o.v/(n||1),showCur); sm.append(pd,TX(" ליום · ")+(n===1?TX("יום אחד"):n+TX(" ימים"))); } }
    CC.appendChild(r);
  }
  /* who paid (whole trip only) */
  $("stPayersCard").hidden= stScope!=="trip";
  if(stScope==="trip"){
    const pay={}; for(const it of inM){ const pf=payFrac(it); for(const k in pf) pay[k]=(pay[k]||0)+spend(it)*pf[k]; }
    const Pp=$("stPayers"); Pp.innerHTML=""; const pe=Object.entries(pay).sort((x,y)=>y[1]-x[1]); const pmax=pe[0]?.[1]||1;
    if(!pe.length) Pp.innerHTML=TX('<div class="hint">אין הוצאות בחודש הזה.</div>');
    for(const [id,v] of pe){
      const r=document.createElement("div"); r.className="cat";
      r.innerHTML='<span></span><div class="bar"><i></i></div><span class="amtpct"><b class="num"></b><small class="num"></small></span>';
      r.children[0].textContent=nm(id); r.querySelector("i").style.width=(v/pmax*100).toFixed(1)+"%";
      r.querySelector("b").textContent=fmt(v,showCur); r.querySelector("small").textContent=pctTxt(v,tot||1); Pp.appendChild(r);
    }
  }
  if(window.DEEP) DEEP.side();
}

/* ---- amounts are typed with thousands separators: 25,000 or 1,250.50 ---- */
function group(s){
  s=String(s);
  /* a decimal comma ("1,5", "12,50", or one just typed) when there is no dot and only one comma */
  if(!s.includes(".")&&(s.match(/,/g)||[]).length===1&&/,\d{0,2}$/.test(s)&&!/^\d{1,3}(,\d{3})+$/.test(s)) s=s.replace(",",".");
  s=s.replace(/,/g,"").replace(/[^\d.]/g,"");
  const i=s.indexOf("."); let int=i<0?s:s.slice(0,i); const frac=i<0?null:s.slice(i+1).replace(/\./g,"").slice(0,2);
  int=int.replace(/^0+(?=\d)/,"");
  const g=int.replace(/\B(?=(\d{3})+(?!\d))/g,",");
  return frac===null? g : (g||"0")+"."+frac;
}
function liveGroup(el){
  el.addEventListener("input",e=>{
    const raw=el.value, pos=el.selectionStart??raw.length;
    /* the commas already in the field are thousands commas that we put there: deleting a digit from "4,900" gives 490, not 4.90.
       Only a comma typed right now (the decimal key on some keyboards) is a decimal point; pasted text keeps the old guess. */
    const typed=!!(e&&e.data&&e.data.includes(","))&&raw[pos-1]===",", pasted=!!(e&&e.inputType==="insertFromPaste");
    const s= typed ? raw.slice(0,pos-1).replace(/,/g,"")+"."+raw.slice(pos).replace(/,/g,"") : pasted ? raw : raw.replace(/,/g,"");
    const before= typed ? raw.slice(0,pos-1).replace(/[^\d.]/g,"").length+1 : raw.slice(0,pos).replace(/[^\d.]/g,"").length;   /* digits and dot left of the caret */
    const out=group(s); if(out===raw) return;
    el.value=out;
    let n=0, c=0; while(c<out.length&&n<before){ if(/[\d.]/.test(out[c])) n++; c++; }
    try{ el.setSelectionRange(c,c); }catch(e){}
  });
}
for(const id of ["fAmt","pAmt","cA","cB","cwAmt","cwFee","caAmt","cxAmt","cxGot","budAmt","budSAmt"]) liveGroup($(id));
$("fAmt").addEventListener("input",()=>{ if(form.payer==="multi"){ if(form.pbLast) paidByRest(form.pbLast); paidByNote(); } });
/* ================= sound: tiny sounds made on the fly (no files), with a switch in settings =================
   On iPhone the "ambient" audio session means the silent switch also silences these. */
const SND={ctx:null,on:()=>load("trip-sound")!=="off"};
function sndCtx(){ if(SND.ctx) return SND.ctx; try{ try{ if(navigator.audioSession) navigator.audioSession.type="ambient"; }catch(e){}
  const C=window.AudioContext||window.webkitAudioContext; if(!C) return null; SND.ctx=new C(); }catch(e){ return null; } return SND.ctx; }
document.addEventListener("pointerdown",()=>{ const c=SND.ctx; if(c&&c.state==="suspended") c.resume().catch(()=>{}); },{passive:true});
function tone(c,f,t0,dur,vol,type,glide){ const o=c.createOscillator(), g=c.createGain(); o.type=type||"sine"; o.frequency.setValueAtTime(f,t0); if(glide) o.frequency.exponentialRampToValueAtTime(glide,t0+dur);
  g.gain.setValueAtTime(0.0001,t0); g.gain.exponentialRampToValueAtTime(vol,t0+0.008); g.gain.exponentialRampToValueAtTime(0.0001,t0+dur); o.connect(g).connect(c.destination); o.start(t0); o.stop(t0+dur+0.02); }
function sound(kind){
  if(!SND.on()||calm()) return; const c=sndCtx(); if(!c) return; if(c.state==="suspended") c.resume().catch(()=>{});
  const t=c.currentTime+0.01;
  if(kind==="coin"){ tone(c,1568,t,.16,.07,"triangle"); tone(c,2093,t+.07,.28,.06,"triangle"); }
  else if(kind==="tick"){ tone(c,900,t,.035,.025,"square"); }
  else if(kind==="swoosh"){ tone(c,620,t,.22,.045,"sine",160); }
  else if(kind==="chime"){ [1046,1318,1568,2093].forEach((f,i)=>tone(c,f,t+i*.09,.5,.045,"sine")); }
  else if(kind==="stamp"){ tone(c,160,t,.16,.11,"triangle",55); tone(c,70,t+.01,.22,.09,"sine",40); }
  else if(kind==="coins"){ for(let i=0;i<5;i++) tone(c,1500+Math.random()*700,t+i*.06,.12,.035,"triangle"); }
}

/* ================= our own amount keypad (phones): big keys, a tap of haptics, quick amounts ================= */
const touchy=(()=>{ try{ return matchMedia("(pointer:coarse)").matches; }catch(e){ return false; } })();
function niceAmt(v){ if(!(v>0)) return 0; const p=Math.pow(10,Math.floor(Math.log10(v))), m=v/p; return (m<1.5?1:m<3.5?2:m<7.5?5:10)*p; }
function keypad(inputId,curOf,nextId){
  const inp=$(inputId); if(!inp||!touchy) return;
  inp.setAttribute("inputmode","none");   /* our keys instead of the phone keyboard */
  const box=document.createElement("div"); box.className="kpad"; box.hidden=true; box.setAttribute("role","group"); box.setAttribute("aria-label",TX("מקשי סכום"));
  const quick=document.createElement("div"); quick.className="kp-quick"; box.appendChild(quick);
  const grid=document.createElement("div"); grid.className="kp-grid"; box.appendChild(grid);
  const keys=["1","2","3","4","5","6","7","8","9",".","0","⌫"];
  const set=v=>{ inp.value=v; inp.dispatchEvent(new Event("input",{bubbles:true})); };
  const raw=()=>String(inp.value||"").replace(/,/g,"");
  /* A key acts the moment it is touched. On iPhone a tap is "touch" first and "click" ~later; in between
     the phone moved focus around and the click landed on whatever was under the finger (the name field),
     which closed the keys. Cancelling the touch keeps focus where it is and there is no stray click at all. */
  const tap=(b,fn)=>{ let t=null;
    b.addEventListener("touchstart",e=>{ e.preventDefault(); t=e.changedTouches[0]; b.classList.add("down"); },{passive:false});
    b.addEventListener("touchmove",e=>{ const m=e.changedTouches[0]; if(t&&(Math.abs(m.clientX-t.clientX)>14||Math.abs(m.clientY-t.clientY)>14)){ t=null; b.classList.remove("down"); } },{passive:true});
    b.addEventListener("touchend",e=>{ e.preventDefault(); b.classList.remove("down"); if(t){ t=null; fn(); } },{passive:false});
    b.addEventListener("touchcancel",()=>{ t=null; b.classList.remove("down"); });
    b.addEventListener("mousedown",e=>e.preventDefault());
    b.addEventListener("click",fn);   /* mouse, keyboard, assistive tech */ };
  let dot=null;
  for(const k of keys){ const b=document.createElement("button"); b.type="button"; b.className="kp-k"+(k==="⌫"?" kp-del":""); b.textContent=k; if(k==="⌫") b.setAttribute("aria-label",TX("מחיקה")); if(k===".") dot=b;
    tap(b,()=>{ buzz(5); let r=raw();
      if(k==="⌫") r=r.slice(0,-1);
      else if(k==="."&&b.dataset.k==="000"){ if(!r||r==="0"||r.includes(".")||r.length+3>9) return; r+="000"; }
      else if(k==="."){ if(!r.includes(".")) r=(r||"0")+"."; } else { if(r==="0") r=""; if(/\.\d\d$/.test(r)) return; if(r.replace(".","").length>=9) return; r+=k; }
      set(r); });
    grid.appendChild(b); }
  /* kip, dong, rupiah: amounts in the thousands and no cents, so the "." key becomes "000" */
  const paintDot=()=>{ if(!dot) return; let big=false; try{ big=conv(1,"ILS",curOf())>=100; }catch(e){} dot.dataset.k=big?"000":"."; dot.textContent=big?"000":"."; dot.classList.toggle("kp-000",big); dot.setAttribute("aria-label",big?TX("שלושה אפסים"):TX("נקודה")); };
  const paintQuick=()=>{ quick.innerHTML=""; const c=curOf();
    for(const ils of [10,30,100]){ const v=niceAmt(conv(ils,"ILS",c)); const b=document.createElement("button"); b.type="button"; b.className="kp-q"; b.dir="ltr"; b.textContent="+"+fmt(v,c);
      tap(b,()=>{ buzz(6); const n=(parseFloat(raw())||0)+v; set(String(Math.round(n*100)/100)); if(window.Motion) Motion.pop(inp); }); quick.appendChild(b); }
    paintDot();
    const nx=document.createElement("button"); nx.type="button"; nx.className="kp-next"; nx.textContent=TX("שם ←"); nx.onclick=()=>{ buzz(5); box.hidden=true; try{ $(nextId).focus(); }catch(e){} }; quick.appendChild(nx); };
  inp.closest(".amount").after(box);
  /* the keys open when the amount is touched and close only when another field is touched (or "שם ←");
     they never follow focus, which the phone moves around on its own */
  const show=()=>{ if(box.hidden){ paintQuick(); box.hidden=false; } };
  /* the currency changed while the keys are open: the quick amounts and the "000" key follow it */
  let lastC=null; inp.__kp=c=>{ if(c===lastC) return; lastC=c; if(!box.hidden) paintQuick(); };
  inp.addEventListener("focus",show); inp.addEventListener("click",show); inp.addEventListener("touchstart",show,{passive:true});
  document.addEventListener("pointerdown",e=>{ if(box.hidden) return; const t=e.target; if(t===inp||box.contains(t)) return; if(t.closest&&t.closest("input,textarea,select,.mic")) box.hidden=true; },{capture:true,passive:true});
}
keypad("fAmt",()=>cur.fCur||S.localCur,"fDesc");
keypad("pAmt",()=>cur.pCur||S.localCur,"pDesc");

/* ================= long press on an expense: a menu over a blurred page, like the iPhone ================= */
(()=>{
  let timer=0, x0=0, y0=0, row=null, fired=false;
  const cancel=()=>{ clearTimeout(timer); timer=0; if(row) row.classList.remove("pressing"); row=null; };
  document.addEventListener("pointerdown",e=>{
    const r=e.target.closest("#ledger .row[data-id], #pLedger .row[data-id]"); if(!r||e.target.closest("button")||!canWrite) return;
    row=r; x0=e.clientX; y0=e.clientY; fired=false; r.classList.add("pressing");
    timer=setTimeout(()=>{ timer=0; if(!row) return; fired=true; const rr=row; cancel(); peek(rr); },430);
  },{passive:true});
  document.addEventListener("pointermove",e=>{ if(timer&&(Math.abs(e.clientX-x0)>8||Math.abs(e.clientY-y0)>8)) cancel(); },{passive:true});
  document.addEventListener("pointerup",cancel,{passive:true}); document.addEventListener("pointercancel",cancel,{passive:true});
  document.addEventListener("scroll",cancel,{passive:true});
  /* the click that ends a long press must not also open the row */
  document.addEventListener("click",e=>{ if(fired){ fired=false; e.stopPropagation(); e.preventDefault(); } },true);
  document.addEventListener("contextmenu",e=>{ if(e.target.closest("#ledger .row, #pLedger .row")) e.preventDefault(); });
})();
/* ================= versions: what each edit replaced =================
   Kept inside the expense itself (for a personal one, inside its encryption). Restoring is itself kept,
   so a restore can be undone too. */
const HIST_KEEP=10;
function histPush(h,old){ return [...(Array.isArray(h)?h:[]),{at:Date.now(),by:me||null,old}].slice(-HIST_KEEP); }
const HIST_LBL={desc:TX("שם"),amount:TX("סכום"),cur:TX("מטבע"),payer:TX("מי שילם"),paidBy:TX("מי שילם כמה"),among:TX("מי מתחלק"),pcts:TX("אחוזים"),cat:TX("קטגוריה"),catLabel:TX("תיאור"),date:TX("תאריך"),loc:TX("מדינה"),town:TX("עיר"),pm:TX("תשלום"),spread:TX("פריסה"),offTrip:TX("של הטיול"),recur:TX("חוזר")};
function histVal(k,v,it){ if(v==null||v==="") return "—"; if(k==="amount") return fmt(+v,(it&&it.cur)||"ILS"); if(k==="payer") return v===EACH?TX("כל אחד על עצמו"):nm(v); if(k==="paidBy") return v&&typeof v==="object"?Object.entries(v).map(([a,b])=>nm(a)+" "+fmt(+b,(it&&it.cur)||"ILS")).join(" + "):TX("אחד שילם"); if(k==="among") return (v||[]).map(nm).join(", ");
  if(k==="pcts") return Object.entries(v||{}).map(([a,b])=>nm(a)+" "+b+"%").join(", "); if(k==="cat") return catName(v); if(k==="date"){ const [y,m,d]=String(v).split("-"); return +d+"."+(+m); } if(k==="loc") return locName(v); if(k==="pm") return v==="card"?TX("כרטיס"):TX("מזומן"); if(k==="spread") return v&&v.n>1?v.n+TX(" ימים"):TX("בלי"); if(k==="offTrip") return v?TX("לא קשור לטיול"):TX("של הטיול"); if(k==="recur") return v==="month"?TX("כל חודש"):TX("פעם אחת"); return String(v); }
async function restoreVersion(id,personal,old){
  const it=(personal?P:S.items).find(x=>x.id===id); if(!it){ toast(TX("ההוצאה לא נמצאה")); return; }
  const now={}; for(const k of Object.keys(old)) now[k]=it[k]??null;   /* what is there now, so this restore can be undone */
  let ok;
  if(personal){ const c=await loadAcct(); if(!c) return; const {id:_i,_mine,_alone,...rest}=it; const next={...rest,...old,hist:histPush(it.hist,now)}; for(const k of Object.keys(next)) if(next[k]===null&&k!=="town") delete next[k];
    ok=await run(async()=>EXP().doc(id).set(await encFor(c,next))); }
  else { const patch={...old,hist:histPush(it.hist,now)}; ok=await run(()=>EXP().doc(id).update(patch)); }
  if(ok){ buzz(8); toast(TX("↩️ שוחזר: ")+(old.desc||it.desc||TX("הוצאה")),"ביטול",()=>restoreVersion(id,personal,now),10000); }
}
function showHistory(it,personal){
  const h=(Array.isArray(it.hist)?it.hist:[]).slice().reverse(); const o=document.createElement("div"); o.className="hist-bg"; o.setAttribute("role","dialog"); o.setAttribute("aria-label",TX("גרסאות קודמות"));
  const box=document.createElement("div"); box.className="hist"; o.appendChild(box);
  const head=document.createElement("div"); head.className="hist-h"; const t=document.createElement("b"); t.textContent=TX("🕘 גרסאות קודמות · ")+(it.desc||TX("הוצאה")); const x=document.createElement("button"); x.type="button"; x.className="btn small"; x.textContent=TX("סגירה"); head.append(t,x); box.appendChild(head);
  const close=()=>o.remove(); x.onclick=close; o.addEventListener("click",e=>{ if(e.target===o) close(); });
  if(!h.length){ const e=document.createElement("p"); e.className="hint"; e.textContent=TX("עוד לא נערכה. מעכשיו כל עריכה נשמרת כאן ואפשר לחזור אליה."); box.appendChild(e); }
  for(const v of h){ const row=document.createElement("div"); row.className="hist-r";
    const when=document.createElement("small"); const d=new Date(v.at||0); when.textContent=(v.by?nm(v.by)+(fem(v.by)?TX(" ערכה"):TX(" ערך"))+" · ":"")+d.getDate()+"."+(d.getMonth()+1)+" "+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");
    const ch=document.createElement("div"); ch.className="hist-c";
    for(const [k,ov] of Object.entries(v.old||{})){ if(k==="rIls"||k==="hist"||((ov==null||ov==="")&&(it[k]==null||it[k]===""))) continue; const l=document.createElement("div"); l.textContent=(HIST_LBL[k]||k)+TX(": היה ")+histVal(k,ov,{...it,...v.old}); ch.appendChild(l); }
    const b=document.createElement("button"); b.type="button"; b.className="btn small primary"; b.textContent=TX("↩️ להחזיר לזה"); b.onclick=()=>{ close(); restoreVersion(it.id,personal,v.old); };
    row.append(when,ch,b); box.appendChild(row); }
  document.body.appendChild(o);
}
/* ================= notes on an expense: "what was this?" =================
   A short thread kept on the shared expense itself; both of you see it. A note from the other one is
   "new" until you open it (remembered on this phone). */
function notesOf(it){ return Array.isArray(it&&it.notes)?it.notes:[]; }
function noteUnseen(it){ const n=notesOf(it); if(!n.length||!me) return false; const last=n[n.length-1]; if(last.by===me) return false; return (+load("trip-note-"+it.id)||0)<(last.at||0); }
function showNotes(it){
  const o=document.createElement("div"); o.className="hist-bg"; o.setAttribute("role","dialog"); o.setAttribute("aria-label",TX("הערות"));
  const box=document.createElement("div"); box.className="hist"; o.appendChild(box); const close=()=>{ o.remove(); renderLedger(); }; o.addEventListener("click",e=>{ if(e.target===o) close(); });
  const draw=()=>{ const cur=S.items.find(x=>x.id===it.id)||it, list=notesOf(cur); box.innerHTML="";
    const h=document.createElement("div"); h.className="hist-h"; const t=document.createElement("b"); t.textContent="💬 "+(cur.desc||TX("הוצאה"))+" · "+fmt(+cur.amount,cur.cur); const x=document.createElement("button"); x.type="button"; x.className="btn small"; x.textContent=TX("סגירה"); x.onclick=close; h.append(t,x); box.appendChild(h);
    if(!list.length){ const e=document.createElement("p"); e.className="hint"; e.textContent=TX("עוד אין הערות. אפשר לשאול \"מה זה היה?\" או להוסיף פרט שכדאי לזכור."); box.appendChild(e); }
    for(const n of list){ const r=document.createElement("div"); r.className="note"+(n.by===me?" mine":""); const w=document.createElement("small"); const d=new Date(n.at||0);
      w.textContent=nm(n.by)+" · "+d.getDate()+"."+(d.getMonth()+1)+" "+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0"); const p=document.createElement("div"); p.textContent=n.t; r.append(w,p); box.appendChild(r); }
    if(canWrite&&me){ const row=document.createElement("div"); row.className="note-new"; const inp=document.createElement("input"); inp.type="text"; inp.maxLength=200; inp.placeholder=TX("כתיבת הערה…"); inp.setAttribute("enterkeyhint","send");
      const b=document.createElement("button"); b.type="button"; b.className="btn primary small"; b.textContent=TX("שליחה");
      const send=async()=>{ const v=inp.value.trim(); if(!v) return; b.disabled=true; const note={id:uid("n"),by:me,at:Date.now(),t:v};
        const ok=await run(()=>EXP().doc(it.id).update({notes:[...notesOf(S.items.find(x=>x.id===it.id)||it),note].slice(-50)}));
        if(ok){ store("trip-note-"+it.id,String(note.at)); notifyOthers("💬 "+nm(me)+TX(" על \"")+(it.desc||TX("הוצאה"))+"\": "+v); buzz(6); const c=S.items.find(x=>x.id===it.id); if(c&&!notesOf(c).some(n=>n.id===note.id)) c.notes=[...notesOf(c),note]; draw(); } else b.disabled=false; };
      b.onclick=send; inp.addEventListener("keydown",e=>{ if(e.key==="Enter"){ e.preventDefault(); send(); } }); row.append(inp,b); box.appendChild(row); setTimeout(()=>{ try{ inp.focus(); }catch(e){} },60); }
    const last=list[list.length-1]; if(last) store("trip-note-"+it.id,String(last.at||0)); };
  draw(); document.body.appendChild(o);
}
function peek(r){
  const id=r.dataset.id, personal=!!r.closest("#pLedger"); const it=(personal?P:S.items).find(x=>x.id===id); if(!it||it._fee) return;
  buzz([8,20,10]); sound("tick");
  const o=document.createElement("div"); o.className="peek"; o.setAttribute("role","dialog"); o.setAttribute("aria-label",TX("פעולות על ")+(it.desc||TX("הוצאה")));
  const rect=r.getBoundingClientRect(); const card=r.cloneNode(true); card.classList.remove("open","pressing","enter","fresh"); card.classList.add("peek-row");
  card.querySelectorAll(".acts").forEach(a=>a.remove());
  const menu=document.createElement("div"); menu.className="peek-menu";
  const close=()=>{ o.classList.add("out"); setTimeout(()=>o.remove(),220); };
  const item=(ic,label,fn,danger)=>{ const b=document.createElement("button"); b.type="button"; b.className="peek-i"+(danger?" danger":""); const t=document.createElement("span"); t.textContent=label; const i=document.createElement("span"); i.textContent=ic; b.append(t,i); b.onclick=()=>{ close(); setTimeout(fn,120); }; menu.appendChild(b); };
  if(it.kind!=="transfer"){ item("✏️",TX("עריכה"),()=>personal?pStartEdit(it):startEdit(it)); item("🔁",TX("שוב להיום"),()=>again(it,personal)); item("🕘",TX("גרסאות קודמות")+(it.hist&&it.hist.length?" ("+it.hist.length+")":""),()=>showHistory(it,personal)); if(!personal) item("💬",TX("הערות")+(notesOf(it).length?" ("+notesOf(it).length+")":""),()=>showNotes(it)); }
  item("📤",TX("שיתוף"),()=>{ const txt=(it.kind==="transfer"?"💸 "+nm(it.payer)+" ← "+nm(it.to):catEmoji(it)+" "+(it.desc||TX("הוצאה")))+" · "+fmt(+it.amount,it.cur)+" · "+dayLabel(it.date); if(navigator.share) navigator.share({text:txt}).catch(()=>{}); else { try{ navigator.clipboard.writeText(txt); toast(TX("📋 הועתק")); }catch(e){} } });
  item("🗑",TX("מחיקה"),()=>delItem(it,personal),true);
  o.append(card,menu); document.body.appendChild(o);
  /* the row lifts from where it was; the menu opens under it (or above, if there is no room) */
  const top=Math.min(Math.max(rect.top,70),innerHeight-rect.height-250);
  card.style.top=top+"px"; card.style.left=rect.left+"px"; card.style.width=rect.width+"px";
  menu.style.top=(top+rect.height+10)+"px";
  if(!calm()){ card.animate([{transform:`translateY(${rect.top-top}px) scale(1)`},{transform:"scale(1.03)"}],{duration:380,easing:"cubic-bezier(.2,.9,.3,1.25)",fill:"forwards"});
    menu.animate([{opacity:0,transform:"scale(.85) translateY(-10px)"},{opacity:1,transform:"none"}],{duration:300,delay:60,easing:"cubic-bezier(.2,.9,.3,1.2)",fill:"backwards"}); }
  o.addEventListener("click",e=>{ if(e.target===o) close(); });
}

/* ================= swipe between screens: shared ↔ personal ↔ graphs ================= */
(()=>{
  const ORDER=["shared","personal","stats"];
  let x0=0,y0=0,t0=0,ok=false;
  document.addEventListener("touchstart",e=>{
    const t=e.touches[0]; ok=false; if(e.touches.length!==1) return;
    if(!loaded||!me||document.querySelector(".sheet-bg:not([hidden]), .peek, .recap:not([hidden]), .morning, .medal-o")) return;
    /* not from the screen edges (the phone's own back gesture), not on things that swipe or scroll sideways */
    if(t.clientX<24||t.clientX>innerWidth-24) return;
    if(e.target.closest(".swipe, .row, .seg, .showin, input, textarea, .kpad, .recent, .jmap, .tablewrap, #tabbar, .ticket")) return;
    x0=t.clientX; y0=t.clientY; t0=Date.now(); ok=true;
  },{passive:true});
  document.addEventListener("touchend",e=>{
    if(!ok) return; ok=false; const t=e.changedTouches[0], dx=t.clientX-x0, dy=t.clientY-y0, dt=Date.now()-t0;
    if(Math.abs(dx)<70||Math.abs(dx)<Math.abs(dy)*2.2||dt>650) return;
    const i=ORDER.indexOf(view); if(i<0) return;
    /* right-to-left: a swipe to the left moves on to the next tab (they sit from right to left) */
    const j= dx<0 ? i+1 : i-1; if(j<0||j>=ORDER.length) { if(window.Motion&&!calm()) document.getElementById("app").animate([{transform:"translateX(0)"},{transform:`translateX(${dx<0?-14:14}px)`},{transform:"none"}],{duration:300,easing:"ease-out"}); return; }
    buzz(6); lastTap={x:dx<0?innerWidth*0.15:innerWidth*0.85,y:innerHeight*0.5,t:Date.now()}; goView(ORDER[j]);
  },{passive:true});
})();

/* ================= add by voice: "ארוחת ערב 450 באט, גלי שילמה בכרטיס" fills the form ================= */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
function voiceParse(text){
  let t=" "+String(text||"").replace(/[,،]/g," ").replace(/\s+/g," ").trim()+" "; const out={};
  const num=t.match(/(\d[\d.]*)/); if(num){ out.amount=parseFloat(num[1]); t=t.replace(num[1]," "); }
  const curs=[[/\s(ב?בה?א?ט|באטים|baht|bht)\s/i,"THB"],[/\s(ש[״"]?ח|שקל(ים)?)\s/,"ILS"],[/\s(דולר(ים)?|\$)\s/,"USD"],[/\s(יורו|אירו)\s/,"EUR"],[/\s(דונג)\s/,"VND"],[/\s(קיפ)\s/,"LAK"],[/\s(רינגיט)\s/,"MYR"]];
  for(const [re,c] of curs){ const m=t.match(re); if(m){ out.cur=c; t=t.replace(m[0]," "); break; } }
  if(/\s(ש?ב?מזומן)\s/.test(t)){ out.pm="cash"; t=t.replace(/\s(ש?ב?מזומן)\s/," "); }
  else if(/\s(ב?כרטיס|ב?אשראי|ב?ויזה)\s/.test(t)){ out.pm="card"; t=t.replace(/\s(ב?כרטיס|ב?אשראי|ב?ויזה)\s/," "); }
  if(/\s(אני\s)?שילמתי\s/.test(t)){ out.payer=me; t=t.replace(/\s(אני\s)?שילמתי\s/," "); }
  else for(const p of active()){ const re=new RegExp("\\s"+p.name+"\\s(שילמה|שילם)\\s"); if(re.test(t)){ out.payer=p.id; t=t.replace(re," "); break; } }
  out.desc=t.replace(/\s(על|ב|של|ו)\s*$/,"").replace(/\s+/g," ").trim().replace(/^[\-–:.]+|[\-–:.]+$/g,"").trim();
  return out;
}
function voiceFill(kind,text){
  const v=voiceParse(text), f=kind==="me"?"p":"f";
  if(v.cur) cur[f+"Cur"]=v.cur;
  if(v.amount>0){ $(f+"Amt").value=String(v.amount); $(f+"Amt").dispatchEvent(new Event("input",{bubbles:true})); }
  if(v.desc){ $(f+"Desc").value=v.desc; $(f+"Desc").dispatchEvent(new Event("input",{bubbles:true})); }
  if(kind==="me"){ if(v.pm) pform.pm=v.pm; renderPForm(); }
  else { if(v.payer) form.payer=v.payer; if(v.pm) form.pm=v.pm; renderForm(); }
  toast("🎤 "+text); buzz([6,30,8]); sound("tick");
  return v;
}
function micFor(kind){
  const inp=$(kind==="me"?"pAmt":"fAmt"); if(!SR||!inp||inp.closest(".amount").querySelector(".mic")) return;
  const b=document.createElement("button"); b.type="button"; b.className="mic"; b.textContent="🎤"; b.setAttribute("aria-label",TX("רישום בקול"));
  b.addEventListener("pointerdown",e=>e.preventDefault());
  b.onclick=()=>{
    if(b.classList.contains("on")){ try{ b.__r&&b.__r.stop(); }catch(e){} return; }
    let r; try{ r=new SR(); }catch(e){ toast(TX("🎤 הטלפון לא מאפשר הקלטה כאן")); return; }
    r.lang=LOC; r.interimResults=false; r.maxAlternatives=1; b.__r=r;
    r.onresult=e=>{ const t=e.results[0]&&e.results[0][0]&&e.results[0][0].transcript; if(t) voiceFill(kind,t); };
    r.onerror=e=>{ if(e.error==="not-allowed"||e.error==="service-not-allowed") toast(TX("🎤 צריך לאשר מיקרופון וזיהוי דיבור בהגדרות ספארי")); else if(e.error!=="no-speech"&&e.error!=="aborted") toast(TX("🎤 לא הצלחתי לשמוע. נסו שוב")); };
    r.onend=()=>b.classList.remove("on");
    try{ r.start(); b.classList.add("on"); buzz(8); toast(TX("🎤 מדברים: למשל \"ארוחת ערב 450 באט, גלי שילמה בכרטיס\"")); }catch(e){ b.classList.remove("on"); }
  };
  inp.closest(".amount").appendChild(b);
}
micFor("shared"); micFor("me");


/* ================= paying later: a hotel paid at check-out, a tour paid on the day =================
   Not an expense yet (not in the balance, the totals or the daily average): a short list both phones share,
   with a reminder on the day. "Paid" opens the add form filled in, and saving it takes it off the list. */
function laterList(){ const T=tripById(curTrip); return ((T&&T.later)||[]).slice().sort((a,b)=>a.due.localeCompare(b.due)); }
function laterDue(){ const v=$("fLaterDate")&&$("fLaterDate").value; return v&&v>=todayStr() ? v : dPlus(todayStr(),1); }
function laterForm(){ const B=$("fLaterBox"); if(!B) return; const show=canWrite&&!editingId&&!form.laterId&&!S.home; B.hidden=!show; if(!show){ form.later=false; }
  $("fLaterBtn").setAttribute("aria-pressed",String(!!form.later)); $("fLaterBtn").classList.toggle("on",!!form.later); $("fLaterL").hidden=!form.later;
  const d=$("fLaterDate"); d.min=todayStr(); if(form.later&&(!d.value||d.value<todayStr())) d.value=dPlus(todayStr(),1); }
$("fLaterBtn").onclick=()=>{ buzz(6); form.later=!form.later; laterForm(); saveLabel(); if(form.later) setTimeout(()=>{ try{ $("fLaterDate").focus({preventScroll:true}); }catch(e){} },60); };
$("fLaterDate").addEventListener("change",saveLabel); $("fLaterDate").addEventListener("input",saveLabel);
async function saveLater(){
  showErr("fErr"); const amount=parseFloat(String($("fAmt").value).replace(/,/g,""));
  if(!(amount>0)) return showErr("fErr",TX("צריך להזין סכום גדול מאפס"),$("fAmt"));
  const desc=$("fDesc").value.trim(); if(!desc) return showErr("fErr",TX("צריך לתת שם, למשל: מלון בלואנג פרבנג"),$("fDesc"));
  const it={id:uid("l"),desc,amount,cur:cur.fCur||S.localCur,cat:form.cat||"other",due:laterDue(),by:me||null,at:Date.now()};
  { const cl=$("fCatLabel").value.trim(); if(cl&&it.cat==="other") it.catLabel=cl; }
  closeSheet("addSheet"); buzz(10);
  const ok=await updateTrips(list=>{ const T=list.find(x=>x.id===curTrip); if(!T) return; T.later=(T.later||[]).filter(x=>x.id!==it.id).concat(it); });
  if(!ok){ setTimeout(()=>{ openAdd("shared"); showErr("fErr",TX("לא נשמר. בדקו את החיבור ונסו שוב.")); },400); return; }
  toast(TX("⏳ נרשם לתשלום ב-")+shortDate(it.due)+": "+desc+" "+fmt(amount,it.cur)+TX(" · תזכורת באותו יום"));
  resetForm(); }
async function dropLater(id,paid){ const it=laterList().find(x=>x.id===id);
  const ok=await updateTrips(list=>{ const T=list.find(x=>x.id===curTrip); if(!T) return; T.later=(T.later||[]).filter(x=>x.id!==id); });
  if(ok&&!paid&&it) toast(TX("🗑️ ירד מהרשימה: ")+it.desc,TX("ביטול"),()=>updateTrips(list=>{ const T=list.find(x=>x.id===curTrip); if(!T) return; T.later=(T.later||[]).filter(x=>x.id!==it.id).concat(it); }),8000); }
function payLater(id){ const it=laterList().find(x=>x.id===id); if(!it) return;
  openAdd("shared"); resetForm(); form.laterId=it.id; cur.fCur=it.cur; $("fAmt").value=group(String(it.amount)); $("fDesc").value=it.desc; form.cat=it.cat||"other"; form.catSet=true; if(it.catLabel) $("fCatLabel").value=it.catLabel;
  $("fDate").value=todayStr(); $("formTitle").textContent=TX("⏳ משלמים עכשיו: ")+it.desc; renderForm(); saveLabel(); }
function laterWhen(it){ const n=daysBetween(todayStr(),it.due); return n===0?TX("היום"):n===1?TX("מחר"):n>1?TX("ב-")+shortDate(it.due)+TX(" · עוד ")+n+TX(" ימים"):TX("⏰ היה ב-")+shortDate(it.due); }
function renderLater(){
  let B=$("laterBox"); const L=loaded&&!S.home?laterList():[];
  if(!B){ B=document.createElement("section"); B.className="card later"; B.id="laterBox"; B.hidden=true; const t=$("ticket"); if(t) t.after(B); }
  B.hidden=!L.length; if(!L.length){ B.innerHTML=""; return; }
  B.innerHTML=""; const h=document.createElement("div"); h.className="later-h"; h.textContent=TX("⏳ לשלם בהמשך")+" · "+fmt(L.reduce((a,x)=>a+conv(x.amount,x.cur,showCur),0),showCur); B.appendChild(h);
  for(const it of L){ const r=document.createElement("div"); r.className="later-r"+(it.due<todayStr()?" late":it.due===todayStr()?" now":""); r.dataset.id=it.id;
    const tx=document.createElement("div"); tx.className="later-t"; const a=document.createElement("b"); a.textContent=catEmoji(it)+" "+it.desc; const m=document.createElement("small"); m.textContent=fmt(it.amount,it.cur)+" · "+laterWhen(it); tx.append(a,m);
    const p=document.createElement("button"); p.type="button"; p.className="btn small primary later-pay"; p.textContent=TX("✓ שולם"); p.onclick=()=>{ buzz(6); payLater(it.id); };
    const x=document.createElement("button"); x.type="button"; x.className="dish-x later-x"; x.textContent="✕"; x.setAttribute("aria-label",TX("להוריד מהרשימה")); x.onclick=()=>{ buzz(6); dropLater(it.id,false); };
    if(!canWrite){ p.hidden=true; x.hidden=true; }
    r.append(tx,p,x); B.appendChild(r); } }
function laterNudge(){ if(!loaded||S.home||!canWrite) return; const t=todayStr(), it=laterList().find(x=>x.due<=t&&!load("trip-later-"+x.id+"-"+t)); if(!it) return; store("trip-later-"+it.id+"-"+t,"1");
  setTimeout(()=>{ if(sheetOpen()) return; toast((it.due===t?TX("⏳ היום משלמים: "):TX("⏰ עוד לא שולם: "))+it.desc+" "+fmt(it.amount,it.cur),TX("שולם ←"),()=>payLater(it.id),12000); },3800); }

/* ================= split a restaurant bill by dishes ================= */
let DISH=null;
function dishOpen(){
  const ppl=active(); DISH=DISH||{rows:[{a:"",w:"all"},{a:"",w:"all"}],extra:""};
  let box=$("fDish"); if(!box){ box=document.createElement("div"); box.id="fDish"; box.className="dish"; $("fPcts").after(box); }
  box.hidden=false; box.innerHTML="";
  const h=document.createElement("div"); h.className="dish-h"; h.textContent=TX("🧾 מכניסים כל מנה ומסמנים של מי היא"); box.appendChild(h);
  const list=document.createElement("div"); list.className="dish-list"; box.appendChild(list);
  const sum=document.createElement("div"); sum.className="dish-sum"; 
  const calc=()=>{ const base={}; let tot=0; for(const p of ppl) base[p.id]=0;
    for(const r of DISH.rows){ const a=parseFloat(String(r.a).replace(/,/g,""))||0; if(!a) continue; tot+=a; if(r.w==="all") for(const p of ppl) base[p.id]+=a/ppl.length; else base[r.w]=(base[r.w]||0)+a; }
    const x=1+(parseFloat(DISH.extra)||0)/100, each=Object.fromEntries(Object.entries(base).map(([k,v])=>[k,v*x])), dishes=tot*x;
    /* the amount was typed first: what the dishes do not cover is "the rest", and goes to whoever has no dish yet (or to everyone) */
    const T=pbNum($("fAmt").value), rest=T>0&&dishes>0 ? Math.round((T-dishes)*100)/100 : 0;
    const bare=ppl.filter(p=>!(base[p.id]>0)).map(p=>p.id), auto= bare.length===1 ? bare[0] : "all";
    const rw=DISH.restW||auto;
    if(rest>0){ if(rw==="all") for(const p of ppl) each[p.id]+=rest/ppl.length; else each[rw]=(each[rw]||0)+rest; }
    return {tot:rest>0?T:dishes,dishes,T,rest,rw,each}; };
  const restR=document.createElement("div"); restR.className="dish-r dish-rest"; const restA=document.createElement("span"); restA.className="dish-rest-a"; const restS=document.createElement("div"); restS.className="seg dish-w"; restR.append(restA,restS);
  const paint=()=>{ const c=calc(), cu=cur.fCur||S.localCur;
    restR.hidden=!(c.rest>0); if(c.rest>0){ restA.textContent=TX("השאר ")+fmt(c.rest,cu);
      seg(restS,[...ppl.map(p=>[p.id,p.name]),["all",TX("ביחד")]],v=>v===c.rw,v=>{ DISH.restW=v; buzz(5); paint(); }); }
    sum.classList.toggle("warn",c.rest<0);
    sum.textContent= c.rest<0 ? TX("המנות יוצאות ")+fmt(-c.rest,cu)+TX(" יותר מהסכום שנרשם (")+fmt(c.T,cu)+TX("). בהחלה הסכום יתעדכן ל-")+fmt(c.dishes,cu)
      : c.tot>0 ? TX("סה״כ ")+fmt(c.tot,cu)+" · "+ppl.map(p=>p.name+" "+fmt(c.each[p.id]||0,cu)).join(" · ") : (c.T>0?TX("סה״כ ")+fmt(c.T,cu)+TX(" · מכניסים את המנות, והשאר משלים את עצמו"):TX("עוד אין מנות")); };
  DISH.paint=paint;
  DISH.rows.forEach((r,i)=>{ const row=document.createElement("div"); row.className="dish-r";
    const a=document.createElement("input"); a.className="num"; a.inputMode="decimal"; a.placeholder=TX("מחיר"); a.value=r.a; a.setAttribute("aria-label",TX("מחיר מנה ")+(i+1)); a.oninput=()=>{ r.a=a.value; paint(); };
    const s=document.createElement("div"); s.className="seg dish-w"; row.append(a,s); list.appendChild(row);
    seg(s,[...ppl.map(p=>[p.id,p.name]),["all",TX("ביחד")]],v=>v===r.w,v=>{ r.w=v; dishOpen(); });
    if(DISH.rows.length>1){ const x=document.createElement("button"); x.type="button"; x.className="dish-x"; x.textContent="✕"; x.setAttribute("aria-label",TX("הסרת מנה")); x.onclick=()=>{ DISH.rows.splice(i,1); dishOpen(); }; row.appendChild(x); } });
  const add=document.createElement("button"); add.type="button"; add.className="btn small"; add.textContent=TX("➕ עוד מנה"); add.onclick=()=>{ DISH.rows.push({a:"",w:"all"}); dishOpen(); setTimeout(()=>{ const ins=box.querySelectorAll(".dish-r input"); ins[ins.length-1]&&ins[ins.length-1].focus(); },50); };
  const ex=document.createElement("label"); ex.className="dish-ex"; ex.textContent=TX("טיפ / שירות / מס %"); const ei=document.createElement("input"); ei.className="num"; ei.inputMode="decimal"; ei.placeholder="0"; ei.value=DISH.extra; ei.oninput=()=>{ DISH.extra=ei.value; paint(); }; ex.appendChild(ei);
  const go=document.createElement("button"); go.type="button"; go.className="btn primary"; go.textContent=TX("✓ להחיל על ההוצאה");
  go.onclick=()=>DISH.apply(false);
  DISH.apply=quiet=>{ const c=calc(); if(!(c.tot>0)||(quiet&&!(c.dishes>0))){ if(!quiet) toast(TX("קודם מכניסים מחיר למנה")); return; }
    const ids=ppl.map(p=>p.id).filter(id=>(c.each[id]||0)>0); let pc={}, acc=0;
    ids.forEach((id,i)=>{ const v= i===ids.length-1 ? Math.round((100-acc)*100)/100 : Math.round(c.each[id]/c.tot*10000)/100; pc[id]=v; acc+=v; });
    if(!(c.rest>=0&&c.T>0)){ $("fAmt").value=String(Math.round(c.tot*100)/100); $("fAmt").dispatchEvent(new Event("input",{bubbles:true})); }
    form.among=ids; form.mode=ids.length>1?"pct":"equal"; form.pcts=pc; box.hidden=true; DISH=null; renderForm(); buzz(10); sound("coin");
    toast(TX("🧾 חולק לפי מנות: ")+ids.map(id=>nm(id)+" "+pc[id]+"%").join(" · ")); };
  const foot=document.createElement("div"); foot.className="dish-f"; foot.append(add,ex); list.appendChild(restR); box.append(foot,sum,go);
  const cl=document.createElement("button"); cl.type="button"; cl.className="link dish-close"; cl.textContent=TX("סגירה"); cl.onclick=()=>{ box.hidden=true; }; box.appendChild(cl);
  paint();
}
$("fAmt").addEventListener("input",()=>{ const b=$("fDish"); if(DISH&&DISH.paint&&b&&!b.hidden) DISH.paint(); });
(()=>{ const m=$("fMode"); if(!m) return; const b=document.createElement("button"); b.type="button"; b.className="btn small dish-open"; b.id="fDishBtn"; b.textContent=TX("🧾 לפי מנות (מסעדה)"); b.onclick=()=>{ buzz(6); dishOpen(); }; $("fPcts").after(b); })();

/* ================= the week that was: a short story on Sunday ================= */
function weekRange(){ const d=new Date(); const end=new Date(d.getFullYear(),d.getMonth(),d.getDate()-1), st=new Date(end); st.setDate(end.getDate()-6);
  const f=x=>x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0"); return {from:f(st),to:f(end)}; }
function weekly(force){
  if(!loaded||!me) return; const w=weekRange(), k="trip-week-"+me;
  if(!force&&(new Date().getDay()!==0||load(k)===w.to)) return;
  const n=S.items.filter(it=>it.kind!=="transfer"&&it.date>=w.from&&it.date<=w.to).length; if(!force&&n<3) return;
  store(k,w.to); if(force) return openRecap(null,w);
  setTimeout(()=>{ if(sheetOpen()||document.querySelector(".morning,.medal-o")) return toast(TX("🎬 השבוע שלכם מוכן"),TX("לצפייה"),()=>openRecap(null,w),10000); openRecap(null,w); },600);
}

/* ================= shake to undo ================= */
(()=>{
  let peaks=[];
  /* iPhone allows the motion sensor only from a finished tap (click), not from the start of a touch.
     Ask on a tap until it is allowed; remember the answer. */
  const need=()=>window.DeviceMotionEvent&&typeof DeviceMotionEvent.requestPermission==="function";
  window.askMotion=async(loud)=>{ if(!need()){ if(loud) toast(window.DeviceMotionEvent?TX("🫨 ניעור לביטול פעיל"):TX("🫨 הטלפון הזה לא מאפשר ניעור")); return true; }
    /* both asked in the same tap, together: iPhone accepts a request only while it still counts as coming from the tap
       (asking for the tilt after the first answer came back was silently refused) */
    try{ const po= window.DeviceOrientationEvent&&typeof DeviceOrientationEvent.requestPermission==="function" ? DeviceOrientationEvent.requestPermission().catch(()=>"denied") : Promise.resolve("granted");
      const [r,o]=await Promise.all([DeviceMotionEvent.requestPermission().catch(()=>"denied"),po]);
      store("trip-motion",r); store("trip-orient",o); if(loud) toast(r==="granted"&&o==="granted"?TX("🫨 החיישן פעיל: ניעור לביטול והטיית הכרטיס"):r==="granted"?TX("🫨 ניעור פעיל · הטיית הכרטיס לא אושרה"):TX("🫨 חיישן התנועה לא אושר. אם סירבת פעם, האייפון לא שואל שוב: מוחקים את האפליקציה מהמסך הראשי ומוסיפים מחדש, או בהגדרות ← ספארי ← מתקדם ← נתוני אתרים")); return r==="granted"; }catch(e){ return false; } };
  let askedNow=false;
  document.addEventListener("click",e=>{ if(askedNow||e.target.closest&&e.target.closest(".kpad,.amount")) return; if(need()&&!((load("trip-motion")==="granted"&&load("trip-orient")==="granted")||load("trip-motion")==="denied")){ askedNow=true; window.askMotion(false); } },{capture:true,passive:true});
  addEventListener("devicemotion",e=>{ const a=e.accelerationIncludingGravity||e.acceleration; if(!a) return;
    const m=Math.sqrt((a.x||0)**2+(a.y||0)**2+(a.z||0)**2); const now=Date.now();
    if(m<17) return; peaks=peaks.filter(t=>now-t<1100); if(peaks.length&&now-peaks[peaks.length-1]<120) return; peaks.push(now);
    if(peaks.length>=3){ peaks=[]; shook(); } },{passive:true});
})();
function shook(){
  if(document.querySelector(".shake-ask")) return;
  const u=lastUndo&&Date.now()<lastUndo.until?lastUndo:null; buzz([12,40,12]);
  if(!u){ toast(TX("🤷 אין כרגע משהו לבטל")); return; }
  toast(TX("↩️ לבטל את הפעולה האחרונה? ")+u.msg.replace(/^\S+\s/,""),TX("כן, לבטל"),()=>{ lastUndo=null; u.act(); sound("swoosh"); },8000);
  const T=$("toast"); T.classList.add("shake-ask"); setTimeout(()=>T.classList.remove("shake-ask"),8000);
}


/* ---- floating buttons: back to top, quick add ---- */
let addHome=null;
function openAdd(kind){
  if(view==="stats"&&!kind) goView("shared");
  const id= kind==="me"||(!kind&&view==="personal"&&me) ? "pForm" : "form";
  if(id==="pForm"&&!(acct&&acctFor===me)){ window.scrollTo({top:0,behavior:"smooth"}); $("lockPw").focus(); return; }
  const f=$(id); addHome={f,parent:f.parentNode,next:f.nextSibling};
  for(const k of ["fMore","pMore"]) if($(k)) $(k).open=false;
  $("addSlot").appendChild(f); f.hidden=false; openSheet("addSheet");
  if(id==="pForm") renderPForm(); else renderForm();
  renderAddKind(id==="pForm"?"me":"shared");
  try{ fDateChips(); pDateChips(); }catch(e){}
  setTimeout(()=>{ try{ $(id==="pForm"?"pAmt":"fAmt").focus(); }catch(e){} },80);
}
/* shared / personal switch at the top of the add sheet: what was typed comes along */
function renderAddKind(k){ const el=$("addKind"); el.hidden=!(me&&person(me)&&canWrite); if(el.hidden) return;
  seg(el,[["shared",TX("👫 משותפת")],["me",TX("🔐 אישית")]],v=>v===k,v=>{ if(v!==k) switchAddKind(v); }); }
function switchAddKind(kind){
  const toMe=kind==="me";
  if(toMe&&!(acct&&acctFor===me)){ toast(TX("🔒 קודם פותחים את האישי עם הסיסמה"),TX("לאישי"),()=>{ closeSheet("addSheet"); goView("personal"); }); renderAddKind("shared"); return; }
  const [a,b]= toMe ? [["fAmt","fDesc","fDate"],["pAmt","pDesc","pDate"]] : [["pAmt","pDesc","pDate"],["fAmt","fDesc","fDate"]];
  a.forEach((id,i)=>{ if($(id).value) $(b[i]).value=$(id).value; });
  if(toMe){ cur.pCur=cur.fCur||cur.pCur; pform.cat=form.cat||pform.cat; pform.catSet=form.catSet; pform.pm=form.pm||pform.pm; }
  else { cur.fCur=cur.pCur||cur.fCur; form.cat=pform.cat||form.cat; form.catSet=pform.catSet; form.pm=pform.pm||form.pm; }
  restoreAdd(); openAdd(toMe?"me":"shared"); buzz(6);
}
/* the save button says what it will add, so it can be checked without scrolling */
function saveLabel(){
  const one=(btn,amtId,c,editing)=>{ const v=parseFloat(String($(amtId).value).replace(/,/g,"")); btn.textContent=(editing?TX("שמירת שינויים"):(btn.id==="saveBtn"&&form.later&&!form.laterId)?TX("⏳ לרשום לתשלום ב-")+shortDate(laterDue()):TX("הוספה"))+(v>0?" · "+fmt(v,c):""); };
  one($("saveBtn"),"fAmt",cur.fCur||S.localCur,!!editingId); one($("pSave"),"pAmt",cur.pCur||S.localCur,!!pEditingId);
}
$("fAmt").addEventListener("input",saveLabel); $("pAmt").addEventListener("input",saveLabel);
$("fAmt").addEventListener("input",()=>{ if(form.spread) renderSpread("f",form); }); $("pAmt").addEventListener("input",()=>{ if(pform.spread) renderSpread("p",pform); });
let cxHome=null;
function sheetExchange(on){
  const X=$("cashX"), f=$("addSlot").querySelector("#form,#pForm");
  if(on){
    if(!(me&&acct&&acctFor===me)){ toast(TX("🔒 החלפה נשמרת בארנק האישי. פותחים קודם את האישי עם הסיסמה"),TX("לאישי"),()=>{ closeSheet("addSheet"); goView("personal"); }); return; }
    if(!cxHome) cxHome={parent:X.parentNode,next:X.nextSibling};
    if(f) f.hidden=true; $("addSlot").appendChild(X); X.hidden=false; $("addXBtn").textContent=TX("🧾 חזרה להוצאה");
    if(!cur.cxF||cur.cxF===cur.cxT){ cur.cxF="ILS"; cur.cxT=S.localCur!=="ILS"?S.localCur:(S.dest||"THB"); }
    setCurBtn("cxFrom",cur.cxF); setCurBtn("cxTo",cur.cxT); cxLossShow(); setTimeout(()=>{ try{ $("cxAmt").focus(); }catch(e){} },60);
  } else { if(cxHome){ cxHome.parent.insertBefore(X,cxHome.next); X.hidden=cashForm!=="x"; cxHome=null; } if(f) f.hidden=false; $("addXBtn").textContent=TX("💱 צ׳יינג׳"); }
}
$("addXBtn").onclick=()=>{ buzz(6); sheetExchange(!$("addSlot").contains($("cashX"))); };
function restoreAdd(){ if($("addSlot").contains($("cashX"))) sheetExchange(false); if(!addHome) return; addHome.parent.insertBefore(addHome.f,addHome.next); addHome.f.hidden=true; addHome=null; }
$("fabAdd").onclick=openAdd;
$("addCtaBtn").onclick=()=>{ buzz(8); openAdd(); };
$("pAddCtaBtn").onclick=()=>{ buzz(8); openAdd(); };
$("sfBud").onclick=()=>{ buzz(6); fillAcct(); openSheet("acctSheet"); setTimeout(()=>$("budgetBox").scrollIntoView({behavior:"smooth",block:"center"}),250); };
/* "again": the last few different expenses, one tap to start from them */
function recentOf(list){ const seen=new Set(), out=[];
  for(const it of [...list].sort((x,y)=>(y.createdAt||0)-(x.createdAt||0))){ if(it.kind==="transfer"||it._fee||it.type==="cash") continue; const k=norm(it.desc||""); if(!k||seen.has(k)) continue; seen.add(k); out.push(it); if(out.length>=4) break; }
  return out; }
function frequentOf(list){
  const from=(()=>{ const d=new Date(Date.now()-30*864e5); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); })();
  const g=new Map();
  for(const it of list){ if(it.kind==="transfer"||it._fee||it._recur||it.type||it.offTrip||it.recur||it.spread||(it.date||"")<from||!(+it.amount>0)) continue;
    const k=norm(it.desc||"")+"|"+(+it.amount)+"|"+(it.cur||""); if(!norm(it.desc||"")) continue;
    const o=g.get(k)||{n:0,it:null,cats:{}}; o.n++; const ck=catKey(it); o.cats[ck]=(o.cats[ck]||0)+1; if(!o.it||(it.createdAt||0)>(o.it.createdAt||0)) o.it=it; g.set(k,o); }
  /* the latest one, under the category it usually has */
  return [...g.values()].filter(o=>o.n>=3).sort((a,b)=>b.n-a.n||(b.it.createdAt||0)-(a.it.createdAt||0)).slice(0,3).map(o=>{ const ck=Object.entries(o.cats).sort((x,y)=>y[1]-x[1])[0][0];
    return ck===catKey(o.it)?o.it:{...o.it,cat:ck.startsWith("other:")?"other":ck,catLabel:ck.startsWith("other:")?ck.slice(6):""}; });
}
/* the first three of each strip, for holding the + (magnet.js): same choices, same action */
const QK={};
function chipsFor(box,list,pick,quick){
  QK[box.id]=[]; box.innerHTML=""; const fq=quick?frequentOf(list):[], fk=new Set(fq.map(x=>norm(x.desc||"")));
  const its=recentOf(list).filter(x=>!fk.has(norm(x.desc||""))).slice(0,Math.max(0,4-fq.length));
  box.hidden=!(fq.length+its.length)||!canWrite; if(box.hidden) return;
  QK[box.id]=[...fq.map(it=>({it,fast:true,go:()=>quick(it)})),...its.map(it=>({it,go:()=>pick(it)}))].slice(0,3);
  /* ⚡ one tap adds it now, as last time (amount, split, category), paid by you, today */
  for(const it of fq){ const b=document.createElement("button"); b.type="button"; b.className="fast"; b.setAttribute("aria-label",TX("להוסיף עכשיו: ")+it.desc+" "+fmt(+it.amount,it.cur));
    const ic=document.createElement("span"); ic.textContent="⚡"+((catName(catKey(it)).match(/^\S+/)||[""])[0]);
    const t=document.createElement("span"); t.textContent=it.desc;
    const a=document.createElement("span"); a.className="amt num"; a.textContent=fmt(+it.amount,it.cur);
    b.append(ic,t,a); b.onclick=()=>{ if(b.disabled) return; b.disabled=true; setTimeout(()=>b.disabled=false,1500); buzz(8); quick(it); }; box.appendChild(b); }
  if(!its.length) return;
  const l=document.createElement("span"); l.className="lab"; l.textContent=TX("שוב:"); box.appendChild(l);
  for(const it of its){ const b=document.createElement("button"); b.type="button";
    const ic=document.createElement("span"); ic.textContent=(catName(catKey(it)).match(/^\S+/)||[""])[0];
    const t=document.createElement("span"); t.textContent=it.desc;
    const a=document.createElement("span"); a.className="amt num"; a.textContent=fmt(+it.amount,it.cur);
    b.append(ic,t,a); b.onclick=()=>{ buzz(6); pick(it); }; box.appendChild(b); }
}
async function quickShared(it){
  if(!me||!canWrite) return;
  const id=uid("e"), data={rIls:rateNow(it.cur),kind:"expense",desc:it.desc,amount:+it.amount,cur:it.cur,payer:it.payer===EACH?EACH:me,among:it.pcts?null:[...(it.among||active().map(p=>p.id))],pcts:it.pcts||null,
    cat:it.cat||"other",catLabel:it.catLabel||"",loc:defLoc(),pm:it.pm||"cash",date:todayStr(),createdAt:Date.now(),tz:hereTz(),by:me,trip:curTrip};
  unfold(data.date); const ok=await run(()=>EXP().doc(id).set(data)); if(!ok) return;
  flash($("recentChips"),"glow",600);
  notifyOthers("🧾 "+nm(me)+" "+(fem(me)?TX("הוסיפה"):TX("הוסיף"))+": "+data.desc+" "+fmt(data.amount,data.cur));
  toast((/^⏳/.test($("status").textContent)?TX("⏳ נשמר בטלפון · "):TX("⚡ נוסף: "))+catEmoji(data)+" "+data.desc+" "+fmt(data.amount,data.cur)+(data.payer===me?TX(" · שילמת"):""),"ביטול",()=>run(()=>EXP().doc(id).update({deleted:true,deletedAt:Date.now(),deletedBy:me||null})),6000);
  setTimeout(checkStreak,400);
}
async function quickMine(it){
  const c=await loadAcct(); if(!c||!canWrite) return;
  const id=uid("m"), data={desc:it.desc,amount:+it.amount,cur:it.cur,cat:it.cat||"other",catLabel:it.catLabel||"",loc:defLoc(),pm:it.pm||"cash",date:todayStr(),trip:curTrip,rIls:rateNow(it.cur),createdAt:Date.now(),tz:hereTz()};
  unfold(data.date); const ok=await run(async()=>EXP().doc(id).set(await encFor(c,data))); if(!ok) return;
  toast(TX("⚡ נוסף: ")+catEmoji(data)+" "+data.desc+" "+fmt(data.amount,data.cur),"ביטול",()=>run(()=>EXP().doc(id).update({deleted:true,deletedAt:Date.now(),deletedBy:me||null})),6000);
}
function renderRecent(){
  if(view!=="personal") chipsFor($("recentChips"),S.items,it=>{
    if(editingId) resetForm();
    $("fDesc").value=it.desc||""; $("fAmt").value=group(String(it.amount)); cur.fCur=it.cur||cur.fCur; form.cat=it.cat||"other"; form.catSet=true; $("fCatLabel").value=it.catLabel||""; form.pm=it.pm||form.pm;
    $("fDate").value=todayStr(); renderForm(); openAdd(); setTimeout(()=>{ try{ $("fAmt").select(); }catch(e){} },120); },quickShared);
  if(view==="personal"&&acct&&acctFor===me) chipsFor($("pRecentChips"),P,it=>{
    $("pDesc").value=it.desc||""; $("pAmt").value=group(String(it.amount)); cur.pCur=it.cur||cur.pCur; pform.cat=it.cat||"other"; pform.catSet=true; $("pCatLabel").value=it.catLabel||""; pform.pm=it.pm||pform.pm;
    $("pDate").value=todayStr(); renderPersonal(); openAdd(); setTimeout(()=>{ try{ $("pAmt").select(); }catch(e){} },120); },quickMine);
  else $("pRecentChips").hidden=true;
}
/* quick date chips in the form */
function dateChips(inp,box){
  const y=new Date(Date.now()-864e5), ys=y.getFullYear()+"-"+String(y.getMonth()+1).padStart(2,"0")+"-"+String(y.getDate()).padStart(2,"0");
  const opts=[["today",TX("היום"),todayStr()],["yday",TX("אתמול"),ys]];
  const paint=()=>{ box.innerHTML=""; for(const [k,l,v] of opts){ const b=document.createElement("button"); b.type="button"; b.textContent=l; b.setAttribute("aria-pressed",String(inp.value===v)); b.onclick=()=>{ inp.value=v; inp.dispatchEvent(new Event("change",{bubbles:true})); buzz(5); paint(); }; box.appendChild(b); } };
  inp.addEventListener("change",paint); inp.addEventListener("input",paint); paint(); return paint;
}
const fDateChips=dateChips($("fDate"),$("fDateChips"));
for(const k of ["fDate","pDate"]) if($(k)){ $(k).addEventListener("change",moreSum); $(k).addEventListener("input",moreSum); }
const pDateChips=$("pDate")&&$("pDateChips")?dateChips($("pDate"),$("pDateChips")):()=>{};
/* bottom tab bar */
function renderTabs(){
  const on=loaded&&!!me&&!!person(me)&&canWrite; $("tabbar").hidden=!on; document.body.classList.toggle("has-tabs",on);
  let onBtn=null;
  const acctOpen=!$("acctSheet").hidden;
  for(const b of $("tabbar").querySelectorAll("[data-v]")){ const v=b.dataset.v; const act= v==="acct" ? acctOpen : (!acctOpen&&v===view); b.classList.toggle("on",act); b.setAttribute("aria-current",act?"page":"false"); if(act) onBtn=b; }
  tabInd(onBtn);
}
/* a soft pill behind the active tab that glides to the next one (motion.js) */
function tabInd(btn){
  const bar=$("tabbar"); let i=bar.querySelector(".tab-ind");
  if(!btn||bar.hidden){ if(i) i.style.opacity="0"; return; }
  if(!i){ i=document.createElement("i"); i.className="tab-ind"; i.setAttribute("aria-hidden","true"); bar.prepend(i); }
  const R=bar.getBoundingClientRect(), b=btn.getBoundingClientRect(), w=Math.min(64,b.width-8), x=b.left-R.left+(b.width-w)/2;
  const prev=i.dataset.x!==undefined&&i.style.opacity!=="0" ? +i.dataset.x : null; if(prev===x) return;
  i.dataset.x=x; i.style.opacity="1"; i.style.width=w+"px"; i.style.transform="translateX("+x+"px)";
  if(M&&prev!==null&&!calm()) M.animate(i,[{transform:"translateX("+prev+"px) scaleX(1)"},{transform:"translateX("+((prev+x)/2)+"px) scaleX(1.35)",offset:.45},{transform:"translateX("+x+"px) scaleX(1)"}],{spring:"smooth"});
}
$("tabbar").addEventListener("click",e=>{ const b=e.target.closest("button"); if(!b) return; buzz(6);
  if(b.id==="tabAdd") return openAdd();
  const v=b.dataset.v; if(v==="acct") return $("acctBtn").click();
  if(v===view){ window.scrollTo({top:0,behavior:"smooth"}); return; }
  if(v==="personal"&&!me) return; goView(v); });
if(window.Magnet) Magnet({btn:$("tabAdd"),buzz,calm,T:(he,en)=>EN?en:he,money:it=>fmt(+it.amount,it.cur),tile:it=>catTile(it,null),
  items:()=>canWrite?(view!=="personal"?QK.recentChips:acct&&acctFor===me?QK.pRecentChips:null)||[]:[]});
$("addClose").onclick=()=>closeSheet("addSheet");
$("fabUp").onclick=()=>window.scrollTo({top:0,behavior:"smooth"});
/* "back to top" shows when you head back up (or reach the end of the page), and hides while you read down */
var upLastY=0;
function upVis(y){ const b=$("fabUp"), d=y-upLastY, end=y+innerHeight>=document.documentElement.scrollHeight-40;
  if(y<400) b.hidden=true; else if(end||d<-6) b.hidden=false; else if(d>6) b.hidden=true;
  if(Math.abs(d)>6||y<400) upLastY=y; }
window.addEventListener("scroll",()=>upVis(window.scrollY),{passive:true});
{ let tl=0, tp=0;
  $("lSearch").addEventListener("input",()=>{ clearTimeout(tl); tl=setTimeout(()=>{ listLim.shared=LIST_STEP; renderLedger(); },140); });
  $("pSearch").addEventListener("input",()=>{ clearTimeout(tp); tp=setTimeout(()=>{ listLim.mine=LIST_STEP; renderPersonal(); },140); }); }

/* ---- daily summary in the personal view: alone / together / combined, in shekels unless chosen otherwise ---- */
function renderDaily(){
  $("dShowin").hidden=true; dayCur=showCur;   /* one currency choice for the whole page: the card above */
  const share=spreadAll(myShareItems()); const days=new Map();
  const add=(it,k,v)=>{ if(!it.date) return; const o=days.get(it.date)||{alone:0,tog:0}; o[k]+=v; days.set(it.date,o); };
  for(const it of spreadAll(PT())) add(it,"alone",spend(it,dayCur));
  for(const it of share) add(it,"tog",spend(it,dayCur));
  const T=$("dTable"); T.innerHTML="";
  const list=[...days.entries()].sort((x,y)=>y[0].localeCompare(x[0]));
  if(!list.length){ T.innerHTML=TX('<tr><td colspan="4" class="hint">עוד אין הוצאות.</td></tr>'); return; }
  for(const [d,o] of list.slice(0,dayLimit)){
    const tr=document.createElement("tr");
    const c=(txt,cls)=>{ const td=document.createElement("td"); td.textContent=txt; if(cls) td.className=cls; tr.appendChild(td); };
    c(shortDay(d)); c(o.alone>0.004?fmt(o.alone,dayCur):"—","num"); c(o.tog>0.004?fmt(o.tog,dayCur):"—","num"); c(fmt(o.alone+o.tog,dayCur),"num strong");
    T.appendChild(tr);
  }
  $("dMore").hidden=list.length<=dayLimit;
}
let dayLimit=7;
function shortDay(s){ if(s===todayStr()) return TX("היום"); const [y,m,d]=s.split("-").map(Number); return new Date(y,m-1,d).toLocaleDateString(LOC,{weekday:"short"}).replace(TX("יום "),"")+" "+d+"."+m; }

/* ---- cash wallet (personal): withdrawals in, cash payments out ---- */
function cashPaidByMe(){
  const out=[];
  for(const it of S.items){ if(it.kind==="transfer"||it.pm!=="cash") continue; const f=paidShare(it,me); if(!f) continue; out.push(f===1?it:{...it,amount:(+it.amount||0)*f}); }
  for(const it of expandRecur(P)){ if(it.pm==="cash") out.push(it); }
  return out;
}
/* settle-ups paid in cash between me and someone else */
function cashTransfers(){ return me ? S.items.filter(it=>it.kind==="transfer"&&it.pm==="cash"&&(it.payer===me||it.to===me)&&tripOf(it)===curTrip) : []; }
/* ---- deposits: my money waiting with someone (a motorbike, a hotel) until it comes back ----
   {sub:"deposit",amount,cur,pm:"cash"|"card",note}; each return is {sub:"depret",of,amount,pm,kept,keptShared}.
   A return whose deposit was deleted is ignored everywhere, so deleting (and restoring) a deposit takes its returns with it. */
function depOf(r){ return CASH.find(x=>x.id===r.of&&x.sub==="deposit")||null; }
function depState(){ const rets=CASH.filter(r=>r.sub==="depret");
  return CASH.filter(x=>x.sub==="deposit"&&!x.item).map(x=>{ const rs=rets.filter(r=>r.of===x.id), back=rs.reduce((a,r)=>a+(+r.amount||0),0), kept=rs.reduce((a,r)=>a+(+r.kept||0),0);
    return {x,rs,back,kept,left:r2((+x.amount||0)-back-kept)}; }); }
function depOpen(){ return depState().filter(d=>d.left>0.004); }
/* a passport (or a licence…) left with the motorbike rental: no money, just something to get back */
const ITEM_IC={passport:"🛂",other:"📄"};
function itemName(x){ return x.item==="passport" ? TX("הדרכון") : (x.what||TX("פיקדון")); }
function itemsOpen(){ const got=new Set(CASH.filter(r=>r.sub==="depret").map(r=>r.of)); return CASH.filter(x=>x.sub==="deposit"&&x.item&&!got.has(x.id)); }
/* money that should come back to me: insurance, VAT refund, a cancelled booking. {sub:"refund",amount,cur,note};
   what arrives is {sub:"refgot",of,amount,pm:"cash"|"bank",lost}. Not counted in what I have until it arrives. */
function refOf(r){ return CASH.find(x=>x.id===r.of&&x.sub==="refund")||null; }
function refState(){ const gs=CASH.filter(r=>r.sub==="refgot");
  return CASH.filter(x=>x.sub==="refund").map(x=>{ const rs=gs.filter(r=>r.of===x.id), got=rs.reduce((a,r)=>a+(+r.amount||0),0), lost=rs.reduce((a,r)=>a+(+r.lost||0),0);
    return {x,rs,got,lost,left:r2((+x.amount||0)-got-lost)}; }); }
function refOpen(){ return refState().filter(d=>d.left>0.004); }
let refRet=null, refForm={pm:"bank",rest:"later"}, cdKind="money";
function renderItems(L,items){ if(!items.length) return;
  const h=document.createElement("div"); h.className="dep-h"; h.textContent=TX("🛂 השארת אצל מישהו"); L.appendChild(h);
  for(const x of items){ const box=document.createElement("div"); box.className="dep";
    const top=document.createElement("div"); top.className="dep-top"; const main=document.createElement("div"); main.className="main";
    const t=document.createElement("span"); t.className="t"; t.textContent=(ITEM_IC[x.item]||"📄")+" "+itemName(x)+(x.note?TX(" · אצל ")+x.note:"");
    const m=document.createElement("span"); m.className="m"; m.textContent=TX("מאז ")+dayLabel(x.date); main.append(t,m);
    const go=document.createElement("button"); go.type="button"; go.className="btn small"; go.textContent=TX("✓ קיבלתי בחזרה");
    go.onclick=async()=>{ go.disabled=true; const ok=await cashSave({sub:"depret",of:x.id,amount:0,got:true,desc:TX("החזרת פיקדון")}); if(ok){ buzz(10); toast(TX("✓ ")+itemName(x)+TX(" חזר אליך")); } else go.disabled=false; };
    top.append(main,go); box.appendChild(top); L.appendChild(box); } }
function renderRefs(L,refs){ if(!refs.length) return;
  const h=document.createElement("div"); h.className="dep-h"; h.textContent=TX("📥 מגיע לך בחזרה"); L.appendChild(h);
  for(const d of refs.sort((a,b)=>(a.x.createdAt||0)-(b.x.createdAt||0))){ const x=d.x;
    const box=document.createElement("div"); box.className="dep";
    const top=document.createElement("div"); top.className="dep-top"; const main=document.createElement("div"); main.className="main";
    const t=document.createElement("span"); t.className="t"; t.textContent=x.note||TX("החזר");
    const m=document.createElement("span"); m.className="m"; m.textContent=dayLabel(x.date)+(d.got>0.004?TX(" · התקבל ")+fmt(d.got,x.cur):"");
    main.append(t,m);
    const v=document.createElement("b"); v.className="num"; v.textContent=fmt(d.left,x.cur);
    const go=document.createElement("button"); go.type="button"; go.className="btn small"; go.textContent= refRet===x.id ? TX("סגירה") : TX("✓ התקבל");
    go.onclick=()=>{ buzz(6); refRet= refRet===x.id ? null : x.id; refForm={pm:"bank",rest:"later"}; renderDeps(); if(refRet) setTimeout(()=>{ const i=$("rgAmt"); if(i){ i.focus(); i.select(); } },60); };
    top.append(main,v,go); box.appendChild(top);
    if(refRet===x.id){ const f=document.createElement("div"); f.className="dep-ret";
      const lab=document.createElement("span"); lab.className="hint"; lab.textContent=TX("כמה התקבל?");
      const am=document.createElement("div"); am.className="amount";
      const inp=document.createElement("input"); inp.id="rgAmt"; inp.className="num"; inp.inputMode="decimal"; inp.value=refForm.amt!=null?refForm.amt:group(String(d.left)); inp.setAttribute("aria-label",TX("כמה התקבל"));
      const cb=document.createElement("span"); cb.className="curbtn fixed"; cb.textContent=curText(x.cur); am.append(inp,cb);
      const pmRow=document.createElement("div"); pmRow.className="seg";
      const restWrap=document.createElement("div"); restWrap.className="fieldset"; const restH=document.createElement("span"); restH.className="hint"; const restRow=document.createElement("div"); restRow.className="seg"; restWrap.append(restH,restRow);
      const err=document.createElement("div"); err.className="err"; err.hidden=true;
      const sv=document.createElement("button"); sv.type="button"; sv.className="btn primary";
      const val=()=>{ const n=parseFloat(String(inp.value).replace(/,/g,"")); return isNaN(n)?0:n; };
      const upd=()=>{ const a=val(), rest=r2(d.left-a); restWrap.hidden=!(rest>0.004&&a<=d.left+0.004);
        restH.textContent=TX("ומה עם ")+fmt(Math.max(0,rest),x.cur)+TX(" שעוד לא הגיעו?");
        seg(restRow,[["later",TX("⏳ עוד יגיע")],["lost",TX("✖️ לא יגיע")]],v=>v===refForm.rest,v=>{ refForm.rest=v; upd(); });
        sv.textContent= a>0.004 ? TX("שמירה · התקבל ")+fmt(a,x.cur) : TX("שמירה"); };
      const drawPm=()=>seg(pmRow,[["bank",TX("🏦 נכנס לבנק")],["cash",TX("💵 במזומן")]],v=>v===refForm.pm,v=>{ refForm.pm=v; drawPm(); });
      drawPm();
      inp.oninput=()=>{ const g=group(inp.value); if(g!==inp.value) inp.value=g; refForm.amt=inp.value; upd(); };
      sv.onclick=async()=>{ err.hidden=true; const a=val();
        if(a<0||a>d.left+0.004){ err.textContent=TX("אפשר עד ")+fmt(d.left,x.cur); err.hidden=false; return; }
        const rest=r2(d.left-a), lost= rest>0.004&&refForm.rest==="lost" ? rest : 0;
        if(!(a>0.004)&&!lost){ err.textContent=TX("כמה התקבל?"); err.hidden=false; return; }
        sv.disabled=true;
        const ok=await cashSave({sub:"refgot",of:x.id,amount:r2(Math.max(0,a)),pm:refForm.pm,lost,desc:TX("החזר התקבל")});
        if(ok){ refRet=null; buzz(10); toast((a>0.004?TX("📥 התקבלו ")+fmt(a,x.cur)+(refForm.pm==="cash"?TX(" לארנק"):TX(" לבנק")):TX("📥 נסגר"))+(rest>0.004&&!lost?TX(" · עוד ")+fmt(rest,x.cur)+TX(" מחכים"):"")); }
        else sv.disabled=false; };
      f.append(lab,am,pmRow,restWrap,err,sv); box.appendChild(f); upd(); }
    L.appendChild(box); } }
let depRet=null, depForm={pm:"cash",rest:"mine"}, cdPm="cash";
function renderDeps(){
  const L=$("depList"); if(!L) return; const open=depOpen(), items=itemsOpen(), refs=refOpen(); L.hidden=!(open.length||items.length||refs.length); L.innerHTML="";
  renderItems(L,items);
  if(open.length){ const h=document.createElement("div"); h.className="dep-h"; h.textContent=TX("🔒 פיקדונות שמחכים לך"); L.appendChild(h); }
  for(const d of open.sort((a,b)=>(a.x.createdAt||0)-(b.x.createdAt||0))){ const x=d.x;
    const box=document.createElement("div"); box.className="dep";
    const top=document.createElement("div"); top.className="dep-top";
    const main=document.createElement("div"); main.className="main";
    const t=document.createElement("span"); t.className="t"; t.textContent=x.note||TX("פיקדון");
    const m=document.createElement("span"); m.className="m"; m.textContent=dayLabel(x.date)+" · "+(x.pm==="card"?TX("💳 בכרטיס"):TX("💵 במזומן"))+(d.back>0.004||d.kept>0.004?TX(" · חזר ")+fmt(d.back,x.cur)+(d.kept>0.004?TX(" · נשאר אצלם ")+fmt(d.kept,x.cur):""):"");
    main.append(t,m);
    const v=document.createElement("b"); v.className="num"; v.textContent=fmt(d.left,x.cur);
    const go=document.createElement("button"); go.type="button"; go.className="btn small"; go.textContent= depRet===x.id ? TX("סגירה") : TX("↩️ חזר אליי");
    go.onclick=()=>{ buzz(6); depRet= depRet===x.id ? null : x.id; depForm={pm:x.pm==="card"?"card":"cash",rest:"mine"}; renderDeps(); if(depRet) setTimeout(()=>{ const i=$("drAmt"); if(i){ i.focus(); i.select(); } },60); };
    top.append(main,v,go); box.appendChild(top);
    if(depRet===x.id){ const f=document.createElement("div"); f.className="dep-ret";
      const am=document.createElement("div"); am.className="amount";
      const inp=document.createElement("input"); inp.id="drAmt"; inp.className="num"; inp.inputMode="decimal"; inp.value=depForm.amt!=null?depForm.amt:group(String(d.left)); inp.setAttribute("aria-label",TX("כמה חזר"));
      const cb=document.createElement("span"); cb.className="curbtn fixed"; cb.textContent=curText(x.cur); cb.title=TX("במטבע של הפיקדון"); am.append(inp,cb);
      const lab=document.createElement("span"); lab.className="hint"; lab.textContent=TX("כמה חזר?");
      const pmRow=document.createElement("div"); pmRow.className="seg";
      const restWrap=document.createElement("div"); restWrap.className="fieldset";
      const restH=document.createElement("span"); restH.className="hint"; const restRow=document.createElement("div"); restRow.className="seg"; restWrap.append(restH,restRow);
      const err=document.createElement("div"); err.className="err"; err.hidden=true;
      const sv=document.createElement("button"); sv.type="button"; sv.className="btn primary";
      const val=()=>{ const n=parseFloat(String(inp.value).replace(/,/g,"")); return isNaN(n)?0:n; };
      const upd=()=>{ const a=val(), rest=r2(d.left-a); restWrap.hidden=!(rest>0.004&&a<=d.left+0.004);
        restH.textContent=TX("ומה עם ")+fmt(Math.max(0,rest),x.cur)+TX(" שלא חזר?");
        const opts=[["later",TX("⏳ עוד יחזור")],["mine",TX("🔐 לא יחזור · עליי")]]; if(active().length>1&&canWrite) opts.push(["shared",TX("👫 לא יחזור · משותף")]);
        seg(restRow,opts,v=>v===depForm.rest,v=>{ depForm.rest=v; upd(); });
        sv.textContent= a>0.004 ? TX("שמירה · חזר ")+fmt(a,x.cur) : TX("שמירה"); };
      const drawPm=()=>seg(pmRow,[["cash",TX("💵 חזר במזומן")],["card",TX("💳 חזר לכרטיס")]],v=>v===depForm.pm,v=>{ depForm.pm=v; drawPm(); });
      drawPm();
      inp.oninput=()=>{ const g=group(inp.value); if(g!==inp.value) inp.value=g; depForm.amt=inp.value; upd(); };
      sv.onclick=async()=>{ err.hidden=true; const a=val();
        if(a<0||a>d.left+0.004){ err.textContent=TX("אפשר עד ")+fmt(d.left,x.cur); err.hidden=false; return; }
        const rest=r2(d.left-a), keep= rest>0.004&&depForm.rest!=="later" ? rest : 0;
        if(!(a>0.004)&&!keep){ err.textContent=TX("כמה חזר?"); err.hidden=false; return; }
        sv.disabled=true; let sharedId=null;
        if(keep&&depForm.rest==="shared"){ sharedId=uid("e");
          const ok=await run(()=>EXP().doc(sharedId).set({rIls:rateNow(x.cur),kind:"expense",desc:TX("פיקדון שלא חזר")+(x.note?" · "+x.note:""),amount:keep,cur:x.cur,payer:me,among:active().map(p=>p.id),pcts:null,cat:"other",catLabel:"",loc:defLoc(),pm:"deposit",date:todayStr(),createdAt:Date.now(),tz:hereTz(),by:me||null,trip:curTrip}));
          if(!ok){ sv.disabled=false; return; } }
        const ok=await cashSave({sub:"depret",of:x.id,amount:r2(Math.max(0,a)),pm:depForm.pm,kept:keep,...(sharedId?{keptShared:sharedId}:{}),desc:TX("החזרת פיקדון")});
        if(ok){ depRet=null; buzz(10); toast((a>0.004?TX("↩️ חזר ")+fmt(a,x.cur)+(depForm.pm==="card"?TX(" לכרטיס"):TX(" לארנק")):TX("🔒 נסגר"))+(keep?TX(" · ")+fmt(keep,x.cur)+(sharedId?TX(" נרשמו כהוצאה משותפת"):TX(" נרשמו כהוצאה שלך")):rest>0.004?TX(" · עוד ")+fmt(rest,x.cur)+TX(" מחכים"):"")); }
        else sv.disabled=false; };
      f.append(lab,am,pmRow,restWrap,err,sv); box.appendChild(f); upd(); }
    L.appendChild(box); }
  renderRefs(L,refs);
}
/* Max "Backpacker" (מוצ'ילר) terms: one 1% conversion fee on every foreign-currency charge, card payments and
   ATM withdrawals alike (not 1% + 1%). The charge is in shekels at the Bank of Israel representative rate, immediately.
   The ATM's own fee is part of the amount the card is charged, so the 1% applies to it too.
   Cash brought from home and anything in shekels have no such fee.
   Worked out from each entry, so it also covers what was recorded before this rule. */
const CARD_FEE=0.01;
const r2=v=>Math.round(v*100)/100;
function cardFee(x){ if(!feeOn()||!x||x.sub!=="withdraw"||x.cur==="ILS") return 0; const atm=(x.feeCur||x.cur)===x.cur?(+x.fee||0):0; return r2(((+x.amount||0)+atm)*feeR()); }
function payFee(it){ return feeOn()&&it&&it.pm==="card"&&!it._fee&&it.kind!=="transfer"&&it.cur&&it.cur!=="ILS" ? r2((+it.amount||0)*feeR()) : 0; }
/* one line a day in the personal list for the 1% on card payments (mine, and shared ones I paid) */
function syncCardFees(){
  if(!pLoaded||!me) return; const days=new Map();
  const add=(it,v)=>{ if(!(v>0)||!it.date) return; const k=it.date+"|"+it.cur; const o=days.get(k)||{date:it.date,cur:it.cur,v:0,n:0,loc:it.loc,tz:it.tz,createdAt:0}; o.v+=v; o.n++; o.createdAt=Math.max(o.createdAt,(it.createdAt||0)+1); days.set(k,o); };
  for(const it of P) if(!it._pfx&&!it.offTrip) add(it,payFee(it));
  /* shared: my share of the 1%, whoever paid (the fee is split with the expense) */
  for(const it of S.items) if(!it.deleted){ const sh=sharesOf(it)[me]||0; if(sh>0) add(it,payFee(it)*sh); }
  const out=[...days.values()].map(o=>({id:"pfee-"+o.date+"-"+o.cur,_fee:true,_pfx:true,desc:TX("עמלת כרטיס ")+feePct()+(o.n>1?" · "+o.n+TX(" תשלומים"):""),amount:r2(o.v),cur:o.cur,cat:"other",catLabel:TX("עמלות כרטיס"),pm:"fee",date:o.date,createdAt:o.createdAt,tz:o.tz,loc:o.loc}));
  P=[...P.filter(x=>!x._pfx),...out];
}
function lastCount(){ const t=CASH.filter(isCount).map(x=>x.createdAt||0); return t.length?Math.max(...t):0; }
function startCount(){ caMode="count"; cashForm=null; openCash("a","caAmt"); setTimeout(()=>{ const w=$("cashA"); if(w) w.scrollIntoView({behavior:"smooth",block:"center"}); },120); }
/* once a week: how much is really in the wallet? (from the last count, or from the first wallet entry) */
function countNudge(){
  if(!me||!(acct&&acctFor===me)||!CASH.length) return; const from=lastCount()||cashSince(); if(!(from>0)||Date.now()-from<7*864e5) return;
  const k="trip-countnudge-"+todayStr(); if(load(k)) return;
  setTimeout(()=>{ if(sheetOpen()||load(k)) return; store(k,"1"); const d=Math.floor((Date.now()-from)/864e5);
    toast(TX("🔢 עבר שבוע")+(d>7?TX(" (")+d+TX(" ימים)"):"")+TX(" מהספירה האחרונה. כמה יש לך בארנק?"),TX("לספור"),()=>{ goView("personal"); setTimeout(startCount,450); },12000); },20000); }
function cashSince(){ return Math.min(...CASH.map(x=>x.createdAt||Infinity)); }
const CASH_LBL={withdraw:"🏧 משיכה מכספומט",adjust:"± עדכון ידני",reset:"🔄 איפוס ארנק",exchange:"💱 החלפת מטבע",bring:"💼 מזומן מהבית",gift:"🎁 התקבל במזומן",deposit:"🔒 פיקדון",depret:"↩️ פיקדון חזר",refgot:"📥 החזר התקבל"};
function cashMoves(){
  const since=cashSince(), out=[];
  const mv=(x,cur,v,kind,label)=>out.push({at:x.createdAt||0,date:x.date,cur,v:+v||0,kind,label,it:x});
  for(const x of CASH){ const L=(x.sub==="adjust"&&x.mode==="count"?TX("🔢 ספירת ארנק"):TX(CASH_LBL[x.sub]||""))+(x.note?" · "+x.note:"");
    if(x.sub==="withdraw"||x.sub==="adjust"||x.sub==="reset"||x.sub==="bring"||x.sub==="gift") mv(x,x.cur,+x.amount||0,"w",L);
    if(x.sub==="exchange"){ mv(x,x.cur,-(+x.amount||0),"w",L); mv(x,x.toCur,+x.toAmount||0,"w",L); }
    /* a deposit left in cash leaves the wallet; what comes back in cash comes back into it */
    if(x.sub==="deposit"&&x.pm!=="card"&&!x.item&&+x.amount) mv(x,x.cur,-(+x.amount||0),"w",L);
    if(x.sub==="depret"&&x.pm!=="card"&&+x.amount){ const d=depOf(x); if(d&&!d.item) mv(x,d.cur,+x.amount||0,"w",L+(d.note?" · "+d.note:"")); }
    if(x.sub==="refgot"&&x.pm==="cash"&&+x.amount){ const d=refOf(x); if(d) mv(x,d.cur,+x.amount||0,"w",L+(d.note?" · "+d.note:"")); }
  }
  /* cash payments count from the first wallet entry on */
  for(const it of S.items){ if(it.kind==="transfer"||it.pm!=="cash"||(it.createdAt||0)<since) continue; const f=paidShare(it,me); if(!f) continue;
    mv(it,it.cur,-(f===1?(+it.amount||0):(+it.amount||0)*f),"s",(it.desc||TX("הוצאה"))+(f<1?TX(" (החלק שלך)"):"")); }
  for(const it of expandRecur(P)){ if(it.pm!=="cash"||(it.createdAt||0)<since) continue; mv(it,it.cur,-(+it.amount||0),"p",(it.desc||TX("הוצאה"))+TX(" · אישית")); }
  for(const it of cashTransfers()){ const got=it.to===me; mv(it,it.cur,(got?1:-1)*(+it.amount||0),"t",got?TX("💸 קיבלתי מ")+nm(it.payer):TX("💸 נתתי ל")+nm(it.to)); }
  return out.sort((x,y)=>x.at-y.at);
}
function cashBalances(){
  const bal={};
  for(const m of cashMoves()) bal[m.cur]=(bal[m.cur]||0)+m.v;
  for(const c in bal) bal[c]=Math.round(bal[c]*100)/100;
  return bal;
}
/* every cash movement, oldest to newest, with what was left after it: to follow the wallet line by line */
function renderCashAll(){
  const box=$("cashAll"), wrap=$("cashAllBox"); if(!box||!wrap) return; wrap.hidden=!CASH.length&&!cashTransfers().length; if(!wrap.open){ box.innerHTML=""; return; }
  box.innerHTML=""; const run={}, rows=[];
  for(const m of cashMoves()){ run[m.cur]=Math.round(((run[m.cur]||0)+m.v)*100)/100; rows.push({...m,left:run[m.cur]}); }
  const since=cashSince(), early=cashPaidByMe().filter(it=>(it.createdAt||0)<since);
  let day=null, list=null;
  for(const m of rows.reverse()){
    if(m.date!==day){ day=m.date; const hd=document.createElement("div"); hd.className="ca-day";
      const ends={}; for(const r of rows) if(r.date===day&&!(r.cur in ends)) ends[r.cur]=r.left;
      hd.textContent=dayLabel(day)+TX(" · בסוף היום: ")+Object.keys(ends).map(c=>fmt(ends[c],c)).join(" · "); box.appendChild(hd);
      list=document.createElement("div"); list.className="ca-rows"; box.appendChild(list); }
    const r=document.createElement(m.kind==="s"||m.kind==="p"?"button":"div"); r.className="ca-row"; if(r.tagName==="BUTTON"){ r.type="button"; const it=m.kind==="p"?P.find(y=>y.id===m.it.id):S.items.find(y=>y.id===m.it.id); if(it) r.onclick=()=>{ buzz(6); m.kind==="p"?pStartEdit(it):startEdit(it); }; }
    const t=document.createElement("span"); t.className="ca-l"; t.textContent=(timeOf(m.it)?timeOf(m.it)+" · ":"")+m.label;
    const v=document.createElement("b"); v.className="num "+(m.v<0?"neg":"pos"); v.textContent=(m.v>0?"+":m.v<0?"−":"")+fmt(Math.abs(m.v),m.cur);
    const l=document.createElement("small"); l.className="num"; l.textContent=TX("נשאר ")+fmt(m.left,m.cur);
    r.append(t,v,l); list.appendChild(r); }
  if(early.length){ const s=document.createElement("small"); s.className="ca-tip"; s.textContent=early.length+TX(" תשלומים במזומן נרשמו לפני הרישום הראשון בארנק, ולכן לא ירדו ממנו: ")+early.slice(0,4).map(it=>(it.desc||"")+" "+fmt(+it.amount,it.cur)).join(", ")+(early.length>4?"…":""); box.appendChild(s); }
}
$("cashAllBox").addEventListener("toggle",renderCashAll);
function renderCash(){ return flipList($("cashList"),renderCash_); }
function renderCash_(){
  const bal=cashBalances(); CASHBAL=bal;
  const fees=CASH.filter(x=>(x.sub==="withdraw"||x.sub==="exchange")&&+x.fee>0).reduce((s,x)=>s+conv(+x.fee,x.feeCur||x.cur,"ILS"),0)+CASH.reduce((s,x)=>s+conv(cardFee(x),x.cur,"ILS"),0);
  const B=$("cashBal"); B.innerHTML="";
  /* when the wallet was last counted; after a week, a tap starts a count */
  { const lc=lastCount(), el=$("cashCounted"); if(el){ el.hidden=!CASH.length; if(CASH.length){ const d=lc?Math.floor((Date.now()-lc)/864e5):null;
    el.textContent= d===null ? TX("🔢 עוד לא ספרת את הארנק · לספור עכשיו") : d===0 ? TX("🔢 נספר היום ✓") : d===1 ? TX("🔢 נספר אתמול") : TX("🔢 נספר לפני ")+d+TX(" ימים")+(d>=7?TX(" · הגיע הזמן לספור"):"");
    el.classList.toggle("due",d===null||d>=7); el.onclick=()=>{ buzz(5); startCount(); }; } } }
  const curs=Object.keys(bal).filter(c=>Math.abs(bal[c])>0.004);
  if(!CASH.length&&!cashTransfers().length){ B.innerHTML=TX('<div class="hint">עוד לא נרשמו משיכות. כשמושכים מזומן מכספומט, לוחצים "משיכה מכספומט", ומאז היתרה מתעדכנת לבד בכל תשלום במזומן.</div>'); }
  else if(!curs.length){ B.innerHTML=TX('<div class="cashline main"><b class="num">0</b><small class="hint">הארנק ריק</small></div>'); }
  else for(const c of curs.sort((x,y)=>(y===S.localCur)-(x===S.localCur))){
    const d=document.createElement("div"); d.className="cashline"+(c===curs[0]?" main":"");
    const n=document.createElement("b"); n.className="num"; n.textContent=fmt(bal[c],c); if(bal[c]<0) n.classList.add("neg");
    const s=document.createElement("small"); s.className="hint num"; s.textContent= c!=="ILS" ? "≈ "+fmt(conv(bal[c],c,"ILS"),"ILS") : "";
    d.append(n,s); B.appendChild(d);
  }
  if(curs.length>1){ const tc=BUDGET?.cur||"ILS", tot=curs.reduce((a,c)=>a+conv(bal[c],c,tc),0);
    const d=document.createElement("div"); d.className="cash-total"; const l=document.createElement("span"); l.textContent=TX("סה״כ מזומן בארנק");
    const v=document.createElement("b"); v.className="num"; v.textContent="≈ "+fmt(tot,tc); d.append(l,v); B.appendChild(d); }
  $("cashFees").textContent= fees>0 ? TX("עמלות והפרשי שער: ")+fmt(fees,"ILS") : "";
  /* history: every change shows as + / − */
  const L=$("cashList"); L.innerHTML="";
  renderDeps();
  const label={withdraw:TX("🏧 משיכה מכספומט"),adjust:TX("± עדכון ידני"),reset:TX("🔄 איפוס ארנק"),exchange:TX("💱 החלפת מטבע"),bring:TX("💼 מזומן מהבית"),gift:TX("🎁 התקבל במזומן"),deposit:TX("🔒 פיקדון"),depret:TX("↩️ פיקדון חזר"),refund:TX("📥 מגיע החזר"),refgot:TX("📥 החזר התקבל")};
  renderCashAll();
  const hist=[...CASH.filter(x=>(x.sub!=="depret"||depOf(x))&&(x.sub!=="refgot"||refOf(x))),...cashTransfers().map(it=>({...it,_tr:true}))];
  for(const x of hist.sort((p,q)=>(q.createdAt||0)-(p.createdAt||0))){
    if(x._tr){ const r=document.createElement("div"); r.className="row"; const got=x.to===me;
      const dot=document.createElement("div"); dot.className="dot c2"; dot.textContent="💸";
      const main=document.createElement("div"); main.className="main"; const t=document.createElement("div"); t.className="t"; t.textContent= got ? (fem(x.payer)?TX("קיבלתי מ"):TX("קיבלתי מ"))+nm(x.payer)+TX(" במזומן") : TX("נתתי ל")+nm(x.to)+TX(" במזומן");
      const m=document.createElement("div"); m.className="m"; m.textContent=withTime(x,dayLabel(x.date)+TX(" · סגירת חשבון")); main.append(t,m);
      const right=document.createElement("div"); right.className="r"; const b=document.createElement("b"); b.className="num "+(got?"pos":"neg"); b.textContent=(got?"+":"−")+fmt(+x.amount,x.cur); right.appendChild(b);
      r.append(dot,main,right); L.appendChild(r); continue; }
    const r=document.createElement("div"); r.className="row"; r.dataset.id=x.id;
    const dot=document.createElement("div"); dot.className="dot c2"; dot.textContent=(x.sub==="adjust"&&x.mode==="count"?"🔢 ":(label[x.sub]||"·")).split(" ")[0];
    const main=document.createElement("div"); main.className="main";
    const dp= x.sub==="depret" ? depOf(x) : x.sub==="refgot" ? refOf(x) : null, itm= x.sub==="deposit"&&x.item ? x : dp&&dp.item ? dp : null;
    const t=document.createElement("div"); t.className="t"; t.textContent= itm ? (x.sub==="deposit"?(ITEM_IC[itm.item]||"📄")+" "+itemName(itm)+(itm.note?TX(" · אצל ")+itm.note:""):"✓ "+itemName(itm)+TX(" חזר")) : (x.sub==="adjust"&&x.mode==="count"?TX("🔢 ספירת ארנק"):(label[x.sub]||"")).replace(/^\S+ /,"")+(x.note?" · "+x.note:"")+(dp&&dp.note?" · "+dp.note:"");
    const m=document.createElement("div"); m.className="m"; m.textContent=withTime(x,dayLabel(x.date)+(x.sub==="withdraw" ? TX(" · עמלות ")+(+x.fee>0?fmt(+x.fee,x.feeCur||x.cur)+TX(" כספומט + "):"")+fmt(cardFee(x),x.cur)+TX(" כרטיס (1%)") : (+x.fee>0?TX(" · עמלה ")+fmt(+x.fee,x.feeCur||x.cur)+TX(" (נרשמה כהוצאה)"):"")));
    main.append(t,m);
    const right=document.createElement("div"); right.className="r";
    const sign=v=>(v>0?"+":v<0?"−":"")+fmt(Math.abs(v),"X").replace(/ X$/,"");
    const line=(v,c)=>{ const b=document.createElement("b"); b.className="num "+(v<0?"neg":"pos"); b.textContent=(v>0?"+":v<0?"−":"")+fmt(Math.abs(v),c); right.appendChild(b); };
    if(x.sub==="exchange"){ line(-(+x.amount),x.cur); line(+x.toAmount,x.toCur); }
    else if(itm){ m.textContent=withTime(x,dayLabel(x.date)); }
    else if(x.sub==="refund"||x.sub==="refgot"){ const c=x.sub==="refund"?x.cur:(dp?dp.cur:x.cur);
      if(x.sub==="refgot"&&x.pm==="cash") line(+x.amount,c); else if(+x.amount){ const b=document.createElement("b"); b.className="num"; b.textContent=fmt(+x.amount,c); right.appendChild(b); }
      m.textContent=withTime(x,dayLabel(x.date)+(x.sub==="refund"?TX(" · עוד לא התקבל"):x.pm==="cash"?TX(" · 💵 לארנק"):TX(" · 🏦 לבנק"))+(+x.lost>0?TX(" · ")+fmt(+x.lost,c)+TX(" לא יגיעו"):"")); }
    else if(x.sub==="deposit"||x.sub==="depret"){ const c=x.sub==="deposit"?x.cur:(dp?dp.cur:x.cur), v=(x.sub==="deposit"?-1:1)*(+x.amount||0);
      if(x.pm==="card"){ const b=document.createElement("b"); b.className="num"; b.textContent=fmt(Math.abs(v),c); right.appendChild(b); } else if(Math.abs(v)>0.004) line(v,c);
      m.textContent=withTime(x,dayLabel(x.date)+(x.pm==="card"?(x.sub==="deposit"?TX(" · 💳 בכרטיס, לא מהארנק"):TX(" · 💳 חזר לכרטיס")):(x.sub==="deposit"?TX(" · 💵 יצא מהארנק"):TX(" · 💵 חזר לארנק")))+(+x.kept>0?TX(" · ")+fmt(+x.kept,c)+TX(" לא חזרו")+(x.keptShared?TX(" (הוצאה משותפת)"):TX(" (הוצאה שלך)")):"")); }
    else if(x.sub==="adjust"&&x.mode==="count"&&Math.abs(+x.amount||0)<0.005){ const b=document.createElement("b"); b.className="num pos"; b.textContent=TX("✓ תואם"); right.appendChild(b); }
    else line(+x.amount,x.cur);
    const rep1= x.sub==="withdraw"||x.sub==="exchange"||x.sub==="adjust"||x.sub==="gift";
    const acts=document.createElement("div"); acts.className="acts";
    if(rep1){ const ag=document.createElement("button"); ag.className="link"; ag.type="button"; ag.textContent=TX("🔁 שוב"); ag.onclick=()=>againCash(x); acts.appendChild(ag); }
    acts.appendChild(delBtn(()=>delItem({id:x.id,desc:label[x.sub]||TX("ארנק")},true))); r.appendChild(acts);
    r.append(dot,main,right); tapRow(r);
    L.appendChild(swipeWrap(r,{id:x.id},true,{again:rep1?()=>againCash(x):null,againLabel:x.sub==="withdraw"?TX("🔁 עוד משיכה כזו"):TX("🔁 שוב להיום"),del:()=>delItem({id:x.id,desc:(label[x.sub]||TX("ארנק")).replace(/^\S+ /,"")},true)}));
  }
  /* the history folds into one line: how many, and the last one; open, it is the full list as before */
  { const box=$("cashHistBox"), sm=$("cashHistSum"), n=hist.length; box.hidden=!n;
    if(n){ const last=hist[0]; sm.innerHTML=""; sm.append(TX("🧾 תנועות בארנק")+" · "+(n===1?TX("תנועה אחת"):n+TX(" תנועות")));
      const s2=document.createElement("small"); s2.textContent=TX("האחרונה: ")+(L.firstElementChild?(L.firstElementChild.querySelector(".t")||{}).textContent||"":"")+" · "+dayLabel(last.date); sm.appendChild(s2); } }
  /* panels */
  for(const [k,id] of [["b","cashB"],["w","cashW"],["a","cashA"],["x","cashX"],["r","cashR"],["d","cashD"],["f","cashF"]]) if(!$("addSlot").contains($(id))) $(id).hidden=cashForm!==k;
  for(const [k,id] of [["b","cashBBtn"],["w","cashWBtn"],["a","cashABtn"],["x","cashXBtn"],["r","cashRBtn"],["d","cashDBtn"],["f","cashFBtn"]]) $(id).setAttribute("aria-pressed",String(cashForm===k));
  if(cashForm==="a"||cashForm==="r") $("cashMoreBox").hidden=false;
  setCurBtn("cfCur",cur.cf||S.localCur);
  seg($("cdKind"),[["money",TX("💵 כסף")],["passport",TX("🛂 דרכון")],["other",TX("📄 משהו אחר")]],v=>v===cdKind,v=>{ cdKind=v; renderCash(); });
  { const money=cdKind==="money"; $("cdMoney").hidden=!money; $("cdPmBox").hidden=!money; $("cdWhat").hidden=cdKind!=="other";
    $("cdNote").placeholder= money ? TX("על מה? למשל אופנוע, מלון") : TX("אצל מי? למשל השכרת האופנוע"); }
  setCurBtn("cdCur",cur.cd||S.localCur); seg($("cdPm"),[["cash",TX("💵 מזומן מהארנק")],["card",TX("💳 כרטיס")]],v=>v===cdPm,v=>{ cdPm=v; renderCash(); });
  setCurBtn("cwCur",cur.cw||S.localCur); cwCardHint(); setCurBtn("cwFeeCur",cur.cwFee||S.localCur); setCurBtn("caCur",cur.ca||S.localCur);
  setCurBtn("cxFrom",cur.cxF||S.localCur); setCurBtn("cxTo",cur.cxT||(S.localCur==="USD"?"ILS":"USD"));
  seg($("caMode"),[["count",TX("🔢 יש לי בארנק")],["minus",TX("➖ הורדה")],["plus",TX("➕ הוספה")]],v=>v===caMode,v=>{ caMode=v; renderCash(); });
  const c=cur.ca||S.localCur;
  $("caNow").textContent=TX("לפי האפליקציה: ")+fmt(bal[c]||0,c); caSuspects();
  { let m=$("caMatch"); if(!m){ m=document.createElement("button"); m.type="button"; m.id="caMatch"; m.className="btn small ca-match"; $("caNow").after(m); }
    m.hidden= caMode!=="count"; m.textContent=TX("✓ ספרתי, יש בדיוק ")+fmt(bal[c]||0,c);
    m.onclick=()=>{ buzz(8); $("caAmt").value=group(String(Math.round((bal[c]||0)*100)/100)); $("caSave").click(); }; }
  $("caAmt").placeholder= caMode==="count" ? TX("כמה יש בארנק עכשיו") : caMode==="minus" ? TX("כמה להוריד (הוצאה שלא נרשמה)") : TX("כמה להוסיף"); requestAnimationFrame(()=>fitPh($("caAmt")));
  $("cashRText").textContent= curs.length ? TX("האיפוס מאפס את היתרה ל-0 (")+curs.map(k=>fmt(bal[k],k)).join(", ")+TX("). זה נרשם בהיסטוריה, ואפשר לבטל דרך המחיקה.") : TX("הארנק כבר על 0.");
}
let CASHBAL={}, caMode="count";
/* the wallet was counted and it does not match: the entries that most often explain it, since the last count */
function caSuspects(){
  const box=$("caSus"); if(!box) return; box.innerHTML=""; box.hidden=true; if(caMode!=="count") return;
  const raw=String($("caAmt").value||"").trim(); if(!raw) return;
  const c=cur.ca||S.localCur, v=pbNum(raw), diff=Math.round((v-(CASHBAL[c]||0))*100)/100; if(Math.abs(diff)<0.5) { box.hidden=false; box.textContent=TX("✓ תואם לאפליקציה"); return; }
  /* from the last time this currency was counted, or from the start of the wallet */
  const since=cashSince(), last=Math.max(0,...CASH.filter(x=>(x.sub==="adjust"||x.sub==="reset")&&x.cur===c).map(x=>x.createdAt||0)), from=last||since;
  const low=diff<0, gap=Math.abs(diff);   /* low: less in the wallet than the app thinks: cash went out without being counted */
  const NOCENT=new Set(["THB","VND","IDR","JPY","KRW","LAK","KHR","MMK","TWD","INR","LKR","NPR","HUF","CLP","COP","PHP"]);
  const odd=x=>NOCENT.has(x.cur)&&Math.abs(+x.amount-Math.round(+x.amount))>0.001&&+x.amount<1000;
  const out=[];
  const push=(it,why,kind,val,near,show)=>{ val=Math.abs(val); if(val>gap*1.02+0.5) return; out.push({it,why,kind,val,show,exact:Math.abs(val-gap)<(near?Math.max(0.5,gap*0.02):0.5)}); };
  const you=fem(me)?TX("את"):TX("אתה");
  for(const it of S.items){ const t=it.createdAt||0; if(t<from) continue;
    if(it.kind==="transfer"){ if((it.cur||"")!==c||(it.payer!==me&&it.to!==me)) continue; const toMe=it.to===me, cash=it.pm==="cash";
      if(low&&((toMe&&cash)||(!toMe&&!cash))) push(it,toMe?TX("נרשם שקיבלת במזומן. אולי זה היה בביט או בהעברה?"):TX("נרשם בביט/העברה. אולי נתת במזומן?"),"t",+it.amount);
      if(!low&&((toMe&&!cash)||(!toMe&&cash))) push(it,toMe?TX("נרשם בביט/העברה. אולי קיבלת במזומן?"):TX("נרשם שנתת במזומן. אולי זה היה בביט או בהעברה?"),"t",+it.amount);
      continue; }
    const mine=paidShare(it,me);
    if((it.cur||"")!==c){   /* paid in this currency but written in another one (a negative wallet in that currency gives it away) */
      if(low&&mine>0&&it.pm==="cash"&&(CASHBAL[it.cur]||0)<0) push(it,TX("נרשמה ב-")+it.cur+TX(", ושם הארנק במינוס. אולי שולם ב-")+c+"?","s",conv((+it.amount)*mine,it.cur,c),true);
      continue; }
    if(low&&mine>0&&it.pm==="cash"&&odd(it)) push(it,fmt(+it.amount,c)+TX(" עם נקודה. אולי ")+fmt(Math.round(+it.amount*100),c)+"?","s",(+it.amount)*99*mine,false,+it.amount);
    if(low&&mine>0&&it.pm!=="cash") push(it,TX("נרשם ב")+(it.pm==="card"?TX("כרטיס"):TX("בנק"))+TX(". אולי שולם במזומן?"),"s",(+it.amount)*mine);
    if(low&&!mine&&it.pm==="cash") push(it,TX("רשום ש")+payName(it)+" "+(fem(it.payer)?TX("שילמה"):TX("שילם"))+TX(". אולי ")+you+TX(" שילמת?"),"s",+it.amount);
    if(low&&mine>0&&mine<1&&it.pm==="cash") push(it,TX("רשום ששילמת רק חלק. אולי שילמת הכול?"),"s",(+it.amount)*(1-mine));
    if(!low&&mine>0&&it.pm==="cash") push(it,TX("נרשם במזומן. אולי שולם בכרטיס, או ששילם מישהו אחר?"),"s",(+it.amount)*mine); }
  if(acct&&acctFor===me) for(const it of P){ if(it._fee||it._of||(it.createdAt||0)<from) continue;
    if((it.cur||"")!==c){ if(low&&it.pm==="cash"&&(CASHBAL[it.cur]||0)<0) push(it,TX("אישית, נרשמה ב-")+it.cur+TX(", ושם הארנק במינוס. אולי שולם ב-")+c+"?","p",conv(+it.amount,it.cur,c),true); continue; }
    if(low&&it.pm==="cash"&&odd(it)) push(it,TX("אישית: ")+fmt(+it.amount,c)+TX(" עם נקודה. אולי ")+fmt(Math.round(+it.amount*100),c)+"?","p",(+it.amount)*99,false,+it.amount);
    if(low&&it.pm!=="cash") push(it,TX("אישית, נרשמה ב")+(it.pm==="card"?TX("כרטיס"):TX("בנק"))+TX(". אולי במזומן?"),"p",+it.amount);
    if(!low&&it.pm==="cash") push(it,TX("אישית, נרשמה במזומן. אולי בכרטיס?"),"p",+it.amount); }
  /* money in with a dot: a withdrawal of 10.00 that was 1,000 */
  if(!low) for(const x of CASH){ if((x.createdAt||0)<from) continue; const amt=x.sub==="exchange"?x.toAmount:x.amount, xc=x.sub==="exchange"?x.toCur:x.cur;
    if(xc===c&&["withdraw","bring","gift","exchange"].includes(x.sub)&&odd({cur:xc,amount:amt})) push({...x,desc:TX(CASH_LBL[x.sub]||"")},fmt(+amt,c)+TX(" עם נקודה. אולי ")+fmt(Math.round(+amt*100),c)+TX("? (מוחקים ורושמים מחדש)"),"t",(+amt)*99,false,+amt); }
  /* paid in cash before the first wallet entry: never came off the wallet */
  if(low&&!last) for(const it of cashPaidByMe()){ const t=it.createdAt||0; if(t>=since||t<since-3*864e5||it.cur!==c) continue;
    push(it,TX("נרשם לפני הרישום הראשון בארנק, ולכן לא ירד ממנו"),"t",+it.amount); }
  /* two that together are exactly the gap */
  if(!out.some(o=>o.exact)){ const L=out.slice(0,60); outer: for(let i=0;i<L.length;i++) for(let j=i+1;j<L.length;j++) if(L[i].it.id!==L[j].it.id&&Math.abs(L[i].val+L[j].val-gap)<0.5){
    L[i].exact=L[j].exact=true; const nm2=o=>o.it.kind==="transfer"?"💸":(o.it.desc||TX("הוצאה")); L[i].why+=TX(" · ביחד עם ")+nm2(L[j])+TX(" זה בדיוק הפער"); L[j].why+=TX(" · ביחד עם ")+nm2(L[i])+TX(" זה בדיוק הפער"); break outer; } }
  out.sort((a,b)=>(b.exact-a.exact)||((b.it.createdAt||0)-(a.it.createdAt||0)));
  box.hidden=false;
  const h=document.createElement("div"); h.className="ca-gap"; h.textContent=(low?TX("בארנק יש ")+fmt(-diff,c)+TX(" פחות ממה שהאפליקציה חושבת."):TX("בארנק יש ")+fmt(diff,c)+TX(" יותר ממה שהאפליקציה חושבת."))+(out.length?TX(" אולי אחד מאלה:"):""); box.appendChild(h);
  for(const o of out.slice(0,8)){ const b=document.createElement(o.kind==="t"?"div":"button"); if(o.kind!=="t"){ b.type="button"; b.onclick=()=>{ buzz(6); if(o.kind==="p") pStartEdit(o.it); else startEdit(o.it); }; }
    b.className="ca-s"+(o.exact?" exact":""); const t=document.createElement("b"); t.textContent=(o.exact?"⭐ ":"")+(o.it.kind==="transfer"?"💸 "+nm(o.it.payer)+" ← "+nm(o.it.to):(o.it.desc||TX("הוצאה")))+" · "+fmt(o.show!=null?o.show:o.val,c);
    const s=document.createElement("small"); s.textContent=dayLabel(o.it.date)+" · "+o.why; b.append(t,s); box.appendChild(b); }
  const tip=document.createElement("small"); tip.className="ca-tip"; tip.textContent=(low?TX("ואם זה לא אחד מאלה: כנראה משהו שלא נרשם (שירותים, טיפ, מים). "):"")+TX("למטה, ב\"📜 כל תנועות המזומן\", אפשר לעבור על הכול שורה אחרי שורה. \"עדכון\" ירשום את הפער."); box.appendChild(tip);
}
/* repeat a wallet entry for today (another withdrawal of the same amount, the same exchange…) */
async function againCash(x){
  if(x.sub==="adjust"&&x.mode==="count") return startCount();   /* a count is not repeated: it is counted again */
  const keep=["sub","amount","cur","fee","feeCur","toAmount","toCur","note","mode"]; const e={};
  for(const k of keep) if(x[k]!==undefined&&x[k]!==null) e[k]=x[k];
  const ok=await cashSave(e); if(ok){ buzz(10); toast(TX("🔁 נרשם שוב להיום")); }
}
async function cashSave(entry){
  const c=await loadAcct(); if(!c) return false;
  const doc=await encFor(c,{type:"cash",...entry,createdAt:Date.now(),tz:hereTz(),loc:defLoc(),date:entry.date||todayStr(),trip:curTrip});
  return run(()=>EXP().doc(uid("w")).set(doc));
}
const num=id=>parseFloat(String($(id).value).replace(/,/g,""));
function openCash(k,focus){ cashForm= cashForm===k?null:k; renderCash(); if(cashForm&&focus) $(focus).focus(); if(cashForm) requestAnimationFrame(()=>document.querySelectorAll("#cashCard .amount input").forEach(fitPh)); }
/* a long hint inside a money field shrinks to fit the field instead of being cut off */
function fitPh(e){ try{ if(!e) return; e.classList.remove("ph-fit"); const w=e.clientWidth; if(!w||!e.placeholder) return; const cs=getComputedStyle(e), ps=getComputedStyle(e,"::placeholder");
  const c=fitPh.c||(fitPh.c=document.createElement("canvas").getContext("2d")); c.font=ps.fontWeight+" "+ps.fontSize+" "+cs.fontFamily;
  const tw=c.measureText(e.placeholder).width, av=w-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)-4;
  if(tw>av){ e.style.setProperty("--phfs",Math.max(12,Math.floor(parseFloat(ps.fontSize)*av/tw))+"px"); e.classList.add("ph-fit"); } }catch(x){} }
let cbList=[];
function renderCB(){ const R=$("cbRows"); R.innerHTML="";
  cbList.forEach((row,i)=>{ const d=document.createElement("div"); d.className="amount cb-row";
    const inp=document.createElement("input"); inp.className="num"; inp.inputMode="decimal"; inp.placeholder=TX("כמה"); inp.value=row.v||""; inp.setAttribute("aria-label",TX("סכום"));
    inp.oninput=()=>{ const g=group(inp.value); if(g!==inp.value) inp.value=g; row.v=inp.value; };
    const b=document.createElement("button"); b.type="button"; b.className="curbtn"; b.textContent=curText(row.c);
    b.onclick=()=>openCurPicker(TX("איזה מטבע?"),row.c,c=>{ row.c=c; renderCB(); });
    d.append(inp,b); R.appendChild(d); }); }
$("cashBBtn").onclick=()=>{ if(!cbList.length) cbList=[{c:"USD",v:""},{c:S.dest&&S.dest!=="USD"?S.dest:(S.localCur!=="USD"?S.localCur:"THB"),v:""}]; openCash("b"); renderCB(); setTimeout(()=>{ const f=$("cbRows").querySelector("input"); if(f) f.focus(); },60); };
$("cbAdd").onclick=()=>{ const used=new Set(cbList.map(r=>r.c)); const next=["USD","THB","ILS","EUR","VND","LAK","KHR","IDR","PHP","MYR"].find(c=>!used.has(c))||"USD"; cbList.push({c:next,v:""}); renderCB(); };
$("cbSave").onclick=async()=>{
  showErr("cbErr"); const rows=cbList.map(r=>({c:r.c,v:parseFloat(String(r.v||"").replace(/,/g,""))})).filter(r=>r.v>0);
  if(!rows.length) return showErr("cbErr",TX("כמה מזומן לוקחים?"));
  const bank=$("cbBank").checked; let n=0;
  for(const r of rows){ if(await cashSave({sub:"bring",amount:r.v,cur:r.c,bank,desc:TX("מזומן מהבית")})) n++; }
  if(n===rows.length){ cbList=[]; cashForm=null; renderCash(); toast(TX("💼 נוסף לארנק: ")+rows.map(r=>fmt(r.v,r.c)).join(" + ")); }
  else showErr("cbErr",TX("חלק לא נשמר. בדקו את הרשימה ונסו שוב."));
};
$("cashDBtn").onclick=()=>openCash("d","cdAmt");
$("cdCur").onclick=()=>openCurPicker(TX("באיזה מטבע?"),cur.cd||S.localCur,c=>{ cur.cd=c; renderCash(); });
$("cdAmt").addEventListener("input",()=>{ const i=$("cdAmt"), g=group(i.value); if(g!==i.value) i.value=g; });
$("cashFBtn").onclick=()=>openCash("f","cfAmt");
$("cfCur").onclick=()=>openCurPicker(TX("באיזה מטבע?"),cur.cf||S.localCur,c=>{ cur.cf=c; renderCash(); });
$("cfAmt").addEventListener("input",()=>{ const i=$("cfAmt"), g=group(i.value); if(g!==i.value) i.value=g; });
$("cfSave").onclick=async()=>{ showErr("cfErr"); const a=num("cfAmt");
  if(!(a>0)) return showErr("cfErr",TX("כמה מגיע לך?"),$("cfAmt"));
  const c=cur.cf||S.localCur, note=$("cfNote").value.trim();
  const ok=await cashSave({sub:"refund",amount:a,cur:c,note,desc:TX("מגיע החזר")});
  if(ok){ $("cfAmt").value=""; $("cfNote").value=""; cashForm=null; renderCash(); buzz(10); toast(TX("📥 נרשם: מגיע לך ")+fmt(a,c)+(note?" · "+note:"")); } };
$("cdSave").onclick=async()=>{ showErr("cdErr");
  if(cdKind!=="money"){ const note=$("cdNote").value.trim(), what=$("cdWhat").value.trim();
    if(cdKind==="other"&&!what) return showErr("cdErr",TX("מה השארת?"),$("cdWhat"));
    const kind=cdKind, ok=await cashSave({sub:"deposit",item:kind,amount:0,note,...(kind==="other"?{what}:{}),desc:TX("פיקדון")});
    if(ok){ $("cdNote").value=""; $("cdWhat").value=""; cashForm=null; cdKind="money"; renderCash(); buzz(10); toast((kind==="passport"?TX("🛂 הדרכון נרשם"):"📄 "+what+TX(" נרשם"))+(note?TX(" · אצל ")+note:"")+TX(" · נזכיר לפני שעוזבים")); }
    return; }
  const a=num("cdAmt");
  if(!(a>0)) return showErr("cdErr",TX("כמה השארת בפיקדון?"),$("cdAmt"));
  const c=cur.cd||S.localCur, note=$("cdNote").value.trim();
  const ok=await cashSave({sub:"deposit",amount:a,cur:c,pm:cdPm,note,desc:TX("פיקדון")});
  if(ok){ $("cdAmt").value=""; $("cdNote").value=""; cashForm=null; renderCash(); buzz(10); toast(TX("🔒 נרשם פיקדון של ")+fmt(a,c)+(note?" · "+note:"")+(cdPm==="card"?TX(" · ירד מהכרטיס, נשאר בשווי שלך"):TX(" · יצא מהארנק, נשאר בשווי שלך"))); } };
$("cashMore").onclick=()=>{ const b=$("cashMoreBox"); b.hidden=!b.hidden; $("cashMore").setAttribute("aria-expanded",String(!b.hidden)); buzz(5); };
$("cashWBtn").onclick=()=>openCash("w","cwAmt");
$("cashABtn").onclick=()=>openCash("a","caAmt");
$("cashXBtn").onclick=()=>{ openCash("x","cxAmt"); cxFill(); };
$("cashRBtn").onclick=()=>openCash("r");
$("cwCur").onclick=()=>openCurPicker(TX("באיזה מטבע משכת?"),cur.cw||S.localCur,c=>{ cur.cw=c; renderCash(); });
/* live: what the card adds on top */
function cwCardHint(){ const a=num("cwAmt"), el=$("cwCard"); if(!el) return; const c=cur.cw||S.localCur;
  const fee=num("cwFee")>0?num("cwFee"):0, fc=cur.cwFee||S.localCur, x={sub:"withdraw",amount:a,cur:c,fee,feeCur:fc}, k=cardFee(x);
  el.textContent= !(a>0) ? (feeOn()?TX("💳 הכרטיס לוקח ")+feePct()+TX(" על כל משיכה במט״ח, גם על עמלת הכספומט. נרשם לבד כהוצאה"):"")
    : c==="ILS" ? (feeOn()?TX("💳 משיכה בשקלים: בלי עמלת ")+feePct():"")
    : !feeOn() ? "" : TX("💳 עמלת כרטיס ")+feePct()+(fee>0&&fc===c?TX(" (על המשיכה + עמלת הכספומט)"):"")+": "+fmt(k,c)+TX(" · יורד מהבנק בסך הכול ")+fmt(a+(fc===c?fee:0)+k,c)+(fee>0&&fc!==c?" + "+fmt(fee,fc):""); }
for(const id of ["cwAmt","cwFee"]) $(id).addEventListener("input",cwCardHint);
$("cwFeeCur").onclick=()=>openCurPicker(TX("באיזה מטבע העמלה?"),cur.cwFee||S.localCur,c=>{ cur.cwFee=c; renderCash(); });
$("caCur").onclick=()=>openCurPicker(TX("איזה מטבע?"),cur.ca||S.localCur,c=>{ cur.ca=c; renderCash(); });
$("cxFrom").onclick=()=>openCurPicker(TX("נתתי…"),cur.cxF||S.localCur,c=>{ cur.cxF=c; renderCash(); cxFill(); cxLossShow(); });
$("cxTo").onclick=()=>openCurPicker(TX("קיבלתי…"),cur.cxT||"USD",c=>{ cur.cxT=c; renderCash(); cxFill(); cxLossShow(); });
/* how much the exchange cost compared with the market rate, in the received currency */
function cxAsk(shortBy,f){
  const box=$("cxShort"); box.hidden=false; box.textContent="";
  const p=document.createElement("b"); p.textContent=TX("יש בארנק פחות ")+CUR[f].name+TX(" ממה שנתת (חסרים ")+fmt(shortBy,f)+")."; box.appendChild(p);
  const q=document.createElement("span"); q.textContent=TX("זה כסף שהבאתם מהבית?"); box.appendChild(q);
  const r=document.createElement("div"); r.className="row2";
  const yes=document.createElement("button"); yes.type="button"; yes.className="btn primary small"; yes.textContent=TX("💼 כן, מזומן מהבית");
  yes.onclick=async()=>{ yes.disabled=true; const ok=await cashSave({sub:"bring",amount:shortBy,cur:f,bank:false,desc:TX("מזומן מהבית")}); if(ok){ window.__cxGo=true; $("cxSave").click(); } else yes.disabled=false; };
  const no=document.createElement("button"); no.type="button"; no.className="btn small"; no.textContent=TX("להמשיך במינוס");
  no.onclick=()=>{ window.__cxGo=true; $("cxSave").click(); };
  r.append(yes,no); box.appendChild(r); buzz([8,30,8]);
}
function cxLossOf(a,f,b,t){ return Math.max(0,conv(a,f,t)-b); }
function cxLossShow(){ const a=num("cxAmt"), b=num("cxGot"); const f=cur.cxF||S.localCur, t=cur.cxT||(S.localCur==="USD"?"ILS":"USD"); const L=$("cxLoss");
  if(!(a>0&&b>0)||f===t){ L.hidden=true; return; }
  const fair=conv(a,f,t), loss=fair-b; L.hidden=false; L.textContent="";
  const pct=Math.abs(loss)/fair*100;
  if(loss>0.004){ L.append(TX("📉 לפי השער היום היית אמור לקבל ")+fmt(fair,t)+". ", Object.assign(document.createElement("b"),{textContent:TX("הפרשי שער: ")+fmt(loss,t)+" ("+pct.toFixed(1)+"%)"}), TX(" · נרשם כהוצאה")+(t!=="ILS"?" (≈ "+fmt(conv(loss,t,"ILS"),"ILS")+")":"")); }
  else L.append(TX("🎉 קיבלת שער טוב מהשער היום. אין הפרשי שער.")); }
function cxFill(){ const a=num("cxAmt"); const f=cur.cxF||S.localCur, t=cur.cxT||(S.localCur==="USD"?"ILS":"USD"); if(a>0&&!$("cxTo").dataset.touched) $("cxGot").value=group(String(Math.round(conv(a,f,t)*100)/100)); }
$("cxAmt").addEventListener("input",()=>{ delete $("cxTo").dataset.touched; cxFill(); cxLossShow(); $("cxShort").hidden=true; });
$("cxGot").addEventListener("input",()=>{ $("cxTo").dataset.touched="1"; cxLossShow(); });
$("cwSave").onclick=async()=>{
  showErr("cwErr"); const amt=num("cwAmt"), fee=num("cwFee")||0;
  if(!(amt>0)) return showErr("cwErr",TX("כמה משכת?"));
  const ok=await cashSave({sub:"withdraw",amount:amt,cur:cur.cw||S.localCur,fee,feeCur:cur.cwFee||S.localCur,desc:TX("משיכה מכספומט")});
  if(ok){ $("cwAmt").value=""; $("cwFee").value=""; cashForm=null; toast(TX("🏧 נרשמה משיכה של ")+fmt(amt,cur.cw||S.localCur)+TX(" · עמלות ")+(fee>0?fmt(fee,cur.cwFee||S.localCur)+" + ":"")+fmt(cardFee({sub:"withdraw",amount:amt,cur:cur.cw||S.localCur,fee,feeCur:cur.cwFee||S.localCur}),cur.cw||S.localCur)+TX(" (1% כרטיס) נרשמו כהוצאה")); }
};
$("caAmt").addEventListener("input",()=>caSuspects());
$("caSave").onclick=async()=>{
  showErr("caErr"); const v=num("caAmt"); const c=cur.ca||S.localCur;
  if(!(v>=0)) return showErr("caErr",TX("צריך להזין סכום"));
  const diff= caMode==="count" ? Math.round((v-(CASHBAL[c]||0))*100)/100 : caMode==="minus" ? -v : v;
  if(!diff&&caMode!=="count"){ cashForm=null; renderCash(); return toast(TX("היתרה כבר מדויקת ✓")); }
  /* a count is kept even when it matches: it is the point the wallet is sure of, and the week starts again from it */
  const ok=await cashSave({sub:"adjust",amount:diff,cur:c,mode:caMode,note:$("caNote").value.trim(),desc:TX("עדכון ארנק")});
  if(ok){ $("caAmt").value=""; $("caNote").value=""; cashForm=null; toast(!diff?TX("🔢 נספר ✓ הארנק מדויק: ")+fmt(v,c):caMode==="count"?TX("🔢 נספר: ")+fmt(v,c)+TX(" · הפער (")+(diff<0?"−":"+")+fmt(Math.abs(diff),c)+TX(") נרשם"):(diff<0?TX("➖ ירד "):TX("➕ נוסף "))+fmt(Math.abs(diff),c)+TX(" בארנק")); }
};
$("cxSave").onclick=async()=>{
  showErr("cxErr"); const a=num("cxAmt"), b=num("cxGot"); const f=cur.cxF||S.localCur, t=cur.cxT||(S.localCur==="USD"?"ILS":"USD");
  if(!(a>0)||!(b>0)) return showErr("cxErr",TX("צריך למלא כמה נתת וכמה קיבלת"));
  if(f===t) return showErr("cxErr",TX("בוחרים שני מטבעות שונים"));
  const have=(cashBalances()[f]||0), shortBy=Math.round((a-Math.max(0,have))*100)/100;
  if(shortBy>0.004&&!window.__cxGo){ cxAsk(shortBy,f); return; }
  window.__cxGo=false; $("cxShort").hidden=true;
  const loss=cxLossOf(a,f,b,t);
  const ok=await cashSave({sub:"exchange",amount:a,cur:f,toAmount:b,toCur:t,desc:TX("החלפת מטבע"),...(loss>0.004?{fee:Math.round(loss*100)/100,feeCur:t,rate:S.fx.live?"live":"saved"}:{})});
  if(ok){ $("cxAmt").value=""; $("cxGot").value=""; delete $("cxTo").dataset.touched; $("cxLoss").hidden=true; cashForm=null;
    if($("addSlot").contains($("cashX"))) closeSheet("addSheet");
    toast(TX("💱 הוחלפו ")+fmt(a,f)+TX(" ב-")+fmt(b,t)+(loss>0.004?TX(" · הפרשי שער ")+fmt(loss,t)+TX(" נרשמו כהוצאה"):"")); }
};
$("cashRSave").onclick=async()=>{
  const bal=cashBalances(); const curs=Object.keys(bal).filter(c=>Math.abs(bal[c])>0.004);
  if(!curs.length){ cashForm=null; renderCash(); return; }
  for(const c of curs) await cashSave({sub:"reset",amount:-bal[c],cur:c,desc:TX("איפוס ארנק")});
  cashForm=null; toast(TX("🔄 הארנק אופס ל-0"));
};
$("dMore").onclick=()=>{ dayLimit+=30; renderDaily(); };

/* ---- repeat an expense for today, and undo for deletes ---- */
async function again(it,personal){
  const id=uid(personal?"m":"e"); const base={...it}; delete base.id;
  Object.assign(base,{date:todayStr(),createdAt:Date.now(),tz:hereTz(),loc:defLoc(),trip:curTrip});
  if(!personal) base.rIls=rateNow(base.cur||"ILS"); else delete base.rIls;
  let ok;
  unfold(base.date); if(personal){ const c=await loadAcct(); if(!c) return; const doc=await encFor(c,base); ok=await run(()=>EXP().doc(id).set(doc)); }
  else { base.by=me||null; delete base.source; ok=await run(()=>EXP().doc(id).set(base)); if(ok) notifyOthers("🧾 "+nm(me||it.payer)+" "+(fem(me||it.payer)?TX("הוסיפה"):TX("הוסיף"))+": "+(base.desc||TX("הוצאה"))+" "+fmt(+base.amount,base.cur)); }
  if(ok) toast(TX("🔁 נוסף שוב להיום: ")+(it.desc||TX("הוצאה")),"ביטול",()=>run(()=>personal?EXP().doc(id).update({deleted:true,deletedAt:Date.now(),deletedBy:me||null}):EXP().doc(id).delete()));
}
/* deleting moves an expense to the recycle bin for 30 days */
const BIN_DAYS=30;
/* What an entry did to my wallet, by currency. A count (or a reset) records what was really in the wallet then, as a
   difference; so changing something from before it would move the balance again. Asked, the count is kept by moving
   its difference the other way, and the balance stays what was counted. */
function walletEff(it,personal){ const o={}; if(!it||it.deleted||!me) return o; const since=cashSince(); if((it.createdAt||0)<since) return o;
  if(it.type==="cash"){ for(const m of cashMoves()) if(m.it.id===it.id) o[m.cur]=(o[m.cur]||0)+m.v; return o; }
  if(it.pm!=="cash") return o;
  if(personal){ if(!it._fee) o[it.cur]=-(+it.amount||0); return o; }
  if(it.kind==="transfer"){ if(it.payer===me) o[it.cur]=-(+it.amount||0); else if(it.to===me) o[it.cur]=+it.amount||0; return o; }
  const f=paidShare(it,me); if(f) o[it.cur]=-(+it.amount||0)*f; return o; }
function isCount(x){ return x.sub==="reset"||(x.sub==="adjust"&&(!x.mode||x.mode==="count")); }
async function keepCount(before,after,personal){
  if(!me||!(acct&&acctFor===me)||!before) return; const a=walletEff(before,personal), b=walletEff(after,personal), t=before.createdAt||0;
  for(const c of new Set([...Object.keys(a),...Object.keys(b)])){ const d=Math.round(((b[c]||0)-(a[c]||0))*100)/100; if(Math.abs(d)<0.01) continue;
    const cnt=CASH.filter(x=>isCount(x)&&x.cur===c&&(x.createdAt||0)>t&&x.id!==before.id).sort((x,y)=>(y.createdAt||0)-(x.createdAt||0))[0]; if(!cnt) continue;
    if(await askKeepCount(cnt,d,c)) await holdCount(cnt,d,c); } }
async function holdCount(cnt,d,c){
  const k=await loadAcct(); if(!k) return; const {id,...r}=cnt; const fixed={...r,amount:Math.round(((+r.amount||0)-d)*100)/100};
  const ok=await run(async()=>EXP().doc(id).set(await encFor(k,fixed)));
  if(ok){ Object.assign(cnt,fixed); toast(TX("🔢 הספירה נשמרה: בארנק נשאר ")+fmt(cashBalances()[c]||0,c)); setTimeout(()=>refreshPersonal(),300); } }
/* expenses from the widget are saved later than they were noted: a wallet count made in between already saw that money leave.
   One question for each count, for all of them together */
async function padCount(list){
  if(!me||!(await loadAcct().catch(()=>null))) return; if(!pLoaded) await refreshPersonal();
  const here=()=>list.every(x=>S.items.some(y=>y.id===x.id)), sums=new Map(); if(!here()) return;   /* undone meanwhile */
  for(const it of list) for(const [c,v] of Object.entries(walletEff(it,false))){
    const cnt=CASH.filter(x=>isCount(x)&&x.cur===c&&(x.createdAt||0)>(it.createdAt||0)).sort((x,y)=>(y.createdAt||0)-(x.createdAt||0))[0]; if(!cnt||!v) continue;
    const o=sums.get(cnt.id)||{cnt,c,d:0}; o.d+=v; sums.set(cnt.id,o); }
  for(const {cnt,c,d} of sums.values()) if(await askKeepCount(cnt,Math.round(d*100)/100,c)&&here()) await holdCount(cnt,Math.round(d*100)/100,c); }
function askKeepCount(cnt,d,c){ return new Promise(res=>{
  const o=document.createElement("div"); o.className="hist-bg"; o.setAttribute("role","dialog"); o.setAttribute("aria-label",TX("ספירת הארנק"));
  const box=document.createElement("div"); box.className="hist keepcnt"; o.appendChild(box); let done=false; const end=v=>{ if(done) return; done=true; o.remove(); res(v); };
  o.addEventListener("click",e=>{ if(e.target===o) end(false); });
  const h=document.createElement("div"); h.className="hist-h"; const t=document.createElement("b"); t.textContent=TX("🔢 זה היה לפני שספרת את הארנק"); h.appendChild(t); box.appendChild(h);
  const p=document.createElement("p"); p.className="here-now"; p.textContent=(cnt.date===todayStr()?TX("היום"):TX("ב")+dayLabel(cnt.date))+TX(" ספרת את הארנק. השינוי הזה ")+(d<0?TX("מוריד "):TX("מוסיף "))+fmt(Math.abs(d),c)+TX(" ממה שהיה לפני הספירה. מה שספרת אז היה נכון?"); box.appendChild(p);
  const row=document.createElement("div"); row.className="actions";
  const y=document.createElement("button"); y.type="button"; y.className="btn primary small"; y.id="kcYes"; y.textContent=TX("כן, היתרה נשארת כמו שספרתי"); y.onclick=()=>end(true);
  const nb=document.createElement("button"); nb.type="button"; nb.className="btn small"; nb.id="kcNo"; nb.textContent=TX("לא, לעדכן את היתרה"); nb.onclick=()=>end(false);
  row.append(y,nb); box.appendChild(row); document.body.appendChild(o); setTimeout(()=>y.focus(),50); }); }
async function delItem(it,personal){
  const r0=document.querySelector('.row[data-id="'+CSS.escape(it.id)+'"]'); const row=r0&&r0.closest(".swipe")||r0;
  if(row&&!calm()){ buzz(12);
    if(M){ const h=row.offsetHeight, inner=row.querySelector(".row")||row, slid=/translateX\(-1/.test(getComputedStyle(inner).transform)||inner.getAnimations().some(a=>a.playState!=="finished");
      if(!slid) await M.animate(row,[{opacity:1,transform:"none"},{opacity:0,transform:"translateX(-24px) scale(.97)"}],{spring:"snappy",keep:true});
      row.style.overflow="hidden"; await M.animate(row,[{height:h+"px",opacity:0},{height:"0px",opacity:0,marginTop:"-7px"}],{spring:"smooth",keep:true}); }
    else { row.classList.add("leave"); await new Promise(r=>setTimeout(r,240)); } }
  SEEN.delete(it.id);
  const full= personal ? (P.find(x=>x.id===it.id)||CASH.find(x=>x.id===it.id)) : S.items.find(x=>x.id===it.id);
  const ok=await run(()=>EXP().doc(it.id).update({deleted:true,deletedAt:Date.now(),deletedBy:me||null}));
  if(ok&&full&&!(full.type==="cash"&&isCount(full))) setTimeout(()=>keepCount(full,null,personal),1200);
  if(ok) toast(TX("🗑 הועבר לסל המחזור: ")+(it.kind==="transfer"?TX("העברה"):(it.desc||TX("הוצאה"))),"ביטול",()=>restoreItem(it.id));
}
async function restoreItem(id){ const k=await run(()=>EXP().doc(id).update({deleted:false,deletedAt:null,deletedBy:null})); if(k) toast(TX("שוחזר ✓")); }
async function purgeItem(id){ await run(()=>EXP().doc(id).delete()); }
async function renderBin(){
  const L=$("binList"); if(!L) return; L.innerHTML="";
  const rows=[...BIN.map(it=>({...it,_mine:false}))];
  const c=await loadAcct().catch(()=>null);
  if(c){ for(const r of BINRAW){ if(r.tag!==c.tag) continue; try{ const pb=await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(r.iv)},c.key,unb64(r.data)); rows.push({...JSON.parse(dec.decode(pb)),id:r.id,deletedAt:r.deletedAt,deletedBy:r.deletedBy,_mine:true}); }catch(e){} } }
  rows.sort((x,y)=>(y.deletedAt||0)-(x.deletedAt||0));
  $("binCount").textContent=rows.length?"("+rows.length+")":"";
  if(!rows.length){ L.innerHTML=TX('<div class="hint">הסל ריק.</div>'); return; }
  for(const it of rows){
    const r=document.createElement("div"); r.className="prow binrow";
    const t=document.createElement("div"); t.className="bininfo";
    const left=Math.max(0,BIN_DAYS-Math.floor((Date.now()-(it.deletedAt||0))/864e5));
    t.innerHTML='<b></b><small class="hint"></small>';
    t.querySelector("b").textContent=(it._mine?"🔐 ":"")+(it.kind==="transfer"?"💸 "+nm(it.payer)+" ← "+nm(it.to):(it.desc||TX("הוצאה")))+" · "+fmt(+it.amount,it.cur);
    t.querySelector("small").textContent=(it.deletedBy?TX("נמחק ע״י ")+nm(it.deletedBy)+" · ":"")+TX("יימחק לגמרי בעוד ")+left+TX(" ימים");
    const rs=document.createElement("button"); rs.type="button"; rs.className="btn small"; rs.textContent=TX("↩️ שחזור"); rs.onclick=()=>restoreItem(it.id);
    const del=document.createElement("button"); del.type="button"; del.className="btn small danger"; del.textContent=TX("מחיקה סופית");
    del.onclick=()=>{ if(del.dataset.sure){ purgeItem(it.id); } else { del.dataset.sure="1"; del.textContent=TX("בטוח?"); setTimeout(()=>{ if(del.isConnected){ delete del.dataset.sure; del.textContent=TX("מחיקה סופית"); } },3000); } };
    r.append(t,rs,del); L.appendChild(r);
  }
}

/* ---- name suggestions from earlier expenses ---- */
function suggest(inputId,boxId,pool,apply){
  const box=$(boxId); const q=norm($(inputId).value); box.innerHTML="";
  if(!q){ box.hidden=true; return; }
  const seen=new Set(), out=[];
  for(const it of [...pool].sort((x,y)=>(y.createdAt||0)-(x.createdAt||0))){
    const d=(it.desc||"").trim(); const k=norm(d); if(!d||seen.has(k)||k===q||!k.includes(q)) continue; seen.add(k); out.push(it); if(out.length>=4) break;
  }
  box.hidden=!out.length;
  for(const it of out){ const b=document.createElement("button"); b.type="button"; b.className="chip"; b.textContent=it.desc+" · "+fmt(+it.amount,it.cur);
    b.onclick=()=>{ apply(it); box.hidden=true; }; box.appendChild(b); }
}
$("fDesc").addEventListener("input",()=>{ if(form.catSet) return; const g=guessCat($("fDesc").value,S.items); if(g!==form.cat){ form.cat=g; renderForm(); } });
$("pDesc").addEventListener("input",()=>{ if(pform.catSet) return; const g=guessCat($("pDesc").value,[...P,...S.items]); if(g!==pform.cat){ pform.cat=g; renderPForm(); } });
$("fDesc").addEventListener("input",()=>suggest("fDesc","fSuggest",S.items.filter(x=>x.kind!=="transfer"),it=>{
  $("fDesc").value=it.desc; form.cat=it.cat||"other"; form.catSet=true; $("fCatLabel").value=it.catLabel||"";
  if(!$("fAmt").value){ $("fAmt").value=group(String(it.amount)); cur.fCur=it.cur||cur.fCur; }
  renderForm(); }));
$("pDesc").addEventListener("input",()=>suggest("pDesc","pSuggest",P,it=>{
  $("pDesc").value=it.desc; pform.cat=it.cat||"other"; pform.catSet=true; $("pCatLabel").value=it.catLabel||"";
  if(!$("pAmt").value){ $("pAmt").value=group(String(it.amount)); cur.pCur=it.cur||cur.pCur; }
  renderPersonal(); }));

/* ---- notifications: in the app, and to the phone through the free ntfy app ---- */
function notifyOthers(text){
  if(!me) return;
  for(const p of active()){ if(p.id===me||!p.ntfy) continue;
    try{ fetch("https://ntfy.sh/"+encodeURIComponent(p.ntfy)+"?tags=moneybag&click="+encodeURIComponent(personalUrl(p.id,true)),{method:"POST",body:/^💸/.test(text)?TX("💸 נרשמה העברה חדשה"):TX("🧾 נוספה הוצאה חדשה"),keepalive:true}).catch(()=>{}); }catch(e){} }
}
function sinceLastVisit(){
  if(!me) return;
  const key="trip-seen-"+me; const last=+load(key)||0; store(key,String(Date.now()));
  if(!last) return;
  const fresh=S.items.filter(it=>it.by&&it.by!==me&&(it.createdAt||0)>last);
  FRESH=new Set(fresh.map(it=>it.id));
  if(fresh.length){ const by=[...new Set(fresh.map(it=>it.by))].map(nm).join(TX(" ו"));
    toast("🔔 "+by+" "+(fresh.length===1?TX("הוסיף/ה הוצאה אחת"):TX("הוסיפו ")+fresh.length+TX(" הוצאות"))+TX(" מאז הפעם הקודמת (מסומנות ברשימה)")); renderAll(); }
}
function renderNotif(){
  /* phone notifications are shown only to someone who already turned them on, so they can turn them off */
  if(!me||!person(me)?.ntfy){ $("notifSec").hidden=true; return; } $("notifSec").hidden=false;
  const t=person(me)?.ntfy; $("ntfyOff").hidden=!!t; $("ntfyOn").hidden=!t;
  if(t) $("ntfyTopic").textContent=t;
}
$("ntfyEnable").onclick=async()=>{
  const topic="trip-"+Array.from(crypto.getRandomValues(new Uint8Array(9)),x=>x.toString(16).padStart(2,"0")).join("");
  const ok=await run(()=>db.runTransaction(async tx=>{ const s=await tx.get(metaRef()); const people=((s.data()?.people)||[]).map(p=>p.id===me?{...p,ntfy:topic}:p); tx.update(metaRef(),{people}); }));
  if(ok){ const p=person(me); if(p) p.ntfy=topic; renderNotif(); }
};
$("ntfyCopy").onclick=()=>{ const t=$("ntfyTopic").textContent; try{ navigator.clipboard.writeText(t).then(()=>{ $("ntfyCopy").textContent=TX("הועתק ✓"); setTimeout(()=>$("ntfyCopy").textContent=TX("העתקה"),1500); }); }catch(e){} };
$("ntfyTest").onclick=()=>{ const t=person(me)?.ntfy; if(!t) return;
  fetch("https://ntfy.sh/"+encodeURIComponent(t)+"",{method:"POST",body:TX("🔔 בדיקה: ההתראות עובדות!")}).then(r=>toast(r.ok?TX("נשלחה התראת בדיקה ✓"):TX("השליחה נכשלה"))).catch(()=>toast(TX("השליחה נכשלה. בדקו קליטה."))); };
$("ntfyOffBtn").onclick=async()=>{
  const ok=await run(()=>db.runTransaction(async tx=>{ const s=await tx.get(metaRef()); const people=((s.data()?.people)||[]).map(p=>{ if(p.id!==me) return p; const q={...p}; delete q.ntfy; return q; }); tx.update(metaRef(),{people}); }));
  if(ok){ const p=person(me); if(p) delete p.ntfy; renderNotif(); }
};

/* ---- export a backup for Excel ---- */
$("exportBtn").onclick=async()=>{
  const esc=v=>{ let s=String(v==null?"":v); if(typeof v!=="number"&&/^[=+\-@\t\r]/.test(s)) s="'"+s; return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s; };
  const head=[TX("סוג"),TX("תאריך"),TX("שעה"),TX("שם"),TX("קטגוריה"),TX("סכום"),TX("מטבע"),TX("בשקלים"),TX("מי שילם"),TX("בין מי"),TX("איך שולם"),TX("החלק שלי"),TX("החלק שלי בשקלים"),TX("עיר"),TX("מדינה")];
  const rows=[head];
  const PMW={cash:TX("מזומן"),card:TX("כרטיס"),bank:TX("בנק"),fee:TX("עמלה")}, pmOf=it=>it.via==="bit"?TX("ביט"):(PMW[it.pm]||""), r2=v=>Math.round(v*100)/100;
  const line=(type,it,payer,among,part)=>rows.push([type,it.date,timeOf(it),it.kind==="transfer"?TX("העברה ל")+nm(it.to):(it.desc||""),it.kind==="transfer"?"":catName(catKey(it)),it.amount,it.cur,r2(conv(+it.amount||0,it.cur,"ILS")),payer,among,pmOf(it),part==null?"":r2(part),part==null?"":r2(conv(part,it.cur,"ILS")),it.kind==="transfer"?"":(it.town||townOf(it)||""),locName(locOf(it))]);
  for(const it of [...S.items].sort((x,y)=>(x.date||"").localeCompare(y.date||""))) line(it.kind==="transfer"?TX("העברה"):TX("משותף"),it,payName(it),it.kind==="transfer"?"":splitText(it),it.kind==="transfer"||!me?null:(+it.amount||0)*(sharesOf(it)[me]||0));
  if(me&&acct&&acctFor===me) for(const it of [...P].sort((x,y)=>(x.date||"").localeCompare(y.date||""))) line(TX("אישי של ")+nm(me),it,nm(me),"",+it.amount||0);
  if(me&&acct&&acctFor===me){
    const lab={withdraw:TX("משיכה מכספומט"),adjust:TX("עדכון ידני"),reset:TX("איפוס ארנק"),exchange:TX("החלפת מטבע"),bring:TX("מזומן מהבית"),gift:TX("התקבל במזומן")};
    for(const x of [...CASH].sort((a,b)=>(a.createdAt||0)-(b.createdAt||0))){
      rows.push([TX("ארנק של ")+nm(me),x.date||"",timeOf(x),(x.sub==="adjust"&&x.mode==="count"?TX("ספירת ארנק"):(lab[x.sub]||TX("ארנק")))+(x.note?" · "+x.note:""),"",x.amount,x.cur,Math.round(conv(+x.amount||0,x.cur,"ILS")*100)/100,"","","","","","",locName(locOf(x))]);
      if(x.sub==="exchange") rows.push([TX("ארנק של ")+nm(me),x.date||"",timeOf(x),TX("התקבל בהחלפה"),"",x.toAmount,x.toCur,Math.round(conv(+x.toAmount||0,x.toCur,"ILS")*100)/100,"","","","","","",locName(locOf(x))]); }
    if(BUDGET) rows.push([TX("תקציב"),new Date(BUDGET.createdAt||Date.now()).toISOString().slice(0,10),"",TX("תקציב התחלתי")+(BUDGET.adj?TX(" (עדכון לפי הבנק: ")+fmt(BUDGET.adjTo||0,BUDGET.cur)+")":""),"",BUDGET.amount,BUDGET.cur,Math.round(conv(+BUDGET.amount,BUDGET.cur,"ILS")*100)/100,"","","","","","",""]);
    for(const x of INCOME) rows.push([TX("תקציב"),x.date||"","",TX("כסף שנכנס · ")+(x.note||""),"",x.amount,x.cur,Math.round(conv(+x.amount,x.cur,"ILS")*100)/100,"","","","","","",""]);
  }
  const csv="\ufeff"+rows.map(r=>r.map(esc).join(",")).join("\r\n");
  const name=(S.trip||"trip").replace(/[^\w\u0590-\u05FF]+/g,"-").replace(/^-|-$/g,"")+"-"+todayStr()+".csv";
  const file=new File([csv],name,{type:"text/csv"});
  const done=()=>{ store("trip-backup",String(Date.now())); renderBackup(); toast(TX("💾 הגיבוי מוכן. שמרו אותו בקבצים או שלחו לעצמכם")); };
  try{ if(navigator.canShare&&navigator.canShare({files:[file]})){ await navigator.share({files:[file],title:name}); done(); return; } }catch(e){ if(e&&e.name==="AbortError") return; }
  setTimeout(done,300);
  const url=URL.createObjectURL(file); const l=document.createElement("a"); l.href=url; l.download=name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(()=>URL.revokeObjectURL(url),4000);
};

/* ---- settings sheet ---- */
let delAsk=null;
function usesPerson(id){ return S.items.some(it=>it.payer===id||(it.paidBy&&id in it.paidBy)||it.to===id||(it.among||[]).includes(id)||(it.pcts&&id in it.pcts)); }
function renderTrips(){
  const L=$("tripList"); L.innerHTML=""; const act=activeTrip();
  for(const t of [...tripsList()].reverse()){
    const n=ALL.filter(x=>!x.deleted&&x.kind!=="private"&&x.kind!=="transfer"&&tripOf(x)===t.id).length;
    const r=document.createElement("div"); r.className="triprow"+(t.id===curTrip?" on":"");
    const info=document.createElement("div"); info.className="bininfo";
    const b=document.createElement("b"); b.textContent=(CTRY[t.localCur]||"🧳").split(" ")[0]+" "+(t.name||TX("טיול"));
    const s=document.createElement("small"); s.className="hint"; s.textContent=(t.startDate?TX("מ-")+t.startDate.split("-").reverse().join(".")+" · ":"")+nExp(n)+(t.id===act?TX(" · הטיול הנוכחי"):TX(" · בארכיון"));
    info.append(b,s); r.appendChild(info);
    if(t.id===curTrip){ const on=document.createElement("span"); on.className="chip dark"; on.textContent=TX("פתוח"); r.appendChild(on); }
    else { const o=document.createElement("button"); o.type="button"; o.className="btn small"; o.textContent=TX("פתיחה"); o.onclick=()=>{ closeSheet("setSheet"); switchTrip(t.id); }; r.appendChild(o); }
    L.appendChild(r);
  }
  setCurBtn("ntCur",cur.nt||S.localCur);
}
$("ntOpen").onclick=()=>{ $("ntForm").hidden=!$("ntForm").hidden; if(!$("ntForm").hidden) $("ntName").focus(); };
$("ntCur").onclick=()=>openCurPicker(TX("באיזה מטבע מתחילים?"),cur.nt||S.localCur,c=>{ cur.nt=c; renderTrips(); });
$("ntSave").onclick=async()=>{
  showErr("ntErr"); const name=$("ntName").value.trim(); const start=$("ntStart").value; const lc=cur.nt||S.localCur;
  if(!name) return showErr("ntErr",TX("איך קוראים לטיול?"));
  const id="t"+Date.now().toString(36);
  const ok=await updateTrips(list=>{ list.push({id,name,localCur:lc,startDate:start||""}); return {active:id}; });
  if(ok){ $("ntName").value=""; $("ntStart").value=""; $("ntForm").hidden=true; META={...META,trips:[...tripsList(),{id,name,localCur:lc,startDate:start||""}],active:id}; closeSheet("setSheet"); switchTrip(id); confetti(); }
};
$("tripBack").onclick=()=>switchTrip(activeTrip());
function renderSettings(){
  renderTrips();
  /* the card fee on foreign charges, for this space */
  { const now=feeR(); seg($("feeSeg"),[[0,TX("בלי")],[0.005,"0.5%"],[0.01,"1%"],[0.015,"1.5%"],[0.02,"2%"],[0.025,"2.5%"],[0.03,"3%"]].map(([v,t])=>[String(v),t]),v=>Math.abs(+v-now)<1e-9,async v=>{ if(!canWrite) return; const ok=await run(()=>metaRef().update({cardFee:+v})); if(ok){ if(META) META.cardFee=+v; renderAll(); toast(+v?TX("💳 עמלת כרטיס: ")+feePct():TX("💳 בלי עמלת כרטיס")); } }); }
  renderNotif(); renderBin();
  applyTheme(themePref());
  if(document.activeElement!==$("sTrip")) $("sTrip").value=S.trip||"";
  if(document.activeElement!==$("sStart")) $("sStart").value=tripStart()||"";
  const L=$("people"); L.innerHTML="";
  const bal=compute().bal;
  for(const p of active()){
    const row=document.createElement("div"); row.className="prow";
    const n=document.createElement("input"); n.value=p.name; n.maxLength=20; n.setAttribute("aria-label",TX("שם של ")+p.name);
    n.onchange=()=>{ const v=n.value.trim(); if(!v){ n.value=p.name; return; } renamePerson(p.id,v); };
    const share=document.createElement("button"); share.type="button"; share.className="btn small"; share.textContent=TX("🔗 קישור");
    share.onclick=()=>shareUrl(share,personalUrl(p.id),TX("הקישור של ")+p.name);
    const del=document.createElement("button"); del.type="button"; del.className="btn small danger"; del.textContent="🗑"; del.setAttribute("aria-label",TX("מחיקת ")+p.name);
    del.onclick=()=>{ delAsk= delAsk===p.id?null:p.id; renderSettings(); };
    row.append(n,share,del);
    if(delAsk===p.id){
      const cf=document.createElement("div"); cf.className="confirm";
      const b=bal[p.id]||0; const open=Math.abs(b)>=conv(0.5,"ILS",showCur);
      const msg=document.createElement("span");
      msg.textContent= open ? TX("ל")+p.name+TX(" יש יתרה פתוחה של ")+fmt(Math.abs(b),showCur)+TX(". אחרי המחיקה ההוצאות הקודמות יישארו בחשבון. למחוק בכל זאת?") :
        usesPerson(p.id) ? TX("למחוק את ")+p.name+TX("? ההוצאות הקודמות יישארו ברשימה, אבל לא יהיה אפשר לבחור אותו/ה בהוצאות חדשות.") : TX("למחוק את ")+p.name+"?";
      const yes=document.createElement("button"); yes.type="button"; yes.className="btn small danger"; yes.textContent=TX("כן, למחוק"); yes.onclick=()=>removePerson(p.id);
      const no=document.createElement("button"); no.type="button"; no.className="btn small"; no.textContent="ביטול"; no.onclick=()=>{ delAsk=null; renderSettings(); };
      cf.append(msg,yes,no); row.appendChild(cf);
    }
    L.appendChild(row);
  }
  $("acctSec").hidden=!me;
  if(me){ const p=person(me); const inNow=!!(acct&&acctFor===me);
    $("acctText").textContent= !p?.vk ? TX("עוד לא נוצר חשבון אישי. נכנסים אליו דרך הכפתור \"האישי שלי\".") : inNow ? (fem(me)?TX("את מחוברת"):TX("אתה מחובר"))+TX(" לחשבון האישי של ")+nm(me)+TX(" במכשיר הזה.") : TX("החשבון קיים, אבל במכשיר הזה עוד לא נכנסת אליו.");
    $("acctChange").hidden=!inNow; $("acctLogout").hidden=!inNow; }
}
async function renamePerson(id,name){
  await run(()=>db.runTransaction(async tx=>{ const s=await tx.get(metaRef()); const people=((s.data()?.people)||[]).map(p=>p.id===id?{...p,name}:p); tx.update(metaRef(),{people}); }));
}
async function removePerson(id){
  const keep=usesPerson(id);
  const ok=await run(()=>db.runTransaction(async tx=>{ const s=await tx.get(metaRef()); let people=(s.data()?.people)||[];
    people= keep ? people.map(p=>p.id===id?{...p,archived:true}:p) : people.filter(p=>p.id!==id);
    tx.update(metaRef(),{people}); }));
  if(ok){ delAsk=null; if(me===id){ $("switchBtn").click(); } }
}
function shareUrl(btn,url,title){
  const old=btn.textContent; const ok=()=>{ btn.textContent=TX("הועתק ✓"); setTimeout(()=>btn.textContent=old,1500); };
  if(navigator.share){ navigator.share({title:title||S.trip,url}).catch(()=>{}); return; }
  try{ navigator.clipboard.writeText(url).then(ok,()=>{ prompt(TX("העתיקו את הקישור:"),url); }); }catch(e){}
}
$("settingsBtn").onclick=()=>{ renderBackup(); delAsk=null; $("pwChange").hidden=true; renderSettings(); openSheet("setSheet"); };
$("setClose").onclick=()=>closeSheet("setSheet");

/* ---- account chip at the top: who is signed in on this phone ---- */
const U_RE=/^[A-Za-z0-9][A-Za-z0-9._]{2,19}$/;
function uCheck(u,except){ if(!u) return ""; if(!U_RE.test(u)) return TX("שם משתמש: 3–20 תווים, אותיות באנגלית, מספרים, נקודה או קו תחתון."); if(S.people.some(p=>p.id!==except&&!p.archived&&(p.u||"").toLowerCase()===u.toLowerCase())) return TX("שם המשתמש ")+u+TX(" כבר תפוס."); return ""; }
async function setHandle(id,u){
  return run(()=>db.runTransaction(async tx=>{ const s=await tx.get(metaRef()); const people=(s.data()?.people)||[];
    if(u&&people.some(p=>p.id!==id&&!p.archived&&(p.u||"").toLowerCase()===u.toLowerCase())) throw new Error("taken");
    tx.update(metaRef(),{people:people.map(p=>p.id===id?{...p,u}:p)}); }));
}
/* the first two usernames, chosen by Yair */
let handlesSet=false;
function defaultHandles(){
  if(handlesSet||!canWrite) return; handlesSet=true;
  const want={yair:"Yair.28",gali:"Gali.06"};
  const todo=S.people.filter(p=>want[p.id]&&!p.u&&!uCheck(want[p.id],p.id));
  if(!todo.length) return;
  run(()=>db.runTransaction(async tx=>{ const s=await tx.get(metaRef()); const people=(s.data()?.people)||[];
    tx.update(metaRef(),{people:people.map(p=>want[p.id]&&!p.u?{...p,u:want[p.id]}:p)}); }));
}
function ini(n){ n=String(n||"").trim(); const w=n.split(/\s+/); return w.length>1 ? w[0].charAt(0)+w[1].charAt(0) : n.slice(0,2); }
function renderAcct(){
  const c=$("acctBtn"), on=!!me&&!!person(me);
  c.classList.toggle("out",!on);
  $("acctAv").textContent= on ? ini(nm(me)) : "👤";
  $("acctName").textContent= on ? nm(me) : TX("התחברות");
  $("acctDot").hidden= !(on&&acct&&acctFor===me);
  c.setAttribute("aria-label", on ? TX("החשבון של ")+nm(me) : TX("בחירת משתמש"));
}
/* ---- personal trip budget: what is left in the bank ----
   Money leaves the bank on ATM withdrawals (with the fee) and on card payments, personal or shared ones I paid.
   Cash payments are not counted again: that money already left with the withdrawal. Settle-up transfers count both ways. */
/* bank + every note in the wallet, valued at today's rate, in the budget currency */
function worthCalc(r){
  const cur=r?r.cur:"ILS", bal=cashBalances(), cash=[];
  for(const c of Object.keys(bal)) if(Math.abs(bal[c])>0.004) cash.push({c,v:bal[c],w:conv(bal[c],c,cur)});
  cash.sort((a,b)=>b.w-a.w);
  const cashW=cash.reduce((a,x)=>a+x.w,0), bank=r?r.left:0;
  /* deposits are still my money, just not in my hands */
  const depW=depOpen().reduce((a,d)=>a+conv(d.left,d.x.cur,cur),0);
  return {cur,bank,cash,cashW,depW,total:bank+cashW+depW};
}
function budgetCalc(){
  const B=BUDGET; if(!B||!(+B.amount>0)) return null;
  const cur=B.cur||"ILS", st=tripStart(), td=todayStr();
  const onTrip=it=> !it.offTrip && locOf(it)!=="prep" && (!st||(it.date||"")>=st);
  const inc=it=> B.prep!==false || onTrip(it) || it.offTrip;
  const C=(a,c)=>conv(+a||0,c||cur,cur);
  const parts={atm:0,home:0,cardP:0,cardS:0,fx:0,tr:0,gift:0,off:0,dep:0,ref:0}; let usedTrip=0;
  const add=(k,v,it)=>{ parts[k]+=v; if(onTrip(it)) usedTrip+=v; };
  for(const x of CASH) if(x.sub==="withdraw"&&inc(x)) add("atm",C(x.amount,x.cur)+C(x.fee||0,x.feeCur||x.cur)+C(cardFee(x),x.cur),x);
  /* cash bought from the bank counts only if bought after the budget was set: a budget is "what is in the bank now" */
  const since=+B.since||+B.createdAt||0;
  for(const x of CASH) if(x.sub==="bring"&&x.bank&&(x.createdAt||0)>since) add("home",C(x.amount,x.cur),x);
  for(const x of INCOME) add("gift",-C(x.amount,x.cur),x);
  /* a deposit by card leaves the bank until it comes back to the card (what stays with them is an expense of its own) */
  for(const x of CASH){ if(x.sub==="deposit"&&x.pm==="card") parts.dep+=C(x.amount,x.cur); if(x.sub==="depret"&&x.pm==="card"){ const d=depOf(x); if(d&&!d.item) parts.dep-=C(x.amount,d.cur); }
    /* a refund that arrived in the bank (insurance, VAT…) */
    if(x.sub==="refgot"&&x.pm!=="cash"){ const d=refOf(x); if(d) parts.ref-=C(x.amount,d.cur); } }
  for(const it of expandRecur(P)){ if(it._fee||!inc(it)) continue;
    if(it.offTrip){ if(it.pm!=="cash") add("off",C(it.amount,it.cur)+C(payFee(it),it.cur),it); continue; }   /* subscriptions and bills at home, from the bank */
    if(it.pm==="card"||it.pm==="bank"){ add("cardP",C(it.amount,it.cur),it); if(payFee(it)) add("fx",C(payFee(it),it.cur),it); } }
  for(const it of S.items){ if(!inc(it)) continue;
    if(it.kind==="transfer"){ if(it.pm==="cash") continue; if(it.payer===me) add("tr",C(it.amount,it.cur),it); else if(it.to===me) add("tr",-C(it.amount,it.cur),it); }
    else if(it.pm==="card"&&paidShare(it,me)>0){ const f=paidShare(it,me); add("cardS",C(it.amount,it.cur)*f,it); if(payFee(it)) add("fx",C(payFee(it),it.cur)*f,it); } }
  const adj=+B.adj||0;
  const used=parts.atm+parts.home+parts.cardP+parts.cardS+parts.fx+parts.tr+parts.off+parts.dep+parts.ref-adj, gifts=-parts.gift, amount=+B.amount, left=amount+gifts-used;
  let pace=null, perDay=null;
  if(st&&st<=td){ const days=Math.round((new Date(td+"T12:00")-new Date(st+"T12:00"))/864e5)+1; perDay=usedTrip/days; if(perDay>0) pace=Math.floor(left/perDay); }
  return {cur,amount,gifts,used,left,parts,adj,adjAt:B.adjAt||null,pace,perDay,pct:Math.max(0,Math.min(1,used/(amount+gifts))),prep:B.prep!==false};
}
/* how long the money lasts: everything I have (bank left + cash in the wallet, at plain rates)
   divided by what I actually spend a day on the trip (my own + my share of the shared) */
function runwayCalc(r){
  if(!r) return null; const st=tripStart(), td=todayStr(); if(!st||st>td) return null;
  const W=worthCalc(r), days=Math.round((new Date(td+"T12:00")-new Date(st+"T12:00"))/864e5)+1;
  const onTrip=it=> locOf(it)!=="prep" && (it.date||"")>=st && (it.date||"")<=td;
  const spent=spreadAll(PT()).filter(onTrip).reduce((a,it)=>a+spend(it,r.cur),0)+spreadAll(myShareItems()).filter(onTrip).reduce((a,it)=>a+spend(it,r.cur),0);   /* the share is already in the amount */
  const perDay=spent/days; if(!(perDay>0)||!(W.total>0)) return {total:W.total,perDay,days:null,cur:r.cur};
  const left=Math.floor(W.total/perDay), end=new Date(Date.now()+left*864e5);
  return {total:W.total,perDay,days:left,cur:r.cur,until:end.getDate()+"."+(end.getMonth()+1)+(end.getFullYear()!==new Date().getFullYear()?"."+String(end.getFullYear()).slice(2):"")};
}
function runwayText(rw){ if(!rw||rw.days==null) return ""; return TX("⏳ בקצב של ")+fmt(rw.perDay,rw.cur)+TX(" ליום, כל הכסף (")+fmt(rw.total,rw.cur)+TX(", בבנק ובמזומן) מספיק לעוד כ-")+rw.days.toLocaleString("en-US")+TX(" ימים")+runwayLong(rw.days)+TX(" · עד ")+rw.until; }
/* a long stretch also in months and years, so 632 days reads as "about a year and 9 months" */
function runwayLong(d){ if(d<60) return ""; const m=Math.round(d/30.44), y=Math.floor(m/12), r=m%12;
  const ms=r===0?"":r===1?TX("חודש"):r===2?TX("חודשיים"):r+TX(" חודשים"), ys=y===0?"":y===1?TX("שנה"):y===2?TX("שנתיים"):y+TX(" שנים");
  return TX(" (בערך ")+(ys&&ms?ys+(/^\d/.test(ms)?TX(" ו-"):TX(" ו"))+ms:ys||ms)+")"; }
let budEditing=false, budSyncing=false;
function renderBudget(){
  const open=!!(acct&&acctFor===me);
  $("budLock").hidden=open; const r=open?budgetCalc():null;
  $("budEmpty").hidden=!open||!!r||budEditing; $("budMain").hidden=!open||!r||budEditing; $("budForm").hidden=!open||!budEditing;
  $("budEdit").hidden=!open||!r||budEditing;
  $("budSyncF").hidden=!open||!r||!budSyncing||budEditing; $("budSyncBtn").hidden=!open||!r||budSyncing||budEditing; $("budInBtn").hidden=!open||!r||budEditing;
  if(!r) return;
  const arc=$("budArc"), L=2*Math.PI*50; arc.style.strokeDasharray=L; arc.style.strokeDashoffset=L*(1-(1-r.pct));
  const box=$("budgetBox"); box.classList.toggle("warn",r.left>=0&&r.left<r.amount*0.15); box.classList.toggle("over",r.left<0);
  $("budPct").textContent=Math.round((1-r.pct)*100)+"%";
  money($("budLeft"),r.left,r.cur,"budLeft");
  { const W=worthCalc(r), box=$("budWorth"), has=W.cash.length||W.depW>0.004; box.hidden=!has; 
    if(has){ money($("wTotal"),W.total,W.cur,"wTotal");
      const BK=window.DEEP?"#F2894A":"#6C4BFF", COL=window.DEEP?["#7DB5AC","#E8B85A","#E08A9C","#8FAACB","#B695C9"]:["#14B8A6","#F59E0B","#EC4899","#3B82F6","#8B5CF6"], pos=[[TX("🏦 בבנק"),Math.max(0,W.bank),BK],...W.cash.filter(x=>x.w>0).map((x,i)=>["💵 "+CUR[x.c].name,x.w,COL[i%COL.length]]),...(W.depW>0.004?[[TX("🔒 פיקדון"),W.depW,"#94A3B8"]]:[])];
      const sum=pos.reduce((a,x)=>a+x[1],0)||1, bar=$("wBar"); bar.innerHTML="";
      for(const [,v,col] of pos){ const i=document.createElement("i"); i.style.width=(v/sum*100)+"%"; i.style.background=col; bar.appendChild(i); }
      const P=$("wParts"); P.innerHTML="";
      const line=(label,col,val,sub)=>{ const d=document.createElement("div"); const a=document.createElement("span"); const sw=document.createElement("i"); sw.className="sw"; sw.style.background=col; a.append(sw,label);
        const b=document.createElement("b"); b.className="num"; b.textContent=val; if(sub){ const sm=document.createElement("small"); sm.textContent=sub; b.appendChild(sm); } d.append(a,b); P.appendChild(d); };
      line(TX("🏦 בבנק"),BK,fmt(W.bank,W.cur));
      W.cash.forEach((x,i)=>line(TX("💵 מזומן · ")+CUR[x.c].name,x.w>0?COL[i%COL.length]:"var(--bad)",fmt(x.v,x.c), x.c!==W.cur?"≈ "+fmt(x.w,W.cur):""));
      if(W.depW>0.004) line(TX("🔒 פיקדונות שמחכים לך"),"#94A3B8",fmt(W.depW,W.cur),depOpen().map(d=>(d.x.note||TX("פיקדון"))+" "+fmt(d.left,d.x.cur)).join(" · "));
      $("wNote").textContent=TX("המזומן לפי הארנק, בשער של היום")+(S.fx.at?" ("+new Date(S.fx.at).toLocaleTimeString(LOC,{hour:"2-digit",minute:"2-digit"})+")":"")+TX(". השווי משתנה עם השער.");
      /* the same question is answered in "💼 איפה הכסף שלי" with the partners' account included: say why the numbers differ */
      if(me&&active().length>1){ const c=compute(), d=c.debts.filter(x=>x.from===me||x.to===me);
        if(d.length){ const sub=d.map(x=>x.to===me?nm(x.from)+" "+g.owes(x.from)+TX(" לך ")+fmt(x.amt,showCur):g.you(me)+" "+g.owes(me)+TX(" ל")+nm(x.to)+" "+fmt(x.amt,showCur)).join(" · ");
          const n=document.createElement("span"); n.className="worth-note partners"; n.textContent=TX("לא כולל את החשבון עם השותפים (")+sub+TX("). ב״💼 איפה הכסף שלי״ הוא כן בפנים, ולכן שם הסכום אחר."); $("wNote").appendChild(n); } } } }
  $("budOf").textContent=TX("מתוך ")+fmt(r.amount,r.cur)+(r.gifts>0.004?" + "+fmt(r.gifts,r.cur)+TX(" שנכנסו"):"")+TX(" · ירדו ")+fmt(r.used,r.cur);
  const IL=$("budInList"); IL.innerHTML="";
  for(const x of [...INCOME].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0))){
    const d=document.createElement("div"); d.className="bud-row"; const a=document.createElement("span"); const nt=x.note||TX("כסף שנכנס"); a.textContent=(/^\p{Extended_Pictographic}/u.test(nt)?"":"🎁 ")+nt+" · "+dayLabel(x.date);
    const b=document.createElement("b"); b.className="num"; b.textContent="+"+fmt(+x.amount,x.cur);
    const del=document.createElement("button"); del.type="button"; del.className="x"; del.textContent="✕"; del.setAttribute("aria-label",TX("מחיקה"));
    del.onclick=async()=>{ if(!del.dataset.sure){ del.dataset.sure="1"; del.textContent=TX("למחוק?"); setTimeout(()=>{ if(del.isConnected){ delete del.dataset.sure; del.textContent="✕"; } },3000); return; }
      const ok=await run(()=>EXP().doc(x.id).update({deleted:true,deletedAt:Date.now(),deletedBy:me||null})); if(ok){ INCOME=INCOME.filter(y=>y.id!==x.id); renderBudget(); renderSofar(); toast(TX("🗑 הועבר לסל המחזור")); } };
    const right=document.createElement("span"); right.style.display="flex"; right.style.alignItems="center"; right.append(b,del);
    d.append(a,right); IL.appendChild(d); }
  { const f=$("budFold"), open=!!window.__budOpen; $("budRows").hidden=!open; f.setAttribute("aria-expanded",String(open));
    f.textContent=(open?"▴ ":"▾ ")+TX("מה ירד מהתקציב · ")+fmt(r.used,r.cur); f.onclick=()=>{ window.__budOpen=!window.__budOpen; buzz(5); renderBudget(); }; }
  const R=$("budRows"); R.innerHTML="";
  const row=(ic,t,v)=>{ if(Math.abs(v)<0.005) return; const d=document.createElement("div"); d.className="bud-row"; const a=document.createElement("span"); a.textContent=ic+" "+t; const b=document.createElement("b"); b.className="num"; b.textContent=(v>0?"−":v<0?"+":"")+fmt(Math.abs(v),r.cur); d.append(a,b); R.appendChild(d); };
  row("🏧",TX("משיכות מכספומט ועמלות"),r.parts.atm);
  if(r.parts.home>0.004) row("💼",TX("מזומן שנקנה מהבית"),r.parts.home);
  row("💳",TX("כרטיס · אישי"),r.parts.cardP);
  row("🏠",TX("לא מהטיול: מנויים וחשבונות בבית"),r.parts.off);
  row("💳",TX("כרטיס · משותף ששילמת"),r.parts.cardS);
  row("💳",TX("עמלת כרטיס ")+feePct()+TX(" על תשלומים במט״ח"),r.parts.fx);
  if(Math.abs(r.parts.tr)>0.004) row("💸",TX("העברות בהתחשבנות (בנק)"),r.parts.tr);
  if(Math.abs(r.parts.dep)>0.004) row("🔒",TX("פיקדון בכרטיס שעוד לא חזר"),r.parts.dep);
  if(Math.abs(r.parts.ref)>0.004) row("📥",TX("החזרים שנכנסו לבנק"),r.parts.ref);
  if(Math.abs(r.adj)>0.004) row("🏦",TX("עדכון לפי הבנק")+(r.adjAt?" · "+new Date(r.adjAt).toLocaleDateString(LOC,{day:"numeric",month:"numeric"}):""),-r.adj);
  $("budPace").textContent= r.left<0 ? TX("⚠️ עברת את התקציב ב-")+fmt(-r.left,r.cur)
    : runwayText(runwayCalc(r)) ? runwayText(runwayCalc(r)) : (r.prep?TX("כולל ההוצאות לפני הטיול"):TX("מתחיל לספור מיום הטיסה"));
}
function budgetForm(){ budEditing=true; const B=BUDGET; $("budAmt").value=B?group(String(B.amount)):""; cur.bud=B?.cur||"ILS"; setCurBtn("budCur",cur.bud); $("budPrep").checked=B?B.prep!==false:true; showErr("budErr"); renderBudget(); setTimeout(()=>$("budAmt").focus(),60); }
$("budStart").onclick=budgetForm; $("budEdit").onclick=budgetForm;
$("budCancel").onclick=()=>{ budEditing=false; renderBudget(); };
$("budCur").onclick=()=>openCurPicker(TX("באיזה מטבע התקציב?"),cur.bud||"ILS",c=>{ cur.bud=c; setCurBtn("budCur",c); });
$("budOpen").onclick=()=>{ closeSheet("acctSheet"); goView("personal"); };
async function saveBudget(data){
  const c=await loadAcct(); if(!c) return false;
  const id=BUDGET?.id||uid("b"); const ok=await run(async()=>EXP().doc(id).set(await encFor(c,data)));
  if(ok){ BUDGET={...data,id}; renderBudget(); renderSofar(); }
  return ok;
}
let budInTo="bank";
/* one-tap notes: common reasons, then the ones you used before */
function renderBudInChips(){ const box=$("budInChips"); box.innerHTML="";
  const base=[TX("🎁 מתנה מההורים"),TX("🎁 מתנה מסבתא"),"💸 החזר חוב",TX("💼 משכורת"),TX("↩️ החזר כספי")];
  const past=[...new Set(INCOME.map(x=>x.note).filter(Boolean).reverse())].filter(n=>!base.includes(n)).slice(0,4);
  for(const n of [...past,...base]){ const b=document.createElement("button"); b.type="button"; b.textContent=n;
    b.onclick=()=>{ const inp=$("budInNote"); inp.value= n==="💸 החזר חוב" ? "💸 החזר חוב מ" : n; inp.focus(); inp.setSelectionRange(inp.value.length,inp.value.length); buzz(5); }; box.appendChild(b); } }
function renderBudIn(){ renderBudInChips(); seg($("budInTo"),[["bank",TX("🏦 נכנס לחשבון")],["cash",TX("💵 קיבלתי במזומן")]],v=>v===budInTo,v=>{ budInTo=v; renderBudIn(); }); setCurBtn("budInCur",cur.bin||BUDGET?.cur||"ILS"); }
$("budInBtn").onclick=()=>{ const f=$("budInF"); f.hidden=!f.hidden; showErr("budInErr"); renderBudIn(); if(!f.hidden) setTimeout(()=>$("budInAmt").focus(),60); };
$("budInCancel").onclick=()=>{ $("budInF").hidden=true; };
$("budInCur").onclick=()=>openCurPicker(TX("באיזה מטבע?"),cur.bin||BUDGET?.cur||"ILS",c=>{ cur.bin=c; renderBudIn(); });
$("budInSave").onclick=async()=>{
  const v=parseFloat(String($("budInAmt").value).replace(/,/g,"")); if(!(v>0)) return showErr("budInErr",TX("כמה נכנס?"));
  const c=cur.bin||BUDGET?.cur||"ILS", note=$("budInNote").value.trim()||TX("כסף שנכנס");
  let ok;
  if(budInTo==="cash") ok=await cashSave({sub:"gift",amount:v,cur:c,note,desc:note});
  else { const k=await loadAcct(); if(!k) return showErr("budInErr",TX("פותחים קודם את האישי עם הסיסמה"));
    const data={type:"budget-in",amount:v,cur:c,note,date:todayStr(),createdAt:Date.now(),trip:curTrip}; const id=uid("i");
    ok=await run(async()=>EXP().doc(id).set(await encFor(k,data))); if(ok) INCOME=[...INCOME,{...data,id}]; }
  if(!ok) return showErr("budInErr",TX("לא נשמר. נסו שוב."));
  $("budInAmt").value=""; $("budInNote").value=""; $("budInF").hidden=true; renderBudget(); renderSofar(); buzz(10);
  toast("🎁 "+note+": +"+fmt(v,c)+(budInTo==="cash"?TX(" נכנס לארנק"):TX(" נוסף לתקציב")));
};
$("budSyncBtn").onclick=()=>{ budSyncing=true; showErr("budSErr"); const r=budgetCalc(); $("budSAmt").value=r?group(String(Math.round(r.left))):""; $("budSCur").textContent=r?curText(r.cur):""; $("budSClear").hidden=!(r&&Math.abs(r.adj)>0.004); renderBudget(); setTimeout(()=>{ $("budSAmt").focus(); $("budSAmt").select(); },60); };
$("budSCancel").onclick=()=>{ budSyncing=false; renderBudget(); };
$("budSSave").onclick=async()=>{
  const v=parseFloat(String($("budSAmt").value).replace(/,/g,"")); if(!(v>=0)) return showErr("budSErr",TX("צריך לכתוב כמה יש בבנק עכשיו"));
  const r=budgetCalc(); if(!r) return;
  const base=r.left-r.adj;   /* what the app would say without any earlier sync */
  const {id,...rest}=BUDGET; const ok=await saveBudget({...rest,adj:v-base,adjAt:Date.now(),adjTo:v});
  if(!ok) return showErr("budSErr",TX("לא נשמר. נסו שוב."));
  budSyncing=false; renderBudget(); buzz(10); toast(TX("🏦 היתרה עודכנה ל-")+fmt(v,r.cur)+TX(". התקציב ההתחלתי נשאר ")+fmt(r.amount,r.cur));
};
$("budSClear").onclick=async()=>{ const {id,adj,adjAt,adjTo,...rest}=BUDGET; const ok=await saveBudget(rest); if(ok){ budSyncing=false; renderBudget(); toast(TX("העדכון הידני בוטל")); } };
$("budSave").onclick=async()=>{
  const amount=parseFloat(String($("budAmt").value).replace(/,/g,"")); if(!(amount>0)) return showErr("budErr",TX("צריך סכום גדול מאפס"));
  const c=await loadAcct(); if(!c) return showErr("budErr",TX("פותחים קודם את האישי עם הסיסמה"));
  const data={type:"budget",amount,cur:cur.bud||"ILS",prep:$("budPrep").checked,createdAt:Date.now(),since:+BUDGET?.since||+BUDGET?.createdAt||Date.now(),trip:curTrip};
  if(BUDGET&&BUDGET.adj&&(BUDGET.cur||"ILS")===data.cur){ data.adj=BUDGET.adj; data.adjAt=BUDGET.adjAt; data.adjTo=BUDGET.adjTo; }
  const id=BUDGET?.id||uid("b"); const ok=await run(async()=>EXP().doc(id).set(await encFor(c,data)));
  if(!ok) return showErr("budErr",TX("לא נשמר. נסו שוב."));
  BUDGET={...data,id}; budEditing=false; renderBudget(); renderSofar(); buzz(10); toast(TX("💰 התקציב נשמר"));
};
function backupAge(){ const t=+load("trip-backup")||0; return t? Math.floor((Date.now()-t)/864e5) : null; }
function backupText(){ const d=backupAge(); return d===null ? TX("עוד לא נעשה") : d===0 ? TX("היום ✓") : d===1 ? TX("אתמול") : TX("לפני ")+d+TX(" ימים"); }
function renderBackup(){ const d=backupAge(), due= d===null||d>=7, el=$("backupState");
  if(el){ el.textContent=(due?"⚠️ ":"✓ ")+TX("גיבוי אחרון: ")+backupText()+(due?TX(". מומלץ פעם בשבוע."):""); el.classList.toggle("due",due); }
  if($("acctBackup")){ $("acctBackup").textContent=backupText(); $("acctBackup").style.color= due?(window.DEEP?"var(--brand)":"#b45309"):""; } }
function quickUrl(kind){ return PAGE_URL+"?u="+encodeURIComponent(me)+"&add="+(kind==="me"?"me":"1")+keyHash(); }
function fillAcct(){ try{ renderMedals(); }catch(e){}
  const f=fem(me), open=!!(acct&&acctFor===me), hasPw=!!person(me)?.vk;
  $("acctAv2").textContent=ini(nm(me));
  $("acctName2").textContent=nm(me);
  $("acctSub").textContent=(f?TX("מחוברת"):TX("מחובר"))+TX(" בטלפון הזה");
  $("acctTrip").textContent=S.trip||TX("הטיול");
  $("acctLock").textContent= open ? TX("פתוחות 🔓") : hasPw ? TX("נעולות 🔒") : TX("עוד אין סיסמה");
  $("acctConn").textContent= !canWrite ? TX("קריאה בלבד") : navigator.onLine===false ? TX("בלי קליטה, נשמר בטלפון") : TX("מחובר ✓");
  const u=person(me)?.u||"";
  $("acctHandle").textContent= u? "@"+u : "";
  $("acctU").textContent= u||TX("עוד אין");
  $("acctUEdit").hidden=!canWrite;
  const L=$("acctList"); L.innerHTML="";
  for(const p of active()){
    const r=document.createElement("div"); r.className="acct-p";
    const a=document.createElement("span"); a.className="av"; a.textContent=ini(p.name);
    const w=document.createElement("span"); w.className="who";
    const b=document.createElement("b"); b.textContent=p.name;
    const sm=document.createElement("small"); sm.dir="ltr"; sm.style.textAlign="right"; sm.textContent= p.u? "@"+p.u : TX("בלי שם משתמש");
    w.append(b,sm); r.append(a,w);
    if(p.id===me){ const t=document.createElement("span"); t.className="me"; t.textContent= fem(me)?TX("זו את"):TX("זה אתה"); r.append(t); }
    else { const sh=document.createElement("button"); sh.type="button"; sh.className="btn small"; sh.textContent=TX("📤 קישור"); sh.setAttribute("aria-label",TX("שליחת הקישור של ")+p.name); sh.onclick=()=>shareUrl(sh,personalUrl(p.id),TX("הקישור של ")+p.name+TX(" ל")+(S.trip||TX("טיול"))); r.append(sh); }
    L.append(r);
  }
  $("acctNew").hidden=!canWrite; $("acctQuickBox").hidden=!canWrite; $("acctCount").textContent=active().length+TX(" משתתפים");
  $("acctLockBtn").hidden=!open;
  renderBudget(); renderBackup();
  $("acctMine").textContent= view==="personal" ? TX("🤝 לחשבון המשותף") : TX("👤 להוצאות האישיות שלי");
  $("acctMine").hidden=!canWrite;
}
$("acctBtn").onclick=()=>{ buzz(6);
  if(!me||!person(me)){ const pk=$("picker"); if(!pk.hidden){ pk.scrollIntoView({behavior:"smooth",block:"center"}); } return; }
  fillAcct(); openSheet("acctSheet"); };
$("acctClose").onclick=()=>closeSheet("acctSheet");
$("acctSetBtn").onclick=()=>{ buzz(5); closeSheet("acctSheet"); setTimeout(()=>$("settingsBtn").click(),260); };
$("acctBackupBtn").onclick=()=>$("exportBtn").click();
const copyQuick=(kind,b)=>{ const u=quickUrl(kind), old=b.textContent;
  const done=()=>{ b.textContent=TX("הועתק ✓"); toast(TX("📋 הקישור הועתק. עכשיו פותחים את ספארי ומדביקים")); setTimeout(()=>b.textContent=old,1600); };
  try{ navigator.clipboard.writeText(u).then(done,()=>prompt(TX("העתיקו את הקישור:"),u)); }catch(e){ prompt(TX("העתיקו את הקישור:"),u); } };
$("acctQuick").onclick=()=>copyQuick("1",$("acctQuick"));
$("acctQuickMe").onclick=()=>copyQuick("me",$("acctQuickMe"));
$("acctQuickHow").onclick=()=>{ const h=$("acctQuickHelp"); h.hidden=!h.hidden; $("acctQuickHow").textContent=h.hidden?TX("איך מוסיפים למסך הבית?"):TX("סגירת ההסבר"); };
$("acctUEdit").onclick=()=>{ const b=$("acctUBox"); b.hidden=!b.hidden; showErr("acctUErr"); if(!b.hidden){ $("acctUIn").value=person(me)?.u||""; $("acctUIn").focus(); } };
$("acctUSave").onclick=async()=>{
  const u=$("acctUIn").value.trim(); const bad=uCheck(u,me); if(bad) return showErr("acctUErr",bad);
  const ok=await setHandle(me,u); if(!ok) return showErr("acctUErr",TX("לא נשמר. ייתכן ששם המשתמש כבר תפוס."));
  const p=person(me); if(p) p.u=u; $("acctUBox").hidden=true; fillAcct(); toast(u?TX("🪪 שם המשתמש עכשיו ")+u:TX("שם המשתמש הוסר")); };
let anG="m";
function renderAnG(){ seg($("anG"),[["m",TX("זכר")],["f",TX("נקבה")]],v=>v===anG,v=>{ anG=v; renderAnG(); }); }
$("acctNew").onclick=()=>{ const f=$("acctNewF"); f.hidden=!f.hidden; showErr("anErr"); renderAnG(); if(!f.hidden) $("anName").focus(); };
$("anCancel").onclick=()=>{ $("acctNewF").hidden=true; };
$("anSave").onclick=async()=>{
  const name=$("anName").value.trim(), u=$("anU").value.trim(); showErr("anErr");
  if(!name) return showErr("anErr",TX("צריך לכתוב שם"));
  if(!u) return showErr("anErr",TX("צריך לבחור שם משתמש, למשל Noa.12"));
  const bad=uCheck(u); if(bad) return showErr("anErr",bad);
  const id=uid("p");
  const ok=await run(()=>db.runTransaction(async tx=>{ const s=await tx.get(metaRef()); const people=(s.data()?.people)||[];
    if(people.some(p=>!p.archived&&(p.u||"").toLowerCase()===u.toLowerCase())) throw new Error("taken");
    tx.update(metaRef(),{people:[...people,{id,name,g:anG,u}]}); }));
  if(!ok) return showErr("anErr",TX("לא נשמר. נסו שוב."));
  if(!person(id)) S.people.push({id,name,g:anG,u});
  $("anName").value=""; $("anU").value=""; $("acctNewF").hidden=true; fillAcct();
  toast("✨ "+name+" "+(anG==="f"?TX("הצטרפה"):TX("הצטרף"))+TX(" לטיול"),TX("📤 שליחת קישור"),()=>shareUrl($("acctNew"),personalUrl(id),TX("הקישור של ")+name+TX(" ל")+(S.trip||TX("טיול"))));
};
$("acctMine").onclick=()=>{ closeSheet("acctSheet"); $("viewBtn").click(); };
$("acctSwitch").onclick=()=>{ closeSheet("acctSheet"); $("switchBtn").click(); };
$("acctLockBtn").onclick=()=>{ store("trip-ak-"+me,""); acct=null; acctFor=null; P=[]; if(view==="personal") view="shared"; closeSheet("acctSheet"); renderAll(); toast(TX("🔒 האישי ננעל בטלפון הזה")); };
$("shareAll").onclick=()=>shareUrl($("shareAll"),PAGE_URL+keyHash(),S.trip);
$("sStartSave").onclick=async()=>{ const v=$("sStart").value; if(!/^\d{4}-\d{2}-\d{2}$/.test(v)) return; const ok=await patchTrip(curTrip,{startDate:v}); if(ok){ S.startDate=v; renderHero(); toast(TX("📅 הטיול מתחיל ב-")+v.split("-").reverse().join(".")); } };
$("sTripSave").onclick=async()=>{ const v=$("sTrip").value.trim(); if(!v) return; await patchTrip(curTrip,{name:v}); };
$("acctLogout").onclick=()=>{ store("trip-ak-"+me,""); acct=null; acctFor=null; P=[]; renderAll(); renderSettings(); };
$("acctChange").onclick=()=>{ $("pwChange").hidden=!$("pwChange").hidden; };
$("pwSave").onclick=async()=>{
  showErr("pwErr"); const a=$("newPw").value, b=$("newPw2").value;
  if(a.length<8) return showErr("pwErr",TX("סיסמה חדשה צריכה להיות לפחות 8 תווים"));
  if(weakPw(a)) return showErr("pwErr",TX("הסיסמה קלה לניחוש. בחרו משהו שלא דומה לשם ולא רק מספרים"));
  if(a!==b) return showErr("pwErr",TX("שתי הסיסמאות לא זהות"));
  $("pwSave").disabled=true;
  try{ await setPassword(a); $("newPw").value=""; $("newPw2").value=""; $("pwChange").hidden=true; $("status").textContent=TX("הסיסמה עודכנה ✓"); await refreshPersonal(); renderSettings(); }
  catch(e){ console.error(e); showErr("pwErr",TX("לא הצלחנו לעדכן. בדקו את החיבור ונסו שוב.")); }
  finally{ $("pwSave").disabled=false; }
};

/* ---- wiring ---- */
$("saveBtn").onclick=save; $("cancelEdit").onclick=resetForm;
$("fAmt").addEventListener("input",()=>convHint("fAmt",cur.fCur,"fConv"));
$("fAmt").addEventListener("keydown",e=>{ if(e.key==="Enter") save(); });
$("fDesc").addEventListener("keydown",e=>{ if(e.key==="Enter") $("fAmt").focus(); });
for(const k of ["f","p"]){ $(k+"Desc").addEventListener("input",()=>priceHint(k)); $(k+"Amt").addEventListener("input",()=>priceHint(k)); }
$("cA").addEventListener("input",()=>{ cLast="A"; renderConv(); });
$("cB").addEventListener("input",()=>{ cLast="B"; renderConv(); });
$("cSwap").onclick=()=>{ const f=cur.cFrom; cur.cFrom=cur.cTo; cur.cTo=f; const a=$("cA").value; $("cA").value=$("cB").value; $("cB").value=a; $("cSwap").classList.toggle("spin"); renderConv(); };
$("fDate").value=todayStr(); $("pDate").value=todayStr();
if(readParam("v")==="me") view="personal"; if(readParam("v")==="stats") view="stats";
applyTheme(themePref());
document.body.classList.add("boot"); setTimeout(()=>document.body.classList.remove("boot"),1400);
renderAll();
refreshRates(); setInterval(refreshRates,60*60*1000);
/* pick up new versions by itself (the home-screen app otherwise keeps an old copy) */
async function checkUpdate(manual){
  try{
    const r=await fetch("version.json?t="+Date.now(),{cache:"no-store"}); if(!r.ok) return;
    const v=(await r.json()).v; if(!v||!window.APP_V||v===window.APP_V||window.APP_V.startsWith("__")) return "latest";
    let tried=null; try{ tried=sessionStorage.getItem("trip-upd"); }catch(e){}
    if(tried===v&&!manual) return "stuck";
    try{ sessionStorage.setItem("trip-upd",v); }catch(e){}
    const q=new URLSearchParams(location.search); q.set("r",v);
    location.replace(location.pathname+"?"+q.toString()+location.hash);
  }catch(e){}
}
function verLabel(v){ const m=/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)/.exec(v||""); if(!m) return "—";
  const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5])); return d.toLocaleString(LOC,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}); }
$("verText").textContent=TX("הגרסה אצלך: ")+verLabel(window.APP_V);
$("verCheck").onclick=async()=>{ $("verCheck").disabled=true; $("verCheck").textContent=TX("בודק…");
  const res=await checkUpdate(true);
  $("verCheck").disabled=false;
  $("verCheck").textContent= res==="latest" ? TX("✓ זו הגרסה העדכנית") : res==="stuck" ? TX("יש גרסה חדשה, סגרו ופתחו את האפליקציה") : TX("בדיקת עדכונים"); };
checkUpdate(); setInterval(()=>checkUpdate(),10*60*1000);
document.addEventListener("visibilitychange",()=>{ if(document.visibilityState==="visible") checkUpdate(); });
document.addEventListener("visibilitychange",()=>{ if(document.visibilityState==="visible"&&(!S.fx.at||Date.now()-S.fx.at>3600e3)) refreshRates(); });

/* ---- no key: either move the old open trip into a private space (once), or ask for the private link ---- */
function gate(html){
  let g=document.getElementById("spaceGate");
  if(!g){ g=document.createElement("div"); g.id="spaceGate"; g.style.cssText="position:fixed;inset:0;z-index:999;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(20,14,40,.72);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)"; document.body.appendChild(g); }
  g.innerHTML='<div dir="rtl" style="background:#fff;color:#1d1630;border-radius:22px;padding:22px;max-width:420px;width:100%;box-shadow:0 20px 50px rgba(0,0,0,.3);font-family:inherit;display:flex;flex-direction:column;gap:12px;text-align:right">'+html+'</div>';
  return g;
}
/* ================= welcome: for someone who opens the app without a trip link =================
   Two ways in: paste the link you got, or start a new trip of your own (a fresh private space, nobody else's).
   Yair & Gali's trip is never touched: it has its own key, and their links and home-screen icons carry it. */
/* the steps for a Siri Shortcut, with the link to paste into it */
/* ================= language for newcomers: the home page, opening a trip and the tour =================
   Hebrew by default; English when the phone is not in Hebrew, or when picked on the home page.
   (The app itself is in Hebrew.) */
function lang(){ const v=load("trip-lang"); if(v==="he"||v==="en") return v;
  /* many Israelis keep the phone in English: Hebrew if it is among the phone's languages, or the phone is on Israel time */
  try{ const ls=[...(navigator.languages||[]),navigator.language||""]; if(ls.some(l=>/^(he|iw)/i.test(l))) return "he"; if(/Jerusalem|Tel_Aviv/.test(Intl.DateTimeFormat().resolvedOptions().timeZone||"")) return "he"; return ls.length&&ls[0]?"en":"he"; }catch(e){ return "he"; } }
const TOUR={
  he:[["➕","רושמים הוצאה בשנייה","הכפתור הסגול למטה: סכום, שם, מי שילם. כל מטבע, וגם בקול. בלי קליטה? נשמר ועולה אחר כך."],
      ["🤝","מי חייב למי","כרטיס המאזן במסך \"משותף\" מראה בכל רגע מי חייב למי. כשמתאים, סוגרים חשבון בלחיצה."],
      ["🔐","הצד האישי שלך","לשונית \"אישי\": הוצאות שרק את/ה רואה, ארנק מזומן ותקציב. נעול בסיסמה שרק את/ה יודע/ת."],
      ["🔗","מזמינים את מי שטס איתך","לכל אחד קישור משלו. וכדי שזה ייראה כמו אפליקציה: בספארי ← שיתוף ← \"הוספה למסך הבית\"."]],
  en:[["➕","Add an expense in a second","The purple button at the bottom: amount, name, who paid. Any currency, even by voice. No signal? It's saved and syncs later."],
      ["🤝","Who owes whom","The balance card on the shared screen always shows who owes whom. Settle up with one tap."],
      ["🔐","Your private side","The personal tab: expenses only you see, a cash wallet and a budget, locked with your own password."],
      ["🔗","Invite your travel mates","Everyone gets their own link. To make it feel like an app: Safari → Share → “Add to Home Screen”. (The app itself is in Hebrew for now.)"]]};
function tour(first){
  /* inside the app (which is in Hebrew) the tour is Hebrew, unless English was picked on the home page */
  const L=LANG, slides=TOUR[L], en=L==="en"; let i=0;
  const o=document.createElement("div"); o.className="tour"; o.setAttribute("role","dialog"); o.setAttribute("aria-label",en?"Quick tour":"סיור קצר"); o.dir=en?"ltr":"rtl";
  const draw=()=>{ const [ic,t,d]=slides[i], last=i===slides.length-1;
    o.innerHTML='<div class="tour-card"><div class="tour-dots">'+slides.map((_,k)=>'<i'+(k===i?' class="on"':'')+'></i>').join("")+'</div><div class="tour-ic">'+ic+'</div><b></b><p></p><div class="tour-act"><button type="button" class="btn small" data-a="skip"></button><button type="button" class="btn primary" data-a="next"></button></div></div>';
    o.querySelector("b").textContent=t; o.querySelector("p").textContent=d;
    const sk=o.querySelector('[data-a="skip"]'), nx=o.querySelector('[data-a="next"]');
    sk.textContent= last&&active().length>1 ? (en?"Send links":"🔗 שליחת קישורים") : (en?"Skip":"דילוג");
    nx.textContent= last ? (en?"Let's go ✈️":"יוצאים לדרך ✈️") : (en?"Next":"הבא");
    sk.onclick=()=>{ done(); if(last&&active().length>1) inviteSheet(); };
    nx.onclick=()=>{ if(last){ done(); if(first&&active().length>1) inviteSheet(); } else { i++; buzz(5); draw(); } }; };
  const done=()=>{ store("trip-tour","1"); o.remove(); };
  draw(); document.body.appendChild(o);
}
/* ================= inviting: a link for each of the others ================= */
function inviteSheet(){
  const o=document.createElement("div"); o.className="hist-bg"; o.setAttribute("role","dialog"); o.setAttribute("aria-label",TX("הזמנה"));
  const box=document.createElement("div"); box.className="hist"; o.appendChild(box); const close=()=>o.remove(); o.addEventListener("click",e=>{ if(e.target===o) close(); });
  const h=document.createElement("div"); h.className="hist-h"; const t=document.createElement("b"); t.textContent=TX("🔗 מזמינים את מי שטס איתך"); const x=document.createElement("button"); x.type="button"; x.className="btn small"; x.textContent=TX("סגירה"); x.onclick=close; h.append(t,x); box.appendChild(h);
  const q=document.createElement("p"); q.className="hint"; q.textContent=TX("לכל אחד קישור משלו: נכנס ישר בתור עצמו, בלי הרשמה. שולחים בוואטסאפ."); box.appendChild(q);
  const others=active().filter(p=>p.id!==me);
  for(const p of others){ const r=document.createElement("div"); r.className="prow"; const n=document.createElement("b"); n.textContent=p.name; const sp=document.createElement("span"); const b=document.createElement("button"); b.type="button"; b.className="btn small primary"; b.textContent=TX("שליחה ל")+p.name;
    b.onclick=()=>{ const u=personalUrl(p.id), tx=TX("היי ")+p.name+TX("! הטיול \"")+(S.trip||"")+TX("\" באפליקציה, הקישור שלך: ")+u; if(navigator.share) navigator.share({text:tx}).catch(()=>{}); else { try{ navigator.clipboard.writeText(u); toast(TX("🔗 הקישור של ")+p.name+TX(" הועתק")); }catch(e){} } };
    r.append(n,sp,b); box.appendChild(r); }
  if(!others.length){ const e=document.createElement("p"); e.className="hint"; e.textContent=TX("עוד אין שותפים. אפשר לשלוח את הקישור הכללי (בהגדרות), ומי שנכנס בו מוסיף את עצמו."); box.appendChild(e); }
  document.body.appendChild(o);
}
/* ================= backup to a file, and deleting a trip ================= */
function backupJson(){
  const mine= acct&&acctFor===me;
  const data={app:"trip-split",kind:"full-backup",at:new Date().toISOString(),version:(document.querySelector('meta[name="app-v"]')||{}).content||"",
    meta:META,items:ALL.map(({_mine,_alone,...x})=>x),
    ...(mine?{personal:{who:me,expenses:P.filter(x=>!x._pfx&&!x._fee),cash:CASH,budget:BUDGET||null,income:typeof INCOME!=="undefined"?INCOME:[]}}:{})};
  const blob=new Blob([JSON.stringify(data,null,1)],{type:"application/json"}), name="trip-backup-"+todayStr()+".json";
  try{ const f=new File([blob],name,{type:"application/json"}); if(navigator.canShare&&navigator.canShare({files:[f]})){ navigator.share({files:[f],title:name}).catch(()=>{}); return; } }catch(e){}
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1500);
  toast(TX("💾 הגיבוי נשמר: ")+name);
}
async function deleteTrip(){
  if(!canWrite) return; const T=tripById(curTrip)||{}, name=(T.name||S.trip||"").trim(), all=tripsList(), only=all.length<=1;
  const typed=prompt(TX("כדי למחוק את \"")+name+TX("\" וכל ההוצאות שלו אצל כולם, כותבים כאן את שם הטיול בדיוק:"),"");
  if(typed===null) return; if(typed.trim()!==name){ toast(TX("השם לא תאם · לא נמחק כלום")); return; }
  if(isOurs()&&!confirm(TX("זה הטיול של יאיר וגלי. בטוח למחוק אותו לתמיד?"))) return;
  const mine=[...ALL.filter(x=>tripOf(x)===curTrip).map(x=>x.id),...P.filter(x=>!x._pfx&&!x._fee&&tripOf(x)===curTrip).map(x=>x.id),...CASH.filter(x=>tripOf(x)===curTrip).map(x=>x.id)];
  /* the expenses first, then the trip off the list (one save at a time: run() does not nest) */
  let ok=await run(async()=>{ let batch=db.batch(), n=0; const commits=[];
    for(const id of [...new Set(mine)]){ batch.delete(EXP().doc(id)); if(++n%400===0){ commits.push(batch.commit()); batch=db.batch(); } }
    if(only) batch.delete(metaRef());
    commits.push(batch.commit()); await Promise.all(commits); });
  if(ok&&!only) ok=await updateTrips(list=>{ const i=list.findIndex(x=>x.id===curTrip); if(i>=0) list.splice(i,1); });
  if(!ok){ toast(TX("המחיקה לא הצליחה · בדקו את החיבור")); return; }
  if(only){ try{ localStorage.removeItem("trip-space"); localStorage.removeItem("trip-me"); }catch(e){} location.replace(PAGE_URL+"?welcome"); location.reload(); return; }
  const next=tripsList().find(x=>x.id!==curTrip); toast("🗑 \""+name+TX("\" נמחק")); if(next&&typeof switchTrip==="function") switchTrip(next.id); else location.reload();
}
function siriHelp(){
  const o=document.createElement("div"); o.className="hist-bg"; o.setAttribute("role","dialog"); o.setAttribute("aria-label",TX("הוספה עם סירי"));
  const box=document.createElement("div"); box.className="hist"; o.appendChild(box); const close=()=>o.remove(); o.addEventListener("click",e=>{ if(e.target===o) close(); });
  const h=document.createElement("div"); h.className="hist-h"; const t=document.createElement("b"); t.textContent=TX("🎙️ \"היי סירי, הוצאה\""); const x=document.createElement("button"); x.type="button"; x.className="btn small"; x.textContent=TX("סגירה"); x.onclick=close; h.append(t,x); box.appendChild(h);
  const kinds=[["shared",TX("👫 הוצאה משותפת")],["me",TX("🔐 הוצאה אישית")]]; let kind="shared";
  const sg=document.createElement("div"); sg.className="seg"; box.appendChild(sg);
  const steps=document.createElement("ol"); steps.className="siri-steps"; box.appendChild(steps);
  const link=document.createElement("input"); link.readOnly=true; link.className="siri-link"; link.setAttribute("aria-label",TX("הקישור לקיצור")); box.appendChild(link);
  const cp=document.createElement("button"); cp.type="button"; cp.className="btn primary small"; cp.textContent=TX("📋 העתקת הקישור"); box.appendChild(cp);
  const ex=document.createElement("small"); ex.className="here-tip"; ex.textContent=TX("אחר כך: \"היי סירי, הוצאה\" ← \"קפה 60 באט, גלי שילמה בכרטיס\" ← האפליקציה נפתחת עם הכול ממולא, בודקים ושומרים. מה שאומרים נשאר בטלפון."); box.appendChild(ex);
  const draw=()=>{ seg(sg,kinds,v=>v===kind,v=>{ kind=v; draw(); });
    const u=quickUrl(kind)+"&say="; link.value=u;
    steps.innerHTML="";
    for(const s of [TX("פותחים את האפליקציה \"קיצורים\" (Shortcuts) ← ＋ קיצור חדש"),TX("מוסיפים פעולה \"הכתבת טקסט\" (Dictate Text), שפה: עברית"),TX("מוסיפים \"קידוד URL\" (URL Encode) על הטקסט שהוכתב"),TX("מוסיפים \"טקסט\": מדביקים את הקישור שלמטה, ומיד אחריו בוחרים את המשתנה \"טקסט מקודד\""),TX("מוסיפים \"פתיחת כתובות URL\" (Open URLs) על הטקסט הזה"),TX("קוראים לקיצור \"הוצאה\" ושומרים")]){ const li=document.createElement("li"); li.textContent=s; steps.appendChild(li); } };
  cp.onclick=async()=>{ try{ await navigator.clipboard.writeText(link.value); toast(TX("📋 הקישור הועתק · מדביקים בשלב 4")); }catch(e){ link.select(); toast(TX("מסמנים ומעתיקים את הקישור")); } };
  draw(); document.body.appendChild(o);
}
/* ================= the home page: what this is, for someone who has no trip yet =================
   A real page (not a pop-up): what it does, how it works, privacy, questions, and the two ways in.
   Open it any time with ?welcome — on a phone that already has a trip, a button leads back to it. */
const LP={
 he:{dir:"rtl",title:"יומן הטיול · כל הכסף של הטיול במקום אחד",switch:"English",back:"↩️ חזרה לטיול שלנו",h1:"כל הכסף של הטיול,<br>במקום אחד.",sub:"אפליקציה לזוגות וחברים שמטיילים ביחד: רושמים הוצאה בשנייה, בכל מטבע, ויודעים בכל רגע כמה הוצאתם, מי שילם, ומי חייב למי.",
   new:"✨ פותחים טיול חדש",have:"🔗 קיבלתי קישור מחבר",have2:"🔗 קיבלתי קישור",mini:"חינם · בלי הרשמה ובלי סיסמה · עובד גם בלי קליטה",inside:"מה יש בפנים",how:"איך זה עובד",priv:"🔒 פרטי באמת",faq:"שאלות",end:"יוצאים לדרך?",
   feats:[["🤝","מי חייב למי","כל הוצאה משותפת נכנסת לחשבון. בכל רגע רואים \"גלי חייבת לך ₪320\", וסוגרים בלחיצה."],["➗","חלוקה איך שנוח","חצי־חצי, באחוזים, לפי מנות, או \"כל אחד שילם על עצמו\". הכול נספר נכון."],["💱","כל מטבע","באט, דונג, דולר ושקלים. כל הוצאה נשמרת בשער של אותו יום, ורואים הכול בשקלים או במטבע המקומי."],["📊","כמה הוצאנו","היום, החודש, בכל עיר ובכל מדינה. ממוצע יומי, ואפשר לפרוס מלון לשבוע כדי שלא יקפיץ את הממוצע."],["🌍","המסע על גלובוס","כל היעדים על כדור הארץ עם יום ולילה, ולכל עיר כמה עלתה וכמה ימים הייתם בה."],["🔐","אישי ומוצפן","לכל אחד יש צד אישי עם סיסמה: הוצאות שלו, ארנק מזומן, תקציב, ו\"מספיק לעוד X ימים\". אף אחד אחר לא רואה."],["🛂","ויזה ותזכורות","כמה ימים נשארו בכל מדינה, ותזכורת שבוע לפני. לפני מעבר גבול: \"כדאי לסגור חשבון\"."],["💬","\"מה זה היה?\"","הערות על כל הוצאה, גרסאות קודמות לכל עריכה, וחיפוש לפי עיר, מדינה, תאריך או סכום."],["🎙️","בקול","\"היי סירי, הוצאה: קפה 60 באט\". או מקריאים לטלפון, והטופס מתמלא לבד."]],
   steps:[["פותחים טיול.","השם שלך, עם מי טסים, לאן ומתי. לוקח חצי דקה."],["שולחים קישור למי שטס איתך.","הוא נכנס ישר, בלי הרשמה."],["רושמים הוצאות.","כל אחד מהטלפון שלו. הכול מתעדכן אצל כולם מיד."]],
   privText:"כל טיול נשמר מאחורי מפתח אקראי ארוך שנמצא רק בקישור שלכם. בלי הקישור אי אפשר לראות או לשנות כלום, ואין רשימה של טיולים. הצד האישי מוצפן בסיסמה שרק אתם יודעים, והמיקום נשמר רק בטלפון.",
   qs:[["זה עולה כסף?","לא. אין תשלום, אין פרסומות, ואין צורך להוריד משהו מהחנות."],["צריך להירשם?","לא. אין משתמש, מייל או סיסמה כדי להיכנס. הקישור הוא הכניסה. סיסמה יש רק לצד האישי, אם רוצים אותו."],["מה רואה מי שטס איתי?","את ההוצאות המשותפות ואת החשבון ביניכם. את ההוצאות האישיות שלך הוא לא רואה."],["ומה אם אין קליטה?","רושמים כרגיל. ההוצאה נשמרת בטלפון ועולה לבד כשחוזרת קליטה."],["איך זה נראה כמו אפליקציה?","באייפון: פותחים בספארי ← כפתור השיתוף ← \"הוספה למסך הבית\". מקבלים אייקון שנפתח במסך מלא."],["איבדתי את הקישור","מבקשים אותו ממי שטס איתך: אצלו בהגדרות יש קישור לכל אחד."]]},
 en:{dir:"ltr",title:"Trip Journal · all the trip's money in one place",switch:"עברית",back:"↩️ Back to our trip",h1:"All the trip's money,<br>in one place.",sub:"For couples and friends travelling together: add an expense in a second, in any currency, and always know how much you've spent, who paid, and who owes whom.",
   new:"✨ Start a new trip",have:"🔗 I got a link from a friend",have2:"🔗 I have a link",mini:"Free · no sign-up, no password · works offline",inside:"What's inside",how:"How it works",priv:"🔒 Private, for real",faq:"Questions",end:"Ready to go?",
   feats:[["🤝","Who owes whom","Every shared expense goes into the account. See “Dana owes you ₪320” at any moment and settle up with one tap."],["➗","Split your way","Half-half, by percentages, by dishes, or “everyone paid their own”. It all adds up."],["💱","Any currency","Baht, dong, dollars and shekels. Each expense keeps the rate of its day; see everything in your currency or the local one."],["📊","How much we spent","Today, this month, per town and per country. A daily average, and you can spread a week's hotel so it doesn't skew it."],["🌍","Your trip on a globe","Every stop on a real globe with day and night, and for each town what it cost and how long you stayed."],["🔐","Private and encrypted","Everyone has a personal side with a password: own expenses, a cash wallet, a budget and “enough for N more days”. Nobody else sees it."],["🛂","Visa and reminders","Days left in each country and a reminder a week before. Before a border: “time to settle up”."],["💬","“What was this?”","Notes on any expense, earlier versions of every edit, and search by town, country, date or amount."],["🎙️","By voice","“Hey Siri, expense: coffee 60 baht”, or just speak and the form fills itself."]],
   steps:[["Start a trip.","Your name, who's coming, where and when. Half a minute."],["Send a link to your travel mates.","They're in right away, no sign-up."],["Add expenses.","Everyone from their own phone; it updates for everyone instantly."]],
   privText:"Every trip sits behind a long random key that exists only in your link. Without it nobody can see or change anything, and there is no list of trips. The personal side is encrypted with a password only you know, and your location stays on your phone.",
   qs:[["Does it cost anything?","No. No payment, no ads, nothing to download from a store."],["Do I need to sign up?","No. No user, email or password to get in: the link is the way in. A password exists only for the personal side, if you want it."],["What do my travel mates see?","The shared expenses and the account between you. Not your personal ones."],["What if there's no signal?","Add as usual. It's saved on the phone and uploads by itself when you're back online."],["How do I make it look like an app?","On iPhone: open in Safari → Share → “Add to Home Screen”. You get an icon that opens full screen."],["I lost the link","Ask a travel mate: in their settings there's a link for everyone."],["Is the app in English?","The home page, opening a trip and the tour are. Inside, the app is in Hebrew for now."]]}};
function landing(back){
  const T=LP[lang()];
  document.title=T.title;
  const old=document.getElementById("landing"); if(old) old.remove();
  const L=document.createElement("div"); L.id="landing"; L.setAttribute("dir",T.dir); L.lang=lang();
  const esc=t=>String(t).replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
  const F=([ic,t,d])=>'<div class="lp-f"><span class="lp-ic">'+ic+'</span><b>'+esc(t)+'</b><p>'+esc(d)+'</p></div>';
  const Q=([q,a])=>'<details class="lp-q"><summary>'+esc(q)+'</summary><p>'+esc(a)+'</p></details>';
  L.innerHTML=
   '<header class="lp-hero">'+
    '<div class="lp-top">'+(back?'<button class="lp-back" id="lpBack" type="button">'+T.back+'</button>':'<span></span>')+'<div class="lp-lang" id="lpLang" role="group" aria-label="שפה · Language"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/></svg><button type="button" id="lpHe" data-l="he" lang="he" aria-pressed="'+(lang()!=="en")+'">עב</button><button type="button" id="lpEn" data-l="en" lang="en" aria-pressed="'+(lang()==="en")+'">EN</button></div></div>'+
    '<div class="lp-logo">🧳</div><h1>'+T.h1+'</h1><p class="lp-sub">'+esc(T.sub)+'</p>'+
    '<div class="lp-cta"><button class="lp-btn main" id="lpNew" type="button">'+T.new+'</button><button class="lp-btn" id="lpHave" type="button">'+T.have+'</button></div>'+
    '<p class="lp-mini">'+T.mini+'</p></header>'+
   '<section class="lp-sec"><h2>'+T.inside+'</h2><div class="lp-grid">'+T.feats.map(F).join("")+'</div></section>'+
   '<section class="lp-sec"><h2>'+T.how+'</h2><ol class="lp-steps">'+T.steps.map(([a,b])=>'<li><b>'+esc(a)+'</b> '+esc(b)+'</li>').join("")+'</ol></section>'+
   '<section class="lp-sec lp-priv"><h2>'+T.priv+'</h2><p>'+esc(T.privText)+'</p></section>'+
   '<section class="lp-sec"><h2>'+T.faq+'</h2>'+T.qs.map(Q).join("")+'</section>'+
   '<footer class="lp-end"><h2>'+T.end+'</h2><div class="lp-cta"><button class="lp-btn main" id="lpNew2" type="button">'+T.new+'</button><button class="lp-btn" id="lpHave2" type="button">'+T.have2+'</button></div></footer>';
  document.body.appendChild(L); document.body.style.overflow="hidden";
  for(const id of ["lpNew","lpNew2"]) L.querySelector("#"+id).onclick=()=>newTripForm(true);
  for(const id of ["lpHave","lpHave2"]) L.querySelector("#"+id).onclick=()=>askForLink(lang()==="en"?"Your trip link":"הקישור של הטיול");
  L.querySelectorAll("#lpLang button").forEach(b=>b.onclick=()=>{ if(b.dataset.l===lang()) return; store("trip-lang",b.dataset.l); landing(back); });
  const b=L.querySelector("#lpBack"); if(b) b.onclick=()=>{ location.replace(PAGE_URL); };
}
function welcome(){
  document.title="יומן הטיול";
  const inp='style="font:inherit;font-size:16px;padding:12px;border:1.5px solid #ddd6f5;border-radius:12px;width:100%;box-sizing:border-box"';
  const btn=(id,t,main)=>'<button id="'+id+'" type="button" style="font:inherit;font-size:16px;font-weight:700;padding:13px;border-radius:14px;border:'+(main?'0;background:linear-gradient(135deg,#6C4BFF,#FF4D8D);color:#fff':'1.5px solid #ddd6f5;background:#fff;color:#1d1630')+';cursor:pointer">'+t+'</button>';
  const g=gate('<div style="font-size:44px">🧳</div><b style="font-size:22px">כל הכסף של הטיול, במקום אחד</b><div style="color:#6a6378;font-size:15px">מי שילם, כמה הוצאתם, מי חייב למי, ואיפה הייתם. פרטי לגמרי: רק מי שמקבל מכם קישור רואה את הטיול.</div>'+btn("wNew","✨ פתיחת טיול חדש",true)+btn("wHave","🔗 קיבלתי קישור מחבר",false));
  g.querySelector("#wHave").onclick=()=>askForLink("הקישור של הטיול");
  g.querySelector("#wNew").onclick=()=>newTripForm();
}
const NT={he:{dir:"rtl",m:"זכר",f:"נקבה",title:"✨ טיול חדש",me:"השם שלך",meP:"למשל: נועה",mates:"עם מי טסים? (אפשר להשאיר ריק, עד 5 חברים)",mate1:"למשל: איתי",mateN:"עוד חבר/ה",more:"➕ עוד מישהו",trip:"שם הטיול",tripP:"למשל: המזרח 2027",where:"לאן טסים קודם?",date:"תאריך הטיסה",go:"יוצאים לדרך ✈️",going:"פותחים את הטיול…",back:"חזרה",eName:"צריך את השם שלך",eSame:"יש שני שמות זהים · כדאי להוסיף אות כדי להבדיל",eDate:"צריך תאריך טיסה",eFail:"לא הצלחנו לפתוח את הטיול",eNet:"בדקו את החיבור ונסו שוב.",def:(a,o)=>"הטיול של "+a+(o.length===1?" ו"+o[0].name:o.length?" והחברים":"")},
 en:{dir:"ltr",m:"male",f:"female",title:"✨ A new trip",me:"Your name",meP:"e.g. Noa",mates:"Who's coming? (optional, up to 5 friends)",mate1:"e.g. Itai",mateN:"another friend",more:"➕ Someone else",trip:"Trip name",tripP:"e.g. Asia 2027",where:"Where do you fly first?",date:"Flight date",go:"Let's go ✈️",going:"Opening the trip…",back:"Back",eName:"Your name, please",eSame:"Two names are the same · add a letter to tell them apart",eDate:"A flight date, please",eFail:"Couldn't open the trip",eNet:"Check the connection and try again.",def:(a,o)=>a+(o.length===1?" & "+o[0].name:o.length?" & friends":"")+"'s trip"}};
function newTripForm(){
  const N=NT[lang()];
  const inp='style="font:inherit;font-size:16px;padding:11px;border:1.5px solid #ddd6f5;border-radius:12px;width:100%;box-sizing:border-box;background:#fff;color:#1d1630;-webkit-appearance:none;appearance:none"';
  const ctry=Object.keys(CTRY).filter(k=>k!=="ILS").sort((a,b)=>CTRY[a].split(" ").slice(1).join(" ").localeCompare(CTRY[b].split(" ").slice(1).join(" "),"he")).map(k=>'<option value="'+k+'"'+(k==="THB"?" selected":"")+'>'+CTRY[k]+'</option>').join("");
  const gsel=id=>'<select id="'+id+'" '+inp.replace('width:100%','width:auto')+'><option value="m">'+N.m+'</option><option value="f">'+N.f+'</option></select>';
  const g=gate('<b style="font-size:20px">'+N.title+'</b><style>#spaceGate label{color:#4a4360;font-size:14px}</style>'+
    '<label style="display:flex;flex-direction:column;gap:6px">'+N.me+'<span style="display:flex;gap:8px"><input id="nMe" maxlength="20" '+inp+' placeholder="'+N.meP+'">'+gsel("nMeG")+'</span></label>'+
    '<div style="display:flex;flex-direction:column;gap:6px"><span style="color:#4a4360;font-size:14px">'+N.mates+'</span><div id="nMates" style="display:flex;flex-direction:column;gap:8px"></div><button id="nMore" type="button" style="align-self:flex-start;font:inherit;font-size:14px;background:none;border:1.5px dashed #c9c0ee;border-radius:12px;padding:8px 12px;color:#4a4360;cursor:pointer">'+N.more+'</button></div>'+
    '<label style="display:flex;flex-direction:column;gap:6px">'+N.trip+'<input id="nTrip" maxlength="40" '+inp+' placeholder="'+N.tripP+'"></label>'+
    '<label style="display:flex;flex-direction:column;gap:6px">'+N.where+'<select id="nCtry" '+inp+'>'+ctry+'</select></label>'+
    '<label style="display:flex;flex-direction:column;gap:6px">'+N.date+'<input id="nDate" type="date" '+inp+'></label>'+
    '<div id="nErr" style="color:#c0392b;font-size:14px"></div>'+
    '<button id="nGo" type="button" style="font:inherit;font-size:16px;font-weight:700;padding:13px;border-radius:14px;border:0;background:linear-gradient(135deg,#6C4BFF,#FF4D8D);color:#fff;cursor:pointer">'+N.go+'</button>'+
    '<button id="nBack" type="button" style="font:inherit;background:none;border:0;color:#6a6378;cursor:pointer">'+N.back+'</button>');
  { const c=g.querySelector("#spaceGate > div")||g.firstElementChild; if(c){ c.dir=N.dir; c.style.textAlign=N.dir==="ltr"?"left":"right"; } }
  g.querySelector("#nDate").value=todayStr();
  const mates=g.querySelector("#nMates"), addMate=()=>{ const n=mates.children.length; if(n>=5) return; const row=document.createElement("span"); row.style.cssText="display:flex;gap:8px"; row.innerHTML='<input class="nMate" maxlength="20" '+inp+' placeholder="'+(n?N.mateN:N.mate1)+'">'+gsel("nMateG"+n).replace('id="nMateG'+n+'"','class="nMateG"'); mates.appendChild(row); g.querySelector("#nMore").hidden=mates.children.length>=5; if(n) row.querySelector("input").focus(); };
  addMate(); g.querySelector("#nMore").onclick=addMate;
  g.querySelector("#nBack").onclick=()=>{ const x=document.getElementById("spaceGate"); if(document.getElementById("landing")&&x) x.remove(); else welcome(); };
  g.querySelector("#nGo").onclick=async()=>{
    const v=id=>g.querySelector("#"+id).value.trim(), err=t=>{ g.querySelector("#nErr").textContent=t; };
    const a=v("nMe"), date=v("nDate"), cur=v("nCtry"); if(!a) return err(N.eName);
    const others=[...g.querySelectorAll("#nMates > span")].map(r=>({name:r.querySelector(".nMate").value.trim(),g:r.querySelector(".nMateG").value})).filter(x=>x.name);
    if(new Set([a,...others.map(x=>x.name)]).size<others.length+1) return err(N.eSame);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)) return err(N.eDate);
    const people=[{id:"p1",name:a,g:v("nMeG")},...others.map((x,i)=>({id:"p"+(i+2),name:x.name,g:x.g}))];
    const name=v("nTrip")||N.def(a,others), k=newKey();
    const go=g.querySelector("#nGo"); go.disabled=true; go.textContent=N.going;
    try{ await db.collection("spaces").doc(k).collection("trip").doc("meta").set({trip:name,localCur:cur,startDate:date,people,trips:[{id:"t1",name,localCur:cur,startDate:date}],createdAt:Date.now(),fresh:true});
      store("trip-space",k); store("trip-me","p1"); store("trip-invite","1");
      location.replace(PAGE_URL+"?u=p1#k="+k); location.reload(); }
    catch(e){ console.error(e); go.disabled=false; go.textContent=N.go; err(N.eFail+" ("+(e.code||e.message||"error")+"). "+N.eNet); }
  };
}
function askForLink(msg){
  const EN=lang()==="en";
  const g=gate('<div style="font-size:40px">🔒</div><b style="font-size:20px">'+msg+'</b><div style="color:#6a6378;font-size:15px">'+(EN?"Paste the link you got on WhatsApp and you're in. Only once on this phone.":"הדביקו כאן את הקישור שקיבלתם בוואטסאפ, ותיכנסו. צריך לעשות את זה רק פעם אחת בטלפון הזה.")+'</div><input id="gateIn" type="url" inputmode="url" placeholder="'+(EN?"Paste the link here":"הדביקו כאן את הקישור")+'" style="font:inherit;font-size:16px;padding:12px 14px;border-radius:12px;border:2px solid #e3dcf2;direction:ltr"><div id="gateErr" style="color:#c2185b;font-size:14px;min-height:1em"></div><button id="gateGo" type="button" class="btn">'+(EN?"Let me in":"כניסה")+'</button>');
  { const c=g.firstElementChild; if(c&&EN){ c.dir="ltr"; c.style.textAlign="left"; } }
  g.querySelector("#gateGo").onclick=()=>{
    const v=g.querySelector("#gateIn").value.trim(); const m=/[#&]k=([a-z0-9]{32,64})/.exec(v);
    if(!m){ g.querySelector("#gateErr").textContent=(EN?"That doesn't look like a trip link. Copy the whole link and try again.":"זה לא נראה כמו הקישור של הטיול. העתיקו את כל הקישור ונסו שוב."); return; }
    store("trip-space",m[1]); const u=/[?&]u=([^&#]+)/.exec(v);
    location.replace(PAGE_URL+(u?"?u="+u[1]:"")+"#k="+m[1]); location.reload(); /* a hash-only change does not reload by itself */
  };
}
async function noSpace(){
  const legacyMeta=db.collection("trip").doc("meta");
  let snap=null; try{ snap=await legacyMeta.get(); }catch(e){}
  if(!snap||!snap.exists||snap.data().migrated){ landing(false); return; }
  const g=gate(TX('<div style="font-size:40px">🔐</div><b style="font-size:20px">הטיול עובר לקישור מאובטח</b><div style="color:#6a6378;font-size:15px">עד עכשיו כל מי שידע את שם הפרויקט יכול היה לראות ולשנות את ההוצאות. עכשיו רק מי שיש לו את הקישור יוכל להיכנס, בלי שום התחברות. כל ההוצאות עוברות כמו שהן, ואחרי זה תקבלו קישור חדש לשלוח לכולם.</div><div id="gateErr" style="color:#c2185b;font-size:14px;min-height:1em"></div><button id="gateGo" type="button" class="btn">יצירת קישור מאובטח</button>'));
  g.querySelector("#gateGo").onclick=async()=>{
    const b=g.querySelector("#gateGo"); b.disabled=true; b.textContent=TX("מעבירים את ההוצאות…");
    try{
      const k=newKey(); const sp=db.collection("spaces").doc(k);
      const meta=(await legacyMeta.get()).data(); const items=await db.collection("expenses").get();
      let batch=db.batch(), n=0; const commits=[];
      batch.set(sp.collection("trip").doc("meta"),meta);
      for(const d of items.docs){ batch.set(sp.collection("expenses").doc(d.id),d.data()); if(++n%400===0){ commits.push(batch.commit()); batch=db.batch(); } }
      commits.push(batch.commit()); await Promise.all(commits);
      const check=await sp.collection("expenses").get();
      if(check.size!==items.size) throw new Error("count "+check.size+"/"+items.size);
      await legacyMeta.update({migrated:true,migratedAt:Date.now()});
      store("trip-space",k); store("trip-moved","1");
      const u=readParam("u")||load("trip-me");
      location.replace(PAGE_URL+(u?"?u="+encodeURIComponent(u):"")+"#k="+k); location.reload();
    }catch(e){ console.error(e); b.disabled=false; b.textContent=TX("יצירת קישור מאובטח"); g.querySelector("#gateErr").textContent=TX("ההעברה לא הצליחה (")+(e.code||e.message||TX("שגיאה"))+TX("). שום דבר לא נמחק. נסו שוב."); }
  };
}

/* ---- data ---- */
const cfg=window.FIREBASE_CONFIG;
if(!cfg||!window.firebase){
  $("roNote").hidden=false; $("roNote").textContent=TX("האפליקציה עוד לא מחוברת למסד נתונים. מחשבון ההמרה כבר עובד.");
  return;
}
firebase.initializeApp(cfg); db=firebase.firestore(); canWrite=true;
/* transactions (people, trips, usernames, passwords) cannot wait offline the way plain saves can */
{ const rt=db.runTransaction.bind(db); db.runTransaction=f=> navigator.onLine===false ? Promise.reject(Object.assign(new Error("offline"),{code:"needs-network"})) : rt(f); }
/* ?welcome shows the home page (on a phone with a trip, with a way back to it) */
if(readParam("welcome")!==null){ landing(!!SPACE); return; }
if(!SPACE){ noSpace(); return; }
try{ const pr=db.enablePersistence&&db.enablePersistence({synchronizeTabs:true}); if(pr&&pr.catch) pr.catch(()=>{}); }catch(e){}
if("serviceWorker" in navigator&&location.protocol==="https:") navigator.serviceWorker.register("sw.js").catch(()=>{});
function netNote(){ $("netNote").hidden=navigator.onLine!==false; syncDot(); }
window.addEventListener("online",netNote); window.addEventListener("offline",netNote); netNote();
/* every save marks the dot "saving" until Firestore says all pending writes reached the server (offline: until reception is back) */
try{ const FS=firebase.firestore; for(const [C,ms] of [[FS.DocumentReference,["set","update","delete"]],[FS.WriteBatch,["commit"]]]) if(C&&C.prototype) for(const m of ms){ const o=C.prototype[m]; if(typeof o==="function") C.prototype[m]=function(){ const r=o.apply(this,arguments); setTimeout(syncCheck,0); return r; }; } }catch(e){}
let gotMeta=false, gotItems=false, firstMeta=true;
const ready=()=>{
  if(gotMeta&&gotItems&&!loaded){
    loaded=true; form.among=null; me=readHash(); setTimeout(()=>{ seenReady=true; },1500);
    /* opened from the home-screen icon: remember who uses this phone */
    if(!me&&isApp()){ const r=load("trip-me"); if(person(r)&&!person(r).archived){ me=r; syncUrl(); } }
    if(!me&&PAD){ const r=load("trip-me"); if(person(r)&&!person(r).archived){ me=r; } }
    if(me) store("trip-me",me);
    if(me){ form.payer=me; refreshPersonal(); if(location.hash&&!readParam("u")) syncUrl(); setTimeout(sinceLastVisit,600); }
    if(load("trip-moved")==="1"){ try{ localStorage.removeItem("trip-moved"); }catch(e){} setTimeout(()=>{ toast(TX("🔒 מאובטח! שלחו לכולם קישור חדש"),TX("לקישורים"),()=>$("settingsBtn").click()); },900); }
    else view="shared";
    if(load("trip-invite")==="1"){ try{ localStorage.removeItem("trip-invite"); }catch(e){} setTimeout(()=>tour(true),900); }
    if(PAD&&canWrite){ if(me) syncUrl(); setTimeout(padImport,700); }
    /* opened from the quick-add icon or shortcut: straight to a new expense */
    if(QUICK&&canWrite&&me){
      view= QUICK==="me"&&me ? "personal" : "shared";
      if(me) syncUrl();
      setTimeout(()=>{ renderAll(); openAdd(); if(SAY) setTimeout(()=>{ voiceFill(QUICK==="me"?"me":"shared",SAY); toast(TX("🎙️ מסירי: ")+SAY+TX(" · בודקים ושומרים")); },350); },350);
    }
  }
  renderAll();
};
const timer=setTimeout(()=>{ if(!loaded) $("status").textContent=TX("הנתונים עדיין לא נטענו. בדקו את החיבור לאינטרנט."); },10000);
metaRef().onSnapshot(async s=>{
  if(!s.exists){
    /* a link to a trip that has nothing in it: offer to start one (never fill it with someone else's trip) */
    if(!["yair","gali"].includes(readParam("u")||load("trip-me")||"")){ newTripForm(); return; }
    try{ await db.runTransaction(async tx=>{ const c=await tx.get(metaRef()); if(c.exists) return; tx.set(metaRef(),SEED_META); for(const it of SEED_ITEMS){ const {id,...rest}=it; tx.set(EXP().doc(id),rest); } }); }
    catch(e){ console.error(e); $("status").textContent=TX("לא הצלחנו ליצור את הטיול במסד הנתונים."); }
    return;
  }
  const d=s.data(); const prevLocal=S.localCur;
  setTimeout(freezeOld,4000);
  const was=curTrip; META=d; S.people=d.people||[]; applyTrip(); if(ALL.length&&was!==curTrip){ splitItems(); }
  if(firstMeta||prevLocal!==S.localCur){ if(!editingId) cur.fCur=S.localCur; if(!pEditingId) cur.pCur=S.localCur; cur.cFrom=S.localCur; }
  firstMeta=false;
  gotMeta=true; clearTimeout(timer); if(/נטענו/.test($("status").textContent)) $("status").textContent="";
  if(loaded&&me){ acct=null; acctFor=null; refreshPersonal(); }
  defaultHandles();
  if(!$("acctSheet").hidden&&me&&$("acctUBox").hidden&&$("acctNewF").hidden) fillAcct();
  ready();
},e=>{ console.error(e); $("status").textContent=TX("לא הצלחנו לטעון את הנתונים."); });
let firstItems=true;
EXP().onSnapshot({includeMetadataChanges:true},snap=>{
  PENDING=new Set(snap.docs.filter(d=>d.metadata&&d.metadata.hasPendingWrites).map(d=>d.id));
  syncDot();
  if(!firstItems&&loaded&&me&&snap.docChanges) for(const ch of snap.docChanges()){
    const d=ch.doc.data(); if(ch.type!=="added"||!d||d.deleted||tripOf(d)!==curTrip||d.kind==="private"||!d.by||d.by===me||(ch.doc.metadata&&ch.doc.metadata.hasPendingWrites)) continue;
    toast("🔔 "+nm(d.by)+" "+(fem(d.by)?TX("הוסיפה"):TX("הוסיף"))+": "+(d.kind==="transfer"?TX("העברה ל")+nm(d.to):(d.desc||TX("הוצאה")))+" "+fmt(+d.amount,d.cur));
  }
  firstItems=false;
  ALL=snap.docs.map(d=>({id:d.id,...d.data()}));
  const gone=splitItems();
  if(!purged&&!snap.metadata?.fromCache){ purged=true; const cut=Date.now()-BIN_DAYS*864e5; for(const x of gone){ if((x.deletedAt||0)<cut) EXP().doc(x.id).delete().catch(()=>{}); } }
  if(loaded) refreshPersonal();
  if(!$("setSheet").hidden) renderBin();
  gotItems=true; ready();
  if(!snap.metadata?.fromCache) setTimeout(moveOnce,3000);
},e=>{ console.error(e); });
})();
