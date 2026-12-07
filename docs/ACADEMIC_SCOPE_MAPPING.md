# Akademik Kapsam Eşleşmesi

Onaylı konu: **Web Tabanlı Etkileşimli 3B Sanal Mobilya Showroom Uygulamasının Geliştirilmesi (Dijital İkiz)**.

Aşağıdaki tablo, onaylı proje içeriğindeki her kalemin uygulamadaki karşılığını ve nasıl doğrulandığını gösterir. "Test" sütunundaki adlar `tests/e2e.mjs` içindeki denetimlerdir; sonuçları [TEST_REPORT](TEST_REPORT.md) içindedir.

| Onaylı kapsam kalemi | Uygulamadaki karşılığı | Kod | Test |
| --- | --- | --- | --- |
| Web tabanlı, kurulum gerektirmeyen erişim | Tek sayfa uygulaması; Vercel üzerinde statik yayın | `src/`, `index.html` | İlk açılış; canlı adres denetimi |
| 3B showroom ortamı | 1.040 m², 10 bölümlü galeri binası; veriden üretilen mimari | `src/showroom/plan.ts`, `src/three/Architecture.tsx` | Bölüm navigasyonu; ekran görüntüleri |
| Serbest gezinme | Sürükle-bak, tıkla-yürü, klavye, mobil kumanda kolu; çarpışma ve yol bulma | `src/three/Player.tsx`, `src/showroom/nav.ts` | Çarpışma; Navigasyon; birim testleri |
| Ürünlerin seçilmesi | Işın izleme ile seçim; öndeki duvar ve ürünler arkadakini perdeler | `src/three/Products.tsx` | Ürün seçimi (ışın izleme) |
| Ürün bilgilerinin görüntülenmesi | Bilgi paneli: ad, kod, koleksiyon, fiyat, ölçü, malzeme, benzer ürünler | `src/ui/ProductPanel.tsx` | Ürün paneli |
| Yakından inceleme | Ayrı stüdyo sahnesi, ayrıntılı model, 360° kamera, ölçü göstergeleri | `src/three/Studio.tsx` | Stüdyo |
| Gerçek zamanlı renk / materyal değişimi | Malzeme bölgesi bazlı konfigüratör; model yeniden indirilmeden uygulanır | `src/three/model.tsx`, `src/ui/ProductPanel.tsx` | Malzeme değişimi |
| Favori / koleksiyon | Adlandırılmış kişisel koleksiyonlar; yapılandırma, not, adet, tahmini toplam | `src/ui/Collections.tsx`, `src/store.ts` | Koleksiyon; Kalıcılık |
| Teklif talebi | Form → özet → onay → talep numarası | `src/ui/Collections.tsx`, `src/data/api.ts` | Teklif talebi |
| Yönetici: ürün, model, yerleşim yönetimi | Ürün ve malzeme bölgesi düzenleme, 2B yerleşim editörü, teklifler, varlık listesi | `src/ui/Admin.tsx` | Yönetim paneli |
| Veritabanı ve kimlik doğrulama | Supabase şeması, RLS, istemci; anahtar yoksa yerel mod | `supabase/`, `src/data/api.ts` | Yalnızca yerel mod test edildi |
| GLB optimizasyonu | glTF Transform + Meshopt + WebP; hafif / ayrıntılı iki düzey | `scripts/build-assets.mjs` | Lisans manifesti; boyut ölçümleri |
| İhtiyaç anında yükleme (lazy loading) | Bölge bazlı yükleme; ayrıntılı model yalnızca stüdyoda | `src/three/Products.tsx` | İlk yük ölçümü |
| Farklı cihazlarda kullanım | Duyarlı arayüz, dokunmatik kontroller, kalite kademeleri | `src/styles.css`, `src/ui/Shell.tsx` | Mobil görünüm denetimleri |
| Ödeme / satış işlemi yok | Sepet ve ödeme yok; yalnızca teklif talebi | | |

## Kapsamın üzerine eklenenler

| Eklenen | Gerekçe |
| --- | --- |
| Üç 3B çalışan ve katalog tabanlı danışman | Showroom deneyimindeki yönlendirme ve danışma işlevini karşılar; yalnızca katalog verisini kullanır |
| Rehberli tur, mini harita, kat planı | Büyük mekânda yön bulmayı kolaylaştırır; jüri sunumunda akışı hızlandırır |
| Kalite kademeleri ve performans göstergesi | Performans değerlendirmesinin ölçülebilir olmasını sağlar |

## "Dijital ikiz" ifadesi

Uygulama, ölçüleri metre cinsinden tutulan bir mekânın ve ürünlerin veriyle sürülen etkileşimli 3B temsilidir. Fiziksel bir mağazadan ölçüm ya da canlı veri almaz ve gerçek bir mağazanın kopyası değildir. Raporda terimin bu dar anlamıyla kullanıldığı belirtilmelidir.

## Değerlendirme için öneri

Bu depoda kullanıcı çalışması (kullanılabilirlik testi, anket) yapılmadı. Proje raporunda bir kullanılabilirlik değerlendirmesi isteniyorsa gerçek katılımcılarla ayrıca yürütülmelidir; burada buna dair sonuç yoktur.
