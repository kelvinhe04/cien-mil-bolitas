// Convierte los modelos de modelos/ (no se publican) en public/figuras/*.bin.
// Uso: npm run figuras [-- id id2]. La lista está en tools/figuras/lista.js.
import http from 'node:http';
import { createReadStream, mkdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { FIGURAS } from './figuras/lista.js';

const RAIZ = path.resolve(import.meta.dirname, '..');
const RUTAS = { '/three/': 'node_modules/three/', '/modelos/': 'modelos/', '/tools/': 'tools/figuras/' };
const TIPOS = { '.js': 'text/javascript', '.wasm': 'application/wasm' };
const PAGINA = `<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<script type="module">import { hornea } from '/tools/hornea.js'; window.hornea = hornea;</script>`;

const pedidas = process.argv.slice(2), cola = (pedidas.length ? pedidas : Object.keys(FIGURAS)).filter((id) => FIGURAS[id] || console.log('No existe', id));
mkdirSync(path.join(RAIZ, 'public/figuras'), { recursive: true });

const servidor = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (q.method === 'PUT' && /^\/sale\/[\w-]+$/.test(u)) {
    const partes = [];
    q.on('data', (d) => partes.push(d)).on('end', () => { writeFileSync(path.join(RAIZ, 'public/figuras', `${u.slice(6)}.bin`), Buffer.concat(partes)); r.end(); });
    return;
  }
  if (u === '/') { r.setHeader('content-type', 'text/html; charset=utf-8'); return r.end(PAGINA); }
  for (const k in RUTAS) if (u.startsWith(k)) {
    const base = path.join(RAIZ, RUTAS[k]), f = path.normalize(path.join(base, u.slice(k.length)));
    if (!f.startsWith(base)) break;
    try { r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] ?? 'application/octet-stream', 'content-length': statSync(f).size }); return createReadStream(f).pipe(r); } catch { break; }
  }
  r.writeHead(404); r.end();
});
await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
const nav = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
let mal = 0;
await Promise.all(Array.from({ length: Math.min(3, cola.length) }, async () => {
  let p;
  const abre = async () => { p = await nav.newPage(); await p.goto(`http://127.0.0.1:${servidor.address().port}/`); await p.waitForFunction(() => window.hornea); };
  await abre();
  while (cola.length) {
    const id = cola.shift();
    try { console.log(await p.evaluate((x) => window.hornea(x), id)); } catch (e) { mal++; console.log('MAL', id, e.message.slice(0, 300)); }
    await p.close(); if (cola.length) await abre(); // página nueva: suelta la memoria
  }
}));
await nav.close(); servidor.close();
process.exitCode = mal ? 1 : 0;
