# RizePOLY — Gerçek Karakter (Hibrit Piyon) Üretim Rehberi

Bu rehber, **Koto** karakterinde mükemmelleştirilen hibrit üretim hattını (pipeline) kalıcı olarak belgeler. **Anıl abi** ve ileride eklenecek tüm gerçek karakterler bu adımlarla sıfır deneme-yanılma ile aynı kalitede oyuna eklenebilir.

---

## 1. Sanat & Teknik Mimari Özeti (Neden Bu Yöntem?)
- **Gövde:** Yüksek çözünürlüklü pixel-art / Potion Craft uyumlu ince-uzun tam boy karakter gövdesi (`168 × 486` px, `piyon.png`).
- **Kafa:** Gerçek kişinin net kesilmiş yüz fotoğrafı (`yuz.png`, yüksek çözünürlük, şeffaf arka plan). `kotoYuz.js` ile hafif silindirik kavisli 3D düzleme oturtulur, çene altı yumuşak AO gölgesi ve linear-space sıcak ten rengiyle gerçekçi göz kırpma (`kotoBlink`) shader'ı uygulanır.
- **Portre:** HUD/karakter seçim ekranı için sanat tarzına uyumlu kare portre (`portre.png`).
- **Animasyonlar (Hibrit Pose-Swap + İskelet):**
  - Yürüyüş, zıplama, nefes alma ve kafa çevirme `kotoIskelet.js` (Three.js `SkinnedMesh`) ile yapılır.
  - Özel idle animasyonlar (ör. Koto'da **tespih sallama** ve **telefona bakma**) `264 × 486` genişletilmiş tuvalde **2'şer karelik sprite seti** (`poz_<ad>_1.png`, `poz_<ad>_2.png`) olarak `piyon.png` üzerine bindirilir.

---

## 2. Karakter Klasörü Dosya Yapısı
Her karakter için `src/v3/<karakter_adi>/` altında şu dosyalar bulunur (örnek: `src/v3/koto/`):

| Dosya | Boyut | Açıklama |
|---|---|---|
| `piyon.png` | `168 × 486` RGBA | Ana gövde (NearestFilter, `SRGBColorSpace`). Ayaklar `y ≈ 483` hizasında. |
| `yuz.png` | Yüksek çöz. RGBA (ör. `1221 × 1288`) | Gerçek yüz (saç + çene temiz kesilmiş, LinearFilter + mipmap). |
| `portre.png` | Kare RGBA | HUD ve karakter seçici portresi. |
| `poz_<ad>_1.png` | `264 × 486` RGBA | Özel animasyon 1. kare (`piyon.png` ortalanmış: `x = 48..216`). |
| `poz_<ad>_2.png` | `264 × 486` RGBA | Özel animasyon 2. kare (`piyon.png` ile **%100 aynı gövde & kıyafet rengi!**). |

---

## 3. Adım Adım Yeni Karakter (Örn: Anıl Abi) Üretimi

### Adım 1 — Fotoğraf & Gövde Hazırlığı
1. Gerçek kişinin önden, doğal ışıklı, net yüz fotoğrafından `yuz.png` kesilir (şeffaf arka plan).
2. Aynı kıyafet/stil referansıyla düz arka planda (magenta `#FF00FF` önerilir) tam boy dikey gövde (`piyon.png`, `168 × 486`) ve portre (`portre.png`) üretilir.
3. `yuz.png` üzerindeki sol/sağ göz bebekleri ve göz kapağı `y` koordinatları ölçülüp yüz shader'ındaki `dxL`, `dxR`, `topY`, `botY` değerlerine girilir.

### Adım 2 — Özel Idle Pozları Üretme & `piyon.png`'ye Kaynaştırma
- Referans script: `sanat/koto_poz_kes.py`
- **Altın Kurallar (Koto'da öğrenilen kritik hataları önler):**
  1. **Sadece hareket eden kolu/aksesuarı al, ana gövdeyi `piyon.png`'den koru:** Poz görselinin tamamını kullanmak yerine `piyon.png` taban alınır; sadece hareket eden kol/el/aksesuar bölgesi poz görselinden kesilip yerleştirilir. Böylece kıyafet rengi ve dokusu animasyon sırasında **ASLA değişmez / titremez!**
  2. **Kıyafet renk kalibrasyonu (`match_jacket_color`):** Kesilen kolun RGB ortalama & standart sapması `piyon.png` kıyafetine kalibre edilir; ten rengi ve aksesuarlar (tespih, telefon ekranı vb.) `keep_raw` maskesiyle korunur.
  3. **Ayak-bacak ekseni hizalama:** Poz görüntüsü `piyon.png`'nin alt bacak merkezi ve taban çizgisine (`ref_bot`) piksel piksel hizalanır.
  4. **Çizgi-film kafayı temizle:** Gerçek `yuz.png` ayrı 3D `Face` mesh'inde durduğu için poz tuvalinin üst kafa alanı (`yy < 84`) şeffaf yapılır (boyun kalır).
  5. **Yavaş ve doğal tempo:** Poz geçiş hızları gerçek insan temposunda tutulur, tespih/aksesuar sallarken kafa sallanmaz.

### Adım 3 — İskelet & 3D Bağlantı Noktaları
- `src/v3/kotoIskelet.js`:
  - `168 × 486` atlas koordinatlarına göre `pelvis`, `chest`, `head`, `shoulder/elbow/wrist`, `hip/knee/ankle` kemikleri.
  - Her kolun kendi gerçek pikselleri kullanılır (`mirror = false`), omuz arkasında gizli dairesel dolgu vardır (kol kalkınca boşluk açılmaz).
  - Tüm 32 karede karakter **asla arkasını dönmez** (`piyonYonu.js` 4 ön duruş açısı).
- `src/v3/kotoYuz.js`:
  - Göz kırpma rengi **linear space**'te tanımlanır (`vec3(0.34, 0.16, 0.10)` gibi — sRGB patlayıp beyaz olmaması için!).
  - `head.quaternion.premultiply(turn)` ile gövde `yaw`'ı geri alınır, böylece 4 köşede de göz çizgisi yatay kalır.
- Yeni karakter eklerken `kotoIskelet.js` ve `kotoYuz.js` ortak parametrik `karakterIskeleti(config)` / `karakterYuzu(config)` yapısına genelleştirilebilir.

### Adım 4 — Doğrulama Testleri
- `npm.cmd test` içinde karakter rig & hizalama testleri hazır:
  - Ağırlık normalizasyonu, ayakların yere basması, çenenin boynun önünde kalması, 4 kadranda yatay göz çizgisi, pose-swap ve blink kontrolü.
- F2 test menüsünden animasyonlar canlı tetiklenip kontrol edilebilir.
