# Rize Turu: proje devir belgesi

Business Tour tarzı (Monopoly benzeri), **Rize temalı bir PC masa oyunu**. Three.js + Vite ile çalışıyor, modeller Blender'da Python betikleriyle üretiliyor.
Son güncelleme: 2026-12-28. Proje yerel bir git deposu; oda modu `oda` dalında geliştirildi. Proje kökü bu dosyanın bulunduğu klasördür (`rize-deneme`); kullanıcı projeyi masaüstündeki `rizepoly` klasöründe tutmayı seçti.

Kullanıcıyla **Türkçe, samimi ve teknik olmayan bir dille** konuş.

## Şu anki durum

Görsel denemenin üstüne **oyun kuralları** ve **çevrim içi oda modu** eklendi.

Çalışanlar:
- 32 karelik tahta ve oyun: zar, yürüme, satın alma/yükseltme/devralma, kira, vergi, şans, festival, havalimanı, orman, iflas ve kazanma. Kurallar `src/v3/oyunMotoru.js` içinde.
- Oda modu (aşağıda): 2-4 kişi, herkes kendi bilgisayarından. Odada bot yok.
- Üç hava: yağmurlu gece, gün batımı, sisli sabah. "Sade görünüm" düğmesi (varsayılan açık). Ses (kapatılabilir).
- Tekerlekle farenin olduğu yere yaklaşma (en fazla ~5 kat), sol tuşla sürükleme, Esc ile tüm tahtaya dönüş. Zar atınca da tüm tahtaya döner.

Olmayanlar: yapay zekâ rakip, hesap, oyun kaydı (sunucu kapanınca odalar silinir), telefon görünümü.

## Oda modu

- Sayfa giriş ekranıyla açılır: ad yaz, oda kur ya da 5 harfli kodla katıl, karakter seç; odayı kuran başlatır. Adresin sonuna `?tek=1` eklenirse tek ekranda 4 oyuncu oynanır.
- Sıra akışını sunucu işletir. Karar süresi 30 sn; dolunca zar kendiliğinden atılır, satın alma/yükseltme/devralma pas geçilir, festival atlanır, havalimanında normal zar atılır. Sırası gelen oyuncunun bağlantısı kopuksa 30 sn beklenmez: 1,5 sn sonra aynı kurallarla onun yerine oynanır. Boş oda 10 dk sonra silinir.
- Sayfayı yenileyen koltuğuna kendiliğinden döner (`sessionStorage`, sekmeye özel).
- Sekmeyi kapatan, `#oda=KOD` linkiyle ya da kodu yazarak **Yerine dön** düğmesine basar (`localStorage`, oda koduna göre). Bu anahtar kendiliğinden kullanılmaz; ikinci sekme koltuğu kazara kapmasın. Aynı tarayıcıda iki kişi oynarsa düğme en son oturan kişinin koltuğunu verir.
- Koltuk başka sekmede açılırsa eski sekme geri bağlanmaz.
- Bağlantı kopunca "Bağlantı koptu" yazar, artan aralıkla (1-10 sn) yeniden dener. Oda silinmişse giriş ekranı açılır.

## Hedef

Kullanıcının istediği: Business Tour'un Rize'ye uyarlanmış hali, görsel kalite **REPLACED** oyununun piksel/ışık sanatı ayarında, bakış açısı ve tahta düzeni **Business Tour** gibi.

Sıradaki olası işler (kullanıcı henüz hiçbirini onaylamadı, önce sor):
1. Eski kalan modelleri yenilemek: araba, dolmuş, kamyon, tekneler, martılar, minik insanlar.
2. Oda sunucusunu internete koymak (arkadaşlar başka evden girebilsin).

## Kullanıcının kararları

- **Araç:** three.js + Blender (Unity değil).
- **Platform:** önce sadece bilgisayar. Telefon şimdilik yok, ona vakit harcama.
- **Ana fikir:** "etraf canlı ve zengin, ortada sakin oyun masası". Tahtanın ortası boş ve sade kalır; ayrıntı tahtanın dışına gider.
- **Tahtadaki evler** küçük ve sade, çatıları sahibinin renginde. Büyük ve ayrıntılı olanları göz yorduğu için küçültüldü.
- **Çevre:** kararlar geliştiriciye bırakıldı, sadelik gerekmiyor. İki şart var: göz yormasın, akıcı olsun.
- **Gerçeğe uygunluk:** arabalar insanların içinden geçmesin, şelale yolun ortasından akmasın, nesneler iç içe girmesin.
- **Modeller:** her model Blender'da ayrıntılı ve REPLACED tarzında olsun. Üstüne piksel deseni sürülmüş top gibi ağaç, çimen ve çay tarlalarını "iğrenç ve kalitesiz" buldu; şimdiki dal dal, yaprak yaprak modelleri yakından çok beğendi.
- **Uzak görünüm:** bulanık istemiyor. Odak bulanıklığı ve ağır sis koyma. Bugünkü keskin hali beğendi ("şu an her şey güzel").

## Çalıştırma

```powershell
npm install
npm run sunucu   # oda sunucusu, http://localhost:5299 (PORT ile değişir)
npm run dev      # geliştirme, http://localhost:5199 (port sabit)
npm test         # kurallar, sürücü, oda, sunucu ve bağlantı testleri
```

Geliştirirken ikisi birden çalışmalı: `dev`, `/ws` bağlantısını 5299'daki sunucuya aktarır. Yayın için `npm run build` sonrası yalnız `npm run sunucu` yeter; `dist/` klasörünü de o sunar (`dist/` depoda saklanmıyor).

## Dosyalar

| Yer | Ne |
|---|---|
| `index.html` | Güncel oyun, `src/v3/main.js` dosyasını açar |
| `src/v3/main.js` | Tahta, oyuncular, zar, kamera ve gezinme, havalar (`H`), malzemeler (`M`), model yükleme, ana döngü (`ciz`) |
| `src/v3/oyunMotoru.js`, `kareler.js` | Kurallar ve kare bilgileri (ekransız; sunucu da kullanır) |
| `src/v3/oyunSurucu.js` | Sıra akışı: komut alır, olay listesi ve bekleyen kararı üretir |
| `src/v3/oyunAkisi.js`, `oynatici.js`, `karar.js`, `oyunUi.js` | Ekran: bağlantıyı bağlar, olayları oynatır, karar pencereleri |
| `src/v3/baglanti.js`, `lobi.js` | Tek ekran / oda bağlantısı, yeniden bağlanma; giriş ve bekleme ekranı |
| `server/oda.js`, `server/sunucu.js` | Odalar, koltuklar, süreler; WebSocket (`/ws`) ve `dist/` sunumu |
| `test/*.test.js` | `npm test` |
| `src/v3/dunya.js` | Tahtanın dışı: arazi, yol, dere, köy, bitki dağılımı, araçlar, insanlar, hayvanlar |
| `src/v3/doga.js` | Bitki kartları (tek resimden çok sayıda çizim) ve zemin dokuları |
| `src/v3/sinema.js` | Görüntü işleme: ışık, sis, parlama, keskinleştirme, kenar çizgisi, renk |
| `src/v3/bitki.json` | Bitki resimlerinin yerleri (`atlas.py` üretir) |
| `public/models/*.glb` | Modeller. Çevre yapıları `zengin.glb` (~25 MB), diğerleri tahta ve eşya parçaları |
| `public/doku`, `public/karakter` | Dokular ve karakter kareleri |
| `sanat/*.py` | Modelleri ve dokuları üreten betikler; `sanat/cikti` ara çıktılar |

Satırlar çok uzun ve sıkışık; adlar Türkçe kısaltmalar. Düzenlerken küçük, hedefli değişiklik yap.

**Yedekler** (eskiden yeniye, silmeden önce kullanıcıya sor): `eski.html` + `src/eski`, `sahne2.html` + `src/v2`, sonra `src/v3-onceki`, `v3-canli`, `v3-buyuk-evler`, `v3-dolu-orta`, `v3-bos-orta`, `v3-canli-cevre`, `v3-gercekci-cevre`, `v3-top-agaclar` (gerçek yapraklı bitkilerden önceki hal). Yedekler sadece kodu tutar, `public` ortaktır. Büyük bir görsel değişiklikten önce `src/v3` klasörünü yeni bir adla kopyala.

## Modelleri yeniden üretme

Blender 5.3, NVIDIA ekran kartıyla Cycles. Atlas için Python'da `numpy` ve `Pillow` gerekir. Komutlar proje kökünden, Git Bash ile:

```bash
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"
# Bitkiler (adlar isteğe bağlı süzgeç, ör. cay,cimen), sonra tek resimde topla
"$B" -b --factory-startup --python sanat/bitki.py -- "$PWD/sanat/cikti" cay,cimen
python sanat/atlas.py
# Çevredeki bütün yapılar (~30 sn)
"$B" -b --factory-startup --python sanat/zengin.py -- "$PWD/public/models/zengin.glb"
```

- `zengin.py` girdi olarak `public/models` içindeki diğer `.glb` dosyalarını okur, onları silme.
- `zemin.py` zemin dokularını çizer; oyundaki `public/doku/z_*.png` dosyaları bunların 512×512'ye küçültülmüş hali. Küçültme elle yapıldı, betiği yok.
- `zengin.glb` içindeki nesneler `Z_<ad>`, malzemeler `z:<ad>` diye adlandırılır.

## Teknik notlar

- **Kamera:** 45° dönük, eğim .615 radyan, görüş açısı 16. Bitki resimleri tam bu eğimden çekildi; açı değişirse bitkilerin yeniden çekilmesi gerekir.
- **Yaklaşma** kamerayı oynatmaz, `camera.setViewOffset` ile görüntünün bir parçasını büyütür (`kam.g/gx/gy` hedef, `kam.k/cx/cy` anlık). Haritanın dışı bu yüzden hiç görünmez.
- **Ölçek:** çevrede yaklaşık .15 birim = 1 metre. Çevre konumları `dun(s, d)` ile verilir: s sağa, d uzağa.
- **Yer kapma:** çevreye nesne koyarken `tut`, `bos` ve `capi` ile yer ayrılır; iç içe girmeyi bunlar önler.
- **Çizim boyutu:** sahne ekrandan 1,5 kat büyük çizilir (`BUYUK`), yükseklik 1400 pikselle sınırlı, sonra keskinleştirilerek küçültülür. Kare süresi uzarsa `hiz` çözünürlüğü kendiliğinden düşürür.
- **Uzak görünüm ayarları** `sinema.js` içinde: `AYR` (yerel ışık-gölge), `CIZ` (kenar çizgisi), `kes` (keskinlik). Yaklaştıkça `uzk` ile söner. Göz yorarsa önce bunları kıs.
- **Deneme kapısı:** tarayıcı konsolunda `__d` (ör. `__d.hava('sabah')`, `__d.kam`, `__d.ciz`).

## Her görsel değişiklikten sonra

1. Tüm tahtaya ve yakına, üç havada da bak. Kullanıcının penceresi yaklaşık 1300×890.
2. Akıcılığı ölç. Son değerler (RTX 4060): 1280×860'ta ~11 ms, 1920×1080'de ~14,5 ms. 60 kare için 16,7 ms'nin altında kalmalı.
3. Titremeyi eski sürümle karşılaştır; parıldayan, titreşen ayrıntı göz yoruyor.
4. Nesnelerin iç içe girmediğine, zarın ve ev tıklamasının çalıştığına, konsolda hata olmadığına bak.

## Kaldığımız yer (2026-12-28)
- Oda sistemi `oda` dalında tamam (npm test 103/103). Sırada: arkadaşla deneme (PC + `cloudflared tunnel --url http://localhost:5299`), sonra sabit linkli barındırma.
- Yayından önce: kişi başı oda/bağlantı sınırı yok; `pixelfx` proje dışında (`../pixelfx`), bulutta derlenemez. Barındırma araştırması: `.superpowers/sdd/2026-12-28-cevrim-ici-oda/hosting.md`.
- Bilinen kusurlar: son 2-3 sn'de ya da arka sekmede satın alma kaybolabilir; vergiden iflasta mesaj yok; oda kuran yenilerse yöneticilik geçer; akıcılık ve ses gözle/kulakla denenmedi.
