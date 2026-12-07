// Ölçüme dayalı belgeleri veriden üretir: docs/MODEL_LICENSES.md, docs/PERFORMANCE_REPORT.md, docs/TEST_REPORT.md
// Kaynaklar: src/data/assets.json, src/data/staff-assets.json, src/data/seed.json, dist/, docs/test-results*.json
// Kullanım: npm run build && npm run test:e2e && node scripts/build-reports.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const exists = (f) => fs.existsSync(f);
const assets = read('src/data/assets.json');
const staff = read('src/data/staff-assets.json');
const seed = read('src/data/seed.json');
const kb = (f) => fs.statSync(f).size / 1024;
const mb = (n) => (n / 1024).toFixed(1).replace('.', ',');
const num = (n) => Math.round(n).toLocaleString('tr-TR');
const dirKb = (d) => (exists(d) ? fs.readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? dirKb(path.join(d, e.name)) : kb(path.join(d, e.name))), 0) : 0);

// ------------------------------------------------------------------ MODEL_LICENSES
const productsByModel = new Map();
for (const p of seed.products) productsByModel.set(p.model_url, [...(productsByModel.get(p.model_url) ?? []), p]);
const placedModel = new Map();
for (const pl of seed.placements) {
  const p = seed.products.find((x) => x.id === pl.product_id);
  placedModel.set(p.model_url, (placedModel.get(p.model_url) ?? 0) + 1);
}
for (const d of seed.decor) placedModel.set(d.model_url, (placedModel.get(d.model_url) ?? 0) + 1);

const licCount = {};
for (const m of assets.models) licCount[`${m.source} · ${m.license}`] = (licCount[`${m.source} · ${m.license}`] ?? 0) + 1;
const ccby = assets.models.filter((m) => /BY/.test(m.license));

let lic = `# Model ve Varlık Lisansları

Bu dosya \`scripts/build-reports.mjs\` tarafından \`src/data/assets.json\` manifestinden üretilir; elle düzenlemeyin.

## Özet

| Kaynak ve lisans | Adet |
| --- | --- |
${Object.entries(licCount).map(([k, v]) => `| ${k} | ${v} model |`).join('\n')}
| Microsoft Rocketbox · MIT | ${staff.length} karakter + 6 animasyon |
| Poly Haven · CC0 1.0 | ${assets.textures.length} doku seti ve HDRI |

- **CC0 1.0**: kamu malı; atıf zorunlu değildir, ticari kullanım ve değiştirme serbesttir. Kaynak: https://polyhaven.com/license
- **CC BY 4.0**: atıf zorunludur; değişiklik yapıldıysa belirtilmelidir. Bu lisanstaki modeller aşağıda ve uygulamada ürün panelinde atıflıdır.
- **MIT**: telif ve lisans bildirimi korunarak kullanım ve değiştirme serbesttir. Kaynak: https://github.com/microsoft/Microsoft-Rocketbox/blob/master/LICENSE.md

Lisansı doğrulanamayan hiçbir varlık bu dalda ve yayında yer almaz. İlk sürümde kullanılan iki paket bu nedenle kaldırıldı; ayrıntı ve git geçmişi notu için bkz. [LIMITATIONS](LIMITATIONS.md).

## Atıf gerektiren modeller (CC BY 4.0)

| Model | Yazar | Kaynak | Yapılan değişiklikler |
| --- | --- | --- | --- |
${ccby.map((m) => `| ${m.title} | © ${m.author} | [Khronos glTF Sample Assets](${m.source_url}) | ${m.changes.join('; ')} |`).join('\n')}

## Karakterler

| Karakter | Kaynak | Yazar | Lisans | Boyut |
| --- | --- | --- | --- | --- |
${staff.map((s) => `| ${s.id} | [${s.source}](${s.source_url}) | ${s.author} | [${s.license}](${s.license_url}) | ${num(s.kb)} KB |`).join('\n')}

Animasyonlar (bekleme, el sallama, konuşma jestleri; kadın ve erkek iskeleti için ayrı) aynı depodan alınmış, yalnızca dönüş kanalları korunmuştur.

## Dokular ve HDRI

| Varlık | Kaynak | Lisans |
| --- | --- | --- |
${assets.textures.map((t) => `| ${t.id} | [${t.source}](${t.source_url}) | ${t.license} |`).join('\n')}

## Yazı tipleri

| Yazı tipi | Lisans |
| --- | --- |
| Inter | SIL Open Font License 1.1 |
| Cormorant Garamond | SIL Open Font License 1.1 |

## 3B modeller

"Kullanım": ürün ise katalog adı, değilse dekor. "Yerleşim": showroom'daki kopya sayısı.

| Model | Yazar | Kaynak | Lisans | Kullanım | Yerleşim |
| --- | --- | --- | --- | --- | --- |
${assets.models
  .map((m) => {
    const ps = productsByModel.get(m.light.file) ?? [];
    return `| ${m.title} | ${m.author} | [${m.source}](${m.source_url}) | ${m.license} | ${ps.length ? ps.map((p) => p.name).join(', ') : 'dekor'} | ${placedModel.get(m.light.file) ?? 0} |`;
  })
  .join('\n')}
`;
fs.writeFileSync('docs/MODEL_LICENSES.md', lic);

// ------------------------------------------------------------------ PERFORMANCE_REPORT
const rawKb = assets.models.reduce((s, m) => s + m.raw_kb, 0);
const lightKb = assets.models.reduce((s, m) => s + m.light.kb, 0);
const detailKb = assets.models.reduce((s, m) => s + (m.detail?.kb ?? 0), 0);
const tris = assets.models.map((m) => m.light.triangles);
const byTier = {};
for (const m of assets.models) {
  const t = (byTier[m.tier] ??= { n: 0, raw: 0, light: 0, detail: 0 });
  t.n++;
  t.raw += m.raw_kb;
  t.light += m.light.kb;
  t.detail += m.detail?.kb ?? 0;
}
const modelKb = new Map(assets.models.map((m) => [m.light.file, m.light.kb]));
const modelTris = new Map(assets.models.map((m) => [m.light.file, m.light.triangles]));
const zoneNames = { giris: 'Karşılama', yeni: 'Yeni Koleksiyon', salon: 'Living Collection', yemek: 'Dining Collection', yatak: 'Bedroom Collection', ofis: 'Home Office', aydinlatma: 'Lighting & Accessories', studyo: 'Material & Design Studio', galeri: 'Nef Galerisi', danisma: 'Consultation Lounge' };
const zones = {};
for (const pl of seed.placements) {
  const url = seed.products.find((x) => x.id === pl.product_id).model_url;
  const z = (zones[pl.zone_id] ??= { files: new Set(), n: 0, tris: 0 });
  z.files.add(url);
  z.n++;
  z.tris += modelTris.get(url) ?? 0;
}
for (const d of seed.decor) {
  const z = (zones[d.zone_id] ??= { files: new Set(), n: 0, tris: 0 });
  z.files.add(d.model_url);
  z.n++;
  z.tris += modelTris.get(d.model_url) ?? 0;
}
const jsFiles = exists('dist/assets') ? fs.readdirSync('dist/assets').filter((f) => f.endsWith('.js') || f.endsWith('.css')) : [];
const bundles = jsFiles.map((f) => {
  const buf = fs.readFileSync(path.join('dist/assets', f));
  return { f: f.replace(/-[\w-]{8}\./, '.'), raw: buf.length / 1024, gz: zlib.gzipSync(buf).length / 1024, br: zlib.brotliCompressSync(buf).length / 1024 };
}).sort((a, b) => b.raw - a.raw);
const local = exists('docs/test-results.json') ? read('docs/test-results.json') : null;
const live = exists('docs/test-results-live.json') ? read('docs/test-results-live.json') : null;
const detailOf = (r, name) => r?.results.find((x) => x.name.startsWith(name));
const top = [...assets.models].sort((a, b) => b.raw_kb - a.raw_kb).slice(0, 8);

let perf = `# Performans Raporu

Bu dosya \`scripts/build-reports.mjs\` tarafından üretilir. İçindeki her sayı ya dosya sisteminden ya da otomatik test çıktısından (\`docs/test-results.json\`) okunur; tahmin içermez.

## Ölçülemeyenler

Otomatik testler ekran kartı olmayan bir sunucuda, yazılım tabanlı WebGL (SwiftShader) ile koşar. Bu ortamda kare hızı gerçek cihazları temsil etmez. **Gerçek GPU'lu masaüstü, dizüstü ve telefonlarda kare hızı ölçülmedi.** Kare hızını kendi cihazınızda görmek için adrese \`?perf=1\` ekleyin: üstte FPS, kare süresi, çizim çağrısı, üçgen, görünür mesh ve doku sayıları, indirilen veri ve etkin kalite kademesi görünür.

## Varlık optimizasyonu

| | Ham kaynak | Showroom (hafif) | Stüdyo (ayrıntılı) |
| --- | --- | --- | --- |
| ${assets.models.length} model, toplam | ${mb(rawKb)} MB | ${mb(lightKb)} MB | ${mb(detailKb)} MB |
| Ham boyuta oran | %100 | %${((lightKb / rawKb) * 100).toFixed(1).replace('.', ',')} | %${((detailKb / rawKb) * 100).toFixed(1).replace('.', ',')} |

Ham boyut: kaynak glTF + 1k dokular (L katmanında ayrıntılı sürüm 2k dokulardan üretilir, bu yüzden toplamı ham 1k boyutunu aşabilir).

| Katman | Model | Ham | Hafif | Ayrıntılı |
| --- | --- | --- | --- | --- |
${Object.entries(byTier).map(([t, v]) => `| ${t} | ${v.n} | ${mb(v.raw)} MB | ${mb(v.light)} MB | ${v.detail ? mb(v.detail) + ' MB' : 'yok'} |`).join('\n')}

Hafif modellerde üçgen sayısı: en az ${num(Math.min(...tris))}, ortanca ${num([...tris].sort((a, b) => a - b)[Math.floor(tris.length / 2)])}, en çok ${num(Math.max(...tris))}; toplam ${num(tris.reduce((a, b) => a + b, 0))} (her model bir kez sayıldığında).

En büyük ham kaynaklar:

| Model | Ham | Hafif | Üçgen (hafif) |
| --- | --- | --- | --- |
${top.map((m) => `| ${m.title} | ${num(m.raw_kb)} KB | ${num(m.light.kb)} KB | ${num(m.light.triangles)} |`).join('\n')}

Karakterler: ${staff.map((s) => `${s.id} ${num(s.kb)} KB`).join(', ')}; animasyon dosyaları toplam ${num(fs.readdirSync('public/staff').filter((f) => f.startsWith('anim-')).reduce((s, f) => s + kb('public/staff/' + f), 0))} KB.

## Bölümlere göre yük

Her bölüm kameraya yaklaşıldıkça yüklenir. "Model dosyası" o bölümün gerektirdiği benzersiz hafif GLB'lerin toplamıdır (başka bölümle ortak dosyalar her bölümde sayılmıştır).

| Bölüm | Nesne | Benzersiz model | Model dosyası | Üçgen (yerleşimler toplamı) |
| --- | --- | --- | --- | --- |
${Object.entries(zoneNames)
  .filter(([id]) => zones[id])
  .map(([id, name]) => {
    const z = zones[id];
    return `| ${name} | ${z.n} | ${z.files.size} | ${mb([...z.files].reduce((s, f) => s + (modelKb.get(f) ?? 0), 0))} MB | ${num(z.tris)} |`;
  })
  .join('\n')}

## Uygulama paketi

| Dosya | Boyut | gzip | Brotli |
| --- | --- | --- | --- |
${bundles.map((b) => `| ${b.f} | ${num(b.raw)} KB | ${num(b.gz)} KB | ${num(b.br)} KB |`).join('\n')}

Ana paket Three.js, React Three Fiber, post-processing ve Supabase istemcisini içerir. Yönetim paneli ve stüdyo ayrı parçalardır ve yalnızca açıldıklarında indirilir.

Yayın klasörü (\`dist\`): ${mb(dirKb('dist'))} MB — modeller ${mb(dirKb('dist/models'))} MB, karakterler ${mb(dirKb('dist/staff'))} MB, dokular ${mb(dirKb('dist/textures'))} MB, HDRI ${mb(dirKb('dist/hdri'))} MB, küçük resimler ${mb(dirKb('dist/thumbs'))} MB.

## İlk yükleme (ölçüm)

| Ortam | İlk açılışta ağdan aktarılan | "Showroom'a gir" hazır olana kadar |
| --- | --- | --- |
${local ? `| Yerel önizleme sunucusu (JS sıkıştırmasız), ${local.environment} | ${String(local.first_load_mb).replace('.', ',')} MB | ${detailOf(local, 'Giriş')?.detail?.match(/hazır olma ([\d.]+)/)?.[1]?.replace('.', ',') ?? '?'} sn |` : '| Yerel | ölçülmedi | |'}
${live ? `| Canlı sürüm (${live.base}), aynı test makinesinden | ${String(live.first_load_mb).replace('.', ',')} MB | ${detailOf(live, 'Giriş')?.detail?.match(/hazır olma ([\d.]+)/)?.[1]?.replace('.', ',') ?? '?'} sn |` : '| Canlı sürüm | bu rapor üretildiğinde ölçülmemişti | |'}

Hedef 8–12 MB idi. İlk açılışta yalnızca Karşılama ve Yeni Koleksiyon bölümlerinin modelleri, mimari dokular, HDRI, bir karakter ve uygulama paketi iner; diğer bölümler içeri girildikten sonra arka planda gelir. Süre ölçümü yazılım tabanlı WebGL'de alınmıştır; gölgelendirici derlemesi gerçek GPU'da farklı sürer.

## Çalışma anı örneği (yazılım tabanlı WebGL)

${local?.perf_sample ? '```\n' + local.perf_sample + '\n```\n\nYüksek kademe, Karşılama bölümü. Örnek sayfa yenilendikten sonra alındığı için "indirildi" değeri önbellekten gelen dosyaları saymaz. Buradaki FPS değeri yazılım tabanlı çizime aittir ve cihaz performansı olarak yorumlanmamalıdır; çizim çağrısı, üçgen ve doku sayıları ise cihazdan bağımsızdır.' : 'Ölçüm yok.'}

${detailOf(local, 'Kaynak temizliği')?.ok ? `Düşük kademede uzak bölümlerin bellekten bırakılması testte doğrulandı: yüklü bölüm sayısı ${detailOf(local, 'Kaynak temizliği').detail}.` : ''}

## Uygulanan teknikler

| Teknik | Durum |
| --- | --- |
| Meshopt geometri sıkıştırma | Var |
| WebP doku + yeniden boyutlandırma | Var |
| Hafif / ayrıntılı model ayrımı | Var |
| Bölge bazlı yükleme ve (düşük kademede) boşaltma | Var |
| Mimari geometrinin malzeme başına birleştirilmesi | Var |
| Armatür ve ışık havuzlarında örnekleme (instancing) | Var |
| Statik gölge haritası (yalnızca içerik değişince güncellenir) | Var |
| Spot ışık havuzu (kademeye göre 3–10 gerçek ışık) | Var |
| Kalite kademeleri ve otomatik ayar | Var |
| Kod bölme (yönetim paneli, stüdyo) | Var |
| KTX2 / Basis doku sıkıştırma | Yok |
| Pişirilmiş ışık haritaları | Yok |
| Doku atlası, ürünlerde örnekleme, mesafeye göre LOD | Yok |
`;
fs.writeFileSync('docs/PERFORMANCE_REPORT.md', perf);

// ------------------------------------------------------------------ TEST_REPORT
const unit = exists('docs/unit-results.txt') ? fs.readFileSync('docs/unit-results.txt', 'utf8').trim() : '';
const table = (r) => `| Denetim | Sonuç | Süre | Ayrıntı |
| --- | --- | --- | --- |
${r.results.map((x) => `| ${x.name} | ${x.ok ? 'Geçti' : '**Başarısız**'} | ${x.ms ? (x.ms / 1000).toFixed(1).replace('.', ',') + ' sn' : ''} | ${(x.ok ? x.detail ?? '' : x.error ?? '').replace(/\|/g, '/').replace(/\n/g, ' ')} |`).join('\n')}`;
const shots = exists('docs/screenshots') ? fs.readdirSync('docs/screenshots').filter((f) => f.endsWith('.jpg')).sort() : [];
let test = `# Test Raporu

Bu dosya \`scripts/build-reports.mjs\` tarafından test çıktılarından üretilir.

## Kapsam

| Tür | Araç | Komut |
| --- | --- | --- |
| Tip denetimi | TypeScript (\`tsc --noEmit\`) | \`npm run typecheck\` |
| Statik çözümleme | ESLint + typescript-eslint | \`npm run lint\` |
| Birim testleri | Node test çalıştırıcısı (tsx) | \`npm run test:unit\` |
| Üretim derlemesi | Vite | \`npm run build\` |
| Uçtan uca senaryo | Playwright + Chrome | \`npm run test:e2e\` |

## Ortam

${local ? `Uçtan uca testler ${local.date.slice(0, 10)} tarihinde, ${local.environment} üzerinde koşuldu. Görünümler: masaüstü 1366 × 768, telefon 390 × 780 (dokunmatik öykünme), tablet 820 × 1180.` : ''}

Gerçek GPU'lu cihazlarda, fiziksel telefonlarda, Safari ve Firefox'ta test **yapılmadı**. Supabase modu ve LLM ucu test **edilmedi** (kimlik bilgisi yok). Ayrıntı: [LIMITATIONS](LIMITATIONS.md).

## Statik denetimler ve birim testleri

${unit ? '```\n' + unit + '\n```' : 'Çıktı kaydedilmedi.'}

## Uçtan uca: yerel üretim derlemesi

${local ? `Hedef: \`${local.base}\` · **${local.passed} / ${local.passed + local.failed} denetim geçti.**\n\n${table(local)}` : 'Koşulmadı.'}

## Uçtan uca: canlı sürüm

${live ? `Hedef: \`${live.base}\` · ${live.date.slice(0, 10)} · **${live.passed} / ${live.passed + live.failed} denetim geçti.**\n\n${table(live)}` : 'Bu rapor üretildiğinde canlı sürüme karşı koşulmamıştı.'}

## Zorunlu test başlıklarının karşılığı

| Başlık | Karşılayan denetim |
| --- | --- |
| Derleme, TypeScript, lint | Statik denetimler |
| Model yükleme | Giriş; Bölüm navigasyonu |
| Bozuk model | Bozuk model: eksik dosyada sahne çökmüyor |
| Çarpışma | Kamera çarpışması; birim testleri |
| Navigasyon | Bölüm navigasyonu; Rehberli tur; birim testleri (yol bulma) |
| Işın izleme | Ürün seçimi (ışın izleme) |
| Malzeme değişimi | Materyal konfigürasyonu |
| Koleksiyon kalıcılığı | Koleksiyon kalıcılığı |
| Teklif | Koleksiyon paneli ve teklif talebi |
| Yönetim | Yönetim paneli (iki denetim) |
| Kimlik doğrulama | **Test edilmedi** (Supabase projesi yok); demo modunda giriş istenmez |
| Mobil | Mobil (üç denetim), Tablet |
| Lisans manifesti | Varlık lisans manifesti |
| Konsol ve ağ hataları | Konsol ve ağ hatası denetimi |
| Kaynak temizliği | Kaynak temizliği |

## Ekran görüntüleri

Uçtan uca koşu sırasında \`docs/screenshots/\` altına kaydedilir (${shots.length} görüntü).

${shots.map((f) => `- [${f.replace('.jpg', '')}](screenshots/${f})`).join('\n')}

## Görsel inceleme

Ekran görüntüleri geliştirme sırasında tek tek incelendi ve bulunan sorunlar düzeltildi (ör. tavanların kahverengi görünmesi, beton zeminin aşırı parlaması, kaplama damar yönü, karakterlerin yatay durması, yatak odası vinyetinin boş kalması). İnceleme yazılım tabanlı çizimle alınan görüntüler üzerinden yapıldı; gerçek GPU'da kenar yumuşatma ve gölge kalitesi daha iyi olabilir, renkler aynıdır.
`;
fs.writeFileSync('docs/TEST_REPORT.md', test);
console.log('docs/MODEL_LICENSES.md, PERFORMANCE_REPORT.md, TEST_REPORT.md yazıldı');
