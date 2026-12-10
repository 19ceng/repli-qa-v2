// catalog.json (damıtılmış) varsa onu, yoksa tohum listesini (yalnızca id/title/tags) yükler.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export function loadCatalog(root = process.cwd()) {
  const p = join(root, 'catalog.json');
  if (existsSync(p)) return { catalog: JSON.parse(readFileSync(p, 'utf8')), source: 'catalog.json' };
  const seed = JSON.parse(readFileSync(join(root, 'tools', 'catalog_seed.json'), 'utf8')).clips;
  return {
    catalog: seed.map(({ clip_id, title, tags, fallback }) => ({ clip_id, title, tags, ...(fallback ? { fallback } : {}) })),
    source: 'tools/catalog_seed.json',
  };
}
