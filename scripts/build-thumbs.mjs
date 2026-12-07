// Ürün küçük resimleri: çalışan uygulamanın #/thumb/<ürün> sahnesini başsız Chrome'da açıp ekran görüntüsü alır.
// Kullanım: npm run build && npm run preview (ayrı terminal) && node scripts/build-thumbs.mjs [taban adres]
import fs from 'node:fs';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const base = process.argv[2] || 'http://localhost:4173';
const { products } = JSON.parse(fs.readFileSync('src/data/seed.json', 'utf8'));
fs.mkdirSync('public/thumbs', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
let done = 0;
for (const p of products) {
  await page.goto(`${base}/#/thumb/${p.id}`);
  await page.reload();
  try {
    await page.waitForFunction((id) => window.__thumbReady === id, p.id, { timeout: 30000 });
    await page.waitForTimeout(600);
    await sharp(await page.screenshot()).resize(480, 360).webp({ quality: 82 }).toFile(`public/thumbs/${p.id}.webp`);
    done++;
  } catch {
    console.error('Küçük resim alınamadı:', p.id);
  }
}
await browser.close();
console.log(`${done}/${products.length} küçük resim üretildi`);
