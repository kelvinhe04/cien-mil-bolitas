// Una creación cabe entera en un enlace: no hay servidor que la guarde.
export interface Trazo { c: string; g: number; p: number[] } // color, grosor, x y x y… (0..1)
export interface Guardado {
  // `c` solo viene en los enlaces de la primera versión.
  m: 'palabra' | 'foto' | 'dibujo' | 'objeto';
  t?: string; o?: string; c?: string; b: string; f: string; s: number; r?: number;
  d?: { c: string; g: number; p: string }[];
  i?: string;
}
const a64 = (b: Uint8Array) => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const de64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export const trazoATexto = (t: Trazo) => ({ c: t.c, g: +t.g.toFixed(3), p: a64(Uint8Array.from(simplifica(t.p), (v) => Math.round(Math.min(1, Math.max(0, v)) * 255))) });
export const textoATrazo = (t: { c: string; g: number; p: string }): Trazo => ({ c: String(t.c), g: +t.g, p: [...de64(t.p)].map((v) => v / 255) });

/** Quita los puntos que caen casi en línea recta (Douglas-Peucker). */
function simplifica(p: number[], tol = 0.004): number[] {
  const n = p.length / 2;
  if (n < 3) return p;
  const queda = new Uint8Array(n);
  queda[0] = queda[n - 1] = 1;
  const pila = [[0, n - 1]];
  while (pila.length) {
    const [a, b] = pila.pop()!;
    const ax = p[a * 2], ay = p[a * 2 + 1], dx = p[b * 2] - ax, dy = p[b * 2 + 1] - ay, L = Math.hypot(dx, dy) || 1e-9;
    let peor = 0, k = -1;
    for (let i = a + 1; i < b; i++) {
      const d = L < 1e-6 ? Math.hypot(p[i * 2] - ax, p[i * 2 + 1] - ay) : Math.abs((p[i * 2] - ax) * dy - (p[i * 2 + 1] - ay) * dx) / L;
      if (d > peor) { peor = d; k = i; }
    }
    if (peor > tol) { queda[k] = 1; pila.push([a, k], [k, b]); }
  }
  const r: number[] = [];
  for (let i = 0; i < n; i++) if (queda[i]) r.push(p[i * 2], p[i * 2 + 1]);
  return r;
}

export function aEnlace(g: Guardado) {
  const { i, ...resto } = g;
  return `${location.origin}${location.pathname}#e=${a64(new TextEncoder().encode(JSON.stringify(resto)))}${i ? `&i=${i}` : ''}`;
}
export function leeEnlace(): Guardado | null {
  const h = new URLSearchParams(location.hash.slice(1)), e = h.get('e');
  if (!e) return null;
  try {
    const g = JSON.parse(new TextDecoder().decode(de64(e))) as Guardado;
    if (!['palabra', 'foto', 'dibujo', 'objeto'].includes(g.m)) return null;
    g.i = h.get('i') ?? undefined;
    return g;
  } catch { return null; }
}

/** La foto viaja dentro del enlace: se achica hasta que quepa. */
export async function fotoATexto(img: CanvasImageSource & { width: number; height: number }) {
  for (const [lado, q] of [[150, 0.5], [128, 0.45], [112, 0.4], [96, 0.35], [72, 0.3]]) {
    const c = document.createElement('canvas'), e = lado / Math.max(img.width, img.height);
    c.width = Math.max(1, Math.round(img.width * e)); c.height = Math.max(1, Math.round(img.height * e));
    const g = c.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/webp', q));
    if (b && b.size < 2900) return a64(new Uint8Array(await b.arrayBuffer()));
  }
  return null;
}
export async function textoAFoto(s: string) {
  return createImageBitmap(new Blob([de64(s)]));
}
