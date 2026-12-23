import * as THREE from 'three';
import { derive, placed } from '../render/lod';
import { hasModel, modelGeo } from '../render/models';
import { addOccluder } from '../render/peek';
import { leafColors, seasonLook } from './season';
import { ease, squash, tween, tweenOn } from '../core/tween';
import type { TreePhase } from '../game/rules';
import { merge, seeded, vcMesh } from '../render/build';
import { worldToon } from '../render/toon';
import { TREE_SPOTS } from './layout';

/**
 * Yaprak kümesini mevsim rengine boyar. Yaprakların tek tek yönü yerine kümenin genel yuvarlaklığı ışıklandırılır:
 * taç köşe köşe değil, dolgun ve yumuşak görünür. Kışın kar tepeden yumuşak bir örtü gibi iner.
 * @param mid kümenin ortası (yerel y), @param h yarı yükseklik
 */
function foliage(geo: THREE.BufferGeometry, color: number, mid: number, h: number): THREE.BufferGeometry {
  const snow = seasonLook().id === 'winter';
  const c = new THREE.Color(color);
  // Kışın beyaz ağaç yok: kar örtüsü zaten var, altı koyu yeşil kalsın ki siluet zeminden ayrılsın.
  if (snow && Math.min(c.r, c.g, c.b) > 0.8) c.setHex(0x6fae8c);
  const n = new THREE.Vector3(), o = new THREE.Vector3();
  return derive(geo, (g) => {
    const col = g.getAttribute('color'), nor = g.getAttribute('normal'), pos = g.getAttribute('position');
    for (let i = 0; i < col.count; i++) {
      const y = (pos.getY(i) - mid) / h;
      o.set(pos.getX(i), (pos.getY(i) - mid) * 1.15, pos.getZ(i)).normalize();
      n.set(nor.getX(i), nor.getY(i), nor.getZ(i));
      // Işık-gölge: yaprağın kendi tonu + yukarı doğru açılan, dipte koyulaşan küme tonu.
      const shade = col.getX(i), warm = col.getZ(i) / Math.max(shade, 0.01);
      const lift = 0.86 + 0.2 * THREE.MathUtils.smoothstep(y, -0.9, 0.9);
      let r = shade * c.r * 1.12 * lift, gr = col.getY(i) * c.g * 1.12 * lift, b = shade * c.b * 1.12 * lift * warm;
      let smooth = 0.62;
      if (snow) {
        const a = Math.atan2(o.z, o.x);
        // Örtünün alt kenarı dalgalı: kar taçtan sarkar.
        const edge = 0.10 + 0.13 * Math.sin(a * 3 + mid * 7) + 0.09 * Math.sin(a * 7 + 1.7);
        const k = THREE.MathUtils.smoothstep(o.y + n.y * 0.12, edge, edge + 0.3);
        const s = 0.72 + 0.28 * THREE.MathUtils.smoothstep(o.y, 0.1, 0.8) + (shade - 0.8) * 0.12;
        r += (0.86 * s + 0.04 - r) * k; gr += (0.92 * s + 0.05 - gr) * k; b += (1.0 * s + 0.06 - b) * k;
        smooth += 0.33 * k;
        // Kar kalınlığı: örtü yaprakların üstüne biner.
        pos.setXYZ(i, pos.getX(i) + o.x * 0.05 * k, pos.getY(i) + 0.09 * k * Math.max(0, o.y), pos.getZ(i) + o.z * 0.05 * k);
      }
      col.setXYZ(i, r, gr, b);
      n.lerp(o, smooth).normalize();
      nor.setXYZ(i, n.x, n.y, n.z);
    }
  });
}

/**
 * Taç: 3 kalıptan biri, mevsim rengiyle. İlkbaharda çiçek (`t_crown<n>_bloom`), yazın ve sonbaharda meyve
 * (`t_crown<n>_fruit`) taşır; kışın yalnız kar. Taca özel parça yoksa ortak `t_blossoms` / `t_apples` kullanılır.
 */
export function crownGeometry(r: () => number, fruit = true): THREE.BufferGeometry {
  const colors = leafColors();
  const crown = `t_crown${Math.floor(r() * 3)}`;
  const g = foliage(modelGeo(crown), colors[Math.floor(r() * colors.length)], 0.35, 1.25);
  const late = r() > 0.35; // yazın bazı ağaçlar hâlâ çiçekte
  const s = seasonLook().id;
  if (!fruit || s === 'winter') return g;
  const bloom = s === 'spring' || (s === 'summer' && !late);
  const own = `${crown}_${bloom ? 'bloom' : 'fruit'}`;
  return merge([g, modelGeo(hasModel(own) ? own : bloom ? 't_blossoms' : 't_apples')]);
}

/** Süs ağacı: gövde + taç tek geometride. */
export function decorTree(r: () => number): THREE.BufferGeometry {
  const fruit = r() > 0.5;
  return merge([modelGeo('t_trunk'), placed(crownGeometry(r, fruit), 0, 2, 0)]);
}

export const bushGeometry = (): THREE.BufferGeometry => foliage(modelGeo('bush'), seasonLook().leaves[0], 0.12, 0.5);

export class TreeView {
  readonly group = new THREE.Group();
  /** Devrilen kısım (gövde + taç) — kök noktasından döner. */
  private standing = new THREE.Group();
  private stump: THREE.Mesh;
  private sapling: THREE.Mesh;
  private ring: THREE.Mesh;
  private kind: TreePhase['kind'] | '' = '';
  private falling = false;
  /** Sallanma tween'inin anahtarı (squash ile çakışmasın). */
  private readonly shake = {};
  private seed: number;

  constructor(readonly index: number) {
    const mat = worldToon();
    this.seed = 100 + index * 17;
    const r = seeded(this.seed);
    this.group.position.copy(TREE_SPOTS[index]);
    this.group.rotation.y = r() * Math.PI * 2;
    const s = 0.95 + r() * 0.25;
    this.group.scale.setScalar(s);

    const tree = vcMesh(merge([modelGeo('t_trunk'), placed(crownGeometry(seeded(this.seed)), 0, 2, 0)]), worldToon({ sway: 0.007 }));
    addOccluder(tree);
    this.standing.add(tree);
    this.stump = vcMesh(modelGeo('t_stump'), mat);
    this.sapling = vcMesh(modelGeo('t_sapling'), mat);
    this.sapling.position.set(0.3, 0, 0.2);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.18, 32), new THREE.MeshBasicMaterial({ color: 0xfff6c8, transparent: true, opacity: 0.8 }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.04;
    this.ring.visible = false;
    this.group.add(this.standing, this.stump, this.sapling, this.ring);
  }

  setHighlighted(on: boolean, time: number): void {
    this.ring.visible = on;
    if (on) this.ring.scale.setScalar(1 + Math.sin(time * 5) * 0.03);
  }

  update(phase: TreePhase, _time: number): void {
    if (phase.kind !== this.kind) {
      const prev = this.kind;
      this.kind = phase.kind;
      if (phase.kind === 'standing') {
        this.stump.visible = false;
        this.sapling.visible = false;
        this.standing.visible = true;
        this.standing.rotation.set(0, 0, 0);
        if (prev === 'stump') this.regrowFx();
        else this.standing.scale.setScalar(1);
      } else if (!this.falling) {
        this.standing.visible = false;
        this.stump.visible = true;
        this.sapling.visible = true;
      }
    }
    if (phase.kind === 'stump') {
      const k = Math.max(0.05, phase.progress);
      this.sapling.scale.setScalar(0.4 + k * 1.6);
    }
  }

  /** Balta darbesi: ağaç kökünden sallanır, gövde ezilip uzar. */
  hitFx(fromDir: THREE.Vector3): void {
    const local = fromDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.group.rotation.y);
    tweenOn(this.shake, 0.5, (v) => {
      if (this.falling) return;
      const k = Math.sin(v * Math.PI * 4) * (1 - v) * 0.085;
      this.standing.rotation.x = local.z * k;
      this.standing.rotation.z = -local.x * k;
    }, { ease: ease.linear });
    squash(this.standing, 1, 0.08, 0.25);
  }

  /** Devrilme: oyuncudan uzağa doğru yatar, sonra küçülüp kaybolur; kütük kalır. */
  fall(awayDir: THREE.Vector3, onGround?: () => void): void {
    this.falling = true;
    const local = awayDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.group.rotation.y).setY(0).normalize();
    // Kütük hemen görünür, devrilen parça onun üstünde döner.
    this.stump.visible = true;
    this.sapling.visible = false;
    tween(0.7, (v) => {
      this.standing.rotation.x = local.z * v * 1.45;
      this.standing.rotation.z = -local.x * v * 1.45;
    }, {
      ease: ease.inQuad,
      done: () => {
        onGround?.();
        tween(0.35, (v) => this.standing.scale.setScalar(1 - v), {
          ease: ease.inQuad,
          delay: 0.25,
          done: () => {
            this.falling = false;
            this.standing.visible = false;
            this.standing.scale.setScalar(1);
            this.standing.rotation.set(0, 0, 0);
            this.sapling.visible = this.kind === 'stump';
          },
        });
      },
    });
  }

  private regrowFx(): void {
    this.standing.scale.setScalar(0.2);
    tweenOn(this.standing, 0.8, (v) => this.standing.scale.setScalar(0.2 + 0.8 * v), { ease: ease.outElastic });
  }

  /** Ağacın dünya üzerindeki taç merkezi (yaprak efektleri için). */
  crownWorld(): THREE.Vector3 {
    return this.group.position.clone().setY(2.4 * this.group.scale.y);
  }

  get position(): THREE.Vector3 {
    return this.group.position;
  }
}
