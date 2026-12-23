import type { VillagerId } from '../data/orders';
import biyik from '../assets/koyluler/biyik.webp';
import fistik from '../assets/koyluler/fistik.webp';
import gagak from '../assets/koyluler/gagak.webp';
import kemal from '../assets/koyluler/kemal.webp';
import lale from '../assets/koyluler/lale.webp';
import papatya from '../assets/koyluler/papatya.webp';
import pofuduk from '../assets/koyluler/pofuduk.webp';
import zipzip from '../assets/koyluler/zipzip.webp';

/**
 * Sipariş panosundaki köylülerin yüzleri. Dünyada görünmedikleri için modelleri oyuna girmez: portreleri aynı stüdyoda
 * önceden çekilmiştir (`npm run koyluler`: tools/blender/villagers.py + tools/portreler).
 */
const FACES: Record<VillagerId, string> = { biyik, fistik, gagak, kemal, lale, papatya, pofuduk, zipzip };

export const villagerPortrait = (id: VillagerId): string =>
  `<img class="portrait-img" data-koylu="${id}" alt="" draggable="false" src="${FACES[id]}">`;

/** Pano ilk açıldığında yüzler boş görünmesin: resimler önceden iner. */
export function prefetchVillagers(): void {
  for (const src of Object.values(FACES)) new Image().src = src;
}
