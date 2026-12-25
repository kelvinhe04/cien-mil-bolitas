// El color de tu bolita. A cada visita le toca uno; se puede cambiar y se queda guardado.
export const COLORES = [
  { hex: '#ff6a1f', nombre: 'Naranja' },
  { hex: '#ffc61a', nombre: 'Amarillo' },
  { hex: '#27c46b', nombre: 'Verde' },
  { hex: '#2aa8ff', nombre: 'Celeste' },
  { hex: '#8d5bff', nombre: 'Violeta' },
  { hex: '#ff4a97', nombre: 'Rosado' },
  { hex: '#ef2b2d', nombre: 'Rojo' },
];
type Escucha = (hex: string, origen: 'inicio' | 'mano') => void;
const escuchas: Escucha[] = [], grupos: (() => void)[] = [];
const guardado = (() => { try { return localStorage.getItem('tuya'); } catch { return null; } })();
let actual = /^#[0-9a-f]{6}$/.test(guardado ?? '') ? guardado! : COLORES[(Math.random() * COLORES.length) | 0].hex;

export function eligeColor(f: Escucha) { escuchas.push(f); f(actual, 'inicio'); }
export const tuya = () => actual;
export function pon(hex: string, origen: 'inicio' | 'mano' = 'mano') {
  actual = hex.toLowerCase();
  if (origen === 'mano') try { localStorage.setItem('tuya', actual); } catch { /* sin almacenamiento */ }
  escuchas.forEach((f) => f(actual, origen));
  grupos.forEach((f) => f());
}

export function pintaColores(caja: HTMLElement, nombre: string) {
  caja.innerHTML = COLORES.map((c) => `<label class="canica" style="--c:${c.hex}" title="${c.nombre}"><input type="radio" name="${nombre}" value="${c.hex}"><span class="solo-lector">${c.nombre}</span></label>`).join('')
    + `<label class="canica otra" title="Otro color"><input type="color" value="${actual}"><span class="solo-lector">Otro color</span></label>`;
  const otra = caja.querySelector<HTMLInputElement>('input[type=color]')!;
  const marca = () => {
    let propio = true;
    caja.querySelectorAll<HTMLInputElement>('input[type=radio]').forEach((r) => { r.checked = r.value === actual; if (r.checked) propio = false; });
    otra.value = actual;
    otra.parentElement!.classList.toggle('puesta', propio);
    otra.parentElement!.style.setProperty('--c', actual);
  };
  caja.addEventListener('input', (e) => pon((e.target as HTMLInputElement).value));
  grupos.push(marca);
  marca();
}
