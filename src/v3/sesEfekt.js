// Rize Turu — sıfır bağımlılıklı prosedürel Web Audio API ses efekt sentezleyici

const MASTER_SEVIYE = 0.22;
const GURULTU_SURE = 0.25;

export function sesSistemi() {
  let acik = true;
  let ctx = null;
  let master = null;
  let gurultuBuf = null;
  let destekli = true;

  function hazirla() {
    if (!acik || !destekli) return null;
    try {
      if (!ctx) {
        const AudioCtx =
          typeof globalThis !== 'undefined' &&
          (globalThis.AudioContext || globalThis.webkitAudioContext);
        if (!AudioCtx) {
          destekli = false;
          return null;
        }
        ctx = new AudioCtx();
        master = ctx.createGain();
        master.gain.value = MASTER_SEVIYE;
        master.connect(ctx.destination);

        const ornekSayisi = Math.max(1, Math.floor(ctx.sampleRate * GURULTU_SURE));
        gurultuBuf = ctx.createBuffer(1, ornekSayisi, ctx.sampleRate);
        const kanal = gurultuBuf.getChannelData(0);
        for (let i = 0; i < ornekSayisi; i++) {
          kanal[i] = Math.random() * 2 - 1;
        }
      }

      if (ctx.state === 'suspended') {
        const res = ctx.resume();
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      }
      return ctx;
    } catch {
      destekli = false;
      return null;
    }
  }

  function cal(islem) {
    const c = hazirla();
    if (!c || !master || !gurultuBuf) return;
    try {
      islem(c, master, gurultuBuf, c.currentTime);
    } catch {
      // Kısıtlı veya başsız tarayıcı ortamlarında sessizce geç
    }
  }

  function ton(
    c,
    hedef,
    {
      tip = 'sine',
      frek = 440,
      bitisFrek = null,
      basla = c.currentTime,
      sure = 0.12,
      seviye = 0.5,
      atak = 0.005,
    }
  ) {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = tip;
    osc.frequency.setValueAtTime(Math.max(20, frek), basla);
    if (bitisFrek !== null) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, bitisFrek),
        basla + Math.max(0.01, sure)
      );
    }

    const tepe = Math.max(0.0002, seviye);
    const atakSon = basla + Math.min(atak, sure * 0.5);
    g.gain.setValueAtTime(0.0001, basla);
    g.gain.linearRampToValueAtTime(tepe, atakSon);
    g.gain.exponentialRampToValueAtTime(0.0001, basla + sure);

    osc.connect(g);
    g.connect(hedef);
    osc.start(basla);
    osc.stop(basla + sure + 0.02);
  }

  function gurultu(
    c,
    hedef,
    buf,
    {
      basla = c.currentTime,
      sure = 0.05,
      filtreTip = 'bandpass',
      frek = 1400,
      bitisFrek = null,
      q = 1.8,
      seviye = 0.45,
      atak = 0.002,
    }
  ) {
    const src = c.createBufferSource();
    src.buffer = buf;
    if (sure > buf.duration * 0.9) {
      src.loop = true;
    }

    const filtre = c.createBiquadFilter();
    filtre.type = filtreTip;
    filtre.frequency.setValueAtTime(Math.max(40, frek), basla);
    if (bitisFrek !== null) {
      filtre.frequency.exponentialRampToValueAtTime(
        Math.max(40, bitisFrek),
        basla + Math.max(0.01, sure)
      );
    }
    filtre.Q.setValueAtTime(q, basla);

    const g = c.createGain();
    const tepe = Math.max(0.0002, seviye);
    const atakSon = basla + Math.min(atak, sure * 0.45);
    g.gain.setValueAtTime(0.0001, basla);
    g.gain.linearRampToValueAtTime(tepe, atakSon);
    g.gain.exponentialRampToValueAtTime(0.0001, basla + sure);

    src.connect(filtre);
    filtre.connect(g);
    g.connect(hedef);
    src.start(basla);
    src.stop(basla + sure + 0.02);
  }

  return {
    get acik() {
      return acik;
    },

    ayarla(v) {
      acik = Boolean(v);
      return acik;
    },

    degistir() {
      acik = !acik;
      return acik;
    },

    // Kısa, dokunsal zar sallama/atma hışırtısı
    zarAt() {
      cal((c, hedef, buf, t) => {
        const darbeler = [
          { dt: 0.0, frek: 1950, sev: 0.34, sure: 0.026 },
          { dt: 0.042, frek: 2450, sev: 0.42, sure: 0.028 },
          { dt: 0.088, frek: 2150, sev: 0.32, sure: 0.032 },
        ];
        for (const d of darbeler) {
          const jitter = 0.94 + Math.random() * 0.12;
          gurultu(c, hedef, buf, {
            basla: t + d.dt,
            sure: d.sure,
            filtreTip: 'bandpass',
            frek: d.frek * jitter,
            q: 2.6,
            seviye: d.sev,
            atak: 0.002,
          });
          ton(c, hedef, {
            tip: 'triangle',
            frek: 420 * jitter,
            bitisFrek: 210,
            basla: t + d.dt,
            sure: 0.024,
            seviye: d.sev * 0.45,
            atak: 0.001,
          });
        }
      });
    },

    // Keçe üzerinde ahşap/bakalit zar tıkırtısı
    zarCarp(guc = 0.7) {
      cal((c, hedef, buf, t) => {
        const g = Math.max(0.08, Math.min(1.2, Number.isFinite(guc) ? guc : 0.7));
        const jitter = 0.92 + Math.random() * 0.16;

        gurultu(c, hedef, buf, {
          basla: t,
          sure: 0.032,
          filtreTip: 'bandpass',
          frek: 2500 * jitter,
          bitisFrek: 1400 * jitter,
          q: 3.1,
          seviye: 0.62 * g,
          atak: 0.001,
        });

        ton(c, hedef, {
          tip: 'triangle',
          frek: 560 * jitter,
          bitisFrek: 185 * jitter,
          basla: t,
          sure: 0.046,
          seviye: 0.58 * g,
          atak: 0.001,
        });

        ton(c, hedef, {
          tip: 'sine',
          frek: 1380 * jitter,
          bitisFrek: 880 * jitter,
          basla: t,
          sure: 0.022,
          seviye: 0.24 * g,
          atak: 0.001,
        });
      });
    },

    // Çizgi film tarzı tokat: "ŞLAK!"
    tokat() {
      cal((c, hedef, buf, t) => {
        gurultu(c, hedef, buf, {
          basla: t,
          sure: 0.085,
          filtreTip: 'highpass',
          frek: 1650,
          bitisFrek: 3100,
          q: 0.9,
          seviye: 0.92,
          atak: 0.001,
        });

        gurultu(c, hedef, buf, {
          basla: t,
          sure: 0.055,
          filtreTip: 'bandpass',
          frek: 1050,
          q: 1.4,
          seviye: 0.65,
          atak: 0.001,
        });

        ton(c, hedef, {
          tip: 'sine',
          frek: 640,
          bitisFrek: 110,
          basla: t,
          sure: 0.09,
          seviye: 0.78,
          atak: 0.001,
        });

        ton(c, hedef, {
          tip: 'triangle',
          frek: 1020,
          bitisFrek: 240,
          basla: t,
          sure: 0.042,
          seviye: 0.36,
          atak: 0.001,
        });
      });
    },

    // Çift zar için sıcak, yükselen 3 notalı kutlama üçlüsü
    cift() {
      cal((c, hedef, _buf, t) => {
        const notalar = [523.25, 659.25, 783.99]; // C5, E5, G5
        notalar.forEach((f, i) => {
          const basla = t + i * 0.075;
          const sure = i === 2 ? 0.34 : 0.2;
          ton(c, hedef, {
            tip: 'triangle',
            frek: f,
            basla,
            sure,
            seviye: 0.48,
            atak: 0.008,
          });
          ton(c, hedef, {
            tip: 'sine',
            frek: f * 2,
            basla,
            sure: sure * 0.85,
            seviye: 0.2,
            atak: 0.006,
          });
        });
      });
    },

    // Tahta üzerinde yumuşak ahşap piyon adım tıkırtısı
    adim() {
      cal((c, hedef, buf, t) => {
        const jitter = 0.96 + Math.random() * 0.08;
        ton(c, hedef, {
          tip: 'sine',
          frek: 340 * jitter,
          bitisFrek: 150 * jitter,
          basla: t,
          sure: 0.036,
          seviye: 0.32,
          atak: 0.002,
        });
        gurultu(c, hedef, buf, {
          basla: t,
          sure: 0.018,
          filtreTip: 'bandpass',
          frek: 1150 * jitter,
          q: 2.2,
          seviye: 0.14,
          atak: 0.001,
        });
      });
    },

    // Seviye 0..4 yükselen marimba/ahşap blok inşaat sesi; 4 (Otel) altın akor ekler
    banknot(i = 0) {
      cal((c, hedef, buf, t) => {
        gurultu(c, hedef, buf, {basla:t, sure:.12, frek:2850+(i%3)*370, bitisFrek:780, seviye:.21});
      });
    },

    deste() {
      cal((c, hedef, buf, t) => {
        gurultu(c, hedef, buf, {basla:t, sure:.08, frek:580, bitisFrek:280, seviye:.3});
        ton(c, hedef, {tip:'sine', basla:t, frek:132, bitisFrek:62, sure:.115, seviye:.32});
      });
    },

    kartSec() {
      cal((c, hedef, buf, t) => {
        // Kartın çekilmesi ve çevrilmesi.
        gurultu(c, hedef, buf, { basla:t, sure:.105, frek:4200, bitisFrek:1250, seviye:.24 });
        ton(c, hedef, { tip:'sine', basla:t+.36, frek:185, bitisFrek:68, sure:.14, seviye:.47 });
        gurultu(c, hedef, buf, { basla:t+.36, sure:.055, frek:760, seviye:.36 });
      });
    },

    insaat(seviye = 0) {
      cal((c, hedef, buf, t) => {
        const s = Math.max(0, Math.min(4, Math.floor(Number.isFinite(seviye) ? seviye : 0)));
        const dizi = [392.0, 440.0, 523.25, 659.25, 783.99]; // G4, A4, C5, E5, G5
        const f = dizi[s];

        // Marimba / ahşap blok gövdesi
        ton(c, hedef, {
          tip: 'triangle',
          frek: f,
          bitisFrek: f * 0.992,
          basla: t,
          sure: 0.16,
          seviye: 0.56,
          atak: 0.003,
        });
        // Ahşap üst harmonik tınısı
        ton(c, hedef, {
          tip: 'sine',
          frek: f * 2,
          basla: t,
          sure: 0.075,
          seviye: 0.24,
          atak: 0.002,
        });
        // Kısa dokunsal blok tıkırtısı
        gurultu(c, hedef, buf, {
          basla: t,
          sure: 0.02,
          filtreTip: 'bandpass',
          frek: 1700 + s * 220,
          q: 3.0,
          seviye: 0.22,
          atak: 0.001,
        });

        // Seviye 4 (Otel): zengin 2 notalı altın akor
        if (s === 4) {
          const akor = [1046.5, 1318.51]; // C6 + E6
          for (const af of akor) {
            ton(c, hedef, {
              tip: 'triangle',
              frek: af,
              basla: t + 0.06,
              sure: 0.42,
              seviye: 0.36,
              atak: 0.008,
            });
            ton(c, hedef, {
              tip: 'sine',
              frek: af * 1.5,
              basla: t + 0.065,
              sure: 0.32,
              seviye: 0.14,
              atak: 0.01,
            });
          }
        }
      });
    },

    // Para kazanma: parlak çift madeni para çınlaması; ödeme: yumuşak alçalan ton
    para(arti = true) {
      cal((c, hedef, _buf, t) => {
        if (arti) {
          const ciftler = [
            { dt: 0.0, f: 987.77, sure: 0.12 }, // B5
            { dt: 0.068, f: 1318.51, sure: 0.24 }, // E6
          ];
          for (const n of ciftler) {
            ton(c, hedef, {
              tip: 'sine',
              frek: n.f,
              basla: t + n.dt,
              sure: n.sure,
              seviye: 0.46,
              atak: 0.002,
            });
            ton(c, hedef, {
              tip: 'sine',
              frek: n.f * 2.5,
              basla: t + n.dt,
              sure: 0.045,
              seviye: 0.13,
              atak: 0.001,
            });
          }
        } else {
          const inis = [
            { dt: 0.0, f: 293.66, bitis: 277.18, sure: 0.12 }, // D4
            { dt: 0.085, f: 220.0, bitis: 196.0, sure: 0.18 }, // A3 -> G3
          ];
          for (const n of inis) {
            ton(c, hedef, {
              tip: 'triangle',
              frek: n.f,
              bitisFrek: n.bitis,
              basla: t + n.dt,
              sure: n.sure,
              seviye: 0.32,
              atak: 0.008,
            });
          }
        }
      });
    },

    // Rize Şans kartları için gizemli, yükselen 3 notalı parıltı
    sans() {
      cal((c, hedef, _buf, t) => {
        const notalar = [587.33, 739.99, 987.77]; // D5, F#5, B5
        notalar.forEach((f, i) => {
          const basla = t + i * 0.072;
          const sure = i === 2 ? 0.36 : 0.22;
          ton(c, hedef, {
            tip: 'sine',
            frek: f,
            basla,
            sure,
            seviye: 0.38,
            atak: 0.008,
          });
          ton(c, hedef, {
            tip: 'sine',
            frek: f * 2.005,
            basla: basla + 0.008,
            sure: sure * 0.9,
            seviye: 0.16,
            atak: 0.012,
          });
        });
      });
    },

    // Havalimanı uçuşu için akıcı, yükselen bant-geçişli rüzgar uğultusu
    ucus() {
      cal((c, hedef, buf, t) => {
        gurultu(c, hedef, buf, {
          basla: t,
          sure: 0.44,
          filtreTip: 'bandpass',
          frek: 320,
          bitisFrek: 2200,
          q: 2.2,
          seviye: 0.56,
          atak: 0.14,
        });
        ton(c, hedef, {
          tip: 'sine',
          frek: 390,
          bitisFrek: 920,
          basla: t + 0.04,
          sure: 0.36,
          seviye: 0.1,
          atak: 0.12,
        });
      });
    },

    // Atmosferik derin oyuk ahşap tıkırtısı / orman işareti
    orman() {
      cal((c, hedef, buf, t) => {
        const vuruslar = [
          { dt: 0.0, f: 215, bitis: 145, sev: 0.54 },
          { dt: 0.135, f: 175, bitis: 120, sev: 0.44 },
        ];
        for (const v of vuruslar) {
          ton(c, hedef, {
            tip: 'sine',
            frek: v.f,
            bitisFrek: v.bitis,
            basla: t + v.dt,
            sure: 0.13,
            seviye: v.sev,
            atak: 0.003,
          });
          gurultu(c, hedef, buf, {
            basla: t + v.dt,
            sure: 0.045,
            filtreTip: 'bandpass',
            frek: 520,
            q: 4.8,
            seviye: v.sev * 0.5,
            atak: 0.002,
          });
        }
        // Hafif derin orman tınısı
        ton(c, hedef, {
          tip: 'triangle',
          frek: 110,
          bitisFrek: 98,
          basla: t + 0.02,
          sure: 0.32,
          seviye: 0.16,
          atak: 0.04,
        });
      });
    },

    // Coşkulu 4 notalı zafer fanfarı
    zafer() {
      cal((c, hedef, _buf, t) => {
        const fanfar = [
          { dt: 0.0, f: 523.25, sure: 0.16 }, // C5
          { dt: 0.11, f: 659.25, sure: 0.16 }, // E5
          { dt: 0.22, f: 783.99, sure: 0.18 }, // G5
          { dt: 0.34, f: 1046.5, sure: 0.55 }, // C6
        ];
        for (const n of fanfar) {
          ton(c, hedef, {
            tip: 'triangle',
            frek: n.f,
            basla: t + n.dt,
            sure: n.sure,
            seviye: 0.48,
            atak: 0.008,
          });
          ton(c, hedef, {
            tip: 'sine',
            frek: n.f * 2,
            basla: t + n.dt,
            sure: n.sure * 0.85,
            seviye: 0.2,
            atak: 0.01,
          });
        }
        // Son notayı zenginleştiren sıcak alt armoni (E5 + G5)
        for (const destek of [659.25, 783.99]) {
          ton(c, hedef, {
            tip: 'triangle',
            frek: destek,
            basla: t + 0.34,
            sure: 0.52,
            seviye: 0.24,
            atak: 0.014,
          });
        }
      });
    },

    // Rakip karesine inince kısa, tok "eyvah!" gerilim uyarısı
    eyvah(buyuk = false) {
      cal((c, hedef, buf, t) => {
        // Derin bas düşüşü (mideye oturan anlık darbe)
        ton(c, hedef, {
          tip: 'sine',
          frek: buyuk ? 128 : 148,
          bitisFrek: buyuk ? 56 : 74,
          basla: t,
          sure: buyuk ? 0.34 : 0.24,
          seviye: buyuk ? 0.68 : 0.48,
          atak: 0.004,
        });
        // Kısa gergin minör düşüş notaları (E4 -> Eb4 / D4)
        ton(c, hedef, {
          tip: 'triangle',
          frek: 311.13,
          bitisFrek: 277.18,
          basla: t + 0.015,
          sure: buyuk ? 0.28 : 0.2,
          seviye: buyuk ? 0.26 : 0.18,
          atak: 0.006,
        });
        if (buyuk) {
          gurultu(c, hedef, buf, {
            basla: t,
            sure: 0.12,
            filtreTip: 'lowpass',
            frek: 360,
            q: 1.3,
            seviye: 0.28,
          });
        }
      });
    },

    // Büyük kira düşüşü için tok deprem / tahta gümbürtüsü
    deprem() {
      cal((c, hedef, buf, t) => {
        // Derin bas darbe (115Hz -> 34Hz)
        ton(c, hedef, {
          tip: 'sine',
          frek: 118,
          bitisFrek: 34,
          basla: t,
          sure: 0.34,
          seviye: 0.85,
          atak: 0.002,
        });
        // Ahşap masa tınlaması
        ton(c, hedef, {
          tip: 'triangle',
          frek: 210,
          bitisFrek: 68,
          basla: t,
          sure: 0.18,
          seviye: 0.42,
          atak: 0.002,
        });
        // Kısa çarpma gürültüsü
        gurultu(c, hedef, buf, {
          basla: t,
          sure: 0.16,
          filtreTip: 'lowpass',
          frek: 420,
          q: 1.4,
          seviye: 0.52,
        });
      });
    },

    // Fiş / kâğıt yırtılma ("cırttt!") sesi
    yirtilma() {
      cal((c, hedef, buf, t) => {
        for (let i = 0; i < 9; i++) {
          const dt = i * 0.026;
          const frek = 2100 + i * 210 + (Math.random() - 0.5) * 320;
          gurultu(c, hedef, buf, {
            basla: t + dt,
            sure: 0.036,
            filtreTip: 'bandpass',
            frek,
            q: 2.6,
            seviye: i === 8 ? 0.42 : 0.24 + (i / 9) * 0.14,
          });
        }
        // Son kopma tıkı
        gurultu(c, hedef, buf, {
          basla: t + 0.23,
          sure: 0.055,
          filtreTip: 'highpass',
          frek: 1650,
          q: 1.2,
          seviye: 0.3,
        });
      });
    },

    // Havai fişek: yükselen ıslık + kutlama patlaması + çıtırtı kıvılcımları
    havaiFisek(i = 0) {
      cal((c, hedef, buf, t) => {
        const sira = Number.isFinite(i) ? i : 0;
        const tonKayma = 0.94 + ((sira % 4) * 0.045) + (Math.random() - 0.5) * 0.04;

        // 1. Kısa yükselen ıslık (sine 620Hz -> 1450Hz)
        ton(c, hedef, {
          tip: 'sine',
          frek: 620 * tonKayma,
          bitisFrek: 1450 * tonKayma,
          basla: t,
          sure: 0.36,
          seviye: 0.16,
          atak: 0.04,
        });
        gurultu(c, hedef, buf, {
          basla: t + 0.02,
          sure: 0.28,
          filtreTip: 'bandpass',
          frek: 1100 * tonKayma,
          bitisFrek: 2450 * tonKayma,
          q: 3.2,
          seviye: 0.09,
          atak: 0.05,
        });

        // 2. Zirvede tok ve canlı kutlama patlaması
        const patla = t + 0.4;
        gurultu(c, hedef, buf, {
          basla: patla,
          sure: 0.22,
          filtreTip: 'bandpass',
          frek: 1380 * tonKayma,
          bitisFrek: 420,
          q: 1.35,
          seviye: 0.62,
          atak: 0.002,
        });
        ton(c, hedef, {
          tip: 'sine',
          frek: 158 * tonKayma,
          bitisFrek: 46,
          basla: patla,
          sure: 0.2,
          seviye: 0.54,
          atak: 0.002,
        });

        // 3. 4 minik yüksek çıtırtı kıvılcımı
        const citirtilar = [0.06, 0.13, 0.21, 0.29];
        for (let k = 0; k < citirtilar.length; k++) {
          const dt = citirtilar[k] + (Math.random() - 0.5) * 0.025;
          const frek = 3300 + k * 420 + Math.random() * 550;
          gurultu(c, hedef, buf, {
            basla: patla + dt,
            sure: 0.028,
            filtreTip: 'bandpass',
            frek,
            q: 2.8,
            seviye: 0.24 - k * 0.025,
            atak: 0.001,
          });
          ton(c, hedef, {
            tip: 'sine',
            frek: 2250 + k * 340 + Math.random() * 300,
            bitisFrek: 1700,
            basla: patla + dt,
            sure: 0.042,
            seviye: 0.085,
            atak: 0.001,
          });
        }
      });
    },
  };
}
