// Qué modelos se usan, cómo se colocan y, si vienen sin color, con qué tonos se pintan.
// Los autores y las licencias están en src/figuras.ts y en el README.
//
// Por parte: `de` archivo · `giro` endereza el modelo (grados) · `mide` lado mayor ya colocado · `en` centro de su base
// `gira` lo voltea en su sitio · `quita`/`solo` mallas que sobran o que se usan · `fino` más bolitas y más pequeñas
// `t` segundo de la animación · `mueve` guarda el movimiento (`dura` segundos del original, contados `en` otros tantos) · `pinta` cambia el color (false: esa bolita no va)

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mez = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const rampa = (...l) => { const c = l.map(hex); return (k) => { const x = Math.max(0, Math.min(0.9999, k)) * (c.length - 1), i = Math.floor(x); return mez(c[i], c[i + 1], x - i); }; };
const suave = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const h3 = (x, y, z) => { let n = (Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
function ruido(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), m = (a, b, t) => a + (b - a) * t;
  const c = (a, b, d) => h3(i + a, j + b, k + d);
  return m(m(m(c(0, 0, 0), c(1, 0, 0), u), m(c(0, 1, 0), c(1, 1, 0), u), v), m(m(c(0, 0, 1), c(1, 0, 1), u), m(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const nubes = (x, y, z) => ruido(x, y, z) * 0.55 + ruido(x * 2.1, y * 2.1, z * 2.1) * 0.3 + ruido(x * 4.3, y * 4.3, z * 4.3) * 0.15;
const sube = (k) => (c) => c.map((x) => 255 * (x / 255) ** (1 / k)); // aclara los modelos con sombras ya pintadas

/** Relieve real (tools/terreno.mjs) como malla. `alza` exagera la altura; `radio` lo recorta en círculo. */
const terreno = (id, { alza = 1, paso = 2, radio = 0 } = {}) => async (T) => {
  const d = new Float32Array(await (await fetch(`/modelos/terreno/${id}.bin`)).arrayBuffer()), S = d[0], km = d[1], n = Math.floor((S - 1) / paso) + 1, p = new Float32Array(n * n * 3), I = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 3; p[k] = (i / (n - 1) - 0.5) * km; p[k + 1] = d[2 + j * paso * S + i * paso] * alza; p[k + 2] = (j / (n - 1) - 0.5) * km; }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { if (radio && Math.hypot(i / (n - 1) - 0.5, j / (n - 1) - 0.5) > radio) continue; const a = j * n + i; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshStandardMaterial()); m.name = 'relieve'; return m;
};

const marmol = rampa('#8d8a96', '#d9d2c8', '#fffaf0');
const hierro = rampa('#4a2f22', '#8a5a3a', '#d09a63');
const fuego = rampa('#ff4a12', '#ff9a1f', '#ffe27a');
const roca = rampa('#3a3440', '#6f6470', '#a89a96');

const bronce = rampa('#2f2418', '#8a5a2c', '#d9a35a', '#ffe2a6');
const fosil = rampa('#4a2f20', '#a9764a', '#e8cfa4');
const mancha = (x, y, z, e, a) => nubes(x * e, y * e, z * e) + (a() - 0.5) * 0.22;

const capa = (c, x, y, z, n, q, a) => (/Capa/.test(q) ? (c[0] > 170 && c[1] > 130 ? mez([196, 20, 26], [235, 48, 36], a()) : c) : c);
// Manhattan de noche: cada edificio con su tono, y unos con más ventanas encendidas que otros.
const deNoche = (c, x, y, z, n, q, a) => {
  if (y < 0.012) return mez([20, 26, 58], [70, 58, 74], a());
  const bx = Math.floor(x * 26), bz = Math.floor(z * 26), t = h3(bx, bz, 1), base = mez(mez([34, 44, 104], [24, 78, 112], t), [92, 70, 140], h3(bx, bz, 2) * 0.55);
  if (n.y > 0.6) return base.map((v) => v * 1.25);
  const luz = h3(Math.floor(y * 95), Math.floor((x * 0.87 - z * 0.5) * 95), Math.floor((x * 0.5 + z * 0.87) * 95)) < 0.1 + 0.42 * h3(bx, bz, 5) ** 1.6;
  return luz ? mez([255, 178, 84], [255, 238, 184], a()) : base.map((v) => v * (0.75 + 0.5 * a() * (0.5 + y)));
};
const dragonRojo = (c, x, y, z, n, q, a) => {
  const k = mancha(x, y, z, 26, a);
  if (Math.abs(x) > 0.13 && y > 0.2) return rampa('#7d1424', '#d8402a', '#ffb257')(suave(0.12, 0.42, Math.abs(x)) * 0.75 + (k - 0.5) * 0.7);
  return n.y < -0.15 || (n.z > 0.75 && y > 0.12) ? rampa('#b3622a', '#ffd38a')(k) : rampa('#4a0d1c', '#b3202a', '#ee5a34')(k * 0.9 + n.y * 0.1);
};
const dragonVerde = (c, x, y, z, n, q, a) => {
  const k = mancha(x, y, z, 30, a);
  if (Math.abs(x) > 0.1) return rampa('#0f5a58', '#2fb58a', '#e6f29a')(suave(0.08, 0.5, Math.abs(x)) * 0.8 + (k - 0.5) * 0.6);
  return n.y < -0.2 ? rampa('#c98f3a', '#ffe9a8')(k) : rampa('#0b3a40', '#1f8f6a', '#8fd97a')(k);
};
const cerezo = (c, x, y, z, n, q, a) => (c[0] > 105 ? mez([255, 138, 178], [255, 236, 243], a()) : c.map((v) => v * 1.3));
const aFuji = (c, x, y, z, n, q, a) => {
  const k = y / 0.2 + (nubes(x * 14, 0, z * 14) - 0.5) * 0.3;
  if (k > 0.72 + (a() - 0.5) * 0.06) return rampa('#b9c8e6', '#ffffff')(0.4 + a() * 0.6);
  return k > 0.34 ? rampa('#5b3b46', '#8c5560', '#a87c7c')((k - 0.34) * 2.2 + (a() - 0.5) * 0.3) : rampa('#1f4a3a', '#3f7a4c', '#86a860')(k * 2.4 + (a() - 0.5) * 0.5);
};
const aNieve = (alto) => (c, x, y, z, n, q, a) => {
  const k = y / alto, r = nubes(x * 30, y * 30, z * 30);
  if (n.y < 0.62 + (r - 0.5) * 0.3 || k < 0.16 + r * 0.16) return rampa('#33364a', '#6d6a78', '#b39f90')(r + (a() - 0.5) * 0.35);
  return rampa('#8fb0dc', '#dbe8f8', '#ffffff')(0.25 + k * 0.6 + (a() - 0.5) * 0.3);
};
const ESTRATOS = ['#2c5f5a', '#4a3436', '#6d3b34', '#a8492f', '#c9683c', '#8f3a2a', '#d98a55', '#b5523a', '#e8b78a', '#c97a4a', '#f0d2a6', '#8d9a5a'].map(hex);
const aCanon = (c, x, y, z, n, q, a) => {
  const llano = suave(0.9, 0.985, n.y) * suave(0.066, 0.082, y); // arriba, en las mesetas, hay bosque
  if (a() < llano * 0.85) return rampa('#5d6b3c', '#a89a5c', '#e0b27c')(nubes(x * 22, 0, z * 22) + (a() - 0.5) * 0.5);
  const k = Math.max(0, Math.min(0.999, y / 0.13 + (nubes(x * 9, 0, z * 9) - 0.5) * 0.06)) * ESTRATOS.length;
  return mez(ESTRATOS[Math.floor(k)], [255, 214, 170], a() * 0.22).map((v) => v * (0.86 + a() * 0.2));
};
/** Suelo lunar: cráteres de varios tamaños sobre un disco. */
const luna = (T) => {
  const n = 420, p = new Float32Array(n * n * 3), I = [], cr = Array.from({ length: 70 }, (_, i) => [h3(i, 1, 0) * 2 - 1, h3(i, 2, 0) * 2 - 1, 0.03 + 0.2 * h3(i, 3, 0) ** 4]).filter(([x, z, r]) => Math.hypot(x, z) > r + 0.12);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1, z = (j / (n - 1)) * 2 - 1; let y = (nubes(x * 3 + 9, 0, z * 3) - 0.5) * 0.12 + nubes(x * 16, 3, z * 16) * 0.012 - (x * x + z * z) * 0.13;
    for (const [cx, cz, r] of cr) { const d = Math.hypot(x - cx, z - cz) / r; if (d < 1.6) y += r * (d < 1 ? (d * d - 1) * 0.42 + 0.12 * d ** 6 : 0.12 * (1 - suave(1, 1.6, d))); }
    p.set([x, y, z], (j * n + i) * 3);
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { if (Math.hypot(i / (n - 1) - 0.5, j / (n - 1) - 0.5) > 0.49) continue; const a = j * n + i; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(I); g.computeVertexNormals();
  return new T.Mesh(g, new T.MeshStandardMaterial());
};

export const FIGURAS = {
  // ——— héroes ———
  heroe: { de: 'obja/sovietico.glb', pinta: capa },
  kiiro: { de: 'obja/kiiro.glb', fino: 1 },
  armadura: { de: 'obja/soldado.glb' },
  mecha: { de: 'obja/amarillo.glb', pinta: sube(1.25) },
  robot: { de: 'obja/robot.glb' },
  ciudad: { partes: [
    { de: 'obja/manhattan.glb', mide: 1.5, estira: [1, 1.5, 1], corta: (x, y, z) => Math.hypot(x, z) > 0.42, pinta: deNoche },
    { de: 'obja/sovietico.glb', mide: 0.62, en: [-0.16, 0.42, 0.3], gira: [0, 0, -7], fino: 2, pinta: capa },
  ] },

  // ——— anime ———
  espadachin: { de: 'obja/espadachin.glb' },
  milch: { de: 'obja/milch.glb' },
  merku: { de: 'obja/merku.glb' },
  mayumi: { de: 'obja/mayumi.glb' },
  patada: { de: 'obja/marcial.glb' },
  vestido: { de: 'obja/vestido.glb', pinta: (c) => (Math.max(...c) < 60 ? mez(c, [58, 62, 128], 0.42) : c) },
  brujita: { de: 'obja/brujita.glb' },

  // ——— leyendas y bestias ———
  dragon: { de: 'obja/dragon3.glb', corta: (x, y) => y < 0.036, pinta: dragonRojo },
  dragonvuela: { de: 'obja/dragon.glb', t: 0, mueve: { dura: 3 }, pinta: dragonVerde },
  fenix: { de: 'obja/fenix.glb', t: 0, mueve: { dura: 10 / 12, en: 2.4 } },
  serpiente: { de: 'obja/serpiente.glb' },
  valquiria: { de: 'obja/valquiria.glb', pinta: (c, x, y, z, n, q, a) => { const k = mancha(x, y, z, 24, a); return y < 0.14 ? roca(k) : Math.abs(x) > 0.1 ? rampa('#b98a3c', '#f3d99a', '#ffffff')(suave(0.08, 0.5, Math.abs(x)) + (k - 0.5) * 0.5) : rampa('#4c5f86', '#a9bbdc', '#f4f7ff')(k); } },
  samurai: { de: 'obja/cibersamurai.glb', pinta: sube(1.3) },
  samurairojo: { de: 'obja/samurai.glb', pinta: sube(1.2) },
  espartano: { de: 'obja/espartano.glb' },
  leon: { de: 'obja/leon.glb', pinta: (c, x, y, z, n, q, a) => bronce(mancha(x, y, z, 16, a) * 0.7 + 0.2) },
  tigre: { de: 'obja/tigre.glb', t: 0, mueve: { dura: 4 }, corta: (x, y, z) => Math.abs(x) > 0.055 && z > 0.36 && y > 0.345 && y < 0.41 },
  elefante: { de: 'obja/elefante.glb', t: 0, mueve: { dura: 4.5 }, pinta: sube(1.25) },
  tiburon: { de: 'obja/tiburon.glb', t: 0, mueve: {} },
  pulpo: { de: 'obja/pulpo.glb', pinta: (c, x, y, z, n, q, a) => mez(sube(1.5)(c), [214, 104, 84], 0.42 + 0.2 * nubes(x * 8, y * 8, z * 8)) },
  ballenaazul: { de: 'obja/ballenaazul.glb' },
  dinosaurios: { de: 'obja/trextri.glb' },
  trex: { de: 'obja/trex.glb', pinta: sube(1.7) },
  mamut: { de: 'mam/mammoth.glb', giro: [-90, 0, 0], pinta: (c, x, y, z, n, q, a) => fosil(mancha(x, y, z, 18, a) * 0.8 + 0.15) },

  // ——— países ———
  eiffel: { de: 'obja/eiffel.glb', pinta: (c, x, y, z, n, q, a) => hierro(0.25 + y * 0.75 + (a() - 0.5) * 0.3) },
  libertad: { de: 'obja/libertad.glb' },
  taj: { de: 'obja/taj.glb', pinta: (c, x, y, z, n, q, a) => (y < 0.06 || (y < 0.1 && z > 0.29 && z < 0.44 && Math.abs(x) < 0.26) ? rampa('#8c4a33', '#c98a62')(a()) : marmol(0.55 + nubes(x * 14, y * 14, z * 14) * 0.6 - 0.2 + (a() - 0.5) * 0.2)) },
  bigben: { de: 'obja/bigben.glb' },
  coliseo: { de: 'obja/coliseo2.glb' },
  pisa: { de: 'obja/pisa.glb' },
  opera: { de: 'obja/opera.glb', quita: /WATER|material_9|material_0/ },
  torii: { de: 'obja/torii.glb' },
  pagoda: { de: 'obja/pagoda2.glb' },
  chichen: { de: 'obja/chichen2.glb', pinta: (c) => mez(sube(1.5)(c), [226, 196, 148], 0.3) },
  moai: { de: 'obja/moai.glb', quita: /GROUND/ },
  cristo: { de: 'obja/cristo.glb', pinta: (c, x, y, z, n, q, a) => (y < 0.25 ? roca(0.35 + a() * 0.5) : marmol(0.35 + nubes(x * 9, y * 9, z * 9) * 0.7 + (a() - 0.5) * 0.25)) },
  goldengate: { de: 'obja/goldengate.glb', pinta: (c, x, y, z, n, q, a) => rampa('#8f2a18', '#d8482b', '#ff8a5c')(0.25 + y * 2.6 + (a() - 0.5) * 0.4) },
  muralla: { de: 'obja/muralla.glb', pinta: sube(1.35) },
  burj: { de: 'obja/burj.glb' },
  arco: { de: 'obja/arco.glb' },
  brandenburgo: { de: 'obja/brandenburgo.glb' },
  acropolis: { de: 'obja/partenon.glb', pinta: sube(1.5) },
  kremlin: { de: 'obja/kremlin.glb' },
  giza: { de: 'obja/giza.glb', pinta: sube(1.6) },
  stonehenge: { de: 'obja/stonehenge.glb', pinta: sube(1.9) },
  kokura: { de: 'obja/kokura.glb' },
  molino: { de: 'obja/molino.glb' },

  // ——— paisajes ———
  fuji: { partes: [{ crea: terreno('fuji', { alza: 1.35, radio: 0.49 }), pinta: aFuji }] },
  everest: { partes: [{ crea: terreno('everest'), pinta: aNieve(0.186) }] },
  canon: { partes: [{ crea: terreno('canon', { alza: 1.7 }), pinta: aCanon }] },
  cervino: { partes: [{ crea: terreno('cervino'), pinta: aNieve(0.24) }] },
  granola: { de: 'obja/granola.glb', corta: (x, y) => Math.abs(x) > 0.468 || y < 0.032 || y > 0.681 },
  isla: { de: 'obja/isla.glb', quita: /Skybox|Material\.001/, pinta: sube(1.3) },
  sakura: { de: 'obja/sakura.glb', pinta: cerezo },
  bonsai: { de: 'obja/bonsai.glb' },
  tierra: { de: 'obja/tierra.glb' },

  japon: { partes: [
    { crea: terreno('fuji', { alza: 2.3, radio: 0.36 }), mide: 1.5, en: [0.08, -0.03, -0.72], fino: 0.8, pinta: (c, x, y, z, n, q, a) => aFuji(c, x, (y + 0.03) * 0.37, z, n, q, a) },
    { de: 'obja/pagoda2.glb', mide: 0.8, en: [-0.42, -0.02, 0.1], gira: [0, 35, 0], fino: 1.334 },
    { de: 'obja/sakura.glb', mide: 0.74, en: [0.44, -0.02, 0.05], pinta: cerezo },
  ] },
  astronauta: { partes: [
    { de: 'nasa/astronaut.glb', mide: 0.8, en: [0.06, 0, 0], fino: 1.334 },
    { crea: luna, mide: 1.5, en: [0, -0.115, 0], fino: 0.8, pinta: (c, x, y, z, n, q, a) => rampa('#5a5a66', '#a3a1a6', '#dcd8d2')(mancha(x, y, z, 12, a)) },
    { de: 'obja/tierra.glb', mide: 0.42, en: [-0.5, 0.52, -0.5], gira: [20, 200, 0], fino: 1.334 },
  ] },

  // ——— del estudio de siempre ———
  gato: { de: 'concrete_cat_statue/concrete_cat_statue.gltf' },
  caballo: { de: 'horse_statue_01/horse_statue_01.gltf' },
  busto: { de: 'marble_bust_01/marble_bust_01.gltf' },

  // ——— escenas ———
  tokio: { de: 'obja/tokio.glb', t: 1 },
  tortuga: { de: 'obja/tortuga.glb', quita: /Sky|Cloud|Outline/ },
  alquimista: { de: 'obja/islapocion.glb' },
  faro: { de: 'obja/faro.glb', quita: /Object_49\b/ },
  barco: { de: 'obja/pirata.glb', pinta: (c, x, y, z, n, q, a) => (Math.max(...c) < 58 ? mez([96, 28, 40], [160, 52, 58], a()) : sube(1.35)(c)) },
  vikingo: { de: 'obja/vikingo.glb' },
  carrusel: { de: 'obja/carrusel.glb', t: 0, mueve: {} },
  transbordador: { de: 'obja/transbordador.glb' },
  rueda: { de: 'obja/rueda.glb' },
  nocheestrellada: { de: 'obja/nocheestrellada.glb' },
};
