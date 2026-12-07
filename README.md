# FORMA — Digital Living Experience

Web tarayıcısında, kurulum gerektirmeden gezilen 1.040 m²'lik etkileşimli 3B mobilya showroom'u.

Sakarya Üniversitesi Fen Bilimleri Enstitüsü, Bilişim Teknolojileri tezsiz yüksek lisans projesi:
**"Web Tabanlı Etkileşimli 3B Sanal Mobilya Showroom Uygulamasının Geliştirilmesi (Dijital İkiz)"** — Eren Tin (E255013025).

- Canlı sürüm: https://sanal-showroom.vercel.app/
- FORMA kurgusal bir markadır; fiyatlar ve ürün adları örnek veridir.

## Neler var

| Alan | Özet |
| --- | --- |
| Mekân | 40 × 26 m tek kat; 5,8 m yüksekliğinde giriş holü ve nef, 4,0 m'lik iki kanat; cam cephe, tepe pencereleri, çatı ışıklığı. 10 bölüm. |
| Ürünler | 69 ürün, 103 yerleşim, 34 dekor nesnesi. Tüm modeller açık lisanslı (CC0 / CC BY) ve manifestte kayıtlı. |
| Gezinme | Sürükle-bak, tıkla-yürü (A* yol bulma), W A S D, mobil kumanda kolu, çarpışma, mini harita, kat planı, rehberli tur. |
| Ürün deneyimi | Bilgi paneli, inceleme stüdyosu (360°, ölçü göstergeleri), malzeme bölgesi bazlı konfigüratör. |
| Koleksiyon ve teklif | Adlandırılmış kişisel koleksiyonlar, notlar, tahmini toplam; özet-onay adımlı teklif talebi ve talep numarası. |
| Çalışanlar ve danışman | Üç animasyonlu 3B çalışan (Deniz, Selin, Mert); katalog tabanlı yerel danışman; isteğe bağlı sunucu tarafı LLM ucu. |
| Yönetim | Genel bakış, ürün ve malzeme bölgesi düzenleme, 2B yerleşim editörü, teklifler, varlık ve lisans listesi. |
| Arka uç | Supabase (PostgreSQL, Auth, Storage, RLS) için şema ve istemci hazır; anahtar yoksa yerel demo modu. |

## Çalıştırma

Node.js 20+ gerekir.

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # tip denetimi + üretim derlemesi (dist/)
npm run preview      # derlenmiş sürüm: http://localhost:4173
```

Denetimler:

```bash
npm test             # tip denetimi + lint + birim testleri
npm run test:e2e     # uçtan uca senaryo (önce: npm run build && npm run preview)
```

Faydalı adresler: `#/admin` (yönetim), `?perf=1` (performans göstergesi), `?fast=1` (testler için anında yürüme).

## Varlıkları yeniden üretmek

Model, doku ve HDRI kaynakları depoda tutulmaz; betiklerle indirilip işlenir:

```bash
npm run assets:fetch    # Poly Haven API + Khronos örnekleri -> assets-src/
npm run assets:build    # optimize GLB'ler, dokular, manifest, katalog
npm run thumbs          # ürün küçük resimleri (çalışan önizleme sunucusu gerekir)
```

Çalışan karakterleri için: `node scripts/build-staff.mjs <Microsoft-Rocketbox/Assets>`.

## Belgeler

| Belge | İçerik |
| --- | --- |
| [PROJECT_OVERVIEW](docs/PROJECT_OVERVIEW.md) | Amaç, kapsam, özellikler |
| [ARCHITECTURE](docs/ARCHITECTURE.md) | Yazılım mimarisi, modüller, veri akışı |
| [DATABASE_SCHEMA](docs/DATABASE_SCHEMA.md) | Veri modeli, ilişkiler, güvenlik politikaları |
| [SHOWROOM_DESIGN](docs/SHOWROOM_DESIGN.md) | Mimari konsept, kat planı, bölümler, aydınlatma |
| [ASSET_PIPELINE](docs/ASSET_PIPELINE.md) | Varlık üretim hattı |
| [MODEL_LICENSES](docs/MODEL_LICENSES.md) | Her varlığın kaynağı, yazarı, lisansı |
| [PERFORMANCE_REPORT](docs/PERFORMANCE_REPORT.md) | Ölçümler ve ölçülemeyenler |
| [TEST_REPORT](docs/TEST_REPORT.md) | Test sonuçları ve ekran görüntüleri |
| [USER_GUIDE](docs/USER_GUIDE.md) | Kullanıcı kılavuzu ve jüri demo senaryosu |
| [ADMIN_GUIDE](docs/ADMIN_GUIDE.md) | Yönetim paneli |
| [DEPLOYMENT](docs/DEPLOYMENT.md) | Yayın, Supabase ve LLM kurulumu |
| [ACADEMIC_SCOPE_MAPPING](docs/ACADEMIC_SCOPE_MAPPING.md) | Onaylı kapsamın modüllerle eşleşmesi |
| [LIMITATIONS](docs/LIMITATIONS.md) | Sınırlılıklar ve doğrulanmamış kısımlar |

## Lisans notu

Kaynak kod proje sahibine aittir. 3B modeller, dokular ve HDRI'ler üçüncü taraflara aittir ve kendi lisanslarıyla dağıtılır; tam liste [MODEL_LICENSES](docs/MODEL_LICENSES.md) içindedir.
