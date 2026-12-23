import { defineConfig } from 'vite';

export default defineConfig({
  // Göreli yollar: build hem web sunucusunda hem Capacitor (APK) içinde çalışır.
  base: './',
  assetsInclude: ['**/*.glb'],
  // Her build'e ayrı kimlik: test döneminde yeni sürüm gelince kayıt sıfırlanır (src/config.ts).
  define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)) },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
  },
});
