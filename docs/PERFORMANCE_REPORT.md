# Performans Raporu

Bu dosya `scripts/build-reports.mjs` tarafından üretilir. İçindeki her sayı ya dosya sisteminden ya da otomatik test çıktısından (`docs/test-results.json`) okunur; tahmin içermez.

## Ölçülemeyenler

Otomatik testler ekran kartı olmayan bir sunucuda, yazılım tabanlı WebGL (SwiftShader) ile koşar. Bu ortamda kare hızı gerçek cihazları temsil etmez. **Gerçek GPU'lu masaüstü, dizüstü ve telefonlarda kare hızı ölçülmedi.** Kare hızını kendi cihazınızda görmek için adrese `?perf=1` ekleyin: üstte FPS, kare süresi, çizim çağrısı, üçgen, görünür mesh ve doku sayıları, indirilen veri ve etkin kalite kademesi görünür.

## Varlık optimizasyonu

| | Ham kaynak | Showroom (hafif) | Stüdyo (ayrıntılı) |
| --- | --- | --- | --- |
| 86 model, toplam | 312,4 MB | 17,3 MB | 34,7 MB |
| Ham boyuta oran | %100 | %5,5 | %11,1 |

Ham boyut: kaynak glTF + 1k dokular (L katmanında ayrıntılı sürüm 2k dokulardan üretilir, bu yüzden toplamı ham 1k boyutunu aşabilir).

| Katman | Model | Ham | Hafif | Ayrıntılı |
| --- | --- | --- | --- | --- |
| L | 55 | 257,3 MB | 12,6 MB | 29,9 MB |
| S | 14 | 22,1 MB | 2,2 MB | 4,8 MB |
| D | 17 | 33,0 MB | 2,5 MB | yok |

Hafif modellerde üçgen sayısı: en az 196, ortanca 7.208, en çok 27.806; toplam 755.126 (her model bir kez sayıldığında).

En büyük ham kaynaklar:

| Model | Ham | Hafif | Üçgen (hafif) |
| --- | --- | --- | --- |
| Steel Frame Shelves 03 | 12.884 KB | 318 KB | 8.396 |
| Hanging Industrial Lamp | 11.694 KB | 323 KB | 9.530 |
| Modern Coffee Table 02 | 9.238 KB | 455 KB | 13.645 |
| Painted Wooden Chair 02 | 9.155 KB | 183 KB | 1.246 |
| Modern Arm Chair 01 | 9.006 KB | 225 KB | 8.916 |
| Vintage Day Bed | 8.601 KB | 274 KB | 2.715 |
| Industrial Pipe Lamp | 8.544 KB | 281 KB | 8.626 |
| Desk Lamp Arm 01 | 8.274 KB | 438 KB | 24.102 |

Karakterler: deniz 2.488 KB, selin 2.281 KB, mert 1.758 KB; animasyon dosyaları toplam 3.119 KB.

## Bölümlere göre yük

Her bölüm kameraya yaklaşıldıkça yüklenir. "Model dosyası" o bölümün gerektirdiği benzersiz hafif GLB'lerin toplamıdır (başka bölümle ortak dosyalar her bölümde sayılmıştır).

| Bölüm | Nesne | Benzersiz model | Model dosyası | Üçgen (yerleşimler toplamı) |
| --- | --- | --- | --- | --- |
| Karşılama | 7 | 5 | 1,0 MB | 64.201 |
| Yeni Koleksiyon | 7 | 7 | 1,8 MB | 92.407 |
| Living Collection | 42 | 39 | 7,5 MB | 331.793 |
| Dining Collection | 28 | 15 | 3,3 MB | 273.187 |
| Bedroom Collection | 13 | 12 | 2,2 MB | 92.302 |
| Home Office | 10 | 10 | 2,6 MB | 130.100 |
| Lighting & Accessories | 16 | 15 | 2,4 MB | 135.595 |
| Material & Design Studio | 3 | 2 | 0,8 MB | 40.732 |
| Nef Galerisi | 3 | 3 | 0,7 MB | 29.275 |
| Consultation Lounge | 8 | 7 | 1,7 MB | 94.013 |

## Uygulama paketi

| Dosya | Boyut | gzip | Brotli |
| --- | --- | --- | --- |
| index.js | 1.782 KB | 571 KB | 469 KB |
| Admin.js | 76 KB | 13 KB | 12 KB |
| Studio.js | 44 KB | 13 KB | 12 KB |
| index.css | 25 KB | 6 KB | 5 KB |

Ana paket Three.js, React Three Fiber, post-processing ve Supabase istemcisini içerir. Yönetim paneli ve stüdyo ayrı parçalardır ve yalnızca açıldıklarında indirilir.

Yayın klasörü (`dist`): 69,1 MB — modeller 52,0 MB, karakterler 9,4 MB, dokular 1,6 MB, HDRI 3,1 MB, küçük resimler 0,4 MB.

## İlk yükleme (ölçüm)

| Ortam | İlk açılışta ağdan aktarılan | "Showroom'a gir" hazır olana kadar |
| --- | --- | --- |
| Yerel önizleme sunucusu (JS sıkıştırmasız), Başsız Chrome, SwiftShader (yazılım tabanlı WebGL) | 9,45 MB | 9,7 sn |
| Canlı sürüm (https://sanal-showroom.vercel.app), aynı test makinesinden | 6,97 MB | 9,0 sn |

Hedef 8–12 MB idi. İlk açılışta yalnızca Karşılama ve Yeni Koleksiyon bölümlerinin modelleri, mimari dokular, HDRI, bir karakter ve uygulama paketi iner; diğer bölümler içeri girildikten sonra arka planda gelir. Süre ölçümü yazılım tabanlı WebGL'de alınmıştır; gölgelendirici derlemesi gerçek GPU'da farklı sürer.

## Çalışma anı örneği (yazılım tabanlı WebGL)

```
0 FPS · 2345.7 ms (en kötü 2346) · 448 çizim · 904.820 üçgen · 366 mesh · 277 doku · 0.1 MB indirildi · kademe: high
```

Yüksek kademe, Karşılama bölümü. Örnek sayfa yenilendikten sonra alındığı için "indirildi" değeri önbellekten gelen dosyaları saymaz. Buradaki FPS değeri yazılım tabanlı çizime aittir ve cihaz performansı olarak yorumlanmamalıdır; çizim çağrısı, üçgen ve doku sayıları ise cihazdan bağımsızdır.

Düşük kademede uzak bölümlerin bellekten bırakılması testte doğrulandı: yüklü bölüm sayısı 10 → 4 bölüm.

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
