import * as THREE from 'three';
import { peekUniform } from './peek';
import { timeUniform } from './surfaces';

/**
 * Baca dumanı: birkaç dolgun, kabarık bulutçuk (hepsi tek çizim). Yükselirken büyür, rüzgârla yana kayar ve sonunda
 * saydamlaşmak yerine küçülerek dağılır (üst üste binen saydam kenar kalmaz); altı hafif gölgelidir. Oyuncunun önüne gelirse incelir.
 */
export interface SmokeOpts { rise?: number; size?: number; color?: number; count?: number; speed?: number; alpha?: number }

const quad = new THREE.PlaneGeometry(2, 2);

/** Beş düzensiz yuvarlağın birleşimi: kabarık bulut (içi eksi uzaklık). Eşit aralıklı dört yuvarlak uzaktan kare görünürdü. */
const PUFF = /* glsl */ `
float puff(vec2 q, float turn) {
  float d = length(q) - 0.60;
  for (int i = 0; i < 5; i++) {
    float a = float(i) * 1.2566 + 0.35 * sin(float(i) * 2.3 + turn) + turn;
    vec2 c = vec2(cos(a), sin(a)) * 0.46;
    float r = 0.31 + 0.09 * sin(float(i) * 1.9 + turn * 0.8);
    float k = length(q - c) - r;
    float h = clamp(0.5 + 0.5 * (d - k) / 0.18, 0.0, 1.0);
    d = mix(d, k, h) - 0.18 * h * (1.0 - h);
  }
  return d;
}`;

/**
 * Bulut örtüsü: bir yeri kapatan kabarık bulutlar (hepsi tek çizim). Uzaktakiler önce çizilir; kamera hep kuzeye baktığı
 * için sıra bir kez kurulur. `gone` 0'dan 1'e giderken bulutlar sırayla dışa süzülür, yükselir ve küçülür.
 */
export class CloudBank {
  readonly mesh: THREE.Mesh;
  private readonly gone = { value: 0 };

  constructor(center: THREE.Vector3, puffs: { x: number; y: number; z: number; size: number }[]) {
    const n = puffs.length, list = [...puffs].sort((a, b) => a.z - b.z);
    const g = new THREE.InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    g.setAttribute('at', new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap((p) => [p.x, p.y, p.z, p.size])), 4));
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => (i * 0.618) % 1), 1));
    g.instanceCount = n;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 16);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: timeUniform, uGone: this.gone }, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec4 at; attribute float seed;
        uniform float uTime, uGone;
        varying vec2 vQ; varying float vSeed, vK;
        void main() {
          float k = smoothstep(0.0, 1.0, uGone * 1.6 - seed * 0.6);
          vQ = position.xy; vSeed = seed; vK = k;
          vec3 c = at.xyz;
          c.xz *= 1.0 + k * 0.8;
          c.x += sin(uTime * 0.3 + seed * 30.0) * 0.4;
          c.y += k * 2.4 + sin(uTime * 0.5 + seed * 19.0) * 0.14;
          float s = at.w * (1.0 - k) * (1.0 + 0.03 * sin(uTime * 0.7 + seed * 11.0));
          vec4 mv = modelViewMatrix * vec4(c, 1.0);
          mv.xy += vec2(position.x * 1.25, position.y) * s; // enine yayvan
          gl_Position = projectionMatrix * mv;
          // Derinlik yarıçap kadar öne alınır: düz yüzey zemine gömülüp altı kesik görünmez.
          vec4 near = projectionMatrix * vec4(mv.xy, mv.z + s, 1.0);
          gl_Position.z = near.z / near.w * gl_Position.w;
        }`,
      fragmentShader: /* glsl */ `
        #include <common>
        varying vec2 vQ; varying float vSeed, vK;
        ${PUFF}
        void main() {
          float d = puff(vQ, vSeed * 40.0);
          float e = fwidth(d) * 1.5 + 0.03;
          float a = (1.0 - smoothstep(-e, e, d)) * (1.0 - vK * vK);
          if (a < 0.004) discard;
          // Tepesi aydınlık, altı ve kenarı mavimsi: üst üste binen bulutlar birbirinden ayrılır.
          float lit = vQ.y * 0.6 + 0.52 - 0.22 * smoothstep(-0.28, 0.0, d);
          vec3 col = mix(vec3(0.62, 0.74, 0.90), vec3(1.0, 0.995, 0.98), smoothstep(0.02, 0.62, lit));
          gl_FragColor = vec4(col, a);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.position.copy(center);
    this.mesh.renderOrder = 2;
    this.mesh.raycast = () => {};
  }

  set(gone: number): void {
    this.gone.value = gone;
    this.mesh.visible = gone < 1;
  }
}

export class Smoke {
  readonly mesh: THREE.Mesh;
  private readonly u: Record<string, THREE.IUniform>;
  private power = 1;

  constructor(at: THREE.Vector3 | [number, number, number], o: SmokeOpts = {}) {
    const n = o.count ?? 5;
    const g = new THREE.InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => i / n), 1));
    g.instanceCount = n;
    this.u = {
      uTime: timeUniform, uPeek: peekUniform,
      uRise: { value: o.rise ?? 2.2 }, uSize: { value: o.size ?? 0.42 }, uSpeed: { value: o.speed ?? 0.16 },
      uTint: { value: new THREE.Color(o.color ?? 0xffffff) }, uAlpha: { value: o.alpha ?? 0.94 }, uPower: { value: 1 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float uTime, uRise, uSize, uSpeed;
        varying vec2 vQ; varying float vT, vSeed; varying vec3 vW; varying vec2 vUp;
        void main() {
          float t = fract(uTime * uSpeed + seed);
          vT = t; vQ = position.xy; vSeed = seed;
          // Hızlı çıkar, yukarıda yavaşlar; rüzgâr doğuya iter.
          float y = uRise * (1.0 - pow(1.0 - t, 1.6));
          vec3 c = vec3(0.10 * sin(seed * 40.0 + uTime * 0.9) * t + 0.75 * t * t, y, -0.25 * t);
          float s = uSize * mix(0.35, 1.35, 1.0 - pow(1.0 - t, 2.2)) * (1.0 - smoothstep(0.5, 1.0, t)) * smoothstep(0.0, 0.06, t);
          vec4 w = modelMatrix * vec4(c, 1.0);
          vW = w.xyz;
          float a = seed * 6.28 + uTime * 0.25 * (mod(seed * 7.0, 2.0) < 1.0 ? 1.0 : -1.0);
          vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy;
          vUp = vec2(sin(a), cos(a)); // döndürülmüş yüzeyde yukarı yön
          vec4 mv = viewMatrix * w;
          mv.xy += q * s;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        #include <common>
        uniform vec3 uTint; uniform float uAlpha, uPower; uniform vec4 uPeek;
        varying vec2 vQ; varying float vT, vSeed; varying vec3 vW; varying vec2 vUp;
        ${PUFF}
        void main() {
          float d = puff(vQ, vSeed * 9.0);
          float e = fwidth(d) * 1.5 + 0.035;
          float body = 1.0 - smoothstep(-e, e, d);
          float fade = 1.0 - 0.45 * smoothstep(0.6, 1.0, vT);
          // Oyuncunun önündeki duman incelir.
          vec3 ax = uPeek.xyz - cameraPosition; float L = length(ax); ax /= L;
          vec3 v = vW - cameraPosition; float t = dot(v, ax);
          float near = (1.0 - smoothstep(1.2, 3.2, length(v - ax * t) * L / max(t, 0.1))) * step(t, L - 0.4);
          float a = body * fade * uAlpha * uPower * (1.0 - near * 0.85);
          if (a < 0.004) discard;
          float lit = dot(vQ, vUp) * 0.55 + 0.5 - 0.25 * smoothstep(-0.3, 0.0, d);
          vec3 col = uTint * mix(vec3(0.78, 0.83, 0.93), vec3(1.0), smoothstep(0.05, 0.55, lit));
          gl_FragColor = vec4(col, a);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = true;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.4, (o.rise ?? 2.2) / 2, 0), (o.rise ?? 2.2) / 2 + 1.2);
    this.mesh.position.set(...(Array.isArray(at) ? at : at.toArray() as [number, number, number]));
    this.mesh.renderOrder = 3;
    this.mesh.raycast = () => {};
  }

  /** Çalışırken tüter, durunca yavaşça kesilir. */
  update(on: boolean, dt: number): void {
    this.power += ((on ? 1 : 0) - this.power) * Math.min(1, dt * 2.5);
    this.u.uPower.value = this.power;
    this.mesh.visible = this.power > 0.02;
  }
}
