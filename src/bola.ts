// Tu bolita: la única que tiene color propio y la única que no es un punto sino una esfera.
import * as THREE from 'three';

export class Bola {
  malla: THREE.Mesh;
  halo: THREE.Mesh;
  pos = new THREE.Vector3(0, 9, 0);
  vel = new THREE.Vector3();
  r = 0.3;
  color = new THREE.Color();
  u = { uCol: { value: this.color }, uBrillo: { value: 1 }, uHalo: { value: 0 }, uSol: { value: 0 } };

  constructor() {
    this.malla = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: 'varying vec3 vN, vP; void main(){ vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: /* glsl */ `
        uniform vec3 uCol; uniform float uBrillo, uSol; varying vec3 vN, vP;
        float caja(vec2 p, vec2 b, float s) { vec2 d = abs(p) - b; return 1. - smoothstep(-s, s, max(d.x, d.y)); }
        void main() {
          vec3 n = normalize(vN), e = normalize(-vP), r = reflect(-e, n);
          float dif = dot(n, normalize(vec3(-.45, .7, .56))) * .5 + .5;
          // Paredes del estudio: claro arriba, y el propio color rebotando desde abajo.
          vec3 col = uCol * (.2 + .95 * dif * dif);
          col += uCol * uCol * .35 * pow(1. - max(0., dot(n, e)), 2.);
          float f = .04 + .96 * pow(1. - max(0., dot(n, e)), 5.);
          vec2 q = r.xy / (1.15 + r.z * .6);
          float luz = caja(q - vec2(-.5, .56), vec2(.17, .12), .035) * 1.1 + caja(q - vec2(.62, .1), vec2(.035, .34), .05) * .35;
          col += luz * uBrillo * (.55 + f);
          col += vec3(.55, .62, .8) * f * .35 * (r.y * .5 + .5) * uBrillo;
          col = mix(col, uCol * 1.12 + .12, uSol);
          gl_FragColor = vec4(pow(col, vec3(1. / 2.2)), 1.);
        }`,
    }));
    this.malla.frustumCulled = false;
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vU; void main(){ vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform vec3 uCol; uniform float uHalo; varying vec2 vU; void main(){ float r = length(vU); float a = pow(max(0., 1. - r), 3.2); gl_FragColor = vec4(pow(uCol, vec3(1./2.2)) * a * uHalo, 1.); }',
    }));
    this.halo.frustumCulled = false;
  }

  paso(dt: number, meta: THREE.Vector3, r: number, w: number, pegada: number) {
    // Resorte; con `pegada` = 1 va clavada al destino.
    const n = Math.max(1, Math.ceil(dt / 0.012));
    for (let i = 0; i < n; i++) {
      const h = dt / n;
      this.vel.addScaledVector(meta.clone().sub(this.pos), w * w * h).multiplyScalar(Math.exp(-1.5 * w * h));
      this.pos.addScaledVector(this.vel, h);
    }
    this.pos.lerp(meta, pegada);
    this.r += (r - this.r) * (1 - Math.exp(-dt * 9)) * (1 - pegada) + (r - this.r) * pegada;
    this.malla.position.copy(this.pos);
    this.malla.scale.setScalar(this.r);
    this.halo.position.copy(this.pos);
    this.halo.scale.setScalar(this.r * 13);
  }
}
