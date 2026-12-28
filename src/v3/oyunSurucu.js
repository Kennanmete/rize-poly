// Ekransız sıra sürücüsü: komut alır; olay listesi ve bekleyen kararı üretir (tarayıcıda da sunucuda da çalışır)

import { ORMAN_UCRET } from './oyunMotoru.js';

export function surucuOlustur({ motor }) {
  let bekleyen = null;
  let kararNo = 0; // yeni oyunda da sıfırlanmaz: eski oyunun geciken komutu tutmasın
  let olaylar = [];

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
    if (o.ormanTur > 0) kararAc(o.id, 'orman', { kalanTur: o.ormanTur, mazeretKart: o.mazeretKart });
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
    olay('para', { oyuncuId, tutar, sebep });
    for (const s of sonuc?.satilanlar ?? []) olay('satis', { oyuncuId, ...s });
    if (sonuc?.iflas) olay('iflas', { oyuncuId });
  }

  function yuru(oyuncuId, adim, ciftGeldi) {
    olay('yuru', { oyuncuId, nereden: motor.oyuncuGetir(oyuncuId).konum, adim });
    const h = motor.hareketEt(oyuncuId, adim);
    if (h.baslangicOdulu > 0) paraOlaylari(oyuncuId, h.baslangicOdulu, h.baslangicIndi ? 'inis' : 'gecis');
    kareInisCoz(oyuncuId, ciftGeldi);
  }

  // Kare etkileri henüz yok: iniş yalnız sırayı bitirir
  function kareInisCoz(oyuncuId, ciftGeldi) {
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
  function uygula({ oyuncuId, tip }, deger, guc) {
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

    return 'Geçersiz seçim.';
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
    // 'zar' kararında değer okunmaz; ormanda çift zar denenir
    return komut(oyuncuId, { no, tip, deger: 'zar', guc: 0 }).olaylar;
  }

  // 'ilk' katılanlar arasında değilse birinci katılan başlar
  function basla({ katilanlar, ilk } = {}) {
    const gecerli = (katilanlar ?? []).filter((id, i, l) => motor.oyuncuGetir(id) && l.indexOf(id) === i);
    if (gecerli.length < 2) throw new Error('Oyun için en az 2 oyuncu gerekir.');
    motor.sifirla({ katilanlar: gecerli, ilk: gecerli.includes(ilk) ? ilk : gecerli[0] });
    bekleyen = null;
    olaylar = [];
    turBaslat();
    return bosalt();
  }

  return {
    basla,
    komut,
    sureDoldu,
    get bekleyen() { return bekleyen && { ...bekleyen }; },
    durum: () => ({ ...motor.durumAl(), bekleyen: bekleyen && { ...bekleyen } }),
  };
}
