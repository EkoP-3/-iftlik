import * as THREE from 'three';
import {
  SURF, SURF_FRAG_BODY, SURF_FRAG_DECL, SURF_VERT_BODY, SURF_VERT_DECL, surfUniforms, timeUniform, type SurfKind,
} from './surfaces';

/** Ortak "yumuşak toon" materyali: yumuşak gölge basamakları + kenar (rim) ışığı + yüzey ayrıntısı + rüzgâr. */
let gradient: THREE.DataTexture | null = null;

function gradientMap(): THREE.DataTexture {
  if (gradient) return gradient;
  const tones = [120, 165, 215, 240, 255];
  const data = new Uint8Array(tones.length * 4);
  tones.forEach((v, i) => data.set([v, v, v, 255], i * 4));
  gradient = new THREE.DataTexture(data, tones.length, 1, THREE.RGBAFormat);
  gradient.minFilter = THREE.LinearFilter;
  gradient.magFilter = THREE.LinearFilter;
  gradient.generateMipmaps = false;
  gradient.needsUpdate = true;
  return gradient;
}

export interface ToonOpts {
  vertexColors?: boolean;
  rim?: number;
  transparent?: boolean;
  opacity?: number;
  /** Tek renkli materyalde sabit yüzey dokusu (köşe renkli materyaller köşedeki `surf` özelliğini okur). */
  surf?: SurfKind;
  /** Rüzgârda salınım: yükseklikle (y²) artan yana kayma genliği. */
  sway?: number;
  /** Salınımda yerel y'ye eklenen taban (gövdesi ayrı duran taç gibi parçalar için). */
  swayBase?: number;
}

/** Materyali derlemeden önce shader'a rim, yüzey ve rüzgâr kodunu ekler. */
function extend(mat: THREE.MeshToonMaterial, rim: number, surfMode: string, sway: number, swayBase: number): void {
  const useSurf = surfMode !== 'off';
  mat.onBeforeCompile = (shader) => {
    if (useSurf) {
      Object.assign(shader.uniforms, surfUniforms);
      shader.defines = shader.defines ?? {};
      if (surfMode === 'attr') shader.defines.SURF_ATTR = '';
      else shader.defines.SURF_CONST = surfMode;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${SURF_VERT_DECL}`)
        .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\n${SURF_VERT_BODY}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${SURF_FRAG_DECL}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${SURF_FRAG_BODY}`);
    }
    if (sway > 0) {
      shader.uniforms.uTime = timeUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec4 swp = vec4(0.0, 0.0, 0.0, 1.0);
          #ifdef USE_INSTANCING
            swp = instanceMatrix * swp;
          #endif
          swp = modelMatrix * swp;
          float sh = max(transformed.y + ${swayBase.toFixed(2)}, 0.0);
          float sph = uTime * 1.7 + swp.x * 0.37 + swp.z * 0.29;
          float sa = ${sway.toFixed(3)} * sh * sh;
          transformed.x += sin(sph) * sa;
          transformed.z += cos(sph * 0.83 + 1.3) * sa * 0.6;
        }`);
    }
    if (rim > 0) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `float rim = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
         outgoingLight += vec3(1.0, 0.97, 0.9) * pow(rim, 3.0) * ${rim.toFixed(2)};
         #include <opaque_fragment>`,
      );
    }
  };
  mat.customProgramCacheKey = () => `rim${rim}|s${surfMode}|w${sway}|b${swayBase}`;
}

const cache = new Map<string, THREE.MeshToonMaterial>();

export function toon(color: number, opts: ToonOpts = {}): THREE.MeshToonMaterial {
  const rim = opts.rim ?? 0.35;
  const sway = opts.sway ?? 0;
  const swayBase = opts.swayBase ?? 0;
  const surfMode = opts.surf ? String(SURF[opts.surf]) : opts.vertexColors ? 'attr' : 'off';
  const key = `${color}|${opts.vertexColors ? 1 : 0}|${rim}|${opts.opacity ?? 1}|${surfMode}|${sway}|${swayBase}`;
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({
      color,
      gradientMap: gradientMap(),
      vertexColors: !!opts.vertexColors,
      transparent: !!opts.transparent || (opts.opacity ?? 1) < 1,
      opacity: opts.opacity ?? 1,
    });
    if (rim > 0 || surfMode !== 'off' || sway > 0) extend(m, rim, surfMode, sway, swayBase);
    cache.set(key, m);
  }
  return m;
}
