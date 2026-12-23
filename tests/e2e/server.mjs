// `dist` klasörünü (ya da DIST ile verilen kopyayı: denetim sürerken yeniden derlenebilsin) boş bir kapıda yayınlar: aynı anda birkaç kişi/iş çalışsa da kapılar çakışmaz.
import { preview } from 'vite';
import { createServer } from 'node:net';

export async function serve() {
  const port = await new Promise((res) => { const s = createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
  const srv = await preview({ logLevel: 'error', build: { outDir: process.env.DIST ?? 'dist' }, preview: { port, strictPort: true, host: '127.0.0.1' } });
  return { url: `http://127.0.0.1:${port}/`, close: () => srv.close() };
}
