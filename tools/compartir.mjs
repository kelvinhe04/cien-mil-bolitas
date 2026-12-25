// La imagen que sale al compartir el enlace (1200×630). Con `npm run dev` en marcha: node tools/compartir.mjs
import { chromium } from 'playwright-core';
import sharp from 'sharp';
const ids = ['armadura', 'milch', 'dragon', 'tigre', 'moai', 'nudo', 'mecha', 'astronauta'];
const b = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 600, height: 630 } }), tomas = [];
await p.goto('http://localhost:5210/?prueba#estudio');
await p.waitForFunction(() => window.bolitas?.lista(bolitas.ULTIMA), null, { timeout: 30000 });
await p.evaluate(() => { document.documentElement.classList.add('grabando'); bolitas.estudio.libre = true; });
for (const id of ids) {
  await p.evaluate(async (id) => {
    const e = bolitas.estudio;
    e.objeto = id; e.marca(); await e.rehace(true);
    for (let t = 0; t < 160; t++) bolitas.avanza(1 / 40);
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
  }, id);
  tomas.push(await sharp(await p.screenshot()).resize(300, 315).toBuffer());
}
await b.close();
await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#0b1238' } })
  .composite(tomas.map((input, i) => ({ input, left: (i % 4) * 300, top: Math.floor(i / 4) * 315 })))
  .jpeg({ quality: 88, mozjpeg: true }).toFile('public/img/compartir.jpg');
