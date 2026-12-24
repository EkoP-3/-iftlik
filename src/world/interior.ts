import * as THREE from 'three';
import { ContactShadows } from '../render/contact';
import { glowMesh, roomMesh, seeded } from '../render/build';
import { modelGeo } from '../render/models';
import { Motes } from '../render/motes';
import { Smoke } from '../render/smoke';
import { toon } from '../render/toon';
import type { Obstacle } from './environment';
import { Nine } from './nine';
import { windowView } from './season';

/**
 * Mantar evin içi: yuvarlak oda, kamera tarafı (güney) alçak "kesit" duvar. Oda ve eşya tek modeldir (in_room), ışık saçan
 * parçalar (pencere, ateş, lamba) ayrı ve ışıksız çizilir (in_glow). Yerler: tools/blender/interior.py.
 */
export const ROOM_R = 6.2;
export const ROOM_WALK_R = 5.3;
export const INTERIOR_ENTRY = new THREE.Vector3(0, 0, 3.5);
export const EXIT_POS = new THREE.Vector3(0, 0, 5.1);
export const NINE_POS = new THREE.Vector3(0.6, 0, -2.0);
/** Konuşurken oyuncunun durduğu yer: Nine'nin yanı (kamera ikisini birden görsün). */
export const TALK_SPOT = new THREE.Vector3(2.05, 0, -1.4);

/** Arka duvar açısı: a = 0 doğu, π/2 kuzey (arka), π batı. */
const onWall = (a: number, inset = 0.05): [number, number] => [(ROOM_R - inset) * Math.cos(a), -(ROOM_R - inset) * Math.sin(a)];
/** Duvardan odanın merkezine bakan yön (Y dönüşü). */
const faceIn = (a: number) => Math.atan2(-Math.cos(a), Math.sin(a));

function photoTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 200;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffe9c2'; g.fillRect(0, 0, 256, 200);
  g.fillStyle = '#bfe8ff'; g.fillRect(0, 0, 256, 110);
  g.fillStyle = '#8fd16a'; g.beginPath(); g.ellipse(128, 200, 190, 90, 0, 0, Math.PI * 2); g.fill();
  // Dede: hasır şapka, bıyık
  const head = (x: number, y: number) => { g.fillStyle = '#ffd9bd'; g.beginPath(); g.arc(x, y, 30, 0, Math.PI * 2); g.fill(); };
  g.fillStyle = '#7cb0e8'; g.beginPath(); g.ellipse(80, 160, 40, 46, 0, 0, Math.PI * 2); g.fill();
  head(80, 104);
  g.fillStyle = '#f6d36b'; g.beginPath(); g.ellipse(80, 80, 48, 10, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(80, 72, 26, 16, 0, Math.PI, 0); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(72, 116, 12, 5, 0.3, 0, Math.PI * 2); g.ellipse(88, 116, 12, 5, -0.3, 0, Math.PI * 2); g.fill();
  // Nine: mantar şapka
  g.fillStyle = '#a98be0'; g.beginPath(); g.ellipse(176, 162, 40, 44, 0, 0, Math.PI * 2); g.fill();
  head(176, 108);
  g.fillStyle = '#ff5d5d'; g.beginPath(); g.ellipse(176, 86, 40, 26, 0, Math.PI, 0); g.fill();
  g.fillStyle = '#fff'; for (const [x, y] of [[164, 74], [186, 70], [198, 82]]) { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); }
  // Gözler ve gülümsemeler
  g.strokeStyle = '#3a2a30'; g.lineWidth = 4; g.lineCap = 'round';
  for (const [x, y] of [[70, 102], [90, 102], [166, 106], [186, 106]]) { g.beginPath(); g.arc(x, y + 2, 5, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
  g.beginPath(); g.arc(176, 116, 8, 0.2, Math.PI - 0.2); g.stroke();
  // Kalp
  g.fillStyle = '#ff6b8a';
  g.beginPath(); g.moveTo(128, 70); g.bezierCurveTo(108, 50, 112, 30, 128, 42); g.bezierCurveTo(144, 30, 148, 50, 128, 70); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface Interior {
  scene: THREE.Scene;
  nine: Nine;
  obstacles: Obstacle[];
  sun: THREE.DirectionalLight;
  update(time: number, dt: number): void;
}

/** Eşyanın zemindeki izi (x, z, yarıçap). Duvara dayalı uzun eşya birkaç daireyle örtülür. */
function footprints(): Obstacle[] {
  const o: [number, number, number][] = [
    [...onWall(0.86 * Math.PI, 1.05), 0.7], // soba
    [-3.3, -1.6, 0.8], [-2.3, -2.2, 0.3], // koltuk, örgü sepeti
    [-2.5, 1.2, 0.9], [-1.35, 1.55, 0.36], [-2.8, 2.35, 0.36], // çay masası ve mantar tabureler
    [...onWall(0.55 * Math.PI, 0.7), 0.6], [...onWall(0.475 * Math.PI, 0.55), 0.5], [...onWall(0.6 * Math.PI, 0.7), 0.5], // saksı tezgâhı
    [-4.4, 2.4, 0.55], [4.2, 2.6, 0.48], [-1.6, 4.4, 0.32], [1.6, 4.4, 0.32], [-3.6, 4.0, 0.35], [3.5, 4.1, 0.35], // saksılar, köşe mantarları
    [3.0, -3.7, 0.55], // mantar lamba
    [...onWall(0.22 * Math.PI, 0.45), 0.6], // minderli sandık
    [NINE_POS.x, NINE_POS.z, 0.5],
  ];
  for (const a of [0.655, 0.71, 0.765]) o.push([...onWall(a * Math.PI, 0.5), 0.8]); // mutfak tezgâhı
  for (const a of [-0.06, 0.08]) for (const d of [-0.115, 0, 0.115]) o.push([...onWall(a * Math.PI + d, 0.8), 0.46]); // sera yatakları
  return o.map(([x, z, r]) => ({ x, z, r }));
}

export function buildInterior(): Interior {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x2c2233);
  const r = seeded(31);
  scene.add(roomMesh(modelGeo('in_room')), glowMesh(windowView(modelGeo('in_glow'))));

  // Dedeyle Nine'nin fotoğrafı (çerçevesi modelde)
  const photoA = 0.68 * Math.PI;
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.82), new THREE.MeshBasicMaterial({ map: photoTexture() }));
  const [px, pz] = onWall(photoA, 0.21);
  photo.position.set(px, 2.15, pz);
  photo.rotation.y = faceIn(photoA);
  scene.add(photo);

  // Çay masası: teraryumun cam kubbesi ve demliğin buharı
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xdff6ff, { rim: 0.6, opacity: 0.35 }));
  glass.scale.setScalar(0.26);
  glass.position.set(-2.7, 0.86, 1.58);
  const steam = new Smoke([-2.26, 1.24, 1.2], { rise: 0.75, size: 0.1, count: 3, speed: 0.22, alpha: 0.5 });
  scene.add(glass, steam.mesh);

  // --- Nine ---
  const nine = new Nine();
  nine.root.position.copy(NINE_POS);
  scene.add(nine.root);

  // --- Işıklar: sıcak, akşamüstü havası ---
  scene.add(new ContactShadows(0x6e5648).mesh); // karakterlerin ayak altı gölgesi
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x8a6a4a, 1.35));
  const sun = new THREE.DirectionalLight(0xffe6c4, 1.25);
  sun.position.set(3, 10, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera;
  sc.left = -8; sc.right = 8; sc.top = 8; sc.bottom = -8; sc.near = 1; sc.far = 30;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const [stx, stz] = onWall(0.86 * Math.PI, 1.05);
  const inward = new THREE.Vector3(-stx, 0, -stz).normalize();
  // Alçakta ve ocağın ağzında: yandaki koltuğun sırtını parlatmaz, sıcaklığı yere düşer.
  const stoveLight = new THREE.PointLight(0xffa04a, 2.6, 5, 1.6);
  stoveLight.position.set(stx + inward.x * 1.0, 0.55, stz + inward.z * 1.0);
  const lampLight = new THREE.PointLight(0xffd59a, 3, 6, 2);
  lampLight.position.set(3.0, 0.55, -3.1);
  scene.add(stoveLight, lampLight);

  // --- Ateş böcekleri ---
  scene.add(new Motes(Array.from({ length: 16 }, () => {
    const a = r() * Math.PI * 2, d = 1 + r() * 4;
    return { at: [Math.cos(a) * d, 1.2 + r() * 1.8, Math.sin(a) * d * 0.8 - 0.8], around: 0.35 + r() * 0.5, speed: (0.3 + r() * 0.5) * (r() < 0.5 ? -1 : 1) };
  }), 0xffe27a, 0.13, { twinkle: 0.85 }).mesh);

  return {
    scene,
    nine,
    obstacles: footprints(),
    sun,
    update(time: number, dt: number) {
      stoveLight.intensity = 2.6 + Math.sin(time * 9) * 0.32 + Math.sin(time * 23) * 0.2;
      steam.update(true, dt);
      nine.update(dt, time);
    },
  };
}
