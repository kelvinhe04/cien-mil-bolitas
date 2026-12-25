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
  const p = await c.newPage();
  p.on('pageerror', (e) => { mal++; console.log('ERROR', e.message); });
  p.on('console', (m) => m.type() === 'error' && (mal++, console.log('consola', m.text().slice(0, 300), m.location().url)));
  await p.goto(`${url}?prueba${hash}`);
  await p.waitForFunction(() => window.bolitas?.ESCENAS.some((_, i) => bolitas.lista(i)) || window.bolitas?.lista(bolitas.ULTIMA), null, { timeout: 40000 });
  return p;
}
const est = (p, x) => p.evaluate(`(() => { const e = bolitas.estudio; return ${x}; })()`);
const foto = (p, n) => p.screenshot({ path: `pruebas/p-${n}.jpg`, type: 'jpeg', quality: 82 });
const entra = async (p) => { await p.click('#ir'); await p.waitForFunction(() => bolitas.T > bolitas.ULTIMA - 0.02 && !bolitas.salto, null, { timeout: 20000 }); await p.waitForTimeout(500); };
const llega = (p, i, ms = 20000) => p.waitForFunction((i) => Math.abs(bolitas.T - i) < 0.06 && !bolitas.salto && bolitas.lista(i), i, { timeout: ms });
const donde = (p, id) => p.evaluate((id) => bolitas.ESCENAS.findIndex((e) => e.id === id), id);
const aHash = (g) => '#e=' + Buffer.from(JSON.stringify(g)).toString('base64url');

async function abreTodas(cuales, son) {
  const p = await abre(); await entra(p);
  let n = 0;
  for (const g of (await p.locator('#grupos button').evaluateAll((x) => x.map((e) => e.dataset.grupo))).filter(cuales)) {
    await p.click(`#grupos [data-grupo=${g}]`);
    const l = await p.locator('#galeria input').evaluateAll((x) => x.map((e) => e.value));
    ve(await p.locator('#galeria img').evaluateAll(async (x) => { x.forEach((i) => (i.loading = 'eager')); await Promise.all(x.map((i) => i.decode())); return x.every((i) => i.naturalWidth === 160); }), `miniaturas de ${g}`);
    for (const id of l) { await p.locator(`#galeria input[value="${id}"]`).check({ force: true }); await p.waitForFunction((id) => bolitas.estudio.objeto === id && !bolitas.estudio.ocupado, id); await p.waitForTimeout(160); n++; }
  }
  await p.waitForTimeout(1500); ve(n === son, `${n} figuras abren en el estudio`);
}

const pruebas = {
  async palabra() {
    const p = await abre(); await entra(p);
    ve(await p.isVisible('#panel h2'), 'se ve el panel');
    await p.click('#t-palabra'); await p.waitForTimeout(600);
    await p.fill('#palabra', 'feliz navidad a todos'); await p.waitForTimeout(2600); await foto(p, 'palabra');
    ve(await est(p, 'e.forma.alto > 1.5'), 'el texto largo se parte en renglones');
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
    ve(await est(p, "e.modo === 'objeto' && e.objeto === 'dragon'"), 'abre con el dragón');
    await p.locator('#grupos button', { hasText: 'Animales' }).click(); await p.locator('#galeria label[title="Ballena azul"]').click(); await p.locator('#paletas input[value=mar]').check(); await p.waitForTimeout(2400); await foto(p, 'ballena');
    ve(await est(p, "e.objeto === 'ballenaazul' && e.paleta === 'mar'"), 'cambia de figura y de colores');
    ve((await p.textContent('#ficha')).includes('CC BY'), 'la ficha dice de quién es el modelo');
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
    await p.locator('#grupos button', { hasText: 'Escenas' }).click(); await p.locator('#galeria label[title="De visita en la Luna"]').click(); await p.waitForTimeout(2600);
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
    const p3 = await abre({}, '#e=basura'); ve(await est(p3, "e.modo === 'objeto'"), 'un enlace roto no rompe la página');
    // Los de la primera versión llevaban el color de una bola que ya no existe.
    const p4 = await abre({}, aHash({ m: 'objeto', o: 'ballena', c: '#ff6a1f', b: 'tuya', f: 'color', s: 0.35 })); await p4.waitForTimeout(3000); await foto(p4, 'viejo-1');
    ve(await est(p4, "e.modo === 'objeto' && e.objeto === 'ballenaazul' && !!e.forma"), 'un enlace viejo con la ballena abre la ballena');
    const p5 = await abre({}, aHash({ m: 'palabra', t: 'hola', c: '#ff6a1f', b: 'tuya', f: 'noche', s: 0.35 })); await p5.waitForTimeout(2500); await foto(p5, 'viejo-2');
    ve(await est(p5, "e.modo === 'palabra' && !!e.forma"), 'y uno con una palabra también');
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
    await entra(p); await foto(p, 'm-figuras');
    ve(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'tampoco en el estudio');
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
    await p.tap('#t-palabra'); await p.waitForTimeout(2300); await foto(p, 'm-palabra');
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
    for (const s of [12, 3, 40, 0, 27, 7]) { await p.evaluate((s) => bolitas.va(s), s); await p.waitForTimeout(350); }
    await llega(p, 7).catch(() => {}); await p.waitForTimeout(400); await foto(p, 'brincos');
    ve(Math.abs(await p.evaluate(() => bolitas.T) - 7) < 0.1, 'tras muchos saltos llega a donde debe');
    ve(await p.evaluate(() => document.querySelectorAll('.texto.ver').length <= 1), 'y hay un solo texto a la vez');
    await p.setViewportSize({ width: 800, height: 1000 }); await p.waitForTimeout(2500); await foto(p, 'redimension');
  },
  async capitulos() {
    const p = await abre();
    for (const c of ['Países', 'Héroes', 'Escenas']) {
      await p.click(`#capitulos a:text-is("${c}")`);
      await llega(p, await donde(p, { Países: 'paises', Héroes: 'heroes', Escenas: 'escenas' }[c]));
      await p.waitForTimeout(300);
      ve((await p.textContent('#capitulos [aria-current]')) === c, `el menú lleva a ${c} y lo marca`);
    }
    const i = await donde(p, 'escenas');
    await p.keyboard.press('ArrowRight'); await llega(p, i + 1); await p.keyboard.press('ArrowRight'); await llega(p, i + 2); await p.keyboard.press('ArrowLeft'); await llega(p, i + 1);
    ve(true, 'las flechas pasan de una figura a otra');
    const m = await abre({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    await m.tap('#capitulos summary'); await m.waitForTimeout(300); await foto(m, 'm-menu');
    await m.tap('#capitulos a:text-is("Animales")'); await llega(m, await donde(m, 'animales')); await m.waitForTimeout(500);
    ve((await m.textContent('#capitulo')) === 'Animales' && !(await m.isVisible('#capitulos div a')), 'en el celular el menú se cierra y dice dónde estás'); await foto(m, 'm-animales');
    const h = await abre({}, '#taj'); await llega(h, await donde(h, 'taj')); ve(true, 'un enlace con #taj abre en el Taj Mahal');
  },
  async lento() {
    // Con una conexión lenta: el salto espera a la figura y lo dice.
    const p = await abre(), cdp = await p.context().newCDPSession(p);
    await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 200, downloadThroughput: 90e3, uploadThroughput: 90e3 });
    const i = await donde(p, 'chichen'); await p.evaluate((i) => bolitas.ir(i), i);
    await p.waitForFunction(() => document.querySelector('#cargando').classList.contains('ver'), null, { timeout: 8000 }); ve(true, 'avisa de que está cargando'); await foto(p, 'cargando');
    await llega(p, i, 45000); await p.waitForTimeout(900);
    ve(!(await p.evaluate(() => document.querySelector('#cargando').classList.contains('ver'))), 'llega y quita el aviso');
  },
  async sinred() {
    const p = await (await b.newContext({ viewport: { width: 1360, height: 800 } })).newPage(); let roto = 0;
    p.on('pageerror', () => roto++);
    await p.goto(`${url}?prueba`); await p.waitForFunction(() => window.bolitas?.lista(0));
    await p.route('**/figuras/taj.bin*', (r) => r.abort()); const i = await donde(p, 'taj'); await p.evaluate((i) => bolitas.va(i), i); await p.waitForTimeout(5000);
    await p.unroute('**/figuras/taj.bin*'); await p.evaluate((i) => bolitas.va(i + 1), i); await llega(p, i + 1, 15000);
    ve(roto === 0, 'si una figura no carga, el recorrido sigue');
  },
  galeria: () => abreTodas((g) => g !== 'anime', 76),
  animes: () => abreTodas((g) => g === 'anime', 51),
  async cursor() {
    const p = await abre(), gesto = () => p.evaluate(() => bolitas.cursor.gesto), puesto = () => p.evaluate(() => !!document.querySelector('#cursor:popover-open') || getComputedStyle(document.body).cursor.includes('url('));
    const sobre = async (s, que) => { const c = await p.locator(s).first().boundingBox(); await p.mouse.move(c.x + c.width / 2 - 20, c.y + c.height / 2); await p.mouse.move(c.x + c.width / 2, c.y + c.height / 2, { steps: 4 }); await p.waitForTimeout(150); ve((await gesto()) === que, `cursor «${que}» sobre ${s}`); };
    await p.mouse.move(300, 300); await p.mouse.move(420, 260, { steps: 5 }); await p.waitForTimeout(200);
    ve((await gesto()) === 'flecha' && (await puesto()), 'el cursor es de bolitas');
    await sobre('#ir', 'boton'); await entra(p);
    await p.mouse.move(700, 400); await p.mouse.move(720, 420, { steps: 3 }); await p.waitForTimeout(150); ve((await gesto()) === 'girar', 'sobre la figura avisa que se puede girar');
    await p.mouse.down(); await p.mouse.move(760, 420, { steps: 3 }); await p.waitForTimeout(150); ve((await gesto()) === 'agarrar', 'al arrastrarla se juntan'); await p.mouse.up();
    await p.click('#t-palabra'); await sobre('#palabra', 'texto'); await p.click('#t-dibujo'); await sobre('#grosor', 'lados');
    const m = await abre({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await m.touchscreen.tap(200, 400); await m.waitForTimeout(300);
    ve(!(await m.evaluate(() => !!document.querySelector('#cursor:popover-open') || document.documentElement.classList.contains('con-cursor'))), 'con el dedo no sale');
  },
  async botones() {
    const p = await abre(); await entra(p); const mal = [];
    for (const width of [390, 700, 780, 860, 920, 1000, 1080, 1100, 1140, 1240, 1360, 1600]) {
      await p.setViewportSize({ width, height: 800 }); await p.waitForTimeout(80);
      if (await p.evaluate(() => { const L = [...document.querySelectorAll('.acciones button, #ver-creditos')].map((e) => e.getBoundingClientRect()); return L.some((a, i) => L.some((b, j) => j > i && Math.min(a.right, b.right) - Math.max(a.left, b.left) > -8 && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top))); })) mal.push(width);
    }
    ve(!mal.length, mal.length ? `botones encimados a ${mal.join(', ')} px` : 'los botones del estudio no se enciman a ningún ancho');
  },
  async icono() {
    const p = await abre();
    const l = await p.evaluate(() => Promise.all([...document.querySelectorAll('link[rel~=icon], link[rel=apple-touch-icon]')].map(async (e) => { const i = new Image(); i.src = e.href; await i.decode().catch(() => {}); return [e.rel, e.sizes.value, i.naturalWidth]; })));
    ve(l.length === 3 && l.every(([, s, w]) => w > 0 && (!s || s === `${w}x${w}`)), `iconos de ${l.map((x) => x[2]).join(', ')} px`);
    await p.click('#ver-creditos').catch(() => {}); ve((await p.locator('#creditos').textContent()).includes('Haragayato'), 'la foto del icono está en los créditos');
    ve(await p.locator('#creditos a[href$="/licenses/by-sa/2.5/deed.es"]').count() === 1 && await p.locator('#creditos a[href$="/licenses/by-sa/4.0/deed.es"]').count() === 1, 'cada licencia lleva a su versión');
  },
  async creditos() {
    const p = await abre(); await entra(p);
    await p.click('#ver-creditos'); await p.waitForTimeout(400); await foto(p, 'creditos');
    const l = await p.locator('#creditos li').allTextContents();
    ve(l.length > 110 && l.every((t) => / de .+, (CC BY|CC0|dominio público|datos abiertos|uso libre)/i.test(t)), `${l.length} créditos, cada uno con autor y licencia`);
    ve(!l.some((t) => t.includes('@')), 'sin correos de nadie');
    await p.keyboard.press('Escape'); ve(!(await p.isVisible('#creditos')), 'se cierra con Escape');
  },
};
const cola = partes.length ? partes : Object.keys(pruebas);
if (cola.some((n) => !pruebas[n])) throw new Error(`partes: ${Object.keys(pruebas).join(' ')}`);
// De cuatro en cuatro: cada página mueve cien mil bolitas.
await Promise.all([0, 1, 2, 3].map(async () => { for (let n; (n = cola.shift()); ) { try { await pruebas[n](); } catch (e) { mal++; console.log('MAL  ', n, e.message.split('\n')[0]); } } }));
await b.close();
console.log(mal ? `${mal} fallos` : 'todo bien');
process.exit(mal ? 1 : 0);
