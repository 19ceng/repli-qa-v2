export async function decide(question, catalog, select) {
  if (!question.trim()) return {clip_id:'yardim',fallback:true};
  const selected=await select(question,catalog);
  if (!catalog.some(c=>c.clip_id===selected?.clip_id)) return {clip_id:'yardim',fallback:true};
  return selected;
}
