# Rize Turu: internetten oda ile oynama

Tarih: 2026-12-28. Durum: onay bekliyor.
"(önerim)" yazan maddeler konuşulmadı, itiraz edilmezse öyle yapılacak.

## Amaç

Oyun sahibi ve arkadaşları, herkes kendi bilgisayarından, aynı odada bir oyunu baştan sona oynayabilsin. Botlarla oynanmayacak.

**Başarı:** 2-4 kişi farklı bilgisayarlardan bir oyunu bitirir; herkes aynı parayı, aynı mülkleri, aynı sırayı görür; bağlantısı kopan geri dönebilir.

## Seçilen yol

| Yol | Artı | Eksi | Sonuç |
|---|---|---|---|
| Küçük sunucu her şeyi yönetir | Kopan olunca oyun sürer, zar ve parayla oynanamaz | Bir barındırma hizmetinde hesap gerekir | **Seçildi (kullanıcı onayladı)** |
| Oda kuranın bilgisayarı yönetir | Oyun sunucusu çalıştırılmaz | Kuran çıkınca oyun biter, bazı ağlarda bağlanmaz | Elendi |

## Oyuncu ne görür

1. Linke girer, takma adını yazar.
2. "Oda kur" der ya da arkadaşının verdiği 5 harflik kodu yazar. (önerim)
3. Bekleme ekranında karakterini seçer: Fadime, Temel, Dursun, İdris. (önerim)
4. En az 2 kişi olunca odayı kuran "Başlat" der. Başlama sırası rastgele. (önerim)
5. Sırası gelen oynar, diğerleri aynı zarı, yürüyüşü, kartı ve inşaatı kendi ekranında izler. Karar düğmeleri yalnız sırası gelende çıkar.
6. Oyun bitince odayı kuran aynı odada yeniden başlatabilir. (önerim)

Hesap, şifre, e-posta yok.

## Kurallar ve davranışlar

- Oyun kuralları bu işte **değişmez**; `oyunMotoru.js` içindeki kurallar aynen uygulanır.
- Para ve mülkler herkese açık. (önerim)
- Her karakteri bir kişi seçebilir. Şans kartı herkesin ekranında görünür; çeken kapatır ya da süre dolunca kendiliğinden kapanır. (önerim)
- Karar süresi 30 saniye; dolarsa zar kendiliğinden atılır, satın alma ve devralma "pas" sayılır, festival atlanır, havalimanında normal zar atılır. (önerim)
- Kopan oyuncunun yeri saklanır; aynı tarayıcıdan linke girince kaldığı yerden devam eder. Yokken sırası süre dolmuş gibi oynanır. (önerim)
- Kiraya parası yetmeyenin mülkü bugünkü gibi kendiliğinden satılır.
- Odayı kuran çıkarsa yetki sıradaki oyuncuya geçer. (önerim)
- Oda boş kalırsa 10 dakika sonra silinir. (önerim)
- Ekranlar aynı kalsın diye animasyon hızı düğmesi çevrim içi oyunda gizlenir. (önerim)

## Nasıl kurulacak

- **Sunucu:** Node.js + WebSocket. Odaları bellekte tutar, oyunun derlenmiş dosyalarını da aynı adresten sunar. (önerim)
- **Sıra akışı:** Bugün `oyunAkisi.js` içinde animasyonla iç içe duran kurallar (3 kez çift, ekstra tur, orman seçimi, havalimanı, şans kartı zinciri, devralma teklifi) ekransız yeni bir dosyaya (`oyunSurucu.js`) taşınır. Bu dosya "şimdi kimden hangi karar bekleniyor" bilgisini tutar.
- **İletişim:** Oyuncunun ekranı yalnız niyet gönderir ("zar at", "şunu al", "pas"). Sunucu sırayı ve geçerliliği denetler, olan bitenleri sırayla herkese yollar (zar sonucu, yürüyüş, ödeme, inşaat, kart) ve ardından güncel oyun durumunu gönderir.
- **Ekran:** `oyunAkisi.js` karar vermeyi bırakır, gelen olayları mevcut animasyonlarla oynatır. Geri dönen oyuncuda animasyon oynatılmaz, güncel durum doğrudan çizilir.
- **Zar ve kartlar** yalnız sunucuda karılır. Space'e basma gücü sadece görsel etki olarak diğerlerine de gönderilir.
- **Bekleme:** Sunucu yeni karar istemeden önce ekranların animasyonu bitirdiğini bildirmesini bekler; biri yanıt vermezse birkaç saniye sonra devam eder.

## Kısıtlar

- Yalnız bilgisayar; telefon yok.
- Görünüm ve animasyonlar bugünkü gibi kalmalı.
- `pixelfx` bağımlılığı proje klasörünün dışında (`../pixelfx`); oyun yerelde derlenip `dist` yüklenir ya da bu klasör de birlikte taşınır.
- Proje git deposu değil: işe başlamadan `src/v3` ve `index.html` yedeklenir.
- Aynı anda Codex ile aynı dosyalar düzenlenmemeli.

## Kapsam dışı

Hesap sistemi, sohbet, rastgele eşleşme, izleyici, sunucu yeniden başlayınca oyunu kurtarma, bot rakip, denge ayarı.

Denge ayrı bir iş: dört botla 4.000 oyunluk taklitte ilk başlayan %34, son başlayan %18 kazandı. Rastgele sıra bunu kişiler arasında dağıtır ama ortadan kaldırmaz.

## Aşamalar

1. Sıra akışını `oyunSurucu.js`'e ayır, otomatik testlerle doğrula. Oyun tek ekranda çalışmaya devam etsin.
2. Sunucu ve odalar; aynı bilgisayarda iki sekmeyle oyna.
3. Giriş ve bekleme ekranı, süre, kopup geri dönme.
4. İnternete koy. Hizmet bu aşamada ücret ve sınırları araştırılıp kullanıcıyla seçilir; hesabı kullanıcı açar.

## Test

- `oyunSurucu.js` için `node --test`: her kare türü, sıra dışı ve geçersiz istekler, süre dolması, iflas, kazanma.
- İki tarayıcı sekmesiyle baştan sona oyun; iki ekranın durumu aynı mı.
- Sekmeyi kapatıp geri dönme.
