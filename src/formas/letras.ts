// Dibuja un texto para luego inflarlo (mascara.ts).
import type { Dibujo } from './mascara';

export const FUENTE = '"Unbounded Variable"';
const lienzo = document.createElement('canvas');
const ctx = lienzo.getContext('2d', { willReadFrequently: true })!;

export function dibuja(texto: string): Dibujo {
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
  const alta = ctx.measureText('o').actualBoundingBoxAscent || T;
  lineas.forEach((l, i) => ctx.fillText(l, (W - anchos[i]) / 2, margen + T * 0.92 + i * alto));
  return { px: ctx.getImageData(0, 0, W, H).data, W, H, T, alta };
}
