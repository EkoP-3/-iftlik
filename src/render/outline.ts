import * as THREE from 'three';

/**
 * Karakterlere ince kontur: arka yüz ekranda sabit piksel kalınlığında dışa itilip kendi renginin koyusuyla çizilir
 * ("ters kabuk"). Geometri asıl çizimle paylaşılır. Karaktere takan taraf: rig.ts (addOutlines) ve flock.ts.
 */
export const outlineUniforms = {
  uRes: { value: new THREE.Vector2(1280, 720) },
  uPx: { value: 1.6 },
};

/** Çizim tamponu boyutu değişince çağrılır (piksel kalınlığı ekran çözünürlüğünden hesaplanır). */
export function setOutlineResolution(renderer: THREE.WebGLRenderer): void {
  renderer.getDrawingBufferSize(outlineUniforms.uRes.value);
  outlineUniforms.uPx.value = 1.25 * renderer.getPixelRatio();
}

const vertexShader = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  #include <skinning_pars_vertex>
  uniform vec2 uRes;
  uniform float uPx;
  varying vec3 vCol;
  void main() {
    #include <skinbase_vertex>
    vec3 objectNormal = normal;
    vec3 transformed = position;
    #include <skinnormal_vertex>
    #include <skinning_vertex>
    vec4 pos = vec4(transformed, 1.0);
    vec3 nrm = objectNormal;
    #ifdef USE_INSTANCING
      pos = instanceMatrix * pos;
      nrm = mat3(instanceMatrix) * nrm;
    #endif
    vec4 mvPosition = modelViewMatrix * pos;
    vec4 clip = projectionMatrix * mvPosition;
    vec3 vn = normalize(normalMatrix * nrm);
    vec2 cn = (projectionMatrix * vec4(vn, 0.0)).xy;
    float len = length(cn);
    if (len > 1e-5) clip.xy += cn / len * uPx * 2.0 / uRes * clip.w;
    gl_Position = clip;
    #ifdef USE_COLOR
      vCol = color;
    #else
      vCol = vec3(0.6);
    #endif
    #include <fog_vertex>
  }
`;

const fragmentShader = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  varying vec3 vCol;
  void main() {
    // Kendi renginin koyusu, biraz sıcak kahveye çekilmiş (siyah çizgi yerine yumuşak hat).
    vec3 c = vCol * 0.3 + vec3(0.045, 0.025, 0.03);
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

let shared: THREE.ShaderMaterial | null = null;

export function outlineMaterial(): THREE.ShaderMaterial {
  if (shared) return shared;
  shared = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
    vertexShader,
    fragmentShader,
    side: THREE.BackSide,
    vertexColors: true,
    fog: true,
  });
  // Paylaşılan nesneler: UniformsUtils.merge kopyaladığı için çözünürlüğü sonradan bağla.
  Object.assign(shared.uniforms, outlineUniforms);
  return shared;
}
