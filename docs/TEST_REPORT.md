# Test Raporu

Bu dosya `scripts/build-reports.mjs` tarafından test çıktılarından üretilir.

## Kapsam

| Tür | Araç | Komut |
| --- | --- | --- |
| Tip denetimi | TypeScript (`tsc --noEmit`) | `npm run typecheck` |
| Statik çözümleme | ESLint + typescript-eslint | `npm run lint` |
| Birim testleri | Node test çalıştırıcısı (tsx) | `npm run test:unit` |
| Üretim derlemesi | Vite | `npm run build` |
| Uçtan uca senaryo | Playwright + Chrome | `npm run test:e2e` |

## Ortam

Uçtan uca testler 2026-12-07 tarihinde, Başsız Chrome, SwiftShader (yazılım tabanlı WebGL) üzerinde koşuldu. Görünümler: masaüstü 1366 × 768, telefon 390 × 780 (dokunmatik öykünme), tablet 820 × 1180.

Gerçek GPU'lu cihazlarda, fiziksel telefonlarda, Safari ve Firefox'ta test **yapılmadı**. Supabase modu ve LLM ucu test **edilmedi** (kimlik bilgisi yok). Ayrıntı: [LIMITATIONS](LIMITATIONS.md).

## Statik denetimler ve birim testleri

```
$ npm run typecheck
çıkış kodu 0

$ npm run lint
çıkış kodu 0

$ npm run test:unit
✔ gezinme: duvarlar ve bina dışı kapalı, bölüm kamera noktaları açık (1.278668ms)
✔ gezinme: her bölüme girişten yol bulunuyor ve yol duvar kesmiyor (34.372028ms)
✔ katalog: her yerleşim geçerli bir ürüne ve bölüme bağlı, malzeme bölgeleri tutarlı (2.366681ms)
✔ araçlar: arama, bütçe filtresi, karşılaştırma, öneri (18.19929ms)
✔ danışman: yalnızca katalogdaki ürünleri gösterir, olmayan bilgiyi uydurmaz (9.207673ms)
ℹ tests 5
ℹ suites 0
ℹ pass 5
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 193.279484
çıkış kodu 0
```

## Uçtan uca: yerel üretim derlemesi

Hedef: `http://localhost:4173` · **25 / 25 denetim geçti.**

| Denetim | Sonuç | Süre | Ayrıntı |
| --- | --- | --- | --- |
| İlk açılış: yükleme ekranı marka ve ilerleme gösteriyor | Geçti | 6,6 sn |  |
| Giriş: sahne hazır olunca "Showroom’a gir" etkinleşiyor | Geçti | 36,2 sn | ilk yük 9.5 MB (ağ aktarımı), hazır olma 9.7 sn (yazılım tabanlı WebGL) |
| Rehberli tur: başlıyor, durak değişiyor, durdurulabiliyor | Geçti | 82,2 sn |  |
| Bölüm navigasyonu: 10 bölümün hepsine geçiliyor | Geçti | 217,6 sn | 10 bölüm |
| Living vinyetleri: Klasik Salon ve Doğu Mirası görüntüleri | Geçti | 53,4 sn |  |
| Kamera çarpışması: duvardan ve bina dışına çıkılamıyor | Geçti | 32,2 sn | cephe z=12.46, taş duvar x=7.25 |
| Ürün seçimi (ışın izleme): sahnede mobilyaya tıklanınca doğru ürün açılıyor | Geçti | 39,9 sn | sofa-02 |
| Materyal konfigürasyonu: bölge seçimi showroom’da ve stüdyoda uygulanıyor | Geçti | 84,8 sn | Minder: Konyak deri · İskelet: Koyu ceviz |
| Koleksiyona ekleme (stüdyodan) | Geçti | 11,7 sn |  |
| Asistan: gerçek katalogdan öneri, ürüne yönlendirme, ikinci ürünü ekleme | Geçti | 132,3 sn | öneriler: Cubo Yan Sehpa, Truss Yan Sehpa, Linea Orta Sehpa, Halo Yuvarlak Sehpa / krem üçlü koltuk yanıtı: “Katalogda bu ölçütlere uyan ürün yok. Bütçeyi ya da kategoriyi değiştirerek tekrar deneyebilirsiniz.…” |
| Consultation Lounge: Mert koleksiyon toplamını katalogdan hesaplıyor | Geçti | 44,6 sn | toplam ₺27.400 |
| Koleksiyon paneli ve teklif talebi: özet, onay, talep numarası | Geçti | 142,3 sn | FRM-261207-1H0L |
| Koleksiyon kalıcılığı: sayfa yenilenince koleksiyon ve seçimler duruyor | Geçti | 60,9 sn |  |
| Bozuk model: eksik dosyada sahne çökmüyor, yalnızca o nesne atlanıyor | Geçti | 12,8 sn |  |
| Kat planı ve mini harita | Geçti | 36,6 sn |  |
| Kaynak temizliği: düşük kademede uzak bölümler sahneden çıkarılıyor | Geçti | 18,0 sn | 10 → 4 bölüm |
| Performans göstergesi (?perf=1) ölçüm üretiyor | Geçti | 10,6 sn | 0 FPS · 2345.7 ms (en kötü 2346) · 448 çizim · 904.820 üçgen · 366 mesh · 277 doku · 0.1 MB indirildi · kademe: high |
| Yönetim paneli: talep görünüyor, durum ve not güncelleniyor | Geçti | 4,0 sn |  |
| Yönetim paneli: ürünler, yerleşim editörü, varlık lisansları | Geçti | 0,7 sn | 103 yerleşim planda |
| Varlık lisans manifesti: her model için kaynak ve doğrulanmış lisans var | Geçti | 0,0 sn | 86 model, 155 dosya |
| Mobil: giriş, kumanda kolu ve alt panel | Geçti | 34,7 sn |  |
| Mobil: ürün detayı, materyal değişimi, koleksiyon ve teklif akışı | Geçti | 35,1 sn |  |
| Mobil: bölüm navigasyonu ve yerleşim taşması yok | Geçti | 16,0 sn |  |
| Tablet (820 × 1180): yerleşim | Geçti | 50,4 sn |  |
| Konsol ve ağ hatası denetimi | Geçti |  | uygulama kaynaklı hata yok |

## Uçtan uca: canlı sürüm

Hedef: `https://sanal-showroom.vercel.app` · 2026-12-07 · **25 / 25 denetim geçti.**

| Denetim | Sonuç | Süre | Ayrıntı |
| --- | --- | --- | --- |
| İlk açılış: yükleme ekranı marka ve ilerleme gösteriyor | Geçti | 6,2 sn |  |
| Giriş: sahne hazır olunca "Showroom’a gir" etkinleşiyor | Geçti | 35,3 sn | ilk yük 7.0 MB (ağ aktarımı), hazır olma 9.0 sn (yazılım tabanlı WebGL) |
| Rehberli tur: başlıyor, durak değişiyor, durdurulabiliyor | Geçti | 84,6 sn |  |
| Bölüm navigasyonu: 10 bölümün hepsine geçiliyor | Geçti | 216,3 sn | 10 bölüm |
| Living vinyetleri: Klasik Salon ve Doğu Mirası görüntüleri | Geçti | 50,9 sn |  |
| Kamera çarpışması: duvardan ve bina dışına çıkılamıyor | Geçti | 31,6 sn | cephe z=12.46, taş duvar x=7.25 |
| Ürün seçimi (ışın izleme): sahnede mobilyaya tıklanınca doğru ürün açılıyor | Geçti | 42,2 sn | sofa-02 |
| Materyal konfigürasyonu: bölge seçimi showroom’da ve stüdyoda uygulanıyor | Geçti | 88,0 sn | Minder: Konyak deri · İskelet: Koyu ceviz |
| Koleksiyona ekleme (stüdyodan) | Geçti | 12,8 sn |  |
| Asistan: gerçek katalogdan öneri, ürüne yönlendirme, ikinci ürünü ekleme | Geçti | 132,6 sn | öneriler: Cubo Yan Sehpa, Truss Yan Sehpa, Linea Orta Sehpa, Halo Yuvarlak Sehpa / krem üçlü koltuk yanıtı: “Katalogda bu ölçütlere uyan ürün yok. Bütçeyi ya da kategoriyi değiştirerek tekrar deneyebilirsiniz.…” |
| Consultation Lounge: Mert koleksiyon toplamını katalogdan hesaplıyor | Geçti | 43,8 sn | toplam ₺27.400 |
| Koleksiyon paneli ve teklif talebi: özet, onay, talep numarası | Geçti | 147,8 sn | FRM-261207-EB1B |
| Koleksiyon kalıcılığı: sayfa yenilenince koleksiyon ve seçimler duruyor | Geçti | 63,3 sn |  |
| Bozuk model: eksik dosyada sahne çökmüyor, yalnızca o nesne atlanıyor | Geçti | 13,0 sn |  |
| Kat planı ve mini harita | Geçti | 38,7 sn |  |
| Kaynak temizliği: düşük kademede uzak bölümler sahneden çıkarılıyor | Geçti | 20,4 sn | 10 → 4 bölüm |
| Performans göstergesi (?perf=1) ölçüm üretiyor | Geçti | 10,8 sn | 0 FPS · 2352.2 ms (en kötü 2352) · 435 çizim · 939.787 üçgen · 366 mesh · 196 doku · 0.1 MB indirildi · kademe: high |
| Yönetim paneli: talep görünüyor, durum ve not güncelleniyor | Geçti | 3,6 sn |  |
| Yönetim paneli: ürünler, yerleşim editörü, varlık lisansları | Geçti | 0,6 sn | 103 yerleşim planda |
| Varlık lisans manifesti: her model için kaynak ve doğrulanmış lisans var | Geçti | 0,0 sn | 86 model, 155 dosya |
| Mobil: giriş, kumanda kolu ve alt panel | Geçti | 32,9 sn |  |
| Mobil: ürün detayı, materyal değişimi, koleksiyon ve teklif akışı | Geçti | 34,7 sn |  |
| Mobil: bölüm navigasyonu ve yerleşim taşması yok | Geçti | 15,9 sn |  |
| Tablet (820 × 1180): yerleşim | Geçti | 48,4 sn |  |
| Konsol ve ağ hatası denetimi | Geçti |  | uygulama kaynaklı hata yok |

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

Uçtan uca koşu sırasında `docs/screenshots/` altına kaydedilir (44 görüntü).

- [01-yukleme](screenshots/01-yukleme.jpg)
- [02-ana-giris](screenshots/02-ana-giris.jpg)
- [03-tur](screenshots/03-tur.jpg)
- [04-tur-yeni-koleksiyon](screenshots/04-tur-yeni-koleksiyon.jpg)
- [10-bolum-salon](screenshots/10-bolum-salon.jpg)
- [11-bolum-yemek](screenshots/11-bolum-yemek.jpg)
- [12-bolum-yatak](screenshots/12-bolum-yatak.jpg)
- [13-bolum-ofis](screenshots/13-bolum-ofis.jpg)
- [14-bolum-aydinlatma](screenshots/14-bolum-aydinlatma.jpg)
- [15-bolum-studyo](screenshots/15-bolum-studyo.jpg)
- [16-bolum-galeri](screenshots/16-bolum-galeri.jpg)
- [17-bolum-danisma](screenshots/17-bolum-danisma.jpg)
- [18-bolum-yeni](screenshots/18-bolum-yeni.jpg)
- [19-bolum-giris](screenshots/19-bolum-giris.jpg)
- [20-living-klasik](screenshots/20-living-klasik.jpg)
- [21-living-dogu](screenshots/21-living-dogu.jpg)
- [22-dining-bistro](screenshots/22-dining-bistro.jpg)
- [23-yatak-misafir](screenshots/23-yatak-misafir.jpg)
- [30-urun-paneli](screenshots/30-urun-paneli.jpg)
- [31-konfigurasyon](screenshots/31-konfigurasyon.jpg)
- [32-studyo](screenshots/32-studyo.jpg)
- [33-studyo-olculer](screenshots/33-studyo-olculer.jpg)
- [34-asistan](screenshots/34-asistan.jpg)
- [35-danisma-mert](screenshots/35-danisma-mert.jpg)
- [36-asistan-mert](screenshots/36-asistan-mert.jpg)
- [37-koleksiyon](screenshots/37-koleksiyon.jpg)
- [38-teklif-formu](screenshots/38-teklif-formu.jpg)
- [39-teklif-onay](screenshots/39-teklif-onay.jpg)
- [40-kat-plani](screenshots/40-kat-plani.jpg)
- [41-yonetim-genel](screenshots/41-yonetim-genel.jpg)
- [42-yonetim-teklifler](screenshots/42-yonetim-teklifler.jpg)
- [43-yonetim-urunler](screenshots/43-yonetim-urunler.jpg)
- [44-yonetim-urun-duzenle](screenshots/44-yonetim-urun-duzenle.jpg)
- [45-yonetim-yerlesim](screenshots/45-yonetim-yerlesim.jpg)
- [46-yonetim-varliklar](screenshots/46-yonetim-varliklar.jpg)
- [50-mobil-giris](screenshots/50-mobil-giris.jpg)
- [51-mobil-showroom](screenshots/51-mobil-showroom.jpg)
- [52-mobil-urun](screenshots/52-mobil-urun.jpg)
- [53-mobil-materyal](screenshots/53-mobil-materyal.jpg)
- [54-mobil-koleksiyon](screenshots/54-mobil-koleksiyon.jpg)
- [55-mobil-teklif](screenshots/55-mobil-teklif.jpg)
- [56-mobil-harita](screenshots/56-mobil-harita.jpg)
- [57-mobil-living](screenshots/57-mobil-living.jpg)
- [60-tablet-urun](screenshots/60-tablet-urun.jpg)

## Görsel inceleme

Ekran görüntüleri geliştirme sırasında tek tek incelendi ve bulunan sorunlar düzeltildi (ör. tavanların kahverengi görünmesi, beton zeminin aşırı parlaması, kaplama damar yönü, karakterlerin yatay durması, yatak odası vinyetinin boş kalması). İnceleme yazılım tabanlı çizimle alınan görüntüler üzerinden yapıldı; gerçek GPU'da kenar yumuşatma ve gölge kalitesi daha iyi olabilir, renkler aynıdır.
