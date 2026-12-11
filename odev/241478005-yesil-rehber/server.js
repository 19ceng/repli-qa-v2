import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import decision from './api/decision.js';

const host = '127.0.0.1';
const port = Number(process.env.PORT || 3000);
const types = new Map([
  ['html', 'text/html; charset=utf-8'], ['js', 'text/javascript; charset=utf-8'],
  ['css', 'text/css; charset=utf-8'], ['json', 'application/json; charset=utf-8'],
  ['jpg', 'image/jpeg'], ['mp4', 'video/mp4'],
]);

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://${host}:${port}`);
    if (url.pathname === '/api/decision') {
      const body = ['GET', 'HEAD'].includes(request.method) ? {} : { body: Readable.toWeb(request), duplex: 'half' };
      const result = await decision.fetch(new Request(url, { method: request.method, headers: request.headers, ...body }));
      response.writeHead(result.status, Object.fromEntries(result.headers));
      response.end(Buffer.from(await result.arrayBuffer()));
      return;
    }
    if (!['GET', 'HEAD'].includes(request.method)) return response.writeHead(405).end();
    const path = url.pathname === '/' ? '/index.html' : url.pathname;
    if (!/^\/(?:media\/)?[a-z][a-z0-9.-]*\.(?:html|css|js|json|jpg|mp4)$/i.test(path)) return response.writeHead(404).end();
    const type = types.get(path.split('.').at(-1));
    const data = await readFile(new URL(`./dist${path}`, import.meta.url));
    const headers = { 'Content-Type': type, 'Content-Length': data.length, 'Accept-Ranges': 'bytes' };
    const range = request.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    const send = (status, bytes) => response.writeHead(status, headers).end(request.method === 'HEAD' ? undefined : bytes);
    if (!range) return send(200, data);
    const start = Number(range[1]);
    const end = range[2] ? Math.min(Number(range[2]), data.length - 1) : data.length - 1;
    if (start > end) return response.writeHead(416, { 'Content-Range': `bytes */${data.length}` }).end();
    headers['Content-Range'] = `bytes ${start}-${end}/${data.length}`;
    headers['Content-Length'] = end - start + 1;
    return send(206, data.subarray(start, end + 1));
  } catch (error) {
    if (!response.headersSent) response.writeHead(error.code === 'ENOENT' ? 404 : 500);
    response.end();
  }
});
server.listen(port, host, () => console.info(`Yeşil Rehber http://${host}:${port}`));
