export function selectClip(decision, catalog) {
  return catalog.find(({ clip_id }) => clip_id === decision?.clip_id)
    ?? catalog.find(({ clip_id }) => clip_id === 'fallback');
}
