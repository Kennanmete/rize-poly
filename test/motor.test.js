import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KARELER, OY } from '../src/v3/kareler.js';
import { oyunMotoruOlustur } from '../src/v3/oyunMotoru.js';

const yeniMotor = (ek = {}) => oyunMotoruOlustur({ OY, KARELER, ...ek });

test('herkes katılır, kimse bot değildir', () => {
  const m = yeniMotor();
  assert.equal(m.aktifOyuncu, 0);
  assert.deepEqual(m.oyuncular.map(o => [o.id, o.bot, o.iflas, !!o.yok]), [0, 1, 2, 3].map(id => [id, false, false, false]));
});

test('katılmayanlar oyunda sayılmaz', () => {
  const m = yeniMotor(); m.sifirla({ katilanlar: [1, 3], ilk: 3 });
  assert.equal(m.aktifOyuncu, 3);
  assert.equal(m.oyuncular[0].yok, true);
  assert.equal(m.oyuncular[0].iflas, true);
  assert.equal(m.oyuncular[0].para, 0);
  assert.equal(m.kazananKontrol(), null);
  assert.equal(m.siradakiOyuncu(), 1);
});

test('ilk verilmezse ilk katılan başlar', () => {
  const m = yeniMotor(); m.sifirla({ katilanlar: [2, 3] });
  assert.equal(m.aktifOyuncu, 2);
});

test('durum başka motora aynen geçer', () => {
  const a = yeniMotor(); a.satinAl(0, 1, 2);
  const b = yeniMotor(); b.durumYukle(a.durumAl());
  assert.deepEqual(b.durumAl(), a.durumAl());
  assert.equal(b.kiraHesapla(1), a.kiraHesapla(1));
});

test('alınan ve yüklenen durum kopyadır', () => {
  const a = yeniMotor();
  const durum = a.durumAl();
  durum.oyuncular[0].para = 1;
  assert.equal(a.oyuncular[0].para, 1500);
  const b = yeniMotor(); b.durumYukle(durum); b.oyuncular[0].para = 2;
  assert.equal(durum.oyuncular[0].para, 1);
});

test('zar verilen rastgelelikten gelir', () => {
  assert.deepEqual(yeniMotor({ rastgele: () => 0 }).zarAt(), { d1: 1, d2: 1, toplam: 2, cift: true });
});

test('şans destesi verilen rastgelelikle karılır', () => {
  let cagri = 0;
  const m = yeniMotor({ rastgele: () => { cagri++; return 0; } });
  assert.equal(cagri, 13);
  cagri = 0; m.sifirla();
  assert.equal(cagri, 13);
  assert.equal(m.sansCek(0).id, yeniMotor({ rastgele: () => 0 }).sansCek(0).id);
});
