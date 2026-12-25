// Prepara los modelos 3D: los endereza, los aligera, pasa la textura y la sombra
// ambiental a los vértices y los comprime. Uso: npm run modelos [-- id id2]
// Los originales van en modelos/ (no se publican). De dónde sale cada uno: README.md.
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import draco from 'draco3dgltf';
import sharp from 'sharp';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { mkdirSync, statSync } from 'node:fs';

const LISTA = {
  mamut: { de: 'mam/mammoth.glb', giro: [-90, 0, 0], tris: 60000 },
  astronauta: { de: 'nasa/astronaut.glb', giro: [0, 0, 0], tris: 60000 },
  busto: { de: 'marble_bust_01/marble_bust_01.gltf', giro: [0, 0, 0], tris: 30000 },
  caballo: { de: 'horse_statue_01/horse_statue_01.gltf', giro: [0, 0, 0], tris: 30000 },
  gato: { de: 'concrete_cat_statue/concrete_cat_statue.gltf', giro: [0, 0, 0], tris: 30000 },
  ballena: { de: 'bronze_whale_statue/bronze_whale_statue.gltf', giro: [0, 0, 0], tris: 30000 },
};

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco.createDecoderModule(),
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': MeshoptEncoder,
});
mkdirSync('public/modelos', { recursive: true });

const pedidos = process.argv.slice(2);
await Promise.all(Object.entries(LISTA).filter(([id]) => !pedidos.length || pedidos.includes(id)).map(([id, o]) => procesa(id, o)));

async function procesa(id, { de, giro, tris }) {
  const doc = await io.read(`modelos/${de}`);
  const pos = [], col = [], idx = [];
  const enderezar = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...giro.map(THREE.MathUtils.degToRad)));
  const v = new THREE.Vector3();

  for (const nodo of doc.getRoot().listNodes()) {
    const malla = nodo.getMesh();
    if (!malla) continue;
    const m = new THREE.Matrix4().fromArray(nodo.getWorldMatrix()).premultiply(enderezar);
    for (const p of malla.listPrimitives()) {
      const P = p.getAttribute('POSITION'), UV = p.getAttribute('TEXCOORD_0'), C = p.getAttribute('COLOR_0'), I = p.getIndices();
      const mat = p.getMaterial();
      const f = mat ? mat.getBaseColorFactor() : [1, 1, 1, 1];
      const img = mat?.getBaseColorTexture()?.getImage();
      const tex = img && UV ? await sharp(Buffer.from(img)).resize(1024, 1024, { fit: 'fill' }).removeAlpha().raw().toBuffer() : null;
      const base = pos.length / 3, a = [], uv = [], c = [];
      for (let i = 0; i < P.getCount(); i++) {
        v.fromArray(P.getElement(i, a)).applyMatrix4(m);
        pos.push(v.x, v.y, v.z);
        let r = srgb(f[0]), g = srgb(f[1]), b = srgb(f[2]);
        if (tex) {
          UV.getElement(i, uv);
          const x = Math.floor((uv[0] - Math.floor(uv[0])) * 1023), y = Math.floor((uv[1] - Math.floor(uv[1])) * 1023), k = (y * 1024 + x) * 3;
          r *= tex[k] / 255; g *= tex[k + 1] / 255; b *= tex[k + 2] / 255;
        }
        if (C) { C.getElement(i, c); r *= srgb(c[0]); g *= srgb(c[1]); b *= srgb(c[2]); }
        col.push(r, g, b);
      }
      const n = I ? I.getCount() : P.getCount();
      const al_reves = m.determinant() < 0;
      for (let i = 0; i < n; i += 3) {
        const t = [0, 1, 2].map((k) => base + (I ? I.getScalar(i + k) : i + k));
        if (al_reves) t.reverse();
        idx.push(...t);
      }
    }
  }

  // Junta los vértices que coinciden (las costuras de la textura) y promedia su color.
  const caja = new THREE.Box3().setFromArray(pos), tam = caja.getSize(new THREE.Vector3()), centro = caja.getCenter(new THREE.Vector3());
  const escala = 1 / Math.max(tam.x, tam.y, tam.z);
  const mapa = new Map(), destino = new Uint32Array(pos.length / 3), P2 = [], C2 = [], cuenta = [];
  for (let i = 0; i < destino.length; i++) {
    const x = (pos[i * 3] - centro.x) * escala, y = (pos[i * 3 + 1] - centro.y) * escala, z = (pos[i * 3 + 2] - centro.z) * escala;
    const k = `${Math.round(x * 2e4)},${Math.round(y * 2e4)},${Math.round(z * 2e4)}`;
    let j = mapa.get(k);
    if (j === undefined) { j = cuenta.length; mapa.set(k, j); P2.push(x, y, z); C2.push(0, 0, 0); cuenta.push(0); }
    destino[i] = j; cuenta[j]++;
    for (let c = 0; c < 3; c++) C2[j * 3 + c] += col[i * 3 + c];
  }
  for (let j = 0; j < cuenta.length; j++) for (let c = 0; c < 3; c++) C2[j * 3 + c] /= cuenta[j];
  let I2 = [];
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [destino[idx[i]], destino[idx[i + 1]], destino[idx[i + 2]]];
    if (a !== b && b !== c && a !== c) I2.push(a, b, c);
  }
  const P2f = new Float32Array(P2);
  let I2u = new Uint32Array(I2);
  if (I2u.length / 3 > tris) [I2u] = MeshoptSimplifier.simplify(I2u, P2f, 3, tris * 3, 0.02, []);

  // Compacta.
  const nuevo = new Int32Array(P2f.length / 3).fill(-1), P3 = [], C3 = [];
  const I3 = new Uint32Array(I2u.length);
  for (let i = 0; i < I2u.length; i++) {
    const a = I2u[i];
    if (nuevo[a] < 0) { nuevo[a] = P3.length / 3; P3.push(P2f[a * 3], P2f[a * 3 + 1], P2f[a * 3 + 2]); C3.push(C2[a * 3], C2[a * 3 + 1], C2[a * 3 + 2]); }
    I3[i] = nuevo[a];
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P3), 3));
  geo.setIndex(new THREE.BufferAttribute(I3, 1));
  geo.computeVertexNormals();
  const N = geo.attributes.normal.array;

  // Sombra ambiental: cuántos rayos salen libres de cada vértice.
  const bvh = new MeshBVH(geo), rayo = new THREE.Ray(), n = new THREE.Vector3(), d = new THREE.Vector3(), nV = P3.length / 3;
  const C4 = new Uint8Array(nV * 4), RAYOS = 40;
  for (let i = 0; i < nV; i++) {
    n.set(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
    rayo.origin.set(P3[i * 3], P3[i * 3 + 1], P3[i * 3 + 2]).addScaledVector(n, 0.004);
    let libre = 0;
    for (let k = 0; k < RAYOS; k++) {
      const z = 1 - (2 * (k + 0.5)) / RAYOS, w = k * 2.399963 + i * 0.7, s = Math.sqrt(1 - z * z);
      rayo.direction.copy(d.set(s * Math.cos(w), z, s * Math.sin(w)).add(n).normalize());
      const t = bvh.raycastFirst(rayo, THREE.DoubleSide);
      libre += t && t.distance < 0.4 ? Math.min(1, (t.distance / 0.4) ** 1.5) : 1;
    }
    for (let c = 0; c < 3; c++) C4[i * 4 + c] = Math.round(Math.min(1, C3[i * 3 + c]) * 255);
    C4[i * 4 + 3] = Math.round((libre / RAYOS) * 255);
  }

  const sale = new Document(), buf = sale.createBuffer();
  const prim = sale.createPrimitive()
    .setIndices(sale.createAccessor().setType('SCALAR').setArray(I3).setBuffer(buf))
    .setAttribute('POSITION', sale.createAccessor().setType('VEC3').setArray(new Float32Array(P3)).setBuffer(buf))
    .setAttribute('NORMAL', sale.createAccessor().setType('VEC3').setArray(new Float32Array(N)).setBuffer(buf))
    .setAttribute('COLOR_0', sale.createAccessor().setType('VEC4').setArray(C4).setNormalized(true).setBuffer(buf));
  sale.createScene().addChild(sale.createNode(id).setMesh(sale.createMesh(id).addPrimitive(prim)));
  await sale.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8 }));
  sale.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const out = `public/modelos/${id}.glb`;
  await io.write(out, sale);
  console.log(id.padEnd(12), `${idx.length / 3} → ${I3.length / 3} triángulos`, `${(statSync(out).size / 1024).toFixed(0)} KB`, tam.toArray().map((x) => +(x * escala).toFixed(2)));
}

function srgb(x) { return x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055; }
