/** Ekranın alttan bu oranı joystick bölgesidir (üst %60 / alt %40). */
export const JOY_ZONE = 0.4;

/**
 * Dokunmatik + klavye + fare girişi.
 * - Ekran yukarıdan aşağıya %60 / %40 bölünür; joystick alttaki %40'lık bölgede,
 *   parmağın değdiği yerde belirir. Boştayken bölgenin ortasında soluk durur.
 * - İki parmak (ekranın herhangi bir yerinde) yakınlaştırır.
 * - Masaüstü: WASD/ok tuşları, tekerlek; E/Boşluk = eylem. Fareyle alt bölgede sürüklemek de joystick'tir.
 */
export class Input {
  moveX = 0;
  moveY = 0;
  zoomFactor = 1;
  actionPressed = false;
  private keys = new Set<string>();
  private joyId: number | null = null;
  private joyOrigin = { x: 0, y: 0 };
  private joyVec = { x: 0, y: 0 };
  private pinchPointers = new Map<number, { x: number; y: number }>();
  private pinchDist = 0;
  private zone: HTMLDivElement;
  private base: HTMLDivElement;
  private knob: HTMLDivElement;
  private readonly radius = 56;
  onFirstInteraction: (() => void) | null = null;

  constructor(surface: HTMLElement, overlay: HTMLElement, private showIdle: boolean) {
    this.zone = document.createElement('div');
    this.zone.className = 'joy-zone';
    this.base = document.createElement('div');
    this.base.className = 'joy-base';
    this.knob = document.createElement('div');
    this.knob.className = 'joy-knob';
    this.base.appendChild(this.knob);
    overlay.append(this.zone, this.base);
    this.rest();

    surface.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
    window.addEventListener('resize', () => { if (this.joyId === null) this.rest(); });
    surface.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoomFactor *= Math.exp(e.deltaY * 0.001);
    }, { passive: false });
    window.addEventListener('keydown', (e) => {
      this.firstTouch();
      const k = e.key.toLowerCase();
      // Klavyeyle bir düğme seçiliyse Boşluk / Enter ona aittir; oyundaki eylem de çalışmasın.
      const onButton = k !== 'e' && document.activeElement instanceof HTMLButtonElement;
      if ((k === 'e' || k === ' ' || k === 'enter') && !e.repeat && !onButton) this.actionPressed = true;
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    // Fareyle basılan düğme seçili kalmasın: sonraki Boşluk onu yeniden açıyordu.
    window.addEventListener('click', (e) => { if (e.detail > 0 && document.activeElement instanceof HTMLButtonElement) document.activeElement.blur(); });
    window.addEventListener('blur', () => this.release());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); });
  }

  /** Pencere kapandı ya da sekme gizlendi: parmak / tuş bırakılmış sayılır (yoksa dönünce karakter kendi yürüyordu). */
  private release(): void {
    this.keys.clear();
    this.pinchPointers.clear();
    this.pinchDist = 0;
    this.joyId = null;
    this.joyVec = { x: 0, y: 0 };
    this.rest();
  }

  /** Joystick bölgesinin üst sınırı (px). */
  static zoneTop(): number {
    return window.innerHeight * (1 - JOY_ZONE);
  }

  /** Joystick'i boşta konumuna koyar: alt bölgenin ortası; yatay telefonda sol başparmağın altı (ortada ipucunun üstüne binerdi). */
  private rest(): void {
    const wide = window.innerWidth > window.innerHeight * 1.2;
    const x = wide ? Math.min(window.innerWidth * 0.17, 190) : window.innerWidth / 2;
    const y = Input.zoneTop() + (window.innerHeight * JOY_ZONE) / 2;
    this.base.style.transform = `translate(${x}px, ${y}px)`;
    this.knob.style.transform = 'translate(-50%, -50%)';
    this.base.classList.remove('on');
    this.base.classList.toggle('idle', this.showIdle);
  }

  private firstTouch(): void {
    if (this.onFirstInteraction) {
      this.onFirstInteraction();
      this.onFirstInteraction = null;
    }
  }

  private down(e: PointerEvent): void {
    this.firstTouch();
    if (e.clientY >= Input.zoneTop() && this.joyId === null) {
      this.joyId = e.pointerId;
      this.joyOrigin = { x: e.clientX, y: e.clientY };
      this.joyVec = { x: 0, y: 0 };
      this.base.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      this.knob.style.transform = 'translate(-50%, -50%)';
      this.base.classList.add('on');
      return;
    }
    if (e.pointerType === 'mouse') return;
    this.pinchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pinchPointers.size === 2) this.pinchDist = this.currentPinch();
  }

  private move(e: PointerEvent): void {
    if (e.pointerId === this.joyId) {
      let dx = e.clientX - this.joyOrigin.x;
      let dy = e.clientY - this.joyOrigin.y;
      const len = Math.hypot(dx, dy);
      if (len > this.radius) {
        // Taban parmağı takip eder: uzun yürüyüşte parmak kaymaz.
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
    const p = this.pinchPointers.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;
    if (this.pinchPointers.size === 2) {
      const d = this.currentPinch();
      if (this.pinchDist > 0 && d > 0) this.zoomFactor *= this.pinchDist / d;
      this.pinchDist = d;
    }
  }

  private up(e: PointerEvent): void {
    if (e.pointerId === this.joyId) {
      this.joyId = null;
      this.joyVec = { x: 0, y: 0 };
      this.rest();
      return;
    }
    this.pinchPointers.delete(e.pointerId);
    this.pinchDist = 0;
  }

  private currentPinch(): number {
    const [a, b] = [...this.pinchPointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  /** Her karede çağrılır: joystick ve klavyeyi birleştirir. */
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

  consume(): { zoom: number; action: boolean } {
    const r = { zoom: this.zoomFactor, action: this.actionPressed };
    this.zoomFactor = 1;
    this.actionPressed = false;
    return r;
  }
}
