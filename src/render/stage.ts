import * as THREE from 'three';
import { pass } from './lod';
import { smoothShadows } from './shadow';
import { setOutlineResolution } from './outline';
import { qualityTier, TIER_RATIO } from './quality';

/**
 * Çizim öncesi ortak hazırlık: her karede bir kez, sahne çizilmeden hemen önce kamera bilgisi çıkarılır, ayrıntı kademesi
 * ölçütü (lod.ts) kurulur ve kayıtlı işler (kare dışını eleme, gölge kutusu, saydamlaşma) çalıştırılır.
 */
export interface View {
  scene: THREE.Object3D;
  camera: THREE.PerspectiveCamera;
  eye: THREE.Vector3;
  frustum: THREE.Frustum;
  /** Gölge kutusu (gündüz ışığı kuruluysa): dışında kalan nesnenin gölgesi çizilmez. */
  shadowBox: THREE.Frustum | null;
  low: boolean;
  /** Ucuz gölge süzgeci (orta ve altı). */
  cheapShadow: boolean;
  /** Gölge haritası bu karede yenilenecek mi? Orta ve altında iki karede bir. */
  shadowTurn: boolean;
}

interface Job { root: THREE.Object3D; fn: (v: View) => void; order: number }
const jobs: Job[] = [];

/** `root` çizilen sahnede ve görünürken her karede çağrılır. order küçük olan önce. */
export function beforeDraw(root: THREE.Object3D, fn: (v: View) => void, order = 0): void {
  jobs.push({ root, fn, order });
  jobs.sort((a, b) => a.order - b.order);
}

function shownIn(o: THREE.Object3D, scene: THREE.Object3D): boolean {
  let a: THREE.Object3D | null = o;
  while (a) {
    if (!a.visible) return false;
    if (a === scene) return true;
    a = a.parent;
  }
  return false;
}

/** Yalnız gölgeye giren vekillerin katmanı: kamera bu katmanı görmez, ışıklar görür. */
export const SHADOW_LAYER = 1;

const known = new WeakSet<THREE.Object3D>();
const vp = new THREE.Matrix4();
const size = new THREE.Vector2();
export const view: View = {
  scene: null as unknown as THREE.Object3D, camera: null as unknown as THREE.PerspectiveCamera,
  eye: new THREE.Vector3(), frustum: new THREE.Frustum(), shadowBox: null, low: false, cheapShadow: false, shadowTurn: true,
};

/** Oyunun çizicisine bir kez takılır. Takılmayan çizicilerde (portre vb.) modeller hep en ayrıntılı hâliyle çizilir. */
export function installStage(renderer: THREE.WebGLRenderer): void {
  smoothShadows();
  let tier = -1, turn = 0;
  let last: THREE.Object3D | null = null;
  renderer.shadowMap.autoUpdate = false;
  const draw = renderer.render.bind(renderer);
  const shadow = renderer.shadowMap.render.bind(renderer.shadowMap);
  renderer.shadowMap.render = (lights, scene, camera) => {
    pass.shadow = true;
    shadow(lights, scene, camera);
    pass.shadow = false;
  };
  renderer.render = (scene, camera) => {
    const cam = camera as THREE.PerspectiveCamera;
    if (!cam.isPerspectiveCamera) { draw(scene, camera); return; }
    if (!known.has(scene)) {
      known.add(scene);
      scene.traverse((o) => { const l = o as THREE.DirectionalLight; if (l.isLight && l.shadow) l.shadow.camera.layers.enable(SHADOW_LAYER); });
    }
    cam.updateMatrixWorld();
    view.scene = scene;
    view.camera = cam;
    view.eye.setFromMatrixPosition(cam.matrixWorld);
    view.frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    // Portre çekilirken (makas açık) değil: çözünürlük değişince görüntü alanı sıfırlanır.
    if (tier !== qualityTier() && !renderer.getScissorTest()) {
      tier = qualityTier();
      view.low = tier >= 2;
      view.cheapShadow = tier >= 1;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, TIER_RATIO[tier]));
      setOutlineResolution(renderer);
    }
    const changed = last !== scene;
    if (changed) view.shadowBox = null;
    last = scene;
    view.shadowTurn = changed || !view.cheapShadow || ++turn % 2 === 0;
    renderer.shadowMap.needsUpdate = view.shadowTurn;
    // Ekranda bir birimin kaç piksel ettiği (büyük ekranda sınırlı: üçgen sayısı ekranla sınırsız büyümesin).
    const k = Math.min(1300, renderer.getDrawingBufferSize(size).y / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)));
    pass.tol = (view.low ? 1.3 : 1.1) / k;
    pass.eye.copy(view.eye);
    pass.frame++;
    for (const j of jobs) if (shownIn(j.root, scene)) j.fn(view);
    pass.on = true;
    draw(scene, camera);
    pass.on = false;
  };
}
