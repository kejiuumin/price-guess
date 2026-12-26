// 내 컴퓨터에서 미리 보기: npm start
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
const root = resolve(fileURLToPath(new URL('../dist/', import.meta.url)));
const type = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.xml': 'application/xml', '.txt': 'text/plain' };
const port = Number(process.env.PORT ?? 5178);
createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = resolve(root, '.' + (path.endsWith('/') ? path + 'index.html' : path));
    const t = type[extname(file)];
    if (!t || !file.startsWith(root + sep)) throw 0;
    const body = await readFile(file);
    // GitHub Pages처럼 글은 압축해서 보낸다. 그래야 속도를 잰 값이 실제와 비슷하다
    const zip = /text|json|xml/.test(t) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
    res.writeHead(200, { 'content-type': t + '; charset=utf-8', 'x-content-type-options': 'nosniff', ...(zip && { 'content-encoding': 'gzip' }) }).end(zip ? gzipSync(body) : body);
  } catch { res.writeHead(404).end('not found'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
