// Gömme oynatıcı URL'i: indirme yok, yalnızca start/end parametreli embed.
export function youtubeId(url) {
  try {
    const u = new URL(url);
    if (u.hostname === 'youtu.be') return u.pathname.slice(1) || null;
    if (/(^|\.)youtube\.com$/.test(u.hostname)) {
      const v = u.searchParams.get('v');
      if (v) return v;
      const m = u.pathname.match(/^\/(embed|shorts)\/([\w-]{11})/);
      if (m) return m[2];
    }
  } catch { /* geçersiz URL */ }
  return null;
}

/** Geçerli 11 karakterlik video id yoksa (ör. TODO yer tutucu) null döner. */
export function embedUrl(clip) {
  const id = youtubeId(clip.source_url);
  if (!id || !/^[\w-]{11}$/.test(id)) return null;
  const p = new URLSearchParams({ start: String(clip.start_s), end: String(clip.end_s), autoplay: '1', rel: '0' });
  return `https://www.youtube.com/embed/${id}?${p}`;
}
