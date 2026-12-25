// Una «forma» dice a cada una de las cien mil bolitas dónde ponerse y de qué color.
import type { DataTexture } from 'three';
import type { RGB } from '../color';

export const COLS = 400;
export const FILAS = 250;
export const N = COLS * FILAS; // 100 000

/** Cómo se mueve una forma una vez armada. De CAMINO en adelante el sitio sale de una fórmula en la GPU. */
export const QUIETA = 0, MAR = 1, GALAXIA = 3, HUESOS = 4, CAMINO = 5, ANILLO = 6, ESFERA = 7, NUDO = 8;

export interface Forma {
  pos: Float32Array; // xyz + normal empaquetada (0: bolita suelta en el aire)
  col: Uint8Array; // rgb + tamaño (128 = normal)
  tp: DataTexture;
  tc: DataTexture;
  tam: number; // radio de la bolita, en unidades del mundo
  tipo: number;
  luz: number; // cuánto modela la luz el volumen de la forma, 0..1
  ancho: number;
  alto: number;
  /** HUESOS: qué huesos lleva cada bolita y dónde están en cada cuadro. CAMINO: el recorrido. */
  mueve: { por: DataTexture | null; datos: DataTexture; cuadros: number; dura: number } | null;
}

/** Una forma ya calculada, todavía sin texturas: así puede llegar desde el otro hilo. */
export interface Piezas {
  pos: Float32Array<ArrayBuffer>;
  col: Uint8Array<ArrayBuffer>;
  tam: number; tipo?: number; luz?: number; ancho?: number; alto?: number;
  via?: Float32Array<ArrayBuffer>; // CAMINO: el recorrido, punto por punto
}

export class Puntos {
  n = 0;
  readonly max: number;
  p: Float32Array;
  w: Float32Array;
  c: Uint8Array;
  constructor(max = N) {
    this.max = max;
    this.p = new Float32Array(max * 3);
    this.w = new Float32Array(max);
    this.c = new Uint8Array(max * 4);
  }
  pon(x: number, y: number, z: number, w: number, r: number, g: number, b: number, tam = 1) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    this.w[i] = w;
    this.c[i * 4] = r; this.c[i * 4 + 1] = g; this.c[i * 4 + 2] = b;
    this.c[i * 4 + 3] = Math.min(255, Math.max(1, tam * 128));
  }
}

/** Sitio para una bolita suelta: casi todas detrás, unas pocas delante, para dar fondo. */
export function alAire(): [number, number, number] {
  const z = Math.random() < 0.93 ? -2.5 - 15 * Math.random() : 1.5 + 6 * Math.random(), a = 1 - z / 15.86;
  return [(Math.random() * 2 - 1) * 11 * a, (Math.random() * 2 - 1) * 5.4 * a, z];
}

/** Normal en 20 bits (octaedro). Siempre da 1 o más: el 0 queda para las bolitas sueltas. */
export function empaqueta(x: number, y: number, z: number) {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let a = x / s, b = y / s;
  if (z < 0) {
    const a0 = a;
    a = (1 - Math.abs(b)) * (a >= 0 ? 1 : -1);
    b = (1 - Math.abs(a0)) * (b >= 0 ? 1 : -1);
  }
  return Math.round((a * 0.5 + 0.5) * 1023) * 1024 + Math.round((b * 0.5 + 0.5) * 1023) + 1;
}

/** Reparte `n` elementos según sus pesos, sin amontonarlos (muestreo sistemático). */
export function reparte(pesos: Float32Array | number[], n: number, cb: (i: number) => void) {
  let total = 0;
  for (let i = 0; i < pesos.length; i++) total += pesos[i];
  if (!total) return;
  const paso = total / n;
  let meta = Math.random() * paso, suma = 0, hechos = 0;
  for (let i = 0; i < pesos.length && hechos < n; i++) {
    suma += pesos[i];
    while (meta < suma && hechos < n) { cb(i); meta += paso; hechos++; }
  }
}

export const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2831853 * Math.random());

/**
 * Deja en la superficie solo las bolitas que caben sin encimarse y mete el resto hacia dentro.
 * Así se ven como cuentas y no como escamas. `r` es su radio en unidades de la forma.
 */
export function separa(pt: Puntos, r: number, hondo: number) {
  const d = r * 1.72, d2 = d * d, T = 1 << 18, cabeza = new Int32Array(T).fill(-1), sigue = new Int32Array(pt.n);
  const { p, w } = pt, cel = (v: number) => Math.floor(v / d);
  const clave = (x: number, y: number, z: number) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & (T - 1);
  for (let i = 0; i < pt.n; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], cx = cel(x), cy = cel(y), cz = cel(z);
    let cabe = true;
    for (let a = -1; a <= 1 && cabe; a++) for (let b = -1; b <= 1 && cabe; b++) for (let c = -1; c <= 1 && cabe; c++) {
      for (let j = cabeza[clave(cx + a, cy + b, cz + c)]; j >= 0; j = sigue[j]) {
        const dx = p[j * 3] - x, dy = p[j * 3 + 1] - y, dz = p[j * 3 + 2] - z;
        if (dx * dx + dy * dy + dz * dz < d2) { cabe = false; break; }
      }
    }
    if (cabe) { const k = clave(cx, cy, cz); sigue[i] = cabeza[k]; cabeza[k] = i; continue; }
    const n = desempaqueta(w[i]), h = r * 1.25 + hondo * Math.random();
    p[i * 3] = x - n[0] * h; p[i * 3 + 1] = y - n[1] * h; p[i * 3 + 2] = z - n[2] * h;
  }
}
function desempaqueta(w: number): [number, number, number] {
  const v = w - 1, a = Math.floor(v / 1024), x0 = (a / 1023) * 2 - 1, y0 = ((v - a * 1024) / 1023) * 2 - 1;
  let x = x0, y = y0;
  const z = 1 - Math.abs(x) - Math.abs(y);
  if (z < 0) { x = (1 - Math.abs(y0)) * (x0 >= 0 ? 1 : -1); y = (1 - Math.abs(x0)) * (y0 >= 0 ? 1 : -1); }
  const s = Math.hypot(x, y, z) || 1;
  return [x / s, y / s, z / s];
}

export interface Opciones {
  tam: number;
  tipo?: number;
  luz?: number;
  ancho?: number;
  alto?: number;
  via?: Piezas['via'];
  /** Tres números por bolita que se guardan en lugar de su sitio (formas que calcula la GPU). */
  param?: Float32Array;
  aire?: RGB[]; // colores de las que sobran y se quedan flotando
  limpio?: boolean; // ninguna flotando: las que sobran se esconden dentro
}

/**
 * Completa hasta cien mil con bolitas sueltas y las ordena: por columnas de izquierda a
 * derecha y, en cada columna, de abajo arriba. Como todas las formas usan el mismo orden,
 * la bolita número i está en un sitio parecido en todas y al cambiar viajan como una tela
 * en vez de cruzarse al azar.
 */
export function arma(pt: Puntos, o: Opciones): Piezas {
  const aire = o.aire ?? [[244, 238, 223]];
  const m = pt.n;
  const orden = new Float64Array(N);
  const P = new Float32Array(N * 3), W = new Float32Array(N), C = new Uint8Array(N * 4);
  P.set(pt.p.subarray(0, m * 3)); W.set(pt.w.subarray(0, m)); C.set(pt.c.subarray(0, m * 4));
  for (let i = m; i < N; i++) {
    if (o.limpio && m && !o.param) {
      const j = (Math.random() * m) | 0;
      P[i * 3] = P[j * 3]; P[i * 3 + 1] = P[j * 3 + 1]; P[i * 3 + 2] = P[j * 3 + 2]; W[i] = W[j];
      for (let k = 0; k < 3; k++) C[i * 4 + k] = C[j * 4 + k];
      C[i * 4 + 3] = 40;
      continue;
    }
    const [x, y, z] = alAire();
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
    const c = aire[(Math.random() * aire.length) | 0];
    C[i * 4] = c[0]; C[i * 4 + 1] = c[1]; C[i * 4 + 2] = c[2]; C[i * 4 + 3] = 60 + 130 * Math.random() ** 2;
  }
  // Las sueltas se ordenan por un sitio al azar de la forma, para que salgan de toda ella.
  const llave = (i: number, eje: number) => (i < m || !m ? P[i * 3 + eje] : P[((i * 7919) % m) * 3 + eje]);
  ordena(orden, N, (i) => llave(i, 0));
  const col = new Uint32Array(FILAS), trozo = new Float64Array(FILAS);
  const pos = new Float32Array(N * 4), cc = new Uint8Array(N * 4);
  const sitio = new Uint32Array(N);
  for (let i = 0; i < N; i++) sitio[i] = orden[i] % 131072;
  for (let c = 0; c < COLS; c++) {
    for (let f = 0; f < FILAS; f++) col[f] = sitio[c * FILAS + f];
    ordena(trozo, FILAS, (f) => llave(col[f], 1));
    for (let f = 0; f < FILAS; f++) {
      const i = col[trozo[f] % 131072], j = f * COLS + c;
      const Q = o.param && i < m ? o.param : P;
      pos[j * 4] = Q[i * 3]; pos[j * 4 + 1] = Q[i * 3 + 1]; pos[j * 4 + 2] = Q[i * 3 + 2]; pos[j * 4 + 3] = W[i];
      cc[j * 4] = C[i * 4]; cc[j * 4 + 1] = C[i * 4 + 1]; cc[j * 4 + 2] = C[i * 4 + 2]; cc[j * 4 + 3] = C[i * 4 + 3];
    }
  }
  return { pos, col: cc, tam: o.tam, tipo: o.tipo, luz: o.luz, ancho: o.ancho, alto: o.alto, via: o.via };
}

/** Deja en `sale` los índices ordenados por `llave`, empaquetados como llave·2¹⁷ + índice. */
function ordena(sale: Float64Array, n: number, llave: (i: number) => number) {
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < n; i++) { const k = llave(i); if (k < min) min = k; if (k > max) max = k; }
  const e = 1e9 / (max - min || 1);
  for (let i = 0; i < n; i++) sale[i] = Math.floor((llave(i) - min) * e) * 131072 + i;
  sale.subarray(0, n).sort();
}
