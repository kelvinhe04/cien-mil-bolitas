// El archivo de una figura: cien mil bolitas ya repartidas y ordenadas (lo escribe tools/figuras/hornea.js).
export const POLVO = 640, Q = 4094, C = 400, F = 250, T = C * F;

export interface Cabecera { tam: number; dim: [number, number, number]; ancho: number; huesos: number; cuadros: number; dura: number }
export interface Cruda {
  cab: Cabecera;
  pos: Float32Array<ArrayBuffer>; // xyz + normal empaquetada, ya en el orden de la rejilla; 0: sitio libre
  propio: Uint8Array<ArrayBuffer>; // rgb + tamaño
  sombra: Uint8Array<ArrayBuffer>; // 0..7
  por: Uint8Array<ArrayBuffer> | null;
  datos: Uint16Array<ArrayBuffer> | null;
}

export function desarma(b: ArrayBuffer): Cruda {
  const n = new DataView(b).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as Cabecera;
  const pal = new Uint8Array(b, 4 + n, 768), s = new Uint8Array(b, 772 + n), planos = 9 + (cab.huesos ? 3 : 0);
  const pos = new Float32Array(T * 4), propio = new Uint8Array(T * 4), sombra = new Uint8Array(T), por = cab.huesos ? new Uint8Array(T * 4) : null;
  const libre = new Uint8Array(T);
  for (let k = 0; k < POLVO; k++) libre[Math.floor((k + 0.5) * (T / POLVO))] = 1;
  const zz = (p: number, j: number) => { const v = s[p * T + j] | (s[(p + 1) * T + j] << 8); return (v >>> 1) ^ -(v & 1); };
  let x = 0, y = 0, z = 0;
  // El archivo va por columnas; la textura, por filas.
  for (let c = 0; c < C; c++) {
    y = 0;
    for (let f = 0; f < F; f++) {
      const j = c * F + f, i = (f * C + c) * 4;
      if (libre[j]) continue;
      x += zz(0, j); y += zz(2, j); z += zz(4, j);
      const a = s[6 * T + j], d = s[7 * T + j], t = s[8 * T + j] * 3;
      pos[i] = x / Q - 0.5; pos[i + 1] = y / Q - 0.5; pos[i + 2] = z / Q - 0.5;
      pos[i + 3] = Math.round(((a & 31) / 30) * 1023) * 1024 + Math.round(((d & 31) / 30) * 1023) + 1;
      propio[i] = pal[t]; propio[i + 1] = pal[t + 1]; propio[i + 2] = pal[t + 2]; propio[i + 3] = Math.min(255, ((d >> 5) / 4 + 0.25) * 128 * (0.93 + Math.random() * 0.14));
      sombra[i >> 2] = a >> 5;
      if (por) { por[i] = s[9 * T + j]; por[i + 1] = s[10 * T + j]; por[i + 2] = s[11 * T + j]; }
    }
  }
  return { cab, pos, propio, sombra, por, datos: por ? new Uint16Array(b.slice(772 + n + planos * T)) : null };
}
