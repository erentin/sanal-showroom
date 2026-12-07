// Uçtan uca test: jüri demo senaryosu + teknik denetimler. Çalışan bir sürüme karşı koşar.
// Kullanım: npm run build && npm run preview  (ayrı terminal)  ->  npm run test:e2e [-- <taban adres>]
// Çıktı: docs/test-results.json (canlı adrese karşı: docs/test-results-live.json) ve docs/screenshots/*.jpg
// Not: Başsız Chrome yazılım tabanlı WebGL (SwiftShader) kullanır; kare hızı ölçümü bu ortamda anlamlı değildir.
import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = process.argv[2] || 'http://localhost:4173';
const LIVE = !/localhost|127\.0\.0\.1/.test(BASE);
// Canlı adrese karşı koşuda görüntüler depoya girmeyen ayrı bir klasöre yazılır
const SHOTS = LIVE ? '.e2e-live' : 'docs/screenshots';
fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
const problems = [];
// Dış adrese karşı koşarken ortamda tanımlı bir HTTPS vekil sunucusu varsa tarayıcıya aktarılır
const proxyUrl = !/localhost|127\.0\.0\.1/.test(BASE) && (process.env.HTTPS_PROXY || process.env.https_proxy);
const proxy = proxyUrl ? (() => { const u = new URL(proxyUrl); return { server: `${u.protocol}//${u.host}`, ...(u.username ? { username: decodeURIComponent(u.username), password: decodeURIComponent(u.password) } : {}) }; })() : undefined;
const browser = await chromium.launch({ channel: 'chrome', proxy, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });

function watch(page, label) {
  page.on('pageerror', (e) => !/yok\.glb/.test(String(e)) && problems.push(`${label} sayfa hatası: ${String(e).slice(0, 240)}`));
  page.on('console', (m) => m.type() === 'error' && !/api\/assistant|yok\.glb|404/.test(m.text()) && problems.push(`${label} konsol: ${m.text().slice(0, 240)}`));
  page.on('response', (r) => r.status() >= 400 && !/api\/assistant|yok\.glb/.test(r.url()) && problems.push(`${label} ağ: ${r.status()} ${r.url()}`));
}
async function check(name, fn) {
  const t = Date.now();
  try {
    const detail = await fn();
    results.push({ name, ok: true, ms: Date.now() - t, ...(detail ? { detail } : {}) });
    console.log('  ✓', name, detail ? `— ${detail}` : '');
  } catch (e) {
    results.push({ name, ok: false, ms: Date.now() - t, error: String(e.message ?? e).split('\n')[0].slice(0, 300) });
    console.log('  ✗', name, '—', String(e.message ?? e).split('\n')[0]);
  }
}
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};
const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.jpg`, type: 'jpeg', quality: 84 });
const state = (page, fn) => page.evaluate(`(${fn})(window.__forma.store.getState(), window.__forma)`);
const settle = (page, ms = 4000) => page.waitForTimeout(ms);

async function enter(page, { welcome = 'dismiss', quality = 'high' } = {}) {
  await page.goto(BASE + '/?perf=1&fast=1');
  await page.getByRole('button', { name: 'Showroom’a gir' }).click({ timeout: 120000 });
  await page.waitForSelector('.header', { timeout: 20000 });
  if (welcome === 'dismiss') await page.getByRole('button', { name: 'Kendim gezeceğim' }).click({ timeout: 5000 }).catch(() => {});
  await page.evaluate((q) => window.__forma.store.getState().setQuality(q), quality);
  await page.waitForTimeout(6000);
}

// =============================================================== masaüstü
console.log('Masaüstü (1366 × 768)');
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
watch(page, 'masaüstü');

await check('İlk açılış: yükleme ekranı marka ve ilerleme gösteriyor', async () => {
  await page.goto(BASE + '/?perf=1&fast=1');
  await page.waitForSelector('.loading .wordmark');
  await page.waitForTimeout(1200);
  await shot(page, '01-yukleme');
  assert(await page.locator('.loading [role=progressbar]').count(), 'ilerleme çubuğu yok');
});
let firstLoadMb = 0;
await check('Giriş: sahne hazır olunca "Showroom’a gir" etkinleşiyor', async () => {
  const t = Date.now();
  await page.getByRole('button', { name: 'Showroom’a gir' }).waitFor({ timeout: 120000 });
  const secs = ((Date.now() - t) / 1000).toFixed(1);
  firstLoadMb = await page.evaluate(() => performance.getEntriesByType('resource').reduce((s, r) => s + (r.transferSize || r.encodedBodySize || 0), 0) / 1048576);
  await page.getByRole('button', { name: 'Showroom’a gir' }).click();
  await page.waitForSelector('.welcome', { timeout: 20000 });
  // Ekran görüntüleri gerçek GPU'daki görünümü yansıtsın diye kalite 'yüksek'e sabitlenir (otomatik mod bu ortamda 'düşük'e iner)
  await state(page, (s) => s.setQuality('high'));
  await settle(page, 9000);
  await shot(page, '02-ana-giris');
  return `ilk yük ${firstLoadMb.toFixed(1)} MB (ağ aktarımı), hazır olma ${secs} sn (yazılım tabanlı WebGL)`;
});
await check('Rehberli tur: başlıyor, durak değişiyor, durdurulabiliyor', async () => {
  await page.getByRole('button', { name: 'Rehberli turu başlat' }).click();
  await page.waitForSelector('.tour');
  await settle(page, 5000);
  await shot(page, '03-tur');
  await page.getByRole('button', { name: 'Sonraki durak' }).click();
  await settle(page, 7000);
  const idx = await state(page, (s) => s.tour.index);
  assert(idx === 1, `durak ${idx}`);
  await shot(page, '04-tur-yeni-koleksiyon');
  await page.getByRole('button', { name: 'Turu bitir, serbest gez' }).click();
  assert(!(await state(page, (s) => s.tour.active)), 'tur kapanmadı');
});
await check('Bölüm navigasyonu: 10 bölümün hepsine geçiliyor', async () => {
  await state(page, (s) => s.mount(['giris', 'yeni', 'salon', 'yemek', 'yatak', 'ofis', 'aydinlatma', 'studyo', 'galeri', 'danisma']));
  await settle(page, 25000);
  const zones = await state(page, () => ['salon', 'yemek', 'yatak', 'ofis', 'aydinlatma', 'studyo', 'galeri', 'danisma', 'yeni', 'giris']);
  let n = 10;
  for (const z of zones) {
    await state(page, `(s) => s.goToZone('${z}')`);
    // Yazılım tabanlı WebGL'de tüm bölümler yüklüyken tek kare birkaç saniye sürebilir; sabit süre yerine durumu bekle.
    await page.waitForFunction((id) => window.__forma.store.getState().zoneId === id, z, { timeout: 30000 }).catch(() => {});
    const at = await state(page, (s) => s.zoneId);
    assert(at === z, `${z} bölümüne geçilemedi (bulunulan: ${at})`);
    await settle(page, 2500);
    await shot(page, `${n++}-bolum-${z}`);
  }
  return `${zones.length} bölüm`;
});
await check('Living vinyetleri: Klasik Salon ve Doğu Mirası görüntüleri', async () => {
  for (const [name, cam, look] of [['20-living-klasik', [-8, -3.2], [-15, -3.2]], ['21-living-dogu', [-8, -9.7], [-15, -9.7]], ['22-dining-bistro', [8.6, 7.6], [14, 10.6]], ['23-yatak-misafir', [17.5, -0.9], [19.3, -3.4]]]) {
    await page.evaluate(([c, l]) => window.__forma.cameraBus.jumpTo(c, l, true), [cam, look]);
    await settle(page, 3000);
    await shot(page, name);
  }
});
await check('Kamera çarpışması: duvardan ve bina dışına çıkılamıyor', async () => {
  await page.evaluate(() => window.__forma.cameraBus.jumpTo([0, 11.6], [0, 0], true));
  await page.keyboard.down('KeyS');
  await settle(page, 6000);
  await page.keyboard.up('KeyS');
  const a = await page.evaluate(() => ({ ...window.__forma.pose }));
  assert(a.z < 12.9 && a.z > 11.6, `cam cepheden geçildi ya da hareket yok: z=${a.z.toFixed(2)}`);
  await page.evaluate(() => window.__forma.cameraBus.walkTo(30, -30));
  await settle(page, 8000);
  const b = await page.evaluate(() => ({ ...window.__forma.pose }));
  assert(Math.abs(b.x) < 20 && Math.abs(b.z) < 13, `bina dışı: ${b.x.toFixed(1)}, ${b.z.toFixed(1)}`);
  // Resepsiyon arkasındaki taş duvarın içine yürüme denemesi
  await page.evaluate(() => (window.__forma.cameraBus.jumpTo([6.6, 11.5], [9, 11.5], true)));
  await page.keyboard.down('KeyW');
  await settle(page, 4000);
  await page.keyboard.up('KeyW');
  const c = await page.evaluate(() => ({ ...window.__forma.pose }));
  assert(c.x < 7.6, `taş duvarın içinden geçildi: x=${c.x.toFixed(2)}`);
  return `cephe z=${a.z.toFixed(2)}, taş duvar x=${c.x.toFixed(2)}`;
});
await check('Ürün seçimi (ışın izleme): sahnede mobilyaya tıklanınca doğru ürün açılıyor', async () => {
  await state(page, (s) => s.select('sofa-02'));
  await settle(page, 7000);
  await state(page, (s) => s.select(null, null));
  await settle(page, 800);
  // Kanepenin dünya konumu kameradan ekrana izdüşürülür ve o piksele gerçek bir fare tıklaması gönderilir
  let id = null;
  for (const k of [0.8, 0.55, 0.95]) {
    const at = await page.evaluate((k) => {
      const { store, cameraBus } = window.__forma;
      const c = store.getState().catalog;
      const pl = c.placements.find((p) => p.product_id === 'sofa-02');
      const pr = c.products.find((p) => p.id === 'sofa-02');
      return cameraBus.project(pl.x, pl.y + (pr.height_cm / 100) * pl.scale * k, pl.z);
    }, k);
    assert(at, 'kanepe kamera görüşünde değil');
    await page.mouse.click(at[0], at[1]);
    await settle(page, 900);
    id = await state(page, (s) => s.selectedProductId);
    if (id) break;
  }
  assert(id === 'sofa-02', `seçilen ürün: ${id}`);
  await page.waitForSelector('.sheet.product');
  await settle(page, 3500);
  assert(await page.getByRole('heading', { name: 'Chester Deri Kanepe' }).count(), 'panel başlığı yok');
  await shot(page, '30-urun-paneli');
  return id;
});
await check('Materyal konfigürasyonu: bölge seçimi showroom’da ve stüdyoda uygulanıyor', async () => {
  await state(page, (s) => s.select('modern-arm-chair-01'));
  await settle(page, 6500);
  await page.getByRole('radio', { name: 'Minder: Konyak deri' }).click();
  await settle(page, 2500);
  await shot(page, '31-konfigurasyon');
  const cfg = await state(page, (s) => s.configs['modern-arm-chair-01']);
  assert(cfg.minder === 'konyak', JSON.stringify(cfg));
  await page.getByRole('button', { name: 'Stüdyoda incele' }).click();
  await page.waitForSelector('.studio');
  await settle(page, 9000);
  await shot(page, '32-studyo');
  await page.getByRole('radio', { name: 'İskelet: Koyu ceviz' }).click();
  await page.getByRole('button', { name: 'Ölçüleri göster' }).click();
  await page.getByRole('button', { name: 'Otomatik dönüş' }).click();
  await settle(page, 3500);
  await shot(page, '33-studyo-olculer');
  assert(await page.locator('.dim').count() === 3, 'ölçü etiketleri yok');
  const cfg2 = await state(page, (s) => s.configs['modern-arm-chair-01']);
  assert(cfg2.iskelet === 'koyu' && cfg2.minder === 'konyak', JSON.stringify(cfg2));
  return 'Minder: Konyak deri · İskelet: Koyu ceviz';
});
await check('Koleksiyona ekleme (stüdyodan)', async () => {
  await page.getByRole('button', { name: 'Koleksiyona ekle' }).click();
  await page.getByRole('button', { name: 'Showroom’a dön' }).click();
  await settle(page, 1500);
  const items = await state(page, (s) => s.collections.flatMap((c) => c.items));
  assert(items.length === 1 && items[0].config.minder === 'konyak', JSON.stringify(items));
});
await check('Asistan: gerçek katalogdan öneri, ürüne yönlendirme, ikinci ürünü ekleme', async () => {
  await state(page, (s) => s.openAssistant('selin'));
  await page.waitForSelector('.sheet.assistant');
  assert(await page.getByText('yapay zekâ dil modeli değildir').count(), 'yerel danışman açıklaması yok');
  await page.getByLabel('Danışmana soru').fill('Bu ürüne uygun sehpa öner');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.msg.staff .card', { timeout: 30000 });
  await settle(page, 1200);
  await shot(page, '34-asistan');
  const names = await page.locator('.msg.staff').last().locator('.card strong').allTextContents();
  const catalogNames = await state(page, (s) => s.catalog.products.map((p) => p.name));
  assert(names.length > 0 && names.every((n) => catalogNames.includes(n)), `katalog dışı öneri: ${names}`);
  assert(names.some((n) => /Sehpa/.test(n)), `sehpa önerilmedi: ${names}`);
  await page.locator('.msg.staff').last().locator('.card .link').first().click();
  await page.getByLabel('Danışmana soru').fill('Krem rengi üçlü koltuk göster');
  await page.keyboard.press('Enter');
  await settle(page, 1200);
  const honest = await page.locator('.msg.staff').last().innerText();
  await page.getByLabel('Danışmana soru').fill('Stokta var mı?');
  await page.keyboard.press('Enter');
  await settle(page, 800);
  const stock = await page.locator('.msg.staff').last().innerText();
  assert(/katalogda tutulmuyor/.test(stock), 'stok sorusuna uydurma yanıt');
  await page.locator('.msg.staff .card button').first().click();
  await settle(page, 6000);
  const focused = await state(page, (s) => s.selectedProductId);
  assert(focused, 'asistan ürüne yönlendirmedi');
  const count = await state(page, (s) => s.collections.flatMap((c) => c.items).length);
  assert(count === 2, `koleksiyonda ${count} kalem`);
  return `öneriler: ${names.join(', ')} | krem üçlü koltuk yanıtı: “${honest.split('\n')[0].slice(0, 110)}…”`;
});
await check('Consultation Lounge: Mert koleksiyon toplamını katalogdan hesaplıyor', async () => {
  await state(page, (s) => s.goToZone('danisma'));
  await settle(page, 3500);
  await shot(page, '35-danisma-mert');
  await state(page, (s) => s.openAssistant('mert'));
  await page.getByLabel('Danışmana soru').fill('Seçtiğim ürünlerin toplam fiyatı nedir?');
  await page.keyboard.press('Enter');
  await settle(page, 1000);
  const text = await page.locator('.msg.staff').last().innerText();
  const expected = await state(page, (s) => {
    const c = s.collections[0];
    return c.items.reduce((sum, i) => { const p = s.catalog.products.find((x) => x.id === i.product_id); return sum + (p.price + p.material_zones.reduce((d, z) => d + (z.options.find((o) => o.id === i.config[z.id])?.price_delta ?? 0), 0)) * i.qty; }, 0);
  });
  const shown = Number((text.match(/toplam ₺([\d.]+)/) ?? [])[1]?.replace(/\./g, ''));
  assert(shown === expected, `gösterilen ${shown}, beklenen ${expected}`);
  await shot(page, '36-asistan-mert');
  return `toplam ₺${expected.toLocaleString('tr-TR')}`;
});
let quoteNumber = '';
await check('Koleksiyon paneli ve teklif talebi: özet, onay, talep numarası', async () => {
  await state(page, (s) => s.setPanel('collections'));
  await page.waitForSelector('.items li');
  await settle(page, 800);
  await shot(page, '37-koleksiyon');
  assert((await page.locator('.items li').count()) === 2, 'iki kalem bekleniyordu');
  await page.getByRole('button', { name: 'Bu koleksiyon için teklif iste' }).click();
  await page.getByLabel('Ad soyad').fill('Jüri Deneme');
  await page.getByLabel('E-posta').fill('juri@example.com');
  await page.getByLabel('Açıklama').fill('Teslimat süresi hakkında bilgi rica ederim.');
  await shot(page, '38-teklif-formu');
  await page.getByRole('button', { name: 'Özeti gör' }).click();
  assert(await page.getByText('Demo modu: bu talep yalnızca bu tarayıcıya kaydedilir').count(), 'demo uyarısı yok');
  await page.getByRole('button', { name: 'Onayla ve gönder' }).click();
  await page.waitForSelector('.quote-number');
  quoteNumber = await page.locator('.quote-number').innerText();
  assert(/^FRM-\d{6}-[A-Z0-9]{4}$/.test(quoteNumber), quoteNumber);
  await shot(page, '39-teklif-onay');
  return quoteNumber;
});
await check('Koleksiyon kalıcılığı: sayfa yenilenince koleksiyon ve seçimler duruyor', async () => {
  await enter(page);
  const s = await state(page, (st) => ({ items: st.collections.flatMap((c) => c.items).length, cfg: st.configs['modern-arm-chair-01'] }));
  assert(s.items === 2 && s.cfg?.minder === 'konyak', JSON.stringify(s));
});
await check('Bozuk model: eksik dosyada sahne çökmüyor, yalnızca o nesne atlanıyor', async () => {
  await page.evaluate(() => {
    const st = window.__forma.store;
    const c = st.getState().catalog;
    st.setState({ catalog: { ...c, products: c.products.map((p) => (p.id === 'coffee-table-round-01' ? { ...p, model_url: 'models/yok.glb' } : p)) } });
  });
  await settle(page, 5000);
  assert(await page.locator('canvas').count(), 'tuval kayboldu');
  assert(await page.locator('.header').count(), 'arayüz kayboldu');
  await state(page, (s) => s.select('glam-velvet-sofa'));
  await settle(page, 2500);
  assert(await page.locator('.sheet.product').count(), 'sahne tepki vermiyor');
});
await check('Kat planı ve mini harita', async () => {
  await state(page, (s) => (s.select(null), s.setPanel('plan')));
  await page.waitForSelector('.plan-card');
  await settle(page, 500);
  await shot(page, '40-kat-plani');
  await page.locator('.plan-list button').nth(4).click();
  await settle(page, 3000);
  assert((await state(page, (s) => s.zoneId)) === 'yatak', 'plandan bölüme geçilemedi');
  assert(await page.locator('.minimap .plan-player').count(), 'mini harita yok');
});
await check('Kaynak temizliği: düşük kademede uzak bölümler sahneden çıkarılıyor', async () => {
  await state(page, (s) => (s.select(null), s.goToZone('danisma'), s.mount(['giris', 'yeni', 'salon', 'yemek', 'yatak', 'ofis', 'aydinlatma', 'studyo', 'galeri', 'danisma'])));
  await settle(page, 2500);
  const before = await state(page, (s) => s.mounted.length);
  await state(page, (s) => s.setQuality('low'));
  await settle(page, 9000);
  const after = await state(page, (s) => s.mounted.length);
  await state(page, (s) => s.setQuality('auto'));
  assert(after < before, `önce ${before}, sonra ${after} bölüm`);
  return `${before} → ${after} bölüm`;
});
let perf = '';
await check('Performans göstergesi (?perf=1) ölçüm üretiyor', async () => {
  await state(page, (s) => (s.setQuality('high'), s.goToZone('giris')));
  await settle(page, 9000);
  perf = await page.locator('#perf').innerText();
  assert(/FPS/.test(perf) && /çizim/.test(perf), perf);
  return perf;
});

// --------------------------------------------------------------- yönetim paneli
await check('Yönetim paneli: talep görünüyor, durum ve not güncelleniyor', async () => {
  await page.goto(BASE + '/#/admin');
  await page.reload();
  await page.waitForSelector('.stats');
  await settle(page, 600);
  await shot(page, '41-yonetim-genel');
  await page.getByRole('button', { name: /Teklifler/ }).click();
  await page.waitForSelector('.quote');
  assert(await page.getByText(quoteNumber).count(), 'talep yönetim panelinde yok');
  await page.getByLabel('Talep durumu').first().selectOption('yanitlandi');
  await page.getByLabel('Yönetici notu').first().fill('Arandı, numune kumaş gönderilecek.');
  await page.getByLabel('Yönetici notu').first().blur();
  await settle(page, 600);
  await shot(page, '42-yonetim-teklifler');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('forma-db-v1')).quotes[0]);
  assert(saved.status === 'yanitlandi' && /numune/.test(saved.admin_note), JSON.stringify(saved).slice(0, 200));
});
await check('Yönetim paneli: ürünler, yerleşim editörü, varlık lisansları', async () => {
  await page.getByRole('button', { name: 'Ürünler' }).click();
  await page.waitForSelector('.grid-table');
  await shot(page, '43-yonetim-urunler');
  await page.getByRole('button', { name: 'Düzenle' }).first().click();
  await page.waitForSelector('.editor');
  await page.screenshot({ path: `${SHOTS}/44-yonetim-urun-duzenle.jpg`, type: 'jpeg', quality: 84, fullPage: true });
  await page.getByRole('button', { name: 'Vazgeç' }).click();
  await page.getByRole('button', { name: 'Showroom', exact: true }).click();
  await page.waitForSelector('.editor-plan');
  const pieces = await page.locator('.piece').count();
  await page.locator('.piece').first().dispatchEvent('pointerdown', { clientX: 400, clientY: 300 });
  await shot(page, '45-yonetim-yerlesim');
  await page.getByRole('button', { name: 'Varlıklar' }).click();
  await page.waitForSelector('.grid-table');
  await shot(page, '46-yonetim-varliklar');
  return `${pieces} yerleşim planda`;
});
await check('Varlık lisans manifesti: her model için kaynak ve doğrulanmış lisans var', async () => {
  const manifest = JSON.parse(fs.readFileSync('src/data/assets.json', 'utf8'));
  const seed = JSON.parse(fs.readFileSync('src/data/seed.json', 'utf8'));
  const bad = manifest.models.filter((m) => !m.license_verified || !m.source_url || !/CC0|CC BY/.test(m.license));
  assert(!bad.length, `lisansı doğrulanmamış: ${bad.map((m) => m.id)}`);
  const files = new Set(manifest.models.flatMap((m) => [m.light.file, m.detail?.file]));
  const missing = [...seed.products.flatMap((p) => [p.model_url, p.model_detail_url]), ...seed.decor.map((d) => d.model_url)].filter((f) => f && (!files.has(f) || !fs.existsSync('public/' + f)));
  assert(!missing.length, `manifestte olmayan dosya: ${missing}`);
  const shipped = fs.readdirSync('public/models').filter((f) => !files.has('models/' + f));
  assert(!shipped.length, `manifest dışı model dosyası yayında: ${shipped}`);
  return `${manifest.models.length} model, ${fs.readdirSync('public/models').length} dosya`;
});
await page.close();

// =============================================================== mobil
console.log('Mobil (390 × 780, dokunmatik)');
const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const m = await ctx.newPage();
watch(m, 'mobil');
await check('Mobil: giriş, kumanda kolu ve alt panel', async () => {
  await m.goto(BASE + '/?fast=1');
  await m.getByRole('button', { name: 'Showroom’a gir' }).tap({ timeout: 120000 });
  await m.waitForSelector('.welcome', { timeout: 20000 });
  await settle(m, 3000);
  await shot(m, '50-mobil-giris');
  await m.getByRole('button', { name: 'Kendim gezeceğim' }).tap();
  assert(await m.locator('.joystick').count(), 'kumanda kolu yok');
  const before = await m.evaluate(() => window.__forma.pose.z);
  const box = await m.locator('.joystick').boundingBox();
  await m.touchscreen.tap(box.x + box.width / 2, box.y + 10); // dokunup bırakma: yalnızca varlık denetimi
  await m.evaluate(() => (window.__forma.pose.input.z = 1));
  await settle(m, 5000);
  await m.evaluate(() => (window.__forma.pose.input.z = 0));
  const after = await m.evaluate(() => window.__forma.pose.z);
  assert(after < before - 0.5, `kumanda girdisiyle ilerlenmedi: ${before.toFixed(2)} → ${after.toFixed(2)}`);
  await shot(m, '51-mobil-showroom');
});
await check('Mobil: ürün detayı, materyal değişimi, koleksiyon ve teklif akışı', async () => {
  await m.evaluate(() => window.__forma.store.getState().select('glam-velvet-sofa'));
  await m.waitForSelector('.sheet.product');
  await settle(m, 6500);
  await shot(m, '52-mobil-urun');
  await m.getByRole('radio', { name: 'Kumaş: Şampanya' }).tap();
  await settle(m, 2000);
  await shot(m, '53-mobil-materyal');
  await m.getByRole('button', { name: 'Koleksiyona ekle' }).tap();
  await m.getByRole('button', { name: 'Koleksiyonum' }).tap();
  await m.waitForSelector('.items li');
  await shot(m, '54-mobil-koleksiyon');
  await m.getByRole('button', { name: 'Bu koleksiyon için teklif iste' }).tap();
  await m.getByLabel('Ad soyad').fill('Mobil Deneme');
  await m.getByLabel('E-posta').fill('mobil@example.com');
  await m.getByRole('button', { name: 'Özeti gör' }).tap();
  await m.getByRole('button', { name: 'Onayla ve gönder' }).tap();
  await m.waitForSelector('.quote-number');
  await shot(m, '55-mobil-teklif');
  const box = await m.locator('.btn.primary').first().boundingBox();
  assert(box.height >= 40, `dokunma hedefi ${box.height}px`);
});
await check('Mobil: bölüm navigasyonu ve yerleşim taşması yok', async () => {
  await m.getByRole('button', { name: 'Showroom’a dön' }).tap();
  await m.getByRole('button', { name: 'Harita' }).tap();
  await m.waitForSelector('.plan-card');
  await shot(m, '56-mobil-harita');
  await m.locator('.plan-list button').nth(2).tap();
  await settle(m, 3500);
  assert((await m.evaluate(() => window.__forma.store.getState().zoneId)) === 'salon', 'bölüme geçilemedi');
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  assert(!overflow, 'yatay taşma var');
  await shot(m, '57-mobil-living');
});
await ctx.close();

// =============================================================== tablet
const t = await browser.newPage({ viewport: { width: 820, height: 1180 } });
watch(t, 'tablet');
await check('Tablet (820 × 1180): yerleşim', async () => {
  await enter(t);
  await t.evaluate(() => window.__forma.store.getState().select('sheen-chair'));
  await settle(t, 7000);
  await shot(t, '60-tablet-urun');
  assert(!(await t.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), 'yatay taşma var');
});
await t.close();
await browser.close();

const unique = [...new Set(problems)];
results.push({ name: 'Konsol ve ağ hatası denetimi', ok: unique.length === 0, ...(unique.length ? { error: unique.slice(0, 12).join(' | ') } : { detail: 'uygulama kaynaklı hata yok' }) });
const failed = results.filter((r) => !r.ok);
fs.writeFileSync(LIVE ? 'docs/test-results-live.json' : 'docs/test-results.json', JSON.stringify({ base: BASE, date: new Date().toISOString(), environment: 'Başsız Chrome, SwiftShader (yazılım tabanlı WebGL)', first_load_mb: +firstLoadMb.toFixed(2), perf_sample: perf, passed: results.length - failed.length, failed: failed.length, results }, null, 1));
console.log(`\n${results.length - failed.length}/${results.length} denetim geçti` + (failed.length ? `\nBaşarısız:\n${failed.map((f) => ` - ${f.name}: ${f.error}`).join('\n')}` : ''));
process.exit(failed.length ? 1 : 0);
