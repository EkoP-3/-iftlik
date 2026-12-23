import * as THREE from 'three';
import { NOISE } from './surfaces';
import { GRADE, toon } from './toon';

/**
 * Ada zemini. Çimen: iri açık/koyu ve sarı/yeşil lekeler, seyrek yoncalık; doku tekrarını örter.
 * Kış: rüzgârın yığdığı alçak kar tümsekleri (ışık yanı parlak, gölge yanı mavi), pırıltı ve kıyıda ince buz.
 * Ayrıntı dünya koordinatından hesaplanır, ek doku ve üçgen yoktur.
 */
const cache = new Map<string, THREE.MeshToonMaterial>();

export function groundToon(color: number, winter: boolean, warm = 0): THREE.MeshToonMaterial {
  const key = `${color}|${winter}|${warm}`;
  let m = cache.get(key);
  if (m) return m;
  // Ayrı nesne: ortak önbellekteki materyale dokunma.
  m = toon(color, winter ? { rim: 0 } : { rim: 0.06, surf: 'grass' }).clone();
  const base = toon(color, winter ? { rim: 0 } : { rim: 0.06, surf: 'grass' });
  const before = base.onBeforeCompile;
  m.onBeforeCompile = (shader, r) => {
    before.call(base, shader, r);
    if (winter) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vSWPos;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvSWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${NOISE}
          varying vec3 vSWPos;
          float snowH(vec2 p) {
            // Rüzgâr yönünde uzamış tümsekler + küçük dalgalar
            vec2 q = mat2(0.86, 0.5, -0.5, 0.86) * p;
            return wnoise(q * vec2(0.30, 0.52)) * 0.62 + wnoise(q * vec2(0.85, 1.35) + 7.3) * 0.26 + wnoise(p * 3.4) * 0.05;
          }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float sh0 = snowH(vSWPos.xz);
          {
            float hollow = 1.0 - smoothstep(0.24, 0.62, sh0);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.79, 0.88, 1.03), hollow * 0.75);
            // Pırıltı: tek tük parlayan taneler
            vec2 g = floor(vSWPos.xz * 7.0), gf = fract(vSWPos.xz * 7.0) - 0.5;
            float s = whash(g + 3.1);
            diffuseColor.rgb += step(0.975, s) * (1.0 - smoothstep(0.10, 0.24, length(gf))) * 0.3 * smoothstep(0.3, 0.6, sh0);
          }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          {
            float e = 0.16;
            vec2 gr = vec2(snowH(vSWPos.xz + vec2(e, 0.0)) - sh0, snowH(vSWPos.xz + vec2(0.0, e)) - sh0) / e;
            normal = normalize(normal + (viewMatrix * vec4(-gr.x, 0.0, -gr.y, 0.0)).xyz * 1.15);
          }`);
    } else {
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
          {
            float big = wnoise(vSWPos.xz * 0.16 + 4.7);
            float midN = wnoise(vSWPos.xz * 0.47 + 11.0);
            vec3 sunny = diffuseColor.rgb * vec3(${(1.06 + warm * 0.04).toFixed(3)}, 1.03, 0.95);
            vec3 cool = diffuseColor.rgb * vec3(${(0.87 + warm * 0.07).toFixed(3)}, 0.95, 0.97);
            diffuseColor.rgb = mix(cool, sunny, smoothstep(0.28, 0.74, big * 0.65 + midN * 0.35));
          }`);
    }
  };
  m.customProgramCacheKey = () => `zemin|${winter}|${warm}|${GRADE.length}`;
  cache.set(key, m);
  return m;
}
