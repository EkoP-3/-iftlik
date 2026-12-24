import * as THREE from 'three';
import grassUrl from '../assets/tex/grass.jpg';
import soilUrl from '../assets/tex/soil.jpg';
import stoneUrl from '../assets/tex/stone.jpg';
import woodUrl from '../assets/tex/wood.jpg';
import sandUrl from '../assets/tex/sand.jpg';

/**
 * Yüzey ayrıntıları: Higgsfield ile üretilen döşenebilir dokulardan çıkarılmış gri "ayrıntı haritaları".
 * Renk vermezler; nesnenin kendi rengini (mevsim tonları dahil) koruyup ışık ayrıntısı eklerler.
 * UV gerekmez: doku dünya koordinatından üç yönlü (triplanar) okunur.
 *
 * Köşe başına `surf` özelliği (0 = yok) hangi dokunun kullanılacağını söyler; tek renkli
 * materyallerde sabit verilir (ör. ada çimi).
 */
export const SURF = { none: 0, wood: 1, stone: 2, soil: 3, grass: 4, sand: 5 } as const;
export type SurfKind = Exclude<keyof typeof SURF, 'none'>;

const loader = new THREE.TextureLoader();
function detailTex(url: string): Promise<THREE.Texture> {
  if (typeof document === 'undefined') return Promise.resolve(blank()); // birim testi
  return new Promise((resolve) => {
    loader.load(url, (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.NoColorSpace; // veri dokusu: 0..255 → 0..2 çarpan
      // Yalnızca ayrıntı haritası: mip'ler arası geçiş görünmez, yarı maliyetli filtre yeterli.
      t.minFilter = THREE.LinearMipmapNearestFilter;
      t.anisotropy = 2;
      t.needsUpdate = true;
      resolve(t);
    }, undefined, () => resolve(blank()));
  });
}

function blank(): THREE.Texture {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

/** Bütün materyallerin paylaştığı uniform nesneleri (tek yerden güncellenir). */
export const surfUniforms = {
  uSurfOn: { value: 0 },
  uTexWood: { value: blank() },
  uTexStone: { value: blank() },
  uTexSoil: { value: blank() },
  uTexGrass: { value: blank() },
  uTexSand: { value: blank() },
};

/** Rüzgâr ve su için ortak zaman. */
export const timeUniform = { value: 0 };

/** Dokular yüklenince ayrıntıyı açar (o ana kadar düz renk görünür, siyah kare olmaz). */
export const surfacesReady: Promise<void> = Promise.all([
  detailTex(woodUrl), detailTex(stoneUrl), detailTex(soilUrl), detailTex(grassUrl), detailTex(sandUrl),
]).then(([wood, stone, soil, grass, sand]) => {
  surfUniforms.uTexWood.value = wood;
  surfUniforms.uTexStone.value = stone;
  surfUniforms.uTexSoil.value = soil;
  surfUniforms.uTexGrass.value = grass;
  surfUniforms.uTexSand.value = sand;
  loaded = true;
  surfUniforms.uSurfOn.value = lowGraphics ? 0 : 1;
});

let loaded = false;
let lowGraphics = false;

/** Düşük grafik: zemin ayrıntısı kapanır (yavaş cihazda kare hızı için). */
export function setLowGraphics(low: boolean): void {
  lowGraphics = low;
  surfUniforms.uSurfOn.value = loaded && !low ? 1 : 0;
}

export const isLowGraphics = (): boolean => lowGraphics;

const _c = new THREE.Color();
const _hsl = { h: 0, s: 0, l: 0 };

/** Ahşap gibi duran renk mi? (kahverengi-turuncu, ne çok açık ne çok koyu, ne çok canlı) */
function looksWood(r: number, g: number, b: number): boolean {
  _c.setRGB(r, g, b).convertLinearToSRGB().getHSL(_hsl);
  const h = _hsl.h * 360;
  return h >= 14 && h <= 40 && _hsl.s >= 0.25 && _hsl.s <= 0.86 && _hsl.l >= 0.24 && _hsl.l <= 0.73;
}

/**
 * Dünya modellerinde ahşap renkli parçalara ahşap dokusu verir (karakterlerde çağrılmaz).
 * Zaten etiketli köşelere dokunmaz.
 */
export function tagWood<T extends THREE.BufferGeometry>(geo: T): T {
  const col = geo.getAttribute('color');
  const surf = geo.getAttribute('surf') as THREE.BufferAttribute | undefined;
  if (!col || !surf) return geo;
  for (let i = 0; i < col.count; i++) {
    if (surf.getX(i) !== 0) continue;
    if (looksWood(col.getX(i), col.getY(i), col.getZ(i))) surf.setX(i, SURF.wood);
  }
  surf.needsUpdate = true;
  return geo;
}

/** Köşelere aynı yüzeyi verir (ör. patika taşları, tarla toprağı); onlyEmpty: etiketlileri bırak. */
export function setSurf<T extends THREE.BufferGeometry>(geo: T, kind: SurfKind, onlyEmpty = false): T {
  const surf = geo.getAttribute('surf') as THREE.BufferAttribute | undefined;
  if (!surf) return geo;
  for (let i = 0; i < surf.count; i++) if (!onlyEmpty || surf.getX(i) === 0) surf.setX(i, SURF[kind]);
  surf.needsUpdate = true;
  return geo;
}

/** Dünya ölçeği (bir döşeme kaç birim) ve ayrıntı gücü, yüzey türüne göre. */
const PARAMS: Record<SurfKind, [scale: number, strength: number]> = {
  wood: [0.85, 0.6],
  stone: [0.6, 2.2],
  soil: [0.5, 0.75],
  grass: [0.2, 0.55],
  sand: [0.3, 2.4],
};

const f = (n: number) => n.toFixed(3);

/** Vertex shader'a eklenen bildirimler ve gövde. */
export const SURF_VERT_DECL = /* glsl */ `
varying vec3 vSWPos;
varying vec3 vSWW;
varying float vSurf;
#ifdef SURF_ATTR
attribute float surf;
#endif
`;

export const SURF_VERT_BODY = /* glsl */ `
{
  vec4 sw = vec4(transformed, 1.0);
  vec3 sn = objectNormal;
  #ifdef USE_INSTANCING
    sw = instanceMatrix * sw;
    sn = mat3(instanceMatrix) * sn;
  #endif
  sw = modelMatrix * sw;
  vSWPos = sw.xyz;
  // Üç yönlü örnekleme ağırlıkları köşede hesaplanır (piksel başına pow/normalize yok).
  vec3 nw = pow(abs(normalize(mat3(modelMatrix) * sn)), vec3(4.0));
  vSWW = nw / (nw.x + nw.y + nw.z + 1e-5);
  #ifdef SURF_ATTR
    vSurf = surf;
  #else
    vSurf = float(SURF_CONST);
  #endif
}
`;

export const SURF_FRAG_DECL = /* glsl */ `
varying vec3 vSWPos;
varying vec3 vSWW;
varying float vSurf;
uniform float uSurfOn;
uniform sampler2D uTexWood;
uniform sampler2D uTexStone;
uniform sampler2D uTexSoil;
uniform sampler2D uTexGrass;
uniform sampler2D uTexSand;
// Tek tür yüzeyli materyalde tür derleme anında bilinir: gereksiz dallar derleyicide elenir.
#ifdef SURF_CONST
  #define SURF_ID float(SURF_CONST)
#else
  #define SURF_ID vSurf
#endif
float surfTri(sampler2D t, vec3 p, vec3 dx, vec3 dy, vec3 w) {
  float r = 0.0;
  if (w.x > 0.05) r += textureGrad(t, p.zy, dx.zy, dy.zy).r * w.x;
  if (w.y > 0.05) r += textureGrad(t, p.xz, dx.xz, dy.xz).r * w.y;
  if (w.z > 0.05) r += textureGrad(t, p.xy, dx.xy, dy.xy).r * w.z;
  return r * 2.0 / max(w.x * step(0.05, w.x) + w.y * step(0.05, w.y) + w.z * step(0.05, w.z), 1e-3);
}
// Yatay yüzeyler (çimen, toprak, kum, taş yol) yalnız üstten örneklenir: tek doku okuması.
float surfTop(sampler2D t, vec2 p, vec2 dx, vec2 dy) {
  return textureGrad(t, p, dx, dy).r * 2.0;
}
`;

/** Ucuz değer gürültüsü (0..1), dünya koordinatında. */
export const NOISE = /* glsl */ `
float whash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float wnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(whash(i), whash(i + vec2(1.0, 0.0)), f.x), mix(whash(i + vec2(0.0, 1.0)), whash(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;

/**
 * Geniş alanlarda (çimen, toprak) döşemenin tekrarı görünmesin: aynı dokunun döndürülmüş ikinci örneğiyle gürültü
 * maskesine göre karışır.
 */
const ANTI_TILE: Partial<Record<SurfKind, true>> = { grass: true, soil: true };

function branch(kind: SurfKind, sampler: string, first: boolean): string {
  const [scale, strength] = PARAMS[kind];
  let body: string;
  if (kind === 'wood') {
    body = `d = mix(1.0, surfTri(${sampler}, vSWPos * ${f(scale)}, dpx * ${f(scale)}, dpy * ${f(scale)}, vSWW), ${f(strength)});`;
  } else if (ANTI_TILE[kind]) {
    body = `const mat2 R = mat2(0.799, 0.602, -0.602, 0.799);
      float a = surfTop(${sampler}, vSWPos.xz * ${f(scale)}, dpx.xz * ${f(scale)}, dpy.xz * ${f(scale)});
      float b = surfTop(${sampler}, R * vSWPos.xz * ${f(scale * 1.17)} + vec2(0.37, 0.71), R * dpx.xz * ${f(scale * 1.17)}, R * dpy.xz * ${f(scale * 1.17)});
      float mask = smoothstep(0.36, 0.64, wnoise(vSWPos.xz * 0.42));
      d = mix(1.0, mix(a, b, mask), ${f(strength)});`;
  } else {
    body = `d = mix(1.0, surfTop(${sampler}, vSWPos.xz * ${f(scale)}, dpx.xz * ${f(scale)}, dpy.xz * ${f(scale)}), ${f(strength)});`;
  }
  return `${first ? '' : 'else '}if (SURF_ID < ${f(SURF[kind] + 0.5)}) {
      ${body}
    }`;
}

export const SURF_FRAG_BODY = /* glsl */ `
if (uSurfOn > 0.5 && SURF_ID > 0.5) {
  vec3 dpx = dFdx(vSWPos);
  vec3 dpy = dFdy(vSWPos);
  float d = 1.0;
  ${branch('wood', 'uTexWood', true)}
  ${branch('stone', 'uTexStone', false)}
  ${branch('soil', 'uTexSoil', false)}
  ${branch('grass', 'uTexGrass', false)}
  ${branch('sand', 'uTexSand', false)}
  diffuseColor.rgb *= clamp(d, 0.35, 1.8);
}
`;
