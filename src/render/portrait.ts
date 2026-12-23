import * as THREE from 'three';
import type { Mood } from '../data/quests';
import type { Wearable } from '../data/wearables';
import { Figure, type FigureId } from '../world/figure';
import { Player } from '../world/player';
import { outlineUniforms } from './outline';

/**
 * 3B portreler: konuşma paneli, görev yuvarlakları ve Defter'deki yüzler, dünyadaki modelin kendisinden çekilir
 * (giydikleri, şapkası ve o anki duygusuyla). Çekim ana çizicinin tuvalinin köşesinde, asıl kareden hemen önce yapılır:
 * ikinci WebGL bağlamı ve GPU'dan okuma beklemesi yoktur, köşe aynı karede asıl çizimle örtülür. Sonuç veri adresi
 * olarak saklanır; hazır olana kadar (ya da çekim olmazsa) çağıranın verdiği çizim görünür.
 */
export type Who = FigureId | 'you';
interface Shot { key: string; who: Who; mood: Mood; worn: readonly Wearable[]; hat: string; bg: string; urgent: boolean; tries: number }

/** Kenar uzunluğu (piksel). En büyük kullanım 92 birim: 3x ekranda 276 piksel. */
const SIZE = 288;

/** Kadraj: bakılan yükseklik, görünen yarı yükseklik, gövdenin yana dönüşü. */
const FRAME: Record<Who, [y: number, half: number, yaw: number]> = {
  you: [1.40, 0.76, -0.16],
  nine: [1.27, 0.68, -0.14],
  diken: [1.03, 0.61, -0.16],
  pamuk: [1.12, 0.64, -0.12],
  virak: [1.07, 0.64, -0.14],
  findik: [0.99, 0.62, -0.16],
  bilge: [1.03, 0.60, -0.10],
  mirnav: [1.03, 0.60, -0.16],
  cingil: [1.01, 0.61, -0.16],
};

const done = new Map<string, string>();
const queue = new Map<string, Shot>();
/** Aynı kişinin (giydikleriyle) hazır bir ifadesi: istenen gelene kadar bu gösterilir. */
const last = new Map<string, [src: string, face: string]>();
let dead = false;
let wait = 0;

const personKey = (who: Who, worn: readonly Wearable[], hat: string) => `${who}|${[...worn].sort().join('.')}|${hat}`;
/** data-face: resmin kimden, hangi giysi ve ifadeyle çekildiği. */
const img = (src: string, face: string) => `<img class="portrait-img" data-face="${face}" alt="" draggable="false" style="display:block;width:100%;height:100%;object-fit:cover" src="${src}">`;

function ask(s: Omit<Shot, 'key' | 'tries'>): string {
  const key = `${personKey(s.who, s.worn, s.hat)}|${s.mood}`;
  if (!dead && !done.has(key)) {
    const q = queue.get(key);
    if (q) q.urgent ||= s.urgent;
    else queue.set(key, { ...s, worn: [...s.worn], key, tries: 0 });
  }
  return key;
}

/**
 * Portrenin HTML'i. Hazırsa resim; değilse aynı kişinin başka ifadesi ya da `draw()` ile gelen çizim gösterilir ve
 * çekim sıraya girer; bitince ekrandaki yerleri kendiliğinden değişir.
 */
export function portraitHtml(who: Who, mood: Mood, o: { worn?: readonly Wearable[]; hat?: string; bg: string }, draw: () => string): string {
  const worn = o.worn ?? [], hat = o.hat ?? '';
  const key = ask({ who, mood, worn, hat, bg: o.bg, urgent: !soft });
  const url = done.get(key);
  if (url) return img(url, key);
  const near = last.get(personKey(who, worn, hat));
  return `<span data-portrait="${key}" style="display:block;width:100%;height:100%">${near ? img(...near) : draw()}</span>`;
}

let soft = false;
/** İçinde istenen portreler acele etmez: birazdan görünecek yüzleri önceden hazırlamak için. */
export function prefetchPortraits(fn: () => void): void {
  soft = true;
  try { fn(); } finally { soft = false; }
}

/** Test ve hata ayıklama: hazır portreler. */
export const portraitCache = (): ReadonlyMap<string, string> => done;

interface Studio { scene: THREE.Scene; camera: THREE.PerspectiveCamera; subjects: Map<Who, Figure | Player>; canvas: HTMLCanvasElement }
let studio: Studio | null = null;

/** Işık türleri dış dünyayla aynıdır (gök + gölgeli güneş + sis): materyal yeniden derlenmez. */
function buildStudio(): Studio {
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
  return { scene, camera: new THREE.PerspectiveCamera(22, 1, 0.5, 30), subjects: new Map(), canvas };
}

function subject(st: Studio, s: Shot): Figure | Player {
  let f = st.subjects.get(s.who);
  if (!f) {
    f = s.who === 'you' ? new Player() : new Figure(s.who);
    f.root.userData.hero = true; // düşük kalitede de kontur
    st.subjects.set(s.who, f);
    st.scene.add(f.root);
  }
  if (f instanceof Player) f.setHat(s.hat || 'straw');
  else f.setWorn(s.worn);
  f.freeze(s.mood);
  for (const o of st.subjects.values()) o.root.visible = o === f;
  return f;
}

const view4 = new THREE.Vector4(), scissor4 = new THREE.Vector4();

function shoot(renderer: THREE.WebGLRenderer, draw: (scene: THREE.Object3D, camera: THREE.Camera) => void, s: Shot): boolean {
  const st = (studio ??= buildStudio());
  const el = renderer.domElement;
  const n = Math.min(SIZE, el.width, el.height), pr = renderer.getPixelRatio();
  if (n < 64) return false;
  const f = subject(st, s);
  const [y, half, yaw] = FRAME[s.who];
  f.root.rotation.y = yaw;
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
      backdrop(g, s.bg);
      g.drawImage(el, 0, el.height - n, n, n, 0, 0, SIZE, SIZE);
      extras(g, s.mood);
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

/** Safari webp yazamaz (png verir, büyük olur): orada jpeg. */
let format = 'image/webp';
/** Tuvali tarayıcının kendi iş parçacığında kodlar: kare atlamaz. */
function encode(s: Shot, end: () => void): void {
  studio!.canvas.toBlob((b) => {
    if (b && b.type !== format) format = 'image/jpeg';
    if (!b) return end();
    const r = new FileReader();
    r.onload = () => { publish(s, r.result as string); end(); };
    r.onerror = end;
    r.readAsDataURL(b);
  }, format, 0.92);
}

/** Hazır resmi saklar ve sayfadaki bekleyen yerlere koyar. */
function publish(s: Shot, src: string): void {
  done.set(s.key, src);
  last.set(s.key.slice(0, s.key.lastIndexOf('|')), [src, s.key]);
  // Eski giysi ve şapkalar birikmesin.
  if (done.size > 90) done.delete(done.keys().next().value!);
  for (const e of document.querySelectorAll<HTMLElement>('[data-portrait]')) if (e.dataset.portrait === s.key) e.outerHTML = img(src, s.key);
}

/**
 * Oyunun çizicisine takılır (`installStage` sonrasında). Her karede en çok bir portre çekilir: ekranda beklenen hemen,
 * ötekiler aralıklı ve yalnız akıcı karelerde.
 */
export function installPortraits(renderer: THREE.WebGLRenderer): void {
  const draw = renderer.render.bind(renderer);
  let before = performance.now(), busy = false;
  renderer.render = (scene, camera) => {
    const now = performance.now(), gap = now - before;
    before = now;
    wait -= gap;
    if (!busy && !dead && queue.size && !renderer.getRenderTarget() && (camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
      let s = [...queue.values()].find((q) => q.urgent);
      if (!s && wait <= 0 && (gap < 40 || wait < -1200)) s = queue.values().next().value;
      if (s) {
        queue.delete(s.key);
        try {
          if (shoot(renderer, draw, s)) {
            const shot = s;
            busy = true; // tuval tek: kodlanmadan yenisi çekilmez
            encode(shot, () => { busy = false; });
          } else if (s.tries++ < 5) queue.set(s.key, s);
        } catch (e) {
          // Çekim bu cihazda olmuyorsa çizimler kalır.
          console.warn('portre', e);
          if (s.tries++ > 1) { dead = true; queue.clear(); } else queue.set(s.key, s);
        }
        wait = 180;
      }
    }
    draw(scene, camera);
  };
  // Bağlam geri gelince yarım kalanlar yeniden sıraya girer; hazır resimler veri olduğu için zaten durur.
  renderer.domElement.addEventListener('webglcontextrestored', () => { wait = 500; });
}
