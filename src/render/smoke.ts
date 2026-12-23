import * as THREE from 'three';
import { peekUniform } from './peek';
import { timeUniform } from './surfaces';

/**
 * Baca dumanı: birkaç dolgun, kabarık bulutçuk (hepsi tek çizim). Yükselirken büyür, rüzgârla yana kayar ve sonunda
 * saydamlaşmak yerine küçülerek dağılır (üst üste binen saydam kenar kalmaz); altı hafif gölgelidir. Oyuncunun önüne gelirse incelir.
 */
export interface SmokeOpts { rise?: number; size?: number; color?: number; count?: number; speed?: number; alpha?: number }

const quad = new THREE.PlaneGeometry(2, 2);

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
        void main() {
          // Dört yuvarlağın birleşimi: kabarık bulut.
          float d = length(vQ) - 0.56;
          for (int i = 0; i < 4; i++) {
            float a = float(i) * 1.62 + vSeed * 9.0;
            vec2 c = vec2(cos(a), sin(a)) * 0.40;
            float r = 0.34 + 0.08 * sin(a * 3.0 + vSeed * 5.0);
            float k = length(vQ - c) - r;
            float h = clamp(0.5 + 0.5 * (d - k) / 0.18, 0.0, 1.0);
            d = mix(d, k, h) - 0.18 * h * (1.0 - h);
          }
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
