// Wllama runs the GGUF on the user's CPU. Selection is constrained at decoding time.
const base='https://cdn.jsdelivr.net/npm/@wllama/wllama@2.3.7/esm/';
const weights='https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf';
export async function loadQwen(catalog,onStatus,file){
  const {Wllama}=await import(base+'index.js');
  const engine=new Wllama({'single-thread/wllama.wasm':base+'single-thread/wllama.wasm'});
  const options={n_ctx:2048,n_threads:1};
  if(file)await engine.loadModel([file],options);
  else await engine.loadModelFromUrl(weights,{...options,useCache:true,
    progressCallback:({loaded,total})=>onStatus('Model indiriliyor · '+Math.round(loaded/(total||1)*100)+'%')});
  const choices=catalog.map(({clip_id,title,tags})=>({clip_id,title,tags}));
  const grammar='root ::= '+choices.map(c=>JSON.stringify(c.clip_id)).join(' | ');
  function prompt(question){
    return '<|im_start|>user\n'+JSON.stringify({catalog:choices,question})+'<|im_end|>\n<|im_start|>assistant\n';
  }
  onStatus('Katalog model belleğine alınıyor…');
  await engine.createCompletion(prompt(''),{nPredict:1,useCache:true,sampling:{temp:0,grammar}});
  let pending=false;
  return async question=>{
    if(pending)throw Error('Model meşgul');
    pending=true;
    const signal=AbortSignal.timeout(2100);
    const inference=engine.createCompletion(prompt(question),{nPredict:16,useCache:true,
      sampling:{temp:0,grammar},abortSignal:signal}).finally(()=>{pending=false});
    const id=await Promise.race([inference,new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('Süre doldu')),{once:true}))]);
    return {clip_id:id.trim()};
  };
}
