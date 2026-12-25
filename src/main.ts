import '@fontsource-variable/unbounded/wght.css';
import '@fontsource-variable/onest/wght.css';
import './estilo.css';
import * as THREE from 'three';
import { Enjambre } from './enjambre';
import { Bola } from './bola';
import { DIST, ESCENAS, FOV, type Escena, type Vista, pulso } from './historia';
import { type RGB, deHex, luminancia, aHex } from './color';
import { type Forma, suelta } from './formas/base';
import { FUENTE } from './formas/mascara';
import { Estudio } from './estudio';
import { Sonido } from './sonido';
import { COLORES, eligeColor, pintaColores } from './tuya';

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const calmado = matchMedia('(prefers-reduced-motion: reduce)');
const prueba = new URLSearchParams(location.search).has('prueba');

const lienzo = $<HTMLCanvasElement>('#lienzo');
let r: THREE.WebGLRenderer;
try {
  r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
} catch (e) {
  document.body.classList.add('sin-gl');
  $('#aviso').textContent = 'Tu navegador no pudo abrir la escena 3D. Prueba a activar la aceleración por hardware.';
  $('#aviso').classList.add('fijo');
  throw e;
}
r.autoClear = false;
r.outputColorSpace = THREE.LinearSRGBColorSpace; // los shaders ya entregan sRGB

const escena = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);
cam.position.z = DIST;
const enjambre = new Enjambre(r);
const telon = { uA: enjambre.ver.uFondoA, uB: enjambre.ver.uFondoB, uAsp: { value: 1 }, uC: { value: new THREE.Vector2(0, 0.1) } };
const bola = new Bola();
escena.add(enjambre.puntos, bola.malla, bola.halo);

// Fondo: un telón con la luz en el centro.
{
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: telon, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: `uniform vec3 uA, uB; uniform float uAsp; uniform vec2 uC; varying vec2 p;
      float ruido(vec2 q){ return fract(52.9829189 * fract(dot(q, vec2(.06711056, .00583715)))); }
      void main(){ vec2 q = (p - uC) * vec2(mix(1., uAsp, .5), 1.); float k = smoothstep(0., 1.75, length(q));
        gl_FragColor = vec4(pow(mix(uA, uB, k), vec3(1./2.2)) + (ruido(gl_FragCoord.xy) - .5) / 160., 1.); }`,
  }));
  m.renderOrder = -10; m.frustumCulled = false;
  escena.add(m);
}

const vista: Vista = { w: 1, h: 1, ancho: 10, alto: 10, aspecto: 1, vertical: false };
let calidad = 1;
function mide() {
  const w = lienzo.clientWidth, h = lienzo.clientHeight;
  const antes = vista.aspecto;
  vista.w = w; vista.h = h; vista.aspecto = w / h; vista.ancho = 10 * vista.aspecto; vista.vertical = vista.aspecto < 0.85;
  // Tope de píxeles, para que las pantallas 4K no se arrastren.
  const dpr = Math.min(devicePixelRatio, 2, Math.sqrt(3.4e6 / (w * h))) * calidad;
  r.setPixelRatio(dpr);
  r.setSize(w, h, false);
  cam.aspect = vista.aspecto;
  telon.uAsp.value = vista.aspecto;
  enjambre.ver.uAlto.value = h * dpr;
  (enjambre.ver.uTelon.value as THREE.Vector4).set(telon.uC.value.x, telon.uC.value.y, vista.aspecto, h * dpr);
  if (Math.abs(antes - vista.aspecto) > 0.08) for (const e of ESCENAS) if (e.rehacer && e.forma) { const f = e.forma; Promise.resolve(e.crea(vista)).then((n) => { e.forma = n; suelta(f); }); }
  tramos();
}

// ——— scroll ———
const secciones = [...document.querySelectorAll<HTMLElement>('main > section')];
const textos = secciones.map((s) => s.querySelector<HTMLElement>('.texto'));
const ULTIMA = ESCENAS.length; // el estudio
let topes: number[] = [];
const ESPERA = secciones.map((s) => (s.querySelector('.texto') ? 0.42 : 0.18));
function tramos() { topes = secciones.map((s) => s.offsetTop); }
function lugar(y: number) {
  let i = 0;
  while (i < topes.length - 1 && y >= topes[i + 1] - 1) i++;
  if (i >= ULTIMA) return ULTIMA;
  const f = (y - topes[i]) / (topes[i + 1] - topes[i]);
  return i + Math.min(1, Math.max(0, (f - ESPERA[i]) / (1 - ESPERA[i])));
}

let T = 0;
let salto: { de: number; a: number; k: number } | null = null;
let listas = -1; // hasta qué escena está cargada

const estudio = new Estudio({ vista, aviso, sacude: (f) => sacude(f), graba, imagen });
const sonido = new Sonido($('#sonido'));

// ——— tu bolita ———
const meta = new THREE.Color();
eligeColor((hex, origen) => {
  const [a, b, c] = deHex(hex);
  meta.setRGB((a / 255) ** 2.2, (b / 255) ** 2.2, (c / 255) ** 2.2);
  document.documentElement.style.setProperty('--tuya', hex);
  document.documentElement.style.setProperty('--sobre-tuya', luminancia([a, b, c]) > 0.3 ? '#120c14' : '#ffffff');
  estudio.cambiaTuya(hex);
  if (origen !== 'inicio') bola.vel.y += 3.5; // da un saltito al cambiar
});
bola.color.copy(meta);
pintaColores($('#tuya .colores'), 'tuya');
pintaColores($('#tuya2'), 'tuya2');

// ——— puntero ———
const raton = { x: 0, y: 0, vivo: 0, quieto: 9, preso: 0, apretado: false, dentro: false };
const rayo = new THREE.Raycaster(), v2 = new THREE.Vector2(), pAntes = new THREE.Vector3(), pAhora = new THREE.Vector3(), pVel = new THREE.Vector3();
const enPagina = (e: Event) => !(e.target as HTMLElement).closest?.('.panel, .acciones, header, fieldset, .creditos, a, button');
addEventListener('pointermove', (e) => { raton.x = e.clientX; raton.y = e.clientY; raton.quieto = 0; raton.dentro = enPagina(e); }, { passive: true });
addEventListener('touchmove', (e) => { const t = e.touches[0]; raton.x = t.clientX; raton.y = t.clientY; raton.quieto = 0; raton.dentro = true; }, { passive: true });
addEventListener('pointerdown', (e) => {
  raton.x = e.clientX; raton.y = e.clientY; raton.quieto = 0;
  if (e.pointerType === 'mouse' && e.button === 0 && enPagina(e) && !(T > ULTIMA - 0.5)) raton.apretado = true;
});
const levanta = () => {
  if (raton.apretado && raton.preso > 0.25) sacude(raton.preso * 9, pAhora);
  raton.apretado = false;
};
addEventListener('pointerup', levanta);
addEventListener('pointercancel', levanta);
addEventListener('blur', levanta);
document.addEventListener('pointerleave', () => { raton.quieto = 9; });

function sacude(fuerza: number, donde?: THREE.Vector3) {
  enjambre.sim.uImpulso.value = calmado.matches ? fuerza * 0.25 : fuerza;
  enjambre.sim.uImpulsoC.value.copy(donde ?? new THREE.Vector3(0, 0, 0));
  suave = 0.12;
  sonido.golpe(fuerza / 14);
}
let suave = 1; // tras un golpe, el resorte tarda en recuperar la fuerza

// ——— cuadro a cuadro ———
const mA = enjambre.sim.mA.value as THREE.Matrix4, mB = enjambre.sim.mB.value as THREE.Matrix4;
const pA = new THREE.Vector3(), pB = new THREE.Vector3(), p = new THREE.Vector3(), cA = new THREE.Color(), cB = new THREE.Color();
let reloj = 0, previo = 0, intro = -1, desvio = 0, ultimaA = -1;
const lin = (h: string, c: THREE.Color) => { const [a, b, d] = deHex(h); return c.setRGB((a / 255) ** 2.2, (b / 255) ** 2.2, (d / 255) ** 2.2); };
const curva = (k: number) => k * k * (3 - 2 * k);

function sitio(e: Escena, f: Forma, m: THREE.Matrix4, s: number, sale: THREE.Vector3) {
  if (e.tuya) return e.tuya(sale, vista, reloj, m, s, f);
  if (f.ancla) { sale.set(f.ancla.x, f.ancla.y, f.ancla.z).applyMatrix4(m); return f.ancla.r * s; }
  sale.set(0, 0, 0);
  return 0.2;
}
function cuadro(i: number): { forma: Forma; e: Escena } {
  if (i >= ULTIMA) return { forma: estudio.forma!, e: estudio.escena };
  return { forma: ESCENAS[i].forma!, e: ESCENAS[i] };
}

function pinta(ahora: number) {
  requestAnimationFrame(pinta);
  const dt = Math.min(0.04, (ahora - previo) / 1000 || 0.016);
  mideRitmo(ahora - previo);
  previo = ahora;
  avanza(dt);
  r.clear();
  r.render(escena, cam);
}

function avanza(dt: number) {
  reloj += calmado.matches ? dt * 0.35 : dt;
  if (listas < 0) return;
  const { sim, ver } = enjambre;

  // 1. Dónde vamos.
  const y = scrollY, quiere = Math.min(lugar(y), listas);
  if (!salto && Math.abs(quiere - T) > 1.6) salto = { de: Math.round(T), a: quiere, k: 0 };
  let i: number, j: number, k: number;
  const Tantes = T;
  if (salto) {
    // Salto largo: directo a la escena, sin pasar por las de en medio.
    salto.a = quiere;
    salto.k = Math.min(1, salto.k + dt / 1.5);
    i = salto.de; j = Math.min(Math.round(quiere), listas); k = salto.k;
    T = i + (quiere - i) * k;
    if (k >= 1) { T = j; salto = null; }
  } else {
    T += (quiere - T) * (1 - Math.exp(-dt * 7));
    if (Math.abs(quiere - T) < 0.0004) T = quiere;
    i = Math.min(Math.floor(T), listas); j = Math.min(i + 1, listas); k = T - i;
  }
  const A = cuadro(i), B = cuadro(j);

  // 2. En el estudio hay además un cambio propio: de una creación a la siguiente.
  estudio.avanza(dt, reloj);
  const enEstudio = !salto && i >= ULTIMA;
  let fa = A.forma, fb = B.forma, mezcla = k, turb = B.e.turb, flujo = B.e.flujo;
  if (enEstudio) { fa = estudio.previa ?? fa; fb = estudio.forma!; mezcla = estudio.previa ? estudio.mezcla : 1; turb = 0.9; flujo = [0, 0, 2.4]; }
  const sa = enEstudio && estudio.previa ? estudio.ponDe(mA, fa) : A.e.pon(mA, vista, reloj, fa);
  const sb = B.e.pon(mB, vista, reloj, fb);
  enjambre.formas(fa, fb, mezcla);
  const te = enEstudio ? estudio.escala : 1;
  ver.uTamA.value = Math.max(0.011, fa.tam * sa) * te;
  ver.uTamB.value = Math.max(0.011, fb.tam * sb) * (j >= ULTIMA ? estudio.escala : 1);
  if (Math.min(i, ULTIMA) !== ultimaA) { ultimaA = Math.min(i, ULTIMA); sim.uSem.value = ultimaA * 3.7; }

  // 3. Cámara: en el estudio la escena se corre para dejar sitio al panel.
  const est = salto ? (j >= ULTIMA ? curva(k) : i >= ULTIMA ? 1 - curva(k) : 0) : curva(Math.min(1, Math.max(0, T - (ULTIMA - 1))));
  desvio = est;
  const o = estudio.zona(est);
  cam.zoom = o.zoom;
  cam.setViewOffset(vista.w, vista.h, -o.x, -o.y, vista.w, vista.h);
  const par = calmado.matches ? 0 : 1.3 * (1 - est);
  cam.position.x += ((raton.x / vista.w - 0.5) * par - cam.position.x) * (1 - Math.exp(-dt * 3));
  cam.position.y += (-(raton.y / vista.h - 0.5) * par * 0.6 - cam.position.y) * (1 - Math.exp(-dt * 3));
  cam.lookAt(0, 0, -6);
  cam.updateMatrixWorld();

  // 4. Tu bolita.
  let ra = sitio(A.e, fa, mA, sa, pA), rb = sitio(B.e, fb, mB, sb, pB);
  const e = curva(enEstudio ? mezcla : k);
  p.lerpVectors(pA, pB, e);
  p.y += Math.sin(Math.PI * e) * 0.5 * (i === j ? 0 : 1);
  // El radio cambia por proporción: así crecer hasta tapar la pantalla se siente parejo.
  const radio = Math.exp(Math.log(ra) + (Math.log(rb) - Math.log(ra)) * e);
  const grande = Math.min(1, radio / 3);
  if (intro >= 0) {
    intro += dt;
    rebota(dt, p, ra);
  } else bola.paso(dt, p, radio, 11, Math.max(calmado.matches ? 1 : 0, grande, est > 0.99 && estudio.girando ? 0.5 : 0));
  const haloK = (A.e.halo ?? 0) * (1 - e) + (B.e.halo ?? 0) * e;
  bola.u.uBrillo.value = 1 - grande * 0.75;
  bola.u.uHalo.value = haloK * 0.8;
  bola.u.uSol.value = haloK * 0.85;
  bola.halo.quaternion.copy(cam.quaternion);
  bola.color.lerp(meta, 1 - Math.exp(-dt * 8));
  (sim.uBola.value as THREE.Vector4).set(bola.pos.x, bola.pos.y, bola.pos.z, bola.r);
  (ver.uColBola.value as THREE.Color).copy(bola.color);
  ver.uBrilloBola.value = 0.55 + haloK * 1.2;

  // 5. Fuerzas.
  const mov = Math.abs(T - Tantes) / Math.max(dt, 0.001);
  suave = Math.min(1, suave + dt * 0.75);
  sim.uRigidez.value = (calmado.matches ? 14 : 9) * suave * suave * (intro >= 0 ? curva(Math.min(1, Math.max(0, (intro - 0.62) / 1.5))) : 1) + 0.02;
  sim.uTurb.value = calmado.matches ? 0.12 : turb * (vista.vertical ? 0.6 : 1);
  (sim.uFlujo.value as THREE.Vector3).set(...flujo).multiplyScalar(calmado.matches ? 0 : 1);
  sim.uT.value = reloj;
  sim.uPulso.value = pulso(reloj);
  sim.uCaida.value += ((estudio.suelto && est > 0.5 ? 1 : 0) - sim.uCaida.value) * (1 - Math.exp(-dt * 14));
  sim.uPiso.value = estudio.piso;

  raton.quieto += dt;
  const activo = raton.dentro && raton.quieto < 1.6 && estudio.empuja ? 1 : 0;
  raton.vivo += (activo - raton.vivo) * (1 - Math.exp(-dt * (activo ? 12 : 3)));
  raton.preso = raton.apretado ? Math.min(1, raton.preso + dt * 1.6) : raton.preso * Math.exp(-dt * 9);
  rayo.setFromCamera(v2.set((raton.x / vista.w) * 2 - 1, 1 - (raton.y / vista.h) * 2), cam);
  (sim.uRO.value as THREE.Vector3).copy(rayo.ray.origin);
  (sim.uRD.value as THREE.Vector3).copy(rayo.ray.direction);
  pAhora.copy(rayo.ray.direction).multiplyScalar(-rayo.ray.origin.z / rayo.ray.direction.z).add(rayo.ray.origin);
  pVel.lerp(pAntes.subVectors(pAhora, pAntes).divideScalar(Math.max(dt, 0.004)).clampLength(0, 40), 0.35);
  (sim.uPV.value as THREE.Vector3).copy(pVel);
  pAntes.copy(pAhora);
  (sim.uPunt.value as THREE.Vector2).set(raton.vivo * (1 - raton.preso) * (calmado.matches ? 0.3 : 1), raton.preso);

  // 6. Fondo.
  lin(A.e.fondo[0], cA).lerp(lin(B.e.fondo[0], cB), curva(k)); telon.uA.value.copy(cA);
  lin(A.e.fondo[1], cA).lerp(lin(B.e.fondo[1], cB), curva(k)); telon.uB.value.copy(cA);

  enjambre.paso(dt);
  interfaz(i, j, k);
  sonido.nivel(Math.min(1, mov * 0.55 + pVel.length() * raton.vivo * 0.018 + raton.preso * 0.7 + (1 - suave) * 0.6 + (intro >= 0 && intro > 0.6 ? 0.8 * Math.exp(-(intro - 0.6) * 1.4) : 0)), dt);
}

/** Entrada: tu bolita cae primero y sola; al rebotar despierta a las demás. */
let rebotes = 0;
function rebota(dt: number, sitio: THREE.Vector3, radio: number) {
  bola.r = radio;
  bola.vel.y -= 42 * dt;
  bola.pos.y += bola.vel.y * dt;
  bola.pos.x = sitio.x; bola.pos.z = sitio.z;
  if (bola.pos.y < sitio.y && bola.vel.y < 0) {
    bola.pos.y = sitio.y;
    bola.vel.y *= -0.42;
    if (!rebotes++) { enjambre.sim.uImpulso.value = 9; (enjambre.sim.uImpulsoC.value as THREE.Vector3).set(0, -16, 0); }
    sonido.toc(0.6 / rebotes);
  }
  bola.malla.position.copy(bola.pos); bola.malla.scale.setScalar(bola.r); bola.halo.position.copy(bola.pos);
  if (intro > 2.4) intro = -1;
}

// ——— textos ———
const etiqueta = $('#etiqueta'), raiz = document.documentElement;
let claroAntes: boolean | null = null, dentroAntes: boolean | null = null, temaAntes = '';
function interfaz(i: number, j: number, k: number) {
  for (let s = 0; s < textos.length; s++) {
    const t = textos[s];
    if (!t) continue;
    const cerca = ((s === i ? 1 - k : s === j ? k : 0) > (s === i ? 0.82 : 0.86) || (s === i && i === j)) && (intro < 0 || intro > 1.75);
    if (t.classList.contains('ver') !== cerca) { t.classList.toggle('ver', cerca); t.inert = !cerca; }
  }
  const e = (k > 0.5 ? cuadro(j) : cuadro(i)).e;
  const oscura = !!e.oscura;
  if (oscura !== claroAntes) { claroAntes = oscura; raiz.classList.toggle('dia', oscura); }
  raiz.classList.toggle('llena', bola.r > 5);
  const dentro = desvio > 0.85;
  if (dentro !== dentroAntes) { dentroAntes = dentro; raiz.classList.toggle('en-estudio', dentro); estudio.activa(dentro); }
  const tema = e.fondo[1];
  if (tema !== temaAntes) { temaAntes = tema; document.querySelector('meta[name=theme-color]')!.setAttribute('content', tema); }

  // La etiqueta que señala a la tuya.
  const cual = T < 0.12 && (intro < 0 || intro > 1.6) ? 'la tuya' : Math.abs(T - (ULTIMA - 2)) < 0.1 ? 'el Sol' : '';
  if (cual) {
    p.copy(bola.pos).project(cam);
    const alto = bola.r * vista.h / 10;
    etiqueta.style.transform = `translate(${(p.x * 0.5 + 0.5) * vista.w}px, ${(0.5 - p.y * 0.5) * vista.h - alto}px)`;
    etiqueta.firstElementChild!.textContent = cual;
  }
  etiqueta.classList.toggle('ver', !!cual);
}

// ——— ritmo: si el equipo no llega, baja la resolución ———
let suma = 0, cuenta = 0, bajadas = 0;
function mideRitmo(ms: number) {
  if (ms > 200 || prueba || listas < ULTIMA || salto) return;
  suma += ms;
  if (++cuenta < 70) return;
  const media = suma / cuenta;
  suma = cuenta = 0;
  if (media > 24 && bajadas < 4) { bajadas++; calidad *= 0.82; mide(); }
}

// ——— guardar ———
function limpio(w: number, h: number, dibuja: () => void) {
  // Mismo encuadre que en pantalla, pero sin hueco para el panel.
  const dpr = r.getPixelRatio(), z = cam.zoom;
  r.setPixelRatio(1); r.setSize(w, h, false);
  cam.aspect = w / h; cam.zoom = estudio.zoomLibre(w / h); cam.clearViewOffset(); cam.updateProjectionMatrix();
  enjambre.ver.uAlto.value = h; telon.uAsp.value = w / h;
  (enjambre.ver.uTelon.value as THREE.Vector4).set(telon.uC.value.x, telon.uC.value.y, w / h, h);
  dibuja();
  cam.zoom = z; r.setPixelRatio(dpr);
  mide();
}
function imagen(): Promise<Blob | null> {
  return new Promise((ok) => {
    const a = Math.min(2, Math.max(0.5, vista.aspecto)), w = Math.round(Math.sqrt(4.2e6 * a)), h = Math.round(w / a);
    limpio(w, h, () => { r.clear(); r.render(escena, cam); lienzo.toBlob(ok, 'image/png'); });
  });
}
function graba(si: boolean) { raiz.classList.toggle('grabando', si); estudio.libre = si; return lienzo; }

let relojAviso = 0;
function aviso(t: string, ms = 4200) {
  const a = $('#aviso');
  a.textContent = t;
  a.classList.add('ver');
  clearTimeout(relojAviso);
  relojAviso = window.setTimeout(() => a.classList.remove('ver'), ms);
}

// ——— arranque ———
async function arranca() {
  await document.fonts.load(`800 100px ${FUENTE}`, 'bolitas á');
  mide();
  addEventListener('resize', mide);
  new ResizeObserver(tramos).observe(document.body);
  ESCENAS[0].forma = await ESCENAS[0].crea(vista);
  const directo = await estudio.deEnlace();
  listas = 0;
  raiz.classList.add('lista');
  if (scrollY < innerHeight * 0.4 && !directo && !calmado.matches) { intro = 0; bola.pos.set(0, 7.5, 0); bola.vel.set(0, 0, 0); }
  requestAnimationFrame((t) => { previo = t; pinta(t); });
  const respiro = () => new Promise((ok) => setTimeout(ok, 30));
  if (directo || location.hash === '#estudio') {
    // Con enlace directo, primero el estudio; lo demás se carga detrás.
    await estudio.arranca();
    for (const e of ESCENAS) { if (!e.forma) { e.forma = await e.crea(vista).valueOf() as Forma; await respiro(); } }
    listas = ULTIMA;
    $('#estudio').scrollIntoView({ behavior: 'instant' });
  } else {
    for (let i = 1; i < ESCENAS.length; i++) {
      await respiro();
      ESCENAS[i].forma = await ESCENAS[i].crea(vista);
      listas = i;
    }
    await estudio.arranca();
    listas = ULTIMA;
  }
}

$('#ir').addEventListener('click', (e) => { e.preventDefault(); $('#estudio').scrollIntoView({ behavior: 'instant' }); history.replaceState(null, '', '#estudio'); $('#palabra').focus({ preventScroll: true }); });
$('.marca').addEventListener('click', (e) => { e.preventDefault(); scrollTo({ top: 0, behavior: 'instant' }); history.replaceState(null, '', location.pathname + location.search); });
if (prueba) Object.assign(window, {
  bolitas: { cam, bola, enjambre, estudio, vista, ESCENAS, COLORES, avanza, aHex: (c: RGB) => aHex(c), va: (s: number) => { let y = 0; const i = Math.floor(s), f = s - i; y = i >= ULTIMA ? topes[ULTIMA] : topes[i] + (topes[i + 1] - topes[i]) * (f ? ESPERA[i] + f * (1 - ESPERA[i]) : 0.1 * ESPERA[i]); scrollTo({ top: y, behavior: 'instant' }); }, get T() { return T; }, get listas() { return listas; } },
});
arranca();
