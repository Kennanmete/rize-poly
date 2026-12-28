# Çevrim İçi Oda Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 2-4 kişi kendi bilgisayarından aynı odada bir Rize Turu oyununu baştan sona oynasın.

**Architecture:** Kurallar `oyunMotoru.js`'te kalır. Sıra akışı ekransız bir sürücüye (`oyunSurucu.js`) taşınır: komut alır, olay listesi ve bekleyen kararı üretir. Ekran olayları oynatır; sürücü tek ekranda tarayıcıda, odada Node sunucusunda çalışır.

**Tech Stack:** JavaScript ES modülleri, Vite, three.js, Node 26 (`node --test`), `ws`.

**Spec:** `docs/superpowers/specs/2026-12-28-cevrim-ici-oda-design.md`

## Global Constraints

- Yalnız bilgisayar. Görünüm ve animasyonlar bugünkü gibi kalır.
- Oyun kuralları ve sayıları değişmez.
- 2-4 oyuncu, bot yok. Başlayan oyuncu rastgele; sıra karakter numarasına göre döner.
- Oda kodu 5 harf, `ABCDEFGHJKLMNPRSTUVYZ` içinden.
- Karar süresi 30 sn. Süre dolunca: zar kendiliğinden atılır, satın alma/yükseltme/devralma pas, festival atlanır, havalimanında normal zar.
- Boş oda 10 dk sonra silinir. Hesap, şifre, e-posta yok.
- Proje git deposu değil: commit adımı yok; her görev sonunda `npm test` ve `npm run build` geçmeli.
- Yeni bağımlılık yalnız `ws`.
- Arayüz metinleri Türkçe.

## Review Focus

1. Çift tıklama ya da süre dolduktan sonra gelen eski komut: reddedilir, para iki kez kesilmez (Görev 2).
2. Sırası olmayanın ya da uydurma değer gönderenin komutu (parası yetmeyen seviye, başkasının karesine festival, bulunduğu kareye uçuş): reddedilir, durum değişmez (Görev 2-3).
3. Arkadaş sekmeyi arkaya atar ve animasyon donar: oyun 10 sn sonra devam eder, sekme dönünce güncel durum doğrudan çizilir (Görev 5, 7).
4. Sırası gelen oyuncu karar verirken kopar: oyun devam eder (Görev 5).
5. Aynı kişi ikinci sekmeden girer: yeni bağlantı koltuğu alır, eskisi kapatılır (Görev 5).

---

### Görev 1: Yedek, ortak veri, motorun durum alışverişi

**Files:**
- Create: `yedek/oda-oncesi/` (`src/v3` ve `index.html` kopyası), `src/v3/kareler.js`, `test/motor.test.js`
- Modify: `src/v3/tahtaVeri.js` (`KARELER`'i `kareler.js`'ten alıp yeniden dışa aktarır), `src/v3/oyunMotoru.js`, `package.json` (`"test": "node --test"`)

**Interfaces (Produces):**
- `kareler.js`: `export const KARELER`, `export const OY` (`main.js:29`'daki liste; `main.js` buradan alır). `three` içe aktarmaz.
- `oyunMotoruOlustur({ OY, KARELER, rastgele = Math.random })`
- `sifirla({ katilanlar = [0,1,2,3], ilk = katilanlar[0] } = {})`: oyuncu `id` = karakter numarası. Katılmayan: `yok: true, iflas: true, para: 0`. `aktifOyuncu = ilk`. `bot` her zaman `false`.
- `durumAl(): { oyuncular, mulkler, festival, aktifOyuncu, turSayisi, kazanan }` (derin kopya), `durumYukle(durum): void`

- [ ] **Step 1:** Yedeği al.
- [ ] **Step 2: Testleri yaz**

```js
test('katılmayanlar oyunda sayılmaz', () => {
  const m = yeniMotor(); m.sifirla({ katilanlar: [1, 3], ilk: 3 });
  assert.equal(m.aktifOyuncu, 3);
  assert.equal(m.oyuncular[0].yok, true);
  assert.equal(m.kazananKontrol(), null);
  assert.equal(m.siradakiOyuncu(), 1);
});
test('durum başka motora aynen geçer', () => {
  const a = yeniMotor(); a.satinAl(0, 1, 2);
  const b = yeniMotor(); b.durumYukle(a.durumAl());
  assert.deepEqual(b.durumAl(), a.durumAl());
  assert.equal(b.kiraHesapla(1), a.kiraHesapla(1));
});
test('zar verilen rastgelelikten gelir', () => {
  assert.deepEqual(yeniMotor({ rastgele: () => 0 }).zarAt(), { d1: 1, d2: 1, toplam: 2, cift: true });
});
```
- [ ] **Step 3:** `npm test` → FAIL.
- [ ] **Step 4:** Uygula. `karistir` ve `zarAt` `rastgele` kullanır.
- [ ] **Step 5:** `npm test` → PASS, `npm run build` hatasız, oyun `npm run dev` ile eskisi gibi açılır.

### Görev 2: Sürücü: sıra, zar, yürüme, orman

**Files:** Create: `src/v3/oyunSurucu.js`, `test/surucu.test.js`

**Interfaces (Produces):**
- `surucuOlustur({ motor })` →
  - `basla({ katilanlar, ilk }): Olay[]`
  - `komut(oyuncuId, { no, tip, deger, guc }): { tamam, olaylar, hata }`
  - `sureDoldu(): Olay[]`
  - `get bekleyen(): { no, oyuncuId, tip, ...ek } | null`
  - `durum(): { ...motor.durumAl(), bekleyen }`
- `tip`: `'zar' | 'orman' | 'ucus' | 'festival' | 'satinAl' | 'yukselt' | 'devral'`. `no` her yeni kararda artar.
- `deger`: orman `'zar'|'ode'|'kart'`; ucus `kareId|'zar'`; festival `kareId|null`; satinAl/yukselt `hedefSeviye|null`; devral `boolean`; zar yok (`guc` 0..1).
- `Olay` (`tip` alanıyla): `tur{oyuncuId}`, `zar{oyuncuId,d1,d2,cift,guc,ormanModu}`, `yuru{oyuncuId,nereden,adim}`, `ucus{oyuncuId,nereden,hedef}`, `para{oyuncuId,tutar,sebep}`, `satis{oyuncuId,kareId,ad,deger}`, `yapi{oyuncuId,kareId,seviye,islem:'al'|'yukselt'|'devral',bedel,eskiSahip}`, `festival{oyuncuId,kare,carpan}`, `sans{oyuncuId,kart}`, `orman{oyuncuId,sebep}`, `iflas{oyuncuId}`, `bitti{kazanan}`
- `sebep`: `'gecis'|'inis'|'vergi'|'kira'|'sans'|'orman'`

Kaynak davranış: `oyunAkisi.js` içindeki `zarSonucunuIsle`, `turBaslat`, `turuBitir`. Aynen taşınır.

- [ ] **Step 1: Testleri yaz** (`zarlar(...)` yardımcısı `rastgele`'yi sıralı zar değerlerine çevirir)

```js
test('normal zar yürütür ve sırayı geçirir', () => {
  const s = kur(zarlar([1,2])); const r = s.komut(0, zarKomutu(s));
  assert.ok(r.olaylar.some(o => o.tip === 'yuru' && o.adim === 3));
});
test('çift atan tekrar oynar', /* [2,2] sonrası karar çözülünce bekleyen.oyuncuId === 0 */);
test('üçüncü çift ormana gönderir', /* 'orman' olayı, yuru yok, sıra 1'de */);
test('başlangıçtan geçmek 200, üstüne inmek 300', /* para olayı sebep 'gecis' / 'inis' */);
test('ormanda üç başarısız denemede 100 ödenip yürünür', /* para{-100,'orman'} + yuru */);
test('ormandan zarla çıkan ekstra tur almaz', /* bekleyen.oyuncuId sıradaki */);
test('eski no ile gelen komut reddedilir', () => {
  const s = kur(zarlar([1,2])); const k = zarKomutu(s); s.komut(0, k);
  const once = JSON.stringify(s.durum()); const r = s.komut(0, k);
  assert.equal(r.tamam, false); assert.equal(JSON.stringify(s.durum()), once);
});
test('sırası olmayanın komutu reddedilir', /* s.komut(1, zarKomutu(s)).tamam === false */);
test('sureDoldu zar kararında zarı atar', /* olaylar 'zar' içerir, guc 0 */);
```
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Uygula. Kare etkisi şimdilik yalnız sırayı bitirir.
- [ ] **Step 4:** `npm test` → PASS.

### Görev 3: Sürücü: kare etkileri ve kazanma

**Files:** Modify: `src/v3/oyunSurucu.js`, `test/surucu.test.js`

**Interfaces:** Consumes Görev 2. `bekleyen` ekleri: satinAl/yukselt `{kareId, secenekler}`; devral `{kareId, bedel, sahip, seviye}`; festival `{uygunMulkler}`.

Kaynak davranış: `oyunAkisi.js` `kareInisCoz` (satır 449-865), aynen: şans zinciri derinliği 2; `git` kartında hedef bulunulan kareyse zincir yok; orman kartı/karesi ekstra turu siler; havalimanı `ucakHazir` yapar; kiradan sonra devralma yalnız iflas yok, kazanan yok, `satinAlinabilirMi` ise; her değişiklikten sonra kazanma denetimi.

- [ ] **Step 1: Testleri yaz** (durum `motor.durumYukle` ile kurulur)

```js
test('sahipsiz mülk: karar, ödeme, yapi olayı', /* bekleyen.tip 'satinAl'; yapi{islem:'al'}; para motorla aynı */);
test('parası yetmeyen seviye reddedilir, durum aynı kalır');
test('pas geçince mülk sahipsiz kalır');
test('kira ödenir, ardından devralma sorulur', /* para{'kira'} iki oyuncu; bekleyen.tip 'devral' */);
test('oteli olan kare devralmaya sorulmaz');
test('kiraya yetmeyen: satış, sonra iflas, kalan kazanır', /* satis, iflas, bitti; bekleyen null */);
test('vergi karesi vergiHesapla kadar keser');
test('festivalde yalnız kendi mülkü seçilir', /* başkasınınki tamam:false */);
test('havalimanında sonraki tur uçuş sorulur; bulunduğu kareye uçuş reddedilir');
test("uçuşta 'zar' ve süre dolması normal zar atar");
test('şans geri adım kartı inilen karenin etkisini uygular');
test('üçüncü renk tekeli oyunu bitirir', /* bitti, sebep '3 Renk Tekeli!' */);
test("süre dolunca satinAl/yukselt pas, devral false, festival null, orman 'zar'");
test('rastgele komutlarla 500 oyun takılmadan biter', /* her adımda bekleyen ya da kazanan var */);
```
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Uygula.
- [ ] **Step 4:** `npm test` → PASS.

### Görev 4: Ekran olay oynatıcısı (tek ekranda)

**Files:**
- Create: `src/v3/baglanti.js`, `src/v3/oynatici.js`, `src/v3/karar.js`
- Modify: `src/v3/oyunAkisi.js` (yalnız bu üçünü bağlar), `src/v3/main.js` (yalnız gerekirse)

**Interfaces (Produces):**
- `yerelBaglanti({ KARELER, OY, katilanlar }) → { gonder(komut), dinle(cb), benimMi(oyuncuId) }`; `cb({ olaylar, durum })`. Tek ekranda `benimMi` hep `true`, `katilanlar` dördü.
- `oynatici.oynat(olaylar): Promise<void>`, `oynatici.atla(durum): void` (animasyonsuz çizim: piyonlar, binalar, festival, HUD)
- `karar.goster(bekleyen, gonder)`, `karar.kapat()`
- `oyunAkisiKur` dönüş alanları aynı kalır: `motor, ui, uiModuAyarla, yeniOyun, hizDegistir, zarTikla, kareTikla, kareSecilebilirMi, guncelle, hizCarpan, mesgul, secimModu`

Kurallar:
- `motor` ekranda yalnız aynadır: oynatma bitince `durumYukle(durum)`; kural fonksiyonu yalnız okumak için çağrılır.
- Kararlar beklenmez (`await` zinciri yok): pencere açılır, cevap `gonder` ile gider; yeni durum gelince `karar.kapat()`. `aksiyonKapat` sözü çözmediği için bu gerekli.
- Kendi satın aldığın yapıda para animasyonu karar kartında oynar (`bina.ode`); başkasınınkinde `yapi` olayında `bina.ode(kareId, bedel, ses, () => {}, teslim)` oynatılır, sonra `bina.kur`.
- Para sayıları yalnız `para` olaylarından uçurulur (yürüyüş içindeki `GECIS_ODULU` uçurması kaldırılır).
- `yok` oyuncunun piyonu ve HUD paneli gizlenir.
- Şans kartı karar değil olaydır: `sans` olayında herkeste görünür, "Tamam" ile ya da bugünkü gibi kendiliğinden kapanır (`sansKartiGoster`).

- [ ] **Step 1:** `oynatici.js`: animasyon kodu (`adimHazirla`, `adimYurut`, `ucusYurut`, `guncelle`, `binaSenkronize`, `hudYenile`) `oyunAkisi.js`'ten taşınır.
- [ ] **Step 2:** `karar.js`: pencereler (`binaAksiyonGoster`, `aksiyonGoster`, seçim şeridi) taşınır.
- [ ] **Step 3:** `baglanti.js` ve `oyunAkisi.js`; botla ilgili ekran dalları silinir.
- [ ] **Step 4: Tarayıcıda doğrula** (1300×890): zar ve güç hissi, yürüme, satın alma, yükseltme, kira, devralma, şans, orman, festival, uçuş, zafer, "Yeni Oyun". Konsolda hata yok; görünüm yedektekiyle aynı.

### Görev 5: Oda mantığı

**Files:** Create: `server/oda.js`, `test/oda.test.js`

**Interfaces (Produces):**
- `odaYoneticisi({ zaman = globalThis, rastgele = Math.random })` → `{ baglan(gonder, kapat) → { mesaj(obj), koptu() } }`
- İstemciden: `{t:'kur',ad}`, `{t:'katil',kod,ad}`, `{t:'geri',kod,anahtar}`, `{t:'karakter',id}`, `{t:'basla'}`, `{t:'komut',komut}`, `{t:'oynatildi',no}`, `{t:'yeniden'}`
- Sunucudan: `{t:'oda',kod,sen,anahtar,kurucu,oyuncular:[{koltuk,ad,karakter,bagli}],basladi}`, `{t:'olaylar',no,olaylar,durum,kalanMs}`, `{t:'hata',metin}`
- Süreler: karar `30000` (herkes `oynatildi` dedikten sonra başlar), onay beklemesi en çok `10000`, kopuk oyuncunun kararı `1500`, boş oda `600000`.
- Ad 1-16 karakter; koltuk en çok 4; karakter tekil; `basla` yalnız kurucudan, en az 2 bağlı ve karakteri seçmiş oyuncuyla; `ilk` rastgele.

- [ ] **Step 1: Testleri yaz** (sahte saat)

```js
test('kur + katıl: 5 harfli kod, ikisi de listede');
test('olmayan kod, dolu oda, başlamış oda: hata');
test('seçilmiş karakter ikinci kişiye verilmez');
test('kurucu olmayan ya da tek kişi başlatamaz');
test('komut yalnız o koltuğun karakteri için geçer', /* gelen komutta oyuncu kimliği yok, sunucu atar */);
test('onay gelmese de 10 sn sonra karar süresi başlar');
test('30 sn dolunca sureDoldu uygulanır, herkese olaylar gider');
test('karar sırasında kopanın yerine 1,5 sn sonra oynanır');
test('anahtarla dönen aynı koltuğu ve güncel durumu alır; eski bağlantı kapatılır');
test('kurucu çıkınca yetki sıradakine geçer');
test('boş oda 10 dk sonra silinir');
test("oyun bitince 'yeniden' yalnız kurucudan kabul edilir, aynı odada yeni oyun başlar");
test('bozuk mesaj (null, bilinmeyen t, eksik alan) hata döndürür, fırlatmaz');
```
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Uygula (`crypto.randomUUID` ile anahtar).
- [ ] **Step 4:** `npm test` → PASS.

### Görev 6: WebSocket sunucusu

**Files:**
- Create: `server/sunucu.js`, `vite.config.js` (`server.proxy['/ws']` → `ws://localhost:5299`, `ws: true`), `test/sunucu.test.js`
- Modify: `package.json` (`ws` bağımlılığı; `"sunucu": "node server/sunucu.js"`)

**Interfaces (Produces):** `baslat({ port = process.env.PORT ?? 5299 }) → Promise<{ port, kapat() }>`; `/ws` yolunda WebSocket, diğer yollarda `dist/`. Mesaj sınırı 4 KB.

- [ ] **Step 1: Testleri yaz**

```js
test('iki gerçek bağlantı oda kurup oyunu başlatır');
test('JSON olmayan mesaj sunucuyu düşürmez');
test("dist dışına çıkan yol ('/..%2f..%2fpackage.json') 404 verir");
```
- [ ] **Step 2:** `npm install ws`; `npm test` → FAIL.
- [ ] **Step 3:** Uygula (`node:http` + `ws`).
- [ ] **Step 4:** `npm test` → PASS.

### Görev 7: Giriş, bekleme ekranı, uzak bağlantı

**Files:** Create: `src/v3/lobi.js`; Modify: `src/v3/baglanti.js`, `src/v3/oyunAkisi.js`, `index.html` (lobi stili, mevcut pencere stiliyle)

**Interfaces:**
- Consumes: Görev 5 mesajları, Görev 4 `oynatici`/`karar`.
- `uzakBaglanti({ url }) → { gonder, dinle, benimMi, lobi(mesaj), odaDinle(cb) }`
- `lobiGoster({ baglanti, OY }): Promise<void>` (oyun başlayınca çözülür)

Kurallar: ad → "Oda kur" ya da kod → karakter → "Başlat" (yalnız kurucu). Karar pencereleri, zar düğmesi ve Space yalnız `benimMi` iken. Kalan süre ekranda sayılır. Hız düğmesi gizli; "Yeni Oyun" yalnız kurucuda (`yeniden`). `document.hidden` iken ya da birden fazla paket birikince `oynatici.atla` + hemen `oynatildi`. `?tek=1` eski tek ekran modunu açar.

- [ ] **Step 1:** Uygula.
- [ ] **Step 2: İki sekmeyle doğrula:** `npm run sunucu` ve `npm run dev`; oyun sonuna kadar oynanır, iki ekranda para, mülk, sıra aynı; diğer sekmede karar düğmesi çıkmaz; arkadaki sekme öne gelince güncel.

### Görev 8: Kopup geri dönme

**Files:** Modify: `src/v3/baglanti.js`, `src/v3/lobi.js`

Kurallar: `{kod, anahtar}` `sessionStorage`'da (iki sekme iki ayrı oyuncu olabilsin); yenileyince kendiliğinden `geri`; kopunca artan aralıkla yeniden bağlanır ve "Bağlantı koptu" yazar; oda silinmişse giriş ekranı. Sekmeyi kapatan arkadaş için linke `#oda=KOD` eklenir ve anahtar ayrıca `localStorage`'da koda göre saklanır.

- [ ] **Step 1:** Uygula.
- [ ] **Step 2: Doğrula:** yenile, sekmeyi kapat-aç, sunucuyu durdur-başlat (giriş ekranına düşer).
- [ ] **Step 3:** `AGENTS.md`'ye oda modunu, komutları ve dosyaları yaz.

### Görev 9: İnternete koyma

- [ ] **Step 1:** WebSocket destekleyen barındırma seçeneklerinin güncel ücret ve sınırlarını araştır (dosya boyutu ve uyuma davranışı dahil), kullanıcıya seçtir. Hesabı kullanıcı açar.
- [ ] **Step 2:** `npm run build` yerelde; `dist/`, `server/`, `src/v3/{kareler,oyunMotoru,oyunSurucu}.js`, `package.json` yüklenir (`pixelfx` yalnız derlemede gerekir).
- [ ] **Step 3:** Yayınlamadan önce kullanıcıdan onay al; sonra iki ayrı bilgisayardan bir oyun oynat.
