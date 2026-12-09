import {decide} from './router.mjs';
import {requestBody} from './selector.mjs';
const catalog=await fetch('catalog.json').then(r=>r.json());
const el=id=>document.getElementById(id);
const archive=el('archive'), idle=el('idle'), model='Qwen2.5-0.5B-Instruct-q4f32_1-MLC';
let engine, timer, end=0, audible=false, generation=0;
el('enable').onclick=async()=>{
  el('enable').disabled=true;
  try {
    if(!navigator.gpu) throw Error('WebGPU desteği gerekiyor.');
    const {CreateMLCEngine}=await import('https://esm.run/@mlc-ai/web-llm@0.2.80');
    engine=await CreateMLCEngine(model,{initProgressCallback:p=>el('modelState').textContent=p.text});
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
  const body=requestBody(question,items,model);
  const job=engine.chat.completions.create({...body,response_format:{
    type:'json_object',schema:JSON.stringify(body.response_format.json_schema.schema)}});
  let timeout;
  try {
    const result=await Promise.race([job,new Promise((_,reject)=>{timeout=setTimeout(()=>{
      engine.interruptGenerate();reject(Error('Süre doldu'));},2100)})]);
    return JSON.parse(result.choices[0].message.content);
  } finally {clearTimeout(timeout)}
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
