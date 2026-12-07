# Proje Özeti

## Amaç

Mobilya ürünlerini klasik liste sayfaları yerine mekânsal bağlam içinde, tarayıcıdan gezilen üç boyutlu bir showroom'da keşfettirmek. Kullanıcı ek yazılım kurmadan mağazada dolaşır, ürünü yaşam alanı kurgusu içinde görür, malzemesini değiştirir, koleksiyonuna ekler ve teklif ister.

## Kapsam

Kapsam içi: 3B showroom ortamı, serbest gezinme, ürün bilgisi, yakın inceleme, gerçek zamanlı renk ve materyal değişimi, kişisel koleksiyonlar, teklif talebi, ürün / model / yerleşim yönetimi, GLB optimizasyonu, ihtiyaç anında yükleme, duyarlı arayüz.

Kapsamın üzerine eklenenler: mağaza çalışanları, katalog tabanlı danışman, rehberli tur, mini harita ve kat planı.

Kapsam dışı: ödeme, sepet, stok, çok satıcılı pazaryeri, gerçek zamanlı sensör verisi.

## Sayılarla

| | |
| --- | --- |
| Showroom alanı | 40 × 26 m = 1.040 m², tek kat |
| Bölüm | 10 |
| Ürün | 69 (10'unun malzemesi bölge bölge seçilebilir) |
| Yerleşim | 103 ürün yerleşimi, 34 dekor nesnesi |
| 3B model | 86 (83 Poly Haven CC0, 3 Khronos örneği) + 3 karakter (Microsoft Rocketbox, MIT) |
| Çalışan | 3 (karşılama, iç mimari danışman, satış danışmanı) |

## Bölümler

1. Karşılama: resepsiyon, yön panosu, bekleme alanı
2. Yeni Koleksiyon: mermer podyumda kadife seri
3. Living Collection: Modern Loft, Klasik Salon, Doğu Mirası
4. Dining Collection: yemek odası, bistro ve bar
5. Bedroom Collection: yatak odası ve misafir odası
6. Home Office
7. Lighting & Accessories: koyu duvarlı galeri
8. Material & Design Studio: numune duvarı ve ada
9. Nef Galerisi: heykel ve peyzaj
10. Consultation Lounge

## Teknoloji

TypeScript, React 19, Vite, Three.js (React Three Fiber, drei, postprocessing), Zustand, Supabase (isteğe bağlı), glTF Transform + Meshopt + Sharp (varlık hattı), Playwright (uçtan uca test), Vercel (yayın).

## "Dijital ikiz" ifadesinin sınırı

Proje, ölçüleri gerçek metre cinsinden tutulan bir mekânın ve ürünlerin etkileşimli 3B temsilidir. Fiziksel bir showroom'dan ölçüm, sensör ya da canlı veri alınmaz; FORMA gerçek bir mağazanın kopyası değil, kurgusal bir tasarımdır. Bu yüzden terim dar anlamıyla (ölçekli, veriyle sürülen 3B temsil) kullanılmalıdır.
