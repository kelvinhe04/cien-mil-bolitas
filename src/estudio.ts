// El estudio: palabra, foto, dibujo u objeto, con sus colores, y lo que se puede hacer con el resultado.
import * as THREE from 'three';
import { type Forma, N, Puntos, compone, empaqueta, suelta } from './formas/base';
import { deTexto } from './formas/mascara';
import { EnVivo, type OpFoto, deImagen } from './formas/imagen';
import { GALERIA, type Malla, deArchivo, deGaleria, riega } from './formas/modelo';
import { type Escena, OJO, PECHO, PERLA, type Vista, compon, perla, visera } from './historia';
import { PALETAS, type RGB, aHex, deHex, enRampa, luminancia, oscuro, tinte, tonosDe } from './color';
import { type Guardado, type Trazo, aEnlace, fotoATexto, leeEnlace, textoAFoto, textoATrazo, trazoATexto } from './enlace';
import { COLORES, pon as ponTuya, tuya } from './tuya';

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
type Modo = Guardado['m'];
type Imagen = CanvasImageSource & { width: number; height: number };

const FONDOS = [
  { id: 'tuya', nombre: 'Oscuro, del color de tu bolita' },
  { id: 'color', nombre: 'El color de tu bolita' },
  { id: 'noche', nombre: 'Azul noche' },
  { id: 'negro', nombre: 'Negro' },
  { id: 'papel', nombre: 'Claro' },
];
const LAPICES = ['#f7f0e0', '#ff5d5d', '#ffc83d', '#35c9a5', '#5f8dff', '#c07bff', '#141a33'];
const HOJA = { ancho: 1.3, alto: 0.95 }; // tamaño de la hoja de dibujo, en unidades locales

interface Fuera {
  vista: Vista;
  aviso(t: string, ms?: number): void;
  sacude(f: number): void;
  graba(si: boolean): HTMLCanvasElement;
  imagen(): Promise<Blob | null>;
}

export class Estudio {
  forma: Forma | null = null;
  previa: Forma | null = null;
  mezcla = 1;
  escala = 1;
  suelto = false;
  libre = false; // sin panel: mientras se graba
  girando = false;
  dibujando = false;
  activo = false;
  escena: Escena;

  private modo: Modo = 'palabra';
  private texto = 'hola';
  private paleta = 'hueso';
  private fondo = 'tuya';
  private objeto = 'gato';
  private propio: { nombre: string; malla: Malla } | null = null;
  private foto: Imagen | null = null;
  private prof: OpFoto['profundidad'] = null;
  private esCuadro = false; // la foto de ejemplo: ahí tu bolita es la perla
  private trazos: Trazo[] = [];
  private lapiz = LAPICES[0];
  private vivo: { video: HTMLVideoElement; grid: EnVivo } | null = null;
  private giro = { x: 0, y: 0, vx: 0, vy: 0, vuelta: 0, base: 0 };
  private reloj = 0;
  private f: Fuera;
  private turno = 0;
  private z = { x: 0, y: 0, w: 10, h: 10 };
  private listo = false;

  constructor(f: Fuera) {
    this.f = f;
    this.escena = {
      id: 'estudio', forma: null, fondo: ['#222', '#000'], turb: 1, flujo: [0, 0, 3],
      crea: () => this.forma!,
      pon: (m, _v, _t, fo) => this.ponDe(m, fo),
      tuya: (p, _v, t, m, s, fo) => this.sitioTuya(p, t, m, s, fo),
    };
    this.controles();
  }

  // ——— encuadre ———
  private mide() {
    const v = this.f.vista, u = 10 / v.h;
    if (this.libre) return { x: 0, y: 0, w: v.ancho, h: 10 };
    const p = $('#panel').getBoundingClientRect(), a = $('#acciones').getBoundingClientRect();
    const arriba = 60;
    if (v.vertical || p.width > v.w * 0.7) {
      const h = Math.min(p.top, a.top) - arriba;
      return { x: 0, y: (arriba + h / 2 - v.h / 2) * u, w: v.ancho, h: h * u };
    }
    const izq = p.right, h = a.top - arriba;
    return { x: (izq + (v.w - izq) / 2 - v.w / 2) * u, y: (arriba + h / 2 - v.h / 2) * u, w: (v.w - izq) * u, h: h * u };
  }
  zona(k: number) {
    const m = this.mide(), z = this.z, q = this.listo ? 0.16 : 1;
    z.x += (m.x - z.x) * q; z.y += (m.y - z.y) * q; z.w += (m.w - z.w) * q; z.h += (m.h - z.h) * q;
    const px = this.f.vista.h / 10;
    return { x: z.x * px * k, y: z.y * px * k, zoom: 1 };
  }
  /** Borde de abajo del área libre, en unidades de la escena. */
  get piso() { return 0.45 - this.z.h / 2; }
  /** El puntero aparta las bolitas, salvo sobre un dibujo: lo desharía al terminar cada trazo. */
  get empuja() { return !(this.activo && this.modo === 'dibujo'); }
  private cabe(f: Forma) { return Math.min((this.z.w * 0.77) / f.ancho, (this.z.h * 0.8) / f.alto, 9.4); }
  zoomLibre(aspecto: number) {
    const f = this.forma!, s = this.cabe(f);
    return Math.min((10 * aspecto * 0.86) / (f.ancho * s), 8.4 / (f.alto * s));
  }
  ponDe(m: THREE.Matrix4, f: Forma) {
    const g = this.giro, plano = this.modo === 'dibujo';
    const vaiven = plano ? 0 : this.modo === 'objeto' ? 0.55 : this.modo === 'foto' ? 0.26 : 0.12;
    return compon(m, 0, 0, 0, plano ? 0 : g.x, plano ? 0 : g.base + g.y + g.vuelta + Math.sin(this.reloj * 0.45) * vaiven, 0, this.cabe(f));
  }

  private punta = new THREE.Vector3(9, 0, 0);
  private reposo() {
    const f = this.forma, s = f ? this.cabe(f) : 6;
    this.punta.set(Math.min(this.z.w / 2 - 0.3, (HOJA.ancho * s) / 2 + 0.15), -(HOJA.alto * s) * 0.36, 0.6);
  }
  private sitioTuya(p: THREE.Vector3, t: number, m: THREE.Matrix4, s: number, f: Forma) {
    if (f.ancla) { p.set(f.ancla.x, f.ancla.y, f.ancla.z).applyMatrix4(m); return f.ancla.r * s; }
    if (this.modo === 'dibujo') { p.copy(this.punta); return this.dibujando ? this.grosor() * 0.62 : 0.17; }
    // Si no tiene sitio propio, da vueltas alrededor.
    const a = t * 0.55, R = Math.max(1.6, 0.56 * Math.min(f.ancho, 1) * s);
    p.set(Math.cos(a) * R, Math.sin(a * 0.7) * 0.32 * f.alto * s, Math.sin(a) * R * 0.75 + 0.6);
    return 0.15;
  }

  avanza(dt: number, reloj: number) {
    this.reloj = reloj;
    if (this.mezcla < 1) {
      this.mezcla = Math.min(1, this.mezcla + dt / 1.25);
      if (this.mezcla >= 1 && this.previa) { suelta(this.previa); this.previa = null; }
    }
    const g = this.giro;
    if (!this.girando) { g.y += g.vy * dt; g.x += g.vx * dt; g.vy *= Math.exp(-dt * 2.2); g.vx *= Math.exp(-dt * 4); g.x *= Math.exp(-dt * 0.5); }
    g.x = Math.max(-1.1, Math.min(1.1, g.x));
    if (this.vivo && this.modo === 'foto') this.vivo.grid.lee(this.opFoto());
  }

  // ——— formas ———
  private colores() { return tonosDe(this.paleta === 'foto' ? 'hueso' : this.paleta, tuya()); }
  private val(id: string) { return +$<HTMLInputElement>(id).value; }
  private opFoto(): OpFoto {
    const c = this.colores();
    return { tonos: this.paleta === 'foto' ? 'propios' : c.tonos, mezcla: c.mezcla, grano: this.val('#tamano') ** 1.4, relieve: this.val('#relieve'), recorte: this.prof ? this.val('#recorte') : 0, profundidad: this.prof, limpio: true };
  }

  private cambia(f: Forma, golpe = false) {
    if (this.vivo && f !== this.vivo.grid.forma) this.apagaCamara();
    if (golpe) { suelta(this.previa); suelta(this.forma); this.previa = null; this.mezcla = 1; this.forma = f; return; }
    if (this.previa) suelta(this.previa);
    this.previa = this.forma;
    this.forma = f;
    this.mezcla = this.previa ? 0 : 1;
  }

  async rehace(golpe = false) {
    const mio = ++this.turno, c = this.colores();
    this.escala = this.modo === 'foto' ? 1 : 0.5 + 1.5 * this.val('#tamano') ** 1.2 * 1.2;
    try {
      let f: Forma;
      if (this.modo === 'palabra') {
        const t = this.parte(this.texto.trim() || ' ');
        f = deTexto(t, { tonos: c.tonos, mezcla: c.mezcla, hueco: t.search(/[oO0]/), limpio: true });
      } else if (this.modo === 'foto') {
        if (this.vivo) return;
        if (!this.foto) { const p = await perla(); if (mio !== this.turno) return; this.foto = p.img; this.prof = p.profundidad; this.esCuadro = true; this.pintaFoto(); }
        f = deImagen(this.foto, this.opFoto());
        if (this.esCuadro) f.ancla = { x: PERLA[0], y: PERLA[1], z: (PERLA[2] * this.val('#relieve')) / 0.6, r: 0.0245 };
      } else if (this.modo === 'objeto') {
        const m = this.propio && this.objeto === 'propio' ? this.propio.malla : await deGaleria(this.objeto);
        if (mio !== this.turno) return;
        const ancla = this.objeto === 'mamut' ? { x: OJO[0], y: OJO[1], z: OJO[2], r: 0.019 } : this.objeto === 'astronauta' ? { x: PECHO[0], y: PECHO[1], z: PECHO[2], r: 0.036 } : null;
        f = riega(m, { tonos: this.paleta === 'foto' && m.conColor ? 'propios' : c.tonos, mezcla: c.mezcla, tam: 0.003, limpio: true, ancla, tipo: this.objeto === 'astronauta' ? 2 : 0, pinta: this.objeto === 'astronauta' && this.paleta === 'hueso' ? visera : undefined });
      } else f = this.hoja();
      this.giro.base = this.modo === 'objeto' ? GALERIA.find((o) => o.id === this.objeto)?.giro ?? -0.5 : 0;
      this.cambia(f, golpe);
      if (this.modo === 'dibujo') { this.reposo(); this.trazos.forEach((t) => this.repinta(t)); }
    } catch { this.f.aviso('No se pudo cargar. Revisa tu conexión y vuelve a intentarlo.'); }
  }

  /** Reparte el texto en los renglones con los que sale más grande. */
  private parte(t: string) {
    if (t.includes('\n') || !t.includes(' ')) return t;
    const pal = t.split(/\s+/);
    let mejor = t, nota = 0;
    for (let n = 1; n <= Math.min(5, pal.length); n++) {
      const meta = t.length / n, r: string[] = [''];
      for (const w of pal) {
        const l = r[r.length - 1];
        if (l && l.length + w.length / 2 > meta && r.length < n) r.push(w); else r[r.length - 1] = l ? `${l} ${w}` : w;
      }
      const s = Math.min(this.z.w / (Math.max(...r.map((x) => x.length)) * 0.74), this.z.h / (r.length * 1.12));
      if (s > nota) { nota = s; mejor = r.join('\n'); }
    }
    return mejor;
  }

  // ——— dibujo ———
  private libres: Uint32Array = new Uint32Array(0);
  private usadas = 0;
  private monton: Float32Array = new Float32Array(0);
  private gastadas: number[] = []; // cuántas llevaba usadas al empezar cada trazo
  private hoja(): Forma {
    const pt = new Puntos(), c = this.colores();
    for (let i = 0; i < N; i++) {
      const x = (Math.random() + Math.random() - 1) * 0.6, z = (Math.random() - 0.5) * 0.3;
      const y = -HOJA.alto / 2 - 0.02 + 0.13 * Math.exp(-x * x * 9) * Math.random() ** 0.8 * (1 - (z / 0.2) ** 2 * 0.6);
      const k = c.mezcla ? c.tonos[(Math.random() * c.tonos.length) | 0] : enRampa(c.tonos, Math.random() ** 0.6);
      pt.pon(x, y, z, empaqueta(x * 0.8, 0.8, z + 0.5), k[0], k[1], k[2], 0.8 + Math.random() * 0.4);
    }
    const f = compone(pt, { tam: 0.0043, ancho: HOJA.ancho, alto: HOJA.alto + 0.08 });
    this.monton = new Float32Array(f.pos);
    this.montonC = new Uint8Array(f.col);
    this.libres = Uint32Array.from({ length: N }, (_, i) => i);
    for (let i = N - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0, t = this.libres[i]; this.libres[i] = this.libres[j]; this.libres[j] = t; }
    this.usadas = 0;
    this.gastadas = [];
    return f;
  }
  private montonC: Uint8Array = new Uint8Array(0);
  private grosor() { return this.val('#grosor'); }

  /** Cubre con bolitas el tramo entre dos puntos de la hoja. */
  private tramo(x0: number, y0: number, x1: number, y1: number, g: number, color: string) {
    const f = this.forma!, L = Math.hypot(x1 - x0, y1 - y0), c = deHex(color), R = g / 2;
    const n = Math.ceil((L * g + (L === 0 ? Math.PI * R * R : 0)) * 46000);
    for (let i = 0; i < n && this.usadas < N; i++) {
      const j = this.libres[this.usadas++], k = Math.random(), a = Math.random() * 6.283, r = Math.sqrt(Math.random());
      const dx = Math.cos(a) * r, dy = Math.sin(a) * r, dz = Math.sqrt(1 - r * r), v = 0.86 + Math.random() * 0.2;
      f.pos[j * 4] = x0 + (x1 - x0) * k + dx * R;
      f.pos[j * 4 + 1] = y0 + (y1 - y0) * k + dy * R;
      f.pos[j * 4 + 2] = dz * R * 0.9 * (Math.random() < 0.75 ? 1 : Math.random() * 2 - 1);
      f.pos[j * 4 + 3] = empaqueta(dx, dy, dz);
      f.col[j * 4] = Math.min(255, c[0] * v); f.col[j * 4 + 1] = Math.min(255, c[1] * v); f.col[j * 4 + 2] = Math.min(255, c[2] * v);
    }
    f.tp.needsUpdate = f.tc.needsUpdate = true;
    if (this.usadas >= N && !this.lleno) { this.lleno = true; this.f.aviso('Ya usaste las cien mil. Deshaz un trazo para seguir.'); }
  }
  private lleno = false;
  private aHoja = (x: number, y: number): [number, number] => [(x - 0.5) * HOJA.ancho, (0.5 - y) * HOJA.alto];
  private repinta(t: Trazo) {
    this.gastadas.push(this.usadas);
    for (let i = 0; i < t.p.length; i += 2) {
      const [x0, y0] = this.aHoja(t.p[Math.max(0, i - 2)], t.p[Math.max(1, i - 1)]), [x1, y1] = this.aHoja(t.p[i], t.p[i + 1]);
      this.tramo(x0, y0, x1, y1, t.g, t.c);
    }
  }
  private deshace() {
    if (!this.trazos.pop()) return;
    const hasta = this.gastadas.pop() ?? 0, f = this.forma!;
    for (let i = hasta; i < this.usadas; i++) {
      const j = this.libres[i];
      for (let k = 0; k < 4; k++) { f.pos[j * 4 + k] = this.monton[j * 4 + k]; f.col[j * 4 + k] = this.montonC[j * 4 + k]; }
    }
    this.usadas = hasta;
    this.lleno = false;
    f.tp.needsUpdate = f.tc.needsUpdate = true;
  }

  // ——— entradas ———
  async recibe(archivo: File) {
    const nombre = archivo.name.toLowerCase();
    if (/\.(glb|gltf|obj|stl|ply)$/.test(nombre)) {
      if (archivo.size > 80e6) return this.f.aviso('Ese modelo pesa más de 80 MB. Prueba con uno más ligero.');
      this.f.aviso('Leyendo el modelo…', 20000);
      try {
        this.propio = { nombre: archivo.name, malla: await deArchivo(archivo) };
        this.objeto = 'propio';
        if (this.propio.malla.conColor) this.paleta = 'foto'; else if (this.paleta === 'foto') this.paleta = 'hueso';
        this.pintaGaleria();
        this.ponModo('objeto');
        this.f.aviso('Listo. Arrastra la escena para girarlo.');
      } catch { this.f.aviso(nombre.endsWith('.gltf') ? 'Ese .gltf necesita otros archivos. Expórtalo como .glb, que va todo junto.' : 'No se pudo leer ese modelo. Prueba con un .glb.'); }
    } else if (archivo.type.startsWith('image/')) {
      try {
        const b = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
        const e = Math.min(1, 1400 / Math.max(b.width, b.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(b.width * e)); c.height = Math.max(1, Math.round(b.height * e));
        c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height);
        this.foto = c; this.prof = null; this.esCuadro = false; this.paleta = 'foto';
        this.apagaCamara();
        this.pintaFoto();
        this.ponModo('foto');
      } catch { this.f.aviso('No se pudo abrir esa imagen. Prueba con un JPG o un PNG.'); }
    } else this.f.aviso('Ese archivo no sirve. Usa una imagen o un modelo GLB, OBJ, STL o PLY.');
  }

  private async camara() {
    if (this.vivo) { this.apagaCamara(); this.rehace(); return; }
    try {
      const flujo = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, facingMode: 'user' }, audio: false });
      const video = document.createElement('video');
      video.muted = true; video.playsInline = true; video.srcObject = flujo;
      await video.play();
      const grid = new EnVivo(video);
      this.turno++;
      this.cambia(grid.forma);
      this.vivo = { video, grid };
      this.paleta = 'foto';
      this.marca();
    } catch { this.f.aviso('No hay permiso para usar la cámara, o no hay cámara. Puedes elegir una foto.'); }
    $('#camara').setAttribute('aria-pressed', String(!!this.vivo));
    $('#camara').textContent = this.vivo ? 'Apagar la cámara' : 'Usar la cámara';
    $<HTMLButtonElement>('#volumen').hidden = $('#nota-volumen').hidden = !!this.vivo;
  }
  private apagaCamara() {
    if (!this.vivo) return;
    (this.vivo.video.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
    this.vivo = null;
    $('#camara').setAttribute('aria-pressed', 'false');
    $('#camara').textContent = 'Usar la cámara';
    this.pintaFoto();
  }

  private async volumen() {
    if (!this.foto) return;
    const b = $<HTMLButtonElement>('#volumen'), foto = this.foto;
    b.disabled = true;
    b.textContent = 'Preparando…';
    try {
      const { mideProfundidad } = await import('./profundidad');
      const p = await mideProfundidad(foto, (k) => { b.textContent = k < 1 ? `Descargando ${Math.round(k * 100)} %` : 'Calculando…'; });
      if (foto === this.foto) { this.prof = p; $<HTMLInputElement>('#relieve').value = '0.65'; this.rehace(); this.f.aviso('Ya tiene volumen. Arrastra la escena para girarla.'); }
    } catch (e) { console.warn(e); this.f.aviso('No se pudo calcular el volumen. Revisa tu conexión y vuelve a intentarlo.'); }
    b.disabled = false;
    b.textContent = 'Darle volumen real';
    this.pintaFoto();
  }
  private pintaFoto() {
    $('#volumen').hidden = $('#nota-volumen').hidden = !!this.prof || !!this.vivo;
    $('#caja-recorte').hidden = !this.prof;
    if (!this.prof) $<HTMLInputElement>('#recorte').value = '0';
  }

  // ——— panel ———
  private ponModo(m: Modo, hacer = true) {
    this.modo = m;
    if (m !== 'foto') this.apagaCamara();
    if ((m === 'palabra' || m === 'dibujo') && this.paleta === 'foto') this.paleta = 'hueso';
    if (m === 'foto' && !this.foto) { this.paleta = 'foto'; $<HTMLInputElement>('#recorte').value = '0.27'; }
    document.querySelectorAll<HTMLElement>('.modos [role=tab]').forEach((t) => {
      const si = t.dataset.modo === m;
      t.setAttribute('aria-selected', String(si));
      t.tabIndex = si ? 0 : -1;
      $(`#p-${t.dataset.modo}`).hidden = !si;
    });
    $('#estudio').dataset.modo = m;
    this.giro = { x: 0, y: 0, vx: 0, vy: 0, vuelta: 0, base: this.giro.base };
    this.suelta(false);
    this.marca();
    if (hacer) this.rehace();
  }

  private suelta(si: boolean) {
    this.suelto = si;
    $('#soltar').setAttribute('aria-pressed', String(si));
    $('#soltar').textContent = si ? 'Recoger' : 'Soltar';
  }

  private pintaGaleria() {
    const l = [...GALERIA, ...(this.propio ? [{ id: 'propio', nombre: this.propio.nombre.replace(/\.\w+$/, '').slice(0, 22) }] : [])];
    const caja = $('#galeria');
    caja.replaceChildren(...l.map((o) => {
      const b = document.createElement('label'), i = document.createElement('input');
      i.type = 'radio'; i.name = 'objeto'; i.value = o.id; i.checked = o.id === this.objeto;
      b.append(i, o.nombre);
      return b;
    }));
  }

  private marca() {
    const t = tuya();
    const op = (id: string, nombre: string, fondo: string, grupo: string, puesta: boolean) => `<label class="muestra" title="${nombre}" style="--m:${fondo}"><input type="radio" name="${grupo}" value="${id}"${puesta ? ' checked' : ''}><span class="solo-lector">${nombre}</span></label>`;
    const conFoto = this.modo === 'foto' || (this.modo === 'objeto' && this.objeto === 'propio' && !!this.propio?.malla.conColor);
    const foco = document.activeElement as HTMLInputElement | null, tenia = foco?.name === 'paleta' || foco?.name === 'fondo' ? [foco.name, foco.value] : null;
    $('#paletas').innerHTML = (conFoto ? op('foto', this.modo === 'foto' ? 'Los colores de la foto' : 'Los colores del modelo', 'conic-gradient(#e4574d,#f0b84a,#5fb87a,#4a88d8,#a765c9,#e4574d)', 'paleta', this.paleta === 'foto') : '')
      + PALETAS.map((p) => { const c = tonosDe(p.id, t).tonos.map(aHex); return op(p.id, p.nombre, p.mezcla ? `conic-gradient(${c.map((x, i) => `${x} ${(i / c.length) * 100}% ${((i + 1) / c.length) * 100}%`).join(',')})` : `linear-gradient(135deg,${c.slice().reverse().join(',')})`, 'paleta', p.id === this.paleta); }).join('');
    $('#fondos').innerHTML = FONDOS.map((f) => op(f.id, f.nombre, this.fondoDe(f.id)[0], 'fondo', f.id === this.fondo)).join('');
    if (tenia) document.querySelector<HTMLInputElement>(`input[name=${tenia[0]}][value=${tenia[1]}]`)?.focus();
    const [a, b] = this.fondoDe(this.fondo);
    this.escena.fondo = [a, b];
    this.escena.oscura = luminancia(deHex(a)) > 0.3;
    document.documentElement.style.setProperty('--panel', aHex(this.escena.oscura ? [255, 255, 255] : deHex(b)));
  }
  private fondoDe(id: string): [string, string] {
    const t = tuya(), h = (c: RGB) => aHex(c);
    if (id === 'color') return [t, h(tinte(t, 0.5, 0.2))];
    if (id === 'noche') return ['#1c2c78', '#090f33'];
    if (id === 'negro') return ['#17171a', '#000000'];
    if (id === 'papel') return ['#f2f3f5', '#bcc3cf'];
    return [h(oscuro(t, 0.35, 0.13)), h(oscuro(t, 0.12, 0.06))];
  }

  cambiaTuya(_hex: string) {
    if (!this.listo) return;
    this.marca();
    if (this.paleta === 'tuya') this.rehace();
  }

  activa(si: boolean) {
    this.activo = si;
    if (!si) { this.apagaCamara(); if (this.suelto) this.suelta(false); }
  }

  private controles() {
    let espera = 0;
    const luego = (f: () => void, ms: number) => { clearTimeout(espera); espera = window.setTimeout(f, ms); };
    const tabs = [...document.querySelectorAll<HTMLElement>('.modos [role=tab]')];
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => this.ponModo(t.dataset.modo as Modo));
      t.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        const n = tabs[(i + d + tabs.length) % tabs.length];
        n.focus(); n.click();
      });
    });
    $('#palabra').addEventListener('input', () => {
      this.texto = $<HTMLTextAreaElement>('#palabra').value;
      $('#nota-o').textContent = /[oO0]/.test(this.texto) ? 'La primera «o» es tu bolita.' : 'Sin ninguna «o», tu bolita da vueltas alrededor.';
      luego(() => this.rehace(), 260);
    });
    $('#foto').addEventListener('change', (e) => { const i = e.target as HTMLInputElement; if (i.files?.[0]) this.recibe(i.files[0]); i.value = ''; });
    $('#modelo').addEventListener('change', (e) => { const i = e.target as HTMLInputElement; if (i.files?.[0]) this.recibe(i.files[0]); i.value = ''; });
    $('#camara').addEventListener('click', () => this.camara());
    $('#volumen').addEventListener('click', () => this.volumen());
    for (const id of ['#relieve', '#recorte']) $(id).addEventListener('input', () => luego(() => this.rehace(true), 30));
    $('#tamano').addEventListener('input', () => luego(() => (this.modo === 'foto' ? this.rehace() : (this.escala = 0.5 + 1.5 * this.val('#tamano') ** 1.2 * 1.2)), this.modo === 'foto' ? 160 : 0));
    $('#galeria').addEventListener('change', (e) => { this.objeto = (e.target as HTMLInputElement).value; if (this.objeto !== 'propio' && this.paleta === 'foto') this.paleta = 'hueso'; this.giro.y = this.giro.vy = 0; this.marca(); this.rehace(); });
    $('#paletas').addEventListener('change', (e) => { this.paleta = (e.target as HTMLInputElement).value; this.marca(); if (!this.vivo) this.rehace(); });
    $('#fondos').addEventListener('change', (e) => {
      this.fondo = (e.target as HTMLInputElement).value;
      this.marca();
      // Hueso sobre claro, o tinta sobre oscuro, no se ven: se cambian solas.
      const era = this.paleta;
      if (this.escena.oscura && era === 'hueso') this.paleta = 'tinta';
      if (!this.escena.oscura && era === 'tinta') this.paleta = 'hueso';
      if (era !== this.paleta) { this.marca(); this.rehace(); }
    });
    $('#lapices').innerHTML = [...LAPICES].map((c, i) => `<label class="canica" style="--c:${c}"><input type="radio" name="lapiz" value="${c}"${i ? '' : ' checked'}><span class="solo-lector">Color ${i + 1}</span></label>`).join('');
    $('#lapices').addEventListener('change', (e) => { this.lapiz = (e.target as HTMLInputElement).value; });
    $('#deshacer').addEventListener('click', () => this.deshace());
    $('#borrar').addEventListener('click', () => { while (this.trazos.length) this.deshace(); });
    $('#sacudir').addEventListener('click', () => { this.suelta(false); this.f.sacude(26); });
    $('#soltar').addEventListener('click', () => this.suelta(!this.suelto));
    $('#imagen').addEventListener('click', async () => { const b = await this.f.imagen(); if (b) this.baja(b, 'bolitas.png'); });
    $('#video').addEventListener('click', () => this.video());
    $('#enlace').addEventListener('click', () => this.enlace());
    this.pintaGaleria();
    this.arrastres();
  }

  private arrastres() {
    const s = $('#estudio');
    const dentro = (e: Event) => this.activo && !(e.target as HTMLElement).closest('.panel, .acciones, .creditos, header, a, button');
    const plano = new THREE.Vector3();
    const enHoja = (e: PointerEvent): [number, number] => {
      const u = 10 / this.f.vista.h, x = (e.clientX - this.f.vista.w / 2) * u - this.z.x, y = -((e.clientY - this.f.vista.h / 2) * u - this.z.y), k = this.cabe(this.forma!);
      plano.set(x, y, 0.12);
      return [x / k / HOJA.ancho + 0.5, 0.5 - y / k / HOJA.alto];
    };
    let trazo: Trazo | null = null, px = 0, py = 0, pt = 0;
    s.addEventListener('pointerdown', (e) => {
      if (!dentro(e) || e.button) return;
      s.setPointerCapture(e.pointerId);
      if (this.modo === 'dibujo') {
        const [x, y] = enHoja(e);
        this.dibujando = true;
        this.punta.copy(plano);
        trazo = { c: this.lapiz, g: this.grosor() / this.cabe(this.forma!), p: [x, y] };
        this.trazos.push(trazo);
        this.gastadas.push(this.usadas);
        const [a, b] = this.aHoja(x, y);
        this.tramo(a, b, a, b, trazo.g, trazo.c);
      } else { this.girando = true; px = e.clientX; py = e.clientY; pt = e.timeStamp; }
    });
    s.addEventListener('pointermove', (e) => {
      if (trazo) {
        for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
          const [x, y] = enHoja(q), n = trazo.p.length, [x0, y0] = this.aHoja(trazo.p[n - 2], trazo.p[n - 1]), [x1, y1] = this.aHoja(x, y);
          if (Math.hypot(x1 - x0, y1 - y0) < trazo.g * 0.12) continue;
          this.tramo(x0, y0, x1, y1, trazo.g, trazo.c);
          trazo.p.push(x, y);
        }
        this.punta.copy(plano);
      } else if (this.girando) {
        const dx = (e.clientX - px) * 0.0075, dy = (e.clientY - py) * 0.005, dt = Math.max(8, e.timeStamp - pt) / 1000;
        this.giro.y += dx; this.giro.x += dy;
        this.giro.vy = Math.max(-6, Math.min(6, dx / dt)); this.giro.vx = Math.max(-3, Math.min(3, dy / dt));
        px = e.clientX; py = e.clientY; pt = e.timeStamp;
      }
    });
    const fin = () => { if (trazo) this.reposo(); trazo = null; this.dibujando = false; this.girando = false; };
    s.addEventListener('pointerup', fin);
    s.addEventListener('pointercancel', fin);

    const caja = $('#soltar-aqui');
    let capas = 0;
    const lleva = (e: DragEvent) => [...(e.dataTransfer?.types ?? [])].includes('Files');
    addEventListener('dragenter', (e) => { if (lleva(e)) { capas++; caja.hidden = false; } });
    addEventListener('dragleave', (e) => { if (lleva(e) && --capas <= 0) { capas = 0; caja.hidden = true; } });
    addEventListener('dragover', (e) => { if (lleva(e)) e.preventDefault(); });
    addEventListener('drop', (e) => {
      if (!lleva(e)) return;
      e.preventDefault();
      capas = 0; caja.hidden = true;
      const a = e.dataTransfer!.files[0];
      if (a) { s.scrollIntoView({ behavior: 'instant' }); this.recibe(a); }
    });
    addEventListener('paste', (e) => {
      const a = [...(e.clipboardData?.files ?? [])][0];
      if (a) { e.preventDefault(); s.scrollIntoView({ behavior: 'instant' }); this.recibe(a); }
    });
  }

  // ——— salidas ———
  private baja(b: Blob, nombre: string) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = nombre;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  }

  /** La primera grabación del navegador puede tardar segundos en arrancar, o no arrancar: se hace una de prueba. */
  private async formato(lienzo: HTMLCanvasElement) {
    for (const tipo of ['video/mp4;codecs="avc1.640033"', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']) {
      if (!window.MediaRecorder?.isTypeSupported(tipo)) continue;
      const flujo = lienzo.captureStream(60);
      try {
        const m = new MediaRecorder(flujo, { mimeType: tipo, videoBitsPerSecond: 18e6 });
        const va = await new Promise<boolean>((ok) => { m.onstart = () => ok(m.state === 'recording'); m.onerror = () => ok(false); m.start(250); setTimeout(() => ok(false), 3500); });
        if (m.state !== 'inactive') m.stop();
        if (va) return tipo;
      } catch { /* se prueba el siguiente */ }
      finally { flujo.getTracks().forEach((t) => t.stop()); }
    }
    return null;
  }

  private async video() {
    if (this.libre) return;
    const pausa = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
    const lienzo = this.f.graba(true);
    this.f.aviso('Grabando. Tarda unos segundos…', 15000);
    this.suelta(false);
    try {
      const [tipo] = await Promise.all([this.formato(lienzo), pausa(700)]);
      if (!tipo) throw new Error('formato');
      const flujo = lienzo.captureStream(60), grab = new MediaRecorder(flujo, { mimeType: tipo, videoBitsPerSecond: 18e6 }), partes: Blob[] = [];
      grab.ondataavailable = (e) => partes.push(e.data);
      const fin = new Promise((ok) => (grab.onstop = ok));
      grab.start(250);
      await pausa(350);
      this.f.sacude(30);
      // Mientras se vuelven a juntar, da una vuelta completa (los dibujos no giran).
      const t0 = performance.now(), dura = 5600;
      await new Promise<void>((ok) => {
        const paso = () => { const k = Math.min(1, (performance.now() - t0) / dura), s = k * k * (3 - 2 * k); this.giro.vuelta = this.modo === 'objeto' ? s * 6.2831853 : 0; if (k < 1) requestAnimationFrame(paso); else ok(); };
        paso();
      });
      this.giro.vuelta = 0;
      grab.stop();
      await fin;
      flujo.getTracks().forEach((t) => t.stop());
      const todo = new Blob(partes, { type: tipo.split(';')[0] });
      if (todo.size < 40000) throw new Error('vacio');
      this.baja(todo, `bolitas.${tipo.includes('mp4') ? 'mp4' : 'webm'}`);
      this.f.aviso('Video guardado.');
    } catch { this.f.aviso('No se pudo grabar el video. Prueba a guardar una imagen.'); }
    this.f.graba(false);
  }

  private async enlace() {
    const g: Guardado = { m: this.modo, c: tuya(), b: this.paleta, f: this.fondo, s: this.val('#tamano') };
    if (this.modo === 'palabra') g.t = this.texto;
    if (this.modo === 'objeto') {
      if (this.objeto === 'propio') return this.f.aviso('Un modelo subido no cabe en un enlace. Guarda una imagen o un video.');
      g.o = this.objeto;
    }
    if (this.modo === 'dibujo') {
      if (!this.trazos.length) return this.f.aviso('Dibuja algo primero.');
      g.d = this.trazos.map(trazoATexto);
    }
    if (this.modo === 'foto') {
      if (this.vivo) return this.f.aviso('La cámara en vivo no cabe en un enlace. Guarda una imagen o un video.');
      g.r = this.val('#relieve');
      const i = this.foto && (await fotoATexto(this.foto));
      if (!i) return this.f.aviso('Esa foto no cabe en un enlace. Guarda una imagen.');
      g.i = i;
    }
    const url = aEnlace(g);
    if (url.length > 7500) return this.f.aviso('Ese dibujo es muy largo para un enlace. Guarda una imagen.');
    try {
      await navigator.clipboard.writeText(url);
      this.f.aviso(this.modo === 'foto' ? 'Enlace copiado. Lleva dentro una copia pequeña de la foto: quien lo abra la verá.' : 'Enlace copiado. Quien lo abra verá esto mismo.', 6000);
    } catch { prompt('Copia este enlace:', url); }
  }

  async deEnlace(): Promise<boolean> {
    const g = leeEnlace();
    if (!g) return false;
    try {
      if (/^#[0-9a-f]{6}$/.test(g.c)) ponTuya(g.c, 'inicio');
      this.modo = g.m;
      if (PALETAS.some((p) => p.id === g.b) || g.b === 'foto') this.paleta = g.b;
      if (FONDOS.some((f) => f.id === g.f)) this.fondo = g.f;
      if (Number.isFinite(g.s)) $<HTMLInputElement>('#tamano').value = String(g.s);
      if (g.t) { this.texto = String(g.t).slice(0, 60); $<HTMLTextAreaElement>('#palabra').value = this.texto; }
      if (g.o && GALERIA.some((o) => o.id === g.o)) { this.objeto = g.o; this.pintaGaleria(); }
      if (Number.isFinite(g.r)) $<HTMLInputElement>('#relieve').value = String(g.r);
      if (g.d) this.trazos = g.d.slice(0, 400).map(textoATrazo).filter((t) => /^#[0-9a-f]{6}$/.test(t.c) && t.g > 0 && t.g < 0.3);
      if (g.i) { this.foto = await textoAFoto(g.i); this.pintaFoto(); }
      $('#regalo').hidden = false;
      return true;
    } catch { this.f.aviso('Ese enlace está incompleto. Pide que te lo manden otra vez.'); return false; }
  }

  async arranca() {
    Object.assign(this.z, this.mide());
    const m = this.modo;
    this.ponModo(m, false);
    await this.rehace();
    this.listo = true;
  }
}
export { COLORES };
