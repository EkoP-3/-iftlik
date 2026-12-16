import * as THREE from 'three';
import { timeUniform } from '../render/surfaces';
import { toon } from '../render/toon';

/**
 * Deniz: kıyıya yakın açık turkuaz, açıkta koyu mavi; kıyıda nefes alan köpük çizgisi,
 * yüzeyde yavaş kayan ışık pırıltıları. Adalar daire olarak verilir (merkez x, z ve kıyı yarıçapı).
 */
export const WATER_Y = -2.2;

/** Kumsalın suya değdiği yer: ada yarıçapı + BEACH_OUT (köpük burada). */
export const BEACH_OUT = 0.6;

export function buildWater(islands: { x: number; z: number; r: number }[], winter: boolean): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const isl = islands.map((i) => new THREE.Vector3(i.x, i.z, i.r));
  while (isl.length < 2) isl.push(new THREE.Vector3(9999, 9999, 1));
  const shallow = new THREE.Color(winter ? 0x9fdcea : 0x8eeaf0);
  const deep = new THREE.Color(winter ? 0x5aa9d6 : 0x41b6ea);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = timeUniform;
    shader.uniforms.uIsl = { value: isl };
    shader.uniforms.uShallow = { value: shallow };
    shader.uniforms.uDeep = { value: deep };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWXZ;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vWXZ = (modelMatrix * vec4(transformed, 1.0)).xz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vWXZ;
        uniform float uTime;
        uniform vec3 uIsl[2];
        uniform vec3 uShallow;
        uniform vec3 uDeep;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float d = 1e4;
        float ang = 0.0;
        for (int i = 0; i < 2; i++) {
          vec2 q = vWXZ - uIsl[i].xy;
          float di = length(q) - uIsl[i].z;
          if (di < d) { d = di; ang = atan(q.y, q.x); }
        }
        float t = uTime;
        // Derinlik rengi
        vec3 col = mix(uShallow, uDeep, smoothstep(0.0, 11.0, d));
        // Yavaş dalga bantları ve pırıltı
        float w1 = sin(vWXZ.x * 0.55 + t * 0.7) * sin(vWXZ.y * 0.47 - t * 0.55);
        float w2 = sin(vWXZ.x * 1.3 - vWXZ.y * 0.9 + t * 1.1);
        float glint = smoothstep(0.86, 0.98, w1 * 0.6 + w2 * 0.4);
        col += vec3(1.0) * glint * 0.22 * smoothstep(1.0, 3.0, d);
        col *= 0.96 + 0.04 * w1;
        // Kıyı köpüğü: kıyıya yapışık bant + içeri dışarı nefes alan ince çizgi
        float edge = d + 0.12 * sin(ang * 9.0 + t * 0.8);
        float hug = 1.0 - smoothstep(0.0, 0.35, edge);
        float wave = 0.55 + 0.35 * sin(t * 1.1);
        float line = 1.0 - smoothstep(0.0, 0.09, abs(edge - wave));
        line *= 1.0 - smoothstep(0.6, 1.0, wave - 0.2) * 0.4;
        float foam = max(hug, line * 0.8);
        col = mix(col, vec3(1.0), clamp(foam, 0.0, 1.0) * 0.85);
        diffuseColor.rgb = col;
      }`);
  };
  mat.customProgramCacheKey = () => 'water1';
  const water = new THREE.Mesh(new THREE.CircleGeometry(90, 64), mat);
  water.name = 'water';
  water.rotation.x = -Math.PI / 2;
  water.position.y = WATER_Y;
  return water;
}

/** Ada kenarında sudan yükselen kumsal halkası (torna profili). R: adanın üst yarıçapı. */
export function buildBeach(R: number): THREE.Mesh {
  // Dıştan içe, aşağıdan yukarı (torna yüzü dışa/yukarı baksın).
  const prof = [
    new THREE.Vector2(R + BEACH_OUT + 0.25, -2.32),
    new THREE.Vector2(R + 0.1, -2.02),
    new THREE.Vector2(R - 0.7, -1.75),
  ];
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), toon(0xf4dcab, { rim: 0, surf: 'sand' }));
  mesh.receiveShadow = true;
  return mesh;
}
