import * as THREE from 'three';
import type { Mood } from '../data/quests';
import { vcMesh } from '../render/build';
import { levelsOf, setLevels } from '../render/lod';
import { hasModel, modelGeo } from '../render/models';

type Side = 'l' | 'r';

/** Parçayı kendi ortası çevresinde ezer, döndürür, kaydırır (parçalar kafanın uzayında modellenir). */
class Piece {
  readonly mesh: THREE.Mesh;
  private readonly c = new THREE.Vector3();

  constructor(name: string, mat: THREE.Material) {
    const g = modelGeo(name);
    if (!g.boundingBox) g.computeBoundingBox();
    g.boundingBox!.getCenter(this.c);
    this.mesh = vcMesh(g, mat);
  }

  set(sy = 1, rz = 0, dy = 0, sx = 1): void {
    const { mesh: m, c } = this;
    const co = Math.cos(rz), si = Math.sin(rz), x = c.x * sx, y = c.y * sy;
    m.scale.set(sx, sy, 1);
    m.rotation.z = rz;
    m.position.set(c.x - x * co + y * si, c.y - x * si - y * co + dy, 0);
  }

  show(on: boolean): void { this.mesh.visible = on; }
}

/** Duygunun gözde kapalı kalma ve yüzde durma süresi (saniye). */
const HOLD: Partial<Record<Mood, number>> = { happy: 1.5, love: 2.4, wink: 1.1, surprised: 1.6 };

/**
 * Karakterin yüzü: `<önek>_eye_l`, `_shut_l`, `_brow_l`, `_mouth`, `_mouth_h`, `_mouth_o`, `_mouth_sad` parçaları
 * (tools/blender/canli.py, Yuz). Göz kırpar, konuşurken ağzını oynatır, duyguya göre göz, kaş ve ağız değiştirir.
 * Parçalar kafayla birlikte tek çizimdir (rig.ts); gizlemek ve ezmek ek çizim getirmez.
 */
export class Face {
  readonly node = new THREE.Group();
  private readonly eye: Partial<Record<Side, Piece>> = {};
  private readonly shut: Partial<Record<Side, Piece>> = {};
  private readonly brow: Partial<Record<Side, Piece>> = {};
  private readonly mouth: Partial<Record<'rest' | 'h' | 'o' | 'sad', Piece>> = {};
  private mood: Mood = 'neutral';
  private age = 99;
  private blinkIn = 1 + Math.random() * 3;
  private blink = 0;
  private talkT = Math.random() * 9;
  /** Esneme (0–1): gözler yumulur, ağız büyür. */
  yawn = 0;
  /** Portre: ifade zamanla sönmez, göz kırpılmaz. */
  frozen = false;

  /** calm: kırpma ağırlığı (1'den büyük: daha seyrek ve yavaş). */
  constructor(on: string, mat: THREE.Material, private readonly calm = 1) {
    const add = (ad: string): Piece | undefined => {
      if (!hasModel(`${on}_${ad}`)) return undefined;
      const p = new Piece(`${on}_${ad}`, mat);
      this.node.add(p.mesh);
      return p;
    };
    for (const s of ['l', 'r'] as const) {
      this.eye[s] = add(`eye_${s}`);
      this.shut[s] = add(`shut_${s}`);
      this.brow[s] = add(`brow_${s}`);
    }
    this.mouth.rest = add('mouth');
    this.mouth.h = add('mouth_h');
    this.mouth.o = add('mouth_o');
    this.mouth.sad = add('mouth_sad');
    this.apply(1, 0);
  }

  /** Duyguyu değiştirir; geçişi kısa bir göz kırpma örter. */
  set(mood: Mood): void {
    if (mood !== this.mood) this.blink = Math.max(this.blink, 0.6);
    this.mood = mood;
    this.age = 0;
  }

  get current(): Mood { return this.mood; }

  update(dt: number, talking: boolean): void {
    if (this.frozen) { this.age = 0; this.apply(1, 0); return; }
    this.age += dt;
    this.blinkIn -= dt;
    if (this.blinkIn <= 0) {
      this.blink = 1;
      // Ara sıra çift kırpma.
      this.blinkIn = Math.random() < 0.2 ? 0.28 : (2.2 + Math.random() * 4) * this.calm;
    }
    this.blink = Math.max(0, this.blink - dt / (0.17 * this.calm));
    if (talking) this.talkT += dt;
    const say = talking ? 0.5 + 0.5 * Math.sin(this.talkT * 15 + Math.sin(this.talkT * 4.3) * 1.8) : 0;
    this.apply(1 - 0.94 * Math.sin(this.blink * Math.PI), say, talking);
  }

  private apply(lid: number, say: number, talking = false): void {
    const m = this.mood, fresh = this.age < (HOLD[m] ?? 0);
    const tired = this.yawn > 0.2;
    const closed = { l: tired || (fresh && (m === 'happy' || m === 'love')), r: tired || (fresh && (m === 'happy' || m === 'love' || m === 'wink')) };
    const wide = m === 'surprised' && fresh ? 1.12 : 1;
    for (const s of ['l', 'r'] as const) {
      const shut = closed[s] && !!this.shut[s];
      this.eye[s]?.show(!shut);
      this.shut[s]?.show(shut);
      this.eye[s]?.set(lid * wide, 0, 0, wide);
      const k = s === 'l' ? 1 : -1;
      // Üzgün kaş: iç uçlar yukarı. Şaşkın: yukarı kalkar. Neşede hafifçe kalkar.
      const rz = m === 'sad' ? -0.34 * k : m === 'wink' && s === 'r' ? 0.12 * k : 0;
      const up = m === 'surprised' && fresh ? 0.045 : m === 'sad' ? 0.012 : fresh && m !== 'neutral' ? 0.016 : 0;
      this.brow[s]?.set(1, rz, up - (1 - lid) * 0.012);
    }
    const M = this.mouth;
    let which: keyof typeof M = 'rest', sy = 1, sx = 1;
    if (this.yawn > 0.15 && M.o) { which = 'o'; sy = 0.35 + this.yawn * 1.15; sx = 0.7 + this.yawn * 0.75; } else if (talking) {
      // Durağan ağzı zaten açık gülüş olan (Vırak, Çıngıl) onu oynatır; gaga (Bilge) hafifçe açılır.
      if (!M.h) sy = M.o ? 0.5 + 0.6 * say : 1 + 0.28 * say;
      else if (say > 0.24) { which = m === 'surprised' || m === 'sad' ? 'o' : 'h'; sy = 0.25 + 0.75 * say; sx = 0.86 + 0.1 * say; }
    } else if (m === 'sad' && M.sad) which = 'sad';
    else if (m === 'surprised' && fresh && M.o) which = 'o';
    else if (fresh && (m === 'happy' || m === 'love' || m === 'wink') && M.h) which = 'h';
    if (!M[which]) which = 'rest';
    for (const k of ['rest', 'h', 'o', 'sad'] as const) M[k]?.show(k === which);
    M[which]?.set(sy, 0, 0, sx);
  }
}

const flips = new Map<string, THREE.BufferGeometry>();
/** Modelin x ekseninde aynası (sağ kol, sağ kanat). Eksi ölçek yerine ayrı geometri: üçgen yönü ve normaller doğru kalır. */
export function mirrored(name: string): THREE.BufferGeometry {
  let g = flips.get(name);
  if (g) return g;
  const src = modelGeo(name), lv = levelsOf(src);
  const turn = (a: THREE.BufferAttribute): THREE.BufferAttribute => {
    const o = a.clone();
    for (let i = 0; i < a.count; i += 3) { o.setX(i + 1, a.getX(i + 2)); o.setX(i + 2, a.getX(i + 1)); }
    return o;
  };
  g = src.clone();
  g.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1));
  if (g.index) g.setIndex(turn(g.index));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  if (lv) setLevels(g, [turn(lv.far[0].index!), turn(lv.far[1].index!)], turn(lv.shadow.index!), lv.err);
  flips.set(name, g);
  return g;
}
