export function requestBody(question,catalog,model) {
  const choices=catalog.map(({clip_id,title,tags})=>({clip_id,title,tags}));
  const schema={type:'object',properties:{clip_id:{type:'string',enum:choices.map(c=>c.clip_id)}},
    required:['clip_id'],additionalProperties:false};
  return {model,temperature:0,max_tokens:30,messages:[{role:'user',content:JSON.stringify({question,catalog:choices})}],
    response_format:{type:'json_schema',json_schema:{name:'selection',strict:true,schema}}};
}
export async function openRouter(question,catalog,onUsage=()=>{}) {
  if (!process.env.OPENROUTER_API_KEY) throw Error('Model anahtarı tanımlı değil');
  const payload=requestBody(question,catalog,process.env.OPENROUTER_MODEL||'openrouter/free');
  const res=await fetch('https://openrouter.ai/api/v1/chat/completions',{
    method:'POST',headers:{Authorization:'Bearer '+process.env.OPENROUTER_API_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({...payload,provider:{require_parameters:true}}),signal:AbortSignal.timeout(1900)});
  if (!res.ok) throw Error('Servis yanıtı '+res.status);
  const data=await res.json();
  onUsage(data.usage);
  return JSON.parse(data.choices[0].message.content);
}
