import * as THREE from 'three';

/**
 * Pürüzsüz gölge. three.js gölge kenarını piksel başına rastgele döndürülen 5 örnekle yumuşatır; yakından bakınca
 * bu, açık renkli yüzeylerde kum gibi görünür. Yerine:
 *  1. Sabit ağırlıklı çadır süzgeci (5x5 harita pikseli, 9 okuma; `shadow.radius` 2'nin altındaysa 3x3, 4 okuma).
 *  2. Her okumanın derinliği yüzeyin eğimine göre kaydırılır: eğik yüzey kendi gölgesine düşmez.
 *  3. Güneşe yan duran yüzde ışık, haritaya bakmadan yumuşakça söner: aydınlıktan gölgeye geçiş benek benek olmaz.
 */
const FILTER = /* glsl */ `
  float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
    vec3 sc = shadowCoord.xyz / shadowCoord.w;
    // Yüzeyin gölge haritasındaki eğimi (derinlik / uv)
    vec3 dx = dFdx( sc ), dy = dFdy( sc );
    float det = dx.x * dy.y - dx.y * dy.x;
    vec2 slope = abs( det ) > 1e-14 ? vec2( dy.y * dx.z - dx.y * dy.z, dx.x * dy.z - dy.x * dx.z ) / det : vec2( 0.0 );
    #ifdef USE_REVERSED_DEPTH_BUFFER
      sc.z -= shadowBias;
    #else
      sc.z += shadowBias;
    #endif
    bool inside = sc.x >= 0.0 && sc.x <= 1.0 && sc.y >= 0.0 && sc.y <= 1.0 && sc.z <= 1.0;
    if ( ! inside ) return 1.0;
    vec2 texel = 1.0 / shadowMapSize;
    // Bir harita pikselindeki derinlik farkı; uçurum kenarında sınırlı kalır.
    slope = clamp( slope * texel, vec2( -0.0012 ), vec2( 0.0012 ) );
    vec2 uv = sc.xy * shadowMapSize;
    vec2 base = floor( uv + 0.5 );
    vec2 f = uv + 0.5 - base;
    base -= 0.5;
    #define TAP( o ) texture( shadowMap, vec3( ( base + ( o ) ) * texel, sc.z + dot( base + ( o ) - uv, slope ) ) )
    float s;
    if ( shadowRadius < 2.0 ) {
      vec2 w0 = 3.0 - 2.0 * f, w1 = 1.0 + 2.0 * f;
      vec2 o0 = ( 2.0 - f ) / w0 - 1.0, o1 = f / w1 + 1.0;
      s = ( w0.x * w0.y * TAP( o0 ) + w1.x * w0.y * TAP( vec2( o1.x, o0.y ) ) + w0.x * w1.y * TAP( vec2( o0.x, o1.y ) ) + w1.x * w1.y * TAP( o1 ) ) / 16.0;
    } else {
      vec2 w0 = 4.0 - 3.0 * f, w1 = vec2( 7.0 ), w2 = 1.0 + 3.0 * f;
      vec2 o0 = ( 3.0 - 2.0 * f ) / w0 - 2.0, o1 = ( 3.0 + f ) / w1, o2 = f / w2 + 2.0;
      s = w0.x * w0.y * TAP( o0 ) + w1.x * w0.y * TAP( vec2( o1.x, o0.y ) ) + w2.x * w0.y * TAP( vec2( o2.x, o0.y ) )
        + w0.x * w1.y * TAP( vec2( o0.x, o1.y ) ) + w1.x * w1.y * TAP( o1 ) + w2.x * w1.y * TAP( vec2( o2.x, o1.y ) )
        + w0.x * w2.y * TAP( vec2( o0.x, o2.y ) ) + w1.x * w2.y * TAP( vec2( o1.x, o2.y ) ) + w2.x * w2.y * TAP( o2 );
      s /= 144.0;
    }
    return mix( 1.0, s, shadowIntensity );
  }
`;

let done = false;

/** three.js'in gölge kodunu değiştirir; ilk materyal derlenmeden önce bir kez çağrılır (stage.ts). */
export function smoothShadows(): void {
  if (done) return;
  done = true;
  const C = THREE.ShaderChunk as Record<string, string>;
  const pars = C.shadowmap_pars_fragment;
  const from = pars.indexOf('float getShadow( sampler2DShadow');
  const to = pars.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', from);
  const lights = C.lights_fragment_begin;
  const call = 'vDirectionalShadowCoord[ i ] ) : 1.0;';
  // three.js sürümü değişip kod tutmazsa kendi gölgesi kalır: oyun bozulmaz, yalnız kenar kumlu olur.
  if (from < 0 || to < 0 || !lights.includes(call)) { console.warn('gölge süzgeci takılamadı'); return; }
  C.shadowmap_pars_fragment = pars.slice(0, from) + FILTER + pars.slice(to);
  C.lights_fragment_begin = lights.replace(call, 'vDirectionalShadowCoord[ i ] ) * smoothstep( -0.10, 0.24, dot( geometryNormal, directLight.direction ) ) : 1.0;');
}
