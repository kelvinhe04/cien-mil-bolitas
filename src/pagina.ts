// Las secciones del recorrido, el menú de capítulos y los créditos salen de los mismos datos que las figuras.
import type { Escena } from './historia';
import { CAPITULOS, FIGURAS } from './figuras';
import { CREDITOS, type Credito } from './creditos';

export function el<K extends keyof HTMLElementTagNameMap>(que: K, clase = '', ...dentro: (Node | string)[]) {
  const e = document.createElement(que);
  if (clase) e.className = clase;
  e.append(...dentro);
  return e;
}
export function enlace(texto: string, a: string) {
  const e = el('a', '', texto);
  e.href = a; e.target = '_blank'; e.rel = 'noopener';
  return e;
}
/** «CC BY-SA 2.5» lleva a su página de Creative Commons. */
export function licencia(c: Credito): Node | string {
  const cc = /^CC (BY(?:-SA)?) (\d\.\d)$/.exec(c.lic);
  return cc ? enlace(c.lic, `https://creativecommons.org/licenses/${cc[1].toLowerCase()}/${cc[2]}/deed.es`) : c.lic;
}

export function montaPagina(escenas: Escena[]) {
  const estudio = document.querySelector('#estudio')!;
  escenas.forEach((e, i) => {
    if (!i) return;
    const s = el('section', e.palabra ? 'palabra' : '');
    s.id = e.id;
    if (e.palabra) s.append(el('h2', 'solo-lector', CAPITULOS.find((c) => c.id === e.id)?.nombre ?? e.palabra));
    else {
      const t = el('div', e.arriba ? 'texto arriba' : 'texto', el('h3', 'grande', e.titulo ?? ''));
      if (e.de) t.append(el('p', 'de', e.de));
      if (e.dato) t.append(el('p', '', e.dato));
      s.append(t);
    }
    estudio.before(s);
  });

  document.querySelector('#capitulos div')!.append(...CAPITULOS.map((c) => { const a = el('a', '', c.nombre); a.href = `#${c.id}`; return a; }));

  const hechos = new Set<string>(), cuerpo = document.querySelector('#creditos .lista')!;
  for (const c of CAPITULOS) {
    const ul = el('ul');
    for (const f of FIGURAS.filter((x) => x.cap === c.id)) for (const k of f.creditos) {
      if (hechos.has(k)) continue;
      hechos.add(k);
      const d = CREDITOS[k];
      ul.append(el('li', '', enlace(d.titulo, d.url), ` de ${d.autor}, `, licencia(d)));
    }
    if (ul.children.length) cuerpo.append(el('h3', '', c.nombre), ul);
  }
  for (const [titulo, d] of [['Pintura', CREDITOS.perla], ['Icono de la pestaña, recortado de una foto', CREDITOS.icono]] as const)
    cuerpo.append(el('h3', '', titulo), el('ul', '', el('li', '', enlace(d.titulo, d.url), ` de ${d.autor}, `, licencia(d))));
}
