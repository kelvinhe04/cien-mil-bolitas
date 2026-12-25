// Modelos 3D: se riega la superficie con bolitas.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { type Forma, Puntos, N, compone, empaqueta, reparte, separa } from './base';
import { type RGB, enRampa } from '../color';

/** `giro`: desde dónde se ve mejor al llegar. */
export const GALERIA = [
  { id: 'mamut', nombre: 'Mamut', giro: -1.0 },
  { id: 'astronauta', nombre: 'Astronauta', giro: -0.3 },
  { id: 'gato', nombre: 'Gato', giro: -0.4 },
  { id: 'ballena', nombre: 'Ballena', giro: -1.1 },
  { id: 'caballo', nombre: 'Caballo', giro: -0.9 },
  { id: 'busto', nombre: 'Busto', giro: -0.35 },
];

/** Triángulos listos para regar: centrados y con el lado mayor de tamaño 1. */
export interface Malla {
  pos: Float32Array; // 9 por triángulo
  nor: Float32Array;
  col: Float32Array; // rgb + sombra, 12 por triángulo, 0..1
  conColor: boolean;
  tam: THREE.Vector3;
}

const cargador = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const guardadas = new Map<string, Promise<Malla>>();

export function deGaleria(id: string) {
  if (!guardadas.has(id)) {
    guardadas.set(id, cargador.loadAsync(`${import.meta.env.BASE_URL}modelos/${id}.glb`).then((g) => prepara(g.scene, true)));
    guardadas.get(id)!.catch(() => guardadas.delete(id));
  }
  return guardadas.get(id)!;
}

export async function deArchivo(archivo: File): Promise<Malla> {
  const ext = archivo.name.split('.').pop()!.toLowerCase();
  const url = URL.createObjectURL(archivo);
  try {
    if (ext === 'glb' || ext === 'gltf') {
      const { DRACOLoader } = await import('three/examples/jsm/loaders/DRACOLoader.js');
      const draco = new DRACOLoader();
      cargador.setDRACOLoader(draco);
      const g = await cargador.loadAsync(url);
      draco.dispose();
      return prepara(g.scene, false);
    }
    if (ext === 'obj') {
      const { OBJLoader } = await import('three/examples/jsm/loaders/OBJLoader.js');
      return prepara(new OBJLoader().parse(await archivo.text()), false);
    }
    if (ext === 'stl') {
      const { STLLoader } = await import('three/examples/jsm/loaders/STLLoader.js');
      const m = new THREE.Mesh(new STLLoader().parse(await archivo.arrayBuffer()));
      m.rotation.x = -Math.PI / 2; // en impresión 3D, arriba es Z
      return prepara(m, false);
    }
    if (ext === 'ply') {
      const { PLYLoader } = await import('three/examples/jsm/loaders/PLYLoader.js');
      return prepara(new THREE.Mesh(new PLYLoader().parse(await archivo.arrayBuffer())), false);
    }
  } finally { URL.revokeObjectURL(url); }
  throw new Error('formato');
}

function pixeles(t: THREE.Texture | null | undefined) {
  const img = t?.image as CanvasImageSource & { width: number; height: number } | undefined;
  if (!img?.width) return null;
  const c = document.createElement('canvas');
  c.width = Math.min(1024, img.width); c.height = Math.min(1024, img.height);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, c.width, c.height);
  return { d: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height, volteada: t!.flipY };
}

function prepara(raiz: THREE.Object3D, conSombra: boolean): Malla {
  raiz.updateMatrixWorld(true);
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  let conColor = false;
  const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(), blanco = new THREE.Color(1, 1, 1), c = new THREE.Color();
  raiz.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.visible) return;
    const g = m.geometry;
    if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position, Q = g.attributes.normal, UV = g.attributes.uv, K = g.attributes.color, I = g.index;
    const mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[];
    const grupos = g.groups.length && mats.length > 1 ? g.groups : [{ start: 0, count: I ? I.count : P.count, materialIndex: 0 }];
    nm.getNormalMatrix(m.matrixWorld);
    for (const gr of grupos) {
      const mat = mats[gr.materialIndex ?? 0] ?? mats[0];
      const tex = UV ? pixeles(mat?.map) : null, base = mat?.color ?? blanco;
      if (tex || K || (mat?.color && !(base.r === base.g && base.g === base.b))) conColor = true;
      const fin = Math.min(gr.start + gr.count, I ? I.count : P.count);
      for (let i = gr.start; i < fin; i++) {
        const k = I ? I.getX(i) : i;
        v.fromBufferAttribute(P, k).applyMatrix4(m.matrixWorld);
        n.fromBufferAttribute(Q, k).applyMatrix3(nm).normalize();
        pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z);
        c.copy(base);
        let sombra = 1;
        if (K && !conSombra) c.multiply(new THREE.Color(K.getX(k), K.getY(k), K.getZ(k)));
        c.convertLinearToSRGB();
        if (K && conSombra) { c.setRGB(K.getX(k), K.getY(k), K.getZ(k)); sombra = K.getW(k); }
        if (tex) {
          const uu = UV.getX(k), vv = tex.volteada ? 1 - UV.getY(k) : UV.getY(k);
          const j = (Math.floor((vv - Math.floor(vv)) * (tex.h - 1)) * tex.w + Math.floor((uu - Math.floor(uu)) * (tex.w - 1))) * 4;
          c.r *= tex.d[j] / 255; c.g *= tex.d[j + 1] / 255; c.b *= tex.d[j + 2] / 255;
        }
        col.push(c.r, c.g, c.b, sombra);
      }
    }
  });
  if (pos.length < 9) throw new Error('vacio');
  const caja = new THREE.Box3().setFromArray(pos), centro = caja.getCenter(new THREE.Vector3()), tam = caja.getSize(new THREE.Vector3());
  const e = 1 / Math.max(tam.x, tam.y, tam.z, 1e-9);
  const P = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) { P[i] = (pos[i] - centro.x) * e; P[i + 1] = (pos[i + 1] - centro.y) * e; P[i + 2] = (pos[i + 2] - centro.z) * e; }
  const malla: Malla = { pos: P, nor: new Float32Array(nor), col: new Float32Array(col), conColor, tam: tam.multiplyScalar(e) };
  if (!conSombra) sombrea(malla);
  return malla;
}

/** Sombra ambiental rápida para modelos subidos: qué tan lleno está el espacio delante de cada vértice. */
function sombrea(m: Malla) {
  const L = 40, g = new Float32Array(L ** 3), idx = (x: number, y: number, z: number) => {
    const f = (k: number) => Math.min(L - 1, Math.max(0, Math.floor((k + 0.5) * L)));
    return (f(z) * L + f(y)) * L + f(x);
  };
  const T = m.pos.length / 9, areas = new Float32Array(T);
  for (let t = 0; t < T; t++) areas[t] = area(m.pos, t * 9);
  reparte(areas, 120000, (t) => {
    const [a, b, c] = bari();
    const q = t * 9, p = m.pos;
    g[idx(a * p[q] + b * p[q + 3] + c * p[q + 6], a * p[q + 1] + b * p[q + 4] + c * p[q + 7], a * p[q + 2] + b * p[q + 5] + c * p[q + 8])] = 1;
  });
  for (let i = 0; i < m.pos.length / 3; i++) {
    let lleno = 0;
    for (const d of [2.2, 3.6, 5.5, 8]) {
      const k = d / L;
      const x = m.pos[i * 3] + m.nor[i * 3] * k, y = m.pos[i * 3 + 1] + m.nor[i * 3 + 1] * k, z = m.pos[i * 3 + 2] + m.nor[i * 3 + 2] * k;
      if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 0.5) lleno += g[idx(x, y, z)];
    }
    m.col[i * 4 + 3] = 1 - 0.17 * lleno;
  }
}

function area(p: Float32Array, q: number) {
  const ax = p[q + 3] - p[q], ay = p[q + 4] - p[q + 1], az = p[q + 5] - p[q + 2], bx = p[q + 6] - p[q], by = p[q + 7] - p[q + 1], bz = p[q + 8] - p[q + 2];
  return Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) / 2;
}
function bari(): [number, number, number] {
  const u = Math.sqrt(Math.random()), v = Math.random();
  return [1 - u, u * (1 - v), u * v];
}

interface OpModelo {
  tonos: RGB[] | 'propios';
  mezcla?: boolean;
  tam: number;
  usadas?: number;
  tipo?: number;
  ancla?: Forma['ancla'];
  aire?: RGB[];
  limpio?: boolean;
  /** Punto que late (tipo LATIDO) y cualquier retoque de color por sitio. */
  pinta?: (x: number, y: number, z: number, propio: RGB, k: number) => RGB | null;
  corta?: (x: number, y: number, z: number) => boolean;
}

export function riega(m: Malla, o: OpModelo): Forma {
  const T = m.pos.length / 9, areas = new Float32Array(T), pt = new Puntos();
  for (let t = 0; t < T; t++) areas[t] = area(m.pos, t * 9);
  const { pos: P, nor: Q, col: K } = m;
  reparte(areas, Math.round(N * (o.usadas ?? 0.9935)), (t) => {
    const [a, b, c] = bari(), q = t * 9, k = t * 12;
    const x = a * P[q] + b * P[q + 3] + c * P[q + 6], y = a * P[q + 1] + b * P[q + 4] + c * P[q + 7], z = a * P[q + 2] + b * P[q + 5] + c * P[q + 8];
    if (o.corta?.(x, y, z)) return;
    let nx = a * Q[q] + b * Q[q + 3] + c * Q[q + 6], ny = a * Q[q + 1] + b * Q[q + 4] + c * Q[q + 7], nz = a * Q[q + 2] + b * Q[q + 5] + c * Q[q + 8];
    const s = Math.hypot(nx, ny, nz) || 1;
    nx /= s; ny /= s; nz /= s;
    const luz = a * K[k + 3] + b * K[k + 7] + c * K[k + 11];
    const propio: RGB = [0, 1, 2].map((j) => 255 * (a * K[k + j] + b * K[k + 4 + j] + c * K[k + 8 + j])) as RGB;
    let rgb: RGB;
    const az = Math.random();
    if (o.tonos === 'propios') rgb = propio.map((v) => v * (0.92 + 0.16 * az)) as RGB;
    else if (o.mezcla) rgb = o.tonos[(az * o.tonos.length) | 0];
    else rgb = enRampa(o.tonos, luz * (0.8 + 0.25 * az));
    rgb = o.pinta?.(x, y, z, propio, luz) ?? rgb;
    const f = 0.35 + 0.65 * luz, e = 0;
    pt.pon(x + nx * e, y + ny * e, z + nz * e, empaqueta(nx, ny, nz), rgb[0] * f, rgb[1] * f, rgb[2] * f, 0.86 + Math.random() * 0.28);
  });
  separa(pt, o.tam, o.tam * 1.6);
  return compone(pt, { tam: o.tam, tipo: o.tipo, luz: 1, limpio: o.limpio, ancho: Math.hypot(m.tam.x, m.tam.z) * 0.94, alto: m.tam.y, ancla: o.ancla, aire: o.aire ?? (o.tonos === 'propios' ? undefined : o.tonos.slice(-1)) });
}
