# Rize Turu: proje devir belgesi

Business Tour tarzı (Monopoly benzeri), **Rize temalı bir PC masa oyunu**. Three.js + Vite ile çalışıyor, modeller Blender'da Python betikleriyle üretiliyor.
Son güncelleme: 2026-12-28. Proje git deposu değil. Proje kökü bu dosyanın bulunduğu klasördür (`rize-deneme`); kullanıcı projeyi masaüstündeki `rizepoly` klasöründe tutmayı seçti.

Kullanıcıyla **Türkçe, samimi ve teknik olmayan bir dille** konuş.

## Şu anki durum

Bu hâlâ bir **görsel deneme**; oyun kuralları yok.

Çalışanlar:
- 32 karelik tahta, 4 oyuncu (Fadime, Temel, Dursun, İdris), sıra, zar atma ve piyonun yürümesi.
- Mülk evine tıklayınca seviye değişmesi: arsa → 1 ev → 2 ev → konak → simge yapı (sadece gösterim, ücretsiz).
- Üç hava: yağmurlu gece, gün batımı, sisli sabah. "Sade görünüm" düğmesi (varsayılan açık).
- Tekerlekle farenin olduğu yere yaklaşma (en fazla ~5 kat), sol tuşla sürükleme, Esc ile tüm tahtaya dönüş. Zar atınca da tüm tahtaya döner.

Olmayanlar: satın alma, kira, para hareketi, şans/vergi/festival gibi karelerin etkisi, iflas ve kazanma, menü, ses, yapay zekâ rakip, çevrim içi oyun, kayıt. Ekrandaki "500 BİN" ve mülk sayıları sabit.

## Hedef

Kullanıcının istediği: Business Tour'un Rize'ye uyarlanmış hali, görsel kalite **REPLACED** oyununun piksel/ışık sanatı ayarında, bakış açısı ve tahta düzeni **Business Tour** gibi.

Sıradaki olası işler (kullanıcı henüz hiçbirini onaylamadı, önce sor):
1. Eski kalan modelleri yenilemek: araba, dolmuş, kamyon, tekneler, martılar, minik insanlar.
2. Oyun kuralları. Hangi kuralların olacağı hiç konuşulmadı, varsayma.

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
npm run dev
```

Adres: http://localhost:5199/ (port sabit). Derleme denetimi: `npm run build` (`dist/` çıktısı saklanmıyor).

## Dosyalar

| Yer | Ne |
|---|---|
| `index.html` | Güncel oyun, `src/v3/main.js` dosyasını açar |
| `src/v3/main.js` | Tahta, oyuncular, zar, kamera ve gezinme, havalar (`H`), malzemeler (`M`), model yükleme, ana döngü (`ciz`) |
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
