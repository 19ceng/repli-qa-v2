// Teslimden önce: node scripts/check_catalog.js --strict
// Yer tutucu (TODO) kalan klipleri listeler. --strict ise bir tane bile varsa hata kodu döner.
import { readFileSync } from 'node:fs';
import { youtubeId } from '../src/embed.js';

const catalog = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
const strict = process.argv.includes('--strict');
const problems = [];
for (const c of catalog) {
  const why = [];
  const id = youtubeId(c.source_url);
  if (!id || !/^[\w-]{11}$/.test(id)) why.push('source_url gerçek bir YouTube linki değil');
  if (/TODO/i.test(c.transcript)) why.push('transcript boş (TODO)');
  if (!c.verified) why.push('verified:false (elle kontrol edilmedi)');
  const d = c.end_s - c.start_s;
  if (d < 10 || d > 60) why.push(`süre ${d} sn`);
  if (why.length) problems.push(`${c.clip_id}: ${why.join('; ')}`);
}
console.log(`${catalog.length - problems.length}/${catalog.length} klip hazır.`);
problems.forEach((p) => console.log(' - ' + p));
if (strict && problems.length) process.exit(1);
