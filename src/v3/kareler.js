// Ortak oyun verisi: hem ekran hem sunucu kullanir (three yok)

// 32 karelik Rize Turu duzeni (kisa, net isimler + arka 3B yapi arsasi renkleri)
export const KARELER = [
  { id: 0, ad: 'BAŞLANGIÇ', fiyat: '', renk: '#d48244', arsa: '#283d36', tur: 'kose', ikon: 'baslangic' },
  { id: 1, ad: 'DEREPAZARI', fiyat: '60K', renk: '#2f968e', arsa: '#3d706c', tur: 'mulk', ikon: '' },
  { id: 2, ad: 'İYİDERE', fiyat: '60K', renk: '#2f968e', arsa: '#3d706c', tur: 'mulk', ikon: '' },
  { id: 3, ad: 'KALKANDERE', fiyat: '80K', renk: '#2f968e', arsa: '#3d706c', tur: 'mulk', ikon: '' },
  { id: 4, ad: 'RİZE LİMANI', fiyat: '200K', renk: '#3d80b8', arsa: '#395a73', tur: 'gezi', ikon: 'liman' },
  { id: 5, ad: 'GÜNEYSU', fiyat: '100K', renk: '#c98e30', arsa: '#7c653b', tur: 'mulk', ikon: '' },
  { id: 6, ad: 'ÇAYELİ', fiyat: '120K', renk: '#c98e30', arsa: '#7c653b', tur: 'mulk', ikon: '' },
  { id: 7, ad: 'PAZAR', fiyat: '120K', renk: '#c98e30', arsa: '#7c653b', tur: 'mulk', ikon: '' },

  { id: 8, ad: 'ORMANLIK ALAN', fiyat: '', renk: '#498c46', arsa: '#25452b', tur: 'kose', ikon: 'orman' },
  { id: 9, ad: 'ARDEŞEN', fiyat: '140K', renk: '#b84c42', arsa: '#784440', tur: 'mulk', ikon: '' },
  { id: 10, ad: 'HEMŞİN', fiyat: '140K', renk: '#b84c42', arsa: '#784440', tur: 'mulk', ikon: '' },
  { id: 11, ad: 'ÇAMLIHEMŞİN', fiyat: '160K', renk: '#b84c42', arsa: '#784440', tur: 'mulk', ikon: '' },
  { id: 12, ad: 'ŞANS', fiyat: '', renk: '#886bb5', arsa: '#453e59', tur: 'sans', ikon: 'sans' },
  { id: 13, ad: 'FINDIKLI', fiyat: '180K', renk: '#4e994a', arsa: '#426b40', tur: 'mulk', ikon: '' },
  { id: 14, ad: 'ZİL KALE', fiyat: '200K', renk: '#3d80b8', arsa: '#395a73', tur: 'gezi', ikon: 'kale' },
  { id: 15, ad: 'İKİZDERE', fiyat: '200K', renk: '#4e994a', arsa: '#426b40', tur: 'mulk', ikon: '' },

  { id: 16, ad: 'ÇAY FESTİVALİ', fiyat: '', renk: '#c45643', arsa: '#4a302d', tur: 'kose', ikon: 'festival' },
  { id: 17, ad: 'FIRTINA', fiyat: '220K', renk: '#b05689', arsa: '#6e455d', tur: 'mulk', ikon: '' },
  { id: 18, ad: 'PALOVİT', fiyat: '200K', renk: '#3d80b8', arsa: '#395a73', tur: 'gezi', ikon: 'selale' },
  { id: 19, ad: 'GİTO', fiyat: '240K', renk: '#b05689', arsa: '#6e455d', tur: 'mulk', ikon: '' },
  { id: 20, ad: 'ŞANS', fiyat: '', renk: '#886bb5', arsa: '#453e59', tur: 'sans', ikon: 'sans' },
  { id: 21, ad: 'ELEVİT', fiyat: '260K', renk: '#cc6d35', arsa: '#7c5136', tur: 'mulk', ikon: '' },
  { id: 22, ad: 'POKUT', fiyat: '280K', renk: '#cc6d35', arsa: '#7c5136', tur: 'mulk', ikon: '' },
  { id: 23, ad: 'HUSER', fiyat: '280K', renk: '#cc6d35', arsa: '#7c5136', tur: 'mulk', ikon: '' },

  { id: 24, ad: 'HAVALİMANI', fiyat: '', renk: '#4e8bb5', arsa: '#2c4659', tur: 'kose', ikon: 'havalimani' },
  { id: 25, ad: 'AYDER', fiyat: '200K', renk: '#3d80b8', arsa: '#395a73', tur: 'gezi', ikon: 'yayla' },
  { id: 26, ad: 'ANZER', fiyat: '320K', renk: '#c7a438', arsa: '#786939', tur: 'mulk', ikon: '' },
  { id: 27, ad: 'OVİT', fiyat: '320K', renk: '#c7a438', arsa: '#786939', tur: 'mulk', ikon: '' },
  { id: 28, ad: 'ŞANS', fiyat: '', renk: '#886bb5', arsa: '#453e59', tur: 'sans', ikon: 'sans' },
  { id: 29, ad: 'RİZE KALESİ', fiyat: '350K', renk: '#c9bd9b', arsa: '#6e695a', tur: 'mulk', ikon: '' },
  { id: 30, ad: 'VERGİ', fiyat: '%8', renk: '#74848f', arsa: '#3f494f', tur: 'vergi', ikon: 'vergi' },
  { id: 31, ad: 'RİZE MERKEZ', fiyat: '400K', renk: '#c9bd9b', arsa: '#6e695a', tur: 'mulk', ikon: '' },
];

// Kozmetik karakter kataloğu (gerçek hayat hibrit karakterleri + ilerideki Blender finisher kancaları)
export const KARAKTER_KATALOG = [
  { id: 'koto', ad: 'Koto', s: 'koto', c: '#7fa65a', portre: '/karakter/koto_portre.png', finisher: 'koto' },
  { id: 'teyze', ad: 'Fadime', s: 'teyze', c: '#d8473c', portre: null, finisher: 'fadime' },
  { id: 'balikci', ad: 'Temel', s: 'balikci', c: '#e0a72e', portre: null, finisher: 'temel' },
  { id: 'anil', ad: 'Anıl', s: 'anil', c: '#4b9fd6', portre: null, finisher: 'anil' },
  { id: 'jokman', ad: 'Jokman', s: 'jokman', c: '#e0a72e', portre: null, finisher: 'jokman' },
  { id: 'kemence', ad: 'Dursun', s: 'kemence', c: '#4b9fd6', portre: null, finisher: 'dursun' },
  { id: 'coban', ad: 'İdris', s: 'coban', c: '#62ad55', portre: null, finisher: 'idris' },
];

// Aktif 4 masa koltuğu (sira = karakter numarasi)
export const OY = [
  KARAKTER_KATALOG[0], // Koto (yeşil)
  KARAKTER_KATALOG[4], // Jokman (sarı - uzun gri kaban + kendi kendine konuşma!)
  KARAKTER_KATALOG[3], // Anıl (mavi - lacivert takım elbise!)
  KARAKTER_KATALOG[1], // Fadime (kırmızı)
];
