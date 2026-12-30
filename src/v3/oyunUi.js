// Grounded REPLACED-style interactive HUD & action UI for Rize Turu

import { paraBicimle } from './oyunMotoru.js';

const paraBicim = (miktar) => paraBicimle(miktar);

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

const rozetBelirle = (o) => {
  if (!o) return null;
  if (o.iflas) return { metin: 'İFLAS', sinif: 'iflas' };
  const orman = o.ormanTur ?? o.cezaTur ?? (o.ormanda ? 1 : 0);
  if (orman > 0) {
    const metin = typeof orman === 'number' && o.ormanTur != null ? `ORMANDA (${orman})` : 'ORMANDA';
    return { metin, sinif: 'orman' };
  }
  if (o.ucusHazir || o.ucus) return { metin: 'UÇUŞ HAZIR', sinif: 'ucus' };
  if (o.kiraKalkan) return { metin: 'KALKAN', sinif: 'kalkan' };
  if (o.bot || o.yapayZeka) return { metin: 'BOT', sinif: 'bot' };
  return null;
};

const azaltilmisHareket = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const butonIcerikKur = (btn, metin) => {
  const ham = String(metin ?? 'Tamam').trim();
  const ayirIdx = ham.indexOf(' · ');
  if (ayirIdx !== -1) {
    const ust = ham.slice(0, ayirIdx).trim();
    const altHam = ham.slice(ayirIdx + 3).trim();
    const alt = altHam
      .replace(/\s*\(([^)]+)\)\s*/g, ' · $1')
      .replace(/\s*·\s*$/, '')
      .trim();
    btn.append(el('span', 'btn-ust', ust));
    if (alt) btn.append(el('span', 'btn-alt', alt));
  } else {
    btn.append(el('span', 'btn-ust', ham));
  }
};

export function oyunUiKur({ OY = [] } = {}) {
  let sonBinaOpts = null;
  let odemeAnimasyonu = null;
  let aktifCoz = null;
  let sansZaman = null;
  let acikPortfoyId = null;
  let portfoyDisTikla = null;
  let portfoyEsc = null;
  const gunlukZamanlar = new WeakMap();
  const sonParaZaman = new Map();
  const gosterilenPara = new Map();
  const hedefPara = new Map();
  const paraRaf = new Map();
  const paraPopZaman = new Map();

  // Smooth #yer status ticker micro-animation on text updates
  const yerEl = typeof document !== 'undefined' ? document.getElementById('yer') : null;
  let sonYerMetni = yerEl ? yerEl.textContent || '' : '';
  let yerAnim = null;
  if (yerEl && typeof MutationObserver !== 'undefined') {
    const yerIzle = new MutationObserver(() => {
      const yeni = yerEl.textContent || '';
      if (yeni === sonYerMetni) return;
      sonYerMetni = yeni;
      if (!yeni || azaltilmisHareket()) return;
      if (yerAnim) {
        yerAnim.cancel();
        yerAnim = null;
      }
      if (typeof yerEl.animate === 'function') {
        yerAnim = yerEl.animate(
          [
            { opacity: 0.42, translate: '0 -5px' },
            { opacity: 1, translate: '0 0' },
          ],
          { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
        yerAnim.onfinish = () => {
          yerAnim = null;
        };
      }
    });
    yerIzle.observe(yerEl, { childList: true, characterData: true, subtree: true });
  }

  const paraRafIptal = (i) => {
    const raf = paraRaf.get(i);
    if (raf != null) {
      cancelAnimationFrame(raf);
      paraRaf.delete(i);
    }
  };

  const paraPopTetikle = (i, node, delta = 0) => {
    const eski = paraPopZaman.get(i);
    if (eski) clearTimeout(eski);
    node.classList.remove('para-pop', 'para-arti', 'para-eksi', 'buyuk');
    void node.offsetWidth;
    const sinif = delta < 0 ? 'para-eksi' : delta > 0 ? 'para-arti' : 'para-pop';
    node.classList.add(sinif);
    if (Math.abs(delta) >= 300) node.classList.add('buyuk');
    paraPopZaman.set(
      i,
      setTimeout(() => {
        node.classList.remove('para-pop', 'para-arti', 'para-eksi', 'buyuk');
        paraPopZaman.delete(i);
      }, 760)
    );
  };

  const aksiyonKapat = () => {
    if (odemeAnimasyonu !== null) {
      odemeAnimasyonu.cancel();
      odemeAnimasyonu = null;
    }
    if (sansZaman) {
      clearTimeout(sansZaman);
      sansZaman = null;
    }
    sonBinaOpts = null;
    const kutu = document.getElementById('aksiyon');
    if (kutu) kutu.remove();
    if (aktifCoz) {
      const coz = aktifCoz;
      aktifCoz = null;
      coz(null);
    }
  };

  const secimSeridiKapat = () => {
    const serit = document.getElementById('secim-serit');
    if (serit) serit.remove();
  };

  const zaferKapat = () => {
    const ov = document.getElementById('oyun-bitti');
    if (ov) ov.remove();
  };

  const kiraBannerKapat = () => {
    const k = document.getElementById('kira-goster');
    if (!k || k.classList.contains('kapaniyor')) return;
    if (azaltilmisHareket()) {
      k.remove();
      return;
    }
    k.classList.add('kapaniyor');
    setTimeout(() => k.remove(), 260);
  };

  const kiraBannerGoster = ({
    odeyenAd = '',
    odeyenRenk = '#e8604b',
    alanAd = '',
    alanRenk = '#d19b54',
    kareAd = '',
    tutar = 0,
  } = {}) => {
    if (typeof document === 'undefined') return;
    const eski = document.getElementById('kira-goster');
    if (eski) eski.remove();

    const kutu = el('div');
    kutu.id = 'kira-goster';
    kutu.style.setProperty('--alan-renk', alanRenk || '#d19b54');

    const etiket = el('div', 'kg-etiket', kareAd ? `${kareAd} · KİRA` : 'KİRA');
    const miktar = el('div', 'kg-tutar', paraBicim(0));
    miktar.dataset.hedef = String(tutar);
    miktar.dataset.metin = paraBicim(0);

    const akis = el('div', 'kg-akis');
    const sol = el('span', 'kg-oyuncu');
    const solNokta = el('i', 'kg-nokta');
    solNokta.style.background = odeyenRenk || '#e8604b';
    sol.append(solNokta, document.createTextNode(odeyenAd));

    const ok = el('span', 'kg-ok', '→');

    const sag = el('span', 'kg-oyuncu');
    const sagNokta = el('i', 'kg-nokta');
    sagNokta.style.background = alanRenk || '#d19b54';
    sag.append(sagNokta, document.createTextNode(alanAd));

    akis.append(sol, ok, sag);
    kutu.append(etiket, miktar, akis);
    document.body.append(kutu);
  };

  const kiraTutarGuncelle = (sayilan) => {
    const m = document.querySelector('#kira-goster .kg-tutar');
    if (!m) return;
    const txt = paraBicim(sayilan);
    m.textContent = txt;
    m.dataset.metin = txt;
    m.classList.remove('tik');
    void m.offsetWidth;
    m.classList.add('tik');
  };

  const kiraDamgaVur = () => {
    const k = document.getElementById('kira-goster');
    if (!k) return;
    const m = k.querySelector('.kg-tutar');
    if (m && m.dataset.hedef) {
      const txt = paraBicim(Number(m.dataset.hedef));
      m.textContent = txt;
      m.dataset.metin = txt;
    }
    k.classList.add('damgali');
  };

  const eyvahVinyet = (buyuk = false) => {
    if (typeof document === 'undefined' || azaltilmisHareket()) return;
    const eski = document.getElementById('eyvah-vinyet');
    if (eski) eski.remove();
    const node = el('div', buyuk ? 'buyuk' : '');
    node.id = 'eyvah-vinyet';
    document.body.append(node);
    const temizle = () => node.remove();
    node.addEventListener('animationend', temizle, { once: true });
    setTimeout(temizle, 900);
  };

  const piyonUnlemGoster = (nokta, buyuk = false) => {
    if (!nokta || typeof document === 'undefined') return;
    const node = el('div', `piyon-unlem${buyuk ? ' buyuk' : ''}`, '!');
    const x = Math.max(40, Math.min(window.innerWidth - 40, nokta.x));
    const y = Math.max(50, Math.min(window.innerHeight - 60, nokta.y - 54));
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
    document.body.append(node);
    const temizle = () => node.remove();
    node.addEventListener('animationend', temizle, { once: true });
    setTimeout(temizle, 760);
  };

  const kareParaUcur = (nokta, tutar, { buyuk = false } = {}) => {
    const n = Math.round(Number(tutar) || 0);
    if (!n || !nokta || typeof document === 'undefined') return;
    const isBuyuk = buyuk || Math.abs(n) >= 300;
    const node = el('div', `kare-para-uc${isBuyuk ? ' buyuk' : ''}`);
    node.append(el('span', 'kpu-tutar', paraBicim(Math.abs(n))));
    const x = Math.max(84, Math.min(window.innerWidth - 84, nokta.x));
    const y = Math.max(72, Math.min(window.innerHeight - 54, nokta.y));
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
    document.body.append(node);
    const temizle = () => node.remove();
    node.addEventListener('animationend', temizle, { once: true });
    setTimeout(temizle, 2200);
  };

  const paraAnlikYaz = (oyuncuId, yeniPara) => {
    const deg = Math.round(Number(yeniPara) || 0);
    paraRafIptal(oyuncuId);
    hedefPara.set(oyuncuId, deg);
    gosterilenPara.set(oyuncuId, deg);
    const sayac = document.querySelector('#p' + oyuncuId + ' .para-sayi');
    if (sayac) sayac.textContent = paraBicim(deg);
  };

  const gunlukSatirSoldur = (satir) => {
    if (!satir || satir.classList.contains('soluyor')) return;
    const eskiZaman = gunlukZamanlar.get(satir);
    if (eskiZaman) clearTimeout(eskiZaman);
    satir.classList.add('soluyor');
    const silZaman = setTimeout(() => {
      satir.remove();
    }, azaltilmisHareket() ? 0 : 440);
    gunlukZamanlar.set(satir, silZaman);
  };

  const gunlukEkle = (metin, renk = '#c99b52') => {
    if (!metin || typeof document === 'undefined') return;
    let kutu = document.getElementById('gunluk');
    if (!kutu) {
      kutu = el('div');
      kutu.id = 'gunluk';
      kutu.setAttribute('aria-live', 'polite');
      document.body.append(kutu);
    }

    const satir = el('div', 'gunluk-satir', String(metin));
    satir.style.setProperty('--g-renk', renk || '#c99b52');
    kutu.append(satir);

    const aktifler = Array.from(kutu.children).filter((c) => !c.classList.contains('soluyor'));
    while (aktifler.length > 3) {
      const enEski = aktifler.shift();
      gunlukSatirSoldur(enEski);
    }

    const t = setTimeout(() => gunlukSatirSoldur(satir), 8500);
    gunlukZamanlar.set(satir, t);
  };

  const portfoyKapat = () => {
    const eski = document.getElementById('portfoy');
    if (eski) eski.remove();
    acikPortfoyId = null;
    if (portfoyDisTikla) {
      document.removeEventListener('pointerdown', portfoyDisTikla);
      portfoyDisTikla = null;
    }
    if (portfoyEsc) {
      document.removeEventListener('keydown', portfoyEsc);
      portfoyEsc = null;
    }
  };

  const portfoyGoster = (oyuncuId, veri = {}) => {
    if (typeof document === 'undefined') return false;
    if (acikPortfoyId === oyuncuId && document.getElementById('portfoy')) {
      portfoyKapat();
      return false;
    }
    portfoyKapat();
    acikPortfoyId = oyuncuId;

    const temel = OY[oyuncuId] || {};
    const ad = veri.ad ?? temel.ad ?? `Oyuncu ${oyuncuId + 1}`;
    const renk = veri.renk ?? veri.c ?? temel.c ?? '#c99b52';
    const para = veri.para ?? 0;
    const varlik = veri.varlik ?? para;
    const tekeller = Array.isArray(veri.tekeller) ? veri.tekeller : [];
    const mulkler = Array.isArray(veri.mulkler) ? veri.mulkler : [];

    const kutu = el('div', `kose-${oyuncuId}`);
    kutu.id = 'portfoy';
    kutu.style.setProperty('--p-renk', renk);

    const ust = el('div', 'pf-ust');
    ust.append(el('div', 'pf-serit'));
    const baslik = el('div', 'pf-baslik');
    baslik.append(
      el('div', 'pf-ad', ad),
      el('div', 'pf-nakit', veri.iflas ? 'İFLAS' : `Nakit: ${paraBicim(para)}`)
    );
    const kapatBtn = el('button', 'pf-kapat', '×');
    kapatBtn.type = 'button';
    kapatBtn.setAttribute('aria-label', 'Portföyü kapat');
    kapatBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      portfoyKapat();
    });
    ust.append(baslik, kapatBtn);
    kutu.append(ust);

    const ozet = el('div', 'pf-ozet');
    const varlikKutu = el('div', 'pf-kutu');
    varlikKutu.append(
      el('div', 'pf-etiket', 'Toplam Varlık'),
      el('div', 'pf-deger', veri.iflas ? '—' : paraBicim(varlik))
    );
    const tekelKutu = el('div', 'pf-kutu');
    tekelKutu.append(el('div', 'pf-etiket', 'Renk Tekeli'));
    const tekelDeg = el('div', 'pf-deger');
    if (tekeller.length > 0) {
      tekelDeg.append(document.createTextNode(`${tekeller.length}`));
      for (const r of tekeller) {
        const nokta = el('span', 'pf-tekel-nokta');
        nokta.style.background = r;
        tekelDeg.append(nokta);
      }
    } else {
      tekelDeg.textContent = '0';
    }
    tekelKutu.append(tekelDeg);
    ozet.append(varlikKutu, tekelKutu);
    kutu.append(ozet);

    const liste = el('div', 'pf-liste');
    if (mulkler.length === 0) {
      liste.append(el('div', 'pf-bos', 'Henüz mülk yok'));
    } else {
      for (const m of mulkler) {
        const satir = el('div', `pf-satir${m.ipotekli ? ' ipotekli' : ''}${m.kesintiTur > 0 ? ' kesinti' : ''}`);
        const dot = el('span', 'pf-renk');
        dot.style.setProperty('--m-renk', m.renk || '#d19b54');
        const ek = m.festivalCarpan > 1 ? ` ×${m.festivalCarpan}` : m.tekel ? ' ★' : '';
        const isim = el('span', 'pf-isim');
        isim.append(document.createTextNode(`${m.ad}${ek}`));
        if (m.ipotekli) isim.append(el('span', 'pf-etiket ipotek', 'İPOTEKLİ'));
        if (m.kesintiTur > 0) isim.append(el('span', 'pf-etiket kesinti', `⚡ KESİNTİ`));
        const seviye = el('span', `pf-seviye${m.seviye >= 4 ? ' otel' : ''}`, m.seviyeAd || 'Arsa');
        const kiraMetin = m.ipotekli || m.kesintiTur > 0 ? 'Kira 0' : `Kira ${paraBicim(m.kira)}`;
        const kira = el('span', 'pf-kira', kiraMetin);
        satir.append(dot, isim, seviye, kira);
        if (m.ipotekli && typeof veri.ipotekAcCb === 'function') {
          const bedel = Number(m.ipotekAcBedel) || 0;
          const acBtn = el('button', 'pf-ac-btn', `İpoteği Kaldır (${paraBicim(bedel)})`);
          acBtn.type = 'button';
          if (para < bedel) acBtn.disabled = true;
          acBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (acBtn.disabled) return;
            veri.ipotekAcCb(m.id);
          });
          satir.append(acBtn);
        }
        liste.append(satir);
      }
    }
    kutu.append(liste);
    document.body.append(kutu);

    portfoyDisTikla = (e) => {
      const target = e.target;
      if (!target) return;
      if (kutu.contains(target)) return;
      if (target.closest && target.closest('.o')) return;
      portfoyKapat();
    };
    portfoyEsc = (e) => {
      if (e.key === 'Escape') portfoyKapat();
    };
    document.addEventListener('pointerdown', portfoyDisTikla);
    document.addEventListener('keydown', portfoyEsc);
    return true;
  };

  const odaBilgi = new Map();
  const odaOyunculariAyarla = (oda) => {
    odaBilgi.clear();
    if (!oda?.oyuncular) return;
    for (const o of oda.oyuncular) {
      if (Number.isInteger(o.karakter)) {
        odaBilgi.set(o.karakter, {
          ad: o.ad,
          sen: o.koltuk === oda.sen,
          bagli: Boolean(o.bagli),
        });
      }
    }
  };

  const hudGuncelle = (oyuncular = [], mulkSayilari = [], aktifSira = -1) => {
    const toplam = Math.max(oyuncular.length, OY.length, 4);
    for (let i = 0; i < toplam; i++) {
      const kart = document.getElementById('p' + i);
      if (!kart) continue;
      const o = oyuncular[i] || {};
      const temel = OY[i] || {};
      const id = o.id ?? i;
      const koltuk = odaBilgi.get(id);
      const karakterAd = o.ad ?? temel.ad ?? `Oyuncu ${i + 1}`;
      const ad = koltuk?.ad ? koltuk.ad : karakterAd;
      const renk = o.c ?? o.renk ?? temel.c;
      if (renk) kart.style.setProperty('--c', renk);
      if (koltuk?.ad) kart.title = `${koltuk.ad} (${karakterAd})`;

      kart.classList.toggle('sira', i === aktifSira && !o.iflas);
      kart.classList.toggle('iflas', !!o.iflas);

      let mulk = 0;
      if (mulkSayilari instanceof Map) mulk = mulkSayilari.get(id) ?? mulkSayilari.get(i) ?? 0;
      else if (Array.isArray(mulkSayilari)) mulk = mulkSayilari[i] ?? 0;
      else if (mulkSayilari && typeof mulkSayilari === 'object') mulk = mulkSayilari[id] ?? mulkSayilari[i] ?? 0;
      else mulk = o.mulkSayisi ?? 0;

      const div = kart.querySelector('div');
      if (!div) continue;

      let b = div.querySelector('b');
      if (!b) {
        b = el('b');
        div.prepend(b);
      }
      b.textContent = '';
      b.append(document.createTextNode(ad));
      if (koltuk?.sen) b.append(el('small', 'oyuncu-rozet', 'SEN'));
      if (koltuk && !koltuk.bagli) b.append(el('small', 'oyuncu-rozet iflas', 'KOPTU'));
      const rozet = rozetBelirle(o);
      if (rozet) b.append(el('small', `oyuncu-rozet ${rozet.sinif}`, rozet.metin));

      let span = div.querySelector('span');
      if (!span) {
        span = el('span');
        div.append(span);
      }
      let u = span.querySelector('u');
      let paraEl = span.querySelector('strong.para-sayi');
      let em = span.querySelector('em');
      if (!u || !paraEl || !em || span.childNodes.length !== 3) {
        u = u || el('u');
        paraEl = paraEl || el('strong', 'para-sayi');
        em = em || el('em');
        span.replaceChildren(u, paraEl, em);
      }
      em.textContent = `${mulk} mülk`;

      const hedef = Math.round(Number(o.para) || 0);
      if (o.iflas) {
        paraRafIptal(i);
        hedefPara.set(i, 0);
        gosterilenPara.set(i, 0);
        paraEl.classList.remove('para-pop');
        paraEl.textContent = 'İFLAS';
      } else if (!gosterilenPara.has(i)) {
        hedefPara.set(i, hedef);
        gosterilenPara.set(i, hedef);
        paraEl.textContent = paraBicim(hedef);
      } else if (hedefPara.get(i) !== hedef) {
        const baslangic = gosterilenPara.get(i);
        hedefPara.set(i, hedef);
        paraRafIptal(i);

        if (azaltilmisHareket() || baslangic === hedef) {
          gosterilenPara.set(i, hedef);
          paraEl.textContent = paraBicim(hedef);
        } else {
          paraPopTetikle(i, paraEl, hedef - baslangic);
          const basZaman = performance.now();
          const sure = 520;
          const adim = (simdi) => {
            const t = Math.min(1, (simdi - basZaman) / sure);
            const ease = 1 - Math.pow(1 - t, 3);
            const anlik = Math.round(baslangic + (hedef - baslangic) * ease);
            gosterilenPara.set(i, anlik);
            paraEl.textContent = paraBicim(anlik);
            if (t < 1) {
              paraRaf.set(i, requestAnimationFrame(adim));
            } else {
              paraRaf.delete(i);
              gosterilenPara.set(i, hedef);
              paraEl.textContent = paraBicim(hedef);
            }
          };
          paraRaf.set(i, requestAnimationFrame(adim));
        }
      } else if (!paraRaf.has(i)) {
        paraEl.textContent = paraBicim(hedef);
      }
    }
  };

  const paraUcur = (oyuncuId, delta) => {
    const tutar = Math.round(Number(delta) || 0);
    if (!tutar) return;
    const kart = document.getElementById('p' + oyuncuId);
    if (!kart) return;

    const paraEl = kart.querySelector('strong.para-sayi');
    if (paraEl && !azaltilmisHareket()) paraPopTetikle(oyuncuId, paraEl, tutar);

    const r = kart.getBoundingClientRect();
    const simdi = performance.now();
    const son = sonParaZaman.get(oyuncuId) || 0;
    const kademe = simdi - son < 650 ? 36 : 0;
    sonParaZaman.set(oyuncuId, simdi);

    const arti = tutar > 0;
    const buyuk = Math.abs(tutar) >= 300;
    const metin = `${arti ? '+' : '-'}${paraBicim(Math.abs(tutar))}`;
    const node = el('div', `para-deg ${arti ? 'arti' : 'eksi'}${buyuk ? ' buyuk' : ''}`, metin);

    const solda = r.left + r.width / 2 < window.innerWidth / 2;
    const hamX = solda ? r.left + r.width * 0.62 : r.left + r.width * 0.38;
    const x = Math.max(120, Math.min(window.innerWidth - 120, hamX));
    const ustY = r.top < 140 ? r.bottom + 4 + kademe : r.top - 12 - kademe;
    node.style.left = `${x}px`;
    node.style.top = `${ustY}px`;
    document.body.append(node);

    const temizle = () => node.remove();
    node.addEventListener('animationend', temizle, { once: true });
    setTimeout(temizle, 2350);
  };

  const binaBitir = (deger) => {
    sonBinaOpts = null;
    const kutu = document.getElementById('aksiyon');
    if (kutu) kutu.remove();
    if (aktifCoz) {
      const coz = aktifCoz;
      aktifCoz = null;
      coz(deger);
    }
  };

  const binaKartOlustur = (s, idx, { ikonYuksek = false, tikla } = {}) => {
    const kart = el('button', `ui-bina-kart${s.pasif ? ' pasif' : ''}`);
    kart.type = 'button';
    kart.style.setProperty('--i', String(idx));
    kart.dataset.seviye = String(s.seviye);
    if (s.pasif) kart.disabled = true;

    const ic = el('span', 'bina-kart-ic');
    const img = el('img', 'bina-ikon');
    img.src = s.ikon || `/doku/bina_${s.seviye}.png`;
    img.alt = s.ad || '';
    img.draggable = false;
    ic.append(img);

    const ad = el('span', 'bina-ad', s.ad || '');
    const fiyat = el('span', 'bina-fiyat', paraBicim(s.fiyat));
    const kira = el('span', 'bina-kira', `Kira ${paraBicim(s.kira)}`);

    if (ikonYuksek) {
      ic.append(fiyat, ad);
      kart.title = `${s.ad} · ${paraBicim(s.fiyat)} (Kira ${paraBicim(s.kira)})`;
    } else {
      ic.append(ad, fiyat, kira);
    }
    kart.append(ic);

    if (typeof tikla === 'function') {
      kart.addEventListener('click', () => {
        if (kart.disabled) return;
        tikla(s, idx, kart);
      });
    }
    return kart;
  };

  const kartOyna = (kutu, kart, secenek) => {
    if (odemeAnimasyonu || kutu.inert) return;
    sonBinaOpts.kartSecildi?.();
    const ic = kart.querySelector('.bina-kart-ic');
    if (ic) ic.style.transform = getComputedStyle(ic).transform;
    kart.classList.add('kaynak-kart');
    kutu.classList.add('oynaniyor');
    kutu.inert = true;
    // Komut hemen gönderilir; banknot ödemesi ve inşaat sunucu/sürücü onayıyla 'yapi' olayında oynar
    binaBitir(secenek.seviye);
  };

  const binaAksiyonCiz = (opts) => {
    if (typeof document === 'undefined' || !opts) return;
    const eski = document.getElementById('aksiyon');
    if (eski) eski.remove();

    const {
      baslik = '',
      altBaslik = '',
      renk = '#d19b54',
      nakit = 0,
      tekelNot = '',
      secenekler = [],
    } = opts;

    const kutu = el('div', 'ui-yelpaze');
    kutu.id = 'aksiyon';
    kutu.style.setProperty('--aks-renk', renk || '#d19b54');

    const ust = el('div', 'yelpaze-ust');
    if (altBaslik) ust.append(el('div', 'yelpaze-alt', altBaslik));
    ust.append(el('div', 'yelpaze-baslik', baslik));
    const meta = el('div', 'yelpaze-meta');
    meta.append(el('span', 'yelpaze-nakit', `Nakit: ${paraBicim(nakit)}`));
    if (tekelNot) meta.append(el('span', 'yelpaze-tekel', tekelNot));
    ust.append(meta);

    const elKutu = el('div', 'yelpaze-kartlar');
    const n = secenekler.length;
    const ortaIdx = (n - 1) / 2;
    const aciAdim = n > 1 ? Math.min(6, 18 / (n - 1)) : 0;

    secenekler.forEach((s, idx) => {
      const kart = binaKartOlustur(s, idx, {
        tikla: () => kartOyna(kutu, kart, s),
      });
      const aci = (idx - ortaIdx) * aciAdim;
      const norm = ortaIdx > 0 ? Math.abs(idx - ortaIdx) / ortaIdx : 0;
      const yay = Math.round(norm * norm * 18);
      kart.style.setProperty('--aci', `${aci.toFixed(1)}deg`);
      kart.style.setProperty('--yay', `${yay}px`);
      kart.style.setProperty('--rx', '0deg');
      kart.style.setProperty('--ry', '0deg');

      if (!s.pasif && !azaltilmisHareket()) {
        kart.addEventListener('pointermove', (e) => {
          const r = kart.getBoundingClientRect();
          const px = Math.max(-0.5, Math.min(0.5, (e.clientX - r.left) / Math.max(1, r.width) - 0.5));
          const py = Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / Math.max(1, r.height) - 0.5));
          kart.style.setProperty('--rx', `${(-py * 13).toFixed(2)}deg`);
          kart.style.setProperty('--ry', `${(px * 15).toFixed(2)}deg`);
        });
        kart.addEventListener('pointerleave', () => {
          kart.style.setProperty('--rx', '0deg');
          kart.style.setProperty('--ry', '0deg');
        });
      }
      elKutu.append(kart);
    });

    const pasBtn = el('button', 'ui-pas', 'Pas');
    pasBtn.type = 'button';
    pasBtn.addEventListener('click', () => binaBitir(null));

    kutu.append(ust, elKutu, pasBtn);
    document.body.append(kutu);
  };

  const uiModuAyarla = () => {
    if (typeof document !== 'undefined') {
      document.body.dataset.ui = '2';
      document.body.dataset.portre = '3';
    }
    return 2;
  };

  if (typeof document !== 'undefined') {
    const basMod = Number(document.body.dataset.ui) || 1;
    uiModuAyarla(basMod);
  }

  const binaAksiyonGoster = (opts = {}) => {
    aksiyonKapat();
    return new Promise((resolve) => {
      aktifCoz = resolve;
      sonBinaOpts = { ...opts };
      binaAksiyonCiz(sonBinaOpts);
    });
  };

  const aksiyonGoster = ({
    baslik = '',
    altBaslik = '',
    renk = '#c99b52',
    aciklama = '',
    bilgiler = [],
    butonlar = [],
  } = {}) => {
    aksiyonKapat();

    return new Promise((resolve) => {
      aktifCoz = resolve;

      const kutu = el('div');
      kutu.id = 'aksiyon';
      kutu.style.setProperty('--aks-renk', renk || '#c99b52');

      const ust = el('div', 'aks-ust');
      ust.append(el('div', 'aks-serit'));
      const bk = el('div', 'aks-baslik-kutu');
      if (altBaslik) bk.append(el('div', 'aks-alt', altBaslik));
      bk.append(el('div', 'aks-baslik', baslik));
      ust.append(bk);
      kutu.append(ust);

      const govde = el('div', 'aks-govde');
      if (aciklama) govde.append(el('p', 'aks-acik', aciklama));

      if (Array.isArray(bilgiler) && bilgiler.length) {
        const grid = el('div', 'aks-bilgi');
        for (const item of bilgiler) {
          let ad = '';
          let deg = '';
          let sinif = '';
          if (Array.isArray(item)) {
            [ad, deg, sinif = ''] = item;
          } else if (item && typeof item === 'object') {
            ad = item.etiket ?? item.ad ?? '';
            deg = item.deger ?? '';
            sinif = item.sinif ?? (item.vurgu ? 'vurgu' : '');
          }
          grid.append(
            el('div', 'aks-bilgi-ad', String(ad)),
            el('div', `aks-bilgi-deg${sinif ? ' ' + sinif : ''}`, String(deg))
          );
        }
        govde.append(grid);
      }

      if (Array.isArray(butonlar) && butonlar.length) {
        const satir = el('div', 'aks-butonlar');
        butonlar.forEach((b, idx) => {
          const btn = el('button', b.sinif || (idx === 0 ? 'btn-ana' : 'btn-ikincil'));
          btn.type = 'button';
          btn.style.setProperty('--i', String(idx));
          butonIcerikKur(btn, b.metin ?? 'Tamam');
          if (b.pasif) btn.disabled = true;
          btn.addEventListener('click', () => {
            if (btn.disabled) return;
            const sonuc = b.deger !== undefined ? b.deger : b.metin;
            const coz = aktifCoz;
            aktifCoz = null;
            kutu.remove();
            if (coz) coz(sonuc);
          });
          satir.append(btn);
        });
        govde.append(satir);
      }

      kutu.append(govde);
      document.body.append(kutu);
    });
  };

  const borcAksiyonGoster = ({
    baslik = 'İflastan Kurtul',
    altBaslik = '',
    renk = '#d8473c',
    aciklama = '',
    bilgiler = [],
    mulkler = [],
  } = {}) => {
    aksiyonKapat();

    return new Promise((resolve) => {
      aktifCoz = resolve;
      const bitir = (sonuc) => {
        const coz = aktifCoz;
        aktifCoz = null;
        kutu.remove();
        if (coz) coz(sonuc);
      };

      const kutu = el('div', 'borc-modal');
      kutu.id = 'aksiyon';
      kutu.style.setProperty('--aks-renk', renk || '#d8473c');

      const ust = el('div', 'aks-ust');
      ust.append(el('div', 'aks-serit'));
      const bk = el('div', 'aks-baslik-kutu');
      if (altBaslik) bk.append(el('div', 'aks-alt', altBaslik));
      bk.append(el('div', 'aks-baslik', baslik));
      ust.append(bk);
      kutu.append(ust);

      const govde = el('div', 'aks-govde');
      if (aciklama) govde.append(el('p', 'aks-acik', aciklama));

      if (Array.isArray(bilgiler) && bilgiler.length) {
        const grid = el('div', 'aks-bilgi');
        for (const item of bilgiler) {
          const [ad, deg, sinif = ''] = Array.isArray(item) ? item : [item.ad ?? '', item.deger ?? '', item.sinif ?? ''];
          grid.append(
            el('div', 'aks-bilgi-ad', String(ad)),
            el('div', `aks-bilgi-deg${sinif ? ' ' + sinif : ''}`, String(deg))
          );
        }
        govde.append(grid);
      }

      if (Array.isArray(mulkler) && mulkler.length) {
        const liste = el('div', 'borc-liste');
        for (const m of mulkler) {
          const satir = el('div', 'borc-satir');
          const dot = el('span', 'pf-renk');
          dot.style.setProperty('--m-renk', m.renk || '#d19b54');
          const isim = el('span', 'borc-ad', m.ad || `Kare ${m.kareId}`);
          if (m.ipotekli) isim.append(el('span', 'pf-etiket ipotek', 'İPOTEKLİ'));
          const islemler = el('div', 'borc-islem');
          if (!m.ipotekli && (m.ipotekDeger ?? 0) > 0) {
            const ipoBtn = el('button', 'borc-btn ipotek', `İpotek +${paraBicim(m.ipotekDeger)}`);
            ipoBtn.type = 'button';
            ipoBtn.addEventListener('click', () => bitir({ islem: 'ipotek', kareId: m.kareId }));
            islemler.append(ipoBtn);
          }
          const satBtn = el('button', 'borc-btn sat', `Sat +${paraBicim(m.satDeger ?? m.satisDeger ?? 0)}`);
          satBtn.type = 'button';
          satBtn.addEventListener('click', () => bitir({ islem: 'sat', kareId: m.kareId }));
          islemler.append(satBtn);
          satir.append(dot, isim, islemler);
          liste.append(satir);
        }
        govde.append(liste);
      }

      const butonSatir = el('div', 'aks-butonlar');
      const otoBtn = el('button', 'btn-tehlike');
      otoBtn.type = 'button';
      butonIcerikKur(otoBtn, 'Otomatik Öde');
      otoBtn.addEventListener('click', () => bitir('otomatik'));
      butonSatir.append(otoBtn);
      govde.append(butonSatir);

      kutu.append(govde);
      document.body.append(kutu);
    });
  };

  const takasAksiyonGoster = ({
    baslik = 'Mülk Takası',
    altBaslik = 'RİZE ŞANS KARTI',
    renk = '#d19b54',
    aciklama = 'Kendi mülkünle bir rakip mülkünü birebir takas et.',
    kendiMulkler = [],
    rakipMulkler = [],
  } = {}) => {
    aksiyonKapat();

    return new Promise((resolve) => {
      aktifCoz = resolve;
      let seciliKendi = null;
      let seciliRakip = null;

      const bitir = (sonuc) => {
        const coz = aktifCoz;
        aktifCoz = null;
        kutu.remove();
        if (coz) coz(sonuc);
      };

      const kutu = el('div', 'takas-modal');
      kutu.id = 'aksiyon';
      kutu.style.setProperty('--aks-renk', renk || '#d19b54');

      const ust = el('div', 'aks-ust');
      ust.append(el('div', 'aks-serit'));
      const bk = el('div', 'aks-baslik-kutu');
      if (altBaslik) bk.append(el('div', 'aks-alt', altBaslik));
      bk.append(el('div', 'aks-baslik', baslik));
      ust.append(bk);
      kutu.append(ust);

      const govde = el('div', 'aks-govde');
      if (aciklama) govde.append(el('p', 'aks-acik', aciklama));

      const grid = el('div', 'takas-grid');
      const onaylaBtn = el('button', 'btn-ana');
      onaylaBtn.type = 'button';
      onaylaBtn.disabled = true;
      butonIcerikKur(onaylaBtn, 'Takas Et');

      const butonDurumGuncelle = () => {
        onaylaBtn.disabled = seciliKendi === null || seciliRakip === null;
      };

      const sutunKur = (baslikMetin, listeVeri, secCb) => {
        const sutun = el('div', 'takas-sutun');
        sutun.append(el('div', 'takas-baslik', baslikMetin));
        const liste = el('div', 'takas-liste');
        const dugmeler = [];
        for (const m of listeVeri) {
          const btn = el('button', 'takas-oge');
          btn.type = 'button';
          const dot = el('span', 'pf-renk');
          dot.style.setProperty('--m-renk', m.renk || '#d19b54');
          const bilgi = el('span', 'takas-oge-bilgi');
          bilgi.append(el('span', 'takas-oge-ad', m.ad || `Kare ${m.kareId}`));
          const altParca = [m.sahipAd, m.seviyeAd, m.kira != null ? paraBicim(m.kira) : ''].filter(Boolean).join(' · ');
          if (altParca) bilgi.append(el('span', 'takas-oge-alt', altParca));
          btn.append(dot, bilgi);
          btn.addEventListener('click', () => {
            dugmeler.forEach((b) => b.classList.remove('secili'));
            btn.classList.add('secili');
            secCb(m.kareId);
            butonDurumGuncelle();
          });
          dugmeler.push(btn);
          liste.append(btn);
        }
        sutun.append(liste);
        return sutun;
      };

      grid.append(
        sutunKur('Kendi Mülkün', kendiMulkler, (id) => { seciliKendi = id; }),
        sutunKur('Rakip Mülkü', rakipMulkler, (id) => { seciliRakip = id; })
      );
      govde.append(grid);

      const butonSatir = el('div', 'aks-butonlar');
      onaylaBtn.addEventListener('click', () => {
        if (seciliKendi === null || seciliRakip === null) return;
        bitir({ kendiKareId: seciliKendi, rakipKareId: seciliRakip });
      });
      const pasBtn = el('button', 'btn-ikincil');
      pasBtn.type = 'button';
      butonIcerikKur(pasBtn, 'Pas');
      pasBtn.addEventListener('click', () => bitir(null));
      butonSatir.append(onaylaBtn, pasBtn);
      govde.append(butonSatir);

      kutu.append(govde);
      document.body.append(kutu);
    });
  };

  const sansKartiGoster = ({ baslik = 'Şans Kartı', metin = '', renk, pozitif = true } = {}) => {
    aksiyonKapat();

    return new Promise((resolve) => {
      const bitir = () => {
        if (sansZaman) {
          clearTimeout(sansZaman);
          sansZaman = null;
        }
        const kutu = document.getElementById('aksiyon');
        if (kutu) kutu.remove();
        if (aktifCoz) {
          const coz = aktifCoz;
          aktifCoz = null;
          coz(true);
        }
      };

      aktifCoz = resolve;
      const kartRenk = renk || (pozitif === false ? '#d8473c' : '#c99b52');

      const kutu = el('div', 'sans-kart');
      kutu.id = 'aksiyon';
      kutu.style.setProperty('--aks-renk', kartRenk);

      const ust = el('div', 'aks-ust');
      ust.append(el('div', 'aks-serit'));
      const bk = el('div', 'aks-baslik-kutu');
      bk.append(el('div', 'aks-alt', 'RİZE ŞANS KARTI'));
      bk.append(el('div', 'aks-baslik', baslik));
      ust.append(bk);
      kutu.append(ust);

      const govde = el('div', 'aks-govde');
      if (metin) govde.append(el('p', 'aks-acik', metin));

      const satir = el('div', 'aks-butonlar');
      const btn = el('button', pozitif === false ? 'btn-tehlike' : 'btn-ana');
      btn.type = 'button';
      btn.style.setProperty('--i', '0');
      butonIcerikKur(btn, 'Tamam');
      btn.addEventListener('click', bitir);
      satir.append(btn);
      govde.append(satir);

      kutu.append(govde);
      document.body.append(kutu);

      sansZaman = setTimeout(bitir, 2100);
    });
  };

  const secimSeridiGoster = (metin, iptalCb) => {
    secimSeridiKapat();
    const serit = el('div');
    serit.id = 'secim-serit';
    serit.append(el('span', '', metin || 'Bir kare seç'));
    if (typeof iptalCb === 'function') {
      const btn = el('button', 'secim-iptal', 'İptal');
      btn.type = 'button';
      btn.addEventListener('click', () => {
        secimSeridiKapat();
        iptalCb();
      });
      serit.append(btn);
    }
    document.body.append(serit);
  };

  const zaferGoster = ({ kazanan = null, sebep = '', oyuncular = [], tekrarCb } = {}) => {
    aksiyonKapat();
    secimSeridiKapat();
    portfoyKapat();
    zaferKapat();

    const ov = el('div');
    ov.id = 'oyun-bitti';

    const kutu = el('div', 'zafer-kutu');
    const kazRenk = kazanan?.c ?? kazanan?.renk ?? OY[kazanan?.id]?.c ?? '#dfc086';
    kutu.style.setProperty('--kaz-renk', kazRenk);

    const ust = el('div', 'zafer-ust');
    ust.append(
      el('div', 'zafer-etiket', 'OYUN BİTTİ · RİZE TURU'),
      el('div', 'zafer-ad', `${kazanan?.ad ?? 'Kazanan'} Kazandı!`),
      el('div', 'zafer-sebep', sebep || 'Tahtanın hakimi belli oldu.')
    );
    kutu.append(ust);

    const govde = el('div', 'zafer-govde');
    if (Array.isArray(oyuncular) && oyuncular.length) {
      const liste = el('div', 'zafer-liste');
      const sirali = [...oyuncular].sort((a, b) => {
        const aKaz = kazanan && (a === kazanan || a.id === kazanan.id) ? 1 : 0;
        const bKaz = kazanan && (b === kazanan || b.id === kazanan.id) ? 1 : 0;
        if (aKaz !== bKaz) return bKaz - aKaz;
        if (!!a.iflas !== !!b.iflas) return a.iflas ? 1 : -1;
        return (b.para ?? 0) - (a.para ?? 0);
      });

      for (const o of sirali) {
        const isKaz = !!(kazanan && (o === kazanan || o.id === kazanan.id));
        const satir = el('div', `zafer-satir${isKaz ? ' kazanan' : ''}${o.iflas ? ' iflas' : ''}`);
        const renk = o.c ?? o.renk ?? OY[o.id]?.c ?? '#c99b52';
        satir.style.setProperty('--c', renk);
        satir.append(
          el('div', 'zafer-renk'),
          el('div', 'zafer-isim', o.ad ?? `Oyuncu ${(o.id ?? 0) + 1}`),
          el('div', 'zafer-mulk', o.iflas ? 'İFLAS' : `${o.mulkSayisi ?? 0} mülk`),
          el('div', 'zafer-para', o.iflas ? '—' : paraBicim(o.para ?? 0))
        );
        liste.append(satir);
      }
      govde.append(liste);
    }

    const tekrarBtn = el('button', 'btn-ana', 'Yeni Oyun');
    tekrarBtn.type = 'button';
    tekrarBtn.addEventListener('click', () => {
      if (typeof tekrarCb !== 'function') location.reload();
      else if (tekrarCb() === false) tekrarBtn.disabled = true;
      else zaferKapat();
    });
    govde.append(tekrarBtn);

    kutu.append(govde);
    ov.append(kutu);
    document.body.append(ov);
  };

  return {
    odaOyunculariAyarla,
    hudGuncelle,
    paraUcur,
    eyvahVinyet,
    piyonUnlemGoster,
    kareParaUcur,
    paraAnlikYaz,
    kiraBannerGoster,
    kiraTutarGuncelle,
    kiraDamgaVur,
    kiraBannerKapat,
    gunlukEkle,
    portfoyGoster,
    portfoyKapat,
    uiModuAyarla,
    binaAksiyonGoster,
    aksiyonGoster,
    borcAksiyonGoster,
    takasAksiyonGoster,
    aksiyonKapat,
    sansKartiGoster,
    secimSeridiGoster,
    secimSeridiKapat,
    zaferGoster,
    zaferKapat,
  };
}
