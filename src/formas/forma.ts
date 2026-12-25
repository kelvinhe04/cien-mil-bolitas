// De arreglos de números a texturas que lee la GPU.
import * as THREE from 'three';
import { COLS, FILAS, type Forma, type Opciones, type Piezas, type Puntos, QUIETA, arma } from './base';

function textura(d: Float32Array<ArrayBuffer> | Uint8Array<ArrayBuffer>) {
  const t = new THREE.DataTexture(d, COLS, FILAS, THREE.RGBAFormat, d instanceof Uint8Array ? THREE.UnsignedByteType : THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}
export function aForma(p: Piezas, mueve: Forma['mueve'] = null): Forma {
  if (p.via) mueve = { por: null, datos: textura(p.via), cuadros: 0, dura: 1 };
  return { pos: p.pos, col: p.col, tp: textura(p.pos), tc: textura(p.col), tam: p.tam, tipo: p.tipo ?? QUIETA, luz: p.luz ?? 1, ancho: p.ancho ?? 1, alto: p.alto ?? 1, mueve };
}
export const compone = (pt: Puntos, o: Opciones) => aForma(arma(pt, o));
export function suelta(f: Forma | null | undefined) { f?.tp.dispose(); f?.tc.dispose(); f?.mueve?.por?.dispose(); f?.mueve?.datos.dispose(); }
