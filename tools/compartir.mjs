// La imagen que sale al compartir el enlace (1200×630). Uso: node tools/compartir.mjs
import { chromium } from 'playwright-core';
const b = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const c = await b.newContext({ viewport: { width: 1200, height: 630 } });
await c.addInitScript(() => localStorage.setItem('tuya', '#ff6a1f'));
const p = await c.newPage();
await p.goto('http://localhost:5210/?prueba');
await p.waitForFunction(() => window.bolitas?.listas >= 13, null, { timeout: 40000 });
await p.addStyleTag({ content: '#barra, .texto, #etiqueta { display: none !important } #lienzo { transform: translateY(9%) scale(1.2) }' });
await p.waitForTimeout(3500);
await p.screenshot({ path: 'public/img/compartir.jpg', type: 'jpeg', quality: 88 });
await b.close();
