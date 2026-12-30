// Giriş ve bekleme ekranı: ad, oda kur / katıl, karakter seç, başlat.
// Başkalarının yazdığı adlar yalnız textContent ile çizilir.

import { linktekiKod } from './baglanti.js';

function el(tip, sinif, metin) {
  const n = document.createElement(tip);
  if (sinif) n.className = sinif;
  if (metin !== undefined) n.textContent = metin;
  return n;
}

function dugme(metin, sinif, tikla) {
  const n = el('button', sinif, metin);
  n.type = 'button';
  n.addEventListener('click', tikla);
  return n;
}

// Oyun sonu penceresiyle aynı görünümde kutu
function pencere(id, baslik) {
  const ortu = el('div');
  ortu.id = id;
  const kutu = el('div', 'zafer-kutu');
  const ust = el('div', 'zafer-ust');
  ust.append(el('div', 'zafer-etiket', 'RİZE TURU'), el('div', 'zafer-ad', baslik));
  const govde = el('div', 'zafer-govde');
  kutu.append(ust, govde);
  ortu.append(kutu);
  document.body.append(ortu);
  return { ortu, govde };
}

export const uyariKapat = () => document.getElementById('uyari')?.remove();

// Bağlantı yokken oyun ekranını kapatan uyarı; kalıcıysa yenileme düğmesi çıkar
export function uyariGoster(metin, kalici) {
  uyariKapat();
  const { govde } = pencere('uyari', kalici ? 'Bağlantı kapandı' : 'Bağlantı koptu');
  govde.append(el('div', 'lobi-not', metin));
  if (kalici) govde.append(dugme('Sayfayı yenile', 'btn-ana', () => location.reload()));
}

function alan(etiket, ozellikler, enter) {
  const sar = el('label', 'lobi-alan', etiket);
  const girdi = Object.assign(el('input'), { type: 'text', autocomplete: 'off', spellcheck: false }, ozellikler);
  girdi.addEventListener('keydown', (e) => { if (e.key === 'Enter') enter(); });
  sar.append(girdi);
  return { sar, girdi };
}

// Kopuk oyuncunun karakteri alınabilir (sunucu onu o koltuktan düşürür)
export function karakterDurumu(oda, id) {
  const sahip = oda.oyuncular.find((o) => o.karakter === id);
  const secili = sahip?.koltuk === oda.sen;
  return { kapali: Boolean(sahip?.bagli) && !secili, secili };
}

// Oyun başlayınca çözülür
export function lobiGoster({ baglanti, OY }) {
  return new Promise((basladi) => {
    const { ortu, govde } = pencere('lobi', 'Oyun Odası');
    const hata = el('div', 'lobi-hata');
    hata.setAttribute('role', 'alert');
    const yolla = (mesaj) => {
      hata.textContent = '';
      baglanti.lobi(mesaj);
    };

    // Odaya giriş isteğinin cevabı beklenirken ikinci istek yollanmaz
    let bekliyor = false;
    function beklet(evet) {
      bekliyor = evet;
      for (const d of girisDugmeleri) d.disabled = evet;
    }
    function gir(gonder) {
      if (bekliyor) return;
      hata.textContent = '';
      beklet(true);
      if (!gonder()) beklet(false);
    }

    const kur = () => gir(() => baglanti.lobi({ t: 'kur', ad: ad.girdi.value }));
    const katil = () => gir(() => baglanti.lobi({ t: 'katil', ad: ad.girdi.value, kod: kod.girdi.value }));
    const ad = alan('Adın', { maxLength: 16 }, () => (kod.girdi.value.trim() ? katil() : kur()));
    const kod = alan('Oda kodu', { maxLength: 5 }, katil);
    kod.girdi.style.textTransform = 'uppercase';

    // Bu tarayıcıda o odada koltuk kaydı varsa: sekmeyi kapatan yerine dönebilir
    const yazilanKod = () => kod.girdi.value.trim().toUpperCase();
    const donDugmesi = dugme('Yerine dön', 'btn-ana', () => gir(() => baglanti.yerineDon(yazilanKod())));
    const donGoster = () => { donDugmesi.hidden = !baglanti.kayitliAnahtar(yazilanKod()); };
    const linkKodu = () => {
      if (linktekiKod()) kod.girdi.value = linktekiKod();
      donGoster();
    };
    kod.girdi.addEventListener('input', donGoster);
    addEventListener('hashchange', linkKodu);

    const kurDugmesi = dugme('Oda kur', 'btn-ana', kur);
    const katilDugmesi = dugme('Koda katıl', 'btn-ikincil', katil);
    const tekDugmesi = dugme('Aynı bilgisayarda oyna', 'btn-ikincil', () => {
      if (typeof location !== 'undefined') location.href = '?tek=1';
    });
    const girisDugmeleri = [kurDugmesi, katilDugmesi, donDugmesi];

    const giris = el('div', 'lobi-bolum');
    giris.append(ad.sar, kurDugmesi, kod.sar, katilDugmesi, donDugmesi, tekDugmesi);
    linkKodu();

    const bekleme = el('div', 'lobi-bolum');
    bekleme.hidden = true;
    const odaKodu = el('div', 'lobi-kod');
    const liste = el('div', 'zafer-liste');
    const karakterler = el('div', 'lobi-karakterler');
    const karakterDugmeleri = OY.map((o, id) => {
      const d = dugme(o.ad, 'btn-ikincil', () => yolla({ t: 'karakter', id }));
      d.style.setProperty('--c', o.c);
      return d;
    });
    karakterler.append(...karakterDugmeleri);
    const baslat = dugme('Başlat', 'btn-ana', () => yolla({ t: 'basla' }));
    const ayril = dugme('Odadan ayrıl', 'btn-ikincil', () => baglanti.ayril?.());
    const not = el('div', 'lobi-not', 'Odayı kuranın başlatması bekleniyor.');
    bekleme.append(el('div', 'lobi-not', 'Arkadaşların bu kodla katılsın'), odaKodu, liste, el('div', 'lobi-not', 'Karakterini seç'), karakterler, baslat, not, ayril);

    govde.append(giris, bekleme, hata);
    ad.girdi.focus();
    hata.textContent = baglanti.not;
    if (baglanti.donuluyor) {
      beklet(true);
      hata.textContent = 'Odaya dönülüyor...';
    }

    function ciz(oda) {
      giris.hidden = true;
      bekleme.hidden = false;
      odaKodu.textContent = oda.kod;
      liste.replaceChildren(...oda.oyuncular.map((o) => {
        const satir = el('div', 'zafer-satir');
        satir.style.setProperty('--c', OY[o.karakter]?.c ?? '#5d6b70');
        const ek = [o.koltuk === oda.sen && 'sen', o.koltuk === oda.kurucu && 'kurucu', !o.bagli && 'koptu'].filter(Boolean).join(' · ');
        satir.append(
          el('div', 'zafer-renk'),
          el('div', 'zafer-isim', o.ad),
          el('div', 'zafer-mulk', ek),
          el('div', 'zafer-para', OY[o.karakter]?.ad ?? 'Seçmedi')
        );
        return satir;
      }));
      karakterDugmeleri.forEach((d, id) => {
        const { kapali, secili } = karakterDurumu(oda, id);
        d.disabled = kapali;
        d.setAttribute('aria-pressed', String(secili));
      });
      baslat.hidden = oda.sen !== oda.kurucu;
      not.hidden = !baslat.hidden;
    }

    baglanti.odaDinle((oda) => {
      if (!ortu.isConnected) return;
      if (!oda.basladi) return ciz(oda);
      ortu.remove();
      removeEventListener('hashchange', linkKodu);
      basladi();
    });
    baglanti.hataDinle((metin) => {
      beklet(false);
      donGoster();
      hata.textContent = metin;
    });
    baglanti.kopmaDinle(() => beklet(false));
  });
}
