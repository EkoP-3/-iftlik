import * as THREE from 'three';
import { tagWood } from '../render/surfaces';
import { ease, squash, tween, tweenOn } from '../core/tween';
import { G, merge, part, worldMesh } from '../render/build';
import { Flock } from '../render/flock';
import { hasModel, modelGeo } from '../render/models';
import { worldToon } from '../render/toon';
import { sign } from './environment';
import { BOARD_POS } from './layout';
import { thaw } from './season';

/** Panodaki bir kâğıdın durumu. */
export type NoteState = 'empty' | 'order' | 'urgent' | 'ready';

const NOTE_COLORS = [0xfff3a8, 0xbfe3ff, 0xffd0e6];
const URGENT_COLOR = 0xffb08a;

/** Kışın kar çatının sırtında kalır, ön eteğinde kiremitler görünür (öteki tezgâhlar gibi). */
const bareEave = (_x: number, y: number, z: number): number => (y > 2.1 ? THREE.MathUtils.smoothstep(z, 0.02, 0.3) : 0);

/** Üç kâğıt tek sürü: kâğıdın beyazı kopya rengiyle boyanır, yazı çizgileri ve raptiye kendi renginde kalır. */
function noteFlock(): Flock {
  const geo = hasModel('board_note') ? modelGeo('board_note') : merge([
    part(G.rbox, 0xffffff, [0, -0.3, 0], [0, 0, 0], [0.56, 0.7, 0.03]),
    part(G.box, 0x8a6a5a, [0, -0.2, 0.02], [0, 0, 0], [0.34, 0.035, 0.01]),
    part(G.box, 0x8a6a5a, [0, -0.3, 0.02], [0, 0, 0], [0.3, 0.035, 0.01]),
    part(G.box, 0x8a6a5a, [-0.04, -0.4, 0.02], [0, 0, 0], [0.24, 0.035, 0.01]),
    part(G.sphereLow, 0xe8594f, [0, 0, 0.04], [0, 0, 0], 0.06),
  ]);
  return new Flock(geo, worldToon({ rim: 0.1, tintWhite: true }));
}

/** Mantar panoya iğnelenmiş bir sipariş kâğıdı. */
class Note {
  readonly root = new THREE.Group();
  private state: NoteState = 'empty';
  private shown = 0;

  constructor(private readonly index: number, x: number, private readonly flock: Flock) {
    this.root.position.set(x, 1.62, 0.16);
    flock.follow(this.root, NOTE_COLORS[index]);
    this.root.scale.setScalar(0.001);
    this.root.visible = false;
  }

  set(state: NoteState): void {
    if (state === this.state) return;
    const was = this.state;
    this.state = state;
    this.flock.tint(this.root, state === 'urgent' ? URGENT_COLOR : NOTE_COLORS[this.index]);
    if (state === 'empty') {
      // Kâğıt koparılır gibi küçülerek kaybolur.
      tweenOn(this.root, 0.28, (v) => this.root.scale.setScalar(Math.max(0.001, 1 - v)), {
        ease: ease.inQuad, done: () => { this.root.visible = false; },
      });
      this.shown = 0;
    } else if (was === 'empty') {
      this.root.visible = true;
      tweenOn(this.root, 0.45, (v) => this.root.scale.setScalar(Math.max(0.001, v)), { ease: ease.outBack });
      this.shown = 1;
    } else if (state === 'ready') {
      squash(this.root, 1, 0.2);
    }
  }

  update(time: number): void {
    if (!this.shown) return;
    // Hafif rüzgâr; teslim edilebilen kâğıt sevinçle sallanır.
    const k = this.state === 'ready' ? 0.16 : this.state === 'urgent' ? 0.09 : 0.035;
    const f = this.state === 'ready' ? 6 : this.state === 'urgent' ? 9 : 1.6;
    this.root.rotation.z = Math.sin(time * f + this.index * 1.7) * k;
  }
}

/** Pano, Blender modeli (`board`) yoksa. */
function boardGeometry(): THREE.BufferGeometry {
  const wood = 0xb5794a, woodLight = 0xd9a066, roof = 0xff6b6b;
  const parts: THREE.BufferGeometry[] = [];
  for (const x of [-1.25, 1.25]) {
    parts.push(part(G.cylinderLow, wood, [x, 1.15, 0], [0, 0, 0], [0.11, 2.3, 0.11]));
    parts.push(part(G.sphereLow, woodLight, [x, 2.32, 0], [0, 0, 0], 0.14));
  }
  parts.push(part(G.rboxSoft, wood, [0, 1.42, 0], [0, 0, 0], [2.55, 1.6, 0.16]));
  parts.push(part(G.rbox, 0xf0c98e, [0, 1.42, 0.06], [0, 0, 0], [2.3, 1.38, 0.08]));
  // Mantar yüzeyde minik noktalar
  for (let i = 0; i < 14; i++) {
    const x = -1.0 + ((i * 37) % 20) / 10, y = 0.85 + ((i * 53) % 11) / 10;
    parts.push(part(G.sphereLow, 0xd9a066, [x, y, 0.1], [0, 0, 0], [0.03, 0.03, 0.01]));
  }
  // Çatı: iki eğimli, yuvarlak kenarlı levha
  parts.push(part(G.rboxSoft, roof, [0, 2.52, 0.14], [-0.42, 0, 0], [3.0, 0.13, 0.72]));
  parts.push(part(G.rboxSoft, 0xffffff, [0, 2.36, 0.48], [-0.42, 0, 0], [3.05, 0.06, 0.12]));
  // Alttaki küçük raf ve sepet
  parts.push(part(G.rbox, woodLight, [0, 0.52, 0.18], [0, 0, 0], [1.6, 0.08, 0.3]));
  parts.push(part(G.cylinderLow, 0xc68a52, [-0.5, 0.66, 0.2], [0, 0, 0], [0.16, 0.2, 0.16]));
  parts.push(part(G.sphereLow, 0xffd45c, [-0.5, 0.78, 0.2], [0, 0, 0], 0.11));
  parts.push(part(G.sphereLow, 0xff8a2b, [0.45, 0.62, 0.2], [0, 0, 0], [0.12, 0.08, 0.12]));
  return merge(parts);
}

/** Pazarın yanındaki sipariş panosu: iki direk, küçük çatı, mantar yüzey ve üç kâğıt. */
export class BoardView {
  readonly group = new THREE.Group();
  private readonly notes: Note[];
  private readonly ring: THREE.Mesh;
  private readonly body = new THREE.Group();

  constructor() {
    this.body.add(worldMesh(hasModel('board') ? thaw(modelGeo('board'), bareEave) : tagWood(boardGeometry()), { hides: true }));

    const s = sign('SİPARİŞ', '#ffb35c');
    s.scale.setScalar(0.62);
    s.position.set(0, 2.98, 0.2);
    this.body.add(s);

    const flock = noteFlock();
    this.notes = [-0.74, 0, 0.74].map((x, i) => new Note(i, x, flock));
    for (const n of this.notes) this.body.add(n.root);
    this.group.add(this.body);
    // Sürü dünya koordinatında çizilir: panonun kendi grubuna değil üst düğüme eklenir.
    this.group.addEventListener('added', () => this.group.parent!.add(flock.group));

    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.75, 1.95, 40), new THREE.MeshBasicMaterial({ color: 0xfff6c8, transparent: true, opacity: 0.8 }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.set(0, 0.04, 0.9);
    this.ring.visible = false;
    this.group.add(this.ring);

    this.group.position.copy(BOARD_POS);
  }

  /** Kâğıtları siparişlere göre gösterir (yeni sipariş "pop" diye asılır). */
  setNotes(states: NoteState[]): void {
    states.forEach((st, i) => this.notes[i]?.set(st));
  }

  setHighlighted(on: boolean, time: number): void {
    this.ring.visible = on;
    if (on) this.ring.scale.setScalar(1 + Math.sin(time * 5) * 0.025);
  }

  /** Teslimde: pano sallanır. */
  deliverFx(): void {
    squash(this.body, 1, 0.12, 0.5);
  }

  /** Kilitliyken pano soluk ve küçük durur; açılınca büyür. */
  setUnlocked(on: boolean, animate = false): void {
    const target = on ? 1 : 0.85;
    if (!animate) { this.body.scale.setScalar(target); return; }
    tween(0.6, (v) => this.body.scale.setScalar(0.85 + 0.15 * v), { ease: ease.outBack });
  }

  update(time: number): void {
    for (const n of this.notes) n.update(time);
  }
}
