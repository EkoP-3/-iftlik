/**
 * Çevre canlılığı: kelebekler, konup kaçan kuşlar, uğur ve ateş böcekleri, sıçrayan balık, ağaçtan süzülen
 * yapraklar, ayak tozu ve ekinlerin oyuncudan yana eğilmesi. Yalnız görüntüdür: ekonomiye ve kayda dokunmaz.
 *
 * En çok 4 çizim, ~5.800 üçgen (gölge geçişine girmez; temas gölgesi yumuşak lekeyle çizilir):
 *   1 kuşlar, 2 kelebekler, 3 balık (yalnız sıçrarken), 4 bütün küçük parçalar (toz, yaprak, halka, damla,
 *   gölge, uğur ve ateş böceği) tek örnekli karede.
 *
 * Kullanım: `const ambient = buildAmbient({...}); scene.add(ambient.group);` ve dış mekânda her karede
 * `ambient.update(time, dt, player.position)`. Eğilme için: `bendNear(toon(...))` (malzeme kurulurken).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { now } from '../core/time';
import { modelGeo } from '../render/models';
import { isLowGraphics, timeUniform } from '../render/surfaces';
import { toon } from '../render/toon';
import {
  BARN_POS, COOP_POS, FACTORY_POS, FEST_POS, HOUSE_POS, ISLAND_RADIUS, MARKET_POS, PLOT_POSITIONS, SHOP_POS, TREE_SPOTS, VALLEY_CENTER, VALLEY_RADIUS,
  inValley, isReserved, isValleyReserved,
} from './layout';
import { seasonLook } from './season';
import { BEACH_OUT, WATER_Y } from './water';

export type AmbientSound = 'tweet' | 'flutter' | 'plop';

export interface AmbientOpts {
  /** Kelebek ve uğur böceğinin konacağı çiçekler (environment.ts'teki örnekli çiçek ağı). */
  flowers?: THREE.InstancedMesh | null;
  /** Kuşların konacağı yüksek noktalar; verilmezse tarla çitinin direk başları. */
  perches?: THREE.Vector3[];
  /** Kuşların konmaması gereken cisimler (ağaç, bina). */
  obstacles?: { x: number; z: number; r: number }[];
  /** Koru ağacı ayakta mı? (kütükten yaprak dökülmesin) */
  treeUp?: (index: number) => boolean;
  /** Yerel saat 0–24 (test için değiştirilebilir). */
  hour?: () => number;
  /** Ses istenen anlar; ses modülü bağlanırsa kullanılır. */
  onSound?: (kind: AmbientSound, at: THREE.Vector3) => void;
}

export interface Ambient {
  group: THREE.Group;
  update(time: number, dt: number, playerPos: THREE.Vector3): void;
}

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const TAU = Math.PI * 2;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];

// --- Oyuncudan yana eğilme ----------------------------------------------------------------------

/** x, z: oyuncu; zz: geriden gelen iz noktası (geçtikten sonraki titreme). */
const pushUniform = { value: new THREE.Vector4(1e4, 1e4, 1e4, 1e4) };
/** x: eğilme gücü, y: iz titremesinin gücü. */
const pushPower = { value: new THREE.Vector2(0, 0) };

/**
 * Malzemeye "oyuncu geçerken eğil" kodunu ekler (ekin, çimen, çiçek). Köşe yüksekliğinin karesiyle artar, kök
 * oynamaz. Ek çizim ve üçgen getirmez. Aynı malzemeye iki kez uygulanmaz. `height`: tam eğilen boy (birim).
 */
export function bendNear<T extends THREE.Material>(mat: T, amount = 0.42, radius = 1.15, height = 1): T {
  if (mat.userData.bendNear) return mat;
  mat.userData.bendNear = true;
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey;
  mat.onBeforeCompile = function (this: THREE.Material, shader, renderer) {
    prev.call(this, shader, renderer);
    shader.uniforms.uPush = pushUniform;
    shader.uniforms.uPushPow = pushPower;
    shader.uniforms.uPushTime = timeUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uPush;\nuniform vec2 uPushPow;\nuniform float uPushTime;')
      .replace('#include <project_vertex>', `
        {
          mat4 bm = modelMatrix;
          #ifdef USE_INSTANCING
            bm = modelMatrix * instanceMatrix;
          #endif
          // Bitki bütün olarak yana yatar: yön ve güç kökünden okunur (köşe köşe itilince çiçek parçalanıyordu).
          #ifdef USE_INSTANCING
            vec2 bw = bm[3].xz;
          #else
            vec2 bw = (bm * vec4(transformed, 1.0)).xz;
          #endif
          float bh = clamp(transformed.y / ${height.toFixed(2)}, 0.0, 1.0);
          bh *= bh;
          vec2 bd = bw - uPush.xy;
          float bl = length(bd);
          float near = 1.0 - smoothstep(0.15, ${radius.toFixed(2)}, bl);
          vec2 off = bd / max(bl, 0.3) * near * uPushPow.x;
          float wl = length(bw - uPush.zw);
          float wake = (1.0 - smoothstep(0.1, ${(radius * 1.25).toFixed(2)}, wl)) * uPushPow.y;
          off += vec2(sin(uPushTime * 13.0 + bw.x * 3.0), cos(uPushTime * 11.0 + bw.y * 3.0)) * wake * 0.35;
          off *= bh * ${amount.toFixed(3)};
          // Dünya yönünü nesnenin kendi eksenine çevir (döndürülmüş örneklerde de doğru yana eğilsin)
          vec3 bo = transpose(mat3(bm)) * vec3(off.x, 0.0, off.y);
          transformed += bo / max(dot(bm[0].xyz, bm[0].xyz), 1e-4);
          transformed.y -= length(off) * bh * 0.45;
        }
        #include <project_vertex>`);
  };
  mat.customProgramCacheKey = function (this: THREE.Material) {
    return `${prevKey.call(this)}|bend${amount}|${radius}|${height}`;
  };
  mat.needsUpdate = true;
  return mat;
}

// --- Yer bulma ----------------------------------------------------------------------------------

const player = new THREE.Vector3();

/** Oyuncunun ekranında görünen alana yakın rastgele nokta (kamera güneyden bakar: kuzeyde alan daha geniş). */
function around(out: THREE.Vector3, minD: number, wide = 1.35, north = 10.5): THREE.Vector3 {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  for (let i = 0; i < 12; i++) {
    const dz = rnd(-north, 4.2);
    const half = Math.max(2.6, 6.2 * aspect) * (1 - dz * 0.045) * wide;
    out.set(player.x + rnd(-half, half), 0, player.z + dz);
    if (Math.hypot(out.x - player.x, dz) >= minD) break;
  }
  return out;
}

const onLand = (x: number, z: number, pad = 1.2) =>
  Math.hypot(x, z) < ISLAND_RADIUS - pad || Math.hypot(x - VALLEY_CENTER.x, z - VALLEY_CENTER.z) < VALLEY_RADIUS - pad;
const isFree = (x: number, z: number, pad: number) => onLand(x, z) && !(inValley(z) ? isValleyReserved(x, z, pad) : isReserved(x, z, pad));

/** Yüksek yapıların arkası kameradan görünmez: oraya kuş konmasın. */
const TALL = [HOUSE_POS, MARKET_POS, SHOP_POS, BARN_POS, COOP_POS, FEST_POS, ...Object.values(FACTORY_POS)];
const hidden = (x: number, z: number) => TALL.some((b) => Math.abs(x - b.x) < 2.7 && z < b.z && z > b.z - 6);

/** Çevredeki listeden rastgele bir nokta (yoksa null). */
function nearPoint(list: THREE.Vector3[], minD: number, maxD: number): THREE.Vector3 | null {
  let hit: THREE.Vector3 | null = null;
  let n = 0;
  for (const q of list) {
    const d = Math.hypot(q.x - player.x, q.z - player.z);
    const dz = q.z - player.z;
    if (d < minD || d > maxD || dz > 5) continue;
    if (Math.random() * ++n < 1) hit = q;
  }
  return hit;
}

// --- Kuş ve kelebek malzemesi --------------------------------------------------------------------

/** Şifreli renkli parça mı ve hangi eklem? (tools/blender/ambient.py) */
function tagged(name: string, coded: boolean, joint: 0 | 1 | -1 | 2): THREE.BufferGeometry {
  const g = modelGeo(name).clone();
  const n = g.getAttribute('position').count;
  if (joint === -1) { // sol kanat: aynala, yüz yönünü koru
    g.scale(-1, 1, 1);
    const ix = g.getIndex()!;
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); }
  }
  g.setAttribute('aTag', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => (i % 2 ? joint : coded ? 1 : 0)), 2));
  return g;
}

/**
 * Örnek başına: matris, iki renk (aMain, aSecond) ve duruş (aPose: x kanat açısı, y kanat katlılığı, z bacak çekme).
 * Bütün sürü tek çizimdir; kanat çırpma köşe gölgelendiricisinde.
 */
class Flock {
  readonly mesh: THREE.InstancedMesh;
  readonly pose: THREE.InstancedBufferAttribute;
  private main: THREE.InstancedBufferAttribute;
  private second: THREE.InstancedBufferAttribute;

  constructor(geo: THREE.BufferGeometry, count: number, dark: number, wing: 'bird' | 'butterfly') {
    // Renk değeri yalnız önbellekte ayrı bir malzeme olsun diye 0xfffffe / 0xfffffd (gözle aynı beyaz).
    const mat = toon(wing === 'bird' ? 0xfffffe : 0xfffffd, { vertexColors: true, rim: wing === 'bird' ? 0.3 : 0.15 });
    if (wing === 'butterfly') mat.side = THREE.DoubleSide;
    const prev = mat.onBeforeCompile;
    const prevKey = mat.customProgramCacheKey;
    const dk = new THREE.Color(dark);
    const open = `
      float wa = aPose.x * side; float wc = cos(wa), ws = sin(wa);`;
    const place = wing === 'bird'
      ? `vec3 wo = vec3(transformed.x * wc - transformed.y * ws + side * 0.095, transformed.x * ws + transformed.y * wc + 0.225, transformed.z);
         float ax = abs(transformed.x);
         vec3 wf = vec3(side * (0.137 + transformed.y - 0.2 * ax - 0.1 * abs(transformed.z)), 0.205 + transformed.z - 0.12 * ax, 0.06 - ax * 0.95);
         transformed = mix(wo, wf, aPose.y);`
      : 'transformed = vec3(transformed.x * wc - transformed.y * ws, transformed.x * ws + transformed.y * wc, transformed.z);';
    const turn = wing === 'bird'
      ? `vec3 no = vec3(objectNormal.x * wc - objectNormal.y * ws, objectNormal.x * ws + objectNormal.y * wc, objectNormal.z);
         vec3 nf = vec3(side * objectNormal.y, objectNormal.z, -side * objectNormal.x);
         objectNormal = normalize(mix(no, nf, aPose.y) + 1e-4);`
      : 'objectNormal = vec3(objectNormal.x * wc - objectNormal.y * ws, objectNormal.x * ws + objectNormal.y * wc, objectNormal.z);';
    if (!mat.userData.flock) mat.onBeforeCompile = function (this: THREE.Material, shader, renderer) {
      prev.call(this, shader, renderer);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aTag;\nattribute vec3 aMain;\nattribute vec3 aSecond;\nattribute vec3 aPose;')
        .replace('#include <color_vertex>', `#include <color_vertex>
          if (aTag.x > 0.5) vColor.rgb = color.r * aMain + color.g * aSecond + color.b * vec3(${dk.r.toFixed(4)}, ${dk.g.toFixed(4)}, ${dk.b.toFixed(4)});`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          if (abs(aTag.y) > 0.5 && aTag.y < 1.5) { float side = aTag.y; ${open} ${turn} }`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          if (aTag.y > 1.5) { transformed.y = mix(transformed.y, 0.075 + transformed.y * 0.25, aPose.z); transformed.z -= 0.05 * aPose.z; }
          else if (abs(aTag.y) > 0.5) { float side = aTag.y; ${open} ${place} }`);
    };
    if (!mat.userData.flock) mat.customProgramCacheKey = function (this: THREE.Material) { return `${prevKey.call(this)}|flock-${wing}`; };
    mat.userData.flock = true; // toon() önbelleği aynı malzemeyi geri verir: iki kez ekleme
    const g = geo;
    const attr = (size: number) => new THREE.InstancedBufferAttribute(new Float32Array(count * size), size);
    this.pose = attr(3);
    this.pose.setUsage(THREE.DynamicDrawUsage);
    this.main = attr(3);
    this.second = attr(3);
    g.setAttribute('aPose', this.pose);
    g.setAttribute('aMain', this.main);
    g.setAttribute('aSecond', this.second);
    this.mesh = new THREE.InstancedMesh(g, mat, count);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }

  tint(i: number, main: number, second: number): void {
    const c = new THREE.Color(main);
    this.main.setXYZ(i, c.r, c.g, c.b);
    c.setHex(second);
    this.second.setXYZ(i, c.r, c.g, c.b);
    this.main.needsUpdate = this.second.needsUpdate = true;
  }

  put(i: number, p: THREE.Vector3, yaw: number, pitch: number, roll: number, s: number, sy = s): void {
    _q.setFromEuler(_e.set(pitch, yaw, roll, 'YXZ'));
    this.mesh.setMatrixAt(i, _m.compose(p, _q, _s.set(s, sy, s)));
  }

  flush(): void {
    this.mesh.instanceMatrix.needsUpdate = true;
    this.pose.needsUpdate = true;
  }
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _v = new THREE.Vector3();
const _c = new THREE.Color();

// --- Küçük parçalar: tek örnekli kare ------------------------------------------------------------

/** Parça türleri (gölgelendiricideki sırayla aynı). */
const PUFF = 0, SHADOW = 1, RING = 2, LEAF = 3, GLOW = 4, LADYBUG = 5, DROP = 6;

class Bits {
  readonly mesh: THREE.Mesh;
  private a: THREE.InstancedBufferAttribute;
  private b: THREE.InstancedBufferAttribute;
  private c: THREE.InstancedBufferAttribute;
  private geo = new THREE.InstancedBufferGeometry();
  private n = 0;

  constructor(private readonly max: number) {
    const quad = new THREE.PlaneGeometry(2, 2);
    this.geo.setIndex(quad.index);
    this.geo.setAttribute('position', quad.getAttribute('position'));
    const attr = () => { const x = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); x.setUsage(THREE.DynamicDrawUsage); return x; };
    this.geo.setAttribute('iA', this.a = attr());
    this.geo.setAttribute('iB', this.b = attr());
    this.geo.setAttribute('iC', this.c = attr());
    const mat = new THREE.ShaderMaterial({
      vertexShader: `
        attribute vec4 iA; attribute vec4 iB; attribute vec4 iC;
        varying vec2 vP; varying vec4 vCol; varying vec2 vK;
        void main() {
          float k = iC.x;
          vP = position.xy; vCol = iB; vK = vec2(k, iC.z);
          vec2 q = position.xy * iA.w * vec2(iC.w, 1.0);
          float cr = cos(iC.y), sr = sin(iC.y);
          q = vec2(q.x * cr - q.y * sr, q.x * sr + q.y * cr);
          bool flat_ = (k > 0.5 && k < 2.5) || (k > 4.5 && k < 5.5);
          vec4 mv = flat_ ? viewMatrix * vec4(iA.xyz + vec3(q.x, 0.0, -q.y), 1.0) : viewMatrix * vec4(iA.xyz, 1.0) + vec4(q, 0.0, 0.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec2 vP; varying vec4 vCol; varying vec2 vK;
        float cover(float d) { float w = fwidth(d) + 1e-4; return 1.0 - smoothstep(-w, w, d); }
        void main() {
          int k = int(vK.x + 0.5);
          float r = length(vP), a = 0.0, add = 0.0;
          vec3 col = vCol.rgb;
          if (k == ${PUFF}) { a = 1.0 - smoothstep(0.55, 1.0, r); col *= 1.0 + 0.12 * (vP.y - r); }
          else if (k == ${SHADOW}) { a = 1.0 - smoothstep(0.3, 1.0, r); }
          else if (k == ${RING}) { float w = 0.16 * (1.0 - vK.y) + 0.03; a = 1.0 - smoothstep(w * 0.5, w, abs(r - 0.84)); }
          else if (k == ${LEAF}) {
            float h = 0.5 * (1.0 - vP.y * vP.y) * (1.0 - 0.25 * vP.y);
            a = cover(abs(vP.x) - h);
            col *= 0.86 + 0.2 * smoothstep(0.0, 0.08, abs(vP.x)) + 0.1 * vP.x;
          }
          else if (k == ${GLOW}) {
            float core = 1.0 - smoothstep(0.1, 0.22, r);
            float halo = pow(max(0.0, 1.0 - r), 2.2);
            col = mix(col, vec3(1.0, 0.96, 0.62), core);
            a = max(core, halo * 0.8); add = 0.45 * (1.0 - core); // gündüz ışığında da sarı kalsın diye yarı toplamalı
          }
          else if (k == ${LADYBUG}) {
            vec2 p = vP;
            float open = vK.y;
            float body = length((p - vec2(0.0, -0.08)) * vec2(1.18, 1.0)) - 0.74;
            float head = length(p - vec2(0.0, 0.66)) - 0.3;
            float slit = abs(p.x) - 0.045 - open * max(0.0, 0.62 - p.y) * 0.55;
            vec3 ink = vec3(0.045, 0.02, 0.03);
            col = ink;
            float shell = cover(body);
            float dots = min(min(length(abs(p) - vec2(0.36, 0.34)), length(abs(p - vec2(0.0, -0.08)) - vec2(0.4, 0.12))) - 0.13, length(abs(p) - vec2(0.24, 0.6)) - 0.1);
            col = mix(col, vCol.rgb * (1.0 + 0.35 * p.y) + 0.5 * pow(max(0.0, 1.0 - length(p - vec2(-0.24, 0.2)) * 2.4), 2.0), shell * cover(-slit) * cover(-dots) * step(p.y, 0.55));
            a = max(shell, cover(head));
          }
          else { a = cover(r - 0.82); col = mix(col, vec3(1.0), 0.75 * (1.0 - smoothstep(0.0, 0.5, length(vP - vec2(-0.25, 0.3))))); }
          a *= vCol.a;
          if (a < 0.004) discard;
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - add));
        }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  begin(): void { this.n = 0; }

  add(kind: number, x: number, y: number, z: number, size: number, color: THREE.Color, alpha: number, rot = 0, param = 0, stretch = 1): void {
    if (this.n >= this.max || alpha <= 0.004) return;
    const i = this.n++;
    this.a.setXYZW(i, x, y, z, size);
    this.b.setXYZW(i, color.r, color.g, color.b, alpha);
    this.c.setXYZW(i, kind, rot, param, stretch);
  }

  end(): void {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    for (const x of [this.a, this.b, this.c]) x.needsUpdate = true;
  }
}

/** Ömrü olan parça (toz, yaprak, damla, halka). */
interface Mote {
  kind: number; t: number; life: number; p: THREE.Vector3; v: THREE.Vector3; color: THREE.Color;
  size: number; grow: number; alpha: number; rot: number; spin: number; gravity: number; floor: number; seed: number;
}

// --- Canlılar -----------------------------------------------------------------------------------

interface Bird {
  i: number; p: THREE.Vector3; yaw: number; toYaw: number; scale: number; state: 'rest' | 'fly' | 'away';
  t: number; wait: number; act: '' | 'hop' | 'peck' | 'shake'; perch: boolean;
  from: THREE.Vector3; mid: THREE.Vector3; to: THREE.Vector3; dur: number; flap: number; squash: number; y0: number;
}
interface Butterfly { p: THREE.Vector3; v: THREE.Vector3; to: THREE.Vector3; sit: boolean; t: number; ph: number; yaw: number; size: number; flower: boolean; scare: number }
interface Firefly { p: THREE.Vector3; a: number; ph: number; y: number; rate: number }
interface Ladybug { p: THREE.Vector3; yaw: number; t: number; fly: number; away: number; turn: number }

/** Kuş renkleri: [sırt, karın]. Mevsime göre 3'lü iki sürü. */
const BIRDS: Record<string, [number, number][]> = {
  spring: [[0x5fa8e8, 0xffe27a], [0x5fa8e8, 0xfff0b8], [0x74b6ea, 0xffe27a], [0xb98256, 0xfff0d8], [0xa8764e, 0xffeccd], [0xc48d60, 0xfff0d8]],
  summer: [[0xb98256, 0xfff0d8], [0xa8764e, 0xffeccd], [0xc48d60, 0xfff0d8], [0x5fa8e8, 0xffe27a], [0x74b6ea, 0xfff0b8], [0x5fa8e8, 0xffe27a]],
  autumn: [[0x8f6a4e, 0xff9a52], [0x9c7352, 0xffa866], [0x8f6a4e, 0xff9a52], [0xb98256, 0xfff0d8], [0xa8764e, 0xffeccd], [0xc48d60, 0xfff0d8]],
  winter: [[0x8c6a58, 0xff7a4a], [0x9a7660, 0xff8a55], [0x8c6a58, 0xff7a4a], [0x7f93ad, 0xffffff], [0x8fa3bc, 0xffffff], [0x7f93ad, 0xffffff]],
};
/** Kelebek renkleri: [kanat, benek]. */
const WINGS: Record<string, [number, number][]> = {
  spring: [[0xff8fc0, 0xfff0a0], [0xffffff, 0xffd2e6], [0xffd45c, 0xfff6cf], [0xb79cff, 0xffffff], [0x8fc4ff, 0xffffff]],
  summer: [[0xff9a3c, 0xffe27a], [0x8fb8ff, 0xffffff], [0xffd45c, 0xfff6cf], [0xff8fc0, 0xfff0a0], [0xffffff, 0xcfe6ff]],
  autumn: [[0xff8a3a, 0xffd86a], [0xd9603a, 0xffc24d], [0xffc34d, 0xfff0b8]],
  winter: [[0xffffff, 0xffffff]],
};
const BUTTERFLY_MAX = 9;
const FLEE_R = 2.3;

/** Tarla çitinin direk başları (environment.ts'teki ölçüler). */
function fencePerches(): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (let i = 0; i <= 8; i++) out.push(new THREE.Vector3(3.7 + (i * 11.6) / 8, 0.82, -8.9));
  for (let i = 1; i <= 8; i++) out.push(new THREE.Vector3(15.3, 0.82, -8.9 + (i * 11.6) / 8));
  return out;
}

export function buildAmbient(opts: AmbientOpts = {}): Ambient {
  const look = seasonLook();
  const winter = look.id === 'winter';
  const group = new THREE.Group();
  group.name = 'ambient';
  const hour = opts.hour ?? (() => { const d = new Date(now()); return d.getHours() + d.getMinutes() / 60; });
  const sound = opts.onSound ?? (() => {});
  const perches = opts.perches ?? fencePerches();

  // Çiçek yerleri: kelebek konar, uğur böceği gezinir
  const flowers: THREE.Vector3[] = [];
  if (opts.flowers) {
    for (let i = 0; i < opts.flowers.count; i++) {
      opts.flowers.getMatrixAt(i, _m);
      flowers.push(new THREE.Vector3().setFromMatrixPosition(_m));
    }
  }

  const merged = (...p: THREE.BufferGeometry[]) => { const g = mergeGeometries(p, false); if (!g) throw new Error('ambient: birleştirme'); return g; };
  const birdMesh = new Flock(merged(
    tagged('a_bird_body', true, 0), tagged('a_bird_face', false, 0), tagged('a_bird_legs', false, 2),
    tagged('a_bird_wing', true, 1), tagged('a_bird_wing', true, -1),
  ), 6, 0x5a3a34, 'bird');
  const flyMesh = new Flock(merged(
    tagged('a_bfly_body', false, 0), tagged('a_bfly_wing', true, 1), tagged('a_bfly_wing', true, -1),
  ), BUTTERFLY_MAX, 0x4a3040, 'butterfly');
  const fishMesh = new THREE.Mesh(modelGeo('a_fish'), toon(0xffffff, { vertexColors: true, rim: 0.5 }));
  fishMesh.visible = false;
  const bits = new Bits(120);
  group.add(birdMesh.mesh, flyMesh.mesh, fishMesh, bits.mesh);

  // --- Ömürlü parçalar ---
  const motes: Mote[] = [];
  const spawn = (kind: number, x: number, y: number, z: number, o: Partial<Omit<Mote, 'p' | 'v' | 'color'>> & { color: number; vx?: number; vy?: number; vz?: number }): void => {
    if (motes.length > 70) return;
    motes.push({
      kind, t: 0, life: o.life ?? 0.6, p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(o.vx ?? 0, o.vy ?? 0, o.vz ?? 0), color: new THREE.Color(o.color),
      size: o.size ?? 0.1, grow: o.grow ?? 0, alpha: o.alpha ?? 1, rot: o.rot ?? 0, spin: o.spin ?? 0, gravity: o.gravity ?? 0, floor: o.floor ?? -Infinity, seed: Math.random() * TAU,
    });
  };
  const updateMotes = (dt: number): void => {
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i];
      m.t += dt;
      if (m.t >= m.life) { motes[i] = motes[motes.length - 1]; motes.pop(); continue; }
      if (m.t < 0) continue; // gecikmeli
      const k = m.t / m.life;
      if (m.kind === LEAF) {
        // Süzülen yaprak: sarkaç gibi sağa sola, yere değince durur ve solar
        if (m.p.y > m.floor) {
          const s = Math.sin(m.t * 3.1 + m.seed);
          m.p.x += (m.v.x + s * 0.75) * dt;
          m.p.z += m.v.z * dt;
          m.p.y = Math.max(m.floor, m.p.y - (0.62 + 0.45 * Math.abs(s)) * dt * m.gravity);
          m.rot = s * 0.9 + m.spin;
        }
        const flip = m.p.y > m.floor ? 0.35 + 0.65 * Math.abs(Math.cos(m.t * 2.3 + m.seed)) : 0.75;
        bits.add(LEAF, m.p.x, m.p.y, m.p.z, m.size, m.color, m.alpha * smoothstep(m.t, 0, 0.25) * (1 - smoothstep(k, 0.82, 1)), m.rot, 0, flip);
        continue;
      }
      m.v.y -= m.gravity * dt;
      m.p.addScaledVector(m.v, dt);
      if (m.kind === PUFF) m.v.multiplyScalar(Math.max(0, 1 - 3 * dt));
      if (m.p.y < m.floor) { m.t = m.life; continue; }
      const size = m.size + m.grow * (1 - (1 - k) * (1 - k));
      const fade = m.kind === DROP ? 1 : m.kind === RING ? 1 - k : (1 - k) * (1 - k * 0.3);
      bits.add(m.kind, m.p.x, m.p.y, m.p.z, size, m.color, m.alpha * fade, m.rot, k);
    }
  };

  /** Yumuşak yer gölgesi: güneşin yönüne göre kayar, yükseldikçe büyüyüp solar (main.ts: güneş +9, 18, +7). */
  const shade = new THREE.Color(winter ? 0x5f779c : 0x27502a);
  const drop = (x: number, h: number, z: number, size: number, alpha: number): void => {
    bits.add(SHADOW, x - h * 0.5, 0.055, z - h * 0.39, size * (1 + h * 0.15), shade, alpha / (1 + h * 0.55));
  };

  // --- Kuşlar ---
  const birds: Bird[] = (BIRDS[look.id] ?? BIRDS.summer).map(([a, b], i) => {
    birdMesh.tint(i, a, b);
    return {
      i, p: new THREE.Vector3(0, -50, 0), yaw: 0, toYaw: 0, scale: rnd(1.2, 1.38), state: 'away', t: 0, wait: 0.2 + Math.random() * 0.4, act: '', perch: false,
      from: new THREE.Vector3(), mid: new THREE.Vector3(), to: new THREE.Vector3(), dur: 1, flap: Math.random() * 6, squash: 0, y0: 0,
    };
  });
  const flockOf = (b: Bird) => (b.i < 3 ? 0 : 1);
  const flockWait = [0, 2.5];

  /** Sürüye konacak yer: önce çit, olmazsa boş çimen. Sonuç sürüdeki kuş sırasına göre dizilir. */
  const landing = (n: number, minD: number): { at: THREE.Vector3[]; perch: boolean } | null => {
    if (Math.random() < 0.5) {
      const q = nearPoint(perches, minD, 9);
      if (q) {
        const near = perches.filter((x) => x.distanceTo(q) < 3.2 && !birds.some((b) => b.state !== 'away' && b.perch && b.to.distanceTo(x) < 0.3));
        if (near.length >= n) return { at: near.sort((a, b) => a.distanceTo(q) - b.distanceTo(q)).slice(0, n).map((x) => x.clone()), perch: true };
      }
    }
    for (let k = 0; k < 24; k++) {
      around(_v, minD, 0.85, 7);
      if (!isFree(_v.x, _v.z, 0.7) || hidden(_v.x, _v.z)) continue;
      if (opts.obstacles?.some((o) => Math.hypot(o.x - _v.x, o.z - _v.z) < o.r + 0.9)) continue;
      const a0 = Math.random() * TAU;
      return { at: Array.from({ length: n }, (_, i) => new THREE.Vector3(_v.x + Math.cos(a0 + (i * TAU) / n) * rnd(0.35, 0.65), 0, _v.z + Math.sin(a0 + (i * TAU) / n) * rnd(0.35, 0.65))), perch: false };
    }
    return null;
  };

  const flyTo = (b: Bird, to: THREE.Vector3, perch: boolean, delay: number): void => {
    b.from.copy(b.p);
    b.to.copy(to);
    const d = b.from.distanceTo(to);
    b.mid.lerpVectors(b.from, to, 0.45);
    b.mid.y = Math.max(b.from.y, to.y) + clamp(d * 0.42, 0.7, 3.4);
    // Sürüdeki her kuş kendi şeridinde uçar: iç içe geçmezler.
    const lane = ((b.i % 3) - 1) * 1.5 + rnd(-0.25, 0.25), far = Math.hypot(to.x - b.from.x, to.z - b.from.z) || 1;
    b.mid.x -= ((to.z - b.from.z) / far) * lane;
    b.mid.z += ((to.x - b.from.x) / far) * lane;
    b.mid.y += (b.i % 3) * 0.35;
    b.dur = clamp(d / 5.6, 0.55, 2.6);
    b.t = -delay;
    b.perch = perch;
    b.state = 'fly';
    b.act = '';
  };

  /** Ürken sürü birkaç salise arayla havalanır; yakında başka bir yere ya da görüş dışına gider. */
  const startle = (f: number): void => {
    const mine = birds.filter((b) => flockOf(b) === f && b.state === 'rest');
    if (!mine.length) return;
    sound('flutter', mine[0].p);
    const spot = Math.random() < 0.6 ? landing(mine.length, 4.2) : null;
    mine.forEach((b, i) => {
      if (spot) flyTo(b, spot.at[i], spot.perch, i * 0.07 + Math.random() * 0.05);
      else {
        const a = Math.atan2(b.p.x - player.x, b.p.z - player.z) + rnd(-0.4, 0.4);
        flyTo(b, _v.set(b.p.x + Math.sin(a) * 13, 7.5, b.p.z + Math.cos(a) * 9 - 3), false, i * 0.07 + Math.random() * 0.05);
      }
      if (b.p.y < 0.2) for (let k = 0; k < 2; k++) spawn(PUFF, b.p.x, 0.06, b.p.z, { color: winter ? 0xffffff : 0xf3ead0, size: 0.07, grow: 0.12, life: 0.45, alpha: 0.6, vx: rnd(-0.6, 0.6), vy: 0.4, vz: rnd(-0.6, 0.6) });
    });
    // Arada bir minik bir tüy süzülür
    if (Math.random() < 0.5) {
      const b = mine[0];
      spawn(LEAF, b.p.x, b.p.y + 0.5, b.p.z, { color: (BIRDS[look.id] ?? BIRDS.summer)[b.i][0], size: 0.075, life: 3.2, gravity: 0.55, floor: 0.05 });
    }
    flockWait[f] = spot ? 0 : rnd(4, 8);
  };

  const updateBirds = (dt: number, time: number, speed: number): void => {
    for (const f of [0, 1]) {
      const mine = birds.filter((b) => flockOf(b) === f);
      const rest = mine.filter((b) => b.state === 'rest');
      if (rest.length) {
        const d = Math.min(...rest.map((b) => Math.hypot(b.p.x - player.x, b.p.z - player.z)));
        if (d < (speed > 0.6 ? FLEE_R : 1.1)) startle(f);
        else if (d > 17) for (const b of rest) { b.state = 'away'; b.p.y = -50; }
      } else if (mine.every((b) => b.state === 'away')) {
        flockWait[f] -= dt;
        if (flockWait[f] <= 0) {
          const spot = landing(3, 3.4);
          if (spot) {
            const sx = Math.random() < 0.5 ? -1 : 1;
            mine.forEach((b, i) => {
              b.p.set(player.x + sx * rnd(11, 13), 6 + Math.random(), player.z - rnd(4, 9));
              flyTo(b, spot.at[i], spot.perch, i * 0.16);
            });
          }
          flockWait[f] = 3;
        }
      }
    }
    for (const b of birds) {
      let pitch = -0.14, roll = 0, wing = 0.1, fold = 1, legs = 0, hopY = 0;
      b.t += dt;
      b.squash = Math.max(0, b.squash - dt * 4);
      if (b.state === 'away') { birdMesh.put(b.i, _v.set(0, -50, 0), 0, 0, 0, 0.001); continue; }
      if (b.state === 'fly') {
        if (b.t >= 0) {
          const k = Math.min(1, b.t / b.dur);
          const e = k < 0.5 ? k * (0.72 + 0.56 * k) : 1 - (1 - k) * (0.72 + 0.56 * (1 - k)); // hafif hızlanıp yavaşlar
          const u = 1 - e;
          _v.copy(b.p);
          b.p.set(
            u * u * b.from.x + 2 * u * e * b.mid.x + e * e * b.to.x,
            u * u * b.from.y + 2 * u * e * b.mid.y + e * e * b.to.y,
            u * u * b.from.z + 2 * u * e * b.mid.z + e * e * b.to.z,
          );
          _v.subVectors(b.p, _v);
          if (_v.lengthSq() > 1e-7) {
            b.toYaw = Math.atan2(_v.x, _v.z);
            pitch = clamp(-Math.atan2(_v.y, Math.hypot(_v.x, _v.z)), -0.7, 0.45);
          }
          // Kalkışta hızlı çırpar, ortada kısa süzülür, konarken kanat açıp geriye yaslanır
          const glide = smoothstep(k, 0.5, 0.62) * (1 - smoothstep(k, 0.78, 0.88)) * (b.dur > 1.1 ? 1 : 0);
          b.flap += dt * lerp(34, 24, k);
          wing = lerp(0.2 + Math.sin(b.flap) * 0.95, 0.28 + Math.sin(time * 5) * 0.05, glide);
          pitch = lerp(pitch, -0.55, smoothstep(k, 0.86, 0.97));
          fold = 1 - smoothstep(k, 0, 0.04) + smoothstep(k, 0.985, 1);
          legs = smoothstep(k, 0.03, 0.12) * (1 - smoothstep(k, 0.85, 0.95));
          roll = Math.sin(b.flap * 0.5) * 0.06;
          if (k >= 1) {
            if (b.to.y > 5) { b.state = 'away'; b.p.y = -50; continue; }
            b.state = 'rest';
            b.p.copy(b.to);
            b.t = 0;
            b.wait = rnd(0.5, 1.6);
            b.squash = 1;
            if (Math.random() < 0.35) sound('tweet', b.p);
          }
        } else {
          // Kalkmadan önce çömelip kanat açar
          fold = 0.35; wing = 0.6; b.squash = 0.6;
        }
      } else if (b.act) {
        const len = b.act === 'hop' ? 0.26 : b.act === 'peck' ? 0.9 : 0.5;
        const k = b.t / len;
        if (k >= 1) { b.wait = b.act === 'hop' ? rnd(0.1, 0.5) : rnd(0.4, 2.4); b.act = ''; b.t = 0; if (Math.random() < 0.04) sound('tweet', b.p); }
        else if (b.act === 'hop') { b.p.lerpVectors(b.from, b.to, k); hopY = Math.sin(k * Math.PI) * 0.12; legs = 0.5 * Math.sin(k * Math.PI); }
        else if (b.act === 'peck') pitch = -0.14 + 1.05 * Math.max(0, Math.sin(k * TAU * 1.5)) * (k > 0.34 && k < 0.66 ? 0 : 1);
        else { fold = 1 - 0.75 * Math.sin(k * Math.PI); wing = 0.35 + 0.5 * Math.sin(b.t * 48); roll = Math.sin(b.t * 40) * 0.1; }
      } else if (b.t > b.wait) {
        b.t = 0;
        const r = Math.random();
        if (r < 0.4 && !b.perch) {
          const a = b.toYaw + rnd(-0.9, 0.9), d = rnd(0.18, 0.4);
          const x = b.p.x + Math.sin(a) * d, z = b.p.z + Math.cos(a) * d;
          const taken = birds.some((o) => o !== b && o.state === 'rest' && Math.hypot(o.p.x - x, o.p.z - z) < 0.55);
          if (!taken && isFree(x, z, 0.15)) { b.act = 'hop'; b.toYaw = a; b.from.copy(b.p); b.to.set(x, 0, z); } else b.toYaw = a + Math.PI;
        } else if (r < 0.68 && !b.perch) b.act = 'peck';
        else if (r < 0.78) b.act = 'shake';
        else { b.toYaw = Math.random() < 0.6 ? rnd(-1.1, 1.1) : b.toYaw + rnd(-1.3, 1.3); b.wait = rnd(0.5, 2); } // çoğu zaman yüzü kameraya dönük
      }
      let da = b.toYaw - b.yaw;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      b.yaw += da * Math.min(1, dt * 11);
      const sq = b.squash * Math.sin(b.squash * 9) * 0.22 + Math.sin(time * 3 + b.i * 2) * 0.012;
      _v.copy(b.p).y += hopY;
      birdMesh.put(b.i, _v, b.yaw, pitch, roll, b.scale * (1 + sq * 0.6), b.scale * (1 - sq));
      birdMesh.pose.setXYZ(b.i, wing, fold, legs);
      // Temas gölgesi: yüksekte küçülüp solar; çit direğinde yok
      const h = b.p.y + hopY;
      if (!(b.perch && b.state === 'rest') && onLand(b.p.x, b.p.z, 0.4)) drop(b.p.x, h + 0.16, b.p.z, 0.2 * b.scale, 0.5);
    }
    birdMesh.flush();
  };

  // --- Kelebekler ---
  const newButterfly = (): Butterfly => ({ p: new THREE.Vector3(0, -50, 0), v: new THREE.Vector3(), to: new THREE.Vector3(), sit: false, t: 0, ph: Math.random() * 20, yaw: 0, size: rnd(0.92, 1.25), flower: false, scare: 0 });
  const butterflies = Array.from({ length: BUTTERFLY_MAX }, newButterfly);
  butterflies.forEach((_, i) => { const [a, b] = WINGS[look.id][i % WINGS[look.id].length]; flyMesh.tint(i, a, b); });
  const aimButterfly = (b: Butterfly, minD: number): void => {
    const f = nearPoint(flowers, minD, 10);
    b.flower = !!f;
    if (f) b.to.set(f.x, 0.27, f.z); // çiçeğin tepesi
    else around(b.to, minD).setY(rnd(0.7, 1.5));
    b.t = 0;
    b.sit = false;
  };
  const butterflyCount = (h: number): number => {
    if (winter || h >= 19 || h < 6) return 0;
    const wide = clamp((window.innerWidth / window.innerHeight - 0.46) / 1.3, 0, 1);
    const n = lerp(5, BUTTERFLY_MAX, wide) * (look.id === 'autumn' ? 0.6 : 1) * (isLowGraphics() ? 0.6 : 1);
    return Math.round(n);
  };
  const updateButterflies = (dt: number, time: number, n: number): void => {
    flyMesh.mesh.count = n;
    flyMesh.mesh.visible = n > 0;
    for (let i = 0; i < n; i++) {
      const b = butterflies[i];
      const far = Math.hypot(b.p.x - player.x, b.p.z - player.z);
      if (far > 15 || b.p.y < -10) {
        around(b.p, 2.5, b.p.y < -10 ? 1.2 : 1.6).setY(rnd(0.7, 1.4));
        aimButterfly(b, 1.5);
      }
      b.t += dt;
      b.scare = Math.max(0, b.scare - dt);
      if (far < 1.15 && b.scare <= 0) { // yanından geçince kaçışır, sonra başka çiçeğe gider
        aimButterfly(b, 3);
        b.scare = 1.4;
        b.v.set((b.p.x - player.x) * 2.2, 2.1, (b.p.z - player.z) * 2.2);
      }
      let wing: number;
      if (b.sit) {
        wing = 0.85 + 0.55 * Math.sin(time * 2.1 + b.ph);
        if (b.t > 0) aimButterfly(b, 1.5);
      } else {
        const spd = b.scare > 0 ? 3.2 : 1.25;
        _v.subVectors(b.to, b.p);
        const d = _v.length();
        const land = b.flower ? smoothstep(1.3 - d, 0, 1.2) : 0;
        _v.multiplyScalar(spd / Math.max(d, 0.001));
        // Zikzak uçuş: hedefe yaklaşınca azalır
        const w = 1 - land;
        _v.x += Math.sin(time * 2.7 + b.ph) * 1.1 * w;
        _v.z += Math.cos(time * 2.1 + b.ph * 1.7) * 0.9 * w;
        _v.y += (Math.sin(time * 6.3 + b.ph) * 1.0 + (0.95 - b.p.y) * 0.9) * w;
        b.v.lerp(_v, Math.min(1, dt * (3.2 + land * 5)));
        b.p.addScaledVector(b.v, dt);
        b.p.y = Math.max(0.24, b.p.y);
        if (b.v.x * b.v.x + b.v.z * b.v.z > 0.05) {
          let da = Math.atan2(b.v.x, b.v.z) - b.yaw;
          da = Math.atan2(Math.sin(da), Math.cos(da));
          b.yaw += da * Math.min(1, dt * 6);
        }
        wing = 0.25 + Math.sin(time * 21 + b.ph * 3) * 1.0;
        if (b.flower && d < 0.09) { b.sit = true; b.p.copy(b.to); b.t = -rnd(2.5, 6); }
        else if ((!b.flower && d < 0.5) || b.t > 9) aimButterfly(b, 1.5);
      }
      flyMesh.put(i, b.p, b.yaw, b.sit ? 0 : -0.25, 0, b.size);
      flyMesh.pose.setXYZ(i, wing, 0, 0);
      if (onLand(b.p.x, b.p.z, 0.4)) drop(b.p.x, b.p.y, b.p.z, 0.17 * b.size, 0.36);
    }
    if (n) flyMesh.flush();
  };

  // --- Ateş böcekleri (akşam) ve uğur böcekleri (gündüz) ---
  const fireflies: Firefly[] = Array.from({ length: 16 }, () => ({ p: new THREE.Vector3(0, -50, 0), a: Math.random() * TAU, ph: Math.random() * TAU, y: rnd(0.5, 1.7), rate: rnd(0.8, 1.4) }));
  const glowCol = new THREE.Color(0xffd83a);
  const updateFireflies = (dt: number, time: number, k: number): void => {
    if (k <= 0) return;
    for (const f of fireflies) {
      if (Math.hypot(f.p.x - player.x, f.p.z - player.z) > 12 || f.p.y < -10) around(f.p, 1).setY(f.y);
      f.a += Math.sin(time * 0.7 + f.ph) * dt * 1.8;
      f.p.x += Math.sin(f.a) * dt * 0.55;
      f.p.z += Math.cos(f.a) * dt * 0.55;
      f.p.y = f.y + Math.sin(time * 0.9 + f.ph * 2) * 0.3;
      const pulse = Math.pow(0.5 + 0.5 * Math.sin(time * 1.9 * f.rate + f.ph * 3), 2);
      bits.add(GLOW, f.p.x, f.p.y, f.p.z, 0.24 + 0.2 * pulse, glowCol, k * (0.35 + 0.65 * pulse));
    }
  };

  const ladybugs: Ladybug[] = Array.from({ length: 3 }, () => ({ p: new THREE.Vector3(0, -50, 0), yaw: Math.random() * TAU, t: Math.random() * 3, fly: -1, away: rnd(0, 2), turn: 0 }));
  const bugCol = new THREE.Color(0xf0392f);
  const updateLadybugs = (dt: number, time: number, on: boolean): void => {
    for (const l of ladybugs) {
      if (l.away > 0 || !on) {
        l.away -= dt;
        if (l.away <= 0 && on) {
          const f = nearPoint(flowers, 2, 8);
          if (f) l.p.set(f.x + rnd(-0.35, 0.35), 0.075, f.z + rnd(0.15, 0.4));
          else { around(l.p, 2, 1); if (!isFree(l.p.x, l.p.z, 0.2)) { l.away = 0.5; continue; } l.p.y = 0.075; }
          l.fly = -1;
        }
        continue;
      }
      const d = Math.hypot(l.p.x - player.x, l.p.z - player.z);
      if (d > 14) { l.away = 0.5; continue; }
      if (l.fly < 0 && d < 0.95) l.fly = 0;
      if (l.fly >= 0) { // kabuğunu açar, döne döne havalanır
        l.fly += dt;
        const up = Math.max(0, l.fly - 0.18);
        l.yaw += dt * 2.4;
        l.p.x += Math.sin(-l.yaw) * up * dt * 2.4;
        l.p.z -= Math.cos(l.yaw) * up * dt * 2.4;
        l.p.y += up * dt * 3.2;
        if (l.fly > 1.7) { l.away = rnd(5, 9); continue; }
      } else {
        // Biraz yürür, durur, döner
        const walk = Math.sin(time * 0.9 + l.t) > -0.2 ? 1 : 0;
        if (walk) { l.turn = lerp(l.turn, Math.sin(time * 0.6 + l.t * 5) * 1.6, dt * 2); l.yaw += l.turn * dt; }
        l.p.x += Math.sin(-l.yaw) * dt * 0.11 * walk;
        l.p.z -= Math.cos(l.yaw) * dt * 0.11 * walk;
      }
      drop(l.p.x, l.p.y, l.p.z, 0.13, 0.5);
      bits.add(LADYBUG, l.p.x, l.p.y, l.p.z, 0.115, bugCol, l.fly > 1.4 ? (1.7 - l.fly) / 0.3 : 1, l.yaw, l.fly > 0 ? Math.min(1, l.fly * 6) : 0);
    }
  };

  // --- Balık ---
  const fish = { t: -4, on: false, from: new THREE.Vector3(), dir: 0, len: 2, high: 1.7, again: 0, seen: false };
  const inWater = (x: number, z: number) =>
    Math.hypot(x, z) > ISLAND_RADIUS + BEACH_OUT + 0.7 && Math.hypot(x - VALLEY_CENTER.x, z - VALLEY_CENTER.z) > VALLEY_RADIUS + BEACH_OUT + 0.7;
  const splash = (x: number, z: number, big: number): void => {
    for (let i = 0; i < 6; i++) {
      const a = rnd(0, TAU);
      spawn(DROP, x, WATER_Y + 0.08, z, { color: 0xbff0ff, size: rnd(0.045, 0.09) * big, life: 0.9, alpha: 0.95, vx: Math.cos(a) * rnd(0.4, 1.3), vy: rnd(2, 3.6) * big, vz: Math.sin(a) * rnd(0.4, 1.3), gravity: 9, floor: WATER_Y });
    }
    for (let i = 0; i < 2; i++) spawn(RING, x, WATER_Y + 0.05, z, { color: 0xffffff, size: 0.15, grow: 1.1 * big, life: 1.5, alpha: 0.85, t: -i * 0.22 });
  };
  const fishShade = new THREE.Color(0x1f6fa8);
  const updateFish = (dt: number): void => {
    const f = fish;
    f.t += dt;
    if (!f.on) {
      if (f.t < 0) return;
      // Ekranda görünen suda bir yer ara; yoksa biraz sonra yine bak
      for (let i = 0; i < 14; i++) {
        around(_v, 4, 0.95);
        const a = rnd(0, TAU), L = rnd(1.5, 2.2);
        if (!inWater(_v.x, _v.z) || !inWater(_v.x + Math.sin(a) * L, _v.z + Math.cos(a) * L)) continue;
        f.from.copy(_v); f.dir = a; f.len = L; f.high = rnd(1.2, 1.8); f.on = true; f.t = -0.9; f.again = Math.random() < 0.35 ? 1 : 0; f.seen = false;
        return;
      }
      f.t = -1.5;
      return;
    }
    const sx = Math.sin(f.dir), cz = Math.cos(f.dir);
    if (f.t < 0) { // sıçramadan önce suyun altında gölgesi görünür
      const k = f.t;
      bits.add(SHADOW, f.from.x + sx * k * 1.3, WATER_Y + 0.04, f.from.z + cz * k * 1.3, 0.34, fishShade, 0.55 * smoothstep(k, -0.9, -0.5), -f.dir + Math.PI / 2, 0, 1.0);
      return;
    }
    const dur = 0.62 + f.high * 0.2;
    const k = f.t / dur;
    if (!f.seen) { f.seen = true; splash(f.from.x, f.from.z, 0.8); sound('plop', f.from); }
    if (k >= 1) {
      splash(f.from.x + sx * f.len, f.from.z + cz * f.len, 1);
      sound('plop', f.from);
      fishMesh.visible = false;
      f.from.x += sx * (f.len + 0.7); f.from.z += cz * (f.len + 0.7);
      if (f.again-- > 0 && inWater(f.from.x + sx * f.len, f.from.z + cz * f.len)) { f.t = -0.35; f.high *= 0.75; f.seen = false; } else { f.on = false; f.t = -rnd(4, 9); }
      return;
    }
    fishMesh.visible = true;
    fishMesh.position.set(f.from.x + sx * f.len * k, WATER_Y - 0.1 + f.high * 4 * k * (1 - k), f.from.z + cz * f.len * k);
    fishMesh.rotation.set(-Math.atan2(f.high * 4 * (1 - 2 * k), f.len) * 0.85, f.dir, Math.sin(f.t * 22) * 0.14, 'YXZ');
    const st = 1 + 0.12 * Math.abs(1 - 2 * k);
    fishMesh.scale.set(1.65 / st, 1.65 / st, 1.65 * st);
    if (Math.random() < dt * 26) spawn(DROP, fishMesh.position.x, fishMesh.position.y, fishMesh.position.z, { color: 0xd9f6ff, size: 0.045, life: 0.7, vx: rnd(-0.3, 0.3), vy: 0.4, vz: rnd(-0.3, 0.3), gravity: 8, floor: WATER_Y });
  };

  // --- Yürüme izleri: toz, ağaçtan yaprak, eğilme ---
  const last = new THREE.Vector3(NaN, 0, 0);
  const wake = new THREE.Vector2(1e4, 1e4);
  const treeWait = TREE_SPOTS.map(() => 0);
  let stepAcc = 0;
  let speed = 0;
  let foot = 1;
  const dustCol = winter ? 0xffffff : _c.setHex(look.grass).lerp(new THREE.Color(0xfff6e0), 0.78).getHex();
  const puffAt = (x: number, z: number, n: number, power: number): void => {
    const soil = PLOT_POSITIONS.some((q) => Math.abs(q.x - x) < 1.55 && Math.abs(q.z - z) < 1.55);
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU);
      spawn(PUFF, x + Math.cos(a) * 0.08, 0.09, z + Math.sin(a) * 0.08, { color: soil ? 0xd9ae82 : dustCol, size: rnd(0.09, 0.13), grow: 0.16 * power, life: rnd(0.42, 0.65), alpha: 0.8, vx: Math.cos(a) * 0.7 * power, vy: rnd(0.35, 0.7), vz: Math.sin(a) * 0.7 * power });
    }
  };
  const updateSteps = (dt: number): void => {
    const jump = !(Math.hypot(player.x - last.x, player.z - last.z) < 1.5); // ilk kare ya da ışınlanma
    const sp = jump || dt <= 0 ? 0 : Math.hypot(player.x - last.x, player.z - last.z) / dt;
    const was = speed;
    speed += (sp - speed) * Math.min(1, dt * 12);
    const back = Math.atan2(last.x - player.x, last.z - player.z);
    if (jump) wake.set(player.x, player.z);
    if (sp > 1.6) {
      stepAcc += dt * sp;
      if (stepAcc > 1.05) { // iki adımda bir, ayağın arkasında
        stepAcc = 0;
        foot = -foot;
        puffAt(player.x + Math.sin(back) * 0.2 + Math.cos(back) * 0.13 * foot, player.z + Math.cos(back) * 0.2 - Math.sin(back) * 0.13 * foot, 1, 0.6);
      }
    } else if (was > 2.4 && speed < 2.4 && sp < 1) puffAt(player.x, player.z, 5, 1);
    last.copy(player);
    // Eğilme: iz noktası oyuncuyu geriden izler, aradaki fark titremeyi verir
    wake.lerp(_w.set(player.x, player.z), Math.min(1, dt * 2.6));
    pushUniform.value.set(player.x, player.z, wake.x, wake.y);
    pushPower.value.set(0.8 + 0.2 * Math.min(1, speed / 4), clamp(Math.hypot(wake.x - player.x, wake.y - player.z) - 0.15, 0, 1));
    // Ağaç altından geçerken üstten yaprak (kışın kar)
    for (let i = 0; i < TREE_SPOTS.length; i++) {
      treeWait[i] = Math.max(0, treeWait[i] - dt);
      const q = TREE_SPOTS[i];
      if (treeWait[i] > 0 || speed < 1 || Math.hypot(q.x - player.x, q.z - player.z) > 1.9 || (opts.treeUp && !opts.treeUp(i))) continue;
      treeWait[i] = rnd(3.5, 6);
      const n = 4 + Math.floor(Math.random() * 3);
      for (let k = 0; k < n; k++) {
        // Tacın kameraya bakan (güney) kenarından: arkadan düşen yaprak görünmez
        const a = Math.atan2(player.x - q.x, player.z - q.z) * 0.6 + rnd(-0.8, 0.8), r = rnd(1.25, 1.75);
        const x = q.x + Math.sin(a) * r, z = q.z + Math.cos(a) * r + 0.25, y = rnd(1.7, 2.5);
        if (winter) spawn(PUFF, x, y, z, { color: 0xffffff, size: rnd(0.07, 0.13), life: 1.1, alpha: 0.95, vy: -0.3, gravity: 5, floor: 0.06, t: -k * 0.07 });
        else spawn(LEAF, x, y, z, { color: pick(look.leaves), size: rnd(0.13, 0.19), life: rnd(4.2, 5.4), gravity: rnd(0.85, 1.15), floor: 0.06, spin: rnd(-1, 1), t: -k * 0.12, vx: rnd(-0.15, 0.15), vz: rnd(0, 0.2) });
      }
    }
  };
  const _w = new THREE.Vector2();

  return {
    group,
    update(time: number, dt: number, playerPos: THREE.Vector3): void {
      player.copy(playerPos);
      const h = hour();
      bits.begin();
      updateSteps(dt);
      updateBirds(dt, time, speed);
      updateButterflies(dt, time, butterflyCount(h));
      const dusk = winter ? 0 : h >= 19 ? smoothstep(h, 19, 19.6) : h < 5 ? 1 : 0;
      updateFireflies(dt, time, dusk);
      updateLadybugs(dt, time, !winter && h >= 6 && h < 19);
      updateFish(dt);
      updateMotes(dt);
      bits.end();
    },
  };
}
