// Las cien mil bolitas. Su posición y su velocidad viven en dos texturas y las mueve la GPU.
import * as THREE from 'three';
import { COLS, FILAS, N, type Forma } from './formas/base';
import { FORMULAS } from './formas/abstractas';

const PASO = 0.07; // segundos entre un cuadro y sus vecinos, para saber hacia dónde va cada bolita
const COMUN = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D;
const float PI = 3.14159265;
const int COLS = ${COLS};
uniform sampler2D tA, tB;
uniform mat4 mA, mB;
uniform int kA, kB;
uniform float uT;
uniform sampler2D jA, jB, gA, gB; // huesos de cada bolita; dónde está cada hueso, o el recorrido
uniform vec3 fA, fB; // cuadro, el siguiente y cuánto va del uno al otro
uniform vec2 uBarco; // dónde flota el barco

float azar(ivec2 p) {
  uvec2 q = uvec2(p) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  return float(n ^ (n >> 15)) * (1. / 4294967295.);
}
vec3 abre(float w) {
  float v = w - 1., a = floor(v / 1024.), b = v - a * 1024.;
  vec2 e = vec2(a, b) / 1023. * 2. - 1.;
  vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y));
  if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.);
  return normalize(n);
}
float cresta(float v) { return 1. - abs(sin(v)); }
float ola(vec2 p, float t) {
  return .62 * cresta(p.x * .16 + p.y * .1 + t * .32) + .4 * cresta(-p.x * .13 + p.y * .27 + t * .41)
    + .13 * sin(p.x * .9 + p.y * .7 + t * 1.5) + .06 * sin(p.x * 1.9 - p.y * 1.6 + t * 2.2);
}
${FORMULAS}
vec4 fila(sampler2D g, vec3 f, int x) { return mix(texelFetch(g, ivec2(x, int(f.x)), 0), texelFetch(g, ivec2(x, int(f.y)), 0), f.z); }
vec3 hueso(sampler2D g, vec3 f, int b, vec4 p) { return vec3(dot(fila(g, f, b * 3), p), dot(fila(g, f, b * 3 + 1), p), dot(fila(g, f, b * 3 + 2), p)); }
/** Lleva un punto (w = 1) o una dirección (w = 0) a donde lo tienen sus dos huesos en este cuadro. */
vec3 articula(sampler2D j, sampler2D g, vec3 f, ivec2 id, vec4 p) {
  vec4 q = texelFetch(j, id, 0) * 255. + .5;
  vec3 a = hueso(g, f, int(q.x), p);
  return q.z > 254. ? a : mix(hueso(g, f, int(q.y), p), a, q.z / 255.);
}
vec3 recorre(sampler2D g, vec3 d, float uT) {
  float x = mod(d.x + uT * 60., ${N}.), i = floor(x);
  int a = int(i), b = min(a + 1, ${N - 1});
  return mix(texelFetch(g, ivec2(a % COLS, a / COLS), 0).xyz, texelFetch(g, ivec2(b % COLS, b / COLS), 0).xyz, x - i);
}
/** El barco sube, baja y cabecea con las olas grandes. */
vec3 mece(vec3 p) {
  float h = ola(uBarco, uT), hx = ola(uBarco + vec2(1.6, 0.), uT) - ola(uBarco - vec2(1.6, 0.), uT), hz = ola(uBarco + vec2(0., 1.6), uT) - ola(uBarco - vec2(0., 1.6), uT);
  vec2 g = vec2(hx, hz) * .13, q = p.xz - uBarco;
  return vec3(p.x - p.y * g.x, p.y + h * .8 + dot(q, g), p.z - p.y * g.y);
}
`;

const SIM = /* glsl */ `
layout(location = 0) out vec4 oPos;
layout(location = 1) out vec4 oVel;
uniform sampler2D tPos, tVel;
uniform float uMix, uDt, uTurb, uSem, uRigidez, uCaida, uPiso, uImpulso;
uniform vec3 uFlujo, uRO, uRD, uPV, uImpulsoC;
uniform vec2 uPunt; // fuerza de empuje, fuerza de agarre
uniform vec3 fA0, fB0, fA1, fB1; // los cuadros de un poco antes y un poco después

vec3 destino(sampler2D t, sampler2D j, sampler2D g, vec3 cuadro, mat4 m, int tipo, ivec2 id, float s, float uT) {
  vec4 d = texelFetch(t, id, 0);
  vec3 p = d.xyz;
  if (d.w < .5) { // suelta en el aire
    float a = s * 60.;
    return p + .55 * vec3(sin(uT * .21 + a), sin(uT * .17 + a * 1.7), sin(uT * .13 + a * 2.3));
  }
  if (tipo == 1) {
    if (d.w < 1.5) p.y += ola(p.xz, uT); else p = mece(p);
  } else if (tipo == 3) {
    float r = length(p.xz), a = -uT * .035 / (.18 + r), c = cos(a), q = sin(a);
    p.xz = mat2(c, q, -q, c) * p.xz;
  } else if (tipo == 4) p = articula(j, g, cuadro, id, vec4(p, 1.));
  else if (tipo == 5) p = recorre(g, p, uT) + abre(d.w) * .0075 * p.y;
  else if (tipo > 5) p = formula(tipo, p.xy, uT);
  return (m * vec4(p, 1.)).xyz;
}
const float PASO = ${PASO};
void sigue(int tipo, vec3 ahora, vec3 antes, vec3 luego, float peso, inout vec3 vm, inout vec3 am) {
  vec3 v = (luego - antes) / (2. * PASO);
  if (tipo != 4 && dot(v, v) > 300.) return; // la que vuelve al principio de su recorrido salta: no la persigue
  vm += peso * v; am += peso * (luego - 2. * ahora + antes) / (PASO * PASO);
}
// Corriente sin divergencia: junta las bolitas en láminas y filamentos, como humo.
vec3 corriente(vec3 p) {
  vec3 v = vec3(sin(p.y * 1.1) + cos(p.z * 1.3), sin(p.z * .9) + cos(p.x * 1.2), sin(p.x * 1.3) + cos(p.y * .8));
  p = p.yzx * 2.1 + v * .7;
  v += .5 * vec3(sin(p.y) + cos(p.z), sin(p.z) + cos(p.x), sin(p.x) + cos(p.y));
  return v;
}

void main() {
  ivec2 id = ivec2(gl_FragCoord.xy);
  vec4 P = texelFetch(tPos, id, 0);
  vec3 p = P.xyz, v = texelFetch(tVel, id, 0).xyz;
  float s = azar(id), s2 = azar(id + ivec2(131, 17)), s3 = azar(id + ivec2(41, 293));

  // Cada una sale a su hora: el cambio barre de un lado a otro.
  float retardo = mix(s, float(id.x) / float(COLS), .55);
  float k = clamp(uMix * 1.9 - retardo * .9, 0., 1.);
  k = k * k * (3. - 2. * k);
  vec3 a = destino(tA, jA, gA, fA, mA, kA, id, s, uT), b = destino(tB, jB, gB, fB, mB, kB, id, s, uT);
  // Lo que se mueve solo lleva su velocidad y su aceleración: así todas lo siguen de cerca y un ala no se deshilacha.
  vec3 vm = vec3(0.), am = vec3(0.);
  if (kA > 3 && k < 1.) sigue(kA, a, destino(tA, jA, gA, fA0, mA, kA, id, s, uT - PASO), destino(tA, jA, gA, fA1, mA, kA, id, s, uT + PASO), 1. - k, vm, am);
  if (kB > 3 && k > 0.) sigue(kB, b, destino(tB, jB, gB, fB0, mB, kB, id, s, uT - PASO), destino(tB, jB, gB, fB1, mB, kB, id, s, uT + PASO), k, vm, am);
  vec3 meta = mix(a, b, k);
  float viaje = sin(PI * k);
  vec3 q = meta * .24 + uSem;
  meta += viaje * (corriente(q + vec3(0., 0., uT * .05)) * uTurb * 1.55 * (.45 + 1.1 * s2) + uFlujo * (.25 + s3));

  float w = uRigidez * (.62 + .76 * s2);
  vec3 ac = am * min(1., uRigidez / 9.) + (meta - p) * w * w - (v - vm) * (1.75 * w + 1.2 * (1. - uRigidez / 9.));

  if (uCaida > 0.) ac = mix(ac, vec3((s + s3 - 1.) * 11. - p.x * 1.6, -26., (s2 - .5) * 6. - p.z * 7.) - vec3(v.x, 0., v.z) * .8, uCaida);

  // El puntero es un palito que atraviesa la escena de frente a fondo.
  vec3 c = uRO + uRD * dot(p - uRO, uRD), d = p - c;
  float r = length(d) + 1e-4;
  ac += d / r * uPunt.x * smoothstep(1.25, 0., r) * 210.;
  ac += uPV * uPunt.x * smoothstep(1.9, 0., r) * 16.;
  if (uPunt.y > 0.) {
    float f = uPunt.y * smoothstep(7., 0., r);
    vec3 enPlano = uRO + uRD * (-uRO.z / uRD.z);
    ac += ((enPlano - p) * 46. - v * 2. + cross(uRD, d) * 34.) * f;
  }

  v += ac * uDt;
  vec3 di = p - uImpulsoC;
  v += (normalize(di + (vec3(s, s2, s3) - .5) * 1.5) * (.35 + 1.3 * s3)) * uImpulso * (1. / (1. + dot(di, di) * .02));
  p += v * uDt;

  if (uCaida > 0.) {
    // Montón: cada una se detiene a su altura.
    float alto = uPiso - uPiso * .52 * s * exp(-p.x * p.x * .11 - p.z * p.z * .5) + .08 * s2;
    if (p.y < alto) { p.y = mix(p.y, alto, uCaida); v.y *= -.42 * s3; v.xz *= .8; }
  }
  oPos = vec4(p, k);
  oVel = vec4(v, 0.);
}`;

const VERT = /* glsl */ `
uniform sampler2D tPos, tVel, cA, cB;
uniform mat4 viewMatrix, projectionMatrix;
uniform float uAlto, uTamA, uTamB, uLuzA, uLuzB, uEscala;
out vec3 vCol;
flat out float vLuz;
out float vNiebla;
flat out float vPx;

vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 normalOla(vec2 p) {
  float e = .12, h = ola(p, uT);
  return normalize(vec3(h - ola(p + vec2(e, 0.), uT), e, h - ola(p + vec2(0., e), uT)));
}
vec3 normal(int k, vec4 d, sampler2D j, sampler2D g, vec3 f, ivec2 id) {
  if (k == 1 && d.w < 1.5) return normalOla(d.xz);
  if (k == 4) return articula(j, g, f, id, vec4(abre(max(d.w, 1.)), 0.));
  if (k > 5 && d.w > .5) return normalFormula(k, d.xy, uT);
  return abre(max(d.w, 1.));
}
void main() {
  ivec2 id = ivec2(gl_VertexID % COLS, gl_VertexID / COLS);
  vec4 P = texelFetch(tPos, id, 0);
  float k = P.w;
  vec4 a = texelFetch(tA, id, 0), b = texelFetch(tB, id, 0), ca = texelFetch(cA, id, 0), cb = texelFetch(cB, id, 0);
  vec3 col = mix(lin(ca.rgb), lin(cb.rgb), k);

  float la = a.w < .5 ? 0. : uLuzA, lb = b.w < .5 ? 0. : uLuzB;
  vec3 na = normal(kA, a, jA, gA, fA, id), nb = normal(kB, b, jB, gB, fB, id);
  vec3 n = normalize(mix(mat3(mA) * na, mat3(mB) * nb, k) + 1e-5);
  float mar = (kA == 1 && a.w > .5 && a.w < 1.5 ? 1. - k : 0.) + (kB == 1 && b.w > .5 && b.w < 1.5 ? k : 0.);
  if (mar > 0.) {
    float h = ola(k > .5 ? b.xz : a.xz, uT);
    col = mix(col, vec3(.86, .97, .93), mar * smoothstep(.78, 1.05, h + .22 * azar(id)));
  }
  float luz = pow(clamp(dot(n, normalize(vec3(-.42, .72, .56))) * .5 + .5, 0., 1.), 1.5);
  luz = .26 + 1.02 * luz + .16 * clamp(dot(n, normalize(vec3(.9, -.1, -.2))), 0., 1.);
  vLuz = mix(1., luz, mix(la, lb, k) * (1. - .7 * sin(PI * k)));
  vCol = col;

  vec4 mv = viewMatrix * vec4(P.xyz, 1.);
  gl_Position = projectionMatrix * mv;
  float rad = mix((a.w < .5 ? .03 : uTamA) * ca.a, (b.w < .5 ? .03 : uTamB) * cb.a, k) * (255. / 128.) * uEscala;
  vPx = max(1.4, rad * projectionMatrix[1][1] * uAlto / gl_Position.w);
  gl_PointSize = min(vPx + 1., 420.);
  vNiebla = smoothstep(17., 62., -mv.z);
}`;

const FRAG = /* glsl */ `
in vec3 vCol;
flat in float vLuz;
in float vNiebla;
flat in float vPx;
uniform vec3 uFondoA, uFondoB;
uniform vec4 uTelon; // centro, aspecto, alto
uniform float uPlana;
out vec4 sale;
void main() {
  vec2 c = gl_PointCoord * 2. - 1.;
  c.y = -c.y;
  float r2 = dot(c, c), borde = 1. - sqrt(r2);
  float alfa = clamp(borde * vPx * .5 + .5, 0., 1.);
  if (alfa < .05) discard;
  vec3 n = vec3(c, sqrt(max(0., 1. - r2)));
  float dif = dot(n, vec3(-.42, .66, .62)) * .5 + .5;
  dif *= dif;
  float esf = mix(.24 + 1.05 * dif, 1., uPlana);
  vec3 col = vCol * esf * vLuz;
  float br = pow(max(0., dot(n, vec3(-.3, .52, .8))), 38.);
  col += br * .32 * vLuz * (1. - uPlana) * smoothstep(4., 9., vPx);
  if (vNiebla > 0.) {
    // El mismo telón de fondo (main.ts), para que el horizonte se funda con él.
    vec2 p = gl_FragCoord.xy / vec2(uTelon.w * uTelon.z, uTelon.w) * 2. - 1.;
    vec2 q = (p - uTelon.xy) * vec2(mix(1., uTelon.z, .5), 1.);
    col = mix(col, mix(uFondoA, uFondoB, smoothstep(0., 1.75, length(q))), vNiebla);
  }
  sale = vec4(pow(col, vec3(1. / 2.2)), alfa);
}`;

export class Enjambre {
  puntos: THREE.Points;
  sim: Record<string, THREE.IUniform>;
  ver: Record<string, THREE.IUniform>;
  private r: THREE.WebGLRenderer;
  private rts: THREE.WebGLRenderTarget[];
  private i = 0;
  private nada: THREE.Texture;
  private escena = new THREE.Scene();
  private cam = new THREE.Camera();

  constructor(r: THREE.WebGLRenderer) {
    this.r = r;
    const flotante = r.extensions.get('EXT_color_buffer_float');
    if (!flotante) r.extensions.get('EXT_color_buffer_half_float');
    const rt = () => new THREE.WebGLRenderTarget(COLS, FILAS, {
      count: 2, type: flotante ? THREE.FloatType : THREE.HalfFloatType, format: THREE.RGBAFormat,
      minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false,
    });
    this.rts = [rt(), rt()];

    const u = <T,>(value: T) => ({ value });
    const nada = new THREE.DataTexture(new Uint8Array(4), 1, 1); nada.needsUpdate = true;
    this.nada = nada;
    const comunes = { tA: u(null), tB: u(null), mA: u(new THREE.Matrix4()), mB: u(new THREE.Matrix4()), kA: u(0), kB: u(0), uT: u(0), tPos: u(null), tVel: u(null), jA: u(nada), jB: u(nada), gA: u(nada), gB: u(nada), fA: u(new THREE.Vector3()), fB: u(new THREE.Vector3()), uBarco: u(new THREE.Vector2()) };
    this.sim = {
      ...comunes, uMix: u(0), uDt: u(0), uTurb: u(1), uSem: u(0), uRigidez: u(9), fA0: u(new THREE.Vector3()), fB0: u(new THREE.Vector3()), fA1: u(new THREE.Vector3()), fB1: u(new THREE.Vector3()), uCaida: u(0), uPiso: u(-4), uImpulso: u(0),
      uFlujo: u(new THREE.Vector3()), uRO: u(new THREE.Vector3()), uRD: u(new THREE.Vector3(0, 0, -1)), uPV: u(new THREE.Vector3()), uImpulsoC: u(new THREE.Vector3()), uPunt: u(new THREE.Vector2()),
    };
    this.ver = {
      ...comunes, cA: u(null), cB: u(null), uAlto: u(800), uTamA: u(0.03), uTamB: u(0.03), uLuzA: u(1), uLuzB: u(1), uEscala: u(1),
      uFondoA: u(new THREE.Color()), uFondoB: u(new THREE.Color()), uTelon: u(new THREE.Vector4(0, 0.1, 1, 800)), uPlana: u(0),
    };
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const m = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: this.sim, depthTest: false, depthWrite: false,
      vertexShader: 'in vec3 position; void main(){ gl_Position = vec4(position, 1.); }', fragmentShader: COMUN + SIM,
    });
    const malla = new THREE.Mesh(tri, m);
    malla.frustumCulled = false;
    this.escena.add(malla);

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Uint8Array(N * 3), 3)); // solo para contar
    this.puntos = new THREE.Points(g, new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: this.ver, vertexShader: COMUN + VERT, fragmentShader: 'precision highp float;\n' + FRAG,
      alphaToCoverage: true, transparent: false,
    }));
    this.puntos.frustumCulled = false;
    this.siembra();
  }

  /** Al empezar están todas amontonadas debajo de la pantalla. */
  private siembra() {
    const pos = new Float32Array(N * 4), vel = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      pos[i * 4] = ((i % COLS) / COLS - 0.5) * 22 + (Math.random() - 0.5) * 2;
      pos[i * 4 + 1] = -7.5 - Math.random() * 4;
      pos[i * 4 + 2] = (Math.random() - 0.5) * 8;
    }
    const tex = [pos, vel].map((d) => { const t = new THREE.DataTexture(d, COLS, FILAS, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; });
    const m = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: { a: { value: tex[0] }, b: { value: tex[1] } }, depthTest: false,
      vertexShader: 'in vec3 position; void main(){ gl_Position = vec4(position, 1.); }',
      fragmentShader: 'precision highp float; precision highp sampler2D; uniform sampler2D a, b; layout(location=0) out vec4 x; layout(location=1) out vec4 y; void main(){ ivec2 i = ivec2(gl_FragCoord.xy); x = texelFetch(a, i, 0); y = texelFetch(b, i, 0); }',
    });
    const malla = this.escena.children[0] as THREE.Mesh, antes = malla.material;
    malla.material = m;
    for (const t of this.rts) { this.r.setRenderTarget(t); this.r.render(this.escena, this.cam); }
    this.r.setRenderTarget(null);
    malla.material = antes;
    m.dispose(); tex.forEach((t) => t.dispose());
    this.enlaza();
  }

  private enlaza() {
    const t = this.rts[this.i].textures;
    this.sim.tPos.value = t[0]; this.sim.tVel.value = t[1];
  }

  formas(a: Forma, b: Forma, mezcla: number) {
    const { sim: s, ver: v } = this;
    s.tA.value = a.tp; s.tB.value = b.tp; s.kA.value = a.tipo; s.kB.value = b.tipo; s.uMix.value = mezcla;
    v.cA.value = a.tc; v.cB.value = b.tc; v.uTamA.value = a.tam; v.uTamB.value = b.tam; v.uLuzA.value = a.luz; v.uLuzB.value = b.luz;
    this.cuadro(a, s.jA, s.gA, [s.fA0.value, s.fA.value, s.fA1.value]); this.cuadro(b, s.jB, s.gB, [s.fB0.value, s.fB.value, s.fB1.value]);
  }

  /** En qué momento de su movimiento va una forma que se mueve sola. */
  private cuadro(f: Forma, j: THREE.IUniform, g: THREE.IUniform, tres: THREE.Vector3[]) {
    const m = f.mueve;
    j.value = m?.por ?? this.nada; g.value = m?.datos ?? this.nada;
    if (!m?.cuadros) return;
    tres.forEach((sale, k) => {
      const v = (this.sim.uT.value + (k - 1) * PASO) / m.dura, x = (v - Math.floor(v)) * m.cuadros, i = Math.min(m.cuadros - 1, Math.floor(x));
      sale.set(i, (i + 1) % m.cuadros, x - i);
    });
  }

  paso(dt: number) {
    this.sim.uDt.value = dt;
    this.r.setRenderTarget(this.rts[1 - this.i]);
    this.r.render(this.escena, this.cam);
    this.r.setRenderTarget(null);
    this.i = 1 - this.i;
    this.enlaza();
    this.sim.uImpulso.value = 0;
  }
}
