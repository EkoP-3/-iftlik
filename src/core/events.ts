/** Küçük, tip güvenli olay yayıcı. Oyun mantığı ile görüntü arasındaki köprü. */
export class Emitter<T extends Record<string, unknown>> {
  private handlers: { [K in keyof T]?: Array<(p: T[K]) => void> } = {};

  on<K extends keyof T>(type: K, fn: (p: T[K]) => void): () => void {
    (this.handlers[type] ??= []).push(fn);
    return () => {
      this.handlers[type] = this.handlers[type]!.filter((h) => h !== fn);
    };
  }

  emit<K extends keyof T>(type: K, payload: T[K]): void {
    this.handlers[type]?.forEach((h) => h(payload));
  }
}
