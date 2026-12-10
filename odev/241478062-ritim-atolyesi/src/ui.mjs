import {decide} from './router.mjs';
import {loadQwen} from './qwen.mjs';
const catalog=await fetch('catalog.json').then(r=>r.json());
const el=id=>document.getElementById(id);
const archive=el('archive'), idle=el('idle');
let engine, timer, end=0, audible=false, generation=0;
el('enable').onclick=async()=>{
  el('enable').disabled=true;
  try {
    engine=await loadQwen(catalog,text=>el('modelState').textContent=text,el('weightFile').files[0]);
    el('modelState').textContent='Qwen hazır.';
  } catch(e){el('modelState').textContent=e.message;el('enable').disabled=false}
};
async function select(question,items) {
  if(!engine){
    if(location.hostname.endsWith('github.io')) throw Error('Model etkin değil');
    const r=await fetch('api/select',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({question}),signal:AbortSignal.timeout(2200)});
    if(!r.ok) throw Error();return r.json();
  }
  return engine(question);
}
function stop(){clearTimeout(timer);archive.pause();idle.pause()}
function waitLoop(){if(audible)idle.play().catch(()=>{});}
function finish(){archive.pause();clearTimeout(timer);waitLoop();el('status').textContent='ETÜT TAMAMLANDI'}
archive.ontimeupdate=()=>{if(!archive.paused && archive.currentTime>=end)finish()};
archive.onended=finish;
el('sound').onclick=()=>{
  audible=!audible;generation++;stop();
  el('sound').textContent=audible?'Sesi kapat':'Bekleme sesini aç';
  if(audible)waitLoop();
};
async function ask(e){
  e.preventDefault();const ticket=++generation;stop();audible=true;el('sound').textContent='Sesi kapat';
  waitLoop();el('status').textContent='SEÇİLİYOR';el('submit').disabled=true;
  try{
    const r=await decide(document.querySelector('input').value,catalog,select);
    if(ticket!==generation)return;
    const c=catalog.find(x=>x.clip_id===r.clip_id);
    el('title').textContent=c.title;el('transcript').textContent=c.transcript;
    el('bars').replaceChildren(...c.pattern.map(v=>{const i=document.createElement('i');i.style.height=(3+v*7)+'px';return i}));
    el('reason').textContent='Neden bu klip? '+r.reason;
    el('metrics').textContent=r.layer+' · '+r.latency_ms.toFixed(2)+' ms · '+c.start_s+'–'+c.end_s+' sn';
    el('source').href=c.source_url;el('source').hidden=false;
    idle.pause();end=c.end_s;archive.currentTime=c.start_s;
    await archive.play();if(ticket!==generation)return;
    el('status').textContent=r.fallback?'YARDIM KLİBİ':'ETÜT ÇALIYOR';
    timer=setTimeout(()=>{if(archive.currentTime>=end-.06)finish()},(end-archive.currentTime)*1000);
  }catch{el('status').textContent='Ses açılamadı. Yeniden dene.'}
  finally{el('submit').disabled=false}
}
document.querySelector('form').onsubmit=ask;
for(const button of document.querySelectorAll('#filters button'))button.onclick=()=>{
  document.querySelector('input').value=button.textContent;document.querySelector('form').requestSubmit();
};
