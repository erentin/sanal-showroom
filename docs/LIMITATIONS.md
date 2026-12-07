# Sınırlılıklar ve Doğrulanmamış Kısımlar

Bu belge, uygulamanın yapamadıklarını ve geliştirme ortamında doğrulanamayan kısımları eksiksiz listeler.

## Doğrulanamayanlar

| Konu | Durum |
| --- | --- |
| Supabase modu | Şema (`supabase/migrations/0001_init.sql`), tohum verisi ve istemci kodu yazıldı; ortamda Supabase projesi olmadığı için **hiç çalıştırılmadı**. Giriş, RLS kuralları, dosya yükleme ve koleksiyon eşitleme gerçek veritabanına karşı test edilmedi. |
| LLM danışman ucu | `api/assistant.ts` yazıldı; API anahtarı olmadığı için **hiç çağrılmadı**. Canlı sürümde anahtar tanımlı değilse uç "yapılandırılmadı" yanıtı verir ve kural tabanlı danışman çalışır. |
| Gerçek cihaz kare hızı | Otomatik testler ekran kartı olmayan bir sunucuda, yazılım tabanlı WebGL (SwiftShader) ile koşar; burada kare hızı 1–5 FPS'tir ve gerçek cihazları temsil etmez. Gerçek GPU'lu masaüstü, dizüstü ve telefonlarda kare hızı **ölçülmedi**. |
| Gerçek telefon ve tablet | Mobil akışlar yalnızca masaüstü Chrome'un 390 × 780 dokunmatik ve 820 × 1180 tablet görünümü öykünmesiyle test edildi. Fiziksel iOS / Android cihazda, Safari'de ve Firefox'ta deneme yapılmadı. |
| Kullanıcı çalışması | Kullanılabilirlik testi ya da anket yapılmadı. |

## Bilinen sınırlılıklar

### Görsel
- Önceden pişirilmiş ışık haritaları (lightmap) yok. Dolaylı aydınlatma HDRI ortam ışığı, yarımküre ışığı ve ekran uzayı ortam perdelemesiyle yaklaşık olarak verilir; fiziksel olarak hesaplanmış ışık sekmesi yoktur.
- Gerçek ışık sayısı sınırlıdır (kademeye göre 3–10 spot); diğer armatürlerin etkisi zemine yerleştirilen ışık havuzu dokularıyla taklit edilir.
- Ürün modelleri Poly Haven arşivinden geldiği için seçki ağırlıkla klasik, vintage ve endüstriyel parçalardan oluşur. Çağdaş modüler kanepe, modern karyola gibi parçalar azdır; yatak odasında iki yatak modeli vardır.
- Mimari, kutu hacimlerden üretilir; eğrisel duvar, profil, süpürgelik gibi ince detaylar yoktur.

### Konfigüratör
- 69 ürünün 10'unda malzeme bölgesi tanımlıdır. Diğer modeller tek malzemeli tarandığı için parçaları ayrı ayrı değiştirilemez; bu ürünlerde seçenek gösterilmez.
- "Dokuyu renklendir" seçenekleri mevcut dokuyu yalnızca koyulaştırabilir ya da tonlayabilir; açık renge çeviremez. Açık tonlar "düz renk" biçimiyle verilir ve doku ayrıntısını kaybeder.
- Seçenekler renk ve yüzey parametrelerini değiştirir; farklı kumaş dokusu (yeni doku seti) yüklenmez.

### Varlık hattı
- KTX2 / Basis doku sıkıştırması uygulanmadı; dokular WebP'dir ve GPU belleğinde sıkıştırılmamış durur.
- Doku atlası ve örnekleme (instancing) yalnızca armatür ve ışık havuzlarında vardır; tekrarlanan ürün modelleri ayrı çizilir.
- İki ayrıntı düzeyi vardır (hafif / ayrıntılı); mesafeye göre kademeli LOD yoktur.

### Çalışanlar ve danışman
- Karakterler yerinde durur; yürümez, kullanıcıya eşlik etmez. Baş ayrı takip etmez, gövde bütün olarak döner. Dudak eşlemesi ve ses yoktur.
- Yerel danışman bir dil modeli **değildir**; anahtar sözcük ve kural tabanlıdır. Serbest biçimli ya da çok adımlı istekleri anlamayabilir. Panelde bu açıkça yazılıdır.

### Yönetim ve veri
- Demo modunda yönetim paneli girişsiz açılır. Değişiklikler yalnızca o tarayıcının yerel deposuna yazılır; sunucuda ya da başka ziyaretçide hiçbir şey değişmez. Gerçek yetkilendirme yalnızca Supabase modunda vardır.
- Yerleşim editörü 2B'dir. Duvarlar, bölümler, kamera noktaları ve tur durakları kodda tanımlıdır; panelden düzenlenemez.
- Demo modunda teklif talepleri hiçbir yere gönderilmez; tarayıcıda saklanır. E-posta bildirimi yoktur.
- Ziyaretçi analitiği toplanmaz.

### Erişilebilirlik
- Arayüz klavye ile gezilebilir ve azaltılmış hareket tercihini dikkate alır; ancak 3B sahnenin kendisi ekran okuyucuyla kullanılamaz. Ürünlere ekran okuyucuyla Koleksiyonlar listesinden ulaşılabilir.

## Lisans durumu

Güncel dal yalnızca lisansı doğrulanmış varlıklar içerir (bkz. [MODEL_LICENSES](MODEL_LICENSES.md)). Projenin ilk sürümünde kullanılan iki model paketinin (CGT_Free_Pack, Furniture_Pack_FBX) yeniden dağıtım hakkı doğrulanamadığı için bu modeller kaldırıldı. Ancak bu dosyalar deponun **git geçmişinde** (ilk sürümün commit'lerinde) durmaya devam eder; herkese açık bir depoda geçmiş de erişilebilirdir. Tamamen kaldırmak için geçmişin yeniden yazılması ya da deponun gizli yapılması gerekir; bu işlem proje sahibinin kararına bırakılmıştır.

## Kapsam dışı (bilinçli)

Ödeme, sepet, stok, kargo, çok satıcılı yapı, gerçek zamanlı sensör verisi, AR / VR başlık desteği.
