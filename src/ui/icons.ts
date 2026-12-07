/**
 * Tatlı, kalın kahverengi kontürlü küçük SVG ikonlar (emoji yerine).
 * Hepsi 32x32 görünüm kutusunda; renkler oyunun paletinden.
 */
const O = '#5a3b28'; // kontür
const svg = (body: string) =>
  `<svg viewBox="0 0 32 32" class="icon" aria-hidden="true" fill="none" stroke="${O}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const ICONS = {
  wheat: svg(`
    <path d="M16 29V11" />
    <ellipse cx="16" cy="7.5" rx="3" ry="4.5" fill="#ffd45c"/>
    <ellipse cx="11.5" cy="13" rx="2.6" ry="4" transform="rotate(-35 11.5 13)" fill="#ffd45c"/>
    <ellipse cx="20.5" cy="13" rx="2.6" ry="4" transform="rotate(35 20.5 13)" fill="#ffd45c"/>
    <ellipse cx="11.5" cy="19.5" rx="2.6" ry="4" transform="rotate(-35 11.5 19.5)" fill="#ffd45c"/>
    <ellipse cx="20.5" cy="19.5" rx="2.6" ry="4" transform="rotate(35 20.5 19.5)" fill="#ffd45c"/>`),
  carrot: svg(`
    <path d="M10 4c2 3 3 5 5 6M17 3c0 3 0 5-1 7M23 6c-2 2-4 3-6 4" stroke="#3f9f3e" stroke-width="2.6"/>
    <path d="M12.5 10.5c3.5-2 8 0 8.5 3.5.3 2-1.5 4-3.5 6.5L10 28.5c-1 1-2.5 0-2-1.3l3.7-11c.4-2.3-.2-4.4.8-5.7z" fill="#ff8a2b"/>
    <path d="M12 17l2.5 1M11 21l2 .8M14 14l2.5 1" stroke-width="1.6"/>`),
  corn: svg(`
    <path d="M9 30c-1-6 0-12 4-16M23 30c1-6 0-12-4-16" fill="#7be07c"/>
    <ellipse cx="16" cy="13" rx="5.5" ry="10" fill="#ffd45c"/>
    <path d="M13 8h6M12 12h8M12 16h8M13 20h6M16 4v18" stroke-width="1.4"/>`),
  strawberry: svg(`
    <path d="M16 29c-6-3-10-8-10-13 0-4 4-6 10-4 6-2 10 0 10 4 0 5-4 10-10 13z" fill="#ff4d6a"/>
    <path d="M10 10l3 2 3-4 3 4 3-2-1 3H11z" fill="#5cc85a"/>
    <circle cx="12" cy="17" r=".6" fill="#fff3a8" stroke="none"/><circle cx="17" cy="16" r=".6" fill="#fff3a8" stroke="none"/>
    <circle cx="20" cy="20" r=".6" fill="#fff3a8" stroke="none"/><circle cx="14" cy="22" r=".6" fill="#fff3a8" stroke="none"/>
    <circle cx="17" cy="25" r=".6" fill="#fff3a8" stroke="none"/>`),
  /** Hasat: tatlı eldiven */
  harvest: svg(`
    <path d="M9 17V9.5a2 2 0 014 0V15M13 14V7a2 2 0 014 0v7M17 14V8a2 2 0 014 0v7M21 15v-4a2 2 0 014 0v8c0 6-4 10-9 10s-7.5-3-9-6l-2.5-4.5a2 2 0 013.3-2.2L9 17" fill="#ffd3ad"/>`),
  coin: svg(`
    <circle cx="16" cy="16" r="12" fill="#ffc93c"/>
    <circle cx="16" cy="16" r="8" fill="#ffe27a" stroke-width="1.6"/>
    <path d="M16 11.5v9" stroke-width="2.4"/>`),
  gem: svg(`
    <path d="M9 5h14l6 8-13 15L3 13z" fill="#7fd6ff"/>
    <path d="M3 13h26M12 5l-2 8 6 15 6-15-2-8" stroke-width="1.5"/>
    <path d="M8.5 9l1.5-2" stroke="#fff" stroke-width="1.8"/>`),
  basket: svg(`
    <path d="M9 13c0-5 3-8 7-8s7 3 7 8" stroke-width="2.4"/>
    <path d="M4 13h24l-3 13a3 3 0 01-3 2H10a3 3 0 01-3-2z" fill="#d9a066"/>
    <path d="M9 17l1 7M16 17v7M23 17l-1 7" stroke-width="1.6"/>`),
  bag: svg(`
    <path d="M11.5 11V9a4.5 4.5 0 019 0v2" stroke-width="2.4"/>
    <path d="M6.5 12.5c0-1 .8-1.8 1.8-1.8h15.4c1 0 1.8.8 1.8 1.8l1.2 12.7a2.8 2.8 0 01-2.8 3H8.1a2.8 2.8 0 01-2.8-3z" fill="#ff9f6b"/>
    <path d="M6.6 15.5h18.8" stroke-width="1.6"/>
    <rect x="13" y="13.5" width="6" height="4.5" rx="1.5" fill="#ffd45c" stroke-width="1.6"/>`),
  wrench: svg(`
    <path d="M20.5 4.5a6.5 6.5 0 00-6.2 8.4L5.2 22a2.6 2.6 0 003.7 3.7l9.1-9.1a6.5 6.5 0 008.4-6.2l-3.6 3.6-3.6-1-1-3.6z" fill="#c9d6e3"/>
    <circle cx="7.1" cy="23.9" r="1.1" fill="#5a3b28" stroke="none"/>`),
  wood: svg(`
    <rect x="3" y="15" width="22" height="7" rx="3.5" fill="#d39a62"/>
    <rect x="7" y="8" width="22" height="7" rx="3.5" fill="#e8b47a"/>
    <ellipse cx="25.5" cy="11.5" rx="2.5" ry="3.5" fill="#f6d9a8"/>
    <ellipse cx="21.5" cy="18.5" rx="2.5" ry="3.5" fill="#f6d9a8"/>
    <path d="M10 11.5h7M6 18.5h8" stroke-width="1.4"/>`),
  axe: svg(`
    <path d="M9 29L21 8" stroke-width="3.4"/>
    <path d="M9 29L21 8" stroke="#d39a62" stroke-width="1.6"/>
    <path d="M17 6c3-3 9-2 11 2l-3 6c-3-1-6-2-8-4z" fill="#c9d6de"/>
    <path d="M27 8.5l-2.5 5" stroke="#fff" stroke-width="1.6"/>
    <path d="M11 24.5l2 1.2" stroke="#ff6b6b" stroke-width="2.4"/>`),
  shop: svg(`
    <path d="M5 13l2-7h18l2 7z" fill="#5aa8ff"/>
    <path d="M5 13c0 2 1.6 3 3 3s3-1 3-3c0 2 1.5 3 2.5 3S16 15 16 13c0 2 1.5 3 2.5 3S21 15 21 13c0 2 1.6 3 3 3s3-1 3-3" fill="#fff"/>
    <path d="M7 16v11h18V16" fill="#fff3e0"/>
    <path d="M13 27v-6h6v6" fill="#d39a62"/>`),
  lock: svg(`
    <path d="M10 14v-3a6 6 0 0112 0v3" stroke-width="2.6"/>
    <rect x="6" y="14" width="20" height="14" rx="5" fill="#ffc93c"/>
    <circle cx="16" cy="20" r="2" fill="${O}"/><path d="M16 21.5v3"/>`),
  unlock: svg(`
    <path d="M10 14v-3a6 6 0 0111.5-2.5" stroke-width="2.6"/>
    <rect x="6" y="14" width="20" height="14" rx="5" fill="#7be07c"/>
    <path d="M12 21l3 3 5-6" stroke-width="2.4"/>`),
  bolt: svg(`<path d="M18 3L7 18h8l-2 11 12-16h-8z" fill="#ffe27a"/>`),
  door: svg(`
    <path d="M7 29V14a9 9 0 0118 0v15z" fill="#c68a52"/>
    <circle cx="16" cy="12" r="3" fill="#ffe7a0" stroke-width="1.6"/>
    <circle cx="21" cy="21" r="1.4" fill="#ffd45c"/>
    <path d="M4 29h24"/>`),
  exit: svg(`
    <path d="M14 29H7V14a9 9 0 0114-7.5" fill="#c68a52"/>
    <path d="M17 18h12M24 13l5 5-5 5" stroke-width="2.6"/>`),
  talk: svg(`
    <path d="M16 5c7 0 12 4.2 12 9.5S23 24 16 24c-1.2 0-2.3-.1-3.4-.4L6.5 27l1.5-5.2C5.5 20 4 17.4 4 14.5 4 9.2 9 5 16 5z" fill="#fff"/>
    <circle cx="11" cy="14.5" r="1.6" fill="${O}" stroke="none"/><circle cx="16" cy="14.5" r="1.6" fill="${O}" stroke="none"/><circle cx="21" cy="14.5" r="1.6" fill="${O}" stroke="none"/>`),
  heart: svg(`<path d="M16 27S4 20 4 12a6 6 0 0112-1.5A6 6 0 0128 12c0 8-12 15-12 15z" fill="#ff6b8a"/><path d="M9 10.5a3 3 0 012.5-2" stroke="#fff" stroke-width="1.8"/>`),
  heartEmpty: svg(`<path d="M16 27S4 20 4 12a6 6 0 0112-1.5A6 6 0 0128 12c0 8-12 15-12 15z" fill="#f0e2cf"/>`),
  gift: svg(`
    <rect x="5" y="13" width="22" height="15" rx="3" fill="#ff8fb8"/>
    <rect x="3" y="9" width="26" height="6" rx="2.5" fill="#ffb3c7"/>
    <path d="M16 9v19" stroke="#ffd45c" stroke-width="3.6"/><path d="M16 9v19" stroke-width="0"/>
    <path d="M16 9c-2-5-8-5-7-1s7 1 7 1zM16 9c2-5 8-5 7-1s-7 1-7 1z" fill="#ffd45c"/>`),
  pointer: svg(`<path d="M11 3h10v12h6L16 29 5 15h6z" fill="#ffd45c" stroke-width="2.4"/><path d="M14 6v8" stroke="#fff" stroke-width="2"/>`),
  star: svg(`<path d="M16 3l3.8 7.9 8.7 1.2-6.3 6 1.6 8.6L16 22.6 8.2 26.7l1.6-8.6-6.3-6 8.7-1.2z" fill="#ffd45c"/>`),
  sprout: svg(`
    <path d="M16 28V15" stroke-width="2.4"/>
    <path d="M16 16c-1-5-5-8-10-7 0 5 4 8 10 7zM16 13c1-5 5-8 10-7 0 5-4 8-10 7z" fill="#7be07c"/>
    <path d="M9 28h14" />`),
  quest: svg(`
    <rect x="6" y="4" width="20" height="25" rx="4" fill="#fff3e0"/>
    <path d="M11 4V2.5h10V4" fill="#d39a62"/>
    <path d="M10.5 12l2 2 3.5-4M18.5 12.5h3.5M10.5 20l2 2 3.5-4M18.5 20.5h3.5" stroke-width="1.8"/>`),
  egg: svg(`
    <path d="M16 4c5 0 9.5 8 9.5 14S21.5 28.5 16 28.5 6.5 24 6.5 18 11 4 16 4z" fill="#fff1dc"/>
    <path d="M11 14c.8-2.5 2.2-4.5 3.6-5.3" stroke="#fff" stroke-width="2"/>
    <circle cx="20" cy="21" r="1" fill="#f0d3a8" stroke="none"/><circle cx="17.5" cy="24" r=".7" fill="#f0d3a8" stroke="none"/>`),
  chicken: svg(`
    <path d="M13 6.5c0-2 1.5-3 2.5-2 .5-1.6 2.6-1.4 2.6.3 1.5-.6 2.6 1 1.4 2.2" fill="#ff6b6b" stroke-width="1.6"/>
    <path d="M16 7c-4.5 0-7 3.6-7 7.5 0 .6 0 1.2.2 1.8C6.5 15.5 4 17 4 19.5 4 25 9.5 28 16 28s12-3 12-8.5c0-3-2.5-4.5-4.5-4.5-.5-4.5-3-8-7.5-8z" fill="#fff"/>
    <path d="M9.2 15.2c1 1.5 1.5 3.5 1.1 5.5" stroke-width="1.6"/>
    <path d="M10.5 11.5l-3.5 1.3 3.5 1.2z" fill="#ffb03a" stroke-width="1.4"/>
    <circle cx="13.5" cy="11" r="1.3" fill="${O}" stroke="none"/>
    <path d="M17 19c2 2.5 5 2.5 7 .5" fill="#f3ead8" stroke-width="1.6"/>
    <circle cx="11.5" cy="14.5" r="1.3" fill="#ffb3c7" stroke="none"/>`),
  coop: svg(`
    <path d="M4 15L16 5l12 10" fill="#ff8fa3" stroke-width="2.4"/>
    <path d="M7 14v13h18V14" fill="#ffe7b3"/>
    <path d="M12.5 27v-5a3.5 3.5 0 017 0v5" fill="#a8703f"/>
    <circle cx="16" cy="14" r="2.6" fill="#fff3e0" stroke-width="1.6"/>
    <path d="M2 27h28" />`),
  milk: svg(`
    <path d="M12 3.5h8v3.2l3 4.3V27a2 2 0 01-2 2H11a2 2 0 01-2-2V11l3-4.3z" fill="#f4fbff"/>
    <path d="M12 3.5h8v3.2h-8z" fill="#5aa8ff"/>
    <path d="M9 15h14v7H9z" fill="#bfe3ff" stroke-width="1.6"/>
    <path d="M13 17.5c1.2-1 2.6-1 3 .2.4-1.2 2-1.2 3 0" stroke-width="1.4"/>
    <path d="M12.5 10.5v2.5" stroke="#fff" stroke-width="2"/>`),
  cow: svg(`
    <path d="M7 10.5c-2.5 0-4-1.5-4.5-3 2 .2 3.5-.4 5-1.2M25 10.5c2.5 0 4-1.5 4.5-3-2 .2-3.5-.4-5-1.2" fill="#fff"/>
    <path d="M10 6.5c0-2 1-3 2-3M22 6.5c0-2-1-3-2-3" stroke="#e8c48a" stroke-width="2.4"/>
    <path d="M16 5c6 0 9 3.5 9 8.5 0 3-1 5-2.5 6.2H9.5C8 18.5 7 16.5 7 13.5 7 8.5 10 5 16 5z" fill="#fff"/>
    <path d="M18 5.4c2.5.6 4.6 2.6 4.6 5.1-1.8.4-3.6-.7-4.6-2.4z" fill="#5a4a6a" stroke="none"/>
    <ellipse cx="16" cy="22" rx="8.5" ry="6.5" fill="#ffb3c7"/>
    <ellipse cx="13" cy="22.5" rx="1.3" ry="1.8" fill="${O}" stroke="none"/><ellipse cx="19" cy="22.5" rx="1.3" ry="1.8" fill="${O}" stroke="none"/>
    <circle cx="12" cy="12.5" r="1.4" fill="${O}" stroke="none"/><circle cx="20" cy="12.5" r="1.4" fill="${O}" stroke="none"/>`),
  dairy: svg(`
    <path d="M3 14L16 4l13 10" fill="#e8594f" stroke-width="2.4"/>
    <path d="M6 13v14h20V13" fill="#ff8a7a"/>
    <path d="M11 27v-8h10v8" fill="#fff1d6"/>
    <path d="M11 19l10 8M21 19l-10 8" stroke="#e8594f" stroke-width="1.6"/>
    <circle cx="16" cy="12.5" r="2.4" fill="#fff1d6" stroke-width="1.6"/>
    <path d="M2 27h28" />`),
  moon: svg(`
    <path d="M21 4.5A11.5 11.5 0 1027.5 20 9 9 0 0121 4.5z" fill="#ffe08a"/>
    <circle cx="13" cy="17" r="1.2" fill="#f0c860" stroke="none"/><circle cx="17" cy="23" r="1.6" fill="#f0c860" stroke="none"/>`),
  board: svg(`
    <path d="M6 28V9M26 28V9" stroke-width="2.4"/>
    <path d="M3 9.5L16 4l13 5.5" fill="#ff6b6b" stroke-width="2.2"/>
    <rect x="5" y="10" width="22" height="14" rx="3" fill="#f0c98e"/>
    <path d="M8.5 12.5h6v8h-6z" fill="#fff3a8" stroke-width="1.5"/><path d="M17.5 12.5h6v8h-6z" fill="#ffd0e6" stroke-width="1.5"/>
    <circle cx="11.5" cy="12.5" r="1.1" fill="#e8594f" stroke="none"/><circle cx="20.5" cy="12.5" r="1.1" fill="#e8594f" stroke="none"/>`),
  clock: svg(`
    <circle cx="16" cy="17" r="11" fill="#fff3e0"/>
    <path d="M16 10v7l4.5 3" stroke-width="2.4"/>
    <path d="M12 3.5h8M16 3.5V6" stroke-width="2.4"/>`),
  swap: svg(`
    <path d="M7 13a9 9 0 0116-4l2 2" stroke-width="2.6"/><path d="M25.5 5v6.5H19" stroke-width="2.6"/>
    <path d="M25 19a9 9 0 01-16 4l-2-2" stroke-width="2.6"/><path d="M6.5 27v-6.5H13" stroke-width="2.6"/>`),
  chest: svg(`
    <path d="M4 14c0-5 5-8 12-8s12 3 12 8z" fill="#ffb35c"/>
    <rect x="4" y="14" width="24" height="13" rx="2.5" fill="#d9874a"/>
    <path d="M4 18h24M10 7.5V27M22 7.5V27" stroke-width="1.8"/>
    <rect x="13.5" y="15" width="5" height="6" rx="1.5" fill="#ffd45c"/>`),
  flour: svg(`
    <path d="M8 11c0-3 3-5 8-5s8 2 8 5l1 14c0 2-4 4-9 4s-9-2-9-4z" fill="#fff8ec"/>
    <path d="M9 11c2 1.5 12 1.5 14 0" stroke-width="1.6"/>
    <path d="M13 3.5l3 2.5 3-2.5" stroke-width="2"/>
    <path d="M16 15v8M13 17l3 3 3-3" stroke="#e0b25c" stroke-width="2"/>`),
  cornmeal: svg(`
    <path d="M8 11c0-3 3-5 8-5s8 2 8 5l1 14c0 2-4 4-9 4s-9-2-9-4z" fill="#ffe07a"/>
    <path d="M9 11c2 1.5 12 1.5 14 0" stroke-width="1.6"/>
    <path d="M13 3.5l3 2.5 3-2.5" stroke-width="2"/>
    <ellipse cx="16" cy="19" rx="3" ry="4.6" fill="#ffc93c" stroke-width="1.6"/>`),
  bread: svg(`
    <path d="M4 18c0-6 5-10 12-10s12 4 12 10c0 3-2 5-4 5H8c-2 0-4-2-4-5z" fill="#e0a45c"/>
    <path d="M10 12l2 4M16 11v4.5M22 12l-2 4" stroke="#fff3d6" stroke-width="2"/>
    <path d="M6 23h20" stroke-width="1.6"/>`),
  cornbread: svg(`
    <rect x="5" y="11" width="22" height="13" rx="3.5" fill="#f2c14e"/>
    <path d="M5 15.5h22" stroke-width="1.6"/>
    <path d="M12 11v13M20 11v13" stroke-width="1.4"/>
    <circle cx="8.5" cy="19.5" r="1" fill="#e0a12c" stroke="none"/><circle cx="16" cy="20.5" r="1" fill="#e0a12c" stroke="none"/><circle cx="23.5" cy="19.5" r="1" fill="#e0a12c" stroke="none"/>`),
  carrotcake: svg(`
    <path d="M5 14l11-7 11 7v11H5z" fill="#e88a3a"/>
    <path d="M5 14h22" stroke-width="1.6"/>
    <path d="M5 19c3 1.5 5-1 8 0s5 1.5 8 0 4 0 6 0" fill="none" stroke="#fff3e0" stroke-width="2.4"/>
    <path d="M14 7.5c1-2 3-2 4-3.5" stroke="#3f9f3e" stroke-width="2"/>
    <path d="M14.5 9l2.5-2.5 1 2.5z" fill="#ff8a2b" stroke-width="1.4"/>`),
  mill: svg(`
    <path d="M11 28l2-15h6l2 15z" fill="#fff3e0"/>
    <path d="M10.5 13.5L16 8l5.5 5.5z" fill="#e8594f"/>
    <path d="M14.5 28v-4h3v4" stroke-width="1.6"/>
    <path d="M16 11l-8-6M16 11l9-5M16 11l-7 8M16 11l8 7" stroke-width="2.4"/>
    <circle cx="16" cy="11" r="1.6" fill="#ffd45c" stroke-width="1.4"/>`),
  bakery: svg(`
    <path d="M5 28V17a11 9 0 0122 0v11z" fill="#d9874a"/>
    <path d="M5 17a11 9 0 0122 0" fill="#fff3e0"/>
    <path d="M11 28v-6a5 5 0 0110 0v6" fill="#5a3b28" stroke-width="1.6"/>
    <path d="M13 26.5h6" stroke="#ff8a2b" stroke-width="2"/>
    <rect x="20" y="4" width="4" height="7" rx="1" fill="#c0653d" stroke-width="1.6"/>`),
  shore: svg(`
    <path d="M3 20c3-6 8-9 13-9s10 3 13 9" fill="#8fd16a"/>
    <path d="M3 20h26" stroke-width="1.6"/>
    <path d="M3 25c2.5-2 5-2 7.5 0s5 2 7.5 0 5-2 7.5 0" stroke="#5aa8ff" stroke-width="2.2"/>
    <path d="M16 11V6M16 6c2-2 4-2 6-1M16 6c-2-2-4-2-6-1" stroke="#3f9f3e" stroke-width="1.8"/>`),
  root: svg(`
    <path d="M16 3v10M16 13c-2 4-6 6-9 7M16 13c2 4 6 6 9 7M16 13v9c0 3-2 5-4 6M16 22c1 3 3 4 5 5" stroke="#8a5a36" stroke-width="2.6"/>
    <circle cx="16" cy="7" r="3.4" fill="#ff6b8a" stroke-width="1.6"/>`),
} as const;

export type IconName = keyof typeof ICONS;

/** Ürün kimliğinden ikon (yoksa yıldız). */
export function cropIcon(id: string): string {
  return (ICONS as Record<string, string>)[id] ?? ICONS.star;
}
