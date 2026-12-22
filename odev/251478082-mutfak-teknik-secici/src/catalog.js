import { readFileSync } from 'node:fs';

let cached = null;
export function loadCatalog() {
  if (!cached) cached = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));
  return cached;
}
