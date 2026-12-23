/**
 * Açılış ekranı: iki kayıttan biri seçilir.
 * - Oyunum: asıl kayıt, güncellemelerde silinmez.
 * - Test kaydı: her yeni sürümde kendiliğinden sıfırlanır; istenince elle de sıfırlanabilir.
 */
import { chapterOf } from '../data/chapters';
import { peekSave, type SaveInfo, type Slot } from '../core/save';
import { ICONS } from './icons';
import startArt from '../assets/start.webp';

const ago = (ms: number): string => {
  if (!ms) return '';
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 1) return 'az önce';
  if (m < 60) return `${m} dk önce`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} sa önce`;
  return `${Math.round(h / 24)} gün önce`;
};

const summary = (i: SaveInfo | null): string =>
  i ? `Seviye ${i.level} · Bölüm ${chapterOf(i.level).n} · ${ICONS.coin}${i.coins.toLocaleString('tr-TR')}${i.savedAt ? ` · ${ago(i.savedAt)}` : ''}` : 'Henüz kayıt yok';

/**
 * Kayıt seçimini bekler. testWasReset: bu açılışta yeni sürüm yüzünden test kaydı silindi mi.
 * Dönen değer: seçilen kayıt ve "sıfırdan başlat" istenip istenmediği.
 */
export function chooseSlot(root: HTMLElement, testWasReset: boolean): Promise<{ slot: Slot; fresh: boolean }> {
  return new Promise((resolve) => {
    const main = peekSave('main');
    const test = peekSave('test');
    const el = document.createElement('div');
    el.className = 'start-screen interactive';
    el.style.setProperty('--start-art', `url("${startArt}")`);
    el.innerHTML = `
      <div class="start-box">
        <div class="start-logo">${ICONS.wheat}<h1>Çiftlik</h1></div>
        <div class="slot-card main">
          <div class="slot-ic">${ICONS.heart}</div>
          <div class="slot-info"><b>Oyunum</b><span>${summary(main)}</span></div>
          <button class="buy" data-slot="main">${main ? 'Devam et' : 'Yeni oyun'}</button>
        </div>
        <div class="slot-card test">
          <div class="slot-ic">${ICONS.wrench}</div>
          <div class="slot-info"><b>Test kaydı ${testWasReset ? '<em class="slot-new">yeni sürüm: sıfırlandı</em>' : ''}</b><span>${summary(test)}</span></div>
          <div class="slot-btns">
            <button class="buy" data-slot="test">${test ? 'Devam et' : 'Başlat'}</button>
            ${test ? '<button class="buy small cant" data-fresh>Sıfırdan</button>' : ''}
          </div>
        </div>
        <p class="start-note">"Oyunum" hiç silinmez. Test kaydı her güncellemede sıfırlanır; sol üstteki ${ICONS.wrench} test araçları yalnız ondadır.</p>
      </div>`;
    root.appendChild(el);
    const done = (slot: Slot, fresh: boolean) => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 250);
      resolve({ slot, fresh });
    };
    el.querySelector('[data-slot="main"]')!.addEventListener('click', () => done('main', false));
    el.querySelector('[data-slot="test"]')!.addEventListener('click', () => done('test', false));
    const fresh = el.querySelector<HTMLButtonElement>('[data-fresh]');
    fresh?.addEventListener('click', () => {
      if (fresh.dataset.sure) return done('test', true);
      fresh.dataset.sure = '1';
      fresh.textContent = 'Emin misin?';
      fresh.classList.remove('cant');
      fresh.classList.add('danger');
    });
  });
}
