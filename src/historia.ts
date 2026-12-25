// El recorrido: qué toman por forma las bolitas en cada parada, dónde se pone y qué color tiene el fondo.
import * as THREE from 'three';
import type { Forma } from './formas/base';
import { trae, viste } from './formas/figura';
import { NIVEL } from './formas/lugares';
import { deFormula, deImagen, deTexto, mar } from './formas/taller';
import { perla } from './formas/ejemplo';
import { type RGB, deHex, luminancia, mezclaRGB } from './color';
import { AGUA, CAPITULOS, type Capitulo, ESPACIO, type Figura, type Fondo, NOCHE, VINO, figura } from './figuras';

export const DIST = 15.86, FOV = 35, SEMI = Math.tan((FOV / 2) * Math.PI / 180); // se ven 10 unidades de alto
export interface Vista { w: number; h: number; ancho: number; alto: number; aspecto: number; vertical: boolean }

export interface Escena {
  id: string;
  cap?: Capitulo;
  arriba?: boolean; // el texto, arriba
  /** Las palabras se quedan guardadas; las figuras se sueltan al alejarse. */
  palabra?: string;
  titulo?: string;
  de?: string;
  dato?: string;
  forma: Forma | null;
  crea(v: Vista): Promise<Forma>;
  /** Coloca la forma y devuelve su escala. `d`: cuánto falta o cuánto pasó de esta parada, de -1 a 1. */
  pon(m: THREE.Matrix4, v: Vista, t: number, f: Forma, d: number): number;
  fondo: Fondo;
  oscura: boolean; // fondo claro: el texto va oscuro
  turb: number;
  flujo: [number, number, number];
  rehacer?: boolean; // depende del formato de la pantalla
}

const E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
export function compon(m: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry: number, rz: number, s: number) {
  m.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.setScalar(s));
  return s;
}
/** El texto va en una esquina: cuenta el color de las orillas, no el del centro. */
export const esClaro = (f: Fondo) => luminancia(mezclaRGB(deHex(f[0]), deHex(f[1]), 0.6)) > 0.2;

function palabra(id: string, texto: string, fondo: Fondo, tonos: string[], o: { cap?: Capitulo; mezcla?: boolean; y?: number; ancho?: number; flujo?: [number, number, number] } = {}): Escena {
  const oscura = esClaro(fondo);
  return {
    id, cap: o.cap, palabra: texto, forma: null, fondo, oscura, turb: 1.5, flujo: o.flujo ?? [0, 0, 5],
    crea: () => deTexto(texto, { tonos: tonos.map(deHex), mezcla: o.mezcla }),
    pon(m, v, t, f) {
      const s = Math.min((v.ancho * (v.vertical ? 0.84 : o.ancho ?? 0.7)) / f.ancho, (v.alto * 0.42) / f.alto);
      return compon(m, 0, o.y ?? 0.1, 0, 0.03 * Math.sin(t * 0.5), 0.07 * Math.sin(t * 0.37), 0, s);
    },
  };
}

function escena(g: Figura, i: number): Escena {
  const viva = g.cap === 'abstracto';
  return {
    id: g.id, cap: g.cap, titulo: g.nombre, de: g.de, dato: g.dato, forma: null, fondo: g.fondo, oscura: esClaro(g.fondo),
    turb: 1.3 + (i % 3) * 0.2, flujo: [[0, 0.8, 4], [0, 0, 4.8], [1.2, 1.4, 3]][i % 3] as [number, number, number],
    crea: async () => (g.hace ? deFormula(g.hace) : viste(await trae(g.id), { tonos: 'propios' })),
    pon(m, v, t, f, d) {
      // Con el scroll va girando; quieta, apenas se mece.
      const giro = g.giro + 0.13 * Math.sin(t * 0.31) + (viva ? 0 : d * 1.1), alza = g.alza + (viva ? 0.12 * Math.sin(t * 0.23) : 0);
      // Vista desde arriba, el fondo de la figura también ocupa alto.
      const alto = g.hace ? f.alto : f.alto * Math.cos(g.alza) + f.ancho * Math.sin(g.alza) * 0.85;
      const s = g.e * (v.vertical ? Math.min((v.ancho * 0.95) / f.ancho, 6.5 / alto) : Math.min(8.1 / alto, (v.ancho * 0.62) / f.ancho, 9.6));
      return compon(m, v.vertical ? 0 : v.ancho * 0.13, v.vertical ? 1.15 : -0.2, 0, alza, giro, 0, s);
    },
  };
}

const TINTES: Record<Capitulo, { fondo: Fondo; tonos: string[]; mezcla?: boolean; ancho?: number }> = {
  heroes: { fondo: NOCHE, tonos: ['#7d1020', '#e8322c', '#ffd257'] },
  anime: { fondo: ['#ffd9e4', '#ee9db8'], tonos: ['#5b1d6e', '#d6246e', '#ff7fa8'], ancho: 0.6 },
  leyendas: { fondo: VINO, tonos: ['#7a4a12', '#f0a63a', '#fff0bd'] },
  animales: { fondo: ['#17503a', '#04160f'], tonos: ['#f28a1e', '#f7b13c', '#fff1d0', '#26170f'], mezcla: true },
  paises: { fondo: ['#c4e4fb', '#6fb0e4'], tonos: ['#d62f3c', '#f7f4ec', '#1c4fa8', '#f4b81f', '#17824c'], mezcla: true, ancho: 0.62 },
  paisajes: { fondo: ['#ffe3c2', '#f0a184'], tonos: ['#173f3c', '#2c7a5a', '#8fbf6a'] },
  abstracto: { fondo: ESPACIO, tonos: ['#ff3d9a', '#ffb35c', '#4de0c8', '#6a5cff', '#f7f0e0'], mezcla: true },
  escenas: { fondo: ['#43237a', '#120627'], tonos: ['#5f3bd0', '#ff8f6b', '#ffe9b8'] },
};
const RECORRIDO: Record<Capitulo, string[]> = {
  heroes: ['ciudad', 'kiiro', 'armadura', 'mecha'],
  anime: ['nube', 'zoro', 'narutos', 'ichigo', 'cincohojas', 'titan', 'igris', 'rudeus', 'rengoku', 'saitama', 'eva', 'totoro'],
  leyendas: ['dragonvuela', 'serpiente', 'samurai', 'fenix'],
  animales: ['tigre', 'dinosaurios', 'ballenaazul'],
  paises: ['eiffel', 'taj', 'libertad', 'chichen', 'moai', 'opera'],
  paisajes: ['japon', 'canon', 'everest', 'mar', 'tierra'],
  abstracto: ['nudo', 'atractor', 'anillo', 'esfera'],
  escenas: ['tokio', 'tortuga', 'carrusel', 'astronauta', 'galaxia'],
};

const enElMar: Escena = {
  id: 'mar', cap: 'paisajes', titulo: 'Mar abierto', dato: 'Las olas se calculan al momento y no se repiten. El barco sube y baja con ellas.', forma: null, fondo: AGUA, oscura: false, arriba: true, turb: 1.1, flujo: [0, 2.2, 3], rehacer: true,
  crea: async (v) => mar(v.aspecto, DIST, SEMI, await trae('barco'), barcoEn(v)),
  pon: (m) => compon(m, 0, NIVEL, 0, 0, 0, 0, 1),
};
export const barcoEn = (v: Vista) => (v.vertical ? { x: 0.45, z: 0.5, s: 5.2, giro: -0.75 } : { x: 2.4, z: 1.5, s: 9.4, giro: -0.8 });

const cuadro: Escena = {
  id: 'perla', titulo: 'Y tu foto también', dato: 'Esta es La joven de la perla, que pintó Vermeer hacia 1665. Con la tuya se hace igual, aquí abajo.', forma: null, fondo: ['#2a2a22', '#0a0a08'], oscura: false, turb: 1.4, flujo: [0, 0, 4.5],
  crea: async () => { const { img, profundidad } = await perla(); return deImagen(img, { tonos: 'propios', grano: 0.05, relieve: 0.6, recorte: 0.27, profundidad }); },
  pon(m, v, t) {
    const g = -0.2 + 0.2 * Math.sin(t * 0.33);
    return v.vertical ? compon(m, 0, 1.45, 0, 0, g, 0, Math.min(6.6, v.ancho * 1.35)) : compon(m, v.ancho * 0.16, 0, 0, 0, g, 0, 9.4);
  },
};

let n = 0;
export const ESCENAS: Escena[] = [
  palabra('bolitas', 'bolitas', NOCHE, [...Array(8).fill('#f7f0e0'), '#d9d3ea', '#93a4f0', '#5f78e0', '#ffc83d', '#ff7a5c', '#4fd1b0'], { mezcla: true, y: 0.75, ancho: 0.78 }),
  ...CAPITULOS.flatMap(({ id, nombre }) => {
    const t = TINTES[id];
    return [palabra(id, nombre.toLowerCase(), t.fondo, t.tonos, { cap: id, mezcla: t.mezcla, ancho: t.ancho }), ...RECORRIDO[id].map((x) => (x === 'mar' ? enElMar : escena(figura(x)!, n++)))];
  }),
  cuadro,
];
export type { RGB };
