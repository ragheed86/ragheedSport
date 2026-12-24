// Small static server for trying a build locally: BASE_PATH=/x node scripts/serve.mjs [port]. ROOT picks another folder than out.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const root = process.env.ROOT ?? 'out', base = process.env.BASE_PATH ?? '', port = +(process.argv[2] ?? 3120), T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml' };
createServer(async (q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (!p.startsWith(base)) { r.writeHead(404).end(); return; } p = normalize(p.slice(base.length) || '/'); if (p.includes('..')) { r.writeHead(400).end(); return; }
  let f = join(root, p); try { if ((await stat(f)).isDirectory()) { if (!p.endsWith('/')) { r.writeHead(301, { location: base + p + '/' }).end(); return; } f = join(f, 'index.html'); } r.writeHead(200, { 'content-type': T[extname(f)] ?? 'application/octet-stream' }).end(await readFile(f)); } catch { r.writeHead(404, { 'content-type': 'text/html' }).end(await readFile(join(root, '404.html')).catch(() => '404')); }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}${base}/`));
