import * as THREE from 'three';
import { yapiNokta } from './tahtaVeri.js';

// Tutarlar oyundaki gibi bin cinsinden. Tek banknotu da küçük kupürlere böl.
export function kupurler(tutar) {
  const liste = [];
  let kalan = tutar;
  for (const deger of [500, 200, 100, 50, 20, 10, 5, 1]) {
    if (deger > tutar / 2) continue;
    while (kalan >= deger) {
      liste.push(deger);
      kalan -= deger;
    }
  }
  if (kalan > 0) liste.push(kalan);
  return liste;
}

function banknot(deger) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 240;
  const g = c.getContext('2d');
  const renk = deger >= 200 ? '#534278' : deger >= 100 ? '#13654d' :
    deger >= 50 ? '#9f4231' : deger >= 10 ? '#205782' : '#965616';
  g.fillStyle = '#fff3cf';
  g.fillRect(0,0,512,240);
  g.fillStyle = g.strokeStyle = renk;
  g.lineWidth = 7;
  g.strokeRect(10,10,492,220);
  g.lineWidth = 2;
  g.strokeRect(19,19,474,202);
  // Kaçkar silsilesi ve sırtın üzerinde Zil Kale.
  g.save();
  g.beginPath();
  g.rect(119,24,274,192);
  g.clip();
  g.globalAlpha = .65;
  const zirve = new Path2D('M110 139 L148 77 162 88 190 48 228 119 252 87 290 133 328 81 347 99 390 67 405 119');
  g.stroke(zirve);
  for (let i=0;i<23;i++) {
    g.translate(0,4);
    g.globalAlpha = .33;
    g.stroke(zirve);
  }
  g.restore();
  g.fill(new Path2D('M318 181 L342 155 342 130 349 130 349 136 354 136 354 130 361 130 361 148 369 145 369 113 376 113 376 119 381 119 381 113 388 113 388 166 396 181 Z'));
  g.save();
  g.fillStyle='#fff3cf';
  for (const x of [348,354,374,381]) g.fillRect(x,150,3,8);
  g.restore();
  g.globalAlpha = .22;
  for (let i=0; i<40; i++) {
    g.beginPath();
    g.ellipse(256,120,100,68,i*Math.PI/40,0,2*Math.PI);
    g.stroke();
  }
  g.globalAlpha = 1;
  g.textAlign = 'center';
  g.font = 'bold 29px Georgia';
  g.fillText('RİZE TURU',256,53);
  g.font = 'bold 116px Georgia';
  g.save();
  g.strokeStyle='#fff3cf';
  g.lineWidth=9;
  g.strokeText(deger,256,164,181);
  g.restore();
  g.fillText(deger,256,164,181);
  g.font = 'bold 26px Georgia';
  g.fillText('K',256,207);
  g.font='bold 15px Georgia';
  g.fillText('KAÇKAR',166,204);
  g.fillText('ZİL KALE',347,204);
  for (const x of [72,440]) {
    g.fillRect(x-44,25,88,190);
    g.fillStyle = '#fff3cf';
    g.font = 'bold 44px Georgia';
    g.fillText(deger,x,85,78);
    for (const yan of [-1,1]) {
      g.beginPath();
      g.ellipse(x+yan*13,144,9,25,yan*.55,0,Math.PI*2);
      g.fill();
    }
    g.fillStyle = renk;
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide});
}

export function masayaOde(masa, id, tutar, ses, say, teslim) {
  const hedef = yapiNokta(id);
  const merkez = hedef.clone().multiplyScalar(.56);
  const degerler = kupurler(tutar);
  let sayilan = 0;
  const malzemeler = new Map();
  const kagitlar = degerler.map(deger => {
    const geo = new THREE.PlaneGeometry(2.18,1.02,14,4);
    if (!malzemeler.has(deger)) malzemeler.set(deger,banknot(deger));
    const kagit = new THREE.Mesh(geo,malzemeler.get(deger));
    kagit.visible = false;
    kagit.castShadow = true;
    masa.add(kagit);
    return kagit;
  });
  const son = kagitlar.length-1;
  const aralik = Math.min(.155,.95/Math.max(1,son));
  const topla = .86 + son*aralik;
  const varis = topla + .72;
  let sikisti = false;
  let zaman = 0, verildi = false;
  function temizle() {
    kagitlar.forEach(k => k.removeFromParent());
    kagitlar.forEach(k => k.geometry.dispose());
    malzemeler.forEach(m => { m.map.dispose(); m.dispose(); });
  }
  function guncelle(dt) {
    zaman += dt;
    const yumusat = THREE.MathUtils.smoothstep;
    const yol = yumusat(zaman,topla+.12,varis);
    const baski = Math.sin(Math.PI*yumusat(zaman,varis-.14,varis+.09));
    const kapan = yumusat(zaman,varis+.045,varis+.44);
    if (!sikisti && zaman >= varis-.10) {
      sikisti = true;
      ses?.deste?.();
    }
    kagitlar.forEach((k,i) => {
      const t = zaman-i*aralik;
      if (t < 0) return;
      if (!k.visible) {
        sayilan += degerler[i];
        say(sayilan);
        ses?.banknot?.(i);
      }
      k.visible = true;
      const birak = yumusat(t,0,.46);
      const dagilim = (i-son/2)*Math.min(.53,3/Math.max(1,son));
      const ac = 1-yumusat(zaman,topla,topla+.27);
      const kay = (1-birak)*2.32 + .23*(1-yumusat(t,.31,.66));
      const faz = i*2.4;
      const esne = (1-yumusat(t,.28,.58))*.13 + Math.sin(yol*Math.PI)*.054;
      const pos = k.geometry.attributes.position;
      for (let j=0; j<pos.count; j++) {
        const x = pos.getX(j);
        pos.setZ(j, esne * (x*x + .38*Math.sin(3*x + faz + t*10) + .26));
      }
      pos.needsUpdate = true;
      const yan = dagilim*ac;
      k.position.lerpVectors(merkez,hedef,yol);
      k.position.x += (kay+yan)*Math.SQRT1_2;
      k.position.z += (kay-yan)*Math.SQRT1_2;
      k.position.y = .047 + (.018+i*.023)*(1-.78*baski)*(1-kapan)
        + (1-birak)*1.55 + Math.sin(yol*Math.PI)*.44;
      k.rotation.set(-Math.PI/2 + (1-birak)*.68,Math.PI/4 + yan*.19 + Math.sin(faz)*(.09*ac + (1-birak)*.28),0,'YXZ');
      const boy = (1-.56*yol)*(1-kapan);
      k.scale.set(boy*(1+.065*baski),boy*(1-.09*baski),1);
    });
    if (!verildi && zaman >= varis) {
      verildi = true;
      teslim();
    }
    if (kapan < 1) return true;
    temizle();
    return false;
  }
  return {guncelle, cancel:temizle};
}

// Kira odeme animasyonu: banknotlar odeyen karakterden cikip inilen mulkun onundeki bos masa zeminine
// (zarlarin disinda) tek tek fiziksel olarak dizilir, sonra deste olup alan karaktere ucar.
export function masadaKiraOde(masa, kareId, basNokta, bitNokta, tutar, ses, sayOdeyen, damgaCb, kesCb, teslim) {
  const bas = new THREE.Vector3(basNokta?.x ?? 0, (basNokta?.y ?? 0) + 0.55, basNokta?.z ?? 0);
  const bit = new THREE.Vector3(bitNokta?.x ?? 0, (bitNokta?.y ?? 0) + 0.75, bitNokta?.z ?? 0);
  const hedefKare = yapiNokta(Number.isInteger(kareId) ? kareId : 3);
  const merkez = hedefKare.clone().multiplyScalar(0.56);
  merkez.y = 0.048;

  const degerler = kupurler(Math.max(1, Math.round(tutar)));
  let sayilan = 0;
  const malzemeler = new Map();
  const kagitlar = degerler.map(deger => {
    const geo = new THREE.PlaneGeometry(2.05, 0.96, 14, 4);
    if (!malzemeler.has(deger)) malzemeler.set(deger, banknot(deger));
    const kagit = new THREE.Mesh(geo, malzemeler.get(deger));
    kagit.visible = false;
    kagit.castShadow = true;
    masa.add(kagit);
    return kagit;
  });

  const son = kagitlar.length - 1;
  const aralik = Math.min(0.145, 0.85 / Math.max(1, son));
  const dizilimBitis = 0.48 + son * aralik;
  const topla = dizilimBitis + 0.56;
  const varis = topla + 0.74;
  let damgalandi = false;
  let sikisti = false;
  let zaman = 0;
  let verildi = false;

  function temizle() {
    kagitlar.forEach(k => k.removeFromParent());
    kagitlar.forEach(k => k.geometry.dispose());
    malzemeler.forEach(m => { m.map.dispose(); m.dispose(); });
  }

  function guncelle(dt) {
    zaman += dt;
    const yumusat = THREE.MathUtils.smoothstep;
    const yol = yumusat(zaman, topla + 0.1, varis);
    const baski = Math.sin(Math.PI * yumusat(zaman, varis - 0.14, varis + 0.08));
    const kapan = yumusat(zaman, varis - 0.04, varis + 0.24);

    if (!damgalandi && zaman >= dizilimBitis - 0.04) {
      damgalandi = true;
      damgaCb?.();
    }
    if (!sikisti && zaman >= topla) {
      sikisti = true;
      ses?.deste?.();
      kesCb?.();
    }

    kagitlar.forEach((k, i) => {
      const t = zaman - i * aralik;
      if (t < 0) return;
      if (!k.visible) {
        sayilan += degerler[i];
        sayOdeyen?.(sayilan);
        ses?.banknot?.(i);
      }
      k.visible = true;

      const birak = yumusat(t, 0, 0.44);
      const dagilim = (i - son / 2) * Math.min(0.5, 2.8 / Math.max(1, son));
      const ac = 1 - yumusat(zaman, topla - 0.06, topla + 0.22);
      const faz = i * 2.4;
      const esne = (1 - yumusat(t, 0.28, 0.56)) * 0.13 + Math.sin(yol * Math.PI) * 0.06;

      const pos = k.geometry.attributes.position;
      for (let j = 0; j < pos.count; j++) {
        const x = pos.getX(j);
        pos.setZ(j, esne * (x * x + 0.36 * Math.sin(3 * x + faz + t * 10) + 0.24));
      }
      pos.needsUpdate = true;

      const yan = dagilim * ac;
      const masaNokta = new THREE.Vector3(
        merkez.x + yan * Math.SQRT1_2,
        0.048 + (0.018 + i * 0.022),
        merkez.z - yan * Math.SQRT1_2
      );

      if (yol <= 0) {
        // Asama 1: odeyen karakterden mulkun onundeki bos masa zeminine fiziksel dizilim
        k.position.lerpVectors(bas, masaNokta, birak);
        k.position.y = masaNokta.y + Math.sin(birak * Math.PI) * 1.15 + (1 - birak) * 0.45;
      } else {
        // Asama 2: deste toplanip alan oyuncunun karakterine ucar
        k.position.lerpVectors(masaNokta, bit, yol);
        k.position.y = masaNokta.y * (1 - 0.75 * baski) * (1 - kapan)
          + bit.y * yol + Math.sin(yol * Math.PI) * 1.25;
      }

      k.rotation.set(
        -Math.PI / 2 + (1 - birak) * 0.65 - Math.sin(yol * Math.PI) * 0.28,
        Math.PI / 4 + yan * 0.18 + Math.sin(faz) * (0.09 * ac + (1 - birak) * 0.26),
        0,
        'YXZ'
      );

      const boy = (0.7 + 0.3 * birak) * (1 - 0.48 * yol) * (1 - kapan);
      k.scale.set(boy * (1 + 0.06 * baski), boy * (1 - 0.08 * baski), 1);
    });

    if (!verildi && zaman >= varis) {
      verildi = true;
      teslim?.();
    }
    if (kapan < 1) return true;
    temizle();
    return false;
  }

  return { guncelle, cancel: temizle };
}
