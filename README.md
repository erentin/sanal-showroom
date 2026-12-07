# Sanal Mobilya Showroom

Web tarayıcısında, kurulum gerektirmeden gezilebilen etkileşimli 3B mobilya showroom prototipi.
Sakarya Üniversitesi Fen Bilimleri Enstitüsü, Bilişim Teknolojileri tezsiz yüksek lisans projesi (Eren Tin, E255013025).

## Özellikler

| Özellik | Durum | Nerede |
| --- | --- | --- |
| 3B showroom ortamı (9 × 7 m oda, 21 ürün, 24 yerleşim) | Hazır | `src/three/Showroom.tsx`, `src/three/Room.tsx` |
| Serbest gezinme: sürükle-bak, tıkla-ilerle, W A S D, tekerlek / iki parmakla yakınlaştırma | Hazır | `src/three/CameraRig.tsx` |
| Ürün seçimi, vurgulama ve bilgi paneli (ad, kategori, ölçü, malzeme, fiyat, açıklama) | Hazır | `src/ui/Panels.tsx` |
| Yakın inceleme modu (360° döndürme, ayrıntılı model) | Hazır | `src/three/Inspect.tsx` |
| Gerçek zamanlı renk / materyal seçenekleri | Hazır (18 üründe) | `src/three/model.tsx`, `src/ui/VariantPicker.tsx` |
| Koleksiyon (ekle, çıkar, kalıcı) | Hazır | `src/store.ts` |
| Teklif talebi | Hazır | `src/ui/Panels.tsx`, `src/data/api.ts` |
| Yönetim paneli (ürün, varyant, sahne yerleşimi, teklif talepleri) | Hazır | `src/ui/Admin.tsx`, adres: `#/admin` |
| Ürün listesi ve kategori filtresi | Hazır | `src/ui/Panels.tsx` |
| GLB optimizasyonu (Meshopt + WebP), ihtiyaç anında yükleme | Hazır | `scripts/`, `src/App.tsx` |
| Duyarlı arayüz (telefon, tablet, masaüstü) | Hazır | `src/styles.css` |
| Supabase arka ucu (PostgreSQL, kimlik doğrulama, depolama) | Kod ve şema hazır; hesap bağlanmalı | `supabase/`, `src/data/api.ts` |
| Son kullanıcı girişi ve koleksiyonun hesaba eşitlenmesi | Yapılmadı (tablo hazır) | `supabase/schema.sql` |

Kapsam dışı: ödeme, sepet, stok, çok satıcılı yapı.

## Çalıştırma

Node.js 20 veya üstü gerekir.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # üretim derlemesi: dist/
npm run preview    # derlenmiş sürümü yerelde sun
```

Hiçbir ayar yapılmazsa uygulama **yerel demo modunda** açılır: katalog `src/data/seed.json` dosyasından gelir; yönetim panelindeki değişiklikler ve teklif talepleri tarayıcı depolamasında tutulur.

Faydalı adresler:

- `#/admin` : yönetim paneli
- `?perf=1` : kare hızı, çizim çağrısı ve üçgen sayısı göstergesi (rapor ölçümleri için)
- `#/onizleme/models/dosya.glb` : bir GLB dosyasını ürün kaydı açmadan önizleme; sonuna `?on` eklenirse tam karşıdan gösterir

## Supabase'e bağlama

1. [supabase.com](https://supabase.com) üzerinde proje oluşturun.
2. SQL Editor'da önce `supabase/schema.sql`, sonra `supabase/seed.sql` dosyasını çalıştırın.
3. Authentication > Users altında bir kullanıcı oluşturun ve `schema.sql` dosyasının sonundaki komutla yönetici yapın.
4. `.env.example` dosyasını `.env` olarak kopyalayıp proje adresini ve anon anahtarını yazın.
5. `npm run dev` ile yeniden başlatın. Üst çubuktaki "demo verisi" etiketi kaybolur.

Bu durumda modeller yine `public/models/` altından sunulur. Yönetim panelinden yüklenen yeni dosyalar Supabase Storage'daki `assets` kovasına gider.

## Mimari

```
Tarayıcı (React + React Three Fiber)
 ├─ three/     Sahne katmanı: oda, ışık, ürün yerleşimleri, kamera, yakın inceleme
 ├─ ui/        Arayüz katmanı: paneller, formlar, yönetim
 ├─ store.ts   Paylaşılan durum (Zustand): seçim, varyant, koleksiyon
 └─ data/api.ts  Veri katmanı: tek arayüz, iki uygulama (Supabase | yerel)
        │
        ├─ Supabase: PostgreSQL + satır düzeyi güvenlik, Auth, Storage
        └─ Yerel:    seed.json + localStorage
```

Tasarım kararları:

- **Sahne veriden kurulur.** Ürünlerin odadaki yeri `scene_placements` tablosundadır; yönetim panelinden değiştirilebilir.
- **Varyantlar malzeme adıyla çalışır.** Her seçenek GLB içindeki tek bir malzemeyi hedefler (`target_material`) ve rengini, pürüzlülüğünü, metalikliğini, kadife ise parlama rengini değiştirir. Model yeniden indirilmez.
- **İki ayrıntı düzeyi.** Showroom'da hafif model (1024 px doku), yakın incelemede ayrıntılı model (2048 px doku) kullanılır. Ayrıntılı model yalnızca o ekran açılınca indirilir.
- **Dış bağımlılık yok.** Yansıma ortamı kodla üretilir; Draco yerine çözücüsü pakete dahil olan Meshopt kullanılır. Uygulama CDN'e ihtiyaç duymaz.
- **Gezinmede çarpışma yok.** Kamera oda sınırlarıyla kısıtlıdır, mobilyaların içinden geçebilir. Bu bilinçli bir sadeleştirmedir.

## 3B içerik hattı

Yeni bir ürün eklemek için:

```bash
# FBX + PBR doku klasöründen (BaseColor / Normal / Roughness / Metallic)
node scripts/convert-fbx.mjs model.fbx "doku-klasoru" urun-adi --size 1.6 --rot -90

# Zaten GLB olan bir modelden
node scripts/optimize-model.mjs ham-model.glb urun-adi --ratio 0.5
```

- `--size`: modelin en uzun kenarı (metre). `--rot`: ön yüzü +Z'ye çevirmek için Y dönüşü (derece). `--zup`: 3ds Max çıkışlı, Z-yukarı modeller için. `--materials`: dokusuz malzemelere renk atamak için.
- Çıktılar: `public/models/urun-adi.glb` (hafif) ve `urun-adi.detail.glb` (ayrıntılı).
- Her çalıştırma önce/sonra ölçümlerini `docs/optimizasyon-olcumleri.json` dosyasına yazar.
- Sonucu `#/onizleme/models/urun-adi.glb?on` adresinde kontrol edin, ardından yönetim panelinden ürün kaydını açın.

Mevcut içeriğin ölçümü (21 ürün):

| | Ham | Hafif (ilk açılış) | Ayrıntılı (istek üzerine) |
| --- | --- | --- | --- |
| Toplam model boyutu | 168,2 MB | 3,84 MB | 12,47 MB |

İlk açılışta indirilen toplam veri (kod dahil, sıkıştırma öncesi) yaklaşık 5,2 MB'tır.

### Kendi oda modelini kullanma

Kodla üretilen oda yerine bir GLB oda modeli kullanılabilir: dosyayı `public/models/` altına koyun ve `.env` dosyasına `VITE_ROOM_MODEL=models/oda.glb` yazın. Model tabanı zemine, merkezi orijine hizalanır; gezinme sınırı modelin ölçüsünden hesaplanır. SketchUp (.skp) dosyaları önce SketchUp veya Blender ile GLB'ye çevrilmelidir.

## Doğrulananlar ve doğrulanmayanlar

Başsız Chrome (yazılım tabanlı WebGL) ile uçtan uca denendi: sahnenin yüklenmesi, listeden ve sahneden ürün seçimi, varyant değişimi, yakın inceleme, koleksiyon, teklif talebi gönderimi, talebin yönetim panelinde görünmesi, ürün düzenleyici, 390 px telefon görünümü. Konsolda uygulama kaynaklı hata yok.

Henüz doğrulanmadı:

- **Kare hızı.** Test ortamında GPU olmadığı için FPS ölçülemedi. Gerçek cihazlarda `?perf=1` ile ölçülmeli (hedef: masaüstü ≥ 50, telefon ≥ 30).
- **Supabase yolu.** Kod ve şema yazıldı ama gerçek bir Supabase projesine karşı çalıştırılmadı.
- **Safari ve Firefox.** Yalnızca Chrome'da denendi.
- **Model lisansları.** Bkz. `docs/MODEL_KAYNAKLARI.md`.

## Dizin yapısı

```
public/models/     Optimize edilmiş GLB dosyaları (hafif + ayrıntılı)
scripts/           İçerik hattı betikleri
src/               Uygulama kaynak kodu
supabase/          Veritabanı şeması ve örnek veri
docs/              Model kaynakları, optimizasyon ölçümleri
```
