/**
 * Köylü portrelerini oyunun kendi stüdyosunda (src/render/studio.ts: aynı ışık, kontur, fon, 288 piksel) çeker.
 * Yalnız geliştirme aracıdır: cek.mjs açar, oyun paketine girmez. Modeller: tools/blender/villagers.py
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { vcMesh } from '../../src/render/build';
import { addOutlines } from '../../src/render/rig';
import { installStage } from '../../src/render/stage';
import { buildStudio, takeShot, type Frame } from '../../src/render/studio';
import { toon } from '../../src/render/toon';
import glb from '../../build/koyluler.glb?url';

/** Kimlik → kadraj (bakılan yükseklik, görünen yarı yükseklik, yana dönüş) ve fon rengi. */
const KISILER: Record<string, [Frame, string]> = {
  lale: [[1.07, 0.635, -0.14], '#fff1de'],
  kemal: [[1.00, 0.58, -0.34], '#efe6ff'],
  pofuduk: [[1.13, 0.67, -0.14], '#ffeede'],
  biyik: [[1.02, 0.61, -0.18], '#e3f3ff'],
  papatya: [[1.09, 0.66, -0.12], '#ffe9f4'],
  gagak: [[1.00, 0.60, -0.36], '#fff8d6'],
  zipzip: [[0.95, 0.58, -0.14], '#eaffdf'],
  fistik: [[1.12, 0.67, -0.16], '#fff0f4'],
};

/** Hedef boyut: aşılırsa kalite adım adım düşer. */
const EN_COK = 12 * 1024;

async function cek(only: string[] | null): Promise<Record<string, string>> {
  const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector<HTMLCanvasElement>('#c')!, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(576, 576, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  installStage(renderer);
  const draw = renderer.render.bind(renderer);
  const studio = buildStudio(), mat = toon(0xffffff, { vertexColors: true, rim: 0.25 });
  const out: Record<string, string> = {};
  const { scene } = await new GLTFLoader().loadAsync(glb);
  const parts: THREE.Mesh[] = [];
  scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) parts.push(o as THREE.Mesh); });
  for (const m of parts) {
    const id = m.name.replace(/^k_/, '');
    if (!KISILER[id] || (only && !only.includes(id))) continue;
    // Renk oyundaki modeller gibi üç bileşenli olsun (saydamlık yok).
    const c = m.geometry.getAttribute('color'), rgb = new Float32Array(c.count * 3);
    for (let i = 0; i < c.count; i++) rgb.set([c.getX(i), c.getY(i), c.getZ(i)], i * 3);
    m.geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    const root = new THREE.Group();
    root.userData.hero = true;
    root.add(vcMesh(m.geometry, mat));
    addOutlines(root);
    studio.scene.add(root);
    const [frame, bg] = KISILER[id];
    // İlk çizim malzemeleri ve gölgeyi hazırlar.
    for (let i = 0; i < 2; i++) if (!takeShot(studio, renderer, draw, root, frame, bg, 'happy')) throw new Error(`${id} çekilemedi`);
    root.removeFromParent();
    let b: Blob | null = null;
    for (let q = 0.92; q > 0.5 && (!b || b.size > EN_COK); q -= 0.04) b = await new Promise((r) => studio.canvas.toBlob(r, 'image/webp', q));
    if (b?.type !== 'image/webp') throw new Error('webp yazılamadı');
    out[id] = btoa(String.fromCharCode(...new Uint8Array(await b.arrayBuffer())));
  }
  return out;
}

Object.assign(window, { cek });
