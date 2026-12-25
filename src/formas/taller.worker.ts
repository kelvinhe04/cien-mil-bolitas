// Lo que tarda se hace en este hilo, para que nada se trabe al bajar: descomprimir figuras y armar palabras, fotos y fórmulas.
import { anillo, atractor, esfera, helice, nudo } from './abstractas';
import type { Piezas } from './base';
import { type Cruda, desarma } from './cruda';
import { type EnAgua, galaxia, mar } from './lugares';
import { type Dibujo, type OpPalabra, infla } from './mascara';
import { type OpFoto, type Puntadas, teje } from './tejido';

const FORMULAS = { nudo, atractor, anillo, esfera, helice, galaxia };
export type Formula = keyof typeof FORMULAS;
export type Encargo =
  | { que: 'figura'; url: string }
  | { que: 'palabra'; dibujo: Dibujo; o: OpPalabra }
  | { que: 'foto'; puntadas: Puntadas; o: OpFoto }
  | { que: 'formula'; cual: Formula }
  | { que: 'mar'; aspecto: number; dist: number; semi: number; barco: Cruda; donde: EnAgua };

async function hace(e: Encargo): Promise<Cruda | Piezas> {
  if (e.que === 'palabra') return infla(e.dibujo, e.o);
  if (e.que === 'foto') return teje(e.puntadas, e.o);
  if (e.que === 'formula') return FORMULAS[e.cual]();
  if (e.que === 'mar') return mar(e.aspecto, e.dist, e.semi, e.barco, e.donde);
  const r = await fetch(e.url);
  if (!r.ok || !r.body) throw new Error(String(r.status));
  return desarma(await new Response(r.body.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
}
addEventListener('message', async ({ data }: MessageEvent<{ n: number; e: Encargo }>) => {
  try {
    const r = await hace(data.e);
    postMessage({ n: data.n, r }, { transfer: Object.values(r).flatMap((a) => (ArrayBuffer.isView(a) ? [a.buffer as ArrayBuffer] : [])) });
  } catch (x) { postMessage({ n: data.n, falla: String(x) }); }
});
