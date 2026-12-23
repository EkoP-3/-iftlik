import * as THREE from 'three';

/** Dünyadaki bir noktaya bağlı HTML etiketleri (olgun ürün balonu, sayaç, kilit fiyatı). */
export class WorldLabels {
  private items = new Map<string, { el: HTMLDivElement; pos: THREE.Vector3; html: string; w: number; h: number; hid: boolean }>();
  private v = new THREE.Vector3();

  constructor(private layer: HTMLElement) {}

  set(id: string, pos: THREE.Vector3, html: string, cls = ''): void {
    let it = this.items.get(id);
    if (!it) {
      const el = document.createElement('div');
      el.className = `wlabel ${cls}`;
      this.layer.appendChild(el);
      it = { el, pos: pos.clone(), html: '', w: 0, h: 0, hid: false };
      this.items.set(id, it);
    }
    it.pos.copy(pos);
    if (it.html !== html) {
      it.el.innerHTML = html;
      // Boyut yalnızca biçim değişince yeniden ölçülür (sayaç çubuğu her karede değişir ama boyu aynı kalır).
      if (html.replace(/width:\d+%/, '') !== it.html.replace(/width:\d+%/, '')) it.w = 0;
      it.html = html;
    }
    const want = `wlabel ${cls}${it.hid ? ' under' : ''}`;
    if (it.el.className !== want) { it.el.className = want; it.w = 0; }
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

  /** blocks: arayüzün kapladığı yerler; altına giren balon gizlenir (yazılar üst üste binmesin). */
  update(camera: THREE.Camera, w: number, h: number, blocks: { left: number; top: number; right: number; bottom: number }[] = []): void {
    for (const it of this.items.values()) {
      this.v.copy(it.pos).project(camera);
      const visible = this.v.z < 1 && Math.abs(this.v.x) < 1.2 && Math.abs(this.v.y) < 1.2;
      it.el.style.display = visible ? '' : 'none';
      if (!visible) continue;
      const x = (this.v.x * 0.5 + 0.5) * w;
      const y = (-this.v.y * 0.5 + 0.5) * h;
      if (!it.w) { it.w = it.el.offsetWidth; it.h = it.el.offsetHeight; }
      const l = x - it.w / 2 + 4, r = x + it.w / 2 - 4, t = y - it.h + 4;
      const hid = blocks.some((b) => b.left < r && b.right > l && b.top < y && b.bottom > t);
      if (hid !== it.hid) { it.hid = hid; it.el.classList.toggle('under', hid); }
      it.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }
}
