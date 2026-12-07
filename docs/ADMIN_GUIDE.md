# Yönetim Paneli Kılavuzu

Adres: `#/admin` (Ayarlar → Yönetim paneli).

## Erişim

| Mod | Davranış |
| --- | --- |
| Supabase bağlı | E-posta ve parola ile giriş istenir; yalnızca `profiles.role = 'admin'` olan hesaplar girebilir. Yetki ayrıca veritabanında satır düzeyi güvenlikle zorlanır; arayüz atlatılsa bile yazma reddedilir. |
| Demo modu | Giriş istenmez. Panel yalnızca ziyaretçinin kendi tarayıcısındaki demo verisini değiştirir; başka kimse etkilenmez. Sayfanın üstünde bu uyarı ve "Örnek veriyi geri yükle" bağlantısı durur. |

İlk yöneticiyi atamak için Supabase'de kullanıcıyı oluşturup şema dosyasının sonundaki `update profiles set role = 'admin' …` komutunu çalıştırın.

## Genel bakış

Ürün, koleksiyon, bölüm, yerleşim, malzemesi seçilebilir ürün ve teklif sayıları; bölümlere göre yerleşim dağılımı. Ziyaretçi istatistiği toplanmadığı için gösterilmez.

## Ürünler

Liste ad, kod ya da koleksiyona göre süzülür. Düzenleme ekranında:

- **Ürün bilgisi**: ad, kod, fiyat, kategori, koleksiyon, malzeme, ölçüler, açıklama, yayın durumu.
- **3B model**: hafif ve ayrıntılı GLB yolu (Supabase bağlıyken dosya yükleme), kaynak ve lisans.
- **Malzeme bölgeleri**: her bölge için ad, hedeflediği GLB malzeme adları ve seçenekler. Seçenek biçimleri: modelin kendi malzemesi, dokuyu renklendir, düz renk. Ekran modeldeki malzeme adlarını listeler; modelde olmayan bir malzemeye bölge tanımlamak etkisizdir.

Ürünü pasifleştirmek için "Yayında" işaretini kaldırın; silmek yerleşimlerini de siler.

## Showroom

Kat planı üzerinde 2B yerleşim editörü:

- Bir yerleşimi sürükleyerek taşıyın (5 cm adım). Kısa çizgi ürünün ön yüzünü gösterir.
- Sağdaki alanlardan X, Z, yükseklik, dönüş, ölçek ve bölüm girilir.
- "Yeni yerleşim ekle" ile bir ürünü sahneye bir kez daha koyabilirsiniz.
- Kaydedince çarpışma ızgarası yeniden kurulur.

Bu ekran 2B'dir; 3B içinde sürükleyerek düzenleme yoktur. Duvarlar, bölümler, kamera ve tur noktaları kodda (`src/showroom/plan.ts`) tanımlıdır ve panelden değiştirilemez.

## Teklifler

Talep numarası, iletişim bilgileri, kalemler (seçilen malzemeler ve talep anındaki birim fiyatla), tahmini toplam ve müşteri notu. Durum (Yeni / Yanıtlandı / Kapandı) ve yönetici notu güncellenebilir. Demo modunda listenin üstünde verinin yalnızca bu tarayıcıya ait olduğu yazılıdır.

## Varlıklar

Her model, doku, HDRI ve karakter için kaynak, yazar, lisans, ham / hafif / ayrıntılı boyut, üçgen sayısı ve kullanım sayısı. Liste `scripts/build-assets.mjs` tarafından üretilen manifestten gelir; panelden düzenlenmez.
