// Calcula qué está cerca y qué está lejos en una foto con Depth Anything V2 (small, Apache 2.0).
// Corre dentro del navegador: la foto no sale de él. Solo se descarga si alguien lo pide.
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
const MODELO = 'onnx-community/depth-anything-v2-small';

interface Mapa { d: Float32Array; w: number; h: number }
type Tubo = (url: string) => Promise<{ depth: { data: Uint8Array; width: number; height: number; channels: number } }>;
let tubo: Promise<Tubo> | null = null;

export function mideProfundidad(img: CanvasImageSource & { width: number; height: number }, avance: (p: number) => void): Promise<Mapa> {
  tubo ??= (async () => {
    const { pipeline } = await import(/* @vite-ignore */ LIB);
    const partes = new Map<string, [number, number]>();
    const progress_callback = (e: { status: string; file?: string; loaded?: number; total?: number }) => {
      if (e.status !== 'progress' || !e.total || !e.file) return;
      partes.set(e.file, [e.loaded ?? 0, e.total]);
      let a = 0, b = 0;
      for (const [x, y] of partes.values()) { a += x; b += y; }
      if (b > 1e6) avance(a / b);
    };
    return pipeline('depth-estimation', MODELO, { dtype: 'q8', device: 'wasm', progress_callback }) as Promise<Tubo>;
  })();
  tubo.catch(() => { tubo = null; });
  return tubo.then(async (t) => {
    avance(1);
    const c = document.createElement('canvas'), e = Math.min(1, 640 / Math.max(img.width, img.height));
    c.width = Math.round(img.width * e); c.height = Math.round(img.height * e);
    const g = c.getContext('2d')!;
    g.fillStyle = '#808080'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    const { depth } = await t(c.toDataURL('image/jpeg', 0.92));
    const n = depth.width * depth.height, d = new Float32Array(n);
    let min = 255, max = 0;
    for (let i = 0; i < n; i++) { const v = depth.data[i * depth.channels]; if (v < min) min = v; if (v > max) max = v; }
    for (let i = 0; i < n; i++) d[i] = (depth.data[i * depth.channels] - min) / (max - min || 1);
    return { d, w: depth.width, h: depth.height };
  });
}
