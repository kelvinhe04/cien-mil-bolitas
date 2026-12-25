// Las figuras de la página vienen ya repartidas en bolitas (tools/figuras.mjs). Aquí se piden y se visten de color.
import * as THREE from 'three';
import { COLS, FILAS, N, HUESOS, QUIETA, type Forma, alAire, empaqueta } from './base';
import { aForma } from './forma';
import { abre } from './taller';
import type { Cruda } from './cruda';
import { type RGB, enRampa } from '../color';

const guardadas = new Map<string, Promise<Cruda>>();
export function trae(id: string): Promise<Cruda> {
  let p = guardadas.get(id);
  if (!p) {
    p = abre(id);
    p.catch(() => guardadas.delete(id));
    // Con unas pocas a mano basta: las demás las tiene el navegador en su caché.
    if (guardadas.size > 7) guardadas.delete(guardadas.keys().next().value!);
  } else guardadas.delete(id);
  guardadas.set(id, p);
  return p;
}

const HUESO: RGB = [244, 238, 223];
/** De cien mil sitios y colores a una forma. `limpio`: ninguna bolita flotando alrededor. */
export function viste(c: Cruda, o: { tonos: RGB[] | 'propios'; mezcla?: boolean; aire?: RGB[]; limpio?: boolean }): Forma {
  const { cab } = c, por = c.por && new Uint8Array(c.por), pos = new Float32Array(c.pos), col = new Uint8Array(N * 4), aire = o.aire ?? (o.tonos === 'propios' ? [HUESO] : o.tonos.slice(-1));
  for (let i = 0; i < N; i++) {
    const k = i * 4;
    if (pos[k + 3] < 0.5) {
      if (o.limpio || Math.random() < 0.55) { // escondida detrás de su vecina
        const v = k ? k - 4 : 4;
        for (let e = 0; e < 3; e++) pos[k + e] = c.pos[v + e];
        pos[k + 3] = c.pos[v + 3] || empaqueta(0, 0, 1); col[k + 3] = 1;
        if (por) for (let e = 0; e < 3; e++) por[k + e] = por[v + e];
        continue;
      }
      const p = alAire(), a = aire[(Math.random() * aire.length) | 0];
      pos[k] = p[0]; pos[k + 1] = p[1]; pos[k + 2] = p[2];
      col[k] = a[0]; col[k + 1] = a[1]; col[k + 2] = a[2]; col[k + 3] = 60 + 130 * Math.random() ** 2;
      continue;
    }
    const luz = c.sombra[i] / 7, az = Math.random(), f = 0.42 + 0.62 * luz;
    let r: number, g: number, b: number;
    if (o.tonos === 'propios') { const v = f * (0.95 + 0.1 * az); r = c.propio[k] * v; g = c.propio[k + 1] * v; b = c.propio[k + 2] * v; }
    else { const t = o.mezcla ? o.tonos[(az * o.tonos.length) | 0] : enRampa(o.tonos, luz * (0.8 + 0.25 * az)); r = t[0] * f; g = t[1] * f; b = t[2] * f; }
    col[k] = Math.min(255, r); col[k + 1] = Math.min(255, g); col[k + 2] = Math.min(255, b); col[k + 3] = c.propio[k + 3];
  }
  let mueve: Forma['mueve'] = null;
  if (por && c.datos) {
    const texPor = new THREE.DataTexture(por, COLS, FILAS, THREE.RGBAFormat, THREE.UnsignedByteType);
    const datos = new THREE.DataTexture(c.datos, cab.huesos * 3, cab.cuadros, THREE.RGBAFormat, THREE.HalfFloatType);
    for (const t of [texPor, datos]) { t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; }
    mueve = { por: texPor, datos, cuadros: cab.cuadros, dura: cab.dura };
  }
  return aForma({ pos, col, tam: cab.tam, tipo: mueve ? HUESOS : QUIETA, luz: 1, ancho: cab.ancho * 0.94, alto: cab.dim[1] }, mueve);
}

/** Cambia los colores de una forma que trae los suyos, según lo clara que sea cada bolita. */
export function repinta(f: Forma, tonos: RGB[], mezcla: boolean) {
  for (let k = 0; k < N * 4; k += 4) {
    const t = mezcla ? tonos[(Math.random() * tonos.length) | 0] : enRampa(tonos, ((f.col[k] * 0.3 + f.col[k + 1] * 0.59 + f.col[k + 2] * 0.11) / 255 - 0.12) * 1.25);
    f.col[k] = t[0]; f.col[k + 1] = t[1]; f.col[k + 2] = t[2];
  }
  f.tc.needsUpdate = true;
  return f;
}
