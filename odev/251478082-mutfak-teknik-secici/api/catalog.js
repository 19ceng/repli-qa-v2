// GET /api/catalog — arayüz için katalog listesi ve istemci tarafı güvenli fallback klibi.
import { loadCatalog } from '../src/catalog.js';

export default function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.end(JSON.stringify(loadCatalog()));
}
