// Hoja de contactos del recorrido, en headless y con `npm run dev` en marcha.
// Uso: node tools/paradas.mjs salida.jpg ancho alto columnas [ids o números…]
import { chromium } from 'playwright-core';
import sharp from 'sharp';
const [sale, w, h, cols, ...cuales] = process.argv.slice(2), W = +w, H = +h, C = +cols;
const b = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const abre = async () => {
  const p = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: W < 700 })).newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text()) && console.log(m.type(), m.text().slice(0, 400)));
  await p.goto('http://localhost:5210/?prueba'); await p.waitForFunction(() => window.bolitas?.lista(0), null, { timeout: 30000 });
  return p;
};
const p0 = await abre(), ids = await p0.evaluate(() => [...bolitas.ESCENAS.map((e) => e.id), 'estudio']);
const l = cuales.length ? cuales.map((c) => (isNaN(c) ? ids.indexOf(c) : +c)) : ids.map((_, i) => i);
const ps = [p0, ...(l.length > 4 ? [await abre(), await abre()] : [])], tomas = [];
let n = 0;
await Promise.all(ps.map(async (p) => {
  while (n < l.length) {
    const k = n++, i = l[k];
    await p.evaluate(async (i) => { bolitas.va(i); for (const d of [0, 1, -1]) await bolitas.pide(i + d); bolitas.quieta(i); for (let t = 0; t < 130; t++) bolitas.avanza(1 / 40); await new Promise((ok) => setTimeout(ok, 750)); }, i);
    const s = await p.screenshot({ type: 'jpeg', quality: 88 });
    tomas[k] = await sharp(s).resize(Math.round(1900 / C)).jpeg({ quality: 88 }).toBuffer();
  }
}));
const m = await sharp(tomas[0]).metadata();
await sharp({ create: { width: m.width * C, height: m.height * Math.ceil(l.length / C), channels: 3, background: '#000' } }).composite(tomas.map((input, k) => ({ input, left: (k % C) * m.width, top: Math.floor(k / C) * m.height }))).jpeg({ quality: 86 }).toFile(sale);
console.log(l.map((i) => ids[i]).join(' '));
await b.close();
