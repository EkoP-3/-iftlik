import * as THREE from 'three';
import { timeUniform } from './surfaces';

/**
 * Işık zerreleri (ateş böceği, kıvılcım, ışıkta uçan toz): yumuşak kenarlı ışık noktaları. Hepsi tek çizim; hareket
 * köşe gölgelendiricisindedir, kare başına iş yoktur.
 */
export interface Mote { at: [number, number, number]; /** Çevresinde dolandığı yarıçap ve hız (radyan/sn). */ around: number; speed: number }

const quad = new THREE.PlaneGeometry(2, 2);

export class Motes {
  readonly mesh: THREE.Mesh;
  private readonly size: { value: number };

  constructor(list: Mote[], color: number, size: number, opts: { twinkle?: number; alpha?: number } = {}) {
    const g = new THREE.InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    g.setAttribute('at', new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap((m, i) => [...m.at, (i * 2.399) % 6.283])), 4));
    g.setAttribute('go', new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap((m) => [m.around, m.speed])), 2));
    g.instanceCount = list.length;
    this.size = { value: size };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: timeUniform, uSize: this.size, uColor: { value: new THREE.Color(color) }, uTwinkle: { value: opts.twinkle ?? 0.5 }, uAlpha: { value: opts.alpha ?? 1 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec4 at; attribute vec2 go;
        uniform float uTime, uSize, uTwinkle;
        varying vec2 vQ; varying float vK;
        void main() {
          float a = at.w + uTime * go.y;
          vec3 c = at.xyz + vec3(cos(a) * go.x, sin(uTime * 0.9 + at.w * 3.0) * 0.22, sin(a) * go.x * 0.75);
          vK = 1.0 - uTwinkle * (0.5 + 0.5 * sin(uTime * 1.9 + at.w * 7.0));
          vQ = position.xy;
          vec4 mv = modelViewMatrix * vec4(c, 1.0);
          mv.xy += position.xy * uSize * (0.7 + 0.3 * vK);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uAlpha;
        varying vec2 vQ; varying float vK;
        void main() {
          float d = length(vQ);
          if (d > 1.0) discard;
          // Parlak çekirdek, çevresinde sönen hale.
          float glow = 0.9 * smoothstep(0.34, 0.18, d) + 0.42 * (1.0 - d) * (1.0 - d);
          gl_FragColor = vec4(mix(uColor, vec3(1.0), smoothstep(0.3, 0.0, d) * 0.7) * glow * vK * uAlpha, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.raycast = () => {};
  }

  setSize(s: number): void { this.size.value = s; }
}
