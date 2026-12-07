# Yazılım Mimarisi

## Katmanlar

```mermaid
flowchart TB
  subgraph Tarayici[Tarayıcı: tek sayfa uygulaması]
    UI[Arayüz katmanı<br/>src/ui: paneller, harita, tur, asistan, yönetim]
    STORE[Durum katmanı<br/>src/store.ts: Zustand]
    SCENE[Sahne katmanı<br/>src/three: mimari, ürünler, ışık, oyuncu, çalışanlar, stüdyo]
    PLAN[Mekân verisi<br/>src/showroom/plan.ts + nav.ts]
    ASSIST[Danışman<br/>src/assistant: araçlar + kural motoru]
    DATA[Veri katmanı<br/>src/data/api.ts]
  end
  UI <--> STORE
  SCENE <--> STORE
  SCENE --> PLAN
  UI --> PLAN
  ASSIST --> STORE
  STORE --> DATA
  DATA -->|anahtar varsa| SUPA[(Supabase<br/>PostgreSQL · Auth · Storage)]
  DATA -->|anahtar yoksa| LOCAL[(Yerel demo<br/>seed.json + localStorage)]
  UI -->|isteğe bağlı| FN[/api/assistant<br/>Vercel fonksiyonu/]
  FN --> LLM[(LLM API)]
  CDN[(Statik dosyalar<br/>GLB · WebP · HDR)] --> SCENE
```

## Modüller

| Modül | Dosyalar | Sorumluluk |
| --- | --- | --- |
| Mekân planı | `src/showroom/plan.ts` | Tek gerçek kaynak: duvar ve hacim kutuları, bölümler, armatürler, tabelalar, çalışan noktaları, tur durakları |
| Gezinme | `src/showroom/nav.ts` | 25 cm'lik ızgara, çarpışma, A* yol bulma, yol sadeleştirme |
| Mimari | `src/three/Architecture.tsx`, `materials.ts` | Kutulardan malzeme başına birleşik geometri; podyum, cam, tabela, marka yazısı, tablo, halı, perde, ışık havuzları |
| Aydınlatma | `src/three/Lighting.tsx` | HDRI ortam, güneş + statik gölge haritası, spot havuzu, kalite kademesine göre post-processing |
| Ürünler | `src/three/Products.tsx`, `model.tsx` | Yerleşimler, bölge bazlı yükleme, malzeme bölgesi uygulaması, hata sınırı |
| Oyuncu | `src/three/Player.tsx` | Kamera, girdi, yol takibi, tur uçuşu, bölüm ve çalışan yakınlığı |
| Çalışanlar | `src/three/Staff.tsx` | İskelet animasyonu, kullanıcıya dönme, selamlama, konuşma |
| Stüdyo | `src/three/Studio.tsx` | Ayrıntılı model, ölçü göstergeleri, küçük resim sahnesi |
| Danışman | `src/assistant/tools.ts`, `engine.ts`, `api/assistant.ts` | Katalog araçları; yerel kural motoru; sunucu tarafı LLM ucu |
| Durum | `src/store.ts` | Katalog, seçim, yapılandırmalar, koleksiyonlar, tur, kalite; kamera komut veri yolu |
| Veri | `src/data/api.ts` | Tek arayüz, iki uygulama (Supabase / yerel) |

## Temel tasarım kararları

1. **Mekân veriden üretilir.** Aynı kutu listesi 3B geometriyi, çarpışma ızgarasını, mini haritayı ve yönetim panelindeki planı besler. Bir duvar taşındığında dördü birlikte değişir.
2. **Ürün, yerleşim ve dekor ayrıdır.** Bir ürün birden çok yerde durabilir; fiyat ve özellikler yalnızca katalog kaydındadır. Dekor nesneleri ayrı tabloda ve etkileşimsizdir.
3. **Malzeme bölgeleri gerçek malzemelere bağlıdır.** Bir bölge, GLB içindeki malzeme adlarını hedefler. Modelde ayrı malzemesi olmayan parça için bölge tanımlanmaz; arayüz olmayan seçeneği göstermez.
4. **Bölge bazlı yükleme.** Açılışta yalnızca Karşılama ve Yeni Koleksiyon gelir. Diğer bölümler kameraya yakınlık sırasıyla, yükleyici boşaldıkça eklenir. Düşük kademede 17 m'den uzak bölümler bellekten bırakılır.
5. **Statik gölge.** Sahne hareketsiz olduğu için güneş gölgesi haritası yalnızca içerik değişince yeniden çizilir.
6. **Spot havuzu.** Planda onlarca armatür vardır; gerçek ışık sayısı kademeye göre 3–10'dur ve kameraya en yakın armatürlere atanır. Geri kalanların etkisi ışık havuzu dokularıyla verilir.
7. **Dış bağımlılık yok.** Yazı tipleri, HDRI, çözücüler pakete dahildir; uygulama üçüncü taraf CDN'e istek atmaz.

## Ürün seçiminden teklife veri akışı

```mermaid
sequenceDiagram
  participant K as Kullanıcı
  participant S as Sahne
  participant D as Durum (store)
  participant A as api
  K->>S: mobilyaya tıklar (ışın izleme)
  S->>D: select(ürün, yerleşim)
  D->>S: cameraBus.focusOn → yol bul, yürü, bak
  K->>D: bölge seçeneği seçer (setOption)
  D->>S: malzeme güncellenir (model yeniden inmez)
  K->>D: koleksiyona ekle (yapılandırmayla)
  K->>D: teklif iste → form → özet → onay
  D->>A: submitQuote(numara, kalemler, birim fiyatlar)
  A-->>K: talep numarası
```

## Kalite kademeleri

| Kademe | Piksel oranı | Güneş gölgesi | Post-processing | Spot | Bölüm belleği |
| --- | --- | --- | --- | --- | --- |
| Düşük | 1 | yok | yok (MSAA) | 3 | 17 m ötesi bırakılır |
| Orta | ≤ 1,5 | 2048 | N8AO (yarı çöz.), SMAA | 6 | hepsi |
| Yüksek | ≤ 2 | 4096 | N8AO, parlama, 4x MSAA | 8 | hepsi |
| Ultra | ≤ 2 | 4096 | N8AO tam çöz., parlama, 4x MSAA | 10 | hepsi |
| Otomatik | | | kare hızına göre en çok 4 kez ayarlanır | | |
