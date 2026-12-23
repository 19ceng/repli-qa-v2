// Builds catalog.json from the hand-curated clip list (kaynaklar.tsv), video
// metadata (videolar.tsv) and YouTube subtitle files fetched offline with yt-dlp.
// Subtitles are not committed; they are only read to fill each clip's transcript.
//
//   node tools/build_catalog.mjs <subtitle-dir> [<subtitle-dir> ...]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const here = new URL('.', import.meta.url);
const subDirs = process.argv.slice(2);
if (!subDirs.length) {
  console.error('usage: node tools/build_catalog.mjs <subtitle-dir> [...]');
  process.exit(2);
}

function readTsv(name) {
  const [head, ...rows] = readFileSync(new URL(name, here), 'utf8').trim().split('\n');
  const keys = head.split('\t');
  return rows.map((r) => Object.fromEntries(r.split('\t').map((v, i) => [keys[i], v])));
}

const toSec = (t) => t.split(':').reduce((acc, p) => acc * 60 + Number(p), 0);

function parseVtt(text) {
  const cues = [];
  for (const block of text.split(/\n\n+/)) {
    const lines = block.split('\n');
    const i = lines.findIndex((l) => l.includes('-->'));
    if (i < 0) continue;
    const [a, b] = lines[i].split('-->').map((s) => s.trim().split(' ')[0]);
    const body = lines
      .slice(i + 1)
      .map((l) => l.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    if (body.length) cues.push({ start: toSec(a), end: toSec(b), body });
  }
  return cues;
}

function transcriptFor(videoId, start, end) {
  for (const suffix of ['.en.vtt', '.en-orig.vtt', '.tr.vtt']) {
    for (const dir of subDirs) {
      const path = `${dir}/${videoId}${suffix}`;
      if (!existsSync(path)) continue;
      // Auto captions roll: each cue repeats the previous line, so keep each line once.
      const seen = new Set();
      const parts = [];
      for (const c of parseVtt(readFileSync(path, 'utf8'))) {
        if (c.end <= start || c.start >= end) continue;
        for (const line of c.body) {
          if (seen.has(line)) continue;
          seen.add(line);
          parts.push(line);
        }
      }
      const spoken = parts.filter((p) => !/^(\[[^\]]*\]|\b[a-z]\b|\s)+$/i.test(p));
      return spoken.length ? spoken.join(' ') : '[konuşma yok]';
    }
  }
  return null;
}

const videos = new Map(readTsv('videolar.tsv').map((v) => [v.video_id, v]));
const missing = [];
const allClips = readTsv('kaynaklar.tsv').map((r) => {
  const v = videos.get(r.video_id);
  if (!v) throw new Error(`no metadata for ${r.video_id}`);
  if (v.playable_in_embed !== 'True') throw new Error(`${r.video_id} cannot be embedded`);
  const start_s = Number(r.start_s);
  const end_s = Number(r.end_s);
  const transcript = transcriptFor(r.video_id, start_s, end_s) ?? (r.kind === 'bekleme' ? '[Konuşma yok.]' : null);
  if (!transcript) missing.push(`${r.clip_id} (${r.video_id})`);
  return {
    clip_id: r.clip_id,
    kind: r.kind,
    ...(r.then_clip_id ? { then_clip_id: r.then_clip_id } : {}),
    question: r.question,
    title: r.title,
    tags: r.tags.split(',').map((t) => t.trim()).filter(Boolean),
    video_id: r.video_id,
    source_url: `https://www.youtube.com/watch?v=${r.video_id}&t=${start_s}s`,
    source_title: v.source_title,
    channel: v.channel,
    start_s,
    end_s,
    transcript: transcript ?? '',
    verified_by: r.verified_by,
  };
});

if (missing.length) {
  console.error(`missing subtitles for: ${missing.join(', ')}`);
  process.exit(1);
}

const only = (kind) => {
  const rows = allClips.filter((c) => c.kind === kind);
  if (rows.length !== 1) throw new Error(`expected exactly one ${kind} row, got ${rows.length}`);
  return rows[0];
};
const waitClip = only('bekleme');
const attackClip = only('saldiri');
const clips = allClips.filter((c) => c.kind !== 'bekleme' && c.kind !== 'saldiri');
const fallback = clips.find((c) => c.kind === 'fallback');
const out = { fallback_clip_id: fallback.clip_id, wait_clip: waitClip, attack_clip: attackClip, clips };
writeFileSync(new URL('../catalog.json', here), JSON.stringify(out, null, 2) + '\n');
console.log(`catalog.json: ${clips.length} clips`);
