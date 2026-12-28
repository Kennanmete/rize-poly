// Ekransız sıra sürücüsü: komut alır; olay listesi ve bekleyen kararı üretir (tarayıcıda da sunucuda da çalışır)

// Karar süresi dolunca verilen cevap ('zar' kararında değer okunmaz)
const SURE_DOLUNCA = { orman: 'zar', ucus: 'zar', satinAl: null, yukselt: null, devral: false, festival: null };

export function surucuOlustur({ motor }) {
  let bekleyen = null;
  let kararNo = 0; // yeni oyunda da sıfırlanmaz: eski oyunun geciken komutu tutmasın
  let olaylar = [];
  let devamCift = false; // karar beklerken: karar sonrası ekstra tur var mı

  const olay = (tip, alanlar) => olaylar.push({ tip, ...alanlar });
  const kararAc = (oyuncuId, tip, ek) => { bekleyen = { no: ++kararNo, oyuncuId, tip, ...ek }; };

  // Biriken olayları teslim eder
  function bosalt() {
    const liste = olaylar;
    olaylar = [];
    return liste;
  }

  function zaferKontrol() {
    const kazanan = motor.kazananKontrol();
    if (!kazanan) return false;
    bekleyen = null;
    olay('bitti', { kazanan: { ...kazanan } });
    return true;
  }

  function turBaslat() {
    if (zaferKontrol()) return;
    let o = motor.oyuncuGetir(motor.aktifOyuncu);
    while (o.iflas) o = motor.oyuncuGetir(motor.siradakiOyuncu());
    olay('tur', { oyuncuId: o.id });
    if (o.ucakHazir) kararAc(o.id, 'ucus');
    else if (o.ormanTur > 0) kararAc(o.id, 'orman', { kalanTur: o.ormanTur, mazeretKart: o.mazeretKart });
    else kararAc(o.id, 'zar');
  }

  function turuBitir(oyuncuId, ciftGeldi) {
    const o = motor.oyuncuGetir(oyuncuId);
    const ekstraTur = ciftGeldi && !o.iflas && o.ormanTur === 0 && !o.ucakHazir;
    // Kazanan varsa sıra değişmeden oyun biter
    if (!ekstraTur && !motor.kazananKontrol()) motor.siradakiOyuncu();
    turBaslat();
  }

  function paraOlaylari(oyuncuId, tutar, sebep, sonuc) {
    if (tutar) olay('para', { oyuncuId, tutar, sebep });
    for (const s of sonuc?.satilanlar ?? []) olay('satis', { oyuncuId, ...s });
    if (sonuc?.iflas) olay('iflas', { oyuncuId });
  }

  function odulOlayi(oyuncuId, h) {
    if (h.baslangicOdulu > 0) paraOlaylari(oyuncuId, h.baslangicOdulu, h.baslangicIndi ? 'inis' : 'gecis');
  }

  function yuru(oyuncuId, adim, ciftGeldi) {
    olay('yuru', { oyuncuId, nereden: motor.oyuncuGetir(oyuncuId).konum, adim });
    odulOlayi(oyuncuId, motor.hareketEt(oyuncuId, adim));
    kareInisCoz(oyuncuId, ciftGeldi);
  }

  function ucur(oyuncuId, hedef) {
    const h = motor.ucaklaUc(oyuncuId, hedef);
    olay('ucus', { oyuncuId, nereden: h.eskiKonum, hedef: h.yeniKonum });
    odulOlayi(oyuncuId, h);
    kareInisCoz(oyuncuId, false);
  }

  // Karar açar; kararın cevabı gelince sıra 'devamCift' ile bitirilir
  function sor(oyuncuId, tip, ciftGeldi, ek) {
    devamCift = ciftGeldi;
    kararAc(oyuncuId, tip, ek);
  }

  // İnilen karenin etkisi; her yol ya karar açar ya sırayı bitirir
  function kareInisCoz(oyuncuId, ciftGeldi, zincirDerinlik = 0) {
    const o = motor.oyuncuGetir(oyuncuId);
    if (o.iflas) return turuBitir(oyuncuId, false);

    const kareId = o.konum;
    const analiz = motor.kareInisAnaliz(oyuncuId, kareId);

    switch (analiz.aksiyon) {
      case 'orman':
        motor.ormanaGonder(oyuncuId);
        olay('orman', { oyuncuId, sebep: 'kare' });
        return turuBitir(oyuncuId, false);

      case 'vergi': {
        const v = motor.vergiOde(oyuncuId);
        paraOlaylari(oyuncuId, -v.tutar, 'vergi', v.paraSonuc);
        break;
      }

      case 'havalimani':
        motor.ucakHazirla(oyuncuId);
        break;

      case 'festival':
        if (analiz.uygunMulkler.length) {
          return sor(oyuncuId, 'festival', ciftGeldi, { uygunMulkler: analiz.uygunMulkler });
        }
        break;

      case 'sans':
        return sansCoz(oyuncuId, ciftGeldi, zincirDerinlik);

      case 'satin_al':
      case 'yukselt':
        if (analiz.secenekler.length) {
          const tip = analiz.aksiyon === 'satin_al' ? 'satinAl' : 'yukselt';
          return sor(oyuncuId, tip, ciftGeldi, { kareId, secenekler: analiz.secenekler });
        }
        break;

      case 'kira': {
        const k = motor.kiraOde(oyuncuId, kareId);
        paraOlaylari(oyuncuId, -k.gercekOdenen, 'kira', k.odeyenSonuc);
        paraOlaylari(k.sahip, k.gercekOdenen, 'kira', k.sahipSonuc);
        if (!o.iflas && !motor.kazananKontrol() && motor.satinAlinabilirMi(oyuncuId, kareId)) {
          return sor(oyuncuId, 'devral', ciftGeldi, {
            kareId, bedel: motor.satinAlmaBedeli(kareId), sahip: k.sahip, seviye: analiz.seviye,
          });
        }
        break;
      }
    }

    turuBitir(oyuncuId, ciftGeldi);
  }

  function sansCoz(oyuncuId, ciftGeldi, zincirDerinlik) {
    const kareId = motor.oyuncuGetir(oyuncuId).konum;
    const kart = motor.sansCek(oyuncuId);
    olay('sans', { oyuncuId, kart });
    const sonuc = motor.sansUygula(oyuncuId, kart);

    if (kart.tur === 'para') {
      paraOlaylari(oyuncuId, kart.tutar, 'sans', sonuc.paraSonuc);
    } else if (kart.tur === 'herkesten_al') {
      for (const od of sonuc.odemeler) paraOlaylari(od.oyuncuId, -od.tutar, 'sans', od.sonuc);
      paraOlaylari(oyuncuId, sonuc.toplamAlinan, 'sans', sonuc.paraSonuc);
    } else if (kart.tur === 'bakim') {
      paraOlaylari(oyuncuId, -sonuc.toplamBorc, 'sans', sonuc.paraSonuc);
    }
    if (zaferKontrol()) return;

    if (kart.tur === 'orman') {
      olay('orman', { oyuncuId, sebep: 'kart' });
      return turuBitir(oyuncuId, false);
    }

    const h = sonuc.hareketSonuc;
    let zincir = false;
    if (kart.tur === 'git') {
      olay('ucus', { oyuncuId, nereden: h.eskiKonum, hedef: h.yeniKonum });
      odulOlayi(oyuncuId, h);
      zincir = h.yeniKonum !== kareId;
    } else if (kart.tur === 'adim') {
      olay('yuru', { oyuncuId, nereden: h.eskiKonum, adim: kart.adim });
      odulOlayi(oyuncuId, h);
      zincir = true;
    }
    if (zincir && zincirDerinlik < 2) return kareInisCoz(oyuncuId, ciftGeldi, zincirDerinlik + 1);
    turuBitir(oyuncuId, ciftGeldi);
  }

  function zarAt(oyuncuId, guc, ormanModu) {
    const { d1, d2, toplam, cift } = motor.zarAt();
    olay('zar', { oyuncuId, d1, d2, cift, guc, ormanModu });

    if (ormanModu) {
      const res = motor.ormanZarDene(oyuncuId, { d1, d2 });
      if (!res.cikti) return turuBitir(oyuncuId, false);
      if (res.sebep === 'zorunlu_odeme') {
        paraOlaylari(oyuncuId, -res.odeme, 'orman', res.paraSonuc);
        if (motor.oyuncuGetir(oyuncuId).iflas) return turuBitir(oyuncuId, false);
      }
      olay('cikis', { oyuncuId, yol: res.sebep === 'cift' ? 'cift' : 'zorunlu' });
      return yuru(oyuncuId, toplam, false); // ormandan çıkan ekstra tur almaz
    }

    const o = motor.oyuncuGetir(oyuncuId);
    o.ciftSayac = cift ? (o.ciftSayac || 0) + 1 : 0;
    if (o.ciftSayac >= 3) {
      motor.ormanaGonder(oyuncuId);
      olay('orman', { oyuncuId, sebep: 'cift' });
      return turuBitir(oyuncuId, false);
    }
    yuru(oyuncuId, toplam, cift);
  }

  // Geçersiz değer için hata metni döner; o durumda hiçbir şey değişmez
  function uygula(karar, deger, guc) {
    const { oyuncuId, tip } = karar;
    if (tip === 'zar') return zarAt(oyuncuId, guc, false);

    if (tip === 'orman') {
      if (deger === 'zar') return zarAt(oyuncuId, guc, true);
      if (deger === 'ode') {
        const res = motor.ormandanCikOde(oyuncuId);
        if (!res.basarili) return 'Çıkış ücretine paran yetmiyor.';
        paraOlaylari(oyuncuId, -res.odeme, 'orman', res.paraSonuc);
      } else if (deger === 'kart') {
        if (!motor.ormandanKartlaCik(oyuncuId).basarili) return 'Mazeret Kartın yok.';
      } else {
        return 'Geçersiz seçim.';
      }
      olay('cikis', { oyuncuId, yol: deger });
      return kararAc(oyuncuId, 'zar');
    }

    if (tip === 'ucus') {
      const o = motor.oyuncuGetir(oyuncuId);
      if (deger === 'zar') {
        o.ucakHazir = false;
        return zarAt(oyuncuId, guc, false);
      }
      if (!Number.isInteger(deger) || motor.kareGetir(deger).id !== deger || deger === o.konum) {
        return 'Geçersiz kare.';
      }
      return ucur(oyuncuId, deger);
    }

    if (tip === 'festival') {
      if (deger !== null) {
        if (!karar.uygunMulkler.includes(deger)) return 'Festival için kendi mülkünü seç.';
        const f = motor.festivalKur(deger, oyuncuId);
        olay('festival', { oyuncuId, kare: f.kare, carpan: f.carpan });
      }
    } else if (tip === 'satinAl' || tip === 'yukselt') {
      if (deger !== null) {
        const secenek = karar.secenekler.find((x) => x.hedefSeviye === deger);
        if (!secenek?.karsilanabilir) return 'Bu seçeneğe paran yetmiyor ya da seçim geçersiz.';
        const { kareId } = karar;
        if (tip === 'satinAl') motor.satinAl(oyuncuId, kareId, deger);
        else motor.yukselt(oyuncuId, kareId, deger);
        olay('yapi', {
          oyuncuId, kareId, seviye: deger, islem: tip === 'satinAl' ? 'al' : 'yukselt',
          bedel: secenek.maliyet, eskiSahip: null,
        });
      }
    } else if (tip === 'devral') {
      if (typeof deger !== 'boolean') return 'Geçersiz seçim.';
      if (deger) {
        const res = motor.devral(oyuncuId, karar.kareId);
        if (!res.basarili) return 'Bu mülk devralınamaz.';
        olay('yapi', {
          oyuncuId, kareId: karar.kareId, seviye: res.seviye, islem: 'devral',
          bedel: res.bedel, eskiSahip: res.eskiSahip,
        });
      }
    } else {
      return 'Geçersiz seçim.';
    }

    turuBitir(oyuncuId, devamCift);
  }

  const red = (hata) => ({ tamam: false, olaylar: [], hata });

  function komut(oyuncuId, istek) {
    const { no, tip, deger, guc } = istek ?? {};
    if (!bekleyen || no !== bekleyen.no || tip !== bekleyen.tip) return red('Bu kararın süresi geçti.');
    if (oyuncuId !== bekleyen.oyuncuId) return red('Sıra sende değil.');
    const hata = uygula(bekleyen, deger, Number.isFinite(guc) ? Math.min(1, Math.max(0, guc)) : 0);
    if (hata) return red(hata);
    return { tamam: true, olaylar: bosalt(), hata: null };
  }

  function sureDoldu() {
    if (!bekleyen) return [];
    const { oyuncuId, no, tip } = bekleyen;
    return komut(oyuncuId, { no, tip, deger: SURE_DOLUNCA[tip], guc: 0 }).olaylar;
  }

  // 'ilk' katılanlar arasında değilse birinci katılan başlar
  function basla({ katilanlar, ilk } = {}) {
    const gecerli = (katilanlar ?? []).filter((id, i, l) => Number.isInteger(id) && motor.oyuncuGetir(id) && l.indexOf(id) === i);
    if (gecerli.length < 2) throw new Error('Oyun için en az 2 oyuncu gerekir.');
    motor.sifirla({ katilanlar: gecerli, ilk: gecerli.includes(ilk) ? ilk : gecerli[0] });
    bekleyen = null;
    olaylar = [];
    turBaslat();
    return bosalt();
  }

  // Derin kopya: dışarıdan değiştirilen seçenek listesi doğrulamayı etkilemesin
  const kararKopyasi = () => bekleyen && structuredClone(bekleyen);

  return {
    basla,
    komut,
    sureDoldu,
    get bekleyen() { return kararKopyasi(); },
    durum: () => ({ ...motor.durumAl(), bekleyen: kararKopyasi() }),
  };
}
