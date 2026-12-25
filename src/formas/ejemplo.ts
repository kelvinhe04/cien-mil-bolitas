// La foto de ejemplo, con su profundidad ya calculada: La joven de la perla.
let fondo: Promise<{ d: Float32Array; w: number; h: number }> | null = null;
const carga = async (u: string) => { const i = new Image(); i.src = import.meta.env.BASE_URL + u; await i.decode(); return i; };

export async function perla() {
  fondo ??= carga('img/perla-fondo.png').then((i) => {
    const c = document.createElement('canvas');
    c.width = i.width; c.height = i.height;
    const g = c.getContext('2d')!;
    g.drawImage(i, 0, 0);
    const px = g.getImageData(0, 0, c.width, c.height).data, d = new Float32Array(c.width * c.height);
    for (let k = 0; k < d.length; k++) d[k] = px[k * 4] / 255;
    return { d, w: c.width, h: c.height };
  });
  fondo.catch(() => { fondo = null; });
  const [img, profundidad] = await Promise.all([carga('img/perla.jpg'), fondo]);
  return { img, profundidad };
}
