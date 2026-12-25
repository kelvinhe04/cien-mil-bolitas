// Las escenas del scroll. Cada una dice qué forma toman las bolitas, dónde va la tuya y qué color tiene el fondo.
import * as THREE from 'three';
import { type Forma, LATIDO } from './formas/base';
import { deTexto } from './formas/mascara';
import { GALERIA, deGaleria, riega } from './formas/modelo';
import { NIVEL, SOL, cascara, galaxia, giroGalaxia, mar, ola } from './formas/lugares';
import { deImagen } from './formas/imagen';
import { type RGB, deHex } from './color';

export const DIST = 15.86, FOV = 35, SEMI = Math.tan((FOV / 2) * Math.PI / 180); // se ven 10 unidades de alto
export interface Vista { w: number; h: number; ancho: number; alto: number; aspecto: number; vertical: boolean }

export interface Escena {
  id: string;
  forma: Forma | null;
  crea(v: Vista): Forma | Promise<Forma>;
  /** Coloca la forma y devuelve su escala. */
  pon(m: THREE.Matrix4, v: Vista, t: number, f: Forma): number;
  /** Sitio de tu bolita; devuelve su radio. Si falta, sale de `forma.ancla`. */
  tuya?(p: THREE.Vector3, v: Vista, t: number, m: THREE.Matrix4, s: number, f: Forma): number;
  fondo: [string, string];
  oscura?: boolean; // fondo claro: el texto va oscuro
  turb: number;
  flujo: [number, number, number];
  halo?: number;
  rehacer?: boolean; // depende del formato de la pantalla
}

const hueso: RGB[] = [deHex('#8f866f'), deHex('#e2d8bf'), deHex('#f8f2e2')];
const E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
export function compon(m: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry: number, rz: number, s: number) {
  m.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.setScalar(s));
  return s;
}

function palabra(id: string, texto: string, hueco: number, o: { tonos: RGB[]; mezcla?: boolean; fondo: [string, string]; oscura?: boolean; y?: number; ancho?: number; turb?: number; flujo?: [number, number, number] }): Escena {
  return {
    id, forma: null, fondo: o.fondo, oscura: o.oscura, turb: o.turb ?? 1.5, flujo: o.flujo ?? [0, 0, 5],
    crea: () => deTexto(texto, { tonos: o.tonos, mezcla: o.mezcla, hueco }),
    pon(m, v, t, f) {
      const s = Math.min((v.ancho * (v.vertical ? 0.83 : o.ancho ?? 0.72)) / f.ancho, (v.alto * 0.42) / f.alto);
      return compon(m, 0, o.y ?? 0.25, 0, 0.03 * Math.sin(t * 0.5), 0.06 * Math.sin(t * 0.37), 0, s);
    },
  };
}

let sombraPerla: Promise<{ d: Float32Array; w: number; h: number }> | null = null;
export const urlPerla = `${import.meta.env.BASE_URL}img/perla.jpg`;
export async function perla() {
  const carga = async (u: string) => { const i = new Image(); i.src = u; await i.decode(); return i; };
  sombraPerla ??= carga(`${import.meta.env.BASE_URL}img/perla-fondo.png`).then((i) => {
    const c = document.createElement('canvas');
    c.width = i.width; c.height = i.height;
    const g = c.getContext('2d')!;
    g.drawImage(i, 0, 0);
    const px = g.getImageData(0, 0, c.width, c.height).data, d = new Float32Array(c.width * c.height);
    for (let k = 0; k < d.length; k++) d[k] = px[k * 4] / 255;
    return { d, w: c.width, h: c.height };
  });
  const [img, profundidad] = await Promise.all([carga(urlPerla), sombraPerla]);
  return { img, profundidad };
}

const NOCHE: [string, string] = ['#1c2c78', '#090f33'], AGUA: [string, string] = ['#0d5560', '#031a22'], HIELO: [string, string] = ['#dfe9ee', '#93acbc'];
const LIENZO: [string, string] = ['#2a2a22', '#0a0a08'], VINO: [string, string] = ['#5a1226', '#1a040c'], ESPACIO: [string, string] = ['#0c0d22', '#010104'];
const fosil: RGB[] = [deHex('#1f120d'), deHex('#7c4a2b'), deHex('#d2a878')];

export const visera = (_x: number, _y: number, _z: number, c: RGB): RGB | null => (c[0] - c[2] > 40 ? [214, 132, 58] : null);
const lento = (t: number, a: number, w: number) => a * Math.sin(t * w);

export const ESCENAS: Escena[] = [
  palabra('bolitas', 'bolitas', 1, { tonos: [...Array(9).fill(deHex('#f7f0e0')), ...Array(3).fill(deHex('#d9d3ea')), deHex('#93a4f0'), deHex('#5f78e0')], mezcla: true, fondo: NOCHE, y: 0.9, ancho: 0.76 }),
  palabra('cuenta', '100 000', 1, { tonos: [deHex('#5f78e0'), deHex('#b9c4f5'), deHex('#f7f0e0')], fondo: NOCHE, flujo: [0, 1.5, 6] }),
  palabra('boya', 'boya', 1, { tonos: [deHex('#1d8a93'), deHex('#8fd9d0'), deHex('#effaf3')], fondo: AGUA, ancho: 0.6 }),
  {
    id: 'mar', forma: null, fondo: AGUA, turb: 1.1, flujo: [0, 2.2, 3], rehacer: true,
    crea: (v) => mar(v.aspecto, DIST, SEMI),
    pon: (m) => compon(m, 0, NIVEL, 0, 0, 0, 0, 1),
    tuya(p, v, t) {
      const x = v.vertical ? 0.7 : 2.9, z = 4.6, r = v.vertical ? 0.42 : 0.56;
      p.set(x, NIVEL + ola(x, z, t) + r * 0.42, z);
      return r;
    },
  },
  palabra('ojo', 'ojo', 2, { tonos: fosil, fondo: HIELO, oscura: true, ancho: 0.5 }),
  {
    id: 'mamut', forma: null, fondo: HIELO, oscura: true, turb: 1.5, flujo: [0, 0.8, 4],
    crea: async () => riega(await deGaleria('mamut'), { tonos: fosil, tam: 0.0026 }),
    pon: (m, v, t) => v.vertical
      ? compon(m, 0.12, 1.1, 0, 0.04, -1.0 + lento(t, 0.12, 0.3), 0, v.ancho * 1.0)
      : compon(m, 0.9, 0.35, -0.5, 0.05, -1.02 + lento(t, 0.14, 0.3), 0, Math.min(11.6, v.ancho * 0.72)),
    tuya: (p, _v, _t, m, s) => { p.set(...OJO).applyMatrix4(m); return 0.019 * s; },
  },
  palabra('joya', 'joya', 1, { tonos: [deHex('#7a5a1e'), deHex('#e5b64c'), deHex('#fbeec2')], fondo: LIENZO, ancho: 0.56 }),
  {
    id: 'perla', forma: null, fondo: LIENZO, turb: 1.4, flujo: [0, 0, 4.5],
    crea: async () => {
      const { img, profundidad } = await perla();
      return deImagen(img, { tonos: 'propios', grano: 0.05, relieve: 0.6, recorte: 0.27, profundidad });
    },
    pon(m, v, t) {
      const g = -0.2 + lento(t, 0.2, 0.33);
      return v.vertical ? compon(m, 0, 1.45, 0, 0, g, 0, Math.min(6.6, v.ancho * 1.35)) : compon(m, v.ancho * 0.19, 0, 0, 0, g, 0, 9.4);
    },
    tuya: (p, _v, _t, m, s) => { p.set(...PERLA).applyMatrix4(m); return 0.0245 * s; },
  },
  palabra('corazon', 'corazón', 1, { tonos: [deHex('#8c1f3a'), deHex('#f08a8f'), deHex('#fff0e6')], fondo: VINO, ancho: 0.74 }),
  {
    id: 'astronauta', forma: null, fondo: VINO, turb: 1.5, flujo: [0, 1, 4.5],
    crea: async () => riega(await deGaleria('astronauta'), {
      tonos: hueso, tam: 0.0036, tipo: LATIDO,
      pinta: visera,
    }),
    pon: (m, v, t) => v.vertical
      ? compon(m, 0, 0.95, 0, 0, -0.3 + lento(t, 0.22, 0.32), 0, Math.min(6.4, v.ancho * 1.12))
      : compon(m, v.ancho * 0.17, -0.1, 0, 0, -0.34 + lento(t, 0.22, 0.32), 0, 8.9),
    tuya(p, _v, t, m, s) {
      p.set(...PECHO).applyMatrix4(m);
      const f = pulso(t) % 1;
      return s * 0.034 * (1 + 0.24 * Math.exp(-f * 9) + 0.12 * Math.exp(-Math.abs(f - 0.28) * 16));
    },
  },
  palabra('sol', 'sol', 1, { tonos: [deHex('#6a5a8c'), deHex('#ffc88a'), deHex('#fff4dc')], fondo: ESPACIO, ancho: 0.46 }),
  {
    id: 'galaxia', forma: null, fondo: ESPACIO, turb: 1.8, flujo: [0, 0, 5], halo: 1,
    crea: galaxia,
    pon: (m, v) => v.vertical ? compon(m, 0, 0.9, 0, 1.0, 0, -0.5, 3.1) : compon(m, 0.6, 0.5, 0, 0.82, 0, -0.3, 6.1),
    tuya(p, _v, t, m, s) {
      const a = SOL.a - giroGalaxia(SOL.r, t);
      p.set(SOL.r * Math.cos(a), 0, SOL.r * Math.sin(a)).applyMatrix4(m);
      return 0.019 * s;
    },
  },
  {
    id: 'todo', forma: null, fondo: ESPACIO, turb: 0.4, flujo: [0, 0, 0],
    crea: cascara,
    pon: (m) => compon(m, 0, 0, 0, 0, 0, 0, 1),
    tuya(p, v) {
      p.set(0, 0, 0);
      // Lo justo para tapar las esquinas.
      return DIST * Math.sin(Math.atan(SEMI * Math.hypot(1, v.aspecto))) * 1.06;
    },
  },
];

// Sitios medidos sobre los modelos, con su lado mayor igual a 1.
export const OJO: [number, number, number] = [0.071, 0.207, 0.208];
export const PERLA: [number, number, number] = [0.108, -0.048, 0.02];
export const PECHO: [number, number, number] = [0.1, 0.235, 0.12];

export const pulso = (t: number) => t * 1.05; // 63 latidos por minuto
export const NOMBRES = GALERIA;
