import { ease, tweenOn } from '../core/tween';
import { TRADER_LOOK } from '../data/daily';
import { GUESTS, type CritterLook } from '../data/guests';
import { Figure, type FigureId } from './figure';

/** Görünüş tanımının 3B modeli var mı, hangisi (köylüler yalnız çizimdir)? */
export function figureOf(look: CritterLook): FigureId | null {
  if (look === TRADER_LOOK) return 'cingil';
  return (GUESTS.find((g) => g.look === look)?.id as FigureId | undefined) ?? null;
}

/** Misafir ya da gezgin satıcı (tools/blender/guests.py). Hareketleri ortaktır: bkz. Figure. */
export class Critter extends Figure {
  private readonly tall: number;

  constructor(readonly look: CritterLook) {
    super(figureOf(look) ?? 'diken');
    this.root.scale.setScalar(look.scale);
    this.root.userData.foot *= look.scale;
    this.tall = this.top;
  }

  /** Tepesinin yüksekliği (etiketler için), oturma yüksekliği hariç. */
  get height(): number { return (this.tall - 0.1) * this.look.scale; }

  /** Geliş animasyonu: yerden pıt diye çıkar. */
  popIn(): void {
    const s = this.look.scale;
    this.root.scale.setScalar(0.01);
    tweenOn(this.root, 0.55, (v) => this.root.scale.setScalar(Math.max(0.01, v * s)), { ease: ease.outBack });
  }
}
