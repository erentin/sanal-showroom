# Varlık Üretim Hattı

Kaynak dosyalar depoda tutulmaz. Hat her şeyi kaynaktan yeniden üretir ve sonucu bir manifestte kaydeder.

```mermaid
flowchart LR
  A[assets.sources.json<br/>kaynak listesi] --> B[fetch-sources.py<br/>Poly Haven API, Khronos]
  B --> C[assets-src/<br/>glTF + dokular + HDRI]
  C --> D[build-assets.mjs<br/>temizle, sadeleştir, sıkıştır]
  D --> E[public/models<br/>hafif + ayrıntılı GLB]
  D --> F[src/data/assets.json<br/>manifest]
  F --> G[build-catalog.mjs<br/>ürün, yerleşim, dekor]
  G --> H[seed.json + seed.sql]
  E --> I[build-thumbs.mjs<br/>küçük resimler]
```

## Adımlar

| Adım | Betik | Yaptığı |
| --- | --- | --- |
| İndirme | `scripts/fetch-sources.py` | Poly Haven API'den 1k / 2k glTF paketleri, dokular, HDRI; Khronos örnek GLB'leri ve lisans dosyaları |
| Model işleme | `scripts/build-assets.mjs` | Yinelenenleri ve kullanılmayanları ayıklama, köşe birleştirme, üçgen sınırına göre sadeleştirme, dokuları WebP'ye çevirip yeniden boyutlandırma, Meshopt sıkıştırma; gömülü ışıkları ve geçirgenliği ayıklama |
| Doğrulama ve rapor | aynı betik | Üçgen sayısı, gerçek ölçü (m), malzeme listesi, dosya boyutu; lisans ve kaynak kaydı |
| Katalog | `scripts/build-catalog.mjs` | Ürün kayıtları (ölçüler manifestten), malzeme bölgeleri, yerleşimler; malzeme adlarını ve yerleşimsiz ürünleri denetler |
| Küçük resim | `scripts/build-thumbs.mjs` | Her ürün için stüdyo sahnesinden 480 × 360 WebP |
| Karakterler | `scripts/build-staff.mjs` | Rocketbox FBX + TGA → iskeletli GLB; animasyonlardan yalnızca dönüş kanalları |
| Tekil dosyalar | `scripts/optimize-model.mjs`, `scripts/convert-fbx.mjs` | Dışarıdan gelen GLB ya da FBX + PBR doku klasörünü aynı hatta sokar (ölçek, eksen, ön yüz düzeltmesi dahil) |

## Katmanlar

| Katman | Kullanım | Hafif sürüm | Ayrıntılı sürüm |
| --- | --- | --- | --- |
| L | Büyük ürünler | renk dokusu 1024 px, diğerleri 512 px, hedef 25.000 üçgen | 2048 / 1024 px, sadeleştirme yok |
| S | Küçük ürünler | 512 px, hedef 10.000 üçgen | 1024 px |
| D | Dekor | 512 / 256 px, hedef 12.000 üçgen | yok |

## Sonuç

Üçgen hedefleri sadeleştiricinin yaklaştığı değerlerdir; kenar koruması nedeniyle birkaç model hedefin biraz üzerinde kalır.

Güncel sayılar [PERFORMANCE_REPORT](PERFORMANCE_REPORT.md) içindedir (betikle üretilir).

## Desteklenenler ve desteklenmeyenler

| İşlem | Durum |
| --- | --- |
| glTF / GLB / FBX girdisi | Var (FBX: Assimp WebAssembly) |
| OBJ girdisi | Hat içinde yok; Assimp ile eklenebilir |
| Ölçek ve eksen düzeltmesi, ön yüz hizalama | Var (`convert-fbx.mjs`); çalışma anında taban y=0 ve merkez hizalaması |
| Doku optimizasyonu | Var (WebP, yeniden boyutlandırma) |
| Mesh sıkıştırma | Var (Meshopt) |
| Ayrıntı düzeyi | İki düzey (hafif / ayrıntılı) |
| Lisans ve kaynak kaydı | Var (manifest; E2E testi manifest dışı dosya yayınlanmadığını denetler) |
| KTX2 / Basis doku sıkıştırma | **Yok.** WebP kullanılıyor; GPU belleğinde dokular sıkıştırılmamış durur |
| Doku atlası | **Yok.** Modeller kendi dokularını kullanır |
| Blender | Kullanılmadı; işlemlerin tamamı Node.js betikleridir |

## Yeni ürün eklemek

1. Lisansı doğrulayın; lisansı belirsiz model eklemeyin.
2. Poly Haven modeli ise kimliğini `scripts/assets.sources.json` içine yazıp `npm run assets:fetch && npm run assets:build` çalıştırın. Başka kaynak ise `optimize-model.mjs` ya da `convert-fbx.mjs` kullanın ve manifest kaydını ekleyin.
3. `scripts/build-catalog.mjs` içine ürün satırını ve yerleşimini ekleyin (ya da yönetim panelinden girin).
4. `npm run thumbs` ile küçük resmi üretin.
