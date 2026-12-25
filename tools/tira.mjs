// Tira de cuadros de la entrada o de una transición, avanzando el reloj a mano para que no dependa de la velocidad del equipo.
// Uso: node tools/tira.mjs entrada | node tools/tira.mjs 2 3   (de la escena 2 a la 3)
import { chromium } from 'playwright-core';
const [de, a] = process.argv.slice(2);
const b = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1200, height: 675 } })).newPage();
await p.addInitScript(() => { localStorage.setItem('tuya', '#ff6a1f'); const o = window.requestAnimationFrame.bind(window); window.__cola = []; window.__manual = false; window.requestAnimationFrame = (f) => (window.__manual ? window.__cola.push(f) : o(f)); window.__pasa = (ms) => { window.__t = (window.__t ?? performance.now()) + ms; const q = window.__cola; window.__cola = []; q.forEach((f) => f(window.__t)); }; });
p.on('pageerror', (e) => console.log('ERROR', e.message));
if (de === 'entrada') await p.addInitScript(() => { window.__manual = true; });
await p.goto('http://localhost:5210/?prueba');
await p.waitForFunction((n) => window.bolitas?.listas >= n, de === 'entrada' ? 0 : 13, { timeout: 40000 });
let n = 0;
const foto = () => p.screenshot({ path: `pruebas/t${de}-${n++}.jpg`, type: 'jpeg', quality: 80 });
const corre = async (seg) => { await p.evaluate((k) => { for (let i = 0; i < k; i++) window.__pasa(1000 / 60); }, Math.round(seg * 60)); await p.waitForTimeout(60); };
if (de === 'entrada') for (let i = 0; i < 8; i++) { await corre(0.32); await foto(); }
else {
  await p.evaluate((s) => window.bolitas.va(s), +de); await p.waitForTimeout(2600);
  await p.evaluate(() => { window.__manual = true; }); await p.waitForTimeout(60);
  for (let i = 0; i < 8; i++) { await p.evaluate((s) => window.bolitas.va(s), +de + ((a - de) * (i + 1)) / 8); await corre(0.4); await foto(); }
}
await b.close();
