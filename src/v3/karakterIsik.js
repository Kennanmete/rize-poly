import * as THREE from 'three';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/**
 * Karakter sprite'ının MeshStandardMaterial'ını xprite-lighter / REPLACED
 * tarzı 2.5D piksel-art normal-map ışıklandırmasıyla yükseltir.
 *
 * @param {THREE.MeshStandardMaterial} mat
 * @param {{ rim?: { value: THREE.Vector3 }, yan?: { value: number }, tx?: { value: number }, uRain?: { value: number } }} opts
 * @returns {{ uAktif: { value: number }, uRain: { value: number } }}
 */
export function karakterMalzemeYukselt(mat, { rim, yan, tx, uRain } = {}) {
  const rimU = rim ?? { value: new THREE.Vector3(0.8, 1.0, 1.0) };
  const yanU = yan ?? { value: 0 };
  const txU = tx ?? { value: 1 / 432 };
  const uAktif = { value: 0 };
  const rainU = uRain ?? { value: 0 };

  if (mat.normalScale) mat.normalScale.set(1.65, 1.65);
  else mat.normalScale = new THREE.Vector2(1.65, 1.65);
  mat.roughness = 0.68;
  mat.metalness = 0.08;
  mat.customProgramCacheKey = () => 'karakter_isik_xprite_v1';

  mat.onBeforeCompile = (s) => {
    s.uniforms.rim = rimU;
    s.uniforms.yan = yanU;
    s.uniforms.tx = txU;
    s.uniforms.uAktif = uAktif;
    s.uniforms.uRain = rainU;

    s.fragmentShader =
      'uniform vec3 rim;\nuniform float yan, tx, uAktif, uRain;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        // 1. Keskin 1-teksel siluet kenar algilama (ust, alt, sol, sag)
        float aU = step(0.5, texture2D(map, vMapUv + vec2(0.0, 1.0 / 92.0)).a);
        float aD = step(0.5, texture2D(map, vMapUv - vec2(0.0, 1.0 / 92.0)).a);
        float aL = step(0.5, texture2D(map, vMapUv - vec2(tx, 0.0)).a);
        float aR = step(0.5, texture2D(map, vMapUv + vec2(tx, 0.0)).a);

        float eU = 1.0 - aU;
        float eD = 1.0 - aD;
        float eL = 1.0 - aL;
        float eR = 1.0 - aR;

        // Piksel-adimli yonlu rim isigi
        float sideL = clamp(0.48 - yan, 0.0, 1.0);
        float sideR = clamp(0.48 + yan, 0.0, 1.0);
        float rimRaw = max(eU * 0.92, max(eL * sideL, eR * sideR));
        float rk = step(0.18, rimRaw) * 0.45 + step(0.62, rimRaw) * 0.47;

        // Normal-map destekli 3-bantli piksel key-light sarma (ceket/sapka kivrimlari)
        vec3 nrm = normalize(normal);
        float keyDot = dot(nrm, normalize(vec3(-yan * 1.4, 0.65, 0.55)));
        float keyBand = floor(clamp(keyDot * 0.5 + 0.5, 0.0, 0.999) * 3.0) * 0.5;
        vec3 keyTint = mix(vec3(0.74, 0.88, 1.0), vec3(1.0, 0.91, 0.74), uAktif);
        outgoingLight += diffuseColor.rgb * keyTint * (keyBand - 0.5) * 0.14;

        // Cevresel rim + tahta/fenerden gelen sicak alt sekme (aD)
        outgoingLight += rim * rk * (0.30 + diffuseColor.rgb * 1.65);
        outgoingLight += vec3(1.0, 0.78, 0.48) * eD * 0.15 * (0.28 + diffuseColor.rgb * 1.15);

        // 2. Sirasi gelen oyuncu icin sicak eskitme pirinc/fildisi siluet vurgusu (+0.35)
        float silEdge = max(max(eU, eD * 0.45), max(eL, eR));
        vec3 aktifRenk = vec3(1.0, 0.87, 0.62);
        outgoingLight += aktifRenk * silEdge * uAktif * 0.35 * (0.45 + diffuseColor.rgb * 0.95);
        outgoingLight += aktifRenk * smoothstep(0.15, 0.80, keyDot) * uAktif * 0.08 * diffuseColor.rgb;

        // 3. Yagmurlu Rize gecesinde ust normal yuzeylerde piksel-kuantize islak parilti
        float wetAlign = max(dot(nrm, normalize(vec3(-0.32, 0.86, 0.40))), 0.0);
        float wetBand = (step(0.72, wetAlign) * 0.55 + step(0.88, wetAlign) * 0.45) * smoothstep(0.12, 0.55, nrm.y);
        vec3 rainSheen = mix(vec3(0.68, 0.88, 0.98), rim * 0.65 + vec3(0.35, 0.45, 0.52), 0.35);
        outgoingLight += rainSheen * wetBand * clamp(uRain, 0.0, 1.0) * 0.22 * (0.40 + diffuseColor.rgb * 0.80);

        #include <opaque_fragment>`
      );
  };

  mat.needsUpdate = true;
  return { uAktif, uRain: rainU };
}

/**
 * Hafif, sifir-GC kamera odak durtme kontrolcusu.
 * Olay olan kareye dogru kam.gx/kam.gy (yakinlastirilmisken) veya kam.x/kam.z
 * (genis gorunumde cok hafif) yumusakca egilir ve geri gevsener; kullanici
 * surukleme veya tekerlek yaptiginda aninda geri cekilir.
 *
 * @param {{ x: number, z: number, g: number, gx: number, gy: number }} kam
 */
export function kameraOdakSistemi(kam) {
  let aktif = false;
  let kalan = 0;

  let hedefGx = 0;
  let hedefGy = 0;
  let uygGx = 0;
  let uygGy = 0;

  let hedefX = 0;
  let hedefZ = 0;
  let uygX = 0;
  let uygZ = 0;

  let sonTakip = false;
  let sonGx = 0.5;
  let sonGy = 0.5;
  let sonG = 1;

  function odakla(lx, lz, sure = 1.1) {
    if (!kam) return;
    kalan = sure > 0.15 ? sure : 0.15;
    aktif = true;

    if (kam.g < 0.995) {
      // Izometrik (yaw = PI/4) tahta yerel koordinatindan ekran normalize koordinatina yaklasik izdusum
      const sx = 0.5 + (lx - lz) * 0.0343;
      const sy = 0.5 + (lx + lz) * 0.0291;
      const bazGx = kam.gx - uygGx;
      const bazGy = kam.gy - uygGy;
      hedefGx = clamp((sx - bazGx) * 0.16, -0.055, 0.055);
      hedefGy = clamp((sy - bazGy) * 0.16, -0.055, 0.055);
      hedefX = 0;
      hedefZ = 0;
    } else {
      hedefGx = 0;
      hedefGy = 0;
      hedefX = clamp(lx * 0.045, -0.22, 0.22);
      hedefZ = clamp(lz * 0.045, -0.22, 0.22);
    }

    sonGx = kam.gx;
    sonGy = kam.gy;
    sonG = kam.g;
    sonTakip = true;
  }

  function sifirla() {
    kalan = 0;
    hedefGx = 0;
    hedefGy = 0;
    hedefX = 0;
    hedefZ = 0;
    uygGx = 0;
    uygGy = 0;
    if (kam) {
      kam.x -= uygX;
      kam.z -= uygZ;
    }
    uygX = 0;
    uygZ = 0;
    aktif = false;
    sonTakip = false;
  }

  function guncelle(dt) {
    if (!aktif || !kam || dt <= 0) return;

    // Kullanici surukleme, zoom veya Escape yaptiysa kam.gx/gy ile asla savasma
    if (
      sonTakip &&
      (Math.abs(kam.gx - sonGx) > 1e-4 ||
        Math.abs(kam.gy - sonGy) > 1e-4 ||
        Math.abs(kam.g - sonG) > 1e-4)
    ) {
      hedefGx = 0;
      hedefGy = 0;
      uygGx = 0;
      uygGy = 0;
      kalan = 0;
    }

    const yaklas = kalan > 0;
    if (yaklas) {
      kalan -= dt;
      if (kalan < 0) kalan = 0;
    }

    const hiz = yaklas ? 1 - Math.exp(-dt * 5.5) : 1 - Math.exp(-dt * 3.2);
    const tGx = yaklas ? hedefGx : 0;
    const tGy = yaklas ? hedefGy : 0;
    const tX = yaklas ? hedefX : 0;
    const tZ = yaklas ? hedefZ : 0;

    const yeniGx = uygGx + (tGx - uygGx) * hiz;
    const yeniGy = uygGy + (tGy - uygGy) * hiz;
    const yeniX = uygX + (tX - uygX) * hiz;
    const yeniZ = uygZ + (tZ - uygZ) * hiz;

    if (kam.g < 0.995) {
      const dGx = yeniGx - uygGx;
      const dGy = yeniGy - uygGy;
      if (Math.abs(dGx) > 1e-6 || Math.abs(dGy) > 1e-6) {
        const m = Math.min(1, kam.g) * 0.5;
        const nextGx = clamp(kam.gx + dGx, m, 1 - m);
        const nextGy = clamp(kam.gy + dGy, m, 1 - m);
        uygGx += nextGx - kam.gx;
        uygGy += nextGy - kam.gy;
        kam.gx = nextGx;
        kam.gy = nextGy;
      }
    } else {
      uygGx = 0;
      uygGy = 0;
    }

    const dX = yeniX - uygX;
    const dZ = yeniZ - uygZ;
    if (Math.abs(dX) > 1e-6 || Math.abs(dZ) > 1e-6) {
      kam.x += dX;
      kam.z += dZ;
      uygX = yeniX;
      uygZ = yeniZ;
    }

    sonGx = kam.gx;
    sonGy = kam.gy;
    sonG = kam.g;
    sonTakip = true;

    if (
      !yaklas &&
      Math.abs(uygGx) < 1e-5 &&
      Math.abs(uygGy) < 1e-5 &&
      Math.abs(uygX) < 1e-5 &&
      Math.abs(uygZ) < 1e-5
    ) {
      kam.x -= uygX;
      kam.z -= uygZ;
      uygGx = 0;
      uygGy = 0;
      uygX = 0;
      uygZ = 0;
      aktif = false;
      sonTakip = false;
    }
  }

  return { odakla, guncelle, sifirla };
}
