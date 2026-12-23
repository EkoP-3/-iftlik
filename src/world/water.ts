import * as THREE from 'three';
import { NOISE, surfUniforms, timeUniform } from '../render/surfaces';
import { toon } from '../render/toon';

/**
 * Deniz: kıyıda ıslak kum, sığda ışık ağı oynaşan turkuaz, açıkta dalga sırtlı mavi; düzensiz, nefes alan köpük.
 * Kışın kıyı yakınında birkaç buz parçası yüzer (buildFloes). Adalar daire olarak verilir (merkez x, z ve kıyı yarıçapı).
 */
export const WATER_Y = -2.2;

/** Kumsalın suya değdiği yer: ada yarıçapı + BEACH_OUT (köpük burada). */
export const BEACH_OUT = 0.6;

export function buildWater(islands: { x: number; z: number; r: number }[], winter: boolean): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const isl = islands.map((i) => new THREE.Vector3(i.x, i.z, i.r));
  while (isl.length < 2) isl.push(new THREE.Vector3(9999, 9999, 1));
  const shallow = new THREE.Color(winter ? 0x9fdcea : 0x86e6ea);
  const deep = new THREE.Color(winter ? 0x5aa9d6 : 0x41b6ea);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = timeUniform;
    shader.uniforms.uSurfOn = surfUniforms.uSurfOn;
    shader.uniforms.uIsl = { value: isl };
    shader.uniforms.uShallow = { value: shallow };
    shader.uniforms.uDeep = { value: deep };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWXZ;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vWXZ = (modelMatrix * vec4(transformed, 1.0)).xz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        ${NOISE}
        varying vec2 vWXZ;
        uniform float uTime, uSurfOn;
        uniform vec3 uIsl[2];
        uniform vec3 uShallow;
        uniform vec3 uDeep;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float d = min(length(vWXZ - uIsl[0].xy) - uIsl[0].z, length(vWXZ - uIsl[1].xy) - uIsl[1].z);
        float t = uTime;
        // Derinlik: ıslak kum → turkuaz → açık deniz; sınırları iri lekelerle dalgalı
        float big = wnoise(vWXZ * 0.16 + vec2(t * 0.02, 3.0));
        float dd = d + (big - 0.5) * 3.2;
        vec3 col = mix(uShallow, uDeep, smoothstep(0.6, 12.0, dd));
        col = mix(vec3(${winter ? '0.72, 0.86, 0.90' : '0.93, 0.90, 0.66'}), col, smoothstep(-0.2, 1.7, d));
        // Sığ suda oynaşan ışık ağı
        float shallowK = 1.0 - smoothstep(1.5, 9.0, dd);
        if (shallowK > 0.01 && uSurfOn > 0.5) {
          // İki en yakın hücre merkezinin farkı: ince, titreşen ağ çizgileri
          vec2 q = vWXZ * 0.62 + vec2(sin(vWXZ.y * 0.7 + t * 0.4), cos(vWXZ.x * 0.6 - t * 0.35)) * 0.16;
          vec2 qi = floor(q), qf = fract(q);
          float f1 = 9.0, f2 = 9.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 g = vec2(float(x), float(y));
            float h = whash(qi + g);
            vec2 o = g + 0.5 + 0.38 * vec2(sin(t * 0.55 + h * 6.28), cos(t * 0.47 + h * 17.0)) - qf;
            float l = dot(o, o);
            if (l < f1) { f2 = f1; f1 = l; } else if (l < f2) f2 = l;
          }
          float e = sqrt(f2) - sqrt(f1);
          float net = 1.0 - smoothstep(0.02, 0.15, e);
          col += vec3(0.15, 0.16, 0.12) * net * (0.45 + 0.55 * big) * shallowK * smoothstep(0.3, 1.3, d);
        }
        // Açıkta yatay dalga sırtları ve pırıltı
        vec2 wq = vec2(vWXZ.x * 0.32, vWXZ.y * 1.35 + sin(vWXZ.x * 0.5 + t * 0.4) * 0.35);
        float crest = wnoise(wq + vec2(t * 0.10, -t * 0.22));
        float gate = smoothstep(0.5, 0.75, wnoise(vWXZ * 0.21 - t * 0.03));
        col += vec3(0.13) * smoothstep(0.76, 0.86, crest) * gate * smoothstep(1.5, 4.0, d);
        col *= 0.97 + 0.05 * wnoise(wq * 0.7 - t * 0.06);
        // Kıyı köpüğü: kenarı düzensiz bant + içeri dışarı nefes alan, yer yer kopan çizgi
        float rag = wnoise(vWXZ * 1.15 + vec2(t * 0.10, t * 0.07)) * 0.62 + wnoise(vWXZ * 3.1 - t * 0.12) * 0.38;
        float hug = 1.0 - smoothstep(0.02, 0.16, d - 0.12 - rag * 0.34 - 0.10 * sin(t * 1.1));
        float wave = 0.95 + 0.38 * sin(t * 0.75 + big * 5.0) + (rag - 0.5) * 0.55;
        float line = (1.0 - smoothstep(0.03, 0.12, abs(d - wave))) * smoothstep(0.34, 0.52, rag + 0.12);
        float foam = max(hug, line * 0.75);
        col = mix(col, vec3(1.0), clamp(foam, 0.0, 1.0) * 0.9);
        diffuseColor.rgb = col;
      }`);
  };
  mat.customProgramCacheKey = () => `deniz|${winter}`;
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
  const g = new THREE.LatheGeometry(prof, 64);
  // Kış: kar kumsalın üst kenarında kalır, suya yakın ıslak kum açıktadır (roof: 1 = kar tutmaz).
  const at = g.getAttribute('position'), dry = new Float32Array(at.count);
  for (let i = 0; i < at.count; i++) dry[i] = THREE.MathUtils.smoothstep(Math.hypot(at.getX(i), at.getZ(i)), R - 0.55, R + 0.1) * 0.85;
  g.setAttribute('roof', new THREE.BufferAttribute(dry, 1));
  const mesh = new THREE.Mesh(g, toon(0xf4dcab, { rim: 0, surf: 'sand', world: true, snow: 0.95 }));
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Kışın kıyı açığında yüzen buz parçaları: birkaç küme, her biri yuvarlatılmış düzensiz levha; suya değen kenarı
 * açık turkuaz, üstü karlı. Hepsi tek çizim, ağır ağır salınır.
 */
export function buildFloes(islands: { x: number; z: number; r: number }[], clear: (x: number, z: number) => boolean): THREE.Mesh {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], sway: number[] = [];
  const top = new THREE.Color(0xfbfdff), bevel = new THREE.Color(0xdcf0fb), side = new THREE.Color(0xa6d8ee), wet = new THREE.Color(0xc4f0f4);
  let s = 77;
  const r = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const floe = (cx: number, cz: number, R: number, h: number) => {
    const n = 11, ph = r() * 6.28, turn = r() * 6.28;
    // Köşeleri kırık, kenarı yumuşak çokgen
    const edge = Array.from({ length: n }, (_, i) => {
      const a = turn + (i / n) * Math.PI * 2;
      const q = R * (0.86 + 0.12 * Math.sin(a * 2 + ph) + 0.10 * Math.sin(a * 3 + ph * 2) + (r() - 0.5) * 0.08);
      return [Math.cos(a) * q * 1.18, Math.sin(a) * q] as const;
    });
    // Halkalar: suyun üstündeki ıslak kenar, yan yüz, pah, üst
    const rings: [k: number, y: number, c: THREE.Color, up: number][] = [[1.16, 0.012, wet, 1], [1.0, 0.016, wet, 1], [1.0, 0.02, side, 0.1], [0.97, h * 0.8, side, 0.25], [0.88, h, bevel, 0.8], [0.6, h + 0.015, top, 1], [0, h + 0.03, top, 1]];
    const at = (ring: number, i: number) => { const [k, y, c, up] = rings[ring], [x, z] = edge[i % n]; const l = Math.hypot(x, z); return { p: [cx + x * k, y, cz + z * k], n: [(x / l) * (1 - up), up, (z / l) * (1 - up)], c }; };
    const phase = r() * 6.28;
    for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) {
      const A = at(j, i), B = at(j, i + 1), C = at(j + 1, i), D = at(j + 1, i + 1);
      for (const v of [A, C, B, B, C, D]) { pos.push(...v.p); nor.push(...v.n); col.push(v.c.r, v.c.g, v.c.b); sway.push(phase); }
    }
  };
  islands.forEach((isl, k) => {
    const groups = k === 0 ? 9 : 6;
    for (let g = 0; g < groups; g++) {
      const a = (g / groups) * Math.PI * 2 + r() * 0.35, d = isl.r + 1.9 + r() * 1.2;
      const x = isl.x + Math.cos(a) * d, z = isl.z + Math.sin(a) * d;
      if (!clear(x, z)) continue;
      const R = 0.62 + r() * 0.4;
      floe(x, z, R, 0.17);
      // Yanında bir iki kırık parça
      const m = 1 + Math.floor(r() * 2);
      for (let i = 0; i < m; i++) { const b = a + (r() - 0.5) * 2.4 + (i ? 1.6 : -1.2), q = R * 1.25 + 0.36; floe(x + Math.cos(b) * q * 1.1, z + Math.sin(b) * q, 0.2 + r() * 0.16, 0.11); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('sway', new THREE.Float32BufferAttribute(sway, 1));
  const shared = toon(0xffffff, { vertexColors: true, rim: 0 }), mat = shared.clone(); // toon ortaktır, kopyası değiştirilir
  mat.onBeforeCompile = (sh, renderer) => {
    shared.onBeforeCompile.call(mat, sh, renderer);
    sh.uniforms.uDrift = timeUniform;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float sway;\nuniform float uDrift;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.y += 0.022 * sin(uDrift * 0.9 + sway) - 0.01;
        transformed.xz += 0.07 * vec2(sin(uDrift * 0.23 + sway), cos(uDrift * 0.19 + sway * 1.7));`);
  };
  mat.customProgramCacheKey = () => `${shared.customProgramCacheKey()}|buz`;
  const m = new THREE.Mesh(g, mat);
  m.position.y = WATER_Y;
  m.receiveShadow = true;
  m.raycast = () => {};
  return m;
}
