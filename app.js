const LANGS={am:"አማርኛ Amharic",ti:"ትግርኛ Tigrinya",om:"Afaan Oromoo"};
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

const seed=SEED.split("\n").flatMap(l=>{const[k,cat,en,...w]=l.split("|");return Object.keys(LANGS).map((lang,i)=>{const[word,sound=""]=w[i].split(";");return{id:lang+"-"+k,lang,cat,en,word,sound,updated:0}})});

// The publishable key is designed to be public. Access is controlled by the family code.
const SB="https://iyxzgfxtogrblliikghn.supabase.co",KEY="sb_publishable_JcRim_MK5H8JSFnO4XPLlA_KG0kQOWZ";
const MAX_AUDIO=1400000;
const store={get:k=>{try{return localStorage.getItem(k)||""}catch{return ""}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}};
let code=store.get("family"),status="",syncing=null,again=false;
async function rpc(fn,args={}){
 const r=await fetch(`${SB}/rest/v1/rpc/${fn}`,{method:"POST",headers:{apikey:KEY,"Content-Type":"application/json"},body:JSON.stringify(args)});
 const t=await r.text();if(!r.ok){let m=t;try{m=JSON.parse(t).message}catch{}throw new Error(m)}return t?JSON.parse(t):null;
}
function say(t){status=t;const e=$("#status");if(e)e.textContent=t}
function sync(){
 if(!code)return Promise.resolve();
 if(syncing){again=true;return syncing}
 return syncing=(async()=>{
  const fam=code;let changed=false,failed="";say("Syncing…");
  try{
   do{again=false;
    const remote=await rpc("fv_list",{p_code:fam});if(code!=fam)return;
    const rc=new Map(remote.cards.map(c=>[c.id,c])),rr=new Map(remote.recs.map(r=>[r.id,r]));
    for(const c of rc.values()){const old=cards.get(c.id);if(LANGS[c.lang]&&(!old||c.updated>old.updated)){put("cards",c);changed=true}}
    for(const c of [...cards.values()].filter(c=>c.updated&&!(rc.get(c.id)?.updated>=c.updated)))
     try{await rpc("fv_put_card",{p_code:fam,p_id:c.id,p_lang:c.lang,p_cat:c.cat,p_en:c.en,p_word:c.word,p_sound:c.sound,p_updated:c.updated})}catch(e){failed=e.message}
    for(const r of [...recs.values()]){const far=rr.get(r.id);
     try{
      if(r.deleted){if(far&&!far.deleted)await rpc("fv_delete_recording",{p_code:fam,p_id:r.id})}
      else if(far?.deleted){put("recs",{id:r.id,deleted:true});changed=true}
      else if(!far)await rpc("fv_put_recording",{p_code:fam,p_id:r.id,p_card:r.card,p_who:r.who,p_audio:r.audio});
     }catch(e){failed=e.message}
    }
    for(const far of rr.values()){if(far.deleted||recs.has(far.id))continue;
     const audio=await rpc("fv_get_recording",{p_code:fam,p_id:far.id});if(code!=fam)return;
     if(audio&&!recs.has(far.id)){put("recs",{id:far.id,card:far.card,who:far.who,audio});changed=true}
    }
   }while(again);
   say(failed?"Some items did not sync: "+failed:"Synced.");
  }catch(e){say(e.message=="unknown family code"?"This family link no longer works.":"Not synced. Changes are kept here and will be sent later.")}
  finally{syncing=null;if(changed){quiz=null;if(tab!="Record")render()}}
 })();
}
function join(c){
 if(!/^[0-9a-f]{32}$/.test(c))return alert("That family link is not valid.");
 if(c==code)return;
 if(!confirm("Join this family? Recordings, names and words on this device will be uploaded and shared with everyone who has the link."))return;
 code=c;store.set("family",c);tab="Share";render();sync();
}
function fromLink(){const m=location.hash.match(/^#family=(.*)$/);if(!m)return;history.replaceState(null,"",location.pathname+location.search);join(m[1])}
function FamilySync(){
 const note=t=>el("p",{textContent:t});
 if(!code){
  const input=el("input",{id:"code",placeholder:"Paste a family link"});
  return el("div",{className:"card"},note("Family sync saves your words and voices online, so relatives see them automatically."),
   btn("Start a family",async()=>{if(!confirm("Recordings, names and words on this device will be stored online (on a server in the United States). Continue only if the people recorded agree."))return;
    try{code=await rpc("fv_create_family");store.set("family",code);render();sync()}catch(e){alert("Could not start a family. Check your connection. "+e.message)}},"p"),
   el("label",{},"Or join a family",input),btn("Join",()=>join(input.value.trim().split("#family=").pop())));
 }
 const link=location.href.split("#")[0]+"#family="+code;
 const leave=()=>{code="";status="";store.set("family","");render()};
 return el("div",{className:"card"},note("Family sync is on. Anyone with this link can hear, add and delete recordings, so send it only to family."),
  el("input",{id:"link",value:link,readOnly:true,onfocus:e=>e.target.select()}),
  el("div",{className:"row"},btn("Send invite link",async()=>{try{if(navigator.share)return await navigator.share({url:link});await navigator.clipboard.writeText(link);alert("Link copied.")}catch(e){if(e.name!="AbortError")alert("Copy the link from the box.")}},"p"),btn("Sync now",sync)),
  el("p",{id:"status",className:"m",textContent:status}),
  el("div",{className:"row"},btn("Leave on this device",()=>{if(confirm("Stop syncing on this device? Save the invite link first if you may want to return."))leave()}),
   btn("Delete online copy",async()=>{if(!confirm("Delete this family's words and recordings from the server for everyone? Copies already on phones stay there."))return;
    try{await rpc("fv_delete_family",{p_code:code});leave()}catch(e){alert("Could not delete. "+e.message)}})));
}

let db,cards=new Map(),recs=new Map(),lang="am",tab="Learn",idx=0,flip=false,rec=null,score=[0,0];
const $=s=>document.querySelector(s),uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids.filter(k=>k!=null));return e};
const btn=(t,fn,cls="")=>el("button",{textContent:t,onclick:fn,className:cls,type:"button"});

function open(){return new Promise(ok=>{try{const q=indexedDB.open("family-voices",1);q.onupgradeneeded=()=>{q.result.createObjectStore("cards",{keyPath:"id"});q.result.createObjectStore("recs",{keyPath:"id"})};q.onsuccess=()=>ok(q.result);q.onerror=()=>ok(null)}catch{ok(null)}})}
const all=s=>new Promise(ok=>{if(!db)return ok([]);const q=db.transaction(s).objectStore(s).getAll();q.onsuccess=()=>ok(q.result);q.onerror=()=>ok([])});
function write(s,fn){if(!db)return;const t=db.transaction(s,"readwrite");t.onerror=t.onabort=()=>alert("Could not save on this device. Storage may be full.");fn(t.objectStore(s))}
const put=(s,v)=>{(s=="cards"?cards:recs).set(v.id,v);write(s,o=>o.put(v))};
const mine=()=>[...cards.values()].filter(c=>c.lang==lang);
const voices=id=>[...recs.values()].filter(r=>r.card==id&&!r.deleted);
const play=r=>new Audio(r.audio).play().catch(()=>alert("This device cannot play that recording."));
const dataURL=b=>new Promise(ok=>{const f=new FileReader();f.onload=()=>ok(f.result);f.readAsDataURL(b)});

function render(){
 $("#langs").replaceChildren(...Object.entries(LANGS).map(([k,n])=>btn(n,()=>{lang=k;idx=0;flip=false;score=[0,0];quiz=null;render()},k==lang?"on":"")));
 $("#tabs").replaceChildren(...["Learn","Listen","Record","Share"].map(t=>btn(t,()=>{stop();tab=t;flip=false;quiz=null;render()},t==tab?"on":"")));
 $("#view").replaceChildren(({Learn,Listen,Record,Share})[tab]());
}
const step=d=>{const n=mine().length;idx=(idx+d+n)%n;flip=false;render()};
function Learn(){
 const list=mine(),c=list[idx%=list.length],v=voices(c.id);
 return el("div",{},el("div",{className:"card"},el("div",{className:"m",textContent:`${c.cat} · ${idx+1} of ${list.length}`}),
  el("div",{className:"big",id:"face",textContent:flip?c.word:c.en}),el("div",{className:"m",textContent:flip?c.sound:""}),
  btn(flip?"Show English":"Show "+LANGS[c.lang],()=>{flip=!flip;render()},"p"),
  el("div",{className:"row"},...v.map(r=>btn("▶ "+r.who,()=>play(r)))),v.length?null:el("div",{className:"m",textContent:"No family recording yet. Add one under Record."})),
  el("div",{className:"row"},btn("← Back",()=>step(-1)),btn("Next →",()=>step(1))));
}
let quiz=null;
const shuffle=a=>a.map(x=>[Math.random(),x]).sort((p,q)=>p[0]-q[0]).map(p=>p[1]);
function Listen(){
 const have=mine().filter(c=>voices(c.id).length);
 if(!have.length)return el("div",{className:"card",textContent:"Record or import at least one voice in this language to start listening practice."});
 if(!quiz){const c=shuffle(have)[0],seen=new Set([c.en]);const others=shuffle(mine()).filter(o=>!seen.has(o.en)&&seen.add(o.en)).slice(0,3);quiz={c,r:shuffle(voices(c.id))[0],opts:shuffle([c,...others]),picked:null}}
 const q=quiz;
 return el("div",{className:"card"},btn("▶ Play voice",()=>play(q.r),"p"),el("p",{textContent:"What did you hear?"}),
  el("div",{className:"row"},...q.opts.map(o=>btn(o.en,()=>{if(q.picked)return;q.picked=o;score[1]++;if(o==q.c)score[0]++;render()}))),
  q.picked?el("p",{textContent:(q.picked==q.c?"Correct: ":"It was: ")+`${q.c.en} = ${q.c.word} (${q.r.who})`}):null,
  q.picked?btn("Next",()=>{quiz=null;render()}):null,el("div",{className:"m",textContent:`Score ${score[0]} of ${score[1]}`}));
}
function stop(){if(rec&&rec.state!="inactive")rec.stop()}
let sel=null;
function Record(){
 const list=mine();let c=cards.get(sel);if(!c||c.lang!=lang){c=list[0];sel=c.id}
 const pick=el("select",{id:"pick",onchange:e=>{sel=e.target.value;render()}},...list.map(o=>el("option",{value:o.id,textContent:`${o.en}: ${o.word}`,selected:o.id==c.id})));
 let who="";try{who=localStorage.getItem("who")||""}catch{}
 const name=el("input",{id:"who",value:who,placeholder:"e.g. Grandmother, Asmara accent",oninput:e=>{try{localStorage.setItem("who",e.target.value)}catch{}}});
 const save=async blob=>{const audio=await dataURL(blob);if(audio.length>MAX_AUDIO)return alert("That recording is too long. Keep it under about 30 seconds.");put("recs",{id:uid(),card:c.id,who:name.value.trim().slice(0,80)||"Family",audio});render();sync()};
 const mic=btn("● Start recording",async()=>{
  if(rec&&rec.state=="recording")return stop();
  try{const s=await navigator.mediaDevices.getUserMedia({audio:true});const type=["audio/mp4","audio/webm"].find(t=>MediaRecorder.isTypeSupported(t));
   const parts=[];rec=new MediaRecorder(s,type?{mimeType:type}:{});rec.ondataavailable=e=>parts.push(e.data);
   rec.onstop=()=>{s.getTracks().forEach(t=>t.stop());save(new Blob(parts,{type:rec.mimeType}))};rec.start();mic.textContent="■ Stop and save"}
  catch{alert("Microphone not available. Allow access, or choose an audio file below.")}},"p");
 const file=el("input",{type:"file",accept:"audio/*",id:"file",onchange:e=>e.target.files[0]&&save(e.target.files[0])});
 const field=(label,v,id)=>{const i=el("input",{value:v,id,maxLength:200});return[el("label",{},label,i),i]};
 const [we,w]=field("Spelling (correct it if needed)",c.word,"word"),[se,so]=field("How it sounds, in Latin letters",c.sound,"sound");
 const [ne,en]=field("New word or phrase: English","","newen"),[me,nw]=field("In "+LANGS[lang],"","neww");
 return el("div",{},el("div",{className:"card"},el("label",{},"Card",pick),el("label",{},"Who is speaking?",name),mic,el("label",{},"Or add a saved voice note",file),
  el("div",{},...voices(c.id).map(r=>el("div",{className:"row"},btn("▶ "+r.who,()=>play(r)),btn("Delete",()=>{if(confirm("Delete this recording from this device?")){put("recs",{id:r.id,deleted:true});quiz=null;render();sync()}}))))),
  el("div",{className:"card"},we,se,btn("Save spelling",()=>{if(!w.value.trim())return;put("cards",{...c,word:w.value.trim(),sound:so.value.trim(),updated:Date.now()});render();sync()})),
  el("div",{className:"card"},ne,me,btn("Add card",()=>{if(!en.value.trim()||!nw.value.trim())return alert("Fill in both boxes.");const n={id:lang+"-"+uid(),lang,cat:"Our family",en:en.value.trim(),word:nw.value.trim(),sound:"",updated:Date.now()};put("cards",n);sel=n.id;render();sync()})));
}
const pack=()=>JSON.stringify({app:"family-voices",version:1,cards:[...cards.values()].filter(c=>c.updated),recs:[...recs.values()].filter(r=>!r.deleted)});
function load(text){
 const p=JSON.parse(text);if(p.app!="family-voices"||!Array.isArray(p.cards)||!Array.isArray(p.recs))throw 0;
 let n=0,m=0;
 for(const c of p.cards){if(!LANGS[c.lang]||![c.id,c.en,c.word].every(x=>typeof x=="string"))continue;const old=cards.get(c.id);if(!old||c.updated>old.updated){put("cards",{id:c.id,lang:c.lang,cat:String(c.cat),en:c.en,word:c.word,sound:String(c.sound||""),updated:+c.updated||0});n++}}
 for(const r of p.recs){if(recs.has(r.id)||!cards.has(r.card)||typeof r.audio!="string"||!r.audio.startsWith("data:"))continue;put("recs",{id:String(r.id),card:r.card,who:String(r.who),audio:r.audio});m++}
 return `Added ${m} recordings and ${n} new or changed cards.`;
}
function Share(){
 const send=async()=>{const f=new File([pack()],"family-pack.json",{type:"application/json"});
  if(!confirm("This file contains your family's voices and names. Send it only to people who agreed to that. Continue?"))return;
  if(navigator.canShare?.({files:[f]})){try{return await navigator.share({files:[f]})}catch(e){if(e.name=="AbortError")return}}
  const a=el("a",{href:URL.createObjectURL(f),download:f.name});a.click()};
 const file=el("input",{type:"file",id:"import",accept:".json,application/json",onchange:async e=>{try{alert(load(await e.target.files[0].text()));render();sync()}catch{alert("That is not a Family Voices pack.")}}});
 return el("div",{},FamilySync(),el("div",{className:"card"},el("p",{textContent:"Send your recordings and cards to a relative, or add the pack they sent you. You can use Telegram, WhatsApp or email."}),btn("Send or save family pack",send,"p"),el("label",{},"Add a pack from a relative",file)));
}
(async()=>{db=await open();seed.forEach(c=>cards.set(c.id,c));(await all("cards")).forEach(c=>cards.set(c.id,c));(await all("recs")).forEach(r=>recs.set(r.id,r));render();
 if(!db)alert("This browser will not keep your recordings after you close the page.");
 addEventListener("online",sync);addEventListener("hashchange",fromLink);fromLink();sync();
 if("serviceWorker"in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("sw.js").catch(()=>{})})();
