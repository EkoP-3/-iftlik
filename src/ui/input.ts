/**
 * Dokunmatik + klavye + fare girişi.
 * - Ekranın sol yarısına dokunulan yerde joystick belirir.
 * - Sağ yarıda kaydırmak kamerayı döndürür, iki parmak yakınlaştırır.
 * - Masaüstü: WASD/ok tuşları, fareyle sürükleme, tekerlek; E/Boşluk = eylem.
 */
export class Input {
  moveX = 0;
  moveY = 0;
  camDX = 0;
  camDY = 0;
  zoomFactor = 1;
  actionPressed = false;
  private keys = new Set<string>();
  private joyId: number | null = null;
  private joyOrigin = { x: 0, y: 0 };
  private joyVec = { x: 0, y: 0 };
  private camPointers = new Map<number, { x: number; y: number }>();
  private pinchDist = 0;
  private base: HTMLDivElement;
  private knob: HTMLDivElement;
  private readonly radius = 56;
  onFirstInteraction: (() => void) | null = null;

  constructor(surface: HTMLElement, overlay: HTMLElement) {
    this.base = document.createElement('div');
    this.base.className = 'joy-base';
    this.knob = document.createElement('div');
    this.knob.className = 'joy-knob';
    this.base.appendChild(this.knob);
    overlay.appendChild(this.base);

    surface.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
    surface.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoomFactor *= Math.exp(e.deltaY * 0.001);
    }, { passive: false });
    window.addEventListener('keydown', (e) => {
      this.firstTouch();
      const k = e.key.toLowerCase();
      if ((k === 'e' || k === ' ') && !e.repeat) this.actionPressed = true;
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  private firstTouch(): void {
    if (this.onFirstInteraction) {
      this.onFirstInteraction();
      this.onFirstInteraction = null;
    }
  }

  private down(e: PointerEvent): void {
    this.firstTouch();
    const isTouch = e.pointerType !== 'mouse';
    if (isTouch && e.clientX < window.innerWidth * 0.5 && this.joyId === null) {
      this.joyId = e.pointerId;
      this.joyOrigin = { x: e.clientX, y: e.clientY };
      this.joyVec = { x: 0, y: 0 };
      this.base.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      this.knob.style.transform = 'translate(-50%, -50%)';
      this.base.classList.add('on');
      return;
    }
    this.camPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.camPointers.size === 2) this.pinchDist = this.currentPinch();
  }

  private move(e: PointerEvent): void {
    if (e.pointerId === this.joyId) {
      let dx = e.clientX - this.joyOrigin.x;
      let dy = e.clientY - this.joyOrigin.y;
      const len = Math.hypot(dx, dy);
      if (len > this.radius) {
        // Joystick parmağı takip eder (taban sürüklenir): uzun yürüyüşte rahatlık.
        const over = len - this.radius;
        this.joyOrigin.x += (dx / len) * over;
        this.joyOrigin.y += (dy / len) * over;
        this.base.style.transform = `translate(${this.joyOrigin.x}px, ${this.joyOrigin.y}px)`;
        dx = (dx / len) * this.radius;
        dy = (dy / len) * this.radius;
      }
      this.joyVec = { x: dx / this.radius, y: dy / this.radius };
      this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      return;
    }
    const p = this.camPointers.get(e.pointerId);
    if (!p) return;
    if (this.camPointers.size === 1) {
      this.camDX += e.clientX - p.x;
      this.camDY += e.clientY - p.y;
    }
    p.x = e.clientX;
    p.y = e.clientY;
    if (this.camPointers.size === 2) {
      const d = this.currentPinch();
      if (this.pinchDist > 0 && d > 0) this.zoomFactor *= this.pinchDist / d;
      this.pinchDist = d;
    }
  }

  private up(e: PointerEvent): void {
    if (e.pointerId === this.joyId) {
      this.joyId = null;
      this.joyVec = { x: 0, y: 0 };
      this.base.classList.remove('on');
      return;
    }
    this.camPointers.delete(e.pointerId);
    this.pinchDist = 0;
  }

  private currentPinch(): number {
    const [a, b] = [...this.camPointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  /** Her karede çağrılır: birikmiş girişi okur ve sıfırlar. */
  poll(): void {
    let x = this.joyVec.x;
    let y = -this.joyVec.y;
    const k = this.keys;
    if (k.has('a') || k.has('arrowleft')) x -= 1;
    if (k.has('d') || k.has('arrowright')) x += 1;
    if (k.has('w') || k.has('arrowup')) y += 1;
    if (k.has('s') || k.has('arrowdown')) y -= 1;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    this.moveX = x;
    this.moveY = y;
  }

  consume(): { camDX: number; camDY: number; zoom: number; action: boolean } {
    const r = { camDX: this.camDX, camDY: this.camDY, zoom: this.zoomFactor, action: this.actionPressed };
    this.camDX = 0;
    this.camDY = 0;
    this.zoomFactor = 1;
    this.actionPressed = false;
    return r;
  }
}
