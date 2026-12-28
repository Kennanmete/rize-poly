// Grounded REPLACED-style interactive HUD & action UI for Rize Turu

const paraBicim = (miktar) => `${Math.round(Number(miktar) || 0).toLocaleString('tr-TR')} BİN`;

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
  let uiModu = 1;
  let sonBinaOpts = null;
  let tapuZaman = null;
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

  const paraPopTetikle = (i, node) => {
    const eski = paraPopZaman.get(i);
    if (eski) clearTimeout(eski);
    node.classList.remove('para-pop');
    void node.offsetWidth;
    node.classList.add('para-pop');
    paraPopZaman.set(
      i,
      setTimeout(() => {
        node.classList.remove('para-pop');
        paraPopZaman.delete(i);
      }, 400)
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
    if (tapuZaman) {
      clearTimeout(tapuZaman);
      tapuZaman = null;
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
        const satir = el('div', 'pf-satir');
        const dot = el('span', 'pf-renk');
        dot.style.setProperty('--m-renk', m.renk || '#d19b54');
        const ek = m.festivalCarpan > 1 ? ` ×${m.festivalCarpan}` : m.tekel ? ' ★' : '';
        const isim = el('span', 'pf-isim', `${m.ad}${ek}`);
        const seviye = el('span', `pf-seviye${m.seviye >= 4 ? ' otel' : ''}`, m.seviyeAd || 'Arsa');
        const kira = el('span', 'pf-kira', `Kira ${paraBicim(m.kira)}`);
        satir.append(dot, isim, seviye, kira);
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

  const hudGuncelle = (oyuncular = [], mulkSayilari = [], aktifSira = -1) => {
    const toplam = Math.max(oyuncular.length, OY.length, 4);
    for (let i = 0; i < toplam; i++) {
      const kart = document.getElementById('p' + i);
      if (!kart) continue;
      const o = oyuncular[i] || {};
      const temel = OY[i] || {};
      const id = o.id ?? i;
      const ad = o.ad ?? temel.ad ?? `Oyuncu ${i + 1}`;
      const renk = o.c ?? o.renk ?? temel.c;
      if (renk) kart.style.setProperty('--c', renk);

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
          paraPopTetikle(i, paraEl);
          const basZaman = performance.now();
          const sure = 340;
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

    const r = kart.getBoundingClientRect();
    const simdi = performance.now();
    const son = sonParaZaman.get(oyuncuId) || 0;
    const kademe = simdi - son < 380 ? 22 : 0;
    sonParaZaman.set(oyuncuId, simdi);

    const arti = tutar > 0;
    const metin = `${arti ? '+' : '-'}${Math.abs(tutar).toLocaleString('tr-TR')} BİN`;
    const node = el('div', `para-deg ${arti ? 'arti' : 'eksi'}`, metin);

    const x = Math.max(64, Math.min(window.innerWidth - 64, r.left + r.width / 2));
    const ustY = r.top < 84 ? r.bottom - 10 + kademe : r.top - 6 - kademe;
    node.style.left = `${x}px`;
    node.style.top = `${ustY}px`;
    document.body.append(node);

    const temizle = () => node.remove();
    node.addEventListener('animationend', temizle, { once: true });
    setTimeout(temizle, 1450);
  };

  const binaBitir = (deger) => {
    if (tapuZaman) {
      clearTimeout(tapuZaman);
      tapuZaman = null;
    }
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

    const img = el('img', 'bina-ikon');
    img.src = s.ikon || `/doku/bina_${s.seviye}.png`;
    img.alt = s.ad || '';
    img.draggable = false;
    kart.append(img);

    const ad = el('span', 'bina-ad', s.ad || '');
    const fiyat = el('span', 'bina-fiyat', paraBicim(s.fiyat));
    const kira = el('span', 'bina-kira', `Kira ${paraBicim(s.kira)}`);

    if (ikonYuksek) {
      kart.append(fiyat, ad);
      kart.title = `${s.ad} · ${paraBicim(s.fiyat)} (Kira ${paraBicim(s.kira)})`;
    } else {
      kart.append(ad, fiyat, kira);
    }

    if (typeof tikla === 'function') {
      kart.addEventListener('click', () => {
        if (kart.disabled) return;
        tikla(s, idx, kart);
      });
    }
    return kart;
  };

  const kartOyna = (kutu, kart, secenek) => {
    if (odemeAnimasyonu) return;
    sonBinaOpts.kartSecildi?.();
    if (azaltilmisHareket() || !sonBinaOpts.ode) return binaBitir(secenek.seviye);
    kart.style.transform = getComputedStyle(kart).transform;
    kart.classList.add('kaynak-kart');
    kutu.classList.add('oynaniyor');
    kutu.inert = true;
    // Motor bakiyesini sadece başarılı satın alma değiştirir.
    const { oyuncuId, nakit } = sonBinaOpts;
    const say = toplam => {
      const kalan = nakit - toplam;
      paraRafIptal(oyuncuId);
      hedefPara.set(oyuncuId, kalan);
      gosterilenPara.set(oyuncuId, kalan);
      const sayac = document.querySelector('#p' + oyuncuId + ' .para-sayi');
      if (sayac) sayac.textContent = paraBicim(kalan);
    };
    const odeme = sonBinaOpts.ode(secenek.fiyat, say, () => {
      odemeAnimasyonu = null;
      binaBitir(secenek.seviye);
    });
    odemeAnimasyonu = { cancel() { odeme.cancel(); say(0); } };
  };

  const binaAksiyonCiz = (opts) => {
    if (typeof document === 'undefined' || !opts) return;
    if (tapuZaman) {
      clearTimeout(tapuZaman);
      tapuZaman = null;
    }
    const eski = document.getElementById('aksiyon');
    if (eski) eski.remove();

    const {
      baslik = '',
      altBaslik = '',
      renk = '#d19b54',
      nakit = 0,
      tekelNot = '',
      ekranNokta = null,
      secenekler = [],
      baslangicSecili = null,
    } = opts;

    const modSinif = ['', 'ui-serit', 'ui-yelpaze', 'ui-tapu', 'ui-halka'][uiModu] || 'ui-serit';
    const kutu = el('div', modSinif);
    kutu.id = 'aksiyon';
    kutu.style.setProperty('--aks-renk', renk || '#d19b54');

    if (uiModu === 1) {
      // Mode 1: Full-width cinematic bottom gradient strip
      const sol = el('div', 'serit-sol');
      if (altBaslik) sol.append(el('div', 'serit-alt', altBaslik));
      sol.append(el('div', 'serit-baslik', baslik));
      const meta = el('div', 'serit-meta');
      meta.append(el('span', 'serit-nakit', `Nakit: ${paraBicim(nakit)}`));
      if (tekelNot) meta.append(el('span', 'serit-tekel', tekelNot));
      sol.append(meta);

      const orta = el('div', 'serit-kartlar');
      secenekler.forEach((s, idx) => {
        orta.append(
          binaKartOlustur(s, idx, {
            tikla: () => binaBitir(s.seviye),
          })
        );
      });

      const sag = el('div', 'serit-sag');
      const pasBtn = el('button', 'ui-pas btn-ikincil', 'Pas');
      pasBtn.type = 'button';
      pasBtn.addEventListener('click', () => binaBitir(null));
      sag.append(pasBtn);

      kutu.append(sol, orta, sag);
    } else if (uiModu === 2) {
      // Mode 2: Floating 3D fanned Balatro cards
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
            const px = (e.clientX - r.left) / Math.max(1, r.width) - 0.5;
            const py = (e.clientY - r.top) / Math.max(1, r.height) - 0.5;
            kart.style.setProperty('--rx', `${(-py * 18).toFixed(2)}deg`);
            kart.style.setProperty('--ry', `${(px * 20).toFixed(2)}deg`);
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
    } else if (uiModu === 3) {
      // Mode 3: Business-Tour Physical Rize Deed
      const ust = el('div', 'tapu-ust');
      const bk = el('div', 'tapu-ust-sol');
      if (altBaslik) bk.append(el('div', 'tapu-ust-etiket', 'RİZE TAPU SENEDİ · ' + altBaslik));
      bk.append(el('div', 'tapu-baslik', baslik));
      if (tekelNot) bk.append(el('div', 'tapu-tekel', tekelNot));
      const kapatBtn = el('button', 'ui-pas', 'Pas');
      kapatBtn.type = 'button';
      kapatBtn.setAttribute('aria-label', 'Pas geç');
      kapatBtn.addEventListener('click', () => binaBitir(null));
      ust.append(bk);

      const sahipsizMi = secenekler.length > 0 && secenekler[0].seviye === 0;
      let seciliIdx = opts._seciliIdx;
      if (seciliIdx == null || !secenekler[seciliIdx] || secenekler[seciliIdx].pasif) {
        seciliIdx = secenekler.findIndex((s) => s.seviye === baslangicSecili && !s.pasif);
        if (seciliIdx < 0) seciliIdx = secenekler.findIndex((s) => !s.pasif);
      }
      opts._seciliIdx = seciliIdx;

      const secenekKutu = el('div', 'tapu-kartlar');
      const kartlar = [];

      const bilgiKutu = el('div', 'tapu-ozet');
      const kiraSatir = el('div', 'tapu-ozet-item');
      const devralSatir = el('div', 'tapu-ozet-item');
      const nakitSatir = el('div', 'tapu-ozet-item');
      bilgiKutu.append(kiraSatir, devralSatir, nakitSatir);

      const alBtn = el('button', 'tapu-al btn-ana');
      alBtn.type = 'button';

      const tapuGuncelle = () => {
        kartlar.forEach(({ kart, tik }, idx) => {
          const isaretli = seciliIdx >= 0 && (sahipsizMi ? idx <= seciliIdx : idx === seciliIdx);
          const aktif = idx === seciliIdx;
          kart.classList.toggle('secili', isaretli);
          kart.classList.toggle('hedef', aktif);
          kart.setAttribute('aria-pressed', String(isaretli));
          tik.textContent = isaretli ? '✓' : '';
        });

        const secili = seciliIdx >= 0 ? secenekler[seciliIdx] : null;
        if (secili) {
          kiraSatir.replaceChildren(
            el('span', 'tapu-ozet-ad', 'Kira'),
            el('strong', 'tapu-ozet-deg', paraBicim(secili.kira))
          );
          devralSatir.replaceChildren(
            el('span', 'tapu-ozet-ad', 'Diğer oyuncular devralabilir'),
            el(
              'strong',
              `tapu-ozet-deg${secili.devral ? '' : ' kilitli'}`,
              secili.devral ? paraBicim(secili.devral) : 'Devralınamaz (Otel)'
            )
          );
          nakitSatir.replaceChildren(
            el('span', 'tapu-ozet-ad', 'Nakit'),
            el('strong', 'tapu-ozet-deg vurgu', paraBicim(nakit))
          );
          alBtn.disabled = false;
          alBtn.textContent = `SATIN AL · ${paraBicim(secili.fiyat)}`;
        } else {
          kiraSatir.replaceChildren(
            el('span', 'tapu-ozet-ad', 'Durum'),
            el('strong', 'tapu-ozet-deg', 'Yetersiz nakit')
          );
          devralSatir.replaceChildren();
          nakitSatir.replaceChildren(
            el('span', 'tapu-ozet-ad', 'Nakit'),
            el('strong', 'tapu-ozet-deg vurgu', paraBicim(nakit))
          );
          alBtn.disabled = true;
          alBtn.textContent = 'YETERSİZ NAKİT';
        }
      };

      secenekler.forEach((s, idx) => {
        const kart = binaKartOlustur(s, idx, {
          tikla: () => {
            if (damgalandi) return;
            seciliIdx = idx;
            opts._seciliIdx = idx;
            tapuGuncelle();
          },
        });
        const tik = el('span', 'tapu-tik');
        kart.prepend(tik);
        kartlar.push({ kart, tik });
        secenekKutu.append(kart);
      });

      let damgalandi = false;
      alBtn.addEventListener('click', () => {
        if (damgalandi || seciliIdx < 0) return;
        const secili = secenekler[seciliIdx];
        if (!secili || secili.pasif) return;
        damgalandi = true;
        alBtn.disabled = true;
        kapatBtn.disabled = true;
        const damga = el('div', 'tapu-damga', 'TAPU ALINDI');
        kutu.append(damga);
        tapuZaman = setTimeout(() => {
          tapuZaman = null;
          binaBitir(secili.seviye);
        }, azaltilmisHareket() ? 80 : 380);
      });

      tapuGuncelle();
      const govde = el('div', 'tapu-govde');
      const alt = el('div', 'tapu-alt');
      alt.append(kapatBtn, alBtn);
      govde.append(secenekKutu, bilgiKutu, alt);
      kutu.append(ust, govde);
    } else {
      // Mode 4: Spatial Radial Ring anchored at ekranNokta
      let hx, hy;
      const konumla = () => {
        if (sonBinaOpts !== opts || uiModu !== 4) return;
        const nokta = typeof ekranNokta === 'function' ? ekranNokta() : ekranNokta;
        const x = Math.round(nokta?.x ?? innerWidth / 2);
        const y = Math.round(nokta?.y ?? innerHeight / 2);
        if (x !== hx) kutu.style.setProperty('--hx', x + 'px');
        if (y !== hy) kutu.style.setProperty('--hy', y + 'px');
        hx = x;
        hy = y;
        requestAnimationFrame(() => { if (kutu.isConnected) konumla(); });
      };
      konumla();

      const merkez = el('div', 'halka-merkez');
      merkez.append(el('div', 'halka-baslik', baslik));
      if (tekelNot) merkez.append(el('div', 'halka-tekel', tekelNot));
      merkez.append(el('div', 'halka-nakit', paraBicim(nakit)));
      const pasBtn = el('button', 'ui-pas halka-pas', 'Pas ×');
      pasBtn.type = 'button';
      pasBtn.addEventListener('click', () => binaBitir(null));
      merkez.append(pasBtn);
      kutu.append(merkez);

      const n = secenekler.length;
      const yaricap = 166;
      const yayAci = n > 1 ? Math.min(136, (n - 1) * 48) : 0;
      const basAci = -90 - yayAci / 2;

      secenekler.forEach((s, idx) => {
        const derece = n > 1 ? basAci + (yayAci * idx) / (n - 1) : -90;
        const rad = (derece * Math.PI) / 180;
        const ox = Math.round(Math.cos(rad) * yaricap);
        const oy = Math.round(Math.sin(rad) * yaricap);
        const orb = binaKartOlustur(s, idx, {
          ikonYuksek: true,
          tikla: () => binaBitir(s.seviye),
        });
        orb.style.setProperty('--ox', `${ox}px`);
        orb.style.setProperty('--oy', `${oy}px`);
        kutu.append(orb);
      });
    }

    document.body.append(kutu);
  };

  const uiModuAyarla = (mod) => {
    uiModu = Math.max(1, Math.min(4, Number(mod) || 1));
    if (typeof document !== 'undefined') {
      document.body.dataset.ui = String(uiModu);
      document.querySelectorAll('#ui-sec button[data-ui]').forEach((b) => {
        b.setAttribute('aria-pressed', String(Number(b.dataset.ui) === uiModu));
      });
      if (sonBinaOpts && aktifCoz && !tapuZaman && odemeAnimasyonu === null) {
        binaAksiyonCiz(sonBinaOpts);
      }
    }
    return uiModu;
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
    hudGuncelle,
    paraUcur,
    gunlukEkle,
    portfoyGoster,
    portfoyKapat,
    uiModuAyarla,
    binaAksiyonGoster,
    aksiyonGoster,
    aksiyonKapat,
    sansKartiGoster,
    secimSeridiGoster,
    secimSeridiKapat,
    zaferGoster,
    zaferKapat,
  };
}
