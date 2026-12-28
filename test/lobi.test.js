import { test } from 'node:test';
import assert from 'node:assert/strict';
import { karakterDurumu } from '../src/v3/lobi.js';

test('karakter düğmesi: bağlı birinin karakteri kapalı, kopuk oyuncununki seçilebilir', () => {
  const oda = { sen: 0, oyuncular: [
    { koltuk: 0, karakter: 0, bagli: true },
    { koltuk: 1, karakter: 1, bagli: true },
    { koltuk: 2, karakter: 2, bagli: false },
  ] };
  assert.deepEqual([0, 1, 2, 3].map((id) => karakterDurumu(oda, id)), [
    { kapali: false, secili: true },
    { kapali: true, secili: false },
    { kapali: false, secili: false },
    { kapali: false, secili: false },
  ]);
});
