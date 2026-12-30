import * as THREE from 'three';

// Parametrik canlı piksel-art yüz düzlemi:
// - Çizim kafayı (yuz_cizim.png) gövdedeki piyon.png ile BİREBİR AYNI piksel ızgarasında (~54px)
//   örnekler; böylece pürüzsüz HD sticker hissi tamamen kalkar, gövdeyle tek parça piksel-art olur!
// - UV deformasyonu (saç rüzgarı + kaş hareketi + ağız/tebessüm + göz kırpma) piksel ızgarasından
//   ÖNCE uygulandığı için animasyonlar 60 FPS akıcı piksel-art gibi görünür.
const KOTO_YUZ_VARSAYILAN = {
  w: 1221,
  h: 1288,
  fw: 51.0,
  fhScale: 1.20,
  xOff: 0.4,
  yOff: 26.8,
  zOff: 7.4,
  dxL: 340,
  dxR: 815,
  eyeRx: 145,
  topY: 635,
  botY: 678,
  skinOff: 14,
  hairEndY: 360,
  browY: 582,
  browRy: 44,
  mouthX: 580,
  mouthY: 978,
  mouthRx: 195,
  jawStart: 1260,
  jawEnd: 1120,
  pixelW: 52.0,
  color: 0xdec4a6,
};

export function kotoYuzu(head, texture, px, faceCfg = null, drawnTexture = null) {
  const cfg = faceCfg ? { ...KOTO_YUZ_VARSAYILAN, ...faceCfg } : KOTO_YUZ_VARSAYILAN;
  const neckY = head.position.y;
  const fw = cfg.fw * px;
  const fh = fw * (cfg.h / cfg.w) * (cfg.fhScale ?? 1.0);
  const g = new THREE.PlaneGeometry(fw, fh, 24, 1);
  // Subtle cylindrical curve so temples wrap naturally and chin meets the neck cleanly.
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / px + cfg.xOff;
    pos.setXYZ(i, x * px, pos.getY(i) + cfg.yOff * px, (cfg.zOff - 0.0035 * x * x) * px);
  }
  g.computeVertexNormals();

  const blink = { value: 0 };
  const talk = { value: 0 };
  const brow = { value: 0 };
  const smile = { value: 0 };
  const faceTime = { value: 0 };
  // 0 = orijinal ham foto, 1 = foto + GPU piksel/kontur shader, 2 = piksel-uyumlu çizim kafa (varsayılan)
  const hasDrawn = Boolean(drawnTexture);
  const style = { value: hasDrawn ? 2 : 0 };

  const m = new THREE.MeshBasicMaterial({
    map: hasDrawn ? drawnTexture : texture,
    alphaTest: 0.48,
    side: THREE.DoubleSide,
    toneMapped: false,
    color: cfg.color,
  });

  const glf = (v) => (Number.isInteger(v) ? `${v}.` : v.toFixed(1));
  const scaleX = cfg.w / 640.0;
  const scaleY = cfg.h / 840.0;
  const pixW = cfg.pixelW ?? 52.0;
  const pixH = Math.round(pixW * (cfg.h / cfg.w) * (cfg.fhScale ?? 1.0));
  const phaseSeed = ((cfg.w * 0.017 + cfg.dxL * 0.031) % 6.283);

  // Unique program cache key per character so Three.js NEVER shares eye/brow/mouth coords across characters!
  const cacheKey = `kotoYuz_${cfg.w}_${cfg.h}_${cfg.dxL}_${cfg.dxR}_${cfg.topY}_${cfg.botY}_${cfg.browY}_${cfg.mouthY}_${pixW}_v4`;
  m.customProgramCacheKey = () => cacheKey;
  m.onBeforeCompile = shader => {
    shader.uniforms.kotoBlink = blink;
    shader.uniforms.kotoTalk = talk;
    shader.uniforms.kotoBrow = brow;
    shader.uniforms.kotoSmile = smile;
    shader.uniforms.kotoTime = faceTime;
    shader.uniforms.kotoStyle = style;

    const mouthBlock = cfg.mouthY > 0 ? `
      // Konuşma anında alt dudağı açan belirgin ağız içi animasyonu
      if (kotoTalk > 0.04) {
        float mdx = abs(p.x - ${glf(cfg.mouthX)}) / ${glf(cfg.mouthRx)};
        if (mdx < 1.0) {
          float openH = (${glf(6.5 * scaleY)} + ${glf(24.0 * scaleY)} * clamp(kotoTalk, 0., 1.)) * max(0., 1. - mdx * mdx);
          float mdy = abs(p.y - ${glf(cfg.mouthY)});
          float mMask = (1. - smoothstep(openH - ${glf(3.5 * scaleY)}, openH + ${glf(2.0 * scaleY)}, mdy))
                      * (1. - smoothstep(0.82, 1.0, mdx)) * step(${glf(2.5 * scaleY)}, openH);
          if (mMask > 0.005) {
            float topLip = smoothstep(${glf(cfg.mouthY)} - openH, ${glf(cfg.mouthY)} - openH * 0.15, p.y);
            float teethMask = (1. - topLip) * smoothstep(0.22, 0.72, kotoTalk) * (1. - smoothstep(0.40, 0.85, mdx));
            vec3 cavityCol = mix(vec3(0.24, 0.08, 0.07), vec3(0.10, 0.03, 0.03), topLip) * diffuse * jawAO;
            vec3 teethCol = vec3(0.82, 0.77, 0.70) * diffuse * jawAO;
            vec3 mouthCol = mix(cavityCol, teethCol, teethMask * 0.70);
            diffuseColor.rgb = mix(diffuseColor.rgb, mouthCol, mMask * 0.94);
          }
        }
      }` : '';

    shader.fragmentShader =
      'uniform float kotoBlink;\nuniform float kotoTalk;\nuniform float kotoBrow;\nuniform float kotoSmile;\nuniform float kotoTime;\nuniform float kotoStyle;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `
      // Gövdeyle birebir aynı piksel ızgarasına kilitle (pürüzsüz HD vektör sticker hissini tamamen yok eder!)
      vec2 baseUv = vMapUv;
      if (kotoStyle > 0.5) {
        vec2 gSz = vec2(${glf(pixW)}, ${glf(pixH)});
        baseUv = (floor(vMapUv * gSz) + 0.5) / gSz;
      }

      vec2 baseP = vec2(baseUv.x, 1. - baseUv.y) * vec2(${glf(cfg.w)}, ${glf(cfg.h)});
      vec2 animUv = baseUv;

      // 1) Rize rüzgarında NET GÖRÜNEN dalgalanan saç uçları
      float hairMask = smoothstep(${glf(cfg.hairEndY)}, ${glf(cfg.hairEndY * 0.15)}, baseP.y);
      if (hairMask > 0.001) {
        float w1 = sin(kotoTime * 2.85 + baseP.x * ${glf(0.015 / scaleX)} + ${glf(phaseSeed)});
        float w2 = sin(kotoTime * 4.70 - baseP.y * ${glf(0.020 / scaleY)} + ${glf(phaseSeed * 1.7)});
        float swayX = (w1 * 0.68 + w2 * 0.32) * ${glf(15.5 * scaleX)} * hairMask;
        float swayY = sin(kotoTime * 3.45 + baseP.x * ${glf(0.018 / scaleX)}) * ${glf(6.0 * scaleY)} * hairMask;
        animUv.x -= swayX / ${glf(cfg.w)};
        animUv.y += swayY / ${glf(cfg.h)};
      }

      // 2) NET GÖRÜNEN kaş kalkma / çatılma ifadesi
      if (abs(kotoBrow) > 0.005) {
        float bDxL = (baseP.x - ${glf(cfg.dxL)}) / ${glf(cfg.eyeRx * 1.25)};
        float bDxR = (baseP.x - ${glf(cfg.dxR)}) / ${glf(cfg.eyeRx * 1.25)};
        float bDy  = (baseP.y - ${glf(cfg.browY)}) / ${glf(cfg.browRy * 1.55)};
        float bMask = max(exp(-(bDxL * bDxL + bDy * bDy) * 1.45), exp(-(bDxR * bDxR + bDy * bDy) * 1.45));
        // UV.y küçüldükçe ekranda kaş belirgin biçimde YUKARI kalkar!
        animUv.y -= (kotoBrow * ${glf(32.0 * scaleY)} * bMask) / ${glf(cfg.h)};
      }

      // 3) Canlı ağız / tebessüm kıpırtısı
      if (abs(kotoSmile) > 0.005) {
        float sDx = (baseP.x - ${glf(cfg.mouthX)}) / ${glf(cfg.mouthRx * 1.30)};
        float sDy = (baseP.y - ${glf(cfg.mouthY)}) / ${glf(44.0 * scaleY)};
        float sR2 = sDx * sDx + sDy * sDy;
        if (sR2 < 2.4) {
          float sEnv = exp(-sR2 * 1.65);
          float cornerLift = (0.30 + 0.70 * clamp(abs(sDx), 0.0, 1.0)) * kotoSmile * ${glf(14.5 * scaleY)} * sEnv;
          animUv.y -= cornerLift / ${glf(cfg.h)};
        }
      }

      animUv = clamp(animUv, vec2(0.001), vec2(0.999));

      // Animasyon sonrası örnekleme
      vec2 sampleUv = animUv;
      vec4 sampledDiffuseColor = texture2D(map, sampleUv);

      if (kotoStyle > 0.5 && kotoStyle < 1.5) {
        // Seçenek 2: Gerçek Foto + Pikselizasyon + Kontur + Sol Rim-Light
        vec2 gSz = vec2(${glf(pixW)}, ${glf(pixH)});
        vec3 stepped = floor(sampledDiffuseColor.rgb * 10.5 + 0.5) / 10.5;
        vec3 blended = mix(sampledDiffuseColor.rgb, stepped, 0.62);
        float sideShade = mix(1.08, 0.85, smoothstep(0.12, 0.90, sampleUv.x));
        blended *= sideShade;
        vec2 st = 1.35 / gSz;
        float aL = texture2D(map, clamp(sampleUv + vec2(-st.x, 0.0), 0.0, 1.0)).a;
        float aR = texture2D(map, clamp(sampleUv + vec2( st.x, 0.0), 0.0, 1.0)).a;
        float aU = texture2D(map, clamp(sampleUv + vec2(0.0,  st.y), 0.0, 1.0)).a;
        float aD = texture2D(map, clamp(sampleUv + vec2(0.0, -st.y), 0.0, 1.0)).a;
        float minNb = min(min(aL, aR), min(aU, aD));
        float isEdge = (1.0 - smoothstep(0.32, 0.58, minNb)) * step(0.45, sampledDiffuseColor.a);
        float rimZone = (1.0 - smoothstep(0.25, 0.65, aL)) * (1.0 - smoothstep(0.24, 0.52, sampleUv.x)) * (1.0 - isEdge * 0.6);
        blended = mix(blended, blended * vec3(1.18, 1.06, 0.82) + vec3(0.18, 0.11, 0.03), rimZone * 0.68);
        blended = mix(blended, vec3(0.11, 0.08, 0.07), isEdge * 0.88);
        sampledDiffuseColor.rgb = blended;
      } else if (kotoStyle >= 1.5) {
        // Seçenek 1 (Varsayılan): Piksel-Izgaralı Çizim Kafa — gövdedeki piyon.png'nin renk basamaklaması
        // ve sıcak ten tonuyla birebir kaynaşır!
        vec3 c = sampledDiffuseColor.rgb;
        // Hafif piksel-art renk basamaklaması (gövdedeki piksel gölgelendirme diliyle tam uyum)
        vec3 qCol = floor(c * 13.0 + 0.5) / 13.0;
        c = mix(c, qCol, 0.48);
        // Aşırı kontrastı koyu saçları grileştirmeden yumuşat
        c = mix(vec3(0.24), c, 0.90);
        float lum = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(lum), c, 0.88);
        sampledDiffuseColor.rgb = clamp(c, 0.0, 1.0);
      }

      diffuseColor *= sampledDiffuseColor;

      vec2 p = vec2(sampleUv.x, 1. - sampleUv.y) * vec2(${glf(cfg.w)},${glf(cfg.h)});
      // Çene altını yumuşak boyun gölgesiyle gövdeye kaynaştır (sert yapıştırma kesimini erit!)
      float jawAO = mix(0.76, 1.0, smoothstep(${glf(cfg.jawStart)}, ${glf(cfg.jawEnd)}, p.y));
      diffuseColor.rgb *= jawAO;

      // Natural almond-shaped eyelid blink sampling the character's OWN upper-eyelid skin
      float dxL = abs(p.x - ${glf(cfg.dxL)}) / ${glf(cfg.eyeRx)};
      float dxR = abs(p.x - ${glf(cfg.dxR)}) / ${glf(cfg.eyeRx)};
      float dx = min(dxL, dxR);
      if (kotoBlink > 0.04 && dx < 1.0) {
        float midY = ${glf(0.5 * (cfg.topY + cfg.botY))};
        float halfH = ${glf(0.5 * (cfg.botY - cfg.topY))} * max(0., 1. - dx * dx);
        float uTop = midY - halfH;
        float uBot = midY + halfH;
        float lidEnd = mix(uTop, uBot, clamp(kotoBlink, 0., 1.));
        float mTop = smoothstep(uTop - 3., uTop + 3., p.y);
        float mBot = 1. - smoothstep(lidEnd - 2.5, lidEnd + 2.5, p.y);
        float mX = 1. - smoothstep(0.84, 1.0, dx);
        float lidMask = mTop * mBot * mX * step(1.0, halfH);
        if (lidMask > 0.005) {
          float sy = clamp(uTop - ${glf(cfg.skinOff)}, 2., ${glf(cfg.h - 2)});
          float sv = 1. - sy / ${glf(cfg.h)};
          vec3 skinRaw = (
            texture2D(map, vec2(sampleUv.x - 0.016, sv)).rgb +
            texture2D(map, vec2(sampleUv.x,         sv)).rgb +
            texture2D(map, vec2(sampleUv.x + 0.016, sv)).rgb
          ) * (1.0 / 3.0);
          if (kotoStyle >= 1.5) {
            vec3 qS = floor(skinRaw * 13.0 + 0.5) / 13.0;
            skinRaw = mix(skinRaw, qS, 0.48);
            skinRaw = mix(vec3(0.24), skinRaw, 0.90);
            float sl = dot(skinRaw, vec3(0.299, 0.587, 0.114));
            skinRaw = clamp(mix(vec3(sl), skinRaw, 0.88), 0.0, 1.0);
          }
          vec3 skin = skinRaw * 0.93 * diffuse * jawAO;
          float lash = exp(-pow((p.y - (lidEnd - 2.2)) / 3.2, 2.0)) * mX * step(2.0, halfH);
          vec3 lidCol = skin * (1.0 - 0.44 * lash);
          diffuseColor.rgb = mix(diffuseColor.rgb, lidCol, lidMask);
        }
      }${mouthBlock}`);
  };

  const face = new THREE.Mesh(g, m);
  face.name = 'KotoFace';
  face.userData.blinkUniform = blink;
  face.userData.talkUniform = talk;
  face.userData.browUniform = brow;
  face.userData.smileUniform = smile;
  face.userData.timeUniform = faceTime;
  face.userData.styleUniform = style;
  face.userData.photoMap = texture;
  face.userData.drawnMap = drawnTexture || null;
  face.userData.setFaceMode = (mod) => {
    if (mod === 'cizim' && face.userData.drawnMap) {
      m.map = face.userData.drawnMap;
      style.value = 2;
    } else if (mod === 'shader') {
      m.map = face.userData.photoMap;
      style.value = 1;
    } else {
      m.map = face.userData.photoMap;
      style.value = 0;
    }
    m.needsUpdate = true;
  };
  face.castShadow = true;
  head.add(face);

  // 2D gövdeye tam kilitli kafa: 3D kart gibi sağa-sola dönmez, boyundan asla kopmaz!
  // Tüm canlılık 2D yüz içindeki saç rüzgarı + kaş hareketi + göz kırpma + ağız/konuşma + göğüs nefesiyle sağlanır.
  const qCam = new THREE.Quaternion();
  const qLocal = new THREE.Quaternion();
  const qTurn = new THREE.Quaternion();
  const axX = new THREE.Vector3(1, 0, 0);
  const axY = new THREE.Vector3(0, 1, 0);
  const eLocal = new THREE.Euler(0, 0, 0, 'YXZ');
  return function update(stance, drawing) {
    const { nod, touch } = drawing;
    qCam.setFromAxisAngle(axX, -0.615 + stance.pitch);
    // Sadece gövdeyle uyumlu çok hafif 2D nefes baş hareketi (sıfır 3D kart çevirme!)
    eLocal.set(nod * 0.45, stance.upper ? 0.14 : 0.09, 0.008 * Math.max(-1, Math.min(1, touch)), 'YXZ');
    qLocal.setFromEuler(eLocal);
    head.quaternion.copy(qCam).multiply(qLocal);
    head.quaternion.premultiply(qTurn.setFromAxisAngle(axY, -stance.yaw));
    head.position.set(0, neckY, 0);
    blink.value = drawing.blink;
    talk.value = drawing.talk ?? 0;
    brow.value = drawing.brow ?? 0;
    smile.value = drawing.smile ?? 0;
    faceTime.value = drawing.faceTime ?? 0;
  };
}
