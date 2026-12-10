import {readFile,writeFile} from 'node:fs/promises';
import {decide} from './src/router.mjs';
import {openRouter} from './src/selector.mjs';
const read=async path=>JSON.parse(await readFile(new URL(path,import.meta.url)));
const catalog=await read('./catalog.json'), cases=await read('./tests/golden_eval.json');
const lines=['# Ritim Atölyesi · değerlendirme','',cases.length+' soru. Tek süreçte yönlendirme süresi ölçüldü. Sesin indirilmesi ve çalma süresi hariçtir.','',
'| Yönlendirici | Top-1 | Geçersiz ID | Fallback | Keyword / LLM / fallback | Ort. ms | p95 ms | Token/soru | USD/soru |',
'|---|---:|---:|---:|---|---:|---:|---:|---:|'];
const notes=[];
for(const hybrid of [false,true]){
  let tokens=0,cost=0,missingCost=false,missingTokens=false,calls=0,correct=0,invalid=0;
  const layers={keyword:0,llm:0,fallback:0},times=[],errors=[];
  const select=async(q,c)=>{if(process.env.OPENROUTER_API_KEY)calls++;
    return openRouter(q,c,u=>{if(Number.isFinite(u?.total_tokens))tokens+=u.total_tokens;else missingTokens=true;
      if(Number.isFinite(u?.cost))cost+=u.cost;else missingCost=true})};
  for(const c of cases){
    const r=await decide(c.question,catalog,hybrid?select:null);
    times.push(r.latency_ms);layers[r.layer]++;
    if(r.clip_id===c.expected_clip_id)correct++;else errors.push(c.question+' → '+r.clip_id+' (beklenen '+c.expected_clip_id+')');
    if(!catalog.some(x=>x.clip_id===r.clip_id))invalid++;
  }
  times.sort((a,b)=>a-b);
  const n=cases.length,pct=k=>(100*k/n).toFixed(1)+'%', name=hybrid?'JEV hibrit':'Anahtar kelime';
  lines.push('| '+[name,pct(correct),pct(invalid),pct(layers.fallback),Object.values(layers).map(pct).join(' / '),
    (times.reduce((a,b)=>a+b,0)/n).toFixed(3),times[Math.ceil(.95*n)-1].toFixed(3),missingTokens?'bilinmiyor':(tokens/n).toFixed(2),
    missingCost?'bilinmiyor':(cost/n).toFixed(6)].join(' | ')+' |');
  notes.push('## '+name,'','Gönderilen API isteği: '+calls+'.','',...errors.map(e=>'- '+e),'');
}
lines.push('','Bu koşuda '+(process.env.OPENROUTER_API_KEY?'sunucu seçicisi etkin.':'API anahtarı tanımlı değildi. Hibrit sütunu modelin erişilemediği koşulu ölçer. Sıfır token ve maliyet gönderilen API isteği olmamasından kaynaklanır.'),'',...notes);
try {
  const comparison=await readFile(new URL('./model_comparison.md',import.meta.url),'utf8');
  lines.push('',comparison);
} catch(e) { if(e.code!=='ENOENT')throw e }
await writeFile(new URL('./eval_report.md',import.meta.url),lines.join('\n'));
console.log(lines.slice(0,8).join('\n'));
