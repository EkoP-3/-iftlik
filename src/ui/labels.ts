import * as THREE from 'three';

/** Dünyadaki bir noktaya bağlı HTML etiketleri (olgun ürün balonu, sayaç, kilit fiyatı). */
export class WorldLabels {
  private items = new Map<string, { el: HTMLDivElement; pos: THREE.Vector3; html: string }>();
  private v = new THREE.Vector3();

  constructor(private layer: HTMLElement) {}

  set(id: string, pos: THREE.Vector3, html: string, cls = ''): void {
    let it = this.items.get(id);
    if (!it) {
      const el = document.createElement('div');
      el.className = `wlabel ${cls}`;
      this.layer.appendChild(el);
      it = { el, pos: pos.clone(), html: '' };
      this.items.set(id, it);
    }
    it.pos.copy(pos);
    if (it.html !== html) {
      it.el.innerHTML = html;
      it.html = html;
    }
    const want = `wlabel ${cls}`;
    if (it.el.className !== want) it.el.className = want;
  }

  remove(id: string): void {
    const it = this.items.get(id);
    if (!it) return;
    it.el.remove();
    this.items.delete(id);
  }

  clear(): void {
    for (const it of this.items.values()) it.el.remove();
    this.items.clear();
  }

  update(camera: THREE.Camera, w: number, h: number): void {
    for (const it of this.items.values()) {
      this.v.copy(it.pos).project(camera);
      const visible = this.v.z < 1 && Math.abs(this.v.x) < 1.2 && Math.abs(this.v.y) < 1.2;
      it.el.style.display = visible ? '' : 'none';
      if (!visible) continue;
      const x = (this.v.x * 0.5 + 0.5) * w;
      const y = (-this.v.y * 0.5 + 0.5) * h;
      it.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }
}
