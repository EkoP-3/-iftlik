import * as THREE from 'three';
import type { Mood } from '../data/quests';
import { outlineUniforms } from './outline';

/**
 * Portre stüdyosu: ışık, fon ve kadraj. Oyundaki 3B portreler (portrait.ts) ve sipariş panosundaki köylülerin hazır
 * resimleri (tools/portreler, `npm run koyluler`) burada çekilir; böylece bütün yüzler aynı ışıkta durur.
 */

/** Kenar uzunluğu (piksel). En büyük kullanım 92 birim: 3x ekranda 276 piksel. */
export const SIZE = 288;

export interface Studio { scene: THREE.Scene; camera: THREE.PerspectiveCamera; canvas: HTMLCanvasElement }
/** Kadraj: bakılan yükseklik, görünen yarı yükseklik, gövdenin yana dönüşü. */
export type Frame = [y: number, half: number, yaw: number];

/** Işık türleri dış dünyayla aynıdır (gök + gölgeli güneş + sis): materyal yeniden derlenmez. */
export function buildStudio(): Studio {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffffff, 900, 1000);
  scene.add(new THREE.HemisphereLight(0xf4f4ff, 0xe9cdb8, 1.75));
  const sun = new THREE.DirectionalLight(0xfff0dc, 1.75);
  sun.position.set(-2.2, 3.4, 5.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 2.6;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.03;
  const c = sun.shadow.camera;
  c.left = -1.5; c.right = 1.5; c.top = 1.5; c.bottom = -1.5; c.near = 1; c.far = 12;
  sun.target.position.set(0, 0.95, 0);
  scene.add(sun, sun.target);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  return { scene, camera: new THREE.PerspectiveCamera(22, 1, 0.5, 30), canvas };
}

const view4 = new THREE.Vector4(), scissor4 = new THREE.Vector4();

/** Kişiyi çizicinin tuvalinin köşesine çizer, fonuyla birlikte stüdyo tuvaline kopyalar. `draw`: çizicinin asıl render işlevi. */
export function takeShot(
  st: Studio, renderer: THREE.WebGLRenderer, draw: (scene: THREE.Object3D, camera: THREE.Camera) => void,
  root: THREE.Object3D, [y, half, yaw]: Frame, bg: string, mood: Mood,
): boolean {
  const el = renderer.domElement;
  const n = Math.min(SIZE, el.width, el.height), pr = renderer.getPixelRatio();
  if (n < 64) return false;
  root.rotation.y = yaw;
  const cam = st.camera, dist = half / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  cam.position.set(0, y + dist * 0.1, dist);
  cam.lookAt(0, y, 0);

  renderer.getViewport(view4);
  renderer.getScissor(scissor4);
  const test = renderer.getScissorTest();
  const res = outlineUniforms.uRes.value.clone(), px = outlineUniforms.uPx.value;
  renderer.setViewport(0, 0, n / pr, n / pr);
  renderer.setScissor(0, 0, n / pr, n / pr);
  renderer.setScissorTest(true);
  // Kontur piksel kalınlığındadır: çekim boyutuna göre ayarlanır.
  outlineUniforms.uRes.value.set(n, n);
  outlineUniforms.uPx.value = (1.7 * n) / 256;
  let ok = false;
  try {
    draw(st.scene, cam);
    const g = st.canvas.getContext('2d');
    if (g && !renderer.getContext().isContextLost()) {
      backdrop(g, bg);
      g.drawImage(el, 0, el.height - n, n, n, 0, 0, SIZE, SIZE);
      extras(g, mood);
      ok = true;
    }
  } finally {
    outlineUniforms.uRes.value.copy(res);
    outlineUniforms.uPx.value = px;
    renderer.setViewport(view4);
    renderer.setScissor(scissor4);
    renderer.setScissorTest(test);
  }
  return ok;
}

/** Yumuşak renkli fon: ortası aydınlık, kenarı kişinin rengi. */
function backdrop(g: CanvasRenderingContext2D, bg: string): void {
  const deep = `#${new THREE.Color(bg).lerp(new THREE.Color(0xc9a58c), 0.3).getHexString()}`;
  const r = g.createRadialGradient(SIZE * 0.42, SIZE * 0.36, SIZE * 0.05, SIZE * 0.5, SIZE * 0.5, SIZE * 0.72);
  r.addColorStop(0, '#ffffff');
  r.addColorStop(0.45, bg);
  r.addColorStop(1, deep);
  g.fillStyle = r;
  g.fillRect(0, 0, SIZE, SIZE);
}

/** Duygu süsleri: sevgide iki kalp, üzgünde damla. */
function extras(g: CanvasRenderingContext2D, mood: Mood): void {
  const k = SIZE / 100;
  const heart = (x: number, y: number, r: number, a: number) => {
    g.save();
    g.translate(x * k, y * k);
    g.rotate(a);
    g.scale(r * k, r * k);
    g.beginPath();
    g.moveTo(0, 0.95);
    g.bezierCurveTo(-1.5, -0.1, -0.95, -1.15, 0, -0.45);
    g.bezierCurveTo(0.95, -1.15, 1.5, -0.1, 0, 0.95);
    g.fillStyle = '#ff6b8a';
    g.strokeStyle = '#ffffff';
    g.lineWidth = 0.34;
    g.lineJoin = 'round';
    g.stroke();
    g.fill();
    g.restore();
  };
  if (mood === 'love') { heart(83, 27, 6.2, 0.22); heart(16, 36, 4.6, -0.25); }
}
