// Fotos: cada bolita es un punto de la imagen, puestas en panal como un tejido de cuentas.
import { type Forma, COLS, N, Puntos, compone, deArreglos, empaqueta } from './base';
import { type RGB, enRampa, luminancia } from '../color';

export interface OpFoto {
  tonos: RGB[] | 'propios';
  mezcla?: boolean;
  grano: number; // 0 fino .. 1 grueso
  relieve: number; // 0..1
  recorte: number; // 0: nada; hasta 1: deja solo lo más cercano
  limpio?: boolean;
  profundidad?: { d: Float32Array; w: number; h: number } | null;
}

type Fuente = CanvasImageSource & { width: number; height: number };
const lienzo = document.createElement('canvas');
const g = lienzo.getContext('2d', { willReadFrequently: true })!;

export function deImagen(img: Fuente, o: OpFoto): Forma {
  const W = img.width, H = img.height, mayor = Math.max(W, H), ew = W / mayor, eh = H / mayor;
  const M = Math.round(N * 0.9945);
  // Paso del panal: con grano fino hay una bolita por punto; con grueso, varias apiladas.
  let celdas = M / (1.15 + o.grano * 13);
  const llena = opacidad(img);
  celdas = Math.min(M, celdas / Math.max(0.15, llena));
  const paso = Math.sqrt((ew * eh) / (celdas * 0.866));
  const cols = Math.max(4, Math.floor(ew / paso)), filas = Math.max(4, Math.floor(eh / (paso * 0.866)));
  lienzo.width = cols; lienzo.height = filas;
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.clearRect(0, 0, cols, filas);
  g.drawImage(reduce(img, cols, filas), 0, 0, cols, filas);
  const px = g.getImageData(0, 0, cols, filas).data;

  const z = new Float32Array(cols * filas), vale = new Uint8Array(cols * filas);
  const P = o.profundidad;
  let n = 0;
  for (let y = 0; y < filas; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x;
    z[i] = P ? P.d[Math.floor((y + 0.5) / filas * P.h) * P.w + Math.floor((x + 0.5) / cols * P.w)] : luminancia([px[i * 4], px[i * 4 + 1], px[i * 4 + 2]]) ** 0.45;
    vale[i] = px[i * 4 + 3] > 110 && z[i] >= o.recorte ? 1 : 0;
    n += vale[i];
  }
  const fondo = o.relieve * (P ? 0.62 : 0.22);
  const capas = n ? Math.max(1, Math.floor(M / n)) : 0;
  const pt = new Puntos();
  let sobran = n ? M - capas * n : 0;
  const alza = (x: number, y: number) => z[Math.min(filas - 1, Math.max(0, y)) * cols + Math.min(cols - 1, Math.max(0, x))] * fondo;
  for (let y = 0; y < filas; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x;
    if (!vale[i]) continue;
    const X = (x + 0.25 + (y & 1) * 0.5) * paso - ew / 2, Y = eh / 2 - (y + 0.5) * paso * 0.866, Z = z[i] * fondo - fondo / 2;
    const dx = (alza(x + 1, y) - alza(x - 1, y)) / (2 * paso), dy = (alza(x, y - 1) - alza(x, y + 1)) / (2 * paso);
    const s = Math.sqrt(1 + dx * dx + dy * dy);
    // Un salto brusco de profundidad es un borde, no una ladera.
    const w = s > 3 ? empaqueta(0, 0, 1) : empaqueta(-dx / s, -dy / s, 1 / s);
    const propio: RGB = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];
    const c = o.tonos === 'propios' ? propio : o.mezcla ? o.tonos[(Math.random() * o.tonos.length) | 0] : enRampa(o.tonos, luminancia(propio) ** 0.45);
    let k = capas;
    if (sobran > 0 && Math.random() < 0.5) { k++; sobran--; }
    for (let j = 0; j < k; j++) pt.pon(X, Y, Z - j * paso * 0.8, w, c[0], c[1], c[2], j ? 0.96 : 1);
  }
  return compone(pt, { tam: paso * 0.53, luz: P ? 0.75 : 0.4, limpio: o.limpio, ancho: ew, alto: eh, aire: o.tonos === 'propios' ? undefined : o.tonos.slice(-1) });
}

/** Reduce a la mitad las veces que haga falta: así la foto no sale dentada. */
function reduce(img: Fuente, w: number, h: number): Fuente {
  let act: Fuente = img;
  while (act.width > w * 2.2 && act.height > h * 2.2) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(act.width / 2); c.height = Math.ceil(act.height / 2);
    c.getContext('2d')!.drawImage(act, 0, 0, c.width, c.height);
    act = c;
  }
  return act;
}
function opacidad(img: Fuente) {
  lienzo.width = lienzo.height = 48;
  g.clearRect(0, 0, 48, 48);
  g.drawImage(img, 0, 0, 48, 48);
  const d = g.getImageData(0, 0, 48, 48).data;
  let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 110) n++;
  return n / 2304;
}

/** Cámara en vivo: una rejilla fija que solo cambia de color y de relieve. */
export class EnVivo {
  forma: Forma;
  private video: HTMLVideoElement;
  private cols = COLS;
  private filas = 250;
  constructor(video: HTMLVideoElement) {
    this.video = video;
    const pos = new Float32Array(N * 4), col = new Uint8Array(N * 4), a = this.filas / this.cols;
    for (let i = 0; i < N; i++) {
      const x = i % this.cols, y = (i / this.cols) | 0;
      pos[i * 4] = (x + 0.25 + (y & 1) * 0.5) / this.cols - 0.5;
      pos[i * 4 + 1] = ((y + 0.5) / this.filas - 0.5) * a;
      pos[i * 4 + 3] = empaqueta(0, 0, 1);
    }
    this.forma = deArreglos(pos, col, { tam: 0.6 / this.cols, luz: 0, ancho: 1, alto: a });
  }
  lee(o: OpFoto) {
    const { video: v, cols, filas, forma: f } = this;
    if (!v.videoWidth) return;
    lienzo.width = cols; lienzo.height = filas;
    const r = cols / filas, vr = v.videoWidth / v.videoHeight;
    const sw = vr > r ? v.videoHeight * r : v.videoWidth, sh = vr > r ? v.videoHeight : v.videoWidth / r;
    g.setTransform(-1, 0, 0, 1, cols, 0); // como un espejo
    g.drawImage(v, (v.videoWidth - sw) / 2, (v.videoHeight - sh) / 2, sw, sh, 0, 0, cols, filas);
    g.setTransform(1, 0, 0, 1, 0, 0);
    const px = g.getImageData(0, 0, cols, filas).data;
    for (let i = 0; i < N; i++) {
      const x = i % cols, y = filas - 1 - ((i / cols) | 0), k = (y * cols + x) * 4;
      const l = (0.3 * px[k] + 0.59 * px[k + 1] + 0.11 * px[k + 2]) / 255;
      f.pos[i * 4 + 2] = (l - 0.5) * 0.3 * o.relieve;
      let R = px[k], G = px[k + 1], B = px[k + 2];
      if (o.tonos !== 'propios') [R, G, B] = o.mezcla ? o.tonos[(i * 7) % o.tonos.length] : enRampa(o.tonos, l);
      f.col[i * 4] = R; f.col[i * 4 + 1] = G; f.col[i * 4 + 2] = B; f.col[i * 4 + 3] = 70 + 90 * l;
    }
    f.tp.needsUpdate = f.tc.needsUpdate = true;
  }
}
