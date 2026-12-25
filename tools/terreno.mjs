// Baja el relieve real de cuatro sitios (teselas públicas de Tilezen en AWS) y lo deja en modelos/terreno/.
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
const SITIOS = { fuji: [35.3606, 138.7274, 12, 3], everest: [27.9750, 86.9150, 12, 3], canon: [36.0850, -112.1050, 12, 3], cervino: [45.9763, 7.6586, 13, 3] };
mkdirSync('modelos/terreno', { recursive: true });
await Promise.all(Object.entries(SITIOS).map(async ([id, [lat, lon, z, n]]) => {
  const m = 2 ** z, X = ((lon + 180) / 360) * m, f = (lat * Math.PI) / 180, Y = ((1 - Math.log(Math.tan(f) + 1 / Math.cos(f)) / Math.PI) / 2) * m, L = 256, W = L * (n + 1), alt = new Float32Array(W * W), x0 = Math.floor(X - n / 2), y0 = Math.floor(Y - n / 2);
  await Promise.all(Array.from({ length: (n + 1) ** 2 }, async (_, k) => {
    const i = k % (n + 1), j = Math.floor(k / (n + 1)), r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x0 + i}/${y0 + j}.png`);
    if (!r.ok) throw new Error(`${id} ${r.status}`);
    const d = await sharp(Buffer.from(await r.arrayBuffer())).removeAlpha().raw().toBuffer();
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const q = (y * L + x) * 3; alt[(j * L + y) * W + i * L + x] = d[q] * 256 + d[q + 1] + d[q + 2] / 256 - 32768; }
  }));
  // Recorta un cuadrado de n teselas centrado en el sitio. Lado en metros, para no exagerar las alturas.
  const S = n * L, cx = Math.round((X - x0) * L - S / 2), cy = Math.round((Y - y0) * L - S / 2), sale = new Float32Array(S * S + 2);
  sale[0] = S; sale[1] = ((40075016 * Math.cos(f)) / m) * n;
  let a = 1e9, b = -1e9;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const h = alt[(cy + y) * W + cx + x]; sale[2 + y * S + x] = h; a = Math.min(a, h); b = Math.max(b, h); }
  writeFileSync(`modelos/terreno/${id}.bin`, Buffer.from(sale.buffer));
  console.log(id, S, `${(sale[1] / 1000).toFixed(1)} km`, a.toFixed(0), b.toFixed(0));
}));
