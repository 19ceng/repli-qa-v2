import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import handler from '../api/decide.mjs';

const types = { html: 'text/html; charset=utf-8', mjs: 'text/javascript; charset=utf-8', json: 'application/json', wav: 'audio/wav', md: 'text/plain; charset=utf-8' };
const catalog = JSON.parse(await readFile(new URL('../catalog.json', import.meta.url), 'utf8'));
const media = new Set(catalog.map(clip => clip.audio_url.slice(1)));
const port = Number(process.env.PORT ?? 3158);
createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path === '/api/decide') {
    try {
      let input = '';
      for await (const chunk of req) {
        input += chunk;
        if (input.length > 4096) return res.writeHead(413).end();
      }
      req.body = JSON.parse(input || '{}');
      return await handler(req, {
        status(code) { res.statusCode = code; return this; },
        json(body) { res.setHeader('Content-Type', types.json); res.end(JSON.stringify(body)); },
      });
    } catch {
      return res.writeHead(400).end();
    }
  }
  const file = path === '/' ? '/index.html' : path;
  if (!/^\/(?:index\.html|catalog\.json|questions\.json|README\.md|src\/(?:app|doctor|router)\.mjs|media\/(?:S\d{3}|FALLBACK)\.wav)$/.test(file)) {
    return res.writeHead(404).end();
  }
  if (file.startsWith('/media/') && !media.has(file)) return res.writeHead(404).end();
  try {
    const bytes = await readFile(new URL('..' + file, import.meta.url));
    res.writeHead(200, { 'Content-Type': types[file.split('.').pop()] }).end(bytes);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, '127.0.0.1', () => console.log('Bebek · http://127.0.0.1:' + port));
