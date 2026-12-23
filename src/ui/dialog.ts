import { sfx } from '../core/sfx';
import { GUEST_BY_ID, type CritterLook } from '../data/guests';
import { NPC_NAME, PLAYER_NAME, type Line, type Mood } from '../data/quests';
import { WEAR_COLORS, type Wearable } from '../data/wearables';
import { portraitHtml, prefetchPortraits } from '../render/portrait';
import { figureOf } from '../world/critter';
import { ICONS } from './icons';
import { GHOST_MS } from './tap';

const O = '#5a3b28';

const EYES: Record<Mood, string> = {
  happy: `<path d="M36 58q5-6 10 0M54 58q5-6 10 0" stroke="${O}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
  neutral: `<ellipse cx="41" cy="57" rx="3.2" ry="4" fill="${O}"/><ellipse cx="59" cy="57" rx="3.2" ry="4" fill="${O}"/><circle cx="42.2" cy="55.6" r="1.1" fill="#fff"/><circle cx="60.2" cy="55.6" r="1.1" fill="#fff"/>`,
  sad: `<path d="M36 56q5 4 10 1M54 57q5 3 10-1" stroke="${O}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M35 50l8 3M65 50l-8 3" stroke="${O}" stroke-width="2.2" stroke-linecap="round"/><path d="M38 61q-2 5 0 7q2-2 0-7z" fill="#8fd3ff" stroke="#5aa8ff" stroke-width="1"/>`,
  surprised: `<circle cx="41" cy="57" r="5" fill="#fff" stroke="${O}" stroke-width="2.4"/><circle cx="59" cy="57" r="5" fill="#fff" stroke="${O}" stroke-width="2.4"/><circle cx="41" cy="57.5" r="2.4" fill="${O}"/><circle cx="59" cy="57.5" r="2.4" fill="${O}"/>`,
  wink: `<ellipse cx="41" cy="57" rx="3.2" ry="4" fill="${O}"/><circle cx="42.2" cy="55.6" r="1.1" fill="#fff"/><path d="M54 58q5-6 10 0" stroke="${O}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
  love: `<path d="M41 62s-6-3.6-6-7.4a3 3 0 016-1 3 3 0 016 1c0 3.8-6 7.4-6 7.4zM59 62s-6-3.6-6-7.4a3 3 0 016-1 3 3 0 016 1c0 3.8-6 7.4-6 7.4z" fill="#ff6b8a"/>`,
};
const MOUTH: Record<Mood, string> = {
  happy: `<path d="M42 70q8 9 16 0z" fill="#c0565f" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/><path d="M45 73q5 3 10 0" stroke="#ff9eae" stroke-width="2" fill="none"/>`,
  neutral: `<path d="M44 71q6 5 12 0" stroke="${O}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
  sad: `<path d="M45 74q5-4 10 0" stroke="${O}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
  surprised: `<ellipse cx="50" cy="73" rx="4" ry="5" fill="#c0565f" stroke="${O}" stroke-width="2.2"/>`,
  wink: `<path d="M43 70q7 7 14 0" stroke="${O}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M52 72.5q3 5 5 0" fill="#ff8fa3" stroke="${O}" stroke-width="1.6"/>`,
  love: `<path d="M42 70q8 9 16 0z" fill="#c0565f" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>`,
};

const hx = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/** Giyilen örgü hediyelerin portre katmanları: boyun (atkı), baş (bere), eller (eldiven). */
function wornLayers(worn: readonly Wearable[]): { neck: string; head: string; hands: string } {
  const out = { neck: '', head: '', hands: '' };
  if (worn.includes('scarf')) {
    const [c, k] = WEAR_COLORS.scarf.map(hx);
    out.neck = `<path d="M27 84q23 13 46 0" stroke="${O}" stroke-width="13" fill="none" stroke-linecap="round"/>
      <path d="M27 84q23 13 46 0" stroke="${c}" stroke-width="9" fill="none" stroke-linecap="round"/>
      <path d="M36 89l1-5M46 91l0-5M56 91l0-5M65 88l-1-5" stroke="${k}" stroke-width="2" stroke-linecap="round"/>
      <path d="M60 89l7 11h7l-6-12z" fill="${c}" stroke="${O}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M66 95h5" stroke="${k}" stroke-width="2" stroke-linecap="round"/>`;
  }
  if (worn.includes('beanie')) {
    const [c, k] = WEAR_COLORS.beanie.map(hx);
    out.head = `<path d="M23 46q0-30 27-30t27 30z" fill="${c}" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M36 22q-3 12-2 22M50 17v27M64 22q3 12 2 22" stroke="${hx(0x5a94e0)}" stroke-width="2" fill="none" stroke-linecap="round"/>
      <rect x="21" y="40" width="58" height="11" rx="5.5" fill="${k}" stroke="${O}" stroke-width="3"/>
      <path d="M28 42v7M34 42v7M40 42v7M46 42v7M52 42v7M58 42v7M64 42v7M70 42v7" stroke="${hx(0xd6e6ff)}" stroke-width="1.8"/>
      <circle cx="50" cy="13" r="7" fill="${k}" stroke="${O}" stroke-width="2.6"/>`;
  }
  if (worn.includes('mittens')) {
    const [c, k] = WEAR_COLORS.mittens.map(hx);
    const m = (x: number, f: number) => `<g transform="translate(${x} 86) scale(${f} 1)">
      <path d="M-7 14v-12q0-9 7-9t7 9v12z" fill="${c}" stroke="${O}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M-7 0q-6 1-5 6q1 3 5 2" fill="${c}" stroke="${O}" stroke-width="2.2"/>
      <rect x="-8" y="10" width="16" height="5" rx="2" fill="${k}" stroke="${O}" stroke-width="2"/></g>`;
    out.hands = m(22, 1) + m(78, -1);
  }
  return out;
}

/** Nane Nine'nin portresi: 3B modelden çekilir (render/portrait.ts); hazır olana kadar çizim görünür. */
export const ninePortrait = (mood: Mood, worn: readonly Wearable[] = []): string =>
  portraitHtml('nine', mood, { worn, bg: '#ffeeda' }, () => nineDrawing(mood, worn));

/** Yedek çizim: duyguya göre göz, ağız ve yanak değişir. Giydiği hediyeler de çizilir. */
function nineDrawing(mood: Mood, worn: readonly Wearable[]): string {
  const w = wornLayers(worn);
  const blush = mood === 'love' || mood === 'happy' ? 0.95 : mood === 'sad' ? 0.35 : 0.7;
  return `<svg viewBox="0 0 100 100" class="portrait-svg" aria-hidden="true">
    <circle cx="50" cy="56" r="44" fill="#fff3e0"/>
    <path d="M18 100q2-20 32-20t32 20z" fill="#a98be0" stroke="${O}" stroke-width="3"/>
    ${w.neck ? '' : '<path d="M30 92q20 10 40 0" stroke="#7cc97a" stroke-width="7" fill="none" stroke-linecap="round"/>'}
    <ellipse cx="50" cy="62" rx="23" ry="21" fill="#ffd9bd" stroke="${O}" stroke-width="3"/>
    <path d="M27 58q-3-14 8-20M73 58q3-14-8-20" stroke="${O}" stroke-width="2.6" fill="#f4f1f6"/>
    <ellipse cx="27.5" cy="62" rx="5" ry="9" fill="#f4f1f6" stroke="${O}" stroke-width="2.4"/>
    <ellipse cx="72.5" cy="62" rx="5" ry="9" fill="#f4f1f6" stroke="${O}" stroke-width="2.4"/>
    ${w.head || `<path d="M14 44q2-30 36-30t36 30q-36 8-72 0z" fill="#ff5d5d" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>
    <ellipse cx="34" cy="30" rx="5" ry="3.4" fill="#fff8ec"/><ellipse cx="55" cy="24" rx="6" ry="3.8" fill="#fff8ec"/>
    <ellipse cx="72" cy="36" rx="4" ry="2.8" fill="#fff8ec"/><ellipse cx="22" cy="40" rx="3" ry="2" fill="#fff8ec"/>`}
    <ellipse cx="36" cy="67" rx="5.5" ry="3.4" fill="#ff9eae" opacity="${blush}"/>
    <ellipse cx="64" cy="67" rx="5.5" ry="3.4" fill="#ff9eae" opacity="${blush}"/>
    ${EYES[mood]}
    <circle cx="41" cy="57" r="8" fill="none" stroke="#d9a066" stroke-width="2.2"/>
    <circle cx="59" cy="57" r="8" fill="none" stroke="#d9a066" stroke-width="2.2"/>
    <path d="M49 57h2" stroke="#d9a066" stroke-width="2.2"/>
    <ellipse cx="50" cy="64" rx="2.6" ry="2" fill="#ffb98d"/>
    ${MOUTH[mood]}
    ${w.neck}${w.hands}
  </svg>`;
}

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
/** Rengi k oranında koyulaştırır. */
function Color(n: number, k: number): number {
  const c = (sh: number) => Math.round(((n >> sh) & 255) * k) << sh;
  return c(16) | c(8) | c(0);
}

/** Misafir ve Çıngıl 3B modelden çekilir; hazır olana kadar çizim görünür. (Panodaki köylüler: ui/villagers.ts) */
export function critterPortrait(look: CritterLook, mood: Mood, worn: readonly Wearable[] = []): string {
  const id = figureOf(look), draw = () => critterDrawing(look, mood, worn);
  return id ? portraitHtml(id, mood, { worn, bg: look.bg }, draw) : draw();
}

/** Çizim: görünüş tanımından (kulak, ağız, aksesuar); göz ve ağız Nine'ninkilerle aynı dil. */
function critterDrawing(look: CritterLook, mood: Mood, worn: readonly Wearable[]): string {
  const B = hex(look.body), BL = hex(look.belly), A = hex(look.accColor);
  const w = wornLayers(worn);
  const s = `stroke="${O}" stroke-width="3" stroke-linejoin="round"`;
  let back = '', ears = '', snout = '', acc = '', top = '';
  switch (look.ear) {
    case 'round':
      ears = `<circle cx="27" cy="38" r="10" fill="${B}" ${s}/><circle cx="73" cy="38" r="10" fill="${B}" ${s}/>
        <circle cx="27" cy="38" r="5" fill="#ffb3c7"/><circle cx="73" cy="38" r="5" fill="#ffb3c7"/>`;
      break;
    case 'long':
      ears = `<ellipse cx="39" cy="20" rx="7" ry="20" transform="rotate(-10 39 20)" fill="${B}" ${s}/><ellipse cx="61" cy="20" rx="7" ry="20" transform="rotate(10 61 20)" fill="${B}" ${s}/>
        <ellipse cx="39" cy="21" rx="3.4" ry="14" transform="rotate(-10 39 21)" fill="#ffb3c7"/><ellipse cx="61" cy="21" rx="3.4" ry="14" transform="rotate(10 61 21)" fill="#ffb3c7"/>`;
      break;
    case 'pointy':
      ears = `<path d="M25 50L28 18L48 38z" fill="${B}" ${s}/><path d="M75 50L72 18L52 38z" fill="${B}" ${s}/>
        <path d="M30 42L31 26L41 37z" fill="#ffb3c7"/><path d="M70 42L69 26L59 37z" fill="#ffb3c7"/>`;
      break;
    case 'tuft':
      ears = `<path d="M26 46L22 22L42 38z" fill="${hex(Color(look.body, 0.72))}" ${s}/><path d="M74 46L78 22L58 38z" fill="${hex(Color(look.body, 0.72))}" ${s}/>`;
      break;
    default:
      break;
  }
  if (look.spines) {
    const sp = hex(look.spines);
    let d = 'M20 70';
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * (1.05 - i * 0.11);
      const r1 = i % 2 ? 26 : 36;
      d += `L${(50 + Math.cos(a) * r1 * 1.05).toFixed(1)} ${(60 - Math.sin(a) * r1).toFixed(1)}`;
    }
    back = `<path d="${d}L80 70z" fill="${sp}" ${s}/>`;
  }
  let eyes = EYES[mood];
  let mouth = MOUTH[mood];
  if (look.snout === 'round') {
    snout = `<ellipse cx="50" cy="69" rx="11" ry="8" fill="${BL}" stroke="${O}" stroke-width="2.4"/><ellipse cx="50" cy="65.5" rx="3.6" ry="2.6" fill="${O}"/>`;
    mouth = `<g transform="translate(0 3)">${mouth}</g>`;
  } else if (look.snout === 'beak') {
    snout = `<path d="M43 63h14l-7 11z" fill="#ffb03a" ${s}/>`;
    mouth = '';
  } else {
    // Kurbağa: gözler kafanın üstünde, kocaman ağız
    top = `<circle cx="37" cy="40" r="11" fill="${B}" ${s}/><circle cx="63" cy="40" r="11" fill="${B}" ${s}/>
      <circle cx="37" cy="40" r="7.5" fill="#fff"/><circle cx="63" cy="40" r="7.5" fill="#fff"/>`;
    eyes = `<g transform="translate(-4 -17)">${eyes.replace(/cx="59"/g, 'cx="67"').replace(/cx="60.2"/g, 'cx="68.2"')}</g>`;
    mouth = mood === 'sad'
      ? `<path d="M36 74q14-8 28 0" stroke="${O}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`
      : `<path d="M32 68q18 14 36 0" fill="${mood === 'neutral' ? 'none' : '#c0565f'}" stroke="${O}" stroke-width="2.8" stroke-linecap="round"/>`;
  }
  switch (look.acc) {
    case 'postcap':
      acc = `<path d="M26 44q0-22 24-22t24 22z" fill="${A}" ${s}/><path d="M50 44q22-2 30 4q-14 4-30 0z" fill="${A}" ${s}/><circle cx="50" cy="32" r="4" fill="#ffd45c" stroke="${O}" stroke-width="2"/>`;
      break;
    case 'tophat':
      acc = `<rect x="38" y="4" width="26" height="26" rx="3" fill="${A}" ${s} transform="rotate(8 51 17)"/><rect x="38" y="22" width="26" height="5" fill="#ffd45c" transform="rotate(8 51 17)"/><ellipse cx="50" cy="31" rx="21" ry="5" fill="${A}" ${s} transform="rotate(8 50 31)"/>`;
      break;
    case 'glasses':
      acc = `<circle cx="41" cy="57" r="8.5" fill="none" stroke="${A}" stroke-width="2.6"/><circle cx="59" cy="57" r="8.5" fill="none" stroke="${A}" stroke-width="2.6"/><path d="M49.5 57h1" stroke="${A}" stroke-width="2.6"/>`;
      break;
    case 'bow':
      acc = `<path d="M62 34l-10-8v14zM62 34l10-8v14z" fill="${A}" ${s}/><circle cx="62" cy="34" r="3.6" fill="${A}" stroke="${O}" stroke-width="2"/>`;
      break;
    case 'apron':
      acc = `<path d="M24 50q-2-26 26-28t26 28q-26-10-52 0z" fill="${A}" ${s}/><circle cx="35" cy="36" r="2" fill="#fff"/><circle cx="60" cy="30" r="2" fill="#fff"/><circle cx="68" cy="40" r="2" fill="#fff"/>`;
      break;
    default:
      break;
  }
  const clothes = look.acc === 'apron'
    ? `<path d="M34 100v-12q16-6 32 0v12z" fill="${A}" stroke="${O}" stroke-width="2.6"/>`
    : look.acc === 'scarf'
      ? `<path d="M30 86q20 10 40 0" stroke="${A}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M60 90l6 10" stroke="${A}" stroke-width="7" stroke-linecap="round"/>`
      : '';
  const blush = mood === 'love' || mood === 'happy' ? 0.95 : mood === 'sad' ? 0.35 : 0.7;
  return `<svg viewBox="0 0 100 100" class="portrait-svg" aria-hidden="true">
    <circle cx="50" cy="56" r="44" fill="${look.bg}"/>
    ${back}
    <path d="M18 100q2-20 32-20t32 20z" fill="${B}" stroke="${O}" stroke-width="3"/>
    <ellipse cx="50" cy="96" rx="16" ry="12" fill="${BL}"/>
    ${clothes}
    ${ears}
    ${top}
    <ellipse cx="50" cy="60" rx="27" ry="24" fill="${B}" stroke="${O}" stroke-width="3"/>
    ${look.snout === 'beak' ? `<ellipse cx="50" cy="62" rx="20" ry="17" fill="${BL}"/>` : ''}
    <ellipse cx="33" cy="67" rx="5.5" ry="3.4" fill="#ff9eae" opacity="${blush}"/>
    <ellipse cx="67" cy="67" rx="5.5" ry="3.4" fill="#ff9eae" opacity="${blush}"/>
    ${w.neck}
    ${snout}
    ${eyes}
    ${mouth}
    ${w.head && look.acc !== 'glasses' ? w.head : acc}${w.head && look.acc === 'glasses' ? w.head : ''}
    ${w.hands}
  </svg>`;
}

/** Portreler için oyun durumundan okunanlar (main.ts bağlar): kimin ne giydiği, oyuncunun şapkası. */
export const portraitState = {
  worn: (_who: string): readonly Wearable[] => [],
  hat: (): string => 'straw',
};

/** Konuşanın portresi ve adı. */
export function speaker(who: string, mood: Mood): { name: string; portrait: string } {
  if (who === 'nine') return { name: NPC_NAME, portrait: ninePortrait(mood, portraitState.worn('nine')) };
  const g = GUEST_BY_ID[who];
  if (g) return { name: g.name, portrait: critterPortrait(g.look, mood, portraitState.worn(who)) };
  return { name: PLAYER_NAME, portrait: playerPortrait(mood, portraitState.hat()) };
}

/** Oyuncunun şapkası (3B'deki renklerle aynı). */
function playerHat(hat: string): string {
  const s = `stroke="${O}" stroke-width="3" stroke-linejoin="round"`;
  switch (hat) {
    case 'flower': {
      const fl = ['#ff9ec7', '#ffffff', '#ffd45c', '#c9a7ff', '#ff7b9c', '#ffffff', '#ff9ec7'];
      return `<path d="M24 46q26-12 52 0" stroke="${O}" stroke-width="9" fill="none" stroke-linecap="round"/>
        <path d="M24 46q26-12 52 0" stroke="#6cc24a" stroke-width="5" fill="none" stroke-linecap="round"/>
        ${fl.map((c, i) => {
          const x = 26 + i * 8;
          const y = 45 - Math.sin((i / 6) * Math.PI) * 7;
          return `<circle cx="${x}" cy="${y.toFixed(1)}" r="5" fill="${c}" stroke="${O}" stroke-width="1.8"/><circle cx="${x}" cy="${y.toFixed(1)}" r="1.6" fill="#ffb03a"/>`;
        }).join('')}`;
    }
    case 'sunhat':
      return `<ellipse cx="50" cy="43" rx="44" ry="8" fill="#fff1c4" ${s}/>
        <path d="M31 42q0-21 19-21t19 21z" fill="#fff1c4" ${s}/>
        <path d="M31.5 37h37" stroke="#5aa8ff" stroke-width="5"/>`;
    case 'beanie':
    case 'bobble': {
      const c = hat === 'beanie' ? '#ff9a3c' : '#ff5e5e';
      const rim = hat === 'beanie' ? '#ffd45c' : '#ffffff';
      return `<path d="M25 48q0-30 25-30t25 30z" fill="${c}" ${s}/>
        <rect x="23" y="41" width="54" height="10" rx="5" fill="${rim}" ${s}/>
        ${hat === 'bobble' ? `<circle cx="50" cy="15" r="7" fill="#fff" stroke="${O}" stroke-width="2.6"/>` : ''}`;
    }
    case 'postcap':
      return `<path d="M27 46q0-26 23-26t23 26z" fill="#5aa8ff" ${s}/>
        <path d="M30 46q20 10 44 0q-4 6-22 7q-16 0-22-7z" fill="#3d7fd1" ${s}/>
        <circle cx="50" cy="33" r="4.5" fill="#ffd45c" stroke="${O}" stroke-width="2"/>`;
    case 'knitbow':
      return `<path d="M62 30q8-12 16-3q-6 9-16 3zM62 30q-2-12 9-16q4 9-9 16z" fill="#ff9ec7" ${s}/>
        <circle cx="63" cy="30" r="5" fill="#ff7bab" stroke="${O}" stroke-width="2.4"/>`;
    case 'tophat':
      return `<ellipse cx="50" cy="42" rx="30" ry="6" fill="#6b4fa0" ${s}/>
        <rect x="35" y="6" width="30" height="36" rx="3" fill="#6b4fa0" ${s}/>
        <rect x="35" y="30" width="30" height="7" fill="#ffd45c" stroke="${O}" stroke-width="2.4"/>`;
    case 'leafcrown': {
      const lv = ['#6cc24a', '#ff9a3c', '#4fa83a', '#ffc93c', '#6cc24a', '#ff9a3c', '#4fa83a'];
      return `<path d="M24 46q26-12 52 0" stroke="${O}" stroke-width="8" fill="none" stroke-linecap="round"/>
        <path d="M24 46q26-12 52 0" stroke="#8a5a36" stroke-width="4" fill="none" stroke-linecap="round"/>
        ${lv.map((c, i) => {
          const x = 26 + i * 8;
          const y = 42 - Math.sin((i / 6) * Math.PI) * 7;
          return `<ellipse cx="${x}" cy="${y.toFixed(1)}" rx="4" ry="7" transform="rotate(${(i - 3) * 14} ${x} ${y.toFixed(1)})" fill="${c}" stroke="${O}" stroke-width="1.8"/>`;
        }).join('')}`;
    }
    case 'mortar':
      return `<path d="M30 44q0-18 20-18t20 18z" fill="#3a3550" ${s}/>
        <path d="M18 27l32-11l32 11l-32 11z" fill="#3a3550" ${s}/>
        <path d="M66 27v16" stroke="#ffc93c" stroke-width="3"/><circle cx="66" cy="45" r="3.5" fill="#ffc93c" stroke="${O}" stroke-width="1.8"/>`;
    case 'catears':
      return `<path d="M26 44q24-14 48 0" stroke="${O}" stroke-width="8" fill="none" stroke-linecap="round"/>
        <path d="M26 44q24-14 48 0" stroke="#ffb35c" stroke-width="4" fill="none" stroke-linecap="round"/>
        <path d="M27 40l4-22l14 14z" fill="#ffb35c" ${s}/><path d="M73 40l-4-22l-14 14z" fill="#ffb35c" ${s}/>
        <path d="M31 34l2-10l6 7z" fill="#ffd0d8"/><path d="M69 34l-2-10l-6 7z" fill="#ffd0d8"/>`;
    default:
      return `<ellipse cx="50" cy="42" rx="38" ry="7" fill="#f6d36b" ${s}/>
        <path d="M32 41q0-20 18-20t18 20z" fill="#f6d36b" ${s}/>
        <path d="M32.5 36h35" stroke="#ff6b6b" stroke-width="5"/>`;
  }
}

/** Oyuncu portresi: taktığı şapkayla, 3B modelden. */
export const playerPortrait = (mood: Mood = 'happy', hat = 'straw'): string =>
  portraitHtml('you', mood, { hat, bg: '#dff1ff' }, () => playerDrawing(mood, hat));

/** Yedek çizim: genç çiftçi; duyguya göre yüz. */
function playerDrawing(mood: Mood, hat: string): string {
  const blush = mood === 'love' || mood === 'happy' ? 0.9 : mood === 'sad' ? 0.35 : 0.7;
  return `<svg viewBox="0 0 100 100" class="portrait-svg" aria-hidden="true">
    <circle cx="50" cy="56" r="44" fill="#e6f6ff"/>
    <path d="M18 100q2-20 32-20t32 20z" fill="#4a8fe7" stroke="${O}" stroke-width="3"/>
    <path d="M40 82l10 8l10-8" fill="#ff6b6b" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>
    <ellipse cx="50" cy="60" rx="24" ry="22" fill="#ffd3ad" stroke="${O}" stroke-width="3"/>
    <path d="M28 50q22-14 44 0q-4-8-6-6q-6-4-10 0q-6-5-12 0q-6-4-10 0q-4-2-6 6z" fill="#8a5a36" stroke="${O}" stroke-width="2.4"/>
    <ellipse cx="35" cy="68" rx="5" ry="3" fill="#ff9e9e" opacity="${blush}"/><ellipse cx="65" cy="68" rx="5" ry="3" fill="#ff9e9e" opacity="${blush}"/>
    <g transform="translate(0 2)">${EYES[mood]}${MOUTH[mood]}</g>
    ${playerHat(hat)}
  </svg>`;
}

export interface Choice {
  label: string;
  /** Seçilince oyuncunun söylediği (varsayılan: label). null: hiçbir şey söylemez. */
  say?: string | null;
  icon?: string;
  style?: 'green' | 'gold' | 'ghost';
}

/**
 * Alt panel diyalog: portre, isim, daktilo yazısı, dokun-devam et, en sonda seçenekler.
 * play() her satırı sırayla gösterir ve seçilen seçeneğin sırasını (yoksa -1) döndürür.
 */
export class Dialog {
  private el: HTMLElement;
  private portrait: HTMLElement;
  private name: HTMLElement;
  private text: HTMLElement;
  private more: HTMLElement;
  private choicesEl: HTMLElement;
  private heartsEl: HTMLElement;
  private typing = 0;
  private autoTimer = 0;
  private full = '';
  private shown = 0;
  private resolveLine: (() => void) | null = null;
  private resolveChoice: ((i: number) => void) | null = null;
  isOpen = false;
  /** Her yeni satırda çağrılır (3B figürün duygusunu oynatmak için). */
  onLine: ((line: Line) => void) | null = null;
  onClose: (() => void) | null = null;

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'dialog';
    this.el.innerHTML = `
      <div class="dlg-sheet interactive">
        <div class="dlg-portrait" data-d="portrait"></div>
        <div class="dlg-body">
          <div class="dlg-head"><span class="dlg-name" data-d="name"></span><span class="dlg-hearts" data-d="hearts"></span></div>
          <div class="dlg-text" data-d="text"></div>
          <div class="dlg-choices" data-d="choices"></div>
        </div>
        <div class="dlg-more" data-d="more">▼</div>
      </div>`;
    parent.appendChild(this.el);
    const q = (k: string) => this.el.querySelector<HTMLElement>(`[data-d="${k}"]`)!;
    this.portrait = q('portrait');
    this.name = q('name');
    this.text = q('text');
    this.more = q('more');
    this.choicesEl = q('choices');
    this.heartsEl = q('hearts');
    this.el.querySelector('.dlg-sheet')!.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('.dlg-choice')) return;
      this.advance();
    });
  }

  /** Konuşma kutusunun ekrandaki üst kenarı (portre dışarı taşar, onu saymaz). */
  top(): number {
    return window.innerHeight - this.el.offsetHeight;
  }

  /** Konuşulan misafir ve dostluk kalbi (Faz 5): o konuşurken adının yanında görünür. */
  private friend: { who: string; hearts: number } | null = null;

  async play(lines: Line[], opts: { choices?: Choice[]; hearts?: number; friend?: { who: string; hearts: number } } = {}): Promise<number> {
    this.isOpen = true;
    this.el.classList.add('open');
    this.friend = opts.friend ?? null;
    this.setHearts(opts.hearts ?? 0);
    prefetchPortraits(() => {
      for (const l of lines) speaker(l.who, l.mood ?? 'neutral');
      if (opts.choices?.length) speaker('you', 'happy');
    });
    for (let i = 0; i < lines.length; i++) {
      const last = i === lines.length - 1;
      await this.showLine(lines[i], last && !!opts.choices?.length);
      if (last && opts.choices?.length) {
        const pick = await this.ask(opts.choices);
        // Oyuncu seçtiği cevabı kendi ağzından söyler (kısa, kendiliğinden geçen satır).
        const said = opts.choices[pick]?.say === undefined ? opts.choices[pick]?.label : opts.choices[pick].say;
        if (said) await this.showLine({ who: 'you', text: said, mood: pick === 0 ? 'happy' : 'neutral', auto: true }, false);
        this.close();
        return pick;
      }
    }
    this.close();
    return -1;
  }

  setHearts(n: number): void {
    this.heartsEl.classList.toggle('friend', !!this.friend);
    if (this.friend) {
      const h = this.friend.hearts;
      this.heartsEl.innerHTML = [0, 1, 2, 3, 4].map((i) => (i < h ? ICONS.heart : ICONS.heartEmpty)).join('');
      this.heartsEl.title = `Dostluk: ${h}/5`;
      return;
    }
    const shown = Math.min(5, n % 5 === 0 && n > 0 ? 5 : n % 5);
    const level = Math.floor(n / 5);
    let html = '';
    for (let i = 0; i < 5; i++) html += i < shown ? ICONS.heart : ICONS.heartEmpty;
    this.heartsEl.innerHTML = `${html}${level > 0 ? `<b>+${level * 5}</b>` : ''}`;
    this.heartsEl.title = `Dostluk: ${n}`;
  }

  /** Dostluk kalbi arttı: göstergeyi günceller ve zıplatır. */
  bumpFriend(who: string, hearts: number): void {
    if (!this.isOpen || this.friend?.who !== who) return;
    this.friend.hearts = hearts;
    this.setHearts(0);
    this.heartsEl.classList.remove('bump');
    void this.heartsEl.offsetWidth;
    this.heartsEl.classList.add('bump');
  }

  /** Dokunma / E / Boşluk: yazı akıyorsa tamamla, değilse sonraki satır. */
  advance(): void {
    if (!this.isOpen) return;
    clearTimeout(this.autoTimer);
    if (this.shown < this.full.length) {
      this.shown = this.full.length;
      this.text.textContent = this.full;
      return;
    }
    const r = this.resolveLine;
    this.resolveLine = null;
    r?.();
  }

  /** Seçenekler ekrana geldiği an: konuşmayı hızlı geçen dokunuş, okumadan seçim yapmasın. */
  private askedAt = -Infinity;
  /** Oyuncunun seçimi (dokunma / E): seçenekler yeni belirdiyse sayılmaz. */
  tapChoice(i: number): void {
    if (performance.now() - this.askedAt < GHOST_MS) return;
    sfx.tap();
    this.choose(i);
  }

  /** n. seçeneği seç (test kancası buradan girer). */
  choose(i: number): void {
    const r = this.resolveChoice;
    this.resolveChoice = null;
    r?.(i);
  }

  get hasChoices(): boolean {
    return this.resolveChoice !== null;
  }

  private showLine(line: Line, holdForChoices: boolean): Promise<void> {
    const nine = line.who === 'nine';
    const you = line.who === 'you';
    const mood = line.mood ?? 'neutral';
    const sp = speaker(line.who, mood);
    this.portrait.innerHTML = sp.portrait;
    this.portrait.classList.remove('pop');
    void this.portrait.offsetWidth;
    this.portrait.classList.add('pop');
    this.el.classList.toggle('you', you);
    this.name.textContent = sp.name;
    this.heartsEl.style.display = (nine && !this.friend) || (this.friend && line.who === this.friend.who) ? '' : 'none';
    this.choicesEl.innerHTML = '';
    this.more.style.visibility = 'hidden';
    this.full = line.text;
    this.shown = 0;
    this.text.textContent = '';
    this.onLine?.(line);
    cancelAnimationFrame(this.typing);
    let last = performance.now();
    let acc = 0;
    const step = (t: number) => {
      acc += (t - last) / 1000;
      last = t;
      const want = Math.min(this.full.length, Math.floor(acc * 42));
      if (want > this.shown) {
        const ch = this.full[want - 1];
        if (ch && ch !== ' ' && want % 3 === 0) (you ? sfx.chat : nine ? sfx.talk : sfx.chirp)();
        this.shown = want;
        this.text.textContent = this.full.slice(0, this.shown);
      }
      if (this.shown < this.full.length) this.typing = requestAnimationFrame(step);
      else if (line.auto) {
        // Kısa cevap: okunacak kadar bekle, sonra kendiliğinden geç.
        this.autoTimer = window.setTimeout(() => this.advance(), 650 + this.full.length * 12);
      } else if (!holdForChoices) this.more.style.visibility = 'visible';
    };
    this.typing = requestAnimationFrame(step);
    return new Promise((res) => {
      if (holdForChoices) {
        // Seçenekler yazı bitince gösterilir; dokunma yalnızca yazıyı tamamlar.
        const wait = () => (this.shown >= this.full.length ? res() : requestAnimationFrame(wait));
        this.resolveLine = () => { this.shown = this.full.length; this.text.textContent = this.full; };
        requestAnimationFrame(wait);
      } else {
        this.resolveLine = res;
      }
    });
  }

  private ask(choices: Choice[]): Promise<number> {
    this.more.style.visibility = 'hidden';
    this.choicesEl.innerHTML = '';
    choices.forEach((c, i) => {
      const b = document.createElement('button');
      b.className = `dlg-choice ${c.style ?? 'green'}`;
      b.dataset.choice = String(i);
      b.innerHTML = `${c.icon ?? ''}<span>${c.label}</span>`;
      b.style.animationDelay = `${i * 0.06}s`;
      b.addEventListener('click', () => this.tapChoice(i));
      this.choicesEl.appendChild(b);
    });
    this.askedAt = performance.now();
    return new Promise((res) => { this.resolveChoice = res; });
  }

  close(): void {
    cancelAnimationFrame(this.typing);
    clearTimeout(this.autoTimer);
    this.isOpen = false;
    this.resolveLine = null;
    this.resolveChoice = null;
    this.el.classList.remove('open');
    this.onClose?.();
  }
}
