import { cp, mkdir, readFile, copyFile, readdir, unlink, writeFile } from 'node:fs/promises';

const source = name => new URL('../' + name, import.meta.url);
const catalog = JSON.parse(await readFile(source('catalog.json'), 'utf8'));
await mkdir(source('public/media/'), { recursive: true });
await mkdir(source('public/src/'), { recursive: true });
const clips = new Set(catalog.map(record => record.clip_id + '.wav'));
for (const name of await readdir(source('public/media/'))) {
  if (/^(?:S\d{3}|FALLBACK)\.wav$/.test(name) && !clips.has(name)) {
    await unlink(source('public/media/' + name));
  }
}
for (const name of ['index.html', 'catalog.json', 'questions.json', 'README.md', 'eval_report.md', 'src/app.mjs', 'src/doctor.mjs', 'src/router.mjs']) {
  await copyFile(source(name), source('public/' + name));
}
for (const { audio_url } of catalog) {
  if (!/^\.\/media\/(?:S\d{3}|FALLBACK)\.wav$/.test(audio_url)) throw new Error('Geçersiz ses yolu');
  await cp(source(audio_url), source('public/' + audio_url.slice(2)));
}

if (process.argv.includes('--static')) {
  const html = await readFile(source('index.html'), 'utf8');
  await writeFile(source('public/index.html'), html.replace('<body>', '<body data-routing="local">'));
  await writeFile(source('public/.nojekyll'), '');
}
