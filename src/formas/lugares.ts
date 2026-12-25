// El mar y la galaxia: no salen de un modelo, salen de una fórmula.
import { type Piezas, Puntos, N, MAR, GALAXIA, arma, empaqueta, gauss } from './base';
import type { Cruda } from './cruda';
import { type RGB, mezclaRGB } from '../color';

export interface EnAgua { x: number; z: number; s: number; giro: number } // dónde va el barco
export const NIVEL = -2.9; // altura del agua

/**
 * Reparte las bolitas para que se vean igual de juntas cerca y en el horizonte. El barco ocupa las
 * demás; va escrito en coordenadas del agua y la GPU lo mece con la misma ola (enjambre.ts).
 */
export function mar(aspecto: number, distCam: number, semiAlto: number, barco: Cruda, b: EnAgua): Piezas {
  const pt = new Puntos(), TAM = 0.05, NB = 36000;
  const hondo: RGB = [9, 74, 92], medio: RGB = [34, 148, 156], claro: RGB = [126, 214, 206];
  const c = Math.cos(b.giro), s = Math.sin(b.giro), alto = barco.cab.dim[1], r = (barco.cab.tam * Math.sqrt(N / NB) * b.s) / TAM;
  for (let k = 0, i = 0; k < NB; k++) {
    i = Math.floor((k + Math.random()) * (N / NB));
    if (barco.pos[i * 4 + 3] < 0.5) continue;
    const x = barco.pos[i * 4] * b.s, y = (barco.pos[i * 4 + 1] + alto * 0.5 - 0.075) * b.s, z = barco.pos[i * 4 + 2] * b.s, f = 0.42 + (0.58 * barco.sombra[i]) / 7; // nunca pasa de 1: el color va en un byte
    pt.pon(b.x + x * c + z * s, y, b.z - x * s + z * c, giraNormal(barco.pos[i * 4 + 3], c, s), barco.propio[i * 4] * f, barco.propio[i * 4 + 1] * f, barco.propio[i * 4 + 2] * f, (barco.propio[i * 4 + 3] / 128) * r);
  }
  const m = Math.round(N * 0.9975) - pt.n;
  for (let i = 0; i < m; i++) {
    const v = 0.018 + 0.62 * ((i + Math.random()) / m) ** 1.15;
    const d = Math.min(150, -NIVEL / (v * semiAlto * 2));
    const u = (Math.random() * 2 - 1) * 1.12;
    const q = Math.random() < 0.14 ? claro : mezclaRGB(hondo, medio, Math.random());
    pt.pon(u * d * semiAlto * Math.max(0.8, aspecto), 0, distCam - d, 1, q[0], q[1], q[2], Math.min(1.99, 0.72 + d * 0.036));
  }
  return arma(pt, { tam: TAM, tipo: MAR, aire: [[126, 214, 206]] });
}
/** Gira una normal empaquetada alrededor del eje vertical. Nunca da 1: ese valor es el del agua. */
function giraNormal(w: number, c: number, s: number) {
  const v = w - 1, a = Math.floor(v / 1024), n = (k: number) => (k / 1023) * 2 - 1, x0 = n(a), y0 = n(v - a * 1024);
  let x = x0, y = y0;
  const z = 1 - Math.abs(x) - Math.abs(y);
  if (z < 0) { x = (1 - Math.abs(y0)) * (x0 >= 0 ? 1 : -1); y = (1 - Math.abs(x0)) * (y0 >= 0 ? 1 : -1); }
  return Math.max(2, empaqueta(x * c + z * s, y, -x * s + z * c));
}

export function galaxia(): Piezas {
  const pt = new Puntos();
  const centro: RGB = [255, 250, 236], nucleo: RGB = [255, 222, 170], barra: RGB = [255, 196, 138], azul: RGB = [150, 184, 255], blanco: RGB = [236, 240, 255], rosa: RGB = [255, 120, 160], polvo: RGB = [118, 92, 128];
  const tam = () => 0.42 + 1.5 * Math.random() ** 7;
  const pon = (x: number, y: number, z: number, c: RGB, t = tam()) => pt.pon(x, y, z, 1, c[0], c[1], c[2], t);
  for (let i = 0; i < N * 0.992; i++) {
    const s = Math.random();
    if (s < 0.17) {
      const r = 0.13 * Math.abs(gauss()) ** 1.1;
      const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1);
      pon(r * Math.sin(b) * Math.cos(a), r * Math.cos(b) * 0.7, r * Math.sin(b) * Math.sin(a), mezclaRGB(centro, barra, Math.min(1, r * 4.5 + Math.random() * 0.25)));
    } else if (s < 0.26) {
      const x = (Math.random() * 2 - 1) * 0.27, z = gauss() * 0.035, g = 0.45;
      pon(x * Math.cos(g) - z * Math.sin(g), gauss() * 0.02, x * Math.sin(g) + z * Math.cos(g), mezclaRGB(barra, nucleo, Math.random()));
    } else if (s < 0.86) {
      // Cuatro brazos: dos con más estrellas.
      const k = Math.random(), brazo = k < 0.36 ? 0 : k < 0.72 ? 2 : k < 0.86 ? 1 : 3;
      const r = 0.24 + 0.78 * Math.random() ** 1.25;
      const a = 0.45 + brazo * (Math.PI / 2) + Math.log(r / 0.24) / Math.tan(0.23);
      const ancho = 0.022 + 0.034 * r;
      const e = Math.random();
      const c = e < 0.035 ? rosa : e < 0.16 ? polvo : mezclaRGB(azul, blanco, Math.random() ** 1.5);
      pon(r * Math.cos(a) + gauss() * ancho, gauss() * 0.012, r * Math.sin(a) + gauss() * ancho, c);
    } else {
      const r = Math.sqrt(-Math.log(1 - Math.random() * 0.97)) * 0.52, a = Math.random() * 6.283;
      pon(r * Math.cos(a), gauss() * 0.018, r * Math.sin(a), mezclaRGB(blanco, polvo, Math.random()));
    }
  }
  return arma(pt, { tam: 0.0036, tipo: GALAXIA, luz: 0, ancho: 1.7, alto: 1.3, aire: [[236, 240, 255], [150, 184, 255]] });
}
