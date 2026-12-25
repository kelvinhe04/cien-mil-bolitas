export type RGB = [number, number, number]; // sRGB, 0..255

export const deHex = (h: string): RGB => {
  const n = parseInt(h.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const aHex = (c: RGB) => '#' + c.map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, '0')).join('');
export const mezclaRGB = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

const aLineal = (x: number) => ((x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
const aSRGB = (x: number) => 255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055);

export const luminancia = (c: RGB) => 0.2126 * aLineal(c[0]) + 0.7152 * aLineal(c[1]) + 0.0722 * aLineal(c[2]);

/** OKLCH: claridad 0..1, croma, tono en radianes. */
export function aOklch(c: RGB): [number, number, number] {
  const [r, g, b] = c.map(aLineal);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), Math.atan2(B, A)];
}
function oklabARGB(L: number, A: number, B: number): RGB {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    aSRGB(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    aSRGB(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    aSRGB(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}
/** Baja el croma lo justo para que el color exista en pantalla. */
export function deOklch(L: number, C: number, h: number): RGB {
  for (let c = C; c > 0; c -= 0.004) {
    const rgb = oklabARGB(L, c * Math.cos(h), c * Math.sin(h));
    if (rgb.every((x) => x > -0.6 && x < 255.6)) return rgb.map((x) => Math.min(255, Math.max(0, x))) as RGB;
  }
  return oklabARGB(L, 0, 0);
}
export const tinte = (hex: string, L: number, C: number): RGB => {
  const [, c, h] = aOklch(deHex(hex));
  return deOklch(L, Math.min(C, c), h);
};

/** Versión oscura de un color. Los naranjas y amarillos se van al rojo para no quedar cafés. */
export const oscuro = (hex: string, L: number, C: number): RGB => {
  const [, c, h] = aOklch(deHex(hex)), g = (h * 180) / Math.PI;
  const giro = g > 25 && g < 125 ? Math.min(34, (g - 25) * 1.1) * Math.min(1, (125 - g) / 25) : 0;
  return deOklch(L, Math.min(C, c), ((g - giro) * Math.PI) / 180);
};

export interface Paleta { id: string; nombre: string; tonos: string[]; mezcla?: boolean }

/** `mezcla`: los tonos se reparten al azar. Si no, van de la sombra a la luz. */
export const PALETAS: Paleta[] = [
  { id: 'hueso', nombre: 'Hueso', tonos: ['#7d7263', '#c9bda4', '#f6efdf'] },
  { id: 'tuya', nombre: 'Los tonos de tu bolita', tonos: [] },
  { id: 'feria', nombre: 'Feria', tonos: ['#ff5d5d', '#ffc83d', '#35c9a5', '#5f8dff', '#f8f1e3'], mezcla: true },
  { id: 'mar', nombre: 'Mar', tonos: ['#0b4f63', '#2aa3a8', '#d8f4ea'] },
  { id: 'brasa', nombre: 'Brasa', tonos: ['#5a1020', '#ee4b24', '#ffd98a'] },
  { id: 'tinta', nombre: 'Tinta', tonos: ['#0c1330', '#1f2d63', '#4a5fb0'] },
];
export function tonosDe(id: string, tuya: string): { tonos: RGB[]; mezcla: boolean } {
  const p = PALETAS.find((x) => x.id === id) ?? PALETAS[0];
  if (p.id === 'tuya') return { tonos: [tinte(tuya, 0.42, 0.14), tinte(tuya, 0.7, 0.2), tinte(tuya, 0.93, 0.06)], mezcla: false };
  return { tonos: p.tonos.map(deHex), mezcla: !!p.mezcla };
}
export function enRampa(tonos: RGB[], k: number): RGB {
  const x = Math.min(0.9999, Math.max(0, k)) * (tonos.length - 1), i = Math.floor(x);
  return mezclaRGB(tonos[i], tonos[i + 1] ?? tonos[i], x - i);
}
