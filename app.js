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
function btn(text,fn,cls="",key=text){
 const b=el("button",{textContent:text,className:cls,type:"button"});b.dataset.f=key;
 // A button stays disabled while its action runs, so a double tap does nothing.
 if(fn)b.onclick=async()=>{if(b.disabled)return;const r=fn();if(r?.then){b.disabled=true;try{await r}finally{b.disabled=false}}};
 return b;
}
function toast(text){const d=el("div",{textContent:text});$("#toast").append(d);setTimeout(()=>d.remove(),6000)}
function ask(text,yes="Continue",no="Cancel"){
 return new Promise(done=>{
  const end=v=>{d.close();d.remove();done(v)};
  const d=el("dialog",{oncancel:e=>{e.preventDefault();end(false)}},el("p",{textContent:text}),el("div",{className:"row"},btn(no,()=>end(false)),btn(yes,()=>end(true),"p")));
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
const stamp=()=>{const at=+getMeta("last:"+code);return at?"Last synced "+new Date(at).toLocaleString():"Not synced yet"};
function say(text){status=text;const e=$("#status");if(e)e.textContent=text}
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
  const tick=setInterval(()=>{const s=Math.floor((Date.now()-began)/1000),b=$("#mic");if(b)b.textContent=`■ ${t("stop")} (${s}s of ${MAX_SECONDS})`;if(s>=MAX_SECONDS)stopRecording()},250);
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
function go(next){stopRecording();tab=next;flip=false;quiz=null;render()}
function render(){
 const focus=document.activeElement?.dataset?.f,inside=document.activeElement?.closest("main");
 document.documentElement.lang=ui;
 $("#langs").replaceChildren(...Object.entries(LANGS).map(([k,[native,english]])=>{
  const b=btn("",()=>{stopRecording();lang=k;store.set("lang",k);idx=0;flip=false;sel=null;score=[0,0];quiz=null;render()},k==lang?"on":"","lang-"+k);
  b.append(el("span",{textContent:native,lang:k}),el("small",{textContent:english}));b.setAttribute("aria-pressed",k==lang);return b}));
 $("#tabs").replaceChildren(...["Learn","Listen","Record","Share"].map(n=>{const b=btn(t(n.toLowerCase()),()=>go(n),n==tab?"on":"","tab-"+n);b.dataset.tab=n;if(n==tab)b.setAttribute("aria-current","page");return b}));
 $("#view").replaceChildren(({Learn,Listen,Record,Share})[tab]());
 if(focus&&inside)document.querySelector(`[data-f="${CSS.escape(focus)}"]`)?.focus({preventScroll:true});
}
const step=d=>{const n=mine().length;idx=(idx+d+n)%n;flip=false;render()};
function Learn(){
 const list=mine();
 if(!list.length)return el("div",{className:"card",textContent:"All words are hidden. Open Record, then “Add or restore words”."});
 const c=list[idx=Math.min(idx,list.length-1)],v=voices(c.id),own=!SEEDS.has(c.id);
 const remove=async()=>{
  if(!await ask(own?(code?"Delete this word and its recordings for the whole family?":"Delete this word and its recordings?"):"Hide this word on this phone? You can bring it back under Record.",own?"Delete":"Hide"))return;
  if(own){saveCard(c,{deleted:true});for(const r of voices(c.id))r.fam?put("recs",{...r,audio:null,who:"",deleted:true,synced:false}):drop("recs",r)}
  else{hidden.add(c.id);store.set("hidden",[...hidden].join(","))}
  flip=false;render();sync()};
 return el("div",{},el("div",{className:"card"},el("div",{className:"m",textContent:`${c.cat} · ${idx+1} of ${list.length}`}),
  el("div",{className:"big",id:"face",textContent:flip?c.word:c.en,lang:flip?c.lang:"en"}),el("div",{className:"m",textContent:flip?c.sound:""}),
  btn(flip?"Show English":"Show "+LANGS[c.lang][1],()=>{flip=!flip;render()},"p","flip"),
  el("div",{className:"row"},...v.map(r=>btn("▶ "+r.who,()=>play(r),"","play-"+r.id))),
  v.length?null:el("div",{className:"m",textContent:"No family recording yet."}),
  el("div",{className:"row"},btn("● Record this word",()=>{sel=c.id;go("Record")},"","record-this"))),
  el("div",{className:"row"},btn("← "+t("back"),()=>step(-1),"","back"),btn(t("next")+" →",()=>step(1),"","next")),
  el("div",{className:"row"},btn(own?"Delete this word":"Hide this word",remove,"link","remove")));
}
const shuffle=a=>a.map(x=>[Math.random(),x]).sort((p,q)=>p[0]-q[0]).map(p=>p[1]);
function Listen(){
 const have=mine().filter(c=>voices(c.id).length);
 if(!have.length)return el("div",{className:"card"},el("p",{textContent:"Listening practice needs at least one voice in this language."}),btn("Record one now",()=>go("Record"),"p"));
 if(!quiz){const c=shuffle(have)[0],seen=new Set([c.en]);const others=shuffle(mine()).filter(o=>!seen.has(o.en)&&seen.add(o.en)).slice(0,3);quiz={c,r:shuffle(voices(c.id))[0],opts:shuffle([c,...others]),picked:null}}
 const q=quiz;
 return el("div",{className:"card"},btn("▶ Play voice",()=>play(q.r),"p","quiz-play"),el("p",{textContent:"What did you hear?"}),
  el("div",{className:"row"},...q.opts.map(o=>{
   const right=o.id==q.c.id,mark=!q.picked?"":right?"ok":o==q.picked?"bad":"";
   return btn((mark=="ok"?"✓ ":mark=="bad"?"✗ ":"")+o.en,()=>{if(q.picked)return;q.picked=o;score[1]++;if(right)score[0]++;render()},mark,"opt-"+o.id)})),
  q.picked?el("p",{role:"status",textContent:(q.picked.id==q.c.id?"Correct: ":"It was: ")+`${q.c.en} = ${q.c.word} (${q.r.who})`}):null,
  q.picked?btn(t("next"),()=>{quiz=null;render()},"","quiz-next"):null,el("div",{className:"m",textContent:`Score ${score[0]} of ${score[1]}`}));
}
function field(label,value,oninput,id,extra={}){return el("label",{},label,el("input",{value,id,maxLength:200,oninput:e=>oninput(e.target.value),...extra}))}
function fold(name,title,...kids){return el("details",{className:"card",open:!!draft.open[name],ontoggle:e=>{draft.open[name]=e.target.open}},el("summary",{textContent:title}),...kids)}
function Record(){
 const list=mine(true).filter(c=>!hidden.has(c.id)||c.id==sel);
 const restore=hidden.size?btn(`Restore hidden words (${hidden.size})`,()=>{hidden.clear();store.set("hidden","");render()}):null;
 const add=fold("add","Add or restore words",
  field("New word or phrase: English",draft.newen,v=>draft.newen=v,"newen"),
  field("In "+LANGS[lang][1],draft.neww,v=>draft.neww=v,"neww",{lang}),
  btn("Add card",()=>{const en=draft.newen.trim(),word=draft.neww.trim();if(!en||!word)return toast("Fill in both boxes.");
   const n={id:lang+"-"+uid(),lang,cat:"Our family",en,word,sound:""};saveCard(n,{});sel=n.id;draft.newen=draft.neww="";toast("Word added.");render();sync()}),restore);
 if(!list.length)return el("div",{},add);
 const c=list.find(x=>x.id==sel)||list[0];sel=c.id;
 const spell=draft.spell[c.id]||{word:c.word,sound:c.sound||""},edit=(k,v)=>{draft.spell[c.id]={...(draft.spell[c.id]||spell),[k]:v}};
 const pick=el("select",{id:"pick",onchange:e=>{stopRecording();sel=e.target.value;render()}},...list.map(o=>el("option",{value:o.id,textContent:`${o.en}: ${o.word}`,selected:o.id==c.id})));
 const mic=btn(recording?"■ "+t("stop"):"● "+t("start"),()=>recording?stopRecording():startRecording(c),"p","mic");mic.id="mic";
 const file=el("input",{type:"file",accept:"audio/*",id:"file",onchange:e=>e.target.files[0]&&saveRecording(c,e.target.files[0],draft.who)});
 return el("div",{},
  el("div",{className:"card"},el("label",{},"Word",pick),field(t("who"),draft.who,v=>{draft.who=v;store.set("who",v)},"who",{placeholder:"e.g. Grandmother, Asmara accent",maxLength:80}),mic,
   ...voices(c.id).map(r=>el("div",{className:"row"},btn("▶ "+r.who,()=>play(r),"","play-"+r.id),btn(t("del"),()=>deleteRecording(r),"","del-"+r.id))),
   el("label",{},"Or add a saved voice note",file)),
  fold("spell","Fix the spelling",field("Spelling",spell.word,v=>edit("word",v),"word",{lang}),field("How it sounds, in Latin letters",spell.sound,v=>edit("sound",v),"sound"),
   btn(t("save"),()=>{const d=draft.spell[c.id]||spell;if(!d.word.trim())return toast("The spelling cannot be empty.");saveCard(c,{word:d.word.trim(),sound:d.sound.trim()});delete draft.spell[c.id];toast("Spelling saved.");render();sync()},"","save-spelling")),
  add);
}
function FamilySync(){
 const note=text=>el("p",{textContent:text});
 if(!code){
  let text="";
  return el("div",{className:"card"},note("Family sync saves your words and voices online, so relatives get them automatically."),
   btn("Start a family",startFamily,"p"),field("Or paste a family link to join","",v=>text=v,"code",{maxLength:500}),btn(t("join"),()=>join(text)));
 }
 const link=linkFor(code),owner=store.get("owner:"+code);let typed="";
 const iphone=/iPhone|iPad|iPod/.test(navigator.userAgent)&&!(navigator.standalone||matchMedia("(display-mode: standalone)").matches);
 const deleteOnline=async()=>{
  if(!await ask("Delete this family's words and recordings from the server, for everyone? Copies already on phones stay there.","Delete online copy"))return;
  try{await audioCall({action:"delete_family",code,owner});const gone=code;
   for(const [s,m] of [["cards",cards],["recs",recs]])for(const x of [...m.values()].filter(x=>x.fam==gone)){drop(s,x);if(!x.deleted&&(s=="cards"||x.audio))put(s,{...x,fam:null})}
   leaveFamily();toast("Online copy deleted.")}
  catch(e){toast("Could not delete: "+(e.server?e.message:"check your connection."))}};
 return el("div",{},
  iphone?el("div",{className:"card"},note("On iPhone, the Home screen app does not share data with Safari. To use it there: copy the link, tap Share then “Add to Home Screen”, open the new app, and paste the link under Share."),btn("Copy link",()=>copy(link,"Link copied."))):null,
  el("div",{className:"card"},note("Family sync is on. Anyone with this link can hear, add and delete recordings, so send it only to family."),
   el("input",{id:"link",value:link,readOnly:true,ariaLabel:"Invite link",onfocus:e=>e.target.select()}),
   el("div",{className:"row"},btn("Send invite link",async()=>{if(!navigator.share)return copy(link,"Link copied.");try{await navigator.share({url:link})}catch(e){if(e.name!="AbortError")await copy(link,"Link copied.")}},"p"),btn("Sync now",()=>sync())),
   el("p",{id:"status",className:"m",role:"status",textContent:status||stamp()}),
   pending()?el("p",{className:"m",textContent:pending()+" changes waiting to be sent."}):null),
  fold("manage","Manage this family",
   owner?el("div",{},note("This phone holds the owner key, which is needed to delete the family. Keep a copy somewhere safe."),el("div",{className:"row"},btn("Copy owner key",()=>copy(owner,"Owner key copied. Do not share it.")),btn("Delete online copy",deleteOnline)))
    :el("div",{},field("Owner key (only needed to delete the family)","",v=>typed=v,"owner"),btn(t("save"),()=>{if(!/^[0-9a-f]{32}$/.test(typed.trim()))return toast("That is not an owner key.");store.set("owner:"+code,typed.trim());render()},"","save-owner")),
   el("div",{className:"row"},btn("Leave on this phone",async()=>{if(await ask((pending()?"Some changes have not been sent yet. ":"")+"Stop syncing on this phone? Save the invite link first if you may return.","Leave"))leaveFamily()}))));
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
 let ready=null;
 const send=async()=>{
  let f;try{f=new File([await pack()],"family-pack.json",{type:"application/json"})}catch{return toast("Some recordings are not downloaded yet. Connect and try again.")}
  if(!await ask("This file contains your family's voices and names. Send it only to people who agreed to that."))return;
  if(navigator.canShare?.({files:[f]})){try{return await navigator.share({files:[f]})}catch(e){if(e.name=="AbortError")return}}
  el("a",{href:URL.createObjectURL(f),download:f.name}).click()};
 const file=el("input",{type:"file",id:"import",accept:".json,application/json",onchange:async e=>{
  try{const text=await e.target.files[0].text();if(code&&!await ask("Words and recordings in this pack will also be shared with your online family."))return;toast(loadPack(text));render();sync()}catch{toast("That is not a Family Voices pack.")}}});
 return el("div",{},!code&&liveRecs().length?el("p",{className:"m",textContent:"Your recordings exist only on this phone. Start a family or save a family pack as a backup."}):null,
  FamilySync(),fold("packs","Share without internet sync",el("p",{textContent:"Save your words and recordings as a file, or add a file a relative sent you."}),btn("Send or save family pack",send),el("label",{},"Add a pack from a relative",file)));
}

(async()=>{
 await load();
 $("#ui").replaceChildren(...[["en","English"],["am","አማርኛ (draft)"],["ti","ትግርኛ (draft)"],["om","Afaan Oromoo (draft)"]].map(([value,textContent])=>el("option",{value,textContent,selected:value==ui})));
 $("#ui").onchange=e=>{ui=e.target.value;store.set("ui",ui);render()};
 render();if(!db)toast("This browser will not keep your recordings after you close the page.");
 addEventListener("online",()=>sync());addEventListener("hashchange",fromLink);
 document.addEventListener("visibilitychange",()=>{if(document.hidden)stopRecording();else sync()});
 setInterval(()=>{if(!document.hidden)sync()},60000);
 fromLink();sync();
 if("serviceWorker"in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("sw.js").catch(()=>{});
})();
