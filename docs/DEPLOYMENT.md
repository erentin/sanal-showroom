# Yayın ve Kurulum

## Vercel

Depo Vercel projesine bağlıdır; `main` dalına her gönderim üretim yayınını tetikler.

| Ayar | Değer |
| --- | --- |
| Çerçeve | Vite (kendiliğinden algılanır) |
| Derleme | `npm run build` |
| Çıktı | `dist` |
| Fonksiyonlar | `api/assistant.ts` |

Üretim adresi: https://sanal-showroom.vercel.app/

## Ortam değişkenleri

| Değişken | Nerede | Etki |
| --- | --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Derleme (istemciye gömülür; anon anahtar herkese açıktır, yetki RLS ile sınırlanır) | Tanımlıysa Supabase modu; değilse yerel demo modu |
| `ANTHROPIC_API_KEY` | Yalnızca sunucu (Vercel → Environment Variables) | Tanımlıysa danışman LLM ile çalışır; istemciye gönderilmez |
| `ASSISTANT_MODEL` | Sunucu, isteğe bağlı | LLM model kimliği |

Depoda gizli anahtar yoktur; `.env` dosyaları `.gitignore` içindedir.

## Supabase'i etkinleştirmek

1. supabase.com üzerinde proje oluşturun.
2. SQL Editor'da `supabase/migrations/0001_init.sql`, ardından `supabase/seed.sql` dosyasını çalıştırın.
3. Authentication → Users altında bir kullanıcı oluşturup şema dosyasının sonundaki komutla yönetici yapın.
4. Vercel'de iki `VITE_SUPABASE_*` değişkenini ekleyip yeniden yayınlayın.
5. Üst çubuktaki "Demo modu" etiketi kaybolur; yönetim paneli giriş ister; Ayarlar'da hesap bölümü açılır.

## LLM danışmanı etkinleştirmek

Vercel'de `ANTHROPIC_API_KEY` tanımlayıp yeniden yayınlayın. İstemci `/api/assistant` ucunu yoklar; uç etkinse danışman paneli "dil modeli" açıklamasını gösterir, değilse kural tabanlı danışman çalışır.

## Yayın sonrası denetim

```bash
npm run test:e2e -- https://sanal-showroom.vercel.app
```

## Sorun giderme

- **Derleme "Cannot find name 'process'" hatasıyla duruyor.** `@types/node` geliştirme bağımlılıklarında ve `tsconfig.json` içindeki `types` listesinde olmalıdır. Bu sürümün Vercel'e ilk gönderimi (commit `c03b04a`) tam bu nedenle başarısız oldu: paket yalnızca geçişli bağımlılıktı ve Vercel'in kullandığı Node 24 / npm 11 onu kök klasöre yükseltmedi. `ba63e91` ile düzeltildi.
- **Yerelde Vercel derlemesini denemek için:** `npx vercel build` (önce `vercel pull` ya da elle bir `.vercel/project.json`). Node 24 ile denemek sorunu yerelde yakalar.
- **Danışman "dil modeli" yerine kural tabanlı çalışıyor.** `/api/assistant` adresine GET isteği `{"enabled": false}` dönüyorsa `ANTHROPIC_API_KEY` tanımlı değildir ya da değişken eklendikten sonra yeniden yayın yapılmamıştır.

## Geri alma

Vercel panelinde Deployments altında önceki bir yayını "Promote to Production" ile geri alabilirsiniz. Depoda geliştirme dalı `forma-showroom`, yayın dalı `main`'dir.

## Durum

| Kısım | Durum |
| --- | --- |
| Vercel statik yayın | Çalışıyor; canlı adreste doğrulandı (bkz. TEST_REPORT) |
| Supabase modu | Yapılandırılmadı ve denenmedi |
| LLM ucu | Yapılandırılmadı ve denenmedi |
