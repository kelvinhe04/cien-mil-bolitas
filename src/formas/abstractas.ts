// Formas que no son de nada: salen de una fórmula y no se están quietas. La fórmula se escribe dos veces,
// aquí para ordenar las bolitas al nacer y en la GPU para moverlas.
import { ANILLO, CAMINO, ESFERA, N, NUDO, type Piezas, Puntos, arma, empaqueta, gauss } from './base';
import { type RGB, deHex, enRampa, mezclaRGB } from '../color';

export const FORMULAS = /* glsl */ `
vec3 nudo(float a) { float q = 2. + cos(3. * a); return vec3(q * cos(2. * a), q * sin(2. * a), -1.25 * sin(3. * a)) * .155; }
vec3 formula(int k, vec2 u, float t) {
  if (k == ${ANILLO}) {
    // Un anillo de humo: se da la vuelta a sí mismo sin parar.
    float a = u.y + t * .55, r = .14 * (1. + .2 * sin(4. * u.x + 2. * u.y + t * .4)), R = .355;
    float b = u.x + t * .07;
    return vec3((R + r * cos(a)) * cos(b), r * sin(a), (R + r * cos(a)) * sin(b));
  }
  if (k == ${ESFERA}) {
    vec3 d = vec3(sin(u.y) * cos(u.x), cos(u.y), sin(u.y) * sin(u.x));
    float r = sin(d.x * 4.1 + t * .9) * sin(d.y * 4.7 - t * .7) + sin(d.z * 5.3 + t * .8) * sin(d.x * 3.3 - d.y * 3. + t * .5);
    return d * (.36 + .062 * r + .012 * sin(26. * (d.x * sin(t * .13) + d.y * cos(t * .13)) + t * 2.));
  }
  // Un tubo que se persigue por un nudo de trébol.
  float a = u.x + t * .16, e = .01;
  vec3 c = nudo(a), T = normalize(nudo(a + e) - nudo(a - e)), B = normalize(cross(T, c)), M = cross(B, T);
  float r = .078 * (1. + .22 * sin(9. * u.x + 2. * u.y - t * 1.4)), v = u.y + t * .35;
  return c + (cos(v) * M + sin(v) * B) * r;
}
vec3 normalFormula(int k, vec2 u, float t) {
  vec3 p = formula(k, u, t), a = formula(k, u + vec2(.012, 0.), t) - p, b = formula(k, u + vec2(0., .012), t) - p;
  vec3 n = normalize(cross(a, b) + 1e-9);
  return k == ${ESFERA} || k == ${ANILLO} ? n : -n;
}`;

type V3 = [number, number, number];
const nudoEn = (a: number): V3 => { const q = (2 + Math.cos(3 * a)) * 0.155; return [q * Math.cos(2 * a), q * Math.sin(2 * a), -0.19375 * Math.sin(3 * a)]; };
const uno = (a: V3): V3 => { const s = Math.hypot(...a) || 1; return [a[0] / s, a[1] / s, a[2] / s]; };
const cruz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Reparte ángulos sin dejar huecos ni montones. */
const parejo = (i: number): [number, number] => [((i * 0.7548776662) % 1) * 6.2831853, ((i * 0.569840291) % 1) * 6.2831853];
const tono = (...h: string[]) => h.map(deHex);

export function anillo(): Piezas {
  const pt = new Puntos(), par = new Float32Array(N * 3), dentro = tono('#ff4d6d', '#ff9b54', '#ffe66d'), fuera = tono('#3a0ca3', '#7b2ff7', '#f72585');
  for (let i = 0; i < N * 0.993; i++) {
    const [u, v] = parejo(i), r = 0.14 * (1 + 0.2 * Math.sin(4 * u + 2 * v)), R = 0.355 + r * Math.cos(v);
    // Vetas en espiral, para que se vea girar.
    const k = 0.5 + 0.5 * Math.sin(v * 2 + u * 6), c = k > 0.5 ? enRampa(dentro, (k - 0.5) * 2 + (Math.random() - 0.5) * 0.3) : enRampa(fuera, k * 2 + (Math.random() - 0.5) * 0.3);
    par.set([u, v, 0], i * 3);
    pt.pon(R * Math.cos(u), r * Math.sin(v), R * Math.sin(u), 2, c[0], c[1], c[2], 0.8 + Math.random() * 0.4);
  }
  return arma(pt, { tam: 0.0038, tipo: ANILLO, param: par, ancho: 1, alto: 0.9, aire: [[255, 155, 84], [123, 47, 247]] });
}

export function esfera(): Piezas {
  const pt = new Puntos(), par = new Float32Array(N * 3), t = tono('#04364a', '#0fa3b1', '#b5f2ea', '#fff3b0', '#ff7d00');
  for (let i = 0; i < N * 0.993; i++) {
    // Espiral de Fibonacci: reparto parejo por toda la esfera.
    const y = 1 - (2 * (i + 0.5)) / (N * 0.993), u = (i * 2.399963) % 6.2831853, v = Math.acos(y), s = Math.sin(v), x = s * Math.cos(u), z = s * Math.sin(u);
    const k = 0.5 + 0.28 * Math.sin(x * 4.1) * Math.sin(y * 4.7) + 0.28 * Math.sin(z * 5.3) * Math.sin(x * 3.3 - y * 3), c = enRampa(t, k + (Math.random() - 0.5) * 0.16);
    par.set([u, v, 0], i * 3);
    pt.pon(x * 0.36, y * 0.36, z * 0.36, 2, c[0], c[1], c[2], 0.85 + Math.random() * 0.3);
  }
  return arma(pt, { tam: 0.0031, tipo: ESFERA, param: par, ancho: 0.9, alto: 0.9, aire: [[181, 242, 234], [255, 125, 0]] });
}

export function nudo(): Piezas {
  const pt = new Puntos(), par = new Float32Array(N * 3), t = tono('#0b3d2e', '#12b886', '#e9fac8', '#ffd43b', '#f76707', '#c2255c');
  for (let i = 0; i < N * 0.993; i++) {
    const [u, v] = parejo(i), c = nudoEn(u), p = nudoEn(u + 0.01), q0 = nudoEn(u - 0.01), T = uno([p[0] - q0[0], p[1] - q0[1], p[2] - q0[2]]), B = uno(cruz(T, c)), M = cruz(B, T), cv = Math.cos(v) * 0.078, sv = Math.sin(v) * 0.078;
    const k = ((v * 2 + u * 3) / 6.2831853) % 1, q = enRampa(t, Math.abs(k * 2 - 1) + (Math.random() - 0.5) * 0.12);
    par.set([u, v, 0], i * 3);
    pt.pon(c[0] + M[0] * cv + B[0] * sv, c[1] + M[1] * cv + B[1] * sv, c[2] + M[2] * cv + B[2] * sv, 2, q[0], q[1], q[2], 0.85 + Math.random() * 0.3);
  }
  return arma(pt, { tam: 0.0032, tipo: NUDO, param: par, ancho: 1.06, alto: 1.06, aire: [[255, 212, 59], [18, 184, 134]] });
}

/** Atractor de Aizawa: cada bolita sigue la misma ecuación y ninguna repite el camino. */
export function atractor(): Piezas {
  const via = new Float32Array(N * 4), t = tono('#2b0a5e', '#7a1fd1', '#ff3d9a', '#ffb35c', '#fff6d6');
  let x = 0.1, y = 0, z = 0;
  const paso = (d: number) => { const dx = (z - 0.7) * x - 3.5 * y, dy = 3.5 * x + (z - 0.7) * y, dz = 0.6 + 0.95 * z - z ** 3 / 3 - (x * x + y * y) * (1 + 0.25 * z) + 0.1 * z * x ** 3; x += dx * d; y += dy * d; z += dz * d; };
  for (let i = 0; i < 4000; i++) paso(0.01);
  for (let i = 0; i < N; i++) { for (let k = 0; k < 4; k++) paso(0.0035); via[i * 4] = x * 0.3; via[i * 4 + 1] = (z - 0.62) * 0.36; via[i * 4 + 2] = y * 0.3; }
  const pt = new Puntos(), par = new Float32Array(N * 3);
  for (let i = 0; i < N * 0.996; i++) {
    const j = (i * 4), px = via[j], py = via[j + 1], pz = via[j + 2], n = [gauss(), gauss(), gauss()], s = Math.hypot(n[0], n[1], n[2]) || 1, q = Math.random();
    const c = enRampa(t, Math.min(0.99, 0.12 + Math.hypot(px, pz) * 1.7 + (Math.random() - 0.5) * 0.25));
    par.set([i, q < 0.86 ? q * 0.7 : 2.6 * q, 0], i * 3);
    pt.pon(px, py, pz, empaqueta(n[0] / s, n[1] / s, n[2] / s), c[0], c[1], c[2], 0.6 + 0.9 * Math.random() ** 3);
  }
  return arma(pt, { tam: 0.0034, tipo: CAMINO, luz: 0.35, param: par, ancho: 0.98, alto: 0.95, via, aire: [[255, 61, 154], [255, 179, 92]] });
}

/** Doble hélice de ADN: dos cadenas y los peldaños, cada letra con su color. */
export function helice(): Piezas {
  const pt = new Puntos(), letras = tono('#ff5d5d', '#35c9a5', '#ffc83d', '#5f8dff'), a: RGB = [244, 238, 223], b: RGB = [150, 176, 255], V = 3.1, R = 0.17;
  const eje = (y: number, f: number): [number, number] => [R * Math.cos(y * V * 6.2831853 + f), R * Math.sin(y * V * 6.2831853 + f)];
  for (let i = 0; i < N * 0.993; i++) {
    const n = [gauss(), gauss(), gauss()], s = Math.hypot(n[0], n[1], n[2]) || 1, e = n.map((v) => v / s), w = empaqueta(e[0], e[1], e[2]);
    if (Math.random() < 0.62) {
      const lado = Math.random() < 0.5 ? 0 : 1, y = Math.random() - 0.5, [x, z] = eje(y, lado ? 2.3 : 0), r = 0.026 * (1 + 0.45 * Math.max(0, Math.cos(y * V * 11 * 6.2831853)));
      const c = mezclaRGB(lado ? b : a, [255, 255, 255], Math.random() * 0.3);
      pt.pon(x + e[0] * r, y + e[1] * r, z + e[2] * r, w, c[0], c[1], c[2], 0.8 + Math.random() * 0.4);
    } else {
      const k = Math.floor(Math.random() * 34), y = (k + 0.5) / 34 - 0.5, [x0, z0] = eje(y, 0), [x1, z1] = eje(y, 2.3), q = Math.random(), par = (k * 7) % 4, c = letras[q < 0.5 ? par : par ^ 1], r = 0.0115;
      pt.pon(x0 + (x1 - x0) * q + e[0] * r, y + e[1] * r, z0 + (z1 - z0) * q + e[2] * r, w, c[0], c[1], c[2], 0.75 + Math.random() * 0.35);
    }
  }
  return arma(pt, { tam: 0.0036, ancho: 0.5, alto: 1.06, aire: letras });
}
