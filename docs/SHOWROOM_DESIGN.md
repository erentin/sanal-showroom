# Showroom Tasarımı

## Konsept

FORMA tek katlı bir galeri binasıdır. Giriş güney cephededir; cephe boydan boya camdır. Girişten kuzeye uzanan 8 m genişliğinde, 5,8 m yüksekliğinde bir **nef** binayı ikiye böler. Nefin iki yanındaki 4,0 m yüksekliğindeki **kanatlar**, tavana değmeyen 3,4 m'lik sergi duvarlarıyla vinyetlere (oda kurgularına) ayrılır. Yüksek hacmin kenarlarındaki tepe pencereleri ve nef boyunca uzanan çatı ışıklığı gün ışığı hissini verir.

Dolaşım ile sergileme ayrıdır: nef ve kanat koridorları mikro beton, vinyetlerin içi parkedir. Ziyaretçi girişte bütün aksı görür; ilerledikçe iki yanda yeni vinyetler açılır.

## Kat planı

Bina 40 × 26 m (1.040 m²). Eksenler: +X doğu, +Z güney. Izgara 6,5 m.

```
 kuzey
 ┌───────────────────────────┬───────────┬─────────────┬─────────────┐
 │ Living · Doğu Mirası      │ Material  │ Home Office │ Lighting &  │
 │                           │ Studio    │             │ Accessories │
 ├───────────────────────────┤           ├─────────────┴─────────────┤
 │ Living · Klasik Salon     │ Nef       │ Bedroom (+ misafir odası)  │
 │                           │ Galerisi  │                            │
 ├───────────────────────────┤           ├────────────────────────────┤
 │ Living · Modern Loft      │ Yeni      │ Dining · Yemek odası       │
 │                           │ Koleksiyon│                            │
 ├─────────────────┬─────────┴───────────┴────────┬───────────────────┤
 │ Consultation    │        Karşılama             │ Dining · Bistro   │
 │ Lounge          │  bekleme │ giriş │ resepsiyon │ & Bar             │
 └─────────────────┴──────────┴═══════┴───────────┴───────────────────┘
 güney: cam cephe ve giriş
```

Uygulama içindeki kat planı (Harita menüsü) aynı veriden çizilir.

## Bölümler

| Bölüm | Alan | Mimari kimlik | İçerik |
| --- | --- | --- | --- |
| Karşılama | 16 × 6,5 m, yüksek hacim | Taş duvar üzerinde pirinç marka yazısı, meşe-mermer banko, ahşap çıtalı paravan, yön panosu | Deniz; bekleme koltukları |
| Yeni Koleksiyon | Nef | 5,4 m çaplı mermer podyum, asılı halka armatür | Kadife seri |
| Living · Modern Loft | 11 × 6,5 m | Ceviz panel duvar, asma tavan adası | Deri kanepe, koltuklar, konsol, raf sistemi |
| Living · Klasik Salon | 11 × 6,5 m | Adaçayı boyalı duvarlar, pano çıtaları, tablolar | Oymalı kanepe ve koltuklar, dresuar, avize |
| Living · Doğu Mirası | 11 × 6,5 m | Kırmızı lake duvar, ceviz tavan | Sedir, koltuklar, çay masası, dolap, paravan |
| Dining · Yemek odası | 11 × 6,5 m | Meşe panel duvar, ahşap çıtalı tavan | Yuvarlak masa, sandalyeler, büfe, avize |
| Dining · Bistro & Bar | 12 × 6,5 m, cephe önü | Mermer tezgâhlı bar, ceviz arka duvar | Bistro masaları, bar tabureleri, sarkıtlar |
| Bedroom | 11 × 6,5 m | Serbest duran döşemeli başlık duvarı; arkasında misafir odası | Karyola, komodinler, şifonyer, gardırop; divan |
| Home Office | 8 × 6,5 m | Koyu sıva duvar ve tavan adası | Çalışma masası, raflar, kitaplık |
| Lighting & Accessories | 8 × 6,5 m, kapalı galeri | Antrasit duvar ve tavan, granit zemin, 13 kaide | Vazolar, büst, saat, sarkıtlar |
| Material & Design Studio | Nefin kuzey ucu | Tam yükseklikte meşe duvar ve çıtalar, 18 numune panosu, mermer ada | Selin; numuneler |
| Nef Galerisi | Nef | Mermer kaide, saksılar | Bronz heykel |
| Consultation Lounge | 12 × 6,5 m, cephe önü | Taş duvar, danışman masası | Mert; oturma grubu |

## Malzeme paleti

Sıcak beyaz sıva, mikro beton, meşe ve ceviz kaplama, bej doğal taş, antrasit granit, keten, mat siyah metal, pirinç. Yüzey dokuları Poly Haven'dan (CC0); renk dokusu kullanılmayan yüzeylerde yalnızca yüzey kabartısı (normal) kullanılır.

## Aydınlatma

| Katman | Uygulama |
| --- | --- |
| Gün ışığı | Güney cepheden giren yönlü güneş; çatı ve duvarlar gölge düşürür, içeride ışık lekeleri oluşur |
| Ortam | Poly Haven `photo_studio_loft_hall` HDRI (görüntü tabanlı aydınlatma ve yansımalar) |
| Mimari ışık | Tepe pencereleri, çatı ışıklığı, bölme üstü ve asma tavan çevresi LED hatları (öz ışımalı yüzeyler) |
| Vurgu | Ray spotlar: her vinyette oturma grubuna ve arka duvara; galeride her kaideye dar ışık |
| Temas | N8AO ortam perdelemesi; ürün altlarında yumuşak temas gölgeleri |
| Görüntü | ACES Filmic ton eşleme; yüksek kademede hafif parlama |

Önceden pişirilmiş ışık haritaları (lightmap) kullanılmadı; bkz. [LIMITATIONS](LIMITATIONS.md).

## Çalışanlar

| Çalışan | Konum | Görev |
| --- | --- | --- |
| Deniz, Karşılama Görevlisi | Resepsiyon | Karşılama, yönlendirme, tur |
| Selin, İç Mimari Danışmanı | Material Studio | Malzeme seçenekleri, eşleştirme önerileri |
| Mert, Satış Danışmanı | Consultation Lounge | Koleksiyon, toplam, teklif |

Çalışanlar beklerken nefes alıp duruş değiştirir, kullanıcı 3,8 m'ye yaklaşınca ona döner ve el sallar; üzerlerinde yalnızca yaklaşınca küçük bir etiket belirir.

## Rehberli tur

Sekiz durak: Karşılama → Yeni Koleksiyon → Modern Loft → Klasik Salon → Dining → Bedroom → Material Studio → Consultation Lounge. Kamera duraklar arasında yol bulma ile yürür (duvar kesmez), her durakta 9 saniye bekler. Duraklatılabilir, atlanabilir, bitirilebilir; azaltılmış hareket tercihinde geçişler kararma ile yapılır.
