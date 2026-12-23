// Sipariş panosundaki köylülerin portreleri: modelden hazır resim (`npm run koyluler`).
//   npm run koyluler                    modelleri yeniden üretir, sekizini de çeker
//   npm run koyluler -- lale kemal      yalnız bunları çeker (modeller hep birlikte yazılır)
//   npm run koyluler -- hazir           modeli yeniden üretmeden çeker (yalnız kadraj ya da ışık değiştiyse)
// Ara model build/koyluler.glb dosyasıdır; depoya ve oyun paketine girmez.
// Çıktı: src/assets/koyluler/<kimlik>.webp (OUT=<klasör> ile başka yere)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { createServer } from 'vite';

const root = new URL('../..', import.meta.url).pathname;
const args = process.argv.slice(2), only = args.filter((a) => a !== 'hazir');
const out = process.env.OUT ?? `${root}src/assets/koyluler`;
if (!args.includes('hazir')) {
  const r = spawnSync(process.env.BLENDER_PY ?? `${homedir()}/.blender-env/bin/python`, [`${root}tools/blender/villagers.py`], { stdio: 'inherit' });
  if (r.status) process.exit(r.status ?? 1);
}
const srv = await createServer({ root, configFile: false, logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false, fs: { strict: false } }, optimizeDeps: { entries: ['tools/portreler/cek.html'] }, cacheDir: 'build/.vite-koyluler' });
await srv.listen();
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage();
  p.on('pageerror', (e) => console.log('HATA', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('KONSOL', m.text().slice(0, 600)); });
  await p.goto(`${srv.resolvedUrls.local[0]}tools/portreler/cek.html`);
  await p.waitForFunction(() => window.cek, null, { timeout: 60000 });
  const res = await p.evaluate((o) => window.cek(o), only.length ? only : null);
  mkdirSync(out, { recursive: true });
  for (const [id, data] of Object.entries(res)) {
    const buf = Buffer.from(data, 'base64');
    writeFileSync(`${out}/${id}.webp`, buf);
    console.log(id.padEnd(9), (buf.length / 1024).toFixed(1), 'KB');
  }
} finally { await b.close(); await srv.close(); }
