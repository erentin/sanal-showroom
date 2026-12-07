# Model kaynakları ve lisanslar

Rapora ek olarak girecek tablo. "Doğrulanacak" yazan satırlar teslimden önce kaynağın indirme sayfasındaki lisans metniyle karşılaştırılmalıdır.

| Ürün dosyaları | Kaynak | Lisans | Durum |
| --- | --- | --- | --- |
| `kadife-kanepe` | GlamVelvetSofa, Wayfair LLC. Khronos glTF Sample Assets | CC BY 4.0 (atıf zorunlu) | Lisans dosyası okundu |
| `berjer` | SheenChair, Wayfair LLC. Khronos glTF Sample Assets | CC0 1.0 | Lisans dosyası okundu |
| `koltuk-takimi`, `tekli-koltuk`, `sandalye-1…4`, `masa-1…6`, `sifonyer`, `komodin-1…2`, `dolap-1…2` | "Furniture Pack FBX" (proje sahibinin sağladığı paket) | Paket içinde lisans dosyası yok | **Doğrulanacak** |
| `lambader-1`, `lambader-2` | "CGT Free Pack" (Gumroad; proje sahibinin sağladığı paket) | Paket içinde lisans dosyası yok | **Doğrulanacak** |

Khronos örnek modelleri: https://github.com/KhronosGroup/glTF-Sample-Assets

## Yapılan işlemler

- Furniture Pack FBX: FBX → GLB dönüşümü, 2048 px PBR dokularının bağlanması (pürüzlülük ve metaliklik tek dokuda birleştirildi), gerçek ölçüye ölçekleme, ön yüzün +Z'ye çevrilmesi, Meshopt + WebP sıkıştırma.
- CGT Free Pack: yalnızca iki lambader kullanıldı. Paket 3ds Max (Corona / V-Ray) malzemeleriyle geldiği için malzemeler FBX'e taşınmıyor; renk, metaliklik ve pürüzlülük değerleri elle atandı. Paketteki diğer 54 model aynı yolla eklenebilir, ancak her biri için malzeme ataması gerekir.
- Khronos modelleri: sadeleştirme (hafif sürümde), Meshopt + WebP sıkıştırma.

Furniture Pack FBX içinde kullanılmayan modeller: yataklar, mutfak dolapları, banyo ürünleri (salon / yemek odası sahnesine uymadığı için).

Model başına önce/sonra ölçümleri: `docs/optimizasyon-olcumleri.json`.
