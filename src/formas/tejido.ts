// Una foto ya reducida se vuelve un tejido de cuentas en panal.
import { N, type Piezas, Puntos, arma, empaqueta } from './base';
import { type RGB, enRampa, luminancia } from '../color';

export const HUECO = 0.9945; // las demás quedan flotando
export interface OpFoto {
  tonos: RGB[] | 'propios';
  mezcla?: boolean;
  grano: number; // 0 fino .. 1 grueso
  relieve: number; // 0..1
  recorte: number; // 0: nada; hasta 1: deja solo lo más cercano
  limpio?: boolean;
  profundidad?: { d: Float32Array; w: number; h: number } | null;
}

export interface Puntadas { px: Uint8ClampedArray; cols: number; filas: number; ew: number; eh: number; paso: number }

export function teje({ px, cols, filas, ew, eh, paso }: Puntadas, o: OpFoto): Piezas {
  const M = Math.round(N * HUECO);
  const z = new Float32Array(cols * filas), vale = new Uint8Array(cols * filas);
  const P = o.profundidad;
  let n = 0;
  for (let y = 0; y < filas; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x;
    z[i] = P ? P.d[Math.floor((y + 0.5) / filas * P.h) * P.w + Math.floor((x + 0.5) / cols * P.w)] : luminancia([px[i * 4], px[i * 4 + 1], px[i * 4 + 2]]) ** 0.45;
    vale[i] = px[i * 4 + 3] > 110 && z[i] >= o.recorte ? 1 : 0;
    n += vale[i];
  }
  const fondo = o.relieve * (P ? 0.62 : 0.22);
  const capas = n ? Math.max(1, Math.floor(M / n)) : 0;
  const pt = new Puntos();
  let sobran = n ? M - capas * n : 0;
  const alza = (x: number, y: number) => z[Math.min(filas - 1, Math.max(0, y)) * cols + Math.min(cols - 1, Math.max(0, x))] * fondo;
  for (let y = 0; y < filas; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x;
    if (!vale[i]) continue;
    const X = (x + 0.25 + (y & 1) * 0.5) * paso - ew / 2, Y = eh / 2 - (y + 0.5) * paso * 0.866, Z = z[i] * fondo - fondo / 2;
    const dx = (alza(x + 1, y) - alza(x - 1, y)) / (2 * paso), dy = (alza(x, y - 1) - alza(x, y + 1)) / (2 * paso);
    const s = Math.sqrt(1 + dx * dx + dy * dy);
    // Un salto brusco de profundidad es un borde, no una ladera.
    const w = s > 3 ? empaqueta(0, 0, 1) : empaqueta(-dx / s, -dy / s, 1 / s);
    const propio: RGB = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];
    const c = o.tonos === 'propios' ? propio : o.mezcla ? o.tonos[(Math.random() * o.tonos.length) | 0] : enRampa(o.tonos, luminancia(propio) ** 0.45);
    let k = capas;
    if (sobran > 0 && Math.random() < 0.5) { k++; sobran--; }
    for (let j = 0; j < k; j++) pt.pon(X, Y, Z - j * paso * 0.8, w, c[0], c[1], c[2], j ? 0.96 : 1);
  }
  return arma(pt, { tam: paso * 0.53, luz: P ? 0.75 : 0.4, limpio: o.limpio, ancho: ew, alto: eh, aire: o.tonos === 'propios' ? undefined : o.tonos.slice(-1) });
}
