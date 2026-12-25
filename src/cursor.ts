// El cursor: doce bolitas que se acomodan según lo que haya debajo. La primera va siempre en el punto exacto.
export type Gesto = 'flecha' | 'boton' | 'girar' | 'agarrar' | 'lapiz' | 'texto' | 'lados' | 'espera';
interface Punta { color: string; radio: number }
type RGB = [number, number, number];

const N = 12, LADO = 96, R = 2.7;
const VIVOS = ['#ff8a4c', '#3fd0c0', '#ffd257', '#ff5d8f', '#6fa8ff', '#b58cff'].map(rgb);
const CLARA = rgb('#f7f0e0'), OSCURA = rgb('#17120f');

function rgb(h: string): RGB { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
const aro = (r: number, n: number, giro = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + giro; return [Math.cos(a) * r, Math.sin(a) * r]; });
const gira = (p: number[][], a: number) => p.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
const fila = (y: number, n: number) => Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * 5.3, y]);

const FORMAS: Record<Gesto, number[][]> = {
  flecha: gira([[0, 0], ...fila(4.7, 2), ...fila(9.4, 3), ...fila(14.1, 4), ...fila(18.6, 1), ...fila(23.4, 1)], -0.52),
  boton: [[0, 0], ...aro(13.5, 11)],
  girar: [[0, 0], ...[0, 1, 2, 3].flatMap((k) => gira(k % 2 ? [[17, 0], [12.6, -4.2], [12.6, 4.2]] : [[17, 0], [11.6, 0]], (k * Math.PI) / 2)), [0, 0]],
  agarrar: [[0, 0], ...aro(5.4, 6), ...aro(9.6, 5, 0.3)],
  lapiz: [[0, 0], ...aro(1, 11)], // el radio lo pone el grosor del trazo
  texto: [[0, 0], ...[-3, -2, -1, 1, 2, 3].map((k) => [0, k * 4]), [-4.6, -14.6], [4.6, -14.6], [-4.6, 14.6], [4.6, 14.6], [0, 0]],
  lados: [[0, 0], [17, 0], [12.8, -4.2], [12.8, 4.2], [8.6, -8.4], [8.6, 8.4], [-17, 0], [-12.8, -4.2], [-12.8, 4.2], [-8.6, -8.4], [-8.6, 8.4], [0, 0]],
  espera: [[0, 0], ...aro(12, 11)],
};

export class Cursor {
  private hoja = document.createElement('canvas');
  private g = this.hoja.getContext('2d')!;
  private bolas = Array.from({ length: N }, () => ({ x: 0, y: 0, vx: 0, vy: 0, r: R, c: [...CLARA] as RGB }));
  private gesto: Gesto = 'flecha';
  private x = -99; private y = -99; private dentro = false; private apretado = false;
  private oscura = false; private vuelta = 0; private anda = false; private previo = 0;
  private lentos = 0; private fijo: boolean; private dialogo: Element | null = null; private hechos = new Map<string, string>();
  private raiz = document.documentElement;

  constructor(private punta: () => Punta, calmado: MediaQueryList) {
    this.fijo = calmado.matches;
    calmado.addEventListener('change', () => { this.fijo = calmado.matches; this.lentos = 0; this.mira(); });
    this.hoja.id = 'cursor';
    this.hoja.popover = 'manual';
    this.hoja.setAttribute('aria-hidden', 'true');
    document.body.append(this.hoja);

    const mueve = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || matchMedia('(forced-colors: active)').matches) return this.guarda();
      const dx = e.clientX - this.x, dy = e.clientY - this.y;
      this.x = e.clientX; this.y = e.clientY;
      if (!this.dentro) this.saca();
      // Las demás bolitas se quedan un poco atrás y alcanzan a la primera.
      else if (!this.fijo) this.bolas.forEach((b, i) => {
        if (!i) return;
        const k = 0.1 + i * 0.022, m = Math.min(1, 14 / (Math.hypot(dx, dy) * k + 0.01));
        b.x -= dx * k * m; b.y -= dy * k * m;
      });
      this.hoja.style.transform = `translate3d(${this.x - LADO / 2}px, ${this.y - LADO / 2}px, 0)`;
      this.mira(e.target as Element);
    };
    addEventListener('pointermove', mueve, { passive: true, capture: true });
    addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') return this.guarda();
      this.apretado = e.button === 0;
      if (!this.fijo) for (const b of this.bolas) { b.vx -= b.x * 16; b.vy -= b.y * 16; }
      this.mira(e.target as Element);
    }, { capture: true });
    const suelta = () => { this.apretado = false; this.pronto(); };
    addEventListener('pointerup', suelta, { capture: true });
    addEventListener('pointercancel', suelta, { capture: true });
    addEventListener('blur', suelta);
    for (const t of ['scroll', 'click', 'change', 'transitionend', 'keyup']) addEventListener(t, () => this.pronto(), { passive: true, capture: true });
    for (const t of ['dragstart', 'dragenter']) addEventListener(t, () => this.guarda(), { capture: true });
    this.raiz.addEventListener('pointerleave', () => this.guarda());
  }

  private saca() {
    this.dentro = true;
    this.raiz.classList.add('con-cursor');
    this.bolas.forEach((b, i) => { [b.x, b.y] = FORMAS.flecha[i]; b.vx = b.vy = 0; });
  }
  private guarda() {
    if (!this.dentro) return;
    this.dentro = this.apretado = false;
    this.raiz.classList.remove('con-cursor');
    if (this.hoja.matches(':popover-open')) this.hoja.hidePopover();
  }

  private espera = false;
  /** Lo de debajo puede cambiar sin que el ratón se mueva: al bajar por la página o al abrirse un panel. */
  private pronto() {
    if (this.espera || !this.dentro) return;
    this.espera = true;
    requestAnimationFrame(() => { this.espera = false; if (this.dentro) this.mira(document.elementFromPoint(this.x, this.y) ?? undefined); });
  }

  private lee(e: Element): Gesto {
    if (e.closest(':disabled')) return 'espera';
    if (e.matches('input[type=range]')) return 'lados';
    if (e.matches('textarea, input:not([type]), input[type=text], input[type=search]')) return 'texto';
    if (e.closest('a, button, summary, label, select, input')) return 'boton';
    if (e.closest('.panel, .acciones, header, dialog')) return 'flecha';
    const s = e.closest<HTMLElement>('#estudio');
    if (s?.dataset.modo === 'dibujo') return 'lapiz';
    return this.apretado ? 'agarrar' : s ? 'girar' : 'flecha';
  }

  private mira(e?: Element) {
    if (!this.dentro) return;
    // Un deslizador o un giro ya empezado mandan hasta que se suelta el botón.
    if (e && !(this.apretado && (this.gesto === 'agarrar' || this.gesto === 'lados' || this.gesto === 'lapiz'))) this.gesto = this.lee(e);
    const d = document.querySelector('dialog[open]');
    this.oscura = d && e && d.contains(e) && e !== d ? true : this.raiz.classList.contains('dia');
    const abierta = this.hoja.matches(':popover-open');
    if (this.fijo) {
      if (abierta) this.hoja.hidePopover();
      this.raiz.style.setProperty('--cursor', this.imagen());
      return;
    }
    if (abierta && d !== this.dialogo) this.hoja.hidePopover(); // para volver a quedar encima del diálogo
    this.dialogo = d;
    if (!this.hoja.matches(':popover-open')) this.hoja.showPopover();
    this.raiz.style.setProperty('--cursor', 'none');
    if (!this.anda) { this.anda = true; this.previo = performance.now(); requestAnimationFrame(this.paso); }
  }

  private meta(i: number): { x: number; y: number; r: number; c: RGB } {
    const f = FORMAS[this.gesto][i], tinta = this.oscura ? OSCURA : CLARA;
    let [x, y] = f, r = R, c = tinta;
    if (this.gesto === 'boton') { [[x, y]] = gira([f], this.vuelta * 0.9); if (i) c = VIVOS[i % VIVOS.length]; }
    else if (this.gesto === 'espera') { [[x, y]] = gira([f], this.vuelta * 3.4); r = i ? 1 + (i / N) * 2.2 : 0; }
    else if (this.gesto === 'agarrar') { c = i ? VIVOS[i % VIVOS.length] : tinta; }
    else if (this.gesto === 'lapiz') { const p = this.punta(), k = Math.max(7, Math.min(LADO / 2 - 4, p.radio)); x *= k; y *= k; c = rgb(p.color); r = i ? 1.9 : R; }
    return { x, y, r, c };
  }

  private paso = (t: number) => {
    if (!this.dentro || this.fijo) { this.anda = false; return; }
    const real = t - this.previo, dt = Math.min(0.032, Math.max(0.001, real / 1000));
    this.previo = t;
    // Si la página va a tirones, este cursor también iría: mejor uno fijo, que lo mueve el sistema.
    this.lentos = real > 34 ? this.lentos + 1 : Math.max(0, this.lentos - 0.34);
    if (this.lentos > 40 && !document.hidden) { this.fijo = true; this.anda = false; this.mira(); return; }
    this.vuelta += dt;
    let quieto = this.gesto !== 'boton' && this.gesto !== 'espera';
    this.bolas.forEach((b, i) => {
      const m = this.meta(i), k = 620 - i * 16, f = 36;
      b.vx += ((m.x - b.x) * k - b.vx * f) * dt; b.vy += ((m.y - b.y) * k - b.vy * f) * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      const s = 1 - Math.exp(-dt * 18);
      b.r += (m.r - b.r) * s;
      b.c = b.c.map((v, j) => v + (m.c[j] - v) * s) as RGB;
      if (!i) { b.x = m.x; b.y = m.y; }
      if (Math.abs(m.x - b.x) + Math.abs(m.y - b.y) + Math.abs(b.vx) * 0.02 + Math.abs(b.vy) * 0.02 + Math.abs(m.c[0] - b.c[0]) * 0.05 + Math.abs(m.c[2] - b.c[2]) * 0.05 > 0.1) quieto = false;
    });
    this.dibuja(this.hoja, this.g, Math.min(3, devicePixelRatio || 1));
    if (quieto) this.anda = false; else requestAnimationFrame(this.paso);
  };

  private dibuja(hoja: HTMLCanvasElement, g: CanvasRenderingContext2D, d: number) {
    const w = Math.round(LADO * d);
    if (hoja.width !== w) { hoja.width = hoja.height = w; }
    g.setTransform(d, 0, 0, d, w / 2, w / 2);
    g.clearRect(-LADO / 2, -LADO / 2, LADO, LADO);
    g.fillStyle = this.oscura ? '#fffc' : '#0a0a1ec0';
    g.beginPath();
    for (const b of this.bolas) if (b.r > 0.3) { g.moveTo(b.x + b.r + 1, b.y); g.arc(b.x, b.y, b.r + 1, 0, 7); }
    g.fill();
    for (let i = N - 1; i >= 0; i--) {
      const b = this.bolas[i];
      if (b.r <= 0.3) continue;
      const luz = g.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.42, 0, b.x, b.y, b.r * 1.15), a = (k: number, hacia: number) => `rgb(${b.c.map((v) => Math.round(v + (hacia - v) * k)).join()})`;
      luz.addColorStop(0, a(0.75, 255)); luz.addColorStop(0.42, a(0, 0)); luz.addColorStop(1, a(0.42, 0));
      g.fillStyle = luz;
      g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill();
    }
  }

  /** La misma figura, quieta, como imagen de cursor del sistema. */
  private imagen() {
    const p = this.gesto === 'lapiz' ? this.punta() : null, clave = [this.gesto, this.oscura, p?.color, p && Math.round(p.radio)].join();
    let u = this.hechos.get(clave);
    if (!u) {
      const c = document.createElement('canvas');
      this.vuelta = 0;
      this.bolas.forEach((b, i) => Object.assign(b, this.meta(i)));
      this.dibuja(c, c.getContext('2d')!, 2);
      u = `image-set(url("${c.toDataURL()}") 2x) ${LADO / 2} ${LADO / 2}, auto`;
      if (this.hechos.size > 60) this.hechos.clear();
      this.hechos.set(clave, u);
    }
    return u;
  }
}
