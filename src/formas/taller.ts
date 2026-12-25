// Encargos al hilo aparte (taller.worker.ts).
import type { Forma, Piezas } from './base';
import type { Cruda } from './cruda';
import { aForma } from './forma';
import { puntadas } from './imagen';
import { dibuja } from './letras';
import type { EnAgua } from './lugares';
import type { OpPalabra } from './mascara';
import type { Encargo, Formula } from './taller.worker';
import type { OpFoto } from './tejido';

let hilo: Worker | null = null, turno = 0;
const espera = new Map<number, { ok(r: unknown): void; mal(e: Error): void }>();
function pide<T>(e: Encargo): Promise<T> {
  if (!hilo) {
    hilo = new Worker(new URL('./taller.worker.ts', import.meta.url), { type: 'module' });
    hilo.onmessage = ({ data }: MessageEvent<{ n: number; r?: unknown; falla?: string }>) => {
      const p = espera.get(data.n);
      espera.delete(data.n);
      if (data.r) p?.ok(data.r); else p?.mal(new Error(data.falla));
    };
    hilo.onerror = (x) => { for (const p of espera.values()) p.mal(new Error(x.message)); espera.clear(); };
  }
  return new Promise<T>((ok, mal) => {
    espera.set(++turno, { ok: ok as (r: unknown) => void, mal });
    hilo!.postMessage({ n: turno, e });
  });
}

const figura = async (e: Encargo): Promise<Forma> => aForma(await pide<Piezas>(e));
export const abre = (id: string) => pide<Cruda>({ que: 'figura', url: new URL(`${import.meta.env.BASE_URL}figuras/${id}.bin`, document.baseURI).href });
export const deTexto = (texto: string, o: OpPalabra) => figura({ que: 'palabra', dibujo: dibuja(texto), o });
export const deImagen = (img: Parameters<typeof puntadas>[0], o: OpFoto) => figura({ que: 'foto', puntadas: puntadas(img, o), o });
export const deFormula = (cual: Formula) => figura({ que: 'formula', cual });
export const mar = (aspecto: number, dist: number, semi: number, barco: Cruda, donde: EnAgua) => figura({ que: 'mar', aspecto, dist, semi, barco, donde });
