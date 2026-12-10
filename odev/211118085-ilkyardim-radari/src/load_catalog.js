// catalog.json (damıtılmış) varsa onu, yoksa tohum listesini (yalnızca id/title/tags) yükler.
// Yol, çalışma dizinine (cwd) değil bu dosyanın konumuna göre çözülür: Vercel'de cwd farklıdır.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PROJECT_ROOT = fileURLToPath(new URL('..', import.meta.url));

export function loadCatalog(root = PROJECT_ROOT, { forceRoot = false } = {}) {
  const roots = forceRoot ? [root] : [...new Set([root, PROJECT_ROOT, process.cwd()])];
  for (const r of roots) {
    const p = join(r, 'catalog.json');
    if (existsSync(p)) return { catalog: JSON.parse(readFileSync(p, 'utf8')), source: 'catalog.json' };
  }
  for (const r of roots) {
    const p = join(r, 'tools', 'catalog_seed.json');
    if (existsSync(p)) {
      const seed = JSON.parse(readFileSync(p, 'utf8')).clips;
      return {
        catalog: seed.map(({ clip_id, title, tags, fallback }) => ({ clip_id, title, tags, ...(fallback ? { fallback } : {}) })),
        source: 'tools/catalog_seed.json',
      };
    }
  }
  throw new Error(`katalog bulunamadı (${roots.join(', ')})`);
}
