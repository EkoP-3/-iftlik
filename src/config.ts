/**
 * Test dönemi ayarı: her yeni sürümde (her build'de) kayıt silinir, oyun sıfırdan başlar.
 * Böylece her güncelleme temiz bir oyunla denenir. Yayından önce false yapılmalı.
 */
export const RESET_ON_UPDATE = true;

/** Build anında üretilen sürüm kimliği (vite.config.ts → define). */
export const BUILD_ID: string = typeof __BUILD_ID__ !== 'undefined' ? __BUILD_ID__ : 'dev';
