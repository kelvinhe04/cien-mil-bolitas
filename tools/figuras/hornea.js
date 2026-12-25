// Corre dentro de un navegador sin ventana (lo abre tools/figuras.mjs).
// Convierte modelos 3D en cien mil bolitas repartidas parejo por lo que se ve desde fuera,
// cada una con el color de la textura en ese punto, y las guarda en un archivo de ~400 KB.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { FIGURAS } from './lista.js';

const COLS = 400, FILAS = 250, N = COLS * FILAS;
const POLVO = 640; // sitios libres para las que quedan flotando
const M = N - POLVO;
const DIRS = 56, LADO = 1024;

const r = new THREE.WebGLRenderer({ antialias: false });
const cargador = new GLTFLoader();
cargador.setDRACOLoader(new DRACOLoader().setDecoderPath('/three/examples/jsm/libs/draco/gltf/'));
cargador.setMeshoptDecoder(MeshoptDecoder);

// ——— azar con semilla: dos horneadas iguales dan el mismo archivo ———
let semilla = 1;
const azar = () => { semilla = (semilla + 0x6d2b79f5) | 0; let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const lienzo = document.createElement('canvas'), ctx = lienzo.getContext('2d', { willReadFrequently: true });
const cache = new Map();
function pixeles(t) {
  const img = t?.image;
  if (!img?.width) return null;
  if (cache.has(t.source.uuid)) return cache.get(t.source.uuid);
  lienzo.width = Math.min(2048, img.width); lienzo.height = Math.min(2048, img.height);
  ctx.clearRect(0, 0, lienzo.width, lienzo.height);
  ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
  const o = { d: ctx.getImageData(0, 0, lienzo.width, lienzo.height).data, w: lienzo.width, h: lienzo.height };
  cache.set(t.source.uuid, o);
  return o;
}
const aS = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055);

export async function hornea(id) {
  const t0 = performance.now(), cfg = FIGURAS[id];
  semilla = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
  cache.clear();
  const mundo = new THREE.Scene(), piezas = [], huesos = [], mezcladores = [];

  // 1. Junta las partes y las pone en pose.
  for (const p of cfg.partes ?? [cfg]) {
    let raiz, anim = null;
    if (p.crea) raiz = await p.crea(THREE);
    else {
      const g = await cargador.loadAsync(`/modelos/${p.de}`);
      raiz = g.scene;
      if (g.animations.length && p.pose !== false) {
        const mz = new THREE.AnimationMixer(raiz), clip = g.animations[p.clip ?? 0];
        mz.clipAction(clip).play();
        mz.setTime(p.t ?? 0);
        if (p.mueve) mezcladores.push({ mz, t: p.t ?? 0, dura: p.mueve.dura ?? clip.duration, en: p.mueve.en });
        anim = clip;
      }
    }
    const caja = new THREE.Group(), dentro = new THREE.Group();
    dentro.add(raiz); caja.add(dentro); mundo.add(caja);
    if (p.giro) dentro.rotation.set(...p.giro.map(THREE.MathUtils.degToRad));
    mundo.updateMatrixWorld(true);
    // Tira lo que estorba: cielos, pisos, pedestales.
    raiz.traverse((o) => { if (o.isMesh) { const n = `${o.name}|${[o.material].flat().map((m) => m.name).join()}`; if ((p.quita && p.quita.test(n)) || (p.solo && !p.solo.test(n)) || !visible(o)) o.userData.fuera = true; } });
    // Tamaño: `mide` es el lado mayor de la pieza ya colocada; `en`, dónde queda el centro de su base.
    const b = cajaDe(raiz), tam = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const e = (p.mide ?? 1) / Math.max(tam.x, tam.y, tam.z);
    caja.scale.set(...(p.estira ?? [1, 1, 1]).map((k) => k * e));
    const en = p.en ?? [0, 0, 0];
    if (p.gira) caja.rotation.set(...p.gira.map(THREE.MathUtils.degToRad));
    dentro.position.set(-c.x, -b.min.y, -c.z);
    caja.position.set(...en);
    mundo.updateMatrixWorld(true);
    raiz.traverse((o) => { if (o.isMesh && !o.userData.fuera) piezas.push({ o, p, anim }); });
  }

  // 2. Todos los triángulos, en el mundo.
  const tris = [];
  let total = 0;
  const v = new THREE.Vector3(), b0 = new THREE.Vector3(), b1 = new THREE.Vector3();
  for (const q of piezas) {
    const { o } = q, g = o.geometry, P = g.attributes.position, I = g.index;
    const n = P.count, w = new Float32Array(n * 3);
    if (o.isSkinnedMesh) o.skeleton.update();
    for (let i = 0; i < n; i++) { if (o.isSkinnedMesh || o.morphTargetInfluences) o.getVertexPosition(i, v); else v.fromBufferAttribute(P, i); v.applyMatrix4(o.matrixWorld); w[i * 3] = v.x; w[i * 3 + 1] = v.y; w[i * 3 + 2] = v.z; }
    const mats = [o.material].flat(), grupos = g.groups.length && mats.length > 1 ? g.groups : [{ start: 0, count: Infinity, materialIndex: 0 }];
    const rango = g.drawRange.count === Infinity ? (I ? I.count : n) : g.drawRange.count;
    for (const gr of grupos) {
      const m = mats[gr.materialIndex ?? 0] ?? mats[0];
      const map = m.map ?? m.emissiveMap ?? null, emi = !m.map && m.emissiveMap;
      const fin = Math.min(gr.start + gr.count, rango);
      const T = Math.floor((fin - gr.start) / 3), area = new Float32Array(T);
      for (let t = 0; t < T; t++) {
        const [a, b, c] = [0, 1, 2].map((k) => (I ? I.getX(gr.start + t * 3 + k) : gr.start + t * 3 + k) * 3);
        b0.set(w[b] - w[a], w[b + 1] - w[a + 1], w[b + 2] - w[a + 2]); b1.set(w[c] - w[a], w[c + 1] - w[a + 1], w[c + 2] - w[a + 2]);
        area[t] = b0.cross(b1).length() / 2;
        if (!Number.isFinite(area[t])) area[t] = 0;
      }
      const f = q.p.fino ?? 1;
      let suma = 0; for (let t = 0; t < T; t++) suma += area[t];
      suma *= f * f;
      tris.push({ q, w, I, ini: gr.start, T, area, suma, f, m, tex: pixeles(map), uv: g.attributes[map ? ({ 0: 'uv', 1: 'uv1', 2: 'uv2' })[map.channel] ?? 'uv' : 'uv'], trans: map, base: emi ? m.emissive : m.color ?? new THREE.Color(1, 1, 1), op: m.transparent ? m.opacity : 1, corte: m.alphaTest || (m.transparent ? 0.35 : 0), K: m.vertexColors || g.attributes.color ? g.attributes.color : null });
      total += suma;
    }
  }

  // 3. Candidatas: muchas más de las que caben.
  const C = cfg.candidatas ?? 850000, X = new Float32Array(C * 3), Z = new Float32Array(C * 3), R = new Uint8Array(C * 3), F = new Float32Array(C), H = new Float32Array(C * 4);
  let n = 0;
  const indice = new Map(); // huesos usados
  const hueso = (k, o, bone, inv) => { if (!indice.has(k)) { indice.set(k, huesos.length); huesos.push({ o, bone, inv }); } return indice.get(k); };
  const uvm = new THREE.Vector2(), col = new THREE.Color();
  for (const s of tris) {
    const cupo = Math.round((s.suma / total) * C), { w, I, area, f } = s, o = s.q.o, g = o.geometry;
    let suma = 0; for (let t = 0; t < s.T; t++) suma += area[t];
    if (!suma || !cupo) continue;
    const paso = suma / cupo; let meta = azar() * paso, ac = 0;
    const Q = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
    const mueve = !!s.q.p.mueve, rig = mueve && !o.isSkinnedMesh ? hueso(o.uuid, o, null, null) : 0;
    const vn = new THREE.Vector3();
    for (let t = 0; t < s.T; t++) {
      ac += area[t];
      while (meta < ac) {
        meta += paso;
        const u = Math.sqrt(azar()), k = azar(), a = 1 - u, b = u * (1 - k), c = u * k;
        const [i0, i1, i2] = [0, 1, 2].map((j) => (I ? I.getX(s.ini + t * 3 + j) : s.ini + t * 3 + j));
        const A = i0 * 3, B = i1 * 3, D = i2 * 3;
        const x = a * w[A] + b * w[B] + c * w[D], y = a * w[A + 1] + b * w[B + 1] + c * w[D + 1], z = a * w[A + 2] + b * w[B + 2] + c * w[D + 2];
        col.copy(s.base);
        if (s.K) col.setRGB(col.r * (a * s.K.getX(i0) + b * s.K.getX(i1) + c * s.K.getX(i2)), col.g * (a * s.K.getY(i0) + b * s.K.getY(i1) + c * s.K.getY(i2)), col.b * (a * s.K.getZ(i0) + b * s.K.getZ(i1) + c * s.K.getZ(i2)));
        let cr = aS(col.r) * 255, cg = aS(col.g) * 255, cb = aS(col.b) * 255, op = s.op;
        if (s.tex && s.uv) {
          uvm.set(a * s.uv.getX(i0) + b * s.uv.getX(i1) + c * s.uv.getX(i2), a * s.uv.getY(i0) + b * s.uv.getY(i1) + c * s.uv.getY(i2));
          if (s.trans.matrixAutoUpdate) s.trans.updateMatrix();
          uvm.applyMatrix3(s.trans.matrix);
          const tx = s.tex, uu = uvm.x - Math.floor(uvm.x), vv = uvm.y - Math.floor(uvm.y);
          const j = (Math.min(tx.h - 1, Math.floor(vv * tx.h)) * tx.w + Math.min(tx.w - 1, Math.floor(uu * tx.w))) * 4;
          cr *= tx.d[j] / 255; cg *= tx.d[j + 1] / 255; cb *= tx.d[j + 2] / 255; op *= tx.d[j + 3] / 255;
        }
        if (s.corte && op < s.corte) continue;
        if (s.q.p.corta?.(x, y, z)) continue;
        // La normal del triángulo manda; la suave solo la redondea si no se contradicen.
        b0.set(w[B] - w[A], w[B + 1] - w[A + 1], w[B + 2] - w[A + 2]); b1.set(w[D] - w[A], w[D + 1] - w[A + 1], w[D + 2] - w[A + 2]);
        vn.crossVectors(b0, b1).normalize();
        if (Q && !o.isSkinnedMesh) { v.set(a * Q.getX(i0) + b * Q.getX(i1) + c * Q.getX(i2), a * Q.getY(i0) + b * Q.getY(i1) + c * Q.getY(i2), a * Q.getZ(i0) + b * Q.getZ(i1) + c * Q.getZ(i2)).applyMatrix3(nm).normalize(); if (v.dot(vn) < 0) v.negate(); if (v.dot(vn) > 0.35) vn.copy(v); }
        X[n * 3] = x; X[n * 3 + 1] = y; X[n * 3 + 2] = z;
        Z[n * 3] = vn.x; Z[n * 3 + 1] = vn.y; Z[n * 3 + 2] = vn.z;
        const pinta = s.q.p.pinta?.([cr, cg, cb], x, y, z, vn, `${o.name}|${s.m.name}`, azar);
        if (pinta === false) continue;
        if (pinta) [cr, cg, cb] = pinta;
        R[n * 3] = Math.max(0, Math.min(255, cr)); R[n * 3 + 1] = Math.max(0, Math.min(255, cg)); R[n * 3 + 2] = Math.max(0, Math.min(255, cb));
        F[n] = 1 / f;
        if (mueve) {
          if (o.isSkinnedMesh) {
            const pes = new Map();
            for (const [iv, kb] of [[i0, a], [i1, b], [i2, c]]) for (let j = 0; j < 4; j++) { const q = sw.getComponent(iv, j) * kb; if (q > 0) { const h = si.getComponent(iv, j); pes.set(h, (pes.get(h) ?? 0) + q); } }
            const l = [...pes].sort((x, y) => y[1] - x[1]).slice(0, 2);
            const h0 = hueso(`${o.skeleton.uuid}/${l[0][0]}`, o, o.skeleton.bones[l[0][0]]), h1 = l[1] ? hueso(`${o.skeleton.uuid}/${l[1][0]}`, o, o.skeleton.bones[l[1][0]]) : h0;
            H[n * 4] = h0 + 1; H[n * 4 + 1] = h1 + 1; H[n * 4 + 2] = l[1] ? l[0][1] / (l[0][1] + l[1][1]) : 1;
          } else { H[n * 4] = H[n * 4 + 1] = rig + 1; H[n * 4 + 2] = 1; }
        }
        if (++n >= C) break;
      }
      if (n >= C) break;
    }
  }

  // 4. Qué se ve desde fuera, y cuánta luz le llega a cada sitio.
  const esfera = new THREE.Box3().setFromArray(X.subarray(0, n * 3)).getBoundingSphere(new THREE.Sphere()), RR = esfera.radius * 1.02;
  const rt = new THREE.WebGLRenderTarget(LADO, LADO, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const cam = new THREE.OrthographicCamera(-RR, RR, RR, -RR, 0, RR * 2), px = new Float32Array(LADO * LADO);
  const antes = new Map();
  mundo.traverse((o) => {
    if (o.isMesh) {
      antes.set(o, o.material);
      if (o.userData.fuera) { o.visible = false; return; }
      const de = [o.material].flat().map((m) => {
        const d = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: m.map ?? null, alphaTest: m.alphaTest || (m.transparent && m.map ? 0.5 : 0) });
        if (m.transparent && !m.map && m.opacity < 0.6) d.visible = false;
        d.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace(/}\s*$/, 'gl_FragColor = vec4(gl_FragCoord.z, 0., 0., 1.); }'); };
        return d;
      });
      o.material = Array.isArray(o.material) ? de : de[0];
      o.frustumCulled = false;
    } else if (o.isLight || o.isLine || o.isPoints) o.visible = false;
  });
  r.setClearColor(0xffffff, 1);
  const veces = new Uint8Array(n), luz = new Float32Array(n), tope = new Float32Array(n), sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n), d = new THREE.Vector3(), eps = (2.6 * 2 * RR) / LADO / (RR * 2);
  for (let k = 0; k < DIRS; k++) {
    const y = 1 - (2 * (k + 0.5)) / DIRS, a = k * 2.399963, s = Math.sqrt(1 - y * y);
    d.set(s * Math.cos(a), y, s * Math.sin(a));
    cam.position.copy(esfera.center).addScaledVector(d, RR);
    cam.up.set(0, Math.abs(y) > 0.95 ? 0 : 1, Math.abs(y) > 0.95 ? 1 : 0);
    cam.lookAt(esfera.center); cam.updateMatrixWorld();
    r.setRenderTarget(rt); r.clear(); r.render(mundo, cam);
    r.readRenderTargetPixels(rt, 0, 0, LADO, LADO, px);
    const e = cam.matrixWorldInverse.elements;
    for (let i = 0; i < n; i++) {
      const x = X[i * 3], yy = X[i * 3 + 1], z = X[i * 3 + 2];
      const u = ((e[0] * x + e[4] * yy + e[8] * z + e[12]) / RR * 0.5 + 0.5) * LADO, w = ((e[1] * x + e[5] * yy + e[9] * z + e[13]) / RR * 0.5 + 0.5) * LADO, h = -(e[2] * x + e[6] * yy + e[10] * z + e[14]) / (2 * RR);
      const co = Z[i * 3] * d.x + Z[i * 3 + 1] * d.y + Z[i * 3 + 2] * d.z;
      if (co > 0) tope[i] += co;
      if (px[(w | 0) * LADO + (u | 0)] + eps > h) { veces[i]++; sx[i] += d.x; sy[i] += d.y; sz[i] += d.z; luz[i] += Math.abs(co); }
    }
  }
  r.setRenderTarget(null); rt.dispose();
  for (let i = 0; i < n; i++) if (Z[i * 3] * sx[i] + Z[i * 3 + 1] * sy[i] + Z[i * 3 + 2] * sz[i] < 0) for (let k = 0; k < 3; k++) Z[i * 3 + k] *= -1;

  // 5. De las que se ven, las que caben sin encimarse. Se busca la separación que deja justo M.
  const buenas = [];
  for (let i = 0; i < n; i++) if (veces[i] >= (cfg.minimo ?? 2)) buenas.push(i);
  for (let i = buenas.length - 1; i > 0; i--) { const j = (azar() * (i + 1)) | 0; [buenas[i], buenas[j]] = [buenas[j], buenas[i]]; }
  const NB = buenas.length, TT = 1 << 21, cabeza = new Int32Array(TT), sigue = new Int32Array(NB);
  let fmax = 0; for (const i of buenas) fmax = Math.max(fmax, F[i]);
  const elige = (sep, guarda) => {
    cabeza.fill(-1);
    const cel = sep * fmax; let q = 0;
    const cl = (x, y, z) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & (TT - 1);
    for (let j = 0; j < NB; j++) {
      const i = buenas[j], x = X[i * 3], y = X[i * 3 + 1], z = X[i * 3 + 2], cx = Math.floor(x / cel), cy = Math.floor(y / cel), cz = Math.floor(z / cel), f = F[i];
      let cabe = true;
      for (let a = -1; a <= 1 && cabe; a++) for (let b = -1; b <= 1 && cabe; b++) for (let c = -1; c <= 1 && cabe; c++)
        for (let m = cabeza[cl(cx + a, cy + b, cz + c)]; m >= 0; m = sigue[m]) {
          const l = buenas[m], dx = X[l * 3] - x, dy = X[l * 3 + 1] - y, dz = X[l * 3 + 2] - z, e = sep * (f + F[l]) * 0.5;
          if (dx * dx + dy * dy + dz * dz < e * e) { cabe = false; break; }
        }
      if (!cabe) continue;
      const k = cl(cx, cy, cz); sigue[j] = cabeza[k]; cabeza[k] = j; q++;
      if (guarda) guarda.push(i);
      else if (q > M * 1.15) return q;
    }
    return q;
  };
  let lo = 0, hi = RR * 0.1, sep = RR * 0.006;
  for (let k = 0; k < 14; k++) {
    const q = elige(sep);
    if (q >= M && q < M * 1.004) break;
    if (q >= M) lo = sep; else hi = sep;
    sep = lo ? (hi < RR * 0.1 ? (lo + hi) / 2 : sep * 1.25) : sep * 0.8;
    if (sep < RR * 1e-5) break;
  }
  if (!lo && elige(sep) < M) sep = lo || sep;
  let sel = []; elige(sep, sel);
  if (sel.length < M) { sel = []; elige(lo || sep * 0.97, sel); }
  while (sel.length < M && sel.length) sel.push(sel[(azar() * sel.length) | 0]);
  sel.length = M;

  // 6. Centra, lleva el lado mayor a 1 y ordena por columnas, como todas las formas.
  const b = new THREE.Box3(); for (const i of sel) b.expandByPoint(v.fromArray(X, i * 3));
  const ce = b.getCenter(new THREE.Vector3()), tz = b.getSize(new THREE.Vector3()), es = 1 / Math.max(tz.x, tz.y, tz.z);
  if (cfg.centro) ce.set(...cfg.centro);
  const x = (i) => (X[i * 3] - ce.x) * es, y = (i) => (X[i * 3 + 1] - ce.y) * es, z = (i) => (X[i * 3 + 2] - ce.z) * es;
  const hueco = new Uint8Array(N); for (let k = 0; k < POLVO; k++) hueco[Math.floor((k + 0.5) * (N / POLVO))] = 1; // hueco[j] con j = columna·FILAS + fila
  sel.sort((p, q) => X[p * 3] - X[q * 3]);
  const orden = new Int32Array(N).fill(-1);
  for (let c = 0, k = 0; c < COLS; c++) {
    let libres = 0; for (let f = 0; f < FILAS; f++) libres += 1 - hueco[c * FILAS + f];
    const l = sel.slice(k, k + libres).sort((p, q) => X[p * 3 + 1] - X[q * 3 + 1]); k += libres;
    for (let f = 0, m = 0; f < FILAS; f++) if (!hueco[c * FILAS + f]) orden[c * FILAS + f] = l[m++];
  }

  // 7. Movimiento: una matriz por hueso y por cuadro, relativa a la pose guardada.
  let mats = null, cuadros = 0, dura = 0;
  if (mezcladores.length) {
    const usados = new Set(); for (const i of sel) { usados.add(H[i * 4]); usados.add(H[i * 4 + 1]); }
    const nuevo = new Map([[0, 0]]); let k = 1;
    for (const h of usados) if (h) nuevo.set(h, k++);
    if (k > 255) throw new Error(`${k} huesos`);
    for (const i of sel) { H[i * 4] = nuevo.get(H[i * 4]); H[i * 4 + 1] = nuevo.get(H[i * 4 + 1]); }
    dura = mezcladores[0].en ?? mezcladores[0].dura; cuadros = Math.min(64, Math.max(16, Math.round(dura * 14)));
    const matriz = (h) => { const q = huesos[h - 1]; return q.bone ? q.bone.matrixWorld.clone() : q.o.matrixWorld.clone(); };
    const lleva = new THREE.Matrix4().makeScale(es, es, es).multiply(new THREE.Matrix4().makeTranslation(-ce.x, -ce.y, -ce.z)), trae = lleva.clone().invert();
    mundo.updateMatrixWorld(true);
    const ref = new Map([...nuevo.keys()].filter(Boolean).map((h) => [h, matriz(h).invert()]));
    mats = new Float32Array(cuadros * k * 12);
    for (let q = 0; q < cuadros; q++) {
      for (const m of mezcladores) m.mz.setTime(m.t + (m.dura * q) / cuadros);
      mundo.updateMatrixWorld(true);
      for (let h = 0; h < k; h++) { const m = new THREE.Matrix4(), viejo = [...nuevo].find((e) => e[1] === h)[0]; if (viejo) m.copy(lleva).multiply(matriz(viejo)).multiply(ref.get(viejo)).multiply(trae); const e = m.elements; for (let f = 0; f < 3; f++) for (let c = 0; c < 4; c++) mats[(q * k + h) * 12 + f * 4 + c] = e[c * 4 + f]; }
    }
    mats.huesos = k;
  }

  // 8. Paleta de 256 colores (cortes por la mediana) y empaquetado por planos con diferencias.
  const pal = paleta(sel, R), masCerca = new Map();
  const tono = (i) => { const k = (R[i * 3] << 16) | (R[i * 3 + 1] << 8) | R[i * 3 + 2]; if (!masCerca.has(k)) { let q = 0, m = 1e9; for (let j = 0; j < 256; j++) { const e = (pal[j * 3] - R[i * 3]) ** 2 * 0.5 + (pal[j * 3 + 1] - R[i * 3 + 1]) ** 2 + (pal[j * 3 + 2] - R[i * 3 + 2]) ** 2 * 0.35; if (e < m) { m = e; q = j; } } masCerca.set(k, q); } return masCerca.get(k); };
  const Q = 4094, planos = 9 + (mats ? 3 : 0), sale = new Uint8Array(N * planos);
  let ux = 0, uy = 0, uz = 0;
  for (let j = 0; j < N; j++) {
    const i = orden[j]; if (i < 0) continue; // sitio libre: queda en 0
    if (j % FILAS === 0) uy = 0;
    const qx = Math.round((x(i) + 0.5) * Q), qy = Math.round((y(i) + 0.5) * Q), qz = Math.round((z(i) + 0.5) * Q);
    const zz = (v) => (v << 1) ^ (v >> 31), dx = zz(qx - ux), dy = zz(qy - uy), dz = zz(qz - uz); ux = qx; uy = qy; uz = qz;
    [dx & 255, dx >> 8, dy & 255, dy >> 8, dz & 255, dz >> 8].forEach((e, k) => (sale[k * N + j] = e));
    const s = Math.abs(Z[i * 3]) + Math.abs(Z[i * 3 + 1]) + Math.abs(Z[i * 3 + 2]) || 1; let a = Z[i * 3] / s, b = Z[i * 3 + 1] / s;
    if (Z[i * 3 + 2] < 0) { const a0 = a; a = (1 - Math.abs(b)) * (a >= 0 ? 1 : -1); b = (1 - Math.abs(a0)) * (b >= 0 ? 1 : -1); }
    const na = Math.round((a * 0.5 + 0.5) * 30), nb = Math.round((b * 0.5 + 0.5) * 30), so = Math.round(Math.min(1, luz[i] / Math.max(1e-3, tope[i])) * 7);
    sale[6 * N + j] = na | (so << 5); sale[7 * N + j] = nb | (Math.max(0, Math.min(7, Math.round((F[i] - 0.25) * 4))) << 5); sale[8 * N + j] = tono(i);
    if (mats) { sale[9 * N + j] = H[i * 4]; sale[10 * N + j] = H[i * 4 + 1]; sale[11 * N + j] = Math.round(H[i * 4 + 2] * 255); }
  }
  let rad = 0; for (const i of sel) rad = Math.max(rad, Math.hypot(x(i), z(i)));
  const cab = { v: 1, tam: +(sep * es * 0.78).toFixed(5), dim: [tz.x * es, tz.y * es, tz.z * es].map((k) => +k.toFixed(3)), ancho: +(2 * rad).toFixed(3), huesos: mats?.huesos ?? 0, cuadros, dura: +dura.toFixed(3) };
  const texto = new TextEncoder().encode(JSON.stringify(cab)), medias = mats ? new Uint16Array(mats.length) : null;
  if (mats) for (let i = 0; i < mats.length; i++) medias[i] = THREE.DataUtils.toHalfFloat(mats[i]);
  const blob = new Blob([new Uint32Array([texto.length]), texto, pal, sale, ...(medias ? [medias] : [])]);
  const listo = new Uint8Array(await new Response(blob.stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  await fetch(`/sale/${id}`, { method: 'PUT', body: listo });
  mundo.traverse((o) => { if (o.isMesh) { [o.material].flat().forEach((m) => m.dispose()); o.geometry.dispose(); [antes.get(o)].flat().forEach((m) => { for (const k in m) if (m[k]?.isTexture) m[k].dispose(); m.dispose(); }); } });
  return `${id.padEnd(16)} ${(listo.length / 1024).toFixed(0)} KB  tam ${cab.tam}  ${cab.dim.join('×')}  ${NB} de ${n} visibles  ${mats ? `${cab.huesos} huesos × ${cuadros} cuadros, ${cab.dura} s  ` : ''}${((performance.now() - t0) / 1000).toFixed(1)} s`;
}

function visible(o) { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; }
function cajaDe(raiz) {
  const b = new THREE.Box3(), v = new THREE.Vector3();
  raiz.traverse((o) => {
    if (!o.isMesh || o.userData.fuera) return;
    const P = o.geometry.attributes.position, paso = Math.max(1, Math.floor(P.count / 20000));
    if (o.isSkinnedMesh) o.skeleton.update();
    for (let i = 0; i < P.count; i += paso) { if (o.isSkinnedMesh) o.getVertexPosition(i, v); else v.fromBufferAttribute(P, i); b.expandByPoint(v.applyMatrix4(o.matrixWorld)); }
  });
  return b;
}

/** 256 colores que mejor cubren los de la figura. */
function paleta(sel, R) {
  const cuenta = new Map();
  for (const i of sel) { const k = ((R[i * 3] >> 1) << 14) | ((R[i * 3 + 1] >> 1) << 7) | (R[i * 3 + 2] >> 1); cuenta.set(k, (cuenta.get(k) ?? 0) + 1); }
  const pts = [...cuenta].map(([k, n]) => [((k >> 14) & 127) * 2 + 1, ((k >> 7) & 127) * 2 + 1, (k & 127) * 2 + 1, n]);
  const caja = (l) => { let mejor = 0, eje = 0; for (let e = 0; e < 3; e++) { let a = 255, b = 0; for (const p of l) { if (p[e] < a) a = p[e]; if (p[e] > b) b = p[e]; } const w = (b - a) * [0.75, 1, 0.6][e]; if (w > mejor) { mejor = w; eje = e; } } let n = 0; for (const p of l) n += p[3]; return { l, eje, nota: mejor * n ** 0.35 }; };
  const cajas = [caja(pts)];
  while (cajas.length < 256) {
    let k = 0; for (let i = 1; i < cajas.length; i++) if (cajas[i].nota > cajas[k].nota) k = i;
    const q = cajas[k]; if (q.l.length < 2 || !q.nota) break;
    q.l.sort((a, b) => a[q.eje] - b[q.eje]);
    let tot = 0; for (const p of q.l) tot += p[3];
    let s = 0, m = 0; while (m < q.l.length - 1 && s < tot / 2) s += q.l[m++][3];
    m = Math.max(1, m);
    cajas[k] = caja(q.l.slice(0, m)); cajas.push(caja(q.l.slice(m)));
  }
  const p = new Uint8Array(768);
  cajas.forEach(({ l }, i) => { let n = 0; const s = [0, 0, 0]; for (const q of l) { n += q[3]; for (let e = 0; e < 3; e++) s[e] += q[e] * q[3]; } for (let e = 0; e < 3; e++) p[i * 3 + e] = s[e] / n; });
  return p;
}
