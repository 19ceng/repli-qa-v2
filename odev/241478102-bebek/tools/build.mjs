import { cp, mkdir, readFile, copyFile } from 'node:fs/promises';

const source = name => new URL('../' + name, import.meta.url);
const catalog = JSON.parse(await readFile(source('catalog.json'), 'utf8'));
await mkdir(source('public/media/'), { recursive: true });
await mkdir(source('public/src/'), { recursive: true });
for (const name of ['index.html', 'catalog.json', 'README.md', 'eval_report.md', 'src/app.mjs', 'src/doctor.mjs']) {
  await copyFile(source(name), source('public/' + name));
}
for (const { audio_url } of catalog) {
  if (!/^\.\/media\/(?:S\d{3}|FALLBACK)\.wav$/.test(audio_url)) throw new Error('Geçersiz ses yolu');
  await cp(source(audio_url), source('public/' + audio_url.slice(2)));
}
