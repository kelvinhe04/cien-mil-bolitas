// Prueba el estudio de punta a punta, siempre en headless. Uso: npm run probar [-- url] [-- parte]
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import sharp from 'sharp';
const args = process.argv.slice(2), url = args.find((a) => a.startsWith('http')) ?? 'http://localhost:5210/';
const partes = args.filter((a) => !a.startsWith('http'));
mkdirSync('pruebas', { recursive: true });
const b = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
let mal = 0;
const ve = (ok, que) => { if (!ok) mal++; console.log(ok ? 'bien ' : 'MAL  ', que); };

async function abre(o = {}, hash = '') {
  const c = await b.newContext({ viewport: { width: 1360, height: 800 }, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write', 'camera'], ...o });
  await c.addInitScript(() => { if (!localStorage.getItem('tuya')) localStorage.setItem('tuya', '#2aa8ff'); });
  const p = await c.newPage();
  p.on('pageerror', (e) => { mal++; console.log('ERROR', e.message); });
  p.on('console', (m) => m.type() === 'error' && (mal++, console.log('consola', m.text().slice(0, 300), m.location().url)));
  await p.goto(`${url}?prueba${hash}`);
  await p.waitForFunction(() => window.bolitas?.listas >= 13, null, { timeout: 40000 });
  return p;
}
const est = (p, x) => p.evaluate(`(() => { const e = bolitas.estudio; return ${x}; })()`);
const foto = (p, n) => p.screenshot({ path: `pruebas/p-${n}.jpg`, type: 'jpeg', quality: 82 });
const entra = async (p) => { await p.click('#ir'); await p.waitForTimeout(2600); };

const pruebas = {
  async palabra() {
    const p = await abre(); await entra(p);
    ve(await p.isVisible('#panel h2'), 'se ve el panel');
    ve(!(await est(p, 'e.forma.ancla === null')), '«hola» deja sitio a la tuya');
    await p.fill('#palabra', 'feliz navidad a todos'); await p.waitForTimeout(2600); await foto(p, 'palabra');
    ve(await est(p, 'e.forma.ancla !== null && e.forma.alto > 1.5'), 'el texto largo se parte en renglones');
    await p.fill('#palabra', 'mira'); await p.waitForTimeout(700);
    ve(await est(p, 'e.forma.ancla === null'), 'sin «o», la tuya da vueltas');
    ve((await p.textContent('#nota-o')).includes('alrededor'), 'y el texto lo explica');
    await p.fill('#palabra', ''); await p.waitForTimeout(700);
    await p.fill('#palabra', 'Año nuevo'); await p.locator('#paletas input[value=feria]').check(); await p.locator('#fondos input[value=papel]').check();
    await p.waitForTimeout(2300); await foto(p, 'feria');
    ve(await p.evaluate(() => document.documentElement.classList.contains('dia')), 'fondo claro, letras oscuras');
    await p.click('#soltar'); await p.waitForTimeout(1700); await foto(p, 'soltar');
    await p.click('#soltar'); await p.waitForTimeout(300); await p.click('#sacudir'); await p.waitForTimeout(260); await foto(p, 'sacudir');
    await p.focus('#t-palabra'); await p.keyboard.press('ArrowRight');
    ve((await p.getAttribute('#t-foto', 'aria-selected')) === 'true', 'las pestañas van con flechas');
  },
  async foto() {
    const p = await abre(); await entra(p);
    await p.click('#t-foto'); await p.waitForTimeout(2600); await foto(p, 'cuadro');
    // Una foto con transparencia.
    const png = await sharp({ create: { width: 900, height: 700, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: Buffer.from('<svg width="900" height="700"><defs><linearGradient id="g" x2="1"><stop stop-color="#ff3d6e"/><stop offset="1" stop-color="#3d7bff"/></linearGradient></defs><path d="M450 640C100 400 60 250 150 140c90-100 230-70 300 50 70-120 210-150 300-50 90 110 50 260-300 500z" fill="url(#g)"/></svg>') }]).png().toBuffer();
    await p.setInputFiles('#foto', { name: 'corazon.png', mimeType: 'image/png', buffer: png }); await p.waitForTimeout(2600); await foto(p, 'foto');
    ve(await est(p, "e.paleta === 'foto' && e.modo === 'foto'"), 'la foto entra con sus colores');
    await p.locator('#tamano').fill('1'); await p.waitForTimeout(2200); await foto(p, 'foto-gruesa');
    await p.setInputFiles('#foto', { name: 'nota.txt', mimeType: 'text/plain', buffer: Buffer.from('hola') }); await p.waitForTimeout(300);
    ve((await p.textContent('#aviso')).includes('no sirve'), 'un archivo que no es imagen da un aviso claro');
    await p.click('#camara'); await p.waitForTimeout(2600); await foto(p, 'camara');
    ve((await p.textContent('#camara')) === 'Apagar la cámara', 'la cámara se enciende');
    await p.click('#camara'); await p.waitForTimeout(500);
    ve(await est(p, 'e.vivo === null'), 'y se apaga');
  },
  async dibujo() {
    const p = await abre(); await entra(p);
    await p.click('#t-dibujo'); await p.waitForTimeout(2300); await foto(p, 'hoja');
    const trazo = async (pts) => { await p.mouse.move(...pts[0]); await p.mouse.down(); for (const q of pts.slice(1)) await p.mouse.move(...q, { steps: 8 }); await p.mouse.up(); };
    const aro = (x, y, r) => Array.from({ length: 25 }, (_, i) => [x + r * Math.cos(i / 24 * 6.283), y + r * Math.sin(i / 24 * 6.283)]);
    await p.locator('#lapices input').nth(2).check(); await trazo(aro(880, 360, 190));
    await p.locator('#lapices input').nth(3).check(); await trazo(aro(810, 310, 22)); await trazo(aro(950, 310, 22));
    await p.locator('#lapices input').nth(1).check(); await trazo([[780, 420], [830, 470], [880, 482], [930, 470], [980, 420]]);
    await p.waitForTimeout(1500); await foto(p, 'dibujo');
    ve(await est(p, 'e.trazos.length === 4 && e.usadas > 5000 && e.usadas < 100000'), `cuatro trazos, ${await est(p, 'e.usadas')} bolitas`);
    await p.click('#enlace'); await p.waitForTimeout(300);
    const l = await p.evaluate(() => navigator.clipboard.readText());
    ve(l.includes('#e='), `enlace del dibujo: ${l.length} letras`);
    const p2 = await abre({}, l.slice(l.indexOf('#'))); await p2.waitForTimeout(2800); await foto(p2, 'dibujo-enlace');
    ve(await est(p2, "e.modo === 'dibujo' && e.trazos.length === 4"), 'el enlace lo abre igual');
    ve(await p2.isVisible('#regalo'), 'y avisa de que se lo mandaron');
    await p.click('#deshacer'); ve(await est(p, 'e.trazos.length === 3'), 'deshacer quita el último');
    await p.click('#borrar'); ve(await est(p, 'e.trazos.length === 0 && e.usadas === 0'), 'borrar vacía la hoja');
  },
  async objeto() {
    const p = await abre(); await entra(p);
    await p.click('#t-objeto'); await p.waitForTimeout(2600); await foto(p, 'gato');
    await p.locator('#galeria label', { hasText: 'Ballena' }).click(); await p.locator('#paletas input[value=mar]').check(); await p.waitForTimeout(2400); await foto(p, 'ballena');
    await p.mouse.move(900, 380); await p.mouse.down(); await p.mouse.move(1100, 380, { steps: 10 }); await p.mouse.up();
    ve(Math.abs(await est(p, 'e.giro.y')) > 1, 'arrastrar lo gira');
    // Modelos subidos: OBJ, STL, GLB comprimido con Draco y uno roto.
    const obj = 'v -1 0 -1\nv 1 0 -1\nv 1 0 1\nv -1 0 1\nv 0 1.6 0\nf 1 2 5\nf 2 3 5\nf 3 4 5\nf 4 1 5\nf 4 3 2 1\n';
    await p.setInputFiles('#modelo', { name: 'piramide.obj', mimeType: 'text/plain', buffer: Buffer.from(obj) }); await p.waitForTimeout(2200); await foto(p, 'obj');
    ve(await est(p, "e.objeto === 'propio'"), 'sube un OBJ');
    const stl = 'solid a\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nfacet normal 0 1 0\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 0 1\nendloop\nendfacet\nendsolid a';
    await p.setInputFiles('#modelo', { name: 'cosa.stl', mimeType: 'model/stl', buffer: Buffer.from(stl) }); await p.waitForTimeout(900);
    ve(await est(p, "e.propio.nombre === 'cosa.stl'"), 'sube un STL');
    if (existsSync('modelos/tri/tri.glb')) {
    await p.setInputFiles('#modelo', 'modelos/tri/tri.glb'); await p.waitForFunction(() => bolitas.estudio.propio.nombre === 'tri.glb', null, { timeout: 25000 }); await p.waitForTimeout(2400); await foto(p, 'draco');
    ve(await est(p, 'e.propio.malla.conColor'), 'sube un GLB con Draco y conserva sus colores');
    }
    await p.setInputFiles('#modelo', { name: 'roto.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from('nada') }); await p.waitForTimeout(500);
    ve((await p.textContent('#aviso')).includes('No se pudo leer'), 'un modelo roto da un aviso claro');
    await p.click('#enlace'); await p.waitForTimeout(200);
    ve((await p.textContent('#aviso')).includes('no cabe'), 'un modelo subido no se comparte por enlace, y lo dice');
  },
  async guardar() {
    const p = await abre(); await entra(p);
    await p.click('#t-objeto'); await p.locator('#galeria label', { hasText: 'Astronauta' }).click(); await p.waitForTimeout(2600);
    let [d] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.click('#imagen')]);
    await d.saveAs('pruebas/salida.png');
    const m = await sharp('pruebas/salida.png').metadata(), s = await sharp('pruebas/salida.png').stats();
    ve(m.width > 1800 && s.channels[0].stdev > 10, `imagen de ${m.width}×${m.height}`);
    await p.waitForTimeout(300); await foto(p, 'tras-guardar');
    [d] = await Promise.all([p.waitForEvent('download', { timeout: 25000 }), p.click('#video')]);
    const n = `pruebas/salida.${d.suggestedFilename().split('.').pop()}`; await d.saveAs(n);
    ve(statSync(n).size > 200000, `video ${n}, ${(statSync(n).size / 1e6).toFixed(1)} MB`);
    ve(await p.isVisible('#panel'), 'el panel vuelve después de grabar');
  },
  async enlaces() {
    const p = await abre(); await entra(p);
    await p.click('#t-foto'); await p.waitForTimeout(1500); await p.click('#enlace'); await p.waitForTimeout(500);
    const l = await p.evaluate(() => navigator.clipboard.readText());
    ve(l.includes('&i=') && l.length < 5000, `enlace con foto: ${l.length} letras`);
    const p2 = await abre({}, l.slice(l.indexOf('#'))); await p2.waitForTimeout(2800); await foto(p2, 'foto-enlace');
    ve(await est(p2, "e.modo === 'foto' && e.foto !== null"), 'la foto llega dentro del enlace');
    const p3 = await abre({}, '#e=basura'); ve(await est(p3, "e.modo === 'palabra'"), 'un enlace roto no rompe la página');
  },
  async volumen() {
    const p = await abre(); await entra(p);
    await p.click('#t-foto'); await p.waitForTimeout(800);
    await p.setInputFiles('#foto', 'public/img/perla.jpg'); await p.waitForTimeout(1200);
    await p.click('#volumen'); await p.waitForFunction(() => bolitas.estudio.prof, null, { timeout: 50000 });
    await p.locator('#recorte').fill('0.3'); await p.waitForTimeout(2000); await foto(p, 'volumen');
    ve(await p.isVisible('#caja-recorte'), 'tras calcular el volumen se puede quitar el fondo');
  },
  async movil() {
    const p = await abre({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    ve(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no se sale de lado');
    await entra(p); await foto(p, 'm-palabra');
    await p.tap('#soltar'); await p.waitForTimeout(1500); await foto(p, 'm-soltar'); await p.tap('#soltar');
    await p.tap('#t-dibujo'); await p.waitForTimeout(2200);
    // Un trazo con el dedo.
    const cdp = await p.context().newCDPSession(p), toca = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const y0 = await p.evaluate(() => scrollY);
    await toca('touchStart', 110, 130);
    for (let i = 1; i <= 30; i++) { await toca('touchMove', 110 + i * 6, 210 + 90 * Math.sin(i / 3 - 1.5)); await p.waitForTimeout(12); }
    await toca('touchEnd'); await p.waitForTimeout(1300); await foto(p, 'm-dibujo');
    ve(await est(p, 'e.trazos.length === 1 && e.trazos[0].p.length > 20'), 'se dibuja con el dedo');
    ve((await p.evaluate(() => scrollY)) === y0, 'sin que la página se mueva');
    await p.tap('#t-objeto'); await p.waitForTimeout(2300); await foto(p, 'm-objeto');
    await p.tap('#t-foto'); await p.waitForTimeout(2300); await foto(p, 'm-foto');
  },
  async calma() {
    const p = await abre({ reducedMotion: 'reduce' });
    await p.waitForTimeout(700); await foto(p, 'calma');
    ve(await p.evaluate(() => document.querySelector('.portada, .texto').classList.contains('ver') || !!document.querySelector('.texto.ver')), 'con menos movimiento, el texto sale enseguida');
    await p.evaluate(() => bolitas.va(5)); await p.waitForTimeout(2500); await foto(p, 'calma-5');
  },
  async brincos() {
    const p = await abre(); await p.mouse.move(680, 400);
    for (let i = 0; i < 60; i++) { await p.mouse.wheel(0, 420); await p.waitForTimeout(25); }
    for (const s of [12, 3, 13, 0, 7]) { await p.evaluate((s) => bolitas.va(s), s); await p.waitForTimeout(350); }
    await p.waitForTimeout(2500); await foto(p, 'brincos');
    ve(Math.abs(await p.evaluate(() => bolitas.T) - 7) < 0.1, 'tras muchos saltos llega a donde debe');
    ve(await p.evaluate(() => document.querySelectorAll('.texto.ver').length <= 1), 'y hay un solo texto a la vez');
    await p.setViewportSize({ width: 800, height: 1000 }); await p.waitForTimeout(2500); await foto(p, 'redimension');
  },
};
const cuales = partes.length ? partes : Object.keys(pruebas);
await Promise.all(cuales.map(async (n) => { try { await pruebas[n](); } catch (e) { mal++; console.log('MAL  ', n, e.message.split('\n')[0]); } }));
await b.close();
console.log(mal ? `${mal} fallos` : 'todo bien');
process.exit(mal ? 1 : 0);
