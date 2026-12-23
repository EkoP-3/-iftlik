import { defineConfig } from 'vite';
import { modelPack } from './tools/models/pack.mjs';

export default defineConfig({
  // Göreli yollar: build hem web sunucusunda hem Capacitor (APK) içinde çalışır.
  base: './',
  // Blender modelleri derlemede sadeleştirilip tek pakete konur (uzak ve gölge sürümleriyle).
  plugins: [modelPack('src/assets/models')],
  // Her build'e ayrı kimlik: test döneminde yeni sürüm gelince kayıt sıfırlanır (src/config.ts).
  define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)) },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
    // Model paketi ayrı parçadır; adı alt çizgiyle başlamasın (bazı barındırıcılar öyle dosyaları sunmaz).
    rollupOptions: { output: { chunkFileNames: (c) => (c.name.includes('models') ? 'assets/modeller-[hash].js' : 'assets/[name]-[hash].js') } },
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
  },
});
