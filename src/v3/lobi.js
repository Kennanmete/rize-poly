// Giriş ve bekleme ekranı: ad, oda kur / katıl, karakter seç, başlat.
// Başkalarının yazdığı adlar yalnız textContent ile çizilir.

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

// Bağlantı bittiğinde: oyun ekranını kapatan uyarı
export function uyariGoster(metin) {
  document.getElementById('uyari')?.remove();
  const { govde } = pencere('uyari', 'Bağlantı kapandı');
  govde.append(el('div', 'lobi-not', metin), dugme('Sayfayı yenile', 'btn-ana', () => location.reload()));
}

function alan(etiket, ozellikler, enter) {
  const sar = el('label', 'lobi-alan', etiket);
  const girdi = Object.assign(el('input'), { type: 'text', autocomplete: 'off', spellcheck: false }, ozellikler);
  girdi.addEventListener('keydown', (e) => { if (e.key === 'Enter') enter(); });
  sar.append(girdi);
  return { sar, girdi };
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

    const kur = () => yolla({ t: 'kur', ad: ad.girdi.value });
    const katil = () => yolla({ t: 'katil', ad: ad.girdi.value, kod: kod.girdi.value });
    const ad = alan('Adın', { maxLength: 16 }, () => (kod.girdi.value.trim() ? katil() : kur()));
    const kod = alan('Oda kodu', { maxLength: 5 }, katil);
    kod.girdi.style.textTransform = 'uppercase';

    const giris = el('div', 'lobi-bolum');
    giris.append(ad.sar, dugme('Oda kur', 'btn-ana', kur), kod.sar, dugme('Koda katıl', 'btn-ikincil', katil));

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
    const not = el('div', 'lobi-not', 'Odayı kuranın başlatması bekleniyor.');
    bekleme.append(el('div', 'lobi-not', 'Arkadaşların bu kodla katılsın'), odaKodu, liste, el('div', 'lobi-not', 'Karakterini seç'), karakterler, baslat, not);

    govde.append(giris, bekleme, hata);
    ad.girdi.focus();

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
        const sahip = oda.oyuncular.find((o) => o.karakter === id);
        d.disabled = Boolean(sahip) && sahip.koltuk !== oda.sen;
        d.setAttribute('aria-pressed', String(sahip?.koltuk === oda.sen));
      });
      baslat.hidden = oda.sen !== oda.kurucu;
      not.hidden = !baslat.hidden;
    }

    baglanti.odaDinle((oda) => {
      if (!ortu.isConnected) return;
      if (!oda.basladi) return ciz(oda);
      ortu.remove();
      basladi();
    });
    baglanti.hataDinle((metin) => { hata.textContent = metin; });
  });
}
