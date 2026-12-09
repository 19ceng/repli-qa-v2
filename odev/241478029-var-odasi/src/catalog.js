// catalog.json yükleyici. Vercel fonksiyonunda çalışma dizini proje köküdür (process.cwd()),
// yerelde ve testlerde dosyanın yanındaki konum kullanılır.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

let cached = null;

export function loadCatalog() {
  if (cached) return cached;
  const candidates = [fileURLToPath(new URL('../catalog.json', import.meta.url)), join(process.cwd(), 'catalog.json')];
  const file = candidates.find((p) => existsSync(p));
  if (!file) throw new Error(`catalog.json bulunamadı: ${candidates.join(', ')}`);
  cached = JSON.parse(readFileSync(file, 'utf8'));
  return cached;
}
