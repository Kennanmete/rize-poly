// Gerçek Zamanlı WebGL 3D Normal-Map Kabartmalı Altın / Hologram / Bakır Kart Motoru
// Ortaçağ gravür illüstrasyonunu + başlık/açıklama/değer damgasını TEK BİR yüksek çözünürlüklü
// dokuda birleştirip GPU'da Sobel normal-map ile fiziksel metal kabartmaya dönüştürür!
// Böylece yazılar sonradan yapıştırılmış gibi değil, bizzat metal karta oyulmuş gibi parlar.

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  vUv.y = 1.0 - vUv.y;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision highp float;
varying vec2 vUv;

uniform sampler2D uTex;
uniform vec2 uTexel;
uniform vec2 uLight;     // -1..1 fare/eğim ışık yönü
uniform float uTime;
uniform int uFoil;       // 0 = altin (24K), 1 = holo (prizmatik), 2 = kiremit (dövme bakır)
uniform float uSweep;    // 0..1 çapraz parıltı süpürmesi

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

vec3 rainbow(float t) {
  return 0.54 + 0.46 * cos(6.28318 * (t + vec3(0.00, 0.33, 0.67)));
}

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  // Alt kenarlıkta yıldız damgası için biraz daha geniş, ferah metal çerçeve
  float dOuter = sdRoundBox(p, vec2(0.995, 0.995), 0.055);
  float dInner = sdRoundBox(p + vec2(0.0, 0.016), vec2(0.914, 0.922), 0.026);

  // İç sanat + oyma yazı alanı UV eşlemesi
  vec2 artUv = clamp((vUv - vec2(0.043, 0.031)) / vec2(0.914, 0.922), 0.0, 1.0);
  vec3 texCol = texture2D(uTex, artUv).rgb;

  // 3x3 Sobel yükseklik-haritası -> Gerçek 3D kabartma normal vektörü (resim + yazılar birlikte!)
  vec2 tx = uTexel * 1.15;
  float tl = luma(texture2D(uTex, artUv + vec2(-tx.x, -tx.y)).rgb);
  float tc = luma(texture2D(uTex, artUv + vec2( 0.0,  -tx.y)).rgb);
  float tr = luma(texture2D(uTex, artUv + vec2( tx.x, -tx.y)).rgb);
  float ml = luma(texture2D(uTex, artUv + vec2(-tx.x,  0.0 )).rgb);
  float mc = luma(texCol);
  float mr = luma(texture2D(uTex, artUv + vec2( tx.x,  0.0 )).rgb);
  float bl = luma(texture2D(uTex, artUv + vec2(-tx.x,  tx.y)).rgb);
  float bc = luma(texture2D(uTex, artUv + vec2( 0.0,   tx.y)).rgb);
  float br = luma(texture2D(uTex, artUv + vec2( tx.x,  tx.y)).rgb);

  float gx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
  float gy = (bl + 2.0 * bc + br) - (tl + 2.0 * tc + tr);

  // Kabartma derinliği (saf gravür illüstrasyonu üzerinde tam keskin kabartma!)
  float embossStrength = (uFoil == 0) ? 3.3 : (uFoil == 2 ? 3.1 : 2.5);
  vec3 N = normalize(vec3(-gx * embossStrength, gy * embossStrength, 1.0));

  bool inRim = dInner > 0.0;
  if (inRim) {
    vec2 rimGrad = normalize(vec2(
      sdRoundBox(p + vec2(0.004, 0.016), vec2(0.955, 0.962), 0.04) -
      sdRoundBox(p - vec2(0.004, -0.016), vec2(0.955, 0.962), 0.04),
      sdRoundBox(p + vec2(0.0, 0.020), vec2(0.955, 0.962), 0.04) -
      sdRoundBox(p + vec2(0.0, 0.012), vec2(0.955, 0.962), 0.04)
    ) + 1e-5);
    float bevelWave = sin(clamp(dInner / 0.075, 0.0, 1.0) * 3.14159);
    N = normalize(vec3(rimGrad * (0.65 - bevelWave * 0.42), 0.86));
  }

  vec3 L = normalize(vec3(uLight.x * 1.15 - 0.18, -uLight.y * 1.15 + 0.35, 1.35));
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 H = normalize(L + V);

  float NdotL = max(dot(N, L), 0.0);
  float specTight = pow(max(dot(N, H), 0.0), 42.0);
  float specBroad = pow(max(dot(N, H), 0.0), 10.0);
  float ridge = clamp(length(vec2(gx, gy)) * 1.35, 0.0, 1.0);

  float brush = sin((vUv.x * 180.0 + vUv.y * 95.0) + uLight.x * 4.0) * 0.024;

  vec3 col;

  if (uFoil == 0) {
    // ── 1) KABARTMALI 24K ALTIN PLAKET ──
    float inkMask = smoothstep(0.18, 0.62, mc);
    vec3 goldDark = vec3(0.20, 0.10, 0.02);
    vec3 goldMid  = vec3(0.84, 0.62, 0.21);
    vec3 goldHi   = vec3(1.00, 0.93, 0.64);

    vec3 gildedArt = mix(goldDark, mix(goldMid, goldHi, smoothstep(0.48, 0.95, mc)), inkMask);
    float sat = max(texCol.r, max(texCol.g, texCol.b)) - min(texCol.r, min(texCol.g, texCol.b));
    gildedArt = mix(gildedArt, texCol * vec3(1.08, 0.94, 0.62), clamp(sat * 1.3, 0.0, 0.40));

    if (inRim) {
      vec3 rimBase = mix(vec3(0.68, 0.46, 0.13), vec3(1.0, 0.92, 0.58), clamp(0.45 + NdotL * 0.55 + brush, 0.0, 1.0));
      col = rimBase + vec3(1.0, 0.96, 0.78) * (specTight * 0.85 + specBroad * 0.26);
      float groove = 1.0 - smoothstep(0.0, 0.011, dInner);
      col = mix(col, vec3(0.15, 0.07, 0.02), groove * 0.9);
    } else {
      float shade = 0.68 + 0.40 * NdotL + brush;
      col = gildedArt * shade;
      col += vec3(1.0, 0.93, 0.66) * (specTight * (0.40 + ridge * 0.85) + specBroad * 0.15 * inkMask);
    }
  } else if (uFoil == 1) {
    // ── 2) PRİZMATİK HOLOGRAM FOLYO ──
    float holoPhase = vUv.x * 0.95 + vUv.y * 0.55 + uLight.x * 0.85 - uLight.y * 0.55 + N.x * 0.35;
    vec3 prism = rainbow(holoPhase);
    float brightMask = smoothstep(0.48, 0.86, mc);
    float inkMask = smoothstep(0.16, 0.46, mc);

    if (inRim) {
      vec3 rimHolo = mix(vec3(0.84, 0.90, 0.96), prism, 0.68);
      col = rimHolo * (0.72 + 0.36 * NdotL + brush) + vec3(1.0) * (specTight * 0.9 + specBroad * 0.26);
      float groove = 1.0 - smoothstep(0.0, 0.011, dInner);
      col = mix(col, vec3(0.08, 0.11, 0.15), groove * 0.9);
    } else {
      vec3 holoBlend = mix(texCol, mix(texCol, prism, 0.56), brightMask);
      holoBlend = mix(vec3(0.06, 0.08, 0.11), holoBlend, inkMask);
      float shade = 0.78 + 0.28 * NdotL;
      col = holoBlend * shade;
      col += mix(vec3(1.0), prism, 0.52) * (specTight * (0.32 + ridge * 0.72) + specBroad * 0.20 * brightMask);
    }
  } else {
    // ── 3) DÖVME RİZE BAKIRI / KİREMİT BRONZ ──
    float inkMask = smoothstep(0.16, 0.62, mc);
    vec3 copDark = vec3(0.16, 0.05, 0.03);
    vec3 copMid  = vec3(0.76, 0.39, 0.24);
    vec3 copHi   = vec3(0.98, 0.78, 0.62);

    vec3 copperArt = mix(copDark, mix(copMid, copHi, smoothstep(0.46, 0.94, mc)), inkMask);
    float sat = max(texCol.r, max(texCol.g, texCol.b)) - min(texCol.r, min(texCol.g, texCol.b));
    copperArt = mix(copperArt, texCol * vec3(1.05, 0.78, 0.62), clamp(sat * 1.1, 0.0, 0.34));

    if (inRim) {
      vec3 rimCop = mix(vec3(0.48, 0.21, 0.13), vec3(0.95, 0.69, 0.50), clamp(0.45 + NdotL * 0.55 + brush, 0.0, 1.0));
      col = rimCop + vec3(1.0, 0.86, 0.74) * (specTight * 0.85 + specBroad * 0.25);
      float groove = 1.0 - smoothstep(0.0, 0.011, dInner);
      col = mix(col, vec3(0.14, 0.04, 0.02), groove * 0.9);
    } else {
      float shade = 0.67 + 0.42 * NdotL + brush;
      col = copperArt * shade;
      col += vec3(1.0, 0.80, 0.64) * (specTight * (0.40 + ridge * 0.85) + specBroad * 0.15 * inkMask);
    }
  }

  if (uSweep > 0.0 && uSweep < 1.0) {
    float diag = (vUv.x * 0.72 + vUv.y * 0.52) - (uSweep * 1.85 - 0.35);
    float band = exp(-diag * diag * 42.0);
    vec3 sheenCol = (uFoil == 1) ? rainbow(vUv.x + uSweep * 1.5) : vec3(1.0, 0.96, 0.84);
    col += sheenCol * band * 0.52;
  }

  // Alt yazı kakması için yumuşak koyu mine derinliği (parlamayı keser, yazıyı cam gibi net yapar)
  float altKarart = smoothstep(0.68, 0.94, artUv.y) * (inRim ? 0.0 : 1.0);
  col = mix(col, col * vec3(0.18, 0.15, 0.12), altKarart * 0.88);

  float vig = smoothstep(1.38, 0.55, length(p * vec2(0.85, 0.95)));
  col *= (0.87 + 0.13 * vig);

  float alpha = 1.0 - smoothstep(-0.008, 0.004, dOuter);
  gl_FragColor = vec4(col, alpha);
}
`;

const resimOnbellek = new Map();
const resimHazir = new Map(); // Senkron 0ms erisim icin yuklenmis Image nesneleri
const GECICI_ESLEME = {
  dolmus_ileri: 'baslangica_don',
  firtina_kesinti: 'yagmur_bakim',
  mulk_takas: 'muhtar_izni',
  insaat_hibesi: 'festival_davet',
  buyuk_heyelan: 'yagmur_bakim',
  altin_piyango: 'anzer_bali',
};

const TUM_KART_DOSYALARI = [
  'caykur_prim', 'anzer_bali', 'horon_bahsis', 'hamsi_stand',
  'ovit_sis', 'rize_bezi', 'yagmur_bakim', 'baslangica_don',
  'havalimani_davet', 'ormana_git', 'festival_davet', 'muhtar_izni',
  'mihlama_mola', 'kira_kalkani',
];

function kartResmiYukle(kartId) {
  const gercekId = GECICI_ESLEME[kartId] || kartId || 'caykur_prim';
  const yol = `/doku/kartlar/${gercekId}.jpg`;
  const kayit = resimOnbellek.get(yol);
  if (kayit) return kayit;

  const p = new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      resimHazir.set(yol, img);
      if (typeof img.decode === 'function') img.decode().catch(() => {}).finally(() => resolve(img));
      else resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = yol;
  });
  resimOnbellek.set(yol, p);
  return p;
}

export function sansKartResimleriOnYukle() {
  for (const id of TUM_KART_DOSYALARI) kartResmiYukle(id);
}

function satirKir(ctx, metin, maxW) {
  const kelimeler = String(metin || '').trim().split(/\s+/).filter(Boolean);
  const satirlar = [];
  let guncel = '';
  for (const k of kelimeler) {
    const aday = guncel ? `${guncel} ${k}` : k;
    if (ctx.measureText(aday).width <= maxW || !guncel) {
      guncel = aday;
    } else {
      satirlar.push(guncel);
      guncel = k;
    }
  }
  if (guncel) satirlar.push(guncel);
  return satirlar.slice(0, 3);
}

/**
 * Saf, tam boy yüksek çözünürlüklü ortaçağ gravür dokusu (640x920).
 * Yazılar GPU Sobel'inden geçip bulanıklaşmaz; koyu mine kakma üzerinde jilet gibi net çizilir!
 */
function birlesikDokuUret(img) {
  const TW = 640;
  const TH = 920;
  const c = document.createElement('canvas');
  c.width = TW;
  c.height = TH;
  const g = c.getContext('2d');

  if (img) {
    const iw = img.naturalWidth || TW;
    const ih = img.naturalHeight || TH;
    const olcek = Math.max(TW / iw, TH / ih);
    const dw = iw * olcek;
    const dh = ih * olcek;
    const dx = (TW - dw) * 0.5;
    const dy = (TH - dh) * 0.32;
    g.drawImage(img, dx, dy, dw, dh);
  } else {
    g.fillStyle = '#c89e4e';
    g.fillRect(0, 0, TW, TH);
  }

  return c;
}

function shaderDerle(gl, tur, kaynak) {
  const sh = gl.createShader(tur);
  gl.shaderSource(sh, kaynak);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

/**
 * Tam boy 3D Normal-Map Kabartmalı Metal Şans Kartı kanvası üretir.
 * Başlık, değer ve açıklama doğrudan metal yüzeye oyulmuş gibi shader'dan geçer!
 */
export function kabartmaKartOlustur(kartId, folyo = 'altin', yazi = {}) {
  const W = 374;
  const H = 556;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const canvas = document.createElement('canvas');
  canvas.className = 'sc-kabartma-canvas';
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.setAttribute('aria-hidden', 'true');

  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
  const foilKod = folyo === 'holo' ? 1 : folyo === 'kiremit' ? 2 : 0;

  let yokEdildi = false;
  let glDurum = null;
  const gercekId = GECICI_ESLEME[kartId] || kartId || 'caykur_prim';
  const oncedenHazir = resimHazir.get(`/doku/kartlar/${gercekId}.jpg`) || null;
  let birlesikCanvas = birlesikDokuUret(oncedenHazir, { ...yazi, folyo });
  let sonLx = 0;
  let sonLy = 0;
  let sonSweep = 0;

  const fallback2DCiz = (kaynak) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = folyo === 'holo' ? '#d8eff8' : folyo === 'kiremit' ? '#b86846' : '#e0b44e';
    ctx.fillRect(0, 0, W, H);
    if (kaynak) ctx.drawImage(kaynak, 12, 12, W - 24, H - 30);
    ctx.restore();
  };

  if (gl) {
    const vs = shaderDerle(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = shaderDerle(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (vs && fs) {
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, birlesikCanvas);

        glDurum = {
          prog,
          buf,
          tex,
          aPos: gl.getAttribLocation(prog, 'aPos'),
          uTex: gl.getUniformLocation(prog, 'uTex'),
          uTexel: gl.getUniformLocation(prog, 'uTexel'),
          uLight: gl.getUniformLocation(prog, 'uLight'),
          uTime: gl.getUniformLocation(prog, 'uTime'),
          uFoil: gl.getUniformLocation(prog, 'uFoil'),
          uSweep: gl.getUniformLocation(prog, 'uSweep'),
          texW: birlesikCanvas.width,
          texH: birlesikCanvas.height,
        };
      }
    }
  }

  const ciz = (lx = sonLx, ly = sonLy, sweep = sonSweep) => {
    if (yokEdildi) return;
    sonLx = lx;
    sonLy = ly;
    sonSweep = sweep;
    if (!glDurum || !gl) {
      fallback2DCiz(birlesikCanvas);
      return;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(glDurum.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, glDurum.buf);
    gl.enableVertexAttribArray(glDurum.aPos);
    gl.vertexAttribPointer(glDurum.aPos, 2, gl.FLOAT, false, 0, 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, glDurum.tex);
    gl.uniform1i(glDurum.uTex, 0);
    gl.uniform2f(glDurum.uTexel, 1 / glDurum.texW, 1 / glDurum.texH);
    gl.uniform2f(glDurum.uLight, lx, ly);
    gl.uniform1f(glDurum.uTime, performance.now() * 0.001);
    gl.uniform1i(glDurum.uFoil, foilKod);
    gl.uniform1f(glDurum.uSweep, sweep);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  kartResmiYukle(kartId || 'caykur_prim').then((img) => {
    if (yokEdildi || !img) return;
    birlesikCanvas = birlesikDokuUret(img, { ...yazi, folyo });
    if (glDurum && gl) {
      gl.bindTexture(gl.TEXTURE_2D, glDurum.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, birlesikCanvas);
      glDurum.texW = birlesikCanvas.width;
      glDurum.texH = birlesikCanvas.height;
      ciz(sonLx, sonLy, sonSweep);
    } else {
      fallback2DCiz(birlesikCanvas);
    }
  });

  ciz(0, 0, 0);

  return {
    canvas,
    guncelle: ciz,
    yokEt() {
      yokEdildi = true;
      if (gl && glDurum) {
        gl.deleteTexture(glDurum.tex);
        gl.deleteBuffer(glDurum.buf);
        gl.deleteProgram(glDurum.prog);
        glDurum = null;
      }
    },
  };
}
