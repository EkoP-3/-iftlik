import * as THREE from 'three';
import { levelsOf } from './lod';
import { beforeDraw, type View } from './stage';

/**
 * Önü kapatan nesneler: oyuncu bir binanın ya da ağacın arkasına geçince, kamerayla arasında kalan yüzeylerde
 * oyuncunun çevresini gösteren yumuşak kenarlı, noktalı bir açıklık belirir. Nokta deseni piksel atar (saydamlık
 * değil): sıralama sorunu ve ek geçiş yoktur, gölge olduğu gibi kalır.
 */
export const peekUniform = { value: new THREE.Vector4(0, 0, 0, 0) };
/** Konuşurken oyuncudan karşıdakine uzanan yol: açıklık ikisini de kapsar. Konuşma yokken sıfırdır. */
const reach = { value: new THREE.Vector3() };
/** Açıklığı kullanan her gölgelendiriciye eklenen değişkenler. */
export const PEEK_UNIFORMS = { uPeek: peekUniform, uPeekTo: reach };

export const PEEK_DECL = /* glsl */ `
uniform vec4 uPeek; // oyuncu (xyz), açıklık gücü (w)
uniform vec3 uPeekTo; // konuşulana uzanan yol
/** Ekranda oyuncuya (ya da konuşulanla arasındaki çizgiye) uzaklık, dünya birimiyle; y: oradaki kişinin ne kadar önünde. */
vec2 peekAt(vec3 wpos) {
  vec3 pax = uPeek.xyz - cameraPosition;
  float plen = length(pax);
  pax /= plen;
  vec3 pv = wpos - cameraPosition;
  float pt = dot(pv, pax);
  // Açıklık ekranda yuvarlak kalsın diye uzaklık oyuncunun durduğu yere taşınır.
  vec3 poff = (pv - pax * pt) * (plen / max(pt, 0.1));
  float deep = dot(uPeekTo, pax);
  vec3 side = uPeekTo - pax * deep;
  float along = clamp(dot(poff, side) / max(dot(side, side), 1e-4), 0.0, 1.0);
  poff -= side * along;
  // Kişinin üstünde kalan (arkasındaki ağaç, çatı) kapatmaz: açıklık yukarı doğru dar.
  vec3 pup = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  poff += pup * max(dot(poff, pup), 0.0) * 0.75;
  return vec2(length(poff), plen + deep * along - pt);
}
float peekDither(vec2 p) {
  // 4x4 Bayer sırası (0..1)
  vec2 q = floor(mod(p, 4.0));
  vec2 a = mod(q, 2.0), b = floor(q / 2.0);
  float lo = mod(a.x * 2.0 + a.y * 3.0 - a.x * a.y * 4.0 + 4.0, 4.0);
  float hi = mod(b.x * 2.0 + b.y * 3.0 - b.x * b.y * 4.0 + 4.0, 4.0);
  return (lo * 4.0 + hi + 0.5) / 16.0;
}`;

export const PEEK_BODY = /* glsl */ `
  if (uPeek.w > 0.01) {
    vec2 pk = peekAt(vSWPos);
    float open = (1.0 - smoothstep(1.55, 3.1, pk.x)) * smoothstep(0.55, 1.5, pk.y);
    if (peekDither(gl_FragCoord.xy) < open * uPeek.w * 0.97) discard;
  }
`;

/**
 * Düz (toon olmayan) materyale aynı açıklığı ekler: bina kesilince tabelası havada kalmasın.
 */
export function peekable<T extends THREE.Material>(mat: T): T {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, PEEK_UNIFORMS);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSWPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvSWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSWPos;\n${PEEK_DECL}`)
      .replace('void main() {', `void main() {\n${PEEK_BODY}`);
  };
  mat.customProgramCacheKey = () => 'aciklik';
  return mat;
}

interface Occluder { geo: () => THREE.BufferGeometry; m: THREE.Matrix4; on: () => boolean; mesh?: THREE.Mesh }
const occluders: Occluder[] = [];

/** Oyuncunun önünü kapatabilecek nesne (bina, büyük ağaç). Sınama gölge sürümüyle yapılır: ucuzdur. */
export function addOccluder(mesh: THREE.Mesh): void {
  occluders.push({ geo: () => mesh.geometry, m: mesh.matrixWorld, on: () => shownUp(mesh), mesh });
}
export function dropOccluder(mesh: THREE.Mesh): void {
  const i = occluders.findIndex((o) => o.mesh === mesh);
  if (i >= 0) occluders.splice(i, 1);
}
/** Sürüdeki tek kopya (ağaç). */
export function addOccluderCopy(geo: THREE.BufferGeometry, m: THREE.Matrix4): void {
  occluders.push({ geo: () => geo, m, on: () => true });
}

function shownUp(o: THREE.Object3D): boolean {
  let top = o;
  for (let a: THREE.Object3D | null = o; a; a = a.parent) { if (!a.visible) return false; top = a; }
  return (top as THREE.Scene).isScene === true;
}

const ray = new THREE.Raycaster();
const hits: THREE.Intersection[] = [];
const probe = new THREE.Vector3();
const ball = new THREE.Sphere();
const scratch = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
let goal = 0, clock = 0, last = 0;

/** Oyuncunun konumu her karede buradan okunur. partner: konuşulan kişinin yeri (konuşma yoksa null). */
export function watchPeek(scene: THREE.Object3D, focus: THREE.Vector3, partner: () => THREE.Vector3 | null = () => null): void {
  beforeDraw(scene, (v) => step(v, focus, partner()), -5);
}

/** Ne kadarı kapalı: bacak ve göğüs 2'şer, baş ve iki yan 1'er puan. Tek bir dal için açılıp kapanmasın diye 2 puan aranır. */
function blocked(v: View, p: THREE.Vector3): number {
  let n = 0;
  for (const [dx, y, puan] of [[0, 0.4, 2], [0, 0.8, 2], [0, 1.55, 1], [-0.4, 1.1, 1], [0.4, 1.1, 1]] as const) {
    probe.set(p.x + dx, p.y + y, p.z);
    ray.far = probe.distanceTo(v.eye) - 0.9;
    ray.set(v.eye, probe.sub(v.eye).normalize());
    for (const o of occluders) {
      const g = o.geo();
      if (!g.boundingSphere || !ray.ray.intersectsSphere(ball.copy(g.boundingSphere).applyMatrix4(o.m)) || !o.on()) continue;
      scratch.geometry = levelsOf(g)?.shadow ?? g;
      scratch.matrixWorld.copy(o.m);
      hits.length = 0;
      scratch.raycast(ray, hits);
      if (hits.length) { n += puan; break; }
    }
    if (n >= 2) break;
  }
  return n;
}

const to = new THREE.Vector3();

function step(v: View, p: THREE.Vector3, partner: THREE.Vector3 | null): void {
  const now = performance.now();
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  clock -= dt;
  if (clock <= 0) { clock = 0.09; goal = blocked(v, p) >= 2 || (partner && blocked(v, partner) >= 2) ? 1 : 0; }
  const u = peekUniform.value;
  u.set(p.x, p.y + 0.95, p.z, u.w + (goal - u.w) * Math.min(1, dt * 7));
  // Konuşma bitince açıklık karşıdakinden oyuncuya doğru toplanır.
  if (partner) to.copy(partner).sub(p); else to.set(0, 0, 0);
  reach.value.lerp(to, Math.min(1, dt * 8));
}
