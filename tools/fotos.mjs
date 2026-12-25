// Capturas en headless. Uso: node tools/fotos.mjs [--movil] [--url http://…] escena[@segundos] …
// La escena es un número: 0 bolitas, 1 cuenta, 2 boya… 2.5 es a medio camino entre la 2 y la 3.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const args = process.argv.slice(2), movil = args.includes('--movil');
const url = args.includes('--url') ? args[args.indexOf('--url') + 1] : 'http://localhost:5210/';
const pedidas = args.filter((a) => /^\d/.test(a));
mkdirSync('pruebas', { recursive: true });
const b = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const c = await b.newContext(movil ? { viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 810 } });
await c.addInitScript(() => localStorage.setItem('tuya', '#ff6a1f'));
const p = await c.newPage();
p.on('pageerror', (e) => console.log('ERROR', e.message));
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 900)));
await p.goto(url + '?prueba');
await p.waitForFunction(() => window.bolitas?.listas >= 13, null, { timeout: 60000 });
for (const e of pedidas) {
  const [s, seg] = e.split('@');
  await p.evaluate((s) => window.bolitas.va(s), +s);
  await p.waitForTimeout((+seg || 3) * 1000);
  await p.screenshot({ path: `pruebas/${movil ? 'm' : 'e'}-${s}.jpg`, type: 'jpeg', quality: 82 });
}
console.log(await p.evaluate(() => new Promise((ok) => { let n = 0; const t = performance.now(); const f = () => { if (++n < 60) requestAnimationFrame(f); else ok(`${(60000 / (performance.now() - t)).toFixed(0)} cuadros/s`); }; f(); })));
await b.close();
