// Palabras: se dibujan en un lienzo y se inflan como globos.
import { type Forma, Puntos, N, compone, empaqueta, reparte, separa } from './base';
import { type RGB, enRampa } from '../color';

export const FUENTE = '"Unbounded Variable"';

interface OpPalabra {
  tonos: RGB[];
  mezcla?: boolean;
  /** Qué letra cede su sitio a tu bolita. -1: ninguna. */
  hueco?: number;
  usadas?: number;
  tam?: number;
  volumen?: number;
  aire?: RGB[];
  limpio?: boolean;
}

/** Distancia de cada píxel de dentro al borde (Felzenszwalb). */
export function distancias(dentro: Uint8Array, w: number, h: number) {
  const INF = 1e12, d = new Float64Array(w * h), n = Math.max(w, h);
  const f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let i = 0; i < d.length; i++) d[i] = dentro[i] ? INF : 0;
  const linea = (o: number, paso: number, m: number) => {
    let k = 0;
    for (let q = 0; q < m; q++) f[q] = d[o + q * paso];
    v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < m; q++) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      v[++k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < m; q++) { while (z[k + 1] < q) k++; d[o + q * paso] = (q - v[k]) ** 2 + f[v[k]]; }
  };
  for (let x = 0; x < w; x++) linea(x, w, h);
  for (let y = 0; y < h; y++) linea(y * w, 1, w);
  const r = new Float32Array(w * h);
  for (let i = 0; i < r.length; i++) r[i] = Math.sqrt(d[i]);
  return r;
}

const lienzo = document.createElement('canvas');
const ctx = lienzo.getContext('2d', { willReadFrequently: true })!;

export function deTexto(texto: string, o: OpPalabra): Forma {
  const lineas = texto.split('\n');
  const T = Math.min(260, 1500 / Math.max(3, ...lineas.map((l) => l.length)) * 1.35, 760 / lineas.length);
  const letra = `800 ${T}px ${FUENTE}`;
  ctx.font = letra;
  const alto = T * 1.12, margen = Math.ceil(T * 0.25);
  const anchos = lineas.map((l) => ctx.measureText(l).width);
  const W = Math.ceil(Math.max(...anchos) + margen * 2), H = Math.ceil(alto * (lineas.length - 1) + T * 1.2 + margen * 2);
  lienzo.width = W; lienzo.height = H;
  ctx.font = letra;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fff';
  const ox = ctx.measureText('o');

  let ancla: Forma['ancla'] = null, visto = 0;
  lineas.forEach((l, i) => {
    const x0 = (W - anchos[i]) / 2, y = margen + T * 0.92 + i * alto;
    const k = (o.hueco ?? -1) - visto;
    if (k >= 0 && k < l.length) {
      const a = ctx.measureText(l.slice(0, k)).width, b = ctx.measureText(l.slice(0, k + 1)).width;
      ctx.fillText(l.slice(0, k), x0, y);
      ctx.fillText(l.slice(k + 1), x0 + b, y);
      const m = ctx.measureText(l[k]);
      const altura = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
      const r = Math.min(altura, b - a) / 2;
      ancla = { x: x0 + (a + b) / 2, y: y - m.actualBoundingBoxAscent + altura / 2, z: 0, r };
    } else ctx.fillText(l, x0, y);
    visto += l.length + 1;
  });

  const px = ctx.getImageData(0, 0, W, H).data;
  const dentro = new Uint8Array(W * H);
  let x0 = W, x1 = 0, y0 = H, y1 = 0, area = 0;
  for (let i = 0; i < dentro.length; i++) if (px[i * 4 + 3] > 127) {
    dentro[i] = 1; area++;
    const x = i % W, y = (i / W) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const a = ancla as Forma['ancla'];
  if (a) { x0 = Math.min(x0, a.x - a.r); x1 = Math.max(x1, a.x + a.r); y0 = Math.min(y0, a.y - a.r); y1 = Math.max(y1, a.y + a.r); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, e = 1 / T;

  const pt = new Puntos();
  if (area) {
    const D = distancias(dentro, W, H);
    // El radio del «globo» es el medio grosor del trazo.
    let R = 0;
    for (let i = 0; i < D.length; i++) if (D[i] > R) R = D[i];
    R = Math.min(R, (ox.actualBoundingBoxAscent || T) * 0.22);
    const vol = (o.volumen ?? 1) * R * 1.35;
    const altura = (i: number) => { const k = 1 - Math.min(1, D[i] / R); return Math.sqrt(1 - k * k) * vol; };
    const G = 2, pesos = new Float32Array(W * H), NX = new Float32Array(W * H), NY = new Float32Array(W * H);
    for (let y = G; y < H - G; y++) for (let x = G; x < W - G; x++) {
      const i = y * W + x;
      if (!dentro[i]) continue;
      const gx = (altura(i + G) - altura(i - G)) / (2 * G), gy = (altura(i + G * W) - altura(i - G * W)) / (2 * G);
      const s = Math.sqrt(1 + gx * gx + gy * gy);
      NX[i] = -gx / s; NY[i] = gy / s; pesos[i] = Math.min(s, 3);
    }
    reparte(pesos, Math.round(N * (o.usadas ?? 0.988)), (i) => {
      const x = i % W + Math.random(), y = ((i / W) | 0) + Math.random(), h = altura(i), s = Math.random();
      const nz = Math.sqrt(Math.max(0, 1 - NX[i] ** 2 - NY[i] ** 2));
      // Dos de cada tres en la cara de delante.
      const z = s < 0.68 ? h : -h;
      const t = Math.random();
      const c = o.mezcla ? o.tonos[(t * o.tonos.length) | 0] : enRampa(o.tonos, 1 - t ** 2.2 * 0.9);
      pt.pon((x - cx) * e, (cy - y) * e, z * e, empaqueta(NX[i], NY[i], s < 0.68 ? nz : -nz), c[0], c[1], c[2], 0.86 + Math.random() * 0.28);
    });
  }
  const tam = o.tam ?? 0.0165;
  separa(pt, tam, 0.07);
  return compone(pt, {
    tam,
    luz: 1,
    ancho: Math.max(1, x1 - x0) * e,
    alto: Math.max(1, y1 - y0) * e,
    ancla: a && { x: (a.x - cx) * e, y: (cy - a.y) * e, z: 0, r: a.r * e },
    aire: o.aire ?? o.tonos.slice(-2),
    limpio: o.limpio,
  });
}
