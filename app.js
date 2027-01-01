const LANGS={am:["አማርኛ","Amharic"],ti:["ትግርኛ","Tigrinya"],om:["Afaan Oromoo","Oromo"]};
// key, category, English, Amharic|sound, Tigrinya|sound, Afaan Oromo
const SEED=`hello|Greetings|Hello|ሰላም;selam|ሰላም;selam|Akkam
howm|Greetings|How are you? (to a man)|እንዴት ነህ?;indet neh|ከመይ ኣለኻ?;kemey aleka|Akkam jirta?
morning|Greetings|Good morning (to a man)|እንደምን አደርክ?;indemin aderk|ከመይ ሓዲርካ?;kemey hadirka|Akkam bulte?
thanks|Greetings|Thank you|አመሰግናለሁ;ameseginalehu|የቐንየለይ;yeqenyeley|Galatoomi
bye|Greetings|Goodbye (to a man)|ደህና ሁን;dehna hun|ደሓን ኩን;dehan kun|Nagaatti
yes|Basics|Yes|አዎ;awo|እወ;ewe|Eeyyee
no|Basics|No|አይ;ay|ኣይፋል;ayfal|Lakki
mother|Family and home|Mother|እናት;inat|ኣደ;ade|Haadha
father|Family and home|Father|አባት;abat|ኣቦ;abo|Abbaa
house|Family and home|House|ቤት;bet|ገዛ;geza|Mana
water|Food and drink|Water|ውሃ;wiha|ማይ;may|Bishaan
bread|Food and drink|Bread|ዳቦ;dabo|ሕብስቲ;hibisti|Daabboo
coffee|Food and drink|Coffee|ቡና;buna|ቡን;bun|Buna
n1|Numbers|One|አንድ;and|ሓደ;hade|Tokko
n2|Numbers|Two|ሁለት;hulet|ክልተ;kilte|Lama
n3|Numbers|Three|ሦስት;sost|ሰለስተ;seleste|Sadii
n4|Numbers|Four|አራት;arat|ኣርባዕተ;arbaete|Afur
n5|Numbers|Five|አምስት;amist|ሓሙሽተ;hamushte|Shan`;

const seed=SEED.split("\n").flatMap(l=>{const[k,cat,en,...w]=l.split("|");return Object.keys(LANGS).map((lang,i)=>{const[word,sound=""]=w[i].split(";");return{id:lang+"-"+k,lang,cat,en,word,sound,fam:null}})});

// The publishable key is designed to be public. Access is controlled by the family code.
const SB="https://iyxzgfxtogrblliikghn.supabase.co",KEY="sb_publishable_JcRim_MK5H8JSFnO4XPLlA_KG0kQOWZ";
const MAX_AUDIO=1400000,MAX_SECONDS=30,SEEDS=new Set(seed.map(c=>c.id));
const store={get:k=>{try{return localStorage.getItem(k)||""}catch{return ""}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}};
const $=s=>document.querySelector(s),uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids.filter(k=>k!=null&&k!==false));return e};
const t=k=>(UI[ui]||UI.en)[k]||UI.en[k];
// One icon set: 24px grid, drawn with the same stroke.
const ICONS={play:"M8 5.5v13l10.5-6.5z",stop:"M7 7h10v10H7z",mic:"M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4",
 left:"M15 5l-7 7 7 7",right:"M9 5l7 7-7 7",learn:"M4 6h11v14H4zM8 3h12v14",listen:"M4 15v-3a8 8 0 0 1 16 0v3M4 15a2 2 0 0 1 2-2h1v6H6a2 2 0 0 1-2-2zm16 0a2 2 0 0 0-2-2h-1v6h1a2 2 0 0 0 2-2z",
 share:"M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5a6.5 6.5 0 0 1 3.5 5.5",
 check:"M5 12.5l4.5 4.5L19 7",cross:"M6 6l12 12M18 6L6 18",trash:"M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",plus:"M12 5v14M5 12h14",file:"M6 3h8l4 4v14H6zM14 3v4h4",send:"M4 12l16-8-6 16-3-6z"};
function icon(name){
 const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),path=document.createElementNS(ns,"path");
 svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");path.setAttribute("d",ICONS[name]);svg.append(path);return svg;
}
function btn(text,fn,cls="",key=text,ic){
 const b=el("button",{className:cls,type:"button"},ic&&icon(ic),text&&el("span",{textContent:text}));b.dataset.f=key;
 // A button is busy and disabled while its action runs, so a double tap does nothing.
 if(fn)b.onclick=async()=>{if(b.disabled)return;const r=fn();if(r?.then){b.disabled=true;b.setAttribute("aria-busy","true");try{await r}finally{b.disabled=false;b.removeAttribute("aria-busy")}}};
 return b;
}
function toast(text){const d=el("div",{textContent:text,onclick:()=>d.remove()});$("#toast").replaceChildren(d);setTimeout(()=>d.remove(),Math.max(3000,text.length*70))}
function ask(text,yes="Continue",no="Cancel"){
 return new Promise(done=>{
  const end=v=>{d.close();d.remove();done(v)};
  const d=el("dialog",{oncancel:e=>{e.preventDefault();end(false)}},el("p",{textContent:text}),el("div",{className:"actions"},btn(no,()=>end(false),"quiet"),btn(yes,()=>end(true),"primary")));
  document.body.append(d);d.showModal();
 });
}

let code=store.get("family"),ui=store.get("ui")||"en",lang=store.get("lang")in LANGS?store.get("lang"):"am",tab="Learn",idx=0,flip=false,sel=null,quiz=null,score=[0,0];
const draft={newen:"",neww:"",who:store.get("who"),spell:{},open:{}};
let hidden=new Set(store.get("hidden").split(",").filter(Boolean));

// ---- Storage on this device ----
let db,cards=new Map(),recs=new Map(),meta=new Map();
const keyOf=x=>(x.fam||"local")+"|"+x.id;
function open(){return new Promise(ok=>{try{
 const q=indexedDB.open("family-voices",2);
 q.onupgradeneeded=()=>{for(const [n,k] of [["cards","id"],["recs","id"],["cards2","k"],["recs2","k"],["meta","k"]])if(!q.result.objectStoreNames.contains(n))q.result.createObjectStore(n,{keyPath:k})};
 q.onsuccess=()=>ok(q.result);q.onerror=q.onblocked=()=>ok(null)}catch{ok(null)}})}
const all=s=>new Promise(ok=>{if(!db)return ok([]);const q=db.transaction(s).objectStore(s).getAll();q.onsuccess=()=>ok(q.result);q.onerror=()=>ok([])});
function write(s,fn){if(!db)return;const tx=db.transaction(s,"readwrite");tx.onabort=()=>toast("Could not save on this device. Storage may be full.");fn(tx.objectStore(s))}
const STORES={cards:["cards2",()=>cards],recs:["recs2",()=>recs],meta:["meta",()=>meta]};
function put(s,v){if(s!="meta")v.k=keyOf(v);const[n,m]=STORES[s];m().set(v.k,v);write(n,o=>o.put(v));return v}
function drop(s,v){const[n,m]=STORES[s];m().delete(v.k);write(n,o=>o.delete(v.k))}
const getMeta=k=>meta.get(k)?.v,setMeta=(k,v)=>put("meta",{k,v});
async function load(){
 db=await open();
 for(const c of await all("cards2"))cards.set(c.k,c);for(const r of await all("recs2"))recs.set(r.k,r);for(const m of await all("meta"))meta.set(m.k,m);
 // Move data saved by the first version of the app.
 const oc=await all("cards"),or=await all("recs"),fam=code||null;
 for(const c of oc){if(c.updated)put("cards",{fam,id:c.id,lang:c.lang,cat:c.cat,en:c.en,word:c.word,sound:c.sound,dirty:true});write("cards",o=>o.delete(c.id))}
 for(const r of or){if(!r.deleted&&r.audio)put("recs",{fam,id:r.id,card:r.card,who:r.who,audio:r.audio,synced:false});write("recs",o=>o.delete(r.id))}
}
// Items belonging to another family are kept on the device but never shown in, or sent to, this one.
const visible=x=>!code||!x.fam||x.fam==code;
const rank=x=>x.fam&&x.fam==code?2:x.fam?0:1;
function mine(withHidden=false){
 const m=new Map(seed.map(c=>[c.id,c]));
 for(const c of [...cards.values()].filter(visible).sort((a,b)=>rank(a)-rank(b)))m.set(c.id,c);
 return [...m.values()].filter(c=>c.lang==lang&&!c.deleted&&(withHidden||!hidden.has(c.id)));
}
const liveRecs=()=>[...recs.values()].filter(r=>visible(r)&&!r.deleted);
const voices=id=>liveRecs().filter(r=>r.card==id);
const pending=()=>[...cards.values()].filter(c=>code&&c.fam==code&&c.dirty).length+[...recs.values()].filter(r=>code&&r.fam==code&&!r.synced).length;

// ---- Server ----
async function post(path,body,ms){
 const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),ms);
 try{
  const r=await fetch(SB+path,{method:"POST",headers:{apikey:KEY,"Content-Type":"application/json"},body:JSON.stringify(body),signal:stop.signal});
  const text=await r.text();
  if(!r.ok){let m=text;try{m=JSON.parse(text).message}catch{}throw Object.assign(new Error(m),{server:r.status<500})}
  return text?JSON.parse(text):null;
 }finally{clearTimeout(timer)}
}
const rpc=(fn,args={})=>post("/rest/v1/rpc/"+fn,args,window.SYNC_TIMEOUT||15000);
const audioCall=body=>post("/functions/v1/fv-audio",body,window.SYNC_TIMEOUT||45000);
async function getAudio(r){
 if(r.audio)return r.audio;
 const {url}=await audioCall({action:"url",code:r.fam,id:r.id});
 const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),45000);
 try{const res=await fetch(url,{signal:stop.signal});if(!res.ok)throw new Error("download failed");r.audio=await dataURL(await res.blob())}finally{clearTimeout(timer)}
 if(recs.get(r.k)===r&&!r.deleted)put("recs",r);
 return r.audio;
}
const dataURL=b=>new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=no;f.readAsDataURL(b)});
async function play(r){
 try{await new Audio(await getAudio(r)).play()}
 catch(e){toast(r.audio?"Tap again to play. If it stays silent, this phone cannot play that recording.":"This recording is not downloaded yet. Check your connection.")}
}

// ---- Sync ----
let syncing=null,again=false,status="";
const stamp=()=>{const at=+getMeta("last:"+code);return at?"Last synced "+new Date(at).toLocaleString([],{dateStyle:"medium",timeStyle:"short"}):"Not synced yet"};
const isProblem=text=>/^(No connection|Some items|This family)/.test(text);
function say(text){status=text;const e=$("#status");if(e){e.textContent=text;e.classList.toggle("error",isProblem(text))}const w=$("#waiting");if(w){w.textContent=waiting();w.hidden=!pending()}}
const waiting=()=>`${pending()} ${pending()==1?"change":"changes"} waiting to be sent.`;
function sync(){
 if(!code)return Promise.resolve();
 if(syncing){again=true;return syncing}
 const fam=code;
 return syncing=(async()=>{
  let changed=false,failed="";say("Syncing…");
  // Server refusals are reported per item. A lost connection stops the whole run.
  const attempt=async fn=>{try{await fn()}catch(e){if(!e.server)throw e;if(e.message=="unknown family code")throw e;failed=e.message}};
  try{
   do{again=false;
    for(const c of [...cards.values()].filter(c=>c.fam==fam&&c.dirty))await attempt(async()=>{
     await rpc("fv_put_card",{p_code:fam,p_id:c.id,p_lang:c.lang,p_cat:c.cat,p_en:c.en,p_word:c.word,p_sound:c.sound||"",p_deleted:!!c.deleted});
     if(cards.get(c.k)===c)put("cards",{...c,dirty:false})});
    for(const r of [...recs.values()].filter(r=>r.fam==fam&&!r.synced))await attempt(async()=>{
     if(r.deleted)await audioCall({action:"delete",code:fam,id:r.id});
     else if(r.audio)await audioCall({action:"upload",code:fam,id:r.id,card:r.card,who:r.who,audio:r.audio});
     else return;
     if(recs.get(r.k)===r)put("recs",{...r,synced:true})});
    if(code!=fam)return;
    const remote=await rpc("fv_sync",{p_code:fam,p_since:+getMeta("since:"+fam)||0});
    if(code!=fam)return;
    for(const c of remote.cards){const old=cards.get(fam+"|"+c.id);if(LANGS[c.lang]&&!old?.dirty){put("cards",{...c,fam,dirty:false});changed=true}}
    for(const x of remote.recs){const old=recs.get(fam+"|"+x.id);
     if(x.deleted){if(old&&old.deleted&&old.synced)continue;put("recs",{fam,id:x.id,card:x.card,who:"",audio:null,deleted:true,synced:true});changed=true}
     else if(!old){put("recs",{fam,id:x.id,card:x.card,who:x.who,audio:null,synced:true});changed=true}
    }
    setMeta("since:"+fam,remote.seq);
   }while(again&&code==fam);
   setMeta("last:"+fam,Date.now());
   say(failed?"Some items did not sync: "+failed:stamp()+".");
   prefetch(fam);
  }catch(e){say(e.message=="unknown family code"?"This family no longer exists online, or the link is wrong.":"No connection. Changes are kept here and sent later. "+stamp()+".")}
  finally{syncing=null;if(changed){quiz=null;refresh()}if(code&&code!=fam)sync()}
 })();
}
// Download voices in the background so they play offline and without delay.
let fetching=false;
async function prefetch(fam){
 if(fetching||navigator.connection?.saveData)return;fetching=true;
 try{for(const r of liveRecs().filter(r=>r.fam==fam&&!r.audio)){if(code!=fam)break;await getAudio(r)}}catch{}finally{fetching=false}
}
// Redraw after background changes, but not while someone is typing.
function refresh(){if(!["INPUT","SELECT"].includes(document.activeElement?.tagName)&&!$("dialog")&&!recording)render()}

// ---- Families ----
const linkFor=c=>location.href.split("#")[0]+"#family="+c;
async function useFamily(c){
 stopRecording();
 const own=[...cards.values(),...recs.values()].filter(x=>!x.fam&&!x.deleted);
 let adopt=false;
 if(own.length)adopt=await ask(`Also add the ${own.length} words and recordings already on this phone to this family? Everyone with the link will get them.`,"Add them","Keep them on this phone");
 code=c;store.set("family",c);quiz=null;
 if(adopt)for(const x of own){const s=recs.get(x.k)===x?"recs":"cards";drop(s,x);put(s,{...x,fam:c,dirty:true,synced:false})}
 tab="Share";render();sync();
}
async function join(text){
 const c=String(text).trim().split("#family=").pop();
 if(!/^[0-9a-f]{32}$/.test(c))return toast("That family link is not valid.");
 if(c==code)return toast("You are already in this family.");
 if(await ask("Join this family? Words and recordings you add from now on are shared with everyone who has the link."))await useFamily(c);
}
async function startFamily(){
 if(!await ask("A family stores words and voices online, on a server in the United States. Continue only if the people recorded agree."))return;
 try{const made=await rpc("fv_create_family");store.set("owner:"+made.code,made.owner);await useFamily(made.code)}
 catch(e){toast(e.server?"Could not start a family: "+e.message:"Could not start a family. Check your connection.")}
}
function leaveFamily(){stopRecording();code="";store.set("family","");status="";quiz=null;draft.open.manage=false;render()}
function fromLink(){const m=location.hash.match(/^#family=(.*)$/);if(!m)return;history.replaceState(null,"",location.pathname+location.search);join(m[1])}
async function copy(text,done){try{await navigator.clipboard.writeText(text);toast(done)}catch{toast("Could not copy. Select the text and copy it.")}}

// ---- Recording ----
let recording=null,starting=false,navigation=0;
function stopRecording(){navigation++;if(recording&&recording.rec.state!="inactive")recording.rec.stop()}
async function startRecording(card){
 if(starting||recording)return;starting=true;const at=navigation;
 try{
  const stream=await navigator.mediaDevices.getUserMedia({audio:true});
  if(at!=navigation){stream.getTracks().forEach(x=>x.stop());return}
  const type=["audio/mp4","audio/webm"].find(x=>MediaRecorder.isTypeSupported(x));
  const rec=new MediaRecorder(stream,{audioBitsPerSecond:32000,...(type?{mimeType:type}:{})}),parts=[],began=Date.now(),fam=code||null,who=draft.who;
  const tick=setInterval(()=>{const s=Math.floor((Date.now()-began)/1000),b=$("#mic");if(b)b.lastChild.textContent=`${t("stop")} (${s}s of ${MAX_SECONDS})`;if(s>=MAX_SECONDS)stopRecording()},250);
  rec.ondataavailable=e=>parts.push(e.data);
  rec.onstop=async()=>{clearInterval(tick);stream.getTracks().forEach(x=>x.stop());recording=null;await saveRecording(card,new Blob(parts,{type:rec.mimeType}),who,fam)};
  recording={rec,card};rec.start();render();
 }catch{toast("Microphone not available. Allow access, or choose an audio file below. Inside Telegram or WhatsApp, open the page in your browser first.")}
 finally{starting=false}
}
async function saveRecording(card,blob,who,fam=code||null){
 const audio=await dataURL(blob);
 if(audio.length>MAX_AUDIO){toast("That file is too large. Use a clip of about 30 seconds.");return render()}
 put("recs",{fam,id:uid(),card:card.id,who:who.trim().slice(0,80)||"Family",audio,synced:false});
 navigator.storage?.persist?.();toast("Recording saved.");render();sync();
}
async function deleteRecording(r){
 if(!await ask(code&&r.fam==code?"Delete this recording for the whole family?":"Delete this recording from this phone?","Delete"))return;
 if(r.fam)put("recs",{...r,audio:null,who:"",deleted:true,synced:false});else drop("recs",r);
 quiz=null;render();sync();
}
// Cards saved in a family stay in that family; anything else goes to the current one.
const saveCard=(c,changes)=>{const{k,...rest}=c;put("cards",{...rest,...changes,fam:c.fam&&visible(c)?c.fam:(code||null),dirty:true})};

// ---- Screens ----
function go(next){stopRecording();tab=next;flip=false;quiz=null;render();scrollTo(0,0)}
const TABS={Learn:"learn",Listen:"listen",Record:"mic",Share:"share"};
let shown="";
function render(){
 const focus=document.activeElement?.dataset?.f,inside=document.activeElement?.closest(".side,main");
 const list=$(".words"),scroll=list?.scrollTop||0;
 document.documentElement.lang=ui;
 $("#langs").replaceChildren(...Object.entries(LANGS).map(([k,[native,english]])=>{
  const b=btn("",()=>{stopRecording();lang=k;store.set("lang",k);idx=0;flip=false;sel=null;score=[0,0];quiz=null;render()},k==lang?"on":"","lang-"+k);
  b.append(el("span",{textContent:native,lang:k}),el("small",{textContent:english}));b.setAttribute("aria-pressed",k==lang);return b}));
 $("#tabs").replaceChildren(...Object.entries(TABS).map(([n,ic])=>{const b=btn(t(n.toLowerCase()),()=>go(n),n==tab?"on":"","tab-"+n,ic);b.dataset.tab=n;if(n==tab)b.setAttribute("aria-current","page");return b}));
 const view=({Learn,Listen,Record,Share})[tab]();
 // Animate only when the screen changes, not on every redraw.
 if(shown!=tab+lang){view.classList.add("enter");shown=tab+lang}
 $("#view").replaceChildren(view);$("#view").removeAttribute("aria-busy");
 if($(".words"))$(".words").scrollTop=scroll;
 if(focus&&inside)document.querySelector(`[data-f="${CSS.escape(focus)}"]`)?.focus({preventScroll:true});
}
const step=d=>{const n=mine().length;if(!n)return;idx=(idx+d+n)%n;flip=false;render()};
const empty=(ic,title,text,action)=>el("div",{className:"empty"},icon(ic),el("h3",{textContent:title}),el("p",{className:"muted",textContent:text}),action);
const heading=(title,text)=>el("div",{className:"stack tight"},el("h2",{textContent:title}),text&&el("p",{className:"muted",textContent:text}));
function voiceRows(list,extra){
 const seen={};return el("ul",{className:"list"},...list.map(r=>{const n=seen[r.who]=(seen[r.who]||0)+1,name=n>1?`${r.who}, recording ${n}`:r.who;return el("li",{},btn(name,()=>play(r),"voice","play-"+r.id,"play"),extra?.(r,name))}));
}

function Learn(){
 const list=mine();
 if(!list.length)return empty("learn","All words are hidden","Bring them back or add your own under Record.",btn("Open Record",()=>{draft.open.add=true;go("Record")},"primary"));
 const c=list[idx=Math.min(idx,list.length-1)],v=voices(c.id),own=!SEEDS.has(c.id);
 const remove=async()=>{
  if(!await ask(own?(code?"Delete this word and its recordings for the whole family?":"Delete this word and its recordings?"):"Hide this word on this phone? You can bring it back under Record.",own?"Delete":"Hide"))return;
  if(own){saveCard(c,{deleted:true});for(const r of voices(c.id))r.fam?put("recs",{...r,audio:null,who:"",deleted:true,synced:false}):drop("recs",r)}
  else{hidden.add(c.id);store.set("hidden",[...hidden].join(","))}
  flip=false;render();sync()};
 const bar=el("div",{className:"bar"},el("i"));bar.firstChild.style.width=(idx+1)/list.length*100+"%";
 const main=el("div",{className:"stack"},
  el("div",{},el("div",{className:"progress muted"},el("span",{textContent:c.cat}),el("span",{textContent:`${idx+1} of ${list.length}`})),bar),
  el("div",{className:"word"},
   el("p",{id:"face",textContent:flip?c.word:c.en,lang:flip?c.lang:"en"}),
   flip&&c.sound?el("p",{className:"muted",textContent:c.sound}):null,
   btn(flip?"Show English":"Show "+LANGS[c.lang][1],()=>{flip=!flip;render()},"primary","flip")),
  el("div",{className:"stack tight"},
   el("h3",{textContent:"Family voices"}),
   v.length?voiceRows(v):el("p",{className:"muted",textContent:"No one has recorded this word yet."}),
   el("div",{className:"actions"},btn("Record this word",()=>{sel=c.id;go("Record")},"","record-this","mic"))),
  el("div",{className:"pager"},
   Object.assign(btn("",()=>step(-1),"icon","back","left"),{ariaLabel:t("back")}),
   btn(own?"Delete this word":"Hide this word",remove,"quiet mid","remove"),
   Object.assign(btn("",()=>step(1),"icon","next","right"),{ariaLabel:t("next")})));
 const words=el("nav",{className:"words",ariaLabel:"All words"},...list.map((o,i)=>{
  const b=btn(o.en,()=>{idx=i;flip=false;render()},i==idx?"on":"","word-"+o.id);
  if(voices(o.id).length){const mark=icon("mic");mark.removeAttribute("aria-hidden");mark.setAttribute("aria-label","recorded");b.append(mark)}
  if(i==idx)b.setAttribute("aria-current","true");return b}));
 return el("div",{className:"learn"},main,words);
}
const shuffle=a=>a.map(x=>[Math.random(),x]).sort((p,q)=>p[0]-q[0]).map(p=>p[1]);
function Listen(){
 const have=mine().filter(c=>voices(c.id).length);
 if(!have.length)return empty("listen","No voices to practise with yet",`Record one ${LANGS[lang][1]} word, or join your family to get theirs.`,btn("Record a word",()=>go("Record"),"primary","record-first","mic"));
 if(!quiz){const c=shuffle(have)[0],seen=new Set([c.en]);const others=shuffle(mine()).filter(o=>!seen.has(o.en)&&seen.add(o.en)).slice(0,3);quiz={c,r:shuffle(voices(c.id))[0],opts:shuffle([c,...others]),picked:null}}
 const q=quiz,right=q.picked?.id==q.c.id;
 const playBtn=btn("",()=>play(q.r),"primary play","quiz-play","play");playBtn.ariaLabel="Play voice";
 return el("div",{className:"stack"},
  el("div",{className:"progress"},el("h2",{textContent:"What did you hear?"}),score[1]?el("span",{className:"muted",textContent:`${score[0]} of ${score[1]} right`}):null),
  playBtn,
  el("div",{className:"answers"},...q.opts.map(o=>{
   const mark=!q.picked?"":o.id==q.c.id?"ok":o==q.picked?"bad":"";
   const b=btn(o.en,()=>{if(q.picked)return;q.picked=o;score[1]++;if(o.id==q.c.id)score[0]++;render()},mark,"opt-"+o.id);
   if(mark){const m=icon(mark=="ok"?"check":"cross");m.removeAttribute("aria-hidden");m.setAttribute("aria-label",mark=="ok"?"correct":"wrong");b.append(m)}
   if(q.picked)b.setAttribute("aria-disabled","true");return b})),
  q.picked?el("div",{className:"stack tight center"},
   el("p",{role:"status",textContent:(right?"Correct. ":"Not this time. ")+`${q.r.who} said “${q.c.word}”, which means ${q.c.en}.`}),
   btn("Next word",()=>{quiz=null;render()},"primary","quiz-next")):null);
}
function field(label,value,oninput,id,extra={}){return el("label",{className:"field"},label,el("input",{value,id,maxLength:200,autocomplete:"off",oninput:e=>{e.target.removeAttribute("aria-invalid");oninput(e.target.value)},...extra}))}
// Show a form error beside the field it belongs to.
function invalid(id,message){const i=$("#"+id);i.setAttribute("aria-invalid","true");i.parentNode.querySelector(".error")?.remove();i.parentNode.append(el("p",{className:"error",role:"alert",textContent:message}));i.focus()}
function fold(name,title,...kids){return el("details",{open:!!draft.open[name],ontoggle:e=>{draft.open[name]=e.target.open}},el("summary",{},el("span",{textContent:title}),icon("right")),el("div",{className:"stack tight"},...kids))}
function Record(){
 const list=mine(true).filter(c=>!hidden.has(c.id)||c.id==sel);
 const restore=hidden.size?btn(`Restore hidden words (${hidden.size})`,()=>{hidden.clear();store.set("hidden","");render()},"quiet"):null;
 const add=fold("add","Add or restore words",
  field("New word or phrase in English",draft.newen,v=>draft.newen=v,"newen"),
  field("In "+LANGS[lang][1],draft.neww,v=>draft.neww=v,"neww",{lang}),
  el("div",{className:"actions"},btn("Add card",()=>{const en=draft.newen.trim(),word=draft.neww.trim();
   if(!en)return invalid("newen","Enter the English meaning.");if(!word)return invalid("neww",`Enter the ${LANGS[lang][1]} word.`);
   const n={id:lang+"-"+uid(),lang,cat:"Our family",en,word,sound:""};saveCard(n,{});sel=n.id;draft.newen=draft.neww="";toast("Word added.");render();sync()},"primary","add-card","plus"),restore));
 if(!list.length)return el("div",{className:"stack"},empty("mic","No words to record","Add a word, or restore the hidden ones."),add);
 const c=list.find(x=>x.id==sel)||list[0];sel=c.id;
 const spell=draft.spell[c.id]||{word:c.word,sound:c.sound||""},edit=(k,v)=>{draft.spell[c.id]={...(draft.spell[c.id]||spell),[k]:v}};
 const pick=el("select",{id:"pick",disabled:!!recording,onchange:e=>{stopRecording();sel=e.target.value;render()}},...list.map(o=>el("option",{value:o.id,textContent:`${o.en}: ${o.word}`,selected:o.id==c.id})));
 const mic=el("button",{id:"mic",type:"button",className:recording?"live":"",onclick:()=>recording?stopRecording():startRecording(c)},
  el("span",{className:"dot"},icon(recording?"stop":"mic")),el("span",{textContent:t(recording?"stop":"start")}));mic.dataset.f="mic";
 const file=el("input",{type:"file",accept:"audio/*",id:"file",onchange:e=>e.target.files[0]&&saveRecording(c,e.target.files[0],draft.who)});
 const v=voices(c.id);
 return el("div",{className:"stack"},
  heading("Record a voice"),
  el("label",{className:"field"},"Word",pick),
  field(t("who"),draft.who,x=>{draft.who=x;store.set("who",x)},"who",{placeholder:"For example, Grandmother",maxLength:80}),
  mic,
  el("div",{className:"actions",style:"justify-content:center"},el("label",{className:"file"},icon("file"),"Add a saved voice note",file)),
  v.length?voiceRows(v,(r,name)=>Object.assign(btn("",()=>deleteRecording(r),"icon quiet danger","del-"+r.id,"trash"),{ariaLabel:t("del")+" "+name})):null,
  fold("spell","Fix the spelling",field("Spelling",spell.word,x=>edit("word",x),"word",{lang}),field("How it sounds, in Latin letters",spell.sound,x=>edit("sound",x),"sound"),
   el("div",{className:"actions"},btn(t("save"),()=>{const d=draft.spell[c.id]||spell;if(!d.word.trim())return invalid("word","The spelling cannot be empty.");saveCard(c,{word:d.word.trim(),sound:d.sound.trim()});delete draft.spell[c.id];toast("Spelling saved.");render();sync()},"primary","save-spelling"))),
  add);
}
function FamilySync(){
 const note=text=>el("p",{className:"muted",textContent:text});
 if(!code){
  let text="";
  return el("div",{className:"stack"},
   el("div",{className:"panel stack tight"},el("h3",{textContent:"Start a family"}),note("Your words and voices are saved online, and relatives get them automatically."),
    el("div",{className:"actions"},btn("Start a family",startFamily,"primary","Start a family","share"))),
   el("form",{className:"panel stack tight",noValidate:true,onsubmit:e=>{e.preventDefault();if(!/[0-9a-f]{32}\s*$/.test(text))return invalid("code","Paste the whole link your relative sent.");join(text)}},
    el("h3",{textContent:"Join your family"}),field("Family link","",v=>text=v,"code",{maxLength:500,inputMode:"url"}),
    el("div",{className:"actions"},Object.assign(btn(t("join"),null,"","join"),{type:"submit"}))));
 }
 const link=linkFor(code),owner=store.get("owner:"+code);let typed="";
 const iphone=/iPhone|iPad|iPod/.test(navigator.userAgent)&&!(navigator.standalone||matchMedia("(display-mode: standalone)").matches);
 const deleteOnline=async()=>{
  if(!await ask("Delete this family's words and recordings from the server, for everyone? Copies already on phones stay there.","Delete online copy"))return;
  try{await audioCall({action:"delete_family",code,owner});const gone=code;
   for(const [s,m] of [["cards",cards],["recs",recs]])for(const x of [...m.values()].filter(x=>x.fam==gone)){drop(s,x);if(!x.deleted&&(s=="cards"||x.audio))put(s,{...x,fam:null})}
   leaveFamily();toast("Online copy deleted.")}
  catch(e){toast("Could not delete: "+(e.server?e.message:"check your connection."))}};
 const now=status||stamp();
 return el("div",{className:"stack"},
  el("div",{className:"panel stack tight"},el("h3",{textContent:"Invite your family"}),note("Anyone with this link can hear, add and delete recordings. Send it only to family."),
   el("input",{id:"link",value:link,readOnly:true,ariaLabel:"Invite link",onfocus:e=>e.target.select()}),
   el("div",{className:"actions"},btn("Send invite link",async()=>{if(!navigator.share)return copy(link,"Link copied.");try{await navigator.share({url:link})}catch(e){if(e.name!="AbortError")await copy(link,"Link copied.")}},"primary","send-link","send")),
   el("div",{className:"syncline"},el("p",{id:"status",className:"muted status"+(isProblem(now)?" error":""),role:"status",textContent:now}),btn("Sync now",()=>sync(),"quiet")),
   el("p",{id:"waiting",className:"muted",textContent:waiting(),hidden:!pending()})),
  iphone?el("div",{className:"panel stack tight"},el("h3",{textContent:"Add to your iPhone Home screen"}),note("The Home screen app does not share data with Safari. Copy the link, tap Share, then “Add to Home Screen”. Open the new app and paste the link under Share."),el("div",{className:"actions"},btn("Copy link",()=>copy(link,"Link copied.")))):null,
  fold("manage","Manage this family",
   ...(owner?[note("This phone holds the owner key, which is needed to delete the family. Keep a copy somewhere safe."),el("div",{className:"actions"},btn("Copy owner key",()=>copy(owner,"Owner key copied. Do not share it.")),btn("Delete online copy",deleteOnline,"quiet danger","delete-family","trash"))]
    :[field("Owner key (only needed to delete the family)","",v=>typed=v,"owner"),el("div",{className:"actions"},btn(t("save"),()=>{if(!/^[0-9a-f]{32}$/.test(typed.trim()))return invalid("owner","That is not an owner key.");store.set("owner:"+code,typed.trim());render()},"","save-owner"))]),
   el("div",{className:"actions"},btn("Leave on this phone",async()=>{if(await ask((pending()?"Some changes have not been sent yet. ":"")+"Stop syncing on this phone? Save the invite link first if you may return.","Leave"))leaveFamily()},"quiet"))));
}
const pack=async()=>{
 const list=liveRecs();for(const r of list)await getAudio(r);
 return JSON.stringify({app:"family-voices",version:2,
  cards:[...cards.values()].filter(c=>visible(c)&&!c.deleted).map(({id,lang,cat,en,word,sound})=>({id,lang,cat,en,word,sound})),
  recs:list.map(({id,card,who,audio})=>({id,card,who,audio}))});
};
function loadPack(text){
 const p=JSON.parse(text);if(p.app!="family-voices"||!Array.isArray(p.cards)||!Array.isArray(p.recs))throw 0;
 const fam=code||null;let n=0,m=0;
 const has=(map,id)=>[...map.values()].some(x=>x.id==id&&visible(x));
 for(const c of p.cards){if(!LANGS[c.lang]||![c.id,c.en,c.word].every(x=>typeof x=="string"&&x&&x.length<=200)||has(cards,c.id))continue;
  put("cards",{fam,id:c.id.slice(0,60),lang:c.lang,cat:String(c.cat).slice(0,60),en:c.en,word:c.word,sound:String(c.sound||"").slice(0,200),dirty:true});n++}
 for(const r of p.recs){if(!/^[A-Za-z0-9_-]{1,60}$/.test(r.id)||has(recs,r.id)||typeof r.card!="string"||typeof r.audio!="string"||!/^data:(audio|video|application\/ogg)/.test(r.audio)||r.audio.length>MAX_AUDIO)continue;
  put("recs",{fam,id:r.id,card:r.card.slice(0,60),who:String(r.who).slice(0,80),audio:r.audio,synced:false});m++}
 return `Added ${m} recordings and ${n} words.`;
}
function Share(){
 const send=async()=>{
  let f;try{f=new File([await pack()],"family-pack.json",{type:"application/json"})}catch{return toast("Some recordings are not downloaded yet. Connect and try again.")}
  if(!await ask("This file contains your family's voices and names. Send it only to people who agreed to that."))return;
  if(navigator.canShare?.({files:[f]})){try{return await navigator.share({files:[f]})}catch(e){if(e.name=="AbortError")return}}
  el("a",{href:URL.createObjectURL(f),download:f.name}).click()};
 const file=el("input",{type:"file",id:"import",accept:".json,application/json",onchange:async e=>{
  try{const text=await e.target.files[0].text();if(code&&!await ask("Words and recordings in this pack will also be shared with your online family."))return;toast(loadPack(text));render();sync()}catch{toast("That is not a Family Voices pack.")}}});
 return el("div",{className:"stack"},
  heading("Share with family",!code&&liveRecs().length?"Your recordings are only on this phone. Start a family or save a pack to back them up.":""),
  FamilySync(),fold("packs","Share without internet sync",el("p",{className:"muted",textContent:"Save your words and recordings as a file, or add a file a relative sent you."}),
   el("div",{className:"actions"},btn("Send or save family pack",send,"","send-pack","send"),el("label",{className:"file"},icon("file"),"Add a relative's pack",file))));
}

(async()=>{
 await load();
 $("#ui").replaceChildren(...[["en","English"],["am","አማርኛ (draft)"],["ti","ትግርኛ (draft)"],["om","Afaan Oromoo (draft)"]].map(([value,textContent])=>el("option",{value,textContent,selected:value==ui})));
 $("#ui").onchange=e=>{ui=e.target.value;store.set("ui",ui);render()};
 render();if(!db)toast("This browser will not keep your recordings after you close the page.");
 addEventListener("online",()=>sync());
 // Keyboard: left and right arrows move between words.
 addEventListener("keydown",e=>{if(tab!="Learn"||e.altKey||e.ctrlKey||e.metaKey||$("dialog")||["INPUT","SELECT"].includes(e.target.tagName))return;if(e.key=="ArrowRight")step(1);if(e.key=="ArrowLeft")step(-1)});addEventListener("hashchange",fromLink);
 document.addEventListener("visibilitychange",()=>{if(document.hidden)stopRecording();else sync()});
 setInterval(()=>{if(!document.hidden)sync()},60000);
 fromLink();sync();
 if("serviceWorker"in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("sw.js").catch(()=>{});
})();
