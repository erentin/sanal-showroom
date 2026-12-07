# Kullanıcı Kılavuzu

## Giriş

Sayfa açıldığında yükleme ekranı karşılama alanını hazırlar. "Showroom'a gir" düğmesi sahne hazır olduğunda belirir. Zayıf cihazlarda "Düşük grafik kalitesiyle gir" seçilebilir. İçeride Deniz sizi karşılar: rehberli turu başlatabilir ya da kendiniz gezebilirsiniz.

## Gezinme

| İşlem | Masaüstü | Dokunmatik |
| --- | --- | --- |
| Etrafa bakma | Fareyle sürükleyin | Ekranı sürükleyin |
| Yürüme | Zemine tıklayın; W A S D / ok tuşları (Shift: hızlı) | Sol alttaki kumanda kolu; zemine dokunun |
| Yakınlaşma | Fare tekerleği | İki parmakla sıkıştırın |
| Bölüm değiştirme | Mini harita, Harita menüsü | Harita menüsü |
| Girişe dönme | R tuşu, FORMA logosu | FORMA logosu |
| Kapatma | Esc | Paneldeki × |

Kamera duvarlardan ve mobilyalardan geçmez; zemine tıkladığınızda engellerin çevresinden dolaşan bir yol izler.

## Üst menü

- **Koleksiyonlar**: tüm ürünler; ada, malzemeye, renge göre arama; koleksiyon ve kategori filtreleri.
- **Harita**: kat planı ve bölüm listesi.
- **Asistan**: Deniz, Selin ya da Mert ile yazışma.
- **Koleksiyonum**: kişisel koleksiyonlarınız.
- **Ayarlar**: grafik kalitesi, kontroller, hesap.

## Ürün inceleme

Bir mobilyaya tıklayın. Kamera ürüne yaklaşır ve bilgi paneli açılır: ad, ürün kodu, koleksiyon, fiyat, ölçüler, malzeme, benzer ürünler.

- **Malzeme bölgeleri**: seçenek sunulan ürünlerde her bölge (kumaş, ayak, tabla…) ayrı seçilir; değişiklik anında showroom'daki ürüne uygulanır ve fiyat güncellenir.
- **Stüdyoda incele**: ürün tek başına, ayrıntılı modeliyle açılır. Döndürme, yakınlaşma, otomatik dönüş, ölçü göstergeleri, kamerayı sıfırlama ve tam ekran araçları üstte durur.
- **Koleksiyona ekle** / **Teklif iste**.

## Koleksiyonlar

Farklı odalar ya da projeler için adlandırılmış koleksiyonlar oluşturabilirsiniz. Her kalemde seçtiğiniz malzemeler, ölçüler, fiyat, not ve adet bulunur; "Showroom'da göster" sizi ürüne götürür. Altta tahmini toplam görünür.

## Teklif talebi

Bir koleksiyon ya da tek bir ürün için başlatılır: iletişim bilgileri → özet → onay. Kayıttan sonra bir talep numarası verilir. Demo modunda talep yalnızca tarayıcınıza kaydedilir ve bu açıkça belirtilir.

## Danışmanlar

Bir çalışana yaklaşınca üzerinde etiketi belirir; tıklayarak ya da Asistan menüsünden konuşabilirsiniz. Örnek istekler:

- "Modern bir salon oluşturmak istiyorum."
- "Krem rengi üçlü koltuk göster."
- "Bu masaya uygun sandalye öner."
- "Bu berjerin ahşap ayaklı versiyonu var mı?"
- "Beni yatak odası bölümüne götür."
- "Seçtiğim ürünlerin toplam fiyatı nedir?"
- "Bu ürünler için teklif almak istiyorum."

Danışman yalnızca katalogdaki bilgileri verir; stok, teslimat gibi katalogda olmayan konularda bilmediğini söyler. Sunucuda bir dil modeli yapılandırılmamışsa yanıtlar kural tabanlıdır ve panelde bu yazılıdır.

## Jüri demo senaryosu

1. Sayfayı açın, "Showroom'a gir" deyin.
2. Deniz'in karşılamasında "Rehberli turu başlat"ı seçin; Yeni Koleksiyon durağına kadar izleyin, sonra "Turu bitir, serbest gez".
3. Haritadan Living Collection'a geçin; **Arco Koltuk**'a tıklayın.
4. Minder için "Konyak deri", iskelet için "Koyu ceviz" seçin; "Stüdyoda incele" ile ölçüleri açın.
5. "Koleksiyona ekle", "Showroom'a dön".
6. Asistan → Selin: "Bu ürüne uygun sehpa öner". Önerilen kartlardan birine tıklayın, "Koleksiyona ekle".
7. Haritadan Consultation Lounge'a geçin; Mert'e "Seçtiğim ürünlerin toplam fiyatı nedir?" diye sorun.
8. Koleksiyonum → "Bu koleksiyon için teklif iste" → formu doldurun → "Onayla ve gönder"; talep numarasını not edin.
9. Ayarlar → Yönetim paneli → Teklifler: talep listede görünür.

Bu senaryo `tests/e2e.mjs` içinde otomatik olarak da koşulur.
