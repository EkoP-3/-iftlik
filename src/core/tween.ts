/** Hafif tween sistemi: "esnek" hissin temeli (pop, zıplama, ezilip uzama). */
export type Ease = (t: number) => number;

export const ease = {
  linear: (t: number) => t,
  outQuad: (t: number) => 1 - (1 - t) * (1 - t),
  inQuad: (t: number) => t * t,
  inOutSine: (t: number) => -(Math.cos(Math.PI * t) - 1) / 2,
  outBack: (t: number) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  outElastic: (t: number) => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },
};

interface Active {
  cancelled?: boolean;
  elapsed: number;
  duration: number;
  delay: number;
  ease: Ease;
  update: (v: number) => void;
  done?: () => void;
}

const active: Active[] = [];

export interface TweenHandle {
  /** Tween'i durdurur; `done` çağrılmaz. */
  cancel(): void;
}

export function tween(
  duration: number,
  update: (v: number) => void,
  opts: { ease?: Ease; delay?: number; done?: () => void } = {},
): TweenHandle {
  const a: Active = { elapsed: 0, duration, delay: opts.delay ?? 0, ease: opts.ease ?? ease.outQuad, update, done: opts.done };
  active.push(a);
  return { cancel: () => { a.cancelled = true; } };
}

/** Aynı anahtarlı eski tween'i iptal edip yenisini başlatır (tekrar tetiklenen efektler çakışmasın). */
const keyed = new WeakMap<object, TweenHandle>();
export function tweenOn(
  key: object,
  duration: number,
  update: (v: number) => void,
  opts: { ease?: Ease; delay?: number; done?: () => void } = {},
): TweenHandle {
  keyed.get(key)?.cancel();
  const h = tween(duration, update, opts);
  keyed.set(key, h);
  return h;
}

/** Test/debug: çalışan tween sayısı. */
export function activeTweenCount(): number {
  return active.filter((a) => !a.cancelled).length;
}

export function updateTweens(dt: number): void {
  for (let i = active.length - 1; i >= 0; i--) {
    const a = active[i];
    if (a.cancelled) {
      active.splice(i, 1);
      continue;
    }
    if (a.delay > 0) {
      a.delay -= dt;
      continue;
    }
    a.elapsed += dt;
    const t = Math.min(1, a.elapsed / a.duration);
    a.update(a.ease(t));
    if (t >= 1) {
      active.splice(i, 1);
      a.done?.();
    }
  }
}

/** Bir nesneye "boing" ezilip uzama efekti uygular (scale tabanlı). */
export function squash(
  target: { scale: { set(x: number, y: number, z: number): void } },
  base = 1,
  amount = 0.25,
  duration = 0.45,
): void {
  // Aynı nesneye üst üste gelen efektler birbirini bozmasın: eskisini iptal et, dinlenme ölçeğine dön.
  tweenOn(target, duration, (v) => {
    const k = Math.sin(v * Math.PI * 2.5) * (1 - v) * amount;
    target.scale.set(base * (1 + k * 0.6), base * (1 - k), base * (1 + k * 0.6));
  }, { ease: ease.linear, done: () => target.scale.set(base, base, base) });
}
