import * as THREE from 'three';
import type { SeasonId } from '../data/seasons';
import { beforeDraw, view, type View } from './stage';

/**
 * Dış dünyanın ışığı: sıcak öğleden sonra güneşi + serin gök. Gölge kutusu her karede kameranın gördüğü yere oturur:
 * aynı harita boyutunda daha keskin gölge, kutunun dışındaki nesneler gölge geçişine hiç girmez.
 */
const LOOK: Record<SeasonId, { sun: number; sunK: number; sky: number; ground: number; skyK: number }> = {
  spring: { sun: 0xfff3e2, sunK: 2.15, sky: 0xe2eeff, ground: 0xa8cf92, skyK: 1.42 },
  summer: { sun: 0xffefd6, sunK: 2.25, sky: 0xdcebff, ground: 0xa6cb88, skyK: 1.4 },
  autumn: { sun: 0xffe3c0, sunK: 2.4, sky: 0xe6e8ff, ground: 0xcfb482, skyK: 1.48 },
  winter: { sun: 0xfff0dc, sunK: 1.85, sky: 0xc9dcff, ground: 0xb4c8e6, skyK: 1.5 },
};

/** Güneşin yönü (hedeften ışığa). */
const DIR = new THREE.Vector3(9, 18, 7).normalize();

export function addDaylight(scene: THREE.Scene, season: SeasonId): THREE.DirectionalLight {
  const L = LOOK[season];
  scene.add(new THREE.HemisphereLight(L.sky, L.ground, L.skyK));
  const sun = new THREE.DirectionalLight(L.sun, L.sunK);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 2.6;
  // Gölge sürümleri asıl yüzeyden birkaç santim taşabilir: pay o kadar.
  sun.shadow.bias = -0.0012;
  sun.shadow.normalBias = 0.045;
  // Gölge kutusunun kenarları dünya eksenlerine yakın dursun (kamera kuzeye bakar): boşa giden alan azalır.
  sun.shadow.camera.up.set(0, 0, -1);
  scene.add(sun, sun.target);
  beforeDraw(sun, (v) => fit(sun, v), -10);
  return sun;
}

const right = new THREE.Vector3(), up = new THREE.Vector3(), corner = new THREE.Vector3(), mid = new THREE.Vector3();
const inv = new THREE.Matrix4();
right.crossVectors(new THREE.Vector3(0, 0, -1), DIR).normalize();
up.crossVectors(DIR, right).normalize();

/** Kameranın yerde gördüğü dörtgeni (en çok bu kadar uzağa) ışık düzlemine oturtur. */
const REACH = 27;
function fit(sun: THREE.DirectionalLight, v: View): void {
  if (!v.shadowTurn && v.shadowBox) return; // harita bu karede yenilenmiyor: kutu da yerinde kalır
  inv.multiplyMatrices(v.camera.matrixWorld, v.camera.projectionMatrixInverse);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const add = (p: THREE.Vector3) => {
    const x = p.dot(right), y = p.dot(up);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  };
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    corner.set(sx, sy, 0.5).applyMatrix4(inv).sub(v.eye).normalize();
    // Işın yere (y=0) kadar; ufka bakıyorsa REACH kadar.
    const t = corner.y < -0.05 ? Math.min(-v.eye.y / corner.y, REACH) : REACH;
    corner.multiplyScalar(t).add(v.eye);
    add(corner);
    // Üst kenarda yüksek nesneler de gölge alır (çatı, ağaç): 4 birim yukarısı.
    corner.y += 4;
    add(corner);
  }
  sun.shadow.radius = v.cheapShadow ? 1.5 : 2.6; // 2'nin altı: 4 okumalı ucuz süzgeç (shadow.ts)
  const w = quant(x1 - x0), h = quant(y1 - y0);
  const size = sun.shadow.mapSize;
  // Harita pikseline yapıştır: yürürken gölge kenarı titremesin.
  const px = w / size.x, py = h / size.y;
  const cx = Math.round((x0 + x1) / 2 / px) * px, cy = Math.round((y0 + y1) / 2 / py) * py;
  mid.copy(right).multiplyScalar(cx).addScaledVector(up, cy);
  // Hedefi zemine yakın tut (derinlik aralığı dar kalsın).
  mid.addScaledVector(DIR, -mid.y / DIR.y);
  sun.target.position.copy(mid);
  sun.position.copy(mid).addScaledVector(DIR, 30);
  const sc = sun.shadow.camera;
  if (sc.right !== w / 2 || sc.top !== h / 2) {
    sc.left = -w / 2; sc.right = w / 2; sc.top = h / 2; sc.bottom = -h / 2; sc.near = 2; sc.far = 58;
    sc.updateProjectionMatrix();
  }
  sun.updateMatrixWorld();
  sun.target.updateMatrixWorld();
  sun.shadow.updateMatrices(sun);
  view.shadowBox = sun.shadow.getFrustum();
}
const quant = (x: number) => Math.ceil(x / 2) * 2;
