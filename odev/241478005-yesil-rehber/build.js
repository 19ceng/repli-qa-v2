import { copyFile, cp, mkdir } from 'node:fs/promises';

const root = new URL('./', import.meta.url);
const dist = new URL('dist/', root);
await mkdir(new URL('media/', dist), { recursive: true });
await cp(new URL('public/', root), dist, { recursive: true });
await copyFile(new URL('catalog.json', root), new URL('catalog.json', dist));
await copyFile(new URL('media/fallback.mp4', root), new URL('media/fallback.mp4', dist));
