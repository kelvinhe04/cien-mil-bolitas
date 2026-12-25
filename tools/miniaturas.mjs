// Las miniaturas de la galería: cada figura, en el estudio y sobre su fondo. Con `npm run dev` en marcha: node tools/miniaturas.mjs [ids…]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
mkdirSync('public/img/figuras', { recursive: true });
const b = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const abre = async () => {
  const p = await b.newPage({ viewport: { width: 560, height: 560 } });
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.goto('http://localhost:5210/?prueba#estudio');
  await p.waitForFunction(() => window.bolitas?.lista(bolitas.ULTIMA), null, { timeout: 30000 });
  await p.evaluate(() => { document.documentElement.classList.add('grabando'); bolitas.estudio.libre = true; });
  return p;
};
const ps = await Promise.all([abre(), abre(), abre()]);
const ids = process.argv.length > 2 ? process.argv.slice(2) : await ps[0].evaluate(async () => (await import('/src/figuras.ts')).FIGURAS.map((f) => f.id));
let n = 0;
await Promise.all(ps.map(async (p) => {
  while (n < ids.length) {
    const id = ids[n++];
    await p.evaluate(async (id) => {
      const e = bolitas.estudio;
      e.objeto = id; e.marca(); await e.rehace(true);
      for (let t = 0; t < 150; t++) bolitas.avanza(1 / 40);
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    }, id);
    await sharp(await p.screenshot()).extract({ left: 30, top: 30, width: 500, height: 500 }).resize(160).webp({ quality: 80 }).toFile(`public/img/figuras/${id}.webp`);
  }
}));
await b.close();
console.log(ids.length, 'miniaturas');
