import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { handleCatalog, handleRoute } from './http.mjs';

const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.mjs', ['app.mjs', 'text/javascript; charset=utf-8']],
  ['/media/fallback.webm', ['media/fallback.webm', 'video/webm']],
  ['/demo.webm', ['demo.webm', 'video/webm']]
]);
const handlers = new Map([['/api/route', handleRoute], ['/api/catalog', handleCatalog]]);
const port = Number(process.env.PORT ?? 3000);

createServer(async (incoming, outgoing) => {
  try {
    const url = new URL(incoming.url, `http://127.0.0.1:${port}`);
    const handler = handlers.get(url.pathname);
    if (handler) {
      const body = ['GET', 'HEAD'].includes(incoming.method) ? undefined : Readable.toWeb(incoming);
      const request = new Request(url, {
        method: incoming.method, headers: incoming.headers, body, duplex: 'half'
      });
      const response = await handler(request);
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(Buffer.from(await response.arrayBuffer()));
      return;
    }

    const asset = assets.get(url.pathname);
    if (!asset || !['GET', 'HEAD'].includes(incoming.method)) {
      outgoing.writeHead(404).end('Bulunamadı');
      return;
    }
    const [name, mediaType] = asset;
    const bytes = await readFile(new URL(`../public/${name}`, import.meta.url));
    outgoing.writeHead(200, { 'Content-Type': mediaType, 'Content-Length': bytes.length })
      .end(incoming.method === 'HEAD' ? undefined : bytes);
  } catch (error) {
    if (!outgoing.headersSent) {
      outgoing.writeHead(error.code === 'ENOENT' ? 404 : 500);
    }
    outgoing.end('İstek tamamlanamadı.');
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Mutfak Teknikleri: http://127.0.0.1:${port}`);
});
