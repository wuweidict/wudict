/* §core base — strict mode and the three primitives: $ (an element by id), esc, escAttr */
"use strict";
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;");
/* For text going into a double-quoted attribute. esc alone is not enough
   there: a path may legally contain a quote, and one unescaped `"` ends the
   attribute and turns the rest of the path into markup. */
const escAttr=s=>esc(s).replace(/"/g,"&quot;");
/* §prefs state — the library state and state.json: dictionaries, order, switches, pins, titles; load and save; order helpers */
let dicts=[],lastQuery=null,searchSeq=0,searchAC=null;

/* Preference order (ids) + disabled set. The order speaks only for the pinned
   dictionaries; every other one, a new one included, takes its A–Z place.

   These two live on the SERVER (state.json), unlike the theme, the
   wide toggle and the dropdown selection, which stay in localStorage. The line
   is "does this describe the collection, or the browser looking at it?".
   localStorage is keyed by scheme://host:port, so a different port, 127.0.0.1
   instead of localhost, or a phone on the LAN each silently reset a curated
   list of a hundred dictionaries — and the server, which owns the
   dictionaries, is also the only thing that can act on the answer (it skips
   disabled ones when warming up). */
let prefOrder=[],disabled=new Set();
/* The pinned dictionaries (D166): they lead the list in prefOrder's order, and
   every other one follows A–Z, so one order serves both what answers first
   and finding a name. The panel, the picker, "All dictionaries" and the
   groups all list orderedDicts(). Server state with the order it shapes. */
let pinned=new Set();
/* The state.json format this page writes its lists in, sent with every list:
   the server keeps the stored pins for a list without it, which is what a
   page older than the format sends (prefs.go, handleSavePrefs). */
const LIST_FORMAT=Number("{{PREFSV}}");
/* Set when /api/dicts has delivered its last row. The picker's groups are
   counted over the complete list or not shown at all. */
let dictsSettled=false;
function loadJSON(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}}
/* A preference that cannot be stored (quota, blocked storage) must not stop the
   control that set it from taking effect. */
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(_){}}
/* One-time adoption of a pre-server build's localStorage, so upgrading does
   not silently throw away someone's curation. Self-erasing: the keys are
   removed as they are read, and the server file is authoritative from then on. */
function adoptLocalPrefs(){
  const o=loadJSON("wudict_order",null),d=loadJSON("wudict_disabled",null);
  if(!o&&!d)return false;
  if(Array.isArray(o))prefOrder=o;
  if(Array.isArray(d))disabled=new Set(d);
  localStorage.removeItem("wudict_order");localStorage.removeItem("wudict_disabled");
  return true;
}
let prefsReady=false;
/* The titles the user gave dictionaries, by id (DictPref.title). Labels only:
   d.name stays the dictionary's own title. */
let titles=new Map();
let fullOn=false; // brief or full view for the next section that opens (fullInit)
/* The search mode the reader last PICKED, which is what is saved - not what
   #mode shows. A link, Back/Forward and searchFor set #mode too, and the next
   save of any other setting would otherwise store their choice as the
   reader's. Only the select's own change event moves this. */
let modePref="prefix";
/* #mode takes only a value it has an <option> for: any other value (a
   hand-typed ?mode=fuzzy) would leave the select blank and search with an
   empty mode. Reports whether it took the value. */
function setMode(v){
  const ok=[...$("mode").options].some(o=>o.value===v);
  if(ok)$("mode").value=v;
  return ok;
}
async function loadPrefs(){
  try{
    const r=await fetch("/api/prefs");
    if(!r.ok)throw new Error("HTTP "+r.status);
    const st=await r.json(),rows=st.dicts||[];
    // Read before the exists branch below returns: on a first run there is no
    // ui record, but there is also nothing here that can go wrong.
    if(st.ui){applyFS(st.ui.fontSize,false);applyHL(!st.ui.hlOff,false);applySpeak(!st.ui.speakOff,false);applyOpen(st.ui.fastFirst?"fast":st.ui.openAll?"all":String(st.ui.openN||1),false);applyGroupsOff(st.ui.groupsOff,false);fullOn=!!st.ui.full;modePref=st.ui.mode||"prefix";setMode(modePref);applyHist(!st.ui.historyOff,false);applyType(!st.ui.liveSearch,false);applyRand(!st.ui.randomOff,st.ui.randomFrom||"",false)}
    uiBase=uiNow();
    dictsBase=rows.map(prefRow);
    // Last, so that a page whose baselines are not both in hand never saves:
    // savePrefs diffs against them.
    prefsReady=true;
    if(!st.exists){adoptLocalPrefs();return} // first run: keep whatever we had
    prefOrder=rows.map(d=>d.id);
    disabled=new Set(rows.filter(d=>d.off).map(d=>d.id));
    pinned=new Set(rows.filter(d=>d.pin).map(d=>d.id));
    titles=new Map(rows.filter(d=>d.title).map(d=>[d.id,d.title]));
  }catch(e){
    // A page that cannot read its settings must still search: fall back to
    // "everything enabled, alphabetical" rather than refusing to start.
    console.warn("could not load settings:",e);
  }
}
/* The ui record as this page holds it, and as it last read or wrote it. A save
   sends only the keys that differ from uiBase, and the server changes only the
   keys it is sent (prefs.go, update): another page on the same server - a
   second tab, or the Android app beside its lookup popup - may have changed a
   setting since this one loaded, and a full record would carry this page's
   stale copy of it back over the newer choice. uiBase moves only on a save
   that succeeded, and only by what was sent, so a failed key goes again with
   the next save. */
let uiBase=null;
/* The same rule for the dictionary list, whole: it is one ordering, so it is
   sent entire or not at all. Compared over the dictionaries this page can see,
   because the server keeps the records of the ones it cannot (an unmounted
   drive) and this page cannot speak for them. */
let dictsBase=null;
function uiNow(){
  return{fontSize:articleFS,hlOff:!hlOn,speakOff:!speakOn,fastFirst:!orderFirst,openN:openN>1?openN:0,openAll,groupsOff:[...groupsOff].sort(),full:fullOn,mode:modePref==="prefix"?"":modePref,historyOff:!histOn,liveSearch:!listWords,randomOff:!randOn,randomFrom:randFrom};
}
/* One dictionary's record as it is sent and compared: pin only when set, as
   the server stores it. The title always, "" for none: a record without the
   key keeps the stored title (prefs.go, mergeList), so none is said out loud. */
function prefRow(d){
  const r={id:d.id,name:d.name||"",off:!!d.off,title:d.title||""};
  if(d.pin)r.pin=true;
  return r;
}
/* Debounced, and silent when nothing actually changed — ▲ ▼ pressed in a run
   sends the order once, and startup normalisation usually yields the list we
   just read, which is then not sent at all. */
let prefsTimer=null,prefsSent=null;
function savePrefs(now){
  clearTimeout(prefsTimer);
  // Never write a baseline we could not read: if the load failed, "nothing is
  // disabled, no order" is our ignorance, not the user's setting, and saving
  // it would destroy the real one.
  if(!prefsReady){setStatus("⚠ settings are not being saved — reload the page");return}
  if(!now){prefsTimer=setTimeout(()=>savePrefs(true),400);return}
  const ui=uiNow(),patch={};
  for(const k in ui)if(JSON.stringify(ui[k])!==JSON.stringify(uiBase[k]))patch[k]=ui[k];
  const rows=orderedDicts().map(d=>prefRow({id:d.id,name:ownLabel(d),off:disabled.has(d.id),pin:pinned.has(d.id),title:titles.get(d.id)})),
    seen=new Set(rows.map(d=>d.id)),req={};
  if(JSON.stringify(rows)!==JSON.stringify(dictsBase.filter(d=>seen.has(d.id)))){req.dicts=rows;req.version=LIST_FORMAT}
  if(Object.keys(patch).length)req.ui=patch;
  if(!req.dicts&&!req.ui)return;
  const body=JSON.stringify(req);
  if(body===prefsSent)return;
  prefsSent=body;
  fetch("/api/prefs",{method:"PUT",headers:{"Content-Type":"application/json"},body})
    .then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);uiBase={...uiBase,...patch};if(req.dicts)dictsBase=rows;
      // a body is a diff against the baselines just moved, so the same text
      // later means a different change: dedupe only what is in flight
      if(prefsSent===body)prefsSent=null})
    .catch(e=>{prefsSent=null;setStatus("⚠ could not save dictionary settings: "+esc(e.message))});
}
/* What a failed API call says: every route answers {"error": "…"} (httpErr),
   so the reason is read from there, and the status stands in when there is
   none - a proxy's own error page, a dropped connection. */
async function apiError(r){
  try{const j=await r.json();if(j&&j.error)return j.error}catch(_){}
  return "HTTP "+r.status;
}
/* a byte count in decimal units - the rule of logx.Size and the other pages */
const mb=n=>n<1e3?n+" B":n<1e6?Math.round(n/1e3)+" kB":n<1e7?(n/1e6).toFixed(1)+" MB":n<1e9?Math.round(n/1e6)+" MB":(n/1e9).toFixed(1)+" GB";
/* Labels in A–Z order, accents and case aside. One collator for every sort:
   localeCompare with options builds a collator per comparison, about forty
   times slower over a library this size, and the panel, the picker and every
   save sort the whole library. */
const collate=new Intl.Collator(undefined,{sensitivity:"base"}).compare;
/* The one order (D166): the pinned dictionaries as the user placed them, then
   every other one A→Z. Pinned first is an invariant the panel and the picker
   build on, so a pinned dictionary the order does not place yet still leads,
   after the placed ones. */
function orderedDicts(){
  const byId=new Map(dicts.map(d=>[d.id,d]));
  const out=[];
  for(const id of prefOrder){const d=pinned.has(id)&&byId.get(id);if(d){out.push(d);byId.delete(id)}}
  const rest=[...byId.values()].sort((a,b)=>collate(dictLabel(a),dictLabel(b)));
  return out.concat(rest.filter(d=>pinned.has(d.id)),rest.filter(d=>!pinned.has(d.id)));
}
/* The order as the user leaves it, set from the dictionaries this page lists.
   A pinned dictionary it does not list right now - on a drive that is away,
   or not yet arrived - keeps its rank: it stays after the pinned dictionary
   it followed, as the server keeps it (prefs.go, merge). */
function setOrder(ids){
  const shown=new Set(ids),after=new Map(),lead=[];
  let prev=null;
  for(const id of prefOrder){
    if(shown.has(id)){if(pinned.has(id))prev=id;continue}
    if(!pinned.has(id))continue;
    if(prev===null)lead.push(id);
    else if(after.has(prev))after.get(prev).push(id);
    else after.set(prev,[id]);
  }
  prefOrder=lead;
  for(const id of ids)prefOrder.push(id,...(after.get(id)||[]));
}
function orderedIds(){return orderedDicts().map(d=>d.id)}
function enabledOrderedIds(){return orderedDicts().filter(d=>!disabled.has(d.id)).map(d=>d.id)}
/* A group selection ("g:lang:en") stands for the dictionaries the server put
   in that group — in the user's own order, minus the ones they switched off.
   It is exactly what "All dictionaries" resolves to, narrowed: the same order
   (so D142 still opens the first of THEIR dictionaries that answered), the
   same respect for the off switch, the same comma-separated dict= parameter.
   Nothing is asked of the server: the memberships arrived with the rows. */
function groupIds(sel){
  // The whole value compared, never split: ids are the names a user wrote in
  // groups.ini (D162), and a name may contain ":" itself.
  return orderedDicts().filter(d=>!disabled.has(d.id)&&(d.groups||[]).some(g=>"g:"+g.f+":"+g.v===sel)).map(d=>d.id);
}
/* The picker's choice as a `dict` parameter: one id, or the enabled
   dictionaries of "All dictionaries" or of a group, in the user's order. ""
   when that list is empty. */
function pickedDicts(){
  const v=$("dict").value||"all";
  return v==="all"?enabledOrderedIds().join(","):v.startsWith("g:")?groupIds(v).join(","):v;
}
/* The label a group is shown under, for a message that has to name it. */
function groupLabel(sel){
  const o=[...$("dict").options].find(o=>o.value===sel);
  return o?(o.dataset.label||o.text):"";
}

/* §theme service — theme (auto, light, dark) and its articles' dark handling; wide layout */
/* ── theme: auto → light → dark, persisted ─────────────────────────── */
const THEMES=["auto","light","dark"];
function applyTheme(t){
  if(t==="auto")document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme",t);
  // Two mount points, one state: the bar's button above 600px, the panel's
  // below it (see the responsive block). A NodeList rather than two ids keeps
  // this one code path — nothing about the pair can drift.
  for(const b of document.querySelectorAll(".themeBtn")){
    b.textContent=t==="auto"?"◐":(t==="light"?"☀":"☾");
    b.title="Theme: "+t;
  }
  // Settings → Theme names the same three states (D209)
  for(const b of document.querySelectorAll("#themeSeg button"))
    b.setAttribute("aria-pressed",b.dataset.t===(THEMES.includes(t)?t:"auto")?"true":"false");
  syncAutoDark();
}
function themeIsDark(){
  const t=localStorage.getItem("wudict_theme")||"auto";
  if(t==="dark")return true;
  if(t==="light")return false;
  return matchMedia("(prefers-color-scheme: dark)").matches;
}
/* hosts get .autodark so the invert rule also applies in auto mode */
function syncAutoDark(){
  const dark=themeIsDark();
  /* The resolved answer, under one name. The page spells "dark" three ways
     internally (an explicit [data-theme], the OS preference through a media
     query, and .dark inside a frame); a stylesheet the user writes should not
     have to know any of them. [data-dark] means the same thing here, on a
     shadow host and inside a frame, and it is the only spelling documented. */
  document.documentElement.toggleAttribute("data-dark",dark);
  document.querySelectorAll(".article").forEach(el=>{
    if(el.tagName==="IFRAME"){
      el.contentWindow&&el.contentWindow.postMessage({t:"theme",dark},"*");
      return;
    }
    el.classList.toggle("autodark",dark&&!document.documentElement.hasAttribute("data-theme"));
    if(el.shadowRoot)el.shadowRoot.host.toggleAttribute("data-dark",dark);
  });
  // The article tokens are theme-dependent, and a frame cannot inherit them.
  pushFrameCSS();
}
/* wide layout toggle, persisted */
function applyWide(on){document.body.classList.toggle("wide",on);$("wideBtn").style.color=on?"var(--accent)":""}
$("wideBtn").onclick=()=>{
  const on=!document.body.classList.contains("wide");
  lsSet("wudict_wide",on?"1":"");applyWide(on);
};
applyWide(localStorage.getItem("wudict_wide")==="1");

/* §settings state — the reading settings, each a variable and an apply function: text size, highlight matches */
/* ── article text size ───────────────────────────────────────────────
   One number, two rendering paths, and only one of them needs any work.

   Shadow-root articles inherit it. `:host{all:initial}` resets every CSS
   property, but `all` is defined not to touch CUSTOM properties, so --wd-fs
   crosses the shadow boundary untouched: a single setProperty on <html>
   resizes every article already on the page and every one rendered after,
   with no per-article JS and nothing to keep in sync.

   Iframes are separate documents, where no custom property can reach. They
   get the size baked into their srcdoc at creation (frameDoc) and a message
   for every change after it; frame.js re-measures and re-reports its height,
   because bigger text is a taller article and the parent sizes the frame
   from that number.

   Scope is the ARTICLE surface, deliberately not the chrome: the browser's
   own zoom already scales chrome, does it better, and is one keystroke away.
   This exists because dictionary text is the one thing zoom handles badly —
   it takes the search field and the panel with it.

   Clamped, not stepped through a list, and the ceiling is well past what
   this layout was drawn for: a reader who needs 32px needs it more than the
   layout needs to stay pretty. */
const FS_MIN=11,FS_MAX=32,FS_DEF=15;
let articleFS=FS_DEF;
function applyFS(px,save){
  const n=Math.min(FS_MAX,Math.max(FS_MIN,Math.round(+px||FS_DEF)));
  const moved=n!==articleFS;
  articleFS=n;
  document.documentElement.style.setProperty("--wd-fs",n+"px");
  // both mount points (.fs): the head row and Settings → Reading
  for(const b of document.querySelectorAll(".fs [data-fs]")){
    const s=+b.dataset.fs;
    if(!s)b.textContent=n+"px";
    else b.classList.toggle("lim",s<0?n<=FS_MIN:n>=FS_MAX);
  }
  if(moved)for(const f of document.querySelectorAll("iframe.article"))
    f.contentWindow&&f.contentWindow.postMessage({t:"fs",px:n},"*");
  // Debounced inside savePrefs, so holding + costs one PUT and not twenty.
  if(save&&moved)savePrefs();
}
/* Full-text match marking (?hl=). Server-side: the words you searched for come
   back already wrapped in <mark class="wu-hl">, so nothing walks the article
   here — no mark.js, no DOM pass, no work at all on the phone that has to
   render it.

   Sent on every search and read only in full-text mode, which is why there is
   no mode branch here: in the other three modes the match IS the headword you
   clicked, and marking it inside its own article would light up every line.

   Default ON, stored NEGATED (hlOff) in state.json for the reason prefs.go
   gives: the zero value has to be the working default. Read before the search
   field is even enabled — loadPrefs settles before loadDicts, which is what
   ungreys the input — so no query can go out under the wrong setting. */
let hlOn=true;
function applyHL(on,save){
  const v=!!on,moved=v!==hlOn;
  hlOn=v;
  $("hlSw").checked=v;
  if(save&&moved)savePrefs();
}
/* Re-run only what the change can alter. Toggling this with a full-text answer
   on screen must repaint it — the marks live in the HTML the server sent, so
   the answer cannot be re-marked without asking again. */
$("hlSw").addEventListener("change",e=>{
  applyHL(e.target.checked,true);
  if($("mode").value==="fts"&&$("q").value.trim())doSearch();
});
applyHL(true,false);
/* §speak surface — read aloud: the gate that loads speak.js on the first selection, and speakCtx, the page's side of it */
/* Read aloud (D148). Off costs nothing: no listener, no fetch, no voice list.
   On, and until a reader first selects text in an article or its headword
   (the <dt> beside the article's shadow root), it costs two
   listeners — speak.js itself, and with it the platform speech engine, is
   fetched by that first selection and never before. After that speak.js owns
   the listening and this gate steps aside.

   Server state like hlOff and for the same reason: a reading habit follows
   the reader to the phone. Stored negated, so the absent key is "on". */
let speakOn=true,speakLoad=null,speakRoot=null,speakPtr="mouse";
const speakCan=()=>"speechSynthesis" in window;
const speakCtx={
  // The dictionary's two languages: what its articles are written in, and
  // what its headwords are. speak.js picks between them by script.
  langs(id){
    const d=dicts.find(x=>x.id===id);
    const g=d&&(d.groups||[]).find(g=>g.f==="lang");
    return {a:(d&&d.articleLang)||"",h:(g&&g.v)||""};
  },
  top(){return $("bar").getBoundingClientRect().bottom},
  // the dictionary's name, for the OS's now-playing panel
  name(id){const d=dicts.find(x=>x.id===id);return d?dictLabel(d):""},
  // ⏭ and Keep reading (D192): mark the unit after a tapped one. A frame
  // finds its own and reports it as a selection; false when there is none.
  step(st){
    if(st.kind==="frame"){
      try{st.frame.contentWindow.postMessage({t:"next"},"*")}catch(_){return false}
      return true;
    }
    const u=window.wuTapNext&&wuTapNext();
    if(!u)return false;
    tapMark(u,st.ptr==="touch");
    return true;
  },
  // ✕: the mark goes
  clear(st){
    if(st.kind==="frame"){try{st.frame.contentWindow.postMessage({t:"unsel"},"*")}catch(_){}}
    else if(window.wuTapClear)wuTapClear();
  }
};
function speakDown(e){
  speakPtr=e.pointerType||"mouse";
  const host=e.composedPath().find(el=>el.classList&&el.classList.contains("article"));
  speakRoot=(host&&host.shadowRoot)||null;
}
function speakSel(){
  if(!speakCan())return;
  // A selection starting in a headword; speak.js decides how far past it may run.
  try{
    const s=document.getSelection(),n=s.rangeCount?s.getRangeAt(0).startContainer:null;
    const el=n&&(n.nodeType===1?n:n.parentElement);
    if(el&&el.closest("details.dict>dl>dt")&&String(s).trim()){speakWake();return}
  }catch(_){}
  if(!speakRoot)return;
  let t="";
  try{t=String(speakRoot.getSelection?speakRoot.getSelection():document.getSelection()).trim()}catch(_){}
  // Safari has no shadow-root selection and flattens the document's to the
  // host; any non-empty selection after a press in an article is enough to
  // fetch the script, which reads the shadow selection properly.
  if(t||!speakRoot.getSelection&&String(document.getSelection()).trim())speakWake();
}
function speakGate(on){
  const f=on?document.addEventListener:document.removeEventListener;
  f.call(document,"pointerdown",speakDown,true);
  f.call(document,"selectionchange",speakSel);
}
function speakWake(){
  if(!speakLoad)speakLoad=new Promise((ok,no)=>{
    const s=document.createElement("script");
    s.src="/assets/speak.js?v={{SPEAKJS}}";
    s.onload=()=>{
      speakGate(false);
      if(window.wuSpeak){window.wuSpeak.on(speakOn,speakCtx,{root:speakRoot,ptr:speakPtr});ok()}
      else no(new Error("speak.js did not load"));
    };
    s.onerror=()=>{s.remove();speakLoad=null;no(new Error("speak.js did not load"))};
    document.head.appendChild(s);
  });
  return speakLoad;
}
function applySpeak(on,save){
  const v=!!on,moved=v!==speakOn;
  speakOn=v;
  $("speakSw").checked=v;
  if(window.wuSpeak)window.wuSpeak.on(v);
  else speakGate(v);
  if(moved)for(const f of document.querySelectorAll("iframe.article"))
    f.contentWindow&&f.contentWindow.postMessage({t:"speak",on:v},"*");
  if(save&&moved)savePrefs();
}
$("speakSw").addEventListener("change",e=>applySpeak(e.target.checked,true));
applySpeak(true,false);
/* §settings state — open automatically, while you type, random word, picker sections; the handlers of their controls */
/* Which sections auto-expand: the first `openN` dictionaries in the user's
   own order that have a result (D142; 1, the default since D144), all of them
   (`openAll`), or the single one that ANSWERS first (D73, `fastFirst`). Three
   fields so that each one's absent key is its default; the menu sets all
   three at once, so no contradictory mix can build up.
   Server state like the two above, not localStorage: it is a reading habit,
   not a property of this browser, so it follows the person across ports and
   hosts. /api/search never learns of it — which section a reader unfolds is a
   property of the reader, not of the answer. */
let orderFirst=true,openN=1,openAll=false;
const openValue=()=>!orderFirst?"fast":openAll?"all":String(openN);
function applyOpen(v,save){
  const before=openValue(),n=parseInt(v,10);
  orderFirst=v!=="fast";openAll=v==="all";openN=n>1?n:1;
  const sel=$("openSel"),now=openValue();
  // a count set by hand in state.json: shown as its own choice, before All,
  // rather than leaving the select blank
  if(![...sel.options].some(o=>o.value===now))sel.add(new Option(now,now),sel.options[sel.length-1]);
  sel.value=now;
  const moved=now!==before;
  if(save&&moved)savePrefs();
  return moved;
}
/* What typing in the search box does (D199 Am. 2): the list of headwords
   that match it under the box, the default, with the search left to Enter or
   a row of that list; or a search of what is typed. Server state like the ones
   above: a habit of the person, not a property of this browser. */
let listWords=true;
function applyType(on,save){
  const v=!!on,moved=v!==listWords;
  listWords=v;
  $("typeSel").value=v?"list":"live";
  if(save&&moved)savePrefs();
}
/* The random word under the empty search box (D202), and where it is drawn
   from while the picker says "All dictionaries": "" the enabled dictionaries,
   "pinned", or "all". Server state, as the switches above. The rest of the
   random word's state is declared here too, so nothing reads it before it
   exists: randWord is the word on show ({word, dict}), randSeq orders the
   draws, randAC cancels the one in flight, randPending holds the line back
   while a draw that opens its word is on its way. */
let randOn=true,randFrom="",randWord=null,randSeq=0,randAC=null,randPending=false;
function applyRand(on,from,save){
  const v=!!on,f=from==="pinned"||from==="all"?from:"";
  const moved=v!==randOn||f!==randFrom;
  randOn=v;randFrom=f;
  $("randSw").checked=v;
  $("randSel").value=f;
  $("randSel").disabled=!v;
  if(moved)randChanged();
  if(save&&moved)savePrefs();
}
/* Which picker sections are hidden, by facet id (D149). Server state like the
   pins, because it describes how this person reads the library, not the
   device. Hiding never drops the group in force: that one option stays in the
   picker until the reader chooses something else, so switching a section off
   cannot silently turn their search into a different one. */
/* Dictionaries whose index job this page is following (runIngest): a
   re-render mid-job draws fresh chips, and a job must not be followed twice.
   Declared up here because renderPanel reads it. */
const following=new Set();
let groupsOff=new Set();
function applyGroupsOff(ids,save){
  const next=new Set(Array.isArray(ids)?ids.filter(x=>typeof x==="string"&&x):[]);
  const moved=next.size!==groupsOff.size||[...next].some(x=>!groupsOff.has(x));
  groupsOff=next;
  if(moved&&dicts.length)refreshDictUI(true);
  if(save&&moved)savePrefs();
}
/* The switches are made from the sections the library yields, so a facet the
   server adds tomorrow gets one with no change here. Rebuilt only when that
   set changes: a click re-renders the picker, and a button replaced under the
   pointer would drop keyboard focus. */
let groupSegKey="";
const CHECK_SVG='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="2.5" y="2.5" width="11" height="11" rx="2.5"/><path class="tick" d="M5.2 8.3l1.9 1.9 3.7-4.2"/></svg>';
/* The random word's die (D202): five pips, drawn, never the ⚄ character,
   whose glyph not every system font has. */
const DIE_SVG='<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><rect x="2.2" y="2.2" width="11.6" height="11.6" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.5"/><g fill="currentColor"><circle cx="5.4" cy="5.4" r="1.1"/><circle cx="10.6" cy="5.4" r="1.1"/><circle cx="8" cy="8" r="1.1"/><circle cx="5.4" cy="10.6" r="1.1"/><circle cx="10.6" cy="10.6" r="1.1"/></g></svg>';
/* Its off switch: a cross in the die's stroke and size. */
const CROSS_SVG='<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M4.8 4.8l6.4 6.4M11.2 4.8l-6.4 6.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
function renderGroupSeg(fs){
  const seg=$("groupSeg"),box=seg.querySelector(".chips"),key=fs.map(f=>f.id+"\t"+f.label).join("\n");
  if(key!==groupSegKey){
    groupSegKey=key;
    seg.querySelectorAll("button").forEach(b=>b.remove());
    for(const f of fs){
      const b=Object.assign(document.createElement("button"),
        {type:"button",className:"act",innerHTML:CHECK_SVG,title:`Offer the ${f.label} groups in the dictionary picker`});
      b.append(f.label);
      b.dataset.f=f.id;
      b.addEventListener("click",()=>{
        const next=new Set(groupsOff);
        next.has(f.id)?next.delete(f.id):next.add(f.id);
        applyGroupsOff([...next],true);
      });
      box.appendChild(b);
    }
  }
  seg.hidden=!fs.length;
  for(const b of seg.querySelectorAll("button"))
    b.setAttribute("aria-pressed",groupsOff.has(b.dataset.f)?"false":"true");
}
/* Re-run on a real change only. A policy control that visibly does nothing
   until the next query reads as broken — and pressing the half that is already
   in force is not a change, so it must not throw the answer away and rebuild
   it identically. */
$("openSel").addEventListener("change",e=>{
  if(applyOpen(e.target.value,true)&&$("q").value.trim())doSearch();
});
applyOpen("1",false);
$("typeSel").addEventListener("change",e=>applyType(e.target.value==="list",true));
$("randSw").addEventListener("change",e=>applyRand(e.target.checked,randFrom,true));
$("randSel").addEventListener("change",e=>applyRand(randOn,e.target.value,true));
applyRand(true,"",false); // drawn on: a library with no stored ui record shows the word
for(const g of document.querySelectorAll(".fs"))g.addEventListener("click",e=>{
  const b=e.target.closest("[data-fs]");if(!b)return;
  const step=+b.dataset.fs;
  applyFS(step?articleFS+step:FS_DEF,true);
});
applyFS(FS_DEF,false);   // paints --wd-fs and the .lim state before any load

/* §userstyles service — the user's article.css in shadow roots and frames (app.css is a link the server writes) */
/* ── the user's global stylesheets ───────────────────────────────────
   Two files the user owns, beside the wudict.toml in effect: app.css for the
   page, article.css for what dictionaries render. The page gets a server
   injected <link> (the USERCSS placeholder in index.html's <head>); this half is the article one,
   which has to reach two surfaces that ordinary document CSS cannot touch.

   Shadow roots: one constructed sheet, adopted by every article. Adopted
   sheets order AFTER a shadow root's own <style>/<link>, so the user wins
   ties against the dictionary; and one replaceSync restyles every article
   already on the page, not just the next one.

   Iframes are separate documents. They get the text baked into their srcdoc
   at creation and a {t:"css"} message for every change after it — the same
   two-step the font size uses, for the same reason.

   frameCSS() prepends the resolved --wd-article-* pair, because those come
   from the APP sheet and custom properties do not cross a document boundary.
   That is why a token override written once is enough for all three surfaces.

   ?style=off drops both halves: a stylesheet is free to hide the very editor
   that would undo it, and the way back must not itself depend on CSS. */
const STYLE_OFF=new URLSearchParams(location.search).get("style")==="off";
let userArticleCSS="";
// Constructable stylesheets are the mechanism; on a browser too old for them
// articles simply keep the dictionary's own styling rather than the page
// failing to script at all.
const userSheet=(()=>{try{return new CSSStyleSheet()}catch(e){return null}})();
/* A bare </style> is not valid CSS anywhere except inside a comment or a
   string, and inside those \/ is a legal escape for /. So this can only ever
   neutralise a sequence that would have ended the frame's <style> early. */
const styleSafe=css=>String(css||"").replace(/<\/(?=style)/gi,"<\\/");
function articleTokens(){
  const cs=getComputedStyle(document.documentElement);
  const v=(n,d)=>(cs.getPropertyValue(n)||"").trim()||d;
  return ":root{--wd-article-bg:"+v("--wd-article-bg","#fff")+
         ";--wd-article-fg:"+v("--wd-article-fg","#1a1a1a")+"}\n";
}
function frameCSS(){return articleTokens()+userArticleCSS}
function pushFrameCSS(){
  const css=frameCSS();
  for(const f of document.querySelectorAll("iframe.article"))
    f.contentWindow&&f.contentWindow.postMessage({t:"css",css},"*");
}
function applyArticleCSS(css){
  userArticleCSS=STYLE_OFF?"":String(css||"");
  // replaceSync drops what it cannot parse rather than throwing, and @import
  // is part of what it drops: the rule is discarded with a console warning
  // from the engine, the rest of the sheet still applies, and nothing is
  // raised here (measured). So an @import written in the Article box takes effect in iframe
  // articles, which are real documents, and not in shadow-root ones; the
  // same is true of @font-face, which a constructed sheet ignores outright
  // while one declared in the App box reaches shadow content. The catch is
  // kept for what replaceSync CAN raise - a sheet already being modified -
  // which is our bug to see, not the user's CSS.
  if(userSheet)try{userSheet.replaceSync(userArticleCSS)}
  catch(e){console.warn("custom article CSS:",e)}
  pushFrameCSS();
}
async function loadUserCSS(){
  if(STYLE_OFF)return;
  try{
    const r=await fetch("/style/article.css");
    if(r.ok)applyArticleCSS(await r.text());
  }catch(e){console.warn("could not load custom article CSS:",e)}
}

/* §bar surface — open all results */
/* Open all results — a view toggle that is deliberately NOT remembered.
   It lives for the page and nothing else: no localStorage, no state.json.
   Persisting it would mean enabling it once on a wide screen and meeting an
   inexplicably different app on a laptop three weeks later, with nothing on
   screen to explain why. Reloading always returns to the default, which stays
   the reader's own "Open" choice in the panel, which IS remembered and works
   at every width; this button is for one deep look at one answer.
   A toggle rather than a one-shot action because the two directions are
   symmetric: expanding is one click, and collapsing again by hand would be
   one click per dictionary. */
let expandAll=false;
function applyExpand(){
  const b=$("expandBtn");
  b.textContent=expandAll?"⊟":"⊞";
  b.title=expandAll?"Close all results":"Open all results";
  b.setAttribute("aria-label",b.title);
  b.setAttribute("aria-pressed",expandAll?"true":"false");
  b.style.color=expandAll?"var(--accent)":"";
}
applyExpand(); // markup ships the default; this keeps JS the single authority
$("expandBtn").onclick=()=>{
  expandAll=!expandAll;
  applyExpand();
  // act on what is already on screen: re-running the search would throw away
  // the results the user is looking at to fetch the same ones again.
  // Deferred sections are excluded: opening one FETCHES it (loadDeferred), so
  // including them here would turn one click into a dozen simultaneous opens —
  // precisely the burst the fan-out cap deferred them to avoid. They stay a
  // per-dictionary decision.
  for(const d of $("out").querySelectorAll("details.dict:not([data-deferred]):not(.noindex)")){
    d.open=expandAll;
    if(expandAll)fillSection(d);
  }
};

/* §theme service — the theme controls: cycling, the Settings segment, the system's scheme */
function cycleTheme(){
  const cur=localStorage.getItem("wudict_theme")||"auto";
  const next=THEMES[(THEMES.indexOf(cur)+1)%THEMES.length];
  lsSet("wudict_theme",next);applyTheme(next);
}
for(const b of document.querySelectorAll(".themeBtn"))b.onclick=cycleTheme;
$("themeSeg").addEventListener("click",e=>{
  const t=e.target.closest("button")?.dataset.t;
  if(THEMES.includes(t)){lsSet("wudict_theme",t);applyTheme(t)}
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change",syncAutoDark);
applyTheme(localStorage.getItem("wudict_theme")||"auto");

/* §dicts state — the dictionary list: labels, load phases, boot screen, notices */
/* ── dictionaries ──────────────────────────────────────────────────── */
/* The dictionary's own label, and the one shown: the user's title for it when
   they gave one. */
function ownLabel(d){return d.name||d.path.split(/[\\/]/).pop()}
function dictLabel(d){return titles.get(d.id)||ownLabel(d)}
/* The title as the server stores it (prefs.go, userTitle). */
function cleanTitle(s){
  const t=String(s).replace(/[\s\u0085]/g," ").replace(/[\u0000-\u001f\u007f-\u009f]/g,"").replace(/ +/g," ").trim();
  return [...t].slice(0,200).join("").trim();
}
/* A DSL [ref dict="..."] names another dictionary by its #NAME, which is what
   ownLabel shows, so the name is matched against the label as well as the
   stored name - a dictionary whose file carries no #NAME is known here by its
   file name and can be pointed at by it. Case- and space-insensitive, because
   an author types the name by hand into the markup. null when nothing matches:
   the caller then searches EVERYTHING rather than silently falling back to the
   dictionary the link came from, which is the one place it certainly is not. */
function dictIDByName(name){
  const k=String(name||"").trim().toLowerCase().replace(/\s+/g," ");
  if(!k)return null;
  for(const d of dicts){
    for(const c of [d.name,ownLabel(d)]){
      if(c&&String(c).trim().toLowerCase().replace(/\s+/g," ")===k)return d.id;
    }
  }
  return null;
}

/* Readiness (D30). An empty `dicts` must never be read as "you disabled them
   all" while it may only mean "still loading": the server serves this page
   only when the registry is non-empty (handleIndex falls back to /setup
   otherwise), so here an empty list ALWAYS means "not ready yet".
     boot    — nothing usable: form inert, spinner, no warnings of any kind
     partial — ≥1 dictionary in: fully interactive, more still arriving
     ready   — the list is complete
     failed  — the stream broke: interactive anyway, with a retry
   Only partial/ready may say anything about what the user has disabled. */
let phase="boot",dictTotal=0,staleSearch=false;
/* Whether the last search's dictionaries came FROM the list ("all" or a
   group) rather than naming one: only such a search can be made incomplete by
   a list still loading, or wrong by a list that has changed since. */
let lastFromList=false;
/* The widening a search deferred for the list (doSearch), handed to its re-run
   by loadDicts and to nothing else: a query typed in between drops it. With
   the reason the search had been scoped (scopeNote). */
let staleWidened=null,staleWidenWhy="";
function setPhase(p){
  if(phase===p)return;
  const wasBoot=phase==="boot";
  phase=p;
  const busy=p==="boot";
  for(const id of["q","mode","dict"])$(id).disabled=busy;
  $("frm").setAttribute("aria-busy",busy?"true":"false");
  if(busy){startBootScreen();return}
  stopBootScreen();
  /* A disabled input cannot hold focus (autofocus no-ops), so hand it back
     the moment it can take it — the user should be able to just type.

     Every device, deliberately, and NOT gated on a pointer the way the
     mid-session focus below is. Focusing an element does not summon a soft
     keyboard on its own: mobile browsers and Android WebView place the caret
     and stop there, because raising the IME wants a user gesture. So this
     costs a touch user nothing, and it is the signal a host shell can read to
     decide the keyboard question for itself — which is a platform concern and
     stays out of this file (D54).

     Two conditions, and they carry the whole rule. `activeElement===body`
     means the user has not already gone somewhere else during the load, and
     an empty field means there is nothing on screen to read: a deep link that
     arrived carrying ?q= has its answer coming and must not be retyped. */
  if(wasBoot&&document.activeElement===document.body&&!$("q").value)$("q").focus();
}

/* Waiting messages. Cook Ding (庖丁解牛) — the cook whose blade never dulls
   because he cuts with the grain — is the canonical wúwéi parable, so the
   kitchen is this app's own metaphor rather than borrowed whimsy. Fixed
   order, so repeat launches feel the same, and nothing here promises
   imminence: the honest progress signal is the "N of M ready" counter beside
   it. The spinner is deliberately indeterminate — per-dictionary cost varies
   by orders of magnitude (cold MDX ~180 ms, cold SLOB ~1 s), so a progress
   bar would be guessing while the counter cannot. */
const BOOT_MSGS=["Warming up the wok…","Stir-frying the dictionaries…",
  "Chopping headwords, with the grain…","Letting the definitions marinate…",
  "Tasting for seasoning…"];
let bootTimer=null,bootIdx=0;
function paintBoot(){
  $("out").innerHTML=`<div class="empty boot"><span class="spin big"></span><p>${BOOT_MSGS[bootIdx]}</p></div>`;
}
function startBootScreen(){
  if(bootTimer)return;
  bootIdx=0;paintBoot();
  bootTimer=setInterval(()=>{bootIdx=(bootIdx+1)%BOOT_MSGS.length;paintBoot()},3500);
}
function stopBootScreen(){
  if(bootTimer){clearInterval(bootTimer);bootTimer=null}
  if($("out").querySelector(".boot"))$("out").innerHTML="";
}
/* Dictionaries too large to open on this system (the row's tooLarge): its
   text unpacks past the reader's limit, or past the free space to hold it.
   The panel row says so too, but nothing leads there. Said once, until
   dismissed. A dismissal is per browser and lasts while the dictionary keeps
   failing: by id, not by message, because the free space a message quotes
   changes between starts; and dropped once the dictionary opens, so a later
   failure is reported again. */
const DISMISSED_KEY="wudict_dismissed";
function showTooLarge(){
  const big=new Set(dicts.filter(d=>d.tooLarge&&d.error).map(d=>d.id));
  const saved=loadJSON(DISMISSED_KEY,[]);
  const gone=(Array.isArray(saved)?saved:[]).filter(id=>big.has(id));
  if(gone.length!==(Array.isArray(saved)?saved.length:0))saveDismissed(gone);
  const show=dicts.filter(d=>big.has(d.id)&&!gone.includes(d.id));
  $("noticeMsg").innerHTML=show.map(d=>
    `<p>⚠ Could not open <b>${esc(dictLabel(d))}</b>: ${esc(d.error)}</p>`).join("");
  $("notice").hidden=!show.length;
}
function saveDismissed(ids){try{localStorage.setItem(DISMISSED_KEY,JSON.stringify(ids))}catch(_){}}
$("noticeClose").addEventListener("click",()=>{
  saveDismissed(dicts.filter(d=>d.tooLarge&&d.error).map(d=>d.id));
  $("notice").hidden=true;
});
/* The rows that have kept the list waiting 10 s or more, from the stream's
   "busy" frames (D169), with what each open is doing. Indexing on first open
   is the one long wait with a known end, and a file pays it once. */
let dictsBusy=[];
function busyText(b){
  const unpack=b.phase==="unpacking";
  if(!unpack&&b.phase!=="indexing")return `Opening ${b.name}`;
  const done=b.done||0,unit=unpack?mb:n=>n.toLocaleString();
  const what=!done&&!b.total?""
    :(b.total?`${unit(done)} of ${unpack?"about ":""}${unit(b.total)}`:unit(done))+(unpack?" unpacked":" entries");
  return `Indexing ${b.name}, needed once`+(what?": "+what:"");
}
/* the honest progress line: a count, never a percentage */
function readyCount(){
  if(!dictTotal)return "Looking for dictionaries…";
  const n=`Loading dictionaries — ${dicts.length} of ${dictTotal} ready…`;
  return dictsBusy.length?n+" "+dictsBusy.map(busyText).join("; "):n;
}
function bootFailed(msg){
  setPhase("failed");
  clearStatus("load");
  $("out").innerHTML=`<div class="empty"><p>⚠ Could not load your dictionaries.</p>`+
    `<p>${esc(msg||"unknown error")}</p>`+
    `<p><button type="button" class="btn" id="retryBtn">Try again</button></p></div>`;
}
$("out").addEventListener("click",e=>{if(e.target.id==="retryBtn")loadDicts()});

/* §results surface — opening and closing a result section: the scroll corrections */
/* Two asymmetric corrections, because opening and closing fail differently.
   Scrolling every opened section to the top would be wrong: the summary you
   clicked does not move when a section expands, so your eye's anchor is
   already perfect, and opening a SECOND dictionary is nearly always an act of
   comparison — yanking the page would take the one you were reading off screen
   and turn comparison into replacement. It would also fire once per dictionary
   under expand-all (D35).

   OPEN needs help only when the section sits so low that its content unfolds
   entirely below the fold: you asked to see something and saw nothing.
   CLOSE needs help not to vanish — D37's sticky header means a section can
   be collapsed from 3000px inside it, after which the
   document shrinks, the browser clamps the scroll position, and you land
   somewhere arbitrary. Returning to the row you just closed is not taking
   control away, it is honouring the place you were still standing in.

   Both corrections scroll UP, which brings the auto-hidden bar back, so they
   aim at --barh (via scroll-margin-top) rather than the momentarily-zero
   --stick. */
const lessMotion=matchMedia("(prefers-reduced-motion: reduce)");
$("out").addEventListener("click",e=>{
  const sum=e.target.closest("details.dict:not(.noindex)>summary");
  if(!sum)return; // the no-index group is not an answer: opening it decides nothing
  // these live inside the summary, run their own handlers and preventDefault
  // the toggle — but not before this listener, which is nearer the target
  if(e.target.closest(".more,.upgrade,.mnav,.fbtn"))return;
  const det=sum.parentElement,opening=!det.open; // the toggle lands after us
  // The walk follows attention: it belongs to the section being read, and one
  // section at a time is also why nothing is counted for the other 154.
  if(opening){fillSection(det);if(markedAnswer)navAttach(det)}else if(det===navDet)navDetach();
  openedIdx=-1; // the user decided; no arrival may take the slot back (D73)
  clearTimeout(barrier);barrier=null; // nor may the deadline, mid-hold (D142)
  requestAnimationFrame(()=>{  // measure the section at its new height
    const top=det.getBoundingClientRect().top;
    const need=opening?top>innerHeight*0.5:top<$("bar").offsetHeight;
    if(need){
      det.scrollIntoView({block:"start",behavior:lessMotion.matches?"auto":"smooth"});
    }
  });
});

/* §picker surface — the dictionary picker: facets, groups, refreshDictUI */
/* Rebuilding the dropdown and the panel is O(all dictionaries) — renderPanel
   throws its whole list away and rebuilds it — so streamed rows coalesce into
   one repaint instead of ~100 of them. */
/* The groups the picker offers above the names, assembled from the per-row
   memberships the server derived (internal/facet). The client holds no
   taxonomy at all: a row says which group it is in, what to head that group
   with and what to call it, and this only counts and orders.

   One suppression: a group holding EVERY dictionary is "All dictionaries"
   under another name, so it is dropped, and a facet left with no groups goes
   with it. A group of one is kept - "the one Oxford I have" is a choice the
   user may have written into groups.ini on purpose (D162).

   The counts are over every member, disabled or not, for the same reason
   "All dictionaries" does not say "97 of 105": the groups are facts about
   the collection, and the off switch is applied when the search is run, not
   when the menu is drawn. */
function facetGroups(){
  if(!dictsSettled)return []; // mid-stream counts would be wrong, then change
  const byF=new Map(),total=dicts.length;
  for(const d of dicts)for(const g of d.groups||[]){
    let f=byF.get(g.f);
    if(!f){f={id:g.f,label:g.fl,fo:g.fo,vals:new Map()};byF.set(g.f,f)}
    const v=f.vals.get(g.v);
    if(v)v.n++;else f.vals.set(g.v,{id:g.v,label:g.vl,n:1});
  }
  return [...byF.values()].sort((a,b)=>a.fo-b.fo)
    .map(f=>({id:f.id,label:f.label,
      values:[...f.vals.values()].filter(v=>v.n<total)
        .sort((a,b)=>b.n-a.n||collate(a.label,b.label))}))
    .filter(f=>f.values.length);
}
let refreshTimer=null;
function refreshDictUI(now){
  clearTimeout(refreshTimer);
  if(!now){refreshTimer=setTimeout(()=>refreshDictUI(true),120);return}
  dicts.sort((a,b)=>collate(dictLabel(a),dictLabel(b)));
  // The live value first, then the remembered one. They say the same thing
  // until a rebuild has just dropped the option that held it — a rescan
  // replaces the whole list row by row, and a group is only counted once the
  // last row is in — and then only the remembered one still names the choice.
  const sel=$("dict"),saved=localStorage.getItem("wudict_dict");
  const prev=sel.value&&sel.value!=="all"?sel.value:(saved||sel.value||"all");
  const pend=sel.selectedOptions[0]?.dataset.pending?sel.selectedOptions[0]:null; // selectDict
  sel.innerHTML='<option value="all">All dictionaries</option>';
  /* The menu lists the panel's order (D166): the pinned first, nearest the
     top of the menu where a reach is shortest, then the groups, then every
     other dictionary A–Z. */
  const ord=orderedDicts(),np=ord.findIndex(d=>!pinned.has(d.id)),
    pins=np<0?ord:ord.slice(0,np),rest=np<0?[]:ord.slice(np);
  const addDicts=(host,list)=>{
    for(const d of list){
      const o=document.createElement("option");
      o.value=d.id;o.textContent=dictLabel(d);
      host.appendChild(o);
    }
  };
  if(pins.length)addDicts(sel.appendChild(Object.assign(document.createElement("optgroup"),{label:"Pinned"})),pins);
  /* <optgroup> and nothing more: the heading is the facet and is NOT
     selectable, which is exactly the required behaviour for a section label,
     and every row under it is an ordinary <option> the native picker already
     knows how to search, key through and announce. A custom listbox would
     have had to re-implement all of that to gain a collapse this list is too
     short to need. */
  const all=facetGroups();
  renderGroupSeg(all);
  // A hidden section keeps only the group in force, if it is one of its own.
  const groups=all.map(f=>groupsOff.has(f.id)?{...f,values:f.values.filter(v=>"g:"+f.id+":"+v.id===prev)}:f)
    .filter(f=>f.values.length);
  for(const f of groups){
    const og=document.createElement("optgroup");
    og.label=f.label;
    for(const v of f.values){
      const o=document.createElement("option");
      o.value="g:"+f.id+":"+v.id;
      o.textContent=`${v.label} (${v.n})`;
      // The chip has room for the name, not for the tally: it says which
      // scope is in force, and the count is a property of the menu.
      o.dataset.label=v.label;
      og.appendChild(o);
    }
    sel.appendChild(og);
  }
  // The rest of the library last, and under a heading only when there is
  // something above it to be distinguished from: the groups are scrolled PAST
  // once, the names are scrolled THROUGH looking for one.
  if(rest.length)addDicts(groups.length||pins.length
    ?sel.appendChild(Object.assign(document.createElement("optgroup"),{label:"Dictionaries"}))
    :sel,rest);
  if([...sel.options].some(o=>o.value===prev))sel.value=prev;
  // a link's dictionary whose row is still on its way keeps its placeholder;
  // once the list is complete, a row that never came is not there to choose
  else if(pend&&!dictsSettled){sel.appendChild(pend);sel.value=prev}
  syncChips(); // the option list just changed under the chip
  renderPanel();
}

/* groups.ini lines or items the server skipped - an invalid regex, a line with
   no "=" - mark the way to the editor, on the Settings button and on its row. */
function groupsTrouble(n){
  const what=n?`groups.ini: ${n===1?"1 problem":n+" problems"} - open Edit groups…`:"";
  $("groupsWarn").hidden=!n;$("groupsWarn").title=what;
  const a=$("groupsLink");
  a.classList.toggle("warn",!!n);
  a.title=n?what:"Choose the groups the dictionary picker offers";
  a.querySelector(".sl").textContent=n?`Edit groups… (${n})`:"Edit groups…";
}

/* §dicts state — /api/dicts: the cached list and loadDicts */
/* The last complete /api/dicts answer and its validator (the `end` frame's
   etag), so a load draws the list at once and only asks whether it changed.
   Per browser and disposable: the server owns the list, a 304 vouches for
   this copy, and anything unreadable here is simply no copy. An answer the
   server offered no validator for (a row with an error or a running job) is
   not kept. */
const DICTS_KEY="wudict_dicts";
function readDictCache(){
  try{
    const c=JSON.parse(localStorage.getItem(DICTS_KEY));
    return c&&c.v===1&&c.etag&&Array.isArray(c.rows)&&c.rows.length?c:null;
  }catch(e){return null}
}
function writeDictCache(etag,rows,gp){
  try{
    if(etag)localStorage.setItem(DICTS_KEY,JSON.stringify({v:1,etag,gp,rows}));
    else localStorage.removeItem(DICTS_KEY);
  }catch(e){
    // a full store must not leave the previous copy to be vouched for
    try{localStorage.removeItem(DICTS_KEY)}catch(_){}
  }
}
/* What a search over the list depends on: which dictionaries, which modes
   each can answer, and which groups each is in. A revalidation that changes
   only sizes or paths leaves an answer on screen as true as it was. */
const listShape=()=>dicts.map(d=>d.id+":"+JSON.stringify(d.caps)+":"+JSON.stringify(d.groups||[])).sort().join();

/* Consumes the /api/dicts NDJSON stream, so search unblocks on the FIRST
   dictionary rather than the last one. Never throws: a failure here must
   still leave the user with a usable page.

   opts.etag revalidates a list already on screen (bootFromCache): nothing
   changes until the whole answer is in, then everything at once, and a 304
   changes nothing at all. opts.silent loads under an answer the page gave
   before the list (bootEarly), where a loading line would describe nothing
   the reader is waiting for.

   Resolves true when the list on screen is the server's (a 304, or a whole
   answer), false when it could not be had. */
async function loadDicts(rescan,opts={}){
  // A rescan happens in an app that already works — it must not black the UI
  // out. Only the first load (or a retry after a failure) blocks.
  const blocking=phase==="boot"||phase==="failed";
  const quiet=!!opts.etag;
  // A first load has no groups to show until the last row has resolved. A
  // RESCAN keeps the ones it has: the list on screen is already the previous
  // one being replaced row by row, and blanking the groups under it would
  // drop a group the user currently has selected.
  if(blocking)dictsSettled=false;
  if(blocking){setPhase("boot");startBootScreen();dictTotal=0;setStatus(esc(readyCount()),"load")}
  else if(!quiet&&!opts.silent)setStatus('<span class="spin"></span>Loading dictionaries…',"load");
  const rows=[],seen=new Set();
  let published=false,sawBegin=false,tag="",gp=0;
  if(!quiet)dictsBusy=[]; // a quiet load shows nothing, so it owns none of it
  // a rescan keeps its own line: the page works meanwhile, so no count
  const rescanLine=()=>'<span class="spin"></span>Loading dictionaries…'+
    (dictsBusy.length?" "+esc(dictsBusy.map(busyText).join("; ")):"");
  // "begin" costs the server no opens at all, so its absence means the server
  // is not answering — never leave the form inert waiting on a hang. Under an
  // early answer (silent) the answer stays: only the list is reported missing.
  const failed=msg=>{
    if(blocking)bootFailed(msg);
    else if(opts.silent){setPhase("failed");syncPanelHeader();setStatus("⚠ Could not load your dictionaries: "+esc(msg),"dicts")}
    else setStatus("⚠ "+esc(msg));
  };
  const watchdog=blocking||opts.silent?setTimeout(()=>{if(!sawBegin)failed("the server is not responding")},20000):null;
  try{
    const fresh=await fetchStream(rescan?"/api/rescan":"/api/dicts",msg=>{
      if(msg.t==="begin"){
        sawBegin=true;gp=msg.groupsProblems||0;
        groupsTrouble(gp);
        if(quiet)return;
        dictTotal=msg.total||0;
        if(blocking)setStatus(esc(readyCount()),"load");
      }else if(msg.t==="busy"){
        if(quiet)return;
        // a frame sent just before a row landed can follow that row
        dictsBusy=(msg.busy||[]).filter(b=>b&&!seen.has(b.id));
        if(blocking)setStatus(esc(readyCount()),"load");
        else if(!opts.silent)setStatus(rescanLine(),"load");
      }else if(msg.t==="dict"&&msg.dict){
        rows.push(msg.dict);
        if(quiet)return;
        seen.add(msg.dict.id);
        const wasBusy=dictsBusy.length;
        dictsBusy=dictsBusy.filter(b=>b.id!==msg.dict.id);
        if(!blocking&&!opts.silent&&wasBusy!==dictsBusy.length)setStatus(rescanLine(),"load");
        if(!published){
          // swap the old list out only now: a rescan keeps showing the
          // previous dictionaries until replacements start arriving
          published=true;dicts=rows;
          // a slow stream beat the watchdog: take its notice down, not an answer
          if(phase==="failed"&&$("retryBtn"))$("out").innerHTML="";
          setPhase("partial");
        }
        if(blocking)setStatus(esc(readyCount()),"load");
        refreshDictUI();
      }else if(msg.t==="end")tag=msg.etag||"";
    },null,opts.etag);
    if(!fresh)return true; // 304: the list on screen is the list
  }catch(err){
    failed(err.message);
    return false;
  }finally{
    clearTimeout(watchdog);
    if(!quiet)dictsBusy=[];
  }
  const shape=quiet&&listShape();
  dicts=rows;dictTotal=rows.length;
  writeDictCache(tag,rows,gp);
  // normalize the saved preference order to the current dictionary set
  // (newly-added dicts take their A→Z place, removed ones drop). ONLY on the
  // complete set — doing it mid-stream would drop the ids that had not
  // arrived yet.
  setOrder(orderedIds());savePrefs(true);
  dictsSettled=true; // every row is in; the groups can be counted
  refreshDictUI(true);
  showTooLarge();
  setPhase("ready");
  clearStatus("load");clearStatus("dicts");
  // a search run against a half-loaded list is now answerable in full
  if(staleSearch&&lastQuery){staleSearch=false;widenedFrom=staleWidened;widenedWhy=staleWidenWhy;doSearch()}
  // and one run against the kept list, if the list it searched has changed
  else if(quiet&&lastFromList&&lastQuery&&listShape()!==shape)doSearch();
  return true;
}
/* §panel surface — the dictionary list in the panel: order, pins, A-Z, master switch, reindex line */
/* Changing the order (D166 Am. 1). The pin says WHETHER a dictionary leads
   the list and adds it after the other pinned ones, so pinning never changes
   which dictionary answers first; to-top makes one first, pinning it if it
   is not; ▲ ▼ and the drag move one among the pinned. Each result is one
   action, so where a new pin lands is not a setting. Nothing moves an
   unpinned dictionary: its place is its title's. Each change redraws the
   picker with the panel, because the two list one order. */
function orderChanged(){savePrefs();refreshDictUI(true)}
function pinDict(id,on){
  const ids=orderedIds().filter(x=>x!==id);
  if(on)ids.splice(ids.filter(x=>pinned.has(x)).length,0,id);
  on?pinned.add(id):pinned.delete(id);
  setOrder(ids);orderChanged();
}
function topDict(id){
  pinned.add(id);
  setOrder([id,...orderedIds().filter(x=>x!==id)]);orderChanged();
}
// One step within the pinned dictionaries, never across the A–Z line.
function moveDict(id,step){
  const ids=orderedIds(),i=ids.indexOf(id),j=i+step;
  if(i<0||j<0||!pinned.has(id)||!pinned.has(ids[j]))return;
  [ids[i],ids[j]]=[ids[j],ids[i]];
  setOrder(ids);orderChanged();
}
/* Unpinning every dictionary this page can see. One on a drive that is away
   keeps its pin: the page speaks only for the dictionaries it lists, as
   every save does (prefs.go, merge). */
function unpinAll(){
  for(const d of dicts)pinned.delete(d.id);
  setOrder(orderedIds());orderChanged();
}
function pinnedShown(){return dicts.filter(d=>pinned.has(d.id))}
function toggleDict(id){
  disabled.has(id)?disabled.delete(id):disabled.add(id);
  savePrefs();renderPanel();
}
/* Master switch: mixed → all, all → none, none → all (the Finder/Gmail
   convention — from a mixed state the useful move is always "select all").
   It only ever changes which dictionaries "All dictionaries" searches; it
   never touches a dictionary or its files. */
function setAllEnabled(on){
  for(const d of scopeDicts())on?disabled.delete(d.id):disabled.add(d.id);
  savePrefs();renderPanel();
}
/* A–Z unpins everything, so it is offered while something is pinned, and not
   over a filtered list, which would hide some of what it unpins. Its question
   goes with it. */
function syncAZ(){
  const off=!pinnedShown().length||!!findWords().length;
  $("azBtn").hidden=off;
  if(off)askAZ(false);
}
function askAZ(open){
  layersChanged();
  const box=$("azAsk"),btn=$("azBtn");
  btn.setAttribute("aria-expanded",open?"true":"false");
  const p=open?pinnedShown():[];
  if(!p.length){box.hidden=true;box.textContent="";btn.setAttribute("aria-expanded","false");return}
  /* One pinned dictionary is named, and has no order among the pinned to
     lose. The question describes both buttons, so a screen reader that lands
     on cancel reads what it cancels. */
  box.innerHTML=`<span id="azText">`+(p.length===1?`<b>Unpin ${esc(dictLabel(p[0]))}?</b> The list becomes A–Z.`
    :`<b>Unpin all ${p.length}?</b> The list becomes A–Z. The order of the pinned dictionaries is lost.`)+
    `</span><br><button type="button" class="azgo" aria-describedby="azText">${p.length===1?"Unpin":"Unpin all"}</button>`+
    `<button type="button" class="rmno" aria-label="Cancel" aria-describedby="azText">↩ cancel</button>`;
  box.hidden=false;
  box.querySelector(".rmno").focus({preventScroll:true});
}
$("azBtn").addEventListener("click",()=>askAZ($("azAsk").hidden));
$("azAsk").addEventListener("click",e=>{
  // the button that was pressed is gone with the pins: focus goes to the field
  if(e.target.closest(".azgo")){askAZ(false);unpinAll();if(!TAPS)$("panelFind").focus();return}
  if(e.target.closest(".rmno")){askAZ(false);$("azBtn").focus({preventScroll:true})}
});
function syncPanelHeader(){
  syncAZ();
  const scope=scopeDicts(),filtered=scope!==dicts,
    total=scope.length,on=scope.filter(d=>!disabled.has(d.id)).length;
  const box=$("enAll");
  box.checked=total>0&&on===total;
  box.indeterminate=on>0&&on<total;
  box.disabled=total===0;
  const shown=filtered?" shown":"",
    label=on===total?`All dictionaries${shown} are searched`:
    on===0?`No dictionaries${shown} are searched`:`${on} of ${total} dictionaries${shown} are searched`;
  // an empty list before the stream finishes is "not here yet", not "none" —
  // the panel must not contradict the boot screen (D30)
  $("enAllLabel").textContent=!total?
      (filtered?"None shown":phase==="failed"?"Could not load":dictsSettled?"No dictionaries":"Still loading…"):
    on===total?"All enabled":on===0?"None enabled":`${on} of ${total} enabled`;
  box.title=label;
  box.setAttribute("aria-label",`Enable all dictionaries${shown}`);
  renderReindex();
}
/* The Rebuild line (server/reindex.go): one line, shown only while some
   dictionary is outdated or a rebuild is running. Nothing here starts on its
   own - an upgrade that changes indexing only makes the line appear. The job
   lives on the server, so the page just follows it: a reload or an Android
   rotation mid-rebuild picks it up again from the poll. */
let reindexSt=null,reindexTimer=0,reindexStopping=false;
function renderReindex(){
  const box=$("reindexLine"),st=reindexSt,n=dicts.filter(d=>d.outdated).length;
  renderRebuildNote(n); // first: a running job takes the main screen's offer down
  if(st&&st.running){
    const at=Math.min(st.done+1,st.total),
      pct=st.currentTotal?` ${Math.min(100,Math.floor(st.currentDone/st.currentTotal*100))}%`:"";
    box.innerHTML=`<p><span class="spin"></span>Rebuilding ${at} of ${st.total}`+
      (st.current?` · ${esc(st.current)}${pct}`:"")+"</p>"+
      (reindexStopping?"<p class=\"cost\">Stopping after this dictionary…</p>":
        '<p><button type="button" class="btn" id="reindexStop">Stop</button></p>');
    box.hidden=false;return;
  }
  const failed=st&&st.failed||[];
  if(!n&&!failed.length){box.hidden=true;box.innerHTML="";return}
  box.innerHTML=(n?`<p>${rebuildWhat(n)} `+
      '<button type="button" class="btn go" id="reindexGo">Rebuild</button></p>'+
      '<p class="cost">Search keeps working meanwhile</p>':"")+
    (failed.length?'<p>Could not rebuild: '+failed.map(esc).join("; ")+"</p>":"");
  box.hidden=false;
}
/* What the offer says (D211): how many, and the size of what is rebuilt, the
   one figure that predicts how long it takes. The cause - wudict was updated,
   or a dictionary's files changed - is the reader's to know only when the app
   saw the version change; "outdated" alone reads as the reader's fault. */
function rebuildWhat(n){
  const size=dicts.filter(d=>d.outdated).reduce((s,d)=>s+(d.dbSize||0),0);
  return `${n} ${n===1?"dictionary needs":"dictionaries need"} rebuilding`+(size?` · ${mb(size)}`:"");
}
/* The same offer on the main screen, once per version of the app: an update
   is when indexes go out of date, and a reader who never opens the panel
   would never hear of it. Rebuild or Later both end it for this version;
   the line in the panel stays until the work is done. */
const APP_VER=(document.querySelector(".appabout .ver")||{}).textContent||"",
  VER_KEY="wudict_ver",REBUILD_SEEN_KEY="wudict_rebuild_seen";
const verBefore=(()=>{
  try{const p=localStorage.getItem(VER_KEY);localStorage.setItem(VER_KEY,APP_VER);return p}catch(_){return null}
})();
function rebuildSeen(){try{return localStorage.getItem(REBUILD_SEEN_KEY)===APP_VER}catch(_){return false}}
function setRebuildSeen(){try{localStorage.setItem(REBUILD_SEEN_KEY,APP_VER)}catch(_){}}
function renderRebuildNote(n){
  const box=$("rebuildNote"),st=reindexSt;
  if(!n||!dictsSettled||(st&&st.running)||rebuildSeen()){box.hidden=true;box.innerHTML="";return}
  const updated=verBefore&&verBefore!==APP_VER?`wudict was updated to ${esc(APP_VER)}. `:"";
  box.innerHTML=`<p>${updated}${rebuildWhat(n)}. Search keeps working meanwhile.</p>`+
    '<p><button type="button" class="btn go" id="rebuildGo">Rebuild</button>'+
    '<button type="button" class="btn" id="rebuildLater">Later</button></p>';
  box.hidden=false;
}
$("rebuildNote").addEventListener("click",e=>{
  if(e.target.id==="rebuildLater"){setRebuildSeen();renderRebuildNote(0);return}
  if(e.target.id!=="rebuildGo")return;
  setRebuildSeen();renderRebuildNote(0);
  startReindex(null);
});
function pollReindex(){
  clearTimeout(reindexTimer);
  reindexTimer=setTimeout(async()=>{
    let st=null;
    try{const r=await fetch("/api/reindex");if(r.ok)st=await r.json()}catch(_){}
    if(!st){pollReindex();return} // a missed poll is not the end of the job
    reindexSt=st;
    if(st.running){renderReindex();pollReindex();return}
    reindexStopping=false;
    const ok=st.done-(st.failed||[]).length;
    setStatus((st.failed&&st.failed.length?"":"✓ ")+`rebuilt ${ok} of ${st.total} `+
      (st.total===1?"dictionary":"dictionaries")+(st.canceled?" — stopped":""));
    await loadDicts();
    renderReindex();
  },1000);
}
$("reindexLine").addEventListener("click",async e=>{
  if(e.target.id==="reindexStop"){
    reindexStopping=true;renderReindex();
    fetch("/api/reindex",{method:"DELETE"}).catch(()=>{});
    return;
  }
  if(e.target.id!=="reindexGo")return;
  setRebuildSeen(); // the main screen's copy of the offer has been answered
  startReindex(e.target);
});
async function startReindex(btn){
  if(btn)btn.disabled=true;
  try{
    const r=await fetch("/api/reindex",{method:"POST"});
    if(!r.ok)throw new Error("HTTP "+r.status);
    reindexSt=await r.json();reindexStopping=false;
  }catch(err){if(btn)btn.disabled=false;setStatus("Could not start the rebuild — "+esc(err.message));return}
  if(reindexSt.running){
    renderReindex();pollReindex();
    // from the main screen the progress is in the panel; say so where the reader is
    if(!btn)setStatus(`<span class="spin"></span>Rebuilding ${reindexSt.total} `+
      (reindexSt.total===1?"dictionary":"dictionaries")+" · progress in ☰","reindex");
  }
  else loadDicts(); // nothing was outdated any more: the list was behind
}
fetch("/api/reindex").then(r=>r.ok?r.json():null).then(st=>{
  if(st&&st.running){reindexSt=st;renderReindex();pollReindex()}
}).catch(()=>{});
// clicking an indeterminate checkbox sets checked=true, so "mixed → all"
// needs no special case.
$("enAll").addEventListener("change",e=>setAllEnabled(e.target.checked));
/* §picker surface — the bar's mode and dictionary chips */
/* The narrow-viewport chips, and #q's placeholder. They render the two
   <select>s and nothing more: the selects stay the single source of truth, so
   this never has to be consulted before reading a value — only called after
   one changes.

   Every chip keeps its mode's word: the words the mode dropdown, the
   per-dictionary switch and the result summaries all use, so a chip never
   names a mode differently from the rest of the page. */
/* The user-facing name of each index switch (docs/STYLE.md), shared by the
   switch tooltips, the in-results offer and its collected line. */
const FEAT_NAME={base:"headword index",fts:"full-text index",media:"media pack"};
const MODE_SHORT={prefix:"prefix",exact:"exact",wildcard:"wildcard",fts:"full-text"};
/* #q's placeholder per mode. Each is a query that runs in its mode and also
   reads as a description of it: start… continues, whole stops (wholesale and
   wholesome do not match), *ending matches by the end, word for word is found
   as a phrase inside articles. The chip already names the mode, so this shows
   its use instead. It changes only with the mode, never on its own: a fixed
   text stops being noticed, and the reader's own switch is what brings it
   back. The markup carries the prefix one for the paint before this runs.
   The → is added here and not in the map, so the map stays the queries
   themselves: a glyph with no key reads as drawn by the app, not typed. */
const MODE_HINT={prefix:"start…",exact:"whole",wildcard:"*ending",fts:"word for word"};
function syncChips(){
  const m=$("mode"),d=$("dict");
  $("modeChip").textContent=MODE_SHORT[m.value]||m.value;
  $("q").placeholder="→ "+(MODE_HINT[m.value]||MODE_HINT.prefix);
  $("modeChip").classList.toggle("dflt",m.value==="prefix");
  // No option selected is the default too, not a nameless scope: a saved id
  // is written to .value before /api/dicts has put that option in the list,
  // and assigning an id the <select> does not have yet leaves value "".
  const opt=d.selectedOptions[0],all=!opt||d.value==="all";
  // dataset.label is set on the group rows, whose text carries a count the
  // chip has no room for; a dictionary row has no dataset and reads as before.
  $("dictLbl").textContent=all?"":(opt.dataset.label||opt.text);
  $("dictChip").classList.toggle("dflt",all);
}
/* Picking a dictionary is already a statement that it is about to be searched,
   so its index is demanded on the selection itself and not on the first query
   (D92, /api/demand). Only when there is nothing to re-run: a search of one
   dictionary carries the same demand server-side, so doSearch() would make this
   request redundant. Fire-and-forget - the ingest outlives the response, and
   the chip catches up on the next loadDicts(). */
$("dict").onchange=e=>{const v=e.target.value;lsSet("wudict_dict",v);syncChips();
  if($("q").value.trim())doSearch();
  // One dictionary only. A group would demand an index for every member at
  // once, which is the unbounded auto-index fan-out (docs.local/PERF.md M1)
  // — the single most expensive thing this app can be made to do — triggered
  // by one tap on a menu, before the user has typed anything at all.
  else if(v&&v!=="all"&&!v.startsWith("g:"))fetch("/api/demand?dict="+encodeURIComponent(v),{method:"POST"}).catch(()=>{})};
/* Mode re-runs the search on change, symmetric with #dict: the narrow bar has
   no submit button, so a mode that waited for the next submit would appear to
   do nothing at all. */
$("mode").onchange=()=>{modePref=$("mode").value;savePrefs();syncChips();pickOnce=false;if($("q").value.trim())doSearch()};
syncChips(); // the markup ships empty chips; JS stays the single authority

/* §panel surface — a dictionary card: traits, provenance, renderPanel, drag and drop */
/* provenance: the collapsed line says where the dictionary came from (its
   foreign source + a media companion count); expanding reveals the library
   folder that holds the prepared databases and the full media source paths.
   A dictionary with no source left shows its library folder directly. The
   folder is what a user copies, zips or hands over — so it, not the .db file
   inside it, is the path we show first. Paths are click-to-copy (reusing the
   .path handler). */
function mediaKind(list){
  const f=list[0].toLowerCase();
  if(f.endsWith(".mdd"))return "mdd";
  if(f.endsWith(".zip"))return "zip";
  return "res";
}
/* The traits this dictionary was filed under, derived exactly as the picker's
   sections are (internal/facet, from the row already in hand) — nothing is
   fetched for them and nothing is stored, so a better rule tomorrow refiles
   every card on the next load with nothing to undo. They live inside About
   because that is the card's register for what the dictionary IS, below the
   switches for what is done to it.

   Each one is also a way in: pressing a trait searches every dictionary that
   shares it, which is the picker's grouping reached from the dictionary in hand
   instead of from a menu — and it is how a reader finds out the grouping exists
   at all. A trait the picker does not offer (its group holds every
   dictionary, so selecting it would select the whole list) is rendered as
   plain text: still true, but it leads nowhere "All dictionaries" does not
   already go, and a control that does nothing is worse than no control. */
function traits(d){
  const gs=(d.groups||[]).slice().sort((a,b)=>a.fo-b.fo||a.vl.localeCompare(b.vl));
  if(!gs.length)return "";
  const opts=new Set([...$("dict").options].map(o=>o.value));
  const body=gs.map(g=>{
    const sel="g:"+g.f+":"+g.v;
    const face=`<span class="tk">${esc(g.fl)}</span>${esc(g.vl)}`;
    return opts.has(sel)
      ? `<button class="trait" data-g="${escAttr(sel)}" title="Search every dictionary under &quot;${escAttr(g.vl)}&quot;">${face}</button>`
      : `<span class="trait" title="${escAttr(g.fl)}: ${escAttr(g.vl)}">${face}</span>`;
  }).join("");
  return `<div class="traits">${body}</div>`;
}

function provenance(d){
  /* A row is a PATH with optional annotations around it — not a sentence.
     The row carries the path itself in data-full, so copying reads a value
     instead of reconstructing one from the text on screen, which would put
     the annotations on the clipboard along with the path. */
  const label=(p,o)=>{
    o=o||{};
    return `<div class="prow${o.cls?" "+o.cls:""}">`+
      (o.pre?`<span class="pfx">${esc(o.pre)}</span> `:"")+
      `<span class="path" data-full="${escAttr(p)}" title="Click to copy">${pathHTML(p)}</span>`+
      (o.post?` <span class="pfx">${esc(o.post)}</span>`:"")+
      `</div>`;
  };
  /* A row that names no path at all, so it carries no "Click to copy" and no
     .path affordance: there is nothing to copy. */
  const note=t=>`<div class="prow">${esc(t)}</div>`;
  const base=p=>String(p).split(/[\\/]/).pop()||String(p); // also handles Windows paths
  let head,rows=[],full="";
  if(d.source){
    const ms=d.mediaSrc||[],n=ms.length;
    // Collapsed, the file NAME is what identifies the dictionary; a 60-character
    // absolute path is noise repeated on every card. The full path is one click
    // away in the body (and in the tooltip), which is also the only place it is
    // copiable — the summary itself is the toggle.
    full=d.source;
    // No format prefix here: the meta line above already says "mdx", and the
    // file name that follows ends in ".mdx" — the label restated, two words
    // later, what the thing it labels already says. The prepared branch below
    // keeps its prefix because "prepared" is a state, not a format.
    head=`${esc(base(d.source))}`+
      (n?` <span class="companions">+ ${n} ${mediaKind(ms)}</span>`:"");
    rows.push(label(d.source));
    if(d.folder)rows.push(label(d.folder,{pre:"db:",post:"("+(d.mediaDB?"text.db + media.db + info.txt":"text.db + info.txt")+")"}));
    else if(d.textDB)rows.push(label(d.textDB,{pre:"db:",post:d.mediaDB?"+ media.db":""}));
    for(const m of ms)rows.push(label(m,{cls:"sub"}));
  }else{
    full=d.folder||d.textDB||d.path||"";
    head=`<span class="fmt">library</span>: ${esc(base(full))}`;
    if(full)rows.push(label(full)); // same rule: the full path lives in the body
    if(d.folder)rows.push(note("contains: text.db"+(d.mediaDB?" + media.db":"")+" + info.txt"));
    else if(d.mediaDB)rows.push(label(d.mediaDB,{pre:"media:"}));
  }
  /* Removal lives HERE, at the foot of the file list, and nowhere else.
     Two reasons, and the second is the real one:

     - Alarm has a cost. Danger colouring earns its keep on a control the user
       has chosen to look at; on every card at rest it is a panel that shouts
       at someone who came to switch on full-text search. One disclosure click
       separates the calm list from the loud thing.
     - It is semantically the same object. This summary names exactly what
       Remove deletes — the dictionary file, its companions, the prepared
       folder — so the section title IS the answer to "what would this take?",
       and the buttons below simply choose how much of the list to act on.

     canDelete is the server's answer to "may THIS caller delete?" — yes from
     the machine running wudict, and from a remote browser only when
     ALLOW_REMOTE_DELETE is on. Never a platform test done here: the page does
     not know what it is running on, and must not guess. */
  const canDel=!!(cfgInfo&&cfgInfo.canDelete);
  if(canDel)rows.push(`<div class="rmwrap">${rmTrigger()}</div>`);
  // The flat one-line form has nowhere to put a control, so a card that can be
  // deleted always gets the disclosure - even when the body holds nothing else.
  if(!rows.length)return `<div class="prov1" title="${escAttr(full)}">${head}</div>`;
  return `<details class="prov"><summary title="${escAttr(full)}">${head}</summary>`+
    `<div class="provbody">${rows.join("")}</div></details>`;
}

/* The trigger, in one place: rendered into the file list, and restored there
   when a confirmation is cancelled. */
function rmTrigger(){
  return `<span class="rm" title="Delete this dictionary and its files — permanently, with no undo">🗑 Remove…</span>`;
}
function renderPanel(){
  const el=$("panelList");
  /* Every card is replaced, so the scroll offset has to be carried over by
     hand. Measured on a phone: an ingest that ran for nine minutes ends in a
     loadDicts(), and without this the panel snaps back to the top - throwing
     the reader away from the one dictionary they were watching, at the exact
     moment they were waiting to see it finish. */
  const scroller=el.closest(".panel-scroll"), top=scroller?scroller.scrollTop:0;
  el.innerHTML="";
  const ord=orderedDicts(),np=ord.filter(d=>pinned.has(d.id)).length;
  for(const [i,d] of ord.entries()){
    const off=disabled.has(d.id),pin=pinned.has(d.id);
    // the A–Z line, between the pinned and the rest when there are both
    if(i===np&&np>0)el.appendChild(Object.assign(document.createElement("div"),{className:"pdiv",textContent:"A–Z"}));
    const div=document.createElement("div");div.className="pd"+(off?" off":"");div.dataset.id=d.id;
    div.dataset.find=findKey(d);
    /* Only what varies AND can be changed. exact, prefix and wildcard need
       only the index and cost nothing more, so showing them was decoration;
       full-text and media each cost real disk, so each is a switch.
       Switching is offered only while the SOURCE is on disk — that is what
       makes it reversible, and why none of this needs a confirmation. */
    const hasSource=!!d.source;
    const feats=[
      ["fts","full-text",d.caps?.FTS,d.ftsSize||0],
      ["media","media",!!d.mediaDB,d.mediaSize||0],
    ];
    /* The index itself, first in the run of chips. Two states, because the
       dictionary only has two: "🚀 index" while there is none — it is searched
       the slow way through its own format until there is — and the size once
       there is one. A size rather than a tick: a number is what the reader can
       act on (the word "indexed" stays in the meta line). The done state is
       .locked, so the
       click handler leaves it alone: it is a fact, not a switch. Removing an
       index is Remove… → "index only", which asks first, as deleting should.
       No chip at all when the source is gone — a prepared-only dictionary
       cannot be rebuilt, and dbSize covers it anyway. */
    const indexed=(d.dbSize||0)>0;
    /* What it would cost, on the ABSENT state only. A 2.9 M-entry dictionary
       is a gigabyte of disk and minutes of a phone's battery, and the chip
       that starts that says so first; D99 is the decision that the size be
       shown before it is spent, not after.

       The estimate is calibrated on the user's own corpus, because
       bytes-per-entry runs from 107 to 94 k across real dictionaries, so no
       hard-coded multiplier is honest.
       With nothing to calibrate against it says nothing rather than inventing
       a number.

       It must never be mistaken for the real figure sitting in the .on.locked
       chip next to it, which is a measurement of a file on disk. Hence "est.",
       hence "~", hence plain .feat styling - the estimate is an argument for
       clicking, the size is a fact about what a click already produced. */
    const est=indexed?0:baseIndexBytes(d);
    let caps=indexed
      ? `<span class="feat on locked" title="Indexed: ${mb(d.dbSize)} on disk">${mb(d.dbSize)}</span>`
      : hasSource
        ? `<span class="feat" data-feat="base" title="Not indexed: searched through its own format, slower and with more memory. Click to index${est?` (about ${mb(est)}, estimated from your indexed dictionaries)`:""}.">🚀 index${est?` · est. ~${mb(est)}`:""}</span>`
        : "";
    for(const[key,label,on,bytes]of feats){
      if(key==="media"&&!on&&!d.hasMedia)continue; // nothing to pack
      const size=on&&bytes?" "+mb(bytes):"";
      const what=FEAT_NAME[key];
      /* An archive that carries its own full-text index is searched through
         it (D194): a fact, not a switch - there is nothing of ours to build
         or remove. */
      const own=key==="fts"&&d.ownText;
      /* Without its original files a dictionary's full-text index can still
         be added and removed: it is built from the prepared text and is a
         file of its own (D195). One that lies inside an older text.db
         cannot be taken out, and media needs the files it was packed from. */
      const canToggle=!!d.source||(key==="fts"&&!!d.dbSize&&(!on||!!d.ftsSize));
      // What adding it would cost, said before it is spent (D99).
      const cost=key==="fts"&&!on&&canToggle?ftsAddedBytes([d]):0;
      const tip=own?"Full-text search uses the index this archive carries":
        !canToggle?"Locked: the dictionary files are gone, and this is the only copy":
        (on?"Remove the ":"Add the ")+what+(cost?` (about ${mb(cost)})`:"");
      caps+=`<span class="feat${on?" on":""}${canToggle&&!own?"":" locked"}"`+
        ` data-feat="${key}" data-on="${on?1:0}"`+
        ` title="${tip}">${label}${size}</span>`;
    }
    // "pack media" is offered only when the dictionary actually has packable
    // media, a source to pack it from, and it isn't already packed.
    let acts="";
    if(d.error)acts=`<span class="err">${esc(d.error)}</span>`;
    /* Offered whether or not the index exists yet: browsing IS the index, so
       following this link on an unprepared dictionary is the request to build
       it, and the browse page asks for it and opens the list when it is ready.
       This is the card for one dictionary, so unlike the row above it carries
       the id. */
    else acts=`<a class="browse" href="/browse?dict=${encodeURIComponent(d.id)}" title="Read this dictionary A–Z, page by page"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2.4 3.4a1.2 1.2 0 0 1 1.2-1.2h6.2a1.2 1.2 0 0 1 1.2 1.2v9.2a1.2 1.2 0 0 1-1.2 1.2H3.6a1.2 1.2 0 0 1-1.2-1.2z"/><path d="M11 5h2.6"/><path d="M11 8h2.6"/><path d="M11 11h2.6"/></svg>Browse</a>`;
    /* To-top and the pin are on every card: to-top means first in the list
       wherever it is pressed, and the pin is the one way in or out of the
       pinned list. Both are monochrome SVG, as every icon here is: an emoji
       arrow would be a colour blob on one platform and flat on another.
       ▲ ▼ and the handle exist only where there is a place to choose, among
       the pinned. An outline pin, filled once pinned: a pin predicts the move
       up that a star or a heart would not. */
    div.innerHTML=`<div class="hd">
        ${pin?`<span class="grip" draggable="true" title="Drag to reorder">⠿</span>`:""}
        <b tabindex="0" role="button" title="Search only this dictionary">${esc(dictLabel(d))}</b>
        <span class="ord">
          <button type="button" data-mv="top" title="${pin?"Move to the top":"Pin and move to the top"}" aria-label="Move to the top"${i===0?" disabled":""}><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3.5 2.5h9"/><path d="M8 14V6"/><path d="M4.8 9.2 8 6l3.2 3.2"/></svg></button>
          ${pin?`<button type="button" data-mv="up" title="Move up" aria-label="Move up"${i===0?" disabled":""}>▲</button>
          <button type="button" data-mv="down" title="Move down" aria-label="Move down"${i===np-1?" disabled":""}>▼</button>`:""}
          <button type="button" class="pin" aria-pressed="${pin}" title="${pin?"Unpin":"Pin after the other pinned dictionaries"}" aria-label="Pin ${escAttr(dictLabel(d))}"><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path class="head" d="M6 2h4l-.6 4.2L12 8.5v1H4v-1l2.6-2.3z"/><path d="M8 9.5v4.8"/></svg></button>
        </span>
        <input type="checkbox" class="en" ${off?"":"checked"} title="${off?"Disabled — excluded from All dictionaries":"Enabled"}">
      </div>
      <div class="meta">${esc(d.format||"?")}${d.entries?" · "+d.entries.toLocaleString()+" entries":""}${d.dbSize?" · indexed":""}</div>
      <div>${caps}</div><div class="acts">${acts}</div>
      ${provenance(d)}
      <details class="about"><summary>About this dictionary</summary><button type="button" class="rename">Rename…</button>${traits(d)}<div class="aboutbody">…</div></details>`;
    el.appendChild(div);
  }
  findDicts(); // also syncs the master switch, which follows the filter
  if(scroller)scroller.scrollTop=top;
  // A change to a dictionary's indexes is the server's job, not this page's
  // (jobs.go): one started before a reload or by another tab is in its row,
  // and following it puts the progress back on its card.
  for(const d of dicts){
    const chip=d.job&&!following.has(d.id)&&el.querySelector(`.pd[data-id="${CSS.escape(d.id)}"] .feat`);
    if(chip)runIngest(d.id,{},chip);
  }
}

/* drag-to-reorder via the gripper (chevrons cover keyboard/precise moves).
   The handle is on pinned cards only, and only a pinned card takes the drop:
   the A–Z part has no place to drop into (D166). */
let dragId=null;
function clearDrop(){document.querySelectorAll(".pd.drop-before,.pd.drop-after").forEach(p=>p.classList.remove("drop-before","drop-after"))}
$("panelList").addEventListener("dragstart",e=>{
  const pd=e.target.closest(".pd");if(!pd||!e.target.classList.contains("grip"))return;
  dragId=pd.dataset.id;pd.classList.add("dragging");e.dataTransfer.effectAllowed="move";
});
$("panelList").addEventListener("dragend",()=>{
  document.querySelectorAll(".pd.dragging").forEach(p=>p.classList.remove("dragging"));clearDrop();dragId=null;
});
$("panelList").addEventListener("dragover",e=>{
  if(!dragId)return;
  const pd=e.target.closest(".pd");
  if(!pd||!pinned.has(pd.dataset.id)){clearDrop();return}
  e.preventDefault();if(pd.dataset.id===dragId)return;
  const r=pd.getBoundingClientRect(),after=e.clientY>r.top+r.height/2;
  clearDrop();pd.classList.add(after?"drop-after":"drop-before");
});
$("panelList").addEventListener("drop",e=>{
  if(!dragId)return;e.preventDefault();
  const pd=e.target.closest(".pd");
  if(!pd||pd.dataset.id===dragId||!pinned.has(pd.dataset.id)||!pinned.has(dragId)){clearDrop();return}
  const r=pd.getBoundingClientRect(),after=e.clientY>r.top+r.height/2;
  const ids=orderedIds(),from=ids.indexOf(dragId);ids.splice(from,1);
  let to=ids.indexOf(pd.dataset.id);if(after)to++;
  ids.splice(to,0,dragId);setOrder(ids);clearDrop();dragId=null;orderChanged();
});
/* §panelfind surface — the panel's find field: dictionaries and settings */
/* Finding a dictionary in the panel. Every word typed must occur, case and
   accents ignored, in the title or in one of the dictionary's groups, and the
   list keeps its own order. Cards are hidden, never rebuilt: a keystroke is
   one pass over the rows, and a card's open details and running progress
   survive it. The master switch acts on the cards shown, so it is
   synced on every pass. */
function findFold(s){return s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase()}
function findKey(d){return findFold([dictLabel(d),...(titles.has(d.id)?[ownLabel(d)]:[]),...(d.groups||[]).map(g=>g.vl)].join("\n"))}
function findWords(){return findFold($("panelFind").value).split(/\s+/).filter(Boolean)}
// `dicts` itself when nothing is typed, so callers can test for a filter by identity
function scopeDicts(){
  const words=findWords();if(!words.length)return dicts;
  return dicts.filter(d=>{const k=findKey(d);return words.every(w=>k.includes(w))});
}
/* Settings found from the same field (D209 Am. 2). The rows are the Settings
   page's own, read on each pass - about twenty, and a label can change
   ("Edit groups… (2)") - so no copy of them can fall out of step. A setting
   matches as a dictionary does: every typed word, case and accents ignored,
   in its label, its group's heading, or the words a reader may type for it
   (SET_WORDS, keyed by the row or the control in it). Two characters at
   least: one letter is in every label. At most six, above the dictionaries. */
const SET_WORDS={fsCtl:"font zoom bigger smaller larger",themeSeg:"dark light night colour color mode",
  hlSw:"mark marks full-text",speakSw:"speak speech voice tts pronounce audio",stylerLink:"css font style look",
  typeSel:"live typing suggestions list headwords",openSel:"expand results sections",
  groupSeg:"groups picker language publisher",randSw:"dice random",randSel:"random pinned enabled",
  histSw:"history recent",histClear:"delete history erase",editFolders:"folders folder add import path setup",
  lemmaLink:"lemma inflection word forms",groupsLink:"groups.ini picker",rescanBtn:"refresh reload scan folders",
  ftsAllBtn:"index fts search inside",resetBtn:"defaults restore"};
function setRows(){
  const out=[];let sec="";
  for(const el of $("setScroll").children){
    if(el.classList.contains("shd")){sec=el.textContent;continue}
    if(!el.classList.contains("sgrp"))continue;
    const s=el.classList.contains("sreset")?"":sec;
    for(const r of el.querySelectorAll(":scope>.srow")){
      if(r.hidden)continue;
      // the action's own name, also while its Undo stands in for it
      const lbl=r.querySelector(".sl,.sact,.sdel")?.textContent.trim();
      if(!lbl)continue;
      const kw=SET_WORDS[r.id]||[...r.querySelectorAll("[id]")].map(e=>SET_WORDS[e.id]).find(Boolean)||"";
      out.push({r,lbl,sec:s,key:findFold([lbl,s,kw].join("\n"))});
    }
  }
  return out;
}
let setHitRows=[],setHitKey="";
function findSettings(words){
  const hits=words.join("").length<2?[]:setRows().filter(h=>words.every(w=>h.key.includes(w))).slice(0,6);
  const key=hits.map(h=>h.lbl+"\t"+h.sec).join("\n");
  setHitRows=hits.map(h=>h.r);
  if(key===setHitKey)return; // findDicts runs on every list render; rebuild only on a change
  setHitKey=key;
  const box=$("setHits");
  box.hidden=!hits.length;
  box.innerHTML=hits.length?'<h3 class="shd">Settings</h3><div class="sgrp">'+hits.map((h,i)=>
    `<button type="button" class="srow" data-i="${i}"><span class="sl">${esc(h.lbl)}</span>`+
    (h.sec?`<span class="smeta">${esc(h.sec)}</span>`:"")+'<span class="chev" aria-hidden="true">›</span></button>').join("")+"</div>":"";
}
/* A found setting opens Settings at its row, marks the row for a moment and
   puts the focus on its control, so the next key or tap changes it. */
$("setHits").addEventListener("click",e=>{
  const b=e.target.closest("[data-i]"),r=b&&setHitRows[+b.dataset.i];
  if(!r||!r.isConnected)return;
  setOpen();
  r.scrollIntoView({block:"center"});
  r.classList.remove("sflash");void r.offsetWidth;r.classList.add("sflash");
  const c=r.matches("a,button")?r:r.querySelector("input,select,button");
  (c||r).focus({preventScroll:true});
});
function findDicts(){
  const el=$("panelList"),words=findWords();
  findSettings(words);
  let shown=0,line=null,above=false,below=false;
  for(const n of el.querySelectorAll(".pd,.pdiv")){
    if(n.classList.contains("pdiv")){line=n;continue}
    const hit=words.every(w=>n.dataset.find.includes(w));
    n.hidden=!hit;
    if(hit){shown++;if(line)below=true;else above=true}
  }
  // the A–Z line parts what is shown, so it needs a card on either side
  if(line)line.hidden=!(above&&below);
  el.classList.toggle("filtered",words.length>0);
  let none=el.querySelector(".nofind");
  if(words.length&&!shown){
    // the moment a rescan is most likely wanted: a name typed, nothing found
    // (D211 Am. 1). Built once, so the button keeps focus as typing goes on.
    if(!none){
      el.appendChild(none=Object.assign(document.createElement("p"),{className:"nofind"}));
      none.innerHTML='No dictionary matches · <button type="button">Rescan folders</button>';
      none.querySelector("button").onclick=()=>rescanFolders($("reindexLine"));
    }
  }else if(none)none.remove();
  syncPanelHeader();
}
$("panelFind").addEventListener("input",findDicts);
$("panelFind").addEventListener("keydown",e=>{
  // Esc empties the field first and closes the panel only from an empty one
  if(e.key==="Escape"&&e.target.value){e.preventDefault();e.stopPropagation();e.target.value="";findDicts()}
  // nothing to submit: Enter puts the phone keyboard away so the list shows
  else if(e.key==="Enter"){e.preventDefault();e.target.blur()}
});

/* §panel surface — opening and closing the panel */
/* The panel is a full-height overlay OVER the results, and every switch in it
   — enable/disable, the master switch, drag-reorder — changes what an "All
   dictionaries" search answers with and in what order. Re-running per click
   would fire one streaming search per toggle (up to `dicts.length` of them
   during an "enable all" sweep), each aborting the last through searchSeq,
   while the user sees none of it behind the overlay. So the query is re-issued
   once, on close, and only if the enabled set or its order actually moved —
   opening the panel to read an About card or check a path must not throw away
   a finished answer, its scroll offset and its open <details>. Same rule the
   bulk-FTS, ingest and mid-stream-load paths already follow: when the
   searchable corpus changes under a live query, re-issue the query. */
let panelSnap=null;
function panelState(){return enabledOrderedIds().join("\u0000")}
function showPanel(){layersChanged();panelSnap=panelState();
  // Asked here, not at load: the Android shell installs its speech engine
  // after the page has loaded (D148).
  $("speakRow").hidden=!speakCan();
  // before the lock: once the root stops scrolling the bar is gone to measure
  document.documentElement.style.setProperty("--wd-sbw",
    Math.max(0,innerWidth-document.documentElement.clientWidth)+"px");
  // Settings is a detour, never where an opening lands
  setClose(false);
  $("panel").classList.add("show");loadFolders();checkFolders();
  // A touch keyboard would cover half the list it is meant to narrow, so on
  // a touch screen the field waits for a tap.
  if(!TAPS)$("panelFind").focus()}
function hidePanel(){
  if(!$("panel").classList.contains("show"))return;
  layersChanged();
  setClose(false); // a layer of its own: it must not outlive the panel
  $("panel").classList.remove("show");
  askAZ(false);
  closeScan(); // a rescan's answer belongs to the visit that asked; as "Not now", it records nothing
  const was=panelSnap;panelSnap=null;
  /* Only an "All dictionaries" answer is built from the enabled set. A view
     scoped to one dictionary — by the selector, or one-shot by an entry:// link
     (lastScope) — reads that dictionary whether or not it is enabled, so the
     panel cannot have changed it; and re-running here would carry no scopeOnce
     and silently widen a cross-reference view back to "all". */
  const sc=$("dict").value;
  if(!lastQuery||was===null||lastScope||!(sc==="all"||sc.startsWith("g:")))return;
  // an empty enabled set is a real answer here, not a no-op: doSearch renders
  // "all dictionaries are disabled" rather than a zero-hit "not found"
  if(was!==panelState())doSearch();
}
$("panelBtn").onclick=showPanel;
for(const b of document.querySelectorAll("#panel .closeP"))b.onclick=hidePanel;
$("panel").onclick=e=>{if(e.target.id==="panel")hidePanel()};
/* §setpage surface — the Settings page: opening, closing, folders, full-text for every dictionary, orphans */
/* The Settings page (D209), over the list in the same card. A layer of its
   own (LAYERS), so Back and Esc return to the list before they close the
   panel. It opens at its top: it is read top to bottom, by heading. Focus goes
   with the page and comes back to the button that opened it, so a keyboard is
   never left on something hidden. */
function setOpen(){
  const pg=$("setPage");
  if(!pg.hidden)return;
  askAZ(false);
  pg.hidden=false;
  $("panel").querySelector(".panel-card").classList.add("set");
  $("panel").setAttribute("aria-label","Settings");
  $("setScroll").scrollTop=0;
  resetSync(); // a setting may have changed outside this page (◐, the head's text size)
  layersChanged();
  $("setBack").focus({preventScroll:true});
}
function setClose(focus){
  const pg=$("setPage");
  if(pg.hidden)return;
  const had=pg.contains(document.activeElement);
  pg.hidden=true;
  $("panel").querySelector(".panel-card").classList.remove("set");
  $("panel").setAttribute("aria-label","Dictionaries");
  layersChanged();
  if(focus!==false&&had)$("setBtn").focus({preventScroll:true});
}
$("setBtn").onclick=setOpen;
$("setBack").onclick=()=>setClose();
$("rescanBtn").onclick=()=>rescanFolders($("rescanBtn").closest(".sgrp"));

/* Folders & configuration ------------------------------------------------ */
let cfgInfo=null;

/* Every path in this panel would open with the same /Users/<name>/ — eleven
   characters of nothing, repeated on each row, holding the pixels the eye
   lands on first while the part that tells the rows APART (mdict, aard,
   slob_Apple) is pushed right.
   The server sends {prefix,label} pairs (longest first) and this applies them
   without knowing what they mean: on a desktop that is the home directory as
   `~`, on Android the volume names the Files app uses. A label the page
   invented would be a lie on some platform — `~` on Android names a directory
   with no shell that nobody can open (D63 amendment).
   Display only: the clipboard and /api/reveal keep the absolute path. */
function shortPath(p){
  const al=cfgInfo&&cfgInfo.pathAliases;   // set before any row is built
  if(!al||!p)return p;
  for(const a of al){
    const pre=a[0],label=a[1];
    if(!pre)continue;
    if(p===pre)return label;
    const sep=pre.includes("\\")?"\\":"/";
    if(p.startsWith(pre+sep))return label+sep+p.slice(pre.length+sep.length);
  }
  return p;
}
/* Break opportunities after separators only. word-break:break-all split
   "Language" into "Languag"+"e"; a path broken after "/" keeps every segment
   whole, and word shape is what makes a path readable at a glance rather than
   letter by letter. <wbr> contributes nothing to textContent, so it can never
   leak into a copy. */
function pathHTML(p){
  return esc(shortPath(p)).replace(/([^\\/])([\\/])/g,"$1$2<wbr>");
}
/* Separate from loadFolders because the dictionary cards need the aliases
   too, and they are drawn long before anyone opens the Folders section; a
   short form appearing at an arbitrary later moment is worse than never
   having it. Errors are swallowed: no aliases means full paths, which is a
   correct fallback, not a failure. */
async function loadConfig(){
  try{ cfgInfo=await (await fetch("/api/config")).json() }catch(e){}
  return cfgInfo;
}
async function loadFolders(){
  if(!await loadConfig())return;
  const c=cfgInfo,b=$("folderBody");
  const n=(c.roots||[]).length;
  $("folderSummary").textContent=`${n} folder${n===1?"":"s"} · ${c.total} dictionar${c.total===1?"y":"ies"}`;
  b.innerHTML="";
  const row=(path,note,bad)=>{
    const d=document.createElement("div");d.className="frow";
    const p=document.createElement("span");p.className="p path";
    p.dataset.full=path;              // what gets copied, whatever is displayed
    p.innerHTML=pathHTML(path);
    p.title="Click to copy";
    d.appendChild(p);
    // The facts travel as one unit so they wrap as one — and so a row with no
    // fact (the config file) simply has a shorter unit, instead of holding an
    // empty column open across the whole width.
    const m=document.createElement("span");m.className="meta";
    if(note){
      const s=document.createElement("span");s.className="n"+(bad?" bad":"");s.textContent=note;
      m.appendChild(s);
    }
    if(c.canReveal){
      const rv=document.createElement("span");rv.className="rv";rv.textContent=c.revealLabel;
      rv.onclick=e=>{e.stopPropagation();fetch("/api/reveal?path="+encodeURIComponent(path))
        .then(r=>r.json()).then(j=>{if(j.error)alert(j.error)})};
      m.appendChild(rv);
    }
    if(m.childNodes.length)d.appendChild(m);
    b.appendChild(d);
  };
  const grp=t=>{const g=document.createElement("div");g.className="grp";g.textContent=t;b.appendChild(g)};
  grp("dictionary folders");
  for(const r of c.roots||[]){
    let note=`${r.count} dictionar${r.count===1?"y":"ies"}`,bad=false;
    if(!r.exists){note="folder not found";bad=true}
    else if(!r.total){note="no dictionaries"}
    else if(!r.count){note=`${r.total} already listed above`}
    else if(r.total>r.count){note+=` (+${r.total-r.count} listed above)`}
    row(r.path,note,bad);
  }
  if(c.dictDirEditable===false){
    const how=c.dictDirOrigin==="flag"?"the --dict-dir flag":"the DICT_DIR environment variable";
    const w=document.createElement("div");w.className="fwarn";
    w.textContent="⚠ set by "+how+" — it overrides the config file";
    b.appendChild(w);
  }
  // No "(library)" suffix: the row's own note one line down says "prepared
  // dictionaries" — the same rule that keeps the format prefix off a file name
  // ending in ".mdx" (see provenance above).
  grp("library");
  row(c.libDir,`${c.prepared} indexed`+(c.useCached?" · in use":c.prepared?" · not in use":""),false);
  // Likewise "file": the row shows a path ending in ".toml".
  if(c.configPath){grp("config file");row(c.configPath,"",false)}
}
$("folderBody").addEventListener("click",e=>{
  const p=e.target.closest(".path");if(!p)return;
  // The absolute path, not the ~-shortened text on screen.
  navigator.clipboard?.writeText(p.dataset.full||p.textContent);
  p.style.color="var(--accent)";setTimeout(()=>{p.style.color=""},900);
});
/* Bulk full-text (D31). It names what the user gets, not our mechanism -
   every dictionary is already indexed by headword on first open - and it
   spends gigabytes of disk and a long single-file CPU pass, so it lives in
   Settings → Setup as a quiet row and prices itself before it can fire:
   prominence tracks value, not cost. The good discovery path is elsewhere: a
   full-text search that meets a dictionary lacking the index offers to add
   just that one, in context and motivated. */
function ftsCandidates(){
  // the index is built from the prepared text, so a dictionary whose source
  // file is gone can have one too; an unprepared one needs its source
  return dicts.filter(d=>!d.error&&!d.caps?.FTS&&(d.source||d.dbSize));
}
/* What full text adds: a share of the text.db it indexes. The index lies in
   its own file (ftsSize), so the share is read off the user's OWN library -
   the median over the dictionaries that have one - and until three do, it is
   the median measured over 45 real dictionaries of five formats (0.78; their
   shares run 0.14-1.66, and the estimate lands within a factor of two on 43
   of them, with a median error of 13%). Bytes per entry, which this used to
   be, missed by a median 108% on the same 45: article length varies far more
   between dictionaries than the index does against the text it is built of.
   A dictionary with no index yet has no text.db to take a share of; its own
   estimate stands in (baseIndexBytes). */
const FTS_SHARE=0.78;
let ftsShare=FTS_SHARE,ftsShareFor=null; // memoised on the list, as baseRate is
function ftsAddedBytes(todo){
  if(ftsShareFor!==dicts){
    const shares=dicts.filter(d=>d.ftsSize&&d.dbSize).map(d=>d.ftsSize/d.dbSize).sort((x,y)=>x-y);
    ftsShare=shares.length>=3?shares[shares.length>>1]:FTS_SHARE;ftsShareFor=dicts;
  }
  return Math.round(ftsShare*todo.reduce((n,d)=>n+(d.dbSize||baseIndexBytes(d)),0));
}
/* The same calibration as ftsAddedBytes, for the index that has not been built
   yet: bytes per entry across the dictionaries that DO have one, restricted to
   headword-only indexes because that is what building this one produces (a
   full-text index is several times larger and would overstate it wildly).
   Zero when there is nothing to calibrate against, which the caller renders as
   silence. */
let baseRate=0,baseRateFor=null;
function baseIndexBytes(d){
  if(!d.entries)return 0;
  /* The calibration is a property of the whole corpus, not of the card being
     drawn, and renderPanel calls this once per unprepared card — so computing
     it inside the function made one panel render O(cards x dictionaries).
     Memoised on the identity of the `dicts` array, which /api/dicts replaces
     wholesale on every refresh, so a new list recalculates and a redraw of the
     same list does not. */
  if(baseRateFor!==dicts){
    let bytes=0,entries=0;
    for(const o of dicts)if(o.dbSize&&o.entries&&(!o.caps?.FTS||o.ownText||o.ftsSize)){bytes+=o.dbSize;entries+=o.entries}
    baseRate=entries?bytes/entries:0;baseRateFor=dicts;
  }
  return baseRate?Math.round(d.entries*baseRate):0;
}
function closeFtsAll(){
  $("ftsAllBox").hidden=true;
  $("ftsAllBtn").setAttribute("aria-expanded","false");
}
function openFtsAll(){
  const box=$("ftsAllBox"),todo=ftsCandidates(),plural=n=>n===1?"dictionary":"dictionaries";
  if(!todo.length){
    box.innerHTML="<p>Every dictionary that can be indexed already has the full-text index.</p>";
  }else{
    const entries=todo.reduce((n,d)=>n+(d.entries||0),0);
    const now=dicts.reduce((n,d)=>n+(d.dbSize||0)+(d.ftsSize||0),0),added=ftsAddedBytes(todo);
    box.innerHTML=
      `<p>Add full-text index, for searching in article text, to <b>${todo.length}</b> ${plural(todo.length)}`+
        (entries?` (${entries.toLocaleString()} entries)`:"")+
        ", one at a time; a large collection can take hours."+
        (now?` The library uses ${mb(now)}`+(added?`; expect about ${mb(added)} more`:"")+".":"")+
        " An index can be removed afterwards.</p>"+
      `<p><button type="button" class="btn go" id="ftsAllGo">Index ${todo.length} ${plural(todo.length)}</button>`+
      '<button type="button" class="btn" id="ftsAllNo">Cancel</button></p>';
  }
  box.hidden=false;
  $("ftsAllBtn").setAttribute("aria-expanded","true");
}
$("ftsAllBtn").onclick=()=>{$("ftsAllBox").hidden?openFtsAll():closeFtsAll()};
$("ftsAllBox").addEventListener("click",async e=>{
  if(e.target.id==="ftsAllNo"){closeFtsAll();return}
  if(e.target.id!=="ftsAllGo")return;
  const go=e.target,todo=ftsCandidates();
  go.disabled=true;
  let n=0;
  for(const d of todo){
    n++;go.textContent=`${n} / ${todo.length}…`;
    // the card's own chip shows per-dictionary progress where the user will
    // look for it; a fresh detached node otherwise, because runIngest marks
    // its label busy for good and would refuse every dictionary after the first
    const label=document.querySelector(`.pd[data-id="${d.id}"] .feat[data-feat="fts"]`)
      ||document.createElement("span");
    await runIngest(d.id,{fts:1,quiet:true,statusPrefix:`${n}/${todo.length} · `},label);
  }
  closeFtsAll();
  setStatus(`✓ Full-text index added to ${todo.length} ${todo.length===1?"dictionary":"dictionaries"}`);
  await loadDicts();if(lastQuery)doSearch();
});
/* Rescan folders (D211), started four ways: the Settings row, ↻ at the end of
   the find row, "Rescan folders" after a name that finds nothing (D211 Am. 1),
   and the panel opening on folders that hold other dictionary files than the
   last rescan found (/api/folders/changed, a walk that opens nothing). The
   page has the list from before and after, so it says what changed, by name.
   It compares the dictionary FILES the folders hold (folderFiles), not the
   rows: with USE_CACHED a deleted file's prepared copy stays listed from the
   library under another id and the same name, and a list-based answer said
   "nothing removed" right above the orphan offer for it (seen on Android).
   #scanBox goes under whatever asked: the answer where
   the question was (D156) - in the panel the first thing under the find row,
   in Settings under Library - and is scrolled into view. */
// SCAN_NOTE_MS: how long "nothing changed" stays - long enough to read one
// short line, not an Undo offer (user-directed: "e.g. 3 seconds")
let scanning=false,scanTimer=0;const SCAN_NOTE_MS=3000;
function nameList(list){
  const shown=list.slice(0,3).map(n=>`<b>${esc(n)}</b>`).join(", ");
  return list.length>3?`${shown} and ${list.length-3} more`:shown;
}
// path → label of the rows that are a file in the dictionary folders: not a
// library database listed on its own (store.IsTextDB), not one the app ships
function folderFiles(){
  return new Map(dicts.filter(d=>d.path&&!d.builtin&&!/(^|[\\/])text\.db$|\.text\.db$/i.test(d.path))
    .map(d=>[d.path,dictLabel(d)]));
}
async function rescanFolders(anchor,auto){
  if(scanning)return;
  scanning=true;
  const btn=$("findRescan");btn.setAttribute("aria-busy","true");
  const before=folderFiles();
  let ok;
  try{ok=await loadDicts(true)}finally{scanning=false;btn.removeAttribute("aria-busy")}
  if(!ok)return; // loadDicts has said why
  await loadFolders(); // and with them cfgInfo.canDelete, which the orphans need
  const after=folderFiles();
  let added=[...after].filter(([p])=>!before.has(p)).map(([,n])=>n),
    gone=[...before].filter(([p])=>!after.has(p)).map(([,n])=>n);
  // a name on both sides is a file moved within the folders: nothing to say
  const a=new Set(added),g=new Set(gone);
  added=added.filter(n=>!g.has(n));gone=gone.filter(n=>!a.has(n));
  const say=[];
  if(added.length)say.push("✓ Added "+nameList(added));
  if(gone.length)say.push("No longer in your folders: "+nameList(gone));
  // the automatic rescan speaks only of a change; a pressed one always answers
  if(!say.length&&!auto)say.push("✓ No dictionaries added or removed");
  if(auto&&!$("panel").classList.contains("show")){
    if(say.length)setStatus(say.join(" · "));
    return;
  }
  anchor.after($("scanBox"));
  await checkOrphans(say,!added.length&&!gone.length);
  const box=$("scanBox");
  if(!box.hidden)box.scrollIntoView({block:"nearest"});
}
/* The panel opening is the one moment the folders are checked (D211): the
   reader is looking at the list a copied file should be in. Added files are
   taken in on the spot, as the next start of the app would; files gone only
   leave the list, and their prepared data is offered for deletion below. */
async function checkFolders(){
  if(scanning||phase!=="ready")return;
  let j;
  try{const r=await fetch("/api/folders/changed");if(!r.ok)return;j=await r.json()}catch(_){return}
  if((+j.added||0)+(+j.gone||0)>0)rescanFolders($("reindexLine"),true);
}
$("findRescan").onclick=()=>rescanFolders($("reindexLine"));
/* Orphans (D156): prepared dictionaries whose files are gone - deleted by hand,
   renamed, or on a drive that is not connected; the app does not guess which.
   Asked only after a rescan, the moment the folders are known to have
   changed, and only of a caller who may delete (D102: an offer that cannot be
   taken is noise). Every row starts ticked: most users treat prepared data as
   a cache of files they keep elsewhere. The one button names the whole deed
   ("Delete 2 · keep 1"), so the ticked list is the confirmation and there is
   no second "are you sure". Unticked rows are recorded as kept on the server
   and never asked about again; "Not now" records nothing. */
function closeScan(){clearTimeout(scanTimer);const b=$("scanBox");b.hidden=true;b.innerHTML=""}
/* nothing: true when the rescan changed nothing. That answer asks for nothing
   either, so it has no OK and goes by itself after SCAN_NOTE_MS (D211 Am. 1); a
   change stays until OK, and orphans until they are answered. */
async function checkOrphans(say,nothing){
  clearTimeout(scanTimer);
  const head=say.length?`<p>${say.join("<br>")}</p>`:"";
  const box=$("scanBox"),
    done=()=>{
      if(!head){closeScan();return}
      box.innerHTML=head+(nothing?"":'<p><button type="button" class="btn" id="scanOk">OK</button></p>');
      box.hidden=false;
      if(nothing)scanTimer=setTimeout(closeScan,SCAN_NOTE_MS);
    };
  if(!(cfgInfo&&cfgInfo.canDelete)){done();return}
  let j;
  try{
    const r=await fetch("/api/orphans");
    if(!r.ok){done();return}
    j=await r.json();
  }catch(e){done();return} // nothing to offer is the correct fallback
  const list=j.orphans||[],n=list.length;
  if(!n){done();return}
  box.innerHTML=head+
    `<p><b>${n}</b> orphan ${n===1?"index":"indexes"} from externally deleted ${n===1?"dictionary":"dictionaries"} (${mb(j.size||0)}).</p>`+
    (n>1?'<label class="oall"><input type="checkbox" id="orphAll" checked> all</label>':"")+
    "<ul>"+list.map(o=>
      `<li><label><input type="checkbox" class="orph" checked value="${escAttr(o.folder)}" data-size="${+o.size||0}">`+
      `<span><b>${esc(o.name||o.folder)}</b> · ${mb(o.size||0)}<br>`+
      `<span class="was">was ${pathHTML(o.source||"")}</span></span></label></li>`).join("")+"</ul>"+
    '<p><button type="button" class="btn" id="orphGo"></button>'+
    '<button type="button" class="btn" id="orphNo">Not now</button></p>'+
    "<p class=\"cost\">Unticked ones are kept and not listed again. Deletion is permanent.</p>";
  box.hidden=false;
  orphLabel();
}
function orphLabel(){
  const boxes=[...document.querySelectorAll("#scanBox .orph")];
  const del=boxes.filter(b=>b.checked),keep=boxes.length-del.length;
  const bytes=del.reduce((s,b)=>s+(+b.dataset.size||0),0);
  const go=$("orphGo");if(!go)return;
  go.textContent=!del.length?(keep===1?"Keep it":keep===2?"Keep both":`Keep all ${keep}`):
    keep?`Delete ${del.length} · keep ${keep}`:`Delete ${del.length} · ${mb(bytes)}`;
  go.classList.toggle("danger",del.length>0);
  const all=$("orphAll");
  if(all){all.checked=keep===0;all.indeterminate=del.length>0&&keep>0}
}
$("scanBox").addEventListener("change",e=>{
  if(e.target.id==="orphAll")
    for(const b of document.querySelectorAll("#scanBox .orph"))b.checked=e.target.checked;
  orphLabel();
});
$("scanBox").addEventListener("click",async e=>{
  if(e.target.id==="orphNo"||e.target.id==="scanOk"){closeScan();return}
  if(e.target.id!=="orphGo"||e.target.disabled)return;
  const go=e.target,boxes=[...document.querySelectorAll("#scanBox .orph")];
  const del=boxes.filter(b=>b.checked).map(b=>b.value);
  const keep=boxes.filter(b=>!b.checked).map(b=>b.value);
  go.disabled=true;go.textContent=del.length?"deleting…":"keeping…";
  let rep;
  try{
    const r=await fetch("/api/orphans",{method:"POST",
      headers:{"Content-Type":"application/json"},body:JSON.stringify({delete:del,keep})});
    rep=await r.json();
    if(!r.ok)throw new Error((rep&&rep.error)||("HTTP "+r.status));
  }catch(err){
    go.disabled=false;orphLabel();
    setStatus("⚠ "+esc(err.message||String(err)));
    return;
  }
  closeScan();
  const parts=[],deleted=rep.deleted||[],kept=rep.kept||[],failed=rep.failed||[];
  if(deleted.length)parts.push(`💀 deleted ${deleted.length} — ${mb(rep.freed||0)} freed`);
  if(kept.length)parts.push(`kept ${kept.length}`);
  if(failed.length)parts.push(`⚠ ${failed.length} failed: `+failed.map(f=>f.folder+" ("+f.error+")").join(", "));
  setStatus(esc(parts.join(" · ")));
  // The server has already rescanned after deleting; this redraws from it.
  if(deleted.length){await loadDicts();loadFolders();if(lastQuery)doSearch()}
});
/* §cards surface — a card's actions: About, Remove, Rename, the index jobs it starts */
/* The About body is fetched once, on the first open, and kept on the element
   afterwards: /api/dicts deliberately carries no description (an annotation has
   no business on every row of a list built without opening anything), so the
   text only exists once someone asks for it. `toggle` does not bubble — hence
   the capture phase, which is also why this is one listener and not one per
   card. */
$("panelList").addEventListener("toggle",async e=>{
  const det=e.target;
  if(!det.classList||!det.classList.contains("about")||!det.open||det.dataset.loaded)return;
  det.dataset.loaded="1";
  const pd=det.closest(".pd"),body=det.querySelector(".aboutbody");
  try{
    const r=await fetch("/api/about?dict="+encodeURIComponent(pd.dataset.id));
    if(!r.ok)throw new Error(r.status);
    const j=await r.json();
    /* Inserted as markup on purpose: the server normalised it (escaped if it
       was plain text, reduced to prose elements if it was markup), so this is
       the one client that does NOT need a sanitiser of its own. */
    body.innerHTML=(j.html||`<p>✨ Found Emptiness! ✨ 🤷 ✨</p>`)+aboutLangs(j);
  }catch(err){
    body.textContent="Not available.";
    det.dataset.loaded=""; // a failed fetch is worth retrying on the next open
  }
},true);
/* The declared language pair, which is a fact about the dictionary and not part
   of its prose — shown only where the dictionary itself declared it (DSL is the
   only format that names both ends). */
function aboutLangs(j){
  const parts=[];
  if(j.indexLang)parts.push("headwords "+esc(j.indexLang));
  if(j.contentsLang)parts.push("articles "+esc(j.contentsLang));
  if(!parts.length)return "";
  return `<div class="aboutlangs">${parts.join(" · ")}</div>`;
}
$("panelList").addEventListener("click",e=>{
  /* A move redraws the panel. A step (▲ ▼) keeps the card where it was on
     the screen and moves the list instead, so the next press of the same spot
     moves the same card. A key moves focus with the card (detail 0 is a click
     made by a key), to the same control where it can still be pressed. A
     pin or to-top pressed with a pointer leaves the view where it was. */
  const mv=e.target.closest("[data-mv]"),pn=e.target.closest(".pin");
  if(mv||pn){
    const card=(mv||pn).closest(".pd"),id=card.dataset.id,
      step=!!mv&&mv.dataset.mv!=="top",y=card.getBoundingClientRect().top;
    if(!mv)pinDict(id,!pinned.has(id));
    else if(mv.dataset.mv==="top")topDict(id);
    else moveDict(id,mv.dataset.mv==="up"?-1:1);
    const now=$("panelList").querySelector(`.pd[data-id="${CSS.escape(id)}"]`);
    if(!now)return;
    const sc=now.closest(".panel-scroll");
    if(step&&sc)sc.scrollTop+=now.getBoundingClientRect().top-y;
    if(e.detail===0){
      const want=mv&&now.querySelector(`[data-mv="${mv.dataset.mv}"]:not(:disabled)`);
      (want||now.querySelector(".pin")).focus({preventScroll:step});
    }
    return;
  }
  /* A trait is a scope, taken the same way the card title takes one (D109):
     through the <select> and its change event, so it is persisted, chipped,
     re-run and — because it is a group — demands no index (PERF.md M1). The
     guard is not ceremony: the picker rebuilds as dictionaries arrive, and a
     group that was worth a section when this card was drawn can be gone by the
     time it is pressed. */
  const rn=e.target.closest(".rename");
  if(rn){retitle(rn.closest(".pd"));return}
  const tr=e.target.closest(".trait[data-g]");
  if(tr){
    const sel=$("dict"),v=tr.dataset.g;
    if([...sel.options].some(o=>o.value===v)){sel.value=v;sel.dispatchEvent(new Event("change"))}
    hidePanel();
    if(!$("q").value.trim()&&matchMedia("(hover:hover)").matches)$("q").focus();
    return;
  }
  const path=e.target.closest(".path");
  // The absolute path the row was built from — not the ~-shortened text on
  // screen, and not a display string with its annotations cut back off.
  if(path){navigator.clipboard?.writeText(path.dataset.full||path.textContent);path.style.color="var(--accent)";return}
  const feat=e.target.closest(".feat");
  if(feat){
    if(feat.classList.contains("locked")||feat.classList.contains("busy"))return;
    const on=feat.dataset.on==="1";
    runIngest(feat.closest(".pd").dataset.id,{[feat.dataset.feat]:on?0:1},feat);
    return;
  }
  const rm=e.target.closest(".rm");
  if(rm){askRemoval(rm.closest(".pd"));return}
  const no=e.target.closest(".rmno");
  // Cancel restores the trigger in place rather than redrawing the panel: a
  // full render would collapse the file list the user opened to get here, and
  // scroll every other card back to wherever renderPanel decides.
  if(no){const w=no.closest(".rmwrap");if(w)w.innerHTML=rmTrigger();return}
  const go=e.target.closest("[data-rm]");
  if(go){
    if(go.dataset.busy)return;
    runRemove(go.closest(".pd").dataset.id,go.dataset.rm,go);
    return;
  }
  /* The card's title IS the dictionary, so pressing it scopes the search to
     that dictionary and gets out of the way - otherwise the selector in the
     bar would be the only way to narrow a search, findable only if you find
     it. An accidental press costs one tap back: the
     selector's first option is "All dictionaries", and nothing was written.
     Title only, deliberately. A whole-card or double-click target would lie
     over the grip, the pin and move buttons, a checkbox, the switches and Remove... -
     misfires beside a destructive control - and it would teach nobody
     anything, since no one double-clicks white space on the chance that it
     does something. On a phone that gesture does not exist at all. */
  const pick=e.target.closest(".hd>b");
  if(pick){
    const sel=$("dict"),id=pick.closest(".pd").dataset.id;
    // Through the <select> and its change event, so this is the same selection
    // every other caller makes - persisted, chipped, re-run, index demanded.
    if([...sel.options].some(o=>o.value===id)){
      sel.value=id;sel.dispatchEvent(new Event("change"));
    }
    hidePanel();
    // Only where a focus cannot summon a keyboard over the answer: with no
    // query yet, typing one is the next thing a mouse user does.
    if(!$("q").value.trim()&&matchMedia("(hover:hover)").matches)$("q").focus();
    return;
  }
  const act=e.target.closest(".act");if(!act)return;
  runIngest(act.closest(".pd").dataset.id,{fts:1},act);
});
/* It is a button, so it answers to Enter and Space like one. */
$("panelList").addEventListener("keydown",e=>{
  if(e.key!=="Enter"&&e.key!==" ")return;
  const b=e.target.closest(".hd>b");
  if(!b)return;
  e.preventDefault();b.click();
});

/* ── removing a dictionary (D63, amended) ────────────────────────────────
   Three clicks, no modal: open the file list, Remove…, then the choice. The
   list is the disclosure the control hides behind, and it is not a speed bump
   bolted on — it is the inventory of exactly what would go, so the user reads
   the consequence on the way to the button rather than in a dialog after it.
   The confirmation then replaces the trigger in place, so the dictionary being
   deleted is the one under the paths on screen and nothing is named twice.
   Each choice states what it deletes and what that costs — no "are you sure?",
   which asks the user to re-read a question they already answered rather than
   telling them anything.

   Delete-everything is the default because preparation is automatic: deleting
   only the index of a dictionary whose file is still in a scanned folder
   frees the space until the next search rebuilds it. "Index only" is offered
   anyway (it is the honest way to reclaim a full-text index), and it says so
   afterwards, from the server's own report.

   Vocabulary: these are "the dictionary files", never "the originals". On the
   Play flavour the file this deletes is itself a COPY the importer made, and
   the import dialog uses "originals" for the user's own files on shared
   storage — one word for two different files, in one app, would make the
   import's keep/delete question unanswerable. */
function askRemoval(pd){
  const d=dicts.find(x=>x.id===pd.dataset.id);if(!d)return;
  // The confirmation replaces the trigger where it stands - at the foot of the
  // file list it is about, already open, with the paths it would delete listed
  // directly above it.
  const wrap=pd.querySelector(".rmwrap");if(!wrap)return;
  /* The wudict howto is the app's own: removing it loses nothing that cannot
     be had back, so it is one plain choice and says where the way back is -
     none of the "no undo" warning, which would be untrue here. */
  if(d.builtin){
    wrap.innerHTML=`<span class="rmq">Remove <b>${esc(dictLabel(d))}</b>`+
      ` — Setup can bring it back any time`+
      `<br><span class="rmgo" data-rm="all">remove</span><span class="rmno">↩ cancel</span></span>`;
    return;
  }
  const idx=(d.dbSize||0)+(d.mediaSize||0);
  const prepared=idx>0||!!d.mediaDB;
  // "dictionary files only" is a genuine option exactly once: the dictionary is
  // prepared AND its media is packed, so the prepared copy can stand alone.
  // The server enforces this too (D24 §4) — this only avoids offering what
  // would be refused.
  const canDropSource=!!d.source&&prepared&&(!!d.mediaDB||!d.hasMedia);
  let btns=`<span class="rmgo" data-rm="all">💥 delete${d.source?" everything":""}</span>`;
  if(d.source&&prepared)btns+=`<span class="rmgo" data-rm="index">index only${idx?" · "+mb(idx):""}</span>`;
  if(canDropSource)btns+=`<span class="rmgo" data-rm="source">dictionary files only</span>`;
  // The heading states the irreversibility once, at the top, in the danger
  // colour — the buttons below it say WHAT goes, not how bad it is.
  wrap.innerHTML=`<span class="rmq"><span class="rmwarn">😱 No undo. No Trash. Gone.</span>`+
    `Delete <b>${esc(dictLabel(d))}</b>`+
    (d.source?` — the prepared index${idx?" ("+mb(idx)+")":""} <b>AND</b> the dictionary files`
             :` — ⚠️ this is the only copy, there are no dictionary files to rebuild it from`)+
    `<br>${btns}<span class="rmno">↩ cancel</span></span>`;
}

async function runRemove(id,kind,node){
  node.dataset.busy="1";node.classList.add("busy");
  const d=dicts.find(x=>x.id===id)||{path:""},name=dictLabel(d);
  node.textContent="deleting…";
  setStatus('<span class="spin"></span>'+esc(name)+" — deleting…");
  const q="/api/library?dict="+encodeURIComponent(id)+
    "&prepared="+(kind==="source"?0:1)+"&source="+(kind==="index"?0:1);
  let rep;
  try{
    const r=await fetch(q,{method:"DELETE"});
    rep=await r.json();
    if(!r.ok)throw new Error((rep&&rep.error)||("HTTP "+r.status));
  }catch(err){
    node.classList.remove("busy");delete node.dataset.busy;
    node.textContent="failed";
    setStatus("⚠ "+esc(name)+" — "+esc(err.message||String(err)));
    return;
  }
  setStatus("💀 "+esc(name)+" — deleted, "+mb(rep.freed||0)+" freed"+
    (rep.note?" · "+esc(rep.note):""));
  // The server has already rescanned; this refetches the list it now reports,
  // and redraws the panel (and the folder section's counts) from it.
  await loadDicts();
  if($("folderBody").childNodes.length)loadFolders();
  if(lastQuery)doSearch();
}
$("panelList").addEventListener("change",e=>{
  if(e.target.classList.contains("en"))toggleDict(e.target.closest(".pd").dataset.id);
});
/* Rename… (D177) asks with prompt(), not a field in each card: a text field
   per card costs every panel opening ~0.8 s of forced layout at 160
   dictionaries (Chrome), and a dialog costs nothing until it is asked for.
   Empty restores the dictionary's own title. The card changes in place rather
   than by renderPanel, which would close the section the user is in; the
   panel and the picker take the new A–Z place at their next render. */
function retitle(pd){
  const id=pd.dataset.id,d=dicts.find(x=>x.id===id);
  if(!d)return;
  const v=prompt(`Title for this dictionary. Empty → reset to original: “${ownLabel(d)}”`,dictLabel(d));
  if(v===null)return;
  const t=cleanTitle(v);
  if(!t||t===ownLabel(d))titles.delete(id);else titles.set(id,t);
  const label=dictLabel(d);
  pd.querySelector(".hd>b").textContent=label;
  pd.querySelector(".hd .pin").setAttribute("aria-label","Pin "+label);
  pd.dataset.find=findKey(d);
  for(const o of $("dict").options)if(o.value===id)o.textContent=label;
  syncChips();
  savePrefs(true);
}
/* the "enable full-text search" link - in a result summary when the search
   named one dictionary, in the grouped no-index list when it named many */
document.addEventListener("click",e=>{
  const up=e.target.closest(".upgrade");
  if(!up)return;
  e.preventDefault(); // don't toggle the <details>
  runIngest(up.dataset.id,{[up.dataset.feat||"fts"]:1},up);
});

function runIngest(id,opts,label){
  if(label.dataset.busy||following.has(id))return Promise.resolve(); // ignore repeat clicks
  label.dataset.busy="1";
  following.add(id);
  const name=dictLabel(dicts.find(d=>d.id===id)||{path:""});
  /* Two lengths of the same message: the chip is one of four in a row inside
     a 420px panel, so "indexing… 2,395,000/2,965,310" wraps the row onto a
     second line and reflows the card at every update - measured on a phone,
     four times a second, for nine minutes. The chip gets a percentage, which
     never changes width; the status line, which has the room, keeps the
     counts. */
  const show=(t,long)=>{
    label.textContent=t;
    setStatus('<span class="spin"></span>'+(opts.statusPrefix||"")+esc(name)+" — "+esc(long||t));
  };
  const removing=Object.values(opts).some(v=>v===0);
  const verb=removing?"removing":"indexing";
  show(verb+"…");
  label.classList.remove("act");label.classList.add("busy");
  label.style.textDecoration="none";label.style.cursor="default";
  // A feature left out keeps its state; the index chip sends none, which
  // prepares an unprepared dictionary at the cheapest level (handleIngest).
  const params=Object.entries(opts)
    .filter(([k])=>k==="fts"||k==="media")
    .map(([k,v])=>"&"+k+"="+(v?1:0)).join("");
  return new Promise(resolve=>{
    const es=new EventSource("/api/ingest?dict="+id+params);
    es.addEventListener("progress",ev=>{
      const p=JSON.parse(ev.data);
      const counts=p.done.toLocaleString()+(p.total?"/"+p.total.toLocaleString():"");
      /* The steps after the counted work - two CREATE INDEXes, the commit,
         ANALYZE - are one opaque SQLite call each and can report nothing; on a
         redirect-heavy dictionary they are ~15% of the wall time. Naming that
         "finishing…" beats a percentage parked at 100. */
      const pct=p.total?Math.min(100,Math.floor(p.done/p.total*100)):-1;
      show(verb+"… "+(pct<0?p.done.toLocaleString():pct>=100?"finishing…":pct+"%"),
        verb+"… "+counts);
    });
    es.addEventListener("done",async()=>{
      es.close();following.delete(id);
      setStatus("✓ "+esc(name)+(removing?" — removed":" — ready"));
      if(!opts.quiet){await loadDicts();if(lastQuery)doSearch()}
      resolve(true);
    });
    /* Two unrelated events share the name "error": EventSource's own
       transport error, which carries no data, and the server's `event: error`
       (server.go emit("error", …)), which carries {"error":"…"} and is the
       only thing that can say WHY - a full disk nine minutes into a prepare
       reads as a bare "failed" otherwise. The chip stays short either way;
       the reason goes to the status line, which has the room. */
    es.addEventListener("error",ev=>{es.close();following.delete(id);
      let why="";
      try{if(ev&&ev.data){const d=JSON.parse(ev.data);if(d&&d.error)why=String(d.error)}}catch(_){}
      show("failed",why?"failed — "+why:"failed");
      label.classList.add("err");resolve(false)});
  });
}

/* §article surface — an article on screen: shadow root or frame, fonts, companion styles, frame messages */
/* ── search ────────────────────────────────────────────────────────── */
const noResultsSVG=`<svg width="90" height="90" viewBox="0 0 1000 1000" aria-hidden="true"><path d="M979.7,929.8L782.3,732.4c-1.3-1.3-2.9-1.8-4.2-2.8c65-76.2,104.4-174.8,104.4-282.8c0-240.9-195.3-436.3-436.3-436.3S10,205.9,10,446.8c0,38.5,5.5,75.6,14.8,111.1C36.1,540.7,65.4,500,83,492.4c-1.9-15-3.1-30.1-3.1-45.6c0-202.4,164.1-366.5,366.5-366.5c202.4,0,366.5,164.1,366.5,366.5c0,159-101.5,294.1-243.1,344.8c-6.7,28.7-17.6,56.1-32.5,81.6c72.6-15.5,138.6-48.8,193-95.5c1,1.3,1.6,2.9,2.8,4.2l197.4,197.3c13.6,13.7,35.7,13.7,49.3,0C993.4,965.6,993.4,943.5,979.7,929.8L979.7,929.8z"/></svg>`;

/* Article HTML arrives with resource refs already rewritten to the
   root-absolute /res/{dict}/… form by the server (RewriteEntryHTML,
   unit-tested in Go), so the click handlers below use those hrefs as-is.
   resURL is only the fallback for refs the server-side attribute regex
   cannot see (e.g. unquoted attributes in malformed dictionary HTML); it
   emits the same absolute form, so it never double-prefixes. Absolute
   (not relative) because articles also render inside srcdoc iframes whose
   base URL differs — /res/ resolves to the same origin URL everywhere. */
function resURL(dictID,ref){
  ref=ref.replace(/^sound:\/\//i,"").replace(/^file:\/\//i,"").replace(/^\.?\//,"");
  return "/res/"+dictID+"/"+ref;
}

/* shadow-root base style: sane defaults inside the sandbox; media flip
   back when the host carries data-dark (Dark-Reader approach) */
/* The role stylesheet for articles wudict writes itself (Go: internal/artmark).
   Substituted once by the server and used by BOTH article surfaces below —
   a shadow root and a sandboxed iframe cannot share a sheet object, but they
   can share these bytes, and a role that renders differently in the two would
   be a bug nobody would think to look for. */
const ARTCSS=`{{ARTCSS}}`;
/* The articles' default font, on both surfaces, and behind a dictionary's own
   font file when it has one (dictSide). */
const ARTICLE_FONT_STACK="-apple-system,Helvetica,Arial,sans-serif";

const shadowBase=`<style>
:host{all:initial;display:block;font-family:${ARTICLE_FONT_STACK};
  font-size:var(--wd-fs,15px);line-height:1.618;color:var(--wd-article-fg,#1a1a1a);word-break:break-word}
img,video,svg{max-width:100%;height:auto}
a{color:#5b7a99;cursor:pointer}
table{max-width:100%;border-collapse:collapse}
:host([data-dark]) :is(img,picture,video,svg,canvas,iframe,embed,object,[data-noinvert]){
  filter:invert(1) hue-rotate(180deg)}
${ARTCSS}
:host([data-brief]) .wu-sec{display:none}
</style>`;

/* ── @font-face hoisting ─────────────────────────────────────────────────
   A shadow root scopes ordinary rules, which is exactly why articles render
   in one. @font-face is the exception: a font family is matched against the
   DOCUMENT's font set, so a face declared inside a shadow tree is fetched,
   parsed — and then never selectable. AHD5 declares 'Minion New' (base64 TTF
   in ahd5.css) and every IPA glyph fell back to the default serif, which is
   what "Rendered font: Times New Roman" in devtools means.

   There is no scoped form of @font-face in CSS: a face is document-global or
   it does not exist. So we lift the FACES, and only the faces, up to the
   document and leave every other rule scoped where it belongs.

   We read them back out of CSSOM rather than re-parsing the CSS, because the
   browser has already parsed the sheet in order to render the article —
   ahd5.css is 2.9 MB, and parsing it a second time in JS to learn something
   the engine already knows would be pure waste.

   The iframe path needs none of this: an iframe is a real document, so faces
   declared in it work natively. */
const fontSheetsSeen=new Set();   // by absolute href — skip re-walking a linked sheet
const fontFacesSeen=new Set();    // by rule text — two dictionaries may ship one font
let fontSink=null;

/* Families the chrome itself resolves against. @font-face has no scope to
   hide behind, so a dictionary that redefined one of these would restyle the
   whole app around it. Dropping a dictionary's "Arial" costs nothing: the
   system face takes over, which is what it wanted anyway. The CSS generic
   names are here for the same reason: a face called "serif" would replace
   every generic serif on the page. */
const uiFamilies=new Set(["-apple-system","system-ui","blinkmacsystemfont","helvetica",
  "helvetica neue","arial","sans-serif","serif","monospace","ui-monospace","menlo","consolas",
  "cursive","fantasy","math","emoji","fangsong","ui-serif","ui-sans-serif","ui-rounded"]);

function faceFamily(rule){
  const f=(rule.style&&rule.style.getPropertyValue("font-family"))||"";
  return f.trim().replace(/^["']|["']$/g,"").toLowerCase();
}
/* Walks a sheet for @font-face, descending through @import (.styleSheet) and
   the grouping rules — @media, @supports, @layer (.cssRules). Reading
   .cssRules of a cross-origin sheet throws; a dictionary that links a CDN
   font is simply skipped rather than breaking the render. */
function collectFaces(sheet,out){
  let rules=null;
  try{rules=sheet.cssRules}catch(_){return}
  if(!rules)return;
  for(const r of rules){
    if(window.CSSFontFaceRule&&r instanceof CSSFontFaceRule){
      if(uiFamilies.has(faceFamily(r)))continue;
      if(fontFacesSeen.has(r.cssText))continue;
      fontFacesSeen.add(r.cssText);
      out.push(r.cssText);
    }else if(r.styleSheet)collectFaces(r.styleSheet,out);
    else if(r.cssRules)collectFaces(r,out);
  }
}
function hoistFaces(sheet){
  if(!sheet)return;
  const out=[];
  collectFaces(sheet,out);
  sinkFaces(out);
}
/* Declares faces in the document, where every shadow root sees them. */
function sinkFaces(out){
  if(!out.length)return;
  if(!fontSink){
    fontSink=document.createElement("style");
    fontSink.id="wudict-fonts";
    document.head.appendChild(fontSink);
  }
  fontSink.appendChild(document.createTextNode(out.join("\n")));
}

/* A dictionary's companion files (Go: server/companion.go, D204, D205): the
   font and the stylesheets beside its source, which its row serves (font,
   css). Null for a dictionary with neither.
   - The font (`face`, `rule`) is the font of every element of the articles,
     over the dictionary's own stylesheet: a person who put it there wants to
     see it, and stylesheets commonly name a generic stack on the article's
     outermost element, which a mere default would lose to. The price is named
     in the howto: a symbol or phonetic face the dictionary ships is replaced
     too. `rule` is one selector list for both surfaces - :host in a shadow
     root, :root>body in a frame; each matches nothing in the other. The face
     is named after the URL, which is the FILE and its version, so the
     dictionaries sharing a folder's font.ttf share one face, one download and
     one decoded copy, and a replaced file is a new face rather than a second
     rule for the old name.
   - The stylesheets (`links`: custom.css, then the dictionary's own) come
     after the article, so they win ties against the dictionary's stylesheet;
     Custom styles come later still and win against all of them. */
const dictSides=new WeakMap(); // row → its dictSide, built once per row
function dictSide(id){
  const d=id&&dicts.find(x=>x.id===id);
  if(!d||!d.font&&!d.css)return null;
  let s=dictSides.get(d);
  if(s)return s;
  s={face:"",rule:"",links:""};
  if(d.font){
    const fam=cssStr("wudict-font-"+d.font.slice(d.font.lastIndexOf("/")+1));
    s.face="@font-face{font-family:"+fam+";src:url("+cssStr(d.font)+");font-display:swap}";
    s.rule=":host,:host *,:root>body,:root>body *{font-family:"+fam+","+ARTICLE_FONT_STACK+"!important}";
  }
  for(const u of d.css||[])s.links+='<link rel="stylesheet" href="'+escAttr(u)+'">';
  dictSides.set(d,s);
  return s;
}
/* A dictionary's font face, declared in the document once. */
function sinkDictFace(s){
  if(!s.face||fontFacesSeen.has(s.face))return;
  fontFacesSeen.add(s.face);
  sinkFaces([s.face]);
}
/* A <link> in a shadow root loads asynchronously — .sheet is null until it
   has, so hoist on load as well as immediately (a warm sheet is already
   parsed by the time we look). Inline <style> is parsed synchronously and
   walked every render; that walk is strictly cheaper than the innerHTML
   parse we just paid for the same bytes, so it needs no sheet-level cache. */
function hoistShadowFonts(root){
  for(const el of root.querySelectorAll("style,link[rel~='stylesheet' i]")){
    if(!el.href){hoistFaces(el.sheet);continue}
    if(fontSheetsSeen.has(el.href))continue;
    fontSheetsSeen.add(el.href);
    if(el.sheet)hoistFaces(el.sheet);
    else el.addEventListener("load",()=>hoistFaces(el.sheet),{once:true});
  }
}

/* A shadow-root article of dictID: shadowBase, the dictionary's font rule,
   the article, then its companion stylesheets (dictSide). */
function articleWrap(dictID,body){
  const s=dictSide(dictID);
  if(!s)return shadowBase+body;
  sinkDictFace(s);
  return shadowBase+(s.rule&&"<style>"+s.rule+"</style>")+body+s.links;
}

function renderArticle(dd,body,dictID,frag){
  // Script-bearing articles (custom tooltips, MathJax, …) need a real
  // document scope: shadow roots neither execute <script> nor let
  // scripts see their content. Render those in a sandboxed iframe.
  if(/<script[\s>]/i.test(body))return renderFrame(dd,body,dictID,frag);
  // <dd> cannot host a shadow root; use an inner <div> as the sandbox
  const host=document.createElement("div");
  host.className="article";host.dataset.dict=dictID;
  const root=host.attachShadow({mode:"open"});
  root.innerHTML=articleWrap(dictID,body);
  // After innerHTML, and last in the cascade: adopted sheets order after the
  // root's own, so the user's rules win ties against the dictionary's.
  if(userSheet)root.adoptedStyleSheets=[userSheet];
  if(themeIsDark()){
    host.toggleAttribute("data-dark",true);
    if(!document.documentElement.hasAttribute("data-theme"))host.classList.add("autodark");
  }
  dd.appendChild(host);
  // After connecting: a <link> in a disconnected tree does not begin loading.
  hoistShadowFonts(root);
  return root;
}

let frameSeq=0;
function renderFrame(dd,body,dictID,frag){
  const fid="f"+(++frameSeq);
  const ifr=document.createElement("iframe");
  ifr.className="article frame";ifr.dataset.dict=dictID;ifr.dataset.fid=fid;
  ifr.setAttribute("sandbox","allow-scripts allow-same-origin allow-popups");
  ifr.style.height="90px";
  ifr.srcdoc=frameDoc(body,fid,themeIsDark(),dictID,frag);
  dd.appendChild(ifr);
  return null; // no shadow root: nothing for the caller to anchor into
}
/* What frameDoc writes around the article, and frameBody cuts it out by: the
   head ends before the article, and the sizing backstop below follows it. */
const FRAME_OPEN="</head><body>",
  FRAME_CLOSE="<style>:root,:root>body{height:auto!important;min-height:0!important;max-height:none!important}</style>";
/* The article a frameDoc holds; null for a document frameDoc did not write. */
function frameBody(doc){
  const a=doc.indexOf(FRAME_OPEN),b=doc.lastIndexOf(FRAME_CLOSE);
  return a<0||b<a?null:doc.slice(a+FRAME_OPEN.length,b);
}
function frameDoc(content,fid,dark,dictID,frag){
  // A frame is a document of its own: the page's faces do not reach it, so
  // the dictionary's font is declared here as well as used.
  const side=dictSide(dictID);
  return '<!DOCTYPE html><html class="'+(dark?'dark':'')+'"'+(dark?' data-dark':'')+'><head><meta charset="utf-8">'+
    /* Baked in, because a custom property cannot cross into another
       document; changes AFTER creation arrive by postMessage instead. */
    '<style>'+(side?side.face+side.rule:"")+
    'html{font-family:'+ARTICLE_FONT_STACK+';font-size:'+articleFS+'px;line-height:1.618;color:var(--wd-article-fg,#1a1a1a);background:var(--wd-article-bg,#fff);overflow-y:hidden}'+
    'body{margin:8px}img,video,svg{max-width:100%;height:auto}'+
    'html.dark{filter:invert(1) hue-rotate(180deg) brightness(.9) contrast(.92)}'+
    'html.dark :is(img,picture,video,svg,canvas,iframe,embed,object,[data-noinvert]){filter:invert(1) hue-rotate(180deg)}'+
    ARTCSS+
    '</style><script src="/assets/pick.js?v={{PICKJS}}"><\/script><script src="/assets/frame.js?v={{FRAMEJS}}" data-fid="'+fid+'" data-dict="'+(dictID||"")+
    '" data-speak="'+(speakOn?1:0)+'" data-frag="'+esc(frag||"").replace(/"/g,"&quot;")+'"><\/script>'+FRAME_OPEN+content+
    /* A stylesheet written for a full page sizes html and body from the
       VIEWPORT — LDOCE's ldoce.css opens with `html, body{height:100%}`. Here the
       viewport is a frame we sized from what the frame measured, so every
       measurement it can take is its own last answer handed back, and the article
       grows by its margins on every pass until the parent's 60000px clamp. The
       article is not wrong; it is simply not the document it was written for.
       This goes AFTER the content, not in <head>, because the article's own
       <link> is inside the body and would otherwise win on order at equal
       specificity; `:root, :root > body` outranks an `html body{...!important}`
       too. Nothing else is neutralised — an article may still make body a scroll
       container or paint it; only self-referential SIZING is refused.
       frame.js carries the matching backstop (D72). */
    FRAME_CLOSE+
    /* The companion stylesheets (dictSide): after the article's own <link>s,
       and after FRAME_CLOSE, so frameBody never carries them into a frame
       made again from this one. */
    (side?side.links:"")+
    /* The user's own article stylesheet, last of all: after the backstop, and
       after the dictionary's <link>s, which live in the body. The element is
       always emitted even when empty — frame.js addresses it by id to carry
       every later edit, and an element that sometimes does not exist is a
       branch on both sides of the bridge for no gain. */
    '<style id="wd-user">'+styleSafe(frameCSS())+'</style>'+
    '</body></html>';
}
/* bridge messages from article iframes */
const jsErrSeen=new Set();   // one console line per (dictionary, message) per session
addEventListener("message",e=>{
  const d=e.data||{};
  if(d.t==="h"&&d.fid){
    const f=document.querySelector('iframe[data-fid="'+CSS.escape(d.fid)+'"]');
    // A frame settles on its true height after insertion. In latch mode that
    // is the open section itself, which grows downward from its own top and
    // pushes only what is already below it. Under expand-all a frame above can
    // still move the reading position; there is no latch there and so no
    // section we are entitled to call the focused one (D73/M4).
    if(f)f.style.height=Math.min(Math.max((+d.h||0)+6,48),60000)+"px";
    // A frame that just reported its height has parsed: its marks exist now.
    // Coalesced, because this message arrives once per frame and again on
    // every reflow inside it.
    if(f&&navDet&&navDet.contains(f)){clearTimeout(navTimer);navTimer=setTimeout(navRefresh,200)}
    // ...and so do its <details> blocks, which give the section its switch;
    // the line a press of that switch is holding is put back (fullSettle).
    if(f){fullInit(f.closest("details.dict"));fullSettle(f)}
  }else if(d.t==="ref"&&d.w){
    // d.xdict is set when the author pointed at ANOTHER dictionary by name.
    searchFor(d.w,{scope:d.xdict?dictIDByName(d.xdict):d.dict,frag:d.frag});
  }else if(d.t==="pick"&&d.w){
    lookupSelection(d.w);                      // user's selection: tidied, global
  }else if(d.t==="open"&&d.url){
    /* An external link from a sandboxed article. The frame cannot open it
       itself without inheriting its own sandbox into the new tab (no
       allow-forms, so the destination's own search would be dead), and it must
       not navigate itself — that replaces the article with a website.
       The scheme test is NOT decoration. Opening a URL from here runs it in
       the TOP page's context, so a `javascript:` URL posted by a dictionary's
       own script would execute with our origin and our access to the article
       cache and the prefs API. An article can already open popups (the sandbox
       grants allow-popups), so nothing here widens what a dictionary can do —
       but this message must never become the one way it gains more.
       /res/ is admitted alongside http(s) because a DSL attachment — a PDF, a
       video container no browser plays — is served from OUR origin, and the
       article cannot usefully display it in place. It is a path-absolute
       reference with a fixed first segment, so it can only ever name this
       app's resource route: no scheme to smuggle, and "//host" cannot match. */
    if(/^https?:\/\//i.test(d.url)||/^\/res\//.test(d.url))
      window.open(d.url,"_blank","noopener,noreferrer");
  }else if(d.t==="key"&&typeof d.k==="string"){
    /* A keystroke that landed inside a sandboxed article (see frame.js). Once
       the user clicks into an article — to select a word, to follow a link —
       every key is delivered to THAT document and this page's shortcuts are
       dead, "/" included; there is no keyboard route back to the search box.
       The event itself cannot cross the boundary, so the character travels as
       data and is inserted here. This is the one place in this file that
       synthesizes input, which is why the `input` event has to be dispatched
       by hand for the debounced search to see it. */
    /* The two arrows are not typing: they walk the matches, the same as the
       chevrons and F3. They come through this channel because a click into an
       article moves focus into another document, where the app's own keydown
       listener can no longer hear anything. */
    if(d.k==="ArrowRight"||d.k==="ArrowLeft"){
      if(navWalkable())navGo(d.k==="ArrowRight"?1:-1);
      return;
    }
    if(d.k==="full"){fullKey();return} // Ctrl+* pressed inside a frame
    // Space inside a frame: pause or resume read aloud; else what Space does
    // on a page - a screen down, Shift+Space up (D192 Am. 4)
    if(d.k==="space"){
      if(!d.up&&window.wuSpeak&&wuSpeak.space(!!d.r))return;
      const h=innerHeight-$("bar").getBoundingClientRect().bottom;
      scrollBy({top:(d.up?-1:1)*Math.max(40,h*0.875),behavior:"smooth"});
      return;
    }

    // Escape inside a frame: the same layers as on the page, outermost first
    if(d.k==="Escape"){
      if(!$("azAsk").hidden)askAZ(false);
      else if($("panel").classList.contains("show"))hidePanel();
      else if(!(window.wuSpeak&&wuSpeak.esc()))escPage();
      return;
    }
    const qi=$("q");
    if(qi.disabled)return;
    if(d.k==="/"){qi.focus();qi.select();return}
    if(d.k.length!==1)return;
    qi.focus();
    qi.value+=d.k;
    qi.dispatchEvent(new Event("input",{bubbles:true}));
  }else if(d.t==="jserr"&&d.fid){
    /* A dictionary's own script threw. That is not fatal to us and must not
       interrupt reading - but a dead article and a working one look identical,
       and "clicking does nothing" is otherwise the entire diagnostic surface.
       Say it once, where the dictionary is named, and mark its row. */
    const key=(d.dict||"")+"\n"+(d.msg||"");
    if(!jsErrSeen.has(key)){
      jsErrSeen.add(key);
      console.warn(`wudict: ${dictName(d.dict)} script error: ${d.msg}`+
        (d.src?` (${d.src}:${d.line}:${d.col})`:""));
    }
    const f=document.querySelector('iframe[data-fid="'+CSS.escape(d.fid)+'"]');
    const sum=f&&f.closest("details.dict")?.querySelector(":scope>summary");
    if(sum&&!sum.querySelector(".jserr")){
      const s=document.createElement("span");
      s.className="jserr";s.textContent="\u26a0";
      s.title="This dictionary's own script failed: "+(d.msg||"script error");
      sum.appendChild(s);
    }
  }else if(d.t==="sel"&&d.fid){
    // A selection inside a sandboxed article (frame.js): read aloud (D148).
    if(!speakOn)return;
    const f=document.querySelector('iframe[data-fid="'+CSS.escape(d.fid)+'"]');
    if(!f||e.source!==f.contentWindow)return;
    const go=()=>window.wuSpeak.frame(f,d);
    if(window.wuSpeak)go();
    else if(d.s&&speakCan())speakWake().then(go,err=>console.warn("wudict:",err.message));
  }else if((d.t==="say"||d.t==="hush"||d.t==="nonext")&&d.fid){
    // A second tap on a mark inside a sandboxed article, Escape or a tap on
    // nothing there, or no next unit to read (D192).
    if(!speakOn||!window.wuSpeak)return;
    const f=document.querySelector('iframe[data-fid="'+CSS.escape(d.fid)+'"]');
    if(!f||e.source!==f.contentWindow)return;
    if(d.t==="say")wuSpeak.frameToggle(f);else if(d.t==="hush")wuSpeak.hush();else wuSpeak.noNext();
  }else if(d.t==="anchor"&&d.fid){
    // an in-article jump inside a sandboxed iframe. The iframe is sized to its
    // content and never scrolls itself, so the position it reports is relative
    // to its own top and the PAGE is what has to move.
    const f=document.querySelector('iframe[data-fid="'+CSS.escape(d.fid)+'"]');
    if(f)revealAt(f.getBoundingClientRect().top+(+d.y||0),f.closest("details.dict"));
  }
});

/* §status service — the status line, the busy spinner, fetchStream */
/* status with fade + minimum display time: new messages replace the
   current one immediately, but clearing waits until the message has been
   readable for STATUS_MIN ms. Hiding removes .show and leaves the last
   text in #statusMsg: its textContent is no proof of a visible message;
   .show, the computed opacity and the row height are. */
const STATUS_MIN=1200;
let statusTs=0,statusTimer=null,statusPending,statusOwner=null;
/* `owner` lets a long-running writer retract its own message without
   clobbering whatever spoke after it, so a stale warning cannot sit there
   unretracted. */
function setStatus(html,owner){
  statusPending=html;
  statusOwner=html?(owner??""):null;
  clearTimeout(statusTimer);
  const el=$("status");
  const apply=()=>{
    // the text goes in the inner .txt; .show drives the row from 0fr to 1fr
    if(statusPending){$("statusMsg").innerHTML=statusPending;el.classList.add("show");statusTs=Date.now()}
    else{el.classList.remove("show");statusTs=0}
  };
  // every displayed message stays readable for STATUS_MIN; bursts of
  // updates coalesce to the latest one
  const left=STATUS_MIN-(Date.now()-statusTs);
  if(el.classList.contains("show")&&left>0){statusTimer=setTimeout(apply,left);return}
  apply();
}
function clearStatus(owner){if(statusOwner===owner)setStatus("")}

/* Search progress: the field's own leading glyph, not a line of text.
   Most searches settle in 200–600ms, and a spinner shown at t=0 for 180ms is
   a FLASH — perceptually worse than no indicator, because it reads as a
   glitch rather than as work. BUSY_DELAY (φ⁻³ s, one rung of --t-*) holds it
   back until a search is slow enough to be worth explaining.

   There is deliberately NO minimum-display timer. The 382ms opacity
   transition already is one: a spinner cancelled part-way through its fade-in
   reverses from wherever it reached, so it can never strobe — it can only
   leave a ghost. Guaranteeing that in CSS rather than in a timer removes any
   "wait for it to disappear" contract; the indicator is free to
   go the instant the results are there, because it never arrived hard enough
   to owe the user a departure. */
const BUSY_DELAY=236;
let busyTimer=null,busyWanted=false;
function setBusy(on){
  busyWanted=on;
  clearTimeout(busyTimer);
  const box=$("qbox");
  if(!on){box.classList.remove("busy");return}
  if(box.classList.contains("busy"))return; // already spinning: leave it alone
  busyTimer=setTimeout(()=>{if(busyWanted)box.classList.add("busy")},BUSY_DELAY);
}

/* read a newline-delimited JSON response, invoking onMsg per record as it
   arrives — this is what lets each dictionary render the instant it is
   ready instead of waiting for the whole fan-out (progressive results).
   `etag` makes it a revalidation: false back means 304, the answer the caller
   already holds still stands. A conditional header set by the page turns the
   browser's own cache off for the request (Fetch), so the 304 reaches us. */
async function fetchStream(url,onMsg,signal,etag){
  const init={};
  if(signal)init.signal=signal;
  if(etag){init.headers={"If-None-Match":etag};init.cache="no-store"}
  const resp=await fetch(url,init);
  if(etag&&resp.status===304)return false;
  if(!resp.ok){let e;try{e=(await resp.json()).error}catch(_){}throw Object.assign(new Error(e||resp.statusText),{status:resp.status})}
  const reader=resp.body.getReader(),dec=new TextDecoder();let buf="";
  for(;;){
    const{value,done}=await reader.read();
    if(done)break;
    buf+=dec.decode(value,{stream:true});
    let nl;
    while((nl=buf.indexOf("\n"))>=0){
      const line=buf.slice(0,nl).trim();buf=buf.slice(nl+1);
      if(line)onMsg(JSON.parse(line));
    }
  }
  buf=buf.trim();if(buf)onMsg(JSON.parse(buf));
  return true;
}
/* §results surface — the results: notes, deferred dictionaries, arrival order, sections, doSearch */
/* The names the search answers carried, for a dictionary the list has not
   delivered yet: a link is answered before the list is in (bootEarly). */
const hitNames=new Map();
function dictName(id){
  const d=dicts.find(x=>x.id===id);
  return d?dictLabel(d):titles.get(id)||hitNames.get(id)||id;
}
/* Says what was searched and offers the way out, placed under the results
   rather than in the status line: the scope is a property of what is on
   screen, so it should live and die with it instead of fading on a timer. */
/* `why` is what scoped the search (scopeWhyOnce): "" a followed link, "fav" a
   favourite opened where it was starred, "random" the random word. A scope is
   one id, or for a favourite starred in several dictionaries a list of them. */
function scopeNames(scope){
  const n=String(scope).split(",").map(id=>`<b>${esc(dictName(id))}</b>`);
  return n.length<2?n[0]:n.slice(0,-1).join(", ")+" and "+n[n.length-1];
}
function scopeNote(id,why){
  const div=document.createElement("div");
  div.className="scopenote";
  const name=scopeNames(id),one=!String(id).includes(",");
  div.innerHTML=(why==="fav"?`Your favourite in ${name}`:why==="random"?`A random word from ${name}`:`Followed a link inside ${name}`)+
    ` — only ${one?"this dictionary was":"these dictionaries were"} searched. <span class="widen">Search all dictionaries</span>`;
  return div;
}
/* Said once, after the automatic widening, so the user learns what the link
   claimed and what actually happened — silently searching everything would
   look identical to the link having been global all along. */
function widenNote(id,q,why){
  const div=document.createElement("div");
  div.className="scopenote";
  const name=scopeNames(id);
  div.innerHTML=`“${esc(q)}” is ${why==="fav"?"no longer":"not"} in ${name}`+
    (why==="fav"?", where you starred it":why==="random"?"":", where the link came from")+
    ` — all dictionaries were searched instead.`;
  return div;
}
/* The headwords spelled like a query that found nothing (D206): each looks
   itself up. Buttons, so the keyboard reaches them. */
function similarLine(words){
  const p=document.createElement("p");
  p.className="similar";
  p.append("Similar headwords: ");
  words.forEach((w,i)=>{
    if(i)p.append(" · ");
    const b=document.createElement("button");
    b.type="button";b.className="simw";b.dataset.w=w;b.textContent=w;
    p.append(b);
  });
  return p;
}
$("out").addEventListener("click",e=>{
  if(e.target.classList.contains("simw")){searchFor(e.target.dataset.w,{pick:true});return}
  if(!e.target.classList.contains("widen"))return;
  navRecord="push"; // widening is a state worth having a Back button for
  doSearch();       // no scopeOnce set: the search runs at the selector's scope
});
/* The name to put on a section, preferring what the dictionary list already
   knows. A hit whose open never happened — deferred, or a failed open — carries
   no metadata, so the server falls back to the file name and the section reads
   "Dorland 32th.mdx" while its neighbours read properly. /api/dicts already has
   the real name from a cheap header probe; nothing has to be opened to use it. */
function hitName(h){
  const d=dicts.find(x=>x.id===h.dict);
  return d?dictLabel(d):titles.get(h.dict)||h.name||h.dict;
}
/* Whether this device is touched or pointed at, which is the difference
   between "tap" and "click" and nothing else. Read once: it does not change
   under a running page in any way worth re-rendering for. */
const TAPS=matchMedia("(pointer:coarse)").matches;

/* A deferred dictionary (server: streamMsg.Deferred) was not searched because
   this query was already carrying as much newly-opened dictionary as its
   memory budget allows — a phone-only default, and only ever while the
   dictionary is still unprepared. It is NOT an error and must not look like
   one: nothing is broken, nothing is misconfigured, and there is exactly one
   thing to do about it, which is to open the section. That opening re-queries
   this dictionary alone, which the server does not cap, and which also puts it
   in line to be prepared — so the same tap answers the question now and stops
   it being asked again. */
/* The label a deferred section wears. "indexing…" means the server already
   has this dictionary in its front ingest queue because something asked for it
   by name — it is NOT a disabled state, and the section stays tappable: the
   uncapped single-dictionary search answers in seconds while the ingest behind
   it takes minutes. What it stops is the page offering the same tap over and
   over at a dictionary that is already doing the work, which reads as the first
   tap having done nothing. */
function deferLabel(indexing){
  return indexing?"indexing…":(TAPS?"tap":"click")+" to search";
}
function loadDeferred(det,box,h,mode,q){
  if(det.dataset.loading)return;
  det.dataset.loading="1";
  const cnt=det.querySelector(".count");
  if(cnt)cnt.innerHTML='<span class="spin"></span>searching…';
  let shown=false;
  fetchStream("/api/search?q="+encodeURIComponent(q)+"&mode="+mode+"&hl="+(hlOn?1:0)+"&dict="+encodeURIComponent(h.dict)+"&n=25",msg=>{
    // The user has moved on: a new search replaced every box, so this one is
    // detached and writing into it would paint nothing at a cost.
    if(msg.t!=="hit"||!box.isConnected)return;
    shown=renderSlot(box,msg,mode,q,25).shown;
    const nd=box.querySelector("details.dict");
    if(nd){nd.open=true;fillSection(nd)} // it was open when they asked; it stays open
  },searchAC&&searchAC.signal).then(()=>{
    if(shown||!box.isConnected)return;
    // Answered, and the answer is "not in this one". Saying so is the whole
    // point — a section that vanished under the finger it was tapped with
    // would read as a bug.
    box.innerHTML=`<details class="dict" open><summary>${esc(hitName(h))}`+
      `<span class="count">no results</span></summary></details>`;
  }).catch(err=>{
    if(!box.isConnected)return; // superseded and already off screen
    // Re-arm either way: the section stays tappable and a second try is one
    // more tap. An abort is not a failure — the search that owned this card was
    // replaced — so it restores the offer rather than accusing the dictionary.
    delete det.dataset.loading;
    det.open=false;
    if(!cnt)return;
    const aborted=err.name==="AbortError";
    cnt.classList.toggle("hint",aborted); // an error is not an offer: drop the link colour
    cnt.textContent=aborted?deferLabel(det.dataset.indexing==="1")
                           :"⚠ "+(err.message||"could not search this dictionary");
  });
}
/* render one dictionary's results into its ordered slot box; returns
   {shown,results}. shown = something visible (results/error/upgrade);
   results = actual entries (drives auto-open + empty-state). */
/* ── Arrivals never land above what the user is reading (D73) ───────────
   The slots are already in the user's dictionary order before any result
   exists — the server sends the list on `begin` and every hit carries its
   index — so nothing here ever REORDERS by rank. What must not move is the
   open section and the reading position, which is a different problem wearing
   the same clothes.

   `openedIdx` is the latch. It lives at module scope, not inside doSearch,
   because a click on a summary has to be able to take it: -1 is "the user
   decided", and no arrival may argue. It is re-armed to null on `begin`.

   `promote` is the whole shift fix, and it is a layout decision rather than a
   scroll correction. When a dictionary takes the open slot, every slot above
   it that is STILL EMPTY moves below it. Empty boxes have no content and no
   height, so this is provably zero visual change — not smoothed, not animated,
   zero, at any scroll offset and in every browser — and from that instant no
   later arrival can insert above the section being read. The pile-up cannot
   happen because there is nowhere above to pile.

   The winner is by definition the first slot to render, so at the moment of
   promotion it is already what the eye sees at the top; this only makes the
   DOM agree. Boxes above it that already said something (deferred, error,
   skipped) are left exactly where they are — that content is on screen, it
   cannot grow, and moving it would be the real motion we are avoiding.

   The accepted cost: a higher-preference dictionary that answers later is
   displayed below the winner. Preference order is preserved among all the
   others. This is the Spotlight "Top Hit" / omnibox default-match shape — the
   item you are acting on is pinned, the ranked list follows.

   Not a compensating scrollBy: that cannot help the commonest case (at
   scrollY 0 there is nothing to scroll back to, yet that is exactly where a
   freshly opened definition is read), and programmatic scrolling breaks
   workflows that are none of our business. Reordering nothing-sized boxes
   costs nothing and needs no browser to cooperate. Under expand-all there is no latch and so no
   winner: nothing is promoted, and Chromium's native scroll anchoring is left
   to do what it already does. */
let openedIdx=null;
/* The hold that "My order" needs, and the deadline that makes it shippable
   (D142). Under that strategy a slot may not open until every slot ABOVE it
   has reported, so the time to know the winner is max() over the prefix rather
   than min() over everything — you cannot know dictionary #1 has nothing until
   #1 has answered, and no architecture removes that.

   700ms bounds it. The input debounce is already 300ms and D73 records that
   500ms to a first definition is past the point where the UI feels immediate,
   so 700ms after `begin` is the outer edge of "the app is answering". On a
   prepared library (D20, the primary mode) the prefix resolves in milliseconds
   and this never fires; `deferred`, `error`, `skipped` and empty all resolve a
   slot instantly too. When it does fire the strategy degrades to the default —
   the best answer already in hand opens, and every later arrival is too late.
   Worst case is therefore Fastest plus 700ms, and never a blank screen: the
   spinner is already spinning, so the hold needs no UI of its own (D102).

   Module scope, next to the latch it guards, because the summary-click handler
   must be able to cancel it from outside any one search. */
const OPEN_BARRIER_MS=700;
let barrier=null;
function promote(boxes,i){
  let ref=boxes[i];
  for(let k=0;k<i;k++){
    const b=boxes[k];
    if(b.firstChild)continue; // already visible: leave it above, untouched
    ref.after(b);ref=b;       // in order, so preference survives among them
  }
}
function renderSlot(box,h,mode,q,perDict,group){
  box.innerHTML="";
  if(h.deferred){
    const det=document.createElement("details");
    det.className="dict";
    det.dataset.deferred=h.dict; // also what excludes it from expand-all
    if(h.indexing)det.dataset.indexing="1";
    det.innerHTML=`<summary>${esc(hitName(h))}`+
      `<span class="count hint">${deferLabel(h.indexing)}</span></summary>`;
    // `toggle` does not bubble, so this is bound to the element rather than
    // delegated on #out. It is not `once`: a failed load re-arms itself.
    det.addEventListener("toggle",()=>{if(det.open)loadDeferred(det,box,h,mode,q)});
    box.appendChild(det);
    // shown, but NOT results: a deferred dictionary has said nothing about the
    // word yet, so it must not suppress the empty state or satisfy the
    // link-scope widening — and it must never be the section auto-opened,
    // which would fetch it without anyone asking.
    return{shown:true};
  }
  if(h.error){
    box.innerHTML=`<details class="dict"><summary>${esc(hitName(h))}<span class="count">⚠ ${esc(h.error)}</span></summary></details>`;
    return{shown:true};
  }
  if(h.skipped){
    // A skipped dictionary is not a dead end: offer to add the index this
    // search needed, right where it was missed. Wildcard needs only the
    // headword index ("base", what the panel's index chip builds).
    const feat=mode==="fts"?"fts":mode==="wildcard"?"base":"";
    if(feat){
      /* But it has not answered the QUERY - it has answered about itself, and
         a slot in the answer list is for answers. On a corpus where the heavy
         indexes are the exception (155 dictionaries, 2 with full-text), the
         offers arrive first because having no index is instant, they are not
         empty so `promote` may not move them, and the one dictionary that did
         answer ends up under a wall of identical lines. So when the search
         spans more than one dictionary they are collected into a single line
         below the results (`noIndexRow`) and this slot stays empty - which is
         what makes it promotable, and what puts the answer back on top.

         A search aimed at ONE dictionary still gets the offer in place: there
         is no wall to build, and nothing above it to bury. That is also why a
         link-scoped search keeps its own `shown`, and with it the guard that
         stops a scoped miss from silently widening. */
      if(group)return{shown:true,noIndex:{dict:h.dict,name:hitName(h),feat}};
      box.innerHTML=`<details class="dict"><summary>${esc(hitName(h))}`+
        `<span class="upgrade" data-id="${h.dict}" data-feat="${feat}">add the ${FEAT_NAME[feat]} to this dictionary</span></summary></details>`;
      return{shown:true};
    }
    return{};
  }
  if(!h.results?.length)return{};
  const det=document.createElement("details");det.className="dict";
  const more=h.results.length>=perDict?`<span class="more" data-id="${h.dict}">more…</span>`:"";
  // Only for a multi-word full-text query: a single word has no phrase to fail
  // at, and every other mode has no ladder at all. h.partial: the phrase was
  // looked for in the best matches only (an archive's own index, D194), so
  // "not found" is said of those. h.more: so was this answer, and the count
  // is a floor.
  const rung=mode==="fts"&&/\s/.test(q||"")&&(h.rung==="near"||h.rung==="words")
    ?`<span class="rung">phrase not found${h.partial?" in the best matches":""} · ${h.rung==="near"?"words proximity":"words anywhere"} · </span>`:"";
  det.innerHTML=`<summary><span class="dname">${esc(hitName(h))}</span><span class="count">${rung}${h.results.length}${more||h.more?"+":""} result${h.results.length===1?"":"s"}</span>${more}</summary>`;
  // the question this section answers, for asking it again with marks (findRun)
  det.wuAsk={q,mode,dict:h.dict,per:perDict};
  det.firstElementChild.appendChild(findButton(det));
  const anchor=anchorOnce&&anchorOnce.dict===h.dict?anchorOnce:null;
  if(anchor)anchorOnce=null;
  det.wuFill=()=>{
    const dl=document.createElement("dl"),roots=[];
    det.appendChild(dl); // connected before rendering: see hoistShadowFonts
    for(const r of h.results){
      const dt=document.createElement("dt");dt.textContent=r.Headword;
      dt.appendChild(starButton(r.Headword,h.dict));
      const dd=document.createElement("dd");dd.dataset.dict=h.dict;
      dl.appendChild(dt);dl.appendChild(dd);
      roots.push(renderArticle(dd,r.Body,h.dict,anchor&&r===h.results[0]?anchor.frag:""));
    }
    fullInit(det);
    // An `entry://Word#frag` link: put the fragment on screen. Shadow-DOM
    // articles are measured next frame, once laid out; iframe ones jump
    // themselves - frameDoc has already been handed the fragment.
    if(anchor&&roots[0])requestAnimationFrame(()=>{
      const el=anchorTarget(roots[0],anchor.frag);
      if(el){det.open=true;fullReveal(det,el);revealAt(el.getBoundingClientRect().top,det)}
    });
  };
  det.addEventListener("toggle",()=>{if(det.open)fillSection(det);else if(det===findDet)findClose()});
  det.open=expandAll;
  box.appendChild(det);
  if(det.open||anchor)fillSection(det);
  return{shown:true,results:true};
}
/* A section's articles are rendered the first time it opens, not when its
   results arrive. In an "All dictionaries" answer the closed sections are most
   of the answer, and rendering them on arrival paid for a shadow root or an
   iframe per article - their stylesheets, images and dictionary scripts - on
   every search, for sections nobody opened. Every path that opens a section
   calls this synchronously, before anything measures or walks what is inside;
   the toggle listener catches any other. */
function fillSection(det){
  const f=det&&det.wuFill;
  if(f){det.wuFill=null;f()}
}

/* One line for every dictionary the mode could not search, built as they
   arrive: the count is the part that gets read, the per-dictionary offer is
   the part that gets acted on, and it is closed because a hundred and fifty
   names are a reference, not a result. Appended to `out` after every slot box
   (they are all created on `begin`), so it stays below the answers. */
function noIndexRow(el,out,info){
  if(!el){
    el=document.createElement("details");
    el.className="dict noindex";
    el.innerHTML='<summary></summary><div class="noidx"></div>';
    out.appendChild(el);
  }
  const list=el.lastElementChild,row=document.createElement("div");
  row.innerHTML=`<span>${esc(info.name)}</span>`+
    `<span class="upgrade" data-id="${info.dict}" data-feat="${info.feat}">add</span>`;
  list.appendChild(row);
  const n=list.childElementCount;
  el.firstElementChild.textContent=
    `${n} dictionar${n===1?"y has":"ies have"} no `+FEAT_NAME[info.feat];
  return el;
}

async function doSearch(ev){
  if(ev)ev.preventDefault();
  const q=$("q").value.trim();
  if(!q)return;
  // consumed before the first await, so the history wrapper below can still
  // read which scope was used
  const scope=scopeOnce;scopeOnce=null;lastScope=scope;
  const why=scope?scopeWhyOnce:"";scopeWhyOnce="";lastScopeWhy=why;
  const commit=commitOnce;commitOnce=false; // this query was asked for, not typed
  const widened=widenedFrom;widenedFrom=null; // set by the fallback below
  const widenWhy=widenedWhy;widenedWhy="";
  staleWidened=null; // any search but the deferred re-run (loadDicts) drops it
  const pick=ev?false:pickOnce!==null?pickOnce:lastPick&&q===lastQuery;
  pickOnce=null;lastPick=pick;
  // ||"all" is the floor under a selection that no longer exists: assigning
  // an id the <select> does not have leaves .value empty, and a saved id or a
  // ?dict= from an older library can do exactly that.
  const mode=pick?"exact":$("mode").value,dictSel=scope||$("dict").value||"all",seq=++searchSeq;
  // abort the previous in-flight search so the server stops streaming
  // results nobody will render (superseded typing / mode change).
  if(searchAC)searchAC.abort();
  searchAC=new AbortController();
  const signal=searchAC.signal;
  lastQuery=q;
  // No "Searching…" text: the spinner alone says it, and saying it twice
  // cost a permanently reserved line above the results.
  setBusy(true);
  // "All" queries the enabled dictionaries in preference order (fewer
  // results each); a specific pick queries just that one (more results).
  let dictParam,perDict;
  // A group resolves to a LIST of ids here and is sent as one, exactly like
  // "all": the server has no notion of a group, and giving it one would mean
  // versioning a taxonomy across two processes to save a join over 105 rows.
  const ids=dictSel==="all"?enabledOrderedIds():dictSel.startsWith("g:")?groupIds(dictSel):null;
  lastFromList=!!ids;
  if(ids){
    if(!ids.length){
      // "You disabled them all" is only knowable once the list is complete:
      // mid-stream, the dictionaries that arrived may all be disabled while
      // dozens still on their way are not. So the accusation waits for a
      // settled, non-empty list, and until then this reads as what it is —
      // still loading — and re-runs itself when the rest lands (D30).
      const settled=(phase==="ready"||phase==="failed")&&dicts.length>0;
      const lbl=dictSel==="all"?"":groupLabel(dictSel);
      setBusy(false); // nothing was ever sent; both branches below are statements
      setStatus(settled
        ?(lbl?`⚠ Nothing enabled under “${esc(lbl)}” — enable some in the ☰ panel`
             :"⚠ All dictionaries are disabled — enable some in the ☰ panel")
        :'<span class="spin"></span>'+esc(readyCount()));
      // the re-run is still the widening this search was, and says so
      if(!settled){staleSearch=true;staleWidened=widened;staleWidenWhy=widenWhy}
      return;
    }
    dictParam=ids.join(",");
    // One dictionary is one dictionary however it was arrived at: a group that
    // narrows to a single member earns the deep answer, not the 5-hit summary.
    perDict=ids.length===1?25:5;
  }else{dictParam=dictSel;perDict=25}
  const out=$("out");
  /* Never blank between two answers (D73/M2). Clearing on `begin` would make
     every keystroke-pause a full → empty → full flash: two motions where one
     will do, and an empty results area reads as a failure followed by a
     recovery.

     So the new generation's boxes are appended BELOW the previous answer —
     they are empty divs, so nothing moves and nothing is visible — and the old
     content is dropped only once there is something to replace it with.

     Appended rather than built in a DocumentFragment and swapped in: a shadow
     root's inline <style> has a null `.sheet` until it is connected to a
     document, so rendering an article off-document would silently drop every
     inline @font-face it declares (hoistShadowFonts). The box a slot renders
     into is attached for its whole life here. */
  let boxes=[],anyShown=false,anyResults=false,stale=null,similarWords=[];
  /* The resolution frontier (D142). `resolved[i]` is set by the slot's wave-1
     hit whatever it said; `ready[i]` holds its <details> only if it actually
     produced RESULTS, so a deferred, errored or skipped section can never be
     the one that opens. `frontier` is the lowest index still unheard from. */
  /* `limit` is how many sections this generation may open by itself (the
     reader's "Open" choice, fixed on `begin`); `opened` counts them. */
  let resolved=[],ready=[],frontier=0,limit=1,opened=0;
  const openSlot=i=>{
    const det=ready[i];
    if(!det||det.open)return false;
    det.open=true;fillSection(det);openedIdx=i;promote(boxes,i);
    // The hold ends when the count is reached, not at the first open: until
    // then the frontier keeps the later sections in the reader's order.
    if(++opened>=limit){clearTimeout(barrier);barrier=null}
    // The walk and the jump to the first mark belong to the FIRST section
    // only: repeated for a second one they would pull the reader away from it.
    if(opened>1)return true;
    if(markedAnswer)navAttach(det);
    // Not deferred to a frame: it observes its own timing, because the section
    // it was just handed is not laid out yet.
    if(commit&&mode==="fts"&&hlOn&&!anchorOnce)revealFirstMark(det);
    return true;
  };
  /* All strategies, one function — which is why they cannot drift apart. In
     "My order" (every count) the hold walks the prefix, opening what has a
     result, and stops at the first slot that has not spoken; once the
     deadline has passed (barrier===null) or the prefix is exhausted it falls
     through to the walk at the bottom and takes the best answers in hand. In
     "Fastest" `barrier` is always null and `limit` is 1, so that walk runs
     from the first hit, where `ready` holds exactly one entry: that one
     opens, which is byte-for-byte what this app did before D142. */
  const settle=()=>{
    // the count is reached, or the user decided (-1)
    if(expandAll||openedIdx===-1||opened>=limit)return;
    if(orderFirst&&barrier!==null&&frontier<boxes.length){
      while(frontier<boxes.length&&resolved[frontier]){
        if(openSlot(frontier)&&opened>=limit)return;
        frontier++;
      }
      return;
    }
    for(let i=0;i<boxes.length&&opened<limit;i++)openSlot(i);
  };
  // Not part of `anyShown`: these are the dictionaries that were NOT searched,
  // and the empty state below has to be able to tell the difference.
  let noIdx=null,noIdxCount=0;
  let morphNote=null,morphAll=null;const morphSeen=new Set();
  const swap=()=>{if(stale){for(const n of stale)n.remove();stale=null}};
  try{
    await fetchStream("/api/search?q="+encodeURIComponent(q)+"&mode="+mode+"&hl="+(hlOn?1:0)+"&dict="+encodeURIComponent(dictParam)+"&n="+perDict,msg=>{
      if(seq!==searchSeq)return; // superseded by a newer search
      if(msg.t==="begin"){
        navDetach(); // the section it was walking is about to be replaced
        markedAnswer=mode==="fts"&&hlOn; // only a marked answer has anything to walk
        stale=[...out.childNodes];
        boxes=(msg.slots||[]).map(()=>{const b=document.createElement("div");out.appendChild(b);return b});
        openedIdx=null; // re-arm the latch: a new generation, a new decision
        resolved=boxes.map(()=>false);ready=boxes.map(()=>null);frontier=0;
        limit=!orderFirst?1:openAll?Infinity:openN;opened=0;
        clearTimeout(barrier);barrier=null;
        // Only where it can bite: one slot satisfies any prefix immediately,
        // and under expand-all there is no latch to hold back.
        if(orderFirst&&!expandAll&&boxes.length>1)
          barrier=setTimeout(()=>{barrier=null;if(seq===searchSeq)settle()},OPEN_BARRIER_MS);
        // a list that could not be loaded under an early answer (loadDicts)
        // is still not loaded: an answer arriving does not take that back
        if(statusOwner!=="dicts")setStatus("");
      }else if(msg.t==="hit"){
        const box=boxes[msg.i];if(!box)return;
        if(msg.name)hitNames.set(msg.dict,msg.name);
        namePending(msg);
        const res=renderSlot(box,msg,mode,q,perDict,boxes.length>1);
        if(res.shown)swap(); // including the grouped line: it is this generation's first paint
        if(res.noIndex){noIdx=noIndexRow(noIdx,out,res.noIndex);noIdxCount++}
        else if(res.shown)anyShown=true;
        if(res.results)anyResults=true;
        /* The latch (D73/M3). Up to `limit` sections open themselves per
           generation (one unless the reader chose more) and none is taken
           back: a dictionary that finishes later fills its own position and
           stays shut.

           Promoting a higher-ranked latecomer would close the section being
           read — a definition would appear, be read into, and vanish under the
           reader because a slower dictionary was ranked higher. Ranking is a
           property of the query; a reading in progress is a commitment, and it
           outranks it. Which dictionary wins the slot is the user's to
           choose (D142) — soonest, or highest in their own list — but that
           invariant is not: whichever strategy is in force, nothing that opens
           here ever closes, moves or reopens under a reader.

           `res.results`, not `res.shown`: deferred, errored and skipped
           sections have said nothing about the word and must never be the one
           that opens — auto-opening a deferred one would fetch it unasked.
           They still RESOLVE the slot, though, which is what lets a prefix of
           dead ends fall through instantly instead of holding the screen. */
        resolved[msg.i]=true;
        if(res.results&&!ready[msg.i])ready[msg.i]=box.querySelector("details.dict");
        settle();
      }else if(msg.t==="similar"){
        /* Sent only when nothing was found, lemmas included (D206): shown
           under "No results" at the end. */
        similarWords=msg.words||[];
      }else if(msg.t==="morph"){
        /* The server lemmatizes the dictionaries that came back empty, and
           sends this only when the retry actually found something — so the
           notice can never stand over an empty list. Each detected language
           answers with its own lemma, so several may arrive; they are
           collected into one line rather than stacked. Placed above the
           results because it says what was searched for, and that has to be
           read first.

           Two wordings, because the wave is per dictionary: the word may have
           been found in some dictionaries and lemmatized only for the rest.
           `anyResults` is latched at the FIRST morph message — every later one
           arrives after this wave's own hits have already set it. */
        if(!boxes.length||!msg.to||morphSeen.has(msg.to))return;
        if(morphAll===null)morphAll=!anyResults;
        morphSeen.add(msg.to);
        if(!morphNote){
          morphNote=document.createElement("div");
          morphNote.className="scopenote morphnote";
          out.insertBefore(morphNote,boxes[0]);
        }
        const forms=[...morphSeen].map(w=>`<b>${esc(w)}</b>`).join(", ");
        morphNote.innerHTML=morphAll
          ?`Nothing found for “${esc(msg.from||q)}” — showing results for ${forms}`
          :`Some dictionaries do not list “${esc(msg.from||q)}” — also showing results for ${forms}`;
      }else if(msg.t==="end"){
        // Nothing further can resolve the frontier, so release the hold and
        // let the best answer in hand take the slot (D142). A no-op in every
        // ordinary search: the last hit's settle() has already decided.
        clearTimeout(barrier);barrier=null;settle();
        // A cross-reference that its own dictionary cannot answer is not a
        // dead end — widen once, and say that is what happened. The re-run
        // carries no scope, so it cannot recurse.
        // !anyShown, not !anyResults: a dictionary that reported an error, or
        // that lacks the index this mode needs, has not said "no such word" —
        // widening would throw away its "enable substring search" offer.
        if(scope&&!anyShown){
          anchorOnce=null;   // the fragment addressed an article we did not find
          widenedFrom=scope;widenedWhy=why; // reported on the next search's end, not here:
          navRecord="replace";// the re-run's own "Searching…" would overwrite it
          doSearch();         // and the URL must lose its now-false `from`
          return;                 // NOT swapped: the old answer holds the
        }                         // screen until the re-run has something
        swap();                   // nothing came, or everything did: commit
        // (the empty-state innerHTML below also clears the boxes — they are empty)
        /* "No results" is a statement about the dictionaries that were
           actually searched. If every slot lacked the index, none was, and the
           no-index line IS the answer; otherwise the line keeps its place
           under the empty state, which innerHTML would otherwise drop. */
        if(!anyShown&&noIdxCount<boxes.length){
          out.innerHTML=`<div class="empty">${noResultsSVG}<p>No results for “${esc(q)}”</p></div>`;
          if(similarWords.length)out.firstChild.appendChild(similarLine(similarWords));
          if(noIdx)out.appendChild(noIdx);
        }
        if(scope&&anyShown)out.appendChild(scopeNote(scope,why));
        else if(widened)out.appendChild(widenNote(widened,q,widenWhy));
        // Searched a list that is still filling up: say so rather than let an
        // incomplete answer look complete, and re-run when the rest lands.
        // Not a search of one named dictionary, which is complete already -
        // and whose re-run would carry no scope and so search everything.
        if(phase==="partial"&&ids){
          staleSearch=true;
          setStatus(`searched ${dicts.length} of ${dictTotal||dicts.length} dictionaries — still loading…`);
        }
      }
    },signal);
  }catch(err){
    if(err.name==="AbortError")return;
    if(seq!==searchSeq)return;
    // A link's dictionary that the server does not know (removed, moved, or
    // an id from another library) is what an unknown option always was: the
    // floor under it is "all". Only a placeholder (selectDict) can get here -
    // a real option names a dictionary the list has.
    const o=$("dict").selectedOptions[0];
    if(err.status===404&&o&&o.dataset.pending&&o.value===dictParam){
      o.remove();$("dict").value="all";syncChips();doSearch();return;
    }
    setStatus("⚠ "+esc(err.message));
  }
  finally{
    // Only the newest search may stop the glyph. An aborted one has already
    // been superseded by a search that is still running, and clearing here
    // would blink the spinner off in the middle of the work that replaced it.
    if(seq===searchSeq){setBusy(false);clearTimeout(barrier);barrier=null}
  }
}
$("frm").addEventListener("submit",doSearch);
/* "more…": re-query a single dictionary at a higher limit, in place */
document.addEventListener("click",e=>{
  const more=e.target.closest("summary .more");
  if(!more)return;
  e.preventDefault();
  // the section's own question: a picked word was asked exact, not in #mode
  const det=more.closest("details.dict"),box=det.parentElement,id=more.dataset.id,{q,mode}=det.wuAsk;
  more.textContent="…";
  fetchStream("/api/search?q="+encodeURIComponent(q)+"&mode="+mode+"&hl="+(hlOn?1:0)+"&dict="+id+"&n=100",msg=>{
    if(msg.t==="hit"){renderSlot(box,msg,mode,q,1e9);const nd=box.querySelector("details.dict");if(nd){nd.open=true;fillSection(nd)}}
  }).catch(()=>{more.textContent="more…"});
});

/* live search: debounce while typing. Not under "Show headwords" (D199):
   there typing fills the list under the box, and Enter or a picked row
   searches. */
let debounce=null;
$("q").addEventListener("input",()=>{
  clearTimeout(debounce);
  lastPick=false; // the box no longer holds the word picked
  if(listWords)return;
  const v=$("q").value.trim();
  if(v.length<2)return;
  debounce=setTimeout(doSearch,300);
});

/* §keys control — the keyboard: / and printable keys start a search; Escape */
/* keyboard: "/" focuses search, and any printable key starts one ─────────
   The bar has one field and this app does one thing, so a keystroke that
   lands nowhere in particular is a keystroke meant for the search box.
   Routing it there subsumes autofocus, and is safe on every device precisely
   because it is gesture-driven: a touch-only device produces no keystroke, so
   nothing here can ever raise a soft keyboard (cf. setPhase).
   Deliberately NOT preventDefault'ed for a printable key: focus() is
   synchronous, so the character lands in the field by itself on this same
   event and no value is synthesized. "/" is the exception — it focuses AND
   selects, and must not type itself into the box. */
function editable(el){
  return !!el&&(el.isContentEditable||/^(input|textarea|select)$/i.test(el.tagName));
}
/* Where a stray keystroke should go, or nothing. An open dialog is a place
   the user is working in and keeps its keys — "/" must not steal a character
   out of the custom-CSS editor. */
function typeTarget(){
  if($("styler").classList.contains("show")||$("panel").classList.contains("show"))return null;
  if(document.activeElement===$("q")||editable(document.activeElement))return null;
  return $("q").disabled?null:$("q");
}
/* Escape with no overlay to close: find in articles closes, and with nothing
   left to put away the key is "/" - the search box, its text selected. A
   focused field or <select> keeps the key: the box empties on it, an open
   mode list closes on it. True when the key was spent. */
function escPage(){
  if(editable(document.activeElement))return false;
  if(findDet){findClose();return true}
  const q=typeTarget();if(!q)return false;
  q.focus();q.select();
  return true;
}
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&!$("azAsk").hidden){askAZ(false);$("azBtn").focus({preventScroll:true});return}
  if(e.key==="Escape"){
    // Focus return (D102 is about labels, this is the same courtesy for the
    // caret): dismissing an overlay from the keyboard must not drop focus
    // onto <body>, where the next keystroke has nowhere to go.
    // Settings first: one press, one layer, back to the list
    if(!$("setPage").hidden){setClose(false);$("setBtn").focus({preventScroll:true});return}
    if($("panel").classList.contains("show")){
      const inPanel=$("panel").contains(document.activeElement);
      hidePanel();
      if(inPanel&&!$("q").disabled)$("q").focus();
      return;
    }
    // One press, one layer: read aloud (speak.js, pick.js) spends the key by
    // preventing its default. Spent here too, so that a hardware Escape on
    // Android is not also Back.
    if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.isComposing)return;
    if(escPage())e.preventDefault();
    return;
  }
  /* The same action as the two chevrons, for the hand already on the
     keyboard. F3 and ⌘/Ctrl-G are what every find bar in every browser binds,
     and both are dead keys on a page that is not being found in - so this
     takes them only while a section is actually being walked. It sits above
     the modifier guard because ⌘G IS a modifier chord. */
  if(navDet&&(e.key==="F3"||((e.metaKey||e.ctrlKey)&&(e.key==="g"||e.key==="G")))){
    e.preventDefault();navGo(e.shiftKey?-1:1);return;
  }
  /* The same action again, for the hand that is on the page rather than in
     the box. The two arrows are free HERE and nowhere else: a text field owns
     them for the caret, a <select> owns them for its options, and `editable`
     is the same test the "/" and printable-key rules below already use. The
     page itself has nothing to lose - it does not scroll horizontally, and a
     <summary>, which is what a reader has focused after clicking a section
     header, gives arrows no default action at all. Modifier-free only:
     Shift-arrow extends a selection, and Alt-Left is Back on two of three
     desktop platforms, so neither chord can ever be ours. Arrows that land
     INSIDE an article never reach this listener; frame.js forwards them (the
     same route "/" already travels) and the message handler calls navGo. */
  if((e.key==="ArrowRight"||e.key==="ArrowLeft")&&
     !e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing&&
     navWalkable()&&!editable(document.activeElement)&&
     !$("styler").classList.contains("show")&&!$("panel").classList.contains("show")){
    e.preventDefault();navGo(e.key==="ArrowRight"?1:-1);return;
  }
  /* Lingvo's own chord for the same switch (lingvo-ref "Тэг [*]···[/*]"). It
     acts on the section being read, so it needs no focus and no pointer. */
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key==="*"){
    if(fullKey())e.preventDefault();
    return;
  }
  if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
  const q=typeTarget();if(!q)return;
  if(e.key==="/"){e.preventDefault();q.focus();q.select();return}
  // One printable character. `e.key` is a NAME for everything else ("Tab",
  // "F5", "ArrowUp", "Dead"), so length is the whole test — except Space,
  // which is how a reader pages through a long article and must stay a
  // scroll key.
  if(e.key.length===1&&e.key!==" ")q.focus();
});

/* §lookup state — searches started elsewhere: searchFor, a selection, audio links */
/* clicks inside shadow roots arrive via composedPath */
/* ── Starting a search from something other than the search box ───────
   TWO callers, opposite requirements, never to be conflated:

   searchFor()       takes a term that is ALREADY EXACT — an author's link
                     target, a restored URL. It is used verbatim.
   lookupSelection() takes PROSE the user picked out of an article, which may
                     carry a trailing comma, a footnote digit, or a whole
                     clause, and must be tidied into something lookup-shaped.

   One function carrying lookupSelection's tidying would cut
   `entry://Artificial Intelligence Notes#note-1` at the first space and search
   for "Artificial". A cleaner that is right for one caller is silent
   corruption for the other, so these are two functions, not a smarter
   regex. */
/* The modes a followed link or a handed-over word does not use. Both read the
   text as something other than a headword: full-text as words in articles,
   wildcard as a pattern, where `Who?` would match "Whom" and `*` any run. */
function notForWords(mode){return mode==="fts"||mode==="wildcard"}
function searchFor(term,opts){
  const t=String(term||"").trim();
  if(!t)return;
  $("q").value=t;                       // verbatim: no trimming, ever
  if(!opts?.keepMode&&notForWords($("mode").value))$("mode").value="prefix";
  pickOnce=!!opts?.pick;
  const scope=opts?.scope||null,frag=opts?.frag||"";
  scopeOnce=scope;scopeWhyOnce=scope?scopeWhy(opts?.why):"";
  // the fragment addresses a place in the SCOPED article; renderSlot matches
  // on the dictionary id, so without a scope there is nothing to match
  anchorOnce=frag&&scope?{dict:scope,frag}:null;
  navRecord=opts?.record||"push"; // following a reference IS navigation
  commitOnce=true;                // …and navigation may move the page
  dwellOnce=!!opts?.dwell;        // a word wudict chose is history once read (noteLookup)
  doSearch();
}
/* Prose the user selected: first run before punctuation or space, minus a
   trailing footnote digit. Global by design — picking a word asks what it
   MEANS; following a link asks where the author pointed (D40). */
function lookupSelection(text){
  const w=String(text||"").trim().split(/[;.,:{}()\[\]\s]/)[0].replace(/\d+$/,"");
  if(w)searchFor(w);
}
/* One reused <audio>, kept referenced so the browser can't garbage-collect
   it mid-load. .spx audio is transcoded server-side (speexdec), so the first
   response can lag enough that an unreferenced `new Audio(url)` would be
   collected before it plays. Playback decodes by Content-Type, not the URL
   extension, so a .spx URL served as audio/wav plays fine. */
let audioEl=null;
/* The server's playable() (internal/htmlref) and frame.js playableHref,
   mirrored: what a wu-audio href may be for the click to be audio. Anything
   else - a #fragment above all - keeps its own branch. Keep the three in step. */
function playableHref(h){
  if(!h||/^[#?]/.test(h))return false;
  const m=/^([^:\/?#]*):/.exec(h); // a scheme ends before any / ? #
  return !m||/^https?$/i.test(m[1])||/^data:audio\//i.test(h);
}
function playAudio(url){
  if(!url)return;
  if(!audioEl)audioEl=new Audio();
  audioEl.src=url;
  const p=audioEl.play();
  if(p&&p.catch)p.catch(err=>{console.warn("audio play failed:",url,err);setStatus("⚠ could not play audio")});
}
/* §refs base — dictionary references: parseRef (frame.js holds a copy; parseref_test.go runs both) */
/* ── Dictionary references ────────────────────────────────────────────
   `entry://Artificial Intelligence Notes#note-1` IS NOT A URL, and must never
   be handed to one. The `//` promises an authority component, and an authority
   may not contain spaces — while headwords contain spaces, apostrophes,
   ampersands and question marks all day long. `new URL()` (or anything that
   normalises an authority) mangles them silently. So this parses by string
   position and nothing else. It is also why the server rewrites `entry://@…`
   to the slash-less `entry:@…` before it ever reaches us: "@" is the userinfo
   delimiter, and URL normalisation eats everything before it (rewrite.go).

   Accepted forms, all equivalent:
     entry://word   entry:word   bword://word   bword:word   d:word   x:word
   `entry://` is the one wudict writes; the server respells a dictionary's
   `bword:` links (Babylon's proprietary scheme) before they reach us, and
   the parser keeps accepting them for links a dictionary's own script builds.
   The slash-less spelling is what GoldenDict also accepts and several MDX
   dictionaries emit.

   Parsed ONCE, here, into a structured reference. Everything downstream reads
   its fields; nothing re-parses an href, nothing re-cleans a term, and no
   caller re-derives the KIND from the shape of the word (null? empty? leading
   "@"?) - which is how a term would escape into the wrong cleaner.

   kind:
     "lookup"  a headword, optionally with a #fragment inside the target
     "anchor"  no headword: a #fragment in the article being read — the
               article's own table of contents, not a cross-reference
     "sub"     "@name", an article's own expandable section stored as a
               headword (MDict convention, D26) — inlined, never searched.
               Decided on the UNDECODED target: a real headword that starts
               with "@" arrives as "%40…" and stays a lookup.
   The target is trimmed of spaces and tabs only: a headword may begin or end
   with any other blank (U+3000, NBSP), and String.trim() would eat it.
   null when the href is not a reference at all. */
const REF_SCHEME=/^(?:(?:bword|entry):(?:\/\/)?|[dx]:)/i;
function decodeRef(s){try{return decodeURIComponent(s)}catch(_){return s}}
function refTrim(s){return s.replace(/^[ \t]+|[ \t]+$/g,"")}
function parseRef(href){
  const m=REF_SCHEME.exec(href||"");
  if(!m)return null;
  // split BEFORE decoding, at the first literal "#": a "#" that is part of a
  // headword has to arrive percent-encoded, and decoding first would promote
  // it to a delimiter
  let rest=href.slice(m[0].length),frag="";
  const h=rest.indexOf("#");
  if(h>=0){frag=rest.slice(h+1);rest=rest.slice(0,h)}
  const raw=refTrim(rest),word=refTrim(decodeRef(rest));
  frag=decodeRef(frag);
  if(raw.charAt(0)==="@"&&raw.length>1)return{kind:"sub",word,frag};
  return{kind:word?"lookup":"anchor",word,frag};
}
function anchorTarget(root,frag){
  if(!frag||!root)return null;
  if(root.getElementById){
    const el=root.getElementById(frag);
    if(el)return el;
  }
  for(const a of root.querySelectorAll("a[name]"))if(a.getAttribute("name")===frag)return a;
  return null;
}
/* §fullview surface — brief and full view of secondary text */
/* ── Brief and full view ─────────────────────────────────────────────
   Lingvo hides its secondary zone, DSL [*], until the reader asks for it
   (lingvo-ref "Тэг [*]···[/*]"): one switch per card, Ctrl+* on the keyboard,
   and an option for how a card opens. In practice the zone holds the
   examples and the links to sub-entries. The article carries it as wu-sec,
   and the brief view is one attribute on the article host
   (:host([data-brief]) .wu-sec in shadowBase), so a switch costs no render.

   The switch is per SECTION, and it is shown only in a section that holds a
   zone (D102). A section opens in whatever the reader chose last (`fullOn`,
   the `full` ui pref; absent is brief, as in Lingvo), and pressing it sets
   that choice; the sections already on screen keep theirs, so nothing jumps
   above the place being read. A section that is opened for a reason the
   reader did not choose - a full-text match or a #fragment inside the zone -
   opens full without changing that choice.

   wu-sec is written by the DSL reader alone, and DSL escapes `<`, so an
   article carrying it never has a script, never renders in a frame and never
   holds a <details>.

   Every other format folds the same kind of text - more examples, related
   words, one block per source - into <details>, and the same switch serves
   them (D193). A section holds a zone or blocks, never both, so `det.wuFold`
   names which. Blocks differ from the zone in one way: each has a state of
   its own, set by the dictionary (`open`) and by the reader's press on its
   <summary>. So the switch is read from the article, not stored: pressed
   means no block is closed, a press opens them all while any is closed and
   closes them all otherwise. `fullOn` keeps its meaning - brief is the
   article as its dictionary ships it, full is everything shown - so a brief
   section arrives untouched and a full one with every block open; a block is
   given that arrival state once (`foldSeen`), which is what lets a frame
   report its height many times without reopening what the reader closed.
   Both article shapes take part: a frame's document is read directly. */
const FULL_SVG='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true" focusable="false">'+
  '<path d="M2 3.5h12M2 12.5h12"/><path class="brief" d="M5.5 8h8.5" stroke-dasharray="0 2.8"/><path class="full" d="M5.5 8h8.5"/></svg>';
function fullRoots(det){
  const out=[];
  for(const host of det.querySelectorAll(".article"))if(host.shadowRoot)out.push(host);
  return out;
}
/* Every article of a section with the tree it is read through: its shadow
   root, or its frame's document (about:blank, so empty, until it parses). */
function foldRoots(det){
  const out=[];
  for(const host of det.querySelectorAll(".article")){
    const root=host.shadowRoot||host.contentDocument;
    if(root)out.push({host,root});
  }
  return out;
}
function foldList(det,sel){
  const out=[];
  for(const a of foldRoots(det))out.push(...a.root.querySelectorAll(sel));
  return out;
}
/* The outermost block whose folded part holds this text node; with `shut`,
   only a closed block counts - the text is not on the page. A block's own
   <summary> is not its folded part. */
function foldOf(t,shut){
  const p=t.parentElement;
  if(!p)return null; // a line straight under the shadow root
  const s=p.closest("summary");
  let out=null;
  for(let d=p.closest("details");d;d=d.parentElement&&d.parentElement.closest("details"))
    if(!(s&&s.parentElement===d)&&!(shut&&d.open))out=d;
  return out;
}
/* Open the closed blocks an element is folded away in; true if any was. */
function foldOpen(el){
  const s=el.closest("summary");
  let did=false;
  for(let d=el.parentElement&&el.parentElement.closest("details");d;d=d.parentElement&&d.parentElement.closest("details"))
    if(!d.open&&!(s&&s.parentElement===d)){d.open=true;did=true}
  return did;
}
const foldSeen=new WeakSet(),  // blocks already given their arrival state
      foldHeard=new WeakSet(); // article trees whose toggles are listened to
/* What the switch shows: for blocks, read from the articles. */
function fullShown(det){
  return det.wuFold?!foldList(det,"details:not([open])").length:det.wuFull;
}
function fullMark(det){
  det.querySelector(":scope>summary .fbtn")?.setAttribute("aria-pressed",fullShown(det)?"true":"false");
}
/* A freshly filled section, one a sub-entry was just added to, or one a
   frame has just parsed in: give it the switch if it now holds a zone or a
   block, and its articles the section's state. */
function fullInit(det){
  if(!det)return;
  const hosts=fullRoots(det);
  const zone=hosts.some(h=>h.shadowRoot.querySelector(".wu-sec"));
  const arts=zone?[]:foldRoots(det).filter(a=>a.root.querySelector("details"));
  if(!zone&&!arts.length)return;
  if(det.wuFull===undefined)det.wuFull=fullOn;
  det.wuFold=!zone;
  if(zone)for(const h of hosts)h.toggleAttribute("data-brief",!det.wuFull);
  for(const a of arts){
    if(!foldHeard.has(a.root)){
      foldHeard.add(a.root);
      // `toggle` does not bubble; capturing at the tree's root hears them all
      a.root.addEventListener("toggle",()=>{
        fullMark(det);
        // a mark inside a block appears or goes
        if(det===navDet){clearTimeout(navTimer);navTimer=setTimeout(navRefresh,200)}
      },true);
    }
    for(const d of a.root.querySelectorAll("details")){
      if(foldSeen.has(d))continue;
      foldSeen.add(d);
      if(det.wuFull)d.open=true;
    }
  }
  const sum=det.querySelector(":scope>summary");
  if(sum&&!sum.querySelector(".fbtn")){
    const b=document.createElement("span");
    b.className="fbtn";b.setAttribute("role","button");b.tabIndex=0;
    b.setAttribute("aria-label","Show examples and other secondary text");
    b.title="Show examples and other secondary text (Ctrl+*)";
    b.innerHTML=FULL_SVG;
    const hit=e=>{
      // inside a <summary>: the default action would fold the section
      e.preventDefault();e.stopPropagation();
      fullSet(det,!fullShown(det),true);
    };
    b.addEventListener("click",hit);
    b.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" ")hit(e)});
    b.addEventListener("pointerdown",freezeBar); // the row must not slide away mid-tap
    sum.appendChild(b);
  }
  fullMark(det);
  // A full-text match inside the zone is the reason this article is here.
  if(zone&&!det.wuFull&&hosts.some(h=>h.shadowRoot.querySelector(".wu-sec .wu-hl")))fullSet(det,true,false);
}
/* Switch one section. `chosen` is the reader's own press, which also becomes
   the state the next section opens in. */
let fullKeep=null; // the line a press is still holding while frames resize (fullSettle)
function fullSet(det,full,chosen){
  if(chosen&&fullOn!==full){fullOn=full;savePrefs()}
  if(!det||det.wuFull===undefined)return;
  // A zone has the one state; blocks each have their own, so `wuFull` says
  // only how the next block to arrive opens.
  if(!det.wuFold&&det.wuFull===full)return;
  const keep=fullAnchor(det,full);
  det.wuFull=full;
  if(det.wuFold)for(const d of foldList(det,"details"))d.open=full;
  else for(const h of fullRoots(det))h.toggleAttribute("data-brief",!full);
  fullMark(det);
  fullKeep=null;
  if(keep){
    fullHold(keep);
    if(det.wuFold&&det.querySelector("iframe.article")){
      keep.det=det;keep.until=performance.now()+800;fullKeep=keep;
    }
  }
  if(det===navDet)navRefresh(); // a mark inside the zone or a block appears or goes
}
/* Put the kept line back where it was measured. */
function fullHold(keep){
  const top=fullTop(keep),d=top===null?0:top-keep.top;
  if(d){freezeBar();scrollBy(0,d)}
  keep.sy=scrollY;
}
/* A frame's text reflows at once, but its height follows by message, and
   everything below it moves only then. Until the frames of the switched
   section have reported, each report puts the kept line back - unless the
   page has been scrolled since, by the reader or by the browser's own scroll
   anchoring, and the line is no longer ours to place. */
function fullSettle(f){
  const k=fullKeep;
  if(!k||!k.det.contains(f))return;
  if(performance.now()>k.until||!k.node.isConnected||Math.abs(scrollY-k.sy)>1){fullKeep=null;return}
  fullHold(k);
}
/* A target inside the zone or a closed block: show it before scrolling to it. */
function fullReveal(det,el){
  if(det&&det.wuFull===false&&el.closest(".wu-sec"))fullSet(det,true,false);
  foldOpen(el);
}
/* Keeping the place being read. Showing or hiding text above the line being
   read would push that line off screen, so the first line of text at or
   below the sticky header that survives the switch is measured before and
   put back after. Text nodes are walked rather than hit-tested: a DSL line
   with no paragraph of its own is a bare text node of the shadow root, which
   elementFromPoint answers with the host. Measured, not left to CSS scroll
   anchoring, which Android WebViews of different ages do differently.

   Closing blocks, a line inside one does not survive: the block's own
   <summary> is kept instead, brought under the header if it was above it, so
   the reader is left looking at the block they were in. Text inside a closed
   block is skipped in both directions - Chromium still answers it with a
   plausible box (see revealFirstMark). */
function fullAnchor(det,full){
  const sum=det.querySelector(":scope>summary");
  if(!sum)return null;
  const y=sum.getBoundingClientRect().bottom+4;
  if(det.getBoundingClientRect().top>=y)return null; // starts below the line: nothing above it moves
  for(const {host,root} of foldRoots(det)){
    if(host.getBoundingClientRect().bottom<y)continue;
    const w=(root.ownerDocument||root).createTreeWalker(root.body||root,NodeFilter.SHOW_TEXT);
    for(let t=w.nextNode();t;t=w.nextNode()){
      if(!t.data.trim()||t.parentNode.nodeName==="STYLE")continue;
      if(det.wuFold){if(foldOf(t,true))continue} // not on the page
      // parentElement is null for a line straight under the shadow root
      else if(!full&&t.parentElement?.closest(".wu-sec"))continue; // about to hide
      const k={node:t,host},top=fullTop(k);
      if(top===null||top<y)continue;
      const d=det.wuFold&&!full?foldOf(t,false):null;
      if(!d){k.top=top;return k}
      k.node=d.querySelector(":scope>summary")||d;
      const st=fullTop(k);
      k.top=st===null?y:Math.max(y,st);
      return k;
    }
  }
  return null;
}
/* Where a kept node is now, in page viewport coordinates: a frame's own are
   offset by the frame. */
function fullTop(k){
  const n=k.node,off=k.host.shadowRoot?0:k.host.getBoundingClientRect().top;
  if(n.nodeType===1)return n.getClientRects().length?n.getBoundingClientRect().top+off:null;
  const rg=n.ownerDocument.createRange();rg.selectNodeContents(n);
  const rs=rg.getClientRects();
  return rs.length?rs[0].top+off:null;
}
/* Ctrl+*: the section under the line being read, else the first one on
   screen that has the switch. */
function fullKey(){
  const line=barH()+40;
  let pick=null;
  for(const det of document.querySelectorAll("#out details.dict[open]")){
    if(!det.querySelector(":scope>summary .fbtn"))continue;
    const r=det.getBoundingClientRect();
    if(r.top<=line&&r.bottom>line){pick=det;break}
    if(!pick&&r.bottom>0&&r.top<innerHeight)pick=det;
  }
  if(!pick)return false;
  fullSet(pick,!fullShown(pick),true);
  return true;
}

/* §marks surface — walking the marks of a full-text answer */
/* ── walking the marks ───────────────────────────────────────────────
   `revealFirstMark` puts you on the first match; this is the rest of them.
   Scope is ONE section - the one the arrival latch opened, or the one you
   opened yourself - because that is the answer you are reading, and a control
   that silently carried you into a dictionary you did not choose would be a
   different feature wearing the same two chevrons.

   Cost. The list is built from the rendered articles (`markList`) and cached,
   never from a second server round; it is built only for the ONE section being
   walked, only after a full-text answer that was actually marked, and rebuilt
   only when a frame in that section reports a new height - so an ordinary
   search, and every non-full-text mode, pays nothing at all. `checkVisibility`
   filters the same phantom marks `revealFirstMark` skips (a wiki's own
   collapsed table of contents), so the count and the walk agree with the eye.

   Hidden below two matches: with one there is nowhere to go, and a control
   that cannot act is furniture (D102). */
let navEl=null,navDet=null,navList=null,navIdx=0,navTimer=0,markedAnswer=false;
function markList(det){
  const out=[];
  for(const host of det.querySelectorAll(".article")){
    const root=host.shadowRoot||host.contentDocument;
    if(!root)continue;
    for(const m of root.querySelectorAll(".wu-hl"))
      if(!m.checkVisibility||m.checkVisibility())out.push({host,el:m});
  }
  return out; // DOM order across articles is reading order
}
function navBuild(){
  if(navEl)return navEl;
  navEl=document.createElement("span");
  navEl.className="mnav";navEl.hidden=true;
  navEl.setAttribute("role","group");navEl.setAttribute("aria-label","matches");
  navEl.innerHTML=
    '<span class="mbtn" role="button" tabindex="0" data-step="-1" aria-label="Previous match">\u2039</span>'+
    '<span class="mpos" aria-live="polite"></span>'+
    '<span class="mbtn" role="button" tabindex="0" data-step="1" aria-label="Next match">\u203a</span>';
  const hit=e=>{
    // The whole control sits inside a <summary>, whose default action is to
    // collapse the very section being walked - so every event that lands on it
    // is spent here, hit or miss.
    e.preventDefault();e.stopPropagation();
    const b=e.target.closest(".mbtn");
    if(b)navGo(+b.dataset.step);
  };
  navEl.addEventListener("click",hit);
  navEl.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" ")hit(e)});
  // The row must not move between the press and the jump either: a scroll
  // still settling from the previous press would otherwise hide the bar and
  // take the chevrons with it, mid-tap.
  navEl.addEventListener("pointerdown",freezeBar);
  return navEl;
}
function navAttach(det){
  const sum=det.querySelector(":scope>summary");
  if(!sum)return navDetach();
  const el=navBuild(),cnt=sum.querySelector(".count");
  cnt?sum.insertBefore(el,cnt):sum.appendChild(el);
  navDet=det;navList=null;navIdx=0;
  navRefresh();
}
function navDetach(){
  clearTimeout(navTimer);
  if(navEl){navEl.hidden=true;navEl.remove()}
  navDet=null;navList=null;navIdx=0;
}
function navRefresh(){
  if(!navDet||!navDet.isConnected)return navDetach();
  const cur=navList&&navList[navIdx]&&navList[navIdx].el;
  navList=markList(navDet);
  // A late frame adds marks ABOVE the one you are on; keeping the element
  // rather than the number is what stops the position from drifting.
  const at=cur?navList.findIndex(m=>m.el===cur):-1;
  navIdx=at<0?0:at;
  navEl.hidden=navList.length<2;
  navPos();
  findNote();
}
function navPos(){
  const p=navEl&&navEl.querySelector(".mpos");
  if(p)p.textContent=navList&&navList.length?(navIdx+1)+"/"+navList.length:"";
}
/* Is there a ring to walk right now? navEl.hidden is the one truth about
   that - it is false only when the list holds two or more marks (D102: a
   control that cannot do anything is not shown), so a key guard that reads it
   can never disagree with what the reader can see. */
function navWalkable(){return !!(navDet&&navDet.isConnected&&navEl&&!navEl.hidden)}
function navGo(step){
  if(!navDet||!navDet.isConnected)return navDetach();
  if(!navList||!navList.length||!navList[navIdx].el.isConnected)navRefresh();
  const n=navList.length;if(n<2)return;
  navIdx=((navIdx+step)%n+n)%n; // wraps: the list is a ring, not a rail
  for(const m of navList)m.el.classList.remove("wu-cur");
  const cur=navList[navIdx];
  cur.el.classList.add("wu-cur");
  const top=cur.el.getBoundingClientRect().top+
    (cur.host.shadowRoot?0:cur.host.getBoundingClientRect().top);
  // Smooth for a neighbouring match, instant across an article: a two-second
  // glide over 18000px of text is not orientation, it is waiting.
  revealAt(top,navDet,Math.abs(top)>innerHeight*2);
  navPos();
}
/* §find surface — find in the open articles */
/* Find in the open section (D198): a word or a phrase, looked for inside the
   articles already on screen.

   Nothing here matches text. The section is asked for again with `mark=`, and
   the server paints the words in the pass that already rewrites every article
   (internal/hilite) - so a find is a full-text answer's marks on any answer,
   and everything that serves those serves this: the walk above, the jump to
   the first match, the blocks and zones that open around one, the cap. The
   words are one phrase, the last one open, whole words before it.

   What comes back is not rendered (D198 Am. 1). Each article is parsed inert
   (DOMParser: no script runs, no image loads), and where its text is the
   text of the article on the page - the same server output through the same
   parser, marks aside - the marks are copied in at the same offsets of that
   text. Nothing is rendered again: no flicker, no frame restarts its
   scripts, and the scroll position, the open blocks and the read-aloud mark
   stay. An article whose text differs - a frame its own script has changed -
   is rendered again with the marks, alone.

   One request per Enter, none per keystroke. Enter on words already found is
   the walk's next step, Shift-Enter its previous one.

   The search's own marks (full text) are switched off while a find shows its
   own (wu-hl-off) and back on when it closes, so leaving asks for nothing. An
   article that had to be rendered again gets its first form back, and is
   rendered once more only when that form had marks. */
const FIND_SVG='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="7" cy="7" r="4.2"/><path d="M10.2 10.2l3.6 3.6"/></svg>';
let findEl=null,findDet=null,findText="",findAC=null,findNoneT=0;
function findButton(det){
  const b=document.createElement("span");
  b.className="findbtn";b.setAttribute("role","button");b.tabIndex=0;
  b.setAttribute("aria-label","Find in these articles");
  b.title="Find in these articles";
  b.innerHTML=FIND_SVG;
  const hit=e=>{
    // inside a <summary>: the default action would fold the section
    e.preventDefault();e.stopPropagation();
    findOpen(det);
  };
  b.addEventListener("click",hit);
  b.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" ")hit(e)});
  b.addEventListener("pointerdown",freezeBar); // the row must not slide away mid-tap
  return b;
}
function findBuild(){
  if(findEl)return findEl;
  findEl=document.createElement("form");
  findEl.className="find";findEl.setAttribute("role","search");
  // type=text: a search field draws its own ✕, which empties it, beside ours, which closes it
  findEl.innerHTML=
    '<input type="text" maxlength="200" placeholder="\u2192 word or phrase" enterkeyhint="search" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" aria-label="Find in these articles">'+
    '<span class="mbtn" role="button" tabindex="0" aria-label="Close">\u2715</span>';
  const go=e=>{e.preventDefault();e.stopPropagation();findRun(e.shiftKey?-1:1)};
  // The keyboard's own Search key submits without a keydown on some IMEs;
  // a hardware Enter is taken below, where Shift is still known.
  findEl.addEventListener("submit",go);
  findEl.addEventListener("keydown",e=>{
    const x=e.target.closest(".mbtn");
    if(e.key==="Escape"||(x&&(e.key==="Enter"||e.key===" "))){
      // Escape is spent here: the page's own would also take focus to the search box
      e.preventDefault();e.stopPropagation();findClose();
    }else if(e.key==="Enter"&&!x&&!e.isComposing)go(e);
  });
  // Every event that lands on the row is spent on it: the field is inside a
  // <summary>, whose default action - a click, or a space released over it -
  // folds the very section being searched.
  findEl.addEventListener("keyup",e=>{if(e.key===" ")e.preventDefault()});
  findEl.addEventListener("click",e=>{
    e.preventDefault();e.stopPropagation();
    if(e.target.closest(".mbtn"))findClose();
  });
  findEl.addEventListener("input",()=>{clearTimeout(findNoneT);findEl.classList.remove("none")});
  findEl.addEventListener("pointerdown",freezeBar);
  return findEl;
}
function findOpen(det){
  layersChanged();
  if(findDet&&findDet!==det)findClose(); // one field: it follows the section being read
  const sum=det&&det.isConnected&&det.querySelector(":scope>summary");
  if(!sum)return;
  const el=findBuild();
  findDet=det;det.classList.add("finding");
  sum.prepend(el);
  el.firstElementChild.focus({preventScroll:true});
}
/* The text of an article as it is read, node by node: what the server marks,
   and what a find compares. Style and script text are not read, and a
   sub-entry the page pulled in beside a link (wu-sub) is not the article's. */
const TEXT_SKIP=/^(style|script|noscript|template)$/i;
function textRuns(root){
  const nodes=[];let text="";
  const w=(root.ownerDocument||root).createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode:x=>
    x.nodeType===3?NodeFilter.FILTER_ACCEPT:
    TEXT_SKIP.test(x.localName)||x.classList.contains("wu-sub")?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_SKIP});
  for(let t=w.nextNode();t;t=w.nextNode()){
    if(!t.data)continue;
    nodes.push({node:t,start:text.length,len:t.data.length});
    text+=t.data;
  }
  return{nodes,text};
}
/* The marks of a parsed answer, as [start,end) of its text. */
function markRanges(runs){
  const out=[];let last=null;
  for(const r of runs.nodes){
    const m=r.node.parentElement&&r.node.parentElement.closest("mark.wu-hl");
    if(!m)continue;
    if(last&&last.m===m&&last.end===r.start)last.end+=r.len;
    else out.push(last={m,start:r.start,end:r.start+r.len});
  }
  return out;
}
/* Wraps those ranges of an article's text in find marks, one mark per text
   node a range crosses. Last range first, so a split never moves an offset
   still to come: a node split keeps its head, and its head's offsets. */
function wrapRanges(runs,ranges){
  const ns=runs.nodes;
  let k=ns.length-1;
  for(let i=ranges.length-1;i>=0;i--){
    const a=ranges[i].start,b=ranges[i].end;
    while(k>=0&&ns[k].start>=b)k--;
    for(let j=k;j>=0&&ns[j].start+ns[j].len>a;j--){
      const r=ns[j],lo=Math.max(a,r.start)-r.start,hi=Math.min(b,r.start+r.len)-r.start;
      let t=r.node;
      if(hi<t.data.length)t.splitText(hi);
      if(lo>0)t=t.splitText(lo);
      const m=t.ownerDocument.createElement("mark");
      m.className="wu-hl wu-find";
      t.parentNode.insertBefore(m,t);m.appendChild(t);
      r.len=lo;
    }
  }
}
/* Takes marks out where they stand: the elements go, their text stays. */
function unwrapMarks(root,sel){
  const parents=new Set();
  for(const m of root.querySelectorAll(sel)){
    if(m.parentNode)parents.add(m.parentNode);
    m.replaceWith(...m.childNodes);
  }
  for(const p of parents)p.normalize();
}
/* One article rendered again from `html`: a find's answer that could not be
   copied in place, or (`back`) the form it had before the find. A shadow
   root's form is its whole content; a frame's is its article, put back into
   a frame document made now. */
function findRender(host,html,back){
  const root=host.shadowRoot;
  if(!root){host.srcdoc=frameDoc(html,host.dataset.fid,themeIsDark(),host.dataset.dict||"","");return}
  root.innerHTML=back?html:articleWrap(host.dataset.dict||"",html);
  if(back)for(const m of root.querySelectorAll(".wu-hl-off"))m.className="wu-hl";
  hoistShadowFonts(root);
}
/* Copies a find's answer into the open section: each article's marks, by its
   headword, in place where its text is the text on the page (textRuns), else
   by rendering it again (findRender), its first form kept on the host
   (wuPlain) for findUnpaint. The search's own marks give way first. */
function findPaint(det,results){
  const bodies=new Map();
  for(const r of results){
    const l=bodies.get(r.Headword);
    if(l)l.push(r.Body);else bodies.set(r.Headword,[r.Body]);
  }
  const parser=new DOMParser();
  for(const dd of det.querySelectorAll(":scope>dl>dd")){
    const host=dd.querySelector(":scope>.article"),dt=dd.previousElementSibling;
    const root=host&&(host.shadowRoot||host.contentDocument);
    if(!root)continue;
    // after findUnpaint, every mark left is the search's own
    for(const m of root.querySelectorAll(".wu-hl"))m.className="wu-hl-off";
    const body=dt?bodies.get(dt.textContent)?.shift():undefined;
    if(body===undefined)continue;
    const got=textRuns(parser.parseFromString("<!DOCTYPE html><body>"+body,"text/html").body);
    const have=textRuns(root.body||root); // a frame's document, or a shadow root
    if(got.text===have.text){wrapRanges(have,markRanges(got));continue}
    if(host.wuPlain===undefined)host.wuPlain=host.shadowRoot?host.shadowRoot.innerHTML:frameBody(host.srcdoc);
    findRender(host,body,false);
  }
}
/* Takes a find's marks out of a section; with `restore` the section is
   given back as the search left it: its own marks on again, and an article
   rendered again for the find in its first form - rendered once more only
   when that form had marks, unwrapped in place otherwise.

   wuPlain stays until the article is rendered from it: unwrapped in place,
   a frame's srcdoc is still the find's document, and a later find must not
   take that for the first form. */
function findUnpaint(det,restore){
  for(const {host,root} of foldRoots(det)){
    const plain=host.wuPlain;
    if(plain===undefined){
      unwrapMarks(root,".wu-find");
      if(restore)for(const m of root.querySelectorAll(".wu-hl-off"))m.className="wu-hl";
      continue;
    }
    // every mark here came with the find's answer
    if(restore&&typeof plain==="string"&&/class="wu-hl/.test(plain)){
      delete host.wuPlain;
      findRender(host,plain,true);
      continue;
    }
    unwrapMarks(root,".wu-hl");
  }
}
/* The walk follows the marks the section has once a find is gone: a marked
   full-text answer's own, else none. */
function findAfter(det){
  const a=det.wuAsk;
  if(a&&a.mode==="fts"&&hlOn)navAttach(det);
  else if(det===navDet)navDetach();
  findNote();
}
function findClose(){
  layersChanged();
  const det=findDet,found=findText;
  if(findAC){findAC.abort();findAC=null}
  clearTimeout(findNoneT);
  findDet=null;findText="";
  if(findEl){findEl.remove();findEl.classList.remove("none");findEl.firstElementChild.value=""}
  if(!det||!det.isConnected)return; // a new answer took the section with it
  det.classList.remove("finding");
  if(found){findUnpaint(det,true);fullInit(det);findAfter(det)}
  if(det.open)det.querySelector(":scope>summary .findbtn")?.focus({preventScroll:true});
}
/* "Nothing found", said by the field. Late, because an article in a frame has
   no marks to count until it has parsed, and a field that turned red and back
   on every find would be crying wolf. */
function findNote(){
  clearTimeout(findNoneT);
  if(!findEl)return;
  if(!findText||!findDet||navDet!==findDet||(navList&&navList.length)){findEl.classList.remove("none");return}
  findNoneT=setTimeout(()=>{if(findEl&&findText)findEl.classList.add("none")},400);
}
function findRun(step){
  const det=findDet;
  if(!det||!det.isConnected)return findClose();
  const input=findEl.firstElementChild,text=input.value.trim();
  if(text===findText){
    // the same words again: the next match, as every find bar reads a second Enter
    if(text&&navDet===det&&navWalkable())navGo(step);
    return;
  }
  if(findAC){findAC.abort();findAC=null}
  if(!text){ // the field was emptied: the marks go, the field stays
    if(findText){findText="";findUnpaint(det,true);fullInit(det);findAfter(det)}
    return;
  }
  const ask=det.wuAsk;
  if(!ask)return;
  const ac=findAC=new AbortController();
  let done=false;
  fetchStream("/api/search?q="+encodeURIComponent(ask.q)+"&mode="+ask.mode+
      "&dict="+encodeURIComponent(ask.dict)+"&n="+Math.min(ask.per,100)+"&mark="+encodeURIComponent(text),msg=>{
    // An empty hit is the first wave of an answer the lemma wave gave: it is
    // not this section. And only the section still being searched is marked.
    if(done||msg.t!=="hit"||!msg.results?.length||findDet!==det||!det.isConnected)return;
    done=true;
    det.open=true;fillSection(det);
    findUnpaint(det,false);
    findPaint(det,msg.results);
    findText=text;
    fullInit(det); // a block in an article rendered again takes the section's state
    // On a touch screen the keyboard has done its work and covers half of
    // what was found; with a real one the next Enter belongs to the field.
    if(TAPS&&document.activeElement===input)input.blur();
    navAttach(det);
    revealFirstMark(det);
  },ac.signal).catch(()=>{}).finally(()=>{if(findAC===ac)findAC=null});
}
/* §marks surface — the first mark of a fresh answer, brought into view */
/* Bring the first full-text match on screen, once per search.
   In full-text mode the marked words ARE the reason the article is on screen,
   and a dictionary article can be pages long with its only match below every
   screen of it - the reader would have to hunt for what they searched for.

   Why this is a settle loop and not one measurement. At the frame the section
   opens, the answer is not laid out yet and the numbers a single measurement
   would use are all wrong at once: `details.dict[open]>dl` carries
   content-visibility:auto, so the whole list is still one 400px estimate and
   the document is not yet taller than the viewport - a scrollTo past its
   extent CLAMPS, silently, to no movement at all. Then the dl renders, images
   and stylesheets land, iframe articles report their height, and the match
   ends up thousands of pixels from wherever it was measured: a search that
   does not scroll, or one that scrolls and snaps back to the top of the
   article.

   So the target is re-checked while the section is still growing. A
   ResizeObserver on the opened section delivers one callback immediately
   (after layout, which is the earliest honest measurement) and one per growth
   after that; each callback re-finds the first match and moves the page only
   if it is off screen. It stops at the first sign of the reader taking over,
   after eight corrections, or after four seconds - whichever comes first.

   The invariant it maintains is "the first match is on screen", not a scroll
   offset: a match already visible never moves the page, and content growing
   above it is ignored until it actually pushes it off.

   Both article shapes are read directly. A shadow-DOM article answers through
   its root; a script-bearing one is a sandboxed srcdoc iframe that carries
   allow-same-origin, so its document is readable here and its match is placed
   by adding the frame's own offset - no postMessage round trip, and no reason
   to treat frames as the rare case they are not (a wiki slob renders every
   article that way). */
let markSettle=null;
function revealFirstMark(det){
  if(markSettle)markSettle(); // one search, one settle: the old one is over
  let moved=false,moves=0,timer=0;
  const quit=["wheel","touchstart","pointerdown","keydown"];
  const stop=()=>{
    ro.disconnect();clearTimeout(timer);
    for(const t of quit)removeEventListener(t,stop);
    if(markSettle===stop)markSettle=null;
  };
  const align=()=>{
    if(!det.isConnected)return stop(); // a newer answer replaced it
    for(const host of det.querySelectorAll(".article")){
      const root=host.shadowRoot||host.contentDocument;
      if(!root)continue; // its frame has not parsed yet
      /* The first mark in DOM order is not always a mark on the page. A wiki
         article carries its own collapsed <details> table of contents, whose
         headings are the very words that matched; Chromium skips layout for a
         closed <details> rather than zeroing it, so the mark inside answers
         getBoundingClientRect with a perfectly plausible box - one that is
         near the top of the article and therefore "already on screen", which
         is why this dictionary looked like it had turned the feature off.
         getClientRects().length and offsetParent are fooled the same way;
         checkVisibility is not. Its options are left at their defaults on
         purpose: contentVisibilityAuto:true would also reject the marks inside
         OUR OWN content-visibility:auto result list, which are precisely the
         off-screen ones worth scrolling to. */
      const marks=root.querySelectorAll(".wu-hl");
      let el=null;
      for(const m of marks)
        if(!m.checkVisibility||m.checkVisibility()){el=m;break}
      /* Every match of this article is folded away: the blocks around the
         first one that sits in a closed block are opened, and nothing else
         (D193). Only then - an article with a match on the page keeps its
         blocks as they are, which is what leaves a wiki's collapsed table of
         contents alone. */
      if(!el)for(const m of marks)
        if(foldOpen(m)){if(!m.checkVisibility||m.checkVisibility())el=m;break}
      if(!el)continue; // no match in this article, or none of them is rendered
      const top=el.getBoundingClientRect().top+
        (host.shadowRoot?0:host.getBoundingClientRect().top);
      if(top>=barH()&&top<=innerHeight-48)return; // on screen already
      if(++moves>8)return stop(); // an article that never settles is not worth chasing
      revealAt(top,det,moved); // the first move is the visible one; corrections are instant
      moved=true;
      return; // the FIRST match: never keep looking past it
    }
  };
  const ro=new ResizeObserver(align);
  for(const t of quit)addEventListener(t,stop,{passive:true});
  timer=setTimeout(stop,4000);
  markSettle=stop;
  ro.observe(det); // delivers the first callback itself, once the section is laid out
}
/* §scroll service — scrolling a target into view under the bar */
/* The bar's EFFECTIVE height: 0 while it is hidden. offsetHeight reports the
   full height either way — .bar.hidden only translates it — so aiming at
   offsetHeight while the bar is off-screen left a bar-sized hole above the
   thing we scrolled to. Read it, do not assume it: the walk is deliberately
   allowed to run with the bar in either state. */
function barH(){const b=$("bar");return b.classList.contains("hidden")?0:b.offsetHeight}
/* Suspends the auto-hide for the duration of a scroll we started. Cleared by
   scrollend where it exists, by the timer where it does not, and immediately
   by a wheel or a drag — a user who takes over mid-flight is scrolling for
   real and the bar should answer to them again. */
let barFrozen=false,barThaw=0;
function freezeBar(){clearTimeout(barThaw);barFrozen=true;barThaw=setTimeout(thawBar,1200)}
function thawBar(){clearTimeout(barThaw);barFrozen=false;prevScroll=pageYOffset}
addEventListener("scrollend",thawBar);
for(const t of ["wheel","touchmove"])addEventListener(t,()=>{if(barFrozen)thawBar()},{passive:true});
/* Scroll so a point at `viewportTop` clears the fixed bar AND its section's
   sticky header (D37), which scrollIntoView cannot know about. Shared by the
   shadow-DOM articles and the iframe ones, which report a position instead. */
function revealAt(viewportTop,det,instant){
  const head=det?.querySelector(":scope>summary")?.offsetHeight||0;
  freezeBar();
  scrollTo({top:Math.max(0,viewportTop+scrollY-barH()-head-8),
    behavior:instant||lessMotion.matches?"auto":"smooth"});
}
/* §articleui surface — what a reader does inside an article: links, sub-entries, double click, taps, audio */
document.addEventListener("click",e=>{
  const path=e.composedPath();
  const a=path.find(el=>el.tagName==="A");
  if(!a)return;
  const dd=path.find(el=>el.classList?.contains("article"));
  const dictID=dd?.dataset.dict;
  const href=a.getAttribute("href")||"";
  // one parse, one dispatch — the kind is read, never re-derived
  const ref=parseRef(href);
  if(ref){
    e.preventDefault();
    if(ref.kind==="sub"){toggleSub(a,ref.word,dictID);return}
    if(ref.kind==="lookup"){
      // data-dict is a CROSS-dictionary link ([ref dict="..."]): it resolves to
      // that dictionary, and to an unscoped search when the name is not
      // installed - never back to the dictionary the link was written in.
      const xd=a.dataset?.dict;
      searchFor(ref.word,{scope:xd?dictIDByName(xd):dictID,frag:ref.frag});return}
    jumpInArticle(a,dd,ref.frag); // "anchor"
  }else if(a.classList.contains("wu-file")){
    // A dictionary's own attachment is opened in a new tab.
    e.preventDefault();window.open(href,"_blank","noopener,noreferrer");
  }else if(/^https?:\/\//i.test(href)&&dd){
    // An external link OUT of an article.
    e.preventDefault();window.open(href,"_blank","noopener,noreferrer");
  }else if(href.startsWith("#")&&dd){
    // A PLAIN in-page anchor. NEITHER renderer can leave this to the browser.
    // In a shadow root, document fragment navigation does not see shadow ids,
    // so the browser would only dirty the page URL with a hash matching
    // nothing. In a srcdoc iframe the document URL is about:srcdoc while the
    // base URL is inherited from this page, so the browser resolves the
    // fragment against the WRONG one and navigates cross-document — frame.js
    // handles it there for that reason (D51).
    e.preventDefault();jumpInArticle(a,dd,decodeRef(href.slice(1)));
  }else if(href&&!/^([a-z][\w+.-]*:|\/|#|res\/|assets\/)/i.test(href)){
    // bare-word link (slob): also an author's reference, so also scoped
    e.preventDefault();searchFor(decodeRef(href),{scope:dictID});
  }
});
/* A fragment naming a place in the article being read. `a.getRootNode()` lands
   on the shadow root when the link lives inside one; `dd` is the article host,
   which is in the light DOM and can find the section to offset against. */
function jumpInArticle(a,dd,frag){
  const el=anchorTarget(a.getRootNode(),frag),det=dd?.closest("details.dict");
  if(el){fullReveal(det,el);revealAt(el.getBoundingClientRect().top,det)}
}
/* Sub-entry inlining for shadow-DOM (script-free) articles — the iframe path
   does the same in frame.js. Inserted next to the link, toggled off by a second
   click; nothing touches the search box, the URL or history. */
async function toggleSub(link,word,dictID){
  if(link._sub){link._sub.remove();link._sub=null;return}
  const box=document.createElement("div");
  box.className="wu-sub";box.textContent="…";
  link.parentNode.insertBefore(box,link.nextSibling);
  link._sub=box;
  try{
    const r=await fetch("/api/search?mode=exact&n=1&dict="+encodeURIComponent(dictID||"")+
      "&q="+encodeURIComponent(word));
    let html=null;
    for(const line of (await r.text()).split("\n")){
      if(!line.trim())continue;
      let m;try{m=JSON.parse(line)}catch(_){continue}
      if(m.t==="hit"&&m.results?.length)html=m.results[0].Body;
    }
    if(html===null){box.textContent="(not in this dictionary)";return}
    box.innerHTML=`<span class="wu-sub-close" title="Close">✕</span>`+html.replace(/<link\b[^>]*>/gi,"");
    box.querySelector(".wu-sub-close").addEventListener("click",()=>toggleSub(link,word,dictID));
    fullInit(link.getRootNode().host?.closest("details.dict")); // it may bring a zone the section lacked
  }catch(_){box.textContent="(could not load)"}
}

document.addEventListener("dblclick",e=>{
  const path=e.composedPath();
  if(!path.some(el=>el.classList?.contains("article")))return;
  const root=path.find(el=>el instanceof ShadowRoot);
  let sel="";
  try{sel=(root&&root.getSelection?root.getSelection():document.getSelection()).toString().trim()}catch(_){ }
  // A double tap leaves a tapped mark selected (D192): the lookup is the
  // word under it, never the whole mark.
  const u=window.wuTapUnit&&wuTapUnit();
  if(u&&sel.replace(/\s+/g," ")===u.sel)sel="";
  // a double TAP selects nothing on Android: the word under it, selected as
  // a desktop browser selects it, so the reader sees what was looked up (pick.js)
  if(!sel&&root)sel=window.wuSelectWordAt?wuSelectWordAt(e,root):window.wuWordAt?wuWordAt(e,root):"";
  if(sel)lookupSelection(sel);
});

/* Tap to mark, tap again to read (D192). A single tap on article text or a
   headword selects the unit it most likely means (pick.js), so read aloud
   offers it like any selection; a second tap on the mark reads it. Registered
   after the article and audio handlers, whose clicks are theirs. */
function tapMark(u,touch){
  const r=u.range,top=r.startContainer.getRootNode();
  const host=top instanceof ShadowRoot?top.host:null;
  let dict="";
  if(host)dict=host.dataset.dict||"";
  else{
    const n=r.startContainer,el=n.nodeType===1?n:n.parentElement;
    const dt=el&&el.closest("details.dict>dl>dt"),dd=dt&&dt.nextElementSibling;
    if(!dt)return;
    dict=(dd&&dd.dataset.dict)||"";
  }
  const st={kind:host?"shadow":"head",text:u.sel,say:u.say,range:r,dict,ptr:touch?"touch":"mouse",unit:u.kind,hint:u.lang,next:u.next};
  const go=()=>window.wuSpeak.unit(st,host&&host.shadowRoot);
  if(window.wuSpeak)go();
  else speakWake().then(go,err=>console.warn("wudict:",err.message));
}
window.wuTapUnits&&wuTapUnits({
  root(e){
    const path=e.composedPath();
    const host=path.find(el=>el.classList&&el.classList.contains("article"));
    if(host)return host.shadowRoot||null; // an iframe article runs its own (frame.js)
    return path.some(el=>el.matches&&el.matches("details.dict>dl>dt"))?document:null;
  },
  enabled(){return speakOn&&speakCan()},
  mark:tapMark,
  toggle(){if(window.wuSpeak)wuSpeak.toggle()},
  stop(){if(window.wuSpeak)wuSpeak.hush()}
});

/* Audio, in the CAPTURE phase and owned outright — the click never reaches the
   article. Covers both spellings: an <a> pointing at a media file (a speaker
   <img> wrapping a /res/ link included) and the GoldenDict-era
   <object type="audio/…" data="…"> still stored by library folders prepared
   before D81.

   Capture, and stopped, because the article commonly plays the same file
   itself: LDOCE writes `<a onclick="new Audio(this.href).play(); return false;"
   href="…mp3">`, and an event-handler CONTENT attribute runs even in a shadow
   root, which executes no <script> at all — so "this article has no scripts" is
   not the same as "nothing here plays audio". preventDefault cannot stop a
   handler, only a default action, so both elements would play the same URL,
   each starting when its own load finished: audibly doubled on the first
   click. Only stopping the event on the way down keeps the anchor's own
   handler from running. Losing that handler costs nothing here: playback is all it does, and
   the element that survives is the referenced one, which cannot be collected
   mid-load the way the article's unreferenced `new Audio(…)` can. */
document.addEventListener("click",e=>{
  const path=e.composedPath();
  const o=path.find(el=>el.tagName==="OBJECT"&&/^audio\//i.test(el.getAttribute("type")||""));
  const a=o?null:path.find(el=>el.tagName==="A");
  let url=null;
  if(o)url=o.getAttribute("data")||"";
  else if(a){
    const href=a.getAttribute("href")||"";
    // A dictionary reference outranks the extension, as it does in the chain
    // below: `entry://…mp3` names a headword, not a file.
    if(parseRef(href))return;
    const dictID=path.find(el=>el.classList?.contains("article"))?.dataset.dict;
    // wu-audio is a play link whatever the extension: DSL [s], or an <audio>
    // served as its speaker (htmlref PlayLinks), whose src may be inline
    if(a.classList.contains("wu-audio")&&playableHref(href)||/\.(mp3|ogg|wav|spx|m4a)(\?|#|$)/i.test(href))
      url=/^(\/res\/|\/\/|https?:|data:)/i.test(href)?href:resURL(dictID,href);
    else if(a.querySelector("img")&&href.startsWith("/res/"))url=href;
  }
  if(!url)return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
  playAudio(url);
},true);

/* §bar surface — the bar: its measured height, hiding on scroll */
/* auto-hide bar on scroll down */
/* The bar's real height, published as --barh so sticky section headers rest
   just below it — and, below 600px, so body's own padding-top follows it too
   rather than repeating a magic number that has to be re-guessed whenever the
   bar changes. Measured rather than hard-coded: a guessed offset would either
   hide a header under the bar or float it below a visible gap. The first
   measure is index.html's first-paint script, so the 3.1em fallback in :root
   never reaches a paint; this keeps it in step after that. */
function measureBar(){
  document.documentElement.style.setProperty("--barh",$("bar").offsetHeight+"px");
}
measureBar();
// ResizeObserver rather than a resize listener: the bar also changes height
// when the dictionary <select> grows with the loaded names and wraps the row,
// which fires no resize event at all.
//
// border-box, not the default content-box. --barh is offsetHeight — a BORDER
// box — and the bar's padding-top is calc(--sp-1 + --wd-inset-top): a host that
// publishes the top inset after the document has loaded (the Android shell does
// it at onPageFinished, which is necessarily after this script) grows the bar's
// padding and its border box while leaving its content box untouched. A
// content-box observer sees nothing, so --barh would keep the pre-inset height
// and everything aimed at it would land one status bar too high: body's
// padding-top below 600px, scroll-margin-top, and --stick. Observing the box
// that is actually being published is what keeps them right.
// A border-box change is a superset of a content-box one here (nothing shrinks
// the padding as the content grows), so the <select> case above still fires.
new ResizeObserver(measureBar).observe($("bar"),{box:"border-box"});
let prevScroll=window.pageYOffset;
addEventListener("scroll",()=>{
  const cur=window.pageYOffset;
  /* A scroll WE started is not the user scrolling away from the bar, and
     treating it as one would break the ‹ n/N › walk (D118): each press scrolls
     down, the bar hides, body.barhidden collapses --stick to 0, and every
     sticky summary — including the one holding the chevrons — slides up by the
     bar's height, out from under the finger pressing them. prevScroll is still
     tracked through the freeze so the user's next real gesture is measured
     from where they LANDED, not from where the jump began (which would spend
     that gesture on a spurious hide). */
  if(barFrozen){prevScroll=cur;return}
  setBarHidden(cur>80&&cur>prevScroll);
  prevScroll=cur;
});
function setBarHidden(hide){
  $("bar").classList.toggle("hidden",hide);
  document.body.classList.toggle("barhidden",hide);
}
/* The box is never worked in while out of sight. .bar.hidden only translates
   the bar, so focus() — from "/", a stray printable key, a key forwarded out
   of an article, Escape — lands in an invisible field and scrolls nothing
   that would bring it back. Showing it on `focus` covers every one of those
   routes at once; `input` covers the box that already had focus when a
   scroll hid it, where the keystroke never reaches the document listener. */
$("q").addEventListener("focus",()=>setBarHidden(false));
$("q").addEventListener("input",()=>setBarHidden(false));

/* §search state — the search request: how the next search records itself, and the one-shot options it consumes */
/* Shareable links AND working browser navigation: ?q=…&mode=…&dict=…
   Typing and navigating must record history differently. `doSearch` runs on a
   300 ms debounce while you type, so pushing there would put "c", "ca", "cas",
   "casa" on the stack and Back would walk letter by letter — which is why this
   used replaceState for everything. Now:
     typing            → replaceState (one entry for a session of typing)
     following a link  → pushState    (one entry per entry visited)
     Back/Forward      → restore from the URL, recording nothing */
let navRecord="replace"; // how the NEXT doSearch should record itself
/* One-shot state consumed by the next doSearch, same idiom as navRecord.

   scopeOnce is the dictionary a cross-reference came FROM. An `entry://` link
   inside an article is the dictionary talking to itself — the author wrote it
   pointing at their own entry — so searching all 105 dictionaries for it is
   both wasteful and wrong: it buries the intended article among namesakes from
   dictionaries that were never consulted. Scoped, not sticky: it never touches
   the #dict selector, which is the user's standing preference for the words
   THEY type, and it is spent by the search that reads it.

   anchorOnce is the #fragment such a link carried, revealed once the target
   article is on screen. */
let scopeOnce=null,anchorOnce=null,lastScope=null,widenedFrom=null;
/* pickOnce: the word is a headword the reader picked from a list (the
   headword list, history, favourites, a lemma or similar-spelling row), so it
   is looked up exact whatever #mode says: the list already showed the family,
   and the answer is the word picked (GH #46). #mode is not moved - it says how
   the text in the box is searched. null = not said: a re-run of the same
   query keeps the answer's own `lastPick`, which typing in the box clears.
   A submit (Enter, the soft keyboard's search key) is never a pick: it asks
   for the text in #mode, which is how a reader gets the family of a word
   just picked. Kept in the address as `pick`, so Back gives the same answer. */
let pickOnce=null,lastPick=false;
/* What scoped it (scopeNote): "" a followed link, "fav", "random". Kept in
   the address as `via`, so Back says the same as the search did. */
let scopeWhyOnce="",lastScopeWhy="",widenedWhy="";
const scopeWhy=v=>v==="fav"||v==="random"?v:"";
/* commitOnce is "I have finished the word". Live search runs 300 ms after
   every keystroke pause, so without this flag `revealFirstMark` would treat
   "прео" as a finished query and throw the page at a match while the user is
   still typing the next letter. Scrolling is navigation and navigation needs an
   act: submit (Enter or the soft keyboard's search key), a ?q= link opened or
   restored, or a cross-reference followed. Typing renders in place and stays
   still — the ‹ n/N › control (D118) appears with the count, so the match is
   one tap away rather than one yank away. Same one-shot idiom as navRecord:
   set by the act, consumed by the next doSearch. */
let commitOnce=false;
/* dwellOnce: the word was chosen by wudict, not by the reader (the random
   word, D202), so history takes it only once it has been read (noteLookup).
   Set by searchFor, consumed by the next doSearch. */
let dwellOnce=false;
/* §nav control — the address: placeholder options, applyURL, the doSearch wrapper that writes history */
/* A link can name a dictionary the <select> has no option for yet: the page
   answers it before the list is in (bootEarly), or from a kept list that
   predates it (bootFromCache). A <select> cannot hold a value it has no
   option for - assigning one leaves "" and the search falls back to "all" -
   so the id gets a placeholder option, named by the first answer from that
   dictionary (namePending). refreshDictUI rebuilds the options and keeps the
   selection when the real one arrives. A group cannot be named this way: a
   group is only known from the whole list. */
function selectDict(v){
  const sel=$("dict");
  if(v!=="all"&&!v.startsWith("g:")&&![...sel.options].some(o=>o.value===v)){
    const o=document.createElement("option");
    o.value=v;o.textContent="…";o.dataset.pending="1";
    sel.appendChild(o);
  }
  sel.value=v;
}
function namePending(h){
  const o=$("dict").selectedOptions[0];
  if(o&&o.dataset.pending&&o.value===h.dict&&h.name){o.textContent=hitName(h);syncChips()}
}
/* One dictionary named by the link, answerable before the list is in: `from`
   (a link followed inside a dictionary), else a `dict` that is one id (a
   headword picked in Browse). */
function linkNamesOne(){
  const p=new URLSearchParams(location.search);
  const one=v=>!!v&&v!=="all"&&!v.startsWith("g:")&&!v.includes(",");
  return !!p.get("q")&&(p.get("from")?one(p.get("from")):one(p.get("dict")));
}
function applyURL(){
  const p=new URLSearchParams(location.search);
  if(p.get("theme")){lsSet("wudict_theme",p.get("theme"));applyTheme(p.get("theme"))}
  // A word handed over with no usable mode (another app, the Android popup,
  // the extension, a bookmark) is a headword lookup, as a followed link is in
  // searchFor: a remembered full-text or wildcard mode does not apply to it.
  // The page's own addresses always carry the mode.
  if(!setMode(p.get("mode"))&&p.get("q")&&notForWords($("mode").value))setMode("prefix");
  if(p.get("dict"))selectDict(p.get("dict"));
  syncChips();
  if(p.get("q")){$("q").value=p.get("q");scopeOnce=p.get("from")||null;scopeWhyOnce=scopeWhy(p.get("via"));pickOnce=p.get("pick")==="1";commitOnce=true;doSearch()}
  else if(p.has("random"))randomNow("replace"); // the Android shortcut "Random word" (D202)
}
const _doSearch=doSearch;
doSearch=function(ev){
  const record=navRecord,commit=commitOnce,dwell=dwellOnce;
  navRecord="replace"; // one-shot: only the action that asked for it pushes
  dwellOnce=false;
  const r=_doSearch(ev);
  const q=$("q").value.trim();
  noteLookup(q,record,commit,dwell);
  if(q&&record!=="none"){
    const params={q,mode:$("mode").value};
    // The picker, once it is known. Before the list (bootEarly) it holds only
    // "all", which is not the reader's choice but the absence of it - written
    // here, Back would later put "all" over the choice they saved.
    if(dictsSettled||$("dict").value!=="all")params.dict=$("dict").value;
    // `from` is the one-shot cross-reference scope; `dict` stays the user's
    // own selector, so restoring a link-followed view never rewrites it
    if(lastScope)params.from=lastScope;
    if(lastScope&&lastScopeWhy)params.via=lastScopeWhy;
    if(lastPick)params.pick="1";
    const url="?"+new URLSearchParams(params).toString();
    // clicking the same word twice must not stack identical entries
    histWrite(record==="push"&&url!==location.search,null,url);
  }
  return r;
};

/* §layers service — Back and Escape as layers, popstate, the form's submit */
/* Back closes what is open, one press each, in the order Escape spends itself
   (D200): the A–Z prompt, Settings, the panel, the styler, read aloud where it is docked
   (a touch screen; with a mouse it is a passing button by the selection, not
   a place), find in articles. An Android shell walks the WebView's history on
   Back, and so does a browser, so the page puts ONE entry of its own (LAYER)
   on top of the stack while anything is open:
     first layer opens          → push LAYER (same URL, same state + wdLayer)
     Back with LAYER on top     → close the top layer; push again if more are open
     last layer closed by hand  → history.back(), and history waits for it
   A search started while LAYER is on top (a title in the panel, a new query
   with find open) is HELD and written to the entry under LAYER once LAYER is
   gone, in order - a write landing on LAYER itself would be popped with it,
   and one made while our own back() is in flight would be undone by it.
   A Back that finds nothing to close (the section find was in is gone) is
   passed on as an ordinary Back, never swallowed. */
const LAYERS=[
  [()=>!$("azAsk").hidden,()=>askAZ(false)],
  [()=>!$("setPage").hidden,()=>setClose()],
  [()=>$("panel").classList.contains("show"),()=>hidePanel()],
  [()=>$("styler").classList.contains("show"),()=>stylerCloseSheet()],
  [()=>!!(window.wuSpeak&&window.wuSpeak.docked&&window.wuSpeak.docked()),()=>window.wuSpeak.esc()],
  [()=>!!(findDet&&findDet.isConnected),()=>findClose()],
];
// var and function declarations: hoisted, so a layer that opens or closes
// while the script is still starting up schedules a sync instead of throwing.
var onLayer=false,layerPopping=false,layerHeld=null,layerQueued=false;
function withLayer(s){return Object.assign({},s,{wdLayer:1})}
function layersChanged(){if(!layerQueued){layerQueued=true;queueMicrotask(layerSync)}}
function layerSync(){
  layerQueued=false;
  if(layerPopping)return; // settled when that popstate arrives
  const any=LAYERS.some(([open])=>open());
  if(any&&!onLayer){history.pushState(withLayer(history.state),"",location.href);onLayer=true}
  else if(!any&&onLayer){onLayer=false;layerPopping=true;history.back()}
}
/* Every history write of the page goes through here. url undefined keeps the
   current address. A held push stays a push when a replace follows it. */
function histWrite(push,state,url){
  if(onLayer||layerPopping){
    layerHeld={push:push||!!(layerHeld&&layerHeld.push),state,url:url??layerHeld?.url};
    if(onLayer)history.replaceState(withLayer(state),"",url); // the address bar shows the page
    return;
  }
  if(push)history.pushState(state,"",url);else history.replaceState(state,"",url);
}
function layerFlush(){const h=layerHeld;layerHeld=null;if(h)histWrite(h.push,h.state,h.url)}
// true when the popstate was a layer's and is spent
function layerPop(){
  if(layerPopping){layerPopping=false;layerFlush();layerSync();return true}
  if(onLayer){
    onLayer=false;
    layerFlush();
    const top=LAYERS.find(([open])=>open());
    if(top){top[1]();layersChanged()}
    else history.back();
    return true;
  }
  // an entry of ours reached by Forward: step off it, back onto the page as it is
  if(history.state&&history.state.wdLayer){layerPopping=true;history.back();return true}
  return false;
}
// A reload with a layer entry current: the layers are gone, so is the entry.
if(history.state&&history.state.wdLayer){
  const s={...history.state};delete s.wdLayer;
  history.replaceState(Object.keys(s).length?s:null,"",location.href);
}
document.addEventListener("wu:layer",layersChanged); // speak.js: the speaker came or went

/* §route control — Back and Forward put the address's state on screen (popstate); the form's submit; Enter in the box */
/* Back/Forward: put the state the URL describes back on screen. Nothing is
   recorded — the browser already moved the cursor within the stack. */
window.addEventListener("popstate",()=>{
  if(layerPop())return;
  const p=new URLSearchParams(location.search);
  if(p.get("mode"))setMode(p.get("mode"));
  if(p.get("dict"))selectDict(p.get("dict"));
  syncChips();
  const q=p.get("q")||"";
  $("q").value=q;
  if(!q){ // back to the empty start: leave nothing stale on screen
    if(searchAC)searchAC.abort();
    $("out").innerHTML="";
    lastQuery="";
    setStatus("");
    showRandom(false); // the word that was there, not a new one
    return;
  }
  navRecord="none";
  scopeOnce=p.get("from")||null; // a link-followed view was scoped; restore that
  scopeWhyOnce=scopeWhy(p.get("via"));
  pickOnce=p.get("pick")==="1";
  commitOnce=true;               // Back/Forward restores a view, it does not type
  doSearch();
});
$("frm").removeEventListener("submit",_doSearch);
/* Enter on a query that has not changed since it was answered is the find
   bar's idiom, and it is free twice over: every browser's find bar walks its
   matches with it, and the submit it replaces would re-run an identical
   search over the network for an identical answer (doSearch has no repeat
   guard - `lastQuery` is written there and never compared).
   Strictly narrower than submit: the moment a character changes the query,
   this is a search again. It sits on the FIELD and preventDefaults, which is
   what stops implicit submission - the form's own handler never sees the key.
   Shift-Enter walks back; it is not a newline here, because a single-line
   input has none. */
$("q").addEventListener("keydown",e=>{
  if(e.key!=="Enter"||e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
  if(!recall.hidden&&recallSel>=0)return; // Enter picks the highlighted row
  if(!navWalkable()||$("q").value.trim()!==lastQuery)return;
  e.preventDefault();navGo(e.shiftKey?-1:1);
});
$("frm").addEventListener("submit",e=>{
  /* Submit is the one moment the user has finished the word and wants to SEE
     the answer — and on a touch device the soft keyboard is standing over the
     results they just asked for. Give the screen back.
     Submit only, never the 300 ms input debounce: dismissing the keyboard
     mid-word would make the field unusable. Pointer devices keep focus, since
     nothing is covering anything and refining the term is the next thing a
     mouse user does. */
  if(!matchMedia("(hover:hover)").matches)$("q").blur();
  closeRecall(); // and a list still open, or on its way, would cover the answer
  commitOnce=true; // the one moment the query is finished: this search may scroll
  return doSearch(e);
});

/* §words state — favourites and history: the lists, /api/words, the stars, Clear history with Undo */
/* Favourites and history (words.go): the headwords the reader starred, each
   in the dictionary it was starred in ({word, dict}; no dict is the word
   alone, D180 Am. 3), and the ones they looked up, latest first. The server
   keeps both, so they follow the reader to another device; this page holds a
   copy, changes it at once, and sends the server one change at a time. */
let favs=[],hist=[],favSet=new Set(),favPairs=new Set(),histOn=true,wordsSeq=0,histTimer=0;
let histGone=null; // a Clear history on offer: {words: the history as it was, timer} (clearHistory)
/* How long an Undo stays on offer in place - a removed favourite, a cleared
   history, a reset of the settings: one length for all three, so a reader
   learns one. */
const UNDO_MS=8000;
/* Words compare without case, as the search they open does and as the server
   does (words.go, sameWord): "CASA" is the entry "casa", in its new spelling.
   A favourite is its word without case and its dictionary exactly (favKey). */
const wordKey=w=>w.toLowerCase();
const favKey=(w,d)=>wordKey(w)+"\t"+(d||"");
const without=(list,w)=>list.filter(x=>wordKey(x)!==wordKey(w));
const HIST_DWELL=2000,RECALL_MAX=50;
const MAC=/Mac|iP(hone|ad|od)/.test(navigator.platform);
function favsChanged(){
  favSet=new Set(favs.map(f=>wordKey(f.word)));
  favPairs=new Set(favs.map(f=>favKey(f.word,f.dict)));
  syncStars();
}
function adoptWords(r){
  favs=(r.favourites||[]).filter(f=>f&&typeof f.word==="string");
  // an answer sent before a Clear history on offer still lists the words
  hist=histGone?[]:r.history||[];
  $("histClear").disabled=!hist.length;
  favsChanged();
}
/* Every answer carries both lists as they stand; only the answer to the
   latest request is adopted, so a slow older one cannot undo a newer change. */
async function wordsCall(method,url,body){
  // a Clear history on offer goes first, so the server sees the two in order
  if(histGone)await histCommit();
  const seq=++wordsSeq;
  try{
    const r=await fetch(url,body?{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{method});
    if(!r.ok)throw new Error("HTTP "+r.status);
    const j=await r.json();
    if(seq===wordsSeq)adoptWords(j);
  }catch(e){console.warn("could not update favourites/history:",e)}
}
const loadWords=()=>wordsCall("GET","/api/words");
/* The word in the box as the server stores it, or "" for none it would take. */
function boxWord(){
  const w=$("q").value.trim();
  return [...w].length>256?"":w;
}
/* The star on an article's headword row (renderSlot): that headword in that
   dictionary. No text of its own, so the row's textContent stays the
   headword. */
const STAR_SVG='<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M8 1.6l1.95 4 4.35.63-3.15 3.07.74 4.33L8 11.58l-3.89 2.05.74-4.33L1.7 6.23l4.35-.63z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
function starButton(word,dict){
  const b=document.createElement("button");
  b.type="button";b.className="astar";b.innerHTML=STAR_SVG;
  b.dataset.w=word;b.dataset.d=dict;
  paintStar(b);
  return b;
}
/* Written only when the state moves: syncStars repaints every star on the
   page at each change of the list, and an attribute set to the value it has
   still costs a mutation and a style check. */
function paintStar(b){
  const on=favPairs.has(favKey(b.dataset.w,b.dataset.d))?"true":"false";
  if(b.getAttribute("aria-pressed")===on)return;
  const t=on==="true"?"Remove from favourites":"Add to favourites";
  b.setAttribute("aria-pressed",on);
  b.setAttribute("aria-label",t);
  b.title=t;
}
function syncStars(){
  for(const b of $("out").querySelectorAll(".astar"))paintStar(b);
}
/* Starring a word in a dictionary replaces the word alone, as the server
   does (putFavourite): the precise favourite says all the other did. */
function toggleFav(word,dict){
  if(!word||!dict)return;
  const k=favKey(word,dict),on=!favPairs.has(k),wk=wordKey(word);
  favs=favs.filter(f=>favKey(f.word,f.dict)!==k&&!(on&&!f.dict&&wordKey(f.word)===wk));
  if(on)favs.unshift({word,dict});
  favsChanged();
  wordsCall("POST","/api/words",{list:"favourites",word,dict,on});
}
$("out").addEventListener("click",e=>{
  const b=e.target.closest(".astar");
  if(!b)return;
  e.preventDefault(); // also tells the tap-to-mark handler (pick.js) the click is taken
  // a finger covers the star it presses, so the fill is not seen as it
  // happens: a tick says it took. A no-op where vibration is not allowed.
  if(e.pointerType==="touch"&&navigator.vibrate)navigator.vibrate(10);
  toggleFav(b.dataset.w,b.dataset.d);
});
/* The star Ctrl/⌘+D presses: the article being read, which is the first one
   in an open section whose text has not yet scrolled up under the bar. */
function starInView(){
  const top=$("bar").getBoundingClientRect().bottom;
  for(const b of $("out").querySelectorAll("details.dict[open]>dl>dt>.astar")){
    const r=(b.parentElement.nextElementSibling||b).getBoundingClientRect();
    if(r.height&&r.bottom>top+1)return r.top<innerHeight?b:null;
  }
  return null;
}
/* A favourite picked from the list opens where it was starred: in the
   dictionaries the library still has, switched on or off - a favourite
   addresses its dictionary as a random word drawn from "All dictionaries,
   enabled or not" does, and "off" means "not in my searches" - in the
   reader's own order, so the first of theirs opens first (D142). A favourite
   of the word alone, and one whose dictionaries have all been removed or
   moved, opens as any word does. */
function openFav(w){
  const k=wordKey(w);
  const starred=new Set(favs.filter(f=>f.dict&&wordKey(f.word)===k).map(f=>f.dict));
  const ids=orderedIds().filter(id=>starred.has(id));
  searchFor(w,ids.length?{scope:ids.join(","),why:"fav",pick:true}:{pick:true});
}
/* The clear button. pointerdown keeps the focus where it is, so the box does
   not blur and close what its blur closes; the click then empties it and
   gives it the caret for the next word, as the browser's own ✕ does. */
$("qclr").addEventListener("pointerdown",e=>e.preventDefault());
$("qclr").addEventListener("click",()=>{
  const q=$("q");
  q.value="";
  q.focus();
  q.dispatchEvent(new Event("input",{bubbles:true}));
});
function recordWord(w){
  if(!histOn||hist[0]===w)return; // already first, same spelling: nothing would change
  hist=[w,...without(hist,w)];
  $("histClear").disabled=false;
  wordsCall("POST","/api/words",{list:"history",word:w,on:true});
}
/* A lookup is history when the word was READ, not when it was typed past.
   Submitting it, following a link to it, opening a link that names it or
   picking it from this list is an act, and counts at once. A typed word
   counts only once it has stayed in the box for HIST_DWELL with an open
   section whose headword IS the word: prefix search answers "seren" too,
   and the reader who paused there was not looking it up. A random word
   (dwell) is the same: wudict chose it, so it counts once it was read, and
   a reader who opens one and moves on leaves no trace (D202). Back/Forward
   records nothing, as it records nothing in the browser's own history;
   full-text and wildcard queries are not words. */
function noteLookup(q,record,commit,dwell){
  clearTimeout(histTimer);
  if(!q||!histOn||record==="none"||!lastPick&&notForWords($("mode").value)||!boxWord())return;
  if((commit||record==="push")&&!dwell){recordWord(q);return}
  histTimer=setTimeout(()=>{
    if($("q").value.trim()!==q)return;
    const k=wordKey(q);
    for(const dt of $("out").querySelectorAll("details.dict[open] dt"))
      if(wordKey(dt.textContent.trim())===k){recordWord(q);return}
  },HIST_DWELL);
}
function applyHist(on,save){
  const v=!!on,moved=v!==histOn;
  histOn=v;
  $("histSw").checked=v;
  if(!v)clearTimeout(histTimer);
  if(moved&&!$("recall").hidden){closeRecall();openRecall()}
  if(save&&moved)savePrefs();
}
$("histSw").addEventListener("change",e=>applyHist(e.target.checked,true));
applyHist(true,false); // drawn on: a library with no stored ui record keeps history
/* Clear history (D209): the words leave the screen at once and Undo is
   offered where the press was - in Settings, and at the foot of the list
   under the box. The server is told when the offer goes: UNDO_MS later,
   before any other change to the lists (wordsCall), or when the page is
   hidden. So Undo needs nothing back from the server, and nothing can
   interleave with the deletion: a word recorded meanwhile goes after it. */
function histPaint(){
  const g=histGone,n=g?g.words.length:0;
  $("histClear").hidden=!!g;
  $("histClear").disabled=!hist.length;
  $("histGone").hidden=$("histUndo").hidden=!g;
  $("histGone").textContent=g?`Deleted ${n} word${n===1?"":"s"}`:"";
  if(!recall.hidden&&!sug){closeRecall();openRecall()}
}
function clearHistory(){
  if(!hist.length||histGone)return;
  const had=$("histRow").contains(document.activeElement);
  histGone={words:hist,timer:setTimeout(histCommit,UNDO_MS)};
  hist=[];
  histPaint();
  if(had)$("histUndo").focus({preventScroll:true});
}
/* Sends the deletion on offer. `leaving`: the page is going away, so the
   request must outlive it (keepalive) and there is nothing left to paint. */
function histCommit(leaving){
  const g=histGone;
  if(!g)return null;
  clearTimeout(g.timer);histGone=null;
  if(leaving===true){
    try{fetch("/api/words?list=history",{method:"DELETE",keepalive:true}).catch(()=>{})}catch(_){}
    return null;
  }
  const had=$("histRow").contains(document.activeElement);
  histPaint();
  if(had)($("histClear").disabled?$("histSw"):$("histClear")).focus({preventScroll:true});
  return wordsCall("DELETE","/api/words?list=history");
}
function histUndo(){
  const g=histGone;
  if(!g)return;
  clearTimeout(g.timer);histGone=null;
  // nothing was recorded meanwhile: a recording sends the deletion first
  hist=g.words;
  const had=$("histRow").contains(document.activeElement);
  histPaint();
  if(had)$("histClear").focus({preventScroll:true});
}
$("histClear").addEventListener("click",clearHistory);
$("histUndo").addEventListener("click",histUndo);
document.addEventListener("visibilitychange",()=>{if(document.hidden)histCommit(true)});
addEventListener("pagehide",()=>histCommit(true));
/* §setpage surface — Reset settings */
/* Reset settings (D209 Am. 2): every setting of the Settings page back to its
   default, each through its own apply function, as a press on its row would
   be - so each saves itself and nothing else needs to know. The folders, the
   dictionary list, the groups and styles files, the lemma data and the words
   are not settings and are not touched. Undo in place for UNDO_MS puts
   back the settings as they were; a change to any other control of the page
   ends the offer, since Undo would then undo that too. */
const PREF_DEF={fs:FS_DEF,theme:"auto",hl:true,speak:true,list:true,open:"1",groupsOff:[],rand:true,from:"",hist:true};
function prefsNow(){
  let theme=null;try{theme=localStorage.getItem("wudict_theme")}catch(_){}
  return{fs:articleFS,theme:THEMES.includes(theme)?theme:"auto",hl:hlOn,speak:speakOn,list:listWords,
    open:openValue(),groupsOff:[...groupsOff].sort(),rand:randOn,from:randFrom,hist:histOn};
}
const prefsSame=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function prefsSet(p){
  const was=prefsNow();
  applyFS(p.fs,true);
  lsSet("wudict_theme",p.theme);applyTheme(p.theme);
  applyHL(p.hl,true);applySpeak(p.speak,true);applyType(p.list,true);applyOpen(p.open,true);
  applyGroupsOff(p.groupsOff,true);applyRand(p.rand,p.from,true);applyHist(p.hist,true);
  // the two that shape an answer on screen, as their own controls do
  if((was.open!==p.open||was.hl!==p.hl&&$("mode").value==="fts")&&$("q").value.trim())doSearch();
}
let resetPrev=null; // a Reset on offer: {p: the settings before it, timer}
function resetSync(){
  const on=!!resetPrev;
  $("resetBtn").hidden=on;
  $("resetGone").hidden=$("resetUndo").hidden=!on;
  $("resetBtn").disabled=prefsSame(prefsNow(),PREF_DEF);
}
function resetEnd(){
  if(!resetPrev)return;
  clearTimeout(resetPrev.timer);resetPrev=null;
  const had=$("resetRow").contains(document.activeElement);
  resetSync();
  if(had)($("resetBtn").disabled?$("setBack"):$("resetBtn")).focus({preventScroll:true});
}
$("resetBtn").addEventListener("click",()=>{
  const p=prefsNow();
  if(prefsSame(p,PREF_DEF))return;
  prefsSet(PREF_DEF);
  resetPrev={p,timer:setTimeout(resetEnd,UNDO_MS)};
  resetSync();
  $("resetUndo").focus({preventScroll:true});
});
$("resetUndo").addEventListener("click",()=>{
  const r=resetPrev;if(!r)return;
  clearTimeout(r.timer);resetPrev=null;
  prefsSet(r.p);resetSync();
  $("resetBtn").focus({preventScroll:true});
});
// after each control's own handler (bubbling): the button's state follows
// the settings, and any other change ends an offer
for(const t of ["change","click"])$("setPage").addEventListener(t,e=>{
  if($("resetRow").contains(e.target))return;
  if(t==="click"&&!e.target.closest("button,a"))return;
  if(resetPrev)resetEnd();else resetSync();
});

/* §recall surface — the list under the search box: history, favourites, headwords; its keys and gestures */
/* The list under the box. Built when it opens - at most 2×RECALL_MAX rows -
   and thrown away when it closes; nothing about it runs while it is shut.
   Under the empty box it is the favourites and the history. Under a box with
   text it is the headwords that match the text (D199, /api/suggest): by
   itself while typing under "Show headwords", and on ↓ otherwise. `sug` says
   which of the two is open: a headword row is picked like any row, and is
   never forgotten like a history row. */
const recall=$("recall");
let recallSel=-1,sug=false;
const recallRows=()=>recall.querySelectorAll("li[data-w]");
/* rows: [word, class, note] triples; the note is a favourite's dictionary, or
   what a group of corrections is (D206). None closes the list: "no headword
   starts like this" is not "nothing will be found", since the search also
   lemmatizes. */
function fillRecall(rows,isSug){
  if(!rows.length){closeRecall();return}
  const f=document.createDocumentFragment();
  rows.forEach(([w,cls,note],n)=>{
    const li=document.createElement("li");
    li.id="rc"+n;
    li.setAttribute("role","option");
    if(cls)li.className=cls;
    // a removed favourite's row while it can be put back (forgetRow): no
    // data-w, so no pick, hold or arrow key ever lands on it as a word
    if(cls==="fav undo"){
      const u=document.createElement("span");u.className="ulink";u.textContent="Undo";
      li.append(`Removed “${w}” · `,u);
      f.appendChild(li);
      return;
    }
    // the foot of the history (clearHistory): no data-w either, for the
    // same reason; w carries the count of a Clear history on offer
    if(cls==="hclr"){li.textContent="Clear history";f.appendChild(li);return}
    if(cls==="hundo"){
      const u=document.createElement("span");u.className="ulink";u.textContent="Undo";
      li.append(`Deleted ${w} word${w==="1"?"":"s"} · `,u);
      f.appendChild(li);
      return;
    }
    li.dataset.w=w;li.textContent=w;
    if(note){const s=document.createElement("span");s.className="rdict";s.textContent=note;li.append(s)}
    // the random word's row: no word of its own (pickRecall reads "" as it)
    if(cls==="rnd"){li.innerHTML=DIE_SVG;li.append("Random word")}
    f.appendChild(li);
  });
  recall.replaceChildren(f);
  recall.scrollTop=0;
  recallSel=-1;sug=isSug;
  recall.setAttribute("aria-label",isSug?"Matching headwords":"Favourites and history");
  recall.hidden=false;
  $("q").setAttribute("aria-expanded","true");
  $("q").removeAttribute("aria-activedescendant");
}
function openRecall(){
  if($("q").value.trim()||$("q").disabled)return;
  // "Keep history" off hides the list too: a switch drawn off that still
  // shows yesterday's words reads as broken. Hidden, not deleted - turning
  // it back on brings them back; Clear history is the deletion.
  const rest=histOn?hist.filter(w=>!favSet.has(wordKey(w))).slice(0,RECALL_MAX):[];
  const starred=favRows();
  if(favUndo)starred.splice(Math.min(favUndo.at,starred.length),0,[favUndo.word,"fav undo"]);
  if(!starred.length&&!rest.length&&!histGone)return;
  // The random word ends the words (D202), and only a list that opens anyway:
  // a list of one row would open on every tap into an empty box, a popup at
  // the moment the reader is about to type. Last among them, so ↓ Enter still
  // opens the latest word, and ↑ from the box reaches it.
  const rnd=randOn&&randomPool().length?[["","rnd"]]:[];
  // Under them, the history's own foot: Clear history where the history is
  // read, or the Undo of one just pressed (D209). Not a word, so the arrow
  // keys pass it; the keyboard has the same action in Settings.
  const foot=histGone?[[String(histGone.words.length),"hundo"]]:rest.length?[["","hclr"]]:[];
  fillRecall([...starred,...rest.map(w=>[w,""]),...rnd,...foot],false);
}
/* One row per starred word, latest first, in its latest spelling, noting the
   dictionaries it was starred in that the library still has - in the
   reader's order, the order its search opens them in (openFav). */
function favRows(){
  const by=new Map(),rank=new Map(orderedIds().map((id,i)=>[id,i]));
  for(const f of favs){
    const k=wordKey(f.word);
    let row=by.get(k);
    if(!row){
      if(by.size>=RECALL_MAX)continue;
      by.set(k,row={w:f.word,ids:new Set()});
    }
    if(f.dict&&rank.has(f.dict))row.ids.add(f.dict);
  }
  return [...by.values()].map(r=>[r.w,"fav",
    [...r.ids].sort((a,b)=>rank.get(a)-rank.get(b)).map(dictName).join(", ")]);
}
function closeRecall(){
  sugCancel(); // also a list that is still on its way
  if(recall.hidden)return;
  recall.hidden=true;
  recall.replaceChildren();
  recallSel=-1;sug=false;
  $("q").setAttribute("aria-expanded","false");
  $("q").removeAttribute("aria-activedescendant");
}
function moveRecall(d){
  const rows=recallRows();
  if(!rows.length)return;
  if(recallSel>=0)rows[recallSel].removeAttribute("aria-selected");
  recallSel=(recallSel+1+d+rows.length+1)%(rows.length+1)-1; // -1 is the box itself
  if(recallSel<0){$("q").removeAttribute("aria-activedescendant");return}
  const li=rows[recallSel];
  li.setAttribute("aria-selected","true");
  li.scrollIntoView({block:"nearest"});
  $("q").setAttribute("aria-activedescendant",li.id);
}
/* The headwords that match the text in the box. Asked SUG_MS after the last
   key: shorter than the search's 300 ms, because the answer is a glance at a
   few words and no article is read for it. Each request cancels the one
   before; an answer is shown only to the text it was asked for, and only
   while the box still has the caret. */
const SUG_MS=150,SUG_MIN=2;
let sugTimer=0,sugAC=null,sugSeq=0;
/* The mode the list is asked in, or "" for a text that gets none: under
   SUG_MIN characters, as the search itself; and in full-text mode, where a
   match is not a headword. Exact lists by prefix, since a word still being
   typed matches nothing exactly. */
function sugMode(v){
  if(v.length<SUG_MIN||$("q").disabled)return "";
  const m=$("mode").value;
  return m==="fts"?"":m==="wildcard"?"wildcard":"prefix";
}
function sugCancel(){
  clearTimeout(sugTimer);
  sugSeq++;
  if(sugAC){sugAC.abort();sugAC=null}
}
function sugSoon(){sugCancel();sugTimer=setTimeout(sugFetch,SUG_MS)}
async function sugFetch(){
  sugCancel();
  const seq=sugSeq,v=$("q").value.trim(),m=sugMode(v),ds=pickedDicts();
  if(!m||!ds){closeRecall();return}
  // Wildcard mode matches whole headwords, so a text without a wildcard
  // character lists what it starts: the pattern `text*`.
  const ask=m==="wildcard"&&!/[*?]/.test(v)?v+"*":v;
  const ac=sugAC=new AbortController();
  let a={};
  try{
    const r=await fetch("/api/suggest?q="+encodeURIComponent(ask)+"&mode="+m+"&dict="+encodeURIComponent(ds),{signal:ac.signal});
    if(r.ok)a=await r.json();
  }catch(_){}
  if(seq!==sugSeq||document.activeElement!==$("q")||$("q").value.trim()!==v)return;
  const rows=(a.words||[]).map(w=>[w,""]);
  /* The corrections of a text no headword matches exactly (D206), each group
     after a line, its first row saying what the group is. */
  for(const [ws,note] of [[a.lemmas,"lemma"],[a.similar,"similar spelling"]]){
    (ws||[]).forEach((w,i)=>rows.push([w,i||!rows.length?"fix":"fix grp",i?"":note]));
  }
  fillRecall(rows,true);
}
/* A pick is a submit: on a touch device the soft keyboard is standing over the
   answer, so the box lets go of it, as the form's submit does. A headword
   listed for a wildcard pattern is looked up in that mode, as itself, where
   searchFor would move the mode to prefix - unless it holds a wildcard
   character, which that mode would read as a pattern. */
function pickRecall(w){
  const keepMode=sug&&$("mode").value==="wildcard"&&!/[*?]/.test(w);
  const fav=!sug&&favSet.has(wordKey(w));
  closeRecall();
  if(!matchMedia("(hover:hover)").matches)$("q").blur();
  if(!w){randomNow();return} // the random word's row
  if(fav){openFav(w);return}
  searchFor(w,{keepMode,pick:true});
}
/* A click in the box opens the list the box has: the favourites and history
   when it is empty, and under "Show headwords" the headwords for its text. */
$("q").addEventListener("click",()=>{
  if(!recall.hidden)return;
  if(!$("q").value.trim())openRecall();
  else if(listWords)sugFetch();
});
$("q").addEventListener("blur",closeRecall);
/* Typing. Under "Show headwords" the list follows the text: the favourites
   and history go at the first character, and headword rows stay, with nothing
   highlighted, until the next ones replace them - so the list does not blink
   between two keys. Otherwise typing closes the list, since the search
   answers it. */
$("q").addEventListener("input",()=>{
  if(listWords&&sugMode($("q").value.trim())){
    if(sug&&recallSel>=0)moveRecall(-recallSel-1);
    else if(!sug)closeRecall();
    sugSoon();
  }else if($("q").value||sug)closeRecall();
});
$("q").addEventListener("keydown",e=>{
  // Ctrl/⌘+Z puts back a favourite just removed, while its Undo row is on
  // offer, else a history just cleared, else the random word just switched
  // off; an empty box has no typing of its own to undo
  if(!$("q").value&&(MAC?e.metaKey:e.ctrlKey)&&!e.shiftKey&&!e.altKey&&(e.key==="z"||e.key==="Z")){
    if(favUndo){e.preventDefault();undoFav();return}
    if(histGone){e.preventDefault();histUndo();return}
    if($("rand")?.classList.contains("off")){e.preventDefault();randomUndo();return}
  }
  if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
  if(recall.hidden){
    // ↓ opens the list the box has; with text, in either typing mode. ↑ on
    // the empty box opens it at its last row: the random word, when shown.
    if(e.key==="ArrowUp"&&!$("q").value){
      e.preventDefault();openRecall();
      if(!recall.hidden)moveRecall(-1);
      return;
    }
    if(e.key!=="ArrowDown")return;
    if(!$("q").value){e.preventDefault();openRecall()}
    else if(sugMode($("q").value.trim())){e.preventDefault();sugFetch()}
    return;
  }
  const rows=recallRows();
  switch(e.key){
  case "ArrowDown":case "ArrowUp":
    e.preventDefault();moveRecall(e.key==="ArrowDown"?1:-1);break;
  case "Enter":
    if(recallSel>=0){e.preventDefault();pickRecall(rows[recallSel].dataset.w)}
    break;
  case "Escape":
    e.preventDefault();e.stopPropagation();closeRecall();break;
  case "Delete":
    // Shift+Delete forgets the selected row, as a browser's own address-bar
    // suggestions do: a history word, or a favourite in every dictionary it
    // was starred in (its stars are on the articles, not here).
    if(e.shiftKey&&!sug&&recallSel>=0&&!rows[recallSel].matches(".rnd")){
      e.preventDefault();
      const li=rows[recallSel];
      const at=recallSel;
      // the row after it takes its place, so a run of deletions is a run of
      // key presses
      forgetRow(li);
      const n=recallRows().length;
      if(n)moveRecall(Math.min(at,n-1)+1);
    }
  }
});
function forgetHistory(w){
  hist=without(hist,w);
  wordsCall("POST","/api/words",{list:"history",word:w,on:false});
  closeRecall();openRecall();
}
/* A favourite row is the word: without a dictionary, the server takes out
   every favourite of it (putFavourite). A favourite was starred on purpose,
   perhaps in several dictionaries, and one hold too long takes it, so its row
   becomes "Removed … · Undo" in place for UNDO_MS - where the finger and
   the eye already are; the status line is under the open list. Another
   removal replaces the offer; the one before it stands. */
let favUndo=null; // {word, gone: its favourites as they were, at: its row, timer}
function forgetRow(li){
  const w=li.dataset.w,k=wordKey(w);
  if(!li.classList.contains("fav")){forgetHistory(w);return}
  if(favUndo)clearTimeout(favUndo.timer);
  favUndo={word:w,gone:favs.filter(f=>wordKey(f.word)===k),
    at:favRows().findIndex(r=>wordKey(r[0])===k),
    timer:setTimeout(()=>{favUndo=null;recall.querySelector("li.undo")?.remove()},UNDO_MS)};
  favs=favs.filter(f=>wordKey(f.word)!==k);
  favsChanged();
  wordsCall("POST","/api/words",{list:"favourites",word:w,on:false});
  closeRecall();openRecall();
}
/* Puts them back first, latest first among themselves, as the server
   places what it is given (putFavourite); one request at a time, so they
   arrive in that order. */
async function undoFav(){
  const u=favUndo;
  if(!u)return;
  clearTimeout(u.timer);favUndo=null;
  const keys=new Set(u.gone.map(f=>favKey(f.word,f.dict)));
  favs=[...u.gone,...favs.filter(f=>!keys.has(favKey(f.word,f.dict)))];
  favsChanged();
  if(!recall.hidden){closeRecall();openRecall()}
  for(const f of [...u.gone].reverse())
    await wordsCall("POST","/api/words",{list:"favourites",word:f.word,dict:f.dict||"",on:true});
}
/* Touch and hold a row to forget it: Shift+Delete for a hand with no
   keyboard. Touch and pen only - a mouse has the key. A finger that moves
   further than a tap's wobble is scrolling the list, and the browser's
   pointercancel says the same; either drops the hold. The click that ends a
   completed hold is swallowed, so it does not also look the word up. */
const HOLD_MS=550,HOLD_SLOP=10;
let holdTimer=0,holdAt=null,held=false;
const dropHold=()=>{clearTimeout(holdTimer);holdAt=null};
// pointerdown, not click: the box keeps the focus, so its blur cannot close
// the list before the pick lands
recall.addEventListener("pointerdown",e=>{
  e.preventDefault();
  held=false;
  dropHold();
  const li=!sug&&e.pointerType!=="mouse"&&e.target.closest("li[data-w]:not(.rnd)");
  if(!li)return;
  holdAt={x:e.clientX,y:e.clientY};
  holdTimer=setTimeout(()=>{
    holdAt=null;held=true;
    if(navigator.vibrate)navigator.vibrate(15);
    forgetRow(li);
  },HOLD_MS);
});
recall.addEventListener("pointermove",e=>{
  if(holdAt&&Math.hypot(e.clientX-holdAt.x,e.clientY-holdAt.y)>HOLD_SLOP)dropHold();
});
for(const t of ["pointerup","pointercancel","pointerleave"])recall.addEventListener(t,dropHold);
recall.addEventListener("contextmenu",e=>e.preventDefault());
recall.addEventListener("click",e=>{
  if(held){held=false;return}
  if(e.target.closest("li.undo")){undoFav();return}
  if(e.target.closest("li.hclr")){clearHistory();return}
  if(e.target.closest("li.hundo")){histUndo();return}
  const li=e.target.closest("li[data-w]");
  if(li)pickRecall(li.dataset.w);
});
document.addEventListener("keydown",e=>{
  if(e.altKey||e.shiftKey||!(MAC?e.metaKey:e.ctrlKey)||(e.key!=="d"&&e.key!=="D"))return;
  const a=document.activeElement;
  if(a!==$("q")&&editable(a))return;
  if($("styler").classList.contains("show"))return;
  const b=starInView();
  if(!b)return;
  e.preventDefault();toggleFav(b.dataset.w,b.dataset.d);
});
// another tab or device may have changed them while this one was away
document.addEventListener("visibilitychange",()=>{if(!document.hidden)loadWords()});
loadWords();

/* §random surface — the random word under the empty search box */
/* ── the random word (D202) ───────────────────────────────────────────
   One headword in the empty page under the search box, drawn by the server
   (/api/random). The word comes before its articles: a word the reader does
   not know is a question, and a tap answers it. The die draws another in
   place, and Back from a word's articles finds the same word there. It is
   shown only while the page is otherwise empty, so it never stands between
   the reader and an answer: the first search replaces it. */

/* The dictionaries a word is drawn from: what the picker names, and under
   "All dictionaries" what "Random word from" says - the pinned ones that are
   enabled (the enabled ones while none is pinned), the enabled ones, or every
   one. Never the wudict howto: its headwords are phrases. */
function randomPool(){
  const v=$("dict").value||"all";
  let ids;
  if(v!=="all")ids=v.startsWith("g:")?groupIds(v):[v];
  else if(randFrom==="all")ids=orderedIds();
  else{
    ids=enabledOrderedIds();
    if(randFrom==="pinned"&&ids.some(id=>pinned.has(id)))ids=ids.filter(id=>pinned.has(id));
  }
  const own=new Set(dicts.filter(d=>d.builtin).map(d=>d.id));
  return ids.filter(id=>!own.has(id));
}
/* A word from the pool: {word, dict}; null when there is none to draw (an
   empty pool, or the server's 204); undefined when the draw failed or a newer
   one cancelled it. */
async function drawRandom(){
  const pool=randomPool();
  if(!pool.length)return null;
  if(randAC)randAC.abort();
  const ac=randAC=new AbortController();
  try{
    const r=await fetch("/api/random?dict="+encodeURIComponent(pool.join(",")),{signal:ac.signal});
    if(r.status===204)return null;
    if(!r.ok)return undefined;
    const j=await r.json();
    return j&&j.word&&j.dict?{word:j.word,dict:j.dict}:undefined;
  }catch(_){return undefined}
  finally{if(randAC===ac)randAC=null}
}
/* The page is empty: the list is in, the box is empty, and #out holds
   nothing but the line itself. */
function randIdle(){
  if(!randOn||!dictsSettled||$("q").disabled||$("q").value.trim())return false;
  for(const c of $("out").children)if(c.id!=="rand")return false;
  return true;
}
/* Shows the random word in the empty page: the one on show, or a new one when
   `fresh` or when there is none yet. A page that is not empty is left alone;
   a pool with no word to give removes the line. While a draw is on its way
   the old word stays, so the line never blinks. */
async function showRandom(fresh){
  if(!randOn){randSeq++;$("rand")?.remove();return}
  if(randPending||!randIdle())return;
  // A page loaded again on this entry (Back from Browse, where the browser
  // keeps no live page) finds the word it showed in the entry's state.
  if(!randWord&&!fresh){
    const s=history.state?.rand;
    if(s&&typeof s.word==="string"&&typeof s.dict==="string"&&randomPool().includes(s.dict))randWord={word:s.word,dict:s.dict};
  }
  if(randWord&&!fresh){paintRandom();return}
  const seq=++randSeq;
  $("rand")?.setAttribute("aria-busy","true");
  const w=await drawRandom();
  if(seq!==randSeq)return; // a newer draw owns the line
  $("rand")?.removeAttribute("aria-busy");
  if(w!==undefined)randWord=w;
  paintRandom();
}
function paintRandom(){
  let el=$("rand");
  if(!randWord){el?.remove();return}
  if(!randIdle())return;
  // switched back on while "Random word off" is on show: a line of words again
  if(el?.classList.contains("off")){el.remove();el=null}
  // kept on the empty start's own entry, for a page loaded again there
  if(!location.search)histWrite(false,{rand:randWord});
  if(el)el.removeAttribute("aria-busy"); // whichever draw painted, it is done
  else{
    el=document.createElement("div");
    el.id="rand";
    el.setAttribute("role","group");
    el.setAttribute("aria-label","Random word");
    el.setAttribute("aria-live","polite");
    el.innerHTML=`<button type="button" class="rdie" aria-label="Another word" aria-keyshortcuts="Space" title="Show another random word (Space)">${DIE_SVG}</button>`+
      '<a class="rword"></a><span class="rsep" aria-hidden="true">·</span><a class="rdict"></a>'+
      `<button type="button" class="rclose" aria-label="Never show again" title="Never show again">${CROSS_SVG}</button>`;
    el.querySelector(".rdie").addEventListener("click",()=>showRandom(true));
    el.querySelector(".rclose").addEventListener("click",randomOff);
    el.querySelector(".rword").addEventListener("click",e=>{
      if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return; // a new tab keeps the link
      e.preventDefault();openRandom(randWord,"push");
    });
    $("out").prepend(el);
  }
  const {word,dict}=randWord,d=dicts.find(x=>x.id===dict),name=d?dictLabel(d):"";
  const a=el.querySelector(".rword"),b=el.querySelector(".rdict");
  a.textContent=word;
  // Rooted at "/": the document's link handler reads any other relative href
  // as a dictionary's bare-word reference and would look the address up.
  a.href="/?"+new URLSearchParams({q:word,dict,mode:"exact"});
  a.title="Look up "+word;
  b.textContent=name;
  b.href="/browse?"+new URLSearchParams({dict,at:word});
  b.title=`Browse ${name} from ${word}`;
  b.hidden=el.querySelector(".rsep").hidden=!name;
}
/* Opens a random word as the line names it: that headword, exactly, in that
   dictionary and no other. A search of the picker's dictionaries would break
   the line's promise - a pinned dictionary that also lists the word opens
   first. Exact, as a word picked in Browse opens, so the mode stays exact for
   the next search too. History takes the word once it has been read (dwell). */
function openRandom(w,record){
  if(!w)return;
  setMode("exact");syncChips();
  searchFor(w.word,{scope:w.dict,record,dwell:true,why:"random"});
}
/* Draws a word and opens it at once: the list's "Random word" row and the
   Android shortcut ask for a word to read, not for the line. The shortcut's
   address is replaced by the word's (record), so Back leaves the app rather
   than drawing again. A reader who starts typing meanwhile keeps the box. */
async function randomNow(record){
  randPending=true;
  const seq=++randSeq;
  const w=await drawRandom();
  randPending=false;
  if(seq!==randSeq||$("q").value.trim()){
    // the shortcut's address must not draw again on a reload
    if(record==="replace"&&new URLSearchParams(location.search).has("random"))histWrite(false,null,location.pathname);
    return;
  }
  if(w){randWord=w;openRandom(w,record||"push");return}
  if(record==="replace")histWrite(false,null,location.pathname);
  if(w===null)setStatus("⚠ Could not show a random word: no word found in these dictionaries");
  showRandom(false);
}
/* The line's cross is the "Show random word" switch, pressed where the word
   is (D202 Am. 2): off for good, as the switch is - the first typed character
   already takes the line away for now. The line becomes "Random word off ·
   Undo" in place, with the way to the switch under it, and stays as long as
   the page is empty: no timer, the page has nothing else to show. The word
   stays in randWord, so Undo brings back the same word. */
function randomOff(){
  const had=$("rand")?.contains(document.activeElement);
  applyRand(false,randFrom,true); // takes the line away
  const el=document.createElement("div");
  el.id="rand";el.className="off";
  el.setAttribute("role","group");
  el.setAttribute("aria-label","Random word off");
  el.innerHTML='<span>Random word off</span><span class="rsep" aria-hidden="true">·</span>'+
    '<button type="button" class="rundo">Undo</button>'+
    '<span class="rtip">To show it again: <kbd>☰</kbd> → <kbd>Settings</kbd> → <kbd>Show random word</kbd></span>';
  el.querySelector(".rundo").addEventListener("click",randomUndo);
  $("out").prepend(el);
  if(had)el.querySelector(".rundo").focus();
}
function randomUndo(){
  const had=$("rand")?.contains(document.activeElement);
  applyRand(true,randFrom,true); // paints randWord over "Random word off"
  if(had)$("rand")?.querySelector(".rdie")?.focus();
}
/* Space is the die while the line is on show. Space is the page's scroll key
   (the printable-key rule keeps it for that), and an empty page has nothing to
   scroll. A field, a <select> and a control keep it as their own: a focused
   die or cross already clicks itself on Space, and must not draw twice. An
   auto-repeating key draws once: each draw cancels the one before it. */
document.addEventListener("keydown",e=>{
  if(e.key!==" "||e.repeat||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.isComposing)return;
  const el=$("rand");
  if(!el||el.classList.contains("off")||!randIdle()||!typeTarget()||!$("azAsk").hidden)return;
  const a=document.activeElement;
  if(a&&a!==document.body&&a.closest("button,summary,[role=button],[role=checkbox],[role=switch],[role=radio],[role=tab],[role=menuitem],[role=option]"))return;
  e.preventDefault();showRandom(true);
});
/* Where the word is drawn from follows the picker. A word on show that the new
   choice still holds stays; any other is replaced. */
function randChanged(){
  if(!randOn){showRandom(false);return}
  if(randWord&&!randomPool().includes(randWord.dict))randWord=null;
  showRandom(false);
}
$("dict").addEventListener("change",randChanged);
/* The word belongs to the empty page: the first character takes it away -
   also where typing does not search (under "Show headwords", or one
   character) - and emptying the box brings the same word back. */
$("q").addEventListener("input",()=>{if($("q").value.trim())$("rand")?.remove();else showRandom(false)});

/* §styler leaf — the Custom styles editor */
/* ── the custom-styles editor ────────────────────────────────────────
   Two boxes over one textarea. The split is not bureaucracy: `body{}`,
   `p{}`, `a{}` and `table{}` are exactly the selectors someone writes with
   an article in mind, and every one of them also hits the app. Two boxes
   make that leak structurally impossible, and the rule fits on one line —
   App is the page, Article is what dictionaries render.

   Presets INSERT TEXT rather than being switches. A switch would be a second
   place the answer lives, needing reconciliation with whatever was typed by
   hand; inserted text is just text, and it teaches the vocabulary at the one
   moment the user is looking for it.

   Preview is live and debounced; saving is explicit. A half-typed rule is
   not a state anyone wants written to disk — which is the opposite of the
   font stepper, where every value along the way is a value. */
/* Presets are text, not switches: picking one inserts CSS you can then edit,
   so there is no hidden state to reconcile with what was typed by hand. Each
   preset also knows which box it belongs in, which is why ONE menu serves
   both tabs — deciding App vs Article is our job, not the reader's, and a
   menu that changed under the tab hid half the examples from whoever needed
   them. The placement rule, stated once:
     · a --token goes in App. Custom properties are the only thing that
       crosses into a shadow root, so one declaration recolours the page and
       every article together.
     · a selector naming the app's own furniture (.col, details.dict) goes in
       App and nowhere else.
     · a selector naming dictionary markup (body, p, table) goes in Article,
       where it structurally cannot reach the chrome.
     · a look that needs both — a colour a dictionary paints over, a width a
       dictionary caps — is ONE preset with two halves, not two entries the
       reader has to know belong together. */

/* Shared, byte-for-byte, by every colour preset: inserting a second one that
   needs it is then a no-op rather than a duplicate. */
const ART_THROUGH=
`/* Let the app's colours through: some dictionaries paint their own white
   background over them. Two levels deep only, so a coloured box inside an
   entry keeps its colour — widen to ":host *" if one still shows white. */
:host, :root > body,
:host > *, :root > body > * { background:none !important }`;

const BOXNAME={app:"App",article:"Article"};

const STYLER_PRESETS=[
  {n:"Sepia",g:"Colour",article:ART_THROUGH,app:
`/* Light mode only. The last two tokens are the article surface, so the page
   and the definitions turn together — that is the whole reason this is an
   App preset and not an Article one. */
html:not([data-dark]){
  --bg:#f4ecd8; --bg-card:#faf3e3; --bg-bar:rgba(244,236,216,.92);
  --fg:#3b3229; --fg-soft:#6b5f4e; --line:#e0d5bd; --line-soft:#ebe2cf;
  --wd-article-bg:#faf3e3; --wd-article-fg:#3b3229;
}`},
  {n:"High contrast",g:"Colour",article:ART_THROUGH,app:
`/* Contrast without the blinding white: near-black on a warm off-white, with
   the hairlines darkened so the structure stays visible at any font size.
   Push --fg to #000 and --bg to #fff if you want the maximum. */
html:not([data-dark]){
  --bg:#f1f0ed; --bg-card:#fbfaf8; --bg-bar:rgba(241,240,237,.94);
  --fg:#0f0f0f; --fg-soft:#3a3a3a; --fg-faint:#5c5c5c;
  --line:#b9b5ad; --line-soft:#d6d2ca; --link:#1c4f7c;
  --wd-article-bg:#fbfaf8; --wd-article-fg:#0f0f0f;
}`},
  {n:"True black",g:"Colour",app:
`/* Black chrome for OLED, white text in articles. The article pair looks
   backwards and is not: dark articles are rendered LIGHT and then inverted,
   so what you set here is the value BEFORE the flip — #fff becomes the near
   black behind the text, #000 becomes the text. (A hair off pure black: the
   flip carries a contrast pass with it.) */
html[data-dark]{
  --bg:#000; --bg-card:#0a0a0a; --bg-bar:rgba(0,0,0,.94);
  --fg:#ededed; --fg-soft:#a8a8a8; --fg-faint:#7a7a7a;
  --line:#242424; --line-soft:#161616;
  --wd-article-bg:#fff; --wd-article-fg:#000;
}`},
  {n:"Warm dark",g:"Colour",app:
`/* Dark mode only, warmer than the default grey. Hue survives the article
   flip described above, so a warm off-white lands as a warm near-black. */
html[data-dark]{
  --bg:#1c1a17; --bg-card:#252220; --bg-bar:rgba(28,26,23,.92);
  --wd-article-bg:#faf6ef; --wd-article-fg:#1a1a1a;
}`},
  {n:"Wider column",g:"Layout",app:
`/* The reading column, permanently. The ⇔ button in the top bar does the same
   for one session; this is how the app opens. */
.col{max-width:1100px}
body.wide .col{max-width:min(1600px,98vw)}`,article:
`/* A dictionary that caps its own width would keep the text narrow inside the
   wider column, which is why this half exists. */
:host, :root > body { max-width:none !important; width:auto !important }`},
  {n:"Compact",g:"Layout",app:
`/* The app's own frame around an article, on a phone: the column gutter, the
   list's gutter, the card's padding and the dictionary header's indent.
   The column gutter goes entirely — the card edge IS the screen edge — and
   what is left is the smallest inset that still reads as a margin rather than
   as clipping: 4px between the card border and a headword, 3px more inside
   the article's own panel. Set both to 0 to put the text against the border. */
@media (max-width: 700px){
  .col{padding-left:0;padding-right:0}
  dl{padding-inline:4px}
  .article{padding-inline:3px}
  details.dict>summary{padding-left:.3rem;padding-right:.3rem}
}`,article:
`/* Two jobs, in this order: give back the side space a dictionary reserved for
   a desktop window, then make what is left FIT — a compact article that still
   drags sideways is not compact.
   Only the article's ROOT needs a prefix - :host for a plain article,
   :root > body for one that came with scripts. Everything below it can be
   named plainly: this box only ever reaches article markup, so a bare "div"
   here cannot touch the app.
   Two lines to know: drop div from the second rule if a coloured box in an
   entry ends up cramped, and 1.1em on lists is what keeps the bullet inside
   the article instead of clipped off its edge - use 0 together with
   list-style-position:inside to go flush. Raise 700px to apply all of it on
   wider screens too. */
@media (max-width: 700px){
  :host, :root > body { margin-inline:0 !important; padding-inline:0 !important }
  div, section, article, main, header, footer, aside, nav,
  p, h1, h2, h3, h4, h5, h6, figure, blockquote, pre, dl, dt, table
    { margin-inline:0 !important; padding-inline:0 !important }
  ul, ol, dd, menu
    { margin-inline:0 !important; padding-inline-start:1.1em !important }
  td, th { padding-inline:.25em !important }

  /* The fit half. A stylesheet written for a desktop page states widths the
     phone does not have - and states them in em as often as in px, which is
     why the sideways drag GROWS as you raise the font size: 40em of column is
     40em wide whatever the screen is. So: nothing may declare its own width,
     nothing may exceed the space it is in, and text breaks rather than pushes.
     box-sizing is what makes the two agree, since a padded 100% box is wider
     than 100% under the content-box default a dictionary may have set. */
  :host, :root > body { width:auto !important; max-width:100% !important;
    overflow-x:hidden }
  :host *, :root > body *
    { max-width:100% !important; min-width:0 !important;
      box-sizing:border-box !important; overflow-wrap:break-word }
  div, section, article, main, header, footer, aside, nav,
  p, h1, h2, h3, h4, h5, h6, figure, blockquote, dl, dt, dd, ul, ol
    { width:auto !important; float:none !important }
  /* The two things that must keep their own width, and so scroll inside
     themselves instead: a table of forms, and a block of code. The table's
     own box stays 100% - it is the window; the cells are let back out of the
     clamp above, or a ten-column table would be ten slivers rather than a
     table you can push sideways. */
  table { display:block !important; overflow-x:auto !important;
    border-collapse:collapse }
  table * { max-width:none !important }
  pre { overflow-x:auto !important; white-space:pre-wrap }
  img, video, svg { height:auto !important }
}`},
  {n:"Quieter results",g:"Layout",app:
`/* Less furniture around the definitions. Delete a line to keep that one. */
details.dict{border:0;background:none}
details.dict>summary .count{display:none}
details.prov{display:none}`},
  {n:"Roomier lines",g:"Text",article:
`/* Definitions set closer to prose than to a table. The second rule is the
   air between paragraphs, which most dictionaries set to zero. */
:host, :root > body { line-height:1.75 !important }
:host p, :root > body p { margin-block:.6em }`},
  {n:"Serif font",g:"Text",app:
`/* The app's own font. Name families you actually have; the last entry is the
   fallback the system is guaranteed to resolve. */
:root{--font:Georgia,"Iowan Old Style","Times New Roman",serif}`,article:
`/* A dictionary's own font-family wins inside its own markup, so reaching it
   takes a separate rule and !important. Caveat worth knowing: this also
   overrides a phonetic face a dictionary ships for its IPA — if the
   pronunciations turn to boxes, add that element's class to the second rule
   alongside code and kbd. */
:host, :root > body, :host *, :root > body * {
  font-family:Georgia,"Iowan Old Style","Times New Roman",serif !important }
:host :is(code,kbd,pre,samp), :root > body :is(code,kbd,pre,samp) {
  font-family:ui-monospace,Menlo,Consolas,monospace !important }`},
  {n:"Bolder text",g:"Text",app:
`/* For screens where the type looks washed out. Synthetic weight rather than
   a heavier face, so it works with whatever font is in use and keeps bold
   distinguishable from regular. WebKit and Blink only. */
body{-webkit-text-stroke:.2px currentColor}`,article:
`:host, :root > body { -webkit-text-stroke:.2px currentColor }`},
  {n:"Justified text",g:"Text",article:
`/* Justification without hyphenation opens rivers of white space in a narrow
   column. Hyphenation follows the lang the dictionary declares; where it
   declares none, the browser will not hyphenate. */
:host, :root > body {
  text-align:justify; -webkit-hyphens:auto; hyphens:auto }`},
  {n:"Wide tables",g:"Text",article:
`/* Conjugation and declension tables are the usual cause of sideways scroll.
   This lets a table scroll inside itself instead of widening the article. */
:host table, :root > body table {
  display:block; max-width:100%; overflow-x:auto; border-collapse:collapse }
:host :is(td,th), :root > body :is(td,th) { padding:.2em .4em }`},
  {n:"Dictionary roles",g:"Roles",article:
`/* Lingvo DSL and XDXF articles are built by wudict itself, so every part of
   one is labelled with what it IS. Restyle a label here and every dictionary
   of that kind follows. Delete the lines you do not want.
   The parts with no rule of their own are listed at the bottom. */
.wu-p   { color:#2e7d32; font-style:italic }   /* label, part of speech */
.wu-ex  { color:#4682b4 }                      /* example */
.wu-ipa { font-family:"Charis SIL","Doulos SIL",serif }  /* transcription */
.wu-sec { color:gray }                         /* secondary: what brief view hides */
.wu-sec .wu-ex { color:inherit }               /* an example in it takes its grey */
.wu-com { opacity:.8 }                         /* editorial comment */
.wu-gr  { font-style:italic; opacity:.75 }     /* grammar note */
.wu-acc { text-decoration:underline }          /* stress mark */
.wu-k   { font-weight:600 }                    /* headword */

/* The dictionary author's own colour and indent. These override nothing:
   write a plain rule and yours wins, no !important needed. */
.wu-c { color:var(--wd-c,green) }
.wu-m { padding-left:calc(var(--wd-m,0)*1em) }

/* No look of their own — give them one if you want it:
   .wu-def  definition body
   .wu-trn  translation      .wu-trn-not  everything that is not translation
   .wu-trs  transcription    .wu-trs-not  everything that is not transcription
   .wu-lang a foreign-language passage; [lang="ru"] and [data-lang="Russian"]
            select one particular language */`},
  {n:"Quiet examples",g:"Roles",article:
`/* Examples in the text colour instead of blue, one size down. */
.wu-ex { color:inherit; opacity:.8; font-size:.94em }`},
  {n:"Tighter indents",g:"Roles",article:
`/* DSL articles indent by level. Halve it, or set the multiplier to 0 to
   flatten the article completely. */
.wu-m { padding-left:calc(var(--wd-m,0)*.5em) }`},
];
let stylerTab="app",
    stylerText={app:"",article:""},
    // What is actually on disk. Closing without saving must put the page back
    // to this: a preview that outlives the editor is a change nobody made.
    stylerSaved={app:"",article:""},
    stylerDir="",
    stylerLoaded=false,
    stylerTimer=null,
    // "css" (either stylesheet) or "files". A third TAB, but not a third
    // box: stylerTab stays the stylesheet the editor is on, so coming back
    // from Files lands where you left, and stylerCommit never has to know
    // that a pane without a textarea exists.
    stylerView="css",
    // null until the folder has been read once, which is what lets the dot
    // on the Files tab mean "there are files" rather than "not looked yet".
    stylerFileRows=null,
    stylerFileLimits=null,
    // Which stylesheet the textarea is currently SHOWING, "" until it has
    // shown one. stylerCommit folds the box back into the pair, and before
    // the first render the box mirrors nothing, and committing an empty
    // textarea as the app sheet would erase a freshly loaded app.css the moment
    // the editor opens.
    stylerBox="";

/* The app half of the preview, and it has to OWN the app layer, not merely
   sit on top of it. Winning on order is enough to ADD a rule and nowhere near
   enough to REMOVE one: the server-injected <link> is already parsed, so
   deleting a line from the box — or clearing it outright — would leave the
   old rules in force until a reload, which reads as "Save did nothing".
   Disabling the <link> once and letting this element be the whole app layer
   makes the preview exact in both directions. A reload picks the saved file
   up from the <link> again. */
function stylerAppLive(css){
  const link=document.querySelector('link[href^="/style/app.css"]');
  if(link)link.disabled=true;
  let el=$("wdUserAppLive");
  if(!el){
    el=document.createElement("style");el.id="wdUserAppLive";
    document.head.appendChild(el);
  }
  el.textContent=css;
}
/* Edits go through the document's own editing command, not through .value:
   assigning to .value wipes the textarea's undo stack, and the undo stack is
   how someone takes back a preset they did not want or a Clear they pressed
   by mistake. Ctrl/⌘-Z is the undo here; there is no second one to learn.
   The fallback is the direct assignment, which is worse only in that it
   forgets — it is never wrong. */
function stylerEdit(text){
  const ta=$("stylerCSS");
  ta.focus();
  let ok=false;
  try{ok=document.execCommand("insertText",false,text)}catch(e){ok=false}
  if(!ok){
    const a=ta.selectionStart,b=ta.selectionEnd;
    ta.value=ta.value.slice(0,a)+text+ta.value.slice(b);
    ta.selectionStart=ta.selectionEnd=a+text.length;
  }
  stylerCommit();stylerSync();stylerPreview();
}
/* Everything the toolbar says about the text, in one place, so the dot and
   the Clear button can never disagree with the box. */
function stylerSync(){
  stylerMark($("tabApp"),stylerText.app.trim(),stylerDirty("app"));
  stylerMark($("tabArticle"),stylerText.article.trim(),stylerDirty("article"));
  // Files is never dirty: an upload and a delete are already on disk when the
  // row appears or goes, so there is nothing there for Save to do.
  stylerMark($("tabFiles"),stylerFileRows&&stylerFileRows.length,false);
  $("stylerClear").hidden=stylerView==="files"||!$("stylerCSS").value;
}
/* Unsaved is the text differing from what was read back from disk, computed
   rather than latched: typing a line and deleting it again leaves nothing to
   save, and a flag set on the first keystroke would go on claiming otherwise
   until the sheet was closed. Save clears it by construction, because saving
   is what makes the two equal. */
function stylerDirty(tab){return stylerText[tab]!==stylerSaved[tab]}
function stylerMark(tab,has,dirty){
  tab.dataset.has=has?"1":"";
  tab.dataset.dirty=dirty?"1":"";
  if(dirty)tab.title="Unsaved changes — press Save";
  else tab.removeAttribute("title");
}
/* Which pane the sheet is showing, and which buttons that pane can act on.
   Examples, Clear and Save all address the textarea; on the Files tab they
   would be three controls pointing at something not on screen, so they are
   not on screen either. Add takes Save's place, because it is the button
   that writes there. */
function stylerSetView(v){
  stylerView=v;
  const files=v==="files";
  $("stylerCSS").hidden=files;
  $("stylerFiles").hidden=!files;
  $("stylerPreset").hidden=files;
  $("stylerSave").hidden=files;
  $("stylerAdd").hidden=!files;
  $("tabFiles").setAttribute("aria-selected",String(files));
  if(files){
    $("tabApp").setAttribute("aria-selected","false");
    $("tabArticle").setAttribute("aria-selected","false");
  }
  stylerSync();
}
/* Why a stylesheet that exists is not applied (handleStyle's problems): it
   arrives as an empty box, and the box must not read as an empty file. Kept
   until a save clears it, so the default note shows it whenever it redraws. */
let stylerWhy="";
function stylerNote(msg){
  const n=$("stylerNote");
  n.textContent="";
  if(msg){n.textContent=msg;return}
  if(stylerWhy){n.textContent="⚠ "+stylerWhy;return}
  if(STYLE_OFF){
    n.textContent="Preview is off (?style=off). You can still edit and save; reload without it to see the result.";
    return;
  }
  if(!stylerDir){
    n.textContent="No configuration folder, so there is nowhere to save. Start wudict with a config file.";
    return;
  }
  n.appendChild(document.createTextNode("Saved in "));
  const p=document.createElement("span");
  p.className="p";p.textContent=stylerDir;p.title="Click to copy";
  p.onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText(stylerDir)
    .then(()=>stylerNote("Path copied"),()=>{}).then(()=>setTimeout(stylerNote,1400))};
  n.appendChild(p);
  n.appendChild(document.createTextNode(
    " · Clear then Save deletes a file · /?style=off loads the app with neither applied"));
}
/* The textarea is the single source of truth for the tab on screen; this is
   the one point where it is folded back into the pair we hold. */
function stylerCommit(){
  if(!stylerBox)return;
  const v=$("stylerCSS").value;
  if(v===stylerText[stylerBox])return;
  stylerText[stylerBox]=v;
}
function stylerPreview(){
  if(STYLE_OFF)return;
  if(stylerTab==="app")stylerAppLive(stylerText.app);
  else applyArticleCSS(stylerText.article);
}
function stylerPreviewAll(src){
  if(STYLE_OFF)return;
  stylerAppLive(src.app);
  applyArticleCSS(src.article);
}
function stylerShowTab(tab){
  stylerCommit();
  stylerTab=tab;
  $("tabApp").setAttribute("aria-selected",String(tab==="app"));
  $("tabArticle").setAttribute("aria-selected",String(tab==="article"));
  $("stylerCSS").value=stylerText[tab];
  stylerBox=tab;
  stylerSync();
  $("stylerCSS").placeholder=tab==="app"
    ? "CSS for the app itself — its colours and its own layout.\nTokens set on :root reach articles too."
    : "CSS for what dictionaries render, in every article.\nUse :host, :root > body to reach the article's own root.";
  stylerSetView("css");
}

/* ── the files tab ───────────────────────────────────────────────────
   What the two stylesheets can point at: file:// is refused by every browser
   as a subresource of an http page, and the other writable-by-URL surface is
   addressed by a dictionary id the UI deliberately never shows (D102).
   Uploading and referencing are one tab apart on purpose - a file is
   put here in order to be named in CSS, and Insert writes that name where
   the caret is rather than leaving the reader to transcribe a path. */
async function stylerFilesShow(){
  stylerCommit();
  stylerSetView("files");
  if(stylerFileRows===null){stylerFilesRender("Loading…");await stylerFilesLoad()}
  else stylerFilesRender();
}
function stylerFilesTake(j){
  stylerFileRows=j.files||[];
  stylerFileLimits=j.limits||null;
  stylerFilesRender();
}
async function stylerFilesLoad(){
  try{
    const r=await fetch("/api/files");
    if(!r.ok)throw new Error("HTTP "+r.status);
    stylerFilesTake(await r.json());
    return true;
  }catch(e){
    console.warn("could not list files:",e);
    stylerFilesRender("Could not read the files folder.");
    return false;
  }
}
/* Built element by element rather than as markup: a file name is the user's
   text and goes in as text, and each row's buttons close over the row they
   belong to instead of over an index that a reload could shift. */
function stylerFilesRender(msg){
  const box=$("stylerFiles");
  box.textContent="";
  const say=t=>{const d=document.createElement("div");d.className="empty";d.textContent=t;box.appendChild(d)};
  if(msg){say(msg);stylerSync();return}
  if(!stylerFileRows||!stylerFileRows.length){
    say(stylerDir
      ? "No files yet. Add an image, a font, a stylesheet — anything the CSS should be able to reach — then insert a reference to it."
      : "No configuration folder, so there is nowhere to keep files.");
    stylerSync();return;
  }
  for(const f of stylerFileRows){
    const row=document.createElement("div");row.className="f";
    if(/^image\//.test(f.type||"")){
      const img=document.createElement("img");
      img.className="th";img.src=f.url;img.alt="";img.loading="lazy";
      row.appendChild(img);
    }else{
      // The extension, because for everything that is not an image it is the
      // only thing about the file worth a glance.
      const d=document.createElement("div");d.className="th";
      const dot=f.name.lastIndexOf(".");
      d.textContent=dot>0?f.name.slice(dot+1,dot+5).toUpperCase():"FILE";
      row.appendChild(d);
    }
    const n=document.createElement("div");n.className="fname";
    n.title="Click to copy "+f.url;
    const b=document.createElement("b");b.textContent=f.name;
    const sub=document.createElement("s");sub.textContent=f.url+" · "+mb(f.size);
    n.appendChild(b);n.appendChild(sub);
    n.onclick=()=>stylerCopy(f.url);
    row.appendChild(n);
    const ins=document.createElement("button");
    ins.type="button";ins.className="btn";ins.textContent="Insert";
    ins.title=stylerFileTitle(f);
    ins.onclick=()=>stylerFileInsert(f);
    row.appendChild(ins);
    const del=document.createElement("button");
    del.type="button";del.className="btn";del.textContent="Delete";
    del.onclick=()=>stylerFileDelete(f);
    row.appendChild(del);
    box.appendChild(row);
  }
  stylerSync();
}
/* The button says what it is about to do, because for a font it is not
   "write this where the caret is" - it writes two rules into two boxes. */
function stylerFileTitle(f){
  const ext=stylerFileExt(f);
  if(ext==="css")return "Import "+f.name+" at the top of "+BOXNAME[stylerTab];
  if(FONT_FORMAT[ext])return "Write the rules that use "+f.name+" as the font, "
    +"in both stylesheets";
  if(/^image\//.test(f.type||""))return "Write the rule that puts "+f.name
    +" behind every article";
  return 'Write url("'+f.url+'") where the caret is';
}
function stylerCopy(text){
  if(!navigator.clipboard)return;
  navigator.clipboard.writeText(text).then(
    ()=>{stylerNote("Copied "+text);setTimeout(stylerNote,1400)},()=>{});
}
/* What Insert actually writes. A url() on its own is a reference to nothing:
   it parses, it lands where the caret is, and it does not do anything until
   somebody who knows the property writes the rest of the rule around it. For
   the three kinds of file that have ONE obvious rule, that rule is written
   instead, ready to edit; everything else still gets the bare url(), which is
   the honest answer when the file could be for anything.

   WHERE each half goes is not a taste question, it is the plumbing: article
   CSS is a constructed stylesheet for shadow-root articles, and those DROP
   @font-face and @import outright (see applyArticleCSS). A face therefore has
   to be declared in the App box, where the document scope reaches inside the
   shadow roots - and again in the Article box, because iframe articles are
   separate documents that the app sheet never reaches. Both, or the font
   applies to some articles and not others. */
const FONT_FORMAT={ttf:"truetype",otf:"opentype",woff:"woff",woff2:"woff2",
  ttc:"collection",otc:"collection"};
const cssStr=s=>'"'+String(s).replace(/[\\"]/g,c=>"\\"+c)+'"';
function stylerFileExt(f){
  const d=f.name.lastIndexOf(".");
  return d>0?f.name.slice(d+1).toLowerCase():"";
}
/* A preset in the shape stylerApplyPreset already routes, or null to fall
   back to the bare reference. */
function stylerFileRule(f){
  const ext=stylerFileExt(f), url='url("'+f.url+'")', fmt=FONT_FORMAT[ext];
  if(fmt){
    const dot=f.name.lastIndexOf("."),
          fam=cssStr(dot>0?f.name.slice(0,dot):f.name),
          face="@font-face{font-family:"+fam+";src:"+url+" format("+cssStr(fmt)+");"
               +"font-display:swap}";
    return {n:f.name,app:
`/* The face itself. It has to be declared here whatever else you change:
   most articles are rendered into a shadow root, which ignores an @font-face
   of its own but does see one declared by the page. */
${face}
/* The app's own font — the top bar, the headwords, the panels. Delete this
   rule to leave the app alone and restyle only what dictionaries render. */
:root{--font:${fam},system-ui,sans-serif}`,article:
`/* The same face again, for articles that come with scripts and are given a
   document of their own: those never see the page's @font-face. */
${face}
/* A dictionary's own font-family wins inside its own markup, so reaching
   every element takes !important. Caveat: this also overrides a phonetic face
   a dictionary ships for its IPA — if the pronunciations turn to boxes, give
   that element's class a rule of its own setting font-family back. */
:host, :root > body, :host *, :root > body * {
  font-family:${fam} !important }`};
  }
  if(/^image\//.test(f.type||"")){
    return {n:f.name,article:
`/* ${f.name}, behind every article. cover fills the panel and crops what does
   not fit; contain fits the whole image instead, and a pair like "200px auto"
   sizes it yourself. Two things worth knowing: in dark mode articles are
   rendered light and then inverted, so a photograph is inverted with them,
   and a busy image under running text is the usual reason a definition stops
   being readable — a faded one is almost always the better picture. */
:host, :root > body {
  background-image:${url};
  background-repeat:no-repeat;
  background-position:center center;
  background-size:cover;
}`};
  }
  return null;
}
function stylerFileInsert(f){
  const ext=stylerFileExt(f);
  // A stylesheet is the one case that cannot be appended: @import is only
  // honoured before any rule, so it goes to the top of the box on screen -
  // and only there, since the Article box drops it for shadow-root articles
  // and there is no second place to put it that would not.
  if(ext==="css"){
    const imp="@import "+'url("'+f.url+'")'+";";
    stylerShowTab(stylerTab);
    if(stylerText[stylerTab].includes(imp)){
      stylerNote(f.name+" — already in "+BOXNAME[stylerTab]);
    }else{
      const ta=$("stylerCSS");
      ta.focus();
      ta.selectionStart=ta.selectionEnd=0;
      stylerEdit(imp+"\n");
      stylerNote(f.name+" — imported into "+BOXNAME[stylerTab]);
    }
    setTimeout(stylerNote,2600);
    return;
  }
  const rule=stylerFileRule(f);
  if(rule){stylerApplyPreset(rule);return}
  stylerShowTab(stylerTab);
  stylerEdit('url("'+f.url+'")');
  stylerNote("Inserted into "+BOXNAME[stylerTab]);
  setTimeout(stylerNote,1800);
}
/* The confirmation names the box that will break, because the reader cannot
   see their CSS from here and "is anything using this?" is the only question
   that makes deleting a file a decision rather than a guess. */
async function stylerFileDelete(f){
  const used=["app","article"].filter(b=>stylerText[b].includes(f.name)).map(b=>BOXNAME[b]);
  if(!confirm("Delete "+f.name+"?"+(used.length
    ? "\n\nYour "+used.join(" and ")+" CSS refers to it and will stop finding it."
    : "")))return;
  stylerNote("Deleting…");
  try{
    const r=await fetch("/api/files?name="+encodeURIComponent(f.name),{method:"DELETE"});
    if(!r.ok)throw new Error(await apiError(r));
    stylerFilesTake(await r.json());
    stylerNote("Deleted "+f.name);setTimeout(stylerNote,1600);
  }catch(e){
    stylerNote("Could not delete "+f.name+": "+e.message);
  }
}
/* The server's name grammar, applied here as well - not instead. A picked
   file is named by the operating system and may hold spaces, accents or a
   directory the browser keeps; the reader should see the name it will have
   and the URL that follows from it, rather than a 400 explaining one. */
function stylerFileName(raw){
  let n=String(raw||"").replace(/^.*[\\/]/,"").replace(/[^A-Za-z0-9._-]+/g,"-");
  if(!n)n="file";
  // Prefixed rather than trimmed: a name whose whole stem is non-ASCII
  // collapses to a leading "-", and trimming that would throw the extension
  // away with it, leaving "png".
  if(!/^[A-Za-z0-9]/.test(n))n="f"+n;
  if(n.length>64){
    const dot=n.lastIndexOf(".");
    let ext=dot>0?n.slice(dot):"";
    if(ext.length>16)ext="";
    n=n.slice(0,64-ext.length)+ext;
  }
  return n;
}
/* One at a time and stopping at the first refusal: these are uploads to the
   reader's own disk, and a loop that carried on past a full folder would
   report a count nobody can map back onto what is now there. */
async function stylerUpload(list){
  if(!list.length)return;
  const cap=(stylerFileLimits&&stylerFileLimits.file)||(8<<20);
  let done=0;
  for(const file of list){
    const name=stylerFileName(file.name);
    if(file.size>cap){
      stylerNote(name+" is "+mb(file.size)+" — one file may be "+mb(cap)+" at most");
      return;
    }
    let q="";
    if((stylerFileRows||[]).some(x=>x.name===name)){
      if(!confirm(name+" is already there. Replace it?"))continue;
      q="&replace=1";
    }
    stylerNote("Uploading "+name+"…");
    try{
      const r=await fetch("/api/files?name="+encodeURIComponent(name)+q,
        {method:"POST",headers:{"Content-Type":file.type||"application/octet-stream"},body:file});
      if(!r.ok){
        throw new Error(await apiError(r));
      }
      stylerFilesTake(await r.json());
      done++;
    }catch(e){
      stylerNote("Could not upload "+name+": "+e.message);
      return;
    }
  }
  if(done){stylerNote(done===1?"Added":"Added "+done+" files");setTimeout(stylerNote,1600)}
}
/* One menu for both tabs, built once. Grouped, because a reader arrives
   wanting a RESULT — sepia, a wider column — and not knowing which of our two
   files it is spelled in; that is the placement rule's job, above. */
function stylerFillPresets(){
  const sel=$("stylerPreset");
  if(sel.options.length)return;
  const head=document.createElement("option");
  head.value="";head.textContent="Examples…";sel.appendChild(head);
  const groups={};
  for(const p of STYLER_PRESETS){
    const g=groups[p.g]||(groups[p.g]=Object.assign(document.createElement("optgroup"),{label:p.g}));
    const o=document.createElement("option");o.value=p.n;o.textContent=p.n;g.appendChild(o);
  }
  for(const k in groups)sel.appendChild(groups[k]);
  sel.value="";
}
/* A preset lands in the box or boxes it was written for, and the view follows
   it so that no half arrives unseen. Re-picking one is a no-op rather than a
   second copy — the halves shared between presets are one exact string, so
   "already there" is a substring test and not a guess.
   Undo stays the textarea's own, and it belongs to the box on screen: for a
   two-part preset, Ctrl/⌘-Z takes back the half you are looking at. The other
   half is one tab away, its tab is dotted, and Clear empties it. */
function stylerApplyPreset(p){
  const put=[],had=[];
  for(const box of ["app","article"]){
    const css=p[box];
    if(!css)continue;
    if(stylerText[box].includes(css)){had.push(BOXNAME[box]);continue}
    if(stylerTab!==box)stylerShowTab(box);
    const ta=$("stylerCSS");
    stylerEdit((ta.value&&!ta.value.endsWith("\n")?"\n\n":"")+css+"\n");
    put.push(BOXNAME[box]);
  }
  stylerNote(p.n+" — "+[put.length?"inserted into "+put.join(" and "):"",
    had.length?"already in "+had.join(" and "):""].filter(Boolean).join("; "));
  setTimeout(stylerNote,2600);
}
async function stylerOpen(){
  layersChanged();
  hidePanel();
  $("styler").classList.add("show");
  stylerFillPresets();
  document.body.classList.add("styling");
  if(!stylerLoaded){
    stylerNote("Loading…");
    try{
      const r=await fetch("/api/style");
      if(!r.ok)throw new Error("HTTP "+r.status);
      const j=await r.json();
      stylerText={app:j.app||"",article:j.article||""};
      stylerSaved={...stylerText};
      stylerDir=j.writable?(j.dir||""):"";
      stylerLoaded=true;
      stylerWhy=Object.values(j.problems||{}).join(" · ");
      // Alongside, not on first click of the Files tab: the dot that says
      // "there are files" has to be right the first time the sheet opens.
      await stylerFilesLoad();
    }catch(e){
      console.warn("could not load custom styles:",e);
      stylerNote("Could not read the stylesheets.");
      return;
    }
  }
  stylerShowTab(stylerTab);
  // Hand the app layer to the live element straight away, so a later Clear or
  // a deleted rule takes effect the moment it is typed rather than on reload.
  // Reopening also restores a preview that closing put back.
  stylerPreviewAll(stylerText);
  stylerNote();
  if(stylerView==="css")$("stylerCSS").focus();
}
function stylerCloseSheet(){
  layersChanged();
  $("styler").classList.remove("show");
  document.body.classList.remove("styling");
  // Unsaved text is kept — it is still in the box when you come back — but it
  // stops being shown. Preview is preview; the page a closed editor leaves
  // behind is the page the files describe.
  if(stylerDirty("app")||stylerDirty("article"))stylerPreviewAll(stylerSaved);
}
async function stylerSave(){
  stylerCommit();
  const body={};
  if(stylerDirty("app"))body.app=stylerText.app;
  if(stylerDirty("article"))body.article=stylerText.article;
  if(!Object.keys(body).length){stylerNote("No changes");setTimeout(stylerNote,1400);return}
  stylerNote("Saving…");
  try{
    const put=q=>fetch("/api/style"+q,{method:"PUT",
      headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    let r=await put("");
    if(!r.ok){
      const why=await apiError(r),told=why.replace(/ - replace=1 overwrites it$/,"");
      // An unreadable file there is the user's: replaced only when asked.
      if(!(r.status===409&&told!==why&&confirm(told+". Replace it?")))throw new Error(told);
      r=await put("?replace=1");
      if(!r.ok)throw new Error(await apiError(r));
    }
    const j=await r.json();
    stylerWhy=Object.values(j.problems||{}).join(" · ");
    stylerText={app:j.app||"",article:j.article||""};
    stylerSaved={...stylerText};
    $("stylerCSS").value=stylerText[stylerTab];
    stylerSync();
    stylerNote(Object.values(stylerText).some(Boolean)?"Saved":"Saved — nothing left, both files removed");
    setTimeout(stylerNote,1800);
  }catch(e){
    stylerNote("Could not save: "+e.message);
  }
}
$("stylerLink").onclick=stylerOpen;
$("stylerClose").onclick=stylerCloseSheet;
$("stylerSave").onclick=stylerSave;
$("tabApp").onclick=()=>stylerShowTab("app");
$("tabArticle").onclick=()=>stylerShowTab("article");
$("tabFiles").onclick=stylerFilesShow;
$("stylerAdd").onclick=()=>$("stylerUpload").click();
$("stylerUpload").addEventListener("change",e=>{
  // Copied out first: clearing the input empties its own FileList, and it is
  // cleared so that picking the SAME file twice still fires a change.
  const list=Array.from(e.target.files||[]);
  e.target.value="";
  stylerUpload(list);
});
$("stylerCSS").addEventListener("input",()=>{
  stylerCommit();stylerSync();
  clearTimeout(stylerTimer);
  stylerTimer=setTimeout(stylerPreview,250);
});
/* Empties the box; SAVE is still what removes the file, so a mispress costs
   nothing — and Ctrl/⌘-Z brings the text straight back either way. Selecting
   first and deleting through the editing command is what keeps that true. */
$("stylerClear").onclick=()=>{
  const ta=$("stylerCSS");
  if(!ta.value)return;
  ta.focus();ta.select();
  let ok=false;
  try{ok=document.execCommand("delete")}catch(e){ok=false}
  if(!ok)ta.value="";
  stylerCommit();stylerSync();stylerPreview();
  stylerNote("Cleared — press Save to remove the file, or ⌘Z / Ctrl-Z to undo");
};
/* Inserted at the caret, not appended: a preset is a starting point that
   belongs where you are working, and appending would silently drop it inside
   whatever block the caret happens to be in the middle of. */
$("stylerPreset").onchange=e=>{
  const name=e.target.value;
  e.target.value="";
  const p=STYLER_PRESETS.find(x=>x.n===name);
  if(p)stylerApplyPreset(p);
};
$("styler").addEventListener("keydown",e=>{
  if(e.key==="Escape"){e.stopPropagation();stylerCloseSheet();return}
  // Save from the keyboard, because the editor is a text field and reaching
  // for a button costs the caret position.
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="s"){e.preventDefault();stylerSave()}
});

/* §boot control — the start: welcome, boot from cache, the first loads */
// settings first: they decide the panel's order and the search set, and the
// fetch is a local file read — a millisecond, not a stall worth splitting the
// boot screen over. The config comes alongside rather than after, because the
// cards need its home prefix to render paths as ~/… on the FIRST draw; run
// concurrently it costs no extra latency, and it cannot reject.
/* The empty library is the one moment the app has the reader's whole
   attention and nothing of theirs to show. So it shows its own: the wudict
   howto, opened on its intro - a real search, answered by a real dictionary,
   which is the proof no sentence about "instant search" could be - under one
   line that says what is missing and the one place that fixes it. Only on a
   plain start: a link or a bookmark with a word in it asked for that word. */
function welcome(){
  if(new URLSearchParams(location.search).get("q"))return;
  const guide=dicts.find(d=>d.builtin);
  if(!guide||dicts.some(d=>!d.builtin))return;
  if(!$("welcome")){
    const w=document.createElement("div");
    w.id="welcome";
    w.innerHTML='No dictionaries found. <a href="/setup">Add dictionaries</a>, or read the wudict howto below.';
    $("out").before(w);
  }
  /* The empty field was focused when the boot phase ended (D114 C), and a
     host shell raised its keyboard for it; what comes now is an article to
     read, so on touch the field lets go - the rule a submit follows (D114 E). */
  if(!matchMedia("(hover:hover)").matches)$("q").blur();
  searchFor("wudict welcome",{scope:guide.id,record:"replace"});
}
/* Three ways to start, chosen by what is at hand when the settings are in.

   A kept list (bootFromCache): draw it, answer the link, and only then ask the
   server whether the list has changed - a 304 in the usual case, which costs
   the server a stat per dictionary and no opens.

   No kept list, but a link that names one dictionary (bootEarly): /api/search
   resolves a dictionary by id and needs no list, so the answer goes out now
   and the list loads under it. A word picked in Browse is exactly this.

   Neither: the list first, as it must be - "all" and a group are both defined
   by it.

   The query reaches the field before the boot phase ends, so setPhase never
   sees an empty field and focuses it (a host shell reads that focus as "raise
   the keyboard"). welcome() waits for the list the server confirms: "your
   library is empty" must not be said from a copy.

   A page load never rescans the folders (/api/rescan): files added on disk
   arrive when the panel opens on changed folders (checkFolders), by "Rescan
   folders", or at the next start of the app. */
function urlQuery(){$("q").value=new URLSearchParams(location.search).get("q")||""}
function bootFromCache(c){
  dicts=c.rows;dictTotal=c.rows.length;dictsSettled=true;
  groupsTrouble(c.gp||0);
  refreshDictUI(true);
  // ready BEFORE the search, which judges "nothing enabled" by the phase;
  // the query is in the field first, so the phase change does not focus it
  urlQuery();
  setPhase("ready");
  applyURL();
  return loadDicts(false,{etag:c.etag});
}
function bootEarly(){
  urlQuery();
  setPhase("partial");
  applyURL();
  return loadDicts(false,{silent:true});
}
Promise.all([loadPrefs(),loadConfig(),loadUserCSS()]).then(()=>{
  const c=readDictCache();
  if(c)return bootFromCache(c).then(ok=>{if(ok){welcome();showRandom(false)}});
  if(linkNamesOne())return bootEarly();
  return loadDicts().then(()=>{applyURL();welcome();showRandom(false)});
});
