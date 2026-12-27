// Tiny local static server for testing family-preview/ with clean /v1/ routes & gzip
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4174);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

http.createServer((req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';

  let full = path.resolve(ROOT, '.' + rel);
  if (!full.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  // Redirect bare /v1 -> /v1/ so relative ../vendor paths resolve identically to GitHub Pages / Cloudflare Pages!
  if (fs.existsSync(full) && fs.statSync(full).isDirectory()) {
    res.writeHead(301, { Location: url.pathname + '/' + url.search });
    res.end();
    return;
  }

  if (!fs.existsSync(full)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const ext = path.extname(full).toLowerCase();
  const raw = fs.readFileSync(full);
  const acceptsGzip = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  const body = acceptsGzip ? zlib.gzipSync(raw, { level: 6 }) : raw;
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
  };
  if (acceptsGzip) headers['Content-Encoding'] = 'gzip';
  res.writeHead(200, headers);
  res.end(body);
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Family 3D Preview running at http://127.0.0.1:${PORT}/alabaster-greige-charcoal-k7m4/`);
});
