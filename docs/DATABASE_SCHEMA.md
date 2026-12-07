# Veri Modeli

Şema: `supabase/migrations/0001_init.sql` · Örnek veri: `supabase/seed.sql` (betikle üretilir).

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "1-1"
  AUTH_USERS ||--o{ COLLECTIONS : sahip
  COLLECTIONS ||--o{ COLLECTION_ITEMS : icerir
  CATEGORIES ||--o{ PRODUCTS : gruplar
  PRODUCTS ||--o{ PRODUCT_PLACEMENTS : yerlesir
  PRODUCTS ||--o{ COLLECTION_ITEMS : secilir
  PRODUCTS ||--o{ QUOTE_REQUEST_ITEMS : istenir
  SHOWROOMS ||--o{ SHOWROOM_ZONES : bolumler
  SHOWROOM_ZONES ||--o{ PRODUCT_PLACEMENTS : barindirir
  SHOWROOM_ZONES ||--o{ DECOR_PLACEMENTS : barindirir
  SHOWROOM_ZONES ||--o{ EMPLOYEES : gorev_yeri
  QUOTE_REQUESTS ||--o{ QUOTE_REQUEST_ITEMS : icerir
  AUTH_USERS ||--o{ QUOTE_REQUESTS : "isteğe bağlı"

  PROFILES { uuid id PK; text role "user | admin" }
  PRODUCTS { text id PK; text sku UK; text collection; numeric price; text model_url; text model_detail_url; jsonb material_zones; boolean published }
  PRODUCT_PLACEMENTS { text id PK; text product_id FK; text zone_id FK; float x; float y; float z; float rot_y; float scale }
  SHOWROOM_ZONES { text id PK; jsonb rects; float cam_x; float cam_z; float look_x; float look_z }
  COLLECTION_ITEMS { uuid id PK; uuid collection_id FK; text product_id FK; jsonb config; text note; int qty }
  QUOTE_REQUESTS { uuid id PK; text number UK; text status; text admin_note }
  QUOTE_REQUEST_ITEMS { uuid id PK; uuid request_id FK; jsonb config; text config_label; numeric unit_price; int qty }
```

## İstenen kavramların karşılığı

| Kavram | Karşılığı |
| --- | --- |
| Users, Profiles, Roles | `auth.users`, `profiles.role` (`user` / `admin`), `is_admin()` |
| Products, Categories | `products`, `categories` |
| ProductVariants, ProductMaterials | `products.material_zones` (jsonb): bölge → hedef malzemeler → seçenekler |
| ProductAssets | `products.model_url`, `model_detail_url`; dosyalar `assets` depolama kovasında |
| Showrooms, ShowroomZones | `showrooms`, `showroom_zones` |
| ProductPlacements | `product_placements` (ürün ile yerleşim ayrı; bir ürün çok yerde durabilir) |
| NavigationPoints | `showroom_zones.cam_*`, `look_*` |
| Employees | `employees` |
| Collections, CollectionItems | `collections`, `collection_items` |
| QuoteRequests, QuoteRequestItems | `quote_requests`, `quote_request_items` |

Malzeme bölgeleri ayrı tablolar yerine ürün satırında jsonb olarak tutulur: bölgeler ürünle birlikte okunur, tek başlarına sorgulanmaz ve seçenek sayısı küçüktür. Teklif kalemi, talep anındaki seçim özetini (`config_label`) ve birim fiyatı (`unit_price`) saklar; katalog sonradan değişse de talep değişmez.

## Güvenlik politikaları (RLS)

| Tablo | Okuma | Yazma |
| --- | --- | --- |
| Katalog ve showroom tabloları | herkes | yalnızca yönetici |
| `collections`, `collection_items` | yalnızca sahibi | yalnızca sahibi |
| `quote_requests` | yalnızca yönetici | herkes ekleyebilir (yalnızca `yeni` durumda, yönetici notu boş); güncelleme yalnızca yönetici |
| `quote_request_items` | yalnızca yönetici | herkes ekleyebilir |
| `storage.objects` (`assets`) | herkes | yalnızca yönetici |

Anonim kullanıcı kendi talebini geri okuyamaz; bu yüzden talep kimliği ve numarası istemcide üretilir.

## Mimari verinin konumu

Duvarlar, hacimler, armatürler ve tur durakları veritabanında değil kodda (`src/showroom/plan.ts`) tanımlıdır. `showroom_zones` ve `employees` tabloları bu dosyadan türetilen tohum verisiyle doldurulur ve yerleşimleri gruplamak içindir. Uygulama bölümleri şu an tablodan değil plan dosyasından okur.

## Durum

Şema ve istemci kodu yazıldı; bu ortamda Supabase projesi olmadığı için gerçek veritabanına karşı çalıştırılmadı. Bkz. [LIMITATIONS](LIMITATIONS.md).
