/**
 * Mevsim görünümü: dünya kurulmadan önce seçilir (çim, yaprak, çiçek renkleri) ve
 * mevsime göre yağan kar / yaprak / çiçek yaprağı parçacıkları.
 */
import * as THREE from 'three';
import { SEASONS, type SeasonDef } from '../data/seasons';
import { timeUniform } from '../render/surfaces';
import { setSnow } from '../render/toon';

let look: SeasonDef = SEASONS.summer;

export function setSeasonLook(def: SeasonDef): void {
  look = def;
  setSnow(def.id === 'winter');
}
export const seasonLook = (): SeasonDef => look;
export const leafColors = (): number[] => look.leaves;

/**
 * Oyuncunun çevresinde yavaşça yağan parçacıklar (kış: yumuşak kar tanesi, sonbahar: dönen yaprak, ilkbahar: çiçek
 * yaprağı). Taneler dünyaya sabittir (oyuncu yürüyünce onunla kaymaz) ve bütün hareket ekran kartında hesaplanır.
 */
export class Weather {
  readonly points: THREE.Points;
  private readonly center = { value: new THREE.Vector3() };

  constructor(color: number, n = 240) {
    const snow = color === 0xffffff;
    const seed = new Float32Array(n * 3).map(() => Math.random());
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: timeUniform, uC: this.center, uColor: { value: new THREE.Color(color) }, uPx: { value: 1 } },
      defines: snow ? { SNOW: '' } : {},
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        uniform float uTime, uPx; uniform vec3 uC;
        varying float vA, vRot, vTone;
        const vec3 BOX = vec3(24.0, 11.0, 24.0);
        void main() {
          vec3 s = position;
          float k = fract(s.x * 7.13 + s.y * 3.7);
          // Düşüş ve savrulma; kutu dünyada sabit, oyuncunun çevresine sarılır.
          vec3 p = s * BOX;
          p.y -= uTime * mix(${snow ? '0.55, 1.15' : '0.5, 0.95'}, k);
          p.x += uTime * 0.28 + sin(uTime * (0.5 + k * 0.7) + s.z * 40.0) * ${snow ? '0.45' : '0.8'};
          p.z += cos(uTime * (0.4 + k * 0.5) + s.x * 40.0) * 0.4;
          vec3 o = vec3(uC.x, 5.5, uC.z) - BOX * 0.5;
          p = mod(p - o, BOX) + o;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uPx * mix(${snow ? '0.08, 0.16' : '0.18, 0.28'}, k) / -mv.z;
          vA = smoothstep(0.0, 0.9, p.y) * (1.0 - smoothstep(8.5, 10.8, p.y));
          vRot = uTime * mix(-1.6, 1.6, k) + s.y * 20.0;
          vTone = k;
        }`,
      fragmentShader: /* glsl */ `
        #include <common>
        uniform vec3 uColor; varying float vA, vRot, vTone;
        void main() {
          vec2 q = gl_PointCoord * 2.0 - 1.0;
          #ifdef SNOW
            float a = (1.0 - smoothstep(0.35, 1.0, length(q))) * 0.95;
            vec3 c = uColor;
          #else
            float cs = cos(vRot), sn = sin(vRot);
            q = mat2(cs, sn, -sn, cs) * q;
            // Yana döndükçe daralan yaprak: badem biçimi, ortada damar
            q.x /= 0.35 + 0.65 * abs(sin(vRot * 0.7 + vTone * 6.0));
            float w = 0.52 * (1.0 - q.y * q.y);
            float a = smoothstep(0.0, 0.10, w - abs(q.x));
            vec3 c = uColor * mix(0.82, 1.14, vTone) * (0.9 + 0.1 * smoothstep(0.02, 0.10, abs(q.x)));
          #endif
          if (a * vA < 0.01) discard;
          gl_FragColor = vec4(c, a * vA);
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
    const size = new THREE.Vector2();
    this.points.onBeforeRender = (r, _s, cam) => {
      m.uniforms.uPx.value = r.getDrawingBufferSize(size).y / (2 * Math.tan(THREE.MathUtils.degToRad((cam as THREE.PerspectiveCamera).fov) / 2));
    };
  }

  update(_dt: number, center: THREE.Vector3, _t: number): void {
    this.center.value.copy(center);
  }
}
