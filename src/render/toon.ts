import * as THREE from 'three';
import {
  NOISE, SURF, SURF_FRAG_BODY, SURF_FRAG_DECL, SURF_VERT_BODY, SURF_VERT_DECL, surfUniforms, timeUniform, type SurfKind,
} from './surfaces';
import { PEEK_BODY, PEEK_DECL, PEEK_UNIFORMS } from './peek';

/**
 * Ortak "yumuşak toon" materyali: yumuşak ışık geçişi, sıcak ışık / serin gölge, kenar (rim) ışığı, yüzey ayrıntısı,
 * rüzgâr; dünya nesnelerinde ayrıca kar örtüsü ve oyuncunun önünü kapatınca noktalı saydamlaşma.
 */
let gradient: THREE.DataTexture | null = null;

function gradientMap(): THREE.DataTexture {
  if (gradient) return gradient;
  // Güneşe arkası dönük yüzden önüne. Orta tonda hafif bir basamak kalır: hacim okunur ama kenar sertleşmez.
  const tones = [74, 84, 108, 150, 202, 236, 250, 255];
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
  /** Dış dünyadaki durağan nesne: oyuncunun önüne geçince noktalı saydamlaşır, kışın üstüne kar yağar. */
  world?: boolean;
  /** Kar örtüsü oranı (varsayılan 1); küçük değer yama yama kar: patika, toprak. */
  snow?: number;
  /** Kopya rengi (InstancedMesh) yalnız beyaz köşeleri boyar: çiçeğin yaprağı boyanır, sapı kendi renginde kalır. */
  tintWhite?: boolean;
  /** Modelin kameraya bakmayan arka yüzleri silinmiş: gölgesi iki yüzüyle çizilir (build.ts `worldMesh`). */
  open?: boolean;
}

/** Kış mı: dünya nesnelerinin üst yüzlerine kar örter. Dünya kurulmadan önce `setSnow` ile seçilir. */
let snowy = false;
export const setSnow = (on: boolean): void => { snowy = on; };
export const isSnowy = (): boolean => snowy;

/**
 * Kar örtüsü: yukarı bakan yüzler, kenarı gürültüyle dalgalı. Pikselde hesaplanır, üçgenler görünmez.
 * uSnow 1: tam örtü; küçüldükçe yama yama (süpürülmüş patika, sürülmüş toprak).
 */
const SNOW_BODY = /* glsl */ `
{
  float up = normalize(vSnowN).y;
  // Üç yönlü gürültü: dik yamaçta (çatı kenarı) çizgi çizgi uzamaz. İnce olanı yükseklikle ters yönlere kayar: yalnız
  // kuzeydoğuya bakan yamaçta uzar, orası da kameradan görünmez.
  vec3 sp = vSWPos * 1.9;
  float n = (wnoise(sp.zy) * vSWW.x + wnoise(sp.xz) * vSWW.y + wnoise(sp.xy) * vSWW.z) * 0.66 + wnoise(vSWPos.xz * 5.1 + vec2(vSWPos.y, -vSWPos.y) * 4.4) * 0.34;
  float k = smoothstep(0.42, 0.62, up + (n - 0.5) * (0.26 + (1.0 - uSnow) * 1.9) - (1.0 - uSnow) * 0.72);
  k *= 1.0 - smoothstep(0.35, 0.75, vRoof);
  vec3 sc = mix(vec3(0.66, 0.78, 0.95), vec3(0.93, 0.965, 1.0), smoothstep(0.42, 0.92, up + (n - 0.5) * 0.16));
  diffuseColor.rgb = mix(diffuseColor.rgb, sc, k * (0.72 + 0.24 * uSnow));
}`;

/** Son renk: gölge serin, ışık sıcak; hafif doygunluk ve parlaklarda yumuşak omuz (beyazlar patlamaz). */
export const GRADE = /* glsl */ `
vec3 farmGrade(vec3 c) {
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, 1.03);
  c *= mix(vec3(0.93, 0.97, 1.09), vec3(1.015, 1.0, 0.98), smoothstep(0.03, 0.42, l));
  c = max(c, 0.0);
  // 0,8 üstü yavaşça 1'e yaklaşır.
  vec3 h = max(c - 0.8, 0.0);
  return min(c, 0.8) + h / (1.0 + h * 2.6);
}`;

/** Materyali derlemeden önce shader'a rim, yüzey, rüzgâr, kar ve saydamlaşma kodunu ekler. */
function extend(mat: THREE.MeshToonMaterial, o: { rim: number; surf: string; sway: number; swayBase: number; world: boolean; snow: number; tintWhite: boolean }): void {
  const useSurf = o.surf !== 'off';
  mat.onBeforeCompile = (shader) => {
    let vs = shader.vertexShader, fs = shader.fragmentShader;
    const vDecl: string[] = [], fDecl: string[] = [GRADE];
    if (useSurf) {
      Object.assign(shader.uniforms, surfUniforms);
      shader.defines = shader.defines ?? {};
      if (o.surf === 'attr') shader.defines.SURF_ATTR = '';
      else shader.defines.SURF_CONST = o.surf;
      vDecl.push(SURF_VERT_DECL);
      fDecl.push(NOISE, SURF_FRAG_DECL);
      vs = vs.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\n${SURF_VERT_BODY}`);
      fs = fs.replace('#include <color_fragment>', `#include <color_fragment>\n${SURF_FRAG_BODY}${o.snow ? SNOW_BODY : ''}`);
      if (o.snow) {
        vDecl.push('varying vec3 vSnowN;\nattribute float roof;\nvarying float vRoof;');
        fDecl.push('varying vec3 vSnowN;\nvarying float vRoof;\nuniform float uSnow;');
        shader.uniforms.uSnow = { value: o.snow };
        vs = vs.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
          {
            vec3 on = objectNormal;
            #ifdef USE_INSTANCING
              on = mat3(instanceMatrix) * on;
            #endif
            vSnowN = mat3(modelMatrix) * on;
            vRoof = roof;
          }`);
      }
    }
    if (o.world && useSurf) {
      Object.assign(shader.uniforms, PEEK_UNIFORMS);
      fDecl.push(PEEK_DECL);
      fs = fs.replace('void main() {', `void main() {\n${PEEK_BODY}`);
    }
    if (o.tintWhite) {
      vs = vs.replace('#include <color_vertex>', `
        #if defined(USE_INSTANCING_COLOR)
          vColor = vec4(color.rgb * mix(vec3(1.0), instanceColor.rgb, smoothstep(0.72, 0.84, min(color.r, min(color.g, color.b)))), 1.0);
        #else
          #include <color_vertex>
        #endif`);
    }
    if (o.sway > 0) {
      shader.uniforms.uTime = timeUniform;
      shader.uniforms.uSway = { value: new THREE.Vector2(o.sway, o.swayBase) };
      vDecl.push('uniform float uTime;\nuniform vec2 uSway;');
      vs = vs.replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec4 swp = vec4(0.0, 0.0, 0.0, 1.0);
          #ifdef USE_INSTANCING
            swp = instanceMatrix * swp;
          #endif
          swp = modelMatrix * swp;
          float sh = max(transformed.y + uSway.y, 0.0);
          float sph = uTime * 1.7 + swp.x * 0.37 + swp.z * 0.29;
          float sa = uSway.x * sh * sh;
          transformed.x += sin(sph) * sa;
          transformed.z += cos(sph * 0.83 + 1.3) * sa * 0.6;
        }`);
    }
    // Kenar ışığı gökten gelir: üst kenarda belirgin, altta yok; nesnenin kendi rengini taşır (grileştirmez).
    if (o.rim > 0) {
      shader.uniforms.uRim = { value: o.rim * 1.5 };
      fDecl.push('uniform float uRim;');
    }
    const rim = o.rim > 0 ? `
         float rim = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
         vec3 rimUp = normalize((viewMatrix * vec4(0.25, 1.0, 0.1, 0.0)).xyz);
         outgoingLight += (diffuseColor.rgb * 0.75 + vec3(0.16, 0.17, 0.18)) * pow(rim, 3.0) * clamp(dot(normal, rimUp) * 0.8 + 0.25, 0.0, 1.0) * uRim;` : '';
    fs = fs.replace('#include <opaque_fragment>', `${rim}
         outgoingLight = farmGrade(outgoingLight);
         #include <opaque_fragment>`);
    shader.vertexShader = vs.replace('#include <common>', `#include <common>\n${vDecl.join('\n')}`);
    shader.fragmentShader = fs.replace('#include <common>', `#include <common>\n${fDecl.join('\n')}`);
  };
  // Değerler uniform'dur: yalnız kodu değiştiren seçenekler ayrı program ister (az program = kısa açılış).
  const key = `${o.surf}|${o.rim > 0 ? 'r' : ''}${o.sway > 0 ? 's' : ''}${o.world ? 'w' : ''}${o.snow ? 'k' : ''}${o.tintWhite ? 't' : ''}`;
  mat.customProgramCacheKey = () => key;
}

const cache = new Map<string, THREE.MeshToonMaterial>();

export function toon(color: number, opts: ToonOpts = {}): THREE.MeshToonMaterial {
  const rim = opts.rim ?? 0.35;
  const world = !!opts.world;
  const o = {
    rim, sway: opts.sway ?? 0, swayBase: opts.swayBase ?? 0,
    surf: opts.surf ? String(SURF[opts.surf]) : opts.vertexColors ? 'attr' : 'off',
    world, snow: world && snowy ? opts.snow ?? 1 : 0, tintWhite: !!opts.tintWhite,
  };
  const key = `${color}|${opts.vertexColors ? 1 : 0}|${opts.opacity ?? 1}|${opts.open ? 'acik' : ''}|${JSON.stringify(o)}`;
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({
      color,
      gradientMap: gradientMap(),
      vertexColors: !!opts.vertexColors,
      transparent: !!opts.transparent || (opts.opacity ?? 1) < 1,
      opacity: opts.opacity ?? 1,
    });
    if (opts.open) m.shadowSide = THREE.DoubleSide;
    extend(m, o);
    cache.set(key, m);
  }
  return m;
}

/** Dış dünyadaki durağan modellerin materyali (bina, ağaç, çit, tezgâh...). */
export const worldToon = (opts: ToonOpts = {}): THREE.MeshToonMaterial => toon(0xffffff, { vertexColors: true, rim: 0.22, world: true, ...opts });
