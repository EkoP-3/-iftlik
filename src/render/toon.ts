import * as THREE from 'three';

/** Ortak "yumuşak toon" materyali: yumuşak gölge basamakları + kenar (rim) ışığı. */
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

function addRim(mat: THREE.MeshToonMaterial, strength: number): void {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float rim = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
       outgoingLight += vec3(1.0, 0.97, 0.9) * pow(rim, 3.0) * ${strength.toFixed(2)};
       #include <opaque_fragment>`,
    );
  };
  mat.customProgramCacheKey = () => `rim${strength}`;
}

const cache = new Map<string, THREE.MeshToonMaterial>();

export function toon(color: number, opts: { vertexColors?: boolean; rim?: number; transparent?: boolean; opacity?: number } = {}): THREE.MeshToonMaterial {
  const rim = opts.rim ?? 0.35;
  const key = `${color}|${opts.vertexColors ? 1 : 0}|${rim}|${opts.opacity ?? 1}`;
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({
      color,
      gradientMap: gradientMap(),
      vertexColors: !!opts.vertexColors,
      transparent: !!opts.transparent || (opts.opacity ?? 1) < 1,
      opacity: opts.opacity ?? 1,
    });
    if (rim > 0) addRim(m, rim);
    cache.set(key, m);
  }
  return m;
}
