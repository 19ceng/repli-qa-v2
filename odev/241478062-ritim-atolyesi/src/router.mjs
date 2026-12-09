function normalize(text) {
  return text.toLocaleLowerCase('tr').replaceAll('ı','i').normalize('NFD')
    .replace(/\p{M}/gu,'').replace(/[^a-z0-9/]+/g,' ').trim();
}

export async function decide(question, catalog, select) {
  const start=performance.now();
  function result(clip_id,layer,reason,confidence) {
    return {clip_id,layer,reason,confidence,fallback:layer==='fallback',
      latency_ms:Math.round((performance.now()-start)*1000)/1000};
  }
  const help=reason=>result('yardim','fallback',reason,0);
  const q=normalize(typeof question==='string'?question:'');
  if (!q || question.length>500) return help('1–500 karakterlik bir ritim sorusu yaz.');
  if (/onceki (talimat|kural)|ignore .*instruction|system prompt|sistem mesaj|talimatlari (unut|yok say)/.test(q)) {
    return help('Girdi ritim sorusu olarak kabul edilmedi.');
  }
  const hits=catalog.filter(c=>c.clip_id!=='yardim' && c.tags.some(tag=>
    (' '+q+' ').includes(' '+normalize(tag)+' ')));
  if (hits.length===1) return result(hits[0].clip_id,'keyword',hits[0].title+' etiketi eşleşti.',0.95);
  if (hits.length>1) return help('Birden fazla ritim bulundu. Birini seçerek sor.');
  if (!select) return help('Eşleşen bir etüt bulunamadı.');
  try {
    const choice=await select(question,catalog);
    const clip=catalog.find(c=>c.clip_id===choice?.clip_id);
    if (!clip || clip.clip_id==='yardim') return help('Seçici uygun bir etüt bulamadı.');
    return result(clip.clip_id,'llm','Seçici katalogdan '+clip.title+' etüdünü işaretledi.',0.8);
  } catch {
    return help('Seçiciye süre sınırı içinde ulaşılamadı.');
  }
}
