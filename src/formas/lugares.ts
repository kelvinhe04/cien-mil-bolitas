// El mar y la galaxia: no salen de un modelo, salen de una fórmula.
import { type Forma, Puntos, N, MAR, GALAXIA, compone, gauss } from './base';
import { type RGB, mezclaRGB } from '../color';

/** La misma ola que calcula la GPU (sim.ts), para que tu bolita flote en su sitio. */
export function ola(x: number, z: number, t: number) {
  const s = (v: number) => 1 - Math.abs(Math.sin(v));
  return 0.62 * s(x * 0.16 + z * 0.1 + t * 0.32) + 0.4 * s(-x * 0.13 + z * 0.27 + t * 0.41) + 0.13 * Math.sin(x * 0.9 + z * 0.7 + t * 1.5) + 0.06 * Math.sin(x * 1.9 - z * 1.6 + t * 2.2);
}

export const NIVEL = -2.9; // altura del agua

/** Reparte las bolitas para que se vean igual de juntas cerca y en el horizonte. */
export function mar(aspecto: number, distCam: number, semiAlto: number): Forma {
  const pt = new Puntos();
  const hondo: RGB = [9, 74, 92], medio: RGB = [34, 148, 156], claro: RGB = [126, 214, 206];
  const m = Math.round(N * 0.9975);
  for (let i = 0; i < m; i++) {
    const v = 0.018 + 0.62 * ((i + Math.random()) / m) ** 1.15;
    const d = Math.min(150, -NIVEL / (v * semiAlto * 2));
    const u = (Math.random() * 2 - 1) * 1.12;
    const c = Math.random() < 0.14 ? claro : mezclaRGB(hondo, medio, Math.random());
    pt.pon(u * d * semiAlto * Math.max(0.8, aspecto), 0, distCam - d, 1, c[0], c[1], c[2], Math.min(1.99, 0.62 + d * 0.032));
  }
  return compone(pt, { tam: 0.05, tipo: MAR, aire: [[126, 214, 206]] });
}

export const SOL = { r: 0.54, a: 2.45 }; // a poco más de medio camino entre el centro y el borde

export function galaxia(): Forma {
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
  return compone(pt, { tam: 0.0036, tipo: GALAXIA, luz: 0, ancla: { x: SOL.r * Math.cos(SOL.a), y: 0, z: SOL.r * Math.sin(SOL.a), r: 0.02 }, aire: [[236, 240, 255], [150, 184, 255]] });
}
export const giroGalaxia = (r: number, t: number) => -t * 0.035 / (0.18 + r);

/** Una nube hueca, para cuando tu bolita crece y aparta a todas las demás. */
export function cascara(): Forma {
  const pt = new Puntos();
  for (let i = 0; i < N; i++) {
    const z = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - z * z), r = 13 + Math.random() * 7;
    // Todas detrás de la tuya: cuando llena la pantalla no queda ninguna delante.
    pt.pon(r * s * Math.cos(a), r * s * Math.sin(a), -6 - r * Math.abs(z), 1, 244, 238, 223, 0.6 + Math.random());
  }
  return compone(pt, { tam: 0.05, luz: 0 });
}
