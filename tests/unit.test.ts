// Birim testleri: gezinme ızgarası, katalog araçları ve yerel danışman (tarayıcı gerektirmez).
// Kullanım: npm run test:unit
import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import { intro, respond } from '../src/assistant/engine';
import { compareProducts, findByName, recommendProducts, searchProducts } from '../src/assistant/tools';
import { buildNav, clearLine, findPath, isFree, navInfo } from '../src/showroom/nav';
import { TOUR, ZONES, zoneAt } from '../src/showroom/plan';
import type { Catalog } from '../src/types';

const catalog = JSON.parse(fs.readFileSync('src/data/seed.json', 'utf8')) as Catalog;
const ctx = (selected: string | null = null) => ({ catalog, persona: 'selin' as const, selectedProductId: selected, collection: null, collectionTotal: 0 });
const names = new Set(catalog.products.map((p) => p.name));
buildNav([]);

test('gezinme: duvarlar ve bina dışı kapalı, bölüm kamera noktaları açık', () => {
  assert.equal(isFree(0, 11.6), true, 'giriş noktası açık olmalı');
  assert.equal(isFree(0, 13.2), false, 'cam cephenin dışı kapalı olmalı');
  assert.equal(isFree(-15, 0), false, 'bölme duvarının içi kapalı olmalı');
  assert.equal(isFree(0, 3.25), false, 'podyum kapalı olmalı');
  assert.equal(isFree(7.8, 10), false, 'resepsiyon taş duvarı kapalı olmalı');
  for (const z of ZONES) {
    assert.equal(isFree(z.cam[0], z.cam[1]), true, `${z.id} kamera noktası açık olmalı`);
    assert.equal(zoneAt(z.cam[0], z.cam[1])?.id, z.id, `${z.id} kamera noktası kendi bölümünde olmalı`);
  }
  for (const s of TOUR) assert.equal(isFree(s.cam[0], s.cam[1]), true, `tur durağı açık olmalı: ${s.title}`);
  assert.ok(navInfo().free > 5000);
});

test('gezinme: her bölüme girişten yol bulunuyor ve yol duvar kesmiyor', () => {
  for (const z of ZONES) {
    const path = findPath(0, 11.6, z.cam[0], z.cam[1]);
    assert.ok(path && path.length > 0, `${z.id} bölümüne yol yok`);
    let [x, y] = [0, 11.6];
    for (const [nx, nz] of path!) {
      assert.equal(clearLine(x, y, nx, nz), true, `${z.id} yolu engelden geçiyor`);
      [x, y] = [nx, nz];
    }
  }
  assert.equal(clearLine(-15, 3, -15, -3), false, 'bölme duvarı görüş hattını kesmeli');
});

test('katalog: her yerleşim geçerli bir ürüne ve bölüme bağlı, malzeme bölgeleri tutarlı', () => {
  const ids = new Set(catalog.products.map((p) => p.id));
  const zones = new Set(ZONES.map((z) => z.id));
  for (const pl of catalog.placements) {
    assert.ok(ids.has(pl.product_id), `ürün yok: ${pl.product_id}`);
    assert.ok(zones.has(pl.zone_id), `bölüm yok: ${pl.zone_id}`);
    assert.ok(Math.abs(pl.x) < 20 && Math.abs(pl.z) < 13, `bina dışı yerleşim: ${pl.id}`);
  }
  for (const p of catalog.products) {
    assert.ok(catalog.placements.some((x) => x.product_id === p.id), `sahnede yeri yok: ${p.id}`);
    for (const z of p.material_zones) assert.ok(z.options.length >= 2 && z.options[0].mode === 'original', `${p.id}/${z.id}`);
  }
  assert.equal(new Set(catalog.products.map((p) => p.sku)).size, catalog.products.length, 'ürün kodları benzersiz olmalı');
});

test('araçlar: arama, bütçe filtresi, karşılaştırma, öneri', () => {
  const tables = searchProducts(catalog, { text: 'sehpa', maxPrice: 10000 });
  assert.ok(tables.length > 0 && tables.every((p) => p.price <= 10000 && /sehpa/i.test(p.name)));
  assert.equal(searchProducts(catalog, { text: 'uzay mekiği' }).length, 0);
  const cmp = compareProducts(catalog, 'glam-velvet-sofa', 'sofa-02');
  assert.equal(cmp?.rows[0].label, 'Fiyat');
  const recs = recommendProducts(catalog, { forProductId: 'round-wooden-table-01', nameHint: 'sandalye' });
  assert.ok(recs.length > 0 && recs.every((p) => /sandalye/i.test(p.name)));
  assert.equal(recs[0].collection, 'Dining', 'önce aynı koleksiyon önerilmeli');
  assert.equal(findByName(catalog, 'Vela ile Chester’ı karşılaştır').length, 2);
});

test('danışman: yalnızca katalogdaki ürünleri gösterir, olmayan bilgiyi uydurmaz', () => {
  const samples = ['Modern bir salon oluşturmak istiyorum', 'Krem rengi üçlü koltuk göster', 'Bu masaya uygun sandalye öner', '20 bin TL altı sehpa göster', 'kadife koltuk göster', 'lamba öner'];
  for (const q of samples) {
    const r = respond(q, ctx('round-wooden-table-01'));
    for (const id of r.products ?? []) assert.ok(catalog.products.some((p) => p.id === id), `${q}: katalog dışı ürün ${id}`);
    assert.ok(r.text.length > 10);
  }
  const chairs = respond('Bu masaya uygun sandalye öner', ctx('round-wooden-table-01'));
  assert.ok(chairs.products!.every((id) => /Sandalye/.test(catalog.products.find((p) => p.id === id)!.name)));
  const budget = respond('20 bin TL altı sehpa göster', ctx());
  assert.ok(budget.products!.every((id) => catalog.products.find((p) => p.id === id)!.price <= 20000));
  assert.match(respond('Stokta var mı, ne zaman teslim edilir?', ctx()).text, /katalogda tutulmuyor/);
  assert.match(respond('Bu berjerin ahşap ayaklı versiyonu var mı?', ctx('sheen-chair')).text, /Ahşap ayak/);
  assert.match(respond('Bu ürünün metal ayaklı versiyonu var mı?', ctx('sofa-02')).text, /tek malzeme seçeneğiyle/);
  assert.match(respond('asdf qwerty', ctx()).text, /kural tabanlı/);
  assert.deepEqual(respond('Beni yatak odası bölümüne götür', ctx()).run, [{ tool: 'navigateToZone', zone: 'yatak' }]);
  assert.match(respond('Bu ürünler için teklif almak istiyorum', ctx()).text, /boş/);
  // Yanıt metninde geçen ürün adları katalogda olmalı
  const text = respond('Modern bir salon oluşturmak istiyorum', ctx()).text;
  for (const m of text.matchAll(/([A-ZÇĞİÖŞÜ][\wçğıöşüÇĞİÖŞÜé.]+(?: [A-ZÇĞİÖŞÜ][\wçğıöşüÇĞİÖŞÜé.]+)+) \(₺/g)) assert.ok(names.has(m[1]), `katalog dışı ad: ${m[1]}`);
  assert.ok(intro('mert').suggestions!.length > 0);
});
