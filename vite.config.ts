import { defineConfig } from 'vite';

export default defineConfig({
  // Göreli yollar: build hem web sunucusunda hem Capacitor (APK) içinde çalışır.
  base: './',
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
  },
});
